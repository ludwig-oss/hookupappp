import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BodyBuild } from './bodyFit';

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

export type BodyView = {
  ready: Promise<void>;
  dress: (cuts: BodyCuts) => void;
  dispose: () => void;
};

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

function garmentTexture(cut: Cut, mirror = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(cut);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (mirror) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = -1;
    tex.offset.x = 1;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Curved card. Cylinder theta 0 points along +Z, the side the camera sees. */
function shell(cut: Cut, x: number, y: number, z: number, radius: number, height: number, arc = 1.15, mirror = false) {
  const geo = new THREE.CylinderGeometry(radius, radius, height, 32, 1, true, -arc / 2, arc);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      map: garmentTexture(cut, mirror),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  mesh.position.set(x, y, z);
  return mesh;
}

function clearGroup(group: THREE.Group) {
  while (group.children.length) {
    const child = group.children.pop();
    if (!child) break;
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((mat) => {
      const textured = mat as THREE.MeshBasicMaterial;
      textured.map?.dispose();
      textured.dispose();
    });
  }
}

/** Studio view of a CC0 male or female display mannequin, with the outfit wrapped on the front. */
export function createBodyView(host: HTMLElement, build: BodyBuild): BodyView {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.domElement.className = 'fashion-tryon-canvas';
  renderer.domElement.setAttribute('aria-label', `${build === 'female' ? 'Female' : 'Male'} 3D mannequin wearing this outfit`);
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

  const clothes = new THREE.Group();
  scene.add(clothes);

  let frame = 0;
  let stopped = false;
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

  const tick = () => {
    if (stopped) return;
    frame = requestAnimationFrame(tick);
    renderer.render(scene, camera);
  };
  tick();

  let bodyBox = new THREE.Box3();
  let root: THREE.Object3D | null = null;

  const ready = new Promise<void>((resolve, reject) => {
    new GLTFLoader().load(
      MODEL[build],
      (gltf) => {
        if (stopped) return;
        root = gltf.scene;
        root.rotation.y = 0;
        scene.add(root);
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
        const dist = (size.y * 0.64) / Math.tan(fov / 2);
        const yaw = 0.48;
        camera.position.set(center.x + Math.sin(yaw) * dist, center.y + size.y * 0.01, center.z + Math.cos(yaw) * dist);
        camera.lookAt(center.x, center.y + size.y * 0.02, center.z);
        camera.near = Math.max(0.01, dist / 80);
        camera.far = dist * 12;
        camera.updateProjectionMatrix();
        bodyBox = new THREE.Box3().setFromObject(carcass || root);
        resolve();
      },
      undefined,
      (err) => reject(err)
    );
  });

  return {
    ready,
    dress(cuts) {
      clearGroup(clothes);
      if (bodyBox.isEmpty()) return;
      const size = bodyBox.getSize(new THREE.Vector3());
      const center = bodyBox.getCenter(new THREE.Vector3());
      const place = (cut: Cut, y: number, radius: number, height: number, arc = 1.15, x = center.x, mirror = false) => {
        const z = bodyBox.max.z + 0.012 - radius;
        clothes.add(shell(cut, x, y, z, radius, height, arc, mirror));
      };
      if (cuts.dress) {
        place(cuts.dress, bodyBox.min.y + size.y * 0.5, size.x * 0.72, size.y * 0.62, 1.5);
      } else {
        if (cuts.top) place(cuts.top, bodyBox.min.y + size.y * 0.67, size.x * 0.78, size.y * 0.36, 1.55);
        if (cuts.bottom) place(cuts.bottom, bodyBox.min.y + size.y * 0.33, size.x * 0.62, size.y * 0.44, 1.75);
      }
      if (cuts.shoes) {
        const y = bodyBox.min.y + size.y * 0.025;
        const radius = size.x * 0.2;
        place(cuts.shoes, y, radius, size.y * 0.11, 1.9, center.x - size.x * 0.16);
        place(cuts.shoes, y, radius, size.y * 0.11, 1.9, center.x + size.x * 0.16, true);
      }
      if (cuts.face) {
        place(cuts.face, bodyBox.max.y - size.y * 0.07, size.x * 0.16, size.y * 0.1, 1.4);
      }
    },
    dispose() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearGroup(clothes);
      if (root) scene.remove(root);
      scene.environment?.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
