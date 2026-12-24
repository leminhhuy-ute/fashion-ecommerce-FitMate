import type { CSSProperties } from 'react';
import { BOOTH, cutout } from '../home/homeArt';

/** Someone, or something, standing in the set. Heights are shares of the set's height, positions shares of its width. */
interface Standing {
  src: string;
  height: number;
  right: number;
  bottom?: number;
  /** Height and position on a phone. Without it the phone layout leaves them out. */
  phone?: [height: number, right: number];
  /** Things without a photographed shadow get a drawn one. */
  shadow?: boolean;
}

/** A photo studio wall with a floor in front of it. The floor starts at 84% of the height. */
export interface PhotoSet {
  wall: string;
  /** Colour of the words painted on the wall. */
  paint: string;
  people: Standing[];
}

export interface BannerSet extends PhotoSet {
  /** Percent of the width that a title can take before it reaches the people, on a phone and on wider screens. */
  room: [phone: number, wide: number];
  /** The same for a title of one line, in sets where only low things stand on the left. */
  topRoom?: number;
}

/** People in the shop's clothes, cut out of the shop's own catalogue photos: `54-2` is the second photo of prod-54. */
const person = (photo: string) => `/images/set/${photo}.webp`;

/** Light falls in from the left, on the wall only. The floor keeps its colour so white text stays readable on it. */
const room = (light: string, shade: string, wall: string, floor: string) =>
  `linear-gradient(90deg, ${light}, transparent 33%, transparent 58%, ${shade}) 0 0 / 100% 83.6% no-repeat, linear-gradient(180deg, ${wall}, ${floor})`;

/** The peach wall and red floor of the shop's own shoot, read off its photos so the set can be as wide as the page. */
const peach = {
  paint: '#C4262E',
  wall: room(
    'rgba(255,240,220,.28)',
    'rgba(110,60,15,.16)',
    '#ecdac4 0, #ead7bf 17%, #e6d2b8 35%, #e1cbb0 52%, #e0c6ac 70%, #e1c4aa 79%, #dfb79b 82.2%, #d89a7e 83.3%',
    '#b4503e 83.9%, #7c0f14 84.3%, #9c2226 85%, #b63836 86.4%, #bf4340 90%, #bd413f'
  ),
};
/** The same room in the colours of the other departments. */
const sky = {
  paint: '#2F45C5',
  wall: room(
    'rgba(255,255,255,.32)',
    'rgba(20,40,110,.12)',
    '#cfe0fb 0, #c6dafa 30%, #bcd2f7 60%, #b0c9f3 80%, #9db9ec 83%',
    '#1d2f94 84.2%, #2539ae 85.5%, #2c44bd 91%, #2a40b8'
  ),
};
const mint = {
  paint: '#14684F',
  wall: room(
    'rgba(255,255,255,.38)',
    'rgba(10,70,50,.12)',
    '#d3efe3 0, #c9ebdc 30%, #bfe5d4 60%, #b2dcc9 80%, #9ccdb7 83%',
    '#0b4a38 84.2%, #125d49 85.5%, #176853 91%, #15634f'
  ),
};
const sun = {
  paint: '#C4262E',
  wall: room(
    'rgba(255,255,255,.32)',
    'rgba(140,80,0,.13)',
    '#ffe489 0, #ffdf78 30%, #fdd866 60%, #f7cd55 80%, #eab43f 83%',
    '#8f1418 84.2%, #ab2227 85.5%, #bb3034 91%, #b62d31'
  ),
};

/** The people on the right of a set, in the order they overlap. Nobody shares a set with someone from another shoot. */
export const SETS = {
  women: {
    ...peach,
    room: [62, 52],
    people: [
      { src: person('54-2'), height: 100, right: -1 },
      { src: person('53-3'), height: 100, right: 16 },
      { src: person('54-3'), height: 100, right: 33, phone: [100, 1] },
    ],
  },
  womenTops: {
    ...peach,
    room: [64, 57],
    people: [
      { src: person('41-2'), height: 100, right: 0 },
      { src: person('38-3'), height: 100, right: 20, phone: [100, -7] },
    ],
  },
  womenJackets: {
    ...peach,
    room: [68, 61],
    people: [
      { src: person('54-2'), height: 100, right: -1 },
      { src: person('52-2'), height: 100, right: 20, phone: [100, -4] },
    ],
  },
  womenTrousers: {
    ...peach,
    room: [70, 66],
    people: [
      { src: person('99-3'), height: 121, right: 0, bottom: -10 },
      { src: person('99-1'), height: 121, right: 14, bottom: -10, phone: [121, -14] },
    ],
  },
  womenJeans: { ...peach, room: [70, 70], people: [{ src: person('72-1'), height: 106, right: 12, bottom: -3, phone: [106, -3] }] },
  men: {
    ...sky,
    room: [64, 56],
    people: [
      { src: person('60-3'), height: 92, right: -6 },
      { src: person('07-2'), height: 98, right: 9.5, phone: [100, -9] },
      { src: person('60-2'), height: 92, right: 25 },
    ],
  },
  menTops: { ...sky, room: [64, 62], people: [{ src: person('07-2'), height: 100, right: 12, phone: [100, -9] }] },
  menJackets: {
    ...sky,
    room: [68, 59],
    people: [
      { src: person('60-3'), height: 97, right: 0 },
      { src: person('60-2'), height: 97, right: 20, phone: [98, -8] },
    ],
  },
  menTrousers: { ...sky, room: [66, 72], people: [{ src: person('73-2'), height: 100, right: 8, phone: [100, -2] }] },
  accessories: {
    ...mint,
    room: [72, 56],
    topRoom: 72,
    people: [
      { src: cutout('prod-04'), height: 50, right: 34, bottom: 4, shadow: true },
      { src: cutout('prod-108'), height: 54, right: 20, bottom: 6, shadow: true },
      { src: person('113-2'), height: 93, right: 4, bottom: 3, phone: [94, 3], shadow: true },
    ],
  },
  shoes: {
    ...mint,
    room: [66, 51],
    topRoom: 72,
    people: [
      { src: cutout('prod-106'), height: 47, right: 1, bottom: 5, shadow: true },
      { src: cutout('prod-107'), height: 47, right: 18, bottom: 5, shadow: true },
      { src: cutout('prod-104'), height: 47, right: 35, bottom: 5, phone: [50, 3], shadow: true },
    ],
  },
  sale: { ...sun, room: [66, 68], people: [{ src: person('18-2'), height: 100, right: 9, phone: [100, -9] }] },
  campus: { ...sun, room: [70, 78], people: [{ src: person('113-2'), height: 93, right: 6, bottom: 3, phone: [94, 3], shadow: true }] },
  halfWomen: { ...peach, room: [54, 54], people: [{ src: person('53-3'), height: 100, right: 6, phone: [92, -14] }] },
  halfMen: { ...sky, room: [64, 62], people: [{ src: person('07-2'), height: 98, right: -4, phone: [86, -21] }] },
} satisfies Record<string, BannerSet>;

/** The same rooms behind the three menus. */
export const MENU_SETS = {
  nu: {
    ...peach,
    people: [
      { src: person('53-3'), height: 100, right: -1 },
      { src: person('54-3'), height: 100, right: 13, phone: [100, 0] },
    ],
  },
  nam: {
    ...sky,
    people: [
      { src: person('60-2'), height: 92, right: 14 },
      { src: person('07-2'), height: 100, right: -4, phone: [100, -4] },
    ],
  },
  phukien: {
    ...mint,
    people: [
      { src: cutout('prod-108'), height: 46, right: 21, bottom: 5, shadow: true },
      { src: person('113-2'), height: 91, right: 4, bottom: 4, phone: [92, 3], shadow: true },
    ],
  },
} satisfies Record<string, PhotoSet>;

export const painted = (set: PhotoSet): CSSProperties => ({ ...BOOTH, color: set.paint, mixBlendMode: 'multiply', wordSpacing: '.08em' });

export function Cast({ people }: { people: Standing[] }) {
  return (
    <>
      {people.map(({ src, height, right, bottom = 0, phone, shadow }) => (
        <span
          key={src}
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-[var(--b)] ${phone ? 'right-[var(--pr)] h-[var(--ph)] sm:right-[var(--r)] sm:h-[var(--h)]' : 'right-[var(--r)] hidden h-[var(--h)] sm:block'}`}
          style={{ '--h': `${height}%`, '--r': `${right}%`, '--b': `${bottom}%`, '--ph': `${phone?.[0]}%`, '--pr': `${phone?.[1]}%` } as CSSProperties}
        >
          {shadow && <span className="absolute -bottom-[2.5%] left-[4%] h-[7%] w-[92%] bg-[radial-gradient(closest-side,rgba(5,20,20,.55),transparent)]" />}
          {/* Lazy, so that phones skip the photos they do not show */}
          <img src={src} alt="" loading={phone ? undefined : 'lazy'} className="relative h-full w-auto max-w-none" />
        </span>
      ))}
    </>
  );
}
