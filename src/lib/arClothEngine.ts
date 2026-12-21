/**
 * FitMate Live AR Cloth Warping & Photometric Blending Engine (60fps Real-Time)
 * - Auto-trims outlier pixels & soft-defringes garment cutouts
 * - Auto-profiles shoulder seam span, sleeve spread, collar dip & crotch split point
 * - 4x4 Piecewise Affine Triangle Mesh Warping for Upper Garments (hugs shoulders, torso taper & sleeves)
 * - Articulated Split-Leg Mesh Warping for Lower Garments (left/right pant legs track knees & ankles independently)
 * - Cylindrical 3D volume shading + live webcam ambient brightness adaptation
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface FullPoseAnchor {
  nose: Vec2;
  neck: Vec2;
  leftShoulder: Vec2;
  rightShoulder: Vec2;
  leftElbow: Vec2;
  rightElbow: Vec2;
  leftHip: Vec2;
  rightHip: Vec2;
  leftKnee: Vec2;
  rightKnee: Vec2;
  leftAnkle: Vec2;
  rightAnkle: Vec2;
  /** Optional wrists (live webcam) — lets long sleeves bend at the elbow */
  leftWrist?: Vec2;
  rightWrist?: Vec2;
  /** Positive when user turns left shoulder closer to camera, negative when right shoulder closer */
  yawHint: number;
  detected: boolean;
  confidence: number;
}

export interface PreparedGarmentSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  aspect: number;
  /** Horizontal opaque width fraction at y = 20% (outer shoulder seam span) */
  shoulderSpanFrac: number;
  /** Horizontal opaque width fraction at y = 38% (upper chest / sleeve spread) */
  chestSpanFrac: number;
  /** Horizontal opaque width fraction at y = 82% (hem width) */
  hemSpanFrac: number;
  /** Ratio of upper sleeve width to torso hem width (> 1.32 => short-sleeve tee / flared sleeves) */
  sleeveSpread: number;
  /** Vertical fraction [0..0.22] where center neckline dip ends */
  collarDipFrac: number;
  /** For pants/shorts: vertical fraction where crotch splits left & right leg */
  crotchYFrac: number;
  /** True when lower garment is shorts */
  isShorts: boolean;
}

export interface ClothRenderOptions {
  scaleAdj: number;
  xOffsetPx: number;
  yOffsetPx: number;
  tuckMode: 'untucked' | 'tucked';
  ambientGain: number; // ~0.78..1.18 sampled from live camera/photo
  /** Skinned sleeves: each sleeve rotates with the real upper arm & bends at the elbow */
  articulatedSleeves?: boolean;
  /**
   * Real lighting comes from the compositor (shading transfer from the camera frame),
   * so skip the synthetic brightness filter, fake cylinder gradients and drop shadow.
   */
  physicalLighting?: boolean;
  /** Half-width (stage px) of the user's real shoulders measured on the body mask — garments widen to cover it */
  silhouetteShoulderHalf?: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function addVec(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

function scaleVec(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

/**
 * Prepares any garment image (transparent PNG cutout OR raw product photo/URL) into a clean,
 * tightly trimmed, softly defringed offscreen canvas with exact anatomical geometry metrics.
 */
export function prepareGarmentSprite(
  img: HTMLImageElement,
  isUpper: boolean,
  forceKeyBackground = false
): PreparedGarmentSprite {
  const maxDim = 480;
  const natW = Math.max(16, img.naturalWidth || 360);
  const natH = Math.max(16, img.naturalHeight || 440);
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const rawW = Math.max(24, Math.round(natW * scale));
  const rawH = Math.max(24, Math.round(natH * scale));

  const work = document.createElement('canvas');
  work.width = rawW;
  work.height = rawH;
  const wCtx = work.getContext('2d', { willReadFrequently: true });
  if (!wCtx) {
    return {
      canvas: work,
      width: rawW,
      height: rawH,
      aspect: rawH / rawW,
      shoulderSpanFrac: 0.72,
      chestSpanFrac: 0.85,
      hemSpanFrac: 0.72,
      sleeveSpread: 1.15,
      collarDipFrac: 0.08,
      crotchYFrac: 0.34,
      isShorts: rawH / rawW < 1.1,
    };
  }

  wCtx.drawImage(img, 0, 0, rawW, rawH);

  let imgData: ImageData;
  try {
    imgData = wCtx.getImageData(0, 0, rawW, rawH);
  } catch {
    // Cross-origin tainted image fallback
    return {
      canvas: work,
      width: rawW,
      height: rawH,
      aspect: rawH / rawW,
      shoulderSpanFrac: 0.72,
      chestSpanFrac: 0.85,
      hemSpanFrac: 0.72,
      sleeveSpread: 1.15,
      collarDipFrac: 0.08,
      crotchYFrac: 0.34,
      isShorts: rawH / rawW < 1.1,
    };
  }

  const d = imgData.data;

  // 1. Check if background keying is needed (opaque corners -> run BFS exterior flood-fill)
  const borderSamples = [
    [0, 0],
    [rawW - 1, 0],
    [0, rawH - 1],
    [rawW - 1, rawH - 1],
    [Math.floor(rawW / 2), 0],
    [Math.floor(rawW / 2), rawH - 1],
    [0, Math.floor(rawH / 2)],
    [rawW - 1, Math.floor(rawH / 2)],
  ];
  let transparentCorners = 0;
  let br = 0;
  let bg = 0;
  let bb = 0;
  for (const [sx, sy] of borderSamples) {
    const idx = (sy * rawW + sx) * 4;
    if (d[idx + 3] < 24) transparentCorners++;
    br += d[idx];
    bg += d[idx + 1];
    bb += d[idx + 2];
  }

  if (forceKeyBackground || transparentCorners < 4) {
    br /= borderSamples.length;
    bg /= borderSamples.length;
    bb /= borderSamples.length;

    const visited = new Uint8Array(rawW * rawH);
    const queue = new Int32Array(rawW * rawH);
    let head = 0;
    let tail = 0;

    const pushIfBg = (x: number, y: number) => {
      const p = y * rawW + x;
      if (visited[p]) return;
      const idx = p * 4;
      const dist = Math.hypot(d[idx] - br, d[idx + 1] - bg, d[idx + 2] - bb);
      if (dist < 46) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < rawW; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, rawH - 1);
    }
    for (let y = 0; y < rawH; y++) {
      pushIfBg(0, y);
      pushIfBg(rawW - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % rawW;
      const y = (p - x) / rawW;
      const idx = p * 4;
      const dist = Math.hypot(d[idx] - br, d[idx + 1] - bg, d[idx + 2] - bb);
      d[idx + 3] = dist < 28 ? 0 : Math.round(((dist - 28) / 18) * 140);
      if (x > 0) pushIfBg(x - 1, y);
      if (x < rawW - 1) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y < rawH - 1) pushIfBg(x, y + 1);
    }
  }

  // 2. Dense-row & dense-col trimming: eliminates stray 1px pants-edge artifacts at bottom of jacket cutouts
  const rowCounts = new Int32Array(rawH);
  const colCounts = new Int32Array(rawW);
  let maxRowCount = 0;
  let maxColCount = 0;
  for (let y = 0; y < rawH; y++) {
    let rc = 0;
    const rowOff = y * rawW * 4;
    for (let x = 0; x < rawW; x++) {
      if (d[rowOff + x * 4 + 3] > 60) {
        rc++;
        colCounts[x]++;
      }
    }
    rowCounts[y] = rc;
    if (rc > maxRowCount) maxRowCount = rc;
  }
  for (let x = 0; x < rawW; x++) {
    if (colCounts[x] > maxColCount) maxColCount = colCounts[x];
  }

  const rowMinDense = Math.max(4, Math.floor(maxRowCount * 0.14));
  const colMinDense = Math.max(4, Math.floor(maxColCount * 0.08));

  // Find longest contiguous vertical dense span (automatically rejects disconnected bottom fragments!)
  let bestTop = 0;
  let bestBot = rawH - 1;
  let bestLen = 0;
  let curStart = -1;
  let gapAllowance = 0;
  for (let y = 0; y < rawH; y++) {
    if (rowCounts[y] >= rowMinDense) {
      if (curStart === -1) curStart = y;
      gapAllowance = 0;
    } else if (curStart !== -1) {
      gapAllowance++;
      if (gapAllowance > Math.max(4, Math.round(rawH * 0.025))) {
        const end = y - gapAllowance;
        if (end - curStart > bestLen) {
          bestLen = end - curStart;
          bestTop = curStart;
          bestBot = end;
        }
        curStart = -1;
        gapAllowance = 0;
      }
    }
  }
  if (curStart !== -1) {
    const end = rawH - 1 - gapAllowance;
    if (end - curStart > bestLen) {
      bestLen = end - curStart;
      bestTop = curStart;
      bestBot = end;
    }
  }

  let minX = 0;
  let maxX = rawW - 1;
  for (let x = 0; x < rawW; x++) {
    if (colCounts[x] >= colMinDense) {
      minX = x;
      break;
    }
  }
  for (let x = rawW - 1; x >= minX; x--) {
    if (colCounts[x] >= colMinDense) {
      maxX = x;
      break;
    }
  }

  // Slight safe padding (1px) around detected bounds
  const cropX = Math.max(0, minX - 1);
  const cropY = Math.max(0, bestTop - 1);
  const cropW = Math.max(20, Math.min(rawW - cropX, maxX - cropX + 2));
  const cropH = Math.max(20, Math.min(rawH - cropY, bestBot - cropY + 2));

  // 3. Soft 1px alpha defringing (removes harsh dark cutout outline halo!)
  const alphaCopy = new Uint8Array(rawW * rawH);
  for (let i = 0; i < alphaCopy.length; i++) alphaCopy[i] = d[i * 4 + 3];

  for (let y = cropY + 1; y < cropY + cropH - 1; y++) {
    for (let x = cropX + 1; x < cropX + cropW - 1; x++) {
      const p = y * rawW + x;
      const a = alphaCopy[p];
      if (a < 40) continue;
      // Count transparent 4-neighbors
      const tCount =
        (alphaCopy[p - 1] < 35 ? 1 : 0) +
        (alphaCopy[p + 1] < 35 ? 1 : 0) +
        (alphaCopy[p - rawW] < 35 ? 1 : 0) +
        (alphaCopy[p + rawW] < 35 ? 1 : 0);
      if (tCount >= 2) {
        d[p * 4 + 3] = Math.round(a * 0.32);
      } else if (tCount === 1) {
        d[p * 4 + 3] = Math.round(a * 0.72);
      }
    }
  }

  wCtx.putImageData(imgData, 0, 0);

  // Copy cleanly into tight trimmed canvas
  let finalCropH = cropH;

  // 3b. For long pants/jeans cutouts: auto-trim any accidental shoe remnants at the bottom 14%
  // (detects sharp color discontinuity vs thigh/knee pants fabric, e.g. white sneakers under black jeans)
  if (!isUpper && cropH / cropW >= 1.12) {
    let pantR = 0;
    let pantG = 0;
    let pantB = 0;
    let pantN = 0;
    const sampleY0 = cropY + Math.floor(cropH * 0.35);
    const sampleY1 = cropY + Math.floor(cropH * 0.78);
    for (let y = sampleY0; y < sampleY1; y += 2) {
      const rowOff = y * rawW * 4;
      for (let x = cropX; x < cropX + cropW; x += 2) {
        const idx = rowOff + x * 4;
        if (d[idx + 3] > 140) {
          pantR += d[idx];
          pantG += d[idx + 1];
          pantB += d[idx + 2];
          pantN++;
        }
      }
    }
    if (pantN > 40) {
      pantR /= pantN;
      pantG /= pantN;
      pantB /= pantN;

      const scanTop = cropY + Math.floor(cropH * 0.84);
      let trimBottomY = cropY + cropH - 1;
      for (let y = cropY + cropH - 1; y >= scanTop; y--) {
        const rowOff = y * rawW * 4;
        let rowN = 0;
        let mismatchN = 0;
        for (let x = cropX; x < cropX + cropW; x++) {
          const idx = rowOff + x * 4;
          if (d[idx + 3] > 120) {
            rowN++;
            const dist = Math.hypot(d[idx] - pantR, d[idx + 1] - pantG, d[idx + 2] - pantB);
            if (dist > 64) mismatchN++;
          }
        }
        // If > 32% of pixels in this bottom row don't match the pants fabric color -> shoe/floor artifact!
        if (rowN > 0 && mismatchN / rowN > 0.32) {
          trimBottomY = y - 1;
        } else if (rowN > 10) {
          break;
        }
      }
      finalCropH = Math.max(Math.round(cropH * 0.82), trimBottomY - cropY + 1);
    }
  }

  const out = document.createElement('canvas');
  out.width = cropW;
  out.height = finalCropH;
  const oCtx = out.getContext('2d', { willReadFrequently: true });
  if (oCtx) {
    oCtx.drawImage(work, cropX, cropY, cropW, finalCropH, 0, 0, cropW, finalCropH);
  }

  const effH = finalCropH;

  // 4. Measure anatomical sprite profile directly on trimmed canvas
  const outData = oCtx ? oCtx.getImageData(0, 0, cropW, effH).data : null;

  const measureSpanAtY = (yFrac: number): number => {
    if (!outData) return 0.75;
    const y = clamp(Math.round(yFrac * (effH - 1)), 0, effH - 1);
    const rowOff = y * cropW * 4;
    let lx = -1;
    let rx = -1;
    for (let x = 0; x < cropW; x++) {
      if (outData[rowOff + x * 4 + 3] > 80) {
        if (lx === -1) lx = x;
        rx = x;
      }
    }
    return lx === -1 ? 0.72 : Math.max(0.25, (rx - lx + 1) / cropW);
  };

  const shoulderSpanFrac = clamp(measureSpanAtY(0.19), 0.48, 0.92);
  const chestSpanFrac = clamp(measureSpanAtY(0.38), 0.55, 0.98);
  const hemSpanFrac = clamp(measureSpanAtY(0.82), 0.42, 0.96);
  const sleeveSpread = chestSpanFrac / Math.max(0.35, hemSpanFrac);

  // Measure neckline dip along top center column (x = 50%)
  let collarDipFrac = 0.08;
  if (outData && isUpper) {
    const midX = Math.floor(cropW * 0.5);
    let firstOpaqueY = 0;
    for (let y = 0; y < Math.floor(effH * 0.28); y++) {
      if (outData[(y * cropW + midX) * 4 + 3] > 90) {
        firstOpaqueY = y;
        break;
      }
    }
    collarDipFrac = clamp(firstOpaqueY / effH, 0.0, 0.22);

    // If flat-lay shirt still has solid back-neck/label at top-center (y < 4%), gently feather a small curved neck dip
    if (collarDipFrac < 0.035 && oCtx) {
      oCtx.save();
      oCtx.globalCompositeOperation = 'destination-out';
      const neckCx = cropW * 0.5;
      const neckRx = cropW * 0.135;
      const neckRy = effH * 0.058;
      const grad = oCtx.createRadialGradient(neckCx, 0, neckRy * 0.25, neckCx, 0, neckRx);
      grad.addColorStop(0, 'rgba(0,0,0,0.92)');
      grad.addColorStop(0.72, 'rgba(0,0,0,0.55)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      oCtx.fillStyle = grad;
      oCtx.beginPath();
      oCtx.ellipse(neckCx, 0, neckRx, neckRy, 0, 0, Math.PI * 2);
      oCtx.fill();
      oCtx.restore();
      collarDipFrac = 0.055;
    }
  }

  // Measure crotch split point for pants/shorts by scanning upward along x = 50%
  let crotchYFrac = 0.34;
  if (outData && !isUpper) {
    const midX = Math.floor(cropW * 0.5);
    for (let y = Math.floor(effH * 0.92); y >= Math.floor(effH * 0.18); y--) {
      const aCenter =
        outData[(y * cropW + midX) * 4 + 3] +
        outData[(y * cropW + Math.max(0, midX - 2)) * 4 + 3] +
        outData[(y * cropW + Math.min(cropW - 1, midX + 2)) * 4 + 3];
      if (aCenter > 420) {
        crotchYFrac = clamp(y / effH, 0.24, 0.52);
        break;
      }
    }
  }

  const aspect = effH / cropW;
  return {
    canvas: out,
    width: cropW,
    height: effH,
    aspect,
    shoulderSpanFrac,
    chestSpanFrac,
    hemSpanFrac,
    sleeveSpread,
    collarDipFrac,
    crotchYFrac,
    isShorts: !isUpper && aspect < 1.12,
  };
}

/**
 * Samples live ambient luminance on the person's torso/room area so AR clothing
 * adapts exposure smoothly to the room's actual lighting (dim bedroom vs bright daylight).
 */
export function sampleAmbientLightingGain(
  sourceCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pose: FullPoseAnchor
): number {
  try {
    const cx = clamp(Math.round(((pose.leftShoulder.x + pose.rightShoulder.x) / 2) * w), 24, w - 25);
    const cy = clamp(Math.round(((pose.leftShoulder.y + pose.leftHip.y) / 2) * h), 24, h - 25);
    const patch = sourceCtx.getImageData(cx - 20, cy - 20, 40, 40).data;
    let sumLum = 0;
    let count = 0;
    for (let i = 0; i < patch.length; i += 16) {
      sumLum += 0.299 * patch[i] + 0.587 * patch[i + 1] + 0.114 * patch[i + 2];
      count++;
    }
    const avgLum = sumLum / Math.max(1, count); // 0..255 (neutral studio ~145)
    // Gentle gain curve so bright studios stay crisp and dim webcams don't make clothes glow
    return clamp(0.82 + ((avgLum - 90) / 160) * 0.28, 0.78, 1.12);
  } catch {
    return 1.0;
  }
}

/**
 * Draws a single textured triangle using exact 2D affine mapping with 0.75px outward clip expansion
 * to eliminate hairline subpixel seams between mesh triangles.
 */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  sx0: number,
  sy0: number,
  sx1: number,
  sy1: number,
  sx2: number,
  sy2: number,
  dx0: number,
  dy0: number,
  dx1: number,
  dy1: number,
  dx2: number,
  dy2: number
) {
  const denom = sx0 * (sy2 - sy1) - sx1 * sy2 + sx2 * sy1 + (sx1 - sx2) * sy0;
  if (Math.abs(denom) < 1e-4) return;

  const m11 = -(sy0 * (dx2 - dx1) - sy1 * dx2 + sy2 * dx1 + (sy1 - sy2) * dx0) / denom;
  const m12 = (sy1 * dy2 + sy0 * (dy1 - dy2) - sy2 * dy1 + (sy2 - sy1) * dy0) / denom;
  const m21 = (sx0 * (dx2 - dx1) - sx1 * dx2 + sx2 * dx1 + (sx1 - sx2) * dx0) / denom;
  const m22 = -(sx1 * dy2 + sx0 * (dy1 - dy2) - sx2 * dy1 + (sx2 - sx1) * dy0) / denom;
  const dx = (sx0 * (sy2 * dx1 - sy1 * dx2) + sy0 * (sx1 * dx2 - sx2 * dx1) + (sx2 * sy1 - sx1 * sy2) * dx0) / denom;
  const dy = (sx0 * (sy2 * dy1 - sy1 * dy2) + sy0 * (sx1 * dy2 - sx2 * dy1) + (sx2 * sy1 - sx1 * sy2) * dy0) / denom;

  // Expand clip polygon by 0.75px from centroid to completely eliminate inter-triangle seams
  const cx = (dx0 + dx1 + dx2) / 3;
  const cy = (dy0 + dy1 + dy2) / 3;
  const expand = (px: number, py: number) => {
    const vx = px - cx;
    const vy = py - cy;
    const len = Math.hypot(vx, vy) || 1;
    return [px + (vx / len) * 0.85, py + (vy / len) * 0.85];
  };
  const [ex0, ey0] = expand(dx0, dy0);
  const [ex1, ey1] = expand(dx1, dy1);
  const [ex2, ey2] = expand(dx2, dy2);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(m11, m12, m21, m22, dx, dy);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

function drawMeshGrid(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  srcGrid: Vec2[][],
  dstGrid: Vec2[][]
) {
  const rows = srcGrid.length - 1;
  const cols = srcGrid[0].length - 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const s00 = srcGrid[r][c];
      const s10 = srcGrid[r][c + 1];
      const s01 = srcGrid[r + 1][c];
      const s11 = srcGrid[r + 1][c + 1];

      const d00 = dstGrid[r][c];
      const d10 = dstGrid[r][c + 1];
      const d01 = dstGrid[r + 1][c];
      const d11 = dstGrid[r + 1][c + 1];

      drawTexturedTriangle(ctx, img, s00.x, s00.y, s10.x, s10.y, s11.x, s11.y, d00.x, d00.y, d10.x, d10.y, d11.x, d11.y);
      drawTexturedTriangle(ctx, img, s00.x, s00.y, s11.x, s11.y, s01.x, s01.y, d00.x, d00.y, d11.x, d11.y, d01.x, d01.y);
    }
  }
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function signedAngle(a: Vec2, b: Vec2): number {
  return Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
}

function normalize(v: Vec2): Vec2 {
  const l = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / l, y: v.y / l };
}

function rotateAround(p: Vec2, pivot: Vec2, angle: number): Vec2 {
  if (angle === 0) return p;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = p.x - pivot.x;
  const y = p.y - pivot.y;
  return { x: pivot.x + x * c - y * s, y: pivot.y + x * s + y * c };
}

/** Piecewise-bilinear lookup inside the coarse 4x4 body mesh. */
function sampleCoarse(uCols: number[], vRows: number[], grid: Vec2[][], u: number, v: number): Vec2 {
  let i = 0;
  while (i < uCols.length - 2 && u > uCols[i + 1]) i++;
  let j = 0;
  while (j < vRows.length - 2 && v > vRows[j + 1]) j++;
  const s = (u - uCols[i]) / Math.max(1e-6, uCols[i + 1] - uCols[i]);
  const t = (v - vRows[j]) / Math.max(1e-6, vRows[j + 1] - vRows[j]);
  const top = lerpVec(grid[j][i], grid[j][i + 1], s);
  const bot = lerpVec(grid[j + 1][i], grid[j + 1][i + 1], s);
  return lerpVec(top, bot, t);
}

/** A sleeve cut out of the flat-lay sprite, described in sprite pixels. */
interface SleevePart {
  canvas: HTMLCanvasElement;
  /** armhole / shoulder-seam end of the sleeve axis */
  start: Vec2;
  /** cuff end of the sleeve axis */
  end: Vec2;
  halfWidth: number;
}

interface TorsoSide {
  /** shoulder-seam top, armpit, hem corner (sprite px) */
  P0: Vec2;
  P1: Vec2;
  P2: Vec2;
  boundary: (y: number) => number;
}

interface ArticulatedParts {
  torso: HTMLCanvasElement;
  left: SleevePart;
  right: SleevePart;
  short: boolean;
  sideL: TorsoSide;
  sideR: TorsoSide;
}

const partsCache = new WeakMap<PreparedGarmentSprite, ArticulatedParts | null>();

/**
 * Splits a flat-lay top into torso + two sleeves so the sleeves can ride on the real arm bones.
 * The torso keeps a filled-in copy of the fabric that was under each sleeve, so raising an arm
 * never opens a hole in the shirt's side.
 */
function getArticulatedParts(sprite: PreparedGarmentSprite): ArticulatedParts | null {
  if (partsCache.has(sprite)) return partsCache.get(sprite)!;
  let result: ArticulatedParts | null = null;
  try {
    result = buildArticulatedParts(sprite);
  } catch {
    result = null;
  }
  partsCache.set(sprite, result);
  return result;
}

function buildArticulatedParts(sprite: PreparedGarmentSprite): ArticulatedParts | null {
  const W = sprite.width;
  const H = sprite.height;
  const sCtx = sprite.canvas.getContext('2d', { willReadFrequently: true });
  if (!sCtx || W < 40 || H < 40) return null;
  const src = sCtx.getImageData(0, 0, W, H);
  const S = src.data;
  const short = sprite.sleeveSpread > 1.32;
  // Short sleeves barely move with the arm and their flat-lay cut is unreliable: keep them on the torso mesh
  if (short) return null;
  const opaque = (x: number, y: number) => S[(y * W + x) * 4 + 3] > 60;
  const cx = Math.floor(W / 2);

  // Edges of the central opaque run (the run that contains the garment's centre line)
  const runEdge = (y: number, left: boolean): number => {
    const yy = clamp(Math.round(y), 0, H - 1);
    let x = cx;
    if (!opaque(x, yy)) {
      // tolerate a placket gap / neckline at centre
      let found = -1;
      for (let d = 1; d < W * 0.12; d++) {
        const xx = left ? cx - d : cx + d;
        if (xx >= 0 && xx < W && opaque(xx, yy)) {
          found = xx;
          break;
        }
      }
      if (found < 0) return -1;
      x = found;
    }
    if (left) {
      while (x > 0 && opaque(x - 1, yy)) x--;
    } else {
      while (x < W - 1 && opaque(x + 1, yy)) x++;
    }
    return x;
  };

  const sideLine = (left: boolean) => {
    const sign = left ? 1 : -1; // +1 = inward for the left side
    const edge = (y: number) => {
      const e = runEdge(y, left);
      return e < 0 ? -1 : left ? e : W - 1 - e; // distance from the outer image border
    };
    const yTop = H * 0.13;
    const topD = Math.max(0, edge(yTop));
    // Armpit: first row where the central run's edge jumps inward (sleeve separates from torso)
    let armY = -1;
    let armD = -1;
    let minD = topD;
    for (let y = Math.floor(H * 0.16); y < H * 0.7; y++) {
      const d = edge(y);
      if (d < 0) continue;
      if (d - minD > W * 0.03) {
        // must persist a few rows (ignore ragged cut-out edges)
        const d2 = edge(y + 3);
        const d3 = edge(y + 6);
        if (d2 - minD > W * 0.025 && d3 - minD > W * 0.025) {
          armY = y;
          armD = Math.min(d, d2, d3);
          break;
        }
      }
      minD = Math.min(minD, d);
    }
    const hemD0 = edge(H * 0.95);
    const hemD = hemD0 >= 0 ? hemD0 : topD + W * 0.03;
    if (armY < 0) {
      // sleeves lie flush with the torso: assume the classic armhole depth
      armY = H * (short ? 0.3 : 0.26);
      armD = Math.max(topD + W * 0.04, Math.min(hemD, topD + W * 0.1));
    }
    const toX = (d: number) => (left ? d : W - 1 - d);
    const P0 = { x: toX(topD + W * 0.015), y: yTop };
    const P1 = { x: toX(armD), y: armY };
    const P2 = { x: toX(Math.max(hemD, armD - W * 0.04)), y: H - 1 };
    // boundary x at a given row (inward distance), polyline P0 -> P1 -> P2
    const boundary = (y: number) => {
      if (y <= P1.y) return lerp(P0.x, P1.x, clamp((y - P0.y) / Math.max(1, P1.y - P0.y), 0, 1));
      return lerp(P1.x, P2.x, clamp((y - P1.y) / Math.max(1, P2.y - P1.y), 0, 1));
    };
    return { P0, P1, P2, boundary, sign };
  };

  const owner = new Uint8Array(W * H); // 0 torso, 1 left sleeve, 2 right sleeve
  const sides = [sideLine(true), sideLine(false)];
  sides.forEach((sd, k) => {
    const id = k + 1;
    for (let y = Math.ceil(sd.P0.y); y < H; y++) {
      const bx = sd.boundary(y);
      for (let x = 0; x < W; x++) {
        const outside = k === 0 ? x < bx : x > bx;
        if (outside && S[(y * W + x) * 4 + 3] > 6) owner[y * W + x] = id;
      }
    }
  });

  const makeSleeve = (k: number): SleevePart | null => {
    const sd = sides[k];
    const id = k + 1;
    const start = lerpVec(sd.P0, sd.P1, 0.5);
    // farthest sleeve pixels from the armhole = cuff
    let maxD = 0;
    let count = 0;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        if (owner[y * W + x] !== id) continue;
        count++;
        const d = Math.hypot(x - start.x, y - start.y);
        if (d > maxD) maxD = d;
      }
    }
    if (count < 40 || maxD < H * 0.12) return null;
    let ex = 0;
    let ey = 0;
    let en = 0;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        if (owner[y * W + x] !== id) continue;
        if (Math.hypot(x - start.x, y - start.y) < maxD * 0.86) continue;
        ex += x;
        ey += y;
        en++;
      }
    }
    if (!en) return null;
    const end = { x: ex / en, y: ey / en };
    const ax = end.x - start.x;
    const ay = end.y - start.y;
    const L = Math.max(1, Math.hypot(ax, ay));
    let maxN = 0;
    for (let y = 0; y < H; y += 2) {
      for (let x = 0; x < W; x += 2) {
        if (owner[y * W + x] !== id) continue;
        const n = Math.abs((x - start.x) * ay - (y - start.y) * ax) / L;
        if (n > maxN) maxN = n;
      }
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return { canvas: c, start, end, halfWidth: Math.max(W * 0.04, maxN / 1.3) };
  };
  const left = makeSleeve(0);
  const right = makeSleeve(1);
  if (!left || !right) return null;

  const torso = document.createElement('canvas');
  torso.width = W;
  torso.height = H;
  const tCtx = torso.getContext('2d')!;
  const tImg = tCtx.createImageData(W, H);
  const lImg = new ImageData(W, H);
  const rImg = new ImageData(W, H);
  const T = tImg.data;
  for (let i = 0; i < W * H; i++) {
    const o = i * 4;
    const dst = owner[i] === 1 ? lImg.data : owner[i] === 2 ? rImg.data : T;
    dst[o] = S[o];
    dst[o + 1] = S[o + 1];
    dst[o + 2] = S[o + 2];
    dst[o + 3] = S[o + 3];
  }
  // Erode 2px so cut-out halos (dark outlines from product photos) never show mid-body at the sleeve seams
  erodeAlpha(T, W, H, 2);
  erodeAlpha(lImg.data, W, H, 2);
  erodeAlpha(rImg.data, W, H, 2);
  tCtx.putImageData(tImg, 0, 0);
  left.canvas.getContext('2d')!.putImageData(lImg, 0, 0);
  right.canvas.getContext('2d')!.putImageData(rImg, 0, 0);
  return { torso, left, right, short, sideL: sides[0], sideR: sides[1] };
}

function erodeAlpha(px: Uint8ClampedArray, W: number, H: number, passes: number) {
  const a = new Uint8Array(W * H);
  for (let p = 0; p < passes; p++) {
    for (let i = 0; i < W * H; i++) a[i] = px[i * 4 + 3];
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (!a[i]) continue;
        const m = Math.min(a[i - 1], a[i + 1], a[i - W], a[i + W]);
        if (m < a[i]) px[i * 4 + 3] = m;
      }
    }
  }
}

/**
 * Strip mesh mapping a sleeve (sprite axis start->end) onto the real arm polyline
 * (shoulder seam -> elbow -> wrist), bending smoothly at the elbow.
 */
function buildSleeveStrip(
  sl: SleevePart,
  anchor: Vec2,
  elbow: Vec2,
  wrist: Vec2 | null,
  widthScale: number,
  armWidth: number
): { src: Vec2[][]; dst: Vec2[][] } {
  const ax = { x: sl.end.x - sl.start.x, y: sl.end.y - sl.start.y };
  const Ls = Math.max(1, Math.hypot(ax.x, ax.y));
  const aDir = { x: ax.x / Ls, y: ax.y / Ls };
  const aN = { x: -aDir.y, y: aDir.x };

  const upper = { x: elbow.x - anchor.x, y: elbow.y - anchor.y };
  const upperLen = Math.max(4, Math.hypot(upper.x, upper.y));
  const uDir = { x: upper.x / upperLen, y: upper.y / upperLen };
  let fDir = uDir;
  if (wrist) {
    const f = { x: wrist.x - elbow.x, y: wrist.y - elbow.y };
    const fl = Math.hypot(f.x, f.y);
    if (fl > upperLen * 0.25) fDir = { x: f.x / fl, y: f.y / fl };
  }
  // Long sleeves end at the wrist: fit the sleeve length to the real arm, not to the flat-lay
  const foreLen = wrist ? Math.max(upperLen * 0.6, Math.hypot(wrist.x - elbow.x, wrist.y - elbow.y)) : upperLen * 0.95;
  const Ld = (upperLen + foreLen) * 1.04;
  const elbowT = upperLen / Ld;
  void widthScale;
  // taper: generous at the armhole, slimmer toward the cuff (follows the real arm)

  const T = [-0.06, 0.08, 0.2, 0.32, 0.44, 0.54, 0.64, 0.74, 0.86, 1.0, 1.15];
  const N = [-1.4, -0.45, 0.45, 1.4];
  const src: Vec2[][] = [];
  const dst: Vec2[][] = [];
  for (const t of T) {
    const sRow: Vec2[] = [];
    const dRow: Vec2[] = [];
    const along = t * Ld;
    const c = along <= upperLen ? addVec(anchor, scaleVec(uDir, along)) : addVec(elbow, scaleVec(fDir, along - upperLen));
    const k = smoothstep(elbowT - 0.12, elbowT + 0.12, t);
    const dir = normalize({ x: uDir.x * (1 - k) + fDir.x * k, y: uDir.y * (1 - k) + fDir.y * k });
    const nrm = { x: -dir.y, y: dir.x };
    const wScale = (armWidth * lerp(1.12, 0.82, clamp(t, 0, 1))) / sl.halfWidth;
    for (const n of N) {
      const nPx = n * sl.halfWidth;
      sRow.push(addVec(addVec(sl.start, scaleVec(aDir, t * Ls)), scaleVec(aN, nPx)));
      dRow.push(addVec(c, scaleVec(nrm, nPx * wScale)));
    }
    src.push(sRow);
    dst.push(dRow);
  }
  return { src, dst };
}

/**
 * Renders a body-fitted 4x4 Mesh-Warped Upper Garment (Shirts, Polos, Tees, Jackets)
 * with cylindrical 3D torso lighting, collar shadow & subtle elbow-aware sleeve drape.
 */
export function renderMeshWarpedUpper(
  targetCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  sprite: PreparedGarmentSprite,
  pose: FullPoseAnchor,
  w: number,
  h: number,
  opts: ClothRenderOptions
) {
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  const sCtx = scratchCanvas.getContext('2d');
  if (!sCtx) return;
  sCtx.clearRect(0, 0, w, h);

  const off = { x: opts.xOffsetPx, y: opts.yOffsetPx };
  const ls = addVec({ x: pose.leftShoulder.x * w, y: pose.leftShoulder.y * h }, off);
  const rs = addVec({ x: pose.rightShoulder.x * w, y: pose.rightShoulder.y * h }, off);
  const lh = addVec({ x: pose.leftHip.x * w, y: pose.leftHip.y * h }, off);
  const rh = addVec({ x: pose.rightHip.x * w, y: pose.rightHip.y * h }, off);
  const le = addVec({ x: pose.leftElbow.x * w, y: pose.leftElbow.y * h }, off);
  const re = addVec({ x: pose.rightElbow.x * w, y: pose.rightElbow.y * h }, off);

  const shMid = lerpVec(ls, rs, 0.5);
  const hipMid = lerpVec(lh, rh, 0.5);
  const shVec = { x: rs.x - ls.x, y: rs.y - ls.y };
  const shW = Math.max(36, Math.hypot(shVec.x, shVec.y));
  const rx = { x: shVec.x / shW, y: shVec.y / shW };

  const torsoVec = { x: hipMid.x - shMid.x, y: hipMid.y - shMid.y };
  const torsoH = Math.max(shW * 0.95, Math.hypot(torsoVec.x, torsoVec.y));
  const dy = { x: torsoVec.x / torsoH, y: torsoVec.y / torsoH };

  const hipW = Math.max(shW * 0.65, Math.hypot(rh.x - lh.x, rh.y - lh.y));

  // Collar / Neck base lock (directly at real collarbone!)
  const neckPt = addVec(
    { x: pose.neck.x * w, y: pose.neck.y * h },
    { x: off.x, y: off.y - torsoH * 0.04 }
  );

  // Subtle 3D yaw shift when turning sideways
  const yaw = clamp(pose.yawHint || 0, -0.35, 0.35);
  const frontalRatio = shW / Math.max(1, torsoH);
  const turnScale = clamp(frontalRatio / 0.70, 0.72, 1.05);

  // Auto-calibrated outer width based on sprite's measured shoulder span & sleeve spread
  // Silhouette fit: never leave the user's own shoulders peeking out past the garment
  const fitF = opts.silhouetteShoulderHalf
    ? clamp(opts.silhouetteShoulderHalf / (shW * 0.68 * opts.scaleAdj * 1.18), 1, 1.12)
    : 1;
  const bodyShoulderHalf = (shW * 0.68) * opts.scaleAdj * fitF;
  const spriteFullHalf = ((shW * 0.72) / clamp(sprite.shoulderSpanFrac, 0.52, 0.88)) * opts.scaleAdj * Math.max(0.84, turnScale) * (1 + (fitF - 1) * 0.5);
  const shoulderLift = opts.physicalLighting ? -0.04 : 0.03;
  const outerSleeveExtra = Math.max(shW * 0.14, spriteFullHalf - bodyShoulderHalf);

  // Slight elbow-follow blend so sleeves track gently when arms move slightly outward
  const articulated = !!opts.articulatedSleeves;
  const leftArmOut = articulated ? 0 : clamp(((ls.x - le.x) * rx.x + (ls.y - le.y) * rx.y) / shW, -0.08, 0.30);
  const rightArmOut = articulated ? 0 : clamp(((re.x - rs.x) * rx.x + (re.y - rs.y) * rx.y) / shW, -0.08, 0.30);

  // Vertical target anchors from collar -> chest -> waist -> bottom hem
  const collarTopYOffset = -torsoH * (0.04 + sprite.collarDipFrac * 0.42);
  const hemExtension = opts.tuckMode === 'tucked' ? torsoH * 0.03 : torsoH * 0.23;
  const hemCenter = addVec(hipMid, scaleVec(dy, hemExtension * opts.scaleAdj));

  // Hip half-width & hem half-width (natural taper for tucked, relaxed drape for untucked)
  const waistHalf = Math.max(hipW * 0.64, shW * 0.48) * opts.scaleAdj;
  const hemOuterHalf =
    opts.tuckMode === 'tucked'
      ? waistHalf * 1.06
      : Math.max(
          waistHalf * 1.18,
          spriteFullHalf * clamp(sprite.hemSpanFrac / sprite.chestSpanFrac, 0.68, 0.98),
          // boxy tees: hem never narrower than the body (no "poncho" flare)
          opts.physicalLighting ? bodyShoulderHalf * 1.02 : 0
        );

  // Source UV coordinates (4 cols x 4 rows)
  const sw = sprite.width;
  const sh = sprite.height;
  const uCols = [0, 0.22, 0.78, 1.0];
  const vRows = [0, 0.22, 0.60, 1.0];
  const srcGrid: Vec2[][] = vRows.map((v) => uCols.map((u) => ({ x: u * sw, y: v * sh })));

  // Destination body-hugging 4x4 vertices (with natural downward trapezius-to-deltoid shoulder slope!)
  const row0Mid = addVec(neckPt, scaleVec(dy, collarTopYOffset));
  const row1Mid = addVec(shMid, scaleVec(dy, torsoH * 0.20));
  const row2Mid = lerpVec(shMid, hipMid, 0.66);
  const row3Mid = hemCenter;

  // Yaw asymmetry factor: side closer to camera slightly wider, far side slightly narrower
  const leftScale = 1 + yaw * 0.28;
  const rightScale = 1 - yaw * 0.28;

  const dstGrid: Vec2[][] = [
    // Row 0: Collar / Trapezius — outer corners slope gently DOWN to match natural human shoulders (zero sharp corner flares!)
    [
      addVec(addVec(shMid, scaleVec(rx, -(bodyShoulderHalf + outerSleeveExtra * 0.74) * leftScale)), scaleVec(dy, torsoH * shoulderLift)),
      addVec(row0Mid, scaleVec(rx, -bodyShoulderHalf * 0.64 * leftScale)),
      addVec(row0Mid, scaleVec(rx, bodyShoulderHalf * 0.64 * rightScale)),
      addVec(addVec(shMid, scaleVec(rx, (bodyShoulderHalf + outerSleeveExtra * 0.74) * rightScale)), scaleVec(dy, torsoH * shoulderLift)),
    ],
    // Row 1: Upper chest / Deltoids / Upper sleeve
    [
      addVec(row1Mid, scaleVec(rx, -(bodyShoulderHalf + outerSleeveExtra * (1.02 + leftArmOut * 0.50)) * leftScale)),
      addVec(row1Mid, scaleVec(rx, -bodyShoulderHalf * 0.88 * leftScale)),
      addVec(row1Mid, scaleVec(rx, bodyShoulderHalf * 0.88 * rightScale)),
      addVec(row1Mid, scaleVec(rx, (bodyShoulderHalf + outerSleeveExtra * (1.02 + rightArmOut * 0.50)) * rightScale)),
    ],
    // Row 2: Mid-torso / Natural waist taper & sleeve drop
    [
      addVec(row2Mid, scaleVec(rx, -(waistHalf + outerSleeveExtra * (0.86 + leftArmOut * 0.48)) * leftScale)),
      addVec(row2Mid, scaleVec(rx, -waistHalf * 0.86 * leftScale)),
      addVec(row2Mid, scaleVec(rx, waistHalf * 0.86 * rightScale)),
      addVec(row2Mid, scaleVec(rx, (waistHalf + outerSleeveExtra * (0.86 + rightArmOut * 0.48)) * rightScale)),
    ],
    // Row 3: Bottom hem (tracks hip angle!)
    [
      addVec(row3Mid, scaleVec(rx, -hemOuterHalf * leftScale)),
      addVec(row3Mid, scaleVec(rx, -waistHalf * 0.68 * leftScale)),
      addVec(row3Mid, scaleVec(rx, waistHalf * 0.68 * rightScale)),
      addVec(row3Mid, scaleVec(rx, hemOuterHalf * rightScale)),
    ],
  ];

  // Render warped garment mesh into clean scratch buffer
  sCtx.save();
  if (!opts.physicalLighting && Math.abs(opts.ambientGain - 1) > 0.03) {
    sCtx.filter = `brightness(${opts.ambientGain.toFixed(2)}) contrast(1.03)`;
  }
  const parts = articulated ? getArticulatedParts(sprite) : null;
  if (parts) {
    // ---- Torso fitted to the real shoulder line (sleeves are rendered separately on the arms)
    const vS = clamp(Math.max(parts.sideL.P0.y, parts.sideR.P0.y) / sh, 0.06, 0.3);
    const vM = 0.56;
    // outer shoulder surface sits well past the joint; widen further to the measured silhouette
    const shoulderHalf = Math.max(
      shW * 0.7 * opts.scaleAdj,
      Math.min(shW * 1.0, (opts.silhouetteShoulderHalf || 0) * 1.03)
    );
    const shoulderC = addVec(shMid, scaleVec(dy, -torsoH * 0.09));
    const hemC = hemCenter;
    const hemHalf =
      opts.tuckMode === 'tucked'
        ? Math.max(hipW * 0.62, shW * 0.5) * opts.scaleAdj
        : Math.max(hipW * 0.7, shoulderHalf * 0.86);
    const kv = Math.hypot(hemC.x - shoulderC.x, hemC.y - shoulderC.y) / Math.max(1, (1 - vS) * sh);
    const rowCenters = [
      addVec(shoulderC, scaleVec(dy, -vS * sh * kv)),
      shoulderC,
      lerpVec(shoulderC, hemC, (vM - vS) / (1 - vS)),
      hemC,
    ];
    // row 0 narrower => natural trapezius slope instead of square 'epaulette' corners
    const rowHalves = [shoulderHalf * 0.8, shoulderHalf, lerp(shoulderHalf, hemHalf, 0.62) * 0.97, hemHalf];
    const rowsV = [0, vS, vM, 1];
    const cols = [0, 0.3, 0.7, 1];
    const tSrc: Vec2[][] = rowsV.map((v) => {
      const y = v * sh;
      const yy = Math.max(y, parts.sideL.P0.y);
      const bl = parts.sideL.boundary(yy);
      const br = parts.sideR.boundary(Math.max(y, parts.sideR.P0.y));
      return cols.map((c) => ({ x: lerp(bl, br, c), y }));
    });
    const tDst: Vec2[][] = rowsV.map((_, r) =>
      cols.map((c) => {
        const side = c < 0.5 ? leftScale : rightScale;
        return addVec(rowCenters[r], scaleVec(rx, rowHalves[r] * (2 * c - 1) * side));
      })
    );
    drawMeshGrid(sCtx, parts.torso, tSrc, tDst);

    // ---- Sleeves ride on the arm bones (shoulder -> elbow -> wrist)
    const spriteShoulderW = Math.max(1, parts.sideR.boundary(vS * sh) - parts.sideL.boundary(vS * sh));
    const kx = (shoulderHalf * 2) / spriteShoulderW;
    const toPx = (p: Vec2 | undefined) => (p ? addVec({ x: p.x * w, y: p.y * h }, off) : null);
    for (const [part, joint, elbow, wrist, sgn] of [
      [parts.left, ls, le, toPx(pose.leftWrist), -1],
      [parts.right, rs, re, toPx(pose.rightWrist), 1],
    ] as Array<[SleevePart, Vec2, Vec2, Vec2 | null, number]>) {
      // armhole centre sits just outside the shoulder joint
      const anchor = addVec(addVec(joint, scaleVec(rx, sgn * shW * 0.1)), scaleVec(dy, -torsoH * 0.01));
      const strip = buildSleeveStrip(part, anchor, elbow, wrist, kx, shW * 0.17 * opts.scaleAdj);
      drawMeshGrid(sCtx, part.canvas, strip.src, strip.dst);
    }
  } else {
    drawMeshGrid(sCtx, sprite.canvas, srcGrid, dstGrid);
  }
  sCtx.restore();

  if (opts.physicalLighting) {
    targetCtx.drawImage(scratchCanvas, 0, 0);
    return;
  }

  // Apply realistic 3D cylindrical torso drape shading & subtle under-collar ambient occlusion strictly inside garment alpha
  sCtx.save();
  sCtx.globalCompositeOperation = 'source-atop';

  // Horizontal cylindrical body wrap gradient (bright chest center, gentle shadow along ribs)
  const cylLeft = addVec(row1Mid, scaleVec(rx, -spriteFullHalf * 1.05));
  const cylRight = addVec(row1Mid, scaleVec(rx, spriteFullHalf * 1.05));
  const cylGrad = sCtx.createLinearGradient(cylLeft.x, cylLeft.y, cylRight.x, cylRight.y);
  cylGrad.addColorStop(0.0, 'rgba(18, 22, 34, 0.22)');
  cylGrad.addColorStop(0.22, 'rgba(18, 22, 34, 0.05)');
  cylGrad.addColorStop(0.50, 'rgba(255, 255, 255, 0.08)');
  cylGrad.addColorStop(0.78, 'rgba(18, 22, 34, 0.05)');
  cylGrad.addColorStop(1.0, 'rgba(18, 22, 34, 0.22)');
  sCtx.fillStyle = cylGrad;
  sCtx.fillRect(0, 0, w, h);

  // Subtle vertical under-collar & bottom hem depth falloff
  const vGrad = sCtx.createLinearGradient(row0Mid.x, row0Mid.y, row3Mid.x, row3Mid.y);
  vGrad.addColorStop(0.0, 'rgba(18, 22, 34, 0.14)');
  vGrad.addColorStop(0.14, 'rgba(0, 0, 0, 0)');
  vGrad.addColorStop(0.86, 'rgba(0, 0, 0, 0)');
  vGrad.addColorStop(1.0, 'rgba(18, 22, 34, 0.16)');
  sCtx.fillStyle = vGrad;
  sCtx.fillRect(0, 0, w, h);
  sCtx.restore();

  // Composite with realistic subtle cast shadow onto body
  targetCtx.save();
  targetCtx.shadowColor = 'rgba(18, 22, 34, 0.22)';
  targetCtx.shadowBlur = 14;
  targetCtx.shadowOffsetY = 5;
  targetCtx.drawImage(scratchCanvas, 0, 0);
  targetCtx.restore();
}

/**
 * Renders an Articulated Split-Leg Mesh-Warped Lower Garment (Jeans, Trousers, Chinos, Shorts)
 * where the Left Leg and Right Leg track the user's real left & right knees and ankles independently!
 */
export function renderMeshWarpedLower(
  targetCtx: CanvasRenderingContext2D,
  scratchCanvas: HTMLCanvasElement,
  sprite: PreparedGarmentSprite,
  pose: FullPoseAnchor,
  w: number,
  h: number,
  opts: ClothRenderOptions
) {
  if (scratchCanvas.width !== w || scratchCanvas.height !== h) {
    scratchCanvas.width = w;
    scratchCanvas.height = h;
  }
  const sCtx = scratchCanvas.getContext('2d');
  if (!sCtx) return;
  sCtx.clearRect(0, 0, w, h);

  const off = { x: opts.xOffsetPx, y: opts.yOffsetPx };
  const ls = addVec({ x: pose.leftShoulder.x * w, y: pose.leftShoulder.y * h }, off);
  const rs = addVec({ x: pose.rightShoulder.x * w, y: pose.rightShoulder.y * h }, off);
  const lh = addVec({ x: pose.leftHip.x * w, y: pose.leftHip.y * h }, off);
  const rh = addVec({ x: pose.rightHip.x * w, y: pose.rightHip.y * h }, off);
  const lk = addVec({ x: pose.leftKnee.x * w, y: pose.leftKnee.y * h }, off);
  const rk = addVec({ x: pose.rightKnee.x * w, y: pose.rightKnee.y * h }, off);
  const la = addVec({ x: pose.leftAnkle.x * w, y: pose.leftAnkle.y * h }, off);
  const ra = addVec({ x: pose.rightAnkle.x * w, y: pose.rightAnkle.y * h }, off);

  const shMid = lerpVec(ls, rs, 0.5);
  const hipMid = lerpVec(lh, rh, 0.5);
  const torsoH = Math.max(48, Math.hypot(hipMid.x - shMid.x, hipMid.y - shMid.y));
  const hipVec = { x: rh.x - lh.x, y: rh.y - lh.y };
  const hipW = Math.max(36, Math.hypot(hipVec.x, hipVec.y));
  const rx = { x: hipVec.x / hipW, y: hipVec.y / hipW };
  const dy = { x: -rx.y, y: rx.x }; // perpendicular down from hip line

  const waistYShift = -torsoH * 0.05;
  const waistHalf = hipW * 0.72 * opts.scaleAdj;
  const pelvisHalf = hipW * 0.77 * opts.scaleAdj;
  const kneeHalf = hipW * 0.40 * opts.scaleAdj;
  const cuffHalf = hipW * 0.32 * opts.scaleAdj;

  // Pelvis/crotch center below hipMid
  const legAvgLen = Math.max(torsoH * 1.1, ((la.y - lh.y) + (ra.y - rh.y)) * 0.5);
  const crotchCenter = addVec(hipMid, scaleVec(dy, legAvgLen * (sprite.isShorts ? 0.24 : 0.20)));

  // For shorts, end right above knees; for long pants, track all the way to ankles
  const leftEnd = sprite.isShorts ? lerpVec(lh, lk, 0.80) : addVec(la, scaleVec(dy, legAvgLen * 0.03));
  const rightEnd = sprite.isShorts ? lerpVec(rh, rk, 0.80) : addVec(ra, scaleVec(dy, legAvgLen * 0.03));
  const leftMid = sprite.isShorts ? lerpVec(lh, leftEnd, 0.55) : lk;
  const rightMid = sprite.isShorts ? lerpVec(rh, rightEnd, 0.55) : rk;

  const sw = sprite.width;
  const sh = sprite.height;
  const vCrotch = clamp(sprite.crotchYFrac, 0.22, 0.48);
  const vKnee = lerp(vCrotch, 1.0, 0.48);

  // Split into 2 articulated leg strips sharing the waistband & crotch center!
  const leftSrc: Vec2[][] = [
    [{ x: 0, y: 0 }, { x: sw * 0.5, y: 0 }],
    [{ x: 0, y: sh * vCrotch }, { x: sw * 0.5, y: sh * vCrotch }],
    [{ x: 0, y: sh * vKnee }, { x: sw * 0.5, y: sh * vKnee }],
    [{ x: 0, y: sh }, { x: sw * 0.5, y: sh }],
  ];

  const rightSrc: Vec2[][] = [
    [{ x: sw * 0.5, y: 0 }, { x: sw, y: 0 }],
    [{ x: sw * 0.5, y: sh * vCrotch }, { x: sw, y: sh * vCrotch }],
    [{ x: sw * 0.5, y: sh * vKnee }, { x: sw, y: sh * vKnee }],
    [{ x: sw * 0.5, y: sh }, { x: sw, y: sh }],
  ];

  const waistCenter = addVec(hipMid, scaleVec(dy, waistYShift));
  const leftHipOuter = addVec(waistCenter, scaleVec(rx, -waistHalf));
  const rightHipOuter = addVec(waistCenter, scaleVec(rx, waistHalf));
  const leftPelvisOuter = addVec(crotchCenter, scaleVec(rx, -pelvisHalf));
  const rightPelvisOuter = addVec(crotchCenter, scaleVec(rx, pelvisHalf));

  const leftDst: Vec2[][] = [
    [leftHipOuter, waistCenter],
    [leftPelvisOuter, crotchCenter],
    [addVec(leftMid, scaleVec(rx, -kneeHalf)), addVec(leftMid, scaleVec(rx, kneeHalf * 0.85))],
    [addVec(leftEnd, scaleVec(rx, -cuffHalf)), addVec(leftEnd, scaleVec(rx, cuffHalf * 0.85))],
  ];

  const rightDst: Vec2[][] = [
    [waistCenter, rightHipOuter],
    [crotchCenter, rightPelvisOuter],
    [addVec(rightMid, scaleVec(rx, -kneeHalf * 0.85)), addVec(rightMid, scaleVec(rx, kneeHalf))],
    [addVec(rightEnd, scaleVec(rx, -cuffHalf * 0.85)), addVec(rightEnd, scaleVec(rx, cuffHalf))],
  ];

  sCtx.save();
  if (!opts.physicalLighting && Math.abs(opts.ambientGain - 1) > 0.03) {
    sCtx.filter = `brightness(${opts.ambientGain.toFixed(2)}) contrast(1.03)`;
  }
  drawMeshGrid(sCtx, sprite.canvas, leftSrc, leftDst);
  drawMeshGrid(sCtx, sprite.canvas, rightSrc, rightDst);
  sCtx.restore();

  if (opts.physicalLighting) {
    targetCtx.drawImage(scratchCanvas, 0, 0);
    return;
  }

  // Subtle 3D leg shading & waistband shadow
  sCtx.save();
  sCtx.globalCompositeOperation = 'source-atop';
  const cylGrad = sCtx.createLinearGradient(leftPelvisOuter.x, leftPelvisOuter.y, rightPelvisOuter.x, rightPelvisOuter.y);
  cylGrad.addColorStop(0.0, 'rgba(18, 22, 34, 0.20)');
  cylGrad.addColorStop(0.25, 'rgba(255, 255, 255, 0.05)');
  cylGrad.addColorStop(0.50, 'rgba(18, 22, 34, 0.14)');
  cylGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.05)');
  cylGrad.addColorStop(1.0, 'rgba(18, 22, 34, 0.20)');
  sCtx.fillStyle = cylGrad;
  sCtx.fillRect(0, 0, w, h);
  sCtx.restore();

  targetCtx.save();
  targetCtx.shadowColor = 'rgba(18, 22, 34, 0.18)';
  targetCtx.shadowBlur = 10;
  targetCtx.drawImage(scratchCanvas, 0, 0);
  targetCtx.restore();
}

