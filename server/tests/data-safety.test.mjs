// Data safety: damaged storage, two server processes on one database, repeated orders, and what each save writes.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('./serve.mjs', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fitmate_safety_'));
const running = new Set();
let phoneSeq = 0;

after(async () => {
  await Promise.all([...running].map((server) => server.stop()));
  fs.rmSync(dir, { recursive: true, force: true });
});

const newDbPath = () => path.join(dir, `${crypto.randomUUID()}.db`);

/** One real server process on the given database file. */
async function start(dbPath, env = {}) {
  const child = fork(SERVER, {
    env: { ...process.env, NODE_ENV: 'test', FITMATE_DEMO_PAYMENTS: '1', FITMATE_DB_PATH: dbPath, ...env },
    execArgv: ['--no-warnings'], silent: true,
  });
  const exited = new Promise((resolve) => child.once('exit', resolve));
  const port = await new Promise((resolve, reject) => {
    child.once('message', resolve);
    exited.then((code) => reject(new Error(`server exited with ${code}`)));
  });
  const server = {
    async req(url, { body, headers, ...options } = {}) {
      const res = await fetch(`http://127.0.0.1:${port}${url}`, {
        ...options,
        body: body === undefined ? undefined : JSON.stringify(body),
        headers: { 'Content-Type': 'application/json', ...headers },
      });
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch {}
      return { status: res.status, json, text };
    },
    async stop() {
      running.delete(server);
      child.kill('SIGKILL');
      await exited;
    },
  };
  running.add(server);
  await server.req('/api/meta'); // The first request fills a new database
  return server;
}

function inspect(dbPath, read) {
  const conn = new DatabaseSync(dbPath);
  try { return read(conn); } finally { conn.close(); }
}

function person(name) {
  phoneSeq += 1;
  return {
    name, email: `${name.toLowerCase()}${phoneSeq}@example.com`, phone: `09010${String(phoneSeq).padStart(5, '0')}`,
    password: 'matkhau-123', acceptPrivacy: true,
  };
}
const register = (server, body) => server.req('/api/auth/register', { method: 'POST', body });
const login = (server, who) =>
  server.req('/api/auth/login', { method: 'POST', body: { identifier: who.email, password: who.password } });

const order = (quantity = 1, extra = {}) => ({
  customer: { name: 'Khách Thử', phone: '0901234567', address: '12 Lê Lợi, Quận 1, TP. Hồ Chí Minh' },
  items: [{ productId: 'prod-01', size: 'S', quantity }], paymentMethod: 'COD', ...extra,
});
const buy = (server, body, key) =>
  server.req('/api/orders', { method: 'POST', body, headers: key ? { 'Idempotency-Key': key } : {} });
const stockOf = (dbPath) => inspect(dbPath, (conn) =>
  conn.prepare("SELECT stock FROM product_variants WHERE product_id = 'prod-01' AND size = 'S'").get().stock);
const orderCount = (dbPath) => inspect(dbPath, (conn) => conn.prepare('SELECT COUNT(*) AS n FROM orders').get().n);

test('BUG-01: a damaged row stops the shop instead of replacing the data, and accounts return once it is repaired', async () => {
  const dbPath = newDbPath();
  const people = [person('An'), person('Binh'), person('Chi')];
  let server = await start(dbPath);
  for (const who of people) assert.equal((await register(server, who)).status, 201);
  await server.stop();

  const good = inspect(dbPath, (conn) => {
    const row = conn.prepare("SELECT value FROM app_meta WHERE key = 'auditLogs'").get().value;
    conn.prepare("UPDATE app_meta SET value = '{damaged' WHERE key = 'auditLogs'").run();
    return row;
  });
  const userCount = () => inspect(dbPath, (conn) => conn.prepare('SELECT COUNT(*) AS n FROM users').get().n);
  const before = userCount();

  server = await start(dbPath);
  const read = await server.req('/api/products');
  const write = await register(server, person('Dung'));
  await server.stop();
  assert.equal(userCount(), before, 'no account may be lost or added while the data is unreadable');
  assert.equal(inspect(dbPath, (conn) => conn.prepare("SELECT value FROM app_meta WHERE key = 'auditLogs'").get().value), '{damaged');
  assert.equal(read.status, 503);
  assert.equal(read.json.code, 'STORAGE_UNAVAILABLE');
  assert.equal(write.status, 503);

  inspect(dbPath, (conn) => conn.prepare("UPDATE app_meta SET value = ? WHERE key = 'auditLogs'").run(good));
  server = await start(dbPath);
  for (const who of people) assert.equal((await login(server, who)).status, 200);
  await server.stop();
});

test('BUG-01: a database that lost its users table content is not mistaken for a new one', async () => {
  const dbPath = newDbPath();
  let server = await start(dbPath);
  assert.equal((await buy(server, order())).status, 201);
  await server.stop();
  const before = orderCount(dbPath);
  inspect(dbPath, (conn) => conn.exec('DELETE FROM users;'));
  server = await start(dbPath);
  assert.equal((await server.req('/api/products')).status, 503);
  await server.stop();
  assert.equal(orderCount(dbPath), before);
});

test('BUG-03: a daily backup copy restores accounts, orders and stock on another machine, and old copies are pruned', async () => {
  const [dbPath, backups] = [newDbPath(), path.join(dir, 'backups')];
  const who = person('Sao');
  let server = await start(dbPath);
  assert.equal((await register(server, who)).status, 201);
  assert.equal((await buy(server, order())).status, 201);
  await server.stop();
  fs.mkdirSync(backups);
  for (let day = 10; day < 26; day += 1) fs.writeFileSync(path.join(backups, `fitmate-2020-01-${day}.db`), '');

  server = await start(dbPath, { FITMATE_BACKUP_DIR: backups });
  await server.stop();
  const copies = fs.readdirSync(backups).sort();
  assert.equal(copies.length, 14);

  const restored = newDbPath();
  fs.copyFileSync(path.join(backups, copies.at(-1)), restored);
  server = await start(restored);
  assert.equal((await login(server, who)).status, 200);
  assert.equal(orderCount(restored), orderCount(dbPath));
  assert.equal(stockOf(restored), stockOf(dbPath));
  await server.stop();
});

for (const firstIsA of [true, false]) {
  test(`BUG-02: accounts registered on two processes both survive (${firstIsA ? 'A then B' : 'B then A'})`, async () => {
    const dbPath = newDbPath();
    const [a, b] = [await start(dbPath), await start(dbPath)];
    const [first, second] = firstIsA ? [a, b] : [b, a];
    const [one, two] = [person('Mot'), person('Hai')];
    assert.equal((await register(first, one)).status, 201);
    assert.equal((await register(second, two)).status, 201);
    await Promise.all([a.stop(), b.stop()]);
    const again = await start(dbPath);
    assert.equal((await login(again, one)).status, 200);
    assert.equal((await login(again, two)).status, 200);
    await again.stop();
  });
}

test('BUG-02: many registrations and orders at once on two processes lose nothing and never oversell', async () => {
  const dbPath = newDbPath();
  const servers = [await start(dbPath), await start(dbPath)];
  const stock = stockOf(dbPath);
  const orders = orderCount(dbPath);
  const people = Array.from({ length: 10 }, (_, i) => person(`Khach${i}`));
  const [registered, bought] = await Promise.all([
    Promise.all(people.map((who, i) => register(servers[i % 2], who))),
    // Two more buyers than there is stock for
    Promise.all(Array.from({ length: stock + 2 }, (_, i) => buy(servers[i % 2], order()))),
  ]);
  assert.ok(registered.every((res) => res.status === 201));
  const accepted = bought.filter((res) => res.status === 201);
  assert.equal(accepted.length, stock);
  assert.equal(new Set(accepted.map((res) => res.json.order.id)).size, stock, 'every order needs its own code');
  await Promise.all(servers.map((server) => server.stop()));
  assert.equal(stockOf(dbPath), 0);
  assert.equal(orderCount(dbPath), orders + stock);
  const again = await start(dbPath);
  for (const who of people) assert.equal((await login(again, who)).status, 200);
  await again.stop();
});

test('BUG-04: the same key creates one order, separate keys create two, and a reused key with other content is refused', async () => {
  const dbPath = newDbPath();
  const servers = [await start(dbPath), await start(dbPath)];
  const stock = stockOf(dbPath);
  const orders = orderCount(dbPath);
  const key = crypto.randomUUID();
  // Repeats land on both processes at the same time
  const same = await Promise.all([0, 1, 0, 1].map((i) => buy(servers[i], order(), key)));
  assert.deepEqual(same.map((res) => res.status).sort(), [200, 200, 200, 201]);
  assert.equal(new Set(same.map((res) => res.json.order.id)).size, 1);
  assert.equal(orderCount(dbPath), orders + 1);
  assert.equal(stockOf(dbPath), stock - 1);

  const other = await buy(servers[0], order(2), key);
  assert.equal(other.status, 409);
  assert.equal(other.json.code, 'IDEMPOTENCY_KEY_REUSED');

  const separate = await Promise.all([buy(servers[0], order(), crypto.randomUUID()), buy(servers[1], order(), crypto.randomUUID())]);
  assert.deepEqual(separate.map((res) => res.status), [201, 201]);
  assert.equal(stockOf(dbPath), stock - 3);

  // A refused order does not use up its key
  const retryKey = crypto.randomUUID();
  assert.equal((await buy(servers[0], order(5000), retryKey)).status, 400);
  assert.equal((await buy(servers[0], order(), retryKey)).status, 201);
  assert.equal((await buy(servers[0], order(), 'x')).status, 400, 'a malformed key is refused');
  await Promise.all(servers.map((server) => server.stop()));
});

test('BUG-04: buying the last items at the same time still sells them once', async () => {
  const dbPath = newDbPath();
  const server = await start(dbPath);
  const stock = stockOf(dbPath);
  const both = await Promise.all([buy(server, order(stock), crypto.randomUUID()), buy(server, order(stock), crypto.randomUUID())]);
  assert.deepEqual(both.map((res) => res.status).sort(), [201, 400]);
  assert.equal(stockOf(dbPath), 0);
  await server.stop();
});

test('BUG-05: a profile change writes only that member, and a failed order leaves no trace', async () => {
  const dbPath = newDbPath();
  const server = await start(dbPath);
  const joined = await register(server, person('Lan'));
  assert.equal((await buy(server, order())).status, 201);

  // Triggers record every row the server writes from here on
  const tables = ['users', 'sessions', 'user_states', 'products', 'product_variants', 'orders', 'order_items',
    'vouchers', 'saved_outfits', 'rma_requests'];
  inspect(dbPath, (conn) => {
    conn.exec('CREATE TABLE write_log (tbl TEXT);');
    for (const table of tables) for (const op of ['INSERT', 'UPDATE', 'DELETE']) {
      conn.exec(`CREATE TRIGGER log_${table}_${op} AFTER ${op} ON ${table} BEGIN INSERT INTO write_log VALUES ('${table}'); END;`);
    }
  });
  const saved = await server.req('/api/profile', {
    method: 'PUT', body: { name: 'Lan Mới' }, headers: { Authorization: `Bearer ${joined.json.token}` },
  });
  assert.equal(saved.status, 200);
  const written = inspect(dbPath, (conn) => conn.prepare('SELECT tbl, COUNT(*) AS n FROM write_log GROUP BY tbl').all());
  assert.deepEqual(written.map((row) => ({ ...row })), [{ tbl: 'user_states', n: 1 }]);

  // The order is refused by the database halfway through its transaction
  const stock = stockOf(dbPath);
  const orders = orderCount(dbPath);
  const ledger = () => inspect(dbPath, (conn) => conn.prepare('SELECT COUNT(*) AS n FROM inventory_ledger').get().n);
  const ledgerBefore = ledger();
  inspect(dbPath, (conn) => conn.exec(
    "CREATE TRIGGER fail_items BEFORE INSERT ON order_items BEGIN SELECT RAISE(ABORT, 'simulated failure'); END;"));
  const key = crypto.randomUUID();
  assert.equal((await buy(server, order(), key)).status, 500);
  assert.equal(stockOf(dbPath), stock);
  assert.equal(orderCount(dbPath), orders);
  assert.equal(ledger(), ledgerBefore);
  inspect(dbPath, (conn) => conn.exec('DROP TRIGGER fail_items;'));

  // Memory was rolled back too: the next order takes exactly one item, under the same key
  assert.equal((await buy(server, order(), key)).status, 201);
  assert.equal(stockOf(dbPath), stock - 1);
  assert.equal(orderCount(dbPath), orders + 1);
  await server.stop();
});

test('BUG-06: the product list leaves outfit ideas out, and gives their ranking separately', async () => {
  const server = await start(newDbPath());
  const full = await server.req('/api/products?outfitValue=true');
  const list = await server.req('/api/products?outfitValue=false');
  assert.deepEqual(list.json.products.map((p) => p.id), full.json.products.map((p) => p.id));
  assert.ok(list.text.length < full.text.length * 0.4, `${list.text.length} of ${full.text.length} bytes`);
  const { scores } = (await server.req('/api/products/outfit-scores')).json;
  for (const product of full.json.products) {
    assert.deepEqual(scores[product.id], { S: product.outfitValue.ranking.S, newOutfitsCount: product.outfitValue.newOutfitsCount });
  }
  const detail = await server.req('/api/products/prod-01');
  assert.ok(detail.json.outfitValue.outfits.length > 0, 'outfit ideas stay on the product page');
  await server.stop();
});

test('BUG-07: registration refuses malformed numbers and treats 0 and +84 as one number', async () => {
  const server = await start(newDbPath());
  for (const phone of ['++++++++++', '0901+234567', '+0901234567', '12345678901', '090123456', '+1901234567']) {
    assert.equal((await register(server, { ...person('Sai'), phone })).status, 400, phone);
  }
  const first = { ...person('Dau'), phone: '0977 123 456' };
  const created = await register(server, first);
  assert.equal(created.status, 201);
  assert.equal(created.json.user.phone, '0977123456');
  for (const phone of ['+84977123456', '84977123456', '+84 977.123.456', '0977-123-456']) {
    assert.equal((await register(server, { ...person('Trung'), phone })).status, 409, phone);
    assert.equal((await server.req('/api/auth/login', {
      method: 'POST', body: { identifier: phone, password: first.password },
    })).status, 200, `sign in with ${phone}`);
  }
  await server.stop();
});

test('BUG-08: the release workflow takes its Node.js version from package.json, and Render uses the same one', () => {
  const root = new URL('../../', import.meta.url);
  const major = JSON.parse(fs.readFileSync(new URL('package.json', root), 'utf-8')).engines.node.split('.')[0];
  assert.match(fs.readFileSync(new URL('.github/workflows/deploy.yml', root), 'utf-8'), /node-version-file: package\.json/);
  assert.match(fs.readFileSync(new URL('render.yaml', root), 'utf-8'), new RegExp(`NODE_VERSION\\s+value: "${major}"`));
});

test('Guests start blank: no sample size, taste or closet is presented as their own', async () => {
  const server = await start(newDbPath());
  const { profile } = (await server.req('/api/profile')).json;
  assert.equal(profile.measurements, null);
  assert.equal(profile.personalColor, null);
  assert.deepEqual([profile.styles, profile.occasions, profile.favoriteColors], [[], [], []]);
  assert.deepEqual((await server.req('/api/closet')).json.closet, []);

  const detail = (await server.req('/api/products/prod-01')).json;
  assert.equal(detail.sizeAdvice, null, 'no size is suggested before the guest gives a height and weight');
  assert.ok(detail.outfitValue.outfits.length > 0, 'outfit ideas still work');
  await server.stop();
});

test('A new member starts blank, and saving a size makes the size advice their own', async () => {
  const server = await start(newDbPath());
  const { token } = (await register(server, person('Moi'))).json;
  const headers = { Authorization: `Bearer ${token}` };
  const { profile } = (await server.req('/api/profile', { headers })).json;
  assert.equal(profile.measurements, null);
  assert.equal(profile.personalColor, null);
  assert.deepEqual([profile.styles, profile.occasions, profile.favoriteColors], [[], [], []]);
  assert.equal((await server.req('/api/products/prod-01', { headers })).json.sizeAdvice, null);

  const measurements = { heightCm: 158, weightKg: 49, fitPreference: 'regular' };
  assert.equal((await server.req('/api/profile', { method: 'PUT', headers, body: { measurements } })).status, 200);
  const { sizeAdvice } = (await server.req('/api/products/prod-01', { headers })).json;
  assert.equal(sizeAdvice.measurementsUsed.heightCm, 158);
  await server.stop();
});

// Vercel runs several copies of the server, each with its own database
const SESSION_SECRET = 'test-secret-test-secret-test-secret-1234';
const signIn = async (server) => {
  const res = await server.req('/api/auth/login', { method: 'POST', body: { identifier: 'admin@fitmate.vn', password: 'admin123' } });
  assert.equal(res.status, 200);
  return { Authorization: `Bearer ${res.json.token}` };
};

test('without a session secret, a second server does not know who signed in', async () => {
  const [a, b] = await Promise.all([start(newDbPath(), { FITMATE_SESSION_SECRET: '' }), start(newDbPath(), { FITMATE_SESSION_SECRET: '' })]);
  const headers = await signIn(a);
  assert.equal((await a.req('/api/auth/me', { headers })).json.user.role, 'admin');
  assert.equal((await b.req('/api/auth/me', { headers })).json.user, null);
});

test('with a session secret, a sign-in works on every server until it is signed out, changed or forged', async () => {
  const env = { FITMATE_SESSION_SECRET: SESSION_SECRET };
  const [a, b, other] = await Promise.all([
    start(newDbPath(), env), start(newDbPath(), env), start(newDbPath(), { FITMATE_SESSION_SECRET: `${SESSION_SECRET}x` })]);
  const headers = await signIn(a);
  for (const server of [a, b]) {
    assert.equal((await server.req('/api/auth/me', { headers })).json.user.role, 'admin');
    assert.equal((await server.req('/api/admin/analytics', { headers })).status, 200);
  }
  assert.equal((await other.req('/api/auth/me', { headers })).json.user, null, 'signed with another secret');

  const [, expiresAt, nonce, signature] = headers.Authorization.slice(7).split('.');
  const staff = Buffer.from('usr-staff-01').toString('base64url');
  const admin = Buffer.from('usr-admin-01').toString('base64url');
  for (const forged of [`${staff}.${expiresAt}.${nonce}.${signature}`, `${admin}.${Number(expiresAt) + 1}.${nonce}.${signature}`,
    `${admin}.${expiresAt}.${nonce}.`, `${admin}.${expiresAt}.${nonce}`]) {
    assert.equal((await b.req('/api/auth/me', { headers: { Authorization: `Bearer ${forged}` } })).json.user, null, forged);
  }

  const second = await signIn(a);
  await b.req('/api/auth/logout', { method: 'POST', headers });
  assert.equal((await b.req('/api/auth/me', { headers })).json.user, null, 'signed out');
  assert.equal((await b.req('/api/auth/me', { headers: second })).json.user.role, 'admin', 'the other sign-in stays');

  const changed = await b.req('/api/auth/change-password', { method: 'POST', headers: second, body: { currentPassword: 'admin123', newPassword: 'another-pass-9' } });
  assert.equal(changed.status, 200);
  assert.equal((await b.req('/api/auth/me', { headers: second })).json.user, null, 'the old password signed this token');
});
