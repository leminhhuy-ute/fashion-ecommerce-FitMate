import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TEST_DB = path.join(os.tmpdir(), `fitmate_assistant_${process.pid}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'test';

const { app } = await import('../index.mjs');
const { loadDbCopy } = await import('../data/store.mjs');
const { askGemini, hideContacts } = await import('../ai/gemini.mjs');
const {
  adviseReturn, answerBackOffice, assistantContext, buildBriefing, draftPost, draftReviewReply, draftVoucher, forecastRestock, readVoucherGoal,
} = await import('../ai/backOffice.mjs');

const NOW = Date.parse('2026-12-26T05:00:00Z');
let server;
const tokens = {};

async function call(who, method, url, body) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
    method, headers: { 'Content-Type': 'application/json', ...(tokens[who] ? { Authorization: `Bearer ${tokens[who]}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  for (const [who, identifier, password] of [
    ['admin', 'admin@fitmate.vn', 'admin123'], ['staff', 'staff@fitmate.vn', 'staff123'], ['member', 'minhkhoi@fitmate.vn', '123456'],
    ['partner', 'congtacvien@fitmate.vn', 'Han-tui-gam-9164'],
  ]) {
    tokens[who] = (await call('', 'POST', '/api/auth/login', { identifier, password })).body.token;
    assert.ok(tokens[who], who);
  }
});

after(() => {
  server.close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(TEST_DB + suffix, { force: true });
});

test('only staff and admins reach the assistant, and only admins draft discount codes', async () => {
  for (const [method, url] of [['GET', '/api/admin/assistant'], ['POST', '/api/admin/assistant/ask'], ['POST', '/api/admin/assistant/review-reply'], ['GET', '/api/admin/assistant/returns'], ['POST', '/api/admin/assistant/voucher']]) {
    assert.equal((await call('', method, url)).status, 401, url);
    assert.equal((await call('member', method, url)).status, 403, url);
  }
  assert.equal((await call('staff', 'POST', '/api/admin/assistant/voucher', { goal: 'giảm 10%' })).status, 403);
  assert.equal((await call('staff', 'GET', '/api/admin/assistant')).status, 200);
});

test('staff never receive sales or profit, in the answer or in what the model reads', async () => {
  const asked = [];
  const ask = async (input) => { asked.push(input); return null; };
  const db = loadDbCopy();
  for (const question of ['Doanh thu hôm nay?', 'shop lãi bao nhiêu', 'giá vốn áo polo', 'khách mua nhiều nhất là ai']) {
    const answer = await answerBackOffice(db, 'staff', question, [], { ask, now: NOW });
    assert.match(answer.text, /chỉ quản trị viên/, question);
    assert.deepEqual(answer.items, []);
  }
  assert.equal(asked.length, 0);
  await answerBackOffice(db, 'staff', 'Tôi nên làm gì để giao nhanh hơn?', [], { ask, now: NOW });
  assert.equal(asked.length, 1);
  const context = JSON.stringify(assistantContext(db, 'staff', NOW));
  assert.ok(!/doanh thu|loiNhuan|lợi nhuận|giá vốn/i.test(context));
  assert.ok(!buildBriefing(db, 'staff', NOW).some((entry) => /doanh thu/i.test(entry.title)));
  assert.match(JSON.stringify(assistantContext(db, 'admin', NOW)), /doanhThu/);
  // Counting stock is not a question about wages
  assert.doesNotMatch((await answerBackOffice(db, 'staff', 'số lượng áo Bedrock còn bao nhiêu', [], { ask, now: NOW })).text, /chỉ quản trị viên/);
});

test('customer names, phones, emails and addresses are not in what the model reads', async () => {
  const db = loadDbCopy();
  const context = JSON.stringify(assistantContext(db, 'admin', NOW));
  for (const order of db.orders) {
    for (const value of [order.customer.name, order.customer.phone, order.customer.email, order.customer.address]) {
      if (value) assert.ok(!context.includes(value), value);
    }
  }
  assert.equal(hideContacts('Gọi 0901 234 567 hoặc a.b@c.vn'), 'Gọi [số điện thoại] hoặc [email]');
  const { name } = db.orders[0].customer;
  let sent = '';
  await answerBackOffice(db, 'admin', `Nên tặng gì cho ${name}?`, [{ role: 'assistant', text: `Đơn của ${name}` }], { ask: async (input) => { sent = JSON.stringify(input); }, now: NOW });
  assert.ok(sent && !sent.includes(name));
  let called = false;
  await answerBackOffice(db, 'admin', `Tôi nên làm gì với đơn ${db.orders[0].id}?`, [], { ask: async () => { called = true; }, now: NOW });
  assert.equal(called, false);
});

test('an answer with figures that are not in the shop data is replaced', async () => {
  const db = loadDbCopy();
  const question = 'Doanh thu 7 ngày qua thế nào, nên làm gì?';
  const exact = await answerBackOffice(db, 'admin', question, [], { ask: async () => null, now: NOW });
  assert.equal(exact.source, 'data');
  for (const invented of ['Doanh thu là 987.654.000đ, rất tốt.', 'Doanh thu tăng 73% so với tuần trước.']) {
    assert.equal((await answerBackOffice(db, 'admin', question, [], { ask: async () => invented, now: NOW })).text, exact.text);
  }
  const written = await answerBackOffice(db, 'admin', question, [], { ask: async () => '**Nên** đóng gói đơn cũ trước.', now: NOW });
  assert.deepEqual([written.source, written.text], ['ai', 'Nên đóng gói đơn cũ trước.']);
});

test('revenue answers count real orders in Vietnam time', async () => {
  const db = loadDbCopy();
  const order = (createdAt, total, status = 'delivered') => ({ id: 'FM-1', createdAt, total, status, items: [] });
  // 17:30 UTC on the 25th is already the 26th in Vietnam
  db.orders = [order('2026-12-25T17:30:00Z', 300000), order('2026-12-25T10:00:00Z', 200000), order('2026-12-26T01:00:00Z', 999000, 'cancelled')];
  const answer = await answerBackOffice(db, 'admin', 'Doanh thu hôm nay?', [], { now: NOW });
  assert.match(answer.text, /300\.000đ từ 1 đơn/);
  assert.match(answer.text, /200\.000đ từ 1 đơn, tức là tăng 50%/);
});

test('the stock forecast uses recent sales and waiting customers of the exact colour and size', () => {
  const db = loadDbCopy();
  const product = db.products.find((entry) => entry.id === 'prod-13');
  const [color] = product.colorOptions;
  const variant = color.variants[0];
  variant.stock = 2;
  const line = { productId: product.id, size: variant.size, colorSlug: color.slug, quantity: 3 };
  const at = (days) => new Date(NOW - days * 86400000).toISOString();
  db.orders = [
    { id: 'A', status: 'delivered', createdAt: at(3), items: [line] },
    { id: 'B', status: 'cancelled', createdAt: at(3), items: [line] },
    { id: 'C', status: 'delivered', createdAt: at(45), items: [line] },
  ];
  db.restockAlerts = [{ productId: product.id, size: variant.size, colorSlug: color.slug }];
  const rows = forecastRestock(db, NOW);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].sold, rows[0].waiting, rows[0].stock, rows[0].suggestQty, rows[0].daysLeft], [3, 1, 2, 2, 20]);
});

test('drafted review replies make no promises and fit the reply limit', async () => {
  const review = { rating: 2, fit: 'tight', comment: 'Áo chật quá' };
  assert.equal((await draftReviewReply(review, null, { ask: async () => 'FitMate xin lỗi bạn, shop sẽ tặng bạn voucher giảm giá.' })).source, 'template');
  const long = await draftReviewReply(review, null, { ask: async () => 'dài '.repeat(200) });
  assert.equal(long.source, 'template');
  assert.ok(long.text.length <= 350);
  assert.equal((await draftReviewReply(review, null, { ask: async () => 'FitMate xin lỗi vì áo chật so với bạn. Bạn gửi yêu cầu đổi size giúp shop nhé.' })).source, 'ai');

  const seeded = Object.entries(loadDbCopy().productReviews).find(([, list]) => list.length);
  const res = await call('staff', 'POST', '/api/admin/assistant/review-reply', { productId: seeded[0], reviewId: seeded[1][0].id });
  assert.equal(res.status, 200);
  assert.equal((await call('staff', 'POST', '/api/admin/assistant/review-reply', { productId: 'constructor', reviewId: 'x' })).status, 404);
});

test('return advice explains the deadline, the stock and what to offer instead', () => {
  const db = loadDbCopy();
  const product = db.products.find((entry) => entry.id === 'prod-13');
  const [color] = product.colorOptions;
  const set = (size, stock) => { color.variants.find((variant) => variant.size === size).stock = stock; };
  const rma = { id: 'R1', orderId: 'O1', userId: 'u1', productId: product.id, oldSize: 'M', targetSize: 'L', quantity: 1, colorSlug: color.slug, status: 'pending', createdAt: '2026-12-20T00:00:00Z' };
  db.orders = [{ id: 'O1', status: 'delivered', createdAt: '2026-12-15T00:00:00Z' }];
  db.rmaRequests = [rma];
  set('L', 4);
  assert.equal(adviseReturn(db, rma).recommend, 'approve');
  color.variants.forEach((variant) => { variant.stock = 0; });
  set('M', 5);
  set('XL', 3);
  const short = adviseReturn(db, rma);
  assert.equal(short.recommend, 'check');
  assert.match(short.message, /còn size XL\./);
  db.orders[0].createdAt = '2026-11-20T00:00:00Z';
  const late = adviseReturn(db, rma);
  assert.equal(late.recommend, 'reject');
  assert.ok(late.rejectNote);
});

test('a drafted discount code keeps the numbers the admin typed and warns about selling at a loss', async () => {
  assert.deepEqual(readVoucherGoal('Tết giảm 15% cho đơn từ 500k trong 10 ngày, 100 lượt'), { type: 'percent', value: 15, minSubtotal: 500000, days: 10, maxUses: 100 });
  assert.deepEqual(readVoucherGoal('giảm 50k cho thành viên'), { type: 'fixed', value: 50000, memberOnly: true });
  assert.deepEqual(readVoucherGoal('freeship 1 tuần'), { type: 'freeship', days: 7 });

  const db = loadDbCopy();
  const model = async () => ({ code: 'Tết vui!', type: 'fixed', value: 90, minSubtotal: 200000, days: 500, maxUses: -4, memberOnly: 'yes' });
  const { voucher, warning } = await draftVoucher(db, 'khuyến mãi Tết giảm 60% trong 10 ngày', { ask: model, now: NOW });
  assert.deepEqual([voucher.type, voucher.value, voucher.expiresOn, voucher.maxUses, voucher.memberOnly], ['percent', 60, '2027-01-05', null, false]);
  assert.match(voucher.code, /^[A-Z0-9]{4,}$/);
  assert.match(warning, /bán lỗ/);

  db.vouchers.push({ code: 'TET10' });
  assert.equal((await draftVoucher(db, 'mã cho dịp Tết', { ask: async () => null, now: NOW })).voucher.code, 'TET10V2');

  const before = loadDbCopy().vouchers.length;
  assert.equal((await call('admin', 'POST', '/api/admin/assistant/voucher', { goal: 'giảm 10%' })).status, 200);
  assert.equal(loadDbCopy().vouchers.length, before);
});

test('posts use product facts only, and captions are for active partners', async () => {
  const product = loadDbCopy().products[0];
  assert.equal((await draftPost(product, 'Facebook', 'mẫu', { ask: async () => `Chỉ hôm nay giá 99.000đ cho ${product.name}, mua ngay kẻo lỡ nhé!` })).text, 'mẫu');
  const made = await call('admin', 'POST', '/api/admin/marketing/generate', { productId: product.id, channel: 'Bài Facebook' });
  assert.equal(made.status, 201);
  assert.equal(loadDbCopy().marketingDrafts[0].id, made.body.draft.id);
  assert.equal((await call('member', 'POST', '/api/affiliate/caption', { productId: product.id })).status, 403);
  const caption = await call('partner', 'POST', '/api/affiliate/caption', { productId: product.id });
  assert.equal(caption.status, 200);
  assert.ok(caption.body.text.includes(product.name));
});

test('the model call falls back to the next model, and gives null on failure or a cut answer', async () => {
  const urls = [];
  const reply = (finishReason) => ({ ok: true, status: 200, json: async () => ({ candidates: [{ finishReason, content: { parts: [{ text: 'chào' }] } }] }) });
  const base = { system: 's', prompt: 'gọi 0901234567', key: 'k' };
  const text = await askGemini({ ...base, fetchImpl: async (url, init) => { urls.push(url); assert.ok(!init.body.includes('0901234567')); return urls.length === 1 ? { ok: false, status: 404 } : reply('STOP'); } });
  assert.equal(text, 'chào');
  assert.equal(new Set(urls).size, 2);
  assert.equal(await askGemini({ ...base, fetchImpl: async () => reply('MAX_TOKENS') }), null);
  assert.equal(await askGemini({ ...base, fetchImpl: async () => { throw new Error('offline'); } }), null);
  assert.equal(await askGemini({ system: 's', prompt: 'p' }), null);
});
