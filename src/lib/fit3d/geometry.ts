import * as THREE from 'three';

/**
 * A cross-section ring of a lofted tube: an ellipse centred on `c`, with half-axis `a`
 * along the ring's side direction and `b` along its "reference" direction (front for
 * vertical tubes, up for tubes that run along the floor such as shoes).
 * `e` is an optional per-ring value (used for the fit heat map: positive = ease, negative = tight).
 */
export interface Ring {
  c: THREE.Vector3;
  a: number;
  b: number;
  e?: number;
}

export interface LoftOptions {
  radial?: number;
  perSpan?: number;
  ref?: THREE.Vector3;
  /** Only build part of the ellipse, e.g. [0, Math.PI] for the upper half. */
  arc?: [number, number];
  capStart?: boolean;
  capEnd?: boolean;
  /** Soft cloth folds: radial offset waves, faded in between row fractions `from` → `to`. */
  ripple?: { amp: number; around?: number; along?: number; from?: number; to?: number };
}

export interface LoftFrame {
  ring: Ring;
  u: THREE.Vector3;
  v: THREE.Vector3;
  t: THREE.Vector3;
}

export interface LoftResult {
  geometry: THREE.BufferGeometry;
  frames: LoftFrame[];
}

export const ring = (x: number, y: number, z: number, a: number, b: number, e?: number): Ring => ({
  c: new THREE.Vector3(x, y, z),
  a,
  b,
  e,
});

function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Smoothly resamples key rings with a Catmull-Rom spline so tubes have soft, organic profiles. */
export function sampleRings(rings: Ring[], perSpan = 6): Ring[] {
  if (rings.length < 3) return rings.map((r) => ({ ...r, c: r.c.clone() }));
  const out: Ring[] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[Math.max(0, i - 1)];
    const r1 = rings[i];
    const r2 = rings[i + 1];
    const r3 = rings[Math.min(rings.length - 1, i + 2)];
    for (let s = 0; s < perSpan; s++) {
      const t = s / perSpan;
      const e1 = r1.e ?? 0;
      out.push({
        c: new THREE.Vector3(
          catmull(r0.c.x, r1.c.x, r2.c.x, r3.c.x, t),
          catmull(r0.c.y, r1.c.y, r2.c.y, r3.c.y, t),
          catmull(r0.c.z, r1.c.z, r2.c.z, r3.c.z, t)
        ),
        // Clamp radii so the spline never overshoots below the smaller neighbour.
        a: Math.max(Math.min(r1.a, r2.a) * 0.92, catmull(r0.a, r1.a, r2.a, r3.a, t), 1e-4),
        b: Math.max(Math.min(r1.b, r2.b) * 0.92, catmull(r0.b, r1.b, r2.b, r3.b, t), 1e-4),
        e: e1 + ((r2.e ?? 0) - e1) * t,
      });
    }
  }
  const last = rings[rings.length - 1];
  out.push({ ...last, c: last.c.clone() });
  return out;
}

const tmp = new THREE.Vector3();

export function frameFor(prev: THREE.Vector3, next: THREE.Vector3, ref: THREE.Vector3) {
  const t = tmp.copy(next).sub(prev).normalize().clone();
  const v = ref.clone().addScaledVector(t, -ref.dot(t));
  if (v.lengthSq() < 1e-8) v.set(1, 0, 0);
  v.normalize();
  const u = new THREE.Vector3().crossVectors(v, t).normalize();
  return { t, u, v };
}

/** Builds a lofted tube through a list of rings (the core of every body part and garment). */
export function loft(keyRings: Ring[], opts: LoftOptions = {}): LoftResult {
  const radial = opts.radial ?? 44;
  const ref = opts.ref ?? new THREE.Vector3(0, 0, 1);
  const closed = !opts.arc;
  const [a0, a1] = opts.arc ?? [0, Math.PI * 2];
  const rings = sampleRings(keyRings, opts.perSpan ?? 6);
  const n = rings.length;
  const cols = radial + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const frames: LoftFrame[] = [];
  let vAcc = 0;

  for (let i = 0; i < n; i++) {
    const r = rings[i];
    const { t, u, v } = frameFor(rings[Math.max(0, i - 1)].c, rings[Math.min(n - 1, i + 1)].c, ref);
    frames.push({ ring: r, u, v, t });
    if (i > 0) vAcc += r.c.distanceTo(rings[i - 1].c);
    const perim = 2 * Math.PI * Math.sqrt((r.a * r.a + r.b * r.b) / 2) * ((a1 - a0) / (Math.PI * 2));
    let fold = 0;
    if (opts.ripple) {
      const from = opts.ripple.from ?? 0;
      const to = opts.ripple.to ?? 1;
      const k = n > 1 ? i / (n - 1) : 0;
      const span = to - from || 1;
      fold = Math.max(0, Math.min(1, (k - from) / span));
      fold = fold * fold * (3 - 2 * fold);
    }
    for (let j = 0; j <= radial; j++) {
      const th = a0 + ((a1 - a0) * j) / radial;
      let off = 0;
      if (fold > 0 && opts.ripple) {
        const around = opts.ripple.around ?? 0;
        const along = opts.ripple.along ?? 0;
        off =
          opts.ripple.amp *
          fold *
          (Math.sin(around * th + 2.1 * Math.sin(vAcc * 9)) * 0.65 + Math.sin(along * vAcc + 1.3 * Math.sin(th * 3)) * 0.35 + Math.sin(around * 2.3 * th + 0.7) * 0.25);
      }
      const cx = Math.cos(th) * (r.a + off);
      const sy = Math.sin(th) * (r.b + off);
      positions.push(r.c.x + u.x * cx + v.x * sy, r.c.y + u.y * cx + v.y * sy, r.c.z + u.z * cx + v.z * sy);
      uvs.push((j / radial) * perim, vAcc);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }

  const addCap = (rowIdx: number, flip: boolean) => {
    const r = rings[rowIdx];
    const centre = positions.length / 3;
    positions.push(r.c.x, r.c.y, r.c.z);
    uvs.push(0, 0);
    for (let j = 0; j < radial; j++) {
      const a = rowIdx * cols + j;
      if (flip) indices.push(centre, a + 1, a);
      else indices.push(centre, a, a + 1);
    }
  };
  if (opts.capStart) addCap(0, true);
  if (opts.capEnd) addCap(n - 1, false);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Weld the normals on the seam (theta = 0 and 2*pi share a position) so tubes shade smoothly.
  if (closed) {
    const nrm = geometry.getAttribute('normal') as THREE.BufferAttribute;
    for (let i = 0; i < n; i++) {
      const s = i * cols;
      const e = s + radial;
      const x = nrm.getX(s) + nrm.getX(e);
      const y = nrm.getY(s) + nrm.getY(e);
      const z = nrm.getZ(s) + nrm.getZ(e);
      const len = Math.hypot(x, y, z) || 1;
      nrm.setXYZ(s, x / len, y / len, z / len);
      nrm.setXYZ(e, x / len, y / len, z / len);
    }
  }
  return { geometry, frames };
}

/** A point on the surface of a loft frame at angle `theta`, pushed out by `offset` metres. */
export function pointOnFrame(f: LoftFrame, theta: number, offset = 0) {
  const ca = Math.cos(theta);
  const sb = Math.sin(theta);
  const p = f.ring.c.clone().addScaledVector(f.u, ca * (f.ring.a + offset)).addScaledVector(f.v, sb * (f.ring.b + offset));
  return p;
}

/** Vertex colours for the fit heat map: red = tight, green = good ease, blue = loose. */
export function heatColor(easeM: number, out = new THREE.Color()) {
  const cm = easeM * 100;
  const stops: Array<[number, string]> = [
    [-1.2, '#D92D3A'],
    [0.2, '#F07A2B'],
    [1.0, '#F3C344'],
    [1.8, '#34A853'],
    [3.6, '#2E9BB8'],
    [5.5, '#3B5BDB'],
  ];
  if (cm <= stops[0][0]) return out.set(stops[0][1]);
  for (let i = 1; i < stops.length; i++) {
    if (cm <= stops[i][0]) {
      const k = (cm - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]);
      return out.set(stops[i - 1][1]).lerp(new THREE.Color(stops[i][1]), k);
    }
  }
  return out.set(stops[stops.length - 1][1]);
}

export function applyHeat(result: LoftResult, radial = 44) {
  const cols = radial + 1;
  const count = result.geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  result.frames.forEach((f, i) => {
    heatColor(f.ring.e ?? 0.02, c);
    for (let j = 0; j < cols; j++) {
      const k = (i * cols + j) * 3;
      if (k + 2 >= colors.length) break;
      colors[k] = c.r;
      colors[k + 1] = c.g;
      colors[k + 2] = c.b;
    }
  });
  result.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Dashed stitch line through the given points (visible when zooming in on seams). */
export function stitchLine(points: THREE.Vector3[], color: string, dash = 0.006, gap = 0.004, closed = false) {
  const pts = closed ? [...points, points[0]] : points;
  const geometry = new THREE.BufferGeometry().setFromPoints(pts);
  const line = new THREE.Line(geometry, new THREE.LineDashedMaterial({ color, dashSize: dash, gapSize: gap }));
  line.computeLineDistances();
  line.userData.stitch = true;
  return line;
}

/** Stitch that follows a loft row (hem, cuff, waistband). */
export function rowStitch(f: LoftFrame, color: string, offset = 0.0012, arc: [number, number] = [0, Math.PI * 2], seg = 72) {
  const pts: THREE.Vector3[] = [];
  for (let j = 0; j <= seg; j++) pts.push(pointOnFrame(f, arc[0] + ((arc[1] - arc[0]) * j) / seg, offset));
  return stitchLine(pts, color);
}

/** Stitch running down the length of a loft at a fixed angle (side seams, plackets). */
export function lengthStitch(frames: LoftFrame[], theta: number, color: string, offset = 0.0012, from = 0, to = 1) {
  const s = Math.floor(from * (frames.length - 1));
  const e = Math.ceil(to * (frames.length - 1));
  const pts = frames.slice(s, e + 1).map((f) => pointOnFrame(f, theta, offset));
  return stitchLine(pts, color);
}

export function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else if (mat) mat.dispose();
  });
}
