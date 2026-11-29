import * as THREE from 'three';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { mergeGeometries } from '../vendor/three/utils/BufferGeometryUtils.js';   // #689 cassette reels
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { parseLibrary, addUnsorted, emptyLibrary, attachSideBFiles } from './library.js';   // gemini_neon 2026-11-19: added attachSideBFiles
import { readID3 } from './id3.js';
import { AudioEngine, PITCH_RANGE } from './audio.js';
import { CAL_STEPS as VOICE_CAL_STEPS } from './lipsync.js';   // Gemini_NEON #852 MFCC 15-viseme voice calibration
import { REC, REC7, dimsOf, timeToRadius, radiusToTime, Screen, fitText, drawRecordSide, recordMaterial, setRecordSide, grooveAnisoMap } from './textures.js';
import { setupXR } from './xr.js';
import { setGloveWipe } from './ctlhands.js';   // #846 synchronized 1.5s HOLOHAND <-> GHOST GLOVE wipe
import { makeNeonSign, bakeNeonImpostor, neonGlowTexture, GLOW_E, NEON, upgradeNeon } from './neon.js';
import { LedPlayer, LED } from './ledwall.js';
import { WallFx, LOOP, RP_DEF, MP_DEF, FLOOR_NAMES, FS_PATTERNS, SKY_HY, FX_W, FX_H, PX_DEF, pxSize, OUT_W, OUT_H } from './wallfx.js';   // #439 MANDEL / RETRO-SCENE on the LED wall (and the phones)
import { Avatar, DjCam, CAM_PRESETS, xrPose, demoPose, AV_LAYER } from './director.js';
import { Streamer, SOURCES as STREAM_SRC, streamKey, STUDIO_MODES } from './stream.js';
import { onRelayFallback } from './net-link.js';   // #467 note on the tablet when a handshake falls back to ntfy.sh   // #380 STUDIO_MODES
import { KEY_LABEL } from './keycol.js';   // #347 key colour names   // #331 LIVE STREAM (Twitch)
import { GoPro, ZOOMS as GOPRO_ZOOMS } from './gopro.js';
import { Eyewear, EYEWEAR_STYLES } from './eyewear.js';   // #806 standalone grabbable eyewear (VR / AR glasses)
import { RealDepth } from './realdepth.js';
import { solveCamFit, CAL_TARGETS, QUICK_TARGETS } from './camfit.js';   // #415 HEADSET CAM auto fit   // #413 depth-camera-correct occlusion
import { Laser, PATTERNS as LASER_PATS, PAT_LABEL as LASER_PL, COLOURS as LASER_COLS, COL_LABEL as LASER_CL } from './laser.js';   // #406 laser head prop   // #337 movable camera for SHOW / AVACAM
import { TwitchChat, ChatPanel, drawChat, chatChannel, chatToken } from './chat.js';   // #340/#869 Twitch chat + VR reply
import { WhiteBoard, makeBoardTools } from './whiteboard.js';   // #395 the whiteboard, markers and duster
import { InkLabel } from './inklabel.js';   // #394 milk crate labels
import { makeSleeves } from './sleeves.js';   // #347 PHONE CAM forearm sleeves
import { Portals, GRADE0, HOLO_ORDER, SHAPE_OF, TYPES, TYPE_LABEL, TYPE_HINT, typeOf, shapeKey, shapesFor, kindOfTS, SHAPE_LABEL, HMIN as P_HMIN, HMAX as P_HMAX, RAIN_ORDER, MAX_PORTALS } from './portal.js';
import { MasterRec } from './recmaster.js';   // #598 REC MASTER: the clean master to a WAV file
import { GoProRec } from './goprorec.js';   // #795 GOPRO 2 Selfie Recorder (720p30 H.264 + master audio -> OPFS .mp4)
import { CyberCinematics, MIST_LEVELS, MIST_PRESETS, DOF_MODES, MOTE_MODES, PANO_ROTS, PANO_GRADES, PANO_AUTO_MODES, TARGETS } from './cinematics.js';
import { RoomSnap, SNAP_IN, SNAP_OUT } from './roomsnap.js';
import { NightLook } from './night.js';   // #612 NIGHT LOOK   // #592 Space Setup planes for portal frames   // #345 mirror portal: a real-world window, cut into FacetWall (or any glb room later); #346 up to 6, any rectangle
import { FacetWall, WALL_DEF, WALL_LIM } from './facetwall.js';   // #345 faceted backdrop (fractal or VIDEOWALL content) in front of the DJ booth
import { Beat } from './beat.js';   // #346 bass onsets on the master for the wall's BEAT
import { DirroHost, initRelayFromUrl, fanUrl, relayUrl, roomKey, WALL_SRC, WALL_LABEL, WALL_COLS } from './dirro-host.js';   // #427 DIRROGRAM: the show to the audience phones
import qrcode from '../vendor/qrcode/qrcode.mjs';   // #427 the room's QR (MIT, Kazuhiko Arase)
import { RobotAvatar } from './robot.js';
import { RobotAvatar2, ROBOT_GLB } from './robot2.js';
import { applyNeon } from './neonenv.js';   // #355 NEON CHROME   // #245 the licensed AvatarRobot (EntroPi Games)
import { Scroller, drawBitText, bitWidth, glyph, isEmoji, cleanText, FONT_OK, EMOJI as BIT_EMOJI, KEY_ROWS, listPressings, savePressing, deletePressing, readLabel, readPic, labelFrom, blankWav } from './tools.js';
import { discogsToken, setDiscogsToken, initDiscogsToken, splitQuery, searchArt, releaseImages, guessSlots, imageBlob, artThumb } from './artfetch.js';   // #393 FETCH ART
import { DeckVideo, VIDEO_EXT, vvKey, baseName, deckGains } from './videovinyl.js';
import { glowMaterial, setGlowMode, makeBlob, placeBlob } from './fakelight.js';
import { loadDeckTemplate, makeGlbDeck, GLB_CREDIT, applyGSAA } from './deck-glb.js';
import { instanceDecks, HIDE_LAYER } from './deck-inst.js';
import { MovieProps, holoLibrary, SURF_SLOTS, PLATE_BUILTIN, COLORS, PRESETS, NEON_FONTS, FOG_COLORS, MATTES, GRAFF_BUILTIN, DECAL_GROUND, DECAL_WALL, GRAFF_TINTS, removeFile } from './movieprops.js';   // #478 VJ TOOLS > MOVIE PROPS
import { FX, USER_LAYER } from './fx.js';
import { makeRgbdGrab } from './rgbdgrab.js';   // #520 GRAB RGB-D for DirroComics (asked from the VJ desk)   // #379 VISUALS > FX: FLOAT and WATER
import * as store from './storage.js';
import * as loopDb from './loopbank.js';   // #470 loop slots and banks in private storage
import { EnvLight } from './env.js';
import { Skybox, detectLayout, leftEyeCanvas, brightestDir, savePano, loadPano, openPanoVideo, closePanoVideo } from './skybox.js';
import { SkyDome, SKY_WORLDS, SKY_CYCLES, SKY_GRADES, SKY_GROUNDS, SKY_SPEEDS } from './skydome.js';
import { SkyTraffic } from './traffic.js';
import * as media from './medialib.js';
import { makePerfCap } from './perfcap.js';
import { Stage, FlightCase } from './layout.js';
import { loadCaseKit } from './flightcase.js';
import { FACTORY_TAPES } from './acid-tapes.js';   // #619 DIRROACID micro-cassettes
import { setRecordTexSize, setGrooveK } from './textures.js';
import {
  initMaterials, MAT, tabletBodyMat, TABLET_T, makeDeck, makeButton, makeMixer, makeCrate, makeMilkCrate, loadMilkCrate, loadMilkCrateBaked, upgradeMilkCrate, loadRecordCrateBaked, upgradeRecordCrate, loadMixerParts, initKTX2, loadBaked, MILK_CREDIT, Record3D, armYawForRadius,
  DECK, MIX, CRATE, MILK, W33, ARM, LID, padCull,
} from './models.js';

const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);
const CAMERA_ROLE = params.get('role') === 'camera';   // #161: this page is the spectator phone (spectator.html sends it here)
// start-screen settings, remembered per browser
const SETTINGS_DEFAULT = { needleLift: 7, source: 'pc', xml: 'rekordbox.xml', hands: '3d', glow: 'add', shadows: 'blob', env: 'studio', envMix: 50, micDevice: '', micEcho: false, micRoute: 'app',
  deckModel: 'classic', recWeight: '180', slipmat: 'slick', pll: false, ttWorkflow: 'original', dome3d: false, spect: 'on', sky: 'off', arRefl: 60, occlusion: false, roomHits: true,   // #411 (#415 occlusion off by default: owner prefers seeing the beams in DOME scenes)
  skyH: 1.5, skyTurn: 0, skyType: 'auto', skyKey: 'on', skyFile: '', skyMedia: '' };   // turntable physics (#120)
const settings = (() => { try { return { ...SETTINGS_DEFAULT, ...JSON.parse(localStorage.getItem('vire.settings') || '{}') }; } catch { return { ...SETTINGS_DEFAULT }; } })();
if (params.get('xml')) { settings.source = 'pc'; settings.xml = params.get('xml'); }
if (settings.env === 'camera') settings.env = 'studio'; // camera snapshots removed (CLAUDE.md #39)
// #114: Recording-friendly mode removed (always 90 Hz, 'interactive' audio); the owner records with the Quest
// recorder's mic off, so the voice goes through the mixer; wired headphones, so no echo cancelling by default
if (!settings.mig503) { settings.pieces = { ...(settings.pieces || {}), neon: false }; settings.mig503 = 1; saveSettings(); }   // #503 neon logo off by default (owner); NEON on the pieces list brings it back
if (!settings.mig114) { delete settings.perf; settings.micRoute = 'app'; settings.micEcho = false; settings.mig114 = 1; saveSettings(); }
let dirro = null, dirroRoomT = 0, smsPg = 0;
const dirroMark = { want: '', t0: 0, prev: {} };   // #438 MARK LEFT / RIGHT: the next trigger press records the controller tip   // #435 smsPg: HOLOSMS page   // #427 DirroHost, set up at the end of start-up
let spect = null, spectErrShown = false;   // #158 spectator host (declared early: drawMixScreen reads it, #164)
function saveSettings() { try { localStorage.setItem('vire.settings', JSON.stringify(settings)); } catch {} }
const isVReal = () => settings.ttWorkflow === 'vreal';
function setTtWorkflow(mode) {
  settings.ttWorkflow = mode === 'vreal' ? 'vreal' : 'original';
  saveSettings();
  if (typeof sendPhysics === 'function') sendPhysics();
  toast(isVReal() ? 'DECK MODE: VREAL (Vinyl Reality handling)' : 'DECK MODE: ORIGINAL (SL-1200 physics)', 2200);
  if (typeof drawMixScreen === 'function') drawMixScreen();
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let mprops = null;   // #478 MOVIE PROPS: puddles, rain, fog, GLBs, neon signs, graffiti
let cine = null, cineLastTex = null;   // CyberCinematics: Black Pro-Mist, Macro DoF, Dust Motes, Anjuna Pano Evolve
let fx = null;   // #379 FLOAT / WATER (made next to the XR setup, once everything it looks at exists)
const DECK_NAMES = ['A', 'B'];

// ------------------------------------------------------------------ renderer / scene
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
if (CAMERA_ROLE) { renderer.setPixelRatio(1); renderer.shadowMap.enabled = false; }   // #161: phone GPU
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const BG = new THREE.Color(0x0b0d12);
scene.background = BG;
const envLight = new EnvLight(renderer, scene, 1.0);   // environment carries the ambient light now (#82)

const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.05, 30); // tighter range = better depth precision in XR
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.12;
controls.minDistance = 0.25; controls.maxDistance = 4;
controls.maxPolarAngle = Math.PI * 0.49;

initMaterials();
const rig = new THREE.Group(); scene.add(rig);
const room = new THREE.Group(); rig.add(room); // hidden in passthrough

// Lights (owner, #82): environment-driven. The studio room / the owner's chosen image (scene.environment) gives
// the ambient light and reflections; one soft key from above remains for shape (and shadows outside
// Recording-friendly mode). The hemisphere fill and the blue/purple accent point lights are gone: every
// punctual light is a per-pixel cost on every lit material. Remaining punctual lights: key + the two
// decks' target-lamp spots.
const key = new THREE.DirectionalLight(0xffffff, 1.0);
key.position.set(0.4, 2.6, 1.2); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = -1.2; key.shadow.camera.right = 1.5;
key.shadow.camera.top = 1; key.shadow.camera.bottom = -1; key.shadow.bias = -0.0004;
rig.add(key); rig.add(key.target); key.target.position.set(0.1, 0.9, 0);
const KEY_POS = key.position.clone();
// #182 grounded panorama skybox (skybox.js). Centred where the DJ stands: the XR origin, which is rig (0.05, 0, 0.62)
// because the rig is moved by (-0.05, 0, -0.62) in the headset. With real-time shadows a shadow-only floor
// catches the gear's shadows on the panorama's floor (the studio floor is hidden then).
const skybox = new Skybox(renderer); skybox.set3D(settings.dome3d === true);   /* #756 DOME 3D / 2D (default 2D: the left eye for both) */ rig.add(skybox.group); skybox.group.position.x = 0.05; skybox.group.position.z = 0.62;
const skydome = !CAMERA_ROLE ? new SkyDome(renderer) : null;   // #859 Generative Atmospheric & Blade Runner SkyDomes
const traffic = !CAMERA_ROLE ? new SkyTraffic(rig) : null;     // #861 MOVIE PROPS > SKY TRAFFIC (laser A->B space-car lanes)
function activateSkyDome(on = true, worldId = null) {
  if (!skydome) return;
  if (on) {
    closeSkyVideo();
    if (worldId) skydome.setWorld(worldId);
    skydome.active = true;
    skybox.setGenerative(skydome.texture, skydome.w, skydome.h);
    skybox.setHeight(settings.skyH);
    dome.on = true; dome.eac = false; saveDome();
    setBackdrop('dome');
    applySky(); domeLightTick(); drawMixScreen();
  } else {
    skydome.active = false;
    dome.on = false; saveDome(); applySky(); drawMixScreen();
  }
}
// #346 DOME (PORTALS SETUP): the same grounded sky, shown even in passthrough and with any light setting, sized 3-20 m
const dome = (() => { let s = null; try { s = JSON.parse(localStorage.getItem('vire.dome') || 'null'); } catch {} return { on: !!(s && s.on), r: Math.min(20, Math.max(3, (s && s.r) || 10)), turn: Math.min(359, Math.max(0, (s && s.turn) || 0)), ev: Math.min(1, Math.max(-3, +(s && s.ev) || 0)), gam: Math.min(2, Math.max(0.5, +(s && s.gam) || 1)), sharp: Math.min(1, Math.max(0, +(s && s.sharp) || 0)), eac: !!(s && s.eac), grade: (s && (s.grade === 'miami' || s.grade === 'tealorange')) ? s.grade : 'off' }; })();   // #638 gam: DOME GAMMA   // #853 sharp: DOME SHARP CAS   // #404 ev: DOME EXPOSURE   // #389 turn   // #797 eac: YouTube 3x2 EAC   // #871 grade: off / miami / tealorange
skybox.setColorGrade(dome.grade);
skybox.setSharp(dome.sharp);
const skyShadow = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ opacity: 0.4, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
skyShadow.rotation.x = -Math.PI / 2; skyShadow.position.y = 0.001; skyShadow.receiveShadow = true; skyShadow.visible = false; skyShadow.raycast = () => {};
rig.add(skyShadow);
let skyKeyLight = null;   // brightest direction + colour of the chosen image (for the key light)
let skyAvg = null;   // #347 its average colour (display values 0..1): PHONE CAM LIGHT MATCH re-tints the DJ toward it
function panoAvg(src) {
  try { const c = document.createElement('canvas'); c.width = 32; c.height = 16; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, 32, 16);
    const px = g.getImageData(0, 0, 32, 16).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < px.length; i += 4) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; }
    const n = px.length / 4 * 255; return [r / n, gg / n, b / n]; } catch { return null; }
}

// floor
const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.MeshStandardMaterial({ color: 0x0d0f15, roughness: 0.85, metalness: 0.1 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; room.add(floor);

// Gear (CLAUDE.md #38): each turntable, the mixer and the crate is its own movable object in rig space.
// Two resizable flight cases act as plinths; gear rests on whichever case is under it.
const DECK_X = MIX.W / 2 + DECK.W / 2 + 0.012;
let deckModel = 'procedural';
window.__vireStage = 'modules loaded; loading turntable GLB';
try { await loadDeckTemplate('models/turntable.glb'); deckModel = 'glb'; } catch (e) { console.warn('Deck GLB not loaded, using procedural decks', e); }
const deckGroups = deckModel === 'glb' ? [makeGlbDeck('A'), makeGlbDeck('B')] : [makeDeck('A'), makeDeck('B')];
// #253 (owner, like the SL-1210MK7): an X2 button past the far (-) end of the pitch fader switches the range between
// +-8 % and +-16 %; its blue LED is on at +-16 %
deckGroups.forEach((g, gi) => {
  const u = g.userData, t = u.pitchTravel; if (u.x2) return;   // the GLB deck builds its own (a 33-style cap)
  const b = makeButton(0.016, 0.01, 0x3aa0ff, 'X2'); b.position.set(t.x, u.zeroLED.position.y - 0.001, t.z0 - 0.032); g.add(b);
  b.userData.mesh.userData.control = { deck: gi ? 'B' : 'A', id: 'x2' }; u.x2 = b;
});
deckGroups.forEach((d, i) => {
  rig.add(d);
  const k = i ? 'deckB' : 'deckA';
  d.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true;
    if (o.userData.control || o.userData.platterOf) return;
    // grab the body sides / feet to move a deck (never the top plate, where the controls are)
    const glbBody = /^polySurface20|^polySurface[2789]_foot|^polySurface[2789]_metal/.test(o.name);
    if (glbBody || (deckModel !== 'glb' && (o.material === MAT.black || o.material === MAT.alu))) o.userData.move = k;
  });
});
window.__vireStage = 'loading mixer parts';
try { await loadMixerParts('models/mixer_parts.glb'); } catch (e) { console.warn('mixer parts GLB not loaded, using procedural buttons/knobs/caps', e); }   // #134
window.__vireStage = 'building mixer';
const deckInst = deckModel === 'glb' ? instanceDecks(deckGroups[0], deckGroups[1], scene) : null;   // #154: one draw for each part both decks share
const mixer = makeMixer(); rig.add(mixer);
mixer.traverse(o => { if (o.isMesh && !o.userData.control && o.material === MAT.black) o.userData.move = 'mixer'; });

const crate = makeCrate();
const crateRig = new THREE.Group(); rig.add(crateRig);
crate.position.set(0, 0, 0); crateRig.add(crate);
crate.traverse(o => { if (o.isMesh && !o.userData.crateSleeves && !o.userData.crateScreen && !o.userData.lid) o.userData.move = 'crate'; });

// ---- crate lid on hinges (owner, 26 Sep). Grab the handle (on top when shut) or the lid's free edge and
// swing it; let go and it falls the way its weight takes it: past LID.BAL (just forward of upright) it
// drops shut, behind that it falls back onto its open stop. Desktop: click the lid to open/close it,
// drag up/down to swing it. While it's shut the records can't be flipped or pulled and the selected
// record sinks back into its sleeve. State survives reloads (localStorage 'vire.crateLid').
const lidSt = { a: LID.OPEN, v: 0, mode: null, goal: 'open', t: 0, from: 0, wasOpen: true };
try {   // saved as 'open', 'closed' or a resting angle in radians (#86)
  const v = localStorage.getItem('vire.crateLid'), n = parseFloat(v);
  if (v === 'closed') { lidSt.a = LID.CLOSED; lidSt.goal = 'closed'; }
  else if (Number.isFinite(n)) { lidSt.a = clamp(n, LID.OPEN, LID.CLOSED); lidSt.goal = null; }
  lidSt.wasOpen = lidSt.a < 0.3 && lidSt.goal !== 'closed';
} catch (e) {}
crate.userData.lid.rotation.x = lidSt.a;
function crateLidOpen() { return lidSt.a < 0.3 && lidSt.goal !== 'closed'; }
function lidAngleOf(worldP) { // hinge-relative angle of a point, in the crate's y-z plane
  const l = crate.worldToLocal(_lidV.copy(worldP));
  return Math.atan2(l.z - LID.PIVOT.z, l.y - LID.PIVOT.y);
}
const _lidV = new THREE.Vector3();
function lidGrab() { lidSt.mode = 'hand'; lidSt.goal = null; lidSt.v = 0; }
function lidSet(a) { lidSt.a = clamp(a, LID.OPEN, LID.CLOSED); }
// Let go (owner, #86): a friction hinge. Within 20 deg of shut it drops closed; opened past 100 deg it falls back
// onto its open stop (~114 deg); anywhere in between it stays exactly where it was left.
const LID_SNAP_SHUT = LID.CLOSED - 20 * Math.PI / 180, LID_SNAP_OPEN = LID.CLOSED - 100 * Math.PI / 180;
function lidRelease() {
  lidSt.v = 0;
  if (lidSt.a > LID_SNAP_SHUT) { lidSt.mode = 'fall'; lidSt.goal = 'closed'; }
  else if (lidSt.a < LID_SNAP_OPEN) { lidSt.mode = 'fall'; lidSt.goal = 'open'; }
  else { lidSt.mode = null; lidSt.goal = null; saveLid(); }
}
function saveLid() { try { localStorage.setItem('vire.crateLid', lidSt.goal === 'closed' ? 'closed' : lidSt.goal === 'open' ? 'open' : lidSt.a.toFixed(3)); } catch (e) {} }
function lidShut() { return !lidSt.mode && lidSt.a >= LID.CLOSED - 0.01; }
function lidToggle() {
  const shut = lidSt.goal === 'closed' || (lidSt.goal === null && lidSt.a > LID.BAL);
  lidSt.goal = shut ? 'open' : 'closed'; lidSt.mode = 'ease'; lidSt.from = lidSt.a; lidSt.t = 0;
}
function stepLid(dt) {
  const L = lidSt;
  if (L.mode === 'ease') {            // lifted and lowered by hand: smooth, ~0.8 s end to end
    const to = L.goal === 'closed' ? LID.CLOSED : LID.OPEN;
    L.t = Math.min(1, L.t + dt / (0.8 * Math.abs(to - L.from) / (LID.CLOSED - LID.OPEN) + 0.15));
    const k = L.t * L.t * (3 - 2 * L.t); L.a = L.from + (to - L.from) * k;
    if (L.t >= 1) { L.mode = null; saveLid(); }
  } else if (L.mode === 'fall') {     // let go: gravity about the hinge, small bounce on the stop
    const to = L.goal === 'closed' ? LID.CLOSED : LID.OPEN, dir = L.goal === 'closed' ? 1 : -1;
    L.v += dir * 7 * (Math.abs(Math.sin(L.a - LID.BAL)) + 0.25) * dt; L.a += L.v * dt;
    if (dir * (L.a - to) >= 0) {
      L.a = to;
      if (Math.abs(L.v) > 0.8) L.v = -L.v * 0.18; else { L.v = 0; L.mode = null; saveLid(); }
    }
  }
  crate.userData.lid.rotation.x = L.a;
  const open = crateLidOpen();
  if (open !== L.wasOpen) {
    L.wasOpen = open; layoutSleeves();
  }
}
// XR direct touch: the handle's grip bar, or anywhere along the lid's free edge
function lidGrabTest(P) {
  const lid = crate.userData.lid, h = crate.userData.lidHandle;
  const l = lid.worldToLocal(_lidV.copy(P));
  if (Math.abs(l.x) < h.x + 0.02 && Math.hypot(l.y - h.y, l.z - h.z) < 0.035) return 'handle';
  const top = LID.Y0 + LID.LL;
  return (Math.abs(l.x) < CRATE.W / 2 + 0.02 && l.y > top - 0.045 && l.y < top + 0.03 && l.z > -LID.T - 0.03 && l.z < 0.02) ? 'edge' : null;
}

// spare crate for records mid-set (CLAUDE.md #61): the owner's "Plastic Crate 02" GLB in black,
// or a procedural green milk crate if the model is missing
// (#68: owner chose the built-in green milk crate over the plastic crate GLB; loadMilkCrate() is kept but unused)
const milk = makeMilkCrate();
rig.add(milk);
milk.traverse(o => { if (o.isMesh) o.userData.move = 'milk'; });
// #394 (owner) every milk crate has a weather-beaten paper label on both long sides (one label, shown twice), to write on
// with a whiteboard marker; the playlist crate gets the playlist's name scrawled on it. Kept per crate ('vire.milkLabel.<key>').
function attachMilkLabel(m, key) {
  let h = 7; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const lb = new InkLabel(0.21, 0.08, { key: CAMERA_ROLE ? null : key, seed: h + 3 });
  for (const sd of [1, -1]) { const p = lb.addPlane(m, new THREE.Vector3(sd * (MILK.W / 2 + 0.004), MILK.H - 0.058, 0), sd * Math.PI / 2); p.userData.move = key; }
  m.userData.label = lb; return lb;
}
attachMilkLabel(milk, 'milk');
function milkLabels() { const out = []; for (const m of milks()) if (m.userData.label) out.push(m.userData.label); return out; }
// More milk crates (owner, #88): spawned from the crate icon on the lid screen, up to 6 in all. Keys milk2..milk6
// are ordinary stage items (saved with the layout); which ones exist is kept in 'vire.milkKeys'. Tossing an
// extra crate away (thrown or dragged more than 3 m from the decks) deletes it with its records.
const MILK_MAX = 6, MILK_FAR = 3.0;   // desktop drag-away distance from the decks (thrown: see releaseMilk, #200)
const extraMilk = {};
function newMilk(key) { const m = makeMilkCrate(); m.userData.key = key; rig.add(m); m.traverse(o => { if (o.isMesh) o.userData.move = key; }); attachMilkLabel(m, key); extraMilk[key] = m; return m; }   // #394 label
try { for (const k of JSON.parse(localStorage.getItem('vire.milkKeys') || '[]')) if (/^milk[2-6]$/.test(k)) newMilk(k); } catch (e) {}
milk.userData.key = 'milk';
function milks() { return [milk, ...Object.values(extraMilk)].filter(m => m.parent); }   // #248 a switched-off first crate is out of the scene
// #235 stage pieces the DJ can switch off to save work (TOOLS: LED wall and neon sign in VJ TOOLS, the first milk
// crate in DJ TOOLS). Off = hidden, not hit by rays or hands, no shadow blob, nothing lands on it, and its per-frame
// work stops (LED videos / camera / scroller, neon flicker). It keeps its place in the saved layout.
function pieceObj(k) { return k === 'neon' ? neon : milk; }
function pieceOn(k) { return !(settings.pieces && settings.pieces[k] === false); }
function applyPiece(k) {
  const o = pieceObj(k), on = pieceOn(k); if (!o) return;
  o.visible = on;
  o.traverse(m => {
    if (!m.isMesh && !m.isSprite && !m.isPoints && !m.isLine) return;
    if (!on && !m.userData.pieceOff) { m.userData.pieceOff = Object.prototype.hasOwnProperty.call(m, 'raycast') ? { own: m.raycast } : { own: null }; m.raycast = () => {}; }
    else if (on && m.userData.pieceOff) { const r = m.userData.pieceOff.own; if (r) m.raycast = r; else delete m.raycast; delete m.userData.pieceOff; }
  });
  // #248 (owner): a switched-off milk crate leaves the scene altogether, so nothing at all can bump into it, land in
  // it or carry it along (it was only hidden); it comes back to the same spot when switched on
  if (k === 'milk') {
    if (!on && o.parent) { o.userData.homeParent = o.parent; o.parent.remove(o); }
    else if (on && !o.parent && o.userData.homeParent) o.userData.homeParent.add(o);
  }
}
function setPiece(k, on) { settings.pieces = { ...(settings.pieces || {}), [k]: on }; saveSettings(); applyPiece(k); drawMixScreen(); }
// #124: Blender-baked crate body; crates already in the scene switch over when it arrives, the procedural body stays
// if the file is missing
initKTX2(renderer);   // #132
loadRecordCrateBaked('models/record_crate.glb').then(() => upgradeRecordCrate(crate))   // #127
  .catch(e => console.warn('record crate GLB not loaded, keeping the procedural crate', e));
Promise.resolve()   // #192: the cut-out crate (models.js) replaces the baked GLB; loadMilkCrateBaked / upgradeMilkCrate kept for a switch back
  .catch(e => console.warn('milk crate GLB not loaded, keeping the procedural crate', e));
function milkOf(o) { const all = milks(); while (o) { if (all.includes(o)) return o; o = o.parent; } return null; }
// neon sign prop (CLAUDE.md #80): moves like the gear; two hands on the two centre bars resize it; its size is
// kept in localStorage 'vire.neonScale'
const neon = makeNeonSign();
rig.add(neon);
neon.traverse(o => { if (o.isMesh) o.userData.move = 'neon'; });
bakeNeonImpostor(renderer, neon);   // far LOD image (CLAUDE.md #83)
upgradeNeon(neon, loadBaked).then(() => { if (!renderer.xr.isPresenting) bakeNeonImpostor(renderer, neon); }).catch(e => console.warn('neon GLB not loaded, keeping the procedural sign', e));   // #133; #144 far image re-baked from the glass sign

// ---- fake light (owner, #96; fakelight.js): the neon's glow on the wall behind it and blob shadows, instead of
// real lights and shadow maps. Both are switched on the start screen (Neon wall glow, Shadows).
const WALL_Z = -0.6;   // studio back wall (rig z) for full VR and desktop; in passthrough your real wall is used
const studioWall = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshStandardMaterial({ color: 0x17171b, roughness: 0.95, metalness: 0 }));
studioWall.position.set(0, 1.7, WALL_Z); studioWall.receiveShadow = true; studioWall.raycast = () => {}; studioWall.visible = false; room.add(studioWall);   // #850 removed flat gray studio back wall so movie props stay visible
const glowMat = glowMaterial(neonGlowTexture());
const wallGlow = new THREE.Mesh(new THREE.PlaneGeometry(2 * GLOW_E, 2 * GLOW_E), glowMat);
wallGlow.renderOrder = 2; wallGlow.raycast = () => {}; neon.add(wallGlow);
let arMode = false;
const GLOW_BACK = 0.05;   // passthrough: the glow lands 5 cm behind the tubes, so hang the sign ~5 cm off your real wall
function stepWallGlow() {
  studioWall.visible = false;   // #850 keep flat gray wall hidden in Desktop, Full VR, and Passthrough
  if (settings.glow === 'off') { wallGlow.visible = false; return; }
  const s = neon.scale.x; let d;   // tubes-to-wall distance, metres
  if (arMode) d = GLOW_BACK;
  else {   // full VR / desktop: the glow lands on the studio wall when the sign faces it from up to 60 cm away
    const yaw = Math.atan2(Math.sin(neon.rotation.y), Math.cos(neon.rotation.y));
    d = neon.position.z + 0.03 * s - WALL_Z;
    if (Math.abs(yaw) > 0.6 || d < 0 || d > 0.6) { wallGlow.visible = false; return; }
  }
  wallGlow.visible = true;
  wallGlow.position.z = 0.03 - d / s;                 // neon-local units (the group is scaled)
  wallGlow.scale.setScalar(1 + d * 1.2);              // further from the wall = wider, softer (#98: spread less)
  glowMat.uniforms.uI.value = (neon.userData.level ?? 1) * 0.5 / (1 + (d / 0.12) ** 2);   // #98: tighter, deeper-red texture; was 0.75 with the wide one   // and dimmer; flickers with the tubes
}
// blob shadows: one soft quad under each piece of gear, crate and flight case (rig space) and under records in
// the air or lying about (scene space). Each lands on the highest known surface under it: floor, flight case,
// record crate or milk crate. Above an unknown surface (a real table in passthrough) it fades out by 35 cm.
const blobs = new Map(), _bp = new THREE.Vector3();
function blobFor(key, kind, parent) { let b = blobs.get(key); if (!b) { b = makeBlob(kind); parent.add(b); blobs.set(key, b); } return b; }
function supportUnderItem(key, x, z, bottom) {
  let y = 0; const c = stage.caseTopAt(x, z, key); if (c.key && c.y <= bottom + 0.02) y = Math.max(y, c.y);
  for (const [k2, it] of Object.entries(stage.items)) {
    if (k2 === key || !/^(crate|milk\d?)$/.test(k2) || !it.obj.visible) continue;   // #235 switched off
    const o = it.obj, rc = k2 === 'crate', H = rc ? CRATE.H : MILK.H, W = rc ? CRATE.W : MILK.W, D = rc ? CRATE.D : MILK.D;
    const dx = x - o.position.x, dz = z - o.position.z, cs = Math.cos(o.rotation.y), sn = Math.sin(o.rotation.y);
    const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
    if (Math.abs(lx) < W / 2 && Math.abs(lz) < D / 2) { const top = o.position.y + H; if (top <= bottom + 0.02) y = Math.max(y, top); }
  }
  return y;
}
// #142 (owner): the record crate and the milk crates have a solid underside. While one is carried it can't sink
// into what is below it (floor, flight case, another crate, a turntable or the mixer): its bottom stays on the
// highest top under its footprint, so crates stack instead of cutting through. Let go within 6 cm above such a
// top and it settles onto it. Footprints are oriented rectangles in rig space (SAT test), 1 cm inset so crates can
// stand snugly side by side without climbing onto each other.
const STACK_KEYS = /^(crate|milk\d?)$/;
function localBoxOf(o) {   // gear (decks, mixer): the object's own-frame bounding box, measured once
  if (o.userData.__lbox) return o.userData.__lbox;
  o.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), b = new THREE.Box3(), bb = new THREE.Box3(), M = new THREE.Matrix4();
  o.traverseVisible(m => {
    if (!m.isMesh || !m.geometry || m.isInstancedMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material]; if (mats.every(x => x && x.visible === false)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    b.union(bb.copy(m.geometry.boundingBox).applyMatrix4(M.multiplyMatrices(inv, m.matrixWorld)));
  });
  return (o.userData.__lbox = b);
}
function footprint(o, W, D, cx = 0, cz = 0) {   // oriented rectangle of object o (rig space)
  const c = Math.cos(o.rotation.y), sn = Math.sin(o.rotation.y);
  return { x: o.position.x + cx * c + cz * sn, z: o.position.z - cx * sn + cz * c, ux: [c, -sn], uz: [sn, c], hw: W / 2, hd: D / 2 };
}
function rectsOverlap(a, b) {
  const proj = (r, ax) => r.hw * Math.abs(r.ux[0] * ax[0] + r.ux[1] * ax[1]) + r.hd * Math.abs(r.uz[0] * ax[0] + r.uz[1] * ax[1]);
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const ax of [a.ux, a.uz, b.ux, b.uz]) if (Math.abs(dx * ax[0] + dz * ax[1]) > proj(a, ax) + proj(b, ax)) return false;
  return true;
}
function stackTops(key) {   // [{ top, key }] of everything under the footprint of stack item `key`
  const o = stage.items[key].obj, rc = key === 'crate';
  const me = footprint(o, (rc ? CRATE.W : MILK.W) - 0.02, (rc ? CRATE.D : MILK.D) - 0.02);
  const out = [];
  for (const k in cases) { const c = cases[k], g = c.group; if (rectsOverlap(me, footprint(g, c.W, c.D))) out.push({ top: g.position.y + c.H, key: k }); }
  for (const [k, it] of Object.entries(stage.items)) {
    if (k === key || k === 'neon') continue;
    const g = it.obj; let fp, top;
    if (STACK_KEYS.test(k)) { const r2 = k === 'crate'; fp = footprint(g, r2 ? CRATE.W : MILK.W, r2 ? CRATE.D : MILK.D); top = g.position.y + (r2 ? CRATE.H : MILK.H); }
    else { const b = localBoxOf(g); fp = footprint(g, b.max.x - b.min.x, b.max.z - b.min.z, (b.max.x + b.min.x) / 2, (b.max.z + b.min.z) / 2); top = g.position.y + b.max.y; }
    if (rectsOverlap(me, fp)) out.push({ top, key: k });
  }
  return out;
}
function stackFloor(key, bottom = Infinity) {   // highest top under it that its bottom could rest on (<= bottom + 3 cm)
  let y = 0; for (const t of stackTops(key)) if (t.top <= bottom + 0.03) y = Math.max(y, t.top);
  return y;
}
function clampStack(key) {   // while carried: never below the highest top under its footprint
  if (!STACK_KEYS.test(key) || !stage.items[key]) return;
  // #595 only tops at or just under its bottom (5 cm sink allowed): a crate brought in from the side no longer jumps up
  // onto the flight case / record crate next to it; lift it above the top first to stack it
  const p = stage.items[key].obj.position; let y = 0; for (const t of stackTops(key)) if (t.top <= p.y + 0.05) y = Math.max(y, t.top);
  if (p.y < y) p.y = y;
}
function settleStack(key) {   // let go: settle onto the top just under it (within 6 cm), otherwise stay put
  if (!STACK_KEYS.test(key) || !stage.items[key]) return;
  const p = stage.items[key].obj.position, y = stackFloor(key, p.y);
  if (p.y - y < 0.06) p.y = y;
  stage.save();
}
const BLOB_GEAR = { deckA: [DECK.W, DECK.D, 0.58], deckB: [DECK.W, DECK.D, 0.58], mixer: [MIX.W, MIX.D, 0.58], crate: [CRATE.W + 0.016, CRATE.D + 0.016, 0.63] };   // #98: 15% darker
function stepBlobs() {
  const on = settings.shadows === 'blob' || settings.shadows === 'both';
  if (!on) { for (const b of blobs.values()) b.visible = false; return; }
  const items = { ...BLOB_GEAR }; for (const k of Object.keys(stage.items)) if (k.startsWith('milk')) items[k] = [MILK.W, MILK.D, 0.52];
  for (const [k, b] of blobs) if (!k.startsWith('rec') && !items[k] && !cases[k]) b.visible = false;   // removed milk crates
  for (const [k, [w, d, str]] of Object.entries(items)) {
    const it = stage.items[k]; if (!it) continue; const o = it.obj;
    if (!o.visible) { blobFor(k, 'box', rig).visible = false; continue; }   // #235 switched off
    const bottom = o.position.y - (it.base || 0), sy = supportUnderItem(k, o.position.x, o.position.z, bottom);
    placeBlob(blobFor(k, 'box', rig), o.position.x, sy, o.position.z, w, d, o.rotation.y, bottom - sy, str);
  }
  for (const k in cases) { const c = cases[k], g = c.group; placeBlob(blobFor(k, 'box', rig), g.position.x, 0, g.position.z, c.W, c.D, g.rotation.y, g.position.y, 0.52); }
  // no blobs under records (owner, #98: they glitched)
}
// real-time shadows: only when chosen, and never in Recording-friendly mode in the headset
function applyShadows(xrLight = false) {
  const rt = (settings.shadows === 'realtime' || settings.shadows === 'both') && !xrLight;
  key.castShadow = rt;
  if (renderer.shadowMap.enabled !== rt) { renderer.shadowMap.enabled = rt; scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; }); }); }
}
setGlowMode(glowMat, settings.glow);
applyShadows(false);   // desktop default: per the Shadows setting (blob by default = no shadow map)
// #530 2D visuals playlist player and sine-wave scroller (3D LED wall removed; visuals drive BACK: VISUALS and Dirrogram)
const led = new LedPlayer();
const scroller = new Scroller();
scroller.mesh.layers.set(USER_LAYER);   // DJ-only 3D overlay over SkyDomes (stream.js draws its crisp 2D band at the same Y POS -> zero double-draw!)
rig.add(scroller.mesh);   // #869 3D floating scroller overlay visible over SkyDomes (NEBULA / SOLSTICE / etc.)
let chatDraft = '';       // #869 Twitch chat reply draft populated via Quest 3 keyboard / mic dictation
// #220 DJ CAM: virtual camera (GOPRO / GOPRO2 angles) with an avatar copying the DJ's head and hands
const djSet = (() => { try { return { preset: 'gopro', mirror: true, avatar: true, style: 'robot', beanieCol: 0, shirtCol: 0, shades: true, ...JSON.parse(localStorage.getItem('vire.djcam') || '{}') }; } catch { return { preset: 'gopro', mirror: true, avatar: true, style: 'robot', beanieCol: 0, shirtCol: 0, shades: true }; } })();
function saveDjSet() { try { localStorage.setItem('vire.djcam', JSON.stringify(djSet)); } catch {} }
const djcam = CAMERA_ROLE ? null : new DjCam(renderer, rig);
let streamer = null;   // #331 set up once the audio engine exists (below)
const streamPhone = () => !!(streamer && streamer.active && (streamer.source === 'phone' || streamer.source === 'pcam'));   // the stream holds the phone's LIVE picture (#347 or WEBCAM)
const pcamOpts = () => (streamer && streamer.active && streamer.source === 'pcam' ? streamer._pcamOpts() : {});   // #347 keep the WEBCAM video when visuals ask for LIVE
if (!CAM_PRESETS[djSet.preset]) djSet.preset = 'gopro';   // #530 only GOPRO and GOPRO2 are in CAM_PRESETS
if (djcam) djcam.preset = djSet.preset;
// #221 avatar styles: ROBOT (Blender model models/avatar/robot.glb, robot.js, default) or HUMAN (the Ready Player Me GLB, loaded when first picked)
// #539 (owner) pick the avatar on DJ TOOLS: ROBOT, DIRROFACE, DIRROCROW or DIRRO_REAL. The Dirro GLBs share the Ready Player Me
// rig (67 bones, mouthOpen morph), so they all run on director.js Avatar. Old saved 'human' = DIRROFACE.
const AVATAR_STYLES = {   // #817 (owner) ROBOT, CYBERDIRRO, CYBERDIRRO PLATE and CLY3DJ BEANIE
  robot: { label: 'ROBOT' },
  beanie: { label: 'CLY3DJ BEANIE', url: 'models/avatar/cly3dj_beanie.glb', glasses: { fwd: 0.030, up: 0.0, scale: 1.0 } },
  real3: { label: 'CYBERDIRRO', url: 'models/avatar/dirro_real3.glb', fallback: 'models/avatar/dirro_real3_webp.glb', glasses: { fwd: 0.016, up: 0.002, scale: 1.12 } },   // #814 dense MetaPerson head fitted to the cleaned scan, scan colour on MetaPerson UVs
  cyber_plate: { label: 'CYBERDIRRO PLATE', url: 'models/avatar/cyberdirro_plate.glb', glasses: { fwd: 0.016, up: 0.002, scale: 1.12 }, noBody: true },
};
const AVATAR_ORDER = ['robot', 'real3', 'cyber_plate', 'beanie'];
const CLOTHES_SHADES = [
  { label: 'BLACK', hex: 0x161618 },
  { label: 'CHARCOAL', hex: 0x3e4046 },
  { label: 'GREY', hex: 0x868a92 },
  { label: 'WHITE', hex: 0xf0f0f2 },
];
function applyAvatarClothes(a) {
  if (!a) return;
  if (typeof a.setClothes === 'function') {
    const b = CLOTHES_SHADES[(djSet.beanieCol || 0) % CLOTHES_SHADES.length];
    const s = CLOTHES_SHADES[(djSet.shirtCol || 0) % CLOTHES_SHADES.length];
    a.setClothes(b.hex, s.hex, (djSet.beanieCol || 0) % CLOTHES_SHADES.length);
  }
  if (typeof a.setShades === 'function') a.setShades(djSet.shades !== false);
  if (typeof a.setLook === 'function') a.setLook(djSet.look === 'lit' ? 'lit' : 'scan');   // #820
}
function toggleAvatarShades() {
  djSet.shades = djSet.shades === false;
  saveDjSet();
  Object.values(avatars).forEach(applyAvatarClothes);
  drawMixScreen();
  toast('Shades: ' + (djSet.shades ? 'ON' : 'OFF'), 1600);
}
function nextBeanieCol() {
  djSet.beanieCol = ((djSet.beanieCol || 0) + 1) % CLOTHES_SHADES.length;
  saveDjSet();
  Object.values(avatars).forEach(applyAvatarClothes);
  drawMixScreen();
  toast('Beanie: ' + CLOTHES_SHADES[djSet.beanieCol].label, 1600);
}
function nextAvatarLook() {   // #820 REAL 3 LOOK: SCAN (the scan photo's own light, mostly) / LIT (scene lights)
  djSet.look = djSet.look === 'lit' ? 'scan' : 'lit';
  saveDjSet();
  Object.values(avatars).forEach(applyAvatarClothes);
  drawMixScreen();
  toast('Look: ' + (djSet.look === 'lit' ? 'LIT' : 'SCAN'), 1600);
}
function nextShirtCol() {
  djSet.shirtCol = ((djSet.shirtCol || 0) + 1) % CLOTHES_SHADES.length;
  saveDjSet();
  Object.values(avatars).forEach(applyAvatarClothes);
  drawMixScreen();
  toast('T-Shirt: ' + CLOTHES_SHADES[djSet.shirtCol].label, 1600);
}
if (djSet.style === 'real3nb') djSet.style = 'cyber_plate';
if (['human', 'face', 'crow', 'real', 'real2', 'tripo', 'meta'].includes(djSet.style)) djSet.style = 'real3';   // #817 removed avatars -> CYBERDIRRO
if (!AVATAR_STYLES[djSet.style]) djSet.style = 'robot';
const avatars = {};
let avatar = null;
function ensureAvatarLoaded(st) {
  if (CAMERA_ROLE || !AVATAR_STYLES[st] || avatars[st]) return avatars[st];
  const S = AVATAR_STYLES[st];
  if (S.url) {
    const a = new Avatar(rig); avatars[st] = a; a.fallbackUrl = S.fallback || null; a.glassesFit = S.glasses || null;
    applyAvatarClothes(a);
    a.load(S.url).then(() => { if (st === 'cyber_plate') syncMorphState(); }).catch(e => { a.status = 'failed: ' + e.message; console.warn('avatar not loaded', S.url, e); });
  } else {
    const a = new RobotAvatar2(rig); avatars.robot = a;
    a.load(ROBOT_GLB).then(() => { robotNeon(); syncMorphState(); }).catch(e => { a.status = 'failed: ' + e.message; console.warn('robot avatar not loaded', e); });
  }
  a_hideInit(avatars[st]);
  return avatars[st];
}
function a_hideInit(a) { if (a && a.root) a.root.visible = false; }
// #846 Synchronized 1.5s holographic morph: HOLOHAND + CYBERDIRRO PLATE (t=0) <-> GHOST GLOVE + ROBOT v2 head on shared holo-hemmed breastplate (t=1)
const dirroMorph = { active: false, t: djSet.style === 'robot' ? 1 : 0, target: djSet.style === 'robot' ? 1 : 0, dur: 1.5 };
function syncMorphState() {
  const e = dirroMorph.t * dirroMorph.t * (3 - 2 * dirroMorph.t);
  const pairMode = djSet.style === 'cyber_plate' || djSet.style === 'robot';
  const cp = avatars.cyber_plate, rb = avatars.robot;
  if (pairMode) {
    if (cp && cp.root) {
      if (cp.setHeadWipe) cp.setHeadWipe(e);
      cp.root.visible = !!djSet.avatar && e < 0.998;   // completely hidden once morph reaches ROBOT v2
    }
    if (rb && rb.root) {
      if (rb.setBustVisible) rb.setBustVisible(true);  // use ROBOT v2's own original holo-hemmed body
      if (rb.setHeadWipe) rb.setHeadWipe(e);
      rb.root.visible = !!djSet.avatar && e > 0.002;   // completely hidden once morph reaches CYBERDIRRO PLATE
    }
  } else {
    if (cp && cp.setHeadWipe) cp.setHeadWipe(0);
    if (rb && rb.setHeadWipe) rb.setHeadWipe(1);
    if (rb && rb.setBustVisible) rb.setBustVisible(true);
  }
}
function triggerDirroMorph() {
  ensureAvatarLoaded('cyber_plate'); ensureAvatarLoaded('robot');
  const toRobot = dirroMorph.target < 0.5;
  dirroMorph.target = toRobot ? 1 : 0;
  dirroMorph.active = true;
  djSet.style = toRobot ? 'robot' : 'cyber_plate';
  saveDjSet();
  avatar = avatars[djSet.style];
  for (const [k, a] of Object.entries(avatars)) if (k !== 'cyber_plate' && k !== 'robot' && a && a.root) a.root.visible = false;
  try {
    if (xr) {
      xr.setCtlLook(toRobot ? 'ghostglove' : 'holohand');
      const el = document.getElementById('sHands'); if (el) el.value = xr.getCtlLook();
    }
  } catch {}
  setGloveWipe(dirroMorph.t);
  syncMorphState();
  drawMixScreen();
  toast(toRobot ? 'DIRRO MORPH -> ROBOT V2 + GHOST GLOVE' : 'DIRRO MORPH -> CYBERDIRRO + HOLOHAND', 1600);
}
function stepDirroMorph(dt) {
  if (!dirroMorph.active) return;
  const step = dt / dirroMorph.dur;
  if (dirroMorph.target > dirroMorph.t) dirroMorph.t = Math.min(dirroMorph.target, dirroMorph.t + step);
  else dirroMorph.t = Math.max(dirroMorph.target, dirroMorph.t - step);
  const e = dirroMorph.t * dirroMorph.t * (3 - 2 * dirroMorph.t);
  setGloveWipe(e);
  syncMorphState();
  if (Math.abs(dirroMorph.t - dirroMorph.target) < 1e-4) {
    dirroMorph.t = dirroMorph.target;
    dirroMorph.active = false;
    setGloveWipe(dirroMorph.t);
    syncMorphState();
  }
}
function useAvatarStyle(st) {
  if (CAMERA_ROLE) return;
  if (!AVATAR_STYLES[st]) st = 'robot';
  ensureAvatarLoaded(st);
  for (const a of Object.values(avatars)) a.root.visible = false;
  avatar = avatars[st]; avatar.root.visible = djSet.avatar;
  applyAvatarClothes(avatar);
  if (st === 'robot') { dirroMorph.t = dirroMorph.target = 1; dirroMorph.active = false; }
  else if (st === 'cyber_plate') { dirroMorph.t = dirroMorph.target = 0; dirroMorph.active = false; }
  syncMorphState();
  try {
    if (AVATAR_STYLES[st] && AVATAR_STYLES[st].noBody && xr && xr.getCtlLook() === '3dhands') {
      xr.setCtlLook('ghostglove');
      const el = document.getElementById('sHands'); if (el) el.value = 'ghostglove';
    }
  } catch {}
}
useAvatarStyle(djSet.style);
// #846 Preload both CYBERDIRRO PLATE and ROBOT v2 so mid-set wrist-tap morph never hitches Quest 3
if (!CAMERA_ROLE) { ensureAvatarLoaded('cyber_plate'); ensureAvatarLoaded('robot'); syncMorphState(); }
// #806 Standalone grabbable eyewear accessory (not baked to any avatar; Grip / Pinch on front pulls off & extends temples)
const eyewear = CAMERA_ROLE ? null : new Eyewear(rig, { onToast: toast });
function nextEyewear() {
  if (!eyewear) return;
  const st = eyewear.cycle();
  drawMixScreen();
  toast(`Eyewear: ${EYEWEAR_STYLES[st].label}` + (st !== 'off' ? ' (grip/pinch front to take off)' : ''), 2200);
}
// #188 / #195 / #196 camera preview: the spectator phone's picture (small JPEGs, ~6 a second) while grading from the
// mixer's CAMERA tab. #196 (owner): a thin screen (3 mm) that lives inside the 7 mm tablet and slides up out of its top
// edge when PREVIEW goes on, and back down inside when it goes off (eased, like the deck lamps). Headset only (noMirror).
const PVL = { W: 0.196, H: 0.078, T: 0.003, UP: 0.075 };   // UP: lid centre height when out (4 mm stays inside the tablet)
const pvLid = new THREE.Group(); pvLid.name = 'previewLid'; pvLid.visible = false; pvLid.userData.noMirror = true;
pvLid.position.set(0, 0, -0.0005); mixer.userData.tablet.add(pvLid);
const pvTex = new THREE.Texture(); pvTex.colorSpace = THREE.SRGBColorSpace; pvTex.flipY = false;
{ const body = new THREE.Mesh(new THREE.BoxGeometry(PVL.W, PVL.H, PVL.T), tabletBodyMat()); body.raycast = () => {}; pvLid.add(body); }
const pvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x202020, toneMapped: false }));
pvScreen.position.set(0, 0, PVL.T / 2 + 0.0004); pvScreen.raycast = () => {}; pvLid.add(pvScreen);
// #197 (owner): held on its side (portrait), the lid comes out of whichever short edge is on top instead, which makes it
// a tall portrait panel above the tablet; the picture is turned to stay upright. Changing side = slide in, switch, slide out.
let pvDir = 'up';   // 'up' = out of the top edge; 'px' / 'nx' = out of the +x / -x short edge
const PV_SIDE = PVL.W / 2 + 0.1 - 0.004;   // lid centre when out sideways (4 mm stays in the tablet)
function pvAspect(a) {   // fit the phone's picture inside the lid's screen area, letterboxed (area turned for the side modes)
  const side = pvDir !== 'up', W = (side ? PVL.H : PVL.W) - 0.006, H = (side ? PVL.W : PVL.H) - 0.006;
  if (a > W / H) pvScreen.scale.set(W, W / a, 1); else pvScreen.scale.set(H * a, H, 1);
  pvScreen.rotation.z = pvDir === 'px' ? -Math.PI / 2 : pvDir === 'nx' ? Math.PI / 2 : 0;
}
pvAspect(0.45);
let pvLidT = 0;   // 0 = inside, 1 = out
const _pvUp = new THREE.Vector3(), _tqi = new THREE.Quaternion();
function pvWantDir() { return toolsPage === 'acid' ? 'up' : tabletDir(pvDir); }   // #621 the ACID page (and its cassette tray) is landscape only
function tabletDir(cur) {   // which tablet edge points most upward, with a dead zone so it doesn't flicker at 45 deg (cur = current answer)
  if (TABLET.position.distanceTo(TDOCK.p) < 1e-4) return 'up';
  _pvUp.set(0, 1, 0).applyQuaternion(TABLET.getWorldQuaternion(_tqi).invert());
  const ang = Math.atan2(_pvUp.x, _pvUp.y) * 180 / Math.PI;   // 0 = upright landscape, +90 = +x edge up
  if (cur === 'up') return ang > 55 ? 'px' : ang < -55 ? 'nx' : 'up';
  if (cur === 'px') return ang < 35 ? (ang < -55 ? 'nx' : 'up') : 'px';
  return ang > -35 ? (ang > 55 ? 'px' : 'up') : 'nx';
}
function stepPvLid(dt) {
  const dir = pvWanted ? pvWantDir() : pvDir;
  const want = pvWanted && dir === pvDir ? 1 : 0;   // a new side: slide in first
  if (pvLidT === 0 && dir !== pvDir) { pvDir = dir; pvAspect(pvA); }
  if (pvLidT === want && (want === 0 ? !pvLid.visible : true)) return;
  pvLidT = want > pvLidT ? Math.min(1, pvLidT + dt / 0.45) : Math.max(0, pvLidT - dt / 0.45);
  const e = pvLidT * pvLidT * (3 - 2 * pvLidT);
  pvLid.position.x = pvDir === 'px' ? PV_SIDE * e : pvDir === 'nx' ? -PV_SIDE * e : 0;
  pvLid.position.y = pvDir === 'up' ? PVL.UP * e : 0;
  pvLid.visible = pvLidT > 0;
}
let pvWanted = false, pvLast = 0, pvDecoding = false, pvA = 0.45;
function onPreviewFrame(buf) {
  const stuMon = monOn && streamer && streamer.stuRun;   // #380 the PREVIEW monitor shows the S8 STUDIO's output
  if ((!pvWanted && !stuMon) || (monOn && !stuMon) || pvDecoding || acidTray.open) return; pvDecoding = true;   // #619 the cassette tray has the screen
  createImageBitmap(new Blob([buf], { type: 'image/jpeg' }), { imageOrientation: stuMon ? 'none' : 'flipY' }).then(b => {
    const old = pvTex.image; pvTex.image = b; pvTex.needsUpdate = true; if (old && old.close) old.close();
    if (stuMon) { pvLast = performance.now(); return; }
    if (pvScreen.material.map !== pvTex) { pvScreen.material.map = pvTex; pvScreen.material.color.setScalar(1); pvScreen.material.needsUpdate = true; }
    const a = b.width / b.height; if (Math.abs(a - pvA) > 0.01) { pvA = a; pvAspect(a); }
    pvLast = performance.now();
  }).catch(() => {}).finally(() => { pvDecoding = false; });
}
// #339 PREVIEW (STREAM page, beside GO LIVE): the tablet's slide-out screen shows the stream's outgoing frame (~7 fps, 384 x 216), with a LIVE /
// REHEARSAL badge. Off air it runs the chosen source as a rehearsal (drawn, not sent). The phone PREVIEW and MONITOR
// share the screen: switching one on switches the other off.
let monOn = false, monT = 0;
const monCanvas = document.createElement('canvas'); monCanvas.width = 384; monCanvas.height = 216;
const monG = monCanvas.getContext('2d'), monTex = new THREE.CanvasTexture(monCanvas); monTex.colorSpace = THREE.SRGBColorSpace;
// #619 the ACID cassette TRAY borrows the PREVIEW slide-out screen: two rows of micro-cassettes, scrolled sideways.
// PREVIEW (or TRAY again, or leaving the ACID page) closes it.
const TRAY_W = 1024, TRAY_H = 388;
const acidTray = { open: false, scroll: 0, press: null, canvas: document.createElement('canvas') };
acidTray.canvas.width = TRAY_W; acidTray.canvas.height = TRAY_H; acidTray.g = acidTray.canvas.getContext('2d');
acidTray.tex = new THREE.CanvasTexture(acidTray.canvas); acidTray.tex.colorSpace = THREE.SRGBColorSpace; acidTray.tex.anisotropy = 4;
function setMonitor(on) {
  if (on && acidTray.open) acidTrayClose();   // #619 PREVIEW takes the screen back
  monOn = !!on;
  if (monOn) { if (spect && spect.camSet && pvWanted) spect.camSet({ what: 'preview', v: false }); pvWanted = true; pvScreen.material.map = monTex; pvScreen.material.color.setScalar(1); pvScreen.material.needsUpdate = true; pvA = 16 / 9; pvAspect(pvA); monT = 0; }
  else { pvWanted = false; pvScreen.material.map = null; pvScreen.material.color.setHex(0x202020); pvScreen.material.needsUpdate = true; }
  if (streamer) streamer.setRehearse(monOn);
  drawMixScreen();
}
function stepMonitor(now) {
  if (!monOn || !streamer || now - monT < 140) return; monT = now;
  const S = streamer, g = monG, W = 384, H = 216;
  let src = S.source === 'phone' ? liveVideo : S.source === 'headset' && !S.fit.gear ? S.camVideo : S.canvas;
  if (S.stuRun) src = pvTex.image || null;   // #380 S8 STUDIO: what the S8 puts out (its preview pictures, sent while PREVIEW is on)
  g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H);
  const w = src && (src.videoWidth || src.width), h = src && (src.videoHeight || src.height);
  if (w && h) { const k = Math.min(W / w, H / h), dw = w * k, dh = h * k; try { g.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch (e) {} }
  const live = S.state === 'live', con = S.state === 'connecting';
  const tag = live ? '● LIVE ' + S.elapsed() : con ? 'CONNECTING…' : 'REHEARSAL · OFF AIR';
  g.font = '700 13px system-ui,sans-serif'; g.textBaseline = 'middle'; const tw = g.measureText(tag).width;
  // #869 Move LIVE / REHEARSAL badge down to y=34 so it sits cleanly below the top-left Now Playing song readout
  g.fillStyle = live ? 'rgba(200,20,30,0.85)' : 'rgba(0,0,0,0.6)'; g.fillRect(6, 34, tw + 14, 20); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(tag, 13, 44.5);
  g.textAlign = 'right'; g.fillStyle = 'rgba(0,0,0,0.6)'; const sl = S.stu && S.stu.on ? 'DIRROVJ · ' + (S.stu.mode === 'show' ? 'SHOWTIME!' : 'WEBCAM+GEAR!') : STREAM_SRC[S.source] || '';   /* #734 */ const sw = g.measureText(sl).width; g.fillRect(W - sw - 20, 6, sw + 14, 20); g.fillStyle = '#dfe6f2'; g.fillText(sl, W - 13, 16.5);
  g.textBaseline = 'alphabetic'; monTex.needsUpdate = true;
}
function setPreview(on) {
  if (!on && monOn) return setMonitor(false);
  if (on && monOn) { monOn = false; if (streamer) streamer.setRehearse(false); pvScreen.material.map = pvTex.image ? pvTex : null; pvScreen.material.needsUpdate = true; }   // #339 the screen goes back to the phone
  pvWanted = on;   // #196 stepPvLid slides the lid out / in
  if (spect && spect.camSet) spect.camSet({ what: 'preview', v: on });
  drawMixScreen();
}
led.onChange = () => drawMixScreen();
// #177 VideoVinyl + LED wall modes. LED WALL cycles OFF -> CLIPS (if videos were picked) -> DECKS -> CAM (#220) -> OFF.
let ledMode = 'off';
if (!CAMERA_ROLE) for (const k of ['neon', 'milk']) applyPiece(k);   // #235 pieces switched off last time stay off
const deckVid = [new DeckVideo(), new DeckVideo()];
let vvIndex = new Map();          // headset: title key -> OPFS path of the video
const vvPC = new Map();           // PC: title key -> Promise<url|null> (HEAD videos/<title>.mp4)
let libVV = new Map();            // #206 title key -> Library Video clip name
function refreshLibVV() { media.list('Video').then(v => { libVV = new Map(v.filter(i => VIDEO_EXT.test(i.name)).map(i => [vvKey(baseName(i.name)), i.name])); }).catch(() => {}); }
refreshLibVV();
function vvSource(t) {
  if (t.pressVideo) return media.getFile('Video', t.pressVideo);   // #224 a record pressed from a clip plays that clip
  const key = vvKey(t.name);
  const lib = () => (libVV.has(key) ? media.getFile('Video', libVV.get(key)) : null);   // #206 a Library Video clip with the title (e.g. synced from the phone)
  if (settings.source === 'headset') { const p = vvIndex.get(key); return Promise.resolve(p ? store.readFile(p) : lib()); }
  if (!vvPC.has(key)) {
    const url = 'videos/' + encodeURIComponent(t.name.trim()) + '.mp4';
    vvPC.set(key, fetch(url, { method: 'HEAD' }).then(r => (r.ok ? url : null)).catch(() => null));
  }
  return vvPC.get(key).then(u => u || lib());
}
// #185 (owner): a Video library clip put on a deck from the mixer's Video page replaces the title match for the record
// that is on the deck now; it clears when that record comes off.
const vvOverride = [null, null];   // { rec, name }
function vvStep(d) {   // per frame: open/close the deck's video to match its track, then follow the playhead
  if (vvOverride[d.i] && vvOverride[d.i].rec !== d.record) vvOverride[d.i] = null;
  const dv = deckVid[d.i], ov = vvOverride[d.i], t = d.record && d.track, want = ov ? 'media:Video/' + ov.name : t ? vvKey(t.name) : null;
  if (want !== dv.want) {
    dv.want = want; dv.close();
    const srcP = ov ? media.getFile('Video', ov.name) : t ? vvSource(t) : null;
    if (srcP) srcP.then(src => { if (src && dv.want === want) { dv.open(want, src); drawMixScreen(); } }).catch(() => {});
    drawMixScreen();
  }
  if (dv.v) dv.follow(engine.ctx ? engine.pos(d.i) : 0, engine.state.decks[d.i].rate || 0);
}
// #238 LIVE CAM: the spectator phone's composite (camera + gear) as live video on the LED wall. The phone sends it on
// the link's video slot only while this mode is on (spect.liveCam); its own copy of the wall shows a LIVE card.
const liveVideo = document.createElement('video'); liveVideo.muted = true; liveVideo.playsInline = true; liveVideo.autoplay = true;
let liveTrack = null;
function onLiveTrack(t) {
  liveTrack = t; liveVideo.srcObject = t ? new MediaStream([t]) : null;
  if (t) liveVideo.play().catch(() => {}); else if (isLive(ledMode) || ledMode === 'screen') setLedMode('off');
  if (!t && streamer && streamer.active && streamer.source === 'phone') streamer.setSource('card');   // #331 phone gone: the stream falls back to the card (#347 PHONE CAM waits for it)
}
const livePossible = () => !!(liveTrack && spect && spect.ui && spect.ui().phone);
function isLive(m) { return m === 'live' || m === 'solo'; }   // #239 SOLO = the phone's camera only, no gear
function nextLedMode(m) {   // OFF > CLIPS > VIDVINYL ('decks') > MANDEL > RETRO-SCENE (#439) > AVACAM ('cam', #240 names) > LIVE > SOLO (the last two only with the phone linked) > OFF
  const order = ['off', 'clips', 'decks', 'mandel', 'vdancer', 'meta',   // #763 'retro' (the DANCER) retired from the cycle
  'program', 'screen'];   // #769 DirroDj📹 ('cam') gone; PROGRAM = the wall shows what Twitch sees   // #731 LIVE and SOLO removed (owner)   // #358 PHONE SCREEN only while the phone shares
  let i = order.indexOf(m);
  for (let k = 0; k < order.length; k++) { i = (i + 1) % order.length; const o = order[i]; if (o === 'screen' ? phoneScreen && livePossible() : !isLive(o) || livePossible()) return o; }
  return 'off';
}
function clipsMode() { if (isLive(ledMode) && spect && spect.liveCam && !streamPhone()) spect.liveCam(false); ledMode = 'clips'; led.kind = null; fxTex = null; }   // #238 a clip from the LED list ends LIVE
const LED_LABEL = { off: 'CYCLOWALL OFF', clips: 'CYCLOWALL CLIPS', decks: 'CYCLOWALL VIDVINYL', mandel: 'CYCLOWALL MANDEL', retro: 'CYCLOWALL RETRO-SCENE', card: 'CYCLOWALL CARD', vdancer: 'CYCLOWALL VECTOR-DANCER', meta: 'CYCLOWALL BOUNCE BALLS', cam: 'CYCLOWALL PROGRAM', program: 'CYCLOWALL PROGRAM', live: 'CYCLOWALL LIVE', solo: 'CYCLOWALL SOLO', screen: 'CYCLOWALL PHONE SCREEN' };   // #537
let phoneScreen = false;   // #358 the spectator phone is sharing its screen (its video slot carries it)
function onPhoneScreen(on) {
  phoneScreen = on;
  if (on) toast('Phone is sharing its screen: CYCLOWALL PHONE SCREEN on the VISUALS page', 3500);
  else if (ledMode === 'screen') setLedMode('off');
  drawMixScreen();
}
// #439 MANDEL and RETRO-SCENE (wallfx.js): one 160 x 90 picture, drawn 4x up with the LED grid / dot / glow (the
// DIRROGRAM page's, shared) into fxBig, which is the 3D wall's picture and the stream's / CLY3DTV's VIDEOWALL. The
// phones on FOLLOW draw their own copy from the same clock and beat. RETRO-SCENE = the op-art dancer, and every 8 bars
// a GRAB LOOP (5 s of headset camera) when there is one. AUTO swaps MANDEL and RETRO-SCENE every 16 or 32 bars.
const wfx = new WallFx();
const fxBig = Object.assign(document.createElement('canvas'), { width: OUT_W, height: OUT_H }), fxBigG = fxBig.getContext('2d');
let fxTex = null, fxMask = null, fxMaskK = '';
const ledFx = { t0: 0, s: 'dancer', sBar: 0, bar: 0, autoBar: 0, loop: null, li: 0, loopT0: 0, auto: 0 };
try { ledFx.auto = +localStorage.getItem('vire.wallAuto') || 0; } catch (e) {}
const grab = { on: false, n: 0, loops: [] };   // GRAB LOOP: the last 4, this session only
// #444 PIXELS 0 to 10: the render size of the wall visuals and the LED grid with it (wallfx.js PX); the slider sets both
let wallPx = PX_DEF, wallPxApplied = false;
try { const v = localStorage.getItem('vire.wallPx'); if (v !== null) wallPx = Math.max(0, Math.min(10, +v | 0)); } catch (e) {}
function setWallPx(l) {
  wallPx = Math.max(0, Math.min(10, Math.round(l))); wallPxApplied = true;
  try { localStorage.setItem('vire.wallPx', String(wallPx)); localStorage.setItem('vire.wallPxA', '1'); } catch (e) {}
  if (dirro) dirro.setWall('cols', pxSize(wallPx)[2]);
  fxMaskK = ''; if (isFxMode(ledMode)) fxPaint(); drawMixScreen();
}
// #446 the CARD page's picture / animated GIF on the LED wall too (ledMode 'card'). A still goes to the phones as the usual LED picture (512 x 288 JPEG);
// a GIF is cut to at most 64 frames on the grab loops' sprite sheet (112 x 63 a cell, a JPEG under 60 KB for the phones; 224 x 126 for the Quest), keeping its timing
const cardWall = { on: true, file: null, name: '', pic: null, loop: null, prev: 'off' };
try { cardWall.on = localStorage.getItem('vire.cardWall') !== '0'; } catch (e) {}
async function gifLoop(file) {
  const dec = new ImageDecoder({ data: await file.arrayBuffer(), type: 'image/gif' }); await dec.tracks.ready;
  const total = dec.tracks.selectedTrack.frameCount; if (!total) throw new Error('no frames');
  const N = Math.min(LOOP.n, total), pick = new Set(Array.from({ length: N }, (_, k) => Math.floor(k * total / N)));
  const mk = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w * LOOP.cols, height: h * LOOP.rows }), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); return [c, g]; };
  const [sheet, sg] = mk(LOOP.W2, LOOP.H2), [small, smg] = mk(LOOP.w, LOOP.h);
  let ms = 0, n = 0;
  for (let i = 0; i < total; i++) {
    const r = await dec.decode({ frameIndex: i }), im = r.image; ms += (im.duration || 100000) / 1000;
    if (pick.has(i)) {
      const iw = im.displayWidth || im.codedWidth, ih = im.displayHeight || im.codedHeight;
      const cell = (cw, ch, cg) => { const k = Math.min(cw / iw, ch / ih), w = iw * k, h = ih * k; cg.drawImage(im, (n % LOOP.cols) * cw + (cw - w) / 2, Math.floor(n / LOOP.cols) * ch + (ch - h) / 2, w, h); };
      cell(LOOP.W2, LOOP.H2, sg); cell(LOOP.w, LOOP.h, smg); n++;
    }
    im.close();
  }
  dec.close && dec.close();
  let d = ''; for (const q of [0.8, 0.65, 0.5, 0.4, 0.3, 0.22, 0.15]) { d = small.toDataURL('image/jpeg', q); if (d.length < 60000) break; }
  return { id: 'G' + (file.size % 99991).toString(36) + file.name.length.toString(36) + Date.now().toString(36).slice(-4), sheet, d: d.length < 60000 ? d : '', n, fps: Math.max(2, Math.min(24, n / Math.max(0.2, ms / 1000))) };
}
async function cardWallSet(file, show = true) {   // the CARD page's pick (null = back to the main card) as a LED wall source
  if (cardWall.pic && cardWall.pic.close) cardWall.pic.close();
  cardWall.pic = null; cardWall.loop = null; cardWall.file = file || null; cardWall.name = file ? file.name : '';
  if (!file) { if (ledMode === 'card') setLedMode(cardWall.prev && cardWall.prev !== 'card' ? cardWall.prev : 'off'); return; }
  if ((/\.gif$/i.test(file.name) || file.type === 'image/gif') && typeof ImageDecoder !== 'undefined') {
    toast('Preparing the GIF for the CYCLOWALL…', 2000);
    try { cardWall.loop = await gifLoop(file); } catch (e) { console.warn('GIF for the CYCLOWALL', e); }
  }
  if (!cardWall.loop) { try { cardWall.pic = await createImageBitmap(file); } catch (e) { toast('That picture would not open for the CYCLOWALL', 2500); return; } }
  if (cardWall.file !== file) return;   // another pick came meanwhile
  if (show && cardWall.on) { if (ledMode !== 'card') cardWall.prev = ledMode; setLedMode('card'); ledFx.loopT0 = performance.now(); }
  else drawMixScreen();
}
// #444 TAP BPM: the VJ taps the beat in; the effects (and the phones) run on it until a long press hands them back to the music
const wtap = { t: [], iv: 0, anchor: 0, last: 0, n: 0 };
const wtapOn = () => !!wtap.iv && performance.now() - wtap.last < 600000;
function tapWall() {
  const now = performance.now(); if (wtap.t.length && now - wtap.t[wtap.t.length - 1] > 2000) wtap.t = [];
  wtap.t.push(now); if (wtap.t.length > 8) wtap.t.shift();
  if (wtap.t.length >= 2) wtap.iv = Math.max(300, Math.min(1000, (wtap.t[wtap.t.length - 1] - wtap.t[0]) / (wtap.t.length - 1)));
  if (wtap.iv) { if (wtapOn()) wtap.n = Math.round(wtap.n + (now - wtap.anchor) / wtap.iv); wtap.anchor = now; }   // the tap is a beat: snap to it
  wtap.last = now; drawMixScreen();
}
function tapClear() { wtap.t = []; wtap.iv = 0; toast('TAP BPM off: the effects follow the music again', 2500); drawMixScreen(); }
const tapLbl = () => (wtapOn() ? 'TAP ' + Math.round(60000 / wtap.iv) : wtap.t.length ? 'TAP…' : 'TAP BPM');
function tapBeat() { if (!wtapOn()) return null; const k = Math.floor((performance.now() - wtap.anchor) / wtap.iv); return { count: wtap.n + k, last: wtap.anchor + k * wtap.iv }; }
const isFxMode = m => m === 'mandel' || m === 'retro' || m === 'vdancer' || m === 'meta' || m === 'card';
// #442 VECTOR-DANCER: moire rings through a matte (white on black) clip, 6 slots (slot 1 is the bundled DANCER 1; the rest load from VISUALS > Video)
const VD_SLOTS = 6, VD_BUILTIN = 'mattes/matte1.mp4';
const vd = { rp: { ...RP_DEF }, mp: { ...MP_DEF }, slots: ['@builtin', '', '', '', '', ''], sel: 0, pick: null, ok: false, vid: null, cv: null, g: null, url: '', cur: null, mask: new Uint8Array(FX_W * FX_H) };
try { const o = JSON.parse(localStorage.getItem('vire.vd') || '{}'); if (o.rp) Object.assign(vd.rp, o.rp); if (o.mp) Object.assign(vd.mp, o.mp); if (Array.isArray(o.slots) && o.slots.length === VD_SLOTS) vd.slots = o.slots.map(x => (typeof x === 'string' ? x : '')); if (typeof o.sel === 'number') vd.sel = o.sel; } catch (e) {}
// #761 the floor scroller's text for BOUNCE BALLS: one number per bitmap-font column (rows, colour code, character index), so the
// worker and the phones draw it without the font
let ftCache = { t: null, a: null };
function floorText() {
  const t = scroller.text || '';
  if (t !== ftCache.t) {
    const a = []; let ci = 0;
    for (const ch of cleanText(t, 120)) {
      const gl = glyph(ch), code = isEmoji(ch) ? (ch === '\u2665' ? 2 : 1) : 0;
      for (let c = 0; c <= gl[0].length; c++) { let m = 0; if (c < gl[0].length) for (let r = 0; r < gl.length; r++) if (gl[r][c]) m |= 1 << r; a.push(m | (code << 9) | (ci << 11)); }
      ci++;
    }
    ftCache = { t, a };
  }
  return ftCache.a;
}
// #762 BOUNCE BALLS SKY: a picture from VISUALS > IMAGES fills the sky above the floor (none = the stars). Cut once to the
// sky's shape (768 wide), used here and sent once to the Dirrogram phones (as a picture, id in mp.skyId)
const ballSky = { name: null, cv: null, id: '' };
async function loadBallSky() {
  const n = vd.mp.sky || ''; if (n === ballSky.name) return; ballSky.name = n; ballSky.cv = null; ballSky.id = '';
  if (!n) { drawMixScreen(); return; }
  try {
    const f = await media.getFile('Images', n), b = await createImageBitmap(f), W = 768, H = Math.round(768 * 9 / 16 * SKY_HY), c = document.createElement('canvas'); c.width = W; c.height = H;
    const k = Math.max(W / b.width, H / b.height), g = c.getContext('2d'); g.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k); b.close && b.close();
    if (ballSky.name !== n) return; ballSky.cv = c; let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) | 0; ballSky.id = 'sky' + (h >>> 0).toString(36);
  } catch (e) { toast('SKY: that picture would not open', 2500); }
  drawMixScreen();
}
async function nextBallSky() {   // SKY ⟳: STARS, then each picture in VISUALS > IMAGES in turn
  const imgs = (await media.list('Images').catch(() => [])).map(i => i.name).filter(n => !media.isVideoName(n));
  if (!imgs.length) { vd.mp.sky = ''; vdSave(); toast('SKY: no pictures in VISUALS > IMAGES yet (stars)', 3000); loadBallSky(); return; }
  const i = imgs.indexOf(vd.mp.sky || ''); vd.mp.sky = i + 1 >= imgs.length ? '' : imgs[i + 1]; vdSave();
  toast('SKY: ' + (vd.mp.sky || 'STARS'), 1800); loadBallSky();
}
function mpOut() { const o = vd.mp.fs ? { ...vd.mp, ft: floorText() } : { ...vd.mp }; o.skyOn = !!ballSky.cv; o.skyId = ballSky.id; return o; }
function vdSave() { try { localStorage.setItem('vire.vd', JSON.stringify({ rp: vd.rp, mp: vd.mp, slots: vd.slots, sel: vd.sel })); } catch (e) {} }
function vdLabel(i) { const s = vd.slots[i]; return s === '@builtin' ? 'DANCER 1' : s ? s.replace(/\.[^.]+$/, '') : ''; }
async function vdLoad() {   // the selected slot's matte into the hidden video
  const s = vd.slots[vd.sel]; vd.ok = false;
  if (!s) { vd.cur = null; if (vd.vid) vd.vid.pause(); return; }
  if (!vd.vid) {
    vd.vid = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true });
    vd.cv = Object.assign(document.createElement('canvas'), { width: FX_W, height: FX_H }); vd.g = vd.cv.getContext('2d', { willReadFrequently: true });
  }
  if (vd.cur === s) { try { await vd.vid.play(); vd.ok = true; } catch (e) {} return; }
  let url = '';
  if (s === '@builtin') url = new URL(VD_BUILTIN, location.href).href;
  else {
    const f = await media.getFile('Video', s).catch(() => null);
    if (!f) { toast('The matte ' + s + ' is not on this headset', 3000); vd.slots[vd.sel] = ''; vd.cur = null; vdSave(); drawMixScreen(); return; }
    url = URL.createObjectURL(f);
  }
  if (vd.url.startsWith('blob:')) URL.revokeObjectURL(vd.url);
  vd.url = url; vd.cur = s; vd.vid.src = url;
  try { await vd.vid.play(); vd.ok = true; } catch (e) { toast('The matte video will not play (' + (e.name || e.message) + ')', 3500); }
}
function vdMask(W, H) {   // the matte at the render size: bytes, 255 where the clip is light
  const v = vd.vid; if (!vd.ok || !v || v.readyState < 2 || !vd.slots[vd.sel]) return null;
  if (vd.cv.width !== W || vd.cv.height !== H) { vd.cv.width = W; vd.cv.height = H; vd.mask = new Uint8Array(W * H); }
  vd.g.drawImage(v, 0, 0, W, H);
  const p = vd.g.getImageData(0, 0, W, H).data, m = vd.mask;
  for (let i = 0, k = 0; i < m.length; i++, k += 4) m[i] = p[k] > 110 ? 255 : 0;
  return m;
}
function vdSelect(i) { if (!vd.slots[i]) { vdPickFor(i); return; } vd.sel = i; vdSave(); if (ledMode === 'vdancer') vdLoad(); else setLedMode('vdancer'); drawMixScreen(); }
function vdPickFor(i) {   // to the clips page (VISUALS > Video): the next thumbnail tapped is this slot's matte
  vd.pick = i; toolsPage = null; videoPage = true; vpFolder = 'Video'; vpSel = null; vpSelFolder = null; vpPg = 0; vpLoad();
  toast(`Tap a clip to load it into matte slot ${i + 1} (white figure on black)`, 4500);
}
function vdAssign(name) { const i = vd.pick; vd.pick = null; if (i == null) return; vd.slots[i] = name; vd.sel = i; vdSave(); videoPage = false; setTools('vdancer'); if (ledMode === 'vdancer') vdLoad(); else setLedMode('vdancer'); }
function fxPaint() {
  const L = dirro ? dirro.wall : { cols: pxSize(wallPx)[2], fill: 0.78, glow: 1 }, g = fxBigG, cols = ledMode === 'mandel' ? FX_W : L.cols;   // #444 MANDEL always on its own 160 grid
  g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = wallPx < 2 && ledMode !== 'mandel';   /* #770 PIXELS 0 / 1 = smooth */
  g.filter = L.glow !== 1 ? `brightness(${L.glow})` : 'none'; g.drawImage(wfx.canvas, 0, 0, OUT_W, OUT_H); g.filter = 'none';
  if (cols > 0) {
    const k = cols + '|' + L.fill;
    if (k !== fxMaskK) {
      fxMaskK = k; fxMask = fxMask || Object.assign(document.createElement('canvas'), { width: OUT_W, height: OUT_H });
      const m = fxMask.getContext('2d'), rows = Math.round(cols * 9 / 16), cw = OUT_W / cols, ch = OUT_H / rows, dw = cw * L.fill, dh = ch * L.fill;
      m.fillStyle = '#2e2e2e'; m.fillRect(0, 0, OUT_W, OUT_H); m.fillStyle = '#fff';
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) m.fillRect(x * cw + (cw - dw) / 2, y * ch + (ch - dh) / 2, dw, dh);
    }
    g.globalCompositeOperation = 'multiply'; g.drawImage(fxMask, 0, 0); g.globalCompositeOperation = 'source-over';
  }
  if (fxTex) fxTex.needsUpdate = true;
  if (fxWallTex && facetWall && facetWall.ext === fxWallTex) fxWallTex.needsUpdate = true;   // #770 one upload per new frame
}
function wallBeat(now) {   // beat position (beats: onset count + the part of a beat since) and the kick, as the phones work it out
  if (wtapOn()) { const ph = now - wtap.anchor; return { bp: wtap.n + ph / wtap.iv, kick: Math.exp(-(ph % wtap.iv) / 180) }; }   // #444 tapped in
  let iv = 0; const bpm = (dirroNow() || {}).bpm;
  if (bpm >= 60 && bpm <= 200) { iv = 60000 / bpm; while (iv < 300) iv *= 2; while (iv > 1000) iv /= 2; }
  if (iv && beat && beat.last && now - beat.last < 4000) return { bp: smoothBp(beat.count + (now - beat.last) / iv, iv, now), kick: Math.exp(-(now - beat.last) / 180) };
  return { bp: smoothBp(now / 500, 500, now), kick: 0 };   // no music: 120 BPM on the clock
}
// #770 the beat position the balls and floor follow runs on its own clock at the tempo and is pulled gently toward the detected beats,
// so a kick heard a few ms early or late no longer jumps every ball (the jerk that read as stutter). A big change (new track) snaps.
const wbSm = { bp: 0, t: 0 };
function smoothBp(target, iv, now) {
  const dt = wbSm.t ? Math.min(100, now - wbSm.t) : 0; wbSm.t = now;
  wbSm.bp += dt / iv; const err = target - wbSm.bp;
  if (!dt || Math.abs(err) > 1) wbSm.bp = target; else wbSm.bp += err * Math.min(1, dt / 400);
  return wbSm.bp;
}
function stepWallFx(now) {
  if (!wallPxApplied && dirro) { wallPxApplied = true; try { if (!localStorage.getItem('vire.wallPxA')) { localStorage.setItem('vire.wallPxA', '1'); dirro.setWall('cols', pxSize(wallPx)[2]); } } catch (e) {} }   // #444 once: the grid follows PIXELS
  if (!isFxMode(ledMode)) return;
  if (ledMode === 'meta' && (vd.mp.sky || '') !== ballSky.name) loadBallSky();   // #762
  const { bp, kick } = wallBeat(now), bar = Math.floor(bp / 4);
  if (bar < ledFx.bar - 1) ledFx.sBar = ledFx.autoBar = bar;   // the beat count started again
  ledFx.bar = bar;
  if (ledFx.auto && ledMode !== 'card' && bar - ledFx.autoBar >= ledFx.auto) setLedMode(ledMode === 'mandel' ? 'meta' : 'mandel');   // #763
  if (ledMode === 'retro' && bar - ledFx.sBar >= 8) {   // every 8 bars: the dancer, or the next loop
    ledFx.sBar = bar;
    if (ledFx.s === 'loop' || !grab.loops.length) ledFx.s = 'dancer';
    else { ledFx.li = (ledFx.li + 1) % grab.loops.length; ledFx.loop = grab.loops[ledFx.li]; ledFx.s = 'loop'; ledFx.loopT0 = now; }
  }
  const mode = ledMode === 'mandel' ? 'mandel' : ledMode === 'vdancer' ? 'rings' : ledMode === 'meta' ? 'meta' : ledMode === 'card' ? (cardWall.loop ? 'loop' : 'pic') : ledFx.s === 'loop' && ledFx.loop ? 'loop' : 'dancer';
  const cl = ledMode === 'card' ? cardWall.loop : null;   // #446
  if (wfx.frame({ mode, t: now - ledFx.t0, bp, kick, loop: cl ? cl.sheet : ledFx.loop && ledFx.loop.sheet, ln: cl ? cl.n : 0, lfps: cl ? cl.fps : 0, fwd: !!cl, pic: cardWall.pic, sky: ledMode === 'meta' ? ballSky.cv : null, lw: LOOP.W2, lh: LOOP.H2, lt: now - ledFx.loopT0, px: wallPx, mask: mode === 'rings' ? vdMask(...pxSize(wallPx)) : null, rp: vd.rp, mp: mpOut() })) fxPaint();
}
function setWallAuto(n) { ledFx.auto = n; ledFx.autoBar = ledFx.bar; try { localStorage.setItem('vire.wallAuto', String(n)); } catch (e) {} if (n && !isFxMode(ledMode)) setLedMode('mandel'); else drawMixScreen(); }
// GRAB LOOP: 5.3 s (#441), 12 pictures a second, 112 x 63 each on an 8 x 8 sheet (a JPEG under 60 KB for the phones). From the
// SHOWTIME! shot while the stream runs, else the headset camera (HEADSET CAM's own, or opened just for the 3 s)
async function grabLoop() {
  if (grab.on) return;
  let el = null, own = null;
  if (streamer && streamer.active && streamer.source !== 'card') el = streamer.canvas;
  else if (streamer && streamer.camStream && streamer.camVideo && streamer.camVideo.videoWidth) el = streamer.camVideo;
  else {
    grab.on = true; grab.n = -1; drawMixScreen();
    try {
      own = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      el = Object.assign(document.createElement('video'), { muted: true, playsInline: true }); el.srcObject = own; await el.play();
      for (let i = 0; i < 40 && !el.videoWidth; i++) await new Promise(r => setTimeout(r, 50));
      await new Promise(r => setTimeout(r, 300));   // the exposure settles
    } catch (e) { grab.on = false; if (own) own.getTracks().forEach(t => t.stop()); toast('GRAB LOOP: no headset camera (' + (e.message || e.name) + ')', 3500); drawMixScreen(); return; }
  }
  grab.on = true; grab.n = 0; drawMixScreen();
  const sheet = Object.assign(document.createElement('canvas'), { width: LOOP.W2 * LOOP.cols, height: LOOP.H2 * LOOP.rows }), sg = sheet.getContext('2d');   // #444 the Quest's own sheet, 224 x 126 a cell
  const small = Object.assign(document.createElement('canvas'), { width: LOOP.w * LOOP.cols, height: LOOP.h * LOOP.rows }), smg = small.getContext('2d');   // and the phones' (112 x 63, a JPEG under 60 KB)
  sg.fillStyle = '#000'; sg.fillRect(0, 0, sheet.width, sheet.height); smg.fillStyle = '#000'; smg.fillRect(0, 0, small.width, small.height);
  await new Promise(done => { const iv = setInterval(() => {
    const i = grab.n, sw = el.videoWidth || el.width, sh = el.videoHeight || el.height;
    if (sw && sh) { const cell = (cw, ch, cg) => { const k = Math.max(cw / sw, ch / sh), w = cw / k, h = ch / k; try { cg.drawImage(el, (sw - w) / 2, (sh - h) / 2, w, h, (i % LOOP.cols) * cw, Math.floor(i / LOOP.cols) * ch, cw, ch); } catch (e) {} }; cell(LOOP.W2, LOOP.H2, sg); cell(LOOP.w, LOOP.h, smg); }
    grab.n++; if (grab.n % 6 === 0) drawMixScreen();
    if (grab.n >= LOOP.n) { clearInterval(iv); done(); }
  }, 1000 / LOOP.fps); });
  if (own) { own.getTracks().forEach(t => t.stop()); el.srcObject = null; }
  let d = ''; for (const q of [0.72, 0.6, 0.5, 0.4, 0.3, 0.22, 0.15]) { d = small.toDataURL('image/jpeg', q); if (d.length < 60000) break; }
  const thumb = Object.assign(document.createElement('canvas'), { width: LOOP.w, height: LOOP.h }); thumb.getContext('2d').drawImage(sheet, 0, 0, LOOP.W2, LOOP.H2, 0, 0, LOOP.w, LOOP.h);
  const L = { id: 'L' + Date.now().toString(36), sheet, thumb, d: d.length < 60000 ? d : '' };
  grab.loops.unshift(L); while (grab.loops.length > 4) grab.loops.pop();
  grab.on = false;
  showLoop(L);
  toast('Loop grabbed: on the CYCLOWALL now (also in VISUALS > Video)', 2500); if (videoPage && vpFolder === 'Video') vpLoad(); else drawMixScreen();
}
function showLoop(L) {   // #441 a grabbed loop on the CYCLOWALL (RETRO-SCENE shows it)
  if (ledMode !== 'retro') setLedMode('retro');
  ledFx.s = 'loop'; ledFx.li = Math.max(0, grab.loops.indexOf(L)); ledFx.loop = L; ledFx.loopT0 = performance.now(); ledFx.sBar = ledFx.bar; drawMixScreen();
}
const retroIcon = new Image(); retroIcon.onload = () => { if (toolsPage === 'wall') drawMixScreen(); }; retroIcon.src = 'retroscene.png';   // the owner's RETRO SCENE disk
var ledPreCam, ledLastOn, ledLastVis, ledLastBack, cycloBg;   // #545 cycloBg: the CYCLOWALL page's 'OFF: BG VISUALS' step; any other OFF is black   // #538 (see toggleDjCam / cycloOffCycle below); var with no value: setLedMode may run before this line
function setLedMode(m, kind) {
  if (m === 'clips') {   // #439 kind: 'video' = CLIPS, 'image' = PICTURES (the WALL page's tiles); none = the whole LED LIST
    led.kind = kind || null;
    if (!led.pool().length) { if (kind) { toast(kind === 'image' ? 'No pictures in the CYCLOWALL LIST (VISUALS > Images > + CYCLOWALL)' : 'No clips in the CYCLOWALL LIST (VISUALS > Video > + CYCLOWALL)', 3000); return; } m = 'decks'; }
  }
  if (!isFxMode(m)) fxTex = null;
  if (m === 'vdancer') vdLoad(); else if (vd.vid && !vd.vid.paused) vd.vid.pause();   // #442
  if (isLive(m) && !livePossible()) m = 'off';   // #238 needs the phone linked
  if (m === 'screen' && !(phoneScreen && livePossible())) m = 'off';   // #358
  if (m !== 'clips' && led.on) led.stop();
  if (m === 'cam') m = 'program';   // #769 an old saved DirroDj📹 becomes PROGRAM
  if (isLive(ledMode) && !isLive(m) && spect && spect.liveCam && !streamPhone()) spect.liveCam(false);   // #331 unless the stream uses it
  if (m === 'cam' && ledMode !== 'cam') ledPreCam = { m: ledMode, kind: led.kind };   // #538 what DirroDJ📹 goes back to
  if (m !== 'off') ledLastOn = { m, kind: m === 'clips' ? led.kind : null };   // #538 the OFF ⟳ cycle comes back ON to this
  if (m !== 'off' && m !== 'cam') ledLastVis = ledLastOn;
  ledMode = m; cycloBg = false;   // #545 (cycloOffCycle sets it again for OFF: BG VISUALS)
  if (m === 'clips') led.playRandom();
  else if (isLive(m)) spect.liveCam(true, m === 'solo', pcamOpts());
  else if (isFxMode(m)) { ledFx.t0 = performance.now(); ledFx.s = 'dancer'; ledFx.sBar = ledFx.autoBar = ledFx.bar; fxPaint(); }   // #439
  drawMixScreen();
}
// #538 (owner) DirroDJ📹 switches only the DirroDJ avatar camera on the CYCLOWALL: off goes back to what the CYCLOWALL showed
// before (or the last visual), never CYCLOWALL OFF. The CYCLOWALL page's OFF ⟳ steps: ON (any source) > OFF with the background
// visuals > DOME only > back ON to the last state (and the backdrop it had).
function restoreLed(s, fb) {
  if (s && s.m !== 'off') { if (s.m === 'clips') setLedMode('clips', s.kind || undefined); else setLedMode(s.m); }
  if ((!s || ledMode !== s.m) && fb && ledMode !== fb) setLedMode(fb);
}
function toggleDjCam() {
  if (ledMode !== 'cam') { if (!djcam) { toast('DirroDJ📹: no avatar camera yet', 2000); return; } setLedMode('cam'); return; }
  const p = ledPreCam && ledPreCam.m !== 'cam' && ledPreCam.m !== 'off' ? ledPreCam : ledLastVis; ledPreCam = null;
  restoreLed(p, 'mandel');
}
function setBackdrop(v) { if (streamer) streamer.setShowOpt('backdrop', v); else setDome(v === 'dome'); }
function curBackdrop() { return dome.on ? 'dome' : 'none'; }   // #769
var cycloGeoWas = false;   // #755 (unused since #758)
// #758 (owner) the CYCLOWALL is a state you can read off the tablet: ON (the curved wall is drawn) > OFF (no wall, no backdrop)
// > BG: VISUALS (no wall, the clip list plays behind) > DOME (no wall, the dome switches on) > ON. The tile shows where you ARE.
function cycloState() { return facetWall && facetWall.on ? 'on' : 'off'; }   // #769 just ON / OFF (BG: VISUALS gone, DOME is its own switch)
function cycloWallOut() { if (facetWall && !facetWall.on) facetWall.setOn(true); }
function setCycloState(st) {   // #769 ON: the wall comes out with its last picture; OFF: the wall goes and its picture stops (nothing decodes for it)
  if (st === 'on') { if (ledMode === 'off') restoreLed(ledLastOn, 'mandel'); cycloWallOut(); toast('CYCLOWALL ON: ' + LED_LABEL[ledMode].replace('CYCLOWALL ', ''), 1800); }
  else { if (facetWall && facetWall.on) facetWall.setOn(false); if (ledMode !== 'off') setLedMode('off'); toast('CYCLOWALL OFF', 1500); }
  drawMixScreen();
}
const CYC_NEXT = { on: 'off', off: 'on' }, CYC_NAME = { on: 'ON', off: 'OFF' };
function cycloOffCycle() { setCycloState(CYC_NEXT[cycloState()]); }
// #730 VISUALS page CYCLOWALL ⟳ (owner): ... SOLO > DOME (the CYCLOWALL off and the last pano as the dome) > CLIPS ... Leaving DOME
// puts back the backdrop it had before.
var visDomeBack;
function visCycle() {   // #758 the same states as the CYCLOWALL page
  if (cycloState() !== 'on' && ledMode === 'off') { setCycloState('on'); return; }
  let n = nextLedMode(ledMode);
  if (n === 'off') n = nextLedMode('off');   // #769 loops round the sources (no DOME step)
  setLedMode(n); cycloWallOut(); drawMixScreen();
}
// #731 (owner) the CYCLOWALL button: if the wall isn't in the scene, it comes out as a 150 degree cyclorama behind the robot DJ
// (screen mode: it shows the CYCLOWALL picture) and the CYCLOWALL switches to DirroDj📹; then the CYCLOWALL page opens.
var djLastRig;
function openCycloWall() {
  if (facetWall && !facetWall.on) {
    const dj = djLastRig || new THREE.Vector3(mixer.position.x, 1.6, mixer.position.z + 0.62);
    facetWall.set('arc', 150); facetWall.setMode('screen', false);
    facetWall.obj.position.set(dj.x, 0, dj.z); facetWall.obj.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);   // panels behind the DJ (the DJ faces -z)
    facetWall.setOn(true);
    if (ledMode === 'off') restoreLed(ledLastOn, 'mandel'); toast('CYCLOWALL behind the DJ', 2000);   // #769 no more DirroDj📹
  }
  setTools('wall');
}
function visCycLabel() { const st = cycloState(); return ledMode !== 'off' ? LED_LABEL[ledMode] : 'CYCLOWALL ' + CYC_NAME[st]; }
function cycloOffLabel() { return CYC_NAME[cycloState()] + ' ⟳'; }   // #758 where it IS
// #589 SCREEN portal frames: one shared feed. CYCLOWALL = what the CYCLOWALL shows (redrawn from the same 2D layers the stream uses,
// 640x360 at ~20 fps, no extra decoding), IMAGE = a still from the library, VIDEO = a library clip, looped and muted (one decoder
// for every screen). Closed again as soon as no SCREEN frame is out.
var pfeed = null, pScrLast = null;
function pScrMem() { if (!pScrLast) { try { pScrLast = JSON.parse(localStorage.getItem('vire.portalScr') || 'null'); } catch (e) {} pScrLast = pScrLast || { image: null, video: null }; } return pScrLast; }
function pScrSet(src, name, folder) {
  if (!portals) return; const m = pScrMem();
  if (src !== 'cyclo') { m[src] = { name, folder }; try { localStorage.setItem('vire.portalScr', JSON.stringify(m)); } catch (e) {} }
  portals.setScreenSrc({ src, name, folder });
  toast(portals.screenN ? `Portal screens: ${src === 'cyclo' ? 'CYCLOWALL' : name}` : `Portal screens set to ${src === 'cyclo' ? 'CYCLOWALL' : name}. Make a frame a SCREEN on PORTALS SETUP (TYPE) to see it.`, 3000);
  drawMixScreen();
}
function pScrStep() {
  if (!portals) return; const order = ['cyclo', 'image', 'video'], next = order[(order.indexOf(portals.scrSrc.src) + 1) % 3], m = pScrMem()[next];
  if (next !== 'cyclo' && !(m && m.name)) { portals.setScreenSrc({ src: next }); toast(`No ${next} picked yet: VISUALS > ${next === 'image' ? 'Images' : 'Video'}, pick one, → PORTAL`, 3500); drawMixScreen(); return; }
  pScrSet(next, m ? m.name : '', m ? m.folder : '');
}
function portalFeed() {
  const S = portals.scrSrc, P = pfeed || (pfeed = { cv: null, g: null, tex: null, t: 0, key: '', mtex: null, w: 0, h: 0, el: null, url: '', img: null });
  if (S.src === 'cyclo' || !S.name) {
    if (S.src !== 'cyclo') return null;
    if (P.key !== 'cyclo') { pfeedMediaClose(); P.key = 'cyclo'; }
    if (!P.cv) { P.cv = document.createElement('canvas'); P.cv.width = 640; P.cv.height = 360; P.g = P.cv.getContext('2d'); P.tex = new THREE.CanvasTexture(P.cv); P.tex.colorSpace = THREE.SRGBColorSpace; }
    const now = performance.now();
    if (now - P.t > 50) {
      P.t = now; const g = P.g, W = 640, H = 360, ws = streamer && streamer.env && streamer.env.wallSource, layers = (ws && ws()) || [];
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#050507'; g.fillRect(0, 0, W, H);
      for (const L of layers) {
        if (!L || !L.el || L.gain === 0) continue; const el = L.el, ew = el.videoWidth || el.width || 0, eh = el.videoHeight || el.height || 0; if (!ew || !eh) continue;
        const k = Math.max(W / ew, H / eh), dw = ew * k, dh = eh * k;
        g.globalAlpha = L.gain == null ? 1 : Math.min(1, L.gain); g.globalCompositeOperation = L.add ? 'lighter' : 'source-over';
        try { if (L.flip) { g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); g.restore(); } else g.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch (e) {}
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; P.tex.needsUpdate = true;
    }
    return { tex: P.tex, w: 640, h: 360 };
  }
  const key = S.src + ':' + (S.folder || '') + '/' + S.name;
  if (P.key !== key) { pfeedMediaClose(); P.key = key; loadPortalMedia(S, key); }
  return P.mtex && P.w ? { tex: P.mtex, w: P.w, h: P.h } : null;
}
async function loadPortalMedia(S, key) {
  const f = await media.getFile(S.folder || (S.src === 'video' ? 'Video' : 'Images'), S.name).catch(() => null);
  if (!f) { if (pfeed && pfeed.key === key) toast('Portal screen: ' + S.name + ' is not in this headset\'s library', 3000); return; }
  if (!pfeed || pfeed.key !== key) return;
  if (S.src === 'image') {
    const b = await createImageBitmap(f, { imageOrientation: 'flipY' }).catch(() => null); if (!b) return;
    if (!pfeed || pfeed.key !== key) { b.close(); return; }
    const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; pfeed.img = b; pfeed.mtex = t; pfeed.w = b.width; pfeed.h = b.height;
  } else {
    const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; pfeed.url = URL.createObjectURL(f); v.src = pfeed.url; pfeed.el = v; v._vname = f.name;   // #832
    v.addEventListener('loadeddata', () => { if (!pfeed || pfeed.el !== v) return; const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; pfeed.mtex = t; pfeed.w = v.videoWidth; pfeed.h = v.videoHeight; v.play().catch(() => {}); }, { once: true });
    v.play().catch(() => {});
  }
}
function pfeedMediaClose() {
  if (!pfeed) return; if (pfeed.mtex) { pfeed.mtex.dispose(); pfeed.mtex = null; } if (pfeed.img) { try { pfeed.img.close(); } catch (e) {} pfeed.img = null; }
  if (pfeed.el) { pfeed.el.pause(); pfeed.el.removeAttribute('src'); pfeed.el.load(); pfeed.el = null; } if (pfeed.url) { URL.revokeObjectURL(pfeed.url); pfeed.url = ''; } pfeed.w = pfeed.h = 0;
}
setInterval(() => { if (pfeed && pfeed.key && (!portals || !portals.screenN)) { pfeedMediaClose(); pfeed.key = ''; } }, 1000);   // no SCREEN frame out: stop decoding
function setNeonScale(s) { s = clamp(s, 0.3, 4); neon.scale.setScalar(s); neon.userData.setLodScale(s); if (stage) stage.items.neon.base = NEON.R * s; return s; }
function saveNeonScale() { try { localStorage.setItem('vire.neonScale', String(neon.scale.x)); } catch (e) {} }
try { const s = parseFloat(localStorage.getItem('vire.neonScale')); if (s > 0) { neon.scale.setScalar(clamp(s, 0.3, 4)); neon.userData.setLodScale(neon.scale.x); } } catch (e) {}
// one flight case (owner, #84): the second case under the record crate is gone; the crate has no gravity, so it
// stands on the floor, on the milk crate or (in passthrough) on real furniture wherever it is let go
window.__vireStage = 'building flight case';
const cases = { caseA: new FlightCase('caseA', 1.3, 0.52, 0.88) };
loadCaseKit('models/flight_case_kit.glb', loadBaked).then(() => { for (const c of Object.values(cases)) c.build(); }).catch(e => console.warn('flight case kit not loaded, keeping the procedural case', e));   // #135
const stage = new Stage(rig, {
  deckA: { obj: deckGroups[0], base: 0.018 },
  deckB: { obj: deckGroups[1], base: 0.018 },
  mixer: { obj: mixer, base: 0 },
  crate: { obj: crateRig, base: 0 },
  milk: { obj: milk, base: 0 },
  ...Object.fromEntries(Object.entries(extraMilk).map(([k, m]) => [k, { obj: m, base: 0 }])),
  neon: { obj: neon, base: NEON.R * neon.scale.x },
}, cases, {
  // #348 (owner) reset: the blue milk crate just right of the DJ's feet (the DJ stands at rig (0.05, 0, 0.62)), long side
  // along the case, and the record crate standing on it, its front turned to the DJ: everything within reach of the case
  items: { deckA: [-DECK_X, 0.898, 0, 0], deckB: [DECK_X, 0.898, 0, 0], mixer: [0, 0.88, 0, 0], crate: [0.55, MILK.H, 0.62, -Math.PI / 2], milk: [0.55, 0, 0.62, 0], milk2: [-1.0, 0, 0.68, 0.35], milk3: [-1.47, 0, 0.3, 0.2], milk4: [-1.47, 0, 0.83, 0.2], milk5: [-1.0, 0, 1.21, 0.35], milk6: [-1.47, 0, 1.36, 0.2], neon: [0, 1.45, -0.5, 0] },
  cases: { caseA: [0, 0, 0, 0, 1.3, 0.52, 0.88] },
});
const MOVABLE = new Proxy({}, { get: (_, k) => stage.object(k) });
// #378 GEAR LOCKDOWN: the decks and the mixer can't be picked up or turned (hand, controller or mouse) while it is on. It is ON every time the app starts (not
// saved), so a stray grab can't push them off the flight case top; the button is on DJ TOOLS. The flight cases, the crate, the LED wall and the rest are not locked.
let gearLock = true, gearLockToastT = 0;
const GEAR_LOCK_KEYS = new Set(['deckA', 'deckB', 'mixer']);
const gearLocked = key => gearLock && GEAR_LOCK_KEYS.has(key);
function gearLockMsg() { const t = performance.now(); if (t - gearLockToastT > 2500) { gearLockToastT = t; toast('GEAR LOCKDOWN is on: decks and mixer stay put (DJ TOOLS to unlock)', 2800); } }
// #378 the turntables turn in 45 degree steps (hand twist, thumbstick, mouse wheel / Shift-drag), so battle mode (decks turned 90) is two clean steps, not fiddly
const DECK_STEP = Math.PI / 4, isDeckKey = k => k === 'deckA' || k === 'deckB';
const snapDeck = (k, y) => isDeckKey(k) ? Math.round(y / DECK_STEP) * DECK_STEP : y;
// #337 GOPRO: starts on the audience side of the mixer, just over its far edge, facing the DJ (the BOOTH angle)
const gopro = CAMERA_ROLE ? null : new GoPro(rig, () => ({ p: new THREE.Vector3(mixer.position.x, deckGroups[0].position.y + DECK.H + 0.3, mixer.position.z - 0.55), yaw: Math.PI }));
// #389 GOPRO2 (owner): a second action camera, by default overhead: above the mixer and decks, looking straight down
if (gopro) { gopro.defZoom = 'wide'; try { if (!localStorage.getItem('vire.gpWide732')) { gopro.setZoom('wide'); localStorage.setItem('vire.gpWide732', '1'); } } catch (e) {} }   // #732 the main GoPro starts WIDE
const gopro2 = CAMERA_ROLE ? null : new GoPro(rig, () => ({ p: new THREE.Vector3(mixer.position.x, deckGroups[0].position.y + DECK.H + 1.4, mixer.position.z), yaw: 0, pitch: -Math.PI / 2 }), 'vire.gopro2', 'wide', { selfie: true });
// #406 LASER: one movable head; start spot behind the DJ, 2.1 m up, firing forward (-z) over his head toward the audience side
const laser = CAMERA_ROLE ? null : new Laser(rig, () => ({ p: new THREE.Vector3(mixer.position.x, 2.1, mixer.position.z + 0.9), yaw: 0, pitch: -0.1 }));
let laserTapT = 0;
// #411 REAL WORLD (passthrough, Quest 3; #408 depth test: clean, no frame cost). Occlusion: three r169 draws the headset's
// depth map into the depth buffer by itself once the session has depth-sensing (getDepthSensingMesh). We patch its
// shader: colour writes off (it wrote none of its own: could paint passthrough black) and the real surface pushed back
// 3 cm + 2 % of its distance, so things drawn right at a real surface (3D hands / glove on your real hands, gear on a
// real table, the neon's glow on the wall) still show. Assumes the Quest's depth convention seen in #408c: near 0.1 m,
// far infinite (window depth = 1 - near / z). Room: the Space Setup planes (walls, ceiling, floor, tables...) in rig
// space, refreshed 10 times a second, for the laser's beams to stop on.
let roomT = 0;
const roomCache = new Map();   // XRPlane -> { t, poly, inv, q }
const _rwM = new THREE.Matrix4(), _rwI = new THREE.Matrix4();
function patchOcclusion(m) {
  m.userData.vireOcc = true; const mat = m.material; mat.colorWrite = false;
  mat.uniforms.uNear = { value: 0.1 }; mat.uniforms.uBias = { value: 0.03 };
  mat.fragmentShader = `uniform sampler2DArray depthColor; uniform float depthWidth; uniform float depthHeight; uniform float uNear; uniform float uBias;
void main() {
  vec2 coord = vec2(gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight); float layer = 0.0;
  if (coord.x >= 1.0) { coord.x -= 1.0; layer = 1.0; }
  float d = texture(depthColor, vec3(coord, layer)).r;
  if (d >= 0.99999) { gl_FragDepth = d; return; }
  float z = uNear / max(1.0 - d, 1e-6); z += uBias + 0.02 * z;
  gl_FragDepth = 1.0 - uNear / z;
}`;
  mat.needsUpdate = true;
}
// #413 the depth map lifted back into the room through the depth camera's own projection / pose (RealDepth): lines up
// close to the headset, unlike three's screen-space copy (#411 owner: real hand / controller ~5 cm above the drawn one).
// three's own occluder stays as the fallback if the depth info can't be read. The laser gets the same depth view.
let realDepth = null, rdBinding = null, rdSession = null, rgbd = null;   // #520 rgbd: GRAB RGB-D
const cxQ = []; let cxQn = 0;   // #524 STAR IN IT messages from the relay waiting for DirroVJ (stream.js _stuSync sends them while it is linked and allowed)
// #415 HEADSET CAM AUTO FIT (CAM FIT page): 9 crosshairs on the camera picture; the controller's front tip on each + trigger
let fitNudge = null;   // #745 CAM FIT: drag on the picture = turn / tilt
const camCal = { on: false, k: 0, samples: [], prev: {}, msg: '', handsWas: false, T: CAL_TARGETS, quick: false };   // #745 T: the crosses (9, or 3 for QUICK FIT)
const _ccM = new THREE.Matrix4(), _ccH = new THREE.Matrix4(), _ccV = new THREE.Vector3();
function camCalStart(quick) {
  const S = streamer; if (!S) return;
  if (!renderer.xr.isPresenting) { camCal.msg = (quick ? 'QUICK FIT' : 'AUTO FIT') + ' runs in the headset (passthrough).'; drawMixScreen(); return; }
  camCal.quick = !!quick; camCal.T = quick ? QUICK_TARGETS : CAL_TARGETS;
  if (S.source !== 'headset') S.setSource('headset');
  camCal.handsWas = !!S.showOpt.handsReal; if (!camCal.handsWas) S.setShowOpt('handsReal', true);   // drawn hands / controllers would cover the real tip in the picture
  if (!S.testing && !S.live) S.setTesting(true);
  Object.assign(camCal, { on: true, k: 0, samples: [], prev: {}, msg: '' }); drawMixScreen();
}
function camCalStop(msg) {
  camCal.on = false; if (streamer && !camCal.handsWas) streamer.setShowOpt('handsReal', false);
  camCal.msg = msg || ''; drawMixScreen();
}
function camCalStep() {   // per frame while on: a trigger press = one sample at the current crosshair
  if (!camCal.on || !renderer.xr.isPresenting) return;
  const ses = renderer.xr.getSession(), frame = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(); if (!ses || !frame || !ref) return;
  for (const src of ses.inputSources) {
    const gp = src.gamepad; if (!gp || !src.gripSpace) continue;
    const key = src.handedness || 'x', down = !!(gp.buttons[0] && gp.buttons[0].pressed), was = camCal.prev[key]; camCal.prev[key] = down;
    if (!down || was) continue;
    const pose = frame.getPose(src.gripSpace, ref); if (!pose) continue;
    _ccM.fromArray(pose.transform.matrix); _ccV.set(0, -0.007, -0.05).applyMatrix4(_ccM);   // the controller's front tip (#140), in the room
    _ccH.copy(renderer.xr.getCamera().matrixWorld).invert(); _ccV.applyMatrix4(_ccH);         // -> the headset's own frame
    const S = streamer, W = S.canvas.width, H = S.canvas.height, t = camCal.T[camCal.k];
    camCal.samples.push({ P: _ccV.toArray(), px: [t[0] * W, t[1] * H] }); camCal.k++;
    if (camCal.k >= camCal.T.length) {
      const r = solveCamFit(camCal.samples, W, H, S.fit, camCal.quick ? { min: 3, pw: 600 } : {});   // #745 QUICK FIT keeps the position close to the last full fit
      if (!r) { camCalStop((camCal.quick ? 'QUICK' : 'AUTO') + ' FIT failed: try again, with the tip exactly on each cross.'); return; }
      for (const [k, v] of Object.entries(r.fit)) S.setFit(k, v);
      camCalStop(`${camCal.quick ? 'QUICK' : 'AUTO'} FIT done: ${r.rms.toFixed(1)} px off on average${r.rms > 12 ? ' (high: run it again)' : ''}. Turn your head: if the gear trails the picture, raise LAG.`);
    } else drawMixScreen();
    return;
  }
}
function stepRealWorld(dt) {
  if (!arMode || !renderer.xr.isPresenting) { if (realDepth) realDepth.clear(); if (laser) laser.setDepth(null); if (mprops) mprops.setDepth(null); if (rgbd) rgbd.tick(performance.now(), false); return; }
  const hasD = renderer.xr.hasDepthSensing && renderer.xr.hasDepthSensing();
  const occ = hasD ? renderer.xr.getDepthSensingMesh() : null;
  let rdOk = false;
  if (hasD && !CAMERA_ROLE) {
    const ses = renderer.xr.getSession();
    if (ses !== rdSession) { rdSession = ses; rdBinding = null; try { rdBinding = new XRWebGLBinding(ses, renderer.getContext()); } catch (e) { console.warn('XRWebGLBinding', e); } }
    if (!realDepth) realDepth = new RealDepth(scene);
    const frame = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace(), vp = frame && ref ? frame.getViewerPose(ref) : null;
    rdOk = realDepth.update(vp && vp.views, rdBinding, renderer.xr.getDepthTexture());
    realDepth.on = settings.occlusion !== false;
  }
  if (rgbd) rgbd.tick(performance.now(), rdOk);   // #520 while this frame's depth texture is valid
  if (occ) { if (!occ.userData.vireOcc) patchOcclusion(occ); occ.visible = !rdOk && settings.occlusion !== false; }   // fallback only
  if (laser) laser.setDepth(rdOk && settings.roomHits !== false && laser.on ? realDepth.laserData() : null);   // beams stop at real hands / people
  if (mprops) mprops.setDepth(rdOk && settings.roomHits !== false ? realDepth.laserData() : null);   // #480 MOVIE PROPS fog is soft against real walls / people
  roomSnapTick(dt);   // #592
  if (!laser || !laser.on) return;
  roomT += dt; if (roomT < 0.1) return; roomT = 0;
  const frame = renderer.xr.getFrame(), ref = renderer.xr.getReferenceSpace();
  if (settings.roomHits === false || !frame || !ref || !frame.detectedPlanes) { laser.setRoom(null); return; }
  rig.updateMatrixWorld(); _rwI.copy(rig.matrixWorld).invert();
  const list = [], seen = new Set();
  for (const p of frame.detectedPlanes) {
    const pose = frame.getPose(p.planeSpace, ref); if (!pose) continue;
    let e = roomCache.get(p);
    if (!e || e.t !== p.lastChangedTime) { e = { t: p.lastChangedTime, poly: new Float32Array(p.polygon.flatMap(v => [v.x, v.z])), inv: new THREE.Matrix4(), q: new THREE.Quaternion() }; roomCache.set(p, e); }
    _rwM.fromArray(pose.transform.matrix).premultiply(_rwI);   // plane -> rig
    e.q.setFromRotationMatrix(_rwM); e.inv.copy(_rwM).invert();
    list.push(e); seen.add(p);
  }
  for (const k of roomCache.keys()) if (!seen.has(k)) roomCache.delete(k);
  laser.setRoom(list);
}
const laserPv = { c: document.createElement('canvas') };   // #407 the Workbench page's scope preview (phosphor trails)
function laserTap() {   // tap = on / off; double-tap = back to its start spot, on
  if (!laser) return; const now = performance.now();
  if (now - laserTapT < 700) { laserTapT = 0; laser.reset(); laser.setOn(true); toast('Laser back at its start', 1500); drawMixScreen(); return; }
  laserTapT = now; laser.setOn(!laser.on); drawMixScreen();
}
const gpActive = () => gopro && gopro.on ? gopro : gopro2 && gopro2.on ? gopro2 : null;   // the one that is the camera now (only one at a time)
let goproTapT = 0, goproTapWas = false, goproTapId = '';
// #338 GOPRO is an AVACAM angle: picking it brings the GoPro out (FRONT / FADERS put it away). STREAM page GOPRO button:
// tap = GOPRO angle on / back to FRONT; double-tap (within 0.35 s) on either button = the GoPro back to its start spot, on.
function goproTap(id = 'gopro') {   // #389 / #530 for GOPRO and GOPRO2: tap = select (or switch between GOPRO and GOPRO2), double-tap = back to its start spot, on
  const gp = id === 'gopro2' ? gopro2 : gopro; if (!gp) return; const now = performance.now();
  if (now - goproTapT < 700 && goproTapId === id) { goproTapT = 0; gp.reset(); if (streamer) { if (streamer.source === 'headset' || streamer.source === 'pcam') streamer.setSource('show'); if (streamer.stu.on && streamer.stu.mode !== 'show') streamer.setStudio('mode', 'show'); } setDjPreset(id); toast((id === 'gopro2' ? 'GOPRO2' : 'GOPRO') + ' back at its start', 1500); return; }
  goproTapT = now; goproTapId = id; goproTapWas = gp.on;
  const inShow = !streamer || (streamer.source !== 'headset' && streamer.source !== 'pcam' && (!streamer.stu.on || streamer.stu.mode === 'show'));
  if (!inShow && streamer) { if (streamer.source === 'headset' || streamer.source === 'pcam') streamer.setSource('show'); if (streamer.stu.on && streamer.stu.mode !== 'show') streamer.setStudio('mode', 'show'); }
  setDjPreset(inShow && gp.on ? (id === 'gopro' ? 'gopro2' : 'gopro') : id);
}
// #523 / #530 SHOWTIME! from DirroVJ's desk: the same camera pick and OBJECTS toggles as the tablet's SHOWTIME! page (the tablet stays in charge;
// whatever was tapped last wins). Only from a DirroVJ the DJ allowed. The state goes back in the 'stu' message (showState below).
const VJ_SHOW_OPTS = ['neon', 'panel', 'chalk', 'gear', 'robot', 'scroll', 'np', 'logo', 'chat'];
function vjShow(m) {
  const S = streamer; if (!S) return; let what = '';
  if (m.cam) {
    const k = m.cam;
    if ((k === 'gopro' && gopro) || (k === 'gopro2' && gopro2)) {
      if (S.source !== 'show') S.setSource('show');   // #544 from CARD / DirroDj📹 / PHONE too (only HEADSET / WEBCAM switched back before, so the GoPro never came out)
      if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show');
      if (djSet.preset !== k) goproPick(k); else setDjPreset(k);
      what = k.toUpperCase();
    } else if (k === 'headset') {
      if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show');
      S.setSource('headset'); what = 'HEADSET CAM';
    } else if (k === 'pcam') {
      if (S.stu.on) S.setStudio('mode', 'cam'); else S.setSource('pcam');
      what = 'WEBCAM';
    }
  }
  if (m.render) { S.setStudio('local', m.render === 'laptop'); what = 'RENDER: ' + (m.render === 'laptop' ? 'LAPTOP' : 'QUEST'); }   // #748 the desk's RENDER badge
  if (m.opt === 'dome') { S.setShowOpt('backdrop', m.v ? 'dome' : 'none'); what = 'DOME ' + (m.v ? 'on' : 'off'); }
  else if (m.opt && VJ_SHOW_OPTS.includes(m.opt)) { S.setShowOpt(m.opt, !!m.v); what = m.opt.toUpperCase() + (m.v ? ' on' : ' off'); }
  if (what) { drawMixScreen(); toast('DirroVJ: SHOWTIME! ' + what, 1200); }
}
function vjShowState() {
  const S = streamer; if (!S) return null; const O = S.showOpt, o = {};
  for (const k of VJ_SHOW_OPTS) o[k] = !!O[k]; o.dome = O.backdrop === 'dome';
  const isWeb = S.source === 'pcam' || (S.stu.on && S.stu.mode !== 'show');
  return { cam: isWeb ? 'pcam' : S.source === 'headset' ? 'headset' : S.source === 'show' ? djSet.preset : S.source, o, gp: !!gopro, gp2: !!gopro2 };   // #544 a GoPro button lights only when SHOWTIME! is on air
}
function goproPick(id) {   // #389 the SHOWTIME! camera row: select it; double-tap = back to its start spot
  const gp = id === 'gopro2' ? gopro2 : gopro; if (!gp) return; const now = performance.now();
  if (streamer && streamer.stu.on && streamer.stu.mode !== 'show') streamer.setStudio('mode', 'show');
  if (now - goproTapT < 700 && goproTapId === id && djSet.preset === id) { goproTapT = 0; gp.reset(); setDjPreset(id); toast((id === 'gopro2' ? 'GOPRO2' : 'GOPRO') + ' back at its start', 1500); return; }
  goproTapT = now; goproTapId = id; setDjPreset(id);
}
function goproReset(id) {   // #404 long press on a GOPRO button: back to its start spot, and it is the camera
  const gp = id === 'gopro2' ? gopro2 : gopro; if (!gp) return;
  if (streamer) { if (streamer.source === 'headset' || streamer.source === 'pcam') streamer.setSource('show'); if (streamer.stu.on && streamer.stu.mode !== 'show') streamer.setStudio('mode', 'show'); }
  gp.reset(); setDjPreset(id); toast((id === 'gopro2' ? 'GOPRO2' : 'GOPRO') + ' back at its start', 1500); drawMixScreen();
}
// #404 (owner: GOPRO2 hangs too high to reach) the A button on the right controller brings the GoPro that is the camera to
// that hand: 15 cm in front of the controller, looking where it points. Grip it from there to place it.
let hcamBack = null;   // #881 the source HEADSET CAM replaced (right A)
function gpSummon(st) {
  const gp = gpActive(); if (!gp || !st || !st.grip) return false;
  st.grip.updateMatrixWorld(); const q = st.grip.getWorldQuaternion(new THREE.Quaternion()), p = st.grip.getWorldPosition(new THREE.Vector3());
  p.addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(q), 0.15); p.y += 0.02;
  gp.grab(); gp.hold(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1))); gp.release();
  toast((gp === gopro2 ? 'GOPRO2' : 'GOPRO') + ' in your hand: grip it to place it', 1800); return true;
}
function goproAngleTap() {   // the AVACAM tab's GOPRO angle button: select it; double-tap = back to the start
  if (!gopro) return setDjPreset('gopro'); const now = performance.now();
  if (now - goproTapT < 350 && djSet.preset === 'gopro') { goproTapT = 0; gopro.reset(); setDjPreset('gopro'); toast('GoPro back at the start', 1500); return; }
  goproTapT = now; setDjPreset('gopro');
}
if (gopro) gopro.setOn(djSet.preset === 'gopro', false);   // #338 one switch
if (gopro2) gopro2.setOn(djSet.preset === 'gopro2', false);
function goproToDjcam(gp) {   // the DJ CAM camera (a rig child) takes the GoPro's smoothed pose and zoom
  rig.updateMatrixWorld(); _gpM.copy(rig.matrixWorld).invert().multiply(gp.cam.matrixWorld);
  _gpM.decompose(djcam.cam.position, djcam.cam.quaternion, _gpS);
  if (djcam.cam.fov !== gp.cam.fov) { djcam.cam.fov = gp.cam.fov; djcam.cam.updateProjectionMatrix(); }
  djcam.cam.updateMatrixWorld(true);
}
const _gpM = new THREE.Matrix4(), _gpS = new THREE.Vector3();
// #340 Twitch chat: read-only, anonymous, from the start (channel on the start page, default dirrogate). A floating panel
// (default left of the mixer, turned toward the DJ; grip / pinch moves it) and the tablet CHAT page show it.
// #377 the CHAT PANEL and the CHALKBOARD are two separate objects (they used to be one panel that flipped into a slate, so they shared a spot and
// could not be out together). The panel starts left of the mixer, the chalkboard right of it (mirrored). A chalkboard saved by the old single
// panel moves over to the chalkboard, so it stays where it was; the panel then starts from its own spot.
try { const raw = localStorage.getItem('vire.chatPanel'), o = raw && JSON.parse(raw); if (o && o.board && !localStorage.getItem('vire.chalkboard')) { localStorage.setItem('vire.chalkboard', raw); localStorage.removeItem('vire.chatPanel'); } } catch {}
const chalkboard = CAMERA_ROLE ? null : new WhiteBoard(rig, () => ({ p: new THREE.Vector3(mixer.position.x + 0.75, deckGroups[0].position.y + DECK.H + 0.38, mixer.position.z + 0.05), yaw: -0.94 }), { key: 'vire.chalkboard', boardOnly: true, name: 'chalkboard' });
const boardTools = chalkboard ? makeBoardTools(chalkboard, rig) : null;   // #395 three magnetic markers and the duster
const chatPanel = CAMERA_ROLE ? null : new ChatPanel(rig, () => ({ p: new THREE.Vector3(mixer.position.x - 0.75, deckGroups[0].position.y + DECK.H + 0.38, mixer.position.z + 0.05), yaw: 0.94 }));
let chatDrawPend = false, chatPanelTapT = 0, chalkWipeT = 0;
function chatRedraw() {   // at most ~5 redraws a second
  if (chatDrawPend) return; chatDrawPend = true;
  setTimeout(() => { chatDrawPend = false; if (chatPanel && chatPanel.on) chatPanel.draw(chat, chatRedraw, chatDraft); if (toolsPage === 'chat') drawMixScreen(); }, 200);
}
const chat = CAMERA_ROLE ? null : new TwitchChat(() => chatRedraw());
if (chat && chatChannel.get()) chat.start();
// #342 CHALKBOARD on the TOOLS home page: tap = board out / away (the panel goes back to chat mode, hidden); double-tap =
// board back to its start spot and size
let chalkTapT = 0;
const chalkLbl = () => chalkboard && chalkboard.on ? 'WHITEBOARD: ON' : 'WHITEBOARD';   // #395
// #389 / #530 / #545 from SHOWTIME! and VJ TOOLS: the first tap selects WEBCAM (DirroVJ's webcam or the linked phone / webcam page);
// tapped again it steps to that device's next camera; long press = WEBCAM SETUP. Nothing linked: this device's own camera(s)
// (the PC running desktop DirroDJ; on the Quest the browser offers its headset camera), stepped the same way.
function openPhoneCam(openSetup = false) {
  const S = streamer; if (!S) { toast('Streaming runs on the headset', 2500); return; }
  const camOff = () => {   // #591 the tap after the last camera: WEBCAM off, the stream back on SHOW
    if (spect && spect.camOff) spect.camOff(); localCamClose();
    if (S.stu.on) S.setStudio('mode', 'show'); else S.setSource('show');
    toast('WEBCAM off', 1500); drawMixScreen();
  };
  const next = camOff;   // #729 owner: no camera stepping (it muddled the laptop's cameras); the camera is picked from the list on the VJ desk. A second tap = WEBCAM off
  if (S.stu.on) {
    const was = S.stu.mode !== 'show';
    if (was) { next(); return; }
    S.setStudio('mode', 'cam');   // #735 the chosen GoPro stays out (picture-in-picture on the lower half)
    if (openSetup) setTools('pcam'); else drawMixScreen();
    return;
  }
  const was = S.source === 'pcam', why = pcamReady();
  if (!why) {
    localCamClose();
    if (was) { next(); return; }
    S.setSource('pcam');
    if (openSetup) setTools('pcam'); else drawMixScreen();
    return;
  }
  if (was && localCam.on) { camOff(); return; }   // #729 a second tap = OFF (no stepping)
  localCamOpen(false).then(name => {
    if (!name) { toast(why + ' (and no camera on this device)', 3500); if (openSetup) setTools('pcam'); return; }
    if (!was) S.setSource('pcam');
    toast('WEBCAM: ' + name + ' (this device) · tap again = OFF', 2200);
    if (openSetup && !was) setTools('pcam'); else drawMixScreen();
  });
}
// #545 the fallback webcam: a camera on the device DirroDJ itself runs on (no phone / DirroVJ linked). No pose: a plain picture, no 3D gear.
const localCam = { on: false, video: null, stream: null, id: '', name: '' };
async function localCamOpen(step) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return '';
  const list = async () => { try { return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch (e) { return []; } };
  let devs = await list(), id = localCam.id;
  if (step && devs.length > 1) { const i = devs.findIndex(d => d.deviceId === id); id = devs[(i + 1) % devs.length].deviceId; }
  localCamClose();
  try {
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : {}), width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    if (!localCam.video) { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.autoplay = true; localCam.video = v; }
    localCam.stream = st; localCam.video.srcObject = st; localCam.video.play().catch(() => {});
    const t = st.getVideoTracks()[0], set = t && t.getSettings ? t.getSettings() : {}; localCam.id = set.deviceId || id || '';
    devs = await list(); const d = devs.find(x => x.deviceId === localCam.id); localCam.last = devs.length < 2 || devs.indexOf(d) === devs.length - 1;   // #591
    localCam.name = ((d && d.label) || (t && t.label) || 'camera').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i, '').slice(0, 32); localCam.on = true;
    return localCam.name;
  } catch (e) { console.warn('local webcam', e); return ''; }
}
function localCamClose() {
  if (localCam.stream) for (const t of localCam.stream.getTracks()) t.stop();
  localCam.stream = null; localCam.on = false; if (localCam.video) localCam.video.srcObject = null;
}
setInterval(() => { if (localCam.on && (!streamer || streamer.source !== 'pcam' || streamer.stu.on || livePossible())) localCamClose(); }, 1000);   // off WEBCAM, or a phone / DirroVJ took over
// #734 WEBCAM SETUP: WEBCAMS⟳ steps through the cameras of the linked DirroVJ laptop / phone (or this device's own), CONFIRM switches
const camPick = { list: [], i: 0, cur: '', local: false };
async function camPickLoad() {
  if (spect && spect.camListAsk && pcamReadyLink()) {
    spect.camListAsk(); camPick.local = false;
    for (let k = 0; k < 20 && !(spect.camList && spect.camList.list); k++) await new Promise(r => setTimeout(r, 100));
    const L = spect.camList; camPick.list = L ? L.list : []; camPick.cur = L ? L.cur : '';
  } else {
    let devs = []; try { devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); } catch (e) {}
    camPick.list = devs.map((d, i) => ({ id: d.deviceId, n: (d.label || 'Camera ' + (i + 1)).slice(0, 40) })).filter(d => d.id); camPick.cur = localCam.id; camPick.local = true;
  }
}
function pcamReadyLink() { const S = streamer; return !!(S && (S.stu.on || !pcamReady())); }
async function camPickStep() {   // #735 the list is read on the first tap (starting on the camera in use), then each tap steps and loops round
  const fresh = !camPick.list.length;
  if (fresh) { await camPickLoad(); const j = camPick.list.findIndex(c => c.id === camPick.cur); camPick.i = j >= 0 ? j : 0; }
  else camPickLoad().then(() => { if (camPick.i >= camPick.list.length) camPick.i = 0; drawMixScreen(); });   // refreshed in the background (a camera plugged in)
  if (!camPick.list.length) { toast('No cameras listed (start the webcam once so the browser can name them)', 3000); drawMixScreen(); return; }
  if (!fresh) camPick.i = (camPick.i + 1) % camPick.list.length;   // after the last camera: back to the first
  toast('WEBCAMS: ' + camPick.list[camPick.i].n + ' · CONFIRM to use it', 2000); drawMixScreen();
}
async function camPickConfirm() {
  const c = camPick.list[camPick.i]; if (!c) return;
  if (!camPick.local && spect && spect.camSetDev) { spect.camSetDev(c.id); camPick.cur = c.id; }
  else { localCam.id = c.id; await localCamOpen(false); camPick.cur = localCam.id; if (streamer && streamer.source !== 'pcam' && !streamer.stu.on) streamer.setSource('pcam'); }
  toast('WEBCAM: ' + c.n, 2000); drawMixScreen();
}
function chalkTap() {   // #377 the chalkboard object: tap = out / away; double-tap = back to its start spot and size, out
  if (!chalkboard) return; const now = performance.now();
  if (now - chalkTapT < 350) { chalkTapT = 0; chalkboard.reset(); chalkboard.setOn(true); chalkboard.save(); drawMixScreen(); return; }
  chalkTapT = now; chalkboard.setOn(!chalkboard.on);
  chalkboard.save(); drawMixScreen();
}
function chatPanelTap() {   // tap = panel on / off; double-tap = back to its start spot, on
  if (!chatPanel) return; const now = performance.now();
  if (now - chatPanelTapT < 350) { chatPanelTapT = 0; chatPanel.reset(); chatPanel.setOn(true); }
  else { chatPanelTapT = now; chatPanel.setOn(!chatPanel.on); }
  if (chatPanel.on) chatPanel.draw(chat, chatRedraw); drawMixScreen();
}
if (chatPanel && chatPanel.on) chatPanel.draw(chat, chatRedraw);
// #345 FACETWALL + PORTAL: a faceted backdrop standing beyond the DJ booth (fractal or whatever VIDEOWALL is playing),
// hiding the real room from the passthrough camera, with a real-world window (PORTAL) cut into it -- park that over
// the owner's own floor mirror so the stream still shows him, through the backdrop. Forward-facing only: it does not
// wrap behind the DJ, so turning around still shows the real wall/sofa beyond it (chalkboard / chat territory).
// #346 (owner): PORTALS = up to 6 frames, each any rectangle; PORTALS SETUP (STREAM page) sets the wall (wrap up to 360
// deg round the DJ, height, distance, fractal speed / colour cycle, BEAT), how many frames, and the sky DOME.
const facetWall = CAMERA_ROLE ? null : new FacetWall(rig, renderer, () => ({ p: new THREE.Vector3(mixer.position.x, 0, mixer.position.z + 0.3), yaw: 0 }));   // arc centre by the DJ, panels out in front (the DJ faces -z)
const portals = CAMERA_ROLE ? null : new Portals(rig, i => {   // frame i's start spot, 25 cm in front of the wall: the first in the middle (over the mirror), then 28 deg right, left, right...
  const o = facetWall && facetWall.obj, rr = (facetWall ? facetWall.val('r') : 1.85) - 0.25, a = (i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0) * 28 * Math.PI / 180;
  const yaw0 = o ? new THREE.Euler().setFromQuaternion(o.quaternion, 'YXZ').y : 0, bx = o ? o.position.x : mixer.position.x, bz = o ? o.position.z : mixer.position.z + 0.3;
  const p = new THREE.Vector3(Math.sin(a) * rr, deckGroups[0].position.y + DECK.H + 0.1, -Math.cos(a) * rr).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw0);
  return { p: p.add(new THREE.Vector3(bx, 0, bz)), yaw: yaw0 - a };
});
if (portals) { if (facetWall) portals.cutInto(facetWall.obj); portals.cutInto(skybox.group, { sky: true }); if (traffic) portals.cutInto(traffic.group, { sky: true }); }   // #586/#861 sky & traffic mask cleanly through skylight/window portals
// #592 ROOM SNAP: portal frames sit on the Quest's scanned walls / door frames / window frames / ceiling (Space Setup,
// plane-detection, passthrough only). Placement no longer depends on CAM FIT; the stream only shows CAM FIT's own offset.
const roomScan = portals ? new RoomSnap(rig) : null;
let roomSnapT = 0, roomPinGen = 0, pgSec = 'iron';   // #598 FRAME LOOK tab
const _rsEye = new THREE.Vector3(), _rsY = new THREE.Vector3(), _rsP = new THREE.Vector3(), _rsQ = new THREE.Quaternion(), _rsH = new THREE.Vector2();
function roomEye() { renderer.xr.getCamera().getWorldPosition(_rsEye); rig.updateMatrixWorld(); return rig.worldToLocal(_rsEye); }
function roomSnapTick(dt) {
  const wantP = !!(portals && portals.on && settings.roomSnap !== false), wantW = settings.propSnap !== false && !!(mprops && mprops.hasWallProps());   // #599 WALL SNAP needs the scan too
  const wantD = !!(dirro && dirro.on && settings.roomSnap !== false);   // #876 the Dirrogram phones get the scan (AIM WITH ROOM, walls)
  if (!roomScan || (!wantP && !wantW && !wantD)) return;   // #598 ROOM SNAP off: no plane reading, no re-pinning
  roomSnapT += dt; if (roomSnapT < 0.25) return; roomSnapT = 0;
  roomScan.update(renderer.xr.getFrame(), renderer.xr.getReferenceSpace(), roomEye());
  if (wantP && roomScan.ok && roomScan.gen !== roomPinGen) {   // the scan came in: put saved frames back on their surfaces (tracking may have shifted)
    roomPinGen = roomScan.gen; let n = 0;
    for (const f of portals.active()) { if (!f.snapL || f.held) continue; const e = roomScan.nearest(f.obj.position, [f.snapL], 0.6); if (!e) continue;
      _rsY.set(0, 1, 0).applyQuaternion(f.obj.quaternion); roomScan.pose(e, f.obj.position, _rsY, f.obj.position, f.obj.quaternion); if (f.door) f._floor(); n++; }
    if (n) { portals.save(); toast(`Room scan: ${n} portal frame${n > 1 ? 's' : ''} back on ${n > 1 ? 'their' : 'its'} surface`, 2000); }
  }
}
// #876 the room scan for the Dirrogram phones (rig space): ceiling corners (where two scanned walls' top edges meet, above
// 1.8 m, so they stay visible over a crowd) and walls / ceiling as rectangles (centre, turn, size in plane x / z).
// Made at most every 2 s; rounded so the config only changes when the scan does.
let roomStT = 0, roomSt = null;
const _rsA = new THREE.Vector3(), _rsU = new THREE.Vector3(0, 1, 0), _rsT = new THREE.Vector3(), _rsC = new THREE.Vector3(), _rsQ2 = new THREE.Quaternion(), _rsS = new THREE.Vector3();
function roomState() {
  const now = performance.now(); if (now - roomStT < 2000) return roomSt; roomStT = now;
  if (!roomScan || !roomScan.ok || settings.roomSnap === false) return (roomSt = null);
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, ends = [], w = [];
  for (const e of roomScan.planes) {
    if (e.label !== 'wall' && e.label !== 'ceiling') continue;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const v of e.loc) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.y); z1 = Math.max(z1, v.y); }
    if (x1 - x0 < 0.3 || z1 - z0 < 0.3) continue;
    _rsC.set((x0 + x1) / 2, 0, (z0 + z1) / 2).applyMatrix4(e.M); e.M.decompose(_rsS, _rsQ2, _rsT);
    w.push({ l: e.label === 'ceiling' ? 'c' : 'w', p: [r2(_rsC.x), r2(_rsC.y), r2(_rsC.z)], q: [r3(_rsQ2.x), r3(_rsQ2.y), r3(_rsQ2.z), r3(_rsQ2.w)], w: r2(x1 - x0), h: r2(z1 - z0) });
    if (e.label !== 'wall' || e.pts.length < 3) continue;
    const top = Math.max(...e.pts.map(p => p.y)); if (top < 1.8) continue;
    _rsT.crossVectors(e.n, _rsU).normalize(); let a = null, b = null, ka = 1e9, kb = -1e9;
    for (const p of e.pts) { if (p.y < top - 0.2) continue; const k = p.dot(_rsT); if (k < ka) { ka = k; a = p; } if (k > kb) { kb = k; b = p; } }
    if (a && b && kb - ka > 0.3) ends.push({ e, p: a }, { e, p: b });
  }
  const c = [], used = new Set();
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    if (used.has(i) || used.has(j) || ends[i].e === ends[j].e || ends[i].p.distanceTo(ends[j].p) > 0.45) continue;
    used.add(i); used.add(j); _rsA.copy(ends[i].p).add(ends[j].p).multiplyScalar(0.5); c.push([r2(_rsA.x), r2(_rsA.y), r2(_rsA.z)]);
  }
  return (roomSt = c.length || w.length ? { c: c.slice(0, 8), w: w.slice(0, 12) } : null);
}
// #877 MARK ROOM L / R with a laser: while marking, each controller shows a beam; it stops where it meets a scanned wall,
// ceiling, door or window (green dot = a point can be marked there, red = no scanned surface on that line). The next
// TRIGGER press (after 0.7 s) marks that point. Needs the room scan (Space Setup); bare hands can't mark.
const markLas = (() => {
  const m = new THREE.MeshBasicMaterial({ color: 0x39ff8a, transparent: true, opacity: 0.85, toneMapped: false, depthTest: false });
  const g = new THREE.Group(), beam = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 6), m), dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), m);
  beam.renderOrder = dot.renderOrder = 999; g.add(beam, dot); g.visible = false; scene.add(g); return { g, beam, dot, m };
})();
const _mlO = new THREE.Vector3(), _mlD = new THREE.Vector3(), _mlP = new THREE.Vector3(), _mlE = new THREE.Vector3(), _mlQ = new THREE.Quaternion(), _mlY = new THREE.Vector3(0, 1, 0);
function markRay(st) {   // world ray -> nearest scanned surface; returns { world, rig } or null
  st.ray.updateMatrixWorld(); _mlO.setFromMatrixPosition(st.ray.matrixWorld); _mlD.set(0, 0, -1).transformDirection(st.ray.matrixWorld);
  if (!roomScan || !roomScan.ok) return null;
  rig.updateMatrixWorld(); const o = rig.worldToLocal(_mlO.clone()), d = _mlD.clone().applyQuaternion(rig.getWorldQuaternion(_mlQ).invert());
  let best = null, bt = 30;
  for (const e of roomScan.planes) {
    const dn = d.dot(e.n); if (Math.abs(dn) < 1e-4) continue;
    const tt = _mlE.copy(e.o).sub(o).dot(e.n) / dn; if (tt <= 0.2 || tt >= bt) continue;
    _mlP.copy(o).addScaledVector(d, tt); if (!roomScan.inside(e, _mlP, 0.05)) continue; bt = tt; best = _mlP.clone();
  }
  return best ? { rig: best, world: rig.localToWorld(best.clone()), t: bt } : null;
}
function markRoomTick() {
  const want = !!(dirroMark.want && xr && renderer.xr.isPresenting && dirro); markLas.g.visible = false; if (!want) return;
  const now = performance.now();
  for (const st of xr.inputs) {
    if (!st.connected || st.isHand || !st.source || !st.source.gamepad || !st.ray) continue;
    const hit = markRay(st), end = hit ? hit.world : _mlE.copy(_mlO).addScaledVector(_mlD, 6);
    const L = _mlP.copy(end).sub(_mlO), len = Math.max(0.05, L.length());
    markLas.beam.position.copy(_mlO).addScaledVector(L, 0.5); markLas.beam.scale.set(1, len, 1); markLas.beam.quaternion.setFromUnitVectors(_mlY, L.normalize());
    markLas.dot.position.copy(end); markLas.dot.scale.setScalar(Math.max(1, len / 4)); markLas.m.color.set(hit ? 0x39ff8a : 0xff4040); markLas.g.visible = true;
    const down = !!(st.source.gamepad.buttons[0] && st.source.gamepad.buttons[0].pressed), was = dirroMark.prev[st.i]; dirroMark.prev[st.i] = down;
    if (!down || was || now - dirroMark.t0 < 700) continue;
    if (!hit) { toast(roomScan && roomScan.ok ? 'No scanned wall or ceiling on that line: aim at one' : 'No room scan yet: run Space Setup on the Quest', 2500); xr.buzz && xr.buzz(st, 0.2, 30); continue; }
    const k = dirroMark.want; dirroMark.want = ''; dirro.setBeacon(k, hit.rig);
    toast(`Room point ${k === 'L' ? 'LEFT' : 'RIGHT'} marked, ${hit.t.toFixed(1)} m away`, 2200); xr.buzz && xr.buzz(st, 0.6, 60); drawMixScreen(); break;
  }
}
function snapPortal(f) {   // called each frame while the B laser carries a frame (movieprops.js)
  if (!roomScan || !roomScan.ok || settings.roomSnap === false) { f.snapL = ''; f._sp = null; return; }
  const P = f.obj.position, labels = f.door ? ['wall', 'door'] : ['wall', 'window', 'door', 'ceiling'];
  let e = f._sp && roomScan.planes.includes(f._sp) && Math.abs(roomScan.dist(f._sp, P)) < SNAP_OUT && roomScan.inside(f._sp, P) ? f._sp : null;
  if (!e) e = roomScan.nearest(P, labels, SNAP_IN);
  if (!e) { f.snapL = ''; f._sp = null; return; }
  _rsY.set(0, 1, 0).applyQuaternion(f.obj.quaternion); roomScan.pose(e, P, _rsY, f.obj.position, f.obj.quaternion);
  if (f.door) f._floor(); f.snapL = e.label; f._sp = e;
}
function roomSnapToggle() {   // #598 ROOM SNAP on / off (saved). Off: frames move freely, no Space Setup reading
  settings.roomSnap = settings.roomSnap === false; saveSettings();
  if (settings.roomSnap === false && portals) for (const f of portals.list) if (f) f._sp = null;
  toast(settings.roomSnap === false ? 'ROOM SNAP off: frames no longer stick to scanned walls' : 'ROOM SNAP on: frames stick to scanned walls, doors, windows and the ceiling', 2500); drawMixScreen();
}
// #599 WALL SNAP: a wall decal / graffiti / neon card carried within 15 cm of a scanned wall, door or window lies flat on it
// (5 mm off, 1 cm for neon) and slides along; its own turn in the wall plane is kept; pull 30 cm off to let go. Own toggle.
const _wsZ = new THREE.Vector3(), _wsX = new THREE.Vector3(), _wsY = new THREE.Vector3(), _wsM = new THREE.Matrix4();
function snapProp(p) {
  if (!roomScan || !roomScan.ok || settings.propSnap === false) { p._sp = null; return; }
  const P = p.obj.position, labels = ['wall', 'door', 'window'];
  let e = p._sp && roomScan.planes.includes(p._sp) && Math.abs(roomScan.dist(p._sp, P)) < SNAP_OUT && roomScan.inside(p._sp, P) ? p._sp : null;
  if (!e) e = roomScan.nearest(P, labels, SNAP_IN);
  if (!e) { p._sp = null; return; }
  _wsZ.copy(e.n); _wsY.set(0, 1, 0).applyQuaternion(p.obj.quaternion).addScaledVector(_wsZ, -_wsY.dot(_wsZ));
  if (_wsY.lengthSq() < 1e-6) _wsY.set(0, 1, 0).addScaledVector(_wsZ, -_wsZ.y); _wsY.normalize(); _wsX.crossVectors(_wsY, _wsZ).normalize();
  p.obj.quaternion.setFromRotationMatrix(_wsM.makeBasis(_wsX, _wsY, _wsZ));
  P.addScaledVector(_wsZ, (p.type === 'neon' ? 0.01 : 0.005) - roomScan.dist(e, P)); p._sp = e;
  if (p.placeHandles) p.placeHandles();
}
// #600 SNAP SCAN and #601 SKYLIGHT removed (owner): with ROOM SNAP on, a frame carried near a scanned wall or the ceiling sticks to it;
// a skylight is just a frame (not a doorway) carried up to the ceiling, with TYPE set to PANO
// #597 playback SPEED: the dome's video pano (PANO tab) and the clips on the VIDEO tab (CYCLOWALL / LED wall, the stream's copy,
// SCREEN portals). Deck video vinyl is not touched (it follows the platter). 0.25x .. 2x, saved in settings.
const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
const rateTxt = r => (r === 1 ? '1x' : r + 'x');
function setRate(k, v) { settings[k] = v; saveSettings(); applyRates(); drawMixScreen(); }
function applyRates() {
  const pr = settings.panoRate || 1, vr = settings.vidRate || 1, set = (v, r) => { if (v && v.tagName === 'VIDEO' && Math.abs(v.playbackRate - r) > 0.001) v.playbackRate = r; };
  set(skybox && skybox.tex && skybox.tex.image, pr);
  set(led && led.video, vr); set(sclip.el, vr); set(pfeed && pfeed.el, vr);
}
setInterval(applyRates, 500);
// #832 START FROM (VISUALS > PANO and VIDEO): per video file, the second it starts from and loops back to (skips a black
// intro). Kept in settings.vStart { name: seconds }. Applies to the dome's video pano, the CYCLOWALL clip, the stream's
// clip copy and the SCREEN portal feed (each <video> is tagged with its file name, _vname).
const vDur = {};   // name -> length in seconds (from the file's metadata)
const vStartOf = n => (n && settings.vStart && settings.vStart[n]) || 0;
const vEndOf = n => (n && settings.vEnd && settings.vEnd[n]) || 0;   // #836 <TO: loop end (0 = the file's end)
function stepVStart() {
  let L; try { L = [skyVid, led && led.video, sclip.el, pfeed && pfeed.el]; } catch (e) { return; }   // start-up: some aren't declared yet
  for (const v of L) {
    if (!v || v.tagName !== 'VIDEO' || !v._vname) continue;
    const S = vStartOf(v._vname), d = v.duration, E0 = vEndOf(v._vname);
    if (isFinite(d) && d > 0) vDur[v._vname] = d;
    if ((!S && !E0) || !isFinite(d) || v.readyState < 1) continue;
    const E = E0 && E0 > S + 1 && E0 < d ? E0 : d;
    if (S >= E - 1) continue;
    if (S && v.currentTime < S - 0.2) v.currentTime = S;
    else if (E < d && v.currentTime >= E) v.currentTime = v.loop ? S : d - 0.05;   // #836 <TO: back to FROM (a one-shot clip ends instead)
    else if (S && v.loop && d - v.currentTime < 0.3) v.currentTime = S;   // jump back before the loop wraps to the black start
  }
}
setInterval(stepVStart, 150);
function vLength(folder, name) {   // reads the length once (metadata only), then redraws the tablet
  if (vDur[name] != null || !name) return vDur[name] || 0;
  vDur[name] = 0;
  Promise.resolve(media.getFile(folder, name)).then(f => {
    if (!f) return; const p = document.createElement('video'); p.preload = 'metadata'; p.muted = true; p.src = URL.createObjectURL(f);
    p.onloadedmetadata = () => { vDur[name] = isFinite(p.duration) ? p.duration : 0; URL.revokeObjectURL(p.src); p.removeAttribute('src'); p.load(); drawMixScreen(); };
  }).catch(() => {});
  return 0;
}
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function endSlider(g, x, y, w, h, folder) {   // #836 <TO: the selected video's loop end
  const isVid = !!vpSel && (folder === 'Video' || folder === 'Video pano');
  const d = isVid ? vLength(folder, vpSel) : 0, E = isVid ? vEndOf(vpSel) : 0, S = isVid ? vStartOf(vpSel) : 0;
  tSlider(g, x, y, w, h, '<TO', d ? (E || d) / d : 1, isVid ? (d ? (E ? mmss(E) : 'END') : '…') : '--', v => {
    if (!isVid || !d) return; settings.vEnd = settings.vEnd || {};
    const t = Math.round(v * d); if (t >= d - 1 || t <= S + 1) delete settings.vEnd[vpSel]; else settings.vEnd[vpSel] = t;
    saveSettings(); stepVStart(); drawMixScreen();
  }, !isVid || !d, 50);
}
function startSlider(g, x, y, w, h, folder) {   // the selected thumbnail's START FROM (videos only)
  const isVid = !!vpSel && (folder === 'Video' || folder === 'Video pano');
  const d = isVid ? vLength(folder, vpSel) : 0, S = isVid ? vStartOf(vpSel) : 0;
  tSlider(g, x, y, w, h, 'FROM>', d ? S / d : 0, isVid ? (d ? mmss(S) : '…') : '--', v => {
    if (!isVid || !d) return; settings.vStart = settings.vStart || {};
    const t = Math.round(v * Math.max(0, d - 2)); if (t) settings.vStart[vpSel] = t; else delete settings.vStart[vpSel];
    saveSettings(); stepVStart(); drawMixScreen();
  }, !isVid || !d, 62);   // #835 short label, more room for the bar
}
// #598 SOFT ROOM LIGHT in passthrough (Settings, on by default): the shiny studio environment is swapped for a dim,
// soft, low-contrast one (a plain grey dome: lighter overhead, darker below, no hot spots) and the key light is
// softened, so gear and props stop looking lit by a different room. Back to the studio light when the session ends.
let arSoftEnv = null, arPrev = null;
function softEnvTex() {
  if (arSoftEnv) return arSoftEnv;
  const sc = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vD; void main() { float y = vD.y; vec3 c = mix(vec3(0.16, 0.155, 0.15), vec3(0.42, 0.41, 0.39), smoothstep(-0.6, 0.9, y)); gl_FragColor = vec4(c, 1.0); }' });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
  const pm = new THREE.PMREMGenerator(renderer); arSoftEnv = pm.fromScene(sc, 0.08).texture; pm.dispose(); return arSoftEnv;
}
function applyArLook() {
  const want = arMode && settings.arSoft !== false && !domeLightOn();   // #611 the dome's own light wins while it is on
  if (want) {
    if (!arPrev) arPrev = { env: scene.environment, key: key.intensity };
    if (scene.environment !== softEnvTex()) scene.environment = softEnvTex();
    key.intensity = arPrev.key * 0.55;
  } else if (arPrev) { scene.environment = arPrev.env; key.intensity = arPrev.key; arPrev = null; }
}
setInterval(applyArLook, 1000);   // keeps it applied if the env light is rebuilt mid-session
// #611 DOME LIGHT (PORTALS SETUP toggle, settings.domeLight, default on): while the DOME shows a sky, that sky lights the
// scene: it becomes the environment light (90 %, over the studio base) and the key light aims from its brightest spot,
// in its colour, turned with the dome. Done once per sky change (a video pano: the frame on screen then), never per
// frame, so audio is untouched. Off / dome off: back to Settings > Lighting. In passthrough it replaces SOFT ROOM LIGHT.
let domeLitKey = '', domeCanvas = null;
function domeLightOn() { return !CAMERA_ROLE && settings.domeLight !== false && dome.on && !!skybox.tex; }   // hoisted: applySkyTurn may run first
// #826 an EAC pano's light: unfold the 3x2 cubemap into a small equirect (same face fit as skybox.js eacUV) before it lights the scene
function eacToEqui(src, W = 512) {
  const H = W / 2, sw = src.width || src.videoWidth, sh = src.height || src.videoHeight;
  const a = document.createElement('canvas'); a.width = Math.min(1024, sw); a.height = Math.round(a.width * sh / sw);
  const ga = a.getContext('2d', { willReadFrequently: true }); ga.drawImage(src, 0, 0, a.width, a.height);
  const S = ga.getImageData(0, 0, a.width, a.height).data, AW = a.width, AH = a.height;
  const o = document.createElement('canvas'); o.width = W; o.height = H; const go = o.getContext('2d'), D = go.createImageData(W, H);
  const K = 2 / Math.PI;
  for (let y = 0; y < H; y++) {
    const v = 1 - (y + 0.5) / H, ph = (v - 0.5) * Math.PI, dy = Math.sin(ph), cp = Math.cos(ph);
    for (let x = 0; x < W; x++) {
      const th = 2 * Math.PI * (1 - (x + 0.5) / W), dz = cp * Math.sin(th), dx = -cp * Math.cos(th);
      const ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz); let tx, ty, fu, fv;
      if (ax >= ay && ax >= az) { if (dx > 0) { tx = 1; ty = 1; fu = dz / ax; fv = dy / ax; } else { tx = 1; ty = 0; fu = dy / ax; fv = dz / ax; } }
      else if (az >= ay) { if (dz < 0) { tx = 0; ty = 1; fu = dx / az; fv = dy / az; } else { tx = 2; ty = 1; fu = -dx / az; fv = dy / az; } }
      else { if (dy < 0) { tx = 0; ty = 0; fu = -dx / ay; fv = dz / ay; } else { tx = 2; ty = 0; fu = dx / ay; fv = dz / ay; } }
      const U = (tx + Math.atan(fu) * K + 0.5) / 3, V = (ty + Math.atan(fv) * K + 0.5) / 2;
      const sx = Math.min(AW - 1, Math.max(0, (U * AW) | 0)), sy = Math.min(AH - 1, Math.max(0, ((1 - V) * AH) | 0)), i = (sy * AW + sx) * 4, j = (y * W + x) * 4;
      D.data[j] = S[i]; D.data[j + 1] = S[i + 1]; D.data[j + 2] = S[i + 2]; D.data[j + 3] = 255;
    }
  }
  go.putImageData(D, 0, 0); return o;
}
function domeLightTick() {
  const on = domeLightOn();
  if (on && skybox.isGen && skydome && skydome.active) {
    const gk = 'gen|' + skydome.S.world + '|' + skydome.S.grade + '|' + Math.floor(skydome.S.phase * 12);
    if (gk === domeLitKey) return;
    domeLitKey = gk;
    const al = skydome.analyticalLight();
    envLight.mix = 0.85; domeCanvas = al.canvas;
    envLight.setImage(al.canvas);
    skyKeyLight = al.key;
    skyAvg = panoAvg(al.canvas);
    applyArLook(); applySkyTurn();
    return;
  }
  const vid = on && skybox.tex.isVideoTexture ? skybox.tex.image : null;   // #831 a video pano: wait for a decoded frame, take it again once it has played 3 s (past any fade-in)
  if (vid && (vid.readyState < 2 || !vid.videoWidth)) return;
  const base = on ? (skybox.tex.uuid + '|' + skybox.layout + '|' + skybox.swap + '|' + (dome.eac ? 'eac' : '') + (vid ? '|v' + (vid.currentTime > 3 ? 1 : 0) : '')) : '';   // #826 + EAC
  const per = settings.domeLightSec ?? 30;   // #834 a video pano: grab again every `per` s (0 = once), faded in over 2 s
  const k = base + (vid && per > 0 ? '|t' + Math.floor(performance.now() / (per * 1000)) : ''), fade = !!vid && !!domeLitKey && domeLitKey.split('|t')[0] === base;
  if (k === domeLitKey && (!on || envLight._lastSrc === domeCanvas)) return;   // also re-applies if Settings > Lighting replaced it (start-up race)
  const was = domeLitKey; domeLitKey = k;
  if (on) {
    try {
      let c = skybox.lightStill || leftEyeCanvas(skybox.tex.image, skybox.layout, skybox.swap, 1024);   // still: kept at load; video: this frame
      if (dome.eac) c = eacToEqui(c);   // #826
      envLight.mix = 0.9; domeCanvas = c;
      if (fade) { envLight.fadeTo(c, 2000); fadeKeyLight(brightestDir(c), 2000); }   // #834
      else { envLight.setImage(c); skyKeyLight = brightestDir(c); }
      skyAvg = panoAvg(c);
    } catch (e) { console.warn('dome light', e); domeLitKey = ''; }   // #831 try again next tick
  } else if (was) applyEnv();
  applyArLook(); applySkyTurn();
}
setInterval(domeLightTick, 1500);
// #875 the dome's picture for the Dirrogram phones' WINDOW portals: one 512 x 256 equirect frame (EAC unfolded), sent
// once and again every DOME LIGHT interval (at least 30 s; ONCE = once) for a video pano, never before its FROM point
let domePic = null, domePicKey = '', domePicN = 0;
function domePicTick() {
  if (!dirro || !dirro.on || !dome.on || !skybox.tex || skybox.isGen || (skydome && skydome.active)) return;
  const vid = skybox.tex.isVideoTexture ? skybox.tex.image : null;
  if (vid && (vid.readyState < 2 || !vid.videoWidth || vid.currentTime < vStartOf(vid._vname) - 0.05)) return;
  const sec = settings.domeLightSec ?? 30, once = !vid || !sec;
  const k = skybox.tex.uuid + '|' + (dome.eac ? 1 : 0) + '|' + skybox.layout + (once ? '' : '|' + Math.floor(performance.now() / (Math.max(30, sec) * 1000)));
  if (k === domePicKey) return; domePicKey = k;
  try {
    let c = vid ? leftEyeCanvas(vid, skybox.layout, skybox.swap, 1024) : (skybox.lightStill || leftEyeCanvas(skybox.tex.image, skybox.layout, skybox.swap, 1024));
    if (dome.eac) c = eacToEqui(c, 512);
    const o = document.createElement('canvas'); o.width = 512; o.height = 256; o.getContext('2d').drawImage(c, 0, 0, 512, 256);
    domePic = { cv: o, id: 'dp' + (++domePicN) + Date.now().toString(36) };
  } catch (e) { console.warn('dome picture', e); domePicKey = ''; }
}
setInterval(domePicTick, 1500);
let keyFade = null;
function fadeKeyLight(to, ms) {   // #834 the key light's direction and colour follow the faded dome light
  if (keyFade) clearInterval(keyFade);
  const from = skyKeyLight ? { dir: skyKeyLight.dir.clone(), color: skyKeyLight.color.clone() } : to, t0 = performance.now();
  if (!skyKeyLight) { skyKeyLight = to; return; }
  keyFade = setInterval(() => {
    const f = Math.min(1, (performance.now() - t0) / ms), e = f * f * (3 - 2 * f);
    skyKeyLight = { dir: from.dir.clone().lerp(to.dir, e).normalize(), color: from.color.clone().lerp(to.color, e) };
    applySkyTurn(); if (f >= 1) { clearInterval(keyFade); keyFade = null; }
  }, 100);
}
const DL_EVERY = [0, 10, 15, 20, 30, 45, 60, 90, 120];   // #834 PORTALS SETUP > DOME LIGHT EVERY (seconds, video panos)
// #612 NIGHT LOOK (PORTALS SETUP > NIGHT LOOK): the real room as night under the dome (night.js). The moon comes from
// the dome picture's brightest spot, turned with the dome; it shines in through the PANO frames (stripes under slats).
const night = portals && !CAMERA_ROLE ? new NightLook(rig, portals, camera) : null;
let nightMoonKey = '', nightMoon = null;
function nightMoonDir() {
  if (!dome.on || !skybox.tex) return null;
  if (skybox.tex.uuid !== nightMoonKey) { nightMoonKey = skybox.tex.uuid; try { const src = skybox.lightStill || null; nightMoon = src ? brightestDir(src) : skyKeyLight; } catch (e) { nightMoon = skyKeyLight; } }
  if (!nightMoon) return null;
  const d = nightMoon.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), settings.skyTurn * DEG + skySpin.ang + dome.turn * DEG);
  if (d.y < 0.08) d.y = 0.08; return d.normalize();
}
let wallTapT = 0, portalTapT = 0, portalDefArm = 0, beat = null, domeBoot = true;
const _laserCam = new THREE.Vector3();   // #406
function wallTap() {   // tap = backdrop on / off; double-tap = back to its start spot and mode
  if (!facetWall) return; const now = performance.now();
  if (now - wallTapT < 350) { wallTapT = 0; facetWall.reset(); facetWall.setOn(true); toast('Backdrop back at the start', 1500); drawMixScreen(); return; }
  wallTapT = now; facetWall.setOn(!facetWall.on); drawMixScreen();
}
function portalsTap() {   // tap = every frame on / off; double-tap = every frame back to its start spot (and size), on
  if (!portals) return; const now = performance.now();
  if (now - portalTapT < 350) { portalTapT = 0; portals.reset(); portals.setOn(true); toast('Portals back at the start', 1500); drawMixScreen(); return; }
  portalTapT = now; portals.setOn(!portals.on); drawMixScreen();
}
function saveDome() { try { localStorage.setItem('vire.dome', JSON.stringify(dome)); } catch {} try { syncShowFromRoom(); } catch {} }   // #401
async function setDome(on) {   // the sky picked on VISUALS (PANO > SKY) as a dome round the booth; loads it if it isn't yet
  dome.on = !!on; saveDome();
  if (dome.on && !skybox.tex) { try { await ensureSky(true); } catch (e) { console.warn('dome sky', e); } }
  applySky(); drawMixScreen();
}
function setDomeTurn(a) { dome.turn = clamp(Math.round(a), 0, 359); saveDome(); applySkyTurn(); drawMixScreen(); }   // #389 PORTALS SETUP > DOME TURN
function setDomeEv(ev) { dome.ev = Math.min(1, Math.max(-3, Math.round(ev * 4) / 4)); saveDome(); skybox.setExposure(dome.ev); drawMixScreen(); }   // #404
skybox.setExposure(dome.ev);
function setDomeGam(k) { dome.gam = Math.min(2, Math.max(0.5, Math.round(k * 20) / 20)); saveDome(); skybox.setGamma(dome.gam); drawMixScreen(); }   // #638 DOME GAMMA (replaces #629 DOME CONTRAST)
skybox.setGamma(dome.gam);
function setDomeSharp(k) { dome.sharp = Math.min(1, Math.max(0, Math.round(k * 20) / 20)); saveDome(); skybox.setSharp(dome.sharp); drawMixScreen(); }   // Gemini_NEON #853 DOME SHARP CAS (0..1)
skybox.setSharp(dome.sharp);
function setDomeEac(on) { dome.eac = !!on; saveDome(); skybox.setEac(dome.eac); drawMixScreen(); }   // #797 native YouTube 3x2 EAC projection
skybox.setEac(dome.eac);
const gamPos = g => (Math.log2(g) + 1) / 2, gamOf = v => Math.pow(2, v * 2 - 1);   // #638 slider: 0.5 .. 1 (middle) .. 2
function setDomeSize(r) { dome.r = Math.min(20, Math.max(3, Math.round(r))); saveDome(); applySky(); }
function portalDefaults() {   // two taps: wall shape, fractal speed / colour cycle and dome size back to their defaults
  if (performance.now() - portalDefArm < 3000) {
    portalDefArm = 0; if (facetWall) for (const k of Object.keys(WALL_DEF)) facetWall.set(k, WALL_DEF[k]);
    setDomeSize(10); toast('Wall and dome back to their default shape', 1500);
  } else { portalDefArm = performance.now(); setTimeout(drawMixScreen, 3100); }
  drawMixScreen();
}
function saveLayout() { stage.save(); }
// #84 migration: layouts saved with the second flight case had the record crate standing on it; with that case
// gone, put the crate on the floor (once) instead of leaving it floating
try { const L = JSON.parse(localStorage.getItem('vire.layout2')); if (L && L.cases && L.cases.caseB) { const c = L.cases.caseB, p = crateRig.position; if (Math.abs(p.y - (c[1] + c[6])) < 0.04) p.y = 0; stage.save(); } } catch (e) {}
function saveMilkKeys() { try { localStorage.setItem('vire.milkKeys', JSON.stringify(Object.keys(extraMilk))); } catch (e) {} }
function spawnMilk(side = false) {   // #394 side: to one side of the record crate first (the playlist crate)
  const free = ['milk2', 'milk3', 'milk4', 'milk5', 'milk6'].find(k => !extraMilk[k]);
  if (!free) { toast(`That's the lot: ${MILK_MAX} milk crates`); return null; }
  const m = newMilk(free); stage.items[free] = { obj: m, base: 0 };
  m.userData.label.clear();   // a fresh crate: a blank label (the key may have been used by a crate tossed away)
  forgetMilkSleeves(free); m.userData.sleeved = [];   // #398 and an empty row
  placeMilk(m, side);   // on the floor near the record crate
  m.scale.setScalar(0.01); m.userData.pop = 0;   // grows in over ~0.25 s (stepMilkCrates)
  saveMilkKeys(); stage.save(); toast('Milk crate added. Toss it away to remove it');
  return m;
}
function removeMilk(key) {
  const m = extraMilk[key]; if (!m) return;
  for (let i = loose.length - 1; i >= 0; i--) if (loose[i].milk === m) { loose[i].rec.dispose(); loose.splice(i, 1); }   // its records go back to the library
  if (m.userData.label) { m.userData.label.forget(); m.userData.label.dispose(); m.userData.label = null; }   // #394
  forgetMilkSleeves(key); m.userData.sleeved = [];   // #398 its sleeves go back to the library
  if (m.userData.coverPool) for (const cm of m.userData.coverPool) { cm.material.map.dispose(); cm.material.dispose(); }
  rig.remove(m); m.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  delete extraMilk[key]; delete stage.items[key]; flyingMilk.delete(m);
  saveMilkKeys(); stage.save(); toast('Milk crate removed');
}
// let go of a moved milk crate. #207 (owner): no physics any more (#200's bounce and fall went through real furniture in
// passthrough). Let go, it stays where it is (settling onto a case / crate top within 6 cm, like the other gear).
// Tossed away (let go moving faster than 1.2 m/s): an extra crate shrinks away where it is and is deleted with its
// records; the first crate stays. On the desktop, dragged beyond 3 m from the decks an extra crate is deleted.
const flyingMilk = new Map();   // #207: crates shrinking away (name kept for xr.js / the record code)
function placeMilk(m, side = false) {   // first free spot on the floor round the record crate (front first; #394 side: left / right first), clear of the case and crates
  const c = crateRig, up = new THREE.Vector3(0, 1, 0), blockers = [cases.caseA.group, crateRig, ...milks().filter(x => x !== m)].map(o => new THREE.Box3().setFromObject(o).expandByScalar(0.03));
  m.rotation.set(0, c.rotation.y, 0); m.position.set(c.position.x, 0, c.position.z + 0.5);
  for (const r of [0.45, 0.85, 1.25]) for (const deg of side ? [90, -90, 45, -45, 135, -135, 0, 180] : [0, 45, -45, 90, -90, 135, -135, 180]) {
    const off = new THREE.Vector3(0, 0, r).applyAxisAngle(up, c.rotation.y + deg * Math.PI / 180);
    m.position.set(c.position.x + off.x, 0, c.position.z + off.z); m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m);
    if (!blockers.some(b => b.intersectsBox(bb))) return;
  }
}
function releaseMilk(key, vel) {
  const m = key === 'milk' ? milk : extraMilk[key]; if (!m) return;
  m.rotation.x = 0; m.rotation.z = 0;
  if (stage.items[key]) settleStack(key);
  if (key === 'milk') return;
  if ((vel && vel.length() > 1.2) || Math.hypot(m.position.x, m.position.z) > MILK_FAR) flyingMilk.set(m, { key, gone: 0 });
}
function stepMilkCrates(dt) {
  for (const m of milks()) if (m.userData.pop !== undefined) {
    m.userData.pop = Math.min(1, m.userData.pop + dt / 0.25); const k = m.userData.pop; m.scale.setScalar(Math.max(0.01, k * k * (3 - 2 * k)));
    if (k >= 1) delete m.userData.pop;
  }
  for (const [m, f] of flyingMilk) {   // tossed away: shrinks about its middle over 0.3 s, then it's deleted
    f.gone += dt; const k = Math.min(1, f.gone / 0.3), sc = Math.max(0.01, 1 - k * k * (3 - 2 * k));
    m.scale.setScalar(sc); m.position.y += MILK.H / 2 * (1 - sc) - (f.off || 0); f.off = MILK.H / 2 * (1 - sc);
    if (k >= 1) removeMilk(f.key);
  }
}
const _eyeM = new THREE.Vector3(), _milkW = new THREE.Vector3(), _eyeB = new THREE.Vector3(), _recB = new THREE.Vector3();
function resetLayout() { for (const k of Object.keys(extraMilk)) removeMilk(k); setNeonScale(1); saveNeonScale(); stage.reset(); }

// screens
const mixScreen = new Screen(768, 304);
// #198 (owner): held on its side, the tablet's menu turns portrait too, at the same moment as the preview lid (same edge
// logic and dead zone). Portrait pages draw on their own 304 x 768 canvas whose texture is turned 90 deg on the same
// screen; mixScreenPress maps taps back onto it.
const mixScreenP = new Screen(304, 768); mixScreenP.texture.center.set(0.5, 0.5);
// #618 the ACID page is two layers: the TB-03 plate (full 1680 x 663, sent to the GPU once, sharp lettering) and this
// normal-size transparent overlay with only the moving parts (LEDs, display, status), redrawn as before. (#617's 2x
// canvas sent 4x the pixels on every redraw.)
const acidScreen = new Screen(768, 304);
let scrDir = 'up';
const scr = () => (scrDir === 'up' ? (toolsPage === 'acid' ? acidScreen : mixScreen) : mixScreenP), portrait = () => scrDir !== 'up';   // #617 acidScreen
function syncScrMap() {   // #617 the ACID page swaps in its own canvas; #618 and shows its plate + overlay layers
  const m = mixer.userData.screen && mixer.userData.screen.material, t = scr().texture; if (m && m.map !== t) { m.map = t; m.needsUpdate = true; }
  const on = toolsPage === 'acid' && scrDir === 'up';
  if (on) acidLayers();
  if (toolsPage !== 'acid' && acidTray.open) acidTrayClose();   // #619 the tray belongs to the ACID page
  if (ACIDL.plate) { ACIDL.plate.visible = on && !!ACIDL.tex; ACIDL.over.visible = on && !!ACIDL.tex; }
}
// #467 a small note strip on the tablet, over whatever page is open, for a few seconds (toast() is a desktop-only overlay,
// invisible in the headset). Drawn at commit time, so every page gets it without each page knowing; cleared by a redraw.
const tabNote = { text: '', until: 0, t: 0 };
function tabletNote(text, ms = 5000) {
  tabNote.text = text; tabNote.until = performance.now() + ms; toast.noNote = true; try { toast(text, ms); } finally { toast.noNote = false; }
  clearTimeout(tabNote.t); tabNote.t = setTimeout(() => { tabNote.text = ''; try { drawMixScreen(); } catch {} }, ms + 50);
  try { drawMixScreen(); } catch {}   // (the phone's camera role has no tablet to draw)
}
function drawTabNote(s) {
  const g = s.g, W = s.canvas.lw || s.canvas.width, H = s.canvas.lh || s.canvas.height, P = W < H;   // #617 logical size (acidScreen)
  const fs = P ? 13 : 15, bh = fs + 14, y = Math.round(H * (P ? 0.5 : 0.62)) - bh / 2;
  g.save(); g.font = `600 ${fs}px system-ui, sans-serif`;
  let t = tabNote.text; const max = W - 40; while (t.length > 4 && g.measureText(t).width > max - 24) t = t.slice(0, -2);
  if (t !== tabNote.text) t = t.slice(0, -1) + '…';
  const bw = Math.min(max, g.measureText(t).width + 24), x = (W - bw) / 2;
  g.fillStyle = 'rgba(40, 26, 4, 0.92)'; g.strokeStyle = '#ffb020'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect ? g.roundRect(x, y, bw, bh, 7) : g.rect(x, y, bw, bh); g.fill(); g.stroke();
  g.fillStyle = '#ffd27a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, W / 2, y + bh / 2 + 1);
  g.restore();
}
for (const sc of [mixScreen, mixScreenP, acidScreen]) { const c0 = sc.commit.bind(sc); sc.commit = () => { if (tabNote.text && performance.now() < tabNote.until) drawTabNote(sc); c0(); }; }
// #467 a WebRTC handshake (spectator phone, DirroTV) had to go through ntfy.sh because our relay hub didn't carry it
onRelayFallback((what, how) => { tabletNote(`NTFY.SH FALLBACK · ${what}`, 6000); toast(`${what}: handshake ${how} via ntfy.sh (backup relay; relay.dirrodj.club hub not reached)`, 6000); });
const vpPer = () => (scrDir === 'up' ? (vpFolder === 'Pano' || vpFolder === 'Video' ? 4 : 8) : vpFolder === 'Pano' ? 2 : vpFolder === 'Video' ? 8 : 10);   // #832 / #836 portrait PANO 2 (four rows of sliders)   // #596 / #597 room for the bars   // #596 landscape PANO: one row, the TURN / EXPOSURE bars under it   // #379 portrait PANO: 4 rows, the PANO SPIN slider under them   // thumbnails a page on the Video page (#206 portrait: 5 rows, a third tab row)
function stepScrDir() {
  const dir = toolsPage === 'acid' ? 'up' : tabletDir(scrDir); if (dir === scrDir) return;   // #607 owner: the ACID page is landscape only
  scrDir = dir;
  if (dir !== 'up') mixScreenP.texture.rotation = dir === 'px' ? -Math.PI / 2 : Math.PI / 2;
  const m = mixer.userData.screen.material; m.map = scr().texture; m.needsUpdate = true;
  drawMixScreen();
}
// #189 the mixer's tablet (models.js): held in the hand (xr.js 'tablet' grab), stays where it is let go, snaps into the
// mixer's slot within 8 cm. Its pose is kept (mixer-local) in 'vire.tablet'. It stays a child of the mixer, so the phone
// mirrors it like any other mixer part.
const TABLET = mixer.userData.tablet, TDOCK = mixer.userData.tabletDock;
// #195 (owner): resizable while out of the slot (trigger on the lower-right corner handle and drag, or grip both sides
// and pull apart); docked it is always size 1 (it has to fit the slot), and picking it up again restores its size.
let tabletFreeScale = 1;
function saveTablet() { try { localStorage.setItem('vire.tablet', JSON.stringify({ p: TABLET.position.toArray(), q: TABLET.quaternion.toArray(), s: TABLET.scale.x, fs: tabletFreeScale })); } catch {} }
try { const t = JSON.parse(localStorage.getItem('vire.tablet') || 'null'); if (t) { TABLET.position.fromArray(t.p); TABLET.quaternion.fromArray(t.q); TABLET.scale.setScalar(t.s || 1); tabletFreeScale = t.fs || t.s || 1; } } catch {}
const tabletDocked = () => TABLET.position.distanceTo(TDOCK.p) < 1e-4;
function tabletGrab() { if (tabletDocked() && tabletFreeScale !== 1) TABLET.scale.setScalar(tabletFreeScale); }
function tabletScale(s) { s = clamp(s, 0.7, 3); TABLET.scale.setScalar(s); tabletFreeScale = s; }
// #196b (owner: nothing may stick out) corner handle: the #195 L, flush on the tablet's face at the lower-right corner,
// now brushed silver (streaks in the roughness, anisotropy along them) with a raised diagonal down-right arrow near the
// top of its upright arm so it reads as "drag to stretch". One plane, cut out with alpha (one draw call). Not mirrored.
// #202 (owner): the L and its arrow moved to the TOP-right corner, arrow pointing up and out, so it reads as "this lifts
// out" (it is still the resize handle: trigger + drag)
const TAB_CORNER = new THREE.Vector3(0.095, 0.035, 0);   // xr.js resize zone centre
{ const N = 160, mm = N / 16;   // 16 x 16 mm plate
  const L = document.createElement('canvas'); L.width = L.height = N; const lg = L.getContext('2d');   // alpha: the L
  lg.fillStyle = '#000'; lg.fillRect(0, 0, N, N); lg.fillStyle = '#fff';
  lg.beginPath(); lg.roundRect(N - 6 * mm, 0, 6 * mm, N, 1.2 * mm); lg.fill(); lg.beginPath(); lg.roundRect(0, 0, N, 4.5 * mm, 1.2 * mm); lg.fill();   // #197 arm 4.5 mm (room for the arrow at the joint); #202 along the top
  const A = document.createElement('canvas'); A.width = A.height = N; const ag = A.getContext('2d');   // height: the arrow
  ag.fillStyle = '#000'; ag.fillRect(0, 0, N, N); ag.strokeStyle = ag.fillStyle = '#fff'; ag.lineCap = 'round'; ag.lineWidth = 0.65 * mm;
  const cx = N - 3 * mm, cy = 2.3 * mm, r = 1.5 * mm;   // #197 arrow on the L's joint (the corner square); #202 up-right
  ag.beginPath(); ag.moveTo(cx - r, cy + r); ag.lineTo(cx + r * 0.75, cy - r * 0.75); ag.stroke();
  ag.beginPath(); ag.moveTo(cx + r, cy - r); ag.lineTo(cx + r - 1.4 * mm, cy - r); ag.lineTo(cx + r, cy - r + 1.4 * mm); ag.closePath(); ag.fill();
  const B = document.createElement('canvas'); B.width = B.height = N; const bg = B.getContext('2d'); bg.filter = 'blur(1.5px)'; bg.drawImage(A, 0, 0);
  const h = bg.getImageData(0, 0, N, N).data, nd = new ImageData(N, N), H = (x, y) => h[(Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, nx = -(H(x + 1, y) - H(x - 1, y)) * 2.5, ny = (H(x, y + 1) - H(x, y - 1)) * 2.5, l = Math.hypot(nx, ny, 1);   // raised
    nd.data[i] = (nx / l * 0.5 + 0.5) * 255; nd.data[i + 1] = (ny / l * 0.5 + 0.5) * 255; nd.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; nd.data[i + 3] = 255;
  }
  const NC = document.createElement('canvas'); NC.width = NC.height = N; NC.getContext('2d').putImageData(nd, 0, 0);
  const R = document.createElement('canvas'); R.width = R.height = N; const rg = R.getContext('2d');   // brushing: fine horizontal streaks
  let sd = 5; const rn = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  for (let y = 0; y < N; y++) { const v = Math.round(70 + rn() * 60); rg.fillStyle = `rgb(${v},${v},${v})`; rg.fillRect(0, y, N, 1); }
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xd9dde3, metalness: 1, roughness: 1, roughnessMap: new THREE.CanvasTexture(R), anisotropy: 0.6,
    normalMap: new THREE.CanvasTexture(NC), normalScale: new THREE.Vector2(2.2, 2.2), alphaMap: new THREE.CanvasTexture(L), alphaTest: 0.5 });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.016), silver);
  plate.position.set(0.1 - 0.008, 0.04 - 0.008, TABLET_T / 2 + 0.0013); plate.userData.noMirror = true; plate.name = 'tabletCorner'; plate.userData.tabletCorner = true;
  if (TABLET.children[0]) TABLET.children[0].userData.tabletBody = true;
  TABLET.add(plate); }
const _tm = new THREE.Matrix4(), _tp = new THREE.Vector3(), _tq = new THREE.Quaternion(), _ts = new THREE.Vector3();
function tabletHold(world) {   // world pose from the hand -> mixer-local
  mixer.updateMatrixWorld(); _tm.copy(mixer.matrixWorld).invert().multiply(world).decompose(_tp, _tq, _ts);
  TABLET.position.copy(_tp); TABLET.quaternion.copy(_tq);
}
function tabletRelease() {
  const snap = TABLET.position.distanceTo(TDOCK.p) < 0.08;
  if (snap) { tabletFreeScale = TABLET.scale.x; TABLET.position.copy(TDOCK.p); TABLET.quaternion.copy(TDOCK.q); TABLET.scale.setScalar(1); }
  saveTablet(); return snap;
}
function tabletDock() { tabletFreeScale = TABLET.scale.x; TABLET.position.copy(TDOCK.p); TABLET.quaternion.copy(TDOCK.q); TABLET.scale.setScalar(1); saveTablet(); }
function tabletPopOut() {   // #532 Desktop mode: pop out in front of the mixer facing the desktop camera, ready to drag-resize
  const s = tabletFreeScale > 1.05 ? tabletFreeScale : 1.85;
  TABLET.position.set(0.12, 0.32, 0.32);
  mixer.updateMatrixWorld(true);
  const wp = TABLET.getWorldPosition(new THREE.Vector3()), cp = camera.position.clone();
  const m = new THREE.Matrix4().lookAt(cp, wp, new THREE.Vector3(0, 1, 0));
  const wq = new THREE.Quaternion().setFromRotationMatrix(m);
  TABLET.quaternion.copy(mixer.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
  tabletScale(s); saveTablet();
}
mixer.userData.screen.material.map = mixScreen.texture; mixer.userData.screen.material.needsUpdate = true;
const crateScreen = new Screen(1024, 960);   // same shape as the lid monitor (flush lid, 32 x 30 cm LCD)
const CS = { head: 74, foot: 66, rows: 13, rh: 62 };   // crate screen layout (CLAUDE.md #61, #70)
crate.userData.screen.material.emissiveMap = crateScreen.texture; crate.userData.screen.material.needsUpdate = true;

// ------------------------------------------------------------------ camera presets
// presets are local to the group they look at, so they follow when you move things
const CAMS = {
  dj: { pos: [0.16, 0.7, 0.98], tgt: [0.2, 0.04, -0.04], of: () => mixer },
  top: { pos: [0.1, 1.15, 0.08], tgt: [0.1, 0.08, 0.0], of: () => mixer },
  crate: { pos: [-0.065, 0.83, 0.67], tgt: [-0.01, 0.24, -0.02], of: () => crateRig },
};
let camTween = null;
function setCam(name, instant = false) {
  const c = CAMS[name];
  document.querySelectorAll('#hud [data-cam]').forEach(b => b.classList.toggle('on', b.dataset.cam === name));
  const g = c.of(); g.updateWorldMatrix(true, false);
  // presets follow the object's position and turn, but always look level
  const e = new THREE.Euler(0, g.rotation.y, 0);
  const wp = new THREE.Vector3(); g.getWorldPosition(wp);
  const lw = v => new THREE.Vector3(...v).applyEuler(e).add(wp);
  const to = { pos: lw(c.pos), tgt: lw(c.tgt) };
  if (instant) { camera.position.copy(to.pos); controls.target.copy(to.tgt); controls.update(); return; }
  camTween = { t: 0, from: { pos: camera.position.clone(), tgt: controls.target.clone() }, to };
}
setCam('dj', true);
document.querySelectorAll('#hud [data-cam]').forEach(b => b.onclick = () => setCam(b.dataset.cam));

// ------------------------------------------------------------------ UI helpers
let toastTimer;
// #209 PerfCap recorder (the spectator host feeds it the mirror messages)
const perf = makePerfCap({ toast: (m, ms) => toast(m, ms) });
setInterval(() => { if (perf.on && toolsPage === 'perfcap') drawMixScreen(); }, 1000);
async function perfToggle() {
  if (!spect) { toast('PerfCap needs Settings > Phone / DirroVJ link On (it records what the phone would mirror)', 4000); return; }
  if (perf.on) await perf.stop(); else { await perf.start(); spect.perfBegin && spect.perfBegin(); }
  drawMixScreen();
}
function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.style.opacity = 1;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.opacity = 0, ms);
  if (!toast.noNote && renderer.xr.isPresenting) { try { tabletNote(String(msg), Math.max(ms, 1800)); } catch {} }   // #645 in the headset the page overlay is invisible: show it on the tablet too
}
const tip = $('#tip');
function showTip(text, x, y) { if (!text) { tip.style.display = 'none'; return; } tip.textContent = text; tip.style.display = 'block'; tip.style.left = (x + 16) + 'px'; tip.style.top = (y + 12) + 'px'; }
$('#resetBtn').onclick = () => { resetLayout(); toast('Gear and flight cases back to their default spots'); };
$('#helpBtn').onclick = () => { const h = $('#help'); h.style.display = h.style.display === 'block' ? 'none' : 'block'; };

// ------------------------------------------------------------------ state
const engine = new AudioEngine();
// #598 REC MASTER (main tablet page): the master after the limiter (music + mic, no cue) to a WAV in private storage, to Downloads on stop
const masterRec = new MasterRec(engine, { toast, onChange: () => { if (!toolsPage && !videoPage) drawMixScreen(); }, inXR: () => renderer.xr.isPresenting });
const goproRec = CAMERA_ROLE ? null : new GoProRec(engine, {
  toast,
  onChange: () => {
    if (gopro2) gopro2.setRec(goproRec.on);
    if (djcam) djcam.setSize(goproRec.on ? 1280 : 1024, goproRec.on ? 720 : 576);
    drawMixScreen();
  },
  inXR: () => renderer.xr.isPresenting
});
if (gopro2 && goproRec) {
  gopro2.onRecTap = () => {
    if (goproRec.busy) return;
    if (goproRec.on) goproRec.stop();
    else goproRec.start();
  };
}
if (!CAMERA_ROLE) {
  cine = new CyberCinematics(rig);
  const syncGpLed = () => {
    const secs = goproRec && goproRec.on ? goproRec.secs : 0;
    if (gopro)  gopro.updateLed(cine.S.mist, cine.dofFor(1), secs);
    if (gopro2) gopro2.updateLed(cine.S.mist, cine.dofFor(2), secs);
  };
  cine.onChange = () => { syncGpLed(); if (toolsPage === 'cine' || toolsPage === 'stream' || toolsPage === 'setup') drawMixScreen(); };
  for (const [idx, gp] of [[1, gopro], [2, gopro2]]) {
    if (!gp) continue;
    gp.onMistTap = () => { const m = cine.cycleMist(); toast(`BLACK PRO-MIST: ${m.toUpperCase()}`, 1400); };
    gp.onDofTap = () => { const d = cine.cycleDof(idx); toast(`GOPRO ${idx} DoF: ${d.toUpperCase()}`, 1400); };
  }
  syncGpLed();
}
renderer.xr.addEventListener('sessionend', () => {
  if (masterRec.pending.length) setTimeout(() => masterRec.offer(), 400);
  if (goproRec && goproRec.pending.length) setTimeout(() => goproRec.offer(), 550);
});   // #598 / #795 files stopped in VR go to Downloads once out of it via SAVE buttons on the 2D page
setInterval(() => { if ((masterRec.on || (vidRec() && vidRec().on)) && !toolsPage && !videoPage) drawMixScreen(); }, 600);   // #753 + VIDREC's time
// #753 VIDREC: the tablet starts / stops DirroVJ's PROGRAM REC (the laptop records the Program + sound as .mkv); stop = two taps within 3 s
let vidArm = 0;
const vidRec = () => (streamer && streamer.s8 && streamer.s8.pr) || null;
const vidTime = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
function vidRecTap() {
  const L = streamer && streamer.stuLink, P = vidRec();
  if (!L) { toast('VIDREC: link DirroVJ first (TWITCH > DIRROVJ): the laptop does the recording', 4000); return; }
  if (P && P.on) { if (performance.now() - vidArm < 3000) { vidArm = 0; L.ctl({ k: 'prec', op: 'stop' }); toast('VIDREC: DirroVJ stops and saves the take', 2500); } else vidArm = performance.now(); drawMixScreen(); return; }
  L.ctl({ k: 'prec', op: 'start' }); toast('VIDREC: DirroVJ records the Program (size from its desk: SETUP > Program recordings)', 3500);
}   // #598 the running time on the button
// #331 LIVE STREAM: master bus (never CUE) + a picture source, straight to Twitch from the headset (stream.js)
streamer = CAMERA_ROLE ? null : new Streamer({
  smsList: () => (dirro && dirro.sms) || [],   // #507 HoloSMS for DirroVJ's scroller desk
  engine, renderer, djcam, scene, camera, realDepth: () => realDepth,   // #745 HEADSET CAM soft occlusion   // #333 scene / camera for the MR headset picture
  // #336 SHOW / VIDEOWALL
  avLayer: AV_LAYER, showCam: () => djcam && djcam.cam, scroller: () => (ledMode === 'meta' && vd.mp.fs ? null : scroller), chat: () => chat,   /* #761 the flat scroller hides while the floor scroller runs */   // #340
  showState: () => vjShowState(),   // #523 SHOWTIME! state for DirroVJ's desk
  cxQueue: () => cxQ,   // #524 STAR IN IT messages for DirroVJ
  showPrep: () => {   // #372 the SHOWTIME! 3D layer: each prop is in or out by its own toggle; no XR hands, nothing behind
    const undo = [], hide = o => { if (o && o.visible) { o.visible = false; undo.push(o); } }, O = streamer.showOpt;
    hide(room); blankProgramWall(undo);
    if (spect && spect.helpers) spect.helpers.forEach(hide);   // #385 the blue camera outline and the calibration panel are for the headset, never in the picture
    if (O.backdrop !== 'dome') hide(skybox.group);
    propHides(hide, O, true);
    const robotGhost = djSet.style === 'robot' && xr && (xr.getCtlLook() === 'ghostglove' || xr.getCtlLook() === 'holohand');
    const keepFloatingHands = (!!(AVATAR_STYLES[djSet.style] && AVATAR_STYLES[djSet.style].noBody) || robotGhost) && xr;
    const keepGripCtl = keepFloatingHands && xr.getCtlLook() === 'controller';
    if (robotGhost && avatars.robot && avatars.robot.hands) for (const H of avatars.robot.hands) hide(H.mesh);
    if (xr) for (const st of xr.inputs) { hide(st.hand); if (!keepGripCtl) hide(st.grip); hide(st.tipDot); hide(st.hitDot); hide(st.occS); hide(st.occC); hide(st.ray); if (st.ctlHand && !keepFloatingHands) hide(st.ctlHand.root); }
    if (xr && xr.glove && !(keepFloatingHands && xr.getCtlLook() === 'glove')) hide(xr.glove.root);
    const bg = scene.background; scene.background = null;
    return () => { for (const o of undo) o.visible = true; scene.background = bg; };
  },
  mrPrep: () => {   // #372 HEADSET CAM: you are the robot and the real room is the picture, so the robot is out of this render only; the OBJECTS toggles decide the rest (and keep their values)
    const undo = [], hide = o => { if (o && o.visible) { o.visible = false; undo.push(o); } };
    if (avatar && avatar.root) hide(avatar.root);
    if (spect && spect.helpers) spect.helpers.forEach(hide);   // #385
    propHides(hide, streamer.showOpt, false); handsHides(hide, streamer.showOpt);   // #375
    blankProgramWall(undo);   // #769
    return () => { for (const o of undo) o.visible = true; };
  },
  wallSource: () => {   // what the visuals backdrop is showing, as 2D drawables (the stream draws them full frame)
    if (ledMode === 'program') return streamer && streamer.active ? [{ el: streamer.canvas }] : [];   // #769 PROGRAM: what Twitch / DirroTV get (the wall is blanked inside that shot, so no tunnel)
    if (ledMode === 'decks') { const [gA, gB] = deckGains(mixVal); return [{ el: deckVid[0].v, gain: gA }, { el: deckVid[1].v, gain: gB, add: true }]; }
    if (isLive(ledMode) || ledMode === 'screen') return [{ el: liveVideo }];   // #358 the phone's screen too
    if (isFxMode(ledMode)) return [{ el: fxBig }];   // #439 MANDEL / RETRO-SCENE, with the LED grid
    if (ledMode === 'clips' && led.video) return [{ el: led.video }];
    if (ledMode === 'clips' && led.img && led.curImage && !led.silent) return [{ el: led.curImage.up || led.curImage }];   // #729 the upright copy (2D users)
    if (ledMode === 'off') return [];   // #545 CYCLOWALL OFF is black (CYCLOWALL and the VISUALS backdrop); only the CYCLOWALL page's OFF: BG VISUALS keeps the clip playlist running
    return streamClip();   // #337 the stream decodes the clip itself (follows the playlist, or runs the LED LIST on its own)
  },
  phoneTrack: () => (livePossible() ? liveTrack : null),
  phoneLive: (on, o = {}) => {   // #347 o: PHONE CAM { pcam, green }
    if (!spect || !spect.liveCam) return;
    if (on) { if (o.pcam || !isLive(ledMode)) spect.liveCam(true, !o.pcam && ledMode === 'solo', o); }
    else if (isLive(ledMode)) spect.liveCam(true, ledMode === 'solo'); else spect.liveCam(false);
  },
  // #347 PHONE CAM
  rig, phoneVideo: () => (livePossible() ? liveVideo : localCam.on ? localCam.video : null),   /* #545 local webcam fallback */ phoneCam: () => (spect ? spect.phoneCam : null), phoneSize: () => (spect ? spect.phoneSize : null) /* #515 */, skyGroup: () => skybox.group,
  lightInfo: () => {
    const kd = key.position.clone().sub(key.target.position).normalize().applyQuaternion(rig.getWorldQuaternion(new THREE.Quaternion()));
    const sk = skyKeyLight && streamer && streamer.pc_.light ? skyKeyLight : null;
    if (sk) kd.copy(sk.dir).applyAxisAngle(_yAxis, settings.skyTurn * DEG + skySpin.ang).applyQuaternion(rig.getWorldQuaternion(new THREE.Quaternion())).normalize();
    return { keyDir: kd, keyCol: sk ? [sk.color.r, sk.color.g, sk.color.b] : [key.color.r, key.color.g, key.color.b], pano: skyAvg, skyReady: !!skybox.tex };
  },
  pcamPrep: cam => pcamPrep(cam), pcamLayers: () => pcamExtra,   // #734
  boothCam: () => boothCamPose(), boothPrep: () => boothPrep(),   // #746 WEBCAM+GEAR!: the gear strip along the bottom of the webcam picture
  cine,
  studio: () => (spect && spect.studio) || null,   // #380 S8 STUDIO: the spectator link's studio slots
  ledClip: () => (ledMode === 'clips' && led.on && led.name && led.video ? led.name : ''),   // #380 the LED clip the S8 can play from its own copy
  monitorOn: () => monOn,   // #376 the venue screen keeps the shot running unless PREVIEW wants it   // #374 the phone camera, for the 'behind the DJ' rule
  movers: () => pcamMovers(),
  nowPlaying: () => {
    const on = decks.filter(d => d.track && engine.state.decks[d.i] && engine.state.decks[d.i].needle && Math.abs(engine.state.decks[d.i].rate) > 0.2);
    const name = t => (t.artist ? t.artist + ' – ' : '') + (t.title || t.name || '');
    const loud = d => (mixVal[(d.i ? 'B' : 'A') + '.fader'] || 0) * (d.i ? Math.min(1, 1 + mixVal.xfader) : Math.min(1, 1 - mixVal.xfader));   // fader x crossfader side
    on.sort((a, b) => loud(a) - loud(b));
    const top = on[on.length - 1]; let bpm = 0; try { bpm = top ? Math.round(bpmOf(top.track) * 10) / 10 : 0; } catch {}
    return { a: top ? name(top.track) : '', b: on.length > 1 ? name(on[0].track) : '', bpm };
  },
  onChange: () => { if (toolsPage === 'stream' || !streamer || streamer.state !== streamOnChangeLast) { streamOnChangeLast = streamer && streamer.state; drawMixScreen(); } },
});
// #401 (owner) one switch per object, on every page: SHOWTIME! OBJECTS no longer has its own stream-only copies of DOME,
// WHITEBOARD, CHAT PANEL and NEON. Those buttons switch the object itself (in the room, for the DJ and every camera), and
// the room switches (VJ TOOLS, PORTALS SETUP, the TOOLS page...) light up the SHOWTIME! buttons. The stream backdrop DOME is
// the dome: picking BACK: DOME switches the dome on, any other backdrop switches it off, and switching the dome on anywhere
// makes it the backdrop. #402: LED WALL joins (flat VISUALS only while the wall is off), and the GoPros are one camera
// choice everywhere (see goproTap / the setSource wrap). Still stream-only: GEAR and ROBO-BODY.
const SHOW_LINK = {
  chalk: { get: () => !!(chalkboard && chalkboard.on), set: v => { if (chalkboard) { chalkboard.setOn(v); chalkboard.save(); } } },
  panel: { get: () => !!(chatPanel && chatPanel.on), set: v => { if (chatPanel) { chatPanel.setOn(v); chatPanel.save(); } } },
  neon: { get: () => pieceOn('neon'), set: v => setPiece('neon', v) },
};
if (streamer) {
  const rawSet = streamer.setShowOpt.bind(streamer);
  streamer._rawShowOpt = rawSet;
  streamer.setShowOpt = (k, v) => {
    if (SHOW_LINK[k]) { SHOW_LINK[k].set(!!v); rawSet(k, SHOW_LINK[k].get()); return; }
    if (k === 'backdrop') {
      if (v === 'visuals') v = 'none';   // #769
      rawSet(k, v);
      if (v === 'dome' && !dome.on) setDome(true);
      else if (v !== 'dome' && dome.on) setDome(false);
      return;
    }
    rawSet(k, v);
  };
  const rawSource = streamer.setSource.bind(streamer);
  streamer.setSource = async (src, ...a) => {   // #402 / #530 one camera choice: HEADSET CAM / WEBCAM put the GoPro away, SHOW brings the active GoPro back out
    const r = await rawSource(src, ...a);
    const gpOn = (src === 'show' && (!streamer.stu.on || streamer.stu.mode === 'show')) || (streamer.stu.on && streamer.stu.mode === 'cam');   // #735 WEBCAM+GEAR! keeps the chosen GoPro (its picture-in-picture)
    if (gopro) gopro.setOn(gpOn && djSet.preset === 'gopro');
    if (gopro2) gopro2.setOn(gpOn && djSet.preset === 'gopro2');
    return r;
  };
  const rawStudio = streamer.setStudio.bind(streamer);
  streamer.setStudio = (k, v) => {
    rawStudio(k, v);
    const gpOn = (streamer.source === 'show' && (!streamer.stu.on || streamer.stu.mode === 'show')) || (streamer.stu.on && streamer.stu.mode === 'cam');   // #735
    if (gopro) gopro.setOn(gpOn && djSet.preset === 'gopro');
    if (gopro2) gopro2.setOn(gpOn && djSet.preset === 'gopro2');
  };
}
function syncShowFromRoom() {   // the room's switches into SHOWTIME! (only writes when something differs)
  if (!streamer || !streamer._rawShowOpt) return;
  const O = streamer.showOpt, raw = streamer._rawShowOpt;
  for (const k of Object.keys(SHOW_LINK)) { const v = SHOW_LINK[k].get(); if (O[k] !== v) raw(k, v); }
  if (dome.on && O.backdrop !== 'dome') raw('backdrop', 'dome');
  else if (!dome.on && O.backdrop !== 'none') raw('backdrop', 'none');   // #769 the flat VISUALS backdrop is gone: DOME or nothing
}
let streamOnChangeLast = 'off';
// #347 PHONE CAM render: what the phone's camera must not see (room, sky, helpers, the GoPro), plus the forearm sleeves
// and, with LIGHT MATCH and a panorama, the key light from the panorama's brightest area (as Full VR does)
const _yAxis = new THREE.Vector3(0, 1, 0);
const armSleeves = CAMERA_ROLE ? null : makeSleeves(); if (armSleeves) scene.add(armSleeves.group);
// #769 PROGRAM on the CYCLOWALL: inside the shot that feeds it the wall goes black (gain 0), so the picture never shows itself (no tunnel).
// undo gets an object whose `visible = true` puts the gain back (the preps restore by setting visible on each entry).
function blankProgramWall(undo) {
  if (ledMode !== 'program' || !facetWall || !facetWall.on) return;
  const U = facetWall.mat.uniforms.gain, was = U.value; U.value = 0;
  undo.push({ set visible(v) { U.value = was; } });
}
// #769 PROGRAM needs the stream shot running: it is kept running (off air, like PREVIEW) while the wall shows PROGRAM
let progRehearse = false;
function stepProgram() {
  if (!streamer) return;
  const want = ledMode === 'program' && !!(facetWall && facetWall.on);
  if (want && !streamer.active) { streamer.setRehearse(true); progRehearse = true; }
  else if (!want && progRehearse) { progRehearse = false; if (!streamer.live && !monOn && !streamer.tvUp) streamer.setRehearse(false); }
}
// #771 (owner) the reminder on pages where buttons have a second job
function longHint(g, x, y) { drawHoldMark(g, x, y - 14, 17); g.fillStyle = '#6f7a8e'; g.font = 'italic 600 12px system-ui'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('A long press does more.', x + 21, y); }   // #773 with the mark
function propHides(hide, O, ownCam) {   // #372 the object toggles (OBJECTS page), one list for every camera: gear, neon, GoPro prop, chat panel / chalkboard, scroller
  if (!O.neon) hide(neon);   // on = seen from every angle, the back of the sign too
  for (const gp of [gopro, gopro2]) if (gp && (!O.gopro || (ownCam && gp.on))) hide(gp.obj);   // a prop other cameras film; hidden only from its own camera
  if (chatPanel && !O.panel) hide(chatPanel.obj);   // #377 two objects, two toggles
  if (chalkboard && !O.chalk) hide(chalkboard.obj);
  if (!O.scroll) hide(scroller.mesh);
  if (!O.gear) {
    hide(deckGroups[0]); hide(deckGroups[1]);
    if (deckInst) for (const p of deckInst.pairs) hide(p.im);
    hide(mixer); hide(crateRig); hide(cases.caseA.group);
    for (const m of milks()) hide(m);
    for (const l of loose) hide(l.rec.group);
    if (held) hide(held.group);
  }
}
// #374 PHONE CAM (CLAUDE.md #374): the phone's picture is flat video, so the 3D layer (gear, props) is drawn ON TOP of the keyed DJ with no
// depth: a prop standing behind the DJ would paint over his head. So in this shot a prop is left out when it is farther from the phone
// than the DJ's head (the headset's position), with 15 cm to turn it off and 5 cm to bring it back, so it can't flicker at the edge.
const _bdV = new THREE.Vector3(), _bdH = new THREE.Vector3(), _bdB = new THREE.Box3(), _bdState = new WeakMap();
function behindDj(o, cam) {
  if (!o || !o.visible || !cam || !renderer.xr.isPresenting) return false;   // needs the headset (the DJ's head); off the headset nothing is left out
  _bdB.setFromObject(o); if (_bdB.isEmpty()) return false;
  camera.updateWorldMatrix(true, false);
  _bdB.getCenter(_bdV).applyMatrix4(cam.matrixWorldInverse); camera.getWorldPosition(_bdH).applyMatrix4(cam.matrixWorldInverse);
  const od = -_bdV.z, hd = -_bdH.z, was = _bdState.get(o) || false, behind = was ? od > hd - 0.05 : od > hd + 0.15;
  _bdState.set(o, behind); return behind;
}
// why WEBCAM can't start yet ('' = the webcam / phone is connected); the finer states (fixed camera, calibrated) are in pcamStatus
function pcamReady() {
  const cs = spect && spect.cam;
  return !spect ? 'Phone / DirroVJ link is off: Settings > Phone / DirroVJ link On, connect the webcam or phone.' : !cs ? 'Webcam / phone not connected: open dirrovj.html or the camera page.' : '';
}
function pcamStatus(S) {   // #374 / #530 shared by the WEBCAM SETUP page and the SHOWTIME! OBJECTS block
  const C = S.pc_, cs = spect && spect.cam, pc6 = spect && spect.phoneCam, lat = S.delay != null ? Math.round(S.delay) : null;
  if (S.stu.on) {
    const s8 = S.s8 && performance.now() - S.s8.at < 3500 ? S.s8 : null, ci = s8 && s8.cam;
    return [
      !S.stuLink ? 'DirroVJ not linked: open dirrovj.html on the laptop and connect.' : !S.vjAllowed ? 'Waiting for DirroVJ to say hello.' : ci ? `DirroVJ webcam running (${ci.rate || ci.fps || '?'} fps)${pc6 ? ', calibrated (3D gear active when GEAR is on)' : ', uncalibrated (2D overlays + keying)'}.` : 'DirroVJ linked: webcam starts automatically when WEBCAM is active.',
      S.stu.mode === 'show' ? 'Pick WEBCAM in SHOWTIME! (or on the VJ desk) to put the webcam on air.' : `${C.green ? 'GREEN SCREEN on: keyed over BACK: ' + S.showOpt.backdrop.toUpperCase() : 'GREEN SCREEN off: raw webcam + overlays'}${S.showOpt.gear && pc6 ? ' + 3D gear' : ''}.`,
      `Delay trim: ${S.stu.trim >= 0 ? '+' : ''}${S.stu.trim} ms${s8 && s8.hold != null ? ' · camera delay ' + s8.hold + ' ms' : ' · camera inactive'}.`,
    ];
  }
  const v = livePossible() ? liveVideo : localCam.on ? localCam.video : null, packed = v && v.videoWidth && Math.abs(v.videoWidth / v.videoHeight - 1920 / 720) < 0.06;
  return [
    localCam.on ? `This device's own camera: ${localCam.name} (nothing linked; plain picture, no 3D gear). Tap WEBCAM again for the next camera here.` : !spect ? 'Phone / DirroVJ link is off: Settings > Phone / DirroVJ link On, connect the webcam or phone.' : !cs ? 'Webcam / phone not connected.' : !cs.fixed ? 'Camera is in AR mode: start it in Fixed camera / Webcam mode.' : !pc6 ? 'Plain webcam (not calibrated, or gear off): the picture shows, no 3D gear over it. Calibrate to draw the gear.' : `Fixed camera, calibrated${cs.fpx != null ? ' ' + cs.fpx + ' px' : ''}.`,
    S.source !== 'pcam' ? 'Pick WEBCAM in SHOWTIME! (TWITCH > OBJECTS) to use it.' : v && v.videoWidth ? `Video ${v.videoWidth} x ${v.videoHeight}${packed ? ' (colour + matte)' : ''}${S.pkMsg ? ' · ' + S.pkMsg : ''}` : 'Waiting for the webcam video (the preview starts it).',
    lat != null ? `Video ${lat} ms late (measured)${C.lat ? ', gear, hands and stream sound held back ' + Math.round(S.latMs) + ' ms' : ''}.` : `Delay not measured: LATENCY MATCH uses ${C.manual} ms.`,
  ];
}
// #375 HANDS on the HEADSET CAM / PHONE CAM shots: REAL HANDS leaves your own hands bare in that picture (the drawn 3D hands, the robot glove
// and the forearm sleeves are left out of that render only; the headset keeps its look). 3D HANDS / ROBOT GLOVE are the controller look
// (xr.setCtlLook), shared with the headset. Same hide list as the DJ camera uses for the same objects.
function handsHides(hide, O, force) {   // force: PHONE CAM always shows your own hands (#377)
  if (!(force || (O && O.handsReal)) || !xr) return;
  for (const st of xr.inputs) { hide(st.hand); hide(st.grip); if (st.ctlHand) hide(st.ctlHand.root); }
  if (xr.glove) hide(xr.glove.root);
}
// #758 lit = what is really happening (not the last tap): Twitch live (not connecting), DirroVJ on air
const twOn = S => !!(S && S.state === 'live');
const twLbl = (S, t) => !S ? 'SHOWTIME!' : S.state === 'live' ? '● LIVE' + (t ? ' ' + S.elapsed() : '') : S.state === 'connecting' ? 'CONNECTING…' : 'SHOWTIME!';   // #769 the page is SHOWTIME!
const vjOnAir = S => !!(S && S.stuRun && S.s8 && S.s8.run && performance.now() - S.s8.at < 3500);
const tvLbl = S => S.stu.on ? (S.stuRun ? 'DIRROVJ: ON' : 'DIRROVJ') : S.tvUp ? 'DIRROTV: ON' : 'DIRROTV';   // #380 the STREAM page's screen button
let tvDigits = '', tvForgetArm = 0;   // #376 the code being typed on the tablet; double-tap guard for FORGET TV
let pcamAutoReh = false;   // #374 the PHONE CAM page started the off-air shot for its preview (so leaving the page stops it again)
// #734 (owner) WEBCAM / WEBCAM+GEAR!: the robot DJ's hands only, where the controllers are (they follow the drawn hands, #469).
// Needs the robot avatar (AVATAR on, style ROBOT): its helmet, bust and crests are hidden for this render. Otherwise natural hands.
var pcamExtra = 0;
function robotHandsOnly(hide, cam) {
  const a = avatar; if (!a || a !== avatars.robot || !a.ready || !a.root || !a.root.visible || !a.hands) return false;
  if (!renderer.xr.isPresenting) return false;   // no controllers (desktop): nothing to put hands on
  const keep = new Set(); for (const H of a.hands) if (H && H.node) H.node.traverse(o => keep.add(o));
  a.root.traverse(o => { if (o.isMesh && !keep.has(o)) hide(o); });
  return true;
}
// #746 WEBCAM+GEAR! (uncalibrated webcam): a camera on the audience side of the mixer (the DJ faces -z, so the audience is
// at -z of the mixer), a little above the decks, framing both decks across a wide strip; only the gear and its case show
const BOOTH_ASP = 4.8; const boothCam = new THREE.PerspectiveCamera(30, BOOTH_ASP, 0.05, 20); rig.add(boothCam);
const _bT = new THREE.Vector3(), _bO = new THREE.Vector3();
function boothCamPose() {
  if (!mixer || !deckGroups[0] || !deckGroups[1]) return null;
  const m = mixer.position, yaw = mixer.rotation.y, top = deckGroups[0].position.y + DECK.H, d = 1.05;
  const ax = new THREE.Vector3(1, 0, 0).applyAxisAngle(_yAxis, yaw);
  const span = Math.abs(_bO.subVectors(deckGroups[0].position, deckGroups[1].position).dot(ax)) + 0.5;
  _bO.set(0, 0, -d).applyAxisAngle(_yAxis, yaw); boothCam.position.set(m.x + _bO.x, top + 0.26, m.z + _bO.z);
  boothCam.updateMatrixWorld(); boothCam.lookAt(rig.localToWorld(_bT.set(m.x, top - 0.05, m.z)));
  const hf = 2 * Math.atan(span * 0.5 * 0.92 / d), vf = 2 * Math.atan(Math.tan(hf / 2) / BOOTH_ASP) / DEG;
  if (boothCam.aspect !== BOOTH_ASP || Math.abs(boothCam.fov - vf) > 0.01) { boothCam.aspect = BOOTH_ASP; boothCam.fov = vf; boothCam.updateProjectionMatrix(); }
  boothCam.updateMatrixWorld();
  return boothCam;
}
function boothPrep() {
  const undo = [], hide = o => { if (o && o.visible) { o.visible = false; undo.push(o); } };
  hide(room); hide(skybox.group); hide(skyShadow); hide(neon); hide(facetWall && facetWall.obj);
  for (const o of [chatPanel && chatPanel.obj, chalkboard && chalkboard.obj, gopro && gopro.obj, gopro2 && gopro2.obj]) hide(o);
  if (avatar && avatar.root) hide(avatar.root);   // the real DJ is in the webcam picture
  if (xr) for (const st of xr.inputs) { hide(st.hand); hide(st.grip); hide(st.tipDot); hide(st.hitDot); hide(st.occS); hide(st.occC); hide(st.ray); if (st.ctlHand) hide(st.ctlHand.root); }
  if (xr && xr.glove) hide(xr.glove.root);
  if (spect && spect.helpers) spect.helpers.forEach(hide);
  const bg = scene.background; scene.background = null;
  return () => { for (const o of undo) o.visible = true; scene.background = bg; };
}
function pcamPrep(cam) {
  const undo = [], hide = o => { if (o && o.visible) { o.visible = false; undo.push(o); } };
  hide(room); hide(skybox.group); hide(skyShadow);
  if (streamer) {   // #372 WEBCAM: the camera picture with the objects chosen on OBJECTS drawn over it
    propHides(hide, streamer.showOpt, false); handsHides(hide, streamer.showOpt, true);   // #377 WEBCAM: natural hands, nothing drawn on them (3D / robot hands were too hard to line up)
    for (const o of [neon, chatPanel && chatPanel.obj, chalkboard && chalkboard.obj, gopro && gopro.obj, gopro2 && gopro2.obj]) if (behindDj(o, cam)) hide(o);   // #374 props behind the DJ are left out
  }
  if (spect && spect.helpers) spect.helpers.forEach(hide);
  pcamExtra = robotHandsOnly(hide, cam) ? 1 << AV_LAYER : 0;   // #734 just the robot DJ's hands where the controllers are
  if (!pcamExtra && avatar && avatar.root) hide(avatar.root);   // #385 the real DJ is in this picture
  if (xr) for (const st of xr.inputs) { hide(st.tipDot); hide(st.hitDot); hide(st.occS); hide(st.occC); hide(st.ray); }
  const bg = scene.background; scene.background = null;
  if (armSleeves) armSleeves.group.visible = false;   // #377 natural hands: no sleeves either
  const kp = key.position.clone(), kc = key.color.clone();
  if (streamer.pc_.light && skyKeyLight) {
    const d = skyKeyLight.dir.clone().applyAxisAngle(_yAxis, settings.skyTurn * DEG + skySpin.ang), hz = Math.hypot(d.x, d.z) || 1, up = Math.max(d.y, Math.sin(35 * DEG)), k = Math.sqrt(1 - up * up) / hz;
    key.position.set(d.x * k, up, d.z * k).multiplyScalar(2.7).add(key.target.position); key.color.setRGB(1, 1, 1).lerp(skyKeyLight.color, 0.5);
  }
  return () => { pcamExtra = 0; for (const o of undo) o.visible = true; scene.background = bg; if (armSleeves) armSleeves.group.visible = false; key.position.copy(kp); key.color.copy(kc); };
}
function pcamMovers() {   // LATENCY MATCH: everything that follows the hands (joints, grips, drawn hands / glove, sleeves)
  const out = [], add = o => { if (o) o.traverse(n => out.push(n)); };
  if (xr) { for (const st of xr.inputs) { add(st.grip); add(st.hand); if (st.ctlHand) add(st.ctlHand.root); } if (xr.glove) add(xr.glove.root); }
  if (armSleeves) armSleeves.tubes.forEach(t => out.push(t));
  return out;
}
function stepArmSleeves() {   // posed every frame while PHONE CAM runs (so LATENCY MATCH has their history), drawn only in its render
  if (!armSleeves || !streamer || !streamer.active || streamer.source !== 'pcam') return;
  const xrOn = renderer.xr.isPresenting;
  armSleeves.update(xrOn ? xrPose(renderer, xr && xr.inputs) : demoPose(rig, djGear(), (performance.now() - _djT0) / 1000));
}
// #337 the stream's own copy of the LED playlist's current clip (used while the LED wall is switched off and so not
// decoding): same file, kept within 0.5 s of the playlist clock; closed 3 s after the stream stops asking for it
const sclip = { name: null, el: null, url: null, img: false, used: 0 };
function streamClip() {
  sclip.used = performance.now();
  // the LED playlist running (wall on CLIPS, or switched off): follow it; else (wall on AVACAM / OFF) run the LED LIST itself
  const follow = !!(led.on && led.name);
  if (!follow && !led.files.length) return [];
  if (!follow && (!sclip.own || !led.files.some(f => f.name === sclip.ownName))) { sclip.own = true; sclip.ownI = 0; sclip.ownName = led.files[0].name; sclip.ownT = performance.now(); }
  if (follow) sclip.own = false;
  const name = follow ? led.name : sclip.ownName;
  if (sclip.name !== name) {
    closeStreamClip(); const f = led.fileNamed(name); if (!f) return [];
    sclip.name = name; sclip.img = !!led.img;
    if (sclip.img) createImageBitmap(f).then(b => { if (sclip.name === name) sclip.el = b; else b.close(); }).catch(() => {});
    else {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'auto';
      sclip.url = URL.createObjectURL(f); v.src = sclip.url; sclip.el = v; v._vname = name;   // #832
      v.loop = follow || led.files.length < 2;   // running the list itself: next clip at the end (one clip: loop it)
      v.addEventListener('loadedmetadata', () => { try { v.currentTime = follow ? led.state().t || 0 : 0; } catch (e) {} v.play().catch(() => {}); }, { once: true });
      if (!follow) v.addEventListener('ended', streamClipNext);
    }
    sclip.ownT = performance.now();
  }
  const v = sclip.el;
  if (follow && v && !sclip.img && v.readyState >= 1) { const t = led.state().t; if (t != null && Math.abs(v.currentTime - t) > 0.5) v.currentTime = t; if (v.paused) v.play().catch(() => {}); }
  if (!follow && sclip.img && performance.now() - sclip.ownT > 8000) streamClipNext();   // images 8 s each, like the playlist
  return v ? [{ el: v }] : [];
}
function streamClipNext() {   // own runner: the next item of the LED LIST
  if (!led.files.length) return; sclip.ownI = (sclip.ownI + 1) % led.files.length; sclip.ownName = led.files[sclip.ownI].name; sclip.ownT = performance.now();
}
function closeStreamClip() {
  const e = sclip.el; if (e) { if (sclip.img) { try { e.close(); } catch (er) {} } else { e.pause(); e.removeAttribute('src'); e.load(); } }
  if (sclip.url) URL.revokeObjectURL(sclip.url);
  sclip.name = sclip.el = sclip.url = null; sclip.img = false;
}
setInterval(() => { if (sclip.name && performance.now() - sclip.used > 3000) closeStreamClip(); }, 1000);
let lib = null;
const decks = [0, 1].map(i => ({
  i, name: DECK_NAMES[i], g: deckGroups[i], record: null, side: null, track: null, duration: 0,
  loaded: false, loading: false, motorOn: false, power: true, speed: 1, pitch: 0, range: (settings.pitchRange && settings.pitchRange[i]) || 0.08, platterAngle: 0, recAngle: 0, angleOffset: 0,
  arm: { yaw: deckGroups[i].userData.restYaw || 0, lift: 1, targetYaw: deckGroups[i].userData.restYaw || 0, targetLift: 1, onLand: null, parking: false },
  loadToken: 0,
}));
let held = null;           // Record3D in the "hand"
let lastTouched = 0;       // phase lead for SYNC (CLAUDE.md #8)
let syncAnim = null;
let syncFlash = { t: 0, color: 'blue' };
let splitCue = false;
const cueOn = [false, false];
let acidCueOn = false;   // Gemini_acid: ACID CUE on the mixer. #607 a normal pre-listen: adds the TB-03 to the cue bus, master untouched

// mixer control values (0..1, 0.5 neutral) and defaults
const MIXDEF = {
  'A.trim': 0.5, 'A.hi': 0.5, 'A.mid': 0.5, 'A.low': 0.5, 'A.filter': 0.5, 'A.pan': 0.5, 'A.fader': 0.8,
  'B.trim': 0.5, 'B.hi': 0.5, 'B.mid': 0.5, 'B.low': 0.5, 'B.filter': 0.5, 'B.pan': 0.5, 'B.fader': 0.8,
  master: 0.8, xfader: 0, 'mic.gain': 0.5, 'mic.pitch': 0.5, hpmix: 0.5, 'loop.vol': 0.8, 'acid.vol': 0.8,   // #334 🎧 MIX (centre = cue + master both full)   // LOOPER: 0.8 = the loop at the level it was sampled   // Gemini_acid: TB-03 volume (routes to master or cue)
};
const mixVal = { ...MIXDEF };

function applyMix(id) {
  if (!engine.ctx) return;
  const v = mixVal[id];
  if (id === 'master') return engine.setMaster(v);
  if (id === 'xfader') return engine.setCrossfader(v);
  if (id === 'mic.gain') return engine.setMicGain(v);
  if (id === 'mic.pitch') return engine.setMicPitch(v);
  if (id === 'hpmix') return engine.setHpMix(v);   // #334
  if (id === 'loop.vol') return engine.setLoopVol(v);   // LOOPER
  if (id === 'acid.vol') return engine.setAcidVol(v);   // Gemini_acid: ACID VOL = the TB-03's channel fader into the master (#607)
  const [ch, what] = id.split('.'); const i = ch === 'A' ? 0 : 1;
  if (what === 'trim') engine.setTrim(i, v);
  else if (what === 'hi' || what === 'mid' || what === 'low') engine.setEQ(i, what, v);
  else if (what === 'filter') engine.setFilter(i, v);
  else if (what === 'pan') engine.setPan(i, v);
  else if (what === 'fader') engine.setFader(i, v);
}
function mixLabel(id) {
  const v = mixVal[id];
  if (id === 'acid.vol') return `Acid Vol ${v < 0.01 ? 'off' : Math.round(v * 100) + '%'}${acidCueOn ? ' (CUE on)' : ''}`; // Gemini_acid; #607 one fader into the master, like a deck
  const [ch, what] = id.includes('.') ? id.split('.') : ['', id];
  const pre = ch ? ch + ' ' : '';
  switch (what) {
    case 'trim': return `${pre}Trim ${((v < 0.5 ? (v - 0.5) * 24 : (v - 0.5) * 48)).toFixed(1)} dB`;
    case 'hi': case 'mid': case 'low': {
      const db = v < 0.5 ? -40 * Math.pow(1 - v / 0.5, 1.6) : (v - 0.5) / 0.5 * 6;
      return `${pre}${what.toUpperCase()} ${db <= -39.5 ? 'KILL' : db.toFixed(1) + ' dB'}`;
    }
    case 'filter': return `${pre}Filter ${Math.abs(v - 0.5) < 0.04 ? 'off' : v < 0.5 ? 'low-pass' : 'high-pass'}`;
    case 'pan': {
      const p = (v - 0.5) * 2; const t = decks[ch === 'A' ? 0 : 1].track;
      const s = t && t.split ? (p < -0.95 ? ' (vocal only)' : p > 0.95 ? ' (instrumental only)' : '') : '';
      return `${pre}Pan ${Math.abs(p) < 0.02 ? 'C' : (p < 0 ? 'L' : 'R') + Math.round(Math.abs(p) * 100)}${s}`;
    }
    case 'fader': return `${pre}Fader ${Math.round(v * 100)}%`;
    case 'master': return `Master ${Math.round(v * 100)}%`;
    case 'gain': if (settings.micRoute !== 'app') return v <= 0.5 ? 'Talkover: no duck (voice comes from the Quest / BeamXR mic)' : `Music ducks ${engine.micDuckDb(v).toFixed(0)} dB while MIC is on`;
      return v < 0.5 ? `Mic level ${engine.micGainOf(v) <= 0 ? 'off' : (20 * Math.log10(engine.micGainOf(v)) >= 0 ? '+' : '') + (20 * Math.log10(engine.micGainOf(v))).toFixed(1) + ' dB'}` : `Mic full (+20 dB), music ducks ${engine.micDuckDb(v).toFixed(0)} dB while MIC is on`;   // #334
    case 'pitch': if (settings.micRoute !== 'app') return 'Voice pitch: only with Mic route "Through the mixer"';
    { const st = engine.micSemitones(v); return `Mic pitch ${st === 0 ? '0' : (st > 0 ? '+' : '') + st.toFixed(1)} semitones`; }
    case 'hpmix': return `Headphones ${v < 0.03 ? 'cue only' : v > 0.97 ? 'master only' : Math.abs(v - 0.5) < 0.03 ? 'cue + master' : v < 0.5 ? 'more cue' : 'more master'} (stream untouched)`;   // #334
    case 'vol': return `Loop volume ${v < 0.01 ? 'off' : Math.round(20 * Math.log10(Math.pow(v / 0.8, 2) + 1e-9)) + ' dB'} (the loop then goes through that channel's EQ and filter)`;   // LOOPER
    case 'xfader': return `Crossfader ${v < -0.02 ? 'A ' + Math.round(-v * 100) : v > 0.02 ? 'B ' + Math.round(v * 100) : 'centre'}`;
  }
  return id;
}
function updateMixVisual(id) {
  const c = mixer.userData.controls[id]; if (!c) return;
  const v = mixVal[id];
  if (id === 'xfader') { const t = mixer.userData.xTravel; c.position.x = t.x0 + (v + 1) / 2 * (t.x1 - t.x0); return; }
  if (id.endsWith('.fader')) { const t = mixer.userData.faderTravel; c.position.z = t.z1 - v * (t.z1 - t.z0); return; }
  c.rotation.y = -((v - 0.5) * 300) * Math.PI / 180;
  if (mixer.userData.syncKnob) mixer.userData.syncKnob(c);
}
Object.keys(mixVal).forEach(updateMixVisual);

// ------------------------------------------------------------------ library + crate
const crateState = { pl: 0, sel: 0 };
const sideCache = new Map(); // track id -> Promise<{bytes, art}>
const artCache = new Map();  // track id -> ImageBitmap|null
const artBlobs = new Map();  // track id -> the cover as stored in the MP3 (sent as-is to the spectator phone, #161)
// #231 more pictures from the tag: the centre label (ID3 picture type 6, Media) and the back cover (type 4)
const labelArt = new Map();  // track id -> ImageBitmap (only when the file has a Media picture)
const backBlobs = new Map(); // track id -> Blob (only when the file has a Back cover)
const labelArtB = new Map(); // #232 track id -> the B label kept inside that (A side's) file
async function keepExtraPics(track, tag) {
  if (tag.media) { try { labelArt.set(track.id, await createImageBitmap(tag.media)); } catch {} }
  if (tag.mediaB) { try { labelArtB.set(track.id, await createImageBitmap(tag.mediaB)); } catch {} }
  if (tag.back) backBlobs.set(track.id, tag.back);
}
const labelOf = t => (t && (labelArt.get(t.id) || artCache.get(t.id))) || null;   // label: Media picture, else the cover

function currentList() {
  if (CAMERA_ROLE) return remoteCrate ? remoteCrate.list : [];   // #218 the phone shows the Quest's crate view
  return search.results ? search.results : lib ? lib.playlists[crateState.pl].records : [];
}
// ---- #218 the record crate on the spectator phone: real sleeve covers, the picked record and the lid screen.
// The Quest sends a small 'crate' message whenever its crate view changes (the tracks in the visible slots, the
// pick, lid open / shut) and the lid screen as a small JPEG when it changes; the phone runs the same layoutSleeves /
// assignCovers / drawCrateDiscLabel on it. Covers travel once per track (256 px JPEG, on request) and the phone keeps
// them in its own storage ('vire-covers/<key>.jpg'), so after a set or a PREP COVERS (SYNC tab) they are local.
// key = hash of title | artist | duration: stable even if the library is re-imported with new ids.
let remoteCrate = null;
const coverTracks = new Map();   // Quest: key -> track (for the phone's cover requests)
function coverKey(t) { let h = 2166136261; for (const ch of (t.title || '') + '|' + (t.artist || '') + '|' + Math.round(t.duration || 0)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return 'c' + h.toString(36); }
function crateView(list, start, n, shut) {   // Quest: what the phone needs to lay out the same sleeves
  const items = [];
  for (let k = 0; k < n; k++) {
    const r = list[start + k]; if (!r) continue;
    const t = r.sides.A || r.sides.B, key = t ? coverKey(t) : '';
    if (t && key) coverTracks.set(key, t);
    items.push([start + k, key, r.title || '', r.artist || '', r.bpm ? +(+r.bpm).toFixed(1) : 0, r.missing ? 1 : 0, r.size === 7 ? 7 : 12]);   // #262 size
  }
  return { k: 'crate', n: list.length, sel: crateState.sel, shut: shut ? 1 : 0, items };
}
async function coverFor(key) {   // Quest: the cover of a track by key, as stored in the MP3 (null = none)
  const t = coverTracks.get(key); if (!t) return null;
  await fetchArt(t); return artBlobs.get(t.id) || null;
}
// phone side
const phoneCovers = { ask: null, waits: new Map(), dir: null };
async function coverDir() { if (!phoneCovers.dir) phoneCovers.dir = (await navigator.storage.getDirectory()).getDirectoryHandle('vire-covers', { create: true }); return phoneCovers.dir; }
async function coverHave(keys) { const d = await coverDir(), have = []; for (const k of keys) { try { await d.getFileHandle(k + '.jpg'); have.push(k); } catch {} } return have; }
function phoneArt(track) {   // camera role: fetchArt from the phone's cover store, else ask the Quest
  const key = track.id;
  if (artCache.has(key)) return Promise.resolve(artCache.get(key));
  if (artPending.has(key)) return artPending.get(key);
  const p = (async () => {
    let art = null;
    try { const f = await (await (await coverDir()).getFileHandle(key + '.jpg')).getFile(); art = await createImageBitmap(f); }
    catch {
      if (!phoneCovers.ask) { artPending.delete(key); return null; }   // not cached yet, and no Quest: try again later
      art = await new Promise(res => { phoneCovers.waits.set(key, res); phoneCovers.ask(key); setTimeout(() => { if (phoneCovers.waits.get(key) === res) { phoneCovers.waits.delete(key); res(undefined); } }, 15000); });
      if (art === undefined) { artPending.delete(key); return null; }   // timed out: not cached, asked again next time
    }
    artCache.set(key, art); artPending.delete(key); return art;
  })();
  artPending.set(key, p); return p;
}
const crateRemote = {   // handed to spectator-client.js (camera role)
  setAsk(fn) { phoneCovers.ask = fn; },
  spiders(a) { spidersApply(a); },   // #262
  sleeveMake(m) {   // #503 a sleeve the Quest has out of the crate: the same jacket (cover from the phone's store or the Quest, title / artist on the back)
    const r = { title: m.title || '', artist: m.artist || '', size: m.size === 7 ? 7 : 12, sides: { A: { id: m.key || 'none', missing: !m.key }, B: null } };
    const sl = makeSleeve(r);
    if (m.key) phoneArt(r.sides.A).then(a => { if (a && !sl.gone) drawSleeveArt(sl); });
    return sl;
  },
  sleeveDrop(sl) { disposeSleeve(sl); },
  onCrate(m) {
    const list = new Array(m.n);
    for (const [i, key, title, artist, bpm, missing, size] of m.items) list[i] = { title, artist, bpm, missing: !!missing, size: size === 7 ? 7 : 12, sides: { A: { id: key || 'none', missing: !key }, B: null } };
    remoteCrate = { list, shut: !!m.shut }; crateState.sel = Math.min(m.sel, Math.max(0, m.n - 1));
    layoutSleeves();
  },
  async onScreen(m) {   // the lid screen as the Quest draws it
    try {
      const bm = await createImageBitmap(new Blob([Uint8Array.from(atob(m.img), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
      const { g, canvas: c } = crateScreen; g.drawImage(bm, 0, 0, c.width, c.height); bm.close(); crateScreen.commit();
    } catch {}
  },
  async onCover(m) {   // a cover from the Quest: keep it, and draw it wherever it is waiting
    let art = null;
    if (m.img) {
      const blob = new Blob([Uint8Array.from(atob(m.img), c => c.charCodeAt(0))], { type: 'image/jpeg' });
      try { const w = await (await (await coverDir()).getFileHandle(m.key + '.jpg', { create: true })).createWritable(); await w.write(blob); await w.close(); } catch {}
      try { art = await createImageBitmap(blob); } catch {}
    }
    const res = phoneCovers.waits.get(m.key);
    if (res) { phoneCovers.waits.delete(m.key); res(art); }
    else if (art && !artCache.get(m.key)) { artCache.set(m.key, art); if (remoteCrate) layoutSleeves(); }
  },
  coverHave,
};

// ---- crate search (owner, 26 Sep; CLAUDE.md #73). Whole collection, every field: title, artist, genre,
// key and BPM ('128' = within 1 BPM, '124-130' = range). All words must match. Results replace the
// crate's list (screen and sleeves) until cleared. Typed on the LCD's own keyboard (fingertip / controller
// tip pokes, mouse clicks), or through a real <input>: the mic button focuses it, which brings up the Meta
// system keyboard with its voice dictation in the headset (needs a trigger press or pinch, i.e. a user
// gesture), and a normal text field on the desktop ('/' key).
const search = { q: '', results: null, kb: false, keys: [], btns: [], flash: null, hint: 0 };
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function matchTok(r, t) {
  let m;
  if ((m = t.match(/^(\d{2,3}(?:\.\d+)?)-(\d{2,3}(?:\.\d+)?)$/))) {
    const a = Math.min(+m[1], +m[2]), b = Math.max(+m[1], +m[2]);
    return r.bpm && r.bpm >= a - 0.05 && r.bpm <= b + 0.05 ? 2 : -1;
  }
  if (/^\d{2,3}(\.\d+)?$/.test(t) && +t >= 50 && +t <= 220 && r.bpm && Math.abs(r.bpm - +t) <= 1) return 3;
  if (/^([a-g][#b]?m?|\d{1,2}[ab])$/.test(t) && norm(r.key) === t) return 3;
  const h = r._hay, i = h.indexOf(t); if (i < 0) return -1;
  if (r._title.startsWith(t)) return 4;
  return i === 0 || h[i - 1] === ' ' ? 2 : 1;
}
function runSearch() {
  const q = norm(search.q).trim();
  if (!lib || !q) { search.results = null; return; }
  const toks = q.split(/\s+/).filter(Boolean), out = [];
  for (const r of lib.records) {
    if (r._hay === undefined) { r._title = norm(r.title); r._hay = norm(`${r.title} ${r.artist || ''} ${r.genre || ''} ${r.key || ''}`); }
    let score = 0;
    for (const t of toks) { const m = matchTok(r, t); if (m < 0) { score = -1; break; } score += m; }
    if (score >= 0) out.push({ r, score });
  }
  out.sort((a, b) => (a.r.missing - b.r.missing) || (b.score - a.score) || a.r.title.localeCompare(b.r.title));
  search.results = out.map(o => o.r);
}
function setQuery(q) {
  search.q = q; runSearch(); crateState.sel = 0;
  if (searchInput.value !== q) searchInput.value = q;
  drawCrateScreen(); layoutSleeves();
}
function exitSearch() {
  search.q = ''; search.results = null; search.kb = false; searchInput.value = '';
  if (document.activeElement === searchInput) searchInput.blur();
  crateState.sel = 0; drawCrateScreen(); layoutSleeves();
}
function kbKey(k) {
  if (k === 'DONE') { search.kb = false; search.target = null; drawCrateScreen(); return; }
  if (search.target === 'plname') {   // #392 typing the playlist's name
    let n = plNow.name || '';
    if (k === '⌫') n = n.slice(0, -1); else if (k === 'SPACE') n += ' '; else if (k === 'CLEAR') n = ''; else n += k;
    search.flash = { k, t: performance.now() }; setTimeout(drawCrateScreen, 150);
    plRename(n); return;
  }
  let q = search.q;
  if (k === '⌫') q = q.slice(0, -1); else if (k === 'SPACE') q += ' '; else if (k === 'CLEAR') q = ''; else q += k.toLowerCase();
  search.flash = { k, t: performance.now() }; setTimeout(drawCrateScreen, 150);
  setQuery(q);
}
// the real text field (native keyboard / dictation in the headset, typing on the desktop)
const searchInput = document.createElement('input');
Object.assign(searchInput, { type: 'search', placeholder: 'Search the crate: title, artist, genre, key, BPM', autocomplete: 'off', spellcheck: false, enterKeyHint: 'search' });
searchInput.id = 'crateSearch';
searchInput.style.cssText = 'position:fixed;left:50%;top:52px;transform:translateX(-50%);width:min(460px,76vw);padding:8px 12px;font:500 15px system-ui,sans-serif;border-radius:8px;border:1px solid #4aa8f0;background:#141925;color:#e6e9ec;z-index:50;opacity:0;pointer-events:none';
document.body.appendChild(searchInput);
searchInput.addEventListener('focus', () => { searchInput.style.opacity = 1; searchInput.style.pointerEvents = 'auto'; });
searchInput.addEventListener('blur', () => { searchInput.style.opacity = 0; searchInput.style.pointerEvents = 'none'; });
searchInput.addEventListener('input', () => { if (search.target === 'plname') plRename(searchInput.value); else setQuery(searchInput.value); });   // #392
searchInput.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') searchInput.blur();
  if (e.key === 'Escape') { if (!searchInput.value) exitSearch(); searchInput.blur(); }
});
function openNativeKeyboard() {
  if (plMode()) search.target = 'plname';   // #392 on the PLAYLIST view the mic names the playlist
  const v = search.target === 'plname' ? (plNow.name || '') : search.q;
  searchInput.value = v;
  try { searchInput.focus({ preventScroll: true }); searchInput.setSelectionRange(v.length, v.length); } catch (e) {}
  const ok = document.activeElement === searchInput;
  if (!ok) { search.hint = performance.now() + 3000; drawCrateScreen(); setTimeout(drawCrateScreen, 3100); }
  return ok;
}
// XR: a trigger press or pinch at the mic button (a real user gesture, so the system keyboard may open)
function crateMicSelect(P) {
  if (sysKbPending) { sysKbPending = false; if (openSysKb()) return true; }   // #387 the tablet KEYBOARD page asked for the Meta keyboard; this trigger / pinch is the user gesture it needs
  if (!crateLidOpen() || !search.btns.length) return false;
  const scr = crate.userData.screen, l = scr.worldToLocal(P.clone());
  const sw = scr.geometry.parameters.width, sh = scr.geometry.parameters.height, c = crateScreen.canvas;
  if (Math.abs(l.z) > 0.04) return false;
  const px = (l.x / sw + 0.5) * c.width, py = (0.5 - l.y / sh) * c.height, mg = 0.02 / sw * c.width;
  const b = search.btns.find(b => b.id === 'mic');
  if (!b || px < b.x - mg || px > b.x + b.w + mg || py < b.y - mg || py > b.y + b.h + mg) return false;
  openNativeKeyboard(); return true;
}

initDiscogsToken();   // #393
initRelayFromUrl();   // #427 ?relay=wss://… saves the Dirrogram relay on this headset
async function loadLibrary() {
  sideCache.clear();
  try {
    let text, resolve, from, index = null;
    if (settings.source === 'headset') {
      if (!store.opfsSupported()) throw new Error('this browser has no private file storage');
      index = await store.loadIndex();
      const xmls = index.filter(f => /\.xml$/i.test(f.path));
      if (!xmls.length && !index.some(f => /\.(mp3|m4a|aac|wav|aiff?|flac|ogg)$/i.test(f.path))) throw new Error(index.length ? 'no songs or Rekordbox XML among the imported files' : 'nothing imported yet');
      if (xmls.length) {   // #222 an XML is optional now: songs without one go to 'Unsorted'
        // #544 several playlist XMLs on the headset (AI-made playlists next to the main one): the one picked under Music library,
        // else the one imported last (an old index without times falls back to rekordbox.xml, then the first)
        const newest = xmls.slice().sort((a, b) => (b.t || 0) - (a.t || 0))[0];
        const pick = xmls.find(f => f.path === settings.hxml) || (newest && newest.t ? newest : null) || xmls.find(f => /(^|\/)rekordbox\.xml$/i.test(f.path)) || xmls[0];
        hxmlList(xmls, pick.path);
        text = await (await store.readFile(pick.path)).text(); from = pick.path + ' on this headset';
      } else from = 'songs on this headset (no Rekordbox XML)';
      resolve = store.opfsResolver(index);
      vvIndex = new Map(index.filter(f => VIDEO_EXT.test(f.path)).map(f => [vvKey(baseName(f.path)), f.path]));   // #177
    } else {
      let customText = window._customXmlText;
      if (customText) {
        text = customText;
        from = window._customXmlName || 'chosen XML';
      } else {
        const tryXml = [
          settings.xml,
          settings.xml ? `SONGSXML/${settings.xml}` : null,
          'SONGSXML/ViRE_Halloween.xml',
          'ViRE_Halloween.xml',
          'SONGSXML/ViRE_1Rekordbox.xml',
          'ViRE_1Rekordbox.xml',
          'SONGSXML/rekordbox.xml',
          'rekordbox.xml',
          'ViRE_rekordbox.xml'
        ].filter(Boolean).flatMap(x => store.PC_BASE ? [x, store.PC_BASE + x] : [x]);   // #737 off the laptop: also from its test server
        for (const x of tryXml) {
          try {
            const r = await fetch(x);
            if (r.ok) { const t = await r.text(); if (/<DJ_PLAYLISTS[\s>]/i.test(t)) { text = t; from = x; break; } }   // #544 a missing file can come back as the start page (Cloudflare Pages)
          } catch {}
        }
        if (!text) throw new Error('no library XML found on the PC');
      }
      resolve = store.pcResolver;
    }
    lib = text ? parseLibrary(text, resolve) : emptyLibrary();
    // gemini_neon 2026-11-19: auto-attach *_b / *_b_s B-side MP3s from Collection (Quest OPFS or PC test server) onto matching XML A-side records
    if (index) {
      attachSideBFiles(lib, index.map(f => ({ path: f.path, opfs: f.path })));
    } else if (lib.records.length) {
      try {
        const sbRes = await fetch((store.PC_BASE || '') + 'api/sideb-files');
        if (sbRes.ok) {
          const sbJson = await sbRes.json();
          const sbFiles = (sbJson && sbJson.files) || [];
          attachSideBFiles(lib, sbFiles.map(p => ({ path: p, url: (store.PC_BASE || '') + p.split('/').map(encodeURIComponent).join('/') })));
        }
      } catch {}
    }
    const unsorted = index ? addUnsorted(lib, index) : 0;   // #222
    if (unsorted) scanUnsorted(lib);
    const pairs = lib.records.filter(r => r.paired).length;
    const splits = [...lib.tracks.values()].filter(t => t.split).length;
    const missing = [...lib.tracks.values()].filter(t => t.missing).length;
    $('#libstatus').textContent = `${from}: ${lib.tracks.size} tracks${unsorted ? ` (${unsorted} records in Unsorted)` : ''}${missing ? ` (${missing} not found)` : ''}, ${lib.records.length} records, ${pairs} with A/B sides, ${splits} split sides, ${lib.playlists.length - 1} playlists`;
  } catch (e) {
    lib = null;
    $('#libstatus').textContent = `No library: ${e.message}`;
  }
  try { const pr = await listPressings(); if (pr.length) { if (!lib) lib = emptyLibrary(); addPressings(lib, pr); } } catch (e) { console.warn('pressings', e); }   // #224
  if (!CAMERA_ROLE) { if (!lib) lib = emptyLibrary(); addExamples(lib); }   // #231
  plAttach();   // #392
  restoreMilkSleeves();   // #398
  crateState.pl = 0; crateState.sel = 0; search.q = ''; search.results = null; searchInput.value = '';
  drawCrateScreen(); layoutSleeves();
}

// #222 Unsorted songs: read each file's ID3 tag in the background (title, artist, BPM, key; the cover is left for
// the crate's own lazy cover reading), then re-sort the Unsorted list and the Collection by the real titles.
async function scanUnsorted(L) {
  const tracks = [...L.tracks.values()].filter(t => t.unsorted); let n = 0;
  for (const t of tracks) {
    if (lib !== L) return;   // the library was reloaded
    try {
      const f = await store.readFile(t.opfs), head = new Uint8Array(await f.slice(0, 10).arrayBuffer());
      if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
        const size = ((head[6] & 127) << 21) | ((head[7] & 127) << 14) | ((head[8] & 127) << 7) | (head[9] & 127);
        const tag = readID3(await f.slice(0, Math.min(size + 10, 4 * 1024 * 1024)).arrayBuffer());
        const r = t.record;
        if (tag.artist) t.artist = tag.artist;
        if (tag.title && !t.side) t.title = tag.title;   // two-sided records keep the file-name title that paired them
        if (tag.bpm > 0) { t.bpm = tag.bpm; t.bpmSrc = 'id3'; }
        if (tag.key) { t.key = tag.key; t.id3Key = tag.key; }
        if (r) { const m = r.sides.A || r.sides.B; if (m === t) { r.title = t.title; r.artist = t.artist; r.bpm = t.bpm; r.key = t.key; } }
      }
    } catch {}
    if (++n % 25 === 0) { drawCrateScreen(); await new Promise(res => setTimeout(res, 0)); }
  }
  if (lib !== L) return;
  const byT = (a, b) => (a.missing - b.missing) || a.title.localeCompare(b.title);
  const un = L.playlists.find(p => p.name === 'Unsorted'); if (un) un.records.sort(byT);
  L.playlists[0].records.sort(byT);
  drawCrateScreen(); layoutSleeves();
}
// BPM priority (owner, #102): the MP3's own ID3 BPM (TBPM) first, Rekordbox only when the file has none.
// Read whenever the tag is read (cover art for the crate, or the whole file when a record is pulled).
function useID3Bpm(track, tag) {
  if (track && tag && tag.key && !track.id3Key) track.id3Key = tag.key;   // TKEY, shown by the mixer's KEY mode (#116)
  if (!track || !tag || !(tag.bpm > 0) || track.bpmSrc === 'id3') return;
  track.rbBpm = track.bpm; track.bpm = tag.bpm; track.bpmSrc = 'id3';
  // #118 (owner): the crate list (and its BPM search) keeps showing the Rekordbox XML BPM for now; only the
  // decks use the ID3 BPM. Reading BPM/key from every MP3 for the crate may come later.
}
// Cover art only: read just the ID3 tag (a few hundred KB at most), not the whole song (CLAUDE.md #41).
const artPending = new Map(); let artActive = 0; const artQueue = [];
function fetchArt(track) {
  if (!track || track.missing) return Promise.resolve(null);
  if (CAMERA_ROLE) return phoneArt(track);   // #218
  if (track.press) return pressArt(track);   // #224 pressed record: its own label picture
  if (artCache.has(track.id)) return Promise.resolve(artCache.get(track.id));
  if (artPending.has(track.id)) return artPending.get(track.id);
  const p = new Promise(res => artQueue.push({ track, res }));
  artPending.set(track.id, p); pumpArt(); return p;
}
async function pumpArt() {
  while (artActive < 2 && artQueue.length) {
    const { track, res } = artQueue.shift(); artActive++;
    (async () => {
      let art = null;
      try {
        let head;
        const part = async (a, b) => {
          if (track.opfs) return (await store.readFile(track.opfs)).slice(a, b).arrayBuffer();
          let r = await fetch(track.url, { headers: { Range: `bytes=${a}-${b - 1}` } });
          if (!r.ok && /^Collection\//i.test(track.url)) {
            const alt = track.url.replace(/^Collection\//i, 'Halloween/');
            const r2 = await fetch(alt, { headers: { Range: `bytes=${a}-${b - 1}` } });
            if (r2.ok) { track.url = alt; r = r2; }
          }
          return r.arrayBuffer();
        };
        head = new Uint8Array(await part(0, 10));
        if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
          const size = ((head[6] & 127) << 21) | ((head[7] & 127) << 14) | ((head[8] & 127) << 7) | (head[9] & 127);
          const tag = await part(0, Math.min(size + 10, 4 * 1024 * 1024));
          const t = readID3(tag); useID3Bpm(track, t); if (t.picture) { art = await createImageBitmap(t.picture); artBlobs.set(track.id, t.picture); } await keepExtraPics(track, t);
        }
      } catch (e) { /* no art */ }
      try { const a2 = await applyRelabel(track); if (a2) art = a2; } catch (e) {}   // #738 pictures stamped onto this record win over the MP3's
      artCache.set(track.id, art); artPending.delete(track.id); res(art);
    })().finally(() => { artActive--; pumpArt(); });
  }
}

function fetchSide(track) {
  if (!track || track.missing) return Promise.resolve(null);
  if (sideCache.has(track.id)) return sideCache.get(track.id);
  const p = (async () => {
    if (track.press) return { bytes: await pressBytes(track), art: await pressArt(track).then(a => labelArt.get(track.id) || a) };   // #224 (#393 the label, not the sleeve)
    let bytes;
    if (track.opfs) bytes = await (await store.readFile(track.opfs)).arrayBuffer();
    else {
      let r = await fetch(track.url);
      if (!r.ok && /^Collection\//i.test(track.url)) {
        const alt = track.url.replace(/^Collection\//i, 'Halloween/');
        const r2 = await fetch(alt);
        if (r2.ok) { track.url = alt; r = r2; }
      }
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${decodeURIComponent(track.url)}`);
      bytes = await r.arrayBuffer();
    }
    let art = null;
    try {
      const tag = readID3(bytes); useID3Bpm(track, tag);
      if (tag.picture) { art = await createImageBitmap(tag.picture); artBlobs.set(track.id, tag.picture); }
      await keepExtraPics(track, tag);
    } catch (e) { console.warn('art', e); }
    try { const a2 = await applyRelabel(track); if (a2) art = a2; } catch (e) {}   // #738
    artCache.set(track.id, art);
    return { bytes, art: labelArt.get(track.id) || (track.side === 'B' && labelArtB.get(track.id)) || art };   // #231 the record's label (#232 a _b file's 'Label B' is its own)
  })();
  sideCache.set(track.id, p);
  p.catch(() => sideCache.delete(track.id));
  // keep the byte cache small
  if (sideCache.size > 10) { const k = sideCache.keys().next().value; sideCache.delete(k); }
  return p;
}

// Grooves while you hold the record (#70): like Vinyl Reality, pulling a record starts decoding its playing
// side in the background (worker), so the grooves appear in your hand and the deck starts at once when you
// drop it on. The decoded PCM waits in a 2-entry cache for the deck; the groove envelope (32 KB per side) is
// kept for every side ever decoded, so a record you pull again shows its grooves immediately.
const envCache = new Map();      // track id -> { env, duration }
const decodeCache = new Map();   // track id -> Promise<decoded PCM>, taken (and removed) by loadSide
function showEnv(rec3d, side) {
  const t = rec3d.track(side), e = t && envCache.get(t.id);
  if (e && !rec3d.disposed && rec3d.envs[side] !== e.env) { rec3d.envs[side] = e.env; rec3d.durations[side] = e.duration; rec3d.redraw(side); }
}
function predecode(rec3d, side) {
  const t = rec3d.track(side); if (!t || t.missing) return;
  showEnv(rec3d, side);
  if (!decodeCache.has(t.id)) {
    while (decodeCache.size >= 2) decodeCache.delete(decodeCache.keys().next().value);
    const p = (async () => {
      await engine.init();
      const data = await fetchSide(t);
      const dec = await engine.decode(data.bytes.slice(0));
      envCache.set(t.id, { env: dec.env, duration: dec.duration, flux: dec.flux, fh: dec.fh });
      return dec;
    })();
    p.catch(() => decodeCache.delete(t.id));
    decodeCache.set(t.id, p);
  }
  decodeCache.get(t.id).then(() => showEnv(rec3d, side)).catch(() => {});
}
async function prepareArt(rec3d) {
  for (const s of ['A', 'B']) {
    const t = rec3d.track(s); if (!t || t.missing) continue;
    try {
      const d = await fetchSide(t);
      if (d && d.art) { rec3d.labelImgs[s] = d.art; rec3d.redraw(s); }
    } catch (e) { toast(e.message); }
  }
  // #232 the B label from inside the A file: a one-file record's B face, or a _b file without pictures of its own
  const a = rec3d.track('A'), b = rec3d.track('B'), lb = a && labelArtB.get(a.id);
  if (lb && !rec3d.disposed && (!b || !rec3d.labelImgs.B)) { rec3d.labelImgs.B = lb; rec3d.redraw('B'); }
}

// Crate screen (CLAUDE.md #61, #72, #73): header, search bar, rows, optional on-screen keyboard, footer.
const SB = { y: 74, h: 70 };   // search bar right under the header
const KB = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '#', '⌫'],
  ['SPACE', '.', 'CLEAR', 'DONE'],
];
const KBW = { '⌫': 2, SPACE: 5, CLEAR: 2, DONE: 2 };
const EMOJI = '"Segoe UI Emoji","Noto Color Emoji","Apple Color Emoji",system-ui';
function drawCrateScreen() {
  const { g, canvas: c } = crateScreen; const W = c.width, H = c.height;
  g.fillStyle = '#101316'; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle';
  if (CAMERA_ROLE) { if (!remoteCrate) crateScreen.commit(); return; }   // #218 the phone shows the Quest's lid screen (crateRemote.onScreen)
  if (!lib) { g.fillStyle = '#8d96a1'; g.font = '500 34px system-ui'; g.textAlign = 'left'; g.fillText('No library', 30, 60); crateScreen.commit(); return; }
  const pl = lib.playlists[crateState.pl];
  const list = currentList(), searching = !!search.results;
  // header
  g.fillStyle = '#1a1f25'; g.fillRect(0, 0, W, CS.head);
  g.fillStyle = '#4aa8f0'; g.font = '600 36px system-ui'; g.textAlign = 'left';
  g.fillText('◀', 20, CS.head / 2); g.textAlign = 'right'; g.fillText('▶', W - 20, CS.head / 2);
  g.fillStyle = '#e6e9ec'; g.font = '600 32px system-ui'; g.textAlign = 'center';
  const plm = plMode(), sets = plm && plUI.view === 'sets';   // #392 the PLAYLIST view (and its SETS list)
  fitText(g, searching ? `Search · ${list.length} result${list.length === 1 ? '' : 's'}` : sets ? `Saved playlists · ${plSaved.length}` : `Crate > ${pl.path}`, W / 2, CS.head / 2, W - 150);
  // search bar: field | playlist | 45s | milk | keyboard | mic | clear   (#392 PLAYLIST view: name | SAVE | SETS | CLEAR | mic | playlist)
  const by = SB.y + 8, bh = SB.h - 14;
  if (plm) {
    const TW = 128;
    search.btns = [
      { id: 'field', x: 12, y: by, w: W - 12 - 3 * (TW + 8) - 3 * 78 - 12, h: bh },
      { id: 'plsave', x: W - 3 * 78 - 3 * (TW + 8) - 4, y: by, w: TW, h: bh, label: 'SAVE' },
      { id: 'plsets', x: W - 3 * 78 - 2 * (TW + 8) - 4, y: by, w: TW, h: bh, label: sets ? 'LIST' : 'SETS' },
      { id: 'plclear', x: W - 3 * 78 - (TW + 8) - 4, y: by, w: TW, h: bh, label: performance.now() < plUI.clearArm ? 'SURE?' : 'CLEAR' },
      { id: 'plmilk', x: W - 3 * 78 - 4, y: by, w: 70, h: bh },   // #394 records jump into a new milk crate
      { id: 'mic', x: W - 2 * 78 - 4, y: by, w: 70, h: bh },
      { id: 'pl', x: W - 78 - 4, y: by, w: 70, h: bh },
    ];
    const f = search.btns[0], ed = search.target === 'plname';
    g.fillStyle = ed ? '#1d2a38' : '#171c22'; g.fillRect(f.x, f.y, f.w, f.h);
    g.strokeStyle = ed ? '#4aa8f0' : '#2c343d'; g.lineWidth = 2; g.strokeRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2);
    g.textAlign = 'left'; g.font = '600 26px system-ui'; g.fillStyle = '#8d96a1'; g.fillText('NAME', f.x + 12, f.y + bh / 2);
    g.font = '500 30px system-ui'; g.fillStyle = plNow.name ? '#ffffff' : '#6f7985';
    fitText2(g, plNow.name ? plNow.name + (ed && search.kb ? '▏' : '') : 'tap to name it', f.x + 96, f.y + bh / 2, f.w - 106);
    for (const b of search.btns.slice(1)) {
      const on = (b.id === 'mic' && document.activeElement === searchInput) || (b.id === 'plsets' && sets) || (b.id === 'plclear' && performance.now() < plUI.clearArm);
      g.fillStyle = b.id === 'plclear' && on ? '#8a2a1a' : on ? '#1f9d55' : b.id === 'plsave' ? '#1d5a33' : '#1b2128'; g.fillRect(b.x, b.y, b.w, b.h);
      g.textAlign = 'center'; g.fillStyle = '#e6e9ec';
      if (b.id === 'pl') { drawPlIcon(g, b.x + b.w / 2, b.y + bh / 2, true, plNow.items.length); continue; }
      if (b.id === 'plmilk') { drawJumpIcon(g, b.x + b.w / 2, b.y + bh / 2, !!plJump); continue; }
      if (b.id === 'mic') { g.font = `34px ${EMOJI}`; g.fillText('🎤', b.x + b.w / 2, b.y + bh / 2 + 2); continue; }
      g.font = '700 26px system-ui'; g.fillText(b.label, b.x + b.w / 2, b.y + bh / 2 + 1);
    }
  } else {
  search.btns = [
    { id: 'field', x: 12, y: by, w: W - 12 - 6 * 78 - 16, h: bh },
    { id: 'pl', x: W - 6 * 78 - 4, y: by, w: 70, h: bh },   // #392 the PLAYLIST view
    { id: 's45', x: W - 5 * 78 - 4, y: by, w: 70, h: bh },   // #255 the 45s list
    { id: 'milk', x: W - 4 * 78 - 4, y: by, w: 70, h: bh },
    { id: 'kb', x: W - 3 * 78 - 4, y: by, w: 70, h: bh },
    { id: 'mic', x: W - 2 * 78 - 4, y: by, w: 70, h: bh },
    { id: 'clear', x: W - 78 - 4, y: by, w: 70, h: bh },
  ];
  const f = search.btns[0];
  g.fillStyle = search.kb ? '#1d2a38' : '#171c22'; g.fillRect(f.x, f.y, f.w, f.h);
  g.strokeStyle = search.kb || searching ? '#4aa8f0' : '#2c343d'; g.lineWidth = 2; g.strokeRect(f.x + 1, f.y + 1, f.w - 2, f.h - 2);
  g.textAlign = 'left'; g.font = `30px ${EMOJI}`; g.fillStyle = '#8d96a1'; g.fillText('🔍', f.x + 12, f.y + bh / 2);
  const hint = performance.now() < search.hint;
  g.font = '500 30px system-ui'; g.fillStyle = search.q && !hint ? '#ffffff' : '#6f7985';
  fitText2(g, hint ? 'Pinch or pull the trigger on 🎤 for the Meta keyboard' : search.q ? search.q + (search.kb ? '▏' : '') : 'Search title, artist, genre, key, BPM', f.x + 58, f.y + bh / 2, f.w - 70);
  for (const b of search.btns.slice(1)) {
    const on = (b.id === 'kb' && search.kb) || (b.id === 'mic' && document.activeElement === searchInput);
    g.fillStyle = on ? '#1f9d55' : '#1b2128'; g.fillRect(b.x, b.y, b.w, b.h);   // #700
    g.textAlign = 'center'; g.font = `34px ${EMOJI}`; g.fillStyle = b.id === 'clear' ? (search.q ? '#e6e9ec' : '#3d454e') : '#e6e9ec';
    if (b.id === 'milk') { drawMilkIcon(g, b.x + b.w / 2, b.y + bh / 2, Object.keys(extraMilk).length + 1 < MILK_MAX); continue; }
    if (b.id === 's45') { const pl = lib && lib.playlists[crateState.pl]; draw45Icon(g, b.x + b.w / 2, b.y + bh / 2, !!(pl && pl.name === '45s' && !search.results)); continue; }
    if (b.id === 'pl') { drawPlIcon(g, b.x + b.w / 2, b.y + bh / 2, false, plNow.items.length); continue; }   // #392
    g.fillText(b.id === 'kb' ? '⌨' : b.id === 'mic' ? '🎤' : '✕', b.x + b.w / 2, b.y + bh / 2 + 2);
  }
  }
  // keyboard layout (bottom, above the footer) decides how many rows fit
  const footTop = H - CS.foot, kbH = KB.length * 68 + 8, kbY = footTop - kbH;
  const y0 = SB.y + SB.h + 4, RH = CS.rh;
  const ROWS = Math.floor(((search.kb ? kbY - 4 : footTop) - y0) / RH);
  // rows
  let start = clamp(crateState.sel - Math.min(4, ROWS >> 1), 0, Math.max(0, list.length - ROWS));
  if (sets) {   // #392 SETS: the saved playlists; tap one to load it, ✕ (twice) to delete it
    start = plUI.setsStart = clamp(plUI.setsStart, 0, Math.max(0, plSaved.length - ROWS));
    if (!plSaved.length) { g.textAlign = 'center'; g.fillStyle = '#6f7985'; g.font = '500 32px system-ui'; g.fillText('No saved playlists yet: build one, then SAVE', W / 2, y0 + RH * 1.5); }
    for (let k = 0; k < ROWS && start + k < plSaved.length; k++) {
      const st = plSaved[start + k], y = y0 + k * RH, cur = plNow.name && st.name.toLowerCase() === plNow.name.toLowerCase();
      g.fillStyle = cur ? '#1d3346' : '#151a20'; g.fillRect(6, y + 1, W - 12, RH - 2);
      g.textAlign = 'left'; g.fillStyle = '#f1b650'; g.font = '600 34px system-ui'; g.fillText('★', 22, y + RH / 2);
      g.fillStyle = '#e6e9ec'; fitText2(g, st.name, 70, y + RH / 2, W - 520);
      g.textAlign = 'right'; g.fillStyle = '#aab2bc'; g.font = '500 28px system-ui';
      g.fillText(`${st.items.length} rec · ${new Date(st.made).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, W - 150, y + RH / 2);
      const arm = plUI.delArm === st.id;
      g.fillStyle = arm ? '#c8202c' : '#2a1a1e'; g.fillRect(W - 132, y + 4, 120, RH - 8);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 26px system-ui'; g.fillText(arm ? 'DELETE?' : '✕', W - 72, y + RH / 2 + 1);
    }
  } else {
  if (!list.length) { g.textAlign = 'center'; g.fillStyle = '#6f7985'; g.font = '500 32px system-ui'; g.fillText(searching ? 'No matches' : plm ? 'Empty: tap ➕ before a record in any list' : 'Empty playlist', W / 2, y0 + RH * 1.5); }
  const inPl = plEntry() ? new Set(plEntry().records) : new Set();   // #392 ➕ / ✔ before each title
  for (let k = 0; k < ROWS && start + k < list.length; k++) {
    const idx = start + k, r = list[idx], y = y0 + k * RH;
    const sel = idx === crateState.sel;
    if (sel) { g.fillStyle = '#23527c'; g.fillRect(6, y + 1, W - 12, RH - 2); }
    else { g.fillStyle = '#1b2026'; g.fillRect(16, y + RH - 1, W - 32, 1); }
    g.textAlign = 'left'; g.fillStyle = r.missing ? '#4c535c' : sel ? '#ffffff' : '#dde1e5';
    g.font = `${sel ? 600 : 500} 34px system-ui`;
    const badge = (r.paired ? 'A|B ' : '') + ((r.sides.A && r.sides.A.split) || (r.sides.B && r.sides.B.split) ? 'S ' : '');
    if (!CAMERA_ROLE) drawPlMark(g, 40, y + RH / 2, inPl.has(r));   // #392
    g.textAlign = 'left'; g.fillStyle = r.missing ? '#4c535c' : sel ? '#ffffff' : '#dde1e5'; g.font = `${sel ? 600 : 500} 34px system-ui`;
    fitText2(g, `${r.title}${r.artist ? ' - ' + r.artist : ''}`, PLX, y + RH / 2, W - 250 - (PLX - 22));
    g.textAlign = 'right'; g.font = '600 26px system-ui'; g.fillStyle = '#f1b650'; g.fillText(badge, W - 138, y + RH / 2);
    g.fillStyle = sel ? '#ffffff' : '#aab2bc'; g.font = '600 32px system-ui';
    g.fillText(r.bpm ? r.bpm.toFixed(r.bpm % 1 ? 1 : 0) : '', W - 22, y + RH / 2);
    if (r === crateDel) {   // #226 the delete offer
      g.fillStyle = '#c8202c'; g.fillRect(W - CDEL_W - 12, y + 3, CDEL_W + 6, RH - 6);
      g.fillStyle = '#fff'; g.font = '700 30px system-ui'; g.textAlign = 'center'; g.fillText('✕ DELETE', W - 9 - CDEL_W / 2, y + RH / 2 + 1);
    }
  }
  }
  // on-screen keyboard: 10 units per row, ~3 cm keys on the LCD
  search.keys = [];
  if (search.kb) {
    g.fillStyle = '#0b0e11'; g.fillRect(0, kbY, W, kbH);
    const U = (W - 24) / 10, fl = search.flash && performance.now() - search.flash.t < 140 ? search.flash.k : null;
    KB.forEach((row, ri) => {
      const units = row.reduce((a, k) => a + (KBW[k] || 1), 0);
      let x = 12 + (10 - units) * U / 2; const y = kbY + 8 + ri * 68;
      for (const k of row) {
        const w = (KBW[k] || 1) * U;
        search.keys.push({ k, x, y, w, h: 62 });
        g.fillStyle = k === fl ? '#4aa8f0' : k === 'DONE' ? '#23527c' : '#20262d'; g.fillRect(x + 3, y, w - 6, 62);
        g.fillStyle = '#e6e9ec'; g.textAlign = 'center'; g.font = k.length > 1 ? '600 26px system-ui' : '600 32px system-ui';
        g.fillText(k === 'SPACE' ? 'space' : k === 'CLEAR' ? 'clear' : k === 'DONE' ? 'done' : k, x + w / 2, y + 32);
        x += w;
      }
    });
  }
  // footer: key | length | genre | position
  const r = list[crateState.sel];
  g.fillStyle = '#1a1f25'; g.fillRect(0, H - CS.foot, W, CS.foot);
  g.fillStyle = '#e6e9ec'; g.font = '500 30px system-ui'; g.textAlign = 'left';
  const fy = H - CS.foot / 2;
  if (r) {
    const m = Math.floor(r.duration / 60), s = Math.round(r.duration % 60);
    g.fillText(r.key || '—', 22, fy);
    g.fillText(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, 180, fy);
    fitText2(g, r.genre || '', 340, fy, 420);
  }
  g.textAlign = 'right'; g.fillStyle = '#aab2bc';
  g.fillText(`${list.length ? crateState.sel + 1 : 0} / ${list.length}`, W - 22, fy);
  // #226 messages and hints the DJ must read in the headset go in the footer
  const cm = crateMsg && performance.now() < crateMsg.until ? crateMsg : null;
  const hintDel = !cm && crateDel ? { text: 'Tap ✕ DELETE to remove this record, or anywhere else to keep it', ok: true } : null;
  if (cm || hintDel) {
    const m = cm || hintDel;
    g.fillStyle = cm ? (m.ok ? '#1d7a3a' : '#8a2a1a') : '#3a1a1e'; g.fillRect(0, H - CS.foot, W, CS.foot);
    g.fillStyle = '#fff'; g.font = '600 28px system-ui'; g.textAlign = 'center'; fitText2Center(g, m.text, W / 2, fy, W - 40);
  }
  crateScreen.commit();
  if (spect && spect.crateScreen) spect.crateScreen(crateScreen.canvas);   // #218 the phone's lid screen
  crateScreen.rows = { start, ROWS, RH, y0, kbY: search.kb ? kbY : Infinity };
}
// little green milk crate with a plus: spawns another crate (#88)
// #255 crate screen: a small 7" record with '45' on its label; lit while the 45s list is showing
function draw45Icon(g, cx, cy, on) {
  g.save();
  g.fillStyle = '#0c0d10'; g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.fill();
  g.strokeStyle = on ? '#4aa8f0' : '#5a636e'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = '#262a31'; g.lineWidth = 1; for (const r of [13, 10]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  g.fillStyle = on ? '#f1b650' : '#b8862e'; g.beginPath(); g.arc(cx, cy, 7.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#0c0d10'; g.beginPath(); g.arc(cx, cy, 3.4, 0, Math.PI * 2); g.fill();   // the big 45 hole
  g.fillStyle = on ? '#ffffff' : '#c9ced8'; g.font = '800 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('45', cx + 21, cy + 13);
  g.restore();
}
// #255 jump to the 45s list (made empty if there is none yet); pressed again it goes back to where you were
let crateBack45 = null;
function crate45s() {
  if (!lib) lib = emptyLibrary();
  if (search.results) exitSearch();
  let i = lib.playlists.findIndex(pl => pl.name === '45s');
  if (i >= 0 && crateState.pl === i) { if (crateBack45 && lib.playlists[crateBack45.pl]) { crateState.pl = crateBack45.pl; crateState.sel = crateBack45.sel; } crateBack45 = null; }
  else {
    if (i < 0) { lib.playlists.push({ name: '45s', path: '45s (7" singles on this headset)', records: [] }); i = lib.playlists.length - 1; }
    crateBack45 = { pl: crateState.pl, sel: crateState.sel }; crateState.pl = i; crateState.sel = 0;
  }
  drawCrateScreen(); layoutSleeves();
}
// ---- #392 PLAYLIST (owner): build a set on the crate lid. ➕ before a title adds the record (it turns to ✔; tap the ✔
// to take it out). The playlist button in the search row (left of 45, milk crate, keyboard, mic) opens the PLAYLIST view:
// NAME (tap the field: on-screen keys or the mic), SAVE (same name = update that set), SETS (the saved playlists: tap one
// to load it back, ✕ twice to delete), CLEAR (two taps). Saved sets are also lists in the crate's ◀ ▶ as ★ NAME, so
// they can be dug through like Rekordbox playlists. Pull, preview and STAMP (SONG… list) work from any of them.
// Kept on this device: 'vire.plNow' (the one being built) and 'vire.playlists' (saved). A record is remembered by its file
// (location / headset path / URL) plus title|artist, so a set finds its records again after a reload or a source switch.
const PLX = 74;   // titles start right of the ➕ / ✔ (tap zone x < 70)
const PL_NOW = 'vire.plNow', PL_SAVED = 'vire.playlists';
const plRead = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch { return d; } };
const plNow = plRead(PL_NOW, { items: [], name: '' });
let plSaved = plRead(PL_SAVED, []);
const plUI = { view: 'list', back: null, clearArm: 0, delArm: null, setsStart: 0 };
function plStore() { try { localStorage.setItem(PL_NOW, JSON.stringify(plNow)); localStorage.setItem(PL_SAVED, JSON.stringify(plSaved)); } catch {} }
function plItem(r) { const t = r.sides.A || r.sides.B; return { loc: (t && (t.location || t.opfs || t.url)) || r.id, ta: `${r.title}|${r.artist || ''}`.toLowerCase(), t: r.title }; }
function plMaps() {
  const byLoc = new Map(), byTa = new Map();
  if (lib) for (const r of lib.records) { const it = plItem(r); if (!byLoc.has(it.loc)) byLoc.set(it.loc, r); if (!byTa.has(it.ta)) byTa.set(it.ta, r); }
  return x => byLoc.get(x.loc) || byTa.get(x.ta) || null;
}
function plResolve(items, find = plMaps()) { const out = []; for (const x of items) { const r = find(x); if (r && !out.includes(r)) out.push(r); } return out; }
const plEntry = () => (lib && lib.playlists.find(p => p.special === 'now')) || null;
const plMode = () => !CAMERA_ROLE && !search.results && !!lib && !!lib.playlists[crateState.pl] && lib.playlists[crateState.pl].special === 'now';
// the PLAYLIST list and the saved sets go at the end of lib.playlists (rebuilt after every change; the crate keeps its place)
function plAttach() {
  if (!lib || CAMERA_ROLE) return;
  const cur = lib.playlists[crateState.pl], find = plMaps();
  lib.playlists = lib.playlists.filter(p => !p.special);
  const recs = plResolve(plNow.items, find);
  lib.playlists.push({ name: 'PLAYLIST', special: 'now', path: `PLAYLIST${plNow.name ? ' · ' + plNow.name : ''} · ${recs.length} record${recs.length === 1 ? '' : 's'}`, records: recs });
  for (const st of plSaved) lib.playlists.push({ name: '★ ' + st.name, special: 'set', setId: st.id, path: `★ ${st.name} (saved playlist)`, records: plResolve(st.items, find) });
  let i = cur ? lib.playlists.indexOf(cur) : -1;
  if (i < 0 && cur && cur.special) i = lib.playlists.findIndex(p => p.special === cur.special && p.setId === cur.setId);
  crateState.pl = i >= 0 ? i : Math.max(0, Math.min(crateState.pl, lib.playlists.length - 1));
}
function plToggle(r) {
  const e = plEntry(), find = plMaps(), sel = currentList()[crateState.sel];
  if (e && e.records.includes(r)) plNow.items = plNow.items.filter(x => find(x) !== r);
  else plNow.items.push(plItem(r));
  plStore(); plAttach();
  const L = currentList(), k = sel ? L.indexOf(sel) : -1;
  crateState.sel = clamp(k >= 0 ? k : crateState.sel, 0, Math.max(0, L.length - 1));
  drawCrateScreen(); if (plMode()) layoutSleeves();
}
function plOpen() {   // the playlist button: open the PLAYLIST view; pressed there it goes back to where you were
  if (CAMERA_ROLE) return;
  if (!lib) lib = emptyLibrary();
  if (search.results) exitSearch();
  plAttach();
  const i = lib.playlists.findIndex(p => p.special === 'now');
  if (crateState.pl === i) { if (plUI.back && lib.playlists[plUI.back.pl]) { crateState.pl = plUI.back.pl; crateState.sel = plUI.back.sel; } else { crateState.pl = 0; crateState.sel = 0; } plUI.back = null; }
  else { plUI.back = { pl: crateState.pl, sel: crateState.sel }; crateState.pl = i; crateState.sel = 0; }
  plUI.view = 'list'; plUI.delArm = null; search.kb = false; search.target = null;
  drawCrateScreen(); layoutSleeves();
}
function plRename(n) { plNow.name = [...(n || '')].slice(0, 28).join(''); plStore(); plAttach(); drawCrateScreen(); }
function plSave() {
  if (!plNow.items.length) { crateSay('The playlist is empty: tap ➕ before records first', false, 3500); return; }
  const name = (plNow.name || '').trim() || 'SET ' + new Date().toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).toUpperCase().replace(',', '');
  plNow.name = name; search.kb = false; search.target = null;
  const old = plSaved.find(st => st.name.toLowerCase() === name.toLowerCase());
  if (old) { old.items = plNow.items.slice(); old.made = Date.now(); }
  else plSaved.push({ id: 's' + Date.now().toString(36), name, made: Date.now(), items: plNow.items.slice() });
  plStore(); plAttach();
  crateSay(`${old ? 'Updated' : 'Saved'} "${name}": ${plNow.items.length} record${plNow.items.length === 1 ? '' : 's'} (SETS, or ◀ ▶ to ★ ${name})`, true, 5000);
}
function plLoadSet(st) {
  plNow.items = st.items.slice(); plNow.name = st.name; plStore(); plAttach();
  plUI.view = 'list'; plUI.delArm = null; crateState.sel = 0; layoutSleeves();
  const n = plEntry().records.length, miss = st.items.length - n;
  crateSay(`Loaded "${st.name}": ${n} record${n === 1 ? '' : 's'}${miss > 0 ? `, ${miss} not in this library` : ''}`, miss <= 0, 3500);
}
function plDeleteSet(st) { plSaved = plSaved.filter(x => x !== st); plUI.delArm = null; plStore(); plAttach(); crateSay(`Deleted the saved playlist "${st.name}" (the records stay in the crate)`, true, 3500); }
function plClear() {
  if (performance.now() > plUI.clearArm) { plUI.clearArm = performance.now() + 3000; setTimeout(drawCrateScreen, 3050); crateSay('Tap SURE? to empty the playlist (saved sets stay)', false, 3000); return; }
  plUI.clearArm = 0; plNow.items = []; plNow.name = ''; plStore(); plAttach(); crateState.sel = 0; layoutSleeves();
  crateSay('Playlist emptied', true, 2000);
}
function crateSearchRowPl(b) {   // a tap on the PLAYLIST view's search row
  if (b.id === 'field') { search.target = 'plname'; search.kb = true; drawCrateScreen(); }
  else if (b.id === 'plsave') plSave();
  else if (b.id === 'plsets') { plUI.view = plUI.view === 'sets' ? 'list' : 'sets'; plUI.delArm = null; search.kb = false; search.target = null; drawCrateScreen(); }
  else if (b.id === 'plclear') plClear();
  else if (b.id === 'plmilk') plToMilk();   // #394
  else if (b.id === 'mic') openNativeKeyboard();
  else if (b.id === 'pl') plOpen();
}
// ---- #394 (owner) PLAYLIST > the curved arrow into a milk crate: a new milk crate pops up beside the record crate with the
// playlist's name scrawled on its label, and every record in the playlist jumps out of the record crate in its sleeve, one after
// the other, flips through the air and drops into the row (#398: sleeved, see layoutMilkSleeves). Records already out (all
// 3 copies) or missing files stay behind; at most 40 per crate.
let plJump = null;
function plToMilk() {
  const e = plEntry(), all = e ? e.records : [], recs = all.filter(r => !r.missing && copiesOut(r) < COPIES);
  if (!recs.length) { crateSay(all.length ? 'Every record in this playlist is already out of the crate' : 'The playlist is empty: tap ➕ before records first', false, 3500); return; }
  if (plJump) { crateSay('Still moving the last playlist', false, 2000); return; }
  const mc = spawnMilk(true); if (!mc) { crateSay(`No room for another: ${MILK_MAX} milk crates are out (toss one away)`, false, 3500); return; }
  const name = (plNow.name || '').trim() || 'PLAYLIST';
  mc.userData.label.writeText(name);
  plJump = { recs: recs.slice(0, 40), mc, i: 0, t: -0.45 };
  crateSay(`${Math.min(40, recs.length)} record${recs.length === 1 ? '' : 's'} jumping into the "${name}" milk crate`, true, 3500);
}
function stepPlJump(dt) {
  stepMilkFlyers(dt);   // #398 sleeves in the air
  const J = plJump; if (!J) return;
  if (!J.mc.parent || flyingMilk.has(J.mc)) { plJump = null; drawCrateScreen(); return; }
  J.t += dt;
  while (J.i < J.recs.length && J.t >= J.i * 0.3) { try { if (!launchSleeveToMilk(J.recs[J.i], J.mc)) break; } catch (e) { console.warn('jump', e); } J.i++; }   // #398 in their sleeves (no flyer free: try again next frame)
  if (J.i >= J.recs.length && !msFly.some(f => f.busy && f.mc === J.mc)) { plJump = null; drawCrateScreen(); }
}
function launchToMilk(r, mc) {
  const rec = new Record3D(r); rec.group.scale.setScalar(1); scene.add(rec.group); prepareArt(rec);
  crate.updateMatrixWorld(true); mc.updateMatrixWorld(true);
  const S = crate.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.06, CRATE.H + 0.04, (Math.random() - 0.5) * 0.08));
  const T = mc.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.08, MILK.H + 0.1, (Math.random() - 0.5) * 0.12));
  rec.group.position.copy(S);
  rec.group.quaternion.copy(crate.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));   // standing in the crate, as the records do
  // ballistic with the loose-record air drag (v *= 1 - 0.5 dt): solve for the start speed that lands on T after tf
  const tf = 0.55 + Math.min(0.25, S.distanceTo(T) * 0.2), k = 0.5, f = (1 - Math.exp(-k * tf)) / k;
  const vel = new THREE.Vector3((T.x - S.x) / f, ((T.y - S.y) + GRAV * tf / k) / f - GRAV / k, (T.z - S.z) / f);
  const ax = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize();
  loose.push({ rec, vel, ang: ax.multiplyScalar(5 + Math.random() * 4), resting: false, since: performance.now() });
  rec.attach = null; rec.mesh.userData.loose = true;
  layoutSleeves();
}
// a curved arrow dropping into a little milk crate
function drawJumpIcon(g, cx, cy, busy) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = busy ? '#4aa8f0' : '#3fbf6a'; g.lineWidth = 3;
  g.strokeRect(cx - 4, cy + 2, 24, 15); for (const x of [2, 8, 14]) { g.beginPath(); g.moveTo(cx + x, cy + 2); g.lineTo(cx + x, cy + 17); g.stroke(); }
  g.strokeStyle = '#e6e9ec'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - 22, cy + 10); g.quadraticCurveTo(cx - 18, cy - 20, cx + 8, cy - 6); g.stroke();
  g.beginPath(); g.moveTo(cx + 1, cy - 12); g.lineTo(cx + 9, cy - 5); g.lineTo(cx + 1, cy + 1); g.stroke();
  g.restore();
}
// the playlist button: three lines and a note, with the count
function drawPlIcon(g, cx, cy, on, n) {
  g.save(); g.strokeStyle = on ? '#4aa8f0' : '#e6e9ec'; g.fillStyle = g.strokeStyle; g.lineWidth = 3.5; g.lineCap = 'round';
  for (const [y, w] of [[-12, 22], [-3, 22], [6, 13]]) { g.beginPath(); g.moveTo(cx - 22, cy + y); g.lineTo(cx - 22 + w, cy + y); g.stroke(); }
  g.beginPath(); g.moveTo(cx + 11, cy + 9); g.lineTo(cx + 11, cy - 14); g.lineTo(cx + 19, cy - 10); g.stroke();
  g.beginPath(); g.ellipse(cx + 7, cy + 10, 5, 4, -0.4, 0, Math.PI * 2); g.fill();
  if (n) { g.fillStyle = '#3fbf6a'; g.beginPath(); g.arc(cx + 22, cy + 14, 11, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.font = '800 14px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n > 99 ? '99' : String(n), cx + 22, cy + 15); }
  g.restore();
}
// ➕ (not in the playlist) or ✔ (in it), before each title
function drawPlMark(g, cx, cy, inPl) {
  g.save(); g.lineWidth = 3.5; g.lineCap = 'round'; g.lineJoin = 'round';
  if (inPl) { g.fillStyle = '#2f9e57'; g.beginPath(); g.arc(cx, cy, 19, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(cx - 9, cy + 1); g.lineTo(cx - 3, cy + 8); g.lineTo(cx + 10, cy - 8); g.stroke(); }
  else { g.strokeStyle = '#5d6772'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 18, 0, Math.PI * 2); g.stroke(); g.strokeStyle = '#c9d0d8'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - 9, cy); g.lineTo(cx + 9, cy); g.moveTo(cx, cy - 9); g.lineTo(cx, cy + 9); g.stroke(); }
  g.restore();
}
function drawMilkIcon(g, cx, cy, can) {
  g.save(); g.strokeStyle = can ? '#3fbf6a' : '#3d454e'; g.lineWidth = 3;
  g.strokeRect(cx - 20, cy - 10, 32, 22);
  for (const x of [-12, -4, 4]) { g.beginPath(); g.moveTo(cx + x, cy - 10); g.lineTo(cx + x, cy + 12); g.stroke(); }
  g.strokeStyle = can ? '#e6e9ec' : '#3d454e'; g.lineWidth = 3.5;
  g.beginPath(); g.moveTo(cx + 19, cy - 20); g.lineTo(cx + 19, cy - 6); g.moveTo(cx + 12, cy - 13); g.lineTo(cx + 26, cy - 13); g.stroke();
  g.restore();
}
function fitText2(g, s, x, y, w) { let t = s; while (t.length > 3 && g.measureText(t).width > w) t = t.slice(0, -2); if (t !== s) t = t.slice(0, -1) + '…'; g.fillText(t, x, y); }

// Sleeves: a window of CRATE.slots records around the selection. Index 0 is at the front (toward the DJ).
const sleeveMap = []; // slot -> record index
// The selected record rides half-way out of its sleeve so it is easy to grab (CLAUDE.md #35).
window.__vireStage = 'building crate disc';
const crateDisc = (() => {
  const grp = new THREE.Group(); grp.visible = false; crate.add(grp);
  const side = drawRecordSide({ env: null, duration: 1, cues: null, title: '', side: '', blank: false, showText: false, low: true });
  const mat = recordMaterial({ anisotropyMap: grooveAnisoMap() }); setRecordSide(mat, side, false);   // #137: ring strip, no disc texture (its label is the separate circles below)
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(REC.R, REC.R, REC.THICK, 96), mat);
  disc.rotation.x = Math.PI / 2; grp.add(disc);
  const lc = document.createElement('canvas'); lc.width = lc.height = 256;
  const ltex = new THREE.CanvasTexture(lc); ltex.colorSpace = THREE.SRGBColorSpace;
  const lmat = new THREE.MeshStandardMaterial({ map: ltex, roughness: 0.8 });
  for (const zz of [1, -1]) { const l = new THREE.Mesh(new THREE.CircleGeometry(REC.LABEL, 48), lmat); l.position.z = zz * (REC.THICK / 2 + 0.0002); if (zz < 0) l.rotation.y = Math.PI; grp.add(l); }
  grp.traverse(o => { if (o.isMesh) o.userData.crateDisc = true; });
  grp.userData = { canvas: lc, tex: ltex, target: new THREE.Vector3(), tilt: 0 };
  grp.userData.size = r => {   // #257 7" or 12": the disc shrinks, its label to the 7" label size
    // #363 the riding disc is drawn 0.6 mm thick so it stays INSIDE the 1.4 mm jacket (a real 1.9 mm disc poked through
    // both faces and its label sat in front of the cover, so the whole record showed in front of its sleeve)
    const D = dimsOf(r), k = D.R / REC.R, CT = 0.0006; disc.scale.set(k, CT / REC.THICK, k);
    grp.children.forEach(o => { if (o !== disc) { o.scale.setScalar(D.LABEL / REC.LABEL); o.position.z = Math.sign(o.position.z) * (CT / 2 + 0.0001); } });
    mat.userData.rec.uHoleN.value = D === REC7 ? D.HOLE / D.R : 0; grp.userData.hole = D === REC7 ? D.HOLE / D.LABEL : 6 / 128;
  };
  return grp;
})();
// Album jackets on the sleeves nearest the selection only (the rest are plain): ~10 small textures,
// covers read from each track's ID3 tag in the background (CLAUDE.md #41).
const COVER_N = 10;
function softenSleeveEdge(g, S) {
  const b = Math.max(2, Math.round(S * 0.004));
  g.save(); g.strokeStyle = 'rgba(18,16,14,0.42)'; g.lineWidth = b * 2; g.strokeRect(0, 0, S, S); g.restore();
}
const coverPool = Array.from({ length: COVER_N }, () => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.312, 0.312), applyGSAA(new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 })));
  m.visible = false; m.userData = { canvas: c, tex: t, rec: null, hasArt: false, crateCover: true }; crate.add(m);
  return m;
});
function drawJacket(mesh, r) {
  const u = mesh.userData, g = u.canvas.getContext('2d');
  const t = r.sides.A || r.sides.B; const art = t && artCache.get(t.id);
  u.hasArt = !!art;
  if (art) { const s = Math.max(256 / art.width, 256 / art.height); g.drawImage(art, 128 - art.width * s / 2, 128 - art.height * s / 2, art.width * s, art.height * s); }
  else if (r.size === 7) { drawPlain7(g, 256, r); }   // #262 a plain paper 45 sleeve, label showing through its hole
  else {
    let h = 0; for (const ch of r.title) h = (h * 31 + ch.charCodeAt(0)) >>> 0; h %= 360;
    const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, `hsl(${h},45%,40%)`); gr.addColorStop(1, `hsl(${(h + 40) % 360},50%,18%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(128, 150, 90, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = '700 22px system-ui'; fitText2(g, r.title, 16, 34, 224);
    g.font = '400 16px system-ui'; g.fillStyle = 'rgba(255,255,255,0.8)'; fitText2(g, r.artist || '', 16, 58, 224);
    if (r.bpm) { g.font = '700 15px system-ui'; g.textAlign = 'right'; g.fillText(`${r.bpm.toFixed(r.bpm % 1 ? 1 : 0)} BPM`, 240, 240); }
  }
  softenSleeveEdge(g, 256);
  u.tex.needsUpdate = true;
}
// #262 a plain 7" sleeve: kraft paper, the record's label seen through the 89 mm centre hole, the title on top
function drawPlain7(g, S, r, holeOnly = false) {
  const k = S / 256;
  g.fillStyle = '#c9b48f'; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(90,70,40,0.10)'; for (let i = 0; i < 40; i++) g.fillRect(0, (i * 37 % 256) * k, S, 1.5 * k);   // paper grain
  g.fillStyle = 'rgba(60,45,25,0.18)'; g.fillRect(0, 0, S, 6 * k); g.fillRect(0, S - 6 * k, S, 6 * k);   // folded edges
  if (!holeOnly) {
    const t = r.sides.A || r.sides.B, la = t && labelOf(t), cr = 62 * k;
    g.save(); g.beginPath(); g.arc(S / 2, S / 2, cr, 0, Math.PI * 2); g.clip();
    if (la) { const s = Math.max(2 * cr / la.width, 2 * cr / la.height); g.drawImage(la, S / 2 - la.width * s / 2, S / 2 - la.height * s / 2, la.width * s, la.height * s); }
    else { g.fillStyle = '#c8202c'; g.fillRect(S / 2 - cr, S / 2 - cr, 2 * cr, 2 * cr); }
    g.fillStyle = '#0b0b0c'; g.beginPath(); g.arc(S / 2, S / 2, cr * 0.43, 0, Math.PI * 2); g.fill();   // the 45's own big hole
    g.restore();
  }
  g.fillStyle = '#3a2c18'; g.textAlign = 'center'; g.font = `700 ${18 * k}px system-ui`; fitText2Center(g, r.title || '', S / 2, 34 * k, 220 * k);
  g.font = `400 ${14 * k}px system-ui`; fitText2Center(g, r.artist || '', S / 2, 54 * k, 220 * k);
}
function assignCovers(list, slots) { // slots: [{ idx, p, q }] nearest first
  const want = slots.slice(0, COVER_N);
  coverPool.forEach((m, i) => {
    const s = want[i]; if (!s) { m.visible = false; return; }
    const r = list[s.idx];
    m.position.copy(s.p).add(new THREE.Vector3(0, 0, 0.0009).applyQuaternion(s.q)); m.quaternion.copy(s.q); m.scale.set(s.sx ?? 1, s.sy ?? 1, 1); m.visible = true;   // #153: lid shut = squashed like the jacket (was poking through the floor)
    if (m.userData.rec !== r || (!m.userData.hasArt && artCache.get((r.sides.A || r.sides.B).id))) { m.userData.rec = r; drawJacket(m, r); }
    const t = r.sides.A || r.sides.B;
    if (t && !t.missing && !artCache.has(t.id)) fetchArt(t).then(a => { if (a && m.userData.rec === r) drawJacket(m, r); });
  });
}

function drawCrateDiscLabel(r) {
  const { canvas: c, tex } = crateDisc.userData; const g = c.getContext('2d');
  const t = r && (r.sides.A || r.sides.B); const art = labelOf(t);   // #231
  let h = 0; for (const ch of (r ? r.title : '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; h %= 360;
  g.save(); g.clearRect(0, 0, 256, 256); g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.clip();
  if (art) { const s = Math.max(256 / art.width, 256 / art.height); g.drawImage(art, 128 - art.width * s / 2, 128 - art.height * s / 2, art.width * s, art.height * s); }
  else {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, `hsl(${h},55%,52%)`); gr.addColorStop(1, `hsl(${(h + 30) % 360},60%,34%)`);
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '600 22px system-ui'; fitText2(g, r ? r.title : '', 128, 170, 200);
    g.font = '700 18px system-ui'; g.fillText(r && r.bpm ? `${r.bpm.toFixed(r.bpm % 1 ? 1 : 0)} BPM` : '', 128, 200);
  }
  g.fillStyle = '#000'; g.beginPath(); g.arc(128, 128, 128 * (crateDisc.userData.hole || 6 / 128), 0, Math.PI * 2); g.fill();
  g.restore(); tex.needsUpdate = true;
}
function layoutSleeves() {
  const list = currentList(); const S = crate.userData.sleeves;
  const n = Math.min(CRATE.slots, list.length);
  const start = clamp(crateState.sel - 8, 0, Math.max(0, list.length - n));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
  const front = CRATE.D / 2 - 0.03, shut = remoteCrate ? remoteCrate.shut : !crateLidOpen();   // #218 phone: the Quest's lid
  // #129: keep every jacket inside the case. Bottoms stand on the floor (the old -4 cm sank them through it);
  // the pitch shrinks so the last one clears the back wall even with its lean; with the lid shut the jackets
  // are squashed to fit under it (hidden then anyway: a 315 mm sleeve is taller than the 288 mm inside).
  const FLOOR = 0.012, SH = 0.315, backZ = -CRATE.D / 2 + 0.012 + 0.0015 + SH / 2 * Math.sin(0.08);
  const pitch = Math.min(CRATE.pitch, (front - 0.02 - backZ) / (CRATE.slots - 1));
  const hy = shut ? (CRATE.H - FLOOR - 0.006) / SH : 1;
  // #350 (owner: bigger angle between the current sleeve and the ones either side, easier to pick up). Lid open, each
  // jacket pivots on its bottom edge like a real one: the ones flipped past fan forward at 23 deg (parallel, a sleeve's
  // width apart along the floor, the front-most top just inside the front wall), a 1.2 cm gap, the current one upright,
  // a 3 cm gap, the next one leaning back 6 deg, the rest packed behind it to the back wall.
  const AP = 0.40, dzP = 0.0067, gapF = 0.012, gapB = 0.03, zWallF = CRATE.D / 2 - 0.012 - 0.003, zBack = -CRATE.D / 2 + 0.012 + 0.006;
  const kSel = crateState.sel - start, nPast = Math.max(0, Math.min(kSel, n)), nBack = Math.max(0, n - kSel - 1);
  const zSelMin = zBack + (nBack ? gapB + (nBack - 1) * 0.0026 : 0);   // room for the ones behind (2.6 mm apart at least)
  const zSel = Math.max(zSelMin, Math.min(front - 0.01, zWallF - (nPast ? gapF + (nPast - 1) * dzP + SH * Math.sin(AP) : 0)));
  const dzF = nPast > 1 ? Math.max(0.0016, Math.min(dzP, (zWallF - SH * Math.sin(AP) - gapF - zSel) / (nPast - 1))) : dzP;   // near the end of a list: the fan packs tighter
  const pB = nBack > 1 ? Math.min(CRATE.pitch, (zSel - gapB - zBack) / (nBack - 1)) : 0;
  for (let k = 0; k < CRATE.slots; k++) {
    const idx = start + k; sleeveMap[k] = idx < list.length ? idx : -1;
    if (k >= n) { m.makeScale(0, 0, 0); S.setMatrixAt(k, m); continue; }
    const rel = idx - crateState.sel;
    const r = list[idx], sh = sleeveDims(r).H, ks = sh / SH, hyr = shut ? Math.min(1, (CRATE.H - FLOOR - 0.006) / sh) : 1;   // #257 7" sleeves: smaller, standing lower
    let z = front - k * pitch, y = FLOOR + 0.001 + sh * hyr / 2, tilt = -0.08;
    const yDisc = 0.012 + sh / 2 - 0.04 * ks;              // the record riding out keeps its old height
    if (rel < 0) { tilt = 0.32; z += 0.012; }              // flipped past: lean toward the DJ
    if (rel === 0 && shut) tilt = 0.05;                   // lid shut: selection stays down in its sleeve
    else if (rel === 0) { tilt = 0.05; y += 0.012; }       // selected: sleeve nudged up, record pops out (below)
    if (rel !== 0 || shut) y = Math.max(y, FLOOR + 0.001 + sh * hyr / 2 * Math.cos(tilt) + 0.0007 * Math.abs(Math.sin(tilt)));
    if (rel > 0) z -= 0.02;                                 // gap behind the selection
    if (!shut) {   // #350 bottom-pivot fan (see above)
      const zb = rel < 0 ? zSel + gapF + (-rel - 1) * dzF : rel === 0 ? zSel : zSel - gapB - (rel - 1) * pB;
      tilt = rel < 0 ? AP : rel === 0 ? 0.0 : rel === 1 ? -0.10 : -0.03;
      const hh = sh * hyr / 2; z = zb + hh * Math.sin(tilt); y = FLOOR + 0.001 + hh * Math.cos(tilt) + (rel === 0 && !crateState.walking ? 0.012 : 0);
    }
    e.set(tilt, 0, 0); q.setFromEuler(e); p.set(0, y, z);
    s.set(ks, hyr * ks, r && r.missing ? 0.001 : 1);
    { const so = r && sleeveOf(r); if (so) { so.slotM = new THREE.Matrix4().compose(p, q, s); if (!so.back || so.back.t < 1) s.set(0, 0, 0); } }   // #229 / #242 that sleeve is out of the crate
    m.compose(p, q, s); S.setMatrixAt(k, m);
    if (rel === 0 && crateState.walking) crateDisc.visible = false;   // #350 finger-walking: no record riding out until the hand pauses
    else if (rel === 0 && r && !r.missing && !shut) {
      // #363 owner: pops out 15 % less, then a further 15 % (0.85 x 0.85 = 72 %: ~7.5 cm above a 12" jacket's top, was ~10.4)
      let yT = yDisc + 0.012 + sh / 2 - 0.005; const pop = yT + dimsOf(r).R - (y + sh * hyr / 2); if (pop > 0) yT -= (1 - 0.85 * 0.85) * pop;
      crateDisc.userData.target.set(0, yT, z); crateDisc.userData.tilt = tilt;
      if (!crateDisc.visible) { crateDisc.position.set(0, yDisc + 0.012, z); crateDisc.visible = true; }
      if (crateDisc.userData.rec !== r) {
        crateDisc.userData.rec = r; crateDisc.position.set(0, yDisc + 0.012, z); crateDisc.userData.size(r); drawCrateDiscLabel(r);   // #365 starts inside the new sleeve (z too: it used to glide across from the old one)
        const t = r.sides.A || r.sides.B; // fetch cover art in the background for the label
        if (t && !t.missing && !artCache.has(t.id)) fetchArt(t).then(() => { if (crateDisc.userData.rec === r) drawCrateDiscLabel(r); });
      }
    }
  }
  // covers: selection first, then the sleeves leaning toward you, then just behind
  const near = [];
  for (let k = 0; k < n; k++) {
    const idx = start + k, rel = idx - crateState.sel, r = list[idx];
    if (!r || r.missing || rel < -4 || rel > 5 || sleeveOf(r)) continue;
    S.getMatrixAt(k, m); m.decompose(p, q, s);
    near.push({ idx, rel, p: p.clone(), q: q.clone(), sx: s.x, sy: s.y });   // #153: covers squash with their jackets
  }
  near.sort((a, b) => (Math.abs(a.rel) + (a.rel > 0 ? 0.5 : 0)) - (Math.abs(b.rel) + (b.rel > 0 ? 0.5 : 0)));
  assignCovers(list, near);
  const selRec = list[crateState.sel];
  if (shut || !selRec || selRec.missing || (held && held.rec === selRec) || copiesOut(selRec) >= COPIES || sleeveOf(selRec)) crateDisc.visible = false;
  S.instanceMatrix.needsUpdate = true;
  if (!CAMERA_ROLE && spect && spect.crate) spect.crate(crateView(list, start, n, shut));   // #218 the phone mirrors this view
}
// #229 sleeve dig (owner), #242 several sleeves in the open. Reach down into the selected sleeve (anywhere on it,
// edges and lower corners too, from 7 cm under the crate's top edge down to its floor) and grab (pinch / grip /
// trigger): the jacket comes up in your hand, keeping the grab pose (a lower corner makes it easy to turn round and
// read the back). The record peeks out of the opening; another hand on it slides it out along the sleeve, and once
// clear it is in that hand. Let go of a sleeve and it stays exactly where it is (no physics: on a case, in a milk
// crate, on a real table in passthrough); let go over the record crate and it goes back in. Up to 3 can lie about:
// a 4th sends the oldest back into the crate. Grab a lying sleeve anywhere on it to pick it up again, or slide its
// record out. Each sleeve: a card box, a 1024 px front and back, a disc with the record's own label.
const SLEEVE = { H: 0.315, PEEK: 0.05, OUT: 0.31, MAX_OUT: 3, HOME_NEAR: 0.10, ARM_CLEAR: 0.25, ARM_MS: 5000 };   // #247 auto-return: 10 cm, armed 25 cm clear or after 5 s
// #257 7" single sleeves: 184 mm (7.25") square
const SLEEVE7 = { ...SLEEVE, H: 0.184, PEEK: 0.03, OUT: 0.18 };
const sleeveDims = r => (r && r.size === 7 ? SLEEVE7 : SLEEVE);
const sleeves = [];   // { rec, g, mesh, disc, tex: [front, back], anchor, off, s, hasRec, slotM, back, placedT }
let sleeveOut = null;   // kept for older checks: the most recent sleeve (or null)
const sleeveCard = applyGSAA(new THREE.MeshStandardMaterial({ color: 0x6e6a63, roughness: 0.96, envMapIntensity: 0.35 }));
const sleeveVinyl = applyGSAA(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.35, metalness: 0.1 }));
const sleeveDiscGeo = new THREE.CylinderGeometry(REC.R, REC.R, REC.THICK, 64), sleeveLabelGeo = new THREE.CircleGeometry(REC.LABEL, 40);
const sleeveDiscGeo7 = new THREE.CylinderGeometry(REC7.R, REC7.R, REC7.THICK, 48), sleeveLabelGeo7 = new THREE.RingGeometry(REC7.HOLE, REC7.LABEL, 40);   // #257
function sleeveOf(r) { return sleeves.find(x => x.rec === r && !x.gone) || null; }
function canvasTex(size) { const c = document.createElement('canvas'); c.width = c.height = size; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
function makeSleeve(r) {
  const fT = canvasTex(1024), bT = canvasTex(1024), lT = canvasTex(256);
  const front = applyGSAA(new THREE.MeshStandardMaterial({ map: fT, roughness: 0.74 })), back = applyGSAA(new THREE.MeshStandardMaterial({ map: bT, roughness: 0.84 }));
  // box faces: +x, -x, +y (the opening edge), -y, +z (front cover, toward you in the crate), -z (back)
  const sz = sleeveDims(r), D = dimsOf(r), s7 = D === REC7;   // #257
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sz.H, sz.H, 0.003), [sleeveCard, sleeveCard, sleeveCard, sleeveCard, front, back]);
  mesh.castShadow = true; mesh.userData.sleeveBody = true;
  const disc = new THREE.Group(), dm = new THREE.Mesh(s7 ? sleeveDiscGeo7 : sleeveDiscGeo, sleeveVinyl); dm.rotation.x = Math.PI / 2; disc.add(dm);
  const lm = new THREE.MeshStandardMaterial({ map: lT, roughness: 0.8 });
  for (const zz of [1, -1]) { const l = new THREE.Mesh(s7 ? sleeveLabelGeo7 : sleeveLabelGeo, lm); l.position.z = zz * (D.THICK / 2 + 0.0002); if (zz < 0) l.rotation.y = Math.PI; disc.add(l); }
  const g = new THREE.Group(); g.add(mesh, disc); scene.add(g);
  const sl = { rec: r, sz, D, g, mesh, disc, tex: [fT, bT, lT], mats: [front, back, lm], anchor: null, off: null, s: sz.PEEK, hasRec: true, slotM: null, back: null, placedT: 0 };
  disc.position.set(0, sz.PEEK, 0);
  drawSleeveArt(sl); return sl;
}
function drawSleeveArt(sl) {
  const r = sl.rec, t = r.sides.A || r.sides.B, art = t && artCache.get(t.id);
  const g = sl.tex[0].image.getContext('2d');
  if (art) { const k = Math.max(1024 / art.width, 1024 / art.height); g.drawImage(art, 512 - art.width * k / 2, 512 - art.height * k / 2, art.width * k, art.height * k); }
  else if (r.size === 7) {   // #262 plain paper 45 sleeve with a real centre hole (the record inside shows through)
    drawPlain7(g, 1024, r, true);
    if (!sl.holeMap) {
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#000'; x.beginPath(); x.arc(128, 128, 62, 0, Math.PI * 2); x.fill();
      sl.holeMap = new THREE.CanvasTexture(c); sl.tex.push(sl.holeMap);
      for (const m of [sl.mats[0], sl.mats[1]]) { m.alphaMap = sl.holeMap; m.alphaTest = 0.5; m.alphaToCoverage = true; m.needsUpdate = true; }
      sl.mesh.material = [sleeveCard, sleeveCard, sleeveCard, sleeveCard, sl.mats[0], sl.mats[1]];
    }
  }
  else { const pm = coverPool.find(m => m.userData.rec === r); if (pm) g.drawImage(pm.userData.canvas, 0, 0, 1024, 1024); else { g.fillStyle = '#333'; g.fillRect(0, 0, 1024, 1024); } }
  softenSleeveEdge(g, 1024);
  sl.tex[0].needsUpdate = true;
  const b = sl.tex[1].image.getContext('2d');   // back: plain card with title and artist, unless the file has a Back cover (#231)
  b.fillStyle = '#d9d2c3'; b.fillRect(0, 0, 1024, 1024); b.fillStyle = '#2b2b2b'; b.textAlign = 'center';
  b.font = '700 60px system-ui'; fitText2Center(b, r.title || '', 512, 480, 880); b.font = '400 52px system-ui'; fitText2Center(b, r.artist || '', 512, 568, 880);
  if (r.size === 7 && !art) drawPlain7(b, 1024, r, true);   // #262 both sides of a paper sleeve
  softenSleeveEdge(b, 1024);
  sl.tex[1].needsUpdate = true;
  const bb = t && backBlobs.get(t.id);
  if (bb) createImageBitmap(bb).then(im => { if (sl.gone) return; const k = Math.max(1024 / im.width, 1024 / im.height); b.drawImage(im, 512 - im.width * k / 2, 512 - im.height * k / 2, im.width * k, im.height * k); im.close && im.close(); softenSleeveEdge(b, 1024); sl.tex[1].needsUpdate = true; }).catch(() => {});
  const lg = sl.tex[2].image.getContext('2d'), la = labelOf(t);   // the record's own label (#231)
  lg.fillStyle = '#c8202c'; lg.fillRect(0, 0, 256, 256);
  if (la) { const k = Math.max(256 / la.width, 256 / la.height); lg.drawImage(la, 128 - la.width * k / 2, 128 - la.height * k / 2, la.width * k, la.height * k); }
  lg.fillStyle = '#000'; lg.beginPath(); lg.arc(128, 128, 6, 0, Math.PI * 2); lg.fill(); sl.tex[2].needsUpdate = true;
}
function disposeSleeve(sl) {
  sl.gone = true; scene.remove(sl.g); sl.mesh.geometry.dispose();
  for (const t of sl.tex) t.dispose(); for (const m of sl.mats) m.dispose();
  const i = sleeves.indexOf(sl); if (i >= 0) sleeves.splice(i, 1);
  sleeveOut = sleeves[sleeves.length - 1] || null;
}
function selectedSlotPose() {   // the selected sleeve's pose, crate-local
  const S = crate.userData.sleeves, m = new THREE.Matrix4();
  const k = sleeveMap.indexOf(crateState.sel); if (k < 0) return null;
  S.getMatrixAt(k, m); const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3(); m.decompose(p, q, sc);
  return { k, p, q, m };
}
// what a grab at P takes: a lying sleeve (anywhere on it) or the selected sleeve in the crate; null = neither
function sleeveGrabTest(P) {
  for (const sl of sleeves) {
    if (sl.anchor || sl.back) continue;
    sl.g.updateMatrixWorld(); const l = sl.g.worldToLocal(P.clone());
    if (Math.abs(l.x) < sl.sz.H / 2 + 0.02 && Math.abs(l.y) < sl.sz.H / 2 + 0.02 && Math.abs(l.z) < 0.04) return { sl };
  }
  { const mh = milkSleeveHit(P); if (mh) return mh; }   // #398 a sleeve standing in a milk crate (its top edge)
  if (!crateLidOpen() || !crateDisc.visible) return null;
  const r = currentList()[crateState.sel]; if (!r || r.missing || sleeveOf(r)) return null;
  const pose = selectedSlotPose(); if (!pose) return null;
  const cl = crate.worldToLocal(P.clone());
  // #274 (owner): grab the selected sleeve anywhere up to 1.5 cm above its top edge and the sleeve comes out with the
  // record inside; only the part of the record riding out above that is the record on its own (step 4 in xr.js)
  const top = pose.p.y + sleeveDims(r).H / 2;
  return Math.abs(cl.x) < sleeveDims(r).H / 2 + 0.02 && Math.abs(cl.z - pose.p.z) < 0.035 && cl.y > -0.01 && cl.y < top + 0.015 ? { crate: true } : null;   // #242 edges and lower corners too
}
function sleeveGrab(anchor, P) {
  const hit = P ? sleeveGrabTest(P) : { crate: true }; if (!hit) return false;
  let sl = hit.sl;
  if (!sl && hit.milk) {   // #398 out of a milk crate: that sleeve comes up in the hand from its slot
    const mc = hit.milk, r = mc.userData.sleeved[hit.k]; if (!r) return false;
    const P0 = milkSlotPose(mc, hit.k, r); mc.userData.sleeved.splice(hit.k, 1);
    sl = makeSleeve(r); sleeves.push(sl); sl.g.position.copy(P0.p); sl.g.quaternion.copy(P0.q);
    mc.updateMatrixWorld(); sl.g.applyMatrix4(mc.matrixWorld);
    layoutMilkSleeves(mc); saveMilkSleeves(mc);
  }
  if (!sl) {
    const r = currentList()[crateState.sel], pose = selectedSlotPose(); if (!r || !pose) return false;
    sl = makeSleeve(r); sleeves.push(sl);
    sl.g.position.copy(pose.p); sl.g.quaternion.copy(pose.q);
    crate.updateMatrixWorld(); sl.g.applyMatrix4(crate.matrixWorld);   // crate-local -> world
  }
  sl.g.updateMatrixWorld(); anchor.updateMatrixWorld();
  sl.anchor = anchor; sl.off = new THREE.Matrix4().copy(anchor.matrixWorld).invert().multiply(sl.g.matrixWorld);
  sl.grabT = performance.now(); sl.armed = false;   // #247 auto-return near the crate arms once it has clearly left
  refreshSleeveColliders();   // #243 the gear as it stands now
  sleeveOut = sl; layoutSleeves(); return true;
}
function sleeveHeldBy() { const sl = sleeves.find(x => x.anchor); return sl ? sl.anchor : null; }
// a hand on the record peeking out of any sleeve (held by another hand or lying): returns its start, or null
function sleeveSlideTest(P, anchor = null) {
  for (const sl of sleeves) {
    if (sl.back || !sl.hasRec || (anchor && sl.anchor === anchor)) continue;
    sl.g.updateMatrixWorld(); const l = sl.g.worldToLocal(P.clone());
    const top = sl.sz.H / 2, discTop = sl.s + sl.D.R;
    if (Math.abs(l.x) < sl.D.R && Math.abs(l.z) < 0.05 && l.y > top - 0.03 && l.y < discTop + 0.04) return { sl, y0: l.y, s0: sl.s };
  }
  return null;
}
// slide the record along its sleeve; 'out' when it is clear (the caller then takes it into that hand)
function sleeveSlideTo(P, g) {
  const sl = g.sl; if (!sl || sl.gone || sl.back || !sl.hasRec) return null;
  const l = sl.g.worldToLocal(P.clone());
  sl.s = Math.max(0, Math.min(sl.sz.OUT + 0.02, g.s0 + (l.y - g.y0)));
  sl.disc.position.y = sl.s;
  return sl.s >= sl.sz.OUT ? 'out' : 'in';
}
// the record left its sleeve into a hand (not through the crate's selection: the sleeve may come from any list)
function sleevePulled(g, attach) {
  const sl = g && g.sl; if (!sl) return null;
  sl.hasRec = false; sl.disc.visible = false;
  return pullRecord(sl.rec, attach);
}
function sleeveRelease(anchor) {   // let go: stays where it is; over the record crate it goes back in; max 3 lying about
  const sl = sleeves.find(x => x.anchor === anchor); if (!sl) return;
  sl.anchor = null; sl.placedT = performance.now();
  const c = crate.worldToLocal(sl.g.getWorldPosition(new THREE.Vector3()));
  if (crateLidOpen() && Math.abs(c.x) < CRATE.W / 2 && Math.abs(c.z) < CRATE.D / 2 && c.y > 0 && c.y < CRATE.H + 0.12) { sleeveReturn(sl); return; }
  if (sl.hasRec) for (const mc of milks()) {   // #398 let go over a milk crate: it stands in at the front of its row
    const l = mc.worldToLocal(sl.g.getWorldPosition(new THREE.Vector3())), L = mc.userData.sleeved || (mc.userData.sleeved = []);
    if (Math.abs(l.x) < MILK.W / 2 && Math.abs(l.z) < MILK.D / 2 && l.y > 0 && l.y < MILK.H + 0.2 && L.length < MS.MAX) {
      L.push(sl.rec); disposeSleeve(sl); layoutMilkSleeves(mc); saveMilkSleeves(mc); layoutSleeves(); return;
    }
  }
  const lying = sleeves.filter(x => !x.anchor && !x.back).sort((a, b) => a.placedT - b.placedT);
  while (lying.length > SLEEVE.MAX_OUT) sleeveReturn(lying.shift());
}
// ---- #398 (owner) records in their sleeves in the milk crates, standing in a row like the record crate (no bare discs):
// one instanced mesh of plain card jackets per crate (one draw call, up to 40), and album covers only on the 10 front-most
// (10 small 256 px textures per crate, like the record crate's COVER_N), so a full crate costs about what the record crate
// does. The row leans back against the far wall (6 mm pitch), tops 1.7 cm over the rim. Grip (hands: pinch) a sleeve by
// its top edge to take it out (it becomes an ordinary lying sleeve: slide the record out, put it back...); let a sleeve go
// over a milk crate and it stands in at the front of the row. The row is kept per crate ('vire.milkSleeves.<key>', by file
// + title|artist like the playlists) and comes back after a reload.
const MS = { MAX: 40, PITCH: 0.0062, TILT: -0.10, FLOOR: 0.008 };
const msGeo = new THREE.BoxGeometry(SLEEVE.H, SLEEVE.H, 0.003), msCoverGeo = new THREE.PlaneGeometry(0.312, 0.312), _msX = new THREE.Vector3(1, 0, 0);
function milkSleeveMesh(mc) {
  if (mc.userData.sleeveIM) return mc.userData.sleeveIM;
  const im = new THREE.InstancedMesh(msGeo, sleeveCard, MS.MAX); im.count = 0; im.frustumCulled = false; im.castShadow = true;
  im.userData.move = mc.userData.key; im.userData.milkSleeves = true; mc.add(im); mc.userData.sleeveIM = im; return im;
}
function milkSlotPose(mc, k, r) {   // crate-local pose of slot k (back wall first)
  const sh = sleeveDims(r).H, ks = sh / SLEEVE.H, I = mc.userData.inner, t = MS.TILT;
  const z0 = -I.z + 0.0035 + sh / 2 * Math.sin(-t);
  return { p: new THREE.Vector3(0, MS.FLOOR + sh / 2 * Math.cos(t), z0 + k * MS.PITCH), q: new THREE.Quaternion().setFromAxisAngle(_msX, t), ks };
}
function layoutMilkSleeves(mc) {
  const list = mc.userData.sleeved || [], pend = mc.userData.landing;
  const im = list.length ? milkSleeveMesh(mc) : mc.userData.sleeveIM; if (!im) return;
  const m = new THREE.Matrix4(), sc = new THREE.Vector3();
  im.count = list.length;
  list.forEach((r, k) => { const P = milkSlotPose(mc, k, r); if (pend && pend.has(r)) sc.set(0, 0, 0); else sc.set(P.ks, P.ks, 1); m.compose(P.p, P.q, sc); im.setMatrixAt(k, m); });
  im.instanceMatrix.needsUpdate = true;
  let pool = mc.userData.coverPool;
  if (!pool && list.length) pool = mc.userData.coverPool = Array.from({ length: COVER_N }, () => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    const cm = new THREE.Mesh(msCoverGeo, applyGSAA(new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 })));
    cm.visible = false; cm.userData = { canvas: c, tex: t, rec: null, hasArt: false, move: mc.userData.key }; mc.add(cm); return cm;
  });
  if (!pool) return;
  const shown = []; for (let k = list.length - 1; k >= 0 && shown.length < COVER_N; k--) if (!(pend && pend.has(list[k]))) shown.push(k);
  pool.forEach((cm, i) => {
    const k = shown[i]; if (k === undefined) { cm.visible = false; return; }
    const r = list[k], P = milkSlotPose(mc, k, r), t = r.sides.A || r.sides.B;
    cm.position.copy(P.p).add(new THREE.Vector3(0, 0, 0.0021).applyQuaternion(P.q)); cm.quaternion.copy(P.q); cm.scale.set(P.ks, P.ks, 1); cm.visible = true;   // just in front of the 3 mm jacket
    if (cm.userData.rec !== r || (!cm.userData.hasArt && t && artCache.get(t.id))) { cm.userData.rec = r; drawJacket(cm, r); }
    if (t && !t.missing && !artCache.has(t.id)) fetchArt(t).then(a => { if (a && cm.userData.rec === r) drawJacket(cm, r); });
  });
}
function milkSleeveHit(P) {   // a grab at the top edge of a sleeve standing in a milk crate -> { milk, k }
  for (const mc of milks()) {
    const L = mc.userData.sleeved; if (!L || !L.length || flyingMilk.has(mc)) continue;
    const l = mc.worldToLocal(P.clone());
    if (Math.abs(l.x) > MILK.W / 2 + 0.02 || Math.abs(l.z) > MILK.D / 2 + 0.02 || l.y < MILK.H - 0.10 || l.y > MILK.H + 0.06) continue;
    let best = -1, bd = 0.03;
    L.forEach((r, k) => {
      if (mc.userData.landing && mc.userData.landing.has(r)) return;
      const Ps = milkSlotPose(mc, k, r), zAt = Ps.p.z + (l.y - Ps.p.y) * Math.tan(MS.TILT), d = Math.abs(l.z - zAt);
      if (d <= bd) { bd = d; best = k; }   // ties: the front-most
    });
    if (best >= 0) return { milk: mc, k: best };
  }
  return null;
}
function saveMilkSleeves(mc) { if (CAMERA_ROLE) return; try { localStorage.setItem('vire.milkSleeves.' + mc.userData.key, JSON.stringify((mc.userData.sleeved || []).map(plItem))); } catch {} }
function forgetMilkSleeves(key) { try { localStorage.removeItem('vire.milkSleeves.' + key); } catch {} }
function restoreMilkSleeves() {
  if (CAMERA_ROLE || !lib) return; const find = plMaps();
  for (const mc of [milk, ...Object.values(extraMilk)]) {
    let items = []; try { items = JSON.parse(localStorage.getItem('vire.milkSleeves.' + mc.userData.key) || '[]'); } catch {}
    mc.userData.sleeved = plResolve(items, find).slice(0, MS.MAX); mc.userData.landing = null; layoutMilkSleeves(mc);
  }
}
// the jump: a sleeved record (one box, its cover on a 256 px canvas) rises out of the record crate, arcs over with one
// flip, and drops into its slot from 14 cm above. Up to 6 in the air, reused.
const msFly = [];
function msFlyer() {
  let f = msFly.find(x => !x.busy); if (f) return f; if (msFly.length >= 6) return null;
  const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(msGeo, [sleeveCard, sleeveCard, sleeveCard, sleeveCard, new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }), sleeveCard]);
  mesh.visible = false; mesh.castShadow = true; scene.add(mesh);
  f = { mesh, jk: { userData: { canvas: c, tex: t, hasArt: false } }, busy: false }; msFly.push(f); return f;
}
function launchSleeveToMilk(r, mc) {
  const L = mc.userData.sleeved || (mc.userData.sleeved = []); if (L.length >= MS.MAX) return false;
  const f = msFlyer(); if (!f) return false;
  L.push(r); (mc.userData.landing || (mc.userData.landing = new Set())).add(r); layoutMilkSleeves(mc);
  f.r = r; drawJacket(f.jk, r);
  const t = r.sides.A || r.sides.B; if (t && !t.missing && !artCache.has(t.id)) fetchArt(t).then(a => { if (a && f.r === r) drawJacket(f.jk, r); });
  crate.updateMatrixWorld(true);
  f.ps = crate.localToWorld(new THREE.Vector3(0, CRATE.H * 0.55, 0.02)); f.qs = crate.getWorldQuaternion(new THREE.Quaternion());
  f.mc = mc; f.t = 0; f.busy = true; f.spin = Math.random() < 0.5 ? 1 : -1;
  const P = milkSlotPose(mc, L.length - 1, r); mc.updateMatrixWorld(true);
  const d = f.ps.distanceTo(mc.localToWorld(P.p.clone())); f.tf = 0.55 + Math.min(0.3, d * 0.22); f.arc = 0.28 + d * 0.18;
  f.mesh.scale.setScalar(P.ks); f.mesh.position.copy(f.ps); f.mesh.quaternion.copy(f.qs); f.mesh.visible = true;
  layoutSleeves(); return true;
}
const _msA = new THREE.Vector3(), _msQ = new THREE.Quaternion(), _msQ2 = new THREE.Quaternion();
function stepMilkFlyers(dt) {
  for (const f of msFly) {
    if (!f.busy) continue;
    const mc = f.mc, L = mc.userData.sleeved || [], k = L.indexOf(f.r);
    if (!mc.parent || k < 0) { f.busy = false; f.mesh.visible = false; continue; }
    f.t += dt;
    const P = milkSlotPose(mc, k, f.r); mc.updateMatrixWorld();
    const pe = mc.localToWorld(P.p.clone()), qe = mc.getWorldQuaternion(_msQ).multiply(P.q), above = _msA.copy(pe); above.y += 0.14;
    const u = Math.min(1, f.t / f.tf);
    if (u < 1) {
      f.mesh.position.lerpVectors(f.ps, above, u); f.mesh.position.y += f.arc * 4 * u * (1 - u);
      const sp = u * u * (3 - 2 * u);
      f.mesh.quaternion.slerpQuaternions(f.qs, qe, sp).multiply(_msQ2.setFromAxisAngle(_msX, f.spin * Math.PI * 2 * sp));
    } else {
      const dd = Math.min(1, (f.t - f.tf) / 0.12);
      f.mesh.position.lerpVectors(above, pe, dd * dd); f.mesh.quaternion.copy(qe);
      if (dd >= 1) { f.busy = false; f.mesh.visible = false; if (mc.userData.landing) mc.userData.landing.delete(f.r); layoutMilkSleeves(mc); saveMilkSleeves(mc); }
    }
  }
}
function sleeveReturn(sl) {   // fly back into its slot (shrinks away if its record isn't in the crate's list now)
  if (!sl || sl.back) return;
  sl.anchor = null; layoutSleeves();
  const m = sl.slotM ? new THREE.Matrix4().multiplyMatrices(crate.matrixWorld, sl.slotM) : null;
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  if (m) m.decompose(p, q, sc); else { p.copy(sl.g.position); q.copy(sl.g.quaternion); }
  sl.back = { t: 0, p0: sl.g.position.clone(), q0: sl.g.quaternion.clone(), p, q, shrink: !m };
}
function stepSleeves(dt) {
  for (const sl of [...sleeves]) {
    if (sl.back) {
      const b = sl.back; b.t = Math.min(1, b.t + dt / 0.35); const e = b.t * b.t * (3 - 2 * b.t);
      sl.g.position.lerpVectors(b.p0, b.p, e); sl.g.quaternion.slerpQuaternions(b.q0, b.q, e);
      if (b.shrink) sl.g.scale.setScalar(Math.max(0.01, 1 - e));
      if (sl.hasRec && sl.s > 0.001) { sl.s = Math.max(0, sl.s - dt * 0.6); sl.disc.position.y = sl.s; }
      if (b.t >= 1) { disposeSleeve(sl); layoutSleeves(); }
      continue;
    }
    if (sl.anchor) {
      sl.anchor.updateMatrixWorld(); sleeveFollow(sl);   // #243 kinematic: stopped by the gear
      // #247 (owner): a held sleeve brought within 10 cm (4 in) of the record crate goes back in by itself. Armed only
      // once it has clearly left: 25 cm clear of the crate, or 5 s after the grab, so pulling one out never sends it
      // straight back.
      const d = sleeveCrateDist(sl);
      if (!sl.armed && (d > SLEEVE.ARM_CLEAR || performance.now() - (sl.grabT || 0) > SLEEVE.ARM_MS)) sl.armed = true;
      if (sl.armed && d < SLEEVE.HOME_NEAR && crateLidOpen()) { const a = sl.anchor; sleeveReturn(sl); if (xr && xr.buzzAnchor) xr.buzzAnchor(a, 0.4, 30); }
    }
  }
}
// #247 nearest gap between the sleeve (its 4 corners and centre) and the record crate's box (crate space)
function sleeveCrateDist(sl) {
  sl.g.updateMatrixWorld(); let best = Infinity; const h = sl.sz.H / 2, v = _sc.v2 || (_sc.v2 = new THREE.Vector3());
  for (const [x, y] of [[0, 0], [-h, -h], [h, -h], [-h, h], [h, h]]) {
    crate.worldToLocal(sl.g.localToWorld(v.set(x, y, 0)));
    const dx = Math.max(0, Math.abs(v.x) - CRATE.W / 2), dz = Math.max(0, Math.abs(v.z) - CRATE.D / 2), dy = Math.max(0, -v.y, v.y - CRATE.H);
    best = Math.min(best, Math.hypot(dx, dy, dz));
  }
  return best;
}
// #242 tidy-up (each VR / passthrough start, as the Quest may keep the page alive between sessions): sleeves, records
// in hands, on the floor, on cases, spinning on a finger and in the milk crates go back into the crate; a record stays
// on a deck only while that deck's motor runs (a playing set is never interrupted).
function tidyRecords() {
  sleevesHome(); spidersHome();   // #256
  if (held) returnHeld();
  for (const L of [...loose]) { const g = L.rec.group; if (g.parent) g.parent.remove(g); L.rec.dispose(); }
  loose.length = 0;
  for (const mc of milks()) if (mc.userData.records) mc.userData.records.length = 0;
  for (const d of decks) if (d.record && !d.motorOn) { pickUpFromDeck(d, null); returnHeld(); }
  layoutSleeves(); drawCrateScreen();
  refreshSleeveColliders();   // #250 works out the gear's pieces now (once), not on the first sleeve grab
}
// #243 sleeves are kinematic (owner): no gravity, the hand moves them, but they can't go into the gear. The decks, the
// mixer and the flight case are oriented boxes measured from their own meshes when a sleeve is grabbed (records on
// them, the tablet and invisible parts left out); the record crate and milk crates are not colliders (sleeves go in
// there). Each frame a held sleeve moves toward the hand's pose in steps of at most 2 cm and is pushed out of any box
// along the shortest way (separating-axis test), so it stops at a surface and slides along it while the hand goes on
// through; it catches up when the hand comes back. A controller buzzes on first contact.
let sleeveColliders = [];
const _sc = { m: new THREE.Matrix4(), inv: new THREE.Matrix4(), b: new THREE.Box3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
function localBox(obj) {   // obj-space box of its visible meshes, skipping records and the tablet
  obj.updateMatrixWorld(true); _sc.inv.copy(obj.matrixWorld).invert();
  const box = new THREE.Box3(), skip = new Set([mixer.userData.tablet].filter(Boolean));
  const walk = o => {
    if (!o.visible || skip.has(o) || o.userData.record || o.userData.loose) return;
    if (o.isMesh && o.geometry && !o.isInstancedMesh) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _sc.b.copy(o.geometry.boundingBox).applyMatrix4(_sc.m.multiplyMatrices(_sc.inv, o.matrixWorld)); box.union(_sc.b);
    }
    for (const c of o.children) walk(c);
  };
  walk(obj); return box.isEmpty() ? null : box;
}
// #247 (owner: hug the gear tighter): one box per visible part instead of one around everything. Parts under 5 cm
// (knobs, buttons, screws) are left out; a box that wraps another one holding 80 %+ of its volume (the flight case's
// alu edge trim around the panels) gives way to the inner one; boxes inside another are dropped. So a sleeve can
// lie on the plinth next to the tonearm and go right up to the case's panels.
// #250 the connected pieces of a geometry (vertices welded at 0.1 mm), as boxes in the geometry's own space,
// worked out once per geometry. A piece is 'round' when its outline in plan is about as far from its centre at
// 45 deg as along the axes (a disc / cylinder, not a square block).
function partBoxes(geo) {
  if (geo.userData.__parts) return geo.userData.__parts;
  const pos = geo.attributes.position, n = pos.count, idx = geo.index, par = new Int32Array(n);
  for (let i = 0; i < n; i++) par[i] = i;
  const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const join = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  const seen = new Map();
  for (let i = 0; i < n; i++) { const k = Math.round(pos.getX(i) * 1e4) + ',' + Math.round(pos.getY(i) * 1e4) + ',' + Math.round(pos.getZ(i) * 1e4); const j = seen.get(k); if (j !== undefined) join(i, j); else seen.set(k, i); }
  if (idx) for (let t = 0; t < idx.count; t += 3) { join(idx.getX(t), idx.getX(t + 1)); join(idx.getX(t), idx.getX(t + 2)); }
  else for (let t = 0; t + 2 < n; t += 3) { join(t, t + 1); join(t, t + 2); }
  const boxes = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { const c = find(i); let b = boxes.get(c); if (!b) boxes.set(c, b = new THREE.Box3()); b.expandByPoint(v.fromBufferAttribute(pos, i)); }
  const out = [...boxes.values()];
  // roundness: farthest vertex along the 45 deg diagonal vs the half-width (a disc ~0.71, a square 1.0)
  const diag = new Map(); for (let i = 0; i < n; i++) { const c = find(i), b = boxes.get(c), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2; const d = Math.abs((pos.getX(i) - cx) + (pos.getZ(i) - cz)) / Math.SQRT2; if (!(diag.get(c) > d)) diag.set(c, d); }
  for (const [c, b] of boxes) { const hw = (b.max.x - b.min.x) / 2; b.userData_round = hw > 0 && diag.get(c) < 0.85 * hw * Math.SQRT2; }
  return (geo.userData.__parts = out);
}
function localBoxes(obj) {
  obj.updateMatrixWorld(true); _sc.inv.copy(obj.matrixWorld).invert();
  const out = [], skip = new Set([mixer.userData.tablet].filter(Boolean)), sz = new THREE.Vector3();
  const walk = o => {
    if (!o.visible || skip.has(o) || o.userData.record || o.userData.loose) return;
    if (o.isMesh && o.geometry && !o.isInstancedMesh) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (!mats.every(x => x && x.visible === false)) {
        _sc.m.multiplyMatrices(_sc.inv, o.matrixWorld);
        for (const pb of partBoxes(o.geometry)) {   // #250 each separate piece of a merged mesh (four feet, not one slab)
          const b = pb.clone().applyMatrix4(_sc.m); b.getSize(sz);
          const big = Math.max(sz.x, sz.y, sz.z); if (big < 0.03 || big >= 3) continue;
          // round pieces (feet, platter: width = depth, not taller than wide) get a box 10 % narrower, about the
          // area of the disc, so the corners poke out only a few mm past the rim
          if (Math.abs(sz.x - sz.z) < 0.1 * Math.max(sz.x, sz.z) && sz.y < 1.2 * sz.x && pb.userData_round) {
            const c = b.getCenter(_sc.v); b.min.x = c.x - sz.x * 0.45; b.max.x = c.x + sz.x * 0.45; b.min.z = c.z - sz.z * 0.45; b.max.z = c.z + sz.z * 0.45;
          }
          out.push(b);
        }
      }
    }
    for (const c of o.children) walk(c);
  };
  walk(obj);
  const vol = b => { b.getSize(sz); return Math.max(sz.x, 1e-3) * Math.max(sz.y, 1e-3) * Math.max(sz.z, 1e-3); };
  const keep = out.filter(a => !out.some(b => b !== a && a.containsBox(b) && vol(b) >= 0.8 * vol(a)));   // shells give way to what they wrap
  return keep.filter((a, i) => !keep.some((b, j) => j !== i && b.containsBox(a) && !(a.equals(b) && j > i)));
}
function refreshSleeveColliders() {
  sleeveColliders = [];
  for (const o of [...deckGroups, mixer, ...Object.values(cases).map(c => c.group)]) {
    for (const b of localBoxes(o)) {
      // #281 (owner): no colliders on a turntable's two front feet, so a sleeve or record slides in under the deck
      // (it may cut through those feet); the back feet still stop it. Feet = the low pieces (top under 3 cm), front = +z.
      if (deckGroups.includes(o) && b.max.y < 0.03 && b.min.z > 0.05) continue;
      sleeveColliders.push({ o, b });
    }
  }
}
// an oriented box as centre, three unit axes and half sizes
function obbOf(matrixWorld, box, out) {
  const e = matrixWorld.elements, c = box.getCenter(_sc.v).applyMatrix4(matrixWorld);
  out.c.copy(c);
  for (let i = 0; i < 3; i++) { out.a[i].set(e[i * 4], e[i * 4 + 1], e[i * 4 + 2]); const L = out.a[i].length(); out.a[i].multiplyScalar(1 / L); out.h[i] = (box.max.getComponent(i) - box.min.getComponent(i)) / 2 * L; }
  return out;
}
const mkObb = () => ({ c: new THREE.Vector3(), a: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], h: [0, 0, 0] });
const _oA = mkObb(), _oB = mkObb(), _ax = new THREE.Vector3(), _d = new THREE.Vector3();
// shortest push that separates A from B (null when they don't overlap)
function obbPush(A, B) {
  _d.subVectors(A.c, B.c); let best = Infinity, bx = 0, by = 0, bz = 0;
  const test = ax => {
    const L = ax.length(); if (L < 1e-6) return true; ax.multiplyScalar(1 / L);
    let ra = 0, rb = 0; for (let i = 0; i < 3; i++) { ra += A.h[i] * Math.abs(A.a[i].dot(ax)); rb += B.h[i] * Math.abs(B.a[i].dot(ax)); }
    const dist = _d.dot(ax), o = ra + rb - Math.abs(dist); if (o <= 0) return false;
    if (o < best) { best = o; const sg = dist < 0 ? -1 : 1; bx = ax.x * sg; by = ax.y * sg; bz = ax.z * sg; }
    return true;
  };
  for (let i = 0; i < 3; i++) { if (!test(_ax.copy(A.a[i]))) return null; if (!test(_ax.copy(B.a[i]))) return null; }
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!test(_ax.crossVectors(A.a[i], B.a[j]))) return null;
  return best === Infinity ? null : new THREE.Vector3(bx, by, bz).multiplyScalar(best + 0.001);
}
function sleeveBox(sl) {   // the sleeve plus the record peeking out of it, sleeve-local
  const H = sl.sz.H, top = sl.hasRec ? Math.max(H / 2, sl.s + sl.D.R) : H / 2;
  return new THREE.Box3(new THREE.Vector3(-H / 2, -H / 2, -0.004), new THREE.Vector3(H / 2, top, 0.004));
}
function sleeveDepen(sl, pos, q, sb) {   // push pos out of every collider (a few passes); true if it touched one
  let hit = false;
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    _sc.m.compose(pos, q, _sc.s.set(1, 1, 1)); obbOf(_sc.m, sb, _oA);
    const rA = Math.hypot(_oA.h[0], _oA.h[1], _oA.h[2]);
    for (const C of sleeveColliders) {
      obbOf(C.o.matrixWorld, C.b, _oB);
      if (_oB.c.distanceTo(_oA.c) > rA + Math.hypot(_oB.h[0], _oB.h[1], _oB.h[2]) + 0.01) continue;   // far apart: skip the full test
      const push = obbPush(_oA, _oB);
      if (push) { pos.add(push); _oA.c.add(push); hit = moved = true; }
    }
    if (!moved) break;
  }
  return hit;
}
function sleeveFollow(sl) {   // the held sleeve toward the hand, stopped by the gear
  const tp = new THREE.Vector3(), tq = new THREE.Quaternion(), ts = new THREE.Vector3();
  new THREE.Matrix4().multiplyMatrices(sl.anchor.matrixWorld, sl.off).decompose(tp, tq, ts);
  if (!sleeveColliders.length) { sl.g.position.copy(tp); sl.g.quaternion.copy(tq); return; }
  const sb = sleeveBox(sl), p = sl.g.position.clone(), q0 = sl.g.quaternion.clone();
  // steps of at most 1.5 cm (and 10 deg), so a push-out always points back the way the sleeve came (never through)
  const n = Math.min(40, Math.max(1, Math.ceil(p.distanceTo(tp) / 0.015), Math.ceil(q0.angleTo(tq) / 0.17)));
  let hit = false; const q = new THREE.Quaternion(), step = new THREE.Vector3();
  for (let k = 1; k <= n; k++) {
    step.subVectors(tp, p); const len = step.length();   // never more than 1.5 cm a step (a blocked sleeve never leaps)
    if (len > 0.015) step.multiplyScalar(0.015 / len);
    p.add(step); q.slerpQuaternions(q0, tq, k / n);
    if (sleeveDepen(sl, p, q, sb)) hit = true;
  }
  sl.g.position.copy(p); sl.g.quaternion.copy(q);
  if (hit && !sl.touch && xr && xr.buzzAnchor) xr.buzzAnchor(sl.anchor, 0.3, 20);
  sl.touch = hit;
}
// #256 45 adapters ('spiders'): each deck's lives in its top-left recess. Grab it (grip / pinch), let go over a
// spindle and it sits on it (riding the platter), over an empty recess and it drops in, anywhere else and it stays
// where it is (no physics, like the sleeves). Tidy-up at VR start puts them home.
const _spv = new THREE.Vector3(), _sps = new THREE.Vector3(), _spm = new THREE.Matrix4();
const spiders = decks.map(d => d.g.userData.spider ? { d, g: d.g.userData.spider, h: d.g.userData.spiderH || 0.003, anchor: null, off: null, on: null, home: d } : null).filter(Boolean);
for (const s of spiders) s.g.userData.mirrorSkip = true;   // #505 the 45 adapters change parent (recess, spindle, hand): mirrored by 'sp', left out of the node numbering
for (const s of spiders) s.d.recess = s;
function spiderGrabTest(P) {
  for (const s of spiders) { if (s.anchor || (s.on && s.on.record)) continue; s.g.getWorldPosition(_spv); if (_spv.distanceTo(P) < 0.035) return s; }   // #260 not from under a record
  return null;
}
function spiderGrab(s, anchor) {
  if (s.on) { s.on.spiderOn = null; s.on = null; }
  for (const d of decks) if (d.recess === s) d.recess = null;
  rig.attach(s.g); anchor.updateMatrixWorld(); s.g.updateMatrixWorld();
  s.anchor = anchor; s.off = new THREE.Matrix4().copy(anchor.matrixWorld).invert().multiply(s.g.matrixWorld);
}
function stepSpiders() {
  for (const s of spiders) if (s.anchor) {
    s.anchor.updateMatrixWorld(); _spm.multiplyMatrices(s.anchor.matrixWorld, s.off);
    s.g.parent.updateMatrixWorld(); _spm.premultiply(new THREE.Matrix4().copy(s.g.parent.matrixWorld).invert()); _spm.decompose(s.g.position, s.g.quaternion, _sps);
  }
}
function spiderOnSpindle(s, d) {
  const u = d.g.userData; u.platter.add(s.g);
  s.g.position.set(0, (u.platterSurface - u.platter.position.y) + s.h / 2, 0); s.g.quaternion.identity();   // #260 on the mat (a 45 goes round it)
  s.on = d; d.spiderOn = s;
}
function spiderToRecess(s, d) {
  const u = d.g.userData; d.g.add(s.g); s.g.position.copy(u.spiderHome.p); s.g.quaternion.copy(u.spiderHome.q); d.recess = s;
}
function spiderRelease(anchor) {
  const s = spiders.find(x => x.anchor === anchor); if (!s) return;
  s.anchor = null; const p = s.g.getWorldPosition(new THREE.Vector3());
  for (const d of decks) {
    const u = d.g.userData, l = d.g.worldToLocal(p.clone());
    if (!d.spiderOn && Math.hypot(l.x - DECK.spindle.x, l.z - DECK.spindle.z) < 0.03 && l.y > u.platterSurface - 0.03 && l.y < u.platterSurface + 0.08) { spiderOnSpindle(s, d); return; }
    if (!d.recess && u.spiderHome && l.distanceTo(u.spiderHome.p) < 0.045) { spiderToRecess(s, d); return; }
  }
  // anywhere else: it stays put (already in rig space), turned level
  const e = new THREE.Euler().setFromQuaternion(s.g.quaternion, 'YXZ'); s.g.quaternion.setFromEuler(e.set(0, e.y, 0, 'YXZ'));
}
// #262 the phone mirrors the adapters: where each one is (recess / spindle of deck i / free in rig space)
function spidersState() {
  const r4 = v => Math.round(v * 1e4) / 1e4;
  return spiders.map(s => s.on ? ['s', decks.indexOf(s.on)] : decks.find(d => d.recess === s) ? ['r', decks.findIndex(d => d.recess === s)]
    : ['f', ...s.g.position.toArray().map(r4), ...s.g.quaternion.toArray().map(r4)]);
}
function spidersApply(a) {
  if (!Array.isArray(a)) return;
  for (const d of decks) { d.recess = null; d.spiderOn = null; }
  spiders.forEach((s, i) => {
    const e = a[i]; if (!e) return; s.on = null; s.anchor = null;
    if (e[0] === 's' && decks[e[1]]) spiderOnSpindle(s, decks[e[1]]);
    else if (e[0] === 'r' && decks[e[1]]) spiderToRecess(s, decks[e[1]]);
    else if (e[0] === 'f') { rig.add(s.g); s.g.position.set(e[1], e[2], e[3]); s.g.quaternion.set(e[4], e[5], e[6], e[7]); }
  });
}
function spidersHome() {
  for (const s of spiders) { s.anchor = null; if (s.on) { s.on.spiderOn = null; s.on = null; } }
  for (const d of decks) d.recess = null;
  for (const s of spiders) spiderToRecess(s, s.home);
}
function sleevesHome() { for (const sl of [...sleeves]) disposeSleeve(sl); layoutSleeves(); }   // #242 tidy-up: all back at once
// #350 finger-walking through the crate (xr.js): one record per step; while the hand keeps walking the current record
// stays down in its sleeve (nothing riding out to catch the fingers), and pops up 0.45 s after the hand pauses
let walkT = 0;
function crateWalkStep(delta) {
  if (!crateLidOpen()) return false;
  const list = currentList(); if (!list.length) return false;
  const was = crateState.sel; crateState.walking = true; crateSelect(delta);
  clearTimeout(walkT); walkT = setTimeout(() => { crateState.walking = false; layoutSleeves(); }, 450);
  return crateState.sel !== was;
}
function crateSelect(delta) {
  const list = currentList(); if (!list.length) return;
  crateState.sel = clamp(crateState.sel + delta, 0, list.length - 1);
  drawCrateScreen(); layoutSleeves();
}
function cratePlaylist(delta) {
  if (!lib) return;
  if (search.results) { exitSearch(); return; }
  crateState.pl = (crateState.pl + delta + lib.playlists.length) % lib.playlists.length;
  plUI.view = 'list'; if (search.target) { search.target = null; search.kb = false; }   // #392
  crateState.sel = 0; drawCrateScreen(); layoutSleeves();
  toast(lib.playlists[crateState.pl].path, 1400);
}
// #131 (owner): the crate holds 3 copies of every record. A copy is "out" while it is in a hand, on a deck, lying
// around or in a milk crate; the next copy rides up out of its sleeve until all 3 are out.
var COPIES = 3;   // var: layoutSleeves may run before this line during start-up
function copiesOut(r) {
  let n = (held && held.rec === r) ? 1 : 0;
  for (const d of decks) if (d.record && d.record.rec === r) n++;
  let ls = []; try { ls = loose; } catch (e) {}   // start-up: layoutSleeves can run before `loose` exists
  for (const L of ls) if (L.rec && L.rec.rec === r) n++;
  try { for (const mc of milks()) if (mc.userData.sleeved) for (const x of mc.userData.sleeved) if (x === r) n++; } catch (e) {}   // #398 standing in a milk crate
  return n;
}
// attach: optional Object3D (an XR hand/controller anchor) the record follows; none = desktop camera hold
function pullSelected(attach = null) {
  const r = currentList()[crateState.sel];
  if (!r) return null;
  if (!crateLidOpen() && !(held && held.rec === r)) { toast('Open the crate lid first'); return null; }
  return pullRecord(r, attach);
}
// #242 a given record into a hand (the crate's selection, or the record slid out of a lying sleeve)
function pullRecord(r, attach = null) {
  if (!r) return null;
  if (r.missing) { toast(`Can't find this track's file (${decodeURIComponent(r.sides.A ? r.sides.A.location : r.sides.B.location).slice(-60)})`, 3500); return null; }
  if (held && held.rec === r) { held.attach = attach; return held; }
  const out = copiesOut(r);
  if (out >= COPIES) { toast(`All ${COPIES} copies of this record are out`, 2200); return null; }
  if (out > 0) toast(`Copy ${out + 1} of ${COPIES}`, 1200);
  if (held) returnHeld();
  held = new Record3D(r);
  held.attach = attach;
  held.group.scale.setScalar(1);
  scene.add(held.group);
  prepareArt(held);
  showEnv(held, held.sideUp === 'A' ? 'B' : 'A');
  predecode(held, held.sideUp);
  layoutSleeves();
  return held;
}
// XR: lift a record off a deck into a hand
function pickUpFromDeck(d, attach) {
  if (!d.record) return null;
  if (held) returnHeld();
  liftNeedle(d, true); d.loadToken++; engine.unload(d.i);
  const r = d.record; d.record = null; d.loaded = false; d.track = null; d.side = null;
  r.disc.position.x = 0; d.wob = 0;   // #260 off the spindle: centred in the hand again
  engine.post({ type: 'record', deck: d.i, on: false });
  d.g.remove(r.group); scene.add(r.group);
  for (const m of d.g.userData.slipmat || []) m.visible = true;
  held = r; held.attach = attach; layoutSleeves(); return r;
}
// XR: let go of the held record. Over a platter it goes on (face up = side played), otherwise back to the crate.
const _up = new THREE.Vector3(), _wq = new THREE.Quaternion(), _sp = new THREE.Vector3(), _rc = new THREE.Vector3();
function releaseHeld() {
  if (!held) return;
  held.group.getWorldPosition(_rc);
  for (const d of decks) {
    _sp.set(DECK.spindle.x, d.g.userData.platterSurface, DECK.spindle.z); d.g.localToWorld(_sp);
    const dy = _rc.y - _sp.y;
    if (Math.hypot(_rc.x - _sp.x, _rc.z - _sp.z) < 0.13 && dy > -0.06 && dy < 0.3) {
      _up.set(0, 1, 0).applyQuaternion(held.mesh.getWorldQuaternion(_wq));
      const side = _up.y >= 0 ? 'A' : 'B';
      held.sideUp = side; held.flipT = side === 'A' ? 0 : 1; held.attach = null;
      placeOnDeck(d, held); return;
    }
  }
  // #228 let go flat over an upright finger of the other hand: it spins on the fingertip
  if (renderer.xr.isPresenting) {
    const n = discNormal(held, _fsN), up = _fsU.copy(n).multiplyScalar(n.y >= 0 ? 1 : -1);
    const F = Math.abs(n.y) > 0.7 ? spinFingerFor(_rc, up, held.attach) : null;
    if (F) {
      let w = held.angVel ? held.angVel.dot(up) : 0; if (Math.abs(w) < SPIN.MIN_START) w = (w < 0 ? -1 : 1) * SPIN.MIN_START;
      const r = held; throwRecord(r); held = null;
      startSpin(loose[loose.length - 1], F, w); layoutSleeves(); return;
    }
  }
  // anywhere else in XR: let go = it flies with the hand's momentum and lands (CLAUDE.md #49)
  if (renderer.xr.isPresenting && held.vel) { throwRecord(held); held = null; layoutSleeves(); return; }
  returnHeld();
}

// ---- loose records: thrown, dropped, lying on cases or the floor
const loose = [];
let lastHeldRef = null;
const GRAV = 9.81, R_DISC = REC.R;
function throwRecord(r) {
  r.attach = null;
  loose.push({ rec: r, vel: (r.vel || new THREE.Vector3()).clone(), ang: (r.angVel || new THREE.Vector3()).clone(), resting: false, since: performance.now() });
  r.mesh.userData.loose = true;
  const free = loose.filter(l => !l.inMilk);
  while (free.length > 20) { const o = free.shift(); loose.splice(loose.indexOf(o), 1); scene.remove(o.rec.group); o.rec.dispose(); }
}
// #228 finger spin (owner): balance a record on an upright index finger and spin it like a basketball.
// Start: hold a record roughly flat with one hand, put the other hand's straight index finger under the centre hole
// (pointing up), and let go: it sits on the fingertip and spins (the wrist's twist at release sets the speed, at
// least ~1.4 turns a second). A record thrown or dropped flat onto an upright finger is caught the same way.
// While it spins: any other fingertip or controller tip brushing the rim along the edge spins it faster (or slows
// it if it goes against it); it wobbles more as it slows, and slides off when the finger tilts past ~40 deg, jerks,
// tracking loses the finger, or the spin dies. Pinch it to take it. Hands only for the finger (controllers can flick).
const SPIN = { MIN_START: 9, MAX: 45, DROP_W: 2.5, TILT_DROP: 1.05, CATCH_R: 0.03 };   // #242 falls off past ~60 deg of finger tilt (was 40)
const _fsN = new THREE.Vector3(), _fsA = new THREE.Vector3(), _fsB = new THREE.Vector3(), _fsU = new THREE.Vector3(), _fsQ = new THREE.Quaternion(), _fsQ2 = new THREE.Quaternion();
function discNormal(rec, out) { return out.set(0, 1, 0).applyQuaternion(rec.mesh.getWorldQuaternion(_fsQ)).normalize(); }
function spinFingerFor(c, nUp, exclude) {   // a straight index finger pointing up, its tip just under the centre hole
  if (!xr || !xr.fingers || !renderer.xr.isPresenting) return null;
  for (const F of xr.fingers()) {
    if (exclude && F.st.anchor === exclude) continue;
    if (F.dir.y < 0.82) continue;   // within ~35 deg of straight up
    _fsA.copy(c).sub(F.tip); const h = _fsA.dot(nUp), rad = _fsA.addScaledVector(nUp, -h).length();
    if (rad < SPIN.CATCH_R && h > -0.02 && h < 0.05) return F;
  }
  return null;
}
function startSpin(L, F, w) {
  L.spin = { F, w: Math.max(-SPIN.MAX, Math.min(SPIN.MAX, w)), ph: Math.random() * 6.28, last: F.tip.clone(), fv: new THREE.Vector3(), fvSet: false, lost: 0 };
  L.resting = false; L.vel.set(0, 0, 0); L.ang.set(0, 0, 0);
  if (xr.buzz) xr.buzz(F.st, 0.3, 30);
}
function dropSpin(L, upAx, push) {
  const S = L.spin; L.spin = null;
  L.vel.copy(S.fv); if (push) L.vel.add(_fsB.set(push.x, 0, push.z).multiplyScalar(0.8));
  L.ang.copy(upAx).multiplyScalar(S.w); L.resting = false;
}
function stepSpin(L, dt) {
  const S = L.spin, F = S.F, g = L.rec.group;
  const n = discNormal(L.rec, _fsN), face = n.y >= 0 ? 1 : -1;
  const upAx = _fsU.copy(n).multiplyScalar(face);
  if (!F.ok) { if ((S.lost += dt) > 0.15) return dropSpin(L, upAx); } else S.lost = 0;   // bridge tracking blips
  if (dt > 0 && F.ok) {
    const v = _fsA.copy(F.tip).sub(S.last).multiplyScalar(1 / dt);
    const acc = S.fvSet ? v.distanceTo(S.fv) / dt : 0;
    S.fv.lerp(v, S.fvSet ? 0.5 : 1); S.fvSet = true;
    if (acc > 45) return dropSpin(L, upAx);   // a jerk of the finger throws it off
  }
  S.last.copy(F.tip);
  const tilt = Math.acos(Math.max(-1, Math.min(1, F.dir.y)));
  if (tilt > SPIN.TILT_DROP) return dropSpin(L, upAx, F.dir);
  // flicks: other tips on the rim, moving along the edge
  if (xr.tips && dt > 0) for (const t of xr.tips()) {
    const prev = t.st._spinPrev || (t.st._spinPrev = t.p.clone());
    if (t.st !== F.st) {
      _fsA.copy(t.p).sub(g.position); const h = _fsA.dot(upAx); _fsA.addScaledVector(upAx, -h); const rl = _fsA.length();
      if (Math.abs(h) < 0.03 && rl > R_DISC - 0.035 && rl < R_DISC + 0.025) {
        const vt = _fsB.copy(t.p).sub(prev).multiplyScalar(1 / dt);
        const tang = _fsA.multiplyScalar(1 / rl).cross(upAx).negate();   // up x radial = the way the rim moves for +w
        const wv = vt.dot(tang) / R_DISC;
        if (Math.abs(wv) > 2) {
          if (Math.sign(wv) === Math.sign(S.w) || Math.abs(S.w) < 1) { if (Math.abs(wv) > Math.abs(S.w)) S.w += (wv - S.w) * 0.5; }
          else S.w *= 0.85;   // against the spin: the finger drags it slower
          S.w = Math.max(-SPIN.MAX, Math.min(SPIN.MAX, S.w));
          if (!t.hand && xr.buzz) xr.buzz(t.st, 0.25, 12);
        }
      }
    }
    prev.copy(t.p);
  }
  S.w -= Math.sign(S.w) * (0.25 + 0.035 * Math.abs(S.w)) * dt;   // friction on the fingertip and in the air
  if (Math.abs(S.w) < SPIN.DROP_W) return dropSpin(L, upAx);
  // pose: the axis leans half with the finger; the wobble grows as it slows and goes round (precession)
  const aw = Math.abs(S.w), wob = Math.min(0.35, 0.02 + 1.0 / aw);
  S.ph += (1.2 + 25 / aw) * dt;
  const base = _fsB.set(0, 1, 0).lerp(F.dir, 0.5).normalize();
  const side = _fsA.set(Math.cos(S.ph), 0, Math.sin(S.ph)); side.addScaledVector(base, -side.dot(base)).normalize();
  const tgt = base.multiplyScalar(Math.cos(wob)).addScaledVector(side, Math.sin(wob)).normalize();
  g.quaternion.premultiply(_fsQ2.setFromUnitVectors(upAx, tgt));
  g.quaternion.premultiply(_fsQ2.setFromAxisAngle(tgt, S.w * dt)).normalize();
  g.position.copy(F.tip).addScaledVector(tgt, 0.004);   // the fingertip sits a little way into the centre hole
}
function pickUpLoose(r, attach) {
  const i = loose.findIndex(l => l.rec === r); if (i < 0) return null;
  const L = loose[i]; loose.splice(i, 1); r.mesh.userData.loose = false;
  if (L.inMilk) { const mc = L.milk, m = mc.userData.records, k = m.indexOf(r); if (k >= 0) m.splice(k, 1); scene.attach(r.group); resettleMilk(mc); }
  if (held) returnHeld();
  held = r; held.attach = attach; held.vel = null; r.setLOD(false); layoutSleeves(); return r;
}
// ---- spare crate contents (CLAUDE.md #62): real physics inside the crate. Records flying in are moved into
// the crate's own frame and bounce off five planes: the floor (or the pile) and the four inner walls, using
// the disc's exact extent along each wall normal. Where one lands depends on how it arrives: nearly flat ->
// lies flat (stacking on the flat ones below); on edge -> tips over, and leans on a wall if one is within
// reach, otherwise falls flat. They ride with the crate and can be picked up again.
function crateNormal(L, out) {
  L.milk.getWorldQuaternion(_cq).invert();
  return out.set(0, 1, 0).applyQuaternion(L.rec.mesh.getWorldQuaternion(_cq2).premultiply(_cq)).normalize();
}
const _cq = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _cn = new THREE.Vector3(), _cv = new THREE.Vector3();
function enterMilk(L, mc = milk) {
  const g = L.rec.group;
  mc.attach(g);
  mc.getWorldQuaternion(_cq).invert();
  L.vel.applyQuaternion(_cq); L.ang.applyQuaternion(_cq);
  L.inMilk = true; L.milk = mc; L.resting = false; L.leaning = false; L.pose = null;
  if (!mc.userData.records.includes(L.rec)) mc.userData.records.push(L.rec);
  while (mc.userData.records.length > 60) {                 // keep memory sane: oldest goes back to the library
    const old = mc.userData.records.shift(), k = loose.findIndex(l => l.rec === old);
    if (k >= 0) loose.splice(k, 1); mc.remove(old.group); old.dispose();
  }
}
// desktop: drop the held record in from just above the rim, tilted at random
function milkDrop(r, mc = milk) {
  const I = mc.userData.inner, L = { rec: r, vel: new THREE.Vector3(0, -0.4, 0), ang: new THREE.Vector3(), resting: false, milk: mc };
  loose.push(L); r.attach = null; r.mesh.userData.loose = true;
  mc.add(r.group);
  r.group.position.set((Math.random() - 0.5) * (I.x - R_DISC) * 1.6, I.rim + 0.1, (Math.random() - 0.5) * (I.z - R_DISC) * 1.6);
  const tilt = Math.random() * 1.3, az = Math.random() * Math.PI * 2;
  r.group.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), tilt);
  L.inMilk = true; L.pose = null; mc.userData.records.push(r);
}
function crateRecs(except, mc) { return loose.filter(l => l.inMilk && l.resting && l !== except && l.milk === mc); }
// top of the flat pile under a disc footprint centred at (x, z)
function pileTop(x, z, except, reach = 2 * R_DISC * 0.85, mc = except.milk) {
  let h = mc.userData.inner.floor;
  for (const o of crateRecs(except, mc)) if (o.pose === 'flat') { const p = o.rec.group.position; if (Math.hypot(x - p.x, z - p.z) < reach) h = Math.max(h, p.y + REC.THICK / 2); }
  return h;
}
function stepMilk(L, dt) {
  const g = L.rec.group, I = L.milk.userData.inner, p = g.position;
  L.vel.y -= GRAV * dt; L.vel.multiplyScalar(1 - 0.5 * dt);
  p.addScaledVector(L.vel, dt);
  const w = L.ang.length();
  if (w > 1e-4) { _dq.setFromAxisAngle(_dax.copy(L.ang).multiplyScalar(1 / w), w * dt); g.quaternion.premultiply(_dq).normalize(); }
  L.ang.multiplyScalar(1 - 0.6 * dt);
  g.updateMatrixWorld(true);
  const n = crateNormal(L, _cn), T = REC.THICK / 2;
  // four wall planes: the disc reaches R*sqrt(1 - n.a^2) along axis a
  const ex = R_DISC * Math.sqrt(Math.max(0, 1 - n.x * n.x)) + T * Math.abs(n.x);
  const ez = R_DISC * Math.sqrt(Math.max(0, 1 - n.z * n.z)) + T * Math.abs(n.z);
  if (p.x + ex > I.x) { p.x = I.x - ex; L.vel.x = -Math.abs(L.vel.x) * 0.3; L.ang.multiplyScalar(0.7); }
  if (p.x - ex < -I.x) { p.x = -I.x + ex; L.vel.x = Math.abs(L.vel.x) * 0.3; L.ang.multiplyScalar(0.7); }
  if (p.z + ez > I.z) { p.z = I.z - ez; L.vel.z = -Math.abs(L.vel.z) * 0.3; L.ang.multiplyScalar(0.7); }
  if (p.z - ez < -I.z) { p.z = -I.z + ez; L.vel.z = Math.abs(L.vel.z) * 0.3; L.ang.multiplyScalar(0.7); }
  // floor / pile plane under the lowest rim point
  const low = R_DISC * Math.sqrt(Math.max(0, 1 - n.y * n.y)) + T * Math.abs(n.y);
  const u = _cv.set(0, -1, 0).addScaledVector(n, n.y); const ul = u.length();
  const lx = ul > 1e-3 ? p.x + u.x / ul * R_DISC : p.x, lz = ul > 1e-3 ? p.z + u.z / ul * R_DISC : p.z;
  const sup = pileTop(lx, lz, L, R_DISC);
  if (p.y - low <= sup && L.vel.y <= 0) {
    p.y = sup + low;
    if (L.vel.y < -0.9) { L.vel.y *= -0.25; L.vel.x *= 0.5; L.vel.z *= 0.5; L.ang.multiplyScalar(0.5); return; }
    settleInMilk(L, n, lx, lz, sup);
  }
}
function settleInMilk(L, n, lx, lz, sup) {
  const g = L.rec.group, I = L.milk.userData.inner, p = g.position, T = REC.THICK / 2;
  const up = new THREE.Vector3(0, 1, 0), rest = (nTarget) => {
    const nNow = crateNormal(L, new THREE.Vector3());
    if (nNow.dot(nTarget) < 0) nTarget.negate();
    // rotate the group so the disc normal (seen in crate space) becomes nTarget
    g.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(nNow, nTarget)).normalize();
  };
  const layFlat = (cx, cz) => {
    cx = clamp(cx, -I.x + R_DISC, I.x - R_DISC); cz = clamp(cz, -I.z + R_DISC, I.z - R_DISC);
    rest(up.clone()); p.set(cx, pileTop(cx, cz, L) + T + 0.0004, cz); L.pose = 'flat';
  };
  const tilt = Math.acos(Math.min(1, Math.abs(n.y)));
  if (tilt < 0.6) layFlat(p.x, p.z);                      // arrived nearly flat
  else {
    // on edge: it tips over away from its contact point...
    const d = new THREE.Vector3(p.x - lx, 0, p.z - lz); if (d.lengthSq() < 1e-8) d.set(1, 0, 0); d.normalize();
    // ...into the nearest wall in that direction, if the disc is long enough to reach it
    let D = Infinity, wall = null;
    if (d.x > 1e-3) { const t = (I.x - lx) / d.x; if (t < D) { D = t; wall = 'x+'; } }
    if (d.x < -1e-3) { const t = (-I.x - lx) / d.x; if (t < D) { D = t; wall = 'x-'; } }
    if (d.z > 1e-3) { const t = (I.z - lz) / d.z; if (t < D) { D = t; wall = 'z+'; } }
    if (d.z < -1e-3) { const t = (-I.z - lz) / d.z; if (t < D) { D = t; wall = 'z-'; } }
    // lean square-on to that wall: tip direction = the wall's normal, distance measured straight to it
    if (wall) {
      d.set(wall[0] === 'x' ? (wall[1] === '+' ? 1 : -1) : 0, 0, wall[0] === 'z' ? (wall[1] === '+' ? 1 : -1) : 0);
      D = wall[0] === 'x' ? (d.x > 0 ? I.x - lx : lx + I.x) : (d.z > 0 ? I.z - lz : lz + I.z);
    }
    const already = crateRecs(L, L.milk).filter(o => o.pose === 'lean' && o.wall === wall).length;
    D -= already * (2 * T + 0.003) * 1.4;                    // lean on the ones already leaning there
    if (D > 0.02 && D < 2 * R_DISC * 0.94) {
      const a = Math.min(1.35, Math.acos(D / (2 * R_DISC)));   // angle above the floor
      rest(up.clone().multiplyScalar(Math.cos(a)).addScaledVector(d, -Math.sin(a)).normalize());
      p.set(lx + d.x * R_DISC * Math.cos(a), sup + R_DISC * Math.sin(a) + T, lz + d.z * R_DISC * Math.cos(a));
      // keep the whole disc inside along the wall it leans on (its full radius sticks out sideways)
      if (d.x) p.z = clamp(p.z, -I.z + R_DISC, I.z - R_DISC); else p.x = clamp(p.x, -I.x + R_DISC, I.x - R_DISC);
      L.pose = 'lean'; L.wall = wall;
    } else layFlat(lx + d.x * R_DISC, lz + d.z * R_DISC);   // nothing to lean on: falls flat
  }
  L.vel.set(0, 0, 0); L.ang.set(0, 0, 0); L.resting = true;
}
// after taking one out, flat records that were on top of it drop down
function resettleMilk(mc) {
  const flats = crateRecs(null, mc).filter(o => o.pose === 'flat').sort((a, b) => a.rec.group.position.y - b.rec.group.position.y);
  const done = [];
  for (const o of flats) {
    const p = o.rec.group.position; let h = mc.userData.inner.floor;
    for (const q of done) { const qp = q.rec.group.position; if (Math.hypot(p.x - qp.x, p.z - qp.z) < 2 * R_DISC * 0.85) h = Math.max(h, qp.y + REC.THICK / 2); }
    p.y = h + REC.THICK / 2 + 0.0004; done.push(o);
  }
}
function inMilk(o) { return !!milkOf(o); }

// Height fields for resting records (CLAUDE.md #58): the real top of each piece of gear, rasterised once from
// its own triangles in its local frame (1 cm cells, highest triangle wins). A record thrown onto a deck or the
// mixer lies on the highest knob, arm or lid under it instead of sinking into the geometry.
function buildHeightField(root, skip) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4();
  const tris = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  const skipped = o => { for (let q = o; q && q !== root; q = q.parent) if (skip && skip(q)) return true; return false; };
  root.traverseVisible(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    if (o.isInstancedMesh && !o.userData.knobIds) return;   // instanced knobs count (#84); sleeves, rivets, LEDs don't
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every(m => !m || m.visible === false)) return;
    if (skipped(o)) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
    const IM = new THREE.Matrix4();
    for (let inst = 0; inst < (o.isInstancedMesh ? o.count : 1); inst++) {
    M.multiplyMatrices(inv, o.matrixWorld);
    if (o.isInstancedMesh) { o.getMatrixAt(inst, IM); M.multiply(IM); }
    for (let t = 0; t + 2 < n; t += 3) {
      a.fromBufferAttribute(P, I ? I.getX(t) : t).applyMatrix4(M);
      b.fromBufferAttribute(P, I ? I.getX(t + 1) : t + 1).applyMatrix4(M);
      c.fromBufferAttribute(P, I ? I.getX(t + 2) : t + 2).applyMatrix4(M);
      const tx0 = Math.min(a.x, b.x, c.x), tx1 = Math.max(a.x, b.x, c.x), tz0 = Math.min(a.z, b.z, c.z), tz1 = Math.max(a.z, b.z, c.z);
      tris.push(tx0, tx1, tz0, tz1, Math.max(a.y, b.y, c.y));
      x0 = Math.min(x0, tx0); x1 = Math.max(x1, tx1); z0 = Math.min(z0, tz0); z1 = Math.max(z1, tz1);
    }
    }
  });
  const cell = 0.01, nx = Math.max(1, Math.ceil((x1 - x0) / cell)), nz = Math.max(1, Math.ceil((z1 - z0) / cell));
  const h = new Float32Array(nx * nz).fill(-Infinity);
  for (let i = 0; i < tris.length; i += 5) {
    const i0 = Math.max(0, Math.floor((tris[i] - x0) / cell)), i1 = Math.min(nx - 1, Math.floor((tris[i + 1] - x0) / cell));
    const j0 = Math.max(0, Math.floor((tris[i + 2] - z0) / cell)), j1 = Math.min(nz - 1, Math.floor((tris[i + 3] - z0) / cell));
    const y = tris[i + 4];
    for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) if (y > h[j * nx + k]) h[j * nx + k] = y;
  }
  // local x,z -> top y (or -Infinity outside the footprint)
  return (x, z) => {
    const k = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell);
    return k < 0 || j < 0 || k >= nx || j >= nz ? -Infinity : h[j * nx + k];
  };
}
let deckHF = null, mixerHF = null;
function gearFields() {
  if (!deckHF) {
    const u = decks[0].g.userData;
    // records, sprites and the (moving) platter are handled separately
    deckHF = buildHeightField(decks[0].g, o => o === u.platter || (o.userData && o.userData.isRecord) || decks.some(d => d.record && o === d.record.group));
    mixerHF = buildHeightField(mixer);
  }
}
// What is under a point: floor, a flight-case top, a deck or mixer top, an empty platter, the crate.
// Never mutates p and uses its own scratch vectors (the old version shared them with stepLoose, which
// corrupted the disc normal and left records standing at 75-90 degrees in the gear).
const _su = new THREE.Vector3(), _su2 = new THREE.Vector3();
function surfaceUnder(p) {
  gearFields();
  let best = { y: 0, kind: 'floor' };
  rig.worldToLocal(_su.copy(p));
  const c = stage.caseTopAt(_su.x, _su.z);
  if (c.key) { const y = rig.localToWorld(_su2.set(_su.x, c.y, _su.z)).y; if (y <= p.y + 0.05 && y > best.y) best = { y, kind: 'case' }; }
  for (const d of decks) {
    const l = d.g.worldToLocal(_su.copy(p));
    const onPlatter = Math.hypot(l.x - DECK.spindle.x, l.z - DECK.spindle.z) < 0.12;
    let ly = -Infinity;
    if (onPlatter) ly = d.g.userData.platterSurface + (d.record ? recD(d).THICK + 0.001 : 0);
    else if (Math.hypot(l.x - DECK.spindle.x, l.z - DECK.spindle.z) < 0.168) ly = d.g.userData.platterSurface;
    ly = Math.max(ly, deckHF(l.x, l.z));
    if (ly === -Infinity) continue;
    const top = d.g.localToWorld(_su2.set(l.x, ly, l.z)).y;
    if (top <= p.y + 0.05 && top > best.y) best = { y: top, kind: onPlatter && !d.record ? 'platter' : 'gear', d };
  }
  const ml = mixer.worldToLocal(_su.copy(p)), my = mixerHF(ml.x, ml.z);
  if (my > -Infinity) { const top = mixer.localToWorld(_su2.set(ml.x, my, ml.z)).y; if (top <= p.y + 0.05 && top > best.y) best = { y: top, kind: 'gear' }; }
  // records already lying there: they stack
  for (const o of loose) {
    if (!o.resting || o.inMilk || o.leaning) continue;
    const op = o.rec.group.position, top = op.y + REC.THICK / 2;
    if (Math.hypot(p.x - op.x, p.z - op.z) < R_DISC && top <= p.y + 0.05 && top > best.y) best = { y: top, kind: best.kind === 'case' ? 'case' : 'gear' };
  }
  const cl = crate.worldToLocal(_su.copy(p));
  let crateRim = -Infinity;   // world height of the record crate's rim when p is over it
  if (Math.abs(cl.x) < CRATE.W / 2 && Math.abs(cl.z) < CRATE.D / 2 && cl.y > -0.05 && cl.y < CRATE.H + 0.4) {
    crateRim = crate.localToWorld(_su2.set(0, CRATE.H, 0)).y;
    if (crateLidOpen()) best = { y: crate.localToWorld(_su2.set(0, CRATE.H * 0.6, 0)).y, kind: 'crate' };
    else { const y = crate.localToWorld(_su2.set(0, LID.PIVOT.y + LID.T + 0.004, 0)).y; if (y <= p.y + 0.05 && y > best.y) best = { y, kind: 'gear' }; }   // lid shut: records rest on it
  }
  // The milk crate only takes the record if it is not underneath the record crate (#87): with the record crate
  // standing on it, a record dropped over both used to go into the milk crate "through" the record crate.
  let topMilk = crateRim;   // with milk crates stacked, the highest one under the point takes the record
  for (const mc of milks()) {
    if (flyingMilk.has(mc) || !mc.visible) continue;   // #235 switched off
    const mk = mc.worldToLocal(_su.copy(p));
    if (Math.abs(mk.x) < MILK.W / 2 && Math.abs(mk.z) < MILK.D / 2 && mk.y > -0.05 && mk.y < MILK.H + 0.4) {
      const milkRim = mc.localToWorld(_su2.set(0, MILK.H, 0)).y;
      if (milkRim > topMilk) { topMilk = milkRim; best = { y: milkRim, kind: 'milk', m: mc }; }
    }
  }
  return best;
}
// The support under the whole disc: centre plus two rings of samples. An empty platter under the centre
// wins (the record drops onto it and plays); otherwise the highest thing under any part of the disc.
const _smp = new THREE.Vector3();
function supportUnder(pos) {
  const s = surfaceUnder(pos);
  if (s.kind === 'platter' || s.kind === 'crate' || s.kind === 'milk') return s;
  const out = { y: s.y, kind: s.kind, d: s.d };
  for (const rr of [0.5, 0.95]) for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6;
    const sk = surfaceUnder(_smp.set(pos.x + Math.cos(a) * R_DISC * rr, pos.y, pos.z + Math.sin(a) * R_DISC * rr));
    if (sk.kind === 'crate' || sk.kind === 'milk' || sk.y <= out.y) continue;
    out.y = sk.y; out.kind = sk.kind === 'case' ? 'case' : 'gear';
  }
  return out;
}
const _dn = new THREE.Vector3(), _dq = new THREE.Quaternion(), _dq2 = new THREE.Quaternion(), _dax = new THREE.Vector3(), _dup = new THREE.Vector3();
const FLOOR_RETURN_S = 180;   // #441
function stepLoose(dt) {
  const eye = camera.getWorldPosition(new THREE.Vector3());
  for (let i = loose.length - 1; i >= 0; i--) {
    const L = loose[i], g = L.rec.group;
    if (L.inMilk) { if (!L.resting) stepMilk(L, dt); L.rec.setLOD(g.getWorldPosition(_cv).distanceTo(eye) > 0.3); continue; }
    if (L.spin) { stepSpin(L, dt); L.rec.setLOD(g.position.distanceTo(eye) > 0.3); continue; }   // #228
    if (!L.resting) {
      L.vel.y -= GRAV * dt;
      L.vel.multiplyScalar(1 - 0.5 * dt);              // a flat disc sheds speed quickly in air
      g.position.addScaledVector(L.vel, dt);
      const w = L.ang.length();
      if (w > 1e-4) { _dq.setFromAxisAngle(_dax.copy(L.ang).multiplyScalar(1 / w), w * dt); g.quaternion.premultiply(_dq).normalize(); }
      L.ang.multiplyScalar(1 - 0.6 * dt);
      // disc normal (unit, world) and the drop of its lowest rim point below the centre
      g.updateMatrixWorld(true);
      const n = _dn.set(0, 1, 0).applyQuaternion(L.rec.mesh.getWorldQuaternion(_dq)).normalize();
      const low = R_DISC * Math.sqrt(Math.max(0, 1 - n.y * n.y)) + REC.THICK / 2 * Math.abs(n.y);
      if (Math.abs(n.y) > 0.8 && L.vel.y < 0.5) {   // #228 dropped or thrown flat onto an upright finger: caught spinning
        const up = _fsU.copy(n).multiplyScalar(n.y >= 0 ? 1 : -1), F = spinFingerFor(g.position, up);
        if (F) { const w = L.ang.dot(up); startSpin(L, F, Math.abs(w) < SPIN.MIN_START * 0.8 ? (w < 0 ? -1 : 1) * SPIN.MIN_START * 0.8 : w); continue; }
      }
      const s = supportUnder(g.position);
      if (s.kind === 'milk') { enterMilk(L, s.m); continue; }       // over the spare crate: its own physics takes over
      if (g.position.y - low <= s.y && L.vel.y <= 0) {
        if (s.kind === 'platter') { const side = n.y >= 0 ? 'A' : 'B'; loose.splice(i, 1); L.rec.mesh.userData.loose = false; L.rec.sideUp = side; L.rec.flipT = side === 'A' ? 0 : 1; L.rec.setLOD(false); placeOnDeck(s.d, L.rec); continue; }
        if (s.kind === 'crate') { loose.splice(i, 1); scene.remove(g); L.rec.dispose(); layoutSleeves(); continue; }
        g.position.y = s.y + low;
        L.vel.y = -L.vel.y * 0.3; L.vel.x *= 0.55; L.vel.z *= 0.55; L.ang.multiplyScalar(0.4);
        // tip toward flat on whichever face is nearer to up
        const flat = _dq2.setFromUnitVectors(n, _dup.set(0, n.y >= 0 ? 1 : -1, 0));
        const half = new THREE.Quaternion().slerp(flat, 0.5);
        g.quaternion.premultiply(half).normalize();
        if (Math.abs(L.vel.y) < 0.35) {
          // come to rest exactly flat, on top of the highest support under the disc
          g.updateMatrixWorld(true);
          const n2 = _dn.set(0, 1, 0).applyQuaternion(L.rec.mesh.getWorldQuaternion(_dq)).normalize();
          g.quaternion.premultiply(_dq2.setFromUnitVectors(n2, _dup.set(0, n2.y >= 0 ? 1 : -1, 0))).normalize();
          g.position.y = supportUnder(g.position).y + REC.THICK / 2 + 0.0005;
          L.vel.set(0, 0, 0); L.ang.set(0, 0, 0); L.resting = true; L.onFloor = s.kind === 'floor';
          leanIfAgainstSide(L);
        }
      }
    }
    // #441: a record left lying on the floor goes back to the record crate after 3 minutes; anywhere else it stays
    if (L.resting && L.onFloor) {
      L.floorT = (L.floorT || 0) + dt;
      if (L.floorT > FLOOR_RETURN_S) { loose.splice(i, 1); scene.remove(g); L.rec.dispose(); layoutSleeves(); continue; }
    } else L.floorT = 0;
    // low detail when it lies on the floor or is more than about a foot from your eyes
    L.rec.setLOD(L.onFloor || g.position.distanceTo(eye) > 0.3);
  }
}
// Leaning (CLAUDE.md #61): a record that comes to rest beside something at least 3 cm taller (a deck, the
// mixer, a flight case, the milk crate) leans against it at 45 degrees: bottom edge on the lower surface,
// upper part resting on the top edge of the obstacle, or against its side if it is taller than the lean.
function leanIfAgainstSide(L) {
  const g = L.rec.group, c = g.position.clone();
  const probe = new THREE.Vector3();
  const base = surfaceUnder(probe.set(c.x, c.y + 0.02, c.z));
  if (base.kind === 'crate' || base.kind === 'milk') return;
  let best = null;
  for (const rr of [0.3, 0.55, 0.8, 1.0, 1.15]) {
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8, dx = Math.cos(a), dz = Math.sin(a);
      const x = c.x + dx * R_DISC * rr, z = c.z + dz * R_DISC * rr;
      const h = Math.max(surfaceUnder(probe.set(x, base.y + 2.5, z)).y, surfaceUnder(probe.set(x, base.y + 0.3, z)).y);
      if (h > base.y + 0.03 && (!best || h > best.h + 0.01)) best = { h, dx, dz, w: R_DISC * rr };
    }
    if (best) break;   // nearest ring with a rise wins
  }
  if (!best) return;
  // #253 (owner): a turntable stands on feet with a gap under its body: a record put down against one slides
  // under it and stays flat (no 45 deg lean against the deck)
  for (const dg of deckGroups) {
    const l = dg.worldToLocal(probe.set(c.x + best.dx * best.w, best.h - 0.01, c.z + best.dz * best.w));
    if (Math.abs(l.x) < 0.24 && Math.abs(l.z) < 0.19) return;
  }
  const lean = Math.PI / 4, dh = best.h - base.y, R2 = 2 * R_DISC;
  const b = Math.min(dh / Math.tan(lean), R2 * Math.cos(lean));     // bottom edge distance from the obstacle
  const d = new THREE.Vector3(best.dx, 0, best.dz);
  const wall = new THREE.Vector3(c.x, base.y, c.z).addScaledVector(d, best.w);
  const p0 = wall.clone().addScaledVector(d, -b);
  g.position.copy(p0).addScaledVector(d, R_DISC * Math.cos(lean)).add(new THREE.Vector3(0, R_DISC * Math.sin(lean) + REC.THICK / 2, 0));
  g.updateMatrixWorld(true);
  const n0 = new THREE.Vector3(0, 1, 0).applyQuaternion(L.rec.mesh.getWorldQuaternion(new THREE.Quaternion()));
  const n = new THREE.Vector3(0, Math.cos(lean), 0).addScaledVector(d, -Math.sin(lean)).normalize();
  if (n0.y < 0) n.negate();
  g.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(n0, n)).normalize();
  L.leaning = true; L.onFloor = false;
}
function returnHeld() {
  if (!held) return;
  scene.remove(held.group); held.dispose(); held = null; layoutSleeves();
}

// ------------------------------------------------------------------ decks
function deckOf(name) { return decks[name === 'A' ? 0 : 1]; }

async function placeOnDeck(d, rec3d) {
  if (held === rec3d) held = null;
  rec3d.attach = null;
  if (d.record) { // old record goes back to the crate
    liftNeedle(d, true);
    d.g.remove(d.record.group); d.record.dispose(); d.record = null;
    engine.unload(d.i); d.loaded = false;
  }
  d.record = rec3d;
  scene.remove(rec3d.group);
  const D = rec3d.dims || REC;
  if (D === REC && d.spiderOn) { const s = d.spiderOn; d.spiderOn = null; s.on = null; for (const dd of decks) if (!dd.recess) { spiderToRecess(s, dd); break; } toast('45 adapter back in its recess (a 12" needs the bare spindle)', 2200); }   // #260
  rec3d.group.position.set(DECK.spindle.x, d.g.userData.platterSurface + D.THICK / 2, DECK.spindle.z);
  rec3d.group.quaternion.identity(); rec3d.group.scale.setScalar(1);
  d.g.add(rec3d.group);
  for (const m of d.g.userData.slipmat || []) m.visible = D !== REC; // a 12" covers the mat (hidden: no depth fighting); a 7" leaves it showing
  // #260 a 45 needs the adapter on the spindle; without it the big hole sits off-centre on the bare pin: it wobbles
  // (and the tonearm with it) and the music has wow, like the real thing
  d.wob = D === REC7 && !d.spiderOn ? WOB_E : 0; rec3d.disc.position.x = d.wob;
  engine.deck(d.i, 'wobble', 0);
  if (d.wob) toast(`Deck ${d.name}: no 45 adapter on the spindle, the record wobbles`, 2500);
  engine.post({ type: 'record', deck: d.i, on: true, size: D === REC7 ? 7 : 12 });   // #120: it lands still; the slipmat pulls it up to platter speed (#261: a 45 is light)
  d.recAngle = d.platterAngle;
  layoutSleeves();
  await loadSide(d);
}

async function loadSide(d) {
  const token = ++d.loadToken;
  const rec3d = d.record; const side = rec3d.sideUp; const t = rec3d.track(side);
  d.side = side; d.track = t; d.loaded = false; d.duration = t ? t.duration : 0;
  engine.unload(d.i);
  if (!t || t.missing) { toast(`Deck ${d.name}: side ${side} is blank`); return; }
  d.loading = true;
  try {
    await engine.init();
    // decoded already if the record was pulled a moment ago (#70); else decode now
    const ahead = decodeCache.get(t.id);
    if (ahead) decodeCache.delete(t.id);
    let decoded;
    if (ahead) decoded = await ahead;
    else {
      const data = await fetchSide(t);
      if (token !== d.loadToken) return;
      decoded = await engine.decode(data.bytes.slice(0));
      envCache.set(t.id, { env: decoded.env, duration: decoded.duration, flux: decoded.flux, fh: decoded.fh });
    }
    if (token !== d.loadToken) return;
    if (rec3d.envs[side] !== decoded.env) { rec3d.envs[side] = decoded.env; rec3d.durations[side] = decoded.duration; rec3d.redraw(side); }
    d.duration = decoded.duration;
    engine.load(d.i, decoded, t, 0);
    d.loaded = true;
    // record angle continues from where the record is (#120: the record has its own angle; the platter turns under it)
    d.angleOffset = d.recAngle;
  } catch (e) {
    console.error(e); toast(`Deck ${d.name}: ${e.message}`, 4000);
  } finally { if (token === d.loadToken) d.loading = false; }
}

function flipOnDeck(d) {
  if (!d.record) return;
  const st = engine.state.decks[d.i];
  if (d.motorOn || Math.abs(st.rate) > 0.05 || Math.abs(st.prate || 0) > 0.05) { toast('Stop the deck before flipping the record'); return; }
  liftNeedle(d, true);
  d.record.sideUp = d.record.sideUp === 'A' ? 'B' : 'A';
  loadSide(d);
}

function setMotor(d, on) {
  if (on && d.power === false) return;          // START does nothing with the power off
  engine.deck(d.i, 'windUp', false);             // START / STOP always use the normal motor torque
  d.motorOn = on; engine.deck(d.i, 'motorOn', on);
}
// Power dial (CLAUDE.md #48): off = every deck light out, motor released, platter winds down on its own.
// Wind back up (owner, #85): power back on while the platter is still coasting (and the motor was running when
// it was switched off) re-engages the motor, so the platter picks up speed again from where it is. Once it
// has come to a dead stop, START is needed as before.
function setPower(d, on) {
  if (!on) d.motorWasOn = d.motorOn;
  d.power = on; engine.deck(d.i, 'power', on);
  if (!on) { engine.deck(d.i, 'windUp', false); d.motorOn = false; engine.deck(d.i, 'motorOn', false); }
  else if (d.motorWasOn && Math.abs(engine.state.decks[d.i].rate) > 0.01) { engine.deck(d.i, 'windUp', true); d.motorOn = true; engine.deck(d.i, 'motorOn', true); }   // gentle catch (#90)
  if (on) d.motorWasOn = false;
}
function setSpeed(d, s) { d.speed = s; engine.deck(d.i, 'speed', s); }
// #253 (owner): no centre click any more (#230's snap made +-0.5 % unreachable, so matched records drifted); the
// green LED at the fader shows zero (within 0.05 %). The fader covers +-d.range (X2 button: 8 or 16 %).
function setPitch(d, p) {
  p = clamp(p, -d.range, d.range);
  d.pitch = p; engine.deck(d.i, 'pitch', p);
  const t = d.g.userData.pitchTravel;
  d.g.userData.pitchCap.position.z = (t.z0 + t.z1) / 2 + (p / d.range) * (t.z1 - t.z0) / 2;
  return null;
}
// X2: the fader stays where it is, so the pitch scales with the range (as on the MK7)
function setPitchRange(d, r) {
  const f = d.pitch / d.range; d.range = r; setPitch(d, f * r);
  settings.pitchRange = { ...(settings.pitchRange || {}), [d.i]: r }; saveSettings();
  toast(`Deck ${d.name}: pitch range \u00b1${Math.round(r * 100)} %`, 1500);
}

// #260 per-record sizes on a deck (12" or 7"), the off-centre 45
const WOB_E = 0.010;   // how far a 45's 38 mm hole sits off the 7 mm spindle (it can't do more than 15 mm)
const recD = d => (d.record && d.record.dims) || REC;
function stylusAngle(d) { const u = d.g.userData, y = d.arm.yaw; return Math.atan2(u.pivot.z + ARM.L * Math.cos(y) - DECK.spindle.z, u.pivot.x + ARM.L * Math.sin(y) - DECK.spindle.x); }
// tonearm
function restYaw(d) { return d.g.userData.restYaw || 0; }
function armTilt(u, lift) { return (u.armDown || 0) - (u.armLift || 0.075) * lift; }
function liftNeedle(d, park) {
  engine.deck(d.i, 'needle', false);
  d.arm.targetLift = 1; d.arm.onLand = null;
  if (park) { d.arm.parking = true; }
}
function vrealPhaseSnap(d, time) {
  if (!isVReal() || !d.duration) return time;
  const revSec = 1.8 / (d.speed || 1);
  const phase = (((d.recAngle || 0) / (2 * Math.PI)) % 1 + 1) % 1;
  return clamp((Math.floor(time / revSec) + phase) * revSec, 0, Math.max(0, d.duration - 0.05));
}
function dropNeedleAt(d, time) {
  if (!d.loaded) { toast(d.loading ? 'Still loading…' : `Deck ${d.name} has nothing to play`); return; }
  engine.deck(d.i, 'needle', false);
  d.arm.parking = false;
  d.arm.targetLift = 1;
  d.arm.dropVel = 0;
  d.arm.cueTime = vrealPhaseSnap(d, time);
  d.arm.targetYaw = armYawForRadius(d.g.userData.pivot, DECK.spindle, timeToRadius(time, d.duration, recD(d)));
  d.arm.onLand = () => { engine.post({ type: 'seek', deck: d.i, time: d.arm.cueTime }); engine.deck(d.i, 'needle', true); };
  d.arm.wantDown = true;
}

// Tonearm moved by hand (XR or mouse). CLAUDE.md #61: grabbing it while it plays keeps the stylus in
// the vinyl; dragging it across the record crosses grooves (one revolution of audio per groove) and the
// worklet makes the scrape. Lift your hand ~7 cm (or drag off the record) to lift the needle.
function armGrab(d) {
  const a = d.arm, st = engine.state.decks[d.i];
  a.manual = true; a.manualYaw = a.yaw; a.onLand = null; a.wantDown = false; a.auto = false; a.pendingR = null; a.prevR = armRadius(d, a.yaw);
  if (st.needle && d.loaded) {
    a.dragDown = true; a.lastDragT = radiusToTime(armRadius(d, a.yaw), d.duration, recD(d));
    engine.post({ type: 'needleDrag', deck: d.i, active: true });
  } else { a.dragDown = false; liftNeedle(d, false); }
}
function armRadius(d, yaw) { const u = d.g.userData; return Math.hypot(u.pivot.x + ARM.L * Math.sin(yaw) - DECK.spindle.x, u.pivot.z + ARM.L * Math.cos(yaw) - DECK.spindle.z); }
function endNeedleDrag(d) { if (d.arm.dragDown) { d.arm.dragDown = false; engine.post({ type: 'needleDrag', deck: d.i, active: false }); } }
// #104 (owner): carrying the raised arm in over the record, the needle finds it by itself: once the stylus
// crosses into the lead-in (from outside the disc edge inwards, up to the first music groove) the arm leaves
// the hand, settles on the first groove and lowers gently onto it, so the record plays from its start.
function armDrag(d, yaw, lift = 0) {
  const a = d.arm; if (a.auto) return 'dropped';
  const D = recD(d), DROP_OUT = D.EDGE + 0.003, DROP_IN = D.OUT;   // #260 per record
  a.manualYaw = clamp(yaw, -1.2, 0.25);
  if (!a.dragDown) {
    const r = armRadius(d, a.manualYaw), was = a.prevR; a.prevR = r;
    // #323 (owner): the arm carried by its finger lift goes anywhere over the record; it lands where it is let go
    // (armRelease). The #104 auto-drop at the lead-in is off.
    if (false && d.loaded && d.record && was > DROP_OUT && r <= DROP_OUT && r >= DROP_IN - 0.004) {
      a.auto = true; a.manual = false;
      a.yaw = a.targetYaw = armYawForRadius(d.g.userData.pivot, DECK.spindle, D.OUT);
      a.parking = false; a.wantDown = true; a.cueTime = radiusToTime(D.OUT, d.duration, D);
      a.onLand = () => { engine.post({ type: 'seek', deck: d.i, time: a.cueTime }); engine.deck(d.i, 'needle', true); };
      return 'drop';
    }
    return;
  }
  const r = armRadius(d, a.manualYaw);
  if (lift > (settings.needleLift || 7) / 100 || r > D.EDGE + 0.002 || r < D.IN - 0.006) { endNeedleDrag(d); liftNeedle(d, false); return; }   // #323 lift height = DJ TOOLS > HAND FIT > NEEDLE LIFT (was a fixed 7 cm)
  const T = radiusToTime(Math.min(D.EDGE, Math.max(D.IN, r)), d.duration, D), dT = T - a.lastDragT;
  if (Math.abs(dT) > 1e-4) { a.lastDragT = T; engine.post({ type: 'needleDrag', deck: d.i, delta: dT }); }
}
// let go without dropping anywhere new (desktop click on the arm)
function armCancel(d) { const a = d.arm; if (a.auto) return; a.manual = false; a.targetYaw = a.yaw = a.manualYaw; endNeedleDrag(d); }
function armRelease(d) {
  const a = d.arm; if (a.auto) { a.auto = false; return; }   // #104: already dropping onto the lead-in
  if (a.dragDown) { a.manual = false; a.yaw = a.targetYaw = a.manualYaw; endNeedleDrag(d); return; }   // stays in the groove
  a.manual = false; a.yaw = a.manualYaw;
  const u = d.g.userData;
  const nx = u.pivot.x + ARM.L * Math.sin(a.yaw), nz = u.pivot.z + ARM.L * Math.cos(a.yaw);
  const r = Math.hypot(nx - DECK.spindle.x, nz - DECK.spindle.z), D = recD(d);
  if (d.loaded && r < D.EDGE && r > D.IN - 0.004) {
    // #323 let go over the lead-in: the stylus runs into the first groove (lands there, plays from the start)
    if (r > D.OUT) a.yaw = armYawForRadius(u.pivot, DECK.spindle, D.OUT);
    a.cueTime = vrealPhaseSnap(d, radiusToTime(Math.min(r, D.OUT), d.duration, D)); a.targetYaw = a.yaw; a.parking = false; a.wantDown = true; a.dropVel = 0;
    a.onLand = () => { engine.post({ type: 'seek', deck: d.i, time: a.cueTime }); engine.deck(d.i, 'needle', true); };
  } else if (d.record && d.track && !d.loaded && r < D.EDGE && r > D.IN - 0.004) {
    // #181 (owner): let go over a record whose grooves are still loading: hover there and drop by itself once it's ready
    a.targetYaw = a.yaw; a.parking = false; a.pendingR = r;
  } else { a.targetYaw = a.yaw; a.parking = r > D.R; }
}
function updateArm(d, dt) {
  const a = d.arm, u = d.g.userData;
  const st = engine.state.decks[d.i];
  if (a.pendingR != null) {   // #181: arm waiting over a loading record
    if (a.manual || !d.record || !d.track) a.pendingR = null;
    else if (d.loaded) {
      a.cueTime = radiusToTime(a.pendingR, d.duration, recD(d)); a.pendingR = null; a.targetYaw = a.yaw; a.wantDown = true;
      a.onLand = () => { engine.post({ type: 'seek', deck: d.i, time: a.cueTime }); engine.deck(d.i, 'needle', true); };
    }
  }
  if (a.manual) {
    a.yaw = a.manualYaw; a.lift = a.dragDown ? 0 : Math.min(1, a.lift + dt * 6);
    u.arm.userData.yaw.rotation.y = a.yaw; u.arm.userData.pitch.rotation.x = armTilt(u, a.lift); return;
  }
  if (st.needle && d.loaded) {
    // stylus rides the groove
    let r = timeToRadius(engine.pos(d.i), d.duration, recD(d));
    if (d.wob) {   // #260 the off-centre 45 swings the arm in and out once a turn, and the music wows with it
      const ph = stylusAngle(d); r += d.wob * Math.cos(d.recAngle - ph);
      const depth = Math.round(d.wob / Math.max(0.03, r) * 1000) / 1000;
      if (depth !== d.wobSent) { d.wobSent = depth; engine.deck(d.i, 'wobble', depth); engine.deck(d.i, 'wobPh', ph); }
    } else if (d.wobSent) { d.wobSent = 0; engine.deck(d.i, 'wobble', 0); }
    a.yaw = a.targetYaw = armYawForRadius(u.pivot, DECK.spindle, r);
    a.lift = a.targetLift = 0;
  } else {
    if (a.parking) a.targetYaw = restYaw(d);
    const yawDone = Math.abs(a.targetYaw - a.yaw) < 0.002;
    if (!yawDone) {
      // lift first, then swing
      a.lift = Math.min(1, a.lift + dt * 5);
      if (a.lift >= 1) a.yaw += Math.sign(a.targetYaw - a.yaw) * Math.min(Math.abs(a.targetYaw - a.yaw), dt * 1.4);
    } else if (a.wantDown && a.onLand) {
      if (isVReal()) {
        // VReal TonearmView drop physics: gravity acceleration + subtle bounce (restitution 0.5) before settling
        if (dt < 0.05) {
          a.dropVel = (a.dropVel || 0) + 18.0 * dt;
          a.lift -= a.dropVel * dt;
          if (a.lift <= 0) {
            a.lift = 0;
            const b = -a.dropVel * 0.5;
            if (Math.abs(b) > 1.2) { a.dropVel = b; }
            else { a.dropVel = 0; const f = a.onLand; a.onLand = null; a.wantDown = false; f(); }
          }
        }
      } else {
        a.lift = Math.max(0, a.lift - dt * (a.lift > 0.25 ? 3.2 : 1.6));   // #104: ease the last bit onto the vinyl
        if (a.lift <= 0) { const f = a.onLand; a.onLand = null; a.wantDown = false; f(); }
      }
    } else {
      a.lift += (a.targetLift - a.lift) * Math.min(1, dt * 8);
      if (a.parking && yawDone) a.parking = false;
    }
  }
  u.arm.userData.yaw.rotation.y = a.yaw;
  u.arm.userData.pitch.rotation.x = armTilt(u, a.lift);
}

// ------------------------------------------------------------------ SYNC (CLAUDE.md #2, #8, #12)
// #102/#116: the track's BPM = the MP3's ID3 BPM (TBPM); Rekordbox's AverageBpm only when the file has none.
// No beat grid anywhere: a single number per track.
function trackBpm(d) { return d.loaded && d.track ? bpmOf(d.track) : 0; }   // #117: ID3, else tapped, else 0
const LOCK_NUDGE_MAX = 0.08;   // #116: largest temporary speed change while LOCK aligns beats (8 %)
function effBpm(d) { return trackBpm(d) * d.speed * (1 + d.pitch); }

function doSync() {
  const [a, b] = decks;
  const ba = trackBpm(a), bb = trackBpm(b);
  if (!ba || !bb) { flashSync('red'); toast(`LOCK needs a BPM on both decks (no BPM on deck ${!ba && !bb ? 'A or B' : !ba ? 'A' : 'B'}: the MP3 has no BPM tag and Rekordbox has none)`, 2600); return; }
  const target = (effBpm(a) + effBpm(b)) / 2;
  const pa = target / (ba * a.speed) - 1, pb = target / (bb * b.speed) - 1;
  if (Math.abs(pa) > a.range + 1e-6 || Math.abs(pb) > b.range + 1e-6) {
    flashSync('red'); toast(`Meeting point ${target.toFixed(1)} BPM is outside the pitch range of one deck (X2 for \u00b116 %)`); return;
  }
  syncAnim = { t: 0, dur: 0.4, from: [a.pitch, b.pitch], to: [pa, pb], target };
  flashSync('blue');
}
function stepSync(dt) {
  if (!syncAnim) return;
  syncAnim.t += dt;
  const k = Math.min(1, syncAnim.t / syncAnim.dur), e = k * k * (3 - 2 * k);
  for (const d of decks) {
    if (heldPitch.has(d.i)) continue; // DJ is holding that fader: hands off
    setPitch(d, k >= 1 ? syncAnim.to[d.i] : syncAnim.from[d.i] + (syncAnim.to[d.i] - syncAnim.from[d.i]) * e);   // exact target on the last step
  }
  if (k >= 1) {
    const target = syncAnim.target; syncAnim = null;
    // #116 (owner): after meeting halfway, one nudge lines the follower's tapped beats up with the lead's, to the
    // NEAREST beat (not the bar). Needs BEAT 1 tapped on both decks; otherwise tempo only.
    const t0 = decks[0].track, t1 = decks[1].track, a0 = t0 && beat1Of(t0), a1 = t1 && beat1Of(t1);
    if (a0 != null && a1 != null) {
      engine.post({ type: 'phase', lead: lastTouched, beat1: [a0, a1], bpm: [trackBpm(decks[0]), trackBpm(decks[1])], maxE: LOCK_NUDGE_MAX });
      toast(`LOCK ${target.toFixed(2)} BPM · aligning deck ${DECK_NAMES[1 - lastTouched]} to ${DECK_NAMES[lastTouched]}`, 1800);
    } else toast(`LOCK ${target.toFixed(2)} BPM · tempo only, match the beats by ear`, 2200);
  }
}
function flashSync(color) { syncFlash = { t: 0.9, color }; }

engine.on(m => {
  if (m.type === 'phaseDone') {
    if (m.ok) toast(`LOCK: deck ${DECK_NAMES[m.follower]} ${m.offset >= 0 ? 'pushed' : 'held back'} ${Math.abs(m.offset).toFixed(2)} beat over ${m.seconds.toFixed(1)} s`, 2200);
    else toast('LOCK: beats not aligned (both decks must be playing, hands off the follower)', 2600);
  }
});

// ------------------------------------------------------------------ pointer interaction
// One code path for every ray-casting pointer: the mouse, an XR controller ray, or a hand ray.
// p = { ray: THREE.Ray, mouse: bool, x, y (screen, mouse only), shift, space (XR ray Object3D), drag }
const raycaster = new THREE.Raycaster(); raycaster.layers.enable(HIDE_LAYER);   // #154: the decks' instanced parts are picked through their hidden originals
const ndc = new THREE.Vector2();
const activePointers = new Set();
const scratches = new Set();     // active hand-on-record states (mouse, rays, fingers)
const heldPitch = new Set();     // deck indices whose pitch fader is being held
let hoverDeck = null;
let lastKnobClick = { id: null, t: 0 };

// three's raycaster also hits hidden objects: skip anything hidden (the decks' unused 1 m target-lamp glow sprites
// sat invisibly over the mixer and swallowed clicks, found in #84)
const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function castRay(ray, objects) { raycaster.ray.copy(ray); raycaster.near = 0; raycaster.far = 20; return raycaster.intersectObjects(objects, true).filter(h => shown(h.object)); }
function rayPlaneY(ray, y) { return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); }
function mouseRay(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); raycaster.setFromCamera(ndc, camera); return raycaster.ray.clone(); }
function interactive() { return [deckGroups[0], deckGroups[1], mixer, crateRig, ...milks(), neon, cases.caseA.group, ...loose.filter(l => !l.inMilk).map(l => l.rec.group)]; }
// instanced parts (the mixer knobs, #84): a hit on instance i stands for that knob's proxy object
function hitTarget(hit) { const o = hit.object, ids = o.userData.knobIds; return ids && hit.instanceId !== undefined ? mixer.userData.controls[ids[hit.instanceId]] : o; }
function controlOf(o) {
  while (o) { const u = o.userData; if (u && (u.control || u.record || u.crateSleeves || u.crateScreen || u.mixScreen || u.trayScreen || u.tabletCorner || u.tabletBody || u.crateDisc || u.crateCover || u.platterOf || u.lid || u.move || u.resize)) return o; o = o.parent; }
  return null;
}
function isTabletCornerHit(hit, obj) {   // #532 top-right corner L-handle or top-right bezel of the remote tablet
  if (!hit || !obj) return false;
  if (obj.userData.tabletCorner) return true;
  if (obj.userData.tabletBody) { const tl = TABLET.worldToLocal(hit.point.clone()); return tl.x > 0.065 && tl.y > 0.018; }
  return false;
}
function deckGroupOf(o) { while (o) { if (o === deckGroups[0]) return decks[0]; if (o === deckGroups[1]) return decks[1]; o = o.parent; } return null; }
function inCrate(o) { while (o) { if (o === crateRig) return true; o = o.parent; } return false; }

// ---- shared actions (also used by direct hand/controller touch in xr.js) ----
function setMix(id, v) {
  mixVal[id] = clamp(v, id === 'xfader' ? -1 : 0, 1); applyMix(id); updateMixVisual(id);
}
function pressControl(c, src) { // buttons; returns true if handled (src: who pressed, for BEAT 1 long press)
  if (c.deck) {
    const d = deckOf(c.deck);
    { const bu = d.g.userData, b = c.id === 'start' ? bu.start : c.id === 'rpm33' ? bu.b33 : c.id === 'rpm45' ? bu.b45 : c.id === 'x2' ? bu.x2 : null; if (b && b.userData.press) b.userData.press(); }
    if (c.id === 'x2') { setPitchRange(d, d.range > 0.1 ? 0.08 : 0.16); return true; }
    if (c.id === 'start') { setMotor(d, !d.motorOn); return true; }
    if (c.id === 'power') { setPower(d, d.power === false); return true; }
    if (c.id === 'target') { const t = d.g.userData.target; if (!settings.targetLight) { if (t) t.raised = false; toast('TARGET LIGHT is off: turn it on in DJ TOOLS > TURNTABLE FEEL', 2500); return true; } if (t) t.raised = !t.raised; return true; }   // #605
    if (c.id === 'rpm33') { setSpeed(d, 1); return true; }
    if (c.id === 'rpm45') { setSpeed(d, 45 / (100 / 3)); return true; }
    if (c.id === 'arm') { const st = engine.state.decks[d.i]; if (st.needle || d.arm.lift < 0.5) liftNeedle(d, true); else dropNeedleAt(d, 0); return true; }
  } else if (c.mixer) {
    const id = c.id;
    { const b = mixer.userData.controls[id]; if (b && b.userData.press) b.userData.press(); }
    if (id === 'mic') { toggleMic(); return true; }
    if (id === 'looper') { pressLooper(src || 'mouse'); return true; }
    if (id === 'sync') { doSync(); return true; }
    if (id === 'splitcue') { splitCue = !splitCue; engine.setSplitCue(splitCue); toast(splitCue ? 'Split cue: master left ear, cue right ear' : 'Split cue off'); return true; }
    if (id === 'bpmtap') { handleBpmTap(src || 'mouse'); return true; }
    if (id.endsWith('.beat1')) { tapBeat1(decks[id[0] === 'B' ? 1 : 0], src || 'mouse'); return true; }
    if (id === 'acid.cue') { acidCueOn = !acidCueOn; engine.setAcidCue(acidCueOn); toast(acidCueOn ? 'ACID CUE on: TB-03 in the headphones (pre-fader), master unchanged' : 'ACID CUE off', 1600); if (toolsPage === 'acid') drawMixScreen(); return true; }   // Gemini_acid; #607 pre-listen like a deck CUE, never mutes the master
    if (id.endsWith('.cue')) { const i = id[0] === 'A' ? 0 : 1; cueOn[i] = !cueOn[i]; engine.setCue(i, cueOn[i]); return true; }
  }
  return false;
}
// LOOPER (#458, #470 owner): one button, four states, its LED ring shows which.
//   EMPTY (ring off)  press = start sampling the channel(s) with CUE on, taken after TRIM, before EQ / filter (30 s max)
//   REC   (red)       press = stop sampling and loop it at once through those channel(s) of the mixer
//   PLAY  (green)     press = stop the loop, it is kept
//   STOP  (amber blinking, also = ARMED after a slot is loaded)  press = play it again from its IN point
//   Hold 0.8 s in any state = clear (the ring blinks). A full 30 s sample goes into the loop by itself.
// The tablet LOOPER page (DJ TOOLS > LOOPER, or LOOP on the mixer page) edits IN / OUT and keeps 4 slots + banks (#470).
const LOOP_HOLD = 0.8;
const looper = { state: 'empty', mask: [false, false], t0: 0, len: 0, r: 0, data: null, slot: 0, hold: null, clearT: -1e9, bpm: 0 };
const loopSlots = [null, null, null, null];
const loopUI = { sel: 'out', zoom: 1, store: false, del: 0, msg: '', msgT: 0, loaded: null, banks: null, bankDel: '', drag: null };
const LOOP_ZOOMS = [1.0, 0.25, 0.05];   // half window of the close-up view, seconds
function loopSay(s, ms = 3000) { loopUI.msg = s; loopUI.msgT = performance.now() + ms; toast(s, Math.min(ms, 2600)); if (toolsPage === 'looper' || toolsPage === 'loopbanks') drawMixScreen(); }
engine.onLooper = m => {
  if (m.type === 'lpos') { looper.r = m.r; return; }
  if (m.type === 'data') {   // a finished take: keep it for the waveform and the slots
    looper.data = { len: m.len, sr: m.sr, a: 0, b: m.len, mask: m.mask, bufs: m.bufs, src: m.mask[0] && m.mask[1] ? 'A+B' : m.mask[0] ? 'A' : 'B', bpm: looper.bpm, t: Date.now(), name: '' };
    looper.slot = 0; looper.peaks = null; if (toolsPage === 'looper') drawMixScreen(); return;
  }
  if (m.type !== 'looper') return;
  looper.state = m.state; looper.len = m.len || 0;
  if (m.state === 'empty') { if (m.short) loopSay('LOOP: too short, nothing sampled', 1800); }
  else if (m.state === 'play' && looper.recEnding) { looper.recEnding = false; toast(`LOOP ${looper.len.toFixed(2)} s${looper.len >= 29.9 ? ' (30 s full)' : ''}: playing`, 2000); }
  if (toolsPage === 'looper') drawMixScreen();
};
// #607 the synth starts with its own defaults (120 BPM, other delay settings); send it what the page shows, once it exists
engine.onAcidReady = () => {
  const P = { bpm: acidUI.tempo, tuning: acidUI.tuning, cutoff: acidUI.cutoff, resonance: acidUI.reso, envMod: acidUI.envMod, decay: acidUI.decay,
    accent: acidUI.accent, overdrive: acidUI.overdrive, delayTime: acidUI.delayTime, delayFeedback: acidUI.delayFeedback, waveform: acidUI.waveform, transpose: acidUI.transpose };
  for (const k in P) engine.setAcidParam(k, P[k]);
  engine.setAcidTrackMode(acidUI.mode <= 1); engine.setAcidTrack(acidUI.trackIdx); engine.setAcidPattern(acidUI.pattern);
  engine.setAcidVol(mixVal['acid.vol'] ?? 0.8); engine.setAcidCue(acidCueOn);
  if (acidUI.running) engine.setAcidRun(true);
};
// Gemini_acid: connect audio engine worklet step message for TB-03 LED pulse & track bar sync
engine.onAcid = m => {
  if (m.type === 'step') {
    acidUI.step = m.step;
    if (m.pattern !== undefined && m.pattern < 76) acidUI.pattern = m.pattern;   // #619 76.. = the cassette's slots
    if (m.bar !== undefined) acidUI.bar = m.bar;
    acidUI.stepAccent = !!m.accent;
    if (toolsPage === 'acid') drawMixScreen();
  }
};
function pressLooper(src = 'mouse') {   // the mixer button, the tablet transport button: same four steps
  if (!engine.ctx || !engine.looper) return;
  const now = performance.now() / 1000;
  if (src !== 'tablet') looper.hold = { t0: now, seen: now, src, done: false };
  const st = looper.state;
  if (st === 'empty') {
    const mask = [cueOn[0], cueOn[1]];
    if (!mask[0] && !mask[1]) { loopSay('LOOP: switch CUE on for the channel to sample first', 2400); return; }
    const di = mask[0] ? 0 : 1, d = decks[di], rate = Math.abs(engine.state.decks[di].rate) || 0;
    looper.bpm = d && d.track && bpmOf(d.track) && rate > 0.3 ? bpmOf(d.track) * rate : 0;
    looper.mask = mask; looper.t0 = now; looper.state = 'rec'; looper.data = null; looper.slot = 0;
    engine.looperRec(mask);
    toast(`LOOP: sampling ${mask[0] && mask[1] ? 'A + B' : mask[0] ? 'A' : 'B'} (cue, before EQ). Press again to loop it`, 2400);
  } else if (st === 'rec') { looper.recEnding = true; engine.looperPlay(); looper.state = 'play'; }
  else if (st === 'play') { engine.looperStop(); looper.state = 'stop'; }
  else if (st === 'stop') { engine.looperPlay(); looper.state = 'play'; }
  if (toolsPage === 'looper') drawMixScreen();
}
function toggleLooper(src) { pressLooper(src); }   // #458 name kept
// #473 UNDO: the last 20 looper actions. A drag or a quick run of nudges (within 0.8 s) counts as one step.
const LOOP_UNDO_MAX = 20, loopUndo = [];
function undoPush(e) { e.t = performance.now(); loopUndo.push(e); if (loopUndo.length > LOOP_UNDO_MAX) loopUndo.shift(); }
function loopArm(L, slot) {   // put a loop back into the engine, ARMED (amber)
  if (engine.looper) engine.looperLoad(L);
  looper.data = L; looper.slot = slot || 0; looper.state = 'stop'; looper.r = L.a; looper.pkCache = null;
}
async function loopUndoDo() {
  const e = loopUndo.pop(); if (!e) { loopSay('Nothing to undo'); return; }
  if (looper.state === 'rec' && (e.kind === 'clear' || e.kind === 'load')) { loopUndo.push(e); loopSay('Finish the take first'); return; }
  try {
    if (e.kind === 'region') {
      e.L.a = e.a; e.L.b = e.b; if (looper.data === e.L) engine.looperRegion(e.a, e.b);
      const n = loopSlots.indexOf(e.L) + 1; if (n) await loopDb.saveSlotMeta(n, e.L);
      loopUI.vFor = null; loopSay(`UNDO: IN ${fmtLoopT(e.a, e.L.sr)} OUT ${fmtLoopT(e.b, e.L.sr)}`, 2000);
    } else if (e.kind === 'clear') { loopArm(e.L, e.slot); loopSay('UNDO: loop back, ARMED (press LOOP to play)', 2400); }
    else if (e.kind === 'edit') {   // #475 CUT / PASTE: the take (and its slot, if any) back as it was
      if (e.n) { loopSlots[e.n - 1] = e.L; await loopDb.saveSlot(e.n, e.L); }
      if (e.L) { loopArm(e.L, e.n); loopSay(`UNDO: edit undone${e.n ? ', SLOT ' + e.n + ' restored' : ''}, ARMED`, 2400); }
      else { engine.looperClear(); looper.state = 'empty'; looper.data = null; looper.slot = 0; loopSay('UNDO: paste undone', 1800); }
    }
    else if (e.kind === 'load') { if (e.L) { loopArm(e.L, e.slot); loopSay('UNDO: previous loop back, ARMED', 2400); } else { engine.looperClear(); looper.state = 'empty'; looper.data = null; looper.slot = 0; loopSay('UNDO: slot unloaded', 1800); } }
    else if (e.kind === 'slot') {
      loopSlots[e.n - 1] = e.prev; await loopDb.saveSlot(e.n, e.prev);
      if (looper.slot === e.n) looper.slot = looper.data === e.prev ? e.n : 0;
      loopSay(`UNDO: SLOT ${e.n} ${e.prev ? 'restored' : 'empty again'}`, 2000);
    } else if (e.kind === 'slots') {
      for (let i = 0; i < loopDb.SLOTS; i++) { loopSlots[i] = e.prev[i]; await loopDb.saveSlot(i + 1, e.prev[i]); }
      looper.slot = 0; loopSay('UNDO: the 4 slots are back as before the bank load', 2400);
    } else if (e.kind === 'bank') {
      await loopDb.saveBank(e.name, e.slots); if (toolsPage === 'loopbanks') loopUI.banks = await loopDb.listBanks();
      loopSay(`UNDO: bank "${e.name}" restored`, 2400);
    }
  } catch (err) { loopSay('Undo failed: ' + err.message, 4000); }
  drawMixScreen();
}
// #474 CUT / COPY / PASTE on the current loop (sample-editor style). The clipboard is the IN..OUT audio of each channel the
// loop holds. CUT takes that part out of the take, PASTE inserts the clipboard at the selected marker (IN or OUT) and widens
// IN..OUT to take it in (COPY + PASTE at OUT = the loop doubled). A new take object is made each time, so a stored slot
// is never changed until STORE; UNDO puts the previous take back (ARMED). Takes stay within 30 s.
const loopClip = { bufs: null, len: 0, sr: 0 };
function loopSliceBufs(L, a, b) { return L.bufs.map(c => c ? [c[0].slice(a, b), c[1].slice(a, b)] : null); }
function loopReplace(N, msg) {   // put an edited take in place of the current one, keep it playing if it was.
  // #475 across slots: a take loaded from a slot is edited IN that slot (saved at once); UNDO puts the slot back too.
  const was = looper.state, old = looper.data, sl = looper.slot, n = sl && (old ? loopSlots[sl - 1] === old : !loopSlots[sl - 1]) ? sl : 0;
  undoPush({ kind: 'edit', L: old, n });
  if (engine.looper) engine.looperLoad(N);
  looper.data = N; looper.slot = n; looper.state = 'stop'; looper.r = N.a; looper.pkCache = null;
  if (n) { N.name = (old && old.name) || `LOOP ${n}`; loopSlots[n - 1] = N; loopDb.saveSlot(n, N).catch(e => loopSay('Saving the slot failed: ' + e.message, 4000)); }
  if (was === 'play') { engine.looperPlay(); looper.state = 'play'; }
  loopSay(n ? `${msg} · SLOT ${n} saved` : msg, 2400); drawMixScreen();
}
function loopCopy(cut) {
  const L = looper.data; if (!L || looper.state === 'rec') return;
  loopClip.from = looper.slot;
  loopClip.bufs = loopSliceBufs(L, L.a, L.b); loopClip.len = L.b - L.a; loopClip.sr = L.sr; loopClip.src = L.src; loopClip.bpm = L.bpm;
  if (!cut) { loopSay(`COPIED ${(loopClip.len / L.sr).toFixed(3)} S${looper.slot ? ' from SLOT ' + looper.slot : ''}. Tap another slot, then PASTE`, 2400); drawMixScreen(); return; }
  const rest = L.len - loopClip.len;
  if (rest < L.sr * 0.25) { loopSay('CUT would leave almost nothing: use COPY, or CLEAR the loop'); return; }
  const bufs = L.bufs.map(c => { if (!c) return null; const o = [new Float32Array(rest), new Float32Array(rest)]; for (let k = 0; k < 2; k++) { o[k].set(c[k].subarray(0, L.a)); o[k].set(c[k].subarray(L.b), L.a); } return o; });
  const p = Math.min(L.a, rest - 1);
  loopReplace({ ...L, bufs, len: rest, a: 0, b: rest, t: Date.now(), name: '' }, `CUT ${(loopClip.len / L.sr).toFixed(3)} S (cut point at ${(p / L.sr).toFixed(3)} S)`);
}
function loopPaste() {
  if (!loopClip.bufs || looper.state === 'rec') return;
  const L = looper.data, C = loopClip;
  if (!L) {   // nothing loaded: the clipboard becomes the loop
    const bufs = C.bufs.map(c => c ? [c[0].slice(), c[1].slice()] : null);
    loopReplace({ len: C.len, sr: C.sr, a: 0, b: C.len, mask: bufs.map(Boolean), bufs, src: C.src, bpm: C.bpm, t: Date.now(), name: '' }, 'PASTED as a new loop, ARMED');
    return;
  }
  const max = Math.round(30 * L.sr), n = Math.min(C.len, max - L.len);
  if (n < L.sr * 0.01) { loopSay('PASTE: the take would pass 30 s'); return; }
  const at = loopUI.sel === 'in' ? L.a : L.b, len = L.len + n;
  const bufs = [0, 1].map(k => {
    const t = L.bufs[k], c = C.bufs[k]; if (!t && !c) return null;
    const o = [new Float32Array(len), new Float32Array(len)];
    for (let ch = 0; ch < 2; ch++) { if (t) { o[ch].set(t[ch].subarray(0, at)); o[ch].set(t[ch].subarray(at), at + n); } if (c) o[ch].set(c[ch].subarray(0, n), at); }
    return o;
  });
  loopReplace({ ...L, bufs, mask: bufs.map(Boolean), len, a: L.a, b: L.b + n, t: Date.now(), name: '', src: bufs[0] && bufs[1] ? 'A+B' : bufs[0] ? 'A' : 'B' },
    `PASTED ${(n / L.sr).toFixed(3)} S at ${loopUI.sel.toUpperCase()}${n < C.len ? ' (cut short at 30 s)' : ''}`);
}
async function loopDeleteBank(name) {   // keeps the bank's audio in memory so UNDO can write it back
  try { const slots = await loopDb.loadBank(name, engine.ctx ? engine.ctx.sampleRate : 48000); await loopDb.deleteBank(name); undoPush({ kind: 'bank', name, slots }); loopUI.banks = await loopDb.listBanks(); loopSay(`Bank "${name}" deleted (UNDO brings it back)`, 2400); }
  catch (e) { loopSay('Delete failed: ' + e.message, 4000); }
}
function clearLooper() {
  if (looper.data && looper.state !== 'rec') undoPush({ kind: 'clear', L: looper.data, slot: looper.slot });
  engine.looperClear(); looper.state = 'empty'; looper.data = null; looper.slot = 0; looper.clearT = performance.now() / 1000;
  loopSay('LOOP cleared (the slots keep theirs)', 1800);
}
function holdLooper(src) { const h = looper.hold; if (h && h.src === src) h.seen = performance.now() / 1000; }
function releaseLooper(src) { if (looper.hold && looper.hold.src === src) looper.hold = null; }
function stepLooper() {
  const h = looper.hold; if (!h || h.done) return;
  const now = performance.now() / 1000;
  if (h.src !== 'mouse' && now - h.seen > 0.15) { looper.hold = null; return; }   // lost contact (tracking gap): no clear
  if (now - h.t0 >= LOOP_HOLD) { h.done = true; clearLooper(); }
}
function loopRegion(a, b) {   // in / out in samples; a loaded slot keeps its new points
  const L = looper.data; if (!L) return;
  const minLen = Math.round(0.01 * L.sr);
  a = Math.round(clamp(a, 0, L.len - minLen)); b = Math.round(clamp(b, a + minLen, L.len));
  if (a === L.a && b === L.b) return;
  { const top = loopUndo[loopUndo.length - 1], now = performance.now();   // #473 one undo step per gesture
    if (top && top.kind === 'region' && top.L === L && now - top.t < 800) top.t = now; else undoPush({ kind: 'region', L, a: L.a, b: L.b }); }
  L.a = a; L.b = b; engine.looperRegion(a, b);
  if (looper.slot) { clearTimeout(loopRegion.t); const n = looper.slot; loopRegion.t = setTimeout(() => loopDb.saveSlotMeta(n, loopSlots[n - 1]).catch(e => console.warn(e)), 800); }
}
function loopNudge(ms) {
  const L = looper.data; if (!L) return; const d = Math.round(ms * L.sr / 1000);
  if (loopUI.sel === 'in') loopRegion(L.a + d, L.b); else loopRegion(L.a, L.b + d);
  drawMixScreen();
}
// #500 FIX LOOP: one touch. Rough IN / OUT in, a loop that repeats with no timing wobble out. (1) IN snaps to the nearest drum hit (within 50 ms),
// (2) the length becomes a whole number of beats (whole bars from 4 up) at the loop's pitched BPM, or at a tempo found from the audio when the deck had none,
// (3) the last 4 ms before OUT are crossfaded with the audio just before IN, so the wrap has no click. Works on the loop's own audio once; UNDO puts it back.
function loopFix() {
  const L = looper.data; if (!L || looper.state === 'rec') return;
  const sr = L.sr, len = L.len, H = 128, nF = Math.floor(len / H);
  if (nF < 16) { loopSay('FIX: the loop is too short'); return; }
  const mono = new Float32Array(len);
  for (const c of L.bufs) if (c) for (let i = 0; i < len; i++) mono[i] += c[0][i] + c[1][i];
  const e = new Float32Array(nF);   // level of the change in the sound, per 128 samples; its rises are the drum hits
  for (let f = 0; f < nF; f++) { let s = 0; for (let i = f * H + 1; i < (f + 1) * H; i++) { const d = mono[i] - mono[i - 1]; s += d * d; } e[f] = Math.sqrt(s / H); }
  const flux = new Float32Array(nF); for (let f = 1; f < nF; f++) flux[f] = Math.max(0, e[f] - e[f - 1]);
  // (1) IN onto the nearest hit
  const win = Math.round(0.05 * sr / H), fa = Math.round(L.a / H); let bf = -1, bv = 0; const near = [];
  for (let f = Math.max(1, fa - win); f <= Math.min(nF - 1, fa + win); f++) { near.push(flux[f]); if (flux[f] > bv) { bv = flux[f]; bf = f; } }
  near.sort((x, y) => x - y); const med = near.length ? near[near.length >> 1] : 0;
  let a = L.a, moved = false;
  if (bf > 0 && bv > 3 * med + 1e-4) {
    let mx = 0; for (let i = bf * H; i < (bf + 1) * H; i++) mx = Math.max(mx, Math.abs(mono[i] - mono[i - 1]));
    let i = Math.max(1, (bf - 1) * H); while (i < (bf + 1) * H && Math.abs(mono[i] - mono[i - 1]) < 0.25 * mx) i++;   // first sample of the attack
    a = Math.min(i, len - 1); moved = true;
  }
  // (2) length: whole beats at the loop's tempo
  let bpm = L.bpm > 40 && L.bpm < 260 ? L.bpm : 0, src = 'DECK';
  if (!bpm) {   // no BPM on the deck: look for the repeat in the hits themselves
    const fb = Math.floor(a / H), fe = Math.floor(L.b / H); let best = 0, bl = 0;
    const lo = Math.round(60 / 200 * sr / H), hi = Math.round(60 / 60 * sr / H);
    let r0 = 0; for (let f = fb; f < fe; f++) r0 += flux[f] * flux[f];
    for (let lag = lo; lag <= hi && fb + lag < fe; lag++) { let s = 0; for (let f = fb; f + lag < fe; f++) s += flux[f] * flux[f + lag]; const r = r0 > 0 ? s / r0 : 0; if (r > best) { best = r; bl = lag; } }
    if (best > 0.2 && bl) { bpm = 60 * sr / (bl * H); src = 'AUDIO'; }
  }
  let b = L.b, nBeats = 0;
  if (bpm) {
    const beat = sr * 60 / bpm; nBeats = Math.max(1, Math.round((L.b - a) / beat)); if (nBeats >= 6) nBeats = Math.max(4, Math.round(nBeats / 4) * 4);
    while (nBeats > 1 && a + nBeats * beat > len) nBeats -= nBeats > 4 ? 4 : 1;
    b = Math.round(a + nBeats * beat); if (b > len) { loopSay('FIX: not enough audio after IN for one beat'); return; }
  }
  // (3) the seam: the tail fades into what came just before IN, so the wrap has no click
  const x = Math.min(Math.round(0.004 * sr), a, b - a - 1);
  const bufs = L.bufs.map(c => c ? [c[0].slice(), c[1].slice()] : null);
  if (x > 8) for (const c of bufs) if (c) for (let k = 0; k < 2; k++) { const t = c[k]; for (let i = 0; i < x; i++) { const w = (i + 0.5) / x * Math.PI / 2; t[b - x + i] = t[b - x + i] * Math.cos(w) + t[a - x + i] * Math.sin(w); } }
  const dMs = Math.round((a - L.a) * 1000 / sr);
  loopReplace({ ...L, bufs, a, b, t: Date.now(), name: L.name || '' },
    `FIX LOOP: ${nBeats ? nBeats + ' BEATS' : 'seam only (no tempo found)'} = ${((b - a) / sr).toFixed(3)} S${bpm ? ' at ' + bpm.toFixed(1) + ' BPM (' + src + ')' : ''}, IN ${moved ? (dMs >= 0 ? '+' : '') + dMs + ' MS onto a hit' : 'kept'}`);
}
function ensureLoopSlots() {
  if (loopUI.loaded || !engine.ctx) return loopUI.loaded;
  loopUI.loaded = loopDb.readSlots(engine.ctx.sampleRate).then(s => { s.forEach((x, i) => { if (!loopSlots[i]) loopSlots[i] = x; }); drawMixScreen(); })
    .catch(e => { console.warn('loop slots', e); loopUI.msg = 'Could not read the saved slots'; });
  return loopUI.loaded;
}
function loopSlotTap(n) {
  if (loopUI.del) { const d = loopUI.del; loopUI.del = 0; if (d === n) { undoPush({ kind: 'slot', n, prev: loopSlots[n - 1] }); loopSlots[n - 1] = null; if (looper.slot === n) looper.slot = 0; loopDb.saveSlot(n, null).catch(() => {}); loopSay(`SLOT ${n} emptied`); } drawMixScreen(); return; }
  if (looper.state === 'rec') { loopSay('Finish the take first (press LOOP)'); return; }
  const S = loopSlots[n - 1];
  if (!S && !loopUI.store) {   // #475 an empty slot: select it as the target (PASTE fills it; STORE then this slot stores the whole loop)
    if (looper.data) undoPush({ kind: 'load', L: looper.data, slot: looper.slot });
    engine.looperClear(); looper.state = 'empty'; looper.data = null; looper.slot = n;
    loopSay(`SLOT ${n} selected (empty).${loopClip.bufs ? ' PASTE puts the copied audio here' : ' COPY from another slot, then PASTE here'}`, 2600); drawMixScreen(); return;
  }
  if (loopUI.store) {   // STORE mode: the current loop goes in
    loopUI.store = false;
    if (!looper.data) { loopSay('Nothing to store: record a loop first'); return; }
    const C = { ...looper.data, name: `LOOP ${n}`, t: Date.now() };
    undoPush({ kind: 'slot', n, prev: S || null });
    loopSlots[n - 1] = C; looper.data = C; looper.slot = n;
    loopSay(`Stored in SLOT ${n}, saving…`, 1500);
    loopDb.saveSlot(n, C).then(() => loopSay(`SLOT ${n} saved on this headset`, 1800)).catch(e => loopSay('Saving failed: ' + e.message, 4000));
    return;
  }
  if (looper.data !== S) undoPush({ kind: 'load', L: looper.data, slot: looper.slot });
  if (engine.looper) engine.looperLoad(S);   // the worklet answers state 'stop' = ARMED (amber blinking on the mixer)
  looper.data = S; looper.slot = n; looper.peaks = null; looper.state = 'stop'; looper.r = S.a;
  loopSay(`SLOT ${n} loaded, armed: press LOOP to play`, 2000);
}
async function loopSaveBank(name) {
  if (!loopSlots.some(Boolean)) { loopSay('All 4 slots are empty: nothing to save'); return; }
  try { loopSay('Saving bank…', 8000); const nm = await loopDb.saveBank(name, loopSlots); loopSay(`Bank "${nm}" saved`, 2500); }
  catch (e) { loopSay('Saving the bank failed: ' + e.message, 4000); }
}
async function loopOpenBanks() { loopUI.banks = null; loopUI.bankDel = ''; setTools('loopbanks'); try { loopUI.banks = await loopDb.listBanks(); } catch (e) { loopUI.banks = []; loopUI.msg = e.message; } drawMixScreen(); }
async function loopLoadBank(name) {
  if (!engine.ctx) return;
  try {
    loopSay(`Loading "${name}"…`, 8000);
    const s = await loopDb.loadBank(name, engine.ctx.sampleRate);
    undoPush({ kind: 'slots', prev: loopSlots.slice() });
    for (let i = 0; i < loopDb.SLOTS; i++) { loopSlots[i] = s[i]; await loopDb.saveSlot(i + 1, s[i]); }
    if (looper.slot) looper.slot = 0;
    setTools('looper'); loopSay(`Bank "${name}" in the 4 slots (${s.filter(Boolean).length} loops). Tap a slot to arm it`, 2600);
  } catch (e) { loopSay('Loading the bank failed: ' + e.message, 4000); }
}
// gemini_neon 2026-11-19: SIDE B -> LOOPER: cycles turntables checking for Side B facing up; clears 4 slots and loads 1 Loop + first 3 VOX routed to that deck's looper channel
let sideBLastDeck = -1, sideBLastTrackId = '', sideBBusy = false;
const sideBDecodeCache = new Map();
function detectSideBBandsFromAudio(ab) {
  const sr = ab.sampleRate, ch0 = ab.getChannelData(0), ch1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : ch0;
  const win = Math.max(1, Math.round(sr * 0.05)), nW = Math.floor(ch0.length / win), thr = 0.002;
  const segs = []; let inSeg = false, s0 = 0, sil = 0;
  for (let w = 0; w < nW; w++) {
    let e = 0; const st = w * win, en = Math.min(ch0.length, st + win);
    for (let i = st; i < en; i += 4) { const v = (ch0[i] + ch1[i]) * 0.5; e += v * v; }
    const rms = Math.sqrt(e / Math.max(1, (en - st) / 4));
    if (rms >= thr) { if (!inSeg) { inSeg = true; s0 = w; } sil = 0; }
    else if (inSeg) { if (++sil >= 30) { segs.push([s0 * 0.05, (w - sil + 1) * 0.05]); inSeg = false; sil = 0; } }
  }
  if (inSeg) segs.push([s0 * 0.05, ab.duration]);
  return segs.filter(([a, b]) => b - a >= 0.25).map(([a, b], i) => {
    const dur = b - a, kind = dur >= 10 ? 'loop' : 'vocal';
    return { code: `B${i + 1}`, kind, label: kind === 'loop' ? `LOOP ${i + 1}` : `VOX ${i + 1}`, start_sec: a, duration_sec: dur };
  });
}
function hasSideBOnPlatter(d) { return !!(d && d.record && d.side === 'B' && d.track && !d.track.missing); }
async function loopLoadSideB() {
  if (!engine.ctx || sideBBusy) return;
  if (looper.state === 'rec') { loopSay('Finish the take first (press LOOP)'); return; }
  // Cycle to the next turntable first; if only one turntable has Side B up, pick it on first press (or if its record changed)
  let target = null;
  if (sideBLastDeck < 0) {
    target = decks.find(hasSideBOnPlatter) || null;
  } else {
    const next = decks[(sideBLastDeck + 1) % decks.length];
    const cur = decks[sideBLastDeck];
    if (hasSideBOnPlatter(next)) target = next;
    else if (hasSideBOnPlatter(cur) && cur.track.id !== sideBLastTrackId) target = cur;
  }
  if (!target) {
    const nextName = sideBLastDeck >= 0 ? decks[(sideBLastDeck + 1) % decks.length].name : 'A/B';
    loopSay(sideBLastDeck >= 0 ? `Deck ${nextName}: no Side B facing up` : 'No Side B facing up on Deck A or B', 2000);
    drawMixScreen();
    return;
  }
  sideBBusy = true;
  try {
    const t = target.track, ch = target.i, sr = engine.ctx.sampleRate;
    loopSay(`Loading Side B (Deck ${target.name})…`, 8000);
    const data = await fetchSide(t);
    if (!data || !data.bytes) throw new Error('could not read Side B audio');
    const tag = readID3(data.bytes);
    let ab = sideBDecodeCache.get(t.id);
    if (!ab || ab.sampleRate !== sr) {
      ab = await engine.ctx.decodeAudioData(data.bytes.slice(0));
      if (sideBDecodeCache.size >= 4) sideBDecodeCache.delete(sideBDecodeCache.keys().next().value);
      sideBDecodeCache.set(t.id, ab);
    }
    let bands = tag.sideb && Array.isArray(tag.sideb.bands) && tag.sideb.bands.length ? tag.sideb.bands : null;
    if (!bands && t.cues && t.cues.length) {
      const cs = t.cues.slice().sort((x, y) => x.time - y.time);
      bands = cs.map((c, i) => {
        const end = i + 1 < cs.length ? Math.max(c.time + 0.3, cs[i + 1].time - 3.0) : ab.duration;
        const kind = /^vox\b|vocal/i.test(c.name) ? 'vocal' : 'loop';
        return { code: `B${i + 1}`, kind, label: c.name || `B${i + 1}`, start_sec: c.time, duration_sec: end - c.time };
      });
    }
    if (!bands || !bands.length) bands = detectSideBBandsFromAudio(ab);
    const loops = bands.filter(b => b.kind === 'loop');
    const voxes = bands.filter(b => b.kind === 'vocal');
    const picks = [loops[0] || null, voxes[0] || null, voxes[1] || null, voxes[2] || null];
    if (!picks.some(Boolean)) { loopSay(`Deck ${target.name} Side B: no loops or VOX found`, 2500); return; }
    const maxSamp = Math.round(29.9 * sr), bpm = (tag.sideb && tag.sideb.bpm) || bpmOf(t) || 0;
    const ch0 = ab.getChannelData(0), ch1 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : ch0;
    const nextSlots = picks.map(b => {
      if (!b) return null;
      const start = Math.max(0, Number(b.start_sec) || 0);
      let dur = Number(b.duration_sec) || 0;
      if (b.kind === 'loop') {
        if (b.single_cycle_sec && b.single_cycle_sec > 0.25) dur = Number(b.single_cycle_sec);
        else if (dur > 28) dur = dur / 4;
      }
      const s0 = Math.max(0, Math.min(ch0.length - 1, Math.round(start * sr)));
      const s1 = Math.max(s0 + 64, Math.min(ch0.length, s0 + Math.min(maxSamp, Math.round(Math.max(0.25, dur) * sr))));
      const L = ch0.slice(s0, s1), R = ch1.slice(s0, s1);
      const bufs = [null, null]; bufs[ch] = [L, R];
      return { len: L.length, sr, a: 0, b: L.length, mask: [ch === 0, ch === 1], bufs, src: target.name, bpm, t: Date.now(), name: b.label || '' };
    });
    undoPush({ kind: 'slots', prev: loopSlots.slice() });
    for (let i = 0; i < loopDb.SLOTS; i++) { loopSlots[i] = nextSlots[i]; await loopDb.saveSlot(i + 1, nextSlots[i]); }
    const firstIdx = nextSlots.findIndex(Boolean);
    if (firstIdx >= 0) {
      const S = nextSlots[firstIdx];
      if (engine.looper) engine.looperLoad(S);
      looper.data = S; looper.slot = firstIdx + 1; looper.peaks = null; looper.state = 'stop'; looper.r = S.a;
    } else {
      if (engine.looper) engine.looperClear();
      looper.data = null; looper.slot = 0; looper.state = 'empty';
    }
    sideBLastDeck = target.i; sideBLastTrackId = t.id;
    const filled = nextSlots.filter(Boolean).length;
    loopSay(`SIDE B Deck ${target.name}: ${t.title} (${filled} slots armed)`, 2600);
    drawMixScreen();
  } catch (e) {
    console.warn('sideb looper', e);
    loopSay('SIDE B load failed: ' + e.message, 4000);
  } finally {
    sideBBusy = false;
  }
}
// microphone (CLAUDE.md #60): first press asks for the mic (if not already allowed on the start screen)
let micOn = false, micBusy = false;
async function toggleMic() {
  if (!engine.ctx || micBusy) return;
  if (micOn) { micOn = false; engine.setMicOn(false); toast('Mic off'); return; }
  // #113 Mic route 'quest' (default): the app never opens the mic. The voice reaches the recording / stream
  // through the Quest recorder's own mic ("Include mic audio") or BeamXR's mic, so no delayed copy of it
  // is played into the headphones (= no echo). MIC then only does the talkover duck.
  if (settings.micRoute !== 'app') {
    if (engine.mic) engine.micClose();
    micOn = true; engine.setMicOn(true);
    const d = engine.micDuckDb();
    toast(d < 0 ? `Talkover: music ${d.toFixed(0)} dB` : 'Talkover on. Turn LEVEL · DUCK right to duck the music', 2500);
    return;
  }
  micBusy = true;
  try {
    await engine.micOpen({ deviceId: settings.micDevice || undefined, echo: settings.micEcho !== false });
    const rt = engine.micRoundTripMs();
    micOn = true; engine.setMicOn(true); toast('Mic live: ' + engine.mic.label + (rt ? ` · you hear yourself ~${rt} ms late` : ''), 3500);
  } catch (e) { toast('Microphone: ' + (e.name === 'NotAllowedError' ? 'permission denied' : e.name === 'OverconstrainedError' ? 'that mic is not connected' : e.message), 3500); }
  micBusy = false;
}
function dirroLbl() { return dirro && dirro.on ? (dirro.state === 'live' ? `DIRROGRAM · ${dirro.fans}` : 'DIRROGRAM …') : 'DIRROGRAM'; }   // #427
// #427 the loudest playing deck's track and its tempo at the deck's speed (pitch included), for the Dirrogram phones
function dirroNow() {
  const on = decks.filter(d => d.track && engine.state.decks[d.i] && engine.state.decks[d.i].needle && Math.abs(engine.state.decks[d.i].rate) > 0.2);
  const loud = d => (mixVal[(d.i ? 'B' : 'A') + '.fader'] || 0) * (d.i ? Math.min(1, 1 + mixVal.xfader) : Math.min(1, 1 - mixVal.xfader));
  on.sort((a, b) => loud(a) - loud(b)); const top = on[on.length - 1]; if (!top) return { a: '', bpm: 0 };
  const t = top.track; let bpm = 0; try { bpm = bpmOf(t) * Math.abs(engine.state.decks[top.i].rate); } catch (e) {}
  return { a: (t.artist ? t.artist + ' – ' : '') + (t.title || t.name || ''), bpm };
}
// #427 a QR code on the tablet: white plate, 4-module quiet zone, whole-pixel modules (made once per text)
const qrCache = { text: '', n: 0, mods: null };
function drawQr(g, text, x, y, size) {
  if (qrCache.text !== text) { const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), mods = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) mods.push(r, c); Object.assign(qrCache, { text, n, mods }); }
  const n = qrCache.n, px = Math.floor(size / (n + 8)), sz = px * (n + 8), ox = x + Math.floor((size - sz) / 2), oy = y + Math.floor((size - sz) / 2);
  g.fillStyle = '#fff'; g.fillRect(ox, oy, sz, sz); g.fillStyle = '#000';
  for (let i = 0; i < qrCache.mods.length; i += 2) g.fillRect(ox + (qrCache.mods[i + 1] + 4) * px, oy + (qrCache.mods[i] + 4) * px, px, px);
}
// #463 CREATE CARD (DIRROGRAM page): a 1920 x 1080 PNG, "SEND DIRROGRAMS NOW", the room's QR and its short link, saved
// into VISUALS > IMAGES on this headset (one file per room, made again = replaced) to put up on the LED wall
let dirroCardBusy = false;
async function makeDirroCard() {
  if (dirroCardBusy) return; dirroCardBusy = true;
  try {
    const url = fanUrl(), room = roomKey(), W = 1920, H = 1080;
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
    const gr = g.createRadialGradient(640, 500, 60, 760, 540, 1400); gr.addColorStop(0, '#1b2233'); gr.addColorStop(1, '#05070c');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // the QR on the right: white plate, 4-module quiet zone, whole-pixel modules
    const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(), px = Math.floor(760 / (n + 8)), S = px * (n + 8), qx = W - 110 - S, qy = 120;
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect ? g.roundRect(qx - 10, qy - 10, S + 20, S + 20, 24) : g.rect(qx - 10, qy - 10, S + 20, S + 20); g.fill();
    g.fillStyle = '#000000'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(qx + (k + 4) * px, qy + (r + 4) * px, px, px);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#39e6ff';
    const short = url.replace(/^https?:\/\//, ''); let fs = 64; g.font = `800 ${fs}px system-ui,sans-serif`; while (fs > 28 && g.measureText(short).width > S + 40) g.font = `800 ${--fs}px system-ui,sans-serif`;
    g.fillText(short, qx + S / 2, qy + S + 70);
    // the call on the left
    const lw = qx - 110 - 120, fit = (t, size, weight) => { let k = size; g.font = `${weight} ${k}px system-ui,sans-serif`; while (k > 40 && g.measureText(t).width > lw) g.font = `${weight} ${--k}px system-ui,sans-serif`; };
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    fit('SEND', 190, 900); g.fillStyle = '#ffffff'; g.fillText('SEND', 110, 330);
    fit('DIRROGRAMS', 190, 900); g.fillStyle = '#ff2bd6'; g.fillText('DIRROGRAMS', 110, 530);
    fit('NOW', 190, 900); g.fillStyle = '#ffffff'; g.fillText('NOW', 110, 730);
    g.fillStyle = '#dfe6f2'; fit('Point your phone camera at the code. No app.', 46, 600); g.fillText('Point your phone camera at the code. No app.', 110, 850);
    g.fillStyle = '#8c96a8'; g.font = '600 38px system-ui,sans-serif'; g.fillText('DirroDJ  ·  room ' + room, 110, 930);
    const blob = await new Promise(r => c.toBlob(r, 'image/png')); if (!blob) throw new Error('no picture');
    const name = await media.importFile('Images', new File([blob], `Dirrogram card ${room}.png`, { type: 'image/png' }));
    if (videoPage && vpFolder === 'Images') vpLoad();
    toast(`Card saved: VISUALS > IMAGES > ${name}`, 3500);
  } catch (e) { console.warn('dirrogram card', e); toast('Could not make the card: ' + (e.message || e), 3000); }
  dirroCardBusy = false;
}
function micLevel() {
  const m = engine.mic; if (!m || !micOn) return 0;
  m.meter.getFloatTimeDomainData(m.meterBuf); let p = 0; for (const x of m.meterBuf) { const a = Math.abs(x); if (a > p) p = a; } return p;
}
// #793 Real-time speech formant bands (low/mid/high) for ARKit viseme lip-sync on MetaPerson / RPM avatars
const _micVisOut = { rms: 0, lo: 0, mid: 0, hi: 0 };
function micVisemes() {
  const m = engine.mic;
  if (!m || !micOn) { _micVisOut.rms = _micVisOut.lo = _micVisOut.mid = _micVisOut.hi = _micVisOut.nasal = 0; _micVisOut.v15 = null; return _micVisOut; }
  // Gemini_NEON #852 Prefer on-Quest pre-pitch MFCC 15-viseme AudioWorklet when ready (0% CPU when silent)
  if (engine.lipsync && engine.lipsync.ready) {
    _micVisOut.rms = engine.lipsync.rms;
    _micVisOut.v15 = engine.lipsync.vis;
    return _micVisOut;
  }
  _micVisOut.v15 = null;
  const A = m.vmeter || m.meter, AB = m.vmeterBuf || m.meterBuf;   // #833 pre-pitch tap
  A.getFloatTimeDomainData(AB);
  let sum2 = 0;
  for (let i = 0; i < AB.length; i++) { const x = AB[i]; sum2 += x * x; }
  _micVisOut.rms = Math.sqrt(sum2 / AB.length) * 2.2;
  const nBins = A.frequencyBinCount;
  if (!m.freqBuf || m.freqBuf.length !== nBins) m.freqBuf = new Uint8Array(nBins);
  A.getByteFrequencyData(m.freqBuf);
  const binHz = ((engine.ctx && engine.ctx.sampleRate) || 48000) / A.fftSize;
  const avg = (hz0, hz1) => {
    const a = Math.max(1, Math.floor(hz0 / binHz)), b = Math.min(nBins - 1, Math.ceil(hz1 / binHz));
    let s = 0; for (let i = a; i <= b; i++) s += m.freqBuf[i];
    return b >= a ? s / ((b - a + 1) * 255) : 0;
  };
  // #831 the bytes are dB, so the three bands always came out near a third each and only the mouth OPEN moved. Now:
  // linear band level, divided by that band's own running average while speaking, then sharpened, so each sound's
  // difference from this voice's average decides round (low) / wide (mid) / fricative (high).
  if (A.smoothingTimeConstant !== 0.35) A.smoothingTimeConstant = 0.35;
  const dbMin = A.minDecibels, dbR = A.maxDecibels - dbMin;
  const lin = (hz0, hz1) => {
    const a = Math.max(1, Math.floor(hz0 / binHz)), b = Math.min(nBins - 1, Math.ceil(hz1 / binHz));
    let s = 0; for (let i = a; i <= b; i++) s += Math.pow(10, (dbMin + m.freqBuf[i] / 255 * dbR) / 20);
    return b >= a ? s / (b - a + 1) : 0;
  };
  const B = [lin(180, 900), lin(900, 3000), lin(3000, 7500)], M = _micVisOut._m || (_micVisOut._m = B.map(v => v || 1e-4));
  if (_micVisOut.rms > 0.03) for (let i = 0; i < 3; i++) M[i] += (B[i] - M[i]) * 0.01;   // ~3 s average, only while speaking
  const R = B.map((v, i) => Math.pow(v / (M[i] + 1e-6), 1.6));
  _micVisOut.lo = R[0]; _micVisOut.mid = R[1]; _micVisOut.hi = R[2];
  // #836 'Mmm' (a hum through the nose): nearly all the energy below ~450 Hz and very little from 450 to 1500 Hz
  // (vowels, even OO, keep a second formant there). nasal 0..1, eased; drives closed, pressed lips.
  const hr = lin(180, 450) / (lin(450, 1500) + 1e-6), nt = _micVisOut.rms > 0.02 ? Math.min(1, Math.max(0, (hr - 3.5) / 4)) : 0;
  _micVisOut.nasal = (_micVisOut.nasal || 0) + (nt - (_micVisOut.nasal || 0)) * 0.35;
  return _micVisOut;
}
function crateScreenPress(uv) {
  const c = crateScreen.canvas; const px = uv.x * c.width, py = (1 - uv.y) * c.height;
  const inR = b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
  if (crateDel && py < SB.y + SB.h) crateDel = null;   // #226
  if (py < CS.head) { if (search.results) exitSearch(); else cratePlaylist(px < c.width / 2 ? -1 : 1); return; }
  if (py < SB.y + SB.h) {
    const b = search.btns.find(inR); if (!b) return;
    if (plMode()) { crateSearchRowPl(b); return; }   // #392
    if (b.id === 'pl') plOpen();   // #392
    else if (b.id === 'mic') openNativeKeyboard();
    else if (b.id === 'milk') { spawnMilk(); drawCrateScreen(); }
    else if (b.id === 's45') crate45s();
    else if (b.id === 'clear') exitSearch();
    else if (b.id === 'kb') { search.kb = !search.kb; drawCrateScreen(); }
    else { search.kb = true; drawCrateScreen(); }
    return;
  }
  const R = crateScreen.rows;
  if (py >= R.kbY) { const key = search.keys.find(inR); if (key) kbKey(key.k); return; }
  const k = Math.floor((py - R.y0) / R.RH);
  if (crateDel) {   // #226 delete offer open: the red DELETE button deletes, any other tap closes the offer
    const r = crateDel; crateDel = null;
    if (k >= 0 && k < R.ROWS && currentList()[R.start + k] === r && px >= c.width - CDEL_W - 12) deleteStamped(r);
    else drawCrateScreen();
    return;
  }
  if (plMode() && plUI.view === 'sets') {   // #392 SETS: load, or ✕ twice to delete
    const st = k >= 0 && k < R.ROWS ? plSaved[plUI.setsStart + k] : null; if (!st) return;
    if (px >= c.width - 140) { if (plUI.delArm === st.id) plDeleteSet(st); else { plUI.delArm = st.id; drawCrateScreen(); } }
    else plLoadSet(st);
    return;
  }
  if (plUI.delArm) plUI.delArm = null;
  if (k >= 0 && k < R.ROWS && px < 70 && !CAMERA_ROLE) { const r = currentList()[R.start + k]; if (r) { plToggle(r); return; } }   // #392 ➕ / ✔
  if (k >= 0 && k < R.ROWS) {
    const idx = R.start + k, r = currentList()[idx];
    const id = ++crateHoldSeq;
    if (r && (r.pressed || r.example)) {   // #226 a stamped record (#231 or a built-in example): hold 0.6 s for the delete offer
      crateHold = { id, r, pull: idx === crateState.sel };
      setTimeout(() => { if (crateHold && crateHold.id === id) { crateHold = null; crateDel = r; drawCrateScreen(); } }, 600);
      if (idx !== crateState.sel) { crateState.sel = idx; drawCrateScreen(); layoutSleeves(); }
      return;   // a short tap on the selected one pulls it on release
    }
    crateHold = null;
    if (idx === crateState.sel) pullSelected();
    else if (idx < currentList().length) { crateState.sel = idx; drawCrateScreen(); layoutSleeves(); }
  }
}
// #226 delete stamped records from the crate: long press a stamped record's row, then tap the red DELETE
let crateHold = null, crateHoldSeq = 0, crateDel = null, crateMsg = null;
const CDEL_W = 210;
function crateScreenRelease() {
  const h = crateHold; crateHold = null;
  if (h && h.pull) pullSelected();
}
function crateSay(text, ok, ms = 4000) {
  crateMsg = { text, ok, until: performance.now() + ms }; toast(text, ms); drawCrateScreen();
  setTimeout(() => { if (crateMsg && performance.now() >= crateMsg.until - 5) { crateMsg = null; drawCrateScreen(); } }, ms);
}
async function deleteStamped(r) {
  const t = r.sides.A, p = t && t.press;
  if (!p && !r.example) { drawCrateScreen(); return; }
  if (copiesOut(r) > 0) { crateSay('Put it back in the crate first (it is on a deck or in your hand)', false); return; }
  if (r.example) {   // #231 built-in example: hidden on this device
    const h = hiddenExamples(); if (!h.includes(r.example)) h.push(r.example);
    try { localStorage.setItem('vire.hiddenExamples', JSON.stringify(h)); } catch {}
    for (const s of ['A', 'B']) if (r.sides[s]) lib.tracks.delete(r.sides[s].id);
  } else try { await deletePressing(p.id); }
  catch (e) { crateSay('Not deleted: ' + e.message, false); return; }
  if (t) lib.tracks.delete(t.id);
  lib.records = lib.records.filter(x => x !== r);
  for (const pl of lib.playlists) pl.records = pl.records.filter(x => x !== r);
  if (search.results) search.results = search.results.filter(x => x !== r);
  artCache.delete(t.id); artBlobs.delete(t.id);
  crateState.sel = Math.max(0, Math.min(crateState.sel, currentList().length - 1));
  layoutSleeves();
  crateSay(`Deleted "${r.title}"`, true);
}
function pitchFromLocalZ(d, z) { const t = d.g.userData.pitchTravel; return ((z - (t.z0 + t.z1) / 2) / ((t.z1 - t.z0) / 2)) * d.range; }
// #293 raw (for a held fader, which moves by how far the hand moves): no clamp here, the value is clamped when set.
// Clamped, a fader grabbed a little off its cap could never reach one end (the owner had to push the hand an inch
// into the mixer to get the full travel).
function sliderFromLocal(id, l, raw = false) {
  const c = raw ? (v => v) : null;
  if (id === 'xfader') { const t = mixer.userData.xTravel, v = (l.x - t.x0) / (t.x1 - t.x0) * 2 - 1; return c ? v : clamp(v, -1, 1); }
  const t = mixer.userData.faderTravel, v = (t.z1 - l.z) / (t.z1 - t.z0); return c ? v : clamp(v, 0, 1);
}

// Hand on the record. Angles are around the spindle in deck-local XZ; +angle = forward (clockwise from above).
// nudge = a hand on the platter rim: friction slows it a touch, pushing along speeds it up (CLAUDE.md #35)
// #120: the hand's angle (unwrapped, rad) goes to the worklet, which ties the record to it with a stiff spring
// (the platter keeps turning under the slipmat). force = how hard a finger presses on the platter rim (N).
function scratchBegin(d, localPoint, nudge = false, force) {
  const s = { deck: d, nudge, lastAng: Math.atan2(localPoint.z - DECK.spindle.z, localPoint.x - DECK.spindle.x), lastT: performance.now(), rate: 0, lastMove: performance.now(), holding: false, ang: 0, force: force != null ? force : RIM_FORCE_LIGHT,
    raw: 0, dx: 0, t: 0 };   // #423 raw = hand angle x SCRATCH & DRAG, ang = filtered, dx = filtered speed, t = stamp (ms)
  scratches.add(s); return s;
}
const RIM_FORCE_LIGHT = 0.35;   // N: a fingertip resting on the platter's side
function handRate(s) { return s.rate; }
function postHand(s, holding) {
  if (s.nudge) engine.post({ type: 'touch', deck: s.deck.i, active: holding, rate: s.rate, force: s.force, vNudge: holding ? (s.vNudge || 0) : 0 });
  else engine.post(holding ? { type: 'hand', deck: s.deck.i, holding: true, rate: s.rate, ang: s.ang, t: s.t || undefined }
    : { type: 'hand', deck: s.deck.i, holding: false, t: renderer.xr.isPresenting && frameT ? frameT : performance.now(), comp: relTimingMs() / 1000 });   // #423 t: the reading's time stamp; #829 the release is stamped too, + RELEASE TIMING
}
function scratchMove(s, localPoint, force) {
  const d = s.deck;
  if (force != null) s.force += (force - s.force) * 0.3;   // tracking jitter: smooth the pressing force
  const now = performance.now(), tS = renderer.xr.isPresenting && frameT ? frameT : now;   // #423 stamp: XR frame time
  if (!s.holding) { s.holding = true; s.rate = s.nudge ? 0 : engine.state.decks[d.i].rate; s.t = tS; postHand(s, true); }
  const ang = Math.atan2(localPoint.z - DECK.spindle.z, localPoint.x - DECK.spindle.x);
  let da = ang - s.lastAng; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  s.lastAng = ang;
  if (s.nudge) {   // finger on the platter rim: unchanged (#120) in Original; VReal sends XR-timed delta to SmoothDamp(0.1s)
    if (isVReal()) {
      const dtm = Math.min(0.1, Math.max(0.004, (tS - (s.t || tS)) / 1000)); s.t = tS;
      const degPerSec = (da * 180 / Math.PI) / dtm;
      s.vNudge = clamp(degPerSec * (0.03 / 72), -0.85, 0.85);   // matches PlatterController DEFAULT_PITCH_BEND_SENSITIVITY = 0.03 at 72 Hz
      s.rate = (da / dtm) / W33; s.ang += da;
      s.lastT = now; s.lastMove = now; postHand(s, true); return;
    }
    const dtm = Math.max(4, now - s.lastT) / 1000;
    s.rate = s.rate * 0.4 + ((da / dtm) / W33) * 0.6; s.ang += da;
    s.lastT = now; s.lastMove = now; postHand(s, true); return;
  }
  // #423 (owner: warbling and too fast while holding / back-cueing). Measured in Node on the real worklet with 0.3 mm of
  // tracking noise and 4 ms of frame-timing jitter: a hand held still shook the record by 0.15 x normal speed (RMS) and
  // a 2 cm back-cue overshot 4 %. The record still follows the hand 1:1 (x SCRATCH & DRAG), but the angle now goes
  // through a one-euro filter (smooth when slow, quick when fast; TURNTABLE FEEL > HAND SMOOTHING) and every reading is
  // stamped with the headset frame's time, which the worklet plays back evenly instead of trusting message timing.
  // #424 (owner: back-cueing near the label sounded sped up, near the edge real). On vinyl the record turns by the
  // finger's travel / its distance from the spindle, so the same 2 cm of hand travel at 6 cm turns it twice as far
  // as at 12 cm. On a real deck the finger feels that and moves less; in VR nothing tells the hand, so it moves the
  // same and the kick comes out fast. RADIUS EVEN-OUT (100 % = default) makes every touch point act like the outer
  // music area: the turn = hand travel along the groove / (r + k (R_ref - r)), R_ref = edge - 2 cm. 0 % = true 1:1.
  {
    const r = Math.hypot(localPoint.x - DECK.spindle.x, localPoint.z - DECK.spindle.z), dims = recD(d), rRef = (dims.EDGE || 0.1508) - 0.02;
    const rEff = r + (FEEL.even / 100) * (rRef - r);
    if (r > 0.01 && rEff > 0.01) da *= r / rEff;
  }
  s.raw += da * FEEL.scr / 100;
  const dt = Math.min(0.1, Math.max(0.001, (tS - s.t) / 1000)); s.t = tS;
  const k = FEEL.smooth / 100;
  let nx;
  if (k <= 0) { nx = s.raw; s.dx = (s.raw - s.ang) / dt; }
  else {
    const al = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)), minCut = 0.25 + 1.75 * (1 - k), beta = 4 + 36 * (1 - k);
    s.dx += ((s.raw - s.ang) / dt - s.dx) * al(10);
    nx = s.ang + (s.raw - s.ang) * al(minCut + beta * Math.abs(s.dx));
  }
  s.rate = ((nx - s.ang) / dt) / W33; s.ang = nx;
  s.lastT = now; s.lastMove = now;
  postHand(s, true);
}
// Spindle twist (owner, #105): pinch the spindle / label and twist. The record moves by exactly the twisted
// angle, like a real spindle (one turn = 1.8 s of audio, 10 deg = 50 ms), while the motor keeps turning at
// pitch-fader speed, so the tempo is untouched. Positive seconds = forward (clockwise seen from above).
function spindleTwist(d, seconds) {
  if (!d.loaded || !seconds) return;
  engine.post({ type: 'shift', deck: d.i, delta: seconds * FEEL.spin / 100 }); d.twistT = performance.now();   // #423 SPINDLE TWIST
}
// #322 VR: fingers pinching the spindle (a friction torque on the platter, see the worklet); rate = their turning speed
function spindleHold(d, rate, vSpin) { engine.post({ type: 'spin', deck: d.i, active: true, rate, vSpin }); d.twistT = performance.now(); }
function spindleRelease(d) { engine.post({ type: 'spin', deck: d.i, active: false, vSpin: 1 }); }
function scratchEnd(s) { if (s.holding) postHand(s, false); scratches.delete(s); }
function scratchIdle() { // a still hand holds the record still
  const now = performance.now();
  for (const s of scratches) if (s.holding && now - s.lastMove > 45) {
    s.rate *= 0.5; if (Math.abs(s.rate) < 0.01) s.rate = 0;
    if (s.nudge && isVReal()) { s.vNudge = (s.vNudge || 0) * 0.5; if (Math.abs(s.vNudge) < 0.002) s.vNudge = 0; }
    if (!s.nudge) {
      s.t = renderer.xr.isPresenting && frameT ? frameT : now;
      if (isVReal()) { s.raw = s.ang; s.dx = 0; } else { s.ang = s.raw; s.dx = 0; }   // #423 no new reading: the hand is still
    }
    postHand(s, true);
  }
}

const NAMES = { preview: 'the camera preview', neon: 'the neon sign', deckA: 'turntable A', deckB: 'turntable B', mixer: 'the mixer', crate: 'the record crate', caseA: 'flight case 1', caseB: 'flight case 2' };
// Resize from a bottom handle. P = new handle position in world (horizontal change), dH = height change.
function resizeCase(dr, P, dH) {
  const c = cases[dr.key], g = c.group, h = dr.h;
  let W = dr.W0, D = dr.D0;
  if (P) {
    const d = P.clone().sub(dr.grab); d.applyQuaternion(g.parent.getWorldQuaternion(new THREE.Quaternion()).invert()); // rig space
    const cs = Math.cos(g.rotation.y), sn = Math.sin(g.rotation.y);
    const lx = d.x * cs - d.z * sn, lz = d.x * sn + d.z * cs;
    if (h.sx) W = dr.W0 + h.sx * lx;
    if (h.sz) D = dr.D0 + h.sz * lz;
  } else if (dr.lastWD) { W = dr.lastWD[0]; D = dr.lastWD[1]; }
  dr.lastWD = [W, D];
  if (dH !== null && dH !== undefined) dr.H = dr.H0 + dH;
  stage.resize(dr.key, W, D, dr.H !== undefined ? dr.H : c.H, { sx: h.sx, sz: h.sz, W0: dr.W0, D0: dr.D0, pos0: dr.pos0 });
}

// ---- generic ray pointer ----
function pointerDown(p) {
  engine.resume();
  const hit = castRay(p.ray, interactive())[0];
  if (held && !held.attach) { // desktop-style held record: click a deck to place, the crate to put back
    if (hit) {
      const d = deckGroupOf(hit.object);
      if (d) { placeOnDeck(d, held); return true; }
      if (inCrate(hit.object)) { returnHeld(); return true; }
      const mc = milkOf(hit.object); if (mc) { const r = held; held = null; scene.attach(r.group); milkDrop(r, mc); layoutSleeves(); return true; }
    }
  }
  if (!hit) {
    if (traffic && traffic.armMode) {
      const res = traffic.capturePoint(p.ray.direction);
      if (res === 'A') toast('Start A pinned! Aim at End B in the sky and click.', 3500);
      else if (res) toast(`Sky Traffic lane #${traffic.lanes.length} added!`, 2200);
      drawMixScreen();
      return true;
    }
    return false;
  }
  const obj = controlOf(hitTarget(hit)); if (!obj) return false;
  const u = obj.userData;
  p.start = { x: p.x, y: p.y, t: performance.now(), point: hit.point.clone() };
  if (u.lid && u.lidHandle && lidShut()) {   // shut lid: the carry handle moves the whole crate (#86)
    const g = MOVABLE.crate;
    p.drag = { kind: 'move', target: 'crate', st: stage.beginMove('crate'), y: hit.point.y, grab: hit.point.clone(), pos0: g.position.clone(), yaw0: g.rotation.y, x0: p.x };
    activePointers.add(p); return true;
  }
  if (u.lid) { p.drag = { kind: 'lid', y0: p.y, a0: lidSt.a, moved: false }; activePointers.add(p); return true; }
  if (p.mouse && isTabletCornerHit(hit, obj)) {   // #532 Desktop mode: click top-right corner to pop out / dock, drag to resize
    p.drag = { kind: 'tabletCorner', x0: p.x, y0: p.y, s0: TABLET.scale.x, wasDocked: tabletDocked(), moved: false };
    p.tip = tabletDocked() ? 'Click to pop out remote tablet · Drag to resize' : 'Drag to resize remote tablet · Click to dock';
    activePointers.add(p); return true;
  }
  if (u.tabletBody) return false;
  if (u.mixScreen) { mixScreenPress(hit.uv); p.drag = { kind: 'screen' }; activePointers.add(p); return true; }   // #222 the release ends a long press
  if (u.trayScreen) { trayPress(hit.uv); p.drag = { kind: 'tray' }; activePointers.add(p); return true; }   // #619 cassette tray on the PREVIEW screen
  if (u.crateScreen) { if (crateLidOpen()) { crateScreenPress(hit.uv); p.drag = { kind: 'crateScreen' }; activePointers.add(p); } return true; }   // #226 the release ends a long press
  if (u.crateDisc) { pullSelected(p.space); layoutSleeves(); return true; }
  if ((u.crateSleeves || u.crateCover) && !crateLidOpen()) return true;
  if (u.crateSleeves || u.crateCover) {
    const idx = u.crateCover ? currentList().indexOf(u.rec) : sleeveMap[hit.instanceId];
    if (idx === crateState.sel) pullSelected(p.space); else if (idx >= 0) { crateState.sel = idx; drawCrateScreen(); layoutSleeves(); }
    return true;
  }
  if (u.record) {
    if (u.loose) { pickUpLoose(u.record, p.space || null); return true; }
    const d = deckGroupOf(obj); if (!d) return true;
    const local = d.g.worldToLocal(hit.point.clone());
    p.drag = { kind: 'record', deck: d, y: hit.point.y, local, scratch: scratchBegin(d, local) };
    activePointers.add(p); return true;
  }
  if (u.resize) {
    const c = cases[u.resize.key], g = c.group;
    p.drag = { kind: 'resize', key: u.resize.key, h: u.resize, grab: hit.point.clone(), y: hit.point.y, y0: p.y, W0: c.W, D0: c.D, H0: c.H, pos0: g.position.clone() };
    activePointers.add(p); return true;
  }
  if (u.move) {
    if (gearLocked(u.move)) { gearLockMsg(); return true; }   // #378
    const g = MOVABLE[u.move];
    p.drag = { kind: 'move', target: u.move, st: stage.beginMove(u.move), y: hit.point.y, grab: hit.point.clone(), pos0: g.position.clone(), yaw0: g.rotation.y, x0: p.x };
    activePointers.add(p); return true;
  }
  const c = u.control; if (!c) return true;
  if (c.deck && c.id === 'arm') {
    const d = deckOf(c.deck); armGrab(d);
    p.drag = { kind: 'arm', deck: d, control: c, y: hit.point.y, moved: false }; activePointers.add(p); return true;
  }
  if (pressControl(c)) return true;
  if (c.deck && c.id === 'pitch') {
    const d = deckOf(c.deck); lastTouched = d.i; heldPitch.add(d.i);
    p.drag = { kind: 'pitch', deck: d, y: hit.point.y }; activePointers.add(p); return true;
  }
  if (c.mixer) {
    const id = c.id;
    if (id.endsWith('.fader') || id === 'xfader') { p.drag = { kind: 'slider', id, y: hit.point.y }; activePointers.add(p); return true; }
    const now = performance.now(); // knob; double-click resets
    if (p.mouse && lastKnobClick.id === id && now - lastKnobClick.t < 320) setMix(id, MIXDEF[id]);
    lastKnobClick = { id, t: now };
    p.drag = { kind: 'knob', id, lastY: p.y, v0: mixVal[id] };
    if (!p.mouse) { p.drag.dir0 = p.ray.direction.clone(); p.drag.x0 = new THREE.Vector3(1, 0, 0).applyQuaternion(p.space.getWorldQuaternion(new THREE.Quaternion())); }
    activePointers.add(p); p.tip = mixLabel(id); return true;
  }
  return true;
}

const _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function pointerMove(p) {
  const dr = p.drag; if (!dr) return;
  p.tip = '';
  if (dr.kind === 'screen') { if (screenDrag) { const h = castRay(p.ray, [mixer.userData.screen])[0]; if (h) mixScreenDrag(h.uv); } return; }   // #422
  if (dr.kind === 'tray') { const h = castRay(p.ray, [pvScreen])[0]; if (h) trayDrag(h.uv); return; }   // #619
  if (dr.kind === 'tabletCorner') {   // #532 left-click drag on top-right corner resizes the popped-out remote tablet
    if (!dr.moved && Math.hypot(p.x - dr.x0, p.y - dr.y0) < 4) return;
    if (!dr.moved) { dr.moved = true; if (dr.wasDocked) { tabletPopOut(); dr.s0 = TABLET.scale.x; } }
    tabletScale(dr.s0 + ((p.x - dr.x0) - (p.y - dr.y0)) * 0.006);
    p.tip = `Remote tablet ${Math.round(TABLET.scale.x * 100)}% (click top-right corner to dock / pop out)`;
    return;
  }
  if (dr.kind === 'lid') { // mouse: drag down pulls the lid toward you and shut, up lifts it open
    if (!dr.moved && Math.abs(p.y - dr.y0) < 4) return;
    if (!dr.moved) { dr.moved = true; lidGrab(); }
    lidSet(dr.a0 + (p.y - dr.y0) * 0.009); p.tip = 'Crate lid'; return;
  }
  if (dr.kind === 'arm') {
    if (p.mouse && Math.hypot(p.x - p.start.x, p.y - p.start.y) < 4 && !dr.moved) return;
    dr.moved = true;
    const t = p.ray.direction.y ? (dr.y - p.ray.origin.y) / p.ray.direction.y : -1; if (t <= 0) return;
    const w = p.ray.at(t, _a), l = dr.deck.g.worldToLocal(w), pv = dr.deck.g.userData.pivot;
    armDrag(dr.deck, Math.atan2(l.x - pv.x, l.z - pv.z));
    p.tip = dr.deck.arm.dragDown ? 'Dragging the needle across the record' : 'Tonearm';
    return;
  }
  if (dr.kind === 'knob') {
    if (p.mouse) { const dy = p.y - dr.lastY; dr.lastY = p.y; setMix(dr.id, mixVal[dr.id] - dy / (p.shift ? 900 : 220)); }
    else { // twist the controller around its pointing direction, like turning a knob
      const x1 = _a.set(1, 0, 0).applyQuaternion(p.space.getWorldQuaternion(_q));
      const n = dr.dir0;
      const u0 = _b.copy(dr.x0).addScaledVector(n, -dr.x0.dot(n)).normalize();
      const u1 = x1.addScaledVector(n, -x1.dot(n)).normalize();
      const ang = Math.atan2(_c.crossVectors(u0, u1).dot(n), u0.dot(u1));
      dr.x0.copy(u1);   // incremental with hard stops at both ends (no wrap from max to min)
      setMix(dr.id, mixVal[dr.id] + Math.max(-0.6, Math.min(0.6, ang)) / (300 * Math.PI / 180) * 1.3);
    }
    p.tip = mixLabel(dr.id);
  } else if (dr.kind === 'slider') {
    const hp = rayPlaneY(p.ray, dr.y); if (!hp) return;
    setMix(dr.id, sliderFromLocal(dr.id, mixer.worldToLocal(hp))); p.tip = mixLabel(dr.id);
  } else if (dr.kind === 'pitch') {
    const hp = rayPlaneY(p.ray, dr.y); if (!hp) return;
    const d = dr.deck; setPitch(d, pitchFromLocalZ(d, d.g.worldToLocal(hp).z), true);
    p.tip = `${d.name} pitch ${(d.pitch * 100 >= 0 ? '+' : '')}${(d.pitch * 100).toFixed(2)}%  ${effBpm(d) ? effBpm(d).toFixed(2) + ' BPM' : ''}`;
  } else if (dr.kind === 'record') {
    const hp = rayPlaneY(p.ray, dr.y); if (!hp) return;
    if (p.mouse && !dr.scratch.holding && Math.hypot(p.x - p.start.x, p.y - p.start.y) < 4) return;
    scratchMove(dr.scratch, dr.deck.g.worldToLocal(hp));
  } else if (dr.kind === 'move') {
    const g = MOVABLE[dr.target];
    if (p.mouse && p.shift) { g.rotation.y = snapDeck(dr.target, dr.yaw0 - (p.x - dr.x0) * 0.006); return; }   // #378 decks: 45 degree steps
    const hp = rayPlaneY(p.ray, dr.y); if (!hp) return;
    const delta = hp.sub(dr.grab); const par = g.parent; // rig space delta
    const q = par.getWorldQuaternion(_q).invert(); delta.applyQuaternion(q);
    g.position.set(dr.pos0.x + delta.x, g.position.y, dr.pos0.z + delta.z);
    clampStack(dr.target);   // #142
    p.tip = `Moving ${NAMES[dr.target]} (wheel: rotate, Shift+wheel: height)`;
  } else if (dr.kind === 'resize') {
    if (p.mouse && p.shift) resizeCase(dr, null, (dr.y0 - p.y) / 400); else resizeCase(dr, rayPlaneY(p.ray, dr.y), null);
    const c = cases[dr.key]; p.tip = `Case ${(c.W * 100).toFixed(0)} × ${(c.D * 100).toFixed(0)} cm, ${(c.H * 100).toFixed(0)} cm high  (Shift-drag: height)`;
  }
}

function pointerUp(p) {
  const dr = p.drag; if (!dr) return;
  if (dr.kind === 'lid') { if (dr.moved) lidRelease(); else lidToggle(); }
  if (dr.kind === 'arm') {
    if (!dr.moved) { armCancel(dr.deck); pressControl(dr.control); }   // a plain click: cue / lift and park as before
    else armRelease(dr.deck);
  }
  if (dr.kind === 'record') {
    const s = dr.scratch, d = dr.deck;
    if (!s.holding && performance.now() - p.start.t < 350) { // click on the grooves = needle drop there
      const r = Math.hypot(dr.local.x - DECK.spindle.x, dr.local.z - DECK.spindle.z);
      if (d.loaded && r > recD(d).IN - 0.002 && r < recD(d).EDGE) dropNeedleAt(d, radiusToTime(r, d.duration, recD(d)));
    }
    scratchEnd(s);
  }
  if (dr.kind === 'pitch') heldPitch.delete(dr.deck.i);
  if (dr.kind === 'move') { stage.endMove(dr.st); settleStack(dr.target); if (dr.target.startsWith('milk')) releaseMilk(dr.target, null); }
  if (dr.kind === 'resize') stage.save();
  if (dr.kind === 'screen') mixScreenRelease();   // #222
  if (dr.kind === 'tray') trayRelease();   // #619
  if (dr.kind === 'tabletCorner') { if (!dr.moved) { if (dr.wasDocked) tabletPopOut(); else tabletDock(); } else saveTablet(); }   // #532
  if (dr.kind === 'crateScreen') crateScreenRelease();   // #226
  p.drag = null; activePointers.delete(p);
}

// ---- mouse binding ----
const canvas = renderer.domElement;
canvas.addEventListener('contextmenu', e => e.preventDefault());
const mouse = { mouse: true, ray: new THREE.Ray(), x: 0, y: 0, shift: false, drag: null };
function mouseSync(e) { mouse.ray.copy(mouseRay(e)); mouse.x = e.clientX; mouse.y = e.clientY; mouse.shift = e.shiftKey; }

canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  mouseSync(e);
  if (pointerDown(mouse)) { e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId); showTip(mouse.tip, e.clientX, e.clientY); }
}, { capture: true });
canvas.addEventListener('pointermove', e => {
  mouseSync(e);
  if (!mouse.drag) { hover(e); return; }
  pointerMove(mouse); showTip(mouse.tip, e.clientX, e.clientY);
});
function mouseUp() { releaseBeat1('mouse'); pointerUp(mouse); showTip(''); }
canvas.addEventListener('pointerup', mouseUp);
canvas.addEventListener('pointercancel', mouseUp);

function hover(e) {
  const hit = castRay(mouse.ray, interactive())[0];
  const obj = hit && controlOf(hitTarget(hit));
  const tabCorner = isTabletCornerHit(hit, obj);
  canvas.style.cursor = tabCorner ? (tabletDocked() ? 'pointer' : 'nesw-resize') : obj && !obj.userData.tabletBody ? (obj.userData.move ? 'move' : 'pointer') : held ? 'copy' : 'default';
  hoverDeck = hit ? deckGroupOf(hit.object) : null;
  const c = obj && obj.userData.control;
  if (tabCorner) showTip(tabletDocked() ? 'Remote tablet: click to pop out · left-click drag to resize' : 'Remote tablet: left-click drag to resize · click to dock back into mixer', e.clientX, e.clientY);
  else if (c && c.mixer && mixVal[c.id] !== undefined) showTip(mixLabel(c.id), e.clientX, e.clientY);
  else if (c && c.deck && c.id === 'pitch') { const d = deckOf(c.deck); showTip(`${d.name} pitch ${(d.pitch * 100).toFixed(2)}%`, e.clientX, e.clientY); }
  else if (c && c.id === 'looper') showTip('LOOP: press = sample the CUE channel (red), again = loop it (green), again = stop (amber blinks), again = play. Hold 0.8 s = clear. Edit IN / OUT and slots on the tablet: LOOP', e.clientX, e.clientY);
  else if (c && c.id === 'bpmtap') showTip('TAP: tap on the beat to measure BPM (counter above shows BPM; embeds into track); hold to clear', e.clientX, e.clientY);
  else if (c && c.id && c.id.endsWith('.beat1')) showTip(`BEAT 1 (deck ${c.id[0]}): tap on beat 1; keep tapping on the beat to measure BPM; hold to clear`, e.clientX, e.clientY);
  else if (obj && obj.userData.mixScreen) showTip('Tap the tempo readout to cycle: ORIG BPM (ID3 tag) → BPM (playing now) → KEY (moves with pitch)', e.clientX, e.clientY);
  else if (c && c.id === 'sync') showTip(`LOCK: sync the decks (lead: deck ${DECK_NAMES[lastTouched]})`, e.clientX, e.clientY);
  else if (c && c.id === 'arm') showTip('Tonearm: click to cue to start / lift and park; drag to move it (drag while playing to scrape across the record)', e.clientX, e.clientY);
  else if (obj && obj.userData.lid && obj.userData.lidHandle && lidShut()) showTip('Handle: drag to carry the crate (Shift-drag to turn it)', e.clientX, e.clientY);
  else if (obj && obj.userData.lid) showTip('Crate lid: click to open / close, or drag up and down to swing it (O)', e.clientX, e.clientY);
  else if (obj && obj.userData.move === 'neon') showTip('Neon sign: drag to move, Shift-drag to rotate, wheel to resize (headset: grab both centre bars and pull apart)', e.clientX, e.clientY);
  else if (obj && obj.userData.move) showTip(`Drag to move ${NAMES[obj.userData.move] || (obj.userData.move.startsWith('milk') ? 'the milk crate' : 'it')}, Shift-drag to rotate`, e.clientX, e.clientY);
  else if (obj && obj.userData.resize) showTip('Drag to resize the case; Shift-drag up/down for height', e.clientX, e.clientY);
  else showTip('');
}

canvas.addEventListener('wheel', e => {
  if (mouse.drag && mouse.drag.kind === 'move') { // rotate while moving
    e.preventDefault(); e.stopImmediatePropagation();
    const o = MOVABLE[mouse.drag.target];
    if (e.shiftKey && !cases[mouse.drag.target]) { o.position.y = Math.max(0, o.position.y - Math.sign(e.deltaY) * 0.02); clampStack(mouse.drag.target); }
    else if (isDeckKey(mouse.drag.target)) o.rotation.y = snapDeck(mouse.drag.target, o.rotation.y) + Math.sign(e.deltaY) * DECK_STEP;   // #378 one wheel notch = one 45 degree step
    else o.rotation.y += Math.sign(e.deltaY) * 0.05;
    return;
  }
  mouseSync(e);
  const hit = castRay(mouse.ray, interactive())[0];
  const obj = hit && controlOf(hitTarget(hit));
  if (!obj) return;
  const u = obj.userData;
  if (u.move === 'neon') { e.preventDefault(); e.stopImmediatePropagation(); setNeonScale(neon.scale.x * (e.deltaY < 0 ? 1.05 : 1 / 1.05)); saveNeonScale(); showTip(`Neon sign ${(NEON.DIA * neon.scale.x * 100).toFixed(0)} cm across`, e.clientX, e.clientY); return; }
  if (u.crateScreen || u.crateSleeves || u.crateCover) { e.preventDefault(); e.stopImmediatePropagation(); if (crateLidOpen()) crateSelect(Math.sign(e.deltaY)); return; }
  if (u.record && !u.loose) {   // #105 spindle twist on desktop: wheel over the spindle (#106), 5 ms a notch (Shift: 1 ms)
    const d = deckGroupOf(obj), l = d && d.g.worldToLocal(hit.point.clone());
    if (d && Math.hypot(l.x - DECK.spindle.x, l.z - DECK.spindle.z) < 0.006) {   // #106: the spindle only
      e.preventDefault(); e.stopImmediatePropagation();
      spindleTwist(d, (e.shiftKey ? 0.000015625 : 0.000078125) * -Math.sign(e.deltaY));   // #109: half of #108; #270, #272 halved again
      showTip(`Spindle twist ${e.deltaY < 0 ? 'forward' : 'back'} ${e.shiftKey ? 0.016 : 0.08} ms`, e.clientX, e.clientY); return;
    }
  }
  const c = u.control;
  if (c && c.mixer && mixVal[c.id] !== undefined) {
    e.preventDefault(); e.stopImmediatePropagation();
    const step = (e.shiftKey ? 0.005 : 0.025) * -Math.sign(e.deltaY);
    setMix(c.id, mixVal[c.id] + (c.id === 'xfader' ? step * 2 : step)); showTip(mixLabel(c.id), e.clientX, e.clientY);
  } else if (c && c.deck && c.id === 'pitch') {
    e.preventDefault(); e.stopImmediatePropagation();
    const d = deckOf(c.deck); lastTouched = d.i;
    setPitch(d, d.pitch + (e.shiftKey ? 0.0005 : 0.0025) * Math.sign(e.deltaY));
    showTip(`${d.name} pitch ${(d.pitch * 100).toFixed(2)}%`, e.clientX, e.clientY);
  }
}, { capture: true, passive: false });

// ------------------------------------------------------------------ keyboard
addEventListener('keydown', e => {
  if ($('#start').style.display !== 'none' || e.target === searchInput || toolsPage === 'kbd') return;   // #224 typing on the tablet keyboard
  const k = e.key;
  if (toolsPage === 'looper' && looper.data && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); loopNudge((k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : e.altKey ? 100 : 1)); return; }   // #470 1 ms (Shift 10, Alt 100)
  if (toolsPage === 'looper' && looper.data && (k === 'f' || k === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); loopFix(); return; }   // #500
  if ((toolsPage === 'looper' || toolsPage === 'loopbanks') && (k === 'z' || k === 'Z') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); loopUndoDo(); return; }   // #473
  if (toolsPage === 'looper' && (e.ctrlKey || e.metaKey) && 'xXcCvV'.includes(k) && k.length === 1) { e.preventDefault(); if (k === 'v' || k === 'V') loopPaste(); else loopCopy(k === 'x' || k === 'X'); return; }   // #474
  if (toolsPage === 'looper' && (k === 'ArrowUp' || k === 'ArrowDown')) { e.preventDefault(); loopUI.sel = loopUI.sel === 'in' ? 'out' : 'in'; drawMixScreen(); return; }
  if (k === '/') { e.preventDefault(); openNativeKeyboard(); return; }
  if (k === '1') setCam('dj'); else if (k === '2') setCam('top'); else if (k === '3') setCam('crate');
  else if (k === 'h' || k === 'H') $('#helpBtn').click();
  else if (k === 'z' || k === 'Z') setMotor(decks[0], !decks[0].motorOn);
  else if (k === 'm' || k === 'M') setMotor(decks[1], !decks[1].motorOn);
  else if (k === 's' || k === 'S') doSync();
  else if (k === 'ArrowDown') { e.preventDefault(); crateSelect(1); }
  else if (k === 'ArrowUp') { e.preventDefault(); crateSelect(-1); }
  else if (k === 'PageDown') crateSelect(10); else if (k === 'PageUp') crateSelect(-10);
  else if (k === '[') cratePlaylist(-1); else if (k === ']') cratePlaylist(1);
  else if (k === 'Enter') pullSelected();
  else if (k === 'Escape') returnHeld();
  else if (k === 'o' || k === 'O') lidToggle();
  else if (k === 'f' || k === 'F') {
    if (held) { held.sideUp = held.sideUp === 'A' ? 'B' : 'A'; const t = held.track(held.sideUp); if (t) predecode(held, held.sideUp); if (!t) toast(`Side ${held.sideUp} is blank`); }
    else if (hoverDeck) flipOnDeck(hoverDeck);
  } else if (k === 'l' || k === 'L') {
    if (held) held.toggleText(); else if (hoverDeck && hoverDeck.record) hoverDeck.record.toggleText();
  }
});

// ------------------------------------------------------------------ mixer screen
let screenTimer = 0;
// Beat LEDs (#109): the beat you HEAR, i.e. the playhead minus the audio output latency (the headset plays
// sound some ms after the worklet renders it), and redrawn the moment the beat changes instead of waiting
// for the 15 fps screen tick, so the LED lands on the kick instead of up to ~70 ms either side of it.
// BEAT 1 = tap button (owner, #117). No audio analysis anywhere: everything here comes from the DJ's taps.
// - One tap sets beat 1 (the heard moment: playhead - output latency x rate) for the mixer LEDs.
// - Keep tapping on the beat: every further tap in the same run updates a tapped BPM (least-squares line through
//   the taps). Taps are timed in seconds INTO THE SONG, so the pitch fader / platter speed doesn't change the
//   result: it is the track's own BPM. A run ends after a pause of 1.75 beats (2.5 s before the 2nd tap), so slow
//   songs are fine (65 BPM = 0.92 s a beat). One missed beat inside a run is allowed; a tap under 60 % of a beat
//   after the last one is ignored (double hit). The run's FIRST tap stays beat 1.
// - Long press (0.8 s) clears beat 1 and the tapped BPM for that track; the button blinks to confirm.
// - The track's ID3 BPM always wins (#117). A tapped BPM is used only when the MP3 has no BPM tag; with neither,
//   the HUD says "no BPM" and the LEDs stay grey.
// Stored per track (key '<artist>|<title>|<side>') as { beat1 s, bpm, taps, updated }: always in this browser
// ('vire.taps'), and auto-saved to the sidecar web/cly3dj_taps.json through server.js POST api/taps. Where there is
// no such endpoint (static host), a static cly3dj_taps.json is still read, and saves stay on this device.
function heardPos(d) {
  const c = engine.ctx, lat = c ? (c.outputLatency || 0) + (c.baseLatency || 0) : 0;
  return engine.pos(d.i) - lat * engine.state.decks[d.i].rate;
}
function tapKey(t) { return `${t.artist}|${t.title}|${t.side || ''}`.toLowerCase(); }
const taps = (() => {
  const map = new Map();
  try { const j = JSON.parse(localStorage.getItem('vire.taps') || '{}'); for (const [k, e] of Object.entries(j)) if (e && typeof e === 'object') map.set(k, e); } catch {}
  try {   // #116's one-key-per-track form, moved over once
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i); if (!k || !k.startsWith('vire.tap.')) continue;
      const v = +localStorage.getItem(k), key = k.slice(9);
      if (Number.isFinite(v) && !map.has(key)) map.set(key, { beat1: v, updated: Date.now() });
      localStorage.removeItem(k);
    }
  } catch {}
  return { map, pending: new Map(), deleted: {}, status: 'local', timer: 0, busy: false };
})();
function tapsLocal() { try { localStorage.setItem('vire.taps', JSON.stringify(Object.fromEntries(taps.map))); } catch {} }
tapsLocal();
function tapEntry(t) {
  const k = tapKey(t);
  if (!taps.map.has(k)) {   // #110 kept beat 1 under the Rekordbox TrackID: move it over the first time we see it
    try { const old = 'vire.beat1.' + t.id, v = localStorage.getItem(old); if (v !== null) { localStorage.removeItem(old); if (Number.isFinite(+v)) { setTap(t, { beat1: +v }); } } } catch {}
  }
  return taps.map.get(k) || null;
}
function setTap(t, e) {   // e = null clears the track
  const k = tapKey(t), now = Date.now();
  if (e) { const cur = taps.map.get(k) || {}; const n = { ...cur, ...e, updated: now }; taps.map.set(k, n); taps.pending.set(k, n); delete taps.deleted[k]; }
  else { taps.map.delete(k); taps.pending.set(k, null); taps.deleted[k] = now; }
  tapsLocal(); saveTapsSoon();
}
function saveTapsSoon(ms = 400) { clearTimeout(taps.timer); taps.timer = setTimeout(pushTaps, ms); }
async function pushTaps() {
  if (!taps.pending.size || taps.busy) return;
  if (taps.status === 'static') return;   // no endpoint on this host: this device only
  taps.busy = true; taps.status = 'saving';
  const body = { tracks: Object.fromEntries(taps.pending), deleted: { ...taps.deleted } }, sent = new Map(taps.pending);
  try {
    const r = await fetch('api/taps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    for (const [k, v] of sent) if (taps.pending.get(k) === v) { taps.pending.delete(k); delete taps.deleted[k]; }
    taps.status = 'saved';
  } catch (e) { taps.status = 'retry'; console.warn('taps sidecar save failed', e); clearTimeout(taps.timer); taps.timer = setTimeout(pushTaps, 30000); }
  taps.busy = false; if (taps.pending.size && taps.status === 'saved') saveTapsSoon();
}
async function loadTapsSidecar() {
  let j = null, api = false;
  try { const r = await fetch('api/taps', { cache: 'no-store' }); if (r.ok && /json/.test(r.headers.get('content-type') || '')) { j = await r.json(); api = true; } } catch {}
  if (!j) try { const r = await fetch('cly3dj_taps.json', { cache: 'no-store' }); if (r.ok) j = await r.json(); } catch {}
  taps.status = api ? 'saved' : 'static';
  if (j && j.tracks) for (const [k, e] of Object.entries(j.tracks)) {
    const cur = taps.map.get(k);
    if (!e || taps.deleted[k] > (e.updated || 0)) continue;
    if (!cur || (e.updated || 0) > (cur.updated || 0)) taps.map.set(k, e);
    else if ((cur.updated || 0) > (e.updated || 0) && api) taps.pending.set(k, cur);   // newer here: send it up
  }
  if (api) for (const [k, cur] of taps.map) if (!(j.tracks && j.tracks[k])) taps.pending.set(k, cur);   // only on this device so far
  tapsLocal(); for (const d of decks) d.ledShown = undefined;
  if (taps.pending.size) saveTapsSoon(50);
}
loadTapsSidecar();
function beat1Of(t) { const e = t && tapEntry(t); return e && Number.isFinite(e.beat1) ? e.beat1 : null; }
function tapBpmOf(t) { const e = t && tapEntry(t); return e && e.bpm > 0 ? e.bpm : 0; }
// the BPM the app plays and LOCKs with: the MP3's ID3 BPM, else a tapped one, else none (#117)
// #119 (owner): ID3 BPM first, else the Rekordbox XML BPM (AverageBpm, a single number: never its beat grid), else a
// tapped BPM. Every XML track has AverageBpm, so tapping for BPM is only needed if one is ever missing.
function fileBpmSrc(t) { return !t ? '' : t.bpmSrc === 'id3' ? 'id3' : t.bpm > 0 ? 'rb' : ''; }
function rbBpmOf(t) { return !t ? 0 : t.bpmSrc === 'id3' ? t.rbBpm || 0 : t.bpm || 0; }
function bpmOf(t) { return !t ? 0 : fileBpmSrc(t) ? t.bpm : tapBpmOf(t); }

const TAP_FIRST_GAP = 2.5, TAP_GAP_BEATS = 1.75, TAP_MIN = 0.6, HOLD_CLEAR = 0.8;
const tapRuns = [null, null], holds = [null, null], blinkUntil = [0, 0];
function fitTaps(run) {   // least squares: time = a + beat x period
  const n = run.t.length; if (n < 2) return 0;
  let sk = 0, st = 0, skk = 0, skt = 0;
  for (let i = 0; i < n; i++) { const k = run.k[i], t = run.t[i]; sk += k; st += t; skk += k * k; skt += k * t; }
  const per = (n * skt - sk * st) / (n * skk - sk * sk);
  return per > 0 ? 60 / per : 0;
}
let tapFlashT = 0;
const tapTempo = {
  times: [],        // timestamps in seconds (performance.now() / 1000)
  bpm: 0,           // calculated BPM
  lastTap: 0        // timestamp of last tap
};

let lastTapMode = 0;
// #645 the left TAP BPM button feeds the deck whose tablet readout is on TAP BPM (both: the one switched to TAP last)
function tapTarget() {
  const on = [0, 1].filter(i => bpmMode[i] === 'tap'); if (!on.length) return null;
  return decks[on.length === 2 ? lastTapMode : on[0]];
}
function handleBpmTap(src = 'mouse') {
  const now = performance.now() / 1000;
  tapFlashT = now;
  holds[0] = { t0: now, seen: now, src, cleared: false };

  const dt = now - tapTempo.lastTap;
  if (dt < 0.10) return;   // ignore bounce/jitter < 100ms

  if (dt > 2.5 || tapTempo.times.length === 0) {
    // Start of a new tapping sequence
    tapTempo.times = [now];
    toast('TAP: 1 · keep tapping on the beat', 1200);
  } else {
    // Subsequent tap
    tapTempo.times.push(now);
    if (tapTempo.times.length > 8) tapTempo.times.shift();

    // Average the intervals between consecutive taps
    const n = tapTempo.times.length;
    let sumDt = 0;
    for (let i = 1; i < n; i++) sumDt += (tapTempo.times[i] - tapTempo.times[i - 1]);
    const avgPer = sumDt / (n - 1);
    const bpm = avgPer > 0 ? 60 / avgPer : 0;

    if (bpm >= 30 && bpm <= 300) {
      tapTempo.bpm = bpm;
      // #644/#645 the tapped tempo goes to the deck whose tablet readout is on TAP BPM. A track with an ID3 or
      // Rekordbox BPM keeps it (LOCK's rule); one without takes the tap, saved with the track, live for LOCK and the phase meter.
      const cd = tapTarget(), ct = cd && cd.loaded ? cd.track : null;
      let tail = cd ? '' : ' (set a deck\'s tablet readout to TAP BPM to send it there)';
      if (ct) {
        if (fileBpmSrc(ct)) tail = ` · deck ${cd.name} keeps its ${fileBpmSrc(ct) === 'id3' ? 'ID3' : 'Rekordbox'} BPM ${+ct.bpm.toFixed(2)}`;
        else { setTap(ct, { bpm: +bpm.toFixed(3), taps: n }); tail = ` → deck ${cd.name}`; }
      } else if (cd) tail = ` · deck ${cd.name} has no record`;
      toast(`TAP: ${n} · ${bpm.toFixed(2)} BPM${tail}`, 1200);
    }
  }
  tapTempo.lastTap = now;
  drawMixScreen();   // #645 the TAP BPM readout on the tablet follows the taps
}

function clearBpmTap() {
  tapTempo.times = [];
  tapTempo.bpm = 0;
  const cd = tapTarget(); if (cd && cd.loaded && cd.track && tapBpmOf(cd.track)) setTap(cd.track, { bpm: 0, taps: 0 });   // #644 a long press also drops the tapped BPM it gave that deck
  blinkUntil[0] = performance.now() / 1000 + 1.0;
  toast('TAP: BPM cleared', 1400);
}

function tapBeat1(d, src = 'mouse') {
  if (d.i === 0) { handleBpmTap(src); return; }
  const t = d.loaded && d.track ? d.track : null;
  const now = performance.now() / 1000;
  const p = t ? heardPos(d) : now, rate = (engine.state && engine.state.decks[d.i] && Math.abs(engine.state.decks[d.i].rate)) || 1;
  holds[d.i] = { t0: now, seen: now, src, cleared: false };
  let run = tapRuns[d.i];
  if (run && run.track !== t) run = null;
  if (run) {
    const per = run.per || 0, dt = p - run.t[run.t.length - 1];
    if (dt <= 0 || (now - run.wall > 2.5)) run = null;
    else if (per && dt < TAP_MIN * per) { toast(`Deck ${d.name}: tap ignored (too soon)`, 900); return; }
    else if (per) {
      const n = Math.round(dt / per);
      if (n < 1 || n > 2 || Math.abs(dt / per - n) > 0.35) run = null;   // off the beat: start again
      else { run.t.push(p); run.k.push(run.k[run.k.length - 1] + n); }
    } else { run.t.push(p); run.k.push(1); }
  }
  if (!run) {
    tapRuns[d.i] = { track: t, t: [p], k: [0], per: 0, wall: now, bpm: 0 };
    if (t) { setTap(t, { beat1: p }); d.ledShown = undefined; }
    toast(`Deck ${d.name}: beat 1 set${bpmOf(t) ? '' : ' (no BPM yet: keep tapping on the beat)'}`, 1400);
    return;
  }
  const bpm = fitTaps(run);
  if (!(bpm >= 30 && bpm <= 300)) { run.t.pop(); run.k.pop(); toast(`Deck ${d.name}: tap ignored (out of range)`, 900); return; }
  run.wall = now; run.per = 60 / bpm; run.bpm = bpm; run.rate = rate;
  if (t) {
    setTap(t, { bpm: +bpm.toFixed(3), taps: run.t.length });
    d.ledShown = undefined;
  }
  const fs = t ? fileBpmSrc(t) : '';
  toast(`Deck ${d.name}: tap ${run.t.length} · ${bpm.toFixed(2)} BPM${fs ? ` (${fs === 'id3' ? 'ID3' : 'RB'} ${+t.bpm.toFixed(2)} is used)` : ''}`, 1200);
}
function stepTaps() {
  const now = performance.now() / 1000;
  for (const d of decks) {
    const run = tapRuns[d.i];
    if (run) {
      const rate = Math.abs(engine.state.decks[d.i].rate) || 1;
      const gap = run.per ? Math.max(1.0, TAP_GAP_BEATS * run.per / rate) : TAP_FIRST_GAP;
      if (now - run.wall > gap || !d.loaded || d.track !== run.track) {   // run over: keep its BPM
        tapRuns[d.i] = null;
        if (run.bpm && d.track === run.track) { setTap(run.track, { bpm: +run.bpm.toFixed(3), taps: run.t.length }); d.ledShown = undefined; }
      }
    }
    const h = holds[d.i];
    if (h && !h.cleared) {
      if (h.src !== 'mouse' && now - h.seen > 0.15) holds[d.i] = null;   // hand/controller lost contact (tracking gap)
      else if (now - h.t0 >= HOLD_CLEAR) {
        h.cleared = true;
        if (d.i === 0) clearBpmTap();
        else clearTaps(d);
      }
    }
  }
}
function holdBeat1(d, src) { const h = holds[d.i]; if (h && h.src === src) h.seen = performance.now() / 1000; }
function releaseBeat1(src) { for (let i = 0; i < 2; i++) if (holds[i] && holds[i].src === src) holds[i] = null; releaseLooper(src); }
function clearTaps(d) {
  tapRuns[d.i] = null; blinkUntil[d.i] = performance.now() / 1000 + 1.0;
  if (d.track) setTap(d.track, null);
  d.ledShown = undefined; toast(`Deck ${d.name}: beat 1 and tapped BPM cleared`, 1400);
}
function ledBeat(d) {
  if (!d.loaded || !d.track) return null;
  const t = d.track, bpm = tapRuns[d.i] && tapRuns[d.i].track === t && tapRuns[d.i].bpm && !fileBpmSrc(t) ? tapRuns[d.i].bpm : bpmOf(t);
  if (!bpm) return null;
  // #768 the BEAT 1 buttons are gone (#499), so without a tapped beat 1 the dots follow the track's own beat grid
  // (its BPM laid on its onsets, gridOf); the first dot is the grid's first beat, not always the bar's downbeat.
  let a = beat1Of(t); if (a === null) { const gr = gridOf(t, bpm); if (!gr) return null; a = gr.g; }
  const b = (heardPos(d) - a) * bpm / 60;
  return ((Math.floor(b + 1e-6) % 4) + 4) % 4;
}
// Mixer readout modes (owner, #116): tap the big number / its label to cycle ORIG BPM -> BPM -> KEY -> ORIG ...
// ORIG = the MP3's ID3 BPM only. BPM = playing tempo now. KEY = the key it sounds in now: vinyl has no key lock,
// so pitch moves the key too (12 x log2 of the speed ratio; ~6 % = 1 semitone). Key from ID3 TKEY, else Rekordbox.
const BPM_MODES = ['cur', 'rb', 'key', 'tap', 'off'];   // #643 BPM -> REKORDBOX BPM -> KEY -> OFF (ORIG is gone)
const bpmMode = (() => { try { const v = JSON.parse(localStorage.getItem('vire.bpmMode')); if (Array.isArray(v) && v.length === 2 && v.every(m => BPM_MODES.includes(m))) return v; } catch {} return ['cur', 'cur']; })();
const SP_HIT = [];   // #164 spectator strip buttons
const MS_HIT = [null, null];   // tap areas on the mixer screen canvas, set while drawing
// ---- #185 mixer Video page: the media library pushed from the phone (Pano, Video pano, Video, Images), 8 thumbnails a
// page; pick one, then where it goes (sky, a deck's VideoVinyl, the LED wall). LED WALL mode lives here too now.
let videoPage = false, vpFolder = 'Pano', vpItems = [], vpPg = 0, vpSel = null, vpSelFolder = null, toolsPage = null, vpLastTap = { name: '', t: 0 };   // #224 vpSelFolder: Pano tab mixes Pano + Video pano
const VP_HIT = [], vpThumbs = new Map();   // 'folder/name' -> ImageBitmap | 'loading' | null
const VP_LIB = ['Pano', 'Video', 'Images'];   // #224 one PANO tab for still and video panoramas
const VP_TABS = { Pano: 'PANO', Skydome: 'SKYDOME', 'Video pano': 'VIDEO PANO', Video: 'CLIPS', Images: 'IMAGES', Camera: 'REMOTE CAM', Sync: 'SYNC', Look: 'LOOK', 'DJ Cam': 'GOPROS', Fx: 'FX' };   // #859 + SKYDOME; #389 CAMERA is REMOTE CAM; the AVACAM tab is GOPROS, which opens SHOWTIME! OBJECTS   // #379 FX   // #241 the DJ CAM tab is AVACAM (owner)
// #234 add pictures and videos from the Quest's own files (Downloads, Pictures, Movies) to the media library, from
// the start page ('Add pictures / videos…'). Folder by shape: 2:1 (or a big square, over-under stereo) = 360.
// (#235: the in-VR + IMPORT tile was removed: the Quest did not open its file picker from inside a VR session.)
async function mediaShape(file, skipProbe = false) {
  const vid = (file.type || '').startsWith('video/') || /\.(mp4|m4v|webm|mov|mkv)$/i.test(file.name);
  if (skipProbe || isEacName(file.name)) return { vid, pano: true };   // #872b don't open <video> on _eac / explicit pano before OPFS copy!
  let w = 0, h = 0;
  try {
    if (vid) {
      const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.src = URL.createObjectURL(file);
      await new Promise(res => { v.onloadedmetadata = res; v.onerror = res; setTimeout(res, 4000); });
      w = v.videoWidth; h = v.videoHeight;
      v.removeAttribute('src'); v.load(); URL.revokeObjectURL(v.src);
    } else { const b = await createImageBitmap(file); w = b.width; h = b.height; b.close && b.close(); }
  } catch {}
  const pano = (h > 0 && (Math.abs(w / h - 2) < 0.08 || (w === h && w >= 3840))) || isEacName(file.name);   // #821 YouTube EAC (3x2 cubemap, 16:9 or 3:2): by name
  return { vid, pano };
}
// #822 the Quest's photo picker hands over files named by number (1000001234.mp4): ask for a name on the start page
const numName = n => /^\d{4,}(\.\w+)?$/.test(n || '') || /^(image|video|document|media)[:_%]/i.test(n || '');
async function importMedia(files, tab = null, say = null, as = 'auto') {   // #822 as: 'auto' | 'pano' | 'eac' (start page 'Add as')
  const done = { Pano: 0, 'Video pano': 0, Video: 0, Images: 0 }, errs = []; let skipped = 0, n = 0;
  for (const f of files) {
    let { vid, pano } = await mediaShape(f, as === 'pano' || as === 'eac');
    if (!vid && !/^image\//.test(f.type || '') && !/\.(jpe?g|png|webp|avif|gif|heic)$/i.test(f.name)) { skipped++; errs.push(`${f.name}: unsupported type`); continue; }   // #822 the picker now shows all files
    if (as === 'pano' || as === 'eac') pano = true;
    const ext = (f.name.match(/\.[^.]+$/) || [''])[0];
    let name = f.name;
    if (numName(name) && typeof prompt === 'function' && !renderer.xr.isPresenting) { const t = prompt(`Name for this ${vid ? 'video' : 'picture'} (the Quest's picker gave it only a number, ${f.name}):`, ''); if (t && t.trim()) name = t.trim().replace(/\.[^.]+$/, '') + ext; }
    if (as === 'eac' && !isEacName(name)) name = name.replace(/(\.[^.]+)?$/, '_eac$1');   // the name carries EAC from now on
    let folder = tab === 'Video' ? (vid ? 'Video' : null) : tab === 'Images' ? (vid ? null : 'Images') : tab === 'Pano' ? (vid ? 'Video pano' : 'Pano')
      : vid ? (pano ? 'Video pano' : 'Video') : (pano ? 'Pano' : 'Images');
    if (!folder) { skipped++; errs.push(`${f.name}: wrong tab`); continue; }
    if (say) say(`Importing ${++n} of ${files.length}: ${f.name} (${(f.size / 1048576).toFixed(0)} MB)…`, true);
    if (folder === 'Video pano' && settings.skyFile === name) closeSkyVideo();   // release OPFS read lock before overwriting the active sky video
    try { await media.importFile(folder, f, name); done[folder]++; } catch (e) { skipped++; console.warn('import', e); errs.push(e && e.name === 'NotReadableError' ? `${f.name}: this browser could not read the file (NotReadableError). Microsoft Edge reads these files fine, so import it there, or in Chrome try a Guest window or a fresh profile. Nothing in the library was changed.` : `${f.name}: ${e.name || 'Error'} ${e.message || e}`); }   // #873
  }
  const parts = Object.entries(done).filter(([, k]) => k).map(([k, v]) => `${v} to ${k === 'Video pano' ? 'PANO (video)' : k.toUpperCase()}`);
  if (videoPage) vpLoad();
  return (parts.length ? 'Added ' + parts.join(', ') : 'Nothing added') + (skipped ? ` (${skipped} skipped${errs.length ? ': ' + errs[0] : ''})` : '');
}
async function vpLoad() {
  if (vpFolder === 'Camera' || vpFolder === 'Look' || vpFolder === 'DJ Cam' || vpFolder === 'LedList' || vpFolder === 'Fx' || vpFolder === 'Skydome') { vpItems = []; drawMixScreen(); return; }
  if (vpFolder === 'Sync') { vpItems = []; syncLoad(); return; }   // #206
  vpItems = vpFolder === 'Pano' ? [...await media.list('Pano'), ...await media.list('Video pano')].sort((a, b) => a.name.localeCompare(b.name)) : await media.list(vpFolder);
  if (vpFolder === 'Video') vpItems = [...grab.loops.map((L, i) => ({ name: 'LOOP ' + (grab.loops.length - i) + ' (5 s)', folder: 'Video', loopId: L.id })), ...vpItems];   // #441 grabbed loops first
  if (vpSel && !vpItems.some(i => i.name === vpSel)) vpSel = null;
  vpPg = Math.min(vpPg, Math.max(0, Math.ceil(vpItems.length / vpPer()) - 1));
  drawMixScreen();
}
function vpThumb(folder, name) {
  const k = folder + '/' + name; if (vpThumbs.has(k)) return vpThumbs.get(k);
  vpThumbs.set(k, 'loading');
  media.getThumb(folder, name).then(b => b ? createImageBitmap(b) : null).then(bm => { vpThumbs.set(k, bm); drawMixScreen(); }).catch(() => vpThumbs.set(k, null));
  return 'loading';
}
function videoPageFolder() { return vpFolder === 'Pano' ? (vpSelFolder || 'Pano') : vpFolder; }
let scrollFromVP = false;   // #342 the scroller editor opened from VISUALS: BACK goes back there
function openScrollerFromVP() { scrollFromVP = true; videoPage = false; setTools('scroller'); }
function openFxPage() { setVideoPage(true); vpFolder = 'Fx'; vpSel = null; vpSelFolder = null; vpPg = 0; vpLoad(); }   // #390 VJ TOOLS > FX
function openGoprosPage() { videoPage = false; scrollFromVP = false; setTools('showobj'); }   // #389 VISUALS > GOPROS
function setVideoPage(on) { videoPage = on; if (!on) vd.pick = null; if (on) { toolsPage = null; vpLoad(); } drawMixScreen(); }
async function vpAct(what) {
  // #367 SKY OFF works without a thumbnail picked (it was behind this check: a desktop-only toast and nothing else), and
  // turns the whole panorama off: the sky setting, the DOME (#346, which kept it showing in passthrough); a video pano pauses
  if (what === 'skyoff') { if (skydome) skydome.active = false; settings.sky = 'off'; saveSettings(); syncSettingsUI(); if (dome.on) { dome.on = false; saveDome(); } applySky(); drawMixScreen(); return; }   // applySky pauses a video pano while hidden
  const name = vpSel; if (!name) { toast('Pick a thumbnail first'); return; }
  const vpFolder = videoPageFolder();   // #224 the Pano tab holds two library folders (local, shadows the tab name)
  if (what === 'sky') return panoToDome(vpFolder, name);   // #731 SKY = the picked pano as the sky AND the DOME (a thumbnail tap only picks it)
  if (what === 'skyground') {
    if (!skydome) return;
    const gf = await media.getFile(vpFolder, name);
    if (!gf) return;
    try {
      const bmp = await createImageBitmap(gf);
      skydome.setCustomGround(bmp);
      if (!skydome.active) activateSkyDome(true);
      else drawMixScreen();
      toast('SkyDome ground patch: ' + name, 2200);
    } catch (e) { toast('Ground image failed: ' + e.message, 3000); }
    return;
  }
  if (what === 'skycutout') {
    const gf = await media.getFile(vpFolder, name);
    if (!gf) return;
    try {
      const full = await createImageBitmap(gf, { imageOrientation: 'flipY' });
      const [w, h] = skybox.fit(full.width, full.height);
      const bmp = (w === full.width && h === full.height) ? full : await createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
      if (bmp !== full) full.close();
      skybox.setOverlay(bmp);
      if (skydome) {
        skydome.set('ground', 'off');   // let the equirectangular cutout's own flattened floor take over
        if (!skydome.active) activateSkyDome(true);
        else drawMixScreen();
      } else drawMixScreen();
      toast('Alpha-cutout overlay: ' + name, 2400);
    } catch (e) { toast('Cutout overlay failed: ' + e.message, 3000); }
    return;
  }
  if (what === 'panoadd') { if (cine) { const n = cine.addPano(vpFolder, name); toast(`PANO LIST: ${n} item${n > 1 ? 's' : ''} (${name})`, 2000); drawMixScreen(); } return; }
  if (what === 'panolist') { videoPage = false; setTools('panolist'); return; }
  if (what === 'light') return lightPhone(vpFolder, name);   // #214
  const lpItem = vpItems.find(i => i.name === name && i.loopId);   // #441 a grabbed loop: only the CYCLOWALL
  if (what === 'portal') { if (lpItem) { toast('A grabbed loop plays on the CYCLOWALL: set SCREEN to CYCLOWALL', 2500); return; } pScrSet(vpFolder === 'Images' ? 'image' : 'video', name, vpFolder); return; }   // #589
  if (lpItem) { const L = grab.loops.find(x => x.id === lpItem.loopId); if (what === 'lednow' || what === 'ledadd') { if (L) showLoop(L); } else toast('A grabbed loop plays on the CYCLOWALL (CYCLOWALL NOW)', 2500); return; }
  const f = await media.getFile(vpFolder, name); if (!f) return;
  if (what === 'deckA' || what === 'deckB') {
    const d = decks[what === 'deckA' ? 0 : 1];
    if (!d.record) { toast(`No record on ${d.name}: put one on first`); return; }
    vvOverride[d.i] = { rec: d.record, name }; toast(`${d.name}: ${name} (until this record comes off)`, 2500);
  } else if (what === 'lednow') { ledSrc.set(f.name, vpFolder); led.play(f, !led.files.length); clipsMode(); }   // #546 plays now without joining the CYCLOWALL LIST (+ CYCLOWALL builds the list); with a list it carries on with the list after this clip, else it loops
  else if (what === 'ledadd') { const n = led.add(f); ledSrc.set(f.name, vpFolder); saveLedList(); toast(`CYCLOWALL playlist: ${n} item${n > 1 ? 's' : ''} (CYCLOWALL LIST to see it)`, 2000); }
  drawMixScreen();
}
// #188 CAMERA tab: the spectator phone's virtual set, key and Look match, changed from here; the phone applies each
// change and reports back (spect.cam), so this page always shows the phone's real values.
const CAM_ROWS = [
  [['Strength', 'key', 'thr', 0.01], ['Softness', 'key', 'soft', 0.01], ['Spill', 'key', 'spill', 0.05], ['Light wrap', 'key', 'wrap', 0.05]],
  [['Colour match', 'key', 'cmatch', 0.05], ['Look strength', 'look', 'strength', 0.05], ['Grain', 'look', 'grain', 0.05], ['Key colour', 'key', 'col', 1]],   // #347 green / blue / magenta
];
function wrapText(g, s, x, y, w, lh, max) {   // #198 word-wrapped text (portrait pages); the last line is cut with …
  const words = s.split(' '); let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const t = line ? line + ' ' + words[i] : words[i];
    if (line && g.measureText(t).width > w) {
      if (n === max - 1) { fitText2(g, [line, ...words.slice(i)].join(' '), x, y + n * lh, w); return n + 1; }
      g.fillText(line, x, y + n * lh); n++; line = words[i];
    } else line = t;
  }
  if (line) { fitText2(g, line, x, y + n * lh, w); n++; }
  return n;
}
function drawCamTab(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  const cs = spect && spect.cam, dim = !cs;
  const send = o => { if (spect && spect.camSet) spect.camSet(o); };
  const top = [
    ['SET', cs && cs.set, () => send({ what: 'set', v: !cs.set })],
    ['AUTO KEY', false, () => { send({ what: 'auto' }); toast('Auto key: point the phone at the empty key screen', 3000); }],
    ['MATTE', cs && cs.matte, () => send({ what: 'matte', v: !cs.matte })],
    ['PREVIEW', pvWanted, () => setPreview(!pvWanted)],
    ['LOOK', cs && cs.L && cs.L.on, () => send({ what: 'look', key: 'on', v: !cs.L.on })],
    ['ROOM LIGHT', cs && cs.L && cs.L.room, () => send({ what: 'look', key: 'room', v: !cs.L.room })],
  ];
  const per = P ? 3 : 6, bw = (W - 16 - (per - 1) * 6) / per;   // portrait: 3 rows of 3 (#209: was 2)
  top.forEach(([label, on, act], i) => {
    const off = dim && label !== 'PREVIEW';   // #387 PerfCap moved to its own page (VJ TOOLS > PERFCAP)
    btn(8 + (i % per) * (bw + 6), y0 + Math.floor(i / per) * 42, bw, 36, label, !!on, off ? null : act, off);
  });
  const cols = P ? [CAM_ROWS.flat()] : CAM_ROWS, colW = P ? W - 16 : (W - 24) / 2, ry = y0 + (P ? 92 : 46);
  cols.forEach((col, ci) => col.forEach(([label, what, key, step], ri) => {
    const cx = 8 + ci * (colW + 8), cy = ry + ri * 42;
    g.fillStyle = '#0d1422'; g.fillRect(cx, cy, colW, 36);
    g.fillStyle = dim ? '#56627a' : '#dfe6f2'; g.font = '600 17px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(label, cx + 10, cy + 19);
    const src = cs ? (what === 'key' ? cs.K : cs.L) : null, v = src ? src[key] : null;
    g.textAlign = 'right'; g.fillStyle = dim ? '#56627a' : '#fff'; g.font = '700 18px ui-monospace, monospace';
    g.fillText(key === 'col' ? (cs ? KEY_LABEL[v || 0] : '--') : v == null ? '--' : what === 'look' ? Math.round(v * 100) + '%' : v.toFixed(2), cx + colW - 110, cy + 19);
    g.textBaseline = 'alphabetic';
    const bump = d => () => { const nv = key === 'col' ? ((v || 0) + d + 3) % 3 : Math.round((v + d) * 1000) / 1000; src[key] = nv; send({ what, key, v: nv }); drawMixScreen(); };   // #347 key colour cycles
    btn(cx + colW - 100, cy + 2, 44, 32, '−', false, dim ? null : bump(-step), dim);
    btn(cx + colW - 50, cy + 2, 44, 32, '+', false, dim ? null : bump(step), dim);
  }));
  g.textAlign = 'left'; g.font = '500 15px system-ui'; g.fillStyle = cs ? '#8c96a8' : '#c9a040';
  const pcTxt = '';   // #387 PerfCap's time and size are on its own page
  const stTxt = pcTxt + (!cs ? 'Phone not connected: Settings > Phone / DirroVJ link On, then Connect on the phone and start its camera.'
    : cs.fixed ? `Phone ${cs.fps} fps · fixed camera (${cs.fcam === 'user' ? 'selfie' : 'main'}) · ${cs.fcal ? 'calibrating' : cs.cal ? 'calibrated' + (cs.fpx != null ? ' ' + cs.fpx + ' px' : '') : 'plain camera, not calibrated'}` + (pvWanted ? (performance.now() - pvLast < 2000 ? ' · preview live' : ' · preview waiting') : '')   // #213
    : `Phone ${cs.fps} fps${cs.late ? ` (${cs.late} late/s)` : ''} · ${cs.ar ? 'camera on' : 'camera not started'} · ${cs.cal ? 'calibrated' : 'not calibrated'}${cs.can ? '' : ' · no camera access'}` + (pvWanted ? (performance.now() - pvLast < 2000 ? ' · preview live' : ' · preview waiting') : ''));
  const extra = cs ? (cs.fixed ? 'Fixed camera: the key settings drive the PHONE CAM green screen (TWITCH > PHONE CAM SETUP)' : [cs.auto, cs.look].filter(Boolean).join(' · ')) : '';
  if (P) {   // portrait: the status lines wrap under the steppers
    let y = ry + CAM_ROWS.flat().length * 42 + 24;
    y += wrapText(g, stTxt, 12, y, W - 24, 20, 5) * 20 + 8;
    if (extra) { g.fillStyle = '#56627a'; g.font = '500 13px system-ui'; wrapText(g, extra, 12, y, W - 24, 18, 4); }
    return;
  }
  fitText2(g, stTxt, 12, H - 30, W - 24);
  if (extra) { g.fillStyle = '#56627a'; g.font = '500 13px system-ui'; fitText2(g, extra, 12, H - 10, W - 24); }
}
// ---- #214 LOOK tab (VIDEO page): the fixed-camera phone's look without AR, changed from here while the PREVIEW
// pop-up shows the phone's picture. Grade / grain (camera grade from the plain video), ambient level, the 360 light
// photo (pick it in the PANO tab, LIGHT PHONE: copied to the phone if it hasn't got it) and the key light by hand.
// The phone saves it all per camera (main / selfie) and reports back (cst.FL), so this page shows its real values.
const LOOK_ROWS = [
  [['Grade', 'strength', 0.05, 'pct'], ['Grain', 'grain', 0.05, 'pct'], ['Ambient', 'amb', 0.05, 'x'], ['Photo turn', 'envTurn', 15, 'deg']],
  [['Light turn', 'kTurn', 15, 'deg'], ['Light height', 'kHeight', 5, 'deg'], ['Light power', 'kInt', 0.1, 'x'], ['Light colour', 'kTemp', 250, 'K']],
];
let lightBusy = '', lookPage = 'look';   // #217 LOOK tab pages: 'look' (light / grade) or 'nudge' (the fixed camera's pose)
const NUDGE_ROWS = [
  [['Move', 'x-', '◀', 'x+', '▶'], ['Up / down', 'y+', '▲', 'y-', '▼'], ['Near / far', 'z-', 'NEAR', 'z+', 'FAR'], ['Zoom', 'fov-', 'IN', 'fov+', 'OUT']],
  [['Turn', 'yaw+', '⟲', 'yaw-', '⟳'], ['Tilt', 'pitch+', 'UP', 'pitch-', 'DOWN'], ['Roll', 'roll+', '⟲', 'roll-', '⟳']],
];
// #391 a video pano lights the phone from one still frame: frame 61 (2 s at 30 fps, past any fade-in), saved to PANO as '<name> light frame.jpg'
async function lightFrame(name) {
  const out = name.replace(/\.[^.]+$/, '') + ' light frame.jpg';
  if ((await media.list('Pano')).some(i => i.name === out)) return out;
  const f = await media.getFile('Video pano', name); if (!f) throw new Error('video pano not found');
  const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; const url = URL.createObjectURL(f); v.src = url;
  try {
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('this video does not play here')); });
    const t = Math.min(61 / 30, Math.max(0, (v.duration || 3) - 0.1));
    await new Promise(res => { v.onseeked = res; v.currentTime = t; setTimeout(res, 4000); });
    const W = Math.min(2048, v.videoWidth), c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * v.videoHeight / v.videoWidth);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.92)); if (!blob) throw new Error('could not grab a frame');
    await media.importFile('Pano', new File([blob], out, { type: 'image/jpeg' }));
  } finally { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); }
  return out;
}
async function lightPhone(folder, name) {
  const cs = spect && spect.cam;
  if (!cs || !cs.fixed) { toast('Start Fixed camera on the phone first (the light belongs to its camera)', 3500); return; }
  if (!spect.syncCopy) return;
  if (folder === 'Video pano') {
    toast('Grabbing a still frame for the light…', 2500);
    try { name = await lightFrame(name); folder = 'Pano'; } catch (e) { toast('LIGHT PHONE: ' + e.message, 4000); return; }
  }
  lightBusy = name; drawMixScreen(); toast(`Sending ${name} to the phone…`, 2500);
  let res = null;
  try { res = await spect.syncCopy([{ f: folder, n: name, q: true, p: false }], st => { lightBusy = `${name} ${st.pct || 0}%`; if (videoPage) drawMixScreen(); }); }
  catch (e) { res = { err: e.message }; }
  lightBusy = '';
  if (res && res.err) { toast('LIGHT PHONE: ' + res.err, 4000); drawMixScreen(); return; }
  spect.camSet({ what: 'flook', key: 'env', v: folder + '/' + name });
  toast(`Phone lit by ${name}: turn it with PHOTO TURN to match the room`, 3500);
  vpFolder = 'Look'; vpLoad();
}
// #220 DJ CAM tab: the LED wall's virtual camera (angle, mirror) and the avatar
function setDjPreset(k) { djSet.preset = k; if (djcam) djcam.preset = k; const gpOn = !streamer || (streamer.source === 'show' && (!streamer.stu.on || streamer.stu.mode === 'show')) || (streamer.stu.on && streamer.stu.mode === 'cam');   /* #735 */ if (gopro) gopro.setOn(gpOn && k === 'gopro'); if (gopro2) gopro2.setOn(gpOn && k === 'gopro2'); saveDjSet(); drawMixScreen(); }   // #338 / #530 the GOPRO angle = the GoPro object out
function setDjMirror(on) { djSet.mirror = on; saveDjSet(); drawMixScreen(); }
function setDjAvatar(on) { djSet.avatar = on; saveDjSet(); if (avatar) avatar.root.visible = on; drawMixScreen(); }
// #278 (avatar-stage-plan.md step 1): the robot DJ on the spectator phone. The phone already gets the head and the
// hands / controllers every state tick (rig-local); this adds the mic level, which hand is which and the controllers'
// trigger / grip values and tip balls, so the phone poses its own copy of the robot (the Quest only sends numbers).
function phoneRobotState() {
  if (!djSet.phoneRobot || !renderer.xr.isPresenting || !xr) return undefined;
  if (streamer && streamer.stuRun && streamer.stu.mode !== 'show') return undefined;   // #385 LIVE DJ! / LIVE KEY!: the real DJ is on camera, no robot on the S8
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, c = [];
  for (const st of xr.inputs) {
    if (!st.connected || st.isHand || !st.source || !st.source.gamepad) continue;
    const b = st.source.gamepad.buttons, t = rig.worldToLocal(st.tip.clone());
    c.push([st.i, r2(b[0] ? b[0].value : 0), r2(b[1] ? b[1].value : 0), r3(t.x), r3(t.y), r3(t.z)]);
  }
  return { m: r3(micLevel()), hs: xr.inputs.map(st => st.connected && st.source ? (st.source.handedness || '')[0] || '' : ''), c };
}
function setPhoneRobot(on) { djSet.phoneRobot = on; saveDjSet(); drawMixScreen(); toast(on ? 'Robot on the phone: on (shows while the headset is in VR)' : 'Robot on the phone: off', 2500); }
function setDjStyle(st) { djSet.style = st; saveDjSet(); useAvatarStyle(st); drawMixScreen(); }
function nextDjStyle() { const i = AVATAR_ORDER.indexOf(djSet.style); const st = AVATAR_ORDER[(i + 1) % AVATAR_ORDER.length]; setDjStyle(st); toast('Avatar: ' + AVATAR_STYLES[st].label, 1800); }   // #539
function drawDjCamTab(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  const on = ledMode === 'cam';
  const top = [
    ['CYCLOWALL DirroDj📹', on, toggleDjCam],   // #240, #537 was LED CAM; #538 off = back to what the CYCLOWALL showed, not CYCLOWALL OFF
    ['MIRROR', djSet.mirror, () => setDjMirror(!djSet.mirror)],
    ['AVATAR', djSet.avatar, () => setDjAvatar(!djSet.avatar)],
    ['STYLE: ' + (AVATAR_STYLES[djSet.style] || AVATAR_STYLES.robot).label, false, nextDjStyle],   // #539 ROBOT / DIRROFACE / DIRROCROW
    ['ROBOT ON PHONE', !!djSet.phoneRobot, () => setPhoneRobot(!djSet.phoneRobot)],   // #278
  ];
  const per = P ? 3 : top.length, bw = (W - 16 - (per - 1) * 6) / per, tr = Math.ceil(top.length / per);   // #278: five across (#349 portrait: 3 + 2)
  top.forEach(([label, o, act], i) => btn(P && i >= per ? 8 + (i - per) * ((W - 16 - 6) / 2 + 6) : 8 + (i % per) * (bw + 6), y0 + Math.floor(i / per) * 42, P && i >= per ? (W - 16 - 6) / 2 : bw, 36, label, !!o, act));
  const y0b = y0 + (tr - 1) * 42;
  const keys = Object.keys(CAM_PRESETS), pp = P ? 2 : 4, pw = (W - 16 - (pp - 1) * 6) / pp;
  keys.forEach((k, i) => btn(8 + (i % pp) * (pw + 6), y0b + 50 + Math.floor(i / pp) * 42, pw, 36, CAM_PRESETS[k].label, djSet.preset === k, k === 'gopro' ? goproAngleTap : () => setDjPreset(k)));   // #338 GOPRO: double-tap = back to the start
  const ty = y0b + 50 + Math.ceil(keys.length / pp) * 42 + 18;
  g.fillStyle = '#8c96a8'; g.font = '500 16px system-ui'; g.textAlign = 'left';
  const av = !avatar ? 'no avatar' : avatar.status === 'ready' ? 'avatar ready' : 'avatar ' + avatar.status;
  const lines = [`${av} · ${on && djcam ? `cam ${djcam.ms.toFixed(1)} ms a frame (every 3rd headset frame)` : 'CYCLOWALL not on DirroDj📹'}`,
    'Look at the CYCLOWALL to put the camera in the Meta cast.'];
  lines.forEach((t, i) => fitText2(g, t, 12, Math.min(H - 12, ty + i * 24), W - 24));
}
function drawLookTab(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  const cs = spect && spect.cam, F = cs && cs.FL, dim = !F;
  const send = (key, v) => { if (spect && spect.camSet) spect.camSet({ what: 'flook', key, v }); };
  const X = cs && cs.FX, nudgeOn = lookPage === 'nudge', setPage = pg => () => { lookPage = pg; drawMixScreen(); };
  const nsend = (key, v) => { if (spect && spect.camSet) spect.camSet({ what: 'fnudge', key, v }); };
  const top = nudgeOn ? [
    ['◀ LOOK', false, setPage('look')],
    ['PREVIEW', pvWanted, () => setPreview(!pvWanted)],
    [X && X.cal ? 'CANCEL CAL' : 'CALIBRATE', !!(X && X.cal), () => nsend('cal', true)],
    [X && X.coarse ? 'STEP: COARSE' : 'STEP: FINE', !!(X && X.coarse), () => { X.coarse = !X.coarse; nsend('coarse', X.coarse); drawMixScreen(); }],
    ['RESET VIEW', false, () => { toast('Reset view: tap again within 3 s to confirm', 2500); if (performance.now() - (drawLookTab.rv || 0) < 3000) { drawLookTab.rv = 0; nsend('reset', true); } else drawLookTab.rv = performance.now(); }],
  ] : [
    ['LOOK', F && F.on, () => send('on', !F.on)],
    ['PREVIEW', pvWanted, () => setPreview(!pvWanted)],
    ['PHOTO KEY', false, () => send('keyFromPano', true), !(F && F.envOK)],
    ['PHOTO OFF', false, () => send('env', ''), !(F && F.env)],
    ['RESET', false, () => send('reset', true)],
    ['NUDGE ▶', false, setPage('nudge')],
  ];
  const per = P ? 3 : 6, bw = (W - 16 - (per - 1) * 6) / per;
  top.forEach(([label, on, act, off], i) => {
    const d = (dim && label !== 'PREVIEW' && label !== '◀ LOOK' && label !== 'NUDGE ▶') || off;
    btn(8 + (i % per) * (bw + 6), y0 + Math.floor(i / per) * 42, bw, 36, label, !!on, d ? null : act, d);
  });
  if (nudgeOn) {   // #217 the fixed camera's nudges, one step per tap (STEP: COARSE for big moves); saved on the phone
    const cols = P ? [NUDGE_ROWS.flat()] : NUDGE_ROWS, colW = P ? W - 16 : (W - 24) / 2, ry = y0 + (P ? 92 : 46), off = !X;
    cols.forEach((col, ci) => col.forEach(([label, k1, t1, k2, t2], ri) => {
      const cx = 8 + ci * (colW + 8), cy = ry + ri * 42;
      g.fillStyle = '#0d1422'; g.fillRect(cx, cy, colW, 36);
      g.fillStyle = off ? '#56627a' : '#dfe6f2'; g.font = P ? '600 15px system-ui' : '600 17px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(label, cx + 10, cy + 19); g.textBaseline = 'alphabetic';
      btn(cx + colW - 150, cy + 2, 70, 32, t1, false, off ? null : () => nsend(k1), off);
      btn(cx + colW - 74, cy + 2, 70, 32, t2, false, off ? null : () => nsend(k2), off);
    }));
    const rows = P ? NUDGE_ROWS.flat().length : NUDGE_ROWS[0].length, y = ry + rows * 42 + (P ? 22 : 14);
    g.textAlign = 'left'; g.font = '500 15px system-ui'; g.fillStyle = X ? '#8c96a8' : '#c9a040';
    const txt = !cs ? 'Phone not connected.' : !X ? 'Start Fixed camera on the phone (tripod mode) to nudge its view from here.'
      : `Zoom ${X.fov}° · ${X.coarse ? 'coarse' : 'fine'} steps · ${X.cal ? 'calibrating (touch the points)' : cs.cal ? 'calibrated' + (cs.fpx != null ? ' ' + cs.fpx + ' px' : '') : 'not calibrated'} · Tip: hands on the platters, nudge until the virtual hands sit on yours`;
    wrapText(g, txt, 12, y, W - 24, 20, P ? 5 : 2);
    return;
  }
  const cols = P ? [LOOK_ROWS.flat()] : LOOK_ROWS, colW = P ? W - 16 : (W - 24) / 2, ry = y0 + (P ? 92 : 46);
  const fmtV = (k, v, u) => v == null ? '--' : u === 'pct' ? Math.round(v * 100) + '%' : u === 'deg' ? Math.round(v) + '°' : u === 'K' ? (F && F.kRGB ? 'photo' : Math.round(v) + 'K') : (+v).toFixed(2);
  cols.forEach((col, ci) => col.forEach(([label, key, step, u], ri) => {
    const cx = 8 + ci * (colW + 8), cy = ry + ri * 42, v = F ? F[key] : null, off = dim || (key === 'envTurn' && !F.env);
    g.fillStyle = '#0d1422'; g.fillRect(cx, cy, colW, 36);
    g.fillStyle = off ? '#56627a' : '#dfe6f2'; g.font = P ? '600 15px system-ui' : '600 17px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(label, cx + 10, cy + 19);
    g.textAlign = 'right'; g.fillStyle = off ? '#56627a' : '#fff'; g.font = P ? '700 15px ui-monospace, monospace' : '700 18px ui-monospace, monospace';
    g.fillText(fmtV(key, v, u), cx + colW - 106, cy + 19); g.textBaseline = 'alphabetic';
    const bump = d => () => { const nv = Math.round((v + d) * 1000) / 1000; F[key] = nv; if (key === 'kTemp') F.kRGB = null; send(key, nv); drawMixScreen(); };
    btn(cx + colW - 100, cy + 2, 44, 32, '−', false, off ? null : bump(-step), off);
    btn(cx + colW - 50, cy + 2, 44, 32, '+', false, off ? null : bump(step), off);
  }));
  const rows = P ? LOOK_ROWS.flat().length : LOOK_ROWS[0].length;
  let y = ry + rows * 42 + (P ? 22 : 14);
  g.textAlign = 'left'; g.font = '500 15px system-ui'; g.fillStyle = F ? '#8c96a8' : '#c9a040';
  const photo = F ? (F.env ? (F.envOK ? F.env.split('/').pop() : (F.envMsg || 'loading…')) : 'none (PANO tab: pick one, LIGHT PHONE)') : '';
  const txt = !cs ? 'Phone not connected: Settings > Phone / DirroVJ link On, then Connect on the phone.'
    : !F ? 'Start Fixed camera on the phone (tripod mode): this page sets its look. AR mode uses the CAMERA tab.'
    : `${F.cam === 'user' ? 'Selfie' : 'Main'} camera (saved for it) · 360 light photo: ${photo}` + (lightBusy ? ` · sending ${lightBusy}` : '') + (cs.flErr ? ' · ' + cs.flErr : '');
  if (P) wrapText(g, txt, 12, y, W - 24, 20, 5); else { wrapText(g, txt, 12, y, W - 24, 20, 2); }
}
// ---- #206 SYNC tab (VIDEO page): both libraries side by side (Quest and phone), pick items, COPY puts each one on the
// side that doesn't have it. Only adds (spectator-host.js syncList / syncCopy); a name on both sides is left alone.
let syncItems = null, syncMsg = '', syncPg = 0, syncAll = false;
// #218 PREP COVERS: every cover of the crate's current list (playlist or search) to the phone ahead of a gig
const prep = { on: false, i: 0, n: 0, sent: 0, stop: false };
async function prepCovers() {
  if (prep.on) { prep.stop = true; return; }
  if (!spect || !spect.prepCovers) { syncMsg = 'Phone / DirroVJ link is off: Settings > Phone / DirroVJ link On, then Connect on the phone.'; drawMixScreen(); return; }
  const tracks = new Map();
  for (const r of currentList()) { const t = r && !r.missing && (r.sides.A || r.sides.B); if (t && !t.missing) { const k = coverKey(t); coverTracks.set(k, t); tracks.set(k, t); } }
  Object.assign(prep, { on: true, i: 0, n: tracks.size, sent: 0, stop: false }); drawMixScreen();
  try {
    await spect.prepCovers([...tracks.keys()], st => { Object.assign(prep, st); syncMsg = `Covers to the phone: ${prep.i} of ${prep.n} checked, ${prep.sent} sent`; if (videoPage) drawMixScreen(); return prep.stop; });
    syncMsg = `Covers ready on the phone: ${prep.n} tracks (${prep.sent} new)` + (prep.stop ? ' · stopped' : '');
  } catch (e) { syncMsg = 'PREP COVERS: ' + e.message; }
  prep.on = false; drawMixScreen();
}
const syncSel = new Set();   // 'folder/name'
const SYNC_TAG = { Pano: 'PANO', 'Video pano': 'VPANO', Video: 'VIDEO', Images: 'IMG' };
function syncExtras() {   // the Quest's VideoVinyl clips stored with its songs (headset library), offered as Video items
  if (settings.source !== 'headset') return [];
  return [...vvIndex.values()].map(p => ({ f: 'Video', n: p.split('/').pop(), get: () => store.readFile(p) }));
}
async function syncLoad() {
  syncMsg = 'Reading both libraries…'; drawMixScreen();
  if (!spect || !spect.syncList) { syncItems = null; syncMsg = 'Phone / DirroVJ link is off: Settings > Phone / DirroVJ link On, then Connect on the phone.'; drawMixScreen(); return; }
  try { syncItems = await spect.syncList(syncExtras); syncMsg = ''; for (const k of [...syncSel]) if (!syncItems.some(i => i.f + '/' + i.n === k && i.q !== i.p)) syncSel.delete(k); }
  catch (e) { syncItems = null; syncMsg = e.message; }
  drawMixScreen();
}
async function syncCopy() {
  if (!spect || !syncItems || (spect.sync && spect.sync.on)) return;
  const pick = syncItems.filter(i => syncSel.has(i.f + '/' + i.n) && i.q !== i.p); if (!pick.length) return;
  try { await spect.syncCopy(pick, () => drawMixScreen()); } catch (e) { syncMsg = e.message; }
  syncSel.clear(); await syncLoad();
}
function drawSyncTab(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  const sy = spect && spect.sync, busy = !!(sy && sy.on);
  const shown = (syncItems || []).filter(i => syncAll || i.q !== i.p);
  const cols = P ? 1 : 2, rows = P ? 18 : 7, per = cols * rows, RH = 26, colW = (W - (P ? 44 : 16) - (cols - 1) * 8) / cols, x0 = P ? 22 : 8;
  const pages = Math.max(1, Math.ceil(shown.length / per)); syncPg = Math.min(syncPg, pages - 1);
  g.textBaseline = 'middle';
  shown.slice(syncPg * per, syncPg * per + per).forEach((it, i) => {
    const cx = x0 + Math.floor(i / rows) * (colW + 8), cy = y0 + (i % rows) * RH, key = it.f + '/' + it.n, can = it.q !== it.p && !busy, on = syncSel.has(key);
    g.fillStyle = on ? '#16304a' : '#0d1422'; g.fillRect(cx, cy, colW, RH - 3);
    g.strokeStyle = can ? '#8c96a8' : '#2e3850'; g.lineWidth = 2; g.strokeRect(cx + 6, cy + 5, 13, 13);
    if (on) { g.fillStyle = '#39a8ff'; g.fillRect(cx + 9, cy + 8, 7, 7); }
    g.textAlign = 'left'; g.font = '700 11px system-ui'; g.fillStyle = '#56627a'; g.fillText(SYNC_TAG[it.f] || it.f, cx + 26, cy + 12);
    g.font = '500 14px system-ui'; g.fillStyle = it.q !== it.p ? '#dfe6f2' : '#56627a';
    fitText2(g, it.n.replace(/\.[^.]+$/, ''), cx + 70, cy + 12, colW - 70 - 64);
    g.font = '700 13px system-ui'; g.textAlign = 'center';
    g.fillStyle = it.q ? '#40d080' : '#3a4252'; g.fillText('QUEST', cx + colW - 44, cy + 12);
    g.fillStyle = it.p ? '#40d080' : '#3a4252'; g.fillText('PH', cx + colW - 12, cy + 12);
    if (can) VP_HIT.push({ x: cx, y: cy, w: colW, h: RH - 3, act: () => { on ? syncSel.delete(key) : syncSel.add(key); drawMixScreen(); } });
  });
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  if (!shown.length) {
    g.fillStyle = '#8c96a8'; g.font = '500 16px system-ui';
    const t = syncMsg || (syncItems ? (syncItems.length ? 'Both have everything: nothing to copy (SHOW ALL lists it all).' : 'Both libraries are empty.') : '');
    wrapText(g, t, x0 + 8, y0 + 30, W - 2 * x0 - 16, 22, 4);
  }
  // status line: progress or the last result
  let stTxt = syncMsg && shown.length ? syncMsg : '';
  if (busy) stTxt = `${sy.dir === 'in' ? 'Phone → Quest' : 'Quest → phone'} ${sy.i} of ${sy.n}: ${sy.name} ${sy.pct}%`;
  else if (sy && sy.n && !syncMsg) stTxt = `Last copy: ${sy.done} copied${sy.skipped ? `, ${sy.skipped} skipped` : ''}${sy.err ? ' · stopped: ' + sy.err : ''}`;
  g.font = '500 13px system-ui'; g.fillStyle = busy ? '#40d080' : '#8c96a8';
  if (stTxt) fitText2(g, stTxt, x0 + 4, P ? H - 116 : H - 50, W - 2 * x0 - 8);
  // buttons
  const nSel = syncSel.size, bh = 36, missing = shown.filter(i => i.q !== i.p);
  const selAll = () => { const all = missing.every(i => syncSel.has(i.f + '/' + i.n)); for (const i of missing) all ? syncSel.delete(i.f + '/' + i.n) : syncSel.add(i.f + '/' + i.n); drawMixScreen(); };
  const b = [
    ['‹', false, () => { syncPg = Math.max(0, syncPg - 1); drawMixScreen(); }, syncPg === 0, 44],
    ['›', false, () => { syncPg = Math.min(pages - 1, syncPg + 1); drawMixScreen(); }, syncPg >= pages - 1, 44],
    ['SELECT ALL', false, selAll, busy || !missing.length, 0],
    [syncAll ? 'MISSING ONLY' : 'SHOW ALL', syncAll, () => { syncAll = !syncAll; syncPg = 0; drawMixScreen(); }, false, 0],
    ['REFRESH', false, () => syncLoad(), busy, 0],
    [busy ? `COPYING ${sy.i}/${sy.n}` : `COPY ${nSel || ''}`.trim(), busy, () => syncCopy(), busy || !nSel, 0],
    [prep.on ? `STOP ${prep.i}/${prep.n}` : (P ? 'COVERS' : 'PREP COVERS'), prep.on, () => prepCovers(), false, 0],   // #218
  ];
  const row = (list, y, x1, x2) => { const fixed = list.reduce((a, q) => a + (q[4] || 0), 0), flex = list.filter(q => !q[4]).length, w = (x2 - x1 - fixed - (list.length - 1) * 6) / Math.max(1, flex); let x = x1;
    for (const [label, on, act, dim, fw] of list) { const bw = fw || w; btn(x, y, bw, bh, label, on, dim ? null : act, dim); x += bw + 6; } };
  if (P) { row(b.slice(2, 5), H - 106, x0, W - x0); row([b[0], b[1], b[5], b[6]], H - 62, 26, W - 26); }
  else row(b, H - 44, 8, W - 8);
}
function drawVideoPage() {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait(), PER = vpPer();
  VP_HIT.length = 0;
  g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H);
  const btn = (x, y, w, h, label, on, act, dim) => {
    g.fillStyle = on ? selFill(label) : dim ? '#2a3140' : '#c9ced8'; g.fillRect(x, y, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : dim ? '#56627a' : '#3a4252';
    btnLabel(g, label, x, y, w, h, 17); g.textBaseline = 'alphabetic';   // #198 narrow portrait buttons (#349 two lines)
    if (act) VP_HIT.push({ x, y, w, h, act });
  };
  const pick = f => () => { vpFolder = f; vpSel = null; vpSelFolder = null; vpPg = 0; vpLoad(); };
  if (P) {   // #198 portrait: tabs in rows of 3 (#206: 3 rows, SYNC added, MIXER last); top and bottom keep clear of the corner L
    const tabs = ['Video', 'Images', 'Pano', 'Skydome', 'Fx'], tw = (W - 30 - 12) / 3;   // #859 + SKYDOME; #771 CLIPS, IMAGES, PANO, FX
    // #363 a top row of its own: title, then DJ MIXER and BACK at the top right; the tabs move down a row
    btn(22, 28, tw, 34, 'PREVIEW', monOn, () => setMonitor(!monOn));   // #389 the master PREVIEW (where the title was)
    btn(22 + (tw + 6), 28, tw, 34, 'MAIN MENU', false, () => setVideoPage(false));   // #603
    btn(22 + 2 * (tw + 6), 28, tw, 34, '◀ BACK', false, navCan() ? navBack : null, !navCan());
    const pos = i => [22 + (i % 3) * (tw + 6), 68 + Math.floor(i / 3) * 40];
    btn(...pos(0), tw, 34, 'CYCLOWALL ⁺¹', cycloState() === 'on', () => { videoPage = false; openCycloWall(); });   // #771 first: the wall and its generators
    tabs.forEach((f, i) => btn(...pos(i + 1), tw, 34, VP_TABS[f], f === vpFolder, pick(f)));
    btn(...pos(6), tw, 34, 'SCROLLER', !!(scroller && scroller.on), openScrollerFromVP);   // #859 row 3 slot 0 (y=148, clears y0=192)
  } else {
    let x = 8;
    btn(x, 8, 102, 32, 'CYCLOWALL ⁺¹', cycloState() === 'on', () => { videoPage = false; openCycloWall(); }); x += 106;
    for (const f of ['Video', 'Images', 'Pano', 'Skydome', 'Fx']) { const w = { Pano: 50, Skydome: 78, Video: 54, Images: 62, Fx: 38 }[f]; btn(x, 8, w, 32, VP_TABS[f], f === vpFolder, pick(f)); x += w + 4; }
    btn(x, 8, 76, 32, 'SCROLLER', !!(scroller && scroller.on), openScrollerFromVP); x += 80;
    btn(W - 8 - 64 - 4 - 68 - 4 - 84, 8, 84, 32, 'MAIN MENU', false, () => setVideoPage(false));
    btn(W - 8 - 64 - 4 - 68, 8, 68, 32, 'PREVIEW', monOn, () => setMonitor(!monOn));
    btn(W - 8 - 64, 8, 64, 32, '◀ BACK', false, navCan() ? navBack : null, !navCan());
  }
  const y0 = P ? 192 : 48;   // #363 portrait: one more header row
  if (vpFolder === 'Camera') { drawCamTab(btn, y0); return; }
  if (vpFolder === 'Sync') { drawSyncTab(btn, y0); return; }   // #206
  if (vpFolder === 'Look') { drawLookTab(btn, y0); return; }   // #214
  if (vpFolder === 'DJ Cam') { drawDjCamTab(btn, y0); return; }   // #220
  if (vpFolder === 'LedList') { drawLedList(btn, y0); return; }   // #222
  if (vpFolder === 'Skydome') { drawSkydomeTab(btn, y0); return; }   // #859
  if (vpFolder === 'Fx') { drawFxTab(btn, y0); return; }   // #379
  // thumbnails: 4 x 2 (portrait 2 x 6)
  const COLS = P ? 2 : 4, CW = (W - 16 - (COLS - 1) * 8) / COLS, TH = P ? 64 : 76, CH = TH + 20;
  const pages = Math.max(1, Math.ceil(vpItems.length / PER)); vpPg = Math.min(vpPg, pages - 1);
  if (!vpItems.length) {
    g.fillStyle = '#8c96a8'; g.font = '500 18px system-ui'; g.textAlign = 'left';
    const n = wrapText(g, `Nothing in ${vpFolder} on this headset yet.`, 16, y0 + 40, W - 32, 26, 3);
    wrapText(g, 'Add some on the start page (Add pictures / videos…), or on the phone: Library, Import, then Push to Quest.', 16, y0 + 48 + n * 26, W - 32, 24, 4);
  }
  const cur = settings.env === 'image' && settings.sky === 'on' ? settings.skyMedia : '';
  vpItems.slice(vpPg * PER, vpPg * PER + PER).forEach((it, i) => {
    const cx = 8 + (i % COLS) * (CW + 8), cy = y0 + Math.floor(i / COLS) * (CH + 6);
    const itF = it.folder || vpFolder, lp = it.loopId && grab.loops.find(x => x.id === it.loopId), t = it.loopId ? (lp && lp.thumb) : vpThumb(itF, it.name);
    g.fillStyle = '#121824'; g.fillRect(cx, cy, CW, TH);
    if (t && t !== 'loading') {   // cover the cell
      const s = Math.max(CW / t.width, TH / t.height), sw = CW / s, sh = TH / s;
      g.drawImage(t, (t.width - sw) / 2, (t.height - sh) / 2, sw, sh, cx, cy, CW, TH);
    }
    drawTypeBadge(g, cx + CW - 30, cy + TH - 22, itF === 'Video' || itF === 'Video pano');   // #224
    const on = [vvOverride[0], vvOverride[1]].map(o => o && vpFolder === 'Video' && o.name === it.name);
    const tag = lp ? (ledMode === 'retro' && ledFx.s === 'loop' && ledFx.loop === lp ? 'CYCLOWALL' : 'LOOP') : cur === itF + '/' + it.name ? 'SKY' : on[0] ? 'A' : on[1] ? 'B' : led.name === it.name ? 'CYCLOWALL' : '';
    if (tag) { g.fillStyle = '#40d080'; g.fillRect(cx + 4, cy + 4, 14 + tag.length * 11, 20); g.fillStyle = '#05070c'; g.font = '700 14px system-ui'; g.textAlign = 'left'; g.fillText(tag, cx + 9, cy + 19); }
    if (it.name === vpSel) { g.strokeStyle = '#39a8ff'; g.lineWidth = 4; g.strokeRect(cx + 2, cy + 2, CW - 4, TH + 16); }
    g.fillStyle = it.name === vpSel ? '#fff' : '#b8c0cf'; g.font = '500 14px system-ui'; g.textAlign = 'left';
    fitText2(g, it.name.replace(/\.[^.]+$/, ''), cx + 2, cy + TH + 15, CW - 4);
    if (vpDel === it.name) {   // #222 delete offer: red frame + X
      g.strokeStyle = '#ff3040'; g.lineWidth = 5; g.strokeRect(cx + 2, cy + 2, CW - 4, TH + 16);
      g.fillStyle = 'rgba(5,7,12,0.55)'; g.fillRect(cx, cy, CW, TH);
      const xs = 40, xx = cx + CW - xs - 4, xy = cy + 4;
      g.fillStyle = '#d0202c'; g.fillRect(xx, xy, xs, xs); g.strokeStyle = '#fff'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(xx + 11, xy + 11); g.lineTo(xx + xs - 11, xy + xs - 11); g.moveTo(xx + xs - 11, xy + 11); g.lineTo(xx + 11, xy + xs - 11); g.stroke();
      g.fillStyle = '#fff'; g.font = '700 13px system-ui'; g.textAlign = 'left'; g.fillText('DELETE?', cx + 6, cy + TH - 8);
      const folder = itF, name = it.name;
      VP_HIT.push({ x: xx - 4, y: xy - 4, w: xs + 8, h: xs + 8, del: true, act: () => deleteMedia(folder, name) });
    }
    VP_HIT.push({ x: cx, y: cy, w: CW, h: CH, item: it.name, act: () => {
      if (vd.pick != null && !it.loopId) { vdAssign(it.name); return; }
      const now = performance.now(), isDbl = vpLastTap.name === it.name && now - vpLastTap.t < 700;
      if (isDbl) {
        vpLastTap.name = ''; vpLastTap.t = 0; vpSel = it.name; vpSelFolder = itF;
        vpAct(vpFolder === 'Pano' || vpFolder === 'Video pano' ? 'sky' : 'lednow');
        drawMixScreen(); return;
      }
      vpLastTap.name = it.name; vpLastTap.t = now;
      vpSel = it.name === vpSel ? null : it.name; vpSelFolder = vpSel ? itF : null; drawMixScreen();
    } });
  });
  if (vd.pick != null) { g.strokeStyle = '#ff3040'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4); g.fillStyle = '#ff6070'; g.font = '700 15px system-ui'; g.textAlign = 'right'; g.fillText(`PICK THE MATTE FOR SLOT ${vd.pick + 1}`, W - 12, y0 + 12); }   // #442
  // bottom bar: pages, targets for this folder, LED mode (portrait: targets get a row of their own)
  const by = P ? H - 62 : H - 44, bh = 36, bx = P ? 26 : 8;
  btn(bx, by, 44, bh, '‹', false, () => { vpPg = Math.max(0, vpPg - 1); drawMixScreen(); }, vpPg === 0);
  btn(bx + 48, by, 44, bh, '›', false, () => { vpPg = Math.min(pages - 1, vpPg + 1); drawMixScreen(); }, vpPg >= pages - 1);
  const gLbl = dome.grade === 'miami' ? 'MIAMI' : dome.grade === 'tealorange' ? 'TEAL-ORG' : 'GRADE: OFF';
  const T = { Pano: [[dome.on ? 'DOME: ON' : 'DOME: OFF', 'dometog'], [dome.eac ? 'EAC: ON' : 'EAC: OFF', 'eactog'], [gLbl, 'panograde'], ['+ PANO LIST', 'panoadd'], [cine ? `PANO LIST (${cine.panoList.length})` : 'PANO LIST', 'panolist'], ['→ CUTOUT', 'skycutout']], 'Video pano': [[dome.on ? 'DOME: ON' : 'DOME: OFF', 'dometog'], [dome.eac ? 'EAC: ON' : 'EAC: OFF', 'eactog'], [gLbl, 'panograde'], ['+ PANO LIST', 'panoadd'], [cine ? `PANO LIST (${cine.panoList.length})` : 'PANO LIST', 'panolist']],   /* #769 tap a pano = it goes on the DOME; #797 EAC toggle; #858 PANO LIST; #860 → CUTOUT; #871 MIAMI / TEAL-ORANGE grade */
    Video: [['DECK A', 'deckA'], ['DECK B', 'deckB'], ['CYCLOWALL NOW', 'lednow'], ['+ CYCLOWALL', 'ledadd'], ['→ PORTAL', 'portal']], Images: [['CYCLOWALL NOW', 'lednow'], ['+ CYCLOWALL', 'ledadd'], ['→ PORTAL', 'portal'], ['→ GROUND', 'skyground'], ['→ CUTOUT', 'skycutout']] }[vpFolder];   // #589 → PORTAL; #859 → GROUND; #860 → CUTOUT
  const hasList0 = vpFolder === 'Video' || vpFolder === 'Images';
  const availW = P ? (W - 16) : ((hasList0 ? 516 : (W - 8 - 140 - 6)) - 104);
  const tw = Math.floor((availW - (T.length - 1) * 5) / T.length), ty = P ? H - 106 : by;   // #589/#871 auto-fit full bottom bar width cleanly
  let x = P ? 8 : 104;
  for (const [label, what] of T) { const dim = !vpSel && what !== 'dometog' && what !== 'eactog' && what !== 'panolist' && what !== 'panograde'; btn(x, ty, tw, bh, label, what === 'dometog' ? !!dome.on : what === 'eactog' ? !!dome.eac : what === 'panograde' ? dome.grade !== 'off' : what === 'panolist' ? !!(cine && cine.panoList.length) : false, dim ? null : what === 'dometog' ? () => { if (dome.on) vpAct('skyoff'); else if (vpSel) vpAct('sky'); else { setBackdrop('dome'); drawMixScreen(); } } : what === 'eactog' ? () => { setDomeEac(!dome.eac); settings.skyType = dome.eac ? 'eac' : isEacName(settings.skyFile) ? 'mono' : 'auto'; saveSettings(); saveSkyPrefs(); syncSettingsUI();   /* #821 remembered for this file */ toast('Dome projection: ' + (dome.eac ? 'YouTube EAC (3×2)' : 'Equirectangular'), 1800); } : what === 'panograde' ? () => { const ord = ['off', 'miami', 'tealorange']; dome.grade = ord[(ord.indexOf(dome.grade || 'off') + 1) % ord.length]; skybox.setColorGrade(dome.grade); saveDome(); drawMixScreen(); toast('Pano grade: ' + (dome.grade === 'tealorange' ? 'TEAL-ORANGE' : dome.grade.toUpperCase()), 1500); } : () => vpAct(what), dim); x += tw + 5; }
  if (vpFolder === 'Pano') {   // #379 PANO SPIN 0 to 5 (degrees a second); landscape: between the SKY buttons and the LED button, portrait: a row of its own
    // #596 / #597 three bars: PANO TURN, EXPOSURE (the same DOME EXPOSURE as PORTALS SETUP) and SPEED (video panos);
    // landscape: a full-width row above the buttons; portrait: TURN + EXPOSURE, then SPEED under them
    // #836 two rows (landscape): TURN, EXPOSURE, GAMMA / SPEED, LIGHT EVERY, FROM>, <TO. Portrait: four rows of two.
    const pr = settings.panoRate || 1, F = vpSelFolder || 'Video pano', dle = settings.domeLightSec ?? 30, di = Math.max(0, DL_EVERY.indexOf(dle));
    const S = [
      [P ? 'TURN' : 'PANO TURN', settings.skyTurn / 359, `${settings.skyTurn}°`, v => setSkyTurn(v * 359)],
      [P ? 'EV' : 'EXPOSURE', (dome.ev + 3) / 4, `${dome.ev > 0 ? '+' : ''}${dome.ev.toFixed(2)}`, v => setDomeEv(-3 + v * 4)],
      ['GAMMA', gamPos(dome.gam), dome.gam.toFixed(2), v => setDomeGam(gamOf(v))],
      ['SHARP', dome.sharp, `${Math.round(dome.sharp * 100)}%`, v => setDomeSharp(v)],
      ['SPEED', RATES.indexOf(pr) / (RATES.length - 1), rateTxt(pr), v => setRate('panoRate', RATES[Math.round(v * (RATES.length - 1))])],
      ['LIGHT', di / (DL_EVERY.length - 1), dle ? dle + ' s' : 'ONCE', v => { settings.domeLightSec = DL_EVERY[Math.round(v * (DL_EVERY.length - 1))]; saveSettings(); drawMixScreen(); }, settings.domeLight === false],   // #834 LIGHT EVERY (moved here from PORTALS SETUP)
    ];
    const rw = P ? W - 52 : W - 16, rx = P ? 26 : 8;
    if (P) {
      const hw = (rw - 8) / 2, y1 = H - 238;
      S.forEach((q, i) => tSlider(g, rx + (i % 2) * (hw + 8), y1 + Math.floor(i / 2) * 44, hw, bh, q[0], q[1], q[2], q[3], !!q[4], 70));
      startSlider(g, rx + hw + 8, y1 + 88, hw, bh, F); endSlider(g, rx, y1 + 132, hw, bh, F);
    } else {
      const r1 = by - 2 * bh - 18, r2 = by - bh - 10, w3 = (rw - 16) / 3, w4 = (rw - 24) / 4;
      for (let i = 0; i < 3; i++) tSlider(g, rx + i * (w3 + 8), r1, w3, bh, S[i][0], S[i][1], S[i][2], S[i][3], false, 100);
      for (let i = 3; i < 5; i++) tSlider(g, rx + (i - 3) * (w4 + 8), r2, w4, bh, S[i][0], S[i][1], S[i][2], S[i][3], !!S[i][4], 62);
      startSlider(g, rx + 2 * (w4 + 8), r2, w4, bh, F); endSlider(g, rx + 3 * (w4 + 8), r2, w4, bh, F);
    }
  }
  if (vpFolder === 'Video') {   // #597 SPEED for the clips (CYCLOWALL / LED wall, SCREEN portals): a row of its own above the buttons
    const vr = settings.vidRate || 1;
    { const sw = P ? (W - 60) / 2 : (W - 24) / 2; startSlider(g, (P ? 26 : 8) + sw + 8, P ? H - 150 : by - bh - 10, sw, bh, 'Video'); }   // #832
    tSlider(g, P ? 26 : 8, P ? H - 150 : by - bh - 10, P ? (W - 60) / 2 : (W - 24) / 2, bh, 'CLIP SPEED', RATES.indexOf(vr) / (RATES.length - 1), rateTxt(vr), v => setRate('vidRate', RATES[Math.round(v * (RATES.length - 1))]), false, 120);
  }
  const hasList = vpFolder === 'Video' || vpFolder === 'Images';   // #222 the LED playlist, one tap away
  if (hasList) btn(P ? 124 : 522, by, P ? 70 : 92, bh, `CYCLOWALL LIST ${led.files.length}`, false, () => { vpBack = vpFolder; vpFolder = 'LedList'; vpLoad(); });
  const mw = P && hasList ? 78 : 140;
  btn(W - (P ? 26 : 8) - mw, by, mw, bh, visCycLabel() + ' ⟳', ledMode !== 'off' || dome.on, visCycle);   // #730 OFF = DOME   // #238 + LIVE; #538 ⟳ = taps step through the states
}
// #379 tablet slider: tap (or keep tapping) anywhere along it to set the value
function tSlider(g, x, y, w, h, label, v, txt, set, dim, lwMax = 110) {   // #423 lwMax: room for a longer label
  v = clamp(v, 0, 1);
  g.fillStyle = '#0d1422'; g.fillRect(x, y, w, h);
  const lw = Math.round(Math.min(lwMax, Math.max(w * 0.36, label.length * 8.6 + 12))), vw = 58, tx = x + lw, tw = Math.max(20, w - lw - vw - 6), ty = y + h / 2;
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '700 13px system-ui'; g.fillStyle = dim ? '#56627a' : '#dfe6f2';
  fitText2(g, label, x + 8, ty + 1, lw - 12);
  g.fillStyle = '#1e2a3d'; g.fillRect(tx, ty - 3, tw, 6);
  g.fillStyle = dim ? '#3a4660' : '#c8202c'; g.fillRect(tx, ty - 3, tw * v, 6);
  g.fillStyle = dim ? '#56627a' : '#dfe6f2'; g.beginPath(); g.arc(tx + tw * v, ty, 8, 0, 2 * Math.PI); g.fill();
  g.textAlign = 'right'; g.font = '600 13px system-ui'; g.fillText(txt, x + w - 6, ty + 1);
  g.textBaseline = 'alphabetic';
  VP_HIT.push({ x: tx - 10, y, w: tw + 20, h, drag: true, act: px => set(clamp((px - tx) / tw, 0, 1)), nv: v, nset: dim ? null : set });   // #422 drag: finger / mouse held on the bar keeps moving it; #835 nv / nset: thumbstick nudge
}
// #859/#860 VISUALS > SKYDOME: Generative 2K 4-strip SkyDomes (6 worlds, NASA Moon, Sun Halo, Alpha-Cutout Overlay)
function drawSkydomeTab(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  g.textAlign = 'left';
  if (!skydome) { g.fillStyle = '#8c96a8'; g.font = '500 17px system-ui'; wrapText(g, 'SkyDome runs on the headset / desktop page.', 16, y0 + 30, W - 32, 24, 2); return; }
  const S = skydome.S, live = skydome.active && dome.on, hasCut = !!skybox.overTex;
  const rx = P ? 16 : 8, rw = W - rx * 2, bh = P ? 32 : 30;

  let curY = y0;
  if (P) {
    // Portrait Row 1: SKYDOME ON/OFF + MONOLITH FX toggle (or CLEAR CUTOUT)
    const hw = (rw - 6) / 2;
    btn(rx, curY, hw, bh, live ? 'SKYDOME: ON' : 'SKYDOME: OFF', live, () => activateSkyDome(!live));
    btn(rx + hw + 6, curY, hw, bh, S.monolith ? '+ MONOLITH: ON' : '+ MONOLITH', live && !!S.monolith, () => { skydome.set('monolith', !S.monolith); if (!live) activateSkyDome(true); else drawMixScreen(); });
    curY += bh + 6;
    // 5 Pure Sky Worlds in 2 rows of 3 (+ CLEAR CUTOUT if active)
    const ww = (rw - 12) / 3;
    const pWorlds = SKY_WORLDS.map(w => [w.label, live && S.world === w.id, () => activateSkyDome(true, w.id)]);
    if (hasCut) pWorlds.push(['CLEAR CUTOUT', true, () => { skybox.setOverlay(null); drawMixScreen(); toast('Cutout overlay cleared', 1600); }]);
    pWorlds.forEach(([l, on, act], i) => btn(rx + (i % 3) * (ww + 6), curY + Math.floor(i / 3) * (bh + 6), ww, bh, l, on, act));
    curY += 2 * (bh + 6) + 4;
  } else {
    // Landscape Row 1: Power + 5 Sky Worlds + combinable MONOLITH kit effect toggle!
    const r1 = [
      [live ? 'DOME: ON' : 'DOME: OFF', live, () => activateSkyDome(!live)],
      ...SKY_WORLDS.map(w => [w.label, live && S.world === w.id, () => activateSkyDome(true, w.id)]),
      [S.monolith ? '+ MONOLITH' : 'MONOLITH', live && !!S.monolith, () => { skydome.set('monolith', !S.monolith); if (!live) activateSkyDome(true); else drawMixScreen(); }],
    ];
    const w1 = (rw - (r1.length - 1) * 5) / r1.length;
    r1.forEach(([l, on, act], i) => btn(rx + i * (w1 + 5), curY, w1, bh, l, on, act));
    curY += bh + 6;
  }

  // Row 2: Quick Hold/Step, Color Grade, Ground Patch, Motion Speed, Bass Breathe (+ CLEAR CUTOUT in landscape when active)
  const spdObj = SKY_SPEEDS.find(x => x.id === S.speed) || SKY_SPEEDS[1];
  const r2 = [
    [S.cycle === 0 ? 'PHASE: HOLD' : 'HOLD PHASE', S.cycle === 0, () => { skydome.set('cycle', S.cycle === 0 ? 64 : 0); drawMixScreen(); }],
    [`GRADE: ${S.grade.toUpperCase()}`, S.grade !== 'auto', () => { skydome.cycle('grade', SKY_GRADES); domeLightTick(); drawMixScreen(); }],
    [`GROUND: ${S.ground.toUpperCase()}`, S.ground !== 'off', () => { const list = skydome._customGroundTex ? [...SKY_GROUNDS, 'custom'] : SKY_GROUNDS; skydome.cycle('ground', list); drawMixScreen(); }],
    [`SPEED: ${spdObj.label}`, S.speed !== 'drift', () => { skydome.cycle('speed', SKY_SPEEDS.map(x => x.id)); drawMixScreen(); }],
    [S.bass ? 'BASS: SOFT' : 'BASS: OFF', !!S.bass, () => { skydome.set('bass', !S.bass); drawMixScreen(); }],
  ];
  if (!P && hasCut) r2.push(['CLEAR CUTOUT', true, () => { skybox.setOverlay(null); drawMixScreen(); toast('Cutout overlay cleared', 1600); }]);
  const per2 = P ? 2 : r2.length, w2 = (rw - (per2 - 1) * 5) / per2;
  r2.forEach(([l, on, act], i) => btn(rx + (i % per2) * (w2 + 5), curY + Math.floor(i / per2) * (bh + 6), w2, bh, l, on, act));
  curY += (P ? Math.ceil(r2.length / 2) : 1) * (bh + 6) + 6;

  // Row 3: Sliders (Phase Bars: HOLD/32/64/128/256/512, Haze, Wetness, Cutout Y / Tile Size, Dome Turn, Exposure)
  const sh = P ? 32 : 32;
  const ci = Math.max(0, SKY_CYCLES.indexOf(S.cycle));
  const sliders = [
    ['PHASE BARS', ci / (SKY_CYCLES.length - 1), S.cycle ? `${S.cycle}B` : 'HOLD', v => { skydome.set('cycle', SKY_CYCLES[Math.round(v * (SKY_CYCLES.length - 1))]); drawMixScreen(); }],
    ['HAZE', S.haze, `${Math.round(S.haze * 100)}%`, v => { skydome.set('haze', v); drawMixScreen(); }],
    ['WETNESS', S.wet, S.wet >= 0.95 ? 'OCEAN' : `${Math.round(S.wet * 100)}%`, v => { skydome.set('wet', v); drawMixScreen(); }],
    (hasCut || S.monolith)
      ? ['CUTOUT Y', (((hasCut ? skybox.overY : S.monolithY) || 0) + 0.25) / 0.5, `${Math.round(((hasCut ? skybox.overY : S.monolithY) || 0) * 180)}°`, v => { const val = -0.25 + v * 0.5; if (hasCut) skybox.setOverlayY(val); if (S.monolith) skydome.set('monolithY', val); drawMixScreen(); }]
      : ['TILE SIZE', (S.tileScale - 0.8) / 5.2, `${S.tileScale.toFixed(1)}m`, v => { skydome.set('tileScale', 0.8 + v * 5.2); drawMixScreen(); }],
    [P ? 'TURN' : 'DOME TURN', settings.skyTurn / 359, `${settings.skyTurn}°`, v => setSkyTurn(v * 359)],
    [P ? 'EV' : 'EXPOSURE', (dome.ev + 3) / 4, `${dome.ev > 0 ? '+' : ''}${dome.ev.toFixed(2)}`, v => setDomeEv(-3 + v * 4)],
  ];
  const cols = P ? 1 : 2, sw = (rw - (cols - 1) * 8) / cols;
  sliders.forEach(([l, v, txt, set], i) => {
    const cx = rx + (i % cols) * (sw + 8), cy = curY + Math.floor(i / cols) * (sh + 6);
    if (l === 'HAZE' && S.world === 'solstice') {
      // Split HAZE slot in half: HAZE on the left, SUN/MOON SIZE on the right
      const hw = (sw - 6) / 2, bs = S.bodySize || 1.0;
      tSlider(g, cx, cy, hw, sh, 'HAZE', v, txt, set, false, 52);
      tSlider(g, cx + hw + 6, cy, hw, sh, 'SUN/MOON', (bs - 0.4) / 2.6, `${bs.toFixed(1)}×`, nv => { skydome.set('bodySize', 0.4 + nv * 2.6); drawMixScreen(); }, false, 72);
    } else {
      tSlider(g, cx, cy, sw, sh, l, v, txt, set, false, 96);
    }
  });

  // Footer hint
  const fy = curY + Math.ceil(sliders.length / cols) * (sh + 6) + 4;
  if (fy + 16 < H) {
    g.fillStyle = '#7e8aa0'; g.font = '500 13px system-ui'; g.textAlign = 'left';
    fitText2(g, 'PANO/IMAGES → CUTOUT layers an alpha-sky pano over any live SkyDome; IMAGES → GROUND warps a floor.', rx + 2, fy + 10, rw - 4);
  }
}
// #379 VISUALS > FX: FLOAT balls (the DJ drops them on gear in the headset; here the list with each one's float amount) and WATER
let dvSecQ = null, dvSecT = 0;   // #710 the PER SCENE slider while it is dragged
let fxClearT = 0;
function drawFxTab(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  g.textAlign = 'left';
  if (!fx) { g.fillStyle = '#8c96a8'; g.font = '500 17px system-ui'; wrapText(g, 'FX is made on the headset / desktop page.', 16, y0 + 30, W - 32, 24, 2); return; }
  const wt = fx.water, clearArm = performance.now() - fxClearT < 3000, nb = fx.balls.length;
  const top = [
    ['FLOAT +', false, () => { if (fx.spawnBall()) toast('FLOAT: a blue ball in front of you (only you see it). Grip it and drop it on gear; slide the bar over it; grip it twice quickly to remove it.', 5000); }, false],
    [wt.on ? 'WATER: ON' : 'WATER', wt.on, () => wt.tap(), false],
    ['WATER HERE', false, () => { wt.here(); if (!wt.on) wt.tap(); }, false],
    [clearArm ? 'TAP AGAIN' : 'CLEAR FLOATS', clearArm, nb ? () => { if (performance.now() - fxClearT < 3000) { fxClearT = 0; fx.clearFloats(); toast('Floats cleared', 1500); } else fxClearT = performance.now(); } : null, !nb],
    [pieceOn('neon') ? 'NEON: ON' : 'NEON', pieceOn('neon'), () => setPiece('neon', !pieceOn('neon')), false],   // #771 the stage extras live here now (was VJ TOOLS)
    [laser && laser.on ? 'LASER: ON ▸' : 'LASER ▸', !!(laser && laser.on), () => { videoPage = false; setTools('laser'); }, !laser],
    [mprops && mprops.props().length ? `PROPS (${mprops.props().length}) ▸` : 'MOVIE PROPS ▸', !!(mprops && mprops.props().length), () => { videoPage = false; setTools('props'); }, !mprops],
  ];
  const per = P ? 2 : 7, bw = (W - 16 - (per - 1) * 6) / per;
  top.forEach(([l, on, act, dim], i) => btn(8 + (i % per) * (bw + 6), y0 + Math.floor(i / per) * 40, bw, 34, l, on, act, dim));
  const RH = P ? 34 : 29, ly = y0 + (P ? 164 : 44), colW = P ? W - 16 : (W - 24) / 2, lx = 8, rowsF = P ? 5 : Math.floor((H - 8 - ly) / RH);
  if (!nb) {
    g.fillStyle = '#8c96a8'; g.font = '500 15px system-ui'; g.textAlign = 'left';
    wrapText(g, 'FLOAT + puts a see-through blue ball in front of you (only you see it, never the stream). Grip it and drop it on a deck, the mixer, a crate, the flight case, a sleeve or a record: it floats as if on water, and whatever sits on it rides along. Slide the bar over the ball to set how much. Grip the ball twice quickly to remove it.', lx + 4, ly + 12, colW - 8, 20, P ? 8 : 10);
  }
  fx.balls.slice(0, rowsF).forEach((b, i) => {
    const y = ly + i * RH, sw = colW - 42;
    if (b.target) tSlider(g, lx, y, sw, RH - 4, b.target.label, b.v, Math.round(b.v * 100) + '%', v => { b.setV(v); fx.save(); });
    else { g.fillStyle = '#0d1422'; g.fillRect(lx, y, sw, RH - 4); g.fillStyle = '#8c96a8'; g.font = '600 13px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; fitText2(g, b.held ? 'FLOAT (in your hand)' : 'FLOAT (not on gear yet)', lx + 8, y + (RH - 4) / 2 + 1, sw - 16); g.textBaseline = 'alphabetic'; }
    btn(lx + sw + 6, y, 36, RH - 4, '✕', false, () => fx.removeBall(b));
  });
  if (nb > rowsF) { g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left'; g.fillText(`+${nb - rowsF} more`, lx + 4, ly + rowsF * RH + 12); }
  // WATER (the corner cube in the headset sets width and depth separately; SIZE here keeps their ratio)
  const wx = P ? 8 : 16 + colW, wy = P ? ly + 5 * RH + 12 : ly, dim = !wt.on, pc = v => Math.round(v * 100) + '%';
  const rows = [
    ['WATER LEVEL', (wt.obj.position.y + 0.3) / 1.5, Math.round(wt.obj.position.y * 100) + ' cm', v => wt.set('level', -0.3 + v * 1.5)],
    ['SIZE', (Math.max(wt.w, wt.d) - 0.5) / 9.5, `${wt.w.toFixed(1)}x${wt.d.toFixed(1)}`, v => { const m = Math.max(wt.w, wt.d), k = (0.5 + v * 9.5) / m; wt.setSize(wt.w * k, wt.d * k); wt.save(); }],
    ['RIPPLE', wt.rip / 2, pc(wt.rip / 2), v => wt.set('rip', v * 2)],
    ['MURK', wt.murk, pc(wt.murk), v => wt.set('murk', v)],
    ['REFRACT', wt.refr, pc(wt.refr), v => wt.set('refr', v)],
    ['CAUSTICS', wt.caus, pc(wt.caus), v => wt.set('caus', v)],
    ['CLEAR', wt.clar, pc(wt.clar), v => wt.set('clar', v)],
  ];
  rows.forEach(([l, v, t, set], i) => tSlider(g, wx, wy + i * RH, colW, RH - 4, l, v, t, set, dim));
}
// ---- #222 LED LIST: the LED wall's playlist (what LED NOW / + LED added), in order: play one now, move it up or
// down, take it off the list; IN ORDER / RANDOM. Kept between sessions (names + library folder).
let vpBack = 'Video', ledPg = 0;
const ledSrc = new Map();   // file name -> library folder
function saveLedList() { try { localStorage.setItem('vire.ledList', JSON.stringify({ order: led.order, items: led.files.map(f => [ledSrc.get(f.name) || '', f.name]) })); } catch {} }
async function restoreLedList() {
  let L = null; try { L = JSON.parse(localStorage.getItem('vire.ledList') || 'null'); } catch {}
  if (!L) return; led.order = L.order === 'list' ? 'list' : 'random';
  for (const [folder, name] of L.items || []) { if (!folder) continue; const f = await media.getFile(folder, name).catch(() => null); if (f) { led.add(f); ledSrc.set(name, folder); } }
  drawMixScreen();
}
function drawLedList(btn, y0) {
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  const RH = 42, rows = P ? 11 : 4, files = led.files, pages = Math.max(1, Math.ceil(files.length / rows)); ledPg = Math.min(ledPg, pages - 1);
  g.textBaseline = 'middle';
  if (!files.length) { g.fillStyle = '#8c96a8'; g.font = '500 17px system-ui'; g.textAlign = 'left'; wrapText(g, 'The CYCLOWALL playlist is empty. In VIDEO or IMAGES pick a thumbnail, then + CYCLOWALL (or CYCLOWALL NOW).', 14, y0 + 24, W - 28, 24, 4); }
  files.slice(ledPg * rows, ledPg * rows + rows).forEach((f, k) => {
    const i = ledPg * rows + k, y = y0 + k * RH, cur = led.on && led.name === f.name;
    g.fillStyle = cur ? '#14324a' : '#0d1422'; g.fillRect(8, y, W - 16, RH - 6);
    const folder = ledSrc.get(f.name), t = folder ? vpThumb(folder, f.name) : null;
    if (t && t !== 'loading') { const s = Math.max(56 / t.width, 32 / t.height), sw = 56 / s, sh = 32 / s; g.drawImage(t, (t.width - sw) / 2, (t.height - sh) / 2, sw, sh, 12, y + 2, 56, 32); }
    g.fillStyle = cur ? '#40d080' : '#dfe6f2'; g.font = `${cur ? 700 : 500} ${P ? 14 : 16}px system-ui`; g.textAlign = 'left';
    const bw = P ? 40 : 46, bx = W - 8 - 4 * (bw + 4);
    fitText2(g, `${i + 1}. ${f.name.replace(/\.[^.]+$/, '')}`, 74, y + RH / 2 - 3, bx - 80);
    btn(bx, y + 2, bw, RH - 10, '▶', cur, () => { led.play(f); clipsMode(); });
    btn(bx + (bw + 4), y + 2, bw, RH - 10, '▲', false, i > 0 ? () => { led.move(f.name, -1); saveLedList(); } : null, i === 0);
    btn(bx + 2 * (bw + 4), y + 2, bw, RH - 10, '▼', false, i < files.length - 1 ? () => { led.move(f.name, 1); saveLedList(); } : null, i === files.length - 1);
    btn(bx + 3 * (bw + 4), y + 2, bw, RH - 10, '✕', false, () => { led.remove(f.name); ledSrc.delete(f.name); saveLedList(); });
  });
  g.textBaseline = 'alphabetic';
  const by = P ? H - 62 : H - 44, bh = 36, bx = P ? 26 : 8;
  btn(bx, by, 44, bh, '‹', false, () => { ledPg = Math.max(0, ledPg - 1); }, ledPg === 0);
  btn(bx + 48, by, 44, bh, '›', false, () => { ledPg = Math.min(pages - 1, ledPg + 1); }, ledPg >= pages - 1);
  const row2 = P ? H - 106 : by, x2 = P ? 8 : 108, w2 = P ? (W - 16 - 12) / 3 : 120;
  btn(x2, row2, w2, bh, '◀ ' + (VP_TABS[vpBack] || 'BACK'), false, () => { vpFolder = vpBack; vpLoad(); });   // #363 named, so it isn't mistaken for the top-right BACK
  btn(x2 + w2 + 6, row2, w2, bh, led.order === 'list' ? 'IN ORDER' : 'RANDOM', led.order === 'list', () => { led.order = led.order === 'list' ? 'random' : 'list'; saveLedList(); });
  btn(x2 + 2 * (w2 + 6), row2, w2, bh, 'NEXT ▶▶', false, files.length ? () => { clipsMode(); led.next(); } : null, !files.length);
  btn(W - (P ? 26 : 8) - 140, by, 140, bh, visCycLabel() + ' ⟳', ledMode !== 'off' || dome.on, visCycle);   // #238 + LIVE; #730 OFF = DOME
}
const NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function parseKey(k) {
  k = (k || '').trim(); if (!k) return null;
  let m = k.match(/^(\d{1,2})\s*([AB])$/i);   // Camelot: 8B = C major, 8A = A minor
  if (m) { const n = +m[1]; if (n < 1 || n > 12) return null; const maj = (7 * (n - 8) + 120) % 12; return m[2].toUpperCase() === 'B' ? { i: maj, minor: false } : { i: (maj + 9) % 12, minor: true }; }
  m = k.match(/^([A-Ga-g])\s*([#b♯♭]?)\s*(m|min|minor|maj|major)?$/);
  if (!m) return null;
  let i = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase()];
  if (m[2] === '#' || m[2] === '♯') i++; else if (m[2] === 'b' || m[2] === '♭') i--;
  return { i: (i + 12) % 12, minor: !!m[3] && m[3][0].toLowerCase() === 'm' && m[3].toLowerCase() !== 'maj' && m[3].toLowerCase() !== 'major' };
}
const keyName = (i, minor) => NOTES[((i % 12) + 12) % 12] + (minor ? 'm' : '');
// #643 PHASE METER (the owner's: look, don't cheat). Display only. Each track's beat grid = its BPM (ID3, else Rekordbox)
// laid on the track's own onsets: a comb over the first 45 s of the onset flux (5 ms steps) picks the offset where the
// hits stack up; a tapped beat 1 wins if the track has one. Both decks' beat phase (0..1) -> their difference.
const gridCache = new Map();
function gridOf(t, bpm) {
  if (!t || !(bpm > 0)) return null;
  const key = t.id + '|' + bpm.toFixed(3), hit = gridCache.get(key); if (hit !== undefined) return hit;
  const per = 60 / bpm, b1 = beat1Of(t); let g = null;
  if (b1 !== null) g = ((b1 % per) + per) % per;
  else {
    const e = envCache.get(t.id); if (!e || !e.flux) return null;   // not decoded yet: ask again later
    const fl = e.flux, fh = e.fh, pf = per / fh, nB = Math.max(4, Math.floor(45 / per));
    let best = -1, bo = 0;
    for (let o = 0; o < pf; o++) { let s = 0; for (let k = 0; k < nB; k++) { const i = Math.round(o + k * pf); if (i + 1 >= fl.length) break; s += fl[i] + fl[i + 1]; } if (s > best) { best = s; bo = o; } }
    g = best > 0 ? bo * fh : null;
  }
  const r = g === null ? null : { g, per };
  gridCache.set(key, r); if (gridCache.size > 40) gridCache.delete(gridCache.keys().next().value);
  return r;
}
function beatPhase(d) {
  const t = d.loaded ? d.track : null, bpm = t ? trackBpm(d) : 0, gr = t && gridOf(t, bpm); if (!gr) return null;
  const x = (heardPos(d) - gr.g) / gr.per; return x - Math.floor(x);
}
function phaseOff(d) {   // { off beats (this deck minus the other, -.5..+.5), ms, per s, okMs } or null
  const o = decks[1 - d.i]; if (!d.loaded || !o || !o.loaded) return null;
  const a = beatPhase(d), b = beatPhase(o); if (a === null || b === null) return null;
  let off = a - b; off -= Math.round(off);
  const per = 60 / (effBpm(d) || 120);
  return { off, ms: off * per * 1000, per, okMs: 20 };
}
function readout(d, st) {
  const t = d.loaded ? d.track : null, mode = bpmMode[d.i];
  if (mode === 'off') return { big: '', label: 'READOUT OFF · tap to show' };
  if (mode === 'tap') {
    const tg = tapTarget() === d, saved = t ? tapBpmOf(t) : 0, fs = fileBpmSrc(t), live = tg && tapTempo.bpm > 0 && performance.now() / 1000 - tapTempo.lastTap < 6;
    const big = live ? tapTempo.bpm.toFixed(2) : saved ? saved.toFixed(2) : '--.-';
    return { big, label: 'TAP BPM' + (!tg ? ' · tap the left button' : fs ? ` · keeps ${fs === 'id3' ? 'ID3' : 'RB'} ${+t.bpm.toFixed(2)}` : live ? ' · tapping' : saved ? ' · saved' : ' · tap the left TAP BPM button') };
  }
  if (mode === 'rb') { const rb = rbBpmOf(t); return { big: rb ? String(+rb.toFixed(2)) : '--.-', label: 'REKORDBOX BPM' + (t && !rb ? ' · none' : '') }; }
  if (mode === 'key') {
    const src = t && (t.id3Key || t.key), k = parseKey(src);
    if (!k) return { big: '--', label: 'KEY' + (t ? ' · none' : '') };
    const ratio = d.speed * (1 + d.pitch), semis = 12 * Math.log2(ratio), n = Math.round(semis);
    const orig = keyName(k.i, k.minor);
    return { big: keyName(k.i + n, k.minor), label: Math.abs(semis) >= 0.05 ? `KEY · ${orig} ${semis >= 0 ? '+' : ''}${semis.toFixed(1)} st` : 'KEY' };
  }
  const run = t && tapRuns[d.i] && tapRuns[d.i].track === t ? tapRuns[d.i] : null;
  const live = run && run.bpm && !fileBpmSrc(t) ? run.bpm : trackBpm(d);
  const eff = t ? live * Math.abs(st.rate || d.speed * (1 + d.pitch)) : 0;
  const src = !t ? '' : run ? ` · tapping (${run.t.length})` : fileBpmSrc(t) === 'id3' ? '' : fileBpmSrc(t) === 'rb' ? ' · RB' : live ? ' · tapped' : ' · none, tap BEAT 1';
  return { big: eff ? eff.toFixed(1) : '--.-', label: 'BPM' + src };
}
// #222 long press on the tablet (trigger / pinch / fingertip held 0.6 s): on a VIDEO page thumbnail it offers delete
let screenHold = null, holdSeq = 0, vpDel = null;
let screenDrag = null;   // #422 the slider being dragged on the tablet
function mixScreenDragging() { return screenDrag ? (screenDrag.btn ? 'btn' : true) : false; }   // #633 'btn': held by the touch, not the trigger
function mixScreenGrabAt(uv) {   // #630 the trigger pulled while touching: grab the drag control under the tip (sliders only)
  if (!uv || !(videoPage || toolsPage)) return false; const [px, py] = scrUvPx(uv);
  const b = VP_HIT.find(h => h.drag && !h.btn && px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h); if (!b) return false;
  screenHold = null; b.act(px, py); screenDrag = b; drawMixScreen(); return true;
}   // #629 xr.js: did the press grab a slider?
function mixScreenRelease() { const d = screenDrag; screenHold = null; screenDrag = null; if (d && d.release) { d.release(); drawMixScreen(); } }   // #607 detented knobs step on a tap's release
function scrUvPx(uv) { const c = scr().canvas; return [(scrDir === 'px' ? 1 - uv.y : scrDir === 'nx' ? uv.y : uv.x) * (c.lw || c.width), (scrDir === 'px' ? 1 - uv.x : scrDir === 'nx' ? uv.x : 1 - uv.y) * (c.lh || c.height)]; }
function mixScreenDrag(uv) {   // #422 finger still on the screen (XR) / mouse held (desktop): a grabbed slider follows it
  if (!screenDrag || !uv || screenDrag.btn || screenDrag.stick) return; const [px, py] = scrUvPx(uv);   // #835 once the thumbstick moved it, the tip no longer drags it   // #633 a held button keeps its 0.6 s long press
  screenHold = null; screenDrag.act(px, py); drawMixScreen();
}
// #835 a slider held with the trigger: the same controller's thumbstick left / right nudges it slowly. Sliders with
// few steps move one step per push (hold = repeat); fine ones glide (deeper push = faster, full push ~8 % a second).
function mixScreenNudge(ax, dt) {
  const d = screenDrag; if (!d || !d.nset) return false;
  const a = Math.abs(ax), before = d.nv;
  if (d.nstep && d.nstep >= 0.02) {
    const dir = ax > 0.6 ? 1 : ax < -0.6 ? -1 : 0;
    if (!dir) { d.nArm = true; return false; }
    d.nT = (d.nT || 0) - dt;
    if (d.nArm || d.nT <= 0) { d.nv = clamp(d.nv + dir * d.nstep, 0, 1); d.nT = d.nArm ? 0.4 : 0.14; d.nArm = false; }
  } else {
    if (a < 0.15) return false;
    d.nv = clamp(d.nv + Math.sign(ax) * ((a - 0.15) / 0.85) ** 2 * 0.08 * dt, 0, 1);
  }
  d.stick = true;
  if (d.nv === before) return false;
  d.nset(d.nv); drawMixScreen(); return true;
}
function mixScreenLong(px, py) {
  if (toolsPage) { const b = VP_HIT.find(h => h.long && px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h); if (b) b.long(); return; }   // #404 tablet buttons with a long press (the GOPRO buttons: reset)
  if (!videoPage || !media.FOLDERS.includes(vpFolder)) return;
  const b = VP_HIT.find(h => h.item && px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h);
  if (!b) return;
  vpDel = b.item; vpSel = b.item; drawMixScreen();
}
async function deleteMedia(folder, name) {   // remove from this headset's library, and stop using it anywhere
  const lpi = vpItems.find(i => i.name === name && i.loopId);   // #441 a grabbed loop: just drop it from this session
  if (lpi) { const k = grab.loops.findIndex(x => x.id === lpi.loopId); if (k >= 0) { if (ledFx.loop === grab.loops[k]) { ledFx.s = 'dancer'; ledFx.loop = null; } grab.loops.splice(k, 1); } vpSel = null; vpDel = null; toast('Loop removed', 1500); vpLoad(); return; }
  if (led.files.some(f => f.name === name)) { led.remove(name); ledSrc.delete(name); saveLedList(); }
  if (settings.skyMedia === folder + '/' + name) { settings.sky = 'off'; saveSettings(); syncSettingsUI(); applySky(); }
  for (let i = 0; i < 2; i++) if (vvOverride[i] && vvOverride[i].name === name) vvOverride[i] = null;
  await media.remove(folder, name); vpThumbs.delete(folder + '/' + name);
  if (vpSel === name) vpSel = null; vpDel = null;
  toast(`Deleted ${name}`, 2000); vpLoad();
}
function mixScreenPress(uv, trig) {   // #629 trig: undefined = mouse / desktop (old behaviour), true / false = the controller's trigger
  if (!uv) return;
  // #198 portrait: the canvas is turned 90 deg on the screen, so map the screen's uv back onto it
  const c = scr().canvas;
  const px = (scrDir === 'px' ? 1 - uv.y : scrDir === 'nx' ? uv.y : uv.x) * (c.lw || c.width);   // #617 logical size
  const py = (scrDir === 'px' ? 1 - uv.x : scrDir === 'nx' ? uv.x : 1 - uv.y) * (c.lh || c.height);
  const id = ++holdSeq; screenHold = id; setTimeout(() => { if (screenHold === id) { screenHold = null; mixScreenLong(px, py); } }, 600);   // #222
  if (videoPage || toolsPage) {   // #224 the TOOLS pages use the same tap list
    const b = VP_HIT.find(h => px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h);
    if (vpDel && !(b && b.del)) vpDel = null;   // any other tap closes the delete offer
    if (b && b.drag && !b.btn && trig === false) {   // #633 b.btn: a button that only drags to hear its release (TRAY) needs no trigger
      screenHold = null; if (performance.now() - (mixScreenPress.hintT || 0) > 4000) { mixScreenPress.hintT = performance.now(); toast('Hold the TRIGGER to move a slider; let go to stop', 1800); } return true; }   // #629
    if (b) { b.act(px, py); if (b.drag) screenDrag = b; } drawMixScreen(); return true;   // #353 the tap point, for the CROP picture; #422 sliders keep dragging
  }   // #185
  // #164 spectator strip: MR GUI (helpers on/off) and CELL REC (phone goes clean for recording)
  for (const b of SP_HIT) if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) { b.act(); drawMixScreen(); return true; }
  for (let i = 0; i < 2; i++) {
    const b = MS_HIT[i]; if (!b || px < b.x || px > b.x + b.w || py < b.y || py > b.y + b.h) continue;
    bpmMode[i] = BPM_MODES[(BPM_MODES.indexOf(bpmMode[i]) + 1) % BPM_MODES.length];
    if (bpmMode[i] === 'tap') { lastTapMode = i; tapTempo.times = []; tapTempo.bpm = 0; }   // #645 this deck now takes the left TAP BPM button
    try { localStorage.setItem('vire.bpmMode', JSON.stringify(bpmMode)); } catch {}
    drawMixScreen(); return true;
  }
  return false;
}
// one deck's panel; the landscape page puts them side by side, the portrait one (#198) stacks them
function drawDeckPanel(g, d, x0, y0, w, h, P) {
  const dy = y0 - 6, DOTS = 186 + dy, TXT = 202 + dy;   // #166: beat dots + needle state right under the BPM
  g.fillStyle = '#0d1422'; g.fillRect(x0, y0, w, h);
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = d.i === lastTouched ? '#39a8ff' : '#56627a'; g.font = '700 22px system-ui';
  g.fillText(d.name + (d.i === lastTouched ? ' • LEAD' : ''), x0 + 12, 34 + dy);
  const t = d.track;
  g.fillStyle = '#dfe6f2'; g.font = '600 22px system-ui';
  fitText2(g, d.loading ? 'Loading…' : t ? t.title : (d.record ? `Side ${d.side} blank` : 'No record'), x0 + 12, 66 + dy, w - 24);
  g.fillStyle = '#8c96a8'; g.font = '400 17px system-ui';
  fitText2(g, t ? `${deckVid[d.i].v ? 'VV  ·  ' : ''}${t.artist}${d.side ? '  ·  side ' + d.side : ''}${t.split ? '  ·  split' : ''}` : '', x0 + 12, 90 + dy, w - 24);
  const st = engine.state.decks[d.i];
  const rd = readout(d, st);
  const ears = !!settings.earsOnly;   // #829 EARS ONLY: no BPM, pitch % or beat dots (the strobe dots and your ears, as on real decks)
  g.fillStyle = ears ? '#56627a' : '#fff'; g.font = '700 25px system-ui'; g.fillText(ears ? 'EARS' : rd.big, x0 + 12, 148 + dy);   // #643 smaller
  g.fillStyle = '#8c96a8'; g.font = '500 17px system-ui'; fitText2(g, ears ? 'EARS ONLY' : rd.label, x0 + 14, 172 + dy, w * 0.62);
  MS_HIT[d.i] = ears ? null : { x: x0 + 6, y: 100 + dy, w: w * 0.62, h: 84 };
  // #319 (owner): the +/- readout is the platter's live speed, so a spindle twist or a rim nudge shows as it happens
  // (eased ~150 ms like a real speed display; within 0.015 % of the fader it reads the fader, so it doesn't flicker)
  let pl = d.pitch;
  if (d.motorOn && st.prate != null) { const live = Math.abs(st.prate) / d.speed - 1; if (Math.abs(live - d.pitch) < 0.25) pl = live; }
  d.pDisp = d.pDisp == null ? pl : d.pDisp + (pl - d.pDisp) * 0.35;
  const shown = Math.abs(d.pDisp - d.pitch) < 0.00015 ? d.pitch : d.pDisp;
  g.textAlign = 'right'; g.fillStyle = Math.abs(shown) < 0.0005 ? '#40ff70' : '#f2b640'; g.font = '600 24px system-ui';
  if (!ears) g.fillText(`${shown >= 0 ? '+' : ''}${(shown * 100).toFixed(2)}%`, x0 + w - 12, 128 + dy);   // #829
  g.fillStyle = '#8c96a8'; g.font = '500 17px system-ui'; g.fillText(d.speed > 1.1 ? '45 RPM' : '33 RPM', x0 + w - 12, 152 + dy);
  if (d.loaded) {
    const pos = engine.pos(d.i), rem = Math.max(0, d.duration - pos);
    g.fillStyle = '#dfe6f2'; g.font = '600 22px ui-monospace, monospace';
    g.fillText('-' + fmt(rem), x0 + w - 12, 182 + dy);
    // #165 (owner): no progress bar; the grooves on the record show where you are
    // beat phase dots
    const beatInBar = ledBeat(d);   // #117: grey until beat 1 and a BPM exist
    if (!ears) for (let k = 0; k < 4; k++) { g.fillStyle = k === beatInBar ? '#39a8ff' : '#26324a'; g.fillRect(x0 + 12 + k * 30, DOTS, 24, 10); }   // #829
    // #768 phase meter removed (owner: distracting); it was display only and never moved a record
    if (t && tapEntry(t)) {   // sidecar save state for this track (portrait: its own line, the panel is narrower)
      const tx = { saved: 'taps saved', saving: 'saving…', retry: 'not saved: retrying', static: 'saved on this device', local: 'saved on this device' }[taps.status] || '';
      g.textAlign = P ? 'left' : 'right'; g.fillStyle = taps.status === 'saved' ? '#56627a' : '#c9a040'; g.font = '500 13px system-ui';
      g.fillText(tx, P ? x0 + 12 : x0 + w - 12, P ? TXT + 22 : TXT);
    }
    g.textAlign = 'left'; g.fillStyle = st.needle ? '#40ff70' : '#56627a'; g.font = '600 15px system-ui';
    g.fillText(st.needle ? 'NEEDLE DOWN' : 'NEEDLE UP', x0 + 140, TXT);
  }
}
function drawTopBtn(g, x, y, w, h, label, on, dim, fs = 22) {
  g.fillStyle = on ? selFill(label) : dim ? '#2a3140' : '#c9ced8'; g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : dim ? '#56627a' : '#5a6272';
  btnLabel(g, label, x, y, w, h, fs); g.textBaseline = 'alphabetic';   // #349
}
function drawPhoneIcon(g, px, py, pw, ph, on) {   // small phone icon; its LED is green while the spectator phone is connected (#169)
  g.strokeStyle = '#8c96a8'; g.lineWidth = 2; g.beginPath(); g.roundRect(px, py, pw, ph, 3); g.stroke();
  g.fillStyle = '#8c96a8'; g.fillRect(px + 4, py + ph - 4, pw - 8, 2);
  g.fillStyle = on ? '#40ff70' : '#56627a'; g.beginPath(); g.arc(px + pw / 2, py + 7, 3, 0, Math.PI * 2); g.fill();
}
// ---- #224 TOOLS page on the mixer tablet (TOOLS button, bottom-left of the main HUD): DJ TOOLS (Record Maker) and
// VJ TOOLS (Scroller). Pages: home, dj, vj, maker, pickSong, pickVideo, pickImage, kbd, scroller.
let streamEndArm = 0;   // #331 END STREAM takes two taps
let pickItems = [], pickPg = 0;   // toolsPage is declared with videoPage (drawMixScreen reads it early)
const maker = { kind: 'blank', song: null, video: null, image: null, name: '', busy: false, msg: '', msgOk: true, size: 12, art: null, artLabelBmp: null };   // #393 art: { rel, front, label, back } blobs from FETCH ART   // #261 size: 12 or 7 (inches)
// #225 the Record Maker's answers show on the tablet (toast() is a desktop-only overlay, invisible in the headset)
let makerMsgT = 0;
function makerSay(text, ok, ms = 5000) {
  maker.msg = text; maker.msgOk = ok; toast(text, ms);
  clearTimeout(makerMsgT); makerMsgT = setTimeout(() => { maker.msg = ''; if (toolsPage === 'maker') drawMixScreen(); }, ms);
  drawMixScreen();
}
const kbd = { title: '', text: '', emoji: false, max: 40, done: null, back: 'home' };
// #363 BACK (owner): top-right of every tablet page, goes to the page the user was on before (any page: main,
// VISUALS tabs, TOOLS pages). drawMixScreen records each change of page; BACK restores the last one.
const navHist = []; let navKey = null, navRestoring = false;
const navState = () => ({ t: toolsPage, v: videoPage, f: vpFolder, l: lookPage, s: scrollFromVP });
function navTrack() {
  const k = JSON.stringify(navState());
  if (navKey && k !== navKey && !navRestoring) { navHist.push(JSON.parse(navKey)); if (navHist.length > 40) navHist.shift(); }
  navKey = k;
}
function goMain() { scrollFromVP = false; videoPage = false; setTools(null); drawMixScreen(); }   // #603 MAIN MENU on every page
function navBack() {
  const st = navHist.pop(); if (!st) return;
  navRestoring = true;
  try {
    vpFolder = st.f; lookPage = st.l; scrollFromVP = st.s;
    if (st.t) { videoPage = st.v; setTools(st.t); }
    else { toolsPage = null; setVideoPage(st.v); }
  } finally { navRestoring = false; navKey = JSON.stringify(navState()); drawMixScreen(); }
}
const navCan = () => navHist.length > 0;
function setTools(p) {
  if (p === 'showobj' || p === 'pcam' || p === 'pcamcrop' || p === 'studiokey') p = 'stream';
  if (p === 'home') p = 'setup';   // #771 TOOLS became SETUP
  if (p === 'vj') { openFxPage(); return; }   // #771 VJ TOOLS folded into VISUALS (FX tab: neon, laser, props)   // #769 one SHOWTIME! page; WEBCAM pages left the tablet
  if (toolsPage === 'streamfit' && p !== 'streamfit' && streamer) streamer.setTesting(false);   // #333 TEST ends with the page
  clearInterval(setTools.fitIv); if (p === 'streamfit') setTools.fitIv = setInterval(() => { if (toolsPage === 'streamfit' && streamer && streamer.running) drawMixScreen(); }, 250);
  if (p === 'tv') setTools.fitIv = setInterval(() => { if (toolsPage === 'tv') drawMixScreen(); }, 1000);   // #376 status numbers
  if (p === 'studio') setTools.fitIv = setInterval(() => { if (toolsPage === 'studio') drawMixScreen(); }, 1000);   // #380 the S8's numbers
  if (p === 'dirro') setTools.fitIv = setInterval(() => { if (toolsPage === 'dirro') drawMixScreen(); }, 1000);   // #427 phones, latency
  if (p === 'pcam') setTools.fitIv = setInterval(() => { if (toolsPage === 'pcam') drawMixScreen(); }, 200);   // #347 delay / phone status; #374 about 5 pictures a second for the preview
  if (streamer) {   // #374 the PHONE CAM pages run the shot off air so the preview moves; leaving stops it again unless it is live / PREVIEW
    if (p === 'pcam' || p === 'pcamcrop') { if (streamer.source === 'pcam' && !streamer.active) { streamer.setRehearse(true); pcamAutoReh = true; } }
    else if (pcamAutoReh) { pcamAutoReh = false; if (!streamer.live && !monOn) streamer.setRehearse(false); }
  }
  if (p === 'pcamcrop') setTools.fitIv = setInterval(() => { if (toolsPage === 'pcamcrop') drawMixScreen(); }, 200);
  if (p === 'props') setTools.fitIv = setInterval(() => { if (toolsPage === 'props') drawMixScreen(); }, 700);   // #478 prop list / names
  if (p === 'looper') setTools.fitIv = setInterval(() => { if (toolsPage === 'looper') drawMixScreen(); }, 100);   // #470 playhead, REC clock, armed blink
  // #607 the ACID page redraws on the synth's step messages only (the 80 ms timer here drew it twice as often for nothing)
  if (p === 'perfcap') setTools.fitIv = setInterval(() => { if (toolsPage === 'perfcap') drawMixScreen(); }, 1000);   // #387 the clock and size
  if (p === 'studiokey') setTools.fitIv = setInterval(() => { if (toolsPage === 'studiokey') drawMixScreen(); }, 400);   // #385 the S8 KEY numbers and preview   // #353 the CROP picture, ~5 a second
  if (p !== 'kbd') { try { if (document.activeElement === sysKbInput) sysKbInput.blur(); } catch (e) {} }   // #387
  toolsPage = p; pickPg = 0;
  if (p === 'pickVideo' || p === 'pickImage') { pickItems = []; loadPick(p === 'pickVideo' ? 'Video' : 'Images'); }
  if (p === 'card') { pickItems = []; loadPick('Images'); }   // #445
  drawMixScreen();
}
async function loadPick(folder) { pickItems = (await media.list(folder)).map(i => ({ ...i, folder })); drawMixScreen(); }
function openKbd(title, text, emoji, max, done, back) { Object.assign(kbd, { title, text: text || '', emoji, max, done, back }); setTools('kbd'); }
// #387 the Meta system keyboard (with voice dictation) for the tablet KEYBOARD page: a real <input> focused from a user gesture,
// like the crate search. Its text is mirrored into kbd.text; Enter in it = ENTER on the page.
let sysKbPending = false;
let sysKbTarget = 'kbd';   // #870b 'kbd' (tablet KEYBOARD page) | 'chat' (popout 3D Twitch ChatPanel board)
const sysKbInput = document.createElement('input');
Object.assign(sysKbInput, { type: 'text', autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' });
sysKbInput.id = 'tabletText';
sysKbInput.style.cssText = 'position:fixed;left:50%;top:52px;transform:translateX(-50%);width:min(460px,76vw);padding:8px 12px;font:500 15px system-ui,sans-serif;border-radius:8px;border:1px solid #4aa8f0;background:#141925;color:#e6e9ec;z-index:50;opacity:0;pointer-events:none';
document.body.appendChild(sysKbInput);
sysKbInput.addEventListener('focus', () => { sysKbInput.style.opacity = 1; sysKbInput.style.pointerEvents = 'auto'; });
sysKbInput.addEventListener('blur', () => { sysKbInput.style.opacity = 0; sysKbInput.style.pointerEvents = 'none'; sysKbPending = false; });
sysKbInput.addEventListener('input', () => {
  if (sysKbTarget === 'chat') {
    chatDraft = [...sysKbInput.value].slice(0, 240).join('');
    if (chatPanel && chatPanel.on && chat) chatPanel.draw(chat, chatRedraw, chatDraft);
    return;
  }
  if (toolsPage !== 'kbd') return;
  kbd.text = [...sysKbInput.value].slice(0, kbd.max).join('');
  drawMixScreen();
});
sysKbInput.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    sysKbInput.blur();
    if (sysKbTarget === 'chat') {
      chatDraft = [...sysKbInput.value].slice(0, 240).join('').trim();
      if (chatPanel && chatPanel.on && chat) chatPanel.draw(chat, chatRedraw, chatDraft);
    } else if (toolsPage === 'kbd') kbdKey('ENTER');
  }
  if (e.key === 'Escape') sysKbInput.blur();
});
function openSysKb() {
  if (sysKbTarget === 'chat') { sysKbInput.maxLength = 240; sysKbInput.value = chatDraft || ''; }
  else { sysKbInput.maxLength = kbd.max || 200; sysKbInput.value = kbd.text || ''; }
  try { sysKbInput.focus({ preventScroll: true }); sysKbInput.setSelectionRange(sysKbInput.value.length, sysKbInput.value.length); } catch (e) {}
  return document.activeElement === sysKbInput;
}
function sysKbTap(target) {   // the button: try now (works with a trigger tap); a fingertip poke is not always a gesture, so keep it armed for the next trigger / pinch
  if (target) sysKbTarget = target;
  if (openSysKb()) { sysKbPending = false; return; }
  sysKbPending = true; toast('Pull the trigger or pinch anywhere to open the headset keyboard', 3500);
}
function kbdKey(k) {
  const n = [...kbd.text].length;
  if (k === 'ENTER') { const d = kbd.done, t = kbd.text; if (d) d(t); setTools(kbd.back); return; }
  if (k === 'DEL') kbd.text = [...kbd.text].slice(0, -1).join('');
  else if (k === 'SPACE') { if (n < kbd.max) kbd.text += ' '; }
  else if (n < kbd.max) kbd.text += k;
  drawMixScreen();
}
addEventListener('keydown', e => {   // desktop: type straight into the tablet keyboard
  if (toolsPage !== 'kbd' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'Enter') kbdKey('ENTER'); else if (k === 'Backspace') kbdKey('DEL'); else if (k === ' ') kbdKey('SPACE');
  else if (k.length === 1 && FONT_OK(k.toUpperCase())) kbdKey(k.toUpperCase()); else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
// a record seen from above: grooves (with track bands), the label picture or a plain red label, the spindle
function drawDisc(g, cx, cy, R, bmp, title, s7 = false) {
  g.save();
  g.fillStyle = '#0a0a0c'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  for (let r = R * 0.37; r < R * 0.97; r += 2) {
    const band = [0.52, 0.66, 0.8].some(b => Math.abs(r / R - b) < 0.012);
    g.strokeStyle = band ? '#2c2c33' : (Math.round(r) % 4 ? '#16161a' : '#1f1f24'); g.lineWidth = band ? 2 : 1;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = R * 0.18; g.beginPath(); g.arc(cx, cy, R * 0.68, -2.3, -1.6); g.stroke();   // sheen
  const lr = R * (s7 ? 0.51 : 0.34);   // #261 a 7" label is half the disc
  g.beginPath(); g.arc(cx, cy, lr, 0, Math.PI * 2); g.clip();
  if (bmp && bmp !== 'loading') { const s = Math.max(2 * lr / bmp.width, 2 * lr / bmp.height); g.drawImage(bmp, cx - bmp.width * s / 2, cy - bmp.height * s / 2, bmp.width * s, bmp.height * s); }
  else {
    g.fillStyle = '#c8202c'; g.fillRect(cx - lr, cy - lr, 2 * lr, 2 * lr);
    g.fillStyle = '#fff'; g.font = `700 ${Math.round(lr * 0.22)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText2Center(g, title || 'BLANK', cx, cy - lr * 0.35, lr * 1.6); g.textBaseline = 'alphabetic';
  }
  g.restore();
  if (s7) { g.fillStyle = '#05070c'; g.beginPath(); g.arc(cx, cy, R * 0.219, 0, Math.PI * 2); g.fill(); }   // the 38 mm hole
  else { g.fillStyle = '#d8dce4'; g.beginPath(); g.arc(cx, cy, Math.max(2, R * 0.025), 0, Math.PI * 2); g.fill(); }
}
// #349 (owner) tablet button labels never overflow: shrink a little, then two lines (split at the space that balances
// them best), then smaller still; a label that still can't fit is cut with … . Text colour / alignment set by the caller.
const _lblOver = [];   // test hook: labels that had to be cut
function btnLabel(g, label, x, y, w, h, fs0 = 17, weight = 700) {
  if (label.endsWith('⁺¹')) {   // #441 a tiny +1 in the upper right: this button opens a page of sub menus that is not obvious
    label = label.slice(0, -2).trimEnd(); btnLabel(g, label, x, y, w - 8, h, fs0, weight);   // #700 owner: the tiny +1 read like part of the name: a ▸ in the corner now (= opens its own page, like OBJECTS ▸)
    g.save(); g.font = '700 12px system-ui'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('▸', x + w - 3, y + 1); g.restore(); return;
  }
  if (label.endsWith('⟳')) {   // #538 a small cycle mark in the upper right: tapping steps through states (drawn, not a font glyph)
    label = label.slice(0, -1).trimEnd(); btnLabel(g, label, x, y, w - 8, h, fs0, weight);
    drawCycMark(g, x + w - 9, y + 9, 5.5); return;
  }
  const pad = 8, room = w - pad, f = n => { g.font = `${weight} ${n}px system-ui`; }, wid = t => g.measureText(t).width;
  const one = Math.max(12, Math.round(fs0 * 0.8));
  for (let n = fs0; n >= one; n--) { f(n); if (wid(label) <= room) { g.fillText(label, x + w / 2, y + h / 2 + 1); return; } }
  const words = label.split(' ');
  if (words.length > 1) {
    let best = null;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '); f(10); const m = Math.max(wid(a), wid(b)); if (!best || m < best.m) best = { a, b, m }; }
    for (let n = fs0; n >= 10; n--) {
      const lh = Math.round(n * 1.08); if (2 * lh > h - 2) continue;
      f(n); if (wid(best.a) <= room && wid(best.b) <= room) { g.fillText(best.a, x + w / 2, y + h / 2 - lh / 2 + 1); g.fillText(best.b, x + w / 2, y + h / 2 + lh / 2 + 1); return; }
    }
  }
  for (let n = one - 1; n >= 10; n--) { f(n); if (wid(label) <= room) { g.fillText(label, x + w / 2, y + h / 2 + 1); return; } }
  _lblOver.push(label); fitText2Center(g, label, x + w / 2, y + h / 2 + 1, room);
}
function fitText2Center(g, s, x, y, w) { let t = s; while (t.length > 3 && g.measureText(t).width > w) t = t.slice(0, -2); if (t !== s) t = t.slice(0, -1) + '…'; g.fillText(t, x, y); }
// #774 (owner) the long-press mark: a 👆 with a ring under the index fingertip (the press), at the right end of each button that has a long press
function drawHoldMark(g, x, y, s = 18) {   // x, y = top-left of an s x s box
  g.save(); const cx = x + s * 0.5, tipY = y + s * 0.2;
  g.strokeStyle = '#1e90ff'; g.lineWidth = Math.max(1.5, s * 0.1); g.beginPath(); g.arc(cx, tipY, s * 0.38, 0, Math.PI * 2); g.stroke();   /* a white ring round the fingertip, under the emoji */   // the ring round the fingertip, behind the emoji
  g.font = `${Math.round(s * 0.9)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top';
  g.fillStyle = '#fff'; g.fillText('👆', cx, y + s * 0.08);
  g.restore();
}
function holdMarks() {
  const { g } = scr();
  for (const h of VP_HIT) if (h.long && !h.del && h.w >= 34 && h.h >= 22) { const s = Math.min(20, h.h - 6); drawHoldMark(g, h.x + h.w - s - 3, h.y + (h.h - s) / 2, s); }
}
function drawCycMark(g, cx, cy, r) {   // #538 ⟳: an open clockwise ring with an arrow head, in the label colour
  g.save(); g.strokeStyle = g.fillStyle; g.lineWidth = 2; g.lineCap = 'round';
  const a0 = -Math.PI * 0.35, a1 = Math.PI * 1.35;
  g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
  const ex = cx + r * Math.cos(a1), ey = cy + r * Math.sin(a1), tx = -Math.sin(a1), ty = Math.cos(a1), nx = Math.cos(a1), ny = Math.sin(a1), s = 3.6;
  g.beginPath(); g.moveTo(ex + tx * s, ey + ty * s); g.lineTo(ex - nx * s * 0.9, ey - ny * s * 0.9); g.lineTo(ex + nx * s * 0.9, ey + ny * s * 0.9); g.closePath(); g.fill();
  g.restore();
}
function makerSourceText() {
  if (maker.kind === 'song') return maker.song ? `Song: ${maker.song.title}${maker.song.artist ? '  ·  ' + maker.song.artist : ''}` : 'Song: pick one (SONG…)';
  if (maker.kind === 'clip') return maker.video ? `Clip: ${maker.video.replace(/\.[^.]+$/, '')} (its sound, and it plays on the record)` : 'Clip: pick one (CLIP…)';
  return 'Blank: generic grooves (quiet vinyl crackle)';
}
// ---- #393 FETCH ART (Record Maker): sleeve, label A and back cover from Discogs / MusicBrainz, see artfetch.js
const art = { q: '', dg: true, mb: true, busy: false, searched: false, results: [], errors: [], pg: 0, rel: null, imgs: [], slots: { front: null, label: null, back: null }, slot: 'front', ipg: 0, msg: '' };
const artRedraw = () => { if (toolsPage === 'art' || toolsPage === 'artpick' || toolsPage === 'maker') drawMixScreen(); };
function artSummary() {
  const A = maker.art, ok = k => (A[k] ? '✓' : '–');
  return `Art: sleeve ${ok('front')}  label ${ok('label')}  back ${ok('back')}  ·  ${A.rel.title}${A.rel.year ? ' (' + A.rel.year + ')' : ''}`;
}
function drawArtThumb(g, t, x, y, w, h, empty) {
  g.fillStyle = '#121824'; g.fillRect(x, y, w, h);
  if (t && t !== 'loading') { const s = Math.max(w / t.width, h / t.height), sw = w / s, sh = h / s; g.drawImage(t, (t.width - sw) / 2, (t.height - sh) / 2, sw, sh, x, y, w, h); return; }
  g.fillStyle = '#56627a'; g.font = '600 12px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(empty ? '' : t === 'loading' ? '…' : 'no art', x + w / 2, y + h / 2); g.textBaseline = 'alphabetic';
}
function openArtPage() {
  if (!art.q) { const s = maker.kind === 'song' && maker.song; art.q = s ? (s.artist ? s.artist + ' - ' : '') + s.title : maker.name || ''; }
  setTools('art');
  if (art.q && !art.results.length && !art.busy) runArtSearch();
}
async function runArtSearch() {
  const { artist, title } = splitQuery(art.q);
  if (!title) { art.errors = ['Type ARTIST - TITLE first (SEARCH…)']; drawMixScreen(); return; }
  if (!art.dg && !art.mb) { art.errors = ['Switch on DISCOGS or MUSICBRAINZ']; drawMixScreen(); return; }
  art.busy = true; art.results = []; art.errors = []; art.pg = 0; artRedraw();
  try { const r = await searchArt(title, artist, { discogs: art.dg && !!discogsToken(), mb: art.mb }); art.results = r.results; art.errors = r.errors; if (art.dg && !discogsToken()) art.errors.push('Discogs skipped: no token (TOKEN…)'); }
  catch (e) { art.errors = [e.message]; }
  art.busy = false; art.searched = true; artRedraw();
}
async function openArtRelease(rel) {
  art.rel = rel; art.imgs = []; art.slots = { front: null, label: null, back: null }; art.slot = 'front'; art.ipg = 0; art.msg = ''; art.busy = true;
  setTools('artpick');
  try { art.imgs = await releaseImages(rel); art.slots = guessSlots(art.imgs); art.slot = !art.slots.front ? 'front' : !art.slots.label ? 'label' : !art.slots.back ? 'back' : 'front'; }
  catch (e) { art.msg = e.message; }
  art.busy = false; artRedraw();
}
async function useArt() {
  const S = art.slots; if (!S.front && !S.label && !S.back) { art.msg = 'Pick at least one picture (SLEEVE, LABEL A or BACK)'; drawMixScreen(); return; }
  art.busy = true; art.msg = ''; drawMixScreen();
  try {
    const get = async im => (im ? imageBlob(im.url, im.src).catch(() => imageBlob(im.thumb, im.src)) : null);   // the big picture, else the small one
    const [front, label, back] = await Promise.all([get(S.front), get(S.label), get(S.back)]);
    maker.art = { rel: { src: art.rel.src, id: art.rel.id, title: art.rel.title, artist: art.rel.artist, year: art.rel.year }, front, label, back };
    maker.artLabelBmp = label ? await createImageBitmap(label) : front && !maker.image ? await createImageBitmap(front) : null;   // the preview (a sleeve only: the label shows the sleeve, as with MP3s)
    if (!maker.name) maker.name = cleanText(art.rel.title || '', 32);
    art.busy = false; setTools('maker');
    makerSay(`Art ready: ${artSummary().replace(/^Art: /, '')}. ${maker.kind === 'song' && maker.song && maker.song.rec ? 'RE-LABEL = this record, STAMP RECORD = a new one.' : 'STAMP RECORD when you are set.'}`, true, 5000);   // #739
  } catch (e) { art.busy = false; art.msg = 'Pictures not fetched: ' + e.message; drawMixScreen(); }
}
// #738 RE-LABEL (owner): a record picked with SONG… from a playlist, given fetched art (or a PICTURE…) and stamped as a 12", is not
// pressed again: the pictures are stamped onto that record for good (OPFS vire-relabel/<key>_cover|label|back.jpg, key = artist|title),
// they win over the MP3's own pictures everywhere (sleeve, label, back), and the crate goes back to the list it came from.
var relabelIdx = null, relabelP = null;
function relKey(rec) { const s = ((rec.artist || '') + '|' + (rec.title || '')).toLowerCase(); let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; } return 'r' + h.toString(36); }
async function relDir(create) { const root = await navigator.storage.getDirectory(); return root.getDirectoryHandle('vire-relabel', { create }); }
function relReady() {
  if (!relabelP) relabelP = (async () => {
    relabelIdx = new Map();
    try { const d = await relDir(false); for await (const [name, h] of d.entries()) { const m = /^(r[0-9a-z]+)_(cover|label|back)\.jpg$/.exec(name); if (!m) continue; const e = relabelIdx.get(m[1]) || {}; e[m[2]] = h; relabelIdx.set(m[1], e); } } catch (e) {}
  })();
  return relabelP;
}
async function applyRelabel(track) {   // after the MP3's own pictures: the stamped ones replace them (the cover is returned, the label / back are set aside)
  if (!track || !track.record || track.press) return null;
  await relReady(); const e = relabelIdx.get(relKey(track.record)); if (!e) return null;
  let art = null;
  if (e.cover) { const f = await e.cover.getFile(); art = await createImageBitmap(f); artBlobs.set(track.id, f); }
  if (e.label && track.side !== 'B') labelArt.set(track.id, await createImageBitmap(await e.label.getFile()));
  if (e.back) backBlobs.set(track.id, await e.back.getFile());
  return art;
}
async function relabelRecord() {
  const s = maker.song, r = s.rec, A = maker.art || {}, key = relKey(r);
  let label = null;
  if (A.label) label = await labelFrom(A.label);
  else if (maker.image) { const f = await media.getFile('Images', maker.image); if (f) label = await labelFrom(f); }
  const cover = A.front ? await labelFrom(A.front, 1024) : null, back = A.back ? await labelFrom(A.back, 1024) : null;
  if (!label && !cover && !back) throw new Error('no pictures to stamp (FETCH ART… or PICTURE…)');
  await relReady(); const d = await relDir(true), e = relabelIdx.get(key) || {};
  const put = async (k, blob) => { const fh = await d.getFileHandle(key + '_' + k + '.jpg', { create: true }); const w = await fh.createWritable(); await w.write(blob); await w.close(); return fh; };
  if (label) e.label = await put('label', label); if (cover) e.cover = await put('cover', cover); if (back) e.back = await put('back', back);
  relabelIdx.set(key, e);
  for (const t of [r.sides.A, r.sides.B]) if (t) { artCache.delete(t.id); sideCache.delete(t.id); labelArt.delete(t.id); backBlobs.delete(t.id); artBlobs.delete(t.id); }
  let pi = s.pl >= 0 && lib.playlists[s.pl] && lib.playlists[s.pl].records.includes(r) ? s.pl : lib.playlists.findIndex(p => p.records.includes(r));   // back to the list it came from
  if (pi < 0) pi = 0;
  search.q = ''; search.results = null; searchInput.value = '';
  crateState.pl = pi; crateState.sel = Math.max(0, lib.playlists[pi].records.indexOf(r));
  drawCrateScreen(); layoutSleeves();
  return lib.playlists[pi].name;
}
async function relabelNow() {   // #739 RE-LABEL: the picked SONG… record gets the fetched / picked pictures for good, back in its list
  if (maker.busy) return;
  if (!(maker.kind === 'song' && maker.song && maker.song.rec)) { makerSay('RE-LABEL: pick a record from a list first (SONG…)', false, 3500); return; }
  if (!maker.art && !maker.image) { makerSay('RE-LABEL: get pictures first (FETCH ART… or PICTURE…)', false, 3500); return; }
  maker.busy = true; drawMixScreen();
  try {
    const where = await relabelRecord(), t = maker.song.title;
    maker.busy = false; maker.name = ''; maker.art = null; maker.artLabelBmp = null; maker.song = null; maker.image = null;
    makerSay(`✓ NEW ART on "${t}": back in its list, ${where}`, true, 6000);
  } catch (e) { maker.busy = false; makerSay('Not re-labelled: ' + e.message, false, 6000); }
  drawMixScreen();
}
async function pressRecord() {
  if (maker.busy) return;
  if (maker.kind === 'song' && !maker.song) { makerSay('Pick a song first (SONG…)', false, 3000); return; }
  if (maker.kind === 'clip' && !maker.video) { makerSay('Pick a clip first (CLIP…)', false, 3000); return; }
  if (maker.size === 7 && maker.kind === 'song' && maker.song.duration > 6.5 * 60) { makerSay(`Too long for a 7" side (${fmt(maker.song.duration)}; up to about 6:30 at 45 rpm)`, false, 5000); return; }   // #261
  if (false) {   // #739 STAMP RECORD always presses a new record again; re-labelling is the RE-LABEL button (relabelNow)
    maker.busy = true; drawMixScreen();
    try {
      const where = await relabelRecord(), t = maker.song.title;
      maker.busy = false; maker.name = ''; maker.art = null; maker.artLabelBmp = null; maker.song = null; maker.image = null;
      makerSay(`✓ NEW ART on "${t}": back in its list, ${where}`, true, 6000);
    } catch (e) { maker.busy = false; makerSay('Not stamped: ' + e.message, false, 6000); }
    drawMixScreen(); return;
  }
  const title = maker.name.trim() || `DUBPLATE ${new Date().toISOString().slice(5, 16).replace('T', ' ')}`;
  maker.busy = true; drawMixScreen();
  try {
    let label = null; const extra = {}, A = maker.art;
    if (A && A.label) label = await labelFrom(A.label);   // #393 the fetched label wins over a PICTURE…
    else if (maker.image) { const f = await media.getFile('Images', maker.image); if (f) label = await labelFrom(f); }
    if (A && A.front) extra.cover = await labelFrom(A.front, 1024);
    if (A && A.back) extra.back = await labelFrom(A.back, 1024);
    const s = maker.song, src = maker.kind === 'blank' ? { kind: 'blank' } : maker.kind === 'clip' ? { kind: 'video', video: maker.video }
      : { kind: 'song', opfs: s.opfs || null, url: s.url || null, bpm: s.bpm || 0, artist: s.artist || '', from: s.title };
    const p = await savePressing({ id: 'p' + Date.now().toString(36), title, src, made: Date.now(), size: maker.size === 7 ? 7 : 12 }, label, extra);
    if (!lib) lib = emptyLibrary();
    const r = addPressings(lib, [p]); plAttach();   // #392 keep the playlists at the end
    const where = p.size === 7 ? '45s' : 'Unsorted', pi = lib.playlists.findIndex(pl => pl.name === where);   // #261
    search.q = ''; search.results = null; searchInput.value = '';
    crateState.pl = pi; crateState.sel = Math.max(0, lib.playlists[pi].records.indexOf(r));
    drawCrateScreen(); layoutSleeves();
    maker.busy = false; maker.name = ''; maker.art = null; maker.artLabelBmp = null;   // #393
    makerSay(`✓ STAMPED "${title}"${p.size === 7 ? ' (7")' : ''}: in the crate, ${where}`, true, 6000);
  } catch (e) { maker.busy = false; makerSay('Not stamped: ' + e.message, false, 6000); }
  maker.busy = false; drawMixScreen();
}
// #231 built-in example records (web/examples/, streamed like songs from the PC), in Unsorted and the Collection.
// "Sleeve Art Demo": every ID3 picture type the app reads (tools/make_sleeve_demo.py builds it). Long press +
// DELETE hides one for good on this device (vire.hiddenExamples).
const EXAMPLES = [{ id: 'sleeve', title: 'Sleeve Art Demo', artist: 'DirroDJ', bpm: 120, key: 'Am', a: 'examples/Sleeve Art Demo_a.mp3', b: 'examples/Sleeve Art Demo_b.mp3' },
  // #232 the same pictures in one file: front cover, back cover, and an 'Other' picture described 'Label B'
  { id: 'sleeve1', title: 'Sleeve Art Demo (One File)', artist: 'DirroDJ', bpm: 120, key: 'Am', a: 'examples/Sleeve Art Demo (One File).mp3', b: null },
  // #257 a test 7" single (45s list) until 45s can be pressed
  { id: 'single45', title: 'Test 45 (Sleeve Art Demo)', artist: 'DirroDJ', bpm: 120, key: 'Am', a: 'examples/Sleeve Art Demo_a.mp3', b: 'examples/Sleeve Art Demo_b.mp3', size: 7 }];
function hiddenExamples() { try { return JSON.parse(localStorage.getItem('vire.hiddenExamples') || '[]'); } catch { return []; } }
function addExamples(L) {
  const hide = hiddenExamples();
  let un = L.playlists.find(p => p.name === 'Unsorted');
  for (const ex of EXAMPLES) {
    if (hide.includes(ex.id) || L.tracks.has('ex_' + ex.id + '_A')) continue;
    let dest = un;
    if (ex.size === 7) { dest = L.playlists.find(p => p.name === '45s'); if (!dest) { dest = { name: '45s', path: '45s (7" singles on this headset)', records: [] }; L.playlists.push(dest); } }
    else if (!un) { un = dest = { name: 'Unsorted', path: 'Unsorted (on this headset)', records: [] }; L.playlists.splice(Math.min(1, L.playlists.length), 0, un); }
    const r = { id: 'rex_' + ex.id, size: ex.size || 12, title: ex.title, artist: ex.artist, sides: { A: null, B: null }, bpm: ex.bpm, key: ex.key, genre: 'Example', duration: 0, missing: false, paired: !!ex.b, unsorted: true, example: ex.id };
    for (const side of ex.b ? ['A', 'B'] : ['A']) {
      const id = 'ex_' + ex.id + '_' + side, url = encodeURI(side === 'A' ? ex.a : ex.b);
      const t = { id, name: ex.title + '_' + side.toLowerCase(), title: ex.title, side, split: false, artist: ex.artist, album: ex.title, genre: 'Example', key: ex.key, bpm: ex.bpm, duration: 0,
        location: url, url, opfs: null, missing: false, cues: [], unsorted: true, record: r };
      r.sides[side] = t; L.tracks.set(id, t);
    }
    L.records.push(r); dest.records.push(r); L.playlists[0].records.push(r);
  }
  const byT = (a, b) => (a.missing - b.missing) || a.title.localeCompare(b.title);
  if (un) un.records.sort(byT); L.playlists[0].records.sort(byT);
}
// pressed records join the 'Unsorted (on this headset)' list (made if there is none) and the Collection
function addPressings(L, list) {
  let un = L.playlists.find(p => p.name === 'Unsorted');
  if (!un) { un = { name: 'Unsorted', path: 'Unsorted (on this headset)', records: [] }; L.playlists.splice(Math.min(1, L.playlists.length), 0, un); }
  let last = null;
  for (const p of list) {
    const id = 'pr_' + p.id, s = p.src || {};
    if (L.tracks.has(id)) continue;
    const t = { id, name: p.title, title: p.title, side: null, split: false, artist: s.kind === 'song' ? (s.artist || 'Pressed') : 'Pressed on DirroDJ', album: '', genre: '', key: '', bpm: s.bpm || 0, duration: 0,
      location: 'press:' + p.id, url: s.url || null, opfs: s.opfs || null, missing: false, cues: [], unsorted: true, press: p };
    if (s.kind === 'video') t.pressVideo = s.video;
    const r = { id: 'r' + id, title: p.title, artist: t.artist, sides: { A: t, B: null }, bpm: t.bpm, key: '', genre: '', duration: 0, missing: false, paired: false, unsorted: true, pressed: true, size: p.size === 7 ? 7 : 12 };
    let dest = un;   // #261 pressed 45s go to the 45s list
    if (r.size === 7) { dest = L.playlists.find(q => q.name === '45s'); if (!dest) { dest = { name: '45s', path: '45s (7" singles on this headset)', records: [] }; L.playlists.push(dest); } }
    t.record = r; L.tracks.set(id, t); L.records.push(r); dest.records.push(r); L.playlists[0].records.push(r); last = r;
  }
  const byT = (a, b) => (a.missing - b.missing) || a.title.localeCompare(b.title);
  un.records.sort(byT); L.playlists[0].records.sort(byT);
  const p45 = L.playlists.find(q => q.name === '45s'); if (p45) p45.records.sort(byT);
  return last;
}
async function pressArt(track) {
  if (artCache.has(track.id)) return artCache.get(track.id);
  let art = null;
  try { const f = await readLabel(track.press); if (f) { art = await createImageBitmap(f); artBlobs.set(track.id, f); } } catch {}
  try {   // #393 a fetched sleeve: the front is the cover, the label picture stays the label; the back cover goes on the sleeve's back
    const cv = await readPic(track.press, 'cover');
    if (cv) { if (art) labelArt.set(track.id, art); art = await createImageBitmap(cv); artBlobs.set(track.id, cv); }
    const bk = await readPic(track.press, 'back'); if (bk) backBlobs.set(track.id, bk);
  } catch {}
  artCache.set(track.id, art); return art;
}
async function pressBytes(track) {
  const s = track.press.src || {};
  if (s.kind === 'blank') return blankWav();
  if (s.kind === 'video') { const f = await media.getFile('Video', s.video); if (!f) throw new Error(`the clip ${s.video} is no longer on this headset`); return f.arrayBuffer(); }
  if (track.opfs) return (await store.readFile(track.opfs)).arrayBuffer();
  const r = await fetch(track.url); if (!r.ok) throw new Error(`HTTP ${r.status} for the pressed song`); return r.arrayBuffer();
}
// #423 TURNTABLE FEEL (DJ TOOLS > TURNTABLE FEEL, sliders). 100 % = the physics as built (#120 / #272 / #322).
const FEEL_DEF = {
  fric: { label: 'PLATTER FRICTION', lo: 25, hi: 300, v: 100, unit: '%' },   // slipmat friction against the platter (stick / slip)
  scr: { label: 'SCRATCH & DRAG', lo: 25, hi: 150, v: 100, unit: '%' },      // record turn per hand turn (100 % = 1:1, a real record)
  smooth: { label: 'HAND SMOOTHING', lo: 0, hi: 100, v: 0, unit: '%' },      // tracking-noise filter on the hand on the record (default 0%)
  even: { label: 'RADIUS EVEN-OUT', lo: 0, hi: 100, v: 0, unit: '%' },     // #424 any touch radius moves the record like the outer music area (default 0% = true 1:1 polar angle)
  spin: { label: 'SPINDLE TWIST', lo: 25, hi: 300, v: 100, unit: '%' },      // pinch on the spindle: torque passed to the platter
  nudge: { label: 'NUDGE AMOUNT', lo: 25, hi: 300, v: 100, unit: '%' },      // finger on the platter rim: drag / push strength
  grv: { label: 'RECORD GROOVES', lo: 0, hi: 300, v: 100, unit: '%' },       // #455 ring contrast + sheen on the vinyl (looks only, no physics)
  rel: { label: 'RELEASE TIMING', lo: 0, hi: 200, v: -1, unit: 'ms' },       // #829 latency made up when letting go of a held record (-1 = AUTO estimate until calibrated)
};
const FEEL = Object.fromEntries(Object.entries(FEEL_DEF).map(([k, r]) => [k, r.v]));
// #605 MIXER FEEL (DJ TOOLS > MIXER FEEL): knob friction for the controllers / hands (xr.js knob turn); KNOB TWIST is PINCH FIT's kt
const MIXFEEL_DEF = { kfric: { label: 'KNOB FRICTION', lo: 0, hi: 100, v: 50, unit: '%' } };
const MIXFEEL = Object.fromEntries(Object.entries(MIXFEEL_DEF).map(([k, r]) => [k, r.v]));
try { Object.assign(MIXFEEL, JSON.parse(localStorage.getItem('vire.mixfeel') || '{}')); } catch (e) {}
function setMixFeel(k, v) { MIXFEEL[k] = v; try { localStorage.setItem('vire.mixfeel', JSON.stringify(MIXFEEL)); } catch (e) {} }
try { Object.assign(FEEL, JSON.parse(localStorage.getItem('vire.feel') || '{}')); } catch (e) {}
// #829 RELEASE TIMING: the delay between the beat the DJ hears and his release reaching the deck. AUTO = the audio
// output delay the browser reports + ~20 ms of hand pipeline; CALIBRATE (tap the trigger with clicks) measures the lot.
function relAuto() { const c = engine && engine.ctx; return Math.round(((c && c.outputLatency) || 0) * 1000 + ((c && c.baseLatency) || 0) * 1000 + 20); }
function relTimingMs() { return FEEL.rel >= 0 ? FEEL.rel : Math.min(200, relAuto()); }
const relCal = { on: false, taps: [], clicks: [], next: 0, timer: 0, stopT: 0, msg: '', msgT: 0 };
function relCalClick(t) {
  const c = engine.ctx, o = c.createOscillator(), gn = c.createGain();
  o.frequency.value = 1600; gn.gain.setValueAtTime(0, t); gn.gain.linearRampToValueAtTime(0.45, t + 0.002); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  o.connect(gn); gn.connect(c.destination); o.start(t); o.stop(t + 0.05);
}
function relCalSched() { const c = engine.ctx; while (relCal.next < c.currentTime + 0.25) { relCalClick(relCal.next); relCal.clicks.push(relCal.next); relCal.next += 0.5; } }
function relCalStart() {
  const c = engine && engine.ctx; if (!c) { toast('Start the audio first (open a record)', 2500); return; }
  if (c.state === 'suspended') c.resume();
  Object.assign(relCal, { on: true, taps: [], clicks: [], next: c.currentTime + 0.8, msg: '' });
  relCal.timer = setInterval(relCalSched, 50); relCalSched(); relCal.stopT = setTimeout(() => relCalEnd(false), 30000); drawMixScreen();
}
function relCalTap() {   // a trigger press (XR, from xr.js) or a press on the button (desktop); stamped like a record release
  if (!relCal.on) return false;
  const ts = (renderer.xr.isPresenting && frameT ? frameT : performance.now()) / 1000;
  relCal.taps.push({ ts, now: engine.ctx.currentTime });
  if (relCal.taps.length >= 20) relCalEnd(true); else drawMixScreen();
  return true;
}
function relCalEnd(done) {
  clearInterval(relCal.timer); clearTimeout(relCal.stopT); relCal.on = false;
  if (done) {
    const off = Math.min(...relCal.taps.map(p => p.now - p.ts)), errs = [];
    relCal.taps.slice(4).forEach(p => {   // the first four taps are finding the beat
      const eff = p.ts + off + 0.008; let best = null;
      for (const c of relCal.clicks) { const e = eff - c; if (best == null || Math.abs(e) < Math.abs(best)) best = e; }
      if (best != null && Math.abs(best) < 0.25) errs.push(best);
    });
    errs.sort((a, b) => a - b);
    if (errs.length >= 8) {
      const med = errs[errs.length >> 1], spr = errs[Math.floor(errs.length * 0.75)] - errs[Math.floor(errs.length * 0.25)];
      setFeel('rel', Math.max(0, Math.min(200, Math.round(med * 1000))));
      relCal.msg = `RELEASE TIMING ${FEEL.rel} ms (spread ${Math.round(spr * 1000)} ms)`;
    } else relCal.msg = 'Calibration: not enough taps on the clicks, try again';
  } else relCal.msg = relCal.taps.length ? 'Calibration stopped' : '';
  relCal.msgT = performance.now(); drawMixScreen();
}
setGrooveK((FEEL.grv != null ? FEEL.grv : 100) / 100);   // #455
function setFeel(k, v) { FEEL[k] = v; try { localStorage.setItem('vire.feel', JSON.stringify(FEEL)); } catch (e) {} if (k === 'grv') setGrooveK(v / 100); if (k !== 'scr' && k !== 'smooth' && k !== 'even' && k !== 'grv') sendPhysics(); }
// #422 PINCH FIT sliders: key -> range, default (must match xr.js PF)
const PINCH_FIT_DEF = {
  bx: { label: 'BALL IN/OUT', lo: -25, hi: 25, v: 0, unit: 'mm' }, by: { label: 'BALL UP/DN', lo: -25, hi: 25, v: 0, unit: 'mm' },
  bz: { label: 'BALL BK/FWD', lo: -30, hi: 30, v: 0, unit: 'mm' }, kt: { label: 'KNOB TWIST', lo: 30, hi: 300, v: 250, unit: '°' },
  lh: { label: 'HAND LIFT', lo: -20, hi: 60, v: 10, unit: 'mm' }, lg: { label: 'GLOVE LIFT', lo: -20, hi: 60, v: 15, unit: 'mm' },
  pa: { label: 'PINCH TILT', lo: -60, hi: 60, v: 0, unit: '°' }, pt: { label: 'PINCH TURN', lo: -90, hi: 90, v: 0, unit: '°' },
};
// #513 the TV's address, from where this page runs (cabin.dirrodj.club/ = the cly3dj-dev folder on Cloudflare; github.io/cly3dj/ ...); no 'https://'
const venueUrl = () => new URL('venue.html', location.href).href.replace(/[?#].*$/, '').replace(/^https?:\/\//, '');
const TOOLS_NAME = { balls: 'BOUNCE BALLS', desk: 'VJ DESK', dverse: 'DIRROVERSE', acid: 'ACID', mixfeel: 'MIXER FEEL', card: 'CARD', retro: 'RETRO-SCENE', vdancer: 'VECTOR-DANCER', wall: 'VISUALS', dirro: 'DIRROGRAM', holosms: 'HOLOSMS', handfit: 'HAND FIT', home: 'TOOLS', dj: 'DJ TOOLS', looper: 'LOOPER', vj: 'VJ TOOLS', stream: 'TWITCH', maker: 'MAKER', art: 'FETCH ART', pcam: 'WEBCAM', portals: 'PORTALS', rooms: 'ROOMS', night: 'NIGHT LOOK', pgrade: 'FRAME LOOK', tv: 'DIRROTV', studio: 'DIRROVJ', studiokey: 'DIRROVJ KEY', perfcap: 'PERFCAP', laser: 'LASER', props: 'MOVIE PROPS', cine: 'CINEMATICS', panolist: 'PANO LIST' };   // #363 up-button names; #376 / #530 / Gemini_acid
// #470 LOOPER page (DJ TOOLS > LOOPER, or LOOP on the mixer page) and LOOP BANKS page
const LOOP_COL = { empty: ['#2a3140', '#8c96a8'], rec: ['#c8202c', '#fff'], play: ['#1f9a4a', '#fff'], stop: ['#d08a10', '#111'] };
function loopStateLabel() {
  const st = looper.state, now = performance.now() / 1000;
  return st === 'rec' ? `■ LOOP IT ${(now - looper.t0).toFixed(1)}s` : st === 'play' ? '■ STOP' : st === 'stop' ? '▶ PLAY' : '● REC';
}
function loopFill(blink = true) {   // the state colour; STOP / ARMED blinks like the mixer ring
  const st = looper.state, c = LOOP_COL[st] || LOOP_COL.empty;
  if (st === 'stop' && blink && Math.floor(performance.now() / 400) % 2) return ['#5a4010', '#ffd27a'];
  return c;
}
function drawLoopMainBtn(g, x, y, w, h, fs = 15) {   // the mixer page's LOOP button: state colour, opens the LOOPER page
  const [bg, fg] = loopFill(); g.fillStyle = bg; g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; btnLabel(g, 'LOOP ⁺¹', x, y, w, h, fs); g.textBaseline = 'alphabetic';
}
function fmtLoopT(samp, sr) { return (samp / sr).toFixed(3); }
function drawWave(g, L, x, y, w, h, s0, s1, opts = {}) {
  g.fillStyle = '#0a101b'; g.fillRect(x, y, w, h);
  const mid = y + h / 2, span = s1 - s0, X = s => x + (s - s0) / span * w;
  g.strokeStyle = '#1e2a3d'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, mid + 0.5); g.lineTo(x + w, mid + 0.5); g.stroke();
  if (!L) return X;
  const bins = Math.max(8, Math.floor(w)), pk = opts.cache && opts.cache.bins === bins && opts.cache.L === L ? opts.cache.pk : loopDb.peaks(L, bins, s0, s1);
  if (opts.cache && !(opts.cache.bins === bins && opts.cache.L === L)) Object.assign(opts.cache, { bins, L, pk });
  let mx = 0.05; for (let i = 0; i < pk.length; i++) mx = Math.max(mx, Math.abs(pk[i]));
  const k = (h / 2 - 3) / mx, xa = X(L.a), xb = X(L.b);
  for (let i = 0; i < bins; i++) {
    const px = x + i * w / bins, inside = px >= xa && px <= xb;
    g.fillStyle = inside ? '#39a8ff' : '#2a4058';
    const lo = pk[2 * i] * k, hi = pk[2 * i + 1] * k; g.fillRect(px, mid - hi, Math.max(1, w / bins), Math.max(1, hi - lo));
  }
  g.fillStyle = 'rgba(0,0,0,0.45)'; if (xa > x) g.fillRect(x, y, Math.min(w, xa - x), h); if (xb < x + w) g.fillRect(Math.max(x, xb), y, x + w - Math.max(x, xb), h);
  const bar = (bx, col, lbl, sel) => {
    if (bx < x - 1 || bx > x + w + 1) return;
    g.fillStyle = col; g.fillRect(bx - (sel ? 2 : 1), y, sel ? 4 : 2, h);
    g.beginPath(); g.moveTo(bx - 7, y); g.lineTo(bx + 7, y); g.lineTo(bx, y + 9); g.fill();
    g.font = '700 11px system-ui'; g.textAlign = lbl === 'IN' ? 'left' : 'right'; g.textBaseline = 'bottom'; g.fillText(lbl, bx + (lbl === 'IN' ? 5 : -5), y + h - 2); g.textBaseline = 'alphabetic';
  };
  bar(xa, '#40ff70', 'IN', loopUI.sel === 'in'); bar(xb, '#ff4050', 'OUT', loopUI.sel === 'out');
  if (looper.state === 'play' && looper.data === L) { const xp = X(looper.r); if (xp >= x && xp <= x + w) { g.fillStyle = '#fff'; g.fillRect(xp, y, 1.5, h); } }
  return X;
}
// #471 LOOP MASTER: the LOOPER page in the spirit of the Amiga sample editors (owner's AudioMaster reference; our own name
// and logo): cream screen title bar with a sunken readout, black stereo waveform panel (L / R lanes, cyan trace, the
// IN..OUT range shaded), an Amiga scroll bar, dark bevelled gadgets in the bitmap font, an embossed logo band.
const AM = { scr: '#2c2e35', face: '#3d4049', hi: '#9aa0ad', lo: '#0e0f13', txt: '#dfe8f2', dimT: '#6a707c', cyan: '#2ee8e8', cyanD: '#177a7a',
  cream: '#efe6c8', creamD: '#b9b094', ink: '#121212', rng: '#14325c', sel: '#21507e', red: '#ff4a3a', grn: '#4dff7a', amb: '#ffb21e' };
function lmCut(s, w, px) { s = cleanText(s); while (s.length > 1 && bitWidth(s, px) > w) s = s.slice(0, -1); return s; }
function lmFit(s, w, max = 2) { const u = bitWidth(s, 1); return Math.max(1, Math.min(max, Math.floor(((w - 8) / Math.max(1, u)) * 4) / 4)); }
function lanePeaks(L, ch, s0, s1, bins) {
  const out = new Float32Array(bins * 2), span = Math.max(1, s1 - s0);
  for (let i = 0; i < bins; i++) {
    const a = Math.floor(s0 + i * span / bins), b = Math.max(a + 1, Math.floor(s0 + (i + 1) * span / bins)), step = Math.max(1, Math.floor((b - a) / 200));
    let lo = 0, hi = 0;
    for (const c of L.bufs) { if (!c) continue; const x = c[ch]; for (let j = Math.max(0, a); j < Math.min(L.len, b); j += step) { const v = x[j]; if (v < lo) lo = v; if (v > hi) hi = v; } }
    out[2 * i] = lo; out[2 * i + 1] = hi;
  }
  return out;
}
function drawLooperPage(page, T) {
  const { g, W, H, P, L, R } = T;
  const txt = (s, x, y, px, col) => drawBitText(g, cleanText(s), Math.round(x), Math.round(y), px, col, px >= 1.5);
  const bev = (x, y, w, h, up, hi = AM.hi, lo = AM.lo) => {
    g.fillStyle = up ? hi : lo; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
    g.fillStyle = up ? lo : hi; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
  };
  const gad = (x, y, w, h, label, sel, act, dim, col, max = 2) => {   // dark Amiga gadget; sel = pressed in, blue
    g.fillStyle = sel ? AM.sel : AM.face; g.fillRect(x, y, w, h); bev(x, y, w, h, !sel);
    const s = cleanText(label), px = lmFit(s, w, max), tw = bitWidth(s, px);
    txt(s, x + (w - tw) / 2, y + (h - 7 * px) / 2 + (sel ? 1 : 0), px, dim ? AM.dimT : col || AM.txt);
    const hit = { x, y, w, h, act }; if (act && !dim) VP_HIT.push(hit); return hit;
  };
  const creamGad = (x, y, w, h, label, act, dim) => {
    g.fillStyle = AM.cream; g.fillRect(x, y, w, h); bev(x, y, w, h, true, '#ffffff', AM.creamD);
    const s = cleanText(label), px = lmFit(s, w, 1.5), tw = bitWidth(s, px); txt(s, x + (w - tw) / 2, y + (h - 7 * px) / 2, px, dim ? AM.creamD : AM.ink);
    if (act && !dim) VP_HIT.push({ x, y, w, h, act });
  };
  const panel = (x, y, w, h) => { g.fillStyle = AM.scr; g.fillRect(x, y, w, h); bev(x, y, w, h, false); };
  const logo = (x, y, w, h) => {   // our own embossed logo band: fine stripes, 'Dirro' small, 'LoopMaster' big, a credit line
    g.fillStyle = '#34373f'; g.fillRect(x, y, w, h); g.fillStyle = '#2d3037'; for (let yy = y; yy < y + h; yy += 3) g.fillRect(x, yy, w, 1);
    bev(x, y, w, h, false);
    const big = Math.round(Math.min(40, h * 0.6, w / 7)), cx = x + w / 2, by = y + h * 0.57;
    g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const word = (s, fx, fy, sz) => { g.font = `italic 700 ${sz}px "Times New Roman", Georgia, serif`;
      g.fillStyle = '#16171c'; g.fillText(s, fx + 1.5, fy + 1.5); g.fillStyle = '#a3a9b6'; g.fillText(s, fx - 1, fy - 1); g.fillStyle = '#5f6470'; g.fillText(s, fx, fy); };
    g.font = `italic 700 ${big}px "Times New Roman", Georgia, serif`; const bw = g.measureText('LoopMaster').width;
    const sm = Math.round(big * 0.45); word('LoopMaster', cx + sm * 1.1, by, big);
    word('Dirro', cx - bw / 2 - sm * 0.2, by - big * 0.45, sm);
    g.restore();
    const cr = 'DIRRODJ VINYL LOOPER  2026 DIRROGATE', cpx = P ? 1 : 1.25; txt(cr, x + (w - bitWidth(cr, cpx)) / 2, y + h - 7 * cpx - (P ? 6 : 3), cpx, '#7d838f');
  };
  g.fillStyle = AM.scr; g.fillRect(0, 0, W, H);
  // ---------- screen title bar: name, readout box, gadgets (DJ TOOLS / PREVIEW / BACK)
  const tbY = P ? 24 : 0, tbH = P ? 32 : 30;
  g.fillStyle = AM.cream; g.fillRect(0, tbY, W, tbH); g.fillStyle = AM.ink; g.fillRect(0, tbY + tbH - 2, W, 2);
  const title = page === 'loopbanks' ? (P ? 'BANKS' : 'LOOP MASTER - BANKS') : 'LOOP MASTER';
  { const tp = P ? Math.min(1.5, lmFit(title, 120, 1.5)) : 2; txt(title, L + 4, tbY + (tbH - 7 * tp) / 2, tp, AM.ink); }
  { const gh = tbH - 8, gy = tbY + 3; let gx = R;
    const nav = [['BACK', navCan() ? navBack : null, !navCan(), P ? 58 : 70], ['PREVIEW', () => setMonitor(!monOn), false, P ? 70 : 84]];
    if (!P) nav.push([page === 'loopbanks' ? 'LOOPER' : 'DJ TOOLS', () => setTools(page === 'loopbanks' ? 'looper' : 'dj'), false, 92]);
    for (const [lab, act, dim, w] of nav) { gx -= w; creamGad(gx, gy, w, gh, lab === 'PREVIEW' && monOn ? 'PREVIEW *' : lab, act, dim); gx -= 4; }
    T.navX = gx;
  }
  const Ld = looper.data, sr = Ld ? Ld.sr : (engine.ctx ? engine.ctx.sampleRate : 48000);
  const readout = () => {
    if (looper.state === 'rec') return [`RECORDING ${(performance.now() / 1000 - looper.t0).toFixed(1)} S`, ''];
    if (!Ld) return ['LOOP = EMPTY', ''];
    const len = (Ld.b - Ld.a) / Ld.sr;
    return [`LOOP = ${len.toFixed(3)} S`, `IN ${fmtLoopT(Ld.a, sr)}  OUT ${fmtLoopT(Ld.b, sr)}${Ld.bpm ? `  ${(len * Ld.bpm / 60).toFixed(2)} BEATS` : ''}`];
  };
  const dispBox = (x, y, w, h) => {   // the sunken display, like 'Display = ...'
    g.fillStyle = AM.cream; g.fillRect(x, y, w, h); g.strokeStyle = AM.ink; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    const [a, b] = readout(), msg = performance.now() < loopUI.msgT ? loopUI.msg : '';
    if (h > 30) { txt(a, x + 8, y + 6, 1.5, AM.ink); const p2 = lmFit(cleanText(msg || b), w - 16, 1.25), l2 = lmCut(msg || b, w - 16, p2); txt(l2, x + 8, y + h - 7 * p2 - 6, p2, msg ? '#8a2a10' : AM.ink); }
    else { const s0 = msg || (b ? `${a}  ${b}` : a), sp = lmFit(cleanText(s0), w - 16, 1.5), s = lmCut(s0, w - 16, sp); txt(s, x + 8, y + (h - 7 * sp) / 2, sp, msg ? '#8a2a10' : AM.ink); }
  };
  if (page === 'loopbanks') {
    const B = loopUI.banks, y0 = tbY + tbH + 8, rh = P ? 46 : 34;
    if (!B || !B.length) { txt(!B ? 'READING THE BANKS...' : 'NO BANKS YET. FILL THE SLOTS, THEN SAVE BANK.', L + 4, y0 + 10, 1.5, AM.txt); if (loopUndo.length) gad(R - 96, H - (P ? 62 : 32), 96, 26, 'UNDO', false, loopUndoDo, false, AM.amb); return; }
    const per = Math.floor((H - y0 - (P ? 70 : 40)) / (rh + 4)), pages = Math.ceil(B.length / per), pg = clamp(loopUI.bankPg || 0, 0, pages - 1);
    B.slice(pg * per, pg * per + per).forEach((b, i) => {
      const y = y0 + i * (rh + 4), del = loopUI.bankDel === b.name, dw = del ? 110 : 0;
      const hit = gad(L, y, R - L - dw - (dw ? 4 : 0), rh, '', false, () => { loopUI.bankDel = ''; loopLoadBank(b.name); });
      hit.long = () => { loopUI.bankDel = b.name; drawMixScreen(); };
      txt(b.name, L + 10, y + (P ? 8 : (rh - 14) / 2), 2, AM.cyan);
      const info = `${b.used || 0}/4 SLOTS  ${b.t ? new Date(b.t).toLocaleString('en', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).toUpperCase() : ''}`;
      if (P) txt(info, L + 10, y + rh - 14, 1.25, AM.txt); else txt(info, R - dw - 12 - bitWidth(cleanText(info), 1.25), y + (rh - 9) / 2, 1.25, AM.txt);
      if (del) gad(R - dw, y, dw, rh, 'DELETE', true, async () => { loopUI.bankDel = ''; await loopDeleteBank(b.name); drawMixScreen(); }, false, AM.red);
    });
    const by = H - (P ? 62 : 32);
    if (pages > 1) { gad(L, by, 60, 26, '<', false, () => { loopUI.bankPg = Math.max(0, pg - 1); }, pg === 0); gad(L + 64, by, 60, 26, '>', false, () => { loopUI.bankPg = pg + 1; }, pg >= pages - 1); }
    gad(R - 96, by, 96, 26, 'UNDO', false, loopUndoDo, !loopUndo.length, AM.amb);   // #473
    { const hs = 'TAP = LOAD INTO THE 4 SLOTS. HOLD = DELETE.', x0 = L + (pages > 1 ? 136 : 4), hp = lmFit(hs, R - 104 - x0, 1.25); txt(hs, x0, by + (26 - 7 * hp) / 2, hp, AM.dimT); }
    return;
  }
  ensureLoopSlots();
  if (!engine.ctx) { txt('START THE DECKS FIRST.', L + 4, tbY + tbH + 20, 2, AM.txt); return; }
  // ---------- layout
  const gap = 4;
  let dX, dY, dW, dH, wx, wy, ww, wh, sy;
  if (P) { dX = L; dY = tbY + tbH + 6; dW = R - L; dH = 40; wx = L; wy = dY + dH + 6; ww = R - L; wh = 236; }
  else { dX = T.navX - 300; dY = tbY + 4; dW = 296; dH = tbH - 8; wx = 8; wy = tbY + tbH + 4; ww = W - 16; wh = 92; }
  if (!P) { const tw = bitWidth('LOOP MASTER', 2) + 16; dX = Math.max(L + tw, dX); dW = T.navX - 4 - dX; }
  dispBox(dX, dY, dW, dH);
  sy = wy + wh + 2;
  // ---------- view window (samples)
  if (Ld && loopUI.vFor !== Ld) { loopUI.vFor = Ld; loopUI.v0 = 0; loopUI.v1 = Ld.len; }
  const len = Ld ? Ld.len : 1, minSpan = Math.round(0.02 * sr);
  const setView = (a, b) => { let s = clamp(b - a, minSpan, len); a = clamp(a, 0, len - s); loopUI.v0 = a; loopUI.v1 = a + s; drawMixScreen(); };
  const v0 = Ld ? loopUI.v0 : 0, v1 = Ld ? loopUI.v1 : 1, X = s => wx + (s - v0) / (v1 - v0) * ww, S = px => v0 + (px - wx) / ww * (v1 - v0);
  // ---------- waveform panel: two lanes
  g.fillStyle = '#000'; g.fillRect(wx, wy, ww, wh); g.strokeStyle = '#6a707c'; g.lineWidth = 2; g.strokeRect(wx + 1, wy + 1, ww - 2, wh - 2);
  const laneH = (wh - 6) / 2;
  if (looper.state === 'rec') {
    const t = performance.now() / 1000 - looper.t0;
    txt(`REC ${t.toFixed(1)} S OF 30`, wx + 12, wy + 12, 2, AM.red);
    g.fillStyle = AM.red; g.fillRect(wx + 12, wy + wh / 2 - 3, (ww - 24) * Math.min(1, t / 30), 6);
  } else if (!Ld) {
    for (let k = 0; k < 2; k++) { const my = Math.round(wy + 3 + laneH * k + laneH / 2); g.fillStyle = AM.cyanD; g.fillRect(wx + 3, my, ww - 6, 1); }
    const s = 'NO LOOP. REC SAMPLES THE CUE CHANNEL, OR TAP A SLOT.'; txt(s, wx + (ww - bitWidth(s, 1.5)) / 2, wy + 10, 1.5, AM.txt);
  } else {
    const xa = X(Ld.a), xb = X(Ld.b), cols = Math.max(16, Math.floor((ww - 6) / (P ? 1 : 1.5)));
    g.fillStyle = AM.rng; g.fillRect(Math.max(wx + 3, xa), wy + 3, Math.max(0, Math.min(wx + ww - 3, xb) - Math.max(wx + 3, xa)), wh - 6);
    for (let k = 0; k < 2; k++) {
      const top = wy + 3 + laneH * k, my = top + laneH / 2, pk = lanePeaks(Ld, k, v0, v1, cols), kk = (laneH / 2 - 3);
      if (k) { g.fillStyle = '#4a4f5a'; g.fillRect(wx + 3, top - 1, ww - 6, 2); }
      for (let i = 0; i < cols; i++) {
        const px = wx + 3 + i * (ww - 6) / cols, sm = S(px), inside = sm >= Ld.a && sm <= Ld.b;
        g.fillStyle = inside ? AM.cyan : AM.cyanD;
        const lo = Math.max(-1, pk[2 * i]) * kk, hi = Math.min(1, pk[2 * i + 1]) * kk;
        g.fillRect(px, my - hi, Math.max(1, (ww - 6) / cols), Math.max(1, hi - lo));
      }
      g.fillStyle = AM.cyan; g.fillRect(wx + 3, Math.round(my), ww - 6, 1);
      txt(k ? 'R' : 'L', wx + 8, top + 4, 1.25, '#6a707c');
    }
    const mark = (x, lab, sel) => {
      if (x < wx + 2 || x > wx + ww - 2) return;
      const c = sel ? '#ffe14a' : '#ffffff'; g.fillStyle = c; g.fillRect(Math.round(x) - (sel ? 1 : 0), wy + 3, sel ? 3 : 1, wh - 6);
      const tw = bitWidth(lab, 1.25) + 6, tx = lab === 'IN' ? x + 2 : x - tw - 1; g.fillRect(tx, wy + 4, tw, 12); txt(lab, tx + 3, wy + 6, 1.25, '#000');
    };
    mark(xa, 'IN', loopUI.sel === 'in'); mark(xb, 'OUT', loopUI.sel === 'out');
    if (looper.state === 'play' && looper.data === Ld) { const xp = X(looper.r); if (xp > wx && xp < wx + ww) { g.fillStyle = AM.red; g.fillRect(xp, wy + 3, 2, wh - 6); } }
    const sc = `VIEW = ${((v1 - v0) / sr).toFixed(3)} S${Ld.src ? '  FROM ' + Ld.src : ''}${looper.slot ? '  SLOT ' + looper.slot : ''}`;
    { const scp = lmFit(cleanText(sc), ww - 20, 1.25); txt(sc, wx + ww - 8 - bitWidth(cleanText(sc), scp), wy + wh - 7 * scp - 6, scp, '#6a707c'); }
    const hit = { x: wx, y: wy, w: ww, h: wh, drag: true, act: px => {   // drag: the nearer marker (picked where the finger lands)
      const s = clamp(S(px), 0, Ld.len);
      if (screenDrag !== hit) loopUI.sel = Math.abs(s - Ld.a) < Math.abs(s - Ld.b) ? 'in' : 'out';
      if (loopUI.sel === 'in') loopRegion(s, Ld.b); else loopRegion(Ld.a, s);
    } };
    VP_HIT.push(hit);
  }
  // ---------- scroll bar
  { const sh = P ? 22 : 18, aw = P ? 30 : 26, tx = wx + aw + 2, tw = ww - 2 * aw - 4, span = v1 - v0;
    const arrowGad = (x, dir) => { gad(x, sy, aw, sh, '', false, Ld ? () => setView(v0 + dir * span * 0.5, v1 + dir * span * 0.5) : null, !Ld);
      g.fillStyle = AM.txt; const cx = x + aw / 2, cy = sy + sh / 2, a = sh * 0.26; g.fillRect(cx - a * 1.4, cy - 1, a * 2.8, 2); g.beginPath();
      if (dir < 0) { g.moveTo(cx - a * 1.6, cy); g.lineTo(cx - a * 0.4, cy - a); g.lineTo(cx - a * 0.4, cy + a); } else { g.moveTo(cx + a * 1.6, cy); g.lineTo(cx + a * 0.4, cy - a); g.lineTo(cx + a * 0.4, cy + a); } g.fill(); };
    arrowGad(wx, -1); arrowGad(wx + ww - aw, 1);
    g.fillStyle = '#1b1d22'; g.fillRect(tx, sy, tw, sh); bev(tx, sy, tw, sh, false);
    const kx = tx + 3 + (Ld ? v0 / len : 0) * (tw - 6), kw = Math.max(14, (Ld ? span / len : 1) * (tw - 6));
    g.fillStyle = '#c9ccd4'; g.fillRect(kx, sy + 3, Math.min(kw, tx + tw - 3 - kx), sh - 6); bev(kx, sy + 3, Math.min(kw, tx + tw - 3 - kx), sh - 6, true, '#ffffff', '#6a707c');
    if (Ld) VP_HIT.push({ x: tx, y: sy - 4, w: tw, h: sh + 8, drag: true, act: px => { const c = clamp((px - tx - 3) / (tw - 6), 0, 1) * len; setView(c - span / 2, c + span / 2); } });
    sy += sh + 6;
  }
  // ---------- gadget groups
  const st = looper.state, blinkOff = st === 'stop' && Math.floor(performance.now() / 400) % 2;
  const stCol = st === 'rec' ? AM.red : st === 'play' ? AM.grn : st === 'stop' ? (blinkOff ? '#7a5510' : AM.amb) : AM.txt;
  const stTxt = st === 'rec' ? 'REC->' : st === 'play' ? 'LOOP->' : st === 'stop' ? (looper.slot ? 'ARMED' : 'STOPPED') : 'READY';
  const act = 'REC/PLAY/CLR';   // #474 owner: one label; the state shows in the cyan line above and the label colour
  const dimE = !Ld || st === 'rec', dimV = !Ld;
  const slotG = (x, y, w, h, n) => {
    const Sx = loopSlots[n - 1], cur = looper.slot === n, del = loopUI.del === n, flash = loopUI.store && Math.floor(performance.now() / 300) % 2;
    const col = del ? AM.red : cur ? AM.amb : Sx ? AM.cyan : AM.dimT;
    const hit = gad(x, y, w, h, del ? 'EMPTY?' : Sx ? '' : String(n), cur || del || flash, () => loopSlotTap(n), false, col);
    hit.long = () => { if (loopSlots[n - 1]) { loopUI.del = n; drawMixScreen(); } };
    if (Sx && !del) {   // number on top, length under it
      const s = ((Sx.b - Sx.a) / Sx.sr).toFixed(2) + 'S', np = h > 30 ? 2 : 1.5, sel = cur || flash;
      txt(String(n), x + (w - bitWidth(String(n), np)) / 2, y + 3 + (sel ? 1 : 0), np, col); txt(s, x + (w - bitWidth(s, 1)) / 2, y + h - 10, 1, AM.txt);
    }
  };
  const volG = (x, y, w, h) => {
    const lw = bitWidth('VOLUME', 1.5) + 12, v = mixVal['loop.vol'] ?? 0.8, tx = x + lw, tw = w - lw - 4;
    g.fillStyle = AM.face; g.fillRect(x, y, w, h); bev(x, y, w, h, true); txt('VOLUME', x + 6, y + (h - 10) / 2, 1.5, AM.txt);
    g.fillStyle = '#1b1d22'; g.fillRect(tx, y + 5, tw, h - 10); bev(tx, y + 5, tw, h - 10, false);
    g.fillStyle = '#c9ccd4'; g.fillRect(tx + 3, y + 8, Math.max(4, (tw - 6) * v), h - 16);
    VP_HIT.push({ x: tx, y, w: tw, h, drag: true, act: px => { setMix('loop.vol', clamp((px - tx - 3) / (tw - 6), 0, 1)); drawMixScreen(); } });
  };
  const storeG = (x, y, w, h) => gad(x, y, w, h, loopUI.store ? 'TAP SLOT' : 'STORE', loopUI.store, () => { if (!looper.data) { loopSay('Nothing to store: record a loop first'); return; } loopUI.store = !loopUI.store; loopUI.del = 0; }, !looper.data);
  const saveG = (x, y, w, h) => gad(x, y, w, h, 'SAVE BANK', false, () => { const d = new Date(), def = `BANK ${d.getDate()} ${d.toLocaleString('en', { month: 'short' }).toUpperCase()} ${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`; openKbd('LOOP BANK NAME (saves all 4 slots)', def, false, 40, t => loopSaveBank(t.trim() || def), 'looper'); }, !loopSlots.some(Boolean));
  const loadG = (x, y, w, h) => gad(x, y, w, h, 'LOAD BANK', false, loopOpenBanks);
  // gemini_neon 2026-11-19: SIDE B button replaces redundant DJ TOOLS below LOAD BANK (DJ TOOLS stays in top title bar)
  const anySideB = decks.some(hasSideBOnPlatter);
  const sideBG = (x, y, w, h) => gad(x, y, w, h, sideBBusy ? 'LOADING…' : 'SIDE B', false, loopLoadSideB, sideBBusy, anySideB ? AM.cyan : AM.dimT);
  const zoomTo = f => { const c = loopUI.sel === 'in' ? Ld.a : Ld.b, s = (v1 - v0) * f; setView(c - s / 2, c + s / 2); };
  const viewGads = [[P ? 'SHOW RNG' : 'SHOW RANGE', () => { const m = (Ld.b - Ld.a) * 0.06; setView(Ld.a - m, Ld.b + m); }], ['SHOW ALL', () => setView(0, len)], ['ZOOM', () => zoomTo(0.25)], ['TELE', () => zoomTo(4)]];
  const markGads = [['IN', loopUI.sel === 'in', () => { loopUI.sel = 'in'; }], ['OUT', loopUI.sel === 'out', () => { loopUI.sel = 'out'; }], ['ALL', false, () => loopRegion(0, Ld.len)], ['FIX', false, loopFix]];   // #500 FIX LOOP
  const editGads = [['CUT', () => loopCopy(true), dimE], ['COPY', () => loopCopy(false), dimE], ['PASTE', loopPaste, !loopClip.bufs || st === 'rec'], ['UNDO', loopUndoDo, !loopUndo.length]];   // #474
  const nudgeGads = [['-10MS', () => loopNudge(-10)], ['-1MS', () => loopNudge(-1)], ['+1MS', () => loopNudge(1)], ['+10MS', () => loopNudge(10)]];
  if (!P) {
    const gy = sy, rH = 26, gH = 3 * rH + 2 * gap + 8, x0 = 8;
    const grp = (x, w) => { panel(x, gy, w, gH); return [x + 4, gy + 4, w - 8]; };
    let [x, y, w] = grp(x0, 120);   // slots
    { const hw = (w - gap) / 2; slotG(x, y, hw, rH, 1); slotG(x + hw + gap, y, hw, rH, 2); slotG(x, y + rH + gap, hw, rH, 3); slotG(x + hw + gap, y + rH + gap, hw, rH, 4); storeG(x, y + 2 * (rH + gap), w, rH); }
    [x, y, w] = grp(x0 + 126, 108);   // transport
    txt(stTxt, x + (w - bitWidth(stTxt, 2)) / 2, y + 5, 2, AM.cyan);
    { const bh = 2 * rH + gap, hit = gad(x, y + rH, w, bh, '', st !== 'empty', () => pressLooper('tablet'), false, stCol); hit.long = clearLooper;   // #474 REC / PLAY / CLR stacked
      const lp = 1.75, off = st !== 'empty' ? 1 : 0; ['REC', 'PLAY', 'CLEAR'].forEach((l, i) => txt(l, x + (w - bitWidth(l, lp)) / 2, y + rH + (bh - 3 * 7 * lp - 2 * 4) / 2 + i * (7 * lp + 4) + off, lp, stCol)); }
    [x, y, w] = grp(x0 + 240, 196);   // markers
    { const mw = [38, 44, 40, w - 122 - 3 * gap]; let mx = x; markGads.forEach(([l, on, a], i) => { gad(mx, y, mw[i], rH, l, on, a, dimE, l === 'FIX' ? AM.grn : null); mx += mw[i] + gap; });   // #500 FIX LOOP gets the last slot
      const w4 = (w - 3 * gap) / 4; nudgeGads.forEach(([l, a], i) => gad(x + i * (w4 + gap), y + rH + gap, w4, rH, l, false, a, dimE));
      editGads.forEach(([l, a, dim], i) => gad(x + i * (w4 + gap), y + 2 * (rH + gap), w4, rH, l, false, a, dim, l === 'UNDO' ? AM.amb : null)); }
    [x, y, w] = grp(x0 + 442, 186);   // view + volume
    { const w2 = (w - gap) / 2; viewGads.forEach(([l, a], i) => gad(x + (i % 2) * (w2 + gap), y + Math.floor(i / 2) * (rH + gap), w2, rH, l, false, a, dimV)); volG(x, y + 2 * (rH + gap), w, rH); }
    [x, y, w] = grp(x0 + 634, W - 8 - (x0 + 634));   // banks
    saveG(x, y, w, rH); loadG(x, y + rH + gap, w, rH);
    sideBG(x, y + 2 * (rH + gap), w, rH);   // gemini_neon 2026-11-19: replaced DJ TOOLS with SIDE B
    logo(8, gy + gH + 4, W - 16, H - (gy + gH + 4) - 4);
  } else {
    const rH = 34, x = L, w = R - L; let y = sy;
    panel(x, y, w, 2 * rH + 18); txt(stTxt, x + 8, y + 7, 2, AM.cyan); { const hit = gad(x + 4, y + 26, w - 8, rH + 18 - 6, act, st !== 'empty', () => pressLooper('tablet'), false, stCol); hit.long = clearLooper; } y += 2 * rH + 22;
    const w4 = (w - 3 * gap) / 4; for (let n = 1; n <= 4; n++) slotG(x + (n - 1) * (w4 + gap), y, w4, rH + 6, n); y += rH + 6 + gap;
    storeG(x, y, w4, rH); saveG(x + w4 + gap, y, w4, rH); loadG(x + 2 * (w4 + gap), y, w4, rH); sideBG(x + 3 * (w4 + gap), y, w4, rH); y += rH + gap;   // gemini_neon 2026-11-19: added SIDE B in portrait row
    markGads.forEach(([l, on, a], i) => gad(x + i * (w4 + gap), y, w4, rH, l, on, a, dimE, l === 'FIX' ? AM.grn : null)); y += rH + gap;
    nudgeGads.forEach(([l, a], i) => gad(x + i * (w4 + gap), y, w4, rH, l, false, a, dimE)); y += rH + gap;
    editGads.forEach(([l, a, dim], i) => gad(x + i * (w4 + gap), y, w4, rH, l, false, a, dim, l === 'UNDO' ? AM.amb : null)); y += rH + gap;
    viewGads.forEach(([l, a], i) => gad(x + i * (w4 + gap), y, w4, rH, l, false, a, dimV)); y += rH + gap;
    volG(x, y, w, rH); y += rH + gap;
    logo(x, y, w, Math.max(40, H - 28 - y));
  }
}
// #478 VJ TOOLS > MOVIE PROPS: spawn row, list of the props in the room (tap = select, X = remove) and the selected prop's controls
const pcs = v => Math.round(v * 100) + '%';
var btnGreen = false; var btnHold = false;   // #774 the next btn has a long press: its label keeps clear of the 👆 at the right   // #545 see the tools-page btn (var: drawMixScreen can run before this line)
function onGreen(label) { return typeof label === 'string' && /(:\s*ON\b|\sON$|^ON$)/.test(label); }   // #699 owner: a button that says ON (SOUND: ON, TV ON, 25 FPS: ON) is green when on
function selFill(label) { return /TAP AGAIN|DELETE|FORGET|END STREAM|TAKES OVER|● REC/.test(String(label || '')) ? '#c8202c' : '#1f9d55'; }   // #700 owner: every selected / on button is green; only confirm-again and destructive presses stay red
let holoLibCache = null;   // #671
let propsClearT = 0, mpTab = 'props', mpSurfName = '', surfDelT = 0;
function drawCinePage(T) {
  const { g, W, H, P, L, R, btn, head, note } = T;
  const y0 = head('CYBERCINEMATICS', 'setup');
  if (!cine) { note('CyberCinematics runs on the headset / desktop app.', y0 + 14); return; }
  const S = cine.S, cc = P ? 1 : 2, cg = 6, cw = (R - L - cg * (cc - 1)) / cc;
  let CR = P ? 36 : 33, chh = CR - 3;   // #878 landscape: rows shrink so the last ones (BLEND NEXT, PANO LIST) stay on the screen
  const cells = [
    { b: 1, label: `BLACK PRO-MIST: ${S.mist.toUpperCase()}`, on: S.mist !== 'off', act: () => { cine.cycleMist(); drawMixScreen(); } },
    { s: 1, label: 'CGI EDGE SOFTEN', v: clamp(S.soften / 1.5, 0, 1), txt: S.soften.toFixed(2) + ' px', set: v => { cine.set('soften', +(v * 1.5).toFixed(2)); } },
    { s: 1, label: 'FILM / SENSOR GRAIN', v: clamp(S.grain / 0.04, 0, 1), txt: (S.grain * 100).toFixed(1) + '%', set: v => { cine.set('grain', +(v * 0.04).toFixed(4)); } },
    { b: 1, label: S.ca ? 'CORNER CA: ON' : 'CORNER CA: OFF', on: S.ca, act: () => { cine.set('ca', !S.ca); drawMixScreen(); } },
    { b: 1, label: `GOPRO 1 DoF: ${cine.dofFor(1).toUpperCase()}`, on: cine.dofFor(1) !== 'off', act: () => { cine.cycleDof(1); drawMixScreen(); } },
    { b: 1, label: `GOPRO 2 DoF: ${cine.dofFor(2).toUpperCase()}`, on: cine.dofFor(2) !== 'off', act: () => { cine.cycleDof(2); drawMixScreen(); } },
    { b: 1, label: S.hcBokeh ? 'HCAM BG BOKEH: ON' : 'HCAM BG BOKEH: OFF', on: S.hcBokeh, act: () => { cine.set('hcBokeh', !S.hcBokeh); drawMixScreen(); } },
    { b: 1, label: `BOOTH MOTES: ${S.motes.toUpperCase()}`, on: S.motes !== 'off', act: () => { cine.cycleMotes(); drawMixScreen(); } },
    { s: 1, label: 'MOTE DENSITY', v: clamp(S.moteDensity, 0, 1), txt: Math.round(S.moteDensity * 100) + '%', set: v => { cine.set('moteDensity', +v.toFixed(2)); } },
    { b: 1, label: S.haze ? 'BOOTH HAZE BOOST: ON' : 'BOOTH HAZE BOOST: OFF', on: S.haze, act: () => { cine.set('haze', !S.haze); drawMixScreen(); } },
    { b: 1, label: S.panoRot ? `PANO DRIFT: ${S.panoRot}B (${S.panoRot * 4}b)` : 'PANO DRIFT: OFF', on: S.panoRot > 0, act: () => { const i = PANO_ROTS.indexOf(S.panoRot); cine.set('panoRot', PANO_ROTS[(i + 1) % PANO_ROTS.length]); drawMixScreen(); } },
    { b: 1, label: `32-BAR GRADE: ${S.panoGrade.toUpperCase()}`, on: S.panoGrade !== 'off', act: () => { const i = PANO_GRADES.indexOf(S.panoGrade); cine.set('panoGrade', PANO_GRADES[(i + 1) % PANO_GRADES.length]); drawMixScreen(); } },
    { b: 1, label: S.panoBreathe ? '8-BAR BREATHE: ON' : '8-BAR BREATHE: OFF', on: S.panoBreathe, act: () => { cine.set('panoBreathe', !S.panoBreathe); drawMixScreen(); } },
    { b: 1, label: `PANO AUTO: ${S.panoAuto.toUpperCase()}`, on: S.panoAuto !== 'off', act: () => { cine.cyclePanoAuto(); drawMixScreen(); } },
    { b: 1, label: cine.panoBlending ? 'BLENDING…' : `BLEND NEXT → (${cine.panoList.length})`, on: cine.panoBlending, act: () => { blendNextPano(); }, dim: !cine.panoList.length },
    { b: 1, label: `PANO LIST (${cine.panoList.length}) ▸`, on: cine.panoList.length > 0, act: () => setTools('panolist') },
  ];
  if (!P) { CR = Math.min(33, Math.floor((H - y0 - 6) / Math.ceil(cells.length / cc))); chh = CR - 3; }
  cells.forEach((c, i) => {
    const x = L + (i % cc) * (cw + cg), y = y0 + 4 + Math.floor(i / cc) * CR;
    if (c.s) tSlider(g, x, y, cw, chh, c.label, c.v, c.txt, c.set);
    else btn(x, y, cw, chh, c.label, c.on, c.dim ? null : c.act, !!c.dim, P ? 15 : 13);
  });
  if (P) note('Freeze-Frame Handover holds Video A\'s last frame, frees its decoder, then blends live Video B in (max 1 decoder on Quest 3). Add panos in VISUALS > PANO > + PANO LIST.', y0 + 4 + Math.ceil(cells.length / cc) * CR + 10);
}
function drawPanoListPage(T) {
  const { g, W, H, P, L, R, btn, head, note } = T;
  const y0 = head('PANO LIST', 'cine', cine && cine.panoList.length ? { label: 'CLEAR ALL', on: false, act: () => { cine.clearPanoList(); drawMixScreen(); } } : null);
  if (!cine || !cine.panoList.length) {
    note('Your PANO LIST is empty. Open VISUALS > PANO, tap a still or video pano, then tap + PANO LIST to build your CYBERMoonday set arc.', y0 + 18);
    btn(L, y0 + 82, R - L, 40, 'OPEN VISUALS > PANO ▸', false, () => { setTools(null); videoPage = true; vpFolder = 'Pano'; vpLoad(); drawMixScreen(); }, false, 15);
    return;
  }
  const rh = P ? 40 : 34, maxShow = Math.min(cine.panoList.length, P ? 10 : 7);
  for (let i = 0; i < maxShow; i++) {
    const it = cine.panoList[i], y = y0 + 6 + i * (rh + 4);
    const active = i === cine.panoIdx;
    const tag = it.folder === 'Video pano' ? 'VID' : 'IMG';
    btn(L, y, R - L - 46, rh, `${i + 1}. [${tag}] ${it.name}`, active, () => { cine.panoIdx = i; blendToPano(it.folder, it.name); }, false, P ? 14 : 13);
    btn(R - 42, y, 42, rh, '✕', false, () => { cine.removePano(i); drawMixScreen(); }, false, 14);
  }
  const by = y0 + 10 + maxShow * (rh + 4);
  btn(L, by, (R - L - 8) / 2, 38, `PANO AUTO: ${cine.S.panoAuto.toUpperCase()}`, cine.S.panoAuto !== 'off', () => { cine.cyclePanoAuto(); drawMixScreen(); }, false, 14);
  btn(L + (R - L - 8) / 2 + 8, by, (R - L - 8) / 2, 38, cine.panoBlending ? 'BLENDING…' : 'BLEND NEXT →', cine.panoBlending, () => blendNextPano(), false, 14);
}
function drawPropsPage(T) {
  const { g, W, H, P, L, R, btn, head, note } = T;
  const y0 = head('MOVIE PROPS', 'vj', mprops ? { label: mpTab !== 'props' ? 'PROPS' : 'FOCUS', on: mpTab === 'cam', act: () => { mpTab = mpTab !== 'props' ? 'props' : 'cam'; drawMixScreen(); } } : null);
  if (!mprops) { note('Movie props are made on the headset / desktop page.', y0 + 10); return; }
  const mp = mprops, sel = mp.sel, items = mp.props();
  if (mpTab === 'cam') {   // #480 FOCUS PULL: the virtual layer goes soft away from the focus distance (the real passthrough picture stays sharp)
    const f = mp.focus, CR = P ? 36 : 32, cc = P ? 1 : 2, cg = 6, cw = (R - L - cg * (cc - 1)) / cc, chh = CR - 3, pc = v => Math.round(v * 100) + '%', logD = d => Math.log(clamp(d, 0.3, 30) / 0.3) / Math.log(100), sv = () => mp.saveCam();
    const cells = [
      { b: 1, label: f.on ? 'FOCUS PULL: ON' : 'FOCUS PULL: OFF', on: f.on, act: () => { f.on = !f.on; f.rack = null; sv(); drawMixScreen(); } },
      { s: 1, label: 'DISTANCE', v: logD(f.dist), txt: f.dist.toFixed(1) + ' m', set: v => { f.dist = 0.3 * Math.pow(100, v); f.rack = null; f.on = true; sv(); } },
      { s: 1, label: 'APERTURE', v: f.ap, txt: pc(f.ap), set: v => { f.ap = v; sv(); } },
      { b: 1, label: 'FOCUS ON SELECTED PROP', act: () => { const p = mp.sel; if (!p) return; const c = mp.viewCam(); c.updateMatrixWorld(); p.obj.updateWorldMatrix(true, false); f.dist = clamp(new THREE.Vector3().setFromMatrixPosition(p.obj.matrixWorld).distanceTo(new THREE.Vector3().setFromMatrixPosition(c.matrixWorld)), 0.3, 30); f.on = true; f.rack = null; sv(); drawMixScreen(); }, dim: !sel },
      { b: 1, label: `SET A (${f.a.toFixed(1)} m)`, act: () => { f.a = f.dist; sv(); drawMixScreen(); } }, { b: 1, label: `SET B (${f.b.toFixed(1)} m)`, act: () => { f.b = f.dist; sv(); drawMixScreen(); } },
      { s: 1, label: 'RACK TIME', v: (f.time - 0.5) / 19.5, txt: f.time.toFixed(1) + ' s', set: v => { f.time = 0.5 + v * 19.5; sv(); } },
      { b: 1, label: 'RACK A > B', on: !!(f.rack && f.rack.to === f.b), act: () => { mp.rack(true); drawMixScreen(); } }, { b: 1, label: 'RACK B > A', on: !!(f.rack && f.rack.to === f.a), act: () => { mp.rack(false); drawMixScreen(); } },
    ];
    cells.forEach((c, i) => { const x = L + (i % cc) * (cw + cg), y = y0 + 4 + Math.floor(i / cc) * CR; if (c.s) tSlider(g, x, y, cw, chh, c.label, c.v, c.txt, c.set); else btn(x, y, cw, chh, c.label, c.on, c.act, c.dim, P ? 15 : 13); });
    note('Neon, graffiti, lamp halos and the puddle reflections go soft the further they are from the focus distance; lamps open into bigger, fainter discs. The real passthrough picture cannot be blurred, so keep APERTURE low for a natural look.', y0 + 4 + Math.ceil(cells.length / cc) * CR + 14);
    return;
  }
  if (mpTab === 'surf') {   // #482 SURFACES: pick / make a surface and fill its map slots
    const names = mp.surfNames(); if (!mpSurfName || !mp.surfaces.has(mpSurfName)) mpSurfName = names[0];
    const nm = mpSurfName, S = mp.surfaces.get(nm), CR = P ? 34 : 31, cc = P ? 1 : 2, cg = 6, cw = (R - L - cg * (cc - 1)) / cc, chh = CR - 3, ts = () => { mp.saveSurfaces(); mp.touchSurf(nm); }, delArm = performance.now() - surfDelT < 3000;
    const short = f => !f ? '(empty)' : f.startsWith('surfaces/') ? f.split('/').pop() : f.replace(/^.*__/, '');
    const cells = [
      { b: 1, label: 'DONE: BACK TO PROPS', act: () => { mpTab = 'props'; drawMixScreen(); } },
      { b: 1, label: 'SURFACE: ' + nm + (S.builtin ? '' : ' (yours)'), act: () => { mpSurfName = names[(names.indexOf(nm) + 1) % names.length]; drawMixScreen(); } },
      { b: 1, label: 'NEW SURFACE', act: () => openKbd('NEW SURFACE NAME', '', false, 24, t => { const n = mp.addSurface(t); if (n) mpSurfName = n; else toast('Name is empty or already used', 2500); }, 'props') },
      { b: 1, label: delArm ? 'TAP AGAIN: DELETE' : 'DELETE SURFACE', on: delArm, dim: S.builtin, act: () => { if (performance.now() - surfDelT < 3000) { surfDelT = 0; mp.removeSurface(nm); mpSurfName = ''; } else surfDelT = performance.now(); drawMixScreen(); } },
      { s: 1, label: 'TILE SIZE (real metres)', v: (S.tile - 0.2) / 3.8, txt: S.tile.toFixed(2) + ' m', set: v => { S.tile = 0.2 + v * 3.8; ts(); } },
      { s: 1, label: 'DISPLACEMENT DEPTH', v: S.disp / 2, txt: pcs(S.disp / 2), set: v => { S.disp = v * 2; ts(); } },
    ];
    for (const [k, lab] of SURF_SLOTS) {
      cells.push({ b: 1, label: lab + ': ' + short(S.slots[k]), on: !!S.slots[k], act: () => mp.pickSurf(nm, k, () => drawMixScreen()) });
      if (S.slots[k]) cells.push({ b: 1, label: 'CLEAR ' + lab, act: () => { mp.setSlot(nm, k, null).then(() => drawMixScreen()); } });
    }
    cells.forEach((c, i) => { const x = L + (i % cc) * (cw + cg), y = y0 + 4 + Math.floor(i / cc) * CR; if (c.s) tSlider(g, x, y, cw, chh, c.label, c.v, c.txt, c.set); else btn(x, y, cw, chh, c.label, c.on, c.act, c.dim, P ? 15 : 13); });
    note('Each slot takes a picture (jpg / png). Diffuse = colour, displacement = height (white high), roughness, normal (OpenGL style) and AO are optional. Added from this device; set TILE SIZE to how many metres one picture covers.', y0 + 4 + Math.ceil(cells.length / cc) * CR + 12);
    return;
  }
  if (mpTab === 'traffic') {   // #861 MOVIE PROPS > SKY TRAFFIC: laser A->B great-circle space-car lanes
    if (!traffic) { note('Sky Traffic runs on the headset / desktop page.', y0 + 10); return; }
    const CR = P ? 36 : 31, cc = P ? 1 : 2, cg = 6, cw = (R - L - cg * (cc - 1)) / cc, chh = CR - 3;
    const Lsel = traffic.lanes[traffic.sel] || null;
    const armLbl = traffic.armMode === 'A' ? 'AIM START A… (CANCEL)' : traffic.armMode === 'B' ? 'AIM END B… (CANCEL)' : 'LASER LANE (A → B)';
    const cells = [
      { b: 1, label: 'DONE: BACK TO PROPS', act: () => { traffic.cancelLaserPlace(); mpTab = 'props'; drawMixScreen(); } },
      { b: 1, label: traffic.on ? `TRAFFIC: ON (${traffic.lanes.length})` : 'TRAFFIC: OFF', on: traffic.on && (traffic.lanes.length > 0 || traffic.cruiserOn), act: () => { traffic.on = !traffic.on; traffic.group.visible = traffic.on && (traffic.lanes.length > 0 || traffic.cruiserOn); traffic.save(); drawMixScreen(); } },
      { b: 1, label: armLbl, on: !!traffic.armMode, act: () => {
        if (traffic.armMode) traffic.cancelLaserPlace();
        else { traffic.startLaserPlace(); toast('Aim into the sky and pull trigger / click for Start A, then End B.', 4000); }
        drawMixScreen();
      } },
      { b: 1, label: '+ DEMO SKYWAY', act: () => { traffic.addDemoLane(); toast(`Demo skyway lane #${traffic.lanes.length} added`, 2000); drawMixScreen(); } },
      { b: 1, label: traffic.cruiserOn ? 'OVERHEAD CRUISER: ON' : 'OVERHEAD CRUISER: OFF', on: traffic.cruiserOn, act: () => { traffic.cruiserOn = !traffic.cruiserOn; traffic.group.visible = traffic.on && (traffic.lanes.length > 0 || traffic.cruiserOn); traffic.save(); drawMixScreen(); } },
    ];
    if (Lsel) {
      cells.push(
        { b: 1, label: `LANE ${traffic.sel + 1}/${traffic.lanes.length} (NEXT)`, act: () => { traffic.sel = (traffic.sel + 1) % traffic.lanes.length; drawMixScreen(); } },
        { b: 1, label: Lsel.twoWay ? 'FLOW: TWO-WAY' : 'FLOW: ONE-WAY', on: Lsel.twoWay, act: () => { Lsel.twoWay = !Lsel.twoWay; traffic.save(); drawMixScreen(); } },
        { s: 1, label: 'CARS', v: (Lsel.count - 2) / 28, txt: String(Lsel.count), set: v => { Lsel.count = Math.round(2 + v * 28); traffic.save(); drawMixScreen(); } },
        { s: 1, label: 'SPEED', v: (Lsel.speed - 0.01) / 0.19, txt: `${Math.round(Lsel.speed * 100)}`, set: v => { Lsel.speed = 0.01 + v * 0.19; traffic.save(); drawMixScreen(); } },
        { s: 1, label: 'DISTANCE', v: (Lsel.dist - 6) / 18, txt: `${Lsel.dist.toFixed(0)} m`, set: v => { Lsel.dist = 6 + v * 18; traffic.save(); drawMixScreen(); } },
        { s: 1, label: 'CAR SIZE', v: (Lsel.scale - 0.15) / 1.35, txt: `${Lsel.scale.toFixed(2)}`, set: v => { Lsel.scale = 0.15 + v * 1.35; traffic.save(); drawMixScreen(); } },
        { b: 1, label: 'DELETE LANE', act: () => { traffic.removeLane(traffic.sel); drawMixScreen(); } },
        { b: 1, label: 'CLEAR ALL LANES', act: () => { traffic.clearAll(); drawMixScreen(); } },
      );
    }
    cells.forEach((c, i) => { const x = L + (i % cc) * (cw + cg), y = y0 + 4 + Math.floor(i / cc) * CR; if (c.s) tSlider(g, x, y, cw, chh, c.label, c.v, c.txt, c.set); else btn(x, y, cw, chh, c.label, c.on, c.act, c.dim, P ? 15 : 13); });
    const ny = y0 + 4 + Math.ceil(cells.length / cc) * CR + 10;
    if (ny + 18 < H) note('Great-circle 3D spinner lanes respect equirectangular dome space, atmospheric haze, and skylight/window portals (2 draw calls total).', ny);
    return;
  }
  const NAMES = { puddle: 'PUDDLE', rain: 'RAIN', fog: 'FOG', neon: 'NEON', graffiti: 'GRAFFITI', decal: 'GROUND DECAL', walldecal: 'WALL DECAL', glb: 'GLB', lamp: 'LAMP', plate: 'BACKDROP', crate: 'RECORD CRATE', pumpkin: 'PUMPKIN', holo: 'HOLODANCER' };   // #671
  const spawn = k => {
    if (k === 'traffic') { mpTab = 'traffic'; drawMixScreen(); return; }
    const o = {};
    if (k === 'pumpkin') { k = 'glb'; o.src = 'halloween_pumpkin.glb'; }
    // #544 GLB + is a new, empty GLB prop and opens the file picker for it (it used to load the first model in the list: the pumpkin since #541)
    if (k === 'glb' && !o.src) { const p = mp.spawn('glb'); mp.pickFile('glb', '.glb,model/gltf-binary', nm => { if (!p.dead && mp.items.includes(p)) p.load(nm); else mp.spawn('glb', { src: nm }); drawMixScreen(); });
      toast('New GLB prop: pick a .glb file (or choose one with MODEL on its page).', 4000); drawMixScreen(); return; }
    if (k === 'graffiti') o.src = 'graff1.png';
    if (k === 'decal') o.src = DECAL_GROUND[0]; if (k === 'walldecal') o.src = DECAL_WALL[0];
    if (k === 'alley' || k === 'road') { toast('Setting up the alley scene in front of you (replaces the props in the room)...', 3500); mp.alleyScene(k === 'road').then(() => { if (pieceOn('neon')) setPiece('neon', false); mp.setGuides(false); toast('Alley scene ready: wet cobblestone, two lamps, rain, fog, a covered car down the lane. Tune each prop from the list.', 5000); drawMixScreen(); }); return; }
    const p = mp.spawn(k === 'ground' ? 'puddle' : k, o);
    if (k === 'ground' && p) { p.setSurface(mp.surfNames()[0]); p.setSize(6, 6); p.wet = 0.3; p.refl = 1.2; }
    toast(p && p.floor ? (NAMES[k] || 'GROUND') + ' in front of you. Grip the ring on its post to carry it, trigger the cube to size it.' : (NAMES[k] || 'PROP') + ' in front of you. Grip the ring to carry it, trigger the cube to size it (or grip with both hands and stretch).', 4200);
    drawMixScreen();
  };
  const kinds = [['HOLODANCER +', 'holo'], ['PUDDLE +', 'puddle'], ['RAIN +', 'rain'], ['FOG +', 'fog'], ['GLB +', 'glb'], ['NEON +', 'neon'], ['GRAFFITI +', 'graffiti'], ['GROUND DECAL +', 'decal'], ['WALL DECAL +', 'walldecal'], ['LAMP +', 'lamp'], ['GROUND +', 'ground'], ['BACKDROP +', 'plate'], ['CRATE +', 'crate'], ['ALLEY SCENE', 'alley'], ['ROAD SCENE', 'road'], ['SKY TRAFFIC', 'traffic']];
  const per = P ? 4 : 8, gap = 6, bw = (R - L - gap * (per - 1)) / per, bh = P ? 44 : 34;
  kinds.forEach(([l, k], i) => btn(L + (i % per) * (bw + gap), y0 + Math.floor(i / per) * (bh + 6), bw, bh, l, false, () => spawn(k), false, P ? 16 : 14));
  const top = y0 + Math.ceil(kinds.length / per) * (bh + 6) + 4;
  // ---- list of props
  const RH = P ? 33 : 30, listW = P ? R - L : 214, rowsMax = P ? 3 : Math.max(2, Math.floor((H - top - 8 - 3 * RH) / RH));
  const n = items.length, si = Math.max(0, items.indexOf(sel)), start = n <= rowsMax ? 0 : Math.max(0, Math.min(si - Math.floor(rowsMax / 2), n - rowsMax));
  const det = p => p.type === 'puddle' ? p.matte : p.type === 'neon' ? p.text.replace(/\n/g, ' ') : (p.type === 'graffiti' || p.type === 'decal' || p.type === 'walldecal' || p.type === 'glb') ? (p.src || '(none)') : p.type === 'holo' ? (p.name || p.state) : '';
  const detP = p => p.type === 'puddle' && p.surf ? p.surf : det(p);
  for (let r = 0; r < rowsMax && start + r < n; r++) {
    const p = items[start + r], y = top + r * RH;
    btn(L, y, listW - 40, RH - 4, `${p.type === 'puddle' && p.surf ? 'GROUND' : NAMES[p.type]} ${detP(p)}`.trim(), p === sel, () => { mp.select(p); drawMixScreen(); }, false, P ? 15 : 13);
    btn(L + listW - 36, y, 36, RH - 4, '✕', false, () => { mp.remove(p); drawMixScreen(); }, false, 15);
  }
  const rows = Math.min(rowsMax, Math.max(n, 1));
  if (!n) { g.fillStyle = '#8c96a8'; g.font = '500 14px system-ui'; g.textAlign = 'left'; wrapText(g, 'Tap a + button to put a prop in front of you.', L + 4, top + 16, listW - 8, 19, 3); }
  const clearArm = performance.now() - propsClearT < 3000;
  btn(L, top + rows * RH + 2, listW, RH - 4, clearArm ? 'TAP AGAIN: CLEAR ALL' : 'CLEAR ALL', clearArm, n ? () => { if (performance.now() - propsClearT < 3000) { propsClearT = 0; mp.clear(); } else propsClearT = performance.now(); drawMixScreen(); } : null, !n, P ? 15 : 13);
  { const hw = (listW - 4) / 2;   // #599 GUIDES and WALL SNAP share the row
    btn(L, top + (rows + 2) * RH + 2, hw, RH - 4, mp.guides ? 'GUIDES: ON' : 'GUIDES: OFF', mp.guides, () => { mp.setGuides(!mp.guides); drawMixScreen(); }, false, P ? 15 : 13);   // #486 the blue boxes (+ ring / cube handles) only help while placing; off for filming
    btn(L + hw + 4, top + (rows + 2) * RH + 2, hw, RH - 4, settings.propSnap !== false ? 'WALL SNAP: ON' : 'WALL SNAP: OFF', settings.propSnap !== false, () => { settings.propSnap = settings.propSnap === false; saveSettings(); toast(settings.propSnap === false ? 'WALL SNAP off: wall decals, graffiti and neon stay where you let go' : 'WALL SNAP on: wall decals, graffiti and neon stick to scanned walls, doors and windows (Passthrough, Space Setup)', 3000); drawMixScreen(); }, false, P ? 15 : 13); }
  btn(L, top + (rows + 1) * RH + 2, listW, RH - 4, mp.placer.on ? 'LASER (B): ON' : 'PLACE LASER (B)', mp.placer.on, () => { mp.placer.toggle(); drawMixScreen(); }, false, P ? 15 : 13);   // #479
  if (!sel) return;
  // ---- the selected prop's controls
  const cx = P ? L : L + listW + 10, cw = R - cx, cy = P ? top + (rows + 3) * RH + 10 : top, cols = P ? 1 : 2, cg = 6, cellW = (cw - cg * (cols - 1)) / cols, ch = RH - 3;
  const logS = s => Math.log(clamp(s, 0.1, 10) / 0.1) / Math.log(100);
  const S = (label, v, txt, set) => ({ s: 1, label, v, txt, set: x => { set(x); mp.save(); } });
  const B = (label, on, act, dim) => ({ b: 1, label, on, act: () => { act(); mp.save(); drawMixScreen(); }, dim });
  const pc = v => Math.round(v * 100) + '%';
  const cyc = (arr, i, d = 1) => arr[(arr.indexOf(i) + d + arr.length) % arr.length];
  const cells = [];
  const sizeBox = () => S('SIZE', (Math.max(sel.w, sel.d) - 0.5) / 13.5, `${sel.w.toFixed(1)}x${sel.d.toFixed(1)}`, v => { const m = Math.max(sel.w, sel.d), k = (0.5 + v * 13.5) / m; sel.setSize(sel.w * k, sel.d * k); });
  const sizeUni = () => S('SIZE', logS(sel.obj.scale.x), sel.obj.scale.x.toFixed(2) + 'x', v => sel.scaleTo(0.1 * Math.pow(100, v)));
  const heightS = () => S('HEIGHT', (sel.h - 0.5) / 5.5, sel.h.toFixed(1) + ' m', v => { sel.h = 0.5 + v * 5.5; sel.layout(); });
  if (sel.type === 'puddle' && sel.surf) {   // #482 ground from a surface
    const sn = mp.surfNames();
    cells.push(B('SURFACE: ' + sel.surf, false, () => sel.setSurface(sn[(sn.indexOf(sel.surf) + 1) % sn.length])), B('EDIT / ADD SURFACES', false, () => { mpSurfName = sel.surf; mpTab = 'surf'; }),
      S('WETNESS', sel.wet, pc(sel.wet), v => { sel.wet = v; }), S('COVER (hides real floor)', sel.cover, pc(sel.cover), v => { sel.cover = v; }), S('AMBIENT LIGHT', sel.amb / 0.5, pc(sel.amb / 0.5), v => { sel.amb = v * 0.5; }),
      S('REFLECTION', sel.refl / 2, pc(sel.refl / 2), v => { sel.refl = v * 2; }), S('RIPPLES', sel.rip, pc(sel.rip), v => { sel.rip = v; }), S('RIPPLE SIZE', (sel.ripSz - 0.3) / 2.2, sel.ripSz.toFixed(1) + 'x', v => { sel.ripSz = 0.3 + v * 2.2; }), S('RAIN DROPS', sel.rain / 2, pc(sel.rain / 2), v => { sel.rain = v * 2; }),
      B('USE A MATTE INSTEAD', false, () => sel.setSurface('')), sizeBox());
  } else if (sel.type === 'puddle') {
    const names = [...MATTES, ...mp.lists.matte];
    cells.push(B('MATTE: ' + sel.matte, false, () => sel.setMatte(cyc(names, sel.matte))), B(sel.inv ? 'INVERT: ON' : 'INVERT', sel.inv, () => { sel.inv = !sel.inv; }),
      B('ADD MATTE PICTURE', false, () => mp.pickFile('matte', 'image/*', nm => { sel.setMatte(nm); drawMixScreen(); })),
      B('WET COBBLES', sel.matte === 'COBBLES', () => { sel.setMatte('COBBLES'); sel.refl = Math.max(sel.refl, 1.2); }),
      S('WETNESS', sel.wet, pc(sel.wet), v => { sel.wet = v; }), S('RIPPLES', sel.rip, pc(sel.rip), v => { sel.rip = v; }), S('RIPPLE SIZE', (sel.ripSz - 0.3) / 2.2, sel.ripSz.toFixed(1) + 'x', v => { sel.ripSz = 0.3 + v * 2.2; }),
      S('RAIN DROPS', sel.rain / 2, pc(sel.rain / 2), v => { sel.rain = v * 2; }), S('REFLECTION', sel.refl / 2, pc(sel.refl / 2), v => { sel.refl = v * 2; }),
      B('USE A TEXTURE SURFACE', false, () => sel.setSurface(mp.surfNames()[0])),
      S('DARKEN', sel.dark, pc(sel.dark), v => { sel.dark = v; }), ...(sel.matte === 'COBBLES' ? [S('STONE SIZE', (sel.stone - 0.4) / 2.6, Math.round(sel.stone * 10) + ' cm', v => { sel.stone = 0.4 + v * 2.6; })] : []), sizeBox());
  } else if (sel.type === 'rain') {
    cells.push(S('AMOUNT', sel.amt, pc(sel.amt), v => { sel.amt = v; }), S('SPEED', (sel.speed - 2) / 12, sel.speed.toFixed(1) + ' m/s', v => { sel.speed = 2 + v * 12; }),
      S('STREAK LENGTH', sel.len / 1.5, Math.round(sel.len * 100) + ' cm', v => { sel.len = v * 1.5; }), S('WIND', (sel.wind + 1) / 2, sel.wind.toFixed(2), v => { sel.wind = v * 2 - 1; }), heightS(), sizeBox());
  } else if (sel.type === 'fog') {
    cells.push(S('DENSITY', sel.den, pc(sel.den), v => { sel.den = v; }), S('DRIFT', (sel.speed - 0.2) / 3, sel.speed.toFixed(1) + 'x', v => { sel.speed = 0.2 + v * 3; }), S('ROLL TOWARD YOU', (sel.flow + 1) / 2, (sel.flow >= 0 ? '' : 'away ') + Math.abs(sel.flow).toFixed(2) + ' m/s', v => { sel.flow = Math.round((v * 2 - 1) * 20) / 20; }), heightS(), sizeBox(),
      B('COLOR: ' + FOG_COLORS[sel.col % FOG_COLORS.length][0], false, () => { sel.col = (sel.col + 1) % FOG_COLORS.length; }), B(sel.smoke ? 'MODE: SMOKE (rises)' : 'MODE: FOG (low)', sel.smoke, () => { sel.smoke = !sel.smoke; }),
      S('AMBIENT', sel.amb, pc(sel.amb), v => { sel.amb = v; }), B(sel.lit ? 'LIT BY LAMPS / NEON: ON' : 'LIT BY LAMPS / NEON: OFF', !!sel.lit, () => { sel.lit = sel.lit ? 0 : 1; }),
      B(sel.dep ? 'DEPTH-AWARE (real room): ON' : 'DEPTH-AWARE (real room): OFF', sel.dep, () => { sel.dep = !sel.dep; }));
  } else if (sel.type === 'neon') {
    cells.push(B('EDIT TEXT', false, () => openKbd('NEON TEXT', sel.text, false, 40, t => sel.set('text', t.trim() || ' '), 'props')),
      B('PRESET ▶', false, () => sel.set('text', cyc(PRESETS, sel.text))), B('FONT: ' + NEON_FONTS[sel.font], false, () => sel.set('font', (sel.font + 1) % NEON_FONTS.length)),
      B(sel.vert ? 'VERTICAL' : 'HORIZONTAL', sel.vert, () => sel.set('vert', !sel.vert)), B('COLOR: ' + COLORS[sel.col][0], false, () => sel.set('col', (sel.col + 1) % COLORS.length)),
      B(sel.frame ? 'FRAME: ON' : 'FRAME', sel.frame, () => sel.set('frame', !sel.frame)),
      S('FLICKER', sel.flick, pc(sel.flick), v => { sel.flick = v; }), S('GLOW', sel.glow / 1.5, pc(sel.glow / 1.5), v => { sel.glow = v * 1.5; }), sizeUni());
  } else if (sel.type === 'crate') {
    cells.push(sizeUni(), B(sel.float ? 'FLOAT: ON (rides the water)' : 'FLOAT (flooded street)', sel.float, () => { sel.float = !sel.float; sel.save(); drawMixScreen(); }), S('FLOAT HEIGHT', (sel.floatH - 0.01) / 0.19, (sel.floatH * 100).toFixed(0) + ' cm', v => { sel.floatH = 0.01 + v * 0.19; sel.save(); }));
  } else if (sel.type === 'plate') {   // #487 backdrop photo
    const names = [...PLATE_BUILTIN, ...mp.lists.png], logP = s => Math.log(clamp(s, 2, 60) / 2) / Math.log(30);
    cells.push(B('PICTURE: ' + sel.src, false, () => sel.set('src', cyc(names, sel.src))), B('ADD PICTURE', false, () => mp.pickFile('png', 'image/*', nm => { sel.set('src', nm); drawMixScreen(); })),
      S('BRIGHTNESS', sel.bright / 1.5, pc(sel.bright / 1.5), v => { sel.bright = v * 1.5; sel.look(); }), S('SIZE (metres high)', logP(sel.obj.scale.x), sel.obj.scale.x.toFixed(1) + ' m', v => sel.obj.scale.setScalar(2 * Math.pow(30, v))));
  } else if (sel.type === 'lamp') {
    cells.push(B('COLOR: ' + COLORS[sel.col % COLORS.length][0], false, () => sel.set('col', (sel.col + 1) % COLORS.length)), S('BRIGHTNESS', sel.bright / 2, pc(sel.bright / 2), v => { sel.bright = v * 2; }),
      S('FLICKER', sel.flick, pc(sel.flick), v => { sel.flick = v; }), sizeUni());
  } else if (sel.type === 'graffiti' || sel.type === 'decal' || sel.type === 'walldecal') {
    const dk = sel.type !== 'graffiti', names = dk ? [...(sel.type === 'decal' ? DECAL_GROUND : DECAL_WALL), ...mp.lists.png] : [...GRAFF_BUILTIN, ...mp.lists.png];
    cells.push(B('PICTURE: ' + sel.src, false, () => sel.set('src', cyc(names, sel.src))), B('ADD PNG', false, () => mp.pickFile('png', 'image/png,image/webp,image/*', nm => { sel.set('src', nm); drawMixScreen(); })),
      B('TINT: ' + GRAFF_TINTS[sel.tint % GRAFF_TINTS.length][0], false, () => sel.set('tint', (sel.tint + 1) % GRAFF_TINTS.length)), B(sel.glow ? 'GLOW (adds light): ON' : 'GLOW', sel.glow, () => sel.set('glow', !sel.glow)),
      S('BRIGHTNESS', sel.bright / 1.5, pc(sel.bright / 1.5), v => { sel.bright = v * 1.5; sel.look(); }), S('OPACITY', sel.opac, pc(sel.opac), v => { sel.opac = v; sel.look(); }), sizeUni());
    if (dk) cells.push(S('WETNESS (gloss, lamp glints)', sel.wet, pc(sel.wet), v => { sel.wet = v; }), S(sel.type === 'decal' ? 'RAIN RINGS' : 'RIVULET AMOUNT', sel.rainAmt, pc(sel.rainAmt), v => { sel.rainAmt = v; }), S('AMBIENT', sel.amb / 0.6, pc(sel.amb / 0.6), v => { sel.amb = v * 0.6; }));
    if (sel.type === 'walldecal') cells.push(S('RIVULET SPEED', (sel.flow - 0.1) / 3.9, sel.flow.toFixed(1) + 'x', v => { sel.flow = 0.1 + v * 3.9; }));
  } else if (sel.type === 'holo') {   // #671 HOLODANCER
    if (!holoLibCache) holoLibrary().then(l => { holoLibCache = l; drawMixScreen(); });
    const lib = holoLibCache || [], kind = l => l === '1d' ? '1-view' : l === '4d' ? '4-view' : l === '8b' ? '8-view' : '';
    cells.push(B('PERFORMER: ' + (sel.name || '…') + (sel.layout ? ' (' + kind(sel.layout) + ')' : ''), false, () => { if (lib.length) { const i = lib.findIndex(x => x.id === sel.perf); sel.load(lib[(i + 1) % lib.length].id); } }, lib.length < 2),
      S('SIZE', logS(sel.obj.scale.x), Math.abs(sel.obj.scale.x - 1) < 0.02 ? 'LIFE SIZE' : sel.obj.scale.x.toFixed(2) + 'x', v => sel.scaleTo(0.1 * Math.pow(100, v))),
      B('LIFE SIZE', Math.abs(sel.obj.scale.x - 1) < 0.02, () => sel.scaleTo(1)),
      S('SPEED', (sel.speed - 0.25) / 1.75, sel.speed.toFixed(2) + 'x', v => sel.set('speed', 0.25 + v * 1.75)),
      B(sel.tears ? 'HOLO TEARS: ON' : 'HOLO TEARS: OFF', sel.tears, () => sel.set('tears', !sel.tears)),
      B(sel.layout === '1d' ? 'PROJECTOR: ALWAYS (1-view)' : sel.half ? 'PROJECTOR: ON' : 'PROJECTOR: OFF', sel.layout === '1d' || sel.half, () => sel.set('half', !sel.half), sel.layout !== '4d'),
      B('TURN 45°', false, () => { sel.obj.rotation.y += Math.PI / 4; }), B('RESTART DANCE', false, () => sel.restart()));
  } else if (sel.type === 'glb') {
    const names = mp.lists.glb;
    cells.push(B(sel.src ? 'MODEL: ' + sel.src : 'MODEL: (none)', false, () => { if (names.length) sel.load(cyc(names, sel.src || names[names.length - 1])); }, !names.length),
      B('ADD GLB', false, () => mp.pickFile('glb', '.glb,model/gltf-binary', nm => { if (!sel.src && mp.items.includes(sel)) sel.load(nm); else mp.spawn('glb', { src: nm }); drawMixScreen(); })), sizeUni());   // #544 adds a new prop; fills this one only while it is empty
    if (sel.src) cells.push(B('FORGET FILE', false, () => { removeFile('glb', sel.src).then(() => mp.refreshLists()); }));
  }
  cells.push(B('REMOVE', false, () => mp.remove(sel)));
  const maxRows = Math.max(1, Math.floor((H - cy - 4) / RH));
  cells.slice(0, maxRows * cols).forEach((c, i) => {
    const x = cx + (i % cols) * (cellW + cg), y = cy + Math.floor(i / cols) * RH;
    if (c.s) tSlider(g, x, y, cellW, ch, c.label, c.v, c.txt, c.set); else btn(x, y, cellW, ch, c.label, c.on, c.act, c.dim, P ? 15 : 13);
  });
}

// #607 LED glow as one pre-made sprite (canvas shadowBlur on every lit LED, every redraw, was costly on the Quest)
const acidGlowSpr = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,120,70,0.9)'); gr.addColorStop(0.35, 'rgba(255,40,10,0.5)'); gr.addColorStop(1, 'rgba(255,20,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
})();
const acidGlow = (g, cx, cy, rx, ry = rx) => g.drawImage(acidGlowSpr, cx - rx, cy - ry, rx * 2, ry * 2);
// Gemini_acid: Roland Boutique TB-03 image assets, state, 7-segment LED display, and page renderer
const acidImgs = {
  panel: new Image(),
  knobSynth: new Image(),
  knobFx: new Image(),
  knobTrack: new Image(),
  knobMode: new Image(),
  knobValue: new Image(),
  switchWave: new Image(),
  loaded: 0
};
[
  ['panel', 'tb-03_cass.png'],   // #618 owner's plate with the micro-cassette well (logo top right)
  ['knobSynth', 'tb03_knob_synth.png'],
  ['knobFx', 'tb03_knob_fx.png'],
  ['knobTrack', 'tb03_knob_track.png'],
  ['knobMode', 'tb03_knob_mode.png'],
  ['knobValue', 'tb03_knob_value.png'],
  ['switchWave', 'tb03_switch_wave.png']
].forEach(([k, file]) => {
  acidImgs[k].onload = () => { acidImgs.loaded++; if (toolsPage === 'acid') drawMixScreen(); };
  acidImgs[k].src = 'img/' + file;
});

const acidUI = {
  running: false,
  tempoMode: true,      // true = LED shows BPM & VALUE knob adjusts BPM; false = LED shows Bank-Pattern / Track & VALUE knob selects pattern/track
  tempo: 138.0,         // 40.0 to 300.0 BPM
  pattern: 0,           // 0..75 across 4 banks (Bank I: 0..23, Bank II: 24..47, Bank III: 48..71, Bank IV: 72..75)
  pattGroup: 0,         // 0..6 on TRACK / PATT. GROUP knob (0..1 = I, 2..3 = II, 4..5 = III, 6 = IV; or Track 1..7 in Track mode)
  pattSection: 0,       // 0 = Section A (1..8), 1 = Section B (9..16), 2 = Section C (17..24)
  mode: 2,              // 0 = TRACK WRITE, 1 = TRACK PLAY, 2 = PATTERN PLAY, 3 = PATTERN WRITE
  trackIdx: 0,          // 0..6 (TRACK1..TRACK7)
  bar: 0,
  step: 0,
  stepAccent: false,
  tuning: 0.5,
  cutoff: 0.35,
  reso: 0.65,
  envMod: 0.70,
  decay: 0.40,
  accent: 0.60,
  overdrive: 0.25,
  delayTime: 0.38,
  delayFeedback: 0.30,
  waveform: 0,          // 0 = saw, 1 = square
  transpose: 0,         // -12..+12 semitones
  pitchMode: false,
  timeMode: false,
  lock: 0,              // #618 LOCK: 0 off, 1 = deck A, 2 = deck B
  nudge: 0,             // #620 reel nudge now (-0.12 .. +0.12)
  valueAngle: 0,        // continuous rotation angle (deg) for endless VALUE encoder
  activeKey: null,
  tapTimes: []
};

// Gemini_acid: Helper to format current Pattern (0..75) as Bank-Pattern code (e.g. '1-01'..'4-04')
function acidPatternCode(idx) {
  const bank = Math.min(3, Math.floor(idx / 24));
  const num = (idx % 24) + 1;
  return `${bank + 1}-${num < 10 ? '0' + num : num}`;
}

// Gemini_acid: Sync pattern selection from bank/section/key or direct index (0..75)
function selectAcidPattern(idx, announce = true) {
  acidLeaveTape(true);   // #619 a pattern key / VALUE goes back to the bank (the cassette stays in the well)
  const clamped = Math.max(0, Math.min(75, idx));
  acidUI.pattern = clamped;
  const bank = Math.min(3, Math.floor(clamped / 24));
  const inBank = clamped % 24;
  acidUI.pattSection = Math.floor(inBank / 8);
  // Keep TRACK / PATT.GROUP knob aligned with bank I..IV when in Pattern modes
  if (acidUI.mode >= 2) {
    const curBank = acidUI.pattGroup <= 1 ? 0 : acidUI.pattGroup <= 3 ? 1 : acidUI.pattGroup <= 5 ? 2 : 3;
    if (curBank !== bank) acidUI.pattGroup = bank === 0 ? 0 : bank === 1 ? 2 : bank === 2 ? 4 : 6;
  }
  engine.setAcidPattern(clamped);
  if (announce) {
    const code = acidPatternCode(clamped);
    const goaNames = ['Astral Drive', 'Hallucinogenic Squelch', 'Juno Hypnosis', 'Acperience Euphoria'];
    const extra = clamped >= 72 ? ` (${goaNames[clamped - 72]})` : ` (TB-03 Patch ${code})`;
    toast(`TB-03 Pattern ${code}${extra}`, 1400);
  }
}

// #607 knob angles measured on tb-03.png (TRACK image notch points left at 0 deg, MODE image notch upper right at 0)
const ACID_TRACK_ANG = [0, 26, 54, 90, 127, 154, 180];
const ACID_MODE_ANG = [-60, -12, 8, 30];
const ACID_MODE_NAMES = ['TRACK WRITE', 'TRACK PLAY', 'PATTERN PLAY', 'PATTERN WRITE'];
// #608 the TRACK / PATT. GROUP, MODE and VALUE actions, shared by the flat panel and the raised 3D knobs
function acidTrackGo(nPos) {
  nPos = Math.max(0, Math.min(6, nPos));
  if (nPos === acidUI.pattGroup) return false;
  acidLeaveTape();   // #619 the panel's own patterns / tracks take over from the cassette
  acidUI.pattGroup = nPos;
  if (acidUI.mode <= 1) {   // Track mode: Track 1..7
    acidUI.trackIdx = nPos; acidUI.tempoMode = false;
    engine.setAcidTrack(nPos); toast(`TB-03 Track ${nPos + 1}`, 1200);
  } else {   // Pattern mode: Bank I..IV
    const bank = nPos <= 1 ? 0 : nPos <= 3 ? 1 : nPos <= 5 ? 2 : 3;
    acidUI.tempoMode = false;
    selectAcidPattern(Math.min(75, bank * 24 + acidUI.pattSection * 8 + acidUI.pattern % 8), true);
  }
  drawMixScreen(); return true;
}
function acidModeGo(nMode) {
  nMode = Math.max(0, Math.min(3, nMode));
  if (nMode === acidUI.mode) return false;
  acidLeaveTape();   // #619
  acidUI.mode = nMode;
  const isTrack = nMode <= 1;
  engine.setAcidTrackMode(isTrack);
  if (isTrack) { acidUI.trackIdx = acidUI.pattGroup; engine.setAcidTrack(acidUI.trackIdx); }
  acidUI.tempoMode = false;
  toast(`TB-03 Mode: ${ACID_MODE_NAMES[nMode]}`, 1400);
  drawMixScreen(); return true;
}
function acidValueStep(n) {   // n detent steps of the endless VALUE encoder (+ = clockwise)
  if (!n) return;
  acidUI.valueAngle = (acidUI.valueAngle + n * 9) % 360;
  if (acidUI.tempoMode) {
    const t = Math.max(40, Math.min(300, Math.round((acidUI.tempo + n * 0.5) * 10) / 10));
    if (t !== acidUI.tempo) { acidUI.tempo = t; engine.setAcidParam('bpm', t); }
  } else if (acidUI.mode <= 1) {
    const tr = Math.max(0, Math.min(6, acidUI.trackIdx + n));
    if (tr !== acidUI.trackIdx) { acidUI.trackIdx = tr; acidUI.pattGroup = tr; engine.setAcidTrack(tr); }
  } else {
    const pt = Math.max(0, Math.min(75, acidUI.pattern + n));
    if (pt !== acidUI.pattern) selectAcidPattern(pt, false);
  }
  drawMixScreen();
}

// Gemini_acid: 7-Segment LED character segment map [a, b, c, d, e, f, g]
//   --a--
//  |     |
//  f     b
//  |     |
//   --g--
//  |     |
//  e     c
//  |     |
//   --d--
const LED7_MAP = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
  't': [0, 0, 0, 1, 1, 1, 1],
  'r': [0, 0, 0, 0, 1, 0, 1],
  'P': [1, 1, 0, 0, 1, 1, 1],
  'A': [1, 1, 1, 0, 1, 1, 1],
  'b': [0, 0, 1, 1, 1, 1, 1],
  'C': [1, 0, 0, 1, 1, 1, 0],
  'd': [0, 1, 1, 1, 1, 0, 1],
  ' ': [0, 0, 0, 0, 0, 0, 0]
};

function drawAcid7SegDisplay(g, ox, oy, sx, sy, chars, dotIdx) {
  // Black LED bezel cutout on tb-03.png is x=[1013..1176], y=[237..310]
  const wx = ox + 1014 * sx, wy = oy + 238 * sy, ww = 161 * sx, wh = 71 * sy;
  g.save();
  g.fillStyle = '#090202';
  g.fillRect(wx, wy, ww, wh);

  // Subtle inner red ambient reflection
  const amb = g.createLinearGradient(wx, wy, wx, wy + wh);
  amb.addColorStop(0, 'rgba(60, 5, 0, 0.25)');
  amb.addColorStop(0.5, 'rgba(20, 0, 0, 0.05)');
  amb.addColorStop(1, 'rgba(50, 5, 0, 0.25)');
  g.fillStyle = amb;
  g.fillRect(wx, wy, ww, wh);

  const dw = 22 * sx, dh = 40 * sy, thick = Math.max(2.2, 4.0 * Math.min(sx, sy));
  const pitch = 36 * sx;
  const startX = ox + 1029 * sx;
  const topY = oy + 253 * sy;
  const slant = 2.5 * sx; // authentic slight rightward italic slant of 7-segment LEDs

  const drawSegPoly = (pts, lit) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (lit) {   // #607 a soft wide stroke under the fill instead of shadowBlur
      g.strokeStyle = 'rgba(255, 40, 0, 0.28)'; g.lineWidth = 4 * sx; g.lineJoin = 'round'; g.stroke();
      g.fillStyle = '#ff3b14';
      g.fill();
    } else {
      g.fillStyle = '#260604';
      g.fill();
    }
  };

  for (let i = 0; i < 4; i++) {
    const ch = chars[i] || ' ';
    const segs = LED7_MAP[ch] || LED7_MAP[' '];
    const x0 = startX + i * pitch;
    const y0 = topY;
    const ym = y0 + dh * 0.5;
    const y1 = y0 + dh;
    const t = thick;
    const h = t * 0.5;
    // Slant x helper based on vertical progress (0 at bottom, slant at top)
    const sxAt = y => ((y1 - y) / dh) * slant;

    // Horizontal segment helper (a, g, d)
    const hSeg = (yc, lit) => {
      const s = sxAt(yc);
      const lx = x0 + s + h * 0.7, rx = x0 + dw + s - h * 0.7;
      drawSegPoly([
        [lx + h, yc - h],
        [rx - h, yc - h],
        [rx, yc],
        [rx - h, yc + h],
        [lx + h, yc + h],
        [lx, yc]
      ], lit);
    };
    // Vertical segment helper (f, b, e, c)
    const vSeg = (xc, yt, yb, lit) => {
      const st = sxAt(yt), sb = sxAt(yb);
      const xt = xc + st, xb = xc + sb;
      drawSegPoly([
        [xt, yt + h * 0.6],
        [xt + h, yt + h * 1.5],
        [xb + h, yb - h * 1.5],
        [xb, yb - h * 0.6],
        [xb - h, yb - h * 1.5],
        [xt - h, yt + h * 1.5]
      ], lit);
    };

    hSeg(y0, segs[0]);             // a (top)
    vSeg(x0 + dw, y0, ym, segs[1]); // b (top-right)
    vSeg(x0 + dw, ym, y1, segs[2]); // c (bottom-right)
    hSeg(y1, segs[3]);             // d (bottom)
    vSeg(x0, ym, y1, segs[4]);     // e (bottom-left)
    vSeg(x0, y0, ym, segs[5]);     // f (top-left)
    hSeg(ym, segs[6]);             // g (middle)

    // Decimal point after digit i
    const dpLit = (dotIdx === i);
    const dpx = x0 + dw + 5.5 * sx, dpy = y1;
    g.beginPath();
    g.arc(dpx, dpy, h * 1.15, 0, Math.PI * 2);
    if (dpLit) {
      g.fillStyle = '#ff4418';
      g.fill();
      acidGlow(g, dpx, dpy, h * 3);   // #607
    } else {
      g.fillStyle = '#260604';
      g.fill();
    }
  }
  g.restore();
}

// #619 MICRO-CASSETTES: a tape = name, BPM, key, tag, side A / side B (each a pattern or a bank patch, plus its sound).
// Loading one puts the TB-03 on the tape (pattern slot 76.., PATTERN PLAY) and loads its sound onto the knobs; the
// panel's own pattern keys / TRACK / MODE go back to the bank with the cassette left in the well; PLAY returns to it.
const cassImg = new Image(); cassImg.src = 'img/micro_cassette.png';
cassImg.onload = () => { if (acidTray.open) acidTrayDraw(); if (acidTape.loaded) acidPlateRebuild(); };
const CASS_WELL = { x: 62, y: 23, w: 244, h: 160 };   // where the loaded cassette sits in the plate's well (plate px)
const CASS_REELS = [{ x: 133, y: 101 }, { x: 233, y: 101 }];   // its reels there (#631 measured: the centres of the PNG's two hub holes)
const acidTape = { list: FACTORY_TAPES.slice(), loaded: null, side: 'A', active: false };
function drawCassette(x, t, side, dx, dy, dw, dh, small) {   // the owner's PNG, the name on the lower label band, B over the A
  const k = dw / 229, ky = dh / 150;
  x.drawImage(cassImg, dx, dy, dw, dh);
  if (side === 'B') { x.fillStyle = '#dfe4e4'; x.fillRect(dx + 198 * k, dy + 60 * ky, 24 * k, 26 * ky); x.fillStyle = '#111'; x.font = `700 ${Math.round(24 * ky)}px Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('B', dx + 210 * k, dy + 74 * ky); }
  if (small) return;
  x.fillStyle = '#16181c'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.font = `700 ${Math.round(12.5 * ky)}px "Segoe Print", "Comic Sans MS", cursive`;
  x.fillText(t.name, dx + 12 * k, dy + 109 * ky, 196 * k);
  x.font = `600 ${Math.round(8 * ky)}px Arial, sans-serif`; x.fillStyle = '#333';
  x.fillText(`${t.bpm} BPM${t.key ? ' · ' + t.key : ''} · ${t.tag}`, dx + 12 * k, dy + 33 * ky, 196 * k);
}
function acidPlateRebuild() { if (!ACIDL.tex) return; const c = acidPlateCanvas(); if (!c) return; ACIDL.tex.image = c; ACIDL.tex.needsUpdate = true; }   // the plate goes up again only when the well changes
function acidTapeApply() {
  const t = acidTape.loaded; if (!t) return;
  const s = t[acidTape.side] || t.A;
  const multi = !!s.patterns;   // #693 a whole phrase: its bars chained as a TB-03 track, plus the tape's filter curve
  if (engine.acidNode) {
    engine.acidNode.port.postMessage({ type: 'loadTape', patterns: multi ? s.patterns : [s.bank !== undefined ? { fromBank: s.bank } : s.pattern], track: multi ? { bars: s.chain.map(i => [i, 0]) } : null });
    engine.acidNode.port.postMessage({ type: 'tapeCut', value: multi ? s.cut : null });
  }
  const map = { tuning: 'tuning', cutoff: 'cutoff', reso: 'resonance', envMod: 'envMod', decay: 'decay', accent: 'accent', overdrive: 'overdrive', delayTime: 'delayTime', delayFeedback: 'delayFeedback', waveform: 'waveform' };
  for (const k in map) if (s.sound && s.sound[k] !== undefined) { acidUI[k] = s.sound[k]; engine.setAcidParam(map[k], s.sound[k]); }
  if (!acidUI.lock) { acidUI.tempo = t.bpm; engine.setAcidParam('bpm', t.bpm); }
  if (acidUI.transpose) { acidUI.transpose = 0; engine.setAcidParam('transpose', 0); }
  if (multi) { acidUI.mode = 1; engine.setAcidTrackMode(true); engine.setAcidTrack(7); }   // TRACK PLAY on the tape's chain (slot 7)
  else { acidUI.mode = 2; engine.setAcidTrackMode(false); engine.setAcidPattern(76); }
  acidTape.active = true; acidUI.tempoMode = false;
  if (toolsPage === 'acid') drawMixScreen();
}
function acidLeaveTape(keepPattern) {   // the panel's own pattern / track takes over; the cassette stays in the well
  if (!acidTape.active) return; acidTape.active = false;
  if (engine.acidNode) engine.acidNode.port.postMessage({ type: 'tapeCut', value: null });   // #693
  if (acidUI.mode <= 1) { acidUI.mode = 2; engine.setAcidTrackMode(false); }   // #693 off the tape's chain, back to the bank's patterns
  if (!keepPattern) engine.setAcidPattern(acidUI.pattern);
}
function acidTapeLoad(t) {
  acidTape.loaded = t; acidTape.side = 'A'; acidTapeApply(); acidPlateRebuild();
  tabletNote(`Cassette in: ${t.name} (${t.bpm} BPM${t.key ? ', ' + t.key : ''}). PLAY to start; tap it to flip to side B`, 3500);
  if (acidTray.open) acidTrayDraw();
}
function acidTapeFlip() {
  const t = acidTape.loaded; if (!t || !t.B) return;
  acidTape.side = acidTape.side === 'A' ? 'B' : 'A'; acidTapeApply(); acidPlateRebuild();
  tabletNote(`Side ${acidTape.side}: ${t.name}`, 1800);
}
function acidTapeEject() {
  if (!acidTape.loaded) return; const n = acidTape.loaded.name;
  if (CAS3D.up) CAS3D.popped = acidTape.loaded;   // #621 headset: it pops up out of the well, ready to grip
  acidLeaveTape(); acidTape.loaded = null; acidPlateRebuild(); if (acidTray.open) acidTrayDraw();
  tabletNote(`Ejected: ${n}`, 1600); drawMixScreen();
}
// ---- the tray (on the PREVIEW screen): 2 rows, column after column, scroll bar along the bottom
const TRAY_CELL = 172, TRAY_ROW = [40, 204], TRAY_THUMB = [150, 98], TRAY_BAR = 364;
const trayMax = () => Math.max(0, Math.ceil(acidTape.list.length / 2) * TRAY_CELL + 16 - TRAY_W);
function acidTrayDraw() {
  const g = acidTray.g, W = TRAY_W, H = TRAY_H, sc = acidTray.scroll;
  g.fillStyle = '#16181d'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c9ccd1'; g.font = '700 17px Arial, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.fillText(`CASSETTE TRAY · ${acidTape.list.length} TAPES`, 16, 20);
  g.fillStyle = '#7d8592'; g.font = '500 14px Arial, sans-serif'; g.textAlign = 'right';
  g.fillText('tap a cassette to load it · swipe or drag the bar to scroll · PREVIEW closes', W - 16, 20);
  acidTape.list.forEach((t, i) => {
    const col = Math.floor(i / 2), x = 16 + col * TRAY_CELL - sc, y = TRAY_ROW[i % 2];
    if (x > W || x + TRAY_CELL < 0) return;
    const on = acidTape.loaded === t;
    if (on) { g.strokeStyle = '#e0302a'; g.lineWidth = 4; g.strokeRect(x - 4, y - 4, TRAY_THUMB[0] + 8, TRAY_THUMB[1] + 8); }
    if (cassImg.complete && cassImg.naturalWidth) drawCassette(g, t, on ? acidTape.side : 'A', x, y, TRAY_THUMB[0], TRAY_THUMB[1], true);
    g.fillStyle = on ? '#ff6a5a' : '#eef1f5'; g.font = '700 14px Arial, sans-serif'; g.textAlign = 'left';
    g.fillText(t.name, x, y + TRAY_THUMB[1] + 16, TRAY_CELL - 12);
    g.fillStyle = '#9aa3b2'; g.font = '500 12px Arial, sans-serif';
    g.fillText(`${t.bpm} BPM${t.key ? ' · ' + t.key : ''} · ${t.tag}`, x, y + TRAY_THUMB[1] + 36, TRAY_CELL - 12);
  });
  const mx = trayMax();   // scroll bar
  g.fillStyle = '#2a2f38'; g.fillRect(16, TRAY_BAR, W - 32, 14);
  const vis = (W - 32) * Math.min(1, W / (W + mx)), bx = 16 + (mx ? (sc / mx) * (W - 32 - vis) : 0);
  g.fillStyle = '#b8bec8'; g.fillRect(bx, TRAY_BAR, vis, 14);
  acidTray.tex.needsUpdate = true;
  CAS3D.layoutDirty = true;   // #621 the 3D cassettes follow the scroll
}
function acidTrayOpen() {
  if (monOn) setMonitor(false);
  acidTray.open = true; acidTrayDraw();
  pvWanted = true; pvScreen.material.map = acidTray.tex; pvScreen.material.color.setScalar(1); pvScreen.material.needsUpdate = true;
  pvA = TRAY_W / TRAY_H; pvAspect(pvA);
  pvScreen.userData.trayScreen = true; pvScreen.raycast = THREE.Mesh.prototype.raycast;   // tappable while open
  drawMixScreen();
}
function acidTrayClose() {
  if (!acidTray.open) return; acidTray.open = false; acidTray.press = null;
  pvWanted = false; pvScreen.material.map = null; pvScreen.material.color.setHex(0x202020); pvScreen.material.needsUpdate = true;
  pvScreen.userData.trayScreen = false; pvScreen.raycast = () => {};
  drawMixScreen();
}
const trayPx = uv => [uv.x * TRAY_W, (1 - uv.y) * TRAY_H];
const trayBarTo = x => { const mx = trayMax(), vis = (TRAY_W - 32) * Math.min(1, TRAY_W / (TRAY_W + mx)); acidTray.scroll = Math.max(0, Math.min(mx, (x - 16 - vis / 2) / Math.max(1, TRAY_W - 32 - vis) * mx)); };
function trayPress(uv) {
  if (!acidTray.open || !uv) return false; const [x, y] = trayPx(uv);
  acidTray.press = { x, y, s0: acidTray.scroll, moved: false, bar: y >= TRAY_BAR - 8 };
  if (acidTray.press.bar) { trayBarTo(x); acidTrayDraw(); }
  return true;
}
function trayDrag(uv) {
  const p = acidTray.press; if (!p || !uv) return; const [x] = trayPx(uv);
  if (p.bar) trayBarTo(x);
  else { if (Math.abs(x - p.x) > 10) p.moved = true; if (p.moved) acidTray.scroll = Math.max(0, Math.min(trayMax(), p.s0 - (x - p.x))); }
  acidTrayDraw();
}
function trayRelease() {
  const p = acidTray.press; acidTray.press = null; if (!p || p.moved || p.bar) return;
  const row = p.y >= TRAY_ROW[1] - 4 ? 1 : p.y >= TRAY_ROW[0] - 4 ? 0 : -1; if (row < 0) return;
  const col = Math.floor((p.x + acidTray.scroll - 16) / TRAY_CELL), i = col * 2 + row;
  if (col >= 0 && acidTape.list[i]) acidTapeLoad(acidTape.list[i]);
}

// #621 3D MICRO-CASSETTES (headset, ACID page): each tape is a thin box (as wide as the well, 5 mm) with side A on the
// front and side B on the back. They sit over their pictures in the TRAY on the PREVIEW screen; grip one out, drop it
// into the well (front = side A facing you, turned over = side B) and it loads. The loaded one sits in the well;
// hold TRAY = it pops up to be gripped out; dropped anywhere else it goes back to the tray.
const CASS3_W = 244 * 0.19 / 1680, CASS3_H = 160 * 0.075 / 663, CASS3_T = 0.00375;   // #622 sides 25 % thinner (was 5 mm)
const CAS3D = { style: 'png' /* #691 owner: the original picture look (#623), no 3D reels */, up: false, meshes: new Map(), held: null, popped: null, geo: null, edge: null, layoutDirty: true, force: false };
const _c3v = new THREE.Vector3(), _c3v2 = new THREE.Vector3(), _c3q = new THREE.Quaternion(), _c3e = new THREE.Euler();
const plateLocal = (px, py, z = 0) => _c3v.set((px / 1680 - 0.5) * 0.19, (0.5 - py / 663) * 0.075, z);
// #689 (owner: 'they look fake with no reels inside') the face is warm smoked clear plastic (like a clear cassette
// shell) with paper labels on top: a top label (red stripe, BPM / key / tag, side letter) and a name label at the
// bottom; the window between them is see-through so the real 3D reels inside show
function cassTex(t, side) {
  const W = 512, H = 336, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  if (CAS3D.style === 'png') {   // #690 comparison: the #623 look (the PNG picture over smoke)
    x.fillStyle = 'rgba(72, 76, 84, 0.36)'; x.beginPath(); x.roundRect(5, 5, W - 10, H - 10, 16); x.fill();
    if (cassImg.complete && cassImg.naturalWidth) drawCassette(x, t, side, 0, 0, W, H);
    const tp = new THREE.CanvasTexture(c); tp.colorSpace = THREE.SRGBColorSpace; tp.anisotropy = 4; return tp;
  }
  x.fillStyle = 'rgba(104, 94, 84, 0.40)'; x.fillRect(0, 0, W, H);   // smoke (the outline shape trims the corners)
  x.strokeStyle = 'rgba(40, 34, 30, 0.55)'; x.lineWidth = 6; x.strokeRect(3, 3, W - 6, H - 6);   // moulded rim
  x.strokeStyle = 'rgba(230, 226, 220, 0.25)'; x.lineWidth = 2; x.strokeRect(16, 14, W - 32, H - 28);   // inner ridge catching light
  const paper = (px, py, pw, ph) => { x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(px + 2, py + 3, pw, ph); x.fillStyle = '#efe9dc'; x.fillRect(px, py, pw, ph); };
  if (CAS3D.style === 'clear') {   // #690 comparison: smoked shell only, no paper labels
    const tc = new THREE.CanvasTexture(c); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 4; return tc;
  }
  paper(30, 24, W - 60, 66);   // top label
  x.fillStyle = '#e23a2c'; x.fillRect(30, 24, W - 60, 9);
  x.fillStyle = '#2a2622'; x.font = '600 20px Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle';
  x.fillText(`${t.bpm} BPM${t.key ? ' · ' + t.key : ''} · ${t.tag}`, 44, 62, W - 150);
  x.font = '800 44px Arial, sans-serif'; x.textAlign = 'right'; x.fillText(side, W - 44, 60);
  paper(74, 240, W - 148, 62);   // name label
  x.fillStyle = '#16181c'; x.textAlign = 'center'; x.font = '700 28px "Segoe Print", "Comic Sans MS", cursive';
  x.fillText(t.name, W / 2, 272, W - 170);
  x.fillStyle = 'rgba(205, 205, 200, 0.9)';   // corner screws
  for (const [sx, sy] of [[22, 20], [W - 22, 20], [22, H - 20], [W - 22, H - 20]]) { x.beginPath(); x.arc(sx, sy, 7, 0, Math.PI * 2); x.fill(); }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
// #624 (owner) the cassette keeps the picture's own outline: the PNG's alpha edge is traced once (Moore-neighbour walk,
// alpha > 30, simplified) and extruded to the shell thickness; front = side A picture, back = side B, sides = smoky plastic
function cassOutline() {
  const W = cassImg.naturalWidth, H = cassImg.naturalHeight; if (!W) return null;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(cassImg, 0, 0);
  const a = x.getImageData(0, 0, W, H).data, on = (px, py) => px >= 0 && py >= 0 && px < W && py < H && a[(py * W + px) * 4 + 3] > 30;
  let sx = -1, sy = -1;
  for (let py = 0; py < H && sx < 0; py++) for (let px = 0; px < W; px++) if (on(px, py)) { sx = px; sy = py; break; }
  if (sx < 0) return null;
  const D = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];   // W NW N NE E SE S SW (clockwise, y down)
  const pts = [[sx, sy]]; let px = sx, py = sy, b = 0;
  for (let n = 0; n < 20000; n++) {
    let k = 1, q = null;
    for (; k <= 8; k++) { const d = D[(b + k) % 8]; if (on(px + d[0], py + d[1])) { q = (b + k) % 8; break; } }
    if (q === null) break;
    const bx = px + D[(q + 7) % 8][0], by = py + D[(q + 7) % 8][1];   // the empty cell checked just before the hit
    px += D[q][0]; py += D[q][1];
    b = D.findIndex(d => px + d[0] === bx && py + d[1] === by); if (b < 0) b = 0;
    if (px === sx && py === sy) break;
    pts.push([px, py]);
  }
  const rdp = (P, e) => {   // Ramer-Douglas-Peucker
    if (P.length < 3) return P; const [x1, y1] = P[0], [x2, y2] = P[P.length - 1]; let m = 0, mi = 0;
    for (let i = 1; i < P.length - 1; i++) { const [x0, y0] = P[i], d = Math.abs((y2 - y1) * x0 - (x2 - x1) * y0 + x2 * y1 - y2 * x1) / (Math.hypot(y2 - y1, x2 - x1) || 1); if (d > m) { m = d; mi = i; } }
    return m > e ? [...rdp(P.slice(0, mi + 1), e).slice(0, -1), ...rdp(P.slice(mi), e)] : [P[0], P[P.length - 1]];
  };
  const half = pts.length >> 1, sp = [...rdp(pts.slice(0, half + 1), 0.4).slice(0, -1), ...rdp(pts.slice(half).concat([pts[0]]), 0.4).slice(0, -1)];
  return sp.length >= 4 ? sp.map(([u, v]) => new THREE.Vector2((u / W - 0.5) * CASS3_W, (0.5 - v / H) * CASS3_H)) : null;
}
function cassGeos() {
  if (CAS3D.geo) return CAS3D.geo;
  const o = cassOutline(), sh = new THREE.Shape(o || [new THREE.Vector2(-CASS3_W / 2, -CASS3_H / 2), new THREE.Vector2(CASS3_W / 2, -CASS3_H / 2), new THREE.Vector2(CASS3_W / 2, CASS3_H / 2), new THREE.Vector2(-CASS3_W / 2, CASS3_H / 2)]);
  const face = new THREE.ShapeGeometry(sh), pos = face.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / CASS3_W + 0.5; uv[i * 2 + 1] = pos.getY(i) / CASS3_H + 0.5; }   // the picture laid straight over its own outline
  face.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const front = face.clone(); front.translate(0, 0, CASS3_T / 2 + 0.00005);
  const back = face.clone(); back.rotateY(Math.PI); back.translate(0, 0, -CASS3_T / 2 - 0.00005);   // turned round: side B reads right way round from behind
  const side = new THREE.ExtrudeGeometry(sh, { depth: CASS3_T, bevelEnabled: false, steps: 1, curveSegments: 1 }); side.translate(0, 0, -CASS3_T / 2);
  CAS3D.edge = new THREE.MeshStandardMaterial({ color: 0x24211f, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.86, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });   // #691 owner: sides dark translucent, not see-through   // #622 / #623 smoky plastic; #689 warm smoke like a clear cassette shell
  CAS3D.noCap = new THREE.MeshBasicMaterial({ visible: false });   // the extrusion's own caps: the picture faces cover them
  return (CAS3D.geo = { front, back, side });
}
// #689 the reels inside: a wound tape pack (big on the left, small on the right, like side A part played), a white hub
// ring the transport heads come up through, and two guide rollers at the bottom corners. Low-segment cylinders, shared.
const CASS_REEL_X = [(134 - 184) * 0.19 / 1680, (241 - 184) * 0.19 / 1680], CASS_REEL_Y = (103 - 96) * 0.075 / 663;
function cassReelParts() {
  if (CAS3D.reel) return CAS3D.reel;
  const T = CASS3_T, zc = g => { g.rotateX(Math.PI / 2); return g; };
  const packMat = new THREE.MeshStandardMaterial({ color: 0x1c1613, roughness: 0.45, metalness: 0.05, side: THREE.DoubleSide });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xe8e6e1, roughness: 0.5, side: THREE.DoubleSide });
  const rolMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 });
  const ring = (r0, r1, h) => {   // a short tube with flat ring ends (the heads show through the middle)
    const g = [zc(new THREE.CylinderGeometry(r1, r1, h, 16, 1, true)), zc(new THREE.CylinderGeometry(r0, r0, h, 16, 1, true))];
    const top = new THREE.RingGeometry(r0, r1, 16); top.translate(0, 0, h / 2); const bot = new THREE.RingGeometry(r0, r1, 16); bot.rotateY(Math.PI); bot.translate(0, 0, -h / 2);
    return mergeGeometries([...g.map(q => q.toNonIndexed()), top.toNonIndexed(), bot.toNonIndexed()]);
  };
  return (CAS3D.reel = {
    packL: new THREE.Mesh(ring(0.0026, 0.0046, T * 0.5), packMat), packR: new THREE.Mesh(ring(0.0026, 0.0030, T * 0.5), packMat),
    hub: ring(0.0019, 0.0026, T * 0.8), hubMat,
    rol: zc(new THREE.CylinderGeometry(0.0011, 0.0011, T * 0.7, 10)), rolMat,
  });
}
function cassMesh(t) {
  let m = CAS3D.meshes.get(t); if (m) return m;
  const G = cassGeos(), RP = cassReelParts();
  const face = side => new THREE.MeshBasicMaterial({ map: cassTex(t, side), toneMapped: false, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });   // #689 smoked shell + labels
  m = new THREE.Group();
  const add = (o, x = 0, y = 0) => { o.position.set(x, y, 0); o.raycast = () => {}; padCull(o); m.add(o); return o; };
  if (CAS3D.style === 'png') m.userData.reels = null; else m.userData.reels = [0, 1].map(i => {   // turn with the sequencer when this cassette plays (stepCas3D)
    const g = new THREE.Group(); g.position.set(CASS_REEL_X[i], CASS_REEL_Y, 0); m.add(g);
    for (const o of [i ? RP.packR.clone() : RP.packL.clone(), new THREE.Mesh(RP.hub, RP.hubMat)]) { o.raycast = () => {}; padCull(o); g.add(o); }
    return g;
  });
  if (CAS3D.style !== 'png') { add(new THREE.Mesh(RP.rol, RP.rolMat), -0.0112, -0.0062); add(new THREE.Mesh(RP.rol, RP.rolMat), 0.0112, -0.0062); }
  const shell = [new THREE.Mesh(G.side, [CAS3D.noCap, CAS3D.edge]), new THREE.Mesh(G.front, face('A')), new THREE.Mesh(G.back, face('B'))];
  for (const p of shell) { p.renderOrder = 4; add(p); }   // the smoked shell draws after the reels inside it
  m.userData.tape = t; m.visible = false;
  CAS3D.meshes.set(t, m); return m;
}
function cas3dTarget(t) {   // where this tape's cassette should be: { parent, pos, quat } or null (hidden)
  const sm = mixer.userData.screen, flip = s => _c3q.setFromEuler(_c3e.set(0, s === 'B' ? Math.PI : 0, 0));
  if (t === acidTape.loaded) return { parent: sm, pos: plateLocal(184, 103, CASS3_T / 2 + 0.0003).clone(), quat: flip(acidTape.side).clone() };
  if (t === CAS3D.popped) return { parent: sm, pos: plateLocal(184, 92, CASS3_T / 2 + 0.012).clone(), quat: _c3q.setFromEuler(_c3e.set(-0.4, 0, 0)).clone() };
  if (!acidTray.open) return null;
  const i = acidTape.list.indexOf(t); if (i < 0) return null;
  const col = Math.floor(i / 2), cx = 16 + col * TRAY_CELL - acidTray.scroll + TRAY_THUMB[0] / 2, cy = TRAY_ROW[i % 2] + TRAY_THUMB[1] / 2;
  if (cx - TRAY_THUMB[0] / 2 < -8 || cx + TRAY_THUMB[0] / 2 > TRAY_W + 8) return null;   // scrolled off the screen
  const sW = pvScreen.scale.x, sH = pvScreen.scale.y;
  return { parent: pvLid, pos: new THREE.Vector3((cx / TRAY_W - 0.5) * sW, (0.5 - cy / TRAY_H) * sH, pvScreen.position.z + CASS3_T / 2 + 0.0002), quat: new THREE.Quaternion() };
}
function stepCas3D(dt) {
  const want = !!((renderer.xr.isPresenting || CAS3D.force) && toolsPage === 'acid' && scrDir === 'up' && mixer.userData.screen);
  if (want !== CAS3D.up) {
    CAS3D.up = want; AK.dirty = true;   // #631 the 2D hubs give way to the 3D heads
    acidPlateRebuild();   // #689 the 3D cassette (with its reels) replaces the flat picture in the well, and back
    if (!want) { for (const m of CAS3D.meshes.values()) if (m !== CAS3D.held) m.visible = false; CAS3D.popped = null; return; }
  }
  if (!want) return;
  const k = 1 - Math.exp(-dt * 16);
  for (const t of acidTape.list) {
    const m = cassMesh(t); if (m === CAS3D.held) continue;
    const tg = cas3dTarget(t);
    if (!tg) { if (m.visible && m.parent) { m.visible = false; } continue; }
    if (m.parent !== tg.parent) { if (m.parent && m.visible) tg.parent.attach(m); else { tg.parent.add(m); m.position.copy(tg.pos); m.quaternion.copy(tg.quat); m.scale.set(1, 1, 1); } }
    if (!m.visible) { m.position.copy(tg.pos); m.quaternion.copy(tg.quat); m.scale.set(1, 1, 1); }   // appearing: straight to its place
    m.visible = true;
    m.position.lerp(tg.pos, k); m.quaternion.slerp(tg.quat, k); m.scale.lerp(_c3v2.set(1, 1, 1), k);
    if (t === acidTape.loaded && m.userData.reels) {   // #689 the reels turn with the transport heads (turned-over cassette: the other way in its own frame)
      const a0 = (acidUI.step || 0) * Math.PI / 8 * (acidUI.running ? 1 : 0) + acidReelSpin;
      for (const r of m.userData.reels) r.rotation.z = acidTape.side === 'B' ? a0 : -a0;
    }
  }
}
// #631 (owner) the two transport heads as real 3D spindles: six-spline drive heads standing out of the plate. Empty well:
// short, at the plate's own spindles; a cassette in: they slide under its hub holes and extrude up through the white
// gear wheels to the face, turning with the sequencer / the finger, so the cassette reads as driven. Headset only.
const CHEADS = { list: [], e: 0, mat: null };
function casHeadsBuild(sm) {
  const n = 6, st = Math.PI * 2 / n, r = 0.00105, R = 0.0018, s = new THREE.Shape(), P = (rad, a) => [rad * Math.cos(a), rad * Math.sin(a)];
  for (let i = 0; i < n; i++) {
    const a = i * st, pts = [P(r, a - st * 0.5), P(r, a - st * 0.2), P(R, a - st * 0.11), P(R, a + st * 0.11), P(r, a + st * 0.2)];
    pts.forEach(([x, y], j) => (i === 0 && j === 0) ? s.moveTo(x, y) : s.lineTo(x, y));
  }
  s.closePath();
  const bore = new THREE.Path(); bore.absarc(0, 0, 0.00038, 0, Math.PI * 2, true); s.holes.push(bore);
  const gGeo = new THREE.ExtrudeGeometry(s, { depth: 0.0040, bevelEnabled: true, bevelThickness: 0.00012, bevelSize: 0.0001, bevelSegments: 1, curveSegments: 6 });
  const fGeo = new THREE.CylinderGeometry(0.00235, 0.0026, 0.0003, 24); fGeo.rotateX(Math.PI / 2); fGeo.translate(0, 0, 0.00015);
  CHEADS.mat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.38, metalness: 0 });   // #632 (owner) black plastic
  const fMat = new THREE.MeshStandardMaterial({ color: 0x3a3d43, roughness: 0.5, metalness: 0.4 });
  for (let i = 0; i < 2; i++) {
    const h = new THREE.Group(), gear = new THREE.Mesh(gGeo, CHEADS.mat), fl = new THREE.Mesh(fGeo, fMat);
    for (const o of [gear, fl]) { o.raycast = () => {}; padCull(o); h.add(o); }
    h.userData.gear = gear; h.visible = false; sm.add(h); CHEADS.list.push(h);
  }
}
function stepCasHeads(dt) {
  const sm = mixer.userData.screen, want = CAS3D.up;
  if (!CHEADS.list.length) { if (!want || !sm) return; casHeadsBuild(sm); }
  for (const h of CHEADS.list) h.visible = want;
  if (!want) return;
  const tgt = acidTape.loaded && !(CAS3D.held && CAS3D.held.userData.tape === acidTape.loaded) ? 1 : 0;
  CHEADS.e += (tgt - CHEADS.e) * (1 - Math.exp(-dt * 9)); const e = CHEADS.e;
  const a0 = (acidUI.step || 0) * Math.PI / 8 * (acidUI.running ? 1 : 0) + acidReelSpin;   // the same angle as the 2D hubs
  for (let i = 0; i < 2; i++) {
    const h = CHEADS.list[i], A = ACID_REELS[i], B = CASS_REELS[i];
    h.position.copy(plateLocal(A.x + (B.x - A.x) * e, A.y + (B.y - A.y) * e, 0.0001));
    h.rotation.set(0, 0, -a0);   // canvas + = clockwise on the face
    h.userData.gear.scale.z = 0.35 + 0.65 * e;   // extrudes out through the cassette's gear wheel (top ~4.3 mm, just proud of its face)
  }
}
function cassGrab(P, anchor) {   // the nearest visible cassette within 2.5 cm of the grip
  if (!CAS3D.up || CAS3D.held) return false;
  let best = null, bd = 0.025;
  for (const m of CAS3D.meshes.values()) { if (!m.visible || !m.parent) continue; const d = m.getWorldPosition(_c3v).distanceTo(P); if (d < bd) { bd = d; best = m; } }
  if (!best) return false;
  const t = best.userData.tape;
  if (t === acidTape.loaded) { acidLeaveTape(); acidTape.loaded = null; acidPlateRebuild(); drawMixScreen(); }   // pulled out of the well
  if (t === CAS3D.popped) CAS3D.popped = null;
  anchor.attach(best); CAS3D.held = best; return true;
}
function cassRelease() {
  const m = CAS3D.held; if (!m) return; CAS3D.held = null;
  const t = m.userData.tape, sm = mixer.userData.screen;
  const well = sm.localToWorld(plateLocal(184, 103, 0).clone()), p = m.getWorldPosition(_c3v2);
  if (p.distanceTo(well) < 0.035) {   // dropped into the well: front facing the same way as the tablet face = side A
    const fN = _c3v.set(0, 0, 1).applyQuaternion(m.getWorldQuaternion(_c3q)), sN = new THREE.Vector3(0, 0, 1).transformDirection(sm.matrixWorld);
    const side = fN.dot(sN) >= 0 || !t.B ? 'A' : 'B';
    if (acidTape.loaded && acidTape.loaded !== t) acidLeaveTape();
    acidTape.loaded = t; acidTape.side = side; acidTapeApply(); acidPlateRebuild();
    tabletNote(`Cassette in, side ${side}: ${t.name} (${t.bpm} BPM). PLAY to start`, 2500);
    if (acidTray.open) acidTrayDraw();
  }
  sm.attach(m);   // let stepCas3D carry it to the well or back to its tray slot (or hide it)
}
// #621 the reels as a control (headset trigger / pinch): their positions on the tablet face, in screen-local metres
function acidReelAt(P) {
  if (toolsPage !== 'acid' || scrDir !== 'up' || !mixer.userData.screen) return -1;
  const sm = mixer.userData.screen, l = sm.worldToLocal(_c3v2.copy(P)), reels = acidTape.loaded ? CASS_REELS : ACID_REELS;
  for (let i = 0; i < reels.length; i++) { const r = plateLocal(reels[i].x, reels[i].y); if (Math.hypot(l.x - r.x, l.y - r.y) < 0.009 && l.z > -0.01 && l.z < 0.03) return i; }
  return -1;
}
function acidReelTurn(da, dt) {   // da rad, + = clockwise
  acidReelSpin += da; AK.dirty = true;
  if (da) acidNudge(Math.max(-0.12, Math.min(0.12, (da / dt) * 0.02)));
}

// #618 ACID page layers: the plate (full-res, built once with the cassette deck buttons painted on) and the overlay
const ACIDL = { plate: null, over: null, tex: null };
const ACID_DECK_BTNS = [   // plate px (1680 x 663), in the column between the cassette well and TUNING
  { id: 'play', label: 'PLAY/STOP', x: 342, y: 22, w: 90, h: 34 },   // #636 (owner) the three spread down the well's height (were 22 / 64 / 106)
  { id: 'lock', label: 'LOCK', x: 342, y: 85, w: 90, h: 34 },
  { id: 'save', label: 'SAVE', x: 342, y: 148, w: 90, h: 34 },
  { id: 'tray', label: 'CASSETTE TRAY', x: 52, y: 214, w: 181, h: 46 },   // #635 / #636 (owner) under the plate's line (y 202), centred on the PATTERN CLEAR / RUN-STOP column (142.5), wide enough for its name
];
const ACID_REELS = [{ x: 117, y: 90 }, { x: 209, y: 90 }];   // the well's two spindles
const ACID_DLY_NAMES = ['1/16', '1/8T', '1/16.', '1/8', '1/4T', '1/8.', '1/4', '1/4.'];   // must match acid-worklet DLY_BEATS
function acidPlateCanvas() {
  const img = acidImgs.panel; if (!img.complete || !img.naturalWidth) return null;
  const c = document.createElement('canvas'); c.width = 1680; c.height = 663; const x = c.getContext('2d');
  x.drawImage(img, 0, 0, 1680, 663);
  if (acidTape.loaded && !CAS3D.up && cassImg.complete && cassImg.naturalWidth) drawCassette(x, acidTape.loaded, acidTape.side, CASS_WELL.x, CASS_WELL.y, CASS_WELL.w, CASS_WELL.h);   // #619
  for (const b of ACID_DECK_BTNS) {   // silver keys like the TB-03's RUN/STOP, legend on the key
    const gr = x.createLinearGradient(0, b.y, 0, b.y + b.h); gr.addColorStop(0, '#f6f7f9'); gr.addColorStop(0.55, '#d9dce1'); gr.addColorStop(1, '#a9adb4');
    x.fillStyle = 'rgba(0,0,0,0.28)'; x.beginPath(); x.roundRect(b.x + 1, b.y + 3, b.w, b.h, 4); x.fill();
    x.fillStyle = gr; x.strokeStyle = '#7d8187'; x.lineWidth = 1.5; x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, 4); x.fill(); x.stroke();
    x.fillStyle = '#1b1c1f'; x.font = `700 ${(11.5 * b.h / 34).toFixed(1)}px Arial, Helvetica, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(b.label, b.x + 22 + (b.w - 22) / 2, b.y + b.h / 2 + 1, b.w - 30);   // #634 sized to the key   // right of the LED bar, squeezed to fit
  }
  return c;
}
function acidLayers() {
  const sm = mixer.userData.screen; if (!sm) return;
  if (!ACIDL.plate) {
    const mk = (map, z, tr) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.075), new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: tr, depthWrite: !tr }));
      m.position.z = z; m.renderOrder = tr ? 3 : 1; m.raycast = () => {}; m.visible = false; padCull(m); sm.add(m); return m; };
    ACIDL.plate = mk(null, 0.00015, false);
    ACIDL.over = mk(acidScreen.texture, 0.0003, true);
  }
  if (!ACIDL.tex) {
    const c = acidPlateCanvas(); if (!c) return;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    ACIDL.tex = t; ACIDL.plate.material.map = t; ACIDL.plate.material.needsUpdate = true;
  }
}
// #618 LOCK: the TB-03 follows a deck's tempo = its file BPM (ID3, else Rekordbox) x motor speed x pitch fader.
// No beat detection (owner's LOCK rule): you start it on the downbeat and nudge by ear (the reels).
const acidLock = { last: 0, noBpm: false, t: 0 };
function acidLockBpm(i) { const d = decks[i]; const b = trackBpm(d); return b ? b * d.speed * (1 + d.pitch) : 0; }
function stepAcidLock(now) {
  if (!acidUI.lock || now - acidLock.t < 50) return; acidLock.t = now;
  const b = acidLockBpm(acidUI.lock - 1), nb = !b;
  if (nb !== acidLock.noBpm) { acidLock.noBpm = nb; if (toolsPage === 'acid') drawMixScreen(); }
  if (!b) return;
  const t = Math.round(b * 100) / 100;
  if (Math.abs(t - acidUI.tempo) >= 0.01) { acidUI.tempo = t; engine.setAcidParam('bpm', t); if (toolsPage === 'acid' && now - acidLock.last > 250) { acidLock.last = now; drawMixScreen(); } }
}
let acidTrayHeld = false;   // #621 TRAY held long = eject (the hit objects are rebuilt each redraw, so the flag lives here)
let acidNudgeT = 0, acidReelSpin = 0;   // #620 acidReelSpin: how far the reels have been turned by hand (rad)
function acidNudge(k) {   // k = -0.12 .. +0.12 of the tempo while a reel is turned; settles back by itself
  const was = acidUI.nudge || 0; acidUI.nudge = k;
  engine.setAcidParam('rateMul', 1 + k); clearTimeout(acidNudgeT);
  if (k) acidNudgeT = setTimeout(() => acidNudge(0), 140);   // finger held still on the reel = locked again
  if (!k && was && toolsPage === 'acid') drawMixScreen();   // #620 the readouts drop back to the set tempo
}
const acidShownBpm = () => acidUI.tempo * (1 + (acidUI.nudge || 0));   // #620 what the readouts show: the tempo with the nudge in it
function acidDeckBtn(id) {
  if (id === 'play') {
    if (!acidUI.running && acidTape.loaded && !acidTape.active) acidTapeApply();   // #619 PLAY goes back to the cassette
    acidUI.running = !acidUI.running; engine.setAcidRun(acidUI.running);
    toast(acidUI.running ? 'TB-03: PLAY' : 'TB-03: STOP', 1000);
  } else if (id === 'lock') {
    acidUI.lock = (acidUI.lock + 1) % 3; acidLock.noBpm = false;
    if (acidUI.lock) { acidUI.tempoMode = true; const b = acidLockBpm(acidUI.lock - 1); tabletNote(b ? `LOCK ${'AB'[acidUI.lock - 1]}: TB-03 follows deck ${'AB'[acidUI.lock - 1]} at ${b.toFixed(1)} BPM. Start on the downbeat, nudge with the reels` : `LOCK ${'AB'[acidUI.lock - 1]}: deck ${'AB'[acidUI.lock - 1]} has no BPM yet (load a record with one)`, 3500); }
    else tabletNote('LOCK off: TB-03 keeps its own tempo', 2200);
  } else if (id === 'save') tabletNote('SAVE: writing to a fresh cassette comes with the cassette bank', 2500);
  else if (id === 'tray') { if (acidTray.open) acidTrayClose(); else acidTrayOpen(); }
  else if (id === 'eject') acidTapeEject();
  drawMixScreen();
}

// #608 (owner) RAISED TB-03 KNOBS: in the headset, opening the ACID page raises all 12 panel knobs out of the tablet as
// real 3D knobs (quick staggered rise, a few acid smileys float away), grabbed and turned like the mixer knobs (xr.js:
// trigger / pinch, the same wrist twist and MIXER FEEL friction). They stay up while the page is open and sink back
// when it closes. TRACK and MODE snap to their positions with the slightest haptic tick per notch (battery-light);
// VALUE is endless. Desktop keeps the flat panel. Each knob is a mixVal accessor (not enumerable, never saved), so
// xr.js needs nothing knob-specific beyond acidKnobs / knobTick / knobEnd.
const ACID_KNOBS = (() => {
  const cont = (id, img, cx, cy, r, a0, key, ui) => ({ id, img, cx, cy, r, kind: 'cont', ang: () => a0 + acidUI[ui] * 300,
    get: () => acidUI[ui], set: v => { acidUI[ui] = v; engine.setAcidParam(key, v); } });
  return [
    cont('tb.tuning', 'knobSynth', 502.5, 159.5, 34.5, -3, 'tuning', 'tuning'),
    cont('tb.cutoff', 'knobSynth', 609.5, 159.5, 34.5, -3, 'cutoff', 'cutoff'),
    cont('tb.reso', 'knobSynth', 716.5, 159.5, 34.5, -3, 'resonance', 'reso'),
    cont('tb.envmod', 'knobSynth', 824.5, 159.5, 34.5, -3, 'envMod', 'envMod'),
    cont('tb.decay', 'knobSynth', 932.5, 159.5, 34.5, -3, 'decay', 'decay'),
    cont('tb.accent', 'knobSynth', 1039.5, 159.5, 34.5, -3, 'accent', 'accent'),
    cont('tb.drive', 'knobFx', 1399.0, 162.0, 32.0, 0, 'overdrive', 'overdrive'),
    cont('tb.dtime', 'knobFx', 1496.0, 162.0, 32.0, 0, 'delayTime', 'delayTime'),
    cont('tb.dfb', 'knobFx', 1597.0, 162.0, 32.0, 0, 'delayFeedback', 'delayFeedback'),
    { id: 'tb.track', img: 'knobTrack', cx: 510.0, cy: 270.0, r: 36.0, kind: 'det', n: 7, pos: () => acidUI.pattGroup, go: n => acidTrackGo(n), ang: () => ACID_TRACK_ANG[acidUI.pattGroup] || 0 },
    { id: 'tb.mode', img: 'knobMode', cx: 725.0, cy: 270.0, r: 35.0, kind: 'det', n: 4, pos: () => acidUI.mode, go: n => acidModeGo(n), ang: () => ACID_MODE_ANG[acidUI.mode] ?? 8 },
    { id: 'tb.value', img: 'knobValue', cx: 1260.0, cy: 271.0, r: 35.0, kind: 'enc', ang: () => acidUI.valueAngle },
  ];
})();
const AK = { root: null, list: [], up: false, p: 0, faces: [], dirty: false, drawT: 0, faceTex: null };
const AK_ENC_STEP = 0.025;   // VALUE: one step per 2.5 % of a knob turn (about 6 deg of wrist with the default KNOB TWIST)
for (const d of ACID_KNOBS) {
  Object.defineProperty(mixVal, d.id, { enumerable: false, configurable: true,
    get: () => d.kind === 'cont' ? d.get() : d.kind === 'det' ? (d.acc ?? d.pos() / (d.n - 1)) : 0.5,
    set: v => {
      if (d.kind === 'cont') d.set(v);
      else if (d.kind === 'det') { d.acc = v; const p = Math.round(v * (d.n - 1)); if (p !== d.pos() && d.go(p)) d.tick = true; }
      else { d.enc = (d.enc || 0) + (v - 0.5); const q = d.enc / AK_ENC_STEP, n = q > 0 ? Math.floor(q + 1e-6) : Math.ceil(q - 1e-6); if (n) { d.enc -= n * AK_ENC_STEP; acidValueStep(n); } }
      AK.dirty = true;
    } });
}
const acidKnobTick = id => { const d = ACID_KNOBS.find(k => k.id === id); if (!d || !d.tick) return false; d.tick = false; return true; };
const acidKnobEnd = id => { const d = ACID_KNOBS.find(k => k.id === id); if (d) { d.acc = null; d.enc = 0; AK.dirty = true; } };
const acidKnobs3D = () => (AK.up && AK.p > 0.5 ? AK.list.map(k => ({ id: k.d.id, g: k.grab })) : []);
const acidKnobObj = id => { const k = AK.list.find(x => x.d.id === id); return k ? k.spin : null; };
const _akAxis = new THREE.Vector3();
// #616 the TB-03 knobs turn about the tablet's face, wherever the tablet is held (the mixer knobs use the twist about up)
const acidKnobAxis = id => (id.startsWith('tb.') && mixer.userData.screen ? _akAxis.set(0, 0, 1).transformDirection(mixer.userData.screen.matrixWorld) : null);
function buildAcidKnobs3D() {
  const sm = mixer.userData.screen; if (!sm || AK.root) return;
  const SW = 0.19, SH = 0.075, PX = SW / 1680, CAP = 0.0035;   // #616 owner: no stems, a low 3.5 mm body sitting on the screen (was a 16 mm tall knob on a stem)
  AK.root = new THREE.Group(); AK.root.visible = false; sm.add(AK.root);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.38, metalness: 0.55 });   // #617 owner: silver like the TB-03 plate (was black)
  const tops = {};
  const topMat = key => {
    if (tops[key]) return tops[key];
    const img = acidImgs[key], t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace;
    if (img.complete && img.naturalWidth) t.needsUpdate = true; else img.addEventListener('load', () => { t.needsUpdate = true; });
    return (tops[key] = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.05, toneMapped: false }));
  };
  ACID_KNOBS.forEach((d, i) => {
    const R = d.r * PX * 1.3231;   // #617 another 1 % under (#616 1.3365, #608 1.35)
    const k = new THREE.Group(); k.position.set((d.cx / 1680 - 0.5) * SW, (0.5 - d.cy / 663) * SH, 0);
    const lift = new THREE.Group(); lift.scale.z = 0.001; k.add(lift);
    const spin = new THREE.Group(); lift.add(spin);
    const bodyG = new THREE.CylinderGeometry(R, R * 1.05, CAP, 40, 1, true); bodyG.rotateX(Math.PI / 2); bodyG.translate(0, 0, CAP / 2);
    spin.add(new THREE.Mesh(bodyG, sideMat));
    const top = new THREE.Mesh(new THREE.CircleGeometry(R, 40), topMat(d.img)); top.position.z = CAP + 0.0001; spin.add(top);
    const grab = new THREE.Object3D(); grab.position.z = CAP; lift.add(grab);   // xr.js measures the hand to this point
    for (const o of spin.children) { o.raycast = () => {}; padCull(o); }
    AK.root.add(k); AK.list.push({ d, i, k, lift, spin, grab });
  });
}
function acidFaceTex() {   // an acid-house smiley, drawn once
  if (AK.faceTex) return AK.faceTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ffe414'; x.strokeStyle = '#111'; x.lineWidth = 7;
  x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = '#111';
  x.beginPath(); x.ellipse(45, 48, 7, 13, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.ellipse(83, 48, 7, 13, 0, 0, Math.PI * 2); x.fill();
  x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.arc(64, 66, 34, 0.18 * Math.PI, 0.82 * Math.PI); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (AK.faceTex = t);
}
function spawnAcidFaces() {
  const tex = acidFaceTex(), up = new THREE.Vector3();
  for (let n = 0; n < 5; n++) {
    const src = AK.list[Math.floor(Math.random() * AK.list.length)];
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const sp = new THREE.Sprite(m); src.grab.getWorldPosition(sp.position); sp.position.y += 0.01;   // from a knob top, in front of the tablet
    const s0 = 0.024 + Math.random() * 0.018; sp.scale.setScalar(s0); sp.raycast = () => {};
    scene.add(sp);
    AK.faces.push({ sp, s0, age: -n * 0.15, life: 2.6 + Math.random() * 0.9, spin: (Math.random() - 0.5) * 2.4,
      v: up.set((Math.random() - 0.5) * 0.05, 0.07 + Math.random() * 0.05, (Math.random() - 0.5) * 0.05).clone() });   // a slow float up past the DJ's eyes
  }
}
function stepAcidKnobs(dt) {
  if (AK.faces.length) {
    for (let i = AK.faces.length - 1; i >= 0; i--) {
      const f = AK.faces[i]; f.age += dt; if (f.age < 0) continue;
      const a = f.age / f.life;
      if (a >= 1) { scene.remove(f.sp); f.sp.material.dispose(); AK.faces.splice(i, 1); continue; }
      f.sp.position.addScaledVector(f.v, dt); f.v.x += Math.sin(f.age * 3 + i) * 0.02 * dt;   // a little sway
      f.sp.material.rotation += f.spin * dt; f.sp.scale.setScalar(f.s0 * (1 + a * 0.8));
      f.sp.material.opacity = Math.min(1, f.age / 0.15) * (a > 0.6 ? (1 - a) / 0.4 : 1);
    }
  }
  const want = !!((renderer.xr.isPresenting || AK.force) && toolsPage === 'acid' && scrDir === 'up');   // AK.force: test hook (desktop)
  if (want && !AK.root) buildAcidKnobs3D();
  if (!AK.root) return;
  if (want !== AK.up) { AK.up = want; if (want) spawnAcidFaces(); drawMixScreen(); }   // redraw: the flat knob hits come and go
  AK.p = AK.up ? Math.min(1, AK.p + dt / 0.75) : Math.max(0, AK.p - dt * 3);
  AK.root.visible = AK.p > 0;
  if (!AK.root.visible) return;
  const ease = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };   // overshoot a touch, settle
  for (const k of AK.list) {
    const t = Math.max(0, Math.min(1, (AK.p - k.i * 0.03) / 0.4));
    k.lift.scale.z = Math.max(0.001, AK.up ? ease(t) : t);
    k.spin.rotation.z = -k.d.ang() * Math.PI / 180;
  }
  const now = performance.now();
  if (AK.dirty && now - AK.drawT > 90) { AK.dirty = false; AK.drawT = now; if (toolsPage === 'acid') drawMixScreen(); }   // the panel's readouts, ~10 a second while turning
}

function drawAcidPage(T) {
  const { g, W, H, P, L, R } = T;
  VP_HIT.length = 0;

  // Gemini_acid: Base panel tb-03.png is 1680 x 663
  const pw = 1680, ph = 663;
  let ox = 0, oy = 0, dw = W, dh = H;
  if (P) {
    dw = W; dh = Math.round(W * (ph / pw));
    oy = 88;
  }
  const sx = dw / pw, sy = dh / ph;

  if (ACIDL.tex) {
    // #618 the plate is its own layer (acidLayers); this canvas only carries what moves
  } else if (acidImgs.panel.complete && acidImgs.panel.naturalWidth) {
    g.drawImage(acidImgs.panel, ox, oy, dw, dh);
  } else {
    g.fillStyle = '#1c1e24'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff'; g.font = '700 22px system-ui'; g.textAlign = 'center';
    g.fillText('LOADING ROLAND TB-03...', W / 2, H / 2);
  }

  // Gemini_acid: Top Navigation Bar (MAIN MENU | PREVIEW | ◀ BACK)
  // Strictly preserves PREVIEW -> setMonitor(!monOn) untouched, no background sticker, compact font in top-right margin
  {
    const navY = P ? 28 : (oy + 5);
    const navH = 16;
    const bw = P ? 56 : 50;
    const pvw = P ? 60 : 54;
    const mw = P ? 72 : 66;
    const gap = 4;
    const nx = P ? R : (ox + dw - 14);

    const acidNavBtn = (x, y, w, h, label, on, act, fs) => {
      g.save();
      g.font = `700 ${fs}px system-ui`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = on ? '#15803d' : '#1e2229';
      g.fillText(label, x + w / 2, y + h / 2);
      g.restore();
      if (act) VP_HIT.push({ x: x - 2, y: y - 2, w: w + 4, h: h + 4, act });
    };

    acidNavBtn(nx - bw, navY, bw, navH, '◀ BACK', false, navCan() ? navBack : () => setTools(null), 11);
    acidNavBtn(nx - bw - gap - pvw, navY, pvw, navH, 'PREVIEW', monOn, () => setMonitor(!monOn), 11);
    acidNavBtn(nx - bw - gap - pvw - gap - mw, navY, mw, navH, 'MAIN MENU', false, () => setTools(null), 11);

    // Compact status line in top-left margin (BPM, Pattern/Track code, and Cue/Master route indicator)
    g.save();
    g.font = '700 9px system-ui';
    g.textAlign = 'left';
    g.fillStyle = '#111111';
    const rx0 = ox + 462 * sx;   // #618 the strip above TUNING..ACCENT (the cassette well is top left now)
    const pCode = acidTape.active ? `TAPE ${acidTape.side}: ${acidTape.loaded.name}` : acidUI.mode <= 1 ? `TR-${acidUI.trackIdx + 1} (Bar ${acidUI.bar + 1} · P${acidPatternCode(acidUI.pattern)})` : `P${acidPatternCode(acidUI.pattern)}`;
    const trStr = acidUI.transpose !== 0 ? ` · ${acidUI.transpose > 0 ? '+' : ''}${acidUI.transpose}st` : '';
    const lk = acidUI.lock ? ` · LOCK ${'AB'[acidUI.lock - 1]}${acidLock.noBpm ? ' (no BPM)' : ''}` : '';
    const nz = acidUI.nudge ? ` (NUDGE ${acidUI.nudge > 0 ? '+' : ''}${(acidUI.nudge * 100).toFixed(1)}%)` : '';
    g.fillText(`${acidShownBpm().toFixed(1)} BPM${nz}${lk} · ${pCode}${trStr} · DLY ${ACID_DLY_NAMES[Math.round(acidUI.delayTime * 7)]}${acidCueOn ? ' · [CUE ON]' : ''}`, rx0, navY + 12);   // #607 master always on; #618 LOCK, synced delay
    g.restore();
  }

  // Gemini_acid: Helper to draw a dark metallic socket behind each rotated knob (covers white cutout holes in tb-03.png)
  const drawKnobSprite = (img, cx, cy, rad, deg) => {
    if (AK.up) return;   // #618 the raised 3D knob covers it
    const kx = ox + cx * sx, ky = oy + cy * sy;
    g.save();
    g.translate(kx, ky);
    g.scale(sx, sy);
    // Dark recessed circular socket so rotating fluted/D-shaft knobs never shows white corners
    g.fillStyle = '#25282e';
    g.beginPath();
    g.arc(0, 0, rad - 1.2, 0, Math.PI * 2);
    g.fill();
    if (img && img.complete && img.naturalWidth) {
      g.rotate(deg * Math.PI / 180);
      g.drawImage(img, -rad, -rad, rad * 2, rad * 2);
    }
    g.restore();
  };

  // Continuous rotary knob helper (calibrated to tick marks)
  const rotKnob = (img, cx, cy, rad, val, minDeg, maxDeg, onChange) => {
    const deg = minDeg + val * (maxDeg - minDeg);
    drawKnobSprite(img, cx, cy, rad, deg);
    const kx = ox + cx * sx, ky = oy + cy * sy;
    const krx = rad * sx, kry = rad * sy;
    const hit = {
      x: kx - krx - 6, y: ky - kry - 6, w: (krx + 6) * 2, h: (kry + 6) * 2,
      drag: true,
      act: (px, py) => {
        if (hit._pressY === undefined || screenHold !== null) {
          hit._pressY = py;
          hit._pressVal = val;
        }
        const dy = hit._pressY - py;
        const nVal = Math.max(0, Math.min(1, hit._pressVal + dy / 100));
        onChange(nVal);
      }
    };
    if (!AK.up) VP_HIT.push(hit);   // #608 headset: the raised 3D knob is the control, not the flat picture under it
  };

  // 1. 6 Synth Knobs (tb03_knob_synth.png, rad=34.5, cy=159.5, calibrated minDeg=-3 to maxDeg=297 for -150..+150 deg sweep)
  const synthKnobs = [
    { cx: 502.5,  cy: 159.5, val: acidUI.tuning, set: v => { acidUI.tuning = v; engine.setAcidParam('tuning', v); } },
    { cx: 609.5,  cy: 159.5, val: acidUI.cutoff, set: v => { acidUI.cutoff = v; engine.setAcidParam('cutoff', v); } },
    { cx: 716.5,  cy: 159.5, val: acidUI.reso,   set: v => { acidUI.reso = v; engine.setAcidParam('resonance', v); } },
    { cx: 824.5,  cy: 159.5, val: acidUI.envMod, set: v => { acidUI.envMod = v; engine.setAcidParam('envMod', v); } },
    { cx: 932.5,  cy: 159.5, val: acidUI.decay,  set: v => { acidUI.decay = v; engine.setAcidParam('decay', v); } },
    { cx: 1039.5, cy: 159.5, val: acidUI.accent, set: v => { acidUI.accent = v; engine.setAcidParam('accent', v); } }
  ];
  for (const sk of synthKnobs) {
    rotKnob(acidImgs.knobSynth, sk.cx, sk.cy, 34.5, sk.val, -3, 297, v => { sk.set(v); drawMixScreen(); });
  }

  // 2. 3 FX Knobs: OVERDRIVE, DELAY TIME, DELAY FEEDBACK (tb03_knob_fx.png, rad=32.0, cy=162.0, minDeg=0 to maxDeg=300)
  const fxKnobs = [
    { cx: 1399.0, cy: 162.0, val: acidUI.overdrive,     set: v => { acidUI.overdrive = v; engine.setAcidParam('overdrive', v); } },
    { cx: 1496.0, cy: 162.0, val: acidUI.delayTime,     set: v => { acidUI.delayTime = v; engine.setAcidParam('delayTime', v); } },
    { cx: 1597.0, cy: 162.0, val: acidUI.delayFeedback, set: v => { acidUI.delayFeedback = v; engine.setAcidParam('delayFeedback', v); } }
  ];
  for (const fk of fxKnobs) {
    rotKnob(acidImgs.knobFx, fk.cx, fk.cy, 32.0, fk.val, 0, 300, v => { fk.set(v); drawMixScreen(); });
  }

  // 3. TRACK / PATT. GROUP 7-Position Detented Selector Knob (cx=510, cy=270, rad=36)
  // Positions 0..6 correspond to Track 1..7 or Pattern Group I (0,1), II (2,3), III (4,5), IV (6)
  {
    drawKnobSprite(acidImgs.knobTrack, 510.0, 270.0, 36.0, ACID_TRACK_ANG[acidUI.pattGroup] || 0);
    const kx = ox + 510.0 * sx, ky = oy + 270.0 * sy, krx = 36.0 * sx, kry = 36.0 * sy;
    const hit = {
      x: kx - krx - 6, y: ky - kry - 6, w: (krx + 6) * 2, h: (kry + 6) * 2,
      drag: true,
      act: (px, py) => {
        if (hit._pressY === undefined || screenHold !== null) {
          hit._pressY = py;
          hit._pressPos = acidUI.pattGroup; hit._moved = false;
          return;   // #607 a touch alone no longer steps it (that happens on release, if it didn't move)
        }
        const dy = hit._pressY - py;
        if (Math.abs(dy) >= 4) hit._moved = true;
        if (!hit._moved) return;
        hit.go(Math.round(hit._pressPos + dy / 18));   // #607 drag up = clockwise
      },
      release: () => { if (!hit._moved) hit.go((acidUI.pattGroup + 1) % 7); },   // #607 tap = next position
      go: nPos => acidTrackGo(nPos)   // #608 shared with the raised 3D knob
    };
    if (!AK.up) VP_HIT.push(hit);   // #608
  }

  // 4. MODE 4-Position Detented Selector Knob (cx=725, cy=270, rad=35)
  // 0: TRACK WRITE, 1: TRACK PLAY, 2: PATTERN PLAY, 3: PATTERN WRITE
  {
    drawKnobSprite(acidImgs.knobMode, 725.0, 270.0, 35.0, ACID_MODE_ANG[acidUI.mode] ?? 8);
    const kx = ox + 725.0 * sx, ky = oy + 270.0 * sy, krx = 35.0 * sx, kry = 35.0 * sy;
    const hit = {
      x: kx - krx - 6, y: ky - kry - 6, w: (krx + 6) * 2, h: (kry + 6) * 2,
      drag: true,
      act: (px, py) => {
        if (hit._pressY === undefined || screenHold !== null) {
          hit._pressY = py;
          hit._pressMode = acidUI.mode; hit._moved = false;
          return;   // #607 step on release, not on touch
        }
        const dy = hit._pressY - py;
        if (Math.abs(dy) >= 4) hit._moved = true;
        if (!hit._moved) return;
        hit.go(Math.round(hit._pressMode + dy / 22));   // #607 drag up = clockwise (was the opposite way to the TRACK knob)
      },
      release: () => { if (!hit._moved) hit.go((acidUI.mode + 1) % 4); },
      go: nMode => acidModeGo(nMode)   // #608 shared with the raised 3D knob
    };
    if (!AK.up) VP_HIT.push(hit);   // #608
  }

  // 5. VALUE Endless Rotary Encoder Knob (cx=1260, cy=271, rad=35)
  // Adjusts BPM when acidUI.tempoMode === true, or scrolls through all 76 patterns / 7 tracks when acidUI.tempoMode === false
  {
    drawKnobSprite(acidImgs.knobValue, 1260.0, 271.0, 35.0, acidUI.valueAngle);
    const kx = ox + 1260.0 * sx, ky = oy + 271.0 * sy, krx = 35.0 * sx, kry = 35.0 * sy;
    const hit = {
      x: kx - krx - 8, y: ky - kry - 8, w: (krx + 8) * 2, h: (kry + 8) * 2,
      drag: true,
      act: (px, py) => {
        if (hit._pressY === undefined || screenHold !== null) {
          hit._pressY = py;
          hit._pressTempo = acidUI.tempo;
          hit._pressPatt = acidUI.pattern;
          hit._pressTrack = acidUI.trackIdx;
          hit._pressAng = acidUI.valueAngle;
        }
        const dy = hit._pressY - py;
        acidUI.valueAngle = (hit._pressAng + dy * 2.2) % 360;
        if (acidUI.tempoMode) {
          // Step BPM in 0.5 BPM increments (40.0 to 300.0)
          const steps = Math.round(dy / 4);
          const nTempo = Math.max(40, Math.min(300, Math.round((hit._pressTempo + steps * 0.5) * 10) / 10));
          if (nTempo !== acidUI.tempo) {
            acidUI.tempo = nTempo;
            engine.setAcidParam('bpm', acidUI.tempo);
          }
        } else if (acidUI.mode <= 1) {
          // Track mode: step through Tracks 1..7
          const steps = Math.round(dy / 16);
          const nTr = Math.max(0, Math.min(6, hit._pressTrack + steps));
          if (nTr !== acidUI.trackIdx) {
            acidUI.trackIdx = nTr;
            acidUI.pattGroup = nTr;
            engine.setAcidTrack(nTr);
          }
        } else {
          // Pattern mode: scroll seamlessly through all 76 patterns (1-01..4-04)
          const steps = Math.round(dy / 8);
          const nPatt = Math.max(0, Math.min(75, hit._pressPatt + steps));
          if (nPatt !== acidUI.pattern) {
            selectAcidPattern(nPatt, false);
          }
        }
        drawMixScreen();
      }
    };
    if (!AK.up) VP_HIT.push(hit);   // #608
  }

  // 6. 4-Digit 7-Segment Red LED Display (x=[1013..1176], y=[237..310])
  {
    let chars = '1380', dotIdx = 2;
    if (acidUI.tempoMode) {
      const s = acidShownBpm().toFixed(1).replace('.', '');   // #620 nudge included
      chars = s.padStart(4, ' ');
      dotIdx = 2;
    } else if (acidTape.active) {   // #619 a cassette is playing
      chars = acidTape.side === 'A' ? 'CA-A' : 'CA-b';
      dotIdx = -1;
    } else if (acidUI.mode <= 1) {
      chars = `tr-${acidUI.trackIdx + 1}`;
      dotIdx = -1;
    } else {
      chars = acidPatternCode(acidUI.pattern);
      dotIdx = -1;
    }
    drawAcid7SegDisplay(g, ox, oy, sx, sy, chars, dotIdx);

    // Clicking or dragging on the LED display itself also toggles/adjusts the value
    const lx = ox + 1013 * sx, ly = oy + 237 * sy, lw = 163 * sx, lh = 73 * sy;
    VP_HIT.push({
      x: lx, y: ly, w: lw, h: lh,
      act: () => {
        acidUI.tempoMode = !acidUI.tempoMode;
        toast(acidUI.tempoMode ? `LED Display: TEMPO (${acidUI.tempo.toFixed(1)} BPM)` : `LED Display: ${acidUI.mode <= 1 ? 'TRACK' : 'PATTERN'} (${acidUI.mode <= 1 ? 'TR-' + (acidUI.trackIdx + 1) : acidPatternCode(acidUI.pattern)})`, 1200);
        drawMixScreen();
      }
    });
  }

  // 7. TEMPO Button (x=[902..959], y=[254..287]) + Embedded Orange/Red LED Bar at cx=930.3, cy=266.0
  {
    const bx = ox + 902 * sx, by = oy + 254 * sy, bw = 57 * sx, bh = 33 * sy;
    const lx = ox + 916 * sx, ly = oy + 262.5 * sy, lw = 28 * sx, lh = 7 * sy;
    g.save();
    if (acidUI.tempoMode) {
      acidGlow(g, lx + lw / 2, ly + lh / 2, lw * 0.9, lh * 1.8);   // #607 sprite glow
      g.fillStyle = '#ff4818';
      g.fillRect(lx, ly, lw, lh);
    } else {
      g.fillStyle = '#330c06';
      g.fillRect(lx, ly, lw, lh);
    }
    g.restore();

    VP_HIT.push({
      x: bx - 4, y: by - 4, w: bw + 8, h: bh + 8,
      act: () => {
        acidUI.tempoMode = !acidUI.tempoMode;
        toast(acidUI.tempoMode ? 'TEMPO mode: turn VALUE knob to adjust BPM' : 'PATTERN / TRACK mode: turn VALUE knob to browse patches', 1400);
        drawMixScreen();
      }
    });
  }

  // 8. WAVEFORM Sliding Switch (tb03_switch_wave.png, slot at x=[285..354], y=[202..231])
  {
    // Fill dark slot first so sliding switch cleanly covers the opposite half
    g.save();
    g.fillStyle = '#181a1f';
    g.fillRect(ox + 286 * sx, oy + 203 * sy, 67 * sx, 27 * sy);
    if (acidImgs.switchWave.complete && acidImgs.switchWave.naturalWidth) {
      const swX = acidUI.waveform === 0 ? 287 : 324;
      g.drawImage(acidImgs.switchWave, ox + swX * sx, oy + 203 * sy, 28 * sx, 27 * sy);
    }
    g.restore();

    VP_HIT.push({
      x: ox + 255 * sx, y: oy + 190 * sy, w: 130 * sx, h: 52 * sy,
      act: () => {
        acidUI.waveform = 1 - acidUI.waveform;
        engine.setAcidParam('waveform', acidUI.waveform);
        toast('TB-03 Waveform: ' + (acidUI.waveform === 0 ? 'SAWTOOTH' : 'SQUARE'), 1100);
        drawMixScreen();
      }
    });
  }

  // Helper for round red panel LEDs and embedded button cap LEDs
  const drawLedDot = (cx, cy, r, lit, col = '#ff2211') => {
    const lx = ox + cx * sx, ly = oy + cy * sy, rad = r * sx;
    g.save();
    if (lit) {
      acidGlow(g, lx, ly, rad * 2.4);   // #607 pre-made sprite instead of a new gradient per LED per redraw
      g.fillStyle = col;
    } else {
      g.fillStyle = '#2d0707';
    }
    g.beginPath(); g.arc(lx, ly, rad, 0, Math.PI * 2); g.fill();
    g.restore();
  };

  // 9. PATTERN CLEAR Button (x=[114..172], y=[379..412])
  VP_HIT.push({
    x: ox + 110 * sx, y: oy + 375 * sy, w: 66 * sx, h: 42 * sy,
    act: () => {
      if (acidUI.mode === 3) {
        engine.clearAcidPattern();
        toast(`Cleared Pattern ${acidPatternCode(acidUI.pattern)}`, 1400);
      } else {
        acidUI.transpose = 0;
        engine.setAcidParam('transpose', 0);
        toast('Bar / Transpose reset', 1100);
      }
      drawMixScreen();
    }
  });

  // #618 MICRO-CASSETTE DECK (owner): PLAY/STOP, LOCK, SAVE, TRAY in the column right of the well (buttons are on the
  // plate layer, LEDs here); the two reels nudge the sequencer like a record (turn clockwise = push, anticlockwise = hold back)
  for (const b of ACID_DECK_BTNS) {
    const lit = b.id === 'play' ? acidUI.running : b.id === 'lock' ? acidUI.lock > 0 : false;
    const lx = ox + (b.x + 7) * sx, ly = oy + (b.y + b.h / 2 - 3.5) * sy, lw = 13 * sx, lh = 7 * sy;
    if (lit) { acidGlow(g, lx + lw / 2, ly + lh / 2, lw, lh * 1.8); g.fillStyle = '#ff3311'; } else g.fillStyle = '#320808';
    g.fillRect(lx, ly, lw, lh);
    if (b.id === 'lock' && acidUI.lock) { g.save(); g.fillStyle = '#c8202c'; g.font = '800 9px system-ui'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText('AB'[acidUI.lock - 1], ox + (b.x + b.w - 4) * sx, oy + (b.y + b.h / 2) * sy); g.restore(); }
    if (b.id === 'tray') {   // #619 hold TRAY = eject; #621 the tap acts on release, so a hold doesn't also open / close the tray
      const h = { x: ox + (b.x - 2) * sx, y: oy + (b.y - 3) * sy, w: (b.w + 4) * sx, h: (b.h + 6) * sy, drag: true, btn: true,   // #633 a button: tap / hold by touch, no trigger
        act: () => { if (screenHold !== null) acidTrayHeld = false; }, long: () => { acidTrayHeld = true; acidDeckBtn('eject'); }, release: () => { if (!acidTrayHeld) acidDeckBtn('tray'); } };
      VP_HIT.push(h);
    } else VP_HIT.push({ x: ox + (b.x - 2) * sx, y: oy + (b.y - 3) * sy, w: (b.w + 4) * sx, h: (b.h + 6) * sy, act: () => acidDeckBtn(b.id) });
  }
  if (acidTape.loaded) {   // #619 tap the cassette (not its reels) = flip it over: side A / side B
    const w = CASS_WELL; VP_HIT.push({ x: ox + w.x * sx, y: oy + (w.y + w.h * 0.62) * sy, w: w.w * sx, h: w.h * 0.38 * sy, act: () => acidTapeFlip() });
    VP_HIT.push({ x: ox + w.x * sx, y: oy + w.y * sy, w: w.w * sx, h: w.h * 0.18 * sy, act: () => acidTapeFlip() });
  }
  for (const rl of (acidTape.loaded ? CASS_REELS : ACID_REELS)) {
    const cx = ox + rl.x * sx, cy = oy + rl.y * sy, r = 13 * sx;
    const a0 = (acidUI.step || 0) * Math.PI / 8 * (acidUI.running ? 1 : 0) + acidReelSpin;   // the hubs step round with the sequencer, and turn with the finger (#620)
    if (!CAS3D.up) {   // #631 in the headset the 3D heads take over
      g.save(); g.translate(cx, cy); g.rotate(a0); g.strokeStyle = 'rgba(235,238,242,0.85)'; g.lineWidth = Math.max(1, 2.2 * sx);
      for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(r * 0.45, 0); g.lineTo(r * 0.9, 0); g.stroke(); }
      g.restore();
    }
    const hit = { x: cx - 36 * sx, y: cy - 36 * sx, w: 72 * sx, h: 72 * sx, drag: true,   // #620 bigger grab area round each reel
      act: (px, py) => {
        const a = Math.atan2(py - cy, px - cx), now = performance.now();
        if (hit._a === undefined || screenHold !== null) { hit._a = a; hit._t = now; return; }
        let da = a - hit._a; if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
        const dt = Math.max(8, now - hit._t) / 1000; hit._a = a; hit._t = now;
        acidReelSpin += da;   // #620 the hubs follow the finger
        acidNudge(Math.max(-0.12, Math.min(0.12, (da / dt) * 0.02)));   // a brisk finger spin = +-12 %
      },
      release: () => acidNudge(0) };
    VP_HIT.push(hit);
  }

  // 10. RUN / STOP Button (x=[98..187], y=[469..531]) + Embedded LED Bar at cx=142.5, cy=484
  {
    const lx = ox + 128.5 * sx, ly = oy + 480.5 * sy, lw = 28 * sx, lh = 7 * sy;
    g.save();
    if (acidUI.running) {
      acidGlow(g, lx + lw / 2, ly + lh / 2, lw * 0.9, lh * 1.8);   // #607 sprite glow
      g.fillStyle = '#ff3311';
      g.fillRect(lx, ly, lw, lh);
    } else {
      g.fillStyle = '#320808';
      g.fillRect(lx, ly, lw, lh);
    }
    g.restore();

    VP_HIT.push({
      x: ox + 96 * sx, y: oy + 467 * sy, w: 93 * sx, h: 66 * sy,
      act: () => acidDeckBtn('play')   // #618 same as the cassette deck's PLAY/STOP
    });
  }

  // 11. PITCH MODE Button (x=[306..362], y=[380..412], LED at 335, 340) & FUNCTION / BAR Button (x=[253..282], y=[472..531], NORMAL MODE LED at 361, 462)
  drawLedDot(335.0, 340.0, 4.2, acidUI.pitchMode);
  drawLedDot(361.0, 462.0, 4.2, !acidUI.pitchMode && !acidUI.timeMode, '#ff5511');
  VP_HIT.push({
    x: ox + 302 * sx, y: oy + 376 * sy, w: 64 * sx, h: 40 * sy,
    act: () => {
      acidUI.pitchMode = !acidUI.pitchMode;
      if (acidUI.pitchMode) acidUI.timeMode = false;
      toast(acidUI.pitchMode ? 'PITCH MODE: Keyboard plays live TB-03 notes' : 'NORMAL MODE: Keys 1-8 select patterns', 1400);
      drawMixScreen();
    }
  });
  VP_HIT.push({
    x: ox + 249 * sx, y: oy + 468 * sy, w: 38 * sx, h: 66 * sy,
    act: () => {
      acidUI.pitchMode = false;
      acidUI.timeMode = false;
      toast('NORMAL MODE active', 1000);
      drawMixScreen();
    }
  });

  // 12. 8 Lower White Keys (C..C' / Pattern Selectors 1..8) + 5 Upper Black Keys (C#, D#, F#, G#, A#)
  // White keys y=[472..531], w=30, LED inside cap at cy=484
  const whiteCenters = [
    { idx: 0, note: 36, cx: 485.5 }, // C  / Pattern 1
    { idx: 1, note: 38, cx: 568.5 }, // D  / Pattern 2
    { idx: 2, note: 40, cx: 651.0 }, // E  / Pattern 3
    { idx: 3, note: 41, cx: 733.5 }, // F  / Pattern 4
    { idx: 4, note: 43, cx: 816.0 }, // G  / Pattern 5
    { idx: 5, note: 45, cx: 898.0 }, // A  / Pattern 6
    { idx: 6, note: 47, cx: 980.0 }, // B  / Pattern 7
    { idx: 7, note: 48, cx: 1062.5 } // C' / Pattern 8
  ];
  const curKeyInSection = acidUI.pattern % 8;
  for (const wk of whiteCenters) {
    const isPattSel = !acidUI.pitchMode && (curKeyInSection === wk.idx);
    const isStepPulse = acidUI.running && ((acidUI.step % 8) === wk.idx);
    const isKeyLit = (acidUI.activeKey === wk.note) || isPattSel || isStepPulse;
    drawLedDot(wk.cx, 484.0, 3.6, isKeyLit, isPattSel ? '#ff2211' : '#ff6622');

    const kx = ox + (wk.cx - 18) * sx, ky = oy + 470 * sy, kw = 36 * sx, kh = 64 * sy;
    VP_HIT.push({
      x: kx, y: ky, w: kw, h: kh,
      act: () => {
        if (acidUI.pitchMode) {
          acidUI.activeKey = wk.note;
          engine.acidNoteOn(wk.note, false);   // #607 the worklet adds the transpose (it was added twice)
          drawMixScreen();
          setTimeout(() => { engine.acidNoteOff(); acidUI.activeKey = null; if (toolsPage === 'acid') drawMixScreen(); }, 220);
        } else {
          const bank = Math.min(3, Math.floor(acidUI.pattern / 24));
          const newIdx = Math.min(75, bank * 24 + acidUI.pattSection * 8 + wk.idx);
          acidUI.tempoMode = false;
          selectAcidPattern(newIdx, true);
          drawMixScreen();
        }
      }
    });
  }

  // 5 Black Keys (C#, D#, F#, G#, A#): y=[358..417], w=30, LED at cy=370 (always audition notes or transpose when running)
  const blackCenters = [
    { note: 37, cx: 527.0 }, // C#
    { note: 39, cx: 609.5 }, // D#
    { note: 42, cx: 774.5 }, // F#
    { note: 44, cx: 856.5 }, // G#
    { note: 46, cx: 938.5 }  // A#
  ];
  for (const bk of blackCenters) {
    drawLedDot(bk.cx, 370.0, 3.4, acidUI.activeKey === bk.note);
    const kx = ox + (bk.cx - 18) * sx, ky = oy + 356 * sy, kw = 36 * sx, kh = 64 * sy;
    VP_HIT.push({
      x: kx, y: ky, w: kw, h: kh,
      act: () => {
        acidUI.activeKey = bk.note;
        engine.acidNoteOn(bk.note, true);   // #607 the worklet adds the transpose
        drawMixScreen();
        setTimeout(() => { engine.acidNoteOff(); acidUI.activeKey = null; if (toolsPage === 'acid') drawMixScreen(); }, 220);
      }
    });
  }

  // 13. Right-Side 4 Vertical Buttons: DOWN (9/STEP), UP (0/TRIPLET), ACCENT (100/Section A), SLIDE (200/Section B)
  // Centers at cx = [1155.5, 1236.5, 1319.5, 1400.5], y=[472..531], LED at cy=484
  drawLedDot(1155.5, 484.0, 3.5, acidUI.transpose < 0);
  drawLedDot(1236.5, 484.0, 3.5, acidUI.transpose > 0);
  drawLedDot(1319.5, 484.0, 3.5, acidUI.pattSection === 0 || acidUI.pattSection === 2 || acidUI.stepAccent);
  drawLedDot(1400.5, 484.0, 3.5, acidUI.pattSection === 1 || acidUI.pattSection === 2);

  // DOWN button (Transpose -1 semitone)
  VP_HIT.push({
    x: ox + (1155.5 - 18) * sx, y: oy + 470 * sy, w: 36 * sx, h: 64 * sy,
    act: () => {
      acidUI.transpose = Math.max(-12, acidUI.transpose - 1);
      engine.setAcidParam('transpose', acidUI.transpose);
      toast(`TB-03 Transpose: ${acidUI.transpose > 0 ? '+' : ''}${acidUI.transpose} semitones`, 1100);
      drawMixScreen();
    }
  });
  // UP button (Transpose +1 semitone)
  VP_HIT.push({
    x: ox + (1236.5 - 18) * sx, y: oy + 470 * sy, w: 36 * sx, h: 64 * sy,
    act: () => {
      acidUI.transpose = Math.min(12, acidUI.transpose + 1);
      engine.setAcidParam('transpose', acidUI.transpose);
      toast(`TB-03 Transpose: ${acidUI.transpose > 0 ? '+' : ''}${acidUI.transpose} semitones`, 1100);
      drawMixScreen();
    }
  });
  // ACCENT / PATT. SECTION A (Patterns 1..8 of current bank)
  VP_HIT.push({
    x: ox + (1319.5 - 18) * sx, y: oy + 470 * sy, w: 36 * sx, h: 64 * sy,
    act: () => {
      acidUI.pattSection = 0;
      const bank = Math.min(3, Math.floor(acidUI.pattern / 24));
      const newIdx = Math.min(75, bank * 24 + (acidUI.pattern % 8));
      acidUI.tempoMode = false;
      selectAcidPattern(newIdx, true);
      drawMixScreen();
    }
  });
  // SLIDE / PATT. SECTION B (Patterns 9..16 of current bank; tap again while in B to toggle Section C: 17..24)
  VP_HIT.push({
    x: ox + (1400.5 - 18) * sx, y: oy + 470 * sy, w: 36 * sx, h: 64 * sy,
    act: () => {
      acidUI.pattSection = acidUI.pattSection === 1 ? 2 : 1;
      const bank = Math.min(3, Math.floor(acidUI.pattern / 24));
      const newIdx = Math.min(75, bank * 24 + acidUI.pattSection * 8 + (acidUI.pattern % 8));
      acidUI.tempoMode = false;
      selectAcidPattern(newIdx, true);
      drawMixScreen();
    }
  });

  // 14. TIME MODE LED (1278, 360) & Rest Button (x=[1372..1429], y=[379..412] -> selects Section C [17..24] directly)
  drawLedDot(1278.0, 360.0, 4.0, acidUI.pattSection === 2);
  VP_HIT.push({
    x: ox + 1370 * sx, y: oy + 376 * sy, w: 62 * sx, h: 40 * sy,
    act: () => {
      acidUI.pattSection = 2;
      const bank = Math.min(3, Math.floor(acidUI.pattern / 24));
      const newIdx = Math.min(75, bank * 24 + 16 + (acidUI.pattern % 8));
      acidUI.tempoMode = false;
      selectAcidPattern(newIdx, true);
      drawMixScreen();
    }
  });

  // 15. BACK Button (x=[1515..1571], y=[379..412] -> Previous Pattern)
  VP_HIT.push({
    x: ox + 1512 * sx, y: oy + 376 * sy, w: 64 * sx, h: 40 * sy,
    act: () => {
      acidUI.tempoMode = false;
      selectAcidPattern((acidUI.pattern + 75) % 76, true);
      drawMixScreen();
    }
  });

  // 16. WRITE / NEXT (TAP) Button (x=[1498..1586], y=[469..531], LED bar at cx=1542, cy=484)
  // In Tempo mode: acts as Tap Tempo! In Pattern/Track mode: steps to Next Pattern!
  {
    const lx = ox + 1528 * sx, ly = oy + 480.5 * sy, lw = 28 * sx, lh = 7 * sy;
    g.save();
    const beatPulse = acidUI.running && (acidUI.step % 4 === 0);
    if (beatPulse) {
      acidGlow(g, lx + lw / 2, ly + lh / 2, lw * 0.9, lh * 1.8);   // #607 sprite glow
      g.fillStyle = '#ff3b14';
      g.fillRect(lx, ly, lw, lh);
    } else {
      g.fillStyle = '#320808';
      g.fillRect(lx, ly, lw, lh);
    }
    g.restore();

    VP_HIT.push({
      x: ox + 1496 * sx, y: oy + 467 * sy, w: 92 * sx, h: 66 * sy,
      act: () => {
        if (acidUI.tempoMode) {
          const now = performance.now();
          acidUI.tapTimes = acidUI.tapTimes.filter(t => now - t < 2500);
          acidUI.tapTimes.push(now);
          if (acidUI.tapTimes.length >= 2) {
            let sum = 0;
            for (let i = 1; i < acidUI.tapTimes.length; i++) sum += acidUI.tapTimes[i] - acidUI.tapTimes[i - 1];
            const avgMs = sum / (acidUI.tapTimes.length - 1);
            const bpm = Math.max(40, Math.min(300, Math.round((60000 / avgMs) * 10) / 10));
            acidUI.tempo = bpm;
            engine.setAcidParam('bpm', bpm);
            toast(`TB-03 Tap Tempo: ${bpm.toFixed(1)} BPM`, 1100);
          } else {
            toast('TAP TEMPO: tap again to set BPM', 1000);
          }
        } else {
          selectAcidPattern((acidUI.pattern + 1) % 76, true);
        }
        drawMixScreen();
      }
    });
  }
}

function drawToolsPage() {
  const { g, canvas: c } = scr(); const W = c.lw || c.width, H = c.lh || c.height, P = portrait();
  g.setTransform(1, 0, 0, 1, 0, 0);
  VP_HIT.length = 0;
  if (toolsPage === 'acid' && ACIDL.tex) g.clearRect(0, 0, W, H);   // #618 transparent overlay over the plate layer
  else { g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H); }
  const btn = (x, y, w, h, label, on, act, dim, fs0 = 17) => {
    g.fillStyle = on ? (btnGreen ? '#1f9d55' : selFill(label)) : dim ? '#2a3140' : '#c9ced8'; g.fillRect(x, y, w, h);   // #545 btnGreen: 'this is what is live now' (DIRROVJ page)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : dim ? '#56627a' : '#3a4252';
    const hs = btnHold ? Math.min(20, h - 6) + 4 : 0; btnHold = false;
    btnLabel(g, label, x, y, w - hs, h, fs0); g.textBaseline = 'alphabetic';   // #349 two lines when needed
    if (act) VP_HIT.push({ x, y, w, h, act });
  };
  const L = P ? 24 : 8, R = W - (P ? 26 : 8);   // portrait keeps clear of the silver corner L
  // #640 owner: the − value + boxes read badly. A control cell is [label, valueText, step(d), spec]:
  //  spec { v, lo, hi, step, set, dim } = a SLIDER, the value printed on its grab disc (drag with the trigger held, as every
  //  tablet slider since #629; tick marks when it has 10 steps or fewer, bipolar ranges fill from 0);
  //  spec 'cycle' = one button that steps to the next choice (⟳); no spec = the old − value + stepper (kept for fine
  //  calibration pages: CAM FIT, HAND FIT).
  const ctl = ([label, val, act, spec], x, y, w, h, opt = {}) => {
    const lf = opt.lf || 12, top = lf + 3, by = y + top, bh = h - top, cy = by + bh / 2;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8c96a8';
    { let f = lf; g.font = `700 ${f}px system-ui`; while (f > 9 && g.measureText(label).width > w - 4) g.font = `700 ${--f}px system-ui`; } g.fillText(label, x + 2, y + lf - 1);
    if (spec && typeof spec === 'object') {
      const { lo, hi, step } = spec, dim = !!spec.dim || spec.v == null || !(hi > lo), t = hi > lo && spec.v != null ? clamp((spec.v - lo) / (hi - lo), 0, 1) : 0;
      let fs = 14; g.font = `800 ${fs}px system-ui`; while (fs > 10 && g.measureText(val).width > w * 0.48 - 12) g.font = `800 ${--fs}px system-ui`;
      const pw = Math.max(34, Math.min(w * 0.48, g.measureText(val).width + 12)), ph = Math.max(16, Math.min(bh - 4, 28)), x0 = x + pw / 2, tw = Math.max(1, w - pw), kx = x0 + tw * t;
      g.fillStyle = '#1e2a3d'; g.fillRect(x + 2, cy - 3, w - 4, 6);
      const n = hi > lo ? Math.round((hi - lo) / step) : 0;
      if (n > 0 && n <= 10) { g.fillStyle = '#3a4660'; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + tw * i / n) - 1, cy - 8, 2, 16); }
      const z = lo < 0 && hi > 0 ? x0 + tw * (-lo / (hi - lo)) : x0;
      g.fillStyle = dim ? '#3a4660' : '#c8202c'; g.fillRect(Math.min(z, kx), cy - 3, Math.abs(kx - z), 6);
      g.fillStyle = dim ? '#56627a' : '#eef2f8'; g.beginPath();
      if (g.roundRect) g.roundRect(kx - pw / 2, cy - ph / 2, pw, ph, ph / 2); else g.rect(kx - pw / 2, cy - ph / 2, pw, ph); g.fill();
      g.fillStyle = dim ? '#2a3140' : '#0d1422'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(val, kx, cy + 1); g.textBaseline = 'alphabetic';
      const setU = u => { let v = lo + clamp(u, 0, 1) * (hi - lo); v = clamp(lo + Math.round((v - lo) / step) * step, lo, hi); v = Math.round(v * 1e6) / 1e6; if (v !== spec.v) { spec.v = v; spec.set(v); } };
      if (!dim) VP_HIT.push({ x, y: by - 4, w, h: bh + 6, drag: true, act: px => setU((px - x0) / tw), nv: t, nstep: step / (hi - lo), nset: setU });   // #835 thumbstick nudge: one step at a time
      return;
    }
    if (spec === 'cycle') { btn(x, by, w, bh, val + '  ⟳', false, act ? () => act(1) : null, !act, opt.fs || 15); return; }
    const bw = Math.min(40, Math.round(w * 0.27));
    btn(x, by, bw, bh, '−', false, act ? () => { act(-1); drawMixScreen(); } : null, !act);
    let fs = 17; g.font = `700 ${fs}px system-ui`; while (fs > 11 && g.measureText(val).width > w - 2 * bw - 6) g.font = `700 ${--fs}px system-ui`;
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(val, x + w / 2, by + bh / 2); g.textBaseline = 'alphabetic';
    btn(x + w - bw, by, bw, bh, '+', false, act ? () => { act(1); drawMixScreen(); } : null, !act);
  };
  const head = (title, back, extra) => {   // #365 extra: { label, on, act } a button left of the parent one (STREAM's CHAT)
    const y = P ? 28 : 8, bw = P ? 66 : 80, pw = P ? 92 : 110, pvw = P ? 72 : 84;   // #363 BACK right, the page's own button left of it; #389 PREVIEW (always here) between them
    // #603 owner: MAIN MENU, PREVIEW, BACK on every page. MAIN MENU = the mixer front page (decks, BPM, bottom buttons); BACK = the page before (history)
    btn(R - bw, y, bw, 34, '◀ BACK', false, navCan() ? navBack : null, !navCan());
    btn(R - bw - 6 - pvw, y, pvw, 34, 'PREVIEW', monOn, () => setMonitor(!monOn), false, 14);   // #389 the master PREVIEW on every page
    btn(R - bw - 12 - pvw - pw, y, pw, 34, 'MAIN MENU', false, goMain, false, 15);
    let tw = R - L - bw - pw - pvw - 22;
    if (extra) {   // portrait: no room for a title as well, the button takes its place
      const ew = P ? Math.min(110, tw) : 96; btn(R - bw - pw - pvw - 18 - ew, y, ew, 34, extra.label, extra.on, extra.act, false, 17);
      tw -= ew + 6; if (P) { g.textBaseline = 'alphabetic'; return y + 46; }
    }
    g.fillStyle = '#dfe6f2'; g.textBaseline = 'middle';
    { let n = 20; g.font = `700 ${n}px system-ui`; while (n > 13 && g.measureText(title).width > tw) g.font = `700 ${--n}px system-ui`; }   // #349 shrink before cutting
    if (g.measureText(title).width <= tw) { g.textAlign = 'left'; g.fillText(title, L + 4, y + 17); }
    else { g.textAlign = 'center'; btnLabel(g, title, L, y, tw, 34, 16, 700); }   // #363 two lines in portrait when needed
    g.textBaseline = 'alphabetic';
    return y + 46;
  };
  const tapB = (x, y, w, h, fs = 17) => { btnHold = true; btn(x, y, w, h, tapLbl(), wtapOn(), tapWall, false, fs); VP_HIT[VP_HIT.length - 1].long = tapClear; };   // #444 a long press hands the beat back to the music
  const pxSlider = (x, y, w, h) => tSlider(g, x, y, w, h, 'PIXELS', wallPx / 10, wallPx === 0 ? '0 SMOOTH' : String(wallPx), v => setWallPx(v * 10));   // #444
  const note = (s, y) => { g.fillStyle = '#8c96a8'; g.font = '500 15px system-ui'; g.textAlign = 'left'; return wrapText(g, s, L + 4, y, R - L - 8, 20, 5); };
  const lockBtn = (x, y, w, h) => btn(x, y, w, h, gearLock ? 'GEAR LOCKDOWN: ON' : 'GEAR LOCKDOWN: OFF', gearLock, () => { gearLock = !gearLock; toast(gearLock ? 'Gear locked' : 'Gear unlocked: decks and mixer can be moved and turned', 2400); drawMixScreen(); }, false, 18);   // #378 DJ TOOLS
  const page = toolsPage;
  if (page === 'acid') { drawAcidPage({ g, W, H, P, L, R, btn, head, note }); return; }   // Gemini_acid: Roland TB-303
  if (page === 'props') { drawPropsPage({ g, W, H, P, L, R, btn, head, note }); return; }   // #478
  if (page === 'voicecal') {   // Gemini_NEON #852 20 s personal MFCC voice calibration
    const y0 = head('VOICE LIP-SYNC CAL', 'setup'), ls = engine.lipsync;
    const cal = ls ? ls.cal : null, running = !!(cal && cal.on), hasProf = !!(ls && ls.hasProfile());
    const statusTxt = running
      ? `STEP ${cal.idx + 1}/${VOICE_CAL_STEPS.length} · ${VOICE_CAL_STEPS[cal.idx].label} — ${cal.msg}`
      : (cal && cal.msg ? cal.msg : (hasProf ? 'PERSONAL VOICE PROFILE ACTIVE (saved in Quest)' : 'USING DEFAULT MFCC PROFILE (works now; calibrate for max accuracy)'));
    g.fillStyle = running ? '#5ee0ff' : (hasProf ? '#52e088' : '#dfe6f2');
    g.font = '700 18px system-ui'; g.textAlign = 'left';
    wrapText(g, statusTxt, L + 6, y0 + 26, R - L - 12, 24, 2);
    // Progress bar (step fill during calibration) + live mic level meter
    const py = y0 + 72, pw = R - L - 12;
    g.fillStyle = '#182233'; g.fillRect(L + 6, py, pw, 22);
    const prog = running ? clamp(cal.t / cal.dur, 0, 1) : (hasProf ? 1 : 0);
    g.fillStyle = running ? '#38c8ff' : '#2ea865'; g.fillRect(L + 6, py, Math.round(pw * prog), 22);
    g.fillStyle = '#8c96a8'; g.font = '600 13px system-ui';
    g.fillText(running ? `HOLD SOUND (${(cal.dur - cal.t).toFixed(1)}s left) · MIC LEVEL: ${Math.round(clamp((ls ? ls.rms : 0) * 180, 0, 100))}%` : `PRE-PITCH MFCC ENGINE: ${ls && ls.ready ? (ls.sleeping ? 'SLEEPING (0% CPU)' : 'ACTIVE') : 'TURN MIC ON TO ENABLE'}`, L + 6, py + 42);
    const by = py + 62, gap = 10, bw = (R - L - gap) / 2;
    btn(L, by, bw, 76, running ? 'CANCEL CALIBRATION' : 'START 20s CALIBRATION', running, async () => {
      if (!ls) return;
      if (running) { ls.cancelCal(); drawMixScreen(); return; }
      if (!engine.mic) { toast('Turn MIC ON on the mixer first, then tap START', 3000); return; }
      ls.startCal(ev => {
        if (ev === 'done') toast('Voice MFCC profile saved!', 2400);
        drawMixScreen();
      });
      drawMixScreen();
    }, false, 18);
    btn(L + bw + gap, by, bw, 76, 'RESET TO DEFAULT', false, () => {
      if (!ls) return;
      ls.cancelCal(); ls.clearProfile();
      toast('Voice calibration cleared (using default MFCC)', 2000);
      drawMixScreen();
    }, !hasProf && !running, 18);
    note('Hold each of the 8 sounds (~2s each) in your normal speaking voice. Listens BEFORE mixer pitch-shift and auto-sleeps at 0% CPU when you are silent.', by + 98);
    return;
  }
  if (page === 'cine') { drawCinePage({ g, W, H, P, L, R, btn, head, note }); return; }   // CyberCinematics
  if (page === 'panolist') { drawPanoListPage({ g, W, H, P, L, R, btn, head, note }); return; }   // #858 PANO LIST
  if (page === 'looper' || page === 'loopbanks') { drawLooperPage(page, { g, W, H, P, L, R, btn, head, note }); return; }   // #470
  if (page === 'setup' || page === 'home') {   // #771 SETUP: things touched once a night or less (TOOLS and VJ TOOLS were folded away)
    const y0 = head('SETUP', 'mixer');
    const items = [
      [dirroLbl(), !!(dirro && dirro.on), () => setTools('dirro'), !dirro],
      [streamer ? (streamer.tvUp ? 'DIRROTV: ON' : 'DIRROTV') : 'DIRROTV', !!(streamer && streamer.tvUp), () => setTools('tv'), !streamer],
      [vjOnAir(streamer) ? 'DIRROVJ: ON' : 'DIRROVJ LINK', vjOnAir(streamer), () => setTools('studio'), !streamer],
      ['CAM FIT', false, () => setTools('streamfit'), !streamer],
      ['MEDIA SYNC', false, () => { setTools(null); videoPage = true; vpFolder = 'Sync'; vpLoad(); drawMixScreen(); }, false],
      [perf.on ? `PERFCAP ● ${fmt((Date.now() - perf.P.wall) / 1000)}` : 'PERFCAP', perf.on, () => setTools('perfcap'), false],
      [mprops && mprops.props().length ? `MOVIE PROPS (${mprops.props().length})` : 'MOVIE PROPS', !!(mprops && mprops.props().length), () => setTools('props'), !mprops],
      [cine ? `CINEMATICS (${cine.S.mist.toUpperCase()})` : 'CINEMATICS', !!(cine && cine.S.mist !== 'off'), () => setTools('cine'), !cine],
      [`AVATAR: ${(AVATAR_STYLES[djSet.style] || AVATAR_STYLES.robot).label}`, djSet.style !== 'robot', nextDjStyle, false],
      [`EYEWEAR: ${eyewear ? EYEWEAR_STYLES[eyewear.style].label : 'OFF'}`, !!(eyewear && eyewear.style !== 'off'), nextEyewear, !eyewear],
      [`BEANIE: ${(djSet.style === 'real3' || djSet.style === 'cyber_plate') && !((djSet.beanieCol || 0) % CLOTHES_SHADES.length) ? 'SCAN NAVY' : CLOTHES_SHADES[(djSet.beanieCol || 0) % CLOTHES_SHADES.length].label}`, (djSet.beanieCol || 0) > 0, nextBeanieCol, false],
      [`TSHIRT: ${CLOTHES_SHADES[(djSet.shirtCol || 0) % CLOTHES_SHADES.length].label}`, (djSet.shirtCol || 0) > 0, nextShirtCol, false],
      [`LOOK: ${djSet.look === 'lit' ? 'LIT' : 'SCAN'}`, false, nextAvatarLook, djSet.style !== 'real3' && djSet.style !== 'cyber_plate'],   // #820 CYBERDIRRO only; #822 not lit up for SCAN (read as 'LIT on'), the label says the mode
      [engine.lipsync && engine.lipsync.hasProfile() ? 'VOICE CAL ✓' : 'VOICE CAL', !!(engine.lipsync && engine.lipsync.hasProfile()), () => setTools('voicecal'), false],
    ];
    const cols = P ? 2 : 5, gap = 8, bw = (R - L - gap * (cols - 1)) / cols, bh = P ? 76 : Math.min(86, Math.floor((H - y0 - 6) / Math.ceil(items.length / cols)) - gap);   // #878 landscape: 5 across, rows fit the screen (LOOK and VOICE CAL were off the bottom)
    items.forEach(([l, on, a, dim], i) => btn(L + (i % cols) * (bw + gap), y0 + 6 + Math.floor(i / cols) * (bh + gap), bw, bh, l, on, dim ? null : a, dim, P ? 18 : 18));
    const ny = y0 + 6 + Math.ceil(items.length / cols) * (bh + gap) + 14; if (!P && ny > H - 10) return;
    note(P ? 'DIRROGRAM: the audience phones. DIRROTV: venue screens. DIRROVJ LINK: the laptop (code, render, desk). CAM FIT: line HEADSET CAM up. MEDIA SYNC: copy pictures / videos between the Quest and a phone.' : 'DIRROGRAM = audience phones · DIRROTV = venue screens · DIRROVJ LINK = the laptop · MEDIA SYNC = copy media with a phone', ny);
    return;
  }
  if (page === 'stream') {   // #769 SHOWTIME!: one page. CAMERA (GOPRO 1, GOPRO 2, HEADSET CAM), SCENE (CYCLOWALL, DOME, ROBOT, GEAR), EXTRAS, SEND TO
    const y0 = head('SHOWTIME!', 'home'), S = streamer;
    if (!S) { note('SHOWTIME! runs on the headset (not on the phone).', y0 + 20); return; }
    const O = S.showOpt, st = S.state, live = st === 'live', hs = S.source === 'headset', card = S.source === 'card';
    const gpOut = k => !hs && !card && S.source === 'show' && djSet.preset === k && !!((k === 'gopro' ? gopro : gopro2) || {}).on;
    const ending = performance.now() - (streamEndArm || 0) < 2500;
    const goAct = () => { if (S.live) { if (performance.now() - (streamEndArm || 0) < 2500) { streamEndArm = 0; S.stop(); } else { streamEndArm = performance.now(); setTimeout(drawMixScreen, 2600); } drawMixScreen(); } else S.start(); };
    const toShow = () => { if (S.source !== 'show') S.setSource('show'); if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show'); };
    const robotOn = !!O.robot && djSet.avatar;
    const rows = [
      ['CAMERA', [
        ['GOPRO 1', gpOut('gopro'), () => { toShow(); goproPick('gopro'); drawMixScreen(); }, !gopro, gopro ? () => goproReset('gopro') : null],
        ['GOPRO 2', gpOut('gopro2'), () => { toShow(); goproPick('gopro2'); drawMixScreen(); }, !gopro2, gopro2 ? () => goproReset('gopro2') : null],
        [(() => { const ga = gpActive(); return ga && !hs ? GOPRO_ZOOMS[ga.zoom].label : 'ZOOM'; })(), false, () => { const ga = gpActive(); if (ga) { ga.nextZoom(); drawMixScreen(); } }, !gpActive() || hs],
        ['HEADSET CAM', hs, () => { if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show'); S.setSource('headset'); drawMixScreen(); }, false, () => setTools('streamfit')],
        ['CARD ⁺¹', card, () => { S.setSource('card'); setTools('card'); }, false]]],
      ['SCENE', [
        [cycloState() === 'on' ? 'CYCLOWALL: ON' : 'CYCLOWALL', cycloState() === 'on', cycloOffCycle, !facetWall, () => setTools('wall')],
        [dome.on ? 'DOME: ON' : 'DOME', !!dome.on, () => { S.setShowOpt('backdrop', dome.on ? 'none' : 'dome'); drawMixScreen(); }, false, () => { videoPage = true; vpFolder = 'Pano'; toolsPage = null; vpLoad(); drawMixScreen(); }],
        [portals && portals.on ? 'PORTALS: ON' : 'PORTALS', !!(portals && portals.on), portalsTap, !portals, () => setTools('portals')],   // #772 tap = on / off, long press = PORTALS SETUP
        [hs ? 'ROBOT (off in HEADSET CAM)' : robotOn ? 'ROBOT: ON' : 'ROBOT', robotOn && !hs, () => { const v = !robotOn; setDjAvatar(v); S.setShowOpt('robot', v); drawMixScreen(); }, hs],
        [O.gear ? 'GEAR: ON' : 'GEAR', !!O.gear, () => { S.setShowOpt('gear', !O.gear); drawMixScreen(); }, false]]],
      ['EXTRAS', [
        [O.scroll ? 'SCROLLER: ON' : 'SCROLLER', !!O.scroll, () => { S.setShowOpt('scroll', !O.scroll); drawMixScreen(); }, false, () => setTools('scroller')],
        [chat && chat.msgs.some(m => !m.sys && performance.now() - m.t < 60000) ? 'CHAT ▸ ●' : 'CHAT ▸', false, chat ? () => setTools('chat') : null, !chat],
        [chalkLbl(), !!(chalkboard && chalkboard.on), chalkTap, !chalkboard],
        ['NOW PLAYING', !!O.np, () => { S.setShowOpt('np', !O.np); drawMixScreen(); }, false],
        ['LOGO', !!O.logo, () => { S.setShowOpt('logo', !O.logo); drawMixScreen(); }, false],
        [cine ? `CINEMATICS (${cine.S.mist.toUpperCase()}) ▸` : 'CINEMATICS ▸', !!(cine && cine.S.mist !== 'off'), () => setTools('cine'), !cine]]],
      ['SEND TO', [
        [live || st === 'connecting' ? (ending ? 'TAP AGAIN TO END' : 'END TWITCH') : 'GO LIVE ON TWITCH', live || ending, S.hasKey() || S.live ? goAct : null, !S.hasKey() && !S.live, null, true],
        [tvLbl(S), !!(S.tvUp || S.stuRun), () => setTools('tv'), false],
        ['DIRROVJ ▸', !!S.stuRun, () => setTools('studio'), false]]]];   // #772 VIDREC went back to the main bar
    const stLine = (live ? `● LIVE ${S.elapsed()} · ${(S.kbps / 1000).toFixed(1)} Mb/s` : st === 'connecting' ? S.msg || 'Connecting…' : st === 'error' ? S.msg : 'OFF AIR') + (S.stu.on ? ' · via DirroVJ' : '') + ' · ' + (hs ? 'HEADSET CAM' : card ? 'CARD' : gpOut('gopro') ? 'GOPRO 1' : gpOut('gopro2') ? 'GOPRO 2' : 'no camera yet: pick GOPRO 1 or 2');
    const put = (x, y, w, h, [label, on, act, dim, long, wide], fs) => { btnGreen = /: ON$/.test(label) && on; btnHold = !!long && !dim; btn(x, y, w, h, label, on, dim ? null : act, dim, fs); btnGreen = false; if (long && !dim) VP_HIT[VP_HIT.length - 1].long = long; };
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '800 15px system-ui'; g.fillStyle = live ? '#ff3b3b' : st === 'connecting' || st === 'error' ? '#f1b650' : '#8c96a8';
    if (P) {
      fitText2(g, stLine, L + 4, y0 + 10, R - L - 8); g.textBaseline = 'alphabetic';
      let y = y0 + 26;
      for (const [lab, items] of rows) {
        g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.textAlign = 'left'; g.fillText(lab, L + 2, y + 10); y += 16;
        if (lab === 'SEND TO') { put(L, y, R - L, 56, items[0], 21); y += 62; const w2 = (R - L - 8) / 2; put(L, y, w2, 44, items[1], 15); put(L + w2 + 8, y, w2, 44, items[2], 15); y += 50; continue; }
        const cols = 2, bw = (R - L - 8) / 2;
        items.forEach((it, i) => put(L + (i % cols) * (bw + 8), y + Math.floor(i / cols) * 50, bw, 44, it, 16));
        y += Math.ceil(items.length / cols) * 50 + 4;
      }
      longHint(g, L + 2, y + 6);   // #771
    } else {
      fitText2(g, stLine, L + 4, y0 + 6, R - L - 8); g.textBaseline = 'alphabetic';
      const lw = 66, x0 = L + lw, rw = R - x0; let y = y0 + 20;
      for (const [lab, items] of rows) {
        const h = lab === 'SEND TO' ? 50 : 42;
        g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.textAlign = 'left'; g.fillText(lab, L + 2, y + h / 2 + 4);
        if (lab === 'SEND TO') { const gw = Math.round(rw * 0.46), w2 = (rw - gw - 16) / 2; put(x0, y, gw, h, items[0], 19); put(x0 + gw + 8, y, w2, h, items[1], 15); put(x0 + gw + w2 + 16, y, w2, h, items[2], 15); y += h + 6; continue; }
        const n = items.length, bw = (rw - 8 * (n - 1)) / n;
        items.forEach((it, i) => put(x0 + i * (bw + 8), y, bw, h, it, 15));
        y += h + 6;
      }
      longHint(g, L + 2, H - 8);   // #771
    }
    return;
  }
  if (page === 'showobj') {   // #372 / #530 SHOWTIME! objects: camera pick (GOPRO, GOPRO2, WEBCAM, HEADSET CAM), what the 3D layer films, and what it costs
    const y0 = head(P ? 'OBJECTS' : 'SHOWTIME! OBJECTS', 'stream'), S = streamer;
    if (!S) { note('Streaming runs on the headset (not on the phone).', y0 + 20); return; }
    const O = S.showOpt, bh = P ? 52 : 30, gap = P ? 8 : 5;
    const isWeb = S.source === 'pcam' || (S.stu.on && S.stu.mode !== 'show');
    // #530 camera pick: GOPRO, GOPRO2, WEBCAM (external laptop or phone), HEADSET CAM
    const cams = [['gopro', 'GOPRO', !gopro], ['gopro2', 'GOPRO2', !gopro2], ['pcam', 'WEBCAM', false], ['headset', P ? 'HEADSET' : 'HEADSET CAM', false]];   // #547 ⟳: tapped again it steps to the next camera
    const colsCam = P ? 2 : 4, bwCam = (R - L - gap * (colsCam - 1)) / colsCam;
    const camOn = k => k === 'pcam' ? isWeb : k === 'headset' ? (!isWeb && S.source === 'headset') : (!isWeb && S.source !== 'headset' && djSet.preset === k && !!((k === 'gopro' ? gopro : gopro2) || {}).on);   // #758 only while that GoPro is out
    g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.textAlign = 'left'; if (P) g.fillText('CAMERA', L + 2, y0 + 8);
    const camPick = k => {
      if (k === 'pcam') { openPhoneCam(false); return; }   // #374 / #389 / #530
      if (k === 'gopro' || k === 'gopro2') {
        if (S.source === 'headset' || S.source === 'pcam') S.setSource('show');
        if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show');
        goproPick(k); drawMixScreen(); return;
      }
      if (k === 'headset') { if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show'); S.setSource(k); }
      drawMixScreen();
    };
    cams.forEach(([k, label, off], i) => { btn(L + (i % colsCam) * (bwCam + gap), y0 + (P ? 14 : 6) + Math.floor(i / colsCam) * (bh + gap), bwCam, bh, label, camOn(k), (off && k !== 'pcam') ? null : () => camPick(k), off, P ? 16 : 15); if ((k === 'gopro' || k === 'gopro2') && !off) VP_HIT[VP_HIT.length - 1].long = () => goproReset(k); if (k === 'pcam') VP_HIT[VP_HIT.length - 1].long = () => setTools('pcam'); });   // #545 WEBCAM: tap again = next camera, long press = WEBCAM SETUP
    const cy2 = y0 + (P ? 14 : 6) + Math.ceil(cams.length / colsCam) * (bh + gap) + (P ? 6 : 0);
    g.fillStyle = '#8c96a8'; if (P) g.fillText('OBJECTS', L + 2, cy2 + 8);
    const items = [['neon', 'NEON', false], ['panel', 'CHAT PANEL', false], ['chalk', 'WHITEBOARD', false], ['gear', 'GEAR', false], ['robot', 'ROBO-BODY', S.source === 'headset' || isWeb], ['dome', 'DOME', false]];
    const colsObj = P ? 3 : 6, bwObj = (R - L - gap * (colsObj - 1)) / colsObj;
    const domeTap = () => { if (dome.on) S.setShowOpt('backdrop', 'visuals'); else { S.setShowOpt('backdrop', 'dome'); if (!skybox.tex) toast('DOME: the spaceship interior until you pick a sky (VISUALS > PANO > SKY)', 3200); } drawMixScreen(); };
    items.forEach(([k, label, off], i) => { const on = k === 'dome' ? !!dome.on : !!O[k]; btn(L + (i % colsObj) * (bwObj + gap), cy2 + (P ? 14 : 0) + Math.floor(i / colsObj) * (bh + gap), bwObj, bh, label, !off && on, off ? null : k === 'dome' ? domeTap : () => S.setShowOpt(k, !O[k]), off, P ? 16 : 15); });
    const ry = cy2 + (P ? 14 : 0) + Math.ceil(items.length / colsObj) * (bh + gap) + (P ? 6 : 4);
    const ms = djcam ? djcam.ms : 0;
    g.fillStyle = '#8c96a8'; g.font = '600 15px system-ui'; g.textAlign = 'left';
    const line = `Render time of the DJ camera: ${ms.toFixed(1)} ms${S.source === 'show' && !S.show3d ? '  (nothing 3D on: nearly free)' : ''}`;
    if (P) g.fillText(line, L + 2, ry + bh + 28); else { g.font = '600 14px system-ui'; g.fillText(`DJ camera ${ms.toFixed(1)} ms`, L + 2, ry + bh / 2 + 5); }
    // #375 HANDS on the shot (HEADSET CAM and WEBCAM): REAL HANDS = nothing drawn on your hands; 3D HANDS / ROBOT GLOVE = the controller look (also what you see in the headset)
    const handsRow = yy => {
      const look = xr ? xr.getCtlLook() : null, real = !!O.handsReal, hw = (R - L - 2 * gap) / 3;
      g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.textAlign = 'left'; if (P) g.fillText('HANDS ON THE SHOT', L + 2, yy);
      const setLook = m => () => { S.setShowOpt('handsReal', false); if (xr) { xr.setCtlLook(m); const el = document.getElementById('sHands'); if (el) el.value = xr.getCtlLook(); } drawMixScreen(); };
      [['REAL HANDS', real, () => { S.setShowOpt('handsReal', true); drawMixScreen(); }, false], ['3D HANDS', !real && look === '3dhands', setLook('3dhands'), !xr], ['ROBOT GLOVE', !real && look === 'glove', setLook('glove'), !xr]]
        .forEach(([lb, on, act, off], i) => btn(L + i * (hw + gap), yy + (P ? 6 : 0), hw, bh, lb, on, off ? null : act, off, P ? 15 : 14));
      return yy + (P ? 6 : 0) + bh;
    };
    // #710 AUTO DIRROVERSE: DirroVJ's desk steps through its DirroVerse bank, one scene every N seconds (30 to 180)
    const dvRow = yy => {
      const dv = (S.s8 && S.s8.dv) || null, linked = !!S.stuLink, on = !!(dv && dv.on), sec = dvSecQ != null ? dvSecQ : dv ? +dv.sec || 60 : 60, bw = Math.round((R - L) * 0.36);
      btn(L, yy, bw, bh, on ? 'AUTO DIRROVERSE: ON' : 'AUTO DIRROVERSE', on, linked ? () => { S.dvAuto(!on, sec); drawMixScreen(); } : null, !linked, P ? 14 : 13);
      tSlider(g, L + bw + gap, yy, R - L - bw - gap, bh, 'PER SCENE', (sec - 30) / 150, sec + ' s', f => { dvSecQ = Math.round((30 + f * 150) / 5) * 5; clearTimeout(dvSecT); dvSecT = setTimeout(() => { S.dvAuto(null, dvSecQ); dvSecQ = null; drawMixScreen(); }, 350); drawMixScreen(); }, !linked);
      const st = !linked ? 'DirroVJ not linked' : !dv ? 'Waiting for DirroVJ (reload dirrovj.html if this stays)' : on ? (dv.verse ? dv.verse + (dv.n < 2 ? ': needs two scenes' : dv.left ? ' · next scene in ' + dv.left + ' s' : '') : 'no DirroVerse bank on the desk yet') : 'Put DIRROVERSE on a bus on the desk to see it.';
      g.fillStyle = '#8c96a8'; g.font = '600 13px system-ui'; g.textAlign = 'left'; g.fillText(st, L + 2, yy + bh + 16);
      return yy + bh + 24;
    };
    if (isWeb) {   // #374 / #530 WEBCAM block: status, main switches, and WEBCAM SETUP page
      const C = S.pc_, st = pcamStatus(S), yb = ry + bh + (P ? 44 : 20);
      g.fillStyle = '#dfe6f2'; g.font = '500 14px system-ui'; g.textAlign = 'left';
      const nl = wrapText(g, st[0] + ' ' + st[1], L + 2, yb, R - L - 4, 18, P ? 2 : 1), by = yb + nl * 18 + 2, bw4 = (R - L - 3 * gap) / 4;
      [['GREEN SCREEN', C.green, () => S.setPcam('green', !C.green)], ['LATENCY MATCH', C.lat, () => S.setPcam('lat', !C.lat)], ['LIGHT MATCH', C.light, () => S.setPcam('light', !C.light)], ['SETUP ▸', false, () => setTools('pcam')]]
        .forEach(([lb, on, act], i) => btn(L + i * (bw4 + gap), by, bw4, bh, lb, on, act, false, P ? 14 : 13));
      const ay = dvRow(by + bh + gap);   // #710
      note(P ? 'WEBCAM: works with DirroVJ on a laptop or a linked phone/webcam. GREEN SCREEN keys you over the BACK setting (VISUALS, DOME or none). Tap WEBCAM again or SETUP ▸ for key colour, strength, softness, spill and crop.' : 'WEBCAM: GREEN SCREEN keys you over BACK (VISUALS / DOME). Tap SETUP ▸ for key controls.', ay + (P ? 22 : 18));
      return;
    }
    let ny = ry + bh + (P ? 48 : 16); if (S.source === 'headset') ny = handsRow(ry + bh + (P ? 48 : 8)) + (P ? 22 : 18);   // #375
    if (S.stuLink) ny = dvRow(ny - (P ? 20 : 8)) + (P ? 22 : 14);   // #710
    note(P ? 'DOME is the sky dome (VISUALS > PANO > SKY); it and the VISUALS backdrop behind are one at a time, and NONE is the BACK button on the STREAM page. HEADSET CAM turns ROBO-BODY (the full robot avatar) off while it is the camera. GoPro: a prop other cameras film, hidden from its own camera. NEON is the heaviest object.' : (S.source === 'headset' ? 'HEADSET CAM: ROBO-BODY is off. HANDS: REAL = nothing drawn on your hands. DOME: VISUALS > PANO > SKY.' : 'DOME: VISUALS > PANO > SKY, one at a time with the VISUALS backdrop (NONE = BACK on TWITCH).'), ny);
    return;
  }
  if (page === 'chat') {   // #340/#870 Twitch chat (reply bar & [✕] delete live on the popout 3D ChatPanel board!)
    const tokOk = !!chatToken.get();
    const y0 = head('TWITCH CHAT · #' + (chat ? chat.channel : ''), 'stream', {
      label: tokOk ? 'TOKEN ✓' : 'TOKEN…', on: tokOk,
      act: () => { openKbd('TWITCH CHAT OAUTH TOKEN', chatToken.get(), false, 120, t => { chatToken.set(t); if (chat) { chat.stop(); chat.tries = 0; chat.start(); } toast(t.trim() ? 'Twitch chat token saved — reconnecting…' : 'Twitch chat token cleared', 2400); }, 'chat'); sysKbTap(); }
    });
    if (!chat) return;
    const S = streamer, bw = P ? (R - L - 16) / 3 : 150, bh = P ? 48 : 36;
    btn(L, y0, bw, bh, chatPanel && chatPanel.on ? 'PANEL: ON' : 'PANEL', !!(chatPanel && chatPanel.on), chatPanelTap, !chatPanel, 16);
    btn(L + bw + 8, y0, bw, bh, 'TWITCH CHAT', !!(S && S.showOpt.chat), S ? () => S.setShowOpt('chat', !S.showOpt.chat) : null, !S, 16);
    btn(L + 2 * (bw + 8), y0, bw, bh, 'RECONNECT', false, () => { chat.stop(); chat.tries = 0; chat.start(); drawMixScreen(); }, false, 16);
    // #341 CHALKBOARD (a slate with chalks on its ledge; #377 its own object, not the chat panel) and WIPE (tap twice)
    const yb2 = y0 + bh + (P ? 8 : 6), bw2 = P ? (R - L - 8) / 2 : 150, wipeArm = performance.now() - (chalkWipeT || 0) < 2500;
    btn(L, yb2, bw2, bh, chalkLbl(), !!(chalkboard && chalkboard.on), chalkboard ? () => { chalkboard.setOn(!chalkboard.on); chalkboard.save(); drawMixScreen(); } : null, !chalkboard, 15);
    btn(L + bw2 + 8, yb2, bw2, bh, wipeArm ? 'TAP AGAIN TO WIPE' : 'WIPE', wipeArm, chalkboard && chalkboard.on ? () => { if (wipeArm) { chalkWipeT = 0; chalkboard.wipe(); } else { chalkWipeT = performance.now(); setTimeout(drawMixScreen, 2600); } drawMixScreen(); } : null, !(chalkboard && chalkboard.on), 15);
    const st = { joined: chat.authed ? '● live (can reply)' : '● read-only', connecting: 'connecting…', reconnecting: 'reconnecting…', off: 'off', error: 'error' }[chat.status] || chat.status;
    g.fillStyle = chat.status === 'joined' ? '#40d080' : '#f1b650'; g.font = '700 15px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
    if (P) g.fillText(st, L + 4, y0 + bh + 16); else g.fillText(st, L + 3 * (bw + 8) + 6, y0 + bh / 2);
    g.textBaseline = 'alphabetic';
    const cy = y0 + 2 * bh + (P ? 40 : 14);
    if (!chat.msgs.some(m => !m.sys)) note('No messages yet. Turn PANEL ON for the floating Twitch board (with REPLY, SEND & [✕] delete on every line).', cy + 60);
    else drawChat(g, L, cy, R - L, H - cy - (P ? 28 : 6), chat.msgs, { fs: P ? 17 : 16, bg: '#0a0c12', onEmote: chatRedraw });
    return;
  }
  if (page === 'pcamcrop') {   // #353 GARBAGE MATTE: crop the green-screen cut-out to a box (cuts stands, the room past the cloth)
    const y0 = head(P ? 'CROP' : 'GARBAGE MATTE', 'pcam'), S = streamer; if (!S) return;
    const cs = spect && spect.cam, K = cs && cs.K, C = S.pc_, keySend = (key, v) => { if (spect && spect.camSet && K) { K[key] = v; spect.camSet({ what: 'key', key, v }); } };
    const v = livePossible() ? liveVideo : null, packed = v && v.videoWidth && Math.abs(v.videoWidth / v.videoHeight - 1920 / 720) < 0.06;
    const pc6 = spect && spect.phoneCam, asp = pc6 && pc6.vw ? pc6.vw / pc6.vh : packed ? 16 / 9 : v && v.videoWidth ? v.videoWidth / v.videoHeight : 16 / 9;
    const tw = P ? R - L : 400, th = Math.round(tw / asp), tx = L, ty = y0;
    // the picture: MATTE on = what goes out (the cut-out in black and white), else the phone's own colour picture
    g.fillStyle = '#000'; g.fillRect(tx, ty, tw, th);
    let shown = false;
    if (C.matte && S.active && S.source === 'pcam' && S.pkFrames) { g.drawImage(S.canvas, tx, ty, tw, th); shown = true; }
    else if (S.stuRun && monOn && pvTex.image) { try { g.drawImage(pvTex.image, tx, ty, tw, th); shown = true; } catch {} }
    else if (v && v.videoWidth && v.readyState >= 2) { try { if (packed) g.drawImage(v, 0, 0, v.videoWidth * 1280 / 1920, v.videoHeight, tx, ty, tw, th); else g.drawImage(v, tx, ty, tw, th); shown = true; } catch {} }
    if (!shown) { g.fillStyle = '#8c96a8'; g.font = '600 14px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((S.source !== 'pcam' && !(S.stu.on && S.stu.mode !== 'show')) ? 'Pick WEBCAM in SHOWTIME!' : 'Turn PREVIEW on to see the webcam', tx + tw / 2, ty + th / 2); g.textBaseline = 'alphabetic'; }
    const gl = K ? K.gl || 0 : 0, gr = K ? K.gr || 0 : 0, gt = K ? K.gt || 0 : 0, gb = K ? K.gb || 0 : 0;
    const bx = tx + gl * tw, by = ty + gt * th, bw = tw * (1 - gl - gr), bh = th * (1 - gt - gb);
    g.fillStyle = 'rgba(0,0,0,0.62)';   // cut away = darkened
    g.fillRect(tx, ty, tw, by - ty); g.fillRect(tx, by + bh, tw, ty + th - by - bh); g.fillRect(tx, by, bx - tx, bh); g.fillRect(bx + bw, by, tx + tw - bx - bw, bh);
    g.strokeStyle = '#f2c230'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
    g.fillStyle = '#f2c230'; for (const [hx, hy] of [[bx, by + bh / 2], [bx + bw, by + bh / 2], [bx + bw / 2, by], [bx + bw / 2, by + bh]]) g.fillRect(hx - 5, hy - 5, 10, 10);
    // tap the picture: the nearest edge jumps to the tap
    if (K) VP_HIT.push({ x: tx, y: ty, w: tw, h: th, act: (px, py) => {
      const u = (px - tx) / tw, w = (py - ty) / th, d = [Math.abs(u - gl), Math.abs(u - (1 - gr)), Math.abs(w - gt), Math.abs(w - (1 - gb))], i = d.indexOf(Math.min(...d));
      const cl = x => Math.min(0.45, Math.max(0, Math.round(x * 100) / 100));
      if (i === 0) keySend('gl', cl(u)); else if (i === 1) keySend('gr', cl(1 - u)); else if (i === 2) keySend('gt', cl(w)); else keySend('gb', cl(1 - w));
    } });
    const r2 = x => Math.round(x * 100) / 100;
    const cells = [['LEFT', 'gl'], ['RIGHT', 'gr'], ['TOP', 'gt'], ['BOTTOM', 'gb']].map(([lb, k]) => [lb, K ? Math.round((K[k] || 0) * 100) + '%' : '--', d => K && keySend(k, Math.min(0.45, Math.max(0, r2((K[k] || 0) + d * 0.01)))), { v: K ? K[k] || 0 : null, lo: 0, hi: 0.45, step: 0.01, set: v => keySend(k, v) }]);   // #640 sliders
    const cell = (c, x, y, w, h) => ctl(c, x, y, w, h);   // #640
    const tog = [[C.matte ? 'MATTE: ON' : 'MATTE', C.matte, () => S.setPcam('matte', !C.matte)], ['PREVIEW', monOn, () => setMonitor(!monOn)],
      ['RESET', false, K ? () => { for (const k of ['gl', 'gr', 'gt', 'gb']) keySend(k, 0); drawMixScreen(); } : null, !K]];
    const help = 'Tap the picture: the nearest edge moves there. − / + for 1 % steps. Everything outside the yellow box is cut away like the green. MATTE shows the result as it goes out (green screen on).';
    if (P) {
      const y1 = ty + th + 10, cw = (R - L - 8) / 2;
      cells.forEach((c, i) => cell(c, L + (i % 2) * (cw + 8), y1 + Math.floor(i / 2) * 58, cw, 54));
      const yb = y1 + 2 * 58 + 6, b3 = (R - L - 16) / 3;
      tog.forEach(([lb, on, act, dim], i) => btn(L + i * (b3 + 8), yb, b3, 46, lb, on, act, !!dim, 16));
      g.fillStyle = '#8c96a8'; g.font = '500 14px system-ui'; g.textAlign = 'left'; wrapText(g, K ? help : 'Phone not connected (fixed camera mode).', L + 4, yb + 72, R - L - 8, 19, 8);
    } else {
      const x1 = tx + tw + 12, cw = R - x1;
      cells.forEach((c, i) => cell(c, x1, ty + i * 44, cw, 40));
      const b3 = (cw - 12) / 3;
      tog.forEach(([lb, on, act, dim], i) => btn(x1 + i * (b3 + 6), ty + 4 * 44 + 2, b3, 34, lb, on, act, !!dim, 13));
      g.fillStyle = '#8c96a8'; g.font = '500 12px system-ui'; g.textAlign = 'left'; wrapText(g, K ? help : 'Phone not connected (fixed camera mode).', x1, ty + 4 * 44 + 52, cw, 14, 2);
    }
    return;
  }
  if (page === 'pcam') {   // #347 / #530 WEBCAM SETUP: unified keying, grading and delay controls for DirroVJ laptop webcam or phone/webcam link
    const y0 = head(P ? 'WEBCAM' : 'WEBCAM SETUP', 'showobj'), S = streamer;   // #374 back to SHOWTIME! OBJECTS
    if (!S) { note('Streaming runs on the headset.', y0 + 20); return; }
    const C = S.pc_, cs = spect && spect.cam, K = cs && cs.K, keySend = (key, v) => { if (spect && spect.camSet) { if (K) K[key] = v; spect.camSet({ what: 'key', key, v }); } };
    const r2 = v => Math.round(v * 100) / 100;
    const toggles = [
      [P ? (C.green ? 'GREEN SCREEN: ON' : 'GREEN SCREEN') : (C.green ? 'GREEN SCR: ON' : 'GREEN SCR'), C.green, () => S.setPcam('green', !C.green)],
      ['BACKDROP: ' + S.showOpt.backdrop.toUpperCase(), C.green && S.showOpt.backdrop !== 'none', () => S.nextBackdrop(), !C.green],   // #374 the shared backdrop (only seen with GREEN SCREEN)
      [P ? (C.light ? 'LIGHT MATCH: ON' : 'LIGHT MATCH') : (C.light ? 'LIGHT: ON' : 'LIGHT'), C.light, () => S.setPcam('light', !C.light)],
      [P ? (C.lat ? 'LATENCY: ON' : 'LATENCY MATCH') : (C.lat ? 'LATENCY: ON' : 'LATENCY'), C.lat, () => S.setPcam('lat', !C.lat)],
      [P ? 'KEY: ' + KEY_LABEL[(K && K.col) || 0] : 'KEY ' + ['GRN', 'BLUE', 'MAG'][(K && K.col) || 0], false, K ? () => { keySend('col', (((K.col || 0) + 1) % 3)); drawMixScreen(); } : null, !K],
      ['AUTO KEY', false, K ? () => { spect.camSet({ what: 'auto' }); toast('Auto key: point the webcam at the empty key screen', 3000); } : null, !K],
      [K && (K.gl || K.gr || K.gt || K.gb) ? 'CROP: ON' : 'CROP', !!(K && (K.gl || K.gr || K.gt || K.gb)), () => setTools('pcamcrop')],   // #353 garbage matte page
      [(camPick.list.length ? camPick.list[camPick.i].n : 'WEBCAMS') + ' ⟳', !!camPick.list.length, camPickStep],   // #735 shows the camera it is on   // #734 steps through the machine's cameras (shown here, nothing switches yet)
      ['CONFIRM', false, camPick.list.length ? camPickConfirm : null, !camPick.list.length],   // #734 switches to the camera WEBCAMS⟳ shows
    ];
    const lat = S.delay != null ? Math.round(S.delay) : null;
    const cells = [
      ['STRENGTH', K ? r2(K.thr).toFixed(2) : '--', d => K && keySend('thr', Math.min(0.8, Math.max(0, r2(K.thr + d * 0.01)))), { v: K ? K.thr : null, lo: 0, hi: 0.8, step: 0.01, set: v => keySend('thr', v) }],
      ['SOFTNESS', K ? r2(K.soft).toFixed(2) : '--', d => K && keySend('soft', Math.min(0.4, Math.max(0.02, r2(K.soft + d * 0.01)))), { v: K ? K.soft : null, lo: 0.02, hi: 0.4, step: 0.01, set: v => keySend('soft', v) }],
      ['SPILL', K ? r2(K.spill).toFixed(2) : '--', d => K && keySend('spill', Math.min(1, Math.max(0, r2(K.spill + d * 0.05)))), { v: K ? K.spill : null, lo: 0, hi: 1, step: 0.05, set: v => keySend('spill', v) }],
      ['WRAP', Math.round(C.wrap * 100) + '%', d => S.setPcam('wrap', Math.min(1, Math.max(0, r2(C.wrap + d * 0.1)))), { v: C.wrap, lo: 0, hi: 1, step: 0.1, set: v => S.setPcam('wrap', v) }],
      ['EXPOSURE', (C.expo > 0 ? '+' : '') + C.expo.toFixed(1) + ' EV', d => S.setPcam('expo', Math.min(2, Math.max(-2, r2(C.expo + d * 0.1)))), { v: C.expo, lo: -2, hi: 2, step: 0.1, set: v => S.setPcam('expo', v) }],   // #734 a real EV, on the plain webcam too
      ['GAMMA', (C.gam || 1).toFixed(2), d => S.setPcam('gam', Math.min(2, Math.max(0.5, r2((C.gam || 1) + d * 0.05)))), { v: C.gam || 1, lo: 0.5, hi: 2, step: 0.05, set: v => S.setPcam('gam', v) }],   // #734
      ['TEMP', (C.temp || 0) === 0 ? '0' : (C.temp < 0 ? 'COOL ' : 'WARM ') + Math.round(Math.abs(C.temp) * 100), d => S.setPcam('temp', Math.min(1, Math.max(-1, r2((C.temp || 0) + d * 0.05)))), { v: C.temp || 0, lo: -1, hi: 1, step: 0.05, set: v => S.setPcam('temp', v) }],   // #742 - blue, + amber
      ['TINT', (C.tint || 0) === 0 ? '0' : (C.tint < 0 ? 'GRN ' : 'MAG ') + Math.round(Math.abs(C.tint) * 100), d => S.setPcam('tint', Math.min(1, Math.max(-1, r2((C.tint || 0) + d * 0.05)))), { v: C.tint || 0, lo: -1, hi: 1, step: 0.05, set: v => S.setPcam('tint', v) }],   // #734 - green, + magenta
      S.stu.on
        ? ['DELAY TRIM', `${S.stu.trim >= 0 ? '+' : ''}${S.stu.trim} ms`, d => S.setStudio('trim', S.stu.trim + d * 10)]
        : [lat != null ? 'DELAY TRIM' : 'DELAY', lat != null ? `${lat}${C.trim >= 0 ? '+' : ''}${C.trim} ms` : `${C.manual} ms`, d => lat != null ? S.setPcam('trim', C.trim + d * 10) : S.setPcam('manual', Math.max(0, C.manual + d * 10))],
    ];
    const cell = (c, x, y, w, h) => ctl(c, x, y, w, h);   // #640 sliders (DELAY keeps − / +: open-ended ms)
    const st = pcamStatus(S);   // #374 shared with the OBJECTS page
    if (camPick.list.length) { const c = camPick.list[camPick.i]; st.unshift(`WEBCAMS: ${camPick.i + 1}/${camPick.list.length} ${c ? c.n : ''}${c && c.id === camPick.cur ? ' (in use)' : ' · CONFIRM to use it'}`); }   // #734
    if (C.green && C.light) { const h = S.lampHint(); if (h) st.push(h); }
    if (C.green && S.showOpt.backdrop === 'dome' && !skybox.tex) st.push('BACK DOME: loading the spaceship interior (pick your own on VISUALS > PANO > SKY).');
    const help = 'CROP: the garbage matte (cut away stands and the room past the cloth). GREEN SCREEN off: the webcam video is the background and overlays (plus 3D gear if calibrated and GEAR is on) are drawn over it. On: you are keyed over the BACK setting (VISUALS, DOME or none). LIGHT MATCH grades you toward the panorama (pick it with SKY) and lights the gear from it.';
    // #374 a small live preview of what goes out (the stream picture, redrawn about 5 times a second by the page's timer)
    const pcamPrev = (x, y, w) => {
      const asp = S.canvas.width / S.canvas.height || 16 / 9, h = Math.round(w / asp);
      const stuIm = S.stuRun && monOn ? pvTex.image : null, live2 = S.source === 'pcam' && S.active && S.pkFrames;
      g.fillStyle = '#000'; g.fillRect(x, y, w, h);
      if (stuIm) { try { g.drawImage(stuIm, x, y, w, h); } catch {} }
      else if (live2) g.drawImage(S.canvas, x, y, w, h);
      else { g.fillStyle = '#8c96a8'; g.font = '600 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((S.source !== 'pcam' && !(S.stu.on && S.stu.mode !== 'show')) ? 'WEBCAM is not active' : S.stu.on ? 'Turn PREVIEW on to see DirroVJ' : 'waiting for the webcam', x + w / 2, y + h / 2); g.textBaseline = 'alphabetic'; }
      g.strokeStyle = '#2a3142'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    };
    const text = (x, y, w, lh, max, fs) => {
      g.textAlign = 'left'; g.font = `500 ${fs}px system-ui`; let n = 0;
      g.fillStyle = '#dfe6f2'; for (const t of st) { if (n >= max - 1) break; n += wrapText(g, t, x, y + n * lh, w, lh, 2); }
      g.fillStyle = '#8c96a8'; if (n < max) wrapText(g, help, x, y + n * lh, w, lh, max - n);
    };
    if (P) {
      const tw = (R - L - 8) / 2;
      toggles.forEach(([lb, on, act, dim], i) => btn(L + (i % 2) * (tw + 8), y0 + Math.floor(i / 2) * 50, tw, 44, lb, on, act, !!dim, 16));
      const y1 = y0 + Math.ceil(toggles.length / 2) * 50 + 6;   // #545 9 toggles (NEXT CAMERA)
      cells.forEach((c, i) => cell(c, L + (i % 2) * (tw + 8), y1 + Math.floor(i / 2) * 58, tw, 54));
      const cr = Math.ceil(cells.length / 2), pw = Math.round((R - L) * 0.42); pcamPrev(R - pw, y1 + cr * 58 + 12, pw);   // #742 5 rows with TEMP
      text(L + 4, y1 + cr * 58 + 16, R - L - 8 - pw - 8, 19, Math.max(3, Math.floor((H - 10 - (y1 + cr * 58 + 16)) / 19) + 1), 14);   // #378 never past the bottom edge
    } else {
      const tw = (R - L - 6 * (toggles.length - 1)) / toggles.length;
      toggles.forEach(([lb, on, act, dim], i) => btn(L + i * (tw + 6), y0, tw, 40, lb, on, act, !!dim, 12));
      const nc = cells.length > 8 ? 5 : 4, cw = (R - L - 8 * (nc - 1)) / nc, y1 = y0 + 48;   // #742 9 cells = 5 a row
      cells.forEach((c, i) => cell(c, L + (i % nc) * (cw + 8), y1 + Math.floor(i / nc) * 48, cw, 44));
      const pw = Math.min(210, Math.round((R - L) * 0.34)); pcamPrev(R - pw, y1 + 2 * 48 + 8, pw);
      text(L + 4, y1 + 2 * 48 + 14, R - L - 8 - pw - 10, 16, Math.max(3, Math.floor((H - 10 - (y1 + 2 * 48 + 14)) / 16) + 1), 13);   // #378 never past the bottom edge
    }
    return;
  }
  if (page === 'studiokey') {   // #385 S8 KEY: the keying of LIVE KEY! on the tablet (it was only on the S8's own screen). Same remote as the PHONE CAM page: 'cset' key / auto
    const y0 = head(P ? 'KEY' : 'DIRROVJ KEY (LIVE KEY!)', 'studio'), S = streamer; if (!S) return;
    const cs = spect && spect.cam, K = cs && cs.K, keySend = (key, v) => { if (spect && spect.camSet && K) { K[key] = v; spect.camSet({ what: 'key', key, v }); } };
    const r2 = v => Math.round(v * 100) / 100, cl = (v, a, b) => Math.min(b, Math.max(a, v)), pc = v => Math.round(v * 100) + '%';
    const toggles = [
      [P ? 'KEY: ' + KEY_LABEL[(K && K.col) || 0] : 'KEY ' + ['GRN', 'BLUE', 'MAG'][(K && K.col) || 0], false, K ? () => { keySend('col', (((K.col || 0) + 1) % 3)); drawMixScreen(); } : null, !K],
      ['AUTO KEY', false, K ? () => { spect.camSet({ what: 'auto' }); toast('Auto key: point the DirroVJ camera at the EMPTY key screen', 3000); } : null, !K],
      ['PREVIEW', monOn, () => setMonitor(!monOn)],
      [STUDIO_MODES.key || 'LIVE KEY!', S.stu.mode === 'key', () => S.setStudio('mode', 'key')],
    ];
    const cells = [
      ['STRENGTH', K ? r2(K.thr).toFixed(2) : '--', d => K && keySend('thr', cl(r2(K.thr + d * 0.01), 0, 0.8)), { v: K ? K.thr || 0 : null, lo: 0, hi: 0.8, step: 0.01, set: v => keySend('thr', v) }],
      ['SOFTNESS', K ? r2(K.soft).toFixed(2) : '--', d => K && keySend('soft', cl(r2(K.soft + d * 0.01), 0.02, 0.4)), { v: K ? K.soft || 0 : null, lo: 0.02, hi: 0.4, step: 0.01, set: v => keySend('soft', v) }],
      ['SPILL', K ? r2(K.spill).toFixed(2) : '--', d => K && keySend('spill', cl(r2(K.spill + d * 0.05), 0, 1)), { v: K ? K.spill || 0 : null, lo: 0, hi: 1, step: 0.05, set: v => keySend('spill', v) }],
      ['DOME MATCH', K ? pc(K.cmatch || 0) : '--', d => K && keySend('cmatch', cl(r2((K.cmatch || 0) + d * 0.1), 0, 1)), { v: K ? K.cmatch || 0 : null, lo: 0, hi: 1, step: 0.1, set: v => keySend('cmatch', v) }],
      ['CROP LEFT', K ? pc(K.gl || 0) : '--', d => K && keySend('gl', cl(r2((K.gl || 0) + d * 0.02), 0, 0.45)), { v: K ? K.gl || 0 : null, lo: 0, hi: 0.45, step: 0.02, set: v => keySend('gl', v) }],
      ['CROP RIGHT', K ? pc(K.gr || 0) : '--', d => K && keySend('gr', cl(r2((K.gr || 0) + d * 0.02), 0, 0.45)), { v: K ? K.gr || 0 : null, lo: 0, hi: 0.45, step: 0.02, set: v => keySend('gr', v) }],
      ['CROP TOP', K ? pc(K.gt || 0) : '--', d => K && keySend('gt', cl(r2((K.gt || 0) + d * 0.02), 0, 0.45)), { v: K ? K.gt || 0 : null, lo: 0, hi: 0.45, step: 0.02, set: v => keySend('gt', v) }],
      ['CROP BOTTOM', K ? pc(K.gb || 0) : '--', d => K && keySend('gb', cl(r2((K.gb || 0) + d * 0.02), 0, 0.45)), { v: K ? K.gb || 0 : null, lo: 0, hi: 0.45, step: 0.02, set: v => keySend('gb', v) }],
    ];
    const cell = (c, x, y, w, h) => ctl(c, x, y, w, h);   // #640 sliders
    const prev = (x, y, w) => {
      const h2 = Math.round(w * 9 / 16); g.fillStyle = '#000'; g.fillRect(x, y, w, h2);
      const im = monOn && S.stuRun ? pvTex.image : null;
      if (im) { try { g.drawImage(im, x, y, w, h2); } catch {} }
      else { g.fillStyle = '#8c96a8'; g.font = '600 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(monOn ? 'waiting for DirroVJ' : 'PREVIEW shows the DirroVJ picture', x + w / 2, y + h2 / 2); g.textBaseline = 'alphabetic'; }
      g.strokeStyle = '#2a3142'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h2 - 1);
    };
    const info = !K ? 'DirroVJ is not linked: open it, connect, start its camera.' : 'AUTO KEY: point the DirroVJ camera at the EMPTY green screen. STRENGTH: higher cuts more green. SOFTNESS: the edge. SPILL: green off your skin. DOME MATCH: tints you to the dome picture. CROP: cuts stands and the room past the cloth. PREVIEW shows the result.';
    const text = (x, y, w, lh, max) => { g.textAlign = 'left'; g.font = '500 13px system-ui'; g.fillStyle = '#8c96a8'; wrapText(g, info, x, y, w, lh, max); };
    if (P) {
      const tw = (R - L - 8) / 2;
      toggles.forEach(([lb, on, act, dim], i) => btn(L + (i % 2) * (tw + 8), y0 + Math.floor(i / 2) * 50, tw, 44, lb, on, act, !!dim, 16));
      const y1 = y0 + 2 * 50 + 6;
      cells.forEach((c, i) => cell(c, L + (i % 2) * (tw + 8), y1 + Math.floor(i / 2) * 58, tw, 54));
      const yb = y1 + 4 * 58 + 12, pw = Math.round((R - L) * 0.42); prev(R - pw, yb, pw);
      text(L + 4, yb + 14, R - L - 8 - pw - 10, 18, Math.max(3, Math.floor((H - 10 - yb) / 18)));
    } else {
      const tw = (R - L - 18) / 4;
      toggles.forEach(([lb, on, act, dim], i) => btn(L + i * (tw + 6), y0, tw, 40, lb, on, act, !!dim, 15));
      const cw = (R - L - 24) / 4, y1 = y0 + 48;
      cells.forEach((c, i) => cell(c, L + (i % 4) * (cw + 8), y1 + Math.floor(i / 4) * 48, cw, 44));
      const pw = Math.min(210, Math.round((R - L) * 0.34)), yb = y1 + 2 * 48 + 8; prev(R - pw, yb, pw);
      text(L + 4, yb + 12, R - L - 8 - pw - 10, 16, Math.max(3, Math.floor((H - 10 - yb) / 16)));
    }
    return;
  }
  if (page === 'studio') {   // #380 S8 STUDIO: the S8 makes the TV picture and the Twitch stream; the Quest sends the scene with its matte and the sound
    const y0 = head('DIRROVJ', 'stream', streamer ? { label: P ? 'TV ▸' : 'DIRROTV ▸', on: false, act: () => setTools('tv') } : null), S = streamer;
    if (!S) { note('DirroVJ is run from the headset.', y0 + 20); return; }
    const U = S.stu, s8 = S.s8 && performance.now() - S.s8.at < 3500 ? S.s8 : null, gap = P ? 8 : 6, bh = P ? 54 : 30;
    const title = !U.on ? 'DirroVJ off: Twitch and the DirroTV screens go from the Quest' : !S.stuLink ? 'DirroVJ not linked' : !S.stuRun ? 'The DirroVJ page is too old: reload it' : s8 && s8.run ? 'DirroVJ running' : 'Waiting for DirroVJ…';   // #501 was S8 STUDIO
    g.textAlign = 'left'; g.font = `700 ${P ? 21 : 18}px system-ui`; g.fillStyle = s8 && s8.run ? '#7dff9a' : '#dfe6f2';
    fitText2(g, title, L + 2, y0 + 20, R - L - 4);
    const tw = s8 ? (s8.tw === 'live' ? `TWITCH LIVE ${((s8.kbps || 0) / 1000).toFixed(1)} Mb/s` : s8.tw === 'connecting' ? 'Twitch connecting' : 'Twitch off') : '';
    const sub = U.on && s8 ? `out ${s8.fps || 0} fps · Quest frames ${s8.qfps || 0} fps · ${s8.hold != null ? 'camera delay ' + s8.hold + ' ms' : 'camera inactive'} · ${tw}${s8.tv && s8.tv !== 'off' ? ' · DirroTV ' + (s8.tv === 'live' ? 'ON (from DirroVJ)' : 'waiting for the TV') : ''}${s8.note ? ' · ' + s8.note : ''}` : U.on ? (S.stuMsg || 'Open dirrovj.html (laptop) or the camera page (phone) and connect. LIVE DJ! / KEY! need the camera calibrated; WEBCAM does not.') : 'Turn DirroVJ on with the laptop or phone linked.';
    g.font = '500 14px system-ui'; g.fillStyle = '#8c96a8';
    const nl = wrapText(g, sub, L + 2, y0 + (P ? 40 : 36), R - L - 4, 18, P ? 3 : 2), y1 = y0 + (P ? 44 : 40) + Math.max(1, nl) * 18;
    const w3 = (R - L - 2 * gap) / 3, w4 = (R - L - 3 * gap) / 4, w5 = (R - L - 4 * gap) / 5, fs = P ? 18 : 15;
    btnGreen = !!(s8 && s8.run); btn(L, y1, w3, bh, U.on ? (s8 && s8.run ? 'DIRROVJ: ON AIR' : 'DIRROVJ: ON') : 'DIRROVJ: OFF', U.on, () => S.setStudio('on', !U.on), false, fs); btnGreen = false;   // #545 green once DirroVJ really makes the picture
    // #736 SOUND button gone (owner): the Quest's master mix always goes to DirroVJ; the laptop's VJ desk picks QUEST, LINE IN or none
    btn(L + w3 + gap, y1, w3, bh, dome.on ? 'DOME: ON' : 'DOME: OFF', !!dome.on, () => { S.setShowOpt('backdrop', dome.on ? 'none' : 'dome'); S._stuSync(); }, false, fs);
    {   // #545 RENDER as a two-way switch, the side doing the work in green (#504: LAPTOP needs a page that can draw SHOW; a phone falls back to the Quest)
      const lap = U.local && !!(s8 && s8.lr), hw = (w3 - 4) / 2, rx = L + 2 * (w3 + gap); btnGreen = true;
      btn(rx, y1, hw, bh, 'RENDER QUEST', !lap, U.local ? () => S.setStudio('local', false) : null, false, P ? 14 : 12);
      btn(rx + hw + 4, y1, hw, bh, 'RENDER LAPTOP', lap, !U.local ? () => S.setStudio('local', true) : null, false, P ? 14 : 12); btnGreen = false;
      if (U.local && !lap) { g.font = '600 11px system-ui'; g.fillStyle = '#ffd040'; g.textAlign = 'center'; g.fillText(s8 ? 'this page can\'t render' : 'waiting', rx + hw * 1.5 + 4, y1 + bh + (P ? 12 : 10)); }
    }
    let y2 = y1 + bh + gap;
    {   // #697 no ALLOW / DENY: the right code is enough. The code stays until NEW CODE (tap twice), which drops every linked laptop and phone
      const armed = spNewArm > 0 && performance.now() - spNewArm < 3000, bw = P ? 2 * w4 + gap : w4, lost = U.on && S.vjLost;
      g.font = `700 ${P ? 17 : 15}px system-ui`; g.fillStyle = lost ? '#ff6a6a' : '#dfe6f2'; g.textAlign = 'left';
      const codeT = lost ? 'DirroVJ silent for 10 s.' : `Code ${spectCode()}${settings.spect !== 'on' ? ' (link off in Settings)' : ''}`;
      if (P) { fitText2(g, codeT, L + 2, y2 + 18, R - L - 4); y2 += 28; }   // #743 portrait: the code on its own line, three buttons under it
      else fitText2(g, codeT, L + 2, y2 + bh * 0.62, R - L - bw - 2 * w4 - 3 * gap - 4);
      btn(R - bw - 2 * gap - 2 * w4, y2, w4, bh, P ? 'DESK' : 'DESK ▸', false, () => setTools('desk'), false, fs);   // #743 the VJ desk's live controls
      btn(R - bw - gap - w4, y2, w4, bh, P ? 'SCENES' : 'DIRROVERSE ▸', false, () => setTools('dverse'), false, fs);   // #735 the DirroVerse scenes on the laptop
      if (lost) btn(R - bw, y2, bw, bh, 'QUEST TAKES OVER', true, () => S.takeBack(), false, fs);
      else btn(R - bw, y2, bw, bh, armed ? 'TAP AGAIN: NEW CODE' : 'NEW CODE', armed, () => { if (armed) { spNewArm = 0; newSpectCode(); } else spNewArm = performance.now(); drawMixScreen(); }, false, fs);
      y2 += bh + gap;
    }
    const fs5 = P ? 16 : 15, y3 = y2;   // #769 the camera modes, KEY and LOW LIGHT live on DirroVJ (webcam / phone camera are laptop-only now)
    btn(L, y3, R - L, bh + 8, 'SHOWTIME! ▸  (camera and scene)', false, () => setTools('stream'), false, fs5 + 2);
    note('DirroVJ makes the Twitch and DirroTV picture from the SHOWTIME! shot. Webcam, phone camera, keying and low light are set on the DirroVJ laptop.', y3 + bh + 34);
    return;
  }
  if (page === 'holosms') {   // #435 HoloSMS from the audience: HOLO = on the phones' hologram scroller (6 at most), SINE = on the Quest's scroller, ✕ = delete
    const y0 = head('HOLOSMS', 'dirro'), d = dirro;
    if (!d) { note('Not on this device.', y0 + 24); return; }
    const per = P ? 9 : 3, rh = P ? 60 : 58, pages = Math.max(1, Math.ceil(d.sms.length / per)); smsPg = Math.min(smsPg, pages - 1);
    const bw = P ? 56 : 70, bx = R - 3 * bw - 12;
    if (!d.sms.length) note(d.on ? 'No messages yet. People type a HoloSMS on the Dirrogram page (140 characters, one every 3 minutes each); they come here first and reach no screen until you pick HOLO or SINE.' : 'DIRROGRAM is off: switch it on to receive messages.', y0 + 24);
    d.sms.slice(smsPg * per, smsPg * per + per).forEach((m, i) => {
      const y = y0 + 4 + i * rh, ago = Math.max(0, Math.round((Date.now() - m.at) / 60000));
      g.fillStyle = m.holo ? '#1d2a3c' : '#121722'; g.fillRect(L, y, R - L, rh - 6);
      g.fillStyle = '#8c96a8'; g.font = '600 11px system-ui'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(ago ? `${ago} min ago` : 'just now', L + 6, y + 13);
      g.fillStyle = '#ffffff'; g.font = '500 14px system-ui'; wrapText(g, m.t, L + 6, y + 29, bx - L - 14, 16, 2);
      btn(bx, y + 4, bw, rh - 14, 'TO HOLO', m.holo, () => d.smsHolo(m.id), false, 15);
      btn(bx + bw + 6, y + 4, bw, rh - 14, 'TO SCROLLER', m.sine, () => d.smsSine(m.id), false, 15);
      btn(bx + 2 * (bw + 6), y + 4, bw, rh - 14, '✕', false, () => d.smsDelete(m.id), false, 18);
    });
    const fy = y0 + 4 + per * rh + 2, fw = (R - L - 18) / 4;
    btn(L, fy, fw, 36, '◀', false, smsPg > 0 ? () => { smsPg--; drawMixScreen(); } : null, smsPg === 0, 18);
    g.fillStyle = '#dfe6f2'; g.font = '600 15px system-ui'; g.textAlign = 'center'; g.fillText(`${smsPg + 1} / ${pages}  ·  ${d.holo.length} on holo`, L + fw * 1.5 + 6, fy + 23);
    btn(L + 2 * (fw + 6), fy, fw, 36, '▶', false, smsPg < pages - 1 ? () => { smsPg++; drawMixScreen(); } : null, smsPg >= pages - 1, 18);
    btn(L + 3 * (fw + 6), fy, fw, 36, 'CLEAR HOLO', false, d.holo.length ? () => d.holoClear() : null, !d.holo.length, 14);
    return;
  }
  if (page === 'dirro') {   // #427 DIRROGRAM: on / off, the relay, the room and its QR (the audience scans it), status; #434 the phones' LED wall
    const y0 = head('DIRROGRAM', 'home'), d = dirro;
    if (!d) { note('Not on this device.', y0 + 24); return; }
    const W8 = d.wall, cyc = (arr, v, dir) => arr[(arr.indexOf(v) + dir + arr.length) % arr.length];
    // #463 the audience link as text (https://dirrodj.club/<ROOM>), centred, shrunk to fit
    const dirroLink = (x, y, w, fs) => { const t = fanUrl(); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#39e6ff'; let n = fs; g.font = `700 ${n}px system-ui`; while (n > 9 && g.measureText(t).width > w) g.font = `700 ${--n}px system-ui`; g.fillText(t, x + w / 2, y, w); };
    const acts = [[d.on ? 'DIRROGRAM: ON' : 'DIRROGRAM: OFF', d.on, () => d.setOn(!d.on)],
      ['RELAY…', false, () => openKbd('RELAY: EMPTY = RELAY.DIRRODJ.CLUB, OR A FULL ADDRESS', relayUrl(), false, 160, t => d.setRelay(t), 'dirro')],   // #431 the short form is enough
      ['NEW ROOM', false, () => { const now = performance.now(); if (now - dirroRoomT < 2500) { dirroRoomT = 0; d.newRoom(); toast('New room: the old QR no longer works', 2500); } else { dirroRoomT = now; toast('Tap NEW ROOM again: printed QR codes of the old room stop working', 2500); } }]];
    // stepper: − value +, the label small above the value
    const stp = (x, y, w, h, label, val, dn, up) => {
      btn(x, y, 40, h, '−', false, () => { dn(); drawMixScreen(); }); btn(x + w - 40, y, 40, h, '+', false, () => { up(); drawMixScreen(); });
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.fillText(label, x + w / 2, y + 14);
      g.fillStyle = '#fff'; g.font = '700 17px system-ui'; g.fillText(val, x + w / 2, y + h - 7);
    };
    // #438 MARK LEFT / RIGHT (as the crowd sees them): tap, then touch the light with the controller tip and pull the trigger; CLEAR takes two taps
    // #876 PUBLIC (phones on dirrodj.club/gram with no room join it), then the room points: the scan's ceiling corners are used
    // by AIM WITH ROOM on the phones; MARK ROOM L / R add two points by hand when the scan has none (was MARK BEACON, #438)
    const bcnRow = (x, y, w, h) => {
      const bw3 = (w - 18) / 4, mk = k => () => { dirroMark.want = k; dirroMark.t0 = performance.now(); dirroMark.prev = {}; toast(`Point the controller at a spot the crowd can see on the ${k === 'L' ? 'LEFT' : 'RIGHT'} (a ceiling corner or a light on a wall) and pull the trigger`, 4000); drawMixScreen(); };
      btn(x, y, bw3, h, d.pub ? 'PUBLIC: ON' : 'PUBLIC: OFF', d.pub, () => { d.setPublic(!d.pub); toast(d.pub ? 'PUBLIC: phones opening dirrodj.club/gram join this room' : 'PUBLIC off: only the QR / link joins', 3000); }, false, 13);
      btn(x + bw3 + 6, y, bw3, h, dirroMark.want === 'L' ? 'AIM LEFT…' : d.bcn.L ? 'ROOM L ✓' : 'MARK ROOM L', !!d.bcn.L || dirroMark.want === 'L', mk('L'), false, 13);
      btn(x + 2 * (bw3 + 6), y, bw3, h, dirroMark.want === 'R' ? 'AIM RIGHT…' : d.bcn.R ? 'ROOM R ✓' : 'MARK ROOM R', !!d.bcn.R || dirroMark.want === 'R', mk('R'), false, 13);
      btn(x + 3 * (bw3 + 6), y, bw3, h, 'CLEAR POINTS', false, d.bcn.L || d.bcn.R ? () => { const now = performance.now(); if (now - dirroRoomT < 2500) { dirroRoomT = 0; d.clearBeacons(); } else { dirroRoomT = now; toast('Tap CLEAR POINTS again', 2000); } } : null, !(d.bcn.L || d.bcn.R), 12);
    };
    const wallBtn = (x, y, w, h) => btn(x, y, w, h, 'CYCLOWALL: ' + WALL_LABEL[W8.src], W8.src !== 'follow', () => d.setWall('src', cyc(WALL_SRC, W8.src, 1)), false, 16);
    const steps = [
      ['CYCLOWALL GRID', W8.cols ? `${W8.cols} across` : 'OFF', () => d.setWall('cols', cyc(WALL_COLS, W8.cols, -1)), () => d.setWall('cols', cyc(WALL_COLS, W8.cols, 1))],
      ['CYCLOWALL DOT', `${Math.round(W8.fill * 100)} %`, () => d.setWall('fill', Math.max(0.4, Math.round((W8.fill - 0.05) * 100) / 100)), () => d.setWall('fill', Math.min(1, Math.round((W8.fill + 0.05) * 100) / 100))],
      ['CYCLOWALL GLOW', `${W8.glow.toFixed(1)}x`, () => d.setWall('glow', Math.max(0.5, Math.round((W8.glow - 0.1) * 10) / 10)), () => d.setWall('glow', Math.min(2, Math.round((W8.glow + 0.1) * 10) / 10))],
      ['TV FRAMES / S', String(W8.fps), () => d.setWall('fps', Math.max(1, W8.fps - 1)), () => d.setWall('fps', Math.min(6, W8.fps + 1))]];
    let ty, tx = L + 4, tw;
    if (P) {
      acts.forEach(([l, on, a], i) => btn(L, y0 + 6 + i * 56, R - L, 48, l, on, a, false, 21));
      let y = y0 + 6 + 3 * 56; wallBtn(L, y, R - L, 44); y += 52;
      steps.forEach(([l, v, dn, up], i) => stp(L + (i % 2) * ((R - L) / 2 + 3), y + Math.floor(i / 2) * 52, (R - L) / 2 - 3, 44, l, v, dn, up)); y += 2 * 52 + 6;
      btn(L, y, R - L, 40, `HOLOSMS (${d.sms.length})`, d.holo.length > 0, () => setTools('holosms'), false, 17); y += 46;   // #435
      bcnRow(L, y, R - L, 40); y += 46;   // #438
      ty = y + 14; tw = R - L - 8;
      dirroLink(L, ty + 62, R - L, 18); btn(L, ty + 72, R - L, 36, 'CREATE CARD', false, makeDirroCard, false, 17);   // #463 the link, then CREATE CARD below it
      const q = Math.min(R - L, H - (ty + 116) - 8); drawQr(g, fanUrl(), L + (R - L - q) / 2, ty + 116, q);
    } else {
      const q = 196, qx = R - q, lw = qx - L - 14, aw = (lw - 12) / 3, sw = (lw - 12) / 3;
      acts.forEach(([l, on, a], i) => btn(L + i * (aw + 6), y0 + 4, aw, 44, l, on, a, false, 17));
      wallBtn(L, y0 + 54, aw, 42);
      steps.forEach(([l, v, dn, up], i) => { const k = i + 1, x = L + (k % 3) * (sw + 6), y = y0 + 54 + Math.floor(k / 3) * 48; stp(x, y, sw, 42, l, v, dn, up); });
      drawQr(g, fanUrl(), qx, y0 + 2, q);
      dirroLink(qx, y0 + q + 15, q, 13); btn(qx, y0 + q + 20, q, 28, 'CREATE CARD', false, makeDirroCard, false, 14);   // #463 under the QR
      btn(L + 2 * (sw + 6), y0 + 54 + 48, sw, 42, `HOLOSMS (${d.sms.length})`, d.holo.length > 0, () => setTools('holosms'), false, 15);   // #435
      bcnRow(L, y0 + 54 + 2 * 48, lw, 36); ty = y0 + 54 + 2 * 48 + 36 + 18; tw = lw;   // #438
    }
    g.textAlign = 'left'; g.fillStyle = d.state === 'live' ? '#7dffa0' : '#dfe6f2'; g.font = '600 16px system-ui';
    g.fillText(d.status(), tx, ty, tw);
    g.fillStyle = '#8c96a8'; g.font = '500 14px system-ui';
    g.fillText(`Room ${roomKey()}  ·  relay ${relayUrl().replace(/^wss?:\/\//, '') || 'not set'}`, tx, ty + 19, tw);
    { const rs = roomState(), nc = rs ? rs.c.length : 0, ok = nc >= 2 || (d.bcn.L && d.bcn.R);   // #876
      g.fillText((nc ? `Room scan: ${nc} ceiling corner${nc > 1 ? 's' : ''}` : rs ? 'Room scan: walls, no corners' : 'No room scan') + (d.bcn.L || d.bcn.R ? ' · ' + d.beaconInfo().replace('Beacons', 'points') : '') + (ok ? ' · phones: AIM > AIM WITH ROOM' : ''), tx, ty + 38, tw); }
    // #463 the portrait help text (WALL on the phones: FOLLOW / AUTO / PICTURES / DIRROTV) was dropped: it was drawn over the QR
    return;
  }
  if (page === 'balls') {   // #761 BOUNCE BALLS: floor colours, ball height / size, the floor scroller (bounces on the beat)
    const y0 = head('BOUNCE BALLS', 'retro'), M = vd.mp, on = ledMode === 'meta', gv = k => M[k] != null ? M[k] : MP_DEF[k];
    const set = (k, v) => { M[k] = v; vdSave(); drawMixScreen(); };
    const editTxt = () => openKbd('FLOOR SCROLLER TEXT', scroller.text, true, 120, t => { t = cleanText(t, 120); if (t.trim()) { scroller.text = t; scroller.save(); } }, 'balls');
    const tg = [
      [on ? 'ON THE CYCLOWALL' : 'SHOW IT', on, () => { setLedMode('meta'); cycloWallOut(); drawMixScreen(); }],
      [`FLOOR: ${FLOOR_NAMES[gv('fc') | 0]} ⟳`, false, () => set('fc', ((gv('fc') | 0) + 1) % FLOOR_NAMES.length)],
      [gv('fs') ? 'FLOOR SCROLLER: ON' : 'FLOOR SCROLLER: OFF', !!gv('fs'), () => set('fs', !gv('fs'))],
      [`PATH: ${FS_PATTERNS[gv('fp') | 0]} ⟳`, false, () => set('fp', ((gv('fp') | 0) + 1) % FS_PATTERNS.length)],
      ['EDIT TEXT', false, editTxt],
      [`SKY: ${vd.mp.sky ? (vd.mp.sky.length > 14 ? vd.mp.sky.slice(0, 13) + '…' : vd.mp.sky) : 'STARS'} ⟳`, !!vd.mp.sky, nextBallSky]];   // #762
    const r2 = v => Math.round(v * 100) / 100, spd = gv('spd'), bh = gv('bh'), bs = gv('bs'), fh = gv('fh'), tsp = gv('tsp'), fz = gv('fz');
    const sl = [
      ['FLOOR SPEED', spd / 6, spd ? spd.toFixed(1) + ' tiles/s' : 'STOPPED', v => set('spd', Math.round(v * 60) / 10)],
      ['BALL HEIGHT', (bh - 0.2) / 1.3, Math.round(bh * 100) + ' %', v => set('bh', r2(0.2 + v * 1.3))],
      ['BALL SIZE', (bs - 0.5) / 1, Math.round(bs * 100) + ' %', v => set('bs', r2(0.5 + v))],
      ['SCROLL BOUNCE', fh / 1.5, fh ? fh.toFixed(2) + ' m' : 'NO BOUNCE', v => set('fh', r2(v * 1.5))],
      ['SCROLL SPEED', (tsp - 0.3) / 2.7, tsp.toFixed(1) + ' m/s', v => set('tsp', r2(0.3 + v * 2.7))],
      ['DISTANCE', (fz + 2) / 10, (fz > 0 ? '+' : '') + fz.toFixed(1) + ' m', v => set('fz', Math.round((v * 10 - 2) * 10) / 10)]];   // #764 + further away, - toward you
    const stp = (x, y, w, h) => {
      btn(x, y, 40, h, '−', false, () => set('n', Math.max(1, M.n - (M.n > 10 ? 2 : 1)))); btn(x + w - 40, y, 40, h, '+', false, () => set('n', Math.min(40, M.n + (M.n >= 10 ? 2 : 1))));
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.fillText('BALLS', x + w / 2, y + 14);
      g.fillStyle = '#fff'; g.font = '700 17px system-ui'; g.fillText(M.n + ' balls', x + w / 2, y + h - 7);
    };
    const info = 'The floor scroller uses the SCROLLER text (EDIT TEXT) and hops on the beat (music BPM or TAP); while it is on, the flat scroller strip hides.';
    if (P) {
      let y = y0 + 4; const hw = (R - L - 6) / 2;
      tg.forEach(([l, o, a], i) => btn(L + (i % 2) * (hw + 6), y + Math.floor(i / 2) * 50, hw, 44, l, o, a, false, 15)); y += 150;
      stp(L, y, hw, 44); tapB(L + hw + 6, y, hw, 44, 18); y += 52;
      sl.forEach(([l, v, t, f]) => { tSlider(g, L, y, R - L, 40, l, v, t, f, false, 120); y += 48; });
      pxSlider(L, y, R - L, 40); y += 48;
      note(info, y + 14);
    } else {
      const tw = (R - L - 30) / 6; tg.forEach(([l, o, a], i) => btn(L + i * (tw + 6), y0 + 4, tw, 42, l, o, a, false, 13));
      const hw = (R - L - 6) / 2; stp(L, y0 + 52, hw, 38); tapB(L + hw + 6, y0 + 52, hw, 38, 16);
      [...sl, null].forEach((e, i) => { const x = L + (i % 2) * (hw + 6), y = y0 + 94 + Math.floor(i / 2) * 36; if (e) tSlider(g, x, y, hw, 30, e[0], e[1], e[2], e[3], false, 120); else pxSlider(x, y, hw, 30); });   // #764 four rows, no note (it would run off the screen)
    }
    return;
  }
  if (page === 'retro') {   // #442 RETRO-SCENE: the effect-driven visuals, one tap each
    const y0 = head('RETRO-SCENE', 'wall'), cyc = (arr, v, dir) => arr[(arr.indexOf(v) + dir + arr.length) % arr.length];
    const tiles = [['MANDEL', ledMode === 'mandel', () => setLedMode('mandel')],
      ['VECTOR-DANCER ⁺¹', ledMode === 'vdancer', () => { setLedMode('vdancer'); setTools('vdancer'); }], ['BOUNCE BALLS ⁺¹', ledMode === 'meta', () => { setLedMode('meta'); cycloWallOut(); setTools('balls'); }]];
    const grabLbl = grab.on ? (grab.n < 0 ? 'CAMERA…' : `GRABBING ${Math.max(0, Math.ceil((LOOP.n - grab.n) / LOOP.fps))} s`) : 'GRAB LOOP' + (grab.loops.length ? ` (${grab.loops.length})` : '');
    const stp = (x, y, w, h) => {
      btn(x, y, 40, h, '−', false, () => { vd.mp.n = Math.max(1, vd.mp.n - (vd.mp.n > 10 ? 2 : 1)); vdSave(); drawMixScreen(); }); btn(x + w - 40, y, 40, h, '+', false, () => { vd.mp.n = Math.min(40, vd.mp.n + (vd.mp.n >= 10 ? 2 : 1)); vdSave(); drawMixScreen(); });
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.fillText('BOUNCE BALLS', x + w / 2, y + 14);
      g.fillStyle = '#fff'; g.font = '700 17px system-ui'; g.fillText(vd.mp.n + ' balls', x + w / 2, y + h - 7);
    };
    const spd = vd.mp.spd != null ? vd.mp.spd : 2, spdS = (x, y, w, h) => tSlider(g, x, y, w, h, 'FLOOR SPEED', spd / 6, spd ? spd.toFixed(1) + ' tiles/s' : 'STOPPED', v => { vd.mp.spd = Math.round(v * 60) / 10; vdSave(); drawMixScreen(); }, false, 120);   // #760 BOUNCE BALLS floor
    const info = 'VECTOR-DANCER: moire circles through a matte clip. BOUNCE BALLS: checked balls on a scrolling floor, on the beat (music BPM or TAP); its page has the floor scroller and sky. All go to the stream, DIRROTV and the phones.';   // #766 shorter (it ran off the screen)
    if (P) {
      const tw = (R - L - 6) / 2, th = 84;
      tiles.forEach(([l, on, a], i) => btn(L + (i % 2) * (tw + 6), y0 + 2 + Math.floor(i / 2) * (th + 6), tw, th, l, on, a, false, 19));
      let y = y0 + 2 + 2 * (th + 6) + 4;
      btn(L, y, R - L, 50, grabLbl, grab.on, grabLoop, false, 20); y += 58; stp(L, y, R - L, 44); y += 52;
      tapB(L, y, R - L, 50, 20); y += 58; pxSlider(L, y, R - L, 40); y += 48; spdS(L, y, R - L, 40); y += 48;
      note(info, y + 14);
    } else {
      const tw = (R - L - 12) / 3, th = 96;   // #763 three tiles (DANCER retired)
      tiles.forEach(([l, on, a], i) => btn(L + i * (tw + 6), y0 + 2, tw, th, l, on, a, false, 19));
      const aw = (R - L - 12) / 3;
      btn(L, y0 + 106, aw, 42, grabLbl, grab.on, grabLoop, false, 17); stp(L + aw + 6, y0 + 106, aw, 42); tapB(L + 2 * (aw + 6), y0 + 106, aw, 42);
      pxSlider(L, y0 + 154, R - L, 32); spdS(L, y0 + 192, R - L, 32);
      g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left'; wrapText(g, 'BOUNCE BALLS ▸ its own page: floor colours, the floor scroller and the sky picture.', L + 4, y0 + 240, R - L - 8, 16, 1);   // #766 one line fits
    }
    return;
  }
  if (page === 'vdancer') {   // #442 VECTOR-DANCER: rings through a matte; 6 matte slots, loaded from VISUALS > Video
    const y0 = head('VECTOR-DANCER', 'retro'), cyc = (arr, v, dir) => arr[(arr.indexOf(v) + dir + arr.length) % arr.length], rp = vd.rp, on = ledMode === 'vdancer';
    const sw = P ? (R - L - 6) / 2 : (R - L - 5 * 6) / 6, sh = P ? 44 : 48;
    for (let i = 0; i < VD_SLOTS; i++) {
      const x = P ? L + (i % 2) * (sw + 6) : L + i * (sw + 6), y = P ? y0 + 2 + Math.floor(i / 2) * (sh + 6) : y0 + 2;
      btn(x, y, sw, sh, vd.slots[i] ? `${i + 1}  ${vdLabel(i)}` : `${i + 1}  + LOAD`, on && vd.sel === i && !!vd.slots[i], () => vdSelect(i), !vd.slots[i], 15);
    }
    const ya = P ? y0 + 2 + 3 * (sh + 6) + 2 : y0 + 2 + sh + 6, h = 40, cw = (R - L - 18) / 4;
    const sel = vd.sel >= 0 ? vd.sel : Math.max(0, vd.slots.findIndex(x => !x));
    btn(L, ya, cw, h, vd.slots[sel] ? 'REPLACE…' : 'LOAD…', false, () => vdPickFor(sel), false, 16);
    btn(L + (cw + 6), ya, cw, h, vd.sel === 0 ? 'RESET 1' : 'CLEAR', false, vd.sel >= 0 && vd.slots[vd.sel] ? () => { vd.slots[vd.sel] = vd.sel === 0 ? '@builtin' : ''; if (vd.sel !== 0) vd.sel = -1; vdSave(); vd.cur = null; vdLoad(); drawMixScreen(); } : null, vd.sel < 0 || !vd.slots[vd.sel], 16);
    btn(L + 2 * (cw + 6), ya, cw, h, 'RINGS ONLY', on && vd.sel < 0, () => { vd.sel = -1; vdSave(); if (on) vdLoad(); else setLedMode('vdancer'); drawMixScreen(); }, false, 15);
    btn(L + 3 * (cw + 6), ya, cw, h, 'SWAP MATTE', !!rp.inv, () => { rp.inv = rp.inv ? 0 : 1; vdSave(); drawMixScreen(); }, false, 15);
    const yb = ya + h + 6, MV = ['OFF', 'PULSE', 'BOUNCE'], PL = ['ACID', 'NEON', 'MONO'];
    btn(L, yb, cw * 2 + 6, h, `CIRCLES: ${rp.n} SET${rp.n > 1 ? 'S' : ''}`, false, () => { rp.n = rp.n % 3 + 1; vdSave(); drawMixScreen(); }, false, 16);
    btn(L + 2 * (cw + 6), yb, cw, h, 'BEAT: ' + MV[rp.mv], rp.mv > 0, () => { rp.mv = (rp.mv + 1) % 3; vdSave(); drawMixScreen(); }, false, 15);
    btn(L + 3 * (cw + 6), yb, cw, h, PL[rp.pal], false, () => { rp.pal = (rp.pal + 1) % 3; vdSave(); drawMixScreen(); }, false, 16);
    const sw2 = P ? R - L : (R - L - 6) / 2, ys = yb + h + 6;
    tSlider(g, L, ys, sw2, 34, 'RING GAP', (rp.g - 1.5) / 6.5, `${rp.g.toFixed(1)} px`, v => { rp.g = Math.round((1.5 + v * 6.5) * 10) / 10; vdSave(); drawMixScreen(); });
    tSlider(g, P ? L : L + sw2 + 6, P ? ys + 40 : ys, sw2, 34, 'ZOOM', ((rp.z || 1) - 0.6) / 2.4, `${(rp.z || 1).toFixed(1)}x`, v => { rp.z = Math.round((0.6 + v * 2.4) * 10) / 10; vdSave(); drawMixScreen(); });
    g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left';
    wrapText(g, 'Slot 1 is the bundled matte. Tap an empty slot to pick a clip on the VISUALS > Video page (a white figure on black works best). PULSE: the rings run out on the beat. BOUNCE: the circles bounce.', L + 4, ys + (P ? 90 : 52), R - L - 8, 16, P ? 5 : 2);
    return;
  }
  if (page === 'wall') {   // #439 LED WALL: one tap a source. It drives the 3D wall, the stream's / DIRROTV's VIDEOWALL and the Dirrogram phones (FOLLOW)
    const y0 = head('CYCLOWALL', 'mixer'), d = dirro, LK = d ? d.wall : null, cyc = (arr, v, dir) => arr[(arr.indexOf(v) + dir + arr.length) % arr.length];
    const tiles = [   // #538 OFF ⟳ cycles (OFF + background visuals > DOME only > back ON); CLIPS and PICTURES gave way to VISUALS⁺¹ (the clips and pictures live there)
      [cycloState() === 'on' ? 'CYCLOWALL: ON' : 'CYCLOWALL: OFF', cycloState() === 'on', cycloOffCycle, false, true],   // #769 a plain switch
      ['VISUALS ⁺¹', false, () => { setTools(null); setVideoPage(true); }, false],
      ['MANDEL', ledMode === 'mandel', () => { setLedMode('mandel'); cycloWallOut(); drawMixScreen(); }, false],   // #758 a pick brings the wall out
      ['RETRO-SCENE', ledMode === 'retro' || ledMode === 'vdancer' || ledMode === 'meta', () => { if (!isFxMode(ledMode) || ledMode === 'mandel' || ledMode === 'retro') setLedMode('meta'); cycloWallOut(); setTools('retro'); }, false],
      ['PROGRAM', ledMode === 'program', () => { if (ledMode === 'program') restoreLed(ledLastVis, 'mandel'); else setLedMode('program'); cycloWallOut(); drawMixScreen(); }, !streamer]];   // #769 the wall shows what Twitch sees (blank inside its own shot)   // #538 on / off for the avatar camera only; the CYCLOWALL keeps running   // #731 LIVE removed
    const tile = (x, y, w, h, [label, on, act, dim, grn]) => {
      if (label !== 'RETRO-SCENE') { btnGreen = !!grn; btn(x, y, w, h, label, on, dim ? null : act, dim, P ? 19 : 17); btnGreen = false; return; }
      btn(x, y, w, h, '', on, act, false);
      const s = Math.min(h - 28, w - 16); if (retroIcon.complete && retroIcon.naturalWidth) g.drawImage(retroIcon, x + (w - s) / 2, y + 5, s, s);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : '#3a4252'; g.font = '800 13px system-ui'; g.fillText('RETRO-SCENE', x + w / 2, y + h - 12);
      g.font = '700 12px system-ui'; g.textAlign = 'right'; g.textBaseline = 'top'; g.fillText('+1', x + w - 4, y + 3); g.textBaseline = 'alphabetic';   // #442 opens the RETRO-SCENE page
    };
    const grabLbl = grab.on ? (grab.n < 0 ? 'CAMERA…' : `GRABBING ${Math.max(0, Math.ceil((LOOP.n - grab.n) / LOOP.fps))} s`) : 'GRAB LOOP' + (grab.loops.length ? ` (${grab.loops.length})` : '');
    const acts = [[grabLbl, grab.on, grabLoop, false], ['AUTO: ' + (ledFx.auto ? ledFx.auto + ' BARS' : 'OFF'), !!ledFx.auto, () => setWallAuto(cyc([0, 16, 32], ledFx.auto, 1)), false],
      [d ? 'PHONES: ' + WALL_LABEL[LK.src] : 'PHONES', !!d && LK.src === 'follow', d ? () => d.setWall('src', cyc(WALL_SRC, LK.src, 1)) : null, !d]];
    const stp = (x, y, w, h, label, val, dn, up) => {
      btn(x, y, 40, h, '−', false, () => { dn(); drawMixScreen(); }); btn(x + w - 40, y, 40, h, '+', false, () => { up(); drawMixScreen(); });
      g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.fillText(label, x + w / 2, y + 14);
      g.fillStyle = '#fff'; g.font = '700 17px system-ui'; g.fillText(val, x + w / 2, y + h - 7);
    };
    const steps = d ? [
      ['CYCLOWALL GRID', LK.cols ? `${LK.cols} across` : 'OFF', () => d.setWall('cols', cyc(WALL_COLS, LK.cols, -1)), () => d.setWall('cols', cyc(WALL_COLS, LK.cols, 1))],
      ['CYCLOWALL DOT', `${Math.round(LK.fill * 100)} %`, () => d.setWall('fill', Math.max(0.4, Math.round((LK.fill - 0.05) * 100) / 100)), () => d.setWall('fill', Math.min(1, Math.round((LK.fill + 0.05) * 100) / 100))],
      ['CYCLOWALL GLOW', `${LK.glow.toFixed(1)}x`, () => d.setWall('glow', Math.max(0.5, Math.round((LK.glow - 0.1) * 10) / 10)), () => d.setWall('glow', Math.min(2, Math.round((LK.glow + 0.1) * 10) / 10))]] : [];
    const info = `Showing ${LED_LABEL[ledMode].replace('CYCLOWALL ', '')}${ledMode === 'retro' && ledFx.s === 'loop' ? ' (loop)' : ''}. The same picture is the stream's and DIRROTV's CYCLOWALL / VIDEOWALL${d && d.on ? ', and the phones on FOLLOW' : ''}. PIXELS sets the picture size and the CYCLOWALL grid together (MANDEL keeps its own). TAP BPM: tap the beat in; a long press hands it back to the music.`;
    if (P) {
      const tw = (R - L - 6) / 2, th = 66;
      tiles.forEach((t, i) => tile(L + (i % 2) * (tw + 6), y0 + 2 + Math.floor(i / 2) * (th + 6), tw, th, t));
      let y = y0 + 2 + Math.ceil(tiles.length / 2) * (th + 6);   // #538 six tiles: GRAB LOOP and AUTO share the next row
      btn(L, y, tw, 54, acts[0][0], acts[0][1], acts[0][2], false, 20);
      const [al, ao, aa] = acts[1]; btn(L + tw + 6, y, tw, 54, al, ao, aa, false, 17); y += 60;
      btn(L, y, tw, 44, acts[2][0], acts[2][1], acts[2][2], acts[2][3], 16); tapB(L + tw + 6, y, tw, 44, 18); y += 52;
      steps.forEach(([l, v, dn, up]) => { stp(L, y, R - L, 40, l, v, dn, up); y += 46; });
      pxSlider(L, y, R - L, 38); y += 44;
      if (dome.on) { tSlider(g, L, y, R - L, 38, 'DOME TURN', dome.turn / 359, `${dome.turn}°`, v => setDomeTurn(v * 359)); y += 44; }   // #730
      note(info, y + 14); longHint(g, L + 2, H - 10);   // #771
    } else {
      const tw = (R - L - 6 * (tiles.length - 1)) / tiles.length, th = 80;   // #538 six tiles across
      tiles.forEach((t, i) => tile(L + i * (tw + 6), y0 + 2, tw, th, t));
      const aw = (R - L - 12) / 3, a4 = (R - L - 18) / 4;
      acts.forEach(([l, on, a, dim], i) => btn(L + i * (a4 + 6), y0 + 88, a4, 38, l, on, dim ? null : a, dim, 16)); tapB(L + 3 * (a4 + 6), y0 + 88, a4, 38, 16);
      steps.forEach(([l, v, dn, up], i) => stp(L + i * (aw + 6), y0 + 132, aw, 38, l, v, dn, up));
      pxSlider(L, y0 + 176, R - L, 32);
      if (dome.on) tSlider(g, L, y0 + 214, R - L, 32, 'DOME TURN', dome.turn / 359, `${dome.turn}°`, v => setDomeTurn(v * 359));   // #730 rotate the dome (DOME ONLY)
      else { g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left'; wrapText(g, info, L + 4, y0 + 226, R - L - 8 - 150, 16, 2); }
      longHint(g, R - 146, H - 8);   // #771
    }
    return;
  }
  if (page === 'tv') {   // #376 CLY3DTV: the venue screen (venue.html). The TV shows a 6-digit code, it is typed here; then switches, sound, status
    const y0 = head('DIRROTV', 'stream', streamer ? { label: P ? 'VJ ▸' : 'DIRROVJ ▸', on: false, act: () => setTools('studio') } : null), S = streamer;   // #380
    if (!S) { note('DIRROTV runs on the headset (not on the phone).', y0 + 20); return; }
    const st = S.tvState(), gap = 8, bh = P ? 56 : 40, T = S.tvSet;
    const title = { unpaired: 'No TV paired yet', pairing: 'Looking for the TV...', waiting: 'Paired, waiting for the TV', up: 'TV connected', off: 'TV is switched off' }[st];
    g.textAlign = 'left'; g.font = `700 ${P ? 22 : 20}px system-ui`; g.fillStyle = st === 'up' ? '#7dff9a' : '#dfe6f2'; g.fillText(title, L + 2, y0 + 22);
    g.font = '500 14px system-ui'; g.fillStyle = '#8c96a8';
    const sub = st === 'up' ? `${S.tvKbps ? (S.tvKbps / 1000).toFixed(1) + ' Mbit/s' : 'starting'}${S.tvFps ? ' · ' + S.tvFps + ' fps' : ''} · sound ${T.audio ? 'on' : 'off'}${S.live ? '' : ' · the shot runs off air for the screen'}` : (S.tvMsg || '');
    const nl = sub ? wrapText(g, sub, L + 2, y0 + 44, R - L - 4, 18, 2) : 0, yb = y0 + 48 + Math.max(1, nl) * 18 + 4;
    if (!P && (st === 'unpaired' || st === 'pairing')) {   // #378 landscape is 768 x 304: the keypad goes to the right, so PAIR is not pushed off the bottom
      const wl = 330, kx = L + wl + 16, kwid = R - kx, ready = tvDigits.length === 6 && st !== 'pairing';
      g.fillStyle = '#dfe6f2'; g.font = '500 14px system-ui';
      const n2 = wrapText(g, 'On the TV open ' + venueUrl() + ' (DirroTV). It shows a 6-digit code: type it on the keypad.', L + 2, yb + 14, wl - 4, 18, 2), yk = yb + n2 * 18 + 10, bwd = (wl - 30) / 6;
      for (let i = 0; i < 6; i++) {
        const x = L + i * (bwd + 6); g.fillStyle = '#10151f'; g.fillRect(x, yk, bwd, 38); g.strokeStyle = tvDigits[i] ? '#39a8ff' : '#2a3142'; g.lineWidth = 2; g.strokeRect(x + 1, yk + 1, bwd - 2, 36);
        if (tvDigits[i]) { g.fillStyle = '#ffffff'; g.font = '700 24px system-ui'; g.textAlign = 'center'; g.fillText(tvDigits[i], x + bwd / 2, yk + 27); }
      }
      g.textAlign = 'left';
      btn(L, yk + 38 + 8, wl, 44, st === 'pairing' ? 'LOOKING FOR THE TV...' : 'PAIR', ready,
        ready ? async () => { const ok = await S.tvPair(tvDigits); if (ok) tvDigits = ''; drawMixScreen(); } : null, !ready, 18);
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLEAR', '0', 'DEL'], kw = (kwid - 2 * gap) / 3, kh = Math.min(46, (H - 8 - (y0 + 4) - 3 * gap) / 4);
      keys.forEach((k, i) => btn(kx + (i % 3) * (kw + gap), y0 + 4 + Math.floor(i / 3) * (kh + gap), kw, kh, k, false,
        () => { if (k === 'DEL') tvDigits = tvDigits.slice(0, -1); else if (k === 'CLEAR') tvDigits = ''; else if (tvDigits.length < 6) tvDigits += k; drawMixScreen(); }, st === 'pairing', 17));
      return;
    }
    if (st === 'unpaired' || st === 'pairing') {
      g.fillStyle = '#dfe6f2'; g.font = '500 14px system-ui';
      const n2 = wrapText(g, 'On the TV open ' + venueUrl() + ' (DirroTV). It shows a 6-digit code: type it here.', L + 2, yb + 14, R - L - 4, 18, 2), yk = yb + n2 * 18 + 12;
      const bwd = Math.min(54, (R - L - 30) / 6), bx = L + ((R - L) - (6 * bwd + 30)) / 2;
      for (let i = 0; i < 6; i++) {
        const x = bx + i * (bwd + 6); g.fillStyle = '#10151f'; g.fillRect(x, yk, bwd, 44); g.strokeStyle = tvDigits[i] ? '#39a8ff' : '#2a3142'; g.lineWidth = 2; g.strokeRect(x + 1, yk + 1, bwd - 2, 42);
        if (tvDigits[i]) { g.fillStyle = '#ffffff'; g.font = '700 26px system-ui'; g.textAlign = 'center'; g.fillText(tvDigits[i], x + bwd / 2, yk + 31); }
      }
      g.textAlign = 'left';
      const keys = P ? ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLEAR', '0', 'DEL'] : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'DEL', 'CLEAR'], cols = P ? 3 : 6, kw = (R - L - (cols - 1) * gap) / cols, kh = P ? 54 : 36, ky = yk + 44 + 10;
      keys.forEach((k, i) => btn(L + (i % cols) * (kw + gap), ky + Math.floor(i / cols) * (kh + gap), kw, kh, k, false,
        () => { if (k === 'DEL') tvDigits = tvDigits.slice(0, -1); else if (k === 'CLEAR') tvDigits = ''; else if (tvDigits.length < 6) tvDigits += k; drawMixScreen(); }, st === 'pairing', P ? 20 : 16));
      const py = ky + Math.ceil(keys.length / cols) * (kh + gap);
      btn(L, py, R - L, P ? 56 : 40, st === 'pairing' ? 'LOOKING FOR THE TV...' : 'PAIR', tvDigits.length === 6 && st !== 'pairing',
        tvDigits.length === 6 && st !== 'pairing' ? async () => { const ok = await S.tvPair(tvDigits); if (ok) tvDigits = ''; drawMixScreen(); } : null, tvDigits.length !== 6 || st === 'pairing', P ? 20 : 17);
      return;
    }
    // paired: the switches
    const armed = tvForgetArm > 0 && performance.now() - tvForgetArm < 3000, n3 = P ? 1 : 3, bw3 = (R - L - (n3 - 1) * gap) / n3, row = i => ({ x: L + (P ? 0 : i) * (bw3 + gap), y: yb + 6 + (P ? i : 0) * (bh + gap) });
    [[T.on ? 'TV: ON' : 'TV: OFF', T.on, () => S.setTv('on', !T.on)],
     [T.audio ? 'SOUND TO TV: ON' : 'SOUND TO TV: OFF', T.audio, () => S.setTv('audio', !T.audio)],
     [armed ? 'TAP AGAIN TO FORGET' : 'FORGET TV', armed, () => { if (armed) { tvForgetArm = 0; S.tvForget(); } else tvForgetArm = performance.now(); drawMixScreen(); }]]
      .forEach(([lb, on, act], i) => { const p = row(i); btn(p.x, p.y, bw3, bh, lb, on, act, false, P ? 18 : 15); });
    note('The TV shows what goes to Twitch (SHOWTIME!, CARD...), or the same picture off air. It shows a small SOUND button only while SOUND TO TV is on: press OK on its remote once to unmute. If the TV is in the same room as the PA, switch the sound off (it would echo). TV OFF closes the link; the TV keeps waiting.', row(0).y + (P ? 3 * (bh + gap) : bh + gap) + 14);
    return;
  }
  if (page === 'pgrade') {   // #597 / #598 FRAME LOOK: IRON grade, HOLO look, BAMBOO roof (tabs at the top)
    const y0 = head('FRAME LOOK', 'portals'), PS = portals;
    if (!PS) { note('Portals run on the headset.', y0 + 20); return; }
    const sec = pgSec, secs = [['iron', 'IRON GRADE'], ['holo', `HOLO · ${PS.holoN}`], ['bamboo', 'BAMBOO']], tw3 = (R - L - 16) / 3;
    secs.forEach(([k, lb], i) => btn(L + i * (tw3 + 8), y0, tw3, 34, lb, sec === k, () => { pgSec = k; drawMixScreen(); }, false, 15));
    const f2 = (v, d = 2) => (v > 0 ? '+' : '') + v.toFixed(d), stp = (v, d, step, lo, hi) => clamp(Math.round((v + d * step) / step) * step, lo, hi);
    let cells = [], extra = [], help = '';
    if (sec === 'iron') {
      const G = PS.grade;
      cells = [['EXPOSURE', f2(G.ev) + ' EV', d => PS.setGrade('ev', stp(G.ev, d, 0.25, -3, 2)), { v: G.ev, lo: -3, hi: 2, step: 0.25, set: v => PS.setGrade('ev', v) }], ['CONTRAST', G.con.toFixed(2), d => PS.setGrade('con', stp(G.con, d, 0.05, 0.5, 1.6)), { v: G.con, lo: 0.5, hi: 1.6, step: 0.05, set: v => PS.setGrade('con', v) }],
        ['SATURATION', G.sat.toFixed(2), d => PS.setGrade('sat', stp(G.sat, d, 0.05, 0, 1.6)), { v: G.sat, lo: 0, hi: 1.6, step: 0.05, set: v => PS.setGrade('sat', v) }], ['WARMTH', f2(G.warm, 1), d => PS.setGrade('warm', stp(G.warm, d, 0.1, -1, 1)), { v: G.warm, lo: -1, hi: 1, step: 0.1, set: v => PS.setGrade('warm', v) }],
        ['TINT', f2(G.tint, 1), d => PS.setGrade('tint', stp(G.tint, d, 0.1, -1, 1)), { v: G.tint, lo: -1, hi: 1, step: 0.1, set: v => PS.setGrade('tint', v) }]];
      extra = [['RESET', false, () => PS.setGrade('reset')]];
      help = 'Grade for IRON and BAMBOO frames, after lighting. Next to a frame in Passthrough, match the real wall: EXPOSURE, then WARMTH (yellow / blue) and TINT (green / magenta), then SATURATION and CONTRAST.';
    } else if (sec === 'holo') {
      const H = PS.holo;
      cells = [['COLOUR', H.col.toUpperCase(), d => { const i = HOLO_ORDER.indexOf(H.col); PS.setHolo('col', HOLO_ORDER[(i + d + HOLO_ORDER.length) % HOLO_ORDER.length]); }, 'cycle'],
        ['INTENSITY', H.int.toFixed(1), d => PS.setHolo('int', stp(H.int, d, 0.1, 0.1, 2)), { v: H.int, lo: 0.1, hi: 2, step: 0.1, set: v => PS.setHolo('int', v) }], ['GLASS', H.glass.toFixed(1), d => PS.setHolo('glass', stp(H.glass, d, 0.1, 0, 2)), { v: H.glass, lo: 0, hi: 2, step: 0.1, set: v => PS.setHolo('glass', v) }],
        ['SCANLINES', H.scan.toFixed(1), d => PS.setHolo('scan', stp(H.scan, d, 0.1, 0, 1)), { v: H.scan, lo: 0, hi: 1, step: 0.1, set: v => PS.setHolo('scan', v) }], ['GLITCH', H.glitch.toFixed(1), d => PS.setHolo('glitch', stp(H.glitch, d, 0.1, 0, 2)), { v: H.glitch, lo: 0, hi: 2, step: 0.1, set: v => PS.setHolo('glitch', v) }]];
      extra = [[H.beat ? 'BEAT: ON' : 'BEAT', H.beat, () => PS.setHolo('beat', !H.beat)], ['RESET', false, () => PS.setHolo('reset')]];
      help = 'HOLO frames (PORTALS SETUP > STYLE): a glowing scan edge with streaks, and a faint glass over the real view (GLASS 0 = edge only). GLITCH bands jump the edge, never the real picture; BEAT = on the beat.';
    } else {
      const B = PS.bamboo;
      cells = [['SLAT GAP', Math.round(B.gap * 100) + ' cm', d => PS.setBamboo('gap', stp(B.gap, d, 0.01, 0.01, 0.4)), { v: B.gap, lo: 0.01, hi: 0.4, step: 0.01, set: v => PS.setBamboo('gap', v) }], ['CLEARING', Math.round(B.clear * 100) + '%', d => PS.setBamboo('clear', stp(B.clear, d, 0.05, 0, 1)), { v: B.clear, lo: 0, hi: 1, step: 0.05, set: v => PS.setBamboo('clear', v) }],
        ['DIRECTION', B.dir === 'y' ? 'ALONG HEIGHT' : 'ALONG WIDTH', () => PS.setBamboo('dir', B.dir === 'y' ? 'x' : 'y'), 'cycle'],
        ['SLATS', B.kind === 'wood' ? 'WOOD' : 'BAMBOO', () => PS.setBamboo('kind', B.kind === 'wood' ? 'bamboo' : 'wood'), 'cycle']];   // #598 round bamboo or flat boards
      extra = [['RESET', false, () => PS.setBamboo('reset')]];
      help = 'BAMBOO frames (STYLE): edge poles / beams and one layer of round bamboo or flat WOOD boards. CLEARING pushes the slats to the edges so the middle opens onto the DOME (use a PANO type on the ceiling). Graded by IRON GRADE.';
    }
    const cols = P ? 2 : 3, cw = (R - L - (cols - 1) * 8) / cols, ch = P ? 56 : 50, yc = y0 + 44;
    cells.forEach((c, i) => ctl(c, L + (i % cols) * (cw + 8), yc + Math.floor(i / cols) * (ch + 6), cw, ch));   // #640 sliders
    { const i = cells.length, x = L + (i % cols) * (cw + 8), y = yc + Math.floor(i / cols) * (ch + 6) + 15, ew = (cw - 6 * (extra.length - 1)) / extra.length;
      extra.forEach(([lb, on, act], j) => btn(x + j * (ew + 6), y, ew, ch - 15, lb, on, () => { act(); drawMixScreen(); })); }
    const yt = yc + Math.ceil((cells.length + 1) / cols) * (ch + 6) + 12;
    g.textAlign = 'left'; g.fillStyle = PS.on ? '#8c96a8' : '#f1b650'; g.font = `500 ${P ? 14 : 13}px system-ui`;
    wrapText(g, (PS.on ? '' : 'PORTALS are off: turn them on to see the frames. ') + help, L + 2, yt, R - L - 4, P ? 19 : 17, 4);
    return;
  }
  if (page === 'night') {   // #612 / #626 NIGHT LOOK: moonlight through the PANO openings, glow, eaves, posts (grade, stripes, beams, presets removed)
    const y0 = head('NIGHT LOOK', 'portals'), N = night;
    if (!N) { note('Night look runs on the headset.', y0 + 20); return; }
    const S = N.S, redraw = () => drawMixScreen(), B = portals.bamboo;
    const tg = [
      [S.on ? 'NIGHT: ON' : 'NIGHT', S.on, () => N.set('on', !S.on)], ['MOON LIGHT', S.moon, () => N.set('moon', !S.moon)], ['GLOW', S.glow, () => N.set('glow', !S.glow)],
      ['THATCH EAVES', !!B.eaves, () => portals.setBamboo('eaves', !B.eaves)], ['CORNER POSTS', !!B.posts, () => portals.setBamboo('posts', !B.posts)], ['ROOM MESH', S.mesh, () => N.set('mesh', !S.mesh)]];
    const tc = P ? 2 : 6, tw = (R - L - (tc - 1) * 6) / tc, th = P ? 42 : 34, ty = y0;
    tg.forEach(([lb, on, act], i) => btn(L + (i % tc) * (tw + 6), ty + Math.floor(i / tc) * (th + 6), tw, th, lb, on, () => { act(); redraw(); }, false, P ? 15 : 13));
    const st = (k, d, step, lo, hi) => N.set(k, clamp(Math.round((S[k] + d * step) / step) * step, lo, hi));
    const pa = B.postAdj || 0;
    const cells = [
      ['EDGE SOFTNESS', ['SHARP', 'SOFT', 'VERY SOFT'][S.soft] || 'SOFT', d => st('soft', d, 1, 0, 2), { v: S.soft, lo: 0, hi: 2, step: 1, set: v => N.set('soft', v) }], ['KEEP CLEAR', S.clear.toFixed(1) + ' m', d => st('clear', d, 0.1, 0, 2), { v: S.clear, lo: 0, hi: 2, step: 0.1, set: v => N.set('clear', v) }],
      ['LIGHT FROM', S.src === 'dome' ? 'DOME MOON' : 'OVERHEAD', () => N.set('src', S.src === 'dome' ? 'top' : 'dome'), 'cycle'],
      ['GLOW FROM', S.gdir + '°', d => N.set('gdir', (S.gdir + d * 45 + 360) % 360), { v: S.gdir, lo: 0, hi: 315, step: 45, set: v => N.set('gdir', v) }], ['GLOW STRENGTH', Math.round(S.gstr * 100) + '%', d => st('gstr', d, 0.05, 0, 1.5), { v: S.gstr, lo: 0, hi: 1.5, step: 0.05, set: v => N.set('gstr', v) }],
      ['POST LENGTH', Math.abs(pa) < 0.005 ? 'TO FLOOR' : (pa > 0 ? '+' : '') + Math.round(pa * 100) + ' cm', d => portals.setBamboo('postAdj', clamp(Math.round(((B.postAdj || 0) + d * 0.05) * 100) / 100, -2, 1)), { v: pa, lo: -2, hi: 1, step: 0.05, set: v => portals.setBamboo('postAdj', v) }]];   // #626
    const cc = P ? 2 : 3, cw = (R - L - (cc - 1) * 8) / cc, ch = P ? 50 : 42, cy = ty + Math.ceil(tg.length / tc) * (th + 6) + 2;
    cells.forEach((c, i) => ctl(c, L + (i % cc) * (cw + 8), cy + Math.floor(i / cc) * (ch + 4), cw, ch, { lf: 11 }));   // #640 sliders
    const sy = cy + Math.ceil(cells.length / cc) * (ch + 4) + 4, sw = P ? R - L : (R - L - 8) / 2, sh = P ? 40 : 34;
    const swatch = (x, y, h, hue, sat) => { g.fillStyle = `hsl(${hue}, ${Math.round(sat * 100)}%, 50%)`; g.fillRect(x, y + 6, 36, h - 12); };
    tSlider(g, L, sy, sw - 44, sh, 'MOON HUE', S.hue / 359, S.hue + '°', v => { N.set('hue', Math.round(v * 359)); }, false, 96); swatch(L + sw - 40, sy, sh, S.hue, S.sat);
    const gx = P ? L : L + sw + 8, gy = P ? sy + sh + 6 : sy;
    tSlider(g, gx, gy, sw - 44, sh, 'GLOW HUE', S.ghue / 359, S.ghue + '°', v => { N.set('ghue', Math.round(v * 359)); }, false, 96); swatch(gx + sw - 40, gy, sh, S.ghue, 0.85);
    const yt = (P ? gy : sy) + sh + 16;
    g.textAlign = 'left'; g.font = `500 ${P ? 13 : 12}px system-ui`; g.fillStyle = S.on ? '#7fd88f' : '#8c96a8';
    const surf = !S.mesh ? 'ROOM MESH off: floor + shell' : N.hasMesh ? `room mesh ${Math.round(N.meshTris).toLocaleString()} tris` : 'no room mesh yet: floor + shell';
    g.fillText(`${S.on ? 'On' : 'Off'} · ${surf} · moon ${S.src !== 'dome' ? 'overhead' : dome.on && skybox.tex ? 'from the dome' : 'needs DOME on'} · light comes in through PANO frames`, L + 2, yt);
    return;
  }
  if (page === 'rooms') {   // #626 ROOMS: ROOM HERE, and five saved rooms (portals + frames + eaves / posts, night look, dome + sky, FX, movie props)
    const y0 = head('ROOMS', 'portals'), now = performance.now();
    const trayW = P ? 120 : 170, isTray = cases.caseA && cases.caseA.H <= 0.15;
    btn(L, y0, R - L - trayW - 8, P ? 60 : 40, now - roomHereArm < 3000 ? 'TAP AGAIN: ROOM HERE' : (P ? 'ROOM HERE' : 'ROOM HERE  ·  flight case in front of you'), now - roomHereArm < 3000, roomHereTap, false, P ? 16 : 15);
    btn(R - trayW, y0, trayW, P ? 60 : 40, isTray ? 'CASE: TRAY' : 'CASE: FULL', isTray, caseTrayToggle, false, P ? 15 : 15);   // #627
    const list = roomsList(), ry = y0 + (P ? 70 : 46), rh = P ? 56 : 33, bw = P ? 74 : 92;
    for (let i = 0; i < 5; i++) {
      const r = list[i], y = ry + i * (rh + 4), saveArm = roomArm.k === 'save' + i && now - roomArm.t < 3000, loadArm = roomArm.k === 'load' + i && now - roomArm.t < 3000;
      g.fillStyle = '#121a2a'; g.fillRect(L, y, R - L - 2 * bw - 12, rh);
      g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = r ? '#dfe6f2' : '#56627a'; g.font = `700 ${P ? 15 : 14}px system-ui`;
      g.fillText(`ROOM ${i + 1}`, L + 10, y + rh / 2 - (r ? 7 : 0));
      if (r) { g.font = `500 ${P ? 12 : 11}px system-ui`; g.fillStyle = '#8c96a8'; fitText2(g, r.info || '', L + 10, y + rh / 2 + 9, R - L - 2 * bw - 32); }
      else { g.font = '500 12px system-ui'; g.fillStyle = '#56627a'; g.fillText('empty', L + 90, y + rh / 2); }
      g.textBaseline = 'alphabetic';
      btn(R - 2 * bw - 6, y, bw, rh, saveArm ? 'TAP AGAIN' : 'SAVE', saveArm, () => roomSlotTap('save', i), false, 14);
      btn(R - bw, y, bw, rh, loadArm ? 'TAP AGAIN' : 'LOAD', loadArm, r ? () => roomSlotTap('load', i) : null, !r, 14);
    }
    const yt = ry + 5 * (rh + 4) + 14;
    if (!P) return;   // landscape: no room for the help text
    g.textAlign = 'left'; g.font = `500 ${P ? 13 : 12}px system-ui`; g.fillStyle = '#8c96a8';
    wrapText(g, 'SAVE keeps this room\'s portals (place, size, type, style, locks), roof and eaves / posts, frame looks, night look, dome, sky, FX and movie props, all relative to the gear. LOAD restores them and restarts the app (enter the headset again), then press ROOM HERE where you stand.', L + 2, yt, R - L - 4, P ? 18 : 16, 3);
    return;
  }
  if (page === 'portals') {   // #346 PORTALS SETUP: the real-world windows, the wall they cut, the sky dome behind it
    const y0 = head(P ? 'PORTALS' : 'PORTALS SETUP', 'vj'), WL = facetWall, PS = portals;
    if (!WL || !PS) { note('Portals run on the headset (not on the phone).', y0 + 20); return; }
    const defArm = performance.now() - portalDefArm < 3000;
    const toggles = [
      [PS.on ? 'PORTALS: ON' : 'PORTALS', PS.on, portalsTap],
      [WL.on ? 'CYCLOWALL: ON' : 'CYCLOWALL', WL.on, wallTap],
      [WL.mode === 'screen' ? 'SCREEN ⟳' : 'FRACTAL ⟳', false, () => { WL.toggleMode(); drawMixScreen(); }],   // #755 ⟳: it steps SCREEN / FRACTAL
      [WL.beat ? 'BEAT: ON' : 'BEAT', WL.beat, () => { WL.setBeat(!WL.beat); drawMixScreen(); }],
      [dome.on ? 'DOME: ON' : 'DOME', dome.on, () => setDome(!dome.on)],
      [settings.domeLight !== false ? 'DOME LIGHT: ON' : 'DOME LIGHT', settings.domeLight !== false, () => { settings.domeLight = settings.domeLight === false; saveSettings(); domeLightTick(); toast(settings.domeLight ? 'DOME LIGHT: the dome\'s sky lights the gear and frames' : 'DOME LIGHT off: Settings > Lighting', 2200); drawMixScreen(); }],   // #611
      [settings.dome3d ? 'DOME 3D' : 'DOME 2D', !!settings.dome3d, () => { settings.dome3d = !settings.dome3d; saveSettings(); skybox.set3D(settings.dome3d); toast(settings.dome3d ? 'DOME 3D: a stereo panorama (over-under / side-by-side) shows in stereo in the headset' : 'DOME 2D: one picture for both eyes (a stereo panorama shows its left eye)', 3000); drawMixScreen(); }],   // #756
      [`SCREEN: ${({ cyclo: 'CYCLOWALL', image: 'IMAGE', video: 'VIDEO' })[PS.scrSrc.src] || 'CYCLOWALL'} ⟳`, PS.screenN > 0, pScrStep],   // #589 the one feed every SCREEN frame shows
      [settings.roomSnap !== false ? 'ROOM SNAP: ON' : 'ROOM SNAP: OFF', settings.roomSnap !== false, roomSnapToggle],   // #598 owner: snap can be switched off
      ['FRAME LOOK ›', JSON.stringify(PS.grade) !== JSON.stringify(GRADE0), () => setTools('pgrade')],
      ['NIGHT LOOK ›', !!(night && night.S.on), () => setTools('night')],
      [PS.anyUnlocked ? 'LOCK ALL' : 'UNLOCK ALL', !PS.anyUnlocked, () => { const on = PS.anyUnlocked; PS.lockAll(on); toast(on ? 'All portal frames LOCKED (the laser and hands can\'t move them)' : 'All portal frames open', 2200); drawMixScreen(); }],   // #626
      ['ROOMS ›', false, () => setTools('rooms')],   // #626   // #612   // #597 colour-match the frames to the room   // #592 FRAME on the ceiling
      [defArm ? 'TAP AGAIN' : 'DEFAULTS', defArm, portalDefaults],
    ];
    const wl = k => ({ v: WL.val(k), lo: WALL_LIM[k][0], hi: WALL_LIM[k][1], step: WALL_LIM[k][2], set: v => WL.set(k, v) });   // #640 sliders
    const rainSet = v => { PS.setRain(RAIN_ORDER[v]); if (PS.rain !== 'off' && !PS.revN && !(facetWall && facetWall.on)) toast('GLASS RAIN shows on the CYCLOWALL glass and on PANO frames', 2600); };   // #703
    const cells = [
      ['PORTALS', `${PS.n}`, null, { v: PS.n, lo: 1, hi: MAX_PORTALS, step: 1, set: v => { PS.setCount(v); if (!PS.on) PS.setOn(true); } }],
      ['WRAP', `${WL.val('arc')}°`, null, wl('arc')],
      ['HEIGHT', `${WL.val('h').toFixed(2)} m`, null, wl('h')],
      ['DISTANCE', `${WL.val('r').toFixed(2)} m`, null, wl('r')],
      ['DOME SIZE', `${dome.r} m`, null, { v: dome.r, lo: 3, hi: 20, step: 1, set: setDomeSize }],
      ['DOME EXPOSURE', `${dome.ev > 0 ? '+' : ''}${dome.ev.toFixed(2)} EV`, null, { v: dome.ev, lo: -3, hi: 1, step: 0.25, set: setDomeEv }],   // #404 tame blown-out panos
      ['DOME GAMMA', dome.gam.toFixed(2), null, { v: dome.gam, lo: 0.5, hi: 2, step: 0.05, set: setDomeGam }],   // #638 (was #629 DOME CONTRAST)
      ['DOME SHARP', `${Math.round(dome.sharp * 100)}%`, null, { v: dome.sharp, lo: 0, hi: 1, step: 0.05, set: setDomeSharp }],   // Gemini_NEON #853 CAS sharpen
      ['GLASS RAIN', PS.rain.toUpperCase(), null, { v: Math.max(0, RAIN_ORDER.indexOf(PS.rain)), lo: 0, hi: RAIN_ORDER.length - 1, step: 1, set: rainSet }],   // #639 rain / mist on every PANO frame's glass
      ['FRACTAL SPEED', `${WL.val('speed')}x`, null, wl('speed')],
      ['COLOUR CYCLE', `${WL.val('cycle')}x`, null, wl('cycle')],
      ['FRAME', `${PS.edit + 1} of ${PS.n}`, null, { v: PS.edit + 1, lo: 1, hi: PS.n, step: 1, set: v => PS.setEdit(v - 1), dim: PS.n < 2 }],   // #586 which frame TYPE sets (it blinks white)
      [`TYPE · ${TYPE_HINT[typeOf(PS.kindOf(PS.edit))]}`, TYPE_LABEL[typeOf(PS.kindOf(PS.edit))], d => { const k = PS.kindOf(PS.edit), t = TYPES[(TYPES.indexOf(typeOf(k)) + d + 4) % 4]; PS.setKind(PS.edit, kindOfTS(t, shapeKey(k))); if (t === 'p' && !dome.on) setDome(true); }, 'cycle'],   // #771 HOLE / WINDOW / FRAME / SCREEN
      ['SHAPE', SHAPE_LABEL[SHAPE_OF(PS.kindOf(PS.edit))], d => { const k = PS.kindOf(PS.edit), t = typeOf(k), L = shapesFor(t), i = L.indexOf(shapeKey(k)); PS.setKind(PS.edit, kindOfTS(t, L[(i + d + L.length) % L.length])); }, 'cycle'],   // #585 doorway / #586 PANO frames
      ['TRIM LIGHT', PS.glow.toUpperCase(), d => PS.stepGlow(d), 'cycle'],
      ['LOCK', PS.list[PS.edit] && PS.list[PS.edit].locked ? 'LOCKED' : 'OPEN', () => { PS.toggleLock(PS.edit); }, 'cycle'],   // #626 FRAME's padlock
      ['STYLE', PS.styleOf(PS.edit).toUpperCase(), d => { const o = ['iron', 'holo', 'bamboo'], i = o.indexOf(PS.styleOf(PS.edit)); PS.setStyle(PS.edit, o[(i + d + 3) % 3]); }, 'cycle'],   // #598 FRAME's style: IRON / HOLO / BAMBOO
      ['DOME TURN', `${dome.turn}°`, null, { v: dome.turn, lo: 0, hi: 355, step: 5, set: setDomeTurn, dim: !dome.on }],   // #389 / #640 a slider in both orientations
    ];
    const cell = (c, x, y, w, h) => ctl(c, x, y, w, h);   // #640
    const warn = dome.on && !skybox.tex ? 'DOME: loading the spaceship interior. Your own: VISUALS > PANO, tap a panorama.' : PS.revN && !dome.on ? 'WINDOW frames show the DOME: turn DOME on.' : PS.screenN && PS.scrSrc.src === 'video' ? 'A SCREEN playing its own video is a second video decoding: switch it to IMAGE or CYCLOWALL if the mix ever stutters.' : '';   // #771
    const help = 'B laser: aim + GRIP = move / turn with the hand (stick = distance), aim + TRIGGER = resize. With ROOM SNAP on, a frame near a scanned wall or ceiling snaps flat onto it. For a skylight, carry a frame (not a doorway) up to the ceiling and set its TYPE to PANO. PANO frames show the DOME sky.';
    const helpP = 'B laser: GRIP = move, TRIGGER = resize. HOLE: the real room through the dome. WINDOW: the dome through it. FRAME: only the frame. SCREEN: a picture.';   // #771   // #585 portrait: short
    const text = (x, y, w, lh, max, fs, hp) => {
      g.textAlign = 'left'; g.font = `500 ${fs}px system-ui`; let n = 0;
      if (warn) { g.fillStyle = '#f1b650'; n = wrapText(g, warn, x, y, w, lh, 2); }
      g.fillStyle = '#8c96a8'; wrapText(g, hp || help, x, y + n * lh, w, lh, max - n);
    };
    if (P) {
      const tw = (R - L - 8) / 2;
      // #639 13 toggles + 17 cells no longer fit 768 px (STYLE / DOME TURN had already slipped off the bottom): toggles go
      // three across, cell rows shrink to fit (54 px max), the help gets whatever lines are left
      const TC = toggles.length > 10 ? 3 : 2, tw3 = (R - L - 8 * (TC - 1)) / TC, tr = toggles.length > 10 ? 46 : 52;
      toggles.forEach(([lb, on, act], i) => btn(L + (i % TC) * (tw3 + 8), y0 + Math.floor(i / TC) * tr, tw3, tr - 6, lb, on, act, false, TC > 2 ? 14 : 17));
      const y1 = y0 + Math.ceil(toggles.length / TC) * tr + 6;   // #589 7 toggles
      const cellsP = cells;   // #640 DOME TURN is now in cells (a slider)
      const rows = Math.ceil(cellsP.length / 2), rh = Math.min(54, Math.floor((H - y1 - 40) / rows));
      cellsP.forEach((c, i) => cell(c, L + (i % 2) * (tw + 8), y1 + Math.floor(i / 2) * rh, tw, rh - 4));   // #585 rows of 54 px (#639 fewer if needed)
      const ty = y1 + rows * rh + 16; text(L + 4, ty, R - L - 8, 18, Math.max(1, Math.min(3, Math.floor((H - ty) / 18) + 1)), 14, helpP);   // #598
    } else {
      const per = Math.ceil(toggles.length / 2), tw = (R - L - 6 * (per - 1)) / per;   // #626 two rows
      toggles.forEach(([lb, on, act], i) => btn(L + (i % per) * (tw + 6), y0 + Math.floor(i / per) * 38, tw, 34, lb, on, act, false, 13));
      const NC = 6, cw = (R - L - 8 * (NC - 1)) / NC, y1 = y0 + 78;   // #629 six across (DOME CONTRAST added; #638 now DOME GAMMA), the TURN slider in the slot after the last cell
      cells.forEach((c, i) => cell(c, L + (i % NC) * (cw + 8), y1 + Math.floor(i / NC) * 48, cw, 44));
      text(L + 2, y1 + 3 * 48 + 10, R - L - 4, 14, 1, 11);   // #626 one line under the taller toggle block
    }
    return;
  }
  if (page === 'streamfit') {   // #333 line the gear up with the headset camera picture (HEADSET CAM source)
    const y0 = head(P ? 'CAM FIT' : 'CAM FIT · HEADSET CAM', 'vj'), S = streamer; if (!S) return;
    const F = S.fit, run = S.running && S.source === 'headset' && (S.testing || F.gear);
    const pw = P ? R - L : 228, ph = Math.round(pw * (S.canvas.height / S.canvas.width || 0.75));
    g.fillStyle = '#000'; g.fillRect(L, y0, pw, ph);
    if (run && S.mrFrames) g.drawImage(S.canvas, L, y0, pw, ph);
    else { g.fillStyle = '#8c96a8'; g.font = '600 15px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(S.source !== 'headset' ? 'Pick HEADSET CAM on TWITCH' : !F.gear ? 'GEAR OFF: raw camera' : 'Press TEST to see it', L + pw / 2, y0 + ph / 2); g.textBaseline = 'alphabetic'; }
    if (camCal.on) {   // #415 the crosshair to put the controller tip on
      const t = camCal.T[Math.min(camCal.k, camCal.T.length - 1)], cx = L + t[0] * pw, cy = y0 + t[1] * ph;
      g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 16, cy); g.lineTo(cx + 16, cy); g.moveTo(cx, cy - 16); g.lineTo(cx, cy + 16); g.stroke();
      g.strokeStyle = '#ff3030'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 16, cy); g.lineTo(cx + 16, cy); g.moveTo(cx, cy - 16); g.lineTo(cx, cy + 16); g.stroke();
      g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.65)'; g.fillRect(L, y0, 110, 22); g.fillStyle = '#ff5050'; g.font = '700 14px system-ui'; g.textAlign = 'left'; g.fillText(`${camCal.k + 1}/${camCal.T.length}  ${t[2] === 'near' ? 'CLOSE' : 'ARM OUT'}`, L + 6, y0 + 16);
    }
    if (run && S.mrFrames && !camCal.on) VP_HIT.push({ x: L, y: y0, w: pw, h: ph, drag: true, act: (px, py) => {   // #745 NUDGE: drag the gear onto your hands (turn / tilt)
      if (!fitNudge) fitNudge = { x: px, y: py, turn: F.turn, tilt: F.tilt };
      const vf = 2 * Math.atan(Math.tan(F.hfov * Math.PI / 360) / ((S.canvas.width / S.canvas.height) || 4 / 3)) * 180 / Math.PI;
      S.setFit('turn', Math.round((fitNudge.turn + (px - fitNudge.x) / pw * F.hfov) * 10) / 10); S.setFit('tilt', Math.round((fitNudge.tilt + (py - fitNudge.y) / ph * vf) * 10) / 10); }, release: () => { fitNudge = null; } });
    const aBtn = (x, y, w, h) => {   // #745 AUTO FIT (9 crosses, once per headset) and QUICK FIT (3 crosses)
      if (camCal.on) { btn(x, y, w, h, `CANCEL ${camCal.k}/${camCal.T.length}`, true, () => camCalStop((camCal.quick ? 'QUICK' : 'AUTO') + ' FIT cancelled.'), false, 16); return; }
      const hw = (w - 6) / 2; btn(x, y, hw, h, 'AUTO FIT', false, () => camCalStart(false), false, 16); btn(x + hw + 6, y, hw, h, 'QUICK FIT', false, () => camCalStart(true), false, 16); };
    const occBtn = (x, y, w, h) => btn(x, y, w, h, `OCCLUSION: ${S.hocc.toUpperCase()} ⟳`, S.hocc !== 'off', () => { const n = { off: 'soft', soft: 'holo', holo: 'off' }[S.hocc]; S.setHocc(n);
      toast(n === 'off' ? 'HEADSET CAM: gear drawn over everything' : (n === 'soft' ? 'SOFT: your real hands hide the gear, soft edges' : 'HOLO: soft occlusion + your hands and arms in the holo look') + (S.showOpt.handsReal ? '' : ' (turn REAL HANDS on so no drawn hands cover yours)'), 3500); drawMixScreen(); }, false, 15);
    const nearBtns = (x, y, w, h) => { const bw = 34; btn(x, y, bw, h, '−', false, S.hocc === 'holo' ? () => S.setHnear(S.hnear - 0.05) : null, S.hocc !== 'holo');
      g.fillStyle = S.hocc === 'holo' ? '#fff' : '#5c6678'; g.font = '700 13px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`YOU < ${S.hnear.toFixed(2)} m`, x + w / 2, y + h / 2); g.textBaseline = 'alphabetic';
      btn(x + w - bw, y, bw, h, '+', false, S.hocc === 'holo' ? () => S.setHnear(S.hnear + 0.05) : null, S.hocc !== 'holo'); };
    const uBtn = (x, y, w, h) => btn(x, y, w, h, 'UNDO', false, camCal.on && camCal.k > 0 ? () => { camCal.k--; camCal.samples.pop(); drawMixScreen(); } : null, !(camCal.on && camCal.k > 0), 16);
    const calText = camCal.on ? `Hold a controller so its FRONT TIP sits on the red cross in the picture (${(camCal.T[camCal.k] || camCal.T[0])[2] === 'near' ? 'close, about 30 cm' : 'arm out'}), keep still, pull the trigger.`
      : camCal.msg || 'Drag the picture to slide the gear onto your hands (turn / tilt). QUICK FIT: 3 crosses. AUTO FIT: 9, once per headset.' + (S.hocc !== 'off' && S.running && S.source === 'headset' && !S.hoccOk ? ' Occlusion needs passthrough with depth.' : '');
    const rows = [['x', 'LEFT / RIGHT', 'mm', 5], ['y', 'DOWN / UP', 'mm', 5], ['z', 'FWD / BACK', 'mm', 5], ['hfov', 'ZOOM (FOV)', '°', 0.5],
      ['tilt', 'TILT', '°', 0.5], ['turn', 'TURN', '°', 0.5], ['roll', 'ROLL', '°', 0.5], ['lag', 'LAG', 'ms', 5]];
    const cell = (k, label, unit, step, x, y, w, h) => {
      g.fillStyle = '#8c96a8'; g.font = '700 12px system-ui'; g.textAlign = 'left'; g.fillText(label, x + 2, y + 11);
      const by = y + 15, bh = h - 15, bw = 40, v = F[k];
      btn(x, by, bw, bh, '−', false, () => S.setFit(k, Math.round((v - step) * 10) / 10));
      g.fillStyle = '#fff'; g.font = '700 17px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${v}${unit}`, x + w / 2, by + bh / 2); g.textBaseline = 'alphabetic';
      btn(x + w - bw, by, bw, bh, '+', false, () => S.setFit(k, Math.round((v + step) * 10) / 10));
    };
    const tBtn = (x, y, w, h) => btn(x, y, w, h, S.testing ? 'TEST: ON' : 'TEST', S.testing, () => S.setTesting(!S.testing), false, 18);
    const gBtn = (x, y, w, h) => btn(x, y, w, h, F.gear ? 'GEAR: ON' : 'GEAR: OFF', F.gear, () => S.setFit('gear', !F.gear), false, 18);
    const rBtn = (x, y, w, h) => btn(x, y, w, h, 'RESET', false, () => S.resetFit(), false, 18);
    const oBtn = (x, y, w, h) => btn(x, y, w, h, `OUT ${S.hres === 1280 ? '1280' : '960'}`, S.hres === 1280, () => { S.setHres(S.hres === 1280 ? 960 : 1280); toast(S.hres === 1280 ? 'HEADSET CAM: 1280 x 720 (16:9 crop, 3.5 Mbit/s). Watch the FPS readout.' : 'HEADSET CAM: 960 x 720 (camera shape, 3 Mbit/s)', 3500); drawMixScreen(); }, false, 16);   // #590
    if (P) {
      const y1 = y0 + ph + 8, cw = (R - L - 8) / 2;
      rows.forEach((r, i) => cell(...r, L + (i % 2) * (cw + 8), y1 + Math.floor(i / 2) * 58, cw, 54));
      const yb = y1 + 4 * 58 + 6, bw = (R - L - 24) / 4; tBtn(L, yb, bw, 50); gBtn(L + bw + 8, yb, bw, 50); rBtn(L + 2 * (bw + 8), yb, bw, 50); oBtn(L + 3 * (bw + 8), yb, bw, 50);
      const ya = yb + 58, aw = (R - L - 8) * 0.72; aBtn(L, ya, aw, 50); uBtn(L + aw + 8, ya, R - L - aw - 8, 50);   // #415
      const yo = ya + 58, ow = (R - L - 8) / 2; occBtn(L, yo, ow, 46); nearBtns(L + ow + 8, yo, ow, 46);   // #745
      g.fillStyle = camCal.on ? '#fff' : '#8c96a8'; g.font = '500 15px system-ui'; g.textAlign = 'left'; wrapText(g, calText, L + 4, yo + 68, R - L - 8, 20, 4);
    } else {
      const x1 = L + pw + 10, cw = (R - x1 - 8) / 2;
      rows.forEach((r, i) => cell(...r, x1 + (i % 2) * (cw + 8), y0 + Math.floor(i / 2) * 46, cw, 42));
      const yb = y0 + ph + 8, bw = (pw - 18) / 4; tBtn(L, yb, bw, 40); gBtn(L + bw + 6, yb, bw, 40); rBtn(L + 2 * (bw + 6), yb, bw, 40); oBtn(L + 3 * (bw + 6), yb, bw, 40);
      const ya = y0 + 4 * 46 + 2, aw = (R - x1) * 0.74; aBtn(x1, ya, aw, 30); uBtn(x1 + aw + 6, ya, R - x1 - aw - 6, 30);   // #415
      { const yo = yb + 44, ow = (pw - 6) * 0.55; occBtn(L, yo, ow, 32); nearBtns(L + ow + 6, yo, pw - ow - 6, 32); }   // #745
      g.fillStyle = camCal.on ? '#fff' : '#8c96a8'; g.font = '500 12px system-ui'; g.textAlign = 'left'; wrapText(g, calText, x1, ya + 44, R - x1, 14, 2);
    }
    return;
  }
  if (page === 'dj' || page === 'vj') {
    const y0 = head(page === 'dj' ? 'DJ TOOLS' : 'VJ TOOLS', 'home');
    // #235 switches for stage pieces (off = hidden and no per-frame work), green = on
    // #276 controllers seen as 3D hands holding them, or bare controllers
    const ctlBtn = (x, y, w, h) => { let X = null; try { X = xr; } catch (e) {}   // xr is set up further down the file
      const cur = X ? X.getCtlLook() : '3dhands', NEXT = { '3dhands': 'ghostglove', ghostglove: 'holohand', holohand: 'glove', glove: 'controller', controller: '3dhands' };   // #287 five looks, tap to cycle
      btn(x, y, w, h, `CONTROLLERS: ${{ '3dhands': '3D HANDS', ghostglove: 'GHOST GLOVE', holohand: 'HOLOHAND', glove: 'GLOVE', controller: 'CONTROLLER' }[cur]}`, cur !== 'controller', () => { if (X) X.setCtlLook(NEXT[cur]); const el = document.getElementById('sHands'); if (el && X) el.value = X.getCtlLook(); drawMixScreen(); }, false, P ? 18 : 20); };
    const avBtn = (x, y, w, h) => btn(x, y, w, h, `AVATAR: ${djSet.avatar ? 'ON' : 'OFF'}`, djSet.avatar, () => setDjAvatar(!djSet.avatar), false, P ? 18 : 20);   // #363 the robot DJ (SHOWTIME!) on / off
    const styleBtn = (x, y, w, h) => btn(x, y, w, h, `AVATAR: ${(AVATAR_STYLES[djSet.style] || AVATAR_STYLES.robot).label}`, djSet.style !== 'robot', nextDjStyle, false, P ? 18 : 20);   // #539 tap to cycle ROBOT / DIRROFACE / DIRROCROW
    const caseBtn = (x, y, w, h) => { const t = !!(cases.caseA && cases.caseA.H <= 0.15); btn(x, y, w, h, `FLIGHTCASE: ${t ? 'TRAY' : 'FULL'}`, t, caseTrayToggle, !cases.caseA, P ? 18 : 18); };   // #628 same switch as ROOMS > CASE
    const wfBtn = (x, y, w, h, fs) => btn(x, y, w, h, isVReal() ? 'DECK MODE: VREAL' : 'DECK MODE: ORIGINAL', isVReal(), () => setTtWorkflow(isVReal() ? 'original' : 'vreal'), false, fs || (P ? 16 : 16));   // Master A/B switch: Original SL-1200 vs VReal (Vinyl Reality)
    const sw = (x, y, w, h, label, k) => { const on = pieceOn(k); btn(x, y, w, h, `${label}: ${on ? 'ON' : 'OFF'}`, on, () => setPiece(k, !on), false, P ? 18 : 20); };
    // #389 / #530 VJ TOOLS: 14 stage & visual extras in a clean grid
    const vjPage = y0 => {
      const fs = P ? 19 : 16, isWeb = !!(streamer && (streamer.source === 'pcam' || (streamer.stu.on && streamer.stu.mode !== 'show'))), tile = (x, y, w, h, i) => [
        () => btn(x, y, w, h, scroller.on ? 'SCROLLER (ON)' : 'SCROLLER', scroller.on, () => setTools('scroller'), false, fs),
        () => btn(x, y, w, h, 'VISUALS', false, () => setVideoPage(true), false, fs),
        () => btn(x, y, w, h, 'FX', false, openFxPage, false, fs),   // #390 the FX tab of VISUALS
        () => sw(x, y, w, h, 'NEON', 'neon'),
        () => avBtn(x, y, w, h),
        () => btn(x, y, w, h, chalkLbl(), !!(chalkboard && chalkboard.on), chalkTap, !chalkboard, fs),   // tap = out / away, double-tap = back to its spot
        () => btn(x, y, w, h, portals && portals.on ? 'PORTALS: ON' : 'PORTALS', !!(portals && portals.on), portalsTap, !portals, fs),
        () => btn(x, y, w, h, 'PORTALS SETUP', false, portals ? () => setTools('portals') : null, !portals, fs),
        () => btn(x, y, w, h, 'CAM FIT', false, () => setTools('streamfit'), !streamer, fs),
        () => btn(x, y, w, h, 'SHOWTIME!', false, () => setTools('stream'), !streamer, fs),   // #769 WEBCAM left the tablet (DirroVJ only)
        () => btn(x, y, w, h, perf.on ? `PERFCAP ● ${fmt((Date.now() - perf.P.wall) / 1000)}` : 'PERFCAP', perf.on, () => setTools('perfcap'), false, fs),
        () => btn(x, y, w, h, laser && laser.on ? 'LASER: ON' : 'LASER', !!(laser && laser.on), () => setTools('laser'), !laser, fs),   // #406
        () => btn(x, y, w, h, mprops && mprops.props().length ? `MOVIE PROPS (${mprops.props().length})` : 'MOVIE PROPS', !!(mprops && mprops.props().length), () => setTools('props'), !mprops, fs),   // #478
        () => btn(x, y, w, h, settings.occlusion !== false ? 'REAL OCCLUSION: ON' : 'REAL OCCLUSION: OFF', settings.occlusion !== false, () => { settings.occlusion = settings.occlusion === false; saveSettings(); const c = document.getElementById('cOccl'); if (c) c.checked = settings.occlusion; drawMixScreen(); }, false, fs)][i]();   // #411 passthrough: real things hide virtual ones
      const NT = 14, cols = P ? 2 : 5, gap = P ? 8 : 6, bh = P ? 66 : 68, bw = (R - L - gap * (cols - 1)) / cols;
      for (let i = 0; i < NT; i++) tile(L + (i % cols) * (bw + gap), y0 + 6 + Math.floor(i / cols) * (bh + gap), bw, bh, i);
    };
    if (P) {
      if (page === 'dj') { const lw = (R - L - 8) * 0.42; btn(L, y0 + 8, R - L - lw - 8, 80, 'RECORD MAKER', false, () => setTools('maker'), false, 22); drawLoopMainBtn(g, R - lw, y0 + 8, lw, 80, 22); VP_HIT.push({ x: R - lw, y: y0 + 8, w: lw, h: 80, act: () => setTools('looper') }); sw(L, y0 + 100, R - L, 64, 'MILK CRATE', 'milk');   // #470 LOOPER
        ctlBtn(L, y0 + 176, (R - L - 8) * 0.62, 64); btn(L + (R - L - 8) * 0.62 + 8, y0 + 176, (R - L - 8) * 0.38, 64, 'HAND FIT', false, () => setTools('handfit'), false, 18);   // #291
        { const w3 = (R - L - 16) / 3; lockBtn(L, y0 + 252, w3 * 1.1, 64); btn(L + w3 * 1.1 + 8, y0 + 252, w3 * 0.95, 64, 'TURNTABLE FEEL', false, () => setTools('feel'), false, 15); btn(L + w3 * 2.05 + 16, y0 + 252, w3 * 0.95, 64, 'MIXER FEEL', false, () => setTools('mixfeel'), false, 15); }   // #378, #423, #605
        avBtn(L, y0 + 328, (R - L - 8) * 0.38, 64); styleBtn(L + (R - L - 8) * 0.38 + 8, y0 + 328, (R - L - 8) * 0.62, 64);   // #539
        { const hw = (R - L - 8) / 2; caseBtn(L, y0 + 404, hw, 56); wfBtn(L + hw + 8, y0 + 404, hw, 56, 16); }   // #628 + DECK MODE switch
        note('GEAR LOCKDOWN is on at every start. DECK MODE: ORIGINAL (SL-1200 two-body physics) vs VREAL (Vinyl Reality platter, slipmat, scratch & tonearm handling). FLIGHTCASE: TRAY = lid height.', y0 + 474); }
      else vjPage(y0);   // #389
    } else {
      const bw = 300, x2 = L + bw + 12, w2 = R - x2;
      if (page === 'dj') { const mw = 236, lw = 170; btn(L, y0 + 8, mw, 80, 'RECORD MAKER', false, () => setTools('maker'), false, 22); drawLoopMainBtn(g, L + mw + 8, y0 + 8, lw, 80, 22); VP_HIT.push({ x: L + mw + 8, y: y0 + 8, w: lw, h: 80, act: () => setTools('looper') }); sw(L + mw + lw + 16, y0 + 8, R - (L + mw + lw + 16), 80, 'MILK CRATE', 'milk');   // #470 LOOPER
        ctlBtn(L, y0 + 96, (R - L - 16) * 0.5, 50); btn(L + (R - L - 16) * 0.5 + 8, y0 + 96, (R - L - 16) * 0.25, 50, 'HAND FIT', false, () => setTools('handfit'), false, 20); btn(L + (R - L - 16) * 0.75 + 16, y0 + 96, (R - L - 16) * 0.25, 50, 'MIXER FEEL', false, () => setTools('mixfeel'), false, 20);   // #291, #605
        { const rw = R - L - 24, xa = L + rw * 0.34 + 8, xb = xa + rw * 0.22 + 8, xc = xb + rw * 0.16 + 8;   // #539 the avatar pair shares this row (the landscape screen is only 304 px tall)
          lockBtn(L, y0 + 154, rw * 0.34, 46); btn(xa, y0 + 154, rw * 0.22, 46, 'TURNTABLE FEEL', false, () => setTools('feel'), false, 18);   // #378, #423
          avBtn(xb, y0 + 154, rw * 0.16, 46); styleBtn(xc, y0 + 154, rw * 0.28, 46); }
        { const cw = (R - L - 16) * 0.32, ww = (R - L - 16) * 0.34; caseBtn(L, y0 + 206, cw, 44); wfBtn(L + cw + 8, y0 + 206, ww, 44, 15);   // #628 + DECK MODE switch
          g.textAlign = 'left'; g.font = '500 12px system-ui'; g.fillStyle = '#8c96a8';
          wrapText(g, 'DECK MODE: A/B Original SL-1200 vs VReal (Vinyl Reality) platter, slipmat & tonearm.', L + cw + ww + 16, y0 + 222, R - L - cw - ww - 16, 15, 2); } }
      else vjPage(y0);   // #389
    }
    return;
  }
  if (page === 'laser') {   // #406 LASER; #407 drawn as a Workbench 3.1 screen (Amiga nostalgia): grey screen, white title bar, bevelled gadgets, blue active title bar, chunky bitmap font, a scope-style vector preview
    const LZ = laser, WB = { grey: '#aaaaaa', blk: '#000000', wht: '#ffffff', blue: '#6688bb', dark: '#555555' };
    const fit = (s, w, max = 2) => { const u = bitWidth(s, 1); return Math.max(1, Math.min(max, Math.floor(((w - 10) / u) * 4) / 4)); };
    const txt = (s, x, y, px, col) => drawBitText(g, s, Math.round(x), Math.round(y), px, col, px >= 1.5);
    const bevel = (x, y, w, h, up) => {   // the 2.0 / 3.1 look: light top-left, dark bottom-right (swapped when pressed in)
      g.fillStyle = up ? WB.wht : WB.blk; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, h);
      g.fillStyle = up ? WB.blk : WB.wht; g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 2, y, 2, h);
    };
    const gad = (x, y, w, h, label, sel, act, dim, max = 2) => {
      g.fillStyle = sel ? WB.blue : WB.grey; g.fillRect(x, y, w, h); bevel(x, y, w, h, !sel);
      const s = cleanText(label), px = fit(s, w, max), tw = bitWidth(s, px);
      txt(s, x + (w - tw) / 2, y + (h - 7 * px) / 2 + (sel ? 1 : 0), px, dim ? WB.dark : sel ? WB.wht : WB.blk);
      if (act) VP_HIT.push({ x, y, w, h, act });
    };
    const groupBox = (x, y, w, h, title) => {   // etched frame with its title on the line
      g.fillStyle = WB.blk; g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillStyle = WB.wht; g.fillRect(x + 1, y + 1, w - 1, 1); g.fillRect(x + 1, y + 1, 1, h - 1);
      g.fillStyle = WB.blk; g.fillRect(x, y + h - 1, w, 1); g.fillRect(x + w - 1, y, 1, h); g.fillStyle = WB.wht; g.fillRect(x, y + h, w + 1, 1); g.fillRect(x + w, y, 1, h + 1);
      if (title) { const s = cleanText(title), tw = bitWidth(s, 1.25); g.fillStyle = WB.grey; g.fillRect(x + 8, y - 5, tw + 8, 10); txt(s, x + 12, y - 4, 1.25, WB.blk); }
    };
    const arrow = (x, y, w, h, dir, act) => {   // integer-gadget arrows
      gad(x, y, w, h, '', false, act); g.fillStyle = WB.blk; g.beginPath();
      const cx = x + w / 2, cy = y + h / 2, a = Math.min(w, h) * 0.22;
      if (dir < 0) { g.moveTo(cx + a * 0.7, cy - a); g.lineTo(cx - a * 0.7, cy); g.lineTo(cx + a * 0.7, cy + a); } else { g.moveTo(cx - a * 0.7, cy - a); g.lineTo(cx + a * 0.7, cy); g.lineTo(cx - a * 0.7, cy + a); }
      g.fill();
    };
    const stepper = ([label, val, k], x, y, w, h) => {
      txt(cleanText(label), x + 2, y, 1.5, WB.blk);
      const by = y + 14, bh = h - 14, aw = Math.min(40, w * 0.28);
      arrow(x, by, aw, bh, -1, LZ ? () => { LZ.step(k, -1); drawMixScreen(); } : null);
      g.fillStyle = WB.grey; g.fillRect(x + aw + 3, by, w - 2 * aw - 6, bh); bevel(x + aw + 3, by, w - 2 * aw - 6, bh, false);
      const s = cleanText(val), px = fit(s, w - 2 * aw - 6), tw = bitWidth(s, px); txt(s, x + aw + 3 + (w - 2 * aw - 6 - tw) / 2, by + (bh - 7 * px) / 2, px, WB.blk);
      arrow(x + w - aw, by, aw, bh, 1, LZ ? () => { LZ.step(k, 1); drawMixScreen(); } : null);
    };
    const swatch = (c, x, y, w, h, sel, act) => {   // palette-requester style colour boxes
      g.fillStyle = WB.grey; g.fillRect(x, y, w, h); bevel(x, y, w, h, !sel);
      const ix = x + 5, iy = y + 5, iw = w - 10, ih = h - 10;
      if (LASER_COLS[c]) { g.fillStyle = `rgb(${LASER_COLS[c].map(a => Math.round(Math.min(1, a) * 255)).join(',')})`; }
      else { const gr = g.createLinearGradient(ix, 0, ix + iw, 0); ['#f00', '#ff0', '#0f0', '#0ff', '#00f', '#f0f'].forEach((s, i) => gr.addColorStop(i / 5, s)); g.fillStyle = gr; }
      g.fillRect(ix, iy, iw, ih);
      if (sel) { g.strokeStyle = WB.blk; g.lineWidth = 2; g.strokeRect(ix - 1, iy - 1, iw + 2, ih + 2); g.strokeStyle = WB.wht; g.lineWidth = 1; g.strokeRect(ix + 1.5, iy + 1.5, iw - 3, ih - 3); }
      VP_HIT.push({ x, y, w, h, act });
    };
    const preview = (x, y, w, h) => {   // scope-style XY preview: where each beam lands on a wall in front, phosphor trails
      g.fillStyle = WB.grey; g.fillRect(x - 3, y - 3, w + 6, h + 6); bevel(x - 3, y - 3, w + 6, h + 6, false);
      const pv = laserPv.c.width !== w || laserPv.c.height !== h ? (laserPv.c.width = w, laserPv.c.height = h, laserPv) : laserPv, pg = pv.c.getContext('2d');
      pg.fillStyle = 'rgba(0,0,0,0.35)'; pg.fillRect(0, 0, w, h);
      pg.strokeStyle = 'rgba(40,90,40,0.5)'; pg.lineWidth = 1; pg.beginPath();
      for (let i = 1; i < 8; i++) { pg.moveTo(i * w / 8, 0); pg.lineTo(i * w / 8, h); } for (let i = 1; i < 4; i++) { pg.moveTo(0, i * h / 4); pg.lineTo(w, i * h / 4); } pg.stroke();
      const n = LZ && LZ.on ? LZ.beams.geometry.instanceCount : 0, D = LZ ? LZ.aDir.array : null, C = LZ ? LZ.aCol.array : null, f = w * 0.45, cx = w / 2, cy = h * 0.55;
      for (let i = 0; i < n; i++) {
        const z = -D[i * 3 + 2]; if (z < 0.05) continue;
        const px = cx + D[i * 3] / z * f, py = cy - D[i * 3 + 1] / z * f;
        const col = `rgb(${[0, 1, 2].map(k => Math.round(Math.min(1, C[i * 3 + k] * 1.2) * 255)).join(',')})`;
        pg.strokeStyle = col; pg.lineWidth = 1.5; pg.globalAlpha = 0.55; pg.beginPath(); pg.moveTo(cx, h); pg.lineTo(px, py); pg.stroke();
        pg.globalAlpha = 1; pg.fillStyle = col; pg.beginPath(); pg.arc(px, py, 3.6, 0, Math.PI * 2); pg.fill(); pg.fillStyle = '#fff'; pg.beginPath(); pg.arc(px, py, 1.3, 0, Math.PI * 2); pg.fill();
      }
      pg.globalAlpha = 1; g.drawImage(pv.c, x, y);
      if (!n) txt('LASER OFF', x + (w - bitWidth('LASER OFF', 2)) / 2, y + h / 2 - 7, 2, '#3c8a3c');
    };
    const wrapBit = (s, x, y, w, px, lh, max) => {   // word wrap in the bitmap font
      let line = '', n = 0;
      for (const word of cleanText(s, 999).split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (bitWidth(t, px) > w && line) { txt(line, x, y + n * lh, px, WB.blk); line = word; if (++n >= max) return; } else line = t;
      }
      if (line) txt(line, x, y + n * lh, px, WB.blk);
    };
    // the screen: grey, white screen title bar with the page gadgets on it
    g.fillStyle = WB.grey; g.fillRect(0, 0, W, H);
    const top = P ? 70 : 40;
    g.fillStyle = WB.wht; g.fillRect(0, 0, W, top); g.fillStyle = WB.blk; g.fillRect(0, top - 2, W, 2);
    const up = () => setTools('vj');
    if (P) {
      txt('DIRRODJ WORKBENCH', L, 8, 1.5, WB.blk);
      const bw = (R - L - 12) / 3; gad(L, 26, bw, 38, 'VJ TOOLS', false, up); gad(L + bw + 6, 26, bw, 38, 'PREVIEW', monOn, () => setMonitor(!monOn)); gad(L + 2 * (bw + 6), 26, bw, 38, 'BACK', false, navCan() ? navBack : null, !navCan());
    } else {
      txt('DIRRODJ WORKBENCH  LASER SHOW', L + 2, 13, 2, WB.blk);
      gad(R - 96, 3, 96, 34, 'BACK', false, navCan() ? navBack : null, !navCan()); gad(R - 96 - 6 - 100, 3, 100, 34, 'PREVIEW', monOn, () => setMonitor(!monOn)); gad(R - 202 - 6 - 110, 3, 110, 34, 'VJ TOOLS', false, up);
    }
    if (!LZ) { wrapBit('The laser runs on the headset.', L + 4, top + 20, R - L - 8, 2, 20, 3); return; }
    // the window: black outline, blue active title bar with close and depth gadgets
    const wx = P ? L - 6 : 6, wy = top + 4, ww = (P ? R + 6 : W - 6) - wx, wh = H - wy - (P ? 26 : 4);
    g.fillStyle = WB.grey; g.fillRect(wx, wy, ww, wh); bevel(wx, wy, ww, wh, true);
    g.fillStyle = WB.blue; g.fillRect(wx + 2, wy + 2, ww - 4, 20); bevel(wx + 2, wy + 2, ww - 4, 20, true);
    g.fillStyle = WB.grey; g.fillRect(wx + 4, wy + 4, 18, 16); bevel(wx + 4, wy + 4, 18, 16, true); g.fillStyle = WB.blk; g.fillRect(wx + 11, wy + 10, 4, 4);   // close
    for (const [ox, dk] of [[22, 0], [42, 1]]) { const bx = wx + ww - ox - 2; g.fillStyle = WB.grey; g.fillRect(bx, wy + 4, 18, 16); bevel(bx, wy + 4, 18, 16, true);   // zoom, depth
      g.strokeStyle = WB.blk; g.lineWidth = 1; if (dk) { g.strokeRect(bx + 4.5, wy + 7.5, 7, 6); g.fillStyle = WB.wht; g.fillRect(bx + 8, wy + 11, 6, 5); g.strokeRect(bx + 7.5, wy + 10.5, 7, 6); } else { g.strokeRect(bx + 4.5, wy + 7.5, 9, 9); g.strokeRect(bx + 4.5, wy + 7.5, 4, 4); } }
    txt(P ? 'LASER' : 'LASER  ' + (LZ.on ? 'ON AIR' : 'STANDBY'), wx + 28, wy + 7, 1.5, WB.blk);
    // the gadgets
    const lsrBtn = (x, y, w, h) => gad(x, y, w, h, LZ.on ? 'LASER ON' : 'LASER OFF', LZ.on, laserTap);
    const autoBtn = (x, y, w, h) => gad(x, y, w, h, LZ.auto ? 'AUTO ON' : 'AUTO OFF', LZ.auto, () => { LZ.set('auto', !LZ.auto); drawMixScreen(); });
    const smokeBtn = (x, y, w, h) => gad(x, y, w, h, ({ off: 'NO SMOKE', beams: 'SMOKE', sheets: 'SMOKE+' }[LZ.smoke] || 'NO SMOKE'), LZ.smoke !== 'off', () => { LZ.nextSmoke(); drawMixScreen(); });   // #414 swirly haze
    const roomBtn = (x, y, w, h) => gad(x, y, w, h, settings.roomHits !== false ? 'ROOM ON' : 'ROOM OFF', settings.roomHits !== false, () => { settings.roomHits = settings.roomHits === false; saveSettings(); const c = document.getElementById('cRoomHits'); if (c) c.checked = settings.roomHits; drawMixScreen(); });   // #411 beams stop at walls / ceiling
    const beatLed = (x, y) => { const lit = LZ.on && LZ.auto && performance.now() - LZ.lastBeat < 140; g.fillStyle = WB.grey; g.fillRect(x, y, 20, 14); bevel(x, y, 20, 14, false); g.fillStyle = lit ? '#30ff40' : '#1d4a22'; g.fillRect(x + 3, y + 3, 14, 8); };
    const status = () => !LZ.auto ? 'MANUAL' : performance.now() - LZ.lastBeat > 4000 ? 'NO BEAT' : `BEAT ${LZ.beats}`;
    const pats = LASER_PATS.map(p => [LASER_PL[p], LZ.pat === p, () => { LZ.setPat(p); if (!LZ.on) LZ.setOn(true); drawMixScreen(); }]);
    const colPick = c => () => { LZ.setCol(c); if (!LZ.on) LZ.setOn(true); drawMixScreen(); };
    const cells = [['BEAMS', `${LZ.n}`, 'n'], ['SPREAD', `${LZ.spread}`, 'spread'], ['SPEED', `${LZ.speed}X`, 'speed'], ['HAZE', `${Math.round(LZ.haze * 100)}%`, 'haze'], ['LENGTH', `${LZ.len} M`, 'len'], ['DRIFT', `${LZ.drift}X`, 'drift']];   // #414 DRIFT = how fast the smoke swirls
    const help = 'Grip the head to move it. Double-tap LASER = home. AUTO follows the beat.';
    if (P) {
      const x0 = wx + 10, x1 = wx + ww - 10, cw = x1 - x0; let y = wy + 30;
      preview(x0 + 3, y + 3, cw - 6, 120); y += 132;
      const hw = (cw - 8) / 2, tw3 = (cw - 12) / 3; lsrBtn(x0, y, tw3, 40); autoBtn(x0 + tw3 + 6, y, tw3, 40); roomBtn(x0 + 2 * (tw3 + 6), y, tw3, 40); y += 48;
      beatLed(x0, y + 9); txt(status(), x0 + 26, y + 12, 1.25, WB.blk); smokeBtn(x0 + cw - 130, y, 130, 32); y += 40;
      groupBox(x0, y, cw, 98, 'PATTERN'); const w3 = (cw - 24) / 3;
      pats.forEach(([lb, on, act], i) => gad(x0 + 6 + (i % 3) * (w3 + 6), y + 10 + Math.floor(i / 3) * 42, w3, 38, lb, on, act)); y += 108;
      groupBox(x0, y, cw, 90, 'COLOUR'); const w4 = (cw - 30) / 4;
      Object.keys(LASER_COLS).forEach((c, i) => swatch(c, x0 + 6 + (i % 4) * (w4 + 6), y + 10 + Math.floor(i / 4) * 38, w4, 34, LZ.col === c, colPick(c))); y += 100;
      cells.forEach((c, i) => stepper(c, x0 + (i % 2) * (hw + 8), y + Math.floor(i / 2) * 54, hw, 48)); y += 3 * 54 + 4;
      wrapBit(help, x0, y, cw, 1.25, 12, Math.floor((wy + wh - 6 - y) / 12));
    } else {
      const x0 = wx + 10, pw = 214, px0 = wx + ww - 10 - pw, lw = px0 - 10 - x0; let y = wy + 30;
      preview(px0 + 3, y + 3, pw - 6, 112);
      lsrBtn(x0, y, 96, 32); autoBtn(x0 + 102, y, 88, 32); roomBtn(x0 + 196, y, 88, 32); smokeBtn(x0 + 290, y, 112, 32); beatLed(x0 + 408, y + 9); txt(status(), x0 + 434, y + 12, 1.25, WB.blk); y += 46;
      groupBox(x0, y, lw, 46, 'PATTERN'); const w6 = (lw - 42) / 6;
      pats.forEach(([lb, on, act], i) => gad(x0 + 6 + i * (w6 + 6), y + 9, w6, 32, lb, on, act)); y += 56;
      groupBox(x0, y, lw, 46, 'COLOUR'); const w8 = (lw - 54) / 8;
      Object.keys(LASER_COLS).forEach((c, i) => swatch(c, x0 + 6 + i * (w8 + 6), y + 9, w8, 32, LZ.col === c, colPick(c)));
      y = wy + 30 + 122;
      const sw5 = (ww - 20 - 40) / 6; cells.forEach((c, i) => stepper(c, x0 + i * (sw5 + 8), Math.max(y, wy + 30 + 46 + 56 + 54), sw5, 42));
      wrapBit(help, x0, wy + wh - 16, ww - 20, 1.25, 12, 1);
    }
    return;
  }
  if (page === 'perfcap') {   // #387 PerfCap has its own page (was on the VISUALS > CAMERA tab); VJ TOOLS > PERFCAP
    const y0 = head('PERFCAP', 'vj');
    const marks = !!(spect && spect.perfMarks), n = perf.P.marks.length;
    const recLbl = perf.on ? `■ STOP  ${fmt((Date.now() - perf.P.wall) / 1000)}` : '● PERFCAP';
    const act = [[recLbl, perf.on, () => perfToggle()],
      [`MARKS ${n}`, marks, () => { if (!spect) { perfToggle(); return; } spect.perfMarks = !spect.perfMarks; toast(spect.perfMarks ? 'PerfCap marks: touch each floor mark with the controller tip, pull the trigger' : 'PerfCap marks off', 3500); drawMixScreen(); }],
      ['SAVE TAKE', false, () => perf.download()]];
    if (P) act.forEach(([l, on, a], i) => btn(L, y0 + 8 + i * 92, R - L, 80, l, on, a, false, 24));
    else { const w3 = (R - L - 16) / 3; act.forEach(([l, on, a], i) => btn(L + i * (w3 + 8), y0 + 8, w3, 90, l, on, a, false, 24)); }
    const sy = y0 + (P ? 292 : 122);
    g.fillStyle = perf.on ? '#fff' : '#8c96a8'; g.font = '600 17px system-ui'; g.textAlign = 'left';
    const sz = perf.P.bytes < 1048576 ? Math.round(perf.P.bytes / 1024) + ' KB' : (perf.P.bytes / 1048576).toFixed(1) + ' MB';
    g.fillText(perf.on ? `Recording ${fmt((Date.now() - perf.P.wall) / 1000)} · ${sz}` : spect ? 'Not recording' : 'Needs Settings > Phone / DirroVJ link On', L + 4, sy);
    note('Records what the gear does during the set, so a video you film on a tripod can be rendered later with the gear drawn in. No phone needs to be connected. 1: MARKS, touch each taped floor mark with a controller tip and pull the trigger. 2: start the camera, then ● PERFCAP, then knock the controller on the table twice. 3: play. 4: knock twice again, stop. 5: SAVE TAKE.', sy + 22);
    return;
  }
  if (page === 'scroller') {
    const y0 = head('SCROLLER', scrollFromVP ? 'visuals' : 'vj');
    g.fillStyle = '#0d1422'; g.fillRect(L, y0, R - L, 48);
    g.save(); g.beginPath(); g.rect(L, y0, R - L, 48); g.clip();
    drawBitText(g, scroller.text || ' ', L + 10, y0 + 11, 4, x => `hsl(${(x * 0.7) % 360},100%,62%)`); g.restore();
    let y = y0 + 56; const bw = P ? (R - L - 6) / 2 : 200;
    btn(L, y, bw, 38, 'EDIT TEXT', false, () => openKbd('SCROLLER TEXT', scroller.text, true, 120, t => { t = cleanText(t, 120); if (t.trim()) scroller.start(t); else scroller.stop(); }, 'scroller'));
    btn(L + bw + 6, y, bw, 38, scroller.on ? 'STOP' : 'START', scroller.on, () => { if (scroller.on) scroller.stop(); else scroller.start(); });
    y += 46;
    const slW = P ? (R - L) : Math.floor((R - L - 10) / 2);
    ctl(['WAVE', String(scroller.wave), null, { v: scroller.wave, lo: 0, hi: 10, step: 1, set: v => { scroller.wave = v; scroller.save(); } }], L, y, slW, 40, { lf: 13 });
    if (P) {
      y += 46;
      ctl(['SPEED', String(scroller.speed), null, { v: scroller.speed, lo: 1, hi: 10, step: 1, set: v => { scroller.speed = v; scroller.save(); } }], L, y, slW, 40, { lf: 13 });
      y += 46;
      ctl(['Y POS', `${Math.round(scroller.yPos * 100)}%`, null, { v: scroller.yPos, lo: 0, hi: 1, step: 0.02, set: v => scroller.setYPos(v) }], L, y, slW, 40, { lf: 13 });
    } else {
      ctl(['SPEED', String(scroller.speed), null, { v: scroller.speed, lo: 1, hi: 10, step: 1, set: v => { scroller.speed = v; scroller.save(); } }], L + slW + 10, y, slW, 40, { lf: 13 });
      y += 46;
      ctl(['Y POS', `${Math.round(scroller.yPos * 100)}%`, null, { v: scroller.yPos, lo: 0, hi: 1, step: 0.02, set: v => scroller.setYPos(v) }], L, y, R - L, 40, { lf: 13 });
    }
    return;
  }
  if (page === 'kbd') {
    const y0 = head(kbd.title, kbd.back, { label: 'MIC / KEYS', on: sysKbPending && sysKbTarget === 'kbd', act: () => sysKbTap('kbd') });   // #387 the headset keyboard + dictation
    g.fillStyle = '#0d1422'; g.fillRect(L, y0, R - L, 44);
    g.save(); g.beginPath(); g.rect(L, y0, R - L, 44); g.clip();
    {   // #432 (owner) the typed text always in a plain font (was the pixel font; #431 switched only for missing glyphs)
      g.font = '600 26px system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
      const tw = g.measureText(kbd.text + ' ').width, tx = Math.min(L + 10, R - 12 - tw);
      g.fillStyle = '#ffffff'; g.fillText(kbd.text, tx, y0 + 23);
      g.fillStyle = '#39a8ff'; g.fillRect(tx + g.measureText(kbd.text).width + 2, y0 + 9, 14, 28); g.textBaseline = 'alphabetic';
    }
    g.restore();
    const gap = 4, kh = P ? 46 : 36, ky0 = y0 + 52;
    KEY_ROWS.forEach((row, ri) => {
      const keys = [...row], kw = (R - L - (keys.length - 1) * gap) / keys.length;
      keys.forEach((k, i) => btn(L + i * (kw + gap), ky0 + ri * (kh + gap), kw, kh, k, false, () => kbdKey(k), false, P ? 15 : 17));
    });
    const by = ky0 + KEY_ROWS.length * (kh + gap);
    let x = L, by2 = by; const ew = P ? (R - L - 2 * gap) / 3 : 56;
    if (kbd.emoji) {
      for (const em of BIT_EMOJI) {
        g.fillStyle = '#1c2434'; g.fillRect(x, by, ew, kh);
        drawBitText(g, em, x + ew / 2 - 12, by + kh / 2 - 9, 3, '#fff');
        VP_HIT.push({ x, y: by, w: ew, h: kh, act: () => kbdKey(em) }); x += ew + gap;
      }
      if (P) { x = L; by2 = by + kh + gap; }   // portrait: emoji on a row of their own
    }
    const cw = P ? 48 : 70; btn(x, by2, cw, kh, 'CLEAR', false, () => { kbd.text = ''; }); x += cw + gap;
    const rest = R - x, dw = P ? 50 : 80, ew2 = P ? 64 : 110, sw = rest - dw - ew2 - 2 * gap;
    btn(x, by2, sw, kh, 'SPACE', false, () => kbdKey('SPACE'));
    btn(x + sw + gap, by2, dw, kh, '⌫', false, () => kbdKey('DEL'));
    btn(x + sw + dw + 2 * gap, by2, ew2, kh, kbd.emoji ? 'ENTER' : 'OK', true, () => kbdKey('ENTER'));
    return;
  }
  if (page === 'handfit') {   // #291 (owner) move / turn the 3D hands and glove on the controllers; values to report back
    const y0 = head('HAND FIT', 'dj');
    let X = null; try { X = xr; } catch (e) {}
    const A = X ? X.handFit : { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
    const rows = [['x', 'MOVE OUT / IN', 'mm', 5], ['y', 'MOVE UP / DOWN', 'mm', 5], ['z', 'MOVE BACK / FORWARD', 'mm', 5],
      ['rx', 'TILT FINGERS UP / DOWN', '°', 5], ['ry', 'SWING FINGERS OUT / IN', '°', 5], ['rz', 'ROLL', '°', 5]];
    // #355 laid out as cells (landscape: two columns; portrait: the label above its − value +), so nothing overlaps
    const cells = rows.map(([k, label, unit, step]) => [label, `${(A[k] || 0) > 0 ? '+' : ''}${A[k] || 0} ${unit}`, d => { if (X) { X.setHandFit(k, (A[k] || 0) + d * step); drawMixScreen(); } }, '#dfe6f2']);
    { const v = settings.needleLift || 7; cells.push(['NEEDLE LIFT (tonearm)', `${v} cm`, d => { settings.needleLift = Math.max(1, Math.min(10, Math.round((v + d * 0.5) * 2) / 2)); saveSettings(); drawMixScreen(); }, '#7cc4ff']); }   // #323
    { const v = A.gs || 94; cells.push(['GLOVE SIZE', `${v} %`, d => { if (X) { X.setHandFit('gs', Math.max(80, Math.min(120, v + d * 3))); drawMixScreen(); } }, '#c9a6ff']); }   // #355
    const cell = ([label, val, act, col], x, y, w, h, stacked) => {
      const bw = stacked ? 56 : 44, vw = stacked ? w - 2 * bw - 12 : 84, lw = stacked ? w : w - 2 * bw - vw - 12;
      let fs = stacked ? 15 : 14; g.font = `700 ${fs}px system-ui`; while (fs > 10 && g.measureText(label).width > lw - 4) g.font = `700 ${--fs}px system-ui`;
      g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'middle';
      const by = stacked ? y + 20 : y, bh = stacked ? h - 20 : h;
      g.fillText(label, x + 2, stacked ? y + 9 : y + h / 2);
      const bx = stacked ? x : x + lw + 4;
      btn(bx, by, bw, bh, '−', false, () => act(-1));
      g.fillStyle = '#fff'; g.font = '700 18px system-ui'; g.textAlign = 'center'; g.fillText(val, bx + bw + 6 + vw / 2, by + bh / 2); g.textBaseline = 'alphabetic';
      btn(bx + bw + 12 + vw, by, bw, bh, '+', false, () => act(1));
    };
    const neonOn = A.neon !== 0;
    const bottomBtns = (x, y, w, h) => {
      const b2 = (w - 8) / 2;
      btn(x, y, (w - 16) / 3, h, 'RESET', false, () => { if (X) { for (const [k] of rows) X.setHandFit(k, 0); X.setHandFit('gs', 94); drawMixScreen(); } });
      const b3 = (w - 16) / 3;
      btn(x + b3 + 8, y, b3, h, neonOn ? 'NEON CHROME: ON' : 'NEON CHROME', neonOn, () => { if (X) X.setHandFit('neon', neonOn ? 0 : 1); robotNeon(); drawMixScreen(); });
      btn(x + 2 * b3 + 16, y, b3, h, 'PINCH FIT ▸', false, () => setTools('pinchfit'));   // #422
    };
    if (P) {
      cells.forEach((c, i) => cell(c, L, y0 + i * 62, R - L, 58, true));
      const yb = y0 + cells.length * 62 + 4; bottomBtns(L, yb, R - L, 44);
      note('5 mm / 5° steps, both hands (left mirrored). NEEDLE LIFT: how far a hand holding the arm lifts before the needle comes up. GLOVE SIZE: the robot glove look. NEON CHROME: helmet and gloves reflect neon.', yb + 62);
    } else {
      const cw = (R - L - 16) / 2, half = Math.ceil(cells.length / 2);
      cells.forEach((c, i) => cell(c, L + (i < half ? 0 : cw + 16), y0 + (i % half) * 44, cw, 38, false));
      bottomBtns(L, y0 + half * 44 + 4, R - L, 36);
    }
    return;
  }
  if (page === 'mixfeel') {   // #605 MIXER FEEL: knob friction + the knob twist (same value as PINCH FIT's KNOB TWIST)
    const y0 = head('MIXER FEEL', 'dj'); let X = null; try { X = xr; } catch (e) {}
    const r = MIXFEEL_DEF.kfric, v = MIXFEEL.kfric, kt = X && X.handFit && X.handFit.kt != null ? X.handFit.kt : PINCH_FIT_DEF.kt.v, rk = PINCH_FIT_DEF.kt;
    const fric = (x, y, w, h) => tSlider(g, x, y, w, h, r.label, (v - r.lo) / (r.hi - r.lo), `${v} %`, f => { setMixFeel('kfric', Math.round(r.lo + f * (r.hi - r.lo))); }, false, 170);
    const twist = (x, y, w, h) => tSlider(g, x, y, w, h, 'KNOB TWIST', (kt - rk.lo) / (rk.hi - rk.lo), `${kt}°`, f => { if (X) X.setHandFit('kt', Math.round(rk.lo + f * (rk.hi - rk.lo))); }, !X, 170);
    const reset = () => { setMixFeel('kfric', r.v); if (X) X.setHandFit('kt', rk.v); drawMixScreen(); };
    const txt = 'KNOB FRICTION: how much the knobs resist small movements. From rest your wrist turns a little before a knob lets go, tracking jitter is ignored and the turn is eased. 0 % = as loose as before. KNOB TWIST: wrist turn for a knob from 0 to full (more = finer). No haptics on knobs, only a small click when PAN comes back to the centre.';
    if (P) { fric(L, y0, R - L, 46); twist(L, y0 + 52, R - L, 46); btn(L, y0 + 108, R - L, 40, 'RESET', false, reset); note(txt, y0 + 168); }
    else { fric(L, y0, R - L, 34); twist(L, y0 + 40, R - L, 34); btn(L, y0 + 82, 170, 32, 'RESET', false, reset, false, 14); note(txt, y0 + 136); }
    return;
  }
  if (page === 'feel') {   // #423 (owner) TURNTABLE FEEL sliders, preset to the current physics
    const y0 = head('TURNTABLE FEEL', 'dj'), D = FEEL_DEF, keys = Object.keys(D);
    const row = (k, x, y, w, h) => { const r = D[k], auto = k === 'rel' && FEEL.rel < 0, v = auto ? relTimingMs() : FEEL[k];   // #829 RELEASE TIMING shows AUTO until set
      tSlider(g, x, y, w, h, r.label, (v - r.lo) / (r.hi - r.lo), auto ? `AUTO ${v} ms` : `${v} ${r.unit}`, f => setFeel(k, Math.round(r.lo + f * (r.hi - r.lo))), false, 170); };
    const reset = () => { for (const k of keys) setFeel(k, D[k].v); drawMixScreen(); };
    // #829 CALIBRATE: clicks play; tap the trigger with them (20 taps) and RELEASE TIMING is set to what was measured
    const calLbl = () => relCal.on ? `TAP TRIGGER ${relCal.taps.length}/20` : (relCal.msg && performance.now() - relCal.msgT < 8000 ? (FEEL.rel >= 0 && /ms \(/.test(relCal.msg) ? `CALIBRATED ${FEEL.rel} ms` : 'TRY AGAIN') : 'CALIBRATE TIMING');
    const calBtn = (x, y, w, h, fs) => btn(x, y, w, h, calLbl(), relCal.on, () => { if (relCal.on) relCalTap(); else relCalStart(); }, false, fs);
    // #829 EARS ONLY: the deck readouts hide BPM, pitch % and the beat dots, as on real decks (strobe dots and your ears)
    const earsBtn = (x, y, w, h, fs) => btn(x, y, w, h, settings.earsOnly ? 'EARS ONLY: ON' : 'EARS ONLY: OFF', !!settings.earsOnly, () => { settings.earsOnly = !settings.earsOnly; saveSettings(); drawMixScreen(); }, false, fs);
    if (relCal.on || (relCal.msg && performance.now() - relCal.msgT < 8000)) setTimeout(() => { if (toolsPage === 'feel') drawMixScreen(); }, 300);
    // #605 TARGET LIGHT: the pop-up lamp lights the platter only when enabled here (off by default: no accidental lamp while performing)
    const tlBtn = (x, y, w, h, fs) => btn(x, y, w, h, settings.targetLight ? 'TARGET LIGHT: ENABLED' : 'TARGET LIGHT: OFF', !!settings.targetLight, () => {
      settings.targetLight = !settings.targetLight; saveSettings();
      if (!settings.targetLight) for (const d of decks) { const t = d.g.userData.target; if (t) t.raised = false; }
      toast(settings.targetLight ? 'TARGET LIGHT enabled: press the lamp on a deck to raise it' : 'TARGET LIGHT off: the lamps stay down', 2200); drawMixScreen(); }, false, fs);
    if (P) {
      keys.forEach((k, i) => row(k, L, y0 + i * 52, R - L, 46));
      const yb = y0 + keys.length * 52 + 4, hw = (R - L - 8) / 2; btn(L, yb, hw, 40, 'RESET TO AS BUILT', false, reset, false, 15); tlBtn(L + hw + 8, yb, hw, 40, 15);   // #605
      calBtn(L, yb + 48, hw, 40, 15); earsBtn(L + hw + 8, yb + 48, hw, 40, 15);   // #829
      note((relCal.msg && performance.now() - relCal.msgT < 8000 ? relCal.msg + '. ' : '') + '100 % = as built. RELEASE TIMING: the delay between the beat you hear and your release. CALIBRATE: tap the trigger with the clicks.', yb + 106);
    } else {
      keys.forEach((k, i) => row(k, L, y0 + i * 27, R - L, 24));   // #424 / #455 / #829 eight bars
      const yb = y0 + keys.length * 27 + 2, bw = (R - L - 24) / 4;
      btn(L, yb, bw, 30, 'RESET TO AS BUILT', false, reset, false, 13);
      tlBtn(L + bw + 8, yb, bw, 30, 13);   // #605
      calBtn(L + 2 * (bw + 8), yb, bw, 30, 13); earsBtn(L + 3 * (bw + 8), yb, bw, 30, 13);   // #829
    }
    return;
  }
  if (page === 'pinchfit') {   // #422 (owner) sliders: the interaction sphere, the pinched hand / glove (lift, tilt, turn) and knob twist
    const y0 = head('PINCH FIT', 'handfit');
    let X = null; try { X = xr; } catch (e) {}
    const A = X ? X.handFit : {}, D = PINCH_FIT_DEF;
    const val = k => (A[k] != null ? A[k] : D[k].v);
    const set = (k, f) => { if (!X) return; const r = D[k]; X.setHandFit(k, Math.round(r.lo + f * (r.hi - r.lo))); };
    const keys = Object.keys(D);
    const row = (k, x, y, w, h) => { const r = D[k], v = val(k); tSlider(g, x, y, w, h, r.label, (v - r.lo) / (r.hi - r.lo), `${v > 0 && r.lo < 0 ? '+' : ''}${v} ${r.unit}`, f => set(k, f)); };
    if (P) {
      keys.forEach((k, i) => row(k, L, y0 + i * 50, R - L, 44));
      const yb = y0 + keys.length * 50 + 4;
      btn(L, yb, R - L, 40, 'RESET PINCH FIT', false, () => { if (X) for (const k of keys) X.setHandFit(k, D[k].v); drawMixScreen(); });
      note('Drag a bar with your fingertip. BALL: where the touch point sits on your index finger (mm). LIFT / TILT / TURN: the 3D hand or glove once it has pinched a knob or fader. TWIST: wrist turn for a knob from 0 to full.', yb + 58);
    } else {
      const cw = (R - L - 12) / 2, half = Math.ceil(keys.length / 2);
      keys.forEach((k, i) => row(k, L + (i < half ? 0 : cw + 12), y0 + (i % half) * 40, cw, 36));
      btn(L, y0 + half * 40 + 4, 200, 34, 'RESET PINCH FIT', false, () => { if (X) for (const k of keys) X.setHandFit(k, D[k].v); drawMixScreen(); });
    }
    return;
  }
  if (page === 'maker') {
    const y0 = head('RECORD MAKER', 'dj');
    const bmp = maker.artLabelBmp || (maker.image ? vpThumb('Images', maker.image) : null);   // #393
    let x0, cy0, rad;
    const k7 = maker.size === 7 ? 0.573 : 1;   // #261 the preview shrinks to 7" (175 / 305 mm)
    if (P) { rad = 92; drawDisc(g, W / 2, y0 + rad + 4, rad * k7, bmp, maker.name || 'BLANK', k7 < 1); x0 = L; cy0 = y0 + 2 * rad + 20; }
    else { rad = 106; drawDisc(g, L + rad + 4, y0 + rad + 18, rad * k7, bmp, maker.name || 'BLANK', k7 < 1); x0 = L + 2 * rad + 24; cy0 = y0; }
    const lw = P ? 0 : 70, bo = P ? 22 : 0, bw = Math.min(118, (R - x0 - lw - 12) / 3), row = (y, label) => {   // #349 portrait: the row name above its buttons, buttons full width
     g.fillStyle = '#dfe6f2'; g.font = '700 15px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, x0, y + (P ? 8 : 17)); g.textBaseline = 'alphabetic'; };
    const sub = (s, y) => { g.fillStyle = '#8c96a8'; g.font = '500 14px system-ui'; g.textAlign = 'left'; fitText2(g, s, x0 + lw, y, R - x0 - lw); };
    let y = cy0;
    row(y, 'SOUND');
    btn(x0 + lw, y + bo, bw, 34, 'SILENT', maker.kind === 'blank', () => { maker.kind = 'blank'; });
    btn(x0 + lw + bw + 6, y + bo, bw, 34, 'SONG…', maker.kind === 'song', () => setTools('pickSong'));
    btn(x0 + lw + 2 * (bw + 6), y + bo, bw, 34, 'CLIP…', maker.kind === 'clip', () => setTools('pickVideo'));
    sub(makerSourceText(), y + bo + 52); y += 64 + bo;
    row(y, 'LABEL');
    btn(x0 + lw, y + bo, bw, 34, 'PICTURE…', !!maker.image, () => setTools('pickImage'));
    btn(x0 + lw + bw + 6, y + bo, bw, 34, 'NO LABEL ART', !maker.image && !(maker.art && maker.art.label), () => { maker.image = null; if (maker.art) { maker.art.label = null; maker.artLabelBmp = null; } });
    btn(x0 + lw + 2 * (bw + 6), y + bo, bw, 34, maker.size === 7 ? 'SIZE: 7"  45' : 'SIZE: 12"', maker.size === 7, () => { maker.size = maker.size === 7 ? 12 : 7; });   // #261
    sub((maker.art ? artSummary() : maker.image ? 'Picture: ' + maker.image.replace(/\.[^.]+$/, '') : 'Plain red label with the name') + (maker.size === 7 ? '  ·  7" single, 45 rpm, needs the adapter, into the 45s list' : ''), y + bo + 52); y += 64 + bo;
    row(y, 'NAME');
    btn(x0 + lw, y + bo, bw, 34, 'NAME…', false, () => openKbd('RECORD NAME', maker.name, false, 32, t => { maker.name = t.trim(); }, 'maker'));
    btn(x0 + lw + bw + 6, y + bo, bw, 34, 'FETCH ART…', !!maker.art, openArtPage, false, 15);   // #393 Discogs / MusicBrainz
    g.fillStyle = maker.name ? '#ffffff' : '#56627a'; g.font = '600 17px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
    fitText2(g, maker.name || '(no name yet)', x0 + lw + 2 * bw + 20, y + bo + 17, R - x0 - lw - 2 * bw - 20); g.textBaseline = 'alphabetic';
    y += 46 + bo;
    const sh = P ? 52 : Math.min(52, H - y - 6);
    if (maker.msg && !maker.busy) {   // #225 the answer, on the tablet; tap to clear
      g.fillStyle = maker.msgOk ? '#1d7a3a' : '#8a2a1a'; g.fillRect(x0, y, R - x0, sh);
      g.fillStyle = '#fff'; g.font = '700 16px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText2Center(g, maker.msg, x0 + (R - x0) / 2, y + sh / 2 + 1, R - x0 - 16); g.textBaseline = 'alphabetic';
      VP_HIT.push({ x: x0, y, w: R - x0, h: sh, act: () => { maker.msg = ''; clearTimeout(makerMsgT); } });
    } else {   // #739 RE-LABEL beside STAMP RECORD: new pictures on the picked playlist record, in place (STAMP RECORD always presses a new record)
      const canRel = maker.kind === 'song' && maker.song && maker.song.rec && (maker.art || maker.image), rw = Math.round((R - x0 - 6) * 0.4);
      btn(x0, y, R - x0 - rw - 6, sh, maker.busy ? 'STAMPING…' : 'STAMP RECORD', maker.busy, maker.busy ? null : pressRecord, false, 22);
      btn(R - rw, y, rw, sh, 'RE-LABEL', false, maker.busy || !canRel ? null : relabelNow, !canRel, 20);
    }
    return;
  }
  if (page === 'pickSong') {
    const y0 = head('PICK A SONG', 'maker');
    const list = lib ? currentList() : [], rows = P ? 12 : 4, RH = 44, pages = Math.max(1, Math.ceil(list.length / rows)); pickPg = Math.min(pickPg, pages - 1);
    if (!list.length) note('No songs in the crate list. Load a library (start page) or pick a list on the crate first.', y0 + 20);
    else { g.fillStyle = '#56627a'; g.font = '500 13px system-ui'; g.textAlign = 'left'; fitText2(g, 'From the crate list: ' + (search.results ? 'search results' : lib.playlists[crateState.pl].path), L + 4, y0 + 6, R - L); }
    list.slice(pickPg * rows, pickPg * rows + rows).forEach((r, k) => {
      const y = y0 + 14 + k * RH, t = r.sides.A || r.sides.B, ok = t && !t.missing && !t.press;
      g.fillStyle = '#0d1422'; g.fillRect(L, y, R - L, RH - 6);
      g.fillStyle = ok ? '#dfe6f2' : '#56627a'; g.font = '600 16px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
      fitText2(g, `${r.title}${r.artist ? '  ·  ' + r.artist : ''}${r.bpm ? '  ·  ' + (+r.bpm).toFixed(0) + ' BPM' : ''}`, L + 10, y + (RH - 6) / 2, R - L - 20); g.textBaseline = 'alphabetic';
      if (ok) VP_HIT.push({ x: L, y, w: R - L, h: RH - 6, act: () => { maker.kind = 'song'; maker.song = { title: r.title, artist: r.artist || '', opfs: t.opfs || null, url: t.url || null, bpm: r.bpm || t.bpm || 0, duration: t.duration || r.duration || 0, rec: r, pl: search.results ? -1 : crateState.pl };   /* #738 the record it came from: STAMP with new art re-labels it */ if (!maker.name) maker.name = cleanText(r.title, 32); setTools('maker'); } });
    });
    const by = P ? H - 62 : H - 44;
    btn(L, by, 44, 36, '‹', false, () => { pickPg = Math.max(0, pickPg - 1); }, pickPg === 0);
    btn(L + 48, by, 44, 36, '›', false, () => { pickPg = Math.min(pages - 1, pickPg + 1); }, pickPg >= pages - 1);
    return;
  }
  if (page === 'art') {   // #393 FETCH ART: search Discogs / MusicBrainz, then open a release
    const tokOk = !!discogsToken();
    const y0 = head('FETCH ART', 'maker', { label: tokOk ? 'TOKEN' : 'TOKEN…', on: !tokOk && art.dg, act: () => openKbd('DISCOGS TOKEN (MIC / KEYS, paste)', '', false, 64, t => { if (t.trim()) { setDiscogsToken(t.trim()); makerSay('Discogs token kept on this headset', true, 3000); } }, 'art') });
    const per = P ? 9 : 4, pages = Math.max(1, Math.ceil(art.results.length / per)); art.pg = Math.min(art.pg, pages - 1);
    const qTxt = (x, y, w) => { g.fillStyle = art.q ? '#ffffff' : '#56627a'; g.font = '600 16px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle'; fitText2(g, art.q || 'ARTIST - TITLE', x, y + 17, w); g.textBaseline = 'alphabetic'; };
    const askQ = () => openKbd('ARTIST - TITLE', art.q, false, 60, t => { art.q = t.trim(); if (art.q) runArtSearch(); }, 'art');
    let ly;
    if (P) {
      btn(L, y0, 110, 34, 'SEARCH…', false, askQ); qTxt(L + 118, y0, R - L - 118);
      const w3 = (R - L - 12) / 3;
      btn(L, y0 + 40, w3, 34, 'DISCOGS', art.dg, () => { art.dg = !art.dg; }, false, 14);
      btn(L + w3 + 6, y0 + 40, w3, 34, 'MUSICBRAINZ', art.mb, () => { art.mb = !art.mb; }, false, 13);
      btn(L + 2 * (w3 + 6), y0 + 40, w3, 34, art.busy ? 'FINDING…' : 'FIND', art.busy, art.busy ? null : runArtSearch);
      ly = y0 + 84;
      btn(L, H - 62, 44, 36, '‹', false, () => { art.pg = Math.max(0, art.pg - 1); }, art.pg === 0);
      btn(L + 48, H - 62, 44, 36, '›', false, () => { art.pg = Math.min(pages - 1, art.pg + 1); }, art.pg >= pages - 1);
      if (art.results.length) { g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left'; g.fillText(`${art.pg + 1} / ${pages}`, L + 100, H - 40); }
    } else {
      const fx = R - 6 * 6 - 100 - 112 - 72 - 40 - 40;
      btn(L, y0, 96, 34, 'SEARCH…', false, askQ); qTxt(L + 104, y0, fx - L - 104);
      btn(fx + 6, y0, 100, 34, 'DISCOGS', art.dg, () => { art.dg = !art.dg; }, false, 14);
      btn(fx + 112, y0, 112, 34, 'MUSICBRAINZ', art.mb, () => { art.mb = !art.mb; }, false, 13);
      btn(fx + 230, y0, 72, 34, art.busy ? '…' : 'FIND', art.busy, art.busy ? null : runArtSearch);
      btn(R - 86, y0, 40, 34, '‹', false, () => { art.pg = Math.max(0, art.pg - 1); }, art.pg === 0);
      btn(R - 40, y0, 40, 34, '›', false, () => { art.pg = Math.min(pages - 1, art.pg + 1); }, art.pg >= pages - 1);
      ly = y0 + 42;
    }
    const RH = P ? 58 : 46;
    if (art.busy) note('Searching ' + [art.dg && 'Discogs', art.mb && 'MusicBrainz'].filter(Boolean).join(' and ') + '…', ly + 16);
    else if (!art.results.length) note(art.errors.length ? art.errors.join('  ·  ') : art.searched ? 'Nothing found. Try SEARCH… with ARTIST - TITLE (a dash between them), or switch a source on.'
      : (art.dg && !tokOk ? 'Discogs needs your token on this headset: TOKEN… (paste with MIC / KEYS), or open the app once with ?discogs=YOURTOKEN. ' : '') + 'SEARCH… type ARTIST - TITLE, then FIND. Vinyl pressings come first; pick one to choose its sleeve, label and back cover.', ly + 16);
    else {
      art.results.slice(art.pg * per, art.pg * per + per).forEach((rr, k) => {
        const y = ly + k * RH, h = RH - 6, th = h;
        g.fillStyle = '#0d1422'; g.fillRect(L, y, R - L, h);
        drawArtThumb(g, artThumb(rr.thumb, rr.src, artRedraw), L, y, th, th);
        g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillStyle = '#dfe6f2'; g.font = '600 16px system-ui'; fitText2(g, `${rr.title}${rr.artist ? '  ·  ' + rr.artist : ''}`, L + th + 10, y + h * 0.32, R - L - th - 20);
        g.fillStyle = rr.vinyl ? '#f1b650' : '#8c96a8'; g.font = '500 13px system-ui';
        fitText2(g, [rr.year, rr.format, rr.label, rr.src === 'mb' ? 'MUSICBRAINZ' : 'DISCOGS'].filter(Boolean).join('  ·  '), L + th + 10, y + h * 0.74, R - L - th - 20);
        g.textBaseline = 'alphabetic';
        VP_HIT.push({ x: L, y, w: R - L, h, act: () => openArtRelease(rr) });
      });
      if (art.errors.length) { g.fillStyle = '#c86a5a'; g.font = '500 12px system-ui'; g.textAlign = 'left'; fitText2(g, art.errors.join('  ·  '), L + 4, P ? H - 76 : H - 4, R - L - 8); }
    }
    return;
  }
  if (page === 'artpick') {   // #393 choose SLEEVE, LABEL A, BACK from the release's pictures
    const y0 = head('PICK THE ART', 'art');
    const rel = art.rel || {};
    const SL = [['front', 'SLEEVE'], ['label', 'LABEL A'], ['back', 'BACK']];
    const slot = (key, name, x, y, w, h) => {
      const on = art.slot === key, im = art.slots[key];
      g.fillStyle = on ? '#1f9d55' : '#1a2233'; g.fillRect(x, y, w, h);   // #700 selected = green
      const ts = h - 8; drawArtThumb(g, im ? artThumb(im.thumb, im.src, artRedraw) : null, x + 4, y + 4, ts, ts, !im);
      g.fillStyle = '#fff'; g.font = '700 15px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
      if (w - ts > 40) { fitText2(g, name, x + ts + 12, y + h * 0.36, w - ts - 16); g.fillStyle = on ? '#dcffe8' : '#8c96a8'; g.font = '500 12px system-ui'; fitText2(g, im ? 'tap a picture to change' : on ? 'tap a picture' : 'none', x + ts + 12, y + h * 0.7, w - ts - 16); }
      else { g.textAlign = 'center'; g.font = '700 12px system-ui'; g.fillText(name, x + w / 2, y + h - 10); }
      g.textBaseline = 'alphabetic';
      VP_HIT.push({ x, y, w, h, act: () => { art.slot = key; } });
    };
    let gx, gy, gw, gh, cols;
    if (P) {
      const sw = (R - L - 12) / 3; SL.forEach(([k, n], i) => slot(k, n, L + i * (sw + 6), y0, sw, 96));
      btn(L, H - 62, R - L - 100, 40, art.busy ? 'FETCHING…' : 'USE THIS ART', art.busy, art.busy ? null : useArt, !art.imgs.length, 18);
      gx = L; gy = y0 + 104; gw = R - L; gh = H - 70 - gy; cols = 3;
    } else {
      const sw = 214; SL.forEach(([k, n], i) => slot(k, n, L, y0 + i * 64, sw, 58));
      btn(L, y0 + 196, sw, 44, art.busy ? 'FETCHING…' : 'USE THIS ART', art.busy, art.busy ? null : useArt, !art.imgs.length, 18);
      gx = L + sw + 10; gy = y0; gw = R - gx; gh = H - 40 - gy; cols = Math.floor((gw + 6) / 84);
    }
    const ts = Math.floor((gw - (cols - 1) * 6) / cols), rowsN = Math.max(1, Math.floor((gh + 6) / (ts + 6)));
    const per = cols * rowsN, pages = Math.max(1, Math.ceil(art.imgs.length / per)); art.ipg = Math.min(art.ipg, pages - 1);
    if (art.busy && !art.imgs.length) note('Opening the release…', gy + 16);
    else if (!art.imgs.length) note(art.msg || 'This release has no pictures. BACK and pick another pressing.', gy + 16);
    art.imgs.slice(art.ipg * per, art.ipg * per + per).forEach((im, i) => {
      const x = gx + (i % cols) * (ts + 6), y = gy + Math.floor(i / cols) * (ts + 6);
      drawArtThumb(g, artThumb(im.thumb, im.src, artRedraw), x, y, ts, ts);
      const used = SL.filter(([k]) => art.slots[k] === im).map(([, n]) => n[0]).join(' ');
      if (im.kind !== 'other' || used) {
        const tag = used || im.kind;   // red S / L / B = in that slot; grey front / back / label = how the source names it
        g.font = '700 13px system-ui'; g.fillStyle = used ? '#c8202c' : 'rgba(5,7,12,0.75)'; g.fillRect(x + 2, y + 2, g.measureText(tag).width + 10, 20);
        g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(tag, x + 7, y + 13); g.textBaseline = 'alphabetic';
      }
      VP_HIT.push({ x, y, w: ts, h: ts, act: () => {
        if (art.slots[art.slot] === im) art.slots[art.slot] = null;   // tapped again: that slot is empty
        else { art.slots[art.slot] = im; const n = SL.findIndex(([k]) => k === art.slot); art.slot = SL[(n + 1) % 3][0]; }
      } });
    });
    const iy = P ? H - 18 : H - 30;
    g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left'; g.textBaseline = 'middle';
    const info = `${rel.title || ''}${rel.year ? ' (' + rel.year + ')' : ''}  ·  ${art.imgs.length} picture${art.imgs.length === 1 ? '' : 's'}${art.imgs.length && rel.src === 'discogs' ? '  ·  Discogs pictures are not named: check the label and back' : ''}`;
    if (P) { fitText2(g, info, L + 4, H - 12, R - L - 8); btn(R - 92, H - 62, 44, 40, '‹', false, () => { art.ipg = Math.max(0, art.ipg - 1); }, art.ipg === 0); btn(R - 44, H - 62, 44, 40, '›', false, () => { art.ipg = Math.min(pages - 1, art.ipg + 1); }, art.ipg >= pages - 1); }
    else { fitText2(g, info, gx + 4, iy + 12, gw - 100); btn(R - 86, iy - 4, 40, 32, '‹', false, () => { art.ipg = Math.max(0, art.ipg - 1); }, art.ipg === 0); btn(R - 40, iy - 4, 40, 32, '›', false, () => { art.ipg = Math.min(pages - 1, art.ipg + 1); }, art.ipg >= pages - 1); }
    g.textBaseline = 'alphabetic';
    if (art.msg && art.imgs.length) { g.fillStyle = '#c86a5a'; g.font = '600 13px system-ui'; g.textAlign = 'left'; fitText2(g, art.msg, gx + 4, P ? gy - 6 : iy - 8, gw - 8); }
    return;
  }
  if (page === 'desk') {   // #743 the VJ desk from the headset: the A / B sources, CUT / AUTO, AUTOPILOT, the scroller queue, a program thumbnail
    const y0 = head(P ? 'DESK' : 'VJ DESK', 'studio'), S = streamer, L_ = S && S.stuLink, st = deskRemote.st;
    const send = o => { const l = S && S.stuLink; if (l) l.ctl({ k: 'qdesk', ...o }); else toast('DirroVJ is not linked', 2000); };
    if (L_ && performance.now() - deskRemote.watchT > 2500) { deskRemote.watchT = performance.now(); L_.ctl({ k: 'qdesk', act: 'watch' }); }
    if (!L_ || !st || performance.now() - deskRemote.at > 8000) { note(!L_ ? 'DirroVJ is not linked: open dirrovj.html on the laptop and type the code.' : 'Waiting for the VJ desk on the laptop…', y0 + 24); return; }
    const SRC = [['quest', 'QUEST'], ['webcam', 'WEBCAM'], ['led', 'CYCLOWALL'], ['dverse', 'DIRROVERSE'], ['performer', 'PERFORMER'], ['fractal', 'FRACTAL'], ['comic', 'COMICS']];
    const isP = v => ['dancer', 'holo', 'dzcam', 'hocam'].includes(v), same = (bv, k) => k === 'performer' ? isP(bv) : bv === k;
    const tw = P ? R - L : R - L - 176, thW = P ? R - L : 168, thH = Math.round(thW * 9 / 16), thX = P ? L : R - thW, thY = P ? y0 : y0;
    {   // the program thumbnail
      g.fillStyle = '#05070c'; g.fillRect(thX, thY, thW, thH); const im = deskRemote.img;
      if (im && im.naturalWidth) g.drawImage(im, thX, thY, thW, thH); else { g.fillStyle = '#8c96a8'; g.font = '500 12px system-ui'; g.textAlign = 'center'; g.fillText('program…', thX + thW / 2, thY + thH / 2); }
      g.strokeStyle = '#33e070'; g.lineWidth = 2; g.strokeRect(thX + 1, thY + 1, thW - 2, thH - 2);
    }
    let y = P ? y0 + thH + 10 : y0; const rowH = P ? 40 : 30, gap = 4, cols = P ? 3 : SRC.length, lw = P ? 30 : 30, bw = (tw - lw - gap * cols) / cols, fs = P ? 12 : 11, rows = Math.ceil(SRC.length / cols);
    for (const bus of ['a', 'b']) {   // portrait: each bus on three rows (3 + 3 + 1)
      const live = bus === 'a' ? st.x < 1 : st.x > 0, cue = st.cue === bus;
      btnGreen = live && !cue; btn(L, y, lw, rows * rowH + (rows - 1) * gap, bus.toUpperCase(), live || cue, () => send({ act: 'cue', bus }), false, P ? 18 : 15); btnGreen = false;
      SRC.forEach(([k, lb], i) => btn(L + lw + gap + (i % cols) * (bw + gap), y + Math.floor(i / cols) * (rowH + gap), bw, rowH, lb, same(st[bus], k), () => send({ act: 'bus', bus, v: k }), false, fs));
      y += rows * (rowH + gap) + (P ? 4 : 0);
    }
    {   // CUT / AUTO, AUTOPILOT
      const A = st.ap || {}, c2 = P ? 2 : 4, w = (tw - (c2 - 1) * gap) / c2, at = i => [L + (i % c2) * (w + gap), y + Math.floor(i / c2) * (rowH + gap)];
      btn(...at(0), w, rowH, 'CUT', false, () => send({ act: 'cut' }), false, P ? 16 : 14);
      btn(...at(1), w, rowH, 'AUTO', false, () => send({ act: 'auto' }), false, P ? 16 : 14);
      btnGreen = !!A.on; btn(...at(2), w, rowH, A.on ? `AUTOPILOT${A.left ? ' · ' + A.left : ''}` : 'AUTOPILOT', !!A.on, () => send({ act: 'ap', v: { on: !A.on } }), false, P ? 14 : 12); btnGreen = false;
      btn(...at(3), w, rowH, `${A.bars || 16} BARS ⟳`, false, () => send({ act: 'ap', v: { bars: A.bars === 8 ? 16 : A.bars === 16 ? 32 : 8 } }), false, P ? 14 : 12);
      y += Math.ceil(4 / c2) * (rowH + gap) + 4;
    }
    g.textAlign = 'left'; g.font = `700 ${P ? 14 : 12}px system-ui`; g.fillStyle = '#8c96a8';
    fitText2(g, `SCROLLER QUEUE${st.bpm ? ' · ' + st.bpm.toFixed(1) + ' BPM' : ''}`, L + 2, y + 10, tw - 4); y += 16;
    const q = st.q || [], qh = P ? 44 : 26, maxQ = Math.max(1, Math.floor((H - 8 - y) / (qh + 4)));
    if (!q.length) { g.font = '500 12px system-ui'; g.fillStyle = '#6f7a8c'; g.fillText('Nothing waiting.', L + 2, y + 14); }
    q.slice(0, maxQ).forEach((it, i) => {
      const yy = y + i * (qh + 4), aw = P ? 96 : 76, xw = P ? 44 : 34;
      g.fillStyle = '#121824'; g.fillRect(L, yy, tw, qh); g.font = `500 ${P ? 13 : 12}px system-ui`; g.fillStyle = it.src === 'sms' ? '#f2a7f0' : '#9cc8ff';
      if (P) { fitText2(g, (it.src === 'sms' ? 'HOLOSMS ' : 'CHAT ') + (it.who || ''), L + 6, yy + 15, tw - aw - xw - 16); g.fillStyle = '#dfe6f2'; fitText2(g, it.t, L + 6, yy + 34, tw - aw - xw - 16); }
      else { g.fillStyle = '#dfe6f2'; fitText2(g, (it.who ? it.who + ': ' : '') + it.t, L + 6, yy + 17, tw - aw - xw - 16); }
      btnGreen = true; btn(L + tw - aw - xw - 4, yy, aw, qh, 'APPROVE', true, () => send({ act: 'approve', id: it.id }), false, P ? 14 : 11); btnGreen = false;
      btn(L + tw - xw, yy, xw, qh, '✕', false, () => send({ act: 'reject', id: it.id }), false, P ? 16 : 13);
    });
    return;
  }
  if (page === 'dverse') {   // #735 the DirroVerse scenes on the DirroVJ laptop: thumbnails and status from the desk, tap = that scene (on a bus)
    const y0 = head('DIRROVERSE', 'studio'), st = dvRemote.st, S = streamer, L_ = S && S.stuLink;
    if (L_ && dvRemote.asked !== L_) { dvRemote.asked = L_; L_.ctl({ k: 'qdv', act: 'list' }); }   // the desk fetches the studio's scene list
    if (!st || !L_) { note(!L_ ? 'DirroVJ is not linked: open dirrovj.html on the laptop and type the code.' : 'Waiting for the DirroVJ desk… (the SET studio must run on the laptop for scenes).', y0 + 24); return; }
    const onA = st.a === 'dverse', onB = st.b === 'dverse', air = (onA && st.x < 1) || (onB && st.x > 0), send = o => { const l = S.stuLink; if (l) l.ctl({ k: 'qdv', ...o }); else toast('DirroVJ is not linked', 2000); };
    const bw = P ? (R - L - 8) / 2 : 150, bh = 34;
    btn(R - 2 * bw - 6, y0, bw, bh, 'DIRROVERSE ON A', onA, () => send({ act: 'bus', bus: 'a' }), false, P ? 15 : 14);
    btn(R - bw, y0, bw, bh, 'DIRROVERSE ON B', onB, () => send({ act: 'bus', bus: 'b' }), false, P ? 15 : 14);
    g.textAlign = 'left'; g.font = `600 ${P ? 13 : 13}px system-ui`; g.fillStyle = air ? '#7dff9a' : '#dfe6f2';
    if (!P) fitText2(g, st.loading ? 'Loading ' + st.loading + '…' : st.set ? (air ? 'ON AIR: ' : 'LOADED: ') + st.set + (st.next ? ' · next ' + st.next : '') : (st.status || 'No scene loaded'), L + 2, y0 + 22, R - L - 2 * bw - 16);
    const list = st.list || [], COLS = P ? 2 : 4, PER = P ? 8 : 8, ty = y0 + bh + (P ? 26 : 8), CW = (R - L - (COLS - 1) * 8) / COLS, TH = P ? 62 : 64, CH = TH + 18;
    if (P) fitText2(g, st.set ? (air ? 'ON AIR: ' : 'LOADED: ') + st.set : (st.status || ''), L + 2, y0 + bh + 16, R - L - 4);
    if (!list.length) { note(st.status || 'No scenes: render a plate loop in the SET studio on the laptop.', ty + 20); return; }
    const pages = Math.max(1, Math.ceil(list.length / PER)); dvRemote.pg = Math.min(dvRemote.pg, pages - 1);
    list.slice(dvRemote.pg * PER, dvRemote.pg * PER + PER).forEach(([n, ok], i) => {
      const cx = L + (i % COLS) * (CW + 8), cy = ty + Math.floor(i / COLS) * (CH + 6), t = dvRemote.thumbs.get(n), cur = st.set === n;
      g.fillStyle = '#121824'; g.fillRect(cx, cy, CW, TH);
      if (t && t.complete && t.naturalWidth) { const s = Math.max(CW / t.naturalWidth, TH / t.naturalHeight), sw = CW / s, sh = TH / s; g.drawImage(t, (t.naturalWidth - sw) / 2, (t.naturalHeight - sh) / 2, sw, sh, cx, cy, CW, TH); }
      if (ok === 0) { g.fillStyle = 'rgba(5,7,12,0.6)'; g.fillRect(cx, cy, CW, TH); }
      const tag = st.loading === n ? ['LOADING…', '#ffd24a'] : cur ? (air ? ['ON AIR', '#40d080'] : ['LOADED', '#39a8ff']) : st.next === n ? ['NEXT', '#ffd24a'] : ok === 0 ? ['NO LOOP', '#8c96a8'] : null;
      if (tag) { g.font = '800 12px system-ui'; const tw = g.measureText(tag[0]).width + 12; g.fillStyle = tag[1]; g.fillRect(cx + 4, cy + 4, tw, 18); g.fillStyle = '#05070c'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(tag[0], cx + 10, cy + 13); g.textBaseline = 'alphabetic'; }
      if (cur) { g.strokeStyle = air ? '#40d080' : '#39a8ff'; g.lineWidth = 3; g.strokeRect(cx + 1.5, cy + 1.5, CW - 3, TH + 14); }
      g.fillStyle = cur ? '#fff' : ok === 0 ? '#6f7a8c' : '#b8c0cf'; g.font = '500 13px system-ui'; g.textAlign = 'left'; fitText2(g, n, cx + 2, cy + TH + 14, CW - 4);
      VP_HIT.push({ x: cx, y: cy, w: CW, h: CH, act: () => { if (ok === 0) { toast(n + ' has no plate loop yet: render one in the SET studio', 2500); return; } send({ act: 'load', set: n }); dvRemote.st = { ...st, loading: n }; drawMixScreen(); } });
    });
    const by = P ? H - 62 : H - 40;
    btn(L, by, 44, 34, '‹', false, () => { dvRemote.pg = Math.max(0, dvRemote.pg - 1); }, dvRemote.pg === 0);
    btn(L + 48, by, 44, 34, '›', false, () => { dvRemote.pg = Math.min(pages - 1, dvRemote.pg + 1); }, dvRemote.pg >= pages - 1);
    g.fillStyle = '#8c96a8'; g.font = '500 12px system-ui'; g.textAlign = 'left'; fitText2(g, `${list.length} scene${list.length === 1 ? '' : 's'}${st.verse ? ' · DirroVerse ' + st.verse : ''} · tap = load (it goes on the bus that is off air if DIRROVERSE is on neither)`, L + 100, by + 21, R - L - 104);
    return;
  }
  if (page === 'card') {   // #445 the stream's CARD: the main card (always the first slot), or any picture / animated GIF from IMAGES (sponsor, theme night, a QR code)
    const S = streamer, y0 = head('TWITCH CARD', 'stream');
    if (!S) { note('The card is part of the stream, which runs on the headset.', y0 + 20); return; }
    const COLS = P ? 2 : 4, PER = P ? 10 : 8, CW = (R - L - (COLS - 1) * 8) / COLS, TH = P ? 64 : 76, CH = TH + 20, cur = S.cardPic ? S.cardPic.name : '';
    const list = [{ main: true }, ...pickItems], pages = Math.max(1, Math.ceil(list.length / PER)); pickPg = Math.min(pickPg, pages - 1);
    list.slice(pickPg * PER, pickPg * PER + PER).forEach((it, i) => {
      const cx = L + (i % COLS) * (CW + 8), cy = y0 + Math.floor(i / COLS) * (CH + 6), on = it.main ? !cur : it.name === cur;
      g.fillStyle = '#121824'; g.fillRect(cx, cy, CW, TH);
      if (it.main) {
        g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '800 26px system-ui'; g.fillStyle = '#fff'; g.fillText('Dirro', cx + CW / 2 + 2, cy + TH / 2 - 8); g.textAlign = 'left'; g.fillStyle = '#e0202a'; g.fillText('DJ', cx + CW / 2 + 3, cy + TH / 2 - 8);
        g.textAlign = 'center'; g.font = '600 12px system-ui'; g.fillStyle = '#b9a3ff'; g.fillText('LIVE ON VINYL + TWITCH QR', cx + CW / 2, cy + TH - 12); g.textBaseline = 'alphabetic';
      } else {
        const t = vpThumb('Images', it.name);
        if (t && t !== 'loading') { const s = Math.min(CW / t.width, TH / t.height), w = t.width * s, h = t.height * s; g.drawImage(t, cx + (CW - w) / 2, cy + (TH - h) / 2, w, h); }
        if (/\.gif$/i.test(it.name)) { g.fillStyle = 'rgba(5,7,12,0.78)'; g.fillRect(cx + CW - 34, cy + TH - 20, 32, 18); g.fillStyle = '#ffd24a'; g.font = '800 12px system-ui'; g.textAlign = 'center'; g.fillText('GIF', cx + CW - 18, cy + TH - 7); }
      }
      if (on) { g.strokeStyle = '#39a8ff'; g.lineWidth = 4; g.strokeRect(cx + 2, cy + 2, CW - 4, TH + 16); if (S.source === 'card') { g.fillStyle = '#40d080'; g.fillRect(cx + 4, cy + 4, 62, 20); g.fillStyle = '#05070c'; g.font = '800 13px system-ui'; g.textAlign = 'left'; g.fillText('ON AIR', cx + 9, cy + 19); } }
      g.fillStyle = on ? '#fff' : '#b8c0cf'; g.font = '500 14px system-ui'; g.textAlign = 'left'; fitText2(g, it.main ? 'MAIN CARD' : it.name.replace(/\.[^.]+$/, ''), cx + 2, cy + TH + 15, CW - 4);
      VP_HIT.push({ x: cx, y: cy, w: CW, h: CH, act: async () => {
        if (it.main) { S.setCardPic(null); cardWallSet(null); try { localStorage.setItem('vire.cardPic', ''); } catch (e) {} }
        else { const f = await media.getFile('Images', it.name); if (!f || !(await S.setCardPic(f))) { toast('That picture would not open', 2500); return; } try { localStorage.setItem('vire.cardPic', it.name); } catch (e) {} cardWallSet(f); }
        S.setSource('card'); drawMixScreen();
      } });
    });
    const by = P ? H - 62 : H - 44;
    btn(L, by, 44, 36, '‹', false, () => { pickPg = Math.max(0, pickPg - 1); }, pickPg === 0);
    btn(L + 48, by, 44, 36, '›', false, () => { pickPg = Math.min(pages - 1, pickPg + 1); }, pickPg >= pages - 1);
    btn(R - 150, by, 150, 36, cardWall.on ? 'CYCLOWALL: ON' : 'CYCLOWALL: OFF', cardWall.on, () => { cardWall.on = !cardWall.on; try { localStorage.setItem('vire.cardWall', cardWall.on ? '1' : '0'); } catch (e) {} if (cardWall.on) { if (cardWall.file) cardWallSet(cardWall.file); } else if (ledMode === 'card') setLedMode(cardWall.prev && cardWall.prev !== 'card' ? cardWall.prev : 'off'); drawMixScreen(); }, false, 15);   // #446, #537
    g.fillStyle = '#8c96a8'; g.font = '500 13px system-ui'; g.textAlign = 'left';
    wrapText(g, 'Tap a picture or GIF (add them in IMAGES on the start page, or Library > Import on the phone). It goes to Twitch, DIRROTV and, with CYCLOWALL on, the CYCLOWALL and the phones (a GIF is cut to 64 frames for them). MAIN CARD is the DirroDJ card with the Twitch QR.', L + 104, by + 8, R - L - 270, 14, 3);
    return;
  }
  if (page === 'pickVideo' || page === 'pickImage') {
    const folder = page === 'pickVideo' ? 'Video' : 'Images';
    const y0 = head(page === 'pickVideo' ? 'PICK A CLIP' : 'PICK A LABEL PICTURE', 'maker');
    const COLS = P ? 2 : 4, PER = P ? 10 : 8, CW = (R - L - (COLS - 1) * 8) / COLS, TH = P ? 64 : 76, CH = TH + 20;
    const pages = Math.max(1, Math.ceil(pickItems.length / PER)); pickPg = Math.min(pickPg, pages - 1);
    if (!pickItems.length) note(`Nothing in ${folder === 'Video' ? 'VIDEO' : 'IMAGES'} on this headset yet. On the phone: Library, Import, then Push to Quest.`, y0 + 24);
    pickItems.slice(pickPg * PER, pickPg * PER + PER).forEach((it, i) => {
      const cx = L + (i % COLS) * (CW + 8), cy = y0 + Math.floor(i / COLS) * (CH + 6), t = vpThumb(folder, it.name);
      g.fillStyle = '#121824'; g.fillRect(cx, cy, CW, TH);
      if (t && t !== 'loading') { const s = Math.max(CW / t.width, TH / t.height), sw = CW / s, sh = TH / s; g.drawImage(t, (t.width - sw) / 2, (t.height - sh) / 2, sw, sh, cx, cy, CW, TH); }
      drawTypeBadge(g, cx + CW - 30, cy + TH - 22, folder === 'Video');
      g.fillStyle = '#b8c0cf'; g.font = '500 14px system-ui'; g.textAlign = 'left'; fitText2(g, it.name.replace(/\.[^.]+$/, ''), cx + 2, cy + TH + 15, CW - 4);
      VP_HIT.push({ x: cx, y: cy, w: CW, h: CH, act: () => { if (folder === 'Video') { maker.video = it.name; maker.kind = 'clip'; if (!maker.name) maker.name = cleanText(it.name.replace(/\.[^.]+$/, ''), 32); } else maker.image = it.name; setTools('maker'); } });
    });
    const by = P ? H - 62 : H - 44;
    btn(L, by, 44, 36, '‹', false, () => { pickPg = Math.max(0, pickPg - 1); }, pickPg === 0);
    btn(L + 48, by, 44, 36, '›', false, () => { pickPg = Math.min(pages - 1, pickPg + 1); }, pickPg >= pages - 1);
  }
}
// #224 a tiny type badge for thumbnails (lower right): a camcorder for videos, a picture for images
function drawTypeBadge(g, x, y, video) {
  g.fillStyle = 'rgba(5,7,12,0.78)'; g.beginPath(); g.roundRect(x - 2, y - 2, 28, 20, 4); g.fill();
  g.fillStyle = '#e8ecf3'; g.strokeStyle = '#e8ecf3'; g.lineWidth = 1.6;
  if (video) {   // body + lens cone
    g.beginPath(); g.roundRect(x + 2, y + 4, 14, 10, 2); g.fill();
    g.beginPath(); g.moveTo(x + 17, y + 9); g.lineTo(x + 23, y + 5); g.lineTo(x + 23, y + 13); g.closePath(); g.fill();
  } else {       // frame, sun, mountain
    g.strokeRect(x + 2, y + 2, 20, 14);
    g.beginPath(); g.arc(x + 8, y + 7, 2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x + 3, y + 15); g.lineTo(x + 10, y + 9); g.lineTo(x + 14, y + 12); g.lineTo(x + 17, y + 10); g.lineTo(x + 21, y + 15); g.closePath(); g.fill();
  }
}

function drawMixScreen() {
  navTrack();   // #363
  syncShowFromRoom();   // #401 one switch per object
  syncScrMap();   // #617
  if (toolsPage) { drawToolsPage(); holdMarks(); scr().commit(); return; }   // #224 (#773 hold marks on buttons with a long press)
  if (videoPage) { drawVideoPage(); holdMarks(); scr().commit(); return; }   // #185
  const { g, canvas: c } = scr(); const W = c.width, H = c.height, P = portrait();
  const sp = settings.spect === 'on' && spect ? spect.ui() : null;   // #164/#167: MR GUI toggle
  g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H);
  SP_HIT.length = 0;
  const on = ledMode !== 'off';   // VIDEO is red while the LED wall plays
  if (P) {   // #198 portrait: MR GUI and VIDEO get a strip of their own on top, the decks are stacked under it
    // (keep clear of the silver corner L: #202 it is top-left when held +x edge up, bottom-right the other way)
    const TOP = 76, ph = (H - TOP - 12) / 2, w = 120, h = 40, y = 28;
    for (const d of decks) drawDeckPanel(g, d, 6, TOP + d.i * (ph + 6), W - 12, ph, true);
    // Gemini_acid: REC MASTER moved to top right of Deck A display in portrait
    drawRecMaster(g, W - 14 - 110, TOP + 6, 110, 28, 14);
    drawTakesBtn(g, W - 14 - 110 - 6 - 78, TOP + 6, 78, 28, 14);   // #637
    const bw = 80, vw = 84, vx = W - 14 - bw - 6 - vw;   // #363 BACK top right, VISUALS left of it
    drawTopBtn(g, W - 14 - bw, y, bw, h, '◀ BACK', false, !navCan(), 18);
    if (navCan()) SP_HIT.push({ x: W - 14 - bw - 3, y: y - 8, w: bw + 9, h: h + 16, act: navBack });
    drawTopBtn(g, vx, y, vw, h, 'PREVIEW', monOn);   // #389 VISUALS moved to VJ TOOLS; PREVIEW is the master button
    SP_HIT.push({ x: vx - 3, y: y - 8, w: vw + 6, h: h + 16, act: () => setMonitor(!monOn) });
    // #537 MR GUI removed from Deck A top bar (unneeded on mixer screen)
    { const S = streamer, bw3 = (W - 40 - 3 * 6) / 4, by3 = H - 96;   // #389 STREAM, CLY3DTV, STUDIO on a row above TOOLS / RESET MIX; #439 + WALL
      [['VISUALS', cycloState() === 'on', () => setVideoPage(true), false], [twLbl(S).replace('SHOWTIME!', 'SHOW TIME!'), twOn(S), () => setTools('stream'), !S], [(() => { const Pv = vidRec(), armed = Pv && Pv.on && performance.now() - vidArm < 3000; return armed ? 'TAP: STOP' : Pv && Pv.on ? '● ' + vidTime(Pv.sec) : Pv && Pv.starting ? 'REC…' : 'VIDREC'; })(), !!(vidRec() && vidRec().on), vidRecTap, !(S && S.stuLink)], ['SETUP', !!(dirro && dirro.on), () => setTools('setup'), false]].forEach(([l, o, a, dim], i) => {   // #771
        const bx3 = 20 + i * (bw3 + 6); drawTopBtn(g, bx3, by3, bw3, 36, l, o, dim, 13); if (!dim) SP_HIT.push({ x: bx3 - 3, y: by3 - 4, w: bw3 + 6, h: 44, act: a }); });
    }
    drawTopBtn(g, 20, H - 52, 64, 36, 'DJ TOOLS', false, false, 13);   // #771 was TOOLS
    SP_HIT.push({ x: 14, y: H - 60, w: 74, h: 52, act: () => setTools('dj') });
    drawResetMix(g, 90, H - 52, 82, 36);   // #254
    drawLoopMainBtn(g, 178, H - 52, 48, 36, 14); SP_HIT.push({ x: 175, y: H - 60, w: 54, h: 52, act: () => setTools('looper') });   // #470
    // Gemini_acid: ACID button on portrait bottom bar right
    drawTopBtn(g, 232, H - 52, W - 20 - 232, 36, acidUI.running ? '● ACID' : 'ACID', acidUI.running, false, 15);
    SP_HIT.push({ x: 229, y: H - 60, w: W - 20 - 226, h: 52, act: () => setTools('acid') });
    drawPin(g, W - 26 - 150, H - 142, 150, 34);   // #210 (#470: above the button rows, LOOP took its place)
    scr().commit(); return;
  }
  for (const d of decks) drawDeckPanel(g, d, d.i ? W / 2 + 6 : 6, 6, W / 2 - 12, H - 12, false);
  drawPin(g, W - 14 - 120, H - 82, 120, 30);   // #210 (#470 narrower: LOOP joined the bottom bar; #598 up above the bar, REC MASTER took its place)
  { // Gemini_acid: REC MASTER moved to Deck A display top right
    const w = 120, h = 28, y = 12, x = W / 2 - 14 - w;
    drawRecMaster(g, x, y, w, h, 15);
    drawTakesBtn(g, x - 8 - 84, y, 84, h, 15);   // #637
  }
  { // #185 VIDEO: deck B's top row (was the #176 LED WALL switch, which is on the Video page now)
    const w = 108, h = 28, y = 12, bw = 96, bx = W - 14 - bw, x = bx - 8 - w;   // #202 clear of the corner L; #363 BACK at the right, VISUALS left of it
    drawTopBtn(g, bx, y, bw, h, '◀ BACK', false, !navCan(), 18);
    if (navCan()) SP_HIT.push({ x: bx - 4, y: 4, w: bw + 8, h: h + 16, act: navBack });
    drawTopBtn(g, x, y, w, h, 'PREVIEW', monOn);   // #389
    SP_HIT.push({ x: x - 6, y: 4, w: w + 10, h: h + 16, act: () => setMonitor(!monOn) });
  }
  { // #389 bottom menu bar: TOOLS, RESET MIX, STREAM, CLY3DTV, STUDIO
    const h = 28, y = H - 40, gap = 6; let x = 14;
    const S = streamer, tb = (label, on, act, dim, w) => { drawTopBtn(g, x, y, w, h, label, on, dim); if (!dim) SP_HIT.push({ x: x - 3, y: y - 8, w: w + 6, h: h + 14, act }); x += w + gap; };
    drawResetMix(g, x, y, 88, h); x += 88 + gap;   // #254
    tb('VISUALS', cycloState() === 'on', () => setVideoPage(true), false, 80);   // #771 the bar: VISUALS, SHOWTIME!, PORTALS, DJ TOOLS, SETUP
    tb(twLbl(S), twOn(S), () => setTools('stream'), !S, 104);
    { const Pv = vidRec(); tb((() => { const Pv = vidRec(), armed = Pv && Pv.on && performance.now() - vidArm < 3000; return armed ? 'TAP: STOP' : Pv && Pv.on ? '● ' + vidTime(Pv.sec) : Pv && Pv.starting ? 'REC…' : 'VIDREC'; })(), !!(Pv && Pv.on) && (performance.now() - vidArm < 3000 || Math.floor(performance.now() / 600) % 2 === 0), vidRecTap, !(S && S.stuLink), 92); }   // #772 VIDREC back on the bar (PORTALS moved to SHOWTIME!)
    tb('DJ TOOLS', false, () => setTools('dj'), false, 102);
    tb('SETUP', !!(dirro && dirro.on), () => setTools('setup'), false, 68);
    // #771 VIDREC and DIRROVJ moved into SHOWTIME! (SEND TO), CYCLOWALL into VISUALS
    drawLoopMainBtn(g, x, y, 70, h, 17); SP_HIT.push({ x: x - 3, y: y - 8, w: 76, h: h + 14, act: () => setTools('looper') }); x += 70 + gap;   // #470 LOOP: state colour, opens the LOOPER page
    // Gemini_acid: ACID button placed where REC MASTER currently was at the bottom right
    tb(acidUI.running ? '● ACID' : 'ACID', acidUI.running, () => setTools('acid'), false, 66);
    if (testState.fps) {   // #258 live frame rate (kept for the console: window.vire)
      const st = fpsStats(); g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = '700 15px system-ui';
      g.fillStyle = !st ? '#8c96a8' : st.drops > 3 ? '#ff5050' : st.drops ? '#f1b650' : '#40d080';
      fitText2(g, st ? `${st.fps} fps · ${st.drops} dropped / 10 s · worst ${st.worst.toFixed(0)} ms` : 'measuring…', x + 6, y + h / 2, W - 180 - x); g.textBaseline = 'alphabetic';
    }
  }
  // #537 MR GUI removed from Deck A top row (unneeded on tablet remote mixer screen)
  mixScreen.commit();
}
// #254 RESET MIX (owner): PAN, EQ, FILTER and TRIM back to the middle, split cue off; gains ramp in ~50 ms (engine
// _ramp, worklet pan easing) so nothing clicks. Playback, records, faders, crossfader and pitch are left alone.
// Two taps within 3 s, like GEAR HERE, so a stray poke mid-mix can't flatten the EQ.
let resetArm = 0;
function resetMix() {
  for (const ch of ['A', 'B']) for (const k of ['trim', 'hi', 'mid', 'low', 'filter', 'pan']) setMix(`${ch}.${k}`, 0.5);
  if (splitCue) { splitCue = false; engine.setSplitCue(false); }
  toast('Mix reset: PAN, EQ, FILTER, TRIM centred, split cue off', 2000);
}
function drawResetMix(g, x, y, w, h) {
  const armed = performance.now() - resetArm < 3000;
  g.fillStyle = armed ? '#c8202c' : '#2a3140'; g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = armed ? '#fff' : '#c9ced8'; 
  btnLabel(g, armed ? 'TAP AGAIN' : 'RESET MIX', x, y, w, h, 15);   // #349 g.textBaseline = 'alphabetic';
  SP_HIT.push({ x, y: y - 4, w, h: h + 8, act: () => { if (performance.now() - resetArm < 3000) { resetArm = 0; resetMix(); drawMixScreen(); } else { resetArm = performance.now(); drawMixScreen(); setTimeout(drawMixScreen, 3100); } } });
}
// #598 REC MASTER: one tap starts, stopping takes two taps within 3 s (a stray poke can't end a set's recording)
let recArm = 0;
function drawRecMaster(g, x, y, w, h, fs = 15) {
  const on = masterRec.on, armed = on && performance.now() - recArm < 3000, t = masterRec.secs, hh = Math.floor(t / 3600), mm = Math.floor(t / 60) % 60, ss = Math.floor(t) % 60;
  const time = (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
  g.fillStyle = on ? (armed ? '#ff4040' : '#c8202c') : masterRec.busy ? '#3a4252' : '#2a3140'; g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = on ? '#fff' : '#c9ced8';
  btnLabel(g, armed ? 'TAP TO STOP' : on ? '● REC ' + time : masterRec.busy ? 'SAVING…' : 'REC MASTER', x, y, w, h, fs); g.textBaseline = 'alphabetic';
  SP_HIT.push({ x, y: y - 4, w, h: h + 8, act: () => {
    if (masterRec.busy) return;
    if (!masterRec.on) { if (!splitCue) toast('REC MASTER on. Tip: turn split cue on so the Quest\'s own video has the master on its left channel (for syncing in the edit)', 4500); masterRec.start(); return; }
    if (performance.now() - recArm < 3000) { recArm = 0; masterRec.stop(); } else { recArm = performance.now(); setTimeout(drawMixScreen, 3100); }
    drawMixScreen();
  } });
}
function drawTakesBtn(g, x, y, w, h, fs = 15) {   // #637 / #796 TAKES: the last recordings (Master WAVs + GOPRO 2 MP4s) in storage to Downloads (in VR: offered on leaving it)
  const n = masterRec.pending.length + (goproRec ? goproRec.pending.length : 0);
  g.fillStyle = n ? '#4a2a10' : '#2a3140'; g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = n ? '#ffb070' : '#c9ced8';
  btnLabel(g, n ? `TAKES ${n}` : 'TAKES', x, y, w, h, fs); g.textBaseline = 'alphabetic';
  SP_HIT.push({ x, y: y - 4, w, h: h + 8, act: () => { if (!masterRec.busy) masterRec.saveTakes(goproRec && goproRec.on ? goproRec.name : null).then(drawMixScreen); } });
}
// #210 GEAR HERE (in XR): tap twice within 3 s; a small pin status beside it
function drawPin(g, x, y, w, h) {
  if (!renderer.xr.isPresenting) return;
  const armed = performance.now() - gearHereArm < 3000;
  g.fillStyle = armed ? '#c8202c' : '#2a3140'; g.fillRect(x, y, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = armed ? '#fff' : '#c9ced8'; 
  btnLabel(g, armed ? 'TAP AGAIN' : 'GEAR HERE', x, y, w, h, 15);   // #349
  g.textAlign = 'right'; g.font = '600 13px system-ui'; g.fillStyle = /^pinned/.test(anchorMsg) ? '#40d080' : '#c9a040';
  g.fillText(anchorMsg ? (anchorMsg.length > 26 ? anchorMsg.slice(0, 25) + '…' : anchorMsg) : 'not pinned', x - 8, y + h / 2 + 1); g.textBaseline = 'alphabetic';
  SP_HIT.push({ x, y: y - 4, w, h: h + 8, act: () => { if (performance.now() - gearHereArm < 3000) { gearHereArm = 0; gearHere(); } else { gearHereArm = performance.now(); setTimeout(drawMixScreen, 3100); } } });
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---- #210 spatial anchor: all the gear (the rig) is pinned to the real room with a WebXR anchor, so re-centring,
// taking the headset off or walking out of the boundary no longer moves it. The anchor is kept (persistent handle,
// Quest Browser) and restored next session in the same room; up to 6 rooms are remembered (newest first). If no saved
// anchor restores, the rig starts where it always did and a new anchor is made there. GEAR HERE (mixer screen, tap
// twice) brings all the gear in front of you, facing you, and re-pins it. Only the anchor's heading is used: the rig
// stays upright on the floor.
const ANCH_KEY = 'vire.rigAnchors';
let rigAnchor = null, anchorPending = false, anchorBusy = false, anchorMsg = '', gearHereArm = 0;
const _aq = new THREE.Quaternion(), _ae = new THREE.Euler();
const anchorList = () => { try { return JSON.parse(localStorage.getItem(ANCH_KEY) || '[]'); } catch { return []; } };
const saveAnchorList = l => { try { localStorage.setItem(ANCH_KEY, JSON.stringify(l.slice(0, 6))); } catch {} };
async function anchorSetup(session) {
  rigAnchor = null; anchorPending = false; anchorMsg = '';
  if (!(window.XRFrame && XRFrame.prototype.createAnchor)) { anchorMsg = 'no anchors in this browser'; drawMixScreen(); return; }
  if (session.restorePersistentAnchor) for (const id of anchorList()) {
    try {
      const a = await session.restorePersistentAnchor(id);
      if (a) { a._id = id; rigAnchor = a; anchorMsg = 'pinned'; toast('Gear is where you left it in this room (pinned)', 3000); drawMixScreen(); return; }
    } catch {}
  }
  anchorPending = true;   // made at the rig's current pose on the next XR frame (createAnchor needs a frame)
}
async function anchorCreate(xf) {
  anchorPending = false; anchorBusy = true;
  try {
    rig.updateMatrixWorld();
    const p = rig.position, q = rig.quaternion;
    const a = await xf.createAnchor(new XRRigidTransform({ x: p.x, y: p.y, z: p.z }, { x: q.x, y: q.y, z: q.z, w: q.w }), renderer.xr.getReferenceSpace());
    rigAnchor = a; anchorMsg = 'pinned';
    if (a.requestPersistentHandle) {
      try { const id = await a.requestPersistentHandle(); a._id = id; const l = anchorList().filter(x => x !== id); l.unshift(id); saveAnchorList(l); }
      catch (e) { anchorMsg = 'pinned (this session only)'; }
    } else anchorMsg = 'pinned (this session only)';
  } catch (e) { anchorMsg = 'not pinned: ' + e.message; }
  anchorBusy = false; drawMixScreen();
}
function anchorFollow() {   // per XR frame: the rig sits on the anchor (position + heading only)
  const xf = renderer.xr.getFrame && renderer.xr.getFrame(); if (!xf) return;
  if (anchorPending && !anchorBusy) { anchorCreate(xf); return; }
  if (!rigAnchor) return;
  let pose = null; try { pose = xf.getPose(rigAnchor.anchorSpace, renderer.xr.getReferenceSpace()); } catch {}
  if (!pose) return;   // not tracked this frame: keep the last pose
  const t = pose.transform;
  rig.position.set(t.position.x, t.position.y, t.position.z);
  _aq.set(t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w); _ae.setFromQuaternion(_aq, 'YXZ');
  rig.rotation.set(0, _ae.y, 0);
}
function gearHere() {   // all the gear in front of the DJ, facing them, then a new anchor there
  const s = renderer.xr.getSession(); if (!s) { toast('Enter XR first'); return; }
  const old = rigAnchor; rigAnchor = null;
  if (old) { try { old.delete(); } catch {} if (old._id) { if (s.deletePersistentAnchor) s.deletePersistentAnchor(old._id).catch(() => {}); saveAnchorList(anchorList().filter(x => x !== old._id)); } }
  const xc = renderer.xr.getCamera(); xc.updateMatrixWorld();
  const head = new THREE.Vector3().setFromMatrixPosition(xc.matrixWorld), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(xc.getWorldQuaternion(new THREE.Quaternion()));
  const yaw = Math.atan2(-fwd.x, -fwd.z);
  rig.rotation.set(0, yaw, 0);
  const off = new THREE.Vector3(-0.05, 0, -0.62).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);   // the usual start offset, turned with you
  rig.position.set(head.x + off.x, 0, head.z + off.z);
  anchorPending = !!(window.XRFrame && XRFrame.prototype.createAnchor); anchorMsg = anchorPending ? 'pinning…' : 'not pinned';
  toast('Gear moved in front of you' + (anchorPending ? ' and pinned to the room' : ''), 3000); drawMixScreen();
}

// #626 ROOM HERE: like GEAR HERE, but keyed to the flight case: the whole rig (gear, portals, roof, props) turns and
// moves so the flight case stands in front of you, facing you, at your current spot; heights stay as they are (the
// rig stays on the floor), then it is re-pinned to the room. ROOMS: five saved rooms (localStorage bundles).
var roomHereArm = 0, roomArm = { k: '', t: 0 };
function roomHereTap() {
  const now = performance.now();
  if (now - roomHereArm < 3000) { roomHereArm = 0; roomHere(); } else { roomHereArm = now; toast('ROOM HERE: tap again to bring the room to where you stand', 2500); }
  drawMixScreen();
}
function roomHere() {
  const s = renderer.xr.getSession(); if (!s) { toast('ROOM HERE works in the headset (enter XR first)', 2500); return; }
  const c = cases.caseA; if (!c) { gearHere(); return; }
  const old = rigAnchor; rigAnchor = null;
  if (old) { try { old.delete(); } catch {} if (old._id) { if (s.deletePersistentAnchor) s.deletePersistentAnchor(old._id).catch(() => {}); saveAnchorList(anchorList().filter(x => x !== old._id)); } }
  const xc = renderer.xr.getCamera(); xc.updateMatrixWorld();
  const head = new THREE.Vector3().setFromMatrixPosition(xc.matrixWorld), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(xc.getWorldQuaternion(new THREE.Quaternion())); fwd.y = 0;
  if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1); fwd.normalize();
  const yaw = Math.atan2(-fwd.x, -fwd.z), g = c.group;
  // the case's front faces the DJ (+z in the rig), so the rig turns by your heading minus the case's own turn in the rig
  const rigYaw = yaw - g.rotation.y, target = head.clone().addScaledVector(fwd, 0.38 + c.D / 2);   // case centre: its front edge ~38 cm ahead of you
  rig.rotation.set(0, rigYaw, 0);
  const off = new THREE.Vector3(g.position.x, 0, g.position.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rigYaw);
  rig.position.set(target.x - off.x, rig.position.y, target.z - off.z);
  anchorPending = !!(window.XRFrame && XRFrame.prototype.createAnchor); anchorMsg = anchorPending ? 'pinning…' : 'not pinned';
  toast('Room brought to you: flight case in front' + (anchorPending ? ', pinned to this spot' : ''), 3000); drawMixScreen();
}
// #627 CASE: TRAY / FULL (ROOMS page): the flight case shrinks to lid height (10 cm) so it carries the gear like a tray
// (grip its front handle to lift it onto a real table), or goes back to its full height standing on the floor.
function caseTrayToggle() {
  const c = cases.caseA; if (!c) return;
  if (c.H > 0.15) { try { localStorage.setItem('vire.caseFullH', String(c.H)); } catch {} stage.resize('caseA', c.W, c.D, 0.1); toast('Flight case as a TRAY: grip its front handle to carry the gear, lift it onto a table', 3500); }
  else { let h = 0.88; try { h = parseFloat(localStorage.getItem('vire.caseFullH')) || 0.88; } catch {} c.group.position.y = 0; stage.resize('caseA', c.W, c.D, h); toast('Flight case back to full height, on the floor', 2500); }
  stage.save(); drawMixScreen();
}
const ROOMS_KEY = 'vire.rooms', ROOM_KEYS = ['vire.portals', 'vire.night', 'vire.dome', 'vire.fx.floats', 'vire.fx.water', 'vire.movieprops', 'vire.movieprops.cam'];
const ROOM_SET = ['skyMedia', 'skyFile', 'skyH', 'skyTurn', 'skyType', 'skyKey', 'env', 'sky', 'domeLight', 'arSoft', 'panoRate'];
function roomsList() { try { const a = JSON.parse(localStorage.getItem(ROOMS_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
function roomSlotTap(what, i) {
  const k = what + i, now = performance.now();
  if (roomArm.k !== k || now - roomArm.t > 3000) { roomArm = { k, t: now }; drawMixScreen(); return; }
  roomArm = { k: '', t: 0 };
  if (what === 'save') roomSave(i); else roomLoad(i);
  drawMixScreen();
}
function roomSave(i) {
  const keys = {}; for (const k of ROOM_KEYS) { const v = localStorage.getItem(k); if (v != null) keys[k] = v; }
  const set = {}; for (const k of ROOM_SET) if (settings[k] !== undefined) set[k] = settings[k];
  const n = portals ? portals.n : 0, sky = (settings.skyMedia || '').split('/').pop() || (settings.skyFile || '').split(':')[0] || 'no sky';
  const d = new Date(), info = `${d.toLocaleDateString()} ${d.toLocaleTimeString().slice(0, 5)} · ${portals && portals.on ? n + ' portal' + (n > 1 ? 's' : '') : 'portals off'} · ${dome.on ? 'dome: ' + sky : 'no dome'}${night && night.S.on ? ' · night' : ''}`;
  const list = roomsList(); while (list.length < 5) list.push(null);
  list[i] = { v: 1, t: Date.now(), info, keys, set };
  try { localStorage.setItem(ROOMS_KEY, JSON.stringify(list)); toast(`ROOM ${i + 1} saved`, 1800); }
  catch (e) { toast('Could not save the room: storage is full (movie props with pictures take the most room)', 4000); }
}
function roomLoad(i) {
  const r = roomsList()[i]; if (!r) return;
  try {
    for (const k of ROOM_KEYS) { if (r.keys && r.keys[k] != null) localStorage.setItem(k, r.keys[k]); else localStorage.removeItem(k); }
    Object.assign(settings, r.set || {}); saveSettings();
    sessionStorage.setItem('vire.roomLoaded', String(i + 1));
  } catch (e) { toast('Could not load the room: ' + e.message, 3500); return; }
  toast(`Loading ROOM ${i + 1}…`, 1500);
  setTimeout(() => location.reload(), 600);
}
setTimeout(() => { let n = null; try { n = sessionStorage.getItem('vire.roomLoaded'); sessionStorage.removeItem('vire.roomLoaded'); } catch {} if (n) toast(`ROOM ${n} loaded. Enter the headset and press ROOM HERE where you stand.`, 6000); }, 2500);

// ------------------------------------------------------------------ frame loop
const clock = new THREE.Clock();
const camFwd = new THREE.Vector3(), camDown = new THREE.Vector3(), camRight = new THREE.Vector3();
const qFace = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.35, 0, 0));
const qHoldXR = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)); // disc +Y -> hand +X
const qHoldXR2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)); // #363 disc +Y -> hand -X
const _hx = new THREE.Vector3(), _hh = new THREE.Vector3();
const _holdOff = new THREE.Vector3();

function wrapPi(a) { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; }
// #258 flicker hunt (owner): temporary test switches on the TOOLS page. GLASS TEST hides the tablet's glass plate;
// CAM 2ND FRAME draws AVACAM every 2nd headset frame (45 fps at 90 Hz) instead of every 3rd; FPS shows the real frame
// rate and the frames that took over 1.5x the usual time (dropped) in the last 10 s, on the tablet's main page.
const testState = { glass: false, cam2: false, fps: false };
const fpsLog = [];   // frame start times (ms), last 10 s
function fpsStats() {
  const now = performance.now(); while (fpsLog.length && now - fpsLog[0] > 10000) fpsLog.shift();
  if (fpsLog.length < 10) return null;
  const d = []; for (let i = 1; i < fpsLog.length; i++) d.push(fpsLog[i] - fpsLog[i - 1]);
  const srt = [...d].sort((a, b) => a - b), med = srt[srt.length >> 1];
  const last1 = fpsLog.filter(t => now - t < 1000).length;
  return { fps: last1, med, drops: d.filter(x => x > med * 1.5).length, worst: srt[srt.length - 1] };
}
function setTest(k) {
  testState[k] = !testState[k];
  if (k === 'glass' && mixer.userData.screenGlass) mixer.userData.screenGlass.visible = !testState.glass;
  if (k === 'fps') { clearInterval(setTest.iv); if (testState.fps) setTest.iv = setInterval(drawMixScreen, 1000); }
  drawMixScreen();
}
// #418 (owner: Full VR drops back to the 2D page). A throw anywhere in the frame skipped renderer.render, so the headset
// got no new frame and Quest Browser leaves immersive mode after a few empty frames. Now the frame always renders; the
// first error of each XR session is kept (xrDiag) and shown when the session ends.
const xrDiag = { t0: 0, frames: 0, err: '', errN: 0, mode: '' };
let frameT = 0;   // #423 the frame's own timestamp (XR: the headset frame time), for stamping hand readings
function frame(t) {
  if (t) frameT = t;
  if (renderer.xr.isPresenting) xrDiag.frames++;
  try { frameBody(); }
  catch (e) {
    xrDiag.errN++;
    if (!xrDiag.err) { xrDiag.err = (e && e.message || String(e)) + ' @ ' + ((e && e.stack || '').split('\n').find(l => /\.js:\d+/.test(l)) || '').trim().replace(/^at /, '').replace(/https?:\/\/[^ )]*\//, ''); console.error('frame', e); }
    try { renderer.render(scene, camera); } catch {}
  }
}
function frameBody() {
  // #440: tablet parts added later (lid, glass, corner L) and the slipmats never get edge-culled in the headset
  if ((frameBody._n = (frameBody._n || 0) + 1) % 60 === 1) {
    const nc = o => { if (o.isMesh) padCull(o); };
    mixer.userData.tablet && mixer.userData.tablet.traverse(nc);
    for (const d of decks) { const g = d && d.g; if (g && g.userData.slipmat) g.userData.slipmat.forEach(nc); if (g && g.userData.matPivot) g.userData.matPivot.traverse(nc); }
  }
  if (testState.fps) fpsLog.push(performance.now());   // #258
  const dt = Math.min(0.05, clock.getDelta());
  if (renderer.xr.isPresenting) anchorFollow();   // #210
  if (camTween) {
    camTween.t = Math.min(1, camTween.t + dt * 1.6); const k = camTween.t * camTween.t * (3 - 2 * camTween.t);
    camera.position.lerpVectors(camTween.from.pos, camTween.to.pos, k);
    controls.target.lerpVectors(camTween.from.tgt, camTween.to.tgt, k);
    if (camTween.t >= 1) camTween = null;
  }
  if (!renderer.xr.isPresenting) controls.update();

  stepSync(dt);

  // scratch: a still hand holds the record
  scratchIdle();
  stepLid(dt);
  if (neon.visible) neon.userData.update(dt);   // random flicker bursts (#86); #235 not while switched off
  if (crateDisc.visible) { // record rides up out of its sleeve
    crateDisc.position.lerp(crateDisc.userData.target, Math.min(1, dt * 10));
    crateDisc.rotation.x = crateDisc.userData.tilt;
  }
  if (xr && renderer.xr.isPresenting) xr.update(dt);
  stepSleeves(dt);   // #229 / #242
  stepSpiders();   // #256

  for (const d of decks) {
    const u = d.g.userData, st = engine.state.decks[d.i];
    const rate = st.rate;                                   // the record's speed (what you hear)
    const prate = st.prate != null ? st.prate : rate;       // #120: the platter's own speed
    // Angles (CLAUDE.md #59): advance smoothly by the current speed every frame and steer gently toward the
    // worklet's value. It reports ~60 times a second with a few ms of jitter; using it raw made the platter
    // judder by up to half a dot spacing per frame. #120: platter and record are separate bodies, so each
    // has its own angle; the record follows the audio playhead, the platter the worklet's platter angle.
    const ago = Math.min(0.1, (performance.now() - engine.stateAt) / 1000);
    d.platterAngle += prate * W33 * dt;
    if (st.pang != null) {
      const err = wrapPi(st.pang + prate * W33 * ago - d.platterAngle);
      if (Math.abs(err) > 0.35) d.platterAngle += err; else d.platterAngle += err * Math.min(1, dt * 4);
    }
    const sc = [...scratches].find(x => x.deck === d && x.holding && !x.nudge);
    const visRate = sc ? handRate(sc) : rate;
    d.recAngle += visRate * W33 * dt;
    const recTarget = d.loaded ? engine.pos(d.i) * W33 + d.angleOffset : st.rang != null ? st.rang + rate * W33 * ago : d.platterAngle;
    {
      const err = wrapPi(recTarget - d.recAngle);
      if (Math.abs(err) > 0.35) d.recAngle += err;
      else d.recAngle += err * Math.min(1, dt * (sc || performance.now() - (d.twistT || 0) < 250 ? 12 : 2.5));   // twist: follow fast
    }
    u.platter.rotation.y = -d.platterAngle;
    // #275 (owner): the slipmat travels with the record, not the platter, so holding a 45 stops the mat showing
    // round it while the platter spins on underneath. Its own pivot inside the platter turns by how far the record
    // has slipped against the platter since it landed (accumulated, so no jump when a record goes on or off).
    if (u.slipmat && u.slipmat.length) {
      if (!u.matPivot) { u.matPivot = new THREE.Group(); u.platter.add(u.matPivot); u.platter.updateMatrixWorld(true); for (const m of u.slipmat) u.matPivot.attach(m); d.matSlip = 0; }
      if (d.prevRecA != null && (!d.record || !d.record.loose)) {   // #364 a bare mat held by hand slips too (the worklet's record angle is the mat's then)
        const sl = (d.recAngle - d.prevRecA) - (d.platterAngle - d.prevPlatA); if (Math.abs(sl) < 0.3) d.matSlip += sl; }   // a cue jump snaps the record, not the mat
      d.prevRecA = d.recAngle; d.prevPlatA = d.platterAngle;
      u.matPivot.rotation.y = -d.matSlip;
    }
    if (d.record) { d.record.group.rotation.y = -d.recAngle; d.record.updateFlip(dt); }
    const pw = d.power !== false ? 1 : 0;
    if (u.strobe) {
      const S = u.strobe, w = prate * W33;                       // rad/s (#120: the platter's dots)
      d.frameDt = (d.frameDt || 1 / 72) * 0.9 + Math.min(1 / 30, Math.max(1 / 120, dt)) * 0.1;
      S.uni.uBlur.value = 0;   // #830 no smear: the whole rim shows the crisp strobe-held dots (the bumps follow them in the shader)
      // strobe lamp: 100 flashes/s; per flash the dots advance a fraction `a` of their pitch (wrapped), so a
      // row stands still when the speed matches its calibration and drifts slowly either side of it
      const nom = W33 * d.speed, off = [0, 0, 0, 0];
      S.rows.forEach((r, k) => {
        const sR = w / (nom * (1 + r.p)); const a = sR - Math.round(sR);
        if (Math.abs(sR) < 0.5) {
          // #266 (owner: red dots beside the silver ones, a double image). Slow or stopped, a strobe just shows
          // the real dots, so the lamp's sample eases back onto them (it used to keep the offset it had when the
          // platter stopped, and the red copy sat between the dots).
          let o = r.phi - d.platterAngle; const pr = S.P / S.kU; o -= Math.round(o / pr) * pr;
          r.phi = d.platterAngle + o * Math.max(0, 1 - dt * 6);
        } else r.phi += a * S.F * (S.P / S.kU) * dt;           // apparent angle, rad (texture dot pitch)
        const o = S.kU * (r.phi - d.platterAngle); off[k] = o - Math.floor(o / S.P) * S.P;
      });
      S.uni.uStrobe.value.set(off[0], off[1], off[2], off[3]);
      S.lampPt.getWorldPosition(S.uni.uLampPos.value);
      S.uni.uLampCol.value.setRGB(9 * pw, 0.35 * pw, 0.12 * pw);
      S.lens.emissiveIntensity = 2.2 * pw;
    }
    if (u.powerKnob) u.powerKnob.rotation.y += ((pw ? 0 : 1.1) - u.powerKnob.rotation.y) * Math.min(1, dt * 12);
    if (u.target) u.target.step(dt, pw); else if (u.targetLight) u.targetLight.userData.set(0.6 * pw);
    for (const row of u.strobeRows) {
      const step = prate * W33 / 100, sp = 2 * Math.PI / row.N;
      let dd = step % sp; if (dd > sp / 2) dd -= sp; if (dd < -sp / 2) dd += sp;
      row.angle += dd * 100 * dt; row.mesh.rotation.y = -row.angle;
    }
    u.strobeLamp.userData.set(0.8); u.strobeLight.intensity = 0.25;
    u.start.userData.set(pw * (d.motorOn ? 1 : 0.08));
    u.b33.userData.set(pw * (d.speed < 1.1 ? 0.9 : 0.05)); u.b45.userData.set(pw * (d.speed > 1.1 ? 0.9 : 0.05));
    if (u.b33.userData.led) { u.b33.userData.led(pw * (d.speed < 1.1 ? 1 : 0)); u.b45.userData.led(pw * (d.speed > 1.1 ? 1 : 0)); }
    u.zeroLED.userData.set(pw * (Math.abs(d.pitch) < 0.0005 ? 1 : 0.05));
    if (u.x2) { u.x2.userData.set(pw * (d.range > 0.1 ? 1 : 0.06)); if (u.x2.userData.led) u.x2.userData.led(pw * (d.range > 0.1 ? 1 : 0)); }   // #253
    updateArm(d, dt);
  }

  // meters
  if (engine.ctx) for (let c = 0; c < 2; c++) {
    const lv = engine.level(c); const db = 20 * Math.log10(lv + 1e-6);
    mixer.userData.meters[c].forEach((l, i) => l.userData.set((db > -30 + i * 3.3 ? 1 : 0.03) * 0.97 * 0.95 * 0.9));   // glow 3%, 5%, then 10% lower (owner, 26 Sep)
  }
  const mc = mixer.userData.controls;
  mc['A.cue'].userData.set(cueOn[0] ? 1 : 0.06); mc['B.cue'].userData.set(cueOn[1] ? 1 : 0.06);
  stepTaps();
  for (const d of decks) {
    const b1 = mc[d.name + '.beat1']; if (!b1) continue;   // LOOPER: deck B has no BEAT 1 button any more
    const bl = blinkUntil[d.i] - performance.now() / 1000;   // #117: cleared = 4 quick blinks
    b1.userData.set(bl > 0 ? (Math.floor(bl * 8) % 2 ? 1 : 0.02) : d.loaded && d.track && beat1Of(d.track) !== null && d.ledShown === 0 ? 1 : 0.06);   // #110: flashes on beat 1 once tapped
  }
  const nowSec = performance.now() / 1000;
  const tapAge = nowSec - tapFlashT;
  if (mixer.userData.tapRing) {
    mixer.userData.tapRing.opacity = tapAge < 0.28 ? Math.max(0, 1 - tapAge / 0.28) : 0;
  }
  if (mc.bpmtap) {
    if (tapAge < 0.28) {
      if (mc.bpmtap.userData.setColor) mc.bpmtap.userData.setColor(0xffea00);   // yellow flash on tap!
      mc.bpmtap.userData.set(1.4);
    } else {
      if (mc.bpmtap.userData.setColor) mc.bpmtap.userData.setColor(0xff3b30);   // return to red
      const bl = blinkUntil[0] - nowSec;
      mc.bpmtap.userData.set(bl > 0 ? (Math.floor(bl * 8) % 2 ? 1 : 0.02) : 0.06);
    }
  }
  if (mixer.userData.bpmCounter) {
    let txt = '---.--';
    if (tapTempo.times.length === 1 && nowSec - tapTempo.lastTap < 2.5 && tapTempo.bpm === 0) {
      txt = '--.- ';   // waiting for next tap
    } else if (tapTempo.bpm > 0) {
      txt = tapTempo.bpm.toFixed(2);
    }
    mixer.userData.bpmCounter.setText(txt);
  }
  {   // #470 LOOPER ring LED: off empty, red sampling (fast blink in the last 5 s), green looping, amber blinking stopped / armed,
    // a quick blink when cleared. The button's own legend follows the same colour, dimmer.
    stepLooper();
    const lbn = mc.looper, now = performance.now() / 1000, st = looper.state, ela = now - looper.t0, ring = mixer.userData.loopRing;
    const clr = now - looper.clearT < 0.8, blinkA = Math.floor(now * 2.5) % 2 === 0;
    const col = clr ? 0xffd040 : st === 'rec' ? 0xff2a20 : st === 'play' ? 0x40ff70 : st === 'stop' ? 0xffa018 : 0xff6a30;
    const lit = clr ? (Math.floor((now - looper.clearT) * 10) % 2 === 0) : st === 'rec' ? (ela < 25 || Math.floor(ela * 10) % 2 === 0) : st === 'play' ? true : st === 'stop' ? blinkA : false;
    if (lbn.userData.setColor) lbn.userData.setColor(col);
    lbn.userData.set(lit ? 0.8 : 0.06);
    if (ring) { ring.color.setHex(col); ring.opacity = lit ? 1 : 0; }
  }
  mc.splitcue.userData.set(splitCue ? (Math.floor(performance.now() / 350) % 2 ? 1 : 0.15) : 0.06);   // #254 flashes while split cue is on
  // Gemini_acid: ACID CUE button & collar ring flash amber when ACID CUE is active; unlit when routed to Master
  if (mc['acid.cue']) {
    const acBlink = acidCueOn && (Math.floor(performance.now() / 350) % 2 === 0);
    mc['acid.cue'].userData.set(acidCueOn ? (acBlink ? 1.2 : 0.2) : 0.06);
    if (mixer.userData.acidCueRing) mixer.userData.acidCueRing.opacity = acBlink ? 0.95 : 0;
  }
  mc.mic.userData.set(micOn ? 0.75 + Math.min(0.6, micLevel() * 2) : 0.06);
  syncFlash.t = Math.max(0, syncFlash.t - dt);
  mc.sync.userData.setColor(syncFlash.color === 'red' && syncFlash.t > 0 ? 0xff3030 : 0x39a8ff);
  mc.sync.userData.set(0.15 + syncFlash.t);

  // held record floats in front of the camera
  stepLoose(dt);
  stepMilkCrates(dt);
  stepWallGlow(); stepBlobs();
  scroller.tick(dt);
  // label relief (#94): on within arm's length of your eyes (0.65 m), off again past 0.8 m
  camera.getWorldPosition(_eyeB);
  for (const r of [decks[0].record, decks[1].record, held, ...loose.map(l => l.rec)]) {
    if (!r || r.disposed) continue;
    const dd = r.group.getWorldPosition(_recB).distanceTo(_eyeB);
    r.setBump(r.bumpOn ? dd < 0.8 : dd < 0.65);
  }
  if (held !== lastHeldRef) { lastHeldRef = held; if (held) { held.prevOk = false; held.vel = null; held.angVel = null; } }
  if (held && held.attach) {
    // in a hand: hold it by the edge, disc face pointing out of the side of the hand
    held.attach.updateMatrixWorld();
    const prevP = held.group.position.clone(), prevQ = held.group.quaternion.clone();
    held.group.position.copy(held.attach.localToWorld(_holdOff.set(0, 0, -((held.dims || REC).R - 0.0174))));   // #257 held by its edge, 12" or 7"
    // #363 the face up (side A when the record has one) turns toward the eyes when the record is taken: the hand's +X
    // points right for both hands, so a fixed +X face showed the B side whenever it was held in the right hand
    if (held.holdFor !== held.attach) {
      held.holdFor = held.attach;
      _hx.set(1, 0, 0).applyQuaternion(held.attach.getWorldQuaternion(_wq));
      camera.getWorldPosition(_hh).sub(held.attach.getWorldPosition(_sp));
      held.qHold = _hx.dot(_hh) >= 0 ? qHoldXR : qHoldXR2;
    }
    held.group.quaternion.copy(held.attach.getWorldQuaternion(_wq)).multiply(held.qHold);
    // track the hand's momentum so a release can throw the record
    if (dt > 0 && held.prevOk) {
      const v = held.group.position.clone().sub(prevP).multiplyScalar(1 / dt);
      held.vel = held.vel ? held.vel.lerp(v, 0.5) : v;
      const dq = held.group.quaternion.clone().multiply(prevQ.invert());
      const ang = 2 * Math.acos(Math.min(1, Math.abs(dq.w))), s = Math.sqrt(Math.max(1e-9, 1 - dq.w * dq.w));
      const av = new THREE.Vector3(dq.x / s, dq.y / s, dq.z / s).multiplyScalar((dq.w < 0 ? -ang : ang) / dt);
      held.angVel = held.angVel ? held.angVel.lerp(av, 0.5) : av;
    }
    held.prevOk = true;
  } else if (held && !renderer.xr.isPresenting) {
    camera.getWorldDirection(camFwd);
    camRight.crossVectors(camFwd, camera.up).normalize();
    camDown.crossVectors(camRight, camFwd).normalize().negate();
    held.group.position.copy(camera.position).addScaledVector(camFwd, 0.55).addScaledVector(camDown, 0.12).addScaledVector(camRight, 0.1);
    held.group.quaternion.copy(camera.quaternion).multiply(qFace);
    held.updateFlip(dt);
  }

  screenTimer += dt;
  let beatChanged = false;
  for (const d of decks) { const k = ledBeat(d); if (k !== d.ledShown) { d.ledShown = k; beatChanged = true; } }
  if (toolsPage !== 'acid' && (beatChanged || screenTimer > 1 / 15)) { screenTimer = 0; drawMixScreen(); }   // #608 the ACID page redraws on synth steps and touches only (its full-panel redraw at 15 Hz on top was wasted)
  if (deckInst) deckInst.update();   // #154
  for (const d of decks) vvStep(d);   // #177 VideoVinyl
  stepPvLid(dt);   // #196 preview lid
  stepMonitor(performance.now());   // #339
  if (chalkboard) {   // #395 whiteboard: the held marker's tip writes on the board or a milk crate label, the duster rubs out
    if (boardTools) boardTools.tick(dt, [chalkboard, ...milkLabels()], xr);
    if (chalkboard.on) chalkboard.tickBoard();
  }
  for (const lb of milkLabels()) lb.tick();   // #394 label ink: upload / save
  stepPlJump(dt);   // #394 playlist records jumping into a milk crate
  stepScrDir();    // #198 portrait menu
  stepAcidKnobs(dt);   // #608 raised TB-03 knobs on the ACID page (headset)
  stepAcidLock(performance.now());   // #618 LOCK follows the deck's tempo (pitch fader moves)
  stepCas3D(dt);   // #621 3D micro-cassettes (headset)
  stepCasHeads(dt);   // #631 3D transport heads
  if (spect) {   // #158 spectator camera (nothing when off / no phone)
    try { spect.tick(dt); }   // #217: a spectator error must never stop the headset's frame (it froze on a record pull)
    catch (e) { if (!spectErrShown) { spectErrShown = true; console.error(e); toast('Phone / DirroVJ link error (headset keeps running): ' + e.message, 5000); } }
  }
  for (const gp of [gopro, gopro2]) if (gp) {   // #337 (#389 both cameras)
    gp.tick(dt);
    const showLive = streamer && streamer.live && streamer.source === 'show';
    gp.setTally(!!(streamer && streamer.state === 'live' && (streamer.source === 'show' || streamer.source === 'avacam')));
    if (cine && gp.on) gp.updateLed(cine.S.mist, cine.dofFor(gp === gopro2 ? 2 : 1), goproRec && goproRec.on ? goproRec.secs : 0);
    if (gp.on) {
      const wantLiveTex = showLive && streamer.ly && streamer.layerOk
        ? (streamer.ly.readRT || streamer.ly.out).texture
        : (ledMode === 'cam' || gp.aiming || gp === gopro2 || (streamer && streamer.needsCamRT)) && djcam
          ? (cineLastTex || djcam.rt.texture)
          : null;
      const isRawHdr = !showLive && !cineLastTex;
      gp.setView(wantLiveTex, isRawHdr, showLive);
    }
  }
  camCalStep();   // #415
  stepRealWorld(dt);   // #411 depth occlusion on / off, room planes for the laser
  if (facetWall || laser) {   // #345; #346 BEAT: bass onsets on the master, read only while the wall is on with BEAT (#406 or the laser on AUTO)
    if (!beat) beat = new Beat(engine);
    beat.want = !!((facetWall && facetWall.on && facetWall.beat) || (laser && laser.on && laser.auto) || (dirro && dirro.on) || isFxMode(ledMode) || (portals && portals.holo.beat && portals.holoN > 0));   // #598 HOLO glitches on the beat   // #427 the phones follow the beat; #439 the wall visuals
    const bp = beat.tick(dt);
    if (portals) portals.beat = bp || 0;   // #598
    wallCamTick();   // #732
    cycFeedTick();   // #740
    stepProgram();   // #769
    if (facetWall) { facetWall.setRain(portals ? portals.rain : 'off'); facetWall.tick(dt, streamer && streamer.env && streamer.env.wallSource, bp); }   /* #729 the glass rain follows the PORTALS SETUP preset */
    if (laser && laser.on) laser.tick(dt, beat, camera.getWorldPosition(_laserCam));
  }
  stepWallFx(performance.now());   // #439
  if (dirro) dirro.tick(performance.now());   // #427
  markRoomTick();   // #877 MARK ROOM L / R by laser
  if (portals) portals.showLocks = !!(mprops && mprops.placer && mprops.placer.on);   // #626 padlocks only while the B laser is on
  if (portals) { if (!portals.feed) portals.feed = portalFeed; portals.tick(); }
  if (night && night.S.on) night.tick(renderer.xr.isPresenting ? renderer.xr.getFrame() : null, renderer.xr.isPresenting ? renderer.xr.getReferenceSpace() : null, dt, nightMoonDir());   // #612   // #345 #346 (#589 screen feed)
  if (domeBoot) { domeBoot = false; if (dome.on && !CAMERA_ROLE) setDome(true); }   // #346 a dome left on last time: load its sky once everything is up
  if (skySpin.speed > 0 && skybox.group.visible) { skySpin.ang = (skySpin.ang + skySpin.speed * DEG * dt) % (2 * Math.PI); applySkyTurn(); }   // #379 PANO SPIN
  if (cine) {
    let activeBpm = 122;
    try {
      const playing = decks.find(d => d.track && engine.state.decks[d.i] && engine.state.decks[d.i].needle && Math.abs(engine.state.decks[d.i].rate) > 0.2);
      if (playing) activeBpm = bpmOf(playing.track) * Math.abs(engine.state.decks[playing.i].rate || 1) || 122;
    } catch {}
    let macroDist = 99;
    const gca = gpActive();
    if (gca) {
      const gpPos = gca.cam.position;
      for (const dg of deckGroups) macroDist = Math.min(macroDist, gpPos.distanceTo(dg.getWorldPosition(_djFloor)));
      if (sleeveOut && sleeveOut.g) macroDist = Math.min(macroDist, gpPos.distanceTo(sleeveOut.g.getWorldPosition(_djFloor)));
    }
    cine.tick(dt, activeBpm, macroDist, gca === gopro2 ? 2 : 1);
    if (skybox.group.visible) {
      const overFog = (skydome && skydome.active && skydome.S.monolith) ? (0.35 + 0.65 * skydome.S.haze) : 0;
      skybox.tickOverlay(dt, overFog);
      if (skydome && skydome.active) {
        if (beat && skydome.S.bass) beat.want = true;
        skydome.tick(dt, { bpm: activeBpm, bassPulse: beat ? beat.pulse : 0, camH: settings.skyH, visible: skybox.group.visible });
      }
      const evo = cine.panoEvolution(dt, activeBpm);
      if (evo.dTurnDeg > 0) { skySpin.ang = (skySpin.ang + evo.dTurnDeg * DEG) % (2 * Math.PI); applySkyTurn(); }
      skybox.setEvo(evo.tint, evo.gainMul);
      if (skybox.tickCrossfade(dt)) {
        cine.panoBlending = false;
        if (toolsPage === 'cine' || toolsPage === 'panolist') drawMixScreen();
      }
      if (!(skydome && skydome.active) && cine.shouldAutoBlend(skyVid)) blendNextPano();
    }
  }
  if (mprops) mprops.tick(dt);   // #478
  if (traffic) {
    if (skydome && skydome.active) {
      const riseFog = skydome.S.monolith ? (0.35 + 0.65 * skydome.S.haze) : 0;
      traffic.setAtmosphere(skyKeyLight ? skyKeyLight.color : null, skydome.S.haze, 0.28, riseFog);
    }
    // VR right-controller laser placement while SKY TRAFFIC is armed (Start A -> End B)
    if (traffic.armMode && renderer.xr.isPresenting && xr && xr.hands) {
      const rh = xr.hands.find(h => h.source && h.source.handedness === 'right' && !h.isHand);
      if (rh && rh.ray) {
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(rh.ray.getWorldQuaternion(new THREE.Quaternion())).normalize();
        traffic.updatePreview(dir);
        const trig = !!(rh.source.gamepad && rh.source.gamepad.buttons[0] && rh.source.gamepad.buttons[0].pressed);
        if (trig && !traffic._prevTrig) {
          const res = traffic.capturePoint(dir);
          if (res === 'A') toast('Start A pinned! Aim at End B and pull trigger.', 3500);
          else if (res) toast(`Sky Traffic lane #${traffic.lanes.length} added!`, 2200);
          drawMixScreen();
        }
        traffic._prevTrig = trig;
      }
    }
    traffic.tick(dt);
  }
  if (fx) fx.preRender(dt);   // #379 FLOAT goes on here (every camera below sees it) and comes off after the frame; WATER uniforms
  stepDirroMorph(dt);
  if (engine.lipsync && engine.lipsync.cal.on) { engine.lipsync.stepCal(dt); if ((Math.floor(t / 90) !== Math.floor((t - dt * 1000) / 90)) && toolsPage === 'voicecal') drawMixScreen(); }
  if ((ledMode === 'cam' || (streamer && streamer.wantsCam) || (gopro && gopro.aiming) || (gopro2 && gopro2.on) || (goproRec && goproRec.on)) && djcam) stepDjCam(dt);   // #826 GOPRO 2 out = its selfie screen keeps filming (it froze 3 s after release: only 'aiming' ran the camera)   // #220 (#331 also while the stream shows AVACAM)
  stepArmSleeves();   // #347
  if (streamer) streamer.tick();   // #331
  const domeSolid = skybox.group.visible && !(portals && (portals.holeN > 0 || portals.revN > 0)) && !(realDepth && realDepth.on && realDepth.ok);
  const prevAuto = renderer.autoClear;
  if (arMode && renderer.xr.isPresenting) {
    renderer.autoClear = false;
    renderer.setScissorTest(false);
    renderer.state.buffers.depth.setMask(true);
    renderer.state.buffers.color.setMask(true);
    renderer.setClearColor(0x000000, domeSolid ? 1.0 : 0.0);
    renderer.clear(true, true, true);
  } else {
    renderer.setClearAlpha(domeSolid ? 1.0 : 0.0);
  }
  renderer.render(scene, camera);
  renderer.autoClear = prevAuto;
  if (fx) fx.postRender();   // #379 the floated gear back in its real place for hands, grabs and saving
}
// #427 DIRROGRAM: the show to the audience phones through the relay (dirro-host.js)
if (!CAMERA_ROLE) dirro = new DirroHost({ renderer, rig, camera, roomState, pubName: () => 'DirroDJ',   /* #876 */ getXr: () => xr, handFit: () => (xr ? xr.handFit : null),   // #469 getBeat: () => tapBeat() || beat, tapBpm: () => (wtapOn() ? 60000 / wtap.iv : 0), laser, micLevel, nowPlaying: dirroNow,
  scrollText: () => (scroller && scroller.on ? scroller.text : ''),
  getDomePic: () => (dome.on && domePic && !(skydome && skydome.active)) ? domePic : null,   // #875
  skyDomeState: sent => (dome.on && domePic && !(skydome && skydome.active)) ? ((!sent || sent.has(domePic.id)) ? { on: 1, pano: domePic.id, t: Math.round(skybox.group.rotation.y * 1000) / 1000 } : null) : (skydome && skydome.active && dome.on) ? { on: 1, t: Math.round(skybox.group.rotation.y * 1000) / 1000, w: skydome.S.world, m: skydome.S.monolith ? 1 : 0, my: Math.round((skydome.S.monolithY || 0) * 100) / 100, gr: skydome.S.grade, h: Math.round(skydome.S.haze * 100) / 100, cyc: skydome.S.cycle, sp: skydome.S.speed, bs: Math.round((skydome.S.bodySize || 1) * 100) / 100, ph: Math.round(skydome.S.phase * 100) / 100 } : null,
  portalState: () => {
    if (!portals || !portals.on) return null;
    const list = portals.active().filter(f => f.kind && f.kind[0] === 'p').map(f => ({
      p: [Math.round(f.obj.position.x * 100) / 100, Math.round(f.obj.position.y * 100) / 100, Math.round(f.obj.position.z * 100) / 100],
      q: [Math.round(f.obj.quaternion.x * 1000) / 1000, Math.round(f.obj.quaternion.y * 1000) / 1000, Math.round(f.obj.quaternion.z * 1000) / 1000, Math.round(f.obj.quaternion.w * 1000) / 1000],
      hx: Math.round(f.half.x * 100) / 100, hy: Math.round(f.half.y * 100) / 100,
      r: Math.round(Math.min(0.30, 0.42 * Math.min(f.half.x, f.half.y)) * 100) / 100,
      d: f.kind === 'pdoor' ? 1 : 0,
    }));
    return list.length ? list : null;
  },
  getSky: () => (ledMode === 'meta' && ballSky.cv ? ballSky : null),   // #762
  getLed: () => (ledMode === 'card' && cardWall.pic ? { img: true, name: 'card:' + cardWall.name, file: cardWall.file } : { img: !!(led.on && led.img), name: led.name, file: led.name ? led.fileNamed(led.name) : null }),   // #434 (#446 the card's still)   // #434 the LED wall's picture
  tvCanvas: () => (streamer && streamer.active ? streamer.canvas : null),   // #434 the stream / venue-screen picture
  // #439 FOLLOW: what the LED wall shows, the GRAB LOOP sheets, and the wall's own clip / live picture for the frames
  wallState: () => ({ m: ledMode === 'clips' ? (led.img ? 'pics' : 'clips') : ledMode === 'card' ? (cardWall.loop ? 'card' : 'pics') : ledMode === 'vdancer' && vd.sel >= 0 && vd.slots[vd.sel] ? 'vmat' : ledMode, rp: vd.rp, mp: mpOut(), px: wallPx, s: ledFx.s, t0: Math.round(ledFx.t0), lp: ledMode === 'card' && cardWall.loop && cardWall.loop.d ? cardWall.loop.id : ledMode === 'retro' && ledFx.s === 'loop' && ledFx.loop && ledFx.loop.d ? ledFx.loop.id : '', ln: cardWall.loop ? cardWall.loop.n : 0, lf: cardWall.loop ? Math.round(cardWall.loop.fps * 10) / 10 : 0, lt0: Math.round(ledFx.loopT0) }),
  loopData: id => { const l = grab.loops.find(x => x.id === id); return l ? l.d : cardWall.loop && cardWall.loop.id === id ? cardWall.loop.d : null; },
  wallFrame: () => (ledMode === 'vdancer' ? fxBig : ledMode === 'clips' && led.video ? led.video : isLive(ledMode) || ledMode === 'screen' ? liveVideo : ledMode === 'decks' ? deckVid[0].v : streamer && streamer.active ? streamer.canvas : null),
  sineText: t => { const c = cleanText(t, 120); if (c.trim()) { scroller.start(c); toast('On the sine scroller', 1500); } },   // #435 a HoloSMS on the Quest's own scroller
  onSms: t => toast('HoloSMS: ' + (t.length > 46 ? t.slice(0, 45) + '…' : t), 2500),
  onStar: m => { cxQ.push({ id: ++cxQn, m }); if (cxQ.length > 200) cxQ.splice(0, cxQ.length - 200); if (m.k === 'star') toast('⭐ ' + (m.name || 'A guest') + ' joined the DirroComics cast', 2500); },   // #524 queued for DirroVJ
  onChange: () => { if (toolsPage === 'dirro' || toolsPage === 'home' || toolsPage === 'holosms' || toolsPage === 'wall') drawMixScreen(); } });
let rafT = 0; renderer.setAnimationLoop(t => { rafT = performance.now(); frame(t); });
// #748 DirroDJ on the desktop hidden behind DirroVJ on the same laptop: Chrome stops animation frames in a hidden tab or a covered
// window, so the gear strip, the DirroVJ pack and the stream stopped. While something is being sent, a worker tick keeps it drawing.
if (!CAMERA_ROLE) try {
  const wu = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33);'], { type: 'text/javascript' })), tw = new Worker(wu);
  tw.onmessage = () => { const now = performance.now(); if (now - rafT < 80 || renderer.xr.isPresenting || !streamer || !(streamer.stuRun || streamer.active || streamer.sending)) return; frame(now); };
} catch (e) { console.warn('DirroDJ keep-alive tick', e); }
// #220 DJ CAM: pose the avatar (headset: head + hands; desktop: a demo DJ), then render the camera into the LED wall
const _djT0 = performance.now();
const DJ_HIDE_NEON = new Set(['low']);   // #338 the GOPRO sees what is in front of it
function djGear() {
  return { deckA: deckGroups[0].position, deckB: deckGroups[1].position, mixer: mixer.position, crate: crateRig.position, top: deckGroups[0].position.y + DECK.H };
}
function djPrep() {   // what the camera must not see: XR hand / controller models and occluders
  const undo = [], hide = o => { if (o && o.visible) { o.visible = false; undo.push(o); } };
  if (streamer ? !streamer.showOpt.neon : DJ_HIDE_NEON.has(djSet.preset) && !gpActive()) hide(neon);   // #372 the OBJECTS toggle decides (its back faces FRONT / FADERS / low, which is accepted when it is on); no streamer (phone): the old rule, #337 the GoPro sees what it sees
  const robotGhost = djSet.style === 'robot' && xr && (xr.getCtlLook() === 'ghostglove' || xr.getCtlLook() === 'holohand');
  const keepFloatingHands = (!!(AVATAR_STYLES[djSet.style] && AVATAR_STYLES[djSet.style].noBody) || robotGhost) && xr;
  const keepGripCtl = keepFloatingHands && xr.getCtlLook() === 'controller';
  if (robotGhost && avatars.robot && avatars.robot.hands) for (const H of avatars.robot.hands) hide(H.mesh);
  if (xr) for (const st of xr.inputs) { hide(st.hand); if (!keepGripCtl) hide(st.grip); hide(st.tipDot); hide(st.hitDot); hide(st.occS); hide(st.occC); hide(st.ray); if (st.ctlHand && !keepFloatingHands) hide(st.ctlHand.root); }
  if (xr && xr.glove && !(keepFloatingHands && xr.getCtlLook() === 'glove')) hide(xr.glove.root);   // #287 the DJ CAM robot has its own gloves
  if (gopro && gopro.on) hide(gopro.obj);   // #337 #372 hidden only from its own camera
  if (gopro2 && gopro2.on) hide(gopro2.obj);
  // #795 Tunnel-feedback guard: if CYCLOWALL DirroDj📹 is showing the live camera while GOPRO 2 is active/recording, hide the wall from DjCam so no infinite mirror tunnel is filmed
  if (gopro2 && gopro2.on && ledMode === 'cam' && facetWall && facetWall.obj) hide(facetWall.obj);
  const bg = scene.background, roomV = room.visible;
  if (!bg && !skybox.group.visible) { scene.background = BG; room.visible = true; }   // passthrough: studio floor + dark backdrop for the camera
  return () => { for (const o of undo) o.visible = true; scene.background = bg; room.visible = roomV; };
}
// #822 (owner: panos don't light the avatar, dark in SCAN and LIT). three.js ignores a material's envMapIntensity while it uses
// scene.environment (it takes scene.environmentIntensity: 0.6 in passthrough, so the cam's avatar got 60 % of the pano light),
// and night panos are dark. The avatar (not the robot, which has its neon chrome) now holds the scene's environment as its
// own envMap, turned with the dome, at a gain that lifts dark panos: 0.45 / pano brightness, 1x .. 3x (1x without DOME LIGHT).
let avEnvGain = 1;
function avatarEnvSync() {
  const a = avatar; if (!a || !a.root || a === avatars.robot) return;
  const env = scene.environment; let g = 1;
  if (domeLightOn() && skyAvg) { const l = 0.2126 * skyAvg[0] + 0.7152 * skyAvg[1] + 0.0722 * skyAvg[2]; g = Math.min(3, Math.max(1, 0.45 / Math.max(0.05, l))); }
  avEnvGain = g;
  a.root.traverse(o => {
    if (!o.isMesh) return;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (!m || !m.isMeshStandardMaterial) continue;
      if (m.envMap !== env) { m.envMap = env; m.needsUpdate = true; }
      m.envMapIntensity = g; if (m.envMapRotation) m.envMapRotation.copy(scene.environmentRotation);
    }
  });
}
setInterval(avatarEnvSync, 700);
function eyewearHudInfo() {
  const on = decks.filter(d => d.track && engine.state.decks[d.i] && engine.state.decks[d.i].needle && Math.abs(engine.state.decks[d.i].rate) > 0.2);
  const loud = d => (mixVal[(d.i ? 'B' : 'A') + '.fader'] || 0) * (d.i ? Math.min(1, 1 + mixVal.xfader) : Math.min(1, 1 - mixVal.xfader));
  on.sort((a, b) => loud(a) - loud(b));
  const top = on[on.length - 1] || decks.find(d => d.track);
  if (!top || !top.track) return null;
  const t = top.track, st = engine.state.decks[top.i] || {};
  let bpm = 0; try { bpm = bpmOf(t) * Math.abs(st.rate || 1); } catch {}
  const pos = engine.ctx ? engine.pos(top.i) : 0;
  const dur = top.duration || t.duration || 0;
  const rem = dur > 0 ? Math.max(0, dur - pos) : -1;
  const title = (t.title || t.name || '').trim(), artist = (t.artist || '').trim();
  return {
    label: artist && title ? `${title} - ${artist}` : (title || artist || 'UNKNOWN TRACK'),
    bpm,
    rem,
    playing: !!(st.needle && Math.abs(st.rate || 0) > 0.2),
  };
}
function stepDjCam(dt) {
  const gear = djGear(), xrOn = renderer.xr.isPresenting;
  const pose = xrOn ? xrPose(renderer, xr && xr.inputs) : demoPose(rig, gear, (performance.now() - _djT0) / 1000);
  if (avatar && avatar.ready && avatar.root.visible) {   // #221 robot or human
    try {
      const vis = micVisemes();
      let lookAt = null;
      if (gopro2 && gopro2.on) {
        gopro2.obj.updateMatrixWorld();
        lookAt = gopro2.obj.localToWorld(_gp2Look.copy(gopro2.lensLocal));
      }
      const fullPose = { ...pose, floorY: rig.getWorldPosition(_djFloor).y, mic: vis.rms, vis, lookAt, dt };
      avatar.update(fullPose);
      // #846 Pose companion morph avatar (shared holo-hemmed breastplate + wiping head)
      const cp = avatars.cyber_plate, rb = avatars.robot;
      if (cp && cp !== avatar && cp.ready && cp.root.visible) cp.update(fullPose);
      if (rb && rb !== avatar && rb.ready && rb.root.visible) rb.update(fullPose);
    }
    catch (e) { if (!stepDjCam.err) { stepDjCam.err = true; console.error(e); toast('Avatar error (headset keeps running): ' + e.message, 5000); } }
  }
  if (eyewear) eyewear.sync(avatar, pose, !!(avatar && avatar.root.visible), dt, eyewearHudInfo());
  if (avatar && avatar.setVrTemples) avatar.setVrTemples(!!(eyewear && eyewear.style === 'vr' && eyewear.worn), dt);   // #810 arms under the beanie
  const dj = rig.worldToLocal(pose.head.p.clone()); djLastRig = dj.clone();   // #731
  const gcam = gpActive(); if (gcam) goproToDjcam(gcam); else djcam.aimAt(gear, dj);   // #337 the GoPro, when it is out, is the camera
  const gp2Live = !!(gopro2 && gopro2.on);
  const gp2Rec = !!(goproRec && goproRec.on);
  if (gp2Rec && !gp2Live) goproRec.stop();   // auto-stop recording if GOPRO 2 is hidden/switched away
  if (gp2Live || gp2Rec || ledMode === 'cam' || !streamer || streamer.needsCamRT || ((gopro && gopro.aiming) && !(streamer.live && streamer.source === 'show'))) {
    // #828 only GOPRO 2's selfie screen wants the picture (not recording, no stream / CYCLOWALL / aiming GOPRO 1): half rate (headset every 6th frame, ~12 fps)
    const selfieOnly = gp2Live && !gp2Rec && ledMode !== 'cam' && !(streamer && (streamer.needsCamRT || streamer.wantsCam)) && !(gopro && gopro.aiming);
    const every = (xrOn ? (testState.cam2 ? 2 : 3) : 2) * (selfieOnly ? 2 : 1);
    const did = roboRender(pose, gear, dt, () => djcam.render(scene, dt, every, djPrep));
    if (did) {
      const isHdr = djcam.rt.texture.type !== THREE.UnsignedByteType;
      const outTex = cine ? cine.processGoPro(renderer, djcam.rt.texture, djcam.rt.width, djcam.rt.height, isHdr, false) : djcam.rt.texture;
      const outHdr = !cine && isHdr;
      cineLastTex = cine ? outTex : null;
      if (ledMode === 'cam' && !(gp2Live && gp2Rec)) camToWall();
      if (gp2Live) gopro2.setView(outTex, outHdr, false);
      if (gopro && gopro.on) gopro.setView(outTex, outHdr, false);
      if (gp2Rec) goproRec.pushFrame(renderer, outTex, outHdr);
    }
  }   // #258 CAM 2ND FRAME test (#336: SHOW renders its own layer from this camera; #795 GOPRO 2 selfie preview & 720p30 H.264 rec)
  else djcam.t += dt;
}
const _djFloor = new THREE.Vector3(), _gp2Look = new THREE.Vector3();
// #732 DirroDj📹 on the CYCLOWALL: the DJ CAM picture is copied (a 1-quad pass) into its own target after each render and the
// wall samples the copy, so the camera can film the wall without reading and writing the same texture (one frame behind = the tunnel).
let camCopy = null; const camCopyScene = new THREE.Scene(), camCopyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const camCopyMat = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false });
camCopyScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), camCopyMat));
function camToWall() {
  if (!djcam || !facetWall || !facetWall.on) return;
  if (!camCopy) camCopy = new THREE.WebGLRenderTarget(djcam.rt.width, djcam.rt.height, { type: djcam.rt.texture.type, depthBuffer: false });
  camCopyMat.map = djcam.rt.texture;
  const r = renderer, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled;
  r.xr.enabled = false; r.setRenderTarget(camCopy); r.render(camCopyScene, camCopyCam); r.setRenderTarget(prevRT); r.xr.enabled = prevXR;
}
// #740 the CYCLOWALL picture to DirroVJ while its desk shows the CYCLOWALL bus (DirroVJ only has its own copy of library clips; DirroDj📹,
// MANDEL, RETRO-SCENE, VIDVINYL, CARD ... exist only here). 480 x 270 JPEG, ~10 a second, on the link's unordered preview channel.
// DirroDj📹 is read back from the GPU (tone-mapped like the stream); the 2D sources are drawn from the same layers the stream uses.
var cycFeed = { want: 0, busy: false, t: 0 };
function cycFeedTick() {
  const now = performance.now();
  if (!spect || !spect.sendCyclo || now > cycFeed.want || ledMode === 'off' || ledMode === 'clips' || cycFeed.busy || now - cycFeed.t < 100) return;
  cycFeed.t = now; const W = 480, H = 270;
  if (!cycFeed.c) { cycFeed.c = document.createElement('canvas'); cycFeed.c.width = W; cycFeed.c.height = H; cycFeed.g = cycFeed.c.getContext('2d'); }
  const c = cycFeed.c, g = cycFeed.g, send = () => c.toBlob(b => { if (!b) { cycFeed.busy = false; return; } b.arrayBuffer().then(buf => { spect.sendCyclo(buf); cycFeed.busy = false; }); }, 'image/jpeg', 0.7);
  cycFeed.busy = true;
  if (ledMode === 'cam') {
    if (!djcam) { cycFeed.busy = false; return; }
    if (!cycFeed.rt) {
      cycFeed.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); cycFeed.buf = new Uint8Array(W * H * 4); cycFeed.img = new ImageData(new Uint8ClampedArray(cycFeed.buf.buffer), W, H);
      cycFeed.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: null } }, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { vec3 c = texture2D(map, vec2(vUv.x, 1.0 - vUv.y)).rgb; c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0); gl_FragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0); }' });
      cycFeed.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cycFeed.mat); q.frustumCulled = false; cycFeed.scene.add(q); cycFeed.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    }
    cycFeed.mat.uniforms.map.value = djcam.rt.texture;   // the robot cam's own picture (the wall itself may be off)
    const r = renderer, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled;
    r.xr.enabled = false; r.setRenderTarget(cycFeed.rt); r.render(cycFeed.scene, cycFeed.cam); r.setRenderTarget(prevRT); r.xr.enabled = prevXR;
    r.readRenderTargetPixelsAsync(cycFeed.rt, 0, 0, W, H, cycFeed.buf).then(() => { g.putImageData(cycFeed.img, 0, 0); send(); }).catch(() => { cycFeed.busy = false; });
    return;
  }
  const layers = (streamer && streamer.env && streamer.env.wallSource && streamer.env.wallSource()) || [];
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (const L of layers) {
    if (!L || !L.el || L.gain === 0) continue; const el = L.el, ew = el.videoWidth || el.width, eh = el.videoHeight || el.height; if (!ew || !eh) continue;
    const k = Math.max(W / ew, H / eh), dw = ew * k, dh = eh * k;
    g.globalAlpha = L.gain == null ? 1 : Math.min(1, L.gain); g.globalCompositeOperation = L.add ? 'lighter' : 'source-over';
    try { if (L.flip) { g.save(); g.translate(0, H); g.scale(1, -1); g.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); g.restore(); } else g.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch (e) {}
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; send();
}
// #770 the CYCLOWALL samples the visuals picture (fxBig) straight on the GPU: no 20 fps copy into its canvas (that beat against the
// worker's frames and stuttered), and nearest filtering keeps PIXELS 2+ crisp instead of smeared. PIXELS 0 / 1 stay smooth.
let fxWallTex = null;
function fxWallTexture() {
  if (!fxWallTex) { fxWallTex = new THREE.CanvasTexture(fxBig); fxWallTex.colorSpace = THREE.SRGBColorSpace; fxWallTex.generateMipmaps = false; fxWallTex.minFilter = THREE.LinearFilter; }
  const mag = wallPx >= 2 && ledMode !== 'card' ? THREE.NearestFilter : THREE.LinearFilter;
  if (fxWallTex.magFilter !== mag) { fxWallTex.magFilter = mag; fxWallTex.needsUpdate = true; }
  return fxWallTex;
}
function wallCamTick() { if (facetWall) { facetWall.ext = isFxMode(ledMode) ? fxWallTexture() : null; facetWall.extHdr = false; } }
// #731 (owner) DirroDj📹 (CYCLOWALL and the stream's DirroDj📹 source) has its own invisible camera: a hand-held shot of the robot DJ,
// framing his head and hands, drifting a little closer and back (13 s) and about 10 degrees to each side of him (19 s), with a
// small hand-held wander. It only takes the DJ CAM camera for its own renders; GoPro / SHOWTIME! keep their pose.
const RC = { t: 0, p: null, a: null }, _rcP = new THREE.Vector3(), _rcA = new THREE.Vector3(), _rcQ = new THREE.Quaternion(), _rcV = new THREE.Vector3();
function roboStep(pose, gear, dt) {
  const t = RC.t += dt, TAU = Math.PI * 2;
  const head = rig.worldToLocal(_rcV.copy(pose.head.p)).clone(), aim = head.clone();
  const hs = (pose.hands || []).filter(h => h && h.p).map(h => rig.worldToLocal(h.p.clone()));
  if (hs.length) { const hm = hs.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / hs.length); aim.lerp(hm, 0.42); }
  const m = gear.mixer; let fx = m.x - head.x, fz = m.z - head.z, L = Math.hypot(fx, fz);
  if (L < 0.05) { fx = 0; fz = -1; L = 1; }
  const ang = Math.atan2(fx / L, fz / L) + 0.1745 * Math.sin(t * TAU / 19), d = 1.25 + 0.22 * Math.sin(t * TAU / 13);
  _rcP.set(aim.x + Math.sin(ang) * d, aim.y + 0.1, aim.z + Math.cos(ang) * d);
  _rcP.x += 0.006 * Math.sin(t * 1.7) + 0.003 * Math.sin(t * 4.3); _rcP.y += 0.005 * Math.sin(t * 1.3 + 1) + 0.002 * Math.sin(t * 5.1); _rcP.z += 0.004 * Math.sin(t * 2.1 + 2);
  aim.x += 0.012 * Math.sin(t * 0.9 + 0.5) + 0.004 * Math.sin(t * 3.7); aim.y += 0.01 * Math.sin(t * 1.1 + 2) + 0.003 * Math.sin(t * 4.9);
  if (!RC.p) { RC.p = _rcP.clone(); RC.a = aim.clone(); }
  RC.p.lerp(_rcP, 1 - Math.exp(-dt * 3)); RC.a.lerp(aim, 1 - Math.exp(-dt * 5));
}
function roboRender(pose, gear, dt, render) {
  const on = !!djcam && (ledMode === 'cam' || !!(streamer && streamer.active && streamer.source === 'avacam'));
  if (!on) { RC.p = null; return render(); }
  roboStep(pose, gear, dt);
  const c = djcam.cam, p0 = c.position.clone(), q0 = c.quaternion.clone(), f0 = c.fov;
  c.position.copy(RC.p); c.updateMatrixWorld(); c.lookAt(rig.localToWorld(_rcA.copy(RC.a))); c.rotateZ(0.006 * Math.sin(RC.t * 0.8));
  if (c.fov !== 50) { c.fov = 50; c.updateProjectionMatrix(); } c.updateMatrixWorld(true);
  const fwV = !!(facetWall && facetWall.obj.visible); if (fwV) facetWall.obj.visible = false;   // #733 the robot cam never films the CYCLOWALL (no tunnel)
  try { return render(); }
  finally { if (fwV) facetWall.obj.visible = true; c.position.copy(p0); c.quaternion.copy(q0); if (c.fov !== f0) { c.fov = f0; c.updateProjectionMatrix(); } c.updateMatrixWorld(true); }
}
function robotNeon() {   // #355 the AVACAM robot's helmet and gloves reflect the neon room (HAND FIT > NEON CHROME, on by default)
  let on = true; try { on = !xr || xr.handFit.neon !== 0; } catch (e) {}
  if (avatars.robot && avatars.robot.root) applyNeon(avatars.robot.root, renderer, on);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});

// ------------------------------------------------------------------ #379 VISUALS > FX: FLOAT and WATER (fx.js)
const FX_LABEL = { deckA: 'DECK A', deckB: 'DECK B', mixer: 'MIXER', crate: 'RECORD CASE', milk: 'MILK CRATE', neon: 'NEON SIGN' };
const _fxT = new THREE.Vector3();
function fxCandidates() {   // what a FLOAT ball can sit on (and what can ride on floated gear)
  const out = [];
  for (const k in stage.items) { const o = stage.items[k].obj; if (o.parent && o.visible) out.push({ key: k, obj: o, label: FX_LABEL[k] || (k.startsWith('milk') ? 'MILK CRATE ' + k.slice(4) : k.toUpperCase()) }); }
  for (const k in cases) { const c = cases[k], g = c.group; out.push({ key: k, obj: g, label: 'FLIGHT CASE', top: () => rig.localToWorld(_fxT.set(g.position.x, g.position.y + c.H, g.position.z)).y }); }
  for (const d of decks) if (d.record && d.record.group && d.record.group.parent) out.push({ obj: d.record.group, label: 'RECORD ON ' + d.name });
  for (const sl of sleeves) if (!sl.anchor && !sl.back && sl.g.parent) out.push({ obj: sl.g, label: 'SLEEVE' });
  for (const l of loose) if (l.rec && l.rec.group.parent) out.push({ obj: l.rec.group, label: 'RECORD' });
  return out;
}
if (!CAMERA_ROLE) {
  camera.layers.enable(USER_LAYER);   // the desktop camera draws the DJ-only helpers; the headset's eye cameras get it from fx.preRender
  fx = new FX({
    rig, renderer, camera, toast, candidates: fxCandidates,
    gearRoots: () => [...deckGroups, mixer, crateRig, ...milks(), ...Object.values(cases).map(c => c.group), ...sleeves.map(s => s.g)],
    skipRoots: () => [crateDisc, held && held.group, ...decks.map(d => d.record && d.record.group), ...loose.map(l => l.rec && l.rec.group), ...sleeves.map(s => s.disc)],   // records keep their own groove shader (DO NOT BREAK)
    sky: () => skybox.group.visible && skybox.tex ? { tex: skybox.tex, so: skybox.mats[0].uniforms.so.value, group: skybox.group } : null,
    waterHome: () => { const g = cases.caseA.group; return { p: new THREE.Vector3(g.position.x, 0.12, g.position.z), yaw: g.rotation.y }; },
    isDeck: o => o === deckGroups[0] || o === deckGroups[1], afterFloat: () => { if (deckInst) deckInst.update(); },
  });
  mprops = new MovieProps({ rig, camera, renderer, toast, scene, getColliders: () => { if (!sleeveColliders.length) refreshSleeveColliders(); return sleeveColliders; } });   // #478, #541 kinematic props
  mprops.listCb = () => { if (toolsPage === 'props') drawMixScreen(); };
  mprops.snap = f => snapPortal(f);   // #592
  mprops.snapProp = p => snapProp(p);   // #599
  mprops.extra = () => [...(portals ? portals.active() : []), ...[gopro, gopro2].filter(g => g && g.on)];   // #591 GoPros too   // #586 the B placement laser also picks up portal frames
  try { mprops.load(); } catch (e) { console.warn('movie props load', e); }
}
// ------------------------------------------------------------------ XR input (hands + controllers)
const xr = CAMERA_ROLE ? null : setupXR({   // #161: the phone has no hands or controllers to drive
  get mprops() { return mprops; },   // #479
  renderer, scene, crateRig, crate, mixer, decks, MOVABLE, saveLayout, mixVal, heldPitch, sleeveMap, crateState,
  stage, cases, resizeCase, deckGroups, clampStack, settleStack, gearLocked, gearLockMsg, snapYaw: isDeckKey, mixFeel: () => MIXFEEL, targetLightOn: () => !!settings.targetLight,   // #605   // #378
  REC, DECK, CRATE, ARM,
  castRay, interactive, pointerDown, pointerMove, pointerUp, tabletGrab, tabletHold, tabletRelease, tabletScale, saveTablet, scrDir: () => scrDir, gopro, get props() { return [gopro, gopro2, eyewear, laser, ...(boardTools ? boardTools.props() : []), chatPanel, chalkboard, ...(portals ? portals.active() : []), facetWall, ...(fx ? fx.props() : []), ...(mprops ? mprops.props() : [])].filter(Boolean); },   // #806 + eyewear; #379 + FLOAT balls, WATER   // #337 #340 #345 #346 (every portal frame that is out)
  setMix, pressControl, setPitch, setPower, pitchFromLocalZ, sliderFromLocal, setLastTouched: i => { lastTouched = i; },
  trayScreen: () => (acidTray.open ? pvScreen : null), trayPress, trayDrag, trayRelease,   // #619
  reelAt: acidReelAt, reelTurn: acidReelTurn, reelEnd: () => acidNudge(0), cassGrab, cassRelease,   // #621
  acidKnobs: acidKnobs3D, knobTick: acidKnobTick, knobEnd: acidKnobEnd, knobObj: acidKnobObj, knobAxis: acidKnobAxis,   // #608 / #616 (own line: #608 had commented out the fader / pitch helpers above)
  scratchBegin, scratchMove, scratchEnd, spindleTwist, spindleHold, spindleRelease, isVReal,
  deckState: d => ({ st: engine.state.decks[d.i], driving: !!d.motorOn && d.power !== false, model: settings.deckModel }),   // #120 haptics
  armGrab, armDrag, armRelease,
  needleDown: d => !!(d.record && ((engine.state.decks[d.i] && engine.state.decks[d.i].needle) || (d.arm && (d.arm.lift < 0.5 || d.arm.dragDown)))),   // #451
  getHeld: () => held, pullSelected, pickUpFromDeck, releaseHeld, loose, pickUpLoose,
  sleeveGrabTest, sleeveGrab, sleeveHeldBy, sleeveSlideTest, sleeveSlideTo, sleevePulled, sleeveRelease, spiderGrabTest, spiderGrab, spiderRelease,
  crateScreenPress, crateScreenRelease, mixScreenPress, holdBeat1, releaseBeat1, holdLooper, crateSelect, crateWalkStep, drawCrateScreen, layoutSleeves, crateDisc,
  // #591 A no longer pulls the GoPro to the hand: the B placement laser picks it up (grip) and pushes / pulls it (stick)
  neon, NEON, setNeonScale, saveNeonScale, releaseMilk, MILK, flyingMilk, toast, mixScreenRelease, mixScreenDrag, mixScreenDragging, mixScreenGrabAt, mixScreenNudge,
  lidShut, crateLidOpen, crateMicSelect, calTap: () => relCalTap(), lidGrabTest, lidGrab, lidRelease, lidDragTo: (P, off) => lidSet(lidAngleOf(P) + off), lidOffset: P => lidSt.a - lidAngleOf(P),
  nudgePitch: (d, delta) => { lastTouched = d.i; setPitch(d, d.pitch + delta); },
  // gemini_neon 2026-11-19: Quest right thumbstick click toggles play/stop of currently armed Looper slot (never records/clears)
  // #870 Popout Twitch ChatPanel interactive buttons ([✕] delete, REPLY -> Quest keyboard/mic, SEND)
  chatPanelPoke: (P, act) => {
    if (!chatPanel || !chatPanel.on || !chat) return null;
    const hit = chatPanel.pokeHit(P);
    if (!hit || !act) return hit;
    if (hit.kind === 'reply') {
      // #870b Stream Quest 3 system keyboard / mic dictation straight into the popout Twitch ChatPanel board (never hijacks Tablet Remote!)
      sysKbTap('chat');
    } else if (hit.kind === 'send') {
      const r = chat.send(chatDraft);
      if (r.ok) { chatDraft = ''; chatPanel.draw(chat, chatRedraw, chatDraft); toast('Sent to #' + chat.channel, 1500); }
      else if (r.err === 'no-token') toast('Paste a Twitch chat OAuth token in Settings (or CHAT > TOKEN…) to send replies.', 3800);
      else if (r.err === 'not-authed') { chat.stop(); chat.tries = 0; chat.start(); toast('Reconnecting with your token — tap SEND again in 1 s.', 2600); }
      else if (r.err === 'offline') toast('Chat not connected yet.', 2000);
    } else if (hit.kind === 'del' && hit.id) {
      chat.deleteMsg(hit.id).then(onTwitch => {
        toast(onTwitch ? 'Message deleted on Twitch & board' : 'Message removed from board', 1600);
      });
    }
    return hit;
  },
  // #881 A on the right controller: HEADSET CAM on the output / off again (back to the camera it replaced). Was the #404 GoPro summon.
  onA: () => {
    const S = streamer; if (!S) return false;
    if (S.source === 'headset') { const back = hcamBack && hcamBack !== 'headset' ? hcamBack : 'show'; hcamBack = null; S.setSource(back); toast('HEADSET CAM off: back to ' + (back === 'show' ? 'SHOWTIME!' : back.toUpperCase()), 1600); }
    else { hcamBack = S.source; if (S.stu.on && S.stu.mode !== 'show') S.setStudio('mode', 'show'); S.setSource('headset'); toast('HEADSET CAM on the output (A again = back)', 1600); }
    drawMixScreen(); return true;
  },
  // #815 left controller Y: the DJ avatar winks its left eye with a slight left smile
  onLeftY: () => { if (avatar && typeof avatar.wink === 'function') { avatar.wink(); return true; } return false; },
  // #864 left controller X: quick toggle between Holographic Hands (holohand) and Holographic Controllers (controller)
  onLeftX: () => {
    if (!xr) return false;
    const next = xr.getCtlLook() === 'controller' ? 'holohand' : 'controller';
    xr.setCtlLook(next);
    const el = document.getElementById('sHands'); if (el) el.value = next;
    drawMixScreen();
    toast(next === 'controller' ? 'HOLOGRAPHIC CONTROLLERS' : 'HOLOGRAPHIC HANDS', 1400);
    return true;
  },
  onDirroMorph: () => triggerDirroMorph(),
  // #871 Idle right thumbstick +X / -X slowly rotates the active GoPro around its center Y axis
  onRightStickX: (ax, dt) => {
    const gp = gpActive();
    if (!gp || !gp.obj) return;
    if (ax === 0) { gp.save(); return; }
    const e = new THREE.Euler().setFromQuaternion(gp.obj.quaternion, 'YXZ');
    e.y -= ax * dt * 0.72;   // ~41 deg/s smooth pan around GoPro center Y axis
    gp.obj.quaternion.setFromEuler(e);
  },
  onRightStick: () => {
    // #871 Right thumbstick click: if a GoPro is active, first press levels it (zeroes pitch & roll);
    // every subsequent press rotates & levels it on its Y axis in 15-degree steps!
    const gp = gpActive();
    if (gp && gp.obj) {
      const e = new THREE.Euler().setFromQuaternion(gp.obj.quaternion, 'YXZ');
      const tilted = Math.abs(e.x) > 0.035 || Math.abs(e.z) > 0.035;   // > 2 deg off-level
      if (!tilted) e.y += 15 * DEG;
      e.x = 0; e.z = 0;
      gp.obj.quaternion.setFromEuler(e);
      gp.save();
      toast(tilted ? 'GOPRO LEVELLED' : `GOPRO LEVEL · ${Math.round(((e.y / DEG) % 360 + 360) % 360)}° (+15°)`, 1400);
      return true;
    }
    if (!engine.ctx || !engine.looper || !looper.data) return false;
    if (looper.state === 'stop') { engine.looperPlay(); looper.state = 'play'; }
    else if (looper.state === 'play') { engine.looperStop(); looper.state = 'stop'; }
    else return false;
    if (toolsPage === 'looper') drawMixScreen();
    return true;
  },
});

// ------------------------------------------------------------------ start screen / XR
async function begin(mode) {
  // #114: one mode only: 90 Hz, foveation 0.5, 'interactive' audio (smallest buffers = least mic delay)
  await engine.init({ latencyHint: 'interactive' }); await engine.resume();
  sendPhysics();
  Object.keys(mixVal).forEach(applyMix);
  $('#start').style.display = 'none';
  if (mode === 'desktop') return;
  try {
    setRecordTexSize(2048); // only a few full-detail records exist at once; grooves need the resolution
    applyShadows(false);   // real-time shadows per the Shadows setting (#96)
    renderer.setPixelRatio(1);
    const base = mode === 'immersive-ar' ? ['local-floor', 'bounded-floor', 'hand-tracking', 'anchors'] : ['local-floor', 'bounded-floor', 'hand-tracking'];   // #210 anchors (AR only: Quest Browser drops immersive-vr if AR anchors are requested/restored)
    let session = null;
    if (mode === 'immersive-ar') {   // #411 (#408 depth test): Quest 3 depth for occlusion, Space Setup planes for the laser
      try { session = await navigator.xr.requestSession(mode, { optionalFeatures: [...base, 'depth-sensing', 'plane-detection', 'mesh-detection'], depthSensing: { usagePreference: ['gpu-optimized'], dataFormatPreference: ['luminance-alpha', 'float32'] } }); }
      catch (e) { console.warn('depth / planes refused, plain passthrough', e); }
    }
    if (!session) session = await navigator.xr.requestSession(mode, { optionalFeatures: base });
    renderer.xr.setReferenceSpaceType('local-floor');
    renderer.xr.setFoveation(0.5);
    await renderer.xr.setSession(session);
    if (session.updateTargetFrameRate && session.supportedFrameRates) {
      const want = 72;   // #267 (owner): 72 Hz, 90 dropped ~13 frames per 10 s on the Quest 3
      const rates = [...session.supportedFrameRates];
      if (rates.includes(want)) session.updateTargetFrameRate(want).catch(() => {});
    }
    rig.position.set(-0.05, 0, -0.62); rig.rotation.set(0, 0, 0);
    if (mode === 'immersive-ar') anchorSetup(session);   // #210 pin the gear to the room (restores the saved pin in a known room)
    xr.setHandMode('3d');   // #268 (owner): no passthrough cut-out for tracked hands; always the 3D hands
    // passthrough rooms are much dimmer than the studio environment: tone reflections down so metal isn't self-lit
    arMode = mode === 'immersive-ar';
    if (mode === 'immersive-ar') { scene.background = null; room.visible = false; skybox.group.visible = skyShadow.visible = false; scene.environmentIntensity = settings.arRefl / 100; if (dome.on) applySky(); applyArLook(); }   // #598   // #346 the dome shows in passthrough
    else applySky();   // #182: stereo panoramas split per eye while presenting   // #180: was a fixed 0.28, now Settings > Reflections in passthrough (default 60 %)
    tidyRecords();   // #242 every VR / passthrough start: records lying about go back into the crate
    Object.assign(xrDiag, { t0: performance.now(), frames: 0, err: '', errN: 0, mode });
    session.addEventListener('visibilitychange', () => { if (session.visibilityState !== 'visible') xrDiag.vis = session.visibilityState; });
    session.addEventListener('end', () => {   // #418 why did it end?
      const secs = ((performance.now() - xrDiag.t0) / 1000).toFixed(1);
      const msg = `${xrDiag.mode === 'immersive-vr' ? 'Full VR' : 'Passthrough'} ended after ${secs} s, ${xrDiag.frames} frames` + (xrDiag.vis ? `, last state ${xrDiag.vis}` : '') + (xrDiag.err ? ` · ${xrDiag.errN} frame errors, first: ${xrDiag.err}` : ' · no frame errors');
      try { localStorage.setItem('vire.xrLastEnd', new Date().toISOString() + ' ' + msg); } catch {}
      console.warn(msg); setTimeout(() => toast(msg, 15000), 300);
    });
    session.addEventListener('end', () => { rigAnchor = null; anchorPending = false; rig.rotation.set(0, 0, 0); arMode = false; applyArLook(); applyShadows(false); xr.end(); rig.position.set(0, 0, 0); applySky(); scene.environmentIntensity = envLight.intensity; });
    toast('Reach out and touch: pinch or grip right at a knob, fader, tonearm or record', 5000);
  } catch (e) { $('#start').style.display = ''; toast('Could not start XR: ' + e.message, 4000); }
}

// ---- environment light
function envImageStored() { try { return localStorage.getItem('vire.envimage'); } catch { return null; } }
async function applyEnv() {
  envLight.stopCamera(); envLight.mix = settings.envMix / 100;
  if (settings.env === 'image') {
    const url = envImageStored();
    if (!url) { envLight.setImage(null); skybox.setImage(null); applySky(); return; }
    const im = new Image(); im.src = url; await im.decode().catch(() => {}); envLight.setImage(im);
    skyKeyLight = im.width ? brightestDir(im) : null; skyAvg = im.width ? panoAvg(im) : null;
    if (settings.sky === 'on') await ensureSky();
  } else { envLight.setImage(null); skyKeyLight = null; skyAvg = null; }
  applySky();
}
// #182: layout of a picture (per Settings > Pano type): { layout: 'mono' | 'ou' | 'sbs', swap } or null = not a panorama
// #821 EAC (YouTube 3x2 equi-angular cubemap): a name with 'eac' / 'snapyt', or Pano type EAC; drawn as one mono picture, the dome shader unfolds it
function isEacName(n) { return /(^|[^a-z])eac|snapyt/i.test(n || ''); }   // 'eac' starting a word (_eac, -eac, EAC360; not beach / peace), or a snapyt download (#822)
function wantEac() { const t = settings.skyType; return t === 'eac' || (t === 'auto' && isEacName(settings.skyFile)); }
function skyLayoutFor(w, h) {
  const t = settings.skyType;
  if (t === 'eac' || (t === 'auto' && isEacName(settings.skyFile))) return { layout: 'mono', swap: false };   // #821
  if (t === 'auto') { const l = detectLayout(w, h); return l ? { layout: l, swap: false } : null; }
  return { layout: t.replace('-swap', ''), swap: t.endsWith('-swap') };
}
// Use a picked (or stored) image file: the lighting copy (left eye, <= 2048 wide) and, for panoramas, the full-size sky.
async function useSkyFile(f, fresh) {
  if (skydome) skydome.active = false;
  skyFactory = false;   // #538 a real sky replaces the factory one
  const bmp = await createImageBitmap(f), L = skyLayoutFor(bmp.width, bmp.height);
  let c;
  if (L) c = leftEyeCanvas(bmp, L.layout, L.swap, 2048);
  else {   // #143 / #175: landscape photos keep up to 2048 px wide, others 1024
    c = document.createElement('canvas');
    c.width = Math.min(bmp.width / bmp.height >= 1.3 ? 2048 : 1024, bmp.width); c.height = Math.round(c.width * bmp.height / bmp.width);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);   // #178: keep this line out of the comment above
  }
  const dims = [bmp.width, bmp.height]; bmp.close();
  try { localStorage.setItem('vire.envimage', c.toDataURL('image/jpeg', 0.85)); } catch { if (fresh) toast('Image too large to remember; it will be used this session only'); }
  envLight.setImage(c); skyKeyLight = brightestDir(c); skyAvg = panoAvg(c);
  if (L) { try { closeSkyVideo(); await skybox.load(f, L.layout, L.swap); skybox.setHeight(settings.skyH); } catch (e) { skybox.setImage(null); toast('Panorama too big for this device: ' + e.message, 4000); } }
  else skybox.setImage(null);
  setDomeEac(!!L && wantEac());   // #821 on for EAC, off for everything else (was on-only, #797)
  skyInfo(dims, L); applySky();
}
async function ensureSky(force) {   // full-size panorama from storage, loaded when first shown (#346 force: for the DOME, whatever the light setting)
  if ((skybox.tex && !skyFactory) || (settings.env !== 'image' && !force)) return;
  if (settings.skyMedia) {   // #185 chosen from the media library (mixer Video page)
    const i = settings.skyMedia.indexOf('/'), folder = settings.skyMedia.slice(0, i), f = await media.getFile(folder, settings.skyMedia.slice(i + 1));
    if (f) { if (folder === 'Video pano') await useSkyVideo(f); else await useSkyFile(f, false); return; }
  }
  const f = await loadPano(); if (f) { await useSkyFile(f, false); return; }
  if (force && !skybox.tex) await useFactorySky();   // #538 nothing picked yet: the DOME starts with the factory sky
}
// #538 (owner) factory sky: img/sky_factory.jpg (the owner's sci-fi corridor, 2:1 mono). Only the dome / skybox texture: the
// lighting copy and the saved sky are left alone, and any sky the DJ picks (VISUALS > PANO > SKY, start page) replaces it.
var skyFactory;   // var with no value: ensureSky may run before this line
async function useFactorySky() {
  try {
    const r = await fetch('img/sky_factory.jpg'); if (!r.ok) throw new Error('HTTP ' + r.status);
    const b = await r.blob(); if (skybox.tex) return;   // a real sky arrived meanwhile
    closeSkyVideo(); await skybox.load(b, 'mono', false); skybox.setHeight(settings.skyH); skyFactory = true; applySky();
  } catch (e) { console.warn('factory sky', e); }
}
// #185 sky from the library: a still (Pano) or a looping video panorama (Video pano)
let skyVid = null;
function closeSkyVideo() { if (skyVid) { closePanoVideo(skyVid); skyVid = null; } }
// #730 / #731 (owner) VISUALS > PANO: pick a thumbnail, then SKY puts it it becomes the sky, the DOME and the stream's backdrop
// DOME turn on; with a GoPro out the stream shows the GoPro shot over it, and portals stay in the scene as they are.
async function panoToDome(folder, name) {
  try {
    if (skydome) skydome.active = false;
    await useSkyMedia(folder, name);
    if (cine) cine.markPanoStarted();
    setBackdrop('dome'); if (!dome.on) await setDome(true);
    const gp = gpActive(); if (gp && streamer && streamer.source !== 'show') streamer.setSource('show');
  } catch (e) { toast('Dome: ' + e.message, 4000); }
  drawMixScreen();
}
// #858 Freeze-Frame Handover: freeze Video A's current frame, close Video A decoder, open Video B / Still B, crossfade smoothly
async function blendToPano(folder, name, durSec = 7.5) {
  if (!cine || cine.panoBlending) return;
  const f = await media.getFile(folder, name);
  if (!f) { toast('Not on this headset: ' + name, 2500); return; }
  cine.panoBlending = true;
  if (toolsPage === 'cine' || toolsPage === 'panolist') drawMixScreen();
  try {
    // 1. Freeze current pano frame onto mapA
    skybox.freezeCurrent(skyVid);
    // 2. Immediately free old video decoder BEFORE opening the next video
    closeSkyVideo();
    skyFactory = false;
    settings.skyMedia = folder + '/' + name; settings.skyFile = name + ':' + f.size;
    const p = skyPrefs()[settings.skyFile] || { h: 1.5, turn: 0, type: 'auto', key: 'on' };
    Object.assign(settings, { skyH: p.h, skyTurn: p.turn, skyType: p.type, skyKey: p.key, env: 'image', sky: 'on' });
    saveSettings(); syncSettingsUI();
    const eac = wantEac();
    if (folder === 'Video pano') {
      const { video, snap } = await openPanoVideo(f);
      skyVid = video; video._vname = f.name;
      const L = skyLayoutFor(video.videoWidth, video.videoHeight) || { layout: 'mono', swap: false };
      const c = leftEyeCanvas(snap, L.layout, L.swap, 2048);
      try { localStorage.setItem('vire.envimage', c.toDataURL('image/jpeg', 0.85)); } catch {}
      envLight.setImage(c); skyKeyLight = brightestDir(c); skyAvg = panoAvg(c);
      const vt = new THREE.VideoTexture(video);
      vt.colorSpace = THREE.SRGBColorSpace; vt.wrapS = THREE.RepeatWrapping; vt.wrapT = THREE.ClampToEdgeWrapping;
      vt.minFilter = THREE.LinearFilter; vt.magFilter = THREE.LinearFilter; vt.generateMipmaps = false;
      skybox.setHeight(settings.skyH);
      skybox.beginCrossfade(vt, L.layout, L.swap, eac, durSec);
    } else {
      const full = await createImageBitmap(f, { imageOrientation: 'flipY' });
      const [w, h] = skybox.fit(full.width, full.height);
      const bmp = (w === full.width && h === full.height) ? full : await createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
      if (bmp !== full) full.close();
      const L = skyLayoutFor(bmp.width, bmp.height) || { layout: 'mono', swap: false };
      const st = new THREE.Texture(bmp);
      st.flipY = false; st.colorSpace = THREE.SRGBColorSpace; st.wrapS = THREE.RepeatWrapping; st.wrapT = THREE.ClampToEdgeWrapping;
      st.minFilter = THREE.LinearMipmapLinearFilter; st.magFilter = THREE.LinearFilter; st.anisotropy = 4; st.needsUpdate = true;
      st.onUpdate = () => { if (bmp.close) bmp.close(); };
      skybox.setHeight(settings.skyH);
      skybox.beginCrossfade(st, L.layout, L.swap, eac, durSec);
    }
    cine.markPanoStarted();
    setBackdrop('dome'); if (!dome.on) await setDome(true);
    toast('Blending → ' + name, 2000);
  } catch (e) {
    cine.panoBlending = false;
    toast('Pano blend error: ' + e.message, 3500);
  }
  drawMixScreen();
}
function blendNextPano() {
  if (!cine || cine.panoBlending) return;
  const nxt = cine.nextPanoItem();
  if (!nxt) { toast('PANO LIST is empty (add panos in VISUALS > PANO)', 2500); return; }
  blendToPano(nxt.folder, nxt.name, 7.5);
}
async function useSkyMedia(folder, name) {
  const f = await media.getFile(folder, name); if (!f) { toast('Not on this headset: ' + name); return; }
  settings.skyMedia = folder + '/' + name; settings.skyFile = name + ':' + f.size;
  const p = skyPrefs()[settings.skyFile] || { h: 1.5, turn: 0, type: 'auto', key: 'on' };
  Object.assign(settings, { skyH: p.h, skyTurn: p.turn, skyType: p.type, skyKey: p.key, env: 'image', sky: 'on' });
  saveSettings(); syncSettingsUI();
  if (folder === 'Video pano') await useSkyVideo(f); else { closeSkyVideo(); await useSkyFile(f, true); }
  toast('Sky: ' + name + (dome.eac ? ' (EAC)' : ''), 2000);
}
async function useSkyVideo(f) {
  closeSkyVideo(); skyFactory = false;   // #538
  const { video, snap } = await openPanoVideo(f); skyVid = video; video._vname = f.name;   // #832
  const L = skyLayoutFor(video.videoWidth, video.videoHeight) || { layout: 'mono', swap: false };
  const c = leftEyeCanvas(snap, L.layout, L.swap, 2048);
  try { localStorage.setItem('vire.envimage', c.toDataURL('image/jpeg', 0.85)); } catch {}
  envLight.setImage(c); skyKeyLight = brightestDir(c); skyAvg = panoAvg(c);
  skybox.setVideo(video, L.layout, L.swap); skybox.setHeight(settings.skyH);
  setDomeEac(wantEac());   // #821
  skyInfo([video.videoWidth, video.videoHeight], L); applySky();
}
function skyInfo(dims, L) {
  const el = $('#skyInfo'); if (!el) return;
  if (!dims) { el.textContent = ''; return; }
  if (!L) { el.textContent = `${dims[0]} x ${dims[1]}: not a 360 panorama, shown as a wrap-around picture (no grounded floor).`; return; }
  const eyeW = L.layout === 'sbs' ? dims[0] / 2 : dims[0], ppd = eyeW / 360;
  el.textContent = `${dims[0]} x ${dims[1]}, ${L.layout === 'mono' ? 'mono' : 'stereo ' + (L.layout === 'ou' ? 'over-under' : 'side-by-side')}` +
    (skybox.size && skybox.size[0] < dims[0] ? ` (shown at ${skybox.size[0]} x ${skybox.size[1]})` : '') + `, ${ppd.toFixed(1)} px per degree` +
    (ppd < 15 ? ': soft in the headset; 8192 x 4096 mono is sharp.' : '.') + ' Orbit the view and set the height until the floor stops sliding under the gear.';
}
// #175 / #182: skybox. With an image chosen and 'Show as surroundings' on, the studio room is hidden in Desktop and
// Full VR. A 360 panorama becomes the grounded skybox; other pictures stay a plain background. Passthrough always
// shows the real room.
const DEG = Math.PI / 180;
// #379 PANO SPIN (VISUALS > PANO, 0 to 5 = degrees a second): the panorama (and the light and reflections taken from it) turns slowly
// round the booth. Stopping leaves it where it got to; the saved per-picture TURN is not changed.
const skySpin = { speed: 0, ang: 0 };
/* #389 PANO SPIN has no control any more (PANO TURN is a manual bar), so a saved spin is ignored */
function setSkyTurn(v) {   // #389 the PANO TURN bar (same as the start page's Pano turn slider)
  settings.skyTurn = clamp(Math.round(v), 0, 359); const el = $('#sSkyTurn'); if (el) { el.value = settings.skyTurn; const t = $('#skyTurnVal'); if (t) t.textContent = settings.skyTurn + '°'; }
  saveSettings(); saveSkyPrefs(); applySky(); drawMixScreen();
}
function setSkySpin(v) { skySpin.speed = clamp(Math.round(v * 4) / 4, 0, 5); try { localStorage.setItem('vire.skySpin', String(skySpin.speed)); } catch {} }
function applySkyTurn() {
  const full = !arMode && settings.env === 'image' && settings.sky === 'on' && !!skybox.tex;
  const domeOn = !CAMERA_ROLE && dome.on && !!skybox.tex;
  const turn = (settings.env === 'image' ? settings.skyTurn * DEG : 0) + skySpin.ang;
  const dl = domeLightOn(), dTurn = settings.skyTurn * DEG + skySpin.ang + dome.turn * DEG;   // #611 DOME LIGHT turns with the dome
  skybox.setTurn(domeOn ? dTurn : turn); scene.environmentRotation.set(0, dl ? dTurn : turn, 0); scene.backgroundRotation.set(0, turn, 0);
  // key light from the picture's brightest area (windows, lamps), at least 35 deg up so shadows stay short
  if (((full && settings.skyKey === 'on') || dl) && skyKeyLight) {
    const d = _skyD.copy(skyKeyLight.dir).applyAxisAngle(_yAxis, dl ? dTurn : turn);
    const hz = Math.hypot(d.x, d.z) || 1, up = Math.max(d.y, Math.sin(35 * DEG)), k = Math.sqrt(1 - up * up) / hz;
    key.position.set(d.x * k, up, d.z * k).multiplyScalar(2.7).add(key.target.position);
    key.color.setRGB(1, 1, 1).lerp(skyKeyLight.color, 0.5);
  } else { key.position.copy(KEY_POS); key.color.setRGB(1, 1, 1); }
}
const _skyD = new THREE.Vector3();
var domeLoading = false;   // #765 the DOME always has a sky: the picked one, else the spaceship interior (img/sky_factory.jpg)
function domeSkyEnsure() {
  if (CAMERA_ROLE || !dome.on || skybox.tex || domeLoading) return;
  domeLoading = true;
  ensureSky(true).catch(e => console.warn('dome sky', e))
    .then(() => (skybox.tex ? null : useFactorySky()))
    .finally(() => { domeLoading = false; if (skybox.tex) applySky(); drawMixScreen(); });
}
function applySky() {
  domeSkyEnsure();   // #765 any DOME switch (PORTALS SETUP, SHOWTIME!, CYCLOWALL, VJ desk, a saved DOME at start) gets a sky
  const want = !arMode && settings.env === 'image' && settings.sky === 'on';
  const full = want && !!skybox.tex, bg = want && !full && envLight.skyTex;
  const domeOn = !CAMERA_ROLE && dome.on && !!skybox.tex;   // #346 the DOME: this sky in any mode, passthrough too, at its own size
  scene.background = arMode ? null : bg ? envLight.skyTex : full ? null : BG;
  skybox.group.visible = full || domeOn; skyShadow.visible = full;
  skybox.setRadius(domeOn ? dome.r : 20);
  if (skyVid) { if (full || domeOn) skyVid.play().catch(() => {}); else skyVid.pause(); }   // #185 video pano only decodes while shown
  skybox.setStereo(renderer.xr.isPresenting);
  room.visible = !arMode && !full && !bg && !domeOn;
  applySkyTurn();   // #379 turn + key light, also called every frame while PANO SPIN runs
}
// per-image pano settings (height, turn, type, key light), keyed by file name + size
function skyPrefs() { try { return JSON.parse(localStorage.getItem('vire.skyPrefs') || '{}'); } catch { return {}; } }
function saveSkyPrefs() {
  if (!settings.skyFile) return; const m = skyPrefs();
  m[settings.skyFile] = { h: settings.skyH, turn: settings.skyTurn, type: settings.skyType, key: settings.skyKey };
  try { localStorage.setItem('vire.skyPrefs', JSON.stringify(m)); } catch {}
}
$('#fEnv').onchange = async e => {
  const f = e.target.files && e.target.files[0]; if (!f) return; e.target.value = '';
  settings.skyFile = f.name + ':' + f.size; settings.skyMedia = ''; closeSkyVideo();
  const p = skyPrefs()[settings.skyFile] || { h: 1.5, turn: 0, type: 'auto', key: 'on' };
  Object.assign(settings, { skyH: p.h, skyTurn: p.turn, skyType: p.type, skyKey: p.key });
  settings.env = 'image'; saveSettings(); syncSettingsUI();
  skybox.setImage(null); await savePano(f);   // full size kept in the site's storage (OPFS)
  await useSkyFile(f, true);
};
$('#sSkyH').oninput = e => { settings.skyH = +e.target.value; saveSettings(); saveSkyPrefs(); $('#skyHVal').textContent = settings.skyH.toFixed(2) + ' m'; skybox.setHeight(settings.skyH); };
$('#sSkyTurn').oninput = e => { settings.skyTurn = +e.target.value; saveSettings(); saveSkyPrefs(); $('#skyTurnVal').textContent = settings.skyTurn + '°'; applySky(); };
$('#sSkyType').onchange = async e => { settings.skyType = e.target.value; saveSettings(); saveSkyPrefs(); skybox.setImage(null); closeSkyVideo(); await ensureSky(); applySky(); };
$('#sSkyKey').onchange = e => { settings.skyKey = e.target.value; saveSettings(); saveSkyPrefs(); applySky(); };
$('#bEnvImg').onclick = () => $('#fEnv').click();
// #176 LED wall videos: picked each session (the browser can't keep a folder), up to 5, played muted
$('#bLedPick').onclick = () => $('#fLed').click();
$('#bMediaAdd').onclick = () => $('#fMedia').click();   // #234
$('#fMedia').onchange = async e => {
  const fs = [...e.target.files]; if (!fs.length) return;
  const info = $('#mediaAddInfo'), say = t => { info.textContent = t; };
  const as = ($('#sMediaAs') && $('#sMediaAs').value) || 'auto';
  try { say(await importMedia(fs, null, say, as)); } finally { e.target.value = ''; }   // #822/#872b clear input AFTER reading files!
};
$('#fLed').onchange = async e => {   // #546 the start page only adds videos to the VIDEO library; the VJ plays them (CYCLOWALL NOW) or builds the CYCLOWALL LIST (+ CYCLOWALL) on the VISUALS page
  const all = [...(e.target.files || [])].filter(f => /^video\//.test(f.type) || /\.(mp4|webm|mov|m4v)$/i.test(f.name)); e.target.value = '';
  if (!all.length) { $('#ledList').textContent = 'No playable videos in that pick (mp4 / webm).'; return; }
  $('#ledList').textContent = 'Copying into the VIDEO library…';
  try { const msg = await importMedia(all, 'Video'); $('#ledList').textContent = `${msg}: ${all.map(f => f.name).join(' · ')}. Play them from VISUALS > Video (CYCLOWALL NOW, or + CYCLOWALL to build a playlist).`; }
  catch (er) { $('#ledList').textContent = 'Could not copy: ' + (er.message || er); }
  drawMixScreen();
};
$('#cOccl').onchange = e => { settings.occlusion = e.target.checked; saveSettings(); drawMixScreen(); };   // #411
$('#cRoomHits').onchange = e => { settings.roomHits = e.target.checked; saveSettings(); drawMixScreen(); };
$('#sArRefl').oninput = e => { settings.arRefl = +e.target.value; saveSettings(); $('#arReflVal').textContent = settings.arRefl + '%'; if (arMode) scene.environmentIntensity = settings.arRefl / 100; };
$('#sEnvMix').oninput = e => { settings.envMix = +e.target.value; saveSettings(); envLight.setMix(settings.envMix / 100); $('#envMixVal').textContent = settings.envMix + '%'; };

// ---- settings UI
function syncSettingsUI() {
  $('#sSource').value = settings.source; $('#sXml').value = settings.xml; $('#sHands').value = xr ? xr.getCtlLook() : '3dhands';   // #286 same switch as DJ TOOLS > CONTROLLERS
  $('#sGlow').value = settings.glow; $('#sShadows').value = settings.shadows; $('#sMicRoute').value = settings.micRoute; showMicRoute();
  $('#sEnv').value = settings.env; $('#sEnvMix').value = settings.envMix; $('#envMixVal').textContent = settings.envMix + '%';
  $('#sSpect').value = settings.spect; $('#rowSpect').hidden = settings.spect !== 'on'; $('#spectCode').textContent = spectCode();
  { const u = f => new URL(f, location.href).href.replace(/[?#].*$/, ''); $('#spectUrlP').textContent = u('spectator.html'); $('#spectUrlV').textContent = u('dirrovj.html'); }   // #511 the full address (cabin.dirrodj.club/cly3dj/... or the dev folder)
  $('#sDeckModel').value = settings.deckModel; $('#sRecWeight').value = settings.recWeight; $('#sSlipmat').value = settings.slipmat; $('#cPll').checked = !!settings.pll;
  $('#bEnvImg').hidden = settings.env !== 'image'; $('#rowEnvMix').hidden = settings.env === 'studio';
  if ($('#sArSoft')) { $('#sArSoft').checked = settings.arSoft !== false; $('#sArSoft').onchange = e => { settings.arSoft = e.target.checked; saveSettings(); applyArLook(); }; }   // #598
  $('#sArRefl').value = settings.arRefl; $('#arReflVal').textContent = settings.arRefl + '%';
  $('#cOccl').checked = settings.occlusion !== false; $('#cRoomHits').checked = settings.roomHits !== false;   // #411
  $('#sSky').value = settings.sky; $('#rowSky').hidden = settings.env === 'studio';
  const skyAdj = settings.env !== 'image' || settings.sky !== 'on';
  for (const id of ['#rowSkyH', '#rowSkyTurn', '#rowSkyType', '#rowSkyKey', '#skyInfo']) $(id).hidden = skyAdj;
  $('#sSkyH').value = settings.skyH; $('#skyHVal').textContent = (+settings.skyH).toFixed(2) + ' m';
  $('#sSkyTurn').value = settings.skyTurn; $('#skyTurnVal').textContent = settings.skyTurn + '°';
  $('#sSkyType').value = settings.skyType; $('#sSkyKey').value = settings.skyKey;
  $('#rowXml').hidden = settings.source !== 'pc';
  $('#rowImport').hidden = settings.source !== 'headset';
  if (settings.source === 'headset') showStorage();
}
// Browsers may wipe site storage unless it is marked persistent (CLAUDE.md #40). Installed apps get it
// most reliably, so the page is also an installable app (manifest + service worker).
// #753 keep this site's storage (keys, settings, songs) from being cleared by the browser: ask once per load, silently (Chrome grants it
// to sites you use often or installed; it never shows a prompt), and offer a settings file as the backup
(async () => { try { if (navigator.storage && navigator.storage.persisted && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {} })();
function settingsFileSave() {
  const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('vire.')) { const v = localStorage.getItem(k); if (v != null && v.length < 3e6) o[k] = v; } }
  const d = new Date(), p2 = n => String(n).padStart(2, '0'), name = `DirroDJ_settings_${location.host.replace(/[^\w.-]/g, '_')}_${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'DirroDJ', host: location.host, saved: d.toISOString(), keys: o })], { type: 'application/json' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast('Settings file saved to Downloads (it holds your Twitch and Discogs keys: keep it private)', 5000);
}
async function settingsFileLoad(f) {
  try { const j = JSON.parse(await f.text()); const ks = j && j.keys; if (!ks || typeof ks !== 'object') throw new Error('not a DirroDJ settings file');
    let n = 0; for (const [k, v] of Object.entries(ks)) if (k.startsWith('vire.') && typeof v === 'string') { localStorage.setItem(k, v); n++; }
    toast(n + ' settings loaded: reloading', 2500); setTimeout(() => location.reload(), 900);
  } catch (e) { toast('Settings file: ' + e.message, 5000); }
}
{ // #754 recordings folder (laptop Chrome; the Quest's browser has no folder picker, REC MASTER keeps using Downloads there)
  const row = document.getElementById('recDirRow'), st = document.getElementById('recDirSt'), pb = document.getElementById('bRecPend');
  if (row) import('./reccopy.js').then(rc => {
    if (!rc.canPick()) return; row.hidden = false;
    const show = async () => { const h = await rc.getFolder(), ok = h && await rc.folderPerm(h, false), n = rc.pending().length; st.textContent = h ? 'Takes are copied to: ' + h.name + (ok ? '' : ' (click to allow again)') : 'No folder: takes go to Downloads (REC MASTER) / stay in the browser (VIDREC).'; pb.hidden = !n; pb.textContent = 'Copy waiting takes (' + n + ')'; };
    document.getElementById('bRecDir').onclick = async () => { try { const h = await rc.getFolder(); if (h && !(await rc.folderPerm(h, false)) && await rc.folderPerm(h, true)) { show(); return; } await rc.chooseFolder(); } catch {} show(); };
    pb.onclick = async () => { const r = await rc.copyPending(true); toast(r.ok + ' take(s) copied' + (r.bad ? ', ' + r.bad + ' still waiting' : ''), 4000); show(); };
    show();
  });
}
{ const b = document.getElementById('bSetSave'), l = document.getElementById('bSetLoad'), fi = document.getElementById('fSetLoad');
  if (b) b.onclick = settingsFileSave; if (l && fi) { l.onclick = () => fi.click(); fi.onchange = () => { if (fi.files[0]) settingsFileLoad(fi.files[0]); fi.value = ''; }; } }
async function showPersist() {
  let p = false; try { p = await navigator.storage.persisted(); } catch {}
  $('#persistStatus').textContent = p
    ? `Storage is persistent on ${location.host}: songs stay until you press Clear.`
    : `Storage on ${location.host} is NOT persistent yet: the browser may clear it when it closes. Press "Keep songs on this headset", and if it is refused, install DirroDJ from the browser menu (Install app / Add to home) and open it from there. Always use the same address; a different address has separate storage.`;
  $('#bPersist').hidden = p;
}
$('#bPersist').onclick = async () => {
  let ok = false; try { ok = await navigator.storage.persist(); } catch {}
  toast(ok ? 'Songs will be kept' : 'The browser refused: install DirroDJ as an app and open it from there', 5000); showPersist();
};
window.__vireStage = 'service worker';
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
  // hand the worker everything this page already loaded (app code, three.js, models) for offline use (#66)
  const own = u => u.startsWith(location.origin) && !/\/vire-music\/|\.(mp3|m4a|wav|flac|aiff?|ogg|mp4|m4v|webm|mov)(\?|$)/i.test(u);
  const urls = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(r => r.name).filter(own)];
  if (reg.active) reg.active.postMessage({ cache: [...new Set(urls)] });
}).catch(() => {});

async function showStorage() {
  showPersist();
  const idx = await store.loadIndex(); const est = await store.usage();
  const mb = n => (n / 1048576).toFixed(0) + ' MB';
  $('#impStatus').textContent = `${idx.filter(f => !/\.xml$/i.test(f.path) && !VIDEO_EXT.test(f.path)).length} songs, ${idx.filter(f => VIDEO_EXT.test(f.path)).length} VideoVinyl videos, ${idx.filter(f => /\.xml$/i.test(f.path)).length} XML stored` +
    (est ? ` · using ${mb(est.usage || 0)} of ${mb(est.quota || 0)} available to this site` : '');
}
{ const d = $('#sDiscogs'); if (d) { d.value = discogsToken(); d.addEventListener('change', () => { setDiscogsToken(d.value.trim()); drawMixScreen(); }); } }   // #729 Discogs token on the 2D page
{ const k = $('#sTwitchKey'); if (k) { k.value = streamKey.get(); k.addEventListener('change', () => { streamKey.set(k.value); drawMixScreen(); }); } }   // #331
{ const c = $('#sTwitchChan'); if (c) { c.value = chatChannel.get(); c.addEventListener('change', () => { chatChannel.set(c.value); if (chat) { chat.stop(); chat.tries = 0; if (chatChannel.get()) chat.start(); } }); } }   // #340
{ const t = $('#sTwitchTok'); if (t) { t.value = chatToken.get(); t.addEventListener('change', () => { chatToken.set(t.value); if (chat) { chat.stop(); chat.tries = 0; if (chatChannel.get()) chat.start(); } drawMixScreen(); }); } }   // #869
$('#sHands').addEventListener('change', e => { if (xr) { xr.setCtlLook(e.target.value); drawMixScreen(); } });   // #286 (owner) 3D hands / controllers from the start page
for (const [id, k] of [['#sSource', 'source'], ['#sXml', 'xml'], ['#sEnv', 'env'], ['#sGlow', 'glow'], ['#sShadows', 'shadows'], ['#sMicRoute', 'micRoute'],
  ['#sDeckModel', 'deckModel'], ['#sRecWeight', 'recWeight'], ['#sSlipmat', 'slipmat'], ['#sSpect', 'spect'], ['#sSky', 'sky']]) {
  $(id).onchange = async e => {
    if (k === 'xml') {
      if (e.target.value.startsWith('folder:')) {
        const fname = e.target.value.replace('folder:', '');
        const f = window._folderXmlFiles && window._folderXmlFiles.get(fname);
        if (f) {
          window._customXmlText = await f.text();
          window._customXmlName = f.name;
        }
      } else if (!window._customXmlName || window._customXmlName !== e.target.value) {
        window._customXmlText = null;
        window._customXmlName = null;
      }
    }
    settings[k] = e.target.value; saveSettings(); syncSettingsUI();
    if (k === 'deckModel' || k === 'recWeight' || k === 'slipmat') sendPhysics();
    if (k === 'glow') setGlowMode(glowMat, settings.glow);
    if (k === 'micRoute') { if (micOn) { micOn = false; engine.setMicOn(false); } if (engine.mic) engine.micClose(); showMicRoute(); }
    if (k === 'shadows') applyShadows(false);
    if (k === 'spect') applySpect();
    if (k === 'sky') ensureSky().then(applySky);
    if (k === 'source' || k === 'xml') loadLibrary();
    if (k === 'env') { if (settings.env === 'image' && !envImageStored()) $('#fEnv').click(); applyEnv(); }
  };
}

async function refreshXmlList() {
  const sel = $('#sXml');
  if (!sel) return;
  try {
    const res = await fetch('SONGSXML/index.json');
    if (res.ok) {
      const list = await res.json();
      for (const item of list) {
        const val = 'SONGSXML/' + item;
        if (![...sel.options].some(o => o.value === val)) {
          const opt = document.createElement('option');
          opt.value = val;
          opt.textContent = `${item} (SONGSXML)`;
          sel.insertBefore(opt, sel.firstChild);
        }
      }
    }
  } catch {}
  if (settings.xml && [...sel.options].some(o => o.value === settings.xml)) {
    sel.value = settings.xml;
  }
}
refreshXmlList();

if ($('#bBrowseXml')) {
  $('#bBrowseXml').onclick = () => $('#fXml').click();
  $('#fXml').onchange = async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      window._customXmlText = await file.text();
      window._customXmlName = file.name;
      let opt = [...$('#sXml').options].find(o => o.value === file.name);
      if (!opt) {
        opt = document.createElement('option');
        opt.value = file.name;
        opt.textContent = `${file.name} (Local file)`;
        $('#sXml').appendChild(opt);
      }
      $('#sXml').value = opt.value;
      settings.xml = opt.value;
      saveSettings();
      toast(`Loaded ${file.name}`);
      loadLibrary();
    } catch (err) {
      toast('Failed to read XML: ' + err.message);
    }
  };
}

if ($('#bBrowseXmlFolder')) {
  $('#bBrowseXmlFolder').onclick = () => $('#fXmlFolder').click();
  $('#fXmlFolder').onchange = async e => {
    const files = [...(e.target.files || [])].filter(f => /\.xml$/i.test(f.name));
    if (!files.length) {
      toast('No .xml files found in selected folder');
      return;
    }
    window._folderXmlFiles = new Map(files.map(f => [f.name, f]));
    $('#sXml').innerHTML = '';
    for (const f of files) {
      const opt = document.createElement('option');
      opt.value = 'folder:' + f.name;
      opt.textContent = f.webkitRelativePath || f.name;
      $('#sXml').appendChild(opt);
    }
    const first = files[0];
    $('#sXml').value = 'folder:' + first.name;
    window._customXmlText = await first.text();
    window._customXmlName = first.name;
    settings.xml = 'folder:' + first.name;
    saveSettings();
    toast(`Found ${files.length} XMLs. Loaded ${first.name}`);
    loadLibrary();
  };
}
$('#cPll').onchange = e => { settings.pll = e.target.checked; saveSettings(); sendPhysics(); };
// #120: turntable physics settings go to the deck worklet (both decks)
function sendPhysics() {
  engine.post({ type: 'physics', model: settings.deckModel, recMass: (+settings.recWeight || 180) / 1000, mat: settings.slipmat, pll: !!settings.pll,
    fricK: FEEL.fric / 100, nudgeK: FEEL.nudge / 100, spinK: FEEL.spin / 100, workflow: settings.ttWorkflow || 'original' });   // #423 TURNTABLE FEEL + VReal workflow
}
// #113: the device / feedback-guard rows only matter when the app opens the mic itself
function showMicRoute() { $('#rowMicApp').hidden = settings.micRoute !== 'app'; }
$('#sMicRoute').value = settings.micRoute; showMicRoute();
// microphone choice (CLAUDE.md #60). Device names only appear once the browser has mic permission.
async function listMics() {
  const sel = $('#sMic'); if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) { $('#micStatus').textContent = 'No microphone access on this page (needs HTTPS).'; return; }
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
  sel.innerHTML = '<option value="">Default (headset\'s own mic)</option>' + devs.map((d, i) => `<option value="${d.deviceId}">${(d.label || 'Microphone ' + (i + 1)).replace(/</g, '&lt;')}</option>`).join('');
  sel.value = devs.some(d => d.deviceId === settings.micDevice) ? settings.micDevice : '';
}
$('#sMic').onchange = e => { settings.micDevice = e.target.value; saveSettings(); if (engine.mic) { engine.micClose(); if (micOn) { micOn = false; toggleMic(); } } };
$('#cMicEcho').checked = settings.micEcho !== false;
$('#cMicEcho').onchange = e => { settings.micEcho = e.target.checked; saveSettings(); if (engine.mic) { engine.micClose(); if (micOn) { micOn = false; toggleMic(); } } };
$('#bMicAllow').onclick = async () => {
  try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach(t => t.stop()); $('#micStatus').textContent = 'Microphone allowed. Pick one above; plug-in (USB-C) mics appear here too.'; }
  catch (e) { $('#micStatus').textContent = 'Microphone not allowed: ' + (e.message || e.name); }
  listMics();
};
listMics().catch(() => {});
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => listMics().catch(() => {}));
async function runImport(files, folder) {   // #544 folder: only the songs the playlist XMLs name
  if (!files || !files.length) return;
  $('#impStatus').textContent = 'Copying…';
  try {
    // #544 the XMLs already on this headset also decide which songs to copy (import an AI playlist XML, then pick Music/Collection)
    const extra = []; if (folder) for (const f of (await store.loadIndex()).filter(f => /\.xml$/i.test(f.path))) { try { extra.push(await (await store.readFile(f.path)).text()); } catch {} }
    const n = await store.importFiles(files, p => { $('#impStatus').textContent = `Copying ${p.done}/${p.count} (${(p.bytes / 1048576).toFixed(0)} of ${(p.total / 1048576).toFixed(0)} MB): ${p.name}`; }, extra, !!folder);
    const xmlNew = [...files].find(f => /\.xml$/i.test(f.name)); if (xmlNew) { settings.hxml = ''; saveSettings(); }   // a new XML becomes the active one (imported last)
    $('#impStatus').textContent = n.filtered ? `Copied ${n.copied} files (${n.skipped} already here). Only songs named in your playlist XMLs (${n.songs}) were taken from the ${n.picked} picked.` : `Copied ${n.copied} files (${n.skipped} already here).`;
    toast(`Imported ${n.copied} files`); await showStorage(); await loadLibrary();
  } catch (e) { $('#impStatus').textContent = 'Import failed: ' + e.message; }
}
function hxmlList(xmls, cur) {   // #544 headset: choose which imported playlist XML is the library
  const sel = $('#sHxml'); if (!sel) return; $('#rowHxml').hidden = xmls.length < 2;
  sel.innerHTML = xmls.map(f => `<option value="${f.path.replace(/"/g, '&quot;')}">${f.path.replace(/</g, '&lt;')}</option>`).join(''); sel.value = cur;
}
if ($('#sHxml')) $('#sHxml').onchange = e => { settings.hxml = e.target.value; saveSettings(); loadLibrary(); };
$('#bImpFolder').onclick = () => $('#fFolder').click();
$('#bImpFiles').onclick = () => $('#fFiles').click();
$('#fFolder').onchange = e => runImport(e.target.files, true);
$('#fFiles').onchange = e => runImport(e.target.files);
$('#bImpClear').onclick = async () => { if (!confirm('Remove all songs imported into this browser?')) return; await store.clearLibrary(); await showStorage(); loadLibrary(); };
$('#credit').textContent = [deckModel === 'glb' ? 'Turntable: ' + GLB_CREDIT : '', milk.userData.glb ? 'Record crate: ' + MILK_CREDIT : ''].filter(Boolean).join(' · ');
syncSettingsUI();
$('#bDesktop').onclick = () => begin('desktop');
$('#bVR').onclick = () => begin('immersive-vr');
$('#bAR').onclick = () => begin('immersive-ar');
if (navigator.xr) {
  navigator.xr.isSessionSupported('immersive-vr').then(ok => { $('#bVR').hidden = !ok; }).catch(() => {});
  navigator.xr.isSessionSupported('immersive-ar').then(ok => { $('#bAR').hidden = !ok; }).catch(() => {});
  navigator.xr.isSessionSupported('immersive-vr').catch(e => { window.__vireStage = 'xr check failed: ' + e.message; });
}

// ---- spectator camera (#158): loaded only when switched on; default off (`spect` is declared near the top)
let spNewArm = 0;
const dvRemote = { st: null, thumbs: new Map(), pg: 0 };
const deskRemote = { st: null, img: null, at: 0, watchT: 0 };   // #743 tablet DESK page   // #735 tablet DIRROVERSE page   // #697 double-tap guard for NEW CODE
function newSpectCode() {   // #697 a new 5-digit code: every linked DirroVJ / camera phone drops and needs the new one
  const old = spectCode(); let c = old; while (c === old) c = String(10000 + Math.floor(Math.random() * 90000));
  try { localStorage.setItem('vire.spectCode', c); } catch {}
  if (streamer) { if (streamer.stuTw && streamer.live) streamer.stop(); streamer.forgetVjs(); }
  { const el = $('#spectCode'); if (el) el.textContent = c; }
  if (spect) { spect.close(); spect = null; applySpect(); }
  toast('New code ' + c + ': type it on dirrovj.html or the camera phone', 4000);
}
function spectCode() {
  let c = null; try { c = localStorage.getItem('vire.spectCode'); } catch {}
  if (!c || !/^\d{5}$/.test(c)) { c = String(10000 + Math.floor(Math.random() * 90000)); try { localStorage.setItem('vire.spectCode', c); } catch {} }
  return c;
}
async function applySpect() {
  if (settings.spect !== 'on') { if (spect) { spect.close(); spect = null; } return; }
  if (spect) return;
  try {
    const m = await import('./spectator-host.js');
    if (settings.spect === 'on' && !spect) spect = m.startHost({ code: spectCode(), stage, rig, scene, renderer, camera, toast, perf, getInputs: () => xr && xr.inputs,
      getRecords: () => [decks[0].record, decks[1].record, held, ...loose.map(l => l.rec)].filter(Boolean), artBlobs, getLed: () => ({ ...led.state(), curve: 0 }),   /* #358 */ onScreen: onPhoneScreen, getScroll: () => ({ on: scroller.on, text: scroller.text, wave: scroller.wave, speed: scroller.speed }), onLive: onLiveTrack, coverFor,   // #218
      getSpiders: spidersState,   // #262
      onVj: m => {   // #507 DirroVJ's scroller desk: an approved line onto the Quest's sine scroller (only from a DirroVJ the DJ allowed)
        if (m.k === 'vjdesk') { if (m.img) { const im = new Image(); im.onload = () => { deskRemote.img = im; if (toolsPage === 'desk') drawMixScreen(); }; im.src = m.img; } else { deskRemote.st = m; deskRemote.at = performance.now(); if (toolsPage === 'desk') drawMixScreen(); } return; }   // #743 the VJ desk for the tablet DESK page
        if (m.k === 'vjdvs') { dvRemote.st = m; if (toolsPage === 'dverse') drawMixScreen(); return; }   // #735 the desk's DirroVerse state for the tablet
        if (m.k === 'vjdvt') { if (m.n && m.img) { const im = new Image(); im.onload = () => { if (toolsPage === 'dverse') drawMixScreen(); }; im.src = m.img; dvRemote.thumbs.set(m.n, im); } return; }
        if (m.k === 'vjcyc') { if (streamer && streamer.vjAllowed) cycFeed.want = m.on ? performance.now() + 6000 : 0; return; }   // #740 the desk shows the CYCLOWALL bus
        if (m.k === 'vjholo') { if (streamer && streamer.vjAllowed && dirro) dirro.setHolo(m); return; }   // #575 Holodancer to the Dirrogram phones (allowed DirroVJ only)
        if (m.k === 'vjshow') { if (streamer && streamer.vjAllowed) vjShow(m); return; }   // #523 SHOWTIME! from the VJ desk (allowed DirroVJ only)
        if (m.k === 'vjask' || m.k === 'vjclog') {   // #524 a line for a guest / the consent log, to the relay
          if (!streamer || !streamer.vjAllowed) return;
          const ok = dirro && dirro.relay(m.k === 'vjask' ? { k: 'ask', dev: m.dev, ask: m.ask, text: m.text, who: m.who, kind: m.kind, media: m.media, panel: m.panel } : { k: 'clog' });
          if (!ok && spect) spect.cxSay('DIRROGRAM is off or the relay is not connected on the Quest'); return;
        }
        if (m.k === 'cxgrab') {   // #520 GRAB RGB-D (DirroComics): only for a DirroVJ the DJ allowed
          if (!streamer || !streamer.vjAllowed) { if (spect) spect.cxSay('DirroVJ has not said hello to the Quest yet'); return; }
          if (!rgbd) rgbd = makeRgbdGrab({ renderer, getDepth: () => (realDepth && realDepth.ok ? realDepth : null), getFit: () => streamer && streamer.fit,
            getCamVideo: () => (streamer && streamer.camVideo && streamer.camStream && streamer.camStream.active && streamer.camVideo.videoWidth ? streamer.camVideo : null),
            say: t => spect && spect.cxSay(t), sendFile: (b, n) => spect.sendCx(b, n), toast });
          rgbd.start(m); return;
        }
        if (!streamer || !streamer.vjAllowed || !m.t) return; const c = cleanText(String(m.t), 120); if (c.trim()) { scroller.start(c); toast('DirroVJ: on the sine scroller', 1500); }
      },
      getSleeves: () => sleeves.filter(s => !s.gone).map(s => { const t = s.rec.sides.A || s.rec.sides.B; return { sl: s, key: t ? coverKey(t) : '', title: s.rec.title || '', artist: s.rec.artist || '', size: s.rec.size === 7 ? 7 : 12 }; }),   // #503 sleeves out of the crate, mirrored
      getAv: phoneRobotState,   // #278
      getLook: () => xr ? xr.getCtlLook() : '3dhands',   // #288
      getHandFit: () => xr ? xr.handFit : undefined,   // #291
      getVV: () => ({ mode: ledMode, gains: deckGains(mixVal), decks: deckVid.map((dv, i) => dv.v ? [i, dv.key, engine.ctx ? engine.pos(i) : 0, engine.state.decks[i].rate || 0] : null).filter(Boolean) }),
      getSky: () => ({ h: settings.skyH, turn: settings.skyTurn, type: settings.skyType, key: settings.skyKey, file: settings.skyFile, media: settings.env === 'image' ? settings.skyMedia : '' }),
      onMedia: () => { refreshLibVV(); if (videoPage && vpFolder !== 'Sync') vpLoad(); },
      onCam: m => { if (m && pvWanted && !m.pv && spect) spect.camSet({ what: 'preview', v: true }); if (videoPage && vpFolder === 'Camera') drawMixScreen(); },   // a reconnected phone gets PREVIEW back
      onPreview: onPreviewFrame,
      onStudio: (w, m) => { if (streamer) streamer.onStudio(w, m); } });   // #380 S8 STUDIO
  } catch (e) { toast('Phone / DirroVJ link failed to start: ' + e.message, 4000); }
}
syncSettingsUI();
if (!CAMERA_ROLE) applySpect();
applyEnv();
if (!CAMERA_ROLE) loadLibrary();
if (!CAMERA_ROLE) restoreLedList();   // #222
drawMixScreen();
// debugging handle
try { const cn = localStorage.getItem('vire.cardPic'); if (cn && streamer) media.getFile('Images', cn).then(f => { if (f) { streamer.setCardPic(f); cardWallSet(f, false); } }).catch(() => {}); } catch (e) {}   // #445 the CARD picture of last time
window.vire = { get mprops() { return mprops; } /* #586 test hook */, get _dvRemote() { return dvRemote; } /* #735 test hook */, _acid: { cassStyle: st => { CAS3D.style = st; for (const m of CAS3D.meshes.values()) if (m.parent) m.parent.remove(m); CAS3D.meshes.clear(); } /* #690 look comparison hook: 'label' | 'clear' | 'png' */, AK, ACID_KNOBS, acidUI, tick: acidKnobTick, end: acidKnobEnd, acidTape, acidTray, trayPress, trayDrag, trayRelease, CAS3D, cassGrab, cassRelease, acidReelAt, acidReelTurn } /* #608 test hook */, THREE, wfx, ledFx, grab, grabLoop, cardWallSet, cardWall, setWallPx, tapWall, tapClear, wtap, stepWallFx, fxBig, setWallAuto, /* #439 */ mixScreenDrag, mixScreenRelease, mixScreenNudge, mixScreenGrabAt, mixScreenDragging, get fx() { return fx; }, get dirro() { return dirro; }, /* #435 */ skySpin, setSkySpin, /* #379 */ crateWalkStep, _lblOver, _nav: { back: navBack, get hist() { return navHist.length; }, get state() { return navState(); } } /* #363 */, _vpSet: (f, lp) => { vpFolder = f; if (lp) lookPage = lp; toolsPage = null; videoPage = true; vpLoad(); drawMixScreen(); }, _scr: { land: mixScreen.canvas, port: mixScreenP.canvas, setDir: d => { scrDir = d; drawMixScreen(); } } /* #347 test hook */, get streamer() { return streamer; }, setTools, gopro, goproTap, setMonitor, monCanvas, chat, chatPanel, chalkboard, chatPanelTap, facetWall, wallTap, portals, portalsTap, get beat() { return beat; }, dome, setDome, setDomeSize, skybox, get avatar() { return avatar; }, avatars, djcam, djSet, setDjPreset, setDjMirror, setDjAvatar, setDjStyle, perf, perfToggle, get spect() { return spect; }, TABLET, get scrDir() { return scrDir; }, drawMixScreen, tabletHold, tabletRelease, tabletDock, tabletScale, tabletGrab, setPreview, pvLid, get pvLidT() { return pvLidT; }, media, setVideoPage, vpAct, get vp() { return { videoPage, vpFolder, vpItems, vpSel, vvOverride }; }, useSkyMedia, led, deckVid, setLedMode, get ledMode() { return ledMode; }, layoutSleeves, copiesOut, crateDisc, mixScreenPress, mixScreenRelease, bpmMode, tapBeat1, beat1Of, bpmOf, taps, tapRuns, stepTaps, releaseBeat1, clearTaps, loadTapsSidecar, spawnMilk, removeMilk, extraMilk, flyingMilk, placeMilk, milks, releaseMilk, stepMilkCrates, lidGrab, lidRelease, lidSet, lidShut, setMix, neon, setNeonScale, search, setQuery, exitSearch, crateScreenPress, crateScreenRelease, drawCrateScreen, setPiece, pieceOn, lidToggle, lidSt, crateLidOpen, stepLid, milk, milkDrop, armGrab, armDrag, armRelease, pressControl, get micOn() { return micOn; }, stepLoose, testThrow() { const h = held; throwRecord(h); held = null; return h; }, _spin: { SPIN, startSpin, get loose() { return loose; } }, _spider: { spiders, spiderGrabTest, spiderGrab, spiderRelease, spidersHome, stepSpiders, spidersState, spidersApply }, _sleeve: { sleeveGrabTest, sleeveGrab, sleeveSlideTest, sleeveSlideTo, sleevePulled, sleeveReturn, sleeveRelease, sleevesHome, tidyRecords, sleeves, refreshSleeveColliders, get colliders() { return sleeveColliders; }, sleeveFollow, sleeveDepen, sleeveBox, obbPush, obbOf, mkObb, get out() { return sleeveOut; }, selectedSlotPose }, surfaceUnder, supportUnder, stage, cases, crateRig, clampStack, settleStack, stackTops, envLight, deckInst, renderer, loose, releaseHeld, crate, mixer, mixVal, xr, engine, decks, get lib() { return lib; }, crateState, pullSelected, placeOnDeck, doSync, setPitch, setMotor, dropNeedleAt, get held() { return held; }, camera, controls, setCam, skybox, applySky, key, scene, settings };
window.vire._deck = { pullRecord, placeOnDeck, setMotor, dropNeedleAt, get held() { return held; } };   // #497 test hook: put a record on a deck from the console
window.vire._phase = { gridOf, beatPhase, phaseOff, envCache, gridCache };   // #643 test hook
window.vire._loop = { loopFix, loopClip, loopCopy, loopPaste, loopUndo, loopUndoDo, loopDeleteBank, looper, loopSlots, loopUI, pressLooper, clearLooper, loopSlotTap, loopRegion, loopNudge, loopSaveBank, loopLoadBank, loopOpenBanks, stepLooper, releaseLooper };   // #470 test hook
window.vire._art = { art, maker, openArtPage, runArtSearch, openArtRelease, useArt, pressRecord, get plNow() { return plNow; } };
window.vire._mp = { get mp() { return mprops; }, setTab: t => { mpTab = t; } };   // #478 test hook
window.vire._laser = { laser, laserTap, camCal, camCalStart, camCalStop };   // #415 camCal test hook   // #406 test hook
window.vire._wb = { boardTools, milkLabels, plToMilk, stepPlJump, milkSleeveHit, layoutMilkSleeves, gpSummon, goproReset, gopro2, setDomeEv, get plJump() { return plJump; }, msFly };   // #394 / #395 test hooks   // #392 / #393 test hooks
window.__vireStage = 'ready'; window.__vireReady = true;   // #138
// #161 spectator phone: same scene, no audio / library / input; the client module takes over the loop
if (CAMERA_ROLE) {
  $('#start').style.display = 'none'; const hud = document.getElementById('hud'); if (hud) hud.style.display = 'none';
  import('./spectator-client.js').then(m => m.startCamera({ THREE, renderer, scene, camera, rig, room, stage, cases, decks, deckInst, neon,
    newMilk, stepWallGlow, stepBlobs, Record3D, BG, led, scroller, skybox, envLight, key, crateRemote })).catch(e => { document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;top:0;left:0;right:0;color:#fbb;background:#300;padding:8px;z-index:99">${new URLSearchParams(location.search).get('vj') === '1' ? 'DirroVJ' : 'Camera page'} failed: ${e.message}</pre>`); });
}
window.vire._dl = { domeLightOn, domeLightTick, envLight, night, get key() { return domeLitKey; } };   // #611 / #612 test hook
window.vire._rec = masterRec;   // #637 test hook
window.vire._gprec = goproRec;   // #828 test hook
