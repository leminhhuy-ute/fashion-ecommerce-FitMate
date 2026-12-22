import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera } from 'lucide-react';
import { formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { BOOTH, HAND, PILL, productCutout } from './homeArt';

/** Top, bottom, finishing piece. */
const OUTFITS = [
  ['prod-62', 'prod-75', 'prod-121'],
  ['prod-37', 'prod-74', 'prod-04'],
  ['prod-20', 'prod-73', 'prod-107'],
  ['prod-30', 'prod-83', 'prod-108'],
  ['prod-12', 'prod-69', 'prod-106'],
];

const FRAMES = [
  { color: '#FF5C7F', vi: 'hồng', en: 'pink' },
  { color: '#FFE27A', vi: 'vàng', en: 'yellow' },
  { color: '#8FC1FF', vi: 'xanh trời', en: 'sky blue' },
  { color: '#8ED6A7', vi: 'xanh lá', en: 'green' },
  { color: '#FFFFFF', vi: 'trắng', en: 'white' },
];

const CORNERS = ['left-[8%] top-[7%] border-l-4 border-t-4', 'right-[8%] top-[7%] border-r-4 border-t-4', 'bottom-[7%] left-[8%] border-b-4 border-l-4', 'bottom-[7%] right-[8%] border-b-4 border-r-4'];

/** A photo-booth strip: the first frame waits for the shopper's own photo, the other three hold an outfit. */
export function StudioOutfitBoard({ vi, products }: { vi: boolean; products: Product[] }) {
  const outfits = useMemo(
    () =>
      OUTFITS.map((ids) => ids.flatMap((id) => products.filter((p) => p.id === id && p.inStock))).filter((outfit) => outfit.length === 3),
    [products]
  );
  const [turn, setTurn] = useState(0);
  const [frame, setFrame] = useState(FRAMES[0].color);

  if (!outfits.length) return null;

  const outfit = outfits[turn % outfits.length];
  const total = outfit.reduce((sum, p) => sum + p.price, 0);
  const tryOn = `/fitting-room?mode=ai-photo&items=${outfit.map((p) => p.id).join(',')}`;

  return (
    <section data-snow className="overflow-hidden bg-[#141722] px-5 py-14 text-white lg:px-[3vw] lg:py-[3.2vw]">
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 className="text-[11.5vw] leading-[1.1] sm:text-[56px] lg:text-[5.6vw]" style={BOOTH}>
          FitMate Studio
        </h2>
        <p className="max-w-[40ch] text-[17px] leading-relaxed lg:text-[clamp(17px,1.05vw,26px)]">
          {vi
            ? 'Ô đầu tiên để dành cho bạn. Tải một tấm ảnh lên, FitMate mặc thử cả bộ này cho bạn xem.'
            : 'The first frame is yours. Upload a photo and see this outfit on you.'}
        </p>
      </div>

      <div data-snow className="relative mt-8 p-3 text-[#141722] transition-colors duration-300 lg:mt-[2.6vw] lg:p-[1.1vw]" style={{ background: frame }}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:gap-[1.1vw]">
          <Link to={tryOn} className="group relative flex aspect-[4/5] flex-col items-center justify-center gap-4 bg-[#141722] text-center text-white lg:aspect-[1/0.92]">
            {CORNERS.map((corner) => (
              <span key={corner} aria-hidden="true" className={`absolute h-7 w-7 border-white lg:h-[2.6vw] lg:w-[2.6vw] ${corner}`} />
            ))}
            <Camera className="h-10 w-10 transition-transform group-hover:scale-110 lg:h-[4vw] lg:w-[4vw]" strokeWidth={1.6} />
            <span className="px-4 text-[20px] leading-tight lg:text-[1.7vw]" style={BOOTH}>
              {vi ? 'Ảnh của bạn' : 'Your photo'}
            </span>
          </Link>
          {outfit.map((p) => (
            <Link key={p.id} to={`/product/${p.id}`} className="group relative flex aspect-[4/5] flex-col bg-white lg:aspect-[1/0.92]">
              <img
                src={productCutout(p) ?? p.image}
                alt=""
                loading="lazy"
                className="min-h-0 flex-1 object-contain p-[9%] pb-2 transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
              />
              <span className="px-3 pb-3 text-[13px] leading-snug lg:px-[1.1vw] lg:pb-[1vw] lg:text-[clamp(14px,0.9vw,22px)]">
                <span className="line-clamp-1">{p.name}</span>
                <span className="price-num font-bold">{formatVnd(p.price)}</span>
              </span>
            </Link>
          ))}
        </div>
        <p className="flex flex-wrap items-baseline justify-between gap-x-6 px-1 pb-1 pt-4 lg:pt-[1.2vw]" aria-live="polite">
          <span className="text-[17px] lg:text-[1.3vw]" style={HAND}>
            {vi ? 'Trọn bộ 3 món' : 'All 3 pieces'}
          </span>
          <span className="text-[30px] leading-none lg:text-[3vw]" style={BOOTH}>
            {formatVnd(total)}
          </span>
        </p>
        {/* A camera flash each time the outfit changes. */}
        {turn > 0 && <span key={turn} aria-hidden="true" className="pointer-events-none absolute inset-0 bg-white opacity-0 motion-safe:animate-[fm-flash_500ms_ease-out]" />}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 lg:mt-[1.8vw]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-full text-[16px] sm:mr-1 sm:w-auto lg:text-[clamp(16px,0.95vw,22px)]">{vi ? 'Màu khung' : 'Frame'}</span>
          {FRAMES.map((option) => (
            <button
              key={option.color}
              type="button"
              onClick={() => setFrame(option.color)}
              aria-pressed={frame === option.color}
              aria-label={vi ? `Khung màu ${option.vi}` : `Frame in ${option.en}`}
              className={`h-11 w-11 cursor-pointer rounded-full transition-transform hover:scale-110 ${
                frame === option.color ? 'ring-2 ring-white ring-offset-4 ring-offset-[#141722]' : ''
              }`}
              style={{ background: option.color }}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => setTurn((n) => n + 1)} className={`${PILL} border-2 border-white hover:bg-white hover:text-[#141722]`}>
            {vi ? 'Đổi bộ khác' : 'Another outfit'}
          </button>
          <Link to={tryOn} className={`${PILL} bg-[#FF5C7F] text-[#141722] hover:bg-white`}>
            {vi ? 'Thử lên ảnh của bạn' : 'Try on your photo'}
          </Link>
        </div>
      </div>
    </section>
  );
}
