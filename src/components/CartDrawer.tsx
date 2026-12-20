import React, { useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  Truck,
  CheckCircle2,
  Sparkles,
  Tag,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVnd } from '../lib/api';

const FREESHIP_THRESHOLD = 399000;

export function CartDrawer() {
  const navigate = useNavigate();
  const {
    cart,
    products,
    cartOpen,
    setCartOpen,
    addToCart,
    updateCartQty,
    changeCartItemSize,
    removeFromCart,
    lang,
  } = useApp();
  const vi = lang === 'vi';

  const subtotal = cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const totalQty = cart.reduce((s, i) => s + i.quantity, 0);
  const comboUnlocked = cart.length >= 2 || totalQty >= 2;
  const comboDiscount = cart.length >= 2 ? Math.round(subtotal * 0.05) : 0;
  const freeShip = subtotal >= FREESHIP_THRESHOLD;
  const missingForFreeShip = Math.max(0, FREESHIP_THRESHOLD - subtotal);
  const freeShipPct = Math.min(100, Math.round((subtotal / FREESHIP_THRESHOLD) * 100));
  const shipping = cart.length === 0 ? 0 : freeShip ? 0 : 25000;
  const total = Math.max(0, subtotal - comboDiscount + shipping);

  // Smart cross-sell add-ons not yet in cart (preferring easy add-ons 99K–350K to unlock Freeship & Combo!)
  const upsellItems = useMemo(() => {
    const inCartIds = new Set(cart.map((c) => c.productId));
    return products
      .filter((p) => p.inStock && !inCartIds.has(p.id) && p.price <= 360000)
      .sort((a, b) => {
        const aAcc = a.category === 'accessory' ? 0 : 1;
        const bAcc = b.category === 'accessory' ? 0 : 1;
        return aAcc - bAcc || a.price - b.price;
      })
      .slice(0, 3);
  }, [products, cart]);

  if (!cartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#141722]/45 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-[440px] flex-col border-l border-[#E5E7EB] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#141722]" />
            <h2 className="font-heading text-[17.5px] font-extrabold text-[#141722]">
              {vi ? 'Giỏ hàng của bạn' : 'Shopping Bag'} ({totalQty})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#596070] hover:bg-[#F4F5F7] hover:text-[#141722] cursor-pointer"
            aria-label="Đóng giỏ hàng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Coolmate-style Dynamic Freeship & Combo Progress Bar */}
        <div className="border-b border-[#E5E7EB] bg-[#F8F9FB] px-5 py-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[12.5px]">
            {freeShip ? (
              <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {vi ? 'Đơn hàng đã được Miễn phí vận chuyển!' : 'Free nationwide shipping unlocked!'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#141722]">
                <Truck className="h-4 w-4 shrink-0 text-[#2F45C5]" />
                {vi ? (
                  <>
                    Mua thêm <strong className="price-num font-extrabold text-[#2F45C5]">{formatVnd(missingForFreeShip)}</strong> để được{' '}
                    <strong>Freeship 0đ</strong>
                  </>
                ) : (
                  <>
                    Add <strong className="price-num font-extrabold text-[#2F45C5]">{formatVnd(missingForFreeShip)}</strong> for{' '}
                    <strong>Free Shipping</strong>
                  </>
                )}
              </span>
            )}
            <span className="price-num text-[11.5px] font-bold text-[#596070]">{freeShipPct}%</span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E7EB]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                freeShip ? 'bg-emerald-600' : 'bg-[#141722]'
              }`}
              style={{ width: `${freeShipPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11.5px]">
            <span className={comboUnlocked ? 'font-bold text-emerald-700' : 'text-[#596070]'}>
              {cart.length >= 3 || totalQty >= 3
                ? vi
                  ? '✓ Đủ 3 món — Nhập OUTFITCOMBO tại thanh toán để giảm mạnh 12%!'
                  : '✓ 3+ items — Apply OUTFITCOMBO at checkout for 12% off!'
                : comboUnlocked
                ? vi
                  ? '✓ Đã mở khóa Combo -5% (Thêm 1 món để dùng OUTFITCOMBO -12%)'
                  : '✓ 5% Bundle active (Add 1 more for OUTFITCOMBO -12%)'
                : vi
                ? 'Thêm 1 sản phẩm khác để mở khóa ưu đãi Combo giảm đến 12%'
                : 'Add 1 more item to unlock up to 12% bundle savings'}
            </span>
          </div>
        </div>

        {/* Cart Items + Cross-sell */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-10">
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141722]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="font-heading text-[17px] font-bold text-[#141722]">
                {vi ? 'Giỏ hàng của bạn đang trống' : 'Your bag is empty'}
              </p>
              <p className="mt-1.5 max-w-xs text-[13.5px] text-[#596070]">
                {vi
                  ? 'Khám phá bộ sưu tập mới hoặc dùng công cụ Phối đồ để chọn nhanh trang phục phù hợp.'
                  : 'Explore new arrivals or let our Outfit Stylist help you find your next favorite piece.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="btn-primary mt-5 px-7 text-[13.5px] cursor-pointer"
              >
                {vi ? 'Mua sắm ngay' : 'Shop Now'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {cart.map((item) => {
                const colorToken = item.colorSlug || item.color;
                const fullProd = products.find((p) => p.id === item.productId);
                const matchedOpt = fullProd?.colorOptions?.find(
                  (o) =>
                    (!o.linkedProductId || o.linkedProductId === item.productId) &&
                    (o.slug === colorToken || o.label === colorToken)
                );
                const sizePool = matchedOpt?.variants?.length
                  ? matchedOpt.variants
                  : fullProd?.variants || [];

                return (
                  <div
                    key={`${item.productId}-${colorToken}-${item.size}`}
                    className="flex gap-3.5 rounded-xl border border-[#E5E7EB] bg-white p-3 transition hover:border-[#D1D5DB]"
                  >
                    <Link
                      to={`/product/${item.productId}${item.colorSlug ? `?color=${item.colorSlug}` : ''}`}
                      onClick={() => setCartOpen(false)}
                      className="shrink-0"
                    >
                      <img
                        src={item.image}
                        alt={`${item.name} - ${item.color}`}
                        className="h-24 w-19 rounded-lg object-cover object-top bg-[#F4F5F7]"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/product/${item.productId}${item.colorSlug ? `?color=${item.colorSlug}` : ''}`}
                            onClick={() => setCartOpen(false)}
                            className="font-heading text-[13.5px] font-bold text-[#141722] hover:text-[#2F45C5] line-clamp-2 leading-snug"
                          >
                            {item.name}
                          </Link>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.size, colorToken)}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-[#8A92A6] hover:bg-red-50 hover:text-red-600 cursor-pointer shrink-0"
                            aria-label={`Xóa ${item.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {/* Color Badge + Inline Size Switcher */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#F4F5F7] px-2 py-0.5 font-medium text-[#141722]">
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: item.colorHex || '#141722' }}
                            />
                            <span className="truncate max-w-[110px]">{item.color}</span>
                          </span>

                          {sizePool.length > 1 ? (
                            <select
                              value={item.size}
                              aria-label={`Đổi size cho ${item.name}`}
                              onChange={(e) =>
                                changeCartItemSize(item.productId, item.size, e.target.value, colorToken)
                              }
                              className="h-6 rounded-md border border-[#D1D5DB] bg-white px-1.5 text-[11.5px] font-bold text-[#141722] focus:border-[#141722] focus:outline-none cursor-pointer"
                            >
                              {sizePool.map((v) => (
                                <option key={v.size} value={v.size} disabled={v.stock <= 0}>
                                  Size {v.size} {v.stock <= 0 ? '(Hết)' : ''}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="rounded-md border border-[#E5E7EB] px-2 py-0.5 text-[11.5px] font-bold text-[#141722]">
                              Size {item.size}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <span className="price-num font-heading text-[14.5px] font-extrabold text-[#141722]">
                          {formatVnd(item.price * item.quantity)}
                        </span>
                        <div className="flex items-center rounded-full border border-[#D1D5DB] bg-white">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.size, -1, colorToken)}
                            className="flex h-7 w-7 items-center justify-center text-[#141722] hover:text-[#2F45C5] cursor-pointer"
                            aria-label="Giảm số lượng"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="price-num min-w-5 text-center text-[12.5px] font-bold text-[#141722]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.productId, item.size, 1, colorToken)}
                            className="flex h-7 w-7 items-center justify-center text-[#141722] hover:text-[#2F45C5] cursor-pointer"
                            aria-label="Tăng số lượng"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Smart In-Cart Cross-Sell Shelf ("Mua kèm ưu đãi / Đủ Freeship") */}
          {upsellItems.length > 0 && (
            <div className="rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-wide text-[#141722]">
                  <Sparkles className="h-3.5 w-3.5 text-[#2F45C5]" />
                  {freeShip
                    ? vi
                      ? 'Gợi ý phối kèm giá tốt'
                      : 'Complete your look'
                    : vi
                    ? 'Mua kèm để mở khóa Freeship'
                    : 'Add to unlock Free Shipping'}
                </span>
                <Tag className="h-3.5 w-3.5 text-[#596070]" />
              </div>

              <div className="space-y-2">
                {upsellItems.map((up) => (
                  <div
                    key={up.id}
                    className="flex items-center gap-2.5 rounded-lg border border-[#E5E7EB] bg-white p-2"
                  >
                    <Link
                      to={`/product/${up.id}`}
                      onClick={() => setCartOpen(false)}
                      className="shrink-0"
                    >
                      <img
                        src={up.image}
                        alt={up.name}
                        className="h-12 w-10 rounded object-cover object-top bg-[#F4F5F7]"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/product/${up.id}`}
                        onClick={() => setCartOpen(false)}
                        className="block truncate text-[12.5px] font-bold text-[#141722] hover:text-[#2F45C5]"
                      >
                        {up.name}
                      </Link>
                      <p className="price-num text-[12px] font-extrabold text-[#596070]">
                        {formatVnd(up.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => addToCart(up, undefined, 1, 'cart-upsell')}
                      className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-[#141722] px-2.5 text-[11.5px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{vi ? 'Thêm' : 'Add'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Checkout Summary Footer */}
        {cart.length > 0 && (
          <div className="border-t border-[#E5E7EB] bg-white px-5 py-4 space-y-3 shadow-[0_-4px_16px_rgba(20,23,34,0.04)]">
            <div className="space-y-1.5 text-[13.5px]">
              <div className="flex justify-between text-[#596070]">
                <span>{vi ? 'Tạm tính' : 'Subtotal'}</span>
                <span className="price-num font-semibold text-[#141722]">{formatVnd(subtotal)}</span>
              </div>
              {comboDiscount > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>{vi ? 'Ưu đãi Combo (-5%)' : 'Bundle Savings (-5%)'}</span>
                  <span className="price-num">-{formatVnd(comboDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#596070]">
                <span>{vi ? 'Phí vận chuyển' : 'Shipping'}</span>
                <span className={`price-num font-semibold ${shipping === 0 ? 'text-emerald-700' : 'text-[#141722]'}`}>
                  {shipping === 0 ? (vi ? 'Miễn phí' : 'Free') : formatVnd(shipping)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-2.5 font-heading text-[16px] font-extrabold text-[#141722]">
                <span>{vi ? 'Tổng thanh toán' : 'Total'}</span>
                <span className="price-num text-[19px] text-[#2F45C5]">{formatVnd(total)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
              className="btn-primary flex w-full items-center justify-center gap-2 px-6 text-[14.5px] cursor-pointer"
            >
              <span>{vi ? 'Tiến hành đặt hàng' : 'Proceed to Checkout'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
