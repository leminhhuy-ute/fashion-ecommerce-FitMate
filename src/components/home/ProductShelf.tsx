import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Eye, Heart, Rotate3d } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatVnd } from '../../lib/api';
import { getProductModel } from '../../lib/product3d/modelIndex';
import type { Product } from '../../types';
import { BOOTH, productCutout } from './homeArt';

/** Products side by side: 6 on a small laptop, 10 on a very wide screen. Phones and tablets scroll through all of them. */
export const SHELF_SIZE = 10;
const COLUMNS =
  'lg:grid lg:grid-cols-6 lg:overflow-visible lg:max-[87.5rem]:[&>:nth-child(n+7)]:hidden ' +
  'min-[87.5rem]:grid-cols-7 min-[87.5rem]:max-[112.5rem]:[&>:nth-child(n+8)]:hidden ' +
  'min-[112.5rem]:grid-cols-9 min-[112.5rem]:max-[143.75rem]:[&>:nth-child(n+10)]:hidden min-[143.75rem]:grid-cols-10';

/** Height on the shelf, so a shoe is not drawn as tall as a coat. */
function heightOnShelf({ category, subCategory }: Product) {
  if (/túi/i.test(subCategory)) return 'h-[84%]';
  if (/balo/i.test(subCategory)) return 'h-[74%]';
  if (/short/i.test(subCategory)) return 'h-[64%]';
  return { top: 'h-[86%]', outerwear: 'h-[92%]', bottom: 'h-[98%]', footwear: 'h-[54%]', accessory: 'h-[60%]' }[category];
}

interface ShelfTab {
  label: string;
  active: boolean;
  onSelect: () => void;
}

interface ProductShelfProps {
  title: string;
  products: Product[];
  vi: boolean;
  to: string;
  linkLabel: string;
  tabs?: ShelfTab[];
  /** Number the products from 1, for a list in sales order. */
  ranked?: boolean;
  /** A lower shelf for products the visitor already knows. */
  low?: boolean;
  /** Shown after the tabs, for example the time left in a sale. */
  children?: ReactNode;
}

/** Products stand on a shop shelf. The price sits in the shelf edge, the name hangs below it. */
export function ProductShelf({ title, products, vi, to, linkLabel, tabs, ranked, low, children }: ProductShelfProps) {
  return (
    <section data-snow className="bg-[#E9EEFB] pb-9 pt-9 text-[#141722] lg:pb-10 lg:pt-11">
      <div className="flex flex-wrap items-baseline justify-between gap-x-7 px-5 lg:px-[3vw]">
        <h2 className="font-heading text-[27px] font-extrabold leading-tight tracking-tight lg:text-[clamp(30px,1.9vw,46px)]">{title}</h2>
        <Link to={to} className="inline-flex min-h-[44px] items-center gap-1 text-[14px] font-semibold transition-colors hover:text-[#2F45C5] lg:order-last lg:ml-auto lg:text-[clamp(14px,0.75vw,18px)]">
          {linkLabel}
          <ArrowUpRight className="h-[1.2em] w-[1.2em]" />
        </Link>
        {tabs && (
          <div className="no-scrollbar flex items-center gap-5 overflow-x-auto text-[15px] max-lg:w-full lg:text-[clamp(15px,0.8vw,19px)]">
            {tabs.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={tab.onSelect}
                aria-pressed={tab.active}
                className={`min-h-[40px] shrink-0 cursor-pointer border-b-2 transition-colors ${
                  tab.active ? 'border-[#141722] font-bold' : 'border-transparent text-[#565E70] hover:text-[#141722]'
                }`}
              >
                {tab.label}
              </button>
            ))}
            {children}
          </div>
        )}
      </div>

      <div className="relative mt-4">
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 border-t-[5px] border-[#3A415B] bg-[#141722] ${low ? 'top-[132px] h-10 lg:top-[148px]' : 'top-[196px] h-12 lg:top-[236px]'}`}
        />
        <div className={`no-scrollbar relative flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 lg:gap-[1.4vw] lg:px-[3vw] ${COLUMNS}`}>
          {products.map((product, i) => (
            <ShelfItem key={product.id} product={product} vi={vi} rank={ranked ? i + 1 : undefined} low={low} />
          ))}
        </div>
      </div>
    </section>
  );
}

function ShelfItem({ product, vi, rank, low }: { product: Product; vi: boolean; rank?: number; low?: boolean }) {
  const { addToCart, openQuickView, openView3D, toggleWishlist, wishlistIds } = useApp();
  const [cutoutMissing, setCutoutMissing] = useState(false);
  const cut = cutoutMissing ? null : productCutout(product);
  const wished = wishlistIds.includes(product.id);
  const color = product.colorOptions?.find((option) => option.linkedProductId === product.id) || product.colorOptions?.[0];
  const sizes = color?.variants?.length ? color.variants : product.variants;
  const discount = product.originalPrice > product.price ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;

  return (
    <article className={`group @container relative shrink-0 snap-start lg:w-auto ${low ? 'w-[128px]' : 'w-[158px]'}`}>
      <div className={`relative flex items-end justify-center ${low ? 'h-[132px] lg:h-[148px]' : 'h-[196px] lg:h-[236px]'}`}>
        <span aria-hidden="true" className="absolute -bottom-1 left-[8%] h-3 w-[84%] bg-[radial-gradient(closest-side,rgba(20,23,34,.4),transparent)]" />
        <img
          src={cut ?? product.image}
          alt=""
          loading="lazy"
          onError={() => setCutoutMissing(true)}
          className={`relative w-full origin-bottom object-contain object-bottom px-1.5 transition-transform duration-300 ease-out group-hover:scale-[1.05] motion-reduce:transition-none ${heightOnShelf(product)}`}
        />
      </div>

      <div className={`flex items-center gap-2.5 pt-[3px] ${low ? 'h-10' : 'h-12'}`}>
        <span
          className={`inline-flex items-center gap-2 bg-[#FFD95C] leading-none ${low ? 'px-2 py-1.5 text-[clamp(14px,8cqw,17px)]' : 'px-2.5 py-2 text-[min(9.6cqw,20px)]'}`}
          style={BOOTH}
        >
          {rank && (
            <span className="border-r-2 border-[#141722]/30 pr-2">
              <span className="sr-only">{vi ? 'Hạng ' : 'Rank '}</span>
              {rank}
            </span>
          )}
          {formatVnd(product.price)}
        </span>
        {!low && !rank && discount > 0 && <span className="price-num hidden text-[14px] font-semibold text-white @min-[176px]:inline">-{discount}%</span>}
      </div>

      <div className="pt-2.5">
        <h3 className={`pr-1 text-[14px] font-medium leading-snug lg:text-[clamp(14px,0.68vw,17px)] ${low ? 'line-clamp-1' : 'line-clamp-2 min-h-[2.75em]'}`} style={{ fontFamily: 'inherit' }}>
          <Link to={`/product/${product.id}`} className="transition-colors after:absolute after:inset-0 group-hover:text-[#2F45C5]">
            {product.name}
          </Link>
        </h3>
        {/* Pointer screens only: the sizes take the place of the name. Elsewhere a tap opens the product. */}
        {!low && sizes.length > 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-[290px] z-10 hidden min-h-[60px] flex-wrap content-start gap-1 bg-[#E9EEFB] opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100 lg:flex">
            <span className="w-full text-[13px] font-semibold leading-tight text-[#565E70]">{vi ? 'Thêm vào giỏ' : 'Add to cart'}</span>
            {sizes.map((variant) => (
              <button
                key={variant.size}
                type="button"
                disabled={variant.stock <= 0}
                onClick={() => addToCart(product, variant.size, 1, 'home-shelf', color)}
                aria-label={vi ? `Thêm size ${variant.size} vào giỏ` : `Add size ${variant.size} to cart`}
                title={vi ? `Thêm size ${variant.size} vào giỏ` : `Add size ${variant.size} to cart`}
                className="min-h-[34px] min-w-[36px] cursor-pointer rounded-md bg-white group-hover:pointer-events-auto px-2 text-[14px] font-bold transition-colors hover:bg-[#141722] hover:text-white disabled:cursor-not-allowed disabled:bg-transparent disabled:text-[#8A91A3] disabled:line-through"
              >
                {variant.size}
              </button>
            ))}
          </div>
        )}
      </div>

      {!low && (
        <div className="absolute -right-1 top-0 z-10 flex flex-col items-end">
          {getProductModel(product.id) && (
            <button
              type="button"
              onClick={() => openView3D(product)}
              aria-label={vi ? `Xem 3D ${product.name}` : `View ${product.name} in 3D`}
              title={vi ? 'Xem model 3D xoay 360°' : '360° 3D view'}
              className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full px-2 text-[13px] font-bold text-[#565E70] transition-colors hover:bg-[#141722] hover:text-white"
            >
              <Rotate3d className="h-[17px] w-[17px]" />
              3D
            </button>
          )}
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-pressed={wished}
            aria-label={vi ? `Yêu thích ${product.name}` : `Save ${product.name}`}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition hover:bg-white ${
              wished ? 'text-[#D92D20]' : 'text-[#565E70] opacity-0 focus-visible:opacity-100 group-hover:opacity-100'
            }`}
          >
            <Heart className={`h-[18px] w-[18px] ${wished ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => openQuickView(product)}
            aria-label={vi ? `Xem nhanh ${product.name}` : `Quick view ${product.name}`}
            title={vi ? 'Xem nhanh sản phẩm' : 'Quick view'}
            className="hidden h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#565E70] opacity-0 transition hover:bg-white focus-visible:opacity-100 group-hover:opacity-100 lg:flex"
          >
            <Eye className="h-[18px] w-[18px]" />
          </button>
        </div>
      )}
    </article>
  );
}
