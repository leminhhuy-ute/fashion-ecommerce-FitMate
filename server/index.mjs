import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  loadDb,
  saveDb,
  resetDb,
  withDbTransaction,
  getStorageInfo,
  appendInventoryLedger,
  listInventoryLedger,
  getUserState,
  getScopedDbForUser,
  checkSqliteRateLimit,
  getEmailsFromOutbox,
  listOutfitPolls,
  getOutfitPollById,
  createOutfitPoll,
  voteOutfitPoll,
  hashPassword,
  verifyPassword,
} from './data/store.mjs';
import { sendOrderConfirmationEmail } from './services/mailer.mjs';
import { COLOR_PALETTE, LOOK_FINDER_PRESETS, INITIAL_CLOSET } from './data/seedData.mjs';
import { runPhotoVirtualTryOn } from './ai/photoTryOn.mjs';
import { getActiveGeminiConfig, saveGeminiConfig, probeGeminiKeyLive } from './ai/geminiTryOn.mjs';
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
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

// Persistent SQLite Sliding-Window Rate Limiter for sensitive endpoints (Auth / Orders / AI)
function createRateLimiter({ max = 60, windowMs = 60_000, keyPrefix = 'api' }) {
  return (req, res, next) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
    const bucketKey = `${keyPrefix}:${ip}`;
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
app.use('/api/auth', createRateLimiter({ max: 60, windowMs: 60_000, keyPrefix: 'auth' }));
app.use('/api/ai', createRateLimiter({ max: 90, windowMs: 60_000, keyPrefix: 'ai' }));
app.use('/api/orders', createRateLimiter({ max: 80, windowMs: 60_000, keyPrefix: 'orders' }));

app.get('/api/meta', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  res.json({
    brand: 'FitMate',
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
  if (!token || !db.sessions) return null;
  const sess = db.sessions[token];
  if (!sess) return null;
  const exp = Number(sess.expiresAt) || 0;
  if (exp > 0 && exp <= Date.now()) {
    delete db.sessions[token];
    saveDb(db);
    return null;
  }
  return (db.users || []).find((u) => u.id === sess.userId) || null;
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
  return user;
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
  return user;
}

function logAudit(db, actor, action, target, detail) {
  db.auditLogs = db.auditLogs || [];
  db.auditLogs.unshift({
    id: `aud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    actorName: actor?.name || 'Hệ thống',
    actorRole: actor?.role || 'system',
    action,
    target,
    detail,
    createdAt: new Date().toISOString(),
  });
  db.auditLogs = db.auditLogs.slice(0, 80);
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
  db.notifications = db.notifications.slice(0, 60);
}

function normalizePhone(p) {
  return String(p || '').replace(/\D+/g, '');
}

function canUserAccessOrder(user, order) {
  if (!user || !order) return false;
  if (user.role === 'admin' || user.role === 'staff') return true;
  if (order.userId && order.userId === user.id) return true;
  const uEmail = String(user.email || '').trim().toLowerCase();
  const oEmail = String(order.customer?.email || '').trim().toLowerCase();
  if (uEmail && oEmail && uEmail === oEmail) return true;
  const uPhone = normalizePhone(user.phone);
  const oPhone = normalizePhone(order.customer?.phone);
  if (uPhone.length >= 9 && uPhone === oPhone) return true;
  return false;
}

function issueSession(db, user, ttlMs = SESSION_TTL_MS) {
  const token = crypto.randomBytes(24).toString('hex');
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
  return res.json({ user: sanitizeUser(user), credits: userState.credits });
});

app.post('/api/auth/register', (req, res) => {
  const db = loadDb();
  const { name, phone, email, password, acceptPrivacy } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanPhone = String(phone || '').replace(/\s+/g, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPass = String(password || '');

  if (cleanName.length < 2) {
    return res.status(400).json({ error: 'Vui lòng nhập họ và tên (tối thiểu 2 ký tự).' });
  }
  if (!/^[0-9+]{9,12}$/.test(cleanPhone)) {
    return res.status(400).json({ error: 'Số điện thoại không hợp lệ (cần 9–11 chữ số).' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Địa chỉ email không hợp lệ.' });
  }
  if (cleanPass.length < 6) {
    return res.status(400).json({ error: 'Mật khẩu cần tối thiểu 6 ký tự.' });
  }
  if (acceptPrivacy === false) {
    return res.status(400).json({ error: 'Vui lòng đồng ý với chính sách bảo mật của FitMate.' });
  }

  db.users = db.users || [];
  const exists = db.users.find((u) => u.email.toLowerCase() === cleanEmail || u.phone === cleanPhone);
  if (exists) {
    return res.status(409).json({ error: 'Email hoặc số điện thoại này đã được đăng ký. Bạn hãy đăng nhập nhé!' });
  }

  const newUser = {
    id: `usr-${Date.now().toString(36)}`,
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
  const phoneClean = idClean.replace(/\s+/g, '');
  const pass = String(password || '');

  if (!idClean || !pass) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Email/SĐT và mật khẩu.' });
  }

  const user = (db.users || []).find(
    (u) => u.email.toLowerCase() === idClean || u.phone.replace(/\s+/g, '') === phoneClean
  );
  if (!user || !verifyPassword(pass, user.passwordHash)) {
    return res.status(401).json({ error: 'Email/SĐT hoặc mật khẩu chưa chính xác. Thử demo: minhkhoi@fitmate.vn / 123456.' });
  }

  const userState = getUserState(db, user);
  const token = issueSession(db, user);
  saveDb(db);

  return res.json({
    token,
    user: sanitizeUser(user),
    credits: userState.credits,
  });
});

app.post('/api/auth/oauth-demo', (req, res) => {
  const db = loadDb();
  const { provider } = req.body || {};
  const label = provider === 'zalo' ? 'Zalo' : provider === 'facebook' ? 'Facebook' : 'Google';
  const user = (db.users || [])[0];
  if (!user) return res.status(500).json({ error: 'Không tìm thấy tài khoản demo' });
  const userState = getUserState(db, user);
  const token = issueSession(db, user);
  saveDb(db);
  return res.json({
    token,
    user: sanitizeUser(user),
    credits: userState.credits,
    message: `Đã đăng nhập nhanh qua ${label} (${user.name} · ${user.tier}).`,
  });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  if (!identifier) {
    return res.status(400).json({ error: 'Vui lòng nhập Email hoặc Số điện thoại đã đăng ký.' });
  }
  return res.json({
    ok: true,
    message: `Đã gửi mã khôi phục mật khẩu (mô phỏng) tới "${identifier}". Với tài khoản demo, mật khẩu mặc định là 123456.`,
  });
});

app.post('/api/auth/logout', (req, res) => {
  const db = loadDb();
  const token = getBearerToken(req);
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
  if (String(newPassword || '').length < 6) {
    return res.status(400).json({ error: 'Mật khẩu mới cần tối thiểu 6 ký tự.' });
  }
  authUser.passwordHash = hashPassword(String(newPassword));
  saveDb(db);
  return res.json({ ok: true, message: 'Đổi mật khẩu tài khoản thành công!' });
});

// PRODUCTS
app.get('/api/products', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const includeOutfitValue = req.query.outfitValue !== 'false';
  const enriched = db.products.map((p) => ({
    ...p,
    totalStock: getTotalStock(p),
    inStock: isInStock(p),
    personalFit: computePersonalFitScore(p, udb.profile),
    outfitValue: includeOutfitValue ? computeOutfitValue(p, udb.closet, udb.profile) : undefined,
  }));
  res.json({ products: enriched });
});

// NATURAL-LANGUAGE SMART SEARCH (e.g., "áo nam đi biển dưới 350k", "đồ nữ công sở ống rộng")
app.get('/api/products/smart-search', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const q = String(req.query.q || '').trim();
  const result = runSmartNaturalSearch(q, db.products, udb.profile);
  const enriched = result.products.map((p) => ({
    ...p,
    totalStock: getTotalStock(p),
    inStock: isInStock(p),
    personalFit: computePersonalFitScore(p, udb.profile),
    outfitValue: computeOutfitValue(p, udb.closet, udb.profile),
  }));
  res.json({
    query: result.query,
    chips: result.chips,
    total: result.total,
    products: enriched,
  });
});

function buildSeededReviewsForProduct(product) {
  const numHash = Array.from(String(product.id || 'p1')).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const isFemale = product.gender === 'nu';
  const isShoe = product.category === 'footwear';
  const isAcc = product.category === 'accessory';
  const availSizes = (product.variants || []).map((v) => v.size);
  const pickSize = (idx) => availSizes[idx % Math.max(1, availSizes.length)] || 'M';

  const matClean = String(product.material || 'mềm thoáng').replace(/^vải\s+/i, '');
  const malePool = [
    { author: 'Tuấn Kiệt', heightCm: 173, weightKg: 65, sizeIdx: 1, fit: 'perfect', rating: 5, comment: `Vải ${matClean}, đứng phom đẹp đúng như ảnh shop chụp. Mặc đi học hay đi làm đều hợp.` },
    { author: 'Hoàng Nam', heightCm: 177, weightKg: 72, sizeIdx: 2, fit: 'perfect', rating: 5, comment: 'Đường may chắc chắn, màu thực tế ngoài đời rất ưng. Đã thử ghép đồ trực tuyến trước khi đặt nên chọn đúng phom luôn.' },
    { author: 'Đức Minh', heightCm: 168, weightKg: 60, sizeIdx: 0, fit: 'relaxed' === product.fit ? 'loose' : 'perfect', rating: 5, comment: 'Giao hàng nhanh, đóng gói hộp chỉn chu. Tư vấn size theo chiều cao cân nặng rất chuẩn.' },
    { author: 'Gia Huy', heightCm: 175, weightKg: 70, sizeIdx: 2, fit: 'perfect', rating: 4, comment: 'Chất lượng vượt tầm giá so với mấy chỗ từng mua, giặt máy không bị nhăn hay xù lông.' },
  ];
  const femalePool = [
    { author: 'Thảo Vy', heightCm: 162, weightKg: 49, sizeIdx: 0, fit: 'perfect', rating: 5, comment: `Phom lên dáng cực xinh, chất ${matClean} mặc cả ngày không bí. Rất đáng tiền!` },
    { author: 'Khánh Linh', heightCm: 165, weightKg: 53, sizeIdx: 1, fit: 'perfect', rating: 5, comment: 'Màu sắc nhã nhặn tôn da, dễ phối với quần ống suông hoặc chân váy có sẵn trong tủ đồ.' },
    { author: 'Ngọc Ánh', heightCm: 158, weightKg: 46, sizeIdx: 0, fit: 'loose', rating: 5, comment: 'Shop đóng gói thơm tho sạch sẽ, mặc thử trên phòng thử đồ AI thấy hợp nên chốt luôn không thất vọng.' },
    { author: 'Bảo Trân', heightCm: 167, weightKg: 55, sizeIdx: 1, fit: 'perfect', rating: 4, comment: 'Đường kim mũi chỉ tỉ mỉ, cúc áo và cổ may rất khéo. Sẽ ủng hộ FitMate thêm.' },
  ];

  const pool = isFemale ? femalePool : malePool;
  const start = numHash % pool.length;
  const realPhoto = (Array.isArray(product.images) && product.images[1]) || product.image || null;
  return [0, 1, 2].map((offset) => {
    const t = pool[(start + offset) % pool.length];
    const dayOffset = (offset + 1) * 4 + (numHash % 5);
    return {
      id: `seed-rev-${product.id}-${offset}`,
      author: t.author,
      rating: t.rating,
      fit: t.fit === 'loose' ? 'loose' : 'perfect',
      purchasedSize: pickSize(t.sizeIdx),
      heightCm: isAcc ? undefined : t.heightCm,
      weightKg: isAcc ? undefined : t.weightKg,
      comment: isShoe
        ? 'Đế êm chân, đi cả ngày không mỏi. Chọn đúng bảng quy đổi cm bàn chân của FitMate là vừa khít.'
        : t.comment,
      photos: offset === 0 && realPhoto ? [realPhoto] : [],
      verifiedPurchase: true,
      createdAt: new Date(Date.now() - dayOffset * 86400000).toISOString(),
    };
  });
}

function buildMixAndMatchSet(product, allProducts) {
  const sameGenderOk = (cand) => {
    if (product.gender === 'nam') return cand.gender !== 'nu';
    if (product.gender === 'nu') return cand.gender !== 'nam';
    return true;
  };
  const scoreCandidate = (cand) => {
    let sc = 0;
    const sharedStyles = (cand.styles || []).filter((s) => (product.styles || []).includes(s)).length;
    const sharedOcc = (cand.occasions || []).filter((o) => (product.occasions || []).includes(o)).length;
    sc += sharedStyles * 3 + sharedOcc * 2;
    if (['black', 'white', 'beige', 'cream', 'indigo', 'charcoal'].includes(cand.color)) sc += 2;
    if (cand.color !== product.color) sc += 1.5;
    return sc;
  };

  const neededCats =
    product.category === 'bottom'
      ? ['top', 'footwear', 'accessory']
      : product.category === 'footwear'
      ? ['top', 'bottom', 'accessory']
      : product.category === 'accessory'
      ? ['top', 'bottom', 'footwear']
      : ['bottom', 'footwear', 'accessory'];

  const picked = [];
  for (const cat of neededCats) {
    const cands = allProducts
      .filter((p) => p.id !== product.id && p.category === cat && isInStock(p) && sameGenderOk(p))
      .sort((a, b) => scoreCandidate(b) - scoreCandidate(a));
    if (cands[0]) {
      picked.push({
        ...cands[0],
        totalStock: getTotalStock(cands[0]),
        inStock: true,
      });
    }
  }
  return picked.slice(0, 2);
}

app.get('/api/products/:id', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const product = db.products.find((p) => p.id === req.params.id || p.sku === req.params.id);
  if (!product) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });

  const outfitValue = computeOutfitValue(product, udb.closet, udb.profile);
  const sizeAdvice = adviseSize(product, udb.profile.measurements);
  let compareCandidate = null;
  if (product.id === 'prod-02') {
    compareCandidate = db.products.find((p) => p.id === 'prod-03') || db.products.find((p) => p.id === 'prod-01');
  } else if (product.id === 'prod-01' || product.id === 'prod-03') {
    compareCandidate = db.products.find((p) => p.id === 'prod-02');
  } else {
    compareCandidate = db.products.find((p) => p.category === product.category && p.id !== product.id && isInStock(p));
  }

  const comparison = compareCandidate ? compareOutfitValue(product, compareCandidate, udb.closet, udb.profile) : null;

  const customReviews = (db.productReviews && db.productReviews[product.id]) || [];
  const mod = db.reviewModeration || { replies: {}, hiddenIds: [] };
  const hiddenSet = new Set(mod.hiddenIds || []);
  const reviews = [...customReviews, ...buildSeededReviewsForProduct(product)]
    .filter((r) => !hiddenSet.has(r.id))
    .map((r) => ({
      ...r,
      adminReply: mod.replies?.[r.id] || null,
    }));
  const totalRevs = Math.max(1, reviews.length);
  const fitCounts = { tight: 0, perfect: 0, loose: 0 };
  for (const r of reviews) {
    fitCounts[r.fit === 'tight' ? 'tight' : r.fit === 'loose' ? 'loose' : 'perfect'] += 1;
  }
  const fitBreakdown = {
    tightPct: Math.round((fitCounts.tight / totalRevs) * 100),
    perfectPct: Math.round((fitCounts.perfect / totalRevs) * 100),
    loosePct: Math.max(0, 100 - Math.round((fitCounts.tight / totalRevs) * 100) - Math.round((fitCounts.perfect / totalRevs) * 100)),
  };
  const mixAndMatch = buildMixAndMatchSet(product, db.products);

  res.json({
    product: {
      ...product,
      totalStock: getTotalStock(product),
      inStock: isInStock(product),
      personalFit: computePersonalFitScore(product, udb.profile),
    },
    outfitValue,
    sizeAdvice,
    comparison,
    reviews,
    fitBreakdown,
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

  const hasPurchased = (db.orders || []).some((o) =>
    (o.items || []).some((it) => it.productId === req.params.id)
  );

  const newReview = {
    id: `rev-${Date.now().toString(36)}`,
    author: cleanAuthor,
    rating: numRating,
    fit: cleanFit,
    purchasedSize: String(purchasedSize || 'M'),
    heightCm: heightCm ? Math.max(130, Math.min(210, Number(heightCm))) : undefined,
    weightKg: weightKg ? Math.max(35, Math.min(140, Number(weightKg))) : undefined,
    comment: cleanComment.slice(0, 400),
    photos: cleanPhotos,
    verifiedPurchase: hasPurchased,
    createdAt: new Date().toISOString(),
  };

  db.productReviews[req.params.id].unshift(newReview);
  const prod = db.products[idx];
  const prevCount = prod.reviewCount || 3;
  const prevRating = prod.rating || 4.9;
  prod.reviewCount = prevCount + 1;
  prod.rating = Number((((prevRating * prevCount) + numRating) / prod.reviewCount).toFixed(1));
  saveDb(db);

  const allReviews = [...db.productReviews[req.params.id], ...buildSeededReviewsForProduct(prod)];
  const totalRevs = Math.max(1, allReviews.length);
  const fitCounts = { tight: 0, perfect: 0, loose: 0 };
  for (const r of allReviews) {
    fitCounts[r.fit === 'tight' ? 'tight' : r.fit === 'loose' ? 'loose' : 'perfect'] += 1;
  }
  const tightPct = Math.round((fitCounts.tight / totalRevs) * 100);
  const perfectPct = Math.round((fitCounts.perfect / totalRevs) * 100);
  const fitBreakdown = {
    tightPct,
    perfectPct,
    loosePct: Math.max(0, 100 - tightPct - perfectPct),
  };
  return res.status(201).json({
    review: newReview,
    reviews: allReviews,
    fitBreakdown,
    rating: prod.rating,
    reviewCount: prod.reviewCount,
  });
});

app.post('/api/products/:id/restock-alert', (req, res) => {
  const db = loadDb();
  const prod = db.products.find((p) => p.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Không tìm thấy sản phẩm' });
  const { size, color, contact } = req.body || {};
  const cleanContact = String(contact || '').trim();
  if (cleanContact.length < 6) {
    return res.status(400).json({ error: 'Vui lòng nhập SĐT hoặc Email hợp lệ để nhận thông báo.' });
  }
  db.restockAlerts = db.restockAlerts || [];
  db.restockAlerts.unshift({
    id: `rst-${Date.now().toString(36)}`,
    productId: prod.id,
    sku: prod.sku,
    productName: prod.name,
    size: String(size || 'M'),
    color: String(color || prod.colorLabel || ''),
    contact: cleanContact,
    createdAt: new Date().toISOString(),
  });
  saveDb(db);
  return res.status(201).json({
    ok: true,
    message: `Đã đăng ký báo hàng cho ${prod.name} (Size ${size || 'M'}) qua ${cleanContact}!`,
  });
});

app.post('/api/products', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const body = req.body || {};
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

  const newProduct = {
    id,
    sku: body.sku || `FM-NEW-${Math.floor(100 + Math.random() * 899)}`,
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
    originalPrice: Number(body.originalPrice) || Math.round((Number(body.price) || 299000) * 1.2),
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
    patch.featured !== undefined;
  if (isPriceOrMetaEdit && actor.role !== 'admin') {
    return res.status(403).json({ error: 'Nhân viên chỉ được cập nhật số lượng tồn kho, không thể thay đổi giá bán.' });
  }

  const updated = {
    ...current,
    ...(patch.name !== undefined ? { name: String(patch.name).trim() } : {}),
    ...(patch.price !== undefined ? { price: Math.max(10000, Number(patch.price)) } : {}),
    ...(patch.originalPrice !== undefined ? { originalPrice: Math.max(10000, Number(patch.originalPrice)) } : {}),
    ...(patch.variants !== undefined ? { variants: patch.variants } : {}),
    ...(patch.badge !== undefined ? { badge: patch.badge || null } : {}),
    ...(patch.featured !== undefined ? { featured: Boolean(patch.featured) } : {}),
  };

  if (patch.variants && Array.isArray(updated.colorOptions) && updated.colorOptions.length > 0) {
    updated.colorOptions = updated.colorOptions.map((opt, i) =>
      i === 0 && (!opt.linkedProductId || opt.linkedProductId === updated.id)
        ? { ...opt, variants: structuredClone(patch.variants) }
        : opt
    );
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
  const { label, recipientName, phone, province, district, ward, streetLine, isDefault } = req.body || {};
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
    district: String(district || 'Quận 1'),
    ward: String(ward || 'Phường Bến Thành'),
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
app.get('/api/vouchers', (_req, res) => {
  const db = loadDb();
  const activeVouchers = (db.vouchers || []).filter((v) => v.active);
  res.json({ vouchers: activeVouchers });
});

app.post('/api/admin/vouchers', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const { code, title, description, type, value, minSubtotal, minItems, memberOnly, badge } = req.body || {};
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
    active: true,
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

// AI & HYBRID ROUTER (Per-User Scoped — Stage 1 SQL Pre-Filter -> Stage 2 AI Outfit Composer)
app.post('/api/ai/stylist', async (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  db.telemetry.stylistSessions += 1;
  db.aiBudget.tier2Count += 1;
  const result = await runHybridAiStylist(req.body || {}, db.products, udb.closet, udb.profile);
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
        sizes: (p.variants || []).filter((v) => v.stock > 0).map((v) => v.size),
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
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const out = await runHybridAssistant(req.body?.message || '', udb, {
    imageDataUrl: req.body?.imageDataUrl || null,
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
  const result = compareOutfitValue(prodA, prodB, udb.closet, udb.profile);
  res.json(result);
});

app.post('/api/ai/capsule', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  db.telemetry.capsuleGenerated += 1;
  saveDb(db);
  const result = buildCapsuleWardrobe(req.body || {}, db.products, udb.closet, udb.profile);
  res.json(result);
});

app.post('/api/ai/look-finder', (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  db.telemetry.lookFinderSearches += 1;
  saveDb(db);
  const result = runLookFinder(req.body || {}, db.products, udb.profile);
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
  const db = loadDb();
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

app.post('/api/telemetry', (req, res) => {
  const db = loadDb();
  const { event, productId } = req.body || {};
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
  const rawQ = String(req.query.q || '').trim();
  if (rawQ.length < 6) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ Mã đơn hàng (VD: FM-261124-001) hoặc Số điện thoại nhận hàng.' });
  }
  const qLower = rawQ.toLowerCase();
  const qDigits = normalizePhone(rawQ);
  const matches = (db.orders || []).filter((o) => {
    if (String(o.id || '').toLowerCase() === qLower) return true;
    const oDigits = normalizePhone(o.customer?.phone);
    if (qDigits.length >= 9 && oDigits === qDigits) return true;
    return false;
  });
  return res.json({ orders: matches });
});

// SANDBOX PAYMENT GATEWAY (VNPay / MoMo Interactive Test Card + OTP 123456)
app.post('/api/payments/sandbox/init', (req, res) => {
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
    testCredentials: {
      bank: cleanProvider === 'MOMO' ? 'Ví MoMo Test Sandbox' : 'NCB Sandbox Bank',
      cardNo: cleanProvider === 'MOMO' ? '0908662418' : '9704198526191432198',
      holder: 'NGUYEN VAN A',
      otp: '123456',
    },
  });
});

app.post('/api/payments/sandbox/verify', (req, res) => {
  const db = loadDb();
  const { sessionId, otp, cardNo } = req.body || {};
  const sess = db.sandboxPayments && sessionId ? db.sandboxPayments[sessionId] : null;
  if (!sess) {
    return res.status(404).json({ error: 'Phiên thanh toán Sandbox không tồn tại hoặc đã hết hạn.' });
  }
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
  const transactionRef = `${sess.provider === 'MOMO' ? 'MOMO' : 'VNP'}-${Date.now().toString().slice(-8)}`;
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

app.post('/api/orders', async (req, res) => {
  const db = loadDb();
  const authUser = getAuthUser(req, db);
  const udb = getScopedDbForUser(db, authUser);
  const {
    customer,
    items,
    paymentMethod,
    transactionRef = null,
    promoCode,
    source,
    deliveryMethod = 'shipping',
    shippingSpeed = 'standard',
    pickupStore = null,
    usePoints = 0,
    giftWrap = false,
    giftMessage = '',
    vatInvoice = null,
  } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Giỏ hàng đang trống. Vui lòng chọn sản phẩm trước khi đặt hàng.' });
  }

  function resolveProductColorOption(product, item) {
    const localOpts = (product.colorOptions || []).filter(
      (o) => !o.linkedProductId || o.linkedProductId === product.id
    );
    if (localOpts.length === 0) return null;
    if (item.colorSlug) {
      const bySlug = localOpts.find((o) => o.slug === item.colorSlug);
      if (bySlug) return bySlug;
    }
    if (item.color) {
      const byLabel = localOpts.find((o) => o.label.toLowerCase() === String(item.color).toLowerCase());
      if (byLabel) return byLabel;
    }
    return localOpts[0];
  }

  // Aggregate quantities across duplicate productId+color+size lines before stock validation
  const requestedByKey = new Map();
  for (const item of items) {
    const prod = db.products.find((p) => p.id === item.productId);
    const opt = prod ? resolveProductColorOption(prod, item) : null;
    const colorToken = opt ? opt.slug : item.colorSlug || item.color || 'default';
    const key = `${item.productId}::${colorToken}::${item.size}`;
    requestedByKey.set(key, (requestedByKey.get(key) || 0) + Math.max(1, Number(item.quantity) || 1));
  }

  const verifiedItems = [];
  for (const item of items) {
    const product = db.products.find((p) => p.id === item.productId);
    if (!product) return res.status(400).json({ error: `Sản phẩm ${item.name} không tồn tại` });
    const colorOpt = resolveProductColorOption(product, item);
    const variantPool = colorOpt?.variants?.length ? colorOpt.variants : product.variants;
    const variant = variantPool.find((v) => v.size === item.size);
    const qty = Math.max(1, Number(item.quantity) || 1);
    const colorToken = colorOpt ? colorOpt.slug : item.colorSlug || item.color || 'default';
    const totalReqForVariant = requestedByKey.get(`${item.productId}::${colorToken}::${item.size}`) || qty;
    const chosenColorLabel = colorOpt?.label || item.color || variant?.color || product.colorLabel;
    if (!variant || variant.stock < totalReqForVariant) {
      return res.status(400).json({
        error: `${product.name} (${chosenColorLabel} · Size ${item.size}) hiện chỉ còn ${variant ? variant.stock : 0} sản phẩm trong kho.`,
      });
    }
    verifiedItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      size: variant.size,
      color: chosenColorLabel,
      colorSlug: colorOpt?.slug || item.colorSlug || undefined,
      price: product.price,
      costPrice: product.costPrice,
      quantity: qty,
      image: colorOpt?.image || item.image || product.image,
      category: product.category,
      subCategory: product.subCategory,
      colorKey: colorOpt?.colorKey || product.color,
      colorHex: colorOpt?.hex || item.colorHex || product.colorHex,
      styles: product.styles,
      occasions: product.occasions,
    });
  }

  const code = (promoCode || '').trim().toUpperCase();
  const activeVouchers = (db.vouchers || []).filter((v) => v.active);
  const matchedVoucher = code ? activeVouchers.find((v) => v.code === code) : null;
  const matchedReferrer =
    code && !matchedVoucher && code.startsWith('REF-')
      ? (db.users || []).find((u) => u.referralCode === code)
      : null;

  if (code && !matchedVoucher && !matchedReferrer) {
    return res.status(400).json({
      error: `Mã giảm giá "${promoCode}" không hợp lệ hoặc đã hết hạn.`,
    });
  }
  if (matchedVoucher?.memberOnly && !authUser) {
    return res.status(401).json({
      code: 'AUTH_REQUIRED',
      error: `Mã ${matchedVoucher.code} là đặc quyền dành riêng cho thành viên FitClub. Vui lòng đăng nhập hoặc chọn mã công khai khác.`,
    });
  }

  for (const vi of verifiedItems) {
    const product = db.products.find((p) => p.id === vi.productId);
    const localOpts = (product.colorOptions || []).filter(
      (o) => !o.linkedProductId || o.linkedProductId === product.id
    );
    const matchedOptIdx = localOpts.findIndex(
      (o) => (vi.colorSlug && o.slug === vi.colorSlug) || o.label === vi.color
    );
    if (matchedOptIdx >= 0 && localOpts[matchedOptIdx].variants) {
      const optVar = localOpts[matchedOptIdx].variants.find((v) => v.size === vi.size);
      if (optVar) optVar.stock = Math.max(0, optVar.stock - vi.quantity);
      if (matchedOptIdx === 0) {
        const baseVar = product.variants.find((v) => v.size === vi.size);
        if (baseVar) baseVar.stock = Math.max(0, baseVar.stock - vi.quantity);
      }
    } else {
      const baseVar = product.variants.find((v) => v.size === vi.size);
      if (baseVar) baseVar.stock = Math.max(0, baseVar.stock - vi.quantity);
    }
    product.soldCount = (product.soldCount || 0) + vi.quantity;
    if (getTotalStock(product) === 0) product.badge = 'Hết hàng';
  }

  const subtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  let discount = 0;
  if (matchedVoucher) {
    const meetsMinSubtotal = subtotal >= (matchedVoucher.minSubtotal || 0);
    const meetsMinItems = verifiedItems.length >= (matchedVoucher.minItems || 1);
    if (meetsMinSubtotal && meetsMinItems) {
      if (matchedVoucher.type === 'fixed') discount = matchedVoucher.value;
      else if (matchedVoucher.type === 'percent') discount = Math.round((subtotal * matchedVoucher.value) / 100);
    }
  } else if (matchedReferrer) {
    discount = 50000;
    const refState = getUserState(db, matchedReferrer);
    refState.credits.loyaltyPoints = (Number(refState.credits.loyaltyPoints) || 0) + 500;
    refState.pointsHistory = refState.pointsHistory || [];
    refState.pointsHistory.unshift({
      id: `ph-${Date.now().toString(36)}`,
      delta: 500,
      reason: `Thưởng giới thiệu bạn bè (${code})`,
      createdAt: new Date().toISOString(),
    });
    pushNotification(db, {
      userId: matchedReferrer.id,
      type: 'points',
      title: '+500 FitPoint thưởng giới thiệu bạn bè!',
      body: `Một người bạn vừa đặt hàng bằng mã ${code} của bạn.`,
      link: '/account',
    });
  } else if (verifiedItems.length >= 2) {
    discount = Math.round(subtotal * 0.05);
  }

  // FitPoint Cashback Redemption (1 FitPoint = 100đ, max 20% subtotal) — strictly per user!
  const availPts = authUser ? Math.max(0, Number(udb.credits?.loyaltyPoints) || 0) : 0;
  const maxRedeemPts = Math.floor((subtotal * 0.2) / 100);
  const pointsUsed = authUser && Number(usePoints) > 0 ? Math.min(availPts, maxRedeemPts, Math.floor(Number(usePoints))) : 0;
  const pointsDiscount = pointsUsed * 100;
  if (pointsUsed > 0 && udb.credits) {
    udb.credits.loyaltyPoints = Math.max(0, udb.credits.loyaltyPoints - pointsUsed);
  }

  const isPickup = deliveryMethod === 'pickup';
  const isExpress2h = !isPickup && shippingSpeed === 'express_2h';
  const shippingFee = isPickup
    ? 0
    : isExpress2h
    ? 35000
    : matchedVoucher?.type === 'freeship' || subtotal >= 399000
    ? 0
    : 25000;
  const giftFee = giftWrap ? (availPts >= 250 ? 0 : 25000) : 0;
  const total = Math.max(0, subtotal - discount - pointsDiscount + shippingFee + giftFee);

  const now = new Date();
  const orderId = `FM-${now.getFullYear().toString().slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(db.orders.length + 1).padStart(3, '0')}`;

  const cleanVat =
    vatInvoice && vatInvoice.companyName && vatInvoice.taxId
      ? {
          companyName: String(vatInvoice.companyName).trim().slice(0, 120),
          taxId: String(vatInvoice.taxId).trim().slice(0, 30),
          email: String(vatInvoice.email || customer?.email || '').trim().slice(0, 80),
        }
      : null;

  const isOnlineMethod = paymentMethod && paymentMethod !== 'COD';
  const order = {
    id: orderId,
    userId: authUser ? authUser.id : null,
    createdAt: now.toISOString(),
    deliveryMethod: isPickup ? 'pickup' : 'shipping',
    shippingSpeed: isPickup ? 'standard' : isExpress2h ? 'express_2h' : 'standard',
    pickupStore: isPickup ? (pickupStore || 'FitMate Store Sài Gòn — 124 Nguyễn Trãi, P. Bến Thành, Quận 1, TP.HCM') : null,
    customer: {
      name: customer?.name || udb.profile.name || 'Khách hàng FitMate',
      phone: customer?.phone || '0909 000 123',
      email: customer?.email || 'khachhang@fitmate.vn',
      address: isPickup
        ? `[Nhận tại cửa hàng] ${pickupStore || 'FitMate Store Sài Gòn — 124 Nguyễn Trãi, P. Bến Thành, Quận 1, TP.HCM'}`
        : customer?.address || 'TP. Hồ Chí Minh',
    },
    items: verifiedItems,
    subtotal,
    discount,
    promoCode: code || undefined,
    pointsUsed,
    pointsDiscount,
    giftWrap: Boolean(giftWrap),
    giftFee,
    giftMessage: giftWrap ? String(giftMessage || '').trim().slice(0, 200) : '',
    vatInvoice: cleanVat,
    shippingFee,
    total,
    paymentMethod: paymentMethod || 'COD',
    transactionRef: transactionRef ? String(transactionRef).slice(0, 48) : null,
    paymentStatus: isOnlineMethod && transactionRef ? 'paid' : isOnlineMethod ? 'paid' : 'pending',
    status: 'confirmed',
    source: source || 'storefront',
    addedToCloset: false,
    fitFeedback: null,
  };

  db.orders.unshift(order);
  const emailReceipt = await sendOrderConfirmationEmail(order);
  order.confirmationEmailId = emailReceipt.id;
  saveDb(db);
  res.status(201).json({ order, credits: udb.credits, emailReceipt });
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
    body.paymentStatus !== undefined;

  let actor = null;
  if (isUpdatingOperationalStatus) {
    actor = requireStaffOrAdmin(req, res, db);
    if (!actor) return;
  } else {
    const authUser = requireAuth(req, res, db, 'Vui lòng đăng nhập tài khoản để gửi phản hồi đơn hàng.');
    if (!authUser) return;
    if (!canUserAccessOrder(authUser, db.orders[idx])) {
      return res.status(403).json({ error: 'Bạn không có quyền cập nhật đơn hàng của người khác.' });
    }
  }

  const prevStatus = db.orders[idx].status;
  db.orders[idx] = {
    ...db.orders[idx],
    ...(isUpdatingOperationalStatus ? body : { fitFeedback: body.fitFeedback }),
  };
  const nextStatus = db.orders[idx].status;

  if (isUpdatingOperationalStatus && actor) {
    const stLabels = {
      confirmed: 'Đã xác nhận',
      packing: 'Đang đóng gói tại kho Q.1',
      shipping: 'Đang giao hàng',
      delivered: 'Đã giao hoàn tất',
      returned: 'Đổi / Trả hàng 15 ngày',
      cancelled: 'Đã hủy đơn',
    };
    logAudit(
      db,
      actor,
      'Cập nhật đơn hàng',
      db.orders[idx].id,
      `Trạng thái: ${stLabels[prevStatus] || prevStatus} → ${stLabels[nextStatus] || nextStatus}`
    );
    if (prevStatus !== nextStatus) {
      pushNotification(db, {
        userId: db.orders[idx].userId || 'all',
        type: 'order',
        title: `Đơn ${db.orders[idx].id}: ${stLabels[nextStatus] || nextStatus}`,
        body: `Cập nhật mới nhất từ Cửa hàng FitMate Quận 1 cho đơn hàng của bạn.`,
        link: '/checkout',
      });
    }
  }

  const wasRestocked = prevStatus === 'returned' || prevStatus === 'cancelled';
  const willBeRestocked = nextStatus === 'returned' || nextStatus === 'cancelled';
  if (!wasRestocked && willBeRestocked) {
    for (const it of db.orders[idx].items || []) adjustOrderItemStockInDb(db, it, 1);
  } else if (wasRestocked && !willBeRestocked) {
    for (const it of db.orders[idx].items || []) adjustOrderItemStockInDb(db, it, -1);
  }

  // Award Loyalty points ONLY when order reaches 'delivered' (credited directly to order owner!)
  if (prevStatus !== 'delivered' && nextStatus === 'delivered' && db.orders[idx].userId) {
    const earnedPts = Math.round((db.orders[idx].total || 0) / 10000);
    const ownerState = getUserState(db, db.orders[idx].userId);
    ownerState.credits.loyaltyPoints = (Number(ownerState.credits.loyaltyPoints) || 0) + earnedPts;
    ownerState.pointsHistory = ownerState.pointsHistory || [];
    ownerState.pointsHistory.unshift({
      id: `ph-${Date.now().toString(36)}`,
      delta: earnedPts,
      reason: `Tích điểm đơn hoàn tất ${db.orders[idx].id}`,
      createdAt: new Date().toISOString(),
    });
  }

  saveDb(db);
  const viewer = getAuthUser(req, db);
  res.json({ order: db.orders[idx], credits: getScopedDbForUser(db, viewer).credits });
});

app.get('/api/orders/:id/confirmation-email', async (req, res) => {
  const db = loadDb();
  const order = (db.orders || []).find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Không tìm thấy đơn hàng.' });
  const authUser = getAuthUser(req, db);
  const qPhone = normalizePhone(req.query.phone);
  const oPhone = normalizePhone(order.customer?.phone);
  const allowed =
    (authUser && canUserAccessOrder(authUser, order)) ||
    (qPhone.length >= 8 && qPhone === oPhone);
  if (!allowed) {
    return res.status(403).json({ error: 'Bạn không có quyền xem email xác nhận của đơn hàng này.' });
  }
  let list = getEmailsFromOutbox({ orderId: order.id, limit: 1 });
  if (!list || list.length === 0) {
    const generated = await sendOrderConfirmationEmail(order);
    list = [generated];
  }
  res.json({ email: list[0] });
});

app.post('/api/orders/:id/customer-action', (req, res) => {
  const db = loadDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy đơn hàng' });

  const order = db.orders[idx];
  const authUser = getAuthUser(req, db);
  const body = req.body || {};
  const normOrderPhone = String(order.customer?.phone || '').replace(/\s+/g, '');
  const normBodyPhone = String(body.phone || '').replace(/\s+/g, '');
  const authorized =
    (authUser && canUserAccessOrder(authUser, order)) ||
    (normBodyPhone.length >= 8 && normOrderPhone === normBodyPhone);

  if (!authorized) {
    return res.status(403).json({
      error: 'Vui lòng đăng nhập đúng tài khoản hoặc xác thực Số điện thoại đặt đơn để thực hiện thao tác này.',
    });
  }

  const prevStatus = order.status;

  if (body.action === 'cancel') {
    if (order.status !== 'confirmed') {
      return res.status(400).json({
        error: 'Chỉ có thể hủy trực tiếp khi đơn ở trạng thái Đã xác nhận (chưa bàn giao vận chuyển).',
      });
    }
    order.status = 'cancelled';
    order.customerNote = body.reason || 'Khách hàng chủ động hủy đơn trên website';
    if (prevStatus !== 'cancelled' && prevStatus !== 'returned') {
      for (const it of order.items || []) adjustOrderItemStockInDb(db, it, 1);
    }
  } else if (body.action === 'update_address') {
    if (order.status !== 'confirmed') {
      return res.status(400).json({
        error: 'Đơn hàng đã chuyển sang khâu đóng gói/giao hàng nên không thể đổi địa chỉ trực tiếp.',
      });
    }
    if (body.newAddress && String(body.newAddress).trim().length >= 6) {
      order.customer.address = String(body.newAddress).trim();
    }
    if (body.reason) {
      order.customerNote = String(body.reason).trim();
    }
  } else if (body.action === 'exchange') {
    if (order.status === 'cancelled') {
      return res.status(400).json({ error: 'Đơn hàng đã hủy không thể đăng ký đổi trả.' });
    }
    const orderAgeMs = Date.now() - new Date(order.createdAt).getTime();
    if (Number.isFinite(orderAgeMs) && orderAgeMs > 15 * 24 * 60 * 60 * 1000) {
      return res.status(400).json({
        error: 'Đơn hàng đã quá thời hạn hỗ trợ đổi trả 15 ngày kể từ ngày đặt.',
        code: 'RMA_EXPIRED',
      });
    }
    const targetSizeClean = String(body.targetSize || '').trim();
    const firstItem = (order.items || [])[0];
    const rmaId = `RMA-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    order.exchangeRequest = {
      id: rmaId,
      status: 'pending',
      reason: body.reason || 'Đổi size trong chính sách 15 ngày',
      targetSize: targetSizeClean,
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
      oldSize: firstItem?.size || 'M',
      targetSize: targetSizeClean || 'Hoàn trả',
      quantity: firstItem?.quantity || 1,
      color: firstItem?.color || '',
      colorSlug: firstItem?.colorSlug || '',
      reason: body.reason || 'Đổi size trong chính sách 15 ngày',
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    pushNotification(db, {
      userId: order.userId || 'usr-demo-01',
      type: 'order',
      title: `Đã tiếp nhận yêu cầu đổi trả ${rmaId}`,
      body: `Nhân viên cửa hàng Q.1 sẽ kiểm tra kho size ${targetSizeClean || 'mới'} và xác nhận đơn ${order.id} trong ít phút.`,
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
  const randSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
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
    memberOnly: false,
    active: true,
    createdAt: new Date().toISOString(),
  };
  db.vouchers = [voucher, ...(db.vouchers || [])];
  udb.pointsHistory = [
    {
      id: `ph-${Date.now().toString(36)}`,
      delta: -rw.cost,
      reason: `Đổi ${rw.title} (Mã ${newCode})`,
      createdAt: new Date().toISOString(),
    },
    ...(udb.pointsHistory || []),
  ];
  pushNotification(db, {
    userId: authUser.id,
    type: 'points',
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
  db.flashSaleConfig = {
    ...(db.flashSaleConfig || {}),
    enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
    title: String(body.title || 'Ưu Đãi Giờ Vàng').trim(),
    subtitle: String(body.subtitle || 'Số lượng có hạn trong ngày — Giao nhanh từ Cửa hàng Sài Gòn Q.1').trim(),
    endsAt: body.endsAt || new Date(Date.now() + 5 * 3600 * 1000).toISOString(),
    productIds: Array.isArray(body.productIds) ? body.productIds.slice(0, 8) : [],
  };
  logAudit(db, actor, 'Cập nhật Flash Sale', db.flashSaleConfig.title, `Trạng thái: ${db.flashSaleConfig.enabled ? 'Đang chạy' : 'Tạm tắt'} · ${db.flashSaleConfig.productIds.length} SP chọn lọc`);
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
  const reason = String(req.body?.reason || 'Tri ân thành viên FitClub từ Cửa hàng Quận 1').trim();
  const uState = getUserState(db, targetUser);
  uState.credits.loyaltyPoints = (Number(uState.credits.loyaltyPoints) || 0) + pts;
  uState.pointsHistory = [
    { id: `ph-${Date.now().toString(36)}`, delta: pts, reason, createdAt: new Date().toISOString() },
    ...(uState.pointsHistory || []),
  ];
  pushNotification(db, {
    userId: targetUser.id,
    type: 'points',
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
  const idx = (db.restockAlerts || []).findIndex((a) => a.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy yêu cầu báo hàng.' });
  const alert = db.restockAlerts[idx];
  const prod = db.products.find((p) => p.id === alert.productId);
  if (prod) {
    const v = (prod.variants || []).find((x) => x.size === alert.size);
    if (v) v.stock += 10;
    if (prod.colorOptions?.[0]?.variants) {
      const ov = prod.colorOptions[0].variants.find((x) => x.size === alert.size);
      if (ov) ov.stock += 10;
    }
    if (prod.badge === 'Hết hàng') prod.badge = 'Mới nhập kho';
  }
  db.restockAlerts.splice(idx, 1);
  pushNotification(db, {
    userId: 'all',
    type: 'restock',
    title: `Đã nhập lại ${alert.productName} (Size ${alert.size})`,
    body: `Size ${alert.size} đã có sẵn tại Cửa hàng 124 Nguyễn Trãi, Q.1 — đặt ngay kẻo lỡ!`,
    link: `/product/${alert.productId}`,
  });
  logAudit(db, actor, 'Nhập kho & Báo khách', `${alert.sku} · Size ${alert.size}`, `Đã cộng +10 tồn kho và gửi thông báo tới ${alert.contact}`);
  saveDb(db);
  res.json({ ok: true, message: `Đã nhập thêm +10 chiếc Size ${alert.size} và gửi thông báo tới ${alert.contact}!` });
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
  // Include top seeded reviews so Admin/Staff can immediately test replying & moderating
  for (const prod of db.products.slice(0, 6)) {
    for (const r of buildSeededReviewsForProduct(prod).slice(0, 2)) {
      list.push({
        ...r,
        productId: prod.id,
        productName: prod.name,
        productImage: prod.image,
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
  pushNotification(db, {
    userId: 'all',
    type: 'review',
    title: 'FitMate vừa phản hồi đánh giá sản phẩm',
    body: text.slice(0, 120),
    link: `/product/${req.params.productId}#reviews`,
  });
  logAudit(db, actor, 'Phản hồi đánh giá', req.params.productId, text.slice(0, 80));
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

// ADMIN & STAFF OPERATIONAL ANALYTICS
app.get('/api/admin/analytics', (req, res) => {
  const db = loadDb();
  const actor = requireStaffOrAdmin(req, res, db);
  if (!actor) return;
  const analytics = computeAdminAnalytics(db);
  const rmaRequests = db.rmaRequests || [];
  res.json({
    ...analytics,
    actorRole: actor.role,
    storageInfo: getStorageInfo(),
    rmaRequests,
    pendingRmaCount: rmaRequests.filter((r) => r.status === 'pending').length,
    inventoryLedger: listInventoryLedger(30),
    marketingDrafts: actor.role === 'admin' ? db.marketingDrafts || [] : [],
    vouchers: db.vouchers || [],
    flashSaleConfig: db.flashSaleConfig || null,
    restockAlerts: db.restockAlerts || [],
    auditLogs: actor.role === 'admin' ? db.auditLogs || [] : [],
  });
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
        // Atomic stock reconciliation: restock old size (+qty) and deduct new size (-qty) if exchanging size!
        if (rma.productId) {
          if (isSizeExchange) {
            const prod = txDb.products.find((p) => p.id === rma.productId);
            const targetVar = prod?.variants?.find((v) => v.size === rma.targetSize);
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
          order.status = isSizeExchange ? 'confirmed' : 'returned';
          if (order.exchangeRequest) {
            order.exchangeRequest.status = 'approved';
            order.exchangeRequest.staffNote = rma.staffNote;
          }
          if (isSizeExchange && order.items?.[0]) {
            order.items[0].size = rma.targetSize;
          }
        }
        pushNotification(txDb, {
          userId: rma.userId || 'usr-demo-01',
          type: 'order',
          title: `Đã duyệt đổi trả ${rma.id}`,
          body: rma.staffNote,
          link: '/account',
        });
        logAudit(txDb, actor, 'Duyệt đổi trả RMA', rma.id, `${rma.orderId}: ${rma.oldSize} → ${rma.targetSize}`);
      } else {
        rma.status = 'rejected';
        rma.resolvedBy = actor.name;
        rma.resolvedAt = new Date().toISOString();
        rma.staffNote = String(note || 'Chưa đạt điều kiện đổi trả nguyên tem mác trong 15 ngày.').trim();
        if (order?.exchangeRequest) {
          order.exchangeRequest.status = 'rejected';
          order.exchangeRequest.staffNote = rma.staffNote;
        }
        pushNotification(txDb, {
          userId: rma.userId || 'usr-demo-01',
          type: 'order',
          title: `Cập nhật phiếu đổi trả ${rma.id}`,
          body: rma.staffNote,
          link: '/account',
        });
        logAudit(txDb, actor, 'Từ chối đổi trả RMA', rma.id, rma.staffNote);
      }

      return { rma, rmaRequests: txDb.rmaRequests, inventoryLedger: listInventoryLedger(30) };
    });
    res.json({ ok: true, ...out });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Không thể xử lý yêu cầu đổi trả.' });
  }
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
    'Đẩy Xả lẻ size (Gãy size)',
    prod.sku,
    `Giảm ${discountPct}% còn ${nextPrice.toLocaleString('vi-VN')}đ (giá gốc ${baseOriginal.toLocaleString('vi-VN')}đ)`
  );
  saveDb(db);
  return res.json({ ok: true, product: prod, discountPct });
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

  const { verifiedKeys, carrier, trackingCode, note } = req.body || {};
  const requiredKeys = (order.items || []).map((it, idx) => `${idx}:${it.productId}:${it.size}`);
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
  const prefix =
    cleanCarrier === 'GHN' ? 'GHN' : cleanCarrier === 'GHTK' ? 'GHTK' : cleanCarrier === 'ViettelPost' ? 'VTP' : 'AHA2H';
  const cleanTracking =
    String(trackingCode || '').trim().slice(0, 40) ||
    `${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;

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

  pushNotification(db, {
    userId: order.userId || 'usr-demo-01',
    type: 'order',
    title: `Đơn ${order.id} đã kiểm đủ size & bàn giao ${cleanCarrier}`,
    body: `Mã vận đơn: ${cleanTracking}. Nhân viên kho ${actor.name} đã kiểm tra khớp 100% mã hàng và kích cỡ trước khi đóng gói.`,
    link: '/checkout',
  });
  logAudit(
    db,
    actor,
    'Kiểm hàng & Bàn giao vận chuyển',
    order.id,
    `${cleanCarrier} · Mã vận đơn ${cleanTracking} · Đã kiểm ${requiredKeys.length} dòng SKU/Size`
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
  for (const u of updates.slice(0, 60)) {
    const prod = db.products.find((p) => p.id === u.productId);
    if (!prod || !Array.isArray(prod.variants)) continue;
    const v = prod.variants.find((x) => x.size === String(u.size));
    if (!v) continue;
    const nextStock = Math.max(0, Math.min(9999, Math.round(Number(u.stock))));
    if (Number.isNaN(nextStock) || nextStock === v.stock) continue;
    const delta = nextStock - v.stock;
    v.stock = nextStock;
    // Sync primary color option variant if present
    const firstOpt = prod.colorOptions?.[0];
    if (firstOpt && (!firstOpt.linkedProductId || firstOpt.linkedProductId === prod.id) && Array.isArray(firstOpt.variants)) {
      const ov = firstOpt.variants.find((x) => x.size === v.size);
      if (ov) ov.stock = nextStock;
    }
    if (getTotalStock(prod) === 0) prod.badge = 'Hết hàng';
    else if (prod.badge === 'Hết hàng') prod.badge = 'Mới nhập kho';

    appendInventoryLedger({
      productId: prod.id,
      productName: prod.name,
      size: v.size,
      delta,
      stockAfter: nextStock,
      reason: String(reason || (delta > 0 ? 'Nhập thêm tồn kho' : 'Điều chỉnh kiểm kho')).slice(0, 80),
      actor: actor.name,
    });
    applied.push({ productId: prod.id, size: v.size, delta, stockAfter: nextStock });
  }

  if (applied.length > 0) {
    logAudit(db, actor, 'Cập nhật nhanh tồn kho', `${applied.length} biến thể size`, String(reason || 'Kiểm kho Online TP.HCM'));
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
    o.status,
    o.paymentMethod || 'cod',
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

app.post('/api/admin/marketing/generate', (req, res) => {
  const db = loadDb();
  if (!requireAdmin(req, res, db)) return;
  const { productId, channel } = req.body || {};
  const product = db.products.find((p) => p.id === productId) || db.products[0];
  const ov = computeOutfitValue(product, db.closet, db.profile);

  const draft = {
    id: `mkt-${Date.now().toString(36)}`,
    title: `${channel || 'Video ngắn'}: 1 ${product.subCategory} – ${Math.max(4, ov.newOutfitsCount)} cách phối`,
    channel: channel || 'TikTok / Reels Organic',
    sku: product.sku,
    status: 'pending_approval',
    content: `[Bản nháp chờ duyệt] "${product.name}" (${product.price.toLocaleString('vi-VN')}đ) kết hợp ngay với quần áo sẵn có tạo ${Math.max(4, ov.newOutfitsCount)} outfit hợp gu. Chất liệu ${product.material} thoáng mát, đổi size 15 ngày tại FitMate.`,
    createdAt: new Date().toISOString(),
  };

  db.marketingDrafts = [draft, ...(db.marketingDrafts || [])];
  saveDb(db);
  res.status(201).json({ draft, marketingDrafts: db.marketingDrafts });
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
  if (!requireAdmin(req, res, db)) return;
  // Preserve active admin session so resetting demo data doesn't kick the admin out!
  const prevSessions = db.sessions || {};
  const fresh = resetDb();
  fresh.sessions = prevSessions;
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
  const poll = getOutfitPollById(req.params.id);
  if (!poll) return res.status(404).json({ error: 'Không tìm thấy cuộc bình chọn phối đồ này.' });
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
    question,
    occasion,
    creatorName,
    optionALabel,
    optionAItemIds,
    optionBLabel,
    optionBItemIds,
  } = req.body || {};

  const validIds = new Set(db.products.map((p) => p.id));
  const cleanA = Array.isArray(optionAItemIds) ? [...new Set(optionAItemIds.filter((id) => validIds.has(id)))] : [];
  const cleanB = Array.isArray(optionBItemIds) ? [...new Set(optionBItemIds.filter((id) => validIds.has(id)))] : [];

  if (cleanA.length === 0 || cleanB.length === 0) {
    return res.status(400).json({ error: 'Mỗi bộ phối đồ (Bộ A và Bộ B) cần có ít nhất 1 sản phẩm hợp lệ.' });
  }

  const created = createOutfitPoll({
    creatorName: creatorName || authUser?.name || 'Thành viên FitMate',
    userId: authUser?.id || null,
    question: question || 'Mình nên chốt bộ phối đồ nào đẹp hơn?',
    occasion: occasion || 'Phối đồ hàng ngày',
    optionALabel: optionALabel || 'Bộ A · Lựa chọn 1',
    optionAItemIds: cleanA,
    optionBLabel: optionBLabel || 'Bộ B · Lựa chọn 2',
    optionBItemIds: cleanB,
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

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
  const effectiveKey = String(voterKey || (authUser ? `user:${authUser.id}` : `ip:${ip}`));
  const updated = voteOutfitPoll(req.params.id, {
    choice: String(choice).toUpperCase(),
    voterKey: effectiveKey,
    voterName: voterName || authUser?.name || 'Bạn ẩn danh',
    comment: comment || '',
  });
  if (!updated) return res.status(404).json({ error: 'Không tìm thấy cuộc bình chọn này.' });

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
    db.products,
    udb.closet || [],
    udb.profile || null
  );

  res.json(plan);
});

// PRODUCTION STATIC SERVING + DYNAMIC SEO / OPEN GRAPH META FOR /product/:id
if ((process.env.NODE_ENV === 'production' || process.env.SERVE_DIST === '1') && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR, { maxAge: '7d' }));
  app.get(/^\/(?!api\/).*/, (req, res) => {
    const indexHtmlPath = path.join(DIST_DIR, 'index.html');
    if (!fs.existsSync(indexHtmlPath)) return res.status(404).send('Build dist/index.html not found.');
    let html = fs.readFileSync(indexHtmlPath, 'utf-8');

    const prodMatch = req.path.match(/^\/product\/([^/?#]+)/);
    if (prodMatch) {
      const db = loadDb();
      const prod = db.products.find((p) => p.id === prodMatch[1]);
      if (prod) {
        const esc = (s) => String(s || '').replace(/"/g, '&quot;').replace(/</g, '&lt;');
        const title = `${prod.name} (${prod.price.toLocaleString('vi-VN')}đ) | FITMATE`;
        const desc = `${prod.name} — ${prod.brand || 'FITMATE'}. ${prod.description || 'Thời trang D2C Online chuẩn phom FITMATE, giao toàn quốc & đổi size tận nhà 15 ngày.'}`;
        const ogTags = [
          `<meta property="og:type" content="product" />`,
          `<meta property="og:title" content="${esc(title)}" />`,
          `<meta property="og:description" content="${esc(desc.slice(0, 180))}" />`,
          `<meta property="og:image" content="${esc(prod.image)}" />`,
        ].join('\n    ');
        html = html.replace(/<title>.*?<\/title>/, `<title>${esc(title)}</title>\n    ${ogTags}`);
      }
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });
}

export function startServer() {
  return app.listen(PORT, () => {
    loadDb();
    const info = getStorageInfo();
    console.log(`FitMate 6.0 API Server running at http://localhost:${PORT} [${info.engine}]`);
  });
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) startServer();

export default app;
