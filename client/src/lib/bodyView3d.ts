import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BodyBuild } from './bodyFit';
import { clothKind, lookalikeCloth, type ClothFinish, type ClothKind, type LookalikeCloth } from './clothLook';

const MODEL: Record<BodyBuild, string> = {
  male: '/models/mannequin-male.glb',
  female: '/models/mannequin-female.glb',
};

type Cut = HTMLCanvasElement;

export type BodyCuts = {
  top: Cut | null;
  bottom: Cut | null;
  shoes: Cut | null;
  dress: Cut | null;
  accessory: Cut | null;
  face: Cut | null;
};

export type GarmentNotes = {
  top?: string | null;
  bottom?: string | null;
  shoes?: string | null;
  dress?: string | null;
  accessory?: string | null;
};

export type BodyView = {
  ready: Promise<void>;
  dress: (cuts: BodyCuts, notes?: GarmentNotes) => void;
  zoomIn: () => void;
  spin: () => void;
  dispose: () => void;
};

const UP = new THREE.Vector3(0, 1, 0);

function materialName(mesh: THREE.Mesh): string {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  return mat?.name || '';
}

function carcassOf(root: THREE.Object3D): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (materialName(mesh) === 'carcass') found = mesh;
  });
  return found;
}

function clothMaterial(cloth: LookalikeCloth): THREE.MeshStandardMaterial {
  const tex = new THREE.CanvasTexture(cloth.canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(cloth.repeat[0], cloth.repeat[1]);
  tex.anisotropy = 8;
  const finish: Record<ClothFinish, { roughness: number; metalness: number }> = {
    leather: { roughness: 0.42, metalness: 0.14 },
    silk: { roughness: 0.28, metalness: 0.06 },
    denim: { roughness: 0.78, metalness: 0 },
    soft: { roughness: 0.86, metalness: 0 },
    pattern: { roughness: 0.48, metalness: 0.08 },
  };
  const shade = finish[cloth.finish];
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: shade.roughness,
    metalness: shade.metalness,
    side: THREE.DoubleSide,
  });
}

function tube(from: THREE.Vector3, to: THREE.Vector3, radiusFrom: number, radiusTo: number, material: THREE.Material, open = true) {
  const dir = new THREE.Vector3().subVectors(to, from);
  const length = Math.max(0.02, dir.length());
  const geo = new THREE.CylinderGeometry(radiusTo, radiusFrom, length, 28, 1, open);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  return mesh;
}

function clearGroup(group: THREE.Group) {
  const materials = new Set<THREE.Material>();
  while (group.children.length) {
    const child = group.children.pop();
    if (!child) break;
    child.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => materials.add(mat));
    });
  }
  materials.forEach((mat) => {
    const textured = mat as THREE.MeshStandardMaterial;
    textured.map?.dispose();
    textured.dispose();
  });
}

type Frame = {
  center: THREE.Vector3;
  size: THREE.Vector3;
  min: THREE.Vector3;
  female: boolean;
  bands: { t: number; r: number }[];
  feet: THREE.Vector3[];
  footBoxes: THREE.Box3[];
  shoulderX: number;
  wristX: number;
};

function yOf(frame: Frame, fraction: number) {
  return frame.min.y + frame.size.y * fraction;
}

/** Radius of the torso at this height, plus enough slack that the cloth clears the back as well as the front. */
function girth(frame: Frame, t: number) {
  const bands = frame.bands;
  const fallback = Math.max(frame.size.z * 0.52, frame.size.x * 0.22);
  if (!bands.length) return fallback;
  let r = bands[0].r;
  for (let i = 0; i < bands.length; i += 1) {
    const band = bands[i];
    if (i === bands.length - 1 || t <= band.t) {
      const prev = bands[Math.max(0, i - 1)];
      const span = band.t - prev.t || 1;
      const u = THREE.MathUtils.clamp((t - prev.t) / span, 0, 1);
      r = prev.r + (band.r - prev.r) * u;
      break;
    }
  }
  return r + Math.max(0.016, frame.size.z * 0.06);
}

function measureBody(mesh: THREE.Mesh, box: THREE.Box3, female: boolean): Frame {
  mesh.updateWorldMatrix(true, true);
  const attr = mesh.geometry.getAttribute('position');
  const point = new THREE.Vector3();
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const min = box.min.clone();
  const height = Math.max(0.01, size.y);
  const bandsT = [0.12, 0.28, 0.42, 0.55, 0.68, 0.78];
  const maxR = bandsT.map(() => 0);
  const feetL: THREE.Vector3[] = [];
  const feetR: THREE.Vector3[] = [];
  const footCut = 0.12;
  let shoulderSum = 0;
  let shoulderN = 0;
  let wristSum = 0;
  let wristN = 0;
  const armCut = size.x * 0.2;
  for (let i = 0; i < attr.count; i += 1) {
    point.fromBufferAttribute(attr as THREE.BufferAttribute, i);
    point.applyMatrix4(mesh.matrixWorld);
    const t = (point.y - min.y) / height;
    const dx = point.x - center.x;
    if (t < footCut) {
      (dx < 0 ? feetL : feetR).push(point.clone());
      continue;
    }
    if (Math.abs(dx) > armCut) {
      if (t > 0.64 && t < 0.8) {
        shoulderSum += Math.abs(dx);
        shoulderN += 1;
      } else if (t > 0.4 && t < 0.56) {
        wristSum += Math.abs(dx);
        wristN += 1;
      }
      continue;
    }
    const radius = Math.hypot(dx, point.z - center.z);
    bandsT.forEach((band, index) => {
      if (Math.abs(t - band) <= 0.05 && radius > maxR[index]) maxR[index] = radius;
    });
  }
  const average = (pts: THREE.Vector3[], side: number) => {
    const foot = new THREE.Vector3(center.x + side * size.x * 0.1, min.y, center.z);
    if (!pts.length) return foot;
    foot.set(0, 0, 0);
    pts.forEach((p) => foot.add(p));
    foot.multiplyScalar(1 / pts.length);
    foot.y = min.y;
    return foot;
  };
  const fallback = Math.max(size.z * 0.5, size.x * 0.2);
  const footBox = (pts: THREE.Vector3[], foot: THREE.Vector3) => {
    const box = new THREE.Box3();
    if (pts.length < 6) {
      box.setFromCenterAndSize(foot, new THREE.Vector3(size.x * 0.12, size.y * 0.05, size.y * 0.14));
      box.min.y = min.y;
      box.max.y = min.y + size.y * 0.05;
      return box;
    }
    pts.forEach((p) => box.expandByPoint(p));
    box.expandByVector(new THREE.Vector3(0.01, 0.006, 0.015));
    box.min.y = Math.min(box.min.y, min.y);
    return box;
  };
  const feet = [average(feetL, -1), average(feetR, 1)];
  return {
    center,
    size,
    min,
    female,
    bands: bandsT.map((t, index) => ({ t, r: maxR[index] > 0.01 ? maxR[index] : fallback })),
    feet,
    footBoxes: [footBox(feetL, feet[0]), footBox(feetR, feet[1])],
    shoulderX: shoulderN ? shoulderSum / shoulderN : size.x * 0.32,
    wristX: wristN ? wristSum / wristN : size.x * 0.42,
  };
}

function wear(group: THREE.Group, frame: Frame, kind: ClothKind, cloth: LookalikeCloth) {
  const material = clothMaterial(cloth);
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  const { center, size } = frame;
  const shoulderR = girth(frame, 0.74);
  const waistR = girth(frame, 0.56);
  const hipR = girth(frame, 0.4);
  const armX = frame.shoulderX;
  const handX = Math.max(frame.wristX, armX + size.x * 0.06);
  const sleeveTop = Math.max(size.x * 0.07, shoulderR * 0.28);
  const sleeveWrist = sleeveTop * 0.62;

  const addTorso = (top: number, hem: number, rTop: number, rHem: number) => {
    group.add(tube(new THREE.Vector3(center.x, yOf(frame, hem), center.z), new THREE.Vector3(center.x, yOf(frame, top), center.z), rHem, rTop, material));
  };
  const addSleeves = (top: number, wrist: number) => {
    ([-1, 1] as const).forEach((side) => {
      group.add(
        tube(
          new THREE.Vector3(center.x + side * armX, yOf(frame, top), center.z),
          new THREE.Vector3(center.x + side * handX, yOf(frame, wrist), center.z + size.z * 0.04),
          sleeveTop,
          sleeveWrist,
          material
        )
      );
    });
  };
  const addLegs = (hip: number, ankle: number, rHip: number, rAnkle: number) => {
    frame.feet.forEach((foot) => {
      group.add(
        tube(
          new THREE.Vector3(foot.x, yOf(frame, ankle), foot.z),
          new THREE.Vector3(foot.x, yOf(frame, hip), center.z),
          rAnkle,
          rHip,
          material
        )
      );
    });
  };

  if (kind === 'jacket' || kind === 'shirt' || kind === 'coat' || kind === 'corset') {
    const hem = kind === 'coat' ? 0.28 : kind === 'corset' ? 0.55 : kind === 'shirt' ? 0.44 : 0.48;
    const top = kind === 'corset' ? 0.72 : 0.8;
    const flare = kind === 'jacket' ? 1.05 : kind === 'coat' ? 1.12 : 1;
    addTorso(top, hem, shoulderR, waistR * flare);
    if (kind !== 'corset') addSleeves(0.78, kind === 'coat' ? 0.36 : 0.44);
    return;
  }
  if (kind === 'pants' || kind === 'wide' || kind === 'shorts') {
    const ankle = kind === 'shorts' ? 0.36 : 0.12;
    const legR = Math.max(size.z * 0.24, size.x * 0.08);
    const rAnkle = kind === 'wide' ? legR * 1.35 : kind === 'shorts' ? legR : legR * 0.72;
    addLegs(0.52, ankle, legR * 1.15, rAnkle);
    return;
  }
  if (kind === 'skirt') {
    addTorso(0.52, 0.2, waistR * 1.02, hipR);
    return;
  }
  if (kind === 'bag' || kind === 'necklace' || kind === 'glasses' || kind === 'hat' || kind === 'belt') {
    const neckY = yOf(frame, 0.86);
    if (kind === 'necklace') {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size.x * 0.11, size.x * 0.012, 10, 28), material);
      ring.rotation.x = Math.PI / 2.4;
      ring.position.set(center.x, neckY, center.z + size.z * 0.04);
      group.add(ring);
      return;
    }
    if (kind === 'glasses') {
      ([-1, 1] as const).forEach((side) => {
        const lens = new THREE.Mesh(new THREE.TorusGeometry(size.x * 0.035, size.x * 0.006, 8, 18), material);
        lens.position.set(center.x + side * size.x * 0.045, yOf(frame, 0.9), center.z + size.z * 0.22);
        group.add(lens);
      });
      return;
    }
    if (kind === 'hat') {
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(size.x * 0.1, size.x * 0.11, size.y * 0.06, 24), material);
      crown.position.set(center.x, yOf(frame, 0.98), center.z);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(size.x * 0.16, size.x * 0.16, size.y * 0.012, 24), material);
      brim.position.set(center.x, yOf(frame, 0.95), center.z);
      group.add(crown, brim);
      return;
    }
    if (kind === 'belt') {
      const belt = new THREE.Mesh(new THREE.TorusGeometry(girth(frame, 0.52), size.x * 0.012, 8, 28), material);
      belt.rotation.x = Math.PI / 2;
      belt.position.set(center.x, yOf(frame, 0.52), center.z);
      group.add(belt);
      return;
    }
    const bag = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.16, size.y * 0.14, size.z * 0.08), material);
    bag.position.set(center.x + frame.shoulderX * 0.7, yOf(frame, 0.42), center.z + size.z * 0.12);
    group.add(bag);
    return;
  }
  if (kind === 'dress') {
    addTorso(0.76, 0.5, shoulderR * 0.92, waistR);
    addTorso(0.5, 0.1, waistR, hipR * 1.25);
    addSleeves(0.72, 0.56);
    return;
  }

  const sole = new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.94, metalness: 0 });
  frame.footBoxes.forEach((box) => {
    const fit = box.getSize(new THREE.Vector3());
    const at = box.getCenter(new THREE.Vector3());
    const length = Math.max(fit.z, size.y * 0.1);
    const width = Math.max(Math.min(fit.x, length * 0.4), size.y * 0.032);
    const shoe = fittedShoe(length, width, kind, material, sole);
    shoe.rotation.y = Math.PI / 2;
    shoe.position.set(at.x, box.min.y, at.z);
    group.add(shoe);
  });
}

/** A shoe built on the measured foot: sole, toe, and collar. The shop photo supplies the leather color. */
function fittedShoe(
  length: number,
  width: number,
  kind: ClothKind,
  upper: THREE.Material,
  soleMat: THREE.Material
) {
  const boot = kind === 'boot';
  const heel = kind === 'heel';
  const collar = boot ? length * 0.72 : heel ? length * 0.24 : length * 0.46;
  const toe = length * 0.22;
  const soleH = length * (heel ? 0.035 : 0.07);
  const shape = new THREE.Shape();
  shape.moveTo(-length / 2, soleH);
  shape.lineTo(length * 0.18, soleH);
  shape.quadraticCurveTo(length / 2, soleH, length / 2 - toe * 0.05, soleH + toe * 0.85);
  shape.quadraticCurveTo(length * 0.12, soleH + collar, -length * 0.22, soleH + collar * (boot ? 1 : 0.82));
  shape.lineTo(-length / 2, soleH + collar * 0.45);
  shape.lineTo(-length / 2, soleH);
  const upperGeo = new THREE.ExtrudeGeometry(shape, {
    depth: width * 0.92,
    bevelEnabled: true,
    bevelThickness: width * 0.06,
    bevelSize: width * 0.05,
    bevelSegments: 2,
    curveSegments: 10,
  });
  upperGeo.translate(0, 0, -width * 0.46);
  const shoe = new THREE.Group();
  shoe.add(new THREE.Mesh(upperGeo, upper));
  const outsole = new THREE.Mesh(new THREE.BoxGeometry(width * 1.05, soleH, length * 1.08), soleMat);
  outsole.position.set(0, soleH / 2, length * 0.02);
  const midsole = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.96, soleH * 0.55, length),
    new THREE.MeshStandardMaterial({ color: 0xeeeae4, roughness: 0.55, metalness: 0 })
  );
  midsole.position.set(0, soleH + soleH * 0.22, length * 0.02);
  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(width * 0.46, 16, 12), soleMat);
  toeCap.scale.set(1, soleH / (width * 0.46), 0.55);
  toeCap.position.set(0, soleH / 2, length * 0.46);
  shoe.add(outsole, midsole, toeCap);
  if (heel) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, length * 0.16, length * 0.16), soleMat);
    post.position.set(0, length * 0.08, -length * 0.3);
    shoe.add(post);
    shoe.position.y = length * 0.16;
  }
  return shoe;
}

/** Studio view of a CC0 mannequin. Found clothes donate their cloth; the cut is rebuilt so it fits, and the whole figure turns. */
export function createBodyView(host: HTMLElement, build: BodyBuild): BodyView {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.domElement.className = 'fashion-tryon-canvas';
  renderer.domElement.setAttribute('aria-label', `${build === 'female' ? 'Female' : 'Male'} 3D mannequin. Drag to turn.`);
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a120c');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 40);
  scene.add(new THREE.HemisphereLight(0xfff4e8, 0x2c2118, 0.55));
  const key = new THREE.DirectionalLight(0xfff3e4, 1.35);
  key.position.set(1.4, 2.6, 2.4);
  const fill = new THREE.DirectionalLight(0xd5def8, 0.42);
  fill.position.set(-1.8, 1.2, 1.4);
  const rim = new THREE.DirectionalLight(0xffd7b0, 0.7);
  rim.position.set(-1.2, 2.2, -2.2);
  scene.add(key, fill, rim);

  const rig = new THREE.Group();
  scene.add(rig);
  const clothes = new THREE.Group();
  rig.add(clothes);

  let frame = 0;
  let stopped = false;
  let dragging = false;
  let lastX = 0;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const onDown = (event: PointerEvent) => {
    dragging = true;
    lastX = event.clientX;
    try {
      renderer.domElement.setPointerCapture(event.pointerId);
    } catch {
      /* A drag that starts outside a real pointer still turns the figure. */
    }
  };
  const onMove = (event: PointerEvent) => {
    if (!dragging) return;
    rig.rotation.y += (event.clientX - lastX) * 0.012;
    lastX = event.clientX;
  };
  const onUp = () => {
    dragging = false;
  };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointercancel', onUp);

  const tick = () => {
    if (stopped) return;
    frame = requestAnimationFrame(tick);
    renderer.render(scene, camera);
  };
  tick();

  let bodyBox = new THREE.Box3();
  let measured: Frame | null = null;
  let look = new THREE.Vector3();

  const ready = new Promise<void>((resolve, reject) => {
    new GLTFLoader().load(
      MODEL[build],
      (gltf) => {
        if (stopped) return;
        const root = gltf.scene;
        rig.add(root);
        root.updateMatrixWorld(true);
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (materialName(mesh) === 'metal') {
            mesh.visible = false;
            return;
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat) => {
            const std = mat as THREE.MeshStandardMaterial;
            if (!std.color) return;
            std.map = null;
            std.color.set(build === 'female' ? 0xc9a48a : 0xb89274);
            if ('roughness' in std) std.roughness = 0.72;
            if ('metalness' in std) std.metalness = 0.02;
            std.needsUpdate = true;
          });
        });
        const carcass = carcassOf(root);
        const framed = new THREE.Box3().setFromObject(carcass || root);
        const size = framed.getSize(new THREE.Vector3());
        const center = framed.getCenter(new THREE.Vector3());
        const fov = (camera.fov * Math.PI) / 180;
        const dist = (size.y * 0.62) / Math.tan(fov / 2);
        const yaw = 0.38;
        camera.position.set(center.x + Math.sin(yaw) * dist, center.y + size.y * 0.02, center.z + Math.cos(yaw) * dist);
        look = new THREE.Vector3(center.x, center.y + size.y * 0.02, center.z);
        camera.lookAt(look);
        camera.near = Math.max(0.01, dist / 80);
        camera.far = dist * 12;
        camera.updateProjectionMatrix();
        bodyBox = framed;
        if (carcass) measured = measureBody(carcass, framed, build === 'female');
        rig.rotation.y = -0.2;
        resolve();
      },
      undefined,
      (err) => reject(err)
    );
  });

  return {
    ready,
    dress(cuts, notes = {}) {
      clearGroup(clothes);
      if (!measured) return;
      const frame = measured;
      const put = (
        cut: Cut | null,
        title: string | null | undefined,
        slot: 'top' | 'bottom' | 'shoes' | 'dress' | 'accessory'
      ) => {
        if (!cut) return;
        const cloth = lookalikeCloth(cut, title || slot);
        if (!cloth) return;
        wear(clothes, frame, clothKind(title, slot), cloth);
      };
      if (cuts.dress && notes.dress) put(cuts.dress, notes.dress, 'dress');
      else {
        put(cuts.top, notes.top, 'top');
        put(cuts.bottom, notes.bottom, 'bottom');
      }
      put(cuts.shoes, notes.shoes, 'shoes');
      put(cuts.accessory, notes.accessory, 'accessory');
      if (cuts.face) {
        const tex = new THREE.CanvasTexture(cuts.face);
        tex.colorSpace = THREE.SRGBColorSpace;
        const face = new THREE.Mesh(
          new THREE.CircleGeometry(frame.size.x * 0.09, 28),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true })
        );
        face.position.set(frame.center.x, frame.min.y + frame.size.y * 0.9, bodyBox.max.z + 0.008);
        clothes.add(face);
      }
    },
    zoomIn() {
      const next = camera.position.clone().sub(look).multiplyScalar(0.82).add(look);
      const dist = next.distanceTo(look);
      if (dist < 0.35) return;
      camera.position.copy(next);
    },
    spin() {
      const start = rig.rotation.y;
      const began = performance.now();
      const turn = (now: number) => {
        const t = Math.min(1, (now - began) / 1400);
        rig.rotation.y = start + t * Math.PI * 2;
        if (t < 1) requestAnimationFrame(turn);
      };
      requestAnimationFrame(turn);
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      clearGroup(clothes);
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
