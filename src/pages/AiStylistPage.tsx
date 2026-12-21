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
  ArrowRight,
  Shuffle,
  ChevronDown,
  ChevronUp,
  QrCode,
  Database,
  Cpu,
  X,
  Search,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';
import { ShareOutfitModal, type ShareOutfitPayload } from '../components/ShareOutfitModal';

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
  { value: 900000, label: '≤ 900K' },
  { value: 1200000, label: '≤ 1,2Tr' },
  { value: 2000000, label: '≤ 2Tr' },
];

const EXCLUDE_COLOR_CHIPS = [
  { key: 'black', label: 'Đen', swatch: '#1C1C1F' },
  { key: 'white', label: 'Trắng', swatch: '#F3EFE6' },
  { key: 'grey', label: 'Xám', swatch: '#7E8087' },
  { key: 'red', label: 'Đỏ', swatch: '#A82424' },
  { key: 'beige', label: 'Be', swatch: '#D8C7B2' },
];

const REFINEMENT_CHIPS = [
  'Tránh màu đen',
  'Ưu tiên áo polo / sơ mi',
  'Đi biển thoáng mát',
  'Đi Đà Lạt trời lạnh',
  'Tone kem trắng Hàn Quốc',
  'Nam 1m72 65kg',
];

const QUICK_SCENARIOS = [
  {
    label: 'Nam đi học · 500K',
    sub: 'Phối cùng Jeans & Sneaker sẵn có',
    gender: 'nam' as const,
    occasion: 'di-hoc',
    style: 'minimalist',
    budget: 500000,
    prompt: '',
  },
  {
    label: 'Nam công sở · 900K',
    sub: 'Sơ mi chống nhăn + Smart Pants',
    gender: 'nam' as const,
    occasion: 'di-lam',
    style: 'smart-casual',
    budget: 900000,
    prompt: 'Ưu tiên áo sơ mi hoặc polo công sở gọn gàng',
  },
  {
    label: 'Nữ thanh lịch · 900K',
    sub: 'Dòng FITMATE ATELIER tôn dáng',
    gender: 'nu' as const,
    occasion: 'hen-ho',
    style: 'korean',
    budget: 900000,
    prompt: 'Tone kem trắng nhẹ nhàng phong cách Hàn Quốc',
  },
  {
    label: 'Dạo phố cuối tuần · 800K',
    sub: 'Trẻ trung, dễ mặc cả ngày',
    gender: 'all' as const,
    occasion: 'di-choi',
    style: 'streetwear',
    budget: 800000,
    prompt: 'Thoải mái, ưu tiên áo thun hoặc khoác nhẹ',
  },
];

export function AiStylistPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { products, closet, profile, user, openAuthModal, addToCart, addManyToCart, loadOutfitIntoFitting, updateProfile, notify } = useApp();

  const [genderPref, setGenderPref] = useState<'all' | 'nam' | 'nu'>('all');
  const [occasion, setOccasion] = useState('di-hoc');
  const [style, setStyle] = useState('minimalist');
  const [budget, setBudget] = useState(900000);
  const [excludedColors, setExcludedColors] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [selectedClosetIds, setSelectedClosetIds] = useState<string[]>([]);
  const [closetOpen, setClosetOpen] = useState(false);
  const [pipelineOpen, setPipelineOpen] = useState(false);

  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [swapOpenKey, setSwapOpenKey] = useState<string | null>(null);
  const [itemSizes, setItemSizes] = useState<Record<string, string>>({});
  const [sharePayload, setSharePayload] = useState<ShareOutfitPayload | null>(null);

  const handleOpenCompareShare = () => {
    const recs = result?.recommendations || [];
    if (recs.length < 2) return;
    const itemsA = (recs[0]?.shopItems || []).map((x: any) => ({
      id: x.id,
      name: x.name,
      image: x.image,
      price: Number(x.price || 0),
    }));
    const itemsB = (recs[1]?.shopItems || []).map((x: any) => ({
      id: x.id,
      name: x.name,
      image: x.image,
      price: Number(x.price || 0),
    }));
    if (!itemsA.length || !itemsB.length) {
      notify('Cần ít nhất 2 phương án có sản phẩm FITMATE để so sánh.', 'warning');
      return;
    }
    const occLabel = OCCASIONS.find((o) => o.key === occasion)?.label || 'Phối đồ';
    const styleLabel = STYLES.find((s) => s.key === style)?.label || 'Tối giản';
    setSharePayload({
      mode: 'compare',
      title: `So sánh Bộ 1 vs Bộ 2 · ${occLabel}`,
      occasion: occLabel,
      defaultQuestion: `Dịp ${occLabel} phong cách ${styleLabel} — bạn thấy bộ nào đẹp hơn?`,
      optionALabel: recs[0]?.badge || 'Bộ A · Phương án 1',
      optionAItems: itemsA,
      optionBLabel: recs[1]?.badge || 'Bộ B · Phương án 2',
      optionBItems: itemsB,
    });
  };

  const didInitClosetRef = useRef(false);
  const debounceRef = useRef<number | null>(null);
  const skipNextAutoRefreshRef = useRef(false);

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
      excludedColors?: string[];
      forceAiCompose?: boolean;
    }) => {
      const nextGender = overrides?.gender ?? genderPref;
      const nextPrompt = (overrides?.prompt ?? prompt).trim();
      const nextExcluded = overrides?.excludedColors ?? excludedColors;

      setLoading(true);
      try {
        const res = await api.runStylist({
          prompt: nextPrompt,
          budget: overrides?.budget ?? budget,
          occasion: overrides?.occasion ?? occasion,
          style: overrides?.style ?? style,
          gender: nextGender,
          excludedColors: nextExcluded,
          closetItemIds: overrides?.closetIds ?? selectedClosetIds,
          forceAiCompose: overrides?.forceAiCompose,
        });
        setResult(res);
        // Sync left quick-pick controls with any explicitly parsed constraints from free-text prompt
        if (overrides?.forceAiCompose && res?.structuredIntent) {
          const si = res.structuredIntent;
          skipNextAutoRefreshRef.current = true;
          if (si.gender && ['all', 'nam', 'nu'].includes(si.gender)) setGenderPref(si.gender);
          if (si.occasion) setOccasion(si.occasion);
          if (si.style) setStyle(si.style);
          if (Number(si.budget) > 0) setBudget(Number(si.budget));
          if (Array.isArray(si.excludedColors)) setExcludedColors(si.excludedColors);
        }
      } finally {
        setLoading(false);
      }
    },
    [prompt, budget, occasion, style, selectedClosetIds, genderPref, excludedColors]
  );

  // Auto-refresh results smoothly whenever user taps any quick chip (default Hybrid mode)
  useEffect(() => {
    if (closet.length === 0 && !didInitClosetRef.current) return;
    if (skipNextAutoRefreshRef.current) {
      skipNextAutoRefreshRef.current = false;
      return;
    }
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      executeStylist();
    }, 220);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [occasion, style, budget, genderPref, excludedColors, selectedClosetIds, closet.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleClosetItem = (id: string) => {
    setSelectedClosetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleExcludedColor = (colorKey: string) => {
    setExcludedColors((prev) => (prev.includes(colorKey) ? prev.filter((c) => c !== colorKey) : [...prev, colorKey]));
  };

  const handleApplyRefinementChip = (chip: string) => {
    const current = prompt.trim();
    const already = current.toLowerCase().includes(chip.toLowerCase());
    const nextPrompt = already ? current : current ? `${current}, ${chip}` : chip;
    setPrompt(nextPrompt);
    executeStylist({ prompt: nextPrompt, forceAiCompose: true });
  };

  const getSelectedSizeForProduct = (prodId: string, recommendedSize?: string | null) => {
    if (itemSizes[prodId]) return itemSizes[prodId];
    const prod = products.find((p) => p.id === prodId);
    if (recommendedSize && prod?.variants?.some((v) => v.size === recommendedSize && v.stock > 0)) {
      return recommendedSize;
    }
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
        recommendedSize: oldItem.recommendedSize || null,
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
          title: rec.badge || `Bộ phối ${occasion}`,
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

  const handleShareOutfitForFeedback = (rec: any) => {
    const shopItems = (rec.shopItems || []).map((s: any) => ({
      id: s.id,
      name: s.name,
      image: s.image,
      price: Number(s.price || 0),
    }));
    if (shopItems.length === 0) {
      notify('Bộ này chưa có sản phẩm FITMATE để chia sẻ.', 'warning');
      return;
    }
    const occLabel = OCCASIONS.find((o) => o.key === occasion)?.label || 'Phối đồ';
    const styleLabel = STYLES.find((s) => s.key === style)?.label || 'Tối giản';
    setSharePayload({
      mode: 'single',
      title: rec.title || `${occLabel} · ${styleLabel}`,
      occasion: occLabel,
      defaultQuestion: `Mình vừa phối bộ ${occLabel.toLowerCase()} phong cách ${styleLabel}, mọi người xem thử và góp ý giúp mình nhé!`,
      optionALabel: rec.title || rec.badge || 'Bộ phối của mình',
      optionAItems: shopItems,
    });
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

  const stage1 = result?.pipeline?.stage1;
  const stage2 = result?.pipeline?.stage2;

  return (
    <div className="bg-white min-h-screen pb-20">
      <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-10 space-y-6">
        {/* Clean Editorial Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="editorial-display text-[30px] sm:text-[38px] font-extrabold text-[#141722]">
              Phối Đồ Lai · Lọc Kho SQL &amp; Ghép Set AI
            </h1>
            <p className="mt-1.5 max-w-[640px] text-[14.5px] text-[#5C6274]">
              Chọn nhanh bằng nút mặc định hoặc gõ yêu cầu tự do để tinh chỉnh — hệ thống lọc trước sản phẩm còn hàng từ cơ sở dữ liệu rồi mới đưa danh sách rút gọn cho AI ghép bộ chuẩn ngân sách.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <Link
              to="/fitting-room?mode=camera"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-4 text-[13px] font-bold text-[#141722] hover:border-[#141722] transition"
            >
              <Camera className="h-4 w-4 text-[#2F45C5]" />
              <span>Thử Camera Live AR</span>
            </Link>
            <Link
              to="/fitting-room?mode=ai-photo"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full bg-[#141722] px-5 text-[13px] font-bold text-white hover:bg-[#2F45C5] transition"
            >
              <Wand2 className="h-4 w-4" />
              <span>Phòng Thử Đồ HD</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* HYBRID TOP REFINEMENT BAR (Natural Language Input + Quick Refinement Chips) */}
        <div className="rounded-2xl border border-[#DCE3F5] bg-[#F8FAFF] p-4 sm:p-5 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#2F45C5]" />
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') executeStylist({ forceAiCompose: true });
                }}
                placeholder="Tinh chỉnh tự do bằng tiếng Việt (VD: đi làm tránh màu đen, thích áo sơ mi dưới 900k, nam 1m72 65kg)..."
                className="h-12 w-full rounded-full border border-[#CBD5E1] bg-white pl-11 pr-10 text-[13.5px] text-[#141722] shadow-2xs focus:border-[#2F45C5] focus:outline-none"
              />
              {prompt && (
                <button
                  type="button"
                  onClick={() => {
                    setPrompt('');
                    executeStylist({ prompt: '' });
                  }}
                  title="Xóa yêu cầu tự do"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#141722] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => executeStylist({ forceAiCompose: true })}
              disabled={loading}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2F45C5] px-6 text-[13.5px] font-bold text-white hover:bg-[#2336A3] transition cursor-pointer disabled:opacity-60"
            >
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>Phối đồ ngay</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11.5px] font-bold uppercase tracking-wider text-[#5C6274]">
              Tinh chỉnh nhanh:
            </span>
            {REFINEMENT_CHIPS.map((chip) => {
              const active = prompt.toLowerCase().includes(chip.toLowerCase());
              return (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleApplyRefinementChip(chip)}
                  className={`rounded-full px-3 py-1 text-[12px] font-semibold transition cursor-pointer ${
                    active
                      ? 'bg-[#141722] text-white'
                      : 'border border-[#DCE3F5] bg-white text-[#141722] hover:border-[#2F45C5] hover:text-[#2F45C5]'
                  }`}
                >
                  + {chip}
                </button>
              );
            })}
          </div>
        </div>

        {/* 1-Tap Quick Scenario Presets */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_SCENARIOS.map((sc) => {
            const active =
              occasion === sc.occasion &&
              style === sc.style &&
              budget === sc.budget &&
              genderPref === sc.gender;
            return (
              <button
                key={sc.label}
                type="button"
                onClick={() => {
                  setGenderPref(sc.gender);
                  setOccasion(sc.occasion);
                  setStyle(sc.style);
                  setBudget(sc.budget);
                  setExcludedColors([]);
                  setPrompt(sc.prompt);
                  executeStylist({
                    gender: sc.gender,
                    occasion: sc.occasion,
                    style: sc.style,
                    budget: sc.budget,
                    excludedColors: [],
                    prompt: sc.prompt,
                  });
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
          {/* LEFT: Quick-Pick Default Controls (Sticky on Desktop) */}
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-5 rounded-2xl border border-[#E5E7EB] bg-white p-5 sm:p-6">
            {/* Step 1: Gender + Occasion */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#5C6274]">
                  1. Giới tính &amp; Dịp mặc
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

            {/* Step 4: Quick Color Exclusions (SQL Hard Filter) */}
            <div className="border-t border-[#F1F2F6] pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-extrabold uppercase tracking-wider text-[#5C6274]">
                  4. Loại trừ màu không thích
                </span>
                {excludedColors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setExcludedColors([])}
                    className="text-[11.5px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
                  >
                    Đặt lại
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {EXCLUDE_COLOR_CHIPS.map((c) => {
                  const excluded = excludedColors.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => toggleExcludedColor(c.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-bold transition cursor-pointer ${
                        excluded
                          ? 'border-[#DC2626] bg-red-50 text-[#B91C1C] line-through'
                          : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
                      }`}
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-black/15"
                        style={{ backgroundColor: c.swatch }}
                      />
                      <span>{c.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Closet Selector */}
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
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Transparent 2-Stage Pipeline + Outfit Recommendations */}
          <div className="lg:col-span-8 space-y-5">
            {/* 2-Stage Hybrid Pipeline Transparency Strip (SQL Pre-Filter -> AI Composer) */}
            {stage1 && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-[#F8F9FB] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E5E7EB] px-3 py-1 font-bold text-[#141722]">
                      <Database className="h-3.5 w-3.5 text-[#2F45C5]" />
                      <span>
                        Tầng 1 Lọc SQL: <strong className="price-num">{stage1.totalCatalog}</strong> SKU →{' '}
                        <strong className="price-num text-[#2F45C5]">{stage1.shortlistedCount}</strong> ứng viên
                      </span>
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#8E95A9]" />
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E5E7EB] px-3 py-1 font-bold text-[#141722]">
                      <Cpu className="h-3.5 w-3.5 text-emerald-600" />
                      <span>
                        Tầng 2 Ghép set:{' '}
                        <strong>{stage2?.aiComposed ? 'Gemini 2.5 Flash' : 'Hybrid Composer'}</strong>
                        {stage2?.latencyMs ? ` (${stage2.latencyMs}ms)` : ''}
                      </span>
                    </span>
                    <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11.5px] font-extrabold text-emerald-800">
                      Tiết kiệm {stage1.tokenSavingsPct}% token AI
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPipelineOpen((v) => !v)}
                    className="inline-flex items-center gap-1 text-[12px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
                  >
                    <span>{pipelineOpen ? 'Ẩn danh sách lọc SQL' : `Xem ${stage1.shortlistedCount} ứng viên đã lọc`}</span>
                    {pipelineOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {/* Active Filter Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(stage1.appliedFilters || []).map((f: string) => (
                    <span
                      key={f}
                      className="rounded-md bg-white px-2.5 py-0.5 text-[11.5px] font-semibold text-[#4B5563] border border-[#E5E7EB]"
                    >
                      {f}
                    </span>
                  ))}
                </div>

                {/* Expandable Stage-1 Filtered Candidate Pool */}
                {pipelineOpen && stage1.candidatesPreview?.length > 0 && (
                  <div className="border-t border-[#E5E7EB] pt-3 space-y-2">
                    <p className="text-[12px] font-semibold text-[#5C6274]">
                      Chỉ <strong className="text-[#141722]">{stage1.shortlistedCount} sản phẩm còn hàng</strong> dưới đây được chuyển sang Tầng 2 AI ghép bộ (không ném toàn bộ {stage1.totalCatalog} SKU vào AI → giảm từ ~{stage1.estimatedFullTokens} xuống ~{stage1.estimatedFilteredTokens} token):
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1">
                      {stage1.candidatesPreview.map((cand: any) => (
                        <Link
                          key={cand.id}
                          to={`/product/${cand.id}`}
                          className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white p-1.5 hover:border-[#2F45C5] transition"
                        >
                          <img src={cand.image} alt={cand.name} className="h-11 w-9 rounded object-cover shrink-0 bg-[#F4F5F7]" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11.5px] font-bold text-[#141722]">{cand.name}</p>
                            <p className="text-[10.5px] text-[#5C6274] truncate">{cand.colorLabel}</p>
                            <p className="price-num text-[11px] font-extrabold text-[#2F45C5]">{formatVnd(cand.price)}</p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Live Summary + QR Poll Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-[13px]">
              <span className="text-[#141722]">
                {loading ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-[#2F45C5]">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Đang lọc kho SQL &amp; ghép bộ phù hợp nhất...
                  </span>
                ) : (
                  <>
                    <strong>{result?.recommendations?.length || 0} bộ phối</strong> cho dịp{' '}
                    <strong>{OCCASIONS.find((o) => o.key === occasion)?.label}</strong> ·{' '}
                    <strong>{STYLES.find((s) => s.key === style)?.label}</strong> · Ngân sách{' '}
                    <strong className="price-num text-[#2F45C5]">{formatVnd(budget)}</strong>
                  </>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {result?.recommendations?.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleOpenCompareShare}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#2F45C5] bg-white px-3 text-[12px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>So sánh Bộ 1 vs 2 (QR)</span>
                  </button>
                )}
                <span className="text-[12px] font-semibold text-emerald-700">✓ 100% sẵn kho Online TP.HCM</span>
              </div>
            </div>

            {result?.emptyReason && (
              <div className="rounded-2xl border border-[#E5E7EB] bg-white p-10 text-center space-y-3">
                <p className="font-heading text-[19px] font-extrabold text-[#141722]">
                  Chưa có tổ hợp khớp toàn bộ bộ lọc hiện tại
                </p>
                <p className="mx-auto max-w-md text-[14px] text-[#5C6274]">{result.emptyReason}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBudget(1200000);
                      setExcludedColors([]);
                    }}
                    className="btn-primary px-6 text-[13.5px] cursor-pointer"
                  >
                    Mở rộng lên 1.200.000đ
                  </button>
                </div>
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
                      {rec.aiComposed && (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-700">
                          ✦ AI Ghép theo yêu cầu
                        </span>
                      )}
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
                    {rec.styleTip && (
                      <p className="text-[12.5px] font-semibold text-[#2F45C5]">
                        Mẹo phối: {rec.styleTip}
                      </p>
                    )}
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
                        Còn dư {formatVnd(rec.remainingBudget)}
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

                  {/* Shop Items to Buy (with Inline Size Picker + Recommended Size + 1-Tap Swap) */}
                  {(rec.shopItems || []).map((si: any, itemIdx: number) => {
                    const swapKey = `${recIdx}-${itemIdx}`;
                    const realProd = products.find((p) => p.id === si.id);
                    const chosenSize = getSelectedSizeForProduct(si.id, si.recommendedSize);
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
                            <div className="mt-0.5 flex flex-wrap items-center gap-2">
                              <p className="price-num text-[14.5px] font-extrabold text-[#141722]">
                                {formatVnd(si.price)}
                              </p>
                              {si.recommendedSize && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                                  Gợi ý size {si.recommendedSize}
                                </span>
                              )}
                            </div>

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
                            {si.swapAlternatives.map((alt: any) => (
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

                {/* High-Converting Action Row: 1-Click Auto Try-On (HD + Live Camera AR) + Buy Full Set + Shuffle */}
                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#F1F2F6] pt-4">
                  <button
                    type="button"
                    onClick={() => handleTryOutfit(rec, 'ai-photo')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#2F45C5] px-5 text-[13.5px] font-bold text-white hover:bg-[#2336A3] transition cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4" />
                    <span>Thử ghép ảnh AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTryOutfit(rec, 'camera')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#2F45C5] bg-[#EEF3FF] px-4 text-[13px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Thử Camera AR</span>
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
                    <span>Đổi kiểu</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareOutfitForFeedback(rec)}
                    className="ml-auto inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[#2F45C5]/40 bg-[#F8FAFF] px-3.5 text-[12.5px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>Chia sẻ góp ý</span>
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

      <ShareOutfitModal
        open={Boolean(sharePayload)}
        payload={sharePayload}
        onClose={() => setSharePayload(null)}
      />
    </div>
  );
}
