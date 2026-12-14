import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Camera,
  CameraOff,
  Upload,
  Download,
  Image as ImageIcon,
  Wand2,
} from 'lucide-react';
import type { Product, ClosetItem, FittingSelection } from '../types';
import { api } from '../lib/api';

interface CameraTryOnStudioProps {
  selection: FittingSelection;
  activeGarment: Product | ClosetItem | null;
  onSendSnapshotToAi?: (photoDataUrl: string) => void;
}

interface PoseAnchor {
  leftShoulder: { x: number; y: number };
  rightShoulder: { x: number; y: number };
  leftHip: { x: number; y: number };
  rightHip: { x: number; y: number };
  leftAnkle: { x: number; y: number };
  rightAnkle: { x: number; y: number };
  detected: boolean;
}

const PHOTO_MODELS = [
  {
    id: 'female',
    label: 'Mẫu Nữ (1m64)',
    src: '/images/model-studio-female.jpg',
    anchor: {
      leftShoulder: { x: 0.42, y: 0.23 },
      rightShoulder: { x: 0.63, y: 0.23 },
      leftHip: { x: 0.42, y: 0.51 },
      rightHip: { x: 0.62, y: 0.51 },
      leftAnkle: { x: 0.44, y: 0.90 },
      rightAnkle: { x: 0.60, y: 0.90 },
      detected: true,
    },
  },
  {
    id: 'male',
    label: 'Mẫu Nam (1m76)',
    src: '/images/model-studio-male.jpg',
    anchor: {
      leftShoulder: { x: 0.39, y: 0.21 },
      rightShoulder: { x: 0.62, y: 0.21 },
      leftHip: { x: 0.39, y: 0.50 },
      rightHip: { x: 0.63, y: 0.50 },
      leftAnkle: { x: 0.42, y: 0.90 },
      rightAnkle: { x: 0.58, y: 0.90 },
      detected: true,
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

/**
 * If a custom uploaded closet photo has no pre-extracted PNG cutout, remove bright/uniform border background
 * on an offscreen canvas so we NEVER draw an ugly solid rectangle!
 */
function createKeyedCanvasFromRawImage(img: HTMLImageElement): HTMLCanvasElement {
  const w = Math.min(360, img.naturalWidth || 300);
  const h = Math.round(w * ((img.naturalHeight || 380) / Math.max(1, img.naturalWidth || 300)));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.drawImage(img, 0, 0, w, h);
  try {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    // Estimate corner background RGB
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
    let br = 0, bg = 0, bb = 0;
    for (const idx of corners) {
      br += d[idx];
      bg += d[idx + 1];
      bb += d[idx + 2];
    }
    br /= 4; bg /= 4; bb /= 4;
    for (let i = 0; i < d.length; i += 4) {
      const dist = Math.hypot(d[i] - br, d[i + 1] - bg, d[i + 2] - bb);
      if (dist < 26) d[i + 3] = 0;
      else if (dist < 44) d[i + 3] = Math.round(((dist - 26) / 18) * 255);
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {}
  return c;
}

function drawPoseSkeleton(ctx: CanvasRenderingContext2D, anchor: PoseAnchor, w: number, h: number) {
  const pts = [anchor.leftShoulder, anchor.rightShoulder, anchor.rightHip, anchor.leftHip];
  ctx.save();
  ctx.strokeStyle = 'rgba(70, 88, 207, 0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  pts.forEach((p, idx) => {
    const x = p.x * w;
    const y = p.y * h;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();

  ctx.setLineDash([]);
  pts.forEach((p) => {
    const x = p.x * w;
    const y = p.y * h;
    ctx.fillStyle = '#FFAA94';
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4658CF';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.restore();
}

/**
 * FitMate 5.6 Camera & Pose Studio
 * - Renders BOTH Upper (`outerwear` / `top`) AND Lower (`bottom`) simultaneously using pure U²-Net cutouts!
 * - Zero solid colored rectangles: uses pre-segmented PNG cutouts or real-time corner background keying for custom uploads.
 * - Auto-stops camera on unmount or tab hide.
 */
export default function CameraTryOnStudio({ selection, activeGarment, onSendSnapshotToAi }: CameraTryOnStudioProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<any>(null);
  const smoothedAnchorRef = useRef<PoseAnchor>({
    leftShoulder: { x: 0.36, y: 0.25 },
    rightShoulder: { x: 0.64, y: 0.25 },
    leftHip: { x: 0.40, y: 0.52 },
    rightHip: { x: 0.60, y: 0.52 },
    leftAnkle: { x: 0.41, y: 0.88 },
    rightAnkle: { x: 0.59, y: 0.88 },
    detected: false,
  });

  const [sourceMode, setSourceMode] = useState<'photo' | 'webcam'>('photo');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [poseStatus, setPoseStatus] = useState<string>('Sẵn sàng thử trực tiếp qua Camera');
  const [photoPresetId, setPhotoPresetId] = useState<'female' | 'male' | 'custom'>('male');
  const [photoSrc, setPhotoSrc] = useState('/images/model-studio-male.jpg');
  const [showSkeleton, setShowSkeleton] = useState(false);
  const [scaleAdj, setScaleAdj] = useState(1.0);
  const [yOffsetAdj, setYOffsetAdj] = useState(0);

  const upperGarment = selection.outerwear || selection.top || (activeGarment?.category !== 'bottom' ? activeGarment : null);
  const lowerGarment = selection.bottom || (activeGarment?.category === 'bottom' ? activeGarment : null);

  // Sync studio model gender when user selects female/male items (unless user uploaded custom photo)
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

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setPoseStatus('Đã dừng camera');
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) stopCamera();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      stopCamera();
    };
  }, [stopCamera]);

  const startCameraWithConsent = async () => {
    setCameraError(null);
    setSourceMode('webcam');
    setPoseStatus('Đang xin quyền camera...');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
      api.trackTelemetry('tryon_camera', upperGarment?.id || lowerGarment?.id);
      setPoseStatus('Gương Camera đang hoạt động · Căn dáng tự động');

      try {
        const vision = await import('@mediapipe/tasks-vision');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm'
        );
        const landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        landmarkerRef.current = landmarker;
        setPoseStatus('Gương Camera đang hoạt động · Tự động nhận diện vai & hông');
      } catch {
        setPoseStatus('Gương Camera đang hoạt động');
      }
    } catch {
      setCameraError(
        'Trình duyệt chưa cấp quyền Camera hoặc thiết bị không có webcam. Bạn có thể ướm thử ngay trên ảnh mẫu bên dưới hoặc chuyển sang Mặc thử trên ảnh.'
      );
      setCameraActive(false);
      setSourceMode('photo');
    }
  };

  useEffect(() => {
    let rafId = 0;
    const photoImg = new Image();
    photoImg.crossOrigin = 'anonymous';
    photoImg.src = photoSrc;

    // Load Upper garment sprite (prefer pure PNG cutout, fallback to keyed raw image)
    let upperDrawable: HTMLImageElement | HTMLCanvasElement | null = null;
    if (upperGarment) {
      const uCut = getCutoutUrl(upperGarment);
      const uImg = new Image();
      uImg.crossOrigin = 'anonymous';
      uImg.onload = () => {
        upperDrawable = uCut ? uImg : createKeyedCanvasFromRawImage(uImg);
      };
      uImg.onerror = () => {
        if (uCut) {
          const rawFallback = new Image();
          rawFallback.crossOrigin = 'anonymous';
          rawFallback.onload = () => {
            upperDrawable = createKeyedCanvasFromRawImage(rawFallback);
          };
          rawFallback.src = upperGarment.image;
        }
      };
      uImg.src = uCut || upperGarment.image;
    }

    // Load Lower garment sprite (prefer pure PNG cutout, fallback to keyed raw image)
    let lowerDrawable: HTMLImageElement | HTMLCanvasElement | null = null;
    if (lowerGarment) {
      const lCut = getCutoutUrl(lowerGarment);
      const lImg = new Image();
      lImg.crossOrigin = 'anonymous';
      lImg.onload = () => {
        lowerDrawable = lCut ? lImg : createKeyedCanvasFromRawImage(lImg);
      };
      lImg.onerror = () => {
        if (lCut) {
          const rawFallback = new Image();
          rawFallback.crossOrigin = 'anonymous';
          rawFallback.onload = () => {
            lowerDrawable = createKeyedCanvasFromRawImage(rawFallback);
          };
          rawFallback.src = lowerGarment.image;
        }
      };
      lImg.src = lCut || lowerGarment.image;
    }

    const getDims = (d: HTMLImageElement | HTMLCanvasElement) =>
      d instanceof HTMLImageElement ? { w: d.naturalWidth, h: d.naturalHeight } : { w: d.width, h: d.height };

    const drawOutfitLayers = (ctx: CanvasRenderingContext2D, anchor: PoseAnchor, w: number, h: number) => {
      const ls = { x: anchor.leftShoulder.x * w, y: anchor.leftShoulder.y * h };
      const rs = { x: anchor.rightShoulder.x * w, y: anchor.rightShoulder.y * h };
      const lh = { x: anchor.leftHip.x * w, y: anchor.leftHip.y * h };
      const rh = { x: anchor.rightHip.x * w, y: anchor.rightHip.y * h };
      const la = { x: anchor.leftAnkle.x * w, y: anchor.leftAnkle.y * h };
      const ra = { x: anchor.rightAnkle.x * w, y: anchor.rightAnkle.y * h };

      const shoulderWidth = Math.hypot(rs.x - ls.x, rs.y - ls.y);
      const hipWidth = Math.hypot(rh.x - lh.x, rh.y - lh.y);
      const hipMidX = (lh.x + rh.x) / 2;
      const hipMidY = (lh.y + rh.y) / 2;
      const ankleMidY = (la.y + ra.y) / 2;
      const legSpan = Math.max(shoulderWidth * 1.4, ankleMidY - hipMidY);
      const shAngle = Math.atan2(rs.y - ls.y, rs.x - ls.x);

      // 1. Draw Lower Garment FIRST (so shirt hem overlaps waist cleanly!)
      if (lowerDrawable) {
        const dims = getDims(lowerDrawable);
        if (dims.w > 0 && dims.h > 0) {
          const aspect = dims.h / dims.w;
          const isShorts = aspect < 1.05;
          const targetW = Math.max(hipWidth * 1.72, shoulderWidth * 1.18) * scaleAdj;
          const targetH = isShorts ? Math.min(legSpan * 0.56, targetW * aspect) : Math.min(legSpan * 1.08, targetW * aspect);

          ctx.save();
          ctx.globalAlpha = 0.96;
          ctx.translate(hipMidX, hipMidY - legSpan * 0.06 + yOffsetAdj);
          ctx.rotate(shAngle * 0.6);
          ctx.shadowColor = 'rgba(34, 38, 55, 0.18)';
          ctx.shadowBlur = 10;
          ctx.drawImage(lowerDrawable, -targetW / 2, 0, targetW, targetH);
          ctx.restore();
        }
      }

      // 2. Draw Upper Garment SECOND
      if (upperDrawable) {
        const dims = getDims(upperDrawable);
        if (dims.w > 0 && dims.h > 0) {
          const midX = (ls.x + rs.x) / 2;
          const shoulderMidY = (ls.y + rs.y) / 2;
          const aspect = dims.h / dims.w;
          // Pure cropped shirt cutout width vs shoulder span:
          const widthMult = aspect < 1.05 ? 1.82 : aspect > 1.32 ? 1.38 : 1.62;
          const drawW = shoulderWidth * widthMult * scaleAdj;
          const drawH = drawW * aspect;

          ctx.save();
          ctx.globalAlpha = 0.97;
          ctx.translate(midX, shoulderMidY + yOffsetAdj);
          ctx.rotate(shAngle);
          ctx.shadowColor = 'rgba(34, 38, 55, 0.2)';
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 4;
          ctx.drawImage(upperDrawable, -drawW / 2, -drawH * 0.13, drawW, drawH);
          ctx.restore();
        }
      }
    };

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (sourceMode === 'webcam' && cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
        const vid = videoRef.current;
        ctx.save();
        ctx.translate(w, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(vid, 0, 0, w, h);
        ctx.restore();

        if (landmarkerRef.current) {
          try {
            const res = landmarkerRef.current.detectForVideo(vid, performance.now());
            const lm = res?.landmarks?.[0];
            if (lm && lm[11] && lm[12] && lm[23] && lm[24]) {
              const target: PoseAnchor = {
                leftShoulder: { x: 1 - lm[12].x, y: lm[12].y },
                rightShoulder: { x: 1 - lm[11].x, y: lm[11].y },
                leftHip: { x: 1 - lm[24].x, y: lm[24].y },
                rightHip: { x: 1 - lm[23].x, y: lm[23].y },
                leftAnkle: lm[28] ? { x: 1 - lm[28].x, y: lm[28].y } : { x: 0.41, y: 0.88 },
                rightAnkle: lm[27] ? { x: 1 - lm[27].x, y: lm[27].y } : { x: 0.59, y: 0.88 },
                detected: true,
              };
              const a = 0.28;
              const p = smoothedAnchorRef.current;
              smoothedAnchorRef.current = {
                leftShoulder: { x: p.leftShoulder.x * (1 - a) + target.leftShoulder.x * a, y: p.leftShoulder.y * (1 - a) + target.leftShoulder.y * a },
                rightShoulder: { x: p.rightShoulder.x * (1 - a) + target.rightShoulder.x * a, y: p.rightShoulder.y * (1 - a) + target.rightShoulder.y * a },
                leftHip: { x: p.leftHip.x * (1 - a) + target.leftHip.x * a, y: p.leftHip.y * (1 - a) + target.leftHip.y * a },
                rightHip: { x: p.rightHip.x * (1 - a) + target.rightHip.x * a, y: p.rightHip.y * (1 - a) + target.rightHip.y * a },
                leftAnkle: { x: p.leftAnkle.x * (1 - a) + target.leftAnkle.x * a, y: p.leftAnkle.y * (1 - a) + target.leftAnkle.y * a },
                rightAnkle: { x: p.rightAnkle.x * (1 - a) + target.rightAnkle.x * a, y: p.rightAnkle.y * (1 - a) + target.rightAnkle.y * a },
                detected: true,
              };
            }
          } catch {}
        }

        drawOutfitLayers(ctx, smoothedAnchorRef.current, w, h);
        if (showSkeleton) drawPoseSkeleton(ctx, smoothedAnchorRef.current, w, h);
      } else {
        if (photoImg.complete && photoImg.naturalWidth > 0) {
          const imgRatio = photoImg.naturalWidth / photoImg.naturalHeight;
          const canvasRatio = w / h;
          let dw = w, dh = h, dx = 0, dy = 0;
          if (imgRatio > canvasRatio) {
            dw = h * imgRatio;
            dx = (w - dw) / 2;
          } else {
            dh = w / imgRatio;
            dy = (h - dh) / 2;
          }
          ctx.drawImage(photoImg, dx, dy, dw, dh);
        } else {
          ctx.fillStyle = '#F2F5FC';
          ctx.fillRect(0, 0, w, h);
        }

        const preset = PHOTO_MODELS.find((m) => m.id === photoPresetId) || PHOTO_MODELS[1];
        drawOutfitLayers(ctx, preset.anchor, w, h);
        if (showSkeleton) drawPoseSkeleton(ctx, preset.anchor, w, h);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [sourceMode, cameraActive, photoSrc, photoPresetId, upperGarment, lowerGarment, scaleAdj, yOffsetAdj, showSkeleton]);

  const handleUploadUserPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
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
    link.download = `fitmate-camera-tryon-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCaptureForAiTryOn = () => {
    if (!onSendSnapshotToAi) return;
    if (sourceMode === 'webcam' && cameraActive && videoRef.current && videoRef.current.readyState >= 2) {
      const vid = videoRef.current;
      const off = document.createElement('canvas');
      off.width = vid.videoWidth || 720;
      off.height = vid.videoHeight || 960;
      const ctx = off.getContext('2d');
      if (ctx) {
        ctx.translate(off.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(vid, 0, 0, off.width, off.height);
        const dataUrl = off.toDataURL('image/jpeg', 0.92);
        stopCamera();
        onSendSnapshotToAi(dataUrl);
        return;
      }
    }
    onSendSnapshotToAi(photoSrc);
  };

  return (
    <div className="space-y-4">
      {/* Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E4E7F1] bg-white p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={startCameraWithConsent}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-[13px] font-semibold cursor-pointer transition ${
              sourceMode === 'webcam' && cameraActive
                ? 'bg-[#4658CF] text-white'
                : 'border border-[#E4E7F1] text-[#222637] hover:bg-[#EEF3FF]'
            }`}
          >
            <Camera className="h-4 w-4 text-current" />
            <span>Bật Camera trực tiếp</span>
          </button>

          {PHOTO_MODELS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                stopCamera();
                setSourceMode('photo');
                setPhotoPresetId(m.id as 'female' | 'male');
                setPhotoSrc(m.src);
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold cursor-pointer transition ${
                sourceMode === 'photo' && photoPresetId === m.id
                  ? 'bg-[#4658CF] text-white'
                  : 'text-[#5A6075] hover:bg-[#EEF3FF]'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="btn-neutral inline-flex items-center gap-1.5 px-3 text-[12px] cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-[#4658CF]" />
            <span>Tải ảnh</span>
            <input type="file" accept="image/*" onChange={handleUploadUserPhoto} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleCaptureSnapshot}
            className="btn-neutral inline-flex items-center gap-1.5 px-3 text-[12px] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#4658CF]" />
            <span>Lưu ảnh</span>
          </button>
          {onSendSnapshotToAi && (
            <button
              type="button"
              onClick={handleCaptureForAiTryOn}
              className="btn-primary inline-flex min-h-[40px] items-center gap-1.5 px-3.5 text-[12px] cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Chuyển sang Mặc thử HD</span>
            </button>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-950">
          {cameraError}
        </div>
      )}

      {/* Live Canvas Stage (renders immediately in Photo Pose mode or Webcam Pose mode!) */}
      <div className="relative overflow-hidden rounded-2xl border border-[#E5E7EB] bg-[#F4F5F7]">
        <video ref={videoRef} playsInline muted className="hidden" />

        <div className="relative flex flex-col items-center bg-gradient-to-b from-[#F8F9FB] to-[#EEF0F5] py-3">
          <div className="absolute left-3.5 right-3.5 top-3.5 z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-xl border border-[#E5E7EB] bg-white/95 px-3 py-1.5 text-[12px] font-bold text-[#141722] shadow-2xs">
              {sourceMode === 'webcam' && cameraActive
                ? poseStatus
                : `Gương thử đồ (${[upperGarment && 'Áo', lowerGarment && 'Quần'].filter(Boolean).join(' + ') || 'Chưa chọn đồ'})`}
            </span>

            {sourceMode === 'webcam' && cameraActive && (
              <button
                type="button"
                onClick={stopCamera}
                className="btn-secondary inline-flex min-h-[36px] items-center gap-1.5 px-3.5 text-[12.5px] cursor-pointer"
              >
                <CameraOff className="h-4 w-4" />
                <span>Dừng camera</span>
              </button>
            )}
          </div>

          <canvas
            ref={canvasRef}
            width={570}
            height={760}
            className="max-h-[510px] w-auto rounded-xl object-contain shadow-sm"
          />
        </div>
      </div>

      {/* Fine-tuning Sliders */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E4E7F1] bg-white p-4 sm:grid-cols-3 items-center text-[13px]">
        <div>
          <div className="flex justify-between font-medium text-[#222637]">
            <span>Tỷ lệ trang phục</span>
            <span className="price-num text-[#4658CF] font-bold">{Math.round(scaleAdj * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.75}
            max={1.3}
            step={0.02}
            value={scaleAdj}
            onChange={(e) => setScaleAdj(Number(e.target.value))}
            className="fm-range mt-2 w-full"
          />
        </div>
        <div>
          <div className="flex justify-between font-medium text-[#222637]">
            <span>Căn vị trí dọc</span>
            <span className="price-num text-[#4658CF] font-bold">{yOffsetAdj}px</span>
          </div>
          <input
            type="range"
            min={-80}
            max={80}
            step={2}
            value={yOffsetAdj}
            onChange={(e) => setYOffsetAdj(Number(e.target.value))}
            className="fm-range mt-2 w-full"
          />
        </div>
        <label className="flex min-h-[36px] items-center gap-2 font-medium text-[#222637] cursor-pointer sm:justify-end">
          <input
            type="checkbox"
            checked={showSkeleton}
            onChange={(e) => setShowSkeleton(e.target.checked)}
            className="h-4 w-4 accent-[#4658CF]"
          />
          <span>Hiện khung mốc vai &amp; hông</span>
        </label>
      </div>
    </div>
  );
}
