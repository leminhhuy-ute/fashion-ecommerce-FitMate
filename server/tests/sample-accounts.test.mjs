import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TEST_DB = path.join(os.tmpdir(), `fitmate_samples_${process.pid}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'test';
delete process.env.RESEND_API_KEY;

const { app } = await import('../index.mjs');
const { getRawSqliteConnection, invalidateDbCache } = await import('../data/store.mjs');
const { SAMPLE_LOGINS, sampleOrderIds } = await import('../data/sampleAccounts.mjs');

let server;
let baseUrl;

async function call(token, route, method = 'GET', body = undefined) {
  const res = await fetch(baseUrl + route, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
const signIn = ({ email, password }) => call(null, '/api/auth/login', 'POST', { identifier: email, password });

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  getRawSqliteConnection().close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(TEST_DB + suffix, { force: true });
});

test('every sample account signs in to its own data, and its points match their history', async () => {
  const found = {};
  for (const login of SAMPLE_LOGINS) {
    const { status, body } = await signIn(login);
    assert.equal(status, 200, login.email);
    const [orders, profile, closet, outfits, news] = await Promise.all(
      ['/api/orders', '/api/profile', '/api/closet', '/api/saved-outfits', '/api/notifications'].map((route) => call(body.token, route)));
    assert.ok(orders.body.orders.every((order) => order.userId === login.id));
    assert.equal(news.body.pointsHistory.reduce((sum, entry) => sum + entry.delta, 0), body.credits.loyaltyPoints);
    assert.ok(profile.body.profile.wishlistIds.length >= 3);
    assert.ok(outfits.body.outfits.every((outfit) => outfit.items.length === outfit.itemIds.length));
    found[login.id] = { orders: orders.body.orders.length, points: body.credits.loyaltyPoints, closet: closet.body.closet.length };
  }
  assert.deepEqual(found, {
    'usr-sample-vip': { orders: 6, points: 698, closet: 8 },
    'usr-sample-loyal': { orders: 6, points: 306, closet: 4 },
    'usr-sample-partner': { orders: 1, points: 87, closet: 2 },
    'usr-sample-new': { orders: 0, points: 0, closet: 0 },
  });
});

test('the partner account has paid, available and pending commission, and visits', async () => {
  const { body } = await signIn(SAMPLE_LOGINS[2]);
  const { body: view } = await call(body.token, '/api/affiliate');
  assert.equal(view.partner.status, 'active');
  assert.ok(view.summary.paid >= 100000 && view.summary.pending > 0);
  assert.ok(view.clicks.length > 0);
});

test('a new customer can use a sample referral code on a first order', async () => {
  const { body } = await signIn(SAMPLE_LOGINS[3]);
  const { status, body: quote } = await call(body.token, '/api/orders/quote', 'POST', {
    items: [{ productId: 'prod-05', size: 'S', quantity: 1 }], promoCode: 'REF-THUYLINH', customer: { phone: '0900000527' },
  });
  assert.equal(status, 200);
  assert.equal(quote.discount, 50000);
});

test('a guest sees none of it', async () => {
  for (const [route, key] of [['/api/orders', 'orders'], ['/api/saved-outfits', 'outfits']]) {
    assert.deepEqual((await call(null, route)).body[key], []);
  }
  const news = (await call(null, '/api/notifications')).body.notifications;
  assert.ok(news.every((entry) => entry.userId === 'all'));
  assert.ok(!(await call(null, '/api/vouchers')).body.vouchers.some((voucher) => voucher.ownerUserId));
});

test('a database made before the sample accounts gets them once, and keeps its own data', async () => {
  const conn = getRawSqliteConnection();
  const count = (table) => conn.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  const full = { users: count('users'), orders: count('orders'), clicks: count('affiliate_clicks') };
  conn.exec("DELETE FROM orders WHERE user_id LIKE 'usr-sample-%'; DELETE FROM users WHERE id LIKE 'usr-sample-%'; " +
    "DELETE FROM app_meta WHERE key = 'affiliate'; UPDATE db_revision SET rev = rev + 1;");
  invalidateDbCache();
  assert.equal((await signIn(SAMPLE_LOGINS[0])).status, 200);
  await call(null, '/api/products');
  assert.deepEqual({ users: count('users'), orders: count('orders'), clicks: count('affiliate_clicks') }, full);
});

test('two fresh servers hold the same accounts, and outside demo mode there are none', () => {
  const dump = (env) => {
    const file = path.join(os.tmpdir(), `fitmate_samples_${process.pid}_${Math.random().toString(36).slice(2)}.db`);
    const script = "const { loadDb } = await import('./server/data/store.mjs'); const db = loadDb();" +
      "console.log(JSON.stringify([db.users.filter((u) => u.id.startsWith('usr-sample')), db.orders]));";
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
      cwd: path.join(import.meta.dirname, '../..'), encoding: 'utf8', env: { ...process.env, FITMATE_DB_PATH: file, ...env },
    });
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
    return JSON.parse(run.stdout);
  };
  const [first, second] = [dump({}), dump({})];
  assert.equal(first[0].length, SAMPLE_LOGINS.length);
  assert.deepEqual(first, second);
  const [users, orders] = dump({ FITMATE_DEMO_MODE: '0' });
  assert.deepEqual(users, []);
  assert.ok(!orders.some((order) => sampleOrderIds.includes(order.id)));
});
