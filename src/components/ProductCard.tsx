import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, Play, Star, Sparkles, Eye, Scale, Rotate3d } from 'lucide-react';
import type { Product, ColorOption } from '../types';
import { formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';
import { productCutout } from './home/homeArt';
import { getProductModel } from '../lib/product3d/modelIndex';

/**
 * Flagship Retail Product Card (Coolmate / Routine / Uniqlo inspired)
 * - Clean borderless 4:5 editorial product frame with smooth hover zoom
 * - Coolmate-signature rating pill bottom-left + instant Quick-Size Add tray on desktop hover
 * - Interactive multi-color swatches + Quick-View modal launcher + crisp sale percentage badge
 */
export function ProductCard({ product }: { product: Product }) {
  const navigate = useNavigate();
  const { products, user, addToCart, openQuickView, openView3D, loadOutfitIntoFitting, wishlistIds, toggleWishlist, compareIds, toggleCompare, lang } = useApp();
  const vi = lang === 'vi';

  const colorOpts: ColorOption[] =
    product.colorOptions && product.colorOptions.length > 0
      ? product.colorOptions
      : [
          {
            slug: 'mac-dinh',
            colorKey: product.color,
            label: product.colorLabel,
            hex: product.colorHex,
            image: product.image,
            images: product.images?.length ? product.images : [product.image],
            variants: product.variants,
          },
        ];

  const defaultIdx = Math.max(
    0,
    colorOpts.findIndex((o) => o.linkedProductId === product.id)
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(defaultIdx);

  const activeOpt = colorOpts[selectedIdx] || colorOpts[0];
  const targetProduct =
    activeOpt.linkedProductId && activeOpt.linkedProductId !== product.id
      ? products.find((p) => p.id === activeOpt.linkedProductId) || product
      : product;

  const activeVariants = activeOpt.variants?.length ? activeOpt.variants : targetProduct.variants || [];
  const activeTotalStock = activeVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
  const outOfStock = activeTotalStock <= 0;
  const wished = wishlistIds.includes(targetProduct.id);

  const discountPct =
    targetProduct.originalPrice > targetProduct.price
      ? Math.round(((targetProduct.originalPrice - targetProduct.price) / targetProduct.originalPrice) * 100)
      : 0;

  const productLink =
    colorOpts.length > 1
      ? `/product/${targetProduct.id}?color=${encodeURIComponent(activeOpt.slug)}`
      : `/product/${targetProduct.id}`;

  // Second angle hover image (if available for the active color)
  const secondaryHoverImg =
    activeOpt.images && activeOpt.images.length > 1 ? activeOpt.images[1] : null;

  // Every card shows the product alone on the same backdrop. A color without a cutout keeps its own photo.
  const mainImage = activeOpt.image || targetProduct.image;
  const plainImage = mainImage === targetProduct.image ? productCutout(targetProduct) : null;

  const handleQuickSizeAdd = (e: React.MouseEvent, size: string) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(targetProduct, size, 1, 'quick-card', activeOpt);
  };

  const handleTryOn = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    loadOutfitIntoFitting([
      {
        ...targetProduct,
        image: activeOpt.image || targetProduct.image,
        images: activeOpt.images?.length ? activeOpt.images : targetProduct.images,
        color: activeOpt.colorKey || targetProduct.color,
        colorLabel: activeOpt.label || targetProduct.colorLabel,
        colorHex: activeOpt.hex || targetProduct.colorHex,
      },
    ]);
    navigate('/fitting-room?mode=ai-photo');
  };

  const handleToggleWish = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(targetProduct.id);
  };

  return (
    <Link to={productLink} className={`group flex flex-col ${outOfStock ? 'opacity-65' : ''}`}>
      {/* Clean Borderless 4:5 Studio Image Container (Editorial Anti-Clutter) */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[#F1F2F4]">
        <img
          src={plainImage || mainImage}
          alt={`${targetProduct.name} - ${activeOpt.label}`}
          loading="lazy"
          className={`h-full w-full transition-all duration-500 ease-out group-hover:scale-[1.03] ${
            plainImage ? 'object-contain px-[9%] pb-[9%] pt-[19%]' : 'object-cover'
          } ${
            secondaryHoverImg ? 'group-hover:opacity-0' : ''
          }`}
        />
        {secondaryHoverImg && (
          <img
            src={secondaryHoverImg}
            alt={`${targetProduct.name} góc 2`}
            loading="lazy"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-all duration-500 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
          />
        )}

        {/* Top-Right: one quiet editorial tag, then the 3D button (visible at rest so touch screens get it too) */}
        <div className="absolute right-2.5 top-2.5 z-10 flex flex-col items-end gap-1.5">
          {outOfStock ? (
            <span className="inline-block rounded-md bg-[#141722]/90 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
              {vi ? 'Hết hàng' : 'Sold out'}
            </span>
          ) : discountPct >= 15 ? (
            <span className="inline-block rounded-md bg-[#141722] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white price-num">
              -{discountPct}%
            </span>
          ) : targetProduct.badge ? (
            <span
              className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                targetProduct.badge.toLowerCase().includes('mới')
                  ? 'bg-[#2F45C5] text-white'
                  : 'bg-white/92 text-[#141722] border border-black/8'
              }`}
            >
              {targetProduct.badge}
            </span>
          ) : null}
          {getProductModel(targetProduct.id) && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openView3D(targetProduct);
              }}
              title={vi ? 'Xem model 3D xoay 360°' : '360° 3D view'}
              aria-label={vi ? `Xem 3D ${targetProduct.name}` : `View ${targetProduct.name} in 3D`}
              className="inline-flex h-8 items-center gap-1 rounded-full border border-black/8 bg-white/92 px-2.5 text-[11px] font-bold text-[#141722] shadow-xs transition hover:bg-[#141722] hover:text-white cursor-pointer"
            >
              <Rotate3d className="h-3.5 w-3.5" />
              3D
            </button>
          )}
        </div>

        {/* Top-Left Subtle Hover Actions (clean resting frame — Wishlist visible only if active or on hover) */}
        <div className="absolute left-2.5 top-2.5 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleToggleWish}
            aria-label={wished ? `Bỏ thích ${targetProduct.name}` : `Yêu thích ${targetProduct.name}`}
            className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#141722] shadow-xs backdrop-blur-xs transition cursor-pointer ${
              wished ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${wished ? 'fill-[#E53935] text-[#E53935]' : 'text-[#141722]'}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              openQuickView(targetProduct);
            }}
            title={vi ? 'Xem nhanh sản phẩm' : 'Quick View'}
            aria-label={vi ? `Xem nhanh ${targetProduct.name}` : `Quick view ${targetProduct.name}`}
            className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#141722] opacity-0 shadow-xs backdrop-blur-xs transition group-hover:opacity-100 hover:bg-[#141722] hover:text-white cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleCompare(targetProduct.id);
            }}
            title={vi ? 'So sánh sản phẩm' : 'Compare'}
            aria-label={vi ? `So sánh ${targetProduct.name}` : `Compare ${targetProduct.name}`}
            className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-full shadow-xs backdrop-blur-xs transition cursor-pointer ${
              compareIds.includes(targetProduct.id)
                ? 'bg-[#141722] text-white opacity-100'
                : 'bg-white/90 text-[#141722] opacity-0 group-hover:opacity-100 hover:bg-[#141722] hover:text-white'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
          </button>

          {targetProduct.category !== 'footwear' && targetProduct.category !== 'accessory' && (
            <button
              type="button"
              onClick={handleTryOn}
              title={vi ? 'Ướm thử trực tuyến' : 'Virtual Try-On'}
              aria-label={vi ? 'Ướm thử trực tuyến' : 'Virtual Try-On'}
              className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#141722] opacity-0 shadow-xs backdrop-blur-xs transition group-hover:opacity-100 hover:bg-[#141722] hover:text-white cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Minimal Video Indicator (only on products with real video) */}
        {targetProduct.reviewVideo && (
          <span className="pointer-events-none absolute bottom-2.5 right-2.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-xs transition-opacity group-hover:opacity-0">
            <Play className="h-2.5 w-2.5 fill-white ml-0.5" />
          </span>
        )}

        {/* Solid Clean Quick-Size Add Bar on Desktop Hover */}
        {!outOfStock && activeVariants.length > 0 && (
          <div
            onClick={(e) => e.preventDefault()}
            className="absolute inset-x-2.5 bottom-2.5 z-20 hidden flex-col rounded-lg border border-black/10 bg-white p-2.5 shadow-md opacity-0 translate-y-2 transition-all duration-200 sm:flex group-hover:opacity-100 group-hover:translate-y-0"
          >
            <span className="mb-1.5 text-center text-[11px] font-bold text-[#141722]">
              {vi ? 'Thêm nhanh vào giỏ +' : 'Quick add +'}
            </span>
            <div className="flex flex-wrap justify-center gap-1.5">
              {activeVariants.map((v) => {
                const disabled = v.stock <= 0;
                return (
                  <button
                    key={v.size}
                    type="button"
                    disabled={disabled}
                    aria-label={(vi ? 'Thêm vào giỏ size ' : 'Add size ') + v.size}
                    onClick={(e) => handleQuickSizeAdd(e, v.size)}
                    className={`min-w-[34px] rounded border px-2 py-1 text-[11px] font-bold transition ${
                      disabled
                        ? 'border-[#E6E8EF] bg-[#F4F5F8] text-[#B0B6C6] line-through cursor-not-allowed'
                        : 'border-[#D5DAE5] bg-white text-[#141722] hover:border-[#141722] hover:bg-[#141722] hover:text-white cursor-pointer'
                    }`}
                  >
                    {v.size}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Ultra-Clean 3-Line Coolmate Metadata Block */}
      <div className="pt-3 space-y-1.5">
        {/* Line 1: Clean Swatches Left + Minimal Rating Right */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0" role="group" aria-label="Màu sắc">
            {colorOpts.slice(0, 5).map((opt, idx) => {
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={opt.slug}
                  type="button"
                  title={opt.label}
                  aria-label={`Màu ${opt.label}`}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSelectedIdx(idx);
                  }}
                  className={`h-3.5 w-3.5 shrink-0 rounded-full border transition cursor-pointer ${
                    isSelected
                      ? 'ring-1 ring-[#141722] ring-offset-1 border-black/25'
                      : 'border-black/20 opacity-85 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: opt.hex }}
                />
              );
            })}
            {colorOpts.length > 5 && (
              <span className="text-[11px] font-medium text-[#7A8194]">+{colorOpts.length - 5}</span>
            )}
            {colorOpts.length > 1 && (
              <span className="hidden sm:inline truncate text-[11.5px] font-medium text-[#6B7280] ml-0.5">
                {activeOpt.label}
              </span>
            )}
          </div>

          {targetProduct.rating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-semibold text-[#141722]">
              <Star className="h-3 w-3 fill-[#141722] text-[#141722]" />
              <span>{targetProduct.rating.toFixed(1)}</span>
            </span>
          )}
        </div>

        {/* Line 2: Clean Product Title */}
        <h3 className="text-[14px] font-medium leading-snug text-[#141722] group-hover:text-[#2F45C5] transition-colors line-clamp-1">
          {targetProduct.name}
        </h3>

        {/* Line 3: Bold Tabular Price + Quiet Discount & Fit Note */}
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className="price-num font-heading text-[14.5px] font-bold text-[#141722]">
              {formatVnd(targetProduct.price)}
            </span>
            {discountPct > 0 && (
              <>
                <span className="price-num text-[12px] text-[#6B7280] line-through">
                  {formatVnd(targetProduct.originalPrice)}
                </span>
                <span className="price-num text-[11.5px] font-bold text-[#2F45C5]">
                  -{discountPct}%
                </span>
              </>
            )}
          </div>
          {user && !outOfStock && targetProduct.personalFit && targetProduct.personalFit.score >= 92 && (
            <span
              title={targetProduct.personalFit.reason}
              className="text-[11px] font-semibold text-[#2F45C5]"
            >
              {targetProduct.personalFit.badge}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
