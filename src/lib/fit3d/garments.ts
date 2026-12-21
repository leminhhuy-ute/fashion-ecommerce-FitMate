import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  applyHeat,
  lengthStitch,
  loft,
  pointOnFrame,
  ring,
  rowStitch,
  type LoftResult,
  type Ring,
} from './geometry';
import { girthToRadii, TorsoEnvelope, type BodyFrame } from './body';
import { fabricKindFor, fabricMaterial, shade, stitchColor, type FabricKind } from './textures';

export interface Fit3DSizeRow {
  size: string;
  chest?: number;
  waist?: number;
  hip?: number;
  length?: number;
  shoulder?: number;
  footCm?: number;
  minHeight?: number;
  maxHeight?: number;
  minWeight?: number;
  maxWeight?: number;
}

/** The subset of a storefront product the 3D engine needs. */
export interface Fit3DProduct {
  id: string;
  name: string;
  category: 'top' | 'outerwear' | 'bottom' | 'footwear' | 'accessory';
  subCategory: string;
  material?: string;
  pattern?: string;
  fit?: string;
  gender?: string;
  colorHex: string;
  tryOn2D?: { accentHex?: string; striped?: boolean };
  sizeChart?: Fit3DSizeRow[];
}

export interface WearPiece {
  product: Fit3DProduct;
  colorHex: string;
  size?: string;
}

export type GarmentKind =
  | 'tee'
  | 'polo'
  | 'shirt'
  | 'blouse'
  | 'jacket'
  | 'hoodie'
  | 'cardigan'
  | 'sweater'
  | 'pants'
  | 'jeans'
  | 'shorts'
  | 'sneaker'
  | 'cap'
  | 'backpack'
  | 'crossbody';

const norm = (s: string) => s.toLowerCase().normalize('NFC');

export function garmentKind(p: Fit3DProduct): GarmentKind {
  const sub = norm(p.subCategory || '');
  const name = norm(p.name || '');
  if (p.category === 'footwear') return 'sneaker';
  if (p.category === 'accessory') {
    if (sub.includes('mũ') || name.includes('mũ') || name.includes('nón')) return 'cap';
    if (sub.includes('balo') || name.includes('balo')) return 'backpack';
    return 'crossbody';
  }
  if (p.category === 'bottom') {
    if (sub.includes('short') || name.includes('short') || name.includes('đùi')) return 'shorts';
    if (sub.includes('jean') || name.includes('jean')) return 'jeans';
    return 'pants';
  }
  if (p.category === 'outerwear') {
    if (sub.includes('hoodie') || name.includes('hoodie')) return 'hoodie';
    if (sub.includes('cardigan') || name.includes('cardigan')) return 'cardigan';
    if (sub.includes('sweater') || name.includes('sweater') || name.includes('len')) return 'sweater';
    return 'jacket';
  }
  if (sub.includes('polo') || name.includes('polo')) return 'polo';
  if (sub.includes('sơ mi') || name.includes('sơ mi')) return 'shirt';
  if (sub.includes('kiểu') || name.includes('blouse') || name.includes('croptop')) return 'blouse';
  return 'tee';
}

export function hasLongSleeves(p: Fit3DProduct, kind = garmentKind(p)) {
  const name = norm(p.name);
  if (/tay ngắn|ngắn tay|cộc tay|tay cộc|sát nách|ba lỗ/.test(name)) return false;
  if (/tay dài|dài tay/.test(name)) return true;
  return kind === 'shirt' || kind === 'jacket' || kind === 'hoodie' || kind === 'cardigan' || kind === 'sweater';
}

export function patternFor(p: Fit3DProduct): 'stripe' | 'plaid' | null {
  const pat = norm(p.pattern || '');
  const name = norm(p.name);
  if (/caro|kẻ ô|plaid/.test(pat + name)) return 'plaid';
  if (/sọc|kẻ sọc|stripe/.test(pat + name) || p.tryOn2D?.striped) return 'stripe';
  return null;
}

/** Size chart row for a size, or the middle row when no size is chosen yet. */
export function chartRow(p: Fit3DProduct, size?: string): Fit3DSizeRow | undefined {
  const chart = p.sizeChart || [];
  if (!chart.length) return undefined;
  return chart.find((r) => r.size === size) || chart[Math.floor((chart.length - 1) / 2)];
}

export interface BuildState {
  frame: BodyFrame;
  torso: TorsoEnvelope;
  /** Extra radius already worn over each arm / leg, sampled at 21 points along the limb. */
  armEnv: [Float32Array, Float32Array];
  legEnv: [Float32Array, Float32Array];
  heat: boolean;
  showArms: boolean;
}

export function createBuildState(frame: BodyFrame, heat = false, showArms = true): BuildState {
  return {
    frame,
    torso: frame.torso,
    armEnv: [new Float32Array(21), new Float32Array(21)],
    legEnv: [new Float32Array(21), new Float32Array(21)],
    heat,
    showArms,
  };
}

const envAt = (env: Float32Array, t: number) => {
  const f = Math.max(0, Math.min(1, t)) * 20;
  const i = Math.floor(f);
  const k = f - i;
  return env[i] + ((env[Math.min(20, i + 1)] ?? env[i]) - env[i]) * k;
};
const envSet = (env: Float32Array, t0: number, t1: number, value: (t: number) => number) => {
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    if (t >= t0 - 0.03 && t <= t1 + 0.03) env[i] = Math.max(env[i], value(t));
  }
};

interface Fabric {
  kind: FabricKind;
  hex: string;
  pattern: 'stripe' | 'plaid' | null;
  accent: string;
  stitch: string;
}

function fabricFor(piece: WearPiece): Fabric {
  const p = piece.product;
  const kind = fabricKindFor(p.material || '', p.name, p.subCategory);
  const pattern = patternFor(p);
  return {
    kind,
    hex: piece.colorHex || p.colorHex || '#9AA0AE',
    pattern,
    accent: p.tryOn2D?.accentHex || shade(piece.colorHex || p.colorHex, 0.35),
    stitch: stitchColor(piece.colorHex || p.colorHex, kind),
  };
}

function meshFrom(res: LoftResult, material: THREE.Material, st: BuildState, heat = false) {
  if (heat) applyHeat(res);
  const mesh = new THREE.Mesh(res.geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const metal = () => new THREE.MeshStandardMaterial({ color: '#B8BCC6', metalness: 0.85, roughness: 0.3 });
const plain = (hex: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color: hex, roughness, side: THREE.DoubleSide });

// ---------------------------------------------------------------------------------------------
// Tops & outerwear
// ---------------------------------------------------------------------------------------------

interface TorsoShellOpts {
  hemY: number;
  topY: number;
  chestG: number;
  waistG: number;
  hemG: number;
  shoulderHalf: number;
  gap: number;
}

function torsoShell(st: BuildState, o: TorsoShellOpts): Ring[] {
  const { frame } = st;
  const { y, H } = frame;
  const keys = [
    y.crotch - 0.06 * H,
    y.crotch - 0.02 * H,
    y.crotch + 0.018 * H,
    y.hip,
    (y.hip + y.waist) / 2,
    y.waist,
    (y.waist + y.chest) / 2,
    y.chest,
    y.armpit,
    y.shoulder - 0.012 * H,
    y.shoulder + 0.008 * H,
  ];
  const ys = [o.hemY, ...keys.filter((v) => v > o.hemY + 0.01 && v < o.topY - 0.005), o.topY];
  const hipRow = st.torso.at(y.hip);
  const bodyShoulder = frame.shoulderHalf;
  const shoulderEase = Math.max(0, o.shoulderHalf - bodyShoulder);
  const chestBody = st.torso.at(y.chest);
  const chestTarget = girthToRadii(o.chestG, chestBody.a / chestBody.b);
  const looseA = Math.max(0, chestTarget.a - chestBody.a);
  const looseB = Math.max(0, chestTarget.b - chestBody.b);

  return ys.map((yy) => {
    let e = st.torso.at(yy);
    if (yy < y.crotch + 0.02 * H) {
      // Below the crotch the garment hangs around both thighs, not the closing torso cap.
      e = { ...e, a: Math.max(e.a, hipRow.a * 0.97), b: Math.max(e.b, hipRow.b * 0.92), z: hipRow.z };
    }
    let girth: number;
    if (yy >= y.chest) girth = o.chestG;
    else if (yy >= y.waist) girth = o.waistG + ((o.chestG - o.waistG) * (yy - y.waist)) / (y.chest - y.waist);
    else girth = o.waistG + ((o.hemG - o.waistG) * (y.waist - yy)) / Math.max(0.01, y.waist - o.hemY);
    const k = Math.max(1.15, Math.min(1.6, e.a / e.b));
    let target = girthToRadii(girth, k);
    if (yy >= y.armpit) {
      const top = yy >= o.topY - 0.005;
      const neckish = yy > y.shoulder;
      target = {
        a: e.a + (top ? 0.004 : neckish ? looseA * 0.35 + shoulderEase * 0.5 : looseA * 0.7 + shoulderEase),
        b: e.b + (top ? 0.004 : neckish ? looseB * 0.35 : looseB * 0.8),
      };
    }
    const a = Math.max(e.a + o.gap, target.a);
    const b = Math.max(e.b + o.gap, target.b);
    let ease = ((target.a - e.a) + (target.b - e.b)) / 2;
    // Upper rows hug the shoulders by construction; colour them by the chest ease instead.
    if (yy >= y.armpit) ease = Math.min(ease, (looseA + looseB) / 2 + Math.min(0, o.shoulderHalf - bodyShoulder));
    return ring(0, yy, e.z, a, b, ease);
  });
}

interface SleeveOpts {
  t0: number;
  t1: number;
  rootR: number;
  endR: number;
  gap: number;
}

function sleeve(st: BuildState, side: 0 | 1, o: SleeveOpts): Ring[] {
  const arm = st.frame.arms[side];
  const env = st.armEnv[side];
  const steps = Math.max(3, Math.round((o.t1 - o.t0) * 12));
  const sx = side === 0 ? 1 : -1;
  const rings: Ring[] = [];
  const root = arm.at(o.t0);
  rings.push(ring(root.c.x - sx * 0.03, root.c.y + 0.004, root.c.z, o.rootR * 0.85, o.rootR * 0.95, 0.02));
  for (let i = 0; i <= steps; i++) {
    const t = o.t0 + ((o.t1 - o.t0) * i) / steps;
    const p = arm.at(t);
    const k = (t - o.t0) / Math.max(1e-3, o.t1 - o.t0);
    const target = o.rootR + (o.endR - o.rootR) * k;
    const under = envAt(env, t);
    const a = Math.max(p.a + under + o.gap, target);
    const b = Math.max(p.b + under + o.gap, target * 0.96);
    const ease = target - p.a - under;
    rings.push(ring(p.c.x, p.c.y, p.c.z, a, b, ease > 0 ? Math.max(ease, 0.018) : ease));
  }
  envSet(env, o.t0, o.t1, (t) => {
    const p = arm.at(t);
    const k = (t - o.t0) / Math.max(1e-3, o.t1 - o.t0);
    return Math.max(envAt(env, t) + o.gap, o.rootR + (o.endR - o.rootR) * k - p.a);
  });
  return rings;
}

function topGarment(st: BuildState, piece: WearPiece, kind: GarmentKind, layer: number) {
  const { frame } = st;
  const { y, H, metrics } = frame;
  const p = piece.product;
  const fab = fabricFor(piece);
  const row = chartRow(p, piece.size);
  const g = new THREE.Group();
  g.name = `garment:${p.id}`;
  const outer = p.category === 'outerwear';
  const relaxed = /relaxed|oversize|boxy/i.test(p.fit || '');
  const defaultEase = outer ? 16 : relaxed ? 18 : kind === 'blouse' ? 7 : 10;
  const chestCm = row?.chest || metrics.chestCm + defaultEase;
  const lengthCm = row?.length || metrics.heightCm * (outer ? 0.4 : 0.41);
  const shoulderCm = row?.shoulder || metrics.shoulderCm + (relaxed ? 5 : 1.5);
  const chestG = chestCm / 100;
  const fitted = kind === 'blouse' || metrics.gender === 'nu';
  const waistG = chestG * (fitted ? 0.9 : kind === 'jacket' ? 0.97 : 0.95);
  const hemG = kind === 'jacket' || kind === 'hoodie' || kind === 'sweater' ? chestG * 0.9 : kind === 'blouse' ? chestG * 1.02 : chestG * 0.98;
  const hps = y.neckBase;
  const hemY = Math.max(y.crotch - 0.08 * H, hps - lengthCm / 100);
  const gap = 0.004 + layer * 0.005;
  const topY = kind === 'hoodie' || kind === 'jacket' ? y.neckBase + 0.012 * H : y.neckBase;

  const mat = fabricMaterial({ kind: fab.kind, hex: fab.hex, pattern: fab.pattern, accentHex: fab.accent, heat: st.heat });
  const partMat = st.heat ? fabricMaterial({ kind: fab.kind, hex: '#C9CDD6' }) : mat;
  const trimMat = fabricMaterial({
    kind: kind === 'tee' || kind === 'polo' || outer ? 'knit' : fab.kind,
    hex: fab.pattern ? fab.hex : shade(fab.hex, -0.04),
    heat: false,
  });

  const shellRings = torsoShell(st, { hemY, topY, chestG, waistG, hemG, shoulderHalf: shoulderCm / 200, gap });
  const shell = loft(shellRings, { perSpan: 6, ripple: { amp: relaxed || outer ? 0.004 : 0.0028, around: 9, from: 0.62, to: 0 } });
  g.add(meshFrom(shell, mat, st, st.heat));
  st.torso = st.torso.merge(shellRings);

  // Hem + side seam stitches.
  const f0 = shell.frames[0];
  g.add(rowStitch(f0, fab.stitch, 0.0015));
  g.add(rowStitch(shell.frames[2] || f0, fab.stitch, 0.0015));
  g.add(lengthStitch(shell.frames, 0, fab.stitch, 0.0012, 0, 0.85));
  g.add(lengthStitch(shell.frames, Math.PI, fab.stitch, 0.0012, 0, 0.85));

  // Rib hem band for jackets / hoodies / sweaters.
  if (kind === 'jacket' || kind === 'hoodie' || kind === 'sweater') {
    const r0 = shellRings[0];
    const bandH = 0.045;
    const e1 = st.torso.at(hemY + bandH);
    const band = loft(
      [ring(0, hemY - 0.002, r0.c.z, r0.a + 0.002, r0.b + 0.002), ring(0, hemY + bandH, e1.z, e1.a + 0.002, e1.b + 0.002)],
      { perSpan: 2 }
    );
    g.add(meshFrom(band, trimMat, st));
  }

  // Sleeves.
  const long = hasLongSleeves(p, kind);
  const dropT = Math.max(0, (shoulderCm - metrics.shoulderCm) / 100) * 1.4;
  const armLenT = long ? 1.0 : kind === 'polo' ? 0.36 : kind === 'blouse' ? 0.28 : 0.33;
  const armholeR = Math.max(0.05 * (H / 1.72), (y.shoulder - y.armpit) * 0.62) + Math.max(0, chestCm - metrics.chestCm) / 100 / 14 + layer * 0.004;
  for (const side of [0, 1] as const) {
    const t1 = Math.min(1, armLenT + (long ? 0 : dropT * 0.5));
    const endR = long ? (kind === 'shirt' ? 0.04 : 0.036) * (H / 1.72) + layer * 0.004 : armholeR * (kind === 'blouse' ? 0.95 : 0.8);
    const sl = sleeve(st, side, { t0: Math.min(0.12, dropT), t1, rootR: armholeR, endR, gap });
    const res = loft(sl, { perSpan: 4, radial: 32, ripple: long ? { amp: 0.0022, around: 5, along: 55, from: 0.45, to: 1 } : undefined });
    g.add(meshFrom(res, mat, st, st.heat));
    const last = res.frames[res.frames.length - 1];
    g.add(rowStitch(res.frames[Math.max(0, res.frames.length - 3)], fab.stitch, 0.0012));
    g.add(rowStitch(res.frames[1], fab.stitch, 0.0012));
    if (long && (outer || kind === 'sweater')) {
      // Rib cuff.
      const dir = last.t.clone();
      const cuff = loft(
        [
          { c: last.ring.c.clone().addScaledVector(dir, -0.05), a: last.ring.a + 0.002, b: last.ring.b + 0.002 },
          { c: last.ring.c.clone().addScaledVector(dir, 0.004), a: last.ring.a * 0.86, b: last.ring.b * 0.86 },
        ],
        { perSpan: 2, radial: 32 }
      );
      g.add(meshFrom(cuff, trimMat, st));
    } else if (long && kind === 'shirt') {
      const dir = last.t.clone();
      const cuff = loft(
        [
          { c: last.ring.c.clone().addScaledVector(dir, -0.06), a: last.ring.a * 0.92, b: last.ring.b * 0.92 },
          { c: last.ring.c.clone().addScaledVector(dir, 0.003), a: last.ring.a * 0.88, b: last.ring.b * 0.88 },
        ],
        { perSpan: 2, radial: 32 }
      );
      g.add(meshFrom(cuff, partMat, st));
      const cf = cuff.frames[cuff.frames.length - 1];
      g.add(rowStitch(cf, fab.stitch, 0.0012));
    }
  }

  // Necklines, collars, closures.
  const top = shellRings[shellRings.length - 1];
  const front = Math.PI / 2;
  const frontPoints = (from: number, to: number, offset = 0.003) =>
    shell.frames
      .filter((f) => f.ring.c.y >= from && f.ring.c.y <= to)
      .map((f) => pointOnFrame(f, front, offset));

  if (kind === 'tee' || kind === 'sweater' || kind === 'blouse') {
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j < 48; j++) {
      const th = (j / 48) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(th) * (top.a + 0.002), top.c.y + 0.002, top.c.z + Math.sin(th) * (top.b + 0.002)));
    }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, 0.006, 8, true), trimMat);
    rib.castShadow = true;
    g.add(rib);
  }

  if (kind === 'shirt' || kind === 'polo') {
    const open = kind === 'shirt' ? 0.3 : 0.22;
    const arc: [number, number] = [front + open, front + Math.PI * 2 - open];
    const ty = top.c.y;
    const collar = loft(
      [
        ring(0, ty - 0.004, top.c.z, top.a + 0.002, top.b + 0.002),
        ring(0, ty + 0.03, top.c.z - 0.002, top.a - 0.002, top.b - 0.002),
        ring(0, ty + 0.036, top.c.z - 0.002, top.a + 0.008, top.b + 0.008),
        ring(0, ty + 0.012, top.c.z, top.a + 0.03, top.b + 0.028),
      ],
      { perSpan: 4, arc, radial: 40 }
    );
    g.add(meshFrom(collar, kind === 'polo' ? trimMat : partMat, st));
    g.add(rowStitch(collar.frames[collar.frames.length - 1], fab.stitch, 0.0008, arc, 48));

    // Placket + buttons.
    const placketTo = kind === 'shirt' ? hemY + 0.04 : y.chest + 0.02;
    const pts = frontPoints(placketTo, topY);
    if (pts.length > 1) {
      const stitchOffset = 0.012;
      const left = pts.map((v) => v.clone().add(new THREE.Vector3(stitchOffset, 0, 0)));
      const right = pts.map((v) => v.clone().add(new THREE.Vector3(-stitchOffset, 0, 0)));
      g.add(rowLine(left, fab.stitch));
      g.add(rowLine(right, fab.stitch));
      const btnMat = plain(kind === 'shirt' ? shade(fab.hex, 0.08) : shade(fab.hex, -0.1), 0.35);
      const btnGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.003, 16);
      const spacing = 0.085;
      for (let yy = topY - 0.025; yy > placketTo; yy -= spacing) {
        const f = nearestFrame(shell, yy);
        const pos = pointOnFrame(f, front, 0.003);
        const b = new THREE.Mesh(btnGeo, btnMat);
        b.position.copy(pos);
        b.rotation.x = Math.PI / 2;
        g.add(b);
      }
    }
  }

  if (kind === 'jacket' || kind === 'hoodie') {
    const pts = frontPoints(hemY, topY, 0.0035);
    if (pts.length > 1) {
      const zip = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0035, 6), metal());
      g.add(zip);
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.028, 0.004), metal());
      pull.position.copy(pts[pts.length - 1]).add(new THREE.Vector3(0, -0.03, 0.006));
      g.add(pull);
      g.add(rowLine(pts.map((v) => v.clone().add(new THREE.Vector3(0.009, 0, 0.0005))), fab.stitch));
      g.add(rowLine(pts.map((v) => v.clone().add(new THREE.Vector3(-0.009, 0, 0.0005))), fab.stitch));
    }
    if (kind === 'jacket') {
      // Stand collar.
      const ty = top.c.y;
      const collar = loft(
        [ring(0, ty - 0.01, top.c.z, top.a + 0.003, top.b + 0.003), ring(0, ty + 0.035, top.c.z - 0.004, top.a + 0.0, top.b - 0.002)],
        { perSpan: 2, radial: 40 }
      );
      g.add(meshFrom(collar, trimMat, st));
    }
  }

  const hooded = kind === 'hoodie' || /có nón|có mũ|hood/.test(norm(p.name));
  if (hooded) {
    const neck = st.frame.torso.at(y.neckBase);
    // Hood folded down: a soft dome resting behind the neck, opening towards the collar.
    const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), partMat);
    hood.scale.set(neck.a + 0.075, 0.085, 0.1);
    hood.rotation.x = -Math.PI / 2 + 0.55;
    hood.position.set(0, y.neckBase - 0.012, neck.z - neck.b - 0.018 - layer * 0.004);
    hood.castShadow = true;
    g.add(hood);
  }
  if (kind === 'hoodie') {
    // Drawstrings.
    for (const sx of [-1, 1]) {
      const f = nearestFrame(shell, y.chest + 0.07);
      const start = pointOnFrame(nearestFrame(shell, topY - 0.01), front + sx * 0.3, 0.004);
      const end = pointOnFrame(f, front + sx * 0.25, 0.006);
      const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([start, end]), 8, 0.0025, 6), plain(shade(fab.hex, 0.25)));
      g.add(cord);
    }
    // Kangaroo pocket.
    const pocketRings = shellRings
      .filter((r) => r.c.y >= hemY + 0.05 && r.c.y <= (y.waist + y.chest) / 2 - 0.02)
      .map((r) => ({ ...r, c: r.c.clone(), a: r.a + 0.004, b: r.b + 0.004 }));
    if (pocketRings.length >= 2) {
      const pocket = loft(pocketRings, { arc: [front - 0.62, front + 0.62], perSpan: 3, radial: 20 });
      g.add(meshFrom(pocket, partMat, st));
      g.add(lengthStitch(pocket.frames, front - 0.6, fab.stitch, 0.001));
      g.add(lengthStitch(pocket.frames, front + 0.6, fab.stitch, 0.001));
    }
  }

  if (kind === 'cardigan') {
    const pts = frontPoints(hemY, topY);
    const btnMat = plain(shade(fab.hex, -0.2), 0.4);
    const btnGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 16);
    for (let yy = y.chest - 0.01; yy > hemY + 0.03; yy -= 0.07) {
      const b = new THREE.Mesh(btnGeo, btnMat);
      b.position.copy(pointOnFrame(nearestFrame(shell, yy), front, 0.004));
      b.rotation.x = Math.PI / 2;
      g.add(b);
    }
    if (pts.length > 1) g.add(rowLine(pts.map((v) => v.clone().add(new THREE.Vector3(0.012, 0, 0))), fab.stitch));
    // V-neck trim lines.
    const vTop = nearestFrame(shell, topY);
    const vBottom = nearestFrame(shell, y.chest - 0.01);
    for (const sx of [-1, 1]) {
      g.add(rowLine([pointOnFrame(vTop, front + sx * 0.55, 0.003), pointOnFrame(vBottom, front + sx * 0.04, 0.004)], shade(fab.hex, -0.2)));
    }
  }

  return g;
}

function nearestFrame(res: LoftResult, y: number) {
  let best = res.frames[0];
  for (const f of res.frames) if (Math.abs(f.ring.c.y - y) < Math.abs(best.ring.c.y - y)) best = f;
  return best;
}

function rowLine(points: THREE.Vector3[], color: string) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const line = new THREE.Line(geometry, new THREE.LineDashedMaterial({ color, dashSize: 0.006, gapSize: 0.004 }));
  line.computeLineDistances();
  return line;
}

// ---------------------------------------------------------------------------------------------
// Bottoms
// ---------------------------------------------------------------------------------------------

function bottomGarment(st: BuildState, piece: WearPiece, kind: GarmentKind) {
  const { frame } = st;
  const { y, H, metrics } = frame;
  const p = piece.product;
  const fab = fabricFor(piece);
  const row = chartRow(p, piece.size);
  const g = new THREE.Group();
  g.name = `garment:${p.id}`;
  const relaxed = /relaxed|wide|ống rộng|baggy/i.test(`${p.fit} ${p.name}`);
  const sub = norm(p.subCategory);
  const waistY = y.hip + (y.waist - y.hip) * (sub.includes('âu') ? 0.8 : 0.55);
  const lengthCm = row?.length || (kind === 'shorts' ? metrics.heightCm * 0.27 : metrics.heightCm * 0.58);
  const hemY = Math.max(y.ankle - 0.01, waistY - lengthCm / 100);
  const bodyWaist = st.torso.at(waistY);
  const bodyHip = st.torso.at(y.hip);
  const waistG = (row?.waist || metrics.waistCm + 3) / 100;
  const hipG = (row?.hip || metrics.hipCm + (relaxed ? 12 : 7)) / 100;
  const gap = 0.0035;

  const mat = fabricMaterial({ kind: fab.kind, hex: fab.hex, pattern: fab.pattern, accentHex: fab.accent, heat: st.heat });
  const partMat = st.heat ? fabricMaterial({ kind: fab.kind, hex: '#C9CDD6' }) : mat;
  const tw = girthToRadii(waistG, bodyWaist.a / bodyWaist.b);
  const th = girthToRadii(hipG, bodyHip.a / bodyHip.b);
  const upper: Ring[] = [
    ring(0, waistY, bodyWaist.z, Math.max(bodyWaist.a + gap, tw.a), Math.max(bodyWaist.b + gap, tw.b), tw.a - bodyWaist.a),
    ring(0, y.hip, bodyHip.z, Math.max(bodyHip.a + gap, th.a), Math.max(bodyHip.b + gap, th.b), th.a - bodyHip.a),
    ring(0, y.crotch + 0.018 * H, bodyHip.z, Math.max(bodyHip.a * 0.94 + gap, th.a * 0.96), Math.max(bodyHip.b * 0.9 + gap, th.b * 0.94), (th.a - bodyHip.a)),
    ring(0, y.crotch - 0.006 * H, bodyHip.z, th.a * 0.68, th.b * 0.62, th.a - bodyHip.a),
  ].reverse();
  const shell = loft(upper, { perSpan: 5, capStart: true });
  g.add(meshFrom(shell, mat, st, st.heat));

  // Waistband with stitching, belt loops and a button.
  const wb = upper[upper.length - 1];
  const band = loft(
    [ring(0, waistY - 0.036, wb.c.z, wb.a + 0.0025, wb.b + 0.0025), ring(0, waistY + 0.002, wb.c.z, wb.a + 0.0025, wb.b + 0.0025)],
    { perSpan: 2 }
  );
  g.add(meshFrom(band, partMat, st));
  g.add(rowStitch(band.frames[0], fab.stitch, 0.001));
  g.add(rowStitch(band.frames[band.frames.length - 1], fab.stitch, 0.001));
  if (kind !== 'shorts' || fab.kind !== 'knit') {
    const loopGeo = new THREE.BoxGeometry(0.011, 0.045, 0.004);
    for (const th2 of [Math.PI / 2 + 0.75, Math.PI / 2 - 0.75, Math.PI / 2 + 1.9, Math.PI / 2 - 1.9, -Math.PI / 2]) {
      const pos = pointOnFrame(band.frames[1], th2, 0.003);
      pos.y -= 0.016;
      const loop = new THREE.Mesh(loopGeo, partMat);
      loop.position.copy(pos);
      loop.lookAt(new THREE.Vector3(0, pos.y, wb.c.z));
      g.add(loop);
    }
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 18), kind === 'jeans' ? metal() : plain(shade(fab.hex, -0.15), 0.4));
    btn.position.copy(pointOnFrame(band.frames[1], Math.PI / 2, 0.004));
    btn.position.y -= 0.018;
    btn.rotation.x = Math.PI / 2;
    g.add(btn);
    // Fly stitch.
    const flyTop = waistY - 0.04;
    const flyBottom = y.crotch + 0.03 * H;
    const flyFrames = shell.frames.filter((f) => f.ring.c.y <= flyTop && f.ring.c.y >= flyBottom);
    if (flyFrames.length > 1) {
      g.add(rowLine(flyFrames.map((f) => pointOnFrame(f, Math.PI / 2 - 0.13, 0.0015)), fab.stitch));
    }
  }

  // Legs.
  const kneeFactor = relaxed ? 0.86 : kind === 'jeans' ? 0.72 : 0.78;
  const hemGirth = kind === 'shorts' ? hipG * 0.6 : relaxed ? hipG * 0.46 : kind === 'jeans' ? hipG * 0.38 : hipG * 0.41;
  for (const side of [0, 1] as const) {
    const leg = frame.legs[side];
    const env = st.legEnv[side];
    const t1 = leg.tAtY(hemY);
    const thighR = girthToRadii(hipG * (relaxed ? 0.66 : 0.6), 1.02).a;
    const kneeR = thighR * kneeFactor;
    const hemR = girthToRadii(hemGirth, 1.05).a;
    const tKnee = leg.tAtY(y.knee);
    const steps = Math.max(4, Math.round(t1 * 12));
    const rings: Ring[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (t1 * i) / steps;
      const bp = leg.at(t);
      let target: number;
      if (t <= tKnee) target = thighR + (kneeR - thighR) * (t / tKnee);
      else target = kneeR + (hemR - kneeR) * ((t - tKnee) / Math.max(1e-3, 1 - tKnee));
      if (kind === 'shorts') target = thighR + (hemR - thighR) * (t / Math.max(t1, 1e-3));
      const under = envAt(env, t);
      rings.push(ring(bp.c.x, bp.c.y, bp.c.z, Math.max(bp.a + under + gap, target), Math.max(bp.b + under + gap, target * 0.98), target - bp.a));
    }
    envSet(env, 0, t1, (t) => {
      const bp = leg.at(t);
      return Math.max(envAt(env, t) + gap, rings[Math.round((t / Math.max(t1, 1e-3)) * steps)]?.a - bp.a || 0);
    });
    const res = loft(rings, { perSpan: 4, radial: 36, ripple: kind === 'shorts' ? undefined : { amp: 0.0026, around: 2, along: 70, from: 0.6, to: 1 } });
    g.add(meshFrom(res, mat, st, st.heat));
    const last = res.frames[res.frames.length - 1];
    const hemStitch = res.frames[Math.max(0, res.frames.length - 4)];
    g.add(rowStitch(hemStitch, fab.stitch, 0.0012));
    g.add(rowStitch(last, fab.stitch, 0.0012));
    g.add(lengthStitch(res.frames, side === 0 ? 0 : Math.PI, fab.stitch, 0.0012, 0.05, 1));
    if (kind === 'jeans') g.add(lengthStitch(res.frames, side === 0 ? Math.PI : 0, fab.stitch, 0.0012, 0.15, 1));
  }
  return g;
}

// ---------------------------------------------------------------------------------------------
// Footwear
// ---------------------------------------------------------------------------------------------

export function buildSneaker(colorHex: string, length: number, kind: FabricKind = 'canvas') {
  const g = new THREE.Group();
  g.name = 'sneaker';
  const L = length;
  const w = L * 0.37;
  const halfWidth = (s: number) => {
    const keys: Array<[number, number]> = [
      [0, 0.6],
      [0.25, 0.72],
      [0.5, 0.86],
      [0.7, 1],
      [0.88, 0.86],
      [1, 0.45],
    ];
    let v = keys[keys.length - 1][1];
    for (let i = 1; i < keys.length; i++) {
      if (s <= keys[i][0]) {
        const k = (s - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
        v = keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * k;
        break;
      }
    }
    const round = Math.sqrt(Math.min(1, s / 0.05)) * Math.sqrt(Math.min(1, (1 - s) / 0.07));
    return (w / 2) * v * Math.max(0.05, round);
  };
  const shape = new THREE.Shape();
  const N = 40;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const x = halfWidth(s) * (s > 0.6 ? 1.04 : 1);
    if (i === 0) shape.moveTo(x, -s * L);
    else shape.lineTo(x, -s * L);
  }
  for (let i = N; i >= 0; i--) {
    const s = i / N;
    shape.lineTo(-halfWidth(s) * (s > 0.6 ? 0.94 : 1), -s * L);
  }
  const soleH = 0.026;
  const soleGeo = new THREE.ExtrudeGeometry(shape, { depth: soleH, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 3, curveSegments: 4 });
  soleGeo.rotateX(-Math.PI / 2);
  const white = new THREE.Color(colorHex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.82;
  const sole = new THREE.Mesh(soleGeo, plain(white ? '#E6DDCB' : '#F3F2EE', 0.7));
  sole.position.y = 0.003;
  sole.castShadow = true;
  sole.receiveShadow = true;
  g.add(sole);

  const heightAt = (s: number) => {
    const keys: Array<[number, number]> = [
      [0, 0.07],
      [0.18, 0.074],
      [0.42, 0.064],
      [0.66, 0.04],
      [0.86, 0.028],
      [1, 0.012],
    ];
    for (let i = 1; i < keys.length; i++) {
      if (s <= keys[i][0]) {
        const k = (s - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
        return keys[i - 1][1] + (keys[i][1] - keys[i - 1][1]) * k;
      }
    }
    return 0.012;
  };
  const rings: Ring[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const s = 0.015 + (0.97 * i) / steps;
    rings.push(ring(0, soleH, s * L, halfWidth(s) * 0.97, heightAt(s) * (L / 0.27)));
  }
  const upperMat = fabricMaterial({ kind, hex: colorHex });
  const upper = loft(rings, { arc: [0, Math.PI], ref: new THREE.Vector3(0, 1, 0), perSpan: 3, radial: 36, capStart: true, capEnd: true });
  const upperMesh = new THREE.Mesh(upper.geometry, upperMat);
  upperMesh.castShadow = true;
  g.add(upperMesh);
  const stitch = stitchColor(colorHex, kind);
  g.add(lengthStitch(upper.frames, 0.12, stitch, 0.001, 0.05, 0.95));
  g.add(lengthStitch(upper.frames, Math.PI - 0.12, stitch, 0.001, 0.05, 0.95));

  // Ankle opening and padded collar.
  const s0 = 0.2;
  const openY = soleH + heightAt(s0) * (L / 0.27);
  const opening = new THREE.Mesh(new THREE.CircleGeometry(1, 32), plain('#2A2C33', 0.9));
  opening.scale.set(halfWidth(s0) * 0.62, L * 0.13, 1);
  opening.rotation.x = -Math.PI / 2;
  opening.position.set(0, openY - 0.004, s0 * L);
  g.add(opening);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 10, 40), plain(shade(colorHex, -0.08), 0.75));
  collar.scale.set(halfWidth(s0) * 0.66, L * 0.14, halfWidth(s0) * 0.5);
  collar.rotation.x = -Math.PI / 2;
  collar.position.set(0, openY - 0.003, s0 * L);
  g.add(collar);

  // Laces.
  const laceMat = plain(white ? '#F8F8F6' : shade(colorHex, 0.35), 0.8);
  for (let i = 0; i < 5; i++) {
    const s = 0.38 + i * 0.055;
    const yTop = soleH + heightAt(s) * (L / 0.27);
    const lace = new THREE.Mesh(new THREE.BoxGeometry(halfWidth(s) * 0.9, 0.003, 0.005), laceMat);
    lace.position.set(0, yTop - 0.001, s * L);
    lace.rotation.x = Math.atan2(heightAt(s - 0.03) - heightAt(s + 0.03), 0.06) * 0.6;
    g.add(lace);
  }
  // Heel tab.
  const tab = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.05, 0.01, 2, 0.004), plain(shade(colorHex, -0.15), 0.7));
  tab.position.set(0, soleH + 0.045, 0.006);
  g.add(tab);
  return g;
}

function footwear(st: BuildState, piece: WearPiece) {
  const { frame } = st;
  const row = chartRow(piece.product, piece.size);
  const length = ((row?.footCm || frame.metrics.footCm) + 1.6) / 100;
  const g = new THREE.Group();
  g.name = `garment:${piece.product.id}`;
  const kind = fabricKindFor(piece.product.material || '', piece.product.name, piece.product.subCategory);
  frame.feet.forEach((f, idx) => {
    const shoe = buildSneaker(piece.colorHex, length, kind === 'cotton' ? 'canvas' : kind);
    shoe.position.set(f.x, 0, f.z - 0.012);
    shoe.rotation.y = idx === 0 ? -0.06 : 0.06;
    g.add(shoe);
  });
  return g;
}

// ---------------------------------------------------------------------------------------------
// Accessories
// ---------------------------------------------------------------------------------------------

export function buildCap(colorHex: string, head: BodyFrame['head']) {
  const g = new THREE.Group();
  g.name = 'cap';
  const mat = fabricMaterial({ kind: 'twill', hex: colorHex });
  const crown = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  crown.scale.set(head.rx * 1.12, head.ry * 0.68, head.rz * 1.1);
  crown.position.set(head.center.x, head.center.y + head.ry * 0.22, head.center.z - 0.004);
  crown.castShadow = true;
  g.add(crown);
  const brimShape = new THREE.Shape();
  brimShape.absellipse(0, 0, head.rx * 1.0, head.rz * 0.85, 0, Math.PI, false, 0);
  const brim = new THREE.Mesh(new THREE.ExtrudeGeometry(brimShape, { depth: 0.004, bevelEnabled: false, curveSegments: 24 }), mat);
  brim.rotation.x = Math.PI / 2 + 0.12;
  brim.position.set(head.center.x, head.center.y + head.ry * 0.24, head.center.z + head.rz * 0.92);
  brim.castShadow = true;
  g.add(brim);
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.007, 12, 8), mat);
  btn.position.set(head.center.x, head.center.y + head.ry * 0.9, head.center.z - 0.004);
  g.add(btn);
  // Panel seams.
  for (let k = 0; k < 6; k++) {
    const pts: THREE.Vector3[] = [];
    const phi = (k / 6) * Math.PI * 2;
    for (let i = 0; i <= 16; i++) {
      const th = (i / 16) * (Math.PI / 2);
      pts.push(
        new THREE.Vector3(
          crown.position.x + Math.cos(phi) * Math.sin(th) * crown.scale.x * 1.01,
          crown.position.y + Math.cos(th) * crown.scale.y * 1.01,
          crown.position.z + Math.sin(phi) * Math.sin(th) * crown.scale.z * 1.01
        )
      );
    }
    g.add(rowLine(pts, shade(colorHex, -0.2)));
  }
  return g;
}

export function buildBackpack(colorHex: string) {
  const g = new THREE.Group();
  g.name = 'backpack';
  const mat = fabricMaterial({ kind: 'canvas', hex: colorHex });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.42, 0.13, 4, 0.04), mat);
  body.castShadow = true;
  g.add(body);
  const pocket = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.16, 0.05, 3, 0.02), mat);
  pocket.position.set(0, -0.1, -0.075);
  pocket.castShadow = true;
  g.add(pocket);
  const zipMat = metal();
  const zip = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.003, 6, 40, Math.PI), zipMat);
  zip.position.set(0, 0.07, -0.066);
  g.add(zip);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.006, 8, 20, Math.PI), plain(shade(colorHex, -0.2)));
  handle.position.set(0, 0.21, 0.02);
  g.add(handle);
  return g;
}

export function buildCrossbody(colorHex: string, kind: FabricKind = 'leather') {
  const g = new THREE.Group();
  g.name = 'crossbody';
  const mat = fabricMaterial({ kind, hex: colorHex });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.15, 0.06, 4, 0.02), mat);
  body.castShadow = true;
  g.add(body);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.222, 0.08, 0.008, 2, 0.004), plain(shade(colorHex, -0.06), 0.55));
  flap.position.set(0, 0.035, 0.031);
  g.add(flap);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.006), metal());
  clasp.position.set(0, 0.0, 0.037);
  g.add(clasp);
  return g;
}

function accessory(st: BuildState, piece: WearPiece, kind: GarmentKind) {
  const { frame } = st;
  const { y } = frame;
  const g = new THREE.Group();
  g.name = `garment:${piece.product.id}`;
  if (kind === 'cap') {
    g.add(buildCap(piece.colorHex, frame.head));
    return g;
  }
  const chest = st.torso.at(y.chest);
  if (kind === 'backpack') {
    const bag = buildBackpack(piece.colorHex);
    bag.position.set(0, y.chest - 0.05, chest.z - chest.b - 0.075);
    g.add(bag);
    const strapMat = plain(shade(piece.colorHex, -0.18), 0.7);
    for (const sx of [-1, 1]) {
      const sh = st.torso.at(y.shoulder);
      const pts = [
        new THREE.Vector3(sx * 0.07, y.chest + 0.15, chest.z - chest.b - 0.02),
        new THREE.Vector3(sx * frame.shoulderHalf * 0.5, y.shoulder + 0.03, sh.z - sh.b * 0.2),
        new THREE.Vector3(sx * frame.shoulderHalf * 0.56, y.chest + 0.04, chest.z + chest.b * 0.95 + 0.012),
        new THREE.Vector3(sx * chest.a * 0.95, y.armpit - 0.1, chest.z + chest.b * 0.2),
        new THREE.Vector3(sx * 0.12, y.chest - 0.24, chest.z - chest.b - 0.02),
      ];
      const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.009, 8), strapMat);
      strap.scale.set(1, 1, 1);
      strap.castShadow = true;
      g.add(strap);
    }
    return g;
  }
  // Crossbody: bag on the left hip, strap from the right shoulder hugging the torso.
  const hip = st.torso.at(y.hip + 0.04);
  const bag = buildCrossbody(piece.colorHex, fabricKindFor(piece.product.material || '', piece.product.name, piece.product.subCategory));
  bag.position.set(-hip.a * 0.72, y.hip + 0.04, hip.z + hip.b * 0.75 + 0.03);
  bag.rotation.y = -0.45;
  g.add(bag);
  const pts: THREE.Vector3[] = [];
  const start = new THREE.Vector3(frame.shoulderHalf * 0.55, y.shoulder + 0.02, 0);
  pts.push(new THREE.Vector3(frame.shoulderHalf * 0.5, y.shoulder + 0.02, -0.06));
  const end = bag.position.clone().add(new THREE.Vector3(-0.1, 0.07, 0));
  for (let i = 0; i <= 10; i++) {
    const s = i / 10;
    const yy = start.y + (end.y - start.y) * s;
    const xx = start.x + (end.x - start.x) * s;
    const e = st.torso.at(yy);
    const th = Math.acos(Math.max(-1, Math.min(1, xx / (e.a + 0.01))));
    pts.push(new THREE.Vector3(xx, yy, e.z + Math.sin(th) * (e.b + 0.01) + 0.004));
  }
  const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.006, 8), plain(shade(piece.colorHex, -0.15), 0.6));
  g.add(strap);
  return g;
}

// ---------------------------------------------------------------------------------------------

const LAYER_ORDER: Record<Fit3DProduct['category'], number> = {
  bottom: 0,
  top: 1,
  outerwear: 2,
  footwear: 3,
  accessory: 4,
};

/** Dresses the body frame with all pieces in a sensible layering order. */
export function dress(st: BuildState, pieces: WearPiece[]) {
  const g = new THREE.Group();
  g.name = 'outfit';
  const sorted = [...pieces].sort((p, q) => LAYER_ORDER[p.product.category] - LAYER_ORDER[q.product.category]);
  let topLayer = 0;
  for (const piece of sorted) {
    const kind = garmentKind(piece.product);
    if (piece.product.category === 'top' || piece.product.category === 'outerwear') {
      g.add(topGarment(st, piece, kind, topLayer));
      topLayer += 1;
    } else if (piece.product.category === 'bottom') {
      g.add(bottomGarment(st, piece, kind));
    } else if (piece.product.category === 'footwear') {
      g.add(footwear(st, piece));
    } else {
      g.add(accessory(st, piece, kind));
    }
  }
  return g;
}
