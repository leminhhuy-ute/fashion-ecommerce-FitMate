import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TEST_DB = path.join(os.tmpdir(), `fitmate_affiliate_${process.pid}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'test';
delete process.env.RESEND_API_KEY;

const { app } = await import('../index.mjs');
const { getRawSqliteConnection } = await import('../data/store.mjs');

let server;
let baseUrl;
let admin;
let staff;
let partner;
let code;
let phoneCount = 0;

async function call(token, method, route, body) {
  const res = await fetch(baseUrl + route, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
const login = async (identifier, password) => (await call(null, 'POST', '/api/auth/login', { identifier, password })).body.token;
const newPhone = () => `09150000${String(++phoneCount).padStart(2, '0')}`;
async function register(name) {
  const phone = newPhone();
  const email = `aff${phone}@example.com`;
  const { body } = await call(null, 'POST', '/api/auth/register', { name, phone, email, password: 'password123' });
  return { token: body.token, user: body.user, phone, email };
}
const click = async (clickCode = code, token = null, sessionId = crypto.randomUUID(), more = {}) =>
  (await call(token, 'POST', '/api/affiliate/click', { code: clickCode, sessionId, productId: 'prod-01', ...more })).body.clickId;
const stocked = async () => (await call(null, 'GET', '/api/products')).body.products
  .flatMap((product) => (product.colorOptions?.[0]?.variants || product.variants).map((variant) => ({ product, variant })))
  .find(({ variant }) => variant.stock > 1);
async function order(affiliateClickId, extra = {}, token = null) {
  const { product, variant } = await stocked();
  const { status, body } = await call(token, 'POST', '/api/orders', {
    items: [{ productId: product.id, size: variant.size, quantity: 1 }], paymentMethod: 'COD', affiliateClickId,
    customer: { name: 'Khách Mua', phone: newPhone(), address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' }, ...extra,
  });
  assert.equal(status, 201, body.error);
  return body.order;
}
const setStatus = (id, status) => call(staff, 'PATCH', `/api/orders/${id}`, { status });
const mine = async () => (await call(partner.token, 'GET', '/api/affiliate')).body;
const adminView = async () => (await call(admin, 'GET', '/api/admin/affiliate')).body;
const commissionOf = async (id) => (await adminView()).orders.find((entry) => entry.id === id);
const settings = (body) => call(admin, 'PATCH', '/api/admin/affiliate/settings', body);

const JOIN = {
  channel: 'https://tiktok.com/@phoido', acceptTerms: true,
  bank: { bankName: 'Vietcombank', accountNo: '0123 456 789', accountName: 'Lan Chi' },
};

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  admin = await login('admin@fitmate.vn', 'admin123');
  staff = await login('staff@fitmate.vn', 'staff123');
  partner = await register('Đỗ Lan Chi');
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  getRawSqliteConnection().close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(TEST_DB + suffix, { force: true });
});

test('A member signs up, waits for approval, and only then can their link earn', async () => {
  assert.equal((await call(null, 'POST', '/api/affiliate/join', JOIN)).status, 401);
  assert.equal((await call(staff, 'POST', '/api/affiliate/join', JOIN)).status, 403);
  assert.equal((await call(partner.token, 'POST', '/api/affiliate/join', { ...JOIN, acceptTerms: false })).status, 400);
  assert.equal((await call(partner.token, 'POST', '/api/affiliate/join', { ...JOIN, bank: { ...JOIN.bank, accountNo: '12a' } })).status, 400);
  const joined = await call(partner.token, 'POST', '/api/affiliate/join', JOIN);
  assert.equal(joined.status, 200);
  assert.equal(joined.body.partner.status, 'pending');
  assert.equal(joined.body.partner.bank.accountNo, '0123456789');
  code = joined.body.partner.code;
  assert.match(code, /^DOLANCHI\d{3}$/);
  assert.equal((await call(partner.token, 'POST', '/api/affiliate/join', JOIN)).status, 409);
  assert.equal(await click(), null);

  const { id } = joined.body.partner;
  const approve = (token) => call(token, 'PATCH', `/api/admin/affiliate/partners/${id}`, { status: 'active' });
  assert.equal((await approve(partner.token)).status, 403);
  assert.equal((await approve(staff)).status, 403);
  assert.equal((await call(staff, 'GET', '/api/admin/affiliate')).status, 403);
  assert.equal((await call(admin, 'GET', '/api/admin/analytics')).body.affiliateTodo, 1);
  assert.equal((await approve(admin)).status, 200);
  assert.equal((await call(admin, 'GET', '/api/admin/analytics')).body.affiliateTodo, 0);
  assert.equal((await call(partner.token, 'GET', '/api/auth/me')).body.user.affiliateCode, code);
});

test('Clicks count once per visit and never for the partner', async () => {
  const session = crypto.randomUUID();
  const first = await click(code, null, session);
  assert.ok(first);
  assert.equal(await click(code.toLowerCase(), null, session), first);
  assert.equal(await click(code, partner.token), null);
  assert.equal(await click('KHONGCO123'), null);
  assert.equal((await mine()).summary.clicks, 1);
  assert.notEqual(await click(code, null, session, { subId: 'tiktok' }), first);
  assert.deepEqual((await mine()).clicks.map((row) => [row.subId, row.count]), [['', 1], ['tiktok', 1]]);
});

test('An order through the link earns a commission on the goods, hidden from the buyer and without buyer details', async () => {
  const buyer = await register('Người Mua');
  const placed = await order(await click(), { customer: { name: 'Người Mua', phone: buyer.phone, address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' } }, buyer.token);
  assert.equal('affiliate' in placed, false);
  assert.equal(JSON.stringify((await call(buyer.token, 'GET', '/api/orders')).body).includes(code), false);

  const entry = await commissionOf(placed.id);
  assert.equal(entry.base, placed.subtotal - placed.discount);
  const { rates } = (await adminView()).settings;
  assert.equal(entry.commission, Math.min(50000, Math.round(entry.base * rates[placed.items[0].category] / 100)));
  const view = await mine();
  assert.equal(view.summary.pending, entry.commission);
  assert.equal(view.commissions.length, 1);
  assert.equal(JSON.stringify(view).includes(buyer.phone), false);
  assert.equal(JSON.stringify(view).includes(placed.id), false);
});

test('No commission for own purchases, made-up or expired clicks, friend referral orders, or a paused partner', async () => {
  const none = async (placed) => assert.equal(await commissionOf(placed.id), undefined);
  const customer = { name: 'Lan Chi', phone: newPhone(), address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' };
  await none(await order(await click(), {}, partner.token));
  await none(await order(await click(), { customer: { ...customer, phone: '+84' + partner.phone.slice(1) } }));
  await none(await order(await click(), { customer: { ...customer, email: partner.email.toUpperCase() } }));
  await none(await order(crypto.randomUUID()));
  await none(await order(code));

  const old = await click();
  getRawSqliteConnection().prepare('UPDATE affiliate_clicks SET created_at = ? WHERE id = ?')
    .run(new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString(), old);
  await none(await order(old));

  const friend = await register('Bạn Bè');
  await none(await order(await click(), { promoCode: friend.user.referralCode }));

  const earlier = await click();
  const { id } = (await mine()).partner;
  const change = (body) => call(admin, 'PATCH', `/api/admin/affiliate/partners/${id}`, body);
  await change({ status: 'paused', note: 'Kiểm tra kênh' });
  await none(await order(earlier));
  assert.equal((await change({ status: 'rejected' })).status, 409);
  await change({ status: 'active' });
  await settings({ enabled: false });
  await none(await order(earlier));
  await settings({ enabled: true });
});

test('A commission can be withdrawn only after delivery and the waiting period, and a cancelled order pays nothing', async () => {
  const { summary: start } = await mine();
  const kept = await order(await click());
  const dropped = await order(await click());
  const { commission } = await commissionOf(kept.id);
  await setStatus(dropped.id, 'cancelled');
  assert.equal((await commissionOf(dropped.id)).status, 'void');
  await setStatus(kept.id, 'delivered');
  assert.equal((await commissionOf(kept.id)).status, 'pending');
  assert.equal((await mine()).summary.pending, start.pending + commission);
  assert.equal((await call(partner.token, 'POST', '/api/affiliate/payouts')).status, 400);

  for (const bad of [{ holdDays: -1 }, { rates: { top: 51 } }, { rates: { top: 1.234 } }, { rates: { top: '' } }, { minPayout: 'abc' }]) {
    assert.equal((await settings(bad)).status, 400, JSON.stringify(bad));
  }
  await settings({ holdDays: 0, minPayout: 0 });
  assert.equal((await mine()).summary.available, commission);
});

test('A payout is requested once, rejected or paid by the admin, and reduced when a paid order comes back', async () => {
  const request = () => call(partner.token, 'POST', '/api/affiliate/payouts');
  const resolve = (id, decision, note = 'FT26357001') => call(admin, 'POST', `/api/admin/affiliate/payouts/${id}/resolve`, { decision, note });
  const { available } = (await mine()).summary;
  let payout = (await request()).body.payouts[0];
  assert.equal(payout.amount, available);
  assert.equal((await request()).status, 409);
  assert.equal((await call(staff, 'POST', `/api/admin/affiliate/payouts/${payout.id}/resolve`, { decision: 'paid', note: 'x123' })).status, 403);
  assert.equal((await resolve(payout.id, 'paid', '')).status, 400);
  assert.equal((await resolve(payout.id, 'rejected', 'Sai số tài khoản')).status, 200);
  assert.equal((await mine()).summary.available, available);

  payout = (await request()).body.payouts[0];
  assert.equal((await resolve(payout.id, 'paid')).status, 200);
  assert.equal((await resolve(payout.id, 'paid')).status, 409);
  assert.deepEqual([(await mine()).summary.available, (await mine()).summary.paid], [0, available]);

  // The paid order is returned later: its commission comes off the next payout, once
  const paidOrder = (await adminView()).orders.find((entry) => entry.status === 'paid');
  await setStatus(paidOrder.id, 'returned');
  assert.equal((await mine()).summary.available, -available);
  const orders = [await order(await click()), await order(await click())];
  for (const entry of orders) await setStatus(entry.id, 'delivered');
  const earned = (await commissionOf(orders[0].id)).commission * 2;
  payout = (await request()).body.payouts[0];
  assert.equal(payout.amount, earned - available);

  // An order that comes back while the request waits blocks the transfer until the partner asks again
  await setStatus(orders[0].id, 'returned');
  assert.equal((await resolve(payout.id, 'paid')).status, 409);
  await resolve(payout.id, 'rejected', 'Có đơn vừa hoàn');
  assert.equal((await mine()).summary.available, earned / 2 - available);
});

test('Group rates, Xtra, the cap per order, Sub_id and direct orders apply to new orders only', async () => {
  const { product } = await stocked();
  const flat = Object.fromEntries(Object.keys((await adminView()).settings.rates).map((key) => [key, 3.5]));
  await settings({ rates: flat, maxPerOrder: 0 });
  const xtra = (token, pct) => call(token, 'PUT', `/api/admin/affiliate/xtra/${product.id}`, { pct });
  assert.equal((await xtra(staff, 5)).status, 403);
  assert.equal((await xtra(admin, 60)).status, 400);
  const before = await order(await click(code, null, undefined, { productId: product.id, subId: 'reels-01' }));
  await xtra(admin, 5);
  const later = await order(await click(code, null, undefined, { productId: '', subId: 'có dấu' }));
  await settings({ maxPerOrder: 1000 });
  const capped = await order(await click());
  const [a, b, c] = [await commissionOf(before.id), await commissionOf(later.id), await commissionOf(capped.id)];
  assert.equal(a.commission, Math.round(a.base * 0.035));
  assert.equal(b.commission, Math.round(b.base * 0.085));
  assert.equal(c.commission, 1000);
  const entries = (await mine()).commissions;
  assert.deepEqual(entries.slice(0, 3).map((entry) => [entry.subId, entry.direct]).slice(1), [['', false], ['reels-01', true]]);
  assert.equal(entries[0].newBuyer, true);
  await xtra(admin, 0);
  assert.deepEqual((await adminView()).settings.xtra, {});
});

test('A payout of 250.000đ or more keeps back 10% income tax', async () => {
  await settings({ rates: { top: 50, outerwear: 50, bottom: 50, footwear: 50, accessory: 50 }, maxPerOrder: 0 });
  for (let i = 0; i < 6; i += 1) await setStatus((await order(await click())).id, 'delivered');
  const [payout] = (await call(partner.token, 'POST', '/api/affiliate/payouts')).body.payouts;
  assert.ok(payout.amount >= 250000, String(payout.amount));
  assert.equal(payout.tax, Math.round(payout.amount / 10));
  assert.equal(payout.net, payout.amount - payout.tax);
});

test('Resetting the sample data leaves only the sample partners and their clicks', async () => {
  await call(admin, 'POST', '/api/admin/reset');
  assert.deepEqual((await adminView()).partners.map((entry) => entry.code), ['LENGOCHAN268', 'VYMACDEP512']);
  const codes = getRawSqliteConnection().prepare('SELECT DISTINCT code FROM affiliate_clicks ORDER BY code').all().map((row) => row.code);
  assert.deepEqual(codes, ['LENGOCHAN268', 'VYMACDEP512']);
});
