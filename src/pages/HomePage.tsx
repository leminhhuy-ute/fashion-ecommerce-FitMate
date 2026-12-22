import { catalogDate } from '../../server/services/catalogPages.mjs';
import { useState, useMemo, useEffect } from 'react';
import { Snowflake } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FirstOrderOffer } from '../components/home/FirstOrderOffer';
import { HeroBannerCarousel } from '../components/home/HeroBannerCarousel';
import { CategoryStrip } from '../components/home/CategoryStrip';
import { ProductShelf, SHELF_SIZE } from '../components/home/ProductShelf';
import { GenderShowcase } from '../components/home/GenderShowcase';
import { CollectionRail } from '../components/home/CollectionRail';
import { StudioOutfitBoard } from '../components/home/StudioOutfitBoard';
import { ExchangePromise } from '../components/home/ExchangePromise';
import { api } from '../lib/api';
import type { FlashSaleConfig, Product } from '../types';

/** Puts one product of each kind first, so a row does not show ten shirts. */
function mixKinds(products: Product[]) {
  const seen = new Map<string, number>();
  return products
    .map((product) => {
      const turn = seen.get(product.subCategory) ?? 0;
      seen.set(product.subCategory, turn + 1);
      return { product, turn };
    })
    .sort((a, b) => a.turn - b.turn)
    .map(({ product }) => product);
}

export function HomePage() {
  const { products, recentlyViewedIds, lang } = useApp();
  const vi = lang === 'vi';

  const [newTab, setNewTab] = useState<'all' | 'nam' | 'nu'>('all');
  const [bestTab, setBestTab] = useState<'bestseller' | 'flash' | 'nam' | 'nu'>('bestseller');
  const [flashSaleConfig, setFlashSaleConfig] = useState<FlashSaleConfig | null>(null);
  const [dealSecondsLeft, setDealSecondsLeft] = useState(0);

  useEffect(() => {
    let active = true;
    api
      .getFlashSale()
      .then((res) => {
        const cfg = res?.flashSale;
        if (!active || !cfg) return;
        setFlashSaleConfig(cfg);
        if (cfg.endsAt) {
          const diff = Math.max(0, Math.floor((new Date(cfg.endsAt).getTime() - Date.now()) / 1000));
          setDealSecondsLeft(diff);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const tick = window.setInterval(() => {
      setDealSecondsLeft((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(tick);
  }, []);

  const newArrivals = useMemo(() => {
    const inStock = products.filter((p) => p.inStock);
    const filtered =
      newTab === 'nam'
        ? inStock.filter((p) => p.gender === 'nam')
        : newTab === 'nu'
        ? inStock.filter((p) => p.gender === 'nu')
        : inStock;
    if (filtered.some((p) => catalogDate(p) > 0)) return [...filtered].sort((a, b) => catalogDate(b) - catalogDate(a)).slice(0, SHELF_SIZE);
    return mixKinds([...filtered].sort((a, b) => Number(b.featured) - Number(a.featured))).slice(0, SHELF_SIZE);
  }, [products, newTab]);

  const hasDatedArrivals = newArrivals.some((product) => catalogDate(product) > 0);

  const flashDeals = useMemo(() => {
    const configuredIds = flashSaleConfig?.productIds || [];
    const picked = configuredIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.inStock));
    return picked.filter((product) => product.originalPrice > product.price).slice(0, SHELF_SIZE);
  }, [products, flashSaleConfig]);

  const flashActive = flashSaleConfig?.enabled === true && dealSecondsLeft > 0 && flashDeals.length > 0;
  const featuredTab = bestTab === 'flash' && !flashActive ? 'bestseller' : bestTab;

  const bestSellers = useMemo(() => {
    if (featuredTab === 'flash') return flashDeals;
    const inStock = products.filter((p) => p.inStock);
    const filtered =
      featuredTab === 'nam'
        ? inStock.filter((p) => p.gender === 'nam')
        : featuredTab === 'nu'
        ? inStock.filter((p) => p.gender === 'nu')
        : inStock;
    return [...filtered].sort((a, b) => b.soldCount - a.soldCount).slice(0, SHELF_SIZE);
  }, [products, featuredTab, flashDeals]);

  const recentProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => products.find((p) => p.id === id))
        .filter((x): x is (typeof products)[number] => Boolean(x))
        .slice(0, SHELF_SIZE),
    [recentlyViewedIds, products]
  );

  return (
    <div className="-mb-20 bg-white text-[#141722]">
      <HeroBannerCarousel vi={vi} products={products} />

      <CategoryStrip vi={vi} />

      <ProductShelf
        title={hasDatedArrivals ? (vi ? 'Mới về' : 'New arrivals') : vi ? 'Mẫu nổi bật' : 'Featured styles'}
        products={newArrivals}
        vi={vi}
        to={hasDatedArrivals ? '/shop?sort=newest' : '/shop'}
        linkLabel={vi ? 'Xem tất cả' : 'View all'}
        tabs={[
          { label: vi ? 'Tất cả' : 'All', active: newTab === 'all', onSelect: () => setNewTab('all') },
          { label: vi ? 'Nam' : 'Men', active: newTab === 'nam', onSelect: () => setNewTab('nam') },
          { label: vi ? 'Nữ' : 'Women', active: newTab === 'nu', onSelect: () => setNewTab('nu') },
        ]}
      />

      <GenderShowcase vi={vi} />

      <CollectionRail vi={vi} products={products} />

      <ProductShelf
        title={featuredTab === 'flash' ? flashSaleConfig?.title || (vi ? 'Ưu đãi giờ vàng' : 'Flash Deals') : vi ? 'Bán chạy' : 'Best Sellers'}
        products={bestSellers}
        vi={vi}
        to={featuredTab === 'flash' ? '/shop?promo=true' : '/shop?sort=bestseller'}
        linkLabel={vi ? 'Xem tất cả' : 'View all'}
        ranked={featuredTab !== 'flash'}
        tabs={[
          { label: vi ? 'Tất cả' : 'All', active: featuredTab === 'bestseller', onSelect: () => setBestTab('bestseller') },
          ...(flashActive ? [{ label: vi ? 'Ưu đãi giờ vàng' : 'Flash Deals', active: featuredTab === 'flash', onSelect: () => setBestTab('flash') }] : []),
          { label: vi ? 'Nam' : 'Men', active: featuredTab === 'nam', onSelect: () => setBestTab('nam') },
          { label: vi ? 'Nữ' : 'Women', active: featuredTab === 'nu', onSelect: () => setBestTab('nu') },
        ]}
      >
        {featuredTab === 'flash' && (
          <span className="price-num inline-flex items-center gap-1.5 rounded-full bg-[#9E1D15] px-3 py-1 text-[13px] font-bold text-[#FFF8EE]">
            <Snowflake className="h-3.5 w-3.5 text-[#FDE68A]" />
            <span>
              {String(Math.floor(dealSecondsLeft / 3600)).padStart(2, '0')}:
              {String(Math.floor((dealSecondsLeft % 3600) / 60)).padStart(2, '0')}:
              {String(dealSecondsLeft % 60).padStart(2, '0')}
            </span>
          </span>
        )}
      </ProductShelf>

      <StudioOutfitBoard vi={vi} products={products} />

      {recentProducts.length > 0 && (
        <ProductShelf
          title={vi ? 'Đã xem gần đây' : 'Recently Viewed'}
          products={recentProducts}
          vi={vi}
          to="/shop"
          linkLabel={vi ? 'Tiếp tục mua sắm' : 'Continue shopping'}
          low
        />
      )}

      <FirstOrderOffer vi={vi} />

      <ExchangePromise vi={vi} />
    </div>
  );
}
