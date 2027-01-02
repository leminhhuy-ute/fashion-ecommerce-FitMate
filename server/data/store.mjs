import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { RemoteSqlite } from './remoteSqlite.mjs';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_PRODUCTS,
  INITIAL_CLOSET,
  INITIAL_PROFILE,
  INITIAL_ORDERS,
} from './seedData.mjs';
import { addSampleAccounts, sampleAffiliateClicks } from './sampleAccounts.mjs';
import { addSampleKols, sampleKolClicks } from './sampleKols.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LEGACY_JSON_PATH = path.join(__dirname, 'db.json');
const SQLITE_PATH = process.env.FITMATE_DB_PATH
  ? path.resolve(process.env.FITMATE_DB_PATH)
  : process.env.VERCEL === '1'
  ? path.join(os.tmpdir(), 'fitmate.db')
  : path.join(__dirname, 'fitmate.db');

// One database for every server. On Vercel each running copy has its own /tmp, so without this a new account or order
// is unknown to the other copies.
const SHARED_URL = process.env.FITMATE_DB_PATH ? '' : String(process.env.TURSO_DATABASE_URL || '').trim();
const STORAGE_NAME = SHARED_URL ? 'Turso' : SQLITE_PATH;

let sqliteConn = null;

function getSqlite() {
  if (sqliteConn) return sqliteConn;
  const conn = SHARED_URL ? new RemoteSqlite(SHARED_URL, process.env.TURSO_AUTH_TOKEN) : new DatabaseSync(SQLITE_PATH);
  try {
    if (!SHARED_URL) {
      // First, so that a second process starting at the same moment waits instead of failing
      conn.exec('PRAGMA busy_timeout = 5000;');
      conn.exec('PRAGMA journal_mode = WAL;');
      conn.exec('PRAGMA synchronous = NORMAL;');
    }
    conn.exec('BEGIN IMMEDIATE;');
    prepareSchema(conn);
    conn.exec('COMMIT;');
  } catch (err) {
    conn.close();
    throw err;
  }
  sqliteConn = conn;
  return conn;
}

function prepareSchema(conn) {
  conn.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      phone TEXT,
      name TEXT,
      role TEXT,
      tier TEXT,
      referral_code TEXT,
      address TEXT,
      password_hash TEXT,
      vouchers_json TEXT,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_states (
      user_id TEXT PRIMARY KEY,
      profile_json TEXT NOT NULL,
      closet_json TEXT NOT NULL,
      credits_json TEXT NOT NULL,
      points_history_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sku TEXT,
      brand TEXT,
      gender TEXT,
      name TEXT,
      category TEXT,
      sub_category TEXT,
      color TEXT,
      color_label TEXT,
      color_hex TEXT,
      price INTEGER,
      cost_price INTEGER,
      original_price INTEGER,
      fit TEXT,
      badge TEXT,
      rating REAL,
      review_count INTEGER,
      sold_count INTEGER,
      try_on_count INTEGER,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS product_variants (
      product_id TEXT NOT NULL,
      size TEXT NOT NULL,
      color TEXT,
      color_hex TEXT,
      stock INTEGER NOT NULL,
      PRIMARY KEY (product_id, size)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      status TEXT,
      payment_method TEXT,
      payment_status TEXT,
      delivery_method TEXT,
      subtotal INTEGER,
      discount INTEGER,
      shipping_fee INTEGER,
      total INTEGER,
      promo_code TEXT,
      customer_name TEXT,
      customer_phone TEXT,
      customer_email TEXT,
      customer_address TEXT,
      transaction_ref TEXT,
      created_at TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      sku TEXT,
      name TEXT,
      size TEXT,
      color TEXT,
      price INTEGER,
      quantity INTEGER,
      image TEXT
    );
    CREATE TABLE IF NOT EXISTS vouchers (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE,
      type TEXT,
      value INTEGER,
      min_subtotal INTEGER,
      min_items INTEGER,
      member_only INTEGER,
      active INTEGER,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS saved_outfits (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT,
      occasion TEXT,
      item_ids_json TEXT NOT NULL,
      notes TEXT,
      created_at TEXT
    );
    CREATE TABLE IF NOT EXISTS rma_requests (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      user_id TEXT,
      product_id TEXT,
      old_size TEXT,
      target_size TEXT,
      quantity INTEGER,
      status TEXT,
      reason TEXT,
      staff_note TEXT,
      created_at TEXT,
      resolved_at TEXT,
      data_json TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS storefront_funnel (
      event TEXT NOT NULL,
      event_key TEXT NOT NULL,
      session_id TEXT,
      product_id TEXT,
      utm_source TEXT,
      utm_medium TEXT,
      utm_campaign TEXT,
      created_at TEXT NOT NULL,
      PRIMARY KEY (event, event_key)
    );
    CREATE TABLE IF NOT EXISTS affiliate_clicks (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL,
      session_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      sub_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (code, session_id, product_id, sub_id)
    );
    CREATE TABLE IF NOT EXISTS rate_limits (
      bucket_key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS email_outbox (
      id TEXT PRIMARY KEY,
      order_id TEXT,
      recipient_email TEXT NOT NULL,
      subject TEXT NOT NULL,
      html_body TEXT NOT NULL,
      transport TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS db_revision (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      rev INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO db_revision VALUES (1, 0);
    CREATE TABLE IF NOT EXISTS idempotency_keys (
      key TEXT PRIMARY KEY,
      request_hash TEXT NOT NULL,
      order_id TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);
    CREATE TABLE IF NOT EXISTS product_model_parts (
      product_id TEXT NOT NULL,
      version TEXT NOT NULL,
      part INTEGER NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (product_id, version, part)
    );
    CREATE TABLE IF NOT EXISTS inventory_ledger (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      size TEXT NOT NULL,
      delta INTEGER NOT NULL,
      stock_after INTEGER NOT NULL,
      reason TEXT NOT NULL,
      actor TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outfit_polls (
      id TEXT PRIMARY KEY,
      creator_name TEXT NOT NULL,
      user_id TEXT,
      mode TEXT NOT NULL DEFAULT 'compare',
      question TEXT NOT NULL,
      occasion TEXT,
      option_a_label TEXT NOT NULL,
      option_a_item_ids_json TEXT NOT NULL,
      option_b_label TEXT NOT NULL,
      option_b_item_ids_json TEXT NOT NULL,
      preview_image TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS poll_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id TEXT NOT NULL,
      voter_key TEXT NOT NULL,
      voter_name TEXT,
      choice TEXT NOT NULL,
      comment TEXT,
      created_at TEXT NOT NULL,
      UNIQUE(poll_id, voter_key)
    );
  `);
  // Safe additive migration for existing SQLite databases
  const pollCols = new Set(conn.prepare('PRAGMA table_info(outfit_polls)').all().map((c) => c.name));
  if (!pollCols.has('mode')) {
    conn.exec("ALTER TABLE outfit_polls ADD COLUMN mode TEXT NOT NULL DEFAULT 'compare';");
  }
  if (!pollCols.has('preview_image')) {
    conn.exec('ALTER TABLE outfit_polls ADD COLUMN preview_image TEXT;');
  }
  const userCols = new Set(conn.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
  if (!userCols.has('locked')) conn.exec('ALTER TABLE users ADD COLUMN locked INTEGER NOT NULL DEFAULT 0;');
  if (!userCols.has('must_change_password')) {
    conn.exec('ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;');
  }
  if (!userCols.has('last_login_at')) conn.exec('ALTER TABLE users ADD COLUMN last_login_at TEXT;');
  ensureDefaultDemoPoll(conn);
}

function ensureDefaultDemoPoll(conn) {
  const existing = conn.prepare('SELECT COUNT(*) AS cnt FROM outfit_polls').get()?.cnt || 0;
  if (Number(existing) > 0) return;

  // Pick real in-stock men/unisex top/bottom/footwear/outerwear IDs so Bộ A & Bộ B are cohesive
  const menOrUnisex = (p) => p.gender === 'nam' || p.gender === 'unisex';
  const tops = INITIAL_PRODUCTS.filter((p) => p.category === 'top' && menOrUnisex(p));
  const bottoms = INITIAL_PRODUCTS.filter((p) => p.category === 'bottom' && menOrUnisex(p));
  const outerwears = INITIAL_PRODUCTS.filter((p) => p.category === 'outerwear' && menOrUnisex(p));
  const shoes = INITIAL_PRODUCTS.filter((p) => p.category === 'footwear' && menOrUnisex(p));

  const optA = [tops[0]?.id, bottoms[0]?.id, shoes[0]?.id].filter(Boolean);
  const optB = [tops[3]?.id || tops[1]?.id, outerwears[0]?.id, bottoms[2]?.id || bottoms[1]?.id].filter(Boolean);

  const now = new Date().toISOString();
  conn
    .prepare(
      `INSERT OR IGNORE INTO outfit_polls (
        id, creator_name, user_id, question, occasion,
        option_a_label, option_a_item_ids_json, option_b_label, option_b_item_ids_json,
        status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      'POLL-DEMO-01',
      'Minh Khôi',
      'usr-demo-01',
      'Thứ 7 đi cà phê & dạo phố Sài Gòn nên chốt bộ nào chuẩn phom hơn?',
      'Dạo phố & Cà phê',
      'Bộ A · Tối giản gọn gàng',
      JSON.stringify(optA.length ? optA : ['prod-01', 'prod-69', 'prod-106']),
      'Bộ B · Layering thanh lịch',
      JSON.stringify(optB.length ? optB : ['prod-02', 'prod-77', 'prod-106']),
      'open',
      now
    );

  const seedVotes = [
    ['seed-v1', 'Lan Anh', 'A', 'Bộ A sáng mặt mà nhìn thoáng mát hợp đi cà phê ban ngày nè!'],
    ['seed-v2', 'Tuấn Kiệt', 'B', 'Bộ B phối lớp nhìn có gu hơn hẳn, chụp hình bao nổi.'],
    ['seed-v3', 'Quốc Bảo', 'A', 'Vote A vì dễ mặc lại đi học hay đi làm đều hợp.'],
    ['seed-v4', 'Ngọc Hân', 'A', ''],
    ['seed-v5', 'Gia Huy', 'B', 'Mình thích phom khoác ngoài của Bộ B, nhìn rất Hàn Quốc.'],
  ];
  const insVote = conn.prepare(
    `INSERT OR IGNORE INTO poll_votes (poll_id, voter_key, voter_name, choice, comment, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const [vk, vn, ch, cm] of seedVotes) {
    insVote.run('POLL-DEMO-01', vk, vn, ch, cm, now);
  }
}

function formatPollRow(conn, row) {
  if (!row) return null;
  const counts = conn
    .prepare(
      `SELECT
        SUM(CASE WHEN choice = 'A' THEN 1 ELSE 0 END) AS votes_a,
        SUM(CASE WHEN choice = 'B' THEN 1 ELSE 0 END) AS votes_b,
        COUNT(*) AS total_votes
       FROM poll_votes WHERE poll_id = ?`
    )
    .get(row.id);

  const votesA = Number(counts?.votes_a || 0);
  const votesB = Number(counts?.votes_b || 0);
  const totalVotes = Number(counts?.total_votes || 0);
  const pctA = totalVotes > 0 ? Math.round((votesA / totalVotes) * 100) : 50;
  const pctB = totalVotes > 0 ? 100 - pctA : 50;

  const comments = conn
    .prepare(
      `SELECT id, voter_name AS voterName, choice, comment, created_at AS createdAt
       FROM poll_votes
       WHERE poll_id = ? AND TRIM(COALESCE(comment, '')) != ''
       ORDER BY id DESC LIMIT 20`
    )
    .all(row.id);

  const optionAItemIds = JSON.parse(row.option_a_item_ids_json || '[]');
  const optionBItemIds = JSON.parse(row.option_b_item_ids_json || '[]');
  const resolvedMode = row.mode === 'single' || optionBItemIds.length === 0 ? 'single' : 'compare';

  return {
    id: row.id,
    creatorName: row.creator_name,
    userId: row.user_id || null,
    mode: resolvedMode,
    question: row.question,
    occasion: row.occasion || 'Phối đồ hàng ngày',
    optionALabel: row.option_a_label,
    optionAItemIds,
    optionBLabel: row.option_b_label || '',
    optionBItemIds,
    previewImage: row.preview_image || null,
    status: row.status || 'open',
    createdAt: row.created_at,
    votesA,
    votesB,
    totalVotes,
    pctA,
    pctB,
    winner: totalVotes === 0 ? null : votesA >= votesB ? 'A' : 'B',
    comments,
  };
}

export function listOutfitPolls(limit = 20) {
  const conn = getSqlite();
  ensureDefaultDemoPoll(conn);
  const rows = conn
    .prepare('SELECT * FROM outfit_polls ORDER BY created_at DESC LIMIT ?')
    .all(Math.max(1, Math.min(50, Number(limit) || 20)));
  return rows.map((r) => formatPollRow(conn, r));
}

export function getOutfitPollById(pollId) {
  const conn = getSqlite();
  ensureDefaultDemoPoll(conn);
  const row = conn.prepare('SELECT * FROM outfit_polls WHERE id = ?').get(String(pollId || '').trim());
  return formatPollRow(conn, row);
}

export function createOutfitPoll({
  id: customId = null,
  mode = null,
  creatorName = 'Thành viên FitMate',
  userId = null,
  question,
  occasion = 'Phối đồ đi chơi',
  optionALabel = 'Bộ phối của mình',
  optionAItemIds = [],
  optionBLabel = '',
  optionBItemIds = [],
  previewImage = null,
}) {
  const conn = getSqlite();
  const safeCustomId =
    typeof customId === 'string' && /^POLL-[A-Z0-9-]{4,32}$/.test(customId.trim())
      ? customId.trim()
      : null;
  const id =
    safeCustomId ||
    `POLL-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const cleanBIds = Array.isArray(optionBItemIds) ? optionBItemIds.slice(0, 6) : [];
  const resolvedMode = mode === 'single' || cleanBIds.length === 0 ? 'single' : 'compare';
  const safePreview =
    typeof previewImage === 'string' &&
    previewImage.length <= 380000 &&
    (previewImage.startsWith('data:image/') || previewImage.startsWith('/images/'))
      ? previewImage
      : null;
  const createdAt = new Date().toISOString();
  conn
    .prepare(
      `INSERT OR IGNORE INTO outfit_polls (
        id, creator_name, user_id, mode, question, occasion,
        option_a_label, option_a_item_ids_json, option_b_label, option_b_item_ids_json,
        preview_image, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`
    )
    .run(
      id,
      String(creatorName || 'Thành viên FitMate').trim().slice(0, 60),
      userId || null,
      resolvedMode,
      String(
        question ||
          (resolvedMode === 'single'
            ? 'Mình vừa phối bộ này trên FitMate, mọi người xem thử và góp ý giúp mình nhé!'
            : 'Mình nên chốt bộ phối đồ nào đẹp hơn?')
      )
        .trim()
        .slice(0, 180),
      String(occasion || 'Phối đồ hàng ngày').trim().slice(0, 60),
      String(optionALabel || (resolvedMode === 'single' ? 'Bộ phối của mình' : 'Bộ A')).trim().slice(0, 60),
      JSON.stringify(optionAItemIds.slice(0, 6)),
      String(optionBLabel || (resolvedMode === 'single' ? '' : 'Bộ B')).trim().slice(0, 60),
      JSON.stringify(cleanBIds),
      safePreview,
      createdAt
    );
  return getOutfitPollById(id);
}

// A vote without an account is only tied to a browser, so new ones are limited per network. The limit is high enough
// for a whole class on one Wi-Fi.
const GUEST_VOTERS_PER_IP = 40;

/**
 * One vote per account, or per browser for guests; voting again changes it.
 * Returns the poll, null when it does not exist, or 'limit' when this network has added too many guest votes today.
 */
export function voteOutfitPoll(pollId, { choice, voterKey, userId = null, ip = 'local', voterName = 'Bạn ẩn danh', comment = '' }) {
  const conn = getSqlite();
  const poll = conn.prepare('SELECT id FROM outfit_polls WHERE id = ?').get(String(pollId || '').trim());
  if (!poll) return null;
  const normalizedChoice = String(choice || '').toUpperCase() === 'B' ? 'B' : 'A';
  const guestKey = `guest:${String(voterKey || '').trim().slice(0, 74) || ip}`;
  const cleanKey = userId ? `user:${userId}` : guestKey;
  const cleanName = String(voterName || 'Bạn ẩn danh').trim().slice(0, 50) || 'Bạn ẩn danh';
  const cleanComment = String(comment || '').trim().slice(0, 220);
  const now = new Date().toISOString();

  if (userId) {
    // The vote this browser cast before signing in is the same person's
    conn.prepare('DELETE FROM poll_votes WHERE poll_id = ? AND voter_key = ?').run(poll.id, guestKey);
  } else {
    const known = conn.prepare('SELECT 1 FROM poll_votes WHERE poll_id = ? AND voter_key = ?').get(poll.id, cleanKey);
    if (!known && !checkSqliteRateLimit(`poll-guest:${poll.id}:${ip}`, GUEST_VOTERS_PER_IP, 24 * 60 * 60_000).allowed) return 'limit';
  }

  conn
    .prepare(
      `INSERT INTO poll_votes (poll_id, voter_key, voter_name, choice, comment, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(poll_id, voter_key) DO UPDATE SET
         choice = excluded.choice,
         voter_name = excluded.voter_name,
         comment = CASE WHEN TRIM(excluded.comment) != '' THEN excluded.comment ELSE poll_votes.comment END,
         created_at = excluded.created_at`
    )
    .run(poll.id, cleanKey, cleanName, normalizedChoice, cleanComment, now);

  return getOutfitPollById(poll.id);
}

export function getRawSqliteConnection() {
  return getSqlite();
}

export function recordStorefrontEvent({ event, key, sessionId, productId, utm }) {
  getSqlite().prepare(
    'INSERT OR IGNORE INTO storefront_funnel VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(event, key, sessionId || null, productId || null, utm?.source || null,
    utm?.medium || null, utm?.campaign || null, new Date().toISOString());
}

export const AI_EVENTS = ['ai_chat', 'ai_stylist', 'ai_tryon'];

/** Visits that used an AI tool against those that did not, and how many of each placed an order. */
export function getAiVisits() {
  const conn = getSqlite();
  const inAi = AI_EVENTS.map((event) => `'${event}'`).join(', ');
  const visits = `SELECT session_id, MAX(event IN (${inAi})) AS used_ai, MAX(event = 'order_created') AS bought
    FROM storefront_funnel WHERE session_id IS NOT NULL GROUP BY session_id`;
  const rows = conn.prepare(`SELECT used_ai, COUNT(*) AS visits, SUM(bought) AS buyers FROM (${visits}) GROUP BY used_ai`).all();
  const group = (used) => {
    const row = rows.find((entry) => Number(entry.used_ai) === used);
    return { visits: Number(row?.visits || 0), buyers: Number(row?.buyers || 0) };
  };
  const perTool = conn.prepare(`SELECT f.event AS event, COUNT(*) AS visits, SUM(v.bought) AS buyers FROM storefront_funnel f
    JOIN (${visits}) v ON v.session_id = f.session_id WHERE f.event IN (${inAi}) GROUP BY f.event`).all();
  return {
    groups: { withAi: group(1), withoutAi: group(0) },
    tools: Object.fromEntries(perTool.map((row) => [row.event, { visits: Number(row.visits), buyers: Number(row.buyers) }])),
  };
}

export function getStorefrontFunnel() {
  return getSqlite().prepare(
    'SELECT event, utm_source AS source, utm_medium AS medium, utm_campaign AS campaign, COUNT(*) AS count ' +
    'FROM storefront_funnel GROUP BY event, utm_source, utm_medium, utm_campaign ORDER BY event, count DESC'
  ).all();
}

/** One visit counts once per link. Returns the id the browser hands back when it places an order. */
export function recordAffiliateClick({ code, sessionId, productId, subId }) {
  const conn = getSqlite();
  conn.prepare('INSERT OR IGNORE INTO affiliate_clicks VALUES (?, ?, ?, ?, ?, ?)')
    .run(crypto.randomUUID(), code, sessionId, productId, subId, new Date().toISOString());
  return conn.prepare('SELECT id FROM affiliate_clicks WHERE code = ? AND session_id = ? AND product_id = ? AND sub_id = ?')
    .get(code, sessionId, productId, subId).id;
}

export function findAffiliateClick(id) {
  return getSqlite()
    .prepare('SELECT code, product_id AS productId, sub_id AS subId, created_at AS createdAt FROM affiliate_clicks WHERE id = ?')
    .get(String(id)) || null;
}

/** Clicks of one partner by Vietnamese calendar day and Sub_id, for the last 90 days. */
export function listAffiliateClicks(code) {
  return getSqlite().prepare(
    "SELECT date(created_at, '+7 hours') AS day, sub_id AS subId, COUNT(*) AS count FROM affiliate_clicks " +
    'WHERE code = ? AND created_at >= ? GROUP BY day, sub_id ORDER BY day'
  ).all(code, new Date(Date.now() - 91 * 24 * 60 * 60 * 1000).toISOString());
}

export function countAffiliateClicks() {
  const rows = getSqlite().prepare('SELECT code, COUNT(*) AS count FROM affiliate_clicks GROUP BY code').all();
  return new Map(rows.map((row) => [row.code, Number(row.count)]));
}

/** Visits to every partner link that carries a Sub_id, keyed "code sub_id". */
export function countAffiliateClicksBySubId() {
  const rows = getSqlite().prepare("SELECT code, sub_id AS subId, COUNT(*) AS count FROM affiliate_clicks WHERE sub_id <> '' GROUP BY code, sub_id").all();
  return new Map(rows.map((row) => [`${row.code} ${row.subId}`, Number(row.count)]));
}

export function getStorageInfo() {
  const conn = getSqlite();
  let sizeKb = 0;
  try {
    if (!SHARED_URL && fs.existsSync(SQLITE_PATH)) {
      sizeKb = Math.round((fs.statSync(SQLITE_PATH).size / 1024) * 10) / 10;
    }
  } catch {}
  const cnt = (tbl) => Number(conn.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).get()?.cnt || 0);
  return {
    engine: SHARED_URL ? 'SQLite trên Turso (dùng chung)' : 'SQLite 3 (Normalized · WAL · ACID)',
    file: SHARED_URL ? 'Turso' : path.basename(SQLITE_PATH),
    sizeKb,
    ledgerEntries: cnt('inventory_ledger'),
    tables: {
      users: cnt('users'),
      products: cnt('products'),
      variants: cnt('product_variants'),
      orders: cnt('orders'),
      orderItems: cnt('order_items'),
      sessions: cnt('sessions'),
      userStates: cnt('user_states'),
      savedOutfits: cnt('saved_outfits'),
      rmaRequests: cnt('rma_requests'),
      emailOutbox: cnt('email_outbox'),
      outfitPolls: cnt('outfit_polls'),
      pollVotes: cnt('poll_votes'),
    },
  };
}

export function checkSqliteRateLimit(bucketKey, max = 60, windowMs = 60_000) {
  const conn = getSqlite();
  const now = Date.now();
  const row = conn.prepare('SELECT count, reset_at FROM rate_limits WHERE bucket_key = ?').get(bucketKey);
  if (!row || now > Number(row.reset_at)) {
    const nextReset = now + windowMs;
    conn
      .prepare(
        `INSERT INTO rate_limits (bucket_key, count, reset_at) VALUES (?, ?, ?)
         ON CONFLICT(bucket_key) DO UPDATE SET count = excluded.count, reset_at = excluded.reset_at`
      )
      .run(bucketKey, 1, nextReset);
    return { allowed: true, count: 1, remaining: Math.max(0, max - 1) };
  }
  const nextCount = Number(row.count) + 1;
  conn.prepare('UPDATE rate_limits SET count = ? WHERE bucket_key = ?').run(nextCount, bucketKey);
  return {
    allowed: nextCount <= max,
    count: nextCount,
    remaining: Math.max(0, max - nextCount),
  };
}

export function saveEmailToOutbox({
  orderId = null,
  recipientEmail,
  subject,
  htmlBody,
  transport = 'fitmate_outbox',
  status = 'delivered_sandbox',
}) {
  const conn = getSqlite();
  const id = `mail-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  const createdAt = new Date().toISOString();
  conn
    .prepare(
      `INSERT INTO email_outbox (id, order_id, recipient_email, subject, html_body, transport, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      id,
      orderId ? String(orderId) : null,
      String(recipientEmail || 'khachhang@fitmate.vn'),
      String(subject || 'Xác nhận đơn hàng FITMATE'),
      String(htmlBody || ''),
      String(transport),
      String(status),
      createdAt
    );
  return { id, orderId, recipientEmail, subject, htmlBody, transport, status, createdAt };
}

export function getEmailsFromOutbox({ orderId = null, limit = 40 } = {}) {
  try {
    const conn = getSqlite();
    if (orderId) {
      return conn
        .prepare(
          `SELECT id, order_id AS orderId, recipient_email AS recipientEmail, subject,
                  html_body AS htmlBody, transport, status, created_at AS createdAt
           FROM email_outbox
           WHERE order_id = ?
           ORDER BY created_at DESC
           LIMIT ?`
        )
        .all(String(orderId), Math.max(1, Math.min(100, Number(limit) || 10)));
    }
    return conn
      .prepare(
        `SELECT id, order_id AS orderId, recipient_email AS recipientEmail, subject,
                html_body AS htmlBody, transport, status, created_at AS createdAt
         FROM email_outbox
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(Math.max(1, Math.min(100, Number(limit) || 40)));
  } catch {
    return [];
  }
}

export function appendInventoryLedger({ productId, productName, size, delta, stockAfter, reason, actor = 'system' }) {
  try {
    const conn = getSqlite();
    const id = `inv-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
    const createdAt = new Date().toISOString();
    conn
      .prepare(
        `INSERT INTO inventory_ledger (id, product_id, product_name, size, delta, stock_after, reason, actor, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, String(productId), String(productName || productId), String(size), Number(delta), Number(stockAfter), String(reason), String(actor), createdAt);
    return { id, productId, productName, size, delta, stockAfter, reason, actor, createdAt };
  } catch {
    return null;
  }
}

export function listInventoryLedger(limit = 40) {
  try {
    const conn = getSqlite();
    return conn
      .prepare(
        `SELECT id, product_id AS productId, product_name AS productName, size, delta,
                stock_after AS stockAfter, reason, actor, created_at AS createdAt
         FROM inventory_ledger
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .all(Math.max(1, Math.min(200, Number(limit) || 40)));
  } catch {
    return [];
  }
}

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

// Built-in demo passwords (123456 / staff123 / admin123) are only used in demo mode. In production the seeded
// accounts take their password from FITMATE_ADMIN_PASSWORD / FITMATE_STAFF_PASSWORD / FITMATE_DEMO_PASSWORD,
// otherwise they get a random password nobody knows (the account stays locked until an env value is set).
function isSeedDemoMode() {
  const prod = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  return process.env.FITMATE_DEMO_MODE === '1' || (process.env.FITMATE_DEMO_MODE !== '0' && !prod);
}

function seedPasswordHash(envName, demoPassword, demoSalt) {
  if (isSeedDemoMode()) return hashPassword(demoPassword, demoSalt);
  const fromEnv = String(process.env[envName] || '');
  if (fromEnv.length >= 8) return hashPassword(fromEnv);
  return hashPassword(crypto.randomBytes(32).toString('hex'));
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 32);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export const INITIAL_VOUCHERS = [
  {
    id: 'vc-fitclub50k',
    code: 'FITCLUB50K',
    badge: 'ĐỘC QUYỀN THÀNH VIÊN',
    title: 'Giảm thẳng 50.000đ',
    description: 'Đơn từ 399.000đ (Thành viên FitClub)',
    type: 'fixed',
    value: 50000,
    minSubtotal: 399000,
    minItems: 1,
    memberOnly: true,
    active: true,
    createdAt: '2026-10-01T00:00:00Z',
  },
  {
    id: 'vc-outfitcombo',
    code: 'OUTFITCOMBO',
    badge: 'COMBO PHỐI ĐỒ',
    title: 'Giảm ngay 12%',
    description: 'Áp dụng khi mua từ 2 dòng sản phẩm',
    type: 'percent',
    value: 12,
    minSubtotal: 0,
    minItems: 2,
    memberOnly: false,
    active: true,
    createdAt: '2026-10-01T00:00:00Z',
  },
  {
    id: 'vc-fitmate10',
    code: 'FITMATE10',
    badge: 'ƯU ĐÃI MỌI ĐƠN',
    title: 'Giảm 10% tổng đơn',
    description: 'Không yêu cầu giá trị đơn tối thiểu',
    type: 'percent',
    value: 10,
    minSubtotal: 0,
    minItems: 1,
    memberOnly: false,
    active: true,
    createdAt: '2026-10-01T00:00:00Z',
  },
  {
    id: 'vc-freeship',
    code: 'FREESHIP',
    badge: 'MIỄN PHÍ VẬN CHUYỂN',
    title: 'Freeship 0đ toàn quốc',
    description: 'Miễn phí giao tiêu chuẩn từ kho Sài Gòn',
    type: 'freeship',
    value: 0,
    minSubtotal: 0,
    minItems: 1,
    memberOnly: false,
    active: true,
    createdAt: '2026-10-01T00:00:00Z',
  },
];

export const INITIAL_SAVED_ADDRESSES = [
  {
    id: 'addr-home',
    label: 'Nhà riêng',
    recipientName: 'Minh Khôi',
    phone: '0908662418',
    province: 'TP. Hồ Chí Minh',
    district: 'Quận 10',
    ward: 'Phường 12',
    streetLine: '285 Cách Mạng Tháng 8',
    fullAddress: '285 Cách Mạng Tháng 8, Phường 12, Quận 10, TP. Hồ Chí Minh',
    isDefault: true,
  },
  {
    id: 'addr-office',
    label: 'Văn phòng',
    recipientName: 'Minh Khôi',
    phone: '0908662418',
    province: 'TP. Hồ Chí Minh',
    district: 'Quận 1',
    ward: 'Phường Bến Nghé',
    streetLine: '68 Nguyễn Huệ, Tầng 8',
    fullAddress: '68 Nguyễn Huệ, Tầng 8, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    isDefault: false,
  },
];

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'noti-1',
    userId: 'usr-demo-01',
    type: 'order',
    title: 'Đơn hàng FM-261130-004 đã được xác nhận',
    body: 'Kho vận Online FITMATE TP.HCM đã đóng gói đơn hàng của bạn và bàn giao đơn vị vận chuyển.',
    link: '/checkout',
    read: false,
    createdAt: '2026-12-01T09:00:00Z',
  },
  {
    id: 'noti-2',
    userId: 'usr-demo-01',
    type: 'points',
    title: 'Tài khoản FitClub Bạc hiện có 120 FitPoint',
    body: 'Bạn có thể quy đổi giảm tiền trực tiếp tại trang Thanh toán hoặc đổi Voucher trong Cửa hàng Quà tặng.',
    link: '/account',
    read: false,
    createdAt: '2026-12-01T08:30:00Z',
  },
  {
    id: 'noti-3',
    userId: 'all',
    type: 'promo',
    title: 'Flash Deal Giờ Vàng đang diễn ra hôm nay',
    body: 'Nhiều mẫu áo khoác, sơ mi & sneaker giảm sâu kèm Freeship 0đ đơn từ 399K.',
    link: '/shop?promo=true',
    read: true,
    createdAt: '2026-12-01T07:00:00Z',
  },
];

export const INITIAL_FLASH_SALE = {
  enabled: true,
  title: 'Ưu Đãi Giờ Vàng',
  subtitle: 'Áp dụng số lượng có hạn trong ngày — Giao nhanh từ Kho vận Online FITMATE TP.HCM',
  endsAt: new Date(Date.now() + 5 * 3600 * 1000).toISOString(),
  productIds: [],
};

export const INITIAL_AUDIT_LOGS = [
  {
    id: 'aud-1',
    actorName: 'Quản trị FitMate',
    actorRole: 'admin',
    action: 'Cập nhật chiến dịch',
    target: 'Flash Deal Giờ Vàng',
    detail: 'Kích hoạt chương trình ưu đãi giờ vàng tự động trên Trang chủ',
    createdAt: '2026-12-02T08:30:00Z',
  },
  {
    id: 'aud-2',
    actorName: 'Nhân viên Kho Online',
    actorRole: 'staff',
    action: 'Xác nhận đơn hàng',
    target: 'FM-261130-004',
    detail: 'Kiểm tồn kho tại Kho vận Online TP.HCM và đóng gói bàn giao vận chuyển',
    createdAt: '2026-12-02T09:15:00Z',
  },
];

export const INITIAL_POINTS_HISTORY = [
  {
    id: 'ph-1',
    delta: 120,
    reason: 'Thưởng thành viên FitClub & đơn hàng giao hoàn tất',
    createdAt: '2026-11-28T10:00:00Z',
  },
];

// Someone who has told the shop nothing yet, so nothing here may look like their own size, taste or clothes
function emptyProfile(name) {
  return {
    name,
    styles: [],
    favoriteColors: [],
    occasions: [],
    defaultBudget: null,
    personalColor: null,
    measurements: null,
    bodyType: null,
    skinTone: null,
    marketingOptIn: false,
    wishlistIds: [],
    savedAddresses: [],
    savedOutfits: [],
  };
}

export function createFreshUserState(user = null) {
  return {
    profile: emptyProfile(user?.name || 'Thành viên FitClub'),
    closet: [],
    credits: {
      balance: 10,
      monthlyQuota: 10,
      quotaResetDate: '2026-12-01',
      reservePerCreditVnd: 200,
      loyaltyPoints: 0,
      ledger: [
        {
          id: 'led-welcome',
          task: 'Tặng 10 Credit chào mừng thành viên FitClub',
          tier: 0,
          creditsDelta: 10,
          costVnd: 0,
          cached: false,
          createdAt: new Date().toISOString(),
        },
      ],
    },
    pointsHistory: [],
  };
}

export function getUserState(db, userOrId) {
  const uid = typeof userOrId === 'string' ? userOrId : userOrId?.id;
  if (!uid) return createFreshUserState(null);
  db.userStates = db.userStates || {};
  if (!db.userStates[uid]) {
    const foundUser = (db.users || []).find((u) => u.id === uid) || (typeof userOrId === 'object' ? userOrId : null);
    db.userStates[uid] = createFreshUserState(foundUser);
  }
  return db.userStates[uid];
}

export function getScopedDbForUser(db, authUser) {
  const state = authUser
    ? getUserState(db, authUser)
    : {
        profile: emptyProfile(''),
        closet: [],
        credits: {
          balance: 0,
          monthlyQuota: 10,
          quotaResetDate: '2026-12-01',
          reservePerCreditVnd: 200,
          loyaltyPoints: 0,
          ledger: [],
        },
        pointsHistory: [],
      };

  const SCOPED_KEYS = new Set(['profile', 'closet', 'credits', 'pointsHistory']);
  return new Proxy(db, {
    get(target, prop) {
      // What outfit ideas are built from: a member's own closet, or common basics for a guest
      if (prop === 'stylingItems') return authUser ? state.closet : INITIAL_CLOSET;
      if (SCOPED_KEYS.has(prop)) return state[prop];
      const val = target[prop];
      return typeof val === 'function' ? val.bind(target) : val;
    },
    set(target, prop, value) {
      if (SCOPED_KEYS.has(prop)) {
        state[prop] = value;
        return true;
      }
      target[prop] = value;
      return true;
    },
  });
}

/** Sample customers for showing the shop, in demo mode only. Their link visits live in a table of their own. */
function seedSampleAccounts(db) {
  if (!isSeedDemoMode()) return false;
  const clicks = [];
  if (addSampleAccounts(db, hashPassword)) clicks.push(...sampleAffiliateClicks());
  // On its own, so a database that already has the sample customers also gets the sample campaigns, once
  if (addSampleKols(db)) clicks.push(...sampleKolClicks());
  if (!clicks.length) return false;
  const insert = getSqlite().prepare('INSERT OR IGNORE INTO affiliate_clicks VALUES (?, ?, ?, ?, ?, ?)');
  for (const click of clicks) {
    insert.run(click.id, click.code, click.sessionId, click.productId, click.subId, click.createdAt);
  }
  return true;
}

function createInitialDb() {
  const demoState = {
    profile: {
      ...structuredClone(INITIAL_PROFILE),
      bodyType: 'balanced',
      skinTone: 'medium_warm',
      wishlistIds: ['prod-01', 'prod-36'],
      savedAddresses: structuredClone(INITIAL_SAVED_ADDRESSES),
    },
    closet: structuredClone(INITIAL_CLOSET),
    credits: {
      balance: 10,
      monthlyQuota: 10,
      quotaResetDate: '2026-12-01',
      reservePerCreditVnd: 200,
      loyaltyPoints: 120,
      ledger: [
        {
          id: 'led-init',
          task: 'Cấp hạn mức thử nghiệm đầu tháng',
          tier: 0,
          creditsDelta: 10,
          costVnd: 0,
          cached: false,
          createdAt: '2026-11-01T00:00:00Z',
        },
      ],
    },
    pointsHistory: structuredClone(INITIAL_POINTS_HISTORY),
  };

  const users = [
    {
      id: 'usr-demo-01',
      name: 'Minh Khôi',
      email: 'minhkhoi@fitmate.vn',
      phone: '0908662418',
      address: '285 Cách Mạng Tháng 8, Phường 12, Quận 10, TP. Hồ Chí Minh',
      role: 'member',
      tier: 'FitClub Bạc',
      referralCode: 'REF-MINHKHOI',
      passwordHash: seedPasswordHash('FITMATE_DEMO_PASSWORD', '123456', 'fitmate_demo_salt_01'),
      vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP'],
      createdAt: '2026-10-15T08:00:00Z',
    },
    {
      id: 'usr-staff-01',
      name: 'Nhân viên Kho Online',
      email: 'staff@fitmate.vn',
      phone: '02873002727',
      address: 'Trung tâm Kho vận Online FITMATE, TP. Hồ Chí Minh',
      role: 'staff',
      tier: 'Vận hành Kho Online',
      referralCode: 'REF-STAFFOPS',
      passwordHash: seedPasswordHash('FITMATE_STAFF_PASSWORD', 'staff123', 'fitmate_staff_salt_01'),
      vouchers: ['FITMATE10', 'FREESHIP'],
      createdAt: '2026-10-10T08:00:00Z',
    },
    {
      id: 'usr-admin-01',
      name: 'Quản trị FitMate',
      email: 'admin@fitmate.vn',
      phone: '0901000999',
      address: 'Trung tâm Kho vận Online FITMATE, TP. Hồ Chí Minh',
      role: 'admin',
      tier: 'FitClub Admin',
      referralCode: 'REF-FITMATE',
      passwordHash: seedPasswordHash('FITMATE_ADMIN_PASSWORD', 'admin123', 'fitmate_admin_salt_01'),
      vouchers: ['FITCLUB50K', 'FITMATE10', 'OUTFITCOMBO', 'FREESHIP'],
      createdAt: '2026-10-01T08:00:00Z',
    },
  ];

  const userStates = {
    'usr-demo-01': demoState,
    'usr-staff-01': createFreshUserState(users[1]),
    'usr-admin-01': createFreshUserState(users[2]),
  };

  const seededProducts = structuredClone(INITIAL_PRODUCTS);
  // Seed realistic online-fashion broken-size inventory on 3 secondary SKUs (sold out core M/L, left with S/XL)
  for (const brokenId of ['prod-09', 'prod-18', 'prod-31']) {
    const bp = seededProducts.find((p) => p.id === brokenId);
    if (bp && Array.isArray(bp.variants) && bp.variants.length >= 3) {
      bp.variants = bp.variants.map((v) => ({
        ...v,
        stock: v.size === 'M' || v.size === 'L' ? 0 : Math.max(6, Number(v.stock || 0)),
      }));
    }
  }

  return {
    version: '5.6',
    catalogVersion: '5.8',
    vouchers: structuredClone(INITIAL_VOUCHERS),
    restockAlerts: [],
    notifications: structuredClone(INITIAL_NOTIFICATIONS),
    newsletterLeads: [
      { id: 'lead-1', contact: 'khachhang.sg@gmail.com', source: 'welcome_popup', createdAt: '2026-11-29T10:00:00Z' },
    ],
    flashSaleConfig: structuredClone(INITIAL_FLASH_SALE),
    reviewModeration: { replies: {}, hiddenIds: [] },
    productReviews: {
      'prod-03': [
        {
          id: 'rev-seed-fit-01',
          author: 'Hoàng Nam',
          rating: 5,
          fit: 'tight',
          purchasedSize: 'M',
          heightCm: 173,
          weightKg: 67,
          comment: 'Vải đẹp, đứng phom nhưng phần vai hơi ôm nhẹ — anh em tầm 66-68kg nên chọn size L mặc thoải mái hơn.',
          photos: [],
          verifiedPurchase: true,
          createdAt: '2026-12-01T14:20:00Z',
        },
      ],
    },
    sandboxPayments: {},
    savedOutfits: [
      {
        id: 'outfit-demo-1',
        userId: 'usr-demo-01',
        title: 'Công sở gọn gàng Thứ 2',
        occasion: 'Công sở',
        itemIds: ['prod-01', 'prod-79'],
        notes: 'Phối sơ mi trắng Oxford + quần âu navy chuẩn phom.',
        createdAt: '2026-12-01T08:00:00Z',
      },
    ],
    rmaRequests: [],
    auditLogs: structuredClone(INITIAL_AUDIT_LOGS),
    pointsHistory: structuredClone(INITIAL_POINTS_HISTORY),
    users,
    userStates,
    sessions: {},
    products: seededProducts,
    closet: structuredClone(demoState.closet),
    profile: structuredClone(demoState.profile),
    orders: structuredClone(INITIAL_ORDERS),
    credits: structuredClone(demoState.credits),
    // FitMate 5.0 Hybrid AI Budget & Cache Telemetry (Phần 10 & 15)
    aiBudget: {
      monthlyCapVnd: 1000000,
      spentVnd: 200400, // ~20% sử dụng thực tế
      reservedPoolVnd: 100000, // Dự phòng 500 credit cho 100 member thử nghiệm
      totalQueries: 186,
      cacheHits: 112,
      tier1Count: 98,
      tier2Count: 64,
      tier3Count: 22,
      tier4Count: 2,
      logs: [
        {
          id: 'ailog-1',
          query: 'Phí giao hàng và chính sách đổi size thế nào?',
          tier: 1,
          tierLabel: 'Tầng 1 · FAQ/SQL',
          cached: true,
          creditUsed: 0,
          costVnd: 0,
          latencyMs: 6,
          createdAt: '2026-11-27T09:10:00Z',
        },
        {
          id: 'ailog-2',
          query: 'Áo sơ mi FitMate Ledger size M còn hàng không?',
          tier: 1,
          tierLabel: 'Tầng 1 · SQL Tồn Kho',
          cached: false,
          creditUsed: 0,
          costVnd: 0,
          latencyMs: 9,
          createdAt: '2026-11-27T09:25:00Z',
        },
        {
          id: 'ailog-3',
          query: 'Phân tích sâu tủ đồ 6 món cho lịch công sở & đi học',
          tier: 3,
          tierLabel: 'Tầng 3 · Stylist Nâng Cao',
          cached: false,
          creditUsed: 1,
          costVnd: 200,
          latencyMs: 145,
          createdAt: '2026-11-27T10:05:00Z',
        },
      ],
    },
    telemetry: {
      stylistSessions: 148,
      stylistAddToCart: 64,
      aiPhotoTryOnSessions: 215,
      tryOnCameraSessions: 132,
      capsuleGenerated: 58,
      lookFinderSearches: 74,
    },
    marketingDrafts: [
      {
        id: 'mkt-01',
        title: 'Lookbook Review: "1 Áo Sơ Mi FitMate Smart – 5 Outfit Đi Học Dưới 500K"',
        channel: 'TikTok / Reels Organic',
        sku: 'FM-SMT-001',
        status: 'pending_approval',
        content:
          'Đã có quần jeans xanh và sneaker trắng? Chỉ cần thêm Áo Sơ Mi Nam Tay Dài FitMate Ledger (332.000đ) để xoay vòng 5–11 bộ đi học, đi cà phê gọn gàng. Ghép đồ thử dáng trực tiếp tại FitMate Store Sài Gòn.',
        createdAt: '2026-11-27T08:00:00Z',
      },
      {
        id: 'mkt-02',
        title: 'Gợi ý phối đồ công sở & dạo phố cuối tuần (Email Opt-in)',
        channel: 'Email Opt-in',
        sku: 'FM-MOV-112',
        status: 'approved',
        content:
          'Tủ đồ của bạn đã có quần tây đen và áo thun basic. Kết hợp thêm Balo Chống Nước FitMate Powerload Tarpaulin 900D chuẩn form cực chất cùng video thực tế từ FitMate Studio.',
        createdAt: '2026-11-26T17:30:00Z',
      },
    ],
  };
}

let cachedDb = null;
// What each loaded copy looked like in the database, so that a save can write only what changed
const baselines = new WeakMap();
let transactionDepth = 0;

function syncCatalogMetadata(raw) {
  if (!raw || !Array.isArray(raw.products)) return false;
  if (raw.catalogVersion === '5.8') return false;

  const seedMap = new Map(INITIAL_PRODUCTS.map((p) => [p.id, p]));
  raw.products = raw.products.map((existing) => {
    const seed = seedMap.get(existing.id);
    if (!seed) return existing;
    // Sync verified colors, cleaned gallery images, multi-color options & highlights while preserving stock/sold/reviews
    const syncedVariants = (existing.variants || seed.variants || []).map((v) => ({
      ...v,
      color: seed.colorLabel,
      colorHex: seed.colorHex,
    }));
    const syncedColorOpts = (seed.colorOptions || []).map((opt, idx) => {
      if (idx === 0 && (!opt.linkedProductId || opt.linkedProductId === existing.id)) {
        return { ...structuredClone(opt), variants: structuredClone(syncedVariants) };
      }
      return structuredClone(opt);
    });
    return {
      ...existing,
      color: seed.color,
      colorLabel: seed.colorLabel,
      colorHex: seed.colorHex,
      image: seed.image,
      images: structuredClone(seed.images),
      tryOn2D: structuredClone(seed.tryOn2D),
      variants: syncedVariants,
      colorOptions: syncedColorOpts,
      highlights: structuredClone(seed.highlights || []),
    };
  });

  // Also refresh starter sample closet labels if untouched
  if (Array.isArray(raw.closet)) {
    const closetSeedMap = new Map(INITIAL_CLOSET.map((c) => [c.id, c]));
    raw.closet = raw.closet.map((item) => {
      const seedC = closetSeedMap.get(item.id);
      if (seedC && item.source === 'uploaded') {
        return {
          ...item,
          name: seedC.name,
          color: seedC.color,
          colorLabel: seedC.colorLabel,
          colorHex: seedC.colorHex,
        };
      }
      return item;
    });
  }

  raw.catalogVersion = '5.8';
  return true;
}

function normalizeWaffleFits(products) {
  let changed = false;
  for (const product of products || []) {
    if (!['FM-TOP-026', 'FM-TOP-035'].includes(product.sku) ||
        !/oversize drop shoulder/i.test(product.description || '') ||
        !/regular/i.test(product.fitLabel || '')) continue;
    product.fit = 'relaxed';
    product.fitLabel = 'Oversize · Vai rơi';
    product.highlights = product.highlights?.map((highlight) => /phom chuẩn \(regular\)/i.test(highlight)
      ? 'Thân áo rộng, vai rơi và tay dài tạo dáng buông tự nhiên.'
      : highlight);
    changed = true;
  }
  return changed;
}

function ensureSchemaMigrations(raw) {
  let migrated = syncCatalogMetadata(raw);
  if (!Array.isArray(raw.vouchers) || raw.vouchers.length === 0) {
    raw.vouchers = structuredClone(INITIAL_VOUCHERS);
    migrated = true;
  }
  if (!Array.isArray(raw.restockAlerts)) {
    raw.restockAlerts = [];
    migrated = true;
  }
  if (raw.profile && !Array.isArray(raw.profile.savedAddresses)) {
    raw.profile.savedAddresses = structuredClone(INITIAL_SAVED_ADDRESSES);
    migrated = true;
  }
  if (raw.profile && !raw.profile.bodyType) {
    raw.profile.bodyType = 'balanced';
    migrated = true;
  }
  if (raw.profile && !raw.profile.skinTone) {
    raw.profile.skinTone = 'medium_warm';
    migrated = true;
  }
  if (!Array.isArray(raw.notifications)) {
    raw.notifications = structuredClone(INITIAL_NOTIFICATIONS);
    migrated = true;
  }
  if (!Array.isArray(raw.newsletterLeads)) {
    raw.newsletterLeads = [
      { id: 'lead-1', contact: 'khachhang.sg@gmail.com', source: 'welcome_popup', createdAt: '2026-11-29T10:00:00Z' },
    ];
    migrated = true;
  }
  if (!raw.flashSaleConfig) {
    raw.flashSaleConfig = structuredClone(INITIAL_FLASH_SALE);
    migrated = true;
  }
  if (!raw.reviewModeration) {
    raw.reviewModeration = { replies: {}, hiddenIds: [] };
    migrated = true;
  }
  if (!Array.isArray(raw.savedOutfits)) {
    raw.savedOutfits = [
      {
        id: 'outfit-demo-1',
        userId: 'usr-demo-01',
        title: 'Công sở gọn gàng Thứ 2',
        occasion: 'Công sở',
        itemIds: ['prod-01', 'prod-79'],
        notes: 'Phối sơ mi trắng Oxford + quần âu navy chuẩn phom.',
        createdAt: '2026-12-01T08:00:00Z',
      },
    ];
    migrated = true;
  }
  if (!Array.isArray(raw.rmaRequests)) {
    raw.rmaRequests = [];
    migrated = true;
  }
  if (!Array.isArray(raw.auditLogs)) {
    raw.auditLogs = structuredClone(INITIAL_AUDIT_LOGS);
    migrated = true;
  }
  if (!Array.isArray(raw.pointsHistory)) {
    raw.pointsHistory = structuredClone(INITIAL_POINTS_HISTORY);
    migrated = true;
  }
  if (Array.isArray(raw.users)) {
    if (!raw.users.some((u) => u.email === 'staff@fitmate.vn')) {
      raw.users.splice(1, 0, {
        id: 'usr-staff-01',
        name: 'Nhân viên Kho Online',
        email: 'staff@fitmate.vn',
        phone: '02873002727',
        address: 'Trung tâm Kho vận Online FITMATE, TP. Hồ Chí Minh',
        role: 'staff',
        tier: 'Vận hành Kho Online',
        referralCode: 'REF-STAFFOPS',
        passwordHash: seedPasswordHash('FITMATE_STAFF_PASSWORD', 'staff123', 'fitmate_staff_salt_01'),
        vouchers: ['FITMATE10', 'FREESHIP'],
        createdAt: '2026-10-10T08:00:00Z',
      });
      migrated = true;
    }
    for (const u of raw.users) {
      if (!u.referralCode) {
        const slug = String(u.name || 'FIT')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^A-Za-z0-9]/g, '')
          .toUpperCase()
          .slice(0, 8);
        u.referralCode = `REF-${slug || 'MEMBER'}`;
        migrated = true;
      }
    }
  }
  if (!raw.userStates || typeof raw.userStates !== 'object') {
    raw.userStates = {};
    const demoUser = (raw.users || [])[0];
    if (demoUser) {
      raw.userStates[demoUser.id] = {
        profile: raw.profile || createFreshUserState(demoUser).profile,
        closet: Array.isArray(raw.closet) ? raw.closet : structuredClone(INITIAL_CLOSET),
        credits: raw.credits || createFreshUserState(demoUser).credits,
        pointsHistory: Array.isArray(raw.pointsHistory) ? raw.pointsHistory : structuredClone(INITIAL_POINTS_HISTORY),
      };
    }
    for (const u of raw.users || []) {
      if (!raw.userStates[u.id]) {
        raw.userStates[u.id] = createFreshUserState(u);
      }
    }
    migrated = true;
  }
  if (!raw.productReviews) {
    raw.productReviews = {};
    migrated = true;
  }
  if (!raw.sandboxPayments) {
    raw.sandboxPayments = {};
    migrated = true;
  }
  if (raw.version !== '6.1') {
    // 1) Ensure Online-Only D2C copy on migrated legacy records
    if (Array.isArray(raw.users)) {
      const st = raw.users.find((u) => u.email === 'staff@fitmate.vn');
      if (st && (st.name?.includes('Quầy Q.1') || st.tier?.includes('Q.1'))) {
        st.name = 'Nhân viên Kho Online';
        st.tier = 'Vận hành Kho Online';
        st.address = 'Trung tâm Kho vận Online FITMATE, TP. Hồ Chí Minh';
      }
    }
    if (raw.flashSaleConfig?.subtitle?.includes('Cửa hàng Sài Gòn Q.1')) {
      raw.flashSaleConfig.subtitle = 'Áp dụng số lượng có hạn trong ngày — Giao nhanh từ Kho vận Online FITMATE TP.HCM';
    }
    // 2) Ensure prod-03 has realistic tight-fit Fit-Twin seed review
    if (!Array.isArray(raw.productReviews['prod-03']) || raw.productReviews['prod-03'].length === 0) {
      raw.productReviews['prod-03'] = [
        {
          id: 'rev-seed-fit-01',
          author: 'Hoàng Nam',
          rating: 5,
          fit: 'tight',
          purchasedSize: 'M',
          heightCm: 173,
          weightKg: 67,
          comment:
            'Vải đẹp, đứng phom nhưng phần vai hơi ôm nhẹ — anh em tầm 66-68kg nên chọn size L mặc thoải mái hơn.',
          photos: [],
          verifiedPurchase: true,
          createdAt: '2026-12-01T14:20:00Z',
        },
      ];
    }
    // 3) Ensure 3 secondary SKUs reflect realistic broken-size inventory if none currently exist
    const hasBroken = (raw.products || []).some((p) => {
      const vars = p.variants || [];
      const total = vars.reduce((s, v) => s + Number(v.stock || 0), 0);
      return total > 0 && vars.some((v) => (v.size === 'M' || v.size === 'L') && Number(v.stock || 0) === 0);
    });
    if (!hasBroken && Array.isArray(raw.products)) {
      for (const brokenId of ['prod-09', 'prod-18', 'prod-31']) {
        const bp = raw.products.find((p) => p.id === brokenId);
        if (bp && Array.isArray(bp.variants) && bp.variants.length >= 3) {
          bp.variants = bp.variants.map((v) => ({
            ...v,
            stock: v.size === 'M' || v.size === 'L' ? 0 : Math.max(6, Number(v.stock || 0)),
          }));
        }
      }
    }
    raw.version = '6.1';
    migrated = true;
  }
  if (seedSampleAccounts(raw)) migrated = true;
  return migrated;
}

const META_KEYS = [
  'version',
  'catalogVersion',
  'aiBudget',
  'telemetry',
  'flashSaleConfig',
  'marketingDrafts',
  'notifications',
  'restockAlerts',
  'newsletterLeads',
  'reviewModeration',
  'productReviews',
  'auditLogs',
  'sandboxPayments',
  'affiliate',
  'kol',
];

function parseStored(text, table, id) {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`Unreadable JSON in table "${table}", row "${id}": ${err.message}`);
  }
}

function hydrateFromRelationalTables(conn) {
  const userRows = conn.prepare('SELECT * FROM users ORDER BY rowid ASC').all();
  if (userRows.length === 0) {
    const leftover = ['products', 'orders', 'user_states', 'app_meta'].find((table) =>
      conn.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get());
    if (leftover) throw new Error(`Table "users" is empty although "${leftover}" still holds data`);
    return null;
  }

  const users = userRows.map((r) => ({
    id: r.id,
    email: r.email,
    phone: r.phone,
    name: r.name,
    role: r.role,
    tier: r.tier,
    referralCode: r.referral_code,
    address: r.address,
    passwordHash: r.password_hash,
    vouchers: parseStored(r.vouchers_json || '[]', 'users', r.id),
    createdAt: r.created_at,
    locked: Boolean(r.locked),
    mustChangePassword: Boolean(r.must_change_password),
    lastLoginAt: r.last_login_at || null,
  }));

  const nowMs = Date.now();
  const sessRows = conn.prepare('SELECT token, user_id, created_at, expires_at FROM sessions WHERE expires_at > ?').all(nowMs);
  const sessions = {};
  for (const s of sessRows) {
    sessions[s.token] = {
      userId: s.user_id,
      createdAt: s.created_at,
      expiresAt: Number(s.expires_at),
    };
  }

  const stateRows = conn.prepare('SELECT * FROM user_states').all();
  const userStates = {};
  for (const r of stateRows) {
    userStates[r.user_id] = {
      profile: parseStored(r.profile_json, 'user_states', r.user_id),
      closet: parseStored(r.closet_json, 'user_states', r.user_id),
      credits: parseStored(r.credits_json, 'user_states', r.user_id),
      pointsHistory: parseStored(r.points_history_json, 'user_states', r.user_id),
    };
  }

  const varRows = conn.prepare('SELECT product_id, size, color, color_hex, stock FROM product_variants').all();
  const variantsByProd = new Map();
  for (const v of varRows) {
    if (!variantsByProd.has(v.product_id)) variantsByProd.set(v.product_id, []);
    variantsByProd.get(v.product_id).push({
      size: v.size,
      color: v.color,
      colorHex: v.color_hex,
      stock: Number(v.stock),
    });
  }

  const prodRows = conn.prepare('SELECT id, data_json FROM products ORDER BY rowid ASC').all();
  const products = prodRows.map((r) => {
    const prod = parseStored(r.data_json, 'products', r.id);
    const dbVars = variantsByProd.get(r.id);
    if (dbVars && dbVars.length > 0) {
      // Preserve canonical size order from prod.variants while overlaying relational stock truth
      const stockMap = new Map(dbVars.map((v) => [v.size, v.stock]));
      if (Array.isArray(prod.variants) && prod.variants.length > 0) {
        prod.variants = prod.variants.map((v) => ({
          ...v,
          stock: stockMap.has(v.size) ? stockMap.get(v.size) : v.stock,
        }));
      } else {
        prod.variants = dbVars;
      }
      if (Array.isArray(prod.colorOptions) && prod.colorOptions[0]) {
        const opt0 = prod.colorOptions[0];
        if (!opt0.linkedProductId || opt0.linkedProductId === prod.id) {
          opt0.variants = structuredClone(prod.variants);
        }
      }
    }
    return prod;
  });

  const orderRows = conn
    .prepare('SELECT id, created_at, status, payment_status, transaction_ref, data_json FROM orders ORDER BY created_at DESC, rowid ASC')
    .all();
  const orders = orderRows.map((r) => ({
    ...parseStored(r.data_json, 'orders', r.id),
    createdAt: r.created_at,
    status: r.status,
    paymentStatus: r.payment_status,
    ...(r.transaction_ref ? { transactionRef: r.transaction_ref } : {}),
  }));

  const voucherRows = conn.prepare("SELECT id, data_json FROM vouchers ORDER BY json_extract(data_json, '$.createdAt') DESC, rowid ASC").all();
  const vouchers = voucherRows.map((r) => parseStored(r.data_json, 'vouchers', r.id));

  const outfitRows = conn.prepare('SELECT * FROM saved_outfits ORDER BY created_at DESC, rowid ASC').all();
  const savedOutfits = outfitRows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    occasion: r.occasion,
    itemIds: parseStored(r.item_ids_json || '[]', 'saved_outfits', r.id),
    notes: r.notes || '',
    createdAt: r.created_at,
  }));

  const rmaRows = conn.prepare('SELECT id, data_json FROM rma_requests ORDER BY created_at DESC, rowid ASC').all();
  const rmaRequests = rmaRows.map((r) => parseStored(r.data_json, 'rma_requests', r.id));

  const metaRows = conn.prepare('SELECT key, value FROM app_meta').all();
  const metaMap = new Map(metaRows.map((r) => [r.key, parseStored(r.value, 'app_meta', r.key)]));

  // Built only when something is missing: it hashes the sample passwords, which is slow on purpose
  let sample = null;
  const defaults = new Proxy({}, { get: (_target, key) => (sample ||= createInitialDb())[key] });
  const demoState = userStates['usr-demo-01'] || defaults.userStates['usr-demo-01'];

  const db = {
    version: metaMap.get('version') || '5.6',
    catalogVersion: metaMap.get('catalogVersion') || '5.8',
    users,
    userStates,
    sessions,
    products,
    orders,
    vouchers,
    savedOutfits,
    rmaRequests,
    aiBudget: metaMap.get('aiBudget') || defaults.aiBudget,
    telemetry: metaMap.get('telemetry') || defaults.telemetry,
    flashSaleConfig: metaMap.get('flashSaleConfig') || defaults.flashSaleConfig,
    marketingDrafts: metaMap.get('marketingDrafts') || defaults.marketingDrafts,
    notifications: metaMap.get('notifications') || defaults.notifications,
    restockAlerts: metaMap.get('restockAlerts') || [],
    newsletterLeads: metaMap.get('newsletterLeads') || defaults.newsletterLeads,
    reviewModeration: metaMap.get('reviewModeration') || { replies: {}, hiddenIds: [] },
    productReviews: metaMap.get('productReviews') || {},
    auditLogs: metaMap.get('auditLogs') || defaults.auditLogs,
    sandboxPayments: metaMap.get('sandboxPayments') || {},
    affiliate: metaMap.get('affiliate'),
    kol: metaMap.get('kol'),
    // Legacy convenience properties synced from demo user
    profile: demoState.profile,
    closet: demoState.closet,
    credits: demoState.credits,
    pointsHistory: demoState.pointsHistory,
  };
  return db;
}

/** The stored data exists but cannot be read. Nothing may be written until it is repaired or restored. */
export class StorageUnavailableError extends Error {
  constructor(cause) {
    super(`FitMate cannot read its database (${STORAGE_NAME}). Nothing was overwritten; repair the row or restore a backup. ${cause.message}`, { cause });
    this.name = 'StorageUnavailableError';
    this.status = 503;
    this.code = 'STORAGE_UNAVAILABLE';
  }
}

export function invalidateDbCache() {
  cachedDb = null;
}

/**
 * Runs `work` in one SQL transaction. Other processes wait, so what `work` reads is current and everything it
 * writes is kept or undone together. The in-memory copy is dropped on failure, because `work` may have changed it.
 */
export function runInTransaction(work) {
  const conn = getSqlite();
  const nested = transactionDepth > 0;
  const savepoint = `nested_${transactionDepth}`;
  conn.exec(nested ? `SAVEPOINT ${savepoint};` : 'BEGIN IMMEDIATE;');
  transactionDepth += 1;
  try {
    const result = work();
    conn.exec(nested ? `RELEASE ${savepoint};` : 'COMMIT;');
    return result;
  } catch (err) {
    cachedDb = null;
    try {
      conn.exec(nested ? `ROLLBACK TO ${savepoint}; RELEASE ${savepoint};` : 'ROLLBACK;');
    } catch {}
    throw err;
  } finally {
    transactionDepth -= 1;
  }
}

/** Several SELECTs that all see the same moment, even while another process is saving. */
function readSnapshot(conn, read) {
  if (transactionDepth > 0) return read();
  conn.exec('BEGIN;');
  try {
    return read();
  } finally {
    conn.exec('COMMIT;');
  }
}

let revisionQuery = null;
function currentRevision(conn) {
  revisionQuery ||= conn.prepare('SELECT rev FROM db_revision WHERE id = 1');
  return Number(revisionQuery.get().rev);
}

// ---------------------------------------------------------------------------------------------------------
// ROW-LEVEL SAVING: each group maps a row key to its data. A save compares them with what was loaded.
// ---------------------------------------------------------------------------------------------------------
const ROW_GROUPS = {
  users: (db) => (db.users || []).map((u) => [u.id, u]),
  sessions: (db) => Object.entries(db.sessions || {}),
  userStates: (db) => Object.entries(db.userStates || {}).map(([uid, st]) => [uid, {
    profile: st.profile || {}, closet: st.closet || [], credits: st.credits || {}, pointsHistory: st.pointsHistory || [],
  }]),
  products: (db) => (db.products || []).map((p) => [p.id, p]),
  orders: (db) => (db.orders || []).map((o) => [o.id, o]),
  vouchers: (db) => (db.vouchers || []).map((v) => [v.id || `vc-${v.code}`, v]),
  savedOutfits: (db) => (db.savedOutfits || []).map((o) => [o.id, o]),
  rmaRequests: (db) => (db.rmaRequests || []).map((r) => [r.id, r]),
  meta: (db) => META_KEYS.filter((key) => db[key] !== undefined).map((key) => [key, db[key]]),
};

function serializeRows(db) {
  const groups = {};
  for (const [name, list] of Object.entries(ROW_GROUPS)) {
    groups[name] = new Map(list(db).map(([key, row]) => [key, JSON.stringify(row)]));
  }
  return groups;
}

const EMPTY_ROWS = Object.fromEntries(Object.keys(ROW_GROUPS).map((name) => [name, new Map()]));

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isIdList = (value) => Array.isArray(value) && value.every((entry) => isRecord(entry) && entry.id !== undefined);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Joins two changes to the same row: ours, and one another request saved meanwhile. Counters add up, lists of
 * records join by id, separate fields both apply. Only a field that both changed takes our value.
 */
function mergeChange(base, ours, theirs) {
  if (same(ours, base)) return theirs;
  if (same(theirs, base)) return ours;
  if (typeof base === 'number' && typeof ours === 'number' && typeof theirs === 'number') return theirs + ours - base;
  if (isIdList(base) && isIdList(ours) && isIdList(theirs)) {
    const byId = (list) => new Map(list.map((entry) => [entry.id, entry]));
    const [baseById, oursById, theirsById] = [byId(base), byId(ours), byId(theirs)];
    return [
      ...ours.filter((entry) => !baseById.has(entry.id) && !theirsById.has(entry.id)),
      ...theirs.filter((entry) => oursById.has(entry.id) || !baseById.has(entry.id)).map((entry) =>
        (baseById.has(entry.id) ? mergeChange(baseById.get(entry.id), oursById.get(entry.id), entry) : entry)),
    ];
  }
  if (isRecord(base) && isRecord(ours) && isRecord(theirs)) {
    const merged = {};
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(ours)])) {
      const value = mergeChange(base[key], ours[key], theirs[key]);
      if (value !== undefined) merged[key] = value;
    }
    return merged;
  }
  return ours;
}

const writers = {
  users: {
    put(conn, id, u, _before, now) {
      conn.prepare(`
        INSERT INTO users (id, email, phone, name, role, tier, referral_code, address, password_hash, vouchers_json, created_at,
          locked, must_change_password, last_login_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          email = excluded.email, phone = excluded.phone, name = excluded.name,
          role = excluded.role, tier = excluded.tier, referral_code = excluded.referral_code,
          address = excluded.address, password_hash = excluded.password_hash,
          vouchers_json = excluded.vouchers_json, locked = excluded.locked,
          must_change_password = excluded.must_change_password, last_login_at = excluded.last_login_at
      `).run(
        id, u.email || null, u.phone || null, u.name || '', u.role || 'member', u.tier || 'FitClub Member',
        u.referralCode || null, u.address || '', u.passwordHash || '', JSON.stringify(u.vouchers || []),
        u.createdAt || now, u.locked ? 1 : 0, u.mustChangePassword ? 1 : 0, u.lastLoginAt || null
      );
    },
    remove: (conn, id) => conn.prepare('DELETE FROM users WHERE id = ?').run(id),
  },
  sessions: {
    put(conn, token, s, _before, now) {
      conn.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
      const expiresAt = Number(s.expiresAt) || (Date.now() + 7 * 24 * 60 * 60 * 1000);
      if (expiresAt <= Date.now()) return;
      conn.prepare('INSERT OR REPLACE INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .run(token, s.userId, s.createdAt || now, expiresAt);
    },
    remove: (conn, token) => conn.prepare('DELETE FROM sessions WHERE token = ?').run(token),
  },
  userStates: {
    put(conn, uid, st, _before, now) {
      conn.prepare(`
        INSERT INTO user_states (user_id, profile_json, closet_json, credits_json, points_history_json, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          profile_json = excluded.profile_json, closet_json = excluded.closet_json,
          credits_json = excluded.credits_json, points_history_json = excluded.points_history_json,
          updated_at = excluded.updated_at
      `).run(uid, JSON.stringify(st.profile), JSON.stringify(st.closet), JSON.stringify(st.credits),
        JSON.stringify(st.pointsHistory), now);
    },
    remove: (conn, uid) => conn.prepare('DELETE FROM user_states WHERE user_id = ?').run(uid),
  },
  products: {
    put(conn, id, p, before) {
      conn.prepare(`
        INSERT INTO products (
          id, sku, brand, gender, name, category, sub_category, color, color_label, color_hex,
          price, cost_price, original_price, fit, badge, rating, review_count, sold_count, try_on_count, data_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          sku = excluded.sku, brand = excluded.brand, gender = excluded.gender, name = excluded.name,
          category = excluded.category, sub_category = excluded.sub_category, color = excluded.color,
          color_label = excluded.color_label, color_hex = excluded.color_hex, price = excluded.price,
          cost_price = excluded.cost_price, original_price = excluded.original_price, fit = excluded.fit,
          badge = excluded.badge, rating = excluded.rating, review_count = excluded.review_count,
          sold_count = excluded.sold_count, try_on_count = excluded.try_on_count, data_json = excluded.data_json
      `).run(
        id, p.sku || '', p.brand || 'FITMATE', p.gender || 'unisex', p.name || '', p.category || 'top',
        p.subCategory || '', p.color || '', p.colorLabel || '', p.colorHex || '#141722', Number(p.price || 0),
        Number(p.costPrice || 0), Number(p.originalPrice || p.price || 0), p.fit || 'regular', p.badge || null,
        Number(p.rating || 5), Number(p.reviewCount || 0), Number(p.soldCount || 0), Number(p.tryOnCount || 0),
        JSON.stringify(p)
      );
      const saveVariant = conn.prepare(`
        INSERT INTO product_variants (product_id, size, color, color_hex, stock)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(product_id, size) DO UPDATE SET
          color = excluded.color, color_hex = excluded.color_hex, stock = excluded.stock
      `);
      const variantsBefore = new Map((before?.variants || []).map((v) => [String(v.size), v]));
      for (const v of p.variants || []) {
        if (same(v, variantsBefore.get(String(v.size)))) continue;
        saveVariant.run(id, String(v.size), v.color || p.colorLabel || '', v.colorHex || p.colorHex || '#141722', Number(v.stock || 0));
      }
    },
    remove(conn, id) {
      conn.prepare('DELETE FROM product_variants WHERE product_id = ?').run(id);
      conn.prepare('DELETE FROM products WHERE id = ?').run(id);
    },
  },
  orders: {
    put(conn, id, o, before, now) {
      conn.prepare(`
        INSERT INTO orders (
          id, user_id, status, payment_method, payment_status, delivery_method,
          subtotal, discount, shipping_fee, total, promo_code,
          customer_name, customer_phone, customer_email, customer_address, transaction_ref, created_at, data_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          user_id = excluded.user_id, status = excluded.status, payment_method = excluded.payment_method,
          payment_status = excluded.payment_status, delivery_method = excluded.delivery_method,
          subtotal = excluded.subtotal, discount = excluded.discount, shipping_fee = excluded.shipping_fee,
          total = excluded.total, promo_code = excluded.promo_code, customer_address = excluded.customer_address,
          transaction_ref = excluded.transaction_ref, data_json = excluded.data_json
      `).run(
        id, o.userId || null, o.status || 'confirmed', o.paymentMethod || 'COD', o.paymentStatus || 'pending',
        o.deliveryMethod || 'shipping', Number(o.subtotal || 0), Number(o.discount || 0), Number(o.shippingFee || 0),
        Number(o.total || 0), o.promoCode || null, o.customer?.name || '', o.customer?.phone || '',
        o.customer?.email || '', o.customer?.address || '', o.transactionRef || null, o.createdAt || now, JSON.stringify(o)
      );
      if (before && same(before.items, o.items)) return;
      conn.prepare('DELETE FROM order_items WHERE order_id = ?').run(id);
      const saveItem = conn.prepare(`
        INSERT INTO order_items (order_id, product_id, sku, name, size, color, price, quantity, image)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const it of o.items || []) {
        saveItem.run(id, it.productId || '', it.sku || '', it.name || '', it.size || 'M', it.color || '',
          Number(it.price || 0), Number(it.quantity || 1), it.image || '');
      }
    },
    remove(conn, id) {
      conn.prepare('DELETE FROM order_items WHERE order_id = ?').run(id);
      conn.prepare('DELETE FROM orders WHERE id = ?').run(id);
    },
  },
  vouchers: {
    put(conn, id, vc) {
      conn.prepare(`
        INSERT INTO vouchers (id, code, type, value, min_subtotal, min_items, member_only, active, data_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          code = excluded.code, type = excluded.type, value = excluded.value, min_subtotal = excluded.min_subtotal,
          min_items = excluded.min_items, member_only = excluded.member_only, active = excluded.active,
          data_json = excluded.data_json
      `).run(id, vc.code, vc.type || 'percent', Number(vc.value || 0), Number(vc.minSubtotal || 0),
        Number(vc.minItems || 1), vc.memberOnly ? 1 : 0, vc.active === false ? 0 : 1, JSON.stringify(vc));
    },
    remove: (conn, id) => conn.prepare('DELETE FROM vouchers WHERE id = ?').run(id),
  },
  savedOutfits: {
    put(conn, id, out, _before, now) {
      conn.prepare(`
        INSERT INTO saved_outfits (id, user_id, title, occasion, item_ids_json, notes, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          user_id = excluded.user_id, title = excluded.title, occasion = excluded.occasion,
          item_ids_json = excluded.item_ids_json, notes = excluded.notes, created_at = excluded.created_at
      `).run(id, out.userId || 'usr-demo-01', out.title || '', out.occasion || '', JSON.stringify(out.itemIds || []),
        out.notes || '', out.createdAt || now);
    },
    remove: (conn, id) => conn.prepare('DELETE FROM saved_outfits WHERE id = ?').run(id),
  },
  rmaRequests: {
    put(conn, id, rma, _before, now) {
      conn.prepare(`
        INSERT INTO rma_requests (
          id, order_id, user_id, product_id, old_size, target_size, quantity, status, reason, staff_note, created_at, resolved_at, data_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          order_id = excluded.order_id, user_id = excluded.user_id, product_id = excluded.product_id,
          old_size = excluded.old_size, target_size = excluded.target_size, quantity = excluded.quantity,
          status = excluded.status, reason = excluded.reason, staff_note = excluded.staff_note,
          created_at = excluded.created_at, resolved_at = excluded.resolved_at, data_json = excluded.data_json
      `).run(id, rma.orderId, rma.userId || null, rma.productId || '', rma.oldSize || '', rma.targetSize || '',
        Number(rma.quantity || 1), rma.status || 'pending', rma.reason || '', rma.staffNote || null,
        rma.createdAt || now, rma.resolvedAt || null, JSON.stringify(rma));
    },
    remove: (conn, id) => conn.prepare('DELETE FROM rma_requests WHERE id = ?').run(id),
  },
  meta: {
    put(conn, key, value, _before, now) {
      conn.prepare(`
        INSERT INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
      `).run(key, JSON.stringify(value), now);
    },
    remove: (conn, key) => conn.prepare('DELETE FROM app_meta WHERE key = ?').run(key),
  },
};

// Reads the whole store and remembers its rows. Null means a new, empty database.
function readStore(conn) {
  return readSnapshot(conn, () => {
    const db = hydrateFromRelationalTables(conn);
    if (db) baselines.set(db, { revision: currentRevision(conn), rows: serializeRows(db) });
    return db;
  });
}

// Data from before the relational tables existed
function readLegacyStore(conn) {
  const hasAppStateTbl = conn
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='app_state'")
    .get();
  if (hasAppStateTbl) {
    const row = conn.prepare('SELECT value FROM app_state WHERE key = ?').get('main');
    if (row && typeof row.value === 'string') {
      const raw = parseStored(row.value, 'app_state', 'main');
      if (raw && raw.version === '5.6') return raw;
    }
  }
  if (fs.existsSync(LEGACY_JSON_PATH) && !process.env.FITMATE_DB_PATH) {
    const raw = parseStored(fs.readFileSync(LEGACY_JSON_PATH, 'utf-8'), 'db.json', 'file');
    if (raw && raw.version === '5.6') return raw;
  }
  return null;
}

export function loadDb() {
  let conn;
  try {
    conn = getSqlite();
    // Another process may have saved since this copy was read
    if (cachedDb && baselines.get(cachedDb)?.revision === currentRevision(conn)) return cachedDb;
    cachedDb = readStore(conn);
  } catch (err) {
    cachedDb = null;
    throw new StorageUnavailableError(err);
  }
  if (cachedDb) {
    const migrated = ensureSchemaMigrations(cachedDb);
    const corrected = normalizeWaffleFits(cachedDb.products);
    if (migrated || corrected) saveDb(cachedDb);
    // Another server saved at the same moment: saveDb merged both and dropped this copy
    cachedDb ||= readStore(conn);
    return cachedDb;
  }

  // Sample data goes only into a database that was read successfully and is empty. The lock settles which
  // process fills it when two start together.
  return runInTransaction(() => {
    let fresh;
    try {
      cachedDb = readStore(conn);
      if (cachedDb) return cachedDb;
      fresh = readLegacyStore(conn);
    } catch (err) {
      throw new StorageUnavailableError(err);
    }
    if (fresh) ensureSchemaMigrations(fresh);
    else {
      fresh = createInitialDb();
      seedSampleAccounts(fresh);
    }
    normalizeWaffleFits(fresh.products);
    saveDb(fresh);
    return fresh;
  });
}

/** A private copy for work that waits on an AI service, so half-finished changes never reach other requests. */
export function loadDbCopy() {
  const db = loadDb();
  const copy = structuredClone(db);
  baselines.set(copy, baselines.get(db));
  return copy;
}

/** Writes the rows of `db` that changed since it was loaded, in one transaction. */
export function saveDb(db, storefrontEvent) {
  runInTransaction(() => {
    const conn = getSqlite();
    const now = new Date().toISOString();
    const revision = currentRevision(conn);
    let baseline = baselines.get(db);
    let latestRows = null;
    if (!baseline) {
      // Data that was never loaded (sample data, a reset) replaces what is stored
      const stored = hydrateFromRelationalTables(conn);
      baseline = { revision, rows: stored ? serializeRows(stored) : EMPTY_ROWS };
    } else if (baseline.revision !== revision) {
      latestRows = serializeRows(hydrateFromRelationalTables(conn));
    }

    const rows = serializeRows(db);
    let changed = false;
    const writeChanges = () => {
      for (const [group, { put, remove }] of Object.entries(writers)) {
        const before = baseline.rows[group];
        const after = rows[group];
        for (const key of before.keys()) {
          if (after.has(key)) continue;
          remove(conn, key);
          changed = true;
        }
        for (const [key, text] of after) {
          const beforeText = before.get(key);
          if (text === beforeText) continue;
          const latestText = latestRows ? latestRows[group].get(key) : beforeText;
          // Someone else deleted this row meanwhile: keep it deleted
          if (beforeText !== undefined && latestText === undefined) continue;
          const latest = latestText === undefined ? undefined : JSON.parse(latestText);
          const value = latestText === beforeText ? JSON.parse(text)
            : mergeChange(beforeText === undefined ? undefined : JSON.parse(beforeText), JSON.parse(text), latest);
          put(conn, key, value, latest, now);
          changed = true;
        }
      }
    };
    if (conn.batchWrites) conn.batchWrites(writeChanges);
    else writeChanges();
    if (changed) conn.exec('UPDATE db_revision SET rev = rev + 1 WHERE id = 1;');
    if (storefrontEvent) recordStorefrontEvent(storefrontEvent);

    baselines.set(db, { revision: latestRows ? baseline.revision : revision + (changed ? 1 : 0), rows });
    // After a merge the database holds more than `db` does, so the next request reads it again
    cachedDb = latestRows ? null : db;
  });
}

export function withDbTransaction(mutator) {
  return runInTransaction(() => {
    const db = loadDb();
    const result = mutator(db);
    saveDb(db);
    return result;
  });
}

// 3D MODELS uploaded in the admin form. The files live in the database, because a Vercel server keeps nothing on its
// disk. They are cut into parts of base64 text, so no single write is large, and stay out of `db`, which is read whole.
const MODEL_PART_CHARS = 400_000;
const countModelParts = (bytes) => Math.ceil((Math.ceil(bytes / 3) * 4) / MODEL_PART_CHARS);

/** Call outside a transaction: a slow upload must not hold up other saves. Nobody sees the file until the product names this version. */
export function saveProductModelFile(productId, version, file) {
  const text = file.toString('base64');
  const insert = getSqlite().prepare('INSERT INTO product_model_parts (product_id, version, part, data) VALUES (?, ?, ?, ?)');
  for (let part = 0; part * MODEL_PART_CHARS < text.length; part += 1) {
    insert.run(productId, version, part, text.slice(part * MODEL_PART_CHARS, (part + 1) * MODEL_PART_CHARS));
  }
}

/** Deletes every stored file of the product except `version`. False when that version is not all there. */
export function keepOnlyProductModelFile(productId, version, bytes) {
  const conn = getSqlite();
  conn.prepare('DELETE FROM product_model_parts WHERE product_id = ? AND version <> ?').run(productId, version || '');
  if (!version) return true;
  const found = conn.prepare('SELECT COUNT(*) AS cnt FROM product_model_parts WHERE product_id = ? AND version = ?').get(productId, version);
  return Number(found.cnt) === countModelParts(bytes);
}

export function readProductModelFile(productId, version) {
  const parts = getSqlite()
    .prepare('SELECT data FROM product_model_parts WHERE product_id = ? AND version = ? ORDER BY part').all(productId, version);
  return parts.length ? Buffer.from(parts.map((row) => row.data).join(''), 'base64') : null;
}

/** The order an earlier request with this key created, or null. Call inside the transaction that creates the order. */
export function findIdempotentOrder(key) {
  return getSqlite()
    .prepare('SELECT order_id AS orderId, request_hash AS requestHash FROM idempotency_keys WHERE key = ?')
    .get(key) || null;
}

export function rememberIdempotentOrder(key, requestHash, orderId) {
  const conn = getSqlite();
  const now = Date.now();
  conn.prepare('DELETE FROM idempotency_keys WHERE created_at < ?').run(new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString());
  conn.prepare('INSERT INTO idempotency_keys (key, request_hash, order_id, created_at) VALUES (?, ?, ?, ?)')
    .run(key, requestHash, orderId, new Date(now).toISOString());
}

export function resetDb() {
  return runInTransaction(() => {
    const fresh = createInitialDb();
    normalizeWaffleFits(fresh.products);
    const conn = getSqlite();
    for (const table of ['inventory_ledger', 'email_outbox', 'rate_limits', 'storefront_funnel', 'affiliate_clicks', 'idempotency_keys', 'product_model_parts',
      'orders', 'order_items', 'user_states', 'poll_votes', 'outfit_polls']) {
      conn.exec(`DELETE FROM ${table};`);
    }
    ensureDefaultDemoPoll(conn);
    seedSampleAccounts(fresh);
    saveDb(fresh);
    return fresh;
  });
}
