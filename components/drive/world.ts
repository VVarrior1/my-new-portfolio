import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GATE_AT, STOPS, curve } from "./road";
import { billboard, cafe, gantry, glow, golfer, guideSign, halo, heroCar, pitch, trafficCar, type Kind } from "./props";
import {
  LIGHTS, gateFragment, groundShader, mountainFragment, mountainVertex, plainVertex, skyFragment, skyVertex, snowFragment, snowVertex, towerFragment, towerVertex,
} from "./shaders";

export type WorldInput = {
  /** Metres driven. */
  d: number;
  /** -1 to 1: where the driver is steering. */
  steer: number;
  /** Which stop the picture belongs to, and how settled on it we are (0 driving, 1 parked). */
  stop: number;
  settle: number;
  now: number;
  dt: number;
};

type Options = {
  canvas: HTMLCanvasElement;
  overlay: HTMLCanvasElement;
  font: string;
  jobs: Array<{ company: string; start: string; end: string }>;
  still: boolean;
  small: boolean;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The evening, by distance: a Calgary sunset, night on the prairie, the aurora past the gate, the eclipse.
type Mood = { d: number; top: string; mid: string; hor: string; glow: string; g: number; amb: string; a: number; cloud: number; stars: number; aurora: number; eclipse: number };
const MOODS: Mood[] = [
  { d: 0, top: "#4d5d78", mid: "#8792ab", hor: "#f0a468", glow: "#ff7a26", g: 1.5, amb: "#8b9cc4", a: 0.42, cloud: 1, stars: 0, aurora: 0, eclipse: 0 },
  { d: 210, top: "#252f4c", mid: "#53587a", hor: "#d8704a", glow: "#ff5a1c", g: 1.1, amb: "#5f70a0", a: 0.24, cloud: 0.9, stars: 0.15, aurora: 0, eclipse: 0 },
  { d: 520, top: "#0c1226", mid: "#1e2747", hor: "#6a3a4a", glow: "#d8432a", g: 0.4, amb: "#3c4c80", a: 0.13, cloud: 0.7, stars: 0.7, aurora: 0, eclipse: 0 },
  { d: 900, top: "#04070f", mid: "#0b1430", hor: "#1c2c54", glow: "#3050a0", g: 0.12, amb: "#33457c", a: 0.1, cloud: 0.35, stars: 1, aurora: 0, eclipse: 0 },
  { d: GATE_AT - 2, top: "#03050d", mid: "#0a1230", hor: "#1a2d60", glow: "#3060ff", g: 0.15, amb: "#33457c", a: 0.1, cloud: 0.2, stars: 1, aurora: 0, eclipse: 0 },
  { d: GATE_AT + 14, top: "#020712", mid: "#06182a", hor: "#0f3a48", glow: "#1c8a70", g: 0.12, amb: "#2f6a70", a: 0.13, cloud: 0, stars: 1, aurora: 1, eclipse: 0 },
  { d: 1560, top: "#030514", mid: "#0a1430", hor: "#143c50", glow: "#2a7a80", g: 0.1, amb: "#31586e", a: 0.12, cloud: 0, stars: 1, aurora: 1, eclipse: 0 },
  { d: 1690, top: "#030514", mid: "#0c1330", hor: "#2a2c48", glow: "#a04a30", g: 0.15, amb: "#3f4c6c", a: 0.12, cloud: 0, stars: 1, aurora: 0.7, eclipse: 0 },
  { d: 1810, top: "#05050f", mid: "#170f24", hor: "#6a2c22", glow: "#ff5a20", g: 0.35, amb: "#5a4660", a: 0.12, cloud: 0, stars: 1, aurora: 0.12, eclipse: 0.55 },
  { d: 1960, top: "#040309", mid: "#1c0e1a", hor: "#a8431c", glow: "#ff6a22", g: 0.85, amb: "#7a4a40", a: 0.16, cloud: 0, stars: 0.9, aurora: 0, eclipse: 1 },
];

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(50, 1, 0.3, 3200);
  private composer!: EffectComposer;
  private bloom!: UnrealBloomPass;
  private ground: Reflector;
  private sky: Record<string, THREE.IUniform>;
  private hill: Record<string, THREE.IUniform>;
  private tower: Record<string, THREE.IUniform>;
  private gateU = { uTime: { value: 0 } };
  private snow: Record<string, THREE.IUniform>;
  private mountains: THREE.Mesh;
  private car = heroCar();
  private ghosts: THREE.Group[] = [];
  private trail: Array<{ x: number; d: number }> = [];
  private hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1);
  private lamp = new THREE.PointLight(0xffd9a8, 0, 60, 1.6);
  private sun = new THREE.DirectionalLight(0xffa060, 1);
  private traffic: Array<{ g: THREE.Group; d: number; lane: number; speed: number }> = [];
  private lightAt: Array<{ p: THREE.Vector3; c: THREE.Color }> = [];
  private golf: (t: number) => void;
  private sign: THREE.Group;
  private signAt = 24;
  private tuk: THREE.Group;
  private parked: THREE.Group[] = [];
  private shards: THREE.InstancedMesh;
  private ctx: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private ratio = 1;
  private lastD = 0;
  private speed = 0;
  private laneX = 1.95;
  private lane = 1.95;
  private slide = 0;
  private slow = 0;
  private frames = 0;
  private look = new THREE.Vector3();
  private shift = 0;
  private time = 0;
  private mood = { top: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), glow: new THREE.Color(), amb: new THREE.Color() };
  /** Called when a picture finishes loading, so a still page draws again. */
  dirty = true;

  constructor(private o: Options) {
    this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.ctx = o.overlay.getContext("2d")!;
    this.ratio = Math.min(window.devicePixelRatio || 1, o.small ? 1.5 : 1.6);

    // Sky
    this.sky = { uTop: { value: this.mood.top }, uMid: { value: this.mood.mid }, uHor: { value: this.mood.hor }, uGlow: { value: new THREE.Color() }, uStars: { value: 0 }, uAurora: { value: 0 }, uEclipse: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 } };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1000, 32, 24),
      new THREE.ShaderMaterial({ uniforms: this.sky, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false }),
    );
    dome.frustumCulled = false;
    dome.renderOrder = -10;
    this.scene.add(dome, this.hemi, this.lamp, this.sun, this.sun.target);

    const fog = { value: new THREE.Color() };
    const ambient = { value: new THREE.Color() };
    const cam = { value: new THREE.Vector3() };

    // Ground
    const res = o.small ? 512 : 1024;
    this.ground = new Reflector(new THREE.PlaneGeometry(1800, 1800), { textureWidth: res, textureHeight: res, multisample: 0, clipBias: 0.002, shader: groundShader });
    this.ground.rotation.x = -Math.PI / 2;
    const gu = (this.ground.material as THREE.ShaderMaterial).uniforms;
    gu.uFog = fog;
    gu.uAmbient = ambient;
    gu.uCam = cam;
    gu.uCar = { value: this.car.position };
    gu.uLightPos = { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3(0, 0, 9999)) };
    gu.uLightCol = { value: Array.from({ length: LIGHTS }, () => new THREE.Color(0)) };
    this.scene.add(this.ground);

    // The Rockies
    this.hill = { uFog: fog, uAmbient: ambient, uGlow: this.sky.uGlow, uSky: { value: this.mood.mid }, uEclipse: this.sky.uEclipse };
    this.mountains = this.buildMountains();
    this.scene.add(this.mountains);

    // Downtown
    this.tower = { uCam: cam, uFog: fog, uMid: this.sky.uMid, uHor: this.sky.uHor, uAmbient: ambient };
    this.buildCity();
    this.buildRoadside();

    // Snow in the air
    const n = o.small ? 500 : 1300;
    const r = rng(5);
    const pos = new Float32Array(n * 6);
    const end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const p = [r() * 46, r() * 18, r() * 64];
      pos.set([...p, ...p], i * 6);
      end[i * 2 + 1] = 1;
    }
    const flakes = new THREE.BufferGeometry();
    flakes.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    flakes.setAttribute("end", new THREE.BufferAttribute(end, 1));
    this.snow = { uCam: cam, uTime: { value: 0 }, uStretch: { value: 0.05 } };
    const lines = new THREE.LineSegments(flakes, new THREE.ShaderMaterial({ uniforms: this.snow, vertexShader: snowVertex, fragmentShader: snowFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    lines.frustumCulled = false;
    this.scene.add(lines);

    // The first sign
    const font = o.font;
    this.sign = new THREE.Group();
    const board = guideSign(15, 5.2, (c, w) => {
      c.textBaseline = "alphabetic";
      c.font = `700 1.72px ${font}`;
      c.fillText("Abdelrahman", 0.72, 1.98, w - 1.4);
      c.fillText("Mohamed", 0.72, 3.72, w - 1.4);
      c.fillStyle = "#ffd100";
      c.beginPath();
      c.roundRect(0.1, 4.12, w - 0.2, 0.98, [0, 0, 0.27, 0.27]);
      c.fill();
      c.fillStyle = "#000";
      c.font = `700 0.62px ${font}`;
      c.fillText("Next exit: full-time, January 2027", 0.72, 4.86, w - 1.4);
    }, "#00663a", false, 6);
    const truss = gantry(24, 11.4);
    board.position.z = 0.7;
    this.sign.add(truss, board);
    this.scene.add(this.sign);

    // Project billboards and what stands around them
    this.board("cyd", "/work/cyd-venue-picker.jpg", 10.5, 1662 / 1110, 1.6);
    this.board("genlabs", "/work/genlabs-demos.jpg", 12, 1600 / 825, 0.62);
    this.board("motionlab", "/work/motionlab-swing.jpg", 9, 1440 / 1110, 1.5);
    this.board("dawnrank", "/work/dawnrank-screens.jpg", 10.5, 1440 / 1000, 1.7);
    this.board("eightfold", "/work/eightfold.jpg", 12, 1600 / 900, 1);

    const field = pitch();
    this.place(field.group, 268, 30);
    this.addLight(262, 20, 0xbfd8ff, 2.2, 7);
    this.addLight(285, 34, 0xbfd8ff, 2.2, 7);

    for (let i = 0; i < 7; i++) {
      const c = trafficCar("car", i * 5 + 1);
      this.place(c, 418 + (i % 4) * 6.5, -12.5 - Math.floor(i / 4) * 8, 1.05);
      this.parked.push(c);
    }
    for (let i = 0; i < 26; i++) {
      const b = halo(i % 2 ? 0xffd08a : 0xfff0d0, 0.9, 1.4);
      const k = i / 25;
      this.place(b, 414 + k * 34, -10.4, 0, 4.6 - Math.sin(k * Math.PI * 4) ** 2 * 0.9);
    }
    this.addLight(428, -14, 0xffcf96, 1.5, 4);

    // The stretch the detector looks at: a banner over the road, a tuk-tuk, a bus and a truck
    const banner = guideSign(13, 1.7, (c, w) => {
      c.font = `700 0.92px ${font}`;
      c.textAlign = "center";
      c.fillText("Road object detection", w / 2, 1.17, w - 1);
    }, "#a3202a", false, 5.6);
    this.place(banner, 650, 0);
    banner.userData.size = new THREE.Vector3(13, 1.7, 0.2);
    this.tuk = trafficCar("tuk-tuk", 0);
    this.place(this.tuk, 634, 5.4);
    this.addLight(634, 5.4, 0xffd080, 0.7, 4);
    this.detect.push({ o: banner, label: "street banner", w: 13, h: 1.7, y: 5.6 }, { o: this.tuk, label: "tuk-tuk", w: 1.5, h: 1.85, y: 0 });

    const g = golfer();
    this.golf = g.pose;
    this.place(g.group, 838, -25, 0.5);
    this.addLight(840, -24, 0x35d8ff, 1.5, 3);

    // The gate
    const gate = new THREE.Mesh(new THREE.PlaneGeometry(19, 17), new THREE.ShaderMaterial({ uniforms: this.gateU, vertexShader: plainVertex, fragmentShader: gateFragment, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.place(gate, GATE_AT, 0, 0, 7.1);
    this.addLight(GATE_AT - 5, 0, 0x3f8cff, 3.2, 5);
    this.shards = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshStandardMaterial({ color: 0x0b1330, emissive: 0x1a5cff, emissiveIntensity: 1.1, roughness: 0.4, flatShading: true }), 54);
    this.place(this.shards, GATE_AT, 0, 0, 7.1);

    this.place(cafe(), 1262, -17, 0.35);
    this.addLight(1256, -12, 0xffb765, 1.7, 3);
    this.addLight(1258, -13, 0x4d7dff, 1.3, 8);

    // Experience: one sign per job, going back in time as you drive
    o.jobs.forEach((job, i) => {
      const s = guideSign(7.2, 2.7, (c, w) => {
        c.font = `700 0.72px ${font}`;
        c.fillText(job.company, 0.42, 1.12, w - 0.84);
        c.font = `400 0.6px ${font}`;
        c.fillText(`${job.start} to ${job.end === "Now" ? "now" : job.end}`, 0.42, 2.06, w - 0.84);
      }, "#00663a", true, 1.9);
      this.place(s, 1664 + i * 21, i % 2 ? 15.5 : 12.5, -0.06);
    });

    // You, and the rest of you
    this.scene.add(this.car);
    for (const hue of [0xff4d4d, 0xffa63d, 0xffe14d, 0x5ae06a, 0x43d9ff, 0x6f7dff, 0xe06bff]) {
      const m = new THREE.MeshBasicMaterial({ color: hue, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const ghost = heroCar(m);
      ghost.userData.m = m;
      ghost.visible = false;
      this.ghosts.push(ghost);
      this.scene.add(ghost);
    }

    const kinds: Kind[] = ["car", "car", "truck", "car", "bus", "car", "car", "car", "car"];
    const count = o.small ? 6 : 9;
    for (let i = 0; i < count; i++) {
      const g2 = trafficCar(kinds[i], i * 3 + 1);
      const away = i % 3 === 2;
      if (!away) g2.rotation.y = Math.PI;
      this.traffic.push({ g: g2, d: 40 + i * 31, lane: away ? 5.5 : i % 2 ? -5.5 : -1.95, speed: away ? 7 + i * 0.3 : -(15 + (i % 4) * 2.3) });
      this.detect.push({ o: g2, label: kinds[i], w: g2.userData.size.x, h: g2.userData.size.y, y: 0 });
      this.scene.add(g2);
    }

    const pm = new THREE.PMREMGenerator(this.renderer);
    this.setMood(400);
    const env = new THREE.Scene();
    env.add(dome.clone());
    this.scene.environment = pm.fromScene(env, 0, 1, 2000).texture;
    pm.dispose();
    this.resize();
  }

  private detect: Array<{ o: THREE.Object3D; label: string; w: number; h: number; y: number }> = [];

  private place(o: THREE.Object3D, d: number, lat: number, turn = 0, y = 0) {
    const slope = (curve(d + 1) - curve(d - 1)) / 2;
    o.position.set(curve(d) + lat, y, -d);
    o.rotation.y = turn - Math.atan(slope);
    this.scene.add(o);
  }

  private addLight(d: number, lat: number, color: number, power: number, y: number) {
    this.lightAt.push({ p: new THREE.Vector3(curve(d) + lat, y, -d), c: new THREE.Color(color).multiplyScalar(power) });
  }

  private board(slug: string, src: string, w: number, ratio: number, bright: number) {
    const stop = STOPS.find((s) => s.slug === slug)!;
    const side = stop.side || 1;
    // Far enough out that its inner edge clears the shoulder.
    const lat = side * (9.6 + w / 2);
    const b = billboard(src, w, ratio, 2.3, () => (this.dirty = true), bright * 0.62);
    this.place(b, stop.at + 27, lat, -side * 0.34);
    this.addLight(stop.at + 24, lat, 0xffe0b8, 0.75, 4);
  }

  private buildMountains() {
    const X = this.o.small ? 150 : 240;
    const Z = this.o.small ? 34 : 54;
    const r = (x: number, y: number) => {
      const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x: number, y: number) => {
      const i = Math.floor(x), j = Math.floor(y);
      const f = x - i, g = y - j;
      const u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
      return lerp(lerp(r(i, j), r(i + 1, j), u), lerp(r(i, j + 1), r(i + 1, j + 1), u), v);
    };
    const ridged = (x: number, y: number) => {
      let sum = 0, amp = 0.55, prev = 1;
      for (let o = 0; o < 6; o++) {
        const n = 1 - Math.abs(noise(x, y) * 2 - 1);
        const v = n * n * amp * prev;
        sum += v;
        prev = clamp(n * 1.5);
        x = x * 2.07 + 13.1;
        y = y * 2.07 + 7.7;
        amp *= 0.52;
      }
      return sum;
    };
    const geo = new THREE.PlaneGeometry(3400, 760, X, Z);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const hs = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      const depth = clamp((380 - z) / 760);
      const rise = smooth(0, 0.42, depth) * (0.55 + 0.6 * depth);
      const pass = 0.3 + 0.7 * smooth(40, 420, Math.abs(x)); // the road goes through a gap
      const h = ridged(x * 0.0042 + 3.3, z * 0.0052 + 1.7) * rise * pass;
      hs[i] = h;
      p.setY(i, h * 330 - 6);
      p.setX(i, x + (noise(x * 0.02, z * 0.02) - 0.5) * 14);
    }
    geo.setAttribute("h", new THREE.BufferAttribute(hs, 1));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.hill, vertexShader: mountainVertex, fragmentShader: mountainFragment }));
    m.frustumCulled = false;
    return m;
  }

  private buildCity() {
    const r = rng(77);
    const list: Array<{ x: number; d: number; w: number; h: number; l: number }> = [];
    for (let d = -70; d < 185; ) {
      const l = 16 + r() * 15;
      for (const side of [-1, 1]) for (let row = 0; row < 4; row++) {
        const w = 15 + r() * 13;
        const core = Math.exp(-(((d - 70) / 85) ** 2));
        const h = (row === 0 ? 9 + r() * 24 : 22 + r() * 62) * (0.35 + core * 1.05);
        list.push({ x: side * (24 + w / 2 + row * 30 + r() * 5), d: d + r() * 6, w, h, l: l * (0.78 + r() * 0.16) });
      }
      d += l + 3;
    }
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const size = new Float32Array(list.length * 3);
    const seed = new Float32Array(list.length);
    const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: this.tower, vertexShader: towerVertex, fragmentShader: towerFragment }), list.length);
    const m = new THREE.Matrix4();
    list.forEach((b, i) => {
      m.makeTranslation(b.x, b.h / 2, -b.d - b.l / 2);
      mesh.setMatrixAt(i, m);
      size.set([b.w, b.h, b.l], i * 3);
      seed[i] = r();
    });
    geo.setAttribute("size", new THREE.InstancedBufferAttribute(size, 3));
    geo.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 1));
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    // The Calgary Tower: a pale shaft and a red crown
    const t = new THREE.Group();
    const conc = new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.9, emissive: 0x6a4a38, emissiveIntensity: 0.35 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.3, 62, 24), conc);
    shaft.position.y = 31;
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(7, 4.4, 5, 32), glow(0xd0301c, 0.55));
    pod.position.y = 64;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(7.1, 7.1, 1.3, 32, 1, true), glow(0xffc47a, 1.9));
    deck.position.y = 67;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 7, 4, 32), glow(0xe03a20, 0.75));
    crown.position.y = 69.6;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.6, 15, 8), conc);
    mast.position.y = 78;
    const tip = halo(0xff3020, 7, 1.6);
    tip.position.y = 86;
    t.add(shaft, pod, deck, crown, mast, tip);
    t.position.set(31, 0, -205);
    this.scene.add(t);
  }

  private buildRoadside() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    // Street lamps to the edge of town
    const poles: Array<{ d: number; s: number }> = [];
    for (let d = -46; d < 700; d += 46) poles.push({ d: d + 23, s: Math.abs(Math.floor(d / 46)) % 2 ? 1 : -1 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x3a3e45, metalness: 0.6, roughness: 0.5 });
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.11, 8.4, 8), steel, poles.length);
    const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.09, 0.09), steel, poles.length);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.1, 0.3), glow(0xffb060, 9), poles.length);
    poles.forEach(({ d, s }, i) => {
      const x = curve(d);
      pole.setMatrixAt(i, m.makeTranslation(x + s * 9, 4.2, -d));
      arm.setMatrixAt(i, m.makeTranslation(x + s * 7.75, 8.35, -d));
      head.setMatrixAt(i, m.makeTranslation(x + s * 6.4, 8.27, -d));
      const h = halo(0xffa850, 4.6, 0.75);
      h.position.set(x + s * 6.4, 8.2, -d);
      this.scene.add(h);
    });
    // Reflector posts the rest of the way
    const posts: THREE.Matrix4[] = [];
    for (let d = 700; d < 2300; d += 18) for (const s of [-1, 1]) posts.push(new THREE.Matrix4().makeTranslation(curve(d) + s * 8.7, 0.55, -d));
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.1, 0.06), new THREE.MeshStandardMaterial({ color: 0xbfc4ca, roughness: 0.8 }), posts.length);
    const eye = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.14, 0.08), glow(0xffa018, 1.5), posts.length);
    posts.forEach((p, i) => {
      post.setMatrixAt(i, p);
      eye.setMatrixAt(i, m.copy(p).setPosition(p.elements[12], 0.95, p.elements[14] + 0.01));
    });
    // Spruce, thicker towards the mountains
    const r = rng(31);
    const total = this.o.small ? 700 : 1500;
    const layer = [new THREE.ConeGeometry(1, 1.25, 8, 1), new THREE.ConeGeometry(0.76, 1.1, 8, 1), new THREE.ConeGeometry(0.48, 0.95, 8, 1)];
    const green = new THREE.MeshStandardMaterial({ color: 0x1b2b26, roughness: 1, flatShading: true });
    const white = new THREE.MeshStandardMaterial({ color: 0x9fb0c4, roughness: 1, flatShading: true });
    const trees = layer.map((g, i) => new THREE.InstancedMesh(g, i === 2 ? white : green, total));
    const keepClear = [[190, 320, 1], [395, 465, -1], [590, 690, 1], [800, 870, -1], [1000, 1110, 1], [1215, 1300, -1], [1420, 1490, 1], [1640, 1800, 1]];
    for (let i = 0; i < total; i++) {
      let d = 0, s = 1, lat = 0;
      for (let t = 0; t < 12; t++) {
        d = 330 + Math.pow(r(), 0.72) * 2050;
        s = r() < 0.5 ? -1 : 1;
        lat = 13 + Math.pow(r(), 1.5) * 120;
        if (!keepClear.some(([a, b, side]) => s === side && d > a && d < b && lat < 44)) break;
      }
      const h = 3.4 + r() * 7;
      e.set(0, r() * 6, 0);
      q.setFromEuler(e);
      [0.36, 0.62, 0.85].forEach((y, k) => {
        m.compose(new THREE.Vector3(curve(d) + s * lat, h * y, -d), q, new THREE.Vector3(h * 0.24, h * 0.42, h * 0.24));
        trees[k].setMatrixAt(i, m);
      });
    }
    for (const mesh of [pole, arm, head, post, eye, ...trees]) {
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  private setMood(d: number) {
    let i = 0;
    while (i < MOODS.length - 2 && d > MOODS[i + 1].d) i++;
    const a = MOODS[i], b = MOODS[i + 1];
    const t = smooth(a.d, b.d, d);
    const c = new THREE.Color();
    const mix = (out: THREE.Color, x: string, y: string) => out.set(x).lerp(c.set(y), t);
    mix(this.mood.top, a.top, b.top);
    mix(this.mood.mid, a.mid, b.mid);
    mix(this.mood.hor, a.hor, b.hor);
    mix(this.mood.glow, a.glow, b.glow);
    mix(this.mood.amb, a.amb, b.amb);
    (this.sky.uGlow.value as THREE.Color).copy(this.mood.glow).multiplyScalar(lerp(a.g, b.g, t));
    (this.hill.uAmbient.value as THREE.Color).copy(this.mood.amb).multiplyScalar(lerp(a.a, b.a, t) * 2.4);
    (this.hill.uFog.value as THREE.Color).copy(this.mood.hor).lerp(this.mood.mid, 0.45).multiplyScalar(0.8);
    this.sky.uCloud.value = lerp(a.cloud, b.cloud, t);
    this.sky.uStars.value = lerp(a.stars, b.stars, t);
    this.sky.uAurora.value = lerp(a.aurora, b.aurora, t);
    this.sky.uEclipse.value = lerp(a.eclipse, b.eclipse, t);
    this.hemi.color.copy(this.mood.amb);
    this.hemi.groundColor.copy(this.mood.amb).multiplyScalar(0.25);
    this.hemi.intensity = 0.5 + lerp(a.a, b.a, t) * 5;
    this.sun.color.copy(this.mood.glow);
    this.sun.intensity = lerp(a.g, b.g, t) * 0.45;
    this.scene.environmentIntensity = 0.3 + lerp(a.a, b.a, t) * 1.8;
  }

  resize() {
    const w = this.o.canvas.clientWidth || window.innerWidth;
    const h = this.o.canvas.clientHeight || window.innerHeight;
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    if (!this.composer) {
      const rt = new THREE.WebGLRenderTarget(w * this.ratio, h * this.ratio, { type: THREE.HalfFloatType, samples: this.o.small ? 2 : 4 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.5, 0.62, 0.95);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    }
    this.composer.setPixelRatio(this.ratio);
    this.composer.setSize(w, h);
    this.bloom.setSize((w * this.ratio) / 2, (h * this.ratio) / 2);
    const px = Math.min(2, window.devicePixelRatio || 1);
    this.o.overlay.width = Math.round(w * px);
    this.o.overlay.height = Math.round(h * px);
    this.ctx.setTransform(px, 0, 0, px, 0, 0);
    this.camera.aspect = w / h;
    // Tall screens look wider, or the road would fill them.
    this.camera.fov = w < h ? 62 : 48;
    // The name has to fit: hang its sign where it fills the width (phones) or a good half of it.
    const half = Math.tan(((this.camera.fov / 2) * Math.PI) / 180) * Math.min(1.6, this.camera.aspect);
    this.signAt = clamp(15 / (2 * half * (w < h ? 0.84 : 0.5)), 15.5, 60) - 9.4;
    this.sign.position.set(0, 0, -this.signAt);
    this.dirty = true;
  }

  /** True while the picture would change even if nobody scrolls. */
  render({ d, steer, stop, settle, now, dt }: WorldInput) {
    const o = this.o;
    if (!o.still) this.time += dt;
    const time = this.time;
    const rawSpeed = (d - this.lastD) / Math.max(dt, 1 / 240);
    this.lastD = d;
    this.speed += (rawSpeed - this.speed) * (1 - Math.exp(-5 * dt));
    if (o.still) this.speed = 0;
    const v = Math.abs(this.speed);

    this.setMood(d);
    this.sky.uTime.value = time;
    this.gateU.uTime.value = time;
    this.snow.uTime.value = time;
    this.snow.uStretch.value = 0.05 + clamp(v * 0.006, 0, 1.3);
    const toGate = Math.abs(d + 2 - GATE_AT);
    this.sky.uFlash.value = Math.exp(-toGate * 0.32) * 0.9;
    this.bloom.strength = 0.42 * (1 - 0.6 * this.sky.uEclipse.value) + Math.exp(-toGate * 0.16) * 1.5;

    // The car
    // Steering picks a lane, with a gap in the middle so it doesn't flicker between two.
    if (steer > 0.45) this.lane = 5.5;
    else if (steer < 0.2) this.lane = 1.95;
    const before = this.laneX;
    this.laneX += ((o.still ? 1.95 : this.lane) - this.laneX) * (1 - Math.exp(-2.2 * dt));
    this.slide += ((this.laneX - before) / Math.max(dt, 1 / 240) - this.slide) * (1 - Math.exp(-8 * dt));
    const cx = curve(d);
    const slope = (curve(d + 2) - curve(d - 2)) / 4;
    const heading = -Math.atan(slope);
    this.car.position.set(cx + this.laneX, 0, -d);
    // The nose only turns while the car is changing lanes; in a lane it follows the road.
    const drift = o.still ? 0 : clamp(this.slide * 0.045, -0.11, 0.11);
    this.car.rotation.set(0, heading - drift, o.still ? 0 : drift * 0.35 + Math.sin(time * 9) * 0.0012 * Math.min(1, v / 20));

    // Traffic keeps moving around us
    for (const t of this.traffic) {
      if (!o.still) t.d += t.speed * dt;
      if (t.d < d - 34) t.d += 300;
      if (t.d > d + 268) t.d -= 300;
      const s = (curve(t.d + 1) - curve(t.d - 1)) / 2;
      t.g.position.set(curve(t.d) + t.lane, 0, -t.d);
      t.g.rotation.y = (t.speed < 0 ? Math.PI : 0) - Math.atan(s);
      // Nobody drives into the gate, or through the last view.
      const inGate = Math.abs(t.d - GATE_AT) < 9;
      t.g.visible = !inGate && t.d < 1900 && !(stop === 0 && t.d < this.signAt - 2 && t.speed > 0);
    }

    // Past selves: they replay where you steered, a beat behind each other
    this.trail.unshift({ x: this.laneX, d });
    if (this.trail.length > 420) this.trail.pop();
    const ghostOn = smooth(1385, 1432, d) * (1 - smooth(1500, 1560, d));
    this.ghosts.forEach((g, i) => {
      g.visible = ghostOn > 0.01;
      if (!g.visible) return;
      const past = this.trail[Math.min(this.trail.length - 1, (i + 1) * 22)];
      const row = Math.floor(i / 2) + 1;
      const gd = d + row * 8.5 + (i % 2 ? 3 : 0) - (1 - ghostOn) * 26;
      const gx = [-3.7, 3.4, -0.4, 4.6, -4.6, 1.4, -2.2][i] + past.x * 0.8;
      const s = (curve(gd + 1) - curve(gd - 1)) / 2;
      g.position.set(curve(gd) + clamp(gx, -6.6, 6.6), 0, -gd);
      g.rotation.y = -Math.atan(s);
      (g.userData.m as THREE.MeshBasicMaterial).opacity = ghostOn * 0.3;
    });

    // A swing, then a breath
    const cycle = (time % 4.4) / 4.4;
    this.golf(o.still ? 3 / 7 : cycle < 0.72 ? cycle / 0.72 : 1);

    // Stones hanging around the gate
    if (Math.abs(d - GATE_AT) < 260) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let i = 0; i < 54; i++) {
        const a = (i / 54) * Math.PI * 2 + time * 0.05 * (i % 2 ? 1 : -0.6);
        const R = 8.6 + ((i * 37) % 11) * 0.36;
        q.setFromEuler(new THREE.Euler(time * 0.3 + i, i * 2.1, time * 0.2));
        const s = 0.35 + ((i * 53) % 13) * 0.07;
        m.compose(new THREE.Vector3(Math.cos(a) * R * 1.05, Math.sin(a) * R * 0.95 + Math.sin(time * 0.8 + i) * 0.18, (((i * 29) % 9) - 4) * 0.35), q, new THREE.Vector3(s, s * 1.5, s));
        this.shards.setMatrixAt(i, m);
      }
      this.shards.instanceMatrix.needsUpdate = true;
    }

    // Camera: behind the car, turning towards whatever is at this stop
    const tall = this.w < this.h;
    const side = STOPS[stop].side;
    const slug = STOPS[stop].slug;
    const ease = smooth(0, 1, settle);
    const back = lerp(tall ? 9.8 : 9.2, 25, slug === "contact" ? ease : 0);
    const camD = d - back;
    const lift = 2.5 + (slug === "contact" ? 0.7 * ease : 0);
    const sway = 0;
    // On a phone the sign is above the words, so the camera swings further round to centre it.
    const aim: Record<string, [number, number]> = { detection: [0.05, -0.2], dawnrank: [0.26, -0.03], experience: [0.16, -0.06] };
    const turn = side * ease * (aim[slug] ?? [0.41, 0.13])[tall ? 0 : 1];
    this.camera.position.set(curve(camD) + lerp(this.laneX * 0.72, this.laneX * 0.72 - side * 1.6, ease) + sway * 0.6, lift, -camD);
    const ahead = d + 16;
    const lx = curve(ahead) + this.laneX * 0.35 - this.camera.position.x;
    const lz = -ahead - this.camera.position.z;
    const base = Math.atan2(-lx, -lz);
    const yaw = base - turn;
    const heroLift = slug === "top" ? 1.9 : 0;
    this.look.set(this.camera.position.x - Math.sin(yaw) * 20, 2.7 + heroLift + ease * (side ? 1.3 : 0) + (slug === "contact" ? 1.8 * ease : 0), this.camera.position.z - Math.cos(yaw) * 20);
    this.camera.up.set(o.still ? 0 : clamp(this.slide * 0.005, -0.02, 0.02), 1, 0);
    this.camera.lookAt(this.look);
    // Phones: slide the picture up so the panel can sit under it. Desktops: slide it away from the panel.
    const wantShift = slug === "top" ? (tall ? 0.1 : 0.03) : tall ? 0.2 * ease : slug === "contact" ? 0.1 * ease : 0;
    this.shift += (wantShift - this.shift) * (o.still ? 1 : 1 - Math.exp(-5 * dt));
    const fov = (tall ? 62 : 48) + clamp(v * 0.075, 0, 15);
    this.camera.fov += (fov - this.camera.fov) * (o.still ? 1 : 1 - Math.exp(-4 * dt));
    this.camera.setViewOffset(this.w, this.h, 0, this.shift * this.h, this.w, this.h);
    this.camera.updateMatrixWorld();

    (this.tower.uCam.value as THREE.Vector3).copy(this.camera.position);
    this.ground.position.set(this.camera.position.x, 0, this.camera.position.z - 500);
    // The mountains start far away and are close by the end.
    const near = smooth(100, 1960, d);
    this.mountains.position.set(curve(d) * 0.6, lerp(-14, 0, near), this.camera.position.z - lerp(1750, 1010, near));
    this.mountains.scale.set(1, lerp(0.62, 1, near), 1);
    this.sun.position.set(this.camera.position.x + 30, 26, this.camera.position.z - 90);
    this.sun.target.position.copy(this.car.position);

    // Hand the ground its nearest lamps, and give the props one moving light.
    const u = (this.ground.material as THREE.ShaderMaterial).uniforms;
    const close = this.lightAt.filter((l) => -l.p.z > d - 40 && -l.p.z < d + 170).slice(0, LIGHTS);
    for (let i = 0; i < LIGHTS; i++) {
      const l = close[i];
      u.uLightPos.value[i].copy(l ? l.p : u.uLightPos.value[i].set(0, 0, 9999));
      u.uLightCol.value[i].copy(l ? l.c : u.uLightCol.value[i].setScalar(0));
    }
    const main = close[0];
    if (main) {
      this.lamp.position.copy(main.p).setY(7);
      this.lamp.color.copy(main.c);
      this.lamp.intensity = 60;
    } else this.lamp.intensity = 0;

    this.composer.render(dt);
    this.drawBoxes(slug === "detection" ? ease : 0);
    this.adapt(dt, now);
    this.dirty = false;
  }

  /** The detector's view: boxes worked out from where things are in the scene. */
  private drawBoxes(on: number) {
    const c = this.ctx;
    c.clearRect(0, 0, this.w, this.h);
    if (on < 0.05) return;
    const p = new THREE.Vector3();
    c.font = `600 13px ${this.o.font}`;
    c.lineWidth = 2;
    const colors: Record<string, string> = { car: "#5dff8f", truck: "#ffd23d", bus: "#43d9ff", "tuk-tuk": "#ff8df0", "street banner": "#ff9a4d" };
    for (const { o, label, w, h, y } of this.detect) {
      if (!o.visible) continue;
      const dist = this.camera.position.z - o.position.z;
      if (dist < 9 || dist > 125) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      const len = (o.userData.size as THREE.Vector3).z / 2;
      for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) {
        p.set((sx * w) / 2, y + sy * h, sz * len);
        o.localToWorld(p);
        p.project(this.camera);
        const px = (p.x * 0.5 + 0.5) * this.w, py = (0.5 - p.y * 0.5) * this.h;
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      if (x1 < 0 || x0 > this.w || x1 - x0 < 7) continue;
      const k = clamp(on * 1.6 - dist / 210);
      c.globalAlpha = k;
      c.strokeStyle = c.fillStyle = colors[label];
      const pad = 3;
      c.strokeRect(x0 - pad, y0 - pad, x1 - x0 + pad * 2, y1 - y0 + pad * 2);
      const text = `${label} ${Math.round(dist)} m`;
      if (x1 - x0 > 26) {
        const tw = c.measureText(text).width + 10;
        c.fillRect(x0 - pad - 1, y0 - pad - 20, tw, 20);
        c.fillStyle = "#000";
        c.fillText(text, x0 - pad + 4, y0 - pad - 5);
      }
    }
    c.globalAlpha = 1;
  }

  /** Drops the resolution a step when frames run long, so a slow phone still moves smoothly. */
  private adapt(dt: number, now: number) {
    if (this.o.still || now < 4000) return;
    this.frames++;
    if (dt > 0.0235) this.slow++;
    if (this.frames < 90) return;
    if (this.slow > 45 && this.ratio > 0.75) {
      this.ratio = Math.max(0.75, this.ratio * 0.82);
      this.resize();
    }
    this.frames = this.slow = 0;
  }

  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        (x as THREE.MeshBasicMaterial | undefined)?.map?.dispose?.();
        x?.dispose?.();
      }
    });
    this.ground.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
