import { brandStory } from '../../../server/data/brandStory.mjs';
import { DISPLAY, GUTTER } from '../home/homeArt';
import { reader } from './aboutText';

/** The house rules, printed on a piece of tape so large that each centimetre holds one of them. */
export function WallRules({ vi }: { vi: boolean }) {
  const t = reader(vi);
  const { rules } = brandStory;
  return (
    <section className="bg-white pt-16 lg:pt-[5.5vw]">
      <div className={`grid gap-x-10 gap-y-5 pb-10 lg:grid-cols-[3fr_2fr] lg:items-end lg:pb-[3.5vw] ${GUTTER}`}>
        <h2 className="text-[42px] leading-[1.05] [text-wrap:balance] sm:text-[64px] lg:text-[4.6vw]" style={DISPLAY}>
          {t(rules.title)}
        </h2>
        <p className="max-w-[56ch] text-[16.5px] leading-relaxed [text-wrap:pretty] sm:text-[18px] lg:text-[clamp(16px,1.2vw,28px)]">
          {t(rules.body)}
        </p>
      </div>
      <ol className="about-rules bg-[#FFD95C] lg:grid lg:grid-cols-5">
        {rules.items.map((rule, i) => (
          <li key={rule.id} className="relative">
            <span className="block text-[64px] leading-[0.9] lg:text-[6.4vw]" style={DISPLAY} aria-hidden="true">
              {i + 1}
            </span>
            <h3 className="mt-3 text-[27px] leading-[1.08] [text-wrap:balance] sm:text-[36px] lg:mt-[1vw] lg:text-[2vw]" style={DISPLAY}>
              {t(rule.title)}
            </h3>
            <p className="mt-2 max-w-[44ch] text-[16px] leading-relaxed [text-wrap:pretty] sm:text-[18px] lg:mt-[0.7vw] lg:text-[clamp(14.5px,1.08vw,26px)]">
              {t(rule.body)}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
