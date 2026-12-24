import { Cast, painted, SETS, type PhotoSet } from './photoSets';

/** Lines up with the page's text on screens wider than the page. */
const WIDE_GUTTER = 'lg:left-[max(32px,calc(50vw-688px))]';
const HEIGHT = 'h-[190px] sm:h-[clamp(196px,27vw,392px)]';

interface Page {
  gender: string;
  category: string;
  subCategory: string;
  onSale: boolean;
  campus: boolean;
}

function setFor({ gender, category, subCategory, onSale, campus }: Page): PhotoSet | undefined {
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

/** One line while it fits next to the people, then two. */
function titleSize({ length }: string) {
  if (length <= 5) return 'text-[13.4cqw] sm:text-[clamp(60px,12.4cqw,180px)]';
  if (length < 7) return 'text-[12.6cqw] sm:text-[clamp(52px,10.8cqw,156px)]';
  if (length <= 8) return 'text-[11.2cqw] sm:text-[clamp(52px,10.8cqw,156px)]';
  if (length <= 14) return 'max-w-[68%] text-[9.2cqw] sm:max-w-[56%] sm:text-[clamp(44px,8cqw,116px)]';
  return 'max-w-[66%] text-[7.6cqw] sm:max-w-[62%] sm:text-[clamp(38px,6.6cqw,95px)]';
}

/** Title of a catalogue page, painted on the wall of a photo set, with people from the shop's own photos in front of it. */
export function CategoryBanner({ title, description, ...page }: Page & { title: string; description?: string }) {
  const set = setFor(page);
  const words = title.split(' ');
  const note = 'absolute bottom-[4%] left-4 text-[13px] font-semibold text-white sm:left-6 sm:text-[15px] lg:text-[17px]';

  // For everyone: her set and his set, side by side, with half of the title on each wall
  const longest = Math.max(...words.map((word) => word.length));
  if (!set && (words.length === 2 || words.length === 4) && longest <= 7) {
    const half = words.length / 2;
    const size =
      longest <= 4
        ? 'text-[16.5cqw] sm:text-[clamp(48px,14.8cqw,122px)]'
        : longest === 5
          ? 'text-[14cqw] sm:text-[clamp(44px,13.6cqw,106px)]'
          : 'text-[10.5cqw] sm:text-[clamp(34px,11cqw,84px)]';
    return (
      <div className="grid grid-cols-2 overflow-hidden">
        <h1 className="sr-only">{title}</h1>
        {[SETS.halfWomen, SETS.halfMen].map((side, i) => (
          <div key={side.paint} aria-hidden={i === 1} className={`@container relative isolate overflow-hidden ${HEIGHT}`} style={{ background: side.wall }}>
            <p aria-hidden="true" className={`absolute left-4 top-[11%] uppercase leading-[1.08] sm:left-6 ${size} ${i ? 'lg:left-8' : WIDE_GUTTER}`} style={painted(side)}>
              {words.slice(i * half, (i + 1) * half).map((word) => (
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
  return (
    <div className={`@container relative isolate overflow-hidden ${HEIGHT}`} style={{ background: scene.wall }}>
      <div className="relative mx-auto h-full max-w-[1440px]">
        <h1 className={`absolute left-4 top-[11%] text-balance uppercase leading-[1.06] sm:left-6 lg:left-8 ${titleSize(title)}`} style={painted(scene)}>
          {title}
        </h1>
        <Cast people={scene.people} />
        {description && <p className={`${note} max-w-[60%] truncate lg:left-8`}>{description}</p>}
      </div>
    </div>
  );
}
