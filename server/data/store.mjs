import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  INITIAL_PRODUCTS,
  INITIAL_CLOSET,
  INITIAL_PROFILE,
  INITIAL_ORDERS,
} from './seedData.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LEGACY_JSON_PATH = path.join(__dirname, 'db.json');
const SQLITE_PATH = process.env.FITMATE_DB_PATH
  ? path.resolve(process.env.FITMATE_DB_PATH)
  : path.join(__dirname, 'fitmate.db');

let sqliteConn = null;

function getSqlite() {
  if (sqliteConn) return sqliteConn;
  const conn = new DatabaseSync(SQLITE_PATH);
  conn.exec('PRAGMA journal_mode = WAL;');
  conn.exec('PRAGMA synchronous = NORMAL;');
  conn.exec('PRAGMA busy_timeout = 5000;');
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
  `);
  sqliteConn = conn;
  return conn;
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

export function getStorefrontFunnel() {
  return getSqlite().prepare(
    'SELECT event, utm_source AS source, utm_medium AS medium, utm_campaign AS campaign, COUNT(*) AS count ' +
    'FROM storefront_funnel GROUP BY event, utm_source, utm_medium, utm_campaign ORDER BY event, count DESC'
  ).all();
}

export function getStorageInfo() {
  const conn = getSqlite();
  let sizeKb = 0;
  try {
    if (fs.existsSync(SQLITE_PATH)) {
      sizeKb = Math.round((fs.statSync(SQLITE_PATH).size / 1024) * 10) / 10;
    }
  } catch {}
  const cnt = (tbl) => Number(conn.prepare(`SELECT COUNT(*) AS cnt FROM ${tbl}`).get()?.cnt || 0);
  return {
    engine: 'SQLite 3 (Normalized · WAL · ACID)',
    file: path.basename(SQLITE_PATH),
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
    district: 'Quận 1',
    ward: 'Phường Bến Thành',
    streetLine: '124 Nguyễn Trãi',
    fullAddress: '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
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
    body: 'Cửa hàng 124 Nguyễn Trãi, Q.1 đang giữ sẵn mẫu để bạn ghé thử đồ bất kỳ lúc nào.',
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
  subtitle: 'Áp dụng số lượng có hạn trong ngày — Giao nhanh từ Cửa hàng Sài Gòn Q.1',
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
    actorName: 'Nhân viên Quầy Q.1',
    actorRole: 'staff',
    action: 'Xác nhận đơn hàng',
    target: 'FM-261130-004',
    detail: 'Kiểm tồn kho tại 124 Nguyễn Trãi, Q.1 và giữ size cho khách',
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

export function createFreshUserState(user = null) {
  return {
    profile: {
      ...structuredClone(INITIAL_PROFILE),
      name: user?.name || 'Thành viên FitClub',
      bodyType: 'balanced',
      skinTone: 'medium_warm',
      wishlistIds: [],
      savedAddresses: [],
      savedOutfits: [],
    },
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
        profile: {
          ...structuredClone(INITIAL_PROFILE),
          name: 'Khách tham quan',
          bodyType: 'balanced',
          skinTone: 'medium_warm',
          wishlistIds: [],
          savedAddresses: [],
          savedOutfits: [],
        },
        closet: structuredClone(INITIAL_CLOSET),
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
      address: '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
      role: 'member',
      tier: 'FitClub Bạc',
      referralCode: 'REF-MINHKHOI',
      passwordHash: hashPassword('123456', 'fitmate_demo_salt_01'),
      vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP'],
      createdAt: '2026-10-15T08:00:00Z',
    },
    {
      id: 'usr-staff-01',
      name: 'Nhân viên Quầy Q.1',
      email: 'staff@fitmate.vn',
      phone: '02873002727',
      address: '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
      role: 'staff',
      tier: 'Nhân viên Sài Gòn Q.1',
      referralCode: 'REF-STAFFQ1',
      passwordHash: hashPassword('staff123', 'fitmate_staff_salt_01'),
      vouchers: ['FITMATE10', 'FREESHIP'],
      createdAt: '2026-10-10T08:00:00Z',
    },
    {
      id: 'usr-admin-01',
      name: 'Quản trị FitMate',
      email: 'admin@fitmate.vn',
      phone: '0901000999',
      address: '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
      role: 'admin',
      tier: 'FitClub Admin',
      referralCode: 'REF-FITMATE',
      passwordHash: hashPassword('admin123', 'fitmate_admin_salt_01'),
      vouchers: ['FITCLUB50K', 'FITMATE10', 'OUTFITCOMBO', 'FREESHIP'],
      createdAt: '2026-10-01T08:00:00Z',
    },
  ];

  const userStates = {
    'usr-demo-01': demoState,
    'usr-staff-01': createFreshUserState(users[1]),
    'usr-admin-01': createFreshUserState(users[2]),
  };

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
    productReviews: {},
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
    products: structuredClone(INITIAL_PRODUCTS),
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
        name: 'Nhân viên Quầy Q.1',
        email: 'staff@fitmate.vn',
        phone: '02873002727',
        address: '124 Nguyễn Trãi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',
        role: 'staff',
        tier: 'Nhân viên Sài Gòn Q.1',
        referralCode: 'REF-STAFFQ1',
        passwordHash: hashPassword('staff123', 'fitmate_staff_salt_01'),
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
];

function hydrateFromRelationalTables(conn) {
  const userRows = conn.prepare('SELECT * FROM users ORDER BY rowid ASC').all();
  if (!userRows || userRows.length === 0) return null;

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
    vouchers: JSON.parse(r.vouchers_json || '[]'),
    createdAt: r.created_at,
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
      profile: JSON.parse(r.profile_json),
      closet: JSON.parse(r.closet_json),
      credits: JSON.parse(r.credits_json),
      pointsHistory: JSON.parse(r.points_history_json),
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
    const prod = JSON.parse(r.data_json);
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
    .prepare('SELECT created_at, status, payment_status, transaction_ref, data_json FROM orders ORDER BY created_at DESC, rowid ASC')
    .all();
  const orders = orderRows.map((r) => ({
    ...JSON.parse(r.data_json),
    createdAt: r.created_at,
    status: r.status,
    paymentStatus: r.payment_status,
    ...(r.transaction_ref ? { transactionRef: r.transaction_ref } : {}),
  }));

  const voucherRows = conn.prepare('SELECT data_json FROM vouchers ORDER BY rowid ASC').all();
  const vouchers = voucherRows.map((r) => JSON.parse(r.data_json));

  const outfitRows = conn.prepare('SELECT * FROM saved_outfits ORDER BY created_at DESC, rowid ASC').all();
  const savedOutfits = outfitRows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    title: r.title,
    occasion: r.occasion,
    itemIds: JSON.parse(r.item_ids_json || '[]'),
    notes: r.notes || '',
    createdAt: r.created_at,
  }));

  const rmaRows = conn.prepare('SELECT data_json FROM rma_requests ORDER BY created_at DESC, rowid ASC').all();
  const rmaRequests = rmaRows.map((r) => JSON.parse(r.data_json));

  const metaRows = conn.prepare('SELECT key, value FROM app_meta').all();
  const metaMap = new Map(metaRows.map((r) => [r.key, JSON.parse(r.value)]));

  const defaults = createInitialDb();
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
    // Legacy convenience properties synced from demo user
    profile: demoState.profile,
    closet: demoState.closet,
    credits: demoState.credits,
    pointsHistory: demoState.pointsHistory,
  };
  return db;
}

export function invalidateDbCache() {
  cachedDb = null;
}

export function loadDb() {
  if (cachedDb) return cachedDb;
  const conn = getSqlite();
  try {
    const relational = hydrateFromRelationalTables(conn);
    if (relational) {
      const migrated = ensureSchemaMigrations(relational);
      const corrected = normalizeWaffleFits(relational.products);
      cachedDb = relational;
      if (migrated || corrected) saveDb(relational);
      return cachedDb;
    }

    // Legacy migration path from old app_state table if present
    const hasAppStateTbl = conn
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='app_state'")
      .get();
    if (hasAppStateTbl) {
      const row = conn.prepare('SELECT value FROM app_state WHERE key = ?').get('main');
      if (row && typeof row.value === 'string') {
        const raw = JSON.parse(row.value);
        if (raw && raw.version === '5.6') {
          ensureSchemaMigrations(raw);
          normalizeWaffleFits(raw.products);
          cachedDb = raw;
          saveDb(raw);
          return cachedDb;
        }
      }
    }

    // One-time migration from legacy db.json
    if (fs.existsSync(LEGACY_JSON_PATH) && !process.env.FITMATE_DB_PATH) {
      const raw = JSON.parse(fs.readFileSync(LEGACY_JSON_PATH, 'utf-8'));
      if (raw && raw.version === '5.6') {
        ensureSchemaMigrations(raw);
        normalizeWaffleFits(raw.products);
        cachedDb = raw;
        saveDb(raw);
        return cachedDb;
      }
    }
  } catch (err) {
    console.error('Initializing fresh normalized FitMate SQLite store:', err);
  }
  cachedDb = createInitialDb();
  normalizeWaffleFits(cachedDb.products);
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db, storefrontEvent) {
  cachedDb = db;
  const conn = getSqlite();
  const now = new Date().toISOString();
  const nowMs = Date.now();

  conn.exec('BEGIN IMMEDIATE;');
  try {
    // 1. Users
    const insUser = conn.prepare(`
      INSERT INTO users (id, email, phone, name, role, tier, referral_code, address, password_hash, vouchers_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        email = excluded.email, phone = excluded.phone, name = excluded.name,
        role = excluded.role, tier = excluded.tier, referral_code = excluded.referral_code,
        address = excluded.address, password_hash = excluded.password_hash,
        vouchers_json = excluded.vouchers_json
    `);
    const userIds = [];
    for (const u of db.users || []) {
      userIds.push(u.id);
      insUser.run(
        u.id,
        u.email || null,
        u.phone || null,
        u.name || '',
        u.role || 'member',
        u.tier || 'FitClub Member',
        u.referralCode || null,
        u.address || '',
        u.passwordHash || '',
        JSON.stringify(u.vouchers || []),
        u.createdAt || now
      );
    }
    if (userIds.length > 0) {
      conn.prepare(`DELETE FROM users WHERE id NOT IN (${userIds.map(() => '?').join(',')})`).run(...userIds);
    }

    // 2. Sessions (prune expired on every write)
    conn.exec('DELETE FROM sessions;');
    const insSess = conn.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)');
    for (const [token, s] of Object.entries(db.sessions || {})) {
      const exp = Number(s.expiresAt) || (nowMs + 7 * 24 * 60 * 60 * 1000);
      if (exp > nowMs) {
        insSess.run(token, s.userId, s.createdAt || now, exp);
      }
    }

    // 3. Per-User Isolated States
    const insState = conn.prepare(`
      INSERT INTO user_states (user_id, profile_json, closet_json, credits_json, points_history_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        profile_json = excluded.profile_json, closet_json = excluded.closet_json,
        credits_json = excluded.credits_json, points_history_json = excluded.points_history_json,
        updated_at = excluded.updated_at
    `);
    for (const [uid, st] of Object.entries(db.userStates || {})) {
      insState.run(
        uid,
        JSON.stringify(st.profile || {}),
        JSON.stringify(st.closet || []),
        JSON.stringify(st.credits || {}),
        JSON.stringify(st.pointsHistory || []),
        now
      );
    }

    // 4. Products & Product Variants (Normalized Inventory Truth)
    const insProd = conn.prepare(`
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
    `);
    const insVar = conn.prepare(`
      INSERT INTO product_variants (product_id, size, color, color_hex, stock)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(product_id, size) DO UPDATE SET
        color = excluded.color, color_hex = excluded.color_hex, stock = excluded.stock
    `);
    for (const p of db.products || []) {
      insProd.run(
        p.id,
        p.sku || '',
        p.brand || 'FITMATE',
        p.gender || 'unisex',
        p.name || '',
        p.category || 'top',
        p.subCategory || '',
        p.color || '',
        p.colorLabel || '',
        p.colorHex || '#141722',
        Number(p.price || 0),
        Number(p.costPrice || 0),
        Number(p.originalPrice || p.price || 0),
        p.fit || 'regular',
        p.badge || null,
        Number(p.rating || 5),
        Number(p.reviewCount || 0),
        Number(p.soldCount || 0),
        Number(p.tryOnCount || 0),
        JSON.stringify(p)
      );
      for (const v of p.variants || []) {
        insVar.run(p.id, String(v.size), v.color || p.colorLabel || '', v.colorHex || p.colorHex || '#141722', Number(v.stock || 0));
      }
    }

    // 5. Orders & Order Items
    const insOrd = conn.prepare(`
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
    `);
    conn.exec('DELETE FROM order_items;');
    const insOrdItem = conn.prepare(`
      INSERT INTO order_items (order_id, product_id, sku, name, size, color, price, quantity, image)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const o of db.orders || []) {
      insOrd.run(
        o.id,
        o.userId || null,
        o.status || 'confirmed',
        o.paymentMethod || 'COD',
        o.paymentStatus || 'pending',
        o.deliveryMethod || 'shipping',
        Number(o.subtotal || 0),
        Number(o.discount || 0),
        Number(o.shippingFee || 0),
        Number(o.total || 0),
        o.promoCode || null,
        o.customer?.name || '',
        o.customer?.phone || '',
        o.customer?.email || '',
        o.customer?.address || '',
        o.transactionRef || null,
        o.createdAt || now,
        JSON.stringify(o)
      );
      for (const it of o.items || []) {
        insOrdItem.run(
          o.id,
          it.productId || '',
          it.sku || '',
          it.name || '',
          it.size || 'M',
          it.color || '',
          Number(it.price || 0),
          Number(it.quantity || 1),
          it.image || ''
        );
      }
    }

    // 6. Vouchers
    conn.exec('DELETE FROM vouchers;');
    const insVc = conn.prepare(`
      INSERT INTO vouchers (id, code, type, value, min_subtotal, min_items, member_only, active, data_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const vc of db.vouchers || []) {
      insVc.run(
        vc.id || `vc-${vc.code}`,
        vc.code,
        vc.type || 'percent',
        Number(vc.value || 0),
        Number(vc.minSubtotal || 0),
        Number(vc.minItems || 1),
        vc.memberOnly ? 1 : 0,
        vc.active === false ? 0 : 1,
        JSON.stringify(vc)
      );
    }

    // 7. Saved Outfits
    conn.exec('DELETE FROM saved_outfits;');
    const insOut = conn.prepare(`
      INSERT INTO saved_outfits (id, user_id, title, occasion, item_ids_json, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const out of db.savedOutfits || []) {
      insOut.run(
        out.id,
        out.userId || 'usr-demo-01',
        out.title || '',
        out.occasion || '',
        JSON.stringify(out.itemIds || []),
        out.notes || '',
        out.createdAt || now
      );
    }

    // 8. RMA Requests
    conn.exec('DELETE FROM rma_requests;');
    const insRma = conn.prepare(`
      INSERT INTO rma_requests (
        id, order_id, user_id, product_id, old_size, target_size, quantity, status, reason, staff_note, created_at, resolved_at, data_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const rma of db.rmaRequests || []) {
      insRma.run(
        rma.id,
        rma.orderId,
        rma.userId || null,
        rma.productId || '',
        rma.oldSize || '',
        rma.targetSize || '',
        Number(rma.quantity || 1),
        rma.status || 'pending',
        rma.reason || '',
        rma.staffNote || null,
        rma.createdAt || now,
        rma.resolvedAt || null,
        JSON.stringify(rma)
      );
    }

    // 9. App Meta configs
    const insMeta = conn.prepare(`
      INSERT INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    for (const mk of META_KEYS) {
      if (db[mk] !== undefined) {
        insMeta.run(mk, JSON.stringify(db[mk]), now);
      }
    }

    if (storefrontEvent) recordStorefrontEvent(storefrontEvent);
    conn.exec('COMMIT;');
  } catch (err) {
    try {
      conn.exec('ROLLBACK;');
    } catch {}
    throw err;
  }
}

export function withDbTransaction(mutator) {
  const db = loadDb();
  const snapshot = structuredClone(db);
  try {
    const result = mutator(db);
    saveDb(db);
    return result;
  } catch (err) {
    cachedDb = snapshot;
    throw err;
  }
}

export function resetDb() {
  const fresh = createInitialDb();
  normalizeWaffleFits(fresh.products);
  const conn = getSqlite();
  conn.exec('DELETE FROM inventory_ledger;');
  conn.exec('DELETE FROM email_outbox;');
  conn.exec('DELETE FROM rate_limits;');
  conn.exec('DELETE FROM storefront_funnel;');
  conn.exec('DELETE FROM orders;');
  conn.exec('DELETE FROM order_items;');
  conn.exec('DELETE FROM user_states;');
  saveDb(fresh);
  return fresh;
}
