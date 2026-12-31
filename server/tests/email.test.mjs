import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const TEST_DB = path.join(os.tmpdir(), `fitmate_email_${Date.now()}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.FITMATE_DEMO_PAYMENTS = '1';
process.env.NODE_ENV = 'test';
delete process.env.RESEND_API_KEY;

// Stands in for Gmail, so tests never send a real email
const inbox = [];
let refuseLogin = false;
const smtp = net.createServer((socket) => {
  let buffer = '';
  let mail = null;
  const say = (line) => socket.write(`${line}\r\n`);
  say('220 test');
  socket.on('error', () => {});
  socket.on('data', (chunk) => {
    buffer += chunk;
    for (let end; (end = buffer.indexOf('\r\n')) >= 0;) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      if (mail?.lines) {
        if (line !== '.') { mail.lines.push(line); continue; }
        inbox.push(readMail(mail));
        mail = null;
        say('250 ok');
      } else if (/^EHLO/i.test(line)) { say('250-test'); say('250 AUTH PLAIN'); }
      else if (/^AUTH/i.test(line)) say(refuseLogin ? '535 bad credentials' : '235 ok');
      else if (/^MAIL/i.test(line)) { mail = {}; say('250 ok'); }
      else if (/^RCPT/i.test(line)) { mail.to = line.match(/<(.*)>/)[1]; say('250 ok'); }
      else if (/^DATA/i.test(line)) { mail.lines = []; say('354 go'); }
      else say('250 ok');
    }
  });
});
function readMail({ to, lines }) {
  const split = lines.indexOf('');
  const headers = lines.slice(0, split).join('\n').replace(/\n\s+/g, ' ');
  const raw = lines.slice(split + 1).join('\n');
  const html = /base64/i.test(headers.match(/Content-Transfer-Encoding: (.*)/i)?.[1])
    ? Buffer.from(raw, 'base64').toString()
    : Buffer.from(raw.replace(/=\n/g, '').replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))), 'latin1').toString();
  return { to, headers, html };
}
await new Promise((resolve) => smtp.listen(0, '127.0.0.1', resolve));
process.env.FITMATE_SMTP_URL = `smtp://127.0.0.1:${smtp.address().port}`;
const turnOn = () => Object.assign(process.env, { GMAIL_USER: 'shop@gmail.com', GMAIL_APP_PASSWORD: 'abcd efgh ijkl mnop' });
const turnOff = () => { delete process.env.GMAIL_USER; delete process.env.GMAIL_APP_PASSWORD; };
turnOff();

const { app } = await import('../index.mjs');
const { getEmailsFromOutbox, getRawSqliteConnection, loadDb, saveDb } = await import('../data/store.mjs');
const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });

after(async () => {
  smtp.close();
  await new Promise((resolve) => server.close(resolve));
  getRawSqliteConnection().close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(TEST_DB + suffix, { force: true });
});

async function call(token, method, url, body) {
  const res = await fetch(`http://127.0.0.1:${server.address().port}${url}`, {
    method, body: body && JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  return { status: res.status, body: await res.json() };
}
/** Emails leave after the answer, so wait for the outbox to show the expected number. */
async function outbox(count) {
  for (let i = 0; i < 200 && getEmailsFromOutbox({ limit: 100 }).length < count; i += 1) await new Promise((r) => setTimeout(r, 10));
  const emails = getEmailsFromOutbox({ limit: 100 });
  assert.equal(emails.length, count);
  return emails;
}
const login = (identifier, password) => call(null, 'POST', '/api/auth/login', { identifier, password });
const placeOrder = (email) => call(null, 'POST', '/api/orders', {
  customer: { name: 'Lan <b>', phone: '0901234567', address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh', email },
  paymentMethod: 'COD', items: [{ productId: 'prod-01', size: 'M', quantity: 1 }],
});
const forgot = (identifier) => call(null, 'POST', '/api/auth/forgot-password', { identifier });

test('without a mail account, orders work and forgot-password says it is off instead of promising an email', async () => {
  assert.equal((await placeOrder('lan@example.com')).status, 201);
  assert.equal((await outbox(1))[0].status, 'delivered_sandbox');
  const res = await forgot('minhkhoi@fitmate.vn');
  assert.equal(res.status, 503);
  assert.equal(res.body.code, 'EMAIL_OFF');
  assert.equal(inbox.length, 0);
});

test('a guest gets the confirmation and each delivery update, and viewing the email does not send it again', async () => {
  turnOn();
  const { order } = (await placeOrder('lan@example.com')).body;
  await outbox(2);
  assert.equal(inbox.length, 1);
  assert.equal(inbox[0].to, 'lan@example.com');
  assert.match(inbox[0].headers, /From: FitMate <shop@gmail\.com>/);
  assert.ok(inbox[0].html.includes(order.id));
  assert.ok(inbox[0].html.includes('Lan &lt;b&gt;'));

  const view = await call(null, 'GET', `/api/orders/${order.id}/confirmation-email?phone=0901234567`);
  assert.equal(view.body.email.status, 'sent_live');

  const staff = (await login('staff@fitmate.vn', 'staff123')).body.token;
  for (const status of ['shipping', 'delivered']) await call(staff, 'PATCH', `/api/orders/${order.id}`, { status });
  await outbox(4);
  const updates = inbox.slice(1).map((mail) => mail.html);
  assert.ok(updates.some((html) => html.includes('đang trên đường tới bạn')));
  assert.ok(updates.some((html) => html.includes('Đơn hàng đã được giao.')));

  // An update never takes the place of the confirmation on the order page
  const again = await call(null, 'GET', `/api/orders/${order.id}/confirmation-email?phone=0901234567`);
  assert.match(again.body.email.subject, /Xác nhận đơn hàng/);

  await call(null, 'POST', `/api/orders/${order.id}/customer-action`, { action: 'exchange', targetSize: 'L', phone: '0901234567' });
  await outbox(5);
  const [rma] = (await call(staff, 'GET', '/api/admin/rma')).body.rmaRequests;
  await call(staff, 'POST', `/api/admin/rma/${rma.id}/resolve`, { decision: 'reject', note: 'Áo đã giặt' });
  await outbox(6);
  assert.equal(inbox.length, 5);
  assert.ok(inbox.some((mail) => mail.html.includes('Áo đã giặt')));

  // Refused by the server: nothing changed, so nothing is announced
  assert.equal((await call(staff, 'PATCH', `/api/orders/${order.id}`, { status: 'packing' })).status, 409);
  await new Promise((r) => setTimeout(r, 50));
  await outbox(6);
});

test('demo addresses are never emailed, and a refused Gmail login does not stop an order', async () => {
  const sent = inbox.length;
  await placeOrder('minhkhoi@fitmate.vn');
  assert.equal((await outbox(7)).find((mail) => mail.recipientEmail === 'minhkhoi@fitmate.vn').status, 'delivered_sandbox');
  refuseLogin = true;
  assert.equal((await placeOrder('hoa@example.com')).status, 201);
  assert.equal((await outbox(8)).find((mail) => mail.recipientEmail === 'hoa@example.com').status, 'failed');
  refuseLogin = false;
  assert.equal(inbox.length, sent);
});

test('forgot password: the emailed link sets a new password once and signs every device out', async () => {
  const person = { name: 'Trần Hoa', phone: '0912345678', email: 'hoa.tran@example.com', password: 'matkhau-cu' };
  const { token: session } = (await call(null, 'POST', '/api/auth/register', person)).body;
  await outbox(9);
  assert.match(inbox.at(-1).html, /FITCLUB50K/);
  const sent = inbox.length;

  const unknown = await forgot('khong-co@example.com');
  const known = await forgot(person.phone);
  assert.deepEqual([unknown.status, known.status], [200, 200]);
  assert.equal(unknown.body.message.replace('khong-co@example.com', ''), known.body.message.replace(person.phone, ''));
  const emails = await outbox(10);
  assert.equal(inbox.length, sent + 1);
  assert.equal(inbox.at(-1).to, person.email);
  const token = inbox.at(-1).html.match(/reset-password#token=([\w.-]+)/)[1];
  // Staff can read the outbox, so the link must not be there
  assert.ok(!emails.some((mail) => mail.htmlBody.includes(token)));

  const reset = (value, newPassword = 'matkhau-moi') => call(null, 'POST', '/api/auth/reset-password', { token: value, newPassword });
  assert.equal((await reset(token, 'ngan')).status, 400);
  const [id, expires, signature] = token.split('.');
  for (const bad of ['', 'a.b.c', `${id}.${Number(expires) + 1}.${signature}`, `${id}.1.${signature}`]) {
    assert.equal((await reset(bad)).body.code, 'RESET_LINK_INVALID');
  }
  assert.equal((await login(person.email, person.password)).status, 200);
  assert.equal((await reset(token)).status, 200);
  assert.equal((await reset(token, 'lan-thu-hai')).body.code, 'RESET_LINK_INVALID');
  assert.equal((await login(person.email, person.password)).status, 401);
  assert.equal((await login(person.email, 'matkhau-moi')).status, 200);
  assert.equal((await call(session, 'GET', '/api/auth/me')).body.user, null);
  await outbox(11);
  assert.match(inbox.at(-1).html, /vừa được đổi/);
});

test('members are emailed about their account, points, restock, commission, review replies and their own order changes', async () => {
  const count = () => getEmailsFromOutbox({ limit: 100 }).length;
  /** Runs one action and returns the emails it caused. */
  const emailsOf = async (action, expected = 1) => {
    const [before, seen] = [count(), inbox.length];
    const res = await action();
    assert.ok(res.status < 300, JSON.stringify(res.body));
    await outbox(before + expected);
    return { res, mails: inbox.slice(seen) };
  };
  const join = (name, phone, email) => call(null, 'POST', '/api/auth/register', { name, phone, email, password: 'matkhau-123' });
  const admin = (await login('admin@fitmate.vn', 'admin123')).body.token;

  const { res: { body: { token, user } } } = await emailsOf(() => join('Mai An', '0912345001', 'mai@example.com'));
  const only = async (action, pattern, to = 'mai@example.com') => {
    const { res, mails } = await emailsOf(action);
    assert.equal(mails.length, 1);
    assert.equal(mails[0].to, to);
    assert.match(mails[0].html, pattern);
    return res.body;
  };

  await only(() => call(token, 'POST', '/api/auth/change-password', { currentPassword: 'matkhau-123', newPassword: 'matkhau-456' }), /vừa được đổi/);
  await only(() => call(admin, 'POST', `/api/admin/customers/${user.id}/grant-points`, { points: 200, reason: 'Quà sinh nhật' }), /Quà sinh nhật/);

  // No email typed at checkout: the account's own address is used
  const { order } = await only(() => call(token, 'POST', '/api/orders', {
    customer: { name: 'Mai An', phone: '0912345001', address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' },
    paymentMethod: 'COD', items: [{ productId: 'prod-01', size: 'M', quantity: 1 }],
  }), /ghi nhận/);
  const act = (body) => call(token, 'POST', `/api/orders/${order.id}/customer-action`, body);
  await only(() => act({ action: 'update_address', newAddress: '99 Nguyễn Huệ, Hà Nội' }), /99 Nguyễn Huệ/);
  await only(() => act({ action: 'cancel' }), /Bạn đã hủy đơn này/);

  const { review } = (await call(token, 'POST', '/api/products/prod-05/reviews', { rating: 5, comment: 'Vải mát' })).body;
  await only(() => call(admin, 'POST', `/api/admin/reviews/prod-05/${review.id}/reply`, { text: 'Cảm ơn Mai An' }), /Cảm ơn Mai An/);

  // A partner hears about approval, then about an order through their link, next to the buyer's own confirmation
  await call(token, 'POST', '/api/affiliate/join', { channel: 'tiktok.com/@mai', bank: { bankName: 'VCB', accountNo: '0123456789', accountName: 'MAI AN' }, acceptTerms: true });
  const { partners } = (await call(admin, 'GET', '/api/admin/affiliate')).body;
  const partner = partners.find((entry) => entry.userId === user.id);
  await only(() => call(admin, 'PATCH', `/api/admin/affiliate/partners/${partner.id}`, { status: 'active' }), new RegExp(partner.code));
  const { clickId } = (await call(null, 'POST', '/api/affiliate/click', { code: partner.code, sessionId: crypto.randomUUID(), productId: 'prod-01' })).body;
  const sale = await emailsOf(() => call(null, 'POST', '/api/orders', {
    customer: { name: 'Khách Mua', phone: '0912345002', address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh', email: 'khach@example.com' },
    paymentMethod: 'COD', items: [{ productId: 'prod-01', size: 'M', quantity: 1 }], affiliateClickId: clickId,
  }), 2);
  assert.deepEqual(sale.mails.map((mail) => mail.to).sort(), ['khach@example.com', 'mai@example.com']);
  assert.ok(sale.mails.some((mail) => mail.html.includes('Có đơn mới qua link của bạn')));

  const setStock = (stock) => {
    const db = loadDb();
    const product = db.products.find((entry) => entry.id === 'prod-05');
    const variants = product.colorOptions?.find((entry) => !entry.linkedProductId || entry.linkedProductId === product.id)?.variants || product.variants;
    variants[0].stock = stock;
    saveDb(db);
    const option = product.colorOptions?.find((entry) => entry.variants === variants);
    return { size: variants[0].size, color: option?.label || product.colorLabel, colorSlug: option?.slug };
  };
  assert.ok((await call(token, 'POST', '/api/products/prod-05/restock-alert', setStock(0))).status < 300);
  setStock(5);
  const alert = loadDb().restockAlerts.find((entry) => entry.userId === user.id);
  await only(() => call(admin, 'POST', `/api/admin/restock-alerts/${alert.id}/fulfill`), /Sản phẩm đã có hàng/);
});
