import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { disposeObject } from './geometry';

export interface CameraFocus {
  target: THREE.Vector3;
  distance: number;
  /** Polar elevation in radians (0 = level). */
  elevation?: number;
}

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, 'rgba(20,23,34,0.16)');
  g.addColorStop(0.55, 'rgba(20,23,34,0.06)');
  g.addColorStop(1, 'rgba(20,23,34,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * A small three.js stage: renderer, lights, soft floor shadow, orbit controls with damping,
 * render-on-demand and an optional turntable spin. One instance per canvas.
 */
export class Fit3DStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private container: HTMLElement;
  private content: THREE.Object3D | null = null;
  private raf = 0;
  private dirty = true;
  private resizeObs: ResizeObserver;
  private home: CameraFocus | null = null;
  private anim: { from: CameraFocus; to: CameraFocus; start: number; dur: number } | null = null;
  private visible = true;
  private io: IntersectionObserver | null = null;
  onUserInteract?: () => void;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.02, 30);
    this.camera.position.set(0.6, 1.3, 3.2);

    const hemi = new THREE.HemisphereLight('#FFFFFF', '#B9B2A6', 0.5);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF6EC', 2.7);
    key.position.set(1.9, 3.0, 2.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.2;
    key.shadow.camera.right = 1.2;
    key.shadow.camera.top = 2.2;
    key.shadow.camera.bottom = -0.4;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 8;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#DCE5FF', 1.3);
    const fill = new THREE.DirectionalLight('#FFFFFF', 0.45);
    fill.position.set(-2.5, 1.2, 2.0);
    this.scene.add(fill);
    rim.position.set(-2.2, 2.0, -2.4);
    this.scene.add(rim);

    const floorShadow = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.ShadowMaterial({ opacity: 0.16 }));
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.receiveShadow = true;
    this.scene.add(floorShadow);
    const floorGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.9, 48),
      new THREE.MeshBasicMaterial({ map: floorTexture(), transparent: true, depthWrite: false })
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.y = 0.001;
    this.scene.add(floorGlow);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI / 2 + 0.08;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.addEventListener('change', () => (this.dirty = true));
    this.controls.addEventListener('start', () => {
      this.anim = null;
      this.onUserInteract?.();
    });

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver((entries) => {
        this.visible = entries.some((e) => e.isIntersecting);
      });
      this.io.observe(container);
    }
    this.resize();
    this.loop();
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.visible) return;
    if (this.anim) {
      const k = Math.min(1, (performance.now() - this.anim.start) / this.anim.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      const target = this.anim.from.target.clone().lerp(this.anim.to.target, e);
      const dist = this.anim.from.distance + (this.anim.to.distance - this.anim.from.distance) * e;
      const dir = this.camera.position.clone().sub(this.controls.target).normalize();
      if (this.anim.to.elevation !== undefined && this.anim.from.elevation !== undefined) {
        const elev = this.anim.from.elevation + (this.anim.to.elevation - this.anim.from.elevation) * e;
        const flat = Math.hypot(dir.x, dir.z) || 1;
        dir.set((dir.x / flat) * Math.cos(elev), Math.sin(elev), (dir.z / flat) * Math.cos(elev));
      }
      this.controls.target.copy(target);
      this.camera.position.copy(target).addScaledVector(dir, dist);
      if (k >= 1) this.anim = null;
      this.dirty = true;
    }
    const changed = this.controls.update();
    if (changed || this.dirty || this.controls.autoRotate) {
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
    }
  };

  private currentFocus(): CameraFocus {
    const off = this.camera.position.clone().sub(this.controls.target);
    return { target: this.controls.target.clone(), distance: off.length(), elevation: Math.asin(off.y / (off.length() || 1)) };
  }

  /** Replaces the displayed object. With `keepView` the camera stays where the shopper left it. */
  setContent(obj: THREE.Object3D, focus: CameraFocus, keepView = false) {
    if (this.content) {
      this.scene.remove(this.content);
      disposeObject(this.content);
    }
    this.content = obj;
    this.scene.add(obj);
    const first = !this.home;
    this.home = focus;
    this.controls.minDistance = focus.distance * 0.18;
    this.controls.maxDistance = focus.distance * 2.2;
    if (first || !keepView) {
      const elev = focus.elevation ?? 0.12;
      const dir = new THREE.Vector3(0.38, 0, 1).normalize();
      this.controls.target.copy(focus.target);
      this.camera.position
        .copy(focus.target)
        .add(new THREE.Vector3(dir.x * Math.cos(elev), Math.sin(elev), dir.z * Math.cos(elev)).multiplyScalar(focus.distance));
    }
    this.dirty = true;
  }

  flyTo(focus: CameraFocus, dur = 650) {
    const from = this.currentFocus();
    this.anim = { from, to: { ...focus, elevation: focus.elevation ?? from.elevation }, start: performance.now(), dur };
  }

  resetView() {
    if (this.home) this.flyTo({ ...this.home, elevation: this.home.elevation ?? 0.12 });
  }

  zoom(factor: number) {
    const f = this.currentFocus();
    const d = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, f.distance * factor));
    this.flyTo({ target: f.target, distance: d }, 300);
  }

  setAutoRotate(on: boolean) {
    this.controls.autoRotate = on;
    this.dirty = true;
  }

  snapshot(type = 'image/png') {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL(type);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.io?.disconnect();
    this.controls.dispose();
    if (this.content) disposeObject(this.content);
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
