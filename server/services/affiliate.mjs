import crypto from 'node:crypto';

// Affiliate marketing: a member shares links, and earns a share of the orders that come through them.
// The commission of an order is stored on the order. Its status is worked out from the order each time it is read,
// so a cancelled or returned order can never keep a commission by accident.

// It follows the Shopee programme: a rate per product group, extra commission on chosen products (Xtra), a cap per
// order, a short window after the click, and Sub_id labels that tell a partner which post brought the order.

/** How long after a click an order still counts for the partner. */
export const CLICK_DAYS = 7;
const DEFAULT_SETTINGS = {
  enabled: true,
  rates: { top: 8, outerwear: 10, bottom: 8, footwear: 6, accessory: 6 },
  xtra: {},
  maxPerOrder: 50000,
  holdDays: 15,
  minPayout: 100000,
};
// Personal income tax the shop keeps back from a payout of this size or more
const TAX_FROM = 250000;
const TAX_PCT = 10;
const DAY_MS = 24 * 60 * 60 * 1000;

export function affiliateProgram(db) {
  db.affiliate ||= { settings: structuredClone(DEFAULT_SETTINGS), partners: [], payouts: [] };
  return db.affiliate;
}

const fail = (status, message) => Object.assign(new Error(message), { status, affiliate: true });
const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 12)}`;

function readWholeNumber(value, min, max, label) {
  const number = typeof value === 'string' && !value.trim() ? NaN : Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw fail(400, `${label} phải là số nguyên từ ${min.toLocaleString('vi-VN')} đến ${max.toLocaleString('vi-VN')}.`);
  }
  return number;
}

/** A percentage from 0 to 50 with at most two decimals. */
function readPercent(value, label) {
  const number = value === '' || value === null ? NaN : Number(value);
  if (!(number >= 0 && number <= 50) || Math.abs(number * 100 - Math.round(number * 100)) > 1e-6) {
    throw fail(400, `${label} phải từ 0 đến 50, tối đa hai số lẻ.`);
  }
  return Math.round(number * 100) / 100;
}

/** Sub_id: a short label the partner puts on a link. Anything else is dropped. */
export const cleanSubId = (value) => (/^[\w-]{1,30}$/.test(String(value ?? '')) ? String(value) : '');

function readBank(input) {
  const bank = {
    bankName: text(input?.bankName, 60),
    accountNo: String(input?.accountNo ?? '').replace(/[\s.-]/g, ''),
    accountName: text(input?.accountName, 80).toUpperCase(),
  };
  if (bank.bankName.length < 2) throw fail(400, 'Vui lòng chọn ngân hàng nhận hoa hồng.');
  if (!/^\d{6,19}$/.test(bank.accountNo)) throw fail(400, 'Số tài khoản cần từ 6 đến 19 chữ số.');
  if (bank.accountName.length < 2) throw fail(400, 'Vui lòng nhập tên chủ tài khoản.');
  return bank;
}

function newCode(program, name) {
  const slug = String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
    .replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10) || 'FITMATE';
  let code;
  do code = slug + crypto.randomInt(100, 1000);
  while (program.partners.some((partner) => partner.code === code));
  return code;
}

export const findPartner = (db, userId) => affiliateProgram(db).partners.find((partner) => partner.userId === userId) || null;

/** The partner behind a code, when the programme runs and both the partner and their account are active. */
export function activePartner(db, code) {
  const program = affiliateProgram(db);
  if (!program.settings.enabled) return null;
  const partner = program.partners.find((entry) => entry.code === String(code || '').toUpperCase() && entry.status === 'active');
  const user = partner && (db.users || []).find((entry) => entry.id === partner.userId);
  return user && !user.locked && user.role === 'member' ? { partner, user } : null;
}

export function joinProgram(db, user, input) {
  const program = affiliateProgram(db);
  if (user.role !== 'member') throw fail(403, 'Chương trình dành cho tài khoản khách hàng, không áp dụng cho nhân viên và quản trị viên.');
  if (!program.settings.enabled) throw fail(409, 'Chương trình tiếp thị liên kết đang tạm dừng nhận đăng ký.');
  if (input?.acceptTerms !== true) throw fail(400, 'Vui lòng đồng ý với quy định của chương trình.');
  const channel = text(input?.channel, 200);
  if (channel.length < 3) throw fail(400, 'Vui lòng cho biết bạn sẽ chia sẻ link ở đâu.');
  const bank = readBank(input?.bank);
  let partner = findPartner(db, user.id);
  if (partner && partner.status !== 'rejected') throw fail(409, 'Bạn đã đăng ký chương trình này rồi.');
  if (!partner) {
    partner = { id: newId('aff'), userId: user.id, code: newCode(program, user.name) };
    program.partners.unshift(partner);
  }
  Object.assign(partner, { status: 'pending', channel, bank, note: '', createdAt: new Date().toISOString() });
  return partner;
}

export function updateBank(db, userId, input) {
  const partner = findPartner(db, userId);
  if (!partner) throw fail(404, 'Bạn chưa đăng ký chương trình tiếp thị liên kết.');
  partner.bank = readBank(input);
  return partner;
}

/**
 * What the order keeps about the partner who brought it. Rates are fixed now, so later changes do not touch it.
 * Discounts are spread over the lines by value. direct: the buyer bought the product the link opened.
 */
export function orderCommission(db, partner, click, items, { subtotal, discount, pointsDiscount }) {
  const { rates, xtra, maxPerOrder } = affiliateProgram(db).settings;
  const base = Math.max(0, subtotal - discount - pointsDiscount);
  const earned = items.reduce((sum, item) => {
    const ratePct = (rates[item.category] || 0) + (xtra[item.productId] || 0);
    return sum + item.price * item.quantity / subtotal * base * ratePct / 100;
  }, 0);
  return {
    partnerId: partner.id, code: partner.code, subId: click.subId, base,
    direct: items.some((item) => item.productId === click.productId),
    commission: Math.round(maxPerOrder > 0 ? Math.min(earned, maxPerOrder) : earned),
  };
}

/**
 * pending: not delivered, or still inside the return period. available: can be withdrawn. requested, paid: part of a
 * payout. clawback: already paid, then the order came back; the next payout is reduced by it. void: nothing is owed.
 */
export function commissionStatus(program, order, now = Date.now()) {
  const { payoutId, clawbackPayoutId } = order.affiliate;
  const payout = payoutId && program.payouts.find((entry) => entry.id === payoutId);
  if (order.status === 'cancelled' || order.status === 'returned') {
    return payout?.status === 'paid' && !clawbackPayoutId ? 'clawback' : 'void';
  }
  if (payout) return payout.status === 'paid' ? 'paid' : 'requested';
  const holdOver = now >= Date.parse(order.createdAt) + program.settings.holdDays * DAY_MS;
  const settled = order.status === 'delivered' && order.paymentStatus === 'paid' && order.exchangeRequest?.status !== 'pending';
  return settled && holdOver ? 'available' : 'pending';
}

const ordersOf = (db, partner) => (db.orders || []).filter((order) => order.affiliate?.partnerId === partner.id);

export function partnerSummary(db, partner, clicks) {
  const program = affiliateProgram(db);
  const sums = { pending: 0, available: 0, requested: 0, paid: 0, clawback: 0 };
  let orders = 0;
  let revenue = 0;
  for (const order of ordersOf(db, partner)) {
    const status = commissionStatus(program, order);
    if (status in sums) sums[status] += order.affiliate.commission;
    if (order.status === 'cancelled' || order.status === 'returned') continue;
    orders += 1;
    revenue += order.affiliate.base;
  }
  const { clawback, ...rest } = sums;
  return { clicks, orders, revenue, ...rest, available: sums.available - clawback, clawback };
}

/** A partner sees what was bought and what they earn, never who bought it. */
export function partnerCommissions(db, partner) {
  const program = affiliateProgram(db);
  return ordersOf(db, partner).slice(0, 500).map((order) => ({
    id: order.id.slice(-3),
    createdAt: order.createdAt,
    items: (order.items || []).map((item) => ({ name: item.name, quantity: item.quantity })),
    base: order.affiliate.base,
    subId: order.affiliate.subId,
    direct: order.affiliate.direct,
    newBuyer: order.affiliate.newBuyer,
    commission: order.affiliate.commission,
    status: commissionStatus(program, order),
    availableAt: new Date(Date.parse(order.createdAt) + program.settings.holdDays * DAY_MS).toISOString(),
  }));
}

export const partnerPayouts = (db, partner) =>
  affiliateProgram(db).payouts.filter((payout) => payout.partnerId === partner.id);

export function requestPayout(db, userId) {
  const program = affiliateProgram(db);
  const partner = findPartner(db, userId);
  if (partner?.status !== 'active') throw fail(403, 'Tài khoản tiếp thị của bạn chưa được duyệt hoặc đang tạm dừng.');
  if (partnerPayouts(db, partner).some((payout) => payout.status === 'requested')) {
    throw fail(409, 'Bạn đang có một yêu cầu rút tiền chờ xử lý.');
  }
  const orders = ordersOf(db, partner);
  const ready = orders.filter((order) => commissionStatus(program, order) === 'available');
  const clawbacks = orders.filter((order) => commissionStatus(program, order) === 'clawback');
  const total = (list) => list.reduce((sum, order) => sum + order.affiliate.commission, 0);
  const amount = total(ready) - total(clawbacks);
  if (amount <= 0 || amount < program.settings.minPayout) {
    throw fail(400, `Cần có ít nhất ${program.settings.minPayout.toLocaleString('vi-VN')}đ hoa hồng nhận được để rút.`);
  }
  const tax = amount >= TAX_FROM ? Math.round(amount * TAX_PCT / 100) : 0;
  const payout = {
    id: newId('pay'), partnerId: partner.id, amount, tax, net: amount - tax, orderCount: ready.length, bank: { ...partner.bank },
    status: 'requested', createdAt: new Date().toISOString(),
  };
  for (const order of ready) order.affiliate.payoutId = payout.id;
  for (const order of clawbacks) order.affiliate.clawbackPayoutId = payout.id;
  program.payouts.unshift(payout);
  return payout;
}

export function resolvePayout(db, payoutId, { decision, note } = {}, actor) {
  const program = affiliateProgram(db);
  const payout = program.payouts.find((entry) => entry.id === payoutId);
  if (!payout) throw fail(404, 'Không tìm thấy yêu cầu rút tiền.');
  if (payout.status !== 'requested') throw fail(409, 'Yêu cầu này đã được xử lý trước đó.');
  if (!['paid', 'rejected'].includes(decision)) throw fail(400, 'Quyết định không hợp lệ.');
  const cleanNote = text(note, 200);
  if (cleanNote.length < 3) {
    throw fail(400, decision === 'paid' ? 'Vui lòng nhập mã giao dịch chuyển khoản.' : 'Vui lòng nhập lý do từ chối.');
  }
  const orders = (db.orders || []).filter((order) => order.affiliate?.payoutId === payoutId);
  if (decision === 'paid' && orders.some((order) => order.status === 'cancelled' || order.status === 'returned')) {
    throw fail(409, 'Có đơn trong yêu cầu này vừa bị hoàn hoặc hủy. Hãy từ chối để đối tác gửi lại yêu cầu với số tiền đúng.');
  }
  Object.assign(payout, { status: decision, note: cleanNote, resolvedBy: actor.name, resolvedAt: new Date().toISOString() });
  if (decision === 'rejected') {
    for (const order of db.orders || []) {
      if (order.affiliate?.payoutId === payoutId) delete order.affiliate.payoutId;
      if (order.affiliate?.clawbackPayoutId === payoutId) delete order.affiliate.clawbackPayoutId;
    }
  }
  return payout;
}

export function updatePartner(db, partnerId, input = {}) {
  const partner = affiliateProgram(db).partners.find((entry) => entry.id === partnerId);
  if (!partner) throw fail(404, 'Không tìm thấy đối tác tiếp thị.');
  const next = { pending: ['active', 'rejected'], active: ['paused'], paused: ['active'], rejected: ['active'] }[partner.status];
  if (!next.includes(input.status)) throw fail(409, 'Không thể chuyển đối tác sang trạng thái này.');
  const note = text(input.note, 200);
  if (input.status === 'rejected' && note.length < 3) throw fail(400, 'Vui lòng nhập lý do từ chối.');
  Object.assign(partner, { status: input.status, note });
  return partner;
}

export function updateSettings(db, input = {}) {
  const { settings } = affiliateProgram(db);
  const next = {
    enabled: input.enabled === undefined ? settings.enabled : input.enabled === true,
    rates: Object.fromEntries(Object.entries(settings.rates).map(([category, rate]) =>
      [category, readPercent(input.rates?.[category] ?? rate, 'Tỷ lệ hoa hồng')])),
    maxPerOrder: readWholeNumber(input.maxPerOrder ?? settings.maxPerOrder, 0, 10000000, 'Hoa hồng tối đa mỗi đơn'),
    holdDays: readWholeNumber(input.holdDays ?? settings.holdDays, 0, 60, 'Số ngày chờ'),
    minPayout: readWholeNumber(input.minPayout ?? settings.minPayout, 0, 10000000, 'Mức rút tối thiểu'),
  };
  Object.assign(settings, next);
  return settings;
}

/** Extra commission on one product, on top of its group's rate. Zero takes it away. */
export function setXtra(db, productId, value) {
  const { settings } = affiliateProgram(db);
  const product = (db.products || []).find((entry) => entry.id === productId);
  if (!product) throw fail(404, 'Không tìm thấy sản phẩm.');
  const pct = readPercent(value, 'Hoa hồng Xtra');
  if (pct > 0) settings.xtra[productId] = pct;
  else delete settings.xtra[productId];
  return { product, pct };
}

/** Work waiting for the admin: sign-ups to review and payouts to transfer. */
export function affiliateTodo(db) {
  const { partners, payouts } = affiliateProgram(db);
  return partners.filter((partner) => partner.status === 'pending').length +
    payouts.filter((payout) => payout.status === 'requested').length;
}
