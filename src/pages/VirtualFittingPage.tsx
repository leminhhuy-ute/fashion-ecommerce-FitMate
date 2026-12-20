import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Wand2,
  Camera,
  ShoppingBag,
  X,
  Search,
  Sparkles,
  Shuffle,
  Check,
  ArrowRight,
  Bookmark,
  Share2,
  QrCode,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api, formatVnd } from '../lib/api';
import type { Product, ClosetItem } from '../types';

const AiPhotoTryOnStudio = React.lazy(() => import('../components/AiPhotoTryOnStudio'));
const CameraTryOnStudio = React.lazy(() => import('../components/CameraTryOnStudio'));

const SLOTS: Array<{ key: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory'; label: string }> = [
  { key: 'top', label: 'Áo' },
  { key: 'outerwear', label: 'Áo khoác' },
  { key: 'bottom', label: 'Quần' },
  { key: 'footwear', label: 'Giày' },
  { key: 'accessory', label: 'Phụ kiện' },
];

const QUICK_OUTFIT_PRESETS = [
  { label: 'Nam Smart Casual', gender: 'nam' as const, topId: 'prod-01', bottomId: 'prod-79', shoeId: 'prod-106', accId: 'prod-112' },
  { label: 'Nam Streetwear', gender: 'nam' as const, topId: 'prod-25', outerwearId: 'prod-66', bottomId: 'prod-68', shoeId: 'prod-105' },
  { label: 'Nữ Atelier Thanh Lịch', gender: 'nu' as const, topId: 'prod-37', bottomId: 'prod-100', shoeId: 'prod-109', accId: 'prod-04' },
  { label: 'Nữ Dạo Phố', gender: 'nu' as const, topId: 'prod-48', bottomId: 'prod-72', shoeId: 'prod-109' },
];

export function VirtualFittingPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { products, closet, user, openAuthModal, fittingSelection, setFittingSelection, loadOutfitIntoFitting, addToCart, addManyToCart, notify } = useApp();

  const [mode, setMode] = useState<'ai-photo' | 'camera'>(
    searchParams.get('mode') === 'camera' ? 'camera' : 'ai-photo'
  );
  const [autoTryOnMount, setAutoTryOnMount] = useState<boolean>(searchParams.get('autoTry') === '1');
  const [activeSlot, setActiveSlot] = useState<'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory'>('top');
  const [genderFilter, setGenderFilter] = useState<'all' | 'nam' | 'nu'>('all');
  const [sourceFilter, setSourceFilter] = useState<'shop' | 'closet'>('shop');
  const [pickerSearch, setPickerSearch] = useState('');
  const [itemSizes, setItemSizes] = useState<Record<string, string>>({});
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);

  useEffect(() => {
    const param = searchParams.get('mode');
    if (param === 'camera') setMode('camera');
    else if (param === 'ai-photo') setMode('ai-photo');
    if (searchParams.get('autoTry') === '1') setAutoTryOnMount(true);
  }, [searchParams]);

  // Support shareable outfit links: /fitting-room?items=prod-02,prod-69
  useEffect(() => {
    const itemsParam = searchParams.get('items');
    if (!itemsParam || products.length === 0) return;
    const ids = itemsParam.split(',').map((s) => s.trim()).filter(Boolean);
    const matched = ids
      .map((id) => products.find((p) => p.id === id))
      .filter((x): x is Product => Boolean(x));
    if (matched.length > 0) {
      loadOutfitIntoFitting(matched);
    }
  }, [searchParams, products, loadOutfitIntoFitting]);

  const switchMode = (next: 'ai-photo' | 'camera') => {
    setMode(next);
    setSearchParams({ mode: next }, { replace: true });
    if (next === 'ai-photo') api.trackTelemetry('tryon_ai_photo');
  };

  const applyPresetOutfit = (preset: (typeof QUICK_OUTFIT_PRESETS)[number]) => {
    setGenderFilter(preset.gender);
    const ids = [preset.topId, (preset as any).outerwearId, preset.bottomId, preset.shoeId, (preset as any).accId].filter(Boolean);
    const items = ids
      .map((id) => products.find((p) => p.id === id))
      .filter((x): x is Product => Boolean(x));
    loadOutfitIntoFitting(items);
    notify(`Đang mặc thử bộ "${preset.label}"!`);
  };

  const handleRandomShuffleOutfit = () => {
    const pool = products.filter(
      (p) => p.inStock && (genderFilter === 'all' || p.gender === genderFilter || p.gender === 'unisex')
    );
    const tops = pool.filter((p) => p.category === 'top');
    const bottoms = pool.filter((p) => p.category === 'bottom');
    const chosen: Product[] = [];
    if (tops.length) chosen.push(tops[Math.floor(Math.random() * tops.length)]);
    if (bottoms.length) chosen.push(bottoms[Math.floor(Math.random() * bottoms.length)]);
    if (chosen.length) {
      loadOutfitIntoFitting(chosen);
      notify('Đã phối ngẫu nhiên 1 bộ mới — đang mặc thử ngay!');
    }
  };

  const slotItems: Array<Product | ClosetItem> = useMemo(() => {
    let base: Array<Product | ClosetItem> =
      sourceFilter === 'shop'
        ? products.filter(
            (p) =>
              p.category === activeSlot &&
              p.inStock &&
              (genderFilter === 'all' || p.gender === genderFilter || p.gender === 'unisex')
          )
        : closet.filter((c) => c.category === activeSlot);
    // Prioritize exact gender matches (e.g. Women's FITMATE ATELIER first when 'Nữ' is active)
    if (sourceFilter === 'shop' && genderFilter !== 'all') {
      base = [...base].sort((a, b) => {
        const aExact = (a as Product).gender === genderFilter ? 0 : 1;
        const bExact = (b as Product).gender === genderFilter ? 0 : 1;
        return aExact - bExact;
      });
    }
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((it) => `${it.name} ${(it as Product).brand || ''} ${it.colorLabel}`.toLowerCase().includes(q));
  }, [sourceFilter, products, closet, activeSlot, genderFilter, pickerSearch]);

  const wornShopItems: Product[] = Object.values(fittingSelection)
    .filter((it): it is Product => Boolean(it && 'price' in it && (it as Product).inStock))
    .filter((p, idx, arr) => arr.findIndex((x) => x.id === p.id) === idx);

  const totalShopPrice = wornShopItems.reduce((sum, p) => sum + p.price, 0);
  const comboDiscountPreview = wornShopItems.length >= 2 ? Math.round(totalShopPrice * 0.12) : 0;

  const primaryGarment =
    fittingSelection.outerwear ||
    fittingSelection.top ||
    fittingSelection.bottom ||
    products.find((p) => p.id === 'prod-01') ||
    null;

  const getSizeForItem = (p: Product) => {
    if (itemSizes[p.id]) return itemSizes[p.id];
    const avail = p.variants?.find((v) => v.stock > 0);
    return avail?.size || 'M';
  };

  const handleAddAllWornToCart = () => {
    if (wornShopItems.length === 0) return;
    if (wornShopItems.length === 1) {
      addToCart(wornShopItems[0], getSizeForItem(wornShopItems[0]), 1, 'virtual-fitting');
      return;
    }
    addManyToCart(wornShopItems, 'virtual-fitting');
  };

  return (
    <div className="bg-white min-h-screen pb-20">
      <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-10 space-y-6">
        {/* Clean Editorial Header (No noisy eyebrow pill) */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="editorial-display text-[30px] sm:text-[38px] font-extrabold text-[#141722]">
              Phòng Thử Đồ Trực Tuyến
            </h1>
            <p className="mt-1.5 max-w-[560px] text-[14.5px] text-[#5C6274]">
              Chọn Áo, Áo khoác hoặc Quần bên cạnh để ướm trực tiếp lên ảnh mẫu hoặc ảnh cá nhân, chọn đúng size và thêm cả bộ vào giỏ.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start">
            <div className="flex items-center gap-1 rounded-full bg-[#F4F5F7] p-1">
              <button
                type="button"
                onClick={() => switchMode('ai-photo')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 sm:px-4 text-[12.5px] sm:text-[13px] font-bold transition cursor-pointer ${
                  mode === 'ai-photo' ? 'bg-[#141722] text-white' : 'text-[#5C6274] hover:text-[#141722]'
                }`}
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                <span>Ghép ảnh AI</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('camera')}
                className={`inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 sm:px-4 text-[12.5px] sm:text-[13px] font-bold transition cursor-pointer ${
                  mode === 'camera' ? 'bg-[#141722] text-white' : 'text-[#5C6274] hover:text-[#141722]'
                }`}
              >
                <Camera className="h-3.5 w-3.5 shrink-0" />
                <span>Camera Live AR</span>
              </button>
            </div>

            <Link
              to="/stylist"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#2F45C5]" />
              <span>Gợi ý Phối đồ</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Clean 2-Column Studio */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 items-start">
          {/* LEFT: Sticky Try-On Mirror */}
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <Suspense
              fallback={
                <div className="flex h-[540px] items-center justify-center rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] text-[14px] font-semibold text-[#5C6274]">
                  Đang mở Phòng thử đồ FITMATE...
                </div>
              }
            >
              {mode === 'ai-photo' ? (
                <AiPhotoTryOnStudio
                  selection={fittingSelection}
                  capturedPersonPhoto={capturedPhoto}
                  onClearCapturedPhoto={() => setCapturedPhoto(null)}
                  onSwitchToCamera={() => switchMode('camera')}
                  autoTryOnMount={autoTryOnMount}
                  onAutoTryConsumed={() => setAutoTryOnMount(false)}
                />
              ) : (
                <CameraTryOnStudio
                  selection={fittingSelection}
                  activeGarment={primaryGarment}
                  quickProducts={products.filter(
                    (p) =>
                      p.inStock &&
                      (genderFilter === 'all' || p.gender === genderFilter || p.gender === 'unisex')
                  )}
                  onQuickSelectProduct={(prod) => {
                    const slotKey = prod.category as keyof typeof fittingSelection;
                    setFittingSelection((prev) => ({
                      ...prev,
                      [slotKey]: prev[slotKey]?.id === prod.id ? null : prod,
                    }));
                  }}
                  onSendSnapshotToAi={(photoDataUrl) => {
                    setCapturedPhoto(photoDataUrl);
                    switchMode('ai-photo');
                  }}
                />
              )}
            </Suspense>
          </div>

          {/* RIGHT: Visual Garment Wardrobe + Instant Checkout Summary */}
          <div className="lg:col-span-6 space-y-5">
            {/* 1-Tap Quick Outfits + Shuffle */}
            <div className="flex flex-wrap items-center gap-2">
              {QUICK_OUTFIT_PRESETS.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => applyPresetOutfit(pr)}
                  className="rounded-full border border-[#E5E7EB] bg-[#F8F9FB] px-3.5 py-1.5 text-[12.5px] font-bold text-[#141722] hover:border-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                >
                  {pr.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleRandomShuffleOutfit}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#141722] bg-white px-3.5 py-1.5 text-[12.5px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Thử ngẫu nhiên</span>
              </button>
            </div>

            {/* Visual Garment Picker Box */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-5 space-y-4">
              {/* Slot Tabs + Gender Filter */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {SLOTS.map((s) => {
                    const hasWorn = Boolean(fittingSelection[s.key]);
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setActiveSlot(s.key)}
                        className={`relative inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-bold transition cursor-pointer ${
                          activeSlot === s.key
                            ? 'bg-[#141722] text-white'
                            : 'bg-[#F4F5F7] text-[#4B5563] hover:text-[#141722]'
                        }`}
                      >
                        <span>{s.label}</span>
                        {hasWorn && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              activeSlot === s.key ? 'bg-emerald-400' : 'bg-[#2F45C5]'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex rounded-full bg-[#F4F5F7] p-0.5 text-[11.5px] font-bold">
                    {[
                      { k: 'all' as const, l: 'Tất cả' },
                      { k: 'nam' as const, l: 'Nam' },
                      { k: 'nu' as const, l: 'Nữ' },
                    ].map((g) => (
                      <button
                        key={g.k}
                        type="button"
                        onClick={() => setGenderFilter(g.k)}
                        className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                          genderFilter === g.k ? 'bg-white text-[#141722] shadow-2xs' : 'text-[#5C6274]'
                        }`}
                      >
                        {g.l}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setSourceFilter((s) => (s === 'shop' ? 'closet' : 'shop'))}
                    className={`rounded-full border px-3 py-1 text-[11.5px] font-bold transition cursor-pointer ${
                      sourceFilter === 'closet'
                        ? 'border-[#2F45C5] bg-[#EEF3FF] text-[#2F45C5]'
                        : 'border-[#E5E7EB] bg-white text-[#4B5563] hover:border-[#141722]'
                    }`}
                  >
                    {sourceFilter === 'closet' ? `Tủ đồ (${closet.length})` : 'Tủ của tôi'}
                  </button>
                </div>
              </div>

              {/* Clean Search Pill */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E95A9]" />
                <input
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Tìm nhanh áo sơ mi, áo khoác, quần âu, màu sắc..."
                  className="h-10 w-full rounded-full border border-[#E5E7EB] bg-[#F8F9FB] pl-10 pr-4 text-[13px] text-[#141722] focus:border-[#141722] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Crisp 3-Column Visual Portrait Garment Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
                {slotItems.map((item) => {
                  const isSelected = fittingSelection[activeSlot]?.id === item.id;
                  const isShop = 'price' in item;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setFittingSelection((prev) => ({
                          ...prev,
                          [activeSlot]: isSelected ? null : item,
                        }))
                      }
                      className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-2 border-[#2F45C5] bg-[#F8FAFF]'
                          : 'border-[#E5E7EB] bg-white hover:border-[#141722]'
                      }`}
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F4F4F4]">
                        <img
                          src={item.image}
                          alt={item.name}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {isSelected && (
                          <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#2F45C5] text-white shadow">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>
                      <div className="p-2.5 space-y-0.5">
                        <p className="truncate text-[12px] font-semibold text-[#141722]">
                          {item.name.replace(' (Đồ của tôi)', '')}
                        </p>
                        <p className="price-num text-[12px] font-extrabold text-[#2F45C5]">
                          {isShop ? formatVnd((item as Product).price) : 'Đồ sẵn có · 0đ'}
                        </p>
                      </div>
                    </button>
                  );
                })}
                {slotItems.length === 0 && (
                  <p className="col-span-full py-10 text-center text-[13px] text-[#6B7280]">
                    Không tìm thấy mẫu phù hợp trong mục này.
                  </p>
                )}
              </div>
            </div>

            {/* Worn Set Checkout Bar (with Inline Size Picker for Every Item!) */}
            <div className="rounded-2xl border border-[#E5E7EB] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-[16px] font-extrabold text-[#141722]">
                  Bộ đang mặc thử ({wornShopItems.length} món FITMATE)
                </h2>
                {comboDiscountPreview > 0 && (
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                    Giảm tự động 5% · Mã OUTFITCOMBO giảm 12%
                  </span>
                )}
              </div>

              <div className="space-y-2.5">
                {SLOTS.map((slot) => {
                  const worn = fittingSelection[slot.key];
                  if (!worn) return null;
                  const isShop = 'price' in worn;
                  const prod = isShop ? (worn as Product) : null;
                  const chosenSz = prod ? getSizeForItem(prod) : null;

                  return (
                    <div
                      key={slot.key}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8F9FB] p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <img
                          src={worn.image}
                          alt={worn.name}
                          className="h-13 w-10 rounded-lg object-cover bg-white shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[#141722]">
                            {worn.name.replace(' (Đồ của tôi)', '')}
                          </p>
                          <p className="price-num text-[12.5px] font-bold text-[#2F45C5]">
                            {prod ? formatVnd(prod.price) : 'Đồ sẵn có · 0đ'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {prod && prod.variants?.length > 0 && (
                          <div className="flex items-center gap-1">
                            {prod.variants.slice(0, 5).map((v) => {
                              const oos = v.stock <= 0;
                              const sel = chosenSz === v.size;
                              return (
                                <button
                                  key={v.size}
                                  type="button"
                                  disabled={oos}
                                  onClick={() => setItemSizes((prev) => ({ ...prev, [prod.id]: v.size }))}
                                  className={`min-w-[28px] rounded px-1.5 py-1 text-[11px] font-bold transition ${
                                    oos
                                      ? 'bg-[#ECEEF3] text-[#B0B6C6] line-through cursor-not-allowed'
                                      : sel
                                      ? 'bg-[#141722] text-white cursor-pointer'
                                      : 'border border-[#D4D4D8] bg-white text-[#374151] hover:border-[#141722] cursor-pointer'
                                  }`}
                                >
                                  {v.size}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {prod && (
                          <button
                            type="button"
                            onClick={() => addToCart(prod, chosenSz || 'M', 1, 'virtual-fitting')}
                            className="rounded-full border border-[#141722] bg-white px-2.5 py-1 text-[11.5px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                          >
                            + Giỏ
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setFittingSelection((prev) => ({ ...prev, [slot.key]: null }))}
                          className="p-1 text-[#6B7280] hover:text-red-600 cursor-pointer"
                          aria-label={`Tháo ${worn.name}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {Object.values(fittingSelection).every((v) => !v) && (
                  <p className="py-4 text-center text-[13px] text-[#6B7280]">
                    Chạm chọn món đồ ở trên hoặc bấm một Bộ phối nhanh để bắt đầu thử đồ!
                  </p>
                )}
              </div>

              {wornShopItems.length > 0 && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleAddAllWornToCart}
                    className="btn-primary flex w-full items-center justify-center gap-2 text-[14px] cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>
                      {wornShopItems.length > 1
                        ? `Thêm cả bộ ${wornShopItems.length} món vào giỏ (${formatVnd(totalShopPrice)})`
                        : `Thêm vào giỏ hàng (${formatVnd(totalShopPrice)})`}
                    </span>
                  </button>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!user) {
                          notify('Vui lòng đăng nhập FitClub để lưu bộ thử đồ vào Sổ Tay!', 'info');
                          openAuthModal('login');
                          return;
                        }
                        try {
                          await api.saveOutfit({
                            title: `Bộ thử FITMATE (${wornShopItems.length} món)`,
                            occasion: 'Phòng thử đồ',
                            itemIds: wornShopItems.map((p) => p.id),
                            notes: wornShopItems.map((p) => p.name).join(' + '),
                          });
                          notify('Đã lưu bộ này vào Sổ Tay Phối Đồ trong Tài khoản!');
                        } catch (err: any) {
                          notify(err.message || 'Không thể lưu bộ phối.', 'warning');
                        }
                      }}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-2.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
                    >
                      <Bookmark className="h-3.5 w-3.5 text-[#2F45C5] shrink-0" />
                      <span className="truncate">Lưu Sổ Tay</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const idsA = wornShopItems.map((p) => p.id);
                          const altTop = products.find((p) => p.category === 'top' && !idsA.includes(p.id) && p.variants.some((v) => v.stock > 0));
                          const altBottom = products.find((p) => p.category === 'bottom' && !idsA.includes(p.id) && p.variants.some((v) => v.stock > 0));
                          const altOuter = products.find((p) => p.category === 'outerwear' && !idsA.includes(p.id) && p.variants.some((v) => v.stock > 0));
                          const idsB = [altTop?.id, altBottom?.id, altOuter?.id].filter(Boolean) as string[];
                          const res = await api.createPoll({
                            question: 'Mình đang thử bộ này trên Phòng Thử Đồ FitMate — nên chốt Bộ A hay đổi sang Bộ B?',
                            occasion: 'Phòng Thử Đồ Online',
                            creatorName: user?.name || 'Thành viên FitMate',
                            optionALabel: 'Bộ A · Bộ mình đang mặc thử',
                            optionAItemIds: idsA,
                            optionBLabel: 'Bộ B · Gợi ý phối đối chiếu',
                            optionBItemIds: idsB.length ? idsB : idsA,
                          });
                          notify('Đã xuất mã QR bình chọn trực tiếp cho bộ đồ đang thử!');
                          navigate(`/poll/${res.poll.id}`);
                        } catch (err: any) {
                          notify(err.message || 'Không thể tạo bình chọn QR.', 'warning');
                        }
                      }}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#2F45C5] bg-[#F8FAFF] px-2.5 text-[12px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                    >
                      <QrCode className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Hỏi bạn QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const shareUrl = `${window.location.origin}/fitting-room?mode=ai-photo&items=${encodeURIComponent(
                          wornShopItems.map((p) => p.id).join(',')
                        )}`;
                        navigator.clipboard?.writeText(shareUrl).catch(() => {});
                        notify('Đã sao chép link chia sẻ bộ phối! Gửi cho bạn bè xem ngay.');
                      }}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#D4D4D8] bg-white px-2.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5 text-[#2F45C5] shrink-0" />
                      <span className="truncate">Chia sẻ link</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
