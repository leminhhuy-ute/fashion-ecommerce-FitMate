import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Box, Check, Layers, PersonStanding, Sparkles, X, ShoppingBag, Flame } from 'lucide-react';
import type { ColorOption, Product } from '../../types';
import { api, formatVnd } from '../../lib/api';
import { estimateBody } from '../../lib/fit3d/body';
import { buildMannequinScene, buildProductDisplay } from '../../lib/fit3d/compose';
import { FIT_STATUS_LABEL, fitReport, fitTone, recommendSizeLocal } from '../../lib/fit3d/fit';
import { Fit3DCanvas } from './Fit3DCanvas';
import { BodyControls, type BodyState } from './BodyControls';

export type Product3DTab = 'spin' | 'mannequin';

interface Props {
  product: Product;
  activeColor: ColorOption | null;
  selectedSize: string;
  initialTab?: Product3DTab;
  initialBody: BodyState;
  vi?: boolean;
  onClose: () => void;
  onSelectColor: (opt: ColorOption) => void;
  onSelectSize: (size: string) => void;
  onAddToCart: (size: string) => void;
}

interface Advice {
  recommendedSize: string;
  reason?: string;
  inStock?: boolean;
  stockCount?: number;
}

export default function Product3DModal({
  product,
  activeColor,
  selectedSize,
  initialTab = 'spin',
  initialBody,
  vi = true,
  onClose,
  onSelectColor,
  onSelectSize,
  onAddToCart,
}: Props) {
  const [tab, setTab] = useState<Product3DTab>(initialTab);
  const colorOptions = product.colorOptions?.length
    ? product.colorOptions
    : [{ slug: '', colorKey: product.color, label: product.colorLabel, hex: product.colorHex, image: product.image, images: [], variants: product.variants } as ColorOption];
  const [colorSlug, setColorSlug] = useState<string>(activeColor?.slug ?? colorOptions[0].slug);
  const viewColor = colorOptions.find((o) => o.slug === colorSlug) || colorOptions[0];
  const isOtherProductColor = Boolean(viewColor.linkedProductId && viewColor.linkedProductId !== product.id);
  const variants = !isOtherProductColor && viewColor.variants?.length ? viewColor.variants : product.variants;

  const [body, setBody] = useState<BodyState>(initialBody);
  const [heat, setHeat] = useState(false);
  const [trySize, setTrySize] = useState<string | null>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [adviceBusy, setAdviceBusy] = useState(false);

  const metrics = useMemo(() => estimateBody(body), [body]);
  const localSize = useMemo(
    () => recommendSizeLocal(product, body.heightCm, body.weightKg, body.fitPreference),
    [product, body.heightCm, body.weightKg, body.fitPreference]
  );
  const recommended = advice?.recommendedSize || localSize;
  const shownSize = trySize || recommended || selectedSize || undefined;

  // Server-side AI size advisor (same endpoint the product page uses), debounced while sliders move.
  useEffect(() => {
    if (tab !== 'mannequin') return;
    let active = true;
    setAdviceBusy(true);
    const timer = window.setTimeout(() => {
      api
        .adviseSize(product.id, { heightCm: body.heightCm, weightKg: body.weightKg, fitPreference: body.fitPreference })
        .then((res: Advice) => active && setAdvice(res))
        .catch(() => active && setAdvice(null))
        .finally(() => active && setAdviceBusy(false));
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [tab, product.id, body.heightCm, body.weightKg, body.fitPreference]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const displayGender = product.gender === 'nu' ? 'nu' : 'nam';
  const spinScene = useMemo(
    () => (tab === 'spin' ? buildProductDisplay({ product, colorHex: viewColor.hex, size: selectedSize || undefined }, displayGender) : null),
    [tab, product, viewColor.hex, selectedSize, displayGender]
  );
  const mannequinScene = useMemo(
    () => (tab === 'mannequin' ? buildMannequinScene(metrics, [{ product, colorHex: viewColor.hex, size: shownSize }], { heat }) : null),
    [tab, metrics, product, viewColor.hex, shownSize, heat]
  );
  const areas = useMemo(() => fitReport(product, shownSize, metrics), [product, shownSize, metrics]);

  const pickColor = (opt: ColorOption) => {
    setColorSlug(opt.slug);
    if (!opt.linkedProductId || opt.linkedProductId === product.id) onSelectColor(opt);
  };

  const stockOf = (size: string) => variants.find((v) => v.size === size)?.stock ?? 0;
  const sizes = (product.sizeChart?.length ? product.sizeChart.map((r) => r.size) : variants.map((v) => v.size)).filter(
    (s, i, arr) => arr.indexOf(s) === i
  );
  const canBuy = Boolean(shownSize && stockOf(shownSize) > 0 && !isOtherProductColor);
  const wardrobeLink = `/wardrobe-3d?items=${encodeURIComponent(`${product.id}:${viewColor.slug}`)}`;

  const tabBtn = (key: Product3DTab, icon: React.ReactNode, label: string) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
        tab === key ? 'bg-[#141722] text-white' : 'bg-[#F4F4F2] text-[#5C6274] hover:text-[#141722]'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-[#0B0D14]/60 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={vi ? 'Xem sản phẩm 3D' : '3D product viewer'}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[94vh] w-full max-w-[1200px] flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:h-[88vh] sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E6E8EF] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 overflow-x-auto">
            {tabBtn('spin', <Box className="h-4 w-4" />, vi ? 'Xoay 360°' : '360° view')}
            {tabBtn('mannequin', <PersonStanding className="h-4 w-4" />, vi ? 'Ma-nơ-canh' : 'Mannequin')}
          </div>
          <button type="button" onClick={onClose} aria-label={vi ? 'Đóng' : 'Close'} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[#F4F4F2] cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_380px] lg:overflow-hidden">
          {tab === 'spin' ? (
            <Fit3DCanvas key="spin" scene={spinScene} vi={vi} className="h-[52vh] lg:h-full" />
          ) : (
            <Fit3DCanvas key="mannequin" scene={mannequinScene} vi={vi} autoRotateInitially={false} className="h-[56vh] lg:h-full" detailLabel={vi ? 'Xem cận vùng ngực' : 'Close-up'}>
              {heat && (
                <div className="pointer-events-none absolute left-3 top-14 rounded-xl bg-white/95 p-2.5 text-[11px] font-semibold text-[#141722] shadow-sm ring-1 ring-[#E6E8EF]">
                  <p className="mb-1.5">{vi ? 'Bản đồ độ ôm' : 'Fit map'}</p>
                  <div className="h-2 w-40 rounded-full bg-[linear-gradient(90deg,#D92D3A,#F07A2B,#F3C344,#34A853,#2E9BB8,#3B5BDB)]" />
                  <div className="mt-1 flex justify-between text-[10px] text-[#5C6274]">
                    <span>{vi ? 'Chật' : 'Tight'}</span>
                    <span>{vi ? 'Vừa' : 'Good'}</span>
                    <span>{vi ? 'Rộng' : 'Loose'}</span>
                  </div>
                </div>
              )}
            </Fit3DCanvas>
          )}

          <aside className="space-y-5 border-t border-[#E6E8EF] p-4 sm:p-5 lg:overflow-y-auto lg:border-l lg:border-t-0">
            <div className="flex gap-3">
              <img src={viewColor.image || product.image} alt="" className="h-20 w-16 shrink-0 rounded-lg bg-[#F4F2EE] object-cover" />
              <div className="min-w-0">
                <p className="line-clamp-2 font-heading text-[15px] font-bold leading-snug text-[#141722]">{product.name}</p>
                <p className="mt-1 text-[15px] font-extrabold text-[#141722]">{formatVnd(product.price)}</p>
                <p className="mt-0.5 text-[11.5px] text-[#5C6274]">{product.material}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-[12.5px] font-semibold text-[#141722]">
                {vi ? 'Màu' : 'Colour'}: <span className="font-bold">{viewColor.label}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {colorOptions.map((opt) => {
                  const active = opt.slug === viewColor.slug;
                  return (
                    <button
                      key={opt.slug || opt.label}
                      type="button"
                      onClick={() => pickColor(opt)}
                      title={opt.label}
                      aria-label={opt.label}
                      aria-pressed={active}
                      className={`relative h-9 w-9 rounded-full border-2 transition cursor-pointer ${active ? 'border-[#2F45C5] ring-2 ring-[#C5D5FF]' : 'border-[#E2E4EC] hover:border-[#9AA3C7]'}`}
                      style={{ backgroundColor: opt.hex }}
                    >
                      {active && <Check className="absolute inset-0 m-auto h-4 w-4 text-white mix-blend-difference" />}
                    </button>
                  );
                })}
              </div>
              {isOtherProductColor && (
                <Link to={`/product/${viewColor.linkedProductId}?color=${encodeURIComponent(viewColor.slug)}`} onClick={onClose} className="mt-2 inline-block text-[12px] font-bold text-[#2F45C5] underline underline-offset-2">
                  {vi ? 'Màu này là một mẫu riêng, mở trang sản phẩm đó →' : 'This colour is a separate item, open it →'}
                </Link>
              )}
            </div>

            {tab === 'spin' ? (
              <>
                <ul className="space-y-2 text-[12.5px] leading-relaxed text-[#5C6274]">
                  <li>{vi ? '• Kéo chuột hoặc vuốt để xoay quanh sản phẩm.' : '• Drag or swipe to orbit.'}</li>
                  <li>{vi ? '• Cuộn chuột, chụm 2 ngón hoặc bấm + để phóng to xem đường may.' : '• Scroll, pinch or press + to zoom into the seams.'}</li>
                  <li>{vi ? '• Bấm một màu để đổi màu ngay trên mô hình.' : '• Pick a colour to recolour the model instantly.'}</li>
                </ul>
                <p className="rounded-xl bg-[#F7F7F6] p-3 text-[11.5px] leading-relaxed text-[#5C6274]">
                  {vi
                    ? 'Mô hình 3D được dựng theo kiểu dáng, màu và bảng size của sản phẩm để bạn hình dung phom. Chi tiết in, thêu hay logo xem ở ảnh thật.'
                    : 'The 3D model follows the cut, colour and size chart. Prints and logos are shown in the photos.'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setTab('mannequin')} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#141722] px-3 py-2.5 text-[12.5px] font-bold text-[#141722] hover:bg-[#F4F4F2] cursor-pointer">
                    <PersonStanding className="h-4 w-4" />
                    {vi ? 'Mặc thử theo số đo' : 'Try on my size'}
                  </button>
                  <Link to={wardrobeLink} onClick={onClose} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E4EC] px-3 py-2.5 text-[12.5px] font-bold text-[#141722] hover:bg-[#F4F4F2]">
                    <Layers className="h-4 w-4" />
                    {vi ? 'Phối cả bộ 3D' : 'Style in 3D'}
                  </Link>
                </div>
              </>
            ) : (
              <>
                <BodyControls value={body} onChange={(b) => { setBody(b); setTrySize(null); }} vi={vi} />

                <div className="rounded-xl border border-[#C5D5FF] bg-[#F2F5FD] p-3.5">
                  <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wide text-[#2F45C5]">
                    <Sparkles className="h-3.5 w-3.5" />
                    {vi ? 'AI FitMate gợi ý' : 'FitMate AI suggests'}
                  </p>
                  <p className="mt-1 font-heading text-[22px] font-extrabold text-[#141722]">
                    {recommended ? `Size ${recommended}` : '—'}
                    {adviceBusy && <span className="ml-2 align-middle text-[11px] font-semibold text-[#5C6274]">{vi ? 'đang tính...' : 'thinking...'}</span>}
                  </p>
                  {advice?.reason && <p className="mt-1 text-[12px] leading-relaxed text-[#3C4256]">{advice.reason}</p>}
                </div>

                <div>
                  <p className="mb-2 text-[12.5px] font-semibold text-[#141722]">{vi ? 'Thử các size trên ma-nơ-canh' : 'Try sizes on the mannequin'}</p>
                  <div className="flex flex-wrap gap-2">
                    {sizes.map((s) => {
                      const active = s === shownSize;
                      const out = stockOf(s) <= 0;
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setTrySize(s)}
                          className={`relative min-w-[46px] rounded-lg border px-3 py-1.5 text-[13px] font-bold transition cursor-pointer ${
                            active ? 'border-[#141722] bg-[#141722] text-white' : 'border-[#E2E4EC] text-[#141722] hover:border-[#141722]'
                          } ${out ? 'opacity-50 line-through' : ''}`}
                        >
                          {s}
                          {s === recommended && <span className="absolute -right-1.5 -top-1.5 h-3 w-3 rounded-full bg-[#2F45C5] ring-2 ring-white" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {areas.length > 0 && (
                  <div className="space-y-2">
                    {areas.map((a) => (
                      <div key={a.key} className="flex items-start justify-between gap-3 text-[12px]">
                        <div>
                          <p className="font-bold text-[#141722]">{a.label}</p>
                          <p className="text-[#5C6274]">{a.text}</p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold ${fitTone(a.status)}`}>{FIT_STATUS_LABEL[a.status]}</span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setHeat((h) => !h)}
                  aria-pressed={heat}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[12.5px] font-bold transition cursor-pointer ${
                    heat ? 'border-[#F07A2B] bg-[#FFF4E5] text-[#B45309]' : 'border-[#E2E4EC] text-[#141722] hover:bg-[#F4F4F2]'
                  }`}
                >
                  <Flame className="h-4 w-4" />
                  {heat ? (vi ? 'Tắt bản đồ độ ôm' : 'Hide fit map') : vi ? 'Xem bản đồ độ ôm (chỗ chật, chỗ rộng)' : 'Show fit map'}
                </button>

                <div className="sticky bottom-0 -mx-4 space-y-2 border-t border-[#E6E8EF] bg-white px-4 pb-1 pt-3 sm:-mx-5 sm:px-5">
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => shownSize && onAddToCart(shownSize)}
                    className="btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-3 text-[14px] disabled:opacity-50"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {shownSize && stockOf(shownSize) <= 0
                      ? vi
                        ? `Size ${shownSize} đang hết hàng`
                        : `Size ${shownSize} sold out`
                      : vi
                      ? `Thêm vào giỏ · Size ${shownSize ?? ''}`
                      : `Add to cart · Size ${shownSize ?? ''}`}
                  </button>
                  {shownSize && shownSize !== selectedSize && !isOtherProductColor && (
                    <button type="button" onClick={() => onSelectSize(shownSize)} className="w-full text-center text-[12px] font-bold text-[#2F45C5] underline underline-offset-2 cursor-pointer">
                      {vi ? `Chỉ chọn size ${shownSize} cho trang sản phẩm` : `Just select size ${shownSize}`}
                    </button>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
