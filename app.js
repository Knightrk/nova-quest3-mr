import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { XRControllerModelFactory } from "three/addons/webxr/XRControllerModelFactory.js";
import { XRHandModelFactory } from "three/addons/webxr/XRHandModelFactory.js";
import { VRMLoaderPlugin } from "@pixiv/three-vrm";

// Quest 3 reports an Android-like user agent but must keep the full HD avatars.
const isQuestBrowser = /OculusBrowser|Quest/i.test(navigator.userAgent);
const isIOS = !isQuestBrowser && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const isMobileDevice = !isQuestBrowser && (isIOS || /Android|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 768);
// Desktop HD VRMs exceed Cloudflare Pages' 25 MiB per-file limit, so the portal copy
// (/quest3-mr/ on *.pages.dev) ships without them and streams them from the public
// GitHub Pages mirror instead. Everywhere else the local file is used when present.
const HD_AVATAR_REMOTE_BASE = "https://knightrk.github.io/nova-quest3-mr/assets/";
const hdAvatarUrlCache = new Map();
async function resolveAvatarUrl(file) {
  const local = "./assets/" + file;
  if (!/_hd\.vrm$/i.test(file)) return local;
  if (hdAvatarUrlCache.has(file)) return hdAvatarUrlCache.get(file);
  let url = local;
  const onCloudflarePages = /\.pages\.dev$/i.test(window.location.hostname);
  if (onCloudflarePages) url = HD_AVATAR_REMOTE_BASE + file;
  else {
    try {
      const res = await fetch(local, { method: "HEAD", cache: "no-store" });
      const type = (res.headers.get("content-type") || "").toLowerCase();
      if (!res.ok || type.includes("text/html")) url = HD_AVATAR_REMOTE_BASE + file;
    } catch {
      url = HD_AVATAR_REMOTE_BASE + file;
    }
  }
  hdAvatarUrlCache.set(file, url);
  return url;
}
const AVATAR_FILES = {
  base: isMobileDevice ? "nova_egkin_mobile.vrm" : "nova_egkin_hd.vrm",
  bikini: isMobileDevice ? "nova_egkin_bikini_mobile.vrm" : "nova_egkin_bikini_hd.vrm",
  meshy: "nova_b1_mr.glb",
};

// ---------- Configuration ----------
const ANIM_LABELS = {
  Idle: "Idle",
  Wave: "Wave Greeting",
  TalkOpen: "Talk (Hands Open)",
  TalkPassionate: "Talk Passionately",
  TalkLeftHand: "Talk (Left Hand)",
  TalkRightHand: "Talk (Right Hand)",
  Walk: "Walking",
  HotWalk: "Hot Walk",
  ThoughtfulWalk: "Thoughtful Walk",
  StandClap: "Stand & Clap",
  AllNightDance: "All Night Dance",
  BoomDance: "Boom Dance",
  HipHopDance: "Hip Hop Dance",
  RhythmicDance: "Rhythmic Dance",
};

const DESK_TOP = 0.528; // measured top surface of console_desk_mr
const PROP_DEFS = [
  // Command zone (center)
  { key: "consoleDesk", label: "Console Desk", file: "./assets/console_desk_mr.glb", pos: [0, 0, -1.12], rotY: 0, deskGroup: true, cat: "deskChair" },
  { key: "floorPad", label: "Projection Pad", file: "./assets/floor_pad_mr.glb", pos: [0, 0, -2.52], rotY: 0, deskGroup: true, cat: "command" },
  { key: "commanderChair", label: "Commander Chair", file: "./assets/commander_chair_mr.glb", pos: [0.1, 0, 0.12], rotY: Math.PI, deskGroup: true, cat: "deskChair" },
  { key: "emitterBar", label: "Desk Holo Emitter Bar", file: "./assets/emitter_bar_mr.glb", pos: [0, DESK_TOP, -1.0], rotY: 0, deskGroup: true, cat: "deskChair" },
  { key: "tablet", label: "Data Tablet", file: "./assets/tablet_mr.glb", pos: [-0.62, DESK_TOP, -0.98], rotY: 0.15, deskGroup: true, cat: "deskChair" },
  { key: "deskLamp", label: "Sci-Fi Desk Lamp", file: "./assets/desk_lamp_mr.glb", pos: [0.78, DESK_TOP, -1.22], rotY: -0.4, deskGroup: true, cat: "deskChair" },
  { key: "headphones", label: "Headphones", file: "./assets/headphones_mr.glb", pos: [-0.88, DESK_TOP, -1.2], rotY: 0.3, deskGroup: true, cat: "deskChair" },
  { key: "photoFrame", label: "Holo Photo Frame", file: "./assets/photo_frame_mr.glb", pos: [0.62, DESK_TOP, -0.8], rotY: -0.1, deskGroup: true, cat: "deskChair" },
  // Projectors
  { key: "projectorL", label: "Holo Projector (Left)", file: "./assets/holo_projector_base_mr.glb", pos: [-1.05, 0, -3.3], rotY: 0, deskGroup: false, cat: "projectors" },
  { key: "projectorR", label: "Holo Projector (Right)", file: "./assets/holo_projector_base_mr.glb", pos: [1.1, 0, -3.3], rotY: 0, deskGroup: false, cat: "projectors" },
  { key: "deskProjector", label: "Desk Projector", file: "./assets/desk_projector_mr.glb", pos: [-0.3, DESK_TOP, -1.3], rotY: 0, deskGroup: true, cat: "projectors" },
  { key: "puckDock", label: "Holo Puck Dock", file: "./assets/puck_dock_mr.glb", pos: [0.32, DESK_TOP, -1.32], rotY: 0, deskGroup: true, cat: "projectors" },
  // Left zone
  { key: "holoFrame", label: "Hollow Frame", file: "./assets/holo_frame_mr.glb", pos: [-2.75, 0, -3.75], rotY: 0.35, scale: 0.88, deskGroup: false, cat: "command" },
  { key: "loungePod", label: "Lounge Pod", file: "./assets/lounge_pod_mr.glb", pos: [-2.35, 0, -0.85], rotY: 1.05, deskGroup: false, cat: "decor" },
  { key: "sideTable", label: "Levitating Side Table", file: "./assets/side_table_mr.glb", pos: [-3.75, 0, 0.0], rotY: 0, deskGroup: false, cat: "decor" },
  { key: "holoOrb", label: "Holographic Orb", file: "./assets/holo_orb_mr.glb", pos: [-3.75, 0.263, 0.0], rotY: 0, deskGroup: false, cat: "decor" },
  { key: "planter", label: "Anti-Gravity Planter", file: "./assets/planter_mr.glb", pos: [-3.8, 0, -2.25], rotY: 0, deskGroup: false, cat: "decor" },
  { key: "fireplace", label: "Holographic Fireplace", file: "./assets/fireplace_mr.glb", pos: [-4.26, 0.0, -0.1], rotY: Math.PI / 2, deskGroup: false, cat: "decor" },
  { key: "bed", label: "Levitating Bed", file: "./assets/bed_mr.glb", pos: [-3.25, 0, 1.35], rotY: Math.PI, deskGroup: false, cat: "decor" }, // head/pillows toward the front wall
  { key: "wallArmL", label: "Wall Emitter Arm (Left)", file: "./assets/wall_emitter_arm_mr.glb", pos: [-4.02, 1.75, -3.3], rotY: Math.PI / 2, deskGroup: false, cat: "command" },
  // Right zone
  { key: "pedestal", label: "Core Pedestal", file: "./assets/companion_pedestal_mr.glb", pos: [2.55, 0, -2.55], rotY: -0.45, deskGroup: false, cat: "command" },
  { key: "onyxCore", label: "Onyx Core", file: "./assets/onyx_core_mr.glb", pos: [2.55, 1.32, -2.55], rotY: 0, deskGroup: false, floating: true, cat: "command" },
  { key: "serverPillar", label: "Server Core Pillar", file: "./assets/server_pillar_mr.glb", pos: [3.7, 0, -3.85], rotY: -Math.PI / 2, deskGroup: false, cat: "command" },
  { key: "aquarium", label: "Holographic Aquarium", file: "./assets/aquarium_mr.glb", pos: [3.95, 0, -1.25], rotY: -Math.PI / 2, deskGroup: false, cat: "decor" },
  { key: "cryoCapsule", label: "Cryo Relaxation Capsule", file: "./assets/cryo_capsule_mr.glb", pos: [1.75, 0, 1.55], rotY: 0, deskGroup: false, cat: "decor" },
  { key: "aiCorePod", label: "AI Core Pod", file: "./assets/ai_core_pod_mr.glb", pos: [3.8, 0, -0.32], rotY: 0, deskGroup: false, cat: "command" },
  { key: "holoSculpture", label: "Holo Sculpture", file: "./assets/holo_sculpture_mr.glb", pos: [3.8, 0.55, -0.32], rotY: 0, deskGroup: false, cat: "decor" },
  { key: "wardrobe", label: "Sci-Fi Wardrobe", file: "./assets/wardrobe_mr.glb", pos: [3.9, 0, 1.3], rotY: -Math.PI / 2, deskGroup: false, cat: "decor" },
  { key: "wallArmR", label: "Wall Emitter Arm (Right)", file: "./assets/wall_emitter_arm_mr.glb", pos: [4.02, 1.75, -2.6], rotY: -Math.PI / 2, deskGroup: false, cat: "command" },
  // Ceiling
  { key: "ceilingLamp", label: "Star Map Ceiling Lamp", file: "./assets/ceiling_lamp_mr.glb", pos: [0, 3.02, -1.0], rotY: 0, deskGroup: false, cat: "decor" },
];

const PROP_CATEGORIES = [
  { key: "deskChair", label: "Desk & Chair" },
  { key: "projectors", label: "Projectors" },
  { key: "command", label: "Command Props" },
  { key: "decor", label: "Room Decor" },
];

// ---------- State ----------
const state = {
  xrSupported: false,
  inXR: false,
  avatarId: "black_outfit", // "black_outfit" | "white_denim" | "bra_bikini" | "meshy_b1"
  hologramMode: false,
  droneOrbit: false,
  sceneMode: "full", // "full" | "desk" | "props"
  scalePreset: "full", // "full" | "close" | "mini"
  floorOffset: 0,
  currentAnim: "Idle",
  animNames: [],
  fps: 60,
  loadedAssets: [],
  propVisible: Object.fromEntries(PROP_DEFS.map((p) => [p.key, true])),
  catVisible: { deskChair: true, projectors: true, command: true, decor: true },
};

// ---------- Renderer & Scene ----------
const container = document.getElementById("canvas-container");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobileDevice ? (isIOS ? 1.25 : 1.5) : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = !isIOS;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType("local-floor");
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const studioBg = new THREE.Color(0x050b16);
scene.background = studioBg;
scene.fog = new THREE.FogExp2(0x050b16, 0.065);

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.65;

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 260);
camera.position.set(0.0, 1.56, 1.55);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.08, -1.65);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.62;
controls.minDistance = 0.6;
controls.maxDistance = 16; // allow orbiting inside the attached lounge while the target is nearby
controls.update();

// ---------- Lights ----------
const hemiLight = new THREE.HemisphereLight(0xbbe6ff, 0x101a2e, 0.75);
scene.add(hemiLight);

const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.85);
keyLight.position.set(2.4, 4.2, 2.6);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(isMobileDevice ? 512 : 1024, isMobileDevice ? 512 : 1024);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 14;
keyLight.shadow.camera.left = -4.5;
keyLight.shadow.camera.right = 4.5;
keyLight.shadow.camera.top = 4.5;
keyLight.shadow.camera.bottom = -4.5;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x22e6ff, 1.15);
rimLight.position.set(-2.5, 2.6, -3.5);
scene.add(rimLight);

const deskGlow = new THREE.PointLight(0x22e6ff, 1.1, 4.5, 1.6);
deskGlow.position.set(0, 1.25, -1.15);
scene.add(deskGlow);

// ---------- Desktop Studio Backdrop (Hidden in Quest 3 Passthrough) ----------
const studioGroup = new THREE.Group();
scene.add(studioGroup);

const floorGeo = new THREE.CircleGeometry(10, 64);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x07101f,
  roughness: 0.42,
  metalness: 0.35,
});
const studioFloor = new THREE.Mesh(floorGeo, floorMat);
studioFloor.rotation.x = -Math.PI / 2;
studioFloor.receiveShadow = true;
studioGroup.add(studioFloor);

const gridHelper = new THREE.GridHelper(12, 24, 0x178ca8, 0x0d2740);
gridHelper.position.y = 0.002;
gridHelper.material.transparent = true;
gridHelper.material.opacity = 0.42;
studioGroup.add(gridHelper);

// Subtle glowing floor ring under Nova's projection pad
const ringGeo = new THREE.RingGeometry(0.68, 0.72, 64);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0x22e6ff,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.45,
});
const padRing = new THREE.Mesh(ringGeo, ringMat);
padRing.rotation.x = -Math.PI / 2;
padRing.position.set(0, 0.004, -2.52);

// ---------- Room Root (Moves/Scales cleanly in MR) ----------
const roomRoot = new THREE.Group();
scene.add(roomRoot);
roomRoot.add(padRing);

// Pedestal core emitter ring
const coreEmitterRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.24, 0.008, 12, 48),
  new THREE.MeshBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.7 })
);
coreEmitterRing.rotation.x = Math.PI / 2;
coreEmitterRing.position.set(2.55, 0.94, -2.55);
roomRoot.add(coreEmitterRing);

// ---------- Enclosed Futuristic Personal Room Shell (virtualRoomGroup) ----------
// Interior: 7.4 m wide (X) x 6.8 m deep (Z) x 3.2 m tall. Centered at z = -1.55.
const ROOM = { halfW: 4.4, zBack: -5.6, zFront: 2.4, h: 3.3, t: 0.12 };
const virtualRoomGroup = new THREE.Group();
virtualRoomGroup.name = "virtualRoomGroup";
roomRoot.add(virtualRoomGroup);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return [c, c.getContext("2d")];
}

function makeFloorTextures() {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);
  const rnd = mulberry32(7);
  ctx.fillStyle = "#2a2d33"; ctx.fillRect(0, 0, S, S);
  rctx.fillStyle = "rgb(150,150,150)"; rctx.fillRect(0, 0, S, S);
  bctx.fillStyle = "#8080ff"; bctx.fillRect(0, 0, S, S);
  const tile = S / 4; // 4x4 tiles per texture repeat
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const x = tx * tile, y = ty * tile;
      const warm = rnd();
      const base = 40 + Math.floor(rnd() * 14);
      ctx.fillStyle = `rgb(${base + Math.floor(warm * 8)}, ${base + 2}, ${base + 6 - Math.floor(warm * 4)})`;
      ctx.fillRect(x, y, tile, tile);
      // subtle wood-hybrid grain streaks
      for (let i = 0; i < 26; i++) {
        const gy = y + rnd() * tile;
        ctx.strokeStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 230 : 0},${rnd() > 0.5 ? 200 : 0},${0.025 + rnd() * 0.03})`;
        ctx.lineWidth = 0.6 + rnd() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.bezierCurveTo(x + tile * 0.33, gy + (rnd() - 0.5) * 6, x + tile * 0.66, gy + (rnd() - 0.5) * 6, x + tile, gy + (rnd() - 0.5) * 3);
        ctx.stroke();
      }
      // slate speckle
      for (let i = 0; i < 420; i++) {
        const v = rnd();
        ctx.fillStyle = v > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.07)";
        ctx.fillRect(x + rnd() * tile, y + rnd() * tile, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      const rough = 140 + Math.floor(rnd() * 40);
      rctx.fillStyle = `rgb(${rough},${rough},${rough})`;
      rctx.fillRect(x, y, tile, tile);
      for (let i = 0; i < 300; i++) {
        const v = rough + Math.floor((rnd() - 0.5) * 50);
        rctx.fillStyle = `rgb(${v},${v},${v})`;
        rctx.fillRect(x + rnd() * tile, y + rnd() * tile, 2 + rnd() * 5, 2 + rnd() * 5);
      }
    }
  }
  // tile seams
  for (let i = 0; i <= 4; i++) {
    const p = i * tile;
    ctx.fillStyle = "rgba(6,7,9,0.85)";
    ctx.fillRect(p - 2, 0, 4, S); ctx.fillRect(0, p - 2, S, 4);
    rctx.fillStyle = "rgb(210,210,210)";
    rctx.fillRect(p - 2, 0, 4, S); rctx.fillRect(0, p - 2, S, 4);
    bctx.fillStyle = "#8080c8";
    bctx.fillRect(p - 3, 0, 3, S); bctx.fillRect(0, p - 3, S, 3);
    bctx.fillStyle = "#8080ff";
    bctx.fillRect(p + 1, 0, 3, S); bctx.fillRect(0, p + 1, S, 3);
  }
  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3.1, 2.85);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(c, true), rough: mk(rc, false), normal: mk(bc, false) };
}

function makeWallTextures() {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const rnd = mulberry32(21);
  ctx.fillStyle = "#34383f"; ctx.fillRect(0, 0, S, S);
  rctx.fillStyle = "rgb(120,120,120)"; rctx.fillRect(0, 0, S, S);
  // brushed horizontal micro streaks
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * S, x = rnd() * S, len = 20 + rnd() * 160;
    const light = rnd() > 0.5;
    ctx.strokeStyle = light ? `rgba(255,255,255,${0.015 + rnd() * 0.03})` : `rgba(0,0,0,${0.03 + rnd() * 0.05})`;
    ctx.lineWidth = 0.5 + rnd();
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (rnd() - 0.5) * 0.8); ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    const v = 110 + Math.floor(rnd() * 40);
    rctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    rctx.fillRect(rnd() * S, rnd() * S, 8 + rnd() * 40, 1);
  }
  // large architectural panel joints
  const panel = S / 2;
  for (let i = 0; i <= 2; i++) {
    ctx.fillStyle = "rgba(8,9,11,0.8)";
    ctx.fillRect(i * panel - 2, 0, 4, S);
    ctx.fillRect(0, i * panel - 2, S, 4);
    rctx.fillStyle = "rgb(190,190,190)";
    rctx.fillRect(i * panel - 2, 0, 4, S);
    rctx.fillRect(0, i * panel - 2, S, 4);
  }
  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { map: mk(c, true), rough: mk(rc, false) };
}

const floorTex = makeFloorTextures();
const wallTex = makeWallTextures();

const roomFloorMat = new THREE.MeshStandardMaterial({
  map: floorTex.map, roughnessMap: floorTex.rough, normalMap: floorTex.normal,
  normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.62, metalness: 0.12, envMapIntensity: 0.55,
});
const wallMat = new THREE.MeshStandardMaterial({
  map: wallTex.map, roughnessMap: wallTex.rough, color: 0xb9bec8,
  roughness: 0.58, metalness: 0.42, envMapIntensity: 0.6, side: THREE.DoubleSide,
});
const slatMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.5, metalness: 0.5 });
const trimMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.38, metalness: 0.7 });
const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.72, metalness: 0.15, side: THREE.DoubleSide });
const beamMat = new THREE.MeshStandardMaterial({ color: 0x1a1d23, roughness: 0.5, metalness: 0.45 });
const cyanLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x22e6ff).multiplyScalar(1.6) });
const amberLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb46b).multiplyScalar(1.5) });
const warmWhiteLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2bf).multiplyScalar(1.45) });
const ceilPanelMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1de).multiplyScalar(1.35) });

function addBox(parent, w, h, d, mat, x, y, z, { cast = false, receive = true } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

{
  const { halfW, zBack, zFront, h, t } = ROOM;
  const depth = zFront - zBack; // 6.8
  const zMid = (zFront + zBack) / 2; // -1.55
  const width = halfW * 2; // 7.4

  // Floor (top surface exactly at y = 0)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), roomFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, zMid);
  floor.receiveShadow = true;
  virtualRoomGroup.add(floor);

  // Ceiling
  addBox(virtualRoomGroup, width + t * 2, t, depth + t * 2, ceilingMat, 0, h + t / 2, zMid);

  // Side walls + front wall (behind camera)
  addBox(virtualRoomGroup, t, h, depth + t * 2, wallMat, -halfW - t / 2, h / 2, zMid);
  addBox(virtualRoomGroup, t, h, depth + t * 2, wallMat, halfW + t / 2, h / 2, zMid);
  addBox(virtualRoomGroup, width + t * 2, h, t, wallMat, 0, h / 2, zFront + t / 2);

  // Back wall with panoramic window opening (x -2.9..2.9, y 0.32..2.95)
  const win = { x0: -2.9, x1: 2.9, y0: 0.32, y1: 2.95 };
  addBox(virtualRoomGroup, halfW + win.x0 + t, h, t, wallMat, (-halfW - t + win.x0) / 2, h / 2, zBack - t / 2);
  addBox(virtualRoomGroup, halfW - win.x1 + t, h, t, wallMat, (halfW + t + win.x1) / 2, h / 2, zBack - t / 2);
  addBox(virtualRoomGroup, win.x1 - win.x0, win.y0, t, wallMat, 0, win.y0 / 2, zBack - t / 2);
  addBox(virtualRoomGroup, win.x1 - win.x0, h - win.y1, t, wallMat, 0, (h + win.y1) / 2, zBack - t / 2);

  // Window frame + mullions + sill
  const fw = 0.07;
  addBox(virtualRoomGroup, win.x1 - win.x0 + fw * 2, fw, 0.1, trimMat, 0, win.y1 + fw / 2, zBack + 0.02);
  addBox(virtualRoomGroup, win.x1 - win.x0 + fw * 2, fw, 0.1, trimMat, 0, win.y0 - fw / 2, zBack + 0.02);
  addBox(virtualRoomGroup, fw, win.y1 - win.y0 + fw * 2, 0.1, trimMat, win.x0 - fw / 2, (win.y0 + win.y1) / 2, zBack + 0.02);
  addBox(virtualRoomGroup, fw, win.y1 - win.y0 + fw * 2, 0.1, trimMat, win.x1 + fw / 2, (win.y0 + win.y1) / 2, zBack + 0.02);
  for (const mx of [-1.45, 0, 1.45]) {
    addBox(virtualRoomGroup, 0.045, win.y1 - win.y0, 0.07, trimMat, mx, (win.y0 + win.y1) / 2, zBack + 0.015);
  }
  addBox(virtualRoomGroup, win.x1 - win.x0 + 0.3, 0.05, 0.26, trimMat, 0, win.y0 - 0.06, zBack + 0.12);
  // warm amber LED under the window sill
  addBox(virtualRoomGroup, win.x1 - win.x0 + 0.2, 0.018, 0.02, amberLedMat, 0, win.y0 - 0.1, zBack + 0.2, { receive: false });

  // Glass pane
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(win.x1 - win.x0, win.y1 - win.y0),
    new THREE.MeshPhysicalMaterial({
      color: 0xbfe8ff, transparent: true, opacity: 0.07, roughness: 0.04, metalness: 0,
      envMapIntensity: 0.35, side: THREE.DoubleSide, depthWrite: false,
    })
  );
  glass.position.set(0, (win.y0 + win.y1) / 2, zBack - 0.01);
  virtualRoomGroup.add(glass);

  // Live animated 3D futuristic city outside the glass (built by buildOutsideCity below)

  // Vertical ribbed acoustic slat strips on walls
  const slatStrip = (axis, fixed, start, end, y0, y1) => {
    const len = end - start;
    const count = Math.max(2, Math.floor(len / 0.11));
    for (let i = 0; i < count; i++) {
      const p = start + (i + 0.5) * (len / count);
      if (axis === "z") addBox(virtualRoomGroup, 0.035, y1 - y0, 0.05, slatMat, fixed, (y0 + y1) / 2, p);
      else addBox(virtualRoomGroup, 0.05, y1 - y0, 0.035, slatMat, p, (y0 + y1) / 2, fixed);
    }
  };
  // side walls: two slat zones each
  slatStrip("z", -halfW + 0.02, zBack + 0.35, zBack + 1.9, 0.18, h - 0.22);
  slatStrip("z", -halfW + 0.02, zFront - 2.2, zFront - 0.35, 0.18, h - 0.22);
  slatStrip("z", halfW - 0.02, zBack + 0.35, zBack + 1.9, 0.18, h - 0.22);
  slatStrip("z", halfW - 0.02, zFront - 2.2, zFront - 0.35, 0.18, h - 0.22);
  // front wall slats
  slatStrip("x", zFront - 0.02, -3.2, -1.2, 0.18, h - 0.22);
  slatStrip("x", zFront - 0.02, 1.2, 3.2, 0.18, h - 0.22);
  // back wall side piers slats
  slatStrip("x", zBack + 0.02, -halfW + 0.12, win.x0 - 0.14, 0.18, h - 0.22);
  slatStrip("x", zBack + 0.02, win.x1 + 0.14, halfW - 0.12, 0.18, h - 0.22);

  // Recessed glowing baseboard LED strips where walls meet floor
  const bb = 0.035, bby = 0.045;
  addBox(virtualRoomGroup, 0.02, bb, depth - 0.1, cyanLedMat, -halfW + 0.012, bby, zMid, { receive: false });
  addBox(virtualRoomGroup, 0.02, bb, depth - 0.1, cyanLedMat, halfW - 0.012, bby, zMid, { receive: false });
  addBox(virtualRoomGroup, width - 0.1, bb, 0.02, warmWhiteLedMat, 0, bby, zFront - 0.012, { receive: false });
  addBox(virtualRoomGroup, win.x0 + halfW - 0.05, bb, 0.02, warmWhiteLedMat, (-halfW + win.x0) / 2, bby, zBack + 0.012, { receive: false });
  addBox(virtualRoomGroup, halfW - win.x1 - 0.05, bb, 0.02, warmWhiteLedMat, (halfW + win.x1) / 2, bby, zBack + 0.012, { receive: false });
  // baseboard trim above LEDs
  addBox(virtualRoomGroup, 0.025, 0.07, depth, trimMat, -halfW + 0.012, 0.1, zMid);
  addBox(virtualRoomGroup, 0.025, 0.07, depth, trimMat, halfW - 0.012, 0.1, zMid);
  addBox(virtualRoomGroup, width, 0.07, 0.025, trimMat, 0, 0.1, zFront - 0.012);

  // Architectural LED light coves along wall reveals (mid-height warm amber + upper cyan)
  const coveY1 = 1.55, coveY2 = 2.78;
  for (const sx of [-1, 1]) {
    const x = sx * (halfW - 0.015);
    addBox(virtualRoomGroup, 0.03, 0.1, depth - 0.2, trimMat, x, coveY1, zMid);
    addBox(virtualRoomGroup, 0.018, 0.025, depth - 0.3, amberLedMat, sx * (halfW - 0.04), coveY1 - 0.035, zMid, { receive: false });
    addBox(virtualRoomGroup, 0.03, 0.08, depth - 0.2, trimMat, x, coveY2, zMid);
    addBox(virtualRoomGroup, 0.018, 0.022, depth - 0.3, cyanLedMat, sx * (halfW - 0.04), coveY2 - 0.03, zMid, { receive: false });
  }
  addBox(virtualRoomGroup, width - 0.2, 0.1, 0.03, trimMat, 0, coveY1, zFront - 0.015);
  addBox(virtualRoomGroup, width - 0.3, 0.025, 0.018, amberLedMat, 0, coveY1 - 0.035, zFront - 0.04, { receive: false });

  // Coffered ceiling: beams grid + recessed soft light panels + perimeter cove
  const beamDrop = 0.14;
  const nx = 4, nz = 4;
  for (let i = 0; i <= nx; i++) {
    const x = -halfW + (width * i) / nx;
    addBox(virtualRoomGroup, 0.16, beamDrop, depth, beamMat, THREE.MathUtils.clamp(x, -halfW + 0.08, halfW - 0.08), h - beamDrop / 2, zMid);
  }
  for (let j = 0; j <= nz; j++) {
    const z = zBack + (depth * j) / nz;
    addBox(virtualRoomGroup, width, beamDrop, 0.16, beamMat, 0, h - beamDrop / 2, THREE.MathUtils.clamp(z, zBack + 0.08, zFront - 0.08));
  }
  const cw = width / nx, cd = depth / nz;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nz; j++) {
      const x = -halfW + (i + 0.5) * cw;
      const z = zBack + (j + 0.5) * cd;
      // recessed panel frame
      addBox(virtualRoomGroup, cw * 0.62, 0.02, cd * 0.5, trimMat, x, h - 0.012, z, { receive: false });
      addBox(virtualRoomGroup, cw * 0.54, 0.012, cd * 0.42, ceilPanelMat, x, h - 0.026, z, { receive: false });
    }
  }
  // perimeter ceiling cove (warm amber on sides, cyan near window)
  const cy = h - beamDrop - 0.05;
  addBox(virtualRoomGroup, 0.03, 0.03, depth - 0.3, amberLedMat, -halfW + 0.2, cy, zMid, { receive: false });
  addBox(virtualRoomGroup, 0.03, 0.03, depth - 0.3, amberLedMat, halfW - 0.2, cy, zMid, { receive: false });
  addBox(virtualRoomGroup, width - 0.3, 0.03, 0.03, warmWhiteLedMat, 0, cy, zFront - 0.2, { receive: false });
  addBox(virtualRoomGroup, width - 0.3, 0.03, 0.03, cyanLedMat, 0, cy, zBack + 0.2, { receive: false });

  // Interior lighting (kept inside the shell; the outside key light is blocked by the ceiling)
  const roomLights = new THREE.Group();
  roomLights.name = "roomLights";
  virtualRoomGroup.add(roomLights);
  const ceilLightA = new THREE.PointLight(0xffe6cc, 4.6, 9, 1.5);
  ceilLightA.position.set(-1.4, h - 0.35, -0.6);
  const ceilLightB = new THREE.PointLight(0xffe6cc, 4.2, 9, 1.5);
  ceilLightB.position.set(1.4, h - 0.35, -2.6);
  const ceilLightC = new THREE.PointLight(0xfff0dc, 3.6, 9, 1.5);
  ceilLightC.position.set(0, h - 0.35, 0.9);
  const winLight = new THREE.PointLight(0x9fc4ff, 2.5, 7, 1.6);
  winLight.position.set(0, 1.9, zBack + 0.6);
  const amberL = new THREE.PointLight(0xffb46b, 1.6, 5, 1.6);
  amberL.position.set(-halfW + 0.4, 1.5, zMid);
  const amberR = new THREE.PointLight(0xffb46b, 1.6, 5, 1.6);
  amberR.position.set(halfW - 0.4, 1.5, zMid);
  // Balanced 3/4 warm-neutral studio key light on Nova (sculpted face, zero blown-out white)
  const novaSpot = new THREE.SpotLight(0xfff1e4, 4.8, 7.5, 0.58, 0.68, 1.4);
  novaSpot.position.set(-0.7, h - 0.22, -1.6);
  novaSpot.target.position.set(0, 1.38, -2.5);
  novaSpot.castShadow = true;
  novaSpot.shadow.mapSize.set(isMobileDevice ? 512 : 1024, isMobileDevice ? 512 : 1024);
  novaSpot.shadow.bias = -0.0006;
  roomLights.add(ceilLightA, ceilLightB, ceilLightC, winLight, amberL, amberR, novaSpot, novaSpot.target);
}


// ---------- Live 3D Futuristic City outside the panoramic window ----------
// Procedural only (canvas textures + instanced boxes): no GLB, no extra downloads.
// Lives inside virtualRoomGroup, so Room: OFF and Quest 3 passthrough hide it with the walls.
const outsideCity = new THREE.Group();
outsideCity.name = "outsideCity";
const cityAnim = { time: { value: 0 }, billboards: [], beacons: null, traffic: [] };

function makeGlowTexture(inner, outer) {
  const S = 128;
  const [c, ctx] = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCitySkyTexture() {
  const W = 8, H = 512;
  const [c, ctx] = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, "#030612");
  g.addColorStop(0.42, "#0b1838");
  g.addColorStop(0.50, "#1b2a4a");
  g.addColorStop(0.535, "#2c3a66");
  g.addColorStop(0.575, "#1d2a52");
  g.addColorStop(0.70, "#0c1430");
  g.addColorStop(1.0, "#050814");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeHorizonGlowTexture() {
  const W = 512, H = 128;
  const [c, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  const blobs = [
    [0.18, "rgba(34,180,255,0.55)"], [0.42, "rgba(168,85,247,0.42)"],
    [0.62, "rgba(255,150,80,0.34)"], [0.84, "rgba(56,189,248,0.5)"],
  ];
  for (const [cx, col] of blobs) {
    const g = ctx.createRadialGradient(cx * W, H * 0.62, 2, cx * W, H * 0.62, W * 0.2);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, "rgba(0,0,0,1)");
  v.addColorStop(0.25, "rgba(0,0,0,0)");
  v.addColorStop(0.85, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,1)");
  ctx.globalCompositeOperation = "destination-out";
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCityFloorTexture() {
  const S = 1024;
  const [c, ctx] = makeCanvas(S, S);
  const rnd = mulberry32(404);
  ctx.fillStyle = "#04060e";
  ctx.fillRect(0, 0, S, S);
  // urban haze
  for (let i = 0; i < 40; i++) {
    const x = rnd() * S, y = rnd() * S, r = 60 + rnd() * 160;
    const col = rnd() > 0.55 ? "34,200,255" : rnd() > 0.5 ? "255,160,80" : "150,90,255";
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${col},${0.10 + rnd() * 0.12})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // street grid light lines
  const step = 64;
  for (let i = 0; i <= S; i += step) {
    const warm = rnd() > 0.5;
    ctx.strokeStyle = warm ? "rgba(255,176,96,0.55)" : "rgba(60,210,255,0.5)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.stroke();
    ctx.strokeStyle = rnd() > 0.5 ? "rgba(255,176,96,0.45)" : "rgba(60,210,255,0.45)";
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke();
  }
  // block lights
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? "rgba(255,214,150,0.7)" : "rgba(140,230,255,0.6)";
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.anisotropy = 4;
  return t;
}

function makeBillboardTexture(kind) {
  const W = 256, H = 512;
  const [c, ctx] = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  const palettes = {
    cyan: ["#22e6ff", "#0a6cff"],
    magenta: ["#e879f9", "#a855f7"],
    amber: ["#ffc46b", "#ff7a3c"],
    blue: ["#7dd3fc", "#38bdf8"],
  };
  const [a, b] = palettes[kind] || palettes.cyan;
  ctx.fillStyle = "rgba(4,10,28,0.55)";
  ctx.fillRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = a;
  ctx.lineWidth = 6;
  ctx.shadowColor = a;
  ctx.shadowBlur = 18;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.shadowBlur = 0;
  // scan lines
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 16; y < H - 16; y += 8) ctx.fillRect(16, y, W - 32, 2);
  const rnd = mulberry32(kind.length * 77 + kind.charCodeAt(0));
  if (kind === "cyan" || kind === "blue") {
    // holographic ring emblem
    ctx.strokeStyle = a;
    ctx.lineWidth = 8;
    ctx.shadowColor = a; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(W / 2, 170, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(W / 2, 170, 42, 0.4, Math.PI * 1.6); ctx.stroke();
    ctx.fillStyle = b;
    ctx.beginPath(); ctx.arc(W / 2, 170, 16, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
  } else if (kind === "magenta") {
    // stylised skyline glyph
    ctx.fillStyle = a;
    ctx.shadowColor = a; ctx.shadowBlur = 14;
    for (let i = 0; i < 7; i++) {
      const bh = 40 + rnd() * 120;
      ctx.fillRect(36 + i * 27, 250 - bh, 18, bh);
    }
    ctx.shadowBlur = 0;
  } else {
    ctx.strokeStyle = a;
    ctx.lineWidth = 7;
    ctx.shadowColor = a; ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(W / 2, 90); ctx.lineTo(W / 2 + 62, 180); ctx.lineTo(W / 2, 270); ctx.lineTo(W / 2 - 62, 180);
    ctx.closePath(); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // abstract glyph bars (no readable brand text)
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? b : a;
    ctx.globalAlpha = 0.9;
    const w = 60 + rnd() * 130;
    ctx.fillRect((W - w) / 2, 320 + i * 30, w, 12);
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeCityBuildingMaterial() {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vCityLocal;
        varying vec3 vCityNormal;
        varying vec3 vCityScale;
        varying float vCityId;
        attribute vec3 aCityScale;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vCityLocal = position;
        vCityNormal = normal;
        vCityScale = aCityScale;
        vCityId = 0.0;
        #ifdef USE_INSTANCING
          vCityId = float(gl_InstanceID);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vCityLocal;
        varying vec3 vCityNormal;
        varying vec3 vCityScale;
        varying float vCityId;
        float cityHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }`)
      .replace("#include <opaque_fragment>", `
        {
          vec3 an = abs(vCityNormal);
          vec3 facade = vec3(0.018, 0.026, 0.052);
          vec3 col = facade;
          if (an.y > 0.5) {
            col = vec3(0.035, 0.045, 0.075);
          } else {
            float u = (an.x > an.z) ? vCityLocal.z * vCityScale.z : vCityLocal.x * vCityScale.x;
            float v = vCityLocal.y * vCityScale.y;
            float faceId = (an.x > an.z) ? (vCityNormal.x > 0.0 ? 1.0 : 2.0) : (vCityNormal.z > 0.0 ? 3.0 : 4.0);
            vec2 cell = vec2(0.46, 0.62);
            vec2 grid = vec2(u, v) / cell;
            vec2 id = floor(grid);
            vec2 f = fract(grid);
            float inWin = step(0.22, f.x) * step(f.x, 0.78) * step(0.26, f.y) * step(f.y, 0.72);
            float seed = vCityId * 17.13 + faceId * 3.71;
            float h1 = cityHash(id + seed);
            float h2 = cityHash(id * 1.37 + seed + 9.2);
            // darker lower floors sink into street haze, brighter upper floors
            float litChance = 0.30 + 0.22 * smoothstep(-14.0, 6.0, v);
            float lit = step(1.0 - litChance, h1) * inWin;
            vec3 warm = vec3(1.0, 0.78, 0.46);
            vec3 gold = vec3(1.0, 0.62, 0.28);
            vec3 cool = vec3(0.45, 0.88, 1.0);
            vec3 white = vec3(0.92, 0.95, 1.0);
            vec3 wc = h2 < 0.42 ? warm : (h2 < 0.62 ? gold : (h2 < 0.86 ? cool : white));
            float bright = 0.75 + 0.55 * cityHash(id + seed + 4.4);
            // subtle vertical glass reflection bands on the facade
            float band = 0.5 + 0.5 * sin(u * 1.7 + seed);
            col = facade * (0.8 + 0.5 * band) + vec3(0.0, 0.01, 0.025) * band;
            col = mix(col, wc * bright, lit);
            // occasional fully lit floor band
            float floorLit = step(0.965, cityHash(vec2(id.y, seed)));
            col = mix(col, wc * 0.55, floorLit * inWin * (1.0 - lit));
          }
          float dist = 1.0 / max(gl_FragCoord.w, 0.0001);
          float haze = smoothstep(26.0, 70.0, dist) * 0.55;
          col = mix(col, vec3(0.07, 0.10, 0.20), haze);
          outgoingLight = col;
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "cityBuildingWindows";
  return mat;
}

function buildOutsideCity() {
  const rnd = mulberry32(2026);
  const zBack = ROOM.zBack;

  // Sky dome: twilight zenith to urban horizon glow
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(120, 40, 24),
    new THREE.MeshBasicMaterial({ map: makeCitySkyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
  );
  sky.position.set(0, 0, zBack - 4);
  sky.renderOrder = -10;
  outsideCity.add(sky);

  // Horizon glow band behind the distant towers
  const horizon = new THREE.Mesh(
    new THREE.CylinderGeometry(112, 112, 26, 48, 1, true, Math.PI - 1.3, 2.6),
    new THREE.MeshBasicMaterial({
      map: makeHorizonGlowTexture(), side: THREE.BackSide, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    })
  );
  horizon.position.set(0, -1.5, zBack - 4);
  horizon.renderOrder = -9;
  outsideCity.add(horizon);

  // Twinkling starfield high in the sky
  {
    const N = 900;
    const pos = new Float32Array(N * 3);
    const phase = new Float32Array(N);
    const size = new Float32Array(N);
    let n = 0;
    while (n < N) {
      const az = (rnd() - 0.5) * 2.4; // around -Z
      const el = 0.06 + rnd() * 0.9;
      if (rnd() < el * 0.35) continue; // fewer stars near horizon haze
      const r = 104;
      const x = Math.sin(az) * Math.cos(el) * r;
      const y = Math.sin(el) * r;
      const z = -Math.cos(az) * Math.cos(el) * r;
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z + zBack - 4;
      phase[n] = rnd() * 6.283;
      size[n] = 1.8 + rnd() * 2.8;
      n++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: cityAnim.time },
      transparent: true, depthWrite: false, fog: false,
      vertexShader: `attribute float aPhase; attribute float aSize; uniform float uTime; varying float vTw;
        void main() {
          vTw = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * (0.8 + fract(aPhase) * 1.8) + aPhase));
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize;
        }`,
      fragmentShader: `varying float vTw;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.05, length(d)) * vTw;
          gl_FragColor = vec4(vec3(0.9, 0.94, 1.0) * min(1.0, a * 1.35), a);
        }`,
    });
    const stars = new THREE.Points(g, m);
    stars.frustumCulled = false;
    stars.renderOrder = -8;
    outsideCity.add(stars);
  }

  // City floor far below: glowing street grid + mist
  const CITY_FLOOR = -13.5;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(170, 90),
    new THREE.MeshBasicMaterial({ map: makeCityFloorTexture(), fog: false })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, CITY_FLOOR, zBack - 46);
  outsideCity.add(ground);

  const mistTex = makeGlowTexture("rgba(120,200,255,0.55)", "rgba(90,80,200,0.22)");
  for (const [mx, my, mz, sx, sz, op, col] of [
    [0, CITY_FLOOR + 1.2, -30, 70, 34, 0.55, 0x6fd8ff],
    [-18, CITY_FLOOR + 2.4, -40, 50, 30, 0.35, 0xb08cff],
    [20, CITY_FLOOR + 2.0, -36, 50, 30, 0.35, 0xffb070],
  ]) {
    const mist = new THREE.Mesh(
      new THREE.PlaneGeometry(sx, sz),
      new THREE.MeshBasicMaterial({ map: mistTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    mist.rotation.x = -Math.PI / 2;
    mist.position.set(mx, my, mz);
    outsideCity.add(mist);
  }

  // ---- Buildings ----
  const boxes = []; // {x,y,z,w,h,d}
  const neon = []; // {x,y,z,w,h,d,color}
  const beacons = []; // {x,y,z,color,phase}
  const tops = []; // roof records for beacons/billboards
  const NEON = [0x22e6ff, 0x38bdf8, 0xa855f7, 0xffaa44];

  const addTower = (x, z, w, d, top, base, opts = {}) => {
    const hgt = top - base;
    boxes.push({ x, y: base + hgt / 2, z, w, h: hgt, d });
    let roofTop = top;
    let roofW = w, roofD = d;
    if (opts.stepped) {
      const sh = 0.6 + rnd() * 1.1;
      roofW = w * 0.68; roofD = d * 0.68;
      boxes.push({ x, y: top + sh / 2, z, w: roofW, h: sh, d: roofD });
      roofTop = top + sh;
      if (opts.stepped > 1) {
        const sh2 = 0.5 + rnd() * 0.8;
        roofW *= 0.6; roofD *= 0.6;
        boxes.push({ x, y: roofTop + sh2 / 2, z, w: roofW, h: sh2, d: roofD });
        roofTop += sh2;
      }
    }
    if (opts.spire) {
      const sh = 1.4 + rnd() * 2.6;
      boxes.push({ x, y: roofTop + sh / 2, z, w: 0.22, h: sh, d: 0.22 });
      roofTop += sh;
    }
    if (opts.neon) {
      const col = NEON[Math.floor(rnd() * NEON.length)];
      const front = z + d / 2 + 0.04;
      const kind = rnd();
      if (kind < 0.45) {
        // vertical edge strips on the front corners
        neon.push({ x: x - w / 2 + 0.08, y: base + hgt / 2, z: front, w: 0.07, h: hgt * 0.96, d: 0.05, color: col });
        neon.push({ x: x + w / 2 - 0.08, y: base + hgt / 2, z: front, w: 0.07, h: hgt * 0.96, d: 0.05, color: col });
      } else if (kind < 0.75) {
        // centre spine
        neon.push({ x, y: base + hgt * 0.5, z: front, w: 0.09, h: hgt * 0.9, d: 0.05, color: col });
      }
      // roofline strip
      neon.push({ x, y: top + 0.05, z: front, w: w * 0.98, h: 0.07, d: 0.06, color: col });
    }
    tops.push({ x, z, top: roofTop, w: roofW, d: roofD, beacon: opts.beacon });
    if (opts.beacon) {
      beacons.push({ x, y: roofTop + 0.35, z, color: rnd() > 0.35 ? 0xff2a3c : 0x22e6ff, phase: rnd() * 6.283 });
    }
  };

  // Foreground hero towers (closest, framing the view, varied rooflines)
  const heroes = [
    [-15.8, -17.5, 4.2, 3.8, 0.4], [-9.2, -15.6, 3.6, 3.4, -1.1],
    [-3.4, -19.8, 3.8, 3.4, 1.5], [4.4, -16.2, 3.4, 3.2, -0.6],
    [9.6, -18.6, 4.0, 3.6, 2.0], [15.6, -16.4, 3.6, 3.4, -1.4],
    [-22.4, -20.5, 4.4, 4.0, 1.2], [21.8, -20.0, 4.2, 3.8, 0.8],
  ];
  heroes.forEach(([x, z, w, d, top], i) => {
    addTower(x + (rnd() - 0.5) * 0.8, z, w, d, top, CITY_FLOOR, {
      stepped: i % 3 === 0 ? 1 : 0, spire: i % 4 === 0, neon: true, beacon: true,
    });
  });

  // Mid-ground clusters
  for (let i = 0; i < 34; i++) {
    const x = -40 + (i + 0.5) * (80 / 34) + (rnd() - 0.5) * 1.6;
    const z = -21 - rnd() * 13;
    const w = 3.2 + rnd() * 3.6, d = 3.0 + rnd() * 3.2;
    const top = -2.6 + rnd() * 3.4;
    addTower(x, z, w, d, top, CITY_FLOOR, { stepped: rnd() > 0.5 ? 1 : 0, spire: rnd() > 0.7, neon: rnd() > 0.55, beacon: rnd() > 0.6 });
  }

  // Distant megastructures and spires
  for (let i = 0; i < 46; i++) {
    const x = -48 + rnd() * 96;
    const z = -36 - rnd() * 19;
    const w = 3.5 + rnd() * 5.5, d = 3.5 + rnd() * 5;
    const top = -0.4 + rnd() * 4.8;
    addTower(x, z, w, d, top, CITY_FLOOR - 2, { stepped: rnd() > 0.45 ? (rnd() > 0.5 ? 2 : 1) : 0, spire: rnd() > 0.55, neon: rnd() > 0.7, beacon: rnd() > 0.7 });
  }
  // Landmark mega-spires
  [[-26, -46, 5.4, 6.2], [12, -50, 6.0, 7.6], [33, -44, 5.0, 5.6], [-6, -52, 5.6, 7.0]].forEach(([x, z, w, top]) => {
    addTower(x, z, w, w, top, CITY_FLOOR - 2, { stepped: 2, spire: true, neon: true, beacon: true });
  });

  const buildingMat = makeCityBuildingMaterial();
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const scaleArr = new Float32Array(boxes.length * 3);
  boxes.forEach((b, i) => { scaleArr[i*3] = b.w; scaleArr[i*3+1] = b.h; scaleArr[i*3+2] = b.d; });
  bGeo.setAttribute("aCityScale", new THREE.InstancedBufferAttribute(scaleArr, 3));
  const bMesh = new THREE.InstancedMesh(bGeo, buildingMat, boxes.length);
  const dummy = new THREE.Object3D();
  boxes.forEach((b, i) => {
    dummy.position.set(b.x, b.y, b.z);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bMesh.setMatrixAt(i, dummy.matrix);
  });
  bMesh.instanceMatrix.needsUpdate = true;
  bMesh.frustumCulled = false;
  outsideCity.add(bMesh);

  const neonMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }),
    neon.length
  );
  const col = new THREE.Color();
  neon.forEach((nrec, i) => {
    dummy.position.set(nrec.x, nrec.y, nrec.z);
    dummy.scale.set(nrec.w, nrec.h, nrec.d);
    dummy.updateMatrix();
    neonMesh.setMatrixAt(i, dummy.matrix);
    col.setHex(nrec.color).multiplyScalar(1.7);
    neonMesh.setColorAt(i, col);
  });
  neonMesh.instanceMatrix.needsUpdate = true;
  if (neonMesh.instanceColor) neonMesh.instanceColor.needsUpdate = true;
  neonMesh.frustumCulled = false;
  outsideCity.add(neonMesh);

  // Skybridges between a few mid towers
  const bridgeMat = new THREE.MeshBasicMaterial({ color: 0x0a1224, fog: false });
  [[-9.4, -18.8, -4.2, -23.5, 0.8], [4.6, -19.4, 10.2, -21.5, 1.6]].forEach(([x0, z0, x1, z1, y]) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const br = new THREE.Mesh(new THREE.BoxGeometry(len, 0.35, 0.7), bridgeMat);
    br.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    br.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    outsideCity.add(br);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x22e6ff).multiplyScalar(1.6), toneMapped: false }));
    strip.position.set((x0 + x1) / 2, y + 0.2, (z0 + z1) / 2 + 0.36);
    strip.rotation.y = br.rotation.y;
    outsideCity.add(strip);
  });

  // Holographic billboards on nearby towers, facing the room
  const bbKinds = ["cyan", "magenta", "amber", "blue"];
  const bbSpots = [
    { x: -9.2, z: -15.6 + 1.7 + 0.25, y: -1.6, w: 1.7, h: 2.6 },
    { x: 4.4, z: -16.2 + 1.6 + 0.25, y: -1.2, w: 1.6, h: 2.4 },
    { x: 9.6, z: -18.6 + 1.8 + 0.25, y: 1.0, w: 1.8, h: 2.8 },
    { x: -3.4, z: -19.8 + 1.7 + 0.25, y: 0.6, w: 1.6, h: 2.6 },
  ];
  bbSpots.forEach((s, i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(s.w, s.h),
      new THREE.MeshBasicMaterial({
        map: makeBillboardTexture(bbKinds[i]), transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
      })
    );
    m.position.set(s.x, s.y, s.z);
    m.userData.phase = i * 1.7;
    outsideCity.add(m);
    cityAnim.billboards.push(m);
  });

  // Rooftop aviation beacons
  {
    const glow = makeGlowTexture("rgba(255,255,255,1)", "rgba(255,255,255,0.35)");
    const bm = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }),
      beacons.length
    );
    beacons.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z + 0.2);
      dummy.scale.set(1.1, 1.1, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bm.setMatrixAt(i, dummy.matrix);
      bm.setColorAt(i, new THREE.Color(b.color));
    });
    bm.instanceMatrix.needsUpdate = true;
    bm.frustumCulled = false;
    bm.userData.beacons = beacons;
    outsideCity.add(bm);
    cityAnim.beacons = bm;
  }

  // ---- Flying traffic: hover-car sky lanes ----
  const lanes = [
    { y: 1.35, z: -10.4, dir: 1, speed: 3.6, n: 13, tilt: 0.0 },
    { y: 2.15, z: -11.8, dir: -1, speed: 4.2, n: 13, tilt: 0.0 },
    { y: 0.35, z: -12.8, dir: 1, speed: 4.6, n: 14, tilt: 0.015 },
    { y: 3.15, z: -14.2, dir: -1, speed: 5.2, n: 13, tilt: -0.012 },
    { y: -0.85, z: -13.6, dir: -1, speed: 3.8, n: 12, tilt: 0.01 },
    { y: 4.6, z: -24.0, dir: 1, speed: 6.4, n: 14, tilt: -0.008 },
  ];
  const SPAN = 44;
  const cars = [];
  lanes.forEach((ln, li) => {
    for (let i = 0; i < ln.n; i++) {
      cars.push({
        lane: li,
        x: -SPAN + ((i + rnd() * 0.6) / ln.n) * SPAN * 2,
        len: 1.0 + rnd() * 1.1,
        yJit: (rnd() - 0.5) * 0.25,
      });
    }
  });
  const traffic = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }),
    cars.length
  );
  cars.forEach((c, i) => {
    const ln = lanes[c.lane];
    col.setHex(ln.dir > 0 ? (i % 3 === 0 ? 0xbff6ff : 0xe8fbff) : (i % 3 === 0 ? 0xff7a2a : 0xff2f3a)).multiplyScalar(1.8);
    traffic.setColorAt(i, col);
  });
  if (traffic.instanceColor) traffic.instanceColor.needsUpdate = true;
  traffic.frustumCulled = false;
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  outsideCity.add(traffic);
  cityAnim.traffic = { mesh: traffic, cars, lanes, span: SPAN };

  updateOutsideCity(0);
  virtualRoomGroup.add(outsideCity);
}

function updateOutsideCity(elapsed) {
  cityAnim.time.value = elapsed;
  for (const b of cityAnim.billboards) {
    const p = 0.5 + 0.5 * Math.sin(elapsed * 1.6 + b.userData.phase);
    b.material.opacity = 0.62 + 0.3 * p;
  }
  const bm = cityAnim.beacons;
  if (bm) {
    const list = bm.userData.beacons;
    const c = new THREE.Color();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(elapsed * 2.4 + b.phase), 3);
      c.setHex(b.color).multiplyScalar(0.15 + 2.2 * pulse);
      bm.setColorAt(i, c);
    }
    if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
  }
  const tr = cityAnim.traffic;
  if (tr && tr.mesh) {
    const dummy = cityAnim.dummy || (cityAnim.dummy = new THREE.Object3D());
    const S2 = tr.span * 2;
    tr.cars.forEach((car, i) => {
      const ln = tr.lanes[car.lane];
      let x = car.x + ln.dir * ln.speed * elapsed;
      x = ((x + tr.span) % S2 + S2) % S2 - tr.span;
      const y = ln.y + car.yJit + ln.tilt * x;
      dummy.position.set(x, y, ln.z);
      dummy.rotation.set(0, 0, ln.tilt);
      dummy.scale.set(car.len * 1.15, 0.09, 0.18);
      dummy.updateMatrix();
      tr.mesh.setMatrixAt(i, dummy.matrix);
    });
    tr.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Wall emitter arm holo beams (filled after props load)
const wallBeamFx = [];
function updateWallBeams() {
  wallBeamFx.forEach((fx) => {
    const def = PROP_DEFS.find((d) => d.key === fx.key);
    const allowedByMode = state.sceneMode === "desk" ? def.deskGroup : true;
    const armVisible = allowedByMode && state.propVisible[fx.key] && state.catVisible[def.cat] !== false;
    fx.meshes.forEach((m) => { m.visible = !!state.roomWalls && armVisible; });
  });
}

buildOutsideCity();

// Room shell visibility: ON by default in desktop/phone preview, OFF automatically in Quest 3 passthrough.
let lightingReady = false;
state.roomWalls = true;
function applyRoomWalls() {
  virtualRoomGroup.visible = state.roomWalls;
  studioGroup.visible = !state.inXR && !state.roomWalls;
  if (!state.inXR) {
    scene.background = state.roomWalls ? new THREE.Color(0x0a0c12) : studioBg;
    scene.fog = state.roomWalls ? null : new THREE.FogExp2(0x050b16, 0.065);
  }
  hemiLight.intensity = state.roomWalls ? 0.55 : 0.75;
  keyLight.intensity = state.roomWalls ? 0.35 : 1.85;
  if (lightingReady) applyLighting();
  updateWallBeams();
}
applyRoomWalls();

function setRoomWalls(on) {
  state.roomWalls = !!on;
  applyRoomWalls();
  sync2DHUD();
  redrawRightScreen();
}

// ---------- Hologram Scanline Texture ----------
function createScanlineTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, "#10b8e8");
  grad.addColorStop(0.48, "#5af2ff");
  grad.addColorStop(0.5, "#ffffff");
  grad.addColorStop(0.55, "#10b8e8");
  grad.addColorStop(1.0, "#0868a8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  ctx.fillStyle = "rgba(0, 12, 24, 0.35)";
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 64, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  return tex;
}

const holoScanTex = createScanlineTexture();
const holoNovaMaterial = new THREE.MeshStandardMaterial({
  color: 0x18c6f0,
  emissive: 0x0088cc,
  emissiveMap: holoScanTex,
  emissiveIntensity: 0.62,
  roughness: 0.32,
  metalness: 0.22,
  transparent: true,
  opacity: 0.76,
  side: THREE.FrontSide,
  depthWrite: true,
});

// ---------- Floating 3D Holographic Air Screens ----------
const interactiveScreens = [];

function formatISTTime() {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date()) + " IST";
  } catch {
    return new Date().toLocaleTimeString();
  }
}

class HoloAirScreen {
  constructor({ id, width, height, canvasW = 768, canvasH = 512, pos, rotY = 0, rotX = -0.14 }) {
    this.id = id;
    this.canvas = document.createElement("canvas");
    this.canvas.width = canvasW;
    this.canvas.height = canvasH;
    this.ctx = this.canvas.getContext("2d");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.buttons = []; // { x, y, w, h, label, active, onClick }

    this.group = new THREE.Group();
    this.group.position.set(...pos);
    this.group.rotation.order = "YXZ";
    this.group.rotation.y = rotY;
    this.group.rotation.x = rotX;

    const planeMat = new THREE.MeshBasicMaterial({
      map: this.texture,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), planeMat);
    this.mesh.userData.holoScreen = this;
    this.group.add(this.mesh);

    // Thin glowing border frame
    const edges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(width + 0.012, height + 0.012));
    const frame = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.72 })
    );
    frame.position.z = -0.002;
    this.group.add(frame);

    roomRoot.add(this.group);
    interactiveScreens.push(this.mesh);
  }

  beginDraw(title, subtitle) {
    const { ctx, canvas } = this;
    this.buttons = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Translucent glass panel fill
    const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bg.addColorStop(0, "rgba(6, 22, 42, 0.78)");
    bg.addColorStop(1, "rgba(4, 14, 28, 0.64)");
    ctx.fillStyle = bg;
    this.roundRect(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 20);
    ctx.fill();

    // Subtle scanlines
    ctx.fillStyle = "rgba(34, 230, 255, 0.04)";
    for (let y = 16; y < canvas.height - 16; y += 6) {
      ctx.fillRect(14, y, canvas.width - 28, 2);
    }

    // Outer border
    ctx.strokeStyle = "rgba(34, 230, 255, 0.65)";
    ctx.lineWidth = 3;
    this.roundRect(ctx, 8, 8, canvas.width - 16, canvas.height - 16, 20);
    ctx.stroke();

    // Header bar
    ctx.fillStyle = "#22e6ff";
    ctx.font = "700 24px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText(title, 30, 48);

    ctx.fillStyle = "#95c6e0";
    ctx.font = "500 17px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(subtitle, canvas.width - 30, 47);
    ctx.textAlign = "left";

    ctx.strokeStyle = "rgba(34, 230, 255, 0.28)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(26, 64);
    ctx.lineTo(canvas.width - 26, 64);
    ctx.stroke();
  }

  addButton(x, y, w, h, label, active, onClick) {
    const { ctx } = this;
    ctx.fillStyle = active ? "rgba(34, 230, 255, 0.34)" : "rgba(12, 34, 62, 0.72)";
    this.roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? "#6cf4ff" : "rgba(34, 230, 255, 0.38)";
    ctx.lineWidth = active ? 2.5 : 1.5;
    this.roundRect(ctx, x, y, w, h, 10);
    ctx.stroke();

    ctx.fillStyle = active ? "#ffffff" : "#d8f2ff";
    ctx.font = "600 16px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    this.buttons.push({ x, y, w, h, label, onClick });
  }

  endDraw() {
    this.texture.needsUpdate = true;
  }

  handleUV(uv) {
    const px = uv.x * this.canvas.width;
    const py = (1 - uv.y) * this.canvas.height;
    for (const b of this.buttons) {
      if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        b.onClick();
        return true;
      }
    }
    return false;
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

// Create the 3 floating air screens above the Curved Command Console Desk
const centerScreen = new HoloAirScreen({
  id: "center",
  width: 0.78,
  height: 0.48,
  canvasW: 780,
  canvasH: 480,
  pos: [0, 0.96, -1.08],
  rotY: 0,
  rotX: -0.16,
});

const leftScreen = new HoloAirScreen({
  id: "left",
  width: 0.64,
  height: 0.44,
  canvasW: 640,
  canvasH: 440,
  pos: [-0.82, 0.97, -0.92],
  rotY: 0.42,
  rotX: -0.14,
});

const rightScreen = new HoloAirScreen({
  id: "right",
  width: 0.64,
  height: 0.44,
  canvasW: 640,
  canvasH: 440,
  pos: [0.82, 0.97, -0.92],
  rotY: -0.42,
  rotX: -0.14,
});

// Live glowing hologram plane inside Hollow Display Frame
const frameHoloCanvas = document.createElement("canvas");
frameHoloCanvas.width = 768;
frameHoloCanvas.height = 448;
const frameHoloCtx = frameHoloCanvas.getContext("2d");
const frameHoloTex = new THREE.CanvasTexture(frameHoloCanvas);
frameHoloTex.colorSpace = THREE.SRGBColorSpace;
const frameHoloMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(1.72, 1.02),
  new THREE.MeshBasicMaterial({
    map: frameHoloTex,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
frameHoloMesh.position.set(-2.75, 0.88, -3.75);
frameHoloMesh.rotation.y = 0.35;
roomRoot.add(frameHoloMesh);

function drawFrameHologram(t) {
  const ctx = frameHoloCtx;
  const W = frameHoloCanvas.width;
  const H = frameHoloCanvas.height;
  ctx.clearRect(0, 0, W, H);

  const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 20, W * 0.5, H * 0.5, W * 0.55);
  g.addColorStop(0, "rgba(0, 212, 255, 0.24)");
  g.addColorStop(1, "rgba(0, 60, 120, 0.04)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Rotating orbital core ring
  ctx.save();
  ctx.translate(W * 0.5, H * 0.52);
  ctx.strokeStyle = "rgba(34, 230, 255, 0.72)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 108, t * 0.7, t * 0.7 + Math.PI * 1.45);
  ctx.stroke();

  ctx.strokeStyle = "rgba(130, 245, 255, 0.5)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 82, -t * 1.1, -t * 1.1 + Math.PI * 1.25);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#7cf6ff";
  ctx.font = "700 28px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ONYX // NOVA SPATIAL CORE", W * 0.5, 58);

  ctx.fillStyle = "#bdeeff";
  ctx.font = "600 18px monospace";
  ctx.fillText(`ACTIVE: ${(ANIM_LABELS[state.currentAnim] || state.currentAnim).toUpperCase()} · ${formatISTTime()}`, W * 0.5, H - 36);
  ctx.textAlign = "left";
  frameHoloTex.needsUpdate = true;
}

function redrawCenterScreen() {
  centerScreen.beginDraw("NOVA COMMAND HUD", formatISTTime());
  const quickAnims = ["Idle", "Wave", "TalkOpen", "TalkPassionate", "Walk", "HotWalk", "StandClap", "HipHopDance"];
  const avail = quickAnims.filter((a) => state.animNames.includes(a));
  const cols = 4;
  const bw = 172;
  const bh = 52;
  const gx = 12;
  const gy = 12;
  avail.forEach((name, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = 28 + col * (bw + gx);
    const y = 84 + row * (bh + gy);
    const label = (ANIM_LABELS[name] || name).replace("Talk ", "T:").slice(0, 15);
    centerScreen.addButton(x, y, bw, bh, label, state.currentAnim === name, () => playAnimation(name));
  });

  // Mode buttons row
  const my = 232;
  centerScreen.addButton(28, my, 232, 54, state.hologramMode ? "Hologram: ON" : "Realistic PBR", state.hologramMode, () => setHologramMode(!state.hologramMode));
  centerScreen.addButton(274, my, 232, 54, state.droneOrbit ? "Drone: Orbiting" : "Drone: Hover", state.droneOrbit, () => setDroneOrbit(!state.droneOrbit));
  centerScreen.addButton(520, my, 232, 54, "Next Dance", false, () => cycleDance());

  // Scene mode row
  const sy = 310;
  centerScreen.addButton(28, sy, 232, 52, "Full MR Room", state.sceneMode === "full", () => setSceneMode("full"));
  centerScreen.addButton(274, sy, 232, 52, "Work Desk + Nova", state.sceneMode === "desk", () => setSceneMode("desk"));
  centerScreen.addButton(520, sy, 232, 52, "Props Only", state.sceneMode === "props", () => setSceneMode("props"));

  const ctx = centerScreen.ctx;
  ctx.fillStyle = "#8fd4ec";
  ctx.font = "500 17px monospace";
  ctx.fillText(`ACTIVE CLIP: ${ANIM_LABELS[state.currentAnim] || state.currentAnim} (${state.animNames.length} loaded)`, 30, 412);
  ctx.fillStyle = "#62b5d6";
  ctx.fillText(`MODE: ${state.inXR ? "QUEST 3 PASSTHROUGH AR" : "3D STUDIO PREVIEW"} · SCALE: ${state.scalePreset.toUpperCase()}`, 30, 444);
  centerScreen.endDraw();
}

function redrawLeftScreen(t) {
  leftScreen.beginDraw("ONYX TELEMETRY", state.inXR ? "XR AR LIVE" : "PREVIEW");
  const ctx = leftScreen.ctx;

  // Animated waveform
  ctx.strokeStyle = "#22e6ff";
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i <= 56; i++) {
    const x = 32 + (i / 56) * (leftScreen.canvas.width - 64);
    const amp = 24 + 14 * Math.sin(t * 2.4 + i * 0.28) * Math.cos(t * 1.1 + i * 0.12);
    const y = 148 + Math.sin(i * 0.45 + t * 5.2) * amp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Telemetry metrics
  const rows = [
    ["PASSTHROUGH", state.inXR ? "ACTIVE (LOCAL-FLOOR)" : state.xrSupported ? "READY (QUEST 3)" : "DESKTOP PREVIEW"],
    ["FRAME RATE", `${state.fps} FPS`],
    ["CHARACTER", `NOVA B1 · 1.65M · ${state.animNames.length} ANIMS`],
    ["RENDER MODE", state.hologramMode ? "3D HOLOGRAM SCANLINE" : "FULL PBR REALISTIC"],
    ["ASSETS", `${state.loadedAssets.length}/${PROP_DEFS.length + 2} GLB LOADED`],
    ["FLOOR OFFSET", `${(state.floorOffset * 100).toFixed(0)} cm`],
  ];
  rows.forEach(([k, v], i) => {
    const y = 232 + i * 32;
    ctx.fillStyle = "#6ca8c7";
    ctx.font = "600 15px monospace";
    ctx.fillText(k, 32, y);
    ctx.fillStyle = "#e6faff";
    ctx.textAlign = "right";
    ctx.fillText(v, leftScreen.canvas.width - 32, y);
    ctx.textAlign = "left";
  });
  leftScreen.endDraw();
}

function redrawRightScreen() {
  rightScreen.beginDraw("SPATIAL CONTROLS", "QUEST 3 HUD");
  rightScreen.addButton(28, 84, 184, 50, "Recenter", false, () => recenterRoom());
  rightScreen.addButton(226, 84, 184, 50, "Floor +5cm", false, () => adjustFloor(0.05));
  rightScreen.addButton(424, 84, 184, 50, "Floor -5cm", false, () => adjustFloor(-0.05));

  rightScreen.addButton(28, 150, 184, 50, "Full 1.0x", state.scalePreset === "full", () => setScalePreset("full"));
  rightScreen.addButton(226, 150, 184, 50, "Close 0.82x", state.scalePreset === "close", () => setScalePreset("close"));
  rightScreen.addButton(424, 150, 184, 50, "Mini 0.35x", state.scalePreset === "mini", () => setScalePreset("mini"));

  // Category toggles 2x2
  PROP_CATEGORIES.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 28 + col * 296;
    const y = 214 + row * 56;
    rightScreen.addButton(x, y, 282, 46, `${c.label}: ${state.catVisible[c.key] ? "ON" : "OFF"}`, state.catVisible[c.key], () => toggleCategory(c.key));
  });
  rightScreen.addButton(28, 330, 580, 42, state.roomWalls ? "Room Walls: ON" : "Room Walls: OFF", state.roomWalls, () => setRoomWalls(!state.roomWalls));
  rightScreen.addButton(28, 380, 282, 42, "Reset Layout", false, () => resetLayout());
  rightScreen.addButton(324, 380, 284, 42, state.locomotion ? "Locomotion: ON" : "Locomotion: OFF", state.locomotion, () => setLocomotion(!state.locomotion));
  rightScreen.endDraw();
}

// ---------- Asset Loading ----------
const loader = new GLTFLoader();
const vrmLoader = new GLTFLoader();
vrmLoader.register((parser) => new VRMLoaderPlugin(parser));

const ALL_ANIM_KEYS = Object.keys(ANIM_LABELS);
let novaRoot = null;
let egkinVrm = null;
let egkinRoot = null;
let egkinBikiniVrm = null;
let egkinBikiniRoot = null;


const variantTexLoader = new THREE.TextureLoader();
const variantTexCache = {};
function releaseVariantTextures() {
  for (const url of Object.keys(variantTexCache)) {
    variantTexCache[url].dispose();
    delete variantTexCache[url];
  }
}
function getVariantTexture(url) {
  if (!variantTexCache[url]) {
    const tex = variantTexLoader.load(url);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    variantTexCache[url] = tex;
  }
  return variantTexCache[url];
}

function applyEgKinOutfitVariant(mode) {
  if (!egkinRoot) return;
  const isWhiteDenim = mode === "white_denim";
  const coralTex = isWhiteDenim ? getVariantTexture("./assets/hair_coral_pink.jpg") : null;
  const whiteShirtTex = isWhiteDenim ? getVariantTexture(isMobileDevice ? "./assets/shirt_white_mobile.jpg" : "./assets/shirt_white.jpg") : null;
  const denimShortsTex = isWhiteDenim ? getVariantTexture(isMobileDevice ? "./assets/shorts_denim_lightblue_mobile.jpg" : "./assets/shorts_denim_lightblue.jpg") : null;

  egkinRoot.traverse((child) => {
    if (!child.isMesh) return;
    const orig = child.userData.origMaterial;
    if (!orig) return;
    const mats = Array.isArray(orig) ? orig : [orig];
    for (const m of mats) {
      if (!m) continue;
      const lower = (m.name || "").trim().toLowerCase();
      if (!m.userData.blackOrig) {
        m.userData.blackOrig = {
          map: m.map || null,
          color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
          roughness: m.roughness,
          sheen: m.sheen,
          sheenColor: m.sheenColor ? m.sheenColor.clone() : null,
          clearcoat: m.clearcoat,
          envMapIntensity: m.envMapIntensity,
        };
      }
      const bo = m.userData.blackOrig;
      if (lower.includes("hime") || lower.startsWith("hair")) {
        if (isWhiteDenim) {
          m.map = coralTex;
          if (m.color) m.color.setHex(0xffffff);
          m.roughness = 0.46;
          if (m.sheen !== undefined) m.sheen = 0.30;
          if (m.sheenColor) m.sheenColor.setHex(0x7a4244);
          if (m.clearcoat !== undefined) m.clearcoat = 0.12;
          m.envMapIntensity = 0.34;
        } else {
          m.map = bo.map;
          if (m.color) m.color.copy(bo.color);
          m.roughness = bo.roughness;
          if (m.sheen !== undefined) m.sheen = bo.sheen;
          if (m.sheenColor && bo.sheenColor) m.sheenColor.copy(bo.sheenColor);
          if (m.clearcoat !== undefined) m.clearcoat = bo.clearcoat;
          m.envMapIntensity = bo.envMapIntensity;
        }
        m.needsUpdate = true;
      } else if (lower === "shirt" || lower === "trim_arms" || lower === "trim_neck" || lower === "trim_hip") {
        if (isWhiteDenim) {
          m.map = whiteShirtTex;
          if (m.color) m.color.setHex(0xffffff);
          m.roughness = 0.84;
          m.envMapIntensity = 0.48;
        } else {
          m.map = bo.map;
          if (m.color) m.color.copy(bo.color);
          m.roughness = bo.roughness;
          m.envMapIntensity = bo.envMapIntensity;
        }
        m.needsUpdate = true;
      } else if (lower === "pants" || lower === "trim" || lower === "waistband") {
        if (isWhiteDenim) {
          m.map = denimShortsTex;
          if (m.color) m.color.setHex(0xffffff);
          m.roughness = 0.88;
          m.envMapIntensity = 0.45;
        } else {
          m.map = bo.map;
          if (m.color) m.color.copy(bo.color);
          m.roughness = bo.roughness;
          m.envMapIntensity = bo.envMapIntensity;
        }
        m.needsUpdate = true;
      }
    }
  });
  if (!isWhiteDenim) releaseVariantTextures();
}
let b1Root = null;
let b1Loading = null;
let novaMixer = null;
const novaActions = new Map();
let activeAction = null;
let droneRoot = null;
const propNodes = {};


function hideEgKinScalpUnderHair(root) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of mats) {
      if (!material || material.name !== "Head" || material.userData.scalpHide) continue;
      material.userData.scalpHide = true;
      const prev = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        if (prev) prev(shader, renderer);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vScalpPos;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvScalpPos = position;");
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vScalpPos;")
          .replace("#include <clipping_planes_fragment>", [
            "#include <clipping_planes_fragment>",
            "float scalpEar = step(0.068, abs(vScalpPos.x)) * step(vScalpPos.y, 1.635) * step(1.50, vScalpPos.y);",
            "float scalpFace = step(0.045, vScalpPos.z) * step(vScalpPos.y, 1.625);",
            "float scalpNeck = step(vScalpPos.y, 1.50);",
            "float scalpRegion = step(1.545, vScalpPos.y) * (1.0 - scalpEar) * (1.0 - scalpFace) * (1.0 - scalpNeck);",
            "float crownFront = step(1.64, vScalpPos.y) * step(0.0, vScalpPos.z) * step(abs(vScalpPos.x), 0.07);",
            "if (max(scalpRegion, crownFront) > 0.5) discard;",
          ].join("\n"));
      };
      const prevKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : null;
      material.customProgramCacheKey = () => (prevKey ? prevKey() : "") + "|scalp-hide-v1";
      material.needsUpdate = true;
    }
  });
}

function enhanceEgKinMaterials(root) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    child.frustumCulled = false;

    const processMat = (m) => {
      if (!m) return m;
      const name = (m.name || "").trim();
      const lower = name.toLowerCase();

      // Realistic glossy wet-cornea eyes
      if (lower.startsWith("eye ") || lower.startsWith("eye_")) {
        const phys = new THREE.MeshPhysicalMaterial({
          name: m.name,
          map: m.map || null,
          normalMap: m.normalMap || null,
          color: new THREE.Color(0xc8c6c4),
          roughness: 0.05,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          ior: 1.45,
          reflectivity: 1.0,
          envMapIntensity: 0.75,
        });
        return phys;
      }

      // Photorealistic natural porcelain-warm PBR skin with subtle sheen
      if (lower === "head" || lower === "body" || lower === "arms" || lower === "legs") {
        const phys = new THREE.MeshPhysicalMaterial({
          name: m.name,
          map: m.map || null,
          normalMap: m.normalMap || null,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: m.roughnessMap || null,
          color: new THREE.Color(0xe6ccb8),
          roughness: 0.62,
          metalness: 0.0,
          sheen: 0.18,
          sheenRoughness: 0.68,
          sheenColor: new THREE.Color(0xe8b4a0),
          clearcoat: 0.04,
          clearcoatRoughness: 0.55,
          envMapIntensity: 0.32,
        });
        return phys;
      }

      // Silky 3D hair ribbons (MK Hime Cut Hair — Black or Coral-Pink) or alpha-card hair
      if (lower === "scalp" || lower.startsWith("hair") || lower.includes("hime")) {
        const isSolidRibbon = lower.includes("hime");
        const isCoral = lower.includes("coral");
        const phys = new THREE.MeshPhysicalMaterial({
          name: m.name,
          map: m.map || null,
          normalMap: m.normalMap || null,
          color: new THREE.Color(0xffffff),
          roughness: isSolidRibbon ? (isCoral ? 0.46 : 0.50) : 0.56,
          metalness: 0.02,
          sheen: isCoral ? 0.30 : 0.24,
          sheenRoughness: isCoral ? 0.48 : 0.55,
          sheenColor: new THREE.Color(isCoral ? 0x7a4244 : 0x2a2320),
          clearcoat: isSolidRibbon ? (isCoral ? 0.12 : 0.10) : 0.06,
          clearcoatRoughness: 0.42,
          side: THREE.DoubleSide,
          transparent: false,
          alphaTest: isSolidRibbon ? 0.0 : 0.16,
          depthWrite: true,
          envMapIntensity: isCoral ? 0.34 : 0.30,
        });
        return phys;
      }

      // Crisp dark eyelashes
      if (lower.startsWith("eyelash")) {
        m.color = new THREE.Color(0x161212);
        m.transparent = false;
        m.alphaTest = 0.18;
        m.depthWrite = true;
        m.side = THREE.DoubleSide;
        m.roughness = 0.65;
        m.needsUpdate = true;
        return m;
      }

      // Dark natural eyebrows
      if (lower === "layer1" || lower === "layer2") {
        m.color = new THREE.Color(0x241b17);
        m.roughness = 0.72;
        m.needsUpdate = true;
        return m;
      }
      if (lower.includes("shirt") || lower.includes("pants") || lower.includes("trim") || lower.includes("waistband") || lower.startsWith("bra_") || lower.startsWith("undies_")) {
        m.roughness = 0.82;
        m.envMapIntensity = 0.65;
        m.needsUpdate = true;
        return m;
      }
      return m;
    };

    if (Array.isArray(child.material)) {
      child.material = child.material.map(processMat);
    } else {
      child.material = processMat(child.material);
    }
    child.userData.origMaterial = child.material;
    const hairMaterials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of hairMaterials) {
      if (material && /^Hair_MK_Hime_/i.test(material.name || "")) setupEgKinHair(root, child, material);
    }
  });
  hideEgKinScalpUnderHair(root);
}

// ---------- Nova eye colour (iris-only tint on the EG Kin eye materials) ----------
// The Daz eye texture has a pale grey-blue iris, and the material colour (0xc8c6c4) plus the
// glossy clearcoat / environment reflection washed it out further. Each eye mesh carries two
// UV islands (eyeball + cornea shell) that both map onto the same iris disc in the texture, so
// the iris is recoloured by UV distance from the iris centre; the sclera, lashes and skin stay untouched.
const EYE_COLOR_KEY = "nova-mr-eye-color";
const EYE_COLORS = {
  brown: { label: "Warm Brown", color: new THREE.Color(0x6b4226), gain: 1.55 },
  blue: { label: "Light Blue", color: new THREE.Color(0x4f8fd6), gain: 1.45 },
  green: { label: "Emerald Green", color: new THREE.Color(0x3f9a5c), gain: 1.5 },
  original: { label: "Original", color: new THREE.Color(0xffffff), gain: 1.0 },
};
let eyeColorChoice = "brown";
try {
  const savedEye = localStorage.getItem(EYE_COLOR_KEY);
  if (savedEye && EYE_COLORS[savedEye]) eyeColorChoice = savedEye;
} catch (err) { /* Storage may be unavailable. */ }
const eyeTintMaterials = new Set();

function setupEyeTintMaterial(m) {
  if (!m || eyeTintMaterials.has(m)) return;
  const lower = (m.name || "").trim().toLowerCase();
  if (!(lower.startsWith("eye ") || lower.startsWith("eye_"))) return;
  eyeTintMaterials.add(m);
  // "Eye Left" samples the right half of the shared eye texture, "Eye Right" the left half.
  const cx = lower.includes("left") ? 0.75 : 0.25;
  const u = {
    uIrisTint: { value: new THREE.Color(1, 1, 1) },
    uIrisMix: { value: 0 },
    uIrisGain: { value: 1 },
    uIrisCenter: { value: new THREE.Vector2(cx, 0.25) },
  };
  m.userData.eyeTint = u;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uIrisTint;\nuniform float uIrisMix;\nuniform float uIrisGain;\nuniform vec2 uIrisCenter;")
      .replace("#include <map_fragment>", [
        "#include <map_fragment>",
        "#ifdef USE_MAP",
        "{",
        "  float irisD = distance(vMapUv, uIrisCenter);",
        "  float irisMask = 1.0 - smoothstep(0.066, 0.079, irisD);",
        "  float irisLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));",
        "  float pupilKeep = smoothstep(0.012, 0.045, irisLum);",
        "  vec3 irisTinted = uIrisTint * clamp(irisLum * uIrisGain, 0.0, 1.0);",
        "  diffuseColor.rgb = mix(diffuseColor.rgb, irisTinted, irisMask * pupilKeep * uIrisMix);",
        "}",
        "#endif",
      ].join("\n"));
  };
  const prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : null;
  m.customProgramCacheKey = () => (prevKey ? prevKey() : "") + "|iris-tint-v1";
  m.needsUpdate = true;
}

function applyEyeColor(choice = eyeColorChoice) {
  if (!EYE_COLORS[choice]) choice = "brown";
  eyeColorChoice = choice;
  for (const root of [typeof egkinRoot !== "undefined" ? egkinRoot : null, typeof egkinBikiniRoot !== "undefined" ? egkinBikiniRoot : null]) {
    if (!root) continue;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) setupEyeTintMaterial(m);
    });
  }
  const def = EYE_COLORS[choice];
  for (const m of eyeTintMaterials) {
    const u = m.userData.eyeTint;
    if (!u) continue;
    u.uIrisTint.value.copy(def.color);
    u.uIrisGain.value = def.gain;
    u.uIrisMix.value = choice === "original" ? 0 : 1;
  }
  const sel = document.getElementById("nova-eye-color-select");
  if (sel && sel.value !== choice) sel.value = choice;
}

function bindEyeColorUI() {
  const sel = document.getElementById("nova-eye-color-select");
  if (sel) {
    sel.value = eyeColorChoice;
    sel.addEventListener("change", () => {
      applyEyeColor(sel.value);
      try { localStorage.setItem(EYE_COLOR_KEY, eyeColorChoice); } catch (err) { /* Storage may be unavailable. */ }
    });
  }
  applyEyeColor(eyeColorChoice);
}


// Smooth VRM 1.0 procedural humanoid animation + auto-blink + expressions
const vrmAnimState = {
  blinkTimer: 2.2,
  blinkPhase: 0,
  isBlinking: false,
  boneEulers: new Map(),
};

function setVrmBoneTarget(vrm, boneName, rx, ry, rz, dt, rate = 8) {
  const node = vrm.humanoid?.getNormalizedBoneNode(boneName);
  if (!node) return;
  let cur = vrmAnimState.boneEulers.get(boneName);
  if (!cur) {
    cur = { x: rx, y: ry, z: rz };
    vrmAnimState.boneEulers.set(boneName, cur);
  } else {
    const t = 1 - Math.exp(-rate * dt);
    cur.x += (rx - cur.x) * t;
    cur.y += (ry - cur.y) * t;
    cur.z += (rz - cur.z) * t;
  }
  node.rotation.set(cur.x, cur.y, cur.z);
}

// EG Kin normalized VRM 1.0 space: +Y up, +Z forward.
// Left fingers point +X and right fingers point -X; both palms face -Y.
// Verified in close-up renders: left -Z and right +Z curl fingers into the palm.
function setVrmBoneQuaternion(vrm, boneName, quaternion, dt, rate = 8.5) {
  const node = vrm.humanoid?.getNormalizedBoneNode(boneName);
  if (!node) return;
  let cur = vrmAnimState.boneEulers.get(boneName);
  if (!cur || !cur.quaternion) {
    cur = { quaternion: quaternion.clone() };
    vrmAnimState.boneEulers.set(boneName, cur);
  } else {
    cur.quaternion.slerp(quaternion, 1 - Math.exp(-rate * dt));
  }
  node.quaternion.copy(cur.quaternion);
}

function egKinArmBasis(s, along, forward) {
  const x = along.clone().normalize().multiplyScalar(s);
  const z = forward.clone().addScaledVector(x, -forward.dot(x));
  if (z.lengthSq() < 1e-8) z.set(0, 1, 0).addScaledVector(x, -x.y);
  z.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function egKinHandBasis(s, along, palm) {
  const x = along.clone().normalize().multiplyScalar(s);
  const y = palm.clone().negate().addScaledVector(x, palm.dot(x));
  if (y.lengthSq() < 1e-8) {
    y.set(0, 0, 1).addScaledVector(x, -x.z);
    if (y.lengthSq() < 1e-8) y.set(0, 1, 0);
  }
  y.normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function limitEgKinDirection(base, desired, maxAngle) {
  const a = base.clone().normalize();
  const b = desired.clone().normalize();
  const angle = a.angleTo(b);
  if (angle <= maxAngle || angle < 1e-6) return b;
  const q = new THREE.Quaternion().setFromUnitVectors(a, b);
  return a.applyQuaternion(new THREE.Quaternion().slerp(q, maxAngle / angle));
}

const EGKIN_FINGERS = [
  { name: "Index", curl: [0.17, 0.27, 0.16], spread: 0.105 },
  { name: "Middle", curl: [0.23, 0.35, 0.21], spread: 0.025 },
  { name: "Ring", curl: [0.29, 0.42, 0.25], spread: -0.050 },
  { name: "Little", curl: [0.35, 0.48, 0.29], spread: -0.120 },
];

function applyEgKinArmsAndHands(vrm, root, anim, elapsed, dt, direct = false) {
  const setArmQuaternion = direct
    ? (v, name, q) => { const b = v.humanoid.getNormalizedBoneNode(name); if (b) b.quaternion.copy(q); }
    : setVrmBoneQuaternion;
  const h = vrm.humanoid;
  if (!h) return;
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  const positionOf = (node) => node.getWorldPosition(new THREE.Vector3()).applyMatrix4(rootInv);
  const rotationOf = (node) => rootQ.clone().multiply(node.getWorldQuaternion(new THREE.Quaternion()));
  const torso = h.getNormalizedBoneNode("chest") || h.getNormalizedBoneNode("spine");
  const torsoQ = torso ? rotationOf(torso) : new THREE.Quaternion();
  const breath = Math.sin(elapsed * 1.9);

  for (const side of ["left", "right"]) {
    const s = side === "left" ? 1 : -1;
    const V = (x, y, z) => new THREE.Vector3(s * x, y, z);
    const upper = h.getNormalizedBoneNode(side + "UpperArm");
    const lower = h.getNormalizedBoneNode(side + "LowerArm");
    const hand = h.getNormalizedBoneNode(side + "Hand");
    if (!upper || !lower || !hand) continue;

    const phase = side === "left" ? 0 : 1.25;
    let target = V(0.135, -0.460 + breath * 0.003, 0.105);
    let pole = V(0.25, 0, -1);
    let palm = V(-1, -0.04, -0.30);
    let fingers = null;
    let mode = "relaxed";
    let curlScale = 1;
    let spread = 0.30;
    let fist = 0;
    let wristFlex = 0.045 + breath * 0.018;
    let wristSide = Math.sin(elapsed * 0.85 + phase) * 0.018;

    const shoulder = positionOf(upper);
    if (anim === "Walk" || anim === "HotWalk" || anim === "ThoughtfulWalk") {
      const spd = anim === "HotWalk" ? 5.2 : anim === "ThoughtfulWalk" ? 3.2 : 4.4;
      const swing = Math.sin(elapsed * spd) * s;
      const amp = anim === "HotWalk" ? 0.125 : anim === "ThoughtfulWalk" ? 0.065 : 0.10;
      target = V(
        anim === "HotWalk" ? 0.14 : 0.135,
        -0.455 + Math.max(0, swing) * 0.025,
        (anim === "ThoughtfulWalk" ? 0.12 : 0.075) + swing * amp
      );
      if (anim === "ThoughtfulWalk") target.y += 0.025;
      palm = V(-1, -0.04, -0.24 + swing * 0.12);
      wristFlex = 0.055 + Math.sin(elapsed * spd - 0.65) * s * 0.035;
      curlScale = anim === "ThoughtfulWalk" ? 1.12 : 1.0;
    } else if (anim === "Wave" && side === "right") {
      const w = Math.sin(elapsed * 6.5);
      target = V(0.25 + w * 0.025, 0.16, 0.13);
      pole = V(1, -0.65, -0.15);
      palm = V(-0.08, 0.02, 1);
      fingers = V(0.10 + w * 0.20, 1, 0.02);
      mode = "wave";
      curlScale = 0.25;
      spread = 1.0;
      wristFlex = 0;
    } else if (anim.startsWith("Talk")) {
      const active = anim === "TalkOpen" || anim === "TalkPassionate" ||
        (anim === "TalkLeftHand" && side === "left") ||
        (anim === "TalkRightHand" && side === "right");
      if (active) {
        const k = anim === "TalkPassionate" ? 1.35 : 1;
        const g1 = Math.sin(elapsed * 3.4 + phase);
        const g2 = Math.cos(elapsed * 2.7 + phase);
        target = V(0.16 + g2 * 0.025 * k, -0.245 + g1 * 0.045 * k, 0.285 + g2 * 0.025 * k);
        pole = V(0.65, -1, -0.45);
        palm = anim === "TalkOpen"
          ? V(-0.40 + g2 * 0.10, 0.88, 0.22)
          : V(-0.65 + g2 * 0.16, 0.62 + g1 * 0.12, 0.38);
        fingers = V(-0.16 + g2 * 0.08, 0.22 + g1 * 0.12, 1);
        mode = "talk";
        curlScale = 0.48 + 0.13 * (0.5 + 0.5 * g1);
        spread = 0.65 + 0.15 * g2;
        wristFlex = 0.025 * g1 * k;
      }
    } else if (anim === "SitRelaxed" || anim === "SitChair") {
      const hip = positionOf(h.getNormalizedBoneNode(side + "UpperLeg"));
      const knee = positionOf(h.getNormalizedBoneNode(side + "LowerLeg"));
      const lap = hip.lerp(knee, anim === "SitRelaxed" ? 0.62 : 0.55);
      lap.y += 0.105;
      lap.x += s * 0.025;
      target = lap.sub(shoulder).applyQuaternion(torsoQ.clone().invert());
      pole = V(0.65, -0.25, -0.75);
      palm = V(0, -1, 0).applyQuaternion(torsoQ.clone().invert());
      fingers = V(-0.08, -0.08, 1).applyQuaternion(torsoQ.clone().invert());
      curlScale = 0.48;
      wristFlex = 0;
      wristSide = 0;
    } else if (anim === "LieDown") {
      if (side === "right") {
        const hip = positionOf(h.getNormalizedBoneNode("hips"));
        const chest = positionOf(h.getNormalizedBoneNode("chest"));
        const stomach = hip.lerp(chest, 0.43);
        const front = new THREE.Vector3(0, 0, 1).applyQuaternion(torsoQ);
        stomach.addScaledVector(front, 0.145);
        stomach.x -= 0.035;
        target = stomach.sub(shoulder).applyQuaternion(torsoQ.clone().invert());
        pole = V(1, -0.15, -0.10);
        palm = V(0, 0, -1);
        fingers = V(-0.65, -0.75, 0);
      } else {
        target = V(0.115, -0.455, 0.015);
        pole = V(0.5, 0, -0.2);
        palm = V(0, 0, -1);
        fingers = V(0.03, -1, 0);
      }
      curlScale = 0.42;
      wristFlex = 0;
      wristSide = 0;
    } else if (anim === "StandClap") {
      const open = 0.5 - 0.5 * Math.cos(elapsed * 7.5);
      target = V(0.022 + open * 0.125 - Math.abs(shoulder.x), -0.145, 0.335);
      pole = V(1, -0.85, -0.25);
      palm = V(-1, 0, 0);
      fingers = V(-0.08, 0.72, 0.69);
      mode = "clap";
      curlScale = 0.52;
      spread = 0.12;
      wristFlex = 0;
    } else if (anim.includes("Dance")) {
      const bpm = anim === "HipHopDance" ? 5.8 : anim === "BoomDance" ? 6.8 : 5.0;
      const b1 = Math.sin(elapsed * bpm);
      const b2 = Math.cos(elapsed * bpm * 0.5);
      const alt = b2 * s;
      mode = "dance";
      pole = V(0.8, -0.8, -0.4);
      if (anim === "AllNightDance") {
        target = V(0.24 + 0.035 * b1, -0.10 + 0.19 * alt, 0.23 + 0.035 * b1);
        palm = V(-0.35, 0.25, 0.90);
        fingers = V(0.20, 0.75 + 0.15 * alt, 0.45);
      } else if (anim === "BoomDance") {
        target = V(0.17 + 0.025 * b2, -0.16 + 0.12 * b1 * s, 0.29 + 0.035 * alt);
        palm = V(-0.75, -0.35, 0.45);
        fingers = V(-0.10, 0.55, 0.83);
      } else if (anim === "HipHopDance") {
        target = V(0.20 + 0.045 * alt, -0.27 + 0.075 * b1, 0.25 + 0.06 * alt);
        palm = V(-0.55, -0.65, 0.40);
        fingers = V(-0.20, 0.05 + 0.15 * b1, 1);
      } else {
        target = V(0.23 + 0.055 * b2, -0.18 + 0.10 * Math.sin(elapsed * bpm * 0.5 + phase), 0.27);
        palm = V(-0.40, 0.55 + 0.25 * b1, 0.60);
        fingers = V(0.15 * alt, 0.35, 0.92);
      }
      const groove = 0.5 + 0.5 * Math.sin(elapsed * bpm * 0.5 + phase);
      fist = anim === "BoomDance" ? 0.45 + 0.50 * groove :
        anim === "HipHopDance" ? 0.30 + 0.55 * groove :
        anim === "AllNightDance" ? 0.10 + 0.65 * groove : 0.05 + 0.45 * groove;
      curlScale = 0.45;
      spread = THREE.MathUtils.lerp(0.85, 0.15, fist);
      palm.applyAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(elapsed * bpm + phase) * 0.12 * s);
      wristFlex = Math.sin(elapsed * bpm + phase) * 0.065;
      wristSide = Math.cos(elapsed * bpm * 0.5 + phase) * 0.045;
    }

    if (typeof monitor !== "undefined" && monitor.present.phase === "speaking" && anim.startsWith("Talk")) {
      const toMonitor = holoMonitor.position.clone().sub(novaRoot.position);
      const yaw = navYaw(novaRoot.quaternion);
      const localX = Math.cos(yaw) * toMonitor.x - Math.sin(yaw) * toMonitor.z;
      const pointingSide = localX >= 0 ? "left" : "right";
      if (side === pointingSide) {
        const cycle = (performance.now() / 1000) % 6.4;
        const wave = 0.5 - 0.5 * Math.cos(cycle / 6.4 * Math.PI * 2);
        const amount = 0.35 + 0.65 * wave;
        const point = V(0.40 + 0.035 * Math.sin(elapsed * 2.2), -0.055 + 0.035 * Math.sin(elapsed * 2.8), 0.19);
        target.lerp(point, amount);
        pole.lerp(V(0.8, -0.8, -0.3), amount);
        fingers = (fingers || V(0, 0, 1)).lerp(V(0.85, 0.18, 0.30), amount);
        palm = V(-0.1, 0.85, 0.35);
        curlScale = 0.22;
        spread = 0.85;
      }
    }

    // Solve a two-bone arm chain in the character's torso space.
    target.applyQuaternion(torsoQ);
    pole.applyQuaternion(torsoQ);
    palm.applyQuaternion(torsoQ);
    if (fingers) fingers.applyQuaternion(torsoQ);

    const l1 = lower.position.length();
    const l2 = hand.position.length();
    const dir = target.clone().normalize();
    const dist = THREE.MathUtils.clamp(target.length(), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.002);
    const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
    const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = dir.clone().multiplyScalar(along).addScaledVector(bend, height);
    const wrist = dir.clone().multiplyScalar(dist);
    const upperDir = elbow.clone().normalize();
    const foreDir = wrist.clone().sub(elbow).normalize();
    const forward = bend.clone().negate();

    const upperQ = egKinArmBasis(s, upperDir, forward);
    let handDir;
    if (fingers) {
      handDir = limitEgKinDirection(foreDir, fingers, mode === "clap" ? 0.85 : 0.65);
    } else {
      handDir = foreDir.clone()
        .addScaledVector(palm, Math.sin(wristFlex))
        .addScaledVector(V(0, 0, 1), wristSide)
        .normalize();
    }
    if (fingers && (wristFlex || wristSide)) {
      const sideAxis = new THREE.Vector3().crossVectors(palm, handDir).normalize();
      handDir.addScaledVector(palm, wristFlex).addScaledVector(sideAxis, wristSide).normalize();
      handDir = limitEgKinDirection(foreDir, handDir, mode === "clap" ? 0.85 : 0.65);
    }

    const handQ = egKinHandBasis(s, handDir, palm);
    // Distribute pronation/supination between the forearm and wrist.
    const neutralForeQ = egKinArmBasis(s, foreDir, forward);
    const neutralPalm = new THREE.Vector3(0, -1, 0).applyQuaternion(neutralForeQ);
    const desiredPalm = new THREE.Vector3(0, -1, 0).applyQuaternion(handQ);
    const p0 = neutralPalm.addScaledVector(foreDir, -neutralPalm.dot(foreDir)).normalize();
    const p1 = desiredPalm.clone().addScaledVector(foreDir, -desiredPalm.dot(foreDir));
    if (p1.lengthSq() < 1e-8) p1.copy(p0);
    p1.normalize();
    const twist = Math.atan2(new THREE.Vector3().crossVectors(p0, p1).dot(foreDir), p0.dot(p1));
    const forePalm = p0.applyAxisAngle(foreDir, twist * 0.65);
    const lowerQ = egKinHandBasis(s, foreDir, forePalm);

    setArmQuaternion(vrm, side + "UpperArm", rotationOf(upper.parent).invert().multiply(upperQ), dt);
    setArmQuaternion(vrm, side + "LowerArm", upperQ.clone().invert().multiply(lowerQ), dt);
    setArmQuaternion(vrm, side + "Hand", lowerQ.clone().invert().multiply(handQ), dt);

    EGKIN_FINGERS.forEach((f, i) => {
      const micro = 0.030 * Math.sin(elapsed * 1.9 - i * 0.42 + phase) +
        0.012 * Math.sin(elapsed * 0.73 + i * 1.3 + phase);
      let gesture = 0;
      if (mode === "talk") gesture = 0.055 * Math.sin(elapsed * 3.4 - i * 0.48 + phase);
      if (mode === "wave") gesture = 0.045 * Math.sin(elapsed * 6.5 - i * 0.45);
      if (mode === "dance") gesture = 0.035 * Math.sin(elapsed * 5.0 - i * 0.4 + phase);
      ["Proximal", "Intermediate", "Distal"].forEach((joint, j) => {
        const soft = f.curl[j] * curlScale;
        const closed = [0.78, 1.12, 0.72][j] + i * 0.035;
        const curl = Math.max(0.025, THREE.MathUtils.lerp(soft, closed, fist) + micro + gesture);
        const fan = j === 0 ? f.spread * spread * (1 - fist * 0.65) : 0;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -s * fan, -s * curl, "XYZ"));
        setArmQuaternion(vrm, side + f.name + joint, q, dt);
      });
    });

    const thumbDir = V(0.70710678, 0, 0.70710678).normalize();
    const palmAxis = new THREE.Vector3(0, -1, 0);
    const thumbCurlAxis = new THREE.Vector3().crossVectors(thumbDir, palmAxis).normalize();
    const opposeDir = V(-0.25, -0.65, -0.72).normalize();
    const thumbOpposeAxis = new THREE.Vector3().crossVectors(thumbDir, opposeDir).normalize();
    const thumbMicro = 0.025 * Math.sin(elapsed * 1.9 + phase + 0.6);
    const thumbOpen = mode === "wave" ? -0.10 : mode === "talk" ? -0.035 : 0;
    const opposition = THREE.MathUtils.lerp(mode === "relaxed" ? 0.16 : 0.10, 0.48, fist) + thumbOpen;
    const thumbQ = new THREE.Quaternion().setFromAxisAngle(thumbOpposeAxis, opposition + thumbMicro);
    setArmQuaternion(vrm, side + "ThumbMetacarpal", thumbQ, dt);
    setArmQuaternion(vrm, side + "ThumbProximal",
      new THREE.Quaternion().setFromAxisAngle(thumbCurlAxis, THREE.MathUtils.lerp(0.16, 0.42, fist) + thumbMicro), dt);
    setArmQuaternion(vrm, side + "ThumbDistal",
      new THREE.Quaternion().setFromAxisAngle(thumbCurlAxis, THREE.MathUtils.lerp(0.20, 0.48, fist) + thumbMicro), dt);
  }
}

// Hair UV.y runs from 0 at each root to 1 at each tip in both HD and mobile VRMs.
const egKinHairMotion = new WeakMap();

function installEgKinHairShader(material, motion) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, motion.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", [
        "#include <common>",
        "uniform float uHairTime;",
        "uniform float uHairSwayX;",
        "uniform float uHairSwayZ;",
        "uniform float uHairBounce;",
        "uniform mat3 uHairBasis;"
      ].join("\n"))
      .replace("#include <skinning_vertex>", [
        "#include <skinning_vertex>",
        "{",
        "  float hairAlong = smoothstep(0.06, 1.0, uv.y);",
        "  float hairDrop = smoothstep(1.69, 1.30, position.y);",
        "  float hairWeight = hairAlong * hairAlong * mix(0.28, 1.0, hairDrop);",
        "  float crownLift = smoothstep(1.585, 1.645, position.y);",
        "  float crownBack = smoothstep(0.055, 0.005, position.z);",
        "  hairWeight *= 1.0 - crownLift * crownBack;",
        "  float hairPhase = position.x * 17.0 + position.z * 9.0 + uv.y * 3.2;",
        "  vec3 hairOffset = vec3(",
        "    uHairSwayX + 0.0045 * sin(uHairTime * 1.65 + hairPhase),",
        "    uHairBounce + 0.0012 * sin(uHairTime * 2.1 + hairPhase),",
        "    uHairSwayZ + 0.0035 * cos(uHairTime * 1.27 + hairPhase * 0.8)",
        "  );",
        "  transformed += uHairBasis * (hairOffset * hairWeight);",
        "}"
      ].join("\n"));
  };
  material.customProgramCacheKey = () => "egkin-hair-sway-v2";
  material.needsUpdate = true;
}

function setupEgKinHair(root, mesh, material) {
  if (!/^Hair_MK_Hime_/i.test(material.name || "")) return;
  let motion = egKinHairMotion.get(root);
  if (!motion) {
    motion = {
      uniforms: {
        uHairTime: { value: 0 },
        uHairSwayX: { value: 0 },
        uHairSwayZ: { value: 0 },
        uHairBounce: { value: 0 },
        uHairBasis: { value: new THREE.Matrix3() },
      },
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      prevQ: new THREE.Quaternion(),
      prevPos: new THREE.Vector3(),
      initialized: false,
    };
    egKinHairMotion.set(root, motion);
    root.userData.hairMotion = motion;
  }
  installEgKinHairShader(material, motion);
  const basisMatrix = new THREE.Matrix4();
  const updateBasis = () => {
    root.updateWorldMatrix(true, false);
    mesh.updateWorldMatrix(true, false);
    basisMatrix.copy(mesh.matrixWorld).invert().multiply(root.matrixWorld);
    motion.uniforms.uHairBasis.value.setFromMatrix4(basisMatrix);
  };
  mesh.onBeforeRender = updateBasis;
  mesh.onBeforeShadow = updateBasis;

  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const distance = new THREE.MeshDistanceMaterial();
  installEgKinHairShader(depth, motion);
  installEgKinHairShader(distance, motion);
  mesh.customDepthMaterial = depth;
  mesh.customDistanceMaterial = distance;
  const holo = holoNovaMaterial.clone();
  installEgKinHairShader(holo, motion);
  mesh.userData.hairHoloMaterial = holo;
  mesh.userData.hairAuxMaterials = [depth, distance, holo];
}

function updateEgKinHair(vrm, root, anim, elapsed, dt) {
  const motion = egKinHairMotion.get(root);
  const head = vrm.humanoid?.getNormalizedBoneNode("head");
  if (!motion || !head) return;
  root.updateMatrixWorld(true);
  const q = root.getWorldQuaternion(new THREE.Quaternion()).invert()
    .multiply(head.getWorldQuaternion(new THREE.Quaternion()));
  const p = head.getWorldPosition(new THREE.Vector3()).applyMatrix4(root.matrixWorld.clone().invert());
  const u = motion.uniforms;
  u.uHairTime.value = elapsed;

  if (!motion.initialized || dt <= 0 || dt > 0.25) {
    motion.prevQ.copy(q);
    motion.prevPos.copy(p);
    motion.initialized = true;
    if (dt > 0.25) {
      motion.pos.set(0, 0, 0);
      motion.vel.set(0, 0, 0);
      u.uHairSwayX.value = 0;
      u.uHairSwayZ.value = 0;
      u.uHairBounce.value = 0;
    }
    return;
  }

  const delta = q.clone().multiply(motion.prevQ.clone().invert()).normalize();
  if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
  const sinHalf = Math.sqrt(delta.x * delta.x + delta.y * delta.y + delta.z * delta.z);
  const angle = 2 * Math.atan2(sinHalf, delta.w);
  const angular = new THREE.Vector3(delta.x, delta.y, delta.z);
  if (sinHalf > 1e-7) angular.multiplyScalar(angle / sinHalf / dt);
  else angular.set(0, 0, 0);
  const verticalVelocity = (p.y - motion.prevPos.y) / dt;
  motion.prevQ.copy(q);
  motion.prevPos.copy(p);

  const target = new THREE.Vector3(
    -angular.y * 0.025 + angular.z * 0.012,
    -verticalVelocity * 0.035,
    angular.x * 0.025
  );
  if (anim.includes("Dance")) {
    const bpm = anim === "HipHopDance" ? 5.8 : anim === "BoomDance" ? 6.8 : 5.0;
    target.x += Math.sin(elapsed * bpm * 0.5 - 0.5) * 0.018;
    target.y += Math.sin(elapsed * bpm * 2.0) * 0.004;
    target.z += Math.cos(elapsed * bpm - 0.4) * 0.009;
  } else if (anim === "Walk" || anim === "HotWalk" || anim === "ThoughtfulWalk") {
    const spd = anim === "HotWalk" ? 5.2 : anim === "ThoughtfulWalk" ? 3.2 : 4.4;
    target.x += Math.sin(elapsed * spd - 0.6) * 0.009;
    target.y += Math.cos(elapsed * spd * 2.0) * 0.003;
    target.z += -0.006 + Math.sin(elapsed * spd * 2.0 - 0.5) * 0.006;
  } else if (anim.startsWith("Talk")) {
    target.x += Math.sin(elapsed * 2.7) * 0.009;
    target.z += Math.sin(elapsed * 3.4 - 0.5) * 0.005;
  }
  target.x = THREE.MathUtils.clamp(target.x, -0.035, 0.035);
  target.y = THREE.MathUtils.clamp(target.y, -0.012, 0.012);
  target.z = THREE.MathUtils.clamp(target.z, -0.025, 0.025);

  const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
  const step = dt / steps;
  const acceleration = new THREE.Vector3();
  for (let i = 0; i < steps; i++) {
    acceleration.copy(target).sub(motion.pos).multiplyScalar(65).addScaledVector(motion.vel, -10.5);
    motion.vel.addScaledVector(acceleration, step);
    motion.pos.addScaledVector(motion.vel, step);
  }
  motion.pos.x = THREE.MathUtils.clamp(motion.pos.x, -0.040, 0.040);
  motion.pos.y = THREE.MathUtils.clamp(motion.pos.y, -0.015, 0.015);
  motion.pos.z = THREE.MathUtils.clamp(motion.pos.z, -0.030, 0.030);
  u.uHairSwayX.value = motion.pos.x;
  u.uHairBounce.value = motion.pos.y;
  u.uHairSwayZ.value = motion.pos.z;
}

// EG Kin VRM 1.0 normalized axes, verified against the loaded skeleton:
// +Y up, +Z forward, +X character-left.
// Legs: -X swings the thigh forward; +X bends the knee backward.
// Feet/toes: -X raises the toes; +X points them downward.
// +Z moves a downward-pointing limb toward character-left.
const egKinBodyStates = new WeakMap();
const EGK_DEG = Math.PI / 180;

function egKinQ(x = 0, y = 0, z = 0, order = "XYZ") {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
}

function egKinCurve(keys, phase) {
  const p = ((phase % 1) + 1) % 1;
  const n = keys.length;
  let i = n - 1;
  for (let j = 0; j < n - 1; j++) {
    if (p >= keys[j][0] && p < keys[j + 1][0]) { i = j; break; }
  }
  const time = (j) => {
    if (j < 0) return keys[n - 1][0] - 1;
    if (j >= n) return keys[0][0] + 1;
    return keys[j][0];
  };
  const value = (j) => keys[(j + n) % n][1];
  const tangent = (j) => {
    let t0, t1;
    if (j === 0) { t0 = keys[n - 1][0] - 1; t1 = keys[1][0]; }
    else if (j === n - 1) { t0 = keys[n - 2][0]; t1 = keys[0][0] + 1; }
    else { t0 = time(j - 1); t1 = time(j + 1); }
    return (value(j + 1) - value(j - 1)) / (t1 - t0);
  };
  const a = i, b = i + 1;
  const t0 = time(a);
  const t1 = i === n - 1 ? keys[0][0] + 1 : time(b);
  const span = t1 - t0;
  const u = (p - t0) / span;
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * value(a) +
    (u3 - 2 * u2 + u) * span * tangent(a) +
    (-2 * u3 + 3 * u2) * value(b) +
    (u3 - u2) * span * tangent(b % n);
}

// Gait phase 0 = heel strike; 0.60 = toe-off. Angles are in degrees.
const EGK_GAIT_Z = [[0, 1], [.10, .68], [.30, .02], [.50, -.65], [.60, -.95], [.70, -.72], [.80, -.12], [.90, .58]];
const EGK_GAIT_CLEARANCE = [[0, 0], [.10, 0], [.50, 0], [.56, .006], [.60, .022], [.70, .060], [.80, .048], [.90, .020], [.96, .004]];
const EGK_GAIT_KNEE = [[0, 10], [.12, 17], [.30, 6], [.45, 7], [.53, 17], [.60, 34], [.71, 54], [.81, 43], [.91, 20]];
const EGK_GAIT_FOOT = [[0, -10], [.10, 0], [.30, 0], [.43, 0], [.52, 10], [.60, 25], [.68, 13], [.77, -2], [.88, -10]];
const EGK_GAIT_TOES = [[0, 0], [.43, 0], [.52, -9], [.60, -23], [.67, -10], [.76, 0], [.90, 2]];

function egKinSegmentQ(direction, hinge) {
  const y = direction.clone().normalize().negate();
  const x = hinge.clone().addScaledVector(y, -hinge.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

function getEgKinBodyState(vrm, root) {
  let st = egKinBodyStates.get(vrm);
  if (st) return st;
  const h = vrm.humanoid;
  const hips = h.getNormalizedBoneNode("hips");
  st = {
    restHips: hips.position.clone(),
    legs: {},
    samples: [],
    bones: [],
    boneIndex: new Map(),
    anim: null,
    from: null,
    blend: 1,
    current: new Map(),
    offset: new THREE.Vector3(),
    fromOffset: new THREE.Vector3(),
    marker: {},
  };
  for (const side of ["left", "right"]) {
    const upper = h.getNormalizedBoneNode(side + "UpperLeg");
    const lower = h.getNormalizedBoneNode(side + "LowerLeg");
    const foot = h.getNormalizedBoneNode(side + "Foot");
    const toes = h.getNormalizedBoneNode(side + "Toes");
    st.legs[side] = {
      upper, lower, foot, toes,
      l1: lower.position.length(),
      l2: foot.position.length(),
    };
  }

  // Cache actual skinned sole vertices. No geometry or asset data is modified.
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  for (const side of ["left", "right"]) {
    const foot = h.getRawBoneNode(side + "Foot");
    const descendants = new Set();
    if (foot) foot.traverse((o) => descendants.add(o));
    const candidates = [];
    root.traverse((mesh) => {
      if (!mesh.isSkinnedMesh || !mesh.geometry?.attributes.skinIndex) return;
      const g = mesh.geometry;
      const pos = g.attributes.position;
      const si = g.attributes.skinIndex;
      const sw = g.attributes.skinWeight;
      const sk = mesh.skeleton;
      for (let i = 0; i < pos.count; i++) {
        let footWeight = 0;
        for (let j = 0; j < 4; j++) {
          if (descendants.has(sk.bones[si.getComponent(i, j)])) footWeight += sw.getComponent(i, j);
        }
        if (footWeight < 0.5) continue;
        const p = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(rootInv);
        candidates.push({ mesh, i, p });
      }
    });
    // Extreme points in many directions approximate the sole's supporting hull.
    const selected = new Set();
    const directions = 192;
    for (let d = 0; d < directions; d++) {
      const y = 1 - 2 * (d + 0.5) / directions;
      const r = Math.sqrt(1 - y * y);
      const a = d * 2.399963229728653;
      const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      let best = -1, bestValue = -Infinity;
      for (let c = 0; c < candidates.length; c++) {
        const value = candidates[c].p.dot(dir);
        if (value > bestValue) { bestValue = value; best = c; }
      }
      if (best >= 0) selected.add(best);
    }
    // The forefoot and rear foot deform differently, so retain supporting
    // points for each region as well as for the whole foot.
    const toeBones = new Set();
    h.getRawBoneNode(side + "Toes")?.traverse((o) => toeBones.add(o));
    const regions = [[], []];
    candidates.forEach((candidate, c) => {
      const { mesh, i } = candidate;
      const g = mesh.geometry;
      let toeWeight = 0;
      for (let j = 0; j < 4; j++) {
        if (toeBones.has(mesh.skeleton.bones[g.attributes.skinIndex.getComponent(i, j)])) {
          toeWeight += g.attributes.skinWeight.getComponent(i, j);
        }
      }
      regions[toeWeight >= 0.5 ? 1 : 0].push(c);
    });
    for (const region of regions) {
      for (let d = 0; d < 32; d++) {
        const angle = d * Math.PI * 2 / 32;
        const dir = new THREE.Vector3(0, Math.cos(angle), Math.sin(angle));
        let best = -1, bestValue = -Infinity;
        for (const c of region) {
          const value = candidates[c].p.dot(dir);
          if (value > bestValue) { bestValue = value; best = c; }
        }
        if (best >= 0) selected.add(best);
      }
    }
    for (const c of selected) {
      const { mesh, i } = candidates[c];
      const g = mesh.geometry, sk = mesh.skeleton;
      const base = new THREE.Vector3().fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.bindMatrix);
      const influences = [];
      for (let j = 0; j < 4; j++) {
        const w = g.attributes.skinWeight.getComponent(i, j);
        if (!w) continue;
        const bi = g.attributes.skinIndex.getComponent(i, j);
        const bone = sk.bones[bi];
        // Bone inverse matrices can differ between skeletons; key by both.
        const key = sk.uuid + ":" + bi;
        let index = st.boneIndex.get(key);
        if (index === undefined) {
          index = st.bones.length;
          st.boneIndex.set(key, index);
          st.bones.push({ bone, inverse: sk.boneInverses[bi], matrix: new THREE.Matrix4() });
        }
        influences.push({ index, w, p: base.clone().applyMatrix4(sk.boneInverses[bi]) });
      }
      st.samples.push({ side, influences });
    }
  }
  // Express sole samples in normalized foot/toe space to place walking ankles.
  const saved = [];
  for (const name of Object.keys(h.humanBones)) {
    const node = h.getNormalizedBoneNode(name);
    if (node) saved.push([node, node.quaternion.clone(), node.position.clone()]);
  }
  h.resetNormalizedPose();
  hips.position.copy(st.restHips);
  h.update();
  root.updateMatrixWorld(true);
  st.footSamples = { left: [], right: [] };
  for (const side of ["left", "right"]) {
    const toeBones = new Set();
    h.getRawBoneNode(side + "Toes")?.traverse((o) => toeBones.add(o));
    for (const sample of st.samples) {
      if (sample.side !== side) continue;
      st.footSamples[side].push(sample.influences.map((inf) => {
        const bone = st.bones[inf.index].bone;
        const isToe = toeBones.has(bone);
        const target = isToe ? st.legs[side].toes : st.legs[side].foot;
        const point = inf.p.clone().applyMatrix4(bone.matrixWorld);
        target.worldToLocal(point);
        return { isToe, w: inf.w, p: point };
      }));
    }
  }
  for (const [node, q, pos] of saved) {
    node.quaternion.copy(q);
    node.position.copy(pos);
  }
  h.update();
  root.updateMatrixWorld(true);

  egKinBodyStates.set(vrm, st);
  return st;
}

function egKinSoleHeights(st, root) {
  const target = novaRoot || root;
  target.updateMatrixWorld(true);
  const inv = target.matrixWorld.clone().invert();
  for (const b of st.bones) b.matrix.multiplyMatrices(inv, b.bone.matrixWorld);
  const result = { left: Infinity, right: Infinity };
  for (const sample of st.samples) {
    let y = 0;
    for (const inf of sample.influences) {
      const e = st.bones[inf.index].matrix.elements;
      const p = inf.p;
      y += inf.w * (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]);
    }
    if (y < result[sample.side]) result[sample.side] = y;
  }
  return result;
}

function egKinAnkleHeight(st, side, footQ, toeAngle) {
  const leg = st.legs[side];
  const footMatrix = new THREE.Matrix4().makeRotationFromQuaternion(footQ);
  const toeMatrix = footMatrix.clone().multiply(
    new THREE.Matrix4().makeRotationFromQuaternion(egKinQ(toeAngle, 0, 0)).premultiply(
      new THREE.Matrix4().makeTranslation(leg.toes.position.x, leg.toes.position.y, leg.toes.position.z)
    )
  );
  const f = footMatrix.elements, t = toeMatrix.elements;
  let lowest = Infinity;
  for (const sample of st.footSamples[side]) {
    let y = 0;
    for (const inf of sample) {
      const e = inf.isToe ? t : f;
      const p = inf.p;
      y += inf.w * (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]);
    }
    lowest = Math.min(lowest, y);
  }
  return Number.isFinite(lowest) ? -lowest : 0.069;
}

function solveEgKinPlantedLeg(leg, hipPosition, ankle, yaw) {
  const delta = ankle.clone().sub(hipPosition);
  const dir = delta.clone().normalize();
  const { l1, l2 } = leg;
  const dist = THREE.MathUtils.clamp(delta.length(), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.00005);
  const along = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const bend = forward.addScaledVector(dir, -forward.dot(dir)).normalize();
  const knee = dir.clone().multiplyScalar(along).addScaledVector(bend, height);
  const shin = dir.clone().multiplyScalar(dist).sub(knee).normalize();
  const hinge = new THREE.Vector3().crossVectors(bend, dir).normalize();
  return {
    upper: egKinSegmentQ(knee, hinge),
    lower: egKinSegmentQ(shin, hinge),
  };
}

function applyEgKinBody(vrm, root, anim, elapsed, dt, pose) {
  const h = vrm.humanoid;
  if (!h?.getNormalizedBoneNode("hips")) return;
  const st = getEgKinBodyState(vrm, root);
  const walking = anim === "Walk" || anim === "HotWalk" || anim === "ThoughtfulWalk";
  const dancing = anim.includes("Dance");
  const breath = Math.sin(elapsed * 1.9);
  const offset = new THREE.Vector3();
  const rotations = new Map();
  const legOrient = {};
  const footPitch = {};
  const footYaw = {};
  const toePitch = {};

  const add = (name, x = 0, y = 0, z = 0) => {
    const p = pose[name] || [0, 0, 0];
    pose[name] = [p[0] + x, p[1] + y, p[2] + z];
  };

  if (walking) {
    const hot = anim === "HotWalk";
    const thoughtful = anim === "ThoughtfulWalk";
    const spd = hot ? 5.2 : thoughtful ? 3.2 : 4.4;
    // Preserve the existing contralateral arm swing: left leg is forward
    // when -sin(elapsed * spd) is positive.
    const phase = (elapsed * spd + Math.PI / 2) / (Math.PI * 2);
    const cycle = phase * Math.PI * 2;
    const forward = Math.cos(cycle);
    const support = Math.cos(cycle - Math.PI * 0.6);
    const swayAmp = hot ? 0.038 : thoughtful ? 0.014 : 0.022;
    const yaw = -forward * (hot ? 0.115 : thoughtful ? 0.045 : 0.075);
    const roll = support * (hot ? 0.060 : thoughtful ? 0.022 : 0.035);
    pose.hips = [
      0.015 + Math.cos(cycle * 2) * (hot ? 0.025 : 0.012),
      yaw,
      roll,
    ];
    offset.x = support * swayAmp;
    offset.z = hot ? Math.sin(cycle * 2) * 0.012 : Math.sin(cycle * 2) * 0.004;

    pose.spine = [
      (thoughtful ? 0.055 : 0.012) + breath * 0.008,
      -yaw * 0.40,
      -roll * 0.45,
    ];
    pose.chest = [
      (thoughtful ? 0.045 : -0.005) + breath * 0.012,
      -yaw * 0.65,
      -roll * 0.35,
    ];
    pose.upperChest = [breath * 0.010, -yaw * 0.35, -roll * 0.15];
    pose.neck = [
      thoughtful ? 0.10 : -0.01,
      yaw * 0.15 + Math.sin(cycle) * 0.012,
      -roll * 0.08,
    ];
    pose.head = [
      (thoughtful ? 0.055 : 0) + Math.cos(cycle * 2) * 0.012,
      yaw * 0.25 + Math.sin(elapsed * 0.7) * 0.025,
      -roll * 0.10,
    ];

    const hipsQ = egKinQ(...pose.hips);
    const targets = {};
    for (const side of ["left", "right"]) {
      const s = side === "left" ? 1 : -1;
      const p = phase + (side === "left" ? 0 : 0.5);
      const leg = st.legs[side];
      const restHip = st.restHips.clone().add(leg.upper.position);
      const yawLeg = s * (hot ? 0.015 : 0.035);
      footPitch[side] = egKinCurve(EGK_GAIT_FOOT, p) * (thoughtful ? 0.72 : hot ? 1.08 : 1) * EGK_DEG;
      toePitch[side] = egKinCurve(EGK_GAIT_TOES, p) * (thoughtful ? 0.72 : 1) * EGK_DEG;
      footYaw[side] = yawLeg;
      const footQ = egKinQ(footPitch[side], yawLeg, 0, "YXZ");
      const clearance = Math.max(0, egKinCurve(EGK_GAIT_CLEARANCE, p)) * (hot ? 1.12 : thoughtful ? 0.65 : 1);
      const length = hot ? 0.215 : thoughtful ? 0.155 : 0.195;
      targets[side] = new THREE.Vector3(
        restHip.x + s * (hot ? -0.006 : 0.008),
        egKinAnkleHeight(st, side, footQ, toePitch[side]) + clearance,
        restHip.z + egKinCurve(EGK_GAIT_Z, p) * length
      );
      pose[side + "Shoulder"] = [
        0,
        -0.035 * Math.sin(elapsed * spd) * (thoughtful ? 0.6 : 1),
        s * (-0.045 + 0.012 * Math.cos(cycle + (s > 0 ? 0 : Math.PI))) - roll * 0.12,
      ];
    }

    // Set pelvis height from the supporting leg's natural knee flexion.
    const desiredKnee = {};
    const supportedHeight = {};
    const supportWeight = {};
    for (const side of ["left", "right"]) {
      const p = (((phase + (side === "left" ? 0 : 0.5)) % 1) + 1) % 1;
      const leg = st.legs[side];
      let k = egKinCurve(EGK_GAIT_KNEE, p);
      if (thoughtful) k = THREE.MathUtils.lerp(Math.max(5, k * 0.85), k * 0.72, THREE.MathUtils.smoothstep(p, 0.45, 0.65));
      if (hot && p > 0.60) k += 2 * Math.sin(Math.PI * (p - 0.60) / 0.40);
      desiredKnee[side] = k * EGK_DEG;
      const hipOffset = leg.upper.position.clone().applyQuaternion(hipsQ);
      const dx = targets[side].x - (st.restHips.x + offset.x + hipOffset.x);
      const dz = targets[side].z - (st.restHips.z + offset.z + hipOffset.z);
      const dist = Math.sqrt(leg.l1 ** 2 + leg.l2 ** 2 + 2 * leg.l1 * leg.l2 * Math.cos(desiredKnee[side]));
      supportedHeight[side] = targets[side].y + Math.sqrt(Math.max(0.01, dist * dist - dx * dx - dz * dz)) - hipOffset.y;
      // Transfer support smoothly during the double-support intervals.
      const enter = THREE.MathUtils.smoothstep(p, 0, 0.10);
      const leave = 1 - THREE.MathUtils.smoothstep(p, 0.50, 0.60);
      supportWeight[side] = p < 0.60 ? enter * leave : 0;
    }
    // At the exact heel strike the previous foot still carries some weight.
    let wl = supportWeight.left, wr = supportWeight.right;
    if (wl + wr < 1e-6) { wl = 1; wr = 0; }
    let pelvisY = (supportedHeight.left * wl + supportedHeight.right * wr) / (wl + wr);

    for (const side of ["left", "right"]) {
      const leg = st.legs[side];
      const hipOffset = leg.upper.position.clone().applyQuaternion(hipsQ);
      const dx = targets[side].x - (st.restHips.x + offset.x + hipOffset.x);
      const dz = targets[side].z - (st.restHips.z + offset.z + hipOffset.z);
      const p = (((phase + (side === "left" ? 0 : 0.5)) % 1) + 1) % 1;
      const leadWeight = p < 0.60 ? 1 - THREE.MathUtils.smoothstep(p, 0.15, 0.35) : 0;
      const minKnee = THREE.MathUtils.lerp(5 * EGK_DEG, Math.max(5 * EGK_DEG, desiredKnee[side]), leadWeight);
      const reach = Math.sqrt(leg.l1 ** 2 + leg.l2 ** 2 + 2 * leg.l1 * leg.l2 * Math.cos(minKnee));
      const maxY = targets[side].y + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz)) - hipOffset.y;
      const smooth = 0.004;
      const overlap = Math.max(smooth - Math.abs(pelvisY - maxY), 0) / smooth;
      pelvisY = Math.min(pelvisY, maxY) - overlap * overlap * smooth * 0.25;
    }
    offset.y = pelvisY - st.restHips.y;
    const pelvis = st.restHips.clone().add(offset);
    for (const side of ["left", "right"]) {
      const leg = st.legs[side];
      const hipPosition = pelvis.clone().add(leg.upper.position.clone().applyQuaternion(hipsQ));
      const p = (((phase + (side === "left" ? 0 : 0.5)) % 1) + 1) % 1;
      if (p >= 0.60) {
        // Lift the swinging foot enough to produce a natural backward knee bend.
        const dx = targets[side].x - hipPosition.x;
        const dz = targets[side].z - hipPosition.z;
        const k = desiredKnee[side];
        const dist = Math.sqrt(leg.l1 ** 2 + leg.l2 ** 2 + 2 * leg.l1 * leg.l2 * Math.cos(k));
        const desiredY = hipPosition.y - Math.sqrt(Math.max(0.01, dist * dist - dx * dx - dz * dz));
        const u = (p - 0.60) / 0.40;
        const weight = Math.sin(Math.PI * u) ** 2;
        targets[side].y = Math.max(targets[side].y, THREE.MathUtils.lerp(targets[side].y, desiredY, weight));
      }
      legOrient[side] = solveEgKinPlantedLeg(leg, hipPosition, targets[side], footYaw[side]);
    }
  } else {
    let shift = 0;
    let kneeLeft = 4, kneeRight = 4;
    let width = 0.006;
    let pelvisYaw = 0, pelvisRoll = 0, pelvisPitch = 0;

    if (dancing) {
      const bpm = anim === "HipHopDance" ? 5.8 : anim === "BoomDance" ? 6.8 : 5.0;
      const b1 = Math.sin(elapsed * bpm);
      const b2 = Math.cos(elapsed * bpm * 0.5);
      const beat = 0.5 - 0.5 * Math.cos(elapsed * bpm);
      const depth = anim === "HipHopDance" ? 48 : anim === "BoomDance" ? 42 : anim === "AllNightDance" ? 34 : 30;
      const base = anim === "HipHopDance" ? 16 : 12;
      shift = b2 * (anim === "AllNightDance" ? 0.042 : anim === "RhythmicDance" ? 0.036 : 0.028);
      kneeLeft = base + (depth - base) * beat + 4 * (0.5 - 0.5 * b2);
      kneeRight = base + (depth - base) * beat + 4 * (0.5 + 0.5 * b2);
      width = anim === "HipHopDance" ? 0.055 : 0.035;
      pelvisYaw = b2 * (anim === "HipHopDance" ? 0.15 : 0.11);
      pelvisRoll = b2 * 0.055;
      pelvisPitch = 0.025 + beat * (anim === "HipHopDance" ? 0.065 : 0.035);
      offset.z = Math.sin(elapsed * bpm * 0.5) * 0.012 - beat * 0.012;

      pose.spine = [
        (anim === "HipHopDance" ? 0.055 : 0.015) + beat * 0.025,
        -pelvisYaw * 0.45,
        -pelvisRoll * 0.55,
      ];
      pose.chest = [
        0.015 + beat * 0.035 + breath * 0.008,
        -pelvisYaw * 0.65,
        -pelvisRoll * 0.35 + b1 * 0.018,
      ];
      pose.upperChest = [breath * 0.012 + beat * 0.015, -pelvisYaw * 0.25, -pelvisRoll * 0.15];
      pose.neck = [-beat * 0.025, pelvisYaw * 0.20, -pelvisRoll * 0.10];
      pose.head = [
        beat * (anim === "BoomDance" ? 0.075 : 0.045) - 0.015,
        pelvisYaw * 0.35,
        b2 * 0.035,
      ];
      for (const side of ["left", "right"]) {
        const s = side === "left" ? 1 : -1;
        pose[side + "Shoulder"] = [
          0.015 * b1 * s,
          s * 0.045 * b2,
          s * (-0.035 + 0.035 * (0.5 + 0.5 * b1 * s)),
        ];
      }
    } else {
      const rate = anim === "StandClap" ? 1.15 : anim.startsWith("Talk") ? 0.95 : 0.75;
      const phaseOffset = anim === "Wave" ? 0.6 : anim === "TalkLeftHand" ? 1.1 : anim === "TalkRightHand" ? -1.1 : 0;
      const w = Math.sin(elapsed * rate + phaseOffset);
      const leftWeight = 0.5 + 0.5 * w;
      const rightWeight = 1 - leftWeight;
      shift = w * (anim === "TalkPassionate" ? 0.022 : 0.018);
      kneeLeft = 3.0 + 2.5 * rightWeight;
      kneeRight = 3.0 + 2.5 * leftWeight;
      pelvisYaw = w * 0.025;
      pelvisRoll = w * 0.012;
      pelvisPitch = 0.008 + Math.sin(elapsed * 1.1) * 0.006;
      offset.z = Math.sin(elapsed * 0.63) * 0.004;

      const gesture = anim === "TalkPassionate" ? 1.5 : anim.startsWith("Talk") ? 1.15 : 1;
      add("spine", 0.004 * Math.sin(elapsed * 1.3), -pelvisYaw * 0.45, -pelvisRoll * 0.45);
      add("chest", breath * 0.006, Math.sin(elapsed * 0.8) * 0.012 * gesture - pelvisYaw * 0.35, -pelvisRoll * 0.35);
      pose.upperChest = [breath * 0.014, Math.sin(elapsed * 0.8 + 0.4) * 0.012 * gesture, -pelvisRoll * 0.12];
      add("neck", breath * 0.008, Math.sin(elapsed * 0.55) * 0.012, -pelvisRoll * 0.10);
      add("head", 0, 0, -pelvisRoll * 0.12);
      for (const side of ["left", "right"]) {
        const s = side === "left" ? 1 : -1;
        const active = (side === "left" && (anim === "TalkOpen" || anim === "TalkPassionate" || anim === "TalkLeftHand")) ||
          (side === "right" && (anim === "TalkOpen" || anim === "TalkPassionate" || anim === "TalkRightHand" || anim === "Wave"));
        const clap = anim === "StandClap" ? 0.5 - 0.5 * Math.cos(elapsed * 7.5) : 0;
        const protract = active ? 0.035 + 0.018 * Math.sin(elapsed * 2.7 + (s > 0 ? 0 : 1.25)) :
          anim === "StandClap" ? 0.035 + clap * 0.025 : 0.008 * Math.sin(elapsed * 0.9 + s);
        add(side + "Shoulder",
          0.008 * Math.sin(elapsed * 1.2 + s),
          -s * protract,
          s * (0.012 * breath + (active ? 0.018 * Math.sin(elapsed * 3.4 + s) : 0)) - pelvisRoll * 0.15);
      }
    }

    offset.x = shift;
    pose.hips = [pelvisPitch, pelvisYaw, pelvisRoll];
    let hipsQ = egKinQ(...pose.hips);

    // Determine pelvis height from the desired knee flexion of both legs.
    // Both ankles remain at their neutral height, keeping the soles flat.
    const targets = {};
    let hipHeight = 0;
    for (const side of ["left", "right"]) {
      const s = side === "left" ? 1 : -1;
      const leg = st.legs[side];
      const restHip = st.restHips.clone().add(leg.upper.position);
      const ankle = new THREE.Vector3(
        restHip.x + s * width,
        restHip.y - leg.l1 - leg.l2,
        restHip.z + (dancing ? 0 : s * 0.006)
      );
      targets[side] = ankle;
      const hipOffset = leg.upper.position.clone().applyQuaternion(hipsQ);
      const dx = ankle.x - (st.restHips.x + offset.x + hipOffset.x);
      const dz = ankle.z - (st.restHips.z + offset.z + hipOffset.z);
      const k = (side === "left" ? kneeLeft : kneeRight) * EGK_DEG;
      const dist = Math.sqrt(leg.l1 * leg.l1 + leg.l2 * leg.l2 + 2 * leg.l1 * leg.l2 * Math.cos(k));
      const vertical = Math.sqrt(Math.max(0.01, dist * dist - dx * dx - dz * dz));
      hipHeight += (ankle.y + vertical - hipOffset.y) * 0.5;
    }
    if (!dancing) {
      // Match each standing leg to its desired flexion by adjusting pelvic roll.
      for (let iteration = 0; iteration < 3; iteration++) {
        const heights = {};
        for (const side of ["left", "right"]) {
          const leg = st.legs[side];
          const ankle = targets[side];
          const hipOffset = leg.upper.position.clone().applyQuaternion(hipsQ);
          const dx = ankle.x - (st.restHips.x + offset.x + hipOffset.x);
          const dz = ankle.z - (st.restHips.z + offset.z + hipOffset.z);
          const k = (side === "left" ? kneeLeft : kneeRight) * EGK_DEG;
          const dist = Math.sqrt(leg.l1 ** 2 + leg.l2 ** 2 + 2 * leg.l1 * leg.l2 * Math.cos(k));
          heights[side] = ankle.y + Math.sqrt(Math.max(0.01, dist * dist - dx * dx - dz * dz)) - hipOffset.y;
        }
        const separation = st.legs.left.upper.position.x - st.legs.right.upper.position.x;
        pelvisRoll = THREE.MathUtils.clamp(pelvisRoll + (heights.left - heights.right) / separation, -0.06, 0.06);
        pose.hips = [pelvisPitch, pelvisYaw, pelvisRoll];
        hipsQ = egKinQ(...pose.hips);
        hipHeight = (heights.left + heights.right) * 0.5;
      }
      // Recompute the final height after the last roll adjustment.
      hipHeight = 0;
      for (const side of ["left", "right"]) {
        const leg = st.legs[side];
        const ankle = targets[side];
        const hipOffset = leg.upper.position.clone().applyQuaternion(hipsQ);
        const dx = ankle.x - (st.restHips.x + offset.x + hipOffset.x);
        const dz = ankle.z - (st.restHips.z + offset.z + hipOffset.z);
        const k = (side === "left" ? kneeLeft : kneeRight) * EGK_DEG;
        const dist = Math.sqrt(leg.l1 ** 2 + leg.l2 ** 2 + 2 * leg.l1 * leg.l2 * Math.cos(k));
        hipHeight += (ankle.y + Math.sqrt(Math.max(0.01, dist * dist - dx * dx - dz * dz)) - hipOffset.y) * 0.5;
      }
    }
    offset.y = hipHeight - st.restHips.y;
    const pelvis = st.restHips.clone().add(offset);
    for (const side of ["left", "right"]) {
      const s = side === "left" ? 1 : -1;
      const leg = st.legs[side];
      const hipPosition = pelvis.clone().add(leg.upper.position.clone().applyQuaternion(hipsQ));
      const yaw = s * (dancing ? 0.10 : 0.025);
      legOrient[side] = solveEgKinPlantedLeg(leg, hipPosition, targets[side], yaw);
      footPitch[side] = 0;
      footYaw[side] = yaw * 0.5;
      // Very small toe relaxation; the sole itself remains flat.
      toePitch[side] = dancing
        ? -0.025 * (0.5 + 0.5 * Math.sin(elapsed * 2.5 + s))
        : -0.008 * (0.5 + 0.5 * Math.sin(elapsed * 0.9 + s));
    }
  }

  const hipsQ = egKinQ(...pose.hips);
  for (const side of ["left", "right"]) {
    const leg = legOrient[side];
    rotations.set(side + "UpperLeg", hipsQ.clone().invert().multiply(leg.upper));
    const knee = leg.upper.clone().invert().multiply(leg.lower);
    // The knee is a single hinge and can only flex backward.
    const kneeEuler = new THREE.Euler().setFromQuaternion(knee, "XYZ");
    rotations.set(side + "LowerLeg", egKinQ(THREE.MathUtils.clamp(kneeEuler.x, 0, 2.35), 0, 0));
    const desiredFoot = egKinQ(footPitch[side], footYaw[side], 0, "YXZ");
    rotations.set(side + "Foot", leg.lower.clone().invert().multiply(desiredFoot));
    rotations.set(side + "Toes", egKinQ(toePitch[side], 0, 0));
  }

  // Subtle gaze and jaw motion; speech remains driven by facial expressions.
  const talking = anim.startsWith("Talk") || faceIsSpeaking();
  const manualGaze = facePrefs.gaze !== "auto";
  const gazeX = manualGaze ? 0 : Math.sin(elapsed * 0.61) * 0.045 + Math.sin(elapsed * 1.37) * 0.015;
  const gazeY = manualGaze ? 0 : (anim === "ThoughtfulWalk" ? 0.035 : 0) + Math.sin(elapsed * 0.83) * 0.025;
  pose.leftEye = [gazeY, gazeX, 0];
  pose.rightEye = [gazeY, gazeX, 0];
  pose.jaw = [talking ? 0.012 * (0.5 + 0.5 * Math.sin(elapsed * 11.5)) :
    0.003 * (0.5 + 0.5 * breath), 0, 0];

  for (const [name, rot] of Object.entries(pose)) {
    if (/(UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot|Toes)$/.test(name)) continue;
    rotations.set(name, egKinQ(rot[0], rot[1], rot[2]));
  }

  // Animate at the authored speed within a clip, blending only across clips.
  // A continuous low-pass filter would attenuate and delay fast gait phases.
  const reset = vrmAnimState.boneEulers.get("__egKinBody") !== st.marker || st.anim === null || dt >= 1;
  if (reset) {
    st.blend = 1;
    st.from = null;
  } else if (st.anim !== anim) {
    st.from = new Map([...st.current].map(([k, q]) => [k, q.clone()]));
    st.fromOffset.copy(st.offset);
    st.blend = 0;
  }
  if (st.blend < 1) {
    st.blend = Math.min(1, st.blend + Math.max(0, dt) / 0.32);
  }
  const blend = st.blend * st.blend * (3 - 2 * st.blend);
  for (const [name, q] of rotations) {
    const node = h.getNormalizedBoneNode(name);
    if (!node) continue;
    const out = q.clone();
    if (st.from && blend < 1 && st.from.has(name)) out.copy(st.from.get(name)).slerp(q, blend);
    node.quaternion.copy(out);
    st.current.set(name, out);
  }
  st.offset.copy(offset);
  if (st.from && blend < 1) st.offset.lerpVectors(st.fromOffset, offset, blend);
  const hips = h.getNormalizedBoneNode("hips");
  hips.position.copy(st.restHips).add(st.offset);
  st.anim = anim;
  vrmAnimState.boneEulers.set("__egKinBody", st.marker);
}

function groundEgKinBody(vrm, root) {
  const st = egKinBodyStates.get(vrm);
  if (!st || !st.samples.length) return;
  const hips = vrm.humanoid.getNormalizedBoneNode("hips");
  const heights = egKinSoleHeights(st, root);
  const lowest = Math.min(heights.left, heights.right);
  if (!Number.isFinite(lowest)) return;
  const target = novaRoot || root;
  // Convert the vertical correction into the normalized hip parent's space.
  const worldA = target.localToWorld(new THREE.Vector3(0, 0, 0));
  const worldB = target.localToWorld(new THREE.Vector3(0, -lowest, 0));
  const parent = hips.parent;
  const a = parent.worldToLocal(worldA);
  const b = parent.worldToLocal(worldB);
  hips.position.add(b.sub(a));
  vrm.humanoid.update();
  root.updateMatrixWorld(true);
}

// ---------- Face Expressions: all 32 VRM expressions ----------
const FACE_MOODS = {
  auto: "Auto (Alive)",
  happy: "Happy", smile_big: "Big Smile", smile_soft: "Soft Smile", laugh: "Laugh",
  flirty: "Flirty", wink: "Wink L", wink_right: "Wink R", shy: "Shy", teasing: "Teasing",
  kiss: "Kiss", pucker: "Pucker", pout: "Pout", lip_bite: "Lip Bite",
  surprised: "Surprised", relaxed: "Relaxed", sleepy: "Sleepy", pleasure: "Pleasure",
  sad: "Sad", angry: "Angry", neutral: "Neutral",
};
const FACE_VOWELS = ["aa", "ee", "ih", "oh", "ou"];
const FACE_LOOKS = ["lookLeft", "lookRight", "lookUp", "lookDown"];
const FACE_BLINKS = ["blink", "blinkLeft", "blinkRight"];
const FACE_ALL = [
  ...Object.keys(FACE_MOODS).filter((k) => k !== "auto"),
  ...FACE_VOWELS, ...FACE_LOOKS, ...FACE_BLINKS,
];
const FACE_CLOSED_EYES = { wink: 1, wink_right: 1, kiss: 1, sleepy: 1, pleasure: 1, laugh: 0.65 };
const FACE_MOUTH = {
  kiss: 0.85, pucker: 0.9, pout: 0.7, lip_bite: 0.85, laugh: 0.55,
  smile_big: 0.45, surprised: 0.45, teasing: 0.45, happy: 0.3,
  smile_soft: 0.2, flirty: 0.2, shy: 0.15, relaxed: 0.1,
  wink: 0.1, wink_right: 0.1, sleepy: 0.1, pleasure: 0.25,
  sad: 0.3, angry: 0.3, neutral: 0,
};
const FACE_STORAGE_KEY = "nova-quest3-face-expressions-v1";
const faceClamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, Number.isFinite(x) ? x : 0));
const faceZeros = () => Object.fromEntries(FACE_ALL.map((k) => [k, 0]));
const facePrefs = { mode: "auto", intensity: 85, gaze: "auto" };
try {
  const saved = JSON.parse(localStorage.getItem(FACE_STORAGE_KEY) || "null");
  if (saved && typeof saved === "object") {
    if (typeof saved.mode === "string" && Object.prototype.hasOwnProperty.call(FACE_MOODS, saved.mode)) facePrefs.mode = saved.mode;
    if (typeof saved.intensity === "number" && Number.isFinite(saved.intensity)) facePrefs.intensity = faceClamp(saved.intensity, 25, 100);
    if (["auto", "center", "lookLeft", "lookRight", "lookUp", "lookDown"].includes(saved.gaze)) facePrefs.gaze = saved.gaze;
  }
} catch { /* Storage may be unavailable. */ }

const face = {
  time: 0, moods: faceZeros(), gaze: faceZeros(), vowels: faceZeros(),
  talk: 0, talkTime: 0, blinkTimer: 2.2, blinkPhase: -1, blinkType: "blink",
  speech: null, output: faceZeros(), context: "idle", uiKey: "",
};
const faceConfigured = new WeakSet();

function faceSave() {
  try { localStorage.setItem(FACE_STORAGE_KEY, JSON.stringify(facePrefs)); }
  catch { /* Face controls remain usable without storage. */ }
}

function facePulse(t, start, duration) {
  if (t <= start || t >= start + duration) return 0;
  const p = (t - start) / duration;
  const edge = Math.min(1, p / 0.25, (1 - p) / 0.25);
  return edge * edge * (3 - 2 * edge);
}

function faceMix(a, b, w) {
  if (w <= 0) return a;
  if (w >= 1) return { ...b };
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = (a[k] || 0) * (1 - w) + (b[k] || 0) * w;
  return out;
}

function faceIsSpeaking() {
  if (typeof monitor !== "undefined" && monitor.present.phase === "speaking") return true;
  const s = face.speech;
  if (!s) return false;
  const synth = window.speechSynthesis;
  const now = performance.now();
  if (s.paused) return false;
  if (s.active) {
    // Recover if a browser drops the end event.
    if (synth && !synth.speaking && !synth.pending && now - s.started > 1000) {
      face.speech = null;
      return false;
    }
    return true;
  }
  if (synth?.speaking && now - s.created > 250) return true;
  if (synth && !synth.speaking && !synth.pending && now - s.created > 2000) face.speech = null;
  return false;
}

function faceContext(anim) {
  if (typeof nav !== "undefined") {
    if (nav.furniture && nav.weight > 0.35) {
      if (nav.furniture !== "bed") return "sit";
      // Sitting on the bed edge is relaxed; only lying down is sleepy.
      return bedSeq.active && bedSeq.stage === "lie" ? "bed" : bedSeq.active ? "sit" : "bed";
    }
    if (nav.phase === "walk") return anim === "HotWalk" || anim === "ThoughtfulWalk" ? anim : "walk";
  }
  if (anim === "SitRelaxed" || anim === "SitChair") return "sit";
  if (anim === "LieDown") return "bed";
  if (anim === "Wave" || anim === "StandClap" || anim.includes("Dance")) return "lively";
  if (anim === "HotWalk" || anim === "ThoughtfulWalk") return anim;
  if (anim.includes("Walk")) return "walk";
  return "idle";
}

function faceAutoMood(context, t) {
  const micro = Math.sin(t * 0.83) * 0.035 + Math.sin(t * 1.71 + 0.6) * 0.02;
  let mood;
  if (context === "lively") {
    mood = { happy: 0.75 + micro * 0.5, smile_big: 0.5 + micro * 0.5 };
    const cycle = t % 12;
    mood = faceMix(mood, { wink: 0.8, smile_soft: 0.12 }, facePulse(cycle, 4.5, 0.9));
    mood = faceMix(mood, { wink_right: 0.8, smile_soft: 0.12 }, facePulse(cycle, 10.5, 0.9));
  } else if (context === "HotWalk") {
    mood = { smile_soft: 0.62 + micro, flirty: 0.28 };
  } else if (context === "ThoughtfulWalk") {
    mood = { smile_soft: 0.32 + micro, relaxed: 0.48 };
  } else if (context === "walk") {
    mood = { smile_soft: 0.62 + micro, relaxed: 0.12 };
  } else if (context === "sit") {
    mood = { relaxed: 0.42 + micro * 0.5, smile_soft: 0.48 + micro };
  } else if (context === "bed") {
    mood = { sleepy: 0.68 + micro * 0.5, relaxed: 0.22, smile_soft: 0.12 };
  } else {
    mood = { smile_soft: 0.55 + micro };
    const cycle = t % 18;
    mood = faceMix(mood, { relaxed: 0.48, smile_soft: 0.3 }, facePulse(cycle, 5, 3));
    mood = faceMix(mood, { flirty: 0.42, smile_soft: 0.3 }, facePulse(cycle, 12, 2.8));
  }
  return mood;
}

function faceLerp(current, key, target, alpha) {
  const from = Number.isFinite(current[key]) ? current[key] : 0;
  let value = from + (faceClamp(target) - from) * alpha;
  if (Math.abs(value - target) < 0.0005) value = faceClamp(target);
  current[key] = faceClamp(value);
}

function faceBlink(type = "blink") {
  if (!FACE_BLINKS.includes(type)) return;
  face.blinkType = type;
  face.blinkPhase = 0;
}

function updateFaceExpressions(vrmObj, anim, dt) {
  const em = vrmObj?.expressionManager;
  if (!em) return;
  dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  if (!faceConfigured.has(em)) {
    // Blink conflicts are handled here, including combinations of expressions.
    for (const name of FACE_ALL) {
      const e = em.expressionMap?.[name];
      if (e) e.overrideBlink = "none";
    }
    faceConfigured.add(em);
  }
  face.time += dt;
  const t = face.time;
  const intensity = facePrefs.intensity / 100;
  const autoScale = intensity / 0.85;
  const speaking = faceIsSpeaking();
  const talking = anim.startsWith("Talk") || speaking;
  const context = faceContext(anim);
  face.context = context;

  let target;
  const presenting = monitor.present.phase === "speaking";
  if (facePrefs.mode === "auto" || presenting) {
    target = faceAutoMood(context, t);
    if (talking) {
      const cycle = face.talkTime % 9;
      let talkMood = { smile_soft: 0.58 + Math.sin(t * 1.3) * 0.04 };
      if (presenting) talkMood = { happy: 0.48 + Math.sin(t * 1.3) * 0.06, smile_soft: 0.25 };
      talkMood = faceMix(talkMood, { happy: 0.65 }, facePulse(cycle, 2.0, 2.2));
      talkMood = faceMix(talkMood, { surprised: 0.48 }, facePulse(cycle, 5.5, 1.4));
      target = talkMood;
    }
    for (const k of Object.keys(target)) target[k] = faceClamp(target[k] * autoScale);
    // Keep combined auto expressions within a natural deformation range.
    const sum = Object.values(target).reduce((a, b) => a + b, 0);
    if (sum > 1.3) for (const k of Object.keys(target)) target[k] *= 1.3 / sum;
  } else {
    target = { [facePrefs.mode]: intensity };
  }

  const alpha = 1 - Math.exp(-9 * dt);
  face.talk += ((talking ? 1 : 0) - face.talk) * (1 - Math.exp(-14 * dt));
  if (face.talk < 0.0005 && !talking) face.talk = 0;

  const vowelTarget = faceZeros();
  if (talking) {
    face.talkTime += dt;
    const syllable = 0.18;
    const index = Math.floor(face.talkTime / syllable);
    const p = (face.talkTime % syllable) / syllable;
    const vowel = FACE_VOWELS[index % FACE_VOWELS.length];
    // Brief pauses between phrases make the speech cadence natural.
    const phrase = index % 20;
    const pause = phrase === 19;
    const envelope = Math.pow(Math.sin(Math.PI * p), 0.65);
    const strength = 0.72 * (0.65 + 0.35 * autoScale);
    vowelTarget[vowel] = pause ? 0 : faceClamp(envelope * strength, 0, 0.9);
  }
  const vowelAlpha = 1 - Math.exp(-38 * dt);
  for (const k of FACE_VOWELS) faceLerp(face.vowels, k, vowelTarget[k], vowelAlpha);

  for (const k of Object.keys(FACE_MOODS)) {
    if (k !== "auto") faceLerp(face.moods, k, target[k] || 0, alpha);
  }

  const out = faceZeros();
  const mouthActivity = FACE_VOWELS.reduce((a, k) => a + face.vowels[k], 0);
  const articulation = face.talk * Math.min(1, 0.35 + mouthActivity * 1.5);
  for (const k of Object.keys(FACE_MOODS)) {
    if (k === "auto") continue;
    out[k] = face.moods[k] * (1 - articulation * (FACE_MOUTH[k] || 0));
  }
  for (const k of FACE_VOWELS) out[k] = face.vowels[k];

  // Gaze: hold a glance briefly, then return to center.
  const gazeTarget = faceZeros();
  if (facePrefs.gaze === "auto") {
    const cycle = t % 11;
    let strength = context === "bed" ? 0.18 : 0.65;
    gazeTarget.lookLeft = facePulse(cycle, 1.5, 1.5) * strength;
    gazeTarget.lookRight = facePulse(cycle, 4.5, 1.5) * strength;
    gazeTarget.lookUp = facePulse(cycle, 7.5, 1.3) * strength * 0.75;
    if (facePrefs.mode === "shy" || context === "ThoughtfulWalk") {
      gazeTarget.lookDown = facePulse(cycle, 9.2, 1.3) * 0.4;
    }
  } else if (facePrefs.gaze !== "center") {
    gazeTarget[facePrefs.gaze] = 1;
  }
  for (const k of FACE_LOOKS) {
    faceLerp(face.gaze, k, gazeTarget[k], 1 - Math.exp(-12 * dt));
    out[k] = face.gaze[k];
  }

  // Suppress blinks while either wink or a closed-eye expression is active.
  let suppression = 0;
  for (const [k, weight] of Object.entries(FACE_CLOSED_EYES)) {
    const amount = face.moods[k];
    if (k === "wink" || k === "wink_right" || k === "sleepy" || k === "kiss") {
      suppression = Math.max(suppression, Math.min(1, amount / 0.12));
    } else {
      suppression = Math.max(suppression, Math.min(1, amount * weight / 0.5));
    }
  }

  if (face.blinkPhase < 0) {
    face.blinkTimer -= dt;
    if (face.blinkTimer <= 0) faceBlink("blink");
  }
  let blinkValue = 0;
  if (face.blinkPhase >= 0) {
    face.blinkPhase += dt / 0.18;
    if (face.blinkPhase >= 1) {
      face.blinkPhase = -1;
      face.blinkTimer = 2.6 + Math.random() * 3.0;
    } else {
      blinkValue = Math.sin(face.blinkPhase * Math.PI);
    }
  }
  if (suppression >= 0.999) {
    blinkValue = 0;
    if (face.blinkPhase >= 0) {
      face.blinkPhase = -1;
      face.blinkTimer = 2.6 + Math.random() * 3.0;
    }
  }
  out[face.blinkType] = blinkValue * (1 - suppression);

  for (const k of FACE_ALL) {
    const value = faceClamp(out[k]);
    face.output[k] = value;
    if (em.expressionMap ? em.expressionMap[k] : em.getExpression?.(k)) em.setValue(k, value);
  }
}

function faceSyncUI() {
  const section = document.getElementById("face-expressions");
  if (!section) return;
  const unsupported = state.avatarId === "meshy_b1";
  const key = [facePrefs.mode, facePrefs.intensity, facePrefs.gaze, unsupported].join("|");
  if (key === face.uiKey) return;
  face.uiKey = key;
  document.getElementById("face-expression-status").textContent = unsupported ? "Unavailable" : FACE_MOODS[facePrefs.mode];
  document.getElementById("face-expression-note").hidden = !unsupported;
  section.querySelectorAll("[data-face-expression]").forEach((b) => {
    const active = b.dataset.faceExpression === facePrefs.mode;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  section.querySelectorAll("[data-face-gaze]").forEach((b) => {
    const active = b.dataset.faceGaze === facePrefs.gaze;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  section.querySelectorAll("button, input").forEach((el) => { el.disabled = unsupported; });
  document.getElementById("face-intensity").value = String(facePrefs.intensity);
  document.getElementById("face-intensity-val").textContent = Math.round(facePrefs.intensity) + "%";
}

function faceSetMode(mode) {
  if (!Object.prototype.hasOwnProperty.call(FACE_MOODS, mode)) return;
  facePrefs.mode = mode;
  faceSave(); faceSyncUI();
}
function faceSetIntensity(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return;
  facePrefs.intensity = faceClamp(n, 25, 100);
  faceSave(); faceSyncUI();
}
function faceSetGaze(gaze) {
  if (!["auto", "center", ...FACE_LOOKS].includes(gaze)) return;
  facePrefs.gaze = gaze;
  faceSave(); faceSyncUI();
}

(() => {
  const section = document.getElementById("face-expressions");
  if (!section) return;
  const grid = document.getElementById("face-expression-grid");
  for (const [name, label] of Object.entries(FACE_MOODS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.faceExpression = name;
    b.textContent = label;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => faceSetMode(name));
    grid.appendChild(b);
  }
  section.querySelectorAll("[data-face-gaze]").forEach((b) => {
    b.addEventListener("click", () => faceSetGaze(b.dataset.faceGaze));
  });
  section.querySelectorAll("[data-face-blink]").forEach((b) => {
    b.addEventListener("click", () => faceBlink(b.dataset.faceBlink));
  });
  const slider = document.getElementById("face-intensity");
  slider.addEventListener("input", () => faceSetIntensity(slider.value));
  for (const type of ["pointerdown", "touchstart", "wheel"]) {
    section.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
  }
  faceSyncUI();
})();

function updateEgKinVrm(dt, elapsed, vrmObj = egkinVrm, rootObj = egkinRoot) {
  if (!vrmObj || !rootObj || !rootObj.visible) return;
  const anim = state.currentAnim || "Idle";

  // Natural relaxed standing baseline (VRM 1.0 normalized space: +Z forward, +Y up, +X left)
  const breath = Math.sin(elapsed * 1.9);
  const sway = Math.sin(elapsed * 0.85);

  const pose = {
    hips: [0, sway * 0.025, sway * 0.015],
    spine: [breath * 0.018, 0, -sway * 0.012],
    chest: [breath * 0.022, sway * 0.02, 0],
    neck: [Math.sin(elapsed * 0.65) * 0.03, Math.sin(elapsed * 0.45) * 0.055, 0],
    head: [Math.sin(elapsed * 0.7 + 0.5) * 0.025, Math.sin(elapsed * 0.5) * 0.06, Math.sin(elapsed * 0.4) * 0.02],
    leftShoulder: [0, 0, -0.05],
    rightShoulder: [0, 0, 0.05],
    leftUpperArm: [0.05, 0.04, -1.36 + breath * 0.02],
    rightUpperArm: [0.05, -0.04, 1.36 - breath * 0.02],
    leftLowerArm: [0, -0.22, -0.06],
    rightLowerArm: [0, 0.22, 0.06],
    leftHand: [0, 0, -0.04],
    rightHand: [0, 0, 0.04],
    leftUpperLeg: [0.02, 0.03, -0.025],
    rightUpperLeg: [-0.02, -0.03, 0.025],
    leftLowerLeg: [-0.03, 0, 0],
    rightLowerLeg: [-0.03, 0, 0],
  };

  if (anim === "Wave") {
    const w = Math.sin(elapsed * 6.5);
    pose.rightShoulder = [0, 0, -0.15];
    pose.rightUpperArm = [-0.25, 0.15, -0.65];
    pose.rightLowerArm = [0.2, 0.35, -0.95 + w * 0.35];
    pose.rightHand = [0, 0, w * 0.22];
    pose.head = [-0.03, -0.08, 0.06 + w * 0.03];
    pose.chest = [0.02, -0.05, 0.03];
  } else if (anim.startsWith("Talk")) {
    const g1 = Math.sin(elapsed * 3.4);
    const g2 = Math.cos(elapsed * 2.7);
    const intensity = anim === "TalkPassionate" ? 1.35 : 1.0;
    const useL = anim !== "TalkRightHand";
    const useR = anim !== "TalkLeftHand";
    if (useL) {
      pose.leftUpperArm = [-0.35 - g1 * 0.14 * intensity, 0.2, -0.95 + g2 * 0.12];
      pose.leftLowerArm = [0.15, -0.85 - g1 * 0.25 * intensity, 0.15];
    }
    if (useR) {
      pose.rightUpperArm = [-0.35 + g2 * 0.14 * intensity, -0.2, 0.95 - g1 * 0.12];
      pose.rightLowerArm = [0.15, 0.85 + g2 * 0.25 * intensity, -0.15];
    }
    pose.head = [Math.sin(elapsed * 2.6) * 0.07, Math.sin(elapsed * 1.4) * 0.12, g1 * 0.04];
    pose.chest = [0.04, g2 * 0.05, 0];
  } else if (anim === "Walk" || anim === "HotWalk" || anim === "ThoughtfulWalk") {
    const spd = anim === "HotWalk" ? 5.2 : anim === "ThoughtfulWalk" ? 3.2 : 4.4;
    const s = Math.sin(elapsed * spd);
    const c = Math.cos(elapsed * spd);
    const hipSwing = anim === "HotWalk" ? 0.11 : 0.05;
    pose.hips = [0, s * hipSwing, s * hipSwing * 0.6];
    pose.chest = [anim === "ThoughtfulWalk" ? 0.06 : 0.02, -s * 0.08, -s * 0.03];
    pose.leftUpperLeg = [s * 0.34, 0, -0.02];
    pose.rightUpperLeg = [-s * 0.34, 0, 0.02];
    pose.leftLowerLeg = [Math.max(0, -c) * 0.55 + 0.06, 0, 0];
    pose.rightLowerLeg = [Math.max(0, c) * 0.55 + 0.06, 0, 0];
    pose.leftUpperArm = [-s * 0.28, 0.05, -1.2];
    pose.rightUpperArm = [s * 0.28, -0.05, 1.2];
    pose.leftLowerArm = [0, -0.28 - Math.max(0, -s) * 0.2, 0];
    pose.rightLowerArm = [0, 0.28 + Math.max(0, s) * 0.2, 0];
  } else if (anim === "StandClap") {
    const cl = Math.abs(Math.sin(elapsed * 7.5));
    pose.leftUpperArm = [-0.52, 0.38 - cl * 0.14, -0.82];
    pose.rightUpperArm = [-0.52, -0.38 + cl * 0.14, 0.82];
    pose.leftLowerArm = [0.1, -1.15 + cl * 0.25, 0.2];
    pose.rightLowerArm = [0.1, 1.15 - cl * 0.25, -0.2];
    pose.chest = [0.03 + cl * 0.03, 0, 0];
    pose.head = [cl * 0.05, Math.sin(elapsed * 2.0) * 0.08, 0];
  } else if (anim.includes("Dance")) {
    const bpm = anim === "HipHopDance" ? 5.8 : anim === "BoomDance" ? 6.8 : 5.0;
    const b1 = Math.sin(elapsed * bpm);
    const b2 = Math.cos(elapsed * bpm * 0.5);
    pose.hips = [Math.abs(b1) * 0.06, b2 * 0.18, b1 * 0.1];
    pose.spine = [-b1 * 0.05, -b2 * 0.1, -b1 * 0.06];
    pose.chest = [0.05 + b1 * 0.06, b2 * 0.14, b1 * 0.08];
    pose.head = [b1 * 0.08, b2 * 0.15, b1 * 0.07];
    pose.leftUpperArm = [-0.4 + b1 * 0.45, 0.25, -0.75 + b2 * 0.45];
    pose.rightUpperArm = [-0.4 - b1 * 0.45, -0.25, 0.75 + b2 * 0.45];
    pose.leftLowerArm = [0.15, -0.8 - b2 * 0.45, 0.2];
    pose.rightLowerArm = [0.15, 0.8 + b2 * 0.45, -0.2];
    pose.leftUpperLeg = [b1 * 0.18, 0.05, -0.06];
    pose.rightUpperLeg = [-b1 * 0.18, -0.05, 0.06];
    pose.leftLowerLeg = [Math.abs(b1) * 0.22 + 0.05, 0, 0];
    pose.rightLowerLeg = [Math.abs(b2) * 0.22 + 0.05, 0, 0];
  }

  applyEgKinBody(vrmObj, rootObj, anim, elapsed, dt, pose);
  applyEgKinArmsAndHands(vrmObj, rootObj, anim, elapsed, dt);

  // Facial expressions + natural auto-blinking
  updateFaceExpressions(vrmObj, anim, dt);

  vrmObj.update(dt);
  groundEgKinBody(vrmObj, rootObj);
  navApplyVrmPose(vrmObj, rootObj, dt, elapsed);
  updateEgKinHair(vrmObj, rootObj, anim, elapsed, dt);
}

function avatarFamily(id) {
  if (id === "meshy_b1") return "meshy";
  if (id === "bra_bikini") return "bikini";
  return "base";
}

function registerAvatarGrabbables(root) {
  root.traverse((child) => {
    if (child.isMesh) {
      child.userData.grabbablePropKey = "nova";
      if (!grabbableMeshes.includes(child)) grabbableMeshes.push(child);
    }
  });
}

// Dispose only resources owned by this avatar. Hologram and environment
// resources are shared across avatars and must remain alive.
function disposeVrm(vrm, root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const skeletons = new Set();
  const removed = new Set();
  const addMaterial = (m) => {
    if (!m) return;
    if (Array.isArray(m)) { m.forEach(addMaterial); return; }
    if (m !== holoNovaMaterial) materials.add(m);
  };
  root.traverse((child) => {
    removed.add(child);
    if (child.geometry) geometries.add(child.geometry);
    if (child.skeleton) skeletons.add(child.skeleton);
    addMaterial(child.material);
    addMaterial(child.userData.origMaterial);
    if (child.userData.hairAuxMaterials) child.userData.hairAuxMaterials.forEach(addMaterial);
    if (child.userData.sourceMaterials) addMaterial(child.userData.sourceMaterials);
  });
  for (const m of materials) {
    for (const value of Object.values(m)) {
      if (value && value.isTexture) textures.add(value);
    }
    if (m.userData?.blackOrig?.map) textures.add(m.userData.blackOrig.map);
    if (m.uniforms) {
      for (const u of Object.values(m.uniforms)) {
        if (u?.value?.isTexture) textures.add(u.value);
      }
    }
  }
  root.removeFromParent();
  for (let i = grabbableMeshes.length - 1; i >= 0; i--) {
    if (removed.has(grabbableMeshes[i])) grabbableMeshes.splice(i, 1);
  }
  for (const g of geometries) g.dispose();
  for (const sk of skeletons) sk.dispose();
  const bitmaps = new Set();
  for (const t of textures) {
    if (t === scene.environment || t === holoScanTex) continue;
    t.dispose();
    const img = t.image;
    if (typeof ImageBitmap !== "undefined" && img instanceof ImageBitmap) bitmaps.add(img);
  }
  for (const bitmap of bitmaps) bitmap.close();
  for (const m of materials) {
    if (m.userData) delete m.userData.blackOrig;
    m.dispose();
  }
  root.clear();
}

function disposeCurrentAvatars() {
  navMeshySaved = null;
  disposeVrm(egkinVrm, egkinRoot);
  disposeVrm(egkinBikiniVrm, egkinBikiniRoot);
  if (novaMixer) {
    novaMixer.stopAllAction();
    if (b1Root) novaMixer.uncacheRoot(b1Root);
  }
  disposeVrm(null, b1Root);
  egkinVrm = null; egkinRoot = null;
  egkinBikiniVrm = null; egkinBikiniRoot = null;
  b1Root = null; novaMixer = null; activeAction = null;
  novaActions.clear();
  releaseVariantTextures();
}

function waitForRenderFrame() {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve();
    };
    // XR sessions can pause window animation frames; never leave the selector locked.
    requestAnimationFrame(finish);
    setTimeout(finish, 100);
  });
}

async function loadAvatarFamily(family) {
  if (family === "meshy") {
    const gltf = await loadGLB("./assets/" + AVATAR_FILES.meshy, AVATAR_FILES.meshy);
    b1Root = gltf.scene;
    b1Root.traverse((child) => {
      if (child.isMesh) {
        child.userData.origMaterial = child.material;
        child.frustumCulled = false;
      }
    });
    b1Root.visible = true;
    novaRoot.add(b1Root);
    novaMixer = new THREE.AnimationMixer(b1Root);
    gltf.animations.forEach((clip) => novaActions.set(clip.name, novaMixer.clipAction(clip)));
    registerAvatarGrabbables(b1Root);
    return;
  }
  const file = family === "bikini" ? AVATAR_FILES.bikini : AVATAR_FILES.base;
  const gltf = await vrmLoader.loadAsync(await resolveAvatarUrl(file));
  state.loadedAssets.push(file);
  const vrm = gltf.userData.vrm;
  const root = vrm ? vrm.scene : gltf.scene;
  enhanceEgKinMaterials(root);
  applyEyeColor();
  root.visible = true;
  novaRoot.add(root);
  if (family === "bikini") {
    egkinBikiniVrm = vrm; egkinBikiniRoot = root;
  } else {
    egkinVrm = vrm; egkinRoot = root;
  }
  registerAvatarGrabbables(root);
}

function applyLoadedAvatar(target) {
  state.avatarId = target;
  if (target === "black_outfit" || target === "white_denim") {
    applyEgKinOutfitVariant(target);
    updateEgKinVrm(0.1, clock.elapsedTime, egkinVrm, egkinRoot);
  } else if (target === "bra_bikini") {
    updateEgKinVrm(0.1, clock.elapsedTime, egkinBikiniVrm, egkinBikiniRoot);
  } else if (target === "meshy_b1" && novaMixer) {
    navMeshySaved = null;
    navInternalAnim = true;
    try {
      if (novaActions.has(state.currentAnim)) playAnimation(state.currentAnim, true);
      else if (novaActions.has("Idle")) playAnimation("Idle", true);
    } finally { navInternalAnim = false; }
  }
  if (nav.furniture === "bed" && bedSeq.active) bedPlaceRoot();
  else if (nav.furniture && navEnsureCalibration()) navApplyTransitionRoot();
  setHologramMode(state.hologramMode);
  sync2DHUD();
  redrawCenterScreen();
}

let avatarSwitching = false;
let avatarSwitchToken = 0;

async function setAvatar(id) {
  const alias = { egkin: "black_outfit", b1: "meshy_b1" };
  const resolved = alias[id] || id;
  const valid = ["black_outfit", "white_denim", "bra_bikini", "meshy_b1"];
  const target = valid.includes(resolved) ? resolved : "black_outfit";
  const sel = document.getElementById("nova-avatar-select");
  if (avatarSwitching || !novaRoot) {
    if (sel) sel.value = state.avatarId;
    return;
  }

  const family = avatarFamily(target);
  const loaded = family === "meshy" ? b1Root : family === "bikini" ? egkinBikiniRoot : egkinRoot;
  if (loaded) {
    if (target !== state.avatarId) applyLoadedAvatar(target);
    else if (sel) sel.value = target;
    return;
  }

  const previous = state.avatarId;
  const token = ++avatarSwitchToken;
  avatarSwitching = true;
  if (sel) {
    sel.disabled = true;
    sel.value = target;
    sel.setAttribute("aria-busy", "true");
  }
  try {
    const label = target === "meshy_b1" ? "Nova — Meshy (B1 Original)"
      : target === "bra_bikini" ? "Nova — Bra + Bikini (EG Kin HD)"
      : target === "white_denim" ? "Nova — White & Denim (EG Kin HD)"
      : "Nova — Black Outfit (EG Kin HD)";
    showXRToast("Loading " + label + "...", 0);

    disposeCurrentAvatars();
    await waitForRenderFrame();
    await loadAvatarFamily(family);
    if (token === avatarSwitchToken) applyLoadedAvatar(target);
    showXRToast(label, 1200);
  } catch (err) {
    console.warn("Nova avatar switch failed:", err);
    disposeCurrentAvatars();
    await waitForRenderFrame();
    try {
      await loadAvatarFamily(avatarFamily(previous));
      applyLoadedAvatar(previous);
      showXRToast("Could not load that avatar. Previous Nova restored.", 3000);
    } catch (restoreErr) {
      console.warn("Could not restore previous Nova:", restoreErr);
      showXRToast("Could not load Nova. Please try selecting an avatar again.", 3000);
    }
  } finally {
    avatarSwitching = false;
    if (sel) {
      sel.disabled = false;
      sel.removeAttribute("aria-busy");
      sel.value = state.avatarId;
    }
  }
}

async function loadGLB(url, tag) {
  const gltf = await loader.loadAsync(url);
  state.loadedAssets.push(tag);
  gltf.scene.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return gltf;
}

async function initAssets() {
  const loaderSub = document.getElementById("loader-sub");

  // 1. Load EG Kin HD (Daz Genesis 9 VRM) as default Nova avatar
  loaderSub.textContent = "Loading Nova (EG Kin HD) photorealistic avatar...";
  novaRoot = new THREE.Group();
  novaRoot.name = "nova_avatar_group";
  // Place Nova standing cleanly on top of the Floor AI Projection Pad
  novaRoot.position.set(0, 0.16, -2.52);
  novaRoot.rotation.y = 0;
  roomRoot.add(novaRoot);

  // Subtle studio face key + soft fill lights attached to Nova so HD skin & glossy eyes pop naturally
  const faceKey = new THREE.PointLight(0xffe4cc, 0.28, 3.0, 2.0);
  faceKey.position.set(0.55, 1.78, 1.05);
  novaRoot.add(faceKey);
  const faceFill = new THREE.PointLight(0xcfe4ff, 0.14, 2.6, 2.0);
  faceFill.position.set(-0.55, 1.56, 0.92);
  novaRoot.add(faceFill);
  registerLighting(faceKey, "key", "key");
  registerLighting(faceFill, "fill", "fill");
  applyLighting();

  const egkinGltf = await vrmLoader.loadAsync(await resolveAvatarUrl(AVATAR_FILES.base));
  state.loadedAssets.push(AVATAR_FILES.base);
  egkinVrm = egkinGltf.userData.vrm;
  egkinRoot = egkinVrm ? egkinVrm.scene : egkinGltf.scene;
  enhanceEgKinMaterials(egkinRoot);
  bindEyeColorUI();
  novaRoot.add(egkinRoot);

  state.animNames = [...ALL_ANIM_KEYS];
  state.currentAnim = "Idle";
  // Run one initial pose step so EG Kin starts in a natural relaxed posture (never T-pose)
  updateEgKinVrm(0.5, 0.0);

  // 2. Load AI Companion Drone (clean-back copy)
  loaderSub.textContent = "Loading AI Companion Drone & Command Centre props...";
  const dronePromise = loadGLB("./assets/ai_drone_mr.glb", "ai_drone_mr.glb").then((g) => {
    droneRoot = g.scene;
    droneRoot.position.set(1.08, 1.58, -2.18);
    droneRoot.rotation.y = Math.PI - 0.35;
    roomRoot.add(droneRoot);
  });

  // 3. Load all 6 grounded hero props in parallel
  const propPromises = PROP_DEFS.map((def) =>
    loadGLB(def.file, def.file.split("/").pop()).then((g) => {
      const node = g.scene;
      node.position.set(...def.pos);
      node.rotation.y = def.rotY || 0;
      if (def.scale) node.scale.setScalar(def.scale);
      roomRoot.add(node);
      propNodes[def.key] = node;
    })
  );

  await Promise.all([dronePromise, ...propPromises]);

  // Subtle volumetric projection beams from the floor holo projectors toward Nova / the pad
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x22e6ff, transparent: true, opacity: 0.10, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const novaTarget = new THREE.Vector3(0, 1.25, -2.52);
  for (const key of ["projectorL", "projectorR"]) {
    const p = propNodes[key];
    if (!p) continue;
    const from = new THREE.Vector3(p.position.x, p.position.y + 0.16, p.position.z);
    const dir = new THREE.Vector3().subVectors(novaTarget, from);
    const len = dir.length();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, len, 28, 1, true), beamMat);
    cone.position.copy(from).addScaledVector(dir, 0.5);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
    roomRoot.add(cone);
    projectorFx.push(cone);
  }
  // Desk projector: small upward hologram cone
  if (propNodes.deskProjector) {
    const dp = propNodes.deskProjector.position;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 24, 1, true), beamMat);
    cone.position.set(dp.x, dp.y + 0.08 + 0.17, dp.z);
    roomRoot.add(cone);
    projectorFx.push(cone);
  }

  // Wall Emitter Arms: subtle cyan holo projection beams + glowing emitter lens
  {
    const wallBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22e6ff, transparent: true, opacity: 0.10, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const lensMat = new THREE.MeshBasicMaterial({
      color: 0x8ff4ff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const tipLocal = new THREE.Vector3(0.001, 0.128, 0.359); // emitter lens tip of wall_emitter_arm_mr
    const wallBeams = [
      { key: "wallArmR", target: [2.55, 1.35, -2.55], radius: 0.34 }, // -> Onyx Core
      { key: "wallArmL", target: [-2.75, 0.95, -3.75], radius: 0.40 }, // -> Hollow Display Frame centre
    ];
    roomRoot.updateMatrixWorld(true);
    for (const wb of wallBeams) {
      const arm = propNodes[wb.key];
      if (!arm) continue;
      arm.updateMatrixWorld(true);
      const from = arm.localToWorld(tipLocal.clone());
      roomRoot.worldToLocal(from);
      const to = new THREE.Vector3(...wb.target);
      const dir = new THREE.Vector3().subVectors(to, from);
      const len = dir.length();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(wb.radius, len, 28, 1, true), wallBeamMat);
      cone.position.copy(from).addScaledVector(dir, 0.5);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
      cone.renderOrder = 2;
      const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), lensMat);
      lens.position.copy(from);
      roomRoot.add(cone);
      roomRoot.add(lens);
      wallBeamFx.push({ key: wb.key, meshes: [cone, lens], from: from.clone(), to: to.clone() });
    }
  }

  for (const key of ["floorPad", "loungePod", "commanderChair", "bed"]) navFurniture(key);
  registerAllGrabbables();
  await loadLoungeProps();
  bindLoungeUI();
  build2DHUD();
  applySceneMode();
  redrawCenterScreen();
  redrawRightScreen();
  redrawLeftScreen(0);
  drawFrameHologram(0);

  document.getElementById("loader").classList.add("hidden");
}

// ---------- Actions & Controls ----------
function playAnimation(name, immediate = false) {
  if (!state.animNames.includes(name) && !novaActions.has(name)) return;
  if (navInterceptAnimation(name)) return;
  state.currentAnim = name;
  const next = novaActions.get(name);
  if (next) {
    if (activeAction && activeAction !== next) {
      next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
      if (immediate) {
        activeAction.stop();
      } else {
        activeAction.crossFadeTo(next, 0.35, true);
      }
    } else {
      next.reset().play();
    }
    activeAction = next;
  }
  sync2DHUD();
  redrawCenterScreen();
}

const danceList = ["AllNightDance", "BoomDance", "HipHopDance", "RhythmicDance"];
let danceIdx = 0;
function cycleDance() {
  const avail = danceList.filter((d) => state.animNames.includes(d));
  if (!avail.length) return;
  const pick = avail[danceIdx % avail.length];
  danceIdx++;
  playAnimation(pick);
}

function setHologramMode(enabled) {
  state.hologramMode = enabled;
  if (novaRoot) {
    novaRoot.traverse((child) => {
      if (child.isMesh && child.userData.origMaterial) {
        child.material = enabled ? (child.userData.hairHoloMaterial || holoNovaMaterial) : child.userData.origMaterial;
      }
    });
  }
  sync2DHUD();
  redrawCenterScreen();
}

function setDroneOrbit(enabled) {
  state.droneOrbit = enabled;
  sync2DHUD();
  redrawCenterScreen();
}

function setSceneMode(mode) {
  state.sceneMode = mode;
  applySceneMode();
  sync2DHUD();
  redrawCenterScreen();
}

function applySceneMode() {
  const showNova = state.sceneMode !== "props";
  if (novaRoot) novaRoot.visible = showNova;
  padRing.visible = state.propVisible.floorPad;

  PROP_DEFS.forEach((def) => {
    const node = propNodes[def.key];
    if (!node) return;
    const allowedByMode = state.sceneMode === "desk" ? def.deskGroup : true;
    node.visible = allowedByMode && state.propVisible[def.key] && state.catVisible[def.cat] !== false;
  });
  frameHoloMesh.visible = state.sceneMode !== "desk" && state.propVisible.holoFrame && state.catVisible.command !== false;
  projectorFx.forEach((fx) => { fx.visible = state.catVisible.projectors !== false; });
  coreEmitterRing.visible = state.sceneMode !== "desk" && state.propVisible.pedestal;
  updateWallBeams();
}

const projectorFx = [];
function toggleCategory(cat) {
  state.catVisible[cat] = !state.catVisible[cat];
  applySceneMode();
  sync2DHUD();
  redrawRightScreen();
}

function toggleProp(key) {
  state.propVisible[key] = !state.propVisible[key];
  applySceneMode();
  sync2DHUD();
  redrawRightScreen();
}

function setScalePreset(preset) {
  state.scalePreset = preset;
  if (preset === "full") {
    roomRoot.scale.setScalar(1.0);
    roomRoot.position.z = 0;
  } else if (preset === "close") {
    roomRoot.scale.setScalar(0.82);
    roomRoot.position.z = 0.45;
  } else if (preset === "mini") {
    roomRoot.scale.setScalar(0.35);
    roomRoot.position.z = -0.35;
  }
  roomRoot.position.y = state.floorOffset;
  layoutBase.position.copy(roomRoot.position);
  layoutBase.rotY = roomRoot.rotation.y;
  sync2DHUD();
  redrawCenterScreen();
  redrawRightScreen();
}

function adjustFloor(delta) {
  state.floorOffset = Math.max(-0.5, Math.min(1.2, state.floorOffset + delta));
  roomRoot.position.y = state.floorOffset;
  layoutBase.position.y = state.floorOffset;
  redrawRightScreen();
}

function recenterRoom() {
  monitor.cameraTween = null;
  if (!state.inXR && monitor.baseFov) {
    camera.fov = monitor.baseFov;
    camera.updateProjectionMatrix();
  }
  if (state.inXR) {
    const xrCam = renderer.xr.getCamera();
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(xrCam.quaternion);
    dir.y = 0;
    dir.normalize();
    const yaw = Math.atan2(-dir.x, -dir.z);
    roomRoot.position.set(xrCam.position.x, state.floorOffset, xrCam.position.z);
    roomRoot.rotation.y = yaw;
    layoutBase.position.copy(roomRoot.position);
    layoutBase.rotY = roomRoot.rotation.y;
  } else {
    roomRoot.position.set(0, state.floorOffset, 0);
    roomRoot.rotation.y = 0;
    camera.position.set(0.0, 1.56, 1.55);
    controls.target.set(0, 1.08, -1.65);
    controls.update();
    layoutBase.position.copy(roomRoot.position);
    layoutBase.rotY = roomRoot.rotation.y;
  }
}

function setTopBtnLabel(btn, label, tooltip) {
  if (!btn) return;
  const span = btn.querySelector(".btn-label");
  if (span) span.textContent = label;
  else btn.textContent = label;
  if (tooltip) btn.dataset.tooltip = tooltip;
}

// ---------- Top-bar full-name tooltip (hover / focus / tap) ----------
const topTooltip = document.getElementById("top-tooltip");
let topTooltipTimer = null;
let topTooltipOwner = null;
function showTopTooltip(btn, autoHideMs = 0) {
  if (!topTooltip || !btn) return;
  topTooltipOwner = btn;
  topTooltip.textContent = btn.dataset.tooltip || btn.getAttribute("aria-label") || "";
  topTooltip.classList.add("show");
  clearTimeout(topTooltipTimer);
  if (autoHideMs > 0) topTooltipTimer = setTimeout(() => hideTopTooltip(), autoHideMs);
}
function hideTopTooltip(btn) {
  if (!topTooltip) return;
  if (btn && topTooltipOwner && btn !== topTooltipOwner) return;
  clearTimeout(topTooltipTimer);
  topTooltip.classList.remove("show");
  topTooltipOwner = null;
}
function refreshTopTooltip(btn) {
  if (topTooltipOwner === btn && topTooltip.classList.contains("show")) {
    topTooltip.textContent = btn.dataset.tooltip || "";
  }
}
document.querySelectorAll("#top-bar .top-btn").forEach((btn) => {
  btn.addEventListener("mouseenter", () => showTopTooltip(btn));
  btn.addEventListener("mouseleave", () => hideTopTooltip(btn));
  btn.addEventListener("focus", () => { if (btn.matches(":focus-visible")) showTopTooltip(btn); });
  btn.addEventListener("blur", () => hideTopTooltip(btn));
  btn.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.pointerType === "pen") showTopTooltip(btn, 1800);
  });
  btn.addEventListener("click", () => {
    // Refresh text after the click changed the state; keep visible briefly on touch devices.
    setTimeout(() => {
      if (window.matchMedia("(hover: none)").matches) showTopTooltip(btn, 1800);
      else refreshTopTooltip(btn);
    }, 0);
  });
});

// ---------- 2D HUD Binding ----------
function build2DHUD() {
  const grid = document.getElementById("anim-grid");
  document.getElementById("anim-count").textContent = String(state.animNames.length);
  grid.innerHTML = "";
  state.animNames.forEach((name) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.dataset.anim = name;
    b.textContent = ANIM_LABELS[name] || name;
    b.onclick = () => playAnimation(name);
    grid.appendChild(b);
  });

  const propWrap = document.getElementById("prop-toggles");
  propWrap.innerHTML = "";
  PROP_CATEGORIES.forEach((cat) => {
    const b = document.createElement("button");
    b.className = "chip active";
    b.dataset.cat = cat.key;
    b.textContent = cat.label;
    b.onclick = () => toggleCategory(cat.key);
    propWrap.appendChild(b);
  });
  PROP_DEFS.forEach((def) => {
    const b = document.createElement("button");
    b.className = "chip active";
    b.dataset.prop = def.key;
    b.textContent = def.label;
    b.onclick = () => toggleProp(def.key);
    propWrap.appendChild(b);
  });

  const avatarSel = document.getElementById("nova-avatar-select");
  if (avatarSel) {
    avatarSel.addEventListener("change", () => {
      if (avatarSwitching) {
        avatarSel.value = state.avatarId;
        return;
      }
      setAvatar(avatarSel.value);
    });
    // Keep native iOS picker events on the select without cancelling them.
    for (const type of ["pointerdown", "pointerup", "touchstart", "touchend"]) {
      avatarSel.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
    }
  }
  document.querySelectorAll("[data-avatar]").forEach((el) => {
    el.onclick = () => setAvatar(el.dataset.avatar);
  });
  document.querySelectorAll("[data-scene]").forEach((el) => {
    el.onclick = () => setSceneMode(el.dataset.scene);
  });
  document.querySelectorAll("[data-scale]").forEach((el) => {
    el.onclick = () => setScalePreset(el.dataset.scale);
  });

  document.getElementById("btn-holo").onclick = () => setHologramMode(!state.hologramMode);
  document.getElementById("btn-holo-top").onclick = () => setHologramMode(!state.hologramMode);
  document.getElementById("btn-drone-orbit").onclick = () => setDroneOrbit(!state.droneOrbit);
  document.getElementById("btn-recenter").onclick = () => recenterRoom();
  document.getElementById("btn-floor-up").onclick = () => adjustFloor(0.05);
  document.getElementById("btn-floor-down").onclick = () => adjustFloor(-0.05);
  document.getElementById("btn-room-walls").onclick = () => setRoomWalls(!state.roomWalls);
  document.getElementById("btn-room-top").onclick = () => setRoomWalls(!state.roomWalls);
  document.getElementById("btn-reset-layout").onclick = () => resetLayout();
  document.getElementById("btn-locomotion").onclick = () => setLocomotion(!state.locomotion);

  const hudPanel = document.getElementById("hud-panel");
  document.getElementById("btn-toggle-hud").onclick = () => hudPanel.classList.toggle("collapsed");

  sync2DHUD();
}

function sync2DHUD() {
  document.querySelectorAll("#anim-grid .chip").forEach((el) => {
    el.classList.toggle("active", el.dataset.anim === state.currentAnim);
  });
  const avatarSel = document.getElementById("nova-avatar-select");
  if (avatarSel && !avatarSwitching && avatarSel.value !== state.avatarId) {
    avatarSel.value = state.avatarId;
  }
  document.querySelectorAll("[data-avatar]").forEach((el) => {
    el.classList.toggle("active", el.dataset.avatar === state.avatarId);
  });
  document.querySelectorAll("[data-scene]").forEach((el) => {
    el.classList.toggle("active", el.dataset.scene === state.sceneMode);
  });
  document.querySelectorAll("[data-scale]").forEach((el) => {
    el.classList.toggle("active", el.dataset.scale === state.scalePreset);
  });
  document.querySelectorAll("[data-prop]").forEach((el) => {
    el.classList.toggle("active", !!state.propVisible[el.dataset.prop]);
  });
  document.querySelectorAll("[data-cat]").forEach((el) => {
    el.classList.toggle("active", !!state.catVisible[el.dataset.cat]);
  });

  const holoBtn = document.getElementById("btn-holo");
  const holoTop = document.getElementById("btn-holo-top");
  holoBtn.classList.toggle("active", state.hologramMode);
  holoTop.classList.toggle("active", state.hologramMode);
  setTopBtnLabel(holoTop, state.hologramMode ? "Hologram: ON" : "Hologram: OFF", state.hologramMode ? "Hologram Mode: ON" : "Hologram Mode: OFF");

  document.getElementById("btn-drone-orbit").classList.toggle("active", state.droneOrbit);
  document.getElementById("pill-anim").textContent = ANIM_LABELS[state.currentAnim] || state.currentAnim;
  navSyncUI();
  faceSyncUI();
  document.getElementById("pill-mode").textContent = state.hologramMode ? "Hologram" : "Realistic";
  const rw = document.getElementById("btn-room-walls");
  if (rw) {
    rw.classList.toggle("active", !!state.roomWalls);
    rw.textContent = state.roomWalls ? "Room Walls: ON" : "Room Walls: OFF";
  }
  const loco = document.getElementById("btn-locomotion");
  if (loco) {
    loco.classList.toggle("active", !!state.locomotion);
    loco.textContent = state.locomotion ? "Locomotion: ON" : "Locomotion: OFF";
  }
  const rt = document.getElementById("btn-room-top");
  if (rt) {
    rt.classList.toggle("active", !!state.roomWalls);
    setTopBtnLabel(rt, state.roomWalls ? "Room: ON" : "Room: OFF", state.roomWalls ? "Room Walls: ON" : "Room Walls: OFF");
  }
}

// ---------- WebXR Immersive-AR Passthrough & Controller Raycast ----------
const raycaster = new THREE.Raycaster();
const tempMatrix = new THREE.Matrix4();
const controllerFactory = new XRControllerModelFactory();
const xrControllers = [];
const xrHands = [];

function setupXRControllers() {
  for (let i = 0; i < 2; i++) {
    const ctrl = renderer.xr.getController(i);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -4),
    ]);
    const lineMat = new THREE.LineBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.75 });
    const laser = new THREE.Line(lineGeo, lineMat);
    ctrl.add(laser);
    ctrl.userData.laser = laser;
    ctrl.addEventListener("selectstart", () => handleXRSelect(ctrl));
    ctrl.addEventListener("squeezestart", () => onSqueezeStart(ctrl));
    ctrl.addEventListener("squeezeend", () => onSqueezeEnd(ctrl));
    ctrl.addEventListener("connected", (e) => {
      ctrl.userData.inputSource = e.data;
      ctrl.userData.handedness = e.data.handedness;
    });
    ctrl.addEventListener("disconnected", () => {
      ctrl.userData.inputSource = null;
      onSqueezeEnd(ctrl);
    });
    scene.add(ctrl);
    xrControllers.push(ctrl);

    const grip = renderer.xr.getControllerGrip(i);
    grip.add(controllerFactory.createControllerModel(grip));
    scene.add(grip);
  }
}
setupXRControllers();
setupXRHands();

function handleXRSelect(controller) {
  tempMatrix.identity().extractRotation(controller.matrixWorld);
  raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
  raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
  const hits = raycaster.intersectObjects(interactiveScreens, false);
  if (hits.length > 0 && hits[0].uv) {
    hits[0].object.userData.holoScreen.handleUV(hits[0].uv);
  }
}

// Desktop / mobile direct click on 3D floating air screens
const pointer = new THREE.Vector2();
renderer.domElement.addEventListener("pointerdown", (e) => {
  if (state.inXR || nav.tap) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveScreens, false);
  if (hits.length > 0 && hits[0].uv) {
    hits[0].object.userData.holoScreen.handleUV(hits[0].uv);
  }
});

let currentXRSession = null;
const btnEnterXR = document.getElementById("btn-enter-xr");
const xrLabel = document.getElementById("xr-support-label");

async function checkXRSupport() {
  if ("xr" in navigator && navigator.xr) {
    try {
      const arOk = await navigator.xr.isSessionSupported("immersive-ar");
      state.xrSupported = arOk;
      if (arOk) {
        btnEnterXR.disabled = false;
        xrLabel.textContent = "Quest 3 WebXR Passthrough Ready";
      } else {
        xrLabel.textContent = "3D Studio Preview (Open in Quest 3 for AR)";
      }
    } catch {
      xrLabel.textContent = "3D Studio Preview";
    }
  } else {
    xrLabel.textContent = "3D Studio Preview (Open in Quest 3 Browser for AR)";
  }
}
checkXRSupport();

btnEnterXR.onclick = async () => {
  if (currentXRSession) {
    await currentXRSession.end();
    return;
  }
  try {
    let session;
    try {
      session = await navigator.xr.requestSession("immersive-ar", {
        optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking", "dom-overlay", "hit-test"],
        domOverlay: { root: document.body },
      });
    } catch (overlayErr) {
      // dom-overlay unsupported or rejected: retry without it so Quest 3 session start never fails because of it
      session = await navigator.xr.requestSession("immersive-ar", {
        optionalFeatures: ["local-floor", "bounded-floor", "hand-tracking", "hit-test"],
      });
    }
    currentXRSession = session;
    session.addEventListener("end", () => {
      currentXRSession = null;
      state.inXR = false;
      renderer.setClearColor(0x050b16, 1);
      state.roomWalls = true; // restore virtual room for desktop/phone preview
      applyRoomWalls();
      sync2DHUD();
      redrawRightScreen();
      setTopBtnLabel(btnEnterXR, "Enter Mixed Reality", "Enter Mixed Reality");
      redrawCenterScreen();
      redrawLeftScreen(0);
    });
    state.inXR = true;
    scene.background = null;
    scene.fog = null;
    renderer.setClearColor(0x000000, 0);
    state.roomWalls = false; // real physical room shows through passthrough
    applyRoomWalls();
    sync2DHUD();
    redrawRightScreen();
    await renderer.xr.setSession(session);
    setTopBtnLabel(btnEnterXR, "Exit Mixed Reality", "Exit Mixed Reality");
    redrawCenterScreen();
  } catch (err) {
    console.warn("XR session start failed:", err);
  }
};


// ---------- Room Lights controls ----------
const LIGHTS_STORAGE_KEY = "nova_mr_lights_v1";
const lightingRoomGroup = virtualRoomGroup.getObjectByName("roomLights");
const lightingRoomChildren = lightingRoomGroup.children;
const [ceilLightA, ceilLightB, ceilLightC, winLight, amberL, amberR, novaSpot] = lightingRoomChildren;
const lightingDefaults = (() => {
  const dx = novaSpot.position.x - novaSpot.target.position.x;
  const dz = novaSpot.position.z - novaSpot.target.position.z;
  return Object.freeze({
    preset: "studio", custom: false,
    brightness: renderer.toneMappingExposure,
    key: novaSpot.intensity,
    fill: 100, ambient: 100,
    angle: THREE.MathUtils.radToDeg(Math.atan2(dx, dz)),
    height: novaSpot.position.y,
    distance: Math.hypot(dx, dz),
  });
})();
const lightingLimits = {
  brightness: [0.4, 1.6], key: [0, 12], fill: [0, 200], ambient: [0, 200],
  angle: [-180, 180], height: [0.6, 4], distance: [0.8, 4.5],
};
const lightingPresets = {
  studio: { label: "Studio", brightness: 0.96, key: 4.8, fill: 100, ambient: 100 },
  warm: {
    label: "Warm", brightness: 1.0, key: 5.4, fill: 110, ambient: 105,
    colors: { key: 0xffb875, rim: 0xffd2a0, fill: 0xffc58f, hemi: 0xffdfbf, ground: 0x302016, ceiling: 0xffc58a, ceilingAlt: 0xffb36b, accent: 0xffa64d, accentAlt: 0xffcf8a },
  },
  cyber: {
    label: "Cyber", brightness: 1.02, key: 7.2, fill: 145, ambient: 100,
    colors: { key: 0x16e6ff, rim: 0xff24d4, fill: 0xff36c8, hemi: 0x716bff, ground: 0x260b42, ceiling: 0x00cfff, ceilingAlt: 0xff20c8, accent: 0x00e5ff, accentAlt: 0xff24d4 },
  },
  sunset: {
    label: "Sunset", brightness: 1.0, key: 6.2, fill: 135, ambient: 100,
    colors: { key: 0xff9848, rim: 0x9b6bff, fill: 0x9b6bff, hemi: 0xffb18c, ground: 0x30204f, ceiling: 0xffa05c, ceilingAlt: 0x9d78ff, accent: 0xff8c42, accentAlt: 0xa77bff },
  },
};
let lightingState = { ...lightingDefaults };
const lightingCurrentPos = {
  angle: lightingDefaults.angle,
  height: lightingDefaults.height,
  distance: lightingDefaults.distance,
};
const originalSpotPosition = novaSpot.position.clone();
const originalSpotTarget = novaSpot.target.position.clone();
const originalDirectionalPosition = keyLight.position.clone();
const originalNovaPosition = new THREE.Vector3(0, 0.16, -2.52);
const lightingEntries = [];
function registerLighting(object, group, role, property = "intensity") {
  lightingEntries.push({
    object, group, role, property,
    intensity: object[property],
    color: object.color ? object.color.clone() : null,
    groundColor: object.groundColor ? object.groundColor.clone() : null,
  });
}
registerLighting(novaSpot, "key", "key");
registerLighting(keyLight, "key", "key");
registerLighting(rimLight, "fill", "rim");
registerLighting(hemiLight, "ambient", "hemi");
registerLighting(deskGlow, "fill", "accent");
registerLighting(ceilLightA, "ambient", "ceiling");
registerLighting(ceilLightB, "ambient", "ceilingAlt");
registerLighting(ceilLightC, "ambient", "ceiling");
registerLighting(winLight, "fill", "fill");
registerLighting(amberL, "fill", "accent");
registerLighting(amberR, "fill", "accentAlt");
const lightingMaterials = [
  [amberLedMat, "accent"], [cyanLedMat, "accentAlt"], [warmWhiteLedMat, "ceiling"], [ceilPanelMat, "ceiling"],
].map(([material, role]) => ({ material, role, color: material.color.clone() }));
const originalEnvironmentIntensity = scene.environmentIntensity;

function lightingHasDefaultPosition(s) {
  return s.angle === lightingDefaults.angle && s.height === lightingDefaults.height && s.distance === lightingDefaults.distance;
}
function formatLightingValue(name, value) {
  if (name === "fill" || name === "ambient") return Math.round(value) + "%";
  if (name === "angle") return Math.round(value) + "°";
  if (name === "height" || name === "distance") return value.toFixed(2) + "m";
  return value.toFixed(2);
}
function syncLightingUI() {
  for (const name of Object.keys(lightingLimits)) {
    const input = document.getElementById("light-" + name);
    input.value = String(lightingState[name]);
    document.getElementById("light-" + name + "-val").textContent = formatLightingValue(name, lightingState[name]);
    input.setAttribute("aria-valuetext", formatLightingValue(name, lightingState[name]));
  }
  const label = lightingPresets[lightingState.preset].label;
  document.getElementById("room-lights-mode").textContent = lightingState.custom ? label + " · Custom" : label;
  document.querySelectorAll("[data-light-preset]").forEach((btn) => {
    const active = !lightingState.custom && btn.dataset.lightPreset === lightingState.preset;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
}
function applyLighting() {
  const preset = lightingPresets[lightingState.preset];
  const colors = preset.colors;
  renderer.toneMappingExposure = lightingState.brightness;
  for (const entry of lightingEntries) {
    const { object, group, role, property } = entry;
    let base = entry.intensity;
    if (object === hemiLight) base = state.roomWalls ? 0.55 : 0.75;
    if (object === keyLight) base = state.roomWalls ? 0.35 : 1.85;
    const multiplier = group === "key" ? lightingState.key / lightingDefaults.key
      : group === "fill" ? lightingState.fill / 100 : lightingState.ambient / 100;
    object[property] = object === novaSpot ? lightingState.key : base * multiplier;
    if (colors && colors[role] !== undefined) {
      object.color.setHex(colors[role]);
      if (object.groundColor) object.groundColor.setHex(colors.ground);
    } else {
      object.color.copy(entry.color);
      if (object.groundColor) object.groundColor.copy(entry.groundColor);
    }
  }
  scene.environmentIntensity = originalEnvironmentIntensity * lightingState.ambient / 100;
  for (const entry of lightingMaterials) {
    if (colors) {
      const brightness = Math.max(entry.color.r, entry.color.g, entry.color.b);
      entry.material.color.setHex(colors[entry.role]).multiplyScalar(brightness);
    } else {
      entry.material.color.copy(entry.color);
    }
  }
}
function saveLighting() {
  try { localStorage.setItem(LIGHTS_STORAGE_KEY, JSON.stringify(lightingState)); }
  catch (err) { /* Lighting remains usable when browser storage is unavailable. */ }
}
function loadLighting() {
  try {
    const raw = localStorage.getItem(LIGHTS_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
    const next = { ...lightingDefaults };
    if (typeof saved.preset === "string" && Object.prototype.hasOwnProperty.call(lightingPresets, saved.preset)) next.preset = saved.preset;
    next.custom = saved.custom === true;
    for (const [name, [min, max]] of Object.entries(lightingLimits)) {
      if (typeof saved[name] === "number" && Number.isFinite(saved[name])) {
        next[name] = THREE.MathUtils.clamp(saved[name], min, max);
      }
    }
    lightingState = next;
  } catch (err) {
    lightingState = { ...lightingDefaults };
  }
}
function updateLightingPosition(dt, immediate = false) {
  const p = lightingCurrentPos;
  if (immediate) {
    p.angle = lightingState.angle;
    p.height = lightingState.height;
    p.distance = lightingState.distance;
  } else {
    const alpha = 1 - Math.exp(-12 * Math.max(0, dt));
    let delta = lightingState.angle - p.angle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    p.angle += delta * alpha;
    if (p.angle > 180) p.angle -= 360;
    if (p.angle < -180) p.angle += 360;
    p.height += (lightingState.height - p.height) * alpha;
    p.distance += (lightingState.distance - p.distance) * alpha;
    let remaining = Math.abs(lightingState.angle - p.angle);
    remaining = Math.min(remaining, 360 - remaining);
    if (remaining < 0.01 && Math.abs(lightingState.height - p.height) < 0.0001 && Math.abs(lightingState.distance - p.distance) < 0.0001) {
      p.angle = lightingState.angle;
      p.height = lightingState.height;
      p.distance = lightingState.distance;
    }
  }
  let lightPosition = novaRoot ? novaRoot.position : originalNovaPosition;
  if (novaRoot && nav.used) {
    const desiredLight = navLightTarget();
    if (immediate) nav.light.copy(desiredLight);
    else nav.light.lerp(desiredLight, 1 - Math.exp(-10 * Math.max(0, dt)));
    lightPosition = nav.light;
  }
  const offsetX = novaRoot ? lightPosition.x - originalNovaPosition.x : 0;
  const offsetY = novaRoot ? lightPosition.y - originalNovaPosition.y : 0;
  const offsetZ = novaRoot ? lightPosition.z - originalNovaPosition.z : 0;
  novaSpot.target.position.set(originalSpotTarget.x + offsetX, originalSpotTarget.y + offsetY, originalSpotTarget.z + offsetZ);
  if (lightingHasDefaultPosition(p)) {
    novaSpot.position.set(originalSpotPosition.x + offsetX, originalSpotPosition.y + offsetY, originalSpotPosition.z + offsetZ);
  } else {
    const a = THREE.MathUtils.degToRad(p.angle);
    novaSpot.position.set(
      novaSpot.target.position.x + Math.sin(a) * p.distance,
      p.height,
      novaSpot.target.position.z + Math.cos(a) * p.distance
    );
  }
  // Apply the same relative movement to the directional key light used in passthrough.
  if (lightingHasDefaultPosition(p)) {
    keyLight.position.copy(originalDirectionalPosition);
  } else {
    const delta = THREE.MathUtils.degToRad(p.angle - lightingDefaults.angle);
    const x = originalDirectionalPosition.x, z = originalDirectionalPosition.z;
    const scale = p.distance / lightingDefaults.distance;
    keyLight.position.set(
      (x * Math.cos(delta) + z * Math.sin(delta)) * scale,
      Math.max(0.6, originalDirectionalPosition.y + p.height - lightingDefaults.height),
      (z * Math.cos(delta) - x * Math.sin(delta)) * scale
    );
  }
}


loadLighting();
applyLighting();
updateLightingPosition(0, true);
syncLightingUI();

document.querySelectorAll("[data-light-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const name = btn.dataset.lightPreset;
    const p = lightingPresets[name];
    lightingState = {
      ...lightingState, preset: name, custom: false,
      brightness: p.brightness, key: p.key, fill: p.fill, ambient: p.ambient,
    };
    applyLighting();
    syncLightingUI();
    saveLighting();
  });
});
document.querySelectorAll("#room-lights [data-light]").forEach((input) => {
  const change = () => {
    const name = input.dataset.light;
    const value = Number(input.value);
    if (!Number.isFinite(value)) return;
    const [min, max] = lightingLimits[name];
    lightingState[name] = THREE.MathUtils.clamp(value, min, max);
    if (["brightness", "key", "fill", "ambient"].includes(name)) lightingState.custom = true;
    applyLighting();
    syncLightingUI();
    saveLighting();
  };
  input.addEventListener("input", change);
  input.addEventListener("change", change);
});
document.getElementById("btn-reset-lights").addEventListener("click", () => {
  lightingState = { ...lightingDefaults };
  try { localStorage.removeItem(LIGHTS_STORAGE_KEY); } catch (err) { /* Storage may be unavailable. */ }
  applyLighting();
  updateLightingPosition(0, true);
  syncLightingUI();
});

lightingReady = true;
let lightingLastFrame = 0;


// ---------- Nova Actions / Move: runtime furniture navigation ----------
const NAV_TARGETS = {
  center: { key: "floorPad", label: "Center", pose: null },
  sofa: { key: "loungePod", label: "Sofa", pose: "SitRelaxed" },
  chair: { key: "commanderChair", label: "Chair", pose: "SitChair" },
  bed: { key: "bed", label: "Bed", pose: "LieDown" },
  bedSit: { key: "bed", label: "Bed", pose: "BedSit" },
  loungeSofa: { key: "loungeSofa", label: "Lounge Sofa", pose: "SitRelaxed" },
};
const NAV_POSE_LABELS = { SitRelaxed: "Sitting (Sofa)", SitChair: "Sitting (Chair)", LieDown: "Lying Down", BedSit: "Sitting (Bed)" };
const nav = {
  phase: "free", request: null, furniture: null, action: "center",
  weight: 0, path: [], pathIndex: 0, approach: null,
  tap: false, used: false, calibration: null,
  repath: 0, markerTime: 0, targetMatrix: null,
  light: new THREE.Vector3(0, 0.16, -2.52),
  poseData: null,
};
let navInternalAnim = false;
const navMaps = new WeakMap();
const navBounds = new WeakMap();
const navBodies = new WeakMap();
const navRay = new THREE.Raycaster();
const NAV_UP = new THREE.Vector3(0, 1, 0);
const navSmooth = (t) => { t = THREE.MathUtils.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const navAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const navYaw = (q) => {
  const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  return Math.atan2(f.x, f.z);
};
const navQ = (yaw) => new THREE.Quaternion().setFromAxisAngle(NAV_UP, yaw);
function navMedian(values) {
  if (!values.length) return 0;
  const a = values.slice().sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}
function navMatrix(node) {
  roomRoot.updateWorldMatrix(true, false);
  node.updateWorldMatrix(true, false);
  return new THREE.Matrix4().copy(roomRoot.matrixWorld).invert().multiply(node.matrixWorld);
}
function navToRoom(node, p) { return p.clone().applyMatrix4(navMatrix(node)); }
function navFromRoom(node, p) { return p.clone().applyMatrix4(navMatrix(node).invert()); }
function navNodeYaw(node, localYaw = 0) {
  const d = new THREE.Vector3(Math.sin(localYaw), 0, Math.cos(localYaw)).transformDirection(navMatrix(node));
  return Math.atan2(d.x, d.z);
}

function navLocalBounds(node) {
  if (navBounds.has(node)) return navBounds.get(node);
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  node.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  navBounds.set(node, box);
  return box;
}

// Rasterize the actual loaded triangles into a top-surface height map.
// The map is stored in prop-local coordinates, so moving a prop never invalidates it.
function navBuildMap(node, spacing = 0.025) {
  if (navMaps.has(node)) return navMaps.get(node);
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  const parts = [];
  node.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    const g = o.geometry, p = g.attributes.position;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const verts = new Float32Array(p.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      verts[i * 3] = v.x; verts[i * 3 + 1] = v.y; verts[i * 3 + 2] = v.z;
      box.expandByPoint(v);
    }
    parts.push({ verts, index: g.index });
  });
  const size = box.getSize(new THREE.Vector3());
  const nx = Math.max(2, Math.ceil(size.x / spacing) + 1);
  const nz = Math.max(2, Math.ceil(size.z / spacing) + 1);
  const dx = size.x / (nx - 1) || 1, dz = size.z / (nz - 1) || 1;
  const heights = new Float32Array(nx * nz).fill(NaN);
  for (const { verts: v, index } of parts) {
    const count = index ? index.count : v.length / 3;
    for (let t = 0; t + 2 < count; t += 3) {
      const a = (index ? index.getX(t) : t) * 3;
      const b = (index ? index.getX(t + 1) : t + 1) * 3;
      const c = (index ? index.getX(t + 2) : t + 2) * 3;
      const ax = v[a], ay = v[a + 1], az = v[a + 2];
      const bx = v[b], by = v[b + 1], bz = v[b + 2];
      const cx = v[c], cy = v[c + 1], cz = v[c + 2];
      const den = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(den) < 1e-12) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - box.min.x) / dx - 1e-6));
      const i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - box.min.x) / dx + 1e-6));
      const j0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - box.min.z) / dz - 1e-6));
      const j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - box.min.z) / dz + 1e-6));
      for (let j = j0; j <= j1; j++) {
        const z = box.min.z + j * dz;
        for (let i = i0; i <= i1; i++) {
          const x = box.min.x + i * dx;
          const w0 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / den;
          const w1 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / den;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-5 || w1 < -1e-5 || w2 < -1e-5) continue;
          const y = w0 * ay + w1 * by + w2 * cy;
          const k = j * nx + i;
          if (!(heights[k] >= y)) heights[k] = y;
        }
      }
    }
  }
  const map = { node, box, size, nx, nz, dx, dz, heights };
  navMaps.set(node, map);
  return map;
}

function navMapHeight(map, x, z) {
  const fx = (x - map.box.min.x) / map.dx, fz = (z - map.box.min.z) / map.dz;
  if (fx < -0.001 || fz < -0.001 || fx > map.nx - 1 + 0.001 || fz > map.nz - 1 + 0.001) return null;
  const i = THREE.MathUtils.clamp(Math.floor(fx), 0, map.nx - 2);
  const j = THREE.MathUtils.clamp(Math.floor(fz), 0, map.nz - 2);
  const tx = THREE.MathUtils.clamp(fx - i, 0, 1), tz = THREE.MathUtils.clamp(fz - j, 0, 1);
  const a = map.heights[j * map.nx + i], b = map.heights[j * map.nx + i + 1];
  const c = map.heights[(j + 1) * map.nx + i], d = map.heights[(j + 1) * map.nx + i + 1];
  if (Number.isFinite(a) && Number.isFinite(b) && Number.isFinite(c) && Number.isFinite(d)) {
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, tx), THREE.MathUtils.lerp(c, d, tx), tz);
  }
  const nearest = map.heights[Math.round(fz) * map.nx + Math.round(fx)];
  return Number.isFinite(nearest) ? nearest : null;
}

function navLocal(f, u, forward, y = 0) {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  return new THREE.Vector3(f.cx + u * c + forward * s, y, f.cz - u * s + forward * c);
}
function navCanonical(f, p) {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  const x = p.x - f.cx, z = p.z - f.cz;
  return new THREE.Vector3(x * c - z * s, p.y, x * s + z * c);
}
function navSurface(f, u, forward) {
  const p = navLocal(f, u, forward);
  return navMapHeight(f.map, p.x, p.z);
}

function navFurniture(key) {
  const node = propNodes[key];
  if (!node) return null;
  const map = navBuildMap(node);
  if (map.furniture) return map.furniture;
  const center = map.box.getCenter(new THREE.Vector3());
  const f = { key, node, map, cx: center.x, cz: center.z, yaw: 0 };
  const cells = [];
  for (let j = 0; j < map.nz; j++) for (let i = 0; i < map.nx; i++) {
    const y = map.heights[j * map.nx + i];
    if (Number.isFinite(y)) cells.push(new THREE.Vector3(map.box.min.x + i * map.dx, y, map.box.min.z + j * map.dz));
  }

  if (key === "floorPad") {
    const centerHeights = cells.filter((p) => Math.hypot(p.x - center.x, p.z - center.z) < 0.18).map((p) => p.y);
    f.top = centerHeights.length ? navMedian(centerHeights) : map.box.max.y;
    f.radius = Math.min(map.size.x, map.size.z) * 0.5;
    map.furniture = f;
    return f;
  }

  if (key === "bed") {
    // The long horizontal axis is the bed axis; the raised pillows identify its head.
    const alongX = map.size.x > map.size.z;
    let neg = [], pos = [];
    for (const p of cells) {
      const a = alongX ? (p.x - center.x) / map.size.x : (p.z - center.z) / map.size.z;
      const b = alongX ? (p.z - center.z) / map.size.z : (p.x - center.x) / map.size.x;
      if (Math.abs(b) > 0.4) continue;
      if (a < -0.18) neg.push(p.y);
      if (a > 0.18) pos.push(p.y);
    }
    const high = (arr) => {
      const a = arr.slice().sort((x, y) => x - y);
      return a.length ? a[Math.floor((a.length - 1) * 0.9)] : 0;
    };
    const headSign = high(neg) >= high(pos) ? -1 : 1;
    // Forward points from the head toward the feet.
    if (alongX) f.yaw = -headSign * Math.PI / 2;
    else f.yaw = headSign < 0 ? 0 : Math.PI;
  } else {
    // Determine the backrest from the elevated portion of the loaded mesh.
    const threshold = map.box.min.y + map.size.y * 0.72;
    let sx = 0, sz = 0, n = 0;
    for (const p of cells) {
      if (p.y >= threshold) { sx += p.x - center.x; sz += p.z - center.z; n++; }
    }
    if (n) { sx /= n; sz /= n; }
    if (Math.abs(sx) > Math.abs(sz)) f.yaw = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    else f.yaw = sz > 0 ? Math.PI : 0;
  }

  const corners = [
    [map.box.min.x, map.box.min.z], [map.box.min.x, map.box.max.z],
    [map.box.max.x, map.box.min.z], [map.box.max.x, map.box.max.z],
  ].map(([x, z]) => navCanonical(f, new THREE.Vector3(x, 0, z)));
  f.uMin = Math.min(...corners.map((p) => p.x));
  f.uMax = Math.max(...corners.map((p) => p.x));
  f.fMin = Math.min(...corners.map((p) => p.z));
  f.fMax = Math.max(...corners.map((p) => p.z));

  const profile = [];
  const step = 0.025;
  for (let z = f.fMin; z <= f.fMax + 1e-6; z += step) {
    const hs = [];
    for (let u = -0.12; u <= 0.121; u += 0.04) {
      const y = navSurface(f, u, z);
      if (y !== null) hs.push(y);
    }
    profile.push({ z, y: hs.length ? navMedian(hs) : null });
  }
  f.profile = profile;

  if (key === "bed") {
    const length = f.fMax - f.fMin;
    const bodyHeights = cells.map((p) => navCanonical(f, p))
      .filter((p) => p.z > f.fMin + length * 0.38 && p.z < f.fMax - length * 0.12 && Math.abs(p.x) < (f.uMax - f.uMin) * 0.32)
      .map((p) => p.y);
    f.mattress = navMedian(bodyHeights);
    const pillowCells = cells.map((p) => navCanonical(f, p))
      .filter((p) => p.z < f.fMin + length * 0.4 && p.y > f.mattress + 0.075 && Math.abs(p.x) < (f.uMax - f.uMin) * 0.43);
    // Separate individual pillows so the head rests on a pillow rather than between two.
    const pillows = [];
    const columns = [];
    for (let u = f.uMin; u <= f.uMax; u += step) {
      const col = pillowCells.filter((p) => Math.abs(p.x - u) <= step * 0.55);
      columns.push({ u, col });
    }
    let group = [];
    const flush = () => {
      if (group.length > 12) {
        const us = group.map((p) => p.x), zs = group.map((p) => p.z);
        const u = (Math.min(...us) + Math.max(...us)) / 2;
        const z = (Math.min(...zs) + Math.max(...zs)) / 2;
        if (Math.max(...us) - Math.min(...us) > 0.16) {
          pillows.push({ u, z, y: navSurface(f, u, z) ?? navMedian(group.map((p) => p.y)) });
        }
      }
      group = [];
    };
    const seen = new Set();
    for (const c of columns) {
      if (c.col.length >= 2) {
        for (const p of c.col) if (!seen.has(p)) { seen.add(p); group.push(p); }
      } else flush();
    }
    flush();
    if (!pillows.length) pillows.push({ u: 0, z: f.fMin + length * 0.18, y: f.mattress });
    f.pillows = pillows;
  } else {
    const length = f.fMax - f.fMin;
    const frontSamples = profile.filter((p) => p.y !== null && p.y > map.box.min.y + 0.12 &&
      p.z > f.fMin + length * 0.48 && p.z < f.fMax - length * 0.10).map((p) => p.y);
    f.seat = navMedian(frontSamples);

    // Find where the central seat rises into the backrest.
    let middle = 0, best = Infinity;
    profile.forEach((p, i) => {
      if (p.y === null) return;
      const d = Math.abs(p.z - (f.fMin + length * 0.55));
      if (d < best) { best = d; middle = i; }
    });
    let backIndex = 0;
    for (let i = middle; i >= 0; i--) {
      const p = profile[i];
      if (p.y !== null && p.y > f.seat + 0.10) { backIndex = i; break; }
    }
    f.back = profile[backIndex].z;
    let frontIndex = middle;
    for (let i = middle; i < profile.length; i++) {
      const p = profile[i];
      if (p.y === null || p.y < f.seat - 0.065) break;
      frontIndex = i;
    }
    f.front = profile[frontIndex].z;

    const rear = profile.filter((p) => p.y !== null && p.z >= f.back && p.z <= f.back + 0.16).map((p) => p.y);
    f.rearSeat = rear.length ? Math.min(...rear) : f.seat;

    // Backrest profile: forward coordinate of the backrest at each height.
    f.backCurve = [];
    for (let y = f.seat + 0.06; y <= Math.min(map.box.max.y - 0.03, f.seat + 0.72); y += 0.02) {
      let found = null;
      for (let i = 0; i < profile.length; i++) {
        const p = profile[i];
        if (p.z > f.front) break;
        if (p.y !== null && p.y >= y && p.z <= (f.back + f.front) * 0.5) found = p.z;
      }
      if (found !== null) f.backCurve.push({ y, z: found });
    }
    const fit = f.backCurve.filter((p) => p.y >= f.seat + 0.14 && p.y <= f.seat + 0.50);
    let lean = -0.12;
    if (fit.length >= 2) {
      const my = fit.reduce((s, p) => s + p.y, 0) / fit.length;
      const mz = fit.reduce((s, p) => s + p.z, 0) / fit.length;
      let num = 0, den = 0;
      for (const p of fit) { num += (p.y - my) * (p.z - mz); den += (p.y - my) ** 2; }
      if (den > 1e-6) lean = Math.atan(num / den);
    }
    f.lean = THREE.MathUtils.clamp(lean, -0.62, 0.02);
  }
  map.furniture = f;
  return f;
}

function navBackAt(f, y) {
  const c = f.backCurve;
  if (!c?.length) return f.back;
  if (y <= c[0].y) return c[0].z;
  for (let i = 1; i < c.length; i++) {
    if (y <= c[i].y) {
      const t = (y - c[i - 1].y) / Math.max(1e-6, c[i].y - c[i - 1].y);
      return THREE.MathUtils.lerp(c[i - 1].z, c[i].z, t);
    }
  }
  return c[c.length - 1].z;
}

function navActiveVrm() {
  if (state.avatarId === "bra_bikini") return egkinBikiniVrm;
  if (state.avatarId === "black_outfit" || state.avatarId === "white_denim") return egkinVrm;
  return null;
}

function navGetBody(vrm, root) {
  if (navBodies.has(vrm)) return navBodies.get(vrm);
  const h = vrm.humanoid;
  const rawToName = new Map();
  for (const name of Object.keys(h.humanBones)) {
    const b = h.getRawBoneNode(name);
    if (b) rawToName.set(b, name);
  }
  const groups = new Map();
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert();
  root.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || !mesh.geometry?.attributes.skinIndex) return;
    if (/Hair|Eyebrow|Eyelash|Eyes|Mouth|Teeth/i.test(mesh.name)) return;
    const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    const stride = Math.max(1, Math.floor(g.attributes.position.count / (isMobileDevice ? 3500 : 7000)));
    for (let i = 0; i < g.attributes.position.count; i += stride) {
      let best = 0;
      for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, best)) best = j;
      let name = "";
      for (let b = mesh.skeleton.bones[si.getComponent(i, best)]; b; b = b.parent) {
        if (rawToName.has(b)) { name = rawToName.get(b); break; }
      }
      if (!name) continue;
      if (/Thumb|Index|Middle|Ring|Little/.test(name)) name = name.startsWith("left") ? "leftHand" : "rightHand";
      if (/Eye|jaw/.test(name)) name = "head";
      const p = mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push({ mesh, i, p });
    }
  });

  const bones = [], boneIndex = new Map(), samples = [];
  for (const [name, candidates] of groups) {
    const selected = new Set();
    // Retain surface extremes in spatial slices along the body's main axes.
    const box = new THREE.Box3();
    for (const c of candidates) box.expandByPoint(c.p);
    const slices = /hips|UpperLeg|spine|chest|Chest|head/.test(name) ? 5 : 2;
    const axis = (box.max.y - box.min.y) >= (box.max.x - box.min.x) ? "y" : "x";
    const bins = Array.from({ length: slices }, () => []);
    for (let k = 0; k < candidates.length; k++) {
      const t = (candidates[k].p[axis] - box.min[axis]) / Math.max(1e-6, box.max[axis] - box.min[axis]);
      bins[Math.min(slices - 1, Math.floor(t * slices))].push(k);
    }
    const dirs = [];
    for (let d = 0; d < 14; d++) {
      const y = 1 - 2 * (d + 0.5) / 14;
      const r = Math.sqrt(1 - y * y), a = d * 2.399963229728653;
      dirs.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    dirs.push(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0));
    for (const bin of bins) {
      for (const dir of dirs) {
        let best = -1, value = -Infinity;
        for (const k of bin) {
          const v = candidates[k].p.dot(dir);
          if (v > value) { value = v; best = k; }
        }
        if (best >= 0) selected.add(best);
      }
    }
    for (const k of selected) {
      const { mesh, i } = candidates[k];
      const g = mesh.geometry, sk = mesh.skeleton;
      const base = new THREE.Vector3().fromBufferAttribute(g.attributes.position, i).applyMatrix4(mesh.bindMatrix);
      const influences = [];
      for (let j = 0; j < 4; j++) {
        const w = g.attributes.skinWeight.getComponent(i, j);
        if (!w) continue;
        const bi = g.attributes.skinIndex.getComponent(i, j);
        const id = sk.uuid + ":" + bi;
        if (!boneIndex.has(id)) {
          boneIndex.set(id, bones.length);
          bones.push({ bone: sk.bones[bi], matrix: new THREE.Matrix4() });
        }
        influences.push({ index: boneIndex.get(id), w, p: base.clone().applyMatrix4(sk.boneInverses[bi]) });
      }
      samples.push({ name, influences });
    }
  }
  const body = { bones, samples };
  navBodies.set(vrm, body);
  return body;
}

function navSampleBody(vrm, root) {
  const body = navGetBody(vrm, root);
  vrm.humanoid.update();
  novaRoot.updateMatrixWorld(true);
  const inv = novaRoot.matrixWorld.clone().invert();
  for (const b of body.bones) b.matrix.multiplyMatrices(inv, b.bone.matrixWorld);
  return body.samples.map((s) => {
    const p = new THREE.Vector3();
    for (const inf of s.influences) {
      const e = body.bones[inf.index].matrix.elements, v = inf.p;
      p.x += inf.w * (e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12]);
      p.y += inf.w * (e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13]);
      p.z += inf.w * (e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14]);
    }
    return { name: s.name, p };
  });
}

function navBonePos(vrm, name) {
  const b = vrm.humanoid.getNormalizedBoneNode(name);
  if (!b) return new THREE.Vector3();
  novaRoot.updateMatrixWorld(true);
  return novaRoot.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
}
function navBoneQ(vrm, node) {
  novaRoot.updateMatrixWorld(true);
  return novaRoot.getWorldQuaternion(new THREE.Quaternion()).invert()
    .multiply(node.getWorldQuaternion(new THREE.Quaternion()));
}
function navSetAbs(vrm, name, q) {
  const b = vrm.humanoid.getNormalizedBoneNode(name);
  if (!b) return;
  const parent = navBoneQ(vrm, b.parent);
  b.quaternion.copy(parent.invert().multiply(q));
  b.updateMatrixWorld(true);
}
function navSet(vrm, name, x = 0, y = 0, z = 0) {
  const b = vrm.humanoid.getNormalizedBoneNode(name);
  if (b) b.quaternion.copy(egKinQ(x, y, z));
}

function navSnapshot(vrm) {
  const h = vrm.humanoid, bones = new Map();
  for (const name of Object.keys(h.humanBones)) {
    const b = h.getNormalizedBoneNode(name);
    if (b) bones.set(name, b.quaternion.clone());
  }
  return { bones, hips: h.getNormalizedBoneNode("hips").position.clone() };
}
function navRestore(vrm, snap) {
  for (const [name, q] of snap.bones) vrm.humanoid.getNormalizedBoneNode(name)?.quaternion.copy(q);
  vrm.humanoid.getNormalizedBoneNode("hips").position.copy(snap.hips);
}

// Build a furniture pose with the hip bone at the origin of novaRoot.
function navPoseVrm(vrm, root, f, cal, elapsed = 0) {
  const h = vrm.humanoid;
  const st = getEgKinBodyState(vrm, root);
  for (const name of Object.keys(h.humanBones)) {
    const b = h.getNormalizedBoneNode(name);
    if (b) b.quaternion.identity();
  }
  const hips = h.getNormalizedBoneNode("hips");
  hips.position.set(0, 0, 0);
  const lying = f.key === "bed";
  const relaxed = f.key === "loungePod" || f.key === "loungeSofa";
  const breath = Math.sin(elapsed * (lying ? 1.35 : 1.65));

  if (!lying) {
    const lean = cal.lean;
    navSet(vrm, "hips", lean * 0.45, 0, 0);
    navSet(vrm, "spine", lean * 0.25, 0, 0);
    navSet(vrm, "chest", lean * 0.30 + breath * 0.006, 0, 0);
    navSet(vrm, "upperChest", breath * 0.006, 0, 0);
    navSet(vrm, "neck", -lean * 0.35, 0, 0);
    navSet(vrm, "head", -lean * 0.45 + Math.sin(elapsed * 0.7) * 0.012,
      Math.sin(elapsed * 0.43) * 0.045, 0);
    for (const side of ["left", "right"]) {
      const s = side === "left" ? 1 : -1;
      const spread = s * (relaxed ? 0.10 : 0.055);
      const a = cal.thigh;
      const upperDir = new THREE.Vector3(Math.sin(spread), Math.sin(a), Math.cos(a) * Math.cos(spread)).normalize();
      const hinge = new THREE.Vector3(Math.cos(spread), 0, -Math.sin(spread));
      const upper = egKinSegmentQ(upperDir, hinge);
      const lowerAngle = cal.lower[side];
      const lowerDir = new THREE.Vector3(Math.sin(spread) * 0.35, -Math.cos(lowerAngle), Math.sin(lowerAngle)).normalize();
      const lower = egKinSegmentQ(lowerDir, hinge);
      navSetAbs(vrm, side + "UpperLeg", upper);
      navSetAbs(vrm, side + "LowerLeg", lower);
      const foot = egKinQ(cal.foot[side], spread * 0.6, 0, "YXZ");
      navSetAbs(vrm, side + "Foot", foot);
      navSet(vrm, side + "Toes", 0, 0, 0);
    }
  } else {
    navSet(vrm, "hips", -Math.PI / 2, 0, 0);
    navSet(vrm, "spine", cal.lift * 0.20, 0, 0);
    navSet(vrm, "chest", cal.lift * 0.30 + breath * 0.008, 0, 0);
    navSet(vrm, "upperChest", cal.lift * 0.15 + breath * 0.006, 0, 0);
    navSet(vrm, "neck", cal.lift * 0.35, 0, 0);
    navSet(vrm, "head", cal.head + Math.sin(elapsed * 0.51) * 0.012,
      Math.sin(elapsed * 0.37) * 0.055, Math.sin(elapsed * 0.31) * 0.015);
    for (const side of ["left", "right"]) {
      const s = side === "left" ? 1 : -1;
      // Relaxed legs, with a very slight outward angle and soft knee flexion.
      navSet(vrm, side + "UpperLeg", (cal.legDrop || 0) + (side === "right" ? -0.035 : 0), 0, s * 0.045);
      navSet(vrm, side + "LowerLeg", side === "right" ? 0.045 : 0.015, 0, 0);
      navSet(vrm, side + "Foot", 0.65, s * 0.10, 0);
      navSet(vrm, side + "Toes", 0.04, 0, 0);
    }
  }
  navSet(vrm, "leftShoulder", 0, 0, -0.035);
  navSet(vrm, "rightShoulder", 0, 0, 0.035);
  const gaze = lying ? 0.025 : 0.045;
  navSet(vrm, "leftEye", Math.sin(elapsed * 0.61) * 0.018, Math.sin(elapsed * 0.47) * gaze, 0);
  navSet(vrm, "rightEye", Math.sin(elapsed * 0.61) * 0.018, Math.sin(elapsed * 0.47) * gaze, 0);
  novaRoot.updateMatrixWorld(true);
  applyEgKinArmsAndHands(vrm, root, lying ? "LieDown" : relaxed ? "SitRelaxed" : "SitChair", elapsed, 1, true);
  h.update();
  novaRoot.updateMatrixWorld(true);
  return st;
}

function navFloorUnder(node) {
  const p = navToRoom(node, new THREE.Vector3());
  return p.y;
}

function navCalibrateVrm(vrm, root, f) {
  const saved = navSnapshot(vrm);
  const savedPos = novaRoot.position.clone(), savedQ = novaRoot.quaternion.clone();
  const cal = {
    vrm, key: f.key, lean: f.lean || 0, thigh: 0,
    lower: { left: 0, right: 0 }, foot: { left: 0, right: 0 },
    lift: 0, head: 0, u: 0, y: 0, z: 0,
  };
  // Work in an unrotated root; samples below are relative to the hip bone.
  novaRoot.quaternion.identity();
  novaRoot.position.set(0, 0, 0);
  novaRoot.updateMatrixWorld(true);

  const st = getEgKinBodyState(vrm, root);
  const furnitureBase = navFloorUnder(f.node);
  const floor = -furnitureBase; // room floor expressed relative to furniture origin

  if (f.key !== "bed") {
    const sofa = f.key === "loungePod" || f.key === "loungeSofa";
    cal.lean = sofa ? -0.52 : -0.50;
    const ankle = egKinAnkleHeight(st, "left", new THREE.Quaternion(), 0);

    // Follow the measured slope of the cushion.
    const rear = navSurface(f, 0, f.back + 0.16);
    const front = navSurface(f, 0, f.front - 0.10);
    const slope = rear !== null && front !== null
      ? Math.atan2(front - rear, Math.max(0.1, f.front - 0.10 - (f.back + 0.16))) : 0;
    cal.thigh = sofa ? -0.055 : THREE.MathUtils.clamp(slope * 0.35, 0, 0.045);

    const support = (samples, z) => {
      let required = -Infinity;
      for (const s of samples) {
        if (!/^(hips|leftUpperLeg|rightUpperLeg)$/.test(s.name)) continue;
        const zz = z + s.p.z;
        if (zz > f.front - 0.015) continue;
        const surface = navSurface(f, cal.u + s.p.x, zz);
        if (surface === null || surface > f.seat + 0.115) continue;
        required = Math.max(required, surface - s.p.y);
      }
      return Number.isFinite(required) ? required + 0.003 : f.seat + 0.18;
    };

    const fitFeet = (forwardAngle = 0) => {
      navPoseVrm(vrm, root, f, cal, 0);
      for (const side of ["left", "right"]) {
        const leg = st.legs[side];
        const knee = navBonePos(vrm, side + "LowerLeg");
        const drop = cal.y + knee.y - (floor + ankle);
        const natural = drop < leg.l2
          ? Math.acos(THREE.MathUtils.clamp(drop / leg.l2, -0.2, 1)) : 0.03;
        cal.lower[side] = Math.max(forwardAngle, natural);
        cal.foot[side] = 0;
      }

      // Keep the soles flat whenever the seat height permits.
      for (const side of ["left", "right"]) {
        const leg = st.legs[side];
        const knee = navBonePos(vrm, side + "LowerLeg");
        const drop = cal.y + knee.y - (floor + ankle);
        if (drop <= leg.l2) {
          const natural = Math.acos(THREE.MathUtils.clamp(drop / leg.l2, -0.2, 1));
          // A forward clearance angle raises the foot; use the angle that
          // preserves floor contact and let the position search clear the seat.
          cal.lower[side] = natural;
          if (forwardAngle > natural) {
            // Extend forward only if the resulting sole can still reach the floor.
            cal.lower[side] = forwardAngle;
          }
        } else {
          cal.lower[side] = 0.03;
        }
        cal.foot[side] = 0;
      }
      navPoseVrm(vrm, root, f, cal, 0);
      let samples = navSampleBody(vrm, root);
      for (const side of ["left", "right"]) {
        const feet = samples.filter((q) => q.name === side + "Foot" || q.name === side + "Toes");
        if (!feet.length) continue;
        const low = Math.min(...feet.map((q) => q.p.y)) + cal.y;
        const error = low - (floor + 0.002);
        const leg = st.legs[side];
        if (error < -0.001) {
          const drop = leg.l2 * Math.cos(cal.lower[side]) + error;
          cal.lower[side] = Math.acos(THREE.MathUtils.clamp(drop / leg.l2, -0.2, 1));
        } else if (error > 0.003) {
          cal.foot[side] = THREE.MathUtils.clamp(error * 4.5, 0, 0.38);
        }
      }

      navPoseVrm(vrm, root, f, cal, 0);
      return navSampleBody(vrm, root);
    };

    // Lower the knees on higher seats so the feet can rest naturally.
    if (sofa) {
      let chosen = cal.thigh;
      for (const angle of [-0.055, -0.08, -0.105, -0.13, -0.155]) {
        cal.thigh = angle;
        navPoseVrm(vrm, root, f, cal, 0);
        const samples = navSampleBody(vrm, root);
        const knee = navBonePos(vrm, "leftLowerLeg");
        const z = f.front + 0.055 - knee.z;
        const y = support(samples, z);
        chosen = angle;
        if (y + knee.y <= floor + ankle + st.legs.left.l2 + 0.012) break;
      }
      cal.thigh = chosen;
    }

    navPoseVrm(vrm, root, f, cal, 0);
    let initial = navSampleBody(vrm, root);
    const knee = navBonePos(vrm, "leftLowerLeg").add(navBonePos(vrm, "rightLowerLeg")).multiplyScalar(0.5);
    const edgeZ = f.front - knee.z;

    // Find the position at which the back meets the measured backrest.
    let backZ = -Infinity;
    const initialY = support(initial, edgeZ);
    for (const s of initial) {
      if (!/^(hips|spine|chest|upperChest)$/.test(s.name)) continue;
      const y = initialY + s.p.y;
      if (y < f.seat + 0.10) continue;
      backZ = Math.max(backZ, navBackAt(f, y) - s.p.z);
    }
    if (!Number.isFinite(backZ)) backZ = edgeZ - 0.12;
    backZ += 0.006;

    const collisions = (samples) => {
      let count = 0;
      for (const s of samples) {
        if (!/(LowerLeg|Foot|Toes)$/.test(s.name)) continue;
        const y = cal.y + s.p.y, z = cal.z + s.p.z;
        const surface = navSurface(f, cal.u + s.p.x, z);
        if (surface !== null && y < surface - 0.008 && y > 0.06) count++;
      }
      return count;
    };

    // Prefer the rearmost position whose lower legs clear the front of the seat.
    // Start near the front edge and allow a modest backward shift when angling
    // the shins forward keeps both the calves and heels clear.
    let best = null;
    const start = Math.max(backZ, edgeZ - (sofa ? 0.10 : 0.16));
    const end = edgeZ + 0.16;
    for (let z = start; z <= end + 1e-6; z += 0.02) {
      cal.z = z;
      cal.y = support(initial, z);
      for (const forwardAngle of [0, 0.12, 0.22]) {
        const samples = fitFeet(forwardAngle);
        const hits = collisions(samples);
        let footLow = Infinity;
        for (const s of samples) {
          if (/(Foot|Toes)$/.test(s.name)) footLow = Math.min(footLow, cal.y + s.p.y);
        }
        const footError = Math.abs(footLow - floor);
        const score = Math.max(0, hits - 2) * 0.8 + (z - backZ) * 12 + forwardAngle * 0.8 + footError * 20;
        if (!best || score < best.score) {
          best = {
            score, z: cal.z, y: cal.y,
            lower: { ...cal.lower }, foot: { ...cal.foot },
          };
        }
      }
    }
    if (best) {
      cal.z = best.z; cal.y = best.y;
      cal.lower = best.lower; cal.foot = best.foot;
    }

    // Recline the torso toward the measured backrest without penetrating it.
    const originalLean = cal.lean;
    const limit = sofa ? -0.62 : -0.70;
    let chosenLean = originalLean;
    for (let lean = originalLean; lean >= limit - 1e-6; lean -= 0.025) {
      cal.lean = lean;
      navPoseVrm(vrm, root, f, cal, 0);
      const samples = navSampleBody(vrm, root);
      let gap = Infinity;
      for (const sample of samples) {
        if (!/^(spine|chest|upperChest|neck|head)$/.test(sample.name)) continue;
        const y = cal.y + sample.p.y;
        if (y < f.seat + 0.10) continue;
        gap = Math.min(gap, cal.z + sample.p.z - navBackAt(f, y));
      }
      if (gap < 0.004) break;
      chosenLean = lean;
      if (gap < 0.018) break;
    }
    cal.lean = chosenLean;

    if (f.key === "loungeSofa") {
      // The Lounge sofa has a low plinth (~0.10 m) jutting out in front of the seat cushions.
      // With near-vertical shins the feet land on that plinth and sink into it, so swing the
      // shins forward until the heels clear the plinth front, keeping the soles on the floor.
      const plinthTop = 0.10;
      let plinthFront = null;
      for (let z = f.front; z <= f.fMax + 0.4; z += 0.02) {
        const y = navSurface(f, 0, z);
        if (y !== null && y > plinthTop - 0.04 && y < f.seat - 0.15) plinthFront = z;
      }
      if (plinthFront !== null) {
        // ~0.55 rad puts the heels just past the plinth front with flat soles at floor/plinth-edge
        // height (measured: 0 penetration, no floating). Larger angles lift the feet off the floor.
        const angle = 0.55;
        cal.lower.left = angle; cal.lower.right = angle;
        cal.foot.left = 0; cal.foot.right = 0;
        navPoseVrm(vrm, root, f, cal, 0);
      }
    }
  } else {
    // Choose the pillow on the side of the bed facing the middle of the room.
    let pillow = f.pillows[0];
    let best = Infinity;
    for (const p of f.pillows) {
      const room = navToRoom(f.node, navLocal(f, p.u, p.z, p.y));
      const d = Math.hypot(room.x, room.z + 1.55);
      if (d < best) { best = d; pillow = p; }
    }
    cal.pillow = { ...pillow };

    const place = () => {
      navPoseVrm(vrm, root, f, cal, 0);
      const samples = navSampleBody(vrm, root);
      const head = samples.filter((s) => s.name === "head");
      const hb = new THREE.Box3();
      for (const s of head) hb.expandByPoint(s.p);
      const hc = hb.isEmpty() ? navBonePos(vrm, "head") : hb.getCenter(new THREE.Vector3());
      cal.u = pillow.u - hc.x;
      cal.z = pillow.z + 0.035 - hc.z;

      let required = -Infinity;
      for (const s of samples) {
        if (!/^(hips|spine|leftUpperLeg|rightUpperLeg|leftLowerLeg|rightLowerLeg)$/.test(s.name)) continue;
        const surface = navSurface(f, cal.u + s.p.x, cal.z + s.p.z);
        if (surface === null) continue;
        const d = surface - s.p.y;
        required = Math.max(required, d);
      }
      cal.y = (Number.isFinite(required) ? required : f.mattress + 0.14) + 0.003;
      return samples;
    };

    // Raise the upper body and neck until the back of the head meets the pillow.
    let lo = 0, hi = 1.25;
    for (let i = 0; i < 9; i++) {
      cal.lift = (lo + hi) / 2;
      cal.head = -cal.lift * 0.55;
      const samples = place();
      let headRequired = -Infinity;
      for (const s of samples) {
        if (!/^(head|neck|chest|upperChest|leftShoulder|rightShoulder)$/.test(s.name)) continue;
        const surface = navSurface(f, cal.u + s.p.x, cal.z + s.p.z);
        if (surface !== null) headRequired = Math.max(headRequired, surface - s.p.y);
      }
      if (headRequired > cal.y) lo = cal.lift;
      else hi = cal.lift;
    }
    cal.lift = hi;
    cal.head = -cal.lift * 0.55;
    place();

    // Lower the relaxed legs toward the mattress without sinking into it.
    let legLo = 0, legHi = 0.24;
    for (let i = 0; i < 8; i++) {
      cal.legDrop = (legLo + legHi) / 2;
      navPoseVrm(vrm, root, f, cal, 0);
      const samples = navSampleBody(vrm, root);
      let clear = Infinity;
      for (const sample of samples) {
        if (!/(UpperLeg|LowerLeg|Foot|Toes)$/.test(sample.name)) continue;
        const surface = navSurface(f, cal.u + sample.p.x, cal.z + sample.p.z);
        if (surface !== null) clear = Math.min(clear, cal.y + sample.p.y - surface);
      }
      if (clear < 0.003) legHi = cal.legDrop;
      else legLo = cal.legDrop;
    }
    cal.legDrop = legLo;
    navPoseVrm(vrm, root, f, cal, 0);
  }

  novaRoot.position.copy(savedPos);
  novaRoot.quaternion.copy(savedQ);
  navRestore(vrm, saved);
  vrm.humanoid.update();
  novaRoot.updateMatrixWorld(true);
  return cal;
}

function navClamp(p, margin = 0.30) {
  // Walkable area = main room + doorway + attached lounge (see loungeNavConstrain).
  const [x, z] = loungeNavConstrain(p.x, p.z, margin);
  p.x = x; p.z = z;
  return p;
}

function navObstacles() {
  const list = [];
  for (const def of PROP_DEFS) {
    const node = propNodes[def.key];
    if (!node || !isChainVisible(node) || def.key === "floorPad" || def.floating) continue;
    const box = navLocalBounds(node);
    if (box.isEmpty()) continue;
    const m = navMatrix(node);
    const world = box.clone().applyMatrix4(m);
    if (world.min.y > 1.15 || world.max.y < 0.20) continue;
    // Small objects resting on the desk are covered by the desk itself.
    if (def.pos[1] > 0.2 && def.key !== "fireplace") continue;
    list.push({ key: def.key, box, inv: m.clone().invert(), scale: node.scale.x || 1 });
  }
  if (holoMonitor.visible) {
    list.push({ key: "holoMonitor", box: monitorObstacleBox, inv: navMatrix(holoMonitor).invert(), scale: 1 });
  }
  if (typeof loungePropNodes !== "undefined") {
    for (const key of LOUNGE_NAV_OBSTACLES) {
      const node = loungePropNodes[key];
      if (!node || !isChainVisible(node)) continue;
      const box = navLocalBounds(node);
      if (box.isEmpty()) continue;
      const m = navMatrix(node);
      list.push({ key, box, inv: m.clone().invert(), scale: node.scale.x || 1 });
    }
  }
  return list;
}

function navBlocked(p, obstacles, radius = 0.20) {
  if (!loungeNavContains(p.x, p.z, Math.max(0.27, radius + 0.05))) return true;
  const v = new THREE.Vector3();
  for (const o of obstacles) {
    v.set(p.x, 0, p.z).applyMatrix4(o.inv);
    const r = radius / o.scale;
    if (v.x > o.box.min.x - r && v.x < o.box.max.x + r &&
        v.z > o.box.min.z - r && v.z < o.box.max.z + r) return true;
  }
  return false;
}

function navSegmentClear(a, b, obstacles, radius = 0.20) {
  const d = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(1, Math.ceil(d / 0.08));
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    p.lerpVectors(a, b, i / n);
    if (navBlocked(p, obstacles, radius)) return false;
  }
  return true;
}

function navNearestFree(point, obstacles, radius = 0.20, maxDistance = 3) {
  const p = navClamp(new THREE.Vector3(point.x, 0, point.z));
  if (!navBlocked(p, obstacles, radius)) return p;
  for (let r = 0.10; r <= maxDistance; r += 0.10) {
    let best = null, bestD = Infinity;
    const count = Math.max(12, Math.ceil(r * 40));
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2;
      const q = navClamp(new THREE.Vector3(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r));
      if (!navBlocked(q, obstacles, radius)) {
        const d = q.distanceTo(p);
        if (d < bestD) { bestD = d; best = q; }
      }
    }
    if (best) return best;
  }
  return p;
}

function navFindPath(start, goal, obstacles = navObstacles(), radius = 0.20) {
  const a = new THREE.Vector3(start.x, 0, start.z);
  const b = new THREE.Vector3(goal.x, 0, goal.z);
  if (a.distanceTo(b) < 0.025) return [b];
  if (navSegmentClear(a, b, obstacles, radius)) return [b];

  const step = 0.15;
  // Grid spans the main room AND the attached lounge so paths can cross the doorway.
  const minX = Math.min(-ROOM.halfW, LOUNGE.x0) + 0.30, minZ = ROOM.zBack + 0.30;
  const maxX = Math.max(ROOM.halfW, LOUNGE.x1) - 0.30, maxZ = LOUNGE.z1 - 0.30;
  const nx = Math.floor((maxX - minX) / step) + 1;
  const nz = Math.floor((maxZ - minZ) / step) + 1;
  const point = (k) => new THREE.Vector3(minX + (k % nx) * step, 0, minZ + Math.floor(k / nx) * step);
  const blocked = new Uint8Array(nx * nz);
  for (let k = 0; k < blocked.length; k++) blocked[k] = navBlocked(point(k), obstacles, radius) ? 1 : 0;

  const nearest = (p) => {
    let best = -1, bd = Infinity;
    for (let k = 0; k < blocked.length; k++) {
      if (blocked[k]) continue;
      const q = point(k), d = q.distanceToSquared(p);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  const s = nearest(a), g = nearest(b);
  if (s < 0 || g < 0) return [b];

  const costs = new Float32Array(nx * nz).fill(Infinity);
  const prev = new Int32Array(nx * nz).fill(-1);
  const closed = new Uint8Array(nx * nz);
  const heap = [];
  const push = (k, score) => {
    heap.push({ k, score });
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].score <= heap[i].score) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      while (true) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l].score < heap[m].score) m = l;
        if (r < heap.length && heap[r].score < heap[m].score) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top.k;
  };
  const heuristic = (k) => Math.hypot((k % nx) - (g % nx), Math.floor(k / nx) - Math.floor(g / nx));
  costs[s] = 0;
  push(s, heuristic(s));
  while (heap.length) {
    const k = pop();
    if (closed[k]) continue;
    if (k === g) break;
    closed[k] = 1;
    const x = k % nx, z = Math.floor(k / nx);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue;
      const xx = x + dx, zz = z + dz;
      if (xx < 0 || zz < 0 || xx >= nx || zz >= nz) continue;
      const q = zz * nx + xx;
      if (blocked[q] || closed[q]) continue;
      if (dx && dz && (blocked[z * nx + xx] || blocked[zz * nx + x])) continue;
      const c = costs[k] + Math.hypot(dx, dz);
      if (c < costs[q]) {
        costs[q] = c; prev[q] = k;
        push(q, c + heuristic(q));
      }
    }
  }
  if (!Number.isFinite(costs[g])) return null;
  const raw = [];
  for (let k = g; k !== -1; k = prev[k]) {
    raw.push(point(k));
    if (k === s) break;
  }
  raw.reverse();
  raw.push(b);
  const result = [];
  let current = a, i = 0;
  while (i < raw.length) {
    let j = raw.length - 1;
    while (j > i && !navSegmentClear(current, raw[j], obstacles, radius)) j--;
    result.push(raw[j].clone());
    current = raw[j];
    i = j + 1;
  }
  return result;
}

function monFindPath(start, goal) {
  const obstacles = navObstacles();
  for (const radius of [0.20, 0.15, 0.12, 0.08]) {
    const path = navFindPath(start, goal, obstacles, radius);
    if (path) return path;
  }
  return null;
}

function navGroundHeight(p) {
  const pad = propNodes.floorPad;
  if (!pad || !isChainVisible(pad)) return 0;
  const f = navFurniture("floorPad");
  const local = navFromRoom(pad, new THREE.Vector3(p.x, 0, p.z));
  const r = Math.hypot(local.x - f.cx, local.z - f.cz);
  if (r > f.radius) return 0;
  const top = navToRoom(pad, new THREE.Vector3(local.x, f.top, local.z)).y;
  // Preserve the established standing height on the projection pad.
  const measured = Math.abs(top - 0.16) < 0.04 ? 0.16 : top;
  return measured * (1 - navSmooth((r - f.radius * 0.78) / (f.radius * 0.22)));
}

function navCenter() {
  const pad = propNodes.floorPad;
  if (!pad) return { position: new THREE.Vector3(0, 0.16, -2.52), yaw: 0 };
  const f = navFurniture("floorPad");
  const p = navToRoom(pad, new THREE.Vector3(f.cx, f.top, f.cz));
  p.y = navGroundHeight(p);
  return { position: p, yaw: navNodeYaw(pad, 0) };
}

function navApproachCandidates(f) {
  const candidates = [];
  const add = (u, z, preference) => {
    const local = navLocal(f, u, z, 0);
    const p = navToRoom(f.node, local);
    p.y = 0;
    candidates.push({ local, p, preference });
  };
  if (f.key === "bed") {
    const mid = (f.fMin + f.fMax) * 0.5;
    for (const side of [-1, 1]) {
      const edge = side < 0 ? f.uMin : f.uMax;
      for (const dz of [0, -0.35, 0.35]) add(edge + side * 0.36, mid + dz, Math.abs(dz) * 0.5);
    }
    // Side edges only: Nova sits on the side of the mattress, never climbs over the foot.
  } else {
    const front = Math.max(f.front, f.fMax);
    add(0, front + 0.34, 0);
    add(-0.28, front + 0.34, 0.15);
    add(0.28, front + 0.34, 0.15);
    // The commander chair faces a nearby desk; approach from either side if needed.
    for (const side of [-1, 1]) {
      const edge = side < 0 ? f.uMin : f.uMax;
      add(edge + side * 0.34, f.front - 0.05, 0.65);
      add(edge + side * 0.34, (f.back + f.front) * 0.5, 0.85);
      add(edge + side * 0.34, f.front + 0.25, 0.45);
    }
  }
  return candidates;
}

function navChooseApproach(f) {
  const obstacles = navObstacles();
  const candidates = navApproachCandidates(f);
  candidates.sort((a, b) =>
    (a.preference + a.p.distanceTo(novaRoot.position) * 0.12) -
    (b.preference + b.p.distanceTo(novaRoot.position) * 0.12));
  let fallback = null;
  for (const c of candidates) {
    if (navBlocked(c.p, obstacles, 0.18)) continue;
    const path = navFindPath(novaRoot.position, c.p, obstacles);
    if (path) return { ...c, path };
    if (!fallback) fallback = c;
  }
  for (const c of candidates) {
    const p = navNearestFree(c.p, obstacles, 0.18, 1.2);
    const path = navFindPath(novaRoot.position, p, obstacles);
    if (path) {
      const local = navFromRoom(f.node, p);
      return { local, p, path };
    }
  }
  const c = fallback || candidates[0];
  return { ...c, path: [c.p.clone()] };
}

function navSetAnim(name) {
  if (state.currentAnim === name) return;
  navInternalAnim = true;
  try { playAnimation(name); } finally { navInternalAnim = false; }
}

function navDisplayAnimation() {
  if (nav.furniture === "bed" && bedSeq.active && nav.weight > 0.001) {
    return bedSeq.stage === "lie" || bedSeq.stage === "recline" ? "LieDown" : "BedSit";
  }
  if (nav.furniture && nav.weight > 0.001) {
    const target = Object.values(NAV_TARGETS).find((t) => t.key === nav.furniture);
    if (target) return target.pose;
  }
  return state.currentAnim;
}

function navSyncUI() {
  const status = document.getElementById("nova-move-status");
  if (!status) return;
  let label = "Center";
  if (nav.action === "floor") label = nav.request?.presenter ? "Monitor" : "Floor";
  else if (nav.action === "bedSit") label = "Bed (Sit)";
  else if (nav.action === "bed") label = "Bed (Lie Down)";
  else if (NAV_TARGETS[nav.action]) label = NAV_TARGETS[nav.action].label;
  if (nav.phase === "walk") label = "Walking to " + label;
  else if (nav.phase === "turn") label = "Turning";
  else if (nav.furniture === "bed" && bedSeq.active && ["enter", "rest", "exit"].includes(nav.phase)) {
    label = { sitDown: "Sitting on bed", sit: "Bed (Sit)", recline: "Lying down", lie: "Bed (Lie Down)", sitUp: "Sitting up", standUp: "Standing up" }[bedSeq.stage] || label;
  }
  else if (nav.phase === "enter") label = nav.furniture === "bed" ? "Lying down" : "Sitting down";
  else if (nav.phase === "exit") label = "Standing up";
  else if (nav.phase === "free" && nav.action === "stand") label = "Standing";
  if (status.textContent !== label) status.textContent = label;
  document.querySelectorAll("[data-nova-move]").forEach((b) => {
    const active = b.dataset.novaMove === nav.action && !(nav.furniture === "bed" && bedSeq.active && bedSeq.exitStand);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const tap = document.getElementById("btn-nova-tap-floor");
  if (tap) {
    tap.classList.toggle("active", nav.tap);
    tap.setAttribute("aria-pressed", String(nav.tap));
    tap.textContent = "Tap Floor to Walk" + (nav.tap ? ": ON" : "");
  }
  const hint = document.getElementById("nova-move-hint");
  if (hint) hint.hidden = !nav.tap;
  const pill = document.getElementById("pill-anim");
  const display = navDisplayAnimation();
  if (pill) pill.textContent = NAV_POSE_LABELS[display] || ANIM_LABELS[display] || display;
}

const navMarker = new THREE.Group();
navMarker.name = "novaWalkTarget";
{
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.20, 0.235, 48),
    new THREE.MeshBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  const inner = new THREE.Mesh(
    new THREE.CircleGeometry(0.055, 24),
    new THREE.MeshBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
  );
  inner.rotation.x = -Math.PI / 2;
  navMarker.add(ring, inner);
  navMarker.visible = false;
  navMarker.renderOrder = 5;
  roomRoot.add(navMarker);
}

function navShowMarker(p) {
  navMarker.position.set(p.x, navGroundHeight(p) + 0.012, p.z);
  navMarker.visible = true;
  nav.markerTime = 0;
}

function navBeginExit() {
  if (!nav.furniture) return;
  nav.phase = "exit";
  nav.exitWeight = Math.max(nav.weight, 0.0001);
  nav.exitFromPos = novaRoot.position.clone();
  nav.exitFromQ = novaRoot.quaternion.clone();
  const exitNode = propNodes[nav.furniture];
  nav.exitLocal = navFromRoom(exitNode, novaRoot.position);
  nav.exitLocalYaw = navAngle(navYaw(novaRoot.quaternion) - navNodeYaw(exitNode, 0));
  nav.exitT = 0;
  nav.exitDuration = (nav.furniture === "bed" ? 1.15 : 0.85) * Math.max(0.35, nav.weight);
  navSetAnim("Idle");
}

function navFinishStanding() {
  nav.furniture = null;
  nav.weight = 0;
  nav.calibration = null;
  nav.poseData = null;
  navRestoreMeshy();
}

function navStartRequest(req) {
  nav.request = req;
  if (req.type === "stand") {
    nav.phase = "free";
    nav.action = "stand";
    nav.path = [];
    navSetAnim(req.anim || "Idle");
    navSyncUI();
    return;
  }
  nav.action = req.type;
  nav.phase = "walk";
  nav.path = [];
  nav.pathIndex = 0;
  nav.repath = 0;
  navPlan();
  navSyncUI();
}

// Lounge sofa: the coffee table sits right in front of it, so the generic front approach
// (front + 0.34) lands on the table and the side fallback is across an armrest. Stand in the
// narrow gap between the coffee table and the sofa front instead, and route there through the
// doorway and around the coffee table (the 0.20 m grid can disconnect across the main room).
function loungeSofaPlanApproach(f) {
  const obstacles = navObstacles();
  const front = Math.max(f.front, f.fMax);
  let best = null;
  for (const dist of [0.30, 0.27, 0.33, 0.24, 0.36, 0.22]) {
    for (const u of [0, -0.18, 0.18, -0.32, 0.32]) {
      const local = navLocal(f, u, front + dist, 0);
      const p = navToRoom(f.node, local);
      p.y = 0;
      if (navBlocked(p, obstacles, 0.17)) continue;
      best = { local, p };
      break;
    }
    if (best) break;
  }
  if (!best) {
    const local = navLocal(f, 0, front + 0.28, 0);
    const p = navToRoom(f.node, local);
    p.y = 0;
    best = { local, p: navNearestFree(p, obstacles, 0.17, 0.6) };
    best.local = navFromRoom(f.node, best.p);
  }
  const goal = best.p;
  const start = novaRoot.position.clone();
  start.y = 0;
  const path = [];
  const push = (q) => {
    const v = new THREE.Vector3(q.x, 0, q.z);
    if (!path.length || path[path.length - 1].distanceTo(v) > 0.03) path.push(v);
  };
  const seg = (a, b, r = 0.15) => {
    const part = navFindPath(a, b, obstacles, r);
    if (part && part.length) { for (const q of part) push(q); return true; }
    return false;
  };
  const sSide = loungeSideOf(start.z);
  if (sSide === "main") {
    const wMain = new THREE.Vector3(LOUNGE_DOOR_CX, 0, ROOM.zFront - 0.55);
    const wLounge = new THREE.Vector3(LOUNGE_DOOR_CX, 0, LOUNGE.z0 + 0.55);
    if (!seg(start, wMain)) push(wMain);
    push(wLounge);
    start.copy(wLounge);
  }
  // Around the coffee table: try direct, otherwise pass beside it on the side closer to Nova.
  if (!navSegmentClear(start, goal, obstacles, 0.17)) {
    const table = loungePropNodes.loungeCoffeeTable;
    let routed = false;
    if (table) {
      const tb = navLocalBounds(table).clone().applyMatrix4(navMatrix(table));
      const sides = [tb.min.x - 0.36, tb.max.x + 0.36].sort((a, b) => Math.abs(a - start.x) - Math.abs(b - start.x));
      const zc = (tb.min.z + tb.max.z) * 0.5;
      for (const sx of sides) {
        const a = new THREE.Vector3(sx, 0, Math.min(start.z, tb.min.z - 0.25));
        const b = new THREE.Vector3(sx, 0, Math.max(goal.z, tb.max.z + 0.05));
        if (navBlocked(a, obstacles, 0.17) || navBlocked(b, obstacles, 0.17)) continue;
        if (!navSegmentClear(a, b, obstacles, 0.17)) continue;
        if (!seg(start, a)) push(a);
        push(b);
        if (navSegmentClear(b, goal, obstacles, 0.17)) { routed = true; break; }
      }
      if (!routed) routed = seg(start, goal);
    }
    if (!routed) push(goal);
  }
  push(goal);
  nav.approach = best.local.clone();
  nav.destination = goal.clone();
  nav.path = path.length ? path : [goal.clone()];
}

function navPlan() {
  const req = nav.request;
  if (!req) return;
  if (req.type === "center" || req.type === "floor") {
    const dest = req.type === "center" ? navCenter().position : req.point.clone();
    nav.destination = dest.clone();
    nav.path = (req.presenter ? monFindPath(novaRoot.position, dest) : navFindPath(novaRoot.position, dest)) || [dest.clone()];
  } else {
    const f = navFurniture(NAV_TARGETS[req.type].key);
    const choice = navChooseApproach(f);
    nav.destination = choice.p.clone();
    nav.path = choice.path;
    nav.approach = choice.local.clone();
    nav.targetMatrix = navMatrix(f.node);
    if (f.key === "loungeSofa") loungeSofaPlanApproach(f);
    if (f.key === "bed") {
      // Walk to the standing spot beside the mattress edge used for the edge sit.
      bedSeq.side = bedChooseSide(f, choice.local);
      bedSeq.avatarCal = null;
      bedEnsureCalibrations(f);
      const local = bedStandLocal(f);
      const p = navToRoom(f.node, local);
      p.y = 0;
      const obstacles = navObstacles();
      const goal = navBlocked(p, obstacles, 0.18) ? navNearestFree(p, obstacles, 0.18, 0.6) : p;
      const path = navFindPath(novaRoot.position, goal, obstacles);
      nav.approach = navFromRoom(f.node, goal);
      nav.destination = goal.clone();
      nav.path = path || [goal.clone()];
    }
  }
  nav.pathIndex = 0;
}

function novaMoveTo(type, point = null) {
  if (!novaRoot || !propNodes.floorPad || !document.getElementById("loader")?.classList.contains("hidden")) return false;
  if (type !== "floor" && !NAV_TARGETS[type]) return false;
  const req = { type };
  if (type === "floor") {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return false;
    const obstacles = navObstacles();
    const p = navClamp(new THREE.Vector3(point.x, 0, point.z));
    if (navBlocked(p, obstacles)) {
      const free = navNearestFree(p, obstacles, 0.20, 0.65);
      if (navBlocked(free, obstacles)) {
        showXRToast("Choose an open spot on the floor", 1600);
        return false;
      }
      req.point = free;
    } else req.point = p;
  } else if (type !== "center") {
    const key = NAV_TARGETS[type].key;
    const node = propNodes[key];
    if (!node) return false;
    if (!isChainVisible(node)) {
      showXRToast("Show " + propLabel(key) + " before moving Nova there", 1800);
      return false;
    }
  }
  monInterrupt();
  clearTimeout(talkReturnTimer);
  nav.used = true;
  if (type === "floor") navShowMarker(req.point);
  else navMarker.visible = false;

  if (nav.furniture === "bed" && bedSeq.active) {
    bedRequest(req);
    return true;
  }
  if (nav.furniture) {
    const key = NAV_TARGETS[type]?.key;
    if (key === nav.furniture && (nav.phase === "rest" || nav.phase === "enter")) {
      navSyncUI();
      return true;
    }
    nav.request = req;
    if (nav.phase !== "exit") navBeginExit();
    navSyncUI();
    return true;
  }
  navStartRequest(req);
  return true;
}

// Called by every existing animation control, including voice and XR screens.
function navInterceptAnimation(name) {
  if (navInternalAnim) return false;
  monInterrupt();
  if (nav.furniture === "bed" && bedSeq.active) {
    bedRequest({ type: "stand", anim: name });
    return true;
  }
  if (nav.furniture) {
    nav.request = { type: "stand", anim: name };
    if (nav.phase !== "exit") navBeginExit();
    navSyncUI();
    return true;
  }
  if (nav.phase === "walk" || nav.phase === "turn") {
    nav.phase = "free";
    nav.request = null;
    nav.path = [];
    nav.action = "stand";
    navMarker.visible = false;
    navSyncUI();
  }
  return false;
}

function navReset() {
  bedSeq.active = false;
  bedSeq.stage = null;
  bedSeq.after = null;
  monInterrupt();
  const wasUsed = nav.used;
  nav.phase = "free";
  nav.request = null;
  nav.path = [];
  nav.action = "center";
  nav.approach = null;
  navMarker.visible = false;
  navFinishStanding();
  if (wasUsed) navSetAnim("Idle");
  navSyncUI();
}

function navTurn(yaw, dt, speed = 7.5) {
  const current = navYaw(novaRoot.quaternion);
  const delta = navAngle(yaw - current);
  const amount = Math.sign(delta) * Math.min(Math.abs(delta), speed * dt);
  novaRoot.quaternion.copy(navQ(current + amount));
  return Math.abs(delta - amount);
}

function navFurniturePoseRoot() {
  const f = navFurniture(nav.furniture);
  if (!f) return null;
  const cal = nav.calibration;
  if (!cal) return null;
  const local = navLocal(f, cal.u, cal.z, cal.y);
  const hip = navToRoom(f.node, local);
  const yaw = navNodeYaw(f.node, f.yaw);
  return { position: hip, quaternion: navQ(yaw), f };
}

function navEnsureCalibration() {
  if (!nav.furniture) return false;
  const f = navFurniture(nav.furniture);
  const vrm = navActiveVrm();
  const avatar = vrm || (state.avatarId === "meshy_b1" ? b1Root : null);
  if (!f || !avatar) return false;
  if (nav.calibration && nav.calibration.avatar === avatar && nav.calibration.key === f.key) return true;
  if (vrm) {
    nav.calibration = navCalibrateVrm(vrm, vrm.scene, f);
  } else {
    nav.calibration = navCalibrateMeshy(f);
  }
  nav.calibration.avatar = avatar;
  return true;
}

function navApplyTransitionRoot() {
  if (!navEnsureCalibration()) return;
  const target = navFurniturePoseRoot();
  if (!target) return;
  const f = target.f;
  const approach = navToRoom(f.node, nav.approach || navLocal(f, 0, f.fMax + 0.35));
  approach.y = navGroundHeight(approach);
  const w = navSmooth(nav.weight);
  const approachYaw = navNodeYaw(f.node, f.yaw);

  // The furniture pose stores its hips at novaRoot's origin. Offset the
  // standing endpoint so blending the hip position remains natural.
  if (nav.phase === "exit") {
    const t = navSmooth(nav.exitT);
    // Follow furniture if it moves while Nova is standing up.
    const start = nav.exitLocal
      ? navToRoom(f.node, nav.exitLocal)
      : nav.exitFromPos.clone();
    novaRoot.position.lerpVectors(start, approach, t);
    const startQ = navQ(navNodeYaw(f.node, nav.exitLocalYaw ?? f.yaw));
    novaRoot.quaternion.slerpQuaternions(startQ, navQ(approachYaw), t);
  } else {
    novaRoot.position.lerpVectors(approach, target.position, w);
    const startQ = navQ(nav.enterLocalYaw === undefined ? approachYaw : navNodeYaw(f.node, nav.enterLocalYaw));
    novaRoot.quaternion.slerpQuaternions(startQ, target.quaternion, w);
  }
  if (f.key === "bed") {
    // Lift gently while moving across the side rail, then settle onto the mattress.
    const arc = nav.phase === "exit" ? Math.sin(Math.PI * navSmooth(nav.exitT)) : Math.sin(Math.PI * w);
    novaRoot.position.y += arc * 0.12;
  }
}

function navArrive() {
  const req = nav.request;
  if (!req) { nav.phase = "free"; return; }
  nav.phase = "turn";
  navSetAnim("Idle");
  if (req.type === "center") nav.finalYaw = navCenter().yaw;
  else if (req.type === "floor") nav.finalYaw = req.presenter ? req.yaw : navYaw(novaRoot.quaternion);
  else {
    const f = navFurniture(NAV_TARGETS[req.type].key);
    nav.finalYaw = navNodeYaw(f.node, f.yaw);
    if (f.key === "bed") {
      bedSeq.side = bedChooseSide(f, nav.approach || navFromRoom(f.node, novaRoot.position));
      nav.finalYaw = navNodeYaw(f.node, bedOutwardLocalYaw(f, bedSeq.side));
    }
  }
}

function updateNovaNavigation(dt) {
  if (!novaRoot) return;
  if (navMarker.visible) {
    nav.markerTime += dt;
    const pulse = 1 + Math.sin(nav.markerTime * 5) * 0.06;
    navMarker.scale.setScalar(pulse);
  }
  if (avatarSwitching) return;

  if (isHeld("nova")) {
    // Let the existing XR grab control Nova directly.
    if (nav.furniture || nav.phase !== "free") {
      const p = novaRoot.position.clone();
      const wasFurniture = !!nav.furniture;
      bedSeq.active = false;
      bedSeq.stage = null;
      navFinishStanding();
      nav.phase = "free";
      nav.request = null;
      nav.path = [];
      nav.action = "stand";
      navMarker.visible = false;
      if (wasFurniture) p.y = navGroundHeight(p);
      novaRoot.position.copy(p);
      navSetAnim("Idle");
      navSyncUI();
    }
    return;
  }

  if (nav.phase === "walk") {
    const req = nav.request;
    if (req && NAV_TARGETS[req.type] && req.type !== "center") {
      const node = propNodes[NAV_TARGETS[req.type].key];
      const m = navMatrix(node);
      nav.repath -= dt;
      if (nav.targetMatrix && m.elements.some((v, i) => Math.abs(v - nav.targetMatrix.elements[i]) > 0.002) && nav.repath <= 0) {
        navPlan();
        nav.repath = 0.25;
      }
    } else if (req?.type === "center") {
      const c = navCenter().position;
      if (nav.destination && Math.hypot(c.x - nav.destination.x, c.z - nav.destination.z) > 0.03) navPlan();
    }

    let remaining = dt;
    let moved = false;
    while (remaining > 1e-6 && nav.pathIndex < nav.path.length) {
      const target = nav.path[nav.pathIndex];
      const dx = target.x - novaRoot.position.x, dz = target.z - novaRoot.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.018) {
        novaRoot.position.x = target.x;
        novaRoot.position.z = target.z;
        nav.pathIndex++;
        continue;
      }
      const yaw = Math.atan2(dx, dz);
      const diff = navTurn(yaw, remaining);
      if (diff > 0.65) {
        navSetAnim("Walk");
        break;
      }
      const last = nav.pathIndex === nav.path.length - 1;
      const speed = 0.95 * (last ? THREE.MathUtils.clamp(dist / 0.30, 0.35, 1) : 1);
      const travel = Math.min(dist, speed * remaining);
      novaRoot.position.x += dx / dist * travel;
      novaRoot.position.z += dz / dist * travel;
      navClamp(novaRoot.position, 0.20);
      moved = true;
      remaining -= travel / speed;
      if (travel >= dist - 1e-6) nav.pathIndex++;
      else break;
    }
    const ground = navGroundHeight(novaRoot.position);
    novaRoot.position.y += (ground - novaRoot.position.y) * (1 - Math.exp(-14 * dt));
    if (moved) navSetAnim("Walk");
    if (nav.pathIndex >= nav.path.length) navArrive();
  } else if (nav.phase === "turn") {
    const req = nav.request;
    if (req && NAV_TARGETS[req.type] && req.type !== "center") {
      const f = navFurniture(NAV_TARGETS[req.type].key);
      nav.finalYaw = navNodeYaw(f.node, f.yaw);
      if (f.key === "bed") nav.finalYaw = navNodeYaw(f.node, bedOutwardLocalYaw(f, bedSeq.side));
    }
    const diff = navTurn(nav.finalYaw || 0, dt, 6.5);
    const ground = navGroundHeight(novaRoot.position);
    novaRoot.position.y += (ground - novaRoot.position.y) * (1 - Math.exp(-14 * dt));
    if (diff < 0.015) {
      novaRoot.position.y = ground;
      if (req && bedIsType(req.type)) {
        nav.furniture = "bed";
        bedBegin(navFurniture("bed"));
      } else if (req && (req.type === "sofa" || req.type === "chair" || req.type === "loungeSofa")) {
        nav.furniture = NAV_TARGETS[req.type].key;
        const f = navFurniture(nav.furniture);
        nav.approach = navFromRoom(f.node, novaRoot.position);
        nav.enterLocalYaw = navAngle(navYaw(novaRoot.quaternion) - navNodeYaw(f.node, 0));
        nav.calibration = null;
        nav.weight = 0;
        nav.phase = "enter";
        nav.enterDuration = f.key === "bed" ? 1.35 : 1.0;
        navEnsureCalibration();
      } else {
        nav.phase = "free";
        navSetAnim("Idle");
        navMarker.visible = false;
      }
    }
  } else if (nav.furniture === "bed" && bedSeq.active && ["enter", "rest", "exit"].includes(nav.phase)) {
    bedAdvance(dt);
    if (bedSeq.active) bedPlaceRoot();
  } else if (nav.phase === "enter") {
    nav.weight = Math.min(1, nav.weight + dt / nav.enterDuration);
    navApplyTransitionRoot();
    if (nav.weight >= 1) nav.phase = "rest";
  } else if (nav.phase === "rest") {
    navApplyTransitionRoot();
  } else if (nav.phase === "exit") {
    nav.exitT = Math.min(1, nav.exitT + dt / nav.exitDuration);
    nav.weight = nav.exitWeight * (1 - nav.exitT);
    navApplyTransitionRoot();
    if (nav.exitT >= 1) {
      const f = navFurniture(nav.furniture);
      const p = navToRoom(f.node, nav.approach);
      p.y = navGroundHeight(p);
      novaRoot.position.copy(p);
      novaRoot.quaternion.copy(navQ(navNodeYaw(f.node, f.yaw)));
      navFinishStanding();
      nav.phase = "free";
      const req = nav.request;
      if (req) navStartRequest(req);
      else navSetAnim("Idle");
    }
  } else if (nav.used && nav.phase === "free") {
    // Remain grounded if the user previously moved Nova.
    const ground = navGroundHeight(novaRoot.position);
    if (Math.abs(ground - novaRoot.position.y) > 0.0001) {
      novaRoot.position.y += (ground - novaRoot.position.y) * (1 - Math.exp(-14 * dt));
    }
  }
  navSyncUI();
}

let navMeshySaved = null;

function navRestoreMeshy() {
  if (!navMeshySaved) return;
  for (const item of navMeshySaved) {
    item.node.position.copy(item.position);
    item.node.quaternion.copy(item.quaternion);
  }
  navMeshySaved = null;
}

function navMeshyBone(name) {
  return b1Root ? b1Root.getObjectByName(name) : null;
}
function navMeshyPos(node) {
  novaRoot.updateMatrixWorld(true);
  return novaRoot.worldToLocal(node.getWorldPosition(new THREE.Vector3()));
}
function navMeshyAim(name, childName, direction, weight) {
  const bone = navMeshyBone(name), child = navMeshyBone(childName);
  if (!bone || !child) return;
  const a = navMeshyPos(bone), b = navMeshyPos(child);
  const current = b.sub(a);
  if (current.lengthSq() < 1e-10) return;
  current.normalize();
  const delta = new THREE.Quaternion().setFromUnitVectors(current, direction.clone().normalize());
  const rootQ = novaRoot.getWorldQuaternion(new THREE.Quaternion());
  const worldQ = bone.getWorldQuaternion(new THREE.Quaternion());
  const desiredWorld = rootQ.clone().multiply(delta).multiply(rootQ.clone().invert()).multiply(worldQ);
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const desired = parentQ.invert().multiply(desiredWorld);
  bone.quaternion.slerp(desired, weight);
  novaRoot.updateMatrixWorld(true);
}

function navCalibrateMeshy(f) {
  const hips = navMeshyBone("Hips");
  const cal = { key: f.key, u: 0, y: 0, z: 0, meshy: true, lean: f.lean || 0 };
  const savedPos = novaRoot.position.clone(), savedQ = novaRoot.quaternion.clone();
  novaRoot.position.set(0, 0, 0);
  novaRoot.quaternion.identity();
  novaRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(b1Root);
  const height = THREE.MathUtils.clamp(box.max.y - box.min.y, 1.0, 2.3);
  const scale = height / 1.72;
  cal.scale = scale;
  if (f.key === "bed") {
    let pillow = f.pillows[0], best = Infinity;
    for (const p of f.pillows) {
      const r = navToRoom(f.node, navLocal(f, p.u, p.z, p.y));
      const d = Math.hypot(r.x, r.z + 1.55);
      if (d < best) { best = d; pillow = p; }
    }
    cal.u = pillow.u;
    cal.z = pillow.z + 0.59 * scale;
    cal.y = f.mattress + 0.16 * scale;
  } else {
    const upper = navMeshyBone("LeftUpLeg"), lower = navMeshyBone("LeftLeg");
    const length = upper && lower ? navMeshyPos(upper).distanceTo(navMeshyPos(lower)) : 0.42 * scale;
    cal.z = f.front + 0.035 - length;
    cal.y = f.seat + 0.17 * scale;
  }
  cal.hasHips = !!hips;
  novaRoot.position.copy(savedPos);
  novaRoot.quaternion.copy(savedQ);
  novaRoot.updateMatrixWorld(true);
  return cal;
}

function navMeshyOrient(name, upChild, leftName, rightName, upDir, leftDir, weight) {
  const bone = navMeshyBone(name);
  const child = navMeshyBone(upChild);
  const left = navMeshyBone(leftName), right = navMeshyBone(rightName);
  if (!bone || !child || !left || !right) return;
  const basis = (up, across) => {
    const y = up.clone().normalize();
    const x = across.clone().addScaledVector(y, -across.dot(y)).normalize();
    const z = new THREE.Vector3().crossVectors(x, y).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  };
  const current = basis(
    navMeshyPos(child).sub(navMeshyPos(bone)),
    navMeshyPos(left).sub(navMeshyPos(right))
  );
  const desired = basis(upDir, leftDir);
  const delta = desired.multiply(current.invert());
  const rootQ = novaRoot.getWorldQuaternion(new THREE.Quaternion());
  const worldQ = bone.getWorldQuaternion(new THREE.Quaternion());
  const desiredWorld = rootQ.clone().multiply(delta).multiply(rootQ.clone().invert()).multiply(worldQ);
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.slerp(parentQ.invert().multiply(desiredWorld), weight);
  novaRoot.updateMatrixWorld(true);
}

function navApplyMeshyPose() {
  if (b1Root && nav.furniture === "bed" && bedSeq.active) { bedApplyMeshyPose(); return; }
  if (!b1Root || !nav.furniture || nav.weight <= 0 || !navEnsureCalibration()) return;
  const f = navFurniture(nav.furniture), cal = nav.calibration;
  const w = navSmooth(nav.weight);
  const hips = navMeshyBone("Hips");
  if (!hips) return;
  navRestoreMeshy();
  const names = ["Hips", "Spine02", "Spine01", "Spine", "neck", "Head",
    "LeftUpLeg", "LeftLeg", "LeftFoot", "RightUpLeg", "RightLeg", "RightFoot",
    "LeftArm", "LeftForeArm", "RightArm", "RightForeArm"];
  navMeshySaved = names.map(navMeshyBone).filter(Boolean).map((node) => ({
    node, position: node.position.clone(), quaternion: node.quaternion.clone(),
  }));
  novaRoot.updateMatrixWorld(true);
  const lying = f.key === "bed";
  const lean = lying ? -Math.PI / 2 + 0.24 : cal.lean;

  // Align both the torso axis and the left/right axis to avoid twisting.
  const upDir = new THREE.Vector3(0, Math.cos(lean), Math.sin(lean));
  navMeshyOrient("Hips", "neck", "LeftUpLeg", "RightUpLeg", upDir, new THREE.Vector3(1, 0, 0), w);
  navMeshyOrient("Spine02", "neck", "LeftArm", "RightArm", upDir, new THREE.Vector3(1, 0, 0), w);
  navMeshyOrient("Spine", "neck", "LeftArm", "RightArm", upDir, new THREE.Vector3(1, 0, 0), w);
  const head = navMeshyBone("Head"), headEnd = navMeshyBone("head_end"), headFront = navMeshyBone("headfront");
  if (head && headEnd && headFront) {
    const hp = navMeshyPos(head);
    const hu = navMeshyPos(headEnd).sub(hp).normalize();
    const hf = navMeshyPos(headFront).sub(hp).normalize();
    const hl = new THREE.Vector3().crossVectors(hu, hf).normalize();
    const front = new THREE.Vector3(0, -Math.sin(lean), Math.cos(lean));
    const desiredLeft = new THREE.Vector3().crossVectors(upDir, front).normalize();
    // Use a temporary local frame to align the head with the torso.
    const make = (u, l) => {
      const y = u.clone().normalize();
      const x = l.clone().addScaledVector(y, -l.dot(y)).normalize();
      const z = new THREE.Vector3().crossVectors(x, y).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    };
    const delta = make(upDir, desiredLeft).multiply(make(hu, hl).invert());
    const rq = novaRoot.getWorldQuaternion(new THREE.Quaternion());
    const wq = head.getWorldQuaternion(new THREE.Quaternion());
    const target = rq.clone().multiply(delta).multiply(rq.clone().invert()).multiply(wq);
    const pq = head.parent.getWorldQuaternion(new THREE.Quaternion());
    head.quaternion.slerp(pq.invert().multiply(target), w);
    novaRoot.updateMatrixWorld(true);
  }
  for (const side of ["Left", "Right"]) {
    const s = side === "Left" ? 1 : -1;
    if (lying) {
      navMeshyAim(side + "UpLeg", side + "Leg", new THREE.Vector3(s * 0.045, 0, 1), w);
      navMeshyAim(side + "Leg", side + "Foot", new THREE.Vector3(s * 0.025, -0.015, 1), w);
      navMeshyAim(side + "Arm", side + "ForeArm", new THREE.Vector3(s * 0.18, -0.04, 1), w);
      navMeshyAim(side + "ForeArm", side + "Hand", new THREE.Vector3(s * 0.05, 0.02, 1), w);
    } else {
      navMeshyAim(side + "UpLeg", side + "Leg", new THREE.Vector3(s * 0.08, 0.04, 1), w);
      navMeshyAim(side + "Leg", side + "Foot", new THREE.Vector3(0, -1, 0.18), w);
      navMeshyAim(side + "Arm", side + "ForeArm", new THREE.Vector3(s * 0.16, -0.85, 0.35), w);
      navMeshyAim(side + "ForeArm", side + "Hand", new THREE.Vector3(-s * 0.12, -0.25, 1), w);
    }
  }
  const current = navMeshyPos(hips);
  const desired = current.clone().lerp(new THREE.Vector3(0, 0, 0), w);
  const world = novaRoot.localToWorld(desired);
  hips.position.copy(hips.parent.worldToLocal(world));
  novaRoot.updateMatrixWorld(true);
}

function navApplyVrmPose(vrm, root, dt, elapsed) {
  if (nav.furniture === "bed" && bedSeq.active && vrm === navActiveVrm()) { bedApplyVrm(vrm, root, elapsed); return; }
  if (!nav.furniture || nav.weight <= 0 || vrm !== navActiveVrm()) return;
  if (!navEnsureCalibration()) return;
  const f = navFurniture(nav.furniture);
  const base = navSnapshot(vrm);
  navPoseVrm(vrm, root, f, nav.calibration, elapsed);
  const w = navSmooth(nav.weight);
  if (w < 1) {
    const h = vrm.humanoid;
    for (const [name, q] of base.bones) {
      const b = h.getNormalizedBoneNode(name);
      b.quaternion.copy(q.clone().slerp(b.quaternion, w));
    }
    const hips = h.getNormalizedBoneNode("hips");
    hips.position.lerpVectors(base.hips, hips.position, w);
  }
  vrm.humanoid.update();
  root.updateMatrixWorld(true);
}

function navFloorFromRay(ray) {
  roomRoot.updateMatrixWorld(true);
  const inv = roomRoot.matrixWorld.clone().invert();
  const origin = ray.origin.clone().applyMatrix4(inv);
  const end = ray.origin.clone().add(ray.direction).applyMatrix4(inv);
  const dir = end.sub(origin).normalize();
  if (dir.y >= -1e-5) return null;
  const t = -origin.y / dir.y;
  if (t < 0) return null;
  return origin.addScaledVector(dir, t);
}

function navTapRay(ray) {
  if (!nav.tap || !novaRoot) return false;
  const p = navFloorFromRay(ray);
  if (!p) return false;

  // Ignore taps on walls, furniture, screens, or Nova herself.
  const worldPoint = roomRoot.localToWorld(p.clone());
  const distance = ray.origin.distanceTo(worldPoint);
  navRay.ray.copy(ray);
  navRay.near = 0;
  navRay.far = distance + 0.02;
  const blockers = [];
  for (const def of PROP_DEFS) {
    const node = propNodes[def.key];
    if (node && def.key !== "floorPad" && isChainVisible(node)) blockers.push(node);
  }
  if (novaRoot.visible) blockers.push(novaRoot);
  blockers.push(...interactiveScreens);
  if (holoMonitor.visible) blockers.push(holoMonitor);
  const hits = navRay.intersectObjects(blockers, true).filter((h) => isChainVisible(h.object));
  if (hits.length && hits[0].distance < distance - 0.035) {
    navRay.far = Infinity;
    return false;
  }
  if (virtualRoomGroup.visible) {
    const wallHits = navRay.intersectObjects(virtualRoomGroup.children, true);
    for (const h of wallHits) {
      if (!isChainVisible(h.object) || h.distance >= distance - 0.04) continue;
      const local = roomRoot.worldToLocal(h.point.clone());
      if (local.y > 0.08) {
        navRay.far = Infinity;
        return false;
      }
    }
  }
  navRay.far = Infinity;
  return novaMoveTo("floor", navClamp(p));
}

function navSetTap(on) {
  nav.tap = !!on;
  navSyncUI();
}

{
  const pointers = new Map();
  let tapStart = null;
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, true);
    if (!nav.tap || state.inXR || pointers.size > 1 || (e.pointerType === "mouse" && e.button !== 0)) {
      tapStart = null;
      return;
    }
    tapStart = { id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now(), moved: false };
  });
  canvas.addEventListener("pointermove", (e) => {
    if (tapStart && e.pointerId === tapStart.id &&
        Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 9) tapStart.moved = true;
  });
  window.addEventListener("pointerup", (e) => {
    pointers.delete(e.pointerId);
    const start = tapStart;
    tapStart = null;
    if (!start || !nav.tap || state.inXR || start.id !== e.pointerId || start.moved) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 9 || performance.now() - start.time > 900) return;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const rc = new THREE.Raycaster();
    rc.setFromCamera(ndc, camera);
    navTapRay(rc.ray);
  });
  window.addEventListener("pointercancel", (e) => {
    pointers.delete(e.pointerId);
    tapStart = null;
  });
  window.addEventListener("blur", () => { pointers.clear(); tapStart = null; });

  document.querySelectorAll("[data-nova-move]").forEach((button) => {
    button.addEventListener("click", () => novaMoveTo(button.dataset.novaMove));
  });
  document.getElementById("btn-nova-tap-floor")?.addEventListener("click", () => navSetTap(!nav.tap));
}

function navLightTarget() {
  if (!novaRoot) return nav.light;
  const target = novaRoot.position.clone();
  if (nav.furniture && nav.weight > 0) {
    // novaRoot is at the hips while resting; aim the light at the upper body.
    const f = navFurniture(nav.furniture);
    const w = navSmooth(nav.weight);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(novaRoot.quaternion);
    const body = novaRoot.position.clone();
    if (f.key === "bed") {
      body.addScaledVector(forward, -0.25);
      body.y -= 0.65;
    } else {
      body.y -= 0.55;
    }
    target.lerp(body, w);
  }
  return target;
}


// ---------- Bed: grounded sit on the edge, pivot & recline, sit up ----------
// Stages: sitDown (stand -> edge sit), sit (rest), recline (edge sit -> lie),
// lie (rest), sitUp (lie -> edge sit), standUp (edge sit -> stand).
// The pelvis stays supported the whole time: feet stay on the floor while the
// hips drop onto the mattress edge, and once seated the hips never leave it.
const bedSeq = {
  active: false, stage: null, t: 0, want: "sit", side: -1, sf: 0,
  avatar: null, meshy: false, standSnap: null, meshyStand: null,
  sit: null, lie: null, lieMeshy: null, after: null, exitStand: false,
  standLocal: null, standYawLocal: 0, hipStand: 0.95, samples: [],
};
const BED_MESHY_BONES = ["Hips", "Spine02", "Spine01", "Spine", "neck", "Head",
  "LeftUpLeg", "LeftLeg", "LeftFoot", "RightUpLeg", "RightLeg", "RightFoot",
  "LeftArm", "LeftForeArm", "RightArm", "RightForeArm"];
const bedIsType = (type) => type === "bed" || type === "bedSit";
const bedLerpAngle = (a, b, t) => a + navAngle(b - a) * t;

function bedOutwardLocalYaw(f, side) {
  return f.yaw + side * Math.PI / 2;
}

function bedRoomPoint(f, u, fwd, y) {
  return navToRoom(f.node, navLocal(f, u, fwd, y));
}

function bedEdge(f, side) {
  return side < 0 ? f.uMin : f.uMax;
}

// Lowest sampled skin point (room Y) of the named body parts.
function bedLowest(samples, re, rootY) {
  let low = Infinity;
  for (const s of samples) if (re.test(s.name)) low = Math.min(low, s.p.y);
  return Number.isFinite(low) ? low + rootY : null;
}

function bedCaptureStand() {
  const vrm = navActiveVrm();
  bedSeq.meshy = !vrm;
  bedSeq.avatar = vrm || b1Root;
  if (vrm) {
    bedSeq.standSnap = navSnapshot(vrm);
    const samples = navSampleBody(vrm, vrm.scene);
    bedSeq.standSoles = bedLowest(samples, /(Foot|Toes)$/, 0) ?? 0;
    const hips = navBonePos(vrm, "hips");
    bedSeq.hipStand = hips.y - novaRoot.position.y;
  } else {
    bedSeq.standSnap = null;
    bedSeq.hipStand = 0.92;
    bedSeq.standSoles = 0;
  }
}

function bedApplyStandSnap(vrm) {
  if (bedSeq.standSnap) navRestore(vrm, bedSeq.standSnap);
}

// Sitting pose on the bed edge, hip bone at the novaRoot origin, facing +Z (outward).
function bedPoseSitVrm(vrm, root, cal, elapsed = 0) {
  const h = vrm.humanoid;
  for (const name of Object.keys(h.humanBones)) {
    const b = h.getNormalizedBoneNode(name);
    if (b) b.quaternion.identity();
  }
  h.getNormalizedBoneNode("hips").position.set(0, 0, 0);
  const breath = Math.sin(elapsed * 1.6);
  const lean = cal.lean ?? -0.06;
  navSet(vrm, "hips", lean * 0.4, 0, 0);
  navSet(vrm, "spine", lean * 0.3, 0, 0);
  navSet(vrm, "chest", lean * 0.3 + breath * 0.007, 0, 0);
  navSet(vrm, "upperChest", breath * 0.005, 0, 0);
  navSet(vrm, "neck", -lean * 0.3, 0, 0);
  navSet(vrm, "head", -lean * 0.4 + Math.sin(elapsed * 0.7) * 0.012, Math.sin(elapsed * 0.43) * 0.05, 0);
  for (const side of ["left", "right"]) {
    const s = side === "left" ? 1 : -1;
    const spread = s * 0.07;
    const a = cal.thigh ?? 0;
    const upperDir = new THREE.Vector3(Math.sin(spread), Math.sin(a), Math.cos(a) * Math.cos(spread)).normalize();
    const hinge = new THREE.Vector3(Math.cos(spread), 0, -Math.sin(spread));
    navSetAbs(vrm, side + "UpperLeg", egKinSegmentQ(upperDir, hinge));
    const lowerAngle = cal.lower?.[side] ?? 0;
    const lowerDir = new THREE.Vector3(Math.sin(spread) * 0.3, -Math.cos(lowerAngle), Math.sin(lowerAngle)).normalize();
    navSetAbs(vrm, side + "LowerLeg", egKinSegmentQ(lowerDir, hinge));
    navSetAbs(vrm, side + "Foot", egKinQ(cal.foot?.[side] ?? 0, spread * 0.5, 0, "YXZ"));
    navSet(vrm, side + "Toes", 0, 0, 0);
  }
  navSet(vrm, "leftShoulder", 0, 0, -0.035);
  navSet(vrm, "rightShoulder", 0, 0, 0.035);
  navSet(vrm, "leftEye", Math.sin(elapsed * 0.61) * 0.018, Math.sin(elapsed * 0.47) * 0.045, 0);
  navSet(vrm, "rightEye", Math.sin(elapsed * 0.61) * 0.018, Math.sin(elapsed * 0.47) * 0.045, 0);
  novaRoot.updateMatrixWorld(true);
  applyEgKinArmsAndHands(vrm, root, "SitRelaxed", elapsed, 1, true);
  h.update();
  novaRoot.updateMatrixWorld(true);
}

function bedCalibrateSitVrm(vrm, root, f, side, sf) {
  const saved = navSnapshot(vrm);
  const savedPos = novaRoot.position.clone(), savedQ = novaRoot.quaternion.clone();
  novaRoot.quaternion.identity();
  novaRoot.position.set(0, 0, 0);
  novaRoot.updateMatrixWorld(true);
  const floor = -navFloorUnder(f.node);
  const edge = bedEdge(f, side);
  const cal = { sit: true, side, sf, lean: -0.06, thigh: -0.04, lower: { left: 0, right: 0 }, foot: { left: 0, right: 0 }, u: 0, y: 0, z: sf };

  // Seat the hips a little in from the mattress edge, where the surface is flat.
  let bestU = edge - side * 0.17, bestSurface = null;
  for (let inset = 0.10; inset <= 0.30; inset += 0.02) {
    const u = edge - side * inset;
    const s = navSurface(f, u, sf);
    if (s !== null && s >= f.mattress - 0.035) { bestU = u; bestSurface = s; break; }
  }
  if (bestSurface === null) bestSurface = navSurface(f, bestU, sf) ?? f.mattress;
  cal.u = bestU;
  cal.surface = bestSurface;

  const seat = () => {
    bedPoseSitVrm(vrm, root, cal, 0);
    const samples = navSampleBody(vrm, root);
    let required = -Infinity;
    for (const s of samples) {
      if (!/^(hips|leftUpperLeg|rightUpperLeg)$/.test(s.name)) continue;
      // Canonical: character faces outward (+side along u), so local +Z maps to side*u, local +X maps along forward.
      const u = cal.u + side * s.p.z;
      const fwd = sf + s.p.x * (side < 0 ? -1 : 1) * -1;
      const surface = navSurface(f, u, fwd);
      if (surface === null || surface < f.mattress - 0.08) continue;
      required = Math.max(required, surface - s.p.y);
    }
    cal.y = (Number.isFinite(required) ? required : bestSurface + 0.1) + 0.004;
    return samples;
  };

  // Bend the knees so both soles rest on the floor.
  const fitFeet = () => {
    seat();
    let samples = navSampleBody(vrm, root);
    for (const s of ["left", "right"]) {
      const knee = navBonePos(vrm, s + "LowerLeg");
      const ankle = navBonePos(vrm, s + "Foot");
      const shin = Math.max(0.2, knee.distanceTo(ankle));
      const drop = cal.y + knee.y - (floor + 0.075);
      cal.lower[s] = drop < shin ? Math.acos(THREE.MathUtils.clamp(drop / shin, -0.2, 1)) : 0.02;
      cal.foot[s] = 0;
    }
    seat();
    samples = navSampleBody(vrm, root);
    for (const s of ["left", "right"]) {
      const feet = samples.filter((q) => q.name === s + "Foot" || q.name === s + "Toes");
      if (!feet.length) continue;
      const low = Math.min(...feet.map((q) => q.p.y)) + cal.y;
      const error = low - (floor + 0.002);
      if (error < -0.001) {
        const knee = navBonePos(vrm, s + "LowerLeg");
        const ankle = navBonePos(vrm, s + "Foot");
        const shin = Math.max(0.2, knee.distanceTo(ankle));
        const drop = shin * Math.cos(cal.lower[s]) + error;
        cal.lower[s] = Math.acos(THREE.MathUtils.clamp(drop / shin, -0.2, 1));
      } else if (error > 0.003) {
        cal.foot[s] = THREE.MathUtils.clamp(error * 4.0, 0, 0.45);
      }
    }
    seat();
    return navSampleBody(vrm, root);
  };
  let samples = fitFeet();
  // A high mattress can leave the soles above the floor with level thighs; slope
  // the thighs down over the edge (knees lower) until both feet rest on the floor.
  for (let i = 0; i < 14; i++) {
    const feetNow = samples.filter((q) => /(Foot|Toes)$/.test(q.name));
    if (!feetNow.length) break;
    const low = Math.min(...feetNow.map((q) => q.p.y)) + cal.y;
    if (low <= floor + 0.012) break;
    cal.thigh -= 0.05;
    cal.foot = { left: 0, right: 0 };
    samples = fitFeet();
    if (globalThis.__bedLog) { const ff = samples.filter((q) => /(Foot|Toes)$/.test(q.name)); console.log("bedfit", cal.thigh.toFixed(2), JSON.stringify(cal.lower), JSON.stringify(cal.foot), (Math.min(...ff.map((q) => q.p.y)) + cal.y).toFixed(3), cal.y.toFixed(3)); }
    if (cal.thigh < -0.85) break;
  }
  const feet = samples.filter((q) => /(Foot|Toes)$/.test(q.name));
  cal.footForward = feet.length ? feet.reduce((a, q) => a + q.p.z, 0) / feet.length : 0.25;
  cal.soleLocal = feet.length ? Math.min(...feet.map((q) => q.p.y)) : -cal.y;
  const pelvis = samples.filter((q) => q.name === "hips");
  cal.pelvisLocal = pelvis.length ? Math.min(...pelvis.map((q) => q.p.y)) : -0.1;

  novaRoot.position.copy(savedPos);
  novaRoot.quaternion.copy(savedQ);
  navRestore(vrm, saved);
  vrm.humanoid.update();
  novaRoot.updateMatrixWorld(true);
  return cal;
}

function bedEnsureCalibrations(f) {
  const vrm = navActiveVrm();
  const avatar = vrm || b1Root;
  if (bedSeq.sit && bedSeq.avatarCal === avatar && bedSeq.sideCal === bedSeq.side) return;
  // Lying calibration is the existing measured mattress pose.
  const lie = vrm ? navCalibrateVrm(vrm, vrm.scene, f) : navCalibrateMeshy(f);
  bedSeq.lie = lie;
  bedSeq.sf = lie.z;
  if (vrm) {
    bedSeq.sit = bedCalibrateSitVrm(vrm, vrm.scene, f, bedSeq.side, bedSeq.sf);
  } else {
    const scale = lie.scale || 1;
    const edge = bedEdge(f, bedSeq.side);
    const surface = navSurface(f, edge - bedSeq.side * 0.17, bedSeq.sf) ?? f.mattress;
    bedSeq.sit = { sit: true, meshy: true, side: bedSeq.side, sf: bedSeq.sf, scale,
      u: edge - bedSeq.side * 0.17, y: surface + 0.105 * scale, z: bedSeq.sf, surface, footForward: 0.30 * scale };
  }
  bedSeq.avatarCal = avatar;
  bedSeq.sideCal = bedSeq.side;
  nav.calibration = lie;
  nav.calibration.avatar = avatar;
}

// Standing spot beside the edge, placed so the feet stay put while sitting down.
function bedStandLocal(f) {
  const sit = bedSeq.sit;
  const dist = Math.max(0.30, (sit?.footForward ?? 0.28) + 0.10);
  const u = sit.u + bedSeq.side * dist;
  return navLocal(f, u, bedSeq.sf, 0);
}

function bedChooseSide(f, approachLocal) {
  const c = navCanonical(f, approachLocal);
  if (Math.abs(c.x) > 0.2) return c.x < 0 ? -1 : 1;
  // Foot-end approach: use the side facing the middle of the room.
  const a = navToRoom(f.node, navLocal(f, f.uMin - 0.4, 0));
  const b = navToRoom(f.node, navLocal(f, f.uMax + 0.4, 0));
  return Math.hypot(a.x, a.z) <= Math.hypot(b.x, b.z) ? -1 : 1;
}

function bedBegin(f) {
  const req = nav.request;
  bedSeq.active = true;
  bedSeq.want = req?.type === "bedSit" ? "sit" : "lie";
  bedSeq.side = bedChooseSide(f, nav.approach || navFromRoom(f.node, novaRoot.position));
  bedSeq.avatarCal = null;
  bedEnsureCalibrations(f);
  bedCaptureStand();
  bedSeq.standLocal = bedStandLocal(f);
  bedSeq.standYawLocal = bedOutwardLocalYaw(f, bedSeq.side);
  nav.approach = bedSeq.standLocal.clone();
  bedSeq.stage = "sitDown";
  bedSeq.t = 0;
  bedSeq.after = null;
  bedSeq.exitStand = false;
  nav.weight = 0;
  nav.phase = "enter";
}

function bedRequest(req) {
  // Called when a new move request arrives while Nova is on the bed.
  const want = req.type === "bedSit" ? "sit" : req.type === "bed" ? "lie" : null;
  bedSeq.after = null;
  if (want) {
    bedSeq.want = want;
    bedSeq.exitStand = false;
    nav.action = req.type;
    if (bedSeq.stage === "standUp") {
      // Reverse the stand-up back into the edge sit.
      bedSeq.stage = "sitDown";
      bedSeq.t = 1 - bedSeq.t;
    }
    nav.request = null;
    navSyncUI();
    return;
  }
  bedSeq.exitStand = true;
  bedSeq.after = req;
  nav.request = req;
  nav.phase = "exit";
  if (bedSeq.stage === "lie" || bedSeq.stage === "recline") {
    if (bedSeq.stage === "lie") { bedSeq.stage = "sitUp"; bedSeq.t = 0; }
  } else if (bedSeq.stage === "sitUp") {
    // continue
  } else if (bedSeq.stage === "sit") {
    bedSeq.stage = "standUp"; bedSeq.t = 0;
  } else if (bedSeq.stage === "sitDown") {
    bedSeq.stage = "standUp"; bedSeq.t = 1 - bedSeq.t;
  }
  navSyncUI();
}

function bedAdvance(dt) {
  const st = bedSeq.stage;
  const dur = st === "sitDown" ? 1.5 : st === "standUp" ? 1.4 : st === "recline" ? 2.4 : st === "sitUp" ? 2.2 : 1;
  if (st === "sitDown" || st === "standUp" || st === "recline" || st === "sitUp") {
    bedSeq.t = Math.min(1, bedSeq.t + dt / dur);
  }
  const transitioning = st === "sitDown" || st === "standUp" || st === "recline" || st === "sitUp";
  if (transitioning && bedSeq.t < 1) return;
  if (st === "sitDown") {
    bedSeq.stage = "sit"; bedSeq.t = 0;
  } else if (st === "recline") {
    bedSeq.stage = "lie"; bedSeq.t = 0;
  } else if (st === "sitUp") {
    bedSeq.stage = "sit"; bedSeq.t = 0;
  } else if (st === "standUp") {
    bedFinishStandUp();
    return;
  }
  // Resting decisions.
  if (bedSeq.stage === "sit") {
    if (bedSeq.exitStand) { bedSeq.stage = "standUp"; bedSeq.t = 0; }
    else if (bedSeq.want === "lie") { bedSeq.stage = "recline"; bedSeq.t = 0; }
    nav.phase = bedSeq.exitStand ? "exit" : "rest";
  } else if (bedSeq.stage === "lie") {
    if (bedSeq.exitStand) { bedSeq.stage = "sitUp"; bedSeq.t = 0; nav.phase = "exit"; }
    else if (bedSeq.want === "sit") { bedSeq.stage = "sitUp"; bedSeq.t = 0; }
    else nav.phase = "rest";
  }
}

function bedFinishStandUp() {
  const f = navFurniture("bed");
  const p = navToRoom(f.node, bedSeq.standLocal || nav.approach);
  p.y = navGroundHeight(p);
  novaRoot.position.copy(p);
  novaRoot.quaternion.copy(navQ(navNodeYaw(f.node, bedSeq.standYawLocal)));
  const after = bedSeq.after;
  bedSeq.active = false;
  bedSeq.stage = null;
  bedSeq.after = null;
  navFinishStanding();
  nav.phase = "free";
  nav.request = null;
  if (after) navStartRequest(after);
  else navSetAnim("Idle");
}

// Progress values: sitAmount 0=stand .. 1=edge sit; lieAmount 0=edge sit .. 1=lying.
function bedLiftAmount(r) {
  if (r <= 0) return 0;
  if (r < 0.24) return navSmooth(r / 0.24);
  if (r < 0.62) return 1;
  return 1 - navSmooth((r - 0.62) / 0.38);
}

function bedProgress() {
  const st = bedSeq.stage, t = navSmooth(bedSeq.t);
  if (st === "sitDown") return { sit: t, lie: 0 };
  if (st === "standUp") return { sit: 1 - t, lie: 0 };
  if (st === "recline") return { sit: 1, lie: t };
  if (st === "sitUp") return { sit: 1, lie: 1 - t };
  if (st === "lie") return { sit: 1, lie: 1 };
  return { sit: 1, lie: 0 };
}

function bedBlendSnapshots(vrm, from, to, w) {
  const h = vrm.humanoid;
  for (const [name, q] of to.bones) {
    const b = h.getNormalizedBoneNode(name);
    if (!b) continue;
    const a = from.bones.get(name);
    b.quaternion.copy(a ? a.clone().slerp(q, w) : q);
  }
  const hips = h.getNormalizedBoneNode("hips");
  hips.position.lerpVectors(from.hips, to.hips, w);
  h.update();
}

function bedSnapshotCurrent(vrm) { return navSnapshot(vrm); }

function bedApplyVrm(vrm, root, elapsed) {
  const f = navFurniture("bed");
  if (!f || !bedSeq.active) return;
  bedEnsureCalibrations(f);
  const { sit, lie } = bedProgress();
  const base = navSnapshot(vrm); // current animated standing pose
  // Pose A: standing (captured) blended? Use live base when standing so idle motion stays.
  const stand = sit < 1 && bedSeq.standSnap ? bedSeq.standSnap : base;
  bedPoseSitVrm(vrm, root, bedSeq.sit, elapsed);
  const sitSnap = navSnapshot(vrm);
  navPoseVrm(vrm, root, f, bedSeq.lie, elapsed);
  const lieSnap = navSnapshot(vrm);
  if (lie > 0) {
    // Grounded recline: hips stay seated on the mattress edge while the lower
    // legs swing up and forward and the body turns toward the pillow; then the
    // torso lays back and the legs straighten onto the mattress.
    const swing = navSmooth(lie / 0.45);
    const settle = navSmooth((lie - 0.42) / 0.58);
    const torso = navSmooth(settle / 0.8);
    const legs = navSmooth((settle - 0.15) / 0.85);
    const c = { ...bedSeq.sit,
      thigh: THREE.MathUtils.lerp(bedSeq.sit.thigh ?? -0.3, 0.12, swing),
      lower: { left: THREE.MathUtils.lerp(bedSeq.sit.lower.left, 0.55, swing), right: THREE.MathUtils.lerp(bedSeq.sit.lower.right, 0.55, swing) },
      foot: { left: 0.3, right: 0.3 } };
    bedPoseSitVrm(vrm, root, c, elapsed);
    const swungSnap = navSnapshot(vrm);
    bedBlendSnapshots(vrm, sitSnap, swungSnap, swing);
    if (settle > 0) {
      const mid = navSnapshot(vrm);
      const h = vrm.humanoid;
      for (const [name, q] of lieSnap.bones) {
        const b = h.getNormalizedBoneNode(name);
        if (!b || !mid.bones.has(name)) continue;
        const w = /(UpperLeg|LowerLeg|Foot|Toes)$/.test(name) ? legs : torso;
        b.quaternion.copy(mid.bones.get(name).clone().slerp(q, w));
      }
      h.update();
    }
  } else if (sit < 1) {
    bedBlendSnapshots(vrm, stand, sitSnap, sit);
  } else {
    navRestore(vrm, sitSnap);
  }
  vrm.humanoid.update();
  root.updateMatrixWorld(true);
}

function bedPlaceRoot() {
  const f = navFurniture("bed");
  if (!f || !bedSeq.active) return;
  bedEnsureCalibrations(f);
  const { sit, lie } = bedProgress();
  const side = bedSeq.side;
  const outYaw = navNodeYaw(f.node, bedOutwardLocalYaw(f, side));
  const lieYaw = navNodeYaw(f.node, f.yaw);
  const standP = navToRoom(f.node, bedSeq.standLocal);
  standP.y = navGroundHeight(standP);
  const sitCal = bedSeq.sit, lieCal = bedSeq.lie;
  const sitP = bedRoomPoint(f, sitCal.u, bedSeq.sf, sitCal.y);
  const lieP = bedRoomPoint(f, lieCal.u, lieCal.z, lieCal.y);

  if (lie <= 0) {
    // Stand <-> edge sit. Hips glide back and down; the feet stay planted.
    const s = sit;
    // Horizontal: hips move from above the feet to the seat.
    const hipStand = bedRoomPoint(f, sitCal.u + side * (sitCal.footForward ?? 0.28), bedSeq.sf, 0);
    const x = THREE.MathUtils.lerp(standP.x, sitP.x, s);
    const z = THREE.MathUtils.lerp(standP.z, sitP.z, s);
    novaRoot.position.set(x, 0, z);
    novaRoot.quaternion.copy(navQ(outYaw));
    const vrm = navActiveVrm();
    if (vrm && s < 1) {
      const samples = navSampleBody(vrm, vrm.scene);
      const sole = bedLowest(samples, /(Foot|Toes)$/, 0);
      const floor = standP.y;
      // Keep the soles on the floor.
      let y = sole === null ? standP.y : floor - sole + (bedSeq.standSoles || 0) * 0;
      // Do not let the pelvis sink through the mattress while lowering.
      const pelvis = bedLowest(samples, /^hips$/, y);
      const seatY = sitP.y + (sitCal.pelvisLocal ?? -0.1);
      if (pelvis !== null && pelvis < seatY - 0.002 && s > 0.5) y += (seatY - pelvis);
      // Blend toward the exact seated root height at the end.
      novaRoot.position.y = THREE.MathUtils.lerp(y, sitP.y, navSmooth((s - 0.82) / 0.18));
    } else if (s >= 1) {
      novaRoot.position.y = sitP.y;
    } else {
      // Meshy: lower the root smoothly while feet remain at the floor.
      novaRoot.position.y = THREE.MathUtils.lerp(standP.y, sitP.y, s * s);
    }
    void hipStand;
  } else {
    // Edge sit <-> lying: hips slide onto the mattress and stay on it.
    const r = lie;
    const p = sitP.clone().lerp(lieP, r);
    novaRoot.position.copy(p);
    const yaw = bedLerpAngle(outYaw, lieYaw, navSmooth((r - 0.22) / 0.40));
    novaRoot.quaternion.copy(navQ(yaw));
    const vrm = navActiveVrm();
    if (vrm) {
      // Keep the pelvis skin resting on the mattress surface beneath it.
      const samples = navSampleBody(vrm, vrm.scene);
      const local = navFromRoom(f.node, novaRoot.position);
      const c = navCanonical(f, local);
      const surface = navSurface(f, c.x, c.z);
      const pelvisLocal = bedLowest(samples, /^hips$/, 0);
      if (surface !== null && pelvisLocal !== null) {
        const targetRootY = navToRoom(f.node, new THREE.Vector3(local.x, surface - pelvisLocal + 0.003, local.z)).y;
        novaRoot.position.y = THREE.MathUtils.lerp(p.y, targetRootY, 0.85);
      }
    }
  }
  nav.weight = Math.max(sit, 0.0001);
  bedSeq.samples.push(0);
  if (bedSeq.samples.length > 4) bedSeq.samples.shift();
}

function bedApplyMeshyPose() {
  if (!b1Root || !bedSeq.active) return;
  const f = navFurniture("bed");
  bedEnsureCalibrations(f);
  const { sit, lie } = bedProgress();
  const hips = navMeshyBone("Hips");
  if (!hips) return;
  navRestoreMeshy();
  navMeshySaved = BED_MESHY_BONES.map(navMeshyBone).filter(Boolean).map((node) => ({
    node, position: node.position.clone(), quaternion: node.quaternion.clone(),
  }));
  novaRoot.updateMatrixWorld(true);
  const scale = bedSeq.sit.scale || 1;
  // Torso: upright while seated, reclined while lying.
  const recline = lie * (Math.PI / 2 - 0.22);
  const upDir = new THREE.Vector3(0, Math.cos(recline), -Math.sin(recline));
  const w = Math.max(sit, 0.0001);
  navMeshyOrient("Hips", "neck", "LeftUpLeg", "RightUpLeg", upDir, new THREE.Vector3(1, 0, 0), w);
  navMeshyOrient("Spine02", "neck", "LeftArm", "RightArm", upDir, new THREE.Vector3(1, 0, 0), w * 0.8);
  navMeshyOrient("Spine", "neck", "LeftArm", "RightArm", upDir, new THREE.Vector3(1, 0, 0), w * 0.8);
  for (const side of ["Left", "Right"]) {
    const s = side === "Left" ? 1 : -1;
    // Sit: thigh forward, shin down. Lie: legs extended along the body.
    const thigh = new THREE.Vector3(s * 0.07, THREE.MathUtils.lerp(-0.02, 0, lie), 1).normalize();
    const shinSit = new THREE.Vector3(0, -1, 0.12);
    const shinLie = new THREE.Vector3(s * 0.025, -0.02, 1);
    const shin = shinSit.lerp(shinLie, lie).normalize();
    navMeshyAim(side + "UpLeg", side + "Leg", thigh, w);
    navMeshyAim(side + "Leg", side + "Foot", shin, w);
    navMeshyAim(side + "Arm", side + "ForeArm", new THREE.Vector3(s * 0.16, THREE.MathUtils.lerp(-0.85, -0.05, lie), THREE.MathUtils.lerp(0.35, 1, lie)).normalize(), w);
    navMeshyAim(side + "ForeArm", side + "Hand", new THREE.Vector3(-s * 0.12, THREE.MathUtils.lerp(-0.25, 0.02, lie), 1).normalize(), w);
  }
  // Bring the hips to the root origin as the pose takes over.
  const current = navMeshyPos(hips);
  const desired = current.clone().lerp(new THREE.Vector3(0, 0, 0), w);
  const world = novaRoot.localToWorld(desired);
  hips.position.copy(hips.parent.worldToLocal(world));
  novaRoot.updateMatrixWorld(true);
  void scale;
}

function bedDebug() {
  const f = propNodes.bed ? navFurniture("bed") : null;
  const vrm = navActiveVrm();
  const out = {
    active: bedSeq.active, stage: bedSeq.stage, t: +bedSeq.t.toFixed(3), want: bedSeq.want,
    phase: nav.phase, action: nav.action, side: bedSeq.side,
    root: novaRoot ? novaRoot.position.toArray().map((v) => +v.toFixed(4)) : null,
    yaw: novaRoot ? +navYaw(novaRoot.quaternion).toFixed(3) : null,
  };
  if (f) {
    out.mattress = +f.mattress.toFixed(4);
    out.sit = bedSeq.sit ? { u: +bedSeq.sit.u.toFixed(3), y: +bedSeq.sit.y.toFixed(3), surface: +(bedSeq.sit.surface ?? 0).toFixed(3) } : null;
    out.lie = bedSeq.lie ? { u: +bedSeq.lie.u.toFixed(3), y: +bedSeq.lie.y.toFixed(3), z: +bedSeq.lie.z.toFixed(3) } : null;
    if (novaRoot) {
      const c = navCanonical(f, navFromRoom(f.node, novaRoot.position));
      out.local = { u: +c.x.toFixed(3), f: +c.z.toFixed(3) };
      const s = navSurface(f, c.x, c.z);
      out.surfaceUnderRoot = s === null ? null : +s.toFixed(3);
    }
  }
  if (vrm && novaRoot) {
    const h = vrm.humanoid;
    const wp = (n) => { const b = h.getNormalizedBoneNode(n); return b ? b.getWorldPosition(new THREE.Vector3()) : null; };
    const hips = wp("hips");
    out.hipY = hips ? +hips.y.toFixed(4) : null;
    const lf = wp("leftFoot"), rf = wp("rightFoot");
    out.footBoneY = lf && rf ? +Math.min(lf.y, rf.y).toFixed(4) : null;
    const samples = navSampleBody(vrm, vrm.scene);
    const ry = novaRoot.position.y;
    const sole = bedLowest(samples, /(Foot|Toes)$/, ry);
    const pelvis = bedLowest(samples, /^hips$/, ry);
    out.soleY = sole === null ? null : +sole.toFixed(4);
    out.pelvisY = pelvis === null ? null : +pelvis.toFixed(4);
    // Lowest skin of the whole body.
    let low = Infinity;
    for (const s of samples) low = Math.min(low, s.p.y);
    out.bodyLowY = +(low + ry).toFixed(4);
  } else if (b1Root && novaRoot) {
    const hips = navMeshyBone("Hips");
    out.hipY = hips ? +hips.getWorldPosition(new THREE.Vector3()).y.toFixed(4) : null;
    const lf = navMeshyBone("LeftFoot"), rf = navMeshyBone("RightFoot");
    out.footBoneY = lf && rf ? +Math.min(lf.getWorldPosition(new THREE.Vector3()).y, rf.getWorldPosition(new THREE.Vector3()).y).toFixed(4) : null;
  }
  return out;
}

// ---------- Holographic Presentation Monitor ----------
const MONITOR_W = 1.75;
const MONITOR_H = MONITOR_W * 9 / 16;
const MONITOR_Y = 1.55;
const MONITOR_FONT = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif';
const holoMonitor = new THREE.Group();
holoMonitor.name = "holoMonitor";
holoMonitor.position.set(1.38, 0, -3.95);
holoMonitor.rotation.y = -0.20;
roomRoot.add(holoMonitor);

const monitorCanvas = document.createElement("canvas");
monitorCanvas.width = 1280;
monitorCanvas.height = 720;
const monitorCtx = monitorCanvas.getContext("2d");
const monitorTexture = new THREE.CanvasTexture(monitorCanvas);
monitorTexture.colorSpace = THREE.SRGBColorSpace;
monitorTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
monitorTexture.minFilter = THREE.LinearMipmapLinearFilter;
monitorTexture.magFilter = THREE.LinearFilter;
monitorTexture.generateMipmaps = true;

const monitorScreen = new THREE.Mesh(
  new THREE.PlaneGeometry(MONITOR_W, MONITOR_H),
  new THREE.MeshBasicMaterial({
    map: monitorTexture, transparent: true, opacity: 0.98,
    depthWrite: true, toneMapped: false, fog: false, side: THREE.FrontSide,
  })
);
monitorScreen.name = "holoMonitorScreen";
monitorScreen.position.y = MONITOR_Y;
monitorScreen.renderOrder = 2;
holoMonitor.add(monitorScreen);

{
  const cyan = new THREE.MeshBasicMaterial({ color: 0x22e6ff, transparent: true, opacity: 0.85, toneMapped: false });
  const dark = new THREE.MeshStandardMaterial({ color: 0x081526, metalness: 0.55, roughness: 0.32 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(MONITOR_W, MONITOR_H), dark);
  back.position.set(0, MONITOR_Y, -0.012);
  back.rotation.y = Math.PI;
  holoMonitor.add(back);

  const rim = (w, h, x, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), cyan);
    m.position.set(x, MONITOR_Y + y, -0.004);
    holoMonitor.add(m);
  };
  rim(MONITOR_W + 0.012, 0.008, 0, MONITOR_H / 2);
  rim(MONITOR_W + 0.012, 0.008, 0, -MONITOR_H / 2);
  rim(0.008, MONITOR_H, -MONITOR_W / 2, 0);
  rim(0.008, MONITOR_H, MONITOR_W / 2, 0);

  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = 256;
  glowCanvas.height = 160;
  const g = glowCanvas.getContext("2d");
  g.shadowColor = "rgba(34,230,255,0.95)";
  g.shadowBlur = 18;
  g.strokeStyle = "rgba(34,230,255,0.8)";
  g.lineWidth = 5;
  g.strokeRect(24, 24, 208, 112);
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(MONITOR_W * 256 / 208, MONITOR_H * 160 / 112),
    new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0.48, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })
  );
  glow.position.set(0, MONITOR_Y, -0.025);
  holoMonitor.add(glow);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.36, 0.055, 48), dark);
  base.position.y = 0.028;
  base.castShadow = !isIOS;
  holoMonitor.add(base);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.009, 8, 64), cyan);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.06;
  holoMonitor.add(baseRing);
  const bottom = MONITOR_Y - MONITOR_H / 2;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.045, bottom, 20), dark);
  pole.position.set(0, bottom / 2, -0.055);
  holoMonitor.add(pole);
  const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.035, 0.10), dark);
  emitter.position.set(0, bottom - 0.025, -0.025);
  holoMonitor.add(emitter);
  const emitterLine = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.008, 0.012), cyan);
  emitterLine.position.set(0, bottom - 0.006, 0.025);
  holoMonitor.add(emitterLine);
  const beamGeo = new THREE.BufferGeometry();
  beamGeo.setAttribute("position", new THREE.Float32BufferAttribute([
    -0.22, bottom, -0.02, 0.22, bottom, -0.02, MONITOR_W / 2, bottom + 0.16, -0.02,
    -0.22, bottom, -0.02, MONITOR_W / 2, bottom + 0.16, -0.02, -MONITOR_W / 2, bottom + 0.16, -0.02,
  ], 3));
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
    color: 0x22e6ff, transparent: true, opacity: 0.08, depthWrite: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  holoMonitor.add(beam);
}

const monitorObstacleBox = new THREE.Box3(
  new THREE.Vector3(-MONITOR_W / 2, 0, -0.18),
  new THREE.Vector3(MONITOR_W / 2, MONITOR_Y + MONITOR_H / 2, 0.18)
);

const monitor = {
  data: null, image: null, imageStatus: "", imageToken: 0, previous: null,
  draws: 0, lastSecond: -1, cameraTween: null,
  present: { phase: "idle", token: 0, request: null, segments: [], index: 0, timer: null,
    segmentStart: 0, duration: 0, tts: "none", utterance: null, gesture: 0, gestureTime: 0, caption: "" },
};
let monitorInternal = false;

const monObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function monText(v, max = 160) {
  if (typeof v !== "string") return "";
  return v.slice(0, max * 2)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ").trim().slice(0, max);
}
function monNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? Math.max(-1e12, Math.min(1e12, v)) : null;
  if (typeof v === "string" && v.length <= 32) {
    const s = v.trim().replace(/,/g, "");
    if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)) {
      const n = Number(s);
      if (Number.isFinite(n)) return Math.max(-1e12, Math.min(1e12, n));
    }
  }
  return null;
}
function monFormat(v) {
  if (typeof v !== "number") return String(v ?? "");
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(v);
}
function monImageUrl(v) {
  if (typeof v !== "string" || !v) return "";
  if (/^data:image\/(?:png|jpeg|webp|gif|avif);base64,/i.test(v.slice(0, 40))) {
    const limit = isIOS ? 3 * 1024 * 1024 : 8 * 1024 * 1024;
    if (v.length > limit) return "";
    const comma = v.indexOf(",");
    if (comma < 0 || !/^[a-z0-9+/=\r\n]+$/i.test(v.slice(comma + 1))) return "";
    return v;
  }
  if (v.length > 2048) return "";
  try {
    const u = new URL(v, window.location.href);
    if (u.username || u.password) return "";
    if (u.protocol === "https:") return u.href;
    if (u.protocol === "http:" && u.origin === window.location.origin) return u.href;
  } catch { /* Invalid URL. */ }
  return "";
}

function monNormalize(payload) {
  if (!monObj(payload)) return null;
  const d = {
    preset: "custom",
    title: monText(payload.title, 90) || "Custom Data",
    subtitle: monText(payload.subtitle, 150),
    bullets: [], metrics: [], chart: null, imageUrl: "", footer: "", progress: [],
  };
  if (Array.isArray(payload.bullets)) {
    d.bullets = payload.bullets.slice(0, 12).map((b) => monText(b, 220)).filter(Boolean);
  } else if (typeof payload.bullets === "string") {
    d.bullets = payload.bullets.slice(0, 4000).split(/\r?\n/).slice(0, 12).map((b) => monText(b, 220)).filter(Boolean);
  }
  let metrics = [];
  if (Array.isArray(payload.metrics)) metrics = payload.metrics.slice(0, 12);
  else if (monObj(payload.metrics)) {
    metrics = Object.keys(payload.metrics).slice(0, 12).map((label) => ({ label, value: payload.metrics[label] }));
  }
  for (const m of metrics) {
    if (!monObj(m)) continue;
    const label = monText(m.label, 40);
    if (!label) continue;
    const n = monNumber(m.value);
    const value = n !== null ? n : monText(m.value, 32);
    if (value === "") continue;
    d.metrics.push({ label, value, unit: monText(m.unit, 10) });
  }

  const c = payload.chart;
  let points = [];
  let type = "bar";
  let chartTitle = "";
  let line = [];
  if (Array.isArray(c)) points = c.slice(0, 12);
  else if (monObj(c)) {
    if (["bar", "line", "combo"].includes(c.type)) type = c.type;
    chartTitle = monText(c.title, 70);
    if (Array.isArray(c.data)) points = c.data.slice(0, 12);
    else if (Array.isArray(c.labels)) {
      let values = Array.isArray(c.values) ? c.values : null;
      if (!values && Array.isArray(c.datasets) && monObj(c.datasets[0]) && Array.isArray(c.datasets[0].data)) values = c.datasets[0].data;
      if (values) points = c.labels.slice(0, 12).map((label, i) => ({ label, value: values[i] }));
    }
    if (Array.isArray(c.line)) line = c.line.slice(0, 12).map(monNumber);
  }
  const clean = [];
  for (const p of points) {
    if (!monObj(p)) continue;
    const label = monText(p.label, 30);
    const value = monNumber(p.value);
    if (label && value !== null) clean.push({ label, value });
  }
  if (clean.length) {
    d.chart = { type, title: chartTitle, data: clean };
    if (line.length === clean.length && line.every((v) => v !== null)) d.chart.line = line;
  } else {
    const numeric = d.metrics.filter((m) => typeof m.value === "number");
    if (numeric.length >= 2) d.chart = { type: "bar", title: "", data: numeric.slice(0, 12).map((m) => ({ label: m.label, value: m.value })) };
  }
  d.imageUrl = monImageUrl(payload.imageUrl);
  d.footer = monText(payload.footer, 120);
  return d;
}

function monPresetData(id) {
  const base = { preset: id, title: "", subtitle: "", bullets: [], metrics: [], chart: null, imageUrl: "", footer: "", progress: [] };
  if (id === "briefing") return {
    ...base, title: "ONYX & NOVA OS", subtitle: "Mission overview | One intelligent workspace across web, mixed reality, and virtual worlds",
    metrics: [
      { label: "Nova Avatars", value: 4, unit: "" },
      { label: "Body Joints", value: 55, unit: "" },
      { label: "Facial Expressions", value: 32, unit: "" },
      { label: "Animations", value: 14, unit: "" },
    ],
    bullets: [
      "ONYX coordinates projects, information, and daily workflows.",
      "Nova is the interactive assistant for voice, movement, and presentations.",
      "Quest 3 brings the personal command room into mixed reality.",
      "The web portal bridge is ready to receive live project data.",
    ],
    footer: "SYSTEM ONLINE  |  NOVA READY  |  PORTAL BRIDGE STANDBY",
  };
  if (id === "kpi") return {
    ...base, title: "KPI Analytics", subtitle: "Illustrative demo data | Quarterly activity and engagement",
    metrics: [
      { label: "Q4 Activity", value: 92, unit: "" },
      { label: "Growth Q1 to Q4", value: "+130%", unit: "" },
      { label: "Engagement", value: 88, unit: "%" },
      { label: "Tasks Completed", value: 96, unit: "%" },
    ],
    chart: {
      type: "combo", title: "Quarterly performance",
      data: [
        { label: "Q1", value: 40 }, { label: "Q2", value: 56 },
        { label: "Q3", value: 73 }, { label: "Q4", value: 92 },
      ],
      line: [44, 60, 76, 95],
    },
    bullets: [
      "Activity rose from 40 in Q1 to 92 in Q4.",
      "Largest gain: Q3 to Q4.",
      "Demo figures for presentation purposes.",
    ],
    footer: "DEMO ANALYTICS  |  BARS: ACTIVITY  |  LINE: ENGAGEMENT TREND",
  };
  if (id === "roadmap") return {
    ...base, title: "Development Roadmap", subtitle: "Illustrative planning overview | Upcoming milestones",
    progress: [
      { label: "Quest 3 MR", value: 80, detail: "Mixed reality room, Nova interactions, and presentations" },
      { label: "Web Portal Bridge", value: 35, detail: "Connect live data from the ONYX-NOVA web portal" },
      { label: "Unreal 5.7", value: 20, detail: "Bring ONYX & NOVA environments into Unreal Engine" },
    ],
    bullets: [
      "Next: refine the Quest 3 mixed reality experience.",
      "Then: stream live portal dashboards to this monitor.",
      "Later: expand the world in Unreal Engine 5.7.",
    ],
    footer: "ROADMAP  |  PLANNING VALUES  |  THREE ACTIVE WORKSTREAMS",
  };
  if (id === "live") return {
    ...base, title: "Live Room Status", subtitle: "Real-time room telemetry | India Standard Time",
    footer: "LIVE TELEMETRY  |  UPDATES EVERY SECOND",
  };
  return null;
}

const MONITOR_PRESET_NAMES = { briefing: "ONYX Briefing", kpi: "KPI Analytics", roadmap: "Roadmap", live: "Live Status" };
function monResolvePreset(id) {
  if (typeof id !== "string") return null;
  const key = id.trim().toLowerCase();
  const aliases = {
    briefing: "briefing", onyx: "briefing", "onyx-briefing": "briefing", "onyx briefing": "briefing",
    kpi: "kpi", "kpi-analytics": "kpi", "kpi analytics": "kpi", analytics: "kpi",
    roadmap: "roadmap", live: "live", "live-status": "live", "live status": "live", status: "live",
  };
  return Object.prototype.hasOwnProperty.call(aliases, key) ? aliases[key] : null;
}

function monLive() {
  const now = new Date();
  let time = "", date = "";
  try {
    time = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now);
    date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(now);
  } catch {
    time = now.toISOString().slice(11, 19);
    date = now.toDateString();
  }
  const sel = document.getElementById("nova-avatar-select");
  const outfit = sel?.selectedOptions?.[0]?.textContent || state.avatarId;
  const light = lightingPresets[lightingState.preset]?.label || "Studio";
  const anim = navDisplayAnimation();
  return {
    time, date, outfit,
    lighting: light + (lightingState.custom ? " (Custom)" : ""),
    animation: NAV_POSE_LABELS[anim] || ANIM_LABELS[anim] || anim,
    fps: String(state.fps || 0),
    mode: state.inXR ? "Mixed Reality" : "Desktop / Mobile Preview",
    music: music.playing ? "Playing" : "Off",
    location: document.getElementById("nova-move-status")?.textContent || "Center",
  };
}

function monRound(x, y, w, h, r = 14) {
  const c = monitorCtx;
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function monPanel(x, y, w, h, accent = false) {
  const c = monitorCtx;
  monRound(x, y, w, h, 14);
  c.fillStyle = accent ? "rgba(14, 74, 105, 0.72)" : "rgba(12, 39, 66, 0.78)";
  c.fill();
  c.strokeStyle = accent ? "rgba(65, 232, 255, 0.55)" : "rgba(65, 170, 220, 0.30)";
  c.lineWidth = 1.5;
  c.stroke();
}
function monFont(size, weight = 500) {
  monitorCtx.font = weight + " " + size + "px " + MONITOR_FONT;
}
function monFit(text, maxWidth) {
  const c = monitorCtx;
  let s = String(text ?? "");
  if (c.measureText(s).width <= maxWidth) return s;
  while (s.length && c.measureText(s + "…").width > maxWidth) s = s.slice(0, -1);
  return s + "…";
}
function monDrawText(text, x, y, size = 24, color = "#eaf8ff", weight = 500, maxWidth = 1180, align = "left") {
  const c = monitorCtx;
  monFont(size, weight);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "alphabetic";
  c.fillText(monFit(text, maxWidth), x, y);
  c.textAlign = "left";
}
function monWrap(text, width, size, weight = 500, maxLines = 3) {
  monFont(size, weight);
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (let word of words) {
    while (monitorCtx.measureText(word).width > width && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && monitorCtx.measureText(word.slice(0, n)).width > width) n--;
      if (line) { lines.push(line); line = ""; }
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    const next = line ? line + " " + word : word;
    if (monitorCtx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = monFit(kept[maxLines - 1] + "…", width);
    return kept;
  }
  return lines;
}
function monValue(m) {
  return monFormat(m.value) + (m.unit ? (m.unit === "%" ? "%" : " " + m.unit) : "");
}
function monCards(metrics, x, y, w, h = 112) {
  if (!metrics.length) return;
  const items = metrics.slice(0, 4);
  const gap = 16;
  const cw = (w - gap * (items.length - 1)) / items.length;
  items.forEach((m, i) => {
    const cx = x + i * (cw + gap);
    monPanel(cx, y, cw, h, i === 0);
    monDrawText(m.label.toUpperCase(), cx + 20, y + 32, 17, "#9ccde2", 700, cw - 40);
    monDrawText(monValue(m), cx + 20, y + h - 23, h > 100 ? 43 : 34, i % 2 ? "#ffffff" : "#55edff", 750, cw - 40);
  });
}
function monBullets(bullets, x, y, w, h, cards = false) {
  const c = monitorCtx;
  if (!bullets.length) return;
  const count = Math.min(bullets.length, cards ? 6 : 5);
  const gap = cards ? 12 : 10;
  const rowH = Math.min(cards ? 100 : 105, (h - gap * (count - 1)) / count);
  for (let i = 0; i < count; i++) {
    const by = y + i * (rowH + gap);
    if (cards) monPanel(x, by, w, rowH);
    const size = rowH < 55 ? 19 : cards ? 25 : 22;
    const lineH = size + 7;
    const maxLines = Math.max(1, Math.min(3, Math.floor((rowH - 8) / lineH)));
    const lines = monWrap(bullets[i], w - 58, size, 500, maxLines);
    const total = lines.length * lineH;
    const start = by + (rowH - total) / 2 + size * 0.82;
    c.beginPath();
    c.arc(x + 23, by + rowH / 2, 5.5, 0, Math.PI * 2);
    c.fillStyle = i % 2 ? "#6c9cff" : "#35e8ff";
    c.fill();
    lines.forEach((line, j) => monDrawText(line, x + 43, start + j * lineH, size, "#edf7ff", 500, w - 58));
  }
}

function monChart(chart, x, y, w, h) {
  const c = monitorCtx;
  monPanel(x, y, w, h);
  const data = chart.data;
  monDrawText(chart.title || (chart.type === "line" ? "Trend" : "Data overview"), x + 22, y + 34, 21, "#eaf8ff", 700, w - 250);
  if (chart.type === "combo") {
    c.fillStyle = "#22cce8"; c.fillRect(x + w - 220, y + 21, 13, 13);
    monDrawText("Value", x + w - 200, y + 33, 15, "#b8d9e9", 500, 65);
    c.fillStyle = "#ffc86b"; c.fillRect(x + w - 125, y + 26, 20, 3);
    monDrawText("Trend", x + w - 98, y + 33, 15, "#b8d9e9", 500, 75);
  }
  const left = x + 76, right = x + w - 26, top = y + 70, bottom = y + h - 52;
  const values = data.map((p) => p.value).concat(chart.line || []);
  let min = Math.min(0, ...values), max = Math.max(0, ...values);
  if (max === min) max = min + 1;
  const raw = (max - min) / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
  min = Math.floor(min / step) * step;
  max = Math.ceil(max / step) * step;
  const py = (v) => bottom - (v - min) / (max - min) * (bottom - top);
  const compact = (v) => Math.abs(v) >= 10000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(v) : monFormat(v);
  const ticks = Math.round((max - min) / step);
  for (let i = 0; i <= ticks; i++) {
    const v = min + i * step, yy = py(v);
    c.strokeStyle = v === 0 ? "rgba(160,220,240,0.55)" : "rgba(120,180,215,0.16)";
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(left, yy); c.lineTo(right, yy); c.stroke();
    monDrawText(compact(v), left - 12, yy + 5, 15, "#a8c9dc", 500, 62, "right");
  }
  const slot = (right - left) / data.length;
  const bw = Math.min(88, slot * 0.52);
  const zero = py(0);
  data.forEach((p, i) => {
    const cx = left + slot * (i + 0.5);
    const yy = py(p.value);
    if (chart.type !== "line") {
      const grad = c.createLinearGradient(0, Math.min(yy, zero), 0, Math.max(yy, zero) + 1);
      grad.addColorStop(0, p.value < 0 ? "#ff7d9c" : "#42eaff");
      grad.addColorStop(1, p.value < 0 ? "#a83d70" : "#2875e8");
      c.fillStyle = grad;
      const bh = Math.max(1, Math.abs(zero - yy));
      monRound(cx - bw / 2, Math.min(yy, zero), bw, bh, Math.min(6, bh / 2));
      c.fill();
    }
    monDrawText(p.label, cx, bottom + 31, data.length > 8 ? 14 : 18, "#d9edf8", 600, slot - 8, "center");
  });
  if (chart.type === "combo" || chart.type === "line") {
    const line = chart.line || data.map((p) => p.value);
    c.save();
    c.strokeStyle = chart.type === "line" ? "#42eaff" : "#ffc86b";
    c.lineWidth = 3.5;
    c.shadowColor = c.strokeStyle;
    c.shadowBlur = 8;
    c.beginPath();
    line.forEach((v, i) => {
      const cx = left + slot * (i + 0.5), yy = py(v);
      if (i === 0) c.moveTo(cx, yy); else c.lineTo(cx, yy);
    });
    c.stroke();
    c.shadowBlur = 0;
    line.forEach((v, i) => {
      c.beginPath();
      c.arc(left + slot * (i + 0.5), py(v), 5.5, 0, Math.PI * 2);
      c.fillStyle = "#07192c"; c.fill(); c.stroke();
    });
    c.restore();
  }
  data.forEach((p, i) => {
    const cx = left + slot * (i + 0.5);
    let yy = py(p.value);
    if (p.value >= 0) {
      if (chart.line) yy = Math.min(yy, py(chart.line[i]));
      yy -= 12;
    } else yy += 23;
    monDrawText(compact(p.value), cx, yy, data.length > 8 ? 15 : 19, "#ffffff", 700, slot - 4, "center");
  });
}

function monDraw() {
  const d = monitor.data;
  if (!d) return;
  const c = monitorCtx;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, 1280, 720);
  const bg = c.createLinearGradient(0, 0, 1280, 720);
  bg.addColorStop(0, "rgba(4, 17, 34, 0.97)");
  bg.addColorStop(0.55, "rgba(5, 25, 48, 0.96)");
  bg.addColorStop(1, "rgba(5, 15, 38, 0.97)");
  c.fillStyle = bg;
  c.fillRect(0, 0, 1280, 720);
  c.strokeStyle = "rgba(70, 180, 230, 0.055)";
  c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= 1280; x += 40) { c.moveTo(x, 0); c.lineTo(x, 720); }
  for (let y = 0; y <= 720; y += 40) { c.moveTo(0, y); c.lineTo(1280, y); }
  c.stroke();

  const live = d.preset === "live" ? monLive() : null;
  const source = MONITOR_PRESET_NAMES[d.preset] || (d.preset === "portal" ? "Portal Data" : d.preset === "image" ? "Uploaded Slide" : "Custom Data");
  c.fillStyle = "#35e8ff";
  c.fillRect(42, 29, 28, 4);
  monDrawText("ONYX  /  NOVA", 82, 37, 16, "#55eaff", 700, 400);
  monDrawText(source.toUpperCase(), 1238, 37, 16, "#9ccde2", 700, 450, "right");
  let titleSize = 44;
  monFont(titleSize, 750);
  while (titleSize > 28 && c.measureText(d.title).width > 1196) { titleSize -= 2; monFont(titleSize, 750); }
  monDrawText(d.title, 42, 91, titleSize, "#ffffff", 750, 1196);
  monDrawText(d.subtitle, 42, 126, 21, "#a9cde0", 500, 1196);
  c.fillStyle = "rgba(55, 220, 255, 0.35)";
  c.fillRect(42, 145, 1196, 1);

  if (d.imageUrl) {
    monPanel(42, 164, 1196, 490);
    if (monitor.image) {
      const im = monitor.image;
      const scale = Math.min(1172 / im.width, 466 / im.height);
      const w = im.width * scale, h = im.height * scale;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(im, 42 + (1196 - w) / 2, 164 + (490 - h) / 2, w, h);
    } else {
      monDrawText(monitor.imageStatus || "Loading image…", 640, 415, 26, "#b8d9e9", 500, 1100, "center");
    }
  } else if (d.preset === "live" && live && !d.portalFeed) {
    monPanel(42, 166, 1196, 166, true);
    monDrawText(live.time, 70, 270, 88, "#ffffff", 700, 650);
    monDrawText("IST  |  UTC +05:30", 72, 307, 20, "#55eaff", 700, 500);
    monDrawText(live.date, 1208, 237, 27, "#eaf8ff", 600, 500, "right");
    monDrawText("●  LIVE", 1208, 282, 21, "#62f0b5", 700, 500, "right");
    const items = [
      ["Nova Outfit", live.outfit.replace(/^Nova\s*[—-]\s*/, "")],
      ["Room Lighting", live.lighting],
      ["Animation", live.animation],
      ["Frame Rate", live.fps + " FPS"],
      ["Location", live.location],
      ["Room Music", live.music],
    ];
    items.forEach(([label, value], i) => {
      const x = 42 + (i % 3) * 404, y = 350 + Math.floor(i / 3) * 154;
      monPanel(x, y, 388, 138);
      monDrawText(label.toUpperCase(), x + 22, y + 40, 17, "#9ccde2", 700, 344);
      const lines = monWrap(value, 344, 29, 700, 2);
      lines.forEach((line, j) => monDrawText(line, x + 22, y + 83 + j * 33, 29, "#ffffff", 700, 344));
    });
  } else if (d.preset === "roadmap" && !d.portalFeed) {
    d.progress.forEach((p, i) => {
      const y = 168 + i * 112;
      monPanel(42, y, 1196, 98);
      monDrawText(p.label, 66, y + 34, 26, "#ffffff", 700, 400);
      monDrawText(p.detail, 470, y + 33, 20, "#b0d0e1", 500, 640);
      monDrawText(p.value + "%", 1212, y + 34, 25, "#55eaff", 700, 100, "right");
      monRound(66, y + 57, 1146, 18, 9);
      c.fillStyle = "rgba(120,170,200,0.18)"; c.fill();
      const grad = c.createLinearGradient(66, 0, 1212, 0);
      grad.addColorStop(0, "#2875e8"); grad.addColorStop(1, "#42eaff");
      monRound(66, y + 57, 1146 * p.value / 100, 18, 9);
      c.fillStyle = grad; c.fill();
    });
    monDrawText("UPCOMING MILESTONES", 44, 530, 17, "#55eaff", 700, 600);
    d.bullets.forEach((b, i) => {
      const x = 42 + i * 404;
      monPanel(x, 544, 388, 108);
      monWrap(b, 348, 21, 500, 3).forEach((line, j) => monDrawText(line, x + 20, 578 + j * 27, 21, "#edf7ff", 500, 348));
    });
  } else if (d.chart) {
    let y = 164;
    const showCards = d.metrics.length && (d.preset !== "custom" || d.metrics.length <= 4);
    if (showCards && d.preset !== "custom") {
      monCards(d.metrics, 42, y, 1196, 104);
      y += 120;
    } else if (d.preset === "custom") {
      const vals = d.chart.data.map((p) => p.value);
      const total = vals.reduce((a, b) => a + b, 0);
      const highest = d.chart.data.reduce((a, b) => b.value > a.value ? b : a, d.chart.data[0]);
      monCards([
        { label: "Data Points", value: vals.length },
        { label: "Total", value: total },
        { label: "Average", value: Math.round(total / vals.length * 100) / 100 },
        { label: "Highest: " + highest.label, value: highest.value },
      ], 42, y, 1196, 104);
      y += 120;
    }
    if (d.bullets.length) {
      monChart(d.chart, 42, y, 826, 654 - y);
      monPanel(884, y, 354, 654 - y);
      monDrawText("HIGHLIGHTS", 906, y + 35, 17, "#55eaff", 700, 310);
      monBullets(d.bullets, 890, y + 52, 340, 654 - y - 66, false);
    } else monChart(d.chart, 42, y, 1196, 654 - y);
  } else {
    let y = 166;
    if (d.metrics.length) {
      monCards(d.metrics, 42, y, 1196, 116);
      y += 136;
    }
    if (d.bullets.length) monBullets(d.bullets, 42, y, 1196, 654 - y, true);
    else if (!d.metrics.length) monDrawText("No additional details.", 640, 410, 26, "#a9cde0", 500, 1100, "center");
  }

  c.fillStyle = "rgba(55, 220, 255, 0.30)";
  c.fillRect(42, 672, 1196, 1);
  c.beginPath(); c.arc(51, 696, 5, 0, Math.PI * 2);
  c.fillStyle = "#62f0b5"; c.fill();
  const caption = monitor.present.phase === "speaking" && state.inXR ? monitor.present.caption : "";
  monDrawText(caption || d.footer || "ONYX & NOVA  |  PRESENTATION MONITOR", 66, 702, 16, "#a9cde0", 600, 1010);
  monDrawText("NOVA MR", 1238, 702, 15, "#55eaff", 700, 140, "right");
  monitorTexture.needsUpdate = true;
  monitor.draws++;
}

const monEl = (id) => document.getElementById(id);
function monMessage(text, error = false) {
  const el = monEl("monitor-message");
  if (!el) return;
  el.textContent = text;
  el.style.color = error ? "#ff9eae" : "";
}
function monSyncUI() {
  const d = monitor.data;
  if (!d) return;
  document.querySelectorAll("[data-monitor-preset]").forEach((b) => {
    const active = b.dataset.monitorPreset === d.preset;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const show = monEl("monitor-show");
  if (show) show.checked = holoMonitor.visible;
  const p = monitor.present.phase;
  const status = monEl("monitor-status");
  const label = p === "walking" ? "Walking to monitor" : p === "speaking" ? "Explaining" : !holoMonitor.visible ? "Hidden" :
    (MONITOR_PRESET_NAMES[d.preset] || (d.preset === "portal" ? "Portal Data" : d.preset === "image" ? "Image" : "Custom Data"));
  if (status && status.textContent !== label) status.textContent = label;
  const stop = monEl("btn-monitor-stop");
  if (stop) stop.disabled = p === "idle";
  const clear = monEl("btn-monitor-clear-image");
  if (clear) clear.disabled = !d.imageUrl;
}

function monSetVisible(on) {
  holoMonitor.visible = !!on;
  if (!on) {
    if (monitor.present.phase !== "idle") monStop();
    monitor.cameraTween = null;
  } else monDraw();
  monSyncUI();
}

function monLoadImage(url, token, done) {
  const img = new Image();
  img.decoding = "async";
  if (!url.startsWith("data:")) {
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
  }
  const timer = setTimeout(() => {
    img.onload = img.onerror = null;
    img.src = "";
    done(null, token);
  }, 15000);
  img.onload = () => {
    clearTimeout(timer);
    try {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) throw new Error("Empty image");
      if (token !== monitor.imageToken) { done(null, token); return; }
      const maxW = 1172, maxH = 720;
      const scale = Math.min(1, maxW / w, maxH / h);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      done(canvas, token);
    } catch { done(null, token); }
  };
  img.onerror = () => { clearTimeout(timer); done(null, token); };
  img.src = url;
}

function monReleaseImage() {
  if (monitor.image) {
    monitor.image.width = 0;
    monitor.image.height = 0;
  }
  monitor.image = null;
}

function monApply(d, preparedImage = null, options = {}) {
  const previous = monitor.data;
  if (d.imageUrl && previous && !previous.imageUrl) monitor.previous = previous;
  monitor.imageToken++;
  const token = monitor.imageToken;
  monReleaseImage();
  monitor.data = d;
  monitor.image = preparedImage;
  monitor.imageStatus = d.imageUrl && !preparedImage ? "Loading image…" : "";
  if (options.show !== false && previous) holoMonitor.visible = true;
  monDraw();
  monSyncUI();

  const startExplanation = () => {
    if (token !== monitor.imageToken) return;
    if (options.explainNow) monExplain();
    else if (monitor.present.phase === "speaking") {
      if (options.passive) monStop();
      else monBeginSpeech();
    }
  };

  if (d.imageUrl && !preparedImage) {
    // Delay an explanation until the image has loaded or failed.
    if (monitor.present.phase === "speaking") monStop();
    monitor.pendingImageExplain = !!options.explainNow;
    monLoadImage(d.imageUrl, token, (canvas) => {
      if (token !== monitor.imageToken) {
        if (canvas) { canvas.width = 0; canvas.height = 0; }
        return;
      }
      monitor.image = canvas;
      monitor.imageStatus = canvas ? "" : "Image could not be loaded. Use an uploaded image or a CORS-enabled URL.";
      if (!canvas) monMessage(monitor.imageStatus, true);
      else monMessage("");
      monDraw();
      const pending = monitor.pendingImageExplain;
      monitor.pendingImageExplain = false;
      if (pending) monExplain();
    });
  } else {
    monitor.pendingImageExplain = false;
    startExplanation();
  }
  return true;
}

function monSetPreset(id) {
  const key = monResolvePreset(id);
  if (!key) return false;
  monMessage("");
  monitorFeed.override = false;
  const liveSlide = monitorFeed.mode === "live" ? monitorFeed.slides[key] : null;
  return monApply(liveSlide || monPresetData(key));
}

function monParseCustom(title, text) {
  const lines = String(text || "").slice(0, 6000).split(/\r?\n/)
    .map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean);
  const metrics = [], bullets = [];
  for (const line of lines) {
    const m = line.match(/^(.{1,60}?)\s*[:=]\s*([+-]?\s*(?:[$₹€£])?\s*(?:\d[\d,]*(?:\.\d+)?|\.\d+))\s*(%|[a-zA-Z]{1,8})?$/);
    if (m) {
      const raw = m[2].replace(/\s/g, "");
      const currency = (raw.match(/[$₹€£]/) || [""])[0];
      const n = monNumber(raw.replace(/[$₹€£]/g, ""));
      if (n !== null) {
        metrics.push({ label: monText(m[1], 40), value: n, unit: m[3] || "", currency });
        continue;
      }
    }
    bullets.push(monText(line, 220));
  }
  const d = monNormalize({ title: monText(title, 90) || "Custom Data", bullets: lines.slice(0, 12) });
  if (metrics.length >= 2) {
    d.metrics = metrics.slice(0, 12).map(({ label, value, unit }) => ({ label, value, unit }));
    d.chart = { type: "bar", title: "Data overview", data: metrics.slice(0, 12).map(({ label, value }) => ({ label, value })) };
    d.bullets = bullets.filter(Boolean).slice(0, 12);
    d.subtitle = "Custom data | " + metrics.length + " numeric values";
    if (!d.bullets.length) {
      const sorted = [...d.chart.data].sort((a, b) => b.value - a.value);
      d.bullets = [
        "Highest: " + sorted[0].label + " (" + monFormat(sorted[0].value) + ").",
        "Lowest: " + sorted[sorted.length - 1].label + " (" + monFormat(sorted[sorted.length - 1].value) + ").",
      ];
    }
  } else {
    d.subtitle = "Custom notes";
    d.bullets = lines.slice(0, 12).map((l) => monText(l, 220)).filter(Boolean);
  }
  d.footer = "CUSTOM DATA  |  NOVA PRESENTATION";
  return d;
}

async function monUpload(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    monMessage("Choose an image file.", true);
    return;
  }
  if (file.size > (isIOS ? 15 : 30) * 1024 * 1024) {
    monMessage("This image is too large. Choose a smaller image.", true);
    return;
  }
  const tokenAtStart = ++monitor.imageToken;
  // Invalidate any earlier pending image load without leaving the display stuck.
  if (monitor.data?.imageUrl && !monitor.image) {
    monitor.imageStatus = "Loading image…";
  }
  const url = URL.createObjectURL(file);
  monMessage("Loading image…");
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("Could not read this image."));
      img.src = url;
    });
    if (tokenAtStart !== monitor.imageToken) return;
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("Could not read this image.");
    const scale = Math.min(1, 1172 / img.naturalWidth, 720 / img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    const title = monText(monEl("monitor-title").value, 90) ||
      monText(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " "), 90) || "Uploaded Image";
    const d = monNormalize({ title, subtitle: "Uploaded image | Displayed in its original aspect ratio" });
    d.preset = "image";
    d.imageUrl = canvas.toDataURL("image/png");
    // JPEG is smaller for photographs; preserve PNG transparency only when needed.
    if (d.imageUrl.length > 1500000) d.imageUrl = canvas.toDataURL("image/jpeg", 0.9);
    d.footer = "LOCAL IMAGE  |  STAYS IN THIS BROWSER";
    monApply(d, canvas);
    monMessage("");
  } catch (err) {
    if (tokenAtStart === monitor.imageToken) {
      monMessage(err?.message || "Could not read this image.", true);
      if (monitor.data?.imageUrl && !monitor.image) monApply(monitor.data);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}

function monClearImage() {
  if (!monitor.data?.imageUrl) return;
  const previous = monitor.previous || monPresetData("briefing");
  monitor.previous = null;
  monEl("monitor-file").value = "";
  monMessage("");
  monApply(previous);
}

function monPresenterSpot() {
  holoMonitor.updateMatrixWorld(true);
  const obstacles = navObstacles();
  const candidates = [
    [-1.43, 0, 0.40], [-1.43, 0, 0.70], [-1.50, 0, 0.15],
    [1.30, 0, 0.40], [-1.15, 0, 0.85], [0, 0, 0.85],
  ];
  for (const c of candidates) {
    const p = navToRoom(holoMonitor, new THREE.Vector3(...c));
    p.y = 0;
    if (!navBlocked(p, obstacles, 0.23)) return p;
  }
  const p = navToRoom(holoMonitor, new THREE.Vector3(-1.30, 0, 0.40));
  return navNearestFree(p, obstacles, 0.20, 1.5);
}

function monPresenterYaw(p = novaRoot.position) {
  const normal = holoMonitor.rotation.y;
  const viewer = new THREE.Vector3(
    p.x + Math.sin(normal) * 3,
    0,
    p.z + Math.cos(normal) * 3
  );
  const base = Math.atan2(viewer.x - p.x, viewer.z - p.z);
  const toward = Math.atan2(holoMonitor.position.x - p.x, holoMonitor.position.z - p.z);
  return navAngle(base + THREE.MathUtils.clamp(navAngle(toward - base), -0.32, 0.32));
}

function monFocus() {
  if (!holoMonitor.visible) monSetVisible(true);
  if (state.inXR) {
    showXRToast("The presentation monitor is in the command area.", 1800);
    return false;
  }
  roomRoot.updateMatrixWorld(true);
  holoMonitor.updateMatrixWorld(true);
  const spot = monitor.present.phase === "speaking" && novaRoot ? novaRoot.position.clone() : monPresenterSpot();
  const points = [];
  for (const x of [-MONITOR_W / 2 - 0.04, MONITOR_W / 2 + 0.04]) {
    for (const y of [MONITOR_Y - MONITOR_H / 2 - 0.08, MONITOR_Y + MONITOR_H / 2 + 0.04]) {
      points.push(holoMonitor.localToWorld(new THREE.Vector3(x, y, 0)));
    }
  }
  for (const dx of [-0.34, 0.34]) {
    for (const y of [0, 1.88]) points.push(roomRoot.localToWorld(new THREE.Vector3(spot.x + dx, y, spot.z)));
  }

  const W = window.innerWidth, H = window.innerHeight;
  let left = 12, rightEdge = W - 12, top = 62, bottom = H - 72;
  const hud = monEl("hud-panel");
  if (hud && !hud.classList.contains("collapsed")) {
    const r = hud.getBoundingClientRect();
    if (W > 768) left = Math.max(left, Math.min(r.right + 12, W * 0.45));
    else {
      // On portrait screens, give the focused presentation the full view.
      hud.classList.add("collapsed");
    }
  }
  const availW = Math.max(0.3, (rightEdge - left) / W);
  const availH = Math.max(0.3, (bottom - top) / H);
  const ndcX = ((left + rightEdge) / 2) / W * 2 - 1;
  const ndcY = 1 - ((top + bottom) / 2) / H * 2;
  const worldQ = holoMonitor.getWorldQuaternion(new THREE.Quaternion());

  const blockers = [];
  for (const def of PROP_DEFS) {
    const node = propNodes[def.key];
    if (node && def.key !== "floorPad" && isChainVisible(node)) blockers.push(node);
  }
  for (const screen of interactiveScreens) if (isChainVisible(screen)) blockers.push(screen);
  if (droneRoot && isChainVisible(droneRoot)) blockers.push(droneRoot);
  const samples = [
    holoMonitor.localToWorld(new THREE.Vector3(0, MONITOR_Y, 0.02)),
    holoMonitor.localToWorld(new THREE.Vector3(-0.75, MONITOR_Y - 0.4, 0.02)),
    holoMonitor.localToWorld(new THREE.Vector3(0.75, MONITOR_Y - 0.4, 0.02)),
    holoMonitor.localToWorld(new THREE.Vector3(-0.75, MONITOR_Y + 0.4, 0.02)),
    holoMonitor.localToWorld(new THREE.Vector3(0.75, MONITOR_Y + 0.4, 0.02)),
    roomRoot.localToWorld(new THREE.Vector3(spot.x, 1.55, spot.z)),
    roomRoot.localToWorld(new THREE.Vector3(spot.x, 1.0, spot.z)),
    roomRoot.localToWorld(new THREE.Vector3(spot.x, 0.35, spot.z)),
  ];

  const calculate = (yawOffset, elevation, fov) => {
    const q = worldQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(NAV_UP, yawOffset));
    const forward = new THREE.Vector3(0, elevation, 1).normalize().applyQuaternion(q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const up = new THREE.Vector3().crossVectors(forward, right).normalize();
    const center = new THREE.Vector3();
    for (const axis of [right, up, forward]) {
      const vals = points.map((p) => p.dot(axis));
      center.addScaledVector(axis, (Math.min(...vals) + Math.max(...vals)) / 2);
    }
    const tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const tanH = tanV * camera.aspect;
    let distance = 1.2;
    for (const p of points) {
      const v = p.clone().sub(center);
      const depth = v.dot(forward);
      distance = Math.max(distance,
        Math.abs(v.dot(right)) / (tanH * availW * 0.92) + depth,
        Math.abs(v.dot(up)) / (tanV * availH * 0.92) + depth);
    }
    const target = center.clone()
      .addScaledVector(right, -ndcX * distance * tanH)
      .addScaledVector(up, -ndcY * distance * tanV);
    const position = target.clone().addScaledVector(forward, distance);
    return { position, target, fov, distance };
  };

  const baseFov = monitor.baseFov || camera.fov;
  const fovs = camera.aspect < 0.8 ? [78, 90, 100] :
    (left > 12 ? [baseFov, 58, 65] : [baseFov, 58]);
  let best = null;
  const ray = new THREE.Raycaster();
  for (const fov of fovs) {
    for (const [yawOffset, elevation] of [[0, 0.22], [0.20, 0.25], [-0.20, 0.25], [0.38, 0.30], [-0.38, 0.30], [0, 0.48], [0.25, 0.55], [0, 0.72]]) {
      const c = calculate(yawOffset, elevation, fov);
      const local = roomRoot.worldToLocal(c.position.clone());
      let score = Math.abs(yawOffset) * (camera.aspect < 0.8 ? 8 : 3) + Math.abs(elevation - 0.22) * 4 + (fov - baseFov) * (camera.aspect < 0.8 ? 0.015 : 0.035);
      if (Math.abs(local.x) > ROOM.halfW - 0.25 || local.z > ROOM.zFront - 0.25 ||
          local.z < ROOM.zBack + 0.25 || local.y > ROOM.h - 0.2 || local.y < 0.3) score += 100;
      for (const sample of samples) {
        const dir = sample.clone().sub(c.position);
        const dist = dir.length();
        ray.set(c.position, dir.normalize());
        ray.near = 0;
        ray.far = Math.max(0, dist - 0.08);
        if (ray.intersectObjects(blockers, true).some((hit) => isChainVisible(hit.object))) score += 12;
      }
      // Prefer a camera in front of the desk screens, close to the presenter.
      if (local.z > -0.55) score += Math.min(4, (local.z + 0.55) * 1.5);
      if (!best || score < best.score) best = { ...c, score };
    }
    if (best && best.score < 2) break;
  }

  if (!monitor.baseFov) monitor.baseFov = camera.fov;
  monitor.cameraTween = {
    start: performance.now(), duration: 1100,
    fromPos: camera.position.clone(), fromTarget: controls.target.clone(),
    toPos: best.position, toTarget: best.target,
    fromFov: camera.fov, toFov: best.fov,
  };
  return true;
}

function monSentence(s) {
  const t = String(s || "").trim();
  if (!t) return "";
  return /[.!?]$/.test(t) ? t : t + ".";
}
function monExplanation() {
  const d = monitor.data;
  if (!d) return [];
  const out = [];
  if (d.imageUrl) {
    out.push(monitor.image
      ? "This slide shows " + monSentence(d.title)
      : "The image for " + d.title + " could not be loaded.");
    for (const b of d.bullets.slice(0, 3)) out.push(monSentence(b));
    if (monitor.image) out.push("You can use Focus Monitor to take a closer look at the details.");
    return out;
  }
  if (d.preset === "live") {
    const l = monLive();
    return [
      "Here is the live status of the room. The current time is " + l.time.slice(0, 5) + " India Standard Time.",
      "I am wearing " + l.outfit.replace(/^Nova\s*[—-]\s*/, "") + ", and the room lighting is set to " + l.lighting + ".",
      "The room is running at " + l.fps + " frames per second, and the music is " + l.music.toLowerCase() + ".",
    ];
  }
  if (d.preset === "briefing") {
    return [
      "Welcome to the ONYX and NOVA operating system briefing.",
      "ONYX coordinates your projects, information, and daily workflows, while I help with voice commands, movement, and presentations.",
      "This room has four Nova avatars, fifty-five body joints, thirty-two facial expressions, and fourteen animations.",
      "The monitor is also ready to receive live data from the web portal.",
    ];
  }
  if (d.preset === "kpi") {
    return [
      "This is the KPI analytics overview, using illustrative demo data.",
      "Activity grew from 40 in the first quarter to 56 in the second, 73 in the third, and 92 in the fourth.",
      "That is a total increase of 130 percent, with the largest quarterly gain between the third and fourth quarters.",
      "Engagement is 88 percent, and 96 percent of tasks are completed.",
    ];
  }
  if (d.preset === "roadmap") {
    return [
      "Here is our development roadmap, with illustrative planning progress.",
      "The Quest 3 mixed reality room is at 80 percent, and it is the next experience to refine.",
      "The web portal bridge is at 35 percent. It will bring live portal data to this monitor.",
      "Unreal Engine 5.7 is at 20 percent, and will expand the ONYX and NOVA world.",
    ];
  }

  out.push("Let me explain " + monSentence(d.title));
  if (d.subtitle && d.preset !== "custom") out.push(monSentence(d.subtitle));
  if (d.chart?.data?.length) {
    const data = d.chart.data;
    const unitFor = (label) => {
      const m = d.metrics.find((x) => x.label === label);
      return m?.unit === "%" ? " percent" : m?.unit ? " " + m.unit : "";
    };
    const spoken = data.slice(0, 6).map((p) => p.label + " is " + monFormat(p.value) + unitFor(p.label));
    for (let i = 0; i < spoken.length; i += 3) out.push(monSentence(spoken.slice(i, i + 3).join(", ")));
    const high = data.reduce((a, b) => b.value > a.value ? b : a, data[0]);
    out.push("The highest value is " + high.label + ", at " + monFormat(high.value) + unitFor(high.label) + ".");
  } else if (d.metrics.length) {
    out.push(monSentence(d.metrics.slice(0, 4).map((m) => m.label + " is " + monValue(m).replace(/%/g, " percent")).join(", ")));
  }
  for (const b of d.bullets.slice(0, 4)) out.push(monSentence(b));
  return out;
}

function monSplitCaptions(sentences) {
  const result = [];
  for (const sentence of sentences) {
    const words = sentence.split(/\s+/).filter(Boolean);
    let chunk = [];
    for (const word of words) {
      if (chunk.length && (chunk.join(" ").length + word.length + 1 > 145)) {
        result.push(chunk.join(" "));
        chunk = [];
      }
      chunk.push(word);
    }
    if (chunk.length) result.push(chunk.join(" "));
  }
  return result.slice(0, 16);
}

function monCaption(text) {
  const el = monEl("monitor-caption");
  monitor.present.caption = text || "";
  if (el) {
    monEl("monitor-caption-text").textContent = text || "";
    el.hidden = !text;
  }
}

function monAnim(name) {
  if (!state.animNames.includes(name) && !novaActions.has(name)) return;
  if (state.avatarId === "meshy_b1" && !novaActions.has(name)) {
    name = novaActions.has("TalkOpen") && name.startsWith("Talk") ? "TalkOpen" : "Idle";
  }
  if (state.currentAnim === name) return;
  navInternalAnim = true;
  try { playAnimation(name); } finally { navInternalAnim = false; }
}

function monCancelSpeech() {
  const p = monitor.present;
  if (p.utterance) {
    p.utterance = null;
    try { window.speechSynthesis?.cancel(); } catch { /* Speech is optional. */ }
    face.speech = null;
  }
}

function monStop(options = {}) {
  const p = monitor.present;
  monitor.pendingImageExplain = false;
  monitor.queuedExplain = false;
  if (p.phase === "idle") {
    monCaption("");
    monSyncUI();
    return false;
  }
  const request = p.request;
  clearInterval(p.timer);
  p.timer = null;
  p.token++;
  p.phase = "idle";
  p.request = null;
  monCancelSpeech();
  monCaption("");
  if (options.restore !== false) {
    if (nav.furniture && nav.phase === "exit") {
      if (nav.request === request) nav.request = { type: "stand", anim: "Idle" };
    } else if (!nav.furniture) {
      if (request && nav.request === request && (nav.phase === "walk" || nav.phase === "turn")) {
        nav.phase = "free";
        nav.path = [];
        nav.request = null;
        nav.action = "stand";
        navMarker.visible = false;
      }
      monAnim("Idle");
      navSyncUI();
    }
  }
  monSyncUI();
  if (state.inXR) monDraw();
  return true;
}

function monReady() {
  return !!novaRoot && !!document.getElementById("loader")?.classList.contains("hidden") && !avatarSwitching;
}

function monUnlockSpeech() {
  // iOS Safari requires the first speech call to occur during a user gesture.
  if (!isIOS || !("speechSynthesis" in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch { /* Timer-based captions remain available. */ }
}

function monExplain() {
  if (!monReady()) {
    if (!document.getElementById("loader")?.classList.contains("hidden") || avatarSwitching) {
      monitor.queuedExplain = true;
      return true;
    }
    return false;
  }
  if (!holoMonitor.visible) monSetVisible(true);
  if (state.sceneMode === "props") setSceneMode("full");
  if (monitor.data?.imageUrl && !monitor.image && monitor.imageStatus === "Loading image…") {
    monitor.pendingImageExplain = true;
    return true;
  }

  const p = monitor.present;
  if (p.phase !== "idle") monStop();
  clearTimeout(talkReturnTimer);
  try {
    if ("speechSynthesis" in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) window.speechSynthesis.cancel();
  } catch { /* Speech is optional. */ }
  face.speech = null;

  const spot = monPresenterSpot();
  let pathStart = novaRoot.position;
  if (nav.furniture && nav.approach) {
    pathStart = navToRoom(propNodes[nav.furniture], nav.approach);
  }
  const path = monFindPath(pathStart, spot);
  if (!path) {
    monMessage("Nova cannot find a clear path to the monitor.", true);
    return false;
  }
  monitorInternal = true;
  let ok = false;
  try { ok = novaMoveTo("floor", spot); }
  finally { monitorInternal = false; }
  if (!ok) return false;

  p.token++;
  p.phase = "walking";
  p.request = nav.request;
  p.request.presenter = true;
  p.request.yaw = monPresenterYaw(spot);
  p.walkStart = 0;
  navMarker.visible = false;
  navSyncUI();
  monCaption("Nova is walking to the presentation monitor…");
  monSyncUI();
  return true;
}

function monBeginSpeech() {
  const p = monitor.present;
  clearInterval(p.timer);
  monCancelSpeech();
  p.token++;
  p.phase = "speaking";
  p.segments = monSplitCaptions(monExplanation());
  p.index = -1;
  p.gesture = 0;
  p.gestureTime = performance.now();
  monAnim("TalkOpen");
  monNextSegment();
  if (p.phase === "speaking") {
    p.timer = setInterval(monSpeechTick, 100);
  }
  monSyncUI();
}

function monNextSegment() {
  const p = monitor.present;
  monCancelSpeech();
  p.index++;
  if (p.index >= p.segments.length) {
    monStop();
    return;
  }
  const text = p.segments[p.index];
  monCaption(text);
  p.segmentStart = performance.now();
  const words = text.split(/\s+/).length;
  p.duration = Math.max(2200, words * 390 + 650);
  p.tts = "none";
  const token = p.token, index = p.index;
  const marker = {};
  p.utterance = marker;
  const current = () => p.token === token && p.index === index && p.phase === "speaking" && p.utterance === marker;
  try {
    novaSay(text, {
      start: () => { if (current()) p.tts = "speaking"; },
      end: () => { if (current()) p.tts = "ended"; },
      error: () => { if (current()) p.tts = "error"; },
    });
    if (!("speechSynthesis" in window) || !face.speech) {
      p.tts = "error";
      p.utterance = null;
    }
  } catch {
    p.tts = "error";
    p.utterance = null;
  }
  if (state.inXR) monDraw();
}

function monSpeechTick() {
  const p = monitor.present;
  if (p.phase !== "speaking") return;
  const elapsed = performance.now() - p.segmentStart;
  if (p.tts === "ended") {
    // Some browsers immediately end speech when audio is unavailable.
    if (elapsed >= 900) { monNextSegment(); return; }
    p.tts = "error";
  }
  if (p.tts === "speaking") {
    if (elapsed > p.duration * 2.2 + 4000) monNextSegment();
    return;
  }
  if (elapsed >= p.duration) monNextSegment();
}

function monInterrupt() {
  if (monitorInternal) return;
  if (monitor.present.phase !== "idle" || monitor.pendingImageExplain || monitor.queuedExplain) {
    monStop({ restore: false });
  }
}

function monUpdate(dt) {
  const p = monitor.present;
  if (monitor.queuedExplain && monReady()) {
    monitor.queuedExplain = false;
    monExplain();
  }
  if (p.phase === "walking") {
    if (isHeld("nova")) {
      monStop({ restore: false });
    } else if (nav.request !== p.request) {
      monStop({ restore: false });
    } else if (nav.phase === "free" && !nav.furniture && !avatarSwitching) {
      monBeginSpeech();
    } else if ((p.walkStart += dt) > 45) {
      monStop();
      monMessage("Nova could not reach the monitor. Please try again.", true);
    }
  } else if (p.phase === "speaking") {
    if (isHeld("nova")) {
      monStop({ restore: false });
    } else if (!avatarSwitching) {
      navTurn(monPresenterYaw(), dt, 4);
      if (performance.now() - p.gestureTime > 3200) {
        p.gestureTime = performance.now();
        p.gesture++;
      }
      const desired = p.gesture % 2 === 0 ? "TalkOpen" : "TalkPassionate";
      if (state.currentAnim !== desired) monAnim(desired);
    }
  }

  const tween = monitor.cameraTween;
  if (tween) {
    if (state.inXR) monitor.cameraTween = null;
    else {
      const t = Math.min(1, (performance.now() - tween.start) / tween.duration);
      const e = t * t * (3 - 2 * t);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      if (tween.toFov) {
        camera.fov = THREE.MathUtils.lerp(tween.fromFov, tween.toFov, e);
        camera.updateProjectionMatrix();
      }
      if (t >= 1) monitor.cameraTween = null;
    }
  }
}

function monMeshyGesture() {
  if (monitor.present.phase !== "speaking" || state.avatarId !== "meshy_b1" || !b1Root || nav.furniture) return;
  const names = ["LeftArm", "LeftForeArm"];
  const bones = names.map(navMeshyBone);
  if (bones.some((b) => !b)) return;
  navMeshySaved = bones.map((node) => ({ node, position: node.position.clone(), quaternion: node.quaternion.clone() }));
  const t = performance.now() / 1000;
  const w = 0.55 + 0.25 * Math.sin(t * 1.8);
  navMeshyAim("LeftArm", "LeftForeArm", new THREE.Vector3(0.75, -0.25 + Math.sin(t * 2) * 0.08, 0.35), w);
  navMeshyAim("LeftForeArm", "LeftHand", new THREE.Vector3(0.85, 0.05, 0.30), w);
}

// ---------- Live Portal monitor feed (GET /api/onyx-mr-monitor) ----------
// Same-origin, read-only. Probes once on startup; on HTTP 200 with JSON { ok: true }
// the four preset slides switch to Live Portal data and refresh every 30 s.
// On 404/401/403/network errors or non-JSON responses (e.g. GitHub Pages) it stops
// silently and the built-in demo slides stay in place. window.NOVA_MONITOR.setData
// and NOVA_MONITOR_DATA postMessage remain overrides until a preset is chosen again.
const MONITOR_FEED_CHANNELS = ["briefing", "kpi", "roadmap", "live"];
const MONITOR_FEED_INTERVAL_MS = 30000;
const monitorFeed = {
  mode: "demo", slides: {}, timer: null, inflight: null, stopped: false,
  override: false, generatedAt: "", degraded: false, sources: {}, polls: 0, lastError: "",
};

function monFeedSyncUI() {
  const live = monitorFeed.mode === "live";
  const el = monEl("monitor-feed-status");
  if (el) {
    let label = live ? "Live Portal" : "Demo";
    if (live && monitorFeed.generatedAt) {
      const t = new Date(monitorFeed.generatedAt);
      if (!Number.isNaN(t.getTime())) {
        try {
          label += " · " + new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).format(t) + " IST";
        } catch { /* keep plain label */ }
      }
    }
    if (live && monitorFeed.degraded) label += " · partial";
    if (el.textContent !== label) el.textContent = label;
    el.dataset.mode = live ? "live" : "demo";
  }
}

function monFeedHostCanServeApi() {
  // GitHub Pages (and file://) never serve /api/*, and browsers log each HTTP 404 to the
  // console, so auto-polling is skipped there. Portal origins (*.pages.dev, localhost,
  // 127.0.0.1, custom domains) probe once on startup.
  if (!/^https?:$/.test(window.location.protocol)) return false;
  const host = window.location.hostname.toLowerCase();
  return !(host === "github.io" || host.endsWith(".github.io"));
}

function monFeedStopTimer() {
  if (monitorFeed.timer) { clearInterval(monitorFeed.timer); monitorFeed.timer = null; }
}

function monFeedApplyPayload(json) {
  const next = {};
  for (const ch of MONITOR_FEED_CHANNELS) {
    if (!monObj(json[ch])) continue;
    const d = monNormalize(json[ch]);
    if (!d) continue;
    d.preset = ch;
    d.portalFeed = true;
    d.progress = [];
    next[ch] = d;
  }
  if (!Object.keys(next).length) return false;
  monitorFeed.slides = { ...monitorFeed.slides, ...next };
  monitorFeed.mode = "live";
  monitorFeed.generatedAt = typeof json.generatedAt === "string" ? json.generatedAt : "";
  monitorFeed.degraded = json.degraded === true;
  monitorFeed.sources = monObj(json.sources) ? json.sources : {};
  monFeedSyncUI();
  const current = monitor.data?.preset;
  if (!monitorFeed.override && MONITOR_FEED_CHANNELS.includes(current) && monitorFeed.slides[current]) {
    const slide = monitorFeed.slides[current];
    if (slide.imageUrl && monitor.data?.imageUrl === slide.imageUrl && monitor.image) {
      monitor.data = slide;
      monDraw();
      monSyncUI();
    } else {
      monApply(slide, null, { show: false, passive: true });
    }
  }
  return true;
}

async function monFeedPoll(manual = false) {
  if (monitorFeed.inflight) return monitorFeed.inflight;
  if (monitorFeed.stopped && !manual) return false;
  const run = (async () => {
    const btn = monEl("btn-monitor-refresh");
    if (btn && manual) btn.disabled = true;
    try {
      const res = await fetch(new URL("/api/onyx-mr-monitor", window.location.origin).href, {
        credentials: "same-origin", cache: "no-store", redirect: "manual",
        headers: { Accept: "application/json" },
      });
      monitorFeed.polls++;
      const type = (res.headers.get("content-type") || "").toLowerCase();
      if (res.status !== 200 || (type && !type.includes("json"))) {
        monitorFeed.lastError = "http " + res.status;
        if (monitorFeed.mode !== "live") { monitorFeed.stopped = true; monFeedStopTimer(); }
        if (manual) monMessage(monitorFeed.mode === "live" ? "Live portal data is unavailable right now." : "Live portal feed not available here. Showing demo slides.");
        return false;
      }
      let json = null;
      try { json = JSON.parse(await res.text()); } catch { json = null; }
      if (!monObj(json) || json.ok !== true || !monFeedApplyPayload(json)) {
        monitorFeed.lastError = "invalid payload";
        if (monitorFeed.mode !== "live") { monitorFeed.stopped = true; monFeedStopTimer(); }
        if (manual) monMessage(monitorFeed.mode === "live" ? "Live portal data is unavailable right now." : "Live portal feed not available here. Showing demo slides.");
        return false;
      }
      monitorFeed.lastError = "";
      monitorFeed.stopped = false;
      if (!monitorFeed.timer) monitorFeed.timer = setInterval(() => { monFeedPoll(false); }, MONITOR_FEED_INTERVAL_MS);
      if (manual) monMessage("Monitor data refreshed from the live portal.");
      return true;
    } catch {
      monitorFeed.lastError = "network";
      if (monitorFeed.mode !== "live") { monitorFeed.stopped = true; monFeedStopTimer(); }
      if (manual) monMessage("Live portal feed not available here. Showing demo slides.");
      return false;
    } finally {
      if (btn) btn.disabled = false;
      monitorFeed.inflight = null;
    }
  })();
  monitorFeed.inflight = run;
  return run;
}

/*
 * Soniya / ONYX-NOVA web portal bridge
 * -----------------------------------
 * window.NOVA_MONITOR.setData({
 *   title: "Weekly Report",
 *   subtitle: "Updated today",
 *   bullets: ["First highlight", "Second highlight"],
 *   metrics: [{ label: "Users", value: 120, unit: "" }],
 *   chart: { type: "combo", labels: ["Q1", "Q2"], values: [40, 82] },
 *   imageUrl: "https://example.com/slide.png", // optional; HTTPS or raster data URL
 *   explainNow: false
 * });
 * setPreset("briefing" | "kpi" | "roadmap" | "live") selects a built-in slide.
 * explain() walks Nova to the monitor and explains the current slide.
 * stop() ends the presentation. getData() returns a copy of the current slide.
 *
 * Cross-window usage:
 * iframe.contentWindow.postMessage({ type: "NOVA_MONITOR_DATA", ...payload }, targetOrigin);
 * Also supported: { type: "NOVA_MONITOR_PRESET", preset: "kpi" },
 * { type: "NOVA_MONITOR_EXPLAIN" }, and { type: "NOVA_MONITOR_STOP" }.
 *
 * Accepted senders: this window, same-origin windows, known ONYX portal origins,
 * and the direct parent/opener window. To restrict a future portal integration,
 * set <meta name="nova-monitor-origins" content="https://portal.example.com">.
 * When that meta tag is present, only same-origin and the listed origins are accepted.
 */
const MONITOR_PORTAL_ORIGINS = new Set([
  "https://knightrk.github.io",
  "https://onyx-nova-v7-test.pages.dev",
]);

function monTrustedMessage(event) {
  const origin = event.origin;
  if (!origin || origin === "null") return false;
  if (origin === window.location.origin) return true;
  const configured = document.querySelector('meta[name="nova-monitor-origins"]');
  if (configured) {
    return configured.content.split(",").map((s) => s.trim()).filter(Boolean).includes(origin);
  }
  if (MONITOR_PORTAL_ORIGINS.has(origin)) return true;
  let secure = false;
  try {
    const u = new URL(origin);
    secure = u.protocol === "https:" || ((u.hostname === "localhost" || u.hostname === "127.0.0.1") && u.protocol === "http:");
  } catch { return false; }
  if (!secure) return false;
  return (window.parent !== window && event.source === window.parent) ||
    (!!window.opener && event.source === window.opener);
}

function monSetData(payload, source = "custom") {
  try {
    const d = monNormalize(payload);
    if (!d) return false;
    d.preset = source;
    if (payload.imageUrl !== undefined && payload.imageUrl !== null && payload.imageUrl !== "" && !d.imageUrl) {
      monMessage("The supplied image URL is not supported.", true);
      return false;
    }
    monMessage("");
    monitorFeed.override = true;
    return monApply(d, null, { explainNow: payload.explainNow === true, passive: source === "portal" });
  } catch {
    monMessage("The monitor data could not be read.", true);
    return false;
  }
}

window.NOVA_MONITOR = Object.freeze({
  setData: (payload) => monSetData(payload, "portal"),
  setPreset: (id) => monSetPreset(id),
  explain: () => monExplain(),
  stop: () => monStop(),
  refresh: () => monFeedPoll(true),
  getFeedState: () => ({
    mode: monitorFeed.mode, stopped: monitorFeed.stopped, override: monitorFeed.override,
    generatedAt: monitorFeed.generatedAt, degraded: monitorFeed.degraded, polls: monitorFeed.polls,
    channels: Object.keys(monitorFeed.slides),
  }),
  getData: () => monitor.data ? JSON.parse(JSON.stringify({
    ...monitor.data,
    visible: holoMonitor.visible,
    presentation: monitor.present.phase,
    imageLoaded: !!monitor.image,
  })) : null,
});

window.addEventListener("message", (event) => {
  try {
    if (!monTrustedMessage(event)) return;
    const msg = event.data;
    if (!monObj(msg) || typeof msg.type !== "string") return;
    if (!["NOVA_MONITOR_DATA", "NOVA_MONITOR_PRESET", "NOVA_MONITOR_EXPLAIN", "NOVA_MONITOR_STOP"].includes(msg.type)) return;
    const now = performance.now();
    let ok = false;
    if (msg.type === "NOVA_MONITOR_DATA") ok = monSetData(msg, "portal");
    else if (msg.type === "NOVA_MONITOR_PRESET") ok = monSetPreset(msg.preset);
    else if (msg.type === "NOVA_MONITOR_EXPLAIN") ok = monExplain();
    else if (msg.type === "NOVA_MONITOR_STOP") ok = monStop();
    if (event.source && event.source !== window && typeof event.source.postMessage === "function") {
      event.source.postMessage({
        type: "NOVA_MONITOR_ACK", ok,
        requestId: typeof msg.requestId === "string" ? monText(msg.requestId, 80) : null,
      }, event.origin);
    }
  } catch { /* Ignore malformed messages from other windows. */ }
});

{
  document.querySelectorAll("[data-monitor-preset]").forEach((b) => {
    b.addEventListener("click", () => monSetPreset(b.dataset.monitorPreset));
  });
  monEl("monitor-show").addEventListener("change", (e) => monSetVisible(e.target.checked));
  monEl("btn-monitor-focus").addEventListener("click", monFocus);
  const explainClick = () => {
    monUnlockSpeech();
    monExplain();
  };
  monEl("btn-monitor-explain").addEventListener("click", explainClick);
  monEl("btn-monitor-present").addEventListener("click", () => {
    monUnlockSpeech();
    if (monExplain()) monFocus();
  });
  monEl("btn-monitor-stop").addEventListener("click", () => monStop());
  monEl("btn-monitor-caption-stop").addEventListener("click", () => monStop());
  monEl("monitor-custom-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = monEl("monitor-title").value;
    const text = monEl("monitor-data").value;
    if (!title.trim() && !text.trim()) {
      monMessage("Enter a title or some data first.", true);
      return;
    }
    monMessage("");
    monitorFeed.override = true;
    monApply(monParseCustom(title, text));
  });
  monEl("btn-monitor-upload").addEventListener("click", () => monEl("monitor-file").click());
  monEl("monitor-file").addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) monUpload(file);
    e.target.value = "";
  });
  monEl("btn-monitor-clear-image").addEventListener("click", monClearImage);
  controls.addEventListener("start", () => { monitor.cameraTween = null; });

  monitorScreen.userData.holoScreen = {
    handleUV: () => false,
  };
  monApply(monPresetData("briefing"), null, { show: false });
  monFeedSyncUI();
  monEl("btn-monitor-refresh")?.addEventListener("click", () => { monFeedPoll(true); });
  // Auto-poll everywhere except GitHub Pages and file:// (see monFeedHostCanServeApi).
  if (monFeedHostCanServeApi()) monFeedPoll(false);
  const tickClock = () => {
    if (monitor.data?.preset === "live" && holoMonitor.visible) monDraw();
    setTimeout(tickClock, 1000 - (Date.now() % 1000) + 5);
  };
  setTimeout(tickClock, 1000 - (Date.now() % 1000) + 5);
}

// ---------- Animation Loop ----------
const clock = new THREE.Clock();
let frameCount = 0;
let lastFpsTime = performance.now();
let lastScreenDraw = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  updateNovaNavigation(dt);
  monUpdate(dt);
  updateMiniBot(dt);
  roomCameraPathUpdate(dt);
  loungeClampXRUser();
  navRestoreMeshy();

  if (state.avatarId === "black_outfit" || state.avatarId === "white_denim") updateEgKinVrm(dt, elapsed, egkinVrm, egkinRoot);
  else if (state.avatarId === "bra_bikini") updateEgKinVrm(dt, elapsed, egkinBikiniVrm, egkinBikiniRoot);
  else if (novaMixer) {
    novaMixer.update(dt);
    navApplyMeshyPose();
    monMeshyGesture();
  }

  // Scroll hologram scanlines
  if (state.hologramMode) {
    holoScanTex.offset.y = (elapsed * 0.45) % 1;
  }

  // AI Companion Drone hover / orbit
  if (droneRoot) {
    if (isHeld("drone") || movedProps.has("drone")) {
      // user placed the drone: keep it where it was left
    } else if (state.droneOrbit) {
      const ang = elapsed * 0.55;
      droneRoot.position.x = Math.cos(ang) * 1.45;
      droneRoot.position.z = -1.95 + Math.sin(ang) * 1.05;
      droneRoot.position.y = 1.62 + Math.sin(elapsed * 2.2) * 0.08;
      droneRoot.rotation.y = -ang + Math.PI * 1.5;
    } else {
      droneRoot.position.x = (holoMonitor.visible ? -1.05 : 1.08) + Math.sin(elapsed * 0.9) * 0.06;
      droneRoot.position.z = -2.18 + Math.cos(elapsed * 0.7) * 0.05;
      droneRoot.position.y = (holoMonitor.visible ? 2.35 : 1.58) + Math.sin(elapsed * 2.0) * 0.065;
      droneRoot.rotation.y = Math.PI - 0.35 + Math.sin(elapsed * 0.6) * 0.12;
    }
    droneRoot.rotation.z = Math.sin(elapsed * 1.5) * 0.04;
  }

  // Outside city: flying traffic, beacons, holograms, stars
  if (virtualRoomGroup.visible) updateOutsideCity(elapsed);

  // Onyx Core gentle rotation & float above pedestal
  const core = propNodes.onyxCore;
  if (core && core.visible && !isHeld("onyxCore")) {
    core.rotation.y = elapsed * 0.65;
    if (!movedProps.has("onyxCore")) core.position.y = 1.32 + Math.sin(elapsed * 1.8) * 0.035;
  }

  // Periodic HUD canvas refresh (~8 Hz)
  if (elapsed - lastScreenDraw > 0.125) {
    lastScreenDraw = elapsed;
    redrawLeftScreen(elapsed);
    drawFrameHologram(elapsed);
    if (Math.floor(elapsed) !== Math.floor(elapsed - 0.125)) {
      redrawCenterScreen();
    }
  }

  // FPS counter
  frameCount++;
  const now = performance.now();
  if (now - lastFpsTime >= 600) {
    state.fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    document.getElementById("pill-fps").textContent = String(state.fps);
    frameCount = 0;
    lastFpsTime = now;
  }

  document.body.classList.toggle("monitor-presenting", monitor.present.phase !== "idle");
  const monitorHud = document.getElementById("hud-panel");
  document.body.classList.toggle("monitor-hud-collapsed", monitorHud.classList.contains("collapsed"));
  if (monitor.present.phase !== "idle") {
    const caption = document.getElementById("monitor-caption");
    let bottom = "";
    if (window.innerWidth <= 768 && !monitorHud.classList.contains("collapsed")) {
      bottom = Math.max(16, window.innerHeight - monitorHud.getBoundingClientRect().top + 10) + "px";
    }
    if (caption.style.bottom !== bottom) caption.style.bottom = bottom;
  }

  updateXRInteractions(dt);
  const lightingNow = performance.now();
  updateLightingPosition(lightingLastFrame ? Math.min((lightingNow - lightingLastFrame) / 1000, 1) : dt);
  lightingLastFrame = lightingNow;

  if (!state.inXR) {
    controls.update();
    if (state.roomWalls && state.scalePreset !== "mini") {
      const s = roomRoot.scale.x;
      const pad = 0.25 * s;
      // x/z bounds handled by loungeClampDesktopCamera (main room + doorway + attached lounge)
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.2, roomRoot.position.y + ROOM.h * s - 0.2);
    }
    loungeClampDesktopCamera();
    loungeUpdateUserSide();
  }
  renderer.render(scene, camera);
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});


// ---------- Room Music: procedural ambient synth + optional Space Radio ----------
const music = {
  playing: false,
  mode: "synth", // "synth" | "radio"
  volume: 0.55,
  ctx: null,
  master: null,
  synthBus: null,
  voices: [],
  chordTimer: null,
  chordIdx: 0,
  radio: null,
  fadeTimer: null,
};
const AMBIENT_CHORDS = [
  [110.00, 164.81, 220.00, 261.63, 329.63], // A minor add9
  [87.31, 130.81, 174.61, 220.00, 261.63],  // F major
  [130.81, 196.00, 246.94, 329.63, 392.00], // C major
  [98.00, 146.83, 196.00, 246.94, 293.66],  // G major
];

function ensureAudioCtx() {
  if (music.ctx) return music.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = music.volume;
  master.connect(ctx.destination);
  music.ctx = ctx;
  music.master = master;
  return ctx;
}

function buildSynth() {
  const ctx = music.ctx;
  if (music.synthBus) return;
  const bus = ctx.createGain();
  bus.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  filter.Q.value = 0.8;
  // Slow filter sweep for movement
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.045;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 380;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  // Soft space echo
  const delay = ctx.createDelay(2.0);
  delay.delayTime.value = 0.62;
  const fb = ctx.createGain();
  fb.gain.value = 0.38;
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  bus.connect(filter);
  filter.connect(music.master);
  filter.connect(delay);
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(music.master);
  music.synthBus = bus;
  music.synthFilter = filter;
}

function setChord(idx, glide = 6) {
  const ctx = music.ctx;
  const chord = AMBIENT_CHORDS[idx % AMBIENT_CHORDS.length];
  const now = ctx.currentTime;
  if (!music.voices.length) {
    chord.forEach((f, i) => {
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.16 : 0.09;
      g.connect(music.synthBus);
      const oscs = [-5, 5].map((cents) => {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "sine" : "triangle";
        o.frequency.value = f;
        o.detune.value = cents;
        o.connect(g);
        o.start();
        return o;
      });
      music.voices.push({ oscs, gain: g });
    });
    // Soft shimmer: high sine with slow tremolo
    const sg = ctx.createGain();
    sg.gain.value = 0.012;
    const sh = ctx.createOscillator();
    sh.type = "sine";
    sh.frequency.value = chord[3] * 4;
    const trem = ctx.createOscillator();
    trem.frequency.value = 0.18;
    const tremGain = ctx.createGain();
    tremGain.gain.value = 0.008;
    trem.connect(tremGain).connect(sg.gain);
    sh.connect(sg).connect(music.synthBus);
    sh.start();
    trem.start();
    music.shimmer = sh;
  } else {
    music.voices.forEach((v, i) => {
      v.oscs.forEach((o) => o.frequency.setTargetAtTime(chord[i], now, glide / 3));
    });
    if (music.shimmer) music.shimmer.frequency.setTargetAtTime(chord[3] * 4, now, glide / 3);
  }
}

function startSynth() {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  buildSynth();
  setChord(music.chordIdx);
  const now = ctx.currentTime;
  music.synthBus.gain.cancelScheduledValues(now);
  music.synthBus.gain.setTargetAtTime(1.0, now, 1.2);
  clearInterval(music.chordTimer);
  music.chordTimer = setInterval(() => {
    music.chordIdx = (music.chordIdx + 1) % AMBIENT_CHORDS.length;
    if (music.playing && music.mode === "synth") setChord(music.chordIdx, 7);
  }, 9000);
}

function stopSynth() {
  if (!music.synthBus) return;
  const now = music.ctx.currentTime;
  music.synthBus.gain.cancelScheduledValues(now);
  music.synthBus.gain.setTargetAtTime(0, now, 0.6);
  clearInterval(music.chordTimer);
}

function ensureRadio() {
  if (music.radio) return music.radio;
  const a = new Audio();
  a.preload = "none";
  a.loop = false;
  a.crossOrigin = null;
  a.volume = music.volume;
  a.addEventListener("error", () => {
    if (music.mode === "radio" && music.playing) {
      music.mode = "synth";
      startSynth();
      syncMusicUI();
      showVoicePill("Space Radio unavailable right now. Playing Ambient Synth instead.", "", 3500);
    }
  });
  music.radio = a;
  return a;
}

function startRadio() {
  const a = ensureRadio();
  if (!a.src) a.src = "https://ice2.somafm.com/spacestation-128-mp3";
  a.volume = music.volume;
  const p = a.play();
  if (p && p.catch) p.catch(() => {});
}

function stopRadio(clearSrc = false) {
  if (!music.radio) return;
  try { music.radio.pause(); } catch {}
  if (clearSrc) {
    music.radio.removeAttribute("src");
    try { music.radio.load(); } catch {}
  }
}

function setMusicPlaying(on) {
  const want = !!on;
  if (want) {
    const ctx = ensureAudioCtx();
    if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
    music.playing = true;
    if (music.mode === "synth") { stopRadio(); startSynth(); }
    else { stopSynth(); startRadio(); }
  } else {
    music.playing = false;
    stopSynth();
    stopRadio();
  }
  syncMusicUI();
}

function setMusicMode(mode) {
  if (mode !== "synth" && mode !== "radio") return;
  if (music.mode === mode) return;
  music.mode = mode;
  if (music.playing) {
    if (mode === "synth") { stopRadio(true); startSynth(); }
    else { stopSynth(); startRadio(); }
  }
  syncMusicUI();
}

function setMusicVolume(v) {
  music.volume = Math.max(0, Math.min(1, v));
  if (music.master && music.ctx) music.master.gain.setTargetAtTime(music.volume, music.ctx.currentTime, 0.05);
  if (music.radio) music.radio.volume = music.volume;
  const val = document.getElementById("music-volume-val");
  if (val) val.textContent = Math.round(music.volume * 100) + "%";
}

function syncMusicUI() {
  const top = document.getElementById("btn-music-top");
  if (top) {
    top.classList.toggle("playing", music.playing);
    top.classList.toggle("active", music.playing);
    top.dataset.tooltip = music.playing ? "Room Music: Playing" : "Room Music: Off";
    refreshTopTooltip(top);
  }
  const play = document.getElementById("btn-music-play");
  if (play) {
    play.classList.toggle("active", music.playing);
    play.textContent = music.playing ? "Pause Music" : "Play Music";
  }
  const sy = document.getElementById("btn-music-synth");
  const ra = document.getElementById("btn-music-radio");
  if (sy) sy.classList.toggle("active", music.mode === "synth");
  if (ra) ra.classList.toggle("active", music.mode === "radio");
}

document.getElementById("btn-music-top").addEventListener("click", () => setMusicPlaying(!music.playing));
document.getElementById("btn-music-play").addEventListener("click", () => setMusicPlaying(!music.playing));
document.getElementById("btn-music-synth").addEventListener("click", () => setMusicMode("synth"));
document.getElementById("btn-music-radio").addEventListener("click", () => setMusicMode("radio"));
document.getElementById("music-volume").addEventListener("input", (e) => setMusicVolume(Number(e.target.value) / 100));
syncMusicUI();

// ---------- Talk to Nova: local voice commands (Web Speech API) ----------
const voicePill = document.getElementById("voice-pill");
let voicePillTimer = null;
function showVoicePill(text, heard = "", ms = 3200, listening = false) {
  if (!voicePill) return;
  voicePill.innerHTML = "";
  if (heard) {
    const h = document.createElement("span");
    h.className = "vp-heard";
    h.textContent = "You: “" + heard + "”";
    voicePill.appendChild(h);
  }
  const t = document.createElement("span");
  t.textContent = text;
  voicePill.appendChild(t);
  voicePill.classList.toggle("listening", listening);
  voicePill.classList.add("show");
  clearTimeout(voicePillTimer);
  if (ms > 0) voicePillTimer = setTimeout(() => voicePill.classList.remove("show"), ms);
}

function pickFemaleVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const prefs = [/heera/i, /neerja/i, /swara/i, /female/i, /samantha/i, /karen/i, /moira/i, /tessa/i, /zira/i, /google uk english female/i, /google हिन्दी/i];
  for (const re of prefs) {
    const v = voices.find((x) => re.test(x.name) && /^en|^hi/i.test(x.lang));
    if (v) return v;
  }
  return voices.find((x) => /^en/i.test(x.lang)) || null;
}

let talkReturnTimer = null;
function novaSay(text, callbacks = null) {
  if (!callbacks && monitor.present.phase !== "idle") {
    monStop();
  }
  if (!("speechSynthesis" in window)) return;
  try {
    face.speech = null;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const speech = { active: false, paused: false, created: performance.now(), started: 0 };
    face.speech = speech;
    u.onstart = () => {
      if (face.speech !== speech) return;
      speech.active = true;
      speech.started = performance.now();
      callbacks?.start?.();
    };
    u.onend = () => {
      if (face.speech === speech) face.speech = null;
      callbacks?.end?.();
    };
    u.onerror = () => {
      if (face.speech === speech) face.speech = null;
      callbacks?.error?.();
    };
    u.onpause = () => { if (face.speech === speech) speech.paused = true; };
    u.onresume = () => { if (face.speech === speech) speech.paused = false; };
    const v = pickFemaleVoice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : "en-IN";
    u.pitch = 1.15;
    u.rate = 1.0;
    u.volume = 1.0;
    window.speechSynthesis.speak(u);
  } catch {
    face.speech = null;
  }
}

function novaReply(text, heard, animWhileTalking = true) {
  showVoicePill("Nova: " + text, heard, 4200);
  if (animWhileTalking && novaActions.has("TalkOpen") && state.currentAnim === "Idle") {
    // keep current animation
  }
  novaSay(text);
}

function hasWord(t, words) {
  return words.some((w) => new RegExp("(^|\\s)" + w + "(\\s|$)", "i").test(t));
}

function handleVoiceCommand(raw) {
  const t = String(raw || "").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  if (/(^|\s)(stop|cancel|end)\s+(the\s+)?(explaining|explanation|presentation|presenting)(\s|$)/.test(t) ||
      (monitor.present.phase !== "idle" && /^(nova\s+)?(stop|ruko|ruk|bas)$/.test(t))) {
    monStop();
    return;
  }
  if (/\bexplain\s+(?:(?:the|this|that|me|to me)\s+)*(?:screen|monitor|presentation|slide|data)\b/.test(t) ||
      /\b(?:screen|monitor)\s+(?:ko\s+)?(?:explain|samjhao|samjha|samjhaao)\b/.test(t)) {
    monUnlockSpeech();
    monExplain();
    return;
  }
  const wantsOff = hasWord(t, ["off", "band", "stop", "rok", "roko", "close", "hide", "hatao", "pause"]);
  const wantsOn = hasWord(t, ["on", "chalu", "chalao", "start", "play", "dikhao", "kholo", "lagao", "bajao"]);

  if (hasWord(t, ["music", "song", "gaana", "gana", "sangeet", "radio"])) {
    if (hasWord(t, ["radio"])) setMusicMode("radio");
    else if (hasWord(t, ["synth", "ambient"])) setMusicMode("synth");
    const turnOn = wantsOff ? false : true;
    setMusicPlaying(turnOn);
    novaReply(turnOn ? "Playing room music for you." : "Music paused.", raw, false);
    return;
  }
  if (hasWord(t, ["hologram", "holo"])) {
    const on = wantsOff ? false : wantsOn ? true : !state.hologramMode;
    setHologramMode(on);
    novaReply(on ? "Hologram mode on." : "Hologram mode off. Back to realistic.", raw);
    playAnimation("TalkOpen");
    scheduleIdleReturn();
    return;
  }
  if (hasWord(t, ["room", "walls", "wall", "deewar", "kamra"])) {
    const on = wantsOff ? false : wantsOn ? true : !state.roomWalls;
    setRoomWalls(on);
    novaReply(on ? "Room walls are on." : "Room walls are off.", raw);
    playAnimation("TalkOpen");
    scheduleIdleReturn();
    return;
  }
  if (hasWord(t, ["bed", "bistar", "bistarpe"])) {
    const sit = hasWord(t, ["sit", "baith", "baitho", "baithna", "baithiye", "betho"]);
    const lie = hasWord(t, ["lie", "lay", "let", "leto", "sleep", "so", "sona", "letna"]);
    if (sit && !lie) { novaMoveTo("bedSit"); novaReply("Sitting on the bed.", raw, false); return; }
    if (lie) { novaMoveTo("bed"); novaReply("Lying down on the bed.", raw, false); return; }
  }
  if (hasWord(t, ["sofa", "couch"])) { novaMoveTo("sofa"); novaReply("Sitting on the sofa.", raw, false); return; }
  if (hasWord(t, ["chair", "kursi"])) { novaMoveTo("chair"); novaReply("Sitting on the chair.", raw, false); return; }
  if (hasWord(t, ["center", "stand", "khadi", "khade"]) && hasWord(t, ["go", "jao", "stand", "center", "up", "utho"])) { novaMoveTo("center"); novaReply("Going to the center.", raw, false); return; }
  if (hasWord(t, ["hip", "hop", "hiphop"])) { playAnimation("HipHopDance"); novaReply("Hip hop dance, coming up!", raw, false); return; }
  if (hasWord(t, ["boom"])) { playAnimation("BoomDance"); novaReply("Boom dance!", raw, false); return; }
  if (hasWord(t, ["dance", "nach", "nacho", "naacho"])) { cycleDance(); novaReply("Let us dance!", raw, false); return; }
  if (hasWord(t, ["wave", "hi", "hello", "namaste", "hey"])) { playAnimation("Wave"); novaReply("Hello! Namaste, I am Nova.", raw, false); scheduleIdleReturn(4500); return; }
  if (hasWord(t, ["clap", "tali", "taali"])) { playAnimation("StandClap"); novaReply("Well done!", raw, false); scheduleIdleReturn(5000); return; }
  if (hasWord(t, ["walk", "chal", "chalo"])) { playAnimation("Walk"); novaReply("Walking now.", raw, false); return; }
  if (hasWord(t, ["talk", "speak", "baat", "bolo"])) { playAnimation("TalkOpen"); novaReply("Sure, I am listening. You can say wave, dance, hologram, room, or music.", raw, false); scheduleIdleReturn(7000); return; }
  if (hasWord(t, ["idle", "stop", "ruko", "ruk"])) { playAnimation("Idle"); novaReply("Okay.", raw, false); return; }
  novaReply("Sorry, I did not catch that. Try wave, dance, talk, walk, clap, hologram, room, or music.", raw);
  playAnimation("TalkLeftHand");
  scheduleIdleReturn(6000);
}

function scheduleIdleReturn(ms = 6000) {
  clearTimeout(talkReturnTimer);
  talkReturnTimer = setTimeout(() => {
    if (nav.furniture || nav.phase !== "free") return;
    if (novaActions.has("Idle")) playAnimation("Idle");
  }, ms);
}

const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognizer = null;
let listening = false;

function setListeningUI(on) {
  listening = on;
  ["btn-mic-top", "btn-mic-panel"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle(id === "btn-mic-top" ? "listening" : "active", on);
  });
  const panel = document.getElementById("btn-mic-panel");
  if (panel) panel.textContent = on ? "Listening… (tap to stop)" : "Mic: Talk to Nova";
}

function startListening() {
  if (!SpeechRec) {
    showVoicePill("Voice commands are not supported in this browser. Please use Chrome, Edge, or the Quest 3 browser, or use the Controls panel.", "", 5000);
    return;
  }
  if (listening) {
    try { recognizer && recognizer.stop(); } catch {}
    return;
  }
  recognizer = new SpeechRec();
  recognizer.lang = "en-IN";
  recognizer.interimResults = false;
  recognizer.maxAlternatives = 1;
  recognizer.continuous = false;
  let gotResult = false;
  recognizer.onstart = () => {
    setListeningUI(true);
    showVoicePill("Listening… say “Nova wave”, “dance”, “hologram on”, “play music”", "", 0, true);
  };
  recognizer.onresult = (e) => {
    gotResult = true;
    const said = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : "";
    handleVoiceCommand(said);
  };
  recognizer.onerror = (e) => {
    gotResult = true;
    const code = e && e.error;
    if (code === "not-allowed" || code === "service-not-allowed") showVoicePill("Microphone permission denied. Allow mic access to talk to Nova.", "", 4500);
    else if (code === "no-speech") showVoicePill("I did not hear anything. Tap the mic and try again.", "", 3500);
    else showVoicePill("Voice input error" + (code ? " (" + code + ")" : "") + ". Please try again.", "", 3500);
  };
  recognizer.onend = () => {
    setListeningUI(false);
    if (!gotResult) showVoicePill("Stopped listening.", "", 1500);
  };
  try {
    recognizer.start();
  } catch {
    setListeningUI(false);
    showVoicePill("Could not start the microphone. Please try again.", "", 3000);
  }
}

document.getElementById("btn-mic-top").addEventListener("click", startListening);
document.getElementById("btn-mic-panel").addEventListener("click", startListening);
if (!SpeechRec) {
  const hint = document.getElementById("voice-hint");
  if (hint) hint.textContent = "Voice commands need Chrome, Edge, or the Quest 3 browser (Speech Recognition not available here).";
}


// ---------- Quest 3 XR Interaction Batch: Grab & Move, Locomotion, Hand Tracking ----------
const propInitialTransforms = {}; // key -> { position: Vector3, quaternion: Quaternion }
const grabbableMeshes = [];
const grabbableRoots = {}; // key -> Object3D
const movedProps = new Set();
const layoutBase = { position: new THREE.Vector3(0, 0, 0), rotY: 0 };
state.locomotion = true;

function registerGrabbable(key, node) {
  if (!node) return;
  grabbableRoots[key] = node;
  propInitialTransforms[key] = { position: node.position.clone(), quaternion: node.quaternion.clone() };
  node.userData.grabbablePropKey = key;
  node.traverse((child) => {
    if (child.isMesh) {
      child.userData.grabbablePropKey = key;
      grabbableMeshes.push(child);
    }
  });
}

function registerAllGrabbables() {
  PROP_DEFS.forEach((def) => registerGrabbable(def.key, propNodes[def.key]));
  registerGrabbable("drone", droneRoot);
  registerGrabbable("nova", novaRoot);
  layoutBase.position.copy(roomRoot.position);
  layoutBase.rotY = roomRoot.rotation.y;
}

function propLabel(key) {
  if (key === "drone") return "AI Companion Drone";
  if (key === "nova") return "Nova";
  const def = PROP_DEFS.find((d) => d.key === key);
  return def ? def.label : key;
}

function isChainVisible(obj) {
  let o = obj;
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}

function getPropPos(key) {
  const node = grabbableRoots[key];
  if (!node) return null;
  return { x: node.position.x, y: node.position.y, z: node.position.z };
}

// Status toast (also used as XR HUD hint)
const xrToast = document.getElementById("xr-toast");
let xrToastTimer = null;
function showXRToast(text, ms = 1800) {
  if (!xrToast) return;
  xrToast.textContent = text;
  xrToast.classList.add("show");
  clearTimeout(xrToastTimer);
  if (ms > 0) xrToastTimer = setTimeout(() => xrToast.classList.remove("show"), ms);
}

// Highlight box
const highlightBox = new THREE.BoxHelper(new THREE.Object3D(), 0x5af2ff);
highlightBox.material.transparent = true;
highlightBox.material.opacity = 0.85;
highlightBox.material.depthTest = false;
highlightBox.renderOrder = 10;
highlightBox.visible = false;
scene.add(highlightBox);
let highlightKey = null;
function setHighlight(key) {
  highlightKey = key;
  const node = key ? grabbableRoots[key] : null;
  if (!node || !isChainVisible(node)) {
    highlightBox.visible = false;
    return;
  }
  highlightBox.setFromObject(node);
  highlightBox.visible = true;
}

// Grab state: one grab per input source
const grabs = new Map(); // sourceId -> grab record
const heldKeys = new Set();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _e1 = new THREE.Euler();

function worldYawOf(obj) {
  obj.getWorldQuaternion(_q1);
  _v1.set(0, 0, -1).applyQuaternion(_q1);
  return Math.atan2(_v1.x, _v1.z);
}

function beginGrab(sourceId, key, sourceObj, hitWorldPoint) {
  const node = grabbableRoots[key];
  if (!node || heldKeys.has(key) || grabs.has(sourceId)) return false;
  node.updateWorldMatrix(true, false);
  sourceObj.updateWorldMatrix(true, false);
  const propWorld = node.getWorldPosition(new THREE.Vector3());
  const srcInv = new THREE.Matrix4().copy(sourceObj.matrixWorld).invert();
  const anchor = hitWorldPoint ? hitWorldPoint.clone() : propWorld.clone();
  const rec = {
    key,
    sourceObj,
    anchorLocal: anchor.clone().applyMatrix4(srcInv), // anchor point in source local space
    propOffsetWorld: propWorld.clone().sub(anchor), // prop origin relative to anchor (world, rotated with source)
    srcQuat0: sourceObj.getWorldQuaternion(new THREE.Quaternion()),
    propWorldQuat0: node.getWorldQuaternion(new THREE.Quaternion()),
    anchorWorld0: anchor.clone(),
  };
  // If grabbed from a distance (ray), keep the prop where it is: offset already stored.
  grabs.set(sourceId, rec);
  heldKeys.add(key);
  setHighlight(key);
  showXRToast("Moving: " + propLabel(key), 1600);
  return true;
}

function updateGrabs(dt) {
  grabs.forEach((rec) => {
    const node = grabbableRoots[rec.key];
    if (!node) return;
    const src = rec.sourceObj;
    src.updateWorldMatrix(true, false);
    const anchorNow = rec.anchorLocal.clone().applyMatrix4(src.matrixWorld);
    const srcQuatNow = src.getWorldQuaternion(new THREE.Quaternion());
    const delta = srcQuatNow.clone().multiply(rec.srcQuat0.clone().invert());
    // yaw-only delta keeps props upright
    _v1.set(0, 0, -1).applyQuaternion(delta);
    const yawDelta = Math.atan2(_v1.x, _v1.z);
    const yawQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawDelta);
    const offset = rec.propOffsetWorld.clone().applyQuaternion(yawQ);
    const desiredWorld = anchorNow.add(offset);
    const desiredWorldQuat = yawQ.clone().multiply(rec.propWorldQuat0);

    roomRoot.updateWorldMatrix(true, false);
    const localPos = roomRoot.worldToLocal(desiredWorld.clone());
    const roomQuat = roomRoot.getWorldQuaternion(new THREE.Quaternion());
    const localQuat = roomQuat.clone().invert().multiply(desiredWorldQuat);

    const k = 1 - Math.exp(-dt * 18);
    node.position.lerp(localPos, k);
    node.quaternion.slerp(localQuat, k);
    movedProps.add(rec.key);
  });
  if (highlightKey) setHighlight(highlightKey);
}

function endGrab(sourceId) {
  const rec = grabs.get(sourceId);
  if (!rec) return;
  grabs.delete(sourceId);
  heldKeys.delete(rec.key);
  // snap to final smoothed pose exactly where it is
  showXRToast("Placed: " + propLabel(rec.key), 1200);
  if (highlightKey === rec.key) setHighlight(null);
}

function isHeld(key) {
  return heldKeys.has(key);
}

// Ray from a controller / hand source
function setRayFromObject(obj) {
  obj.updateWorldMatrix(true, false);
  _m1.identity().extractRotation(obj.matrixWorld);
  raycaster.ray.origin.setFromMatrixPosition(obj.matrixWorld);
  raycaster.ray.direction.set(0, 0, -1).applyMatrix4(_m1);
}

function findGrabbableAlongRay(obj, maxDist = 8) {
  setRayFromObject(obj);
  raycaster.far = maxDist;
  const hits = raycaster.intersectObjects([...grabbableMeshes, ...interactiveScreens], false);
  raycaster.far = Infinity;
  for (const h of hits) {
    if (!isChainVisible(h.object)) continue;
    if (h.object.userData.holoScreen) return { screen: true };
    const key = h.object.userData.grabbablePropKey;
    if (key && !heldKeys.has(key)) return { key, point: h.point.clone(), dist: h.distance };
  }
  return null;
}

function findGrabbableNear(worldPoint, radius) {
  let best = null;
  let bestD = radius;
  for (const key of Object.keys(grabbableRoots)) {
    const node = grabbableRoots[key];
    if (heldKeys.has(key) || !isChainVisible(node)) continue;
    const box = new THREE.Box3().setFromObject(node);
    if (box.isEmpty()) continue;
    const d = box.distanceToPoint(worldPoint);
    if (d < bestD) {
      bestD = d;
      best = key;
    }
  }
  return best;
}

function findScreenNear(worldPoint, radius) {
  let best = null;
  let bestD = radius;
  for (const mesh of interactiveScreens) {
    if (!isChainVisible(mesh)) continue;
    mesh.updateWorldMatrix(true, false);
    const local = mesh.worldToLocal(worldPoint.clone());
    const geo = mesh.geometry.parameters;
    if (Math.abs(local.x) <= geo.width / 2 && Math.abs(local.y) <= geo.height / 2 && Math.abs(local.z) < radius) {
      const d = Math.abs(local.z);
      if (d < bestD) {
        bestD = d;
        best = { mesh, uv: new THREE.Vector2(local.x / geo.width + 0.5, local.y / geo.height + 0.5) };
      }
    }
  }
  return best;
}

// Programmatic helpers (also used by verification)
function grabProp(key, sourceId = "test") {
  const node = grabbableRoots[key];
  if (!node) return false;
  // virtual source: a fixed anchor object placed at the prop origin
  let src = testSources.get(sourceId);
  if (!src) {
    src = new THREE.Object3D();
    scene.add(src);
    testSources.set(sourceId, src);
  }
  node.updateWorldMatrix(true, false);
  src.position.copy(node.getWorldPosition(new THREE.Vector3()));
  src.quaternion.identity();
  src.updateMatrixWorld(true);
  // release any previous grab on this source
  if (grabs.has(sourceId)) endGrab(sourceId);
  return beginGrab(sourceId, key, src, null);
}
const testSources = new Map();

function moveProp(key, dx = 0, dy = 0, dz = 0, dYaw = 0) {
  // If the prop is grabbed by a test source, move the source (world metres) so the follow logic runs.
  for (const [sid, rec] of grabs) {
    if (rec.key === key && testSources.get(sid) === rec.sourceObj) {
      rec.sourceObj.position.x += dx;
      rec.sourceObj.position.y += dy;
      rec.sourceObj.position.z += dz;
      rec.sourceObj.rotation.y += dYaw;
      rec.sourceObj.updateMatrixWorld(true);
      for (let i = 0; i < 40; i++) updateGrabs(0.05);
      return getPropPos(key);
    }
  }
  const node = grabbableRoots[key];
  if (!node) return null;
  // direct local move (roomRoot local units)
  const s = roomRoot.scale.x || 1;
  const inv = new THREE.Vector3(dx / s, dy / s, dz / s).applyAxisAngle(new THREE.Vector3(0, 1, 0), -roomRoot.rotation.y);
  node.position.add(inv);
  node.rotation.y += dYaw;
  movedProps.add(key);
  return getPropPos(key);
}

function releaseProp(key) {
  for (const [sid, rec] of grabs) {
    if (rec.key === key) endGrab(sid);
  }
}

function resetLayout() {
  navReset();
  grabs.clear();
  heldKeys.clear();
  for (const key of Object.keys(propInitialTransforms)) {
    const node = grabbableRoots[key];
    if (!node) continue;
    node.position.copy(propInitialTransforms[key].position);
    node.quaternion.copy(propInitialTransforms[key].quaternion);
  }
  movedProps.clear();
  setHighlight(null);
  roomRoot.position.copy(layoutBase.position);
  roomRoot.rotation.set(0, layoutBase.rotY, 0);
  hideTeleportArc();
  sync2DHUD();
  showXRToast("Layout reset", 1400);
}

function setLocomotion(on) {
  state.locomotion = !!on;
  sync2DHUD();
  redrawRightScreen();
  showXRToast(state.locomotion ? "Locomotion: ON" : "Locomotion: OFF (physical walking only)", 1600);
}

// ----- Locomotion -----
const LOCO_SPEED = 1.8;
const STICK_DEADZONE = 0.18;
const snapLatch = { left: false, right: false };
const teleportState = { aiming: false, valid: false, target: new THREE.Vector3(), source: null };

const teleArcGeo = new THREE.BufferGeometry();
const teleArc = new THREE.Line(teleArcGeo, new THREE.LineBasicMaterial({ color: 0x5af2ff, transparent: true, opacity: 0.9 }));
teleArc.frustumCulled = false;
teleArc.visible = false;
scene.add(teleArc);
const teleRing = new THREE.Mesh(
  new THREE.RingGeometry(0.16, 0.22, 40),
  new THREE.MeshBasicMaterial({ color: 0x5af2ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
);
teleRing.rotation.x = -Math.PI / 2;
teleRing.visible = false;
scene.add(teleRing);
const teleDot = new THREE.Mesh(
  new THREE.CircleGeometry(0.05, 24),
  new THREE.MeshBasicMaterial({ color: 0xd8fcff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
);
teleDot.rotation.x = -Math.PI / 2;
teleDot.visible = false;
scene.add(teleDot);

function hideTeleportArc() {
  teleportState.aiming = false;
  teleportState.valid = false;
  teleArc.visible = false;
  teleRing.visible = false;
  teleDot.visible = false;
}

function getHeadPose() {
  if (state.inXR) {
    const xrCam = renderer.xr.getCamera();
    xrCam.updateWorldMatrix(true, false);
    return { pos: xrCam.getWorldPosition(new THREE.Vector3()), quat: xrCam.getWorldQuaternion(new THREE.Quaternion()) };
  }
  return { pos: camera.getWorldPosition(new THREE.Vector3()), quat: camera.getWorldQuaternion(new THREE.Quaternion()) };
}

// forward > 0 walks forward, strafe > 0 walks right (stick units -1..1)
function applyLocomotion(forward, strafe, dt) {
  const head = getHeadPose();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(head.quat);
  fwd.y = 0;
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
  fwd.normalize();
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(head.quat);
  right.y = 0;
  if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
  right.normalize();
  const mag = Math.min(1, Math.hypot(forward, strafe));
  if (mag < 1e-4) return;
  const move = new THREE.Vector3().addScaledVector(fwd, forward).addScaledVector(right, strafe);
  if (move.lengthSq() > 1) move.normalize();
  // room moves opposite to the user's intended motion
  roomRoot.position.addScaledVector(move, -LOCO_SPEED * dt);
}

// dir > 0 = turn right, dir < 0 = turn left
function applySnapTurn(dir) {
  const angle = dir > 0 ? Math.PI / 6 : -Math.PI / 6;
  const head = getHeadPose();
  const dx = roomRoot.position.x - head.pos.x;
  const dz = roomRoot.position.z - head.pos.z;
  // turning right (clockwise from above) = rotating the world counter-clockwise? 
  // A right turn means the world rotates left around the user: positive rotation about +Y
  // moves points from front toward the left... check: rotation about +Y by +theta maps (x,z) -> (x cos + z sin, -x sin + z cos).
  // Point in front (0,-1): -> (-sin, -cos). For theta>0 this goes to negative x (left). So the front content moves left, i.e. user faces right. Good.
  const th = angle > 0 ? Math.abs(angle) : -Math.abs(angle);
  const c = Math.cos(th);
  const s = Math.sin(th);
  roomRoot.position.x = head.pos.x + dx * c + dz * s;
  roomRoot.position.z = head.pos.z - dx * s + dz * c;
  roomRoot.rotation.y += th;
}

function clampTargetToRoom(worldPoint) {
  if (!state.roomWalls) return worldPoint;
  roomRoot.updateWorldMatrix(true, false);
  const local = roomRoot.worldToLocal(worldPoint.clone());
  const m = 0.35;
  local.x = THREE.MathUtils.clamp(local.x, -ROOM.halfW + m, ROOM.halfW - m);
  local.z = THREE.MathUtils.clamp(local.z, ROOM.zBack + m, ROOM.zFront - m);
  return roomRoot.localToWorld(local);
}

function teleportTo(x, y, z) {
  const target = clampTargetToRoom(new THREE.Vector3(x, y, z));
  const head = getHeadPose();
  roomRoot.position.x += head.pos.x - target.x;
  roomRoot.position.z += head.pos.z - target.z;
  hideTeleportArc();
  return { x: roomRoot.position.x, z: roomRoot.position.z };
}

function computeTeleportArc(sourceObj) {
  sourceObj.updateWorldMatrix(true, false);
  const origin = sourceObj.getWorldPosition(new THREE.Vector3());
  const q = sourceObj.getWorldQuaternion(new THREE.Quaternion());
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();
  const floorY = roomRoot.position.y;
  const vel = dir.multiplyScalar(4.2);
  const g = -9.8;
  const pts = [];
  const step = 1 / 40;
  let prev = origin.clone();
  let hit = null;
  pts.push(origin.clone());
  for (let i = 1; i <= 80; i++) {
    const t = i * step;
    const p = new THREE.Vector3(
      origin.x + vel.x * t,
      origin.y + vel.y * t + 0.5 * g * t * t,
      origin.z + vel.z * t
    );
    if (p.y <= floorY && prev.y > floorY) {
      const a = (prev.y - floorY) / Math.max(1e-6, prev.y - p.y);
      hit = prev.clone().lerp(p, a);
      hit.y = floorY;
      pts.push(hit.clone());
      break;
    }
    pts.push(p);
    prev = p;
  }
  if (!hit) return null;
  hit = clampTargetToRoom(hit);
  hit.y = floorY;
  teleArcGeo.setFromPoints(pts);
  return hit;
}

function updateTeleportAim(sourceObj, stickY) {
  if (stickY < -0.65) {
    const hit = computeTeleportArc(sourceObj);
    teleportState.aiming = true;
    teleportState.source = sourceObj;
    if (hit) {
      teleportState.valid = true;
      teleportState.target.copy(hit);
      teleArc.visible = true;
      teleRing.visible = true;
      teleDot.visible = true;
      teleRing.position.set(hit.x, hit.y + 0.012, hit.z);
      teleDot.position.set(hit.x, hit.y + 0.014, hit.z);
    } else {
      teleportState.valid = false;
      teleArc.visible = false;
      teleRing.visible = false;
      teleDot.visible = false;
    }
  } else if (teleportState.aiming && stickY > -0.35) {
    if (teleportState.valid) {
      teleportTo(teleportState.target.x, teleportState.target.y, teleportState.target.z);
      showXRToast("Teleported", 900);
    }
    hideTeleportArc();
  }
}

function controllerInput(ctrl) {
  return ctrl.userData.inputSource || null;
}

function updateLocomotion(dt) {
  if (!state.inXR || !state.locomotion) {
    if (teleportState.aiming) hideTeleportArc();
    return;
  }
  const session = renderer.xr.getSession();
  if (!session) return;
  for (const src of session.inputSources) {
    if (!src.gamepad || src.hand) continue;
    const axes = src.gamepad.axes;
    if (!axes || axes.length < 4) continue;
    const ax = axes[2] || 0;
    const ay = axes[3] || 0;
    if (src.handedness === "left") {
      let f = 0;
      let s = 0;
      if (Math.abs(ay) > STICK_DEADZONE) f = -ay;
      if (Math.abs(ax) > STICK_DEADZONE) s = ax;
      if (f !== 0 || s !== 0) applyLocomotion(f, s, dt);
    } else if (src.handedness === "right") {
      if (!snapLatch.right && Math.abs(ax) > 0.55 && Math.abs(ax) > Math.abs(ay)) {
        applySnapTurn(ax > 0 ? 1 : -1);
        snapLatch.right = true;
      } else if (snapLatch.right && Math.abs(ax) < 0.25) {
        snapLatch.right = false;
      }
      const ctrl = xrControllers.find((c) => c.userData.inputSource === src) || xrControllers.find((c) => c.userData.handedness === "right");
      if (ctrl && Math.abs(ax) < 0.55) updateTeleportAim(ctrl, ay);
      else if (teleportState.aiming && Math.abs(ax) >= 0.55) hideTeleportArc();
    }
  }
}

// ----- Controller hover + grip -----
function updateControllerHover() {
  if (!state.inXR) return;
  let hoverKey = null;
  for (const ctrl of xrControllers) {
    const src = ctrl.userData.inputSource;
    if (src && src.hand) continue;
    const line = ctrl.userData.laser;
    const held = [...grabs.values()].some((r) => r.sourceObj === ctrl);
    let hot = held;
    if (!held) {
      const found = findGrabbableAlongRay(ctrl);
      if (found && found.key) {
        hoverKey = hoverKey || found.key;
        hot = true;
      } else {
        const origin = ctrl.getWorldPosition(new THREE.Vector3());
        const near = findGrabbableNear(origin, 0.22);
        if (near) {
          hoverKey = hoverKey || near;
          hot = true;
        }
      }
    }
    if (line) line.material.color.setHex(hot ? 0xb8fbff : 0x22e6ff);
  }
  if (heldKeys.size === 0) setHighlight(hoverKey);
}

function onSqueezeStart(ctrl) {
  const src = ctrl.userData.inputSource;
  if (src && src.hand) return;
  const id = "ctrl-" + xrControllers.indexOf(ctrl);
  if (grabs.has(id)) return;
  const found = findGrabbableAlongRay(ctrl);
  if (found && found.key) {
    beginGrab(id, found.key, ctrl, found.point);
    return;
  }
  const origin = ctrl.getWorldPosition(new THREE.Vector3());
  const near = findGrabbableNear(origin, 0.28);
  if (near) beginGrab(id, near, ctrl, null);
}

function onSqueezeEnd(ctrl) {
  const id = "ctrl-" + xrControllers.indexOf(ctrl);
  endGrab(id);
}

// ----- Hand tracking -----
const handPinch = [false, false];

function setupXRHands() {
  let factory = null;
  try {
    factory = new XRHandModelFactory();
  } catch (err) {
    console.warn("Hand model factory unavailable:", err);
  }
  for (let i = 0; i < 2; i++) {
    const hand = renderer.xr.getHand(i);
    hand.userData.handIndex = i;
    if (factory) {
      try {
        hand.add(factory.createHandModel(hand, "mesh"));
      } catch (err) {
        console.warn("Hand mesh model unavailable, continuing without it:", err);
      }
    }
    hand.addEventListener("connected", (e) => {
      hand.userData.inputSource = e.data;
    });
    hand.addEventListener("disconnected", () => {
      hand.userData.inputSource = null;
      endHandPinch(i);
    });
    hand.addEventListener("pinchstart", () => startHandPinch(i));
    hand.addEventListener("pinchend", () => endHandPinch(i));
    // Hand "select" is the pinch gesture in WebXR
    hand.addEventListener("selectstart", () => startHandPinch(i));
    hand.addEventListener("selectend", () => endHandPinch(i));
    scene.add(hand);
    xrHands.push(hand);
  }
}

function handJoint(hand, name) {
  const j = hand.joints && hand.joints[name];
  if (!j || !j.visible) return null;
  return j;
}

function pinchPoint(hand) {
  const a = handJoint(hand, "index-finger-tip");
  const b = handJoint(hand, "thumb-tip");
  if (!a || !b) return null;
  const pa = a.getWorldPosition(new THREE.Vector3());
  const pb = b.getWorldPosition(new THREE.Vector3());
  return { point: pa.clone().add(pb).multiplyScalar(0.5), dist: pa.distanceTo(pb), tip: a };
}

function startHandPinch(i) {
  if (handPinch[i]) return;
  const hand = xrHands[i];
  if (!hand) return;
  handPinch[i] = true;
  const id = "hand-" + i;
  const pp = pinchPoint(hand);
  const tip = handJoint(hand, "index-finger-tip");

  // 1) direct touch on a floating screen
  if (pp) {
    const touch = findScreenNear(pp.point, 0.06);
    if (touch) {
      touch.mesh.userData.holoScreen.handleUV(touch.uv);
      return;
    }
  }
  // 2) pointing ray from the index finger
  if (tip) {
    setRayFromObject(tip);
    // finger tip -Z may not be the pointing axis; use direction from proximal joint to tip if available
    const base = handJoint(hand, "index-finger-phalanx-proximal") || handJoint(hand, "wrist");
    if (base) {
      const from = base.getWorldPosition(new THREE.Vector3());
      const to = tip.getWorldPosition(new THREE.Vector3());
      const d = to.clone().sub(from);
      if (d.lengthSq() > 1e-8) {
        raycaster.ray.origin.copy(to);
        raycaster.ray.direction.copy(d.normalize());
      }
    }
    const hits = raycaster.intersectObjects([...interactiveScreens, ...grabbableMeshes], false).filter((h) => isChainVisible(h.object));
    if (hits.length) {
      const h = hits[0];
      if (h.object.userData.holoScreen && h.uv) {
        h.object.userData.holoScreen.handleUV(h.uv);
        return;
      }
      const key = h.object.userData.grabbablePropKey;
      if (key && !heldKeys.has(key)) {
        beginGrab(id, key, tip, h.point);
        return;
      }
    }
  }
  // 3) pinch near a prop
  if (pp) {
    const near = findGrabbableNear(pp.point, 0.16);
    if (near) beginGrab(id, near, tip || hand, pp.point);
  }
}

function endHandPinch(i) {
  if (!handPinch[i]) return;
  handPinch[i] = false;
  endGrab("hand-" + i);
}

function updateHandPinches() {
  if (!state.inXR) return;
  xrHands.forEach((hand, i) => {
    const src = hand.userData.inputSource;
    if (!src || !src.hand) return;
    const pp = pinchPoint(hand);
    if (!pp) return;
    if (!handPinch[i] && pp.dist < 0.022) startHandPinch(i);
    else if (handPinch[i] && pp.dist > 0.032) endHandPinch(i);
  });
}

function updateXRInteractions(dt) {
  updateLocomotion(dt);
  updateHandPinches();
  updateGrabs(dt);
  updateControllerHover();
}

// Debug / verification handle
window.__NOVA_MR__ = {
  get lighting() {
    const lights = [];
    scene.traverse((o) => {
      if (o.isLight) lights.push({
        type: o.type, name: o.name, intensity: o.intensity,
        color: o.color.getHexString(),
        groundColor: o.groundColor ? o.groundColor.getHexString() : null,
        position: o.position.toArray(),
        target: o.target ? o.target.position.toArray() : null,
      });
    });
    return { settings: { ...lightingState }, exposure: renderer.toneMappingExposure, environmentIntensity: scene.environmentIntensity, lights };
  },
  state,
  faceExpressions: {
    setMode: faceSetMode, setIntensity: faceSetIntensity, setGaze: faceSetGaze, blink: faceBlink,
    get settings() { return { ...facePrefs }; },
    get debug() { return { context: face.context, talking: face.talk, output: { ...face.output } }; },
  },
  playAnimation,
  novaMoveTo,
  bedDebug,
  navSetTap,
  setHologramMode,
  setSceneMode,
  setScalePreset,
  setDroneOrbit,
  recenterRoom,
  setRoomWalls,
  music,
  setMusicPlaying,
  setMusicMode,
  handleVoiceCommand,
  wallBeamFx,
  virtualRoomGroup,
  propInitialTransforms,
  resetLayout,
  grabProp,
  moveProp,
  releaseProp,
  applyLocomotion,
  applySnapTurn,
  teleportTo,
  getPropPos,
  setLocomotion,
  startHandPinch,
  endHandPinch,
  outsideCity,
  roomRoot,
  propNodes,
  setAvatar,
  get nova() { return novaRoot; },
  get egkinVrm() { return egkinVrm; },
  get avatarDebug() {
    return {
      isIOS, isMobileDevice, isQuestBrowser,
      pixelRatio: renderer.getPixelRatio(),
      shadows: renderer.shadowMap.enabled,
      switching: avatarSwitching,
      memory: { ...renderer.info.memory },
      resident: [
        ...(egkinRoot ? ["base"] : []),
        ...(egkinBikiniRoot ? ["bikini"] : []),
        ...(b1Root ? ["meshy"] : []),
      ],
      activeAvatar: (() => {
        const root = egkinRoot || egkinBikiniRoot || b1Root;
        const vrm = egkinVrm || egkinBikiniVrm;
        const materials = {};
        let meshes = 0, grabbable = 0;
        root?.traverse((c) => {
          if (!c.isMesh) return;
          meshes++;
          if (grabbableMeshes.includes(c)) grabbable++;
          const ms = Array.isArray(c.userData.origMaterial) ? c.userData.origMaterial : [c.userData.origMaterial];
          for (const m of ms) if (m) materials[m.name] = {
            image: m.map?.image ? [m.map.image.width, m.map.image.height] : null,
            src: m.map?.image?.currentSrc || m.map?.image?.src || m.map?.name || "",
          };
        });
        return {
          meshes, grabbable, materials,
          humanBones: vrm ? Object.keys(vrm.humanoid.humanBones).length : 0,
          expressions: vrm?.expressionManager ? Object.keys(vrm.expressionManager.expressionMap || {}).length : 0,
        };
      })(),
    };
  },
  setCameraView(pos, target) {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
  },
  stepMixer(sec) {
    if (novaMixer) novaMixer.update(sec);
  },
  toggleHud(show) {
    document.getElementById("hud-panel").classList.toggle("collapsed", !show);
  },
};


// ---------- Attached Futuristic Lounge Wing + Personal Room props + AI Companion Mini-Bot ----------
const LOUNGE = {
  doorX: -0.84, doorScale: 1.48,
  x0: -3.55, x1: 1.87, z0: 2.52, z1: 7.72,
  openX0: -1.58, openX1: -0.10, openTop: 2.12,
};
const loungeGroup = new THREE.Group();
loungeGroup.name = "attachedLounge";
virtualRoomGroup.add(loungeGroup);
const loungePropNodes = {};
const loungeLights = [];

function loungeBox(w, h, d, mat, x, y, z, parent = loungeGroup) {
  return addBox(parent, w, h, d, mat, x, y, z);
}

function buildAttachedLounge() {
  const { halfW, zFront, h, t } = ROOM;
  const L = LOUNGE;
  // Carve the doorway out of the front wall (behind the default camera) between the bed and the cryo capsule.
  const frontWall = virtualRoomGroup.children.find((c) => c.isMesh && c.geometry?.parameters?.width > 9 && Math.abs(c.position.z - (zFront + t / 2)) < 0.01);
  if (frontWall) frontWall.visible = false;
  const wallZ = zFront + t / 2;
  const leftEdge = -halfW - t, rightEdge = halfW + t;
  loungeBox(L.openX0 - leftEdge, h, t, wallMat, (leftEdge + L.openX0) / 2, h / 2, wallZ);
  loungeBox(rightEdge - L.openX1, h, t, wallMat, (L.openX1 + rightEdge) / 2, h / 2, wallZ);
  loungeBox(L.openX1 - L.openX0, h - L.openTop, t, wallMat, (L.openX0 + L.openX1) / 2, (h + L.openTop) / 2, wallZ);
  // Front-wall trims / slats / baseboards crossing the doorway are hidden and rebuilt as side segments.
  const cut0 = L.openX0 - 0.06, cut1 = L.openX1 + 0.06;
  for (const c of virtualRoomGroup.children) {
    if (!c.isMesh || c === frontWall) continue;
    const p = c.geometry?.parameters;
    if (!p || !p.width) continue;
    const nearFront = c.position.z > 2.15 && c.position.z < 2.42;
    if (!nearFront) continue;
    const isStrip = p.width > 6 && p.height < 0.2;
    if (isStrip) {
      c.visible = false;
      const y = c.position.y, z = c.position.z;
      const x0 = c.position.x - p.width / 2, x1 = c.position.x + p.width / 2;
      // baseboards stop at the floor opening; the mid cove stops at the opening too
      loungeBox(cut0 - x0, p.height, p.depth, c.material, (x0 + cut0) / 2, y, z);
      loungeBox(x1 - cut1, p.height, p.depth, c.material, (cut1 + x1) / 2, y, z);
    }
  }
  for (const c of virtualRoomGroup.children) {
    if (!c.isMesh) continue;
    const p = c.geometry?.parameters;
    if (!p) continue;
    if (Math.abs(c.position.z - 2.38) < 0.012 && p.height > 2.5 && p.width < 0.06 && c.position.x > cut0 && c.position.x < cut1) c.visible = false;
  }

  // Lounge shell
  const lw = L.x1 - L.x0, ld = L.z1 - L.z0;
  const cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(lw + t * 2, ld + t), roomFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, 0, cz + t / 2);
  floor.receiveShadow = true;
  loungeGroup.add(floor);
  loungeBox(lw + t * 2, t, ld + t * 2, ceilingMat, cx, h + t / 2, cz);
  // side walls: left wall has a window opening (z 4.05..6.35, y 0.75..2.55)
  const win = { z0: 4.05, z1: 6.35, y0: 0.75, y1: 2.55 };
  const lx = L.x0 - t / 2, rx = L.x1 + t / 2;
  loungeBox(t, h, win.z0 - L.z0 + t, wallMat, lx, h / 2, (L.z0 - t + win.z0) / 2);
  loungeBox(t, h, L.z1 + t - win.z1, wallMat, lx, h / 2, (win.z1 + L.z1 + t) / 2);
  loungeBox(t, win.y0, win.z1 - win.z0, wallMat, lx, win.y0 / 2, (win.z0 + win.z1) / 2);
  loungeBox(t, h - win.y1, win.z1 - win.z0, wallMat, lx, (h + win.y1) / 2, (win.z0 + win.z1) / 2);
  loungeBox(t, h, ld + t, wallMat, rx, h / 2, cz + t / 2);
  loungeBox(lw + t * 2, h, t, wallMat, cx, h / 2, L.z1 + t / 2);
  // window frame + glass
  const fw = 0.06, wz = (win.z0 + win.z1) / 2, wy = (win.y0 + win.y1) / 2;
  loungeBox(0.08, fw, win.z1 - win.z0 + fw * 2, trimMat, L.x0 + 0.02, win.y1 + fw / 2, wz);
  loungeBox(0.08, fw, win.z1 - win.z0 + fw * 2, trimMat, L.x0 + 0.02, win.y0 - fw / 2, wz);
  loungeBox(0.08, win.y1 - win.y0 + fw * 2, fw, trimMat, L.x0 + 0.02, wy, win.z0 - fw / 2);
  loungeBox(0.08, win.y1 - win.y0 + fw * 2, fw, trimMat, L.x0 + 0.02, wy, win.z1 + fw / 2);
  loungeBox(0.06, win.y1 - win.y0, 0.04, trimMat, L.x0 + 0.015, wy, wz);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(win.z1 - win.z0, win.y1 - win.y0),
    new THREE.MeshPhysicalMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.07, roughness: 0.04, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  glass.rotation.y = Math.PI / 2;
  glass.position.set(L.x0 - 0.01, wy, wz);
  loungeGroup.add(glass);
  // cyan baseboard LEDs + mid amber cove on lounge walls
  loungeBox(0.02, 0.035, ld - 0.1, cyanLedMat, L.x0 + 0.012, 0.045, cz);
  loungeBox(0.02, 0.035, ld - 0.1, cyanLedMat, L.x1 - 0.012, 0.045, cz);
  loungeBox(lw - 0.1, 0.035, 0.02, cyanLedMat, cx, 0.045, L.z1 - 0.012);
  loungeBox(0.018, 0.025, ld - 0.3, amberLedMat, L.x0 + 0.02, 1.515, cz);
  loungeBox(0.018, 0.025, ld - 0.3, amberLedMat, L.x1 - 0.02, 1.515, cz);
  loungeBox(lw - 0.3, 0.025, 0.018, amberLedMat, cx, 1.515, L.z1 - 0.02);
  loungeBox(0.018, 0.022, ld - 0.3, cyanLedMat, L.x0 + 0.02, 2.75, cz);
  loungeBox(0.018, 0.022, ld - 0.3, cyanLedMat, L.x1 - 0.02, 2.75, cz);
  // recessed ceiling light panels
  for (const [px, pz] of [[cx - 1.2, cz - 1.1], [cx + 1.2, cz - 1.1], [cx - 1.2, cz + 1.1], [cx + 1.2, cz + 1.1]]) {
    loungeBox(1.1, 0.02, 0.8, trimMat, px, h - 0.012, pz);
    loungeBox(0.98, 0.012, 0.68, ceilPanelMat, px, h - 0.026, pz);
  }
  const l1 = new THREE.PointLight(0xffe6cc, 4.2, 8, 1.5); l1.position.set(cx - 0.8, h - 0.35, cz - 0.6);
  const l2 = new THREE.PointLight(0xfff0dc, 3.8, 8, 1.5); l2.position.set(cx + 0.8, h - 0.35, cz + 1.0);
  const l3 = new THREE.PointLight(0x9fc4ff, 1.8, 6, 1.6); l3.position.set(L.x0 + 0.5, 1.8, wz);
  loungeGroup.add(l1, l2, l3);
  loungeLights.push([l1, "ambient", "ceiling"], [l2, "ambient", "ceilingAlt"], [l3, "fill", "fill"]);

  // Futuristic city continuation outside the lounge side window (same sky dome already surrounds the room)
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x0c1220, roughness: 0.6, metalness: 0.4, emissive: 0x1b3a5c, emissiveIntensity: 0.55 });
  const neonA = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38d8ff).multiplyScalar(1.5) });
  const neonB = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb070).multiplyScalar(1.4) });
  const towers = [[-11, 3.2, 3.0, 15], [-15, 6.6, 3.6, 18], [-10, 8.8, 2.6, 14], [-21, 1.2, 4.5, 17], [-19, 10.5, 4.0, 19], [-27, 5.0, 5.5, 21], [-13, -1.2, 3.2, 15], [-25, 13, 4.6, 20], [-9, 5.4, 2.2, 13]];
  towers.forEach(([x, z, w, th], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, th, w), cityMat);
    b.position.set(x, -13.5 + th / 2, z);
    loungeGroup.add(b);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, th * 0.8, 0.08), i % 2 ? neonA : neonB);
    strip.position.set(x + w / 2 + 0.02, -13.5 + th / 2, z + w / 2 + 0.02);
    loungeGroup.add(strip);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x070c18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-30, -13.5, 4);
  loungeGroup.add(ground);
}
buildAttachedLounge();

// ---------- ROM-34: L3 sci-fi city skyline GLBs + final 4 Meshy props ----------
const l3Skyline = { group: new THREE.Group(), loaded: [], boxes: {} };
l3Skyline.group.name = "l3Skyline";
outsideCity.add(l3Skyline.group);

function l3BoostMaterials(root, emissiveIntensity) {
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m.map && !m.emissiveMap) {
        m.emissiveMap = m.map;
        m.emissive = new THREE.Color(0xffffff);
      }
      m.emissiveIntensity = emissiveIntensity;
      if ("envMapIntensity" in m) m.envMapIntensity = 0.6;
      m.needsUpdate = true;
    }
  });
}

// Wrap a Y-up model so the wrap origin is the footprint centre at the model base.
function l3WrapModel(scene, scale, name) {
  const wrap = new THREE.Group();
  wrap.name = name;
  scene.scale.setScalar(scale);
  wrap.add(scene);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const c = box.getCenter(new THREE.Vector3());
  scene.position.x -= c.x;
  scene.position.z -= c.z;
  scene.position.y -= box.min.y;
  wrap.updateMatrixWorld(true);
  return wrap;
}

const L3_CITY_FLOOR = -13.5;
const L3_SKYLINE_DEFS = [
  // Outside the Main Room panoramic window (back wall z = -5.6): sweeping Doha city block in the middle distance,
  // with the Glass Citadel rising behind it.
  { key: "cityDohaSkyline", file: "./assets/city_doha_skyline.glb", scale: 42, x: -1.0, z: -66, baseY: L3_CITY_FLOOR, rotY: 0 },
  { key: "cityGlassCitadel", file: "./assets/city_glass_citadel.glb", scale: 1.0, x: 17, z: -50, baseY: L3_CITY_FLOOR, rotY: -0.35 },
  // Outside the Lounge left side window (x = -3.55, z 4.05..6.35): Lytherion Spire + Neon Helipad Tower.
  { key: "cityLytherionSpire", file: "./assets/city_lytherion_spire.glb", scale: 0.26, x: -46, z: 2.2, baseY: -7.2, rotY: 0.5 },
  { key: "cityNeonHelipad", file: "./assets/city_neon_helipad.glb", scale: 0.42, x: -58, z: 14.5, baseY: -10.5, rotY: -0.4 },
];

async function loadL3Skyline() {
  // Old procedural lounge-side box towers are replaced by the real 3D models.
  for (const c of loungeGroup.children) {
    if (c.isMesh && c.position.x < LOUNGE.x0 - 1) c.visible = false;
  }
  // Replace the procedural box towers / neon strips / skybridges / billboards with the L3 models (keep sky, stars, ground, mist).
  for (const c of outsideCity.children) {
    if (c === l3Skyline.group) continue;
    if (c.isInstancedMesh || (c.isMesh && c.position.z < ROOM.zBack - 1 && c.position.z > -60 && !(c.geometry?.type === "PlaneGeometry" && c.rotation.x !== 0))) c.visible = false;
  }
  for (const def of L3_SKYLINE_DEFS) {
    try {
      const g = await loadGLB(def.file, def.file.split("/").pop());
      l3BoostMaterials(g.scene, 0.55);
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      const wrap = l3WrapModel(g.scene, def.scale, def.key);
      wrap.rotation.y = def.rotY;
      wrap.position.set(def.x, def.baseY, def.z);
      l3Skyline.group.add(wrap);
      l3Skyline.loaded.push(def.key);
      wrap.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(wrap);
      l3Skyline.boxes[def.key] = [b.min.toArray(), b.max.toArray()].flat().map((v) => +v.toFixed(2));
    } catch (err) {
      console.error("L3 skyline model failed:", def.key, err);
    }
  }
  // Dedicated exterior skyline lighting so the baked facades read crisp against the night sky.
  const skyFill = new THREE.DirectionalLight(0xbcd4ff, 1.1);
  skyFill.position.set(10, 30, 10);
  skyFill.target.position.set(-20, -10, -40);
  l3Skyline.group.add(skyFill, skyFill.target);
  const skyFill2 = new THREE.DirectionalLight(0xffd9b0, 0.6);
  skyFill2.position.set(-30, 20, 30);
  skyFill2.target.position.set(-40, -5, 5);
  l3Skyline.group.add(skyFill2, skyFill2.target);
}

const FINAL_MESHY_PROPS = [
  // ONYX Core Floating Ring: Lounge showcase corner by the left window, clear of the doorway path.
  { key: "onyxCoreRing", file: "./assets/01_onyx_core_floating_ring_mr.glb", targetW: 0.78, pos: [-2.92, 0, 5.0], rotY: 0.35, obstacle: true },
  // Mini-Bot Charging Dock: Lounge right wall between the planter and the minibar.
  { key: "minibotChargingDock", file: "./assets/02_minibot_charging_dock_mr.glb", targetW: 0.72, pos: [1.42, 0, 4.12], rotY: -Math.PI / 2, obstacle: true },
  // Triple-Screen Command Console: seated on the Lounge minibar counter top.
  { key: "tripleScreenConsole", file: "./assets/03_triple_screen_command_console_mr.glb", targetW: 0.66, pos: [1.44, 0, 5.3], rotY: -Math.PI / 2, onTopOf: "loungeMinibar" },
  // Cyberpunk Neon Wall Display: Lounge back wall above the sofa, facing into the Lounge.
  { key: "neonWallDisplay", file: "./assets/04_cyberpunk_neon_wall_display_mr.glb", targetH: 0.86, pos: [-0.84, 1.12, LOUNGE.z1], rotY: Math.PI, wall: true },
];

async function loadFinalMeshyProps() {
  for (const def of FINAL_MESHY_PROPS) {
    try {
      const g = await loadGLB(def.file, def.file.split("/").pop());
      l3BoostMaterials(g.scene, 0.25);
      g.scene.updateMatrixWorld(true);
      const raw = new THREE.Box3().setFromObject(g.scene);
      const size = raw.getSize(new THREE.Vector3());
      const scale = def.targetH ? def.targetH / size.y : def.targetW / Math.max(size.x, size.z);
      const wrap = l3WrapModel(g.scene, scale, def.key);
      wrap.rotation.y = def.rotY;
      let y = def.pos[1];
      if (def.onTopOf && loungePropNodes[def.onTopOf]) y = loungeCounterTopY(loungePropNodes[def.onTopOf]);
      wrap.position.set(def.pos[0], y, def.pos[2]);
      if (def.wall) {
        // Flush mount: the back face touches the Lounge back wall plane.
        wrap.updateMatrixWorld(true);
        const wb = new THREE.Box3().setFromObject(wrap);
        wrap.position.z += (LOUNGE.z1 - 0.004) - wb.max.z;
      }
      roomRoot.add(wrap);
      loungePropNodes[def.key] = wrap;
      registerGrabbable(def.key, wrap);
      if (def.obstacle) LOUNGE_NAV_OBSTACLES.push(def.key);
    } catch (err) {
      console.error("Final Meshy prop failed:", def.key, err);
    }
  }
}

// Counter-top height of the minibar: highest upward-facing surface that covers a good part of the footprint.
function loungeCounterTopY(node) {
  node.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(node);
  return box.max.y;
}


// ---------- Lounge navigation helpers (Nova + user camera share the doorway) ----------
const LOUNGE_DOOR_CX = (LOUNGE.openX0 + LOUNGE.openX1) / 2; // -0.84, security door frame opening centre
const LOUNGE_NAV_OBSTACLES = ["loungeSofa", "loungeCoffeeTable", "loungeMinibar", "loungeBookshelf", "loungeFloorLamp", "loungePlanterA", "loungePlanterB"];
const LOUNGE_SPOT = new THREE.Vector3(LOUNGE_DOOR_CX, 0, 4.25);      // open floor between doorway and coffee table
const MAIN_DOOR_SPOT = new THREE.Vector3(LOUNGE_DOOR_CX, 0, 1.35);   // main-room side of the doorway

// Walkable union for Nova: main room, the doorway corridor, and the lounge.
function loungeNavContains(x, z, m = 0.27) {
  const L = LOUNGE;
  const inMain = x >= -ROOM.halfW + m && x <= ROOM.halfW - m && z >= ROOM.zBack + m && z <= ROOM.zFront - m;
  const inDoor = x >= L.openX0 + 0.22 && x <= L.openX1 - 0.22 && z >= ROOM.zFront - m - 0.05 && z <= L.z0 + m + 0.05;
  const inLounge = x >= L.x0 + m && x <= L.x1 - m && z >= L.z0 - 0.02 && z <= L.z1 - m;
  return inMain || inDoor || inLounge;
}
function loungeNavConstrain(x, z, m = 0.30) {
  if (loungeNavContains(x, z, m)) return [x, z];
  const L = LOUNGE;
  const rects = [
    [-ROOM.halfW + m, ROOM.halfW - m, ROOM.zBack + m, ROOM.zFront - m],
    [L.openX0 + 0.22, L.openX1 - 0.22, ROOM.zFront - m - 0.05, L.z0 + m + 0.05],
    [L.x0 + m, L.x1 - m, L.z0 - 0.02, L.z1 - m],
  ];
  let best = [x, z], bd = Infinity;
  for (const [ax, bx, az, bz] of rects) {
    const cx = THREE.MathUtils.clamp(x, ax, bx), cz = THREE.MathUtils.clamp(z, az, bz);
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < bd) { bd = d; best = [cx, cz]; }
  }
  return best;
}
function loungeSideOf(z) { return z > LOUNGE.z0 + 0.25 ? "lounge" : (z < ROOM.zFront - 0.25 ? "main" : "door"); }

// Route Nova through the doorway centre when start and goal are in different rooms.
const _navFindPathOrig = navFindPath;
navFindPath = function (start, goal, obstacles = navObstacles(), radius = 0.20) {
  const a = new THREE.Vector3(start.x, 0, start.z);
  const b = new THREE.Vector3(goal.x, 0, goal.z);
  const sa = loungeSideOf(a.z), sb = loungeSideOf(b.z);
  if (sa !== sb && sa !== "door" && sb !== "door" && !navSegmentClear(a, b, obstacles, radius)) {
    const wMain = new THREE.Vector3(LOUNGE_DOOR_CX, 0, ROOM.zFront - 0.55);
    const wLounge = new THREE.Vector3(LOUNGE_DOOR_CX, 0, LOUNGE.z0 + 0.55);
    const [w1, w2] = sa === "main" ? [wMain, wLounge] : [wLounge, wMain];
    const p1 = _navFindPathOrig(a, w1, obstacles, radius);
    const mid = _navFindPathOrig(w1, w2, obstacles, radius);
    const p2 = _navFindPathOrig(w2, b, obstacles, radius);
    if (p1 && mid && p2) {
      const out = [];
      for (const seg of [p1, mid, p2]) for (const q of seg) {
        if (!out.length || out[out.length - 1].distanceTo(q) > 0.02) out.push(q.clone());
      }
      return out;
    }
  }
  return _navFindPathOrig(start, goal, obstacles, radius);
};

// Walkable union of main room + doorway + lounge, in roomRoot-local coordinates.
function loungeContains(x, z, m) {
  const L = LOUNGE;
  const inMain = x >= -ROOM.halfW + m && x <= ROOM.halfW - m && z >= ROOM.zBack + m && z <= ROOM.zFront - m;
  const inDoor = x >= L.openX0 + 0.12 && x <= L.openX1 - 0.12 && z >= ROOM.zFront - m - 0.05 && z <= L.z0 + m + 0.05;
  const inLounge = x >= L.x0 + m && x <= L.x1 - m && z >= L.z0 - 0.02 && z <= L.z1 - m;
  return inMain || inDoor || inLounge;
}
function loungeConstrain(x, z, m = 0.3) {
  if (!state.roomWalls || loungeContains(x, z, m)) return [x, z];
  const L = LOUNGE;
  const rects = [
    [-ROOM.halfW + m, ROOM.halfW - m, ROOM.zBack + m, ROOM.zFront - m],
    [L.openX0 + 0.12, L.openX1 - 0.12, ROOM.zFront - m - 0.05, L.z0 + m + 0.05],
    [L.x0 + m, L.x1 - m, L.z0 - 0.02, L.z1 - m],
  ];
  let best = [x, z], bd = Infinity;
  for (const [ax, bx, az, bz] of rects) {
    const cx = THREE.MathUtils.clamp(x, ax, bx), cz = THREE.MathUtils.clamp(z, az, bz);
    const d = (cx - x) ** 2 + (cz - z) ** 2;
    if (d < bd) { bd = d; best = [cx, cz]; }
  }
  return best;
}

// Teleport clamp -> union
const _clampTargetToRoomOrig = clampTargetToRoom;
clampTargetToRoom = function (worldPoint) {
  if (!state.roomWalls) return worldPoint;
  roomRoot.updateWorldMatrix(true, false);
  const local = roomRoot.worldToLocal(worldPoint.clone());
  const [x, z] = loungeConstrain(local.x, local.z, 0.35);
  local.x = x; local.z = z;
  return roomRoot.localToWorld(local);
};

function loungeClampXRUser() {
  if (!state.inXR || !state.roomWalls) return;
  roomRoot.updateWorldMatrix(true, false);
  const head = getHeadPose().pos;
  const local = roomRoot.worldToLocal(head.clone());
  const [x, z] = loungeConstrain(local.x, local.z, 0.22);
  if (Math.abs(x - local.x) < 1e-5 && Math.abs(z - local.z) < 1e-5) return;
  const worldC = roomRoot.localToWorld(new THREE.Vector3(x, local.y, z));
  roomRoot.position.x += head.x - worldC.x;
  roomRoot.position.z += head.z - worldC.z;
}

function loungeClampDesktopCamera() {
  if (state.inXR || !state.roomWalls || state.scalePreset === "mini") return;
  roomRoot.updateWorldMatrix(true, false);
  const local = roomRoot.worldToLocal(camera.position.clone());
  const s = roomRoot.scale.x || 1;
  let [x, z] = loungeConstrain(local.x, local.z, 0.25);
  // Doorway assist: zooming out dollies the camera backwards (+z) towards the front wall.
  // If that push is blocked by the solid part of the front wall, slide the camera (and its
  // orbit target) sideways toward the doorway so continued zoom-out walks into the lounge.
  const L = LOUNGE;
  const prevZ = loungeUser.clampPrevZ;
  loungeUser.clampPrevZ = local.z;
  const pushingBack = prevZ !== undefined && local.z > prevZ + 0.0005;
  const blockedNow = x !== local.x || z !== local.z;
  // Also guide sideways while approaching the front wall inside the main room, so the
  // backward dolly lines up with the doorway centre instead of clipping a door jamb.
  const approaching = !blockedNow && pushingBack && local.z > 1.75 && local.z <= ROOM.zFront - 0.25 + 0.001 && Math.abs(x - LOUNGE_DOOR_CX) > 0.2;
  if (!roomCamPath.pts && loungeUser.side === "main" && ((blockedNow && local.z > ROOM.zFront - 0.3 && local.z > z + 0.002) || approaching)) {
    const doorLo = L.openX0 + 0.12 + 0.25, doorHi = L.openX1 - 0.12 - 0.25;
    if (x < doorLo || x > doorHi) {
      const push = local.z - z;
      const goal = LOUNGE_DOOR_CX;
      const dx = THREE.MathUtils.clamp(goal - x, -Math.max(push * 1.6, 0.07), Math.max(push * 1.6, 0.07));
      const nx = x + dx;
      const tgt = roomRoot.worldToLocal(controls.target.clone());
      tgt.x += nx - x;
      controls.target.copy(roomRoot.localToWorld(tgt));
      x = nx;
    }
  }
  const y = THREE.MathUtils.clamp(local.y, 0.2 / s, ROOM.h - 0.2);
  if (x !== local.x || z !== local.z || y !== local.y) {
    local.x = x; local.z = z; local.y = y;
    camera.position.copy(roomRoot.localToWorld(local));
  }
}

// ----- Props -----
function loungeGround(model, scale) {
  const wrap = new THREE.Group();
  model.scale.setScalar(scale);
  wrap.add(model);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.x -= (box.min.x + box.max.x) / 2;
  model.position.z -= (box.min.z + box.max.z) / 2;
  model.position.y -= box.min.y;
  return wrap;
}

const LOUNGE_PROPS = [
  { key: "loungeRug", file: "./assets/smart_floor_rug_mr.glb", scale: 1.35, pos: [-0.84, 0.004, 5.55], rotY: 0, grab: true },
  { key: "loungeSofa", file: "./assets/modular_lounge_sofa_mr.glb", scale: 1.22, pos: [-0.84, 0, 6.85], rotY: Math.PI, grab: true },
  { key: "loungeCoffeeTable", file: "./assets/scifi_coffee_table_mr.glb", scale: 0.72, pos: [-0.84, 0, 5.35], rotY: 0, grab: true },
  { key: "loungeMinibar", file: "./assets/coffee_minibar_mr.glb", scale: 0.9, pos: [1.42, 0, 5.3], rotY: -Math.PI / 2, grab: true },
  { key: "loungeBookshelf", file: "./assets/display_bookshelf_mr.glb", scale: 0.82, pos: [-2.72, 0, 7.45], rotY: Math.PI, grab: true },
  { key: "loungeFloorLamp", file: "./assets/ambient_floor_lamp_mr.glb", scale: 0.86, pos: [1.35, 0, 7.15], rotY: 0, grab: true },
  { key: "loungePlanterA", file: "./assets/cyber_floor_planter_mr.glb", scale: 0.52, pos: [-2.95, 0, 3.25], rotY: 0, grab: true },
  { key: "loungePlanterB", file: "./assets/cyber_floor_planter_mr.glb", scale: 0.52, pos: [1.28, 0, 3.3], rotY: 0.6, grab: true },
  { key: "securityDoorFrame", file: "./assets/security_door_frame_mr.glb", scale: LOUNGE.doorScale, pos: [LOUNGE.doorX, 0, 2.46], rotY: 0, grab: false },
  { key: "deskKeyboardSpeakers", file: "./assets/desk_keyboard_speakers_mr.glb", scale: 0.20, pos: [-1.00, DESK_TOP, -0.88], rotY: 0, grab: true, onDesk: true },
];

async function loadLoungeProps() {
  for (const def of LOUNGE_PROPS) {
    try {
      const g = await loadGLB(def.file, def.file.split("/").pop());
      const wrap = loungeGround(g.scene, def.scale);
      wrap.name = def.key;
      wrap.position.set(def.pos[0], def.pos[1], def.pos[2]);
      wrap.rotation.y = def.rotY;
      roomRoot.add(wrap);
      loungePropNodes[def.key] = wrap;
      if (def.key === "loungeSofa") propNodes.loungeSofa = wrap; // lets the sofa-sit navigation use the Lounge sofa
      if (def.grab) registerGrabbable(def.key, wrap);
    } catch (err) {
      console.error("Lounge prop failed:", def.key, err);
    }
  }
  // lamp glow
  const lamp = loungePropNodes.loungeFloorLamp;
  if (lamp) {
    const glow = new THREE.PointLight(0xffc58a, 2.2, 4.2, 1.6);
    const wp = new THREE.Vector3();
    lamp.getWorldPosition(wp);
    roomRoot.worldToLocal(wp);
    glow.position.set(wp.x, 1.45, wp.z);
    roomRoot.add(glow);
    registerLighting(glow, "fill", "accent");
  }
  for (const [light, group, role] of loungeLights) registerLighting(light, group, role);
  applyLighting();
  await loadFinalMeshyProps();
  await loadL3Skyline();
  await loadMiniBot();
}

// ----- Mini-Bot -----
const miniBot = {
  root: null, mixer: null, actions: {}, current: null, currentName: "",
  auto: true, phase: "idle", timer: 0, wp: 0, dir: 1, greetToggle: false,
  clips: [], bones: [],
};
const MINIBOT_WAYPOINTS = [
  [-0.84, 4.35],
  [-0.84, 2.95],
  [-0.84, 1.85],
  [-1.55, 1.05],
  [-1.35, 0.15],
  [-1.7, 1.2],
  [-0.84, 1.9],
  [-0.84, 3.1],
];

function miniBotPlay(name, fade = 0.35, loop = true) {
  const next = miniBot.actions[name];
  if (!next) return false;
  next.reset();
  next.enabled = true;
  next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
  next.clampWhenFinished = !loop;
  next.play();
  if (miniBot.current && miniBot.current !== next) miniBot.current.crossFadeTo(next, fade, false);
  else next.fadeIn(fade);
  miniBot.current = next;
  miniBot.currentName = name;
  const status = document.getElementById("minibot-status");
  if (status) status.textContent = miniBot.auto ? "Auto · " + name : name;
  return true;
}

async function loadMiniBot() {
  try {
    const g = await loadGLB("./assets/ai_minibot_mr.glb", "ai_minibot_mr.glb");
    const model = g.scene;
    const wrap = new THREE.Group();
    wrap.name = "aiMiniBot";
    wrap.add(model);
    wrap.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(model);
    const hgt = box.max.y - box.min.y;
    const s = hgt > 0.01 ? 0.65 / hgt : 1;
    model.scale.multiplyScalar(s);
    wrap.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    model.position.x -= (box.min.x + box.max.x) / 2;
    model.position.z -= (box.min.z + box.max.z) / 2;
    wrap.position.set(-0.84, 0, 4.35);
    roomRoot.add(wrap);
    miniBot.root = wrap;
    miniBot.mixer = new THREE.AnimationMixer(model);
    for (const clip of g.animations) miniBot.actions[clip.name] = miniBot.mixer.clipAction(clip);
    miniBot.clips = g.animations.map((c) => c.name);
    model.traverse((o) => { if (o.isBone) miniBot.bones.push(o); });
    miniBotPlay("Idle", 0.01);
    registerGrabbable("miniBot", wrap);
    miniBot.home = { position: wrap.position.clone(), quaternion: wrap.quaternion.clone() };
  } catch (err) {
    console.error("Mini-Bot failed:", err);
  }
}

function miniBotFaceCamera() {
  const cam = getHeadPose().pos;
  const local = roomRoot.worldToLocal(cam.clone());
  const dx = local.x - miniBot.root.position.x, dz = local.z - miniBot.root.position.z;
  return Math.atan2(dx, dz);
}

function miniBotTurnToward(yaw, dt, rate = 4) {
  let d = yaw - miniBot.root.rotation.y;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  miniBot.root.rotation.y += d * Math.min(1, rate * dt);
}

function updateMiniBot(dt) {
  if (!miniBot.root || !miniBot.mixer) return;
  miniBot.mixer.update(dt);
  if (heldKeys.has("miniBot")) return;
  if (!miniBot.auto) return;
  const r = miniBot.root;
  miniBot.timer -= dt;
  if (miniBot.phase === "walk") {
    const [tx, tz] = MINIBOT_WAYPOINTS[miniBot.wp];
    const dx = tx - r.position.x, dz = tz - r.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.06) {
      miniBot.wp += miniBot.dir;
      if (miniBot.wp >= MINIBOT_WAYPOINTS.length) { miniBot.wp = MINIBOT_WAYPOINTS.length - 2; miniBot.dir = -1; }
      if (miniBot.wp < 0) { miniBot.wp = 1; miniBot.dir = 1; }
      // pause at ends / doorway to interact
      const atLounge = r.position.z > 4.0;
      const atMain = r.position.z < 0.4;
      if (atLounge || atMain) {
        miniBot.phase = "greet";
        miniBot.timer = 4.2;
        miniBot.greetToggle = !miniBot.greetToggle;
        miniBotPlay(miniBot.greetToggle ? "Wave_One_Hand" : "Formal_Bow", 0.3);
      }
    } else {
      const yaw = Math.atan2(dx, dz);
      miniBotTurnToward(yaw, dt, 5);
      const step = Math.min(dist, 0.38 * dt);
      r.position.x += (dx / dist) * step;
      r.position.z += (dz / dist) * step;
    }
    return;
  }
  if (miniBot.phase === "greet") {
    miniBotTurnToward(miniBotFaceCamera(), dt, 3);
    if (miniBot.timer <= 0) {
      miniBot.phase = "walk";
      miniBotPlay("Casual_Walk", 0.35);
    }
    return;
  }
  // idle / alert intro
  if (miniBot.timer <= 0) {
    if (miniBot.phase === "idle") {
      miniBot.phase = "alert";
      miniBot.timer = 4.0;
      miniBotPlay("Alert", 0.4);
    } else {
      miniBot.phase = "walk";
      miniBotPlay("Casual_Walk", 0.35);
    }
  }
}

function miniBotAction(name) {
  if (!miniBot.root) return;
  miniBot.auto = false;
  miniBotPlay(name, 0.35);
  syncMiniBotUI();
}
function miniBotSetAuto(on = true) {
  miniBot.auto = !!on;
  if (miniBot.auto) {
    miniBot.phase = "idle";
    miniBot.timer = 2.5;
    miniBotPlay("Idle", 0.35);
  }
  syncMiniBotUI();
}
function syncMiniBotUI() {
  const b = document.getElementById("btn-minibot-auto");
  if (b) {
    b.classList.toggle("active", miniBot.auto);
    b.setAttribute("aria-pressed", String(miniBot.auto));
  }
  document.querySelectorAll("[data-minibot]").forEach((btn) => {
    const on = !miniBot.auto && miniBot.currentName === btn.dataset.minibot;
    btn.classList.toggle("active", on);
  });
  const status = document.getElementById("minibot-status");
  if (status) status.textContent = (miniBot.auto ? "Auto · " : "") + (miniBot.currentName || "Loading");
}

// Smooth camera path (with doorway waypoints when changing rooms).
const roomCamPath = { pts: null, targets: null, seg: 0, t: 0, speed: 3.2 };
function roomCamLocal(v) { roomRoot.updateWorldMatrix(true, false); return roomRoot.worldToLocal(v.clone()); }
function roomCamWorld(x, y, z) { roomRoot.updateWorldMatrix(true, false); return roomRoot.localToWorld(new THREE.Vector3(x, y, z)); }

function roomCameraGoTo(which) {
  if (state.inXR) {
    // Move the XR rig so the user's head ends up at the chosen spot.
    const spot = which === "lounge" ? [-0.84, 3.6] : [0, 1.2];
    roomRoot.updateWorldMatrix(true, false);
    const head = getHeadPose().pos;
    const local = roomRoot.worldToLocal(head.clone());
    const dest = roomRoot.localToWorld(new THREE.Vector3(spot[0], local.y, spot[1]));
    roomRoot.position.x += head.x - dest.x;
    roomRoot.position.z += head.z - dest.z;
    roomSwitchSyncUI(which);
    return;
  }
  monitor.cameraTween = null;
  const camL = roomCamLocal(camera.position);
  const fromLounge = camL.z > ROOM.zFront + 0.1;
  let destPos, destTarget;
  if (which === "lounge") {
    destPos = [-0.84, 1.62, 3.35];
    destTarget = [-0.84, 0.95, 6.5];
  } else {
    destPos = [0, 1.56, 1.55];
    destTarget = [0, 1.08, -1.65];
  }
  const pts = [camera.position.clone()];
  const tgts = [controls.target.clone()];
  const goingToLounge = which === "lounge";
  if (goingToLounge !== fromLounge) {
    // Pass through the doorway centre.
    const doorMain = roomCamWorld(-0.84, 1.6, 1.45);
    const doorLounge = roomCamWorld(-0.84, 1.62, 3.3);
    if (goingToLounge) {
      pts.push(doorMain, doorLounge);
      tgts.push(roomCamWorld(-0.84, 1.1, 3.2), roomCamWorld(-0.84, 0.95, 6.5));
    } else {
      pts.push(doorLounge, doorMain);
      tgts.push(roomCamWorld(-0.84, 1.1, 1.6), roomCamWorld(-0.3, 1.08, -1.2));
    }
  }
  pts.push(roomCamWorld(...destPos));
  tgts.push(roomCamWorld(...destTarget));
  roomCamPath.pts = pts;
  roomCamPath.targets = tgts;
  roomCamPath.seg = 0;
  roomCamPath.t = 0;
  loungeUser.side = goingToLounge ? "lounge" : "main";
  roomSwitchSyncUI(which);
}

function roomCameraPathUpdate(dt) {
  const P = roomCamPath;
  if (!P.pts || state.inXR) return;
  let remaining = P.speed * dt;
  while (remaining > 0 && P.seg < P.pts.length - 1) {
    const a = P.pts[P.seg], b = P.pts[P.seg + 1];
    const len = Math.max(1e-4, a.distanceTo(b));
    const left = (1 - P.t) * len;
    if (remaining < left) { P.t += remaining / len; remaining = 0; }
    else { remaining -= left; P.seg++; P.t = 0; }
  }
  const i = Math.min(P.seg, P.pts.length - 2);
  const t = P.seg >= P.pts.length - 1 ? 1 : P.t;
  const e = t;
  camera.position.lerpVectors(P.pts[i], P.pts[i + 1], e);
  controls.target.lerpVectors(P.targets[i], P.targets[i + 1], e);
  if (P.seg >= P.pts.length - 1) P.pts = null;
  controls.update();
}

function loungeCameraView(which) { roomCameraGoTo(which === "lounge" ? "lounge" : "main"); }
function __setView(pos, target) {
  camera.position.set(...pos);
  controls.target.set(...target);
  controls.update();
}

function roomSwitchSyncUI(which) {
  document.querySelectorAll("[data-room-switch]").forEach((b) => {
    const on = b.dataset.roomSwitch === which;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

// Tracks which room the desktop/phone camera is in, and carries the orbit target along.
const loungeUser = { side: "main", lastCam: null, lastTarget: null, blockedPush: 0 };

function loungeUpdateUserSide() {
  if (state.inXR) return;
  roomRoot.updateWorldMatrix(true, false);
  const camL = roomCamLocal(camera.position);
  const tgtL = roomCamLocal(controls.target);
  const inLounge = camL.z > LOUNGE.z0 + 0.2;
  const inMain = camL.z < ROOM.zFront - 0.1;
  if (roomCamPath.pts) {
    loungeUser.lastCam = camL.clone();
    loungeUser.lastTarget = tgtL.clone();
    return;
  }
  if (inLounge && loungeUser.side !== "lounge") {
    loungeUser.side = "lounge";
    roomSwitchSyncUI("lounge");
    // Backward dolly carried the camera through the doorway while still facing the main room.
    // Turn the view into the lounge and step inside so continued zoom-out does not
    // immediately dolly straight back out through the doorway.
    if (tgtL.z < camL.z) {
      const cx = THREE.MathUtils.clamp(camL.x, LOUNGE.x0 + 0.6, LOUNGE.x1 - 0.6);
      const cz = Math.max(camL.z, 3.6);
      camera.position.copy(roomCamWorld(cx, camL.y, cz));
      controls.target.copy(roomCamWorld(cx, 0.95, Math.min(cz + 2.6, LOUNGE.z1 - 0.4)));
      camL.set(cx, camL.y, cz);
      tgtL.copy(roomCamLocal(controls.target));
    }
  } else if (inMain && loungeUser.side !== "main") {
    loungeUser.side = "main";
    roomSwitchSyncUI("main");
  }
  // Inside the lounge the orbit pivot is left entirely to OrbitControls, exactly like the
  // main room. Rewriting controls.target every frame (pivot re-placement / distance pull)
  // fought the damping inertia and made lounge orbit / pan / zoom feel jerky and snap.
  // Only the camera position is softly clamped to the room walls (loungeClampDesktopCamera).
  loungeUser.lastCam = roomCamLocal(camera.position);
  loungeUser.lastTarget = roomCamLocal(controls.target);
}

function bindNovaLoungeActions() {
  document.querySelectorAll("[data-nova-lounge]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ok = btn.dataset.novaLounge === "lounge" ? novaMoveTo("floor", LOUNGE_SPOT.clone()) : novaMoveTo("center");
      if (!ok) showXRToast("Nova cannot reach that spot right now", 1600);
    });
  });
}

function bindLoungeUI() {
  const auto = document.getElementById("btn-minibot-auto");
  if (auto) auto.onclick = () => miniBotSetAuto(true);
  document.querySelectorAll("[data-minibot]").forEach((btn) => {
    btn.onclick = () => miniBotAction(btn.dataset.minibot);
  });
  const vl = document.getElementById("btn-visit-lounge");
  const vm = document.getElementById("btn-visit-main");
  if (vl) vl.onclick = () => loungeCameraView("lounge");
  if (vm) vm.onclick = () => loungeCameraView("main");
  document.querySelectorAll("[data-room-switch]").forEach((b) => {
    b.addEventListener("click", () => roomCameraGoTo(b.dataset.roomSwitch));
  });
  controls.addEventListener("start", () => { roomCamPath.pts = null; });
  roomSwitchSyncUI("main");
  bindNovaLoungeActions();
}

// reset layout also restores mini bot home
const _resetLayoutOrig = resetLayout;
resetLayout = function () {
  _resetLayoutOrig();
  if (miniBot.root && miniBot.home) {
    miniBot.root.position.copy(miniBot.home.position);
    miniBot.root.quaternion.copy(miniBot.home.quaternion);
    miniBot.wp = 0; miniBot.dir = 1;
  }
};

window.__MINIBOT__ = miniBot;
window.__LOUNGE__ = { nodes: loungePropNodes, LOUNGE, constrain: loungeConstrain, contains: loungeContains };

initAssets().catch((err) => {
  console.error("Failed to initialize NOVA MR Room:", err);
  document.getElementById("loader-text").textContent = "Asset Load Error";
  document.getElementById("loader-sub").textContent = String(err.message || err);
});
