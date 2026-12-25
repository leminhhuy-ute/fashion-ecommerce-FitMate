// Ready-made customer accounts for showing the shop: each one signs in to orders, points, wishlist, closet and saved
// outfits that fit its story. They exist only in demo mode. Every id, date and password salt is fixed, because each
// Vercel server fills its own database and all of them must hold the same accounts.
// Nothing here is public: a guest never sees these orders, and there are no reviews or changed stock.
import { affiliateProgram, orderCommission } from '../services/affiliate.mjs';

const REFERRAL_POINTS = 500;

/** Sign-in details, shown as one-click buttons in the sign-in window while demo mode is on. */
export const SAMPLE_LOGINS = [
  { id: 'usr-sample-vip', label: 'Khách VIP', email: 'khachvip@fitmate.vn', password: 'Linh-ao-hoa-7406' },
  { id: 'usr-sample-loyal', label: 'Khách quen', email: 'khachquen@fitmate.vn', password: 'Bao-giay-kem-3852' },
  { id: 'usr-sample-partner', label: 'Cộng tác viên', email: 'congtacvien@fitmate.vn', password: 'Han-tui-gam-9164' },
  { id: 'usr-sample-new', label: 'Khách mới', email: 'khachmoi@fitmate.vn', password: 'MinhAnh-non-vai-5273' },
];

export const isSampleAccount = (userId) => SAMPLE_LOGINS.some((login) => login.id === userId);

const HCM = 'Thành phố Hồ Chí Minh';

function address(id, label, name, phone, streetLine, wardCode, ward, province = HCM, isDefault = true) {
  return {
    id, label, recipientName: name, phone, province, district: '', ward, wardCode, streetLine,
    fullAddress: [streetLine, ward, province].join(', '), isDefault,
  };
}

const PEOPLE = [
  {
    id: 'usr-sample-vip',
    name: 'Nguyễn Thùy Linh',
    phone: '0900000741',
    tier: 'FitClub VIP',
    referralCode: 'REF-THUYLINH',
    vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP', 'RW75K7C41E90B'],
    createdAt: '2026-10-12T03:20:00Z',
    addresses: [
      address('addr-vip-home', 'Nhà riêng', 'Nguyễn Thùy Linh', '0900000741', '42 Trần Quang Khải', '26737', 'Phường Tân Định'),
      address('addr-vip-office', 'Văn phòng', 'Nguyễn Thùy Linh', '0900000741', '18 Lê Lợi, Tầng 5', '26743', 'Phường Bến Thành', HCM, false),
    ],
    profile: {
      styles: ['smart-casual', 'korean'],
      favoriteColors: ['white', 'beige', 'red'],
      occasions: ['di-lam', 'hen-ho'],
      defaultBudget: 1200000,
      bodyType: 'balanced',
      skinTone: 'fair_cool',
      measurements: { heightCm: 160, weightKg: 49, chestCm: 83, waistCm: 64, fitPreference: 'regular' },
      wishlistIds: ['prod-37', 'prod-49', 'prod-62', 'prod-96', 'prod-111', 'prod-116'],
    },
    creditsUsed: [
      { id: 'led-vip-2', task: 'Thử đồ AI: Áo Cardigan Nữ Dáng Ôm', tier: 3, creditsDelta: -1, costVnd: 200, cached: false, createdAt: '2026-12-18T13:05:00Z' },
      { id: 'led-vip-1', task: 'Tư vấn phối đồ công sở', tier: 3, creditsDelta: -1, costVnd: 200, cached: false, createdAt: '2026-11-30T02:10:00Z' },
    ],
    pointsExtra: [
      { id: 'ph-vip-gift', delta: -200, reason: 'Đổi Voucher đổi điểm -75.000đ (Mã RW75K7C41E90B)', createdAt: '2026-12-15T09:30:00Z' },
      { id: 'ph-vip-ref', delta: REFERRAL_POINTS, reason: 'Thưởng giới thiệu bạn bè (REF-THUYLINH)', createdAt: '2026-11-07T08:00:00Z' },
    ],
    outfits: [
      ['outfit-vip-1', 'Đi làm ngày họp', 'Đi làm', ['prod-36', 'prod-97'], 'Áo trắng với quần olive, thêm giày bệt là đủ.', '2026-11-02T04:00:00Z'],
      ['outfit-vip-2', 'Cà phê cuối tuần', 'Đi chơi', ['prod-43', 'prod-72', 'prod-109'], 'Áo tay phồng và jeans ống thẳng.', '2026-12-14T07:30:00Z'],
      ['outfit-vip-3', 'Tối Giáng sinh', 'Hẹn hò', ['prod-54', 'prod-100', 'prod-117'], 'Cardigan đỏ rượu cho không khí lễ.', '2026-12-20T12:00:00Z'],
    ],
  },
  {
    id: 'usr-sample-loyal',
    name: 'Trần Quốc Bảo',
    phone: '0900000385',
    tier: 'FitClub Vàng',
    referralCode: 'REF-QUOCBAO',
    vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP'],
    createdAt: '2026-11-04T01:45:00Z',
    addresses: [
      address('addr-loyal-dorm', 'Ký túc xá', 'Trần Quốc Bảo', '0900000385', '1 Võ Văn Ngân', '26824', 'Phường Thủ Đức'),
      address('addr-loyal-family', 'Nhà ba mẹ', 'Trần Quốc Bảo', '0900000385', '27 Đường 30 Tháng 4', '31135', 'Phường Ninh Kiều', 'Thành phố Cần Thơ', false),
    ],
    profile: {
      styles: ['streetwear', 'minimalist'],
      favoriteColors: ['black', 'grey', 'indigo'],
      occasions: ['di-hoc', 'di-choi'],
      defaultBudget: 700000,
      bodyType: 'athletic',
      skinTone: 'tan_warm',
      measurements: { heightCm: 176, weightKg: 70, chestCm: 98, waistCm: 80, fitPreference: 'relaxed' },
      wishlistIds: ['prod-07', 'prod-59', 'prod-103', 'prod-112'],
    },
    creditsUsed: [
      { id: 'led-loyal-1', task: 'Thử đồ AI: Quần Kaki Nam Smart Pants', tier: 3, creditsDelta: -1, costVnd: 200, cached: false, createdAt: '2026-12-21T14:40:00Z' },
    ],
    pointsExtra: [],
    outfits: [
      ['outfit-loyal-1', 'Đi học hằng ngày', 'Đi học', ['prod-02', 'prod-69', 'prod-106'], 'Dễ mặc, giặt nhanh khô.', '2026-12-06T03:15:00Z'],
      ['outfit-loyal-2', 'Thuyết trình đồ án', 'Đi học', ['prod-01', 'prod-79'], 'Sơ mi trắng với quần kaki navy.', '2026-12-21T14:55:00Z'],
    ],
  },
  {
    id: 'usr-sample-partner',
    name: 'Lê Ngọc Hân',
    phone: '0900000916',
    tier: 'FitClub Thành viên mới',
    referralCode: 'REF-NGOCHAN',
    vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP'],
    createdAt: '2026-10-09T06:00:00Z',
    addresses: [
      address('addr-partner-home', 'Nhà riêng', 'Lê Ngọc Hân', '0900000916', '85 Nguyễn Đình Chiểu', '27154', 'Phường Bàn Cờ'),
    ],
    profile: {
      styles: ['korean', 'vintage'],
      favoriteColors: ['pink', 'white'],
      occasions: ['di-choi', 'hen-ho'],
      defaultBudget: 600000,
      bodyType: 'slim',
      skinTone: 'fair_cool',
      measurements: { heightCm: 163, weightKg: 47, fitPreference: 'regular' },
      wishlistIds: ['prod-39', 'prod-42', 'prod-119'],
    },
    creditsUsed: [],
    pointsExtra: [],
    outfits: [
      ['outfit-partner-1', 'Quay video phối đồ hồng', 'Đi chơi', ['prod-41', 'prod-94'], 'Dùng cho bài đăng tuần này.', '2026-12-16T05:00:00Z'],
    ],
  },
  {
    // No order yet, so a friend's referral code and every first-order offer can be shown with this account
    id: 'usr-sample-new',
    name: 'Đỗ Minh Anh',
    phone: '0900000527',
    tier: 'FitClub Thành viên mới',
    referralCode: 'REF-MINHANH',
    vouchers: ['FITCLUB50K', 'FITMATE10', 'FREESHIP'],
    createdAt: '2026-12-23T02:00:00Z',
    addresses: [
      address('addr-new-home', 'Nhà riêng', 'Đỗ Minh Anh', '0900000527', '9 Phan Đăng Lưu', '26944', 'Phường Gia Định'),
    ],
    profile: {
      styles: ['minimalist'],
      favoriteColors: ['white', 'black'],
      occasions: ['di-hoc'],
      defaultBudget: 500000,
      bodyType: 'balanced',
      skinTone: 'medium_warm',
      measurements: { heightCm: 168, weightKg: 58, fitPreference: 'regular' },
      wishlistIds: ['prod-02', 'prod-80', 'prod-121'],
    },
    creditsUsed: [],
    pointsExtra: [],
    outfits: [],
  },
];

const PARTNER = {
  id: 'aff-sample-01', userId: 'usr-sample-partner', code: 'LENGOCHAN268', status: 'active',
  channel: 'Kênh TikTok phối đồ của Ngọc Hân',
  bank: { bankName: 'Vietcombank', accountNo: '0000000268', accountName: 'LE NGOC HAN' },
  note: '', createdAt: '2026-10-10T02:00:00Z',
};
const PAYOUT_ID = 'pay-sample-01';

const PERCENT_CODES = { FITMATE10: 10, OUTFITCOMBO: 12 };

// link: the partner's post that brought the order. closet: the buyer saved the items to their closet.
const ORDERS = [
  { id: 'FM-261018-101', user: 'usr-sample-vip', at: '2026-10-18T03:10:00Z', items: [['prod-36', 'S'], ['prod-97', 'S']],
    pay: 'COD', status: 'delivered', link: 'video-cong-so', newBuyer: true, paidOut: true, closet: true,
    feedback: { rating: 5, fit: 'perfect', comment: 'Áo đứng dáng, quần vừa eo.' } },
  { id: 'FM-261104-102', user: 'usr-sample-loyal', at: '2026-11-04T02:05:00Z', items: [['prod-69', 'L'], ['prod-02', 'L']],
    pay: 'COD', status: 'delivered', code: 'REF-THUYLINH', closet: true,
    feedback: { rating: 4, fit: 'perfect', comment: 'Quần co giãn tốt, giao nhanh.' } },
  { id: 'FM-261109-103', user: 'usr-sample-vip', at: '2026-11-09T12:40:00Z', items: [['prod-72', 'M'], ['prod-109', '39']],
    pay: 'SANDBOX_MOMO', status: 'delivered', link: 'video-cuoi-tuan', paidOut: true, closet: true,
    feedback: { rating: 5, fit: 'perfect', comment: 'Giày êm, màu tím nhẹ rất xinh.' } },
  { id: 'FM-261125-104', user: 'usr-sample-partner', at: '2026-11-25T08:00:00Z', items: [['prod-41', 'S'], ['prod-94', 'S']],
    pay: 'COD', status: 'delivered', closet: true },
  { id: 'FM-261130-105', user: 'usr-sample-vip', at: '2026-11-30T02:25:00Z', items: [['prod-54', 'S'], ['prod-100', 'S']],
    pay: 'SANDBOX_VNPAY', status: 'delivered', code: 'FITMATE10', link: 'video-cong-so', closet: true },
  { id: 'FM-261203-106', user: 'usr-sample-loyal', at: '2026-12-03T10:30:00Z', items: [['prod-106', '41'], ['prod-118', 'Free']],
    pay: 'COD', status: 'delivered', link: 'video-giay', closet: true },
  { id: 'FM-261207-107', user: 'usr-sample-loyal', at: '2026-12-07T04:20:00Z', items: [['prod-58', 'L']],
    pay: 'COD', status: 'delivered', link: 'video-ao-khoac' },
  { id: 'FM-261210-108', user: 'usr-sample-loyal', at: '2026-12-10T15:15:00Z', items: [['prod-84', 'L']],
    pay: 'COD', status: 'cancelled', customerNote: 'Đặt nhầm size, mình sẽ đặt lại sau' },
  { id: 'FM-261214-109', user: 'usr-sample-vip', at: '2026-12-14T07:45:00Z', items: [['prod-43', 'S'], ['prod-117', 'Free']],
    pay: 'COD', status: 'delivered', closet: true },
  { id: 'FM-261217-110', user: 'usr-sample-loyal', at: '2026-12-17T11:00:00Z', items: [['prod-13', 'M']],
    pay: 'COD', status: 'delivered', link: 'video-ao-khoac',
    exchange: { id: 'RMA-MAU110', targetSize: 'L', reason: 'Áo hơi chật ở vai, mình muốn đổi lên size L', at: '2026-12-20T03:00:00Z' } },
  { id: 'FM-261221-111', user: 'usr-sample-vip', at: '2026-12-21T06:30:00Z', items: [['prod-53', 'S'], ['prod-04', 'Free']],
    pay: 'SANDBOX_MOMO', status: 'shipping', link: 'video-cuoi-tuan', gift: 'Chúc chị Giáng sinh thật vui!' },
  { id: 'FM-261222-112', user: 'usr-sample-loyal', at: '2026-12-22T01:50:00Z', items: [['prod-79', 'L'], ['prod-01', 'L']],
    pay: 'COD', status: 'packing', code: 'FITCLUB50K' },
  { id: 'FM-261224-113', user: 'usr-sample-vip', at: '2026-12-24T03:40:00Z', items: [['prod-46', 'S']],
    pay: 'COD', status: 'confirmed' },
];

const later = (iso, days) => new Date(Date.parse(iso) + days * 86400000).toISOString();

/** An order as the checkout would have written it, with the same discount and shipping rules. */
function buildOrder(db, plan, person, contact) {
  const items = plan.items.map(([productId, size]) => {
    const product = db.products.find((entry) => entry.id === productId);
    return {
      productId, sku: product.sku, name: product.name, size, color: product.colorLabel, price: product.price,
      costPrice: product.costPrice, quantity: 1, image: product.image, category: product.category,
      subCategory: product.subCategory, colorKey: product.color, colorHex: product.colorHex,
      styles: product.styles, occasions: product.occasions,
    };
  });
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  const fixedDiscount = plan.code === 'FITCLUB50K' || plan.code?.startsWith('REF-') ? 50000 : null;
  const percent = PERCENT_CODES[plan.code] ?? (items.length >= 2 ? 5 : 0);
  const discount = fixedDiscount ?? Math.round(subtotal * percent / 100);
  const total = subtotal - discount;
  const delivered = plan.status === 'delivered';
  const home = person.addresses[0];
  const order = {
    id: plan.id, userId: person.id, createdAt: plan.at, deliveryMethod: 'shipping', shippingSpeed: 'standard', pickupStore: null,
    customer: { name: person.name, phone: person.phone, email: contact.email, address: home.fullAddress },
    delivery: { provinceCode: '79', wardCode: home.wardCode, location: null },
    items, subtotal, discount, promoCode: plan.code,
    voucherId: plan.code && !plan.code.startsWith('REF-') ? `vc-${plan.code.toLowerCase()}` : undefined,
    pointsUsed: 0, pointsDiscount: 0,
    // Gift wrapping is free from 250 points, which the only gift buyer here has
    giftWrap: Boolean(plan.gift), giftFee: 0, giftMessage: plan.gift || '', vatInvoice: null,
    // Every sample address is in inner Ho Chi Minh City, where delivery is free
    shippingFee: 0, freeShippingReason: 'inner_city', total,
    paymentMethod: plan.pay, transactionRef: plan.pay === 'COD' ? null : `MAU-${plan.id.slice(3)}`,
    paymentStatus: delivered || plan.pay !== 'COD' ? 'paid' : 'pending',
    status: plan.status, source: 'storefront', addedToCloset: Boolean(plan.closet), fitFeedback: plan.feedback || null,
  };
  if (plan.code?.startsWith('REF-')) {
    order.referral = { referrerId: 'usr-sample-vip', points: REFERRAL_POINTS, status: 'awarded' };
  }
  if (plan.link) {
    const click = { subId: plan.link, productId: items[0].productId };
    order.affiliate = { ...orderCommission(db, PARTNER, click, items, { subtotal, discount, pointsDiscount: 0 }), newBuyer: Boolean(plan.newBuyer) };
    if (plan.paidOut) order.affiliate.payoutId = PAYOUT_ID;
  }
  if (delivered || plan.status === 'shipping') {
    order.fulfillment = {
      packedBy: 'Nhân viên Kho Online', packedAt: later(plan.at, 0.5), carrier: 'GHN',
      // Marked as a sample, so nobody takes it for a real parcel
      trackingCode: `MAU-${plan.id.slice(3)}`, verifiedAllSizes: true, verifiedCount: items.length, note: '',
    };
  }
  if (delivered) order.pointsAwarded = Math.round(total / 10000);
  if (plan.status === 'cancelled') Object.assign(order, { customerNote: plan.customerNote, benefitsReleased: true });
  if (plan.exchange) {
    const { id, reason, targetSize, at } = plan.exchange;
    order.exchangeRequest = { id, status: 'pending', reason, targetSize, createdAt: at };
  }
  return order;
}

function exchangeRecord(order) {
  const [item] = order.items;
  const { id, reason, targetSize, createdAt } = order.exchangeRequest;
  return {
    id, orderId: order.id, customerName: order.customer.name, customerPhone: order.customer.phone, userId: order.userId,
    productId: item.productId, productName: item.name, oldSize: item.size, targetSize, quantity: item.quantity,
    color: item.color, colorSlug: '', reason, status: 'pending', createdAt,
  };
}

const newestFirst = (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt);

function buildState(db, person, orders) {
  const mine = orders.filter((order) => order.userId === person.id);
  const pointsHistory = [
    ...person.pointsExtra,
    ...mine.filter((order) => order.pointsAwarded).map((order) => ({
      id: `ph-${order.id}`, delta: order.pointsAwarded, reason: `Tích điểm đơn hoàn tất ${order.id}`, createdAt: later(order.createdAt, 3),
    })),
  ].sort(newestFirst);
  const closet = mine.filter((order) => order.addedToCloset).flatMap((order) => order.items.map((item) => {
    const product = db.products.find((entry) => entry.id === item.productId);
    return {
      id: `closet-${order.id}-${item.productId}`, sku: product.sku, name: `${product.name} · ${product.colorLabel} (Đã mua)`,
      category: product.category, subCategory: product.subCategory, color: product.color, colorLabel: product.colorLabel,
      colorHex: product.colorHex, pattern: product.pattern, styles: product.styles, occasions: product.occasions,
      image: product.image, source: 'purchased', confirmedByUser: true, addedAt: later(order.createdAt, 3),
    };
  }));
  return {
    profile: {
      name: person.name, personalColor: null, marketingOptIn: false, savedOutfits: [],
      ...structuredClone(person.profile), savedAddresses: structuredClone(person.addresses),
    },
    closet,
    credits: {
      balance: 10 - person.creditsUsed.length,
      monthlyQuota: 10,
      quotaResetDate: '2026-12-01',
      reservePerCreditVnd: 200,
      loyaltyPoints: pointsHistory.reduce((sum, entry) => sum + entry.delta, 0),
      ledger: [
        ...structuredClone(person.creditsUsed),
        { id: 'led-welcome', task: 'Tặng 10 Credit chào mừng thành viên FitClub', tier: 0, creditsDelta: 10, costVnd: 0, cached: false, createdAt: person.createdAt },
      ],
    },
    pointsHistory,
  };
}

const NOTIFICATIONS = [
  ['usr-sample-new', 'promo', 'Chào mừng bạn đến với FitClub', 'Mã FITCLUB50K giảm 50.000đ cho đơn từ 399.000đ đã có trong ví của bạn.', '/account', false, '2026-12-23T02:01:00Z'],
  ['usr-sample-loyal', 'order', 'Đơn FM-261222-112 đang được đóng gói', 'Kho đang chuẩn bị quần kaki và áo sơ mi của bạn.', '/orders', false, '2026-12-22T06:00:00Z'],
  ['usr-sample-vip', 'order', 'Đơn FM-261221-111 đang được giao', 'GHN: mã vận đơn MAU-261221-111', '/orders', false, '2026-12-22T03:00:00Z'],
  ['usr-sample-partner', 'order', 'Có đơn mới qua link của bạn', 'Hoa hồng đang tạm tính, bạn nhận được sau khi đơn giao xong và hết hạn đổi trả.', '/affiliate', false, '2026-12-21T06:30:00Z'],
  ['usr-sample-loyal', 'order', 'Đã tiếp nhận yêu cầu đổi trả RMA-MAU110', 'FitMate sẽ kiểm tra kho size L và xác nhận yêu cầu cho đơn FM-261217-110.', '/account', true, '2026-12-20T03:00:00Z'],
  ['usr-sample-vip', 'points', 'Đổi thưởng thành công: Mã RW75K7C41E90B', 'Bạn vừa đổi 200 FitPoint lấy Voucher đổi điểm -75.000đ.', '/checkout', true, '2026-12-15T09:30:00Z'],
  ['usr-sample-partner', 'order', 'Đã chuyển hoa hồng cho bạn', 'FitMate đã chuyển khoản hoa hồng của 2 đơn.', '/affiliate', true, '2026-11-27T04:00:00Z'],
];

const REWARD_VOUCHER = {
  id: 'vc-sample-reward', code: 'RW75K7C41E90B', badge: 'ĐỔI ĐIỂM FITPOINT', title: 'Voucher đổi điểm -75.000đ',
  description: 'Áp dụng đơn từ 399.000đ', type: 'fixed', value: 75000, minSubtotal: 399000, minItems: 1, memberOnly: true,
  active: true, ownerUserId: 'usr-sample-vip', isPrivate: true, maxUses: 1, usedCount: 0,
  expiresAt: '2027-03-15T09:30:00Z', createdAt: '2026-12-15T09:30:00Z',
};

/**
 * Adds the sample accounts and everything that belongs to them. Returns false and changes nothing when they are
 * already there, or when somebody has registered with one of their emails or phone numbers.
 */
export function addSampleAccounts(db, hashPassword) {
  const taken = new Set((db.users || []).flatMap((user) => [user.id, user.email?.toLowerCase(), user.phone]));
  if (PEOPLE.some((person, i) => [person.id, SAMPLE_LOGINS[i].email, person.phone].some((value) => taken.has(value)))) return false;
  const productIds = new Set((db.products || []).map((product) => product.id));
  if (ORDERS.some((plan) => plan.items.some(([productId]) => !productIds.has(productId)))) return false;

  const program = affiliateProgram(db);
  const orders = ORDERS.map((plan) => {
    const index = PEOPLE.findIndex((person) => person.id === plan.user);
    return buildOrder(db, plan, PEOPLE[index], SAMPLE_LOGINS[index]);
  });

  PEOPLE.forEach((person, i) => {
    const { email, password } = SAMPLE_LOGINS[i];
    db.users.push({
      id: person.id, name: person.name, email, phone: person.phone, address: person.addresses[0].fullAddress, role: 'member',
      tier: person.tier, referralCode: person.referralCode, passwordHash: hashPassword(password, `fitmate_${person.id}`),
      vouchers: [...person.vouchers], createdAt: person.createdAt,
    });
    db.userStates[person.id] = buildState(db, person, orders);
    db.savedOutfits.push(...person.outfits.map(([id, title, occasion, itemIds, notes, createdAt]) =>
      ({ id, userId: person.id, title, occasion, itemIds, notes, createdAt })));
  });

  db.orders = [...db.orders, ...orders].sort(newestFirst);
  db.rmaRequests = [...(db.rmaRequests || []), ...orders.filter((order) => order.exchangeRequest).map(exchangeRecord)].sort(newestFirst);
  db.vouchers.push({ ...REWARD_VOUCHER });
  db.notifications = [...db.notifications, ...NOTIFICATIONS.map(([userId, type, title, body, link, read, createdAt], i) =>
    ({ id: `noti-sample-${i + 1}`, userId, type, title, body, link, read, createdAt }))].sort(newestFirst);

  const paid = orders.filter((order) => order.affiliate?.payoutId === PAYOUT_ID);
  const amount = paid.reduce((sum, order) => sum + order.affiliate.commission, 0);
  program.partners.push(structuredClone(PARTNER));
  program.payouts.push({
    id: PAYOUT_ID, partnerId: PARTNER.id, amount, tax: 0, net: amount, orderCount: paid.length, bank: { ...PARTNER.bank },
    status: 'paid', note: 'MAU-CK-261127', resolvedBy: 'Quản trị FitMate', createdAt: '2026-11-26T02:00:00Z', resolvedAt: '2026-11-27T04:00:00Z',
  });
  return true;
}

/** Visits to the partner's links: a few on the days around each order they brought, the same on every server. */
export function sampleAffiliateClicks() {
  return ORDERS.filter((plan) => plan.link).flatMap((plan, i) => Array.from({ length: 7 + (i * 5) % 9 }, (_, n) => ({
    id: `click-sample-${i}-${n}`, code: PARTNER.code, sessionId: `sample-${i}-${n}`, productId: plan.items[0][0], subId: plan.link,
    createdAt: later(plan.at, -(n % 5) - 0.1),
  })));
}

export const sampleOrderIds = ORDERS.map((plan) => plan.id);
