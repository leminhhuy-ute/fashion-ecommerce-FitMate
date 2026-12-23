import { Link } from 'react-router-dom';
import { BOOTH, framing, type Shot } from './homeArt';

// Real photos, none of them used again in the photo-booth block further down the page.
const CATEGORIES: { vi: string; en: string; to: string; shot: Shot }[] = [
  { vi: 'Áo khoác', en: 'Jackets', to: '/shop?category=outerwear', shot: { photo: '50-1', at: '50% 3%' } },
  { vi: 'Áo thun', en: 'Tees', to: '/shop?sub=Áo%20thun', shot: { photo: '31-1', at: '50% 62%' } },
  { vi: 'Sơ mi', en: 'Shirts', to: '/shop?sub=Áo%20sơ%20mi', shot: { photo: '12-2', at: '50% 50%' } },
  { vi: 'Áo polo', en: 'Polos', to: '/shop?sub=Áo%20polo', shot: { photo: '13-1', at: '50% 45%' } },
  { vi: 'Đồ nữ', en: 'Women', to: '/shop?gender=nu', shot: { photo: '39-1', at: '50% 12%' } },
  { vi: 'Quần', en: 'Bottoms', to: '/shop?category=bottom', shot: { photo: '78-3', at: '50% 88%', zoom: 1.12 } },
  { vi: 'Sneaker', en: 'Sneakers', to: '/shop?category=footwear', shot: { photo: '103-2', at: '50% 53%', zoom: 1.2 } },
  { vi: 'Phụ kiện', en: 'Extras', to: '/shop?category=accessory', shot: { photo: '118-3', at: '40% 40%', zoom: 1.2 } },
];

/** Category shortcuts, laid out as one long photo strip between the banner and the first shelf. */
export function CategoryStrip({ vi }: { vi: boolean }) {
  return (
    <nav aria-label={vi ? 'Danh mục' : 'Categories'} data-snow="bar" className="z-[1] touch-pan-y touch-pinch-zoom bg-[#141722] p-1.5 pb-0 text-white lg:p-[0.45vw] lg:pb-0">
      <ul className="grid grid-cols-4 gap-x-1.5 lg:grid-cols-8 lg:gap-x-[0.45vw]">
        {CATEGORIES.map((category) => (
          <li key={category.vi}>
            <Link to={category.to} className="group block transition-colors hover:text-[#FFD95C] focus-visible:text-[#FFD95C]">
              <span className="block aspect-square overflow-hidden bg-white outline-[#FFD95C] group-hover:outline-4 group-focus-visible:outline-4 min-[112.5rem]:aspect-[4/3]">
                <img src={`/images/catalog/prod-${category.shot.photo}.jpg`} alt="" className="h-full w-full object-cover" style={framing(category.shot)} />
              </span>
              <span className="flex min-h-[44px] items-center justify-center text-center text-[clamp(12px,3.4vw,18px)] leading-tight lg:min-h-[clamp(44px,2.3vw,64px)] lg:text-[clamp(13px,1.02vw,26px)]" style={BOOTH}>
                {vi ? category.vi : category.en}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
