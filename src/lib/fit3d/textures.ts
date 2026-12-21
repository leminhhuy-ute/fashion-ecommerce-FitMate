import * as THREE from 'three';

export type FabricKind = 'cotton' | 'denim' | 'knit' | 'twill' | 'nylon' | 'leather' | 'canvas';

const cache = new Map<string, THREE.CanvasTexture>();
const SIZE = 256;

function noise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function weaveValue(kind: FabricKind, x: number, y: number, rnd: () => number) {
  switch (kind) {
    case 'denim': {
      // 3/1 twill: diagonal ridges with the white weft peeking through.
      const ridge = (x + y * 2) % 8 < 5 ? 1 : 0;
      return 168 + ridge * 52 + (rnd() - 0.5) * 46;
    }
    case 'twill': {
      const ridge = (x + y) % 6 < 3 ? 1 : 0;
      return 214 + ridge * 22 + (rnd() - 0.5) * 16;
    }
    case 'knit': {
      // Jersey/fleece knit: rows of small "v" loops.
      const col = x % 8;
      const row = y % 8;
      const v = Math.abs(col - 3.5) - row * 0.45;
      return 212 + (v > 0 ? 26 : -6) + (rnd() - 0.5) * 18;
    }
    case 'nylon': {
      const grid = x % 32 === 0 || y % 32 === 0 ? -16 : 0;
      return 236 + grid + (rnd() - 0.5) * 8;
    }
    case 'leather':
      return 222 + (rnd() - 0.5) * 30;
    case 'canvas': {
      const cell = ((x >> 1) + (y >> 1)) % 2 === 0 ? 14 : -10;
      return 222 + cell + (rnd() - 0.5) * 18;
    }
    default: {
      // Plain weave cotton.
      const cell = ((x >> 1) % 2) ^ ((y >> 1) % 2) ? 12 : -8;
      return 226 + cell + (rnd() - 0.5) * 14;
    }
  }
}

/** Greyscale weave texture, used both as colour detail (multiplied by the fabric colour) and as a bump map. */
export function weaveTexture(kind: FabricKind) {
  const key = `weave:${kind}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(SIZE, SIZE);
  const rnd = noise(kind.length * 7919);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const v = Math.max(0, Math.min(255, weaveValue(kind, x, y, rnd)));
      const i = (y * SIZE + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // One tile covers ~3 cm of fabric (UVs are in metres).
  const perMetre = kind === 'denim' ? 22 : kind === 'knit' ? 30 : 34;
  tex.repeat.set(perMetre, perMetre);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

/** Colour stripes or plaid for "Sọc / Caro" products. */
export function patternTexture(kind: 'stripe' | 'plaid', baseHex: string, accentHex: string) {
  const key = `pattern:${kind}:${baseHex}:${accentHex}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accentHex;
  if (kind === 'stripe') {
    ctx.fillRect(0, 0, 128, 34);
    ctx.fillRect(0, 64, 128, 34);
  } else {
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, 0, 128, 40);
    ctx.fillRect(0, 0, 40, 128);
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 84, 128, 6);
    ctx.fillRect(84, 0, 6, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const perMetre = kind === 'stripe' ? 18 : 9;
  tex.repeat.set(perMetre, perMetre);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, tex);
  return tex;
}

export function fabricKindFor(material: string, name: string, subCategory: string): FabricKind {
  const text = `${material} ${name} ${subCategory}`.toLowerCase();
  if (/jean|denim|bò/.test(text)) return 'denim';
  if (/nỉ|hoodie|sweater|len|knit|cardigan|fleece|dệt kim|thun gân/.test(text)) return 'knit';
  if (/kaki|khaki|chino|âu|tây/.test(text)) return 'twill';
  if (/dù|nylon|gió|bomber|polyester|chống nước|windbreaker/.test(text)) return 'nylon';
  if (/da |leather|pu /.test(text)) return 'leather';
  if (/canvas|balo|túi/.test(text)) return 'canvas';
  return 'cotton';
}

export function fabricMaterial(opts: {
  kind: FabricKind;
  hex: string;
  pattern?: 'stripe' | 'plaid' | null;
  accentHex?: string;
  heat?: boolean;
}) {
  const weave = weaveTexture(opts.kind);
  const roughness = opts.kind === 'nylon' ? 0.5 : opts.kind === 'leather' ? 0.55 : opts.kind === 'denim' ? 0.92 : 0.86;
  if (opts.heat) {
    return new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.75,
      side: THREE.DoubleSide,
      bumpMap: weave,
      bumpScale: 0.6,
    });
  }
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.hex),
    map: opts.pattern ? patternTexture(opts.pattern, opts.hex, opts.accentHex || '#FFFFFF') : weave,
    bumpMap: weave,
    bumpScale: opts.kind === 'denim' ? 1.4 : 0.9,
    roughness,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  if (opts.pattern) mat.color.set('#FFFFFF');
  return mat;
}

/** Slightly lighter / darker shade for trims, rib bands and stitches. */
export function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amount)));
  return `#${c.getHexString()}`;
}

export function stitchColor(hex: string, kind: FabricKind) {
  if (kind === 'denim') return '#D39B3A';
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return shade(hex, hsl.l > 0.55 ? -0.22 : 0.22);
}
