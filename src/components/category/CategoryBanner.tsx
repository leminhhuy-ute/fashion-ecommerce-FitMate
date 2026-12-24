import type { CSSProperties } from 'react';
import { type BannerSet, Cast, painted, SETS } from './photoSets';

/** Lines up with the page's text on screens wider than the page. */
const WIDE_GUTTER = 'lg:left-[max(32px,calc(50vw-688px))]';
const HEIGHT = 'h-[190px] sm:h-[min(27vw,392px)]';
const TITLE = 'absolute top-[9%] uppercase leading-[1.18] text-[length:var(--phone)] sm:text-[length:var(--wide)]';

interface Page {
  gender: string;
  category: string;
  subCategory: string;
  onSale: boolean;
  campus: boolean;
}

function setFor({ gender, category, subCategory, onSale, campus }: Page): BannerSet | undefined {
  if (category === 'footwear') return SETS.shoes;
  if (category === 'accessory') return SETS.accessories;
  if (gender === 'nam') return { top: SETS.menTops, outerwear: SETS.menJackets, bottom: SETS.menTrousers }[category] ?? SETS.men;
  if (gender === 'nu') {
    if (/jeans/i.test(subCategory)) return SETS.womenJeans;
    return { top: SETS.womenTops, outerwear: SETS.womenJackets, bottom: SETS.womenTrousers }[category] ?? SETS.women;
  }
  if (onSale) return SETS.sale;
  if (campus) return SETS.campus;
}

/** Keeps the two halves of a word such as "sơ mi" on one line. */
const joined = (title: string) => title.replace(/(^| )(sơ|đeo|lưỡi|phụ|sản|giảm|có|đi|hẹn|with|on) /gi, '$1$2\u00a0');

/** Width of a line in the banner's typeface, in ems. */
const ems = (line: string) =>
  [...line].reduce((sum, letter) => sum + (/\s/.test(letter) ? 0.3 : /[iíìỉĩị]/i.test(letter) ? 0.68 : /[mw]/i.test(letter) ? 1.1 : 0.95), 0);

/** Ems in the longest line of a title that breaks as evenly as it can into this many lines. */
function longestLine(words: string[], lines: number): number {
  if (lines === 1 || words.length < 2) return ems(words.join(' '));
  return Math.min(...words.map((_, i) => Math.max(ems(words.slice(0, i + 1).join(' ')), longestLine(words.slice(i + 1), lines - 1))));
}

/** Type sizes are percents of the banner's width until the banner stops growing. */
const upTo = (width: number, size: number) => `min(${size.toFixed(2)}cqw, ${((size * width) / 100).toFixed(1)}px)`;

/** The largest type that keeps a title beside the people and above the floor. The lists limit one line, two lines and so on. */
function titleStyle(title: string, { room: [phone, wide], topRoom }: BannerSet) {
  const words = title.split(' ');
  const largest = (room: number, limits: number[]) =>
    limits
      .map((limit, i) => {
        const width = i === 0 ? topRoom ?? room : room;
        return { width, size: Math.min(limit, width / longestLine(words, i + 1)) };
      })
      .reduce((best, next) => (next.size > best.size ? next : best));
  const onPhone = largest(phone, [13.4, 11.2, 9.2, 7.6]);
  const onWide = largest(wide, [title.length <= 5 ? 12.4 : 10.8, 8, 5.4]);
  return {
    '--phone': upTo(390, onPhone.size),
    '--phone-room': `${onPhone.width + 2}%`,
    '--wide': upTo(1450, onWide.size),
    '--wide-room': `${onWide.width + 2}%`,
  } as CSSProperties;
}

/** Title of a catalogue page, painted on the wall of a photo set, with people from the shop's own photos in front of it. */
export function CategoryBanner({ title, description, ...page }: Page & { title: string; description?: string }) {
  const set = setFor(page);
  const words = title.split(' ');
  const note = 'absolute bottom-[4%] left-4 text-[13px] font-semibold text-white sm:left-6 sm:text-[15px] lg:text-[17px]';

  // For everyone: her set and his set, side by side, with half of the title on each wall
  if (!set && (words.length === 2 || words.length === 4) && Math.max(...words.map(ems)) < 5.6) {
    const half = words.length / 2;
    const walls = [SETS.halfWomen, SETS.halfMen].map((side, i) => ({ side, lines: words.slice(i * half, (i + 1) * half) }));
    const largest = (screen: 0 | 1, limit: number) =>
      Math.min(limit, ...walls.map(({ side, lines }) => side.room[screen] / Math.max(...lines.map(ems))));
    const size = { '--phone': upTo(195, largest(0, 16.5)), '--wide': upTo(725, largest(1, 14.8)) } as CSSProperties;
    return (
      <div className="grid grid-cols-2 overflow-hidden">
        <h1 className="sr-only">{title}</h1>
        {walls.map(({ side, lines }, i) => (
          <div key={side.paint} aria-hidden={i === 1} className={`@container relative isolate overflow-hidden ${HEIGHT}`} style={{ background: side.wall }}>
            <p aria-hidden="true" className={`${TITLE} left-4 sm:left-6 ${i ? 'lg:left-8' : WIDE_GUTTER}`} style={{ ...painted(side), ...size }}>
              {lines.map((word) => (
                <span key={word} className="block">{word}</span>
              ))}
            </p>
            <Cast people={side.people} />
            {i === 0 && description && <p className={`${note} ${WIDE_GUTTER}`}>{description}</p>}
          </div>
        ))}
      </div>
    );
  }

  const scene = set ?? SETS.sale;
  const heading = joined(title);
  return (
    <div className={`@container relative isolate overflow-hidden ${HEIGHT}`} style={{ background: scene.wall }}>
      <div className="relative mx-auto h-full max-w-[1440px]">
        <h1
          className={`${TITLE} left-4 max-w-[var(--phone-room)] text-balance sm:left-6 sm:max-w-[var(--wide-room)] lg:left-8`}
          style={{ ...painted(scene), ...titleStyle(heading, scene) }}
        >
          {heading}
        </h1>
        <Cast people={scene.people} />
        {description && <p className={`${note} max-w-[60%] truncate lg:left-8`}>{description}</p>}
      </div>
    </div>
  );
}
