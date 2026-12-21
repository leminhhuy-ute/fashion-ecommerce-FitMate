/**
 * FitMate Live AR — photoreal compositor
 *
 * Turns the flat warped garment layer into something that looks worn:
 *  1. Body segmentation (MediaPipe selfie multiclass) trims the garment to the real silhouette.
 *  2. Shading transfer: folds, wrinkles and room light measured on the user's own clothes are
 *     re-applied to the virtual garment, so it creases and darkens when they move or lift it.
 *  3. Occlusion: face, hair and hands stay in front of the garment.
 *  4. Colour/white balance of the room is applied to the garment.
 *  5. A scanning "dressing" reveal when the garment changes.
 *
 * Everything runs locally in the browser (WASM + WebGL); no frames leave the device.
 */
import visionWasmLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import visionWasmBinaryUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import type { FullPoseAnchor } from './arClothEngine';

export const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
export const SEGMENTER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite';

// selfie_multiclass categories
const CAT_BACKGROUND = 0;
const CAT_HAIR = 1;
const CAT_BODY_SKIN = 2;
const CAT_FACE_SKIN = 3;
const CAT_CLOTHES = 4;

type VisionModule = typeof import('@mediapipe/tasks-vision');

let visionPromise: Promise<{ vision: VisionModule; fileset: any }> | null = null;

/** Loads the MediaPipe runtime once, from the app's own bundled WASM (no CDN, no version drift). */
export function loadVision(): Promise<{ vision: VisionModule; fileset: any }> {
  if (!visionPromise) {
    visionPromise = (async () => {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = { wasmLoaderPath: visionWasmLoaderUrl, wasmBinaryPath: visionWasmBinaryUrl };
      return { vision, fileset };
    })().catch((err) => {
      visionPromise = null;
      throw err;
    });
  }
  return visionPromise;
}

type Delegate = 'GPU' | 'CPU';

async function withGpuFallback<T>(create: (delegate: Delegate) => Promise<T>, prefer: Delegate = 'GPU'): Promise<T> {
  if (prefer === 'CPU') return create('CPU');
  try {
    return await create('GPU');
  } catch {
    return create('CPU');
  }
}

export async function createPoseLandmarker(mode: 'VIDEO' | 'IMAGE', prefer: Delegate = 'GPU') {
  const { vision, fileset } = await loadVision();
  return withGpuFallback((delegate) =>
    vision.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate },
      runningMode: mode,
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    }), prefer
  );
}

export async function createBodySegmenter(mode: 'VIDEO' | 'IMAGE') {
  const { vision, fileset } = await loadVision();
  return withGpuFallback((delegate) =>
    vision.ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: SEGMENTER_MODEL_URL, delegate },
      runningMode: mode,
      outputCategoryMask: true,
      outputConfidenceMasks: false,
    })
  );
}

export interface BodyMask {
  /** Category per pixel in the SOURCE media's own coordinates (un-mirrored). */
  data: Uint8Array;
  width: number;
  height: number;
}

/** Copies the category mask out of a MediaPipe result and releases the GPU buffers. */
export function readCategoryMask(result: any): BodyMask | null {
  const mask = result?.categoryMask;
  if (!mask) return null;
  try {
    const raw: Uint8Array = mask.getAsUint8Array();
    return { data: new Uint8Array(raw), width: mask.width, height: mask.height };
  } catch {
    return null;
  } finally {
    try {
      result.close?.();
    } catch {
      /* noop */
    }
  }
}

/** Where (and how) the source media was painted on the stage canvas. */
export interface MediaPlacement {
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  mirror: boolean;
}

export interface ComposeOptions {
  /** 0..1 — how strongly real folds/lighting are transferred onto the garment */
  shadingStrength: number;
  /** 0..1 — progress of the "dressing" scan reveal; 1 = fully dressed */
  reveal: number;
  /** keep hands in front of the garment */
  handOcclusion: boolean;
}

interface Buffers {
  maskCanvas: HTMLCanvasElement;
  auxCanvas: HTMLCanvasElement;
  dilateA: Uint8Array;
  dilateB: Uint8Array;
  lum: Float32Array;
  integ: Float64Array;
  integ2: Float64Array;
  detail: Float32Array;
  mean: Float32Array;
  w: number;
  h: number;
  mw: number;
  mh: number;
}

/**
 * Stateful compositor — allocate once per stage, call compose() every frame.
 */
export class RealisticGarmentCompositor {
  private buf: Buffers | null = null;

  private ensure(w: number, h: number, mw: number, mh: number): Buffers {
    const b = this.buf;
    if (b && b.w === w && b.h === h && b.mw === mw && b.mh === mh) return b;
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = mw;
    maskCanvas.height = mh;
    const auxCanvas = document.createElement('canvas');
    auxCanvas.width = w;
    auxCanvas.height = h;
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    this.buf = {
      maskCanvas,
      auxCanvas,
      dilateA: new Uint8Array(mw * mh),
      dilateB: new Uint8Array(mw * mh),
      lum: new Float32Array(hw * hh),
      integ: new Float64Array((hw + 1) * (hh + 1)),
      integ2: new Float64Array((hw + 1) * (hh + 1)),
      detail: new Float32Array(hw * hh),
      mean: new Float32Array(hw * hh),
      w,
      h,
      mw,
      mh,
    };
    return this.buf;
  }

  /**
   * @param ctx         stage context; already holds the camera/photo frame
   * @param garment     transparent layer with the warped garments (same size as stage)
   * @param mask        body segmentation of the source media (may be null => graceful fallback)
   * @param placement   how the source media was drawn on the stage
   * @param pose        current pose in normalised stage coordinates
   */
  compose(
    ctx: CanvasRenderingContext2D,
    garment: HTMLCanvasElement,
    mask: BodyMask | null,
    placement: MediaPlacement,
    pose: FullPoseAnchor,
    opts: ComposeOptions
  ) {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    const gCtx = garment.getContext('2d', { willReadFrequently: true });
    if (!gCtx) return;

    const mw = mask?.width || 8;
    const mh = mask?.height || 8;
    const b = this.ensure(w, h, mw, mh);

    // ---------- 1. Build low-res aux mask: R = allowed (dilated person), G = occluder, B = shade-able
    const shW = Math.hypot(
      (pose.rightShoulder.x - pose.leftShoulder.x) * w,
      (pose.rightShoulder.y - pose.leftShoulder.y) * h
    );
    let haveMask = false;
    if (mask) {
      haveMask = true;
      const mCtx = b.maskCanvas.getContext('2d')!;
      const img = mCtx.createImageData(mw, mh);
      const px = img.data;
      const md = mask.data;
      const n = mw * mh;
      // Dilate the person silhouette so loose garments may hang slightly past the body.
      const person = b.dilateA;
      for (let i = 0; i < n; i++) person[i] = md[i] !== CAT_BACKGROUND ? 1 : 0;
      const radius = Math.max(2, Math.round(mw * 0.028));
      dilate(person, b.dilateB, mw, mh, radius);

      // Hand zones (in mask space) — wrists mapped back from stage coords
      const hands: Array<{ x: number; y: number; r2: number }> = [];
      if (opts.handOcclusion) {
        for (const wr of [pose.leftWrist, pose.rightWrist]) {
          if (!wr) continue;
          const m = stageToMask(wr.x * w, wr.y * h, placement, mw, mh);
          if (!m) continue;
          const r = ((shW * 0.42) / placement.dw) * mw;
          hands.push({ x: m.x, y: m.y, r2: r * r });
        }
      }

      // Neck zone: bare neck skin above the shoulder line stays in front of the collar
      const shY = ((pose.leftShoulder.y + pose.rightShoulder.y) / 2) * h;
      const neckSt = stageToMask(pose.neck.x * w, shY, placement, mw, mh);
      const neckHalf = ((shW * 0.26) / placement.dw) * mw;

      for (let y = 0, i = 0; y < mh; y++) {
        for (let x = 0; x < mw; x++, i++) {
          const c = md[i];
          let occ = c === CAT_HAIR || c === CAT_FACE_SKIN ? 255 : 0;
          if (!occ && c === CAT_BODY_SKIN && neckSt && y < neckSt.y && Math.abs(x - neckSt.x) < neckHalf) occ = 255;
          if (!occ && c === CAT_BODY_SKIN && hands.length) {
            for (const hd of hands) {
              const ddx = x - hd.x;
              const ddy = y - hd.y;
              if (ddx * ddx + ddy * ddy < hd.r2) {
                occ = 255;
                break;
              }
            }
          }
          const o = i * 4;
          px[o] = person[i] ? 255 : 0;
          px[o + 1] = occ;
          px[o + 2] = c === CAT_CLOTHES || c === CAT_BODY_SKIN ? 255 : 0;
          px[o + 3] = 255;
        }
      }
      mCtx.putImageData(img, 0, 0);

      const aCtx = b.auxCanvas.getContext('2d', { willReadFrequently: true })!;
      aCtx.setTransform(1, 0, 0, 1, 0, 0);
      aCtx.fillStyle = '#000';
      aCtx.fillRect(0, 0, w, h);
      aCtx.save();
      if (placement.mirror) {
        aCtx.translate(w, 0);
        aCtx.scale(-1, 1);
      }
      aCtx.imageSmoothingEnabled = true;
      aCtx.imageSmoothingQuality = 'high';
      aCtx.drawImage(b.maskCanvas, placement.dx, placement.dy, placement.dw, placement.dh);
      aCtx.restore();
    }

    // ---------- 2. Read pixels
    let frame: ImageData;
    let garm: ImageData;
    try {
      frame = ctx.getImageData(0, 0, w, h);
      garm = gCtx.getImageData(0, 0, w, h);
    } catch {
      ctx.drawImage(garment, 0, 0);
      return;
    }
    const aux = haveMask
      ? b.auxCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data
      : null;
    const F = frame.data;
    const G = garm.data;

    // ---------- 3. Shading map at half resolution: detail = L / localMean(L)
    const hw = Math.ceil(w / 2);
    const hh = Math.ceil(h / 2);
    const lum = b.lum;
    for (let y = 0; y < hh; y++) {
      const sy = Math.min(h - 1, y * 2);
      for (let x = 0; x < hw; x++) {
        const o = (sy * w + Math.min(w - 1, x * 2)) * 4;
        lum[y * hw + x] = 0.299 * F[o] + 0.587 * F[o + 1] + 0.114 * F[o + 2] + 4;
      }
    }
    boxMeanRatio(lum, b.integ, b.integ2, b.detail, b.mean, hw, hh, Math.max(4, Math.round(hw * 0.03)));

    // Room tint from the whole frame (less biased by the user's shirt colour)
    let fr = 0;
    let fg = 0;
    let fb = 0;
    let fc = 0;
    for (let i = 0; i < F.length; i += 64) {
      fr += F[i];
      fg += F[i + 1];
      fb += F[i + 2];
      fc++;
    }
    const roomAvg = (fr + fg + fb) / (3 * Math.max(1, fc)) || 128;
    const tintR = clamp(1 + ((fr / Math.max(1, fc)) / roomAvg - 1) * 0.35, 0.9, 1.1);
    const tintG = clamp(1 + ((fg / Math.max(1, fc)) / roomAvg - 1) * 0.35, 0.9, 1.1);
    const tintB = clamp(1 + ((fb / Math.max(1, fc)) / roomAvg - 1) * 0.35, 0.9, 1.1);
    // Global exposure from the whole scene: dim rooms darken the garment, bright rooms keep it crisp
    const exposure = clamp(0.7 + (roomAvg / 255) * 0.45, 0.78, 1.05);

    // ---------- 4. Per-pixel composite
    const k = clamp(opts.shadingStrength, 0, 1);
    const revealing = opts.reveal < 1;
    // Reveal sweeps from the top of the garment to its bottom
    let gTop = h;
    let gBot = 0;
    if (revealing) {
      for (let y = 0; y < h; y += 3) {
        const row = y * w * 4;
        for (let x = 0; x < w; x += 6) {
          if (G[row + x * 4 + 3] > 40) {
            if (y < gTop) gTop = y;
            if (y > gBot) gBot = y;
            break;
          }
        }
      }
    }
    const revealY = gTop + (gBot - gTop + 40) * easeOutCubic(opts.reveal);
    const glowBand = 26;

    // Fold transfer fades out below the hip line so the user's own trousers (pockets, belt) never ghost through
    const hipY = ((pose.leftHip.y + pose.rightHip.y) / 2) * h;
    const torsoPx = Math.max(40, hipY - ((pose.leftShoulder.y + pose.rightShoulder.y) / 2) * h);
    const fadeTop = hipY - torsoPx * 0.12;
    const fadeBot = hipY + torsoPx * 0.04;

    for (let y = 0; y < h; y++) {
      const hy = Math.min(hh - 1, y >> 1);
      const rowShade = y <= fadeTop ? 1 : y >= fadeBot ? 0 : 1 - (y - fadeTop) / (fadeBot - fadeTop);
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        let a = G[i + 3];
        if (a === 0) continue;
        let alpha = a / 255;
        let shadeable = 1;
        if (aux) {
          alpha *= aux[i] / 255; // trim to silhouette
          alpha *= 1 - aux[i + 1] / 255; // face/hair/hands in front
          shadeable = aux[i + 2] / 255;
        }
        if (revealing) {
          if (y > revealY) continue;
        }
        if (alpha <= 0.003) continue;

        const di = hy * hw + Math.min(hw - 1, x >> 1);
        // fold detail (high-pass) + low-frequency light falloff, only where the real body/clothes are
        // b.mean holds the fold-confidence (1 = soft fabric shading, 0 = hard albedo edge such as a hem or pocket)
        const fold = clamp(b.detail[di], 0.74, 1.2);
        const s = 1 + (fold - 1) * 0.95 * k * shadeable * b.mean[di] * rowShade;
        const e = exposure * s;

        let r = G[i] * e * tintR;
        let g = G[i + 1] * e * tintG;
        let bl = G[i + 2] * e * tintB;

        if (revealing && revealY - y < glowBand) {
          const t = 1 - (revealY - y) / glowBand;
          r = r + (190 - r) * t * 0.75;
          g = g + (215 - g) * t * 0.75;
          bl = bl + (255 - bl) * t * 0.85;
        }

        F[i] = F[i] + (clamp(r, 0, 255) - F[i]) * alpha;
        F[i + 1] = F[i + 1] + (clamp(g, 0, 255) - F[i + 1]) * alpha;
        F[i + 2] = F[i + 2] + (clamp(bl, 0, 255) - F[i + 2]) * alpha;
      }
    }
    ctx.putImageData(frame, 0, 0);
  }
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutCubic(t: number) {
  const c = clamp(t, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/** Stage pixel -> mask pixel (inverse of the cover-fit / mirror placement). */
function stageToMask(sx: number, sy: number, p: MediaPlacement, mw: number, mh: number) {
  const canvasW = p.dx * 2 + p.dw; // placement is centred, so stage width = dw + 2dx
  const x = p.mirror ? canvasW - sx : sx;
  const u = (x - p.dx) / p.dw;
  const v = (sy - p.dy) / p.dh;
  if (u < -0.2 || u > 1.2 || v < -0.2 || v > 1.2) return null;
  return { x: u * mw, y: v * mh };
}

/** Separable square dilation (max filter), in place on `src`. */
function dilate(src: Uint8Array, tmp: Uint8Array, w: number, h: number, r: number) {
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let last = -1e9;
    for (let x = 0; x < w; x++) {
      if (src[row + x]) last = x;
      tmp[row + x] = x - last <= r ? 1 : 0;
    }
    last = 1e9;
    for (let x = w - 1; x >= 0; x--) {
      if (src[row + x]) last = x;
      if (last - x <= r) tmp[row + x] = 1;
    }
  }
  for (let x = 0; x < w; x++) {
    let last = -1e9;
    for (let y = 0; y < h; y++) {
      if (tmp[y * w + x]) last = y;
      src[y * w + x] = y - last <= r ? 1 : 0;
    }
    last = 1e9;
    for (let y = h - 1; y >= 0; y--) {
      if (tmp[y * w + x]) last = y;
      if (last - y <= r) src[y * w + x] = 1;
    }
  }
}

/**
 * out[i]  = luminance / local box mean  (fold & crease detail)
 * conf[i] = 1 where local contrast looks like soft fabric shading, -> 0 on hard albedo edges
 *           (print, pockets, hem lines of the user's own clothes) so those don't ghost through.
 */
function boxMeanRatio(
  lum: Float32Array,
  integ: Float64Array,
  integ2: Float64Array,
  out: Float32Array,
  conf: Float32Array,
  w: number,
  h: number,
  r: number
) {
  const W1 = w + 1;
  for (let x = 0; x <= w; x++) {
    integ[x] = 0;
    integ2[x] = 0;
  }
  for (let y = 1; y <= h; y++) {
    let rowSum = 0;
    let rowSum2 = 0;
    integ[y * W1] = 0;
    integ2[y * W1] = 0;
    for (let x = 1; x <= w; x++) {
      const v = lum[(y - 1) * w + x - 1];
      rowSum += v;
      rowSum2 += v * v;
      integ[y * W1 + x] = integ[(y - 1) * W1 + x] + rowSum;
      integ2[y * W1 + x] = integ2[(y - 1) * W1 + x] + rowSum2;
    }
  }
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const area = (x1 - x0) * (y1 - y0);
      const s = integ[y1 * W1 + x1] - integ[y0 * W1 + x1] - integ[y1 * W1 + x0] + integ[y0 * W1 + x0];
      const s2 = integ2[y1 * W1 + x1] - integ2[y0 * W1 + x1] - integ2[y1 * W1 + x0] + integ2[y0 * W1 + x0];
      const mean = s / area;
      const sd = Math.sqrt(Math.max(0, s2 / area - mean * mean));
      const i = y * w + x;
      out[i] = lum[i] / mean;
      const c = sd / mean;
      conf[i] = c <= 0.1 ? 1 : c >= 0.3 ? 0 : 1 - (c - 0.1) / 0.2;
    }
  }
}

/**
 * Measures the half-width (stage px) of the user's real shoulders on the body mask, just above
 * the shoulder joints. Returns null when the mask or pose is unusable.
 */
export function measureShoulderHalfWidth(
  mask: BodyMask | null,
  placement: MediaPlacement,
  pose: FullPoseAnchor,
  w: number,
  h: number
): number | null {
  if (!mask) return null;
  const shW = Math.hypot(
    (pose.rightShoulder.x - pose.leftShoulder.x) * w,
    (pose.rightShoulder.y - pose.leftShoulder.y) * h
  );
  if (shW < 20) return null;
  const midX = ((pose.leftShoulder.x + pose.rightShoulder.x) / 2) * w;
  const midY = ((pose.leftShoulder.y + pose.rightShoulder.y) / 2) * h - shW * 0.06;
  const pxPerStage = mask.width / placement.dw;
  const halves: number[] = [];
  for (const dir of [-1, 1]) {
    let edge = 0;
    let misses = 0;
    for (let d = shW * 0.3; d < shW * 1.15; d += 2) {
      const m = stageToMask(midX + dir * d, midY, placement, mask.width, mask.height);
      if (!m) break;
      const mx = Math.round(m.x);
      const my = Math.round(m.y);
      if (mx < 0 || my < 0 || mx >= mask.width || my >= mask.height) break;
      const c = mask.data[my * mask.width + mx];
      if (c === CAT_BACKGROUND || c === CAT_HAIR) {
        if (++misses > Math.max(2, 3 / pxPerStage)) break;
      } else {
        misses = 0;
        edge = d;
      }
    }
    if (edge > 0) halves.push(edge);
  }
  if (halves.length < 2) return null;
  return Math.min(shW * 1.05, (halves[0] + halves[1]) / 2);
}
