import { hasBuyableVariant } from '../lib/variants';
import { catalogDate, collections } from '../../server/services/catalogPages.mjs';
import { useState, useMemo, useEffect, useRef } from 'react';
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, RotateCcw, X, LayoutGrid, Columns3, ChevronDown, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductCard } from '../components/ProductCard';
import { CategoryBanner } from '../components/category/CategoryBanner';
import { BOOTH } from '../components/home/homeArt';
import { api, formatVnd } from '../lib/api';
import { matchesSearch } from '../lib/searchText';
import { useDismiss } from '../lib/useDismiss';

const SIZES = ['all', 'S', 'M', 'L', 'XL', '39', '40', '41', '42', 'Free'];

// Old links used the English names
const urlGender = (params: URLSearchParams) =>
  ({ male: 'nam', female: 'nu' } as Record<string, string>)[params.get('gender') || ''] ?? params.get('gender');
const urlCategory = (params: URLSearchParams) => params.get('category') === 'shoes' ? 'footwear' : params.get('category');

// Page titles, in Vietnamese and English
const GARMENTS: Record<string, [string, string]> = {
  top: ['Áo', 'Tops'],
  outerwear: ['Áo khoác', 'Jackets'],
  bottom: ['Quần', 'Bottoms'],
  footwear: ['Giày', 'Shoes'],
  accessory: ['Phụ kiện', 'Accessories'],
};
const OCCASION_WEAR: Record<string, [string, string]> = {
  'di-hoc': ['đi học', 'campus wear'],
  'di-lam': ['đi làm', 'workwear'],
  'di-choi': ['đi chơi', 'weekend wear'],
  'hen-ho': ['hẹn hò', 'date night'],
};

const FILTER_SESSION_KEY = 'fitmate_shop_filters_v54';

/**
 * FitMate 5.3 Catalog Page (100% Real 122-Item Vietnamese Fashion Catalog + TikTok/Shorts Video Filter)
 * - Supports full Mega-Menu deep links: ?gender=nam|nu|unisex, ?category=, ?sub=, ?occasion=, ?brand=, ?promo=true, ?hasVideo=true, ?sort=bestseller
 * - Dynamic sub-category quick chips & removable active filter pills + bilingual vi/en support
 */
export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname, search, key: locationKey } = useLocation();
  const navigationType = useNavigationType();
  const collection = Object.hasOwn(collections, pathname) ? collections[pathname] : undefined;
  const { products, outfitScores, loadOutfitScores, loading, wishlistIds, lang, user, setProfileModalOpen } = useApp();
  const vi = lang === 'vi';
  const [smart, setSmart] = useState<{ query: string; ids: string[] | null; chips: string[] } | null>(null);

  const GENDERS = [
    { key: 'all', label: vi ? 'Tất cả' : 'All' },
    { key: 'nam', label: vi ? 'Đồ Nam' : 'Men' },
    { key: 'nu', label: vi ? 'Đồ Nữ' : 'Women' },
    { key: 'unisex', label: 'Unisex' },
  ];

  const CATEGORIES = [
    { key: 'all', label: vi ? 'Tất cả' : 'All Categories' },
    { key: 'top', label: vi ? 'Áo thun · Polo · Sơ mi · Áo kiểu' : 'Tops · Polo · Shirts' },
    { key: 'outerwear', label: vi ? 'Áo khoác · Cardigan · Hoodie' : 'Outerwear · Hoodies' },
    { key: 'bottom', label: vi ? 'Quần jeans · Âu · Kaki · Short' : 'Jeans · Trousers · Shorts' },
    { key: 'footwear', label: vi ? 'Giày Sneaker' : 'Sneakers' },
    { key: 'accessory', label: vi ? 'Balo · Túi · Mũ lưỡi trai' : 'Bags · Backpacks · Caps' },
  ];

  const OCCASIONS = [
    { key: 'all', label: vi ? 'Mọi nhu cầu' : 'All Occasions' },
    { key: 'di-hoc', label: vi ? 'Đi học hằng ngày' : 'Daily Campus' },
    { key: 'di-lam', label: vi ? 'Đi làm công sở' : 'Office / Smart' },
    { key: 'di-choi', label: vi ? 'Dạo phố cuối tuần' : 'Weekend Casual' },
    { key: 'hen-ho', label: vi ? 'Hẹn hò' : 'Date Night' },
  ];

  const STYLES = [
    { key: 'all', label: vi ? 'Mọi phong cách' : 'All Styles' },
    { key: 'minimalist', label: vi ? 'Tối giản' : 'Minimalist' },
    { key: 'smart-casual', label: vi ? 'Thanh lịch' : 'Smart Casual' },
    { key: 'korean', label: vi ? 'Trẻ trung Hàn Quốc' : 'Korean Casual' },
    { key: 'streetwear', label: vi ? 'Năng động đường phố' : 'Streetwear' },
    { key: 'vintage', label: vi ? 'Cổ điển' : 'Vintage' },
  ];

  const COLORS = [
    { key: 'all', label: vi ? 'Tất cả màu' : 'All Colors', hex: '' },
    { key: 'black', label: vi ? 'Đen' : 'Black', hex: '#222637' },
    { key: 'white', label: vi ? 'Trắng' : 'White', hex: '#F3EFE6' },
    { key: 'cream', label: vi ? 'Kem' : 'Cream', hex: '#EBE2D0' },
    { key: 'beige', label: vi ? 'Be / Kaki' : 'Beige', hex: '#D8C7B2' },
    { key: 'grey', label: vi ? 'Xám' : 'Grey', hex: '#7E8087' },
    { key: 'indigo', label: vi ? 'Xanh Navy / Denim' : 'Navy / Denim', hex: '#3B5478' },
    { key: 'skyblue', label: vi ? 'Xanh nhạt' : 'Sky Blue', hex: '#8FB2D9' },
    { key: 'olive', label: vi ? 'Xanh rêu' : 'Olive', hex: '#555E47' },
    { key: 'red', label: vi ? 'Đỏ đô' : 'Burgundy / Red', hex: '#A82424' },
    { key: 'pink', label: vi ? 'Hồng' : 'Pink', hex: '#E5B8C0' },
    { key: 'orange', label: vi ? 'Cam' : 'Orange', hex: '#F0643B' },
    { key: 'espresso', label: vi ? 'Nâu' : 'Brown', hex: '#5C4E43' },
    { key: 'purple', label: vi ? 'Tím' : 'Purple', hex: '#8E7BB5' },
  ];

  // Going back to the catalog (or reloading it) brings back the filters it had. Any other visit starts from the link.
  const saved = useMemo(() => {
    try {
      const last = JSON.parse(sessionStorage.getItem(FILTER_SESSION_KEY) || '{}');
      return navigationType === 'POP' && last.url === pathname + search ? last : {};
    } catch {
      return {};
    }
  }, []);

  const [query, setQuery] = useState<string>(saved.query ?? searchParams.get('q') ?? '');
  const [gender, setGender] = useState<string>(saved.gender ?? urlGender(searchParams) ?? 'all');
  const [category, setCategory] = useState<string>(saved.category ?? urlCategory(searchParams) ?? 'all');
  const [subCategory, setSubCategory] = useState<string>(saved.subCategory ?? searchParams.get('sub') ?? 'all');
  const [occasion, setOccasion] = useState<string>(saved.occasion ?? searchParams.get('occasion') ?? 'all');
  const [brand, setBrand] = useState<string>(saved.brand ?? searchParams.get('brand') ?? 'all');
  const [size, setSize] = useState<string>(saved.size ?? 'all');
  const [color, setColor] = useState<string>(saved.color ?? 'all');
  const [style, setStyle] = useState<string>(saved.style ?? 'all');
  const [maxPrice, setMaxPrice] = useState<number>(saved.maxPrice ?? 1800000);
  const [onlyInStock, setOnlyInStock] = useState<boolean>(saved.onlyInStock ?? false);
  const [onlyWishlist, setOnlyWishlist] = useState<boolean>(saved.onlyWishlist ?? searchParams.get('wishlist') === 'true');
  const [onlyPromo, setOnlyPromo] = useState<boolean>(saved.onlyPromo ?? searchParams.get('promo') === 'true');
  const [onlyVideo, setOnlyVideo] = useState<boolean>(saved.onlyVideo ?? searchParams.get('hasVideo') === 'true');
  const [sortBy, setSortBy] = useState<'balanced' | 'personalFit' | 'bestseller' | 'newest' | 'outfitValue' | 'priceAsc' | 'priceDesc'>(
    saved.sortBy ?? (searchParams.get('sort') as any) ?? 'balanced'
  );
  const [visibleCount, setVisibleCount] = useState<number>(saved.visibleCount ?? 24);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [gridCols, setGridCols] = useState<3 | 4>(3);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    category: true,
    size: true,
    color: true,
    brand: true,
    price: true,
  });

  const toggleSection = (key: string) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const handledKey = useRef(locationKey);
  const ownSearch = useRef<string | null>(null);
  useDismiss(drawerOpen, () => setDrawerOpen(false));

  // Scroll restoration when returning to /shop from a product detail page
  const sortsByOutfit = sortBy === 'balanced' || sortBy === 'outfitValue';
  useEffect(() => {
    if (sortsByOutfit) loadOutfitScores();
  }, [sortsByOutfit, loadOutfitScores]);
  // Wait for the scores, so the products don't change places right after they appear
  const listPending = loading || (sortsByOutfit && !outfitScores);

  useEffect(() => {
    const savedScroll = Number(sessionStorage.getItem('fitmate_shop_scroll') || 0);
    if (navigationType === 'POP' && saved.url && savedScroll > 120) {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: savedScroll, behavior: 'instant' as ScrollBehavior });
      });
    }
    const onScroll = () => {
      sessionStorage.setItem('fitmate_shop_scroll', String(window.scrollY));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Sync cleanly whenever user clicks a Mega-Menu or top-bar category/video link
  useEffect(() => {
    const g = urlGender(searchParams);
    const c = urlCategory(searchParams);
    const sub = searchParams.get('sub');
    const occ = searchParams.get('occasion');
    const br = searchParams.get('brand');
    const q = searchParams.get('q');
    const s = searchParams.get('sort');
    const wl = searchParams.get('wishlist') === 'true';
    const pr = searchParams.get('promo') === 'true';
    const hv = searchParams.get('hasVideo') === 'true';

    if (handledKey.current !== locationKey) {
      handledKey.current = locationKey;
      // Our own update of ?q= while typing: the filters already match it
      if (ownSearch.current === searchParams.toString()) {
        ownSearch.current = null;
        return;
      }
      ownSearch.current = null;
      setGender(g || 'all');
      setCategory(c || 'all');
      setSubCategory(sub || 'all');
      setOccasion(occ || 'all');
      setBrand(br || 'all');
      setQuery(q || '');
      setOnlyWishlist(wl);
      setOnlyPromo(pr);
      setOnlyVideo(hv);
      setSortBy(s && ['balanced', 'personalFit', 'newest', 'bestseller', 'outfitValue', 'priceAsc', 'priceDesc'].includes(s)
        ? s as any : 'balanced');
      setOnlyInStock(false);
      setVisibleCount(24);
      setSize('all');
      setColor('all');
      setStyle('all');
      setMaxPrice(1800000);
    }
  }, [searchParams, locationKey]);

  // Keep ?q= in step with this page's search box, so the header box, the title and shared links agree with it
  useEffect(() => {
    const clean = query.trim();
    if (clean === (searchParams.get('q') ?? '')) return;
    const timer = window.setTimeout(() => {
      // A link was followed in the meantime: that visit decides the filters
      if (window.location.search !== search) return;
      const next = new URLSearchParams(searchParams);
      if (clean) next.set('q', clean);
      else next.delete('q');
      ownSearch.current = next.toString();
      setSearchParams(next, { replace: true, preventScrollReset: true });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, searchParams, search]);

  const brands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.brand) set.add(p.brand);
    });
    return Array.from(set).sort();
  }, [products]);

  const videoCount = useMemo(() => products.filter((p) => Boolean(p.reviewVideo)).length, [products]);

  const availableSubCategories = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((p) => {
      if (category !== 'all' && p.category !== category) return;
      if (gender === 'nam' && p.gender === 'nu') return;
      if (gender === 'nu' && p.gender === 'nam') return;
      if (gender === 'unisex' && p.gender !== 'unisex') return;
      counts.set(p.subCategory, (counts.get(p.subCategory) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [products, category, gender]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: 0 };
    products.forEach((p) => {
      if (gender === 'nam' && p.gender === 'nu') return;
      if (gender === 'nu' && p.gender === 'nam') return;
      if (gender === 'unisex' && p.gender !== 'unisex') return;
      counts.all += 1;
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [products, gender]);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        FILTER_SESSION_KEY,
        JSON.stringify({
          url: pathname + search, query, gender, category, subCategory, occasion, brand, size, color, style,
          maxPrice, onlyInStock, onlyWishlist, onlyPromo, onlyVideo, sortBy, visibleCount,
        })
      );
    } catch {}
  }, [visibleCount, pathname, search, query, gender, category, subCategory, occasion, brand, size, color, style, maxPrice, onlyInStock, onlyWishlist, onlyPromo, onlyVideo, sortBy]);

  // Natural-Language Smart Search (e.g. "áo nam đi biển dưới 350k", "đồ nữ công sở ống rộng")
  const cleanQuery = query.trim();
  const isNaturalIntent = cleanQuery.length >= 3 &&
    (cleanQuery.includes(' ') || /\d{2,4}k|dưới|trên|nam|nữ|công sở|biển|hẹn hò|ống rộng/i.test(cleanQuery));
  useEffect(() => {
    if (!isNaturalIntent) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      api
        .smartSearchProducts(cleanQuery)
        .then((res) => {
          if (cancelled) return;
          const understood = res.chips.length > 0 || res.products.length > 0;
          setSmart({ query: cleanQuery, ids: understood ? res.products.map((p: any) => p.id) : null, chips: res.chips || [] });
        })
        .catch(() => { if (!cancelled) setSmart({ query: cleanQuery, ids: null, chips: [] }); });
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [cleanQuery, isNaturalIntent]);
  const smartResult = isNaturalIntent && smart?.query === cleanQuery ? smart : null;
  const smartPending = isNaturalIntent && !smartResult;
  const smartMatchIds = smartResult?.ids ?? null;
  const smartChips = smartResult?.chips ?? [];

  const filtered = useMemo(() => {
    const q = query.trim();
    const smartRankMap = smartMatchIds ? new Map(smartMatchIds.map((id, idx) => [id, idx])) : null;
    let list = products.filter((p) => {
      if (collection && (!p.occasions.includes(collection.occasion) || !hasBuyableVariant(p) ||
          (collection.priceBelow !== undefined && p.price >= collection.priceBelow))) return false;
      if (onlyWishlist && !wishlistIds.includes(p.id)) return false;
      if (onlyPromo && !(p.originalPrice > p.price && p.inStock)) return false;
      if (onlyVideo && !p.reviewVideo) return false;
      if (gender === 'nam' && p.gender === 'nu') return false;
      if (gender === 'nu' && p.gender === 'nam') return false;
      if (gender === 'unisex' && p.gender !== 'unisex') return false;
      if (category !== 'all' && p.category !== category) return false;
      if (subCategory !== 'all' && p.subCategory.toLowerCase() !== subCategory.toLowerCase()) return false;
      if (occasion !== 'all' && !p.occasions.includes(occasion)) return false;
      if (brand !== 'all' && p.brand !== brand) return false;
      if (color !== 'all') {
        const matchColor =
          p.color === color ||
          (color === 'beige' && p.color === 'khaki') ||
          (color === 'grey' && p.color === 'charcoal') ||
          (color === 'espresso' && p.color === 'camel') ||
          p.colorOptions?.some(
            (o) =>
              o.colorKey === color ||
              (color === 'beige' && o.colorKey === 'khaki') ||
              (color === 'grey' && o.colorKey === 'charcoal') ||
              (color === 'espresso' && o.colorKey === 'camel')
          );
        if (!matchColor) return false;
      }
      if (style !== 'all' && !p.styles.includes(style)) return false;
      if (size !== 'all') {
        const allVars = p.colorOptions?.length
          ? p.colorOptions.flatMap((o) => o.variants || [])
          : p.variants;
        const hasSize = allVars.some((v) => v.size === size && (!onlyInStock || v.stock > 0));
        if (!hasSize) return false;
      }
      if (p.price > maxPrice) return false;
      if (onlyInStock && !p.inStock) return false;
      if (q) {
        if (smartRankMap) {
          if (!smartRankMap.has(p.id)) return false;
        } else {
          const colorNames = (p.colorOptions || []).map((o) => o.label).join(' ');
          if (!matchesSearch(`${p.name} ${p.brand || ''} ${p.sku} ${p.subCategory} ${p.colorLabel} ${colorNames} ${p.material}`, q)) return false;
        }
      }
      return true;
    });

    if (smartRankMap && sortBy === 'balanced') {
      list = [...list].sort((a, b) => (smartRankMap.get(a.id) ?? 999) - (smartRankMap.get(b.id) ?? 999));
    } else if (sortBy === 'personalFit') {
      list = [...list].sort(
        (a, b) =>
          (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0) ||
          (b.personalFit?.score || 0) - (a.personalFit?.score || 0) ||
          b.soldCount - a.soldCount
      );
    } else if (sortBy === 'balanced') {
      list = [...list].sort(
        (a, b) =>
          (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0) ||
          (outfitScores?.[b.id]?.S || 0) - (outfitScores?.[a.id]?.S || 0)
      );
    } else if (sortBy === 'newest') {
      list = [...list].sort((a, b) => catalogDate(b) - catalogDate(a));
    } else if (sortBy === 'bestseller') {
      list = [...list].sort((a, b) => (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0) || b.soldCount - a.soldCount);
    } else if (sortBy === 'outfitValue') {
      list = [...list].sort(
        (a, b) =>
          (b.inStock ? 1 : 0) - (a.inStock ? 1 : 0) ||
          (outfitScores?.[b.id]?.newOutfitsCount || 0) - (outfitScores?.[a.id]?.newOutfitsCount || 0)
      );
    } else if (sortBy === 'priceAsc') {
      list = [...list].sort((a, b) => a.price - b.price);
    } else {
      list = [...list].sort((a, b) => b.price - a.price);
    }

    return list;
  }, [
    products,
    outfitScores,
    query,
    smartMatchIds,
    collection,
    gender,
    category,
    subCategory,
    occasion,
    brand,
    size,
    color,
    style,
    maxPrice,
    onlyInStock,
    onlyWishlist,
    onlyPromo,
    onlyVideo,
    wishlistIds,
    sortBy,
  ]);

  const resetFilters = () => {
    setVisibleCount(24);
    setQuery('');
    setGender('all');
    setCategory('all');
    setSubCategory('all');
    setOccasion('all');
    setBrand('all');
    setSize('all');
    setColor('all');
    setStyle('all');
    setMaxPrice(1800000);
    setOnlyInStock(false);
    setOnlyWishlist(false);
    setOnlyPromo(false);
    setOnlyVideo(false);
    setSortBy('balanced');
    if (search) setSearchParams({});
  };

  const pageHeading = useMemo(() => {
    if (collection) return vi ? collection.title : collection.titleEn;
    if (query.trim()) return vi ? `Kết quả cho “${query.trim()}”` : `Results for “${query.trim()}”`;
    if (onlyWishlist) return vi ? 'Sản phẩm đã lưu yêu thích' : 'Saved Wishlist';
    if (onlyVideo && gender === 'all' && category === 'all') {
      return vi ? 'Sản phẩm có video' : 'Products with video';
    }
    if (onlyPromo && gender === 'all' && category === 'all') return vi ? 'Đang giảm giá' : 'On sale';
    if (brand !== 'all' && category === 'all') return brand;
    const garment = subCategory !== 'all' ? subCategory : category !== 'all' ? GARMENTS[category]?.[vi ? 0 : 1] : '';
    const who = { nam: vi ? 'nam' : 'Men’s', nu: vi ? 'nữ' : 'Women’s', unisex: 'unisex' }[gender] ?? '';
    const wear = OCCASION_WEAR[occasion]?.[vi ? 0 : 1];
    if (!garment && !who && !wear) return vi ? 'Tất cả sản phẩm' : 'All products';
    // "Áo khoác nữ đi làm", "Women's jackets on sale". A type can name its wearer already.
    const offer = onlyPromo ? (vi ? 'giảm giá' : 'on sale') : onlyVideo ? (vi ? 'có video' : 'with video') : '';
    if (vi) return [garment || 'Đồ', !garment?.toLowerCase().endsWith(` ${who}`) && who, wear || offer].filter(Boolean).join(' ');
    const title = [who, garment?.toLowerCase() || wear || 'clothing', offer].filter(Boolean).join(' ');
    return title[0].toUpperCase() + title.slice(1);
  }, [collection, query, onlyWishlist, onlyVideo, onlyPromo, gender, subCategory, brand, category, occasion, vi]);

  const activeChips: Array<{ label: string; onClear: () => void }> = [];
  if (gender !== 'all') activeChips.push({ label: GENDERS.find((g) => g.key === gender)?.label || gender, onClear: () => setGender('all') });
  if (category !== 'all') activeChips.push({ label: CATEGORIES.find((c) => c.key === category)?.label || category, onClear: () => { setCategory('all'); setSubCategory('all'); } });
  if (subCategory !== 'all') activeChips.push({ label: subCategory, onClear: () => setSubCategory('all') });
  if (occasion !== 'all') activeChips.push({ label: OCCASIONS.find((o) => o.key === occasion)?.label || occasion, onClear: () => setOccasion('all') });
  if (brand !== 'all') activeChips.push({ label: `${vi ? 'Dòng' : 'Line'}: ${brand}`, onClear: () => setBrand('all') });
  if (query.trim()) activeChips.push({ label: `${vi ? 'Từ khóa' : 'Search'}: ${query.trim()}`, onClear: () => setQuery('') });
  if (size !== 'all') activeChips.push({ label: `Size ${size}`, onClear: () => setSize('all') });
  if (color !== 'all') activeChips.push({ label: COLORS.find((c) => c.key === color)?.label || color, onClear: () => setColor('all') });
  if (style !== 'all') activeChips.push({ label: STYLES.find((s) => s.key === style)?.label || style, onClear: () => setStyle('all') });
  if (maxPrice < 1800000) activeChips.push({ label: `${vi ? 'Tối đa' : 'Up to'} ${formatVnd(maxPrice)}`, onClear: () => setMaxPrice(1800000) });
  if (onlyInStock) activeChips.push({ label: vi ? 'Còn hàng' : 'In stock', onClear: () => setOnlyInStock(false) });
  if (onlyWishlist) activeChips.push({ label: vi ? 'Đã lưu yêu thích' : 'Wishlist', onClear: () => setOnlyWishlist(false) });
  if (onlyVideo) activeChips.push({ label: vi ? 'Có Video Review' : 'Has Video Review', onClear: () => setOnlyVideo(false) });
  if (onlyPromo) activeChips.push({ label: vi ? 'Đang ưu đãi' : 'On Sale', onClear: () => setOnlyPromo(false) });

  const filterCount = activeChips.length - (query.trim() ? 1 : 0);
  const hasOtherFilters = activeChips.length > (query.trim() ? 1 : 0) || Boolean(collection);

  // The banner follows the page, not the finer filters, so it stays still while someone picks a size or a colour
  const plainTitle = Boolean(query.trim()) || onlyWishlist;
  const bannerProducts = useMemo(
    () =>
      plainTitle
        ? []
        : products.filter(
            (p) =>
              (gender === 'all' || p.gender === gender || (gender !== 'unisex' && p.gender === 'unisex')) &&
              (category === 'all' || p.category === category) &&
              (subCategory === 'all' || p.subCategory.toLowerCase() === subCategory.toLowerCase()) &&
              (brand === 'all' || p.brand === brand) &&
              (occasion === 'all' || p.occasions.includes(occasion)) &&
              (!onlyPromo || (p.originalPrice > p.price && p.inStock)) &&
              (!onlyVideo || Boolean(p.reviewVideo)) &&
              (!collection || (p.occasions.includes(collection.occasion) && (collection.priceBelow === undefined || p.price < collection.priceBelow)))
          ),
    [plainTitle, products, gender, category, subCategory, brand, occasion, onlyPromo, onlyVideo, collection]
  );
  // Pages without a department of their own, such as a brand, take the one their products belong to
  const genders = new Set(bannerProducts.map((p) => p.gender));
  const bannerGender = gender !== 'all' || genders.has('nam') === genders.has('nu') ? gender : genders.has('nam') ? 'nam' : 'nu';
  const onlyExtras = bannerProducts.length > 0 && bannerProducts.every((p) => p.category === 'footwear' || p.category === 'accessory');
  const bannerCategory = category === 'all' && onlyExtras ? 'accessory' : category;
  const bannerText = useMemo(() => {
    if (collection) return vi ? collection.description : undefined;
    if (!bannerProducts.length) return undefined;
    const types = [...new Set(bannerProducts.map((p) => p.subCategory))];
    // Two walls side by side leave no room for a list
    if (vi && types.length > 1 && (category === 'accessory' || (category !== 'all' && bannerGender !== 'all'))) {
      const list = types.slice(0, 4).join(', ').toLowerCase();
      return list[0].toUpperCase() + list.slice(1) + (types.length > 4 ? '…' : '');
    }
    const from = formatVnd(Math.min(...bannerProducts.map((p) => p.price)));
    return vi ? `Giá từ ${from}` : `From ${from}`;
  }, [bannerProducts, collection, category, bannerGender, vi]);

  const filterControls = (
    <div className="divide-y divide-[#E5E7EB] text-[13.5px]">
      <div className="grid grid-cols-4 gap-1 pb-4" role="group" aria-label={vi ? 'Giới tính' : 'Gender'}>
        {GENDERS.map((g) => (
          <button
            key={g.key}
            type="button"
            aria-pressed={gender === g.key}
            onClick={() => {
              setGender(g.key);
              setSubCategory('all');
            }}
            className={`min-h-[40px] rounded-lg px-1 text-[13px] font-bold transition cursor-pointer ${
              gender === g.key ? 'bg-[#141722] text-white' : 'bg-[#F4F5F7] text-[#4B5163] hover:text-[#141722]'
            }`}
          >
            {g.label.replace(/^Đồ /, '')}
          </button>
        ))}
      </div>

      {/* Category Accordion: the chosen category opens its garment types */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleSection('category')}
          className="flex w-full items-center justify-between py-1 font-heading text-[14px] font-extrabold text-[#141722] cursor-pointer"
        >
          <span>{vi ? 'Danh mục sản phẩm' : 'Categories'}</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${openSections.category ? 'rotate-180' : ''}`} />
        </button>
        {openSections.category && (
          <div className="mt-2.5 flex flex-col gap-1">
            {CATEGORIES.map((c) => (
              <div key={c.key}>
              <button
                type="button"
                onClick={() => {
                  setCategory(c.key);
                  setSubCategory('all');
                }}
                aria-pressed={category === c.key}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-[13px] transition cursor-pointer ${
                  category === c.key
                    ? 'bg-[#141722] font-bold text-white'
                    : 'text-[#596070] hover:bg-[#F8F9FB] hover:text-[#141722]'
                }`}
              >
                <span className="text-left">{c.label}</span>
                <span className={`price-num text-[11.5px] ${category === c.key ? 'text-white/80' : 'text-[#6B7280]'}`}>
                  {categoryCounts[c.key] || 0}
                </span>
              </button>
              {category === c.key && c.key !== 'all' && availableSubCategories.length > 1 && (
                <div className="my-1 ml-3 flex flex-col border-l border-[#E5E7EB] pl-2">
                  {availableSubCategories.map((sc) => {
                    const chosen = subCategory.toLowerCase() === sc.name.toLowerCase();
                    return (
                      <button
                        key={sc.name}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => setSubCategory(chosen ? 'all' : sc.name)}
                        className={`flex min-h-[36px] items-center justify-between rounded-lg px-2.5 text-left text-[13px] transition cursor-pointer ${
                          chosen ? 'bg-[#EEF3FF] font-bold text-[#2F45C5]' : 'text-[#596070] hover:text-[#141722]'
                        }`}
                      >
                        {sc.name}
                        <span className="price-num text-[12px]">{sc.count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Size Chips Accordion */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleSection('size')}
          className="flex w-full items-center justify-between py-1 font-heading text-[14px] font-extrabold text-[#141722] cursor-pointer"
        >
          <span>{vi ? 'Kích cỡ' : 'Size'}</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${openSections.size ? 'rotate-180' : ''}`} />
        </button>
        {openSections.size && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSize(sz)}
                className={`min-h-[36px] min-w-[44px] rounded-lg border px-2.5 text-[12.5px] font-bold transition cursor-pointer ${
                  size === sz
                    ? 'border-[#141722] bg-[#141722] text-white'
                    : 'border-[#E5E7EB] bg-white text-[#596070] hover:border-[#141722]'
                }`}
              >
                {sz === 'all' ? (vi ? 'Tất cả' : 'All') : sz}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Colors Accordion */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleSection('color')}
          className="flex w-full items-center justify-between py-1 font-heading text-[14px] font-extrabold text-[#141722] cursor-pointer"
        >
          <span>{vi ? 'Màu sắc' : 'Color'}</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${openSections.color ? 'rotate-180' : ''}`} />
        </button>
        {openSections.color && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setColor(c.key)}
                className={`flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition cursor-pointer ${
                  color === c.key
                    ? 'border-2 border-[#141722] bg-[#F8F9FB] font-bold text-[#141722]'
                    : 'border-[#E5E7EB] bg-white text-[#596070] hover:border-[#9CA3AF]'
                }`}
              >
                {c.hex && (
                  <span className="h-3.5 w-3.5 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                )}
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* FitMate Line, Occasion & Style Accordion */}
      <div className="py-4">
        <button
          type="button"
          onClick={() => toggleSection('brand')}
          className="flex w-full items-center justify-between py-1 font-heading text-[14px] font-extrabold text-[#141722] cursor-pointer"
        >
          <span>{vi ? 'Dòng sản phẩm FITMATE & Nhu cầu' : 'FITMATE Line & Occasion'}</span>
          <ChevronDown className={`h-4 w-4 transition-transform ${openSections.brand ? 'rotate-180' : ''}`} />
        </button>
        {openSections.brand && (
          <div className="mt-2.5 space-y-3">
            {brands.length > 1 && (
              <div>
                <label className="text-[12px] font-bold text-[#596070]">{vi ? 'Dòng sản phẩm FITMATE' : 'FITMATE Line'}</label>
                <select
                  aria-label={vi ? 'Dòng sản phẩm' : 'Line'}
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px] font-medium text-[#141722]"
                >
                  <option value="all">{vi ? `Tất cả ${brands.length} dòng FITMATE` : `All ${brands.length} FITMATE Lines`}</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="text-[12px] font-bold text-[#596070]">{vi ? 'Nhu cầu mặc' : 'Occasion'}</label>
              <select
                aria-label={vi ? 'Nhu cầu mặc' : 'Occasion'}
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px] font-medium text-[#141722]"
              >
                {OCCASIONS.map((o) => (
                  <option key={o.key} value={o.key}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[12px] font-bold text-[#596070]">{vi ? 'Phong cách' : 'Style'}</label>
              <select
                aria-label={vi ? 'Phong cách' : 'Style'}
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-[#D1D5DB] bg-white px-3 text-[13px] font-medium text-[#141722]"
              >
                {STYLES.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Price & Toggles */}
      <div className="py-4 space-y-4">
        <div>
          <div className="flex items-center justify-between text-[13.5px]">
            <span className="font-heading font-extrabold text-[#141722]">{vi ? 'Khoảng giá tối đa' : 'Max Price'}</span>
            <span className="price-num font-bold text-[#2F45C5]">{formatVnd(maxPrice)}</span>
          </div>
          <input
            type="range"
            min={150000}
            max={1800000}
            step={50000}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            aria-label={vi ? 'Khoảng giá tối đa' : 'Max price'}
            className="fm-range mt-2.5 w-full"
          />
        </div>

        <div className="space-y-2 pt-1 text-[13px]">
          <label className="flex min-h-[32px] items-center gap-2.5 text-[#141722] font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={onlyVideo}
              onChange={(e) => setOnlyVideo(e.target.checked)}
              className="h-4 w-4 accent-[#141722]"
            />
            <span>{vi ? `Có Video Lên Dáng (${videoCount})` : `With Video (${videoCount})`}</span>
          </label>
          <label className="flex min-h-[32px] items-center gap-2.5 text-[#141722] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyInStock}
              onChange={(e) => setOnlyInStock(e.target.checked)}
              className="h-4 w-4 accent-[#141722]"
            />
            <span>{vi ? 'Chỉ hiện sản phẩm còn hàng' : 'In stock only'}</span>
          </label>
          <label className="flex min-h-[32px] items-center gap-2.5 text-[#141722] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyPromo}
              onChange={(e) => setOnlyPromo(e.target.checked)}
              className="h-4 w-4 accent-[#141722]"
            />
            <span>{vi ? 'Đang có ưu đãi giảm giá' : 'On Sale'}</span>
          </label>
          <label className="flex min-h-[32px] items-center gap-2.5 text-[#141722] cursor-pointer">
            <input
              type="checkbox"
              checked={onlyWishlist}
              onChange={(e) => setOnlyWishlist(e.target.checked)}
              className="h-4 w-4 accent-[#141722]"
            />
            <span>{vi ? `Đã lưu yêu thích (${wishlistIds.length})` : `Wishlist (${wishlistIds.length})`}</span>
          </label>
        </div>

        <button
          type="button"
          onClick={resetFilters}
          className="btn-neutral flex w-full items-center justify-center gap-2 text-[13px] cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {vi ? 'Đặt lại toàn bộ lọc' : 'Reset all filters'}
        </button>
        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setProfileModalOpen(true);
          }}
          className="flex min-h-[40px] w-full items-center justify-center gap-1.5 text-[13px] font-bold text-[#2F45C5] hover:underline cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {vi ? 'Trắc nghiệm dáng & tông da' : 'Body & color quiz'}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {!plainTitle && (
        <CategoryBanner
          title={pageHeading}
          description={bannerText}
          gender={bannerGender}
          category={bannerCategory}
          subCategory={subCategory}
          onSale={onlyPromo}
          campus={Boolean(collection)}
        />
      )}
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 lg:px-8">
        {plainTitle && (
          <h1 className="mb-4 text-balance break-words pt-1 text-[clamp(24px,7vw,30px)] leading-[1.2] sm:mb-6 sm:pt-3 sm:text-[clamp(32px,3.4vw,48px)]" style={BOOTH}>
            {pageHeading}
          </h1>
        )}

        {/* Result count, filter button (phones), sort and grid. All filters live in the panel. */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-2.5 sm:gap-4 sm:pb-4">
          <div>
            {smartChips.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                <span className="inline-flex items-center gap-1 font-bold text-[#2F45C5]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Tìm kiếm thông minh:
                </span>
                {smartChips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full bg-[#EEF3FF] px-2.5 py-0.5 font-bold text-[#2F45C5]"
                  >
                    {chip}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[11.5px] font-semibold text-[#6B7280] hover:text-[#141722] underline ml-1 cursor-pointer"
                >
                  Xóa
                </button>
              </div>
            )}
            <p className="text-[13px] text-[#596070] sm:text-[14px]">
              {vi ? (
                <>
                  Hiển thị <strong className="text-[#141722]">{filtered.length}</strong> thiết kế
                </>
              ) : (
                <>
                  Showing <strong className="text-[#141722]">{filtered.length}</strong> styles
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="btn-secondary inline-flex items-center gap-2 px-4 text-[13.5px] lg:hidden cursor-pointer"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>{vi ? 'Bộ lọc' : 'Filters'}{filterCount > 0 ? ` (${filterCount})` : ''}</span>
            </button>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label={vi ? 'Sắp xếp sản phẩm' : 'Sort products'}
              className="h-10 max-w-full rounded-full border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#141722] sm:px-4 sm:text-[13px] focus:border-[#141722] focus:outline-none"
            >
              <option value="balanced">{vi ? 'Đề xuất nổi bật' : 'Featured'}</option>
              {user && <option value="personalFit">{vi ? 'Hợp dáng & tông da tôi nhất' : 'Best Match for My Body'}</option>}
              <option value="newest">{vi ? 'Mới nhất' : 'Newest'}</option>
              <option value="bestseller">{vi ? 'Bán chạy nhất' : 'Best Selling'}</option>
              <option value="outfitValue">{vi ? 'Dễ phối đồ nhất' : 'Most Versatile'}</option>
              <option value="priceAsc">{vi ? 'Giá: Thấp đến Cao' : 'Price: Low to High'}</option>
              <option value="priceDesc">{vi ? 'Giá: Cao đến Thấp' : 'Price: High to Low'}</option>
            </select>

            {/* Zara / Routine Grid Density Switcher (Desktop) */}
            <div
              className="hidden xl:inline-flex items-center rounded-full border border-[#D1D5DB] bg-[#F8F9FB] p-0.5"
              role="group"
              aria-label="Chế độ xem lưới"
            >
              <button
                type="button"
                onClick={() => setGridCols(3)}
                title="Lưới 3 cột lớn"
                aria-label="Lưới 3 cột"
                className={`flex h-8.5 w-9 items-center justify-center rounded-full transition cursor-pointer ${
                  gridCols === 3 ? 'bg-[#141722] text-white' : 'text-[#596070] hover:text-[#141722]'
                }`}
              >
                <Columns3 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setGridCols(4)}
                title="Lưới 4 cột tiêu chuẩn"
                aria-label="Lưới 4 cột"
                className={`flex h-8.5 w-9 items-center justify-center rounded-full transition cursor-pointer ${
                  gridCols === 4 ? 'bg-[#141722] text-white' : 'text-[#596070] hover:text-[#141722]'
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={chip.onClear}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] border border-[#C5D5FF] px-3 py-1 text-[12px] font-bold text-[#4658CF] hover:bg-[#C5D5FF]/50 cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={resetFilters}
              className="text-[12px] font-semibold text-[#5A6075] hover:text-[#4658CF] underline ml-1 cursor-pointer"
            >
              {vi ? 'Xóa tất cả' : 'Clear all'}
            </button>
          </div>
        )}

        {/* Main Layout */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-36 rounded-2xl border border-[#E4E7F1] bg-white p-5">
              {filterControls}
            </div>
          </aside>

          <div className="lg:col-span-9">
            {listPending || filtered.length === 0 ? (
              listPending || smartPending ? (
                <p role="status" className="py-16 text-center text-[14.5px] text-[#5A6075]">
                  {vi ? 'Đang tìm sản phẩm…' : 'Searching…'}
                </p>
              ) : (
              <div className="rounded-2xl border border-[#E4E7F1] bg-white px-5 py-12 text-center sm:px-12">
                <p className="break-words font-heading text-[19px] font-bold text-[#222637]">
                  {query.trim()
                    ? vi ? `Không tìm thấy sản phẩm cho “${query.trim()}”` : `No products found for “${query.trim()}”`
                    : vi ? 'Chưa có sản phẩm khớp với bộ lọc hiện tại' : 'No products match current filters'}
                </p>
                <p className="mx-auto mt-1.5 max-w-[56ch] text-[14.5px] text-[#5A6075]">
                  {query.trim() && (vi
                    ? 'Bạn hãy kiểm tra lại chính tả hoặc thử từ khóa ngắn hơn. '
                    : 'Check the spelling or try a shorter keyword. ')}
                  {hasOtherFilters
                    ? vi
                      ? 'Bỏ bớt bộ lọc, chọn kích cỡ khác hoặc mở rộng khoảng giá cũng giúp xem thêm mẫu.'
                      : 'Removing filters, changing the size or raising the price limit also shows more items.'
                    : null}
                </p>
                {query.trim() && (
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <span className="text-[13px] text-[#5A6075]">{vi ? 'Thử tìm:' : 'Try:'}</span>
                    {['Áo polo', 'Áo sơ mi', 'Quần jeans', 'Sneaker', 'Túi đeo chéo'].map((keyword) => (
                      <button key={keyword} type="button" onClick={() => { setSearchParams({ q: keyword }); }}
                        className="min-h-[36px] cursor-pointer rounded-full border border-[#D1D5DB] bg-white px-3.5 text-[13px] font-semibold text-[#141722] hover:border-[#141722]">
                        {keyword}
                      </button>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-primary mt-5 px-6 text-[14px] cursor-pointer"
                >
                  {vi ? 'Xem toàn bộ sản phẩm' : 'View all products'}
                </button>
              </div>
              )
            ) : (
              <>
                <div
                  className={`grid grid-cols-2 gap-x-3.5 gap-y-7 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-9 ${
                    gridCols === 4 ? 'xl:grid-cols-4' : 'xl:grid-cols-3'
                  }`}
                >
                  {filtered.slice(0, visibleCount).map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
                {filtered.length > visibleCount && (
                  <div className="mt-8 text-center">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + 24)}
                      className="btn-secondary px-8 text-[14.5px] cursor-pointer"
                    >
                      {vi
                        ? `Xem thêm sản phẩm (${filtered.length - visibleCount} mẫu còn lại)`
                        : `Load more (${filtered.length - visibleCount} remaining)`}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Slide-Up Filter Bottom Sheet */}
        {drawerOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
            <div className="absolute inset-0 bg-[#141722]/50 backdrop-blur-[2px]" onClick={() => setDrawerOpen(false)} />
            <div className="relative z-10 flex max-h-[86vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl">
              <div className="flex justify-center pt-2.5 pb-1">
                <span className="h-1.5 w-12 rounded-full bg-[#D1D5DB]" />
              </div>
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3">
                <div>
                  <h2 className="font-heading text-[17px] font-extrabold text-[#141722]">
                    {vi ? 'Bộ lọc sản phẩm' : 'Product Filters'}
                  </h2>
                  <p className="text-[11.5px] text-[#596070]">
                    {vi ? `Đang khớp ${filtered.length} thiết kế` : `Matching ${filtered.length} styles`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F4F5F7] text-[#141722]"
                  aria-label="Đóng bộ lọc"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-3">{filterControls}</div>
              <div className="flex items-center gap-2.5 border-t border-[#E5E7EB] bg-white px-5 py-3.5">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-neutral h-11 px-4 text-[13.5px] cursor-pointer"
                >
                  {vi ? 'Đặt lại' : 'Reset'}
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="btn-primary h-11 flex-1 text-[14px] cursor-pointer"
                >
                  {vi ? `Áp dụng · Xem ${filtered.length} mẫu` : `Apply · View ${filtered.length} items`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
