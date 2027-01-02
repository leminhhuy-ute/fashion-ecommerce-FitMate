import crypto from 'node:crypto';
import { activePartner, affiliateProgram, cleanSubId } from './affiliate.mjs';

// KOL campaigns: who the shop hires, what they post, what it costs and what it sells.
// Orders are never entered by hand. Each post has its own Sub_id on the KOL's affiliate link, so the orders,
// the revenue and the commission of a post come from the affiliate programme.

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_MONEY = 1_000_000_000;
const MAX_COUNT = 10_000_000_000;
const PLATFORM_HOSTS = {
  youtube: ['youtube.com', 'youtu.be'],
  tiktok: ['tiktok.com'],
  facebook: ['facebook.com', 'fb.watch', 'fb.com'],
  instagram: ['instagram.com'],
};
const PLATFORMS = [...Object.keys(PLATFORM_HOSTS), 'other'];
export const STAT_KEYS = ['views', 'likes', 'comments', 'shares'];

export function kolProgram(db) {
  db.kol ||= { kols: [], campaigns: [], posts: [] };
  return db.kol;
}

const fail = (status, message) => Object.assign(new Error(message), { status, kol: true });
const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
const sum = (list, pick) => list.reduce((total, entry) => total + pick(entry), 0);

/** The calendar day in Vietnam, as YYYY-MM-DD. */
export const vnDay = (now = Date.now()) => new Date(now + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

function readNumber(value, max, label) {
  const number = value === undefined || value === null || (typeof value === 'string' && !value.trim()) ? 0 : Number(value);
  if (!Number.isInteger(number) || number < 0 || number > max) {
    throw fail(400, `${label} phải là số nguyên từ 0 đến ${max.toLocaleString('vi-VN')}.`);
  }
  return number;
}

function readDay(value, label, required = true) {
  const day = String(value ?? '');
  if (!day && !required) return '';
  const time = /^\d{4}-\d{2}-\d{2}$/.test(day) ? Date.parse(`${day}T00:00:00Z`) : NaN;
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) throw fail(400, `${label} chưa đúng.`);
  return day;
}

/** A web address without the tracking tail, so the same post is not added twice. */
function readUrl(value, label) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  let url;
  try { url = new URL(raw); } catch { throw fail(400, `${label} phải là địa chỉ đầy đủ, bắt đầu bằng https://.`); }
  if (!['https:', 'http:'].includes(url.protocol) || raw.length > 500) throw fail(400, `${label} phải là địa chỉ đầy đủ, bắt đầu bằng https://.`);
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid|igsh|si$|is_from|sender_device|_[rt]$)/.test(key)) url.searchParams.delete(key);
  }
  return url.href;
}

export function platformOf(url) {
  const host = new URL(url).hostname.toLowerCase();
  return Object.keys(PLATFORM_HOSTS).find((platform) =>
    PLATFORM_HOSTS[platform].some((name) => host === name || host.endsWith(`.${name}`))) || 'other';
}

/** The video id in a YouTube address: watch, short link, Shorts, live or embed. */
export function youtubeId(address) {
  let url;
  try { url = new URL(address); } catch { return null; }
  if (platformOf(url.href) !== 'youtube') return null;
  const id = url.hostname.toLowerCase().endsWith('youtu.be') ? url.pathname.split('/')[1]
    : url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}

const readPlatform = (value) => {
  if (!PLATFORMS.includes(value)) throw fail(400, 'Vui lòng chọn kênh.');
  return value;
};

function find(list, id, message) {
  const entry = list.find((item) => item.id === id);
  if (!entry) throw fail(404, message);
  return entry;
}
const findKol = (program, id) => find(program.kols, id, 'Không tìm thấy KOL.');
const findCampaign = (program, id) => find(program.campaigns, id, 'Không tìm thấy chiến dịch.');
export const findPost = (db, id) => find(kolProgram(db).posts, id, 'Không tìm thấy bài đăng.');

// ---------------------------------------------------------------- KOL profiles

/** Adds a KOL, or changes one when `id` is given. */
export function saveKol(db, input = {}, id) {
  const program = kolProgram(db);
  const kol = id ? findKol(program, id) : { id: newId('kol'), createdAt: new Date().toISOString() };
  const name = text(input.name, 80);
  if (name.length < 2) throw fail(400, 'Vui lòng nhập tên KOL.');
  const reference = input.reference === true;
  if (reference && program.campaigns.some((campaign) => campaign.members.some((member) => member.kolId === kol.id && (member.fee || member.giftCost)))) {
    throw fail(409, 'KOL này đang có phí thuê trong một chiến dịch nên không thể chuyển thành kênh tham khảo.');
  }
  const partnerId = reference ? '' : String(input.partnerId || '');
  if (partnerId) {
    if (!affiliateProgram(db).partners.some((partner) => partner.id === partnerId)) throw fail(400, 'Không tìm thấy mã tiếp thị này.');
    const owner = program.kols.find((entry) => entry.partnerId === partnerId && entry.id !== kol.id);
    if (owner) throw fail(409, `Mã tiếp thị này đã gắn với ${owner.name}.`);
  }
  if (kol.partnerId && partnerId !== kol.partnerId) {
    const sales = salesBySubId(db).get(kol.partnerId);
    if (program.posts.some((post) => post.kolId === kol.id && sales?.has(post.subId))) {
      throw fail(409, 'KOL này đã có đơn qua mã tiếp thị đang gắn, nên không đổi mã được nữa.');
    }
  }
  const values = {
    name, partnerId,
    platform: readPlatform(input.platform),
    channelUrl: readUrl(input.channelUrl, 'Link kênh'),
    // A channel the shop only follows: nobody was hired, so it has no cost, no link and no verdict
    reference,
    followers: readNumber(input.followers, MAX_COUNT, 'Số người theo dõi'),
    contact: text(input.contact, 120),
    note: text(input.note, 300),
  };
  Object.assign(kol, values);
  if (!id) program.kols.unshift(kol);
  return kol;
}

export function removeKol(db, id) {
  const program = kolProgram(db);
  const kol = findKol(program, id);
  if (program.campaigns.some((campaign) => campaign.members.some((member) => member.kolId === id))) {
    throw fail(409, `${kol.name} đang nằm trong một chiến dịch. Hãy bỏ KOL khỏi chiến dịch trước.`);
  }
  program.kols = program.kols.filter((entry) => entry.id !== id);
  return kol;
}

// ---------------------------------------------------------------- Campaigns

export function saveCampaign(db, input = {}, id) {
  const program = kolProgram(db);
  const campaign = id ? findCampaign(program, id) : { id: newId('cd'), members: [], createdAt: new Date().toISOString() };
  const name = text(input.name, 100);
  if (name.length < 3) throw fail(400, 'Vui lòng nhập tên chiến dịch, ít nhất 3 ký tự.');
  const startDate = readDay(input.startDate, 'Ngày bắt đầu');
  const endDate = readDay(input.endDate, 'Ngày kết thúc');
  if (endDate < startDate) throw fail(400, 'Ngày kết thúc phải sau ngày bắt đầu.');
  const productIds = [...new Set(Array.isArray(input.productIds) ? input.productIds.map(String) : [])];
  if (productIds.length > 30) throw fail(400, 'Mỗi chiến dịch quảng bá tối đa 30 sản phẩm.');
  if (productIds.some((productId) => !(db.products || []).some((product) => product.id === productId))) {
    throw fail(400, 'Có sản phẩm không còn trong cửa hàng. Vui lòng chọn lại.');
  }
  const values = { name, startDate, endDate, productIds, budget: readNumber(input.budget, MAX_MONEY, 'Ngân sách'), note: text(input.note, 500) };
  Object.assign(campaign, values);
  if (!id) program.campaigns.unshift(campaign);
  return campaign;
}

export function removeCampaign(db, id) {
  const program = kolProgram(db);
  const campaign = findCampaign(program, id);
  program.campaigns = program.campaigns.filter((entry) => entry.id !== id);
  program.posts = program.posts.filter((post) => post.campaignId !== id);
  return campaign;
}

/** Puts a KOL in the campaign, or changes what they are paid there. */
export function saveMember(db, campaignId, kolId, input = {}) {
  const program = kolProgram(db);
  const campaign = findCampaign(program, campaignId);
  const kol = findKol(program, kolId);
  if (kol.reference && (Number(input.fee) || Number(input.giftCost))) throw fail(400, `${kol.name} là kênh tham khảo nên không có phí thuê hay hàng tặng.`);
  const values = { fee: readNumber(input.fee, MAX_MONEY, 'Phí thuê'), giftCost: readNumber(input.giftCost, MAX_MONEY, 'Giá trị hàng tặng') };
  const member = campaign.members.find((entry) => entry.kolId === kolId);
  if (member) Object.assign(member, values);
  else campaign.members.push({ kolId, ...values });
  return { campaign, kol, ...values };
}

export function removeMember(db, campaignId, kolId) {
  const program = kolProgram(db);
  const campaign = findCampaign(program, campaignId);
  const kol = findKol(program, kolId);
  if (program.posts.some((post) => post.campaignId === campaignId && post.kolId === kolId)) {
    throw fail(409, `${kol.name} còn bài đăng trong chiến dịch này. Hãy xóa các bài đó trước.`);
  }
  campaign.members = campaign.members.filter((member) => member.kolId !== kolId);
  return { campaign, kol };
}

// ---------------------------------------------------------------- Posts and their numbers

/**
 * A post can be added before it is online: the KOL needs its link first. It counts as posted once it has an address.
 */
export function savePost(db, input = {}, id) {
  const program = kolProgram(db);
  const post = id ? findPost(db, id) : { id: newId('bai'), stats: [], createdAt: new Date().toISOString() };
  if (!id) {
    const campaign = findCampaign(program, input.campaignId);
    if (!campaign.members.some((member) => member.kolId === input.kolId)) throw fail(400, 'Hãy chọn một KOL trong chiến dịch.');
    Object.assign(post, { campaignId: campaign.id, kolId: input.kolId });
  }
  const title = text(input.title, 120);
  if (title.length < 3) throw fail(400, 'Vui lòng nhập nội dung bài đăng, ít nhất 3 ký tự.');
  const url = readUrl(input.url, 'Link bài đăng');
  if (!url && post.stats.length) throw fail(409, 'Bài này đã có số liệu nên cần giữ link bài đăng.');
  if (url && program.posts.some((entry) => entry.id !== post.id && entry.url === url)) throw fail(409, 'Link bài đăng này đã có trong danh sách.');
  const postedAt = url ? readDay(input.postedAt || vnDay(), 'Ngày đăng') : '';
  if (postedAt > vnDay()) throw fail(400, 'Ngày đăng không thể ở tương lai.');
  if (post.stats.some((entry) => entry.date < postedAt)) throw fail(400, 'Ngày đăng phải trước ngày có số liệu đầu tiên.');
  const productId = String(input.productId || '');
  if (productId && !(db.products || []).some((product) => product.id === productId)) throw fail(400, 'Không tìm thấy sản phẩm.');
  const subId = String(input.subId ?? '').trim() || post.subId || `kol-${crypto.randomBytes(3).toString('hex')}`;
  if (!cleanSubId(subId)) throw fail(400, 'Sub_id chỉ gồm chữ không dấu, số, gạch ngang, gạch dưới, tối đa 30 ký tự.');
  if (program.posts.some((entry) => entry.id !== post.id && entry.subId === subId)) throw fail(409, 'Sub_id này đã dùng cho bài khác.');
  const values = {
    title, url, postedAt, productId, subId,
    platform: url ? platformOf(url) : readPlatform(input.platform),
    deadline: readDay(input.deadline, 'Hạn đăng', false),
  };
  // A made-up sample post becomes a real one when it gets a real address
  if (post.sample && url !== post.url) delete post.sample;
  Object.assign(post, values);
  if (!id) program.posts.unshift(post);
  return post;
}

export function removePost(db, id) {
  const post = findPost(db, id);
  const program = kolProgram(db);
  program.posts = program.posts.filter((entry) => entry.id !== id);
  return post;
}

function putStats(post, date, numbers, source) {
  post.stats = [...post.stats.filter((entry) => entry.date !== date), { date, ...numbers, source }]
    .sort((a, b) => a.date.localeCompare(b.date));
}

const STAT_LABELS = { views: 'Lượt xem', likes: 'Lượt thích', comments: 'Bình luận', shares: 'Chia sẻ' };
const isBlank = (value) => value === undefined || value === null || String(value).trim() === '';

/** Checks what was typed without changing the post. Only views are required: a channel may hide the others, and they stay null. */
function readStats(post, input) {
  if (!post.url) throw fail(409, 'Hãy thêm link bài đăng trước khi nhập số liệu.');
  const date = readDay(input.date || vnDay(), 'Ngày xem số liệu');
  if (date > vnDay()) throw fail(400, 'Ngày xem số liệu không thể ở tương lai.');
  if (date < post.postedAt) throw fail(400, 'Ngày xem số liệu phải từ ngày đăng bài trở đi.');
  if (isBlank(input.views)) throw fail(400, 'Vui lòng nhập lượt xem.');
  const numbers = Object.fromEntries(STAT_KEYS.map((key) => [key, isBlank(input[key]) ? null : readNumber(input[key], MAX_COUNT, STAT_LABELS[key])]));
  // The usual cause is a missing zero, or two boxes filled in the wrong order
  if (numbers.views > 0 && numbers.likes > numbers.views) throw fail(400, 'Lượt thích đang nhiều hơn lượt xem. Vui lòng kiểm tra lại.');
  return { date, numbers };
}

/** The totals shown under the post on one day. A second entry for the same day replaces the first. */
export function recordStats(db, id, input = {}) {
  const post = findPost(db, id);
  const { date, numbers } = readStats(post, input);
  putStats(post, date, numbers, 'manual');
  return post;
}

/** Numbers of several posts on one day. Nothing is saved when one is wrong, and an empty box keeps what that day already had. */
export function recordManyStats(db, { date, entries } = {}) {
  if (!Array.isArray(entries) || !entries.length || entries.length > 50) throw fail(400, 'Hãy nhập số liệu của ít nhất một bài, tối đa 50 bài mỗi lần.');
  const ready = entries.map((entry) => {
    const post = findPost(db, entry?.id);
    try {
      const read = readStats(post, { ...entry, date });
      const saved = post.stats.find((item) => item.date === read.date);
      for (const key of STAT_KEYS) read.numbers[key] ??= saved?.[key] ?? null;
      return { post, ...read };
    } catch (error) { throw fail(error.status, `${post.title}: ${error.message}`); }
  });
  for (const { post, date: day, numbers } of ready) putStats(post, day, numbers, 'manual');
  return ready.length;
}

export function removeStats(db, id, date) {
  const post = findPost(db, id);
  post.stats = post.stats.filter((entry) => entry.date !== date);
  return post;
}

/** Reads public numbers of YouTube videos. Answers a Map from video id to what YouTube returned. */
export async function fetchYoutubeStats(ids, apiKey) {
  const found = new Map();
  for (let start = 0; start < ids.length; start += 50) {
    const url = `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${ids.slice(start, start + 50).join(',')}`;
    let res;
    try {
      res = await fetch(url, { headers: { 'X-Goog-Api-Key': apiKey }, signal: AbortSignal.timeout(10_000) });
    } catch { throw fail(502, 'Chưa kết nối được YouTube. Vui lòng thử lại sau.'); }
    if (!res.ok) {
      throw fail(502, res.status === 400 || res.status === 403
        ? 'YouTube từ chối yêu cầu. Hãy kiểm tra khóa YOUTUBE_API_KEY, YouTube Data API v3 đã bật chưa và hạn mức trong ngày.'
        : 'YouTube đang lỗi. Vui lòng thử lại sau.');
    }
    for (const item of (await res.json()).items || []) found.set(item.id, item.statistics || {});
  }
  return found;
}

export const youtubePosts = (db) => kolProgram(db).posts.filter((post) => youtubeId(post.url));

/** YouTube gives no share count, and a channel can hide likes or comments. Those keep the last known number, or stay null. */
export function applyYoutubeStats(db, found) {
  let updated = 0;
  const missing = [];
  for (const post of youtubePosts(db)) {
    const statistics = found.get(youtubeId(post.url));
    if (!statistics) { missing.push(post.title); continue; }
    const last = post.stats.at(-1);
    const read = (value, key) => (value === undefined ? last?.[key] ?? null : Number(value) || 0);
    putStats(post, vnDay(), {
      views: read(statistics.viewCount, 'views'), likes: read(statistics.likeCount, 'likes'),
      comments: read(statistics.commentCount, 'comments'), shares: last?.shares ?? null,
    }, 'youtube');
    updated += 1;
  }
  return { updated, missing };
}

// ---------------------------------------------------------------- Results

/** Map of partner id to Map of Sub_id to sales. Cancelled and returned orders do not count. */
function salesBySubId(db) {
  const all = new Map();
  for (const order of db.orders || []) {
    if (!order.affiliate || order.status === 'cancelled' || order.status === 'returned') continue;
    const { partnerId, subId, base, commission } = order.affiliate;
    if (!all.has(partnerId)) all.set(partnerId, new Map());
    const row = all.get(partnerId).get(subId) || { orders: 0, revenue: 0, commission: 0, goodsCost: 0 };
    row.orders += 1;
    row.revenue += base;
    row.commission += commission;
    row.goodsCost += sum((order.items || []).filter((item) => !item.returned), (item) => (Number(item.costPrice) || 0) * item.quantity);
    all.get(partnerId).set(subId, row);
  }
  return all;
}

const ratio = (part, whole) => (whole > 0 ? part / whole : null);

/** Totals of some posts plus what was paid for them. A ratio without a base is null, never zero. */
function results(posts, { fee, giftCost }) {
  const total = Object.fromEntries([...STAT_KEYS, 'clicks', 'orders', 'revenue', 'commission', 'goodsCost']
    .map((key) => [key, sum(posts, (post) => post.result[key])]));
  const interactions = total.likes + total.comments + total.shares;
  const cost = fee + giftCost + total.commission;
  return {
    ...total, interactions, fee, giftCost, cost,
    engagementPct: ratio(interactions * 100, total.views),
    costPer1000Views: ratio(cost * 1000, total.views),
    costPerInteraction: ratio(cost, interactions),
    costPerOrder: ratio(cost, total.orders),
    revenuePerCost: ratio(total.revenue, cost),
    profit: total.revenue - total.goodsCost - cost,
  };
}

const RANK = { rehire: 0, views_only: 1, weak: 2, no_data: 3, reference: 4 };

/**
 * rehire: what was sold covers the goods and everything paid. views_only: at least average views, but fewer orders
 * per view than the others. weak: does not cover its cost. no_data: nothing to judge yet, for the reason given.
 * reference: a channel the shop never hired, so it is not judged.
 */
function judge(kol, average, now) {
  const { result } = kol;
  if (kol.reference) return { verdict: 'reference', reason: 'Kênh tham khảo, chưa hợp tác với FitMate.' };
  if (!kol.posted) return { verdict: 'no_data', reason: 'Chưa có bài nào được đăng.' };
  if (!kol.partnerId) return { verdict: 'no_data', reason: 'Chưa gắn mã tiếp thị nên không đếm được đơn.' };
  if (!result.views) return { verdict: 'no_data', reason: 'Chưa nhập lượt xem.' };
  if (result.orders > 0 && result.profit >= 0) return { verdict: 'rehire', reason: 'Tiền bán được đã bù giá vốn và mọi chi phí.' };
  // A buyer has seven days after the click, so a fresh post is not judged yet
  if (Date.parse(`${kol.firstPostedAt}T00:00:00Z`) + 7 * DAY_MS > now) return { verdict: 'no_data', reason: 'Bài đầu tiên đăng chưa đủ 7 ngày.' };
  if (result.views >= average.views && (result.orders === 0 || result.orders / result.views < average.ordersPerView)) {
    return { verdict: 'views_only', reason: 'Lượt xem từ mức trung bình trở lên nhưng ít người mua.' };
  }
  return { verdict: 'weak', reason: 'Tiền bán được chưa bù giá vốn và chi phí.' };
}

const isOverdue = (post, today) => !post.url && Boolean(post.deadline) && post.deadline < today;

/** Everything the admin screen shows. `clicks` is a Map from "code sub_id" to visits. */
export function kolView(db, clicks, now = Date.now()) {
  const program = kolProgram(db);
  const today = vnDay(now);
  const sales = salesBySubId(db);
  const partners = new Map(affiliateProgram(db).partners.map((partner) => [partner.id, partner]));
  const users = new Map((db.users || []).map((user) => [user.id, user]));
  const partnerOf = new Map(program.kols.map((kol) => [kol.id, partners.get(kol.partnerId)]));

  const posts = program.posts.map((post) => {
    const partner = partnerOf.get(post.kolId);
    const sold = (partner && sales.get(partner.id)?.get(post.subId)) || { orders: 0, revenue: 0, commission: 0, goodsCost: 0 };
    const last = post.stats.at(-1);
    const numbers = Object.fromEntries(STAT_KEYS.map((key) => [key, last ? last[key] : 0]));
    return {
      ...post, overdue: isOverdue(post, today),
      result: {
        ...numbers, ...sold, clicks: (partner && clicks.get(`${partner.code} ${post.subId}`)) || 0,
        // A page that hides all three has an unknown rate, not a rate of zero
        engagementPct: [numbers.likes, numbers.comments, numbers.shares].every((value) => value === null) ? null
          : ratio((numbers.likes + numbers.comments + numbers.shares) * 100, numbers.views),
      },
    };
  });

  const campaigns = program.campaigns.map((campaign) => {
    const mine = posts.filter((post) => post.campaignId === campaign.id);
    const members = campaign.members.map((member) => ({ ...member, result: results(mine.filter((post) => post.kolId === member.kolId), member) }));
    return {
      ...campaign, members,
      reference: members.length > 0 && campaign.members.every((member) => program.kols.find((kol) => kol.id === member.kolId)?.reference),
      posted: mine.filter((post) => post.url).length,
      status: today < campaign.startDate ? 'upcoming' : today > campaign.endDate ? 'ended' : 'running',
      overdue: mine.filter((post) => post.overdue).length,
      result: results(mine, { fee: sum(campaign.members, (member) => member.fee), giftCost: sum(campaign.members, (member) => member.giftCost) }),
    };
  });

  const ranked = program.kols.map((kol) => {
    const mine = posts.filter((post) => post.kolId === kol.id);
    const deals = program.campaigns.flatMap((campaign) => campaign.members.filter((member) => member.kolId === kol.id));
    const online = mine.filter((post) => post.url);
    // A fee for work that is not online yet says nothing about how the KOL performs
    const started = program.campaigns.filter((campaign) => online.some((post) => post.campaignId === campaign.id))
      .flatMap((campaign) => campaign.members.filter((member) => member.kolId === kol.id));
    const partner = partnerOf.get(kol.id);
    return {
      ...kol,
      partnerId: partner ? kol.partnerId : '',
      partnerCode: partner?.code || '',
      // The link of a paused partner opens the product but no longer counts
      linkActive: Boolean(partner && activePartner(db, partner.code)),
      campaigns: deals.length, posted: online.length,
      firstPostedAt: online.map((post) => post.postedAt).sort()[0] || '',
      result: results(mine, { fee: sum(started, (deal) => deal.fee), giftCost: sum(started, (deal) => deal.giftCost) }),
    };
  });
  const measured = ranked.filter((kol) => !kol.reference && kol.partnerId && kol.result.views > 0);
  const views = sum(measured, (kol) => kol.result.views);
  const average = { views: views / (measured.length || 1), ordersPerView: sum(measured, (kol) => kol.result.orders) / (views || 1) };
  const kols = ranked.map((kol) => ({ ...kol, ...judge(kol, average, now) }))
    .sort((a, b) => RANK[a.verdict] - RANK[b.verdict] || (b.result.revenuePerCost ?? -1) - (a.result.revenuePerCost ?? -1) || b.result.views - a.result.views);

  return {
    today, kols, campaigns, posts,
    partners: [...partners.values()].filter((partner) => partner.status === 'active' || partner.status === 'paused')
      .map((partner) => ({ id: partner.id, code: partner.code, name: users.get(partner.userId)?.name || 'Tài khoản đã xóa' })),
  };
}

/** Posts that are past their deadline and still have no address. */
export function kolTodo(db, now = Date.now()) {
  const today = vnDay(now);
  return kolProgram(db).posts.filter((post) => isOverdue(post, today)).length;
}
