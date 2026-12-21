import * as THREE from 'three';
import { buildBodyFrame, buildBodyMesh, estimateBody, type BodyFrame, type BodyGender, type BodyMetrics } from './body';
import { loft, ring } from './geometry';
import {
  buildBackpack,
  buildCap,
  buildCrossbody,
  buildSneaker,
  chartRow,
  createBuildState,
  dress,
  garmentKind,
  type WearPiece,
} from './garments';
import { fabricKindFor, fabricMaterial, weaveTexture } from './textures';
import type { CameraFocus } from './stage';

export interface SceneResult {
  object: THREE.Group;
  focus: CameraFocus;
  /** Close-up on seams/collar for the "inspect stitching" button. */
  detail: CameraFocus;
}

const mannequinMaterial = () =>
  new THREE.MeshStandardMaterial({ color: '#ECE7DF', roughness: 0.42, metalness: 0.02, side: THREE.DoubleSide });

const formMaterial = () =>
  new THREE.MeshStandardMaterial({ color: '#D8CCB6', roughness: 0.9, map: weaveTexture('canvas'), bumpMap: weaveTexture('canvas'), bumpScale: 0.8 });

const woodMaterial = () => new THREE.MeshStandardMaterial({ color: '#8A6A4C', roughness: 0.55 });
const darkMetal = () => new THREE.MeshStandardMaterial({ color: '#2B2E36', roughness: 0.35, metalness: 0.7 });

export function defaultBodyFor(gender: BodyGender): BodyMetrics {
  return gender === 'nu'
    ? estimateBody({ heightCm: 160, weightKg: 50, gender: 'nu' })
    : estimateBody({ heightCm: 172, weightKg: 64, gender: 'nam' });
}

function pedestal(radius: number, height: number) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, height, 64), new THREE.MeshStandardMaterial({ color: '#FAFAF8', roughness: 0.35 }));
  top.position.y = height / 2;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  return g;
}

function standPole(fromY: number, toY: number) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, fromY - toY, 16), darkMetal());
  pole.position.y = (fromY + toY) / 2;
  pole.castShadow = true;
  g.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.022, 48), darkMetal());
  base.position.y = 0.011;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  return g;
}

/** Idea 1: the product alone on a display form / pedestal, for the 360° viewer. */
export function buildProductDisplay(piece: WearPiece, gender: BodyGender): SceneResult {
  const metrics = defaultBodyFor(gender);
  const frame = buildBodyFrame(metrics);
  const { y, H } = frame;
  const g = new THREE.Group();
  const cat = piece.product.category;
  const kind = garmentKind(piece.product);
  const st = createBuildState(frame, false, false);

  if (cat === 'top' || cat === 'outerwear') {
    const lo = y.crotch + 0.03 * H;
    g.add(buildBodyMesh(frame, formMaterial(), { head: false, arms: false, legs: false, feet: false, torsoRange: [lo, y.neckTop] }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.034, 0.05, 24), woodMaterial());
    cap.position.y = y.neckTop + 0.02;
    g.add(cap);
    g.add(standPole(lo, 0));
    g.add(dress(st, [piece]));
    const chest = frame.torso.at(y.chest);
    return {
      object: g,
      focus: { target: new THREE.Vector3(0, (y.neckBase + y.crotch) / 2 + 0.02, 0), distance: 1.75, elevation: 0.08 },
      detail: { target: new THREE.Vector3(0.02, y.chest + 0.02, chest.z + chest.b), distance: 0.62, elevation: 0.18 },
    };
  }

  if (cat === 'bottom') {
    const waistTop = y.hip + (y.waist - y.hip) * 0.9;
    g.add(buildBodyMesh(frame, formMaterial(), { head: false, arms: false, torsoRange: [y.crotch - 0.012 * H, waistTop] }));
    g.add(dress(st, [piece]));
    const hip = frame.torso.at(y.hip);
    return {
      object: g,
      focus: { target: new THREE.Vector3(0, y.hip * 0.52, 0), distance: 2.25, elevation: 0.1 },
      detail: { target: new THREE.Vector3(0.03, y.hip + 0.03, hip.z + hip.b), distance: 0.62, elevation: 0.12 },
    };
  }

  if (cat === 'footwear') {
    const row = chartRow(piece.product, piece.size);
    const len = ((row?.footCm || metrics.footCm) + 1.6) / 100;
    g.add(pedestal(0.26, 0.06));
    const fk = fabricKindFor(piece.product.material || '', piece.product.name, piece.product.subCategory);
    const left = buildSneaker(piece.colorHex, len, fk === 'cotton' ? 'canvas' : fk);
    left.position.set(-0.075, 0.06, -len * 0.5);
    left.rotation.y = 0.12;
    const right = buildSneaker(piece.colorHex, len, fk === 'cotton' ? 'canvas' : fk);
    right.position.set(0.085, 0.06, -len * 0.42);
    right.rotation.y = -0.2;
    g.add(left, right);
    return {
      object: g,
      focus: { target: new THREE.Vector3(0, 0.1, 0), distance: 0.95, elevation: 0.38 },
      detail: { target: new THREE.Vector3(0.08, 0.13, 0.02), distance: 0.32, elevation: 0.5 },
    };
  }

  // Accessories.
  if (kind === 'cap') {
    const head = frame.head;
    const neckR = 0.05;
    const form = new THREE.Group();
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 32), mannequinMaterial());
    headMesh.scale.set(head.rx, head.ry, head.rz);
    headMesh.position.copy(head.center);
    headMesh.castShadow = true;
    form.add(headMesh);
    const neck = loft([ring(0, y.neckBase - 0.06, -0.01, neckR * 1.5, neckR * 1.3), ring(0, y.neckTop + 0.02, -0.005, neckR, neckR * 0.95)], {
      perSpan: 2,
      capStart: true,
    });
    form.add(new THREE.Mesh(neck.geometry, mannequinMaterial()));
    form.add(standPole(y.neckBase - 0.06, 0));
    g.add(form);
    g.add(buildCap(piece.colorHex, head));
    return {
      object: g,
      focus: { target: new THREE.Vector3(0, head.center.y, 0), distance: 0.95, elevation: 0.15 },
      detail: { target: new THREE.Vector3(0, head.center.y + head.ry * 0.3, head.rz), distance: 0.35, elevation: 0.3 },
    };
  }
  g.add(pedestal(0.28, 0.06));
  if (kind === 'backpack') {
    const bag = buildBackpack(piece.colorHex);
    bag.position.set(0, 0.06 + 0.21, 0);
    bag.rotation.y = Math.PI;
    g.add(bag);
    return {
      object: g,
      focus: { target: new THREE.Vector3(0, 0.28, 0), distance: 1.25, elevation: 0.18 },
      detail: { target: new THREE.Vector3(0, 0.22, 0.09), distance: 0.4, elevation: 0.1 },
    };
  }
  const bag = buildCrossbody(piece.colorHex, fabricKindFor(piece.product.material || '', piece.product.name, piece.product.subCategory));
  bag.position.set(0, 0.06 + 0.075, 0);
  g.add(bag);
  const strap = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.1, 0.2, 0),
        new THREE.Vector3(-0.16, 0.08, 0.1),
        new THREE.Vector3(0, 0.065, 0.2),
        new THREE.Vector3(0.16, 0.08, 0.1),
        new THREE.Vector3(0.1, 0.2, 0),
      ]),
      40,
      0.005,
      8
    ),
    fabricMaterial({ kind: 'leather', hex: piece.colorHex })
  );
  g.add(strap);
  return {
    object: g,
    focus: { target: new THREE.Vector3(0, 0.14, 0), distance: 0.95, elevation: 0.25 },
    detail: { target: new THREE.Vector3(0, 0.15, 0.04), distance: 0.32, elevation: 0.15 },
  };
}

/** Ideas 2 & 3: a full mannequin built from the shopper's measurements, wearing every piece. */
export function buildMannequinScene(metrics: BodyMetrics, pieces: WearPiece[], opts: { heat?: boolean } = {}): SceneResult & { frame: BodyFrame } {
  const frame = buildBodyFrame(metrics);
  const g = new THREE.Group();
  const wearsShoes = pieces.some((p) => p.product.category === 'footwear');
  g.add(buildBodyMesh(frame, mannequinMaterial(), { feet: !wearsShoes }));
  const st = createBuildState(frame, Boolean(opts.heat));
  g.add(dress(st, pieces));
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.012, 64), new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 }));
  base.position.y = -0.006;
  base.receiveShadow = true;
  g.add(base);
  const { y, H } = frame;
  const chest = frame.torso.at(y.chest);
  return {
    object: g,
    frame,
    focus: { target: new THREE.Vector3(0, H * 0.52, 0), distance: H * 2.05, elevation: 0.06 },
    detail: { target: new THREE.Vector3(0, y.chest - 0.02, chest.z + chest.b), distance: 0.85, elevation: 0.12 },
  };
}
