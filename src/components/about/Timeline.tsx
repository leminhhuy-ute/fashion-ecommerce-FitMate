import { brandStory } from '../../../server/data/brandStory.mjs';
import type { Product } from '../../types';
import { DISPLAY } from '../home/homeArt';
import { Phrases } from './Phrases';
import { FIGURES } from './TimelineFigures';
import { TapeEnd } from './tape';
import { reader } from './aboutText';

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Ten milestones down the tape. The year stays on the tape while its months pass by. */
export function Timeline({ vi, products }: { vi: boolean; products: Product[] }) {
  const t = reader(vi);
  const { milestones } = brandStory;
  const years = [...new Set(milestones.map((m) => m.year))];

  return (
    <section id="lich-su" className="relative scroll-mt-[99px] bg-white lg:scroll-mt-[68px]">
      <div className="about-tape absolute inset-y-0 left-[var(--tape-x)] w-[var(--tape)]" aria-hidden="true" />

      <h2 className="about-beside-tape py-14 pr-5 text-[40px] leading-[1.05] [text-wrap:balance] sm:text-[60px] lg:py-[5vw] lg:text-[4.6vw]" style={DISPLAY}>
        <Phrases text={vi ? 'Ba năm rưỡi, đo bằng thước dây' : 'Three and a half years, on a tape measure'} />
      </h2>

      {years.map((year) => (
        <div key={year} className="relative">
          <div className="absolute inset-y-0 left-[calc(var(--tape-x)-var(--tape)*0.2)] z-10 w-[calc(var(--tape)*1.4)]" aria-hidden="true">
            <p
              className="sticky top-[112px] bg-[#141722] py-[0.32em] text-center text-[calc(var(--tape)*0.54)] leading-none text-[#FFD95C]"
              style={DISPLAY}
            >
              {year}
            </p>
          </div>

          <ol>
            {milestones
              .filter((m) => m.year === year)
              .map((m, i) => {
                const { background, Figure } = FIGURES[m.id];
                return (
                  <li key={m.id} className="relative lg:grid lg:min-h-[30vw] lg:grid-cols-[1fr_39vw]">
                    <div className="about-beside-tape pb-8 pr-5 pt-1 lg:pb-[4vw] lg:pr-[4vw] lg:pt-[2.4vw]">
                      <p
                        className={`absolute left-[var(--tape-x)] flex w-[var(--tape)] flex-col items-center bg-[#FFD95C] py-1 ${
                          i === 0 ? 'top-[calc(var(--tape)*1.3)] lg:top-[calc(2.4vw+var(--tape)*1.2)]' : 'top-0 lg:top-[2.4vw]'
                        }`}
                      >
                        <time dateTime={`${m.year}-${String(m.month).padStart(2, '0')}`} className="flex flex-col items-center">
                          {vi && <span className="text-[12px] font-bold leading-none lg:text-[clamp(12px,0.9vw,20px)]">tháng</span>}
                          <span className={`leading-[1.05] ${vi ? 'text-[calc(var(--tape)*0.62)]' : 'text-[calc(var(--tape)*0.42)]'}`} style={DISPLAY}>
                            {vi ? m.month : MONTHS_EN[m.month - 1]}
                          </span>
                          <span className="sr-only">
                            {vi ? '/' : ' '}
                            {m.year}
                          </span>
                        </time>
                      </p>
                      <h3 className="text-[30px] leading-[1.08] [text-wrap:balance] sm:text-[44px] lg:text-[3.6vw]" style={DISPLAY}>
                        <Phrases text={t(m.title)} />
                      </h3>
                      <p className="mt-4 max-w-[58ch] text-[16.5px] leading-relaxed [text-wrap:pretty] sm:text-[18px] lg:mt-[1.3vw] lg:text-[clamp(16px,1.32vw,32px)]">
                        {t(m.body)}
                      </p>
                      {m.id === 'fitting-team' && (
                        <a
                          href="#mac-thu"
                          className="mt-3 inline-flex min-h-[44px] items-center text-[16px] font-bold underline decoration-2 underline-offset-[6px] hover:text-[#2F45C5] lg:text-[clamp(16px,1.2vw,28px)]"
                        >
                          {vi ? 'Gặp đội mặc thử' : 'Meet the fitting team'}
                        </a>
                      )}
                    </div>
                    <div
                      className={`relative ml-[calc(var(--tape-x)+var(--tape)+20px)] h-[max(66vw,250px)] overflow-hidden lg:mb-0 lg:ml-0 lg:h-auto ${m === milestones.at(-1) ? '' : 'mb-12'}`}
                      style={{ background }}
                    >
                      <Figure vi={vi} products={products} />
                    </div>
                  </li>
                );
              })}
          </ol>
        </div>
      ))}

      <div className="about-pull z-20" aria-hidden="true">
        <div>
          <TapeEnd className="mx-auto w-[var(--tape)]" />
        </div>
      </div>
    </section>
  );
}
