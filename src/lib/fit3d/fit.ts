import type { BodyMetrics } from './body';
import { chartRow, garmentKind, type Fit3DProduct } from './garments';

export type FitPreference = 'slim' | 'regular' | 'relaxed';

/**
 * Same rule as the server's AI size advisor (server/ai/engines.mjs → adviseSize), run locally so the
 * mannequin can react instantly while the slider moves. The server answer is still fetched for the reason text.
 */
export function recommendSizeLocal(product: Fit3DProduct, heightCm: number, weightKg: number, fitPref: FitPreference = 'regular') {
  const chart = product.sizeChart || [];
  if (!chart.length) return undefined;
  if (chart.length === 1) return chart[0].size;
  const scored = chart.map((row, idx) => {
    const midH = ((row.minHeight ?? heightCm) + (row.maxHeight ?? heightCm)) / 2;
    const midW = ((row.minWeight ?? weightKg) + (row.maxWeight ?? weightKg)) / 2;
    return { idx, dist: Math.abs(heightCm - midH) + Math.abs(weightKg - midW) * 1.4 };
  });
  scored.sort((a, b) => a.dist - b.dist);
  let chosen = scored[0].idx;
  if (product.category !== 'footwear') {
    if (fitPref === 'relaxed' && product.fit !== 'boxy' && chosen < chart.length - 1 && scored[0].dist > 3) chosen += 1;
    else if (fitPref === 'slim' && chosen > 0 && scored[0].dist > 4) chosen -= 1;
  }
  return chart[chosen].size;
}

export type FitStatus = 'tight' | 'snug' | 'good' | 'loose' | 'short' | 'long';

export interface FitArea {
  key: string;
  label: string;
  status: FitStatus;
  text: string;
}

export const FIT_STATUS_LABEL: Record<FitStatus, string> = {
  tight: 'Chật',
  snug: 'Ôm sát',
  good: 'Vừa',
  loose: 'Rộng',
  short: 'Hơi ngắn',
  long: 'Hơi dài',
};

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Compares a size-chart row with the estimated body and explains each area in plain Vietnamese. */
export function fitReport(product: Fit3DProduct, size: string | undefined, body: BodyMetrics): FitArea[] {
  const row = chartRow(product, size);
  if (!row) return [];
  const areas: FitArea[] = [];
  const kind = garmentKind(product);
  const relaxedCut = /relaxed|oversize|boxy/i.test(product.fit || '');

  if (product.category === 'top' || product.category === 'outerwear') {
    if (row.chest) {
      const ease = row.chest - body.chestCm;
      const looseAt = relaxedCut || product.category === 'outerwear' ? 24 : 16;
      const status: FitStatus = ease < 2 ? 'tight' : ease < 6 ? 'snug' : ease <= looseAt ? 'good' : 'loose';
      areas.push({ key: 'chest', label: 'Ngực', status, text: `Áo ${row.chest}cm, ngực bạn khoảng ${r1(body.chestCm)}cm (dư ${r1(ease)}cm)` });
    }
    if (row.shoulder) {
      const diff = row.shoulder - body.shoulderCm;
      const status: FitStatus = diff < -1.5 ? 'tight' : diff > (relaxedCut ? 8 : 4) ? 'loose' : 'good';
      areas.push({ key: 'shoulder', label: 'Vai', status, text: `Vai áo ${row.shoulder}cm, vai bạn khoảng ${r1(body.shoulderCm)}cm` });
    }
    if (row.length) {
      const ideal = body.heightCm * (kind === 'blouse' ? 0.36 : 0.41);
      const diff = row.length - ideal;
      const status: FitStatus = diff < -5 ? 'short' : diff > 6 ? 'long' : 'good';
      areas.push({ key: 'length', label: 'Dài áo', status, text: `Dài ${row.length}cm, độ dài đẹp với bạn khoảng ${Math.round(ideal)}cm` });
    }
  } else if (product.category === 'bottom') {
    if (row.waist) {
      const diff = row.waist - body.waistCm;
      const status: FitStatus = diff < -1.5 ? 'tight' : diff < 1 ? 'snug' : diff <= 7 ? 'good' : 'loose';
      areas.push({ key: 'waist', label: 'Eo', status, text: `Lưng quần ${row.waist}cm, eo bạn khoảng ${r1(body.waistCm)}cm` });
    }
    if (row.hip) {
      const diff = row.hip - body.hipCm;
      const status: FitStatus = diff < 1 ? 'tight' : diff < 4 ? 'snug' : diff <= 14 ? 'good' : 'loose';
      areas.push({ key: 'hip', label: 'Mông', status, text: `Vòng mông ${row.hip}cm, của bạn khoảng ${r1(body.hipCm)}cm` });
    }
    if (row.length) {
      const ideal = kind === 'shorts' ? body.heightCm * 0.27 : body.heightCm * 0.575;
      const diff = row.length - ideal;
      const status: FitStatus = diff < -5 ? 'short' : diff > 5 ? 'long' : 'good';
      areas.push({ key: 'length', label: 'Dài quần', status, text: `Dài ${row.length}cm, vừa đẹp với bạn khoảng ${Math.round(ideal)}cm` });
    }
  } else if (product.category === 'footwear' && row.footCm) {
    const diff = row.footCm - body.footCm;
    const status: FitStatus = diff < -0.3 ? 'tight' : diff > 0.9 ? 'loose' : 'good';
    areas.push({ key: 'foot', label: 'Bàn chân', status, text: `Lòng giày ${row.footCm}cm, chân bạn ước khoảng ${r1(body.footCm)}cm` });
  }
  return areas;
}

export function fitTone(status: FitStatus) {
  switch (status) {
    case 'tight':
      return 'bg-[#FDECEC] text-[#B42318] border-[#F7C5C5]';
    case 'snug':
      return 'bg-[#FFF4E5] text-[#B45309] border-[#FBD9A7]';
    case 'loose':
      return 'bg-[#EAF0FF] text-[#2F45C5] border-[#C5D5FF]';
    case 'short':
    case 'long':
      return 'bg-[#F4F4F2] text-[#5C6274] border-[#E2E4EC]';
    default:
      return 'bg-[#E9F7EF] text-[#1E7B48] border-[#BFE6CF]';
  }
}
