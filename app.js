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
controls.maxDistance = 8.5;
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

function applyEgKinArmsAndHands(vrm, root, anim, elapsed, dt) {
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

    setVrmBoneQuaternion(vrm, side + "UpperArm", rotationOf(upper.parent).invert().multiply(upperQ), dt);
    setVrmBoneQuaternion(vrm, side + "LowerArm", upperQ.clone().invert().multiply(lowerQ), dt);
    setVrmBoneQuaternion(vrm, side + "Hand", lowerQ.clone().invert().multiply(handQ), dt);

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
        setVrmBoneQuaternion(vrm, side + f.name + joint, q, dt);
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
    setVrmBoneQuaternion(vrm, side + "ThumbMetacarpal", thumbQ, dt);
    setVrmBoneQuaternion(vrm, side + "ThumbProximal",
      new THREE.Quaternion().setFromAxisAngle(thumbCurlAxis, THREE.MathUtils.lerp(0.16, 0.42, fist) + thumbMicro), dt);
    setVrmBoneQuaternion(vrm, side + "ThumbDistal",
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
  material.customProgramCacheKey = () => "egkin-hair-sway-v1";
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
  const talking = anim.startsWith("Talk");
  const gazeX = Math.sin(elapsed * 0.61) * 0.045 + Math.sin(elapsed * 1.37) * 0.015;
  const gazeY = (anim === "ThoughtfulWalk" ? 0.035 : 0) + Math.sin(elapsed * 0.83) * 0.025;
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
  const em = vrmObj.expressionManager;
  if (em) {
    vrmAnimState.blinkTimer -= dt;
    if (!vrmAnimState.isBlinking && vrmAnimState.blinkTimer <= 0) {
      vrmAnimState.isBlinking = true;
      vrmAnimState.blinkPhase = 0;
    }
    let blinkVal = 0;
    if (vrmAnimState.isBlinking) {
      vrmAnimState.blinkPhase += dt / 0.15;
      if (vrmAnimState.blinkPhase >= 1) {
        vrmAnimState.isBlinking = false;
        vrmAnimState.blinkTimer = 2.6 + Math.random() * 3.0;
        blinkVal = 0;
      } else {
        blinkVal = Math.sin(vrmAnimState.blinkPhase * Math.PI);
      }
    }
    em.setValue("blink", blinkVal);

    const isTalking = anim.startsWith("Talk");
    const isHappy = anim === "Wave" || anim === "StandClap" || anim.includes("Dance");
    em.setValue("happy", isHappy ? 0.42 : 0.0);
    em.setValue("smile_soft", isHappy ? 0.28 : 0.22);
    em.setValue("aa", isTalking ? Math.max(0, Math.sin(elapsed * 11.5) * 0.45) : 0);
    em.setValue("ih", isTalking ? Math.max(0, Math.cos(elapsed * 8.3) * 0.28) : 0);
    em.setValue("ou", isTalking ? Math.max(0, Math.sin(elapsed * 6.7 + 1.1) * 0.22) : 0);
  }

  vrmObj.update(dt);
  groundEgKinBody(vrmObj, rootObj);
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
  const gltf = await vrmLoader.loadAsync("./assets/" + file);
  state.loadedAssets.push(file);
  const vrm = gltf.userData.vrm;
  const root = vrm ? vrm.scene : gltf.scene;
  enhanceEgKinMaterials(root);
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
    if (novaActions.has(state.currentAnim)) playAnimation(state.currentAnim, true);
    else if (novaActions.has("Idle")) playAnimation("Idle", true);
  }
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

  const egkinGltf = await vrmLoader.loadAsync("./assets/" + AVATAR_FILES.base);
  state.loadedAssets.push(AVATAR_FILES.base);
  egkinVrm = egkinGltf.userData.vrm;
  egkinRoot = egkinVrm ? egkinVrm.scene : egkinGltf.scene;
  enhanceEgKinMaterials(egkinRoot);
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

  registerAllGrabbables();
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
  if (state.inXR) return;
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
  const offsetX = novaRoot ? novaRoot.position.x - originalNovaPosition.x : 0;
  const offsetY = novaRoot ? novaRoot.position.y - originalNovaPosition.y : 0;
  const offsetZ = novaRoot ? novaRoot.position.z - originalNovaPosition.z : 0;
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

// ---------- Animation Loop ----------
const clock = new THREE.Clock();
let frameCount = 0;
let lastFpsTime = performance.now();
let lastScreenDraw = 0;

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  if (state.avatarId === "black_outfit" || state.avatarId === "white_denim") updateEgKinVrm(dt, elapsed, egkinVrm, egkinRoot);
  else if (state.avatarId === "bra_bikini") updateEgKinVrm(dt, elapsed, egkinBikiniVrm, egkinBikiniRoot);
  else if (novaMixer) novaMixer.update(dt);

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
      droneRoot.position.x = 1.08 + Math.sin(elapsed * 0.9) * 0.06;
      droneRoot.position.z = -2.18 + Math.cos(elapsed * 0.7) * 0.05;
      droneRoot.position.y = 1.58 + Math.sin(elapsed * 2.0) * 0.065;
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

  updateXRInteractions(dt);
  const lightingNow = performance.now();
  updateLightingPosition(lightingLastFrame ? Math.min((lightingNow - lightingLastFrame) / 1000, 1) : dt);
  lightingLastFrame = lightingNow;

  if (!state.inXR) {
    controls.update();
    if (state.roomWalls && state.scalePreset !== "mini") {
      const s = roomRoot.scale.x;
      const pad = 0.25 * s;
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, roomRoot.position.x - ROOM.halfW * s + pad, roomRoot.position.x + ROOM.halfW * s - pad);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, roomRoot.position.z + ROOM.zBack * s + pad, roomRoot.position.z + ROOM.zFront * s - pad);
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.2, roomRoot.position.y + ROOM.h * s - 0.2);
    }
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
function novaSay(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickFemaleVoice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : "en-IN";
    u.pitch = 1.15;
    u.rate = 1.0;
    u.volume = 1.0;
    window.speechSynthesis.speak(u);
  } catch {}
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
  talkReturnTimer = setTimeout(() => { if (novaActions.has("Idle")) playAnimation("Idle"); }, ms);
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
  playAnimation,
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

initAssets().catch((err) => {
  console.error("Failed to initialize NOVA MR Room:", err);
  document.getElementById("loader-text").textContent = "Asset Load Error";
  document.getElementById("loader-sub").textContent = String(err.message || err);
});
