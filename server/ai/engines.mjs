// FitMate 5.0 — Hybrid AI Engines, Balanced Ranking (S = 0.4P + 0.3V + 0.2M + 0.1I),
// Outfit Value, Capsule Wardrobe, Look Finder, Size Advisor & Unit Economics v5.0

import { netOrder } from '../services/returns.mjs';
import { COLOR_PALETTE } from '../data/seedData.mjs';
import { isCashOnDelivery, paymentMethodLabel } from '../services/payments.mjs';
import { getActiveGeminiConfig } from './geminiTryOn.mjs';

export const STYLE_LABELS = {
  minimalist: 'Tối giản',
  'smart-casual': 'Thanh lịch',
  streetwear: 'Đường phố',
  korean: 'Trẻ trung Hàn Quốc',
  vintage: 'Cổ điển',
};

export const OCCASION_LABELS = {
  'di-hoc': 'Đi học',
  'di-lam': 'Đi làm',
  'di-choi': 'Đi chơi',
  'hen-ho': 'Hẹn hò',
};

export const CATEGORY_LABELS = {
  top: 'Áo',
  outerwear: 'Áo khoác',
  bottom: 'Quần',
  footwear: 'Giày',
  accessory: 'Phụ kiện',
};

// FitMate 5.0 Internal Credit Table (Phần 11)
export const CREDIT_COSTS = {
  faq_sql_rule: { credits: 0, reserveVnd: 0, label: 'FAQ, tìm kiếm, phối quy tắc & Thử Camera' },
  stylist_advanced: { credits: 1, reserveVnd: 200, label: 'Tư vấn Stylist nâng cao / Chatbot' },
  photo_tryon_gen: { credits: 1, reserveVnd: 800, label: 'Ghép đồ AI chân thật lên ảnh (OOTDiffusion)' },
  deep_closet_audit: { credits: 3, reserveVnd: 600, label: 'Phân tích chuyên sâu tủ đồ' },
};

const HARMONY_PAIRS = {
  beige: { black: 96, white: 98, cream: 92, indigo: 97, charcoal: 93, grey: 88, camel: 94, olive: 91, espresso: 95, khaki: 85, skyblue: 90, beige: 78 },
  black: { beige: 96, white: 99, cream: 95, indigo: 92, charcoal: 90, grey: 94, camel: 95, olive: 92, espresso: 82, khaki: 94, skyblue: 91, black: 89 },
  white: { beige: 98, black: 99, cream: 92, indigo: 98, charcoal: 96, grey: 95, camel: 96, olive: 95, espresso: 94, khaki: 96, skyblue: 96, white: 86 },
  cream: { beige: 92, black: 95, white: 92, indigo: 96, charcoal: 94, grey: 90, camel: 97, olive: 94, espresso: 96, khaki: 90, skyblue: 90, cream: 82 },
  charcoal: { beige: 93, black: 90, white: 96, cream: 94, indigo: 88, grey: 92, camel: 90, olive: 86, espresso: 80, khaki: 90, skyblue: 92, charcoal: 85 },
  grey: { beige: 88, black: 94, white: 95, cream: 90, indigo: 92, charcoal: 92, camel: 86, olive: 85, espresso: 80, khaki: 86, skyblue: 90, grey: 82 },
  indigo: { beige: 97, black: 92, white: 98, cream: 96, charcoal: 88, grey: 92, camel: 95, olive: 91, espresso: 90, khaki: 84, skyblue: 88, indigo: 74 },
  skyblue: { beige: 90, black: 91, white: 96, cream: 90, charcoal: 92, grey: 90, indigo: 88, olive: 76, espresso: 82, khaki: 91, skyblue: 70 },
  olive: { beige: 91, black: 92, white: 95, cream: 94, charcoal: 86, grey: 85, indigo: 91, camel: 88, espresso: 88, khaki: 89, skyblue: 76, olive: 72 },
  camel: { beige: 94, black: 95, white: 96, cream: 97, charcoal: 90, grey: 86, indigo: 95, olive: 88, espresso: 93, khaki: 86, skyblue: 86, camel: 76 },
  espresso: { beige: 95, black: 82, white: 94, cream: 96, charcoal: 80, grey: 80, indigo: 90, olive: 88, camel: 93, khaki: 91, skyblue: 82, espresso: 76 },
  khaki: { beige: 85, black: 94, white: 96, cream: 90, charcoal: 90, grey: 86, indigo: 84, olive: 89, camel: 86, espresso: 91, skyblue: 91, khaki: 74 },
};

export function getTotalStock(product) {
  if (!product?.variants?.length) return 0;
  return product.variants.reduce((sum, v) => sum + Math.max(0, Number(v.stock) || 0), 0);
}

export function isInStock(product, requestedSize = null) {
  if (!product?.variants?.length) return false;
  if (requestedSize) {
    const match = product.variants.find((v) => v.size === requestedSize);
    return match ? match.stock > 0 : false;
  }
  return getTotalStock(product) > 0;
}

export function colorHarmony(c1, c2) {
  if (!c1 || !c2) return 82;
  const map = HARMONY_PAIRS[c1];
  if (map && typeof map[c2] === 'number') return map[c2];
  return 80;
}

export function outfitHarmonyScore(items) {
  if (items.length < 2) return 88;
  let total = 0;
  let pairs = 0;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      total += colorHarmony(items[i].color, items[j].color);
      pairs++;
    }
  }
  return Math.round(total / Math.max(1, pairs));
}

export function sharedValues(arrays) {
  if (!arrays.length) return [];
  return arrays.reduce((acc, arr) => acc.filter((x) => (arr || []).includes(x)), arrays[0] || []);
}

export function validateOutfit(items, profile = null) {
  if (!items || items.length < 2) return { valid: false, reason: 'Thiếu thành phần trang phục' };

  const cats = new Set(items.map((i) => i.category));
  if (!((cats.has('top') || cats.has('outerwear')) && cats.has('bottom'))) {
    return { valid: false, reason: 'Cần ít nhất áo và quần để tạo bộ đồ hoàn chỉnh' };
  }

  const commonOccasions = sharedValues(items.map((i) => i.occasions || ['di-choi']));
  if (commonOccasions.length === 0) {
    return { valid: false, reason: 'Không chung dịp sử dụng phù hợp' };
  }

  const commonStyles = sharedValues(items.map((i) => i.styles || ['minimalist']));
  if (commonStyles.length === 0) {
    return { valid: false, reason: 'Phong cách các món không tương thích' };
  }

  const harmony = outfitHarmonyScore(items);
  if (harmony < 82) {
    return { valid: false, reason: 'Độ hài hòa màu sắc chưa đạt chuẩn' };
  }

  const hasBlazer = items.some((i) => (i.subCategory || '').toLowerCase().includes('blazer'));
  const hasShorts = items.some((i) => (i.subCategory || '').toLowerCase().includes('short'));
  if (hasBlazer && hasShorts) {
    return { valid: false, reason: 'Blazer không đồng điệu với quần short cơ bản' };
  }

  let profileBonus = 0;
  if (profile) {
    const userStyles = profile.styles || [];
    const userOccasions = profile.occasions || [];
    const userColors = profile.favoriteColors || [];
    const personalSeason = profile.personalColor?.season;

    if (commonStyles.some((s) => userStyles.includes(s))) profileBonus += 6;
    if (commonOccasions.some((o) => userOccasions.includes(o))) profileBonus += 4;
    if (items.some((i) => userColors.includes(i.color))) profileBonus += 3;
    if (personalSeason && items.some((i) => COLOR_PALETTE[i.color]?.personalSeasons?.includes(personalSeason))) {
      profileBonus += 2;
    }
  }

  const score = Math.min(99, Math.round(harmony * 0.85 + 8 + profileBonus));

  return {
    valid: true,
    harmony,
    score,
    commonOccasions,
    commonStyles,
  };
}

function normalizeClosetItem(item) {
  return { ...item, isCloset: true, price: 0 };
}

function normalizeShopItem(item) {
  return { ...item, isCloset: false };
}

function canonicalOutfitKey(items) {
  return items
    .map((i) => `${i.category}:${i.id}`)
    .sort()
    .join('|');
}

// =========================================================================
// FitMate 5.0 Balanced Ranking Score: S = 0.4P + 0.3V + 0.2M + 0.1I (Phần 08)
// =========================================================================
export function computeBalancedRank(product, outfitValue, profile = null, context = {}) {
  const targetStyle = context.style || profile?.styles?.[0] || 'minimalist';
  const targetOccasion = context.occasion || profile?.occasions?.[0] || 'di-hoc';
  const favColors = profile?.favoriteColors || [];

  // P: Fit score (0-100)
  let P = 50;
  if (product.styles?.includes(targetStyle)) P += 25;
  if (product.occasions?.includes(targetOccasion)) P += 15;
  if (favColors.includes(product.color)) P += 10;
  P = Math.min(100, P);

  // V: Outfit Value score (0-100)
  const ovCount = outfitValue?.newOutfitsCount ?? 0;
  const V = Math.min(100, ovCount * 9);

  // M: Contribution Margin score (0-100), guarded so low-fit items are not artificially boosted
  const marginRatio = product.price > 0 ? (product.price - (product.costPrice || product.price * 0.52)) / product.price : 0.4;
  const rawM = Math.min(100, Math.max(0, Math.round(marginRatio * 185)));
  const M = P < 60 ? Math.min(rawM, 50) : rawM;

  // I: Ready-stock Inventory Priority (0-100)
  const stock = getTotalStock(product);
  const I = stock <= 0 ? 0 : Math.min(100, stock * 2);

  const S = Math.round((0.4 * P + 0.3 * V + 0.2 * M + 0.1 * I) * 10) / 10;
  return { P, V, M, I, S };
}

// =========================================================================
// 1. OUTFIT VALUE ENGINE (Phần 08 & 22)
// =========================================================================
export function computeOutfitValue(product, closet = [], profile = null) {
  const shopItem = normalizeShopItem(product);
  const owned = closet.map(normalizeClosetItem);

  const byCat = {
    top: owned.filter((i) => i.category === 'top'),
    outerwear: owned.filter((i) => i.category === 'outerwear'),
    bottom: owned.filter((i) => i.category === 'bottom'),
    footwear: owned.filter((i) => i.category === 'footwear'),
    accessory: owned.filter((i) => i.category === 'accessory'),
  };

  const outfitsMap = new Map();

  function tryRegister(combo, layerNote = '') {
    const check = validateOutfit(combo, profile);
    if (!check.valid) return;
    const key = canonicalOutfitKey(combo);
    if (outfitsMap.has(key)) return;

    const primaryOccasion = check.commonOccasions[0];
    const primaryStyle = check.commonStyles[0];
    const ownedNames = combo
      .filter((i) => i.isCloset)
      .map((i) => i.name.replace(' (Đồ của tôi)', ''));

    outfitsMap.set(key, {
      id: key,
      items: combo.map((i) => ({
        id: i.id,
        sku: i.sku || null,
        name: i.name,
        category: i.category,
        color: i.color,
        colorLabel: i.colorLabel,
        colorHex: i.colorHex,
        image: i.image,
        isCloset: Boolean(i.isCloset),
        price: i.isCloset ? 0 : i.price,
      })),
      harmony: check.harmony,
      score: check.score,
      occasions: check.commonOccasions,
      primaryOccasionLabel: OCCASION_LABELS[primaryOccasion] || primaryOccasion,
      primaryStyleLabel: STYLE_LABELS[primaryStyle] || primaryStyle,
      explanation: `Phối màu ${shopItem.colorLabel.toLowerCase()} cùng ${ownedNames.join(' + ')}${layerNote ? ` (${layerNote})` : ''} — hợp dịp ${OCCASION_LABELS[primaryOccasion] || primaryOccasion}, phong cách ${STYLE_LABELS[primaryStyle] || primaryStyle}.`,
    });
  }

  const footwearPool = byCat.footwear.length ? byCat.footwear : [null];

  if (shopItem.category === 'top') {
    for (const bot of byCat.bottom) {
      for (const shoe of footwearPool) {
        const base = [shopItem, bot, ...(shoe ? [shoe] : [])];
        tryRegister(base);
        for (const out of byCat.outerwear) {
          tryRegister([...base, out], 'khoác ngoài');
        }
        if ((shopItem.subCategory || '').toLowerCase().includes('sơ mi')) {
          for (const innerTop of byCat.top) {
            if ((innerTop.subCategory || '').toLowerCase().includes('thun') && innerTop.color !== shopItem.color) {
              tryRegister(
                [shopItem, { ...innerTop, category: 'outerwear', name: `${innerTop.name} (mặc lót)` }, bot, ...(shoe ? [shoe] : [])],
                'khoác sơ mi mở cúc'
              );
            }
          }
        }
        for (const acc of byCat.accessory) {
          tryRegister([...base, acc], 'kèm phụ kiện');
        }
      }
    }
  } else if (shopItem.category === 'outerwear') {
    for (const top of byCat.top) {
      for (const bot of byCat.bottom) {
        for (const shoe of footwearPool) {
          tryRegister([shopItem, top, bot, ...(shoe ? [shoe] : [])], 'layer áo khoác');
        }
      }
    }
  } else if (shopItem.category === 'bottom') {
    for (const top of byCat.top) {
      for (const shoe of footwearPool) {
        const base = [top, shopItem, ...(shoe ? [shoe] : [])];
        tryRegister(base);
        for (const out of byCat.outerwear) {
          tryRegister([...base, out], 'layer áo khoác');
        }
      }
    }
  } else if (shopItem.category === 'footwear') {
    for (const top of byCat.top) {
      for (const bot of byCat.bottom) {
        tryRegister([top, bot, shopItem]);
      }
    }
  } else if (shopItem.category === 'accessory') {
    for (const top of byCat.top) {
      for (const bot of byCat.bottom) {
        for (const shoe of footwearPool) {
          tryRegister([top, bot, ...(shoe ? [shoe] : []), shopItem], 'điểm nhấn phụ kiện');
        }
      }
    }
  }

  const outfits = Array.from(outfitsMap.values()).sort((a, b) => b.score - a.score);
  const newOutfitsCount = outfits.length;

  const userStyles = profile?.styles || ['minimalist'];
  const fitReason = shopItem.styles.some((s) => userStyles.includes(s))
    ? `Đồng điệu phong cách ${userStyles.map((s) => STYLE_LABELS[s] || s).join(', ')}`
    : 'Màu trung tính dễ kết hợp tủ đồ cơ bản';

  const costPerNewOutfit = newOutfitsCount > 0 ? Math.round(shopItem.price / newOutfitsCount) : null;
  const ovResult = {
    productId: shopItem.id,
    sku: shopItem.sku,
    productName: shopItem.name,
    price: shopItem.price,
    inStock: isInStock(shopItem),
    newOutfitsCount,
    costPerNewOutfit,
    costPerNewOutfitLabel:
      newOutfitsCount > 0 ? `${costPerNewOutfit.toLocaleString('vi-VN')}đ / outfit mới` : 'Chưa có bộ phù hợp',
    fitSummary: fitReason,
    styleMatchScore: shopItem.styles.some((s) => userStyles.includes(s)) ? 92 : 78,
    outfits: outfits.slice(0, 24),
    disclaimer:
      'Chỉ đếm các tổ hợp khác nhau đáp ứng quy tắc màu sắc, dịp sử dụng và kiểu dáng. Giá mua chia số outfit là chỉ số khả năng phối đồ, không phải chi phí mỗi lần mặc.',
  };

  ovResult.ranking = computeBalancedRank(shopItem, ovResult, profile);
  return ovResult;
}

export function compareOutfitValue(prodA, prodB, closet, profile) {
  const valA = computeOutfitValue(prodA, closet, profile);
  const valB = computeOutfitValue(prodB, closet, profile);

  let recommendation = '';
  let winnerId = null;

  if (valA.newOutfitsCount === 0 && valB.newOutfitsCount === 0) {
    recommendation =
      'Cả hai sản phẩm hiện chưa tạo được bộ phù hợp với tủ đồ của bạn. Hãy thêm quần hoặc áo cơ bản vào Tủ đồ để hệ thống đối chiếu.';
  } else if (valA.newOutfitsCount === 0) {
    winnerId = valB.productId;
    recommendation = `Gợi ý ${valB.productName} vì ghép được ${valB.newOutfitsCount} bộ hợp lệ với đồ sẵn có.`;
  } else if (valB.newOutfitsCount === 0) {
    winnerId = valA.productId;
    recommendation = `Gợi ý ${valA.productName} vì ghép được ${valA.newOutfitsCount} bộ hợp lệ với đồ sẵn có.`;
  } else {
    const betterRatio = valA.costPerNewOutfit <= valB.costPerNewOutfit ? valA : valB;
    const other = betterRatio === valA ? valB : valA;
    winnerId = betterRatio.productId;

    const cheaperNote =
      other.price < betterRatio.price
        ? ` Nếu muốn chi ít hơn ngay lúc này, ${other.productName} (${other.price.toLocaleString('vi-VN')}đ) là lựa chọn tiết kiệm hơn.`
        : '';

    recommendation = `Ưu tiên ${betterRatio.productName} nếu hợp gu và vừa ngân sách: ghép được ${betterRatio.newOutfitsCount} outfit mới (≈ ${betterRatio.costPerNewOutfit.toLocaleString('vi-VN')}đ/outfit) so với ${other.newOutfitsCount} outfit (≈ ${other.costPerNewOutfit.toLocaleString('vi-VN')}đ/outfit) của ${other.productName}.${cheaperNote}`;
  }

  return {
    productA: { ...valA, product: prodA },
    productB: { ...valB, product: prodB },
    winnerId,
    recommendation,
  };
}

// =========================================================================
// 2. HYBRID 2-STAGE STYLIST ENGINE (Stage 1: SQL Pre-Filter -> Stage 2: AI Composer)
// =========================================================================
// JS \b only knows ASCII letters, so "đen", "đỏ" or "nữ" standing alone never matched. Use Unicode-aware edges instead.
const viWord = (source) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, 'iu');

const COLOR_PATTERNS = [
  ['beige', viWord('be|beige|màu cát')],
  ['black', viWord('đen|black')],
  ['white', viWord('trắng|white')],
  ['cream', viWord('kem|cream')],
  ['indigo', viWord('jeans xanh|xanh denim|denim|xanh dương|xanh navy|navy')],
  ['skyblue', viWord('sọc xanh|xanh trời|xanh pastel|xanh nhạt')],
  ['charcoal', viWord('xám than|charcoal')],
  ['grey', viWord('xám|ghi')],
  ['olive', viWord('olive|rêu|xanh rêu')],
  ['camel', viWord('camel|nâu sáng')],
  ['espresso', viWord('nâu đất|nâu đậm|nâu')],
  ['khaki', viWord('màu kaki|màu khaki|kaki cát')],
  ['red', viWord('đỏ|đỏ đô|burgundy')],
  ['pink', viWord('hồng|pink')],
  ['orange', viWord('cam|orange')],
  ['purple', viWord('tím|purple')],
];

// Shoppers often type without accents. Restore only the words this parser understands.
const UNACCENTED_WORDS = [
  [/\bdi hoc\b/g, 'đi học'], [/\bdi lam\b/g, 'đi làm'], [/\bcong so\b/g, 'công sở'], [/\bdi choi\b/g, 'đi chơi'],
  [/\bdao pho\b/g, 'dạo phố'], [/\bhen ho\b/g, 'hẹn hò'], [/\bdam cuoi\b/g, 'đám cưới'], [/\bdi tiec\b/g, 'đi tiệc'],
  [/\bdi bien\b/g, 'đi biển'], [/\bda lat\b/g, 'đà lạt'], [/\btroi lanh\b/g, 'trời lạnh'],
  [/\bmau (den|trang|do|xam|kem|be|nau|hong|tim|cam|reu)\b/g, 'màu $1'],
  [/\b(màu|ao|quan|giay|tranh|khong|bo) den\b/g, '$1 đen'], [/\b(màu|ao|quan|giay|tranh|khong|bo) trang\b(?! phuc)/g, '$1 trắng'],
  [/\bmàu do\b/g, 'màu đỏ'], [/\bxam\b/g, 'xám'], [/\bnau\b/g, 'nâu'], [/\bmàu hong\b/g, 'màu hồng'], [/\bmàu tim\b/g, 'màu tím'],
  [/\bkhong thich\b/g, 'không thích'], [/\bkhong\b/g, 'không'], [/\btranh\b/g, 'tránh'], [/\buu tien\b/g, 'ưu tiên'], [/\bthich\b/g, 'thích'],
  [/\bao so mi\b|\bso mi\b/g, 'sơ mi'], [/\bao thun\b/g, 'áo thun'], [/\bao khoac\b/g, 'áo khoác'], [/\bao polo\b/g, 'áo polo'], [/\bao kieu\b/g, 'áo kiểu'],
  [/\bquan tay\b/g, 'quần tây'], [/\bquan au\b/g, 'quần âu'], [/\bquan kaki\b/g, 'quần kaki'], [/\bquan short\b/g, 'quần short'], [/\bgiay\b/g, 'giày'],
  [/\bnu\b/g, 'nữ'], [/\bvay\b/g, 'váy'], [/\btoi gian\b/g, 'tối giản'], [/\bthanh lich\b/g, 'thanh lịch'], [/\bhan quoc\b/g, 'hàn quốc'], [/\bco dien\b/g, 'cổ điển'],
  [/\bduoi\b/g, 'dưới'], [/\btrieu\b/g, 'triệu'], [/\bnghin\b/g, 'nghìn'], [/\bngan\b/g, 'ngàn'],
];

export function restoreVietnameseAccents(text) {
  if (/[^\x00-\x7F]/.test(text)) return text;
  return UNACCENTED_WORDS.reduce((acc, [rx, rep]) => acc.replace(rx, rep), text);
}

function parseBudgetVnd(text) {
  // "từ 300k đến 400k": the ceiling is the second figure
  const range = text.match(/\d+(?:[.,]\d+)*\s*(?:k|nghìn|ngàn|triệu|tr|đ)?\s*(?:đến|tới|-|–|~)\s*(\d+(?:[.,]\d+)*\s*(?:k|nghìn|ngàn|triệu|tr|đ)(?!\p{L}).*)/iu);
  if (range) return parseBudgetVnd(range[1]);
  const mil = text.match(/(\d+(?:[.,]\d+)?)\s*(?:triệu|tr|củ)(?!\p{L})(?:\s*(rưỡi)|\s*(\d{1,3})(?!\d)(?!\s*(?!k(?!\p{L})|nghìn|ngàn|trăm|đ(?!\p{L}))\p{L}))?/iu);
  if (mil) {
    const extra = mil[2] ? 500000 : mil[3] ? parseInt(mil[3], 10) * (mil[3].length === 1 ? 100000 : 1000) : 0;
    return Math.round(parseFloat(mil[1].replace(',', '.')) * 1000000 + extra);
  }
  const thousands = text.match(/(\d{2,4})\s*(?:k|nghìn|ngàn)(?!\p{L})/iu);
  if (thousands) return parseInt(thousands[1], 10) * 1000;
  const vnd = text.match(/(\d{1,3}(?:[.,]\d{3})+)/);
  return vnd ? parseInt(vnd[1].replace(/[.,]/g, ''), 10) : null;
}

const SUBCATEGORY_PATTERNS = [
  { key: 'polo', label: 'Áo polo', rx: /\bpolo\b/i, match: (hay) => hay.includes('polo') },
  { key: 'somi', label: 'Áo sơ mi', rx: /(sơ mi|so mi|shirt|oxford)/i, match: (hay) => /(sơ mi|shirt|oxford)/.test(hay) },
  { key: 'thun', label: 'Áo thun', rx: /(áo thun|thun|t-shirt|\btee\b)/i, match: (hay) => /(áo thun|t-shirt|tee)/.test(hay) },
  { key: 'khoac', label: 'Áo khoác', rx: /(áo khoác|khoác|jacket|bomber|blazer|cardigan|hoodie)/i, match: (hay) => /(khoác|jacket|bomber|blazer|cardigan|hoodie|sweater)/.test(hay) },
  { key: 'jeans', label: 'Quần jeans', rx: /(jeans|jean|denim)/i, match: (hay) => /(jeans|jean|denim)/.test(hay) },
  { key: 'quanau', label: 'Quần âu / tây', rx: /(quần âu|quần tây|smart pants|trouser)/i, match: (hay) => /(quần âu|quần tây|smart pants|ống suông)/.test(hay) },
  { key: 'kaki', label: 'Quần kaki', rx: /(quần kaki|kaki|chinos)/i, match: (hay) => /(kaki|chinos)/.test(hay) },
  { key: 'short', label: 'Quần short', rx: /(quần short|short|sooc)/i, match: (hay) => /(short|sooc)/.test(hay) },
  { key: 'jogger', label: 'Quần jogger', rx: /jogger/i, match: (hay) => hay.includes('jogger') },
  { key: 'sneaker', label: 'Giày sneaker', rx: /(sneaker|giày thể thao|giày trắng|\bgiày\b)/i, match: (hay) => /(sneaker|giày|loafer)/.test(hay) },
  { key: 'aokieu', label: 'Áo kiểu / Đầm', rx: /(áo kiểu|đầm|váy|chân váy|blouse)/i, match: (hay) => /(áo kiểu|đầm|váy|blouse|atelier)/.test(hay) },
];

export function parseVietnamesePrompt(promptText = '', profile = null, closet = [], explicitOpts = {}) {
  const raw = (promptText || '').normalize('NFC').trim();
  const text = restoreVietnameseAccents(raw.toLowerCase());

  const budget = parseBudgetVnd(text);

  // "du lịch Việt Nam" is a place, not a gender
  const genderText = text.replace(/(?:việt|miền|phía|quảng)\s+nam/g, ' ');
  let detectedGender = null;
  if (viWord('nữ|phái nữ|nữ giới|bạn gái|chị em|áo kiểu|đầm|váy').test(genderText)) {
    detectedGender = 'nu';
  } else if (viWord('nam|phái mạnh|nam giới|bạn trai').test(genderText)) {
    detectedGender = 'nam';
  }
  const gender =
    detectedGender ||
    (explicitOpts?.gender && ['nam', 'nu', 'all'].includes(explicitOpts.gender) ? explicitOpts.gender : 'all');

  // FitMate sells no party wear, so party requests fall back to the closest occasion and the caller says so.
  const wantsPartyWear = /(sự kiện|tiệc|event|đám cưới|ăn cưới|party)/.test(text);
  let occasion = null;
  if (/(đi học|sinh viên|giảng đường|trường|campus)/.test(text)) occasion = 'di-hoc';
  else if (/(đi làm|công sở|văn phòng|họp|office|thực tập|phỏng vấn|thuyết trình)/.test(text)) occasion = 'di-lam';
  else if (/(hẹn hò|date|cà phê tối|lãng mạn)/.test(text) || wantsPartyWear) occasion = 'hen-ho';
  else if (/(đi chơi|dạo phố|cuối tuần|cafe|du lịch|đi biển|đà lạt|noel|giáng sinh)/.test(text)) occasion = 'di-choi';

  let style = null;
  if (/(tối giản|minimal|đơn giản|basic|tinh gọn)/.test(text)) style = 'minimalist';
  else if (/(đường phố|street|năng động|bụi|boxy|oversize)/.test(text)) style = 'streetwear';
  else if (/(thanh lịch|lịch sự|smart|chỉn chu|sang)/.test(text)) style = 'smart-casual';
  else if (/(hàn quốc|korean|seoul|nhẹ nhàng|thư sinh)/.test(text)) style = 'korean';
  else if (/(cổ điển|vintage|retro)/.test(text)) style = 'vintage';

  // Extract negative/excluded colors first (e.g., "tránh màu đen", "không đen", "bỏ màu đỏ")
  const excludedSet = new Set(Array.isArray(explicitOpts?.excludedColors) ? explicitOpts.excludedColors : []);
  let positiveText = text;
  const excludedSubCategorySet = new Set();
  // A negated clause ends at punctuation or where the shopper switches to what they do want.
  // "không quá 500k" is a budget, not a dislike.
  const negClauseRx = /(?<!\p{L})(?:tránh|không thích|không lấy|không mặc|không dùng|không cần|không|ko|bỏ|đừng)(?!\s+quá)\s+(?:(?!\s(?:ưu tiên|nhưng|thích|muốn|chọn|chỉ|dưới|tầm|khoảng)\s)[^,.;!?])+/giu;
  const negMatches = text.match(negClauseRx) || [];
  for (const clause of negMatches) {
    let namesColor = false;
    for (const [key, rx] of COLOR_PATTERNS) {
      if (rx.test(clause)) {
        excludedSet.add(key);
        namesColor = true;
      }
    }
    // "không cần áo khoác" rules out the garment; "không thích áo sơ mi trắng" only rules out the colour.
    if (!namesColor) {
      for (const sp of SUBCATEGORY_PATTERNS) {
        if (sp.rx.test(clause)) excludedSubCategorySet.add(sp.key);
      }
    }
    positiveText = positiveText.replace(clause, ' ');
  }
  const excludedColors = [...excludedSet];

  // Positive preferred colors scanned strictly outside negated clauses
  const colors = COLOR_PATTERNS
    .filter(([key, rx]) => !excludedSet.has(key) && rx.test(positiveText))
    .map(([key]) => key);

  // Preferred garment sub-categories
  const preferredSubCategories = SUBCATEGORY_PATTERNS
    .filter((sp) => !excludedSubCategorySet.has(sp.key) && sp.rx.test(positiveText))
    .map((sp) => ({ key: sp.key, label: sp.label }));

  // Weather / fabric intent
  let weatherMode = null;
  if (/(đi biển|nóng|mùa hè|vải mát|thoáng mát|\bmát\b|hè)/.test(text)) weatherMode = 'cool';
  else if (/(đà lạt|trời lạnh|mùa đông|thu đông|noel|giáng sinh|giữ ấm|cản gió|\blạnh\b)/.test(text)) weatherMode = 'warm';

  // Body height/weight hints (e.g. "1m72 65kg", "172cm 65kg")
  let bodyMetrics = null;
  const heightM = text.match(/1m\s*(\d{1,2})(?!\d)/) || text.match(/(1[4-9]\d)\s*cm/);
  const weightM = text.match(/(\d{2,3})\s*kg/);
  if (heightM || weightM) {
    const heightCm = heightM
      ? heightM[0].includes('cm')
        ? parseInt(heightM[1], 10)
        : 100 + parseInt(heightM[1].padEnd(2, '0'), 10)
      : profile?.measurements?.heightCm || 168;
    const weightKg = weightM ? parseInt(weightM[1], 10) : profile?.measurements?.weightKg || 60;
    bodyMetrics = {
      heightCm: Math.max(145, Math.min(198, heightCm)),
      weightKg: Math.max(38, Math.min(120, weightKg)),
      fitPreference: /(rộng|oversize|thoải mái)/.test(text)
        ? 'relaxed'
        : /(ôm|gọn|slim)/.test(text)
        ? 'slim'
        : profile?.measurements?.fitPreference || 'regular',
    };
  }

  const mentionedClosetIds = [];
  for (const item of closet) {
    const nameLower = `${item.name} ${item.subCategory} ${item.colorLabel}`.toLowerCase();
    if (
      (positiveText.includes('jeans') && nameLower.includes('jeans')) ||
      ((positiveText.includes('sneaker') || positiveText.includes('giày trắng')) && nameLower.includes('sneaker')) ||
      ((positiveText.includes('quần âu') || positiveText.includes('quần tây')) && nameLower.includes('quần âu')) ||
      ((positiveText.includes('quần kaki') || positiveText.includes('chinos')) && (nameLower.includes('kaki') || nameLower.includes('chinos'))) ||
      ((positiveText.includes('loafer') || positiveText.includes('giày đen')) && nameLower.includes('loafer')) ||
      ((positiveText.includes('áo thun trắng') || positiveText.includes('thun trắng')) && nameLower.includes('áo thun trắng'))
    ) {
      mentionedClosetIds.push(item.id);
    }
  }

  return {
    rawPrompt: raw,
    budget: budget || profile?.defaultBudget || 900000,
    occasion: occasion || (profile?.occasions || []).find((o) => OCCASION_LABELS[o]) || 'di-hoc',
    style: style || profile?.styles?.[0] || 'minimalist',
    gender,
    detected: {
      budget,
      occasion,
      style,
      gender: detectedGender,
    },
    colors,
    excludedColors,
    preferredSubCategories,
    excludedSubCategories: [...excludedSubCategorySet],
    wantsPartyWear,
    wantsDress: viWord('đầm|váy').test(positiveText),
    weatherMode,
    bodyMetrics,
    mentionedClosetIds,
  };
}

// The catalogue tags sweat shorts and joggers as office wear, so the name has the last word on formality.
const TOO_CASUAL_FOR = {
  'di-lam': /short|jogger|nỉ|tank top|thể thao|compression/i,
  'hen-ho': /jogger|thể thao|compression/i,
};

function suitsOccasion(item, occasion) {
  if (!(item.occasions || []).includes(occasion)) return false;
  return !TOO_CASUAL_FOR[occasion]?.test(`${item.name} ${item.subCategory}`);
}

// Garments that read as office wear, as opposed to ones that are merely acceptable (plain tees, jeans).
const OFFICE_SMART = /sơ mi|áo polo|áo kiểu|blouse|blazer|cardigan|quần âu|quần tây|quần kaki|quần dài nữ/i;
const OFFICE_NOT_SMART = /streetwear|graphic/i;

// Never a stand-in for office or date clothes, even on a tight budget
const GYM_WEAR = /thể thao|compression/i;

// 1 = made for the occasion, 0.5 = acceptable, 0 = unsuitable. Only office wear has a middle step.
function occasionFit(item, occasion) {
  if (!suitsOccasion(item, occasion)) return 0;
  if (occasion !== 'di-lam' || !['top', 'bottom', 'outerwear'].includes(item.category)) return 1;
  const text = `${item.name} ${item.subCategory}`;
  return OFFICE_SMART.test(text) && !OFFICE_NOT_SMART.test(text) ? 1 : 0.5;
}

/**
 * Narrows the garments to the most fitting level for the occasion that can still make a full set within budget.
 * Garments the shopper named are always kept. When no fitting set is within reach, only gym wear is dropped and
 * `fittingSetFrom` carries the price of the cheapest proper one, so the caller can say so.
 */
function preferOccasionWear(pool, intent, anchoredCloset, isRequested) {
  const owned = (category) => anchoredCloset.find((c) => c.category === category);
  const piecesAt = (category, level) =>
    owned(category)
      ? [{ ...owned(category), price: 0 }]
      : pool.filter((p) => p.category === category && (isRequested(p) || occasionFit(p, intent.occasion) >= level));
  const setCosts = (level) =>
    piecesAt('top', level).flatMap((top) =>
      piecesAt('bottom', level)
        .filter((bottom) => !mixesGenders([top, bottom]) && validateOutfit([top, bottom]).valid)
        .map((bottom) => top.price + bottom.price)
    );

  const smartCosts = setCosts(1);
  // Smart-only office wear needs a few sets to choose from; otherwise plain tees and jeans join in.
  const levels = intent.occasion === 'di-lam' ? [[1, smartCosts, 3], [0.5, setCosts(0.5), 1]] : [[1, smartCosts, 1]];
  for (const [level, costs, enough] of levels) {
    if (costs.filter((cost) => cost <= intent.budget).length < enough) continue;
    const keep = (p) => {
      if (isRequested(p)) return true;
      if (p.category === 'top' || p.category === 'bottom') return occasionFit(p, intent.occasion) >= level;
      return p.category !== 'outerwear' || occasionFit(p, intent.occasion) > 0;
    };
    return { pool: pool.filter(keep), fittingSetFrom: null };
  }
  if (TOO_CASUAL_FOR[intent.occasion]) {
    const withoutGym = pool.filter((p) => isRequested(p) || !GYM_WEAR.test(`${p.name} ${p.subCategory}`));
    const cheapest = (category) =>
      owned(category) ? 0 : Math.min(...withoutGym.filter((p) => p.category === category).map((p) => p.price));
    if (cheapest('top') + cheapest('bottom') <= intent.budget) pool = withoutGym;
  }
  return { pool, fittingSetFrom: smartCosts.length ? Math.min(...smartCosts) : null };
}

/**
 * STAGE 1: SQL DATABASE PRE-FILTER
 * Filters the full SQLite product catalog BEFORE AI outfit composition:
 * - Drops out-of-stock SKUs (`stock <= 0`)
 * - Applies hard Gender & Excluded Color constraints
 * - Applies Budget ceiling
 * - Scores & caps to a balanced Top ~18-22 shortlist across categories (~82% AI token reduction)
 */
export function sqlPreFilterStylistCandidates(catalog, intent, anchoredCloset, closet, profile) {
  const totalCatalog = catalog.length;
  const inStockCatalog = catalog.filter((p) => isInStock(p));
  const excludedOutOfStockCount = totalCatalog - inStockCatalog.length;

  // Hard constraint 1: Gender filter (exact gender + unisex)
  let pool = inStockCatalog;
  if (intent.gender === 'nam' || intent.gender === 'nu') {
    pool = pool.filter((p) => p.gender === intent.gender || p.gender === 'unisex');
  }

  // Hard constraint 2: Excluded colors (e.g., "tránh màu đen")
  const excludedSet = new Set(intent.excludedColors || []);
  if (excludedSet.size > 0) {
    const withoutExcluded = pool.filter((p) => !excludedSet.has(p.color));
    pool = withoutExcluded;
  }

  // Hard constraint 2b: garments the shopper ruled out ("không cần áo khoác")
  const excludedMatchers = SUBCATEGORY_PATTERNS.filter((sp) => (intent.excludedSubCategories || []).includes(sp.key));
  if (excludedMatchers.length > 0) {
    pool = pool.filter((p) => !excludedMatchers.some((m) => m.match(`${p.name} ${p.subCategory}`.toLowerCase())));
  }
  const afterConstraintFilterCount = pool.length;

  const subCatMatchers = (intent.preferredSubCategories || [])
    .map((sc) => SUBCATEGORY_PATTERNS.find((sp) => sp.key === sc.key))
    .filter(Boolean);

  // Garments that do not suit the occasion (joggers at the office, gym shorts on a date) only stay when
  // nothing better fits the budget
  let fittingSetFrom = null;
  const isRequested = (p) => subCatMatchers.some((m) => m.match(`${p.name} ${p.subCategory}`.toLowerCase()));
  if (!intent.allowOffOccasion) {
    ({ pool, fittingSetFrom } = preferOccasionWear(pool, intent, anchoredCloset, isRequested));
  }

  // Hard constraint 3: Single-item budget ceiling
  // When the shopper owns neither a top nor a bottom, leave room for the cheapest matching half of the outfit.
  const ownsTop = anchoredCloset.some((c) => c.category === 'top');
  const ownsBottom = anchoredCloset.some((c) => c.category === 'bottom');
  const cheapest = (category) => Math.min(...pool.filter((p) => p.category === category).map((p) => p.price));
  const minTop = cheapest('top');
  const minBottom = cheapest('bottom');
  const needsPair = !ownsTop && !ownsBottom;
  const canAffordPair = minTop + minBottom <= intent.budget;
  const ceilingFor = (category) => {
    if (!needsPair || !canAffordPair) return intent.budget;
    if (category === 'top') return intent.budget - minBottom;
    if (category === 'bottom') return intent.budget - minTop;
    return intent.budget - minTop - minBottom;
  };
  const budgetPool = pool.filter((p) => p.price <= ceilingFor(p.category));
  const workingPool = budgetPool;
  const afterBudgetCount = budgetPool.length;

  function computeStage1Score(p) {
    const ov = computeOutfitValue(p, closet, profile);
    const rank = computeBalancedRank(p, ov, profile, { style: intent.style, occasion: intent.occasion });
    let bonus = 0;

    // An item not meant for this occasion or style should lose to one that is
    const fit = isRequested(p) ? 1 : occasionFit(p, intent.occasion);
    if (fit === 0) bonus -= 20;
    else if (fit < 1) bonus -= 10;
    if (!p.styles?.includes(intent.style)) bonus -= 9;

    // Exact gender boost over unisex when a specific gender is selected
    if (intent.gender !== 'all' && p.gender === intent.gender) bonus += 7;
    if ((intent.colors || []).includes(p.color)) bonus += 12;

    const hay = `${p.name} ${p.subCategory} ${p.description || ''} ${p.material || ''}`.toLowerCase();
    for (const m of subCatMatchers) {
      if (m.match(hay)) bonus += isRequested(p) ? 26 : 14;
    }

    if (intent.weatherMode === 'cool') {
      if (/(thun|polo|short|linen|cotton|mát|thoáng|áo kiểu)/.test(hay)) bonus += 8;
      if (/(phao|lông vũ|dạ|nỉ dày|hoodie dày|da lộn)/.test(hay)) bonus -= 14;
    } else if (intent.weatherMode === 'warm') {
      if (/(khoác|hoodie|cardigan|len|blazer|da lộn|bomber|nỉ|dài)/.test(hay)) bonus += 10;
      if (/(short|sooc)/.test(hay)) bonus -= 12;
    }

    if (anchoredCloset.length > 0) {
      const avgH = anchoredCloset.reduce((acc, c) => acc + colorHarmony(p.color, c.color), 0) / anchoredCloset.length;
      bonus += (avgH - 82) * 0.45;
    }

    return Math.round((rank.S + bonus) * 10) / 10;
  }

  const scoreMap = new Map();
  for (const p of workingPool) {
    scoreMap.set(p.id, computeStage1Score(p));
  }

  const byCat = {
    top: [],
    bottom: [],
    outerwear: [],
    footwear: [],
    accessory: [],
  };
  for (const p of workingPool) {
    if (byCat[p.category]) byCat[p.category].push(p);
  }
  for (const cat of Object.keys(byCat)) {
    byCat[cat].sort((a, b) => (scoreMap.get(b.id) || 0) - (scoreMap.get(a.id) || 0));
  }

  // Balanced compact shortlist passed to Stage 2 AI Composer (max ~22 SKUs instead of all 122!)
  const quotas = [
    ['top', 7],
    ['bottom', 5],
    ['outerwear', 4],
    ['footwear', 3],
    ['accessory', 3],
  ];
  const candidates = [];
  for (const [cat, limit] of quotas) {
    const list = byCat[cat];
    // Keep a few affordable tops and bottoms so a tight budget can still produce a full outfit
    const affordable = needsPair && (cat === 'top' || cat === 'bottom') ? 2 : 0;
    const picked = list.slice(0, limit - affordable);
    const rest = list.slice(limit - affordable).sort(
      (a, b) => occasionFit(b, intent.occasion) - occasionFit(a, intent.occasion) || a.price - b.price
    );
    candidates.push(...picked, ...rest.slice(0, affordable));
  }

  const shortlistedCount = candidates.length;
  const tokenSavingsPct = totalCatalog > 0 ? Math.max(0, Math.round(((totalCatalog - shortlistedCount) / totalCatalog) * 100)) : 0;

  const appliedFilters = [
    `Còn hàng: ${inStockCatalog.length} mẫu`,
    intent.gender === 'nam' ? 'Giới tính: Nam & Unisex' : intent.gender === 'nu' ? 'Giới tính: Nữ & Unisex' : 'Giới tính: Tất cả',
    `Ngân sách ≤ ${intent.budget.toLocaleString('vi-VN')}đ`,
  ];
  if (excludedSet.size > 0) {
    appliedFilters.push(`Loại trừ màu: ${[...excludedSet].map((c) => COLOR_PALETTE[c]?.label || c).join(', ')}`);
  }
  if (intent.colors?.length) {
    appliedFilters.push(`Ưu tiên màu: ${intent.colors.map((c) => COLOR_PALETTE[c]?.label || c).join(', ')}`);
  }
  if (intent.preferredSubCategories?.length) {
    appliedFilters.push(`Từ khóa món: ${intent.preferredSubCategories.map((s) => s.label).join(', ')}`);
  }
  if (intent.weatherMode === 'cool') appliedFilters.push('Thời tiết: Thoáng mát / Đi biển');
  if (intent.weatherMode === 'warm') appliedFilters.push('Thời tiết: Giữ ấm / Trời lạnh');
  if (intent.bodyMetrics) {
    appliedFilters.push(`Số đo nhận diện: ${intent.bodyMetrics.heightCm}cm · ${intent.bodyMetrics.weightKg}kg`);
  }

  return {
    candidates,
    workingPool,
    scoreMap,
    needsPair,
    fittingSetFrom,
    minPairCost: Number.isFinite(minTop + minBottom) ? minTop + minBottom : null,
    stats: {
      totalCatalog,
      inStockCount: inStockCatalog.length,
      excludedOutOfStockCount,
      afterConstraintFilterCount,
      afterBudgetCount,
      shortlistedCount,
      tokenSavingsPct,
      estimatedFullTokens: totalCatalog * 48,
      estimatedFilteredTokens: shortlistedCount * 48,
      appliedFilters,
      candidatesPreview: candidates.map((p) => ({
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category,
        subCategory: p.subCategory,
        color: p.color,
        colorLabel: p.colorLabel,
        price: p.price,
        gender: p.gender,
        image: p.image,
        matchScore: scoreMap.get(p.id) || 85,
      })),
    },
  };
}

function hydrateRecommendedShopItem(p, addedCost, budget, workingPool, scoreMap, closet, profile, style, occasion, effectiveMeasurements) {
  const otherCost = addedCost - p.price;
  const swapAlternatives = workingPool
    .filter((alt) => alt.category === p.category && alt.id !== p.id && otherCost + alt.price <= budget)
    .sort((a, b) => (scoreMap.get(b.id) || 0) - (scoreMap.get(a.id) || 0))
    .slice(0, 4)
    .map((alt) => ({
      id: alt.id,
      recommendedSize: effectiveMeasurements ? adviseSize(alt, effectiveMeasurements).recommendedSize : null,
      sku: alt.sku,
      name: alt.name,
      price: alt.price,
      colorLabel: alt.colorLabel,
      colorHex: alt.colorHex,
      image: alt.image,
      priceDiff: alt.price - p.price,
    }));
  const ov = computeOutfitValue(p, closet, profile);
  const sizeHint = effectiveMeasurements ? adviseSize(p, effectiveMeasurements) : null;
  return {
    ...normalizeShopItem(p),
    recommendedSize: sizeHint?.recommendedSize || null,
    outfitValue: ov,
    ranking: computeBalancedRank(p, ov, profile, { style, occasion }),
    swapAlternatives,
  };
}

// Checks shared by the rule-based composer and the Gemini composer.
function isWearableSet(allItems) {
  const cats = allItems.map((i) => i.category);
  if (new Set(cats).size !== cats.length) return false;
  return cats.includes('bottom') && (cats.includes('top') || cats.includes('outerwear'));
}

function mixesGenders(shopPieces) {
  return shopPieces.some((p) => p.gender === 'nam') && shopPieces.some((p) => p.gender === 'nu');
}

// How well a set answers what was asked: 40% style, 35% occasion, 25% colour harmony. Not clamped.
function requestMatchPct(allItems, style, occasion, harmony) {
  const share = (test) => allItems.filter(test).length / Math.max(1, allItems.length);
  const styleShare = share((i) => (i.styles || []).includes(style));
  const occasionShare = allItems.reduce((sum, i) => sum + occasionFit(i, occasion), 0) / Math.max(1, allItems.length);
  return Math.round(styleShare * 40 + occasionShare * 35 + (harmony / 100) * 25);
}

export function runAiStylist(request, catalog, closet, profile) {
  const t0 = Date.now();
  const parsed = parseVietnamesePrompt(request.prompt, profile, closet, {
    gender: request.gender,
    excludedColors: request.excludedColors,
  });

  // Free text normally overrides the default controls. Once the shopper taps a control after typing, the control wins.
  const detected = request.controlsOverride === true ? {} : parsed.detected || {};
  const budget = detected.budget || (Number(request.budget) > 0 ? Number(request.budget) : parsed.budget);
  const requestedOccasion = OCCASION_LABELS[request.occasion] ? request.occasion : null;
  const occasion = detected.occasion || requestedOccasion || parsed.occasion;
  const style = detected.style || request.style || parsed.style;
  const gender =
    detected.gender ||
    (request.gender && ['all', 'nam', 'nu'].includes(request.gender) ? request.gender : parsed.gender);
  const excludedColors = [
    ...new Set([
      ...(request.excludedColors || []),
      ...(request.controlsOverride === true ? [] : parsed.excludedColors || []),
    ]),
  ];
  // "Xám" covers both grey shades in the catalogue
  const excludedForFilter = excludedColors.includes('grey') ? [...new Set([...excludedColors, 'charcoal'])] : excludedColors;
  const preferredColors = (request.colors?.length ? request.colors : parsed.colors).filter((c) => !excludedForFilter.includes(c));
  const effectiveMeasurements = parsed.bodyMetrics || profile?.measurements || null;

  let anchoredCloset = [];
  if (Array.isArray(request.closetItemIds)) {
    anchoredCloset = closet.filter((c) => request.closetItemIds.includes(c.id));
  } else if (parsed.mentionedClosetIds.length > 0) {
    anchoredCloset = closet.filter((c) => parsed.mentionedClosetIds.includes(c.id));
  } else {
    const bestBot = closet.find((c) => c.category === 'bottom' && c.occasions?.includes(occasion)) || closet.find((c) => c.category === 'bottom');
    const bestShoe = closet.find((c) => c.category === 'footwear' && c.occasions?.includes(occasion)) || closet.find((c) => c.category === 'footwear');
    if (bestBot) anchoredCloset.push(bestBot);
    if (bestShoe) anchoredCloset.push(bestShoe);
  }

  // One owned piece per slot, and never one in a colour the shopper just ruled out
  const skippedCloset = anchoredCloset.filter((c) => excludedForFilter.includes(c.color));
  anchoredCloset = anchoredCloset.filter(
    (c, idx, list) => !skippedCloset.includes(c) && list.findIndex((x) => x.category === c.category && !skippedCloset.includes(x)) === idx
  );

  const intent = {
    budget,
    occasion,
    style,
    gender,
    colors: preferredColors,
    excludedColors: excludedForFilter,
    preferredSubCategories: parsed.preferredSubCategories,
    excludedSubCategories: parsed.excludedSubCategories,
    allowOffOccasion: request.allowOffOccasion === true,
    weatherMode: parsed.weatherMode,
    bodyMetrics: parsed.bodyMetrics,
  };

  // STAGE 1: SQL Database Pre-Filter (compact grounded candidate shortlist)
  const stage1 = sqlPreFilterStylistCandidates(catalog, intent, anchoredCloset, closet, profile);
  const { candidates: shortlist, workingPool, scoreMap } = stage1;

  const ownedCats = new Set(anchoredCloset.map((c) => c.category));
  const tops = shortlist.filter((p) => p.category === 'top');
  const bottoms = shortlist.filter((p) => p.category === 'bottom');
  const outerwears = shortlist.filter((p) => p.category === 'outerwear');
  const accessories = shortlist.filter((p) => p.category === 'accessory');
  const shoes = shortlist.filter((p) => p.category === 'footwear');

  const outfitCandidates = [];
  const seenKeys = new Set();

  let allowPartial = false;

  function addCandidate(shopPieces, tag, relaxValidation = false) {
    const addedCost = shopPieces.reduce((sum, p) => sum + p.price, 0);
    if (addedCost > budget || shopPieces.length === 0 || mixesGenders(shopPieces)) return;

    const allItems = [...anchoredCloset.map(normalizeClosetItem), ...shopPieces.map(normalizeShopItem)];
    const complete = isWearableSet(allItems);
    if (!complete && !allowPartial) return;
    const check = validateOutfit(allItems, { ...profile, styles: [style], occasions: [occasion] });
    const harmony = check.valid ? check.harmony : outfitHarmonyScore(allItems);
    if (!check.valid) {
      if (!relaxValidation || harmony < 80) return;
    }

    const key = canonicalOutfitKey(allItems);
    if (seenKeys.has(key)) return;
    seenKeys.add(key);

    const newOutfitsUnlocked = shopPieces.reduce(
      (sum, p) => sum + computeOutfitValue(p, closet, profile).newOutfitsCount,
      0
    );

    const avgS = shopPieces.reduce((sum, p) => sum + (scoreMap.get(p.id) || 85), 0) / shopPieces.length;

    const shopItemsWithSwaps = shopPieces.map((p) =>
      hydrateRecommendedShopItem(p, addedCost, budget, workingPool, scoreMap, closet, profile, style, occasion, effectiveMeasurements)
    );

    const ownedDesc = anchoredCloset.map((c) => c.name.replace(' (Đồ của tôi)', '')).join(' + ');
    const buyDesc = shopPieces.map((p) => `${p.name} (${p.price.toLocaleString('vi-VN')}đ)`).join(' và ');

    outfitCandidates.push({
      id: `sty-${outfitCandidates.length + 1}`,
      tag,
      rankScore: Math.round(avgS * 10) / 10,
      harmony,
      matchPct: requestMatchPct(allItems, style, occasion, harmony),
      isComplete: complete,
      addedCost,
      remainingBudget: budget - addedCost,
      budget,
      newOutfitsUnlocked,
      occasionLabel: OCCASION_LABELS[occasion] || occasion,
      styleLabel: STYLE_LABELS[style] || style,
      closetItems: anchoredCloset.map(normalizeClosetItem),
      shopItems: shopItemsWithSwaps,
      explanation: ownedDesc
        ? `Kết hợp ${ownedDesc} bạn đã có với ${buyDesc}. Tổng mua thêm ${addedCost.toLocaleString('vi-VN')}đ, còn dư ${(budget - addedCost).toLocaleString('vi-VN')}đ trước phí giao hàng. Bạn có thể mua lẻ từng món hoặc cả bộ.`
        : `Gợi ý ${buyDesc} cho dịp ${OCCASION_LABELS[occasion] || occasion} theo phong cách ${STYLE_LABELS[style] || style}, còn dư ${(budget - addedCost).toLocaleString('vi-VN')}đ.`,
    });
  }

  // Extends a base set with every optional layer that still fits the budget (addCandidate drops the rest).
  function addWithExtras(base, tag, relax) {
    addCandidate(base, tag, relax);
    if (!ownedCats.has('footwear')) {
      for (const shoe of shoes) {
        addCandidate([...base, shoe], 'Đủ bộ + Giày', relax);
        for (const acc of accessories.slice(0, 1)) addCandidate([...base, shoe, acc], 'Đủ bộ + Giày + Phụ kiện', relax);
      }
    }
    if (!ownedCats.has('outerwear')) {
      for (const out of outerwears.slice(0, 3)) {
        addCandidate([...base, out], intent.weatherMode === 'warm' ? 'Phối layer giữ ấm' : 'Phối layer', relax);
      }
    }
    if (!ownedCats.has('accessory')) {
      for (const acc of accessories.slice(0, 2)) addCandidate([...base, acc], 'Đủ bộ + Phụ kiện', relax);
    }
  }

  function populateCandidates(relax = false) {
    if (ownedCats.has('top') && ownedCats.has('bottom')) {
      if (!ownedCats.has('outerwear')) for (const out of outerwears) addWithExtras([out], 'Khoác ngoài', relax);
      if (!ownedCats.has('footwear')) for (const shoe of shoes) addWithExtras([shoe], 'Thêm giày', relax);
      if (!ownedCats.has('accessory')) for (const acc of accessories) addCandidate([acc], 'Chỉ thêm phụ kiện', relax);
    } else if (ownedCats.has('bottom')) {
      for (const top of tops) addWithExtras([top], 'Chỉ mua áo (Tiết kiệm)', relax);
    } else if (ownedCats.has('top')) {
      for (const bot of bottoms) addWithExtras([bot], 'Chỉ mua quần', relax);
    } else {
      const pairs = tops
        .flatMap((top) => bottoms.map((bot) => [top, bot]))
        .filter(([top, bot]) => top.price + bot.price <= budget && !mixesGenders([top, bot]))
        .sort((x, y) => scoreMap.get(y[0].id) + scoreMap.get(y[1].id) - scoreMap.get(x[0].id) - scoreMap.get(x[1].id));
      for (const pair of pairs.slice(0, 12)) addWithExtras(pair, 'Áo + Quần cơ bản', relax);
      // Shoes cost more than most garments, so look for the best pairs that leave room for them
      for (const shoe of shoes) {
        const roomy = pairs.filter(([top, bot]) => top.price + bot.price + shoe.price <= budget && !mixesGenders([top, bot, shoe]));
        for (const pair of roomy.slice(0, 4)) addCandidate([...pair, shoe], 'Đủ bộ + Giày', relax);
      }
    }
  }

  populateCandidates(false);
  if (outfitCandidates.length < 2) {
    populateCandidates(true);
  }
  // Fitting garments exist but clash with the rest of the set: retry with the wider pool rather than show nothing
  if (!request.allowOffOccasion && !outfitCandidates.some((c) => c.isComplete)) {
    return runAiStylist({ ...request, allowOffOccasion: true }, catalog, closet, profile);
  }
  // Last resort: the budget cannot cover a full outfit, so offer single pieces and say so in the notices.
  if (outfitCandidates.length === 0) {
    allowPartial = true;
    for (const piece of [...tops.slice(0, 4), ...bottoms.slice(0, 2)]) addCandidate([piece], 'Mua lẻ 1 món', true);
  }

  const overall = (c) => c.rankScore * 1.3 + c.matchPct * 0.6 + c.newOutfitsUnlocked * 0.7 + c.shopItems.length * 4;
  const sortedByBest = [...outfitCandidates].sort((a, b) => overall(b) - overall(a));

  const selected = [];
  const mainPieceIds = (c) => c.shopItems.filter((i) => i.category === 'top' || i.category === 'bottom').map((i) => i.id);
  // Prefer sets that do not repeat the main garments already shown, so the options really differ.
  const pick = (list, badge) => {
    const unused = list.filter((c) => !selected.some((x) => x.id === c.id));
    const shown = new Set(selected.flatMap(mainPieceIds));
    const next = unused.find((c) => !mainPieceIds(c).some((id) => shown.has(id))) || unused[0];
    if (next) selected.push({ ...next, badge: next.isComplete ? badge : 'Mua lẻ 1 món' });
  };

  pick(sortedByBest, 'Đề xuất cân bằng nhất');
  // "Cheaper" must still answer the request: only sets close to the best match qualify
  const closeMatches = outfitCandidates.filter((c) => c.matchPct >= (selected[0]?.matchPct || 0) - 12);
  pick(closeMatches.filter((c) => c.addedCost < selected[0].addedCost).sort((a, b) => a.addedCost - b.addedCost), 'Phương án tiết kiệm hơn');
  if (closet.length > 0) {
    pick([...outfitCandidates].sort((a, b) => b.newOutfitsUnlocked - a.newOutfitsUnlocked), 'Tối đa giá trị phối đồ');
  } else {
    // A set with shoes is the fullest answer. Take one even if it repeats a garment shown above.
    const withShoes = closeMatches.filter((c) => c.shopItems.some((i) => i.category === 'footwear'));
    pick(
      [...(withShoes.length ? withShoes : closeMatches)].sort((a, b) => b.shopItems.length - a.shopItems.length || overall(b) - overall(a)),
      closeMatches.some((c) => c.shopItems.length > 2) ? 'Đủ món nhất' : 'Thêm lựa chọn'
    );
  }
  pick(sortedByBest, 'Lựa chọn thay thế');

  const notices = [];
  if (parsed.wantsPartyWear && request.controlsOverride !== true) {
    notices.push('FitMate chưa có dòng đồ dự tiệc hay sự kiện, nên đây là các bộ gần nhất, theo dịp Hẹn hò.');
  }
  if (parsed.wantsDress && !catalog.some((p) => viWord('váy|đầm').test(`${p.name} ${p.subCategory}`))) {
    notices.push('FitMate chưa bán váy và đầm, nên mình gợi ý áo và quần thay thế.');
  }
  const styleStock = catalog.filter((p) => isInStock(p) && p.styles?.includes(style)).length;
  if (styleStock < 5) {
    notices.push(
      `Phong cách ${STYLE_LABELS[style] || style} hiện chỉ có ${styleStock} mẫu còn hàng, nên các bộ dưới đây chủ yếu hợp về dịp và màu sắc.`
    );
  }
  if (selected.length > 0 && !selected[0].isComplete) {
    notices.push(
      stage1.needsPair && stage1.minPairCost > budget
        ? `Ngân sách này chưa đủ một bộ áo và quần. Với bộ lọc hiện tại, một bộ có giá từ ${stage1.minPairCost.toLocaleString('vi-VN')}đ.`
        : 'Chưa ghép được đủ áo và quần với bộ lọc này, nên mình gợi ý mua lẻ từng món.'
    );
  }
  if (stage1.fittingSetFrom > budget && selected[0]?.isComplete) {
    const from = stage1.fittingSetFrom.toLocaleString('vi-VN');
    notices.push(
      occasion === 'di-lam'
        ? `Với ngân sách và bộ lọc này chưa ghép được bộ công sở chỉn chu, nên đây là các bộ thoải mái hơn. Một bộ sơ mi hoặc áo kiểu với quần âu có giá từ ${from}đ.`
        : `Với ngân sách và bộ lọc này chưa ghép được bộ thật hợp để ${(OCCASION_LABELS[occasion] || occasion).toLowerCase()}, nên đây là các bộ thoải mái hơn. Bộ hợp dịp có giá từ ${from}đ.`
    );
  } else if (selected.length < 3 && selected[0]?.isComplete) {
    notices.push(`Với bộ lọc này chỉ có ${selected.length} bộ phù hợp. Tăng ngân sách hoặc bớt màu loại trừ để có thêm lựa chọn.`);
  }
  if (skippedCloset.length > 0) {
    notices.push(
      `Không dùng ${skippedCloset.map((c) => c.name.replace(' (Đồ của tôi)', '')).join(', ')} vì bạn đã loại màu này.`
    );
  }

  const latencyMs = Math.max(1, Date.now() - t0);

  return {
    engineTier: 'Hybrid 2 tầng · Tầng 1 Lọc SQLite → Tầng 2 Ghép set thông minh (0 Credit)',
    structuredIntent: {
      budget,
      occasion,
      occasionLabel: OCCASION_LABELS[occasion] || occasion,
      style,
      styleLabel: STYLE_LABELS[style] || style,
      gender,
      colors: preferredColors,
      excludedColors,
      preferredSubCategories: parsed.preferredSubCategories,
      weatherMode: parsed.weatherMode,
      bodyMetrics: effectiveMeasurements,
      anchoredClosetCount: anchoredCloset.length,
      anchoredClosetNames: anchoredCloset.map((c) => c.name.replace(' (Đồ của tôi)', '')),
      excludedOutOfStockCount: stage1.stats.excludedOutOfStockCount,
    },
    pipeline: {
      architecture: 'Hybrid 2-Stage (SQL Pre-Filter → AI Outfit Composer)',
      stage1: stage1.stats,
      stage2: {
        engine: 'FitMate Hybrid Stylist Composer (0 Credit)',
        aiComposed: false,
        groundedVerified: true,
        latencyMs,
      },
    },
    notices,
    _internalStage1: { shortlist, workingPool, scoreMap, anchoredCloset, effectiveMeasurements },
    recommendations: selected,
    emptyReason:
      selected.length === 0
        ? `Bộ lọc hiện tại khá hẹp so với ngân sách ${budget.toLocaleString('vi-VN')}đ. Bạn hãy thử nâng ngân sách hoặc bớt màu loại trừ.`
        : null,
  };
}

/**
 * STAGE 2 ASYNC COMPOSER: Runs SQL Pre-Filter -> Deterministic Baseline -> Optional Gemini 2.5 Flash JSON Composition
 * Strictly sends ONLY the Stage-1 SQL-filtered candidate shortlist (~18-22 SKUs, NOT all 122 SKUs!) to Gemini,
 * and validates every returned SKU ID against the Stage-1 whitelist (0% hallucination, 100% in-stock & in-budget).
 */
export async function runHybridAiStylist(request, catalog, closet, profile) {
  const t0 = Date.now();
  const base = runAiStylist(request, catalog, closet, profile);
  const { shortlist, workingPool, scoreMap, anchoredCloset, effectiveMeasurements } = base._internalStage1 || {};
  delete base._internalStage1;

  const apiKey = getActiveGeminiConfig()?.apiKey || process.env.GEMINI_API_KEY;
  const userPrompt = String(request?.prompt || '').trim();
  const shouldUseGemini =
    Boolean(apiKey) &&
    process.env.NODE_ENV !== 'test' &&
    request?.useAiCompose !== false &&
    Array.isArray(shortlist) &&
    shortlist.length >= 2 &&
    (userPrompt.length >= 3 || request?.forceAiCompose === true);

  if (!shouldUseGemini) {
    return base;
  }

  const budget = base.structuredIntent.budget;
  const occasion = base.structuredIntent.occasion;
  const style = base.structuredIntent.style;
  const shortlistMap = new Map(shortlist.map((p) => [p.id, p]));

  const compactCandidatesJson = shortlist.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    subCategory: p.subCategory,
    gender: p.gender,
    color: p.colorLabel,
    price: p.price,
    styles: p.styles,
    occasions: p.occasions,
  }));

  const closetDesc = (anchoredCloset || []).map((c) => `${c.name.replace(' (Đồ của tôi)', '')} (${c.category}, màu ${c.colorLabel})`);

  const promptPayload = `Bạn là Stylist Thời trang AI của FitMate (shop thương mại điện tử online Việt Nam).
Hệ thống Tầng 1 (SQL Database Pre-Filter) đã lọc trước từ ${base.pipeline.stage1.totalCatalog} sản phẩm xuống còn ĐÚNG ${shortlist.length} ứng viên còn hàng & đúng điều kiện dưới đây.

YÊU CẦU KHÁCH HÀNG:
- Dịp mặc: ${base.structuredIntent.occasionLabel}
- Phong cách: ${base.structuredIntent.styleLabel}
- Giới tính: ${base.structuredIntent.gender}
- Ngân sách mua thêm tối đa: ${budget}đ
- Đồ khách đã có sẵn (0đ): ${closetDesc.length ? closetDesc.join(', ') : 'Không chọn'}
- Màu loại trừ: ${base.structuredIntent.excludedColors.map((c) => COLOR_PALETTE[c]?.label || c).join(', ') || 'Không'}
- Yêu cầu tự do bổ sung: "${userPrompt || 'Phối cân bằng, dễ ứng dụng nhất'}"

DANH SÁCH ỨNG VIÊN ĐÃ LỌC SQL (CHỈ ĐƯỢC CHỌN ID TRONG DANH SÁCH NÀY):
${JSON.stringify(compactCandidatesJson)}

NHIỆM VỤ:
Trả về JSON đúng cấu trúc:
{
  "outfits": [
    {
      "badge": "Tên ngắn gọn nổi bật (VD: Chuẩn gu Hàn Quốc · Thoáng mát)",
      "itemIds": ["prod-xx", "prod-yy"],
      "explanation": "2 câu tiếng Việt giải thích vì sao set này hợp yêu cầu tự do của khách, phối màu đẹp và tối ưu ngân sách.",
      "styleTip": "1 mẹo mặc thực tế ngắn (VD: Xắn nhẹ tay áo hoặc sơ vin vạt trước)."
    }
  ]
}
Quy tắc bắt buộc:
1. Tối đa 3 bộ, mỗi bộ chọn 1-3 sản phẩm từ DANH SÁCH ỨNG VIÊN (không trùng loại category trong cùng 1 bộ).
2. Tổng giá các itemIds trong mỗi bộ PHẢI <= ${budget}.
3. CHỈ dùng đúng mã id có trong danh sách ứng viên ở trên.
4. Tính cả đồ khách đã có, mỗi bộ phải có áo VÀ quần. Khách chưa có giày thì thêm giày nếu còn đủ ngân sách.
5. Không chọn món cùng loại với đồ khách đã có, không trộn món nam với món nữ trong một bộ.
6. Nếu yêu cầu tự do mâu thuẫn với dịp, phong cách, giới tính, ngân sách hay màu loại trừ ở trên thì theo các mục ở trên.
7. Không nói khách sở hữu món nào ngoài mục "Đồ khách đã có sẵn".${
    occasion === 'di-lam'
      ? '\n8. Dịp Đi làm: ưu tiên áo sơ mi, áo kiểu, áo polo với quần âu, quần tây, quần kaki. Chỉ dùng áo thun, quần jeans, quần jogger hay đồ nỉ khi danh sách không có món lịch sự hơn vừa ngân sách.'
      : ''
  }`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8500);
  try {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
    const res = await fetch(url, {
      method: 'POST',
      // API key goes in a header, not the URL, so it never lands in proxy/server logs
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: promptPayload }] }],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 700,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return base;
    const data = await res.json().catch(() => null);
    const rawJson = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('')?.trim();
    if (!rawJson) return base;

    const parsedJson = JSON.parse(rawJson);
    const aiOutfits = Array.isArray(parsedJson?.outfits) ? parsedJson.outfits : [];
    const groundedSets = [];
    const seenKeys = new Set();

    for (const ao of aiOutfits.slice(0, 3)) {
      const ids = Array.isArray(ao?.itemIds) ? [...new Set(ao.itemIds.map((x) => String(x).trim()))] : [];
      const pieces = ids.map((id) => shortlistMap.get(id)).filter(Boolean);
      if (pieces.length === 0) continue;
      // Reject duplicate category in same set
      const seenCats = new Set();
      const uniquePieces = pieces.filter((p) => {
        if (seenCats.has(p.category)) return false;
        seenCats.add(p.category);
        return true;
      });
      const addedCost = uniquePieces.reduce((s, p) => s + p.price, 0);
      if (addedCost > budget || mixesGenders(uniquePieces)) continue;

      const allItems = [...(anchoredCloset || []).map(normalizeClosetItem), ...uniquePieces.map(normalizeShopItem)];
      if (!isWearableSet(allItems)) continue;
      const key = canonicalOutfitKey(allItems);
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);

      const harmony = outfitHarmonyScore(allItems);
      if (harmony < 80) continue;
      const newOutfitsUnlocked = uniquePieces.reduce(
        (sum, p) => sum + computeOutfitValue(p, closet, profile).newOutfitsCount,
        0
      );
      const matchPct = requestMatchPct(allItems, style, occasion, harmony);
      // For office wear, drop a set that answers the request clearly worse than the rule-based one
      if (occasion === 'di-lam' && matchPct < (base.recommendations[0]?.matchPct || 0) - 12) continue;
      const avgS = uniquePieces.reduce((sum, p) => sum + (scoreMap.get(p.id) || 88), 0) / uniquePieces.length;

      groundedSets.push({
        id: `ai-sty-${groundedSets.length + 1}`,
        badge: String(ao.badge || `AI Đề xuất #${groundedSets.length + 1}`).slice(0, 48),
        tag: 'AI Ghép set',
        aiComposed: true,
        styleTip: String(ao.styleTip || '').trim().slice(0, 140) || null,
        rankScore: Math.round(avgS * 10) / 10,
        harmony,
        matchPct,
        isComplete: true,
        addedCost,
        remainingBudget: budget - addedCost,
        budget,
        newOutfitsUnlocked,
        occasionLabel: OCCASION_LABELS[occasion] || occasion,
        styleLabel: STYLE_LABELS[style] || style,
        closetItems: (anchoredCloset || []).map(normalizeClosetItem),
        shopItems: uniquePieces.map((p) =>
          hydrateRecommendedShopItem(p, addedCost, budget, workingPool, scoreMap, closet, profile, style, occasion, effectiveMeasurements)
        ),
        explanation: String(ao.explanation || '').trim() || base.recommendations[0]?.explanation || '',
      });
    }

    if (groundedSets.length > 0) {
      // Fill up to 3-4 options with non-duplicate baseline sets if Gemini returned fewer
      for (const fallbackRec of base.recommendations) {
        if (groundedSets.length >= 3) break;
        const allItems = [...(fallbackRec.closetItems || []), ...(fallbackRec.shopItems || [])];
        const key = canonicalOutfitKey(allItems);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          groundedSets.push(fallbackRec);
        }
      }

      return {
        ...base,
        engineTier: 'Hybrid 2 tầng · Tầng 1 Lọc SQLite → Tầng 2 Gemini 2.5 Flash Ghép set',
        pipeline: {
          ...base.pipeline,
          stage2: {
            engine: 'Gemini 2.5 Flash (SQL Pre-Filter → AI Composer)',
            aiComposed: true,
            groundedVerified: true,
            latencyMs: Math.max(1, Date.now() - t0),
          },
        },
        recommendations: groundedSets,
        emptyReason: null,
      };
    }
    return base;
  } catch {
    return base;
  } finally {
    clearTimeout(timer);
  }
}

// =========================================================================
// 3. HYBRID 4-TIER CHATBOT ROUTER WITH CACHE, CREDIT & BUDGET CAP (Phần 10 & 11)
// =========================================================================
const RESPONSE_CACHE = new Map();

async function callGeminiStylistChat(query, db, imageDataUrl = null) {
  const apiKey = getActiveGeminiConfig()?.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  // Ground strictly on a smart query-matched + cross-category balanced subset of in-stock products (never blind to bottoms/shoes/bags!)
  const inStock = db.products.filter((p) => isInStock(p));
  const qLower = String(query || '').toLowerCase();
  const qTokens = qLower.split(/\s+/).filter((w) => w.length >= 2);
  const scoredForQuery = inStock
    .map((p) => {
      const hay = `${p.name} ${p.brand || ''} ${p.subCategory} ${p.colorLabel} ${p.gender || ''} ${p.occasions.join(' ')}`.toLowerCase();
      let score = 0;
      for (const tk of qTokens) {
        if (hay.includes(tk)) score += 3;
      }
      if (p.reviewVideo) score += 1;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score || b.p.soldCount - a.p.soldCount);

  const picked = new Map();
  // Top 18 query-matched items first
  for (const { p, score } of scoredForQuery) {
    if (picked.size >= 18 || score === 0) break;
    picked.set(p.id, p);
  }
  // Fill balanced spread across every category so Gemini always sees tops, outerwear, bottoms, shoes, and bags
  const quotas = [
    ['top', 10],
    ['outerwear', 7],
    ['bottom', 10],
    ['footwear', 5],
    ['accessory', 6],
  ];
  for (const [cat, limit] of quotas) {
    let added = 0;
    for (const p of inStock) {
      if (p.category !== cat || picked.has(p.id)) continue;
      picked.set(p.id, p);
      added++;
      if (added >= limit) break;
    }
  }

  const compactCatalog = Array.from(picked.values())
    .slice(0, 48)
    .map(
      (p) =>
        `[${p.id}] ${p.name} | Hãng: ${p.brand || 'FitMate'} | Loại: ${p.subCategory} (${p.gender || 'unisex'}) | Màu: ${p.colorLabel} | Giá: ${p.price}đ | Dịp: ${p.occasions.join(',')}`
    )
    .join('\n');

  const closetSummary = (db.closet || [])
    .map((c) => `- ${c.name.replace(' (Đồ của tôi)', '')} (${c.subCategory}, màu ${c.colorLabel})`)
    .join('\n');

  const m = db.profile?.measurements;
  const profileSummary = m
    ? `Chiều cao ${m.heightCm}cm, cân nặng ${m.weightKg}kg, form thích ${m.fitPreference}`
    : 'Chưa khai báo số đo';

  const systemText = `Bạn là Chuyên viên Tư vấn Thời trang trực tuyến của thương hiệu thương mại điện tử FitMate (Việt Nam).
Quy tắc bắt buộc:
- Trả lời ngắn gọn, thân thiện, tự nhiên bằng tiếng Việt (tối đa 4–5 câu, không lan man).
- FitMate là thương hiệu bán lẻ thời trang 100% trực tuyến (Online-Only D2C — KHÔNG mở cửa hàng/showroom bán trực tiếp ngoài tiệm). Tất cả đơn hàng được đóng gói xuất từ Trung tâm Kho vận Online FITMATE TP. Hồ Chí Minh, giao Hỏa tốc 2H nội thành TP.HCM, giao tiêu chuẩn 2–4 ngày toàn quốc và hỗ trợ shipper đến tận nhà đổi size miễn phí trong 15 ngày.
- CHỈ gợi ý sản phẩm có trong DANH MỤC CÒN HÀNG dưới đây. Khi nhắc sản phẩm nào, ghi rõ mã [prod-XX] trong ngoặc vuông để hệ thống hiển thị thẻ mua hàng thật.
- Ưu tiên kết hợp với đồ sẵn có trong Tủ đồ của khách để tiết kiệm chi phí.

THÔNG TIN KHÁCH: ${profileSummary}
TỦ ĐỒ SẴN CÓ:
${closetSummary || '(Chưa có)'}

DANH MỤC CÒN HÀNG (một phần tiêu biểu):
${compactCatalog}`;

  const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

  const userParts = [{ text: query || 'Phân tích món đồ trong ảnh này và gợi ý cách phối đồ FITMATE đẹp nhất cho tôi.' }];
  if (imageDataUrl && typeof imageDataUrl === 'string') {
    const mImg = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (mImg && mImg[2].length < 8 * 1024 * 1024) {
      userParts.push({
        inlineData: {
          mimeType: mImg[1].toLowerCase(),
          data: mImg[2],
        },
      });
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      // API key goes in a header, not the URL, so it never lands in proxy/server logs
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemText }] },
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 560,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).filter(Boolean).join('\n')?.trim();
    if (!text) return null;

    // Extract referenced [prod-XX] / [prod-XXX] IDs (supports 2-digit and 3-digit catalog IDs up to prod-122+)
    const ids = [...text.matchAll(/\[(prod-\d{2,4})\]/gi)].map((m) => m[1].toLowerCase());
    const uniqueIds = [...new Set(ids)];
    const mentionedProds = uniqueIds
      .map((id) => inStock.find((p) => p.id === id))
      .filter(Boolean)
      .slice(0, 3);

    const cleanReply = text.replace(/\s*\[(prod-\d{2,4})\]/gi, '').trim();
    return { reply: cleanReply, suggestedProducts: mentionedProds };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function runHybridAssistant(messageText = '', db, options = {}) {
  const startMs = Date.now();
  const imageDataUrl = typeof options?.imageDataUrl === 'string' && options.imageDataUrl.startsWith('data:image/')
    ? options.imageDataUrl
    : null;
  const clean = String(messageText || '').trim().slice(0, 450);

  // FREE GEMINI 2.5 FLASH VISION ROUTE (when user uploads a garment photo in chat!)
  if (imageDataUrl) {
    db.aiBudget.totalQueries += 1;
    const visionPrompt =
      clean ||
      'Hãy nhận diện món đồ trong ảnh này (loại trang phục, màu sắc, phong cách) rồi gợi ý 2-3 món FITMATE phối hợp đẹp nhất từ danh mục còn hàng kèm mã [prod-XX].';
    const visionOut = await callGeminiStylistChat(visionPrompt, db, imageDataUrl);
    if (visionOut?.reply) {
      db.aiBudget.tier3Count = (db.aiBudget.tier3Count || 0) + 1;
      db.aiBudget.logs = [
        {
          id: `ailog-${Date.now().toString(36)}`,
          query: `[Ảnh Vision] ${clean || 'Hỏi phối đồ từ ảnh tải lên'}`.slice(0, 64),
          tier: 3,
          tierLabel: 'Gemini 2.5 Flash Vision (Miễn phí)',
          cached: false,
          creditUsed: 0,
          costVnd: 0,
          latencyMs: Date.now() - startMs,
          createdAt: new Date().toISOString(),
        },
        ...(db.aiBudget.logs || []).slice(0, 29),
      ];
      return {
        reply: visionOut.reply,
        tier: 3,
        tierLabel: 'Gemini 2.5 Flash Vision · Phân tích ảnh thật (Miễn phí)',
        cached: false,
        creditUsed: 0,
        costVnd: 0,
        suggestedProducts: visionOut.suggestedProducts?.length
          ? visionOut.suggestedProducts
          : db.products.filter((p) => isInStock(p)).sort((a, b) => b.soldCount - a.soldCount).slice(0, 3),
      };
    }

    // Graceful offline fallback if Gemini Vision is unreachable
    const sty = runAiStylist({ prompt: clean || 'phối đồ thanh lịch dễ mặc' }, db.products, db.closet, db.profile);
    const top = sty.recommendations[0];
    return {
      reply:
        'FitMate đã tiếp nhận ảnh món đồ của bạn! Dưới đây là những thiết kế FITMATE trung tính dễ phối nhất với ảnh bạn gửi — bạn có thể bấm "Mặc thử" hoặc "Thêm giỏ" để ướm ngay nhé.',
      tier: 2,
      tierLabel: 'Tư vấn Phối Ảnh (Dự phòng)',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: top ? top.shopItems.slice(0, 3) : [],
    };
  }

  if (!clean) {
    return {
      reply: 'Bạn có thể hỏi tư vấn size (VD: 1m72 65kg), tìm sản phẩm theo giá/hãng, tra mã đơn, mã FitClub hoặc nhờ AI phối đồ.',
      tier: 1,
      tierLabel: 'Tầng 1 · Hướng dẫn',
      cached: true,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
  }

  const lower = clean.toLowerCase();
  const cacheKey = `v52:${lower}`;
  db.aiBudget.totalQueries += 1;

  // Check static FAQ cache (never cache private orders or LLM calls across accounts)
  const isOrderLookup = /fm-\d{6}-\d{3}/i.test(clean);
  if (!isOrderLookup && RESPONSE_CACHE.has(cacheKey)) {
    db.aiBudget.cacheHits += 1;
    const hit = RESPONSE_CACHE.get(cacheKey);
    const logItem = {
      id: `ailog-${Date.now().toString(36)}`,
      query: clean,
      tier: hit.tier,
      tierLabel: `${hit.tierLabel} (Cache)`,
      cached: true,
      creditUsed: 0,
      costVnd: 0,
      latencyMs: Math.max(2, Date.now() - startMs),
      createdAt: new Date().toISOString(),
    };
    db.aiBudget.logs = [logItem, ...(db.aiBudget.logs || []).slice(0, 29)];
    return { ...hit, cached: true, creditUsed: 0, costVnd: 0 };
  }

  // TIER 1A: Smart Size Advice right inside Chat (0 Credit — extracts height & weight!)
  const hMatch = lower.match(/(?:1\s*[m.,]\s*(\d{2}))|(1[4-9]\d)\s*cm/);
  const wMatch = lower.match(/(\d{2,3})\s*(?:kg|ký|cân)/);
  if ((hMatch || wMatch) && /(size|cỡ|mặc|vừa|cao|nặng)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const heightCm = hMatch ? (hMatch[2] ? Number(hMatch[2]) : 100 + Number(hMatch[1])) : 170;
    const weightKg = wMatch ? Number(wMatch[1]) : 62;
    const isBottom = /(quần|jean|kaki|âu|short)/.test(lower);
    const refProd =
      db.products.find((p) => (isBottom ? p.category === 'bottom' : p.category === 'top') && isInStock(p)) ||
      db.products[0];
    const advice = adviseSize(refProd, { heightCm, weightKg, fitPreference: db.profile?.measurements?.fitPreference || 'regular' });
    const sampleMatches = db.products
      .filter((p) => (isBottom ? p.category === 'bottom' : p.category === 'top') && isInStock(p, advice.recommendedSize))
      .slice(0, 2);

    const out = {
      reply: `Với chiều cao ${heightCm}cm và cân nặng ${weightKg}kg, bạn mặc chuẩn nhất là Size ${advice.recommendedSize} (${isBottom ? 'Quần' : 'Áo'}). ${advice.reason} Nếu thích mặc rộng thoải mái (oversize), bạn có thể cân nhắc tăng 1 size. FitMate hỗ trợ đổi size tận nơi miễn phí trong 15 ngày nhé!`,
      tier: 1,
      tierLabel: 'Tầng 1 · Tư Vấn Size Theo Bảng SKU (0 Credit)',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: sampleMatches,
    };
    db.aiBudget.logs = [
      { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 5, createdAt: new Date().toISOString() },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];
    return out;
  }

  // TIER 1B: FitClub Membership & Voucher FAQ (0 Credit)
  if (/(voucher|mã giảm|khuyến mãi|fitclub|thành viên|đăng ký|ưu đãi)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const out = {
      reply:
        'Đăng ký hội viên FitClub (hoàn toàn miễn phí) bạn nhận ngay các đặc quyền:\n• Mã FITCLUB50K: Giảm trực tiếp 50.000đ cho đơn từ 399.000đ\n• Mã FITMATE10: Giảm 10% giá trị đơn hàng\n• Mã OUTFITCOMBO: Giảm 12% khi mua từ 2 sản phẩm\n• Tặng 10 lượt Phòng thử đồ HD mỗi tháng và tích điểm thưởng trên mọi đơn hàng hoàn tất!',
      tier: 1,
      tierLabel: 'Chăm sóc Hội viên & Ưu đãi',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
    RESPONSE_CACHE.set(cacheKey, out);
    db.aiBudget.logs = [
      { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 4, createdAt: new Date().toISOString() },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];
    return out;
  }

  // TIER 1C: Order Tracking Lookup
  const orderMatch = clean.match(/(fm-\d{6}-\d{3})/i);
  if (orderMatch || /(đơn hàng|tra đơn|giao tới đâu|mã đơn)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const ord = orderMatch
      ? db.orders.find((o) => o.id.toLowerCase() === orderMatch[1].toLowerCase())
      : db.orders[0];
    const statusVi = {
      confirmed: 'Đã xác nhận',
      packing: 'Đang đóng gói',
      shipping: 'Đang giao hàng',
      delivered: 'Đã giao hoàn tất',
      returned: 'Đang xử lý đổi/trả',
    };
    const pmLabel = paymentMethodLabel(ord?.paymentMethod);
    const reply = ord
      ? `Đơn hàng ${ord.id} (${ord.total.toLocaleString('vi-VN')}đ · ${pmLabel}) hiện ở trạng thái "${statusVi[ord.status] || ord.status}". Nếu cần hỗ trợ giao gấp hoặc đổi địa chỉ, bạn có thể nhắn trực tiếp tại đây nhé!`
      : 'Chưa tìm thấy mã đơn hàng này. Bạn vui lòng kiểm tra lại mã đơn (dạng FM-...) hoặc tra cứu bằng số điện thoại tại trang Đơn hàng nhé.';
    const out = {
      reply,
      tier: 1,
      tierLabel: 'Tra cứu Đơn hàng',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
    db.aiBudget.logs = [
      { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 5, createdAt: new Date().toISOString() },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];
    return out;
  }

  // TIER 1D: Shipping, Return, Payment Policy FAQ (0 Credit, Cached)
  if (/(phí ship|giao hàng|vận chuyển|bao lâu nhận|freeship)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const out = {
      reply:
        'FitMate miễn phí giao hàng toàn quốc cho đơn từ 399.000đ (đơn dưới 399.000đ phí 25.000đ). Thời gian giao dự kiến 1–3 ngày nội thành và 3–5 ngày tỉnh thành, hỗ trợ kiểm hàng COD.',
      tier: 1,
      tierLabel: 'Tầng 1 · FAQ Chính Sách (0 Credit)',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
    RESPONSE_CACHE.set(cacheKey, out);
    db.aiBudget.logs = [
      { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 4, createdAt: new Date().toISOString() },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];
    return out;
  }

  if (/(địa chỉ|chi nhánh|cửa hàng ở đâu|showroom|mấy cơ sở|có tiệm|ngoài tiệm)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const out = {
      reply:
        'FitMate là thương hiệu thời trang 100% bán trực tuyến (Online-Only D2C — không mở cửa hàng/showroom ngoài tiệm để tiết kiệm chi phí mặt bằng và tối ưu giá vải cho bạn). Bạn có thể thử đồ ảo bằng AI ngay trên web, đặt giao Hỏa tốc 2 giờ tại TP.HCM hoặc ship toàn quốc 2–4 ngày, và được shipper đến tận nhà đổi size miễn phí trong 15 ngày nhé!',
      tier: 1,
      tierLabel: 'Tư vấn Mô hình Online D2C',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
    RESPONSE_CACHE.set(cacheKey, out);
    db.aiBudget.logs = [
      { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 4, createdAt: new Date().toISOString() },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];
    return out;
  }

  if (/(đổi trả|đổi size|hoàn tiền|bảo hành|mặc chật|mặc rộng)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const out = {
      reply:
        'FitMate hỗ trợ đổi size hoặc đổi mẫu tận nơi trong 15 ngày kể từ ngày nhận hàng (sản phẩm còn nguyên tem mác, chưa qua giặt ủi). Nếu lỗi từ nhà sản xuất, shop chịu 100% phí hai chiều.',
      tier: 1,
      tierLabel: 'Tầng 1 · FAQ Đổi Trả (0 Credit)',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
    RESPONSE_CACHE.set(cacheKey, out);
    db.aiBudget.logs = [
      { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 4, createdAt: new Date().toISOString() },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];
    return out;
  }

  // TIER 1E: Direct SQL SKU Stock & Price Check (0 Credit — dynamic across all 122 real SKUs)
  if (/(còn hàng|còn size|giá bao nhiêu|tồn kho|bảng size|fm-)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    const matchedProd =
      db.products.find((p) => lower.includes(p.sku.toLowerCase()) || lower.includes(p.id.toLowerCase())) ||
      db.products.find((p) =>
        p.name
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 3)
          .slice(0, 4)
          .every((w) => lower.includes(w))
      ) ||
      db.products.find(
        (p) =>
          p.brand &&
          lower.includes(p.brand.toLowerCase()) &&
          lower.includes(p.subCategory.toLowerCase().replace(/^áo |^quần /, ''))
      ) ||
      db.products.find((p) => lower.includes(p.subCategory.toLowerCase()) && isInStock(p));

    if (matchedProd) {
      const sizesText = matchedProd.variants.map((v) => `${v.size}: ${v.stock > 0 ? `còn ${v.stock}` : 'hết'}`).join(', ');
      const out = {
        reply: `${matchedProd.name} (${matchedProd.sku}) có giá niêm yết ${matchedProd.price.toLocaleString('vi-VN')}đ. Tồn kho trực tiếp: ${sizesText}.`,
        tier: 1,
        tierLabel: 'Tầng 1 · SQL Tồn Kho & Giá (0 Credit)',
        cached: false,
        creditUsed: 0,
        costVnd: 0,
        suggestedProducts: [matchedProd],
      };
      db.aiBudget.logs = [
        { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 1, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 6, createdAt: new Date().toISOString() },
        ...(db.aiBudget.logs || []).slice(0, 29),
      ];
      return out;
    }
  }

  // Out-of-scope guard (Phần 10: redirect politely at 0đ)
  if (/(code|lập trình|chứng khoán|bóng đá|thời sự|toán học|bitcoin)/.test(lower)) {
    db.aiBudget.tier1Count += 1;
    return {
      reply:
        'Mình là trợ lý mua sắm của cửa hàng thời trang FitMate nên chỉ hỗ trợ tư vấn phối đồ, chọn size, kiểm tra tồn kho và đơn hàng. Bạn muốn tìm trang phục cho dịp nào nhé?',
      tier: 1,
      tierLabel: 'Tầng 1 · Điều hướng phạm vi (0 Credit)',
      cached: false,
      creditUsed: 0,
      costVnd: 0,
      suggestedProducts: [],
    };
  }

  // TIER 2A: Smart Direct Catalog Search (0 Credit — dynamic across all 122 real SKUs & 12 VN brands)
  const isProductSearch =
    /(tìm|có bán|cho xem|gợi ý mẫu|có mẫu|mua )/.test(lower) &&
    !/(phối đồ|phân tích|phỏng vấn|gemini|chuyên sâu|tư vấn chọn)/.test(lower);
  if (isProductSearch) {
    const budgetMatch = lower.match(/(\d{3,4})\s*k|(\d+(?:[.,]\d+)?)\s*(?:tr|triệu)/);
    const maxPrice = budgetMatch
      ? budgetMatch[1]
        ? Number(budgetMatch[1]) * 1000
        : Math.round(Number(budgetMatch[2].replace(',', '.')) * 1000000)
      : 2000000;

    const kwMap = [
      { rx: /polo/, fn: (p) => p.subCategory.toLowerCase().includes('polo') },
      { rx: /sơ mi/, fn: (p) => p.subCategory.toLowerCase().includes('sơ mi') },
      { rx: /áo kiểu|blouse/, fn: (p) => p.subCategory.toLowerCase().includes('kiểu') },
      { rx: /áo thun|thun/, fn: (p) => p.subCategory.toLowerCase().includes('thun') },
      { rx: /khoác|hoodie|bomber|blazer|cardigan|sweater/, fn: (p) => p.category === 'outerwear' },
      { rx: /jean/, fn: (p) => p.subCategory.toLowerCase().includes('jean') },
      { rx: /short/, fn: (p) => p.subCategory.toLowerCase().includes('short') },
      { rx: /kaki|khaki/, fn: (p) => p.subCategory.toLowerCase().includes('kaki') || p.name.toLowerCase().includes('kaki') },
      { rx: /quần âu|quần tây/, fn: (p) => p.subCategory.toLowerCase().includes('âu') },
      { rx: /quần/, fn: (p) => p.category === 'bottom' },
      { rx: /giày|sneaker/, fn: (p) => p.category === 'footwear' },
      { rx: /balo/, fn: (p) => p.subCategory.toLowerCase().includes('balo') },
      { rx: /túi|mũ|nón|phụ kiện/, fn: (p) => p.category === 'accessory' },
      { rx: /essentials|cơ bản|basic/, fn: (p) => (p.brand || '').toLowerCase().includes('essentials') },
      { rx: /smart|công sở|thanh lịch/, fn: (p) => (p.brand || '').toLowerCase().includes('smart') },
      { rx: /urban|streetwear|đường phố/, fn: (p) => (p.brand || '').toLowerCase().includes('urban') },
      { rx: /atelier|nữ tính|tiểu thư/, fn: (p) => (p.brand || '').toLowerCase().includes('atelier') },
      { rx: /move|thể thao|phụ kiện/, fn: (p) => (p.brand || '').toLowerCase().includes('move') },
      { rx: /đồ nữ|cho nữ|\bnữ\b/, fn: (p) => p.gender === 'nu' || p.gender === 'unisex' },
      { rx: /đồ nam|cho nam|\bnam\b/, fn: (p) => p.gender === 'nam' || p.gender === 'unisex' },
    ];

    const matchedFilters = kwMap.filter((k) => k.rx.test(lower));
    if (matchedFilters.length > 0) {
      db.aiBudget.tier2Count += 1;
      const found = db.products
        .filter((p) => isInStock(p) && p.price <= maxPrice && matchedFilters.every((f) => f.fn(p)))
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 3);

      const reply = found.length
        ? `FitMate gợi ý ${found.length} thiết kế đang sẵn hàng phù hợp với yêu cầu của bạn${maxPrice < 2000000 ? ` (mức giá dưới ${maxPrice.toLocaleString('vi-VN')}đ)` : ''}. Bạn có thể bấm "Thêm giỏ" hoặc "Mặc thử" ngay bên dưới nhé!`
        : `Hiện chưa có mẫu sẵn hàng đúng mức giá dưới ${maxPrice.toLocaleString('vi-VN')}đ cho từ khóa này. Bạn có thể mở rộng khoảng giá hoặc ghé trang Sản phẩm để xem thêm nhé!`;

      const out = {
        reply,
        tier: 2,
        tierLabel: 'Tư vấn Sản phẩm',
        cached: false,
        creditUsed: 0,
        costVnd: 0,
        suggestedProducts: found,
      };
      db.aiBudget.logs = [
        { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 2, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 8, createdAt: new Date().toISOString() },
        ...(db.aiBudget.logs || []).slice(0, 29),
      ];
      return out;
    }
  }

  // TIER 3: Live Gemini 2.5 Flash LLM Fashion Consultant (for open-ended styling/deep advice!)
  const needsTier3 =
    /(phân tích sâu|tư vấn chi tiết|lịch mặc cả tuần|nâng cao|tối ưu toàn bộ|phỏng vấn|gemini|gợi ý giúp mình|chọn đồ đi|nên mặc sao)/.test(
      lower
    );
  const budgetRatio = db.aiBudget.spentVnd / db.aiBudget.monthlyCapVnd;

  if (needsTier3) {
    if (budgetRatio >= 1) {
      db.aiBudget.tier2Count += 1;
      const fallback = runAiStylist({ prompt: clean }, db.products, db.closet, db.profile);
      const top = fallback.recommendations[0];
      return {
        reply: `[Ngân sách API tháng đã chạm trần 100% — Hệ thống tự động chuyển về Tầng 2 Quy tắc miễn phí] ${top ? top.explanation : 'Bạn vẫn mua hàng, lọc sản phẩm và thử qua Camera bình thường.'}`,
        tier: 2,
        tierLabel: 'Tầng 2 · Fallback Miễn Phí (Trần ngân sách 100%)',
        cached: false,
        creditUsed: 0,
        costVnd: 0,
        suggestedProducts: top ? top.shopItems : [],
      };
    }

    if (db.credits.balance < 1) {
      db.aiBudget.tier2Count += 1;
      const fallback = runAiStylist({ prompt: clean }, db.products, db.closet, db.profile);
      const top = fallback.recommendations[0];
      return {
        reply: `[Tài khoản đã hết Credit nâng cao — Tự động hỗ trợ bằng Tầng 2 Phối đồ cơ bản 0 Credit] ${top ? top.explanation : 'Bạn vẫn xem giá, thử qua Camera và đặt đơn không giới hạn.'}`,
        tier: 2,
        tierLabel: 'Tầng 2 · Phối Cơ Bản (0 Credit — Hết quota nâng cao)',
        cached: false,
        creditUsed: 0,
        costVnd: 0,
        suggestedProducts: top ? top.shopItems : [],
      };
    }

    const unitCost = budgetRatio >= 0.8 ? 120 : 200;
    const geminiOut = await callGeminiStylistChat(clean, db);

    db.credits.balance -= 1;
    db.aiBudget.spentVnd += unitCost;
    db.aiBudget.tier3Count += 1;

    const sty = runAiStylist({ prompt: clean }, db.products, db.closet, db.profile);
    const top = sty.recommendations[0];
    const finalReply = geminiOut?.reply
      ? geminiOut.reply
      : top
      ? `[Phân tích nâng cao · Đã dùng 1 Credit] Với ${db.closet.length} món trong tủ đồ của bạn, phương án tối ưu nhất là: ${top.explanation}`
      : `[Đã dùng 1 Credit] Bạn nên ưu tiên bổ sung 1 chiếc sơ mi trung tính dễ phối nhiều dịp.`;

    const finalProducts =
      geminiOut?.suggestedProducts?.length ? geminiOut.suggestedProducts : top ? top.shopItems : [];
    const tierLabel = geminiOut
      ? 'Tầng 3 · Gemini 2.5 Flash Stylist (1 Credit)'
      : budgetRatio >= 0.8
      ? 'Tầng 3 · Small Model (>80% Cap)'
      : 'Tầng 3 · Stylist Nâng Cao (1 Credit)';

    db.credits.ledger.unshift({
      id: `led-${Date.now().toString(36)}`,
      task: 'Tư vấn Stylist AI qua Chatbot',
      tier: 3,
      creditsDelta: -1,
      costVnd: unitCost,
      cached: false,
      createdAt: new Date().toISOString(),
    });
    db.aiBudget.logs = [
      {
        id: `ailog-${Date.now().toString(36)}`,
        query: clean,
        tier: 3,
        tierLabel,
        cached: false,
        creditUsed: 1,
        costVnd: unitCost,
        latencyMs: Date.now() - startMs,
        createdAt: new Date().toISOString(),
      },
      ...(db.aiBudget.logs || []).slice(0, 29),
    ];

    return {
      reply: finalReply,
      tier: 3,
      tierLabel,
      cached: false,
      creditUsed: 1,
      costVnd: unitCost,
      suggestedProducts: finalProducts,
    };
  }

  // Default Fashion Styling Question -> Tier 2 Algorithmic Rule Engine (0 Credit, 0đ!)
  db.aiBudget.tier2Count += 1;
  const sty = runAiStylist({ prompt: clean }, db.products, db.closet, db.profile);
  const top = sty.recommendations[0];
  const out = {
    reply: top
      ? `${top.explanation} (Xử lý bằng thuật toán phối màu & tồn kho Tầng 2 — 0 Credit).`
      : 'Bạn có thể cho mình biết ngân sách và dịp mặc (đi học, đi làm, đi chơi) để mình lọc đúng SKU còn hàng nhé.',
    tier: 2,
    tierLabel: 'Tầng 2 · Thuật Toán Phối Đồ (0 Credit)',
    cached: false,
    creditUsed: 0,
    costVnd: 0,
    suggestedProducts: top ? top.shopItems : [],
  };
  // Do NOT cache dynamic inventory-dependent styling results so stock updates reflect immediately
  db.aiBudget.logs = [
    { id: `ailog-${Date.now().toString(36)}`, query: clean, tier: 2, tierLabel: out.tierLabel, cached: false, creditUsed: 0, costVnd: 0, latencyMs: 14, createdAt: new Date().toISOString() },
    ...(db.aiBudget.logs || []).slice(0, 29),
  ];
  return out;
}

// =========================================================================
// 4. CAPSULE WARDROBE, LOOK FINDER & SIZE ADVISOR
// =========================================================================
export function buildCapsuleWardrobe(request, catalog, closet, profile) {
  const budget = Math.max(300000, Number(request.budget) || 2000000);
  const occasions = request.occasions?.length ? request.occasions : ['di-hoc', 'di-lam', 'di-choi'];
  const style = request.style || profile?.styles?.[0] || 'minimalist';
  const useCloset = request.useCloset !== false;
  const lockedIds = Array.isArray(request.lockedIds) ? request.lockedIds : [];
  const excludedIds = Array.isArray(request.excludedIds) ? request.excludedIds : [];

  const inStock = catalog.filter((p) => isInStock(p) && !excludedIds.includes(p.id));
  const poolCloset = useCloset ? closet.map(normalizeClosetItem) : [];

  function versatilityScore(p) {
    const occMatch = p.occasions.filter((o) => occasions.includes(o)).length;
    const styleMatch = p.styles.includes(style) ? 20 : 6;
    const neutralBonus = ['beige', 'white', 'black', 'cream', 'indigo', 'charcoal', 'khaki'].includes(p.color) ? 16 : 8;
    const priceEfficiency = Math.max(0, 20 - p.price / 60000);
    return occMatch * 18 + styleMatch + neutralBonus + priceEfficiency;
  }

  const selected = [];
  let spent = 0;

  for (const id of lockedIds) {
    const item = inStock.find((p) => p.id === id);
    if (item && spent + item.price <= budget) {
      selected.push(item);
      spent += item.price;
    }
  }

  const targetSlots = [
    { category: 'top', count: 2 },
    { category: 'bottom', count: 1 },
    { category: 'outerwear', count: 1 },
    { category: 'accessory', count: 1 },
    { category: 'top', count: 3 },
    { category: 'bottom', count: 2 },
  ];

  function generateOutfitsFromPool(shopItems, ownedItems) {
    const combined = [...shopItems.map(normalizeShopItem), ...ownedItems];
    const tops = combined.filter((i) => i.category === 'top');
    const bottoms = combined.filter((i) => i.category === 'bottom');
    const outerwears = [null, ...combined.filter((i) => i.category === 'outerwear')];
    const footwears = combined.filter((i) => i.category === 'footwear');
    const shoeSlot = footwears.length ? footwears.slice(0, 2) : [null];
    const accs = [null, ...combined.filter((i) => i.category === 'accessory').slice(0, 2)];

    const map = new Map();
    for (const t of tops) {
      for (const b of bottoms) {
        for (const o of outerwears) {
          for (const s of shoeSlot) {
            const combo = [t, b, ...(o ? [o] : []), ...(s ? [s] : [])];
            if (!combo.some((x) => !x.isCloset)) continue;
            const check = validateOutfit(combo, profile);
            if (!check.valid) continue;
            if (!check.commonOccasions.some((occ) => occasions.includes(occ))) continue;
            const key = canonicalOutfitKey(combo);
            if (!map.has(key)) {
              map.set(key, {
                id: key,
                items: combo,
                score: check.score,
                harmony: check.harmony,
                occasions: check.commonOccasions,
                primaryOccasionLabel: OCCASION_LABELS[check.commonOccasions[0]] || check.commonOccasions[0],
              });
            }
          }
        }
      }
    }

    for (const acc of accs.filter(Boolean)) {
      if (acc.isCloset) continue;
      for (const t of tops.slice(0, 3)) {
        for (const b of bottoms.slice(0, 2)) {
          const s = shoeSlot[0];
          const combo = [t, b, ...(s ? [s] : []), acc];
          const check = validateOutfit(combo, profile);
          if (!check.valid) continue;
          const key = canonicalOutfitKey(combo);
          if (!map.has(key)) {
            map.set(key, {
              id: key,
              items: combo,
              score: check.score,
              harmony: check.harmony,
              occasions: check.commonOccasions,
              primaryOccasionLabel: OCCASION_LABELS[check.commonOccasions[0]] || check.commonOccasions[0],
            });
          }
        }
      }
    }

    return Array.from(map.values()).sort((a, b) => b.score - a.score);
  }

  for (const slot of targetSlots) {
    const currentCatCount = selected.filter((p) => p.category === slot.category).length;
    if (currentCatCount >= slot.count) continue;
    if (selected.length >= 6) break;

    const candidates = inStock
      .filter((p) => p.category === slot.category && !selected.some((s) => s.id === p.id) && spent + p.price <= budget)
      .sort((a, b) => versatilityScore(b) - versatilityScore(a))
      .slice(0, 6);

    if (!candidates.length) continue;

    const currentOutfits = generateOutfitsFromPool(selected, poolCloset).length;
    let bestCand = candidates[0];
    let bestGain = -1;

    for (const c of candidates) {
      const nextCount = generateOutfitsFromPool([...selected, c], poolCloset).length;
      const gain = (nextCount - currentOutfits) * 12 + versatilityScore(c) * 0.4;
      if (gain > bestGain) {
        bestGain = gain;
        bestCand = c;
      }
    }

    selected.push(bestCand);
    spent += bestCand.price;
  }

  const allOutfits = generateOutfitsFromPool(selected, poolCloset);
  const totalOutfits = allOutfits.length;

  return {
    budget,
    spent,
    remainingBudget: budget - spent,
    occasions,
    style,
    useCloset,
    totalOutfits,
    costPerOutfit: totalOutfits > 0 ? Math.round(spent / totalOutfits) : null,
    items: selected.map((p) => ({
      ...p,
      locked: lockedIds.includes(p.id),
      outfitContribution: allOutfits.filter((o) => o.items.some((i) => i.id === p.id)).length,
    })),
    outfits: allOutfits.slice(0, 24).map((o) => ({
      id: o.id,
      score: o.score,
      harmony: o.harmony,
      primaryOccasionLabel: o.primaryOccasionLabel,
      items: o.items.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        colorLabel: i.colorLabel,
        colorHex: i.colorHex,
        image: i.image,
        isCloset: Boolean(i.isCloset),
        price: i.isCloset ? 0 : i.price,
      })),
    })),
  };
}

function hexToRgb(hex) {
  const clean = (hex || '#888888').replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbDistance(a, b) {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

export function runLookFinder(request, catalog, profile) {
  const detectedColors = Array.isArray(request.detectedColors) && request.detectedColors.length
    ? request.detectedColors
    : ['beige', 'indigo', 'black'];
  const detectedHexes = Array.isArray(request.detectedHexes) ? request.detectedHexes : [];
  const targetStyle = request.style || 'minimalist';
  const targetCategories = Array.isArray(request.categories) && request.categories.length
    ? request.categories
    : ['outerwear', 'top', 'bottom', 'accessory'];
  const budget = Number(request.budget) > 0 ? Number(request.budget) : null;

  const inStock = catalog.filter((p) => isInStock(p));

  const slotMatches = targetCategories.map((cat) => {
    const pool = inStock.filter((p) => p.category === cat);
    if (!pool.length) {
      return {
        category: cat,
        categoryLabel: CATEGORY_LABELS[cat] || cat,
        exactMatch: false,
        match: null,
        alternatives: [],
        note: 'Shop hiện tạm hết danh mục này.',
      };
    }

    const scored = pool
      .map((p) => {
        let sim = 48;
        if (detectedColors.includes(p.color)) sim += 34;
        else if (detectedHexes.length) {
          const pRgb = hexToRgb(p.colorHex);
          const minDist = Math.min(...detectedHexes.map((h) => rgbDistance(pRgb, hexToRgb(h))));
          sim += Math.max(0, Math.round(32 * (1 - minDist / 380)));
        } else {
          const maxH = Math.max(...detectedColors.map((c) => colorHarmony(p.color, c)));
          sim += Math.round((maxH - 70) * 0.7);
        }
        if (p.styles.includes(targetStyle)) sim += 14;
        if (profile?.styles?.some((s) => p.styles.includes(s))) sim += 4;
        return { product: p, similarity: Math.min(98, Math.max(42, sim)) };
      })
      .sort((a, b) => b.similarity - a.similarity);

    const top = scored[0];
    const exactMatch = top.similarity >= 76;

    return {
      category: cat,
      categoryLabel: CATEGORY_LABELS[cat] || cat,
      exactMatch,
      similarity: top.similarity,
      match: top.product,
      alternatives: scored.slice(1, 3).map((x) => ({ ...x.product, similarity: x.similarity })),
      note: exactMatch
        ? `Tương đồng cao về sắc độ và phom dáng với ảnh mẫu.`
        : `Shop chưa có mẫu giống hệt — đây là thiết kế gần nhất đang sẵn hàng.`,
    };
  });

  let assembledItems = slotMatches.filter((s) => s.match).map((s) => s.match);
  if (budget) {
    const priorityOrder = ['top', 'bottom', 'accessory', 'outerwear', 'footwear'];
    assembledItems.sort((a, b) => priorityOrder.indexOf(a.category) - priorityOrder.indexOf(b.category));
    const filtered = [];
    let sum = 0;
    for (const item of assembledItems) {
      if (sum + item.price <= budget) {
        filtered.push(item);
        sum += item.price;
      }
    }
    assembledItems = filtered;
  }

  const assembledTotal = assembledItems.reduce((sum, i) => sum + i.price, 0);

  return {
    detectedAttributes: {
      colors: detectedColors.map((c) => ({
        key: c,
        label: COLOR_PALETTE[c]?.label || c,
        hex: COLOR_PALETTE[c]?.hex || '#888888',
      })),
      style: targetStyle,
      styleLabel: STYLE_LABELS[targetStyle] || targetStyle,
    },
    slotMatches,
    assembledOutfit: {
      items: assembledItems,
      totalPrice: assembledTotal,
      budget,
      withinBudget: budget ? assembledTotal <= budget : true,
    },
  };
}

export function adviseSize(product, measurements = {}) {
  const chart = product.sizeChart || [];
  if (!chart.length || (chart.length === 1 && chart[0].size === 'Free')) {
    return {
      recommendedSize: 'Free',
      inStock: isInStock(product, 'Free'),
      reason: chart[0]?.note || 'Thiết kế Free Size dễ điều chỉnh dây đeo/khóa.',
      disclaimer: 'Gợi ý kích cỡ chỉ mang tính tham khảo dựa trên bảng thông số riêng của SKU.',
    };
  }

  const height = Number(measurements.heightCm) || 170;
  const weight = Number(measurements.weightKg) || 62;
  const fitPref = measurements.fitPreference || 'regular';

  const scored = chart.map((row, idx) => {
    const midH = (row.minHeight + row.maxHeight) / 2;
    const midW = (row.minWeight + row.maxWeight) / 2;
    return { row, idx, dist: Math.abs(height - midH) + Math.abs(weight - midW) * 1.4 };
  });

  scored.sort((a, b) => a.dist - b.dist);
  let chosenIdx = scored[0].idx;
  // Never shift footwear EU sizes based on clothing relaxed/slim fit preference!
  if (product.category !== 'footwear') {
    if (fitPref === 'relaxed' && product.fit !== 'boxy' && chosenIdx < chart.length - 1 && scored[0].dist > 3) {
      chosenIdx += 1;
    } else if (fitPref === 'slim' && chosenIdx > 0 && scored[0].dist > 4) {
      chosenIdx -= 1;
    }
  }

  const chosen = chart[chosenIdx];
  const variant = product.variants?.find((v) => v.size === chosen.size);
  const stockCount = variant ? variant.stock : 0;
  const fitText = fitPref === 'relaxed' ? 'thích mặc rộng thoải mái' : fitPref === 'slim' ? 'thích mặc ôm gọn' : 'thích mặc vừa vặn';

  return {
    recommendedSize: chosen.size,
    inStock: stockCount > 0,
    stockCount,
    measurementsUsed: { heightCm: height, weightKg: weight, fitPreference: fitPref },
    sizeSpecs: chosen,
    reason: `Dựa trên chiều cao ${height}cm, cân nặng ${weight}kg và sở thích ${fitText}, size ${chosen.size} phù hợp với bảng thông số của ${product.sku} (${product.fitLabel}).`,
    disclaimer: 'Gợi ý kích cỡ mang tính tham khảo, không cam kết vừa tuyệt đối.',
  };
}

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '38', '39', '40', '41', '42', '43', '44'];

export function computeCodRiskForOrder(order, allOrders = []) {
  const isCod = isCashOnDelivery(order?.paymentMethod);
  const phone = String(order?.customer?.phone || '').replace(/\D/g, '');
  const email = String(order?.customer?.email || '').trim().toLowerCase();

  const history = (allOrders || []).filter((o) => {
    const p = String(o?.customer?.phone || '').replace(/\D/g, '');
    const e = String(o?.customer?.email || '').trim().toLowerCase();
    return (phone && p === phone) || (email && e === email);
  });

  const cancelledCount = history.filter((o) => o.status === 'cancelled').length;
  const returnedCount = history.filter((o) => o.status === 'returned' || Boolean(o.exchangeRequest)).length;
  const completedCount = history.filter((o) => o.status === 'delivered').length;
  const isHighValueCod = isCod && Number(order?.total || 0) >= 1500000;

  let score = cancelledCount * 35 + returnedCount * 25 + (isHighValueCod ? 25 : 0) - completedCount * 10;
  if (!isCod && order?.paymentStatus === 'paid') {
    score = Math.min(score, 10);
  }
  score = Math.max(0, Math.min(100, score));

  let level = 'low';
  let label = 'Khách uy tín';
  let reason = isCod
    ? 'Lịch sử giao nhận tốt, không có dấu hiệu hủy/bom đơn.'
    : order?.paymentStatus === 'paid'
    ? 'Đã thanh toán trả trước — rủi ro hoàn thấp.'
    : 'Chưa nhận được tiền chuyển khoản — chờ xác nhận trước khi đóng gói.';

  if (score >= 50) {
    level = 'high';
    label = 'Rủi ro COD cao';
    reason = `${cancelledCount} lần hủy · ${returnedCount} lần đổi/trả${isHighValueCod ? ' · Đơn COD giá trị cao ≥ 1,5Tr' : ''} — Bắt buộc gọi xác nhận trước khi đóng gói.`;
  } else if (score >= 25) {
    level = 'medium';
    label = 'Cần xác nhận COD';
    reason = isHighValueCod
      ? 'Đơn COD từ 1.500.000đ trở lên — Nên nhắn Zalo/gọi xác nhận lịch nhận.'
      : `Có ${cancelledCount + returnedCount} đơn hủy/đổi trả trước đó — Lưu ý kiểm kỹ size.`;
  }

  return {
    level,
    score,
    label,
    reason,
    isCod,
    cancelledCount,
    returnedCount,
    completedCount,
  };
}

// =========================================================================
// 5. FITMATE 5.0 ECONOMIC DASHBOARD, UNIT ECONOMICS, CASHFLOW & A/B (Phần 14-16)
// =========================================================================
export function computeAdminAnalytics(db) {
  const { telemetry, aiBudget, credits } = db;
  const orders = db.orders.map(netOrder);
  // Stock and size advice covers what the shop still sells; past orders may name products it no longer does
  const products = db.products.filter((p) => !p.discontinued);
  const rmaRequests = db.rmaRequests || [];
  const productReviews = db.productReviews || {};

  const completedOrders = orders.filter((o) => o.status !== 'returned' && o.status !== 'cancelled');
  const returnedOrders = orders.filter((o) => o.status === 'returned');
  const cancelledOrders = orders.filter((o) => o.status === 'cancelled');

  const totalRevenue = completedOrders.reduce((s, o) => s + (o.total || 0), 0);
  const totalCogs = completedOrders.reduce(
    (s, o) =>
      s + (o.items || []).reduce((is, it) => is + (it.costPrice || Math.round(it.price * 0.5)) * (it.quantity || 1), 0),
    0
  );

  const count = Math.max(1, completedOrders.length);
  const marketingAlloc = completedOrders.length * 40000;
  const packagingCost = completedOrders.length * 10000;
  const paymentAndShipSupport = completedOrders.length * 35000;
  const returnReserve = completedOrders.length * 35000;
  const contributionBeforeAiAndFixed =
    totalRevenue - totalCogs - marketingAlloc - packagingCost - paymentAndShipSupport - returnReserve;

  const aiOrders = completedOrders.filter((o) =>
    ['ai-stylist', 'capsule-wardrobe', 'look-finder', 'virtual-fitting'].includes(o.source)
  );
  const aiRevenueShare =
    totalRevenue > 0 ? Math.round((aiOrders.reduce((s, o) => s + o.total, 0) / totalRevenue) * 100) : 0;

  // Exact FitMate 5.0 Unit Economics Baseline Model (Phần 14)
  const v5UnitEconomicsModel = {
    aov: 400000,
    cogs: 200000,
    marketing: 40000,
    packaging: 10000,
    paymentAndShipping: 35000,
    returnReserve: 35000,
    contributionMarginPerOrder: 80000,
    contributionMarginPct: 20,
    fixedCostMonthly: 2000000,
    aiBudgetConservative: 800000,
    breakEvenOrdersWithAi: 35, // (2.000.000 + 800.000) / 80.000 = 35 đơn
    scenarios1000Visitors: [
      { label: 'Kênh Mua Sắm Cơ Bản (3%)', cr: '3,0%', orders: 30, revenue: 12000000, contribution: 2400000, aiCost: 0, fixedCost: 2000000, preTaxProfit: 400000 },
      { label: 'Kế Hoạch Tiêu Chuẩn (4%)', cr: '4,0%', orders: 40, revenue: 16000000, contribution: 3200000, aiCost: 800000, fixedCost: 2000000, preTaxProfit: 400000 },
      { label: 'Mục Tiêu Tăng Trưởng (5%)', cr: '5,0%', orders: 50, revenue: 20000000, contribution: 4000000, aiCost: 800000, fixedCost: 2000000, preTaxProfit: 1200000 },
    ],
  };

  // Monthly Cashflow Summary
  const cashflowModel = {
    initialCapitalM: 22.0,
    initialInventoryAndSetupM: -10.0,
    openingCashM: 12.0,
    cashIn50OrdersM: 20.0,
    restockCogsM: -10.0,
    variableNonCogsM: -6.0,
    aiAndFixedM: -2.8,
    closingCashFullCollectionM: 13.2,
    closingCashSlowCod20PctM: 9.2,
  };

  // Channel Performance Comparison
  const abExperiment = {
    sampleNote: 'Đối chiếu tỷ lệ chốt đơn và tỷ lệ đổi trả giữa khách mua lẻ thông thường và khách sử dụng Phòng thử đồ / Tư vấn size.',
    groupA: { label: 'Khách tự chọn sản phẩm', visitors: 500, cr: '3,0%', aov: 385000, contributionPerOrder: 74000, aiCostPerOrder: 0, returnRate: '8,5%' },
    groupB: { label: 'Khách dùng Phòng thử đồ & Stylist', visitors: 500, cr: '4,8%', aov: 418000, contributionPerOrder: 86000, aiCostPerOrder: 4200, returnRate: '5,2%' },
  };

  const inventoryAlerts = products
    .map((p) => {
      const stock = getTotalStock(p);
      if (stock === 0) {
        return {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          stock,
          severity: 'critical',
          type: 'Hết hàng (Đã chặn gợi ý mua)',
          suggestion: 'Nhập bổ sung lô nhỏ 15–20 áo ưu tiên size M/L hoặc mở Pre-order ghi rõ ngày giao.',
        };
      }
      if (stock <= 12) {
        return {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          stock,
          severity: 'warning',
          type: 'Chạm điểm đặt hàng lại',
          suggestion: `Tồn khả dụng còn ${stock} chiếc (${p.tryOnCount} lượt thử). Cần đối soát nhà cung cấp.`,
        };
      }
      if (p.soldCount < 100 && stock > 25) {
        return {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          stock,
          severity: 'info',
          type: 'Luân chuyển chậm',
          suggestion: 'Đưa vào gợi ý phối chéo hoặc combo giảm 5% (kiểm tra lãi đóng góp sau giảm dương).',
        };
      }
      return null;
    })
    .filter(Boolean);

  const cacheHitRate =
    aiBudget.totalQueries > 0 ? Math.round((aiBudget.cacheHits / aiBudget.totalQueries) * 100) : 0;
  const budgetPct = Math.min(100, Math.round((aiBudget.spentVnd / aiBudget.monthlyCapVnd) * 100));

  // Sales per day in Vietnam time, from real orders only: a day without orders shows zero
  const vnDay = (ms) => new Date(ms + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const salesByDay = new Map();
  for (const o of completedOrders) {
    const createdMs = Date.parse(o.createdAt);
    if (!Number.isFinite(createdMs)) continue;
    const day = salesByDay.get(vnDay(createdMs)) || { revenue: 0, orders: 0 };
    day.revenue += o.total || 0;
    day.orders += 1;
    salesByDay.set(vnDay(createdMs), day);
  }
  const dailySales = Array.from({ length: 30 }, (_, i) => {
    const date = vnDay(Date.now() - (29 - i) * 86400000);
    return { date, ...(salesByDay.get(date) || { revenue: 0, orders: 0 }) };
  });

  // Units and revenue by category and by product, from the same orders
  const productById = new Map(db.products.map((p) => [p.id, p]));
  const catLabels = {
    top: 'Áo', outerwear: 'Áo khoác & Hoodie', bottom: 'Quần', footwear: 'Giày', accessory: 'Balo & Phụ kiện',
  };
  const soldByCategory = new Map();
  const soldByProduct = new Map();
  for (const item of completedOrders.flatMap((o) => o.items || [])) {
    const units = Number(item.quantity) || 1;
    const revenue = units * (Number(item.price) || 0);
    const product = productById.get(item.productId);
    const category = item.category || product?.category || 'accessory';
    const cat = soldByCategory.get(category) || { key: category, label: catLabels[category] || category, units: 0, revenue: 0 };
    cat.units += units;
    cat.revenue += revenue;
    soldByCategory.set(category, cat);
    const best = soldByProduct.get(item.productId) || { id: item.productId, name: item.name, sku: item.sku, image: product?.image || item.image, units: 0, revenue: 0 };
    best.units += units;
    best.revenue += revenue;
    soldByProduct.set(item.productId, best);
  }
  const totalCatRev = Math.max(1, [...soldByCategory.values()].reduce((s, c) => s + c.revenue, 0));
  const categoryMix = [...soldByCategory.values()]
    .map((c) => ({ ...c, pct: Math.round((c.revenue / totalCatRev) * 100) }))
    .sort((a, b) => b.revenue - a.revenue);
  const topProducts = [...soldByProduct.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, 6);

  // =========================================================================
  // TRUE ONLINE UNIT ECONOMICS / P&L (COGS + Voucher + Freeship Subsidy + Gateway + RMA + AI)
  // =========================================================================
  const rmaByOrderId = new Set(rmaRequests.map((r) => r.orderId));
  let pnlGrossRevenue = 0;
  let pnlVoucherDiscount = 0;
  let pnlCollectedRevenue = 0;
  let pnlCogs = 0;
  let pnlShippingSubsidy = 0;
  let pnlPaymentFees = 0;
  let pnlPackagingCost = 0;
  let pnlRmaReverseLoss = 0;

  const orderPnls = orders
    .filter((o) => o.status !== 'cancelled')
    .map((o) => {
      const subtotal = Number(o.subtotal || o.total || 0);
      const discount = Number(o.discount || 0);
      const collected = Number(o.total || 0);
      const cogs = (o.items || []).reduce((s, it) => {
        const prod = productById.get(it.productId);
        const unitCost = Number(it.costPrice || prod?.costPrice || Math.round(Number(it.price || 0) * 0.48));
        return s + unitCost * Number(it.quantity || 1);
      }, 0);
      // Shop absorbs real carrier shipping when Freeship (shippingFee === 0)
      const actualCarrierCost = o.shippingSpeed === 'express_2h' ? 42000 : 28000;
      const shippingSubsidy = Number(o.shippingFee || 0) === 0 ? actualCarrierCost : Math.max(0, actualCarrierCost - Number(o.shippingFee || 0));
      const isOnlinePaid = o.paymentMethod && String(o.paymentMethod).toUpperCase() !== 'COD';
      const paymentFee = Math.round(collected * (isOnlinePaid ? 0.018 : 0.012));
      const packCost = 10000;
      const hasRmaOrReturn = o.status === 'returned' || Boolean(o.exchangeRequest) || rmaByOrderId.has(o.id);
      const rmaLoss = hasRmaOrReturn ? 45000 : 0;
      const netProfit = (o.status === 'returned' ? -rmaLoss - shippingSubsidy - packCost : collected - cogs - shippingSubsidy - paymentFee - packCost - rmaLoss);
      const netMarginPct = collected > 0 ? Math.round((netProfit / collected) * 1000) / 10 : 0;

      pnlGrossRevenue += subtotal;
      pnlVoucherDiscount += discount;
      pnlCollectedRevenue += o.status === 'returned' ? 0 : collected;
      pnlCogs += o.status === 'returned' ? 0 : cogs;
      pnlShippingSubsidy += shippingSubsidy;
      pnlPaymentFees += o.status === 'returned' ? 0 : paymentFee;
      pnlPackagingCost += packCost;
      pnlRmaReverseLoss += rmaLoss;

      return {
        orderId: o.id,
        customerName: o.customer?.name || 'Khách hàng',
        status: o.status,
        paymentMethod: o.paymentMethod || 'COD',
        collected,
        cogs: o.status === 'returned' ? 0 : cogs,
        shippingSubsidy,
        paymentFee: o.status === 'returned' ? 0 : paymentFee,
        rmaLoss,
        netProfit,
        netMarginPct,
        codRisk: computeCodRiskForOrder(o, orders),
      };
    });

  const pnlAiOverhead = Number(aiBudget?.spentVnd || 0);
  const pnlTrueNetProfit =
    pnlCollectedRevenue - pnlCogs - pnlShippingSubsidy - pnlPaymentFees - pnlPackagingCost - pnlRmaReverseLoss - pnlAiOverhead;
  const pnlTrueNetMarginPct =
    pnlCollectedRevenue > 0 ? Math.round((pnlTrueNetProfit / pnlCollectedRevenue) * 1000) / 10 : 0;

  const onlinePnl = {
    grossRevenue: pnlGrossRevenue,
    voucherDiscount: pnlVoucherDiscount,
    collectedRevenue: pnlCollectedRevenue,
    cogs: pnlCogs,
    shippingSubsidy: pnlShippingSubsidy,
    paymentFees: pnlPaymentFees,
    packagingCost: pnlPackagingCost,
    rmaReverseLoss: pnlRmaReverseLoss,
    aiOverhead: pnlAiOverhead,
    trueNetProfit: pnlTrueNetProfit,
    trueNetMarginPct: pnlTrueNetMarginPct,
    cancelledCount: cancelledOrders.length,
    orderPnls: orderPnls.slice(0, 15),
  };

  // =========================================================================
  // FIT & RMA INTELLIGENCE (Closed Loop: Reviews + RMA Size Swaps -> Fit Advisory)
  // =========================================================================
  const fitMap = new Map();
  const ensureFitRec = (p) => {
    if (!fitMap.has(p.id)) {
      fitMap.set(p.id, {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        image: p.image,
        price: p.price,
        soldCount: p.soldCount || 0,
        tightReviews: 0,
        perfectReviews: 0,
        looseReviews: 0,
        sizeUpRmas: 0,
        sizeDownRmas: 0,
        totalRmas: 0,
        activeAdvisory: p.fitAdvisory || null,
      });
    }
    return fitMap.get(p.id);
  };

  for (const [pid, revs] of Object.entries(productReviews)) {
    const p = productById.get(pid);
    if (!p || !Array.isArray(revs)) continue;
    const rec = ensureFitRec(p);
    for (const r of revs) {
      if (r.fit === 'tight') rec.tightReviews += 1;
      else if (r.fit === 'loose') rec.looseReviews += 1;
      else rec.perfectReviews += 1;
    }
  }

  for (const rma of rmaRequests) {
    const p = productById.get(rma.productId);
    if (!p) continue;
    const rec = ensureFitRec(p);
    rec.totalRmas += 1;
    const oldIdx = SIZE_ORDER.indexOf(String(rma.oldSize || '').toUpperCase());
    const newIdx = SIZE_ORDER.indexOf(String(rma.targetSize || '').toUpperCase());
    if (oldIdx >= 0 && newIdx >= 0) {
      if (newIdx > oldIdx) rec.sizeUpRmas += 1;
      else if (newIdx < oldIdx) rec.sizeDownRmas += 1;
    }
  }

  for (const p of products) {
    if (p.fitAdvisory) ensureFitRec(p);
  }
  // Always ensure at least top 5 active apparel SKUs appear in Fit Intelligence so Admin has live visibility
  for (const p of products.filter((x) => x.category === 'top' || x.category === 'bottom' || x.category === 'outerwear').slice(0, 6)) {
    ensureFitRec(p);
  }

  const fitRmaAlerts = Array.from(fitMap.values())
    .map((rec) => {
      const tightSignal = rec.tightReviews + rec.sizeUpRmas * 2;
      const looseSignal = rec.looseReviews + rec.sizeDownRmas * 2;
      let fitBias = 'true_to_size';
      let suggestedLabel = 'Form chuẩn — giữ đúng size theo bảng thông số';
      if (tightSignal > looseSignal && tightSignal >= 1) {
        fitBias = 'runs_small';
        suggestedLabel = 'Form gọn — khách thực tế khuyên chọn tăng 1 size';
      } else if (looseSignal > tightSignal && looseSignal >= 1) {
        fitBias = 'runs_large';
        suggestedLabel = 'Form rộng — có thể lùi 1 size nếu thích mặc ôm gọn';
      }
      const priorityScore = tightSignal * 3 + looseSignal * 3 + rec.totalRmas * 4 + (rec.activeAdvisory ? 5 : 0);
      return {
        ...rec,
        fitBias,
        suggestedLabel,
        priorityScore,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore || b.soldCount - a.soldCount)
    .slice(0, 10);

  // =========================================================================
  // BROKEN-SIZE DEADSTOCK DETECTOR (Missing or Critically Low Core Sizes M/L or 40/41)
  // =========================================================================
  const brokenSizeSkus = products
    .map((p) => {
      const vars = p.variants || [];
      const totalStock = getTotalStock(p);
      if (totalStock <= 0 || vars.length < 3) return null;
      const coreSizes = p.category === 'footwear' ? ['40', '41'] : ['M', 'L'];
      const presentCore = vars.filter((v) => coreSizes.includes(v.size));
      if (presentCore.length === 0) return null;

      const missingCoreSizes = presentCore.filter((v) => Number(v.stock || 0) === 0).map((v) => v.size);
      const lowCoreSizes = presentCore.filter((v) => Number(v.stock || 0) > 0 && Number(v.stock || 0) <= 3).map((v) => v.size);
      const remainingSizes = vars.filter((v) => Number(v.stock || 0) > 0).map((v) => ({ size: v.size, stock: v.stock }));
      const peripheralStock = vars
        .filter((v) => !coreSizes.includes(v.size))
        .reduce((s, v) => s + Number(v.stock || 0), 0);

      const isBroken = missingCoreSizes.length > 0;
      const isNearBroken = !isBroken && lowCoreSizes.length > 0 && peripheralStock >= 6;
      const isAlreadyClearance = p.badge === 'Xả lẻ size';

      if (!isBroken && !isNearBroken && !isAlreadyClearance) return null;
      const unitCost = Number(p.costPrice || Math.round(p.price * 0.48));
      return {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        image: p.image,
        price: p.price,
        originalPrice: p.originalPrice || p.price,
        totalStock,
        deadstockCapitalVnd: totalStock * unitCost,
        severity: isBroken ? 'broken' : 'near_broken',
        missingCoreSizes,
        lowCoreSizes,
        remainingSizes,
        isOnClearance: isAlreadyClearance,
      };
    })
    .filter(Boolean)
    .sort((a, b) => (a.severity === 'broken' ? -1 : 1) - (b.severity === 'broken' ? -1 : 1) || b.deadstockCapitalVnd - a.deadstockCapitalVnd);

  // COD Risk Overview across active orders
  const codRiskByOrder = {};
  let highRiskCodCount = 0;
  let mediumRiskCodCount = 0;
  for (const o of orders) {
    const risk = computeCodRiskForOrder(o, orders);
    codRiskByOrder[o.id] = risk;
    if (o.status !== 'cancelled' && o.status !== 'delivered') {
      if (risk.level === 'high') highRiskCodCount += 1;
      else if (risk.level === 'medium') mediumRiskCodCount += 1;
    }
  }

  return {
    dailySales,
    categoryMix,
    kpis: {
      totalRevenue,
      orderCount: completedOrders.length,
      returnRatePct: orders.length > 0 ? Math.round((returnedOrders.length / orders.length) * 1000) / 10 : 0,
      avgOrderValue: Math.round(totalRevenue / count),
      aiRevenueShare,
      stylistConversionRate:
        telemetry.stylistSessions > 0 ? Math.round((telemetry.stylistAddToCart / telemetry.stylistSessions) * 100) : 0,
      tryOnTotalSessions: (telemetry.aiPhotoTryOnSessions || 0) + (telemetry.tryOnCameraSessions || 0),
      activeSkuCount: products.filter((p) => isInStock(p)).length,
      outOfStockSkuCount: products.filter((p) => !isInStock(p)).length,
      aiCostPerOrder: Math.round(aiBudget.spentVnd / count),
      cacheHitRate,
    },
    liveUnitEconomics: {
      revenue: totalRevenue,
      cogs: totalCogs,
      marketingAlloc,
      packagingCost,
      paymentAndShipSupport,
      returnReserve,
      contributionBeforeAiAndFixed,
    },
    v5UnitEconomicsModel,
    cashflowModel,
    abExperiment,
    aiBudgetStatus: {
      ...aiBudget,
      budgetPct,
      cacheHitRate,
      policyMode:
        budgetPct >= 100
          ? 'Tiết kiệm tối đa — Ưu tiên xử lý trực tiếp tại cửa hàng (tạm đóng chế độ HD)'
          : budgetPct >= 90
          ? 'Cao điểm (≥90%) — Ưu tiên Mặc thử nhanh cho khách vãng lai'
          : budgetPct >= 80
          ? 'Tối ưu tải (≥80%) — Tự động cân bằng tài nguyên máy chủ'
          : 'Hoạt động tiêu chuẩn (Đầy đủ tính năng HD)',
    },
    creditsSummary: credits,
    inventoryAlerts,
    topProducts,
    telemetry,
    onlinePnl,
    fitRmaAlerts,
    brokenSizeSkus,
    codRiskSummary: {
      highRiskCodCount,
      mediumRiskCodCount,
      byOrder: codRiskByOrder,
    },
  };
}

// =========================================================================
// 9. PERSONAL COLOR & BODY TYPE MATCHING SCORE (30s Quiz -> Shop Match %)
// =========================================================================
const SKIN_TONE_COLOR_BONUS = {
  fair_cool: ['navy', 'indigo', 'black', 'skyblue', 'charcoal', 'grey', 'white', 'olive'],
  medium_warm: ['cream', 'beige', 'olive', 'camel', 'white', 'navy', 'black', 'espresso', 'khaki'],
  olive_neutral: ['white', 'black', 'cream', 'charcoal', 'indigo', 'olive', 'camel'],
  tan_warm: ['white', 'cream', 'beige', 'khaki', 'olive', 'skyblue', 'black', 'camel'],
};

const BODY_TYPE_FIT_HINT = {
  slim: { prefer: ['regular', 'relaxed', 'oversize'], reason: 'tạo độ đầy đặn & cân đối vai' },
  balanced: { prefer: ['regular', 'slim', 'relaxed'], reason: 'tôn chuẩn tỷ lệ dáng cân đối' },
  athletic: { prefer: ['regular', 'slim', 'relaxed'], reason: 'ôm gọn vai ngực, thoáng cử động' },
  curvy: { prefer: ['regular', 'relaxed'], reason: 'tôn eo tự nhiên & che khuyết điểm nhẹ' },
  plus: { prefer: ['relaxed', 'oversize', 'regular'], reason: 'form suông gọn gàng, thoải mái cả ngày' },
};

export function computePersonalFitScore(product, profile) {
  if (!product) return { score: 86, badge: 'Hợp dáng 86%', reason: 'Phom chuẩn FitMate dễ mặc hàng ngày' };
  const bodyType = profile?.bodyType || 'balanced';
  const skinTone = profile?.skinTone || 'medium_warm';
  const fitPref = profile?.measurements?.fitPreference || 'regular';
  const stylePref = profile?.stylePreference || 'minimalist';

  let score = 78;
  const reasons = [];

  const colorList = SKIN_TONE_COLOR_BONUS[skinTone] || SKIN_TONE_COLOR_BONUS.medium_warm;
  const colorIdx = colorList.indexOf(String(product.color || '').toLowerCase());
  if (colorIdx !== -1) {
    score += colorIdx < 4 ? 9 : 6;
    reasons.push(`màu ${product.colorLabel} tôn tông da`);
  }

  const bodyRule = BODY_TYPE_FIT_HINT[bodyType] || BODY_TYPE_FIT_HINT.balanced;
  const prodFit = String(product.fit || 'regular').toLowerCase();
  if (bodyRule.prefer.includes(prodFit)) {
    score += 7;
    reasons.push(bodyRule.reason);
  }
  if (prodFit === String(fitPref).toLowerCase()) {
    score += 3;
  }
  if (Array.isArray(product.styles) && product.styles.includes(stylePref)) {
    score += 3;
  }

  // Deterministic subtle tie-breaker per SKU
  const h = Array.from(String(product.id || 'p')).reduce((acc, c) => acc + c.charCodeAt(0), 0) % 3;
  const finalScore = Math.max(76, Math.min(98, score + h));
  return {
    score: finalScore,
    badge: `Hợp dáng ${finalScore}%`,
    reason: reasons.length ? reasons.join(' · ') : 'Phom dáng dễ phối chuẩn FITMATE',
  };
}

// =========================================================================
// 10. NATURAL-LANGUAGE SMART SEARCH ENGINE (Vietnamese Intent Parser)
// =========================================================================
// Shoppers often type without accents. A query with no accents at all gets the common shop words back.
const UNACCENTED_PHRASES = [
  ['ao so mi', 'áo sơ mi'], ['so mi', 'sơ mi'], ['ao khoac', 'áo khoác'], ['khoac', 'khoác'], ['ao kieu', 'áo kiểu'],
  ['quan au', 'quần âu'], ['quan tay', 'quần tây'], ['quan dui', 'quần đùi'], ['quan', 'quần'], ['ao', 'áo'],
  ['giay', 'giày'], ['dep', 'dép'], ['tui', 'túi'], ['mu', 'mũ'], ['non', 'nón'], ['phu kien', 'phụ kiện'],
  ['nu', 'nữ'], ['duoi', 'dưới'], ['tren', 'trên'], ['tu', 'từ'], ['den', 'đen'], ['trang', 'trắng'], ['xanh reu', 'xanh rêu'],
  ['do', 'đồ'], ['nau', 'nâu'], ['hong', 'hồng'], ['xam', 'xám'],
  ['cong so', 'công sở'], ['van phong', 'văn phòng'], ['di lam', 'đi làm'], ['di hoc', 'đi học'], ['di choi', 'đi chơi'],
  ['di bien', 'đi biển'], ['hen ho', 'hẹn hò'], ['ong rong', 'ống rộng'],
];

function restoreAccents(text) {
  // eslint-disable-next-line no-control-regex
  if (/[^\x00-\x7F]/.test(text)) return text;
  return UNACCENTED_PHRASES.reduce(
    (out, [bare, accented]) => out.replace(new RegExp(`(^|\\s)${bare}(?=$|\\s)`, 'g'), `$1${accented}`), text
  ).replace(/(từ\s*\d+\s*k\s*)đen(?=\s*\d)/g, '$1đến');
}

export function runSmartNaturalSearch(rawQuery = '', products = [], profile = null) {
  const clean = String(rawQuery || '').trim();
  const lower = restoreAccents(clean.normalize('NFC').toLowerCase());
  if (!clean) {
    return { query: '', chips: [], total: 0, products: [] };
  }

  const chips = [];
  let maxPrice = null;
  let minPrice = null;
  let genderFilter = null;
  let categoryFilter = null;
  let subFilter = null;
  let occasionFilter = null;
  let colorFilter = null;
  let fitHint = null;

  // 1) Parse price expressions ("dưới 350k", "< 400k", "từ 300k đến 600k", "trên 500k", "dưới 1tr")
  const rangeMatch = lower.match(/từ\s*(\d{2,4})\s*k\s*(?:đến|-|tới)\s*(\d{2,4})\s*k/);
  if (rangeMatch) {
    minPrice = Number(rangeMatch[1]) * 1000;
    maxPrice = Number(rangeMatch[2]) * 1000;
    chips.push(`${(minPrice / 1000).toFixed(0)}k – ${(maxPrice / 1000).toFixed(0)}k`);
  } else {
    const underK = lower.match(/(?:dưới|tầm|khoảng|<|<=|rẻ hơn)\s*(\d{2,4})\s*k/);
    const underTr = lower.match(/(?:dưới|<|<=)\s*(\d+(?:[.,]\d+)?)\s*(?:tr|triệu)/);
    const overK = lower.match(/(?:trên|từ|>|>=)\s*(\d{2,4})\s*k/);
    if (underK) {
      maxPrice = Number(underK[1]) * 1000;
      chips.push(`Dưới ${maxPrice.toLocaleString('vi-VN')}đ`);
    } else if (underTr) {
      maxPrice = Math.round(Number(underTr[1].replace(',', '.')) * 1000000);
      chips.push(`Dưới ${maxPrice.toLocaleString('vi-VN')}đ`);
    }
    if (overK) {
      minPrice = Number(overK[1]) * 1000;
      chips.push(`Từ ${minPrice.toLocaleString('vi-VN')}đ`);
    }
  }

  // 2) Gender (Unicode-safe boundaries so Vietnamese diacritics like 'nữ' match cleanly!)
  if (/(?:^|\s)(?:nữ|cho nữ|đồ nữ|bạn gái|nữ tính|tiểu thư)(?=$|[\s,.;!?])/.test(lower)) {
    genderFilter = 'nu';
    chips.push('Nữ');
  } else if (/(?:^|\s)(?:nam|cho nam|đồ nam|bạn trai|quý ông)(?=$|[\s,.;!?])/.test(lower)) {
    genderFilter = 'nam';
    chips.push('Nam');
  }

  // 3) Category / Subcategory
  const catRules = [
    { rx: /áo khoác|khoác|jacket|bomber|blazer|hoodie|cardigan/, cat: 'outerwear', label: 'Áo khoác' },
    { rx: /sơ mi/, cat: 'top', sub: 'sơ mi', label: 'Áo sơ mi' },
    { rx: /polo/, cat: 'top', sub: 'polo', label: 'Áo polo' },
    { rx: /áo thun|thun|t-shirt|tee/, cat: 'top', sub: 'thun', label: 'Áo thun' },
    { rx: /áo kiểu|blouse|croptop/, cat: 'top', sub: 'kiểu', label: 'Áo kiểu' },
    { rx: /(?:^|\s)áo(?=$|[\s,.;!?])/, cat: 'top', label: 'Áo' },
    { rx: /jean|denim/, cat: 'bottom', sub: 'jean', label: 'Quần Jeans' },
    { rx: /short|quần đùi|quần lửng/, cat: 'bottom', sub: 'short', label: 'Quần Short' },
    { rx: /quần âu|quần tây/, cat: 'bottom', sub: 'âu', label: 'Quần Âu' },
    { rx: /kaki|khaki|chino/, cat: 'bottom', sub: 'kaki', label: 'Quần Kaki' },
    { rx: /(?:^|\s)quần(?=$|[\s,.;!?])/, cat: 'bottom', label: 'Quần' },
    { rx: /giày|sneaker|loafer|dép/, cat: 'footwear', label: 'Giày dép' },
    { rx: /balo|túi|mũ|nón|thắt lưng|phụ kiện/, cat: 'accessory', label: 'Phụ kiện' },
  ];
  for (const r of catRules) {
    if (r.rx.test(lower)) {
      categoryFilter = r.cat;
      if (r.sub) subFilter = r.sub;
      chips.push(r.label);
      break;
    }
  }

  // 4) Occasion / Vibe
  const occRules = [
    { rx: /công sở|đi làm|văn phòng|phỏng vấn|lịch sự/, occ: 'di-lam', label: 'Đi làm · Công sở' },
    { rx: /đi biển|mùa hè|du lịch|đi chơi|dạo phố|cuối tuần|mát/, occ: 'di-choi', label: 'Đi chơi · Mát mẻ' },
    { rx: /hẹn hò|đi tiệc|party|sang trọng/, occ: 'hen-ho', label: 'Hẹn hò' },
    { rx: /đi học|sinh viên|trường/, occ: 'di-hoc', label: 'Đi học' },
  ];
  for (const r of occRules) {
    if (r.rx.test(lower)) {
      occasionFilter = r.occ;
      chips.push(r.label);
      break;
    }
  }

  // 5) Color / Tone
  const colorRules = [
    { rx: /màu tối|tối màu|đen|xám than/, colors: ['black', 'charcoal', 'navy', 'espresso'], label: 'Tông tối' },
    { rx: /màu sáng|sáng màu|trắng|kem|be\b/, colors: ['white', 'cream', 'beige', 'khaki'], label: 'Tông sáng' },
    { rx: /olive|rêu/, colors: ['olive'], label: 'Xanh rêu' },
    { rx: /xanh|navy/, colors: ['navy', 'indigo', 'skyblue'], label: 'Tông xanh' },
    { rx: /đỏ/, colors: ['red'], label: 'Đỏ' },
    { rx: /hồng/, colors: ['pink'], label: 'Hồng' },
    { rx: /xám|ghi/, colors: ['grey', 'charcoal'], label: 'Xám' },
    { rx: /nâu|camel|đất/, colors: ['camel', 'espresso', 'beige'], label: 'Tông nâu' },
  ];
  for (const r of colorRules) {
    if (r.rx.test(lower)) {
      colorFilter = r.colors;
      chips.push(r.label);
      break;
    }
  }

  // 6) Fit / Body cues ("ống rộng", "oversize", "hơi đậm", "co giãn", "thoáng mát")
  if (/ống rộng|oversize|thoải mái|hơi đậm|mập|béo|che bụng/.test(lower)) {
    fitHint = ['relaxed', 'oversize', 'regular'];
    chips.push('Form rộng thoải mái');
  } else if (/ôm|slim|gọn dáng/.test(lower)) {
    fitHint = ['slim', 'regular'];
    chips.push('Form ôm gọn');
  }

  const stopWords = new Set(['tìm', 'mua', 'cho', 'người', 'mặc', 'đi', 'dưới', 'trên', 'từ', 'đến', 'màu', 'đồ', 'có', 'giá', 'rẻ', 'đẹp', 'với', 'nam', 'nữ', 'áo', 'quần']);
  const rawTokens = lower
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t) && !/^\d+k?$/.test(t));

  const rank = (onlyColor) => products
    .map((p) => {
      let score = 0;
      if (onlyColor && !colorFilter.some((color) => p.color === color ||
          (p.colorOptions || []).some((option) => option.colorKey === color))) return null;
      if (maxPrice !== null && p.price > maxPrice) return null;
      if (minPrice !== null && p.price < minPrice) return null;
      if (genderFilter && p.gender !== genderFilter && p.gender !== 'unisex') return null;

      if (categoryFilter) {
        if (p.category !== categoryFilter) return null;
        score += 18;
      }
      if (subFilter) {
        const subHay = `${p.subCategory} ${p.name}`.toLowerCase();
        if (!subHay.includes(subFilter)) return null;
        score += 16;
      }
      if (occasionFilter) {
        if ((p.occasions || []).includes(occasionFilter)) score += 14;
      }
      if (colorFilter) {
        if (colorFilter.includes(String(p.color || '').toLowerCase())) score += 12;
        else score -= 4;
      }
      if (fitHint) {
        const fh = `${p.fit || ''} ${p.name} ${p.description || ''}`.toLowerCase();
        if (fitHint.includes(String(p.fit || '').toLowerCase()) || /rộng|oversize|suông|co giãn/.test(fh)) {
          score += 10;
        }
      }

      const hay = `${p.name} ${p.sku} ${p.brand || ''} ${p.subCategory} ${p.colorLabel} ${p.material || ''} ${p.description || ''}`.toLowerCase();
      let tokenHits = 0;
      for (const tk of rawTokens) {
        if (hay.includes(tk)) {
          tokenHits += 1;
          score += 10;
        }
      }

      // If no structured intent matched, require at least 1 text token hit
      if (chips.length === 0 && tokenHits === 0) return null;
      if (isInStock(p)) score += 4;
      if (profile) {
        const pf = computePersonalFitScore(p, profile);
        score += (pf.score - 80) * 0.25;
      }
      return { p, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || (b.p.soldCount || 0) - (a.p.soldCount || 0));

  // A named color is a requirement; only when nothing has it do the nearest matches show instead
  const inColor = colorFilter ? rank(true) : [];
  const scored = inColor.length ? inColor : rank(false);

  return {
    query: clean,
    chips,
    total: scored.length,
    products: scored.map((x) => x.p),
  };
}

// =========================================================================
// SMART TRIP PACKER — Weather + Activity + User Closet Capsule Engine
// =========================================================================
export const TRIP_DESTINATIONS = {
  dalat: {
    id: 'dalat',
    name: 'Đà Lạt',
    region: 'Cao nguyên Lâm Đồng',
    tempRange: '14°C – 22°C',
    climate: 'cool',
    needsLayering: true,
    allowShorts: false,
    weatherSummary: 'Sáng sớm có sương mù, trưa nắng dịu và tối se lạnh — cần ít nhất 1 áo khoác nhẹ để phối nhiều lớp.',
    packingTips: [
      'Ưu tiên 1 áo khoác form gọn dễ khoác ngoài áo thun/sơ mi khi trời xuống nhiệt sau 17h.',
      'Chọn quần dài phom suông hoặc jeans tối màu để giữ ấm nhẹ và ít bám bụi đất đỏ.',
      'Mang giày sneaker đế êm vì Đà Lạt có nhiều dốc đi bộ và quán cà phê ngoài trời.',
    ],
  },
  phuquoc: {
    id: 'phuquoc',
    name: 'Phú Quốc',
    region: 'Đảo Ngọc · Biển Tây Nam',
    tempRange: '27°C – 33°C',
    climate: 'hot_beach',
    needsLayering: false,
    allowShorts: true,
    weatherSummary: 'Nắng biển nhiệt đới, gió thoáng — ưu tiên chất liệu cotton/linen mát nhẹ, bảng màu sáng nổi bật khi chụp ảnh.',
    packingTips: [
      'Ưu tiên áo polo, áo thun thoáng khí và quần short/kaki sáng màu để không bí nóng.',
      'Chọn 1 set sơ mi sáng màu cho buổi tối ăn hải sản hoặc dạo chợ đêm.',
      'Giày nhẹ thoáng hoặc sneaker trắng dễ phối cả trang phục dạo biển lẫn đi tiệc tối.',
    ],
  },
  hanoi_winter: {
    id: 'hanoi_winter',
    name: 'Hà Nội (Thu Đông)',
    region: 'Thủ đô · Miền Bắc',
    tempRange: '13°C – 20°C',
    climate: 'cool',
    needsLayering: true,
    allowShorts: false,
    weatherSummary: 'Trời se lạnh có gió mùa nhẹ — cực hợp phong cách layering Smart-Casual thanh lịch đi phố cổ & cà phê.',
    packingTips: [
      'Kết hợp áo sơ mi/thun bên trong kèm áo khoác hoặc blazer tạo phom đứng lịch sự.',
      'Tông màu trung tính (be, xám than, navy, đen) lên ảnh cực hợp kiến trúc phố cổ Hà Nội.',
      'Mang quần dài chất vải dày vừa để giữ ấm khi di chuyển buổi tối.',
    ],
  },
  danang: {
    id: 'danang',
    name: 'Đà Nẵng – Hội An',
    region: 'Duyên hải Miền Trung',
    tempRange: '24°C – 31°C',
    climate: 'warm',
    needsLayering: false,
    allowShorts: true,
    weatherSummary: 'Ban ngày nắng đẹp gần biển, buổi tối dạo phố cổ Hội An mát gió — cần set đồ linh hoạt cả năng động lẫn chụp ảnh.',
    packingTips: [
      'Tông kem, trắng ngà và xanh denim cực nổi bật bên nền tường vàng phố cổ Hội An.',
      'Chỉ cần 2 quần đa dụng xoay vòng với 3 áo nhẹ là đủ đẹp cả chuyến đi mà vali dưới 3kg.',
      'Mang giày êm chân cho lịch trình đi bộ cầu Rồng và phố cổ buổi tối.',
    ],
  },
  sapa: {
    id: 'sapa',
    name: 'Sa Pa',
    region: 'Vùng núi Tây Bắc',
    tempRange: '9°C – 16°C',
    climate: 'cold',
    needsLayering: true,
    allowShorts: false,
    weatherSummary: 'Không khí lạnh rõ rệt và nhiều sương mù — bắt buộc có áo khoác giữ ấm tốt và quần dài chắn gió.',
    packingTips: [
      'Bắt buộc mang áo khoác cản gió hoặc lớp ngoài giữ nhiệt cho buổi sáng săn mây.',
      'Phối nhiều lớp mỏng bên trong giúp linh hoạt cởi bớt khi trưa hửng nắng.',
      'Ưu tiên giày thể thao bám tốt, tránh giày vải mỏng khi trời có sương ẩm.',
    ],
  },
  saigon: {
    id: 'saigon',
    name: 'TP. Hồ Chí Minh',
    region: 'Đô thị năng động',
    tempRange: '26°C – 34°C',
    climate: 'hot_city',
    needsLayering: false,
    allowShorts: true,
    weatherSummary: 'Nắng ấm ban ngày, điều hòa mát trong văn phòng/quán cà phê — ưu tiên phom gọn thấm hút mồ hôi tốt.',
    packingTips: [
      'Chất liệu cotton thoáng khí, hạn chế lớp vải quá dày khi di chuyển ngoài trời.',
      'Một chiếc sơ mi hoặc polo phom gọn giúp chuyển đổi nhanh từ công tác sang cà phê tối.',
      'Ưu tiên giày nhẹ dễ mang khi di chuyển giữa nhiều quận trung tâm.',
    ],
  },
};

const ACTIVITY_LABELS = {
  cafe_checkin: 'Cà phê & Chụp ảnh',
  beach_resort: 'Biển & Nghỉ dưỡng',
  business_meeting: 'Công tác & Gặp đối tác',
  evening_dinner: 'Tiệc tối & Hẹn hò',
  outdoor_explore: 'Khám phá & Dạo phố',
};

function isShortGarment(item) {
  const txt = `${item?.name || ''} ${item?.subCategory || ''}`.toLowerCase();
  return /short|quần đùi|lửng/.test(txt);
}

function isBreathableGarment(item) {
  const txt = `${item?.name || ''} ${item?.subCategory || ''} ${item?.material || ''}`.toLowerCase();
  return /cotton|linen|thun|polo|sơ mi|short|mát|thoáng/.test(txt);
}

function isFormalOrSmart(item) {
  const txt = `${item?.name || ''} ${item?.subCategory || ''}`.toLowerCase();
  const styles = item?.styles || [];
  const occs = item?.occasions || [];
  return /sơ mi|blazer|tây|âu|kaki|polo|loafer/.test(txt) || styles.includes('smart-casual') || occs.includes('di-lam');
}

function isHeavyOrLongSleeve(item) {
  const txt = `${item?.name || ''} ${item?.subCategory || ''} ${item?.material || ''}`.toLowerCase();
  return /tay dài|dài tay|waffle|len|nỉ|sweater|hoodie|cardigan|lông/.test(txt);
}

function scoreItemForTrip(item, dest, activities, anchorColors, profile) {
  let score = 70;
  const isShort = isShortGarment(item);
  if (!dest.allowShorts && isShort) score -= 50;
  if (dest.climate === 'hot_beach' && isShort && item.category === 'bottom') score += 14;
  if (dest.climate === 'hot_beach' || dest.climate === 'hot_city') {
    if (isHeavyOrLongSleeve(item)) score -= 28;
    if (isBreathableGarment(item)) score += 10;
  }
  if ((dest.climate === 'cool' || dest.climate === 'cold') && item.category === 'outerwear') score += 18;
  if ((dest.climate === 'cool' || dest.climate === 'cold') && isHeavyOrLongSleeve(item)) score += 12;
  if ((activities.includes('business_meeting') || activities.includes('evening_dinner')) && isFormalOrSmart(item)) {
    score += 14;
  }
  if ((activities.includes('cafe_checkin') || activities.includes('outdoor_explore')) && (item.occasions || []).includes('di-choi')) {
    score += 8;
  }
  for (const ac of anchorColors) {
    const h = HARMONY_PAIRS[ac]?.[item.color] ?? 84;
    score += (h - 84) * 0.4;
  }
  if (profile && item.variants) {
    const pf = computePersonalFitScore(item, profile);
    score += (pf.score - 80) * 0.35;
  }
  return Math.round(score);
}

export function runTripPacker(
  { destination = 'dalat', days = 3, gender = 'all', activities = ['cafe_checkin', 'outdoor_explore'], useCloset = true } = {},
  products = [],
  closet = [],
  profile = null
) {
  const dest = TRIP_DESTINATIONS[destination] || TRIP_DESTINATIONS.dalat;
  const safeDays = Math.max(2, Math.min(7, Math.round(Number(days) || 3)));
  const safeActivities = Array.isArray(activities) && activities.length > 0 ? activities : ['cafe_checkin', 'outdoor_explore'];
  const cleanGender = ['nam', 'nu'].includes(gender) ? gender : 'all';

  const needsSmartLayer =
    dest.needsLayering || safeActivities.includes('business_meeting') || safeActivities.includes('evening_dinner');

  const quotas = {
    top: Math.min(4, Math.max(2, Math.ceil(safeDays * 0.7))),
    bottom: Math.min(3, Math.max(2, Math.ceil(safeDays * 0.5))),
    outerwear: needsSmartLayer ? (dest.climate === 'cold' && safeDays >= 4 ? 2 : 1) : 0,
    footwear: 1,
  };

  const packingList = [];
  const usedIds = new Set();
  const anchorColors = [];

  // 1) Prioritize user's existing closet items first (so the customer packs smartly before buying)
  const closetBySlot = { top: [], bottom: [], outerwear: [], footwear: [] };
  if (useCloset && Array.isArray(closet) && closet.length > 0) {
    for (const ci of closet) {
      const cat = ci.category;
      if (!closetBySlot[cat]) continue;
      if (!dest.allowShorts && isShortGarment(ci)) continue;
      const sc = scoreItemForTrip(ci, dest, safeActivities, anchorColors, null);
      closetBySlot[cat].push({ item: ci, score: sc });
    }
    for (const cat of Object.keys(closetBySlot)) {
      closetBySlot[cat].sort((a, b) => b.score - a.score);
      // Leave at least 1 gap across top/outerwear when weather demands a fresh piece or closet lacks enough items
      const maxFromCloset =
        cat === 'outerwear' ? Math.min(quotas[cat], closetBySlot[cat].length)
        : cat === 'top' ? Math.min(Math.max(1, quotas[cat] - 1), closetBySlot[cat].length)
        : Math.min(quotas[cat], closetBySlot[cat].length);

      for (let i = 0; i < maxFromCloset; i++) {
        const picked = closetBySlot[cat][i].item;
        packingList.push({
          id: picked.id,
          source: 'closet',
          category: picked.category,
          categoryLabel: CATEGORY_LABELS[picked.category] || picked.category,
          name: picked.name,
          subCategory: picked.subCategory,
          color: picked.color,
          colorLabel: picked.colorLabel,
          colorHex: picked.colorHex,
          image: picked.image,
          price: 0,
          recommendedSize: null,
          reason: `Sẵn có trong Tủ đồ của bạn · Hợp thời tiết ${dest.name}`,
        });
        usedIds.add(picked.id);
        if (picked.color) anchorColors.push(picked.color);
      }
    }
  }

  // 2) Fill remaining capsule gaps with in-stock FITMATE products
  const eligibleShop = products.filter((p) => {
    if (!isInStock(p)) return false;
    if (cleanGender !== 'all' && p.gender && p.gender !== cleanGender && p.gender !== 'unisex') return false;
    if (!dest.allowShorts && isShortGarment(p)) return false;
    return true;
  });

  const countInSlot = (cat) => packingList.filter((x) => x.category === cat).length;

  for (const cat of ['outerwear', 'top', 'bottom', 'footwear']) {
    const missingCount = Math.max(0, quotas[cat] - countInSlot(cat));
    if (missingCount === 0) continue;

    const candidates = eligibleShop
      .filter((p) => p.category === cat && !usedIds.has(p.id))
      .map((p) => ({ p, score: scoreItemForTrip(p, dest, safeActivities, anchorColors, profile) }))
      .sort((a, b) => b.score - a.score || (b.p.soldCount || 0) - (a.p.soldCount || 0));

    // Avoid duplicate colors inside the same slot for maximum versatility
    const pickedColors = new Set(packingList.filter((x) => x.category === cat).map((x) => x.color));
    let added = 0;
    for (const c of candidates) {
      if (added >= missingCount) break;
      if (pickedColors.has(c.p.color) && candidates.length > missingCount + 2) continue;

      const sizeAdvice = profile ? adviseSize(c.p, profile) : null;
      const fallbackSize = c.p.variants?.find((v) => v.stock > 0)?.size || 'M';
      const recSize =
        sizeAdvice?.recommendedSize && isInStock(c.p, sizeAdvice.recommendedSize)
          ? sizeAdvice.recommendedSize
          : fallbackSize;

      const slotReason =
        cat === 'outerwear'
          ? `Bổ sung lớp khoác giữ ấm cho ${dest.name} (${dest.tempRange})`
          : cat === 'top'
          ? `Mảnh ghép dễ xoay vòng nhiều ngày, hợp phối với đồ sẵn có trong vali`
          : cat === 'bottom'
          ? `Quần đa dụng tôn dáng, ghép hợp mọi mẫu áo trong lịch trình`
          : `Giày êm chân đi bộ cả ngày tại ${dest.name}`;

      packingList.push({
        id: c.p.id,
        productId: c.p.id,
        sku: c.p.sku,
        source: 'shop',
        category: c.p.category,
        categoryLabel: CATEGORY_LABELS[c.p.category] || c.p.category,
        name: c.p.name,
        subCategory: c.p.subCategory,
        color: c.p.color,
        colorLabel: c.p.colorLabel,
        colorHex: c.p.colorHex,
        image: c.p.images?.[0] || c.p.image,
        price: c.p.price,
        originalPrice: c.p.originalPrice || c.p.price,
        recommendedSize: recSize,
        variants: c.p.variants,
        reason: slotReason,
      });
      usedIds.add(c.p.id);
      pickedColors.add(c.p.color);
      if (c.p.color) anchorColors.push(c.p.color);
      added += 1;
    }
  }

  // 3) Build Day-by-Day Rotation Itinerary (Ngày 1 .. Ngày N)
  const tops = packingList.filter((x) => x.category === 'top');
  const bottoms = packingList.filter((x) => x.category === 'bottom');
  const outers = packingList.filter((x) => x.category === 'outerwear');
  const shoes = packingList.filter((x) => x.category === 'footwear');

  const itinerary = [];
  for (let d = 0; d < safeDays; d++) {
    const actSlug = safeActivities[d % safeActivities.length];
    const actLabel = ACTIVITY_LABELS[actSlug] || 'Khám phá & Dạo phố';
    const dayItems = [];
    if (tops.length) dayItems.push(tops[d % tops.length]);
    if (bottoms.length) dayItems.push(bottoms[(d + Math.floor(d / Math.max(1, tops.length))) % bottoms.length]);
    if (outers.length && (dest.needsLayering || actSlug === 'evening_dinner' || actSlug === 'business_meeting' || d === 0)) {
      dayItems.push(outers[d % outers.length]);
    }
    if (shoes.length) dayItems.push(shoes[d % shoes.length]);

    itinerary.push({
      day: d + 1,
      title: d === 0 ? `Ngày 1 · Di chuyển & ${actLabel}` : d === safeDays - 1 ? `Ngày ${d + 1} · ${actLabel} & Về nhà` : `Ngày ${d + 1} · ${actLabel}`,
      activity: actLabel,
      items: dayItems,
      note:
        dest.needsLayering && outers.length
          ? `Sáng/tối trời ${dest.tempRange} — khoác thêm ${outers[d % outers.length].name} để vừa ấm vừa lên phom.`
          : `Phối gọn nhẹ thoáng mát cho lịch trình ${actLabel.toLowerCase()} tại ${dest.name}.`,
    });
  }

  const closetItems = packingList.filter((x) => x.source === 'closet');
  const missingItems = packingList.filter((x) => x.source === 'shop');
  const missingSubtotal = missingItems.reduce((s, x) => s + Number(x.price || 0), 0);
  const comboDiscountPct = missingItems.length >= 2 ? 12 : 0;
  const missingDiscountVnd = Math.round((missingSubtotal * comboDiscountPct) / 100);
  const missingFinalTotal = Math.max(0, missingSubtotal - missingDiscountVnd);
  const uniqueOutfitsPossible = Math.max(safeDays, tops.length * Math.max(1, bottoms.length) * Math.max(1, outers.length));
  const weightEstimateKg = Math.round((tops.length * 0.22 + bottoms.length * 0.42 + outers.length * 0.55 + shoes.length * 0.72) * 10) / 10;

  return {
    destination: dest,
    days: safeDays,
    gender: cleanGender,
    activities: safeActivities.map((a) => ({ id: a, label: ACTIVITY_LABELS[a] || a })),
    useCloset: Boolean(useCloset),
    summary: {
      totalPieces: packingList.length,
      closetPiecesCount: closetItems.length,
      missingPiecesCount: missingItems.length,
      uniqueOutfitsPossible,
      weightEstimateKg,
      missingSubtotal,
      comboDiscountPct,
      missingDiscountVnd,
      missingFinalTotal,
      cabinFriendly: weightEstimateKg <= 7,
    },
    closetItems,
    missingItems,
    packingList,
    itinerary,
    availableDestinations: Object.values(TRIP_DESTINATIONS),
  };
}
