import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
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

/** Everything the first picture needs. The traffic comes later. */
export async function loadAssets(): Promise<Assets> {
  const [sky, asphalt, asphaltN, snow, snowN, fir, rockies, h, city, hero] = await Promise.all([
    texture("sky.webp", true), texture("asphalt-Diffuse.webp", true), texture("asphalt-nor_gl.webp", false), texture("snow-Diffuse.webp", true), texture("snow-nor_gl.webp", false),
    texture("fir.webp", true, false), texture("rockies.webp", false, false), heights(),
    fetch("/drive/city.json").then((r) => { if (!r.ok) throw new Error("city"); return r.json() as Promise<Building[]>; }),
    loadModel("hero"),
  ]);
  sky.wrapS = THREE.MirroredRepeatWrapping;
  sky.wrapT = THREE.ClampToEdgeWrapping;
  return { sky, asphalt, asphaltN, snow, snowN, fir, rockies, heights: h, city, hero };
}
