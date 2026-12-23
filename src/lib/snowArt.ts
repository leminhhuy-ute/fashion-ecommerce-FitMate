/**
 * How the Christmas snow looks: strips of grainy snow, icicles and the crumbs that fly off when it is brushed away.
 * Drawn after FitMate-Snowfall (fitmate-snow.js), with a thinner strip added for buttons.
 */

/** Room in the picture above the edge that the snow lies on, in px */
export const ABOVE = 16;
const BELOW = 12;

export interface StripShape {
  width: number;
  /** How high the snow stands above the edge, in px */
  rise: number;
  /** How far it hangs over the edge: 1 is about 2 px */
  hang: number;
  /** Distance between two mounds, in px */
  mound: number;
  seed: number;
  /** Where the edge curves down at rounded corners: px below the straight edge, for every px of the width */
  drop: Float32Array | null;
}

export interface Strip {
  picture: HTMLCanvasElement;
  /** Size in CSS px */
  width: number;
  height: number;
}

export interface Icicle {
  x: number;
  length: number;
  width: number;
  tilt: number;
  /** Size it reaches after half a minute */
  fullLength: number;
  fullWidth: number;
  bornAt: number;
  /** Set when it was knocked off: the moment it is back at its first size */
  backAt: number;
}

/** What is left of the snow at one px of the width. */
export interface Column {
  /** Share left right after the last brush, from 0 to 1 */
  left: number;
  /** When it starts to fill again, and how long that takes, in ms */
  growsAt: number;
  wait: number;
  duration: number;
  /** Decides which columns catch the first grains */
  luck: number;
}

export interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  /** Seconds left */
  life: number;
  /** Set for a piece of an icicle */
  length?: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** Random numbers that come out the same each time, so the snow keeps its shape when it is redrawn. */
function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** Random heights every `step` px, joined by soft curves. */
function softNoise(width: number, step: number, random: () => number) {
  const points = Array.from({ length: Math.ceil(width / step) + 2 }, random);
  return (x: number) => {
    const at = Math.floor(x / step);
    return points[at] + (points[at + 1] - points[at]) * ease(x / step - at);
  };
}

/** The edge of a rounded box: how far it has dropped at every px, and null when the corners are square. */
export function cornerDrop(width: number, leftRadius: number, rightRadius: number) {
  if (leftRadius < 1 && rightRadius < 1) return null;
  const drop = new Float32Array(Math.ceil(width));
  const arc = (radius: number, inset: number) => (inset < radius ? radius - Math.sqrt(radius * radius - (radius - inset) ** 2) : 0);
  for (let x = 0; x < drop.length; x++) drop[x] = Math.max(arc(leftRadius, x + 0.5), arc(rightRadius, Math.max(0, width - x - 0.5)));
  return drop;
}

/** Snow slides off where the edge gets steep: 1 where it can lie, 0 where it cannot. */
function grip(drop: Float32Array | null, x: number, width: number) {
  const nearEnd = Math.min(1, x / 5, (width - x) / 5);
  if (!drop) return Math.max(0, nearEnd);
  const at = Math.min(drop.length - 1, Math.round(x));
  const slope = Math.abs(drop[Math.min(drop.length - 1, at + 1)] - drop[Math.max(0, at - 1)]) / 2;
  return Math.max(0, nearEnd) * ease(clamp((1.35 - slope) / 1.1));
}

/** Paints one strip of snow lying on an edge. The edge runs `ABOVE` px under the top of the picture. */
export function paintStrip({ width, rise, hang, mound, seed, drop }: StripShape, scale: number): Strip {
  const random = seeded(seed);
  const broad = softNoise(width, mound, random);
  const mid = softNoise(width, 12, random);
  const fine = softNoise(width, 3, random);
  const deepest = drop ? drop.reduce((max, value, x) => (grip(drop, x, width) > 0.02 ? Math.max(max, value) : max), 0) : 0;
  const height = Math.ceil(ABOVE + BELOW + deepest);

  const flat = document.createElement('canvas');
  flat.width = Math.max(1, Math.round(width * scale));
  flat.height = Math.round(height * scale);
  const ctx = flat.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(0, ABOVE);

  const ridge: number[] = [];
  for (let x = 0; x <= Math.floor(width); x++) ridge.push((0.15 + 0.56 * broad(x) + 0.13 * mid(x) + 0.07 * fine(x)) * grip(drop, x, width));

  const shade = ctx.createLinearGradient(0, -4 * hang, 0, 4 * hang);
  shade.addColorStop(0, '#fff');
  shade.addColorStop(0.52, '#eef8ff');
  shade.addColorStop(1, '#9cb6c8');
  ctx.shadowColor = '#101b3270';
  ctx.shadowBlur = 2 * scale;
  ctx.shadowOffsetY = scale;
  ctx.fillStyle = shade;
  ctx.beginPath();
  ridge.forEach((thick, x) => ctx.lineTo(x, thick < 0.01 ? 0 : -thick * rise - random() * 0.8));
  for (let x = ridge.length - 1; x >= 0; x--) ctx.lineTo(x, ridge[x] < 0.01 ? 0 : (ridge[x] * (1 + fine(x) * 3) + random() * 0.55) * hang);
  ctx.closePath();
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // Grains: mostly white, some in the blue of the shade
  ridge.forEach((thick, x) => {
    if (thick < 0.04) return;
    for (let grain = 0; grain < 4; grain++) {
      ctx.fillStyle = grain === 0 ? '#b1c6dcaa' : '#ffffffdd';
      ctx.beginPath();
      ctx.arc(x, random() * thick * 3 * hang - thick * rise * random(), random() * 0.65 + 0.19, 0, 7);
      ctx.fill();
    }
    // Loose grains under a thick strip. Under a thin one, on a dark button, they would look like specks of dirt.
    if (rise > 6 && random() < 0.12) {
      ctx.fillStyle = '#f5fbffbb';
      ctx.fillRect(x, (3 + random() * 4) * hang, 1, 1);
    }
  });
  return { picture: drop ? bend(flat, drop, scale) : flat, width, height };
}

/** Lets a straight strip follow rounded corners, one column of pixels at a time. */
function bend(flat: HTMLCanvasElement, drop: Float32Array, scale: number) {
  const bent = document.createElement('canvas');
  bent.width = flat.width;
  bent.height = flat.height;
  const ctx = bent.getContext('2d')!;
  for (let x = 0; x < flat.width; x++) {
    const down = drop[Math.min(drop.length - 1, Math.floor(x / scale))] * scale;
    ctx.drawImage(flat, x, 0, 1, flat.height, x, down, 1, flat.height);
  }
  return bent;
}

/** A fresh strip: every column is full, and each one will wait and grow at its own pace once it is brushed off. */
export function freshColumns(width: number): Column[] {
  const slow = softNoise(width, 17, Math.random);
  const fine = softNoise(width, 5, Math.random);
  const delay = softNoise(width, 8, Math.random);
  return Array.from({ length: Math.ceil(width) }, (_, x) => ({
    left: 1,
    growsAt: -Infinity,
    wait: 1500 + delay(x) * 2100 + Math.random() * 250,
    duration: 13500 + slow(x) * 5700 + fine(x) * 2500,
    luck: Math.random(),
  }));
}

/** Longest time from a brush until every column is full again, in ms */
export const REGROWTH = 26000;

/** Share of the snow in a column now: slow at first, then faster, then settling. */
export function fullness(column: Column, now: number) {
  const t = clamp((now - column.growsAt) / column.duration);
  if (t === 0) return column.left;
  if (t === 1) return 1;
  return column.left + (1 - column.left) * t * (0.74 + 1.52 * t - 1.26 * t * t);
}

/** Draws the strip as it is now: full columns in one go, the others at the height they have grown back to. */
export function drawStrip(ctx: CanvasRenderingContext2D, strip: Strip, columns: Column[], drop: Float32Array | null, scale: number, now: number) {
  const { picture } = strip;
  const high = picture.height;
  let done = 0;
  const copyUpTo = (end: number) => {
    if (end > done) ctx.drawImage(picture, done, 0, end - done, high, done, 0, end - done, high);
  };
  for (let x = 0; x < columns.length; x++) {
    const share = fullness(columns[x], now);
    if (share >= 1) continue;
    const from = Math.round(x * scale);
    const to = Math.min(picture.width, Math.round((x + 1) * scale));
    copyUpTo(from);
    done = to;
    if (share <= 0 || to <= from) continue;
    const edge = (ABOVE + (drop ? drop[x] : 0)) * scale;
    if (share < 0.14) {
      // The first grains stick here and there
      if (columns[x].luck < share / 0.14) {
        ctx.fillStyle = '#f6fbff';
        ctx.fillRect(from, edge - Math.max(0.65, share * 6) * scale, to - from, 1.1 * scale);
      }
    } else {
      ctx.drawImage(picture, from, 0, to - from, high, from, edge * (1 - share), to - from, high * share);
    }
  }
  copyUpTo(picture.width);
}

/** Small groups of icicles along a bar, with a longer one growing at each end. */
export function hangIcicles(width: number, now: number): Icicle[] {
  let state = 1127;
  const random = () => (state = (48271 * state) % 2147483647) / 2147483647;
  const list: Icicle[] = [];
  const groups = Math.max(2, Math.round(width / 315));
  // The long ones hang in the side margin of the page, clear of the text below
  const gap = Math.min(40, Math.max(20, width * 0.03));
  for (let group = 0; group < groups; group++) {
    const first = group === 0;
    const last = group === groups - 1;
    let x = (width * (group + 0.22 + 0.5 * random())) / groups;
    if (first) x = gap * 0.54;
    if (last) x = width - gap * 0.54;
    const size = 10 + random() * 6;
    const count = 2 + (random() < 0.35 ? 1 : 0);
    for (let i = 0; i < count && x < width - 4; i++) {
      const length = size * (i === 0 ? 1 : 0.4 + 0.28 * random());
      const thick = 2 + random() * 1.8;
      const grows = (first || last) && i === 0;
      list.push({
        x, length, width: thick, tilt: random() * 2 - 1, bornAt: now, backAt: 0,
        fullLength: grows ? Math.max(length, gap * 1.15) : length,
        fullWidth: grows ? Math.min(6, gap * 0.32) : thick,
      });
      x += (last ? -1 : 1) * (6 + random() * 5);
    }
  }
  return list;
}

/** Room for the longest icicle, with its shadow and glint, in px */
export const ICE_ROOM = 56;
const ICE_MATURES = 30000;
const ICE_RETURNS = 8000;

/** When a knocked-off icicle is back: a pause, then it grows. */
export const iceBackAt = (now: number) => now + 6000 + ICE_RETURNS + Math.random() * 2000;

export function icicleSize(icicle: Icicle, now: number) {
  const back = icicle.backAt ? ease(clamp(1 + (now - icicle.backAt) / ICE_RETURNS)) : 1;
  const grown = ease(clamp((now - (icicle.backAt || icicle.bornAt)) / ICE_MATURES));
  return {
    length: back * (icicle.length + (icicle.fullLength - icicle.length) * grown),
    width: back * (icicle.width + (icicle.fullWidth - icicle.width) * grown),
  };
}

const GLASS: [number, string][] = [[0, '#4985accc'], [0.18, '#e5faff'], [0.36, '#91dfffaa'], [0.65, '#4078abc0'], [0.88, '#b7edffdd'], [1, '#e7fcff']];

/** One icicle hanging from (x, y). `glint` from 0 to 1 is the sparkle at its tip. */
export function drawIcicle(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, length: number, tilt: number, angle: number, glint: number, scale: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.shadowColor = '#31577e70';
  ctx.shadowBlur = 2 * scale;
  ctx.shadowOffsetY = scale;
  const glass = ctx.createLinearGradient(-width, 0, width, 0);
  for (const [at, color] of GLASS) glass.addColorStop(at, color);
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-width, -1);
  ctx.lineTo(width, 0);
  ctx.lineTo(width * 0.62, length * 0.32);
  ctx.lineTo(width * 0.46, length * 0.61);
  ctx.lineTo(tilt, length);
  ctx.lineTo(-width * 0.52, length * 0.55);
  ctx.lineTo(-width * 0.8, length * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#efffffbb';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(-width * 0.57, 1);
  ctx.lineTo(tilt, length * 0.94);
  ctx.lineTo(width * 0.54, length * 0.42);
  ctx.stroke();
  if (glint > 0.1) {
    ctx.globalAlpha *= glint;
    ctx.fillStyle = '#ecffff';
    ctx.fillRect(tilt - 0.45, length - 4, 1, 8);
    ctx.fillRect(tilt - 3, length - 0.5, 6, 1);
  }
  ctx.restore();
}

/** Moves the crumbs on by `seconds` and draws them. Returns those still in the air. */
export function drawCrumbs(ctx: CanvasRenderingContext2D, crumbs: Crumb[], seconds: number, floor: number, scale: number) {
  const flying = crumbs.filter((crumb) => crumb.life > 0 && crumb.y < floor);
  for (const crumb of flying) {
    crumb.life -= seconds;
    crumb.vy += 510 * seconds;
    crumb.x += crumb.vx * seconds;
    crumb.y += crumb.vy * seconds;
    crumb.angle += crumb.spin * seconds;
    ctx.globalAlpha = clamp(crumb.life * 3);
    if (crumb.length) {
      drawIcicle(ctx, crumb.x, crumb.y, crumb.size, crumb.length, 0.35, crumb.angle, 0, scale);
      continue;
    }
    ctx.shadowColor = '#395a8dcc';
    ctx.shadowBlur = 2 * scale;
    ctx.fillStyle = crumb.size > 2.7 ? '#e4f2ff' : '#fff';
    ctx.beginPath();
    ctx.ellipse(crumb.x, crumb.y, crumb.size, crumb.size * 0.72, crumb.angle, 0, 7);
    ctx.fill();
    ctx.shadowColor = 'transparent';
  }
  ctx.globalAlpha = 1;
  return flying;
}
