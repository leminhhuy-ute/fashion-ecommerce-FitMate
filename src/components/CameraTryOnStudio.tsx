import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Camera,
  CameraOff,
  Upload,
  Download,
  Image as ImageIcon,
  Wand2,
  Video,
  Square,
  FlipHorizontal,
  SwitchCamera,
  Link2,
  X,
  Check,
  Sparkles,
  RefreshCw,
  Columns2,
  RotateCcw,
  Timer,
  PictureInPicture2,
  Maximize2,
  Minimize2,
  Layers,
} from 'lucide-react';
import type { Product, ClosetItem, FittingSelection } from '../types';
import { api } from '../lib/api';
import {
  type FullPoseAnchor,
  type PreparedGarmentSprite,
  prepareGarmentSprite,
  sampleAmbientLightingGain,
  renderMeshWarpedUpper,
  renderMeshWarpedLower,
} from '../lib/arClothEngine';
import {
  type BodyMask,
  type MediaPlacement,
  RealisticGarmentCompositor,
  createBodySegmenter,
  createPoseLandmarker,
  readCategoryMask,
  measureShoulderHalfWidth,
} from '../lib/arLiveCompositor';

interface CameraTryOnStudioProps {
  selection: FittingSelection;
  activeGarment: Product | ClosetItem | null;
  quickProducts?: Product[];
  onQuickSelectProduct?: (product: Product) => void;
  onSendSnapshotToAi?: (photoDataUrl: string) => void;
}

interface CustomExternalGarment {
  slot: 'upper' | 'lower';
  name: string;
  src: string;
}

// Pixel-calibrated anatomical anchors matching public/images/model-studio-male.jpg (645x860) & female.jpg (692x860)
const PHOTO_MODELS: Array<{
  id: 'male' | 'female';
  label: string;
  src: string;
  anchor: FullPoseAnchor;
}> = [
  {
    id: 'male',
    label: 'Mẫu Nam (1m76)',
    src: '/images/model-studio-male.jpg',
    anchor: {
      nose: { x: 0.470, y: 0.105 },
      neck: { x: 0.490, y: 0.168 },
      leftShoulder: { x: 0.352, y: 0.212 },
      rightShoulder: { x: 0.642, y: 0.208 },
      leftElbow: { x: 0.325, y: 0.355 },
      rightElbow: { x: 0.675, y: 0.360 },
      leftHip: { x: 0.372, y: 0.432 },
      rightHip: { x: 0.612, y: 0.428 },
      leftKnee: { x: 0.422, y: 0.665 },
      rightKnee: { x: 0.590, y: 0.665 },
      leftAnkle: { x: 0.460, y: 0.892 },
      rightAnkle: { x: 0.548, y: 0.868 },
      // measured with MediaPipe on the studio photo (hands in pockets)
      leftWrist: { x: 0.365, y: 0.456 },
      rightWrist: { x: 0.638, y: 0.507 },
      yawHint: 0,
      detected: true,
      confidence: 0.99,
    },
  },
  {
    id: 'female',
    label: 'Mẫu Nữ (1m64)',
    src: '/images/model-studio-female.jpg',
    anchor: {
      nose: { x: 0.542, y: 0.125 },
      neck: { x: 0.538, y: 0.190 },
      leftShoulder: { x: 0.422, y: 0.222 },
      rightShoulder: { x: 0.635, y: 0.228 },
      leftElbow: { x: 0.395, y: 0.355 },
      rightElbow: { x: 0.678, y: 0.365 },
      leftHip: { x: 0.425, y: 0.428 },
      rightHip: { x: 0.625, y: 0.432 },
      leftKnee: { x: 0.452, y: 0.675 },
      rightKnee: { x: 0.578, y: 0.675 },
      leftAnkle: { x: 0.455, y: 0.922 },
      rightAnkle: { x: 0.568, y: 0.922 },
      yawHint: 0,
      detected: true,
      confidence: 0.99,
    },
  },
];

function getCutoutUrl(garment: Product | ClosetItem | null): string | null {
  if (!garment?.image) return null;
  if (garment.image.startsWith('/images/catalog/') && garment.image.endsWith('.jpg')) {
    return garment.image.replace('/images/catalog/', '/images/cutouts/').replace('.jpg', '.png');
  }
  return null;
}

function drawBodyFramingGuide(ctx: CanvasRenderingContext2D, w: number, h: number, locked: boolean) {
  if (locked) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.14, w * 0.082, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w * 0.27, h * 0.25);
  ctx.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.73, h * 0.25);
  ctx.lineTo(w * 0.66, h * 0.63);
  ctx.lineTo(w * 0.34, h * 0.63);
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(20, 23, 34, 0.78)';
  ctx.beginPath();
  ctx.roundRect(w * 0.14, h * 0.68, w * 0.72, 34, 17);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Đứng cách camera ~1,2m để khóa vai, hông & chân', w * 0.5, h * 0.68 + 21);
  ctx.restore();
}

function drawPoseSkeleton(ctx: CanvasRenderingContext2D, anchor: FullPoseAnchor, w: number, h: number) {
  const torsoPts = [anchor.leftShoulder, anchor.rightShoulder, anchor.rightHip, anchor.leftHip];
  const segments: Array<[typeof anchor.neck, typeof anchor.neck]> = [
    [anchor.neck, anchor.leftShoulder],
    [anchor.neck, anchor.rightShoulder],
    [anchor.leftShoulder, anchor.leftElbow],
    [anchor.rightShoulder, anchor.rightElbow],
    [anchor.leftHip, anchor.leftKnee],
    [anchor.leftKnee, anchor.leftAnkle],
    [anchor.rightHip, anchor.rightKnee],
    [anchor.rightKnee, anchor.rightAnkle],
  ];

  ctx.save();
  ctx.strokeStyle = 'rgba(47, 69, 197, 0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  torsoPts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x * w, p.y * h);
    else ctx.lineTo(p.x * w, p.y * h);
  });
  ctx.closePath();
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(47, 69, 197, 0.65)';
  for (const [a, b] of segments) {
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }

  const allNodes = [
    anchor.neck,
    anchor.leftShoulder,
    anchor.rightShoulder,
    anchor.leftElbow,
    anchor.rightElbow,
    anchor.leftHip,
    anchor.rightHip,
    anchor.leftKnee,
    anchor.rightKnee,
    anchor.leftAnkle,
    anchor.rightAnkle,
  ];
  for (const p of allNodes) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2F45C5';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function extractPoseFromLandmarks(
  lm: any[],
  mapX: (nx: number) => number,
  mapY: (ny: number) => number,
  mirror: boolean
): FullPoseAnchor | null {
  if (!lm || !lm[11] || !lm[12] || !lm[23] || !lm[24]) return null;
  const vis = Math.min(
    lm[11].visibility ?? 1,
    lm[12].visibility ?? 1,
    lm[23].visibility ?? 0.85,
    lm[24].visibility ?? 0.85
  );
  if (vis < 0.35) return null;

  const lSh = mirror ? lm[12] : lm[11];
  const rSh = mirror ? lm[11] : lm[12];
  const lEl = mirror ? lm[14] : lm[13];
  const rEl = mirror ? lm[13] : lm[14];
  const lHp = mirror ? lm[24] : lm[23];
  const rHp = mirror ? lm[23] : lm[24];
  const lKn = mirror ? lm[26] : lm[25];
  const rKn = mirror ? lm[25] : lm[26];
  const lAn = mirror ? lm[28] : lm[27];
  const rAn = mirror ? lm[27] : lm[28];
  const lWr = mirror ? lm[16] : lm[15];
  const rWr = mirror ? lm[15] : lm[16];
  const noseLm = lm[0];

  const ls = { x: mapX(lSh.x), y: mapY(lSh.y) };
  const rs = { x: mapX(rSh.x), y: mapY(rSh.y) };
  const lh = { x: mapX(lHp.x), y: mapY(lHp.y) };
  const rh = { x: mapX(rHp.x), y: mapY(rHp.y) };
  const shMid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 };
  const hipMid = { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 };
  const torsoH = Math.max(0.14, Math.hypot(hipMid.x - shMid.x, hipMid.y - shMid.y));
  const nose = noseLm ? { x: mapX(noseLm.x), y: mapY(noseLm.y) } : { x: shMid.x, y: shMid.y - torsoH * 0.42 };
  const neck = {
    x: shMid.x * 0.78 + nose.x * 0.22,
    y: Math.min(shMid.y - torsoH * 0.12, nose.y + (shMid.y - nose.y) * 0.62),
  };

  // Fallback lower-body estimates when webcam only frames waist-up (keeps trousers anchored neatly!)
  const lk =
    lKn && (lKn.visibility ?? 0) > 0.35
      ? { x: mapX(lKn.x), y: mapY(lKn.y) }
      : { x: lh.x + (rh.x - lh.x) * 0.1, y: lh.y + torsoH * 0.92 };
  const rk =
    rKn && (rKn.visibility ?? 0) > 0.35
      ? { x: mapX(rKn.x), y: mapY(rKn.y) }
      : { x: rh.x - (rh.x - lh.x) * 0.1, y: rh.y + torsoH * 0.92 };
  const la =
    lAn && (lAn.visibility ?? 0) > 0.3
      ? { x: mapX(lAn.x), y: mapY(lAn.y) }
      : { x: lk.x, y: lk.y + torsoH * 0.95 };
  const ra =
    rAn && (rAn.visibility ?? 0) > 0.3
      ? { x: mapX(rAn.x), y: mapY(rAn.y) }
      : { x: rk.x, y: rk.y + torsoH * 0.95 };

  const le =
    lEl && (lEl.visibility ?? 0) > 0.12
      ? { x: mapX(lEl.x), y: mapY(lEl.y) }
      : { x: ls.x - torsoH * 0.16, y: ls.y + torsoH * 0.55 };
  const re =
    rEl && (rEl.visibility ?? 0) > 0.12
      ? { x: mapX(rEl.x), y: mapY(rEl.y) }
      : { x: rs.x + torsoH * 0.16, y: rs.y + torsoH * 0.55 };

  const lw = lWr && (lWr.visibility ?? 0) > 0.25 ? { x: mapX(lWr.x), y: mapY(lWr.y) } : undefined;
  const rw = rWr && (rWr.visibility ?? 0) > 0.25 ? { x: mapX(rWr.x), y: mapY(rWr.y) } : undefined;

  const zDiff = (rSh.z ?? 0) - (lSh.z ?? 0);
  const yawHint = Math.max(-0.35, Math.min(0.35, zDiff * 1.4));

  // Always use SCREEN-left/right semantics (same as the studio photo anchors), whatever the
  // camera mirroring is — otherwise the garment is drawn flipped (mirrored prints & pockets).
  if (ls.x > rs.x) {
    return {
      nose,
      neck,
      leftShoulder: rs,
      rightShoulder: ls,
      leftElbow: re,
      rightElbow: le,
      leftHip: rh,
      rightHip: lh,
      leftKnee: rk,
      rightKnee: lk,
      leftAnkle: ra,
      rightAnkle: la,
      leftWrist: rw,
      rightWrist: lw,
      yawHint: -yawHint,
      detected: true,
      confidence: vis,
    };
  }

  return {
    nose,
    neck,
    leftShoulder: ls,
    rightShoulder: rs,
    leftElbow: le,
    rightElbow: re,
    leftHip: lh,
    rightHip: rh,
    leftKnee: lk,
    rightKnee: rk,
    leftAnkle: la,
    rightAnkle: ra,
    leftWrist: lw,
    rightWrist: rw,
    yawHint,
    detected: true,
    confidence: vis,
  };
}

/**
 * One-Euro filter over every pose joint: rock-steady while the user holds still,
 * near-zero lag when they move fast (the garment "sticks" to the body like in Anywear).
 */
type PointKey =
  | 'nose' | 'neck' | 'leftShoulder' | 'rightShoulder' | 'leftElbow' | 'rightElbow'
  | 'leftHip' | 'rightHip' | 'leftKnee' | 'rightKnee' | 'leftAnkle' | 'rightAnkle'
  | 'leftWrist' | 'rightWrist';
const POSE_POINT_KEYS: PointKey[] = [
  'nose', 'neck', 'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow',
  'leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
  'leftWrist', 'rightWrist',
];

class OneEuro {
  private x: number | null = null;
  private dx = 0;
  constructor(private minCutoff = 1.6, private beta = 9, private dCutoff = 1.2) {}
  private alpha(cutoff: number, dt: number) {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }
  filter(v: number, dt: number) {
    if (this.x === null) {
      this.x = v;
      return v;
    }
    const rawDx = (v - this.x) / dt;
    this.dx += this.alpha(this.dCutoff, dt) * (rawDx - this.dx);
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += this.alpha(cutoff, dt) * (v - this.x);
    return this.x;
  }
  reset() {
    this.x = null;
    this.dx = 0;
  }
}

class PoseSmoother {
  private filters = new Map<string, OneEuro>();
  private last = 0;
  private yaw = new OneEuro(1.0, 2);

  private f(key: string) {
    let e = this.filters.get(key);
    if (!e) {
      e = new OneEuro();
      this.filters.set(key, e);
    }
    return e;
  }

  reset() {
    this.filters.forEach((f) => f.reset());
    this.yaw.reset();
    this.last = 0;
  }

  apply(target: FullPoseAnchor, now: number): FullPoseAnchor {
    const dt = this.last ? Math.min(0.1, Math.max(0.008, (now - this.last) / 1000)) : 1 / 30;
    this.last = now;
    const out: FullPoseAnchor = { ...target };
    for (const k of POSE_POINT_KEYS) {
      const p = target[k];
      if (!p) {
        this.f(k + 'x').reset();
        this.f(k + 'y').reset();
        continue;
      }
      out[k] = { x: this.f(k + 'x').filter(p.x, dt), y: this.f(k + 'y').filter(p.y, dt) };
    }
    out.yawHint = this.yaw.filter(target.yawHint, dt);
    return out;
  }
}

function coverFit(srcW: number, srcH: number, w: number, h: number) {
  const srcRatio = srcW / Math.max(1, srcH);
  const canvasRatio = w / h;
  let dw = w;
  let dh = h;
  let dx = 0;
  let dy = 0;
  if (srcRatio > canvasRatio) {
    dw = h * srcRatio;
    dx = (w - dw) / 2;
  } else {
    dh = w / srcRatio;
    dy = (h - dh) / 2;
  }
  return { dx, dy, dw, dh };
}

const REVEAL_MS = 950;

/**
 * FitMate Live AR Mesh-Warp Camera Studio (Anywear-Grade)
 * - 4x4 Piecewise Affine Mesh Warping for tops/outerwear + Split-Leg Articulated Mesh for pants/shorts
 * - Auto-trimming, soft defringing, auto-neckline carving & cylindrical 3D drape + live room lighting adaptation
 * - Auto Pose Detection on BOTH live webcam AND uploaded personal photos
 * - Live Before/After Split Curtain, Untucked/Tucked toggle, Drag-to-Nudge, 3s Timer & .webm Video Recording
 */
export default function CameraTryOnStudio({
  selection,
  activeGarment,
  quickProducts = [],
  onQuickSelectProduct,
  onSendSnapshotToAi,
}: CameraTryOnStudioProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchClothRef = useRef<HTMLCanvasElement | null>(null);
  const dressedFrameRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<any>(null);
  const imageLandmarkerRef = useRef<any>(null);
  const segmenterRef = useRef<any>(null);
  const imageSegmenterRef = useRef<any>(null);
  const liveMaskRef = useRef<BodyMask | null>(null);
  const photoMaskRef = useRef<{ src: string; mask: BodyMask | null } | null>(null);
  const compositorRef = useRef<RealisticGarmentCompositor | null>(null);
  const garmentLayerRef = useRef<HTMLCanvasElement | null>(null);
  const smootherRef = useRef<PoseSmoother>(new PoseSmoother());
  const poseOnCpuRef = useRef(false);
  const segTooSlowRef = useRef(false);
  const revealStartRef = useRef<number>(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);

  const smoothedAnchorRef = useRef<FullPoseAnchor>({ ...PHOTO_MODELS[0].anchor, detected: false, confidence: 0 });
  const customPhotoAnchorRef = useRef<FullPoseAnchor | null>(null);
  const ambientGainRef = useRef<number>(1.0);

  const [sourceMode, setSourceMode] = useState<'photo' | 'webcam'>('photo');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorEnabled, setMirrorEnabled] = useState(true);
  const [poseLocked, setPoseLocked] = useState(false);
  const [fitConfidence, setFitConfidence] = useState<number>(97);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [poseStatus, setPoseStatus] = useState<string>('Sẵn sàng bật Camera Live AR');

  const [photoPresetId, setPhotoPresetId] = useState<'male' | 'female' | 'custom'>('male');
  const [photoSrc, setPhotoSrc] = useState('/images/model-studio-male.jpg');
  const [customPoseDetecting, setCustomPoseDetecting] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);

  // Photoreal layer (body segmentation + fold/light transfer + occlusion)
  const [realismEnabled, setRealismEnabled] = useState(true);
  const [realismState, setRealismState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle');
  const [dressing, setDressing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pipActive, setPipActive] = useState(false);
  const pipSupported =
    typeof document !== 'undefined' && 'pictureInPictureEnabled' in document && (document as any).pictureInPictureEnabled;

  // Fit & Style controls
  const [scaleAdj, setScaleAdj] = useState(1.0);
  const [xOffsetAdj, setXOffsetAdj] = useState(0);
  const [yOffsetAdj, setYOffsetAdj] = useState(0);
  const [tuckMode, setTuckMode] = useState<'untucked' | 'tucked'>('untucked');

  // Live Before/After Split Curtain
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitPos, setSplitPos] = useState(0.5); // 0..1
  const draggingRef = useRef<'none' | 'split' | 'nudge'>('none');
  const dragStartRef = useRef<{ clientX: number; clientY: number; startX: number; startY: number }>({
    clientX: 0,
    clientY: 0,
    startX: 0,
    startY: 0,
  });

  // On-mirror quick switcher dock tab
  const [dockTab, setDockTab] = useState<'top' | 'outerwear' | 'bottom'>('top');

  // External custom garment try-on (Anywear-style upload/paste link)
  const [externalModalOpen, setExternalModalOpen] = useState(false);
  const [externalSlot, setExternalSlot] = useState<'upper' | 'lower'>('upper');
  const [externalUrlInput, setExternalUrlInput] = useState('');
  const [customUpper, setCustomUpper] = useState<CustomExternalGarment | null>(null);
  const [customLower, setCustomLower] = useState<CustomExternalGarment | null>(null);

  // Live video recording & 3-second hands-free capture timer
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedClipUrl, setRecordedClipUrl] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);

  const upperGarment = selection.outerwear || selection.top || (activeGarment?.category !== 'bottom' ? activeGarment : null);
  const lowerGarment = selection.bottom || (activeGarment?.category === 'bottom' ? activeGarment : null);

  const dockItems = useMemo(() => {
    return quickProducts.filter((p) => p.category === dockTab && p.inStock).slice(0, 14);
  }, [quickProducts, dockTab]);

  // Sync studio model gender when user selects female/male items (unless custom photo)
  useEffect(() => {
    if (photoPresetId === 'custom') return;
    const g = (upperGarment || lowerGarment) as Product | null;
    if (g && 'gender' in g) {
      if (g.gender === 'nu' && photoPresetId !== 'female') {
        setPhotoPresetId('female');
        setPhotoSrc('/images/model-studio-female.jpg');
      } else if (g.gender === 'nam' && photoPresetId !== 'male') {
        setPhotoPresetId('male');
        setPhotoSrc('/images/model-studio-male.jpg');
      }
    }
  }, [upperGarment, lowerGarment, photoPresetId]);

  const stopRecording = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {}
    }
    setIsRecording(false);
  }, []);

  const stopCamera = useCallback(() => {
    stopRecording();
    if (countdownTimerRef.current) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
      setCountdownSec(null);
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    try {
      if ((document as any).pictureInPictureElement) (document as any).exitPictureInPicture();
    } catch {}
    if (pipVideoRef.current) pipVideoRef.current.srcObject = null;
    liveMaskRef.current = null;
    setCameraActive(false);
    setPoseLocked(false);
    setPoseStatus('Đã tắt Camera');
  }, [stopRecording]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopCamera();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopCamera();
      if (recordedClipUrl) URL.revokeObjectURL(recordedClipUrl);
    };
  }, [stopCamera, recordedClipUrl]);

  const startCameraWithConsent = async (requestedFacing: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    setCameraLoading(true);
    setSourceMode('webcam');
    setPoseStatus('Đang xin quyền truy cập Camera...');

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: requestedFacing,
          width: { ideal: 960 },
          height: { ideal: 1280 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      setCameraLoading(false);
      setFacingMode(requestedFacing);
      setMirrorEnabled(requestedFacing === 'user');
      api.trackTelemetry('tryon_camera', upperGarment?.id || lowerGarment?.id);
      setPoseStatus('Live AR Mesh · Đang tải AI bám dáng 33 điểm...');

      smootherRef.current.reset();
      const tasks: Promise<unknown>[] = [];
      if (!landmarkerRef.current) {
        tasks.push(
          createPoseLandmarker('VIDEO').then((lm) => {
            landmarkerRef.current = lm;
          })
        );
      }
      if (realismEnabled && !segmenterRef.current) {
        setRealismState('loading');
        tasks.push(
          createBodySegmenter('VIDEO')
            .then((seg) => {
              segmenterRef.current = seg;
              setRealismState('ready');
            })
            .catch(() => setRealismState('failed'))
        );
      }
      try {
        await Promise.all(tasks);
        setPoseStatus('Live AR · Áo quần bám theo vai, tay & dáng người');
      } catch {
        setPoseStatus('Live AR đang hoạt động (chế độ căn chỉnh thủ công)');
      }
    } catch {
      setCameraLoading(false);
      setCameraError(
        'Trình duyệt chưa cấp quyền Camera hoặc thiết bị không có webcam. Bạn vẫn có thể ướm trực tiếp trên mẫu chuẩn bên dưới, tải ảnh cá nhân hoặc chuyển sang Ghép ảnh AI.'
      );
      setCameraActive(false);
      setSourceMode('photo');
    }
  };

  // Auto-detect body pose on user's uploaded personal photo via MediaPipe IMAGE mode
  const detectPoseOnUploadedPhoto = async (imgEl: HTMLImageElement) => {
    setCustomPoseDetecting(true);
    try {
      if (!imageLandmarkerRef.current) {
        imageLandmarkerRef.current = await createPoseLandmarker('IMAGE');
      }
      const res = imageLandmarkerRef.current.detect(imgEl);
      const lm = res?.landmarks?.[0];
      if (lm) {
        const w = 570;
        const h = 760;
        const imgRatio = (imgEl.naturalWidth || 570) / Math.max(1, imgEl.naturalHeight || 760);
        const canvasRatio = w / h;
        let dw = w;
        let dh = h;
        let dx = 0;
        let dy = 0;
        if (imgRatio > canvasRatio) {
          dw = h * imgRatio;
          dx = (w - dw) / 2;
        } else {
          dh = w / imgRatio;
          dy = (h - dh) / 2;
        }
        const extracted = extractPoseFromLandmarks(
          lm,
          (nx) => (dx + nx * dw) / w,
          (ny) => (dy + ny * dh) / h,
          false
        );
        if (extracted) {
          customPhotoAnchorRef.current = extracted;
          setFitConfidence(Math.min(99, Math.max(88, Math.round(extracted.confidence * 100))));
        }
      }
    } catch {
      customPhotoAnchorRef.current = null;
    } finally {
      setCustomPoseDetecting(false);
    }
  };

  const handleFlipFacingMode = () => {
    const next = facingMode === 'user' ? 'environment' : 'user';
    if (cameraActive) {
      startCameraWithConsent(next);
    } else {
      setFacingMode(next);
    }
  };

  const handleToggleRecording = () => {
    if (isRecording) {
      stopRecording();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') {
      setCameraError('Trình duyệt hiện tại chưa hỗ trợ quay video trực tiếp từ khung thử đồ.');
      return;
    }
    try {
      if (recordedClipUrl) {
        URL.revokeObjectURL(recordedClipUrl);
        setRecordedClipUrl(null);
      }
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      recordedChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedClipUrl(url);
      };
      recorder.start(200);
      recorderRef.current = recorder;
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 14) {
            stopRecording();
            return 15;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      setCameraError('Không thể bắt đầu quay video thử đồ trên trình duyệt này.');
    }
  };

  const handleUploadExternalGarment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const entry: CustomExternalGarment = {
        slot: externalSlot,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 32) || 'Mẫu tải lên',
        src: String(reader.result),
      };
      if (externalSlot === 'upper') setCustomUpper(entry);
      else setCustomLower(entry);
      setExternalModalOpen(false);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleApplyExternalUrl = () => {
    const url = externalUrlInput.trim();
    if (!url || !/^https?:\/\//i.test(url)) return;
    const entry: CustomExternalGarment = {
      slot: externalSlot,
      name: 'Mẫu từ link ngoài',
      src: url,
    };
    if (externalSlot === 'upper') setCustomUpper(entry);
    else setCustomLower(entry);
    setExternalUrlInput('');
    setExternalModalOpen(false);
  };

  // Main Real-time 60fps Mesh-Warp AR Render Loop
  useEffect(() => {
    let rafId = 0;
    let frameCount = 0;
    let lockedFrameStreak = 0;
    let lastLockedUi = false;

    if (!scratchClothRef.current) {
      scratchClothRef.current = document.createElement('canvas');
    }
    if (!dressedFrameRef.current) {
      dressedFrameRef.current = document.createElement('canvas');
    }
    if (!garmentLayerRef.current) {
      garmentLayerRef.current = document.createElement('canvas');
    }
    if (!compositorRef.current) {
      compositorRef.current = new RealisticGarmentCompositor();
    }

    const photoImg = new Image();
    photoImg.crossOrigin = 'anonymous';
    photoImg.onload = () => {
      if (photoPresetId === 'custom') {
        detectPoseOnUploadedPhoto(photoImg);
      }
    };
    photoImg.src = photoSrc;

    // Load & auto-profile Upper Garment Sprite
    let upperSprite: PreparedGarmentSprite | null = null;
    const upperSrcOverride = customUpper?.src || null;
    if (upperSrcOverride) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        upperSprite = prepareGarmentSprite(img, true, true);
      };
      img.src = upperSrcOverride;
    } else if (upperGarment) {
      const uCut = getCutoutUrl(upperGarment);
      const uImg = new Image();
      uImg.crossOrigin = 'anonymous';
      uImg.onload = () => {
        upperSprite = prepareGarmentSprite(uImg, true, !uCut);
      };
      uImg.onerror = () => {
        if (uCut) {
          const rawFallback = new Image();
          rawFallback.crossOrigin = 'anonymous';
          rawFallback.onload = () => {
            upperSprite = prepareGarmentSprite(rawFallback, true, true);
          };
          rawFallback.src = upperGarment.image;
        }
      };
      uImg.src = uCut || upperGarment.image;
    }

    // Load & auto-profile Lower Garment Sprite
    let lowerSprite: PreparedGarmentSprite | null = null;
    const lowerSrcOverride = customLower?.src || null;
    if (lowerSrcOverride) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        lowerSprite = prepareGarmentSprite(img, false, true);
      };
      img.src = lowerSrcOverride;
    } else if (lowerGarment) {
      const lCut = getCutoutUrl(lowerGarment);
      const lImg = new Image();
      lImg.crossOrigin = 'anonymous';
      lImg.onload = () => {
        lowerSprite = prepareGarmentSprite(lImg, false, !lCut);
      };
      lImg.onerror = () => {
        if (lCut) {
          const rawFallback = new Image();
          rawFallback.crossOrigin = 'anonymous';
          rawFallback.onload = () => {
            lowerSprite = prepareGarmentSprite(rawFallback, false, true);
          };
          rawFallback.src = lowerGarment.image;
        }
      };
      lImg.src = lCut || lowerGarment.image;
    }

    const useRealism = () => realismEnabled && !!compositorRef.current;

    const drawAllGarments = (
      ctx: CanvasRenderingContext2D,
      pose: FullPoseAnchor,
      w: number,
      h: number,
      physical: boolean
    ) => {
      const scratch = scratchClothRef.current;
      if (!scratch) return;
      const opts = {
        scaleAdj,
        xOffsetPx: xOffsetAdj,
        yOffsetPx: yOffsetAdj,
        tuckMode,
        ambientGain: ambientGainRef.current,
        articulatedSleeves: true,
        physicalLighting: physical,
        silhouetteShoulderHalf: physical ? silhouetteHalf || undefined : undefined,
      };

      // In 'tucked' mode, draw Upper FIRST then Lower on top so waistband cleanly sits over shirt hem!
      // In 'untucked' mode, draw Lower FIRST then Upper on top so shirt hem drapes cleanly over waistband!
      if (tuckMode === 'tucked') {
        if (upperSprite) renderMeshWarpedUpper(ctx, scratch, upperSprite, pose, w, h, opts);
        if (lowerSprite) renderMeshWarpedLower(ctx, scratch, lowerSprite, pose, w, h, opts);
      } else {
        if (lowerSprite) renderMeshWarpedLower(ctx, scratch, lowerSprite, pose, w, h, opts);
        if (upperSprite) renderMeshWarpedUpper(ctx, scratch, upperSprite, pose, w, h, opts);
      }
    };

    /** Dresses the frame already painted on `ctx` (photoreal path when available, classic path otherwise). */
    const dressFrame = (
      ctx: CanvasRenderingContext2D,
      pose: FullPoseAnchor,
      w: number,
      h: number,
      mask: BodyMask | null,
      placement: MediaPlacement
    ) => {
      const measured = measureShoulderHalfWidth(mask, placement, pose, w, h);
      if (measured) silhouetteHalf = silhouetteHalf ? silhouetteHalf * 0.85 + measured * 0.15 : measured;
      const reveal = revealStartRef.current
        ? Math.min(1, (performance.now() - revealStartRef.current) / REVEAL_MS)
        : 1;
      if (useRealism()) {
        const layer = garmentLayerRef.current!;
        if (layer.width !== w || layer.height !== h) {
          layer.width = w;
          layer.height = h;
        }
        const lCtx = layer.getContext('2d', { willReadFrequently: true });
        if (lCtx) {
          lCtx.clearRect(0, 0, w, h);
          drawAllGarments(lCtx, pose, w, h, true);
          compositorRef.current!.compose(ctx, layer, mask, placement, pose, {
            shadingStrength: mask ? 0.7 : 0.3,
            reveal,
            handOcclusion: true,
          });
          return;
        }
      }
      drawAllGarments(ctx, pose, w, h, false);
    };

    let lastSegAt = 0;
    let dressingUi = false;
    let silhouetteHalf = 0;
    // Adaptive budget: weak/no-GPU devices get fewer segmentation passes (or none), and the pose
    // model moves to the CPU when the GPU path turns out to be a slow software emulation.
    let segMs = 0;
    let segSamples = 0;
    let poseMs = 0;
    let poseSamples = 0;
    let switchingPose = false;

    const renderFrame = () => {
      frameCount++;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      let activePose: FullPoseAnchor = PHOTO_MODELS[0].anchor;
      let isLiveWebcam = false;
      let mask: BodyMask | null = null;
      let placement: MediaPlacement = { dx: 0, dy: 0, dw: w, dh: h, mirror: false };

      if (sourceMode === 'webcam' && cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
        isLiveWebcam = true;
        const vid = videoRef.current;
        const { dx, dy, dw, dh } = coverFit(vid.videoWidth || 640, vid.videoHeight || 480, w, h);
        placement = { dx, dy, dw, dh, mirror: mirrorEnabled };

        ctx.save();
        if (mirrorEnabled) {
          ctx.translate(w, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(vid, dx, dy, dw, dh);
        ctx.restore();

        const now = performance.now();
        let detectedThisFrame = false;
        if (landmarkerRef.current) {
          try {
            const t0 = performance.now();
            const res = landmarkerRef.current.detectForVideo(vid, now);
            const dt = performance.now() - t0;
            poseMs = poseSamples ? poseMs * 0.85 + dt * 0.15 : dt;
            poseSamples++;
            if (!switchingPose && !poseOnCpuRef.current && poseSamples > 12 && poseMs > 55) {
              switchingPose = true;
              poseOnCpuRef.current = true;
              createPoseLandmarker('VIDEO', 'CPU')
                .then((lm) => {
                  try {
                    landmarkerRef.current?.close?.();
                  } catch {}
                  landmarkerRef.current = lm;
                })
                .catch(() => {});
            }
            const lm = res?.landmarks?.[0];
            const extracted = extractPoseFromLandmarks(
              lm,
              (nx) => (dx + (mirrorEnabled ? 1 - nx : nx) * dw) / w,
              (ny) => (dy + ny * dh) / h,
              mirrorEnabled
            );
            if (extracted) {
              detectedThisFrame = true;
              smoothedAnchorRef.current = smootherRef.current.apply(extracted, now);
            }
          } catch {}
        }

        // Body segmentation at ~20 fps (mask is reused in between; cheap & stable)
        const segInterval = Math.min(400, Math.max(45, segMs * 3));
        if (realismEnabled && segmenterRef.current && !segTooSlowRef.current && now - lastSegAt > segInterval) {
          lastSegAt = now;
          try {
            const t1 = performance.now();
            const segRes = segmenterRef.current.segmentForVideo(vid, now + 0.5);
            const m = readCategoryMask(segRes);
            const dt = performance.now() - t1;
            segMs = segSamples ? segMs * 0.8 + dt * 0.2 : dt;
            segSamples++;
            if (m) liveMaskRef.current = m;
            if (segSamples > 6 && segMs > 220) {
              // too slow for live use on this device: keep folds/lighting, drop the body mask
              segTooSlowRef.current = true;
              liveMaskRef.current = null;
              setRealismState('failed');
            }
          } catch {}
        }
        mask = realismEnabled ? liveMaskRef.current : null;

        if (detectedThisFrame) {
          lockedFrameStreak = Math.min(12, lockedFrameStreak + 1);
        } else {
          lockedFrameStreak = Math.max(0, lockedFrameStreak - 1);
        }
        const isLockedNow = lockedFrameStreak >= 4;
        if (isLockedNow !== lastLockedUi) {
          lastLockedUi = isLockedNow;
          setPoseLocked(isLockedNow);
          // first lock = put the clothes on with the scan reveal
          if (isLockedNow) revealStartRef.current = performance.now();
        }
        if (frameCount % 15 === 0 && detectedThisFrame) {
          setFitConfidence(Math.min(99, Math.max(86, Math.round(smoothedAnchorRef.current.confidence * 100))));
        }

        activePose = smoothedAnchorRef.current;
      } else {
        if (photoImg.complete && photoImg.naturalWidth > 0) {
          const { dx, dy, dw, dh } = coverFit(photoImg.naturalWidth, photoImg.naturalHeight, w, h);
          placement = { dx, dy, dw, dh, mirror: false };
          ctx.drawImage(photoImg, dx, dy, dw, dh);
        } else {
          ctx.fillStyle = '#F2F5FC';
          ctx.fillRect(0, 0, w, h);
        }
        if (realismEnabled && photoMaskRef.current && photoMaskRef.current.src === photoSrc) {
          mask = photoMaskRef.current.mask;
        }

        if (photoPresetId === 'custom' && customPhotoAnchorRef.current) {
          activePose = customPhotoAnchorRef.current;
        } else {
          const preset = PHOTO_MODELS.find((m) => m.id === photoPresetId) || PHOTO_MODELS[0];
          activePose = preset.anchor;
        }
      }

      // Sample room ambient lighting every 12 frames on webcam (or first 2 frames on photo)
      if ((isLiveWebcam && frameCount % 12 === 1) || (!isLiveWebcam && frameCount <= 3)) {
        const sampled = sampleAmbientLightingGain(ctx, w, h, activePose);
        ambientGainRef.current = ambientGainRef.current * 0.75 + sampled * 0.25;
      }

      const canDress = !isLiveWebcam || lastLockedUi || !landmarkerRef.current;

      if (splitCompare) {
        // Render dressed version to offscreen buffer so left side shows pure Before, right side shows AR After!
        const dressed = dressedFrameRef.current!;
        if (dressed.width !== w || dressed.height !== h) {
          dressed.width = w;
          dressed.height = h;
        }
        const dCtx = dressed.getContext('2d', { willReadFrequently: true });
        if (dCtx) {
          dCtx.clearRect(0, 0, w, h);
          dCtx.drawImage(canvas, 0, 0);
          if (canDress) dressFrame(dCtx, activePose, w, h, mask, placement);
          const cutX = Math.round(splitPos * w);
          ctx.save();
          ctx.beginPath();
          ctx.rect(cutX, 0, w - cutX, h);
          ctx.clip();
          ctx.drawImage(dressed, 0, 0);
          ctx.restore();

          // Crisp glass divider line + Before/After labels
          ctx.save();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.moveTo(cutX, 0);
          ctx.lineTo(cutX, h);
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(20, 23, 34, 0.76)';
          ctx.beginPath();
          ctx.roundRect(14, 14, 72, 26, 13);
          ctx.roundRect(w - 110, 14, 96, 26, 13);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Đồ gốc', 50, 31);
          ctx.fillText('FitMate AR', w - 62, 31);

          // Center draggable handle pill
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(cutX, h * 0.5, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#141722';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#141722';
          ctx.font = '700 12px system-ui, sans-serif';
          ctx.fillText('◀ ▶', cutX, h * 0.5 + 4);
          ctx.restore();
        }
      } else if (canDress) {
        dressFrame(ctx, activePose, w, h, mask, placement);
      }

      const revealing =
        canDress && revealStartRef.current > 0 && performance.now() - revealStartRef.current < REVEAL_MS;
      if (revealing !== dressingUi) {
        dressingUi = revealing;
        setDressing(revealing);
      }

      if (isLiveWebcam) {
        drawBodyFramingGuide(ctx, w, h, lastLockedUi);
      }
      if (showSkeleton) {
        drawPoseSkeleton(ctx, activePose, w, h);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [
    sourceMode,
    cameraActive,
    mirrorEnabled,
    photoSrc,
    photoPresetId,
    upperGarment,
    lowerGarment,
    customUpper,
    customLower,
    scaleAdj,
    xOffsetAdj,
    yOffsetAdj,
    tuckMode,
    splitCompare,
    splitPos,
    showSkeleton,
    realismEnabled,
  ]);

  // "Dressing" scan reveal each time the outfit changes (like the Anywear generation sweep)
  const outfitKey = [
    upperGarment?.id,
    lowerGarment?.id,
    customUpper?.src.slice(-24),
    customLower?.src.slice(-24),
  ].join('|');
  useEffect(() => {
    revealStartRef.current = performance.now();
  }, [outfitKey]);

  // Lazy-load the segmenter when realism is switched on after the camera started
  useEffect(() => {
    if (!realismEnabled || !cameraActive || segmenterRef.current || realismState === 'loading') return;
    setRealismState('loading');
    createBodySegmenter('VIDEO')
      .then((seg) => {
        segmenterRef.current = seg;
        setRealismState('ready');
      })
      .catch(() => setRealismState('failed'));
  }, [realismEnabled, cameraActive, realismState]);

  // Segment studio/uploaded photos once so they get the same photoreal treatment
  useEffect(() => {
    if (!realismEnabled || sourceMode !== 'photo') return;
    if (photoMaskRef.current?.src === photoSrc) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        if (!imageSegmenterRef.current) imageSegmenterRef.current = await createBodySegmenter('IMAGE');
        if (cancelled) return;
        const res = imageSegmenterRef.current.segment(img);
        photoMaskRef.current = { src: photoSrc, mask: readCategoryMask(res) };
      } catch {
        photoMaskRef.current = { src: photoSrc, mask: null };
      }
    };
    img.src = photoSrc;
    return () => {
      cancelled = true;
    };
  }, [photoSrc, realismEnabled, sourceMode]);

  // Release ML models on unmount
  useEffect(() => {
    return () => {
      for (const r of [landmarkerRef, imageLandmarkerRef, segmenterRef, imageSegmenterRef]) {
        try {
          r.current?.close?.();
        } catch {}
        r.current = null;
      }
    };
  }, []);

  // Fullscreen mirror
  useEffect(() => {
    const onFs = () => setIsFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stageRef.current?.requestFullscreen();
    } catch {}
  };

  // Floating mirror window (Picture-in-Picture) — keep seeing yourself while scrolling the shop
  const togglePictureInPicture = async () => {
    try {
      if ((document as any).pictureInPictureElement) {
        await (document as any).exitPictureInPicture();
        return;
      }
      const canvas = canvasRef.current;
      const pv = pipVideoRef.current;
      if (!canvas || !pv) return;
      if (!pv.srcObject) pv.srcObject = canvas.captureStream(30);
      await pv.play();
      await (pv as any).requestPictureInPicture();
      setPipActive(true);
      pv.addEventListener(
        'leavepictureinpicture',
        () => {
          setPipActive(false);
        },
        { once: true }
      );
    } catch {
      setCameraError('Trình duyệt này chưa hỗ trợ cửa sổ nổi. Hãy dùng Chrome, Edge hoặc Safari bản mới.');
    }
  };

  // Pointer interaction on canvas: slide Before/After curtain OR gently nudge garment position
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);

    if (splitCompare && Math.abs(relX - splitPos) < 0.14) {
      draggingRef.current = 'split';
      canvas.setPointerCapture(e.pointerId);
      setSplitPos(Math.max(0.08, Math.min(0.92, relX)));
      return;
    }
    draggingRef.current = 'nudge';
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: xOffsetAdj,
      startY: yOffsetAdj,
    };
    canvas.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (draggingRef.current === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    if (draggingRef.current === 'split') {
      const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
      setSplitPos(Math.max(0.08, Math.min(0.92, relX)));
    } else if (draggingRef.current === 'nudge') {
      const scaleFactor = canvas.width / Math.max(1, rect.width);
      const dx = (e.clientX - dragStartRef.current.clientX) * scaleFactor;
      const dy = (e.clientY - dragStartRef.current.clientY) * scaleFactor;
      setXOffsetAdj(Math.max(-90, Math.min(90, Math.round(dragStartRef.current.startX + dx))));
      setYOffsetAdj(Math.max(-90, Math.min(90, Math.round(dragStartRef.current.startY + dy))));
    }
  };

  const handleCanvasPointerUp = () => {
    draggingRef.current = 'none';
  };

  const handleUploadUserPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    customPhotoAnchorRef.current = null;
    setSourceMode('photo');
    setPhotoPresetId('custom');
    const reader = new FileReader();
    reader.onload = () => setPhotoSrc(String(reader.result));
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCaptureSnapshot = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `fitmate-live-ar-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const executeCaptureForAiTryOn = useCallback(() => {
    if (!onSendSnapshotToAi) return;
    if (sourceMode === 'webcam' && cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
      const vid = videoRef.current;
      const off = document.createElement('canvas');
      off.width = vid.videoWidth || 720;
      off.height = vid.videoHeight || 960;
      const ctx = off.getContext('2d');
      if (ctx) {
        if (mirrorEnabled) {
          ctx.translate(off.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(vid, 0, 0, off.width, off.height);
        const dataUrl = off.toDataURL('image/jpeg', 0.92);
        stopCamera();
        onSendSnapshotToAi(dataUrl);
        return;
      }
    }
    onSendSnapshotToAi(photoSrc);
  }, [onSendSnapshotToAi, sourceMode, cameraActive, mirrorEnabled, stopCamera, photoSrc]);

  const handleTriggerCountdownForAi = () => {
    if (!onSendSnapshotToAi) return;
    // In photo mode, jump straight to HD AI Try-On; in live webcam mode, give a hands-free 3s timer to step back!
    if (!(sourceMode === 'webcam' && cameraActive)) {
      executeCaptureForAiTryOn();
      return;
    }
    if (countdownSec !== null) return;
    setCountdownSec(3);
    let rem = 3;
    countdownTimerRef.current = window.setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        if (countdownTimerRef.current) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdownSec(null);
        executeCaptureForAiTryOn();
      } else {
        setCountdownSec(rem);
      }
    }, 1000);
  };

  const handleResetAdjustments = () => {
    setScaleAdj(1.0);
    setXOffsetAdj(0);
    setYOffsetAdj(0);
    setTuckMode('untucked');
  };

  const activeGarmentLabel = [
    customUpper ? `${customUpper.name} (Ngoài shop)` : upperGarment?.name?.replace(' (Đồ của tôi)', ''),
    customLower ? `${customLower.name} (Ngoài shop)` : lowerGarment?.name?.replace(' (Đồ của tôi)', ''),
  ]
    .filter(Boolean)
    .join(' + ');

  return (
    <div className="space-y-3.5">
      {/* Primary Anywear-Style Live AR Control Bar */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : startCameraWithConsent(facingMode))}
              disabled={cameraLoading}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-full px-4 text-[13px] font-bold cursor-pointer transition ${
                cameraActive
                  ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                  : 'bg-[#2F45C5] text-white hover:bg-[#2336A3]'
              }`}
            >
              {cameraLoading ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : cameraActive ? (
                <CameraOff className="h-4 w-4" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              <span>
                {cameraLoading
                  ? 'Đang bật Camera...'
                  : cameraActive
                  ? 'Tắt Camera AR'
                  : 'Bật Camera Live AR'}
              </span>
            </button>

            {PHOTO_MODELS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  stopCamera();
                  setSourceMode('photo');
                  setPhotoPresetId(m.id);
                  setPhotoSrc(m.src);
                  setFitConfidence(98);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 text-[12.5px] font-bold cursor-pointer transition ${
                  sourceMode === 'photo' && photoPresetId === m.id
                    ? 'bg-[#141722] text-white'
                    : 'bg-[#F4F5F7] text-[#5C6274] hover:text-[#141722]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          {/* Secondary Utility Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 text-[12px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer transition">
              <Upload className="h-3.5 w-3.5 text-[#2F45C5]" />
              <span>{customPoseDetecting ? 'Đang nhận diện dáng...' : 'Ảnh dáng của bạn'}</span>
              <input type="file" accept="image/*" onChange={handleUploadUserPhoto} className="hidden" />
            </label>

            <button
              type="button"
              onClick={() => setExternalModalOpen((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3 text-[12px] font-bold cursor-pointer transition ${
                externalModalOpen || customUpper || customLower
                  ? 'border-[#2F45C5] bg-[#EEF3FF] text-[#2F45C5]'
                  : 'border-[#E5E7EB] bg-white text-[#141722] hover:border-[#141722]'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Thử đồ bất kỳ</span>
            </button>
          </div>
        </div>

        {/* External Garment Upload / URL Drawer (Anywear-style) */}
        {externalModalOpen && (
          <div className="rounded-xl border border-[#DCE3F5] bg-[#F8FAFF] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[13px] font-extrabold text-[#141722]">
                  Thử quần áo bất kỳ từ ảnh hoặc đường link ngoài
                </p>
                <p className="text-[11.5px] text-[#5C6274]">
                  Tự động tách nền ngoài viền, cắt gọn viền thừa và uốn lưới 3D bám theo vai &amp; chân trên gương Live AR.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExternalModalOpen(false)}
                className="rounded-full p-1 text-[#5C6274] hover:bg-white hover:text-[#141722] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-full bg-white p-0.5 border border-[#E5E7EB] text-[12px] font-bold">
                <button
                  type="button"
                  onClick={() => setExternalSlot('upper')}
                  className={`rounded-full px-3 py-1 cursor-pointer transition ${
                    externalSlot === 'upper' ? 'bg-[#141722] text-white' : 'text-[#5C6274]'
                  }`}
                >
                  Thử phần Áo
                </button>
                <button
                  type="button"
                  onClick={() => setExternalSlot('lower')}
                  className={`rounded-full px-3 py-1 cursor-pointer transition ${
                    externalSlot === 'lower' ? 'bg-[#141722] text-white' : 'text-[#5C6274]'
                  }`}
                >
                  Thử phần Quần
                </button>
              </div>

              <label className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-[#2F45C5] px-3.5 text-[12px] font-bold text-white hover:bg-[#2336A3] cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                <span>Tải ảnh trang phục</span>
                <input type="file" accept="image/*" onChange={handleUploadExternalGarment} className="hidden" />
              </label>

              {(customUpper || customLower) && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomUpper(null);
                    setCustomLower(null);
                  }}
                  className="text-[12px] font-bold text-[#DC2626] hover:underline cursor-pointer"
                >
                  Gỡ mẫu ngoài shop
                </button>
              )}
            </div>

            <div className="flex gap-2">
              <input
                value={externalUrlInput}
                onChange={(e) => setExternalUrlInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyExternalUrl();
                }}
                placeholder="Hoặc dán link ảnh sản phẩm (https://...)..."
                className="h-9 flex-1 rounded-full border border-[#D4D4D8] bg-white px-3.5 text-[12.5px] text-[#141722] focus:border-[#2F45C5] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleApplyExternalUrl}
                className="h-9 rounded-full bg-[#141722] px-4 text-[12px] font-bold text-white hover:bg-[#2F45C5] cursor-pointer transition"
              >
                Ướm ngay
              </button>
            </div>
          </div>
        )}

        {(customUpper || customLower) && (
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            {customUpper && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 font-bold text-[#2F45C5]">
                Áo ngoài: {customUpper.name}
                <button type="button" onClick={() => setCustomUpper(null)} className="cursor-pointer hover:text-[#141722]">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
            {customLower && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF3FF] px-3 py-1 font-bold text-[#2F45C5]">
                Quần ngoài: {customLower.name}
                <button type="button" onClick={() => setCustomLower(null)} className="cursor-pointer hover:text-[#141722]">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      {cameraError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-950">
          {cameraError}
        </div>
      )}

      {/* Live AR Mesh Mirror Stage */}
      <div
        ref={stageRef}
        className={`relative overflow-hidden border border-[#E5E7EB] bg-white ${
          isFullscreen ? 'flex h-full w-full flex-col rounded-none' : 'rounded-2xl'
        }`}
      >
        <video ref={videoRef} playsInline muted className="hidden" />
        <video ref={pipVideoRef} playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />

        {/* Clean Unobstructed Top Mirror Status & Interactive Tools Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] bg-white px-3.5 py-2.5">
          <div className="inline-flex min-w-0 flex-1 items-center gap-2 text-[12px] font-bold text-[#141722]">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isRecording
                  ? 'bg-red-600 animate-pulse'
                  : cameraActive && poseLocked
                  ? 'bg-emerald-500'
                  : cameraActive
                  ? 'bg-amber-500 animate-pulse'
                  : 'bg-[#2F45C5]'
              }`}
            />
            <span className="truncate">
              {isRecording
                ? `Đang quay clip thử đồ · ${formatTimer(recordSeconds)} / 00:15`
                : cameraActive
                ? poseLocked
                  ? `✓ Đã bắt dáng (${fitConfidence}%) · Cứ cử động tự nhiên, áo sẽ đi theo`
                  : poseStatus
                : activeGarmentLabel || 'Gương Mesh AR · Kéo nhẹ trên gương để tinh chỉnh'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSplitCompare((v) => !v)}
              title="So sánh Trước / Sau trực tiếp"
              className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-bold cursor-pointer transition ${
                splitCompare
                  ? 'bg-[#2F45C5] text-white'
                  : 'border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722]'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Trước / Sau</span>
            </button>

            {cameraActive && (
              <>
                <button
                  type="button"
                  onClick={() => setMirrorEnabled((m) => !m)}
                  title="Lật gương trái/phải"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722] cursor-pointer"
                >
                  <FlipHorizontal className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleFlipFacingMode}
                  title="Đổi camera trước / sau"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722] cursor-pointer"
                >
                  <SwitchCamera className="h-4 w-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setRealismEnabled((v) => !v)}
              title="Vải thật: tách người khỏi nền, giữ nếp nhăn & ánh sáng thật, tóc và bàn tay nằm trước áo"
              className={`inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-bold cursor-pointer transition ${
                realismEnabled
                  ? 'bg-[#141722] text-white'
                  : 'border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {realismEnabled ? (realismState === 'loading' ? 'Vải thật…' : 'Vải thật') : 'Vải phẳng'}
              </span>
            </button>

            {pipSupported && (
              <button
                type="button"
                onClick={togglePictureInPicture}
                title="Cửa sổ nổi: vừa lướt xem đồ vừa thấy mình mặc thử"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full cursor-pointer transition ${
                  pipActive
                    ? 'bg-[#2F45C5] text-white'
                    : 'border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722]'
                }`}
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Gương toàn màn hình'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722] cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={handleToggleRecording}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-bold cursor-pointer transition ${
                isRecording
                  ? 'bg-[#DC2626] text-white'
                  : 'border border-[#E5E7EB] bg-[#F8F9FB] text-[#141722] hover:border-[#141722]'
              }`}
            >
              {isRecording ? <Square className="h-3 w-3 fill-current" /> : <Video className="h-3.5 w-3.5 text-[#DC2626]" />}
              <span>{isRecording ? 'Dừng quay' : 'Quay video'}</span>
            </button>
          </div>
        </div>

        <div
          className={`relative flex flex-col items-center justify-center bg-[#0F1117] ${
            isFullscreen ? 'min-h-0 flex-1' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            width={570}
            height={760}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            onPointerCancel={handleCanvasPointerUp}
            className={`${isFullscreen ? 'min-h-0 flex-1 h-full' : 'max-h-[640px]'} w-full object-contain touch-none ${
              splitCompare ? 'cursor-ew-resize' : 'cursor-grab active:cursor-grabbing'
            }`}
          />

          {/* 3-Second Hands-Free Countdown Overlay */}
          {countdownSec !== null && (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#141722]/45 backdrop-blur-[2px]">
              <span className="font-heading text-[84px] font-black leading-none text-white drop-shadow-lg">
                {countdownSec}
              </span>
              <span className="mt-2 rounded-full bg-white/95 px-4 py-1 text-[13px] font-bold text-[#141722]">
                Giữ dáng thẳng để chụp khung hình HD...
              </span>
            </div>
          )}

          {/* "Đang mặc thử" scan chip while the reveal sweep runs */}
          {dressing && (
            <div className="pointer-events-none absolute left-1/2 top-4 z-10 -translate-x-1/2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-1.5 text-[12px] font-bold text-[#141722] shadow-lg backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 animate-pulse text-[#2F45C5]" />
                Đang mặc thử…
              </span>
            </div>
          )}

          {/* Live badge */}
          {cameraActive && !dressing && (
            <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white backdrop-blur">
                <span className={`h-1.5 w-1.5 rounded-full ${poseLocked ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                Live
              </span>
              {activeGarmentLabel && poseLocked && (
                <span className="max-w-[220px] truncate rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                  {activeGarmentLabel}
                </span>
              )}
            </div>
          )}

          {/* Anywear-Style On-Mirror Translucent Bottom Quick Garment Dock */}
          {quickProducts.length > 0 && onQuickSelectProduct && (
            <div className="w-full border-t border-[#E5E7EB]/80 bg-white/95 backdrop-blur-md px-3 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[
                    { k: 'top' as const, l: 'Đổi nhanh Áo' },
                    { k: 'outerwear' as const, l: 'Áo khoác' },
                    { k: 'bottom' as const, l: 'Quần' },
                  ].map((tab) => (
                    <button
                      key={tab.k}
                      type="button"
                      onClick={() => setDockTab(tab.k)}
                      className={`rounded-full px-2.5 py-1 text-[11.5px] font-bold cursor-pointer transition ${
                        dockTab === tab.k
                          ? 'bg-[#141722] text-white'
                          : 'bg-[#F4F5F7] text-[#5C6274] hover:text-[#141722]'
                      }`}
                    >
                      {tab.l}
                    </button>
                  ))}
                </div>

                {/* Tuck / Untuck quick pill right beside dock */}
                <div className="flex items-center gap-1 rounded-full bg-[#F4F5F7] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setTuckMode('untucked')}
                    className={`rounded-full px-2.5 py-0.5 cursor-pointer transition ${
                      tuckMode === 'untucked' ? 'bg-white text-[#141722] shadow-2xs' : 'text-[#5C6274]'
                    }`}
                  >
                    Thả áo
                  </button>
                  <button
                    type="button"
                    onClick={() => setTuckMode('tucked')}
                    className={`rounded-full px-2.5 py-0.5 cursor-pointer transition ${
                      tuckMode === 'tucked' ? 'bg-white text-[#141722] shadow-2xs' : 'text-[#5C6274]'
                    }`}
                  >
                    Sơ vin
                  </button>
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
                {dockItems.map((item) => {
                  const isWorn = selection[item.category as keyof FittingSelection]?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.category === 'bottom') setCustomLower(null);
                        else setCustomUpper(null);
                        onQuickSelectProduct(item);
                      }}
                      title={item.name}
                      className={`group relative w-[92px] shrink-0 overflow-hidden rounded-xl border-2 bg-white text-left transition cursor-pointer ${
                        isWorn
                          ? 'border-[#2F45C5] ring-2 ring-[#2F45C5]/25'
                          : 'border-[#E5E7EB] hover:border-[#141722]'
                      }`}
                    >
                      <img src={item.image} alt={item.name} className="h-[88px] w-full bg-[#F4F5F7] object-cover" />
                      <span className="block truncate px-1.5 pt-1 text-[10.5px] font-semibold text-[#141722]">{item.name}</span>
                      <span className="block px-1.5 pb-1 text-[10.5px] font-bold text-[#2F45C5]">
                        {isWorn ? 'Đang mặc' : 'Thử ngay'}
                      </span>
                      {isWorn && (
                        <span className="absolute right-0.5 top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2F45C5] text-white">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recorded Video Download Ready Banner */}
      {recordedClipUrl && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-[12.5px] text-emerald-950">
          <span className="font-bold">
            ✓ Đã quay xong clip thử đồ Live AR ({formatTimer(recordSeconds)}) — sẵn sàng lưu hoặc gửi bạn bè xem!
          </span>
          <div className="flex items-center gap-2">
            <a
              href={recordedClipUrl}
              download={`fitmate-live-tryon-${Date.now()}.webm`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141722] px-3.5 py-1.5 text-[12px] font-bold text-white hover:bg-[#2F45C5] transition"
            >
              <Download className="h-3.5 w-3.5" />
              Tải video (.webm)
            </a>
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(recordedClipUrl);
                setRecordedClipUrl(null);
              }}
              className="text-[12px] font-semibold text-[#5C6274] hover:text-[#141722] cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Export + Upgrade to HD Photo Try-On Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCaptureSnapshot}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-4 text-[12.5px] font-bold text-[#141722] hover:border-[#141722] cursor-pointer transition"
          >
            <Download className="h-3.5 w-3.5 text-[#2F45C5]" />
            <span>Chụp lưu ảnh</span>
          </button>

          {onSendSnapshotToAi && (
            <button
              type="button"
              onClick={handleTriggerCountdownForAi}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#141722] px-4 text-[12.5px] font-bold text-white hover:bg-[#2F45C5] cursor-pointer transition"
            >
              {cameraActive ? <Timer className="h-3.5 w-3.5" /> : <Wand2 className="h-3.5 w-3.5" />}
              <span>{cameraActive ? 'Hẹn giờ 3s → Ghép ảnh AI HD' : 'Chụp dáng này → Ghép ảnh AI HD'}</span>
            </button>
          )}
        </div>

        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#5C6274]">
          <Sparkles className="h-3.5 w-3.5 text-[#2F45C5]" />
          {realismEnabled
            ? 'Vải thật · Tay áo theo cánh tay · Giữ nếp nhăn & ánh sáng (xử lý ngay trên máy)'
            : 'Mesh Warp 3D · Bám vai, cổ & 2 ống quần (0 Credit)'}
        </span>
      </div>

      {/* Fine-tuning Sliders + Reset */}
      <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 space-y-3 text-[13px]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-center">
          <div>
            <div className="flex justify-between font-medium text-[#141722]">
              <span>Độ ôm / Phom áo</span>
              <span className="price-num text-[#2F45C5] font-bold">{Math.round(scaleAdj * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.8}
              max={1.26}
              step={0.02}
              value={scaleAdj}
              onChange={(e) => setScaleAdj(Number(e.target.value))}
              className="fm-range mt-2 w-full"
            />
          </div>
          <div>
            <div className="flex justify-between font-medium text-[#141722]">
              <span>Căn cao / thấp</span>
              <span className="price-num text-[#2F45C5] font-bold">{yOffsetAdj}px</span>
            </div>
            <input
              type="range"
              min={-70}
              max={70}
              step={2}
              value={yOffsetAdj}
              onChange={(e) => setYOffsetAdj(Number(e.target.value))}
              className="fm-range mt-2 w-full"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <label className="flex min-h-[34px] items-center gap-2 font-medium text-[#141722] cursor-pointer">
              <input
                type="checkbox"
                checked={showSkeleton}
                onChange={(e) => setShowSkeleton(e.target.checked)}
                className="h-4 w-4 accent-[#2F45C5]"
              />
              <span>Khung 11 khớp</span>
            </label>
            {(scaleAdj !== 1 || xOffsetAdj !== 0 || yOffsetAdj !== 0 || tuckMode !== 'untucked') && (
              <button
                type="button"
                onClick={handleResetAdjustments}
                className="inline-flex items-center gap-1 rounded-full bg-[#F4F5F7] px-2.5 py-1 text-[11.5px] font-bold text-[#141722] hover:bg-[#E5E7EB] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
