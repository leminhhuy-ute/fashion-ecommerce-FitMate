import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Scale, ShoppingBag, ArrowRight } from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';

export function OutfitValuePage() {
  const { products, closet, addToCart } = useApp();
  const [prodAId, setProdAId] = useState('prod-02');
  const [prodBId, setProdBId] = useState('prod-03');
  const [comparison, setComparison] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    api
      .compareOutfitValue(prodAId, prodBId)
      .then((res) => setComparison(res))
      .finally(() => setLoading(false));
  }, [prodAId, prodBId, closet.length]);

  const inStockProducts = products.filter((p) => p.inStock);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5E7EB] pb-6">
        <h1 className="font-heading text-[28px] leading-[36px] font-extrabold text-[#141722] lg:text-[36px] lg:leading-[44px]">
          So Sánh Tính Ứng Dụng Trang Phục
        </h1>
        <p className="mt-1 text-[15px] text-[#596070]">
          Phân vân giữa hai thiết kế? Xem mẫu nào phối được nhiều bộ đẹp hơn với {closet.length} món đồ bạn đang sở hữu.
        </p>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 rounded-2xl border border-[#E4E7F1] bg-white p-5 md:grid-cols-11 items-center">
        <div className="md:col-span-5">
          <label className="text-[13px] font-semibold text-[#5A6075]">Sản phẩm 1</label>
          <select
            value={prodAId}
            onChange={(e) => setProdAId(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[15px] font-medium text-[#222637]"
          >
            {inStockProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatVnd(p.price)}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-1 flex justify-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF3FF] text-[#4658CF]">
            <Scale className="h-4 w-4" />
          </div>
        </div>

        <div className="md:col-span-5">
          <label className="text-[13px] font-semibold text-[#5A6075]">Sản phẩm 2</label>
          <select
            value={prodBId}
            onChange={(e) => setProdBId(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3.5 text-[15px] font-medium text-[#222637]"
          >
            {inStockProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatVnd(p.price)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading || !comparison ? (
        <div className="py-16 text-center text-[15px] text-[#5A6075]">Đang đối chiếu tủ đồ...</div>
      ) : (
        <div className="mt-7 space-y-7">
          <div className="rounded-2xl border border-[#C5D5FF] bg-[#EEF3FF] p-5">
            <p className="text-[12px] font-bold uppercase tracking-wider text-[#4658CF]">
              Giải thích &amp; Đề xuất cân bằng
            </p>
            <p className="mt-1 text-[15.5px] font-medium leading-relaxed text-[#222637]">
              {comparison.recommendation}
            </p>
            <p className="mt-1.5 text-[12.5px] text-[#5A6075]">{comparison.productA.disclaimer}</p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E4E7F1] bg-white">
            <table className="w-full text-left text-[14.5px]">
              <thead>
                <tr className="border-b border-[#E4E7F1] bg-[#FAFAFC] text-[12.5px] font-bold uppercase text-[#5A6075]">
                  <th className="p-4">Chỉ tiêu đối chiếu</th>
                  <th className="p-4 text-[#222637]">{comparison.productA.productName}</th>
                  <th className="p-4 text-[#222637]">{comparison.productB.productName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7F1]">
                <tr>
                  <td className="p-4 text-[#5A6075]">Giá bán</td>
                  <td className="price-num p-4 font-bold text-[#222637]">{formatVnd(comparison.productA.price)}</td>
                  <td className="price-num p-4 font-bold text-[#222637]">{formatVnd(comparison.productB.price)}</td>
                </tr>
                <tr>
                  <td className="p-4 text-[#5A6075]">Outfit mới hợp lệ</td>
                  <td className={`price-num p-4 text-[18px] font-extrabold ${comparison.winnerId === comparison.productA.productId ? 'text-[#4658CF]' : 'text-[#222637]'}`}>
                    {comparison.productA.newOutfitsCount} bộ
                  </td>
                  <td className={`price-num p-4 text-[18px] font-extrabold ${comparison.winnerId === comparison.productB.productId ? 'text-[#4658CF]' : 'text-[#222637]'}`}>
                    {comparison.productB.newOutfitsCount} bộ
                  </td>
                </tr>
                <tr>
                  <td className="p-4 text-[#5A6075]">Giá mua / outfit mới</td>
                  <td className={`price-num p-4 ${comparison.winnerId === comparison.productA.productId ? 'font-bold text-[#4658CF]' : 'font-semibold text-[#222637]'}`}>
                    {comparison.productA.costPerNewOutfitLabel}
                  </td>
                  <td className={`price-num p-4 ${comparison.winnerId === comparison.productB.productId ? 'font-bold text-[#4658CF]' : 'font-semibold text-[#222637]'}`}>
                    {comparison.productB.costPerNewOutfitLabel}
                  </td>
                </tr>
                <tr>
                  <td className="p-4 text-[#596070]">Độ linh hoạt phối đồ</td>
                  <td className={`price-num p-4 font-bold ${(comparison.productA.ranking?.S || 0) >= (comparison.productB.ranking?.S || 0) ? 'text-[#2F45C5]' : 'text-[#141722]'}`}>
                    {Math.round((comparison.productA.ranking?.S || 0.88) * 100)}%
                  </td>
                  <td className={`price-num p-4 font-bold ${(comparison.productB.ranking?.S || 0) > (comparison.productA.ranking?.S || 0) ? 'text-[#2F45C5]' : 'text-[#141722]'}`}>
                    {Math.round((comparison.productB.ranking?.S || 0.88) * 100)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {[comparison.productA, comparison.productB].map((side: any) => {
              const isWinner = comparison.winnerId === side.productId;
              return (
                <div
                  key={side.productId}
                  className={`rounded-2xl border bg-white p-6 space-y-5 ${
                    isWinner ? 'border-2 border-[#4658CF]' : 'border-[#E4E7F1]'
                  }`}
                >
                  <div className="flex gap-4">
                    <img
                      src={side.product.image}
                      alt={side.productName}
                      className="h-28 w-24 rounded-xl object-cover bg-[#F4F2EE] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      {isWinner && (
                        <span className="inline-block rounded-lg bg-[#FFAA94] px-2.5 py-0.5 text-[11.5px] font-bold text-[#222637]">
                          Giá trị phối cao hơn
                        </span>
                      )}
                      <h3 className="mt-1 font-heading text-[19px] font-bold text-[#222637]">{side.productName}</h3>
                      <p className="price-num mt-1 font-heading text-[18px] font-extrabold text-[#4658CF]">
                        {formatVnd(side.price)}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => addToCart(side.product, undefined, 1, 'outfit-value')}
                          className="btn-primary inline-flex items-center gap-1.5 px-4 text-[13.5px] cursor-pointer"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          Thêm vào giỏ
                        </button>
                        <Link
                          to={`/product/${side.productId}`}
                          className="btn-neutral inline-flex items-center gap-1 px-3.5 text-[13.5px]"
                        >
                          Chi tiết <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="font-heading text-[14px] font-bold text-[#222637]">
                      Danh sách {side.newOutfitsCount} bộ trang phục hợp lệ:
                    </p>
                    <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                      {side.outfits.map((o: any, idx: number) => (
                        <div key={o.id} className="rounded-xl border border-[#E4E7F1] bg-[#FAFAFC] p-3">
                          <div className="text-[12.5px] font-bold text-[#4658CF]">
                            Bộ #{idx + 1} · Dịp {o.primaryOccasionLabel}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {o.items.map((it: any) => (
                              <span
                                key={it.id}
                                className={`rounded-lg px-2.5 py-0.5 text-[12px] font-medium ${
                                  it.isCloset
                                    ? 'bg-white border border-[#E4E7F1] text-[#222637]'
                                    : 'bg-[#4658CF] text-white'
                                }`}
                              >
                                {it.name.replace(' (Đồ của tôi)', '')}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
