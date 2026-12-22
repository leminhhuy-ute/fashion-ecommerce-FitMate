import type { Product } from '../types';
import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, formatVnd, type CheckoutQuote } from '../lib/api';
import { useDismiss } from '../lib/useDismiss';

export function CartDrawer() {
  const navigate = useNavigate();
  const {
    cart,
    products,
    cartOpen,
    setCartOpen,
    addManyToCart,
    appliedVoucher,
    meta,
    user,
    updateCartQty,
    changeCartItemSize,
    removeFromCart,
    lang,
  } = useApp();
  const vi = lang === 'vi';

  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  const itemsJson = JSON.stringify(cart.map(({ productId, size, quantity, color, colorSlug }) =>
    ({ productId, size, quantity, color, colorSlug })));
  const cartIds = JSON.stringify([...new Set(cart.map((line) => line.productId))]);
  const quoteKey = JSON.stringify([user?.id, itemsJson, appliedVoucher]);
  const [recommendations, setRecommendations] = useState<{ key: string; products: Product[] } | null>(null);
  const [pricing, setPricing] = useState<{ key: string; quote?: CheckoutQuote; error?: string } | null>(null);
  useEffect(() => {
    if (!cartOpen || !cart.length) return;
    let active = true;
    api.getCheckoutQuote({ items: JSON.parse(itemsJson), promoCode: appliedVoucher }).then(
      (quote) => { if (active) setPricing({ key: quoteKey, quote }); },
      (error: Error) => { if (active) setPricing({ key: quoteKey, error: error.message }); }
    );
    return () => { active = false; };
  }, [cartOpen, cart.length, itemsJson, appliedVoucher, quoteKey]);
  useEffect(() => {
    if (!cartOpen || cartIds === '[]') return;
    let active = true;
    api.getCartRecommendations(JSON.parse(cartIds)).then(({ products }) => {
      if (active) setRecommendations({ key: cartIds, products });
    }).catch(() => {});
    return () => { active = false; };
  }, [cartOpen, cartIds]);
  const quote = pricing?.key === quoteKey ? pricing.quote : undefined;
  const quoteError = pricing?.key === quoteKey ? pricing.error : undefined;
  const upsellItems = recommendations?.key === cartIds ? recommendations.products : [];
  const threshold = meta?.checkoutPolicy?.freeShippingThreshold;
  const missing = threshold && quote ? Math.max(0, threshold - quote.subtotal) : 0;

  useDismiss(cartOpen, () => setCartOpen(false));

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

        {quote && threshold && (
          <p className="border-b border-[#E5E7EB] bg-[#F8F9FB] px-5 py-3 text-[13px]">
            {quote.shippingFee === 0
              ? (vi ? 'Miễn phí giao tiêu chuẩn' : 'Free standard shipping')
              : (vi ? 'Mua thêm ' : 'Add ') + formatVnd(missing) + (vi ? ' để được miễn phí giao tiêu chuẩn' : ' for free standard shipping')
                + (meta?.checkoutPolicy?.freeInnerCityHcm ? (vi ? '. Nội thành TP.HCM miễn phí mọi đơn' : '. Always free in inner Ho Chi Minh City') : '')}
          </p>
        )}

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

                        {products.length > 0 && !fullProd && (
                          <p className="mt-1 text-[12.5px] font-semibold text-red-700">
                            {vi ? 'Món này đã ngừng bán, hãy bỏ khỏi giỏ.' : 'No longer sold. Please remove it.'}
                          </p>
                        )}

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

          {upsellItems.length > 0 && (
            <section className="space-y-3 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-3">
              <h3 className="text-sm font-bold">{vi ? 'Phối cùng món trong giỏ' : 'Complete your look'}</h3>
              {upsellItems.map((product) => (
                <Link key={product.id} to={'/product/' + product.id} onClick={() => setCartOpen(false)}
                  className="flex items-center gap-2 text-sm">
                  <img src={product.image} alt="" className="h-12 w-10 rounded object-cover" />
                  <span><strong>{product.name}</strong><br />{formatVnd(product.price)}</span>
                </Link>
              ))}
              <button type="button" className="btn-secondary w-full" onClick={() => addManyToCart(upsellItems, 'cart-bundle')}>
                {vi ? 'Chọn món mua kèm' : 'Choose matching items'}
              </button>
            </section>
          )}
        </div>

        {/* Sticky Checkout Summary Footer */}
        {cart.length > 0 && (
          <div className="border-t border-[#E5E7EB] bg-white px-5 py-4 space-y-3 shadow-[0_-4px_16px_rgba(20,23,34,0.04)]">
            {quote && (
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between"><dt>{vi ? 'Tiền hàng' : 'Subtotal'}</dt><dd>{formatVnd(quote.subtotal)}</dd></div>
                {quote.discount > 0 && <div className="flex justify-between text-green-800">
                  <dt>{vi ? 'Ưu đãi' : 'Discount'}</dt><dd>−{formatVnd(quote.discount)}</dd>
                </div>}
                <div className="flex justify-between"><dt>{vi ? 'Phí giao tiêu chuẩn' : 'Standard shipping'}</dt><dd>{formatVnd(quote.shippingFee)}</dd></div>
                <div className="flex justify-between border-t border-[#E5E7EB] pt-2 font-bold">
                  <dt>{vi ? 'Tạm tính' : 'Estimated total'}</dt><dd>{formatVnd(quote.total)}</dd>
                </div>
              </dl>
            )}
            {quoteError && <p role="alert" className="text-sm text-red-700">{quoteError}</p>}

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
