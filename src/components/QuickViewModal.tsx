import { SizeMeasurements } from './product/SizeMeasurements';
import { initialSize } from '../lib/variants';
import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  X,
  Star,
  ShoppingBag,
  Wand2,
  ArrowRight,
  Check,
  CheckCircle2,
  Plus,
  Minus,
  Ruler,
  Rotate3d,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVnd } from '../lib/api';
import { useDismiss } from '../lib/useDismiss';
import type { ColorOption } from '../types';
import { FitFinderModal } from './FitFinderModal';
import { getProductModel } from '../lib/product3d/modelIndex';

export function QuickViewModal() {
  const navigate = useNavigate();
  const {
    quickViewProduct,
    closeQuickView,
    openView3D,
    products,
    addToCart,
    loadOutfitIntoFitting,
    profile,
    lang,
  } = useApp();
  const vi = lang === 'vi';

  const [colorIdx, setColorIdx] = useState(0);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [fitFinderOpen, setFitFinderOpen] = useState(false);

  const baseProduct = quickViewProduct;

  const colorOpts: ColorOption[] = useMemo(() => {
    if (!baseProduct) return [];
    if (baseProduct.colorOptions && baseProduct.colorOptions.length > 0) return baseProduct.colorOptions;
    return [
      {
        slug: 'mac-dinh',
        colorKey: baseProduct.color,
        label: baseProduct.colorLabel,
        hex: baseProduct.colorHex,
        image: baseProduct.image,
        images: baseProduct.images?.length ? baseProduct.images : [baseProduct.image],
        variants: baseProduct.variants,
      },
    ];
  }, [baseProduct]);

  useEffect(() => {
    if (!baseProduct) return;
    const defIdx = Math.max(
      0,
      colorOpts.findIndex((o) => !o.linkedProductId || o.linkedProductId === baseProduct.id)
    );
    setColorIdx(defIdx);
    setPhotoIdx(0);
    setQty(1);
    const opt = colorOpts[defIdx] || colorOpts[0];
    const pool = opt?.variants?.length ? opt.variants : baseProduct.variants;
    setSelectedSize(initialSize(pool));
  }, [baseProduct, colorOpts]);

  useDismiss(Boolean(baseProduct), () => { if (!fitFinderOpen) closeQuickView(); });

  if (!baseProduct) return null;

  const activeOpt = colorOpts[colorIdx] || colorOpts[0];
  const targetProduct =
    activeOpt.linkedProductId && activeOpt.linkedProductId !== baseProduct.id
      ? products.find((p) => p.id === activeOpt.linkedProductId) || baseProduct
      : baseProduct;

  const activePhotos = activeOpt.images?.length
    ? activeOpt.images
    : targetProduct.images?.length
    ? targetProduct.images
    : [targetProduct.image];
  const activeVariants = activeOpt.variants?.length ? activeOpt.variants : targetProduct.variants;
  const activeVariant = activeVariants.find((v) => v.size === selectedSize);
  const outOfStock = activeVariants.every((v) => v.stock <= 0);
  const discountPct =
    targetProduct.originalPrice > targetProduct.price
      ? Math.round(((targetProduct.originalPrice - targetProduct.price) / targetProduct.originalPrice) * 100)
      : 0;

  const highlights =
    targetProduct.highlights && targetProduct.highlights.length > 0
      ? targetProduct.highlights.slice(0, 3)
      : [
          `Chất liệu ${targetProduct.material} thoáng mát, giữ phom bền đẹp.`,
          `Thiết kế ${targetProduct.fitLabel.toLowerCase()} dễ kết hợp đi học, công sở & dạo phố.`,
        ];

  const handleSelectColor = (idx: number) => {
    setColorIdx(idx);
    setPhotoIdx(0);
    const nextOpt = colorOpts[idx];
    const nextPool = nextOpt?.variants?.length ? nextOpt.variants : targetProduct.variants;
    setQty(1);
    if (!nextPool.some((variant) => variant.size === selectedSize && variant.stock > 0)) {
      setSelectedSize(initialSize(nextPool));
    }
  };

  return (
    <>
      <div role="dialog" aria-modal="true" aria-label={vi ? 'Xem nhanh sản phẩm' : 'Quick view'} className="fixed inset-0 z-[60] flex items-center justify-center p-4">
        <div
          className="absolute inset-0 bg-[#141722]/55 backdrop-blur-xs"
          onClick={closeQuickView}
        />

        <div className="relative z-10 max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-7 shadow-2xl">
          <button
            type="button"
            onClick={closeQuickView}
            aria-label="Đóng xem nhanh"
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Left Gallery */}
            <div className="md:col-span-5 space-y-2.5">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#F4F5F7]">
                <img
                  src={activePhotos[photoIdx] || activeOpt.image || targetProduct.image}
                  alt={targetProduct.name}
                  className="h-full w-full object-cover object-top"
                />
                {discountPct >= 5 && (
                  <span className="price-num absolute left-3 top-3 rounded-full bg-[#E53935] px-2.5 py-0.5 text-[11.5px] font-extrabold text-white">
                    -{discountPct}%
                  </span>
                )}
                {getProductModel(targetProduct.id) && (
                  <button
                    type="button"
                    onClick={() => openView3D(targetProduct)}
                    className="absolute bottom-3 left-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-white/95 px-4 text-[12.5px] font-bold text-[#141722] shadow-md transition hover:bg-[#141722] hover:text-white cursor-pointer"
                  >
                    <Rotate3d className="h-4 w-4" />
                    {vi ? 'Xem 3D' : 'View in 3D'}
                  </button>
                )}
              </div>

              {activePhotos.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {activePhotos.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setPhotoIdx(idx)}
                      className={`h-16 w-13 shrink-0 overflow-hidden rounded-lg border-2 transition cursor-pointer ${
                        idx === photoIdx ? 'border-[#141722]' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={src} alt={`Góc ${idx + 1}`} className="h-full w-full object-cover object-top" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Product Details */}
            <div className="md:col-span-7 flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 pr-12 text-[12px] font-bold uppercase tracking-wider text-[#596070]">
                    <span>{targetProduct.brand || 'FitMate'}</span>
                    <span>·</span>
                    <span>MÃ {targetProduct.sku}</span>
                    {targetProduct.rating > 0 && (
                      <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-[#F8F9FB] px-2.5 py-0.5 text-[11.5px] font-bold text-[#141722] normal-case">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {targetProduct.rating.toFixed(1)} ({targetProduct.reviewCount || 15})
                      </span>
                    )}
                  </div>

                  <h2 className="mt-1 font-heading text-[22px] font-extrabold leading-snug text-[#141722]">
                    {targetProduct.name}
                  </h2>

                  <div className="mt-2 flex items-baseline gap-2.5">
                    <span className="price-num font-heading text-[24px] font-extrabold text-[#141722]">
                      {formatVnd(targetProduct.price)}
                    </span>
                    {discountPct > 0 && (
                      <span className="price-num text-[14.5px] text-[#8A92A6] line-through">
                        {formatVnd(targetProduct.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Color Selector */}
                <div>
                  <span className="text-[13px] font-bold text-[#141722]">
                    {vi ? 'Màu sắc:' : 'Color:'}{' '}
                    <span className="font-semibold text-[#2F45C5]">{activeOpt.label}</span>
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {colorOpts.map((opt, idx) => {
                      const active = idx === colorIdx;
                      return (
                        <button
                          key={opt.slug}
                          type="button"
                          onClick={() => handleSelectColor(idx)}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition cursor-pointer ${
                            active
                              ? 'border-2 border-[#141722] bg-[#F8F9FB] text-[#141722]'
                              : 'border-[#D1D5DB] bg-white text-[#596070] hover:border-[#141722]'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/20"
                            style={{ backgroundColor: opt.hex }}
                          />
                          <span>{opt.label}</span>
                          {active && <Check className="h-3.5 w-3.5 text-[#141722]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Size Selector + Uniqlo Fit Finder Trigger */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#141722]">
                      {vi ? 'Kích cỡ:' : 'Size:'}{' '}
                      {selectedSize && <span className="text-[#2F45C5]">Size {selectedSize}</span>}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFitFinderOpen(true)}
                      className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
                    >
                      <Ruler className="h-3.5 w-3.5" />
                      <span>{vi ? 'Gợi ý size' : 'Find my size'}</span>
                    </button>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {activeVariants.map((v) => {
                      const disabled = v.stock <= 0;
                      const active = selectedSize === v.size;
                      return (
                        <button
                          key={v.size}
                          type="button"
                          disabled={disabled}
                          onClick={() => setSelectedSize(v.size)}
                          className={`min-h-[40px] min-w-[52px] rounded-xl border px-3.5 text-[13px] font-bold transition ${
                            disabled
                              ? 'border-[#E5E7EB] bg-[#F4F5F7] text-[#B0B6C6] line-through cursor-not-allowed'
                              : active
                              ? 'border-2 border-[#141722] bg-[#141722] text-white cursor-pointer'
                              : 'border-[#D1D5DB] bg-white text-[#141722] hover:border-[#141722] cursor-pointer'
                          }`}
                        >
                          {v.size}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2"><SizeMeasurements product={targetProduct} vi={vi} /></div>
                  {activeVariant && activeVariant.stock > 0 && (
                    <p className="mt-1.5 text-[12px] font-medium text-emerald-700">
                      ✓ Sẵn hàng ({activeVariant.stock} sản phẩm)
                    </p>
                  )}
                </div>

                {/* Highlights */}
                <ul className="space-y-1.5 border-t border-[#E5E7EB] pt-3 text-[13px] text-[#596070]">
                  {highlights.map((hl, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2F45C5]" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Actions */}
              <div className="space-y-2.5 border-t border-[#E5E7EB] pt-4">
                <div className="flex items-stretch gap-2.5">
                  {!outOfStock && (
                    <div className="flex h-11 items-center rounded-full border border-[#D1D5DB] bg-[#F8F9FB] px-1">
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.max(1, q - 1))}
                        className="flex h-9 w-8 items-center justify-center text-[#141722] cursor-pointer"
                        aria-label="Giảm"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="price-num min-w-6 text-center text-[14px] font-bold text-[#141722]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => Math.min(activeVariant?.stock || 10, q + 1))}
                        className="flex h-9 w-8 items-center justify-center text-[#141722] cursor-pointer"
                        aria-label="Tăng"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={outOfStock || !activeVariant || activeVariant.stock <= 0}
                    onClick={() => {
                      addToCart(targetProduct, selectedSize, qty, 'quick-view', activeOpt);
                      closeQuickView();
                    }}
                    className="btn-primary flex h-11 flex-1 items-center justify-center gap-2 text-[14px] cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>
                      {outOfStock
                        ? vi
                          ? 'Tạm hết hàng'
                          : 'Sold Out'
                        : vi
                        ? `Thêm vào giỏ · ${formatVnd(targetProduct.price * qty)}`
                        : `Add to Bag · ${formatVnd(targetProduct.price * qty)}`}
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      loadOutfitIntoFitting([
                        {
                          ...targetProduct,
                          image: activeOpt.image || targetProduct.image,
                          color: activeOpt.colorKey || targetProduct.color,
                          colorLabel: activeOpt.label || targetProduct.colorLabel,
                          colorHex: activeOpt.hex || targetProduct.colorHex,
                        },
                      ]);
                      closeQuickView();
                      navigate('/fitting-room?mode=ai-photo');
                    }}
                    className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#141722] hover:text-[#2F45C5] cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4 text-[#2F45C5]" />
                    <span>{vi ? 'Ướm thử trực tuyến' : 'Virtual Try-On'}</span>
                  </button>

                  <Link
                    to={`/product/${targetProduct.id}?color=${encodeURIComponent(activeOpt.slug)}`}
                    onClick={closeQuickView}
                    className="inline-flex items-center gap-1 text-[13px] font-bold text-[#2F45C5] hover:underline"
                  >
                    <span>{vi ? 'Xem trang chi tiết đầy đủ' : 'View full product details'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <FitFinderModal
        open={fitFinderOpen}
        onClose={() => setFitFinderOpen(false)}
        product={targetProduct}
        variants={activeVariants}
        initialHeight={profile?.measurements?.heightCm || 172}
        initialWeight={profile?.measurements?.weightKg || 64}
        initialFit={profile?.measurements?.fitPreference || 'regular'}
        onApplySize={(sz) => setSelectedSize(sz)}
      />
    </>
  );
}
