import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Unlock, X, ShoppingBag, Wand2, RotateCcw } from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';

const OCCASION_OPTS = [
  { key: 'di-hoc', label: 'Đi học' },
  { key: 'di-lam', label: 'Đi làm' },
  { key: 'di-choi', label: 'Đi chơi' },
  { key: 'hen-ho', label: 'Hẹn hò' },
  { key: 'su-kien', label: 'Sự kiện' },
];

export function CapsuleWardrobePage() {
  const navigate = useNavigate();
  const { products, closet, addToCart, addManyToCart, loadOutfitIntoFitting, notify } = useApp();

  const [budget, setBudget] = useState(2000000);
  const [occasions, setOccasions] = useState<string[]>(['di-hoc', 'di-lam', 'di-choi']);
  const [style, setStyle] = useState('minimalist');
  const [useCloset, setUseCloset] = useState(true);
  const [lockedIds, setLockedIds] = useState<string[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [capsule, setCapsule] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runCapsule = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.buildCapsule({
        budget,
        occasions,
        style,
        useCloset,
        lockedIds,
        excludedIds,
      });
      setCapsule(res);
    } finally {
      setLoading(false);
    }
  }, [budget, occasions, style, useCloset, lockedIds, excludedIds]);

  useEffect(() => {
    runCapsule();
  }, [runCapsule]);

  const toggleOccasion = (key: string) => {
    setOccasions((prev) =>
      prev.includes(key) ? (prev.length > 1 ? prev.filter((x) => x !== key) : prev) : [...prev, key]
    );
  };

  const toggleLock = (id: string) => {
    setLockedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const excludeItem = (id: string) => {
    setLockedIds((prev) => prev.filter((x) => x !== id));
    setExcludedIds((prev) => [...prev, id]);
    notify('Đã loại món này và chọn mẫu thay thế phù hợp trong ngân sách.');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[#E5E7EB] pb-6">
        <h1 className="font-heading text-[28px] leading-[36px] font-extrabold text-[#141722] lg:text-[36px] lg:leading-[44px]">
          Tủ Đồ Tinh Gọn — Mặc Đẹp Cả Tuần
        </h1>
        <p className="mt-1 text-[15px] text-[#596070]">
          Chọn ngân sách mục tiêu để xây dựng trọn bộ trang phục dễ phối chéo nhất cho cả tuần làm việc và dạo phố. Bạn có thể giữ lại món yêu thích hoặc mua lẻ từng thiết kế.
        </p>
      </div>

      <div className="mt-7 rounded-2xl border border-[#E4E7F1] bg-white p-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-center">
          <div className="lg:col-span-4">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-heading font-bold text-[#222637]">Ngân sách Capsule</span>
              <span className="price-num font-heading text-[18px] font-extrabold text-[#4658CF]">
                {formatVnd(budget)}
              </span>
            </div>
            <input
              type="range"
              min={800000}
              max={3500000}
              step={100000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="fm-range mt-3 w-full"
            />
            <div className="mt-2.5 flex gap-2">
              {[1000000, 1500000, 2000000, 3000000].map((val) => (
                <button
                  key={val}
                  onClick={() => setBudget(val)}
                  className={`min-h-[36px] rounded-xl border px-3 text-[12.5px] font-semibold cursor-pointer ${
                    budget === val
                      ? 'border-[#4658CF] bg-[#4658CF] text-white'
                      : 'border-[#E4E7F1] text-[#5A6075]'
                  }`}
                >
                  {(val / 1000000).toFixed(1).replace('.0', '')}TR
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <span className="font-heading text-[14px] font-bold text-[#222637]">Mục đích sử dụng</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {OCCASION_OPTS.map((o) => {
                const on = occasions.includes(o.key);
                return (
                  <button
                    key={o.key}
                    onClick={() => toggleOccasion(o.key)}
                    className={`min-h-[40px] rounded-xl border px-3.5 text-[13.5px] font-semibold transition cursor-pointer ${
                      on
                        ? 'border-[#4658CF] bg-[#C5D5FF]/65 text-[#222637]'
                        : 'border-[#E4E7F1] bg-white text-[#5A6075]'
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-2.5">
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px] text-[#222637]"
            >
              <option value="minimalist">Phong cách: Tối giản</option>
              <option value="smart-casual">Phong cách: Thanh lịch</option>
              <option value="korean">Phong cách: Hàn Quốc</option>
              <option value="streetwear">Phong cách: Đường phố</option>
            </select>
            <div className="flex items-center justify-between text-[13.5px]">
              <label className="flex items-center gap-2 text-[#222637] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useCloset}
                  onChange={(e) => setUseCloset(e.target.checked)}
                  className="h-4 w-4 accent-[#4658CF]"
                />
                <span>Phối cùng Tủ đồ ({closet.length})</span>
              </label>
              {excludedIds.length > 0 && (
                <button
                  onClick={() => setExcludedIds([])}
                  className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#4658CF] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đặt lại
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {capsule && (
        <div className="mt-7 space-y-8">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-5">
              <span className="text-[13px] text-[#5A6075]">Tổng tiền mua thêm</span>
              <p className="price-num mt-1 font-heading text-[22px] font-extrabold text-[#222637]">
                {formatVnd(capsule.spent)}
              </p>
              <span className="price-num text-[12.5px] font-semibold text-[#15803D]">
                Còn dư {formatVnd(capsule.remainingBudget)}
              </span>
            </div>
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-5">
              <span className="text-[13px] text-[#5A6075]">Số món chọn lọc</span>
              <p className="price-num mt-1 font-heading text-[22px] font-extrabold text-[#222637]">
                {capsule.items.length} sản phẩm
              </p>
              <span className="text-[12.5px] text-[#5A6075]">Có thể mua lẻ từng món</span>
            </div>
            <div className="rounded-2xl border border-[#C5D5FF] bg-[#EEF3FF] p-5">
              <span className="text-[13px] font-semibold text-[#4658CF]">Tổng outfit phối chéo</span>
              <p className="price-num mt-1 font-heading text-[26px] font-extrabold text-[#4658CF]">
                {capsule.totalOutfits} bộ
              </p>
              <span className="text-[12.5px] text-[#5A6075]">Không trùng lặp</span>
            </div>
            <div className="rounded-2xl border border-[#E4E7F1] bg-white p-5 flex flex-col justify-between">
              <div>
                <span className="text-[13px] text-[#5A6075]">Giá / outfit khả dụng</span>
                <p className="price-num mt-1 font-heading text-[19px] font-bold text-[#222637]">
                  {capsule.costPerOutfit ? `${formatVnd(capsule.costPerOutfit)}/bộ` : '—'}
                </p>
              </div>
              <button
                onClick={() => {
                  const realItems = capsule.items
                    .map((it: any) => products.find((p) => p.id === it.id))
                    .filter(Boolean);
                  addManyToCart(realItems, 'capsule-wardrobe');
                }}
                className="btn-primary mt-2 flex w-full items-center justify-center gap-1.5 text-[13.5px] cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                Thêm cả Capsule
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[22px] font-extrabold text-[#222637]">
                Các sản phẩm trong Capsule
              </h2>
              {loading && <span className="text-[13px] text-[#4658CF]">Đang tính toán lại...</span>}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {capsule.items.map((item: any) => {
                const realProd = products.find((p) => p.id === item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex gap-4 rounded-2xl border bg-white p-4 ${
                      item.locked ? 'border-2 border-[#4658CF]' : 'border-[#E4E7F1]'
                    }`}
                  >
                    <img src={item.image} alt={item.name} className="h-28 w-24 rounded-xl object-cover bg-[#F4F2EE] shrink-0" />
                    <div className="flex flex-1 flex-col justify-between min-w-0">
                      <div>
                        <span className="rounded-md bg-[#EEF3FF] px-2 py-0.5 text-[11px] font-bold text-[#4658CF]">
                          Phối được {item.outfitContribution} bộ
                        </span>
                        <h3 className="mt-1 truncate font-heading text-[15px] font-bold text-[#222637]">{item.name}</h3>
                        <p className="price-num font-heading text-[15px] font-extrabold text-[#4658CF] mt-0.5">
                          {formatVnd(item.price)}
                        </p>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => toggleLock(item.id)}
                          className={`flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border text-[12px] font-semibold cursor-pointer ${
                            item.locked
                              ? 'border-[#4658CF] bg-[#4658CF] text-white'
                              : 'border-[#D5DCF0] text-[#222637] hover:border-[#4658CF]'
                          }`}
                        >
                          {item.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          {item.locked ? 'Đã giữ' : 'Giữ'}
                        </button>
                        {realProd && (
                          <button
                            onClick={() => addToCart(realProd, undefined, 1, 'capsule-single')}
                            className="min-h-[36px] rounded-lg border border-[#4658CF] px-2.5 text-[12px] font-semibold text-[#4658CF] hover:bg-[#EEF3FF] cursor-pointer"
                          >
                            Mua lẻ
                          </button>
                        )}
                        <button
                          onClick={() => excludeItem(item.id)}
                          className="flex min-h-[36px] items-center justify-center rounded-lg border border-[#E4E7F1] px-2.5 text-[12px] text-[#5A6075] hover:border-red-400 hover:text-red-600 cursor-pointer"
                          aria-label="Bỏ món này"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="font-heading text-[22px] font-extrabold text-[#222637]">
              Lookbook phối chéo ({capsule.outfits.length} bộ tiêu biểu)
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {capsule.outfits.slice(0, 12).map((o: any, idx: number) => (
                <div key={o.id} className="rounded-2xl border border-[#E4E7F1] bg-white p-4 space-y-3">
                  <div className="text-[13px] font-bold text-[#4658CF]">
                    Outfit #{idx + 1} · {o.primaryOccasionLabel}
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {o.items.map((it: any) => (
                      <div key={it.id} className="w-16 shrink-0 text-center">
                        <img
                          src={it.image}
                          alt={it.name}
                          className="h-20 w-16 rounded-lg object-cover bg-[#F4F2EE] border border-[#E4E7F1]"
                        />
                        <p className="mt-1 truncate text-[11px] text-[#222637]">
                          {it.name.replace(' (Đồ của tôi)', '')}
                        </p>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      const mapped = o.items.map(
                        (it: any) => products.find((p) => p.id === it.id) || closet.find((c) => c.id === it.id) || it
                      );
                      loadOutfitIntoFitting(mapped);
                      navigate('/fitting-room?mode=ai-photo');
                    }}
                    className="btn-secondary flex w-full items-center justify-center gap-1.5 text-[13px] cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4" />
                    Ướm thử bộ #{idx + 1}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
