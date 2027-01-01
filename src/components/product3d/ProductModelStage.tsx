import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Hand, Maximize2, Pause, Play, RotateCcw } from 'lucide-react';
import type { ProductModelInfo } from '../../lib/product3d/modelIndex';

interface Props {
  model: ProductModelInfo;
  vi?: boolean;
  /**
   * Set when the stage sits inside a scrolling page instead of a full-screen dialog:
   * the wheel and vertical swipes then scroll the page, and a button opens the large view.
   */
  onExpand?: () => void;
  /** Tells the admin form whether the picked file opens. */
  onResult?: (opened: boolean) => void;
}

type Status = 'loading' | 'ready' | 'error';

/** Soft round shadow drawn once into a canvas; cheaper than real-time shadows and never flickers. */
function blobShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, 'rgba(20,23,34,0.34)');
  grd.addColorStop(0.45, 'rgba(20,23,34,0.16)');
  grd.addColorStop(1, 'rgba(20,23,34,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
    for (const m of mats) {
      for (const v of Object.values(m)) {
        if (v && typeof v === 'object' && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose();
      }
      m.dispose();
    }
  });
}

/** Turntable for one product model. Changing `model` swaps the product without rebuilding the renderer. */
export default function ProductModelStage({ model, vi = true, onExpand, onResult }: Props) {
  const inline = Boolean(onExpand);
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const showRef = useRef<((root: THREE.Object3D | null) => void) | null>(null);
  const resetRef = useRef<() => void>(() => {});
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [status, setStatus] = useState<Status>('loading');
  const [progress, setProgress] = useState(0);
  const [spinning, setSpinning] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setStatus('error');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.8;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.75;
    pmrem.dispose();
    // The lights follow the camera, so the back of a garment is lit as well as the front.
    const rig = new THREE.Group();
    const key = new THREE.DirectionalLight('#FFF8F0', 1.15);
    key.position.set(1.3, 1.9, 2.2);
    const rim = new THREE.DirectionalLight('#E6ECFF', 0.7);
    rim.position.set(-2.4, 1.2, 0.4);
    rig.add(key, key.target, rim, rim.target);
    scene.add(rig);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    const controls = new OrbitControls(camera, renderer.domElement);
    controlsRef.current = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.autoRotateSpeed = 1.4;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI - 0.35;
    const onStart = () => setTouched(true);
    controls.addEventListener('start', onStart);
    // Inside a page the wheel scrolls the page; ctrl + wheel (trackpad pinch) still zooms the model.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) e.stopImmediatePropagation();
    };
    if (inline) {
      renderer.domElement.style.touchAction = 'pan-y';
      mount.addEventListener('wheel', onWheel, { capture: true });
    }

    const shadowTex = blobShadowTexture();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = -1;
    shadow.visible = false;
    scene.add(shadow);

    const resize = () => {
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(mount);
    resize();

    let root: THREE.Object3D | null = null;
    showRef.current = (next) => {
      if (root) {
        scene.remove(root);
        disposeObject(root);
      }
      root = next;
      shadow.visible = Boolean(root);
      if (!root) return;
      // stand the model on the floor, centred on the turntable axis
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      root.position.set(-centre.x, -box.min.y, -centre.z);
      scene.add(root);
      const footprint = Math.max(size.x, size.z);
      shadow.scale.set(footprint * 1.25, footprint * 0.9, 1);
      shadow.position.y = 0.002;
      const target = new THREE.Vector3(0, size.y * 0.5, 0);
      // leave room for the hint and the buttons, and fit wide items on narrow phone screens
      const radius = Math.max(size.y * 0.66, (footprint * 0.6) / Math.min(1, camera.aspect));
      const fov = THREE.MathUtils.degToRad(camera.fov);
      const dist = (radius / Math.sin(fov / 2)) * 1.02;
      controls.minDistance = dist * 0.35;
      controls.maxDistance = dist * 1.6;
      const home = () => {
        camera.position.set(0, target.y + dist * 0.12, dist);
        controls.target.copy(target);
        controls.update();
      };
      home();
      resetRef.current = home;
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      controls.update();
      const yaw = controls.getAzimuthalAngle();
      rig.rotation.y = yaw;
      scene.environmentRotation.y = yaw;
      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.removeEventListener('start', onStart);
      controls.dispose();
      controlsRef.current = null;
      showRef.current?.(null);
      showRef.current = null;
      mount.removeEventListener('wheel', onWheel, { capture: true });
      shadow.geometry.dispose();
      (shadow.material as THREE.Material).dispose();
      shadowTex.dispose();
      envRT.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [inline]);

  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = spinning;
  }, [spinning, inline]);

  useEffect(() => {
    if (!showRef.current) return;
    let cancelled = false;
    setStatus('loading');
    setProgress(0);
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    // Blender's own "Compression" option is Draco. The decoder is downloaded only for files that use it.
    const draco = new DRACOLoader();
    loader.setDRACOLoader(draco);
    loader.load(
      model.url,
      (gltf) => {
        if (cancelled || !showRef.current) {
          disposeObject(gltf.scene);
          return;
        }
        showRef.current(gltf.scene);
        setStatus('ready');
        onResultRef.current?.(true);
      },
      (e) => {
        const total = e.total || model.bytes;
        if (total && !cancelled) setProgress(Math.min(0.99, e.loaded / total));
      },
      () => {
        if (cancelled) return;
        showRef.current?.(null);
        setStatus('error');
        onResultRef.current?.(false);
      }
    );
    return () => {
      cancelled = true;
      draco.dispose();
    };
  }, [model.url, model.bytes, inline]);

  const toggleSpin = useCallback(() => setSpinning((s) => !s), []);

  const sizeLabel = model.bytes ? `${(model.bytes / 1024 / 1024).toFixed(1)} MB` : '';

  return (
    <div className="relative h-full w-full bg-gradient-to-b from-[#FAFAF8] to-[#EDEDEA]">
      <div ref={mountRef} className="absolute inset-0" />

      {status === 'loading' && (
        <div role="status" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#F4F4F2]/80">
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#E1E3EA]">
            <div className="h-full rounded-full bg-[#2F45C5] transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <p className="text-[12.5px] font-medium text-[#5B6070]">
            {vi ? 'Đang tải model 3D' : 'Loading 3D model'}
            {sizeLabel ? ` (${sizeLabel})` : ''}…
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
          <p className="max-w-xs text-[13px] text-[#5B6070]">
            {vi
              ? 'Không mở được model 3D trên trình duyệt này. Bạn vẫn có thể xem ảnh sản phẩm.'
              : 'This browser could not open the 3D model. Product photos are still available.'}
          </p>
        </div>
      )}

      {status === 'ready' && !touched && (
        <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-white/90 px-3 py-1.5 text-[12px] font-medium text-[#141722] shadow-sm">
          <Hand className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
          {inline
            ? vi ? 'Kéo để xoay' : 'Drag to turn'
            : vi ? 'Kéo để xoay, cuộn hoặc chụm 2 ngón để phóng to' : 'Drag to turn, scroll or pinch to zoom'}
        </div>
      )}

      {status === 'ready' && (
        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2">
          <button
            type="button"
            onClick={toggleSpin}
            className="whitespace-nowrap inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#141722] shadow-md hover:bg-[#F4F4F2] cursor-pointer"
          >
            {spinning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {spinning ? (vi ? 'Dừng xoay' : 'Pause') : vi ? 'Tự xoay' : 'Spin'}
          </button>
          <button
            type="button"
            onClick={() => resetRef.current()}
            aria-label={vi ? 'Góc ban đầu' : 'Reset view'}
            className="whitespace-nowrap inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#141722] shadow-md hover:bg-[#F4F4F2] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span className={inline ? 'hidden sm:inline' : ''}>{vi ? 'Góc ban đầu' : 'Reset view'}</span>
          </button>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="whitespace-nowrap inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-[12.5px] font-bold text-[#141722] shadow-md hover:bg-[#F4F4F2] cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" />
              {vi ? 'Phóng to' : 'Enlarge'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
