import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Wand2,
  Camera,
  ShoppingBag,
  Ruler,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Heart,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Star,
  CheckCircle2,
  Sparkles,
  Plus,
  Minus,
  RefreshCw,
  ShieldCheck,
  Truck,
  Store,
  Award,
  Check,
  ZoomIn,
  X,
  Share2,
  Scale,
  MapPin,
  Bell,
  Flame,
  Eye,
} from 'lucide-react';
import { api, formatVnd } from '../lib/api';
import { setPageSeo } from '../lib/seo';
import { useApp } from '../context/AppContext';
import { ProductCard } from '../components/ProductCard';
import { FitFinderModal } from '../components/FitFinderModal';
import { ProductReviewsSection } from '../components/product/ProductReviewsSection';
import type { Product, ColorOption, OutfitValueData, ProductReview } from '../types';

type MediaSlide =
  | { type: 'video'; key: string; poster: string }
  | { type: 'image'; key: string; url: string; index: number };

/**
 * FitMate 5.4 Product Detail Page — Shopee-style Unified Video + Photo Gallery
 * - When a product has a real reviewVideo, Slot #1 (index 0) IS the Video and AUTOPLAYS immediately upon opening!
 * - Shopper can seamlessly click any photo thumbnail (or < / > arrows) to browse photos, and click Thumbnail #1 (with ▶ icon) anytime to replay video.
 */
export function ProductDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    products,
    addToCart,
    loadOutfitIntoFitting,
    profile,
    user,
    openAuthModal,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    setAppliedVoucher,
    setCartOpen,
    recentlyViewedIds,
    recordRecentlyViewed,
    notify,
    lang,
  } = useApp();
  const vi = lang === 'vi';

  const [product, setProduct] = useState<Product | null>(null);
  const [outfitValue, setOutfitValue] = useState<OutfitValueData | null>(null);
  const [sizeAdvice, setSizeAdvice] = useState<any>(null);
  const [comparison, setComparison] = useState<any>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [fitBreakdown, setFitBreakdown] = useState<{ tightPct: number; perfectPct: number; loosePct: number }>({
    tightPct: 0,
    perfectPct: 90,
    loosePct: 10,
  });
  const [mixAndMatch, setMixAndMatch] = useState<Product[]>([]);
  const [bundleCheckedIds, setBundleCheckedIds] = useState<string[]>([]);
  const [bundleSizes, setBundleSizes] = useState<Record<string, string>>({});
  const [storeStockOpen, setStoreStockOpen] = useState(false);
  const [restockSize, setRestockSize] = useState<string | null>(null);
  const [restockContact, setRestockContact] = useState<string>(user?.phone || user?.email || '');
  const [restockBusy, setRestockBusy] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [sizeError, setSizeError] = useState<string | null>(null);
  const [showAllOutfits, setShowAllOutfits] = useState(false);
  const [showSizeChart, setShowSizeChart] = useState(false);
  const [fitFinderOpen, setFitFinderOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomHover, setZoomHover] = useState(false);
  const [zoomPos, setZoomPos] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [showStickyDesktopBar, setShowStickyDesktopBar] = useState(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyDesktopBar(window.scrollY > 560);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!product) return;
    const allItems = [product, ...mixAndMatch];
    setBundleCheckedIds(allItems.map((p) => p.id));
    const initSizes: Record<string, string> = {};
    for (const item of allItems) {
      const firstAvail = item.variants?.find((v) => v.stock > 0)?.size || item.variants?.[0]?.size || 'M';
      initSizes[item.id] = item.id === product.id && selectedSize ? selectedSize : firstAvail;
    }
    setBundleSizes(initSizes);
  }, [product?.id, mixAndMatch]);

  // Native HTML5 video player state (Shopee-style muted autoplay + 1-click unmute/pause)
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoTimeLabel, setVideoTimeLabel] = useState('0:00');

  const [heightCm, setHeightCm] = useState(profile?.measurements?.heightCm || 172);
  const [weightKg, setWeightKg] = useState(profile?.measurements?.weightKg || 64);
  const [fitPref, setFitPref] = useState<'slim' | 'regular' | 'relaxed'>(
    profile?.measurements?.fitPreference || 'relaxed'
  );

  useEffect(() => {
    if (!id) return;
    const cached = products.find((p) => p.id === id);
    if (cached) {
      setProduct(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setSizeError(null);
    setQuantity(1);
    setIsPlaying(true);
    setIsMuted(true);
    setVideoProgress(0);

    const reqColorParam = (new URLSearchParams(window.location.search).get('color') || '').trim().toLowerCase();

    api
      .getProduct(id)
      .then((res) => {
        const loadedProd: Product = res.product;
        setProduct(loadedProd);
        setOutfitValue(res.outfitValue);
        setSizeAdvice(res.sizeAdvice);
        setComparison(res.comparison);
        setReviews(res.reviews || []);
        if (res.fitBreakdown) setFitBreakdown(res.fitBreakdown);
        setMixAndMatch(res.mixAndMatch || []);
        recordRecentlyViewed(loadedProd.id);
        setPageSeo({
          title: `${loadedProd.name} (${formatVnd(loadedProd.price)}) | FITMATE`,
          description: `${loadedProd.name} — ${loadedProd.brand || 'FITMATE'}. ${loadedProd.description || ''}`.slice(0, 165),
          image: loadedProd.image,
        });

        const opts = loadedProd.colorOptions || [];
        const matchedIdx = reqColorParam
          ? opts.findIndex(
              (o) =>
                o.slug === reqColorParam ||
                o.slug.startsWith(`${reqColorParam}-`) ||
                o.colorKey === reqColorParam
            )
          : -1;
        const localDefaultIdx = Math.max(
          0,
          opts.findIndex((o) => !o.linkedProductId || o.linkedProductId === loadedProd.id)
        );
        const effOpt = opts[matchedIdx >= 0 ? matchedIdx : localDefaultIdx];
        const varPool = effOpt?.variants?.length ? effOpt.variants : loadedProd.variants;

        // If URL specifies a secondary color (?color=...), show that color's photo right away; otherwise autoplay Video if available
        if (matchedIdx > 0 && (!effOpt?.linkedProductId || effOpt.linkedProductId === loadedProd.id)) {
          setActiveSlideIdx(loadedProd.reviewVideo ? 1 : 0);
        } else {
          setActiveSlideIdx(0);
        }

        const firstStock =
          varPool.find((v: any) => v.size === res.sizeAdvice?.recommendedSize && v.stock > 0) ||
          varPool.find((v: any) => v.stock > 0);
        setSelectedSize(firstStock?.size || '');
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [id]);

  // Resolve color options & active color synced with ?color=<slug> (Coolmate UX)
  const colorOptions: ColorOption[] = useMemo(() => {
    if (!product) return [];
    if (product.colorOptions && product.colorOptions.length > 0) return product.colorOptions;
    return [
      {
        slug: 'mac-dinh',
        colorKey: product.color,
        label: product.colorLabel,
        hex: product.colorHex,
        image: product.image,
        images: product.images?.length ? product.images : [product.image],
        variants: product.variants,
      },
    ];
  }, [product]);

  const urlColorQuery = (searchParams.get('color') || '').trim().toLowerCase();

  const activeColorOpt: ColorOption | null = useMemo(() => {
    if (!product || colorOptions.length === 0) return null;
    if (urlColorQuery) {
      const bySlug = colorOptions.find(
        (o) =>
          (!o.linkedProductId || o.linkedProductId === product.id) &&
          (o.slug === urlColorQuery || o.slug.startsWith(`${urlColorQuery}-`) || o.colorKey === urlColorQuery)
      );
      if (bySlug) return bySlug;
    }
    return (
      colorOptions.find((o) => o.linkedProductId === product.id) ||
      colorOptions.find((o) => !o.linkedProductId) ||
      colorOptions[0]
    );
  }, [product, colorOptions, urlColorQuery]);

  const activeVariants = useMemo(() => {
    if (!product) return [];
    return activeColorOpt?.variants?.length ? activeColorOpt.variants : product.variants;
  }, [product, activeColorOpt]);

  // Unified gallery slides: [Video (Slot #1 if available), Active Color Photo 1, Photo 2, ...]
  const mediaSlides: MediaSlide[] = useMemo(() => {
    if (!product) return [];
    const slides: MediaSlide[] = [];
    if (product.reviewVideo) {
      slides.push({
        type: 'video',
        key: `video-${product.id}`,
        poster: product.reviewVideo.poster || activeColorOpt?.image || product.image,
      });
    }
    const imgs = activeColorOpt?.images?.length
      ? activeColorOpt.images
      : product.images?.length
      ? product.images
      : [product.image];
    imgs.forEach((url, idx) => {
      slides.push({ type: 'image', key: `${url}-${idx}`, url, index: idx });
    });
    return slides;
  }, [product, activeColorOpt]);

  const activeSlide = mediaSlides[activeSlideIdx] || mediaSlides[0];

  // Auto-trigger playback cleanly whenever user opens PDP or returns to Slide 0 (Video)
  useEffect(() => {
    if (activeSlide?.type === 'video' && videoRef.current) {
      videoRef.current.muted = isMuted;
      const playPromise = videoRef.current.play();
      if (playPromise) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    }
  }, [activeSlide?.type, product?.id]);

  const togglePlayPause = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const v = videoRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (v) v.muted = nextMuted;
  };

  const handleVideoTimeUpdate = () => {
    const v = videoRef.current;
    if (!v || !v.duration) return;
    setVideoProgress((v.currentTime / v.duration) * 100);
    const cur = Math.floor(v.currentTime);
    const dur = Math.floor(v.duration);
    setVideoTimeLabel(`${Math.floor(cur / 60)}:${String(cur % 60).padStart(2, '0')} / ${Math.floor(dur / 60)}:${String(dur % 60).padStart(2, '0')}`);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v || !v.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    v.currentTime = pct * v.duration;
  };

  const goPrevSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveSlideIdx((prev) => (prev <= 0 ? mediaSlides.length - 1 : prev - 1));
  };

  const goNextSlide = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveSlideIdx((prev) => (prev >= mediaSlides.length - 1 ? 0 : prev + 1));
  };

  const recalcSize = async () => {
    if (!product) return;
    const res = await api.adviseSize(product.id, { heightCm, weightKg, fitPreference: fitPref });
    setSizeAdvice(res);
    if (res.inStock) {
      setSelectedSize(res.recommendedSize);
      setSizeError(null);
    }
  };

  const handleSelectColorOption = (opt: ColorOption) => {
    if (!product) return;
    setSizeError(null);
    setQuantity(1);

    // If this color belongs to a linked sibling SKU (e.g. Biti's Hunter Orange / Olive / Black), navigate seamlessly
    if (opt.linkedProductId && opt.linkedProductId !== product.id) {
      navigate(`/product/${opt.linkedProductId}?color=${encodeURIComponent(opt.slug)}`);
      return;
    }

    // Intra-SKU colorway: sync ?color=<slug> in URL, jump gallery to that color's real photo, and keep valid size
    setSearchParams({ color: opt.slug }, { replace: true });
    setActiveSlideIdx(product.reviewVideo ? 1 : 0);

    const nextPool = opt.variants?.length ? opt.variants : product.variants;
    const stillValid = nextPool.find((v) => v.size === selectedSize && v.stock > 0);
    if (!stillValid) {
      const fallbackVar =
        nextPool.find((v) => v.size === sizeAdvice?.recommendedSize && v.stock > 0) ||
        nextPool.find((v) => v.stock > 0);
      setSelectedSize(fallbackVar?.size || '');
    }
  };

  const handleAddToCartClick = () => {
    if (!product) return;
    if (!selectedSize) {
      setSizeError(
        vi ? 'Vui lòng chọn kích cỡ trước khi thêm vào giỏ hàng.' : 'Please select a size before adding to cart.'
      );
      return;
    }
    setSizeError(null);
    addToCart(product, selectedSize, quantity, 'product-detail', activeColorOpt || undefined);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 animate-pulse">
          <div className="aspect-[4/5] rounded-2xl bg-[#E9EDF8] lg:col-span-5" />
          <div className="space-y-4 lg:col-span-7">
            <div className="h-8 w-2/3 rounded-lg bg-[#E9EDF8]" />
            <div className="h-6 w-1/3 rounded-lg bg-[#E9EDF8]" />
            <div className="h-24 w-full rounded-lg bg-[#E9EDF8]" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-24 text-center">
        <p className="font-heading text-[22px] font-bold text-[#222637]">
          {vi ? 'Không tìm thấy sản phẩm' : 'Product not found'}
        </p>
        <Link to="/shop" className="btn-primary mt-5 inline-flex items-center px-6 text-[14px]">
          {vi ? 'Quay lại danh mục' : 'Back to catalog'}
        </Link>
      </div>
    );
  }

  const activeVariant = activeVariants.find((v) => v.size === selectedSize);
  const activeColorTotalStock = activeVariants.reduce((sum, v) => sum + (v.stock || 0), 0);
  const outOfStock = activeColorTotalStock <= 0 && !product.inStock;
  const maxSelectableQty = Math.max(1, activeVariant?.stock || 10);
  const wished = wishlistIds.includes(product.id);
  const rv = product.reviewVideo;
  const activeColorLabel = activeColorOpt?.label || product.colorLabel;
  const activeColorHex = activeColorOpt?.hex || product.colorHex;
  const activeColorImage = activeColorOpt?.image || product.image;

  const productWithSelectedColor: Product = {
    ...product,
    color: activeColorOpt?.colorKey || product.color,
    colorLabel: activeColorLabel,
    colorHex: activeColorHex,
    image: activeColorImage,
    images: activeColorOpt?.images?.length ? activeColorOpt.images : product.images,
    variants: activeVariants,
  };

  const highlightsList =
    product.highlights && product.highlights.length > 0
      ? product.highlights
      : [
          `Chất liệu ${product.material} chọn lọc từ ${product.brand || 'FitMate'}, thoáng mát và giữ phom bền bỉ.`,
          `Thiết kế ${product.subCategory.toLowerCase()} chuẩn ${product.fitLabel.toLowerCase()}, dễ phối đi học, đi làm & dạo phố.`,
          'Hỗ trợ tư vấn kích cỡ theo chiều cao, cân nặng và ướm thử trực tuyến trước khi đặt mua.',
        ];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-12">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[13.5px] text-[#5A6075]">
        <Link to="/shop" className="inline-flex items-center gap-1.5 font-medium text-[#4658CF] hover:underline">
          <ArrowLeft className="h-4 w-4" />
          {vi ? 'Danh mục sản phẩm' : 'Catalog'}
        </Link>
        <span>/</span>
        <span>{product.subCategory}</span>
        <span>/</span>
        <span className="truncate text-[#222637] font-medium">{product.name}</span>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
        {/* ===============================================================
            LEFT GALLERY (Shopee-style: Autoplay Video at Slot #1 + Photo Strip below!)
        =============================================================== */}
        <div className="lg:col-span-5">
          <div className="sticky top-36 space-y-3">
            {/* Main 4:5 Media Frame (with Mobile Touch Swipe) */}
            <div
              onTouchStart={(e) => {
                touchStartXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (touchStartXRef.current === null || mediaSlides.length <= 1) return;
                const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartXRef.current;
                touchStartXRef.current = null;
                if (Math.abs(deltaX) > 45) {
                  if (deltaX < 0) setActiveSlideIdx((prev) => (prev + 1) % mediaSlides.length);
                  else setActiveSlideIdx((prev) => (prev - 1 + mediaSlides.length) % mediaSlides.length);
                }
              }}
              className="group relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-[#E4E7F1] bg-[#12141C]"
            >
              {activeSlide?.type === 'video' && rv ? (
                rv.localVideo ? (
                  /* Native HTML5 Video Player — 100% instant muted autoplay like Shopee! */
                  <div className="relative h-full w-full bg-black">
                    <video
                      ref={videoRef}
                      key={rv.localVideo}
                      src={rv.localVideo}
                      poster={rv.poster || product.image}
                      autoPlay
                      muted={isMuted}
                      loop
                      playsInline
                      onClick={togglePlayPause}
                      onTimeUpdate={handleVideoTimeUpdate}
                      onPlay={() => setIsPlaying(true)}
                      onPause={() => setIsPlaying(false)}
                      className="h-full w-full object-contain bg-black cursor-pointer"
                    />

                    {/* Center Play indicator ONLY when paused */}
                    {!isPlaying && (
                      <button
                        type="button"
                        onClick={togglePlayPause}
                        aria-label="Phát video"
                        className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 cursor-pointer"
                      >
                        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-black/65 text-white ring-2 ring-white/70 shadow-xl">
                          <Play className="h-7 w-7 fill-white ml-1" />
                        </span>
                      </button>
                    )}

                    {/* Bottom Clean Shopee-Style Video Controls */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 pb-3 pt-8 text-white"
                    >
                      {/* Scrubber Progress Bar */}
                      <div
                        onClick={handleSeek}
                        className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/30 cursor-pointer"
                      >
                        <div
                          className="h-full rounded-full bg-[#FFAA94] transition-all duration-100"
                          style={{ width: `${videoProgress}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={togglePlayPause}
                            aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition cursor-pointer"
                          >
                            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white ml-0.5" />}
                          </button>

                          <button
                            type="button"
                            onClick={toggleMute}
                            aria-label={isMuted ? 'Bật âm thanh' : 'Tắt âm thanh'}
                            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/15 px-2.5 text-[11.5px] font-semibold hover:bg-white/25 transition cursor-pointer"
                          >
                            {isMuted ? (
                              <>
                                <VolumeX className="h-3.5 w-3.5 text-[#FFAA94]" />
                                <span>{vi ? 'Bật tiếng' : 'Unmute'}</span>
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3.5 w-3.5 text-[#C5D5FF]" />
                                <span>{vi ? 'Đang bật' : 'Sound on'}</span>
                              </>
                            )}
                          </button>

                          <span className="price-num text-[11px] font-medium text-white/80">
                            {videoTimeLabel}
                          </span>
                        </div>

                        {mediaSlides.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setActiveSlideIdx(1)}
                            className="rounded-full bg-white/92 px-3 py-1 text-[11.5px] font-bold text-[#222637] hover:bg-white transition cursor-pointer"
                          >
                            {vi ? 'Xem ảnh →' : 'Photos →'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Official Autoplay Player: TikTok Player v1 (autoplay=1, clean full-bleed) & YouTube Embed (autoplay=1&mute=1&loop=1) */
                  <div className="relative h-full w-full bg-black">
                    <iframe
                      key={`${rv.platform}-${rv.videoId}`}
                      src={
                        rv.platform === 'tiktok'
                          ? `https://www.tiktok.com/player/v1/${rv.videoId}?autoplay=1&loop=1&controls=1&description=0&music_info=0&rel=0`
                          : `https://www.youtube.com/embed/${rv.videoId}?autoplay=1&mute=1&loop=1&playlist=${rv.videoId}&playsinline=1&rel=0&modestbranding=1&controls=1`
                      }
                      title={rv.title || `${product.name} review`}
                      className="h-full w-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                      allowFullScreen
                    />
                  </div>
                )
              ) : (
                /* Photo Slide with Interactive Hover Magnifier Zoom + Lightbox Trigger */
                <div
                  onMouseEnter={() => setZoomHover(true)}
                  onMouseLeave={() => setZoomHover(false)}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    setZoomPos({ x, y });
                  }}
                  onClick={() => setLightboxOpen(true)}
                  className="relative h-full w-full overflow-hidden bg-[#F4F2EE] cursor-zoom-in"
                >
                  <img
                    src={activeSlide?.type === 'image' ? activeSlide.url : product.image}
                    alt={product.name}
                    style={
                      zoomHover
                        ? { transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`, transform: 'scale(1.85)' }
                        : undefined
                    }
                    className="h-full w-full object-cover transition-transform duration-150 ease-out"
                  />
                  {product.badge && (
                    <span className="pointer-events-none absolute left-3.5 top-3.5 rounded-lg bg-white/95 px-3 py-1 text-[12px] font-semibold text-[#141722] shadow-xs">
                      {product.badge}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxOpen(true);
                    }}
                    className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-1.5 rounded-full bg-white/92 px-3 py-1 text-[11.5px] font-bold text-[#141722] shadow-xs backdrop-blur-xs hover:bg-white cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" />
                    <span>{vi ? 'Soi chất vải' : 'Zoom'}</span>
                  </button>
                  <span className="price-num pointer-events-none absolute bottom-3.5 right-3.5 rounded-full bg-[#141722]/75 px-2.5 py-1 text-[11.5px] font-bold text-white backdrop-blur-xs">
                    {activeSlideIdx + 1} / {mediaSlides.length}
                  </span>
                </div>
              )}

              {/* Wishlist Heart Button (always accessible top-right) */}
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Lưu yêu thích"
                className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/92 text-[#222637] shadow-sm hover:scale-105 transition cursor-pointer"
              >
                <Heart className={`h-5 w-5 ${wished ? 'fill-[#FF6B57] text-[#FF6B57]' : ''}`} />
              </button>

              {/* Shopee-style Left/Right Carousel Arrows — always clearly visible so switching Video <-> Photos takes 1 click */}
              {mediaSlides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrevSlide}
                    aria-label={vi ? 'Ảnh / Video trước' : 'Previous media'}
                    className="absolute left-2.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white shadow-md backdrop-blur-xs hover:bg-[#4658CF] transition cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNextSlide}
                    aria-label={vi ? 'Ảnh tiếp theo' : 'Next media'}
                    className="absolute right-2.5 top-1/2 z-20 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white shadow-md backdrop-blur-xs hover:bg-[#4658CF] transition cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {/* Shopee-style Thumbnail Strip directly underneath: Slot #1 = Video (with play icon), Slots #2..N = Product Photos */}
            {mediaSlides.length > 1 && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {mediaSlides.map((slide, idx) => {
                  const selected = activeSlideIdx === idx;
                  if (slide.type === 'video') {
                    return (
                      <button
                        key={slide.key}
                        type="button"
                        onClick={() => setActiveSlideIdx(idx)}
                        aria-label={vi ? 'Xem Video Review' : 'Play Video Review'}
                        className={`relative h-[82px] w-[68px] shrink-0 overflow-hidden rounded-xl border-2 bg-[#12141C] transition cursor-pointer ${
                          selected
                            ? 'border-[#4658CF] ring-2 ring-[#C5D5FF]'
                            : 'border-[#E4E7F1] opacity-85 hover:opacity-100 hover:border-[#C5D5FF]'
                        }`}
                      >
                        <img
                          src={slide.poster}
                          alt="Video review"
                          className="h-full w-full object-cover opacity-80"
                        />
                        {/* Signature Shopee translucent play circle centered on Thumbnail #1 */}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white ring-1 ring-white/80">
                            <Play className="h-3.5 w-3.5 fill-white ml-0.5" />
                          </span>
                        </span>
                        <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[9.5px] font-extrabold uppercase tracking-wide text-white">
                          Video
                        </span>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={slide.key}
                      type="button"
                      onClick={() => setActiveSlideIdx(idx)}
                      aria-label={`${vi ? 'Ảnh góc' : 'Photo'} ${slide.index + 1}`}
                      className={`h-[82px] w-[68px] shrink-0 overflow-hidden rounded-xl border-2 bg-[#F4F2EE] transition cursor-pointer ${
                        selected
                          ? 'border-[#4658CF] ring-2 ring-[#C5D5FF]'
                          : 'border-[#E4E7F1] opacity-80 hover:opacity-100 hover:border-[#C5D5FF]'
                      }`}
                    >
                      <img
                        src={slide.url}
                        alt={`${product.name} góc ${slide.index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* Clean product video caption under thumbnails */}
            {rv && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] px-3.5 py-2.5 text-[12px] text-[#596070]">
                <Play className="h-3.5 w-3.5 shrink-0 fill-[#141722] text-[#141722]" />
                <p className="truncate font-medium text-[#141722]">{rv.title}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Info Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#E4E7F1] bg-white p-6 sm:p-7 space-y-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-[#5A6075]">
                  {product.brand ? <strong className="text-[#141722]">{product.brand}</strong> : null}
                  {product.brand ? ' · ' : ''}
                  SKU: {product.sku} · {product.subCategory}
                </p>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleCompare(product.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-bold transition cursor-pointer ${
                      compareIds.includes(product.id)
                        ? 'border-[#141722] bg-[#141722] text-white'
                        : 'border-[#E5E7EB] bg-[#FAFAFB] text-[#141722] hover:border-[#141722]'
                    }`}
                  >
                    <Scale className="h-3.5 w-3.5" />
                    <span>{compareIds.includes(product.id) ? (vi ? 'Đã ghim so sánh' : 'Comparing') : vi ? 'So sánh' : 'Compare'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const url = window.location.href;
                      if (navigator.share) {
                        navigator.share({ title: product.name, url }).catch(() => {});
                      } else {
                        navigator.clipboard?.writeText(url).catch(() => {});
                        notify(vi ? 'Đã sao chép đường dẫn sản phẩm!' : 'Product link copied!');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFB] px-3 py-1 text-[12px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    <span>{vi ? 'Chia sẻ' : 'Share'}</span>
                  </button>
                </div>
              </div>
              <h1 className="mt-1 font-heading text-[26px] leading-[34px] font-extrabold text-[#141722] sm:text-[34px] sm:leading-[42px]">
                {product.name}
              </h1>

              <div className="mt-3 flex items-baseline gap-3">
                <span className="price-num font-heading text-[28px] font-extrabold text-[#4658CF]">
                  {formatVnd(product.price)}
                </span>
                {product.originalPrice > product.price && (
                  <span className="price-num text-[16px] text-[#8A90A6] line-through">
                    {formatVnd(product.originalPrice)}
                  </span>
                )}
              </div>

              <p className="mt-2.5 text-[14px] font-medium text-[#5A6075]">
                {vi ? 'Chất liệu' : 'Material'}: <strong className="text-[#222637]">{product.material}</strong> ·{' '}
                {vi ? 'Phom dáng' : 'Fit'}: <strong className="text-[#222637]">{product.fitLabel}</strong>
              </p>
            </div>

            {/* Coolmate-style Color Selector (?color=<slug>) */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-heading text-[15px] font-bold text-[#222637]">
                  {vi ? 'Màu sắc' : 'Color'}:{' '}
                  <span className="font-semibold text-[#4658CF]">{activeColorLabel}</span>
                </span>
                {colorOptions.length > 1 && (
                  <span className="rounded-full bg-[#EEF3FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4658CF]">
                    {colorOptions.length} {vi ? 'phiên bản màu' : 'colorways'}
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Chọn màu sản phẩm">
                {colorOptions.map((opt) => {
                  const isSelected = activeColorOpt?.slug === opt.slug;
                  const optStock = (opt.variants || []).reduce((s, v) => s + (v.stock || 0), 0);
                  const optOut = optStock <= 0;
                  return (
                    <button
                      key={opt.slug}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => handleSelectColorOption(opt)}
                      className={`group relative flex items-center gap-2.5 rounded-xl border p-1.5 pr-3.5 text-left transition cursor-pointer ${
                        isSelected
                          ? 'border-2 border-[#4658CF] bg-[#EEF3FF]/80 shadow-2xs'
                          : 'border-[#D5DCF0] bg-white hover:border-[#4658CF]'
                      } ${optOut ? 'opacity-60' : ''}`}
                    >
                      <img
                        src={opt.image}
                        alt={opt.label}
                        className="h-10 w-8.5 shrink-0 rounded-lg object-cover bg-[#F4F2EE]"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/20"
                            style={{ backgroundColor: opt.hex }}
                          />
                          <span
                            className={`text-[13.5px] leading-tight ${
                              isSelected ? 'font-bold text-[#222637]' : 'font-semibold text-[#222637]'
                            }`}
                          >
                            {opt.label}
                          </span>
                        </div>
                        {optOut && (
                          <span className="block text-[10.5px] font-medium text-red-600">
                            {vi ? 'Tạm hết' : 'Sold out'}
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <span className="ml-0.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#4658CF] text-white">
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Size Chips (Per Selected Color Stock!) */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading text-[15px] font-bold text-[#141722]">
                  {vi ? 'Kích thước' : 'Size'}
                  {selectedSize ? (
                    <span className="ml-1.5 font-semibold text-[#2F45C5]">Size {selectedSize}</span>
                  ) : null}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setFitFinderOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EEF3FF] px-3 py-1 text-[12.5px] font-bold text-[#2F45C5] hover:bg-[#DCE5FF] transition cursor-pointer"
                  >
                    <Ruler className="h-3.5 w-3.5" />
                    <span>{vi ? 'Tìm size chuẩn trong 5s' : 'Find My Size'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSizeChart((v) => !v)}
                    className="text-[12.5px] font-semibold text-[#596070] hover:text-[#141722] underline cursor-pointer"
                  >
                    {vi ? 'Bảng số đo' : 'Size Chart'}
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-2.5">
                {activeVariants.map((v) => {
                  const disabled = v.stock <= 0;
                  const active = selectedSize === v.size;
                  return (
                    <button
                      key={v.size}
                      type="button"
                      onClick={() => {
                        if (disabled) {
                          setRestockSize((prev) => (prev === v.size ? null : v.size));
                          return;
                        }
                        const nextSz = accessSize(selectedSize, v.size);
                        setSelectedSize(nextSz);
                        setRestockSize(null);
                        setQuantity(1);
                        setSizeError(null);
                      }}
                      title={disabled ? (vi ? 'Hết hàng — Bấm để đăng ký báo khi về kho' : 'Sold out — Notify me') : undefined}
                      className={`min-h-[46px] min-w-[64px] rounded-xl border px-3.5 text-center transition cursor-pointer ${
                        disabled
                          ? restockSize === v.size
                            ? 'border-2 border-amber-500 bg-amber-50 text-amber-900 font-bold'
                            : 'border-dashed border-[#D1D5DB] bg-[#F4F5F9] text-[#8A92A6] hover:border-amber-400 hover:text-[#141722]'
                          : active
                          ? 'border-2 border-[#141722] bg-[#141722] font-bold text-white'
                          : 'border-[#D5DCF0] bg-white font-semibold text-[#141722] hover:border-[#141722]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        <span className={disabled ? 'line-through' : ''}>{v.size}</span>
                        {disabled && <Bell className="h-3 w-3 text-amber-600" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Admin Closed-Loop Fit Advisory Banner (Driven by Real Fit-Twin Reviews & RMA Data) */}
              {product.fitAdvisory?.label && (
                <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#C7D4FF] bg-[#F5F8FF] px-3.5 py-2.5 text-[12.5px] text-[#1E3A8A]">
                  <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[#2F45C5]" />
                  <div>
                    <span className="font-extrabold">Lưu ý chọn size từ FITMATE: </span>
                    <span className="font-medium">{product.fitAdvisory.label}</span>
                  </div>
                </div>
              )}

              {/* Inline Back-in-Stock Notification Box */}
              {(restockSize || outOfStock) && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold text-amber-950">
                      <Bell className="h-4 w-4 text-amber-600 shrink-0" />
                      {vi
                        ? `Báo tôi ngay khi Kho Online nhập lại ${restockSize ? `Size ${restockSize}` : 'mẫu này'}`
                        : `Notify me when ${restockSize ? `Size ${restockSize}` : 'this item'} is back in stock`}
                    </span>
                    {restockSize && (
                      <button
                        type="button"
                        onClick={() => setRestockSize(null)}
                        className="text-[11.5px] font-semibold text-amber-900 hover:underline cursor-pointer"
                      >
                        Đóng
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={restockContact}
                      onChange={(e) => setRestockContact(e.target.value)}
                      placeholder={vi ? 'Nhập SĐT hoặc Email nhận thông báo...' : 'Enter phone or email...'}
                      className="h-10 flex-1 min-w-[200px] rounded-xl border border-amber-300 bg-white px-3 text-[13px] text-[#141722]"
                    />
                    <button
                      type="button"
                      disabled={restockBusy}
                      onClick={async () => {
                        if (restockContact.trim().length < 6) {
                          notify('Vui lòng nhập SĐT hoặc Email hợp lệ.', 'warning');
                          return;
                        }
                        setRestockBusy(true);
                        try {
                          const res = await api.registerRestockAlert(product.id, {
                            size: restockSize || activeVariants[0]?.size || 'M',
                            color: activeColorLabel,
                            contact: restockContact.trim(),
                          });
                          notify(res.message);
                          setRestockSize(null);
                        } catch (err: any) {
                          notify(err.message || 'Không thể đăng ký lúc này.', 'warning');
                        } finally {
                          setRestockBusy(false);
                        }
                      }}
                      className="btn-primary h-10 px-4 text-[12.5px] cursor-pointer"
                    >
                      {restockBusy ? 'Đang gửi...' : vi ? 'Đăng ký báo hàng' : 'Notify Me'}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-2.5 space-y-2 text-[13.5px]">
                {sizeError ? (
                  <p className="flex items-center gap-1.5 font-medium text-red-600">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{sizeError}</span>
                  </p>
                ) : outOfStock ? (
                  <p className="flex items-center gap-1.5 font-medium text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>
                      {vi
                        ? 'Màu này hiện tạm hết hàng toàn bộ size — bạn có thể chọn phiên bản màu khác bên trên.'
                        : 'This colorway is temporarily sold out across all sizes.'}
                    </span>
                  </p>
                ) : activeVariant ? (
                  <>
                    {activeVariant.stock <= 5 ? (
                      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-[13px] font-bold text-amber-900">
                        <Flame className="h-4 w-4 shrink-0 text-[#E53935]" />
                        <span>
                          {vi
                            ? `Sắp hết hàng! Chỉ còn ${activeVariant.stock} chiếc Size ${activeVariant.size} (${activeColorLabel}) tại Kho Online.`
                            : `Low stock! Only ${activeVariant.stock} left in Size ${activeVariant.size} at our District 1 store.`}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[#15803D] font-medium">
                        {vi
                          ? `✓ Còn ${activeVariant.stock} sản phẩm (${activeColorLabel} · Size ${activeVariant.size}) · Đổi màu/size tận nơi 15 ngày`
                          : `✓ ${activeVariant.stock} in stock (${activeColorLabel} · Size ${activeVariant.size}) · 15-day exchange`}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#596070]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#141722]">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        <Eye className="h-3.5 w-3.5 text-[#596070]" />
                        {vi
                          ? `${14 + (product.soldCount % 19)} khách đang xem mẫu này`
                          : `${14 + (product.soldCount % 19)} shoppers viewing now`}
                      </span>
                      <span className="text-[#8A90A6]">·</span>
                      <span>
                        {vi
                          ? `${product.soldCount}+ đã bán tuần qua · Giao hỏa tốc 2h nội thành TP.HCM`
                          : `${product.soldCount}+ sold recently · 2h Saigon express delivery`}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-[#5A6075]">
                    {vi
                      ? 'Chưa chọn kích thước — chạm vào một size bên trên để kiểm tra tồn kho.'
                      : 'Select a size above to check stock.'}
                  </p>
                )}
              </div>
            </div>

            {/* Coolmate-style Quantity Stepper + Add to Cart Row */}
            <div className="space-y-3 pt-1">
              <div className="flex items-stretch gap-3">
                {!outOfStock && (
                  <div
                    className="flex h-12 shrink-0 items-center rounded-xl border border-[#D5DCF0] bg-[#FAFAFC] px-1"
                    aria-label="Số lượng"
                  >
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      aria-label="Giảm số lượng"
                      className="flex h-10 w-9 items-center justify-center rounded-lg text-[#222637] hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="price-num min-w-8 text-center font-heading text-[15px] font-bold text-[#222637]">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxSelectableQty, q + 1))}
                      disabled={quantity >= maxSelectableQty}
                      aria-label="Tăng số lượng"
                      className="flex h-10 w-9 items-center justify-center rounded-lg text-[#222637] hover:bg-white disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleAddToCartClick}
                  className="btn-primary flex h-12 flex-1 items-center justify-center gap-2 text-[15.5px] cursor-pointer"
                >
                  <ShoppingBag className="h-5 w-5" />
                  <span>
                    {outOfStock
                      ? vi
                        ? 'Tạm hết hàng'
                        : 'Sold Out'
                      : vi
                      ? `Thêm vào giỏ · ${formatVnd(product.price * quantity)}`
                      : `Add to Cart · ${formatVnd(product.price * quantity)}`}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    loadOutfitIntoFitting([productWithSelectedColor]);
                    navigate('/fitting-room?mode=ai-photo');
                  }}
                  className="btn-secondary flex items-center justify-center gap-2 text-[14.5px] cursor-pointer"
                >
                  <Wand2 className="h-4 w-4" />
                  <span>
                    {vi ? `Ướm thử trực tuyến (${activeColorLabel})` : `Virtual Try-On (${activeColorLabel})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    loadOutfitIntoFitting([productWithSelectedColor]);
                    navigate('/fitting-room?mode=camera');
                  }}
                  className="btn-secondary flex items-center justify-center gap-2 text-[14.5px] cursor-pointer"
                >
                  <Camera className="h-4 w-4" />
                  <span>{vi ? 'Thử qua Camera' : 'Camera Mirror'}</span>
                </button>
              </div>

              {/* Online Fulfillment Warehouse Stock Checker (100% E-Commerce) */}
              <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setStoreStockOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer hover:bg-[#F3F4F6] transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                    <span className="truncate text-[13px] font-bold text-[#141722]">
                      {vi
                        ? 'Kiểm tra sẵn kho & tốc độ giao từ Kho Online TP.HCM'
                        : 'Check Online Warehouse stock & express ETA'}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-semibold text-[#2F45C5]">
                    <span>{storeStockOpen ? (vi ? 'Thu gọn' : 'Hide') : vi ? 'Xem tồn kho' : 'View stock'}</span>
                    {storeStockOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </span>
                </button>

                {storeStockOpen && (
                  <div className="border-t border-[#E5E7EB] bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2 text-[12.5px]">
                      <div>
                        <p className="font-heading font-bold text-[#141722] flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#2F45C5]" />
                          Trung tâm Kho vận Online FITMATE — TP. Hồ Chí Minh (100% Bán hàng trực tuyến)
                        </p>
                        <p className="mt-0.5 text-[#596070]">
                          Đóng gói xuất kho ngay · Giao hỏa tốc 2H nội thành TP.HCM · Ship toàn quốc 24–48h
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {activeVariants.map((v) => (
                        <div
                          key={`store-${v.size}`}
                          className={`rounded-lg border px-3 py-1.5 text-[12px] ${
                            v.stock > 0
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                              : 'border-[#E5E7EB] bg-[#F4F5F7] text-[#9CA3AF]'
                          }`}
                        >
                          <span className="font-bold">Size {v.size}:</span>{' '}
                          <span>{v.stock > 0 ? `Sẵn ${v.stock} chiếc` : 'Tạm hết'}</span>
                        </div>
                      ))}
                    </div>

                    {!outOfStock && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetSz =
                            selectedSize || activeVariants.find((v) => v.stock > 0)?.size || activeVariants[0]?.size;
                          if (!targetSz) return;
                          addToCart(product, targetSz, 1, 'express-online', activeColorOpt || undefined);
                          setCartOpen(false);
                          navigate('/checkout');
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#141722] bg-[#141722] px-4 py-2.5 text-[13px] font-bold text-white hover:bg-[#24293D] transition cursor-pointer"
                      >
                        <Truck className="h-4 w-4" />
                        <span>
                          {vi
                            ? 'Đặt giao tận nơi ngay (Hỏa tốc 2H TP.HCM / Freeship từ 399K)'
                            : 'Order Express Delivery (2H HCMC / Free ≥399K)'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Coolmate-style Key Highlights ("Đặc điểm nổi bật") */}
            <div className="border-t border-[#E4E7F1] pt-4 space-y-2.5">
              <h3 className="font-heading text-[14.5px] font-bold uppercase tracking-wide text-[#222637]">
                {vi ? 'Đặc điểm nổi bật' : 'Key Highlights'}
              </h3>
              <ul className="space-y-1.5 text-[14px] text-[#222637]">
                {highlightsList.map((hl, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4658CF]" />
                    <span>{hl}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-1 text-[14px] leading-relaxed text-[#5A6075]">{product.description}</p>
            </div>

            {/* Coolmate-style 6 Service Commitments Grid */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#E4E7F1] pt-4 sm:grid-cols-3">
              {[
                {
                  icon: RefreshCw,
                  title: vi ? 'Đổi trả tận nơi 15 ngày' : '15-day doorstep return',
                  sub: vi ? 'Đổi màu & size miễn phí' : 'Free color & size swap',
                },
                {
                  icon: ShieldCheck,
                  title: vi ? 'Kiểm hàng khi nhận' : 'Inspect on delivery',
                  sub: vi ? 'Ưng ý mới thanh toán COD' : 'Risk-free COD check',
                },
                {
                  icon: Truck,
                  title: vi ? 'Freeship từ 399K' : 'Free shipping ≥399K',
                  sub: vi ? 'Giao nhanh 24–48h' : 'Fast 24–48h delivery',
                },
                {
                  icon: Store,
                  title: vi ? '100% Bán hàng Online' : '100% Online D2C',
                  sub: vi ? 'Không mở tiệm · Tối ưu giá gốc' : 'Online-only factory pricing',
                },
                {
                  icon: Sparkles,
                  title: vi ? 'Cam kết chính hãng' : '100% Authentic',
                  sub: vi ? 'Kiểm định đường may & chất vải' : 'Quality inspected',
                },
                {
                  icon: Award,
                  title: vi ? 'Tích điểm FitClub' : 'FitClub Rewards',
                  sub: vi ? 'Ưu đãi riêng thành viên' : 'Exclusive member perks',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-[#EAEEF7] bg-[#FAFAFC] p-2.5"
                >
                  <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-[#4658CF]" />
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold leading-snug text-[#222637]">{item.title}</p>
                    <p className="text-[11px] leading-snug text-[#5A6075]">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* GỢI Ý PHỐI ĐỒ CÙNG TỦ ĐỒ CỦA BẠN (Commercial Retail Styling) */}
          {outfitValue && (
            <div className="rounded-2xl border border-[#E5E7EB] bg-[#FAFAFB] p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="text-[11.5px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                    {vi ? 'GỢI Ý PHỐI ĐỒ THÔNG MINH' : 'STYLING VERSATILITY'}
                  </span>
                  <h2 className="mt-1 font-heading text-[18px] font-extrabold text-[#141722]">
                    {outfitValue.newOutfitsCount > 0
                      ? vi
                        ? `Dễ dàng phối thành ${outfitValue.newOutfitsCount} bộ trang phục cùng Tủ đồ của bạn`
                        : `Pairs effortlessly into ${outfitValue.newOutfitsCount} outfits with your closet`
                      : vi
                      ? 'Gợi ý kết hợp đa năng đi học, đi làm & dạo phố'
                      : 'Versatile styling for work, campus, and weekends'}
                  </h2>
                  <p className="mt-0.5 text-[13.5px] text-[#596070]">
                    {outfitValue.fitSummary}
                  </p>
                </div>
                <Link
                  to="/stylist"
                  className="rounded-full border border-[#D1D5DB] bg-white px-4 py-2 text-[12.5px] font-bold text-[#141722] hover:border-[#141722] transition"
                >
                  {vi ? 'Phối thử nguyên set →' : 'Style an outfit →'}
                </Link>
              </div>

              {outfitValue.outfits.length > 0 && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowAllOutfits((v) => !v)}
                    className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[#E5E7EB] bg-white px-4 text-[13.5px] font-bold text-[#141722] hover:border-[#141722] transition cursor-pointer"
                  >
                    <span>
                      {vi
                        ? `Xem ${outfitValue.outfits.length} gợi ý phối đồ với thiết kế này`
                        : `View ${outfitValue.outfits.length} outfit ideas`}
                    </span>
                    {showAllOutfits ? <ChevronUp className="h-4 w-4 text-[#141722]" /> : <ChevronDown className="h-4 w-4 text-[#141722]" />}
                  </button>

                  {showAllOutfits && (
                    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {outfitValue.outfits.slice(0, 6).map((o, idx) => (
                        <div key={o.id} className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                          <div className="text-[12px] font-bold text-[#2F45C5]">
                            Set #{idx + 1} · {o.primaryOccasionLabel}
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {o.items.map((it) => (
                              <span
                                key={it.id}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-medium ${
                                  it.isCloset
                                    ? 'bg-[#F8F9FB] border border-[#E5E7EB] text-[#141722]'
                                    : 'bg-[#141722] text-white'
                                }`}
                              >
                                {it.name.replace(' (Đồ của tôi)', '')}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Size Advisor & Size Chart */}
          <div className="rounded-2xl border border-[#E5E7EB] bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[18px] font-bold text-[#141722]">
                {vi ? 'Hướng dẫn chọn kích cỡ' : 'Size & Measurement Guide'}
              </h2>
              <button
                type="button"
                onClick={() => setShowSizeChart((v) => !v)}
                className="text-[13px] font-bold text-[#2F45C5] cursor-pointer"
              >
                {showSizeChart ? (vi ? 'Thu gọn' : 'Collapse') : vi ? 'Xem bảng số đo' : 'View chart'}
              </button>
            </div>

            {sizeAdvice && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F8F9FB] border border-[#E5E7EB] p-3.5 text-[13.5px]">
                <div>
                  <p className="font-bold text-[#141722]">
                    {vi ? 'Gợi ý theo số đo hiện tại' : 'Recommended size'}{' '}
                    <span className="text-[#596070] font-medium">({heightCm}cm · {weightKg}kg):</span>{' '}
                    <span className="text-[#2F45C5]">Size {sizeAdvice.recommendedSize}</span>
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[#596070]">
                    {vi
                      ? `Phù hợp dáng ${product.fitLabel.toLowerCase()} · Hỗ trợ đổi size miễn phí 15 ngày nếu chưa vừa ý.`
                      : 'Matches garment fit profile · Free 15-day size exchange.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFitFinderOpen(true)}
                  className="rounded-full border border-[#D1D5DB] bg-white px-3.5 py-1.5 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer"
                >
                  {vi ? 'Đo lại size →' : 'Adjust →'}
                </button>
              </div>
            )}

            {showSizeChart && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
                  <div>
                    <label className="text-[12.5px] text-[#5A6075]">{vi ? 'Chiều cao (cm)' : 'Height (cm)'}</label>
                    <input
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value))}
                      className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[15px]"
                    />
                  </div>
                  <div>
                    <label className="text-[12.5px] text-[#5A6075]">{vi ? 'Cân nặng (kg)' : 'Weight (kg)'}</label>
                    <input
                      type="number"
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value))}
                      className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[15px]"
                    />
                  </div>
                  <div>
                    <label className="text-[12.5px] text-[#5A6075]">{vi ? 'Sở thích mặc' : 'Fit preference'}</label>
                    <select
                      value={fitPref}
                      onChange={(e) => setFitPref(e.target.value as any)}
                      className="mt-1 h-11 w-full rounded-xl border border-[#D5DCF0] bg-white px-3 text-[14px]"
                    >
                      <option value="slim">{vi ? 'Ôm gọn' : 'Slim'}</option>
                      <option value="regular">{vi ? 'Vừa vặn' : 'Regular'}</option>
                      <option value="relaxed">{vi ? 'Rộng thoải mái' : 'Relaxed'}</option>
                    </select>
                  </div>
                  <button type="button" onClick={recalcSize} className="btn-secondary text-[13.5px] cursor-pointer">
                    {vi ? 'Tính lại size' : 'Recalculate'}
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[#E4E7F1] text-[12px] uppercase text-[#5A6075]">
                        <th className="py-2 pr-3">Size</th>
                        <th className="py-2 px-3">{vi ? 'Chiều cao' : 'Height'}</th>
                        <th className="py-2 px-3">{vi ? 'Cân nặng' : 'Weight'}</th>
                        {product.sizeChart[0]?.chest && <th className="py-2 px-3">{vi ? 'Ngực' : 'Chest'}</th>}
                        {product.sizeChart[0]?.waist && <th className="py-2 px-3">{vi ? 'Eo' : 'Waist'}</th>}
                        {product.sizeChart[0]?.length && <th className="py-2 px-3">{vi ? 'Dài' : 'Length'}</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E7F1]">
                      {product.sizeChart.map((row) => (
                        <tr
                          key={row.size}
                          className={row.size === sizeAdvice?.recommendedSize ? 'bg-[#EEF3FF] font-bold text-[#4658CF]' : ''}
                        >
                          <td className="py-2.5 pr-3">{row.size}</td>
                          <td className="py-2.5 px-3">{row.minHeight}–{row.maxHeight} cm</td>
                          <td className="py-2.5 px-3">{row.minWeight}–{row.maxWeight} kg</td>
                          {row.chest && <td className="py-2.5 px-3">{row.chest} cm</td>}
                          {row.waist && <td className="py-2.5 px-3">{row.waist} cm</td>}
                          {row.length && <td className="py-2.5 px-3">{row.length} cm</td>}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          INTERACTIVE SHOP-THE-LOOK BUNDLE BUILDER ("MUA KÈM CẢ SET · GIẢM 12%")
      ===================================================================== */}
      {mixAndMatch.length > 0 && (() => {
        const allBundleItems = [productWithSelectedColor, ...mixAndMatch];
        const selectedBundleItems = allBundleItems.filter((it) => bundleCheckedIds.includes(it.id));
        const rawSum = selectedBundleItems.reduce((s, p) => s + p.price, 0);
        const hasCombo12 = selectedBundleItems.length >= 2;
        const discountedSum = hasCombo12 ? Math.round(rawSum * 0.88) : rawSum;
        const savedVnd = rawSum - discountedSum;

        return (
          <section className="mt-12 rounded-3xl border border-[#E5E7EB] bg-[#FAFAFB] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141722] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                  <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                  {vi ? 'MUA KÈM CẢ SET · TIẾT KIỆM 12%' : 'SHOP THE LOOK · SAVE 12%'}
                </span>
                <h2 className="mt-2 font-heading text-[22px] font-extrabold text-[#141722] sm:text-[26px]">
                  {vi ? 'Phối sẵn nguyên bộ chuẩn gu — Chọn lẻ từng size' : 'Complete the Outfit — Pick Your Exact Sizes'}
                </h2>
                <p className="mt-0.5 text-[14px] text-[#596070]">
                  {vi
                    ? 'Tích chọn từ 2 sản phẩm bất kỳ bên dưới để tự động áp mã OUTFITCOMBO giảm ngay 12% trên tổng đơn.'
                    : 'Select 2+ pieces below to automatically unlock OUTFITCOMBO for 12% off at checkout.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-left sm:text-right mr-1">
                  <span className="text-[12px] font-semibold text-[#596070] block">
                    {vi
                      ? `Đã chọn ${selectedBundleItems.length}/${allBundleItems.length} món:`
                      : `Selected ${selectedBundleItems.length}/${allBundleItems.length} items:`}
                  </span>
                  <span className="price-num font-heading text-[22px] font-extrabold text-[#141722]">
                    {formatVnd(discountedSum)}
                  </span>
                  {savedVnd > 0 && (
                    <>
                      <span className="price-num ml-2 text-[13px] text-[#8A90A6] line-through">
                        {formatVnd(rawSum)}
                      </span>
                      <span className="ml-2 inline-block rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold text-emerald-800">
                        -{formatVnd(savedVnd)}
                      </span>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  disabled={selectedBundleItems.length === 0}
                  onClick={() => {
                    loadOutfitIntoFitting(selectedBundleItems);
                    navigate('/fitting-room?mode=ai-photo');
                  }}
                  className="btn-secondary inline-flex items-center gap-1.5 px-4 text-[13.5px] cursor-pointer"
                >
                  <Wand2 className="h-4 w-4 text-[#141722]" />
                  <span>{vi ? 'Ướm thử cả set' : 'Try Set On'}</span>
                </button>

                <button
                  type="button"
                  disabled={selectedBundleItems.length === 0}
                  onClick={() => {
                    for (const item of selectedBundleItems) {
                      const chosenSz =
                        bundleSizes[item.id] ||
                        (item.id === product.id && selectedSize ? selectedSize : '') ||
                        item.variants?.find((v) => v.stock > 0)?.size ||
                        item.variants?.[0]?.size ||
                        'M';
                      if (item.id === product.id) {
                        addToCart(product, chosenSz, 1, 'pdp-bundle', activeColorOpt || undefined);
                      } else {
                        addToCart(item, chosenSz, 1, 'pdp-bundle');
                      }
                    }
                    if (selectedBundleItems.length >= 2) {
                      setAppliedVoucher('OUTFITCOMBO');
                    }
                    setCartOpen(true);
                  }}
                  className="btn-primary inline-flex items-center gap-2 px-5 text-[13.5px] cursor-pointer disabled:opacity-45"
                >
                  <ShoppingBag className="h-4 w-4" />
                  <span>
                    {hasCombo12
                      ? vi
                        ? `Thêm ${selectedBundleItems.length} món (-12%)`
                        : `Add ${selectedBundleItems.length} Items (-12%)`
                      : vi
                      ? 'Thêm món đã chọn'
                      : 'Add Selected'}
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {allBundleItems.map((item, idx) => {
                const checked = bundleCheckedIds.includes(item.id);
                const availSizes = (item.variants || []).filter((v) => v.stock > 0);
                const currentItemSize =
                  bundleSizes[item.id] ||
                  (item.id === product.id && selectedSize ? selectedSize : availSizes[0]?.size || 'M');

                return (
                  <div
                    key={item.id}
                    className={`relative flex items-start gap-3.5 rounded-2xl border p-4 bg-white transition ${
                      checked ? 'border-2 border-[#141722] shadow-2xs' : 'border-[#E5E7EB] opacity-70'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      aria-label={`Chọn mua kèm ${item.name}`}
                      onChange={() => {
                        setBundleCheckedIds((prev) =>
                          prev.includes(item.id) ? prev.filter((x) => x !== item.id) : [...prev, item.id]
                        );
                      }}
                      className="mt-1 h-4 w-4 shrink-0 rounded accent-[#141722] cursor-pointer"
                    />

                    <Link to={`/product/${item.id}`} className="shrink-0">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-24 w-19 rounded-xl object-cover object-top bg-[#F4F5F7]"
                      />
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#2F45C5]">
                        {idx === 0 ? (vi ? 'Sản phẩm đang xem' : 'Current item') : item.brand || 'FitMate'}
                      </span>
                      <Link
                        to={`/product/${item.id}`}
                        className="block truncate font-heading text-[14px] font-bold text-[#141722] hover:text-[#2F45C5]"
                      >
                        {item.name}
                      </Link>
                      <p className="price-num font-heading text-[15px] font-extrabold text-[#141722]">
                        {formatVnd(item.price)}
                      </p>

                      {availSizes.length > 0 && (
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span className="text-[11.5px] font-medium text-[#596070]">Size:</span>
                          <select
                            value={currentItemSize}
                            onChange={(e) => {
                              const sz = e.target.value;
                              setBundleSizes((prev) => ({ ...prev, [item.id]: sz }));
                              if (item.id === product.id) setSelectedSize(sz);
                            }}
                            aria-label={`Chọn size cho ${item.name}`}
                            className="h-7 rounded-lg border border-[#D1D5DB] bg-[#FAFAFB] px-2 text-[12px] font-bold text-[#141722] cursor-pointer"
                          >
                            {availSizes.map((v) => (
                              <option key={v.size} value={v.size}>
                                {v.size}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* =====================================================================
          CUSTOMER FIT REVIEWS (UNIQLO FIT SCALE + STAR BREAKDOWN + SIZE FILTER)
      ===================================================================== */}
      <ProductReviewsSection
        product={product}
        setProduct={setProduct}
        reviews={reviews}
        setReviews={setReviews}
        fitBreakdown={fitBreakdown}
        setFitBreakdown={setFitBreakdown}
        activeVariants={activeVariants}
        selectedSize={selectedSize}
        heightCm={heightCm}
        setHeightCm={setHeightCm}
        weightKg={weightKg}
        setWeightKg={setWeightKg}
        user={user}
        profile={profile}
        vi={vi}
        openAuthModal={openAuthModal}
        notify={notify}
      />

      {/* =====================================================================
          RECENTLY VIEWED PRODUCTS
      ===================================================================== */}
      {(() => {
        const recentItems = recentlyViewedIds
          .filter((rid) => rid !== product.id)
          .map((rid) => products.find((p) => p.id === rid))
          .filter((x): x is Product => Boolean(x))
          .slice(0, 4);
        if (recentItems.length === 0) return null;
        return (
          <section className="mt-12 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-[22px] font-extrabold text-[#222637]">
                {vi ? 'Sản phẩm bạn vừa xem' : 'Recently Viewed'}
              </h2>
              <Link to="/shop" className="text-[13.5px] font-bold text-[#4658CF] hover:underline">
                {vi ? 'Xem toàn bộ kệ hàng →' : 'View full catalog →'}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {recentItems.map((rp) => (
                <ProductCard key={rp.id} product={rp} />
              ))}
            </div>
          </section>
        );
      })()}

      {/* Desktop Floating Sticky Quick-Buy Bar (Coolmate / Shopee Mall UX when scrolling down) */}
      {!outOfStock && showStickyDesktopBar && (
        <div className="fixed inset-x-0 bottom-4 z-30 hidden pointer-events-none md:flex justify-center pl-6 pr-24">
          <div className="pointer-events-auto flex w-full max-w-[1140px] items-center justify-between gap-6 rounded-2xl border border-[#E5E7EB] bg-white/98 px-5 py-3 shadow-[0_14px_36px_rgba(20,23,34,0.14)] backdrop-blur-md">
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={activeColorImage}
                alt={product.name}
                className="h-12 w-10 rounded-lg object-cover object-top bg-[#F4F5F7] shrink-0"
              />
              <div className="min-w-0">
                <p className="truncate font-heading text-[14.5px] font-extrabold text-[#141722]">
                  {product.name}
                </p>
                <p className="text-[12px] text-[#596070]">
                  {activeColorLabel} ·{' '}
                  <strong className="price-num text-[#2F45C5]">{formatVnd(product.price)}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-1.5">
                {activeVariants.map((v) => {
                  const disabled = v.stock <= 0;
                  const active = selectedSize === v.size;
                  return (
                    <button
                      key={v.size}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSelectedSize(v.size);
                        setSizeError(null);
                      }}
                      className={`h-9 min-w-[40px] rounded-lg border px-2.5 text-[12.5px] font-bold transition ${
                        disabled
                          ? 'border-[#E5E7EB] bg-[#F4F5F7] text-[#B0B6C6] line-through cursor-not-allowed'
                          : active
                          ? 'border-2 border-[#141722] bg-[#141722] text-white cursor-pointer'
                          : 'border-[#D1D5DB] bg-white text-[#141722] hover:border-[#141722] cursor-pointer'
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleAddToCartClick}
                className="btn-primary inline-flex h-10 items-center gap-2 px-6 text-[13.5px] cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{vi ? 'Thêm vào giỏ' : 'Add to Bag'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Fabric Zoom Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 backdrop-blur-xs"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Đóng phóng to"
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 transition cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>

          {mediaSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrevSlide}
                aria-label="Ảnh trước"
                className="absolute left-5 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 transition cursor-pointer"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={goNextSlide}
                aria-label="Ảnh tiếp theo"
                className="absolute right-5 top-1/2 -translate-y-1/2 flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30 transition cursor-pointer"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <img
            src={activeSlide?.type === 'image' ? activeSlide.url : activeColorImage}
            alt={product.name}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[90vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Uniqlo-style Fit Finder Modal */}
      <FitFinderModal
        open={fitFinderOpen}
        onClose={() => setFitFinderOpen(false)}
        product={product}
        variants={activeVariants}
        initialHeight={heightCm}
        initialWeight={weightKg}
        initialFit={fitPref}
        onApplySize={(sz, h, w, fp) => {
          setSelectedSize(sz);
          setHeightCm(h);
          setWeightKg(w);
          setFitPref(fp);
          setSizeError(null);
          notify(`Đã chọn Size ${sz} phù hợp với số đo ${h}cm · ${w}kg`);
        }}
      />

      {/* Mobile Sticky Bottom Add-to-Cart Bar */}
      {!outOfStock && (
        <div className="fixed inset-x-0 bottom-16 z-30 flex items-center justify-between gap-3 border-t border-[#E4E7F1] bg-white/98 px-4 py-2.5 shadow-lg md:hidden">
          <div>
            <p className="price-num font-heading text-[16px] font-extrabold text-[#4658CF]">
              {formatVnd(product.price)}
            </p>
            <p className="text-[11.5px] text-[#5A6075]">
              {activeColorLabel} · {selectedSize ? `Size ${selectedSize}` : vi ? 'Chưa chọn size' : 'No size'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleAddToCartClick}
            className="btn-primary px-6 text-[14px] cursor-pointer"
          >
            {vi ? 'Thêm vào giỏ' : 'Add to Cart'}
          </button>
        </div>
      )}
    </div>
  );
}

function accessSize(current: string, clicked: string) {
  return current === clicked ? '' : clicked;
}
