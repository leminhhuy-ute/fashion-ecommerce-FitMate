import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  Wand2,
  RefreshCw,
  Check,
  Heart,
  Sparkles,
  Shirt,
  ArrowRight,
  ArrowDown,
  Shuffle,
  ChevronDown,
  ChevronUp,
  QrCode,
  Info,
  Plus,
  Trash2,
  X,
  Search,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';
import { initialSize } from '../lib/variants';
import { ShareOutfitModal, type ShareOutfitPayload } from '../components/ShareOutfitModal';

const OCCASIONS = [
  { key: 'di-hoc', label: 'Đi học', hint: 'Năng động, gọn gàng' },
  { key: 'di-lam', label: 'Đi làm', hint: 'Thanh lịch, chỉn chu' },
  { key: 'di-choi', label: 'Đi chơi', hint: 'Thoải mái, cá tính' },
  { key: 'hen-ho', label: 'Hẹn hò', hint: 'Cuốn hút, tinh tế' },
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

// Asking for the beach and for cold Đà Lạt at once makes no sense, so one replaces the other.
const CONFLICTING_CHIPS: Record<string, string> = {
  'Đi biển thoáng mát': 'Đi Đà Lạt trời lạnh',
  'Đi Đà Lạt trời lạnh': 'Đi biển thoáng mát',
};

const CLOSET_KINDS = [
  { sub: 'Quần jeans', category: 'bottom' },
  { sub: 'Quần âu', category: 'bottom' },
  { sub: 'Quần short', category: 'bottom' },
  { sub: 'Áo thun', category: 'top' },
  { sub: 'Áo sơ mi', category: 'top' },
  { sub: 'Áo polo', category: 'top' },
  { sub: 'Áo khoác', category: 'outerwear' },
  { sub: 'Sneaker', category: 'footwear' },
];

const CLOSET_COLORS = [
  { key: 'black', label: 'Đen' },
  { key: 'white', label: 'Trắng' },
  { key: 'grey', label: 'Xám' },
  { key: 'indigo', label: 'Xanh denim' },
  { key: 'skyblue', label: 'Xanh nhạt' },
  { key: 'beige', label: 'Be' },
  { key: 'cream', label: 'Kem' },
  { key: 'espresso', label: 'Nâu' },
  { key: 'olive', label: 'Xanh rêu' },
  { key: 'red', label: 'Đỏ' },
];

const cleanName = (name: string) => name.replace(' (Đồ của tôi)', '');

const promptParts = (text: string) => text.split(',').map((x) => x.trim()).filter(Boolean);

const QUICK_SCENARIOS = [
  {
    label: 'Nam đi học · 500K',
    sub: 'Gọn gàng, tiết kiệm',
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

const MAX_BUDGET = 2500000;

export function AiStylistPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    products, outfitScores, loadOutfitScores, closet, profile, user, loading: appLoading, openAuthModal, addToCart, addManyToCart,
    loadOutfitIntoFitting, updateProfile, refreshProductsAndCloset, notify,
  } = useApp();
  // Swapping an item recounts the outfits it opens up
  useEffect(() => loadOutfitScores(), [loadOutfitScores]);

  const [genderPref, setGenderPref] = useState<'all' | 'nam' | 'nu'>('all');
  const [occasion, setOccasion] = useState('');
  const [style, setStyle] = useState('');
  const [budget, setBudget] = useState(MAX_BUDGET);
  const [excludedColors, setExcludedColors] = useState<string[]>([]);
  const [prompt, setPrompt] = useState('');
  const [selectedClosetIds, setSelectedClosetIds] = useState<string[]>([]);
  const [closetOpen, setClosetOpen] = useState(false);
  const [addingCloset, setAddingCloset] = useState(false);
  const [newKind, setNewKind] = useState(CLOSET_KINDS[0].sub);
  const [newColor, setNewColor] = useState(CLOSET_COLORS[0].key);
  const [closetBusy, setClosetBusy] = useState(false);

  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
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

  const [closetReadyFor, setClosetReadyFor] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const requestSeqRef = useRef(0);
  const lastControlsRef = useRef('');
  // The prompt behind the results on screen. Text still being typed must not leak into a chip tap.
  const appliedPromptRef = useRef('');
  const closetOwner = appLoading ? null : user?.id || 'guest';

  // Start from one bottom and one pair of shoes the shopper really owns, and start over when the account changes.
  useEffect(() => {
    if (!closetOwner || closetReadyFor === closetOwner) return;
    const firstOf = (category: string) => closet.find((c) => c.category === category)?.id;
    setSelectedClosetIds([firstOf('bottom'), firstOf('footwear')].filter((id): id is string => Boolean(id)));
    // Members start from a ready-made suggestion. A guest starts blank and picks for themselves.
    if (closetOwner === 'guest') {
      if (closetReadyFor) {
        setOccasion('');
        setStyle('');
        setBudget(MAX_BUDGET);
        setResult(null);
      }
    } else {
      setOccasion((v) => v || 'di-hoc');
      setStyle((v) => v || 'minimalist');
      setBudget((v) => (v === MAX_BUDGET ? 900000 : v));
    }
    setClosetReadyFor(closetOwner);
  }, [closetOwner, closetReadyFor, closet]);

  useEffect(() => {
    if (searchParams.get('demo') === '500k') {
      setBudget(500000);
      setOccasion('di-hoc');
      setStyle('minimalist');
    }
  }, [searchParams]);

  // On phones the results sit below all the controls, so bring them into view after an explicit request.
  const showResults = useCallback((onlyOnMobile = true) => {
    if (onlyOnMobile && window.matchMedia('(min-width: 1024px)').matches) return;
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const executeStylist = useCallback(
    async (overrides?: {
      prompt?: string;
      budget?: number;
      occasion?: string;
      style?: string;
      gender?: 'all' | 'nam' | 'nu';
      excludedColors?: string[];
      /** The shopper just submitted free text: it may move the controls. Otherwise the controls win. */
      fromPrompt?: boolean;
    }) => {
      const controls = {
        budget: overrides?.budget ?? budget,
        occasion: overrides?.occasion ?? occasion,
        style: overrides?.style ?? style,
        gender: overrides?.gender ?? genderPref,
        excludedColors: overrides?.excludedColors ?? excludedColors,
        closetItemIds: selectedClosetIds,
      };
      const nextPrompt = (overrides?.prompt ?? (overrides?.fromPrompt ? prompt : appliedPromptRef.current)).trim();
      appliedPromptRef.current = nextPrompt;
      lastControlsRef.current = JSON.stringify(controls);
      const seq = ++requestSeqRef.current;

      setLoading(true);
      setFailed(false);
      try {
        const res = await api.runStylist({
          ...controls,
          prompt: nextPrompt,
          forceAiCompose: overrides?.fromPrompt,
          controlsOverride: !overrides?.fromPrompt,
        });
        if (seq !== requestSeqRef.current) return;
        setResult(res);
        setSwapOpenKey(null);
        const si = res?.structuredIntent;
        if (overrides?.fromPrompt && si) {
          // Mirror what was understood from the text onto the controls, without triggering a second request
          const synced = {
            ...controls,
            budget: Number(si.budget) > 0 ? Number(si.budget) : controls.budget,
            occasion: si.occasion || controls.occasion,
            style: si.style || controls.style,
            gender: si.gender || controls.gender,
            excludedColors: Array.isArray(si.excludedColors) ? si.excludedColors : controls.excludedColors,
          };
          lastControlsRef.current = JSON.stringify(synced);
          setGenderPref(synced.gender);
          setOccasion(synced.occasion);
          setStyle(synced.style);
          setBudget(synced.budget);
          setExcludedColors(synced.excludedColors);
        }
      } catch {
        if (seq === requestSeqRef.current) setFailed(true);
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [prompt, budget, occasion, style, selectedClosetIds, genderPref, excludedColors]
  );

  // Refresh whenever a control changes, unless these exact controls were already requested
  useEffect(() => {
    if (!closetOwner || closetReadyFor !== closetOwner || !occasion || !style) return;
    const controls = { budget, occasion, style, gender: genderPref, excludedColors, closetItemIds: selectedClosetIds };
    if (JSON.stringify(controls) === lastControlsRef.current) return;
    const timer = window.setTimeout(() => executeStylist(), 220);
    return () => window.clearTimeout(timer);
  }, [occasion, style, budget, genderPref, excludedColors, selectedClosetIds, closetOwner, closetReadyFor, executeStylist]);

  const submitPrompt = (text = prompt) => {
    if (!text.trim() && !(occasion && style)) {
      notify('Bạn chọn dịp mặc và phong cách, hoặc gõ điều bạn muốn nhé.', 'info');
      return;
    }
    executeStylist({ prompt: text, fromPrompt: true });
    showResults();
  };

  // One owned piece per slot: picking another pair of trousers replaces the first
  const toggleClosetItem = (id: string) => {
    const category = closet.find((c) => c.id === id)?.category;
    setSelectedClosetIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev.filter((x) => closet.find((c) => c.id === x)?.category !== category), id]
    );
  };

  const handleAddClosetItem = async () => {
    const kind = CLOSET_KINDS.find((k) => k.sub === newKind) || CLOSET_KINDS[0];
    const color = CLOSET_COLORS.find((c) => c.key === newColor) || CLOSET_COLORS[0];
    const lookalike =
      products.find((p) => p.subCategory === kind.sub && p.color === color.key) ||
      products.find((p) => p.subCategory === kind.sub) ||
      products.find((p) => p.category === kind.category);
    setClosetBusy(true);
    try {
      const res = await api.addClosetItem({
        name: `${kind.sub === 'Sneaker' ? 'Giày sneaker' : kind.sub} ${color.label.toLowerCase()}`,
        category: kind.category,
        subCategory: kind.sub,
        color: color.key,
        colorLabel: color.label,
        image: lookalike?.image,
        // A basic piece the shopper chose themselves should not be rejected for a missing tag
        styles: STYLES.map((s) => s.key),
        occasions: OCCASIONS.map((o) => o.key),
      });
      await refreshProductsAndCloset();
      setSelectedClosetIds((prev) => [
        ...prev.filter((x) => closet.find((c) => c.id === x)?.category !== kind.category),
        res.item.id,
      ]);
      setAddingCloset(false);
      notify('Đã thêm vào tủ đồ của bạn.');
    } catch {
      notify('Chưa thêm được món này. Bạn thử lại giúp mình nhé.', 'warning');
    } finally {
      setClosetBusy(false);
    }
  };

  const handleRemoveClosetItem = async (id: string) => {
    setClosetBusy(true);
    try {
      await api.deleteClosetItem(id);
      setSelectedClosetIds((prev) => prev.filter((x) => x !== id));
      await refreshProductsAndCloset();
    } catch {
      notify('Chưa xóa được món này. Bạn thử lại giúp mình nhé.', 'warning');
    } finally {
      setClosetBusy(false);
    }
  };

  const toggleExcludedColor = (colorKey: string) => {
    setExcludedColors((prev) => (prev.includes(colorKey) ? prev.filter((c) => c !== colorKey) : [...prev, colorKey]));
  };

  const handleApplyRefinementChip = (chip: string) => {
    const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
    const parts = promptParts(prompt);
    const active = parts.some((x) => same(x, chip));
    const kept = parts.filter((x) => !same(x, chip) && !same(x, CONFLICTING_CHIPS[chip] || ''));
    const nextPrompt = (active ? kept : [...kept, chip]).join(', ');
    setPrompt(nextPrompt);
    if (active && chip === 'Tránh màu đen') {
      // Taking the wish back must also release the colour it had ticked
      const colors = excludedColors.filter((c) => c !== 'black');
      setExcludedColors(colors);
      executeStylist({ prompt: nextPrompt, excludedColors: colors, fromPrompt: true });
    } else {
      executeStylist({ prompt: nextPrompt, fromPrompt: true });
    }
    showResults();
  };

  // Empty when we have nothing to base a size on: the shopper then picks one instead of getting a guess
  const getSelectedSizeForProduct = (prodId: string, recommendedSize?: string | null) => {
    if (itemSizes[prodId]) return itemSizes[prodId];
    const prod = products.find((p) => p.id === prodId);
    if (recommendedSize && prod?.variants?.some((v) => v.size === recommendedSize && v.stock > 0)) {
      return recommendedSize;
    }
    return prod ? initialSize(prod.variants) : '';
  };

  const swapItems = (recIdx: number, swaps: Array<{ itemIdx: number; altId: string }>) => {
    setResult((prev: any) => {
      const recs = [...prev.recommendations];
      const target = { ...recs[recIdx] };
      const shopItems = [...target.shopItems];
      for (const { itemIdx, altId } of swaps) {
        const altProduct = products.find((p) => p.id === altId);
        const oldItem = shopItems[itemIdx];
        if (!altProduct || !oldItem) continue;
        const alt = (oldItem.swapAlternatives || []).find((a: any) => a.id === altId);
        shopItems[itemIdx] = {
          ...altProduct,
          isCloset: false,
          recommendedSize: alt?.recommendedSize || null,
          swapAlternatives: (oldItem.swapAlternatives || [])
            .filter((a: any) => a.id !== altId)
            .concat({
              id: oldItem.id,
              sku: oldItem.sku,
              name: oldItem.name,
              price: oldItem.price,
              colorLabel: oldItem.colorLabel,
              colorHex: oldItem.colorHex,
              image: oldItem.image,
              recommendedSize: oldItem.recommendedSize || null,
              priceDiff: oldItem.price - altProduct.price,
            }),
        };
      }
      const addedCost = shopItems.reduce((sum: number, i: any) => sum + i.price, 0);
      const left = target.budget - addedCost;
      const owned = (target.closetItems || []).map((c: any) => cleanName(c.name)).join(' + ');
      const buying = shopItems.map((p: any) => `${p.name} (${formatVnd(p.price)})`).join(' và ');
      recs[recIdx] = {
        ...target,
        shopItems,
        addedCost,
        remainingBudget: left,
        newOutfitsUnlocked: shopItems.reduce((sum: number, i: any) => sum + (outfitScores?.[i.id]?.newOutfitsCount || 0), 0),
        // The score and the AI's words described the original set
        matchPct: null,
        aiComposed: false,
        styleTip: null,
        explanation: `${owned ? `Kết hợp ${owned} bạn đã có với ${buying}.` : `Bộ gồm ${buying}.`} ${
          left >= 0 ? `Còn dư ${formatVnd(left)}.` : `Vượt ngân sách ${formatVnd(-left)}.`
        }`,
      };
      return { ...prev, recommendations: recs };
    });
    setSwapOpenKey(null);
  };

  const handleSwapShopItem = (recIdx: number, itemIdx: number, altId: string) => {
    const altProduct = products.find((p) => p.id === altId);
    if (!altProduct || !result) return;
    swapItems(recIdx, [{ itemIdx, altId }]);
    notify(`Đã đổi sang ${altProduct.name}`);
  };

  const handleShuffleAlternatives = (recIdx: number) => {
    const rec = result?.recommendations?.[recIdx];
    if (!rec?.shopItems?.length) return;
    // Swap piece by piece against the running total so the whole set stays within budget
    let total = rec.addedCost;
    const swaps: Array<{ itemIdx: number; altId: string }> = [];
    rec.shopItems.forEach((si: any, itemIdx: number) => {
      const fits = (si.swapAlternatives || []).filter((a: any) => total - si.price + a.price <= rec.budget);
      if (!fits.length) return;
      const choice = fits[Math.floor(Math.random() * fits.length)];
      total += choice.price - si.price;
      swaps.push({ itemIdx, altId: choice.id });
    });
    if (!swaps.length) {
      notify('Không còn mẫu nào khác vừa ngân sách này.', 'info');
      return;
    }
    swapItems(recIdx, swaps);
    notify('Đã đổi sang kiểu khác.');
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
      notify('Chưa lưu được bộ phối. Bạn thử lại giúp mình nhé.', 'warning');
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

  const handleTryOutfit = (rec: any) => {
    const fullItems = [
      ...rec.closetItems,
      ...rec.shopItems.map((si: any) => products.find((p) => p.id === si.id) || si),
    ];
    loadOutfitIntoFitting(fullItems);
    navigate('/fitting-room?mode=ai-photo&autoTry=1');
  };

  const handleAddFullSetWithSizes = (rec: any) => {
    const itemsToAdd = (rec.shopItems || [])
      .map((si: any) => products.find((p) => p.id === si.id))
      .filter((p: any): p is NonNullable<typeof p> => Boolean(p));
    if (itemsToAdd.length > 0) {
      const sizes = Object.fromEntries(
        (rec.shopItems || []).map((si: any) => [si.id, getSelectedSizeForProduct(si.id, si.recommendedSize)])
      );
      addManyToCart(itemsToAdd, 'ai-stylist', undefined, sizes);
    }
  };

  const appliedFilters: string[] = result?.pipeline?.stage1?.appliedFilters || [];
  const recommendations: any[] = result?.recommendations || [];

  return (
    <div className="bg-white min-h-screen pb-20">
      <div className="mx-auto max-w-[1440px] px-4 pt-8 sm:px-6 lg:px-10 space-y-6">
        {/* Clean Editorial Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-6 lg:flex-row lg:items-end">
          <div>
            <h1 className="editorial-display text-[30px] sm:text-[38px] font-extrabold text-[#141722]">
              Phối đồ AI
            </h1>
            <p className="mt-1.5 max-w-[640px] text-[14.5px] text-[#5C6274]">
              Chọn dịp, phong cách và ngân sách, hoặc gõ điều bạn muốn. FitMate ghép sẵn vài bộ còn hàng để bạn chọn.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            <Link
              to="/fitting-room?mode=ai-photo"
              data-snow
              className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-full bg-[#141722] px-5 text-[13px] font-bold text-white hover:bg-[#2F45C5] transition"
            >
              <Wand2 className="h-4 w-4" />
              <span>Thử đồ ảo</span>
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
                  if (e.key === 'Enter') submitPrompt();
                }}
                aria-label="Mô tả bộ đồ bạn muốn"
                placeholder="VD: đi làm, tránh màu đen, dưới 900k"
                className="h-12 w-full rounded-full border border-[#CBD5E1] bg-white pl-11 pr-10 text-[13.5px] text-[#141722] shadow-2xs focus:border-[#2F45C5] focus:outline-none"
              />
              {prompt && (
                <button
                  type="button"
                  onClick={() => {
                    setPrompt('');
                    if (occasion && style) executeStylist({ prompt: '' });
                  }}
                  aria-label="Xóa yêu cầu"
                  title="Xóa yêu cầu tự do"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6B7280] hover:bg-[#F4F5F7] hover:text-[#141722] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => submitPrompt()}
              disabled={loading}
              data-snow
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-[#2F45C5] px-6 text-[13.5px] font-bold text-white hover:bg-[#2336A3] transition cursor-pointer disabled:opacity-60"
            >
              {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>Phối đồ ngay</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11.5px] font-bold uppercase tracking-wider text-[#5C6274]">
              Gợi ý nhanh:
            </span>
            {REFINEMENT_CHIPS.map((chip) => {
              const active = promptParts(prompt).some((x) => x.toLowerCase() === chip.toLowerCase());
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
                  {active ? '✓' : '+'} {chip}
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
                  showResults();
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
                max={MAX_BUDGET}
                step={50000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="fm-range mt-1 w-full"
              />
            </div>

            {/* Step 4: Quick Color Exclusions */}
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

              {closetOpen && !user && (
                <div className="mt-3 space-y-2.5 rounded-xl bg-[#F8F9FB] p-3.5">
                  <p className="text-[13px] text-[#4B5563]">Đăng nhập để thêm đồ bạn đang có và phối cùng hàng của shop.</p>
                  <button
                    type="button"
                    onClick={() => openAuthModal('login')}
                    className="min-h-[40px] rounded-full bg-[#141722] px-4 text-[12.5px] font-bold text-white hover:bg-[#2F45C5] transition cursor-pointer"
                  >
                    Đăng nhập
                  </button>
                </div>
              )}

              {closetOpen && user && (
                <div className="mt-3 space-y-2.5">
                  {closet.length === 0 && (
                    <p className="text-[13px] text-[#5C6274]">Tủ đồ đang trống. Thêm quần hoặc giày bạn hay mặc để phối cùng.</p>
                  )}
                  {closet.length > 0 && (
                    <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
                      {closet.map((item) => {
                        const active = selectedClosetIds.includes(item.id);
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center rounded-xl border transition ${
                              active ? 'border-[#141722] bg-[#F8F9FB]' : 'border-[#E5E7EB] bg-white hover:border-[#9CA3AF]'
                            }`}
                          >
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() => toggleClosetItem(item.id)}
                              className="flex min-w-0 flex-1 items-center gap-2.5 p-2 text-left cursor-pointer"
                            >
                              <img src={item.image} alt="" className="h-10 w-8 rounded-md object-cover shrink-0" />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[12.5px] font-bold text-[#141722]">{cleanName(item.name)}</span>
                                <span className="block text-[11px] text-[#5C6274]">{item.colorLabel}</span>
                              </span>
                              {active && <Check className="h-4 w-4 text-[#141722] shrink-0" />}
                            </button>
                            <button
                              type="button"
                              disabled={closetBusy}
                              onClick={() => handleRemoveClosetItem(item.id)}
                              aria-label={`Xóa ${cleanName(item.name)} khỏi tủ đồ`}
                              className="grid h-10 w-10 shrink-0 place-items-center text-[#6B7280] hover:text-[#B91C1C] disabled:opacity-50 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {addingCloset ? (
                    <div className="space-y-2 rounded-xl border border-[#E5E7EB] p-3">
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          aria-label="Loại đồ"
                          value={newKind}
                          onChange={(e) => setNewKind(e.target.value)}
                          className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[13px]"
                        >
                          {CLOSET_KINDS.map((k) => (
                            <option key={k.sub} value={k.sub}>{k.sub === 'Sneaker' ? 'Giày sneaker' : k.sub}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Màu"
                          value={newColor}
                          onChange={(e) => setNewColor(e.target.value)}
                          className="h-10 rounded-lg border border-[#CBD5E1] bg-white px-2 text-[13px]"
                        >
                          {CLOSET_COLORS.map((c) => (
                            <option key={c.key} value={c.key}>{c.label}</option>
                          ))}
                        </select>
                      </div>
                      <p className="text-[11.5px] text-[#6B7280]">Ảnh minh họa lấy từ mẫu tương tự của shop.</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={closetBusy}
                          onClick={handleAddClosetItem}
                          className="min-h-[38px] flex-1 rounded-full bg-[#141722] text-[12.5px] font-bold text-white disabled:opacity-60 cursor-pointer"
                        >
                          {closetBusy ? 'Đang lưu...' : 'Lưu vào tủ đồ'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingCloset(false)}
                          className="min-h-[38px] rounded-full bg-[#F4F5F7] px-4 text-[12.5px] font-bold text-[#374151] cursor-pointer"
                        >
                          Hủy
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAddingCloset(true)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#CBD5E1] text-[12.5px] font-bold text-[#2F45C5] hover:border-[#2F45C5] cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Thêm đồ bạn đang có
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => showResults()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#141722] text-[13.5px] font-bold text-white lg:hidden cursor-pointer"
            >
              {loading ? 'Đang phối đồ...' : result ? `Xem ${recommendations.length} bộ phối` : 'Chọn dịp và phong cách để phối'}
              <ArrowDown className="h-4 w-4" />
            </button>
          </div>

          {/* RIGHT: Outfit Recommendations */}
          <div ref={resultsRef} className="lg:col-span-8 scroll-mt-32 space-y-5">
            {/* Live Summary + QR Poll Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] bg-white px-4 py-3 text-[13px]">
              <span className="text-[#141722]">
                {loading ? (
                  <span className="inline-flex items-center gap-2 font-semibold text-[#2F45C5]">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    Đang tìm bộ phù hợp...
                  </span>
                ) : !result ? (
                  'Chưa có bộ phối nào'
                ) : (
                  <>
                    <strong>{recommendations.length} bộ phối</strong> cho dịp{' '}
                    <strong>{OCCASIONS.find((o) => o.key === occasion)?.label}</strong> ·{' '}
                    <strong>{STYLES.find((s) => s.key === style)?.label}</strong> · Ngân sách{' '}
                    <strong className="price-num text-[#2F45C5]">{formatVnd(budget)}</strong>
                  </>
                )}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {recommendations.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleOpenCompareShare}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#2F45C5] bg-white px-3 text-[12px] font-bold text-[#2F45C5] hover:bg-[#2F45C5] hover:text-white transition cursor-pointer"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    <span>So sánh Bộ 1 vs 2 (QR)</span>
                  </button>
                )}
                <span className="text-[12px] font-semibold text-emerald-700">✓ Chỉ gợi ý món còn hàng</span>
              </div>
              {appliedFilters.length > 0 && (
                <div className="flex w-full flex-wrap gap-1.5">
                  {appliedFilters.map((f) => (
                    <span key={f} className="rounded-md bg-[#F4F5F7] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#4B5563]">
                      {f}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {failed && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FCA5A5] bg-red-50 px-4 py-3 text-[13.5px] text-[#991B1B]">
                <span>Chưa phối được đồ. Bạn kiểm tra mạng rồi thử lại nhé.</span>
                <button
                  type="button"
                  onClick={() => executeStylist()}
                  className="min-h-[38px] rounded-full bg-[#991B1B] px-4 text-[12.5px] font-bold text-white cursor-pointer"
                >
                  Thử lại
                </button>
              </div>
            )}

            {!result && !loading && !failed && (
              <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center space-y-2">
                <p className="font-heading text-[19px] font-extrabold text-[#141722]">
                  {occasion && !style ? 'Chọn thêm phong cách' : style && !occasion ? 'Chọn thêm dịp mặc' : 'Bạn muốn mặc gì hôm nay?'}
                </p>
                <p className="mx-auto max-w-md text-[14px] text-[#5C6274]">
                  Chọn dịp mặc và phong cách, bấm một mẫu gợi ý sẵn, hoặc gõ yêu cầu của bạn ở ô phía trên.
                </p>
              </div>
            )}

            {(result?.notices || []).map((n: string) => (
              <p key={n} className="flex items-start gap-2 rounded-xl bg-[#FFF8E6] px-4 py-3 text-[13.5px] text-[#6B4E00]">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{n}</span>
              </p>
            ))}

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

            {recommendations.map((rec: any, recIdx: number) => (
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
                          ✦ AI ghép theo yêu cầu
                        </span>
                      )}
                      {rec.isComplete && rec.matchPct != null && (
                        <span
                          title="Tính theo phong cách (40%), dịp mặc (35%) và độ hợp màu (25%) của các món trong bộ"
                          className="rounded-full bg-[#EEF3FF] px-3 py-0.5 text-[11.5px] font-bold text-[#2F45C5]"
                        >
                          Hợp yêu cầu {rec.matchPct}%
                        </span>
                      )}
                      {rec.newOutfitsUnlocked > 0 && (
                        <span className="rounded-full bg-[#F4F5F7] px-3 py-0.5 text-[11.5px] font-bold text-[#4B5563]">
                          Thêm {rec.newOutfitsUnlocked} cách mặc với tủ đồ của bạn
                        </span>
                      )}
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
                          {cleanName(ci.name)}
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
                              onClick={() => addToCart(realProd, chosenSize || undefined, 1, 'ai-stylist')}
                              className="flex-1 rounded-full border border-[#141722] py-1.5 text-[12px] font-bold text-[#141722] hover:bg-[#141722] hover:text-white transition cursor-pointer"
                            >
                              {chosenSize ? `+ Mua lẻ (Size ${chosenSize})` : '+ Mua lẻ'}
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

                {/* High-Converting Action Row: 1-Click Auto Try-On + Buy Full Set + Shuffle */}
                <div className="flex flex-wrap items-center gap-2.5 border-t border-[#F1F2F6] pt-4">
                  <button
                    type="button"
                    onClick={() => handleTryOutfit(rec)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#2F45C5] px-5 text-[13.5px] font-bold text-white hover:bg-[#2336A3] transition cursor-pointer"
                  >
                    <Wand2 className="h-4 w-4" />
                    <span>Thử ghép ảnh AI</span>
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
