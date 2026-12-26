import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Everything that stands by the road, built from code: no model files.

const mat = (color: number, rough = 0.6, metal = 0.1) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
/** A surface that gives off light: values above 1 bloom. */
export const glow = (color: number, power = 1, extra: THREE.MeshBasicMaterialParameters = {}) => {
  const m = new THREE.MeshBasicMaterial({ color, ...extra });
  m.color.multiplyScalar(power);
  return m;
};

const box = (w: number, h: number, l: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m);
  mesh.position.set(x, y, z);
  return mesh;
};

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let softDot: THREE.Texture | null = null;
export function halo(color: number, size: number, power = 1) {
  softDot ??= canvasTexture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.12, "rgba(255,255,255,.55)");
    g.addColorStop(0.4, "rgba(255,255,255,.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.SpriteMaterial({ map: softDot, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  m.color.multiplyScalar(power);
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

/** The side of a coupe, nose to the right, extruded across the car. */
function shell(points: Array<[number, number]>, width: number, bevel: number, m: THREE.Material) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  shape.splineThru(points.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 5, curveSegments: 40 });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(Math.PI / 2); // nose towards -z
  // Cars narrow towards the roof and at both ends.
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * (1 - Math.max(0, y - 0.86) * 0.42) * (1 - 0.13 * Math.pow(Math.abs(p.getZ(i)) / 2.3, 4)));
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, m);
}

const coupe: { body?: THREE.ExtrudeGeometry; cabin?: THREE.ExtrudeGeometry; roof?: THREE.ExtrudeGeometry } = {};

/** `ghost` paints the whole car in one material; `colour` makes it someone else's. */
export function heroCar(ghost?: THREE.Material, colour?: number): THREE.Group {
  const car = new THREE.Group();
  const paint = ghost ?? new THREE.MeshStandardMaterial({ color: colour ?? 0x1a3fd0, roughness: 0.36, metalness: 0.7 });
  const glass = ghost ?? new THREE.MeshStandardMaterial({ color: 0x0b0f16, roughness: 0.3, metalness: 0.8 });
  const dark = ghost ?? mat(0x08090b, 0.7);
  const body = shell(
    [[-2.18, 0.3], [-2.26, 0.62], [-2.2, 0.93], [-1.7, 0.99], [-0.6, 0.94], [0.7, 0.9], [1.6, 0.78], [2.15, 0.6], [2.24, 0.42], [2.1, 0.25]],
    1.9, 0.2, paint,
  );
  const cabin = shell([[-1.75, 0.9], [-1.15, 1.18], [-0.55, 1.33], [0.05, 1.33], [0.55, 1.18], [1.15, 0.86]], 1.5, 0.24, glass);
  const roof = shell([[-0.98, 1.27], [-0.5, 1.38], [0.0, 1.38], [0.32, 1.3]], 1.16, 0.1, paint);
  // The shapes are the same for every car, so build them once.
  body.geometry = coupe.body ??= body.geometry;
  cabin.geometry = coupe.cabin ??= cabin.geometry;
  roof.geometry = coupe.roof ??= roof.geometry;
  car.add(body, cabin, roof);
  car.add(box(1.6, 0.16, 0.14, dark, 0, 0.3, 2.3));
  const wheel = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 28);
  wheel.rotateZ(Math.PI / 2);
  for (const x of [-0.86, 0.86]) for (const z of [-1.38, 1.36]) {
    const w = new THREE.Mesh(wheel, dark);
    w.position.set(x, 0.35, z);
    car.add(w);
  }
  if (!ghost && colour === undefined) {
    // One light bar across the back, like a full stop drawn out into a line.
    const bar = new THREE.Mesh(new RoundedBoxGeometry(1.62, 0.055, 0.06, 3, 0.025), glow(0xff1418, 5));
    bar.position.set(0, 0.8, 2.41);
    car.add(bar);
    for (const x of [-0.72, 0.72]) {
      const h = halo(0xff2020, 1.5, 0.55);
      h.position.set(x, 0.8, 2.55);
      car.add(h);
    }
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.17),
      new THREE.MeshBasicMaterial({
        color: 0x999999,
        map: canvasTexture(256, 88, (c) => {
          c.fillStyle = "#f2f2ee";
          c.fillRect(0, 0, 256, 88);
          c.fillStyle = "#b3202a";
          c.font = "700 66px Overpass, Arial";
          c.textAlign = "center";
          c.fillText("AM 2027", 128, 68, 236);
        }),
      }),
    );
    plate.position.set(0, 0.55, 2.43);
    car.add(plate);
    for (const x of [-0.66, 0.66]) {
      const l = box(0.4, 0.07, 0.06, glow(0xfff0d8, 4), x, 0.6, -2.3);
      car.add(l);
    }
  }
  return car;
}

export type Kind = "car" | "truck" | "bus" | "tuk-tuk";
const PAINTS = [0x9aa3ad, 0x24262b, 0x5c1a1c, 0xd8d8d4, 0x24405c, 0x3a3f36];

/** Ordinary traffic: cheap shapes, because at night a car is mostly its lights. */
export function trafficCar(kind: Kind, seed: number): THREE.Group {
  const g = new THREE.Group();
  const paint = mat(kind === "tuk-tuk" ? 0x181818 : PAINTS[seed % PAINTS.length], 0.4, 0.4);
  const glass = mat(0x05070a, 0.15, 0.8);
  const dark = mat(0x090909, 0.9);
  let w = 1.8, l = 4.4, tail = 0.85, wheelR = 0.34;
  if (kind === "car") {
    g.add(heroCar(undefined, PAINTS[seed % PAINTS.length]));
    l = 4.86;
  } else if (kind === "truck") {
    w = 2.4; l = 9; tail = 0.9; wheelR = 0.48;
    g.add(box(2.45, 2.7, 6.4, mat(0xb9bdc2, 0.7), 0, 2.15, 1.3), box(2.3, 2.2, 2.1, paint, 0, 1.6, -3.2), box(2.1, 0.75, 0.1, glass, 0, 2.15, -4.27));
  } else if (kind === "bus") {
    w = 2.5; l = 10; tail = 1; wheelR = 0.48;
    g.add(box(2.5, 2.7, 10, mat(0xc9ced4, 0.5), 0, 1.85, 0), box(2.54, 0.9, 8.6, glow(0xffd9a0, 0.55), 0, 2.25, -0.2), box(2.55, 0.32, 10.02, mat(0xa3202a, 0.5), 0, 1.15, 0));
  } else {
    w = 1.3; l = 2.7; tail = 0.7; wheelR = 0.26;
    const yellow = mat(0xf2b705, 0.55);
    const body = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.75, 1.7, 3, 0.14), paint);
    body.position.set(0, 0.7, 0.45);
    const nose = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.8, 0.8, 3, 0.22), paint);
    nose.position.set(0, 0.68, -0.95);
    const roof = new THREE.Mesh(new RoundedBoxGeometry(1.36, 0.16, 2.2, 3, 0.07), yellow);
    roof.position.set(0, 1.72, 0.2);
    const band = box(1.36, 0.16, 1.72, yellow, 0, 1.0, 0.45);
    const shield = box(0.95, 0.6, 0.04, glass, 0, 1.36, -0.82);
    shield.rotation.x = -0.2;
    g.add(body, nose, roof, band, shield);
    for (const x of [-0.6, 0.6]) for (const z of [-0.72, 1.2]) g.add(box(0.05, 0.75, 0.05, dark, x, 1.35, z));
  }
  const wheel = new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 18);
  wheel.rotateZ(Math.PI / 2);
  const spots: Array<[number, number]> = kind === "car" ? [] : kind === "tuk-tuk" ? [[0, -1.05], [-0.58, 0.85], [0.58, 0.85]] : [[-w / 2 + 0.08, -l * 0.31], [w / 2 - 0.08, -l * 0.31], [-w / 2 + 0.08, l * 0.31], [w / 2 - 0.08, l * 0.31]];
  for (const [x, z] of spots) {
    const m = new THREE.Mesh(wheel, dark);
    m.position.set(x, wheelR, z);
    g.add(m);
  }
  const lampX = kind === "tuk-tuk" ? [0] : [-w * 0.36, w * 0.36];
  for (const x of lampX) {
    g.add(box(0.3, 0.13, 0.06, glow(0xfff2dc, 6), x, 0.68, -l / 2 + 0.02));
    const h = halo(0xffe9c8, 2.6, 1.1);
    h.position.set(x, 0.75, -l / 2 - 0.35);
    g.add(h);
  }
  for (const x of kind === "tuk-tuk" ? [-0.5, 0.5] : lampX) {
    g.add(box(0.3, 0.12, 0.06, glow(0xff1a14, 4), x, tail - (kind === "car" ? 0.06 : 0), l / 2 + 0.02));
    const h = halo(0xff1a14, 1.4, 0.5);
    h.position.set(x, tail, l / 2 + 0.25);
    g.add(h);
  }
  g.userData.size = new THREE.Vector3(w, kind === "car" ? 1.5 : kind === "tuk-tuk" ? 1.8 : 3.4, l);
  g.userData.kind = kind;
  return g;
}

/** A lit billboard on two posts. The picture is a real screenshot of the project. */
export function billboard(src: string, w: number, ratio: number, base: number, onLoad: () => void, bright = 0.95): THREE.Group {
  const g = new THREE.Group();
  const h = w / ratio;
  const steel = mat(0x23262c, 0.5, 0.6);
  const screen = new THREE.MeshBasicMaterial({ color: 0x111318 });
  new THREE.TextureLoader().load(src, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    screen.map = t;
    screen.color.setScalar(bright);
    screen.needsUpdate = true;
    onLoad();
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screen);
  face.position.set(0, base + h / 2, 0.16);
  g.add(box(w + 0.36, h + 0.36, 0.28, steel, 0, base + h / 2, 0), face);
  for (const x of [-w * 0.32, w * 0.32]) g.add(box(0.34, base + 0.2, 0.34, steel, x, base / 2, -0.05));
  for (const x of [-w * 0.33, 0, w * 0.33]) {
    g.add(box(0.05, 0.05, 1.1, steel, x, base + h + 0.42, 0.55), box(0.5, 0.08, 0.16, glow(0xffe2b8, 4), x, base + h + 0.36, 1.08));
  }
  return g;
}

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
/** A highway guide sign: green, white border, two posts (or none, when it hangs from a gantry). */
export function guideSign(w: number, h: number, draw: Draw, color = "#00663a", posts = true, base = 2): THREE.Group {
  const g = new THREE.Group();
  const px = Math.min(150, 2048 / w);
  const tex = canvasTexture(Math.round(w * px), Math.round(h * px), (c) => {
    c.scale(px, px);
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(0, 0, w, h, 0.35);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(0.1, 0.1, w - 0.2, h - 0.2, 0.27);
    c.fill();
    c.fillStyle = "#fff";
    draw(c, w, h);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: 0xd6d6d6 }));
  face.position.set(0, base + h / 2, 0.08);
  const steel = mat(0x565b63, 0.5, 0.7);
  g.add(box(w - 0.2, h - 0.2, 0.08, steel, 0, base + h / 2, 0), face);
  if (posts) for (const x of [-w * 0.3, w * 0.3]) g.add(box(0.16, base + h, 0.16, steel, x, (base + h) / 2, -0.12));
  return g;
}

/** The truss the first sign hangs from. */
export function gantry(span: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const steel = mat(0x4b5058, 0.45, 0.7);
  for (const x of [-span / 2, span / 2]) g.add(box(0.42, height + 0.6, 0.42, steel, x, (height + 0.6) / 2, 0));
  for (const y of [0, 1]) for (const z of [-0.45, 0.45]) g.add(box(span, 0.13, 0.13, steel, 0, height - 0.4 + y, z));
  const n = 18;
  for (let i = 0; i < n; i++) {
    const strut = box(0.08, 1.35, 0.08, steel, -span / 2 + ((i + 0.5) * span) / n, height + 0.1, 0.45);
    strut.rotation.z = i % 2 ? 0.75 : -0.75;
    g.add(strut);
  }
  return g;
}

// Eight moments of a golf swing, the ones Motionlab looks for: [arms, club], in degrees from
// hanging straight down, positive towards the backswing.
const SWING: Array<[number, number]> = [[0, 0], [48, 88], [92, 178], [148, 262], [84, 176], [-6, -4], [-62, -98], [-152, -262]];
export const SWING_NAMES = ["Address", "Toe-up", "Mid-backswing", "Top", "Mid-downswing", "Impact", "Mid-follow-through", "Finish"];

/** A neon golfer drawn as the skeleton a pose network sees. */
export function golfer(): { group: THREE.Group; pose: (t: number) => void } {
  const group = new THREE.Group();
  const bone = glow(0x3de8ff, 2.6);
  const club = glow(0xffa630, 2.8);
  const joint = glow(0xffffff, 2.6);
  const names = ["hip", "neck", "head", "ls", "rs", "le", "re", "grip", "clubEnd", "lh", "rh", "lk", "rk", "lf", "rf"] as const;
  type J = (typeof names)[number];
  const links: Array<[J, J, THREE.Material]> = [
    ["neck", "hip", bone], ["neck", "head", bone], ["ls", "rs", bone], ["ls", "le", bone], ["le", "grip", bone], ["rs", "re", bone], ["re", "grip", bone],
    ["lh", "rh", bone], ["lh", "lk", bone], ["lk", "lf", bone], ["rh", "rk", bone], ["rk", "rf", bone], ["grip", "clubEnd", club],
  ];
  const tube = new THREE.CylinderGeometry(0.075, 0.075, 1, 8);
  const bones = links.map(([a, b, m]) => {
    const mesh = new THREE.Mesh(tube, m);
    group.add(mesh);
    return { a, b, mesh };
  });
  const ball = new THREE.SphereGeometry(0.15, 14, 10);
  const balls = names.filter((n) => n !== "neck" && n !== "hip").map((n) => {
    const mesh = new THREE.Mesh(ball, n === "clubEnd" ? club : joint);
    if (n === "head") mesh.scale.setScalar(3);
    group.add(mesh);
    return { n, mesh };
  });
  const p = Object.fromEntries(names.map((n) => [n, new THREE.Vector3()])) as Record<J, THREE.Vector3>;
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const rad = Math.PI / 180;
  const pose = (t: number) => {
    const f = Math.min(6.999, Math.max(0, t * 7));
    const i = Math.floor(f);
    const k = f - i;
    const s = k * k * (3 - 2 * k);
    const arms = SWING[i][0] + (SWING[i + 1][0] - SWING[i][0]) * s;
    const clubA = SWING[i][1] + (SWING[i + 1][1] - SWING[i][1]) * s;
    const turn = arms / 150;
    p.hip.set(-0.12 * turn - (arms < 0 ? -0.3 * turn : 0), 3.1, 0);
    p.neck.set(0.14 * turn, 4.85, 0);
    p.head.set(0.05, 5.55, 0.1);
    const sh = 0.85 * Math.cos(turn * 1.15);
    p.ls.set(p.neck.x - sh, 4.72 - 0.2 * turn, 0.5 * turn);
    p.rs.set(p.neck.x + sh, 4.72 + 0.2 * turn, -0.5 * turn);
    p.grip.set(p.neck.x + 2.15 * Math.sin(arms * rad), 4.72 - 2.15 * Math.cos(arms * rad), 0.55);
    p.le.lerpVectors(p.ls, p.grip, 0.5);
    p.re.lerpVectors(p.rs, p.grip, 0.5);
    p.re.y -= 0.35 * Math.max(0, turn);
    p.le.y -= 0.35 * Math.max(0, -turn);
    p.clubEnd.set(p.grip.x + 2.7 * Math.sin(clubA * rad), Math.max(0.12, p.grip.y - 2.7 * Math.cos(clubA * rad)), 0.6);
    p.lh.set(p.hip.x - 0.42, 3.05, 0.1 * turn);
    p.rh.set(p.hip.x + 0.42, 3.05, -0.1 * turn);
    p.lk.set(-0.82, 1.6, 0.18);
    p.rk.set(0.82 - (arms < 0 ? 0.35 * -turn : 0), 1.6, 0.18);
    p.lf.set(-0.95, 0.15, 0);
    p.rf.set(0.95, 0.15 + (arms < 0 ? 0.2 * -turn : 0), 0);
    for (const { a, b, mesh } of bones) {
      dir.subVectors(p[b], p[a]);
      const len = dir.length();
      mesh.position.addVectors(p[a], p[b]).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(up, dir.multiplyScalar(1 / len));
      mesh.scale.set(1, len, 1);
    }
    for (const { n, mesh } of balls) mesh.position.copy(p[n]);
  };
  pose(0);
  return { group, pose };
}

/** A soccer pitch with goals and four floodlight towers. */
export function pitch(): { group: THREE.Group; lamps: THREE.Vector3[] } {
  const g = new THREE.Group();
  const W = 34, L = 46;
  const grass = canvasTexture(680, 920, (c) => {
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? "#2f7d3a" : "#286f33";
      c.fillRect(0, i * 92, 680, 92);
    }
    c.strokeStyle = "#f4f7f4";
    c.lineWidth = 5;
    c.strokeRect(30, 30, 620, 860);
    c.beginPath();
    c.moveTo(30, 460);
    c.lineTo(650, 460);
    c.stroke();
    c.beginPath();
    c.arc(340, 460, 92, 0, 7);
    c.stroke();
    for (const y of [30, 750]) c.strokeRect(180, y, 320, 140);
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshBasicMaterial({ map: grass, color: 0xc8c8c8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.05;
  g.add(floor);
  const white = glow(0xffffff, 0.9);
  for (const z of [-L / 2 + 1.6, L / 2 - 1.6]) g.add(box(0.13, 2.4, 0.13, white, -3.2, 1.2, z), box(0.13, 2.4, 0.13, white, 3.2, 1.2, z), box(6.5, 0.13, 0.13, white, 0, 2.4, z));
  const lamps: THREE.Vector3[] = [];
  const steel = mat(0x33373e, 0.5, 0.7);
  const cone = new THREE.ConeGeometry(9, 14, 28, 1, true);
  const beam = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying float y; varying vec3 n,v; void main(){ y=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-m.xyz; gl_Position=projectionMatrix*m; }",
    fragmentShader: "varying float y; varying vec3 n,v; void main(){ float f=pow(abs(dot(normalize(n),normalize(v)))+1e-4,1.6); gl_FragColor=vec4(vec3(.75,.88,1.)*pow(clamp(y,0.,1.),2.4)*f*.16,1.); }",
  });
  for (const x of [-W / 2 - 1, W / 2 + 1]) for (const z of [-L / 2 + 5, L / 2 - 5]) {
    g.add(box(0.3, 14, 0.3, steel, x, 7, z), box(2.8, 1.3, 0.2, steel, x, 14.2, z));
    for (let i = 0; i < 6; i++) g.add(box(0.6, 0.42, 0.24, glow(0xe8f3ff, 9), x - 0.9 + (i % 3) * 0.9, 13.9 + Math.floor(i / 3) * 0.6, z));
    const h = halo(0xcfe4ff, 9, 0.8);
    h.position.set(x, 14.2, z);
    const c = new THREE.Mesh(cone, beam);
    c.position.set(x - Math.sign(x) * 4.6, 7.4, z);
    c.rotation.z = -Math.sign(x) * 0.62;
    g.add(h, c);
    lamps.push(new THREE.Vector3(x - Math.sign(x) * 7, 7, z));
  }
  return { group: g, lamps };
}

/** The café: a small warm building with a neon cat in a cup on its roof. */
export function cafe(): THREE.Group {
  const g = new THREE.Group();
  const wall = mat(0x1a2a6e, 0.8);
  g.add(box(11, 4, 8, wall, 0, 2, 0), box(11.6, 0.35, 8.8, mat(0xe9edf5, 0.7), 0, 4.1, 0));
  const inside = canvasTexture(1024, 256, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#ffdf9e");
    grad.addColorStop(1, "#e08b3a");
    c.fillStyle = grad;
    c.fillRect(0, 0, 1024, 256);
    c.fillStyle = "#5b3216";
    c.fillRect(0, 176, 1024, 80);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = "#3a2212";
      c.fillRect(60 + i * 110, 60, 80, 6);
      for (let k = 0; k < 4; k++) {
        c.fillStyle = ["#f6f2e8", "#2c49b8", "#7aa35a", "#d8c09a"][(i + k) % 4];
        c.fillRect(64 + i * 110 + k * 19, 36, 13, 24);
      }
    }
    c.fillStyle = "#1a2a6e";
    for (let i = 1; i < 5; i++) c.fillRect(i * 204, 0, 9, 256);
  });
  const windowMat = new THREE.MeshBasicMaterial({ map: inside });
  windowMat.color.setScalar(1.25);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(9.8, 2.4), windowMat);
  front.position.set(0, 2.1, 4.03);
  g.add(front);
  // The cat, as bent tube.
  const blue = glow(0x4d7dff, 3.4);
  const white = glow(0xffffff, 2.1);
  const tube = (pts: Array<[number, number]>, m: THREE.Material, r = 0.07, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), closed, "catmullrom", 0.35);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, r, 7, closed), m);
    mesh.position.set(0, 4.5, 3.2);
    g.add(mesh);
  };
  tube([[-1.7, 1.9], [-1.55, 0.95], [-0.9, 0.35], [0.9, 0.35], [1.55, 0.95], [1.7, 1.9]], blue, 0.1);
  tube([[-1.95, 1.95], [0, 1.95], [1.95, 1.95]], blue, 0.1);
  tube([[1.6, 1.6], [2.3, 1.65], [2.35, 0.95], [1.5, 0.9]], blue, 0.1);
  tube([[-1.15, 2.05], [-1.25, 2.9], [-1.15, 3.95], [-0.55, 3.45], [0.55, 3.45], [1.15, 3.95], [1.25, 2.9], [1.15, 2.05]], white);
  tube([[-0.24, 2.75], [-0.1, 2.62], [0, 2.75], [0.1, 2.62], [0.24, 2.75]], white, 0.045);
  for (const x of [-0.5, 0.5]) tube([[x, 3.12], [x, 2.95]], white, 0.07);
  for (const s of [-1, 1]) for (const y of [2.7, 2.5]) tube([[s * 0.75, y], [s * 1.6, y + 0.1 * (y - 2.6) * 6]], white, 0.035);
  return g;
}
