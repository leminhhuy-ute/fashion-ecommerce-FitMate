import { api } from './api';
import { getStorefrontAttribution } from './attribution';
import type { AffiliateSettings, AffiliateStatus, Product } from '../types';

const clickKey = 'fitmate_affiliate_click';

/** A visit that arrives through a partner link. The last partner link wins, and the server decides if it is valid. */
export async function captureAffiliateClick(pathname: string, search: string) {
  const params = new URLSearchParams(search);
  const code = params.get('aff');
  if (!code) return;
  try {
    const productId = pathname.match(/^\/product\/([^/]+)/)?.[1];
    const { clickId, days } = await api.recordAffiliateClick({ code, productId, subId: params.get('sub') || undefined, ...getStorefrontAttribution() });
    if (clickId && days) localStorage.setItem(clickKey, JSON.stringify({ clickId, until: Date.now() + days * 86_400_000 }));
  } catch {}
}

export function getAffiliateClickId(): string | undefined {
  try {
    const click = JSON.parse(localStorage.getItem(clickKey) || 'null');
    return click && click.until > Date.now() ? click.clickId : undefined;
  } catch {
    return undefined;
  }
}

export function affiliateLink(path: string, code: string, subId = '') {
  const url = new URL(path, window.location.origin);
  url.searchParams.set('aff', code);
  if (subId) url.searchParams.set('sub', subId);
  else url.searchParams.delete('sub');
  return url.href;
}

export const CATEGORY_NAMES: Record<Product['category'], string> = {
  top: 'Áo', outerwear: 'Áo khoác', bottom: 'Quần', footwear: 'Giày', accessory: 'Phụ kiện',
};

/** Percentages in Vietnamese notation, for example 3,5%. */
export const formatPct = (value: number) => `${value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;

export const productRate = (settings: AffiliateSettings, product: Product) =>
  (settings.rates[product.category] || 0) + (settings.xtra[product.id] || 0);

export function estimateCommission(settings: AffiliateSettings, product: Product) {
  const earned = product.price * productRate(settings, product) / 100;
  return settings.maxPerOrder > 0 ? Math.min(earned, settings.maxPerOrder) : earned;
}

export const COMMISSION_STATUS: Record<AffiliateStatus, { label: string; tone: 'neutral' | 'blue' | 'amber' | 'green' | 'red' }> = {
  pending: { label: 'Đang chờ xử lý', tone: 'amber' },
  available: { label: 'Hoàn thành', tone: 'green' },
  requested: { label: 'Đang rút tiền', tone: 'blue' },
  paid: { label: 'Đã nhận', tone: 'neutral' },
  clawback: { label: 'Thu hồi kỳ sau', tone: 'red' },
  void: { label: 'Đã hủy', tone: 'neutral' },
};

export const PAYOUT_STATUS = {
  requested: { label: 'Chờ chuyển tiền', tone: 'amber' },
  paid: { label: 'Đã chuyển', tone: 'green' },
  rejected: { label: 'Bị từ chối', tone: 'red' },
} as const;
