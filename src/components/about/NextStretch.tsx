import { Link } from 'react-router-dom';
import { brandStory } from '../../../server/data/brandStory.mjs';
import { DISPLAY, GUTTER, HAND, PILL } from '../home/homeArt';
import { reader } from './aboutText';

/** The tape once more, lying flat: printed up to this year and blank after it. */
export function NextStretch({ vi }: { vi: boolean }) {
  const t = reader(vi);
  const { next, growth } = brandStory;
  return (
    <section className="overflow-hidden bg-[#2F45C5] text-white">
      <div className="relative flex h-[calc(var(--tape)*1.25)] bg-[#FFD95C] text-[#141722]" aria-hidden="true">
        {growth.years.map(({ year }) => (
          <p key={year} className="about-year relative flex w-[15%] items-center justify-center pt-[0.3em] text-[19px] leading-none sm:text-[34px] lg:text-[2.5vw]" style={DISPLAY}>
            {year}
          </p>
        ))}
        <p className="flex flex-1 items-center justify-center text-[21px] leading-none sm:text-[36px] lg:text-[2.6vw]" style={HAND}>
          {next.year}?
        </p>
      </div>
      <div className={`grid gap-x-10 gap-y-6 py-14 lg:grid-cols-[3fr_2fr] lg:items-end lg:py-[5.5vw] ${GUTTER}`}>
        <h2 className="text-[12.4vw] leading-[1.02] [text-wrap:balance] sm:text-[84px] lg:text-[6.9vw]" style={DISPLAY}>
          {t(next.title)}
        </h2>
        <div>
          <p className="max-w-[56ch] text-[17px] leading-relaxed [text-wrap:pretty] lg:text-[clamp(17px,1.2vw,28px)]">{t(next.body)}</p>
          <div className="mt-7 flex flex-wrap gap-3 lg:mt-[2vw]">
            <Link to="/shop" data-snow className={`${PILL} bg-[#FFD95C] text-[#141722] hover:bg-white focus-visible:outline-white`}>
              {vi ? 'Xem sản phẩm' : 'Shop now'}
            </Link>
            <Link to="/stylist" data-snow className={`${PILL} bg-white text-[#141722] hover:bg-[#141722] hover:text-white focus-visible:outline-white`}>
              {vi ? 'Phối thử một bộ' : 'Try an outfit'}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
