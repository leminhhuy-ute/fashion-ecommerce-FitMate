// Reads what a shopper asks for in the chat, keeps it across turns, and finds matching products.
// Everything here works on catalogue data only: no invented garments, prices, sizes or body measurements.

import { adviseSize, parseVietnamesePrompt } from './engines.mjs';

// JS \b only knows ASCII letters, so a word such as "áo" never matched. These edges know Vietnamese letters.
export const viWord = (source, flags = 'iu') => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, flags);

// "Rẻ hơn 449.000đ" is kept as a 448.999đ ceiling and still read out as 449.000đ
export const vnd = (n) => `${(Number(n) % 1000 === 999 ? Number(n) + 1 : Number(n)).toLocaleString('vi-VN')}đ`;
const textOf = (p) => `${p.name} ${p.subCategory || ''}`.toLowerCase();
const named = (source) => {
  const rx = viWord(source);
  return (p) => rx.test(textOf(p));
};
const inCategory = (category, source) => {
  const rx = source && viWord(source);
  return (p) => p.category === category && (!rx || rx.test(textOf(p)));
};

// =========================================================================
// 1. GARMENTS
// =========================================================================
// The first match wins, so narrower names come first. Garments the shop may not carry are listed too: the test
// then finds nothing and the shopper is told so, instead of being shown something else.
const GARMENTS = [
  { label: 'áo phao', ask: 'áo phao|khoác phao|phao', test: inCategory('outerwear', 'phao'), wider: 'áo khoác' },
  { label: 'áo giữ nhiệt', ask: 'giữ nhiệt', test: inCategory('top', 'giữ nhiệt'), wider: 'áo khoác' },
  { label: 'áo mưa', ask: 'áo mưa', test: named('áo mưa'), wider: 'áo khoác gió' },
  { label: 'áo khoác gió', ask: 'khoác gió|áo gió', test: inCategory('outerwear', 'gió'), wider: 'áo khoác' },
  { label: 'áo khoác dù', ask: 'khoác dù|áo dù', test: inCategory('outerwear', 'dù'), wider: 'áo khoác' },
  { label: 'áo khoác dạ', ask: 'khoác dạ|áo dạ', test: inCategory('outerwear', 'dạ'), wider: 'áo khoác' },
  { label: 'áo khoác da lộn', ask: 'da lộn', test: inCategory('outerwear', 'da lộn'), wider: 'áo khoác' },
  { label: 'áo khoác nỉ', ask: 'khoác nỉ', test: inCategory('outerwear', 'nỉ'), wider: 'áo khoác' },
  { label: 'áo bomber', ask: 'bomber', test: named('bomber'), wider: 'áo khoác' },
  { label: 'áo hoodie', ask: 'hoodie', test: named('hoodie'), wider: 'áo khoác' },
  { label: 'áo blazer, vest', ask: 'blazer|áo vest|suit', test: named('blazer|vest|suit'), wider: 'áo khoác' },
  { label: 'áo cardigan', ask: 'cardigan', test: named('cardigan'), wider: 'áo khoác' },
  { label: 'áo sweater', ask: 'sweater', test: named('sweater'), wider: 'áo khoác' },
  { label: 'áo gile', ask: 'gile|ghi lê', test: named('gile'), wider: 'áo kiểu' },
  { label: 'áo khoác', ask: 'áo khoác|khoác|jacket', test: inCategory('outerwear'), wider: 'áo' },
  { label: 'áo dài', ask: 'áo dài(?! tay)', test: named('áo dài(?! tay)'), wider: 'áo kiểu' },
  { label: 'đồ bơi', ask: 'đồ bơi|bikini|áo tắm|áo bơi|quần bơi', test: named('đồ bơi|bikini|áo tắm|quần bơi'), wider: 'quần short' },
  { label: 'đồ ngủ', ask: 'đồ ngủ|pijama|pyjama', test: named('đồ ngủ|pijama'), wider: 'áo thun' },
  { label: 'đồ lót', ask: 'đồ lót|áo lót|quần lót', test: named('đồ lót|áo lót|quần lót'), wider: 'áo thun' },
  { label: 'váy, đầm', ask: 'váy|đầm|dạ hội', test: named('váy|đầm'), wider: 'áo kiểu' },
  { label: 'áo polo', ask: 'polo', test: named('polo'), wider: 'áo' },
  { label: 'áo sơ mi', ask: 'sơ mi', test: named('sơ mi'), wider: 'áo' },
  { label: 'áo tank top', ask: 'tank top|áo ba lỗ', test: named('tank top'), wider: 'áo thun' },
  { label: 'áo kiểu', ask: 'áo kiểu|blouse', test: named('áo kiểu|blouse'), wider: 'áo' },
  { label: 'áo len', ask: 'áo len', test: (p) => p.category !== 'bottom' && named('len|dệt kim')(p), wider: 'áo khoác' },
  { label: 'áo thun', ask: 'áo thun|áo phông|t-?shirt|tee', test: named('áo thun'), wider: 'áo' },
  { label: 'quần short', ask: 'quần short|quần đùi|short', test: inCategory('bottom', 'short'), wider: 'quần' },
  { label: 'quần jogger', ask: 'jogger', test: inCategory('bottom', 'jogger'), wider: 'quần' },
  { label: 'quần jeans', ask: 'quần jeans?|jeans?|quần denim', test: (p) => /jean/i.test(p.subCategory || ''), wider: 'quần' },
  { label: 'quần âu', ask: 'quần âu|quần tây|smart pants', test: inCategory('bottom', 'quần âu|quần tây|smart pants'), wider: 'quần' },
  { label: 'quần kaki', ask: 'quần kaki|chinos?', test: inCategory('bottom', 'kaki|chinos?'), wider: 'quần' },
  { label: 'giày cao gót', ask: 'cao gót', test: named('cao gót'), wider: 'giày' },
  { label: 'giày loafer', ask: 'loafer|giày tây', test: named('loafer|giày tây'), wider: 'giày' },
  { label: 'dép, sandal', ask: 'dép|sandal', test: named('dép|sandal'), wider: 'giày' },
  { label: 'khăn choàng', ask: 'khăn choàng|khăn quàng|khăn len', test: named('khăn'), wider: 'phụ kiện' },
  { label: 'găng tay', ask: 'găng tay|bao tay', test: named('găng tay'), wider: 'phụ kiện' },
  { label: 'thắt lưng', ask: 'thắt lưng|dây nịt', test: named('thắt lưng'), wider: 'phụ kiện' },
  { label: 'vớ', ask: 'vớ|đôi tất|tất chân', test: named('vớ|tất'), wider: 'phụ kiện' },
  { label: 'cà vạt', ask: 'cà vạt|cavat', test: named('cà vạt'), wider: 'phụ kiện' },
  { label: 'đồng hồ', ask: 'đồng hồ', test: named('đồng hồ'), wider: 'phụ kiện' },
];

// Broad words: whichever the shopper says first is the one they are after ("áo có túi" is a top).
const BROAD_GARMENTS = [
  { label: 'quần', ask: 'quần', test: inCategory('bottom') },
  { label: 'áo', ask: 'áo', test: (p) => p.category === 'top' || p.category === 'outerwear' },
  { label: 'giày', ask: 'giày|sneaker', test: inCategory('footwear') },
  { label: 'balo', ask: 'balo|ba lô', test: named('balo') },
  { label: 'túi', ask: 'túi', test: inCategory('accessory', 'túi') },
  { label: 'nón', ask: 'mũ|nón', test: inCategory('accessory', 'mũ|nón') },
  { label: 'phụ kiện', ask: 'phụ kiện', test: inCategory('accessory') },
];
for (const g of [...GARMENTS, ...BROAD_GARMENTS]) g.rx = viWord(g.ask);

const NOT_WANTED = /(?<!\p{L})(?:không|tránh|đừng)\s+(?:cần|thích|lấy|mặc|muốn|phải)\s+[^,.;!?]+/giu;

export function detectGarment(normText) {
  const text = normText.replace(NOT_WANTED, ' ').replace(viWord('quần áo|áo quần', 'giu'), ' ');
  const narrow = GARMENTS.find((g) => g.rx.test(text));
  if (narrow) return narrow;
  return BROAD_GARMENTS.map((g) => ({ g, at: text.search(g.rx) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)[0]?.g || null;
}

// =========================================================================
// 2. SIZE, PRICE, COLOUR AND BODY MEASUREMENTS
// =========================================================================
function detectSize(normText, rawText) {
  const spoken = normText.match(/(?<!\p{L})size\s*(xs|s|m|l|xl|xxl|2xl|3xl|4xl|3[5-9]|4[0-6])(?![\p{L}\p{N}])/iu);
  if (spoken) return spoken[1].toUpperCase();
  // "Áo khoác nam đen L": a lone capital letter is a size, a lowercase one is usually slang
  const lone = rawText.match(/(?<![\p{L}\p{N}.,'-])(?<!\d\s)(XS|S|M|L|XL|XXL|2XL|3XL)(?![\p{L}\p{N}'-])(?!\s*\d)/u);
  return lone ? lone[1] : null;
}

const UNIT = 'k|nghìn|ngàn|triệu|tr|đ';
function toVnd(number, unit) {
  if (/^\d{1,3}([.,]\d{3})+$/.test(number)) return parseInt(number.replace(/[.,]/g, ''), 10);
  const value = parseFloat(number.replace(',', '.'));
  return Math.round(value * (/^tr/i.test(unit) ? 1e6 : /^đ$/i.test(unit) ? 1 : 1000));
}

const PRICE_RANGE = new RegExp(`(\\d+(?:[.,]\\d+)*)\\s*(${UNIT})?\\s*(?:đến|tới|-|–|~)\\s*(\\d+(?:[.,]\\d+)*)\\s*(${UNIT})(?!\\p{L})`, 'iu');
const PRICE_FLOOR = new RegExp(
  `(?<!\\p{L})(?:(?<!(?:rẻ|thấp|ít|không)\\s)(?:trên|hơn)|tối thiểu|ít nhất|từ(?=[^,.;]*trở lên))\\s+(\\d+(?:[.,]\\d+)*)\\s*(${UNIT})(?!\\p{L})`,
  'iu'
);

export function detectPrice(normText, budget) {
  const range = normText.match(PRICE_RANGE);
  if (range) {
    const ends = [toVnd(range[1], range[2] || range[4]), toVnd(range[3], range[4])].sort((a, b) => a - b);
    return { min: ends[0], max: ends[1] };
  }
  const floor = normText.match(PRICE_FLOOR);
  if (floor) return { min: toVnd(floor[1], floor[2]), max: null };
  return budget ? { min: null, max: budget } : null;
}

const COLOR_NAMES = {
  black: 'đen', white: 'trắng', cream: 'kem', beige: 'be', indigo: 'xanh đậm', skyblue: 'xanh nhạt', olive: 'xanh rêu',
  charcoal: 'xám than', grey: 'xám', camel: 'nâu sáng', espresso: 'nâu', khaki: 'kaki', red: 'đỏ', pink: 'hồng',
  orange: 'cam', purple: 'tím', yellow: 'vàng', silver: 'bạc',
};

function detectColors(normText, parsed) {
  const text = normText.replace(NOT_WANTED, ' ');
  let colors = [...parsed.colors];
  // The parser reads only two-word blues, so a plain "xanh" was dropped without a word
  if (viWord('xanh lá|xanh cốm').test(text)) colors = ['olive'];
  else if (viWord('xanh').test(text) && !colors.some((c) => ['indigo', 'skyblue', 'olive'].includes(c))) {
    colors.push('indigo', 'skyblue', 'olive');
  }
  if (viWord('vàng').test(text)) colors.push('yellow');
  if (viWord('màu bạc').test(text)) colors.push('silver');
  if (colors.includes('grey')) colors.push('charcoal');
  if (colors.includes('espresso')) colors.push('camel');
  return [...new Set(colors)].filter((c) => !parsed.excludedColors.includes(c));
}

function colorPhrase(colors) {
  if (['indigo', 'skyblue', 'olive'].every((c) => colors.includes(c))) return 'xanh';
  const main = colors.filter((c) => !(c === 'charcoal' && colors.includes('grey')) && !(c === 'camel' && colors.includes('espresso')));
  return main.map((c) => COLOR_NAMES[c] || c).join(' hoặc ');
}

// Reads only what was said. A missing height or weight stays missing.
export function detectBody(normText) {
  let height = null;
  const metres = normText.match(/(?<!\d)1\s*m\s*(\d{1,2})(?!\d)/) || normText.match(/(?<!\d)1[.,](\d{2})\s*m(?!\p{L})/u);
  const centimetres = normText.match(/(?<!\d)(1\d{2}|2[01]\d)\s*cm/) || normText.match(/cao\s*(1[3-9]\d|2[01]\d)(?!\d)/);
  if (metres) height = 100 + parseInt(metres[1].padEnd(2, '0'), 10);
  else if (centimetres) height = parseInt(centimetres[1], 10);
  const weight = normText.match(/(?<!\d)(\d{2,3})\s*(?:kg|ký|kí|cân)(?!\p{L})/u) || normText.match(/nặng\s*(\d{2,3})(?!\d)/);
  return {
    heightCm: height,
    weightKg: weight ? parseInt(weight[1], 10) : null,
    fitPreference: /(rộng|oversize|thoải mái)/.test(normText) ? 'relaxed' : viWord('ôm|gọn|slim').test(normText) ? 'slim' : null,
  };
}

// =========================================================================
// 3. ONE TURN, AND THE REQUEST KEPT ACROSS TURNS
// =========================================================================
const ASKS_OUTFIT = /(phối đồ|phối với|mặc với|mặc cùng|mix đồ|gợi ý set|lên set|lịch mặc|outfit|set đồ|(?:phối|gợi ý|tìm|lên)(?: [^ .,?!]+){0,3} bộ(?! sưu tập)(?![^ .,?!]))/;
const ASKS_WHAT_TO_WEAR = /(?<!\p{L})(?:mặc|diện|bận)\s+(?:(?:đồ|áo|quần|trang phục)\s+)?(?:gì|sao|thế nào|như thế nào|như nào|ra sao)(?!\p{L})/u;
const ASKS_SIZE = /(chọn size|tư vấn size|mặc size|size nào|size gì|size mấy|size bao nhiêu|bảng size|vừa size)/;
export const ASKS_CHEAPER = /(rẻ hơn|thấp hơn|mềm hơn|tiết kiệm hơn)/;
export const ASKS_OTHER_COLOR = /(màu khác|màu nào khác|còn màu nào|còn màu gì|có màu gì|có màu nào|có những màu|đổi màu|khác màu)/;

// "Mua áo khoác cho bạn gái" says who will wear it
const FOR_HER = viWord('(?:cho|tặng) (?:bạn gái|vợ|mẹ|má|chị|em gái|chị gái|con gái|bà)(?: \\p{L}+)?');
const FOR_HIM = viWord('(?:cho|tặng) (?:bạn trai|chồng|ba|bố|em trai|anh trai|con trai|ông)(?: \\p{L}+)?');
const wearerGender = (text) => (FOR_HER.test(text) ? 'nu' : FOR_HIM.test(text) ? 'nam' : null);

export function readTurn(rawText, normText, closet = []) {
  const parsed = parseVietnamesePrompt(normText, null, closet);
  const garment = detectGarment(normText);
  const asksWhatToWear = ASKS_WHAT_TO_WEAR.test(normText);
  const asksOutfit = ASKS_OUTFIT.test(normText);
  const asksSize = ASKS_SIZE.test(normText);
  const body = detectBody(normText);
  const warm = parsed.weatherMode === 'warm' || viWord('rét|lạnh|se lạnh').test(normText);
  const anyOk = (words) => new RegExp(`(?:${words})\\s+(?:nào|gì)?\\s*(?:cũng được|cũng ok|không quan trọng)|bỏ (?:điều kiện )?(?:${words})`).test(normText);
  return {
    parsed,
    garment,
    gender: parsed.detected.gender || wearerGender(normText),
    size: detectSize(normText, rawText),
    price: detectPrice(normText, parsed.detected.budget),
    colors: detectColors(normText, parsed),
    excludedColors: parsed.excludedColors,
    occasion: parsed.detected.occasion,
    style: parsed.detected.style,
    weather: parsed.weatherMode === 'cool' && !warm ? 'cool' : warm ? 'warm' : null,
    rain: /trời mưa|mùa mưa|đi mưa/.test(normText),
    daLat: normText.includes('đà lạt'),
    beach: normText.includes('đi biển'),
    body,
    asksOutfit,
    asksWhatToWear,
    asksSize,
    // Measurements on their own: a size question, unless they were given to dress the shopper
    givesBody: !asksSize && !asksOutfit && !asksWhatToWear && Boolean(body.heightCm || body.weightKg),
    asksCheaper: ASKS_CHEAPER.test(normText),
    anyPrice: anyOk('giá|ngân sách') || /(tăng ngân sách|không giới hạn (?:giá|ngân sách))/.test(normText),
    anyColor: anyOk('màu'),
    anySize: anyOk('size'),
  };
}

export const emptyRequest = () => ({
  mode: null, garment: null, gender: 'all', size: null, minPrice: null, maxPrice: null, outfitMax: null, colors: [], excludedColors: [],
  occasion: null, style: null, weather: null, rain: false, daLat: false, beach: false, heightCm: null, weightKg: null, fitPreference: null,
});

/** Changes only what this turn mentions; everything else the shopper asked for stays. */
export function applyTurn(request, turn) {
  const next = { ...request };
  const newOutfit = (turn.asksOutfit || turn.asksWhatToWear) && !turn.asksSize;
  if (newOutfit) Object.assign(next, { mode: 'outfit', garment: null, colors: [], outfitMax: null });
  else if (turn.asksSize || (turn.givesBody && (request.mode !== 'outfit' || turn.garment))) next.mode = 'size';
  else if (turn.garment) next.mode = 'search';
  if (turn.garment && !newOutfit) next.garment = turn.garment;
  if (turn.gender) next.gender = turn.gender;
  if (turn.size) next.size = turn.size;
  if (turn.anySize) next.size = null;
  if (turn.price) Object.assign(next, { minPrice: turn.price.min, maxPrice: turn.price.max, outfitMax: null });
  if (turn.anyPrice && !turn.price) Object.assign(next, { minPrice: null, maxPrice: null });
  if (turn.excludedColors.length) {
    next.excludedColors = [...new Set([...next.excludedColors, ...turn.excludedColors])];
    next.colors = next.colors.filter((c) => !turn.excludedColors.includes(c));
  }
  if (turn.colors.length) {
    next.colors = turn.colors;
    next.excludedColors = next.excludedColors.filter((c) => !turn.colors.includes(c));
  }
  if (turn.anyColor) next.colors = [];
  if (turn.occasion) next.occasion = turn.occasion;
  if (turn.style) next.style = turn.style;
  if (turn.weather || turn.rain) Object.assign(next, { weather: turn.weather, rain: turn.rain, daLat: turn.daLat, beach: turn.beach });
  for (const key of ['heightCm', 'weightKg', 'fitPreference']) if (turn.body[key]) next[key] = turn.body[key];
  return next;
}

const NO_SIZE = /^(balo|túi|nón|phụ kiện|khăn|găng|thắt lưng|vớ|cà vạt|đồng hồ)/;

/** The size asked for, if it applies to this garment: an "L" kept from a shirt says nothing about shoes. */
export function sizeFor(r) {
  if (!r.size || !r.garment) return r.size;
  if (NO_SIZE.test(r.garment.label)) return null;
  const shoes = /^(giày|dép)/.test(r.garment.label);
  return shoes === (sizeKind(r.size) === 'shoe') ? r.size : null;
}

/** "áo khoác nam màu đen size XL dưới 640.000đ" */
export function describeRequest(r, fallback = 'mẫu') {
  const price = r.minPrice && r.maxPrice ? ` từ ${vnd(r.minPrice)} đến ${vnd(r.maxPrice)}`
    : r.maxPrice ? ` dưới ${vnd(r.maxPrice)}` : r.minPrice ? ` từ ${vnd(r.minPrice)} trở lên` : '';
  return [
    r.garment?.label || fallback,
    r.gender === 'nam' ? ' nam' : r.gender === 'nu' ? ' nữ' : '',
    r.colors.length ? ` màu ${colorPhrase(r.colors)}` : '',
    r.brand ? ` FITMATE ${r.brand.toUpperCase()}` : '',
    sizeFor(r) ? ` size ${sizeFor(r)}` : '',
    price,
    r.excludedColors.length ? `, trừ màu ${colorPhrase(r.excludedColors)},` : '',
  ].join('');
}

// =========================================================================
// 4. SEARCH
// =========================================================================
/** Colourways sold on this product's own page, each with its own photo and stock. */
export function ownColorways(p) {
  const own = (p.colorOptions || []).filter((o) => !o.linkedProductId || o.linkedProductId === p.id);
  if (!own.length) return [{ colorKey: p.color, label: p.colorLabel, image: p.image, variants: p.variants || [] }];
  return own.map((o, i) => ({ ...o, colorKey: i === 0 ? p.color : o.colorKey, variants: i > 0 && o.variants?.length ? o.variants : p.variants || [] }));
}

const isFree = (v) => String(v.size).toLowerCase() === 'free';
const sizeKind = (size) => (/^\d+$/.test(size) ? 'shoe' : 'clothes');

function hasSize(variants, size) {
  const live = variants.filter((v) => v.stock > 0);
  if (!live.length) return false;
  // One-size items, and a clothes size kept from earlier turns while looking at shoes, are not ruled out
  if (!size || live.every(isFree) || !variants.some((v) => !isFree(v) && sizeKind(v.size) === sizeKind(size))) return true;
  return live.some((v) => String(v.size).toUpperCase() === size);
}

/** The product shown in the colourway that fits the request, or null. */
export function fitProduct(p, r) {
  if (r.garment && !r.garment.test(p)) return null;
  if (r.gender !== 'all' && p.gender !== r.gender && p.gender !== 'unisex') return null;
  if (r.maxPrice && p.price > r.maxPrice) return null;
  if (r.minPrice && p.price < r.minPrice) return null;
  if (r.brand && !String(p.brand || '').toLowerCase().includes(r.brand)) return null;
  const way = ownColorways(p).find(
    (c) => (!r.colors.length || r.colors.includes(c.colorKey)) && !r.excludedColors.includes(c.colorKey) && hasSize(c.variants, r.size)
  );
  if (!way) return null;
  return { ...p, color: way.colorKey, colorLabel: way.label || p.colorLabel, image: way.image || p.image, variants: way.variants, colorSlug: way.slug || null };
}

export const findProducts = (catalog, r) => catalog.map((p) => fitProduct(p, r)).filter(Boolean);

/** What to say when nothing fits. Asks before changing any of the shopper's conditions. */
export function explainNoMatch(catalog, r) {
  const wanted = describeRequest(r);
  if (r.garment && !catalog.some(r.garment.test)) {
    const wider = r.garment.wider;
    return {
      reply: `FitMate hiện chưa bán ${r.garment.label}. Bạn có muốn xem ${wider} không?`,
      chips: [`Cho mình xem ${wider}${r.gender === 'nam' ? ' nam' : r.gender === 'nu' ? ' nữ' : ''}`],
    };
  }
  const offers = [];
  const chips = [];
  if (r.maxPrice || r.minPrice) {
    const prices = findProducts(catalog, { ...r, minPrice: null, maxPrice: null }).map((p) => p.price);
    const above = prices.filter((x) => r.maxPrice && x > r.maxPrice);
    const below = prices.filter((x) => r.minPrice && x < r.minPrice);
    if (above.length) {
      const from = Math.min(...above);
      offers.push(`tăng ngân sách một chút (có mẫu từ ${vnd(from)})`);
      chips.push(`Dưới ${Math.ceil((from + 1) / 10000) * 10}k`);
    } else if (below.length) {
      offers.push(`xem mẫu giá thấp hơn (cao nhất ${vnd(Math.max(...below))})`);
      chips.push('Giá nào cũng được');
    }
  }
  if (r.colors.length && findProducts(catalog, { ...r, colors: [] }).length) {
    offers.push('xem màu khác');
    chips.push('Màu nào cũng được');
  }
  if (sizeFor(r) && findProducts(catalog, { ...r, size: null }).length) {
    offers.push('xem size khác');
    chips.push('Size nào cũng được');
  }
  if (r.garment?.wider) {
    offers.push(`xem kiểu ${r.garment.wider} khác`);
    chips.push(`Cho mình xem ${r.garment.wider}`);
  }
  const question = offers.length
    ? `Bạn muốn ${offers.length > 1 ? `${offers.slice(0, -1).join(', ')} hay ${offers.at(-1)}` : `${offers[0]} không`}?`
    : 'Bạn muốn đổi điều kiện nào để mình tìm lại?';
  return { reply: `Mình chưa tìm thấy ${wanted} còn hàng. ${question}`, chips: chips.slice(0, 3) };
}

// =========================================================================
// 5. PRODUCTS NAMED BY THE SHOPPER ("Frost Shield", "Impulse")
// =========================================================================
const STYLE_WORDS = new Set(
  ('fitmate form regular relaxed oversize slimfit slim basic classic cotton compact denim jeans polo oxford sneaker hoodie bomber cardigan ' +
    'sweater jacket jogger kaki khaki short shorts cargo blouse graphic racing urban smart essentials atelier move heritage wash streetwear ' +
    'tank balo gile capri pants size nam trong thanh trang mini chun cao gian form loose boxy wide pastel').split(' ')
);

// "áo phao" describes a kind of garment, so "phao" never counts as a product's own name
const GARMENT_WORDS = new Set([...GARMENTS, ...BROAD_GARMENTS].flatMap((g) => g.ask.toLowerCase().split(/[^\p{L}\p{N}]+/u)));

export function findNamedProducts(normText, catalog, garment) {
  const words = [...new Set(normText.split(/[^\p{L}\p{N}]+/u).filter((w) => /^[a-z]{4,}$/.test(w) && !STYLE_WORDS.has(w) && !GARMENT_WORDS.has(w)))];
  if (!words.length) return [];
  const names = catalog.map((p) => ({ p, words: new Set(p.name.toLowerCase().split(/[^\p{L}\p{N}]+/u)) }));
  const distinctive = words.filter((w) => {
    const count = names.filter((n) => n.words.has(w)).length;
    return count > 0 && count <= 4;
  });
  const scored = names
    .map(({ p, words: own }) => ({ p, score: distinctive.filter((w) => own.has(w)).length }))
    .filter((x) => x.score > 0);
  const inGarment = garment ? scored.filter((x) => garment.test(x.p)) : [];
  return (inGarment.length ? inGarment : scored).sort((a, b) => b.score - a.score || (b.p.soldCount || 0) - (a.p.soldCount || 0)).slice(0, 3).map((x) => x.p);
}

// =========================================================================
// 6. SIZE FROM THE PRODUCT'S OWN CHART
// =========================================================================
const SLACK = 3; // cm or kg outside a chart row that still counts as that size

/** { size } when the chart covers these measurements, otherwise { reason } saying why staff should help. */
export function sizeFromChart(product, { heightCm, weightKg, fitPreference }) {
  const chart = product.sizeChart || [];
  if (!chart.length) return { reason: 'mẫu này chưa có bảng size' };
  if (chart.every(isFree)) return { size: 'Free' };
  const within = (value, min, max) => value >= min - SLACK && value <= max + SLACK;
  if (chart.some((row) => within(heightCm, row.minHeight, row.maxHeight) && within(weightKg, row.minWeight, row.maxWeight))) {
    return { size: adviseSize(product, { heightCm, weightKg, fitPreference: fitPreference || 'regular' }).recommendedSize };
  }
  const byHeight = chart.find((row) => within(heightCm, row.minHeight, row.maxHeight));
  const byWeight = chart.find((row) => within(weightKg, row.minWeight, row.maxWeight));
  if (byHeight && byWeight) return { reason: `chiều cao hợp size ${byHeight.size} nhưng cân nặng hợp size ${byWeight.size}` };
  const low = chart[0];
  const high = chart.at(-1);
  return { reason: `bảng size chỉ từ ${low.minHeight}cm, ${low.minWeight}kg đến ${high.maxHeight}cm, ${high.maxWeight}kg` };
}

// =========================================================================
// 7. WHAT TO WEAR
// =========================================================================
const WEATHER_ADVICE = {
  daLat: 'Đà Lạt lạnh vào sáng sớm và tối, trưa có nắng, nên bạn mặc nhiều lớp để dễ cởi bớt: áo dài tay, áo khoác và quần dài. Buổi tối nên có áo khoác dày hoặc áo phao để giữ ấm.',
  warm: 'Trời se lạnh, bạn có thể phối áo dài tay với áo khoác mỏng và quần dài. Nếu trời rét, bạn nên mặc thêm áo giữ nhiệt bên trong và khoác áo phao bên ngoài để giữ ấm.',
  beach: 'Đi biển nên mặc đồ nhẹ và nhanh khô: áo thun hoặc áo tay ngắn cho thoáng, quần short để dễ vận động, thêm nón che nắng.',
  cool: 'Trời nóng nên chọn áo thun hoặc áo tay ngắn màu sáng cho thoáng và ít hút nắng, đi cùng quần short hoặc quần mỏng.',
  rain: 'Trời mưa nên mang áo khoác gió hoặc áo khoác dù vì nhẹ và mau khô, kèm quần tối màu để đỡ lộ vết bẩn.',
};
const OCCASION_ADVICE = {
  'di-hoc': 'Đi học nên ưu tiên đồ gọn và dễ vận động như áo thun hoặc sơ mi với quần jeans.',
  'di-lam': 'Đi làm nên chọn sơ mi hoặc polo với quần âu hoặc quần kaki để trông lịch sự.',
  'hen-ho': 'Đi hẹn hò hay dự tiệc nhẹ, bạn có thể mặc sơ mi hoặc áo kiểu với quần tối màu để trông chỉn chu.',
  'di-choi': 'Đi chơi thì áo thun hoặc polo với quần jeans vừa thoải mái vừa dễ phối.',
};

export function wearingAdvice(r) {
  const weather = r.rain ? 'rain' : r.daLat ? 'daLat' : r.beach ? 'beach' : r.weather;
  const parts = [WEATHER_ADVICE[weather]];
  if (r.occasion && !(weather && r.occasion === 'di-choi')) parts.push(OCCASION_ADVICE[r.occasion]);
  return parts.filter(Boolean).join(' ') || 'Bạn cho mình biết dịp mặc hoặc thời tiết để mình gợi ý sát hơn nhé.';
}

/** Leaves out garments that contradict the weather before a set is put together. */
export function weatherCatalog(catalog, r) {
  if (r.weather === 'warm') {
    const longSleeve = named('tay dài|dài tay|len|dệt kim');
    const shorts = named('short|capri');
    return catalog.filter((p) => (p.category === 'top' ? longSleeve(p) : p.category === 'bottom' ? !shorts(p) : true));
  }
  if (r.beach) {
    const short = named('short|capri');
    const heavyTop = named('nỉ|len|dệt kim|tay dài|dài tay|dày dặn');
    const hat = named('mũ|nón');
    return catalog.filter((p) => ({ bottom: short, top: (x) => !heavyTop(x), accessory: hat, outerwear: () => false })[p.category]?.(p) ?? true);
  }
  if (r.weather === 'cool') {
    const heavy = named('nỉ|len|dệt kim|tay dài|dài tay|dày dặn');
    return catalog.filter((p) => p.category !== 'outerwear' && !(['top', 'bottom'].includes(p.category) && heavy(p)));
  }
  if (r.rain) return catalog.filter((p) => !(p.category === 'bottom' && named('short|capri')(p)));
  return catalog;
}

/** One line on how to wear a product the shopper is looking at. */
export function pairingTip(p, r) {
  if (p.category === 'outerwear') {
    return named('phao|dạ|da lộn')(p) || r.weather === 'warm'
      ? 'Bạn có thể mặc cùng áo dài tay hoặc áo giữ nhiệt bên trong và quần jeans dài.'
      : 'Bạn có thể khoác ngoài áo thun hoặc polo, đi cùng quần jeans.';
  }
  if (named('sơ mi|polo|áo kiểu')(p)) return 'Bạn có thể phối với quần âu khi đi làm hoặc quần jeans khi đi chơi.';
  if (p.category === 'top') return 'Bạn có thể phối với quần jeans hoặc quần short.';
  if (p.category === 'bottom') return 'Bạn có thể phối với áo thun khi đi chơi hoặc áo polo khi cần gọn gàng hơn.';
  return '';
}

/** Why this piece is in the set, from its type and the shopper's situation. */
export function whyThisPiece(p, r) {
  const is = (source) => named(source)(p);
  if (p.category === 'outerwear') {
    if (is('phao')) return 'lớp phao giữ ấm khi trời rét';
    if (r.rain) return 'khoác ngoài khi trời mưa gió';
    return r.weather === 'warm' ? 'khoác ngoài giữ ấm, dễ cởi khi vào trong nhà' : 'khoác thêm khi trời trở gió';
  }
  if (p.category === 'top') {
    if (r.weather === 'warm') return 'tay dài, đủ gọn để mặc trong áo khoác';
    if (r.occasion === 'di-lam') return is('sơ mi|polo') ? 'có cổ, lịch sự khi đi làm' : 'gọn gàng, dễ mặc đi làm';
    if (r.weather === 'cool') return 'nhẹ, hợp ngày nóng';
    return 'dễ phối với nhiều kiểu quần';
  }
  if (p.category === 'bottom') {
    if (r.weather === 'warm') return 'quần dài che chân khi trời lạnh';
    if (r.weather === 'cool' && is('short')) return 'ngắn, thoáng và dễ vận động';
    if (r.occasion === 'di-lam') return is('âu|tây|kaki') ? 'phom lịch sự, hợp văn phòng' : 'màu dễ phối khi đi làm';
    return 'dễ phối với áo trong bộ';
  }
  if (p.category === 'footwear') return 'đi lại nhiều vẫn thoải mái';
  return 'điểm nhấn cho cả bộ';
}

/** "ok", "có" right after an offer means the offer itself: "Bạn có muốn xem áo khoác không?" */
export function readAssent(text, lastReply = '') {
  if (!/^(?:có|ok|oke|okay|ừ|vâng|dạ|được)(?:[\s,.!]+(?:có|được|shop|bạn|em|nhé|nha|ạ|đi|luôn))*[\s.!]*$/iu.test(String(text).normalize('NFC').trim())) return text;
  const offer = String(lastReply).match(/Bạn (?:có )?muốn ([^.?\n]+) không\?\s*$/u)?.[1];
  if (!offer) return text;
  if (offer.startsWith('tăng ngân sách')) return 'tăng ngân sách';
  if (offer === 'xem màu khác') return 'Màu nào cũng được';
  if (offer === 'xem size khác') return 'Size nào cũng được';
  const wanted = offer.match(/^xem (?:kiểu )?(.+?)(?: khác)?$/u)?.[1];
  return wanted && detectGarment(wanted.toLowerCase()) ? `Cho mình xem ${wanted}` : text;
}

/** Clothes suited to the occasion the shopper named; everything when none are marked for it. */
export function forOccasion(pool, occasion) {
  const casual = named('streetwear|graphic|jogger|short|tank top|hoodie');
  const fits = pool.filter((p) => p.occasions?.includes(occasion) && !(occasion === 'di-lam' && casual(p)));
  return fits.length ? fits : pool;
}

/**
 * What a question about a photo narrows the shop down to. "Áo này phối với quần gì" is after trousers:
 * the garment in the photo is only described, so it and its colour are never used as a filter.
 */
export function photoRequest(normText, request) {
  const target = normText.match(/(?:phối|mặc|đi)\s+(?:thêm\s+)?(?:với\s+|cùng\s+|chung\s+)?((?:áo|quần|giày|túi|nón|mũ|phụ kiện)[^,.?!]*)/u)?.[1];
  const garment = target && !/^\S+(?:\s\S+)?\s(?:này|đó|kia)(?!\p{L})/u.test(target) ? detectGarment(target) : null;
  return { ...request, garment, colors: [], excludedColors: [] };
}
