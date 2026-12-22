import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { BOOTH, HAND, framing, type Shot } from './homeArt';

interface Strip {
  frame: string;
  ink: string;
  className: string;
  shots: Shot[];
}

// Each side has two photo-booth strips. On phones they hang under the title, from md up they stand at the outer edge.
// Their size and tilt keep every photo whole inside the block.
const SIDES: { gender: 'nam' | 'nu'; vi: string; en: string; categories: { vi: string; en: string }[]; strips: Strip[] }[] = [
  {
    gender: 'nam',
    vi: 'Đồ nam',
    en: 'Men',
    categories: [
      { vi: 'Áo thun', en: 'T-shirts' },
      { vi: 'Áo sơ mi', en: 'Shirts' },
      { vi: 'Áo polo', en: 'Polos' },
      { vi: 'Áo khoác', en: 'Jackets' },
      { vi: 'Quần jeans', en: 'Jeans' },
    ],
    strips: [
      {
        frame: '#FFFFFF',
        ink: '#141722',
        className: 'left-[6%] top-[1%] w-[40%] rotate-[-6deg] md:left-[2.8%] md:top-[48%]',
        shots: [
          { photo: '60-2', at: '40% 6%' },
          { photo: '07-2', at: '60% 6%' },
          { photo: '60-3', at: '50% 12%' },
        ],
      },
      {
        frame: '#141722',
        ink: '#FFFFFF',
        className: 'right-[6%] top-[8%] w-[40%] rotate-[4deg] md:left-[17.6%] md:right-auto md:top-[52%]',
        shots: [
          { photo: '73-2', at: '38% 12%', zoom: 1.35 },
          { photo: '26-2', at: '60% 38%' },
          { photo: '73-3', at: '60% 0%' },
        ],
      },
    ],
  },
  {
    gender: 'nu',
    vi: 'Đồ nữ',
    en: 'Women',
    categories: [
      { vi: 'Áo kiểu', en: 'Tops' },
      { vi: 'Áo sơ mi', en: 'Shirts' },
      { vi: 'Áo hoodie', en: 'Hoodies' },
      { vi: 'Quần jeans', en: 'Jeans' },
      { vi: 'Túi đeo chéo', en: 'Bags' },
    ],
    strips: [
      {
        frame: '#FF5C7F',
        ink: '#FFFFFF',
        className: 'left-[6%] top-[8%] w-[40%] rotate-[-4deg] md:left-auto md:right-[17.6%] md:top-[52%]',
        shots: [
          { photo: '54-2', at: '50% 27%' },
          { photo: '53-1', at: '50% 5%' },
          { photo: '52-1', at: '50% 4%' },
        ],
      },
      {
        frame: '#FFE27A',
        ink: '#141722',
        className: 'right-[6%] top-[1%] w-[40%] rotate-[6deg] md:right-[2.8%] md:top-[48%]',
        shots: [
          { photo: '38-3', at: '50% 5%' },
          { photo: '18-2', at: '50% 5%' },
          { photo: '27-2', at: '45% 5%' },
        ],
      },
    ],
  },
];

export function GenderShowcase({ vi }: { vi: boolean }) {
  return (
    <section data-snow className="relative overflow-hidden bg-[#8FC1FF] text-[#141722] md:h-[max(40vw,440px)]" aria-label={vi ? 'Mua theo giới tính' : 'Shop by gender'}>
      <div className="relative z-10 md:absolute md:inset-0 md:mx-auto md:flex md:w-[34%] md:flex-col md:justify-center md:gap-[3.2vw]">
        {SIDES.map(({ gender, categories, strips, ...title }) => {
          const women = gender === 'nu';
          const Arrow = women ? ArrowRight : ArrowLeft;
          return (
            <div key={gender} className={women ? 'md:text-right' : ''}>
              <div className="px-5 pt-10 md:p-0">
                <h2>
                  <Link
                    to={`/shop?gender=${gender}`}
                    className={`group inline-flex items-center gap-[0.25em] text-[56px] leading-[1.15] transition-colors hover:text-white md:text-[5.6vw] ${women ? 'md:flex-row-reverse' : ''}`}
                    style={BOOTH}
                  >
                    <Arrow
                      className={`hidden h-[0.7em] w-[0.7em] transition-transform md:block ${women ? 'group-hover:translate-x-2' : 'group-hover:-translate-x-2'}`}
                      strokeWidth={3}
                    />
                    {vi ? title.vi : title.en}
                  </Link>
                </h2>
                <div className={`mt-3 flex flex-wrap gap-2 md:gap-[0.4vw] ${women ? 'md:justify-end' : ''}`}>
                  {categories.map((category) => (
                    <Link
                      key={category.vi}
                      to={`/shop?gender=${gender}&sub=${encodeURIComponent(category.vi)}`}
                      className="inline-flex min-h-[44px] items-center rounded-full bg-white px-4 text-[15px] font-semibold transition-colors hover:bg-[#141722] hover:text-white md:px-[max(10px,0.8vw)] md:text-[clamp(13px,0.9vw,20px)]"
                    >
                      {vi ? category.vi : category.en}
                    </Link>
                  ))}
                </div>
              </div>
              <Strips gender={gender} strips={strips} className="relative mt-14 block h-[112vw] md:hidden" />
            </div>
          );
        })}
      </div>

      {SIDES.map(({ gender, strips }) => (
        <Strips key={gender} gender={gender} strips={strips} className="group hidden md:block" />
      ))}
    </section>
  );
}

/** The titles beside them already link to the same page, so screen readers and the Tab key skip the strips. */
function Strips({ gender, strips, className }: { gender: string; strips: Strip[]; className: string }) {
  return (
    <Link to={`/shop?gender=${gender}`} tabIndex={-1} aria-hidden="true" className={className}>
      {strips.map((strip) => (
        <div
          key={strip.frame}
          className={`absolute p-2.5 md:w-[13.4%] md:-translate-y-1/2 shadow-[0_18px_40px_-12px_rgba(20,23,34,.45)] transition-transform duration-300 group-hover:rotate-0 motion-reduce:transition-none md:p-[0.75vw] ${strip.className}`}
          style={{ background: strip.frame, color: strip.ink }}
        >
          <div className="grid gap-2 md:gap-[0.55vw]">
            {strip.shots.map((shot, i) => (
              <div key={i} className="aspect-[4/3] overflow-hidden bg-white">
                <img src={`/images/catalog/prod-${shot.photo}.jpg`} alt="" loading="lazy" className="h-full w-full object-cover" style={framing(shot)} />
              </div>
            ))}
          </div>
          <p className="pb-1 pt-3 text-center text-[15px] leading-tight md:pb-[0.35vw] md:pt-[1.1vw] md:text-[1.35vw]" style={HAND}>
            FitMate
          </p>
        </div>
      ))}
    </Link>
  );
}
