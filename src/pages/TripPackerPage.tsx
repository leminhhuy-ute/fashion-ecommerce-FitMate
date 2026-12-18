import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Luggage,
  CloudSun,
  Check,
  ShoppingBag,
  Sparkles,
  Calendar,
  CheckCircle2,
  Shirt,
  RefreshCw,
  ArrowRight,
  Thermometer,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';

const DESTINATION_CARDS = [
  { id: 'dalat', name: 'Đà Lạt', temp: '14–22°C', tag: 'Se lạnh · Layering' },
  { id: 'phuquoc', name: 'Phú Quốc', temp: '27–33°C', tag: 'Biển nắng · Thoáng mát' },
  { id: 'hanoi_winter', name: 'Hà Nội', temp: '13–20°C', tag: 'Thu Đông · Gió mùa' },
  { id: 'danang', name: 'Đà Nẵng – Hội An', temp: '24–31°C', tag: 'Biển & Phố cổ' },
  { id: 'sapa', name: 'Sa Pa', temp: '9–16°C', tag: 'Núi cao · Giữ ấm' },
  { id: 'saigon', name: 'TP. Hồ Chí Minh', temp: '26–34°C', tag: 'Đô thị · Năng động' },
];

const ACTIVITY_OPTIONS = [
  { id: 'cafe_checkin', label: 'Cà phê & Chụp ảnh' },
  { id: 'outdoor_explore', label: 'Khám phá & Dạo phố' },
  { id: 'beach_resort', label: 'Biển & Nghỉ dưỡng' },
  { id: 'business_meeting', label: 'Công tác & Đối tác' },
  { id: 'evening_dinner', label: 'Tiệc tối & Hẹn hò' },
];

export function TripPackerPage() {
  const { products, closet, addToCart, addManyToCart, notify } = useApp();

  const [destination, setDestination] = useState('dalat');
  const [days, setDays] = useState(3);
  const [gender, setGender] = useState<'all' | 'nam' | 'nu'>('all');
  const [activities, setActivities] = useState<string[]>(['cafe_checkin', 'outdoor_explore']);
  const [useCloset, setUseCloset] = useState(true);

  const [plan, setPlan] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [packedIds, setPackedIds] = useState<Record<string, boolean>>({});
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});

  const fetchTripPlan = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.runTripPacker({
        destination,
        days,
        gender,
        activities,
        useCloset,
      });
      setPlan(res);
      setPackedIds({});
      const nextSizes: Record<string, string> = {};
      for (const m of res.missingItems || []) {
        nextSizes[m.id] = m.recommendedSize || m.variants?.find((v: any) => v.stock > 0)?.size || 'M';
      }
      setSelectedSizes(nextSizes);
    } catch (err: any) {
      notify(err.message || 'Không thể lập kế hoạch vali lúc này.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [destination, days, gender, activities, useCloset, notify]);

  useEffect(() => {
    fetchTripPlan();
  }, [fetchTripPlan]);

  const toggleActivity = (id: string) => {
    setActivities((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const togglePacked = (id: string) => {
    setPackedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleAddSingleMissing = (item: any) => {
    const full = products.find((p) => p.id === item.productId || p.id === item.id);
    if (!full) return;
    const sz = selectedSizes[item.id] || item.recommendedSize || full.variants.find((v) => v.stock > 0)?.size || 'M';
    addToCart(full, sz);
    notify(`Đã thêm ${full.name} (Size ${sz}) vào giỏ hàng!`);
  };

  const handleAddAllMissing = () => {
    const missing = plan?.missingItems || [];
    const matchedProducts: any[] = [];
    for (const item of missing) {
      const full = products.find((p) => p.id === item.productId || p.id === item.id);
      if (full) matchedProducts.push(full);
    }
    if (matchedProducts.length > 0) {
      addManyToCart(matchedProducts, `trip-packer-${plan?.destination?.id || 'trip'}`);
    }
  };

  const tryOnIds = (plan?.missingItems || []).map((x: any) => x.productId || x.id).filter(Boolean);
  const packedCount = Object.values(packedIds).filter(Boolean).length;

  return (
    <div className="min-h-screen bg-[#FAF9F7] pb-20">
      <div className="mx-auto max-w-[1360px] px-4 pt-8 sm:px-6 lg:px-8 space-y-7">
        {/* Direct Editorial Header */}
        <div className="flex flex-col gap-4 border-b border-[#E5E7EB] pb-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2">
            <h1 className="editorial-display text-[30px] font-extrabold tracking-tight text-[#141722] sm:text-[38px]">
              Trợ lý xếp vali du lịch thông minh
            </h1>
            <p className="text-[14.5px] leading-relaxed text-[#596070]">
              Chọn điểm đến và số ngày đi — hệ thống tự rà soát Tủ đồ sẵn có của bạn trước, tối ưu xoay vòng không trùng lặp và chỉ gợi ý mua bù những món còn thiếu.
            </p>
          </div>

          <Link
            to="/closet"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full border border-[#141722] px-5 text-[13.5px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition"
          >
            <Shirt className="h-4 w-4" />
            <span>Quản lý Tủ đồ ({closet.length} món)</span>
          </Link>
        </div>

        {/* Main 12-Col Workspace */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 items-start">
          {/* LEFT 4 COLS: Sticky Trip Configurator */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
            {/* 1. Destination Grid */}
            <div className="space-y-2.5">
              <span className="block text-[12px] font-extrabold uppercase tracking-wider text-[#596070]">
                1. Điểm đến &amp; Thời tiết
              </span>
              <div className="grid grid-cols-2 gap-2">
                {DESTINATION_CARDS.map((d) => {
                  const active = destination === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDestination(d.id)}
                      className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                        active
                          ? 'border-[#141722] bg-[#141722] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
                      }`}
                    >
                      <p className="text-[13.5px] font-extrabold">{d.name}</p>
                      <p className={`price-num mt-0.5 text-[11.5px] font-semibold ${active ? 'text-amber-300' : 'text-[#2F45C5]'}`}>
                        {d.temp}
                      </p>
                      <p className={`mt-0.5 text-[11px] ${active ? 'text-white/75' : 'text-[#596070]'}`}>{d.tag}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Trip Duration & Gender */}
            <div className="border-t border-[#F1F2F6] pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#596070]">
                  2. Thời lượng chuyến đi
                </span>
                <span className="price-num text-[13px] font-extrabold text-[#2F45C5]">{days} ngày</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDays(n)}
                    className={`h-9 rounded-lg text-[13px] font-bold transition cursor-pointer ${
                      days === n
                        ? 'bg-[#2F45C5] text-white'
                        : 'bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    {n}N
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[12px] font-bold text-[#596070]">Dành cho</span>
                <div className="flex rounded-full bg-[#F4F5F7] p-0.5 text-[12px] font-bold">
                  {[
                    { k: 'all' as const, l: 'Tất cả' },
                    { k: 'nam' as const, l: 'Nam' },
                    { k: 'nu' as const, l: 'Nữ' },
                  ].map((g) => (
                    <button
                      key={g.k}
                      type="button"
                      onClick={() => setGender(g.k)}
                      className={`rounded-full px-3 py-1 transition cursor-pointer ${
                        gender === g.k ? 'bg-[#141722] text-white' : 'text-[#596070] hover:text-[#141722]'
                      }`}
                    >
                      {g.l}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Activities */}
            <div className="border-t border-[#F1F2F6] pt-4 space-y-2.5">
              <span className="block text-[12px] font-extrabold uppercase tracking-wider text-[#596070]">
                3. Lịch trình hoạt động
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ACTIVITY_OPTIONS.map((a) => {
                  const active = activities.includes(a.id);
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => toggleActivity(a.id)}
                      className={`rounded-full px-3 py-1.5 text-[12.5px] font-bold transition cursor-pointer ${
                        active
                          ? 'bg-[#141722] text-white'
                          : 'bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB]'
                      }`}
                    >
                      {active ? '✓ ' : ''}
                      {a.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Closet-First Toggle */}
            <div className="border-t border-[#F1F2F6] pt-4">
              <button
                type="button"
                onClick={() => setUseCloset((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  useCloset ? 'border-[#2F45C5] bg-[#F8FAFF]' : 'border-[#E5E7EB] bg-[#FAF9F7]'
                }`}
              >
                <div>
                  <p className="text-[13.5px] font-extrabold text-[#141722]">Ưu tiên đồ từ Tủ đồ của tôi</p>
                  <p className="text-[12px] text-[#596070]">
                    Tận dụng sẵn {closet.length} món để giảm tối đa chi phí mua thêm
                  </p>
                </div>
                <span
                  className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition ${
                    useCloset ? 'bg-[#2F45C5] justify-end' : 'bg-[#D4D4D8] justify-start'
                  }`}
                >
                  <span className="h-5 w-5 rounded-full bg-white shadow-xs" />
                </span>
              </button>
            </div>
          </div>

          {/* RIGHT 8 COLS: Weather Summary + Vali Checklist + Day-by-Day Schedule */}
          <div className="lg:col-span-8 space-y-6">
            {loading && !plan ? (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-14 text-center text-[14px] text-[#596070]">
                <RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin text-[#2F45C5]" />
                Đang tối ưu vali du lịch theo thời tiết &amp; tủ đồ của bạn...
              </div>
            ) : plan ? (
              <>
                {/* Weather + Capsule Vali Metrics Strip */}
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-[#2F45C5]">
                        <CloudSun className="h-4 w-4" />
                        <span>
                          {plan.destination.name} · {plan.destination.region}
                        </span>
                      </div>
                      <h2 className="font-heading text-[22px] font-extrabold text-[#141722]">
                        Vali tối giản {plan.days} ngày ({plan.summary.totalPieces} món · ~{plan.summary.weightEstimateKg} kg)
                      </h2>
                      <p className="text-[13.5px] text-[#596070]">{plan.destination.weatherSummary}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-[13px] font-extrabold text-[#141722] shrink-0">
                      <Thermometer className="h-4 w-4 text-[#2F45C5]" />
                      {plan.destination.tempRange}
                    </span>
                  </div>

                  {/* 4 Hairline Metrics */}
                  <div className="grid grid-cols-2 gap-3 border-t border-[#F1F2F6] pt-4 sm:grid-cols-4">
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#596070]">Có sẵn trong Tủ đồ</p>
                      <p className="price-num mt-0.5 text-[22px] font-extrabold text-emerald-700">
                        {plan.summary.closetPiecesCount} món
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#596070]">Gợi ý mua bù</p>
                      <p className="price-num mt-0.5 text-[22px] font-extrabold text-[#2F45C5]">
                        {plan.summary.missingPiecesCount} món
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#596070]">Số bộ xoay vòng</p>
                      <p className="price-num mt-0.5 text-[22px] font-extrabold text-[#141722]">
                        {plan.summary.uniqueOutfitsPossible} bộ
                      </p>
                    </div>
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#596070]">Tiến độ xếp vali</p>
                      <p className="price-num mt-0.5 text-[22px] font-extrabold text-[#141722]">
                        {packedCount}/{plan.summary.totalPieces}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Section 1: Items Already in User's Closet (0đ) */}
                {plan.closetItems?.length > 0 && (
                  <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-heading text-[17px] font-extrabold text-[#141722]">
                          1. Lấy sẵn từ Tủ đồ của bạn ({plan.closetItems.length} món · 0đ)
                        </h3>
                        <p className="text-[12.5px] text-[#596070]">
                          Chạm vào từng món để đánh dấu đã xếp gọn vào vali
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11.5px] font-bold text-emerald-700">
                        Tiết kiệm chi phí tối đa
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {plan.closetItems.map((item: any) => {
                        const checked = !!packedIds[item.id];
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => togglePacked(item.id)}
                            className={`flex items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                              checked
                                ? 'border-emerald-300 bg-emerald-50/50'
                                : 'border-[#E5E7EB] bg-[#FAF9F7] hover:border-[#141722]'
                            }`}
                          >
                            <img
                              src={item.image}
                              alt={item.name}
                              className="h-16 w-13 rounded-lg object-cover bg-white shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                                {item.categoryLabel} · Tủ đồ
                              </p>
                              <p className={`truncate text-[13.5px] font-bold ${checked ? 'line-through text-[#6B7280]' : 'text-[#141722]'}`}>
                                {item.name.replace(' (Đồ của tôi)', '')}
                              </p>
                              <p className="truncate text-[11.5px] text-[#596070]">{item.reason}</p>
                            </div>
                            <span
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                                checked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-[#D4D4D8] bg-white'
                              }`}
                            >
                              {checked && <Check className="h-3.5 w-3.5" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Section 2: Missing FITMATE Pieces to Complete the Suitcase */}
                <div className="rounded-2xl border border-[#141722] bg-white p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-heading text-[17px] font-extrabold text-[#141722]">
                        {plan.closetItems?.length > 0 ? '2. ' : ''}Gợi ý mua bù tại FITMATE ({plan.missingItems?.length || 0} món)
                      </h3>
                      <p className="text-[12.5px] text-[#596070]">
                        Những mảnh ghép còn thiếu để chuẩn thời tiết {plan.destination.name} — giao tận nơi trước chuyến đi
                      </p>
                    </div>
                    {plan.summary.comboDiscountPct > 0 && (
                      <span className="rounded-full bg-[#EEF3FF] px-3 py-1 text-[11.5px] font-extrabold text-[#2F45C5]">
                        Ưu đãi gói vali -{plan.summary.comboDiscountPct}%
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {(plan.missingItems || []).map((item: any) => {
                      const chosenSz = selectedSizes[item.id] || item.recommendedSize || 'M';
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <Link to={`/product/${item.productId || item.id}`} className="shrink-0">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-20 w-16 rounded-lg object-cover bg-white"
                              />
                            </Link>
                            <div className="min-w-0 space-y-0.5">
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                                {item.categoryLabel} · {item.colorLabel}
                              </span>
                              <Link
                                to={`/product/${item.productId || item.id}`}
                                className="block truncate text-[14px] font-bold text-[#141722] hover:text-[#2F45C5]"
                              >
                                {item.name}
                              </Link>
                              <p className="text-[12px] text-[#596070]">{item.reason}</p>
                              <p className="price-num text-[14px] font-extrabold text-[#141722]">
                                {formatVnd(item.price)}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {item.variants?.length > 0 && (
                              <div className="flex items-center gap-1">
                                {item.variants.slice(0, 5).map((v: any) => {
                                  const oos = v.stock <= 0;
                                  const sel = chosenSz === v.size;
                                  return (
                                    <button
                                      key={v.size}
                                      type="button"
                                      disabled={oos}
                                      onClick={() => setSelectedSizes((prev) => ({ ...prev, [item.id]: v.size }))}
                                      className={`h-8 min-w-[32px] rounded-lg px-2 text-[11.5px] font-bold transition ${
                                        oos
                                          ? 'cursor-not-allowed bg-[#F3F4F6] text-[#B4B9C7] line-through'
                                          : sel
                                          ? 'bg-[#141722] text-white cursor-pointer'
                                          : 'border border-[#D4D4D8] bg-white text-[#141722] hover:border-[#141722] cursor-pointer'
                                      }`}
                                    >
                                      {v.size}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => handleAddSingleMissing(item)}
                              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#2F45C5] px-3.5 text-[12px] font-bold text-white hover:bg-[#141722] transition cursor-pointer"
                            >
                              + Giỏ
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {plan.missingItems?.length > 0 && (
                    <div className="flex flex-col gap-3 border-t border-[#F1F2F6] pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-[12px] text-[#596070]">
                          Tổng {plan.missingItems.length} món cần mua bù{' '}
                          {plan.summary.comboDiscountPct > 0 ? `(dự kiến giảm ${plan.summary.comboDiscountPct}% khi áp mã OUTFITCOMBO)` : ''}
                        </p>
                        <div className="flex items-baseline gap-2">
                          <span className="price-num text-[20px] font-extrabold text-[#2F45C5]">
                            {formatVnd(plan.summary.missingFinalTotal)}
                          </span>
                          {plan.summary.missingDiscountVnd > 0 && (
                            <span className="price-num text-[13px] text-[#8E95A9] line-through">
                              {formatVnd(plan.summary.missingSubtotal)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleAddAllMissing}
                          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#141722] px-5 text-[13.5px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                        >
                          <ShoppingBag className="h-4 w-4" />
                          <span>Thêm tất cả món thiếu vào giỏ</span>
                        </button>
                        {tryOnIds.length > 0 && (
                          <Link
                            to={`/fitting-room?mode=ai-photo&items=${encodeURIComponent(tryOnIds.join(','))}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-4 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition"
                          >
                            <Sparkles className="h-4 w-4 text-[#2F45C5]" />
                            <span>Thử cả vali</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Section 3: Day-by-Day Outfit Rotation Schedule */}
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4.5 w-4.5 text-[#2F45C5]" />
                    <h3 className="font-heading text-[17px] font-extrabold text-[#141722]">
                      Lịch mặc xoay vòng từng ngày ({plan.days} ngày · không lặp bộ)
                    </h3>
                  </div>

                  <div className="divide-y divide-[#F1F2F6]">
                    {(plan.itinerary || []).map((day: any) => (
                      <div key={day.day} className="py-4 first:pt-1 last:pb-0 space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h4 className="font-heading text-[15px] font-extrabold text-[#141722]">{day.title}</h4>
                          <span className="text-[12px] text-[#596070]">{day.note}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {(day.items || []).map((item: any, idx: number) => (
                            <div
                              key={`${day.day}-${item.id}-${idx}`}
                              className="flex items-center gap-2.5 rounded-xl border border-[#ECEEF4] bg-[#FAF9F7] p-2"
                            >
                              <img
                                src={item.image}
                                alt={item.name}
                                className="h-12 w-10 rounded-md object-cover bg-white shrink-0"
                              />
                              <div className="min-w-0">
                                <span
                                  className={`block text-[10px] font-extrabold uppercase ${
                                    item.source === 'closet' ? 'text-emerald-700' : 'text-[#2F45C5]'
                                  }`}
                                >
                                  {item.source === 'closet' ? 'Tủ đồ' : 'Mua bù'}
                                </span>
                                <p className="truncate text-[12px] font-semibold text-[#141722]">
                                  {item.name.replace(' (Đồ của tôi)', '')}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Section 4: Destination Packing Tips */}
                <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-2.5">
                  <div className="flex items-center gap-2 text-[14px] font-extrabold text-[#141722]">
                    <Luggage className="h-4 w-4 text-[#2F45C5]" />
                    <span>Mẹo xếp vali chuẩn cho {plan.destination.name}</span>
                  </div>
                  <ul className="space-y-1.5 text-[13.5px] text-[#374151]">
                    {(plan.destination.packingTips || []).map((tip: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
