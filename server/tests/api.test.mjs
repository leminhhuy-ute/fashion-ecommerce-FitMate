import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const TEST_DB = path.join(os.tmpdir(), `fitmate_test_${Date.now()}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.FITMATE_DEMO_PAYMENTS = '1';
process.env.NODE_ENV = 'test';
delete process.env.FITMATE_PICKUP_ADDRESS;
delete process.env.RESEND_API_KEY;

const { app } = await import('../index.mjs');
const { getRawSqliteConnection, invalidateDbCache } = await import('../data/store.mjs');

let server;
let baseUrl;
let memberToken;
let memberBToken;
let staffToken;
let adminToken;

async function req(p, opts = {}) {
  const res = await fetch(`${baseUrl}${p}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, headers: res.headers, json, text };
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const m = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'minhkhoi@fitmate.vn', password: '123456' }),
  });
  memberToken = m.json.token;

  const regB = await req('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Trần Thu Hà',
      email: 'thuha@fitmate.vn',
      phone: '0909888777',
      password: 'password123',
      address: '268 Lý Thường Kiệt, Quận 10, TP.HCM',
    }),
  });
  memberBToken = regB.json.token;

  const s = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'staff@fitmate.vn', password: 'staff123' }),
  });
  staffToken = s.json.token;

  const a = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'admin@fitmate.vn', password: 'admin123' }),
  });
  adminToken = a.json.token;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  try {
    const conn = getRawSqliteConnection();
    if (conn && typeof conn.close === 'function') conn.close();
  } catch {}
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      if (fs.existsSync(TEST_DB + suffix)) fs.unlinkSync(TEST_DB + suffix);
    } catch {}
  }
});

// 1
test('1. Security headers & persistent SQLite rate_limits are active', async () => {
  const res = await req('/api/meta');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'SAMEORIGIN');

  const aiRes = await req('/api/ai/gemini-config');
  assert.equal(aiRes.status, 200);
  assert.ok(Number(aiRes.headers.get('x-ratelimit-limit')) > 0);

  const sqlite = getRawSqliteConnection();
  const rlCount = sqlite.prepare('SELECT COUNT(*) AS c FROM rate_limits').get().c;
  assert.ok(rlCount >= 1, 'Expected persistent rate_limits bucket in SQLite');
});

// 2
test('2. Strict RBAC protects Admin & Staff endpoints and exposes Normalized SQLite WAL info', async () => {
  const guestRes = await req('/api/admin/analytics');
  assert.equal(guestRes.status, 401);

  const memRes = await req('/api/admin/analytics', {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(memRes.status, 403);

  const staffRes = await req('/api/admin/analytics', {
    headers: { Authorization: `Bearer ${staffToken}` },
  });
  assert.equal(staffRes.status, 200);
  assert.equal(staffRes.json.actorRole, 'staff');

  const adminRes = await req('/api/admin/analytics', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminRes.status, 200);
  assert.match(adminRes.json.storageInfo.engine, /SQLite 3/);
  assert.match(adminRes.json.storageInfo.engine, /Normalized/);
});

// 3
test('3. POST /api/ai/gemini-config is strictly locked to Admin only', async () => {
  const guestRes = await req('/api/ai/gemini-config', {
    method: 'POST',
    body: JSON.stringify({ apiKey: 'AIzaTestGuest' }),
  });
  assert.equal(guestRes.status, 401);

  const memberRes = await req('/api/ai/gemini-config', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ apiKey: 'AIzaTestMember' }),
  });
  assert.equal(memberRes.status, 403);

  const staffRes = await req('/api/ai/gemini-config', {
    method: 'POST',
    headers: { Authorization: `Bearer ${staffToken}` },
    body: JSON.stringify({ apiKey: 'AIzaTestStaff' }),
  });
  assert.equal(staffRes.status, 403);
});

// 4
test('4. Saved Outfits enforces login & per-user ownership isolation', async () => {
  const guestPost = await req('/api/saved-outfits', {
    method: 'POST',
    body: JSON.stringify({ title: 'Guest Test', itemIds: ['prod-01'] }),
  });
  assert.equal(guestPost.status, 401);

  const created = await req('/api/saved-outfits', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      title: 'Bộ test cuối tuần',
      occasion: 'Đi chơi',
      itemIds: ['prod-01', 'prod-69'],
    }),
  });
  assert.equal(created.status, 201);
  const outfitId = created.json.outfit.id;

  const listA = await req('/api/saved-outfits', {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(listA.status, 200);
  assert.ok(listA.json.outfits.some((o) => o.id === outfitId && o.items.length === 2));

  // User B should NOT see User A's saved outfit and receives 403 on DELETE
  const listB = await req('/api/saved-outfits', {
    headers: { Authorization: `Bearer ${memberBToken}` },
  });
  assert.equal(listB.status, 200);
  assert.ok(!listB.json.outfits.some((o) => o.id === outfitId));

  const forbiddenDel = await req(`/api/saved-outfits/${outfitId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${memberBToken}` },
  });
  assert.equal(forbiddenDel.status, 403);

  const ownDel = await req(`/api/saved-outfits/${outfitId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(ownDel.status, 200);
});

// 5
test('5. PUT /api/profile enforces strict field whitelist (blocks mass assignment)', async () => {
  const putRes = await req('/api/profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${memberBToken}` },
    body: JSON.stringify({
      name: 'Thu Hà Updated',
      wishlistIds: ['prod-01', 'prod-02', 'invalid-prod-999'],
      role: 'admin',
      isAdmin: true,
      loyaltyPoints: 999999,
      balance: 999999,
    }),
  });
  assert.equal(putRes.status, 200);
  assert.equal(putRes.json.profile.name, 'Thu Hà Updated');
  assert.deepEqual(putRes.json.profile.wishlistIds, ['prod-01', 'prod-02']);
  assert.equal(putRes.json.profile.role, undefined);
  assert.equal(putRes.json.profile.isAdmin, undefined);
  assert.equal(putRes.json.profile.loyaltyPoints, undefined);

  const meRes = await req('/api/auth/me', {
    headers: { Authorization: `Bearer ${memberBToken}` },
  });
  assert.equal(meRes.json.user.role, 'member');
});

// 6
test('6. Per-user state isolation separates closet, wishlist, profile & credits in user_states', async () => {
  const addClosetB = await req('/api/closet', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberBToken}` },
    body: JSON.stringify({
      name: 'Áo Blazer Riêng Của Hà',
      category: 'outerwear',
      subCategory: 'Blazer',
      color: 'black',
    }),
  });
  assert.equal(addClosetB.status, 201);

  const closetA = await req('/api/closet', {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  const closetB = await req('/api/closet', {
    headers: { Authorization: `Bearer ${memberBToken}` },
  });
  assert.ok(!closetA.json.closet.some((item) => item.name === 'Áo Blazer Riêng Của Hà'));
  assert.ok(closetB.json.closet.some((item) => item.name === 'Áo Blazer Riêng Của Hà'));

  const profA = await req('/api/profile', { headers: { Authorization: `Bearer ${memberToken}` } });
  assert.ok(!Array.isArray(profA.json.profile.wishlistIds) || !profA.json.profile.wishlistIds.includes('prod-02'));
});

// 7
test('7. Relational SQLite schema populates normalized tables directly', async () => {
  const sqlite = getRawSqliteConnection();
  const counts = {
    users: sqlite.prepare('SELECT COUNT(*) AS c FROM users').get().c,
    products: sqlite.prepare('SELECT COUNT(*) AS c FROM products').get().c,
    variants: sqlite.prepare('SELECT COUNT(*) AS c FROM product_variants').get().c,
    vouchers: sqlite.prepare('SELECT COUNT(*) AS c FROM vouchers').get().c,
    orders: sqlite.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
    orderItems: sqlite.prepare('SELECT COUNT(*) AS c FROM order_items').get().c,
    userStates: sqlite.prepare('SELECT COUNT(*) AS c FROM user_states').get().c,
  };
  assert.ok(counts.users >= 4);
  assert.ok(counts.products >= 120);
  assert.ok(counts.variants >= 300);
  assert.ok(counts.vouchers >= 4);
  assert.ok(counts.orders >= 1);
  assert.ok(counts.orderItems >= 1);
  assert.ok(counts.userStates >= 2);
});

// 8
test('8. Session TTL expiration rejects expired tokens with 401 and purges session', async () => {
  const tempLogin = await req('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ identifier: 'thuha@fitmate.vn', password: 'password123' }),
  });
  assert.equal(tempLogin.status, 200);
  const expiredTok = tempLogin.json.token;

  const sqlite = getRawSqliteConnection();
  sqlite.prepare('UPDATE sessions SET expires_at = ? WHERE token = ?').run(Date.now() - 1000, expiredTok);
  invalidateDbCache();

  const meRes = await req('/api/auth/me', {
    headers: { Authorization: `Bearer ${expiredTok}` },
  });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.json.user, null);

  const privRes = await req('/api/profile', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${expiredTok}` },
    body: JSON.stringify({ name: 'Should Fail' }),
  });
  assert.equal(privRes.status, 401);
});

// 9
test('9. Natural-language Smart Search parses Vietnamese price, gender & category intent', async () => {
  const res = await req(`/api/products/smart-search?q=${encodeURIComponent('áo nam dưới 400k')}`);
  assert.equal(res.status, 200);
  assert.ok(res.json.chips.length >= 2);
  assert.ok(res.json.products.length > 0);
  for (const p of res.json.products) {
    assert.ok(p.price <= 400000, `Expected <= 400000, got ${p.price}`);
    assert.equal(p.category, 'top');
    assert.ok(p.personalFit?.score >= 76 && p.personalFit?.score <= 98);
  }
});

// 10
test('10. Admin dynamic Voucher creation applies accurate discount at checkout', async () => {
  const vRes = await req('/api/admin/vouchers', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      code: 'TEST25K',
      type: 'fixed',
      value: 25000,
      minSubtotal: 100000,
      memberOnly: false,
    }),
  });
  assert.equal(vRes.status, 201);

  const ordRes = await req('/api/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      customer: { name: 'Minh Khôi', phone: '0908662418', address: '124 Nguyễn Trãi, Q.1' },
      paymentMethod: 'COD',
      promoCode: 'TEST25K',
      items: [{ productId: 'prod-01', size: 'M', quantity: 1 }],
    }),
  });
  assert.equal(ordRes.status, 201);
  assert.equal(ordRes.json.order.discount, 25000);
  assert.equal(ordRes.json.order.promoCode, 'TEST25K');
});

// 11
test('11. FitPoint loyalty reward redemption deducts points and issues active voucher', async () => {
  const beforeProf = await req('/api/profile', {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  const ptsBefore = beforeProf.json.credits.loyaltyPoints;
  assert.ok(ptsBefore >= 100);

  const redeem = await req('/api/rewards/redeem', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ rewardId: 'rw-30k' }),
  });
  assert.equal(redeem.status, 201);
  assert.equal(redeem.json.credits.loyaltyPoints, ptsBefore - 100);
  assert.equal(redeem.json.voucher.value, 30000);
  assert.ok(redeem.json.voucher.code.startsWith('RW30K'));
});

// 12
test('12. Customer Order Cancel atomically restores product variant stock in SQLite', async () => {
  const pBefore = (await req('/api/products/prod-03')).json.product;
  const stockMBefore = pBefore.variants.find((v) => v.size === 'M').stock;

  const ordRes = await req('/api/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      customer: { name: 'Minh Khôi', phone: '0908662418', address: '124 Nguyễn Trãi, Q.1' },
      paymentMethod: 'COD',
      items: [{ productId: 'prod-03', size: 'M', quantity: 2 }],
    }),
  });
  assert.equal(ordRes.status, 201);

  const pDuring = (await req('/api/products/prod-03')).json.product;
  assert.equal(pDuring.variants.find((v) => v.size === 'M').stock, stockMBefore - 2);

  const cancelRes = await req(`/api/orders/${ordRes.json.order.id}/customer-action`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ action: 'cancel', reason: 'Đổi ý' }),
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.json.order.status, 'cancelled');

  const pAfter = (await req('/api/products/prod-03')).json.product;
  assert.equal(pAfter.variants.find((v) => v.size === 'M').stock, stockMBefore);
});

// 13
test('13. 15-day RMA policy rejects exchange requests on orders older than 15 days (RMA_EXPIRED)', async () => {
  const ordRes = await req('/api/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      customer: { name: 'Minh Khôi', phone: '0908662418', address: '124 Nguyễn Trãi, Q.1' },
      paymentMethod: 'COD',
      items: [{ productId: 'prod-01', size: 'M', quantity: 1 }],
    }),
  });
  assert.equal(ordRes.status, 201);
  const oldOrderId = ordRes.json.order.id;

  const sqlite = getRawSqliteConnection();
  const twentyDaysAgo = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString();
  sqlite.prepare('UPDATE orders SET created_at = ? WHERE id = ?').run(twentyDaysAgo, oldOrderId);
  invalidateDbCache();

  const exRes = await req(`/api/orders/${oldOrderId}/customer-action`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ action: 'exchange', targetSize: 'L', reason: 'Đổi muộn' }),
  });
  assert.equal(exRes.status, 400);
  assert.equal(exRes.json.code, 'RMA_EXPIRED');
});

// 14
test('14. Order -> Customer 15-day size exchange -> Admin RMA atomic SQLite stock swap', async () => {
  const pBefore = (await req('/api/products/prod-01')).json.product;
  const stockMBefore = pBefore.variants.find((v) => v.size === 'M').stock;
  const stockLBefore = pBefore.variants.find((v) => v.size === 'L').stock;

  const ordRes = await req('/api/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      customer: { name: 'Minh Khôi', phone: '0908662418', address: '124 Nguyễn Trãi, Q.1' },
      paymentMethod: 'COD',
      items: [{ productId: 'prod-01', size: 'M', quantity: 1 }],
    }),
  });
  assert.equal(ordRes.status, 201);
  const orderId = ordRes.json.order.id;

  const exRes = await req(`/api/orders/${orderId}/customer-action`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({ action: 'exchange', targetSize: 'L', reason: 'Muốn mặc rộng hơn' }),
  });
  assert.equal(exRes.status, 200);
  const rmaId = exRes.json.order.exchangeRequest.id;
  assert.ok(rmaId.startsWith('RMA-'));

  const resolveRes = await req(`/api/admin/rma/${rmaId}/resolve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${staffToken}` },
    body: JSON.stringify({ decision: 'approve' }),
  });
  assert.equal(resolveRes.status, 200);
  assert.equal(resolveRes.json.rma.status, 'approved');

  const pAfter = (await req('/api/products/prod-01')).json.product;
  assert.equal(pAfter.variants.find((v) => v.size === 'M').stock, stockMBefore);
  assert.equal(pAfter.variants.find((v) => v.size === 'L').stock, stockLBefore - 1);
});

// 15
test('15. Interactive Sandbox Payment Gateway (OTP 000000 vs 123456), HTML Confirmation Email & CSV BOM', async () => {
  const quote = await req('/api/orders/quote', {
    method: 'POST',
    body: JSON.stringify({ items: [{ productId: 'prod-02', size: 'M', quantity: 1 }] }),
  });
  assert.equal(quote.status, 200);
  // Init VNPay sandbox session
  const initRes = await req('/api/payments/sandbox/init', {
    method: 'POST',
    body: JSON.stringify({ provider: 'VNPAY', amount: quote.json.total, orderMemo: 'FITMATE 662418' }),
  });
  assert.equal(initRes.status, 201);
  assert.ok(initRes.json.sessionId.startsWith('SBX-'));

  // Reject OTP 000000
  const failOtp = await req('/api/payments/sandbox/verify', {
    method: 'POST',
    body: JSON.stringify({ sessionId: initRes.json.sessionId, otp: '000000' }),
  });
  assert.equal(failOtp.status, 400);
  assert.equal(failOtp.json.code, 'SANDBOX_OTP_FAILED');

  // Accept OTP 123456
  const okOtp = await req('/api/payments/sandbox/verify', {
    method: 'POST',
    body: JSON.stringify({ sessionId: initRes.json.sessionId, otp: '123456' }),
  });
  assert.equal(okOtp.status, 200);
  assert.ok(okOtp.json.transactionRef.startsWith('VNP-'));

  // Place paid order with transactionRef & verify Confirmation Email in email_outbox
  const paidOrderRes = await req('/api/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${memberToken}` },
    body: JSON.stringify({
      customer: {
        name: 'Minh Khôi',
        phone: '0908662418',
        email: 'minhkhoi@fitmate.vn',
        address: '124 Nguyễn Trãi, Q.1',
      },
      paymentMethod: 'SANDBOX_VNPAY',
      transactionRef: okOtp.json.transactionRef,
      items: [{ productId: 'prod-02', size: 'M', quantity: 1 }],
    }),
  });
  assert.equal(paidOrderRes.status, 201);
  assert.equal(paidOrderRes.json.order.paymentStatus, 'paid');
  assert.equal(paidOrderRes.json.order.transactionRef, okOtp.json.transactionRef);

  const emailRes = await req(`/api/orders/${paidOrderRes.json.order.id}/confirmation-email`, {
    headers: { Authorization: `Bearer ${memberToken}` },
  });
  assert.equal(emailRes.status, 200);
  assert.ok(emailRes.json.email.htmlBody.includes(paidOrderRes.json.order.id));
  assert.equal(emailRes.json.email.recipientEmail, 'minhkhoi@fitmate.vn');

  // Bulk stock update + Excel UTF-8 BOM CSV export
  const bulkRes = await req('/api/admin/inventory/bulk', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({
      updates: [{ productId: 'prod-02', size: 'M', stock: 19 }],
      reason: 'Kiểm kho định kỳ test',
    }),
  });
  assert.equal(bulkRes.status, 200);
  assert.equal(bulkRes.json.applied[0].stockAfter, 19);

  const ordCsvRes = await fetch(`${baseUrl}/api/admin/export/orders.csv`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(ordCsvRes.status, 200);
  const ordCsvBuf = Buffer.from(await ordCsvRes.arrayBuffer());
  assert.deepEqual([...ordCsvBuf.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  assert.ok(ordCsvBuf.subarray(3).toString('utf-8').startsWith('Mã đơn,'));
});


test('Guest COD uses a server quote, rejects incomplete details and invalid voucher or delivery before creating an order', async () => {
  const product = (await req('/api/products/prod-01')).json.product;
  const option = product.colorOptions[0];
  const variant = option.variants.find((item) => item.stock >= 2);
  const line = { productId: product.id, size: variant.size, colorSlug: option.slug, quantity: 1, price: 1 };
  const items = [line];
  const post = (url, body) => req(url, { method: 'POST', body: JSON.stringify(body) });
  const missing = await post('/api/orders', { items });
  assert.equal(missing.status, 400);
  const orderCount = getRawSqliteConnection().prepare('SELECT COUNT(*) AS count FROM orders').get().count;
  const invalidVoucher = await post('/api/orders/quote', { items: [line, line], promoCode: 'OUTFITCOMBO' });
  assert.match(invalidVoucher.json.voucherError, /2 dòng/);
  const invalidColor = await post('/api/orders/quote', { items: [{ ...line, colorSlug: 'unavailable-color' }] });
  assert.equal(invalidColor.status, 400);
  const pickup = await post('/api/orders/quote', { items, deliveryMethod: 'pickup' });
  assert.equal(pickup.status, 400);
  const express = await post('/api/orders/quote', { items, shippingSpeed: 'express_2h' });
  assert.equal(express.status, 400);

  const promoCode = 'FITMATE10';
  const quote = await post('/api/orders/quote', { items, promoCode });
  assert.equal(quote.json.subtotal, product.price);
  assert.equal(quote.json.discount, Math.round(product.price * 0.1));
  const customer = { name: 'Khach Kiem Thu', phone: '0901234000', address: '12 Duong Kiem Thu, TP HCM' };
  assert.equal((await post('/api/orders', { items, customer, paymentMethod: 'VNPAY' })).status, 400);
  assert.equal((await post('/api/orders', { items, customer, expectedTotal: 1 })).status, 409);
  assert.equal(getRawSqliteConnection().prepare('SELECT COUNT(*) AS count FROM orders').get().count, orderCount);
  const attribution = { sessionId: '123e4567-e89b-12d3-a456-426614174000', utm: { source: 'campus', medium: 'partner', campaign: 'private@example.invalid' } };
  const event = { ...attribution, event: 'view_product', productId: product.id };
  await post('/api/telemetry', event);
  await post('/api/telemetry', event);
  const created = await post('/api/orders', { items, customer, promoCode, attribution, expectedTotal: quote.json.total });
  assert.equal(created.status, 201);
  assert.equal(created.json.order.total, quote.json.total);
  assert.equal(created.json.order.customer.email, '');
  assert.equal(created.json.order.paymentMethod, 'COD');

  const move = (status) => req('/api/orders/' + created.json.order.id, {
    method: 'PATCH', headers: { Authorization: 'Bearer ' + staffToken }, body: JSON.stringify({ status }),
  });
  assert.equal((await move('delivered')).status, 200);
  assert.equal((await move('shipping')).status, 200);
  assert.equal((await move('delivered')).status, 200);
  const records = getRawSqliteConnection().prepare(
    'SELECT event, utm_source, utm_medium, utm_campaign FROM storefront_funnel WHERE session_id = ? ORDER BY event'
  ).all(attribution.sessionId);
  assert.deepEqual(records.map((row) => row.event), ['order_created', 'order_delivered', 'view_product']);
  assert.ok(records.every((row) => row.utm_source === 'campus' && row.utm_medium === 'partner' && row.utm_campaign === null));
});

test('Restock notification requires the exact variant in stock and reaches only the subscribing account', async () => {
  const product = (await req('/api/products/prod-01')).json.product;
  const color = product.colorOptions.find((option) => option.variants.some((variant) => !variant.stock));
  const size = color.variants.find((variant) => !variant.stock).size;
  const body = JSON.stringify({ size, color: color.label, colorSlug: color.slug });
  const memberHeaders = { Authorization: 'Bearer ' + memberToken };
  const staffHeaders = { Authorization: 'Bearer ' + staffToken };
  const alertUrl = '/api/products/' + product.id + '/restock-alert';
  assert.equal((await req(alertUrl, { method: 'POST', body })).status, 401);
  assert.equal((await req(alertUrl, { method: 'POST', headers: memberHeaders, body })).status, 201);
  assert.equal((await req(alertUrl, { method: 'POST', headers: memberHeaders, body })).status, 200);
  const dashboard = await req('/api/admin/analytics', { headers: staffHeaders });
  const alert = dashboard.json.restockAlerts.find((entry) => entry.colorSlug === color.slug && entry.size === size);
  const fulfill = () => req('/api/admin/restock-alerts/' + alert.id + '/fulfill', { method: 'POST', headers: staffHeaders });
  assert.equal((await fulfill()).status, 409);
  const update = await req('/api/admin/inventory/bulk', {
    method: 'PATCH', headers: staffHeaders,
    body: JSON.stringify({ updates: [{ productId: product.id, colorSlug: color.slug, size, stock: 3 }] }),
  });
  assert.equal(update.status, 200);
  assert.equal((await fulfill()).status, 200);
  assert.equal((await fulfill()).status, 404);
  const member = await req('/api/notifications', { headers: memberHeaders });
  const other = await req('/api/notifications', { headers: { Authorization: 'Bearer ' + memberBToken } });
  const matches = (notification) => notification.type === 'restock' && notification.link.endsWith('color=' + color.slug);
  assert.equal(member.json.notifications.filter(matches).length, 1);
  assert.equal(other.json.notifications.filter(matches).length, 0);
});


test('Verified purchase badges follow delivered orders owned by the reviewer', async () => {
  const product = (await req('/api/products/prod-01')).json.product;
  const color = product.colorOptions[0];
  const size = color.variants.find((variant) => variant.stock > 0).size;
  const member = { Authorization: 'Bearer ' + memberBToken };
  const review = await req('/api/products/' + product.id + '/reviews', {
    method: 'POST', headers: member,
    body: JSON.stringify({ rating: 4, purchasedSize: size, comment: 'Góp ý sản phẩm trong môi trường thử nghiệm.' }),
  });
  assert.equal(review.status, 201);
  assert.equal(review.json.review.verifiedPurchase, false);
  assert.ok(!Object.hasOwn(review.json.review, 'userId'));
  const created = await req('/api/orders', {
    method: 'POST', headers: member,
    body: JSON.stringify({
      customer: { name: 'Khach Thu Nghiem', phone: '0901234000', address: '12 Duong Kiem Thu, TP HCM' },
      items: [{ productId: product.id, colorSlug: color.slug, size, quantity: 1 }],
    }),
  });
  assert.equal(created.status, 201);
  const delivered = await req('/api/orders/' + created.json.order.id, {
    method: 'PATCH', headers: { Authorization: 'Bearer ' + staffToken }, body: JSON.stringify({ status: 'delivered' }),
  });
  assert.equal(delivered.status, 200);
  const detail = await req('/api/products/' + product.id);
  assert.equal(detail.json.reviews.find((entry) => entry.id === review.json.review.id).verifiedPurchase, true);
});
