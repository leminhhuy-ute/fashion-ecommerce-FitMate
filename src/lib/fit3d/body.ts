import * as THREE from 'three';
import { loft, ring, type Ring } from './geometry';

export type BodyGender = 'nam' | 'nu';

export interface BodyInput {
  heightCm: number;
  weightKg: number;
  gender: BodyGender;
}

/** Estimated body measurements (cm). Rough anthropometric formulas, good enough for a fit preview. */
export interface BodyMetrics extends BodyInput {
  bmi: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  shoulderCm: number;
  neckCm: number;
  thighCm: number;
  footCm: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function estimateBody(input: BodyInput): BodyMetrics {
  const h = clamp(input.heightCm || 170, 135, 205);
  const w = clamp(input.weightKg || 60, 32, 140);
  const bmi = w / (h / 100) ** 2;
  const d = clamp(bmi - 21.5, -6, 16);
  const male = input.gender !== 'nu';
  return {
    heightCm: h,
    weightKg: w,
    gender: input.gender,
    bmi,
    chestCm: male ? 0.52 * h + 2.3 * d + 3 : 0.52 * h + 2.2 * d + 2,
    waistCm: male ? 0.43 * h + 2.9 * d : 0.41 * h + 2.6 * d,
    hipCm: male ? 0.54 * h + 2.0 * d : 0.57 * h + 2.6 * d,
    shoulderCm: male ? 0.255 * h + 0.45 * d : 0.24 * h + 0.4 * d,
    neckCm: male ? 0.22 * h + 0.6 * d : 0.205 * h + 0.5 * d,
    thighCm: male ? 0.31 * h + 1.7 * d : 0.33 * h + 1.9 * d,
    footCm: male ? 0.152 * h : 0.149 * h,
  };
}

/** Ellipse half-axes for a girth (m) with aspect ratio k = a / b (Ramanujan perimeter). */
export function girthToRadii(girthM: number, k: number) {
  const b = girthM / (Math.PI * (3 * (k + 1) - Math.sqrt((3 * k + 1) * (k + 3))));
  return { a: b * k, b };
}

export function radiiToGirth(a: number, b: number) {
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
}

export interface TorsoRow {
  y: number;
  a: number;
  b: number;
  z: number;
}

/** Torso envelope: the outer surface (body or garment under-layer) as a function of height. */
export class TorsoEnvelope {
  rows: TorsoRow[];
  constructor(rows: TorsoRow[]) {
    this.rows = [...rows].sort((p, q) => p.y - q.y);
  }
  static fromRings(rings: Ring[]) {
    return new TorsoEnvelope(rings.map((r) => ({ y: r.c.y, a: r.a, b: r.b, z: r.c.z })));
  }
  at(y: number): TorsoRow {
    const r = this.rows;
    if (y <= r[0].y) return { ...r[0], y };
    if (y >= r[r.length - 1].y) return { ...r[r.length - 1], y };
    let i = 1;
    while (r[i].y < y) i++;
    const p = r[i - 1];
    const q = r[i];
    const k = (y - p.y) / (q.y - p.y || 1);
    return { y, a: p.a + (q.a - p.a) * k, b: p.b + (q.b - p.b) * k, z: p.z + (q.z - p.z) * k };
  }
  /** Returns a new envelope that is the max of this one and the given rings (for layering). */
  merge(rings: Ring[]) {
    const ys = new Set<number>([...this.rows.map((r) => r.y), ...rings.map((r) => r.c.y)]);
    const other = TorsoEnvelope.fromRings(rings);
    const lo = other.rows[0].y;
    const hi = other.rows[other.rows.length - 1].y;
    const rows: TorsoRow[] = [];
    ys.forEach((y) => {
      const mine = this.at(y);
      if (y < lo || y > hi) {
        rows.push(mine);
        return;
      }
      const o = other.at(y);
      rows.push({ y, a: Math.max(mine.a, o.a), b: Math.max(mine.b, o.b), z: (mine.z + o.z) / 2 });
    });
    return new TorsoEnvelope(rows);
  }
}

/** A limb (arm or leg) described as a path with a radius profile, parameterised by t in [0, 1]. */
export class LimbPath {
  points: THREE.Vector3[];
  radii: Array<{ a: number; b: number }>;
  ts: number[];
  constructor(points: THREE.Vector3[], radii: Array<{ a: number; b: number }>) {
    this.points = points;
    this.radii = radii;
    const lens = [0];
    for (let i = 1; i < points.length; i++) lens.push(lens[i - 1] + points[i].distanceTo(points[i - 1]));
    const total = lens[lens.length - 1] || 1;
    this.ts = lens.map((l) => l / total);
  }
  at(t: number) {
    const tt = clamp(t, 0, 1);
    let i = 1;
    while (i < this.ts.length - 1 && this.ts[i] < tt) i++;
    const k = (tt - this.ts[i - 1]) / (this.ts[i] - this.ts[i - 1] || 1);
    const c = this.points[i - 1].clone().lerp(this.points[i], k);
    const a = this.radii[i - 1].a + (this.radii[i].a - this.radii[i - 1].a) * k;
    const b = this.radii[i - 1].b + (this.radii[i].b - this.radii[i - 1].b) * k;
    return { c, a, b };
  }
  /** Parameter t at which the path reaches height y (paths run downward). */
  tAtY(y: number) {
    for (let i = 1; i < this.points.length; i++) {
      const p = this.points[i - 1];
      const q = this.points[i];
      if ((p.y - y) * (q.y - y) <= 0) {
        const k = (p.y - y) / (p.y - q.y || 1);
        return this.ts[i - 1] + (this.ts[i] - this.ts[i - 1]) * k;
      }
    }
    return y > this.points[0].y ? 0 : 1;
  }
}

export interface BodyFrame {
  metrics: BodyMetrics;
  H: number;
  y: {
    ankle: number;
    calf: number;
    knee: number;
    crotch: number;
    hip: number;
    waist: number;
    chest: number;
    armpit: number;
    shoulder: number;
    neckBase: number;
    neckTop: number;
    headCenter: number;
    top: number;
  };
  shoulderHalf: number;
  torsoRings: Ring[];
  torso: TorsoEnvelope;
  arms: [LimbPath, LimbPath];
  legs: [LimbPath, LimbPath];
  head: { center: THREE.Vector3; rx: number; ry: number; rz: number };
  feet: [THREE.Vector3, THREE.Vector3];
  footLen: number;
}

export function buildBodyFrame(m: BodyMetrics): BodyFrame {
  const H = m.heightCm / 100;
  const male = m.gender !== 'nu';
  const cm = (v: number) => v / 100;
  const y = {
    ankle: 0.045 * H,
    calf: 0.205 * H,
    knee: 0.285 * H,
    crotch: 0.47 * H,
    hip: 0.52 * H,
    waist: male ? 0.61 * H : 0.62 * H,
    chest: 0.72 * H,
    armpit: 0.752 * H,
    shoulder: 0.818 * H,
    neckBase: 0.838 * H,
    neckTop: 0.872 * H,
    headCenter: 0.935 * H,
    top: H,
  };
  const chest = girthToRadii(cm(m.chestCm), male ? 1.42 : 1.32);
  const waist = girthToRadii(cm(m.waistCm), male ? 1.36 : 1.38);
  const hip = girthToRadii(cm(m.hipCm), male ? 1.3 : 1.36);
  const neck = girthToRadii(cm(m.neckCm), 1.08);
  const sh = cm(m.shoulderCm) / 2;
  const bustZ = male ? 0.004 : 0.012;

  const torsoRings: Ring[] = [
    ring(0, y.crotch - 0.012 * H, -0.004, hip.a * 0.6, hip.b * 0.55),
    ring(0, y.crotch + 0.018 * H, -0.006, hip.a * 0.92, hip.b * 0.9),
    ring(0, y.hip, -0.008, hip.a, hip.b),
    ring(0, (y.hip + y.waist) / 2, -0.003, (hip.a + waist.a) / 2, (hip.b + waist.b) / 2),
    ring(0, y.waist, 0.002, waist.a, waist.b),
    ring(0, y.chest, bustZ, chest.a, chest.b),
    ring(0, y.armpit, 0, Math.max(chest.a * 1.02, sh * 0.86), chest.b * 0.95),
    ring(0, y.shoulder - 0.016 * H, -0.004, sh * 0.9, chest.b * 0.8),
    ring(0, y.shoulder + 0.002 * H, -0.007, sh * 0.66, chest.b * 0.64),
    ring(0, y.shoulder + 0.013 * H, -0.009, sh * 0.42, chest.b * 0.5),
    ring(0, y.neckBase, -0.01, neck.a * 1.18, neck.b * 1.12),
    ring(0, y.neckTop, -0.006, neck.a, neck.b),
  ];

  const hR = (c: number, k = 1.08) => girthToRadii(cm(c), k);
  const h = m.heightCm;
  const d = clamp(m.bmi - 21.5, -6, 16);
  const upperArm = hR(male ? 0.17 * h + 1.1 * d : 0.165 * h + 1.2 * d, 1.05);
  const elbow = hR(0.148 * h + 0.5 * d, 1.1);
  const forearm = hR(0.155 * h + 0.6 * d, 1.15);
  const wrist = hR(0.095 * h + 0.2 * d, 1.35);

  const makeArm = (side: 1 | -1) => {
    const root = new THREE.Vector3(side * sh * 0.8, y.shoulder - 0.032 * H, -0.006);
    const up = 0.186 * H;
    const fore = 0.146 * H;
    const tilt = 0.12;
    const dir1 = new THREE.Vector3(side * Math.sin(tilt), -Math.cos(tilt), 0).normalize();
    const elbowP = root.clone().addScaledVector(dir1, up);
    const dir2 = new THREE.Vector3(side * Math.sin(tilt * 0.7), -Math.cos(tilt * 0.7), 0.12).normalize();
    const wristP = elbowP.clone().addScaledVector(dir2, fore);
    return new LimbPath(
      [root, root.clone().addScaledVector(dir1, up * 0.35), elbowP, elbowP.clone().addScaledVector(dir2, fore * 0.4), wristP],
      [
        { a: upperArm.a * 1.18, b: upperArm.b * 1.22 },
        upperArm,
        elbow,
        forearm,
        wrist,
      ]
    );
  };

  const thigh = hR(male ? 0.31 * h + 1.7 * d : 0.33 * h + 1.9 * d, 1.02);
  const knee = hR(0.215 * h + 0.6 * d, 1.0);
  const calf = hR(0.215 * h + 0.8 * d, 0.95);
  const ankle = hR(0.128 * h + 0.2 * d, 1.1);
  const makeLeg = (side: 1 | -1) => {
    const hipX = hip.a * 0.5;
    return new LimbPath(
      [
        new THREE.Vector3(side * hipX, y.crotch + 0.045 * H, -0.006),
        new THREE.Vector3(side * hipX * 0.98, y.crotch - 0.02 * H, -0.004),
        new THREE.Vector3(side * hipX * 0.88, (y.crotch + y.knee) / 2, 0),
        new THREE.Vector3(side * hipX * 0.8, y.knee, 0.004),
        new THREE.Vector3(side * hipX * 0.78, y.calf, -0.008),
        new THREE.Vector3(side * hipX * 0.76, y.ankle, -0.012),
      ],
      [
        { a: thigh.a * 1.02, b: thigh.b * 1.05 },
        thigh,
        { a: thigh.a * 0.82, b: thigh.b * 0.82 },
        knee,
        calf,
        ankle,
      ]
    );
  };

  const legs: [LimbPath, LimbPath] = [makeLeg(1), makeLeg(-1)];
  const footLen = cm(m.footCm);
  return {
    metrics: m,
    H,
    y,
    shoulderHalf: sh,
    torsoRings,
    torso: TorsoEnvelope.fromRings(torsoRings),
    arms: [makeArm(1), makeArm(-1)],
    legs,
    head: { center: new THREE.Vector3(0, y.headCenter, 0.004), rx: 0.044 * H, ry: 0.062 * H, rz: 0.052 * H },
    feet: [
      new THREE.Vector3(legs[0].points[5].x, 0, legs[0].points[5].z - footLen * 0.2),
      new THREE.Vector3(legs[1].points[5].x, 0, legs[1].points[5].z - footLen * 0.2),
    ],
    footLen,
  };
}

export function limbRings(path: LimbPath, t0: number, t1: number, steps: number, grow = 0): Ring[] {
  const out: Ring[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = t0 + ((t1 - t0) * i) / steps;
    const p = path.at(t);
    out.push({ c: p.c, a: p.a + grow, b: p.b + grow });
  }
  return out;
}

/** Bare foot (or the last inside a shoe), built along +z from the heel. */
export function footRings(origin: THREE.Vector3, len: number, scale = 1): Ring[] {
  const w = len * 0.38 * scale;
  const prof: Array<[number, number, number, number]> = [
    // [z fraction, half width, half height, centre height]
    [0, 0.28, 0.32, 0.034],
    [0.08, 0.5, 0.52, 0.04],
    [0.3, 0.56, 0.62, 0.042],
    [0.55, 0.66, 0.44, 0.032],
    [0.78, 0.7, 0.3, 0.024],
    [0.95, 0.52, 0.2, 0.018],
    [1, 0.2, 0.1, 0.016],
  ];
  return prof.map(([z, a, b, c]) => ring(origin.x, origin.y + c * scale, origin.z + z * len, a * w, b * len * 0.2 * scale));
}

export interface BodyParts {
  head?: boolean;
  torso?: boolean;
  arms?: boolean;
  legs?: boolean;
  feet?: boolean;
  /** Restrict the torso to a height range (dress forms). */
  torsoRange?: [number, number];
}

export function buildBodyMesh(frame: BodyFrame, material: THREE.Material, parts: BodyParts = {}) {
  const p = { head: true, torso: true, arms: true, legs: true, feet: true, ...parts };
  const g = new THREE.Group();
  g.name = 'body';
  const add = (geo: THREE.BufferGeometry) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  if (p.torso) {
    let rings = frame.torsoRings;
    if (p.torsoRange) {
      const [lo, hi] = p.torsoRange;
      rings = [];
      const ys = [lo, ...frame.torsoRings.map((r) => r.c.y).filter((v) => v > lo && v < hi), hi];
      for (const yy of ys) {
        const e = frame.torso.at(yy);
        rings.push(ring(0, yy, e.z, e.a, e.b));
      }
    }
    add(loft(rings, { capStart: true, capEnd: true, perSpan: 7 }).geometry);
  }
  if (p.head) {
    const hd = frame.head;
    const head = add(new THREE.SphereGeometry(1, 40, 32));
    head.scale.set(hd.rx, hd.ry, hd.rz);
    head.position.copy(hd.center);
  }
  if (p.arms) {
    frame.arms.forEach((arm, idx) => {
      add(loft(limbRings(arm, 0, 1, 8), { capStart: true, perSpan: 4, radial: 28 }).geometry);
      // Simple mitten hand continuing the forearm direction.
      const w = arm.at(1);
      const dir = arm.points[4].clone().sub(arm.points[3]).normalize();
      const handLen = frame.H * 0.1;
      const side = idx === 0 ? 1 : -1;
      const handRings: Ring[] = [
        { c: w.c.clone(), a: w.a, b: w.b },
        { c: w.c.clone().addScaledVector(dir, handLen * 0.35), a: w.a * 1.25, b: w.b * 0.7 },
        { c: w.c.clone().addScaledVector(dir, handLen * 0.75).add(new THREE.Vector3(side * 0.002, 0, 0.004)), a: w.a * 1.05, b: w.b * 0.55 },
        { c: w.c.clone().addScaledVector(dir, handLen), a: w.a * 0.45, b: w.b * 0.35 },
      ];
      add(loft(handRings, { capEnd: true, perSpan: 4, radial: 24 }).geometry);
    });
  }
  if (p.legs) {
    frame.legs.forEach((leg) => {
      add(loft(limbRings(leg, 0, 1, 10), { capStart: true, perSpan: 4, radial: 32 }).geometry);
    });
  }
  if (p.feet) {
    frame.feet.forEach((f) => add(loft(footRings(f, frame.footLen), { capStart: true, capEnd: true, perSpan: 4, radial: 28, ref: new THREE.Vector3(0, 1, 0) }).geometry));
  }
  return g;
}
