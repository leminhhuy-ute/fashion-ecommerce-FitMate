import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Scale, X, ShoppingBag, Star, Trash2, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatVnd } from '../lib/api';
import { useDismiss } from '../lib/useDismiss';

export function CompareDrawer() {
  const {
    compareIds,
    toggleCompare,
    clearCompare,
    compareOpen,
    setCompareOpen,
    products,
    addToCart,
    setCartOpen,
    lang,
  } = useApp();

  const vi = lang === 'vi';
  const { pathname } = useLocation();

  const compareProducts = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  useDismiss(compareOpen && compareProducts.length > 0, () => setCompareOpen(false));

  if (compareProducts.length === 0) return null;

  return (
    <>
      {/* Compact Floating Compare Pill (Bottom-Left — Zero collision with Sticky Buy Bar or Right Support Button) */}
      {!compareOpen && (
        <div className={`fixed left-4 z-40 md:bottom-6 md:left-6 ${pathname.startsWith('/product/') ? 'bottom-36' : 'bottom-20'}`}>
          <div className="flex items-center gap-2.5 rounded-full border border-[#141722]/15 bg-[#141722] pl-3 pr-2 py-2 text-white shadow-2xl">
            <div className="flex -space-x-2">
              {compareProducts.map((p) => (
                <img
                  key={p.id}
                  src={p.image}
                  alt={p.name}
                  className="h-8 w-8 rounded-full border-2 border-[#141722] object-cover object-top bg-white"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 px-2 text-[12.5px] font-bold hover:text-amber-300 transition cursor-pointer"
            >
              <Scale className="h-3.5 w-3.5 text-amber-300" />
              <span>
                {vi ? `So sánh (${compareProducts.length}/3)` : `Compare (${compareProducts.length}/3)`}
              </span>
            </button>
            <button
              type="button"
              onClick={clearCompare}
              aria-label="Xóa danh sách so sánh"
              className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 text-white/80 hover:bg-white/25 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {compareOpen && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[#141722]/60 backdrop-blur-xs"
            onClick={() => setCompareOpen(false)}
          />

          <div className="relative z-10 max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-[#E5E7EB] bg-white p-6 shadow-2xl space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141722] text-white">
                  <Scale className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-heading text-[20px] font-extrabold text-[#141722]">
                    {vi ? 'So Sánh Chi Tiết Sản Phẩm' : 'Side-by-Side Product Comparison'}
                  </h2>
                  <p className="text-[12.5px] text-[#596070]">
                    {vi
                      ? 'Đối chiếu trực tiếp chất liệu, phom dáng, giá bán và các size đang sẵn hàng'
                      : 'Compare fabric, silhouette, price, and available sizes side by side'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    clearCompare();
                    setCompareOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] px-3.5 py-1.5 text-[12px] font-semibold text-[#596070] hover:border-red-200 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{vi ? 'Xóa tất cả' : 'Clear all'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(false)}
                  aria-label="Đóng bảng so sánh"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Comparison Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px]">
                <thead>
                  <tr>
                    <th className="w-40 py-3 pr-4 align-top text-[12px] font-extrabold uppercase tracking-wider text-[#8A92A6]">
                      {vi ? 'Tiêu chí' : 'Attribute'}
                    </th>
                    {compareProducts.map((p) => (
                      <th key={p.id} className="w-64 p-3 align-top">
                        <div className="relative rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5">
                          <button
                            type="button"
                            onClick={() => toggleCompare(p.id)}
                            aria-label={`Bỏ ${p.name} khỏi so sánh`}
                            className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#596070] shadow-xs hover:text-red-600 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            to={`/product/${p.id}`}
                            onClick={() => setCompareOpen(false)}
                            className="block overflow-hidden rounded-xl bg-white aspect-[4/5] max-h-48 mx-auto"
                          >
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-full w-full object-cover object-top"
                            />
                          </Link>
                          <p className="mt-2.5 text-[11px] font-extrabold uppercase tracking-wider text-[#6B7280]">
                            {p.brand || 'FitMate'}
                          </p>
                          <Link
                            to={`/product/${p.id}`}
                            onClick={() => setCompareOpen(false)}
                            className="mt-0.5 line-clamp-2 font-heading text-[14.5px] font-bold text-[#141722] hover:text-[#2F45C5]"
                          >
                            {p.name}
                          </Link>
                          <div className="mt-1.5 flex items-baseline gap-2">
                            <span className="price-num font-heading text-[17px] font-extrabold text-[#141722]">
                              {formatVnd(p.price)}
                            </span>
                            {p.originalPrice > p.price && (
                              <span className="price-num text-[12px] font-normal text-[#8A92A6] line-through">
                                {formatVnd(p.originalPrice)}
                              </span>
                            )}
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#E5E7EB]">
                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#596070]">{vi ? 'Chất liệu vải' : 'Material'}</td>
                    {compareProducts.map((p) => (
                      <td key={`${p.id}-mat`} className="p-3 font-semibold text-[#141722]">
                        {p.material}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#596070]">{vi ? 'Phom dáng' : 'Fit Silhouette'}</td>
                    {compareProducts.map((p) => (
                      <td key={`${p.id}-fit`} className="p-3 text-[#141722]">
                        <span className="inline-block rounded-lg bg-[#F4F5F7] px-2.5 py-1 text-[12.5px] font-semibold">
                          {p.fitLabel}
                        </span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#596070]">{vi ? 'Màu sắc' : 'Colorways'}</td>
                    {compareProducts.map((p) => {
                      const opts = p.colorOptions?.length ? p.colorOptions : [{ label: p.colorLabel, hex: p.colorHex }];
                      return (
                        <td key={`${p.id}-col`} className="p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {opts.map((o, idx) => (
                              <span
                                key={idx}
                                title={o.label}
                                className="h-4 w-4 rounded-full border border-black/20"
                                style={{ backgroundColor: o.hex }}
                              />
                            ))}
                            <span className="text-[12px] text-[#596070] ml-1">({opts.length} màu)</span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#596070]">{vi ? 'Size sẵn hàng' : 'In-Stock Sizes'}</td>
                    {compareProducts.map((p) => {
                      const avail = (p.variants || []).filter((v) => v.stock > 0);
                      return (
                        <td key={`${p.id}-sz`} className="p-3">
                          {avail.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {avail.map((v) => (
                                <span
                                  key={v.size}
                                  className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11.5px] font-bold text-emerald-800"
                                >
                                  {v.size}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-[12px] font-semibold text-red-600">Tạm hết hàng</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#596070]">{vi ? 'Đánh giá & Đã bán' : 'Rating & Sold'}</td>
                    {compareProducts.map((p) => (
                      <td key={`${p.id}-rat`} className="p-3 text-[#141722]">
                        <div className="inline-flex items-center gap-1.5 font-semibold">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                          <span>{p.rating.toFixed(1)}</span>
                          <span className="text-[12px] font-normal text-[#596070]">
                            · Đã bán {p.soldCount}+
                          </span>
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-4 font-bold text-[#596070]">{vi ? 'Kho vận Online' : 'Online Stock'}</td>
                    {compareProducts.map((p) => (
                      <td key={`${p.id}-st`} className="p-3">
                        <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {vi ? 'Kho Online TP.HCM · Ship toàn quốc' : 'HCMC Online Hub · Nationwide'}
                        </span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-4 pr-4 font-bold text-[#596070]">{vi ? 'Chọn mua' : 'Action'}</td>
                    {compareProducts.map((p) => {
                      const firstSz = p.variants?.find((v) => v.stock > 0)?.size;
                      return (
                        <td key={`${p.id}-act`} className="p-3">
                          <button
                            type="button"
                            disabled={!firstSz}
                            onClick={() => {
                              if (!firstSz) return;
                              addToCart(p, firstSz, 1, 'compare-modal');
                              setCompareOpen(false);
                              setCartOpen(true);
                            }}
                            className="btn-primary flex w-full items-center justify-center gap-1.5 text-[13px] cursor-pointer disabled:opacity-45"
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            <span>{firstSz ? (vi ? `Thêm giỏ (Size ${firstSz})` : `Add (${firstSz})`) : 'Hết hàng'}</span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
