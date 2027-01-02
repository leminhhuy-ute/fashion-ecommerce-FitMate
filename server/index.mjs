import { collections, DEFAULT_SITE_ORIGIN, ownColorOptions, productMetadata } from './services/catalogPages.mjs';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  loadDb,
  loadDbCopy,
  saveDb,
  runInTransaction,
  findIdempotentOrder,
  rememberIdempotentOrder,
  StorageUnavailableError,
  resetDb,
  withDbTransaction,
  getStorageInfo,
  appendInventoryLedger,
  listInventoryLedger,
  getUserState,
  getScopedDbForUser,
  checkSqliteRateLimit,
  recordStorefrontEvent,
  AI_EVENTS,
  getAiVisits,
  getStorefrontFunnel,
  recordAffiliateClick,
  findAffiliateClick,
  countAffiliateClicks,
  countAffiliateClicksBySubId,
  listAffiliateClicks,
  getEmailsFromOutbox,
  listOutfitPolls,
  getOutfitPollById,
  createOutfitPoll,
  voteOutfitPoll,
  hashPassword,
  verifyPassword,
  keepOnlyProductModelFile, readProductModelFile, saveProductModelFile,
} from './data/store.mjs';
import {
  canSendEmail, findResetUser, accountEmail, orderConfirmationEmail, orderUpdateEmail, passwordChangedEmail, passwordResetEmail, welcomeEmail, reportEmailStatus, sendInBackground,
} from './services/mailer.mjs';
import { resolveDelivery, innerWardFromText, findWard, HCM_PROVINCE_CODE } from './services/deliveryZones.mjs';
import { parseVnPhone } from './services/phone.mjs';
import { DEMO_MODE } from './services/runtime.mjs';
import { readSignedToken, revokeSignedToken, signedToken } from './services/signedSession.mjs';
import { bankTransfer, demoPayments, demoTransferQr, demoWalletQr, isCashOnDelivery, transferDetails } from './services/payments.mjs';
import { startBackups } from './services/backup.mjs';
import {
  CLICK_DAYS, activePartner, affiliateProgram, affiliateTodo, cleanSubId, commissionStatus, findPartner, joinProgram, orderCommission,
  partnerCommissions, partnerPayouts, partnerSummary, requestPayout, resolvePayout, setXtra, updateBank, updatePartner, updateSettings,
} from './services/affiliate.mjs';
import {
  applyYoutubeStats, fetchYoutubeStats, kolTodo, kolView, recordManyStats, recordStats, removeCampaign, removeKol, removeMember, removePost, removeStats,
  saveCampaign, saveKol, saveMember, savePost, youtubeId, youtubePosts,
} from './services/kol.mjs';
import { exchangeLineIndex, isExchangeShipment, oweFullRefund, returnLine } from './services/returns.mjs';
import { searchStreet, streetAt } from './services/geocoder.mjs';
import { SAMPLE_LOGINS, isSampleAccount, sampleOrderIds } from './data/sampleAccounts.mjs';
import { COLOR_PALETTE, LOOK_FINDER_PRESETS, INITIAL_CLOSET, INITIAL_ORDERS, INITIAL_PROFILE } from './data/seedData.mjs';
import { runPhotoVirtualTryOn } from './ai/photoTryOn.mjs';
import { getActiveGeminiConfig, saveGeminiConfig, probeGeminiKeyLive } from './ai/geminiTryOn.mjs';
import { MODEL_MAX_BYTES, modelFileError } from './services/modelFile.mjs';
import { runSmartSalesChatbot } from './ai/salesChatbot.mjs';
import { generateProductCopy } from './ai/productCopy.mjs';
import { hasGemini } from './ai/gemini.mjs';
import {
  adviseReturn, answerBackOffice, buildBriefing, draftPost, draftReviewReply, draftVoucher, suggestedQuestions,
} from './ai/backOffice.mjs';
import {
  computeOutfitValue,
  compareOutfitValue,
  computePersonalFitScore,
  runSmartNaturalSearch,
  runTripPacker,
  TRIP_DESTINATIONS,
  runAiStylist,
  runHybridAiStylist,
  runHybridAssistant,
  buildCapsuleWardrobe,
  runLookFinder,
  adviseSize,
  computeAdminAnalytics,
  computeCodRiskForOrder,
  getTotalStock,
  isInStock,
  CREDIT_COSTS,
  STYLE_LABELS,
  OCCASION_LABELS,
  CATEGORY_LABELS,
} from './ai/engines.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, '..', 'dist');

export const app = express();
const PORT = Number(process.env.PORT) || 3001;

// Security Headers Middleware (Production Hardening)
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(self)');
  next();
});

export { DEMO_MODE };

// Only trust the X-Forwarded-For header set by the platform proxy (Vercel / reverse proxy), never raw client values.
app.set('trust proxy', process.env.FITMATE_TRUST_PROXY ? Number(process.env.FITMATE_TRUST_PROXY) || process.env.FITMATE_TRUST_PROXY : process.env.VERCEL === '1' ? 1 : false);

// Persistent SQLite Sliding-Window Rate Limiter for sensitive endpoints (Auth / Orders / AI)
function createRateLimiter({ max = 60, windowMs = 60_000, keyPrefix = 'api', keyFn = null }) {
  return (req, res, next) => {
    const ip = String(req.ip || req.socket?.remoteAddress || 'local');
    const extra = keyFn ? String(keyFn(req) || '').slice(0, 120) : '';
    const bucketKey = `${keyPrefix}:${ip}${extra ? `:${extra}` : ''}`;
    const check = checkSqliteRateLimit(bucketKey, max, windowMs);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(check.remaining));
    if (!check.allowed) {
      return res.status(429).json({
        error: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít giây nhé!',
        code: 'RATE_LIMITED',
      });
    }
    next();
  };
}

app.use(cors());
app.use(express.json({ limit: '15mb' }));

// Unreadable data stops the shop with a clear message. Nothing is written, so the data can still be repaired.
app.use(['/api', '/sitemap.xml'], (_req, res, next) => {
  try {
    loadDb();
  } catch (error) {
    if (!(error instanceof StorageUnavailableError)) return next(error);
    console.error(error.message);
    return res.status(503).json({
      error: 'Cửa hàng đang tạm dừng để bảo vệ dữ liệu. Vui lòng quay lại sau.', code: error.code,
    });
  }
  next();
});

// Every route that changes data runs in one SQL transaction: it reads current data, no other server process can
// save in between, and an error undoes all of it. The answer leaves only after the data is committed.
// Async routes are left out, because a transaction must not stay open while waiting on another service.
for (const method of ['post', 'put', 'patch', 'delete']) {
  const register = app[method].bind(app);
  app[method] = (route, ...handlers) => {
    const handler = handlers.pop();
    const isAsync = handler.constructor.name === 'AsyncFunction';
    return register(route, ...handlers, isAsync ? handler : inTransaction(handler));
  };
}

// Emails written by the route that is running. They leave only once its changes are committed.
let outgoingEmails = [];

function inTransaction(handler) {
  return (req, res, next) => {
    const sendJson = res.json;
    let reply = null;
    outgoingEmails = [];
    res.json = (body) => {
      reply = { body };
      return res;
    };
    try {
      runInTransaction(() => handler(req, res, (error) => { throw error; }));
    } catch (error) {
      res.json = sendJson;
      return next(error);
    }
    res.json = sendJson;
    sendInBackground(outgoingEmails);
    if (reply) res.json(reply.body);
  };
}
// Every page load asks /me who is signed in, so it must not use up the limit that protects sign-in
const authLimiter = createRateLimiter({ max: 60, windowMs: 60_000, keyPrefix: 'auth' });
const sessionLimiter = createRateLimiter({ max: 600, windowMs: 60_000, keyPrefix: 'auth-me' });
app.use('/api/auth', (req, res, next) =>
  (req.method === 'GET' && req.path === '/me' ? sessionLimiter : authLimiter)(req, res, next));
// Brute-force protection: few password attempts per IP and per account within 10 minutes
const LOGIN_MAX_ATTEMPTS = Number(process.env.FITMATE_LOGIN_MAX_ATTEMPTS) || 20;
app.use('/api/auth/login', createRateLimiter({ max: LOGIN_MAX_ATTEMPTS, windowMs: 10 * 60_000, keyPrefix: 'login-ip' }));
app.use('/api/auth/login', createRateLimiter({
  max: Math.max(5, Math.round(LOGIN_MAX_ATTEMPTS / 2)), windowMs: 10 * 60_000, keyPrefix: 'login-id',
  keyFn: (req) => String(req.body?.identifier || '').trim().toLowerCase(),
}));
app.use('/api/auth/forgot-password', createRateLimiter({ max: 5, windowMs: 10 * 60_000, keyPrefix: 'forgot' }));
app.use('/api/orders/lookup', createRateLimiter({ max: 20, windowMs: 10 * 60_000, keyPrefix: 'lookup' }));
app.use('/api/ai', createRateLimiter({ max: 90, windowMs: 60_000, keyPrefix: 'ai' }));
app.use('/api/geo', createRateLimiter({ max: 30, windowMs: 60_000, keyPrefix: 'geo' }));
// Loading a page also lists the customer's orders and prices the cart, so reads get their own, higher limit
const orderReadLimiter = createRateLimiter({ max: 600, windowMs: 60_000, keyPrefix: 'orders-read' });
const orderWriteLimiter = createRateLimiter({ max: 80, windowMs: 60_000, keyPrefix: 'orders' });
app.use('/api/orders', (req, res, next) =>
  ((req.method === 'GET' && req.path === '/') || req.path === '/quote' ? orderReadLimiter : orderWriteLimiter)(req, res, next));

// Cost price (giá vốn) and the commission on an order are internal: remove them from every /api response unless the
// caller is staff/admin.
const INTERNAL_PRODUCT_KEYS = new Set(['costPrice', 'affiliate']);
function stripInternalFields(value, depth = 0) {
  if (depth > 12 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => stripInternalFields(item, depth + 1));
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (INTERNAL_PRODUCT_KEYS.has(key)) continue;
    out[key] = stripInternalFields(val, depth + 1);
  }
  return out;
}
app.use('/api', (req, res, next) => {
  const sendJson = res.json.bind(res);
  res.json = (body) => {
    let viewer = null;
    try { viewer = getAuthUser(req, loadDb()); } catch {}
    if (viewer && (viewer.role === 'admin' || viewer.role === 'staff')) return sendJson(body);
    return sendJson(stripInternalFields(body));
  };
  next();
});

const siteOrigin = new URL(process.env.FITMATE_SITE_URL || DEFAULT_SITE_ORIGIN).origin;
// Links in emails. A shop running on this computer links to itself, not to the live site.
const isLocalRun = !process.env.FITMATE_SITE_URL && process.env.VERCEL !== '1' && process.env.NODE_ENV !== 'production';
const emailSiteUrl = !isLocalRun ? siteOrigin : `http://localhost:${process.env.SERVE_DIST === '1' ? PORT : 5173}`;
const checkoutPolicy = {
  freeShippingThreshold: 399000,
  standardShippingFee: 25000,
  freeInnerCityHcm: true,
  sandboxPayments: demoPayments,
  bankTransfer,
};

app.get('/api/meta', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  res.json({
    brand: 'FitMate',
    checkoutPolicy,
    demoMode: DEMO_MODE,
    sampleLogins: DEMO_MODE ? SAMPLE_LOGINS : [],
    siteOrigin,
    sloganVi: 'Phối đúng gu – Đẹp theo cách bạn.',
    sloganEn: 'Find your fit. Feel your style.',
    colors: COLOR_PALETTE,
    styles: STYLE_LABELS,
    occasions: OCCASION_LABELS,
    categories: CATEGORY_LABELS,
    lookFinderPresets: LOOK_FINDER_PRESETS,
    creditTable: CREDIT_COSTS,
    credits: authUser ? udb.credits : { ...udb.credits, balance: 0, loyaltyPoints: 0, ledger: [] },
    aiBudgetPct: Math.min(100, Math.round((db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd) * 100)),
  });
});

// =========================================================================
// AUTH & FITCLUB MEMBERSHIP (Coolmate CoolClub-inspired Auth System)
// =========================================================================
function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash: _ph, ...safe } = u;
  return safe;
}

function getBearerToken(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getAuthUser(req, db) {
  const token = getBearerToken(req);
  if (!token) return null;
  const sess = db.sessions?.[token];
  if (!sess) return readSignedToken(token, db.users || []);
  const exp = Number(sess.expiresAt) || 0;
  if (exp > 0 && exp <= Date.now()) {
    delete db.sessions[token];
    saveDb(db);
    return null;
  }
  const user = (db.users || []).find((u) => u.id === sess.userId);
  return user && !user.locked ? user : null;
}

function requireAuth(req, res, db, customMsg) {
  const user = getAuthUser(req, db);
  if (!user) {
    res.status(401).json({
      error: customMsg || 'Vui lòng đăng nhập tài khoản FitClub để thực hiện thao tác này.',
      code: 'AUTH_REQUIRED',
    });
    return null;
  }
  return user;
}

// A password that someone else handed over opens nothing until its owner replaces it
function blockTemporaryPassword(res, user) {
  if (!user.mustChangePassword) return user;
  res.status(403).json({ error: 'Vui lòng đổi mật khẩu tạm trước khi làm việc.', code: 'PASSWORD_CHANGE_REQUIRED' });
  return null;
}

function requireAdmin(req, res, db) {
  const user = getAuthUser(req, db);
  if (!user) {
    res.status(401).json({
      error: 'Khu vực Quản trị yêu cầu đăng nhập tài khoản Quản trị viên (Admin).',
      code: 'ADMIN_AUTH_REQUIRED',
    });
    return null;
  }
  if (user.role !== 'admin') {
    res.status(403).json({
      error: 'Chỉ Quản trị viên (Admin) mới có quyền thực hiện thao tác này.',
      code: 'ADMIN_FORBIDDEN',
    });
    return null;
  }
  return blockTemporaryPassword(res, user);
}

function requireStaffOrAdmin(req, res, db) {
  const user = getAuthUser(req, db);
  if (!user) {
    res.status(401).json({
      error: 'Vui lòng đăng nhập tài khoản Nhân viên hoặc Quản trị viên.',
      code: 'STAFF_AUTH_REQUIRED',
    });
    return null;
  }
  if (user.role !== 'admin' && user.role !== 'staff') {
    res.status(403).json({
      error: 'Tài khoản Thành viên không có quyền truy cập khu vực vận hành cửa hàng.',
      code: 'STAFF_FORBIDDEN',
    });
    return null;
  }
  return blockTemporaryPassword(res, user);
}

function logAudit(db, actor, action, target, detail) {
  db.auditLogs = db.auditLogs || [];
  db.auditLogs.unshift({
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    actorId: actor?.id || null,
    actorName: actor?.name || 'Hệ thống',
    actorRole: actor?.role || 'system',
    action,
    target,
    detail,
    createdAt: new Date().toISOString(),
  });
  db.auditLogs = db.auditLogs.slice(0, 2000);
}

function pushNotification(db, { userId = 'all', type = 'promo', title, body, link = '/account' }) {
  db.notifications = db.notifications || [];
  db.notifications.unshift({
    id: `noti-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    userId,
    type,
    title,
    body,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  });
  // Keep the newest 30 notifications per recipient (not 60 for the whole shop, which dropped customers' messages)
  const perUser = new Map();
  db.notifications = db.notifications.filter((n) => {
    const count = (perUser.get(n.userId) || 0) + 1;
    perUser.set(n.userId, count);
    return count <= 30;
  }).slice(0, 3000);
}

// The account that placed the order sees it under the bell. News about an order also goes to the email on that order,
// which is the only way to reach a guest.
function notifyBuyer(db, record, message) {
  if (message.type !== 'order') {
    if (record?.userId) notifyMember(db, { ...message, userId: record.userId });
    return;
  }
  if (record?.userId) pushNotification(db, { ...message, userId: record.userId });
  const order = record.orderId ? db.orders.find((entry) => entry.id === record.orderId) : record;
  const to = order && buyerEmail(db, order);
  if (to) outgoingEmails.push({ ...orderUpdateEmail(order, message, emailSiteUrl), to });
}

// Email is optional at checkout, so a member who left it empty still hears from us at the account's address
function buyerEmail(db, order) {
  return order.customer?.email || (order.userId && (db.users || []).find((user) => user.id === order.userId)?.email) || '';
}

// News for one member that is not about an order: under the bell, and by email
function notifyMember(db, { button, ...message }) {
  pushNotification(db, message);
  const user = (db.users || []).find((entry) => entry.id === message.userId);
  if (user?.email && !user.locked) {
    outgoingEmails.push(accountEmail(user, { title: message.title, paragraphs: [message.body].filter(Boolean), link: message.link, button }, emailSiteUrl));
  }
}

function normalizePhone(p) {
  return parseVnPhone(p) || String(p || '').replace(/\D+/g, '');
}

function canUserAccessOrder(user, order) {
  if (!user || !order) return false;
  if (user.role === 'admin' || user.role === 'staff') return true;
  // Only the account that placed the order. Email/phone typed on an order are not verified, so matching on them
  // would let anyone who registers with a victim's phone/email read and change that victim's guest orders.
  return Boolean(order.userId && order.userId === user.id);
}

// Guest verification: the order code AND the phone number used on that order must both match.
function guestOwnsOrder(order, phone) {
  const qPhone = normalizePhone(phone);
  return qPhone.length >= 9 && qPhone === normalizePhone(order?.customer?.phone);
}

function issueSession(db, user, ttlMs = SESSION_TTL_MS) {
  const token = signedToken(user, Date.now() + ttlMs) || crypto.randomBytes(24).toString('hex');
  db.sessions = db.sessions || {};
  db.sessions[token] = {
    userId: user.id,
    createdAt: new Date().toISOString(),
    expiresAt: Date.now() + ttlMs,
  };
  return token;
}

app.get('/api/auth/me', (req, res) => {
  const db = loadDb();
  const user = getAuthUser(req, db);
  if (!user) return res.json({ user: null });
  const userState = getUserState(db, user);
  const partner = findPartner(db, user.id);
  const affiliateCode = partner && activePartner(db, partner.code) ? partner.code : undefined;
  return res.json({ user: { ...sanitizeUser(user), affiliateCode }, credits: userState.credits });
});

app.post('/api/auth/register', (req, res) => {
  const db = loadDb();
  const { name, phone, email, password, acceptPrivacy } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanPhone = parseVnPhone(phone);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Vui lòng nhập họ và tên (tối thiểu 2 ký tự).' });
  }
  if (!cleanPhone) {
    return res.status(400).json({ error: 'Số điện thoại không hợp lệ. Vui lòng nhập số Việt Nam, ví dụ 0901234567 hoặc +84901234567.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
  }
  if (cleanPass.length < 8) {
    return res.status(400).json({ error: 'Mật khẩu cần tối thiểu 8 ký tự.' });
  }
  if (acceptPrivacy === false) {
    return res.status(400).json({ error: 'Vui lòng đồng ý với chính sách bảo mật của FitMate.' });
  }

  db.users = db.users || [];
  const exists = db.users.find((u) => u.email.toLowerCase() === cleanEmail || normalizePhone(u.phone) === cleanPhone);
  if (exists) {
    return res.status(409).json({ error: 'Email hoặc số điện thoại này đã được đăng ký. Bạn hãy đăng nhập nhé!' });
  }

  const newUser = {
    id: `usr-${crypto.randomUUID().slice(0, 12)}`,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    address: '',
    role: 'member',
    tier: 'FitClub Thành viên mới',
    referralCode: `REF-${cleanName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 6) || 'NEW'}${Math.floor(10 + Math.random() * 89)}`,
    passwordHash: hashPassword(cleanPass),
    vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP'],
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  const userState = getUserState(db, newUser);
  userState.profile.name = cleanName;
  const token = issueSession(db, newUser);
  outgoingEmails.push(welcomeEmail(newUser, emailSiteUrl));
  saveDb(db);

  return res.status(201).json({
    token,
    user: sanitizeUser(newUser),
    credits: userState.credits,
    welcomeMessage: 'Chào mừng gia nhập FitClub! Bạn nhận được Voucher FITCLUB50K (giảm 50K) & 10 Credit Thử đồ AI.',
  });
});

app.post('/api/auth/login', (req, res) => {
  const db = loadDb();
  const { identifier, password } = req.body || {};
  const idClean = String(identifier || '').trim().toLowerCase();
  const phoneClean = parseVnPhone(idClean);
  const pass = String(password || '');

  if (!idClean || !pass) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Email/SĐT và mật khẩu.' });
  }

  const user = (db.users || []).find(
    (u) => u.email.toLowerCase() === idClean || (phoneClean && normalizePhone(u.phone) === phoneClean)
  );
  if (!user || !verifyPassword(pass, user.passwordHash)) {
    return res.status(401).json({ error: 'Email/SĐT hoặc mật khẩu chưa chính xác.' });
  }

  // The sample passwords are public, so these accounts close when demo mode is turned off
  if (user.locked || (!DEMO_MODE && isSampleAccount(user.id))) {
    return res.status(403).json({ error: 'Tài khoản này đã bị khóa. Vui lòng liên hệ quản trị viên.', code: 'ACCOUNT_LOCKED' });
  }

  const userState = getUserState(db, user);
  const token = issueSession(db, user);
  user.lastLoginAt = new Date().toISOString();
  saveDb(db);

  return res.json({
    token,
    user: sanitizeUser(user),
    credits: userState.credits,
  });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  if (!identifier) {
    return res.status(400).json({ error: 'Vui lòng nhập Email hoặc Số điện thoại đã đăng ký.' });
  }
  if (!canSendEmail()) {
    return res.status(503).json({
      error: 'Cửa hàng chưa bật khôi phục mật khẩu qua email. Vui lòng gọi 1900 27 27 37 để được hỗ trợ.', code: 'EMAIL_OFF',
    });
  }
  const phone = parseVnPhone(identifier);
  const user = (loadDb().users || []).find((entry) =>
    entry.email.toLowerCase() === identifier.toLowerCase() || (phone && normalizePhone(entry.phone) === phone));
  if (user && !user.locked) outgoingEmails.push(passwordResetEmail(user, emailSiteUrl));
  // The same answer either way, so nobody can find out who has an account
  return res.json({
    ok: true,
    message: `Nếu "${identifier.slice(0, 80)}" đã đăng ký, link đặt lại mật khẩu sẽ tới email của tài khoản trong vài phút. Bạn nhớ xem cả mục Thư rác.`,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const db = loadDb();
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 8) return res.status(400).json({ error: 'Mật khẩu mới cần tối thiểu 8 ký tự.' });
  const user = findResetUser(db.users || [], req.body?.token);
  if (!user) {
    return res.status(400).json({ error: 'Link đặt lại mật khẩu không đúng, đã dùng hoặc đã hết hạn. Bạn hãy yêu cầu link mới.', code: 'RESET_LINK_INVALID' });
  }
  user.passwordHash = hashPassword(newPassword);
  user.mustChangePassword = false;
  endSessions(db, user.id);
  outgoingEmails.push(passwordChangedEmail(user, emailSiteUrl));
  saveDb(db);
  return res.json({ ok: true, message: 'Đã đổi mật khẩu. Bạn hãy đăng nhập bằng mật khẩu mới.' });
});

app.post('/api/auth/logout', (req, res) => {
  const db = loadDb();
  const token = getBearerToken(req);
  revokeSignedToken(token, db.users || []);
  if (token && db.sessions && db.sessions[token]) {
    delete db.sessions[token];
    saveDb(db);
  }
  return res.json({ ok: true });
});

app.post('/api/auth/change-password', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db);
  if (!authUser) return;
  const { currentPassword, newPassword } = req.body || {};
  if (!verifyPassword(String(currentPassword || ''), authUser.passwordHash)) {
    return res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
  }
  if (String(newPassword || '').length < 8) {
    return res.status(400).json({ error: 'Mật khẩu mới cần tối thiểu 8 ký tự.' });
  }
  if (verifyPassword(String(newPassword), authUser.passwordHash)) {
    return res.status(400).json({ error: 'Mật khẩu mới cần khác mật khẩu hiện tại.' });
  }
  authUser.passwordHash = hashPassword(String(newPassword));
  authUser.mustChangePassword = false;
  outgoingEmails.push(passwordChangedEmail(authUser, emailSiteUrl));
  saveDb(db);
  return res.json({ ok: true, message: 'Đổi mật khẩu tài khoản thành công!' });
});

// PRODUCTS
// A discontinued product stays in the database, so old orders, reviews and stock history keep working,
// but shoppers can no longer find, buy or be recommended it.
const onSale = (db) => db.products.filter((product) => !product.discontinued);

// Old links and order history still open a discontinued product: show it as sold out in every size
function withoutStock(product) {
  const empty = (variants) => (variants || []).map((variant) => ({ ...variant, stock: 0 }));
  return {
    ...product,
    variants: empty(product.variants),
    colorOptions: product.colorOptions?.map((option) => ({ ...option, variants: empty(option.variants) })),
  };
}

app.get('/api/products', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const includeOutfitValue = req.query.outfitValue !== 'false';
  const enriched = onSale(db).map((p) => ({
    ...withStorefrontPrice(db, p),
    ...ratingFromReviews(publicProductReviews(db, p.id)),
    totalStock: getTotalStock(p),
    inStock: isInStock(p),
    personalFit: computePersonalFitScore(p, udb.profile),
    outfitValue: includeOutfitValue ? computeOutfitValue(p, udb.stylingItems, udb.profile) : undefined,
  }));
  res.json({ products: enriched });
});

// How each product combines with the shopper's closet: only what sorting the shop needs. The ideas themselves
// are on the product page.
app.get('/api/products/outfit-scores', (req, res) => {
  const db = loadDb();
  const udb = getScopedDbForUser(db, getAuthUser(req, db));
  const scores = {};
  for (const product of onSale(db)) {
    const value = computeOutfitValue(product, udb.stylingItems, udb.profile);
    scores[product.id] = { S: value.ranking?.S || 0, newOutfitsCount: value.newOutfitsCount || 0 };
  }
  res.json({ scores });
});

// NATURAL-LANGUAGE SMART SEARCH (e.g., "áo nam đi biển dưới 350k", "đồ nữ công sở ống rộng")
app.get('/api/products/smart-search', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const q = String(req.query.q || '').trim();
  const result = runSmartNaturalSearch(q, onSale(db), udb.profile);
  const enriched = result.products.map((p) => ({
    ...p,
    ...ratingFromReviews(publicProductReviews(db, p.id)),
    totalStock: getTotalStock(p),
    inStock: isInStock(p),
    personalFit: computePersonalFitScore(p, udb.profile),
    outfitValue: computeOutfitValue(p, udb.stylingItems, udb.profile),
  }));
  res.json({
    query: result.query,
    chips: result.chips,
    total: result.total,
    products: enriched,
  });
});

const seededOrderIds = new Set([...INITIAL_ORDERS.map((order) => order.id), ...sampleOrderIds]);

function hasDeliveredPurchase(db, userId, productId) {
  return Boolean(userId && (db.orders || []).some((order) =>
    order.userId === userId && order.status === 'delivered' && !seededOrderIds.has(order.id) &&
    !String(order.paymentMethod).startsWith('SANDBOX_') &&
    (order.items || []).some((item) => item.productId === productId)));
}

// Active Flash Sale price for a product (null when the product is not on an active, discounted Flash Sale)
function flashSalePrice(db, product) {
  const cfg = db.flashSaleConfig;
  const pct = Number(cfg?.discountPct) || 0;
  if (!cfg?.enabled || pct <= 0 || !Array.isArray(cfg.productIds) || !cfg.productIds.includes(product.id)) return null;
  if (cfg.endsAt && Date.parse(cfg.endsAt) <= Date.now()) return null;
  if (cfg.startsAt && Date.parse(cfg.startsAt) > Date.now()) return null;
  return Math.max(1000, Math.round((product.price * (100 - pct)) / 100 / 1000) * 1000);
}

function withStorefrontPrice(db, product) {
  const sale = flashSalePrice(db, product);
  if (sale === null) return product;
  return {
    ...product,
    price: sale,
    originalPrice: Math.max(Number(product.originalPrice) || 0, product.price),
    flashSale: { discountPct: Number(db.flashSaleConfig.discountPct), endsAt: db.flashSaleConfig.endsAt },
  };
}

function publicProductReviews(db, productId) {
  const moderation = db.reviewModeration || {};
  const hidden = new Set(moderation.hiddenIds || []);
  return (db.productReviews?.[productId] || []).filter((review) => !hidden.has(review.id))
    .map(({ userId, ...review }) => ({
      ...review,
      verifiedPurchase: hasDeliveredPurchase(db, userId, productId),
      adminReply: moderation.replies?.[review.id] || null,
    }));
}

function summarizeReviewFit(reviews) {
  if (!reviews.length) return { tightPct: 0, perfectPct: 0, loosePct: 0 };
  const percent = (fit) => Math.round(100 * reviews.filter((review) => review.fit === fit).length / reviews.length);
  const tightPct = percent('tight');
  const perfectPct = percent('perfect');
  return { tightPct, perfectPct, loosePct: Math.max(0, 100 - tightPct - perfectPct) };
}

// Plain-language review digest shown above the reviews (no AI key needed; built from real review data)
function summarizeReviewsText(reviews) {
  if (reviews.length < 2) return null;
  const fit = summarizeReviewFit(reviews);
  const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  const verified = reviews.filter((r) => r.verifiedPurchase).length;
  const parts = [`${reviews.length} khách chấm trung bình ${avg.toFixed(1)}/5`];
  if (fit.perfectPct >= 60) parts.push(`${fit.perfectPct}% thấy mặc đúng size`);
  else if (fit.tightPct > fit.loosePct) parts.push(`${fit.tightPct}% thấy hơi chật, nên cân nhắc tăng 1 size`);
  else parts.push(`${fit.loosePct}% thấy hơi rộng, nên cân nhắc giảm 1 size nếu thích mặc ôm`);
  if (verified) parts.push(`${verified} đánh giá từ đơn đã giao`);
  return parts.join(' · ') + '.';
}

// Size tip from shoppers with a similar body (±5 cm, ±5 kg) who left a review with their size and fit
function communitySizeTip(reviews, measurements, recommendedSize) {
  const h = Number(measurements?.heightCm);
  const w = Number(measurements?.weightKg);
  if (!h || !w) return null;
  const similar = reviews.filter((r) => r.heightCm && r.weightKg &&
    Math.abs(r.heightCm - h) <= 5 && Math.abs(r.weightKg - w) <= 5 && r.purchasedSize);
  if (similar.length < 2) return null;
  const bySize = new Map();
  for (const r of similar) {
    const entry = bySize.get(r.purchasedSize) || { count: 0, perfect: 0, tight: 0, loose: 0 };
    entry.count += 1;
    entry[r.fit] = (entry[r.fit] || 0) + 1;
    bySize.set(r.purchasedSize, entry);
  }
  const [bestSize, best] = [...bySize.entries()].sort((a, b) => (b[1].perfect - a[1].perfect) || (b[1].count - a[1].count))[0];
  const text = `${similar.length} khách có vóc dáng giống bạn đã đánh giá; ${best.perfect}/${best.count} người mặc size ${bestSize} thấy vừa.`;
  return { size: bestSize, similarCount: similar.length, text, differsFromChart: bestSize !== recommendedSize };
}

function ratingFromReviews(reviews) {
  const reviewCount = reviews.length;
  const rating = reviewCount ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / reviewCount).toFixed(1)) : 0;
  return { reviewCount, rating };
}

function buildMixAndMatchSet(product, allProducts, excludedIds = new Set([product.id])) {
  const complementary = {
    top: ['bottom', 'accessory', 'footwear'],
    outerwear: ['top', 'bottom', 'accessory'],
    bottom: ['top', 'footwear', 'accessory'],
    footwear: ['top', 'bottom', 'accessory'],
    accessory: ['top', 'bottom', 'footwear'],
  }[product.category] || [];
  const neutralColors = ['black', 'white', 'beige', 'cream', 'indigo', 'charcoal'];
  const budget = Math.max(product.price * 1.5, product.price + 100000);
  const ranked = [];

  for (const candidate of allProducts) {
    if (excludedIds.has(candidate.id) || !complementary.includes(candidate.category) || candidate.price > budget ||
        !buyableColorVariants(candidate).some((variant) => variant.stock > 0)) continue;
    if ((product.gender === 'nam' && candidate.gender === 'nu') ||
        (product.gender === 'nu' && candidate.gender === 'nam')) continue;

    const sharedOccasions = (candidate.occasions || []).filter((occasion) => product.occasions?.includes(occasion)).length;
    const sharedStyles = (candidate.styles || []).filter((style) => product.styles?.includes(style)).length;
    if (!sharedOccasions && !sharedStyles) continue;
    const score = sharedOccasions * 5 + sharedStyles * 3 +
      (neutralColors.includes(candidate.color) ? 2 : 0) +
      (candidate.price <= product.price ? 2 : 0) - complementary.indexOf(candidate.category);
    ranked.push({ candidate, score });
  }

  ranked.sort((a, b) => b.score - a.score || a.candidate.price - b.candidate.price);
  const recommendations = [];
  const categories = new Set();
  for (const { candidate } of ranked) {
    if (categories.has(candidate.category)) continue;
    categories.add(candidate.category);
    recommendations.push({ ...candidate, totalStock: getTotalStock(candidate), inStock: true });
    if (recommendations.length === 2) break;
  }
  return recommendations;
}

function buyableColorVariants(product) {
  const colors = localColorOptions(product);
  return colors.length ? colors.flatMap((color) => color.variants?.length ? color.variants : product.variants) : product.variants;
}

app.post('/api/products/recommendations', (req, res) => {
  const db = loadDb();
  const ids = Array.isArray(req.body?.productIds) ? new Set(req.body.productIds.slice(0, 30)) : new Set();
  const anchors = db.products.filter((product) => ids.has(product.id));
  const recommendations = anchors.flatMap((product) => buildMixAndMatchSet(product, onSale(db), ids));
  const products = [...new Map(recommendations.map((product) => [product.id, product])).values()].slice(0, 3);
  res.json({ products });
});

app.get('/api/products/:id', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const found = db.products.find((p) => p.id === req.params.id || p.sku === req.params.id);
  if (!found) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
  const product = found.discontinued ? withoutStock(found) : found;
  const catalog = onSale(db);

  const outfitValue = computeOutfitValue(product, udb.stylingItems, udb.profile);
  const sizeAdvice = udb.profile.measurements ? adviseSize(product, udb.profile.measurements) : null;
  let compareCandidate = null;
  if (product.id === 'prod-02') {
    compareCandidate = catalog.find((p) => p.id === 'prod-03') || catalog.find((p) => p.id === 'prod-01');
  } else if (product.id === 'prod-01' || product.id === 'prod-03') {
    compareCandidate = catalog.find((p) => p.id === 'prod-02');
  } else {
    compareCandidate = catalog.find((p) => p.category === product.category && p.id !== product.id && isInStock(p));
  }

  const comparison = compareCandidate ? compareOutfitValue(product, compareCandidate, udb.stylingItems, udb.profile) : null;

  const reviews = publicProductReviews(db, product.id);
  const fitBreakdown = summarizeReviewFit(reviews);
  const mixAndMatch = buildMixAndMatchSet(product, catalog);
  if (sizeAdvice && sizeAdvice.recommendedSize) {
    sizeAdvice.communityTip = communitySizeTip(reviews, udb.profile?.measurements, sizeAdvice.recommendedSize);
  }
  const verifiedCount = reviews.filter((r) => r.verifiedPurchase).length;

  res.json({
    product: {
      ...withStorefrontPrice(db, product),
      ...ratingFromReviews(reviews),
      totalStock: getTotalStock(product),
      inStock: isInStock(product),
      personalFit: computePersonalFitScore(product, udb.profile),
    },
    outfitValue,
    sizeAdvice,
    comparison,
    reviews,
    fitBreakdown,
    reviewSummary: summarizeReviewsText(reviews),
    verifiedPct: reviews.length ? Math.round((100 * verifiedCount) / reviews.length) : 0,
    mixAndMatch,
  });
});

app.post('/api/products/:id/reviews', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập tài khoản FitClub để gửi đánh giá sản phẩm.');
  if (!authUser) return;
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });

  const { author, rating, fit, purchasedSize, heightCm, weightKg, comment, photos } = req.body || {};
  const cleanComment = String(comment || '').trim();
  if (cleanComment.length < 4) {
    return res.status(400).json({ error: 'Vui lòng chia sẻ cảm nhận tối thiểu 4 ký tự.' });
  }
  const cleanAuthor = String(author || authUser.name || 'Thành viên FitClub').trim().slice(0, 40);
  const numRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  const cleanFit = fit === 'tight' || fit === 'loose' ? fit : 'perfect';
  const cleanPhotos = Array.isArray(photos)
    ? photos.filter((u) => typeof u === 'string' && (u.startsWith('data:image/') || u.startsWith('/'))).slice(0, 3)
    : [];

  db.productReviews = db.productReviews || {};
  db.productReviews[req.params.id] = db.productReviews[req.params.id] || [];

  const hasPurchased = hasDeliveredPurchase(db, authUser.id, req.params.id);
  // One review per member per product (they can't flood a product with reviews)
  if (db.productReviews[req.params.id].some((r) => r.userId === authUser.id)) {
    return res.status(409).json({ error: 'Bạn đã đánh giá sản phẩm này rồi. Cảm ơn bạn đã chia sẻ!' });
  }

  // The size on a review is the size that was bought, whatever size the page happened to show
  const boughtSizes = (db.orders || []).filter((o) => o.userId === authUser.id && o.status === 'delivered')
    .flatMap((o) => (o.items || []).filter((item) => item.productId === req.params.id).map((item) => item.size));
  const newReview = {
    id: `rev-${Date.now().toString(36)}`,
    userId: authUser.id,
    author: cleanAuthor,
    rating: numRating,
    fit: cleanFit,
    purchasedSize: boughtSizes.length && !boughtSizes.includes(purchasedSize) ? boughtSizes[0] : String(purchasedSize || 'M'),
    heightCm: heightCm ? Math.max(130, Math.min(210, Number(heightCm))) : undefined,
    weightKg: weightKg ? Math.max(35, Math.min(140, Number(weightKg))) : undefined,
    comment: cleanComment.slice(0, 400),
    photos: cleanPhotos,
    verifiedPurchase: hasPurchased,
    createdAt: new Date().toISOString(),
  };

  db.productReviews[req.params.id].unshift(newReview);
  const prod = db.products[idx];
  const allReviews = publicProductReviews(db, prod.id);
  Object.assign(prod, ratingFromReviews(allReviews));
  saveDb(db);

  const fitBreakdown = summarizeReviewFit(allReviews);
  return res.status(201).json({
    review: allReviews[0],
    reviews: allReviews,
    fitBreakdown,
    rating: prod.rating,
    reviewCount: prod.reviewCount,
  });
});

function findRestockVariant(product, request) {
  const colors = localColorOptions(product);
  const option = resolveProductColorOption(product, request);
  if (!option && (colors.length || request.colorSlug || request.color !== product.colorLabel)) return null;
  const pool = option?.variants?.length ? option.variants : product.variants;
  const variant = pool.find((item) => item.size === request.size);
  return variant ? { variant, option } : null;
}

app.post('/api/products/:id/restock-alert', (req, res) => {
  const db = loadDb();
  const user = requireAuth(req, res, db, 'Đăng nhập để nhận báo hàng trong FitMate.');
  if (!user) return;
  const product = db.products.find((item) => item.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
  if (product.discontinued) return res.status(400).json({ error: 'Sản phẩm này đã ngừng bán.' });
  const { size, color, colorSlug } = req.body || {};
  const selected = findRestockVariant(product, { size, color, colorSlug });
  if (!selected || selected.variant.stock > 0) {
    return res.status(400).json({ error: 'Biến thể không hợp lệ hoặc hiện đang còn hàng.' });
  }
  const key = selected.option?.slug || null;
  const duplicate = (db.restockAlerts || []).some((alert) =>
    alert.productId === product.id && alert.size === size && alert.colorSlug === key && alert.userId === user.id);
  if (!duplicate) {
    db.restockAlerts ||= [];
    db.restockAlerts.unshift({
      id: crypto.randomUUID(), productId: product.id, sku: product.sku, productName: product.name,
      size, colorSlug: key, color: selected.option?.label || product.colorLabel,
      userId: user.id, createdAt: new Date().toISOString(),
    });
    saveDb(db);
  }
  return res.status(duplicate ? 200 : 201).json({ ok: true, message: 'Đã lưu yêu cầu báo hàng trong FitMate.' });
});

// Photos picked in the admin form arrive as small data URLs; anything else must already be on this site
function productFieldError(fields) {
  if (fields.name !== undefined && String(fields.name).trim().length < 3) return 'Tên sản phẩm cần ít nhất 3 ký tự.';
  for (const [key, label] of [['price', 'Giá bán'], ['originalPrice', 'Giá gốc'], ['costPrice', 'Giá vốn']]) {
    if (fields[key] === undefined) continue;
    const amount = Number(fields[key]);
    if (!Number.isFinite(amount) || amount < 0 || amount > 100_000_000) return `${label} không hợp lệ.`;
  }
  if (fields.image !== undefined) {
    const image = String(fields.image);
    if (!/^\/images\/[\w./-]+$/.test(image) && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
      return 'Ảnh sản phẩm không hợp lệ.';
    }
    if (image.length > 600_000) return 'Ảnh sản phẩm quá lớn. Vui lòng chọn ảnh khác.';
  }
  return null;
}

app.post('/api/products', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const body = req.body || {};
  const invalid = productFieldError(body);
  if (invalid) return res.status(400).json({ error: invalid });
  const sku = String(body.sku || '').trim().toUpperCase().slice(0, 30);
  if (sku && db.products.some((product) => String(product.sku).toUpperCase() === sku)) {
    return res.status(409).json({ error: `Mã sản phẩm "${sku}" đã được dùng. Vui lòng nhập mã khác.` });
  }
  const id = `prod-${Date.now().toString(36)}`;
  const colorMeta = COLOR_PALETTE[body.color] || COLOR_PALETTE.beige;
  const cat = body.category || 'top';
  const defaultSubByCat = {
    top: 'Áo sơ mi',
    outerwear: 'Áo khoác',
    bottom: 'Quần dài',
    footwear: 'Sneaker',
    accessory: 'Túi đeo chéo',
  };
  const refSameCat = db.products.find((p) => p.category === cat) || db.products[0];
  const defaultVariants =
    cat === 'footwear'
      ? ['39', '40', '41', '42'].map((sz) => ({ size: sz, color: colorMeta.label, colorHex: colorMeta.hex, stock: 8 }))
      : cat === 'accessory'
      ? [{ size: 'Free', color: colorMeta.label, colorHex: colorMeta.hex, stock: 15 }]
      : ['S', 'M', 'L', 'XL'].map((sz) => ({ size: sz, color: colorMeta.label, colorHex: colorMeta.hex, stock: 10 }));

  // Opening stock per size, as typed in the form
  for (const variant of defaultVariants) {
    const opening = Number(body.stockBySize?.[variant.size]);
    if (body.stockBySize) variant.stock = Number.isSafeInteger(opening) ? Math.max(0, Math.min(9999, opening)) : 0;
  }

  const newProduct = {
    id,
    sku: sku || `FM-NEW-${Date.now().toString(36).toUpperCase().slice(-6)}`,
    createdAt: new Date().toISOString(),
    name: body.name || 'Sản phẩm mới FitMate',
    subtitle: body.subtitle || 'Thiết kế dễ phối hàng ngày',
    category: cat,
    subCategory: body.subCategory || defaultSubByCat[cat] || 'Áo sơ mi',
    gender: body.gender || 'unisex',
    color: body.color || 'beige',
    colorLabel: body.colorLabel || colorMeta.label,
    colorHex: body.colorHex || colorMeta.hex,
    pattern: body.pattern || 'Trơn',
    material: body.material || '100% Cotton',
    fit: body.fit || (cat === 'accessory' ? 'free' : 'relaxed'),
    fitLabel: body.fitLabel || (cat === 'accessory' ? 'Free Size' : 'Phom Relaxed'),
    styles: body.styles?.length ? body.styles : ['minimalist', 'smart-casual'],
    occasions: body.occasions?.length ? body.occasions : ['di-hoc', 'di-choi'],
    price: Number(body.price) || 299000,
    costPrice: Number(body.costPrice) || Math.round((Number(body.price) || 299000) * 0.5),
    // Only show a strike-through price when the admin enters a real higher original price
    originalPrice: Math.max(Number(body.originalPrice) || 0, Number(body.price) || 299000),
    image: body.image || refSameCat?.image || '/images/catalog/prod-01-1.jpg',
    images: body.images?.length ? body.images : [body.image || refSameCat?.image || '/images/catalog/prod-01-1.jpg'],
    brand: body.brand || 'FitMate Curated',
    tryOn2D: body.tryOn2D || { enabled: cat === 'top' || cat === 'outerwear', silhouette: 'shirt', colorHex: body.colorHex || colorMeta.hex, accentHex: '#999999', collar: 'classic' },
    variants: body.variants?.length ? body.variants : defaultVariants,
    sizeChart: refSameCat?.sizeChart || db.products[0].sizeChart,
    featured: Boolean(body.featured),
    badge: body.badge || 'Hàng mới',
    rating: 5.0,
    reviewCount: 0,
    soldCount: 0,
    tryOnCount: 0,
    description: body.description || 'Sản phẩm mới được bổ sung trực tiếp tại cửa hàng FitMate.',
  };

  db.products.unshift(newProduct);
  logAudit(db, actor, 'Thêm sản phẩm', `${newProduct.sku} · ${newProduct.name}`,
    `Giá: ${newProduct.price.toLocaleString('vi-VN')}đ · Tổng tồn: ${getTotalStock(newProduct)}`);
  saveDb(db);
  res.status(201).json({ product: newProduct });
});

app.patch('/api/products/:id', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const idx = db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });

  const current = db.products[idx];
  const patch = req.body || {};
  const isPriceOrMetaEdit =
    patch.name !== undefined ||
    patch.price !== undefined ||
    patch.originalPrice !== undefined ||
    patch.badge !== undefined ||
    patch.description !== undefined ||
    patch.costPrice !== undefined ||
    patch.image !== undefined ||
    patch.featured !== undefined;
  if (isPriceOrMetaEdit && actor.role !== 'admin') {
    return res.status(403).json({ error: 'Nhân viên chỉ được cập nhật số lượng tồn kho, không thể thay đổi giá bán.' });
  }
  const invalid = productFieldError(patch);
  if (invalid) return res.status(400).json({ error: invalid });

  const updated = {
    ...current,
    ...(patch.name !== undefined ? { name: String(patch.name).trim() } : {}),
    ...(patch.price !== undefined ? { price: Math.max(10000, Number(patch.price)) } : {}),
    ...(patch.originalPrice !== undefined ? { originalPrice: Math.max(10000, Number(patch.originalPrice)) } : {}),
    ...(patch.costPrice !== undefined ? { costPrice: Number(patch.costPrice) } : {}),
    ...(patch.variants !== undefined ? { variants: patch.variants } : {}),
    ...(patch.badge !== undefined ? { badge: patch.badge || null } : {}),
    ...(patch.description !== undefined ? { description: String(patch.description).trim().slice(0, 2000) } : {}),
    ...(patch.featured !== undefined ? { featured: Boolean(patch.featured) } : {}),
  };

  if (patch.variants && Array.isArray(updated.colorOptions) && updated.colorOptions.length > 0) {
    updated.colorOptions = updated.colorOptions.map((opt, i) =>
      i === 0 && (!opt.linkedProductId || opt.linkedProductId === updated.id)
        ? { ...opt, variants: structuredClone(patch.variants) }
        : opt
    );
  }

  if (patch.image !== undefined && patch.image !== current.image) {
    updated.image = patch.image;
    updated.images = [patch.image, ...(current.images || []).filter((image) => image !== current.image)];
    updated.colorOptions = updated.colorOptions?.map((option, i) => i === 0 && (!option.linkedProductId || option.linkedProductId === updated.id)
      ? { ...option, image: patch.image, images: [patch.image, ...(option.images || []).filter((image) => image !== option.image)] }
      : option);
  }

  const newStock = getTotalStock(updated);
  if (newStock === 0) updated.badge = 'Hết hàng';
  else if (updated.badge === 'Hết hàng') updated.badge = 'Mới nhập kho';

  db.products[idx] = updated;
  logAudit(
    db,
    actor,
    isPriceOrMetaEdit ? 'Chỉnh sửa sản phẩm' : 'Cập nhật tồn kho',
    `${updated.sku} · ${updated.name}`,
    `Giá: ${updated.price.toLocaleString('vi-VN')}đ · Tổng tồn: ${newStock}`
  );
  saveDb(db);
  res.json({ product: { ...updated, totalStock: newStock, inStock: newStock > 0 } });
});

// 3D MODELS: admin picks a .glb file in the product form. An uploaded model replaces the one that ships with the site.
app.get('/api/products/:id/model/:file', (req, res) => {
  const product = loadDb().products.find((p) => p.id === req.params.id);
  // The address changes with every upload, so browsers and the CDN may keep the file for good
  const file = product?.model3d && req.params.file === `${product.model3d.version}.glb`
    ? readProductModelFile(product.id, product.model3d.version) : null;
  if (!file) return res.status(404).json({ error: 'Không tìm thấy model 3D.' });
  res.set('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable').type('model/gltf-binary').send(file);
});

const readModelUpload = express.raw({ type: 'model/gltf-binary', limit: MODEL_MAX_BYTES });
const adminOnly = (req, res, next) => { if (requireAdmin(req, res, loadDb())) next(); };

// Async only to stay out of the automatic transaction: the file is stored first, then the product switches to it
app.put('/api/admin/products/:id/model', adminOnly, (req, res, next) => readModelUpload(req, res, (error) => {
  if (error?.type === 'entity.too.large') return res.status(413).json({ error: 'File model 3D quá lớn. Vui lòng chọn file dưới 4 MB.' });
  next(error);
}), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!loadDb().products.some((p) => p.id === id)) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
    const invalid = modelFileError(req.body);
    if (invalid) return res.status(400).json({ error: invalid });
    const bytes = req.body.length;
    const version = crypto.randomUUID();
    saveProductModelFile(id, version, req.body);
    const product = runInTransaction(() => {
      const db = loadDb();
      const found = db.products.find((p) => p.id === id);
      const actor = getAuthUser(req, db);
      if (!found || !keepOnlyProductModelFile(id, version, bytes)) return null;
      found.model3d = { version, bytes, url: `/api/products/${encodeURIComponent(id)}/model/${version}.glb` };
      logAudit(db, actor, 'Tải model 3D', `${found.sku} · ${found.name}`, `Dung lượng: ${(bytes / 1024 / 1024).toFixed(2)} MB`);
      saveDb(db);
      return found;
    });
    if (!product) return res.status(409).json({ error: 'Sản phẩm này vừa được người khác thay đổi. Vui lòng tải lại model.' });
    res.json({ product });
  } catch (error) {
    next(error);
  }
});

app.delete('/api/admin/products/:id/model', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
  if (product.model3d) {
    delete product.model3d;
    keepOnlyProductModelFile(product.id, null);
    logAudit(db, actor, 'Gỡ model 3D', `${product.sku} · ${product.name}`, 'Đã xóa file model đã tải lên');
    saveDb(db);
  }
  res.json({ product });
});

// MY CLOSET (Strictly isolated per user! Guest sees starter sample closet; mutations require FitClub login)
app.get('/api/closet', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  res.json({ closet: udb.closet });
});

app.post('/api/closet', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để lưu quần áo cá nhân vào Tủ đồ đồng bộ.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const body = req.body || {};
  const colorMeta = COLOR_PALETTE[body.color] || COLOR_PALETTE.black;

  const newItem = {
    id: `closet-${Date.now().toString(36)}`,
    name: String(body.name || `${body.subCategory || 'Trang phục'} ${colorMeta.label} (Đồ của tôi)`).slice(0, 100),
    category: body.category || 'top',
    subCategory: body.subCategory || 'Áo thun',
    color: body.color || 'black',
    colorLabel: body.colorLabel || colorMeta.label,
    colorHex: body.colorHex || colorMeta.hex,
    pattern: body.pattern || 'Trơn',
    styles: body.styles?.length ? body.styles : ['minimalist', 'smart-casual'],
    occasions: body.occasions?.length ? body.occasions : ['di-hoc', 'di-choi'],
    image: body.image || '/images/catalog/prod-02-1.jpg',
    source: body.source || 'uploaded',
    confirmedByUser: true,
    addedAt: new Date().toISOString(),
  };

  udb.closet.unshift(newItem);
  saveDb(db);
  res.status(201).json({ item: newItem, closet: udb.closet });
});

app.patch('/api/closet/:id', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để chỉnh sửa Tủ đồ cá nhân.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const idx = udb.closet.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy món đồ' });
  const patch = req.body || {};
  const colorMeta = COLOR_PALETTE[patch.color];
  udb.closet[idx] = {
    ...udb.closet[idx],
    ...(patch.name !== undefined ? { name: String(patch.name).trim().slice(0, 100) } : {}),
    ...(patch.category !== undefined ? { category: patch.category } : {}),
    ...(patch.subCategory !== undefined ? { subCategory: String(patch.subCategory).trim().slice(0, 60) } : {}),
    ...(patch.color !== undefined ? { color: patch.color } : {}),
    ...(Array.isArray(patch.styles) ? { styles: patch.styles.slice(0, 6) } : {}),
    ...(Array.isArray(patch.occasions) ? { occasions: patch.occasions.slice(0, 6) } : {}),
    ...(colorMeta ? { colorLabel: colorMeta.label, colorHex: colorMeta.hex } : {}),
    confirmedByUser: true,
  };
  saveDb(db);
  res.json({ item: udb.closet[idx], closet: udb.closet });
});

app.delete('/api/closet/:id', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để xóa món đồ trong Tủ đồ.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  udb.closet = udb.closet.filter((i) => i.id !== req.params.id);
  saveDb(db);
  res.json({ closet: udb.closet });
});

app.delete('/api/closet', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để xóa toàn bộ dữ liệu Tủ đồ.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  udb.closet = [];
  saveDb(db);
  res.json({ closet: [], message: 'Đã xóa toàn bộ dữ liệu tủ đồ theo yêu cầu quyền riêng tư.' });
});

app.post('/api/closet/restore-sample', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để khôi phục tủ đồ mẫu.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  udb.closet = structuredClone(INITIAL_CLOSET);
  saveDb(db);
  res.json({ closet: udb.closet });
});

function sanitizeProfilePatch(body = {}, validProductIds = null) {
  const out = {};
  if (typeof body.name === 'string' && body.name.trim()) {
    out.name = body.name.trim().slice(0, 60);
  }
  if (Array.isArray(body.styles)) {
    out.styles = body.styles.map((s) => String(s)).slice(0, 10);
  }
  if (Array.isArray(body.favoriteColors)) {
    out.favoriteColors = body.favoriteColors.map((c) => String(c)).slice(0, 12);
  }
  if (Array.isArray(body.occasions)) {
    out.occasions = body.occasions.map((o) => String(o)).slice(0, 10);
  }
  if (typeof body.defaultBudget === 'number' && Number.isFinite(body.defaultBudget)) {
    out.defaultBudget = Math.max(100000, Math.min(20000000, Math.round(body.defaultBudget)));
  }
  if (typeof body.bodyType === 'string' && ['slim', 'balanced', 'athletic', 'curvy', 'plus'].includes(body.bodyType)) {
    out.bodyType = body.bodyType;
  }
  if (typeof body.skinTone === 'string' && ['fair_cool', 'medium_warm', 'olive_neutral', 'tan_warm'].includes(body.skinTone)) {
    out.skinTone = body.skinTone;
  }
  if (body.marketingOptIn !== undefined) {
    out.marketingOptIn = Boolean(body.marketingOptIn);
  }
  if (body.personalColor === null) {
    out.personalColor = null;
  } else if (body.personalColor && typeof body.personalColor === 'object') {
    out.personalColor = {
      season: String(body.personalColor.season || 'autumn').slice(0, 24),
      label: String(body.personalColor.label || '').slice(0, 60),
      recommendedColors: Array.isArray(body.personalColor.recommendedColors)
        ? body.personalColor.recommendedColors.map((c) => String(c)).slice(0, 12)
        : [],
      confirmed: Boolean(body.personalColor.confirmed),
    };
  }
  if (body.measurements === null) {
    out.measurements = null;
  } else if (body.measurements && typeof body.measurements === 'object') {
    const m = body.measurements;
    const h = Number(m.heightCm);
    const w = Number(m.weightKg);
    const fitPref = ['slim', 'regular', 'relaxed'].includes(m.fitPreference) ? m.fitPreference : 'regular';
    out.measurements = {
      heightCm: Number.isFinite(h) ? Math.max(120, Math.min(220, Math.round(h))) : 170,
      weightKg: Number.isFinite(w) ? Math.max(30, Math.min(180, Math.round(w))) : 64,
      ...(Number.isFinite(Number(m.chestCm)) ? { chestCm: Math.max(60, Math.min(160, Math.round(Number(m.chestCm)))) } : {}),
      ...(Number.isFinite(Number(m.waistCm)) ? { waistCm: Math.max(45, Math.min(150, Math.round(Number(m.waistCm)))) } : {}),
      fitPreference: fitPref,
    };
  }
  if (Array.isArray(body.wishlistIds)) {
    out.wishlistIds = [...new Set(body.wishlistIds.map((id) => String(id)).filter((id) => !validProductIds || validProductIds.has(id)))].slice(0, 100);
  }
  if (Array.isArray(body.savedOutfits)) {
    out.savedOutfits = body.savedOutfits.slice(0, 20);
  }
  return out;
}

// PROFILE & CREDITS (Per-User Isolated + Whitelisted!)
app.get('/api/profile', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  res.json({
    profile: udb.profile,
    credits: authUser
      ? udb.credits
      : { ...udb.credits, balance: 0, loyaltyPoints: 0, ledger: [] },
  });
});

app.put('/api/profile', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để lưu Hồ sơ phong cách & số đo cá nhân.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const validIds = new Set((db.products || []).map((p) => p.id));
  const safePatch = sanitizeProfilePatch(req.body || {}, validIds);
  udb.profile = { ...udb.profile, ...safePatch };
  saveDb(db);
  res.json({ profile: udb.profile });
});

app.post('/api/profile/addresses', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để lưu Sổ địa chỉ nhận hàng.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const { label, recipientName, phone, streetLine, isDefault } = req.body || {};
  const chosenWard = findWard(req.body?.wardCode);
  const { province, district, ward } = chosenWard
    ? { province: chosenWard.provinceName, district: '', ward: chosenWard.name }
    : req.body || {};
  if (!streetLine || String(streetLine).trim().length < 3) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ số nhà và tên đường.' });
  }
  const fullAddress = [String(streetLine).trim(), ward, district, province].filter(Boolean).join(', ');
  const list = Array.isArray(udb.profile.savedAddresses) ? udb.profile.savedAddresses : [];
  const makeDefault = Boolean(isDefault) || list.length === 0;
  if (makeDefault) {
    for (const a of list) a.isDefault = false;
  }
  const newAddr = {
    id: `addr-${Date.now().toString(36)}`,
    label: String(label || 'Địa chỉ khác').trim().slice(0, 24),
    recipientName: String(recipientName || udb.profile.name || 'Khách hàng FitMate').trim(),
    phone: String(phone || authUser.phone || '0908662418').trim(),
    province: String(province || 'TP. Hồ Chí Minh'),
    district: String(district ?? 'Quận 1'),
    ward: String(ward || 'Phường Bến Thành'),
    wardCode: chosenWard?.code,
    streetLine: String(streetLine).trim(),
    fullAddress,
    isDefault: makeDefault,
  };
  udb.profile.savedAddresses = [newAddr, ...list];
  saveDb(db);
  res.status(201).json({ profile: udb.profile, address: newAddr });
});

app.patch('/api/profile/addresses/:id/default', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để cập nhật địa chỉ mặc định.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const list = Array.isArray(udb.profile.savedAddresses) ? udb.profile.savedAddresses : [];
  const exists = list.some((a) => a.id === req.params.id);
  if (!exists) return res.status(404).json({ error: 'Không tìm thấy địa chỉ.' });
  for (const a of list) a.isDefault = a.id === req.params.id;
  udb.profile.savedAddresses = list;
  saveDb(db);
  res.json({ profile: udb.profile });
});

app.delete('/api/profile/addresses/:id', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để quản lý Sổ địa chỉ.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const list = (udb.profile.savedAddresses || []).filter((a) => a.id !== req.params.id);
  if (list.length > 0 && !list.some((a) => a.isDefault)) list[0].isDefault = true;
  udb.profile.savedAddresses = list;
  saveDb(db);
  res.json({ profile: udb.profile });
});

// DYNAMIC VOUCHERS (Public Active List + Admin CRUD)
app.get('/api/vouchers', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const activeVouchers = (db.vouchers || []).filter((v) => {
    if (!v.active || !isVoucherUsableBy(v, authUser)) return false;
    if (v.ownerUserId) return true; // isVoucherUsableBy already checked it belongs to this shopper
    return !v.hidden && !v.internal && !v.isPrivate;
  });
  res.json({ vouchers: activeVouchers });
});

app.post('/api/admin/vouchers', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const { code, title, description, type, value, minSubtotal, minItems, memberOnly, badge, active, hidden, maxUses, expiresAt } = req.body || {};
  const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 3) {
    return res.status(400).json({ error: 'Mã giảm giá phải có ít nhất 3 ký tự chữ/số.' });
  }
  db.vouchers = db.vouchers || [];
  if (db.vouchers.some((v) => v.code === cleanCode)) {
    return res.status(409).json({ error: `Mã "${cleanCode}" đã tồn tại.` });
  }
  const cleanType = type === 'fixed' || type === 'freeship' ? type : 'percent';
  const numVal = cleanType === 'freeship' ? 0 : Math.max(1, Number(value) || 10);
  if (cleanType === 'percent' && numVal > 100) return res.status(400).json({ error: 'Mức giảm theo phần trăm tối đa là 100%.' });
  const newVoucher = {
    id: `vc-${Date.now().toString(36)}`,
    code: cleanCode,
    badge: String(badge || (memberOnly ? 'FITCLUB' : 'KHUYẾN MÃI')).trim().toUpperCase(),
    title:
      String(title || '').trim() ||
      (cleanType === 'freeship'
        ? 'Freeship 0đ toàn quốc'
        : cleanType === 'fixed'
        ? `Giảm ${numVal.toLocaleString('vi-VN')}đ`
        : `Giảm ngay ${numVal}%`),
    description:
      String(description || '').trim() ||
      (Number(minSubtotal) > 0
        ? `Áp dụng đơn từ ${Number(minSubtotal).toLocaleString('vi-VN')}đ`
        : 'Áp dụng mọi giá trị đơn hàng'),
    type: cleanType,
    value: numVal,
    minSubtotal: Math.max(0, Number(minSubtotal) || 0),
    minItems: Math.max(1, Number(minItems) || 1),
    memberOnly: Boolean(memberOnly),
    active: active === false ? false : true,
    hidden: Boolean(hidden),
    ...(Number(maxUses) > 0 ? { maxUses: Math.floor(Number(maxUses)) } : {}),
    ...(Date.parse(expiresAt) > Date.now() ? { expiresAt: new Date(expiresAt).toISOString() } : {}),
    createdAt: new Date().toISOString(),
  };
  db.vouchers.unshift(newVoucher);
  saveDb(db);
  res.status(201).json({ voucher: newVoucher, vouchers: db.vouchers });
});

app.patch('/api/admin/vouchers/:id', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const idx = (db.vouchers || []).findIndex((v) => v.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy mã giảm giá.' });
  db.vouchers[idx] = { ...db.vouchers[idx], ...req.body };
  saveDb(db);
  res.json({ voucher: db.vouchers[idx], vouchers: db.vouchers });
});

app.delete('/api/admin/vouchers/:id', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  db.vouchers = (db.vouchers || []).filter((v) => v.id !== req.params.id);
  saveDb(db);
  res.json({ vouchers: db.vouchers });
});

app.delete('/api/profile/measurements', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để quản lý số đo cá nhân.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  udb.profile.measurements = null;
  udb.profile.personalColor = null;
  saveDb(db);
  res.json({ profile: udb.profile, message: 'Đã xóa số đo cơ thể và bảng màu cá nhân.' });
});

app.get('/api/credits', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  res.json({
    credits: authUser ? udb.credits : { ...udb.credits, balance: 0, loyaltyPoints: 0, ledger: [] },
    creditTable: CREDIT_COSTS,
    aiBudget: {
      spentVnd: db.aiBudget.spentVnd,
      monthlyCapVnd: db.aiBudget.monthlyCapVnd,
      pct: Math.min(100, Math.round((db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd) * 100)),
    },
  });
});

// Accounts made before profiles started empty still hold the sample measurements, which say nothing about the shopper's size.
function hasOwnMeasurements(authUser, profile) {
  const mine = profile?.measurements;
  if (!authUser || !mine) return false;
  return JSON.stringify(mine) !== JSON.stringify(INITIAL_PROFILE.measurements);
}

// AI & HYBRID ROUTER (Per-User Scoped — Stage 1 SQL Pre-Filter -> Stage 2 AI Outfit Composer)
app.post('/api/ai/stylist', async (req, res) => {
  const db = loadDbCopy();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  db.telemetry.stylistSessions += 1;
  db.aiBudget.tier2Count += 1;
  const profile = hasOwnMeasurements(authUser, udb.profile) ? udb.profile : { ...udb.profile, measurements: null };
  const result = await runHybridAiStylist(req.body || {}, onSale(db), udb.closet, profile);
  saveDb(db);
  res.json(result);
});

// SAVED OUTFITS ("Sổ Tay Phối Đồ") — Strictly Private Per-User Ownership
app.get('/api/saved-outfits', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  if (!authUser) {
    return res.json({ outfits: [] });
  }
  const all = Array.isArray(db.savedOutfits) ? db.savedOutfits : [];
  const filtered = all.filter((o) => o.userId === authUser.id);
  const hydrated = filtered.map((o) => {
    const items = (o.itemIds || [])
      .map((pid) => db.products.find((p) => p.id === pid))
      .filter(Boolean)
      .map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        price: p.price,
        image: p.image,
        colorLabel: p.colorLabel,
        sizes: (p.discontinued ? [] : p.variants || []).filter((v) => v.stock > 0).map((v) => v.size),
      }));
    return {
      ...o,
      items,
      totalPrice: items.reduce((s, it) => s + it.price, 0),
    };
  });
  res.json({ outfits: hydrated });
});

app.post('/api/saved-outfits', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để lưu bộ phối vào Sổ Tay cá nhân.');
  if (!authUser) return;
  const { title, occasion, itemIds, notes } = req.body || {};
  const validIds = Array.isArray(itemIds)
    ? [...new Set(itemIds.map((id) => String(id)).filter((id) => db.products.some((p) => p.id === id)))]
    : [];
  if (validIds.length === 0) {
    return res.status(400).json({ error: 'Vui lòng chọn ít nhất 1 sản phẩm FITMATE để lưu vào Sổ Tay Phối Đồ.' });
  }
  const entry = {
    id: `outfit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    userId: authUser.id,
    title: String(title || `Bộ phối FITMATE (${validIds.length} món)`).trim().slice(0, 72),
    occasion: String(occasion || 'Đa dụng').trim().slice(0, 32),
    itemIds: validIds.slice(0, 6),
    notes: String(notes || '').trim().slice(0, 200),
    createdAt: new Date().toISOString(),
  };
  db.savedOutfits = [entry, ...(db.savedOutfits || [])].slice(0, 80);
  saveDb(db);
  return res.status(201).json({ outfit: entry, total: db.savedOutfits.filter((o) => o.userId === authUser.id).length });
});

app.delete('/api/saved-outfits/:id', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập để xóa bộ phối.');
  if (!authUser) return;
  const target = (db.savedOutfits || []).find((o) => o.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'Không tìm thấy bộ phối cần xóa.' });
  }
  if (target.userId !== authUser.id && authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Bạn không có quyền xóa bộ phối của tài khoản khác.' });
  }
  db.savedOutfits = (db.savedOutfits || []).filter((o) => o.id !== req.params.id);
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/ai/hybrid-chat', async (req, res) => {
  const db = loadDbCopy();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const safeHistory = Array.isArray(req.body?.history)
    ? req.body.history.slice(-40).map((h) => ({
        role: h?.role === 'assistant' ? 'assistant' : 'user',
        text: String(h?.text || '').slice(0, 500),
        suggestedProductIds: Array.isArray(h?.suggestedProductIds)
          ? h.suggestedProductIds.slice(0, 5).map((id) => String(id))
          : [],
      }))
    : [];

  const out = await runSmartSalesChatbot(req.body?.message || '', udb, {
    imageDataUrl: req.body?.imageDataUrl || null,
    history: safeHistory,
    authUser,
    allOrders: db.orders || [],
  });
  saveDb(db);
  res.json({
    ...out,
    credits: udb.credits,
    aiBudgetPct: Math.min(100, Math.round((db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd) * 100)),
  });
});

app.post('/api/ai/outfit-value/compare', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const { productAId, productBId } = req.body || {};
  const prodA = db.products.find((p) => p.id === productAId) || db.products.find((p) => p.id === 'prod-02');
  const prodB = db.products.find((p) => p.id === productBId) || db.products.find((p) => p.id === 'prod-03');
  const result = compareOutfitValue(prodA, prodB, udb.stylingItems, udb.profile);
  res.json(result);
});

app.post('/api/ai/capsule', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  db.telemetry.capsuleGenerated += 1;
  saveDb(db);
  const result = buildCapsuleWardrobe(req.body || {}, onSale(db), udb.closet, udb.profile);
  res.json(result);
});

app.post('/api/ai/look-finder', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  db.telemetry.lookFinderSearches += 1;
  saveDb(db);
  const result = runLookFinder(req.body || {}, onSale(db), udb.profile);
  res.json(result);
});

app.post('/api/ai/size-advisor', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const { productId, measurements } = req.body || {};
  const product = db.products.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
  const result = adviseSize(product, measurements || udb.profile.measurements || {});
  res.json(result);
});

app.get('/api/ai/gemini-config', (_req, res) => {
  const cfg = getActiveGeminiConfig();
  return res.json({
    hasKey: cfg.hasKey,
    maskedKey: cfg.maskedKey,
    source: cfg.source,
    model: cfg.model,
    models: cfg.models,
  });
});

app.post('/api/ai/gemini-config', async (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  try {
    const { apiKey, model } = req.body || {};
    const saved = saveGeminiConfig({ apiKey, model });
    const probe = await probeGeminiKeyLive(saved.apiKey, saved.model);
    return res.json({
      ok: probe.ok,
      hasKey: saved.hasKey,
      maskedKey: saved.maskedKey,
      source: saved.source,
      model: saved.model,
      models: saved.models,
      probe,
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || 'Không thể lưu cấu hình Gemini.' });
  }
});

app.post('/api/ai/photo-tryon', async (req, res) => {
  const db = loadDbCopy();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const reqQuality = req.body?.quality || 'balanced';
  if (!authUser && reqQuality !== 'instant' && reqQuality !== 'gemini') {
    return res.status(401).json({
      ok: false,
      code: 'AUTH_REQUIRED',
      error:
        'Vui lòng đăng nhập thành viên FitClub để sử dụng chế độ này, hoặc chọn "Gemini Nano Banana" / "Ướm nhanh 2D" để mặc thử ngay.',
    });
  }
  try {
    const reqOrigin = `${req.headers['x-forwarded-proto'] || req.protocol || 'http'}://${
      req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`
    }`;
    const out = await runPhotoVirtualTryOn(req.body || {}, udb, reqOrigin);
    saveDb(db);
    if (!out.ok) {
      return res.status(out.status || 500).json({
        ...out,
        credits: udb.credits,
        aiBudgetPct: Math.min(100, Math.round((db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd) * 100)),
      });
    }
    return res.json({
      ...out,
      credits: udb.credits,
      aiBudgetPct: Math.min(100, Math.round((db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd) * 100)),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Lỗi xử lý ghép đồ AI lên ảnh.' });
  }
});

const browserFunnelEvents = new Set(['view_product', 'add_to_cart', 'begin_checkout', ...AI_EVENTS]);

// Where a cart line came from, and the AI tool behind it
const AI_ITEM_SOURCES = { 'chat-advisor': 'ai_chat', 'ai-stylist': 'ai_stylist', 'virtual-fitting': 'ai_tryon' };

function storefrontAttribution(input) {
  const sessionId = String(input?.sessionId || '');
  const clean = (value) => typeof value === 'string' && /^[a-z][a-z0-9_-]{0,49}$/i.test(value) &&
    !/\d{7}/.test(value) ? value.toLowerCase() : undefined;
  return {
    sessionId: /^[a-f0-9-]{36}$/i.test(sessionId) ? sessionId : undefined,
    utm: {
      source: clean(input?.utm?.source),
      medium: clean(input?.utm?.medium),
      campaign: clean(input?.utm?.campaign),
    },
  };
}

app.post('/api/telemetry', createRateLimiter({ max: 120, keyPrefix: 'telemetry' }), (req, res) => {
  const db = loadDb();
  const { event, productId } = req.body || {};
  if (browserFunnelEvents.has(event)) {
    const attribution = storefrontAttribution(req.body);
    if (!attribution.sessionId || (event === 'view_product' && !db.products.some((product) => product.id === productId))) {
      return res.status(400).json({ error: 'Sự kiện cửa hàng không hợp lệ.' });
    }
    recordStorefrontEvent({
      ...attribution, event, key: attribution.sessionId,
      productId: db.products.some((product) => product.id === productId) ? productId : undefined,
    });
    return res.json({ ok: true });
  }
  if (event === 'stylist_add_to_cart') db.telemetry.stylistAddToCart += 1;
  if (event === 'tryon_ai_photo') db.telemetry.aiPhotoTryOnSessions = (db.telemetry.aiPhotoTryOnSessions || 0) + 1;
  if (event === 'tryon_camera') db.telemetry.tryOnCameraSessions += 1;
  if (productId) {
    const p = db.products.find((x) => x.id === productId);
    if (p) p.tryOnCount = (p.tryOnCount || 0) + 1;
  }
  saveDb(db);
  res.json({ ok: true });
});

// ORDERS — Role-scoped privacy:
// - Admin: sees all store orders & can update operational order status
// - Member: sees ONLY their own orders (matched by userId / email / phone)
// - Guest: sees NO global order list; tracks specific order via /api/orders/lookup?q=<OrderId or Phone>
app.get('/api/orders', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  if (!authUser) {
    return res.json({ orders: [] });
  }
  if (authUser.role === 'admin' || authUser.role === 'staff') {
    const enriched = (db.orders || []).map((o) => ({
      ...o,
      codRisk: computeCodRiskForOrder(o, db.orders),
    }));
    return res.json({ orders: enriched });
  }
  const myOrders = (db.orders || []).filter((o) => canUserAccessOrder(authUser, o));
  return res.json({ orders: myOrders });
});

app.get('/api/orders/lookup', (req, res) => {
  const db = loadDb();
  const orderId = String(req.query.orderId || '').trim().toLowerCase();
  const phone = String(req.query.phone || '').trim();
  if (orderId.length < 6 || normalizePhone(phone).length < 9) {
    return res.status(400).json({
      error: 'Vui lòng nhập cả Mã đơn hàng (VD: FM-261124-001) và Số điện thoại đã dùng khi đặt đơn.',
      code: 'LOOKUP_NEEDS_ID_AND_PHONE',
    });
  }
  const order = (db.orders || []).find((o) => String(o.id || '').toLowerCase() === orderId);
  // Same answer whether the code or the phone is wrong, so the endpoint can't be used to probe either one.
  if (!order || !guestOwnsOrder(order, phone)) return res.json({ orders: [] });
  return res.json({ orders: [order] });
});

// SANDBOX PAYMENT GATEWAY (VNPay / MoMo Interactive Test Card + OTP 123456)
app.post('/api/payments/sandbox/init', (req, res) => {
  if (!checkoutPolicy.sandboxPayments) return res.status(404).json({ error: 'Thanh toán thử nghiệm đang tắt.' });
  const db = loadDb();
  const { provider = 'VNPAY', amount = 0, orderMemo = 'FITMATE ORDER' } = req.body || {};
  const cleanProvider = String(provider).toUpperCase() === 'MOMO' ? 'MOMO' : 'VNPAY';
  const sessionId = `SBX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const expiresAt = Date.now() + 5 * 60 * 1000;
  db.sandboxPayments = db.sandboxPayments || {};
  db.sandboxPayments[sessionId] = {
    sessionId,
    provider: cleanProvider,
    amount: Math.max(0, Math.round(Number(amount) || 0)),
    orderMemo: String(orderMemo).slice(0, 64),
    status: 'pending',
    expiresAt,
  };
  saveDb(db);
  return res.status(201).json({
    sessionId,
    provider: cleanProvider,
    amount: db.sandboxPayments[sessionId].amount,
    orderMemo: db.sandboxPayments[sessionId].orderMemo,
    expiresAt,
    receiver: cleanProvider === 'MOMO' ? demoWalletQr : null,
    testCredentials: {
      bank: cleanProvider === 'MOMO' ? 'Ví MoMo Test Sandbox' : 'NCB Sandbox Bank',
      cardNo: cleanProvider === 'MOMO' ? '0908662418' : '9704198526191432198',
      holder: 'NGUYEN VAN A',
      otp: '123456',
    },
  });
});

app.post('/api/payments/sandbox/verify', (req, res) => {
  if (!checkoutPolicy.sandboxPayments) return res.status(404).json({ error: 'Thanh toán thử nghiệm đang tắt.' });
  const db = loadDb();
  const { sessionId, otp, cardNo } = req.body || {};
  const sess = db.sandboxPayments && sessionId ? db.sandboxPayments[sessionId] : null;
  if (!sess) {
    return res.status(404).json({ error: 'Phiên thanh toán Sandbox không tồn tại hoặc đã hết hạn.' });
  }
  if (sess.status === 'paid') return res.status(409).json({ error: 'Phiên đã được xác nhận.' });
  if (Date.now() > Number(sess.expiresAt)) {
    return res.status(400).json({ error: 'Phiên giao dịch Sandbox đã hết hạn (5 phút). Vui lòng tạo lại mã mới.' });
  }
  if (cardNo && String(cardNo).replace(/\s+/g, '').length < 8) {
    return res.status(400).json({ error: 'Số thẻ / SĐT ví test không hợp lệ.' });
  }
  if (String(otp || '').trim() !== '123456') {
    return res.status(400).json({
      code: 'SANDBOX_OTP_FAILED',
      error: 'Mã OTP Sandbox không chính xác (Dùng 123456 để xác nhận thanh toán, hoặc 000000 để test giao dịch lỗi).',
    });
  }
  const transactionRef = (sess.provider === 'MOMO' ? 'MOMO-' : 'VNP-') + crypto.randomUUID();
  sess.status = 'paid';
  sess.transactionRef = transactionRef;
  sess.paidAt = new Date().toISOString();
  saveDb(db);
  return res.json({
    ok: true,
    sessionId: sess.sessionId,
    provider: sess.provider,
    transactionRef,
    paidAt: sess.paidAt,
  });
});

function localColorOptions(product) {
  return ownColorOptions(product);
}

function resolveProductColorOption(product, item) {
  const options = localColorOptions(product);
  if (item.colorSlug && item.colorSlug !== 'mac-dinh') return options.find((option) => option.slug === item.colorSlug);
  if (item.color) return options.find((option) => option.label.toLowerCase() === String(item.color).toLowerCase());
  return options[0];
}

function checkoutError(message) {
  return Object.assign(new Error(message), { checkout: true });
}

const ORDER_STATUSES = ['confirmed', 'packing', 'shipping', 'delivered', 'returned', 'cancelled'];
const ORDER_STATUS_LABELS = {
  confirmed: 'Đã xác nhận',
  packing: 'Đang đóng gói',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao hoàn tất',
  returned: 'Hoàn hàng',
  cancelled: 'Đã hủy đơn',
};
const ORDER_STATUS_NEWS = {
  confirmed: 'FitMate đã xác nhận đơn hàng của bạn.',
  packing: 'Kho đang chuẩn bị và đóng gói đơn hàng của bạn.',
  shipping: 'Đơn hàng đã được giao cho đơn vị vận chuyển và đang trên đường tới bạn.',
  delivered: 'Đơn hàng đã được giao. Bạn có thể đăng ký đổi size trong 15 ngày kể từ ngày đặt.',
  returned: 'FitMate đã ghi nhận đơn hàng được hoàn trả.',
  cancelled: 'Đơn hàng của bạn đã được hủy.',
};
const refundNews = (amount) => (amount ? ` FitMate sẽ hoàn ${formatDong(amount)} cho bạn.` : '');
const PAYMENT_STATUSES = ['pending', 'paid', 'refunded', 'failed'];
const REFERRAL_REWARD_POINTS = 500;

// A voucher can be used when it is not expired, still has uses left, and (for personal codes) belongs to the shopper.
function isVoucherUsableBy(voucher, authUser) {
  if (voucher.ownerUserId && voucher.ownerUserId !== authUser?.id) return false;
  if (voucher.expiresAt && Date.parse(voucher.expiresAt) <= Date.now()) return false;
  if (Number(voucher.maxUses) > 0 && (Number(voucher.usedCount) || 0) >= Number(voucher.maxUses)) return false;
  return true;
}

// The buyer is this member: same account, or the member's own phone or email on the order.
function isOwnPurchase(member, authUser, customer) {
  const phone = normalizePhone(customer?.phone);
  const email = String(customer?.email || '').trim().toLowerCase();
  return authUser?.id === member.id || (phone.length >= 9 && phone === normalizePhone(member.phone)) ||
    Boolean(email && email === String(member.email || '').trim().toLowerCase());
}

function hasPreviousOrder(db, authUser, customer) {
  const phone = normalizePhone(customer?.phone);
  return (db.orders || []).some((o) => o.status !== 'cancelled' && (
    (authUser && o.userId === authUser.id) ||
    (phone.length >= 9 && normalizePhone(o.customer?.phone) === phone)));
}

// Referral codes are for a friend's first order only: never the referrer themself, and not again after a first order.
function referralBlockReason(db, referrer, authUser, customer) {
  if (isOwnPurchase(referrer, authUser, customer)) {
    return 'Không thể dùng mã giới thiệu của chính bạn. Hãy gửi mã này cho bạn bè nhé!';
  }
  if (hasPreviousOrder(db, authUser, customer)) return 'Mã giới thiệu chỉ áp dụng cho đơn hàng đầu tiên.';
  return null;
}

function addPointsHistory(state, delta, reason) {
  state.pointsHistory ||= [];
  state.pointsHistory.unshift({
    id: 'ph-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), delta, reason,
    createdAt: new Date().toISOString(),
  });
}

// Runs once when an order reaches 'delivered': loyalty points for the buyer + the pending referral reward.
function grantDeliveredRewards(db, order) {
  if (order.pointsAwarded === undefined && order.userId) {
    const earnedPts = Math.round((order.total || 0) / 10000);
    const ownerState = getUserState(db, order.userId);
    ownerState.credits.loyaltyPoints = (Number(ownerState.credits.loyaltyPoints) || 0) + earnedPts;
    addPointsHistory(ownerState, earnedPts, `Tích điểm đơn hoàn tất ${order.id}`);
    order.pointsAwarded = earnedPts;
  }
  if (order.referral?.status === 'pending') {
    const referrer = (db.users || []).find((u) => u.id === order.referral.referrerId);
    if (referrer) {
      const refState = getUserState(db, referrer);
      refState.credits.loyaltyPoints = (Number(refState.credits.loyaltyPoints) || 0) + order.referral.points;
      addPointsHistory(refState, order.referral.points, `Thưởng giới thiệu bạn bè (${order.promoCode || 'REF'})`);
      notifyMember(db, {
        userId: referrer.id, type: 'points', button: 'Xem điểm của bạn', title: `+${order.referral.points} FitPoint thưởng giới thiệu bạn bè!`,
        body: `Đơn hàng của bạn bè dùng mã ${order.promoCode || ''} đã giao thành công.`, link: '/account',
      });
    }
    order.referral.status = 'awarded';
  }
}

// One line of an order came back. The last line to come back closes the whole order.
function applyLineReturn(db, order, index) {
  const { refund, points, whole } = returnLine(order, index);
  if (whole) {
    releaseOrderBenefits(db, order);
  } else if (points && order.userId) {
    const st = getUserState(db, order.userId);
    st.credits.loyaltyPoints = Math.max(0, (Number(st.credits.loyaltyPoints) || 0) - points);
    addPointsHistory(st, -points, `Thu hồi điểm do trả một món trong đơn ${order.id}`);
  }
  return refund;
}

const formatDong = (amount) => `${Number(amount).toLocaleString('vi-VN')}đ`;

// Runs once when an order is cancelled or returned: give back points spent, free the voucher use,
// and take back points earned from this order (and the referral reward).
function releaseOrderBenefits(db, order) {
  if (order.benefitsReleased) return;
  order.benefitsReleased = true;
  if (order.userId && Number(order.pointsUsed) > 0) {
    const st = getUserState(db, order.userId);
    st.credits.loyaltyPoints = (Number(st.credits.loyaltyPoints) || 0) + Number(order.pointsUsed);
    addPointsHistory(st, Number(order.pointsUsed), `Hoàn điểm đã dùng cho đơn ${order.id}`);
  }
  if (order.userId && Number(order.pointsAwarded) > 0) {
    const st = getUserState(db, order.userId);
    st.credits.loyaltyPoints = Math.max(0, (Number(st.credits.loyaltyPoints) || 0) - Number(order.pointsAwarded));
    addPointsHistory(st, -Number(order.pointsAwarded), `Thu hồi điểm tích lũy do đơn ${order.id} hoàn trả`);
  }
  if (order.voucherId) {
    const v = (db.vouchers || []).find((entry) => entry.id === order.voucherId);
    if (v && Number(v.usedCount) > 0) v.usedCount = Number(v.usedCount) - 1;
  }
  if (order.referral?.status === 'pending') order.referral.status = 'void';
  else if (order.referral?.status === 'awarded') {
    const st = getUserState(db, order.referral.referrerId);
    st.credits.loyaltyPoints = Math.max(0, (Number(st.credits.loyaltyPoints) || 0) - order.referral.points);
    addPointsHistory(st, -order.referral.points, `Thu hồi thưởng giới thiệu do đơn ${order.id} hoàn trả`);
    order.referral.status = 'revoked';
  }
}

// The partner whose link brought this order: a recorded click, still in time, that is not the partner buying for
// themself. An order that already pays a friend referral does not pay a commission as well.
function affiliateForOrder(db, authUser, customer, clickId, { referrer, summary, verifiedItems }) {
  const click = clickId && !referrer ? findAffiliateClick(clickId) : null;
  if (!click || Date.now() - Date.parse(click.createdAt) > CLICK_DAYS * 24 * 60 * 60 * 1000) return undefined;
  const found = activePartner(db, click.code);
  if (!found || isOwnPurchase(found.user, authUser, customer)) return undefined;
  const affiliate = orderCommission(db, found.partner, click, verifiedItems, summary);
  return affiliate.commission > 0 ? { ...affiliate, newBuyer: !hasPreviousOrder(db, authUser, customer) } : undefined;
}

function calculateCheckout(db, authUser, payload) {
  const { items, promoCode, deliveryMethod = 'shipping', shippingSpeed = 'standard', usePoints, giftWrap } = payload;
  const delivery = payload.delivery ? resolveDelivery(payload.delivery) : null;
  if (payload.delivery && !delivery) throw checkoutError('Phường/xã giao hàng không hợp lệ. Vui lòng chọn lại.');
  const udb = getScopedDbForUser(db, authUser);
  if (!Array.isArray(items) || !items.length || items.length > 100) {
    throw checkoutError('Giỏ hàng cần có từ 1 đến 100 dòng sản phẩm.');
  }
  if (deliveryMethod !== 'shipping' || shippingSpeed !== 'standard') {
    throw checkoutError('Phương thức nhận hàng này hiện không khả dụng.');
  }

  // Aggregate quantities across duplicate productId+color+size lines before stock validation
  const requestedByKey = new Map();
  for (const item of items) {
    if (!item || typeof item.productId !== 'string' || typeof item.size !== 'string' ||
        !Number.isSafeInteger(Number(item.quantity ?? 1)) || Number(item.quantity ?? 1) < 1) {
      throw checkoutError('Sản phẩm, kích cỡ hoặc số lượng không hợp lệ.');
    }
    const prod = db.products.find((p) => p.id === item.productId);
    const opt = prod ? resolveProductColorOption(prod, item) : null;
    const colorToken = opt?.slug || 'default';
    const key = `${item.productId}::${colorToken}::${item.size}`;
    requestedByKey.set(key, (requestedByKey.get(key) || 0) + Math.max(1, Number(item.quantity) || 1));
  }

  const lines = new Map();
  for (const item of items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) throw checkoutError('Sản phẩm trong giỏ không tồn tại.');
    if (product.discontinued) throw checkoutError(product.name + ' đã ngừng bán. Vui lòng bỏ món này khỏi giỏ hàng.');
    const colorOpt = resolveProductColorOption(product, item);
    if (!colorOpt && (localColorOptions(product).length || item.colorSlug && item.colorSlug !== 'mac-dinh' && item.colorSlug !== product.color)) {
      throw checkoutError('Màu sản phẩm trong giỏ không còn khả dụng. Vui lòng chọn lại.');
    }
    const variantPool = colorOpt?.variants?.length ? colorOpt.variants : product.variants;
    const variant = variantPool.find((v) => v.size === item.size);
    const qty = Math.max(1, Number(item.quantity) || 1);
    const colorToken = colorOpt?.slug || 'default';
    const totalReqForVariant = requestedByKey.get(`${item.productId}::${colorToken}::${item.size}`) || qty;
    const chosenColorLabel = colorOpt?.label || variant?.color || product.colorLabel;
    if (!variant || variant.stock < totalReqForVariant) {
      throw checkoutError(product.name + ' (' + chosenColorLabel + ', size ' + item.size + ') hiện chỉ còn ' + (variant?.stock || 0) + ' sản phẩm.');
    }
    const key = [item.productId, colorToken, item.size].join('::');
    lines.set(key, {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      size: variant.size,
      color: chosenColorLabel,
      colorSlug: colorOpt?.slug || undefined,
      price: flashSalePrice(db, product) ?? product.price,
      costPrice: product.costPrice,
      quantity: totalReqForVariant,
      image: colorOpt?.image || item.image || product.image,
      category: product.category,
      subCategory: product.subCategory,
      colorKey: colorOpt?.colorKey || product.color,
      colorHex: colorOpt?.hex || item.colorHex || product.colorHex,
      styles: product.styles,
      occasions: product.occasions,
      // Which AI tool put this line in the cart, for the report on what the AI sells
      ...(AI_ITEM_SOURCES[item.source] ? { source: item.source } : {}),
    });
  }

  const verifiedItems = Array.from(lines.values());
  const code = String(promoCode || '').trim().toUpperCase();
  const subtotal = verifiedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const activeVouchers = (db.vouchers || []).filter((voucher) => voucher.active && isVoucherUsableBy(voucher, authUser));
  const matchedVoucher = activeVouchers.find((voucher) => voucher.code === code);
  const referralOwner = !matchedVoucher && code.startsWith('REF-')
    ? (db.users || []).find((user) => user.referralCode === code)
    : null;
  const referralBlock = referralOwner ? referralBlockReason(db, referralOwner, authUser, payload.customer) : null;
  const referrer = referralOwner && !referralBlock ? referralOwner : null;
  const meetsMinimum = (voucher) =>
    subtotal >= (voucher.minSubtotal || 0) && verifiedItems.length >= (voucher.minItems || 1);
  // Suggest only codes this shopper may use: public ones, plus private ones they own (never other people's codes)
  const eligibleVouchers = activeVouchers.filter((voucher) =>
    meetsMinimum(voucher) && (!voucher.memberOnly || authUser) &&
    (voucher.ownerUserId ? true : !(voucher.hidden || voucher.internal || voucher.isPrivate)));

  let voucherError = null;
  if (code && !matchedVoucher && !referralOwner) voucherError = 'Mã giảm giá không hợp lệ hoặc đã hết hạn.';
  if (referralBlock) voucherError = referralBlock;
  if (matchedVoucher?.memberOnly && !authUser) voucherError = 'Mã này dành cho thành viên FitClub.';
  else if (matchedVoucher && !meetsMinimum(matchedVoucher)) {
    voucherError = 'Cần ít nhất ' + (matchedVoucher.minItems || 1) + ' dòng sản phẩm và tổng tiền hàng từ ' +
      (matchedVoucher.minSubtotal || 0).toLocaleString('vi-VN') + 'đ để dùng mã này.';
  }
  const voucher = !voucherError ? matchedVoucher : null;
  const comboDiscount = verifiedItems.length >= 2 ? Math.round(subtotal * 0.05) : 0;
  const voucherDiscount = (entry) => entry.type === 'fixed' ? Number(entry.value)
    : entry.type === 'percent' ? Math.round(subtotal * entry.value / 100) : 0;
  let discount = 0;
  if (voucher) discount = voucherDiscount(voucher);
  else if (referrer) discount = 50000;
  else discount = comboDiscount;

  const availablePoints = authUser ? Math.max(0, Number(udb.credits?.loyaltyPoints) || 0) : 0;
  const maxRedeemablePoints = Math.min(availablePoints, Math.floor(subtotal * 0.2 / 100));
  const pointsUsed = Math.min(maxRedeemablePoints, Math.max(0, Math.floor(Number(usePoints) || 0)));
  const pointsDiscount = pointsUsed * 100;
  const freeShippingReason = checkoutPolicy.freeInnerCityHcm && delivery?.ward.innerCity ? 'inner_city'
    : subtotal >= checkoutPolicy.freeShippingThreshold ? 'threshold'
    : voucher?.type === 'freeship' ? 'voucher' : null;
  const shippingFee = freeShippingReason ? 0 : checkoutPolicy.standardShippingFee;
  const giftFee = giftWrap && availablePoints < 250 ? 25000 : 0;
  const total = Math.max(0, subtotal - discount - pointsDiscount + shippingFee + giftFee);
  // What each code takes off compared with using no code. A code replaces the combo discount, so it can come out lower.
  const paysShipping = !freeShippingReason || freeShippingReason === 'voucher';
  const rankedVouchers = eligibleVouchers.map((entry) => ({
    ...entry,
    saving: Math.min(voucherDiscount(entry), subtotal) - comboDiscount +
      (entry.type === 'freeship' && paysShipping ? checkoutPolicy.standardShippingFee : 0),
  })).sort((a, b) => b.saving - a.saving);
  return {
    verifiedItems, code, referrer, voucherError, voucher, delivery,
    summary: { subtotal, discount, maxRedeemablePoints, pointsUsed, pointsDiscount, shippingFee, freeShippingReason, giftFee, total, eligibleVouchers: rankedVouchers },
  };
}

app.post('/api/orders/quote', (req, res, next) => {
  const db = loadDb();
  try {
    const { summary, voucherError } = calculateCheckout(db, getAuthUser(req, db), req.body || {});
    res.json({ ...summary, voucherError });
  } catch (error) {
    if (!error.checkout) return next(error);
    res.status(400).json({ error: error.message });
  }
});

// Map pin for the checkout. The map is a convenience: every failure returns "not found" and the order still works.
app.get('/api/geo/search', async (req, res) => {
  const ward = findWard(req.query.wardCode);
  const street = String(req.query.street || '').trim().slice(0, 200);
  if (!ward || street.length < 3) return res.status(400).json({ error: 'Vui lòng nhập tên đường và chọn phường/xã.' });
  try {
    res.json({ place: await searchStreet(street, ward) });
  } catch (error) {
    console.warn('Address search failed:', error.message);
    res.json({ place: null, unavailable: true });
  }
});

app.get('/api/geo/reverse', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!(lat > 8 && lat < 24 && lng > 102 && lng < 115)) return res.status(400).json({ error: 'Vị trí nằm ngoài Việt Nam.' });
  try {
    res.json({ street: await streetAt(lat, lng) });
  } catch (error) {
    console.warn('Reverse address lookup failed:', error.message);
    res.json({ street: '', unavailable: true });
  }
});

function orderError(status, message, code) {
  return Object.assign(new Error(message), { status, code, checkout: true });
}

// What makes two requests the same purchase. Prices, points and payment references can change between a request and
// its repeat, so they are left out.
function purchaseFingerprint(authUser, body) {
  const { customer, delivery, items, paymentMethod, promoCode, giftWrap, giftMessage, vatInvoice } = body;
  return crypto.createHash('sha256').update(JSON.stringify([
    authUser?.id || null, customer, delivery, paymentMethod, promoCode, giftWrap, giftMessage, vatInvoice,
    Array.isArray(items) ? items.map((it) => [it?.productId, it?.size, it?.quantity, it?.colorSlug, it?.color]) : items,
  ])).digest('hex');
}

/** Creates the order, or finds the one an earlier request with the same key created. Runs inside a transaction. */
function placeOrder(req) {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const {
    customer, paymentMethod = 'COD', transactionRef, source,
    giftWrap = false, giftMessage = '', vatInvoice = null,
  } = req.body || {};
  const key = req.get('Idempotency-Key');
  if (key !== undefined && !/^[\w-]{16,100}$/.test(key)) throw orderError(400, 'Mã chống trùng đơn không hợp lệ.');
  const fingerprint = key && purchaseFingerprint(authUser, req.body || {});
  const earlier = key && findIdempotentOrder(key);
  if (earlier) {
    const order = db.orders.find((entry) => entry.id === earlier.orderId);
    if (earlier.requestHash !== fingerprint || !order) {
      throw orderError(409, 'Mã chống trùng đơn đã dùng cho một đơn khác. Vui lòng tải lại trang và đặt lại.', 'IDEMPOTENCY_KEY_REUSED');
    }
    return { order, credits: udb.credits, repeated: true };
  }
  const cleanCustomer = {
    name: String(customer?.name || '').trim(),
    phone: String(customer?.phone || '').trim(),
    email: String(customer?.email || '').trim(),
    address: String(customer?.address || '').trim(),
  };
  // With a chosen ward the server writes the address itself, so the fee always matches where the parcel goes
  const delivery = req.body?.delivery ? resolveDelivery(req.body.delivery) : null;
  if (req.body?.delivery && (!delivery || delivery.street.length < 3)) {
    throw orderError(400, 'Vui lòng nhập số nhà, tên đường và chọn phường/xã giao hàng.');
  }
  if (delivery) cleanCustomer.address = delivery.address;
  if (cleanCustomer.name.length < 2 || !/^\+?\d{9,12}$/.test(cleanCustomer.phone.replace(/\s/g, '')) ||
      cleanCustomer.address.length < 8 ||
      (cleanCustomer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanCustomer.email))) {
    throw orderError(400, 'Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ nhận hàng và email (nếu có).');
  }

  const pricing = calculateCheckout(db, authUser, req.body);
  const { verifiedItems, code, voucherError, referrer, voucher: usedVoucher, summary } = pricing;
  const { subtotal, discount, pointsUsed, pointsDiscount, shippingFee, freeShippingReason, giftFee, total } = summary;
  if (voucherError) throw orderError(400, voucherError);
  if (req.body.expectedTotal !== undefined && req.body.expectedTotal !== total) {
    throw orderError(409, 'Tổng tiền đã thay đổi. Vui lòng tải lại giỏ hàng và kiểm tra giá mới.');
  }

  const provider = { SANDBOX_VNPAY: 'VNPAY', SANDBOX_MOMO: 'MOMO' }[paymentMethod];
  const sandboxSession = checkoutPolicy.sandboxPayments && provider && transactionRef &&
    Object.values(db.sandboxPayments || {}).find((session) =>
      session.provider === provider && session.status === 'paid' && session.transactionRef === transactionRef &&
      !session.orderId && session.expiresAt > Date.now() && session.amount === total);
  const byBankTransfer = paymentMethod === 'VIETQR' && Boolean(bankTransfer);
  if (paymentMethod !== 'COD' && !byBankTransfer && !sandboxSession) {
    throw orderError(400, 'Phương thức thanh toán hoặc giao dịch thử nghiệm không hợp lệ.');
  }
  if (byBankTransfer && total <= 0) {
    throw orderError(400, 'Đơn 0đ không cần chuyển khoản. Vui lòng chọn thanh toán khi nhận hàng.');
  }
  for (const item of verifiedItems) {
    adjustOrderItemStockInDb(db, item, -1);
    const product = db.products.find((candidate) => candidate.id === item.productId);
    product.soldCount = (product.soldCount || 0) + item.quantity;
  }
  if (pointsUsed > 0) udb.credits.loyaltyPoints -= pointsUsed;
  if (pointsUsed > 0) addPointsHistory(udb, -pointsUsed, 'Dùng điểm thanh toán đơn hàng');
  if (usedVoucher) usedVoucher.usedCount = (Number(usedVoucher.usedCount) || 0) + 1;
  // Referral reward is granted only after the friend's order is delivered (see grantDeliveredRewards)

  const now = new Date();
  const orderDay = `FM-${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-`;
  // Counting orders alone can repeat a code once orders have been removed
  const lastToday = Math.max(0, ...db.orders.filter((entry) => entry.id.startsWith(orderDay)).map((entry) => Number(entry.id.slice(orderDay.length)) || 0));
  const orderId = orderDay + String(Math.max(db.orders.length, lastToday) + 1).padStart(3, '0');

  const cleanVat =
    vatInvoice && vatInvoice.companyName && vatInvoice.taxId
      ? {
          companyName: String(vatInvoice.companyName).trim().slice(0, 120),
          taxId: String(vatInvoice.taxId).trim().slice(0, 30),
          email: String(vatInvoice.email || customer?.email || '').trim().slice(0, 80),
        }
      : null;

  const attribution = storefrontAttribution(req.body.attribution);
  const affiliate = affiliateForOrder(db, authUser, cleanCustomer, req.body.affiliateClickId, pricing);
  const order = {
    id: orderId,
    storefrontAttribution: attribution,
    userId: authUser ? authUser.id : null,
    createdAt: now.toISOString(),
    deliveryMethod: 'shipping',
    shippingSpeed: 'standard',
    pickupStore: null,
    customer: cleanCustomer,
    delivery: delivery ? {
      provinceCode: delivery.ward.provinceCode,
      wardCode: delivery.ward.code,
      location: delivery.location,
    } : null,
    items: verifiedItems,
    subtotal,
    discount,
    promoCode: code || undefined,
    voucherId: usedVoucher?.id,
    referral: referrer ? { referrerId: referrer.id, points: REFERRAL_REWARD_POINTS, status: 'pending' } : undefined,
    affiliate,
    pointsUsed,
    pointsDiscount,
    giftWrap: Boolean(giftWrap),
    giftFee,
    giftMessage: giftWrap ? String(giftMessage || '').trim().slice(0, 200) : '',
    vatInvoice: cleanVat,
    shippingFee,
    freeShippingReason,
    total,
    paymentMethod,
    transactionRef: sandboxSession ? transactionRef : null,
    paymentStatus: sandboxSession ? 'paid' : 'pending',
    status: 'confirmed',
    source: source || 'storefront',
    addedToCloset: false,
    fitFeedback: null,
  };

  if (sandboxSession) sandboxSession.orderId = order.id;
  db.orders.unshift(order);
  if (affiliate) {
    notifyPartner(db, affiliateProgram(db).partners.find((partner) => partner.id === affiliate.partnerId), {
      title: `Có đơn mới qua link của bạn: +${affiliate.commission.toLocaleString('vi-VN')}đ`,
      body: 'Hoa hồng đang tạm tính, bạn nhận được sau khi đơn giao xong và hết hạn đổi trả.',
    });
  }
  saveDb(db, { ...attribution, event: 'order_created', key: order.id });
  if (key) rememberIdempotentOrder(key, fingerprint, order.id);
  return { order, credits: udb.credits, repeated: false };
}

app.post('/api/orders', async (req, res, next) => {
  let placed;
  outgoingEmails = [];
  try {
    placed = runInTransaction(() => placeOrder(req));
  } catch (error) {
    if (!error.checkout) return next(error);
    return res.status(error.status || 400).json({ error: error.message, ...(error.code ? { code: error.code } : {}) });
  }
  const { order, credits, repeated } = placed;
  if (repeated) return res.json({ order, credits, repeated });

  // Placing an order can also bring a partner news of a commission
  const to = buyerEmail(loadDb(), order);
  sendInBackground([...(to ? [{ ...orderConfirmationEmail(order), to }] : []), ...outgoingEmails]);
  res.status(201).json({ order, credits });
});

function adjustOrderItemStockInDb(db, it, deltaSign, reason = 'Đơn hàng', actor = 'system') {
  const prod = db.products.find((p) => p.id === it.productId);
  if (!prod) return;
  const qty = Math.max(1, Number(it.quantity) || 1);
  let stockAfter = 0;
  const localOpts = (prod.colorOptions || []).filter(
    (o) => !o.linkedProductId || o.linkedProductId === prod.id
  );
  const matchedOptIdx = localOpts.findIndex(
    (o) => (it.colorSlug && o.slug === it.colorSlug) || o.label === it.color
  );
  if (matchedOptIdx >= 0 && localOpts[matchedOptIdx].variants) {
    const optVar = localOpts[matchedOptIdx].variants.find((x) => x.size === it.size);
    if (optVar) {
      optVar.stock = Math.max(0, optVar.stock + deltaSign * qty);
      stockAfter = optVar.stock;
    }
    if (matchedOptIdx === 0) {
      const baseVar = prod.variants?.find((x) => x.size === it.size);
      if (baseVar) {
        baseVar.stock = Math.max(0, baseVar.stock + deltaSign * qty);
        stockAfter = baseVar.stock;
      }
    }
  } else {
    const baseVar = prod.variants?.find((x) => x.size === it.size);
    if (baseVar) {
      baseVar.stock = Math.max(0, baseVar.stock + deltaSign * qty);
      stockAfter = baseVar.stock;
    }
  }
  appendInventoryLedger({
    productId: prod.id,
    productName: prod.name,
    size: it.size || 'M',
    delta: deltaSign * qty,
    stockAfter,
    reason,
    actor,
  });
  if (deltaSign > 0 && prod.badge === 'Hết hàng' && getTotalStock(prod) > 0) prod.badge = 'Mới nhập kho';
  if (deltaSign < 0 && getTotalStock(prod) === 0) prod.badge = 'Hết hàng';
}

app.patch('/api/orders/:id', (req, res) => {
  const db = loadDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });

  const body = req.body || {};
  const isUpdatingOperationalStatus =
    (body.status !== undefined && body.status !== db.orders[idx].status) ||
    body.paymentStatus !== undefined || body.refundDone === true;

  let actor = null;
  if (isUpdatingOperationalStatus) {
    actor = requireStaffOrAdmin(req, res, db);
    if (!actor) return;
    if (body.status !== undefined && !ORDER_STATUSES.includes(body.status)) {
      return res.status(400).json({ error: 'Trạng thái đơn hàng không hợp lệ.' });
    }
    if (body.paymentStatus !== undefined && !PAYMENT_STATUSES.includes(body.paymentStatus)) {
      return res.status(400).json({ error: 'Trạng thái thanh toán không hợp lệ.' });
    }
    const current = db.orders[idx].status;
    if (current === 'delivered' && body.status !== undefined && !['delivered', 'returned'].includes(body.status)) {
      return res.status(409).json({ error: 'Đơn đã giao xong chỉ có thể chuyển sang hoàn hàng.' });
    }
    if ((current === 'cancelled' || current === 'returned') && body.status !== undefined && body.status !== current) {
      return res.status(409).json({ error: 'Đơn đã hủy hoặc đã hoàn trả không thể mở lại. Vui lòng tạo đơn mới.' });
    }
    if (body.status === 'cancelled' && isExchangeShipment(db.orders[idx])) {
      return res.status(409).json({ error: 'Đơn này đã giao và đang gửi size đổi nên không hủy được. Nếu khách không nhận size mới, hãy giao cho hãng rồi chọn “Giao không thành công”.' });
    }
    if (body.refundDone === true && !(db.orders[idx].refundDue > 0)) {
      return res.status(409).json({ error: 'Đơn này không còn khoản nào cần hoàn.' });
    }
  } else {
    const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập tài khoản để gửi phản hồi đơn hàng.');
    if (!authUser) return;
    if (!canUserAccessOrder(authUser, db.orders[idx])) {
      return res.status(403).json({ error: 'Bạn không có quyền cập nhật đơn hàng của người khác.' });
    }
  }

  const prevStatus = db.orders[idx].status;
  const prevPayment = db.orders[idx].paymentStatus;
  if (body.refundDone === true) {
    const order = db.orders[idx];
    const amount = order.refundDue;
    order.refundedAmount = (Number(order.refundedAmount) || 0) + amount;
    order.refundDue = 0;
    if (order.status === 'returned' || order.status === 'cancelled') order.paymentStatus = 'refunded';
    logAudit(db, actor, 'Hoàn tiền cho khách', order.id, `Đã chuyển lại ${formatDong(amount)}`);
    notifyBuyer(db, order, {
      type: 'order', title: `Đơn ${order.id}: đã hoàn ${formatDong(amount)}`,
      body: 'FitMate đã chuyển lại tiền cho bạn. Ngân hàng có thể cần thêm thời gian để báo có.', link: '/orders',
    });
    saveDb(db);
    return res.json({ order });
  }
  // The buyer already gave the old size back and did not take the new one: only that line comes back to the shop
  const refusedLine = body.status === 'returned' ? exchangeLineIndex(db.orders[idx]) : -1;
  if (refusedLine >= 0) {
    const order = db.orders[idx];
    const line = order.items[refusedLine];
    adjustOrderItemStockInDb(db, line, 1);
    const refund = applyLineReturn(db, order, refusedLine);
    logAudit(db, actor, 'Cập nhật đơn hàng', order.id, `Khách không nhận size đổi: ${line.name}, size ${line.size} về kho`);
    notifyBuyer(db, order, {
      type: 'order', title: `Đơn ${order.id}: không giao được size đổi`,
      body: `${line.name} đã về lại kho.${refund ? ` FitMate sẽ hoàn ${formatDong(refund)} cho bạn.` : ''}`, link: '/orders',
    });
    saveDb(db);
    return res.json({ order });
  }
  db.orders[idx] = {
    ...db.orders[idx],
    ...(isUpdatingOperationalStatus ? {
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.paymentStatus !== undefined ? { paymentStatus: body.paymentStatus } : {}),
    } : { fitFeedback: body.fitFeedback }),
  };
  const nextStatus = db.orders[idx].status;
  const newlyClosed = prevStatus !== nextStatus && ['returned', 'cancelled'].includes(nextStatus);
  const refund = newlyClosed ? oweFullRefund(db.orders[idx]) : 0;
  // The carrier collects cash on delivery, so a delivered COD order is a paid one
  if (prevStatus !== 'delivered' && nextStatus === 'delivered' && isCashOnDelivery(db.orders[idx].paymentMethod) &&
      prevPayment === 'pending') {
    db.orders[idx].paymentStatus = 'paid';
  }

  if (isUpdatingOperationalStatus && actor) {
    const stLabels = ORDER_STATUS_LABELS;
    const nextPayment = db.orders[idx].paymentStatus;
    if (prevPayment !== nextPayment) {
      const payLabels = { pending: 'Chờ thanh toán', paid: 'Đã nhận tiền', refunded: 'Đã hoàn tiền', failed: 'Thanh toán lỗi' };
      logAudit(db, actor, 'Cập nhật thanh toán', db.orders[idx].id,
        `Thanh toán: ${payLabels[prevPayment] || prevPayment} → ${payLabels[nextPayment]}`);
      if (nextPayment === 'paid' && !isCashOnDelivery(db.orders[idx].paymentMethod)) {
        notifyBuyer(db, db.orders[idx], {
          type: 'order',
          title: `Đơn ${db.orders[idx].id}: Đã nhận thanh toán`,
          body: 'FitMate đã nhận được tiền chuyển khoản của bạn và sẽ chuẩn bị hàng.',
          link: '/orders',
        });
      }
    }
    if (prevStatus !== nextStatus || prevPayment === nextPayment) {
      logAudit(
        db,
        actor,
        'Cập nhật đơn hàng',
        db.orders[idx].id,
        `Trạng thái: ${stLabels[prevStatus] || prevStatus} → ${stLabels[nextStatus] || nextStatus}`
      );
    }
    if (prevStatus !== nextStatus) {
      notifyBuyer(db, db.orders[idx], {
        type: 'order',
        title: `Đơn ${db.orders[idx].id}: ${stLabels[nextStatus] || nextStatus}`,
        body: ORDER_STATUS_NEWS[nextStatus] + refundNews(refund),
        link: '/checkout',
      });
    }
  }

  const wasRestocked = prevStatus === 'returned' || prevStatus === 'cancelled';
  const willBeRestocked = nextStatus === 'returned' || nextStatus === 'cancelled';
  if (!wasRestocked && willBeRestocked) {
    for (const it of db.orders[idx].items || []) if (!it.returned) adjustOrderItemStockInDb(db, it, 1);
    releaseOrderBenefits(db, db.orders[idx]);
    closePendingExchange(db, db.orders[idx], nextStatus === 'cancelled'
      ? 'Đơn đã hủy nên yêu cầu đổi trả tự đóng.' : 'Cả đơn đã hoàn trả nên yêu cầu này tự đóng.');
  }

  // Loyalty points + referral reward only once, when the order first reaches 'delivered'
  if (prevStatus !== 'delivered' && nextStatus === 'delivered') grantDeliveredRewards(db, db.orders[idx]);

  saveDb(db, prevStatus !== 'delivered' && nextStatus === 'delivered' ? {
    ...db.orders[idx].storefrontAttribution, event: 'order_delivered', key: db.orders[idx].id,
  } : undefined);
  const viewer = getAuthUser(req, db);
  res.json({ order: db.orders[idx], credits: getScopedDbForUser(db, viewer).credits });
});

app.get('/api/orders/:id/confirmation-email', (req, res) => {
  const db = loadDb();
  const order = (db.orders || []).find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  const authUser = getAuthUser(req, db);
  const allowed = (authUser && canUserAccessOrder(authUser, order)) || guestOwnsOrder(order, req.query.phone);
  if (!allowed) {
    return res.status(403).json({ error: 'Bạn không có quyền xem email xác nhận của đơn hàng này.' });
  }
  let list = getEmailsFromOutbox({ orderId: order.id, limit: 1 });
  if (!list || list.length === 0) {
    // Looking at the email must not send it again
    const { to, subject, html } = orderConfirmationEmail(order);
    list = [{
      id: `preview-${order.id}`, orderId: order.id, recipientEmail: to, subject, htmlBody: html,
      transport: 'fitmate_outbox', status: 'preview', createdAt: order.createdAt,
    }];
  }
  res.json({ email: list[0] });
});

// Bank transfer: the order waits as 'pending' until staff see the money and confirm it (PATCH paymentStatus).
function findTransferOrder(req, res, db, phone) {
  const order = (db.orders || []).find((o) => o.id === req.params.id);
  const authUser = getAuthUser(req, db);
  // Same answer for a missing order and someone else's, so order codes can't be probed
  if (!order || !((authUser && canUserAccessOrder(authUser, order)) || guestOwnsOrder(order, phone))) {
    res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
    return null;
  }
  if (order.paymentMethod !== 'VIETQR' || !bankTransfer) {
    res.status(400).json({ error: 'Đơn hàng này không thanh toán bằng chuyển khoản.' });
    return null;
  }
  if (order.paymentStatus !== 'pending' || ['cancelled', 'returned'].includes(order.status)) {
    res.status(409).json({ error: 'Đơn hàng này không còn chờ chuyển khoản.' });
    return null;
  }
  return order;
}

app.get('/api/payments/demo-transfer', (_req, res) => res.json({ receiver: demoTransferQr }));

app.get('/api/orders/:id/transfer', (req, res) => {
  const order = findTransferOrder(req, res, loadDb(), req.query.phone);
  if (order) res.json({ transfer: transferDetails(order) });
});

// Demo only: stands in for the shop seeing the money arrive. Off as soon as a real account is set.
app.post('/api/orders/:id/transfer/simulate', (req, res) => {
  if (bankTransfer !== 'demo') return res.status(404).json({ error: 'Thanh toán thử nghiệm đang tắt.' });
  const db = loadDb();
  const order = findTransferOrder(req, res, db, req.body?.phone);
  if (!order) return;
  order.paymentStatus = 'paid';
  order.transactionRef = 'DEMO-' + crypto.randomBytes(4).toString('hex').toUpperCase();
  saveDb(db);
  res.json({ order });
});

// An order that is cancelled or fully returned has nothing left to exchange. Its open request closes with it, because
// approving that request later would add the same item to stock a second time.
function closePendingExchange(db, order, note) {
  const pending = (db.rmaRequests || []).filter((entry) => entry.orderId === order.id && entry.status === 'pending');
  for (const rma of pending) {
    Object.assign(rma, { status: 'rejected', resolvedBy: 'Hệ thống', resolvedAt: new Date().toISOString(), staffNote: note });
  }
  if (order.exchangeRequest?.status === 'pending') Object.assign(order.exchangeRequest, { status: 'rejected', staffNote: note });
}

app.post('/api/orders/:id/customer-action', (req, res) => {
  const db = loadDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });

  const order = db.orders[idx];
  const authUser = getAuthUser(req, db);
  const body = req.body || {};
  const authorized = (authUser && canUserAccessOrder(authUser, order)) || guestOwnsOrder(order, body.phone);

  if (!authorized) {
    return res.status(403).json({
      error: 'Vui lòng đăng nhập đúng tài khoản hoặc xác thực Số điện thoại đặt đơn để thực hiện thao tác này.',
    });
  }

  const prevStatus = order.status;

  if (['cancel', 'update_address'].includes(body.action) && isExchangeShipment(order)) {
    return res.status(409).json({
      error: 'Đơn này đã giao và shop đang gửi size đổi cho bạn, nên không hủy hay đổi địa chỉ trên web được. Hãy gọi 1900 2727 37 nếu cần thay đổi.',
      code: 'EXCHANGE_IN_PROGRESS',
    });
  }

  if (body.action === 'cancel') {
    if (order.status !== 'confirmed') {
      return res.status(400).json({
        error: 'Chỉ có thể hủy trực tiếp khi đơn ở trạng thái Đã xác nhận (chưa bàn giao vận chuyển).',
      });
    }
    order.status = 'cancelled';
    order.customerNote = body.reason || 'Khách hàng chủ động hủy đơn trên website';
    const refund = oweFullRefund(order);
    if (prevStatus !== 'cancelled' && prevStatus !== 'returned') {
      for (const it of order.items || []) adjustOrderItemStockInDb(db, it, 1);
      releaseOrderBenefits(db, order);
      closePendingExchange(db, order, 'Đơn đã hủy nên yêu cầu đổi trả tự đóng.');
    }
    notifyBuyer(db, order, {
      type: 'order',
      title: `Đơn ${order.id}: ${ORDER_STATUS_LABELS.cancelled}`,
      body: `Bạn đã hủy đơn này trên website. Điểm và mã giảm giá đã dùng cho đơn được hoàn lại.${refundNews(refund)}`,
      link: '/orders',
    });
  } else if (body.action === 'update_address') {
    if (order.status !== 'confirmed') {
      return res.status(400).json({
        error: 'Đơn hàng đã chuyển sang khâu đóng gói/giao hàng nên không thể đổi địa chỉ trực tiếp.',
      });
    }
    // With a chosen ward the server writes the address, the same way as at checkout
    const delivery = body.delivery ? resolveDelivery(body.delivery) : null;
    if (body.delivery && (!delivery || delivery.street.length < 3)) {
      return res.status(400).json({ error: 'Vui lòng nhập số nhà, tên đường và chọn phường/xã giao hàng.' });
    }
    const newAddress = delivery ? delivery.address : String(body.newAddress || '').trim();
    if (newAddress.length >= 6 && newAddress !== order.customer.address) {
      const innerWard = delivery ? (delivery.ward.innerCity ? delivery.ward : null) : innerWardFromText(newAddress);
      if (order.freeShippingReason === 'inner_city' && !innerWard) {
        return res.status(400).json({
          error: 'Đơn này được miễn phí giao trong nội thành TP.HCM. Địa chỉ mới cần ghi rõ phường nội thành và TP.HCM; nếu giao nơi khác, vui lòng hủy đơn và đặt lại.',
        });
      }
      order.customer.address = newAddress;
      // The old map pin no longer matches the new address
      const ward = delivery?.ward || innerWard;
      order.delivery = ward ? { provinceCode: ward.provinceCode || HCM_PROVINCE_CODE, wardCode: ward.code, location: null } : null;
      notifyBuyer(db, order, {
        type: 'order',
        title: `Đơn ${order.id}: đã đổi địa chỉ nhận`,
        body: `Đơn sẽ được giao tới: ${newAddress}`,
        link: '/orders',
      });
    }
    if (body.reason) {
      order.customerNote = String(body.reason).trim();
    }
  } else if (body.action === 'exchange') {
    if (order.status === 'cancelled') {
      return res.status(400).json({ error: 'Đơn hàng đã hủy không thể đăng ký đổi trả.' });
    }
    if (order.status !== 'delivered') {
      return res.status(400).json({
        error: order.status === 'returned' ? 'Đơn này đã hoàn trả xong.' : 'Bạn đăng ký đổi trả được sau khi đã nhận hàng.',
        code: 'RMA_NOT_DELIVERED',
      });
    }
    const orderAgeMs = Date.now() - new Date(order.createdAt).getTime();
    if (Number.isFinite(orderAgeMs) && orderAgeMs > 15 * 24 * 60 * 60 * 1000) {
      return res.status(400).json({
        error: 'Đơn hàng đã quá thời hạn hỗ trợ đổi trả 15 ngày kể từ ngày đặt.',
        code: 'RMA_EXPIRED',
      });
    }
    const targetSizeClean = String(body.targetSize || '').trim();
    if (order.exchangeRequest?.status === 'pending') {
      return res.status(409).json({ error: 'Đơn này đang có một yêu cầu đổi trả chờ xử lý.' });
    }
    // The customer picks which line of the order to exchange/return (defaults to the first line)
    const itemIdx = Math.max(0, Math.min((order.items || []).length - 1, Math.floor(Number(body.itemIndex) || 0)));
    const firstItem = (order.items || [])[itemIdx];
    if (firstItem?.returned) return res.status(400).json({ error: 'Món này đã được trả lại rồi.' });
    if (targetSizeClean) {
      const product = db.products.find((p) => p.id === firstItem?.productId);
      const pool = (product && resolveProductColorOption(product, firstItem)?.variants) || [];
      const variants = pool.length ? pool : product?.variants || [];
      if (targetSizeClean === firstItem?.size || !variants.some((v) => v.size === targetSizeClean)) {
        return res.status(400).json({ error: 'Sản phẩm này không có size bạn chọn. Hãy chọn một size khác với size đang có.', code: 'RMA_BAD_SIZE' });
      }
    }
    const refundAccount = targetSizeClean ? '' : String(body.refundAccount || '').trim().slice(0, 120);
    const rmaId = `RMA-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    order.exchangeRequest = {
      id: rmaId,
      status: 'pending',
      reason: body.reason || 'Đổi size trong chính sách 15 ngày',
      targetSize: targetSizeClean,
      itemIndex: itemIdx,
      ...(refundAccount ? { refundAccount } : {}),
      createdAt: new Date().toISOString(),
    };
    db.rmaRequests = db.rmaRequests || [];
    db.rmaRequests.unshift({
      id: rmaId,
      orderId: order.id,
      customerName: order.customer?.name || 'Khách hàng',
      customerPhone: order.customer?.phone || '',
      userId: order.userId || null,
      productId: firstItem?.productId || '',
      productName: firstItem?.name || 'Sản phẩm FITMATE',
      itemIndex: itemIdx,
      ...(refundAccount ? { refundAccount } : {}),
      oldSize: firstItem?.size || 'M',
      targetSize: targetSizeClean || 'Hoàn trả',
      quantity: firstItem?.quantity || 1,
      color: firstItem?.color || '',
      colorSlug: firstItem?.colorSlug || '',
      reason: body.reason || 'Đổi size trong chính sách 15 ngày',
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    notifyBuyer(db, order, {
      type: 'order',
      title: `Đã tiếp nhận yêu cầu đổi trả ${rmaId}`,
      body: targetSizeClean
        ? `FitMate sẽ kiểm tra kho size ${targetSizeClean} và trả lời yêu cầu cho đơn ${order.id} sớm nhất.`
        : `FitMate sẽ xem yêu cầu trả hàng của đơn ${order.id} và trả lời bạn sớm nhất.`,
      link: '/account',
    });
  } else {
    return res.status(400).json({ error: 'Thao tác không hợp lệ.' });
  }

  saveDb(db);
  res.json({ order });
});

app.post('/api/orders/:id/add-to-closet', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để đồng bộ các món đã mua vào Tủ đồ cá nhân.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });
  if (!canUserAccessOrder(authUser, order)) {
    return res.status(403).json({ error: 'Bạn chỉ có thể đồng bộ đơn hàng của chính mình vào Tủ đồ.' });
  }

  const added = [];
  for (const item of order.items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) continue;
    const chosenColorLabel = item.color || product.colorLabel;
    const exists = udb.closet.some((c) => c.sku === product.sku && c.colorLabel === chosenColorLabel);
    if (exists) continue;
    const closetItem = {
      id: `closet-buy-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      sku: product.sku,
      name: `${product.name} · ${chosenColorLabel} (Đã mua)`,
      category: product.category,
      subCategory: product.subCategory,
      color: item.colorKey || product.color,
      colorLabel: chosenColorLabel,
      colorHex: item.colorHex || product.colorHex,
      pattern: product.pattern,
      styles: product.styles,
      occasions: product.occasions,
      image: item.image || product.image,
      source: 'purchased',
      confirmedByUser: true,
      addedAt: new Date().toISOString(),
    };
    udb.closet.unshift(closetItem);
    added.push(closetItem);
  }
  order.addedToCloset = true;
  saveDb(db);
  res.json({ added, closet: udb.closet, order });
});

// NOTIFICATIONS, REWARDS STORE, NEWSLETTER & FLASH SALE
app.get('/api/notifications', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const all = (db.notifications || []).filter(
    (n) => n.userId === 'all' || (authUser && (n.userId === authUser.id || authUser.role === 'admin'))
  );
  res.json({
    notifications: all.slice(0, 20),
    unreadCount: all.filter((n) => !n.read).length,
    pointsHistory: authUser ? udb.pointsHistory || [] : [],
  });
});

app.post('/api/notifications/read-all', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  for (const n of db.notifications || []) {
    if (n.userId === 'all' || (authUser && (n.userId === authUser.id || authUser.role === 'admin'))) {
      n.read = true;
    }
  }
  saveDb(db);
  res.json({ ok: true });
});

app.post('/api/rewards/redeem', (req, res) => {
  const db = loadDb();
  const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập FitClub để đổi điểm thưởng.');
  if (!authUser) return;
  const udb = getScopedDbForUser(db, authUser);
  const REWARD_CATALOG = {
    'rw-30k': { cost: 100, type: 'fixed', value: 30000, title: 'Voucher đổi điểm -30.000đ', minSubtotal: 199000 },
    'rw-75k': { cost: 200, type: 'fixed', value: 75000, title: 'Voucher đổi điểm -75.000đ', minSubtotal: 399000 },
    'rw-150k': { cost: 350, type: 'fixed', value: 150000, title: 'Voucher đổi điểm VIP -150.000đ', minSubtotal: 599000 },
  };
  const rw = REWARD_CATALOG[req.body?.rewardId];
  if (!rw) return res.status(400).json({ error: 'Gói đổi thưởng không hợp lệ.' });
  const currentPts = Number(udb.credits?.loyaltyPoints) || 0;
  if (currentPts < rw.cost) {
    return res.status(400).json({ error: `Bạn cần ${rw.cost} FitPoint để đổi gói này (hiện có ${currentPts} điểm).` });
  }
  udb.credits.loyaltyPoints = currentPts - rw.cost;
  const randSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
  const newCode = `RW${rw.value / 1000}K${randSuffix}`;
  const voucher = {
    id: `vc-${Date.now().toString(36)}`,
    code: newCode,
    badge: 'ĐỔI ĐIỂM FITPOINT',
    title: rw.title,
    description: `Áp dụng đơn từ ${rw.minSubtotal.toLocaleString('vi-VN')}đ`,
    type: rw.type,
    value: rw.value,
    minSubtotal: rw.minSubtotal,
    minItems: 1,
    memberOnly: true,
    active: true,
    // Personal single-use code: hidden from the public list, usable only by this member, once, within 90 days
    ownerUserId: authUser.id,
    isPrivate: true,
    maxUses: 1,
    usedCount: 0,
    expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  };
  db.vouchers = [voucher, ...(db.vouchers || [])];
  authUser.vouchers = [...new Set([...(authUser.vouchers || []), newCode])];
  udb.pointsHistory = [
    {
      id: `ph-${Date.now().toString(36)}`,
      delta: -rw.cost,
      reason: `Đổi ${rw.title} (Mã ${newCode})`,
      createdAt: new Date().toISOString(),
    },
    ...(udb.pointsHistory || []),
  ];
  notifyMember(db, {
    userId: authUser.id,
    type: 'points',
    button: 'Dùng mã ngay',
    title: `Đổi thưởng thành công: Mã ${newCode}`,
    body: `Bạn vừa đổi ${rw.cost} FitPoint lấy ${rw.title}. Mã đã sẵn sàng ở trang Thanh toán!`,
    link: '/checkout',
  });
  saveDb(db);
  res.status(201).json({
    ok: true,
    voucher,
    credits: udb.credits,
    message: `Đổi thành công! Mã ${newCode} (${rw.title}) đã lưu vào Ví Voucher.`,
  });
});

app.post('/api/newsletter', (req, res) => {
  const db = loadDb();
  const contact = String(req.body?.contact || '').trim();
  if (contact.length < 5) {
    return res.status(400).json({ error: 'Vui lòng nhập Email hoặc Số điện thoại hợp lệ.' });
  }
  db.newsletterLeads = db.newsletterLeads || [];
  if (!db.newsletterLeads.some((l) => l.contact.toLowerCase() === contact.toLowerCase())) {
    db.newsletterLeads.unshift({
      id: `lead-${Date.now().toString(36)}`,
      contact,
      source: req.body?.source || 'welcome_popup',
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
  }
  res.status(201).json({
    ok: true,
    voucherCode: 'FITMATE10',
    message: 'Đăng ký thành công! Tặng bạn mã FITMATE10 giảm ngay 10% cho đơn đầu tiên.',
  });
});

app.get('/api/flash-sale', (_req, res) => {
  const db = loadDb();
  res.json({ flashSale: db.flashSaleConfig || { enabled: true, title: 'Ưu Đãi Giờ Vàng', productIds: [] } });
});

app.put('/api/admin/flash-sale', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const body = req.body || {};
  const endsAt = body.endsAt || new Date(Date.now() + 5 * 3600 * 1000).toISOString();
  const startsAt = body.startsAt || null;
  if (Number.isNaN(Date.parse(endsAt)) || (startsAt && Number.isNaN(Date.parse(startsAt)))) {
    return res.status(400).json({ error: 'Giờ bắt đầu hoặc giờ kết thúc không hợp lệ.' });
  }
  if (startsAt && Date.parse(startsAt) >= Date.parse(endsAt)) {
    return res.status(400).json({ error: 'Giờ bắt đầu phải trước giờ kết thúc.' });
  }
  db.flashSaleConfig = {
    ...(db.flashSaleConfig || {}),
    enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
    title: String(body.title || 'Ưu Đãi Giờ Vàng').trim(),
    subtitle: String(body.subtitle || 'Số lượng có hạn trong ngày — Giao toàn quốc').trim(),
    startsAt,
    endsAt,
    productIds: Array.isArray(body.productIds) ? body.productIds.filter((id) => typeof id === 'string').slice(0, 8) : [],
    // % off applied to the real checkout price of the selected products while the sale runs (0 = label only)
    discountPct: Math.max(0, Math.min(70, Math.round(Number(body.discountPct ?? db.flashSaleConfig?.discountPct) || 0))),
  };
  logAudit(db, actor, 'Cập nhật giảm giá theo giờ', db.flashSaleConfig.title, `Trạng thái: ${!db.flashSaleConfig.enabled ? 'Tạm tắt' : startsAt && Date.parse(startsAt) > Date.now() ? 'Đã hẹn giờ' : 'Đang chạy'} · ${db.flashSaleConfig.productIds.length} sản phẩm`);
  saveDb(db);
  res.json({ flashSale: db.flashSaleConfig });
});

// ADMIN CRM, EMAIL OUTBOX, RESTOCK ALERTS & REVIEWS MODERATION
app.get('/api/admin/emails', (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  res.json({ emails: getEmailsFromOutbox({ limit: 40 }) });
});

app.get('/api/admin/customers', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const customers = (db.users || []).map((u) => {
    const userOrders = (db.orders || []).filter(
      (o) =>
        o.status !== 'cancelled' &&
        (o.userId === u.id ||
          String(o.customer?.email || '').toLowerCase() === String(u.email || '').toLowerCase() ||
          (normalizePhone(u.phone).length >= 9 && normalizePhone(o.customer?.phone) === normalizePhone(u.phone)))
    );
    const totalSpent = userOrders.reduce((s, o) => s + (o.total || 0), 0);
    const uState = getUserState(db, u);
    return {
      ...sanitizeUser(u),
      orderCount: userOrders.length,
      totalSpent,
      points: Number(uState.credits?.loyaltyPoints) || 0,
    };
  });
  res.json({ customers, newsletterLeads: db.newsletterLeads || [] });
});

app.post('/api/admin/customers/:id/grant-points', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const targetUser = (db.users || []).find((u) => u.id === req.params.id);
  if (!targetUser) return res.status(404).json({ error: 'Không tìm thấy khách hàng.' });
  const pts = Math.max(10, Math.min(2000, Math.round(Number(req.body?.points) || 100)));
  const reason = String(req.body?.reason || 'Tri ân thành viên FitClub').trim();
  const uState = getUserState(db, targetUser);
  uState.credits.loyaltyPoints = (Number(uState.credits.loyaltyPoints) || 0) + pts;
  uState.pointsHistory = [
    { id: `ph-${Date.now().toString(36)}`, delta: pts, reason, createdAt: new Date().toISOString() },
    ...(uState.pointsHistory || []),
  ];
  notifyMember(db, {
    userId: targetUser.id,
    type: 'points',
    button: 'Xem điểm của bạn',
    title: `Bạn vừa được tặng +${pts} FitPoint!`,
    body: reason,
    link: '/account',
  });
  logAudit(db, actor, 'Tặng điểm FitPoint', targetUser.name, `+${pts} điểm (${reason})`);
  saveDb(db);
  res.json({ ok: true, credits: uState.credits });
});

app.post('/api/admin/restock-alerts/:id/fulfill', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const alert = (db.restockAlerts || []).find((entry) => entry.id === req.params.id);
  if (!alert) return res.status(404).json({ error: 'Không tìm thấy yêu cầu báo hàng.' });
  const product = db.products.find((entry) => entry.id === alert.productId);
  const selected = product && findRestockVariant(product, alert);
  if (!selected || selected.variant.stock <= 0) {
    return res.status(409).json({ error: 'Đúng màu và size đã đăng ký phải còn hàng trước khi gửi.' });
  }
  if (!alert.userId || !db.users?.some((user) => user.id === alert.userId)) {
    return res.status(409).json({ error: 'Yêu cầu cũ chưa liên kết với tài khoản nhận thông báo trong FitMate.' });
  }
  const colorSlug = selected.option?.slug;
  const link = '/product/' + encodeURIComponent(product.id) + (colorSlug ? '?color=' + encodeURIComponent(colorSlug) : '');
  notifyMember(db, {
    userId: alert.userId, type: 'restock', link, button: 'Xem sản phẩm',
    title: 'Sản phẩm đã có hàng',
    body: alert.productName + ' · ' + alert.color + ' · Size ' + alert.size,
  });
  db.restockAlerts = db.restockAlerts.filter((entry) => entry.id !== alert.id);
  logAudit(db, actor, 'Gửi thông báo báo hàng', alert.sku, alert.color + ' · Size ' + alert.size);
  saveDb(db);
  res.json({ ok: true, message: 'Đã gửi thông báo FitMate cho đúng màu và size.' });
});

app.get('/api/admin/reviews', (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  const mod = db.reviewModeration || { replies: {}, hiddenIds: [] };
  const hiddenSet = new Set(mod.hiddenIds || []);
  const list = [];
  for (const [productId, revs] of Object.entries(db.productReviews || {})) {
    const prod = db.products.find((p) => p.id === productId);
    for (const r of revs || []) {
      list.push({
        ...r,
        productId,
        productName: prod?.name || productId,
        productImage: prod?.image || '',
        adminReply: mod.replies?.[r.id] || null,
        hidden: hiddenSet.has(r.id),
      });
    }
  }
  res.json({ reviews: list });
});

app.post('/api/admin/reviews/:productId/:reviewId/reply', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const text = String(req.body?.text || '').trim();
  if (text.length < 3) return res.status(400).json({ error: 'Nội dung phản hồi tối thiểu 3 ký tự.' });
  db.reviewModeration = db.reviewModeration || { replies: {}, hiddenIds: [] };
  db.reviewModeration.replies[req.params.reviewId] = {
    text: text.slice(0, 350),
    repliedBy: actor.role === 'admin' ? 'FitMate Store Sài Gòn' : actor.name,
    repliedAt: new Date().toISOString(),
  };
  const review = (db.productReviews?.[req.params.productId] || []).find((entry) => entry.id === req.params.reviewId);
  notifyBuyer(db, review, {
    type: 'review',
    button: 'Xem phản hồi',
    title: 'FitMate vừa phản hồi đánh giá của bạn',
    body: text.slice(0, 120),
    link: `/product/${req.params.productId}#reviews`,
  });
  logAudit(db, actor, 'Trả lời đánh giá', db.products.find((p) => p.id === req.params.productId)?.name || req.params.productId, text.slice(0, 80));
  saveDb(db);
  res.json({ ok: true });
});

app.patch('/api/admin/reviews/:productId/:reviewId/hide', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  db.reviewModeration = db.reviewModeration || { replies: {}, hiddenIds: [] };
  const set = new Set(db.reviewModeration.hiddenIds || []);
  let hidden = false;
  if (set.has(req.params.reviewId)) {
    set.delete(req.params.reviewId);
    hidden = false;
  } else {
    set.add(req.params.reviewId);
    hidden = true;
  }
  db.reviewModeration.hiddenIds = Array.from(set);
  logAudit(db, actor, hidden ? 'Ẩn đánh giá' : 'Hiện lại đánh giá', req.params.reviewId, `SP: ${req.params.productId}`);
  saveDb(db);
  res.json({ ok: true, hidden });
});

// PRODUCT LIST FOR THE BACK OFFICE: shelf prices, stock of every colour, and discontinued products too
app.get('/api/admin/products', (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  res.json({
    products: db.products.map((product) => {
      const colors = localColorOptions(product).filter((option) => option.variants?.length);
      const pools = colors.length ? colors.map((option) => option.variants) : [product.variants || []];
      const totalStock = pools.flat().reduce((sum, variant) => sum + Math.max(0, Number(variant.stock) || 0), 0);
      return { ...product, totalStock, inStock: totalStock > 0 };
    }),
  });
});

app.patch('/api/admin/products/:id/selling', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
  if (typeof req.body?.selling !== 'boolean') return res.status(400).json({ error: 'Thiếu trạng thái bán hàng.' });
  const discontinued = !req.body.selling;
  if (Boolean(product.discontinued) !== discontinued) {
    if (discontinued) {
      product.discontinued = true;
      product.discontinuedAt = new Date().toISOString();
    } else {
      delete product.discontinued;
      delete product.discontinuedAt;
    }
    logAudit(db, actor, discontinued ? 'Ngừng bán sản phẩm' : 'Bán lại sản phẩm', `${product.sku} · ${product.name}`,
      discontinued ? 'Đã ẩn khỏi cửa hàng' : 'Đã hiện lại trên cửa hàng');
    saveDb(db);
  }
  res.json({ product });
});

// STAFF ACCOUNTS (admin only)
const isBackOffice = (user) => user.role === 'staff' || user.role === 'admin';
const ROLE_TITLES = { staff: 'Nhân viên', admin: 'Quản trị viên' };

// Easy to read aloud: no 0/O, 1/l/I
function temporaryPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: 10 }, () => letters[crypto.randomInt(letters.length)]).join('');
}

function endSessions(db, userId) {
  for (const [token, session] of Object.entries(db.sessions || {})) {
    if (session.userId === userId) delete db.sessions[token];
  }
}

function staffView(db, user) {
  const logs = (db.auditLogs || []).filter((log) => log.actorId ? log.actorId === user.id : log.actorName === user.name && log.actorRole === user.role);
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return {
    id: user.id, name: user.name, email: user.email, phone: user.phone, role: user.role,
    locked: Boolean(user.locked), mustChangePassword: Boolean(user.mustChangePassword),
    createdAt: user.createdAt, lastLoginAt: user.lastLoginAt || null,
    actionsThisWeek: logs.filter((log) => Date.parse(log.createdAt) >= weekAgo).length,
    recentActions: logs.slice(0, 5).map(({ id, action, target, createdAt }) => ({ id, action, target, createdAt })),
  };
}

app.get('/api/admin/staff', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  res.json({ staff: (db.users || []).filter(isBackOffice).map((user) => staffView(db, user)) });
});

app.post('/api/admin/staff', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = parseVnPhone(req.body?.phone);
  const role = req.body?.role;
  if (name.length < 2) return res.status(400).json({ error: 'Vui lòng nhập họ và tên (tối thiểu 2 ký tự).' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
  if (!phone) return res.status(400).json({ error: 'Số điện thoại không hợp lệ. Vui lòng nhập số Việt Nam, ví dụ 0901234567.' });
  if (!Object.hasOwn(ROLE_TITLES, role)) return res.status(400).json({ error: 'Vui lòng chọn quyền Nhân viên hoặc Quản trị viên.' });
  const taken = (db.users || []).find((user) => user.email.toLowerCase() === email || normalizePhone(user.phone) === phone);
  if (taken) {
    return res.status(409).json({ error: isBackOffice(taken)
      ? `Email hoặc số điện thoại này đã thuộc tài khoản của ${taken.name}.`
      : 'Email hoặc số điện thoại này đang là tài khoản khách hàng. Vui lòng dùng email và số khác.' });
  }
  const password = temporaryPassword();
  const user = {
    id: `usr-${crypto.randomUUID().slice(0, 12)}`,
    name, email, phone, address: '', role, tier: ROLE_TITLES[role], vouchers: [],
    passwordHash: hashPassword(password), mustChangePassword: true, locked: false,
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  getUserState(db, user).profile.name = name;
  logAudit(db, actor, 'Tạo tài khoản nhân viên', name, `${ROLE_TITLES[role]} · ${email}`);
  saveDb(db);
  // The only time the password is readable: the database keeps a hash
  res.status(201).json({ staff: staffView(db, user), temporaryPassword: password });
});

app.patch('/api/admin/staff/:id', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const user = (db.users || []).find((entry) => entry.id === req.params.id && isBackOffice(entry));
  if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản nhân viên.' });
  const { role, locked } = req.body || {};
  if (role !== undefined && !Object.hasOwn(ROLE_TITLES, role)) return res.status(400).json({ error: 'Quyền không hợp lệ.' });
  if (locked !== undefined && typeof locked !== 'boolean') return res.status(400).json({ error: 'Trạng thái khóa không hợp lệ.' });
  // This also means an active admin always remains
  if (user.id === actor.id) return res.status(409).json({ error: 'Bạn không thể khóa hoặc đổi quyền tài khoản đang dùng.' });
  if (role !== undefined && role !== user.role) {
    logAudit(db, actor, 'Đổi quyền nhân viên', user.name, `${ROLE_TITLES[user.role]} → ${ROLE_TITLES[role]}`);
    user.role = role;
    user.tier = ROLE_TITLES[role];
  }
  if (locked !== undefined && locked !== Boolean(user.locked)) {
    user.locked = locked;
    if (locked) endSessions(db, user.id);
    logAudit(db, actor, locked ? 'Khóa tài khoản' : 'Mở khóa tài khoản', user.name, user.email);
  }
  saveDb(db);
  res.json({ staff: staffView(db, user) });
});

app.post('/api/admin/staff/:id/reset-password', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const user = (db.users || []).find((entry) => entry.id === req.params.id && isBackOffice(entry));
  if (!user) return res.status(404).json({ error: 'Không tìm thấy tài khoản nhân viên.' });
  if (user.id === actor.id) return res.status(409).json({ error: 'Hãy đổi mật khẩu của bạn ở trang Tài khoản.' });
  const password = temporaryPassword();
  user.passwordHash = hashPassword(password);
  user.mustChangePassword = true;
  endSessions(db, user.id);
  logAudit(db, actor, 'Cấp lại mật khẩu', user.name, user.email);
  saveDb(db);
  res.json({ staff: staffView(db, user), temporaryPassword: password });
});

// ADMIN & STAFF OPERATIONAL ANALYTICS
// How shoppers who used an AI tool compare with those who did not, and what was sold straight from an AI suggestion
function aiImpact(db) {
  const { groups, tools } = getAiVisits();
  const sold = Object.fromEntries(AI_EVENTS.map((event) => [event, { orders: 0, units: 0, revenue: 0 }]));
  const total = { orders: 0, units: 0, revenue: 0 };
  let storeRevenue = 0;
  for (const order of db.orders || []) {
    if (order.status === 'cancelled' || order.status === 'returned') continue;
    const touched = new Set();
    for (const item of order.items || []) {
      if (item.returned) continue;
      const amount = item.price * item.quantity;
      storeRevenue += amount;
      const event = AI_ITEM_SOURCES[item.source];
      if (!event) continue;
      touched.add(event);
      for (const row of [sold[event], total]) { row.units += item.quantity; row.revenue += amount; }
    }
    for (const event of touched) sold[event].orders += 1;
    if (touched.size) total.orders += 1;
  }
  return {
    ...groups, total, storeRevenue,
    tools: AI_EVENTS.map((event) => ({ event, visits: 0, buyers: 0, ...tools[event], ...sold[event] })),
  };
}

const STAFF_ANALYTICS_KEYS = new Set(['inventoryAlerts', 'codRiskSummary']);

app.get('/api/admin/analytics', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const analytics = computeAdminAnalytics(db);
  // Revenue, profit and budgets are the owner's figures. Staff get only what their daily work needs.
  if (actor.role !== 'admin') {
    for (const key of Object.keys(analytics)) if (!STAFF_ANALYTICS_KEYS.has(key)) delete analytics[key];
  }
  const rmaRequests = db.rmaRequests || [];
  res.json({
    ...analytics,
    storefrontFunnel: actor.role === 'admin' ? getStorefrontFunnel() : [],
    actorRole: actor.role,
    storageInfo: getStorageInfo(),
    rmaRequests,
    pendingRmaCount: rmaRequests.filter((r) => r.status === 'pending').length,
    inventoryLedger: listInventoryLedger(30),
    marketingDrafts: actor.role === 'admin' ? db.marketingDrafts || [] : [],
    vouchers: actor.role === 'admin' ? db.vouchers || [] : [],
    flashSaleConfig: actor.role === 'admin' ? db.flashSaleConfig || null : null,
    restockAlerts: db.restockAlerts || [],
    aiImpact: actor.role === 'admin' ? aiImpact(db) : null,
    affiliateTodo: actor.role === 'admin' ? affiliateTodo(db) : 0,
    kolTodo: actor.role === 'admin' ? kolTodo(db) : 0,
    auditLogs: actor.role === 'admin' ? db.auditLogs || [] : [],
  });
});

// ASSISTANT FOR STAFF AND ADMINS: it reads and drafts, and never changes shop data. Staff get no sales figures.
app.use(['/api/admin/assistant', '/api/admin/marketing/generate', '/api/affiliate/caption'], createRateLimiter({ max: 30, windowMs: 60_000, keyPrefix: 'assistant' }));

app.get('/api/admin/assistant', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  res.json({ aiReady: hasGemini(), briefing: buildBriefing(db, actor.role), questions: suggestedQuestions(actor.role) });
});

app.post('/api/admin/assistant/ask', async (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const question = String(req.body?.question || '').trim();
  if (question.length < 2) return res.status(400).json({ error: 'Vui lòng nhập câu hỏi.' });
  res.json(await answerBackOffice(db, actor.role, question, Array.isArray(req.body?.history) ? req.body.history : []));
});

app.post('/api/admin/assistant/review-reply', async (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  const { productId, reviewId } = req.body || {};
  const review = (Object.hasOwn(db.productReviews || {}, productId) ? db.productReviews[productId] : []).find((entry) => entry.id === reviewId);
  if (!review) return res.status(404).json({ error: 'Không tìm thấy đánh giá.' });
  res.json(await draftReviewReply(review, db.products.find((product) => product.id === productId)));
});

app.get('/api/admin/assistant/returns', (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  const pending = (db.rmaRequests || []).filter((rma) => rma.status === 'pending');
  res.json({ advice: Object.fromEntries(pending.map((rma) => [rma.id, adviseReturn(db, rma)])) });
});

app.post('/api/admin/assistant/voucher', async (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const goal = String(req.body?.goal || '').trim().slice(0, 300);
  if (goal.length < 3) return res.status(400).json({ error: 'Hãy viết ngắn gọn bạn muốn khuyến mãi để làm gì.' });
  res.json(await draftVoucher(db, goal));
});

// ADMIN/STAFF RMA 15-DAY SIZE EXCHANGE & RETURN WORKFLOW
app.get('/api/admin/rma', (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  res.json({ rmaRequests: db.rmaRequests || [] });
});

app.post('/api/admin/rma/:id/resolve', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const { decision, note } = req.body || {};
  if (!['approve', 'reject'].includes(decision)) {
    return res.status(400).json({ error: 'Quyết định xử lý không hợp lệ (approve hoặc reject).' });
  }

  try {
    const out = withDbTransaction((txDb) => {
      txDb.rmaRequests = txDb.rmaRequests || [];
      const rma = txDb.rmaRequests.find((r) => r.id === req.params.id);
      if (!rma) {
        const err = new Error('Không tìm thấy phiếu đổi trả RMA này.');
        err.status = 404;
        throw err;
      }
      if (rma.status !== 'pending') {
        const err = new Error('Phiếu đổi trả này đã được xử lý trước đó.');
        err.status = 400;
        throw err;
      }

      const order = (txDb.orders || []).find((o) => o.id === rma.orderId);
      const isSizeExchange = rma.targetSize && rma.targetSize !== 'Hoàn trả' && rma.targetSize !== rma.oldSize;

      if (decision === 'approve') {
        if (order && order.status !== 'delivered') {
          const err = new Error('Chỉ duyệt đổi trả được cho đơn đã giao. Đơn này chưa giao, đã hủy hoặc đã hoàn trả, bạn hãy từ chối yêu cầu.');
          err.status = 409;
          throw err;
        }
        // Atomic stock reconciliation: restock old size (+qty) and deduct new size (-qty) if exchanging size!
        if (rma.productId) {
          if (isSizeExchange) {
            const prod = txDb.products.find((p) => p.id === rma.productId);
            const pool = (prod && resolveProductColorOption(prod, rma)?.variants) || prod?.variants;
            const targetVar = pool?.find((v) => v.size === rma.targetSize);
            if (targetVar && targetVar.stock < (rma.quantity || 1)) {
              const err = new Error(`Size ${rma.targetSize} hiện chỉ còn ${targetVar.stock} sản phẩm trong kho, không đủ để duyệt đổi.`);
              err.status = 409;
              throw err;
            }
          }
          adjustOrderItemStockInDb(
            txDb,
            { productId: rma.productId, size: rma.oldSize, quantity: rma.quantity || 1, color: rma.color, colorSlug: rma.colorSlug },
            1,
            `RMA ${rma.id}: Nhập lại size cũ ${rma.oldSize}`,
            actor.name
          );
          if (isSizeExchange) {
            adjustOrderItemStockInDb(
              txDb,
              { productId: rma.productId, size: rma.targetSize, quantity: rma.quantity || 1, color: rma.color, colorSlug: rma.colorSlug },
              -1,
              `RMA ${rma.id}: Xuất đổi sang size ${rma.targetSize}`,
              actor.name
            );
          }
        }
        rma.status = 'approved';
        rma.resolvedBy = actor.name;
        rma.resolvedAt = new Date().toISOString();
        rma.staffNote = String(note || (isSizeExchange ? `Đã duyệt đổi từ size ${rma.oldSize} sang size ${rma.targetSize} & tự động cân bằng kho.` : 'Đã duyệt hoàn hàng & nhập lại kho.')).trim();

        if (order) {
          const matches = (item) => item && !item.returned && item.productId === rma.productId && item.size === rma.oldSize;
          const lineIndex = matches(order.items?.[rma.itemIndex]) ? rma.itemIndex : (order.items || []).findIndex(matches);
          if (isSizeExchange) {
            order.status = 'confirmed';
            if (lineIndex >= 0) order.items[lineIndex].size = rma.targetSize;
          } else if (lineIndex >= 0) {
            const refund = applyLineReturn(txDb, order, lineIndex);
            rma.refundAmount = refund;
            if (refund) rma.staffNote += ` Số tiền hoàn: ${formatDong(refund)}.`;
          } else {
            order.status = 'returned';
            releaseOrderBenefits(txDb, order);
            oweFullRefund(order);
          }
          if (order.exchangeRequest) {
            Object.assign(order.exchangeRequest, { status: 'approved', staffNote: rma.staffNote, ...(lineIndex >= 0 ? { itemIndex: lineIndex } : {}) });
          }
        }
        notifyBuyer(txDb, rma, {
          type: 'order',
          title: `Đã duyệt đổi trả ${rma.id}`,
          body: rma.staffNote,
          link: '/account',
        });
        logAudit(txDb, actor, 'Đồng ý đổi trả', `Đơn ${rma.orderId}`, `${rma.productName}: size ${rma.oldSize} → ${rma.targetSize}`);
      } else {
        rma.status = 'rejected';
        rma.resolvedBy = actor.name;
        rma.resolvedAt = new Date().toISOString();
        rma.staffNote = String(note || 'Chưa đạt điều kiện đổi trả nguyên tem mác trong 15 ngày.').trim();
        if (order?.exchangeRequest) {
          order.exchangeRequest.status = 'rejected';
          order.exchangeRequest.staffNote = rma.staffNote;
        }
        notifyBuyer(txDb, rma, {
          type: 'order',
          title: `Cập nhật phiếu đổi trả ${rma.id}`,
          body: rma.staffNote,
          link: '/account',
        });
        logAudit(txDb, actor, 'Từ chối đổi trả', `Đơn ${rma.orderId}`, rma.staffNote);
      }

      return { rma, rmaRequests: txDb.rmaRequests, inventoryLedger: listInventoryLedger(30) };
    });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Không thể xử lý yêu cầu đổi trả.' });
  }
});

// AI copywriter: draft a product description + SEO texts (admin reviews before saving)
app.post('/api/admin/products/:id/ai-copy', async (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const product = db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
  const copy = await generateProductCopy(product, { reviewSummary: summarizeReviewsText(publicProductReviews(db, product.id)) });
  res.json(copy);
});

app.post('/api/admin/products/:id/fit-advisory', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const prod = db.products.find((p) => p.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });

  const { label, bias, clear } = req.body || {};
  if (clear) {
    prod.fitAdvisory = null;
    logAudit(db, actor, 'Gỡ cảnh báo lệch form', prod.sku, `Gỡ nhãn tư vấn form trên ${prod.name}`);
  } else {
    const cleanLabel = String(label || '').trim().slice(0, 140);
    if (!cleanLabel) return res.status(400).json({ error: 'Vui lòng nhập nội dung cảnh báo form.' });
    prod.fitAdvisory = {
      label: cleanLabel,
      bias: ['runs_small', 'runs_large', 'true_to_size'].includes(bias) ? bias : 'runs_small',
      updatedBy: actor.name,
      updatedAt: new Date().toISOString(),
    };
    logAudit(db, actor, 'Gắn cảnh báo lệch form', prod.sku, cleanLabel);
  }
  saveDb(db);
  return res.json({ ok: true, product: prod });
});

app.post('/api/admin/products/:id/clearance', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const prod = db.products.find((p) => p.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });

  const discountPct = Math.max(10, Math.min(35, Math.round(Number(req.body?.discountPct) || 20)));
  const baseOriginal = Math.max(Number(prod.originalPrice || 0), Number(prod.price || 0));
  const nextPrice = Math.max(49000, Math.round((baseOriginal * (100 - discountPct)) / 100 / 1000) * 1000);
  prod.originalPrice = baseOriginal;
  prod.price = nextPrice;
  prod.badge = 'Xả lẻ size';
  logAudit(
    db,
    actor,
    'Giảm giá xả hàng',
    prod.sku,
    `Giảm ${discountPct}% còn ${nextPrice.toLocaleString('vi-VN')}đ (giá gốc ${baseOriginal.toLocaleString('vi-VN')}đ)`
  );
  saveDb(db);
  return res.json({ ok: true, product: prod, discountPct });
});

const cleanTrackingCode = (value) => String(value || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '').slice(0, 40);

app.patch('/api/admin/orders/:id/tracking', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const order = (db.orders || []).find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  if (!order.fulfillment || order.status !== 'shipping') {
    return res.status(409).json({ error: 'Chỉ nhập mã vận đơn cho đơn đang giao.' });
  }
  const trackingCode = cleanTrackingCode(req.body?.trackingCode);
  if (trackingCode.length < 4) return res.status(400).json({ error: 'Mã vận đơn cần ít nhất 4 ký tự.' });
  order.fulfillment.trackingCode = trackingCode;
  notifyBuyer(db, order, {
    type: 'order', title: `Đơn ${order.id}: đã có mã vận đơn`,
    body: `${order.fulfillment.carrier}: ${trackingCode}`, link: '/orders',
  });
  logAudit(db, actor, 'Nhập mã vận đơn', order.id, `${order.fulfillment.carrier} · ${trackingCode}`);
  saveDb(db);
  res.json({ ok: true, order });
});

// A cash order from a buyer who often cancels or returns, or a dear one, is confirmed by phone before it is packed
function needsCodCall(order, orders) {
  return isCashOnDelivery(order.paymentMethod) && ['confirmed', 'packing'].includes(order.status) && !isExchangeShipment(order) &&
    order.codCall?.result !== 'confirmed' && computeCodRiskForOrder(order, orders).level !== 'low';
}

app.post('/api/admin/orders/:id/call', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const order = (db.orders || []).find((entry) => entry.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  const { result } = req.body || {};
  if (!['confirmed', 'no_answer'].includes(result)) return res.status(400).json({ error: 'Kết quả cuộc gọi không hợp lệ.' });
  if (!isCashOnDelivery(order.paymentMethod) || !['confirmed', 'packing'].includes(order.status)) {
    return res.status(409).json({ error: 'Chỉ đơn trả tiền khi nhận hàng và chưa gửi đi mới cần gọi xác nhận.' });
  }
  order.codCall = { result, attempts: (order.codCall?.attempts || 0) + 1, by: actor.name, at: new Date().toISOString() };
  logAudit(db, actor, 'Gọi xác nhận đơn', order.id, result === 'confirmed' ? 'Khách đồng ý nhận hàng' : `Khách không nghe máy, lần ${order.codCall.attempts}`);
  if (result === 'no_answer' && order.codCall.attempts === 1) {
    notifyBuyer(db, order, {
      type: 'order', title: `Đơn ${order.id}: shop chưa gọi được cho bạn`,
      body: 'FitMate cần xác nhận đơn trước khi gửi hàng. Bạn để ý điện thoại hoặc gọi lại 1900 27 27 37 giúp shop nhé.', link: '/orders',
    });
  }
  saveDb(db);
  res.json({ order });
});

app.post('/api/admin/orders/:id/pack-ship', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const order = (db.orders || []).find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  if (['cancelled', 'returned'].includes(order.status)) {
    return res.status(400).json({ error: 'Không thể đóng gói xuất kho cho đơn đã hủy hoặc hoàn trả.' });
  }
  if (!['confirmed', 'packing'].includes(order.status)) {
    return res.status(409).json({ error: 'Đơn này đã được bàn giao cho hãng vận chuyển.' });
  }
  if (order.paymentMethod === 'VIETQR' && order.paymentStatus === 'pending') {
    return res.status(409).json({ error: 'Đơn chuyển khoản chưa nhận được tiền. Hãy xác nhận đã nhận tiền trước khi giao hàng.' });
  }

  if (needsCodCall(order, db.orders)) {
    return res.status(409).json({ error: 'Đơn này cần gọi khách xác nhận trước khi đóng gói.', code: 'COD_CALL_NEEDED' });
  }

  const { verifiedKeys, carrier, trackingCode, note } = req.body || {};
  // After a size exchange only the new size is sent; the other items are already with the buyer
  const exchangedLine = exchangeLineIndex(order);
  const requiredKeys = (order.items || []).map((it, idx) => `${idx}:${it.productId}:${it.size}`)
    .filter((_, idx) => exchangedLine < 0 || idx === exchangedLine);
  const checkedSet = new Set(Array.isArray(verifiedKeys) ? verifiedKeys.map(String) : []);
  const missingChecks = requiredKeys.filter((k) => !checkedSet.has(k));
  if (missingChecks.length > 0) {
    return res.status(400).json({
      error: `Chưa kiểm đủ toàn bộ SKU & Size trước khi niêm phong (${requiredKeys.length - missingChecks.length}/${requiredKeys.length} món).`,
      code: 'PICK_PACK_INCOMPLETE',
    });
  }

  const allowedCarriers = ['GHN', 'GHTK', 'ViettelPost', 'Ahamove 2H'];
  const cleanCarrier = allowedCarriers.includes(carrier)
    ? carrier
    : order.shippingSpeed === 'express_2h'
    ? 'Ahamove 2H'
    : 'GHN';
  // The tracking code comes from the carrier. Without one the order ships with none, never with an invented code.
  const cleanTracking = cleanTrackingCode(trackingCode);

  order.fulfillment = {
    packedBy: actor.name,
    packedAt: new Date().toISOString(),
    carrier: cleanCarrier,
    trackingCode: cleanTracking,
    verifiedAllSizes: true,
    verifiedCount: requiredKeys.length,
    note: String(note || '').trim().slice(0, 160),
  };
  order.status = 'shipping';

  notifyBuyer(db, order, {
    type: 'order',
    title: `Đơn ${order.id} đã kiểm đủ size & bàn giao ${cleanCarrier}`,
    body: `${cleanTracking ? `Mã vận đơn: ${cleanTracking}. ` : ''}Nhân viên kho ${actor.name} đã kiểm tra khớp 100% mã hàng và kích cỡ trước khi đóng gói.`,
    link: '/checkout',
  });
  logAudit(
    db,
    actor,
    'Đóng gói và giao hãng vận chuyển',
    order.id,
    `${cleanCarrier} · ${cleanTracking ? `Mã vận đơn ${cleanTracking}` : 'Chưa có mã vận đơn'} · Đã kiểm ${requiredKeys.length} món`
  );
  saveDb(db);
  return res.json({ ok: true, order: { ...order, codRisk: computeCodRiskForOrder(order, db.orders) } });
});

// ADMIN/STAFF QUICK SIZE INVENTORY MATRIX + SQLITE LEDGER
app.get('/api/admin/inventory/ledger', (req, res) => {
  const db = loadDb();
  if (!requireStaffOrAdmin(req, res, db)) return;
  res.json({ ledger: listInventoryLedger(Number(req.query.limit) || 50), storageInfo: getStorageInfo() });
});

app.patch('/api/admin/inventory/bulk', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const { updates, reason } = req.body || {};
  if (!Array.isArray(updates) || updates.length === 0) {
    return res.status(400).json({ error: 'Danh sách cập nhật tồn kho trống.' });
  }

  const applied = [];
  for (const u of updates.slice(0, 300)) {
    const prod = db.products.find((p) => p.id === u.productId);
    if (!prod || !Array.isArray(prod.variants)) continue;
    const options = localColorOptions(prod);
    const option = u.colorSlug ? options.find((entry) => entry.slug === u.colorSlug) : options[0];
    if (u.colorSlug && !option) continue;
    const primary = !option || option === options[0];
    const pool = option?.variants?.length ? option.variants : prod.variants;
    const v = pool.find((entry) => entry.size === String(u.size));
    if (!v) continue;
    // `delta` adds to whatever is in stock now, so goods received never overwrite a sale made in the meantime
    const nextStock = u.delta !== undefined ? v.stock + Number(u.delta) : Number(u.stock);
    if (!Number.isSafeInteger(nextStock) || nextStock < 0 || nextStock > 9999 || nextStock === v.stock) continue;

    const delta = nextStock - v.stock;
    v.stock = nextStock;
    if (primary && pool !== prod.variants) {
      const base = prod.variants.find((entry) => entry.size === v.size);
      if (base) base.stock = nextStock;
    }
    if (getTotalStock(prod) === 0) prod.badge = 'Hết hàng';
    else if (prod.badge === 'Hết hàng') prod.badge = 'Mới nhập kho';

    appendInventoryLedger({
      productId: prod.id,
      productName: options.length > 1 && option ? `${prod.name} (${option.label})` : prod.name,
      size: v.size,
      delta,
      stockAfter: nextStock,
      reason: String(reason || (delta > 0 ? 'Nhập thêm tồn kho' : 'Điều chỉnh kiểm kho')).slice(0, 80),
      actor: actor.name,
    });
    applied.push({ productId: prod.id, colorSlug: option?.slug, size: v.size, delta, stockAfter: nextStock });
  }

  if (applied.length > 0) {
    logAudit(db, actor, 'Sửa tồn kho', `${applied.length} size`, String(reason || 'Kiểm kho Online TP.HCM'));
    saveDb(db);
  }
  res.json({ ok: true, applied, ledger: listInventoryLedger(30) });
});

// EXCEL-READY UTF-8 BOM CSV EXPORTS (Orders & Inventory)
function csvCell(val) {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

app.get('/api/admin/export/orders.csv', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const header = ['Mã đơn', 'Ngày tạo', 'Khách hàng', 'SĐT', 'Trạng thái', 'Thanh toán', 'Tổng tiền (VND)', 'Số món', 'Địa chỉ'];
  const rows = (db.orders || []).map((o) => [
    o.id,
    o.createdAt,
    o.customer?.name || '',
    o.customer?.phone || '',
    ORDER_STATUS_LABELS[o.status] || o.status,
    o.paymentMethod || 'COD',
    o.total,
    (o.items || []).reduce((s, i) => s + (i.quantity || 1), 0),
    o.customer?.address || '',
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="fitmate-orders.csv"');
  res.send(csv);
});

app.get('/api/admin/export/inventory.csv', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const header = ['Mã SP', 'SKU', 'Tên sản phẩm', 'Dòng FITMATE', 'Danh mục', 'Màu', 'Giá bán (VND)', 'Tổng tồn', 'Chi tiết Size', 'Đã bán'];
  const rows = (db.products || []).map((p) => [
    p.id,
    p.sku,
    p.name,
    p.brand || 'FITMATE',
    p.category,
    p.colorLabel,
    p.price,
    getTotalStock(p),
    (p.variants || []).map((v) => `${v.size}:${v.stock}`).join(' | '),
    p.soldCount || 0,
  ]);
  const csv = '\uFEFF' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="fitmate-inventory.csv"');
  res.send(csv);
});

// =========================================================================
// AFFILIATE MARKETING: members share links, the admin approves partners and pays commissions
// =========================================================================
function notifyPartner(db, partner, message) {
  notifyMember(db, { userId: partner.userId, type: 'promo', link: '/affiliate', button: 'Mở trang tiếp thị liên kết', ...message });
}

function sendAffiliateError(res, error) {
  if (!error.affiliate) throw error;
  res.status(error.status).json({ error: error.message });
}

function affiliateView(db, user) {
  const { settings } = affiliateProgram(db);
  const partner = user && findPartner(db, user.id);
  if (!partner) return { settings, partner: null };
  return {
    settings,
    partner,
    summary: partnerSummary(db, partner, countAffiliateClicks().get(partner.code) || 0),
    clicks: listAffiliateClicks(partner.code),
    commissions: partnerCommissions(db, partner),
    payouts: partnerPayouts(db, partner),
  };
}

// Guests get the terms and rates only
app.get('/api/affiliate', (req, res) => {
  const db = loadDb();
  res.json(affiliateView(db, getAuthUser(req, db)));
});

app.post('/api/affiliate/click', createRateLimiter({ max: 60, keyPrefix: 'aff-click' }), (req, res) => {
  const db = loadDb();
  const found = activePartner(db, req.body?.code);
  const { sessionId } = storefrontAttribution(req.body);
  // Partners opening their own link are not visitors
  if (!found || !sessionId || getAuthUser(req, db)?.id === found.user.id) return res.json({ clickId: null });
  const productId = db.products.some((product) => product.id === req.body.productId) ? req.body.productId : '';
  const subId = cleanSubId(req.body.subId);
  res.json({ clickId: recordAffiliateClick({ code: found.partner.code, sessionId, productId, subId }), days: CLICK_DAYS });
});

for (const [method, route, action] of [
  ['post', '/api/affiliate/join', joinProgram],
  ['put', '/api/affiliate/bank', (db, user, body) => updateBank(db, user.id, body)],
  ['post', '/api/affiliate/payouts', (db, user) => requestPayout(db, user.id)],
]) {
  app[method](route, (req, res) => {
    const db = loadDb();
    const user = requireAuth(req, res, db);
    if (!user) return;
    try {
      action(db, user, req.body);
    } catch (error) { return sendAffiliateError(res, error); }
    saveDb(db);
    res.json(affiliateView(db, user));
  });
}

// A partner's caption for one product. It is only text: the partner adds the link and posts it.
app.post('/api/affiliate/caption', async (req, res) => {
  const db = loadDb();
  const user = requireAuth(req, res, db);
  if (!user) return;
  const partner = findPartner(db, user.id);
  if (!partner || !activePartner(db, partner.code)) return res.status(403).json({ error: 'Chỉ cộng tác viên đang hoạt động dùng được chức năng này.' });
  const product = db.products.find((entry) => entry.id === req.body?.productId && !entry.discontinued);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm.' });
  const channel = ['Facebook', 'TikTok', 'Instagram'].includes(req.body?.channel) ? req.body.channel : 'Facebook';
  const details = [product.material && `Chất liệu ${product.material}`, product.fitLabel && `phom ${product.fitLabel}`].filter(Boolean).join(', ');
  res.json(await draftPost(product, channel,
    `Mình vừa chọn được ${product.name}, giá ${product.price.toLocaleString('vi-VN')}đ. ${details ? `${details}. ` : ''}FitMate cho đổi size trong 15 ngày. Link mình để bên dưới nhé.`));
});

function adminAffiliateView(db) {
  const program = affiliateProgram(db);
  const users = new Map((db.users || []).map((user) => [user.id, user]));
  const clicks = countAffiliateClicks();
  const partners = program.partners.map((partner) => {
    const user = users.get(partner.userId);
    return {
      ...partner,
      name: user?.name || 'Tài khoản đã xóa', email: user?.email || '', phone: user?.phone || '',
      summary: partnerSummary(db, partner, clicks.get(partner.code) || 0),
    };
  });
  const names = new Map(partners.map((partner) => [partner.id, partner.name]));
  const orders = (db.orders || []).filter((order) => order.affiliate).slice(0, 200).map((order) => ({
    id: order.id, createdAt: order.createdAt, partnerName: names.get(order.affiliate.partnerId) || '',
    base: order.affiliate.base, direct: order.affiliate.direct, commission: order.affiliate.commission,
    status: commissionStatus(program, order),
  }));
  return {
    settings: program.settings,
    partners,
    payouts: program.payouts.map((payout) => ({ ...payout, partnerName: names.get(payout.partnerId) || '' })),
    orders,
  };
}

app.get('/api/admin/affiliate', (req, res) => {
  const db = loadDb();
  if (requireAdmin(req, res, db)) res.json(adminAffiliateView(db));
});

function affiliateAdminRoute(method, route, action) {
  app[method](route, (req, res) => {
    const db = loadDb();
    const actor = requireAdmin(req, res, db);
    if (!actor) return;
    try {
      action(db, req, actor);
    } catch (error) { return sendAffiliateError(res, error); }
    saveDb(db);
    res.json(adminAffiliateView(db));
  });
}

affiliateAdminRoute('patch', '/api/admin/affiliate/settings', (db, req, actor) => {
  const { enabled, rates, maxPerOrder, holdDays, minPayout } = updateSettings(db, req.body);
  logAudit(db, actor, 'Cập nhật tiếp thị liên kết', enabled ? 'Đang chạy' : 'Tạm dừng',
    `Hoa hồng ${Object.entries(rates).map(([key, rate]) => `${CATEGORY_LABELS[key]} ${rate}%`).join(', ')} · Tối đa ${maxPerOrder.toLocaleString('vi-VN')}đ/đơn · Chờ ${holdDays} ngày · Rút từ ${minPayout.toLocaleString('vi-VN')}đ`);
});

affiliateAdminRoute('put', '/api/admin/affiliate/xtra/:productId', (db, req, actor) => {
  const { product, pct } = setXtra(db, req.params.productId, req.body?.pct);
  logAudit(db, actor, 'Hoa hồng Xtra', product.name, pct > 0 ? `Cộng thêm ${pct}%` : 'Đã bỏ');
});

affiliateAdminRoute('patch', '/api/admin/affiliate/partners/:id', (db, req, actor) => {
  const partner = updatePartner(db, req.params.id, req.body);
  const labels = { active: 'Duyệt đối tác tiếp thị', rejected: 'Từ chối đối tác tiếp thị', paused: 'Tạm dừng đối tác tiếp thị' };
  const { status } = req.body;
  logAudit(db, actor, labels[status], partner.code, partner.note);
  notifyPartner(db, partner, {
    active: { title: 'Tài khoản tiếp thị liên kết đã được mở', body: `Mã của bạn là ${partner.code}. Vào trang Tiếp thị liên kết để lấy link.` },
    rejected: { title: 'Đăng ký tiếp thị liên kết chưa được duyệt', body: partner.note },
    paused: { title: 'Tài khoản tiếp thị liên kết đang tạm dừng', body: partner.note || 'Đơn mới qua link sẽ không được tính hoa hồng.' },
  }[status]);
});

affiliateAdminRoute('post', '/api/admin/affiliate/payouts/:id/resolve', (db, req, actor) => {
  const payout = resolvePayout(db, req.params.id, req.body, actor);
  const partner = affiliateProgram(db).partners.find((entry) => entry.id === payout.partnerId);
  const amount = `${payout.net.toLocaleString('vi-VN')}đ`;
  const paid = payout.status === 'paid';
  logAudit(db, actor, paid ? 'Trả hoa hồng tiếp thị' : 'Từ chối rút hoa hồng', partner.code, `${amount} · ${payout.note}`);
  notifyPartner(db, partner, {
    title: paid ? `FitMate đã chuyển ${amount} hoa hồng` : `Yêu cầu rút ${amount} chưa được chấp nhận`,
    body: paid ? `Mã giao dịch: ${payout.note}` : payout.note,
  });
});

// =========================================================================
// KOL CAMPAIGNS: what hired creators post, what it costs and what it sells
// =========================================================================
const adminKolView = (db) => ({ ...kolView(db, countAffiliateClicksBySubId()), youtubeReady: Boolean(process.env.YOUTUBE_API_KEY) });

function sendKolError(res, error) {
  if (!error.kol) throw error;
  res.status(error.status).json({ error: error.message });
}

app.get('/api/admin/kol', (req, res) => {
  const db = loadDb();
  if (requireAdmin(req, res, db)) res.json(adminKolView(db));
});

function kolRoute(method, route, action) {
  app[method](`/api/admin/kol${route}`, (req, res) => {
    const db = loadDb();
    const actor = requireAdmin(req, res, db);
    if (!actor) return;
    try {
      const [title, target, detail = ''] = action(db, req);
      logAudit(db, actor, title, target, detail);
    } catch (error) { return sendKolError(res, error); }
    saveDb(db);
    res.json(adminKolView(db));
  });
}
const vnd = (amount) => `${amount.toLocaleString('vi-VN')}đ`;

kolRoute('post', '/profiles', (db, req) => ['Thêm KOL', saveKol(db, req.body).name]);
kolRoute('put', '/profiles/:id', (db, req) => ['Sửa hồ sơ KOL', saveKol(db, req.body, req.params.id).name]);
kolRoute('delete', '/profiles/:id', (db, req) => ['Xóa KOL', removeKol(db, req.params.id).name]);

for (const [method, route, title] of [['post', '/campaigns', 'Tạo chiến dịch KOL'], ['put', '/campaigns/:id', 'Sửa chiến dịch KOL']]) {
  kolRoute(method, route, (db, req) => {
    const campaign = saveCampaign(db, req.body, req.params.id);
    return [title, campaign.name, `Ngân sách ${vnd(campaign.budget)}`];
  });
}
kolRoute('delete', '/campaigns/:id', (db, req) => ['Xóa chiến dịch KOL', removeCampaign(db, req.params.id).name]);
kolRoute('put', '/campaigns/:id/members/:kolId', (db, req) => {
  const { campaign, kol, fee, giftCost } = saveMember(db, req.params.id, req.params.kolId, req.body);
  return ['Cập nhật chi phí KOL', campaign.name, `${kol.name} · Phí thuê ${vnd(fee)} · Hàng tặng ${vnd(giftCost)}`];
});
kolRoute('delete', '/campaigns/:id/members/:kolId', (db, req) => {
  const { campaign, kol } = removeMember(db, req.params.id, req.params.kolId);
  return ['Bỏ KOL khỏi chiến dịch', campaign.name, kol.name];
});

kolRoute('post', '/posts', (db, req) => ['Thêm bài đăng KOL', savePost(db, req.body).title]);
kolRoute('put', '/posts/:id', (db, req) => ['Sửa bài đăng KOL', savePost(db, req.body, req.params.id).title]);
kolRoute('delete', '/posts/:id', (db, req) => ['Xóa bài đăng KOL', removePost(db, req.params.id).title]);
kolRoute('post', '/stats', (db, req) => ['Nhập số liệu nhiều bài KOL', `${recordManyStats(db, req.body)} bài`]);
kolRoute('post', '/posts/:id/stats', (db, req) => {
  const post = recordStats(db, req.params.id, req.body);
  return ['Nhập số liệu bài KOL', post.title];
});
kolRoute('delete', '/posts/:id/stats/:date', (db, req) => ['Xóa số liệu bài KOL', removeStats(db, req.params.id, req.params.date).title, req.params.date]);

app.post('/api/admin/kol/youtube', createRateLimiter({ max: 10, windowMs: 60_000, keyPrefix: 'kol-youtube' }), async (req, res) => {
  const before = loadDb();
  if (!requireAdmin(req, res, before)) return;
  if (!process.env.YOUTUBE_API_KEY) return res.status(409).json({ error: 'Chưa có khóa YOUTUBE_API_KEY trên máy chủ. Bạn vẫn nhập tay được.' });
  const ids = [...new Set(youtubePosts(before).map((post) => youtubeId(post.url)))];
  if (!ids.length) return res.status(409).json({ error: 'Chưa có bài YouTube nào có link video.' });
  let found;
  try {
    found = await fetchYoutubeStats(ids, process.env.YOUTUBE_API_KEY);
  } catch (error) { return sendKolError(res, error); }
  // Read again: somebody may have saved something, or signed out, while YouTube was answering
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const sync = applyYoutubeStats(db, found);
  logAudit(db, actor, 'Lấy số liệu YouTube', `${sync.updated} bài`);
  saveDb(db);
  res.json({ ...adminKolView(db), sync });
});

app.post('/api/admin/simulate-quota', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  const udb = getScopedDbForUser(db, actor);
  const { creditBalance, spentVnd } = req.body || {};
  if (typeof creditBalance === 'number') {
    udb.credits.balance = Math.max(0, creditBalance);
  }
  if (typeof spentVnd === 'number') {
    db.aiBudget.spentVnd = Math.max(0, spentVnd);
  }
  saveDb(db);
  res.json({
    credits: udb.credits,
    aiBudget: db.aiBudget,
    budgetPct: Math.min(100, Math.round((db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd) * 100)),
  });
});

app.post('/api/admin/marketing/generate', async (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const { productId, channel } = req.body || {};
  const product = db.products.find((p) => p.id === productId) || db.products[0];
  const ov = computeOutfitValue(product, db.closet, db.profile);

  const looks = Math.max(4, ov.newOutfitsCount);
  const post = await draftPost(product, String(channel || 'Bài Facebook').slice(0, 40),
    `"${product.name}" (${product.price.toLocaleString('vi-VN')}đ) kết hợp ngay với quần áo sẵn có tạo ${looks} outfit hợp gu. Chất liệu ${product.material} thoáng mát, đổi size 15 ngày tại FitMate.`);
  const draft = {
    id: `mkt-${Date.now().toString(36)}`,
    title: post.source === 'ai' ? `${channel || 'Bài đăng'}: ${product.name}` : `${channel || 'Video ngắn'}: 1 ${product.subCategory} – ${looks} cách phối`,
    channel: channel || 'TikTok / Reels Organic',
    sku: product.sku,
    status: 'pending_approval',
    content: `[Bản nháp chờ duyệt] ${post.text}`,
    source: post.source,
    createdAt: new Date().toISOString(),
  };

  // Writing took a while, so the draft is added to the data as it is now
  const marketingDrafts = runInTransaction(() => {
    const fresh = loadDb();
    fresh.marketingDrafts = [draft, ...(fresh.marketingDrafts || [])];
    saveDb(fresh);
    return fresh.marketingDrafts;
  });
  res.status(201).json({ draft, marketingDrafts });
});

app.patch('/api/admin/marketing/:id', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const idx = (db.marketingDrafts || []).findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy bản nháp' });
  db.marketingDrafts[idx] = { ...db.marketingDrafts[idx], status: req.body.status || 'approved' };
  saveDb(db);
  res.json({ draft: db.marketingDrafts[idx], marketingDrafts: db.marketingDrafts });
});

app.post('/api/admin/reset', (req, res) => {
  const db = loadDb();
  const actor = requireAdmin(req, res, db);
  if (!actor) return;
  // Preserve active admin session so resetting demo data doesn't kick the admin out!
  const prevSessions = db.sessions || {};
  const fresh = resetDb();
  fresh.sessions = prevSessions;
  logAudit(fresh, actor, 'Đưa dữ liệu về ban đầu', 'Toàn bộ cửa hàng', 'Xóa đơn, tài khoản và thay đổi phát sinh, nạp lại dữ liệu mẫu');
  saveDb(fresh);
  res.json({ ok: true, productsCount: fresh.products.length });
});

// =========================================================================
// FEATURE A: LIVE QR OUTFIT POLL (SQLite + SSE Real-Time Sync + LAN QR)
// =========================================================================
const pollStreams = new Map();

function getLocalLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

function hydratePoll(poll, products) {
  if (!poll) return null;
  const byId = new Map((products || []).map((p) => [p.id, p]));
  const mapItems = (ids) =>
    (ids || [])
      .map((id) => byId.get(id))
      .filter(Boolean)
      .map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        subCategory: p.subCategory,
        colorLabel: p.colorLabel,
        colorHex: p.colorHex,
        price: p.price,
        originalPrice: p.originalPrice || p.price,
        image: p.images?.[0] || p.image,
        variants: p.variants,
        inStock: isInStock(p),
      }));

  const optionAItems = mapItems(poll.optionAItemIds);
  const optionBItems = mapItems(poll.optionBItemIds);
  const optionATotal = optionAItems.reduce((s, p) => s + Number(p.price || 0), 0);
  const optionBTotal = optionBItems.reduce((s, p) => s + Number(p.price || 0), 0);

  return {
    ...poll,
    optionAItems,
    optionBItems,
    optionATotal,
    optionBTotal,
  };
}

function broadcastPollUpdate(pollId, hydratedPoll) {
  const clients = pollStreams.get(pollId);
  if (!clients || clients.size === 0) return;
  const payload = `data: ${JSON.stringify(hydratedPoll)}\n\n`;
  for (const clientRes of clients) {
    try {
      clientRes.write(payload);
    } catch {
      clients.delete(clientRes);
    }
  }
}

app.get('/api/polls', (req, res) => {
  const db = loadDb();
  const limit = Number(req.query.limit) || 20;
  const polls = listOutfitPolls(limit).map((p) => hydratePoll(p, db.products));
  res.json({ polls, lanIps: getLocalLanIps() });
});

app.get('/api/polls/:id', (req, res) => {
  const db = loadDb();
  let poll = getOutfitPollById(req.params.id);
  // Vercel serverless cold-start resilience: reconstruct shared outfit poll from URL query if container restarted
  if (!poll && typeof req.query.items === 'string' && req.query.items.trim()) {
    const validIds = new Set(db.products.map((p) => p.id));
    const cleanA = [...new Set(req.query.items.split(',').map((s) => s.trim()).filter((id) => validIds.has(id)))];
    const cleanB =
      typeof req.query.itemsB === 'string' && req.query.itemsB.trim()
        ? [...new Set(req.query.itemsB.split(',').map((s) => s.trim()).filter((id) => validIds.has(id)))]
        : [];
    if (cleanA.length > 0) {
      poll = createOutfitPoll({
        id: req.params.id,
        mode: cleanB.length > 0 ? 'compare' : 'single',
        creatorName: typeof req.query.by === 'string' ? req.query.by : 'Thành viên FitMate',
        question: typeof req.query.q === 'string' ? req.query.q : undefined,
        occasion: typeof req.query.occ === 'string' ? req.query.occ : 'Phối đồ FitMate',
        optionALabel: typeof req.query.la === 'string' ? req.query.la : cleanB.length ? 'Bộ A' : 'Bộ phối chia sẻ',
        optionAItemIds: cleanA,
        optionBLabel: typeof req.query.lb === 'string' ? req.query.lb : cleanB.length ? 'Bộ B' : '',
        optionBItemIds: cleanB,
      });
    }
  }
  if (!poll) return res.status(404).json({ error: 'Không tìm thấy trang chia sẻ phối đồ này.' });
  res.json({ poll: hydratePoll(poll, db.products), lanIps: getLocalLanIps() });
});

app.get('/api/polls/:id/stream', (req, res) => {
  const db = loadDb();
  const poll = getOutfitPollById(req.params.id);
  if (!poll) return res.status(404).end();

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const pollId = poll.id;
  if (!pollStreams.has(pollId)) pollStreams.set(pollId, new Set());
  pollStreams.get(pollId).add(res);

  res.write(`data: ${JSON.stringify(hydratePoll(poll, db.products))}\n\n`);
  const heartbeat = setInterval(() => {
    try {
      res.write(': keep-alive\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    pollStreams.get(pollId)?.delete(res);
  });
});

app.post('/api/polls', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const {
    mode,
    question,
    occasion,
    creatorName,
    optionALabel,
    optionAItemIds,
    optionBLabel,
    optionBItemIds,
    previewImage,
  } = req.body || {};

  const validIds = new Set(db.products.map((p) => p.id));
  const cleanA = Array.isArray(optionAItemIds) ? [...new Set(optionAItemIds.filter((id) => validIds.has(id)))] : [];
  const cleanB = Array.isArray(optionBItemIds) ? [...new Set(optionBItemIds.filter((id) => validIds.has(id)))] : [];
  const resolvedMode = mode === 'single' || cleanB.length === 0 ? 'single' : 'compare';

  if (cleanA.length === 0) {
    return res.status(400).json({ error: 'Bộ phối đồ chia sẻ cần có ít nhất 1 sản phẩm hợp lệ.' });
  }
  if (mode === 'compare' && cleanB.length === 0) {
    return res.status(400).json({ error: 'Mỗi bộ phối đồ (Bộ A và Bộ B) cần có ít nhất 1 sản phẩm hợp lệ.' });
  }

  const created = createOutfitPoll({
    mode: resolvedMode,
    creatorName: creatorName || authUser?.name || 'Thành viên FitMate',
    userId: authUser?.id || null,
    question:
      question ||
      (resolvedMode === 'single'
        ? 'Mình vừa phối bộ này trên FitMate, mọi người xem thử và góp ý giúp mình nhé!'
        : 'Mình nên chốt bộ phối đồ nào đẹp hơn?'),
    occasion: occasion || 'Phối đồ hàng ngày',
    optionALabel: optionALabel || (resolvedMode === 'single' ? 'Bộ phối chia sẻ' : 'Bộ A · Lựa chọn 1'),
    optionAItemIds: cleanA,
    optionBLabel: resolvedMode === 'single' ? '' : optionBLabel || 'Bộ B · Lựa chọn 2',
    optionBItemIds: resolvedMode === 'single' ? [] : cleanB,
    previewImage: previewImage || null,
  });

  res.status(201).json({
    poll: hydratePoll(created, db.products),
    lanIps: getLocalLanIps(),
  });
});

app.post('/api/polls/:id/vote', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const { choice, voterKey, voterName, comment } = req.body || {};
  if (!['A', 'B', 'a', 'b'].includes(String(choice || ''))) {
    return res.status(400).json({ error: 'Lựa chọn bình chọn không hợp lệ (chọn A hoặc B).' });
  }

  const updated = voteOutfitPoll(req.params.id, {
    choice: String(choice).toUpperCase(),
    voterKey,
    userId: authUser?.id,
    ip: String(req.ip || req.socket?.remoteAddress || 'local'),
    voterName: voterName || authUser?.name || 'Bạn ẩn danh',
    comment: comment || '',
  });
  if (!updated) return res.status(404).json({ error: 'Không tìm thấy cuộc bình chọn này.' });
  if (updated === 'limit') {
    return res.status(429).json({ error: 'Mạng này đã có quá nhiều lượt bình chọn hôm nay. Bạn đăng nhập để bình chọn nhé.', code: 'POLL_VOTE_LIMIT' });
  }

  const hydrated = hydratePoll(updated, db.products);
  broadcastPollUpdate(updated.id, hydrated);
  res.json({ poll: hydrated });
});

// =========================================================================
// FEATURE C: SMART TRIP PACKER (Weather + Activity + Closet Capsule Engine)
// =========================================================================
app.get('/api/ai/trip-packer/destinations', (_req, res) => {
  res.json({ destinations: Object.values(TRIP_DESTINATIONS) });
});

app.post('/api/ai/trip-packer', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const { destination, days, gender, activities, useCloset } = req.body || {};

  const plan = runTripPacker(
    {
      destination: destination || 'dalat',
      days: Number(days) || 3,
      gender: gender || 'all',
      activities: Array.isArray(activities) && activities.length ? activities : ['cafe_checkin', 'outdoor_explore'],
      useCloset: useCloset !== false,
    },
    onSale(db),
    udb.closet || [],
    udb.profile || null
  );

  res.json(plan);
});

function escapeHtml(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

app.get('/sitemap.xml', (_req, res) => {
  const paths = ['/', '/shop', '/returns', '/privacy', '/terms', ...Object.keys(collections),
    ...onSale(loadDb()).map((product) => '/product/' + encodeURIComponent(product.id))];
  const urls = paths.map((pathname) => '<url><loc>' + escapeHtml(new URL(pathname, siteOrigin).href) + '</loc></url>');
  res.type('application/xml').send('<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.join('') + '</urlset>');
});

if ((process.env.NODE_ENV === 'production' || process.env.SERVE_DIST === '1') && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: '7d' }));
  app.get(/^\/(?!api(?:\/|$)).*/, (req, res) => {
    let html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf-8');
    const pathname = req.path.replace(/\/$/, '') || '/';
    const productMatch = pathname.match(/^\/product\/([^/]+)$/);
    let metadata;
    if (productMatch) {
      let id;
      try { id = decodeURIComponent(productMatch[1]); } catch { return res.sendStatus(400); }
      const product = loadDb().products.find((entry) => entry.id === id || entry.sku === id);
      if (product) metadata = productMetadata(product.discontinued ? withoutStock(product) : product, siteOrigin, req.query.color);
      else res.status(404);
    } else if (Object.hasOwn(collections, pathname)) {
      const collection = collections[pathname];
      metadata = { title: collection.title + ' | FitMate', description: collection.description };
    }
    if (metadata?.title) html = html.replace(/<title>.*?<\/title>/, () => '<title>' + escapeHtml(metadata.title) + '</title>');
    if (metadata?.description) {
      html = html.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, () =>
        '<meta name="description" content="' + escapeHtml(metadata.description.slice(0, 180)) + '" />');
    }
    const tags = ['<link rel="canonical" href="' + escapeHtml(metadata?.canonical || new URL(pathname, siteOrigin).href) + '" />'];
    for (const [property, value] of Object.entries({
      'og:type': productMatch ? 'product' : undefined,
      'og:title': metadata?.title,
      'og:description': metadata?.description?.slice(0, 180),
      'og:image': metadata?.image,
    })) {
      if (value) tags.push('<meta property="' + property + '" content="' + escapeHtml(value) + '" />');
    }
    if (metadata?.structuredData) {
      const json = JSON.stringify(metadata.structuredData).replace(/</g, '\\u003c');
      tags.push('<script id="product-schema" type="application/ld+json">' + json + '</script>');
    }
    html = html.replace('</head>', () => tags.join('\n') + '\n</head>');
    res.set('Cache-Control', 'no-cache').type('html').send(html);
  });
}

export function startServer() {
  // Settings typed into .env.local on this computer, such as the shop's Gmail. Real environment variables win.
  const envFile = path.resolve(__dirname, '..', '.env.local');
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  try {
    loadDb();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
  startBackups();
  reportEmailStatus();
  return app.listen(PORT, () => {
    const info = getStorageInfo();
    console.log('FitMate API Server running at http://localhost:' + PORT + ' [' + info.engine + ']');
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) startServer();

export default app;
