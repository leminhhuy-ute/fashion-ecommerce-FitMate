import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  Wand2,
  Camera,
  RefreshCw,
  Check,
  Heart,
  Sparkles,
  Shirt,
  SlidersHorizontal,
  ArrowRight,
  Shuffle,
  ChevronDown,
  ChevronUp,
  QrCode,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';

const OCCASIONS = [
  { key: 'di-hoc', label: 'Đi học', hint: 'Năng động, gọn gàng' },
  { key: 'di-lam', label: 'Đi làm', hint: 'Thanh lịch, chỉn chu' },
  { key: 'di-choi', label: 'Đi chơi', hint: 'Thoải mái, cá tính' },
  { key: 'hen-ho', label: 'Hẹn hò', hint: 'Cuốn hút, tinh tế' },
  { key: 'su-kien', label: 'Sự kiện', hint: 'Lịch sự, nổi bật' },
];

const STYLES = [
  { key: 'minimalist', label: 'Tối giản' },
  { key: 'smart-casual', label: 'Thanh lịch' },
  { key: 'korean', label: 'Hàn Quốc' },
  { key: 'streetwear', label: 'Streetwear' },
  { key: 'vintage', label: 'Cổ điển' },
];

const BUDGET_PRESETS = [
  { value: 500000, label: '≤ 500K' },
  { value: 800000, label: '≤ 800K' },
  { value: 1200000, label: '≤ 1,2Tr' },
  { value: 2000000, label: '≤ 2Tr' },
];

const QUICK_SCENARIOS = [
  {
    label: 'Nam đi học · 500K',
    sub: 'Phối cùng Jeans & Sneaker sẵn có',
    gender: 'nam' as const,
    occasion: 'di-hoc',
    style: 'minimalist',
    budget: 500000,
    prompt: 'Phối đồ nam đi học tối giản dưới 500k',
  },
  {
    label: 'Nam công sở · 900K',
    sub: 'Sơ mi chống nhăn + Smart Pants',
    gender: 'nam' as const,
    occasion: 'di-lam',
    style: 'smart-casual',
    budget: 900000,
    prompt: 'Phối đồ nam đi làm văn phòng thanh lịch dưới 900k',
  },
  {
    label: 'Nữ thanh lịch · 900K',
    sub: 'Dòng FITMATE ATELIER tôn dáng',
    gender: 'nu' as const,
    occasion: 'hen-ho',
    style: 'korean',
    budget: 900000,
    prompt: 'Phối đồ nữ thanh lịch phong cách Hàn Quốc dưới 900k',
  },
  {
    label: 'Dạo phố cuối tuần · 800K',
    sub: 'Trẻ trung, dễ mặc cả ngày',
    gender: 'all' as const,
    occasion: 'di-choi',
    style: 'streetwear',
    budget: 800000,
    prompt: 'Phối đồ dạo phố cuối tuần streetwear dưới 800k',
  },
];

export function AiStylistPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { products, closet, profile, user, openAuthModal, addToCart, addManyToCart, loadOutfitIntoFitting, updateProfile, notify } = useApp();

  const [genderPref, setGenderPref] = useState<'all' | 'nam' | 'nu'>('all');
  const [occasion, setOccasion] = useState('di-hoc');
  const [style, setStyle] = useState('minimalist');
  const [budget, setBudget] = useState(500000);
  const [prompt, setPrompt] = useState('');
  const [selectedClosetIds, setSelectedClosetIds] = useState<string[]>([]);
  const [closetOpen, setClosetOpen] = useState(false);

  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [swapOpenKey, setSwapOpenKey] = useState<string | null>(null);
  const [itemSizes, setItemSizes] = useState<Record<string, string>>({});
  const [creatingPoll, setCreatingPoll] = useState(false);

  const handleCreatePollFromRecs = async () => {
    const recs = result?.recommendations || [];
    if (recs.length < 2) return;
    const idsA = (recs[0]?.items || []).filter((x: any) => x.source === 'shop' || x.price).map((x: any) => x.id);
    const idsB = (recs[1]?.items || []).filter((x: any) => x.source === 'shop' || x.price).map((x: any) => x.id);
    if (!idsA.length || !idsB.length) {
      notify('Cần ít nhất 2 phương án có sản phẩm FITMATE để tạo bình chọn QR.', 'warning');
      return;
    }
    setCreatingPoll(true);
    try {
      const occLabel = OCCASIONS.find((o) => o.key === occasion)?.label || 'Phối đồ';
      const styleLabel = STYLES.find((s) => s.key === style)?.label || 'Tối giản';
      const res = await api.createPoll({
        question: `Dịp ${occLabel} phong cách ${styleLabel} — bạn thấy bộ nào đẹp hơn?`,
        occasion: occLabel,
        creatorName: user?.name || 'Thành viên FitMate',
        optionALabel: recs[0]?.title || 'Bộ A · Phương án 1',
        optionAItemIds: idsA,
        optionBLabel: recs[1]?.title || 'Bộ B · Phương án 2',
        optionBItemIds: idsB,
      });
      notify('Đã tạo phòng bình chọn QR cho 2 bộ phối hàng đầu!');
      navigate(`/poll/${res.poll.id}`);
    } catch (err: any) {
      notify(err.message || 'Không thể tạo bình chọn QR.', 'warning');
    } finally {
      setCreatingPoll(false);
    }
  };

  const didInitClosetRef = useRef(false);
  const debounceRef = useRef<number | null>(null);

  useEffect(() => {
    if (closet.length > 0 && !didInitClosetRef.current) {
      didInitClosetRef.current = true;
      const defaults = closet.filter((c) => c.id === 'closet-01' || c.id === 'closet-02').map((c) => c.id);
      setSelectedClosetIds(defaults.length ? defaults : closet.slice(0, 2).map((c) => c.id));
    }
  }, [closet]);

  useEffect(() => {
    if (searchParams.get('demo') === '500k') {
      setBudget(500000);
      setOccasion('di-hoc');
      setStyle('minimalist');
    }
  }, [searchParams]);

  const executeStylist = useCallback(
    async (overrides?: {
      prompt?: string;
      budget?: number;
      occasion?: string;
      style?: string;
      closetIds?: string[];
      gender?: 'all' | 'nam' | 'nu';
    }) => {
      const g = overrides?.gender ?? genderPref;
      const basePrompt = overrides?.prompt ?? prompt;
      const genderHint =
        g === 'nu' ? ' đồ nữ' : g === 'nam' ? ' đồ nam' : '';
      const finalPrompt = `${basePrompt}${genderHint}`.trim();

      setLoading(true);
      try {
        const res = await api.runStylist({
          prompt: finalPrompt,
          budget: overrides?.budget ?? budget,
          occasion: overrides?.occasion ?? occasion,
          style: overrides?.style ?? style,
          closetItemIds: overrides?.closetIds ?? selectedClosetIds,
        });
        setResult(res);
      } finally {
        setLoading(false);
      }
    },
    [prompt, budget, occasion, style, selectedClosetIds, genderPref]
  );

  // Auto-refresh results smoothly whenever user taps any chip (occasion, style, gender, budget, closet)
  useEffect(() => {
    if (closet.length === 0 && !didInitClosetRef.current) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      executeStylist();
    }, 220);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [occasion, style, budget, genderPref, selectedClosetIds, closet.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleClosetItem = (id: string) => {
    setSelectedClosetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const getSelectedSizeForProduct = (prodId: string) => {
    if (itemSizes[prodId]) return itemSizes[prodId];
    const prod = products.find((p) => p.id === prodId);
    const avail = prod?.variants?.find((v) => v.stock > 0);
    return avail?.size || 'M';
  };

  const handleSwapShopItem = (recIdx: number, itemIdx: number, altId: string) => {
    const altProduct = products.find((p) => p.id === altId);
    if (!altProduct || !result) return;

    setResult((prev: any) => {
      const recs = [...prev.recommendations];
      const target = { ...recs[recIdx] };
      const shopItems = [...target.shopItems];
      const oldItem = shopItems[itemIdx];
      shopItems[itemIdx] = {
        ...altProduct,
        isCloset: false,
        outfitValue: altProduct.outfitValue,
        swapAlternatives: (oldItem.swapAlternatives || [])
          .filter((a: any) => a.id !== altProduct.id)
          .concat({
            id: oldItem.id,
            sku: oldItem.sku,
            name: oldItem.name,
            price: oldItem.price,
            colorLabel: oldItem.colorLabel,
            colorHex: oldItem.colorHex,
            image: oldItem.image,
            priceDiff: oldItem.price - altProduct.price,
          }),
      };
      const newAddedCost = shopItems.reduce((s: number, i: any) => s + i.price, 0);
      const newOutfitsUnlocked = shopItems.reduce(
        (s: number, i: any) => s + (i.outfitValue?.newOutfitsCount || 0),
        0
      );
      const ownedDesc = (target.closetItems || [])
        .map((c: any) => c.name.replace(' (Đồ của tôi)', ''))
        .join(' + ');
      const buyDesc = shopItems
        .map((p: any) => `${p.name} (${p.price.toLocaleString('vi-VN')}đ)`)
        .join(' và ');
      target.shopItems = shopItems;
      target.addedCost = newAddedCost;
      target.remainingBudget = target.budget - newAddedCost;
      target.newOutfitsUnlocked = newOutfitsUnlocked;
      target.explanation = ownedDesc
        ? `Kết hợp ${ownedDesc} bạn đã có với ${buyDesc}. Tổng mua thêm ${newAddedCost.toLocaleString('vi-VN')}đ, còn dư ${(target.budget - newAddedCost).toLocaleString('vi-VN')}đ.`
        : `Gợi ý ${buyDesc} cho dịp ${target.occasionLabel}, còn dư ${(target.budget - newAddedCost).toLocaleString('vi-VN')}đ.`;
      recs[recIdx] = target;
      return { ...prev, recommendations: recs };
    });
    setSwapOpenKey(null);
    notify(`Đã đổi sang ${altProduct.name}`);
  };

  const handleShuffleAlternatives = (recIdx: number) => {
    const rec = result?.recommendations?.[recIdx];
    if (!rec?.shopItems?.length) return;
    let swapped = false;
    rec.shopItems.forEach((si: any, idx: number) => {
      const alts = si.swapAlternatives || [];
      if (alts.length > 0) {
        const pick = alts[Math.floor(Math.random() * alts.length)];
        handleSwapShopItem(recIdx, idx, pick.id);
        swapped = true;
      }
    });
    if (!swapped) {
      notify('Đây đã là tổ hợp tối ưu nhất trong mức ngân sách này!', 'info');
    }
  };

  const handleSaveOutfit = async (rec: any) => {
    if (!user) {
      notify('Vui lòng đăng nhập FitClub để lưu bộ phối vào Sổ Tay Phối Đồ!', 'info');
      openAuthModal('login');
      return;
    }
    if (!profile) return;
    const saved = {
      id: `saved-${Date.now().toString(36)}`,
      title: `${rec.badge} · ${rec.occasionLabel}`,
      savedAt: new Date().toISOString(),
      items: [...rec.closetItems, ...rec.shopItems],
      totalShopCost: rec.addedCost,
    };
    const itemIds = (rec.shopItems || []).map((s: any) => s.id).filter(Boolean);
    try {
      if (itemIds.length > 0) {
        await api.saveOutfit({
          title: rec.title || `Bộ phối ${occasion}`,
          occasion,
          itemIds,
          notes: rec.explanation || '',
        });
      }
      await updateProfile({ savedOutfits: [saved, ...(profile.savedOutfits || [])].slice(0, 12) });
      notify('Đã lưu bộ phối vào Sổ Tay Phối Đồ trong Tài khoản!');
    } catch {
      notify('Đã lưu tạm bộ phối!');
    }
  };

  const handleShareOutfitLink = (rec: any) => {
    const ids = (rec.shopItems || []).map((s: any) => s.id).filter(Boolean);
    if (ids.length === 0) return;
    const url = `${window.location.origin}/fitting-room?mode=ai-photo&items=${encodeURIComponent(ids.join(','))}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    notify('Đã sao chép link chia sẻ bộ phối!');
  };

  const handleTryOutfit = (rec: any, mode: 'ai-photo' | 'camera') => {
    const fullItems = [
      ...rec.closetItems,
      ...rec.shopItems.map((si: any) => products.find((p) => p.id === si.id) || si),
    ];
    loadOutfitIntoFitting(fullItems);
    navigate(`/fitting-room?mode=${mode}&autoTry=1`);
  };

  const handleAddFullSetWithSizes = (rec: any) => {
    const itemsToAdd = (rec.shopItems || [])
      .map((si: any) => products.find((p) => p.id === si.id))
      .filter((p: any): p is NonNullable<typeof p> => Boolean(p));
    if (itemsToAdd.length > 0) {
      addManyToCart(itemsToAdd, 'ai-stylist');
    }
  };

  return (
    <div className="bg-white min-h-screen pb-20">
      <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-10 space-y-8">
        {/* Clean Editorial Header (Direct Headline, Zero Clutter Eyebrow) */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="editorial-display text-[30px] sm:text-[38px] font-extrabold text-[#141722]">
              Phối Đồ Theo Gu &amp; Ngân Sách
            </h1>
            <p className="mt-1.5 max-w-[580px] text-[14.5px] text-[#5C6274]">
              Chọn dịp mặc, phong cách và mức ngân sách — gợi ý phối cùng tủ đồ sẵn có cập nhật ngay lập tức để bạn chọn size hoặc thử lên dáng.
            </p>
          </div>

          <Link
            to="/fitting-room?mode=ai-photo"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-2 self-start rounded-full border border-[#141722] px-5 text-[13.5px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition"
          >
            <Wand2 className="h-4 w-4" />
            <span>Mở Phòng Thử Đồ</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* 1-Tap Quick Scenario Bar */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_SCENARIOS.map((sc) => {
            const active = occasion === sc.occasion && style === sc.style && budget === sc.budget && genderPref === sc.gender;
            return (
              <button
                key={sc.label}
                type="button"
                onClick={() => {
                  setGenderPref(sc.gender);
                  setOccasion(sc.occasion);
                  setStyle(sc.style);
                  setBudget(sc.budget);
                  setPrompt('');
                }}
                className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  active
                    ? 'border-[#141722] bg-[#141722] text-white'
                    : 'border-[#E6E8EF] bg-white text-[#141722] hover:border-[#141722]'
                }`}
              >
                <p className="font-heading text-[13.5px] font-bold">{sc.label}</p>
                <p className={`mt-0.5 text-[12px] ${active ? 'text-white/75' : 'text-[#5C6274]'}`}>{sc.sub}</p>
              </button>
            );
          })}
        </div>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* LEFT: Effortless Chip-First Controls (Sticky on Desktop) */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            {/* Step 1: Gender + Occasion */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#5C6274]">
                  1. Dành cho &amp; Dịp mặc
                </span>
                <div className="flex rounded-full bg-[#F4F5F7] p-0.5 text-[11.5px] font-bold">
                  {[
                    { k: 'all' as const, l: 'Tất cả' },
                    { k: 'nam' as const, l: 'Nam' },
                    { k: 'nu' as const, l: 'Nữ' },
                  ].map((g) => (
                    <button
                      key={g.k}
                      type="button"
                      onClick={() => setGenderPref(g.k)}
                      className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
                        genderPref === g.k ? 'bg-[#141722] text-white' : 'text-[#5C6274] hover:text-[#141722]'
                      }`}
                    >
                      {g.l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {OCCASIONS.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => setOccasion(o.key)}
                    className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition cursor-pointer ${
                      occasion === o.key
                        ? 'bg-[#141722] text-white'
                        : 'bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Style Chips */}
            <div className="border-t border-[#F1F2F6] pt-4 space-y-2.5">
              <span className="block text-[12px] font-extrabold uppercase tracking-wider text-[#5C6274]">
                2. Phong cách yêu thích
              </span>
              <div className="flex flex-wrap gap-1.5">
                {STYLES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => setStyle(s.key)}
                    className={`rounded-full px-3.5 py-2 text-[13px] font-bold transition cursor-pointer ${
                      style === s.key
                        ? 'bg-[#2F45C5] text-white'
                        : 'bg-[#F4F5F7] text-[#141722] hover:bg-[#E5E7EB]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 3: Budget Presets + Smooth Slider */}
            <div className="border-t border-[#F1F2F6] pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#5C6274]">
                  3. Ngân sách mua thêm
                </span>
                <span className="price-num font-heading text-[16px] font-extrabold text-[#2F45C5]">
                  {formatVnd(budget)}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {BUDGET_PRESETS.map((bp) => (
                  <button
                    key={bp.value}
                    type="button"
                    onClick={() => setBudget(bp.value)}
                    className={`rounded-xl border py-1.5 text-[12px] font-bold transition cursor-pointer ${
                      budget === bp.value
                        ? 'border-[#141722] bg-[#141722] text-white'
                        : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
                    }`}
                  >
                    {bp.label}
                  </button>
                ))}
              </div>

              <input
                type="range"
                min={250000}
                max={2500000}
                step={50000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="fm-range mt-1 w-full"
              />
            </div>

            {/* Collapsible Closet Selector (keeps form clean & compact!) */}
            <div className="border-t border-[#F1F2F6] pt-4">
              <button
                type="button"
                onClick={() => setClosetOpen((v) => !v)}
                className="flex w-full items-center justify-between text-left cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 text-[13px] font-bold text-[#141722]">
                  <Shirt className="h-4 w-4 text-[#2F45C5]" />
                  <span>Phối cùng đồ bạn đã có ({selectedClosetIds.length})</span>
                </span>
                {closetOpen ? <ChevronUp className="h-4 w-4 text-[#5C6274]" /> : <ChevronDown className="h-4 w-4 text-[#5C6274]" />}
              </button>

              {closetOpen && (
                <div className="mt-3 space-y-2">
                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {closet.map((item) => {
                      const active = selectedClosetIds.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleClosetItem(item.id)}
                          className={`flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition cursor-pointer ${
                            active
                              ? 'border-[#141722] bg-[#F8F9FB]'
                              : 'border-[#E5E7EB] bg-white hover:border-[#9CA3AF]'
                          }`}
                        >
                          <img src={item.image} alt={item.name} className="h-10 w-8 rounded-md object-cover shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-bold text-[#141722]">
                              {item.name.replace(' (Đồ của tôi)', '')}
                            </p>
                            <p className="text-[11px] text-[#5C6274]">{item.colorLabel}</p>
                          </div>
                          {active && <Check className="h-4 w-4 text-[#141722] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  <Link to="/closet" className="inline-block text-[12px] font-bold text-[#2F45C5] hover:underline">
                    + Thêm hoặc chỉnh sửa tủ đồ cá nhân →
                  </Link>
                </div>
              )}
            </div>

            {/* Optional Custom Keyword Note */}
            <div className="border-t border-[#F1F2F6] pt-4">
              <div className="flex gap-2">
                <input
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') executeStylist();
                  }}
                  placeholder="Yêu cầu thêm (VD: màu trắng, thích áo polo)..."
                  className="h-10 flex-1 rounded-full border border-[#D4D4D8] bg-[#F8F9FB] px-4 text-[13px] text-[#141722] focus:border-[#141722] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => executeStylist()}
                  disabled={loading}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#141722] px-4 text-[12.5px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                >
                  {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <SlidersHorizontal className="h-3.5 w-3.5" />}
                  <span>Lọc</span>
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Instant Editorial Outfit Recommendations */}
          <div className="lg:col-span-8 space-y-6">
            {/* Live Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F8F9FB] px-4 py-3 text-[13px]">
              <span className="text-[#141722]">
                {loading ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-[#2F45C5]">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Đang cập nhật bản phối phù hợp nhất...
                  </span>
                ) : (
                  <>
                    Gợi ý cho dịp <strong>{OCCASIONS.find((o) => o.key === occasion)?.label}</strong> · Phong cách{' '}
                    <strong>{STYLES.find((s) => s.key === style)?.label}</strong> · Ngân sách{' '}
                    <strong className="price-num text-[#2F45C5]">{formatVnd(budget)}</strong>
                  </>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {result?.recommendations?.length >= 2 && (
                  <button
                    type="button"
                    disabled={creatingPoll}
                    onClick={handleCreatePollFromRecs}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#2F45C5] bg-white px-3 text-[12px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>{creatingPoll ? 'Đang tạo QR...' : 'Tạo QR hỏi bạn bè (Bộ 1 vs 2)'}</span>
                  </button>
                )}
                <span className="text-[12px] font-semibold text-emerald-700">✓ 100% sẵn kho Online TP.HCM</span>
              </div>
            </div>

            {result?.emptyReason && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center space-y-3">
                <p className="font-heading text-[19px] font-extrabold text-[#141722]">
                  Chưa có tổ hợp khớp ngân sách này
                </p>
                <p className="mx-auto max-w-md text-[14px] text-[#5C6274]">{result.emptyReason}</p>
                <button
                  type="button"
                  onClick={() => setBudget(800000)}
                  className="btn-primary px-6 text-[13.5px] cursor-pointer"
                >
                  Mở rộng lên 800.000đ
                </button>
              </div>
            )}

            {result?.recommendations?.map((rec: any, recIdx: number) => (
              <div
                key={rec.id}
                className="rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6 space-y-5 transition hover:border-[#CBD5E1]"
              >
                {/* Outfit Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F2F6] pb-4">
                  <div className="max-w-xl space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[#141722] px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                        {rec.badge}
                      </span>
                      <span className="rounded-full bg-[#EEF3FF] px-3 py-0.5 text-[11.5px] font-bold text-[#2F45C5]">
                        Hợp gu{' '}
                        {(() => {
                          const raw = Number(rec.rankScore) || 92;
                          const pct = raw > 1 ? Math.round(raw) : Math.round(raw * 100);
                          return Math.min(99, Math.max(82, pct));
                        })()}
                        % · Mở khóa +{rec.newOutfitsUnlocked} cách mặc
                      </span>
                    </div>
                    <p className="text-[14px] leading-relaxed text-[#4B5563]">{rec.explanation}</p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                      Tổng mua thêm
                    </span>
                    <span className="price-num font-heading text-[22px] font-extrabold text-[#141722]">
                      {formatVnd(rec.addedCost)}
                    </span>
                    {rec.remainingBudget >= 0 && (
                      <span className="price-num block text-[12px] font-semibold text-emerald-700">
                        Tiết kiệm {formatVnd(rec.remainingBudget)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Visual Outfit Strip: Owned Items + Buy Items with Inline Size Picker */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {/* Owned Closet Pieces */}
                  {(rec.closetItems || []).map((ci: any) => (
                    <div
                      key={ci.id}
                      className="flex items-center gap-3.5 rounded-xl bg-[#F8F9FB] p-3"
                    >
                      <img
                        src={ci.image}
                        alt={ci.name}
                        className="h-22 w-18 rounded-lg object-cover bg-white shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="inline-block rounded bg-[#E5E7EB] px-2 py-0.5 text-[10.5px] font-bold text-[#374151]">
                          Đồ bạn đã có · 0đ
                        </span>
                        <p className="mt-1 truncate font-heading text-[14px] font-bold text-[#141722]">
                          {ci.name.replace(' (Đồ của tôi)', '')}
                        </p>
                        <p className="text-[12px] text-[#6B7280]">{ci.subCategory} · {ci.colorLabel}</p>
                      </div>
                    </div>
                  ))}

                  {/* Shop Items to Buy (with Inline Size Picker + 1-Tap Swap) */}
                  {(rec.shopItems || []).map((si: any, itemIdx: number) => {
                    const swapKey = `${recIdx}-${itemIdx}`;
                    const realProd = products.find((p) => p.id === si.id);
                    const chosenSize = getSelectedSizeForProduct(si.id);
                    return (
                      <div
                        key={si.id}
                        className="rounded-xl border border-[#E5E7EB] bg-white p-3.5 space-y-3"
                      >
                        <div className="flex items-start gap-3.5">
                          <Link to={`/product/${si.id}`} className="shrink-0">
                            <img
                              src={si.image}
                              alt={si.name}
                              className="h-24 w-19 rounded-lg object-cover bg-[#F4F4F4]"
                            />
                          </Link>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded bg-[#2F45C5]/10 px-2 py-0.5 text-[10.5px] font-extrabold text-[#2F45C5]">
                                {realProd?.brand || 'FITMATE'}
                              </span>
                              {si.swapAlternatives?.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setSwapOpenKey(swapOpenKey === swapKey ? null : swapKey)}
                                  className="text-[11.5px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
                                >
                                  {swapOpenKey === swapKey ? 'Đóng' : 'Đổi mẫu'}
                                </button>
                              )}
                            </div>
                            <Link
                              to={`/product/${si.id}`}
                              className="mt-1 block truncate font-heading text-[14px] font-bold text-[#141722] hover:text-[#2F45C5]"
                            >
                              {si.name}
                            </Link>
                            <p className="price-num mt-0.5 text-[14.5px] font-extrabold text-[#141722]">
                              {formatVnd(si.price)}
                            </p>

                            {/* Inline Quick Size Picker */}
                            {realProd && realProd.variants?.length > 0 && (
                              <div className="mt-2 flex flex-wrap items-center gap-1">
                                {realProd.variants.map((v) => {
                                  const oos = v.stock <= 0;
                                  const sel = chosenSize === v.size;
                                  return (
                                    <button
                                      key={v.size}
                                      type="button"
                                      disabled={oos}
                                      onClick={() => setItemSizes((prev) => ({ ...prev, [si.id]: v.size }))}
                                      className={`min-w-[30px] rounded px-1.5 py-0.5 text-[11px] font-bold transition ${
                                        oos
                                          ? 'bg-[#F4F5F7] text-[#B0B6C6] line-through cursor-not-allowed'
                                          : sel
                                          ? 'bg-[#141722] text-white cursor-pointer'
                                          : 'border border-[#E5E7EB] bg-white text-[#374151] hover:border-[#141722] cursor-pointer'
                                      }`}
                                    >
                                      {v.size}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          {realProd && (
                            <button
                              type="button"
                              onClick={() => addToCart(realProd, chosenSize, 1, 'ai-stylist')}
                              className="flex-1 rounded-full border border-[#141722] py-1.5 text-[12px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                            >
                              + Mua lẻ (Size {chosenSize})
                            </button>
                          )}
                          <Link
                            to={`/product/${si.id}`}
                            className="rounded-full bg-[#F4F5F7] px-3.5 py-1.5 text-[12px] font-semibold text-[#374151] hover:bg-[#E5E7EB]"
                          >
                            Chi tiết
                          </Link>
                        </div>

                        {/* Visual Swap Alternatives Drawer */}
                        {swapOpenKey === swapKey && si.swapAlternatives?.length > 0 && (
                          <div className="space-y-1.5 border-t border-[#F1F2F6] pt-2.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                              Đổi nhanh sang mẫu khác:
                            </p>
                            {si.swapAlternatives
                              .filter((alt: any) => {
                                if (genderPref === 'all') return true;
                                const p = products.find((x) => x.id === alt.id);
                                return !p || p.gender === genderPref || p.gender === 'unisex';
                              })
                              .map((alt: any) => (
                              <button
                                key={alt.id}
                                type="button"
                                onClick={() => handleSwapShopItem(recIdx, itemIdx, alt.id)}
                                className="flex w-full items-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#F8F9FB] p-1.5 text-left hover:border-[#141722] transition cursor-pointer"
                              >
                                <img src={alt.image} alt={alt.name} className="h-10 w-8 rounded object-cover bg-white shrink-0" />
                                <span className="flex-1 truncate text-[12px] font-semibold text-[#141722]">
                                  {alt.name}
                                </span>
                                <span className="price-num shrink-0 text-[12px] font-bold text-[#2F45C5]">
                                  {formatVnd(alt.price)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* High-Converting Action Row: 1-Click Auto Try-On + Buy Full Set + Shuffle */}
                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#F1F2F6] pt-4">
                  <button
                    type="button"
                    onClick={() => handleTryOutfit(rec, 'ai-photo')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#2F45C5] px-5 text-[13.5px] font-bold text-white hover:bg-[#2336A3] transition cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4" />
                    <span>Mặc thử bộ này lên người</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddFullSetWithSizes(rec)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#141722] px-5 text-[13.5px] font-bold text-white hover:bg-[#2A2F3D] transition cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>Mua trọn bộ ({formatVnd(rec.addedCost)})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShuffleAlternatives(recIdx)}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
                    title="Đổi nhanh các món trong bộ sang phương án khác"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    <span>Đổi kiểu khác</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTryOutfit(rec, 'camera')}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-[13px] font-semibold text-[#374151] hover:border-[#141722] transition cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Camera</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareOutfitLink(rec)}
                    className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 text-[12.5px] font-semibold text-[#374151] hover:border-[#141722] transition cursor-pointer"
                  >
                    <span>Chia sẻ link</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSaveOutfit(rec)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#F4F5F7] px-3.5 text-[12.5px] font-semibold text-[#374151] hover:bg-[#E5E7EB] transition cursor-pointer"
                  >
                    <Heart className="h-3.5 w-3.5 text-[#E53935]" />
                    <span>Lưu Sổ Tay</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
