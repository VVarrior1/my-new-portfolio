import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// The photographs, scans and data the drive is built from. Sources and licences: public/drive/CREDITS.txt.

export type Building = { n: string; h: number; d: number; x: number; s: number; c: string; p: number[] };
export type Assets = {
  sky: THREE.Texture;
  asphalt: THREE.Texture;
  asphaltN: THREE.Texture;
  snow: THREE.Texture;
  snowN: THREE.Texture;
  fir: THREE.Texture;
  rockies: THREE.Texture;
  /** Elevation of the Bow Valley's front ranges, 0 to 1, row by row from far to near. */
  heights: { w: number; h: number; at: Uint8ClampedArray };
  city: Building[];
  hero: THREE.Group;
};

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const loadModel = async (name: string) => (await gltf.loadAsync(`/drive/${name}.glb`)).scene;

/** Files asked for and files here, across every loader: what the loading screen waits on. */
export const files = { done: 0, total: 0 };
THREE.DefaultLoadingManager.onStart = THREE.DefaultLoadingManager.onProgress = (_, done, total) => Object.assign(files, { done, total });
THREE.DefaultLoadingManager.onLoad = () => (files.done = files.total);

/** One mesh per surface instead of one per part. Plain-coloured parts share a mesh and carry their colour
 * on the corners, so a car costs a few draws, not twenty. `own` names the surfaces to leave alone. */
export function merge(model: THREE.Object3D, own: RegExp): THREE.Group {
  model.updateMatrixWorld(true);
  const sets = new Map<string, { mat: THREE.MeshStandardMaterial; parts: THREE.BufferGeometry[]; flat: boolean }>();
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const flat = !own.test(mat.name) && !mat.map && !mat.normalMap && !mat.emissiveMap && !mat.transparent && mat.emissive?.getHex() === 0;
    const key = flat ? (mat.metalness > 0.5 ? "metal" : mat.roughness < 0.35 ? "gloss" : "matte") : mat.uuid;
    const src = m.geometry;
    const g = new THREE.BufferGeometry();
    const n = src.attributes.position.count;
    for (const name of flat ? ["position", "normal"] : ["position", "normal", "uv", "uv1"]) {
      const a = src.attributes[name];
      if (!a) continue;
      // The files pack numbers small; unpack them so parts can be joined.
      const out = new Float32Array(n * a.itemSize);
      for (let i = 0; i < n; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
    }
    if (flat) {
      const c = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) mat.color.toArray(c, i * 3);
      g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    }
    g.setIndex(src.index ? Array.from(src.index.array) : Array.from({ length: n }, (_, i) => i));
    g.applyMatrix4(m.matrixWorld);
    if (!sets.has(key)) sets.set(key, { mat, parts: [], flat });
    sets.get(key)!.parts.push(g);
  });
  const out = new THREE.Group();
  for (const [key, { mat, parts, flat }] of sets) {
    const geo = parts.length > 1 ? mergeGeometries(parts) : parts[0];
    if (!geo) continue;
    const plain = { metal: [0.9, 0.35], gloss: [0.1, 0.18], matte: [0, 0.75] }[key];
    out.add(new THREE.Mesh(geo, flat ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: plain![0], roughness: plain![1], side: mat.side }) : mat));
  }
  return out;
}

async function texture(name: string, colour: boolean, repeat = true) {
  const t = await new THREE.TextureLoader().loadAsync(`/drive/${name}`);
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

async function heights() {
  const img = await new THREE.ImageLoader().loadAsync("/drive/rockies-height.png");
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.drawImage(img, 0, 0);
  const { data } = x.getImageData(0, 0, c.width, c.height);
  const at = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < at.length; i++) at[i] = data[i * 4];
  return { w: c.width, h: c.height, at };
}

/** Everything the first picture needs. Phones get the half-size scans (the -s files). */
export async function loadAssets(small: boolean): Promise<Assets> {
  const s = small ? "-s" : "";
  const [sky, asphalt, asphaltN, snow, snowN, fir, rockies, h, city, hero] = await Promise.all([
    texture("sky.webp", true), texture(`asphalt-Diffuse${s}.webp`, true), texture(`asphalt-nor_gl${s}.webp`, false), texture("snow-Diffuse.webp", true), texture(`snow-nor_gl${s}.webp`, false),
    texture(`fir${s}.webp`, true, false), texture("rockies.webp", false, false), heights(),
    fetch("/drive/city.json").then((r) => { if (!r.ok) throw new Error("city"); return r.json() as Promise<Building[]>; }),
    loadModel("hero"),
  ]);
  sky.wrapS = THREE.MirroredRepeatWrapping;
  sky.wrapT = THREE.ClampToEdgeWrapping;
  return { sky, asphalt, asphaltN, snow, snowN, fir, rockies, heights: h, city, hero };
}
