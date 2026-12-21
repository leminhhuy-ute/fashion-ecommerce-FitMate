import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, Pause, Play, ScanSearch, Hand } from 'lucide-react';
import { Fit3DStage } from '../../lib/fit3d/stage';
import type { SceneResult } from '../../lib/fit3d/compose';

export interface Fit3DCanvasHandle {
  snapshot: () => string | null;
  showDetail: () => void;
  resetView: () => void;
}

interface Props {
  scene: SceneResult | null;
  /** Keep the camera where the shopper left it when the scene is rebuilt (colour / size changes). */
  keepView?: boolean;
  autoRotateInitially?: boolean;
  className?: string;
  vi?: boolean;
  detailLabel?: string;
  children?: React.ReactNode;
}

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export const Fit3DCanvas = forwardRef<Fit3DCanvasHandle, Props>(function Fit3DCanvas(
  { scene, keepView = true, autoRotateInitially = true, className = '', vi = true, detailLabel, children },
  ref
) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Fit3DStage | null>(null);
  const sceneRef = useRef<SceneResult | null>(null);
  const [spinning, setSpinning] = useState(autoRotateInitially);
  const [hint, setHint] = useState(true);
  const [supported] = useState(() => (typeof window === 'undefined' ? true : webglAvailable()));

  useEffect(() => {
    if (!hostRef.current || !supported) return;
    const stage = new Fit3DStage(hostRef.current);
    stageRef.current = stage;
    stage.setAutoRotate(autoRotateInitially && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    stage.onUserInteract = () => {
      setHint(false);
      setSpinning(false);
      stage.setAutoRotate(false);
    };
    if (sceneRef.current) stage.setContent(sceneRef.current.object, sceneRef.current.focus, false);
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  useEffect(() => {
    sceneRef.current = scene;
    if (scene && stageRef.current) stageRef.current.setContent(scene.object, scene.focus, keepView);
  }, [scene, keepView]);

  useImperativeHandle(ref, () => ({
    snapshot: () => stageRef.current?.snapshot() ?? null,
    showDetail: () => {
      if (sceneRef.current) stageRef.current?.flyTo(sceneRef.current.detail);
    },
    resetView: () => stageRef.current?.resetView(),
  }));

  const toggleSpin = () => {
    const next = !spinning;
    setSpinning(next);
    stageRef.current?.setAutoRotate(next);
  };

  const btn =
    'flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#141722] shadow-sm ring-1 ring-[#E6E8EF] transition hover:bg-[#141722] hover:text-white cursor-pointer';

  if (!supported) {
    return (
      <div className={`flex items-center justify-center bg-[#F4F4F2] p-6 text-center text-[13px] text-[#5C6274] ${className}`}>
        {vi
          ? 'Trình duyệt này chưa bật WebGL nên không hiển thị được mô hình 3D. Bạn thử Chrome, Edge hoặc Safari bản mới nhé.'
          : 'This browser has WebGL turned off, so the 3D model cannot be shown.'}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[radial-gradient(circle_at_50%_38%,#FFFFFF_0%,#F1F2F6_58%,#E6E8EF_100%)] ${className}`}>
      <div ref={hostRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" aria-label={vi ? 'Mô hình 3D, kéo để xoay' : '3D model, drag to rotate'} role="img" />
      {children}
      <div className="absolute bottom-3 right-3 flex flex-col gap-2">
        <button type="button" className={btn} onClick={() => stageRef.current?.zoom(0.75)} aria-label={vi ? 'Phóng to' : 'Zoom in'} title={vi ? 'Phóng to' : 'Zoom in'}>
          <Plus className="h-4 w-4" />
        </button>
        <button type="button" className={btn} onClick={() => stageRef.current?.zoom(1.33)} aria-label={vi ? 'Thu nhỏ' : 'Zoom out'} title={vi ? 'Thu nhỏ' : 'Zoom out'}>
          <Minus className="h-4 w-4" />
        </button>
        <button type="button" className={btn} onClick={toggleSpin} aria-label={spinning ? (vi ? 'Dừng xoay' : 'Stop spin') : vi ? 'Tự xoay' : 'Auto spin'} title={spinning ? (vi ? 'Dừng xoay' : 'Stop spin') : vi ? 'Tự xoay' : 'Auto spin'}>
          {spinning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
        <button type="button" className={btn} onClick={() => stageRef.current?.resetView()} aria-label={vi ? 'Về góc nhìn ban đầu' : 'Reset view'} title={vi ? 'Về góc nhìn ban đầu' : 'Reset view'}>
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          setSpinning(false);
          stageRef.current?.setAutoRotate(false);
          if (sceneRef.current) stageRef.current?.flyTo(sceneRef.current.detail);
        }}
        className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#141722] px-3.5 py-2 text-[12px] font-bold text-white shadow-md transition hover:bg-[#2F45C5] cursor-pointer"
      >
        <ScanSearch className="h-4 w-4" />
        {detailLabel || (vi ? 'Soi đường may' : 'Inspect seams')}
      </button>
      {hint && (
        <div className="pointer-events-none absolute left-1/2 top-3 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-white/90 px-3 py-1.5 text-[11.5px] font-semibold text-[#5C6274] shadow-xs ring-1 ring-[#E6E8EF]">
          <Hand className="h-3.5 w-3.5" />
          <span className="sm:hidden">{vi ? 'Vuốt để xoay · Chụm để phóng to' : 'Swipe to rotate · Pinch to zoom'}</span>
          <span className="hidden sm:inline">{vi ? 'Kéo để xoay 360° · Cuộn hoặc chụm 2 ngón để phóng to' : 'Drag to rotate · Scroll or pinch to zoom'}</span>
        </div>
      )}
    </div>
  );
});
