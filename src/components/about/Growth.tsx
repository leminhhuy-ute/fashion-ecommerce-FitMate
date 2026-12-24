import { brandStory } from '../../../server/data/brandStory.mjs';
import { DISPLAY, GUTTER } from '../home/homeArt';
import { Phrases } from './Phrases';
import { tapeMarks } from './tape';
import { reader } from './aboutText';

/** Each year's size swaps as a cut of tape: one swap is one centimetre. */
export function Growth({ vi }: { vi: boolean }) {
  const t = reader(vi);
  const { growth } = brandStory;
  const count = (n: number) => n.toLocaleString(vi ? 'vi-VN' : 'en-US');
  const columns = [
    { key: 'people', label: vi ? 'người làm' : 'people' },
    { key: 'designs', label: vi ? 'mẫu đồ' : 'designs' },
    { key: 'orders', label: vi ? 'đơn đã giao' : 'orders so far' },
  ] as const;

  return (
    <section id="con-so" className="scroll-mt-[99px] bg-[#141722] text-white lg:scroll-mt-[68px]">
      <div className={`py-16 lg:py-[5.5vw] ${GUTTER}`}>
        <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[3fr_2fr] lg:items-end">
          <h2 className="text-[42px] leading-[1.05] [text-wrap:balance] sm:text-[64px] lg:text-[4.6vw]" style={DISPLAY}>
            <Phrases text={t(growth.title)} />
          </h2>
          <p className="max-w-[56ch] text-[16.5px] leading-relaxed [text-wrap:pretty] sm:text-[18px] lg:text-[clamp(16px,1.2vw,28px)]">
            {t(growth.body)}
          </p>
        </div>

        <ol className="mt-10 lg:mt-[4vw]">
          {growth.years.map((row) => (
            <li
              key={row.year}
              className="grid grid-cols-[auto_1fr] items-center gap-x-5 border-t border-white/25 py-6 lg:grid-cols-[17vw_33vw_1fr] lg:gap-x-0 lg:py-[1.7vw]"
            >
              <h3 className="flex items-center gap-3 lg:gap-[1.2vw]">
                <span className="text-[40px] leading-none sm:text-[56px] lg:text-[4vw]" style={DISPLAY}>
                  {row.year}
                </span>
                <span className="bg-white px-2.5 py-1 text-[17px] leading-none text-[#141722] lg:px-[0.8vw] lg:py-[0.35vw] lg:text-[1.5vw]" style={DISPLAY}>
                  <span className="sr-only">size </span>
                  {row.size}
                </span>
              </h3>
              <dl className="col-span-2 mt-4 grid grid-cols-3 gap-x-4 lg:col-span-1 lg:mt-0">
                {columns.map((column) => (
                  <div key={column.key} className="flex flex-col-reverse justify-end">
                    <dt className="text-[14px] leading-snug sm:text-[16px] lg:text-[clamp(13px,1vw,24px)]">{column.label}</dt>
                    <dd className="text-[24px] leading-tight sm:text-[32px] lg:text-[2.2vw]" style={DISPLAY}>
                      {count(row[column.key])}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="col-span-2 mt-4 flex items-center gap-3 [--swap:2.2vw] lg:col-span-1 lg:mt-0 lg:gap-[1vw] lg:[--swap:1.32vw]">
                <svg
                  viewBox={`0 0 ${row.swaps} 1.6`}
                  preserveAspectRatio="none"
                  className="h-[20px] lg:h-[24px]"
                  style={{ width: `calc(var(--swap) * ${row.swaps})` }}
                  aria-hidden="true"
                >
                  <path d={`M0 0h${row.swaps}v1.6H0z`} fill="#FFD95C" />
                  <path d={tapeMarks(1, row.swaps - 1, 0.4)} stroke="#141722" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
                </svg>
                <span className="whitespace-nowrap">
                  <span className="block text-[24px] leading-tight sm:text-[32px] lg:text-[2.2vw]" style={DISPLAY}>
                    {row.swaps}
                  </span>
                  <span className="block text-[14px] leading-snug sm:text-[16px] lg:text-[clamp(13px,1vw,24px)]">
                    {vi ? 'đổi size' : 'swaps'}
                    <span className="sr-only">{vi ? ' trên 100 đơn' : ' per 100 orders'}</span>
                  </span>
                </span>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
