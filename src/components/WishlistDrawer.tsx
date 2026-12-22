import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2, X, Scale, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVnd } from '../lib/api';
import { useDismiss } from '../lib/useDismiss';

export function WishlistDrawer() {
  const {
    wishlistOpen,
    setWishlistOpen,
    wishlistIds,
    toggleWishlist,
    products,
    addToCart,
    setCartOpen,
    compareIds,
    toggleCompare,
    lang,
  } = useApp();

  const vi = lang === 'vi';
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  useDismiss(wishlistOpen, () => setWishlistOpen(false));

  if (!wishlistOpen) return null;

  const savedProducts = wishlistIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const getChosenSize = (p: (typeof savedProducts)[number]) => {
    if (selectedSizes[p.id]) return selectedSizes[p.id];
    const firstAvail = p.variants?.find((v) => v.stock > 0)?.size || p.variants?.[0]?.size || 'M';
    return firstAvail;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-[#141722]/45 backdrop-blur-xs"
        onClick={() => setWishlistOpen(false)}
      />

      <aside className="relative z-10 flex h-full w-full max-w-[430px] flex-col border-l border-[#E5E7EB] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <Heart className="h-4.5 w-4.5 fill-rose-500" />
            </div>
            <div>
              <h2 className="font-heading text-[17px] font-extrabold text-[#141722]">
                {vi ? 'Danh Sách Yêu Thích' : 'Saved Wishlist'} ({savedProducts.length})
              </h2>
              <p className="text-[12px] text-[#596070]">
                {vi ? 'Chọn size và chuyển nhanh vào giỏ hàng' : 'Pick your size and move directly to bag'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWishlistOpen(false)}
            aria-label="Đóng danh sách yêu thích"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#596070] hover:text-[#141722] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {savedProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center space-y-3">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F4F5F7] text-[#8A92A6]">
                <Heart className="h-6 w-6" />
              </div>
              <p className="font-heading text-[16px] font-bold text-[#141722]">
                {vi ? 'Chưa có sản phẩm yêu thích nào' : 'Your wishlist is empty'}
              </p>
              <p className="max-w-xs text-[13px] text-[#596070]">
                {vi
                  ? 'Bấm biểu tượng trái tim trên bất kỳ thiết kế nào để lưu lại đối chiếu và săn ưu đãi nhanh.'
                  : 'Tap the heart icon on any item to save it for later.'}
              </p>
              <Link
                to="/shop"
                onClick={() => setWishlistOpen(false)}
                className="btn-primary mt-2 inline-flex items-center gap-2 px-5 text-[13.5px]"
              >
                <span>{vi ? 'Khám phá sản phẩm' : 'Browse Collection'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            savedProducts.map((item) => {
              const availVariants = (item.variants || []).filter((v) => v.stock > 0);
              const chosenSize = getChosenSize(item);
              const comparing = compareIds.includes(item.id);

              return (
                <div
                  key={item.id}
                  className="flex gap-3.5 rounded-2xl border border-[#E5E7EB] bg-white p-3.5 transition hover:border-[#141722]/40"
                >
                  <Link
                    to={`/product/${item.id}`}
                    onClick={() => setWishlistOpen(false)}
                    className="shrink-0"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-24 w-19 rounded-xl object-cover object-top bg-[#F4F5F7]"
                    />
                  </Link>

                  <div className="min-w-0 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                          {item.brand || 'FitMate'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleCompare(item.id)}
                            title={vi ? 'Đưa vào so sánh' : 'Compare'}
                            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition cursor-pointer ${
                              comparing
                                ? 'border-[#141722] bg-[#141722] text-white'
                                : 'border-[#E5E7EB] text-[#596070] hover:border-[#141722] hover:text-[#141722]'
                            }`}
                          >
                            <Scale className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(item.id)}
                            aria-label={`Bỏ thích ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#8A92A6] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <Link
                        to={`/product/${item.id}`}
                        onClick={() => setWishlistOpen(false)}
                        className="mt-0.5 block truncate font-heading text-[14px] font-bold text-[#141722] hover:text-[#2F45C5]"
                      >
                        {item.name}
                      </Link>

                      <div className="mt-1 flex items-baseline gap-2">
                        <span className="price-num font-heading text-[15px] font-extrabold text-[#141722]">
                          {formatVnd(item.price)}
                        </span>
                        {item.originalPrice > item.price && (
                          <span className="price-num text-[12px] text-[#8A92A6] line-through">
                            {formatVnd(item.originalPrice)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      {availVariants.length > 0 ? (
                        <>
                          <select
                            value={chosenSize}
                            onChange={(e) =>
                              setSelectedSizes((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            aria-label={`Chọn size cho ${item.name}`}
                            className="h-8 rounded-lg border border-[#D1D5DB] bg-[#FAFAFB] px-2 text-[12px] font-bold text-[#141722] cursor-pointer"
                          >
                            {availVariants.map((v) => (
                              <option key={v.size} value={v.size}>
                                Size {v.size}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              addToCart(item, chosenSize, 1, 'wishlist-drawer');
                              setWishlistOpen(false);
                              setCartOpen(true);
                            }}
                            className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#141722] px-3 text-[12px] font-bold text-white hover:bg-[#24293D] transition cursor-pointer"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            <span>{vi ? 'Thêm vào giỏ' : 'Add to Bag'}</span>
                          </button>
                        </>
                      ) : (
                        <span className="text-[12px] font-semibold text-red-600">
                          {vi ? 'Tạm hết hàng' : 'Out of stock'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Sticky Footer */}
        {savedProducts.length > 0 && (
          <div className="border-t border-[#E5E7EB] bg-[#FAFAFB] p-5 space-y-2.5">
            <button
              type="button"
              onClick={() => {
                for (const item of savedProducts) {
                  if (!item.inStock) continue;
                  addToCart(item, getChosenSize(item), 1, 'wishlist-all');
                }
                setWishlistOpen(false);
                setCartOpen(true);
              }}
              className="btn-primary flex w-full items-center justify-center gap-2 text-[14.5px] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>
                {vi
                  ? `Chuyển tất cả vào giỏ hàng (${savedProducts.filter((p) => p.inStock).length} món)`
                  : `Move All to Bag (${savedProducts.filter((p) => p.inStock).length})`}
              </span>
            </button>

            <div className="flex items-center justify-between text-[12.5px] pt-1">
              <Link
                to="/shop?wishlist=true"
                onClick={() => setWishlistOpen(false)}
                className="font-bold text-[#141722] hover:underline"
              >
                {vi ? 'Xem toàn bộ trên trang Cửa hàng →' : 'View on full grid →'}
              </Link>
              {compareIds.length >= 2 && (
                <span className="text-[#2F45C5] font-semibold">
                  {compareIds.length}/3 {vi ? 'đang so sánh' : 'comparing'}
                </span>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
