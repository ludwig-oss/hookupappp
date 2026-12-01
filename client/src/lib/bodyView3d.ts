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
  face: Cut | null;
};

export type GarmentNotes = {
  top?: string | null;
  bottom?: string | null;
  shoes?: string | null;
  dress?: string | null;
};

export type BodyView = {
  ready: Promise<void>;
  dress: (cuts: BodyCuts, notes?: GarmentNotes) => void;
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
};

function yOf(frame: Frame, fraction: number) {
  return frame.min.y + frame.size.y * fraction;
}

function wear(group: THREE.Group, frame: Frame, kind: ClothKind, cloth: LookalikeCloth) {
  const material = clothMaterial(cloth);
  const { center, size, female } = frame;
  const shoulderR = size.x * (female ? 0.28 : 0.32);
  const waistR = size.x * (female ? 0.18 : 0.24);
  const hipR = size.x * (female ? 0.3 : 0.26);
  const armX = size.x * (female ? 0.26 : 0.3);
  const handX = size.x * (female ? 0.44 : 0.48);
  const sleeveTop = size.x * 0.1;
  const sleeveWrist = size.x * 0.06;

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
    ([-1, 1] as const).forEach((side) => {
      group.add(
        tube(
          new THREE.Vector3(center.x + side * size.x * 0.14, yOf(frame, ankle), center.z),
          new THREE.Vector3(center.x + side * size.x * 0.12, yOf(frame, hip), center.z),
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
    const ankle = kind === 'shorts' ? 0.36 : 0.07;
    const rAnkle = kind === 'wide' ? hipR * 0.7 : kind === 'shorts' ? hipR * 0.62 : size.x * 0.1;
    addLegs(0.52, ankle, hipR * 0.62, rAnkle);
    return;
  }
  if (kind === 'skirt') {
    addTorso(0.52, 0.2, waistR * 1.02, hipR);
    return;
  }
  if (kind === 'dress') {
    addTorso(0.76, 0.5, shoulderR * 0.92, waistR);
    addTorso(0.5, 0.1, waistR, hipR * 1.25);
    addSleeves(0.72, 0.56);
    return;
  }

  const boot = kind === 'boot';
  const heel = kind === 'heel';
  const lift = boot ? 0.14 : heel ? 0.055 : 0.05;
  const footR = size.x * (boot ? 0.09 : 0.075);
  ([-1, 1] as const).forEach((side) => {
    const x = center.x + side * size.x * 0.12;
    const z = center.z + size.z * 0.12;
    group.add(tube(new THREE.Vector3(x, yOf(frame, 0.012), z), new THREE.Vector3(x, yOf(frame, lift), z), footR, footR * 0.92, material, false));
    group.add(
      tube(
        new THREE.Vector3(x, yOf(frame, 0.02), z),
        new THREE.Vector3(x, yOf(frame, 0.02), z + size.z * 0.28),
        footR * 0.85,
        footR * 0.55,
        material,
        false
      )
    );
    if (heel) {
      group.add(
        tube(
          new THREE.Vector3(x, yOf(frame, 0.0), z - size.z * 0.02),
          new THREE.Vector3(x, yOf(frame, 0.045), z),
          size.x * 0.012,
          size.x * 0.018,
          material,
          false
        )
      );
    }
  });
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
        camera.lookAt(center.x, center.y + size.y * 0.02, center.z);
        camera.near = Math.max(0.01, dist / 80);
        camera.far = dist * 12;
        camera.updateProjectionMatrix();
        bodyBox = framed;
        rig.rotation.y = -0.35;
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
      if (bodyBox.isEmpty()) return;
      const frame: Frame = {
        center: bodyBox.getCenter(new THREE.Vector3()),
        size: bodyBox.getSize(new THREE.Vector3()),
        min: bodyBox.min.clone(),
        female: build === 'female',
      };
      const put = (cut: Cut | null, title: string | null | undefined, slot: 'top' | 'bottom' | 'shoes' | 'dress') => {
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
