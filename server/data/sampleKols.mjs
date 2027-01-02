// Ready-made KOL campaigns for showing the admin screen, in demo mode only. Two kinds, never mixed:
// 1. Invented people, posts and numbers, "(mẫu)" in their names, to show fees, orders and the ranking. Their posts have
//    no page to open. The first one is the sample affiliate partner, so its orders are the sample orders.
// 2. Real public videos of channels that do not work with FitMate. They carry only what the page itself showed on the
//    day written beside it, no fee, no order and no verdict. What a page does not show stays null.
import { affiliateProgram } from '../services/affiliate.mjs';

const VY = {
  partner: {
    id: 'aff-sample-kol', userId: 'usr-kol-mau', code: 'VYMACDEP512', status: 'active', channel: 'Kênh TikTok mẫu',
    bank: { bankName: 'Vietcombank', accountNo: '0000000512', accountName: 'KOL MAU' }, note: '', createdAt: '2026-11-25T02:00:00Z',
  },
  // No password hash, so nobody can sign in to this account
  user: {
    id: 'usr-kol-mau', name: 'Vy Mặc Đẹp (KOL mẫu)', email: 'kolmau@fitmate.vn', phone: '0900000512', address: '', role: 'member',
    tier: 'FitClub Thành viên mới', referralCode: 'REF-KOLMAU', passwordHash: '', vouchers: [], createdAt: '2026-11-25T02:00:00Z',
  },
};

const KOLS = [
  { id: 'kol-mau-han', name: 'Ngọc Hân phối đồ (mẫu)', platform: 'tiktok', followers: 18500, partnerId: 'aff-sample-01', note: 'Nhận phí thấp, hay trả lời bình luận hỏi size.' },
  { id: 'kol-mau-vy', name: 'Vy Mặc Đẹp (mẫu)', platform: 'tiktok', followers: 412000, partnerId: VY.partner.id, note: 'Kênh giải trí, người xem trẻ.' },
  { id: 'kol-mau-khoa', name: 'Khoa Streetwear (mẫu)', platform: 'instagram', followers: 64000, partnerId: '', note: 'Chưa đăng ký tiếp thị liên kết.' },
];

// Totals seen on each day: date, views, likes, comments, shares
const POSTS = [
  ['han-1', 'cd-mau-1', 'kol-mau-han', 'Ba set đồ công sở', 'video-cong-so', 'prod-36', '2026-10-17', [
    ['2026-10-18', 3200, 240, 18, 9], ['2026-10-24', 9800, 760, 52, 31], ['2026-11-08', 14600, 1120, 74, 46], ['2026-12-05', 16900, 1265, 83, 52]]],
  ['han-2', 'cd-mau-1', 'kol-mau-han', 'Mặc gì đi cà phê cuối tuần', 'video-cuoi-tuan', 'prod-72', '2026-11-08', [
    ['2026-11-09', 2700, 215, 21, 12], ['2026-11-16', 8300, 655, 47, 35], ['2026-12-05', 11800, 902, 61, 44]]],
  ['han-3', 'cd-mau-1', 'kol-mau-han', 'Chọn giày cho người đi bộ nhiều', 'video-giay', 'prod-106', '2026-12-02', [
    ['2026-12-03', 1900, 130, 15, 6], ['2026-12-05', 4100, 288, 29, 14]]],
  ['vy-1', 'cd-mau-1', 'kol-mau-vy', 'Biến hình 5 outfit', 'vy-bien-hinh', 'prod-37', '2026-11-28', [
    ['2026-11-29', 86000, 5100, 210, 340], ['2026-12-02', 198000, 11200, 455, 720], ['2026-12-05', 236000, 12900, 520, 810]]],
];
// Read from the public pages on this day
const READ_ON = '2027-01-02';
const REFERENCES = [
  { id: 'halinh', name: 'Ha Linh Official', platform: 'youtube', channelUrl: 'https://www.youtube.com/@HaLinhOfficial', followers: 2210000,
    title: 'Review 9 áo sơ mi bán chạy dưới 150k', url: 'https://www.youtube.com/watch?v=imTFVk8KHDc', postedAt: '2023-07-06', numbers: [327874, 4445, 194, null] },
  { id: 'fromsue', name: 'From Sue', platform: 'youtube', channelUrl: 'https://www.youtube.com/@FromSue', followers: 96500,
    title: '5 kiểu áo sơ mi đi làm dễ phối đồ', url: 'https://www.youtube.com/watch?v=2B2L5_mq1Ho', postedAt: '2023-09-08', numbers: [5550, 430, 10, null] },
  { id: 'jeanxinh', name: 'Jean Xinh 24', platform: 'tiktok', channelUrl: 'https://www.tiktok.com/@jeansxinh24', followers: 5798,
    title: 'Cách phối áo khoác blazer cho nữ', url: 'https://www.tiktok.com/@jeansxinh24/video/7480896431939652872', postedAt: '2025-03-12', numbers: [394500, 2161, 40, 230] },
  { id: 'haha', name: 'Haha Trendy', platform: 'tiktok', channelUrl: 'https://www.tiktok.com/@haha.trendy', followers: 74700,
    title: '4 cách phối quần jean trắng', url: 'https://www.tiktok.com/@haha.trendy/video/7498359426861059336', postedAt: '2025-04-28', numbers: [57500, 402, 6, 34] },
  { id: 'yody', name: 'YODY', platform: 'facebook', channelUrl: 'https://www.facebook.com/yody.vn', followers: 0,
    title: '3 kiểu xắn tay áo sơ mi', url: 'https://www.facebook.com/yody.vn/videos/1410739125784611/', postedAt: '2020-07-30', numbers: [12601, 92, 19, null] },
];

// Not online yet
const PLANNED = [
  ['khoa-1', 'cd-mau-2', 'kol-mau-khoa', 'Áo khoác dạo phố ngày Tết', 'khoa-ao-khoac', 'prod-58', 'instagram', '2026-12-30'],
  ['han-4', 'cd-mau-2', 'kol-mau-han', 'Đồ đi chúc Tết', 'han-chuc-tet', 'prod-43', 'tiktok', '2027-01-25'],
];

const CAMPAIGNS = [
  { id: 'cd-tham-khao', name: 'Video thời trang tham khảo', startDate: READ_ON, endDate: '2027-02-28', budget: 0, productIds: [],
    note: '', members: REFERENCES.map(({ id }) => ({ kolId: `kol-tk-${id}`, fee: 0, giftCost: 0 })), createdAt: `${READ_ON}T02:00:00Z` },
  { id: 'cd-mau-2', name: 'Đồ Tết 2027 (mẫu)', startDate: '2026-12-25', endDate: '2027-02-05', budget: 2500000, productIds: ['prod-58', 'prod-43'], note: '',
    members: [{ kolId: 'kol-mau-khoa', fee: 1200000, giftCost: 300000 }, { kolId: 'kol-mau-han', fee: 350000, giftCost: 150000 }], createdAt: '2026-12-22T02:00:00Z' },
  { id: 'cd-mau-1', name: 'Phối đồ cuối năm (mẫu)', startDate: '2026-10-15', endDate: '2026-12-20', budget: 4000000, productIds: ['prod-36', 'prod-72', 'prod-106', 'prod-37'], note: '',
    members: [{ kolId: 'kol-mau-han', fee: 300000, giftCost: 120000 }, { kolId: 'kol-mau-vy', fee: 2800000, giftCost: 250000 }], createdAt: '2026-10-12T02:00:00Z' },
];

/** Adds the sample campaigns once. Returns false and changes nothing when campaigns exist or the sample partner does not. */
export function addSampleKols(db) {
  const program = affiliateProgram(db);
  if (db.kol || !program.partners.some((partner) => partner.id === 'aff-sample-01')) return false;
  const products = new Set((db.products || []).map((product) => product.id));
  if ([...POSTS, ...PLANNED].some((row) => !products.has(row[5]))) return false;
  const { user, partner } = VY;
  if (db.users.some((entry) => entry.email === user.email || entry.phone === user.phone) && !db.users.some((entry) => entry.id === user.id)) return false;
  if (!db.users.some((entry) => entry.id === user.id)) db.users.push(structuredClone(user));
  if (!program.partners.some((entry) => entry.id === partner.id)) program.partners.push(structuredClone(partner));
  const online = POSTS.map(([id, campaignId, kolId, title, subId, productId, postedAt, days]) => ({
    id: `bai-mau-${id}`, campaignId, kolId, title, subId, productId, platform: 'tiktok', url: `https://www.tiktok.com/@fitmate-mau/video/${id}`,
    postedAt, deadline: postedAt, sample: true, createdAt: `${postedAt}T02:00:00Z`,
    stats: days.map(([date, views, likes, comments, shares]) => ({ date, views, likes, comments, shares, source: 'manual' })),
  }));
  const planned = PLANNED.map(([id, campaignId, kolId, title, subId, productId, platform, deadline]) => ({
    id: `bai-mau-${id}`, campaignId, kolId, title, subId, productId, platform, url: '', postedAt: '', deadline, createdAt: '2026-12-22T02:00:00Z', stats: [],
  }));
  const real = REFERENCES.map(({ id, title, platform, url, postedAt, numbers: [views, likes, comments, shares] }) => ({
    id: `bai-tk-${id}`, campaignId: 'cd-tham-khao', kolId: `kol-tk-${id}`, title, subId: `tk-${id}`, productId: '', platform, url, postedAt, deadline: '',
    createdAt: `${READ_ON}T02:00:00Z`, stats: [{ date: READ_ON, views, likes, comments, shares, source: 'manual' }],
  }));
  db.kol = {
    kols: [
      ...KOLS.map((kol) => ({ channelUrl: '', contact: '', reference: false, ...kol, createdAt: '2026-10-12T02:00:00Z' })),
      ...REFERENCES.map(({ id, name, platform, channelUrl, followers }) => ({
        id: `kol-tk-${id}`, name, platform, channelUrl, followers, partnerId: '', contact: '', note: '', reference: true, createdAt: `${READ_ON}T02:00:00Z`,
      })),
    ],
    campaigns: structuredClone(CAMPAIGNS),
    posts: [...real, ...planned, ...online],
  };
  return true;
}

/** Visits through the second KOL's link: many people looked, nobody bought. */
export const sampleKolClicks = () => Array.from({ length: 64 }, (_, n) => ({
  id: `click-kol-mau-${n}`, code: VY.partner.code, sessionId: `kol-mau-${n}`, productId: 'prod-37', subId: 'vy-bien-hinh',
  createdAt: new Date(Date.parse('2026-11-28T05:00:00Z') + (n % 7) * 86400000 + n * 60000).toISOString(),
}));
