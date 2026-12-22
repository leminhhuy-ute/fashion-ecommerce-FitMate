import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ShoppingBag, Wand2, X } from 'lucide-react';
import type { Product } from '../types';
import { formatVnd } from '../lib/api';
import { useApp } from '../context/AppContext';
import { getProductModel, modelNote } from '../lib/product3d/modelIndex';
import ProductModelStage from '../components/product3d/ProductModelStage';

const CATEGORIES = [
  { key: 'all', vi: 'Tất cả', en: 'All' },
  { key: 'top', vi: 'Áo', en: 'Tops' },
  { key: 'outerwear', vi: 'Áo khoác', en: 'Outerwear' },
  { key: 'bottom', vi: 'Quần', en: 'Bottoms' },
  { key: 'footwear', vi: 'Giày', en: 'Shoes' },
  { key: 'accessory', vi: 'Túi & mũ', en: 'Bags & caps' },
];

const GENDERS = [
  { key: 'all', vi: 'Nam & nữ', en: 'Everyone' },
  { key: 'nam', vi: 'Nam', en: 'Men' },
  { key: 'nu', vi: 'Nữ', en: 'Women' },
];

/** Shown when the page opens without a product in the link; any product works, this one looks good from all sides. */
const DEFAULT_ITEM = 'prod-17';

/** Lower-case text without Vietnamese accents, so "ao so mi" finds "Áo Sơ Mi". */
function plain(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const chipClass = (active: boolean) =>
  `min-h-[38px] shrink-0 rounded-full border px-3.5 text-[13px] font-semibold transition cursor-pointer ${
    active
      ? 'border-[#141722] bg-[#141722] text-white'
      : 'border-[#E6E8EF] bg-white text-[#4B5563] hover:border-[#141722] hover:text-[#141722]'
  }`;

/** FitMate Studio, tool 3: look up any product and turn its 3D model. `/3d-view?item=<id>` opens one product directly. */
export function Product3DPage() {
  const { products, lang, openQuickView, openView3D, loadOutfitIntoFitting } = useApp();
  const vi = lang === 'vi';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const stageRef = useRef<HTMLDivElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [gender, setGender] = useState('all');

  const items = useMemo(() => products.filter((p) => getProductModel(p.id)), [products]);
  const visible = useMemo(() => {
    const words = plain(query).split(/\s+/).filter(Boolean);
    return items.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (gender !== 'all' && p.gender !== gender && p.gender !== 'unisex') return false;
      const text = plain(`${p.name} ${p.brand || ''} ${p.subCategory} ${p.colorLabel} ${p.sku}`);
      return words.every((w) => text.includes(w));
    });
  }, [items, query, category, gender]);

  const wanted = params.get('item');
  const selected =
    items.find((p) => p.id === wanted) || items.find((p) => p.id === DEFAULT_ITEM) || items[0];
  const model = getProductModel(selected?.id);

  // Arriving from a product: bring its tile into view inside the list panel (desktop), without moving the page.
  useEffect(() => {
    const tile = selectedRef.current;
    const panel = tile?.closest<HTMLElement>('[data-list]');
    if (tile && panel && panel.scrollHeight > panel.clientHeight) {
      panel.scrollTop = tile.offsetTop - panel.clientHeight / 3;
    }
    // only on first load; later clicks happen on tiles that are already visible
  }, [items.length]);

  const select = (product: Product) => {
    setParams({ item: product.id }, { replace: true });
    if (window.innerWidth < 1024) stageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setGender('all');
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10">
      <h1 className="font-heading text-[24px] font-extrabold tracking-tight text-[#141722] sm:text-[28px]">
        {vi ? 'Xem đồ 3D' : '3D product view'}
      </h1>
      <p className="mt-1 text-[14px] text-[#5C6274]">
        {vi ? 'Chọn một món rồi kéo để xoay, xem đủ mọi góc trước khi mua.' : 'Pick an item and drag to see it from every side before you buy.'}
      </p>

      <div className="mt-5 grid gap-6 lg:h-[max(540px,calc(100vh-325px))] lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_460px]">
        {/* Stage */}
        <section
          ref={stageRef}
          aria-label={vi ? 'Model 3D đang xem' : 'Current 3D model'}
          className="flex min-w-0 scroll-mt-20 flex-col overflow-hidden rounded-2xl border border-[#E6E8EF] lg:min-h-0"
        >
          <div className="h-[46vh] min-h-[320px] lg:h-auto lg:min-h-0 lg:flex-1">
            {selected && model ? (
              <ProductModelStage model={model} vi={vi} onExpand={() => openView3D(selected)} />
            ) : (
              <div className="h-full bg-[#F4F4F2]" />
            )}
          </div>
          {selected && (
            <div className="border-t border-[#E6E8EF] bg-white p-4 sm:px-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0">
                  <h2 className="font-heading text-[16px] font-bold leading-snug text-[#141722]">{selected.name}</h2>
                  <p className="price-num mt-0.5 font-heading text-[15px] font-bold text-[#141722]">
                    {formatVnd(selected.price)}
                    {selected.originalPrice > selected.price && (
                      <span className="ml-2 text-[12.5px] font-medium text-[#8A92A6] line-through">{formatVnd(selected.originalPrice)}</span>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openQuickView(selected)}
                    className="btn-primary inline-flex h-11 items-center gap-2 px-5 text-[13.5px] cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {vi ? 'Chọn size & mua' : 'Choose size & buy'}
                  </button>
                  {selected.category !== 'footwear' && selected.category !== 'accessory' && (
                    <button
                      type="button"
                      onClick={() => {
                        loadOutfitIntoFitting([selected]);
                        navigate('/fitting-room?mode=ai-photo');
                      }}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full border border-[#D1D5DB] px-4 text-[13px] font-bold text-[#141722] transition hover:border-[#141722] cursor-pointer"
                    >
                      <Wand2 className="h-4 w-4" />
                      {vi ? 'Thử đồ ảo' : 'Try on'}
                    </button>
                  )}
                  <Link to={`/product/${selected.id}`} className="inline-flex h-11 items-center px-2 text-[13px] font-bold text-[#2F45C5] hover:underline">
                    {vi ? 'Xem chi tiết' : 'Details'}
                  </Link>
                </div>
              </div>
              <p className="mt-2 text-[11.5px] text-[#6B7080]">{modelNote(selected, vi)}</p>
            </div>
          )}
        </section>

        {/* Look-up */}
        <section aria-label={vi ? 'Tìm sản phẩm' : 'Find a product'} className="flex min-w-0 flex-col lg:min-h-0">
          <label className="relative block">
            <span className="sr-only">{vi ? 'Tìm món cần xem 3D' : 'Search products to view in 3D'}</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6274]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={vi ? 'Tìm theo tên, màu, mã sản phẩm' : 'Search by name, colour or code'}
              className="h-12 w-full rounded-full border border-[#D1D5DB] bg-white pl-11 pr-11 text-[14px] text-[#141722] outline-none placeholder:text-[#6B7080] focus:border-[#141722]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={vi ? 'Xóa từ khóa' : 'Clear search'}
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full hover:bg-[#F4F4F2] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>

          <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar lg:flex-wrap" role="group" aria-label={vi ? 'Loại sản phẩm' : 'Category'}>
            {CATEGORIES.map((c) => (
              <button key={c.key} type="button" aria-pressed={category === c.key} onClick={() => setCategory(c.key)} className={chipClass(category === c.key)}>
                {vi ? c.vi : c.en}
              </button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-1.5" role="group" aria-label={vi ? 'Dành cho' : 'For'}>
            {GENDERS.map((g) => (
              <button key={g.key} type="button" aria-pressed={gender === g.key} onClick={() => setGender(g.key)} className={chipClass(gender === g.key)}>
                {vi ? g.vi : g.en}
              </button>
            ))}
            <span role="status" className="ml-auto text-[12.5px] font-medium text-[#5C6274]">
              {visible.length} {vi ? 'món' : 'items'}
            </span>
          </div>

          <div data-list className="relative mt-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1.5">
            {items.length > 0 && visible.length === 0 ? (
              <div className="rounded-xl bg-[#F7F7F6] px-5 py-10 text-center">
                <p className="text-[14px] font-semibold text-[#141722]">{vi ? 'Không có món nào khớp.' : 'Nothing matches.'}</p>
                <button type="button" onClick={resetFilters} className="mt-2 text-[13px] font-bold text-[#2F45C5] hover:underline cursor-pointer">
                  {vi ? 'Xem lại tất cả' : 'Show everything'}
                </button>
              </div>
            ) : (
              <ul className="grid grid-cols-3 gap-x-2.5 gap-y-4 p-0.5 sm:grid-cols-4 lg:grid-cols-3">
                {visible.map((p) => {
                  const active = p.id === selected?.id;
                  return (
                    <li key={p.id} className="min-w-0">
                      <button
                        ref={active ? selectedRef : undefined}
                        type="button"
                        aria-pressed={active}
                        onClick={() => select(p)}
                        className="group block w-full text-left cursor-pointer"
                      >
                        <span
                          className={`block aspect-[4/5] overflow-hidden rounded-xl bg-[#F4F4F2] ring-2 transition ${
                            active ? 'ring-[#2F45C5]' : 'ring-transparent group-hover:ring-[#C5D5FF]'
                          }`}
                        >
                          <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                        </span>
                        <span className={`mt-1.5 line-clamp-2 text-[12px] leading-snug ${active ? 'font-bold text-[#2F45C5]' : 'font-medium text-[#141722]'}`}>
                          {p.name}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default Product3DPage;
