import * as THREE from "three";
import { loadModel, merge } from "./assets";
import { canvasTexture, glow, halo } from "./props";

export type Vehicle = "pickup" | "crewcab" | "boxtruck" | "taxi" | "bus" | "jeep";

type Spec = { label: string; size: [number, number, number]; tail: [number, number, number]; head: [number, number, number] };
/** Measured off the models: width, height and length, then where the lamps sit (half width, height, z). */
export const VEHICLES: Record<Vehicle, Spec> = {
  pickup: { label: "pickup", size: [2, 1.95, 5], tail: [0.83, 0.86, 2.36], head: [0.68, 0.84, -2.42] },
  crewcab: { label: "pickup", size: [2.04, 1.7, 5.2], tail: [0.87, 0.82, 2.4], head: [0.7, 0.8, -2.5] },
  boxtruck: { label: "truck", size: [2.2, 2.6, 6.6], tail: [0.8, 0.5, 3.32], head: [0.72, 0.84, -3.24] },
  taxi: { label: "car", size: [2.05, 1.75, 5.1], tail: [0.88, 0.8, 2.4], head: [0.72, 0.82, -2.46] },
  bus: { label: "bus", size: [2.8, 2.9, 11.5], tail: [1.1, 0.78, 5.72], head: [0.95, 0.68, -5.76] },
  jeep: { label: "car", size: [2.2, 2.3, 4.4], tail: [0.84, 1.12, 1.92], head: [0.56, 1.18, -1.86] },
};

let blob: THREE.Texture | null = null;
/** The dark patch under a car. Without it everything floats. */
export function contact(w: number, l: number): THREE.Mesh {
  blob ??= canvasTexture(128, 128, (c) => {
    const im = c.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const e = (v: number) => Math.min(1, Math.max(0, (1 - Math.abs(v / 63.5 - 1)) * 2.6));
      const k = e(x) * e(y);
      im.data[(y * 128 + x) * 4 + 3] = 235 * k * k * (3 - 2 * k);
    }
    c.putImageData(im, 0, 0);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.42, l * 1.14), new THREE.MeshBasicMaterial({ map: blob, color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  m.renderOrder = 1;
  return m;
}

const PAINT = /^(body|Real_Car_22_paint)$/;
const models = new Map<Vehicle, Promise<THREE.Group>>();
function model(kind: Vehicle) {
  if (!models.has(kind)) models.set(kind, loadModel(kind).then((m) => merge(m, PAINT)));
  return models.get(kind)!;
}
/** Starts every download at once, while the scripts and scans are still coming in. */
export const fetchVehicles = () => (Object.keys(VEHICLES) as Vehicle[]).forEach((k) => void model(k).catch(() => {}));

/** A vehicle shows its lamps at once and its body when the model arrives. */
export function vehicle(kind: Vehicle, paint: number | null, onLoad: () => void, lights = true): THREE.Group {
  const g = new THREE.Group();
  const { size, tail, head } = VEHICLES[kind];
  g.userData.size = new THREE.Vector3(...size);
  g.add(contact(size[0], size[2]));
  if (lights) {
    for (const s of [-1, 1]) {
      const a = halo(0xfff0d8, 2.5, 1.25);
      a.position.set(s * head[0], head[1], head[2] - 0.12);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), glow(0xfff4e0, 14));
      lens.rotation.y = Math.PI;
      lens.position.set(s * head[0], head[1], head[2] - 0.06);
      const b = halo(0xff1a14, 1.25, 0.8);
      b.position.set(s * tail[0], tail[1], tail[2] + 0.12);
      g.add(a, lens, b);
    }
  }
  model(kind).then((scene) => {
    const body = scene.clone();
    body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (paint !== null && PAINT.test(mat.name)) {
        const p = mat.clone();
        p.color.set(paint);
        p.roughness = 0.28;
        p.metalness = 0.35;
        m.material = p;
      }
    });
    g.userData.body = body;
    g.add(body);
    onLoad();
  }, () => {});
  return g;
}

/** Your car: the Khronos concept car in cobalt, with a plate and its lamps lit. */
export function hero(model: THREE.Group): THREE.Group {
  const car = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x0036d6, metalness: 0.25, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.05 });
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x0a0c10, metalness: 0.4, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  model.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const name = (m.material as THREE.Material).name;
    if (name.startsWith("Paint 1")) m.material = paint;
    else if (name.startsWith("Paint 2")) m.material = trim;
    else if (name.startsWith("Brakelight")) m.material = glow(0xff1410, 9);
    else if (name.startsWith("Headlight")) m.material = glow(0xfff2dc, 6);
  });
  car.add(model, contact(2.4, 4.36));
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.21),
    new THREE.MeshStandardMaterial({
      roughness: 0.5,
      map: canvasTexture(256, 128, (c) => {
        c.fillStyle = "#eceff0";
        c.fillRect(0, 0, 256, 128);
        c.fillStyle = "#b3202a";
        c.textAlign = "center";
        c.font = "700 62px Overpass, Arial";
        c.fillText("AM 2027", 128, 88, 232);
        c.font = "700 24px Overpass, Arial";
        c.fillText("Alberta", 128, 30);
      }),
    }),
  );
  plate.position.set(0, 0.42, 2.2);
  car.add(plate);
  for (const x of [-0.62, 0.62]) {
    const h = halo(0xff1a14, 1.3, 0.55);
    h.position.set(x, 0.82, 2.05);
    car.add(h);
  }
  return car;
}
