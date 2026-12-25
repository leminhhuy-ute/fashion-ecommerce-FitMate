import { brandStory } from '../../../server/data/brandStory.mjs';
import { DISPLAY, GUTTER } from '../home/homeArt';
import { Phrases } from './Phrases';
import { reader } from './aboutText';

/** Wash, bleach, iron and dry signs, as printed on the label inside a shirt. */
function CareSigns() {
  return (
    <svg viewBox="0 0 132 26" className="w-[150px] max-w-full lg:w-[13vw]" fill="none" stroke="#141722" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 7l4 16h20l4-16M2 7c4 4 6 4 9 0 3 4 7 4 10 0 3 4 5 4 9 0" />
      <path d="M50 3l12 20H38zM42 24 59 2M58 24 41 2" />
      <path d="M72 23h28l-3-14H83M75 23c0-6 3-9 9-9h13" />
      <path d="M108 2h22v22h-22zM126 13a7 7 0 1 1-14 0 7 7 0 0 1 14 0" />
    </svg>
  );
}

/** Three people, each on a care label sewn into the seam at the top. */
export function CareLabels({ vi }: { vi: boolean }) {
  const t = reader(vi);
  const { team } = brandStory;
  return (
    <section id="doi-ngu" className="scroll-mt-[99px] bg-[#C5D5FF] pb-16 pt-14 lg:scroll-mt-[68px] lg:pb-[6vw] lg:pt-[4.5vw]">
      <div className={`flex flex-wrap items-end justify-between gap-x-10 gap-y-3 ${GUTTER}`}>
        <h2 className="text-[42px] leading-[1.05] [text-wrap:balance] sm:text-[64px] lg:text-[4.6vw]" style={DISPLAY}>
          <Phrases text={t(team.title)} />
        </h2>
        <p className="text-[16.5px] leading-relaxed sm:text-[18px] lg:pb-[0.6vw] lg:text-[clamp(16px,1.2vw,28px)]">{t(team.body)}</p>
      </div>

      <div className="about-seam mt-9 h-[22px] lg:mt-[3vw] lg:h-[1.8vw]" aria-hidden="true" />
      <ul className={`grid gap-x-4 gap-y-7 sm:grid-cols-3 lg:gap-x-[2vw] ${GUTTER}`}>
        {team.people.map((person) => (
          <li key={person.id} className="row-span-3 grid grid-rows-subgrid gap-0 bg-white px-5 pb-6 pt-4 sm:px-3.5 lg:px-[1.6vw] lg:pb-[1.5vw] lg:pt-[1vw]">
            <div className="flex items-center gap-4 sm:block lg:flex lg:gap-[1.2vw]">
              <img src={`/images/about/team-${person.id}.svg`} alt="" width={300} height={300} loading="lazy" className="h-auto w-[38%] shrink-0 sm:mx-auto sm:w-[78%] lg:mx-0 lg:w-[42%]" />
              <div className="min-w-0">
                <h3 className="text-[44px] leading-none sm:mt-2 lg:mt-0 lg:text-[3.6vw]" style={DISPLAY}>
                  {person.name}
                </h3>
                <ul className="mt-2 text-[16px] leading-snug lg:mt-[0.7vw] lg:text-[clamp(14px,1.13vw,27px)]">
                  {t(person.role).split(', ').map((job) => (
                    <li key={job} className="mt-1 [text-wrap:balance] first-letter:uppercase">
                      {job}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="pt-4 lg:pt-[1.2vw]">
              <p className="flex items-baseline gap-[0.3em] text-[30px] leading-none lg:text-[2.6vw]" style={DISPLAY}>
                <span className="text-[0.55em]">size</span>
                {person.size}
              </p>
              <p className="mt-3 text-[14px] leading-snug sm:text-[16px] lg:mt-[0.8vw] lg:text-[clamp(13px,0.98vw,23px)]">
                {t(person.madeOf).split(', ').map((part) => (
                  <span key={part} className="block">
                    {part}
                  </span>
                ))}
              </p>
            </div>
            <div className="pt-4 lg:pt-[1.2vw]">
              <CareSigns />
              <p className="mt-2 text-[14px] font-bold leading-snug sm:text-[16px] lg:text-[clamp(13px,0.98vw,23px)]">{t(person.care)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
