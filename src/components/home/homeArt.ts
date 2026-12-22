import type { CSSProperties } from 'react';
import type { Product } from '../../types';

/** Heavy Vietnamese signage face of the colour blocks: collections and size exchange. */
export const DISPLAY = { fontFamily: "'Phudu', 'Plus Jakarta Sans', sans-serif", fontWeight: 900 } as const;

/** Wide face and handwriting of the two photo-booth blocks: men / women and FitMate Studio. */
export const BOOTH = { fontFamily: "'Dela Gothic One', 'Plus Jakarta Sans', sans-serif", fontWeight: 400 } as const;
export const HAND = { fontFamily: "'Playpen Sans', 'Be Vietnam Pro', sans-serif", fontWeight: 500 } as const;

/** The colour blocks run from edge to edge on five equal columns. Their text starts on this gutter. */
export const GUTTER = 'px-5 xl:px-8';

/** Button shape of the homepage blocks. It grows with the page width. */
export const PILL =
  'inline-flex min-h-[56px] cursor-pointer items-center gap-2 rounded-full px-7 text-[17px] font-bold transition-colors lg:min-h-[clamp(56px,3cqw,76px)] lg:px-[clamp(28px,1.5cqw,40px)] lg:text-[clamp(17px,0.9cqw,23px)]';

/** Flat tile colours. Ink text (#141722) is readable on all of them. */
export const TILE_TONES = ['#C5D5FF', '#FFD95C', '#FFC4D3', '#A9E5CF', '#FF6F4E'];

/** One frame of a photo strip: a catalogue photo and the part of it to keep, as an object-position. */
export interface Shot {
  photo: string;
  at: string;
  zoom?: number;
}

export const framing = ({ at, zoom }: Shot): CSSProperties => ({
  objectPosition: at,
  transformOrigin: at,
  transform: zoom ? `scale(${zoom})` : undefined,
});

/** The shop's own photo with its backdrop removed, so it can sit directly on a colour. */
export const cutout = (name: string) => `/images/pop/${name}.webp`;

/** Cutout of a product's main catalogue photo. A photo uploaded later has none, so the tile shows that photo as it is. */
export const productCutout = (product: Product) => {
  const id = product.image.match(/\/images\/catalog\/(prod-\d+)-\d+\.\w+/)?.[1];
  return id === product.id ? cutout(id) : null;
};

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const contrast = (a: string, b: string) => {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot((r1 - r2) * 0.55, (g1 - g2) * 0.75, (b1 - b2) * 0.35);
};

/** One tone per product, no tone twice, in the order that keeps each product clearest against its tile. */
export function tonesFor(products: Product[]): string[] {
  let best: string[] = [];
  let bestScore = -1;
  const place = (picked: string[], worst: number) => {
    if (worst <= bestScore) return;
    if (picked.length === Math.min(products.length, TILE_TONES.length)) {
      best = picked;
      bestScore = worst;
      return;
    }
    const color = products[picked.length].colorHex;
    for (const tone of TILE_TONES) {
      if (!picked.includes(tone)) place([...picked, tone], Math.min(worst, /^#[0-9a-f]{6}$/i.test(color) ? contrast(color, tone) : 999));
    }
  };
  place([], 1000);
  return best;
}
