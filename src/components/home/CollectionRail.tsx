import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { cutout, DISPLAY } from './homeArt';
import { SectionHeading } from './SectionHeading';

// "\n" marks the line breaks of the short descriptions, so they stay clear of the photos.
const COLLECTIONS = [
  {
    brand: 'FITMATE URBAN',
    name: 'Urban',
    descVi: 'Hoodie, bomber,\nđồ phom rộng\ndạo phố',
    descEn: 'Hoodies, bombers,\noversized fits',
    background: '#FF6F4E',
    color: '#141722',
    area: 'sm:col-span-2 lg:row-span-2',
    large: true,
    photos: [
      { image: 'model-27-2', className: 'bottom-0 right-[29%] h-[76%]' },
      { image: 'model-60-2', className: 'bottom-0 right-[-2%] h-[93%]' },
    ],
  },
  {
    brand: 'FITMATE ESSENTIALS',
    name: 'Essentials',
    descVi: 'Áo thun, polo\nmặc mỗi ngày',
    descEn: 'Everyday tees\nand polos',
    background: '#C5D5FF',
    color: '#141722',
    area: 'lg:col-span-2',
    photos: [
      { image: 'prod-34', className: 'right-[23%] top-[31%] h-[63%] rotate-[-8deg] lg:right-[27%] lg:top-[21%] lg:h-[72%]' },
      { image: 'prod-13', className: 'right-[1%] top-[24%] h-[70%] rotate-[9deg] lg:right-[2%] lg:top-[14%] lg:h-[82%]' },
    ],
  },
  {
    brand: 'FITMATE MOVE',
    name: 'Move',
    descVi: 'Sneaker, balo,\nmũ, túi',
    descEn: 'Shoes, bags,\ncaps',
    background: '#A9E5CF',
    color: '#141722',
    area: '',
    photos: [
      { image: 'prod-04', className: 'right-[27%] top-[10%] h-[62%] rotate-[-8deg] lg:right-[9%] lg:top-[7%] lg:h-[58%]' },
      { image: 'prod-107', className: 'bottom-[7%] right-[2%] h-[52%] rotate-[6deg] lg:bottom-[13%] lg:right-[-3%] lg:h-[41%]' },
    ],
  },
  {
    brand: 'FITMATE SMART',
    name: 'Smart',
    descVi: 'Sơ mi đi làm,\nđi học',
    descEn: 'Shirts for\nwork',
    background: '#141722',
    color: '#FFFFFF',
    area: '',
    photos: [
      { image: 'prod-05', className: 'right-[15%] top-[22%] h-[72%] rotate-[-9deg] lg:right-[22%] lg:top-[31%] lg:h-[50%]' },
      { image: 'prod-12', className: 'right-[-11%] top-[19%] h-[82%] rotate-[8deg] lg:right-[-8%] lg:top-[34%] lg:h-[60%]' },
    ],
  },
  {
    brand: 'FITMATE ATELIER',
    name: 'Atelier',
    descVi: 'Đồ nữ thanh lịch,\ntôn dáng',
    descEn: 'Elegant\nwomenswear',
    background: '#FFC4D3',
    color: '#141722',
    area: 'lg:col-span-2',
    // This model stands right after the last letter, as if pushing the name.
    pusher: 'model-54-3',
    photos: [{ image: 'model-50-1', className: 'bottom-0 right-[4%] h-[94%]' }],
  },
];

export function CollectionRail({ vi, products }: { vi: boolean; products: Product[] }) {
  const stats = useMemo(
    () =>
      new Map(
        COLLECTIONS.map(({ brand }) => {
          const prices = products.filter((p) => p.brand === brand).map((p) => p.price);
          return [brand, { count: prices.length, from: prices.length ? Math.min(...prices) : 0 }];
        })
      ),
    [products]
  );

  return (
    <section>
      <SectionHeading title={vi ? 'Bộ sưu tập FitMate' : 'FitMate collections'} to="/shop" linkLabel={vi ? 'Xem tất cả' : 'View all'} />

      <div className="grid sm:grid-cols-2 lg:h-[44vw] lg:grid-cols-5 lg:grid-rows-2">
        {COLLECTIONS.map((c) => {
          const stat = stats.get(c.brand);
          return (
            <Link
              data-snow
              key={c.brand}
              to={`/shop?brand=${encodeURIComponent(c.brand)}`}
              className={`group relative block overflow-hidden lg:h-auto ${c.large ? 'h-[420px] sm:h-[560px]' : 'h-[300px]'} ${c.area}`}
              style={{ background: c.background, color: c.color }}
            >
              {c.photos.map((photo) => (
                <img
                  key={photo.image}
                  src={cutout(photo.image)}
                  alt=""
                  loading="lazy"
                  className={`absolute max-w-none transition-transform duration-500 ease-out group-hover:scale-[1.05] motion-reduce:transition-none ${photo.className}`}
                />
              ))}

              <div className="absolute left-5 top-5 xl:left-8 lg:top-[1.4vw]">
                <h3 className={`relative w-fit leading-[0.95] ${c.large ? 'text-[64px] lg:text-[7vw]' : 'text-[44px] lg:text-[3.4vw]'}`} style={DISPLAY}>
                  {c.name}
                  {c.pusher && (
                    <img src={cutout(c.pusher)} alt="" loading="lazy" className="absolute left-full top-[-0.27em] h-[5.45em] max-w-none" />
                  )}
                </h3>
                <p className={`mt-2 whitespace-pre-line font-medium leading-snug ${c.large ? 'text-[16px] lg:text-[clamp(16px,1.2vw,30px)]' : 'text-[15px] lg:text-[clamp(13px,0.95vw,24px)]'}`}>
                  {vi ? c.descVi : c.descEn}
                </p>
              </div>

              {stat && stat.count > 0 && (
                <p className="price-num absolute bottom-5 left-5 text-[14px] font-semibold lg:bottom-[1.6vw] xl:left-8 lg:text-[clamp(13px,0.85vw,22px)]">
                  {vi ? `${stat.count} mẫu, từ` : `${stat.count} styles from`}
                  <span className="block text-[24px] leading-tight lg:text-[clamp(20px,1.7vw,44px)]" style={DISPLAY}>
                    {formatVnd(stat.from)}
                  </span>
                </p>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
