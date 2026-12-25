import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { brandStory } from '../../../server/data/brandStory.mjs';
import { formatVnd } from '../../lib/api';
import type { Product } from '../../types';
import { cutout, DISPLAY, HAND } from '../home/homeArt';
import { reader, shortName } from './aboutText';

const INK = '#141722';
const RED = '#D9321D';

interface FigureProps {
  vi: boolean;
  products: Product[];
}

/** Drawings share one 390 by 300 stage, so they keep their size next to the text at any width. */
function Stage({ label, children }: { label: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 390 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

/** The paper note on which Huy compared the shirt with the right size. */
function SizeNote({ vi }: FigureProps) {
  const { shirt, wearer } = brandStory.firstShirt;
  const rows = [
    { name: vi ? 'vai' : 'shoulder', shirt: shirt.shoulder, wearer: wearer.shoulder, y: 158 },
    { name: vi ? 'tay' : 'sleeve', shirt: shirt.sleeve, wearer: wearer.sleeve, y: 218 },
  ];
  return (
    <Stage
      label={
        vi
          ? `Mẩu giấy ghi số đo: áo vai ${shirt.shoulder}, tay ${shirt.sleeve}; Huy vai ${wearer.shoulder}, tay ${wearer.sleeve}`
          : `A note with measurements: shirt shoulder ${shirt.shoulder}, sleeve ${shirt.sleeve}; Huy shoulder ${wearer.shoulder}, sleeve ${wearer.sleeve}`
      }
    >
      <g transform="rotate(-5 195 150)">
        <path d="M58 42h274v214H58z" fill={INK} opacity=".16" transform="translate(5 7)" />
        <path d="M58 42h274v196l-18 18H58z" fill="#fff" />
        <path d="M332 238h-18v18z" fill="#C9D3E6" />
        <g fill={INK} fontSize="27" style={HAND}>
          <text x="196" y="96" textAnchor="middle">
            {vi ? 'áo' : 'shirt'}
          </text>
          <text x="278" y="96" textAnchor="middle">
            Huy
          </text>
          {rows.map((row) => (
            <g key={row.name}>
              <text x="76" y={row.y} fontSize={vi ? 27 : 21}>
                {row.name}
              </text>
              <text x="196" y={row.y} textAnchor="middle" fontSize="34">
                {row.shirt}
              </text>
              <text x="278" y={row.y} textAnchor="middle" fontSize="34">
                {row.wearer}
              </text>
            </g>
          ))}
        </g>
        <path d="M78 112c60-3 160-3 234 1" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
        <g fill="none" stroke={RED} strokeWidth="4" strokeLinecap="round">
          <path d="M168 150c-4-22 14-30 32-28 24 2 34 14 30 28-4 16-24 22-42 19-14-2-22-10-19-24" />
          <path d="M170 212c-6-20 10-32 30-31 24 1 36 12 32 28-4 16-24 23-42 20-15-3-23-9-19-22" />
        </g>
      </g>
    </Stage>
  );
}

const SHIRT = 'M3.2 0 0 2.2l1.3 2.6 1.5-.8V10h6.4V4l1.5.8L12 2.2 8.8 0C8.2 1.2 7.2 1.7 6 1.7S3.8 1.2 3.2 0z';

/** One shirt per person asked; the coral ones had something they never wore. */
function SurveyWall({ vi }: FigureProps) {
  const { asked, unworn } = brandStory.milestones.find((m) => m.survey)!.survey!;
  const perRow = 28;
  const legend = [
    { color: '#FF6F4E', text: vi ? `${unworn} người có món chưa mặc lần nào` : `${unworn} had something never worn` },
    { color: '#5B6382', text: vi ? `${asked - unworn} người không có` : `${asked - unworn} did not` },
  ];
  return (
    <div className="absolute inset-0 flex flex-col justify-between px-[6%] pb-[5%] pt-[6%]">
      <svg viewBox="0 0 344 192" className="w-full" aria-hidden="true">
        {Array.from({ length: asked }, (_, i) => (
          <path
            key={i}
            d={SHIRT}
            transform={`translate(${(i % perRow) * 12.3} ${Math.floor(i / perRow) * 13})`}
            fill={legend[i < unworn ? 0 : 1].color}
          />
        ))}
      </svg>
      <ul className="text-[13px] font-semibold leading-relaxed text-white sm:text-[18px] lg:text-[clamp(14px,1.2vw,26px)]">
        {legend.map((entry) => (
          <li key={entry.text} className="flex items-center gap-[0.6em]">
            <svg viewBox="0 0 12 10" className="w-[1.05em] shrink-0" aria-hidden="true">
              <path d={SHIRT} fill={entry.color} />
            </svg>
            {entry.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function MarketRack({ vi }: FigureProps) {
  return (
    <img
      src="/images/about-real-rack.jpg"
      alt={vi ? 'Dãy áo treo trên giá ở chợ phiên' : 'Clothes on a rack at a market'}
      loading="lazy"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

/** A shirt with the pieces to wear with it, as every product page suggests. */
function FirstOutfit({ vi, products }: FigureProps) {
  const pieces = [
    { id: 'prod-03', size: 'h-[62%]' },
    { id: 'prod-77', size: 'h-[84%]' },
    { id: 'prod-106', size: 'h-[36%]' },
  ];
  return (
    <div className="absolute inset-0 flex items-center justify-between px-[5%]">
      {pieces.map((piece, i) => (
        <div key={piece.id} className="contents">
          {i > 0 && (
            <svg viewBox="0 0 24 24" className="w-[6.5%] shrink-0" aria-hidden="true">
              <path d="M12 2v20M2 12h20" stroke={INK} strokeWidth="5" />
            </svg>
          )}
          <Link
            to={`/product/${piece.id}`}
            className="flex h-full min-w-0 items-center justify-center"
            aria-label={products.find((p) => p.id === piece.id)?.name ?? (vi ? 'Xem sản phẩm' : 'View product')}
          >
            <img
              src={cutout(piece.id)}
              alt=""
              loading="lazy"
              className={`max-w-full object-contain transition-transform duration-300 hover:scale-105 motion-reduce:transition-none ${piece.size}`}
            />
          </Link>
        </div>
      ))}
    </div>
  );
}

const LINE_ART: Record<string, { background: string; color: string; photo: string }> = {
  Essentials: { background: '#C5D5FF', color: INK, photo: 'prod-34' },
  Smart: { background: INK, color: '#fff', photo: 'prod-05' },
  Urban: { background: '#FF6F4E', color: INK, photo: 'prod-58' },
  Atelier: { background: '#FFC4D3', color: INK, photo: 'prod-43' },
  Move: { background: '#A9E5CF', color: INK, photo: 'prod-106' },
};

/** The five lines as five drawers, with how many designs are in each today. */
function FiveDrawers({ vi, products }: FigureProps) {
  const t = reader(vi);
  return (
    <ul className="absolute inset-0 flex flex-col">
      {brandStory.lines.map((line) => {
        const art = LINE_ART[line.name];
        const designs = products.filter((p) => p.brand === line.brand).length;
        return (
          <li key={line.brand} className="min-h-0 flex-1">
            <Link
              to={`/shop?brand=${encodeURIComponent(line.brand)}`}
              className="group relative flex h-full items-center overflow-hidden px-[5%] focus-visible:-outline-offset-4"
              style={{ background: art.background, color: art.color }}
            >
              <span className="w-[38%] text-[min(5.3vw,22px)] leading-none sm:text-[34px] lg:text-[2.6vw]" style={DISPLAY}>
                {line.name}
              </span>
              <span className="w-[37%] text-[12px] font-medium leading-tight sm:text-[16px] lg:text-[clamp(13px,1vw,24px)]">
                {t(line.body)}
                {designs > 0 && <b className="block">{vi ? `${designs} mẫu` : `${designs} designs`}</b>}
              </span>
              <img
                src={cutout(art.photo)}
                alt=""
                loading="lazy"
                className="absolute right-[4%] top-[10%] w-[19%] transition-transform duration-300 group-hover:-translate-y-[6%] motion-reduce:transition-none"
              />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Carton({ x, y, w, h, size, at = x + w - 24 }: { x: number; y: number; w: number; h: number; size: string; at?: number }) {
  const mid = x + w / 2;
  return (
    <g>
      <path d={`M${x} ${y}h${w}v${h}h${-w}z`} fill="#D8A36A" />
      <path d={`M${x} ${y + h - 7}h${w}v7h${-w}z`} fill="#B98249" />
      <path d={`M${mid - 9} ${y}h18v${Math.min(h * 0.42, 34)}h-18z`} fill="#EBC594" />
      <path d={`M${x} ${y}h${w}v${h}h${-w}z`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <text x={at} y={y + h - 19} textAnchor="middle" fontSize="21" fill={INK} style={DISPLAY}>
        {size}
      </text>
    </g>
  );
}

/** Huy somewhere behind the parcels of the rented room. */
function RoomOfBoxes({ vi }: FigureProps) {
  return (
    <Stage label={vi ? 'Huy ló đầu ra giữa đống thùng carton' : 'Huy peeking out from a pile of cartons'}>
      <image href="/images/about/team-huy.svg" x="136" y="14" width="164" height="164" />
      <Carton x={-14} y={46} w={104} h={76} size="S" />
      <Carton x={300} y={66} w={104} h={72} size="XL" at={328} />
      <Carton x={-20} y={122} w={150} h={84} size="M" />
      <Carton x={130} y={140} w={144} h={66} size="L" />
      <Carton x={274} y={138} w={134} h={68} size="M" at={300} />
      <Carton x={-30} y={206} w={122} h={74} size="L" />
      <Carton x={92} y={206} w={160} h={74} size="S" />
      <Carton x={252} y={206} w={156} h={74} size="M" at={280} />
      <path d="M-10 280h410v30H-10z" fill={INK} />
    </Stage>
  );
}

const SENT_BACK = ['prod-69', 'prod-73', 'prod-74', 'prod-75', 'prod-77', 'prod-80'];
const CROSSES = ['M3 5c5 6 11 11 18 16M20 3C14 9 9 14 4 21', 'M4 3c4 7 10 12 17 18M21 5C15 9 8 14 3 20', 'M3 4c6 5 12 11 17 17M20 4C15 8 8 15 4 21'];

function SixTrousers({ vi }: FigureProps) {
  return (
    <div
      className="absolute inset-0 grid grid-cols-3 grid-rows-2 gap-[3%] px-[9%] py-[4%]"
      role="img"
      aria-label={vi ? 'Sáu chiếc quần, chiếc nào cũng bị gạch chéo đỏ' : 'Six pairs of trousers, each crossed out in red'}
    >
      {SENT_BACK.map((id, i) => (
        <div key={id} className="relative min-h-0">
          <img src={cutout(id)} alt="" loading="lazy" className="h-full w-full object-contain" />
          <svg viewBox="0 0 24 24" className="absolute inset-[14%] h-[72%] w-[72%]" aria-hidden="true">
            <path d={CROSSES[i % 3]} fill="none" stroke={RED} strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </div>
      ))}
    </div>
  );
}

const TAGS = [
  { x: 94, y: 152, w: 80, h: 112, tilt: 1.8, number: 46, k: 21, paper: '#FFFFFF' },
  { x: 175, y: 122, w: 90, h: 142, tilt: -1.6, number: 55, k: 24, paper: '#FFD95C' },
  { x: 290, y: 74, w: 110, h: 190, tilt: 1.2, number: 60, k: 26, paper: '#FF6F4E' },
];

/** Hang tags, one per voucher: the points on top, what they buy below. */
function PointsForVouchers({ vi }: FigureProps) {
  const { vouchers } = brandStory.fitClub;
  const list = vouchers.map((voucher) => (vi ? `${voucher.points} điểm đổi ${formatVnd(voucher.value)}` : `${voucher.points} points for ${formatVnd(voucher.value)}`));
  return (
    <Stage label={vi ? `Ba thẻ treo ghi giá trị điểm: ${list.join(', ')}` : `Three hang tags with what points buy: ${list.join(', ')}`}>
      {vouchers.map((voucher, i) => {
        const { x, y, w, h, tilt, number, k, paper } = TAGS[i];
        const left = x - w / 2;
        const shape = `M${left + 16} ${y}h${w - 32}l16 16v${h - 16}h${-w}v${16 - h}z`;
        return (
          <g key={voucher.points} transform={`rotate(${tilt} ${x} -10)`}>
            <path d={shape} fill={INK} opacity=".16" transform="translate(4 6)" />
            <path d={shape} fill={paper} />
            <circle cx={x} cy={y + 17} r="5" fill={INK} />
            <path d={`M${x} ${y + 17}C${x - 9} ${y - 20} ${x - 4} 20 ${x - 3} -10M${x} ${y + 17}C${x + 9} ${y - 20} ${x + 4} 20 ${x + 3} -10`} fill="none" stroke={INK} strokeWidth="2" />
            <text x={x} y={y + 47} textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
              {voucher.points} {vi ? 'điểm' : 'pts'}
            </text>
            <text x={x} y={y + h - 16} textAnchor="middle" fontSize={number} fill={INK} style={DISPLAY}>
              {voucher.value / 1000}
              <tspan fontSize={k}>K</tspan>
            </text>
          </g>
        );
      })}
    </Stage>
  );
}

const STUDIO = [
  {
    to: '/stylist',
    vi: 'Phối đồ AI',
    en: 'AI stylist',
    background: '#FFC4D3',
    photos: [
      { name: 'prod-74', className: 'left-1/2 top-[57%] w-[74%] -translate-x-1/2' },
      { name: 'prod-13', className: 'left-1/2 top-[20%] w-[84%] -translate-x-1/2' },
    ],
  },
  {
    to: '/fitting-room?mode=ai-photo',
    vi: 'Thử lên ảnh',
    en: 'Try-on',
    background: '#8FC1FF',
    photos: [{ name: 'model-60-2', className: 'bottom-0 left-1/2 w-[98%] -translate-x-1/2' }],
  },
  {
    to: '/3d-view',
    vi: 'Xem đồ 3D',
    en: '3D view',
    background: '#C5D5FF',
    photos: [
      { name: 'prod-107', className: 'left-1/2 top-[24%] w-[78%] -translate-x-1/2' },
      { name: 'prod-107', className: 'left-1/2 top-[60%] w-[78%] -translate-x-1/2 -scale-x-100' },
    ],
  },
];

function StudioDoors({ vi }: FigureProps) {
  const t = reader(vi);
  return (
    <ul className="absolute inset-0 grid grid-cols-3">
      {STUDIO.map((tool) => (
        <li key={tool.to} className="min-w-0">
          <Link
            to={tool.to}
            className="group relative flex h-full flex-col overflow-hidden px-[3%] pt-[12%] text-center focus-visible:-outline-offset-4"
            style={{ background: tool.background }}
          >
            <span className="text-[4.4vw] leading-[1.05] lg:text-[2.1vw]" style={DISPLAY}>
              {t(tool)}
            </span>
            {tool.photos.map((photo) => (
              <img
                key={photo.className}
                src={cutout(photo.name)}
                alt=""
                loading="lazy"
                className={`absolute max-w-none transition-[margin] duration-300 group-hover:-mt-[3%] motion-reduce:transition-none ${photo.className}`}
              />
            ))}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The same person, the corrected shirt. */
function ThisTimeItFits({ vi, products }: FigureProps) {
  const oxford = products.find((p) => p.id === brandStory.firstShirt.product);
  return (
    <Link
      to={`/product/${brandStory.firstShirt.product}`}
      className="group absolute inset-0 block overflow-hidden text-white focus-visible:outline-white focus-visible:-outline-offset-4"
    >
      <img
        src="/images/about/huy-ao-vua.webp"
        alt={vi ? 'Hình vẽ Huy cười trong chiếc áo Oxford vừa người' : 'Drawing of Huy smiling in an Oxford shirt that fits'}
        loading="lazy"
        width={960}
        height={1146}
        className="absolute left-[-4%] top-[7%] h-auto w-[72%] max-w-none"
      />
      {oxford && (
        <span className="absolute bottom-[7%] right-[5%] w-[31%] text-right">
          <span className="block text-[13px] font-semibold leading-snug underline-offset-4 group-hover:underline sm:text-[17px] lg:text-[clamp(14px,1.1vw,26px)]">
            {shortName(oxford)}
          </span>
          <span className="mt-1 block text-[22px] leading-none text-[#FFD95C] sm:text-[34px] lg:text-[2.4vw]" style={DISPLAY}>
            {formatVnd(oxford.price)}
          </span>
        </span>
      )}
    </Link>
  );
}

/** What stands next to each milestone, and the colour behind it. */
export const FIGURES: Record<string, { background: string; Figure: (props: FigureProps) => ReactNode }> = {
  'size-m': { background: '#8FC1FF', Figure: SizeNote },
  survey: { background: INK, Figure: SurveyWall },
  market: { background: '#C5D5FF', Figure: MarketRack },
  website: { background: '#A9E5CF', Figure: FirstOutfit },
  lines: { background: '#C5D5FF', Figure: FiveDrawers },
  warehouse: { background: '#8FC1FF', Figure: RoomOfBoxes },
  'fitting-team': { background: '#FFC4D3', Figure: SixTrousers },
  fitclub: { background: '#A9E5CF', Figure: PointsForVouchers },
  studio: { background: '#C5D5FF', Figure: StudioDoors },
  today: { background: '#2F45C5', Figure: ThisTimeItFits },
};
