import type { ReactNode } from 'react';
import { brandStory } from '../../../server/data/brandStory.mjs';
import type { Product } from '../../types';
import { cutout, DISPLAY } from '../home/homeArt';
import { reader, TESTER_TONES } from './aboutText';

const cover = 'absolute inset-0 h-full w-full object-cover';

/** Faces of the fitting team, cut from their full-length drawings. */
function TesterFaces() {
  return (
    <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
      {brandStory.fittingTeam.people.map((person) => (
        <div key={person.id} className="relative overflow-hidden" style={{ background: TESTER_TONES[person.id] }}>
          <img
            src={`/images/about/${person.id}.webp`}
            alt=""
            loading="lazy"
            className="absolute left-1/2 top-[8%] w-[230%] max-w-none -translate-x-1/2"
          />
        </div>
      ))}
    </div>
  );
}

/** A tee with the tape beside it, reading the length its product page gives for size M. */
function MeasuredTee({ vi, products }: { vi: boolean; products: Product[] }) {
  const length = products.find((p) => p.id === 'prod-34')?.sizeChart.find((row) => row.size === 'M')?.length;
  return (
    <div className="absolute inset-0 flex flex-col justify-center bg-[#C5D5FF] px-[9%] [--tape:4.4vw] lg:[--tape:2.4vw]">
      <div className="flex gap-[4%]">
        <div className="about-tape w-[var(--tape)] shrink-0" />
        <img src={cutout('prod-34')} alt="" loading="lazy" className="min-w-0 flex-1" />
      </div>
      {length && (
        <p className="mt-[6%] text-[15px] font-bold leading-none sm:text-[22px] lg:text-[clamp(14px,1.3vw,30px)]">
          {vi ? `dài ${length} cm` : `${length} cm long`}
        </p>
      )}
    </div>
  );
}

/** Five steps from fabric to parcel, on the five equal columns of the homepage. */
export function Making({ vi, products }: { vi: boolean; products: Product[] }) {
  const t = reader(vi);
  const { making } = brandStory;
  const pictures: Record<string, ReactNode> = {
    fabric: <img src="/images/about-real-folded.jpg" alt="" loading="lazy" className={`${cover} object-right`} />,
    pattern: <img src="/images/about-real-tailor.jpg" alt="" loading="lazy" className={cover} />,
    'try-on': <TesterFaces />,
    measure: <MeasuredTee vi={vi} products={products} />,
    pack: <img src="/images/about-real-packing.jpg" alt="" loading="lazy" className={cover} />,
  };

  return (
    <section id="quy-trinh" className="scroll-mt-[99px] bg-white pb-10 pt-16 lg:scroll-mt-[68px] lg:pb-0 lg:pt-[5.5vw]">
      <h2 className="px-5 text-[42px] leading-[1.05] [text-wrap:balance] sm:text-[64px] lg:text-[4.6vw] xl:px-8" style={DISPLAY}>
        {t(making.title)}
      </h2>
      <ol className="mt-10 lg:mt-[3.2vw] lg:grid lg:grid-cols-5">
        {making.steps.map((step, i) => (
          <li key={step.id} className="grid grid-cols-[38%_1fr] lg:block">
            <div className="relative min-h-[40vw] overflow-hidden lg:aspect-[4/5] lg:min-h-0">{pictures[step.id]}</div>
            <div className="flex flex-col justify-center px-5 py-5 lg:block lg:pb-[5vw] lg:pr-3 lg:pt-[1.4vw] xl:pl-8">
              <h3 className="flex items-baseline gap-[0.4em] text-[24px] leading-[1.08] sm:text-[38px] lg:text-[2vw]" style={DISPLAY}>
                <span className="text-[#D9321D]">{i + 1}</span>
                {t(step.title)}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed [text-wrap:pretty] sm:text-[18px] lg:text-[clamp(14.5px,1.08vw,26px)]">
                {t(step.body)}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
