import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const TEST_DB = path.join(os.tmpdir(), `fitmate_kol_${process.pid}.db`);
process.env.FITMATE_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'test';
delete process.env.RESEND_API_KEY;
delete process.env.YOUTUBE_API_KEY;

const { app } = await import('../index.mjs');
const { getRawSqliteConnection, invalidateDbCache, loadDb } = await import('../data/store.mjs');
const { kolTodo, vnDay, youtubeId, platformOf } = await import('../services/kol.mjs');

let server;
let baseUrl;
let admin;
let staff;
let campaignId;
let kolId;
let partner;
let post;
let sale;

const realFetch = globalThis.fetch;
async function call(token, method, route, body) {
  const res = await realFetch(baseUrl + route, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}
const kol = (method, route, body) => call(admin, method, `/api/admin/kol${route}`, body);
const login = async (identifier, password) => (await call(null, 'POST', '/api/auth/login', { identifier, password })).body.token;
const today = vnDay();
const view = async () => (await kol('GET', '')).body;
const PROFILE = { name: 'Mai Thử Đồ', platform: 'youtube', channelUrl: 'https://youtube.com/@mai', followers: 50000 };
const CAMPAIGN = { name: 'Chiến dịch thử', startDate: today, endDate: today, budget: 1000000, productIds: ['prod-01'] };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} is not ${expected}`);

before(async () => {
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
  admin = await login('admin@fitmate.vn', 'admin123');
  staff = await login('staff@fitmate.vn', 'staff123');
  const { body } = await call(null, 'POST', '/api/auth/register', { name: 'Mai Anh', phone: '0915111222', email: 'mai@example.com', password: 'password123' });
  const joined = await call(body.token, 'POST', '/api/affiliate/join', {
    channel: 'https://youtube.com/@mai', acceptTerms: true, bank: { bankName: 'Vietcombank', accountNo: '0123456789', accountName: 'Mai Anh' },
  });
  partner = joined.body.partner;
  await call(admin, 'PATCH', `/api/admin/affiliate/partners/${partner.id}`, { status: 'active' });
});

after(async () => {
  globalThis.fetch = realFetch;
  await new Promise((resolve) => server.close(resolve));
  getRawSqliteConnection().close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(TEST_DB + suffix, { force: true });
});

test('only an admin can open or change KOL campaigns', async () => {
  for (const [token, status] of [[null, 401], [staff, 403]]) {
    assert.equal((await call(token, 'GET', '/api/admin/kol')).status, status);
    assert.equal((await call(token, 'POST', '/api/admin/kol/profiles', PROFILE)).status, status);
    assert.equal((await call(token, 'POST', '/api/admin/kol/youtube')).status, status);
  }
});

test('the sample campaigns show each kind of result', async () => {
  const { kols, campaigns } = await view();
  const verdicts = Object.fromEntries(kols.filter((entry) => !entry.reference).map((entry) => [entry.id, entry.verdict]));
  assert.deepEqual(verdicts, { 'kol-mau-han': 'rehire', 'kol-mau-vy': 'views_only', 'kol-mau-khoa': 'no_data' });
  const first = campaigns.find((entry) => entry.id === 'cd-mau-1').result;
  assert.equal(first.views, 16900 + 11800 + 4100 + 236000);
  assert.ok(first.orders >= 5 && first.clicks > 64);
  assert.equal(kolTodo(loadDb(), Date.parse('2027-01-02T00:00:00Z')), 1);
});

test('real reference videos carry only public numbers: no cost, no order, no verdict', async () => {
  const { kols, campaigns, posts } = await view();
  const campaign = campaigns.find((entry) => entry.reference);
  const mine = posts.filter((entry) => entry.campaignId === campaign.id);
  assert.deepEqual([...new Set(mine.map((entry) => entry.platform))].sort(), ['facebook', 'tiktok', 'youtube']);
  assert.ok(mine.every((entry) => !entry.sample && platformOf(entry.url) === entry.platform && entry.stats[0].date === '2027-01-02'));
  assert.equal(mine.find((entry) => entry.platform === 'youtube').result.shares, null);
  assert.deepEqual([campaign.result.cost, campaign.result.orders], [0, 0]);
  const channels = kols.filter((entry) => entry.reference);
  assert.ok(channels.length === mine.length && channels.every((entry) => entry.verdict === 'reference'));
  assert.equal((await kol('PUT', `/campaigns/${campaign.id}/members/${channels[0].id}`, { fee: 100 })).status, 400);
  // The invented posts say so, and lose the mark when a real address is added
  assert.ok(posts.filter((entry) => entry.url && !mine.includes(entry)).every((entry) => entry.sample));
});

test('profiles and campaigns check what is typed', async () => {
  for (const bad of [{ name: '' }, { platform: 'zalo' }, { channelUrl: 'javascript:alert(1)' }, { followers: -1 }, { followers: 1.5 }, { partnerId: 'x' }]) {
    assert.equal((await kol('POST', '/profiles', { ...PROFILE, ...bad })).status, 400, JSON.stringify(bad));
  }
  kolId = (await kol('POST', '/profiles', { ...PROFILE, partnerId: partner.id })).body.kols.find((entry) => entry.name === PROFILE.name).id;
  assert.equal((await kol('POST', '/profiles', { ...PROFILE, partnerId: partner.id })).status, 409);
  for (const bad of [{ name: 'a' }, { startDate: '2026-02-30' }, { endDate: '2020-01-01' }, { budget: 'x' }, { productIds: ['none'] }]) {
    assert.equal((await kol('POST', '/campaigns', { ...CAMPAIGN, ...bad })).status, 400, JSON.stringify(bad));
  }
  campaignId = (await kol('POST', '/campaigns', CAMPAIGN)).body.campaigns[0].id;
  const { body } = await kol('PUT', `/campaigns/${campaignId}/members/${kolId}`, { fee: 200000, giftCost: 50000 });
  assert.equal(body.campaigns[0].status, 'running');
  assert.equal(body.campaigns[0].result.cost, 250000);
  assert.equal((await kol('DELETE', `/profiles/${kolId}`)).status, 409);
  assert.equal((await kol('PUT', `/profiles/${kolId}`, { ...PROFILE, reference: true })).status, 409);
});

test('a planned post has a link first, is late after its deadline, and is posted once it has an address', async () => {
  const before = (await call(admin, 'GET', '/api/admin/analytics')).body.kolTodo;
  const draft = { campaignId, kolId, title: 'Video thử áo', platform: 'tiktok', productId: 'prod-01', deadline: '2026-01-01' };
  const made = await kol('POST', '/posts', draft);
  assert.equal(made.status, 200, made.body.error);
  post = made.body.posts[0];
  assert.match(post.subId, /^kol-[0-9a-f]{6}$/);
  assert.equal(post.overdue, true);
  assert.equal((await call(admin, 'GET', '/api/admin/analytics')).body.kolTodo, before + 1);
  assert.equal((await kol('POST', `/posts/${post.id}/stats`, { views: 10 })).status, 409);
  assert.equal((await kol('POST', '/posts', { ...draft, subId: post.subId })).status, 409);
  assert.equal((await kol('POST', '/posts', { ...draft, subId: 'có dấu' })).status, 400);
  const url = 'https://www.youtube.com/watch?v=abcdefghijk&utm_source=x';
  const posted = (await kol('PUT', `/posts/${post.id}`, { ...draft, url, postedAt: '2026-01-02' })).body.posts.find((entry) => entry.id === post.id);
  assert.deepEqual([posted.platform, posted.overdue, posted.subId, posted.url], ['youtube', false, post.subId, 'https://www.youtube.com/watch?v=abcdefghijk']);
  assert.equal((await kol('POST', '/posts', { ...draft, url })).status, 409);
});

test('numbers are kept by day, and the newest day counts', async () => {
  const stats = (body) => kol('POST', `/posts/${post.id}/stats`, body);
  for (const bad of [{ date: '2025-12-31', views: 1 }, { date: '2999-01-01', views: 1 }, { views: 5, likes: 6 }, { views: -1 }, { views: 'abc' }, { likes: 3 }]) {
    assert.equal((await stats(bad)).status, 400, JSON.stringify(bad));
  }
  await stats({ views: 10000, likes: 700, comments: 200, shares: 100 });
  await stats({ date: '2026-01-05', views: 1000, likes: 50, shares: '' });
  await stats({ date: '2026-01-05', views: 2000, likes: 60 });
  const mine = (await view()).posts.find((entry) => entry.id === post.id);
  assert.deepEqual(mine.stats.map((entry) => entry.views), [2000, 10000]);
  assert.deepEqual(mine.stats[0], { date: '2026-01-05', views: 2000, likes: 60, comments: null, shares: null, source: 'manual' });
  close(mine.result.engagementPct, 10);
});

test('numbers of several posts are saved together or not at all', async () => {
  const other = (await kol('POST', '/posts', { campaignId, kolId, title: 'Bài thứ hai', url: 'https://www.tiktok.com/@mai/video/2', postedAt: '2026-01-03' })).body.posts[0];
  const read = async () => (await view()).posts.filter((entry) => [post.id, other.id].includes(entry.id)).map((entry) => entry.stats.length);
  const before = await read();
  const good = { id: post.id, views: 3000, likes: 90 };
  const bad = await kol('POST', '/stats', { date: '2026-01-06', entries: [good, { id: other.id, views: 5, likes: 9 }] });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /^Bài thứ hai: /);
  assert.deepEqual(await read(), before);
  assert.equal((await kol('POST', '/stats', { date: '2026-01-06', entries: [] })).status, 400);
  assert.equal((await kol('POST', '/stats', { date: '2026-01-06', entries: [good, { id: other.id, views: 50, likes: 9 }] })).status, 200);
  assert.deepEqual(await read(), before.map((count) => count + 1));
  const again = (await kol('POST', '/stats', { date: '2026-01-06', entries: [{ id: post.id, views: 3100 }, { id: other.id, views: 60 }] })).body.posts;
  assert.equal(again.find((entry) => entry.id === post.id).stats.find((entry) => entry.date === '2026-01-06').likes, 90);
  const hidden = (await kol('POST', `/posts/${other.id}/stats`, { views: 70 })).body.posts.find((entry) => entry.id === other.id);
  assert.equal(hidden.result.engagementPct, null);
  await kol('DELETE', `/posts/${other.id}`);
  await kol('DELETE', `/posts/${post.id}/stats/2026-01-06`);
});

test('an order through the link of a post brings its revenue, commission and profit, until it is cancelled', async () => {
  const { products } = (await call(null, 'GET', '/api/products')).body;
  const { product, variant } = products.flatMap((entry) => (entry.colorOptions?.[0]?.variants || entry.variants).map((one) => ({ product: entry, variant: one })))
    .find((entry) => entry.variant.stock > 1);
  const clicked = await call(null, 'POST', '/api/affiliate/click', { code: partner.code, sessionId: crypto.randomUUID(), productId: product.id, subId: post.subId });
  sale = (await call(null, 'POST', '/api/orders', {
    items: [{ productId: product.id, size: variant.size, quantity: 1 }], paymentMethod: 'COD', affiliateClickId: clicked.body.clickId,
    customer: { name: 'Khách Mua', phone: '0915333444', address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' },
  })).body.order;
  const { affiliate, items } = loadDb().orders.find((entry) => entry.id === sale.id);
  const { result } = (await view()).campaigns.find((entry) => entry.id === campaignId);
  const cost = 250000 + affiliate.commission;
  assert.deepEqual([result.clicks, result.orders, result.revenue, result.cost], [1, 1, affiliate.base, cost]);
  close(result.costPer1000Views, cost / 10);
  close(result.costPerInteraction, cost / 1000);
  close(result.costPerOrder, cost);
  close(result.revenuePerCost, affiliate.base / cost);
  close(result.profit, affiliate.base - items[0].costPrice - cost);
  // The code that brought the order stays with the KOL
  assert.equal((await kol('PUT', `/profiles/${kolId}`, { ...PROFILE, partnerId: '' })).status, 409);

  await call(staff, 'PATCH', `/api/orders/${sale.id}`, { status: 'cancelled' });
  const after = (await view()).campaigns.find((entry) => entry.id === campaignId).result;
  assert.deepEqual([after.orders, after.revenue, after.commission, after.costPerOrder], [0, 0, 0, null]);
});

test('YouTube numbers need a key, keep what YouTube does not tell, and name videos it cannot find', async () => {
  assert.equal(youtubeId('https://youtu.be/abcdefghijk?si=1'), 'abcdefghijk');
  assert.equal(youtubeId('https://www.youtube.com/shorts/abcdefghijk'), 'abcdefghijk');
  assert.equal(youtubeId('https://notyoutube.com/watch?v=abcdefghijk'), null);
  assert.equal(platformOf('https://vt.tiktok.com/abc'), 'tiktok');
  assert.equal((await kol('POST', '/youtube')).status, 409);

  process.env.YOUTUBE_API_KEY = 'test-key';
  let answer = () => Response.json({ items: [{ id: 'abcdefghijk', statistics: { viewCount: '20000', commentCount: '210' } }] });
  let asked;
  globalThis.fetch = async (url, options) => { asked = { url: String(url), options }; return answer(); };
  await kol('POST', '/posts', { campaignId, kolId, title: 'Video đã xóa', url: 'https://youtu.be/zzzzzzzzzzz', postedAt: today });
  const synced = await kol('POST', '/youtube');
  assert.equal(synced.status, 200, synced.body.error);
  assert.equal(synced.body.sync.updated, 1);
  assert.ok(synced.body.sync.missing.includes('Video đã xóa'));
  assert.ok(asked.url.includes('abcdefghijk') && !asked.url.includes('test-key'));
  const last = synced.body.posts.find((entry) => entry.id === post.id).stats.at(-1);
  assert.deepEqual(last, { date: today, views: 20000, likes: 700, comments: 210, shares: 100, source: 'youtube' });

  answer = () => new Response('{}', { status: 403 });
  assert.equal((await kol('POST', '/youtube')).status, 502);
  globalThis.fetch = realFetch;
  delete process.env.YOUTUBE_API_KEY;
});

test('everything is still there after a restart, and is removed in order', async () => {
  invalidateDbCache();
  const { posts } = await view();
  assert.equal(posts.find((entry) => entry.id === post.id).stats.length, 2);
  assert.equal((await kol('DELETE', `/campaigns/${campaignId}/members/${kolId}`)).status, 409);
  const { body } = await kol('DELETE', `/campaigns/${campaignId}`);
  assert.ok(!body.posts.some((entry) => entry.campaignId === campaignId));
  assert.equal((await kol('DELETE', `/profiles/${kolId}`)).status, 200);
});
