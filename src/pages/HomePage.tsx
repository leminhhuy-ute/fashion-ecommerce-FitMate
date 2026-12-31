import { catalogDate } from '../../server/services/catalogPages.mjs';
import { useState, useMemo, useEffect } from 'react';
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
  const [bestTab, setBestTab] = useState<'bestseller' | 'nam' | 'nu'>('bestseller');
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

  const bestSellers = useMemo(() => {
    const inStock = products.filter((p) => p.inStock);
    const filtered =
      bestTab === 'nam'
        ? inStock.filter((p) => p.gender === 'nam')
        : bestTab === 'nu'
        ? inStock.filter((p) => p.gender === 'nu')
        : inStock;
    return [...filtered].sort((a, b) => b.soldCount - a.soldCount).slice(0, SHELF_SIZE);
  }, [products, bestTab]);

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

      {flashActive && (
        <ProductShelf
          title={flashSaleConfig?.title || (vi ? 'Ưu đãi giờ vàng' : 'Flash Deals')}
          products={flashDeals}
          vi={vi}
          to="/shop?promo=true"
          linkLabel={vi ? 'Xem tất cả ưu đãi' : 'All deals'}
          tabs={[]}
        >
          <span className="price-num inline-flex min-h-[40px] items-center gap-2 text-[15px] font-bold text-[#9E1D15]">
            {vi ? 'Kết thúc sau' : 'Ends in'}
            <span className="rounded-full bg-[#9E1D15] px-3 py-1 text-[#FFF8EE]">
              {String(Math.floor(dealSecondsLeft / 3600)).padStart(2, '0')}:
              {String(Math.floor((dealSecondsLeft % 3600) / 60)).padStart(2, '0')}:
              {String(dealSecondsLeft % 60).padStart(2, '0')}
            </span>
          </span>
        </ProductShelf>
      )}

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
        title={vi ? 'Bán chạy' : 'Best Sellers'}
        products={bestSellers}
        vi={vi}
        to="/shop?sort=bestseller"
        linkLabel={vi ? 'Xem tất cả' : 'View all'}
        ranked
        tabs={[
          { label: vi ? 'Tất cả' : 'All', active: bestTab === 'bestseller', onSelect: () => setBestTab('bestseller') },
          { label: vi ? 'Nam' : 'Men', active: bestTab === 'nam', onSelect: () => setBestTab('nam') },
          { label: vi ? 'Nữ' : 'Women', active: bestTab === 'nu', onSelect: () => setBestTab('nu') },
        ]}
      />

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
