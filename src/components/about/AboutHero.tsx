import { brandStory } from '../../../server/data/brandStory.mjs';
import { DISPLAY, HAND } from '../home/homeArt';
import { ShoulderTape } from './tape';
import { reader } from './aboutText';

const SECTIONS = [
  { id: 'lich-su', vi: 'Lịch sử', en: 'History' },
  { id: 'con-so', vi: 'Con số', en: 'Numbers' },
  { id: 'quy-trinh', vi: 'Cách làm một món đồ', en: 'How we make things' },
  { id: 'mac-thu', vi: 'Đội mặc thử', en: 'Fitting team' },
  { id: 'doi-ngu', vi: 'Đội ngũ', en: 'Team' },
];

/** Quân in the shirt that did not fit, with the tape that the whole page follows. */
export function AboutHero({ vi }: { vi: boolean }) {
  const t = reader(vi);
  const { intro, firstShirt } = brandStory;
  const over = firstShirt.shirt.shoulder - firstShirt.wearer.shoulder;

  return (
    <section className="relative overflow-hidden bg-[#2F45C5] text-white">
      <div className="px-5 pb-10 pt-12 sm:px-8 lg:flex lg:min-h-[calc(var(--cm)*104)] lg:flex-col lg:justify-center lg:py-[4vw] lg:pl-[43vw] lg:pr-8">
        <h1 className="text-[12.4vw] leading-[1.02] [text-wrap:balance] sm:text-[84px] lg:text-[6.9vw]" style={DISPLAY}>
          {t(intro.title)}
        </h1>
        <p className="mt-6 max-w-[56ch] text-[17px] leading-relaxed [text-wrap:pretty] lg:text-[clamp(17px,1.2vw,28px)]">
          {t(intro.body)}
        </p>
        <nav aria-label={vi ? 'Các phần trong trang' : 'On this page'} className="mt-7 lg:mt-[2.2vw]">
          <ul className="flex flex-wrap gap-x-6 text-[16px] font-bold lg:gap-x-[1.8vw] lg:text-[clamp(15px,1vw,24px)]">
            {SECTIONS.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="inline-flex min-h-[44px] items-center underline decoration-2 underline-offset-[6px] hover:decoration-[#FFD95C] focus-visible:outline-white"
                >
                  {t(section)}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Placed in centimetres of the drawing: 88 wide, 97.8 high, shoulder seams 24.5 either side of the middle. */}
      <div
        className="relative -mb-[calc(var(--cm)*4)] h-[calc(var(--cm)*97.8)] lg:absolute lg:bottom-0 lg:left-0 lg:w-[43vw]"
        role="img"
        aria-label={
          vi
            ? `Hình vẽ Minh Quân mặc chiếc áo rộng vai ${over} cm`
            : `Drawing of Minh Quân in the shirt that is ${over} cm too wide at the shoulders`
        }
      >
        <img
          src="/images/about/quan.webp"
          alt=""
          width={880}
          height={978}
          className="absolute bottom-0 left-[calc(var(--tape-x)-var(--cm)*14.5)] h-auto w-[calc(var(--cm)*88)] max-w-none"
        />
        <div className="about-tape absolute bottom-0 left-[var(--tape-x)] top-[calc(var(--cm)*47.5)] w-[var(--tape)]" />
        <ShoulderTape
          needed={firstShirt.wearer.shoulder}
          measured={firstShirt.shirt.shoulder}
          className="about-measure absolute left-[var(--tape-x)] top-[calc(var(--cm)*37.5)] h-[var(--tape)] w-[calc(var(--cm)*54.5)]"
        />
        <p
          className="about-measured absolute left-[calc(var(--tape-x)+var(--cm)*50)] top-[calc(var(--cm)*27.5)] whitespace-nowrap text-[calc(var(--cm)*5)] leading-none text-[#FFD95C]"
          style={HAND}
        >
          {vi ? `dư ${over} cm` : `${over} cm over`}
        </p>
        <p
          className="absolute left-[calc(var(--tape-x)+var(--cm)*42)] top-[calc(var(--cm)*7)] rotate-[-4deg] whitespace-nowrap text-[calc(var(--cm)*5)] leading-none"
          style={HAND}
        >
          {vi ? 'Size M mà ta?' : 'This is an M?'}
        </p>
      </div>
    </section>
  );
}
