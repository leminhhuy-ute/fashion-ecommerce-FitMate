import { Link } from 'react-router-dom';
import { brandStory } from '../../../server/data/brandStory.mjs';
import { formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { DISPLAY, GUTTER } from '../home/homeArt';
import { reader, shortName, TESTER_TONES } from './aboutText';

const metres = (cm: number, vi: boolean) => (vi ? `1m${cm - 100}` : `${(cm / 100).toFixed(2)} m`);

/**
 * The four people every item is tried on, side by side at their real heights. The drawings are 100 cm wide with the feet
 * on the lower edge, so one width gives all of them the same scale.
 */
export function FittingTeam({ vi, products }: { vi: boolean; products: Product[] }) {
  const t = reader(vi);
  const { fittingTeam } = brandStory;

  return (
    <section id="mac-thu" className="scroll-mt-[99px] bg-white lg:scroll-mt-[68px]">
      <div className={`grid gap-x-10 gap-y-5 pb-10 pt-6 lg:grid-cols-[3fr_2fr] lg:items-end lg:pb-[3.5vw] lg:pt-[1vw] ${GUTTER}`}>
        <h2 className="text-[42px] leading-[1.05] [text-wrap:balance] sm:text-[64px] lg:text-[4.6vw]" style={DISPLAY}>
          {t(fittingTeam.title)}
        </h2>
        <p className="max-w-[56ch] text-[16.5px] leading-relaxed [text-wrap:pretty] sm:text-[18px] lg:text-[clamp(16px,1.2vw,28px)]">
          {t(fittingTeam.body)}
        </p>
      </div>

      <ul className="sm:grid sm:grid-cols-2 lg:grid-cols-4">
        {fittingTeam.people.map((person) => (
          <li
            key={person.id}
            className="[--unit:0.56vw] sm:row-span-3 sm:grid sm:grid-rows-subgrid sm:gap-0 sm:[--unit:0.36vw] lg:[--unit:0.232vw]"
            style={{ background: TESTER_TONES[person.id] }}
          >
            <div className="relative h-[calc(var(--unit)*212)] overflow-hidden">
              <div className="absolute inset-x-0 bottom-0 border-t-2 border-[#141722]" style={{ height: `calc(var(--unit) * ${person.heightCm})` }}>
                <p className="absolute bottom-full left-5 pb-1 text-[34px] leading-none sm:text-[44px] lg:pb-[0.3vw] lg:text-[3vw] xl:left-8" style={DISPLAY}>
                  {metres(person.heightCm, vi)}
                </p>
              </div>
              <img
                src={`/images/about/${person.id}.webp`}
                alt={vi ? `Hình vẽ ${person.name}, cao ${metres(person.heightCm, vi)}` : `Drawing of ${person.name}, ${metres(person.heightCm, vi)} tall`}
                loading="lazy"
                className="absolute bottom-0 left-1/2 h-auto w-[calc(var(--unit)*100)] max-w-none -translate-x-1/2"
              />
            </div>
            <div className="border-t-2 border-[#141722] px-5 pt-5 lg:pt-[1.4vw] xl:px-8">
              <h3 className="text-[48px] leading-none lg:text-[4vw]" style={DISPLAY}>
                {person.name}
              </h3>
              <p className="mt-1 text-[16px] font-bold leading-snug lg:text-[clamp(14px,1.1vw,26px)]">{t(person.job)}</p>
              <p className="mt-3 text-[16.5px] leading-relaxed [text-wrap:pretty] lg:text-[clamp(14.5px,1.13vw,27px)]">
                {t(person.body)}
              </p>
            </div>
            <ul className="mx-5 pb-12 pt-5 text-[15px] leading-snug lg:pb-[3.5vw] lg:pt-[1.6vw] lg:text-[clamp(13px,0.98vw,23px)] xl:mx-8">
              {person.wears
                .map((id) => products.find((p) => p.id === id))
                .filter((product): product is Product => Boolean(product))
                .map((product) => (
                  <li key={product.id}>
                    <Link
                      to={`/product/${product.id}`}
                      className="flex min-h-[44px] items-center justify-between gap-4 border-t border-[#141722]/30 py-2 hover:underline hover:underline-offset-4"
                    >
                      <span>{shortName(product)}</span>
                      <span className="whitespace-nowrap font-bold">{formatVnd(product.price)}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
