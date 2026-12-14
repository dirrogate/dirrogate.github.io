// Standalone CYBERDIRRO PLATE Mobile Vlogger + Rear-Cam Tabletop Gear & HoloScroller (cabin.dirrodj.club/vlog/)
// Selfie: 6DOF ARKit face tracking + Avatar Opacity (100% avatar <-> 0% VR glasses only) + scrolling visor HUD + Voice Pitch
// Rear Cam: 2-deck + mixer tabletop rig (no flightcase, soft blob shadows) + draggable HoloScroller + local *_vlogvinyl.mp3 decks
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { TabletopGear, HoloScroller } from './gear.js';
import { VlogDecks } from './decks.js';
import { CfrRecorder, cfrSupported, assembleTake } from './cfrrec.js';   // #1006 constant 24 fps MP4
import { CinemaFX } from './cinemafx.js';

const STORE_KEY = 'vire.vlog.v2';
let W = 720, H = 1280;

const outCanvas = document.getElementById('outCanvas');
const outCtx = outCanvas.getContext('2d');
const statusDot = document.getElementById('statusDot');
const statusTxt = document.getElementById('statusTxt');
const trackBadge = document.getElementById('trackBadge');
const toastEl = document.getElementById('toast');
const startGate = document.getElementById('startGate');
const startStatus = document.getElementById('startStatus');
const startTitle = document.getElementById('startTitle');
const startHolo = document.getElementById('startHolo');
const startPitch = document.getElementById('startPitch');
const vStartPitch = document.getElementById('vStartPitch');
const startAvPlateBtn = document.getElementById('startAvPlate');
const startAvBeanieBtn = document.getElementById('startAvBeanie');
const avPlateBtn = document.getElementById('avPlate');
const avBeanieBtn = document.getElementById('avBeanie');
const startPortBtn = document.getElementById('startPort');
const startLandBtn = document.getElementById('startLand');
const fmtPortBtn = document.getElementById('fmtPort');
const fmtLandBtn = document.getElementById('fmtLand');
const visorTitle = document.getElementById('visorTitle');
const holoTitle = document.getElementById('holoTitle');
const pitchSlider = document.getElementById('pitchSlider');
const vPitch = document.getElementById('vPitch');
const musicVol = document.getElementById('musicVol');
const vMusicVol = document.getElementById('vMusicVol');
const monOffBtn = document.getElementById('monOff');
const monOnBtn = document.getElementById('monOn');
const opacitySide = document.getElementById('opacitySide');
const opacitySlider = document.getElementById('opacitySlider');
const opacityVal = document.getElementById('opacityVal');
const vOp = document.getElementById('vOp');
const gearTiltSlider = document.getElementById('gearTiltSlider');
const vGearTilt = document.getElementById('vGearTilt');
const drawer = document.getElementById('drawer');
const btnRec = document.getElementById('btnRec');
const btnFlip = document.getElementById('btnFlip');
const btnFill = document.getElementById('btnFill');
const btnSetup = document.getElementById('btnSetup');
const btnRearTarget = document.getElementById('btnRearTarget');
const sideOpacity = document.getElementById('sideOpacity');
const rearBar = document.getElementById('rearBar');
const sleeveList = document.getElementById('sleeveList');
const vinylInput = document.getElementById('vinylInput');
const btnPlayA = document.getElementById('btnPlayA');
const btnHideBar = document.getElementById('btnHideBar');
const btnShowBar = document.getElementById('btnShowBar');
let rearBarHidden = false;
const modeAutoBtn = document.getElementById('modeAuto');
const modeManualBtn = document.getElementById('modeManual');
const glassesOnBtn = document.getElementById('glassesOn');
const glassesOffBtn = document.getElementById('glassesOff');
const rearGearBtn = document.getElementById('rearGearBtn');
const rearHoloBtn = document.getElementById('rearHoloBtn');
const fxOffBtn = document.getElementById('fxOff');
const fxMistBtn = document.getElementById('fxMist');
const fxMiamiBtn = document.getElementById('fxMiami');
const fxHaloBtn = document.getElementById('fxHalo');
const fxNoirBtn = document.getElementById('fxNoir');
const fxStrSlider = document.getElementById('fxStrSlider');
const vFxStr = document.getElementById('vFxStr');

let toastT = 0;
function toast(msg, ms = 2400) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
}

const S = Object.assign({
  avatar: 'plate',      // 'plate' (cyberdirro_plate_51.glb) | 'beanie51' (cly3dj_beanie_plate_51.glb)
  format: 'portrait',   // 'portrait' (720x1280) | 'landscape' (1280x720)
  title: 'GEN X DJs · 33 1/3 · LIVE VLOG',
  holoText: 'TONIGHT LIVE IN THE BOOTH · 33 1/3 RPM',
  pitch: 0,
  musicVol: 72,
  monitor: false,
  opacity: 100,
  trackMode: 'auto',
  glasses: true,
  glassesLift: 0,       // 0 = on eyes, 1 = pushed up onto forehead/beanie to reveal eyes!
  scale: 1.0, offX: 0, offY: 0,
  fillLight: false,
  // Rear cam tabletop gear + holoscroller placement
  rearGearOn: true,
  rearHoloOn: true,
  gearX: 0, gearY: -0.22, gearScale: 1.05, gearTilt: 24,
  // #1003 SELFIE DECK: the MK2 1210 + sleeve in selfie mode too (reaction videos, live in the club), own placement
  selfieDeck: false,
  sGearX: 0, sGearY: -0.46, sGearScale: 0.8, sGearTilt: 30,
  holoX: 0, holoY: 0.28, holoScale: 0.65,
  // Live Cinema FX (Black Pro-Mist, 35mm Halation, Corner CA, MIAMI grade, Grain)
  cinePreset: 'off',    // 'off' | 'mist' | 'miami' | 'halation'
  cineStr: 75,          // 0..100
  blinds: 70, bAng: -12, bSize: 8, bSoft: 8, vig: 45, accent: true,   // #1007 NOIR window blinds
  noirShadow: 'slats', goboShape: 'window', goboFollow: 'wall', goboFileName: '', goboFileType: '', goboAmt: 75, goboSoft: 30, goboX: 0.5, goboY: 0.32, goboS: 0.55, goboRot: 0,   // #1020 NOIR gobo
  ptt: 'off',           // #963 'off' | 'lips' | 'voice'
  duck: true,           // #963 music ducks under the voice in the recording while TALK is held
  micClean: true,       // #1017 mic without the phone's echo / noise / gain filters (wired headset)
}, (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; } })());
if (!['window', 'file'].includes(S.goboShape)) S.goboShape = 'window';   // #1022 fan / fedora / palm / emblem removed

function saveState() { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch {} }

function fmtPitch(st) {
  const n = Number(st) || 0;
  if (Math.abs(n) < 0.05) return '0.0 st (Natural)';
  return (n > 0 ? '+' : '') + n.toFixed(1) + ' st';
}

// ---- Three.js transparent 3D overlay renderer ----
const glCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.78;   // #946 prevent washing out CYBERDIRRO PLATE's baked scan textures
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.26;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 20);
camera.position.set(0, 0, 1.35);

const hemi = new THREE.HemisphereLight(0xc8dcf0, 0x16121a, 0.32);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xfff0d8, 0.42);
keyLight.position.set(0.6, 1.1, 1.4);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.38);
rimLight.position.set(-1.1, 0.5, -0.8);
scene.add(rimLight);

function applyFormat(fmt) {
  if (recording) { toast('Stop recording before changing 9:16 / 16:9 format', 2600); return; }
  S.format = fmt === 'landscape' ? 'landscape' : 'portrait';
  W = S.format === 'landscape' ? 1280 : 720;
  H = S.format === 'landscape' ? 720 : 1280;
  outCanvas.width = W; outCanvas.height = H;
  glCanvas.width = W; glCanvas.height = H;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  const isL = S.format === 'landscape';
  startPortBtn.classList.toggle('active', !isL);
  startLandBtn.classList.toggle('active', isL);
  fmtPortBtn.classList.toggle('active', !isL);
  fmtLandBtn.classList.toggle('active', isL);
  saveState();
}

// Selfie rig (CYBERDIRRO PLATE + VR Glasses)
const headRig = new THREE.Group();
scene.add(headRig);
const avatarPivot = new THREE.Group();
headRig.add(avatarPivot);
const glassesPivot = new THREE.Group();
headRig.add(glassesPivot);

// Rear-cam rig (Tabletop 2-Deck Gear with blob shadows + Draggable HoloScroller)
const gearRig = new TabletopGear();
scene.add(gearRig.root);
const holo = new HoloScroller();
scene.add(holo.mesh);
const cinemaFx = new CinemaFX();
// #1020 NOIR gobo: one shadow silhouette (placeholder: the Dirrogate / Gemini emblem, drawn low-res and blurred like a
// projected gobo). Its alpha is the shadow. Rebuilt only when the softness changes.
let goboEdit = false;
const goboCanvas = document.createElement('canvas'); goboCanvas.width = goboCanvas.height = 256;
const goboSmall = document.createElement('canvas'); goboSmall.width = goboSmall.height = 128;
let goboBuiltKey = '';
// #1022 gobo shapes: WINDOW (still), FILE (your own still or animated
// GIF / PNG / WebP from the phone). Each is drawn black on clear at 128 px (alpha = shadow), blurred up to 256 px.
const GOBO_SHAPES = ['window', 'file'];   // #1023 VENT removed
const GOBO_NAMES = { window: 'WINDOW FRAME', file: 'YOUR FILE' };
const goboFile = { frames: [], durs: [], total: 0, name: '' };   // 128 px shadow canvases + frame times (ms)
function drawGoboShape(c, shape, tMs) {
  const N = 128; c.clearRect(0, 0, N, N); c.fillStyle = '#000'; c.strokeStyle = '#000'; c.lineCap = 'round'; c.lineJoin = 'round';
  if (shape === 'window') {   // frame + cross bars (the light comes through the four panes)
    c.lineWidth = 9; c.strokeRect(10, 6, 108, 116);
    c.fillRect(60, 6, 8, 116); c.fillRect(10, 58, 108, 8);
    c.lineWidth = 3; c.beginPath(); c.moveTo(36, 6); c.lineTo(36, 58); c.moveTo(92, 66); c.lineTo(92, 122); c.stroke();
    return;
  }
  if (shape === 'file' && goboFile.frames.length) {
    let i = 0;
    if (goboFile.frames.length > 1 && goboFile.total > 0) { let t = tMs % goboFile.total; while (i < goboFile.durs.length - 1 && t >= goboFile.durs[i]) { t -= goboFile.durs[i]; i++; } }
    c.drawImage(goboFile.frames[i], 0, 0);
    return i;
  }
}
function goboKey(tMs) {   // what would be drawn now; the gobo is only rebuilt when this changes
  const sh = GOBO_SHAPES.includes(S.goboShape) ? S.goboShape : 'window';
  let f = 0;
  if (sh === 'file' && goboFile.frames.length > 1 && goboFile.total > 0) { let t = tMs % goboFile.total; while (f < goboFile.durs.length - 1 && t >= goboFile.durs[f]) { t -= goboFile.durs[f]; f++; } }
  return sh + '|' + S.goboSoft + '|' + f + '|' + goboFile.frames.length + goboFile.name;
}
function buildGobo(tMs = performance.now()) {
  const shape = GOBO_SHAPES.includes(S.goboShape) ? S.goboShape : 'window';
  drawGoboShape(goboSmall.getContext('2d'), shape, tMs);
  const g = goboCanvas.getContext('2d'); g.clearRect(0, 0, 256, 256);
  g.filter = 'blur(' + (0.6 + S.goboSoft * 0.1).toFixed(1) + 'px)'; g.imageSmoothingEnabled = true;
  g.drawImage(goboSmall, 0, 0, 256, 256); g.filter = 'none';
  cinemaFx.setGobo(goboCanvas); goboBuiltKey = goboKey(tMs);
}
// A picture frame -> 128 px shadow canvas. With transparency: the opaque parts cast the shadow. Without: the dark parts do.
function toShadow(src, w, h, useAlpha) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const k = Math.min(128 / w, 128 / h); x.drawImage(src, (128 - w * k) / 2, (128 - h * k) / 2, w * k, h * k);
  const d = x.getImageData(0, 0, 128, 128), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const a = useAlpha ? p[i + 3] : Math.round(255 - (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114));
    p[i] = p[i + 1] = p[i + 2] = 0; p[i + 3] = useAlpha ? a : (p[i + 3] ? a : 0);
  }
  x.putImageData(d, 0, 0); return c;
}
async function loadGoboFile(file) {
  const frames = [], durs = [];
  let useAlpha = null;
  const pick = (src, w, h) => {
    if (useAlpha === null) {   // decide once from the first frame
      const t = document.createElement('canvas'); t.width = t.height = 32; const tx = t.getContext('2d'); tx.drawImage(src, 0, 0, 32, 32);
      const p = tx.getImageData(0, 0, 32, 32).data; let clear = 0; for (let i = 3; i < p.length; i += 4) if (p[i] < 200) clear++;
      useAlpha = clear > 20;
    }
    return toShadow(src, w, h, useAlpha);
  };
  if (typeof ImageDecoder !== 'undefined') {
    try {
      const dec = new ImageDecoder({ data: file.stream(), type: file.type || 'image/gif' });
      await dec.tracks.ready; const n = Math.min(120, dec.tracks.selectedTrack ? dec.tracks.selectedTrack.frameCount : 1);
      for (let i = 0; i < n; i++) {
        const { image } = await dec.decode({ frameIndex: i });
        frames.push(pick(image, image.displayWidth, image.displayHeight));
        durs.push(Math.max(20, (image.duration || 100000) / 1000)); image.close();
      }
      dec.close();
    } catch (e) { console.warn('gobo decode', e); frames.length = 0; durs.length = 0; useAlpha = null; }
  }
  if (!frames.length) {   // still picture (or no ImageDecoder)
    const bmp = await createImageBitmap(file); frames.push(pick(bmp, bmp.width, bmp.height)); durs.push(100); bmp.close();
  }
  goboFile.frames = frames; goboFile.durs = durs; goboFile.total = durs.reduce((a, b) => a + b, 0); goboFile.name = file.name || 'gobo';
  return frames.length;
}
async function goboStore() { return (await navigator.storage.getDirectory()).getDirectoryHandle('vlog-gobo', { create: true }); }
async function saveGoboFile(file) {
  try { const w = await (await (await goboStore()).getFileHandle('gobo', { create: true })).createWritable(); await w.write(file); await w.close(); } catch (e) { console.warn('gobo save', e); }
}
(async () => {   // the last picked file comes back after a reload
  if (!S.goboFileName) return;
  try { const f = await (await (await goboStore()).getFileHandle('gobo')).getFile(); await loadGoboFile(new File([f], S.goboFileName, { type: S.goboFileType || f.type })); goboBuiltKey = ''; } catch {}
})();

// #1023 The gobo stays put on the wall when the phone turns or tilts. The phone's orientation (deviceorientation, same
// maths as three's DeviceOrientationControls, screen turn included) is taken as a reference when the gobo is placed; the
// gobo's centre and its "right" direction are fixed in the room at that moment and projected back through the camera
// every frame (front camera: shown mirrored, looks out of the screen; rear camera: looks into it). Slats stay on screen.
const GY = { q: null, q0: null, has: false };
{
  const eu = new THREE.Euler(), zee = new THREE.Vector3(0, 0, 1), qa = new THREE.Quaternion(), q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
  window.addEventListener('deviceorientation', e => {
    if (e.alpha == null && e.beta == null) return;
    const d = THREE.MathUtils.degToRad;
    const orient = d((screen.orientation && screen.orientation.angle) || window.orientation || 0);
    eu.set(d(e.beta || 0), d(e.alpha || 0), -d(e.gamma || 0), 'YXZ');
    const q = (GY.q || new THREE.Quaternion()).setFromEuler(eu).multiply(q1).multiply(qa.setFromAxisAngle(zee, -orient));
    GY.q = q; GY.has = true;
    if (!GY.q0) GY.q0 = q.clone();
  });
}
function goboAnchor() { if (GY.q) GY.q0 = GY.q.clone(); }   // the gobo's saved screen place = its place in the room now
const GOBO_VFOV = { portrait: 62, landscape: 42 };   // camera picture height in degrees (phone selfie / main camera, roughly)
const _gv = new THREE.Vector3(), _gt = new THREE.Vector3(), _gq = new THREE.Quaternion();
function goboOnWall() {   // -> { x, y, rot, vis } on screen
  const out = { x: S.goboX, y: S.goboY, rot: S.goboRot, vis: 1 };
  if (S.goboFollow === 'screen' || goboEdit || !GY.has || !GY.q0) return out;
  const f = 0.5 / Math.tan(THREE.MathUtils.degToRad(GOBO_VFOV[S.format === 'landscape' ? 'landscape' : 'portrait']) / 2);
  const asp = W / H, zs = facing === 'user' ? 1 : -1;   // front camera looks out of the screen (+z)
  _gq.copy(GY.q).invert().multiply(GY.q0);   // reference frame -> now
  _gv.set((S.goboX - 0.5) * asp / f, -(S.goboY - 0.5) / f, zs).applyQuaternion(_gq);
  const depth = _gv.z * zs;
  if (depth < 0.15) { out.vis = 0; return out; }
  out.x = 0.5 + (_gv.x / depth) * f / asp;
  out.y = 0.5 - (_gv.y / depth) * f;
  _gt.set(1, 0, 0).applyQuaternion(_gq);
  out.rot = S.goboRot + Math.atan2(-_gt.y, _gt.x);
  return out;
}
function goboOn() { return S.cinePreset === 'noir' && S.noirShadow !== 'slats'; }

// ---- Live phosphor-green VR visor HUD ----
const hudCanvas = document.createElement('canvas');
hudCanvas.width = 256; hudCanvas.height = 64;
const hudCtx = hudCanvas.getContext('2d');
const hudTex = new THREE.CanvasTexture(hudCanvas);
hudTex.colorSpace = THREE.SRGBColorSpace;
hudTex.flipY = false;
hudTex.minFilter = THREE.LinearFilter;
hudTex.magFilter = THREE.LinearFilter;
hudTex.generateMipmaps = false;
const hudMat = new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false });

let hudScroll = 0, hudT = 0, hudAcc = 1;
function stepVisorHud(dt) {
  hudT += dt; hudAcc += dt;
  if (hudAcc < 0.05) return;
  const stepDt = hudAcc; hudAcc = 0;
  const g = hudCtx, cw = 256, ch = 64;
  // #946 transparent canvas (no dark black fill) so the glossy tinted glass of vr_glasses.glb shows cleanly behind the phosphor text
  g.clearRect(0, 0, cw, ch);

  const dA = vlogDecks.decks[0];
  const playingNow = !!(dA && dA.track && (dA.playing || vlogDecks.motorRate > 0.12));
  const label = playingNow
    ? ('♪ ' + dA.track.title).trim().toUpperCase()
    : (S.title || 'CYBERDIRRO · LIVE VLOG').trim().toUpperCase();
  g.save();
  g.fillStyle = 'rgba(72, 245, 122, 0.94)';
  g.shadowColor = 'rgba(32, 235, 92, 0.8)';
  g.shadowBlur = 4;
  g.textBaseline = 'middle';
  g.font = '700 22px "Courier New", Consolas, monospace';
  const full = label + '   •   ';
  const fw = Math.max(40, g.measureText(full).width);
  hudScroll = (hudScroll + stepDt * 43) % fw;   // #946 ~12% faster phosphor scroll
  g.textAlign = 'left';
  for (let x = -hudScroll; x < cw + fw; x += fw) g.fillText(full, x, 24);

  g.shadowBlur = 1;
  g.fillStyle = 'rgba(68, 240, 118, 0.28)';
  g.fillRect(6, 40, cw - 12, 1);

  g.fillStyle = 'rgba(60, 232, 110, 0.85)';
  g.shadowBlur = 3;
  g.font = '700 14px "Courier New", Consolas, monospace';
  if (playingNow) {
    const bpmTxt = dA.track.bpm ? `${Math.round(dA.track.bpm)} BPM` : '33 1/3';
    const artTxt = (dA.track.artist || 'LIVE VINYL').toUpperCase().slice(0, 14);
    g.fillText(`${bpmTxt} · ${artTxt}`, 8, 53);
    g.textAlign = 'right';
    g.fillText(recording ? (Math.floor(hudT * 2) % 2 === 0 ? '●REC' : ' REC') : 'PLAY', cw - 8, 53);
  } else {
    const recStr = recording ? (Math.floor(hudT * 2) % 2 === 0 ? '● REC ' + recElapsed() : '  REC ' + recElapsed()) : 'CYBERDIRRO VLOG';
    g.fillText(recStr, 8, 53);
    g.textAlign = 'right';
    g.fillText('33 1/3', cw - 8, 53);
  }
  g.restore();
  hudTex.needsUpdate = true;
}

// ---- Load Avatar (CYBERDIRRO PLATE 51 / CLY3DJ BEANIE 51) + VR GLASSES ----
// #1003 the extra beanie styles (DJ BEANIE, BEANIE 2) are gone; CLY3DJ BEANIE 51 keeps its own built-in beanie
const AVATAR_URLS = {
  plate: '../models/avatar/cyberdirro_plate_51.glb',
  beanie51: '../models/avatar/cly3dj_beanie_plate_51.glb',
};
const loader = new GLTFLoader();
if (MeshoptDecoder) loader.setMeshoptDecoder(MeshoptDecoder);
const avatarCache = {};
let activeAvatarKey = null;
let avatarHasFull51 = false;
// #1019 Teeth 20 % less shiny (and a little less white); eye whites ~10 % less white (iris untouched). Applied once per material.
function eachMat(o, f) { for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && !m.userData.t1019) { m.userData.t1019 = true; f(m); } }
function toneTeeth(o) {
  eachMat(o, m => {
    if (m.color) m.color.multiplyScalar(0.86);
    if ('roughness' in m) m.roughness = Math.min(1, m.roughness * 1.2 + 0.08);
    if ('envMapIntensity' in m) m.envMapIntensity *= 0.8;
    if ('specularIntensity' in m) m.specularIntensity *= 0.8;
    if ('clearcoat' in m) m.clearcoat *= 0.8;
    m.needsUpdate = true;
  });
}
function toneEyeWhites(o) {
  eachMat(o, m => {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float sat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
          float w = smoothstep(0.30, 0.65, l) * (1.0 - smoothstep(0.10, 0.30, sat));
          diffuseColor.rgb *= 1.0 - 0.10 * w; }`);
    };
    const pk = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
    m.customProgramCacheKey = () => pk() + 'eyew1019';
    m.needsUpdate = true;
  });
}
const internalMeshes = [];   // #947 AvatarCorneas, AvatarEyes, AvatarTeeth, Breastplate_InnerBaffle (hidden whenever opacity < 100%)
const morphTargets = [];

async function selectAvatar(key) {
  const k = AVATAR_URLS[key] ? key : 'plate';
  S.avatar = k;
  startAvPlateBtn.classList.toggle('active', k === 'plate');
  startAvBeanieBtn.classList.toggle('active', k === 'beanie51');
  avPlateBtn.classList.toggle('active', k === 'plate');
  avBeanieBtn.classList.toggle('active', k === 'beanie51');
  saveState();
  if (!modelsStarted) return;
  if (activeAvatarKey === k && avatarCache[k]) return;

  let entry = avatarCache[k];
  if (!entry) {
    toast(`Loading ${k === 'beanie51' ? 'CLY3DJ BEANIE 51' : 'CYBERDIRRO PLATE'}…`, 2200);
    const avGltf = await loader.loadAsync(AVATAR_URLS[k]);
    const root = avGltf.scene;
    root.updateMatrixWorld(true);

    let headBone = null, leftEye = null, rightEye = null, leftEyeball = null, rightEyeball = null, eyesCombined = null;
    const internals = [], morphs = [];
    let hasFull51 = false;
    root.traverse(o => {
      if (o.isBone) {
        const n = o.name.toLowerCase();
        if (!headBone && (n === 'head' || n.endsWith('head'))) headBone = o;
        if (!leftEye && /lefteye|eye_l/.test(n)) leftEye = o;
        if (!rightEye && /righteye|eye_r/.test(n)) rightEye = o;
      }
      if (o.isMesh) {
        o.frustumCulled = false;
        if (/cornea|eye|teeth|baffle|tongue|mouth/i.test(o.name)) internals.push(o);
        if (/teeth/i.test(o.name)) toneTeeth(o);   // #1019
        else if (/eye/i.test(o.name) && !/cornea|lash/i.test(o.name)) toneEyeWhites(o);
        if (!leftEyeball && /lefteyeball/i.test(o.name)) leftEyeball = o;
        if (!rightEyeball && /righteyeball/i.test(o.name)) rightEyeball = o;
        if (!eyesCombined && /^avatareyes$/i.test(o.name)) eyesCombined = o;
        if (o.morphTargetDictionary && o.morphTargetInfluences) {
          const lowerDict = {};
          for (const [mk, idx] of Object.entries(o.morphTargetDictionary)) lowerDict[mk.toLowerCase()] = idx;
          if (lowerDict.mouthleft !== undefined && lowerDict.mouthdimpleleft !== undefined) hasFull51 = true;
          morphs.push({ mesh: o, dict: lowerDict });
        }
      }
    });

    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const eyePos = new THREE.Vector3(center.x, box.max.y - size.y * 0.28, center.z);
    if (leftEye && rightEye) {
      const lp = new THREE.Vector3(), rp = new THREE.Vector3();
      leftEye.getWorldPosition(lp); rightEye.getWorldPosition(rp);
      eyePos.copy(lp).add(rp).multiplyScalar(0.5);
    } else if (leftEyeball && rightEyeball) {
      const lp = new THREE.Box3().setFromObject(leftEyeball).getCenter(new THREE.Vector3());
      const rp = new THREE.Box3().setFromObject(rightEyeball).getCenter(new THREE.Vector3());
      eyePos.copy(lp).add(rp).multiplyScalar(0.5);
    } else if (eyesCombined) {
      new THREE.Box3().setFromObject(eyesCombined).getCenter(eyePos);
    } else if (headBone) {
      headBone.getWorldPosition(eyePos);
      eyePos.y += 0.055;
    }
    root.position.sub(eyePos);
    entry = { root, internals, morphs, hasFull51 };
    avatarCache[k] = entry;
  }

  for (const ch of [...avatarPivot.children]) avatarPivot.remove(ch);
  avatarPivot.add(entry.root);
  internalMeshes.length = 0; internalMeshes.push(...entry.internals);
  morphTargets.length = 0; morphTargets.push(...entry.morphs);
  avatarHasFull51 = entry.hasFull51;
  for (const mk in smoothMorphs) delete smoothMorphs[mk];
  activeAvatarKey = k;
  applyVisualSettings();
}

let modelsStarted = false;
async function loadModels() {
  modelsStarted = true;
  await selectAvatar(S.avatar);

  const glGltf = await loader.loadAsync('../models/props/vr_glasses_vlog.glb');
  const vrGlassesRoot = glGltf.scene;
  vrGlassesRoot.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (/temples_rear/i.test(o.name)) o.visible = false;
    if (/visor_hud/i.test(o.name) || (o.material && /visor_hud/i.test(o.material.name || ''))) {
      o.material = hudMat; o.renderOrder = 2; return;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mt of mats) {
      if (mt && (mt.name || '').toLowerCase().includes('visor_glossy') && 'envMapIntensity' in mt) mt.envMapIntensity = 1.3;
    }
  });
  vrGlassesRoot.position.set(0, 0.002, 0.021);
  glassesPivot.add(vrGlassesRoot);
  // Generous invisible touch hitbox on the VR glasses so user can drag them up/down on their face!
  const gHit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.08), new THREE.MeshBasicMaterial({ visible: false }));
  gHit.position.set(0, 0.004, 0.025);
  glassesPivot.add(gHit);
  glassesHit = gHit;
  applyVisualSettings();
}

// #1003 the MK2 1210 (turntable.glb ~2 MB + deck materials) and the cached vinyls load only when the deck is first needed
// (rear cam, or SELFIE DECK on) or once face tracking is up, so they never sit in front of the selfie start
let gearPromise = null, vinylsPromise = null;
function ensureGear() {
  if (!gearPromise) gearPromise = gearRig.load().then(() => {
    gearRig.setVolume(S.musicVol / 100);
    if (vlogDecks.tracks[vlogDecks.selected]) gearRig.showAlbum(vlogDecks.tracks[vlogDecks.selected]);
    applyVisualSettings();
    syncCameraModeUI();
  }).catch(e => { gearPromise = null; console.warn('Gear GLB load failed:', e); });
  if (!vinylsPromise) vinylsPromise = vlogDecks.restoreCached().then(n => { renderVinylBar(); if (n) toast(`Restored ${n} cached vinyl${n > 1 ? 's' : ''}`, 1800); }).catch(() => {});
  return gearPromise;
}
const deckWanted = () => facing !== 'user' || S.selfieDeck;

// ---- Local Phone MP3 Vinyl Deck (*_vlogvinyl.mp3) ----
const vlogDecks = new VlogDecks(renderVinylBar);

function renderVinylBar() {
  sleeveList.innerHTML = '';
  if (!vlogDecks.tracks.length) {
    const empty = document.createElement('span');
    empty.style.cssText = 'font-size:11px;color:#94a3b8;padding:0 4px;';
    empty.textContent = 'Tap + MP3 to load up to 4 *_vlogvinyl.mp3 tracks';
    sleeveList.appendChild(empty);
  } else {
    vlogDecks.tracks.forEach((t, idx) => {
      const div = document.createElement('div');
      div.className = 'sleeve' + (idx === vlogDecks.selected ? ' sel' : '');
      if (t.artUrl) div.style.backgroundImage = `url(${t.artUrl})`;
      const sp = document.createElement('span');
      sp.textContent = t.title.slice(0, 10);
      div.appendChild(sp);
      div.onclick = () => {
        vlogDecks.selected = idx;
        if (gearRig.ready) gearRig.showAlbum(t);
        renderVinylBar();
        toast('Tap vinyl to drop & play · Tap cover for back', 2200);
      };
      sleeveList.appendChild(div);
    });
    if (gearRig.ready && !gearRig.shownTrack && vlogDecks.tracks[vlogDecks.selected]) {
      gearRig.showAlbum(vlogDecks.tracks[vlogDecks.selected]);
    }
  }
  const dA = vlogDecks.decks[0];
  btnPlayA.textContent = dA.playing ? '❚❚' : '▶';
  btnPlayA.classList.toggle('play', dA.playing);
  gearRig.setPlaying(dA.playing);
}

// ---- Visual & Placement Sync ----
const selfieDeckBtn = document.getElementById('selfieDeckBtn');
const btnDeckQuick = document.getElementById('btnDeckQuick');
const inSelfieDeck = () => facing === 'user' && S.selfieDeck;
function gearPlace() {
  return inSelfieDeck() ? { x: S.sGearX, y: S.sGearY, scale: S.sGearScale, tilt: S.sGearTilt }
                        : { x: S.gearX, y: S.gearY, scale: S.gearScale, tilt: S.gearTilt };
}
let rearDragMode = 'gear';   // 'gear' | 'holo' | 'lock'

function applyVisualSettings() {
  const op = S.opacity / 100;
  opacityVal.textContent = S.opacity + '%';
  vOp.textContent = S.opacity + '%';
  vMusicVol.textContent = S.musicVol + '%';

  const showAv = op > 0.01;
  avatarPivot.visible = showAv;
  // #947 Hide internal eyeballs, corneas, teeth & inner baffle whenever avatar opacity < 100%
  const showInternal = S.opacity >= 100;
  for (const m of internalMeshes) m.visible = showInternal;
  glassesPivot.visible = S.glasses || !showAv;
  const lift = THREE.MathUtils.clamp(S.glassesLift || 0, 0, 1);
  glassesPivot.position.set(0, lift * 0.088, lift * 0.016);
  glassesPivot.rotation.set(-lift * 0.42, 0, 0);

  // Gear placement: rear cam and SELFIE DECK each keep their own spot
  const gp = gearPlace();
  gearRig.root.position.set(gp.x, gp.y, 0);
  gearRig.root.rotation.set(THREE.MathUtils.degToRad(gp.tilt), 0, 0);
  gearRig.root.scale.setScalar(gp.scale);
  vGearTilt.textContent = gp.tilt + '°';
  gearTiltSlider.value = String(gp.tilt);
  gearRig.setVolume(S.musicVol / 100);

  holo.setText(S.holoText);
  holo.mesh.position.set(S.holoX, S.holoY, 0);
  holo.mesh.scale.setScalar(S.holoScale);

  modeAutoBtn.classList.toggle('active', S.trackMode === 'auto');
  modeManualBtn.classList.toggle('active', S.trackMode === 'manual');
  glassesOnBtn.classList.toggle('active', S.glasses);
  glassesOffBtn.classList.toggle('active', !S.glasses);
  rearGearBtn.textContent = S.rearGearOn ? 'TABLE GEAR: ON' : 'TABLE GEAR: OFF';
  rearGearBtn.classList.toggle('active', S.rearGearOn);
  rearHoloBtn.textContent = S.rearHoloOn ? 'SCROLLER: ON' : 'SCROLLER: OFF';
  rearHoloBtn.classList.toggle('active', S.rearHoloOn);
  btnRearTarget.textContent = rearDragMode === 'gear' ? 'DRAG: GEAR' : rearDragMode === 'holo' ? 'DRAG: SCROLLER' : 'LOCKED';
  selfieDeckBtn.textContent = S.selfieDeck ? 'SELFIE DECK: ON' : 'SELFIE DECK: OFF';
  selfieDeckBtn.classList.toggle('active', S.selfieDeck);
  btnDeckQuick.classList.toggle('active', S.selfieDeck);
}

// ---- Camera + Mic + AudioWorklet Pitch Shifter ----
const camVideo = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
let facing = 'user';
let videoStream = null, micStream = null;
let audioCtx = null, analyser = null, micBuf = null, micRms = 0;
let micSrc = null, recTapNode = null;   // #1017
let pitchNode = null, recAudioDest = null, recMix = null, monGain = null, voiceGate = null, musicDuck = null;
let flipping = false;

function syncVoiceAudio() {
  vStartPitch.textContent = fmtPitch(S.pitch);
  vPitch.textContent = fmtPitch(S.pitch);
  if (pitchNode) {
    const p = pitchNode.parameters.get('semitones');
    if (p) p.setValueAtTime(Number(S.pitch) || 0, audioCtx.currentTime);
  }
  if (monGain) monGain.gain.setValueAtTime(S.monitor ? 0.9 : 0.0, audioCtx.currentTime);
  monOffBtn.classList.toggle('active', !S.monitor);
  monOnBtn.classList.toggle('active', S.monitor);
  vlogDecks.setVolume(S.musicVol / 100);
}

async function startMic() {
  if (micStream && micStream.getAudioTracks().some(t => t.readyState === 'live')) return;
  micStream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(), video: false });
  audioCtx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const src = micSrc = audioCtx.createMediaStreamSource(micStream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  micBuf = new Uint8Array(analyser.fftSize);
  src.connect(analyser);

  recAudioDest = audioCtx.createMediaStreamDestination();
  // #962 voice + music meet on one bus with a limiter before the recording, so loud moments don't clip in the MP4
  recMix = audioCtx.createGain(); recMix.gain.value = 0.9;
  const recLim = audioCtx.createDynamicsCompressor();
  recLim.threshold.value = -6; recLim.knee.value = 4; recLim.ratio.value = 14; recLim.attack.value = 0.003; recLim.release.value = 0.15;
  recMix.connect(recLim).connect(recAudioDest);
  recTapNode = recLim;
  // #963 push to talk: the voice reaches the recording through voiceGate, the music through musicDuck
  voiceGate = audioCtx.createGain(); voiceGate.gain.value = 1; voiceGate.connect(recMix);
  musicDuck = audioCtx.createGain(); musicDuck.gain.value = 1; musicDuck.connect(recMix);
  monGain = audioCtx.createGain();
  monGain.gain.value = 0;
  monGain.connect(audioCtx.destination);

  try {
    await audioCtx.audioWorklet.addModule('./pitch-worklet.js');
    pitchNode = new AudioWorkletNode(audioCtx, 'vlog-pitch', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    src.connect(pitchNode);
    pitchNode.connect(voiceGate);
    pitchNode.connect(monGain);
  } catch (e) {
    console.warn('Pitch worklet unavailable, recording dry mic:', e);
    src.connect(voiceGate);
    src.connect(monGain);
  }

  // Attach local MP3 vinyl decks to the exact same AudioContext + recAudioDest!
  vlogDecks.attachAudio(audioCtx, musicDuck);
  syncVoiceAudio();
}

// #1017 Mic processing. CLEAN (default) = the phone's echo cancelling, noise suppression and auto gain are off: with a
// wired headset they only hurt (noise suppression takes room music for noise and pulls the voice down with it, auto gain
// pumps). PHONE FILTERS = all three on, for the phone's own speaker + mic.
function micConstraints() {
  const f = S.micClean === false;
  return { echoCancellation: f, noiseSuppression: f, autoGainControl: f, channelCount: 1 };
}
async function reopenMic() {
  if (!audioCtx || !micSrc) return;
  const old = micStream, oldSrc = micSrc;
  const ns = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(), video: false });
  const src = audioCtx.createMediaStreamSource(ns);
  src.connect(analyser);
  if (pitchNode) src.connect(pitchNode); else { src.connect(voiceGate); src.connect(monGain); }
  try { oldSrc.disconnect(); } catch {}
  micSrc = src; micStream = ns;
  try { old.getTracks().forEach(t => t.stop()); } catch {}
}

function readMicRms() {
  if (!analyser || !micBuf) return 0;
  analyser.getByteTimeDomainData(micBuf);
  let sum = 0;
  for (let i = 0; i < micBuf.length; i++) { const v = (micBuf[i] - 128) / 128; sum += v * v; }
  const rms = Math.sqrt(sum / micBuf.length);
  micRms = micRms * 0.65 + Math.min(1, rms * 5.5) * 0.35;
  return micRms;
}

// #963 PUSH TO TALK. talkGate (0..1) eases in fast (~10 ms) and out after a 150 ms hold, so the last syllable isn't cut.
// The lips read mic level x gateLips(); the recorded voice and the music duck follow the same gate (audio-side ramps).
const TALK = { held: false, latched: false, key: false, gate: 0, lastOn: 0, downT: 0, lastTapT: 0, keyDownT: 0 };
const BED = 0.126;   // VOICE TOO: -18 dB room sound when not talking
function talking() { return TALK.held || TALK.latched || TALK.key; }
function gateLips() { return S.ptt === 'off' ? 1 : TALK.gate; }
function stepTalk(now) {
  if (talking()) TALK.lastOn = now;
  const want = S.ptt !== 'off' && (talking() || now - TALK.lastOn < 150) ? 1 : 0;
  TALK.gate = want ? Math.min(1, TALK.gate + 0.8) : Math.max(0, TALK.gate - 0.35);
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const v = S.ptt === 'voice' ? (want ? 1 : BED) : 1;
  if (voiceGate && Math.abs(voiceGate.gain.value - v) > 0.002) { voiceGate.gain.cancelScheduledValues(t); voiceGate.gain.setTargetAtTime(v, t, want ? 0.004 : 0.06); }
  const m = S.ptt !== 'off' && S.duck && want ? 0.4 : 1;   // about -8 dB
  if (musicDuck && Math.abs(musicDuck.gain.value - m) > 0.002) { musicDuck.gain.cancelScheduledValues(t); musicDuck.gain.setTargetAtTime(m, t, want ? 0.02 : 0.09); }
}
function syncTalkUI() {
  const b = document.getElementById('btnTalk'); if (!b) return;
  b.style.display = S.ptt === 'off' ? 'none' : '';
  b.classList.toggle('on', talking());
  b.classList.toggle('latched', TALK.latched);
  b.textContent = TALK.latched ? 'TALK ●' : 'TALK';
  for (const [id, v] of [['pttOff', 'off'], ['pttLips', 'lips'], ['pttVoice', 'voice']]) { const e = document.getElementById(id); if (e) e.classList.toggle('active', S.ptt === v); }
  const d0 = document.getElementById('duckOff'), d1 = document.getElementById('duckOn');
  if (d0) d0.classList.toggle('active', !S.duck); if (d1) d1.classList.toggle('active', S.duck);
}
{
  const b = document.getElementById('btnTalk');
  if (b) {
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {}
      const now = performance.now();
      if (TALK.latched) { TALK.latched = false; TALK.held = false; syncTalkUI(); return; }   // tap while latched = off
      if (now - TALK.lastTapT < 350) { TALK.latched = true; TALK.lastTapT = 0; toast('TALK latched on: tap TALK to stop', 1800); }
      else TALK.lastTapT = now;
      TALK.held = true; syncTalkUI();
    });
    const up = () => { TALK.held = false; syncTalkUI(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const isTalkKey = e => e.key === 'Enter' || e.key === ' ' || e.key === 'AudioVolumeUp' || e.key === 'MediaPlayPause';
  window.addEventListener('keydown', e => {
    if (S.ptt === 'off' || !isTalkKey(e)) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    e.preventDefault();
    if (e.repeat || TALK.key) return;
    TALK.key = true; TALK.keyDownT = performance.now(); syncTalkUI();
  });
  window.addEventListener('keyup', e => {
    if (!TALK.key || !isTalkKey(e)) return;
    TALK.key = false;
    if (performance.now() - TALK.keyDownT < 250) TALK.latched = !TALK.latched;   // remote that only clicks: quick press = on / off
    syncTalkUI();
  });
  const setPtt = v => { S.ptt = v; if (v === 'off') { TALK.latched = TALK.held = TALK.key = false; } saveState(); syncTalkUI(); };
  for (const [id, v] of [['pttOff', 'off'], ['pttLips', 'lips'], ['pttVoice', 'voice']]) { const e = document.getElementById(id); if (e) e.onclick = () => { setPtt(v); if (v !== 'off') toast(v === 'lips' ? 'Push to talk: lips move only while TALK is held' : 'Push to talk: voice + lips only while TALK is held', 2600); }; }
  const d0 = document.getElementById('duckOff'), d1 = document.getElementById('duckOn');
  if (d0) d0.onclick = () => { S.duck = false; saveState(); syncTalkUI(); };
  if (d1) d1.onclick = () => { S.duck = true; saveState(); syncTalkUI(); };
  syncTalkUI();
  // #1017 Mic Sound
  const syncMicUI = () => { const c = document.getElementById('micClean'), f = document.getElementById('micFilt'); if (c) c.classList.toggle('active', S.micClean !== false); if (f) f.classList.toggle('active', S.micClean === false); };
  for (const [id, v] of [['micClean', true], ['micFilt', false]]) {
    const e = document.getElementById(id);
    if (e) e.onclick = async () => {
      if ((S.micClean !== false) === v) return;
      S.micClean = v; saveState(); syncMicUI();
      if (recording) { toast('Mic change applies after this take', 2400); return; }
      try { await reopenMic(); toast(v ? 'Mic: clean (no phone filters)' : 'Mic: phone filters on', 1800); } catch (err) { toast('Mic reopen failed: ' + err.message, 3000); }
    };
  }
  syncMicUI();
}

function syncCameraModeUI() {
  const isSelfie = facing === 'user';
  const deckUI = !isSelfie || S.selfieDeck;   // #1003 vinyl tray + gear also in selfie when SELFIE DECK is on
  if (deckUI && gearStarted) ensureGear();
  if (isSelfie && rearDragMode === 'holo') rearDragMode = 'gear';
  headRig.visible = isSelfie;
  gearRig.root.visible = isSelfie ? S.selfieDeck : S.rearGearOn;
  holo.mesh.visible = !isSelfie && S.rearHoloOn;
  sideOpacity.style.display = isSelfie ? 'flex' : 'none';
  trackBadge.style.display = isSelfie && !(S.selfieDeck && !rearBarHidden) ? 'block' : 'none';
  rearBar.classList.toggle('show', deckUI && !rearBarHidden);
  btnShowBar.style.display = (deckUI && rearBarHidden) ? 'inline-flex' : 'none';
  btnRearTarget.style.display = deckUI ? 'inline-flex' : 'none';
  btnDeckQuick.style.display = isSelfie ? 'inline-flex' : 'none';
  applyVisualSettings();
}
let gearStarted = false;   // set once START is pressed (no deck loading behind the start screen)

async function openCamera(mode) {
  facing = mode;
  if (videoStream) { videoStream.getTracks().forEach(t => t.stop()); videoStream = null; }
  videoStream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 24 } },
    audio: false
  });
  camVideo.srcObject = videoStream;
  await camVideo.play();
  syncCameraModeUI();
}

btnFlip.onclick = async () => {
  if (flipping) return;
  flipping = true;
  const next = facing === 'user' ? 'environment' : 'user';
  toast(next === 'environment' ? 'Rear Cam: Tabletop Gear + HoloScroller' : 'Selfie: CYBERDIRRO PLATE');
  try { await openCamera(next); }
  catch (e) { toast('Camera flip failed: ' + e.message, 3000); }
  finally { flipping = false; }
};

// ---- MediaPipe FaceLandmarker (6DOF + 52 ARKit Blendshapes) ----
let faceLandmarker = null, mpReady = false, lastVideoT = -1, faceLocked = false, lastFaceMs = 0;
const smoothPos = new THREE.Vector3(), smoothQuat = new THREE.Quaternion();
let smoothScale = 1.0;
const _m4 = new THREE.Matrix4(), _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _eul = new THREE.Euler();
const smoothMorphs = {};

async function initFaceTracker() {
  try {
    // #962 the app's own copy first (vendor/mediapipe, cached for offline use; works with bad club signal), CDN as a fallback
    const LOCAL = new URL('../vendor/mediapipe/', import.meta.url).href;
    const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    const opts = (model, delegate) => ({ baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true });
    const tryLoad = async (mod, wasm, model) => {
      const vision = await import(mod);
      const fileset = await vision.FilesetResolver.forVisionTasks(wasm);
      try { return await vision.FaceLandmarker.createFromOptions(fileset, opts(model, 'GPU')); }
      catch { return await vision.FaceLandmarker.createFromOptions(fileset, opts(model, 'CPU')); }
    };
    try { faceLandmarker = await tryLoad(LOCAL + 'vision_bundle.mjs', LOCAL + 'wasm', LOCAL + 'face_landmarker.task'); }
    catch (e1) {
      console.warn('Local MediaPipe failed, trying the CDN:', e1);
      faceLandmarker = await tryLoad(CDN, CDN + '/wasm', 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task');
    }
    mpReady = true;
  } catch (e) {
    console.warn('MediaPipe unavailable, using Mic Lip-Sync + Manual Lock:', e);
    toast('Face tracking unavailable: mouth follows the mic only', 4000);
  }
}

function setStatus(txt, kind = 'ok') {
  statusTxt.textContent = txt;
  statusDot.className = 'dot' + (kind === 'rec' ? ' rec' : kind === 'warn' ? ' warn' : '');
}

// #948 Tuned ARKit gains with safe lower-lip tear cap (jawOpen <= 0.68, mouthLowerDown <= 0.28)
// + maps MediaPipe mouthDimple / mouthLeft / mouthRight into smile/stretch/cheekSquint so smirks & twists show!
const MORPH_GAIN = {
  jawopen: 1.25, mouthfunnel: 1.35, mouthpucker: 1.35,
  mouthlowerdownleft: 0.75, mouthlowerdownright: 0.75,
  mouthupperupleft: 1.20, mouthupperupright: 1.20,
  mouthsmileleft: 1.55, mouthsmileright: 1.55,
  mouthstretchleft: 1.55, mouthstretchright: 1.55,
  cheeksquintleft: 1.4, cheeksquintright: 1.4,
  nosesneerleft: 1.4, nosesneerright: 1.4,
  browinnerup: 1.35, eyeblinkleft: 1.15, eyeblinkright: 1.15,
};
const MORPH_CAP = {
  jawopen: 0.68,
  mouthlowerdownleft: 0.28,
  mouthlowerdownright: 0.28,
  mouthrolllower: 0.35,
};
function mirrorMorphName(name) {
  if (name.endsWith('Left')) return name.slice(0, -4) + 'Right';
  if (name.endsWith('Right')) return name.slice(0, -5) + 'Left';
  return name;
}
function setMorph(name, val, alpha = 0.6) {
  const key = name.toLowerCase();
  const cap = MORPH_CAP[key] != null ? MORPH_CAP[key] : 0.92;
  const prev = smoothMorphs[key] || 0;
  const v = THREE.MathUtils.clamp(prev + (val - prev) * alpha, 0, cap);
  smoothMorphs[key] = v;
  for (const mt of morphTargets) {
    const idx = mt.dict[key];
    if (idx !== undefined) mt.mesh.morphTargetInfluences[idx] = v;
  }
}

// ---- face spot for the NOIR blinds (#1007; the real-face cut-out was removed in #1018) ----
let lastLm = null;
function camMap() {
  const vw = camVideo.videoWidth || 1280, vh = camVideo.videoHeight || 720;
  const k = Math.max(W / vw, H / vh), dw = vw * k, dh = vh * k;
  return { vw, vh, k, dw, dh, ox: (W - dw) / 2, oy: (H - dh) / 2 };
}
function lmPx(p, m) {   // landmark (video 0..1) -> output pixels, mirrored like the selfie picture
  const x = p.x * m.vw * m.k + m.ox, y = p.y * m.vh * m.k + m.oy;
  return [facing === 'user' ? W - x : x, y];
}
function faceSpot() {   // face centre (uv) + radius (frame heights) for the blinds, or null
  if (!lastLm || !faceLocked || facing !== 'user') return null;
  const m = camMap(), c = lmPx(lastLm[168], m), a = lmPx(lastLm[234], m), b = lmPx(lastLm[454], m);
  return [c[0] / W, c[1] / H, Math.hypot(a[0] - b[0], a[1] - b[1]) / H * 0.62];
}

function stepTracking(now, dt) {
  stepTalk(now);
  const rms = readMicRms() * gateLips();   // #963 push to talk: no mouth movement unless TALK is held
  const wantTrack = (facing === 'user' && S.trackMode === 'auto' && mpReady && faceLandmarker && camVideo.readyState >= 2 && !flipping);

  if (wantTrack && camVideo.currentTime !== lastVideoT) {
    lastVideoT = camVideo.currentTime;
    try {
      const res = faceLandmarker.detectForVideo(camVideo, now);
      if (res && res.faceLandmarks && res.faceLandmarks.length > 0) {
        faceLocked = true; lastFaceMs = now;
        if (res.facialTransformationMatrixes && res.facialTransformationMatrixes.length > 0) {
          _m4.fromArray(res.facialTransformationMatrixes[0].data);
          _m4.decompose(_pos, _q, _sc);
          _eul.setFromQuaternion(_q, 'YXZ');
          _q.setFromEuler(_eul.set(_eul.x, -_eul.y, -_eul.z, 'YXZ'));
          smoothQuat.slerp(_q, Math.min(1, dt * 26));
        }
        const lm = res.faceLandmarks[0];
        lastLm = lm;
        const le = lm[33], re = lm[263], nose = lm[168];
        if (le && re && nose) {
          const vw = camVideo.videoWidth || 1280, vh = camVideo.videoHeight || 720;
          const srcAsp = vw / vh, dstAsp = W / H;
          let nx = 1.0 - nose.x, ny = nose.y;
          if (srcAsp > dstAsp) nx = (nx - 0.5) * (srcAsp / dstAsp) + 0.5;
          else ny = (ny - 0.5) * (dstAsp / srcAsp) + 0.5;
          const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
          const halfW = halfH * (W / H);
          const kPos = Math.min(1, dt * 24);
          smoothPos.x += ((nx - 0.5) * 2 * halfW - smoothPos.x) * kPos;
          smoothPos.y += (-(ny - 0.5) * 2 * halfH - smoothPos.y) * kPos;
          const eyeDist = Math.hypot((le.x - re.x) * (srcAsp > dstAsp ? srcAsp / dstAsp : 1), (le.y - re.y));
          smoothScale += (THREE.MathUtils.clamp(eyeDist * 5.2, 0.55, 2.1) - smoothScale) * Math.min(1, dt * 16);
        }
        if (res.faceBlendshapes && res.faceBlendshapes.length > 0) {
          const cats = res.faceBlendshapes[0].categories;
          const raw = {};
          for (const cat of cats) raw[cat.categoryName] = cat.score;
          const rawJaw = raw.jawOpen || 0;
          const rawBlinkL = raw.eyeBlinkLeft || 0, rawBlinkR = raw.eyeBlinkRight || 0;
          const blinkAsym = Math.abs(rawBlinkL - rawBlinkR);
          // Synthesize smirk / horizontal twist only on 26-morph cyberdirro_plate.glb; 51-morph Beanie uses native ARKit targets directly!
          const extraSmileL = avatarHasFull51 ? 0 : ((raw.mouthDimpleRight || 0) * 0.9 + (raw.mouthRight || 0) * 0.65);
          const extraSmileR = avatarHasFull51 ? 0 : ((raw.mouthDimpleLeft || 0) * 0.9 + (raw.mouthLeft || 0) * 0.65);
          const extraStretchL = avatarHasFull51 ? 0 : ((raw.mouthRight || 0) * 0.85);
          const extraStretchR = avatarHasFull51 ? 0 : ((raw.mouthLeft || 0) * 0.85);

          for (const cat of cats) {
            const mName = mirrorMorphName(cat.categoryName);
            const lk = mName.toLowerCase();
            let v = cat.score * (MORPH_GAIN[lk] || 1.0);
            if (lk === 'mouthsmileleft') v += extraSmileL;
            else if (lk === 'mouthsmileright') v += extraSmileR;
            else if (lk === 'mouthstretchleft') v += extraStretchL;
            else if (lk === 'mouthstretchright') v += extraStretchR;
            // Attenuate lower-lip pull as jaw opens so they never stack and tear the lower-lip mesh
            if (lk === 'mouthlowerdownleft' || lk === 'mouthlowerdownright') v *= Math.max(0.15, 1 - rawJaw * 1.15);
            if ((lk === 'mouthclose' || lk === 'mouthpressleft' || lk === 'mouthpressright') && rawJaw > 0.10) {
              v *= Math.max(0, 1 - rawJaw * 3.5);
            }
            // Keep upper eyelids at 0% default open rest pose (symmetric phone-gaze deadzone 0.40),
            // while asymmetric single-eye WINKS drop deadzone to 0.16 so winks always pop crisply!
            if (lk === 'eyeblinkleft' || lk === 'eyeblinkright') {
              const s = cat.score;
              const isWinkEye = blinkAsym >= 0.14 && ((cat.categoryName === 'eyeBlinkLeft' && rawBlinkL > rawBlinkR) || (cat.categoryName === 'eyeBlinkRight' && rawBlinkR > rawBlinkL));
              const dz = isWinkEye ? 0.16 : 0.40;
              v = (s <= dz) ? 0.0 : Math.min(1.0, (s - dz) / (isWinkEye ? 0.36 : 0.48));
            } else if (lk === 'eyelookdownleft' || lk === 'eyelookdownright') {
              v *= 0.20;
            } else if (lk === 'eyesquintleft' || lk === 'eyesquintright') {
              v *= 0.40;
            }
            // #1005 push to talk: the camera-tracked mouth also stays shut unless TALK is on (smiles, frowns, dimples still follow you)
            if (S.ptt !== 'off' && /^(jaw|mouth)/.test(lk) && !/smile|frown|dimple/.test(lk)) v *= gateLips();
            if (lk === 'jawopen') v = Math.max(v, rms * 0.45);
            setMorph(mName, v, 0.88);
          }
        }
      } else if (now - lastFaceMs > 600) { faceLocked = false; }
    } catch {}
  }

  if (S.trackMode === 'manual') {
    smoothPos.lerp(_pos.set(0, 0, 0), Math.min(1, dt * 8));
    smoothQuat.slerp(_q.identity(), Math.min(1, dt * 8));
    smoothScale += (1.0 - smoothScale) * Math.min(1, dt * 8);
    setMorph('jawOpen', rms * 0.85); setMorph('mouthOpen', rms * 0.85);
  } else if (!faceLocked) {
    setMorph('jawOpen', rms * 0.85); setMorph('mouthOpen', rms * 0.85);
  }

  headRig.position.set(smoothPos.x + S.offX, smoothPos.y + S.offY, 0);
  headRig.quaternion.copy(smoothQuat);
  headRig.scale.setScalar(smoothScale * S.scale * 1.15);
}

// ---- Touch Drag, Pinch, Pitch-as-Volume Fader & Album/Vinyl Tap ----
const pointers = new Map();
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pinchDist0 = 0, pinchScale0 = 1, dragX0 = 0, dragY0 = 0, tx0 = 0, ty0 = 0;
let dragTargetObj = null;
let twist0 = 0, rot0 = 0;
const GOBO_T = { getX: () => S.goboX, setX() {}, getY: () => S.goboY, setY() {}, getS: () => S.goboS, setS: v => { S.goboS = THREE.MathUtils.clamp(v, 0.08, 2.5); } };   // #1020
let faderDragging = false, faderStartY = 0, faderStartVol = 72;
let armDragging = false, armStartX = 0, armStartProg = 0, armCurProg = 0;
let glassesHit = null, glassesDragging = false, glassesStartY = 0, glassesStartLift = 0;
let pendingTap = null, maxMovePx = 0, wasPinch = false;

function targetFor(kind) {
  if (kind === 'avatar') return { getX: () => S.offX, setX: v => { S.offX = THREE.MathUtils.clamp(v, -0.6, 0.6); }, getY: () => S.offY, setY: v => { S.offY = THREE.MathUtils.clamp(v, -0.6, 0.6); }, getS: () => S.scale, setS: v => { S.scale = THREE.MathUtils.clamp(v, 0.45, 2.2); } };
  if (kind === 'gear' && inSelfieDeck()) return { getX: () => S.sGearX, setX: v => { S.sGearX = THREE.MathUtils.clamp(v, -0.9, 0.9); }, getY: () => S.sGearY, setY: v => { S.sGearY = THREE.MathUtils.clamp(v, -0.8, 0.6); }, getS: () => S.sGearScale, setS: v => { S.sGearScale = THREE.MathUtils.clamp(v, 0.3, 2.4); } };
  if (kind === 'gear') return { getX: () => S.gearX, setX: v => { S.gearX = THREE.MathUtils.clamp(v, -0.9, 0.9); }, getY: () => S.gearY, setY: v => { S.gearY = THREE.MathUtils.clamp(v, -0.7, 0.6); }, getS: () => S.gearScale, setS: v => { S.gearScale = THREE.MathUtils.clamp(v, 0.35, 2.4); } };
  if (kind === 'holo') return { getX: () => S.holoX, setX: v => { S.holoX = THREE.MathUtils.clamp(v, -0.9, 0.9); }, getY: () => S.holoY, setY: v => { S.holoY = THREE.MathUtils.clamp(v, -0.6, 0.7); }, getS: () => S.holoScale, setS: v => { S.holoScale = THREE.MathUtils.clamp(v, 0.25, 2.2); } };
  return null;
}

function setRayFromClient(clientX, clientY) {
  const rect = outCanvas.getBoundingClientRect();
  ndc.set(((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1));
  raycaster.setFromCamera(ndc, camera);
}

function pickRearTarget(clientX, clientY, selfie = false) {
  setRayFromClient(clientX, clientY);
  // 1. Pitch fader (Volume Fader) always responds to direct touch, even when positions are LOCKED!
  const gearOn = selfie ? S.selfieDeck : S.rearGearOn;
  if (gearOn && gearRig.root.visible && gearRig.faderHit && raycaster.intersectObject(gearRig.faderHit, false).length > 0) {
    faderDragging = true;
    faderStartY = clientY;
    faderStartVol = S.musicVol;
    return null;
  }
  // 1b. Cartridge head push-to-skip: drag cartridge left/right across grooves to skip ahead/back live!
  if (gearOn && gearRig.root.visible && gearRig.armHit && gearRig.deck && gearRig.deck.hasVinyl && raycaster.intersectObject(gearRig.armHit, false).length > 0) {
    armDragging = true;
    armStartX = clientX;
    armStartProg = vlogDecks.getProgress();
    armCurProg = armStartProg;
    gearRig.setScrubbing(true, armCurProg);
    return null;
  }
  // 2. Check interactive tap zones on the turntable (START/STOP, POWER, peeking vinyl, album cover, platter)
  pendingTap = null;
  if (gearOn && gearRig.root.visible) {
    if (gearRig.startHit && raycaster.intersectObject(gearRig.startHit, false).length > 0) {
      pendingTap = 'start';
    } else if (gearRig.powerHit && raycaster.intersectObject(gearRig.powerHit, false).length > 0) {
      pendingTap = 'power';
    } else if (gearRig.peekHit && gearRig.peekHit.visible && gearRig.standGroup && gearRig.standGroup.visible && raycaster.intersectObject(gearRig.peekHit, false).length > 0) {
      pendingTap = 'peek';
    } else if (gearRig.coverHit && gearRig.standGroup && gearRig.standGroup.visible && raycaster.intersectObject(gearRig.coverHit, false).length > 0) {
      pendingTap = 'cover';
    } else if (gearRig.platterHit && gearRig.deck && gearRig.deck.hasVinyl && raycaster.intersectObject(gearRig.platterHit, false).length > 0) {
      pendingTap = 'platter';
    }
  }
  if (selfie) {   // #1003 selfie: only the gear itself is grabbed; anywhere else moves the avatar
    if (rearDragMode !== 'lock' && gearRig.root.visible && raycaster.intersectObject(gearRig.root, true).length > 0) return targetFor('gear');
    return null;
  }
  if (rearDragMode === 'lock') return null;
  // 3. Direct touch drag/pinch: touching HoloScroller grabs HoloScroller, touching Gear grabs Gear
  if (S.rearHoloOn && holo.mesh.visible && raycaster.intersectObject(holo.mesh, true).length > 0) {
    rearDragMode = 'holo'; applyVisualSettings();
    return targetFor('holo');
  }
  if (S.rearGearOn && gearRig.root.visible && raycaster.intersectObject(gearRig.root, true).length > 0) {
    rearDragMode = 'gear'; applyVisualSettings();
    return targetFor('gear');
  }
  return targetFor(rearDragMode);
}

function launchSelectedVinylDrop() {
  const t = vlogDecks.tracks[vlogDecks.selected];
  if (!t) { toast('Tap + MP3 to load vinyl tracks first', 2200); return; }
  if (gearRig.animatingDrop) return;
  vlogDecks.loadToDeck(0, vlogDecks.selected);
  gearRig.triggerFlipDrop(t, () => {
    vlogDecks.playDeck(0);
    renderVinylBar();
    toast('▶ Playing: ' + t.title, 1800);
  });
}

outCanvas.addEventListener('pointerdown', e => {
  if (drawer.classList.contains('open')) return;
  if (pointers.size === 0) {
    faderDragging = false;
    armDragging = false;
    glassesDragging = false;
    pendingTap = null;
    maxMovePx = 0;
    wasPinch = false;
    const deckGrab = (goboEdit && goboOn()) ? null : inSelfieDeck() ? pickRearTarget(e.clientX, e.clientY, true) : null;
    if (goboEdit && goboOn()) {
      dragTargetObj = GOBO_T;   // #1020 MOVE GOBO: every touch goes to the gobo
    } else if (deckGrab || faderDragging || armDragging || pendingTap) {
      dragTargetObj = deckGrab;   // #1003 SELFIE DECK: fader, tonearm, buttons, sleeve and gear drag work as on the rear cam
    } else if (facing === 'user') {
      setRayFromClient(e.clientX, e.clientY);
      if (glassesHit && glassesPivot.visible && raycaster.intersectObject(glassesHit, false).length > 0) {
        glassesDragging = true;
        glassesStartY = e.clientY;
        glassesStartLift = S.glassesLift || 0;
        dragTargetObj = targetFor('avatar');   // still allows 2-finger pinch to scale avatar
      } else {
        dragTargetObj = targetFor('avatar');
      }
    } else {
      dragTargetObj = pickRearTarget(e.clientX, e.clientY);
    }
  }
  if (!dragTargetObj && !faderDragging && !armDragging && !glassesDragging && !pendingTap) return;
  outCanvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    dragX0 = e.clientX; dragY0 = e.clientY;
    if (dragTargetObj) { tx0 = dragTargetObj.getX(); ty0 = dragTargetObj.getY(); }
  } else if (pointers.size === 2) {
    wasPinch = true;
    faderDragging = false;
    if (armDragging) { armDragging = false; gearRig.setScrubbing(false); }
    glassesDragging = false;
    pendingTap = null;
    if (dragTargetObj) {
      const [a, b] = [...pointers.values()];
      pinchDist0 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      pinchScale0 = dragTargetObj.getS();
      twist0 = Math.atan2(b.y - a.y, b.x - a.x); rot0 = S.goboRot;
    }
  }
});
outCanvas.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    maxMovePx = Math.max(maxMovePx, Math.hypot(e.clientX - dragX0, e.clientY - dragY0));
    if (glassesDragging) {
      // Drag finger UP to push VR glasses up onto forehead/beanie; DOWN to pull back over eyes
      S.glassesLift = THREE.MathUtils.clamp(glassesStartLift + (glassesStartY - e.clientY) / 140, 0, 1);
      applyVisualSettings();
      return;
    }
    if (armDragging) {
      // Push cartridge LEFT (toward center label) = skip forward; RIGHT = skip back!
      const deltaProg = (armStartX - e.clientX) / 150;
      armCurProg = THREE.MathUtils.clamp(armStartProg + deltaProg, 0, 0.98);
      gearRig.setScrubbing(true, armCurProg);
      toast(`⏩ ${vlogDecks.getTimeLabel(armCurProg)}`, 700);
      return;
    }
    if (faderDragging) {
      // Slide finger UP = louder, DOWN = quieter (full 0..100% travel across ~160 px)
      const deltaVol = ((faderStartY - e.clientY) / 160) * 100;
      S.musicVol = Math.round(THREE.MathUtils.clamp(faderStartVol + deltaVol, 0, 100));
      musicVol.value = String(S.musicVol);
      syncVoiceAudio();
      applyVisualSettings();
      toast(`DECK VOL ${S.musicVol}%`, 700);
      return;
    }
    if (!dragTargetObj) return;
    if (pendingTap && maxMovePx < 14) return;   // wait past tap threshold before dragging turntable
    const rect = outCanvas.getBoundingClientRect();
    const dx = (e.clientX - dragX0) / Math.max(1, rect.width);
    const dy = (e.clientY - dragY0) / Math.max(1, rect.height);
    if (dragTargetObj === GOBO_T) { S.goboX = THREE.MathUtils.clamp(tx0 + dx, -0.2, 1.2); S.goboY = THREE.MathUtils.clamp(ty0 + dy, -0.2, 1.2); return; }
    const spanX = S.format === 'landscape' ? 1.5 : 0.9;
    dragTargetObj.setX(tx0 + dx * spanX);
    dragTargetObj.setY(ty0 - dy * 1.15);
    applyVisualSettings();
  } else if (pointers.size === 2 && dragTargetObj) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    dragTargetObj.setS(pinchScale0 * (d / pinchDist0));
    if (dragTargetObj === GOBO_T) { S.goboRot = rot0 + (Math.atan2(b.y - a.y, b.x - a.x) - twist0); return; }
    applyVisualSettings();
  }
});
const endPtr = e => {
  if (!pointers.delete(e.pointerId)) return;
  if (pointers.size === 0) {
    if (armDragging) {
      armDragging = false;
      gearRig.setScrubbing(false);
      vlogDecks.seekProgress(armCurProg);
      toast(`Needle drop: ${vlogDecks.getTimeLabel(armCurProg)}`, 1400);
    }
    if (!wasPinch && !faderDragging && !glassesDragging && pendingTap && maxMovePx < 14) {
      if (pendingTap === 'start') {
        if (!vlogDecks.powerOn) { toast('Power is OFF — tap power knob', 1800); }
        else if (vlogDecks.decks[0].playing) { vlogDecks.stopDeck(false); toast('■ Deck STOP', 1200); }
        else if (vlogDecks.decks[0].track && gearRig.deck && gearRig.deck.hasVinyl) { vlogDecks.playDeck(0); toast('▶ Deck START', 1200); }
        else { launchSelectedVinylDrop(); }
      } else if (pendingTap === 'power') {
        const on = vlogDecks.togglePower();
        gearRig.setPower(on);
        toast(on ? '⚡ POWER ON' : '⏻ POWER OFF — winding down…', 1800);
      } else if (pendingTap === 'peek') {
        launchSelectedVinylDrop();
      } else if (pendingTap === 'cover') {
        const isBack = gearRig.toggleCoverFlip();
        toast(isBack ? 'Back Cover' : 'Front Cover', 1100);
      } else if (pendingTap === 'platter') {
        if (!vlogDecks.powerOn) toast('Power is OFF — tap power knob', 1600);
        else vlogDecks.togglePlay(0);
      }
    }
    faderDragging = false;
    glassesDragging = false;
    pendingTap = null;
    dragTargetObj = null;
    saveState();
  }
};
outCanvas.addEventListener('pointerup', endPtr);
outCanvas.addEventListener('pointercancel', endPtr);

// ---- Direct-to-Phone-Storage MediaRecorder (exact 24 fps wall-clock frame pacer so duration ALWAYS matches real time!) ----
let recording = false, recorder = null, recChunks = [], recStartT = 0;
let recVideoTrack = null, recNextFrameT = 0;
let cfr = null, cfrFailed = false;   // #1006 WebCodecs recorder (constant 24 fps, proper MP4 header); MediaRecorder only as a fallback

function recElapsed() {
  const s = Math.floor((performance.now() - recStartT) / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function pickMime() {
  for (const m of [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4',
    'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm',
  ]) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

// #962 takes are written to the phone's private storage (OPFS vlog-rec/<take>/) as 2 s chunk files while recording, so a long
// take never sits in RAM and a crash / killed tab keeps all but the last 2 s. The finished file is assembled from those
// chunk files (read from disk, not copied into RAM) for the download. A take without its 'done' marker (crash, or stopped
// while the app was in the background) shows a SAVE TAKE button. Keeps the last 3 takes.
const REC_DIR = 'vlog-rec', REC_KEEP = 3;
let recTake = null, recWrite = Promise.resolve(), recSeq = 0, recMime = '', recRam = null, wakeLock = null;
async function recRoot() { const r = await navigator.storage.getDirectory(); return r.getDirectoryHandle(REC_DIR, { create: true }); }
function takeName(t) {
  const ext = (t.mime && t.mime.includes('mp4')) ? 'mp4' : 'webm';
  return `cyberdirro_vlog_${t.id}.${ext}`;
}
async function takeBlob(dir, mime) {
  const parts = [];
  for await (const [n, h] of dir.entries()) if (h.kind === 'file' && /^c\d+$/.test(n)) parts.push([+n.slice(1), await h.getFile()]);
  parts.sort((x, y) => x[0] - y[0]);
  return new Blob(parts.map(x => x[1]), { type: mime || 'video/webm' });
}
async function takeMeta(dir) { try { return JSON.parse(await (await (await dir.getFileHandle('meta.json')).getFile()).text()); } catch { return null; } }
async function takeMark(dir, meta) { const w = await (await dir.getFileHandle('meta.json', { create: true })).createWritable(); await w.write(JSON.stringify(meta)); await w.close(); }
function download(blob, fname) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = fname; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function saveTake(id) {
  try {
    const root = await recRoot(), dir = await root.getDirectoryHandle(id), meta = (await takeMeta(dir)) || { id, mime: '' };
    if (meta.kind === 'cfr' && !meta.final) {   // app was killed before the file was finished: the MP4 header was never written
      toast('That take was cut off before it was finished and cannot be rebuilt. Removed.', 5000);
      await root.removeEntry(id, { recursive: true }); checkTakes(); return;
    }
    const blob = meta.kind === 'cfr' ? await cfrFile(dir) : await takeBlob(dir, meta.mime);
    if (!blob.size) { toast('That take is empty', 2500); return; }
    download(blob, takeName(meta));
    meta.done = true; await takeMark(dir, meta);
    toast(`Saved ${takeName(meta)} (${(blob.size / 1e6).toFixed(1)} MB) to Downloads`, 4000);
  } catch (e) { toast('Save failed: ' + e.message, 4000); }
  checkTakes();
}
async function cfrFile(dir) {   // #1006 the finished MP4 (assembled once, the pieces removed after)
  try { return await (await dir.getFileHandle('take.mp4')).getFile(); } catch {}
  const f = await assembleTake(dir);
  if (!f) return new Blob([]);
  for await (const [n, h] of dir.entries()) if (h.kind === 'file' && /^w\d+_\d+$/.test(n)) { try { await dir.removeEntry(n); } catch {} }
  return f;
}
async function startCfr() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const id = `${S.format}_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
  recording = true; btnRec.classList.add('recording'); drawer.classList.remove('open');
  recStartT = performance.now();
  try {
    const dir = await (await recRoot()).getDirectoryHandle(id, { create: true });
    const meta = { id, mime: 'video/mp4', kind: 'cfr' };
    await takeMark(dir, meta);
    const c = new CfrRecorder();
    const aStream = recAudioDest ? recAudioDest.stream : micStream;
    const aTrack = aStream ? aStream.getAudioTracks()[0] : null;
    const ok = await c.start({ canvas: outCanvas, audioTrack: aTrack, audioNode: recTapNode, audioCtx, dir, sampleRate: audioCtx ? audioCtx.sampleRate : 48000, onError: m => toast(m, 4000) });
    if (!ok) throw new Error('no H.264 encoder');
    if (!recording) { await c.stop(); return; }   // stopped while starting
    recTake = { id, dir, meta }; cfr = c; recStartT = c.t0;
    lockScreen(true);
    toast(`● Recording ${outCanvas.width}×${outCanvas.height} 24fps MP4${ok.audio ? '' : ' (no sound encoder)'}`, 1500);
  } catch (e) {
    recording = false; btnRec.classList.remove('recording');
    cfrFailed = true; console.warn('cfr', e);
    try { await (await recRoot()).removeEntry(id, { recursive: true }); } catch {}
    toggleRec();   // fall back to MediaRecorder
  }
}
async function finishCfr(c, hidden) {
  const take = recTake;
  try {
    await c.stop();
    if (!take) return;
    take.meta.final = true; await takeMark(take.dir, take.meta);
    recTake = null;
    if (hidden) { toast('Recording stopped (app left). Tap SAVE TAKE to download it.', 5000); checkTakes(); return; }
    const f = await cfrFile(take.dir), fname = takeName(take.meta);
    if (!f.size) { toast('That take is empty', 2500); return; }
    download(f, fname);
    take.meta.done = true; await takeMark(take.dir, take.meta);
    toast(`Saved ${fname} (${(f.size / 1e6).toFixed(1)} MB, ${c.frames} frames = ${(c.frames / 24).toFixed(1)} s) to Downloads`, 5000);
  } catch (e) { toast('Save failed: ' + e.message + ' (tap SAVE TAKE)', 5000); }
  recTake = null; checkTakes();
}
async function checkTakes() {   // SAVE TAKE button for unsaved takes; prune old ones
  let btn = document.getElementById('btnSaveTake');
  try {
    const root = await recRoot(), list = [];
    for await (const [n, h] of root.entries()) if (h.kind === 'directory') list.push([n, await takeMeta(h)]);
    list.sort((x, y) => x[0] < y[0] ? 1 : -1);
    for (const [n] of list.slice(REC_KEEP)) if (!recTake || recTake.id !== n) { try { await root.removeEntry(n, { recursive: true }); } catch {} }
    const open = list.slice(0, REC_KEEP).find(([n, m]) => (!m || !m.done) && (!recTake || recTake.id !== n));
    if (!open) { if (btn) btn.remove(); return; }
    if (!btn) {
      btn = document.createElement('button'); btn.id = 'btnSaveTake';
      btn.style.cssText = 'position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:60;padding:10px 16px;border-radius:20px;border:1px solid #ffb020;background:#1d1608;color:#ffcf6a;font:600 14px system-ui';
      document.body.appendChild(btn);
    }
    btn.textContent = '⬇ SAVE TAKE ' + open[0];
    btn.onclick = () => saveTake(open[0]);
  } catch { if (btn) btn.remove(); }
}
async function lockScreen(on) {
  try {
    if (on && 'wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
    if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch {}
}

function toggleRec(hidden) {
  if (recording) {
    recording = false;
    btnRec.classList.remove('recording');
    if (cfr) { const c = cfr; cfr = null; lockScreen(false); finishCfr(c, hidden === true); return; }
    if (recorder) recorder.vHidden = hidden === true;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    if (recVideoTrack) { try { recVideoTrack.stop(); } catch {} recVideoTrack = null; }
    lockScreen(false);
    return;
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  if (cfrSupported() && !cfrFailed) { startCfr(); return; }
  try {
    const mime = pickMime(); recMime = mime;
    // Use captureStream(0) + manual requestFrame() on a 24.0 fps wall-clock pacer so MediaRecorder
    // never shortens video duration when the phone's GPU dips below 24 fps!
    const vStream = outCanvas.captureStream(0);
    recVideoTrack = vStream.getVideoTracks()[0] || null;
    const tracks = recVideoTrack ? [recVideoTrack] : [...outCanvas.captureStream(24).getVideoTracks()];
    const aStream = recAudioDest ? recAudioDest.stream : micStream;
    if (aStream) tracks.push(...aStream.getAudioTracks());
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const id = `${S.format}_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
    const take = recTake = { id, mime, dir: null, bytes: 0 };
    recSeq = 0; recRam = null;
    recWrite = (async () => {
      try { take.dir = await (await recRoot()).getDirectoryHandle(id, { create: true }); await takeMark(take.dir, { id, mime }); }
      catch { take.dir = null; recRam = []; }   // no OPFS: fall back to RAM as before
    })();
    recorder = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 160_000 } : { videoBitsPerSecond: 6_000_000 });
    recorder.ondataavailable = e => {
      if (!e.data || !e.data.size) return;
      const blob = e.data, n = recSeq++;
      take.bytes += blob.size;
      recWrite = recWrite.then(async () => {
        if (!take.dir) { if (recRam) recRam.push(blob); return; }
        try { const w = await (await take.dir.getFileHandle('c' + String(n).padStart(6, '0'), { create: true })).createWritable(); await w.write(blob); await w.close(); }
        catch (err) { if (!recRam) recRam = []; recRam.push(blob); toast('Storage write failed, keeping the rest in memory', 3000); }
      });
    };
    recorder.onstop = () => {
      const hiddenStop = recorder.vHidden;
      recWrite = recWrite.then(async () => {
        const fname = takeName(take);
        try {
          let blob;
          if (take.dir) {
            blob = await takeBlob(take.dir, mime);
            if (recRam && recRam.length) blob = new Blob([blob, ...recRam], { type: mime || 'video/webm' });
          } else blob = new Blob(recRam || [], { type: mime || 'video/webm' });
          recTake = null;
          if (hiddenStop && take.dir) { toast('Recording stopped (app left). Tap SAVE TAKE to download it.', 5000); checkTakes(); return; }
          download(blob, fname);
          if (take.dir) await takeMark(take.dir, { id: take.id, mime, done: true });
          toast(`Saved ${fname} (${(blob.size / 1e6).toFixed(1)} MB) to Downloads`, 4000);
        } catch (e) { toast('Save failed: ' + e.message + ' (tap SAVE TAKE)', 5000); }
        recTake = null; recRam = null; checkTakes();
      });
    };
    recorder.start(2000);
    lockScreen(true);
    recStartT = performance.now();
    recNextFrameT = recStartT;
    recording = true;
    btnRec.classList.add('recording');
    drawer.classList.remove('open');
    toast(`● Recording ${W}×${H} 24fps`, 1500);
  } catch (e) { toast('Recording error: ' + e.message, 4000); }
}
// #962 leaving the app (screen off, switching apps) stops the camera on Android: stop the take cleanly instead of losing it
document.addEventListener('visibilitychange', () => {
  if (document.hidden && recording) toggleRec(true);
  else if (!document.hidden) checkTakes();
});
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
checkTakes();
btnRec.onclick = () => toggleRec();

// ---- Main Composite Render Loop (24 fps cinema cadence — matches DirroDJ GOPRO 2 & saves M33 GPU/CPU!) ----
const FRAME_MS = 1000 / 24;   // 41.67 ms
let prevT = performance.now(), lastDrawT = 0, fpsSmooth = 24;
function loop(now) {
  requestAnimationFrame(loop);
  if (now - lastDrawT < FRAME_MS - 2.0) return;   // gate 60/120 Hz display down to crisp 24 fps
  const rawDt = Math.max(0.001, (now - lastDrawT) / 1000);
  if (lastDrawT > 0) fpsSmooth = fpsSmooth * 0.85 + Math.min(30, 1 / rawDt) * 0.15;
  lastDrawT = now;
  const dt = Math.min(0.08, (now - prevT) / 1000);
  prevT = now;

  // 1. Live camera video (cover-cropped to WxH, mirrored in selfie mode)
  if (!flipping && camVideo.readyState >= 2 && camVideo.videoWidth) {
    const vw = camVideo.videoWidth, vh = camVideo.videoHeight;
    const k = Math.max(W / vw, H / vh), dw = vw * k, dh = vh * k;
    outCtx.save();
    if (facing === 'user') { outCtx.translate(W, 0); outCtx.scale(-1, 1); }
    outCtx.drawImage(camVideo, (W - dw) / 2, (H - dh) / 2, dw, dh);
    outCtx.restore();
  }

  const motorRate = vlogDecks.stepPhysics(dt);

  // 2. 3D Overlay (Selfie = CYBERDIRRO + VR Glasses via clean 2-pass dissolve so zero X-ray; Rear = Tabletop Gear + Additive Dirrogram HoloScroller)
  if (facing === 'user') {
    stepVisorHud(dt);
    stepTracking(now, dt);
    const avAlpha = S.opacity / 100;
    const wantGlasses = S.glasses || avAlpha <= 0.01;
    const wantDeck = S.selfieDeck && gearRig.ready;
    if (wantDeck) gearRig.step(dt, motorRate, vlogDecks.getProgress());
    gearRig.root.visible = false;
    // Pass 1: Render CYBERDIRRO PLATE 100% solid opaque in 3D, then dissolve cleanly at avAlpha on 2D canvas (zero X-ray mouth sack / eyeballs!)
    if (avAlpha > 0.01) {
      avatarPivot.visible = true;
      glassesPivot.visible = false;
      renderer.render(scene, camera);
      outCtx.save();
      outCtx.globalAlpha = avAlpha;
      outCtx.drawImage(glCanvas, 0, 0, W, H);
      outCtx.restore();
    }
    // Pass 2: Render VR Glasses (+ SELFIE DECK, same pass, no extra render) 100% opaque on top
    if (wantGlasses || wantDeck) {
      avatarPivot.visible = false;
      glassesPivot.visible = wantGlasses;
      gearRig.root.visible = wantDeck;
      renderer.render(scene, camera);
      outCtx.drawImage(glCanvas, 0, 0, W, H);
    }
    avatarPivot.visible = avAlpha > 0.01;
    glassesPivot.visible = wantGlasses;
    gearRig.root.visible = S.selfieDeck;
    if (!recording) setStatus(S.trackMode === 'manual' ? 'MANUAL + MIC' : faceLocked ? '6DOF LOCKED' : (mpReady ? 'SEARCHING FACE…' : 'MIC LIP-SYNC'), faceLocked || S.trackMode === 'manual' ? 'ok' : 'warn');
    else setStatus('REC ' + recElapsed(), 'rec');
    // Update bottom selfie tracking readout (screen-only, never burned into MP4)
    const isVoiceOnly = (S.trackMode === 'manual') || !faceLocked || !mpReady;
    trackBadge.classList.toggle('voice', isVoiceOnly);
    if (S.trackMode === 'manual') trackBadge.textContent = `⚠ VOICE DRIVEN (MANUAL) · ${Math.round(fpsSmooth)} fps`;
    else if (!mpReady) trackBadge.textContent = `⚠ VOICE DRIVEN (LOADING AI…) · ${Math.round(fpsSmooth)} fps`;
    else if (!faceLocked) trackBadge.textContent = `⚠ VOICE DRIVEN (NO FACE LOCK) · ${Math.round(fpsSmooth)} fps`;
    else trackBadge.textContent = `● FACE TRACK 51 · ${Math.round(fpsSmooth)} fps`;
  } else {
    readMicRms(); stepTalk(now);
    const lvl = vlogDecks.readLevel();
    if (S.rearGearOn) gearRig.step(dt, motorRate, vlogDecks.getProgress());
    if (S.rearHoloOn) holo.step(dt, Math.max(lvl, micRms * gateLips() * 0.7));
    // Pass 1: Opaque turntable + album cover + blob shadows (normal alpha)
    if (S.rearGearOn) {
      gearRig.root.visible = true;
      holo.mesh.visible = false;
      renderer.render(scene, camera);
      outCtx.drawImage(glCanvas, 0, 0, W, H);
    }
    // Pass 2: True optical ADDITIVE Dirrogram HoloScroller glow ('lighter') over live phone camera!
    if (S.rearHoloOn) {
      gearRig.root.visible = false;
      holo.mesh.visible = true;
      renderer.render(scene, camera);
      outCtx.save();
      outCtx.globalCompositeOperation = 'lighter';
      outCtx.drawImage(glCanvas, 0, 0, W, H);
      outCtx.restore();
    }
    gearRig.root.visible = S.rearGearOn;
    holo.mesh.visible = S.rearHoloOn;
    if (!recording) setStatus('REAR CAM', 'ok');
    else setStatus('REC ' + recElapsed(), 'rec');
  }

  // 3. Live single-pass Cinema FX (Black Pro-Mist, 35mm Halation, Corner CA, MIAMI Grade, Film Grain)
  if (S.cinePreset && S.cinePreset !== 'off' && S.cineStr > 0) {
    if (goboOn() && goboBuiltKey !== goboKey(now)) buildGobo(now);
    const nx = S.cinePreset === 'noir' ? { gobo: goboOn() ? (gw => ({ x: gw.x, y: gw.y, size: S.goboS, rot: gw.rot, amt: S.goboAmt / 100 * gw.vis }))(goboOnWall()) : null, blinds: S.noirShadow === 'gobo' ? 0 : S.blinds / 100, angle: S.bAng * Math.PI / 180, size: S.bSize / 100, soft: S.bSoft / 100, vig: S.vig / 100, accent: S.accent, face: faceSpot() } : null;
    cinemaFx.apply(outCanvas, outCtx, S.cinePreset, S.cineStr / 100, now * 0.001, nx);
  }

  if (cfr) cfr.tick(now);   // #1006 constant 24 fps encode of the finished frame
  // 4. Push exact 24.0 fps wall-clock frames to MediaRecorder (duplicates current frame if GPU dipped so duration stays 1:1!)
  if (recording && recVideoTrack && typeof recVideoTrack.requestFrame === 'function') {
    let pushed = 0;
    while (recNextFrameT <= now && pushed < 4) {
      recVideoTrack.requestFrame();
      recNextFrameT += FRAME_MS;
      pushed++;
    }
    if (now - recNextFrameT > FRAME_MS * 4) recNextFrameT = now;
  }
}

// ---- UI Wiring ----
startTitle.value = visorTitle.value = S.title;
startHolo.value = holoTitle.value = S.holoText;
startPitch.value = pitchSlider.value = String(S.pitch);
vStartPitch.textContent = vPitch.textContent = fmtPitch(S.pitch);
musicVol.value = String(S.musicVol);
opacitySide.value = opacitySlider.value = String(S.opacity);
gearTiltSlider.value = String(S.gearTilt);
if (S.fillLight) { document.body.classList.add('fill-light'); btnFill.classList.add('active'); }
applyFormat(S.format);
startAvPlateBtn.classList.toggle('active', S.avatar !== 'beanie51');
startAvBeanieBtn.classList.toggle('active', S.avatar === 'beanie51');
avPlateBtn.classList.toggle('active', S.avatar !== 'beanie51');
avBeanieBtn.classList.toggle('active', S.avatar === 'beanie51');

startAvPlateBtn.onclick = avPlateBtn.onclick = () => selectAvatar('plate');
startAvBeanieBtn.onclick = avBeanieBtn.onclick = () => selectAvatar('beanie51');

function setTitle(val) { S.title = val; startTitle.value = val; visorTitle.value = val; saveState(); }
startTitle.oninput = () => setTitle(startTitle.value);
visorTitle.oninput = () => setTitle(visorTitle.value);

function setHoloText(val) { S.holoText = val; startHolo.value = val; holoTitle.value = val; holo.setText(val); saveState(); }
startHolo.oninput = () => setHoloText(startHolo.value);
holoTitle.oninput = () => setHoloText(holoTitle.value);

function setPitchVal(val) { S.pitch = Number(val) || 0; startPitch.value = pitchSlider.value = String(S.pitch); syncVoiceAudio(); saveState(); }
startPitch.oninput = () => setPitchVal(startPitch.value);
pitchSlider.oninput = () => setPitchVal(pitchSlider.value);

musicVol.oninput = () => { S.musicVol = Number(musicVol.value); syncVoiceAudio(); applyVisualSettings(); saveState(); };
monOffBtn.onclick = () => { S.monitor = false; syncVoiceAudio(); saveState(); };
monOnBtn.onclick = () => { S.monitor = true; syncVoiceAudio(); saveState(); toast('Monitor ON — use headphones', 2400); };

startPortBtn.onclick = fmtPortBtn.onclick = () => applyFormat('portrait');
startLandBtn.onclick = fmtLandBtn.onclick = () => applyFormat('landscape');

function setOpacity(v) { S.opacity = Number(v); opacitySide.value = opacitySlider.value = String(S.opacity); applyVisualSettings(); saveState(); }
opacitySide.oninput = () => setOpacity(opacitySide.value);
opacitySlider.oninput = () => setOpacity(opacitySlider.value);

gearTiltSlider.oninput = () => { const v = Number(gearTiltSlider.value); if (inSelfieDeck()) S.sGearTilt = v; else S.gearTilt = v; applyVisualSettings(); saveState(); };
function setSelfieDeck(on) {
  S.selfieDeck = !!on; saveState(); syncCameraModeUI();
  if (facing === 'user') toast(S.selfieDeck ? 'SELFIE DECK ON: drag the deck, tap the sleeve to drop the vinyl' : 'SELFIE DECK OFF', 2000);
}
selfieDeckBtn.onclick = () => setSelfieDeck(!S.selfieDeck);
btnDeckQuick.onclick = () => setSelfieDeck(!S.selfieDeck);
modeAutoBtn.onclick = () => { S.trackMode = 'auto'; applyVisualSettings(); saveState(); toast('6DOF Face Track ON'); };
modeManualBtn.onclick = () => { S.trackMode = 'manual'; applyVisualSettings(); saveState(); toast('Manual Lock + Mic Lip-Sync'); };
glassesOnBtn.onclick = () => { S.glasses = true; applyVisualSettings(); saveState(); };
glassesOffBtn.onclick = () => { S.glasses = false; applyVisualSettings(); saveState(); };
rearGearBtn.onclick = () => { S.rearGearOn = !S.rearGearOn; syncCameraModeUI(); applyVisualSettings(); saveState(); };
rearHoloBtn.onclick = () => { S.rearHoloOn = !S.rearHoloOn; syncCameraModeUI(); applyVisualSettings(); saveState(); };

function syncCinemaUI() {
  fxOffBtn.classList.toggle('active', S.cinePreset === 'off');
  fxMistBtn.classList.toggle('active', S.cinePreset === 'mist');
  fxMiamiBtn.classList.toggle('active', S.cinePreset === 'miami');
  fxHaloBtn.classList.toggle('active', S.cinePreset === 'halation');
  if (fxNoirBtn) fxNoirBtn.classList.toggle('active', S.cinePreset === 'noir');
  const nb = document.getElementById('noirBox'); if (nb) nb.style.display = S.cinePreset === 'noir' ? '' : 'none';
  const sv = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; };
  const si = (id, v) => { const e = document.getElementById(id); if (e) e.value = String(v); };
  si('blindsSlider', S.blinds); sv('vBlinds', S.blinds + '%');
  si('bAngSlider', S.bAng); sv('vBAng', S.bAng + '°');
  si('bSizeSlider', S.bSize); sv('vBSize', S.bSize + '%');
  si('bSoftSlider', S.bSoft); sv('vBSoft', S.bSoft + '%');
  si('vigSlider', S.vig); sv('vVig', S.vig + '%');
  for (const [id, on] of [['accOff', !S.accent], ['accOn', S.accent]]) { const e = document.getElementById(id); if (e) e.classList.toggle('active', on); }
  for (const [id, v] of [['shSlats', 'slats'], ['shGobo', 'gobo'], ['shBoth', 'both']]) { const e = document.getElementById(id); if (e) e.classList.toggle('active', S.noirShadow === v); }
  const gbx = document.getElementById('goboBox'); if (gbx) gbx.style.display = S.noirShadow !== 'slats' ? '' : 'none';
  si('goboSlider', S.goboAmt); sv('vGobo', S.goboAmt + '%');
  for (const k of GOBO_SHAPES) { const e = document.getElementById('gs_' + k); if (e) e.classList.toggle('active', S.goboShape === k); }
  for (const [id, v] of [['gfWall', 'wall'], ['gfScreen', 'screen']]) { const e = document.getElementById(id); if (e) e.classList.toggle('active', (S.goboFollow || 'wall') === v); }
  { const e = document.getElementById('gs_file'); if (e) e.textContent = S.goboFileName ? 'FILE: ' + (S.goboFileName.length > 14 ? S.goboFileName.slice(0, 13) + '…' : S.goboFileName) : 'PICK FILE…'; }
  si('goboSoftSlider', S.goboSoft); sv('vGoboSoft', S.goboSoft + '%');
  if (!goboOn()) goboEdit = false;
  const gm = document.getElementById('goboMove'); if (gm) gm.classList.toggle('active', goboEdit);
  const gd = document.getElementById('btnGoboDone'); if (gd) gd.style.display = goboEdit ? '' : 'none';
  fxStrSlider.value = String(S.cineStr);
  vFxStr.textContent = S.cineStr + '%';
}
syncCinemaUI();
fxOffBtn.onclick = () => { S.cinePreset = 'off'; syncCinemaUI(); saveState(); toast('Cinema FX OFF', 1400); };
fxMistBtn.onclick = () => { S.cinePreset = 'mist'; syncCinemaUI(); saveState(); toast('Black Pro-Mist 1/2 + CA + Grain', 1800); };
fxMiamiBtn.onclick = () => { S.cinePreset = 'miami'; syncCinemaUI(); saveState(); toast('MIAMI Grade + Black Pro-Mist', 1800); };
fxHaloBtn.onclick = () => { S.cinePreset = 'halation'; syncCinemaUI(); saveState(); toast('35mm Club Halation + Mist + CA', 1800); };
fxStrSlider.oninput = () => { S.cineStr = Number(fxStrSlider.value); syncCinemaUI(); saveState(); };
// #1007 NOIR + blinds + real face
if (fxNoirBtn) fxNoirBtn.onclick = () => { S.cinePreset = 'noir'; syncCinemaUI(); saveState(); toast('Film noir + window blinds', 1800); };
for (const [id, key] of [['blindsSlider', 'blinds'], ['bAngSlider', 'bAng'], ['bSizeSlider', 'bSize'], ['bSoftSlider', 'bSoft'], ['vigSlider', 'vig']]) {
  const e = document.getElementById(id); if (e) e.oninput = () => { S[key] = Number(e.value); syncCinemaUI(); saveState(); };
}
for (const [id, v] of [['accOff', false], ['accOn', true]]) { const e = document.getElementById(id); if (e) e.onclick = () => { S.accent = v; syncCinemaUI(); saveState(); }; }
// #1020 gobo
for (const k of ['window']) { const e = document.getElementById('gs_' + k); if (e) e.onclick = () => { S.goboShape = k; syncCinemaUI(); saveState(); toast('Gobo: ' + GOBO_NAMES[k], 1400); }; }
{ const e = document.getElementById('gs_file'), inp = document.getElementById('goboFileInput');
  if (e && inp) {
    e.onclick = () => { if (S.goboShape !== 'file' && goboFile.frames.length) { S.goboShape = 'file'; syncCinemaUI(); saveState(); return; } inp.value = ''; inp.click(); };
    e.oncontextmenu = ev => { ev.preventDefault(); inp.value = ''; inp.click(); };
  }
  if (inp) inp.onchange = async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    try {
      const n = await loadGoboFile(f);
      S.goboShape = 'file'; S.goboFileName = f.name; S.goboFileType = f.type; saveState(); saveGoboFile(f); goboBuiltKey = ''; syncCinemaUI();
      toast(n > 1 ? `Gobo: ${f.name} (${n} frames)` : `Gobo: ${f.name}`, 2000);
    } catch (err) { toast('Could not read that picture: ' + err.message, 3000); }
  };
  const ch = document.getElementById('goboChange'); if (ch && inp) ch.onclick = () => { inp.value = ''; inp.click(); };
}
for (const [id, v] of [['shSlats', 'slats'], ['shGobo', 'gobo'], ['shBoth', 'both']]) { const e = document.getElementById(id); if (e) e.onclick = () => { S.noirShadow = v; syncCinemaUI(); saveState(); }; }
for (const [id, key] of [['goboSlider', 'goboAmt'], ['goboSoftSlider', 'goboSoft']]) { const e = document.getElementById(id); if (e) e.oninput = () => { S[key] = Number(e.value); syncCinemaUI(); saveState(); }; }
{ const e = document.getElementById('goboMove'); if (e) e.onclick = () => { goboEdit = true; drawer.classList.remove('open'); syncCinemaUI(); toast('Drag the gobo, pinch to size, twist to turn', 2400); }; }
{ const e = document.getElementById('goboReset'); if (e) e.onclick = () => { Object.assign(S, { goboX: 0.5, goboY: 0.32, goboS: 0.55, goboRot: 0 }); goboAnchor(); saveState(); toast('Gobo back in the middle', 1400); }; }
{ const e = document.getElementById('btnGoboDone'); if (e) e.onclick = () => { goboEdit = false; goboAnchor(); syncCinemaUI(); saveState(); }; }
for (const [id, v] of [['gfWall', 'wall'], ['gfScreen', 'screen']]) { const e = document.getElementById(id); if (e) e.onclick = () => { S.goboFollow = v; goboAnchor(); syncCinemaUI(); saveState(); toast(v === 'wall' ? 'Gobo stays on the wall when the phone moves' : 'Gobo stays on the screen', 1800); }; }

btnRearTarget.onclick = () => {
  rearDragMode = rearDragMode === 'gear' ? (facing === 'user' ? 'lock' : 'holo') : rearDragMode === 'holo' ? 'lock' : 'gear';
  applyVisualSettings();
  toast(rearDragMode === 'gear' ? 'Drag/Pinch moves Tabletop Gear' : rearDragMode === 'holo' ? 'Drag/Pinch moves HoloScroller' : 'Positions LOCKED', 1600);
};

document.getElementById('btnLoadVinyls').onclick = () => vinylInput.click();
vinylInput.onchange = async () => {
  if (!vinylInput.files || !vinylInput.files.length) return;
  if (vinylsPromise) await vinylsPromise;   // #1003 let the deferred cache restore finish first so it can't replace these
  const n = await vlogDecks.addFiles(vinylInput.files, true);
  vinylInput.value = '';
  if (n && gearRig.ready && vlogDecks.tracks[vlogDecks.selected]) gearRig.showAlbum(vlogDecks.tracks[vlogDecks.selected]);
  toast(n ? `Added ${n} vinyl${n > 1 ? 's' : ''} (${vlogDecks.tracks.length}/4 in rack)` : `Rack has ${vlogDecks.tracks.length}/4 vinyls`, 2400);
};
btnPlayA.onclick = () => {
  if (!vlogDecks.decks[0].track) { launchSelectedVinylDrop(); return; }
  vlogDecks.togglePlay(0);
};
btnHideBar.onclick = () => { rearBarHidden = true; syncCameraModeUI(); };
btnShowBar.onclick = () => { rearBarHidden = false; syncCameraModeUI(); };

btnFill.onclick = () => {
  S.fillLight = !S.fillLight;
  document.body.classList.toggle('fill-light', S.fillLight);
  btnFill.classList.toggle('active', S.fillLight);
  saveState();
  toast(S.fillLight ? 'Screen Fill Light ON' : 'Screen Fill Light OFF', 1400);
};
btnSetup.onclick = () => drawer.classList.toggle('open');
document.getElementById('btnCloseDrawer').onclick = () => drawer.classList.remove('open');
document.getElementById('btnResetPose').onclick = () => {
  S.scale = 1.0; S.offX = 0; S.offY = 0; S.glassesLift = 0;
  S.gearX = 0; S.gearY = -0.22; S.gearScale = 1.05; S.gearTilt = 24;
  S.sGearX = 0; S.sGearY = -0.46; S.sGearScale = 0.8; S.sGearTilt = 30;
  S.holoX = 0; S.holoY = 0.28; S.holoScale = 0.65;
  applyVisualSettings(); saveState();
  toast('All positions & scales reset');
};

// #1003 faster start: the avatar, VR glasses and face tracker (MediaPipe ~16 MB) start downloading the moment the page
// opens, while you're still on the start screen, instead of one after another after START. The turntable and cached
// vinyls wait until the deck is needed (rear cam / SELFIE DECK) or face tracking is up.
let modelsPromise = loadModels().catch(e => { modelsPromise = null; throw e; });
const facePromise = initFaceTracker();

document.getElementById('btnStart').onclick = async () => {
  const btn = document.getElementById('btnStart');
  btn.disabled = true;
  startStatus.textContent = 'Opening selfie camera & mic…';
  try {
    await startMic();
    await openCamera('user');
    startStatus.textContent = 'Loading avatar & VR glasses…';
    if (!modelsPromise) modelsPromise = loadModels();
    await modelsPromise;
    renderVinylBar();
    applyVisualSettings();
    startGate.style.display = 'none';
    requestAnimationFrame(loop);
    gearStarted = true;
    if (deckWanted()) ensureGear();
    else facePromise.finally(() => setTimeout(ensureGear, 1500));   // fetch the deck quietly once the AI is in
    syncCameraModeUI();
  } catch (e) {
    btn.disabled = false;
    startStatus.textContent = 'Error: ' + (e.message || e);
  }
};

// #1004 vlog's own small service worker (scope /vlog/ only): keeps MediaPipe, three.js and the models on the phone
// after the first visit, and keeps the DirroDJ app's big sw.js (about 52 MB precache) away from the vlog page
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(e => console.warn('vlog sw', e));
}
