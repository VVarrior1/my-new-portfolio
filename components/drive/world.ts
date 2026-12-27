import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { GATE_AT, STOPS, curve } from "./road";
import { billboard, cafe, canvasTexture, gantry, glow, golfer, guideSign, halo, heroCar, pitch, tukTuk } from "./props";
import { files, type Assets } from "./assets";
import { cityGeometry } from "./city";
import { VEHICLES, contact, hero, vehicle, type Vehicle } from "./vehicles";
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
  assets: Assets;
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

/** The world x of a point `lat` metres to the right of the centre line, square to the road. */
const slopeAt = (d: number) => (curve(d + 1) - curve(d - 1)) / 2;
const xAt = (d: number, lat: number) => curve(d) + lat * Math.hypot(1, slopeAt(d));

// The evening, by distance: a Calgary sunset, night on the prairie, the aurora past the gate, the eclipse.
type Mood = { d: number; top: string; mid: string; hor: string; glow: string; g: number; amb: string; a: number; cloud: number; stars: number; aurora: number; eclipse: number; photo?: number; light?: number };
const MOODS: Mood[] = [
  { d: 0, top: "#4d5d78", mid: "#8792ab", hor: "#f0a468", glow: "#ff7a26", g: 1.5, amb: "#8b9cc4", a: 0.42, cloud: 1, stars: 0, aurora: 0, eclipse: 0, photo: 1, light: 0.8 },
  { d: 210, top: "#252f4c", mid: "#53587a", hor: "#d8704a", glow: "#ff5a1c", g: 1.1, amb: "#5f70a0", a: 0.24, cloud: 0.9, stars: 0, aurora: 0, eclipse: 0, photo: 1, light: 0.52 },
  { d: 520, top: "#0c1226", mid: "#1e2747", hor: "#6a3a4a", glow: "#d8432a", g: 0.4, amb: "#465892", a: 0.18, cloud: 0.7, stars: 0.45, aurora: 0, eclipse: 0, photo: 0.85, light: 0.13 },
  { d: 900, top: "#04070f", mid: "#0b1430", hor: "#1c2c54", glow: "#3050a0", g: 0.12, amb: "#40558f", a: 0.17, cloud: 0.35, stars: 1, aurora: 0, eclipse: 0, photo: 0.3, light: 0.025 },
  { d: GATE_AT - 2, top: "#03050d", mid: "#0a1230", hor: "#1a2d60", glow: "#3060ff", g: 0.15, amb: "#40558f", a: 0.18, cloud: 0.2, stars: 1, aurora: 0, eclipse: 0 },
  { d: GATE_AT + 14, top: "#020712", mid: "#06182a", hor: "#0f3a48", glow: "#1c8a70", g: 0.12, amb: "#38857f", a: 0.23, cloud: 0, stars: 1, aurora: 1, eclipse: 0 },
  { d: 1560, top: "#030514", mid: "#0a1430", hor: "#143c50", glow: "#2a7a80", g: 0.1, amb: "#38758a", a: 0.22, cloud: 0, stars: 1, aurora: 1, eclipse: 0 },
  { d: 1690, top: "#030514", mid: "#0c1330", hor: "#2a2c48", glow: "#a04a30", g: 0.15, amb: "#4a5a80", a: 0.2, cloud: 0, stars: 1, aurora: 0.7, eclipse: 0 },
  { d: 1810, top: "#05050f", mid: "#170f24", hor: "#6a2c22", glow: "#ff5a20", g: 0.35, amb: "#6b5068", a: 0.18, cloud: 0, stars: 1, aurora: 0.12, eclipse: 0.55 },
  { d: 1960, top: "#040309", mid: "#1c0e1a", hor: "#a8431c", glow: "#ff6a22", g: 0.85, amb: "#8a5548", a: 0.2, cloud: 0, stars: 0.9, aurora: 0, eclipse: 1 },
];

/** Twelve lit shop names, white on black, one per row. */
function shopSigns(font: string) {
  const names = ["COFFEE", "Prairie Books", "PHARMACY", "Noodle House", "BARBER", "Bow River Deli", "RECORDS", "Pho & Grill", "Chinook Outfitters", "BAKERY", "Ninth Ave Diner", "CAMERA REPAIR"];
  const t = canvasTexture(1024, 1152, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, 1024, 1152);
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    names.forEach((n, i) => {
      c.font = `${i % 3 === 1 ? "italic 700" : "700"} 74px ${[font, "Georgia, serif", "Arial, sans-serif"][i % 3]}`;
      c.fillText(n, 512, i * 96 + 50, 960);
    });
  });
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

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
  private flakes!: THREE.Object3D;
  /** Things that stand still, with their distance in userData.at: shown only while they are near. */
  private props: THREE.Object3D[] = [];
  private car: THREE.Group;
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
  private envs: Array<{ d: number; t: THREE.Texture }> = [];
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
  private fog = new THREE.FogExp2(0, 0.0017);
  private look = new THREE.Vector3();
  private shift = 0;
  private time = 0;
  private mood = { top: new THREE.Color(), mid: new THREE.Color(), hor: new THREE.Color(), glow: new THREE.Color(), amb: new THREE.Color() };
  /** Called when a picture finishes loading, so a still page draws again. */
  dirty = true;

  constructor(private o: Options) {
    this.car = hero(o.assets.hero);
    this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.ctx = o.overlay.getContext("2d")!;
    this.ratio = Math.min(window.devicePixelRatio || 1, o.small ? 1.5 : 1.6);

    const wake = () => (this.dirty = true);

    // Sky
    this.sky = { uTop: { value: this.mood.top }, uMid: { value: this.mood.mid }, uHor: { value: this.mood.hor }, uGlow: { value: new THREE.Color() }, uStars: { value: 0 }, uAurora: { value: 0 }, uEclipse: { value: 0 }, uCloud: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, tSky: { value: o.assets.sky }, uPhoto: { value: 1 }, uPhotoLight: { value: 1 } };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1000, 32, 24),
      new THREE.ShaderMaterial({ uniforms: this.sky, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false }),
    );
    dome.frustumCulled = false;
    // Everything solid first, nearest first, and the sky last: what is hidden is never painted.
    dome.renderOrder = 4;
    this.scene.add(dome, this.hemi, this.lamp, this.sun, this.sun.target);

    const fog = { value: new THREE.Color() };
    const ambient = { value: new THREE.Color() };
    const cam = { value: new THREE.Vector3() };

    this.scene.fog = this.fog;

    // Ground
    const res = o.small ? 512 : 1024;
    this.ground = new Reflector(new THREE.PlaneGeometry(1800, 1800), { textureWidth: res, textureHeight: res, multisample: 0, clipBias: 0.002, shader: groundShader });
    this.ground.rotation.x = -Math.PI / 2;
    const gu = (this.ground.material as THREE.ShaderMaterial).uniforms;
    gu.uFog = fog;
    gu.uAmbient = ambient;
    gu.uCam = cam;
    gu.uCar = { value: this.car.position };
    gu.tAsphalt = { value: o.assets.asphalt };
    gu.tAsphaltN = { value: o.assets.asphaltN };
    gu.tSnow = { value: o.assets.snow };
    gu.tSnowN = { value: o.assets.snowN };
    gu.uLightPos = { value: Array.from({ length: LIGHTS }, () => new THREE.Vector3(0, 0, 9999)) };
    gu.uLightCol = { value: Array.from({ length: LIGHTS }, () => new THREE.Color(0)) };
    this.ground.renderOrder = 2;
    // The mirror leaves out what nobody could make out in a wet road.
    const reflect = this.ground.onBeforeRender;
    this.ground.onBeforeRender = (...args) => {
      const hidden = this.scene.children.filter((c) => c.visible && (c === this.flakes || (c.userData.at !== undefined && c.userData.at > this.lastD + 190)));
      const bodies = this.traffic.filter((t) => t.d > this.lastD + 90 && t.g.userData.body?.visible).map((t) => t.g.userData.body as THREE.Object3D);
      for (const c of [...hidden, ...bodies]) c.visible = false;
      reflect.apply(this.ground, args);
      for (const c of [...hidden, ...bodies]) c.visible = true;
    };
    this.scene.add(this.ground);

    // The Rockies
    this.hill = { uFog: fog, uAmbient: ambient, uGlow: this.sky.uGlow, uSky: { value: this.mood.mid }, tRock: { value: o.assets.rockies } };
    this.mountains = this.buildMountains();
    this.mountains.renderOrder = 3;
    this.scene.add(this.mountains);

    // Downtown
    this.tower = { uCam: cam, uFog: fog, uMid: this.sky.uMid, uHor: this.sky.uHor, uGlow: this.sky.uGlow, uAmbient: ambient, tSky: this.sky.tSky, uPhoto: this.sky.uPhoto, uPhotoLight: this.sky.uPhotoLight, uNight: { value: 1 }, tSigns: { value: shopSigns(o.font) } };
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
    this.flakes = lines;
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

    // A used-car lot for the shopping agents
    const lot: Array<[Vehicle, number | null]> = [["taxi", null], ["crewcab", 0x8d1a1c], ["pickup", 0x9aa0a6], ["crewcab", 0xd9dcdc], ["pickup", 0x14304f], ["taxi", null], ["crewcab", 0x1c2b24]];
    lot.forEach(([kind, paint], i) => this.place(vehicle(kind, paint, wake, false), 418 + (i % 4) * 7, -12.8 - Math.floor(i / 4) * 8, 1.05));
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
    const tuk = tukTuk();
    tuk.add(contact(1.4, 2.8));
    this.place(tuk, 634, 9.4);
    this.addLight(634, 5.4, 0xffd080, 0.7, 4);
    this.detect.push({ o: banner, label: "street banner", w: 13, h: 1.7, y: 5.6 }, { o: tuk, label: "tuk-tuk", w: 1.5, h: 1.85, y: 0 });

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

    const kinds: Array<[Vehicle, number | null]> = [["crewcab", 0xc9cdd0], ["taxi", null], ["boxtruck", null], ["jeep", 0x2b3036], ["bus", null], ["pickup", 0x5c1a1c], ["crewcab", 0x14304f], ["pickup", 0x101214], ["jeep", 0x7d8488]];
    const count = o.small ? 6 : 9;
    for (let i = 0; i < count; i++) {
      const [kind, paint] = kinds[i];
      const g2 = vehicle(kind, paint, wake);
      const away = i % 3 === 2;
      this.traffic.push({ g: g2, d: 40 + i * 31, lane: away ? 5.5 : i % 2 ? -5.5 : -1.95, speed: away ? 7 + i * 0.3 : -(15 + (i % 4) * 2.3) });
      this.detect.push({ o: g2, label: VEHICLES[kind].label, w: g2.userData.size.x, h: g2.userData.size.y, y: 0 });
      this.scene.add(g2);
    }

    // What the paintwork reflects: this sky, a dark road under it and a street of lit windows.
    const pm = new THREE.PMREMGenerator(this.renderer);
    const env = new THREE.Scene();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(900, 32), new THREE.MeshBasicMaterial({ color: 0x0b0c0f }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.2;
    const street = new THREE.Group();
    const rnd = rng(9);
    for (let i = 0; i < 70; i++) {
      const s = i % 2 ? 1 : -1;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 14 + rnd() * 34, 15), new THREE.MeshBasicMaterial({ color: 0x15161a }));
      wall.position.set(s * 26, 6, -260 + Math.floor(i / 2) * 15);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.4 + rnd() * 2.2), glow(rnd() < 0.7 ? 0xffb060 : 0xbfd8ff, 0.7 + rnd() * 2.4));
      pane.rotation.y = -s * Math.PI / 2;
      pane.position.set(s * 18.8, rnd() < 0.6 ? 1.6 : 4 + rnd() * 12, wall.position.z);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55), glow(0xffc080, 16));
      lamp.position.set(s * 6, 8, wall.position.z * 1.5);
      street.add(wall, pane);
      if (i % 5 === 0) street.add(lamp);
    }
    env.add(dome.clone(), floor, street);
    this.paint = (at) => {
      this.setMood(at);
      street.visible = at < 400;
      this.envs.push({ d: at, t: pm.fromScene(env, 0, 0.5, 2000).texture });
    };
    this.paint(0);
    this.props = this.scene.children.filter((c) => c.userData.at !== undefined);
    this.resize();
  }

  private paint: (at: number) => void;

  /** Everything the first drive would otherwise stop for: late files, shaders, reflections, and one frame at every
   * stop so each picture is already on the graphics card. Runs behind the loading screen. */
  async warm(step: (share: number) => void) {
    const until = performance.now() + 9000;
    const breath = () => new Promise((r) => setTimeout(r, 0));
    while (files.done < files.total && performance.now() < until) await new Promise((r) => setTimeout(r, 50));
    await breath(); // models are joined up just after their file lands
    step(0.2);
    this.setMood(0);
    this.renderer.setRenderTarget(this.composer.renderTarget1);
    const compiled = this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
    this.renderer.setRenderTarget(null);
    // Some browsers never report the last shader as finished; the frames below finish it anyway.
    await Promise.race([compiled, new Promise((r) => setTimeout(r, 1200))]);
    step(0.5);
    for (const at of [230, 520, 1000, 1300, 1960]) {
      this.paint(at);
      await breath();
    }
    step(0.6);
    const { time } = this;
    const views = this.o.still ? STOPS.slice(0, 1) : STOPS;
    for (let i = 0; i < views.length; i++) {
      if (this.gone) return;
      this.render({ d: views[i].at + 3, steer: 0, stop: i, settle: 1, now: 0, dt: 1 / 60 });
      step(0.6 + (0.4 * (i + 1)) / views.length);
      await breath();
    }
    this.time = time;
    this.trail = [];
    this.speed = this.slide = this.shift = 0;
    this.camera.fov = this.w < this.h ? 62 : 48;
    this.fresh = true;
    this.dirty = true;
  }
  private fresh = true;
  private gone = false;

  private detect: Array<{ o: THREE.Object3D; label: string; w: number; h: number; y: number }> = [];

  private place(o: THREE.Object3D, d: number, lat: number, turn = 0, y = 0) {
    const slope = (curve(d + 1) - curve(d - 1)) / 2;
    o.position.set(xAt(d, lat), y, -d);
    o.rotation.y = turn - Math.atan(slope);
    o.userData.at = d;
    this.scene.add(o);
  }

  private addLight(d: number, lat: number, color: number, power: number, y: number) {
    this.lightAt.push({ p: new THREE.Vector3(xAt(d, lat), y, -d), c: new THREE.Color(color).multiplyScalar(power) });
  }

  private board(slug: string, src: string, w: number, ratio: number, bright: number) {
    const stop = STOPS.find((s) => s.slug === slug)!;
    const side = stop.side || 1;
    // Far enough out that its inner edge clears the shoulder.
    const lat = side * (9.6 + w / 2);
    // Next resizes it: a few dozen kilobytes in place of a few hundred.
    const url = `/_next/image?url=${encodeURIComponent(src)}&w=${this.o.small ? 828 : 1200}&q=75`;
    const b = billboard(url, w, ratio, 2.3, () => (this.dirty = true), bright * 0.62);
    this.place(b, stop.at + 27, lat, -side * 0.34);
    this.addLight(stop.at + 24, lat, 0xffe0b8, 0.75, 4);
  }

  /** The front ranges where the Bow River leaves the Rockies, from survey data, about twice their real steepness. */
  private buildMountains() {
    const { w, h, at } = this.o.assets.heights;
    const X = this.o.small ? 200 : 360;
    const Z = this.o.small ? 60 : 110;
    const geo = new THREE.PlaneGeometry(3400, 1500, X, Z);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i) * (w - 1), v = (1 - uv.getY(i)) * (h - 1);
      const a = Math.min(w - 2, Math.floor(u)), b = Math.min(h - 2, Math.floor(v));
      const k = (x: number, y: number) => at[y * w + x] / 255;
      const e = lerp(lerp(k(a, b), k(a + 1, b), u - a), lerp(k(a, b + 1), k(a + 1, b + 1), u - a), v - b);
      // Let it run down into the prairie at the near edge.
      p.setY(i, (e * 330 - 26) * smooth(0, 0.1, uv.getY(i)) - 8 * (1 - smooth(0, 0.1, uv.getY(i))));
    }
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: this.hill, vertexShader: mountainVertex, fragmentShader: mountainFragment }));
    m.frustumCulled = false;
    return m;
  }

  private buildCity() {
    const mesh = new THREE.Mesh(cityGeometry(this.o.assets.city), new THREE.ShaderMaterial({ uniforms: this.tower, vertexShader: towerVertex, fragmentShader: towerFragment }));
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    // The Calgary Tower: a pale shaft and a red crown
    const t = new THREE.Group();
    const conc = new THREE.MeshStandardMaterial({ map: this.o.assets.asphalt, color: 0xffe9cc, roughness: 0.95, emissive: 0x8a4a2a, emissiveIntensity: 0.03 });
    const red = new THREE.MeshStandardMaterial({ color: 0xb3241a, roughness: 0.5, emissive: 0xb3180c, emissiveIntensity: 0.4 });
    const turn = (pts: Array<[number, number]>, m: THREE.Material) => t.add(new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40), m));
    turn([[9, 0], [6.6, 14], [5.2, 40], [4.6, 90], [4.6, 151]], conc);
    turn([[4.6, 150], [7, 152], [11.6, 156], [12.4, 158]], red);
    turn([[12.4, 158], [12.7, 162.4]], glow(0xffc98a, 1.5));
    turn([[12.7, 162.4], [12.9, 163.4], [12.2, 164.2]], red);
    turn([[11.6, 164.2], [11.8, 167.6]], glow(0xffb870, 1.2));
    turn([[12, 167.6], [11.4, 169], [7.4, 172.6], [5.4, 176], [2.2, 177], [1, 178]], red);
    turn([[0.9, 178], [0.35, 191]], conc);
    // Mullions between the panes
    const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 4.4, 0.3), conc, 32);
    const at = new THREE.Matrix4();
    for (let i = 0; i < 32; i++) bars.setMatrixAt(i, at.makeTranslation(Math.cos((i / 32) * Math.PI * 2) * 12.7, 160.2, Math.sin((i / 32) * Math.PI * 2) * 12.7));
    const tip = halo(0xff3020, 12, 1.6);
    tip.position.y = 191;
    t.add(bars, tip);
    t.position.set(curve(470) + 64, 0, -470);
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
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.13, 8.4, 10), steel, poles.length);
    const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.09, 0.09), steel, poles.length);
    const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.1, 0.3), glow(0xffb060, 9), poles.length);
    poles.forEach(({ d, s }, i) => {
      const x = curve(d);
      pole.setMatrixAt(i, m.makeTranslation(x + s * 9, 4.2, -d));
      arm.setMatrixAt(i, m.makeTranslation(x + s * 7.75, 8.35, -d));
      head.setMatrixAt(i, m.makeTranslation(x + s * 6.4, 8.27, -d));
      const h = halo(0xffa850, 4.6, 0.75);
      h.position.set(x + s * 6.4, 8.2, -d);
      h.userData.at = d;
      this.scene.add(h);
    });
    // Reflector posts the rest of the way
    const posts: THREE.Matrix4[] = [];
    for (let d = 700; d < 2300; d += 18) for (const s of [-1, 1]) posts.push(new THREE.Matrix4().makeTranslation(xAt(d, s * 8.7), 0.55, -d));
    const post = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.1, 0.06), new THREE.MeshStandardMaterial({ color: 0xbfc4ca, roughness: 0.8 }), posts.length);
    const eye = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.14, 0.08), glow(0xffa018, 1.5), posts.length);
    posts.forEach((p, i) => {
      post.setMatrixAt(i, p);
      eye.setMatrixAt(i, m.copy(p).setPosition(p.elements[12], 0.95, p.elements[14] + 0.01));
    });
    // Spruce, thicker towards the mountains
    const r = rng(31);
    const total = this.o.small ? 700 : 1500;
    // Photographic firs: four trees rendered from scans, each on two crossed cards.
    const bark = new THREE.MeshLambertMaterial({ map: this.o.assets.fir, alphaTest: 0.42, side: THREE.DoubleSide });
    bark.color.setScalar(2.1);
    const trees = [0, 1, 2, 3].map((k) => {
      const g = new THREE.BufferGeometry();
      const v: number[] = [], uv: number[] = [], n: number[] = [];
      for (const a of [0, Math.PI / 2]) {
        const c = Math.cos(a) * 0.25, z = Math.sin(a) * 0.25;
        for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
          v.push(x * c, y, x * z);
          uv.push((k + 0.5 + x * 0.49) / 4, 0.004 + y * 0.99);
          n.push(x * c * 1.6, 0.8, x * z * 1.6);
        }
      }
      g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
      return new THREE.InstancedMesh(g, bark, Math.ceil(total / 4));
    });
    const keepClear = [[190, 320, 1], [395, 465, -1], [590, 690, 1], [800, 870, -1], [1000, 1110, 1], [1215, 1300, -1], [1420, 1490, 1], [1640, 1800, 1]];
    for (let i = 0; i < total; i++) {
      let d = 0, s = 1, lat = 0;
      for (let t = 0; t < 12; t++) {
        d = 330 + Math.pow(r(), 0.72) * 2050;
        s = r() < 0.5 ? -1 : 1;
        lat = 13 + Math.pow(r(), 1.5) * 120;
        if (!keepClear.some(([a, b, side]) => s === side && d > a && d < b && lat < 44) && !(lat > 58 && d < 930)) break;
      }
      const k = i % 4;
      const h = k < 2 ? 11 + r() * 8 : 4.5 + r() * 7;
      e.set(0, r() * 6, 0);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(curve(d) + s * lat, -0.1, -d), q, new THREE.Vector3(h * (0.9 + r() * 0.3), h, h * (0.9 + r() * 0.3)));
      trees[k].setMatrixAt(Math.floor(i / 4), m);
    }
    this.buildBanks();
    for (const mesh of [pole, arm, head, post, eye, ...trees]) {
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  /** Ploughed snow along both shoulders, once the sidewalks end. */
  private buildBanks() {
    const mat = new THREE.MeshStandardMaterial({ map: this.o.assets.snow, normalMap: this.o.assets.snowN, normalScale: new THREE.Vector2(1.6, 1.6), color: 0xaab4c4, roughness: 0.92 });
    const wob = (x: number) => Math.sin(x * 0.31) * 0.5 + Math.sin(x * 0.83 + 1) * 0.3 + Math.sin(x * 2.17 + 2) * 0.2;
    // Low where something stands behind them, so nothing is hidden.
    const low = [[395, 465, -1], [622, 646, 1], [1240, 1290, -1]];
    const shape: Array<[number, number]> = [[0, -0.03], [0.35, 0.22], [0.8, 0.5], [1.3, 0.62], [1.9, 0.44], [2.7, 0.16], [3.7, -0.03]];
    for (const s of [-1, 1]) {
      const v: number[] = [], uv: number[] = [], ix: number[] = [];
      const rows = 1100;
      for (let i = 0; i <= rows; i++) {
        const d = 246 + i * 1.9;
        const gap = low.some(([a, b, side]) => side === s && d > a && d < b) ? 0.12 : 1;
        const size = (0.72 + 0.42 * wob(d + s * 40)) * gap * smooth(246, 262, d);
        shape.forEach(([x, y], k) => {
          v.push(xAt(d, s * (8.15 + x * (0.8 + 0.2 * size) + 0.16 * wob(d * 1.7 + k * 3))), y * size + (k && k < 6 ? 0.09 * wob(d * 2.3 + k * 11) * size : 0), -d);
          uv.push(x / 3, d / 3);
          if (i < rows && k < 6) {
            const a = i * 7 + k, b = a + 7;
            ix.push(...(s > 0 ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
          }
        });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.frustumCulled = false;
      this.scene.add(m);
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
    this.sky.uPhoto.value = lerp(a.photo ?? 0, b.photo ?? 0, t);
    this.sky.uPhotoLight.value = lerp(a.light ?? 0, b.light ?? 0, t);
    this.fog.color.copy(this.hill.uFog.value as THREE.Color);
    this.sky.uStars.value = lerp(a.stars, b.stars, t);
    this.sky.uAurora.value = lerp(a.aurora, b.aurora, t);
    this.sky.uEclipse.value = lerp(a.eclipse, b.eclipse, t);
    this.hemi.color.copy(this.mood.amb);
    this.hemi.groundColor.copy(this.mood.amb).multiplyScalar(0.25);
    this.hemi.intensity = 0.5 + lerp(a.a, b.a, t) * 5;
    this.sun.color.copy(this.mood.glow);
    this.sun.intensity = lerp(a.g, b.g, t) * 0.45;
    let near = this.envs[0];
    for (const e of this.envs) if (Math.abs(e.d - d) < Math.abs(near.d - d)) near = e;
    if (near) this.scene.environment = near.t;
    this.scene.environmentIntensity = 0.9;
  }

  resize() {
    const w = this.o.canvas.clientWidth || window.innerWidth;
    const h = this.o.canvas.clientHeight || window.innerHeight;
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    if (!this.composer) {
      const rt = new THREE.WebGLRenderTarget(w * this.ratio, h * this.ratio, { type: THREE.HalfFloatType, samples: 2 });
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
    if (this.fresh) this.lastD = d;
    this.fresh = false;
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
    const heading = -Math.atan(slopeAt(d));
    this.car.position.set(xAt(d, this.laneX), 0, -d);
    // The nose only turns while the car is changing lanes; in a lane it follows the road.
    const drift = o.still ? 0 : clamp(this.slide * 0.045, -0.11, 0.11);
    this.car.rotation.set(0, heading - drift, o.still ? 0 : drift * 0.35 + Math.sin(time * 9) * 0.0012 * Math.min(1, v / 20));

    for (const p of this.props) p.visible = p.userData.at > d - 45 && p.userData.at < d + 430;

    // Traffic keeps moving around us
    for (const t of this.traffic) {
      if (!o.still) t.d += t.speed * dt;
      if (t.d < d - 34) t.d += 300;
      if (t.d > d + 268) t.d -= 300;
      const s = (curve(t.d + 1) - curve(t.d - 1)) / 2;
      t.g.position.set(xAt(t.d, t.lane), 0, -t.d);
      t.g.rotation.y = (t.speed < 0 ? Math.PI : 0) - Math.atan(s);
      // Nobody drives into the gate, or through the last view.
      if (t.g.userData.body) t.g.userData.body.visible = t.d < d + 190;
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
    this.mountains.position.set(curve(d) * 0.6 - 230, lerp(-14, 0, near), this.camera.position.z - lerp(2050, 1390, near));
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
      this.lamp.intensity = 22;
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
    const colors: Record<string, string> = { car: "#5dff8f", truck: "#ffd23d", bus: "#43d9ff", pickup: "#c9ff5d", "tuk-tuk": "#ff8df0", "street banner": "#ff9a4d" };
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
    if (this.o.still || !now) return;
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
    this.gone = true;
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      for (const x of Array.isArray(m.material) ? m.material : [m.material]) {
        (x as THREE.MeshBasicMaterial | undefined)?.map?.dispose?.();
        x?.dispose?.();
      }
    });
    this.envs.forEach((e) => e.t.dispose());
    this.ground.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
