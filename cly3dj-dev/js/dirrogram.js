// Dirrogram (audience-ar-plan.md, Mode 1 "Hologram"), Phase A: the page on its own, no relay, no Quest.
// The audience's phone camera picture with the Cly3DJ show drawn over it: the robot DJ behind its own decks, the
// hologram scroller in front of the booth, the LED wall behind and above (fractal, promo cards, NOW SPINNING) and
// the laser under the wall, all placed by one "point at the centre DJ and tap AIM" from the phone's gyroscope.
// Stage frame (metres): origin on the stage floor under the centre DJ, +x to the audience's right, +z toward the
// audience. The robot copies the owner when live poses arrive (feedPose, the #278 'av' message; Phase B relay), with
// its own beat bobbing mixed in; with nothing live it dances on its own.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { RobotAvatar2, ROBOT_GLB } from './robot2.js';
import { AV_LAYER } from './director.js';
import { makeSkinPoser, skinHandEntry, POSE as HAND_POSE } from './ctlhands.js';   // #469 robot hands = the DJ's drawn hands
import { Laser } from './laser.js';
import { initMaterials, makeMixer, loadMixerParts, DECK, MIX } from './models.js';
import { loadDeckTemplate, makeGlbDeck } from './deck-glb.js';
import { PersonMask } from './dirro-mask.js';   // #428
import { WallFx, LOOP } from './wallfx.js';   // #439 MANDEL / RETRO-SCENE, drawn here from the Quest's clock and beat
import { SkyDome } from './skydome.js';       // #861 synced generative SkyDome rendered locally on audience phones

const $ = id => document.getElementById(id);
const Q = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- settings (per phone)
const KEY = 'dirro.set';
const DEF = { club: 1, exp: 0, night: 1, dist: 6, robotX: -2.3, robotZ: 0, wallZ: 0, lift: 0, fov: 64, bpm: 124,
  scroll: 'WELCOME TO THE DIRROGRAM  ✦  DIRRODJ LIVE ON VINYL  ✦  TWITCH.TV/DIRROGATE  ✦  FILM IT, SHARE IT  ✦', np: 'DirroDJ · live vinyl set' };
const S = Object.assign({}, DEF);
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const DEV = Q.get('dev') === '1';   // #451 ?dev=1 brings the SCROLLER / NOW SPINNING test fields back
if (!DEV) { S.scroll = DEF.scroll; S.np = DEF.np; }   // #450 no scroller / NOW SPINNING fields on the phone any more: the DJ's text rules live, these are the offline defaults
if (Q.get('np')) S.np = Q.get('np');
if (Q.get('scroll')) S.scroll = Q.get('scroll');
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
// #427 texts from the Quest while live (scroller, NOW SPINNING) win over this phone's own
const liveCfg = { scroll: '', np: '', wall: null, img: '', holo: [], bcn: null, sky: null, portals: null, room: null };   // #876 room = the Quest's scan
// #435 approved HoloSMS ride along on the hologram scroller after the DJ's text
const scrollText = () => [liveCfg.scroll || S.scroll, ...liveCfg.holo].join('  \u2726  '), npText = () => liveCfg.np || S.np;

// ---------------------------------------------------------------- renderer, scenes
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
renderer.autoClear = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80);
camera.layers.enable(AV_LAYER);   // the robot lives on the avatar layer
scene.add(camera);
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55; }
scene.add(new THREE.HemisphereLight(0x8899ff, 0x201018, 0.6));
const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(2, 5, 6); scene.add(key);

// #861/#862 Synced SkyDome sphere + Portal Cutouts on audience phones (512x256 2-strip progressive RT)
// When WINDOW portals are synced from Quest, the SkyDome draws at 100% vivid contrast ONLY inside the ceiling
// skylight / wall window frames while the real club camera shows untouched everywhere else!
const MAX_GP = 6;
const phoneSky = new SkyDome(renderer, { width: 512, height: 256, strips: 2 });
phoneSky.set('ground', 'off');
const phoneSkyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false,
  uniforms: {
    uMap:   { value: phoneSky.texture },
    uPrev:  { value: phoneSky.texture },
    uFade:  { value: 1 },
    uAlpha: { value: 0.55 },
    pInv:   { value: Array.from({ length: MAX_GP }, () => new THREE.Matrix4()) },
    pHalf:  { value: Array.from({ length: MAX_GP }, () => new THREE.Vector2(0.5, 0.5)) },
    pR:     { value: Array.from({ length: MAX_GP }, () => new THREE.Vector2(0.15, 0.15)) },
    pN:     { value: 0 },
  },
  vertexShader: `varying vec3 vDir; varying vec3 vWP;
    void main() { vDir = position; vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `precision highp float;
    uniform sampler2D uMap; uniform sampler2D uPrev; uniform float uFade; uniform float uAlpha;
    uniform mat4 pInv[${MAX_GP}]; uniform vec2 pHalf[${MAX_GP}]; uniform vec2 pR[${MAX_GP}]; uniform int pN;
    varying vec3 vDir; varying vec3 vWP;
    void main() {
      if (pN == 0 && uAlpha < 0.01) discard;
      if (pN > 0) {
        bool hit = false;
        for (int i = 0; i < ${MAX_GP}; i++) {
          if (i >= pN) break;
          vec3 pc = (pInv[i] * vec4(cameraPosition, 1.0)).xyz, pf = (pInv[i] * vec4(vWP, 1.0)).xyz;
          if (pc.z * pf.z < 0.0) {
            vec2 h = pHalf[i], p = mix(pc.xy, pf.xy, pc.z / (pc.z - pf.z));
            float rr = p.y > 0.0 ? pR[i].x : pR[i].y;
            vec2 d = abs(p) - h + rr;
            if (length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rr < 0.0) { hit = true; break; }
          }
        }
        if (!hit) discard;
      }
      vec3 dir = normalize(vDir);
      vec2 uv = vec2(1.0 - fract(atan(dir.z, -dir.x) / 6.28318530718), 0.5 + asin(clamp(dir.y, -1.0, 1.0)) / 3.14159265359);
      vec3 c = mix(texture2D(uPrev, uv).rgb, texture2D(uMap, uv).rgb, uFade);   // #875 the dome picture fades over
      gl_FragColor = vec4(c, pN > 0 ? 1.0 : uAlpha);
      #include <colorspace_fragment>
    }`,
});
const phoneSkyMesh = new THREE.Mesh(new THREE.SphereGeometry(42, 32, 16), phoneSkyMat);
phoneSkyMesh.visible = false; phoneSkyMesh.renderOrder = -10; phoneSkyMesh.frustumCulled = false;
scene.add(phoneSkyMesh);
// #875 the Quest's dome picture (a still or video pano: 512 x 256, renewed every DOME LIGHT interval) and the frames' root.
// Frames come in the Quest's rig space: turned to the stage like the beacons (x, z flipped); with a plain AIM the stage
// origin is the DJ, so the root is moved back by the DJ's head (the rig origin is not where the DJ stands).
const PSK = { pic: null, want: '', yaw: 0, root: new THREE.Group() };
PSK.root.rotation.y = Math.PI;   // added to the stage on first use (the stage is made further down)
const _flipY = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI), _skyQ = new THREE.Quaternion();
function domePicIn(id, im) {
  const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  const U = phoneSkyMat.uniforms, old = PSK.pic;
  U.uPrev.value = old || t; U.uMap.value = t; U.uFade.value = old ? 0 : 1; PSK.pic = t;
  if (old) setTimeout(() => { if (U.uPrev.value === old) U.uPrev.value = t; old.dispose(); }, 1800);
}

// Procedural thin dark-gunmetal bevel frames for synced WINDOW / Skylight portals (0 KB external assets!)
const portalBevelMat = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.45, metalness: 0.72 });
const portalFrames = [];
function buildBevelGeo(hx, hy, r, isDoor) {
  const rim = 0.065, ox = hx + rim, oy = hy + rim, ro = r + rim * 0.6;
  const rrPath = (w, h, rTop, rBot) => {
    const s = new THREE.Shape();
    s.moveTo(-w + rBot, -h); s.lineTo(w - rBot, -h);
    if (rBot > 0.001) s.absarc(w - rBot, -h + rBot, rBot, -Math.PI / 2, 0, false); else s.lineTo(w, -h);
    s.lineTo(w, h - rTop);
    if (rTop > 0.001) s.absarc(w - rTop, h - rTop, rTop, 0, Math.PI / 2, false); else s.lineTo(w, h);
    s.lineTo(-w + rTop, h);
    if (rTop > 0.001) s.absarc(-w + rTop, h - rTop, rTop, Math.PI / 2, Math.PI, false); else s.lineTo(-w, h);
    s.lineTo(-w, -h + rBot);
    if (rBot > 0.001) s.absarc(-w + rBot, -h + rBot, rBot, Math.PI, Math.PI * 1.5, false); else s.lineTo(-w, -h);
    return s;
  };
  const outer = rrPath(ox, oy, ro, isDoor ? 0 : ro);
  const hole = rrPath(hx, hy, r, isDoor ? 0 : r);
  outer.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(outer, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 8 });
  g.translate(0, 0, -0.0225);
  return g;
}
function syncPortalFrames(list) {
  while (portalFrames.length) { const m = portalFrames.pop(); m.parent && m.parent.remove(m); m.geometry.dispose(); }
  if (!Array.isArray(list) || !list.length) { phoneSkyMat.uniforms.pN.value = 0; return; }
  list.slice(0, MAX_GP).forEach((it, i) => {
    const m = new THREE.Mesh(buildBevelGeo(it.hx, it.hy, it.r || 0.12, !!it.d), portalBevelMat);
    m.position.fromArray(it.p); m.quaternion.fromArray(it.q);
    m.userData = { hx: it.hx, hy: it.hy, rt: it.r || 0.12, rb: it.d ? 0 : (it.r || 0.12) };
    if (!PSK.root.parent) stage.add(PSK.root);
    PSK.root.add(m);
    portalFrames.push(m);
  });
  phoneSkyMat.uniforms.pN.value = portalFrames.length;
}
const _pInvTmp = new THREE.Matrix4();

// camera picture: a full-screen quad drawn first (raw sRGB through, no tone mapping), cover-cropped
const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const bgMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: null }, uK: { value: new THREE.Vector2(1, 1) }, uOn: { value: 0 }, uGain: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'uniform sampler2D uTex; uniform vec2 uK; uniform float uOn, uGain; varying vec2 vUv; void main(){ vec2 uv = 0.5 + (vUv - 0.5) * uK; gl_FragColor = uOn > 0.5 ? vec4(texture2D(uTex, uv).rgb * uGain, 1.0) : vec4(0.02, 0.02, 0.035, 1.0); }',
  depthTest: false, depthWrite: false,
});
bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat));
let src = null;   // { tex, el, w, h }

// #428 PEOPLE: the people in the camera picture drawn back over the show (MediaPipe mask), lit by the lasers behind them.
// The finished frame is copied to a texture; the light the show added around each person's outline (frame minus the
// camera picture) spills onto them, brightest on the edge, so a beam that meets a hand ends in a glow there.
const people = { on: false, mask: new PersonMask(), fb: null, fx: 0 };
// #439 people FX (the FX button): what the person in front of the phone becomes, drawn into the recording too.
// 1 OP-ART: filled with rings from their middle, pulsing on the beat, outlined; 2 NEON: a glowing outline on the kick;
// 3 ECHO: fading copies of their last second of moves; 4 HOLO: the cyan scanline look of the hologram scroller.
// Cyan and pink swap every 4 beats.
const PFX = ['', 'OP-ART', 'NEON', 'ECHO', 'HOLO', 'CYCLOWALL WINDOW', 'LED SELF'];   // 5 CYCLOWALL WINDOW: the person is a window onto the CYCLOWALL; 6 LED SELF: the person drawn in LED cells (#448, #537)
const ovScene = new THREE.Scene();
const ovMat = new THREE.ShaderMaterial({
  uniforms: { uVid: { value: null }, uMask: { value: null }, uFb: { value: null }, uK: bgMat.uniforms.uK, uGain: bgMat.uniforms.uGain, uPx: { value: new THREE.Vector2(1e-3, 1e-3) },
    uTrail: { value: null }, uMode: { value: 0 }, uT: { value: 0 }, uKick: { value: 0 }, uBeat: { value: 0 }, uBar: { value: 0 }, uAsp: { value: 1 },
    uWall: { value: null }, uCen: { value: new THREE.Vector2(0.5, 0.5) }, uMpx: { value: new THREE.Vector2(1 / 256, 1 / 256) } },   // #439 people FX
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D uVid, uMask, uFb, uTrail, uWall; uniform vec2 uK, uPx, uCen, uMpx; uniform float uMode, uT, uKick, uBeat, uBar, uAsp, uGain; varying vec2 vUv;
vec3 cam(vec2 p) { return texture2D(uVid, p).rgb * uGain; }   // #449 exposure
vec3 lightAt(vec2 p) { vec2 c = 0.5 + (p - 0.5) * uK; return max(texture2D(uFb, p).rgb - cam(c), 0.0); }
void main() {
  vec2 cuv = 0.5 + (vUv - 0.5) * uK, mc = vec2(cuv.x, 1.0 - cuv.y);
  float m = smoothstep(0.4, 0.8, texture2D(uMask, mc).r);
  bool alt = mod(uBar, 2.0) < 1.0;
  vec3 A = alt ? vec3(0.22, 0.9, 1.0) : vec3(1.0, 0.16, 0.55), B = alt ? vec3(1.0, 0.16, 0.55) : vec3(0.22, 0.9, 1.0);
  if (uMode > 1.5 && uMode < 2.5) {   // NEON: a line where the mask changes, the person dimmed under it
    float mx = 0.0, mn = 1.0;
    for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; float v = texture2D(uMask, mc + vec2(cos(a), sin(a)) * uMpx * 2.5).r; mx = max(mx, v); mn = min(mn, v); }
    float e = smoothstep(0.2, 0.7, mx - mn);
    if (m < 0.01 && e < 0.02) discard;
    gl_FragColor = vec4(mix(cam(cuv) * 0.5, A * (1.5 + 1.5 * uKick), e), max(m, e)); return;
  }
  if (uMode > 2.5 && uMode < 3.5) {   // ECHO: the trail of the last second, coloured by age, behind the person
    float tr = texture2D(uTrail, mc).r, gh = smoothstep(0.12, 0.7, tr) * (1.0 - m);
    if (m < 0.01 && gh < 0.02) discard;
    gl_FragColor = vec4(mix(mix(B, A, tr) * (0.9 + 0.6 * uKick), cam(cuv), m), max(m, gh * 0.8)); return;
  }
  if (uMode > 5.5) {   // #448 LED SELF: the person in LED cells, 4 levels a channel with an ordered dither, hard cell edge
    vec2 G = vec2(72.0, 72.0 / uAsp), gc = vUv * G, cv = (floor(gc) + 0.5) / G, cc = 0.5 + (cv - 0.5) * uK, f = fract(gc);
    float mm = smoothstep(0.4, 0.8, texture2D(uMask, vec2(cc.x, 1.0 - cc.y)).r);
    if (mm < 0.5) discard;
    vec2 ip = floor(mod(gc, 4.0)); float bay = (mod(ip.x * 4.0 + ip.y * 2.0 + ip.x * ip.y * 3.0, 16.0) + 0.5) / 16.0 - 0.5;
    vec3 v = cam(cc); v = floor(clamp(v * 1.05 + bay * 0.34, 0.0, 1.0) * 3.0 + 0.5) / 3.0;
    float e = 0.14, led = smoothstep(0.0, e, f.x) * smoothstep(1.0, 1.0 - e, f.x) * smoothstep(0.0, e, f.y) * smoothstep(1.0, 1.0 - e, f.y);
    gl_FragColor = vec4(v * (0.2 + 1.1 * led) * (1.0 + 0.4 * uKick), 1.0); return;
  }
  if (m < 0.01) discard;
  if (uMode > 4.5) {   // #448 WALL WINDOW: the wall's picture shows through the person, centred on them, a pink / cyan edge
    vec3 w = texture2D(uWall, clamp(0.5 + (vUv - uCen) * 0.9, 0.0, 1.0)).rgb;
    float rimW = clamp(m * (1.0 - m) * 4.0, 0.0, 1.0);
    gl_FragColor = vec4(mix(w * (1.0 + 0.5 * uKick), B * 1.5, smoothstep(0.35, 0.95, rimW)), m); return;
  }
  vec3 vid = cam(cuv), L = vec3(0.0);
  for (int i = 0; i < 6; i++) { float a = float(i) * 1.0472; L += lightAt(vUv + vec2(cos(a), sin(a)) * uPx * 14.0); }
  L /= 6.0;
  float rim = clamp(m * (1.0 - m) * 4.0, 0.0, 1.0);
  if (uMode > 0.5 && uMode < 1.5) {   // OP-ART: rings from the person's middle, moving out two a beat, a pink / cyan outline
    float bit = step(0.5, fract(length((vUv - uCen) * vec2(uAsp, 1.0)) * 34.0 - uBeat * 2.0));
    vec3 c = mix(vec3(0.02, 0.0, 0.06), mix(vec3(0.94), A, 0.35) * (1.0 + 0.4 * uKick), bit);
    gl_FragColor = vec4(mix(c, B * 1.4, smoothstep(0.35, 0.95, rim)), m); return;
  }
  if (uMode > 3.5 && uMode < 4.5) {   // HOLO
    float l = dot(vid, vec3(0.3, 0.59, 0.11)), scan = 0.55 + 0.45 * sin(vUv.y * 700.0 - uT * 9.0), fl = 0.9 + 0.1 * sin(uT * 37.0) * sin(uT * 13.0);
    vec3 c = vec3(0.25, 0.9, 1.0) * (0.2 + 1.3 * l) * scan * fl + L * rim + vec3(1.0, 0.1, 0.6) * rim * 0.6;
    gl_FragColor = vec4(c * (1.0 + 0.4 * uKick), m * 0.88); return;
  }
  gl_FragColor = vec4(vid + L * (0.35 + 1.8 * rim), m);
}`,
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
});
ovScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ovMat));
// #448 the wall's picture as a flat texture for WALL WINDOW: wallMat's own shader and uniforms drawn full-screen into a small target
const wallRT = new THREE.WebGLRenderTarget(480, 270, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
const wallFlat = new THREE.ShaderMaterial({ uniforms: {}, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: '', depthTest: false, depthWrite: false, toneMapped: false });
const wallScene = new THREE.Scene(); wallScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), wallFlat));
function peopleFb() {   // a copy of the drawn frame, the drawing-buffer size
  const v = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (!people.fb || people.fb.image.width !== v.x || people.fb.image.height !== v.y) {
    if (people.fb) people.fb.dispose(); people.fb = new THREE.FramebufferTexture(v.x, v.y); people.fb.minFilter = people.fb.magFilter = THREE.LinearFilter;
    ovMat.uniforms.uPx.value.set(1 / v.x, 1 / v.y);
  }
  return people.fb;
}
async function setPeople(on) {
  people.on = on; $('bPeople').textContent = on ? 'PEOPLE: ON' : 'PEOPLE';
  if (on && people.mask.state !== 'ready') {
    toast('Loading the people cutout\u2026');
    const st = await people.mask.load();
    if (st !== 'ready') { people.on = false; $('bPeople').textContent = 'PEOPLE'; toast('People cutout not available here'); return; }
    toast('People cutout on');
  }
}

// ---------------------------------------------------------------- the stage
const stage = new THREE.Group(); stage.name = 'stage'; scene.add(stage); stage.visible = false;
const ANCHOR = V(0, 1.3, 0);   // what the AIM ring points at: the centre DJ's chest

// LED wall: behind and above the DJs. Fractal / promo card / NOW SPINNING band, on an LED pixel grid.
const WALL = { w: 4.8, h: 2.7, y: 3.25, z: -1.6 };
const capCv = document.createElement('canvas'); capCv.width = 1024; capCv.height = 128;
const capTex = new THREE.CanvasTexture(capCv); capTex.colorSpace = THREE.SRGBColorSpace;
function drawCaption() {
  const g = capCv.getContext('2d'); g.clearRect(0, 0, 1024, 128);
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, 1024, 128);
  g.fillStyle = '#ff2a3c'; g.font = '800 30px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText('NOW SPINNING', 36, 40);
  const np = npText(); g.fillStyle = '#ffffff'; let fs = 52; g.font = `700 ${fs}px system-ui, sans-serif`;
  while (g.measureText(np).width > 950 && fs > 24) { fs -= 2; g.font = `700 ${fs}px system-ui, sans-serif`; }
  g.fillText(np, 36, 88); capTex.needsUpdate = true;
}
const promoCv = document.createElement('canvas'); promoCv.width = 512; promoCv.height = 288;
const promoTex = new THREE.CanvasTexture(promoCv); promoTex.colorSpace = THREE.SRGBColorSpace;
function drawPromo() {   // the built-in card; promo JPGs from a list come with Phase B (the Quest names them)
  const g = promoCv.getContext('2d'), W = 512, H = 288;
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#12051f'); gr.addColorStop(1, '#2a0610'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 112px system-ui, sans-serif';
  const a = g.measureText('DIRRO').width, b = g.measureText('DJ').width, x0 = W / 2 - (a + b) / 2;
  g.textAlign = 'left'; g.fillStyle = '#ffffff'; g.fillText('DIRRO', x0, 120); g.fillStyle = '#ff2a3c'; g.fillText('DJ', x0 + a, 120);
  g.textAlign = 'center'; g.fillStyle = '#39e6ff'; g.font = '700 30px system-ui, sans-serif'; g.fillText('DIRRODJ.CLUB', W / 2, 200);
  g.fillStyle = '#ffffff'; g.font = '600 24px system-ui, sans-serif'; g.fillText('twitch.tv/dirrogate', W / 2, 246);
  promoTex.needsUpdate = true;
}
const wallMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uKick: { value: 0 }, uMix: { value: 0 }, uCap: { value: 0 }, uImg: { value: promoTex }, uCapTex: { value: capTex }, uGrid: { value: new THREE.Vector2(160, 90) },
    uGridOn: { value: 1 }, uFill: { value: 0.78 }, uGlow: { value: 1 } },   // #434 LED grid from the tablet
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uT, uKick, uMix, uCap, uGridOn, uFill, uGlow; uniform sampler2D uImg, uCapTex; uniform vec2 uGrid; varying vec2 vUv;
vec3 pal(float t) { return 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + t)); }
vec3 fractal(vec2 uv) {
  vec2 z = (uv - 0.5) * vec2(3.2, 1.8) / (1.0 + 0.12 * uKick);
  float a = uT * 0.11; vec2 c = 0.7885 * vec2(cos(a), sin(a)); float n = 0.0;
  for (int k = 0; k < 40; k++) { z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c; if (dot(z, z) > 16.0) break; n += 1.0; }
  float s = n / 40.0; return pal(s * 1.6 + uT * 0.05) * pow(s, 0.55) * (0.75 + 0.6 * uKick);
}
void main() {
  vec2 g = vUv * uGrid, cell = uGridOn > 0.5 ? (floor(g) + 0.5) / uGrid : vUv, f = fract(g);
  vec3 col = mix(fractal(cell), texture2D(uImg, cell).rgb, uMix);
  float band = step(cell.y, 0.2) * uCap;
  vec4 cp = texture2D(uCapTex, vec2(cell.x, cell.y / 0.2));
  col = mix(col, col * 0.3, band); col = mix(col, cp.rgb, cp.a * band * step(0.0, 0.2 - cell.y));
  float e = (1.0 - uFill) * 0.5 + 0.03, led = smoothstep(0.0, e, f.x) * smoothstep(1.0, 1.0 - e, f.x) * smoothstep(0.0, e, f.y) * smoothstep(1.0, 1.0 - e, f.y);
  if (uGridOn < 0.5) led = 1.0;
  gl_FragColor = vec4(col * (0.18 + 1.05 * led) * 1.25 * uGlow, 1.0);
}`,
  toneMapped: false,
});
const wall = new THREE.Group(); wall.position.set(0, WALL.y, WALL.z); stage.add(wall);
{
  const screenM = new THREE.Mesh(new THREE.PlaneGeometry(WALL.w, WALL.h), wallMat); wall.add(screenM);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(WALL.w + 0.12, WALL.h + 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.5, metalness: 0.6 }));
  frame.position.z = -0.065; wall.add(frame);
}

// hologram scroller: in front of the booth, floating at chest height
const SCR = { w: 3.4, h: 0.3, y: 1.15, z: 1.3 };   // under the DJs' faces
const scrCv = document.createElement('canvas'); scrCv.height = 128;
const scrTex = new THREE.CanvasTexture(scrCv); scrTex.wrapS = THREE.RepeatWrapping; scrTex.colorSpace = THREE.NoColorSpace;
const scrMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: scrTex }, uT: { value: 0 }, uOff: { value: 0 }, uRep: { value: 1 }, uKick: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uTex; uniform float uT, uOff, uRep, uKick; varying vec2 vUv;
void main() {
  vec2 uv = vec2(vUv.x * uRep + uOff, vUv.y); float dx = 0.0025 * uRep;
  float m = texture2D(uTex, uv).r, mr = texture2D(uTex, uv + vec2(dx, 0.0)).r, mb = texture2D(uTex, uv - vec2(dx, 0.0)).r;
  float scan = 0.72 + 0.28 * sin(vUv.y * 90.0 - uT * 9.0);
  float flick = 0.9 + 0.1 * sin(uT * 37.0) * sin(uT * 13.0);
  float edge = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
  vec3 c = vec3(0.25, 0.9, 1.0) * m + vec3(1.0, 0.1, 0.6) * max(mr - m, 0.0) * 0.8 + vec3(0.2, 0.4, 1.0) * max(mb - m, 0.0) * 0.8;
  c += vec3(0.05, 0.25, 0.4) * 0.12 * smoothstep(0.0, 0.5, 1.0 - abs(vUv.y - 0.5) * 2.0);   // faint light sheet behind the letters
  gl_FragColor = vec4(c * scan * flick * edge * (1.1 + 0.4 * uKick), 1.0);   // additive blend multiplies by alpha
}`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
});
const scroller = new THREE.Group(); scroller.position.set(0, SCR.y, SCR.z); stage.add(scroller);
scroller.add(new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), scrMat));
{   // the projector line under it
  const lm = new THREE.MeshBasicMaterial({ color: 0x39e6ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w * 0.9, 0.012), lm); line.position.y = -SCR.h / 2 - 0.05; scroller.add(line);
}
function drawScroller() {
  const g = scrCv.getContext('2d'); let fs = 88; g.font = `800 ${fs}px system-ui, sans-serif`;
  const txt = scrollText() + '      ';
  let w = Math.ceil(g.measureText(txt).width);
  if (w > 4096) { fs = Math.floor(fs * 4096 / w); w = 4096; }
  if (scrCv.width !== w) scrTex.dispose();   // three allocates texture storage once: a new width needs a new texture
  scrCv.width = w; g.font = `800 ${fs}px system-ui, sans-serif`;   // resizing clears and resets the context
  g.fillStyle = '#000'; g.fillRect(0, 0, w, 128); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(txt, 0, 66);
  scrTex.needsUpdate = true;
  scrMat.uniforms.uRep.value = (SCR.w / SCR.h) / (w / 128);
}

// the robot's booth: a flight-case table, two turntables (spinning, records on) and the mixer, all facing the robot
const booth = new THREE.Group(); booth.name = 'booth'; stage.add(booth);
// #575 HOLODANCER: a performer DirroVJ sends (through the Quest's config), life size on the stage opposite the robot DJ,
// drawn by the shared player (js/holoplayer.js, loaded on first use) and kept in step with the desk on the Quest clock (NET.cd)
const HD = { cfg: null, p: null, grp: new THREE.Group(), tap: false };
HD.grp.name = 'holodancer'; HD.grp.position.set(+(Q.get('holox') || 2.4), 0, +(Q.get('holoz') || 0.4)); stage.add(HD.grp);
async function holoLoad(src) {
  HD.loading = src;
  try {
    const mod = await import('./holoplayer.js');
    if (!HD.p) { HD.p = mod.makeHoloPlayer({ THREE, grid: [96, 108] }); HD.grp.add(HD.p.group); }
    HD.p.group.visible = false;
    await HD.p.load(src);
    HD.loaded = src;   // #672
    if ((AR.on || HP.on) && arSrc() === src) { HD.p.group.visible = AR.on ? AR.placed : HP.placed; toast('Holodancer: ' + ((HD.p.meta && HD.p.meta.name) || 'on stage')); }
  } catch (e) { console.warn('holodancer', e); }
  if (HD.loading === src) HD.loading = null;
}
// #670 (owner, 10 Nov) no automatic placement: the performer DirroVJ sends is only remembered here. She comes back with the
// Android "point at the floor and tap" HOLODANCER button (to build); until then the phones do not show her
HD.auto = false;
function holoCfg(h) {
  if (!HD.auto) { HD.cfg = h && typeof h === 'object' && typeof h.src === 'string' ? h : null; if (HD.p && !AR.on && !HP.on) HD.p.group.visible = false; return; }   // #672 in AR she stays
  h = h && typeof h === 'object' && typeof h.src === 'string' && (/^https:\/\//.test(h.src) || (location.hostname === 'localhost' && /^http:\/\/localhost[:/]/.test(h.src))) ? h : null;   // localhost only for a PC test
  const old = HD.cfg; HD.cfg = h;
  if (!h) { if (HD.p) HD.p.group.visible = false; return; }
  if (old && old.src === h.src && HD.p && HD.p.ready) { HD.p.group.visible = true; return; }
  if (!old || old.src !== h.src) holoLoad(h.src);
}
const _hd = new THREE.Vector3();
function holoStep(now) {
  const c = HD.cfg, p = HD.p; if (!c || !p || !p.ready || !p.group.visible || !stage.visible) return;
  camera.getWorldPosition(_hd); p.update(_hd, T, camera); holoSync(now);
}
// the desk's dance time on this phone: (Quest now - t0) x speed, round the loop (#575; also the AR HOLODANCER, #672)
function holoSync(now) {
  const c = HD.cfg, p = HD.p, v = p.video;
  if (v.paused && (HD.tap || AR.on)) v.play().catch(() => {});
  if (!c) { v.playbackRate = 1; return; }
  const dur = c.dur || v.duration;
  if (dur > 0 && NET.cd != null && netLive(now)) {
    let tg = ((now - NET.cd - c.t0) / 1000 * c.sp) % dur; if (tg < 0) tg += dur;
    let d = tg - v.currentTime; if (d > dur / 2) d -= dur; if (d < -dur / 2) d += dur;
    if (Math.abs(d) > 0.35) v.currentTime = tg;
    v.playbackRate = c.sp * (1 + clamp(d, -0.12, 0.12));
  } else v.playbackRate = c.sp || 1;
}

// #672 / #673 the Holodancer for the phones (the WebXR AR walk-around was removed in #676: PLACE HOLODANCER in the camera mode, turned by
// hand, does the job on every phone). The performer library on cabin.dirrodj.club (= cly3dj-dev, ?holo= to change it); a performer
// DirroVJ sends wins while it comes and keeps in step with the desk, otherwise it dances on this phone's own clock; NEXT DANCER
// steps through the library.
const AR = { on: false, lib: [], li: 0 };   // on stays false (kept for holoSync / holoLoad)
const HOLO_LIB = (Q.get('holo') || 'https://cabin.dirrodj.club/holo/').replace(/\/?$/, '/');
fetch(HOLO_LIB + 'library.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
  AR.lib = ((j && j.performers) || []).filter(p => p.layout !== '8b').map(p => ({ id: p.id, name: p.name || p.id, src: HOLO_LIB + p.id + '/performer.json' }));   // 8-view is too tall for phone decoders
  hpNextVis();
}).catch(() => {});
const arSrc = () => HD.cfg ? HD.cfg.src : AR.lib.length ? AR.lib[AR.li % AR.lib.length].src : null;

// #676 PLACE HOLODANCER in the camera mode (owner, 11 Nov): every phone, iPhones too, no WebXR. The gyroscope gives only the
// phone's direction, so the dancer is stood on the floor from the tilt: the ring on a floor spot, a tap, and the spot is
// HP.h (1.4 m, a phone held up) below the eye along that line. Right while standing and panning; walking makes the dancer
// slide along (the walk-around is the AR button). Press and drag sideways = turn the dancer, up / down = nearer / farther.
const HP = { on: false, picking: false, placed: false, h: 1.4, grp: new THREE.Group() };
HP.grp.name = 'placedHolodancer'; scene.add(HP.grp);
const hpLabel = () => { $('bPlace').firstChild.textContent = HP.picking ? 'CANCEL' : HP.placed ? 'MOVE HOLODANCER' : 'PLACE HOLODANCER'; hpNextVis(); };
function hpNextVis() { $('bNext').classList.toggle('hide', !HP.placed || !!HD.cfg || AR.lib.length < 2); }
function hpStart() {
  if (HP.picking) { HP.picking = false; if (!HP.placed) hpOff(); show('aim', false); show('hint', false); hpLabel(); return; }
  const sr = arSrc(); if (!sr) { toast('No Holodancer here yet (the performer library did not load)'); return; }
  aimMenu(false); HP.on = true; HP.picking = true; hpLabel();
  $('hint').textContent = 'Point the ring at the floor where the dancer stands, then tap'; show('aim', true); show('hint', true);
  if (HD.loaded !== sr && HD.loading !== sr) holoLoad(sr);
}
function hpOff() { HP.on = HP.placed = HP.picking = false; if (HD.p && CL.on) { CL.on = false; HD.p.set('room', false); } if (HD.p && HD.p.group.parent === HP.grp) { HD.grp.add(HD.p.group); HD.p.group.visible = false; if (HD.p.video) HD.p.video.pause(); } hpLabel(); }
function hpPlace() {
  const f = V(0, 0, -1).applyQuaternion(camQuat(new THREE.Quaternion())); camera.updateMatrixWorld(); const e = camera.getWorldPosition(new THREE.Vector3());
  if (f.y > -0.08) { toast('Point lower, at the floor'); return; }
  const t = Math.min(12, HP.h / -f.y), P = e.clone().addScaledVector(f, t);
  if (t >= 12) P.y = e.y - HP.h;   // too shallow: 12 m out, on the floor
  HP.grp.position.copy(P); HP.grp.rotation.set(0, Math.atan2(e.x - P.x, e.z - P.z), 0);   // facing the phone
  HP.picking = false; HP.placed = true; show('aim', false); show('hint', false); hpLabel();
  toast('Press and drag sideways to turn · up / down = nearer / farther');
}
function hpStep(now) {
  if (!HP.on || AR.on) return;
  const sr = arSrc(); if (sr && HD.loaded !== sr && HD.loading !== sr) { holoLoad(sr); hpNextVis(); }   // the DJ changed (or sent / stopped) a performer, or NEXT DANCER
  const p = HD.p; if (!p || !p.ready) return;
  if (p.group.parent !== HP.grp) HP.grp.add(p.group);
  p.group.visible = HP.placed; if (!HP.placed) return;
  clubLight(now, p);
  camera.getWorldPosition(_hd); p.update(_hd, T, camera); holoSync(now);
}
// #677 CLUB LIGHT (SETTINGS, on by default): the placed Holodancer is relit (the player's room light, depth normals) from the camera
// picture: a 16 x 9 copy 5 times a second; ambient = the frame's average colour, key = the brightest tenth of it, its direction from
// where those cells sit in the frame (left / right / up), turned into the world by the camera. Eased over about half a second, so
// strobes and laser flashes do not make the dancer flicker. A floor keeps the hologram visible in a dark room.
const CL = { c: document.createElement('canvas'), g: null, t: 0, last: 0, amb: new THREE.Vector3(0.6, 0.6, 0.6), key: new THREE.Vector3(0.6, 0.6, 0.6), dir: new THREE.Vector3(0.6, 1, 0.8),
  tA: new THREE.Vector3(0.6, 0.6, 0.6), tK: new THREE.Vector3(0.6, 0.6, 0.6), tD: new THREE.Vector3(0.6, 1, 0.8), on: false };
CL.c.width = 16; CL.c.height = 9;
const lin = v => Math.pow(v / 255, 2.2);
function clubLight(now, p) {
  const dt = CL.last ? Math.min(0.2, (now - CL.last) / 1000) : 0.016; CL.last = now;
  if (!S.club || !src || !src.el || !src.el.videoWidth) { if (CL.on) { CL.on = false; p.set('room', false); } return; }
  if (now - CL.t > 200) {
    CL.t = now;
    try {
      const g = CL.g || (CL.g = CL.c.getContext('2d', { willReadFrequently: true })); g.drawImage(src.el, 0, 0, 16, 9);
      const d = g.getImageData(0, 0, 16, 9).data, n = 144, cells = [];
      let r = 0, gg = 0, b = 0;
      for (let i = 0; i < n; i++) { const R_ = lin(d[i * 4]), G_ = lin(d[i * 4 + 1]), B_ = lin(d[i * 4 + 2]); r += R_; gg += G_; b += B_; cells.push([0.2126 * R_ + 0.7152 * G_ + 0.0722 * B_, R_, G_, B_, i % 16, Math.floor(i / 16)]); }
      r /= n; gg /= n; b /= n;
      cells.sort((x, y) => y[0] - x[0]); const top = cells.slice(0, 14);
      let kr = 0, kg = 0, kb = 0, kx = 0, ky = 0; for (const c of top) { kr += c[1]; kg += c[2]; kb += c[3]; kx += c[4]; ky += c[5]; } kr /= 14; kg /= 14; kb /= 14; kx /= 14; ky /= 14;
      const chroma = (x, y, z) => { const m = Math.max(x, y, z, 1e-3); return [x / m, y / m, z / m]; };
      const L = 0.2126 * r + 0.7152 * gg + 0.0722 * b, Lk = 0.2126 * kr + 0.7152 * kg + 0.0722 * kb;
      const ca = chroma(r, gg, b), ck = chroma(kr, kg, kb), a = clamp(0.28 + 1.4 * L, 0.28, 1.0), k = clamp(0.3 + 0.9 * Lk, 0.3, 1.1);
      CL.tA.set(ca[0] * a, ca[1] * a, ca[2] * a); CL.tK.set(ck[0] * k, ck[1] * k, ck[2] * k);
      const sx = (kx / 15) * 2 - 1, sy = 1 - (ky / 8) * 2;   // where the light sits in the frame
      CL.tD.set(selfie ? -sx : sx, sy * 0.8 + 0.4, 0.6).normalize(); camera.updateMatrixWorld(); CL.tD.transformDirection(camera.matrixWorld);   // camera space -> world
    } catch (e) { /* a frame not ready yet */ }
  }
  const e = 1 - Math.exp(-dt * 2.2); CL.amb.lerp(CL.tA, e); CL.key.lerp(CL.tK, e); CL.dir.lerp(CL.tD, e);
  if (!CL.on) { CL.on = true; p.set('room', true); }
  p.set('light', { amb: CL.amb, key: CL.key, dir: CL.dir });
}
{ let d = null;   // press and drag on the picture: turn the placed dancer (sideways), nearer / farther (up / down)
  canvas.addEventListener('pointerdown', e => { if (HP.placed && !HP.picking && !stagePick(e)) d = [e.clientX, e.clientY]; });
  window.addEventListener('pointerup', () => { d = null; });
  window.addEventListener('pointermove', e => {
    if (!d) return; const dx = e.clientX - d[0], dy = e.clientY - d[1]; d = [e.clientX, e.clientY];
    HP.grp.rotation.y += dx * 0.012;
    const E = camera.getWorldPosition(new THREE.Vector3()), off = HP.grp.position.clone().sub(E), k = clamp(1 - dy * 0.004, 0.9, 1.1);
    const flat = Math.hypot(off.x, off.z) * k; if (flat > 0.4 && flat < 15) { HP.grp.position.x = E.x + off.x * k; HP.grp.position.z = E.z + off.z * k; }
  });
}
$('bPlace').onclick = () => hpStart();
$('bNext').onclick = () => { if (HD.cfg || AR.lib.length < 2) return; AR.li = (AR.li + 1) % AR.lib.length; toast(AR.lib[AR.li].name); };
addEventListener('pointerdown', () => { HD.tap = true; if (HD.p && HD.p.ready && HD.p.video.paused) HD.p.video.play().catch(() => {}); }, { passive: true });
const robotRoot = new THREE.Group(); booth.add(robotRoot);
const gear = new THREE.Group(); gear.rotation.y = Math.PI; booth.add(gear);   // Cly3DJ gear faces a DJ looking down -z; the robot looks down +z
const TABLE = { h: 0.92, d: 0.5, z: 0.48 };
const decks = [];
async function buildBooth() {
  const DECK_X = MIX.W / 2 + DECK.W / 2 + 0.012, tw = 2 * DECK.W + MIX.W + 0.12;
  const caseMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55, metalness: 0.4 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.3, metalness: 1 });
  const table = new THREE.Mesh(new THREE.BoxGeometry(tw, TABLE.h, TABLE.d), caseMat); table.position.set(0, TABLE.h / 2, TABLE.z); booth.add(table);
  for (const y of [TABLE.h - 0.01, 0.01]) { const e = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.01, 0.02, TABLE.d + 0.01), alu); e.position.set(0, y, TABLE.z); booth.add(e); }
  gear.position.set(0, TABLE.h, TABLE.z);
  initMaterials();
  try {
    await loadDeckTemplate('models/turntable.glb');
    for (const [nm, x] of [['A', -DECK_X], ['B', DECK_X]]) {
      const d = makeGlbDeck(nm); d.position.set(x, 0, 0); gear.add(d); decks.push(d);
      const u = d.userData;
      if (u.platter) {   // a black record with a red label on each platter
        const rec = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.002, 48), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.35, metalness: 0.2 }));
        rec.position.y = 0.002; u.platter.add(rec);
        const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.0025, 32), new THREE.MeshStandardMaterial({ color: nm === 'A' ? 0xd01020 : 0xf0f0f0, roughness: 0.6 }));
        lab.position.y = 0.0025; u.platter.add(lab);
      }
    }
  } catch (e) { console.warn('decks', e); }
  try { await loadMixerParts('models/mixer_parts.glb'); } catch (e) { console.warn('mixer parts', e); }
  try { const m = makeMixer(); gear.add(m); } catch (e) { console.warn('mixer', e); const m = new THREE.Mesh(new THREE.BoxGeometry(MIX.W, MIX.H, MIX.D), caseMat); m.position.y = MIX.H / 2; gear.add(m); }
}
const robot = new RobotAvatar2(robotRoot);
const robotReady = robot.load(ROBOT_GLB).catch(e => { console.warn('robot', e); toast('DIRRODJ did not load'); });

// the laser: right under the LED wall, aimed at the audience (re-aimed at this phone on AIM)
const laser = new Laser(stage, () => ({ p: V(0, WALL.y - WALL.h / 2 - 0.25, WALL.z + 0.1), yaw: Math.PI, pitch: 0 }));
laser.obj.position.set(0, WALL.y - WALL.h / 2 - 0.25, WALL.z + 0.1);
Object.assign(laser, { auto: true, pat: 'fan', col: 'green', n: 10, spread: 70, haze: 0.7, len: 12, smoke: 'beams', drift: 1 });   // assigned, not set(): set() saves to this phone's storage
laser.setOn(true, false);
function aimLaser() {   // point the head at this phone (beams come straight at the person filming)
  stage.updateMatrixWorld(true);
  const me = stage.worldToLocal(camera.getWorldPosition(V())), o = laser.obj.position, d = me.clone().sub(o);
  const yaw = Math.atan2(-d.x, -d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  laser.obj.quaternion.setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  laser.len = clamp(d.length() + 3, 6, 15);
}

// ---------------------------------------------------------------- placement (AIM)
let aimF = null;   // camera forward at the AIM tap (world)
// #438 AIM WITH BEACON: the Quest's two DirroBeacons (rig space, sent in the config) and the DJ's head (the live pose)
// seen from this phone: three taps, LEFT beacon, the DJ in the headset, RIGHT beacon. Rig -> stage: (x, y, z) ->
// (-x, y, -z) (the DJ looks down the rig's -z at the crowd; the stage's +z faces the crowd), origin = the Quest's rig.
// Each tap is a direction on the gyroscope: the horizontal angles between them hold whatever the phone's yaw, and each
// tilt is true to gravity. Search the floor for the spot that sees those angles (phone height from the tilts and a
// 1.45 m guess), then the turn that lines the phone's yaw up with the stage. Two beacons alone leave a circle of
// answers (PC test: 1.5 to 10 m off); the DJ, ~2 m in front of them, pins it (0.3 m at 6 m, 0.6 m at 10 m, 1.2 m at
// 15 m with 0.7 deg hand taps and beacons 3 m apart).
const BCN = { fix: null, step: 0, dirs: [], pts: [] };
const toStage = a => V(-a[0], a[1], -a[2]);
function bcnStage() { const b = liveCfg.bcn; if (!b || !b.L || !b.R) return null; return { L: toStage(b.L), R: toStage(b.R) }; }
function djHead() { const m = netLive(performance.now()) && NET.snaps.length ? NET.snaps[NET.snaps.length - 1].m : null; return m && m.h ? toStage(m.h) : V(0, 1.7, 0); }
function bcnSolve(dirs, pts) {
  const az = (x, z) => Math.atan2(x, -z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), el = v => Math.atan2(v.y, Math.hypot(v.x, v.z));
  const sT = 0.7 * Math.PI / 180, sE = Math.PI / 180, vP = 0.35 * 0.35, a0 = az(dirs[0].x, dirs[0].z);
  const th = dirs.map(d => wrap(az(d.x, d.z) - a0)), e = dirs.map(el);
  if (Math.max(...th.map(Math.abs)) < 0.5 * Math.PI / 180) return null;   // all taps on one spot
  const c = pts.reduce((s2, p) => s2.add(p), V()).multiplyScalar(1 / pts.length);
  const cost = (px, pz) => {
    const b0 = az(pts[0].x - px, pts[0].z - pz); let C = 0; const ys = [], vs = [];
    pts.forEach((p, i) => { const r = Math.hypot(p.x - px, p.z - pz); if (i) C += ((wrap(az(p.x - px, p.z - pz) - b0) - th[i]) / sT) ** 2; ys.push(p.y - r * Math.tan(e[i])); vs.push((r * sE) ** 2 + 1e-4); });
    let num = 1.45 / vP, den = 1 / vP; ys.forEach((y, i) => { num += y / vs[i]; den += 1 / vs[i]; }); const py = num / den;
    ys.forEach((y, i) => { C += (py - y) ** 2 / vs[i]; }); C += (py - 1.45) ** 2 / vP;
    return { c: C, py };
  };
  let best = null;
  for (let pz = c.z + 0.8; pz <= c.z + 40; pz += 0.25) for (let px = c.x - 25; px <= c.x + 25; px += 0.25) { const r = cost(px, pz); if (!best || r.c < best.c) best = { ...r, px, pz }; }
  const b0 = best;
  for (let pz = b0.pz - 0.3; pz <= b0.pz + 0.3; pz += 0.02) for (let px = b0.px - 0.3; px <= b0.px + 0.3; px += 0.02) { const r = cost(px, pz); if (r.c < best.c) best = { ...r, px, pz }; }
  const P = V(best.px, best.py, best.pz);
  // the turn: each tap's yaw minus that point's bearing on the stage (circular mean); three's Y turn by phi lowers az by phi
  let sx = 0, sy = 0; dirs.forEach((d, i) => { const dd = wrap(az(d.x, d.z) - az(pts[i].x - P.x, pts[i].z - P.z)); sx += Math.cos(dd); sy += Math.sin(dd); });
  const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.atan2(sy, sx));
  return { q, pos: P.clone().applyQuaternion(q).negate(), P, dist: Math.hypot(P.x - c.x, P.z - c.z), cost: best.c };
}
// #876 AIM WITH ROOM: the Quest's room scan sends its ceiling corners; the phone taps the corner LEFT of the DJ, the DJ,
// the corner RIGHT of the DJ. Which two corners were tapped is not known, so every ordered pair is tried and the one that
// fits the taps best wins (corners at the DJ's end of the room first). Points marked by hand (MARK ROOM L / R, the old
// DirroBeacons) are used as they are when there are no corners.
function roomPts() {
  const rc = liveCfg.room && liveCfg.room.c ? liveCfg.room.c.map(toStage) : [];
  if (rc.length >= 2) { const dz = djHead().z + 1.5, back = rc.filter(p => p.z <= dz); return { corners: back.length >= 2 ? back : rc }; }
  const b = bcnStage(); return b ? { L: b.L, R: b.R } : null;
}
function roomSolve(dirs, head) {
  const R0 = roomPts(); if (!R0) return null;
  if (!R0.corners) return bcnSolve(dirs, [R0.L, head, R0.R]);
  let best = null; const C = R0.corners;
  for (let i = 0; i < C.length; i++) for (let j = 0; j < C.length; j++) {
    if (i === j) continue; const f = bcnSolve(dirs, [C[i], head, C[j]]);
    if (f && f.dist < 40 && (!best || f.cost < best.cost)) best = f;
  }
  return best;
}
// walls / ceiling from the scan as depth-only cut-outs, once the phone is placed from the room: virtual things behind a
// real wall are hidden. They skip the WINDOW frames (same test as the sky), so the sky still shows through a window.
const roomOcc = new THREE.Group(); roomOcc.visible = false; let roomOccKey = '';
const roomOccMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, colorWrite: false, uniforms: { pInv: phoneSkyMat.uniforms.pInv, pHalf: phoneSkyMat.uniforms.pHalf, pR: phoneSkyMat.uniforms.pR, pN: phoneSkyMat.uniforms.pN },
  vertexShader: `varying vec3 vWP; void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `precision highp float; uniform mat4 pInv[${MAX_GP}]; uniform vec2 pHalf[${MAX_GP}]; uniform vec2 pR[${MAX_GP}]; uniform int pN; varying vec3 vWP;
    void main() {
      for (int i = 0; i < ${MAX_GP}; i++) {
        if (i >= pN) break;
        vec3 pc = (pInv[i] * vec4(cameraPosition, 1.0)).xyz, pf = (pInv[i] * vec4(vWP, 1.0)).xyz;
        if (pc.z * pf.z < 0.0) { vec2 h = pHalf[i], p = mix(pc.xy, pf.xy, pc.z / (pc.z - pf.z)); float rr = p.y > 0.0 ? pR[i].x : pR[i].y; vec2 d = abs(p) - h + rr; if (length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rr < 0.0) discard; }
      }
      gl_FragColor = vec4(0.0);
    }`,
});
function roomWalls() {
  const w = liveCfg.room && liveCfg.room.w, key = w ? JSON.stringify(w) : ''; if (key === roomOccKey) return; roomOccKey = key;
  for (const m of [...roomOcc.children]) { roomOcc.remove(m); m.geometry.dispose(); }
  if (!PSK.root.parent) stage.add(PSK.root);
  if (!roomOcc.parent) PSK.root.add(roomOcc);
  for (const r of w || []) {
    const g = new THREE.PlaneGeometry(r.w, r.h); g.rotateX(-Math.PI / 2);   // plane space: the outline lies in x / z
    const m = new THREE.Mesh(g, roomOccMat); m.position.fromArray(r.p); m.quaternion.fromArray(r.q); m.renderOrder = -5; m.frustumCulled = false; roomOcc.add(m);
  }
}
function place() {
  roomOcc.visible = !!BCN.fix;   // #876 only when placed from the room: with a plain AIM the walls would not line up
  if (BCN.fix) {   // #438 placed from the beacons: the Quest's own layout
    stage.quaternion.copy(BCN.fix.q); stage.position.copy(BCN.fix.pos);
    booth.position.set(S.robotX, 0, S.robotZ); wall.position.z = WALL.z + (S.wallZ || 0);
    stage.visible = true; stage.updateMatrixWorld(true); aimLaser(); return;
  }
  if (!aimF) return;
  const f = aimF.clone().normalize(), anchor = f.clone().multiplyScalar(S.dist);
  stage.rotation.set(0, Math.atan2(-f.x, -f.z), 0);   // stage +z (toward the audience) points back at this phone
  stage.position.copy(anchor).sub(ANCHOR).add(V(0, S.lift, 0));
  booth.position.set(S.robotX, 0, S.robotZ); wall.position.z = WALL.z + (S.wallZ || 0);
  stage.visible = true; stage.updateMatrixWorld(true); aimLaser();
}
// #874 after placing: press DirroDJ (booth) or the screen and drag down = nearer, up = farther. Only those two move
// (along the stage, toward / away from this phone); the laser stays where the AIM put it. Hit test = each one's box
// projected on the screen (+24 px); the nearer one wins where they overlap.
const SD = { k: null, y: 0 };
function stagePick(e) {
  if (!stage.visible || !$('aim').classList.contains('hide') || HP.picking) return null;
  const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  stage.updateMatrixWorld(true); camera.updateMatrixWorld();
  const box = (grp, xs, ys) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, ok = false;
    for (const x of xs) for (const y of ys) { const v = grp.localToWorld(V(x, y, 0)).project(camera); if (v.z < -1 || v.z > 1) continue; ok = true;
      const sx = (v.x + 1) / 2 * r.width, sy = (1 - v.y) / 2 * r.height; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    return ok && px > x0 - 24 && px < x1 + 24 && py > y0 - 24 && py < y1 + 24; };
  const E = camera.getWorldPosition(V()), hits = [];
  if (box(booth, [-0.9, 0.9], [0, 2.0])) hits.push(['booth', booth.getWorldPosition(V()).distanceTo(E)]);
  if (box(wall, [-WALL.w / 2, WALL.w / 2], [-WALL.h / 2, WALL.h / 2])) hits.push(['wall', wall.getWorldPosition(V()).distanceTo(E)]);
  hits.sort((a, b) => a[1] - b[1]); return hits.length ? hits[0][0] : null;
}
canvas.addEventListener('pointerdown', e => { const k = stagePick(e); if (k) { SD.k = k; SD.y = e.clientY; } });
window.addEventListener('pointerup', () => { if (SD.k) { SD.k = null; save(); } });
window.addEventListener('pointermove', e => {
  if (!SD.k) return; const dy = e.clientY - SD.y; SD.y = e.clientY;
  const g = SD.k === 'booth' ? booth : wall, E = camera.getWorldPosition(V()), me = stage.worldToLocal(E.clone());
  const dz = dy * g.getWorldPosition(V()).distanceTo(E) * 0.003;   // farther things move faster, so the drag feels the same
  if (SD.k === 'booth') { S.robotZ = clamp(S.robotZ + dz, -6, me.z - 1.5); booth.position.z = S.robotZ; }
  else { S.wallZ = clamp((S.wallZ || 0) + dz, -8, me.z - 2.5 - WALL.z); wall.position.z = WALL.z + S.wallZ; }
});

// ---------------------------------------------------------------- looking around: gyroscope, or mouse drag on a PC
let ori = null, gyro = false;
const _e = new THREE.Euler(), _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), _z = V(0, 0, 1);
const FLIP = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
window.addEventListener('deviceorientation', e => { if (e.alpha != null) { ori = e; gyro = true; } });
const screenAngle = () => (screen.orientation && screen.orientation.angle) || window.orientation || 0;
let yaw = 0, pitch = 0, selfie = false;
function camQuat(out) {
  if (gyro && ori) {
    const D = Math.PI / 180;
    _e.set(ori.beta * D, ori.alpha * D, -ori.gamma * D, 'YXZ'); out.setFromEuler(_e);
    out.multiply(_q1); out.multiply(_q0.setFromAxisAngle(_z, -screenAngle() * D));
  } else out.setFromEuler(_e.set(pitch, yaw, 0, 'YXZ'));
  if (selfie) out.multiply(FLIP);   // the front camera looks out of the screen, at the user
  return out;
}
{   // desktop drag
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = stagePick(e) ? null : [e.clientX, e.clientY]; });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('pointermove', e => {
    if (!drag || gyro) return;
    yaw += (e.clientX - drag[0]) * 0.004; pitch = clamp(pitch + (e.clientY - drag[1]) * 0.004, -1.4, 1.4); drag = [e.clientX, e.clientY];
  });
}

// ---------------------------------------------------------------- camera picture
const video = document.createElement('video'); video.playsInline = true; video.muted = true; video.autoplay = true; video.setAttribute('playsinline', '');
let stream = null;
async function startCamera(front) {
  if (stream) { for (const t of stream.getTracks()) t.stop(); stream = null; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('No camera here (the page needs https)');
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: front ? 'user' : 'environment', ...camSize() } });
  video.srcObject = stream; await video.play(); applyExposure();
  const tex = new THREE.VideoTexture(video); tex.colorSpace = THREE.NoColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter;
  src = { tex, el: video, get w() { return video.videoWidth || 1280; }, get h() { return video.videoHeight || 720; } };
  bgMat.uniforms.uTex.value = tex; bgMat.uniforms.uOn.value = 1;
}
// #466 LOW LIGHT (SETTINGS): OFF / ON / MAX. ON and MAX ask the camera for 24 fps (the sensor may then expose up to
// 1/24 s instead of 1/30) and run the model's own brightened copy of the picture (dirro-mask.js); MAX also sets a
// manual 1/24 s exposure and a high ISO where the phone allows it (Android Chrome on some phones; EXPOSURE then works
// as a picture gain). Phones without those controls just keep their auto exposure.
const camSize = () => ({ width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: S.night ? { ideal: 24, max: 30 } : { ideal: 30 } });
function applyNight() {
  const t = stream && stream.getVideoTracks()[0];
  if (t) t.applyConstraints(camSize()).catch(() => {}).then(applyExposure); else applyExposure();
}
// #449 EXPOSURE (SETTINGS): the camera's own exposure compensation where the browser offers it (Android Chrome on most phones;
// it also helps the cutout and keeps beams from clipping in the sensor), else a gain on the picture (every phone, in the recording too)
function applyExposure() {
  let hw = false;
  try {
    const t = stream && stream.getVideoTracks()[0], c = t && t.getCapabilities && t.getCapabilities(), modes = (c && c.exposureMode) || [], adv = [];
    if (S.night === 2 && c && c.exposureTime && c.iso && modes.includes('manual')) {   // #466 MAX: 1/24 s (units of 100 µs), ISO 60 % up its range
      adv.push({ exposureMode: 'manual', exposureTime: clamp(10000 / 24, c.exposureTime.min, c.exposureTime.max), iso: Math.round(clamp(c.iso.min + (c.iso.max - c.iso.min) * 0.6, c.iso.min, c.iso.max)) });
    } else {
      if (modes.includes('continuous')) adv.push({ exposureMode: 'continuous' });   // back to auto after MAX
      if (c && c.exposureCompensation && c.exposureCompensation.max > c.exposureCompensation.min) {
        adv.push({ exposureCompensation: clamp(S.exp, c.exposureCompensation.min, c.exposureCompensation.max) }); hw = true;
      }
    }
    if (t && adv.length) t.applyConstraints({ advanced: adv }).catch(() => {});
  } catch (e) { hw = false; }
  bgMat.uniforms.uGain.value = hw ? 1 : Math.pow(2, S.exp);
}
async function startDemo() {   // the PC test picture (web/_test/stage_demo.png, not shipped)
  const tex = await new THREE.TextureLoader().loadAsync(Q.get('demo') && Q.get('demo') !== '1' ? Q.get('demo') : '_test/stage_demo.png');
  tex.colorSpace = THREE.NoColorSpace; const img = tex.image;
  src = { tex, el: img, w: img.width, h: img.height }; bgMat.uniforms.uTex.value = tex; bgMat.uniforms.uOn.value = 1; applyExposure();
}

// field of view: the camera picture's long side spans S.fov degrees; the 3D camera matches what the cover crop shows
function resize() {
  const w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false);
  const ca = w / h, va = src ? src.w / src.h : ca, L = Math.tan(S.fov * Math.PI / 360);
  const vH = va >= 1 ? L / va : L, vW = va >= 1 ? L : L * va;   // half-tangents of the picture
  let visV;
  if (ca > va) { visV = vW / ca; bgMat.uniforms.uK.value.set(1, va / ca); }   // fills the width, top and bottom cropped
  else { visV = vH; bgMat.uniforms.uK.value.set(ca / va, 1); }
  camera.aspect = ca; camera.fov = 2 * Math.atan(visV) * 180 / Math.PI; camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// ---------------------------------------------------------------- beat clock (Phase A: local BPM; Phase B: the Quest's beat phase)
const beat = { t0: performance.now(), count: 0, kick: 0, phase: 0, lastKick: 0 };
function beatStep(now, dt) {
  beat.kick *= Math.exp(-dt / 0.18);
  if (netLive(now) && NET.b) {   // #427 the Quest's beat: the last bass onset (on this phone's clock) and the track's tempo
    const iv = beatIv(), anchor = NET.anchor;
    if (!iv || now - anchor > 4000) return;   // no music: no beats (the laser dims itself)
    const pos = (now - anchor) / iv, ph = pos - Math.floor(pos);
    if (ph < beat.phase - 0.5 && now - beat.lastKick > iv * 0.5) { beat.count++; beat.kick = 1; beat.lastKick = now; }
    beat.phase = ph; return;
  }
  const iv = 60000 / S.bpm, b = (now - beat.t0) / iv, n = Math.floor(b);
  if (n !== beat.count) { beat.count = n; beat.kick = 1; beat.lastKick = now; }
  beat.phase = b - n;
}

// ---------------------------------------------------------------- live link (#427, Phase B): the relay room from the QR (#relay=wss://…&room=KEY)
const HQ = new URLSearchParams(location.hash.slice(1));
const DEFAULT_RELAY = 'wss://relay.dirrodj.club';   // #463 Cloudflare relay (the short link dirrodj.club/<ROOM> carries only the room)
const NET = { relay: HQ.get('relay') || Q.get('relay') || DEFAULT_RELAY, room: HQ.get('room') || Q.get('room') || '', ws: null, state: 'off', rtt: 0, retry: 0, retryT: 0,
  offs: [], cd: null, last: -1e9, snaps: [], b: null, bn: -1, anchor: 0, onsets: [], l: null, lAt: 0, imgs: new Map(), tv: null, tvAt: 0 };
const netLive = now => now - NET.last < 1500;
function beatIv() {
  const bpm = NET.b && NET.b.bpm;
  if (bpm >= 60 && bpm <= 200) { let iv = 60000 / bpm; while (iv < 300) iv *= 2; while (iv > 1000) iv /= 2; return iv; }   // the kick, not the hi-hat
  const o = NET.onsets, d = []; for (let i = 1; i < o.length; i++) { const x = o[i] - o[i - 1]; if (x > 280 && x < 1500) d.push(x); }
  if (d.length < 3) return 0; d.sort((a, b) => a - b); return d[d.length >> 1];
}
// #876 dirrodj.club/gram opened with no room: ask the relay which rooms are live and PUBLIC (the DJ's DIRROGRAM page);
// one = join it; several = a short list to pick from. Asked again every 20 s until a room is joined.
const LOBBY = { t: 0, rooms: [], shown: '' };
function lobbyTick(now) {
  if (NET.room || Q.get('demo') || Q.get('nolobby') || now - LOBBY.t < 20000) return; LOBBY.t = now;
  fetch(NET.relay.replace(/^ws/, 'http') + '/live', { cache: 'no-store' }).then(r => r.json()).then(j => {
    const rooms = (j && j.rooms) || []; LOBBY.rooms = rooms; if (NET.room) return;
    if (rooms.length === 1) { lobbyJoin(rooms[0]); return; }
    lobbyList(rooms);
  }).catch(() => {});
}
function lobbyJoin(r) { NET.room = r.room; NET.retryT = 0; lobbyList([]); toast(`Joined ${r.name || 'the DJ'} live`); }
function lobbyList(rooms) {
  const key = rooms.map(r => r.room).join(','); if (key === LOBBY.shown) return; LOBBY.shown = key;
  let el = document.getElementById('lobby'); if (!el) { el = document.createElement('div'); el.id = 'lobby'; el.style.cssText = 'position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top) + 56px);display:flex;flex-direction:column;align-items:center;gap:8px;z-index:6'; document.body.appendChild(el); }
  el.innerHTML = ''; if (rooms.length < 2) return;
  const t = document.createElement('div'); t.textContent = 'Live now: pick one'; t.style.cssText = 'font-size:13px;letter-spacing:.06em;text-shadow:0 1px 3px #000'; el.appendChild(t);
  for (const r of rooms) { const b = document.createElement('button'); b.className = 'btn ghost'; b.textContent = (r.name || 'DirroDJ') + ' · ' + r.room; b.onclick = () => lobbyJoin(r); el.appendChild(b); }
}
function netConnect() {
  if (!NET.relay || !NET.room) return;
  let ws; try { ws = new WebSocket(`${NET.relay}/r/${encodeURIComponent(NET.room)}?role=fan`); } catch (e) { NET.state = 'error'; return; }
  NET.ws = ws; NET.state = 'connecting';
  ws.onopen = () => { NET.state = 'open'; NET.retry = 0; ws.send(JSON.stringify({ k: 'ping', c: performance.now() })); ws.send(JSON.stringify({ k: 'hi', dev: STAR_DEV })); };   // #524 hi: this phone's device id (questions for it come here)
  ws.onclose = () => { if (NET.ws !== ws) return; NET.ws = null; NET.state = 'retrying'; NET.retry++; NET.retryT = performance.now() + Math.min(10000, 800 * Math.pow(1.6, NET.retry)); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } netMsg(m, performance.now()); };
}
function netMsg(m, now) {
  if (STAR_K.has(m.k)) { starMsg(m); return; }   // #524
  if (m.k === 'smsok') { toast('Sent! It goes up if the DJ picks it.'); return; }   // #435
  if (m.k === 'smsw') { toast(`One message every 3 minutes: next one in ${m.s >= 60 ? Math.floor(m.s / 60) + ' min ' + (m.s % 60) + ' s' : m.s + ' s'}`); return; }
  if (m.k === 'pong') { const r = now - m.c; NET.rtt = NET.rtt ? NET.rtt + (r - NET.rtt) * 0.25 : r; return; }
  if (m.k === 'i' && m.id && m.d && m.id.startsWith('dp')) {   // #875 the dome picture
    if (PSK.pic && PSK.pic.userData.id === m.id) return;
    const im = new Image(); im.onload = () => { domePicIn(m.id, im); PSK.pic.userData.id = m.id; }; im.src = m.d; return;
  }
  if (m.k === 'i' && m.id && m.d) {   // #434 a picture from the Quest's LED wall (kept, the last 8)
    if (NET.imgs.has(m.id)) return;
    const im = new Image(); im.onload = () => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; NET.imgs.set(m.id, t);
      while (NET.imgs.size > 8) { const k = NET.imgs.keys().next().value; NET.imgs.get(k).dispose(); NET.imgs.delete(k); } }; im.src = m.d; return;
  }
  if (m.k === 'f' && m.d) {   // #434 a CLY3DTV frame (192 x 108)
    const im = new Image(); im.onload = () => { if (!NET.tv) { NET.tv = new THREE.Texture(im); NET.tv.colorSpace = THREE.SRGBColorSpace; } else NET.tv.image = im; NET.tv.needsUpdate = true; NET.tvAt = performance.now(); }; im.src = m.d; return;
  }
  if (m.k === 'c') {
    liveCfg.wall = m.wall || null; liveCfg.img = m.img || ''; liveCfg.bcn = m.bcn || null; liveCfg.room = m.room || null; roomWalls(); liveCfg.sky = m.sky || null;   // #434, #438, #861
    const pJson = JSON.stringify(m.portals || null);
    if (pJson !== liveCfg._pJson) { liveCfg._pJson = pJson; liveCfg.portals = m.portals || null; syncPortalFrames(liveCfg.portals); }
    if (liveCfg.sky && liveCfg.sky.on) {
      const sk = liveCfg.sky;
      PSK.yaw = sk.t || 0;
      if (sk.pano) { phoneSky.active = false; phoneSkyMesh.visible = !!PSK.pic; } else {
      phoneSky.active = true; if (PSK.pic) { const U = phoneSkyMat.uniforms; U.uMap.value = U.uPrev.value = phoneSky.texture; U.uFade.value = 1; PSK.pic.dispose(); PSK.pic = null; }
      if (sk.w && sk.w !== phoneSky.S.world) phoneSky.setWorld(sk.w, true);
      if (sk.m != null) phoneSky.set('monolith', !!sk.m);
      if (sk.my != null) phoneSky.set('monolithY', sk.my);
      if (sk.gr) phoneSky.set('grade', sk.gr);
      if (sk.h != null) phoneSky.set('haze', sk.h);
      if (sk.cyc != null) phoneSky.set('cycle', sk.cyc);
      if (sk.sp) phoneSky.set('speed', sk.sp);
      if (sk.bs != null) phoneSky.set('bodySize', sk.bs);
      if (sk.ph != null) phoneSky.set('phase', sk.ph);
      phoneSkyMesh.visible = true; }
    } else {
      phoneSky.active = false;
      phoneSkyMesh.visible = false;
    }
    if (m.ha && typeof m.ha === 'object') Object.assign(HAND_POSE.adj, m.ha);   // #469 the DJ's HAND FIT / PINCH FIT
    { const h = Array.isArray(m.holo) ? m.holo.map(x => String(x).slice(0, 140)) : []; if (h.join('\n') !== liveCfg.holo.join('\n')) { liveCfg.holo = h; drawScroller(); } }   // #435
    holoCfg(m.hdc || null);   // #575 Holodancer from DirroVJ
    if ((m.scroll || '') !== liveCfg.scroll) { liveCfg.scroll = m.scroll || ''; drawScroller(); }
    if ((m.np || '') !== liveCfg.np) { liveCfg.np = m.np || ''; drawCaption(); if (liveCfg.np) capUntil = T + 10; }   // a new track: NOW SPINNING for 10 s
    return;
  }
  if (m.k !== 'p') return;
  NET.last = now;
  // clock: the smallest (arrival - Quest time) over the last 10 s, less half of each leg's round trip = the Quest clock on this phone
  NET.offs.push([now, now - m.t]); while (NET.offs.length && now - NET.offs[0][0] > 10000) NET.offs.shift();
  let mn = Infinity; for (const o of NET.offs) mn = Math.min(mn, o[1]);
  NET.cd = mn - ((m.qr || 0) + (NET.rtt || 0)) / 2;
  if (m.b) {
    NET.b = m.b;
    if (m.b.n !== NET.bn) { NET.bn = m.b.n; NET.anchor = m.b.lt + NET.cd; NET.onsets.push(NET.anchor); if (NET.onsets.length > 9) NET.onsets.shift(); }
  }
  if (m.l) { NET.l = m.l; NET.lAt = now; }
  NET.snaps.push({ at: now, m }); while (NET.snaps.length > 6) NET.snaps.shift();
}
// the pose 110 ms back in time, between the two messages around it (15 a second arrive), so DIRRODJ moves smoothly
const lerpQ = (a, i, b, k, out) => {   // four numbers at i: nlerp the shorter way
  let d = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3]; const sg = d < 0 ? -1 : 1, q = [];
  for (let j = 0; j < 4; j++) q.push(a[i + j] + (sg * b[i + j] - a[i + j]) * k);
  const n = Math.hypot(...q) || 1; for (let j = 0; j < 4; j++) out[i + j] = q[j] / n;
};
function netPose(now) {
  const S2 = NET.snaps; if (!S2.length) return null;
  const t = now - 110; let a = S2[0], b = S2[S2.length - 1];
  for (let i = 0; i < S2.length - 1; i++) if (S2[i].at <= t && S2[i + 1].at >= t) { a = S2[i]; b = S2[i + 1]; break; }
  if (t <= a.at || a === b) return a.m;
  if (t >= b.at) return b.m;
  const k = (t - a.at) / (b.at - a.at), A = a.m, B = b.m, h = B.h.slice();
  for (let j = 0; j < 3; j++) h[j] = A.h[j] + (B.h[j] - A.h[j]) * k; lerpQ(A.h, 3, B.h, k, h);
  const hd = (B.hd || []).map(([i, kind, v]) => {
    const pa = (A.hd || []).find(x => x[0] === i && x[1] === kind); if (!pa || pa[2].length !== v.length) return [i, kind, v];
    const o = v.slice(), u = pa[2];
    if (kind === 'c' || kind === 'k') { for (let j = 0; j < 3; j++) o[j] = u[j] + (v[j] - u[j]) * k; lerpQ(u, 3, v, k, o); for (let j = 7; j < v.length; j++) o[j] = u[j] + (v[j] - u[j]) * k; }   // #469 'k'
    else for (let j = 0; j < v.length; j++) o[j] = u[j] + (v[j] - u[j]) * k;
    return [i, kind, o];
  });
  return { h, hd, av: B.av };
}
// the laser follows the Quest's (pattern, colour, beams, spread, speed, haze...); this phone keeps its own aim and length
function netLaser(now) {
  const l = NET.l; if (!l || !netLive(now)) return;
  if (!!l.on !== laser.on) laser.setOn(!!l.on, false);
  for (const k of ['pat', 'col', 'n', 'spread', 'speed', 'haze', 'drift']) if (l[k] !== undefined) laser[k] = l[k];
  laser.smoke = l.smoke === 'off' ? 'off' : 'beams';   // light sheets cost too much on a phone
  laser.auto = !!l.auto; laser.beats = 1;               // never its own random pattern / colour change: the Quest's come in
  if (typeof l.ph === 'number') { const d = l.ph - laser.ph; laser.ph += Math.abs(d) > 3 ? d : d * 0.15; }
}

// ---------------------------------------------------------------- the robot: live poses first, its own dancing mixed in
// live = the #278 'av' state tick (Quest rig space): h = head [x, y, z, qx, qy, qz, qw], hd = [[i, 'c' | 'h', v]], av = { hs, c, m }
const live = { msg: null, seen: -1e9, ref: null, w: 0 };
export function feedPose(m) { netMsg(Object.assign({ k: 'p', t: performance.now() }, m), performance.now()); }   // tests: a fake Quest message
const _M = new THREE.Matrix4(), _R = new THREE.Quaternion(), _t = V(), _hq = new THREE.Quaternion();
const poseSkin = makeSkinPoser(), _km = new THREE.Matrix4(), _ks = V();   // #469
function liveFrame(m) {
  // the DJ's standing spot (eased) maps onto the robot's spot; the Quest DJ looks down -z, the robot down +z
  const hx = m.h[0], hz = m.h[2];
  if (!live.ref) live.ref = V(hx, 0, hz); else { live.ref.x += (hx - live.ref.x) * 0.01; live.ref.z += (hz - live.ref.z) * 0.01; }
  robotRoot.updateMatrixWorld(true); robotRoot.getWorldQuaternion(_R).multiply(FLIP);
  _M.copy(robotRoot.matrixWorld).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(-live.ref.x, 0, -live.ref.z));
  const P = (x, y, z) => V(x, y, z).applyMatrix4(_M), Rq = q => _R.clone().multiply(q);
  const head = { p: P(m.h[0], m.h[1], m.h[2]), q: Rq(_hq.set(m.h[3], m.h[4], m.h[5], m.h[6])) };
  const hands = [null, null], av = m.av || { hs: [] };
  for (const [i, kind, v] of m.hd || []) {
    const side = av.hs[i] === 'l' ? 0 : av.hs[i] === 'r' ? 1 : -1; if (side < 0) continue;
    if (kind === 'h') {
      if (v.length < 75) continue;
      const joints = new Map(); HAND_SPEC.forEach((n, j) => joints.set(n, P(v[j * 3], v[j * 3 + 1], v[j * 3 + 2])));
      const w = joints.get('wrist'), mp = joints.get('middle-finger-phalanx-proximal'), ip = joints.get('index-finger-phalanx-proximal'), pp = joints.get('pinky-finger-phalanx-proximal');
      hands[side] = { p: w, f: mp.clone().sub(w), s: pp.clone().sub(ip), joints };
    } else if (kind === 'k' && v.length >= 10) {   // #469 the Quest's drawn hand: pose the same skin hand, its joints drive the robot glove
      const c = (av.c || []).find(x => x[0] === i) || [i, 0, 0];
      robotRoot.getWorldScale(_ks);
      _km.compose(P(v[0], v[1], v[2]), Rq(new THREE.Quaternion(v[3], v[4], v[5], v[6])), _ks);
      const J = poseSkin(side ? 'right' : 'left', _km, c[1], c[2], v[7], v[8], v[9]);
      hands[side] = J ? skinHandEntry(J) : null;
    } else {   // controller, as spectator-client.js
      const gp = P(v[0], v[1], v[2]), gq = Rq(new THREE.Quaternion(v[3], v[4], v[5], v[6]));
      const c = (av.c || []).find(x => x[0] === i) || [i, 0, 0];
      hands[side] = { p: gp.clone().add(V(0, 0, 0.07).applyQuaternion(gq)), f: V(0, -0.35, -1).applyQuaternion(gq), s: V(0, -1, 0.25).applyQuaternion(gq),
        curl: 0.25 + 0.75 * c[2], curlIndex: 0.15 + 0.85 * c[1], tip: c.length >= 6 ? P(c[3], c[4], c[5]) : null };
    }
  }
  return { head, hands, mic: av.m || 0 };
}
const HAND_SPEC = ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip',
  'index-finger-metacarpal', 'index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip',
  'middle-finger-metacarpal', 'middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip',
  'ring-finger-metacarpal', 'ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip',
  'pinky-finger-metacarpal', 'pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip'];

// its own dance, in robot-root space (robot looks down +z; its right hand is at -x): head nods on the beat, one hand
// rides the left deck, the other works the mixer, and every 8 bars a hand goes up
const L = (x, y, z) => robotRoot.localToWorld(V(x, y, z));
const Ld = (x, y, z) => V(x, y, z).applyQuaternion(robotRoot.getWorldQuaternion(new THREE.Quaternion())).normalize();
function idleFrame(t) {
  const ph = beat.phase, bob = Math.pow(1 - ph, 3), bar = Math.floor(beat.count / 4), hype = (bar % 8 === 7);
  const nod = -0.32 - 0.16 * bob + 0.05 * Math.sin(t * 0.7), sway = 0.12 * Math.sin(t * Math.PI * S.bpm / 120);
  const head = { p: L(sway * 0.15, 1.6 - 0.035 * bob, 0.03), q: robotRoot.getWorldQuaternion(new THREE.Quaternion()).multiply(FLIP).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(nod, sway * 0.6, sway * 0.25, 'YXZ'))) };
  const top = TABLE.h + DECK.H + 0.06;
  // right hand (robot's right = -x): mixer faders / knobs, a small push on the beat
  const rx = -0.06 + 0.05 * Math.sin(t * 1.3), rz = TABLE.z - 0.05 + 0.03 * Math.sin(t * 0.9);
  const right = { p: L(rx - 0.04, top + 0.02 * bob, rz - 0.16), f: Ld(0.05, -0.6, 1), s: Ld(-1, 0, 0), curl: 0.45, curlIndex: 0.3 };
  // left hand: on the left deck's record (robot's left = +x), rocking it back and forth on the beat
  const sc = Math.sin((beat.count + ph) * Math.PI) * 0.035;
  let left = { p: L(0.42 + sc, top, TABLE.z - 0.17 + sc * 0.4), f: Ld(-0.15, -0.55, 1), s: Ld(1, 0, 0), curl: 0.35, curlIndex: 0.25 };
  if (hype) {   // hand up for a bar
    const up = Math.sin(Math.min(1, (beat.count % 4 + ph) / 4) * Math.PI);
    left = { p: L(0.3, top + 0.75 * up, 0.15), f: Ld(0, 1, 0.25), s: Ld(1, 0, 0), curl: 0.9 * up + 0.35 * (1 - up), curlIndex: 0.9 * up };
  }
  return { head, hands: [left, right], mic: 0 };
}
function robotStep(now, dt, t) {
  if (!robot.ready) return;
  const fresh = netLive(now) && NET.snaps.length > 0; live.msg = fresh ? netPose(now) : live.msg;
  live.w = clamp(live.w + (fresh ? dt * 3 : -dt * 1.5), 0, 1);
  const idle = idleFrame(t);
  let pose = idle;
  if (live.w > 0 && live.msg) {
    const lv = liveFrame(live.msg);
    // the owner's moves lead; the idle head nod rides on top at 30 %, hands are the owner's whenever they're tracked
    const nodQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08 * Math.pow(1 - beat.phase, 3), 0, 0));
    const head = { p: idle.head.p.clone().lerp(lv.head.p, live.w), q: idle.head.q.clone().slerp(lv.head.q.clone().multiply(nodQ), live.w) };
    pose = { head, hands: [live.w > 0.5 && lv.hands[0] ? lv.hands[0] : idle.hands[0], live.w > 0.5 && lv.hands[1] ? lv.hands[1] : idle.hands[1]], mic: lv.mic };
  }
  pose.dt = dt;
  try { robot.update(pose); } catch (e) { if (!robot._warned) { robot._warned = true; console.warn(e); } }
}

// ---------------------------------------------------------------- frame loop
let last = performance.now(), T = 0, promoT = 0, capUntil = 0, netShown = '';
function netStatus(now) {   // the pill top right: LIVE with the round trip, or what the link is doing
  if (!NET.relay || !NET.room) return;   // #674 no room (dirrodj.club/gram opened on its own): no pill, the page runs standalone
  const s = netLive(now) ? `\u25cf LIVE ${Math.round(NET.rtt)} ms` : NET.state === 'open' ? '\u25cb WAITING FOR THE DJ' : '\u25cb CONNECTING';
  if (s === netShown) return; netShown = s; const el = $('net'); el.textContent = s; el.classList.remove('hide'); el.classList.toggle('on', netLive(now));
}
// #439 the wall visuals on this phone: the Quest's show clock (its time less the clock offset) and its beat count
const FOLLOW_FRAMES = new Set(['clips', 'cam', 'live', 'solo', 'decks', 'screen', 'vmat']);
let wfx = null, wfxTex = null;
function wallFx(now, q) {
  if (!wfx) { wfx = new WallFx(); wfxTex = new THREE.CanvasTexture(wfx.canvas); wfxTex.colorSpace = THREE.SRGBColorSpace; }
  const qn = now - (NET.cd || 0), iv = beatIv(), lv = NET.b && iv && now - NET.anchor < 4000;
  const bp = lv ? NET.bn + (now - NET.anchor) / iv : qn / 500, L = q.lp ? NET.imgs.get(q.lp) : null;
  const mode = q.m === 'mandel' ? 'mandel' : q.m === 'vdancer' ? 'rings' : q.m === 'meta' ? 'meta' : q.m === 'card' ? 'loop' : q.s === 'loop' && L ? 'loop' : 'dancer';   // #446 card: a GIF   // #442
  const SK = q.m === 'meta' && q.mp && q.mp.skyOn && q.mp.skyId ? NET.imgs.get(q.mp.skyId) : null, mp = q.mp && q.mp.skyOn && !SK ? { ...q.mp, skyOn: false } : q.mp;   // #762 BOUNCE BALLS' SKY
  if (wfx.frame({ mode, t: qn - (q.t0 || 0), bp, kick: beat.kick, sky: SK && SK.image, loop: L && L.image, lt: qn - (q.lt0 || 0), rp: q.rp, mp, px: q.px, lw: LOOP.w, lh: LOOP.h, ln: q.m === 'card' ? q.ln : 0, lfps: q.m === 'card' ? q.lf : 0, fwd: q.m === 'card' })) wfxTex.needsUpdate = true;
  return wfxTex;
}
const _cq = new THREE.Quaternion();
function frame() {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; T += dt;
  lobbyTick(now);   // #876
  if (NET.relay && !NET.ws && now >= NET.retryT) netConnect();
  if (NET.ws && NET.ws.readyState === 1 && now - (NET.pingT || 0) > 3000) { NET.pingT = now; NET.ws.send(JSON.stringify({ k: 'ping', c: now })); }
  netStatus(now);
  beatStep(now, dt);
  camQuat(_cq); camera.quaternion.copy(_cq); camera.updateMatrixWorld();
  // LED wall: fractal, a promo card for 6 s every 24 s, NOW SPINNING band 10 s in every 30 s
  promoT += dt; const pc = promoT % 24, cc = T % 30;
  const wu = wallMat.uniforms; wu.uT.value = T; wu.uKick.value = beat.kick;
  {   // #434 what the wall shows: the tablet's WALL choice while live (AUTO otherwise), and its LED grid
    const Wc = netLive(now) && liveCfg.wall ? liveCfg.wall : null, src = Wc ? Wc.src : 'auto', q = Wc && Wc.q;
    const pic = liveCfg.img && netLive(now) ? NET.imgs.get(liveCfg.img) : null, tv = NET.tv && now - NET.tvAt < 3000 ? NET.tv : null, auto = pic || (pc > 18 ? promoTex : null);
    let tgt;
    if (src === 'follow') {   // #439 the Quest's LED wall: MANDEL / RETRO-SCENE drawn here, a picture, or the wall's frames; OFF = AUTO
      const m = q ? q.m : 'off';
      tgt = m === 'mandel' || m === 'retro' || m === 'vdancer' || m === 'meta' || m === 'card' ? wallFx(now, q) : m === 'pics' ? pic : FOLLOW_FRAMES.has(m) ? tv : auto;
    } else tgt = src === 'fractal' ? null : src === 'pictures' ? pic : src === 'tv' ? tv : auto;
    if (tgt) wu.uImg.value = tgt;
    wu.uMix.value += ((tgt ? 1 : 0) - wu.uMix.value) * Math.min(1, dt * 3);
    const cols = q && q.m === 'mandel' ? 160 : Wc ? Wc.cols : 160; wu.uGridOn.value = cols > 0 ? 1 : 0; if (cols > 0) wu.uGrid.value.set(cols, Math.round(cols * 9 / 16));
    wu.uFill.value = Wc ? Wc.fill : 0.78; wu.uGlow.value = Wc ? Wc.glow : 1;
  }
  wu.uCap.value += ((cc < 10 || T < capUntil ? 1 : 0) - wu.uCap.value) * Math.min(1, dt * 4);
  scrMat.uniforms.uT.value = T; scrMat.uniforms.uKick.value = beat.kick; scrMat.uniforms.uOff.value = (T * 0.07) % 1;
  for (const d of decks) if (d.userData.platter) d.userData.platter.rotation.y -= dt * (33.333 / 60) * Math.PI * 2;
  hpStep(now);   // #676
  if (stage.visible) {
    robotStep(now, dt, T);
    holoStep(now);   // #575
    netLaser(now); laser.tick(dt, beat, camera.getWorldPosition(_t));
    if (liveCfg.sky && liveCfg.sky.pano && PSK.pic) phoneSkyMesh.visible = true;
    { const h = BCN.fix ? null : djHead(); PSK.root.position.set(h ? h.x : 0, 0, h ? h.z : 0); }   // AIM: the stage origin is the DJ
    if (phoneSkyMesh.visible && (phoneSky.active || PSK.pic)) {
      phoneSkyMesh.position.copy(stage.position);
      phoneSkyMesh.quaternion.copy(stage.quaternion).multiply(_flipY).multiply(_skyQ.setFromAxisAngle(_t.set(0, 1, 0), PSK.yaw));   // the Quest's rig frame + the dome's turn
      phoneSkyMat.uniforms.uAlpha.value = bgMat.uniforms.uOn.value > 0.5 ? 0 : 0.96;   // #875 over the camera: only through WINDOW frames (was a faint overlay)
      { const U = phoneSkyMat.uniforms; if (U.uFade.value < 1) U.uFade.value = Math.min(1, U.uFade.value + dt / 1.5); }
      const nP = portalFrames.length;
      phoneSkyMat.uniforms.pN.value = nP;
      for (let i = 0; i < nP; i++) {
        const pf = portalFrames[i];
        pf.updateWorldMatrix(true, false);
        phoneSkyMat.uniforms.pInv.value[i].copy(pf.matrixWorld).invert();
        phoneSkyMat.uniforms.pHalf.value[i].set(pf.userData.hx, pf.userData.hy);
        phoneSkyMat.uniforms.pR.value[i].set(pf.userData.rt, pf.userData.rb);
      }
      if (phoneSky.active) phoneSky.tick(dt, { bpm: S.bpm || 124, bassPulse: beat.kick || 0, camH: 1.5, visible: true });
    }
  }
  renderer.clear(); renderer.render(bgScene, bgCam); renderer.clearDepth(); renderer.render(scene, camera);
  if (people.on && people.mask.seg && src && src.el) {   // #428
    people.mask.step(src.el, now, { low: S.night > 0 });   // #466
    if (people.mask.tex) {
      const fb = peopleFb(); renderer.copyFramebufferToTexture(fb);
      ovMat.uniforms.uFb.value = fb; ovMat.uniforms.uVid.value = src.tex; ovMat.uniforms.uMask.value = people.mask.tex;
      {   // #439 people FX
        const u = ovMat.uniforms, pm = people.mask, K = bgMat.uniforms.uK.value;
        u.uMode.value = people.fx; u.uT.value = T; u.uKick.value = beat.kick; u.uBeat.value = beat.count + beat.phase; u.uBar.value = Math.floor(beat.count / 4);
        u.uTrail.value = pm.ttex; u.uMpx.value.set(1 / (pm.w || 256), 1 / (pm.h || 256)); u.uAsp.value = canvas.clientWidth / Math.max(1, canvas.clientHeight);
        u.uCen.value.set(0.5 + (pm.cx - 0.5) / K.x, 0.5 + (0.5 - pm.cy) / K.y);
      }
      if (people.fx === 5) {   // #448 the wall flat into wallRT (its shader and uniforms are wallMat's)
        if (!wallFlat.userData.set) { wallFlat.userData.set = 1; wallFlat.uniforms = wallMat.uniforms; wallFlat.fragmentShader = wallMat.fragmentShader; wallFlat.needsUpdate = true; }
        renderer.setRenderTarget(wallRT); renderer.clear(); renderer.render(wallScene, bgCam); renderer.setRenderTarget(null);
        ovMat.uniforms.uWall.value = wallRT.texture;
      }
      renderer.render(ovScene, bgCam);
    }
  }
  if (globalThis.cxSnap) { const f = globalThis.cxSnap; globalThis.cxSnap = null; f(); }   // #524 STAR photo: read the canvas in the frame it was drawn
}

// ---------------------------------------------------------------- UI
let toastT = 0;
function toast(s) { const t = $('toast'); t.textContent = s; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; }, 1800); }
const show = (id, on) => { $(id).classList.toggle('hide', !on); if (on && (id === 'aimMenu' || id === 'panel' || id === 'sms' || id === 'star' || id === 'ask')) overBar(); };
// #438 the boxes over the button bar sit above its real height (it wraps onto two rows on a phone)
function overBar() { const h = $('bar').offsetHeight || 50; for (const id of ['aimMenu', 'panel', 'sms', 'star', 'ask']) $(id).style.bottom = `calc(env(safe-area-inset-bottom) + ${h + 28}px)`; }
window.addEventListener('resize', () => overBar());
const DRAG_HINT = 'Drag DirroDJ or the screen down / up: nearer / farther';
function placedHint() { const h = $('hint'); h.textContent = DRAG_HINT; show('hint', true); setTimeout(() => { if (h.textContent === DRAG_HINT) show('hint', false); }, 6000); }
function aim() {
  BCN.fix = null; BCN.step = 0;   // #438 a plain AIM ends a beacon placement
  aimF = V(0, 0, -1).applyQuaternion(camQuat(new THREE.Quaternion()));
  if (selfie) aimF.negate();   // aimed with the front camera: the booth is behind the phone's screen side
  place(); show('aim', false); placedHint();
}
const ROWS = [
  ['dist', 'DISTANCE', 1, 25, 0.5, v => v.toFixed(1) + ' m'],
  ['lift', 'STAGE HEIGHT', -2, 2, 0.1, v => (v >= 0 ? '+' : '') + v.toFixed(1) + ' m'],
  ['robotX', 'DIRRODJ LEFT / RIGHT', -5, 5, 0.25, v => v.toFixed(2) + ' m'],
  ['robotZ', 'DIRRODJ BACK / FRONT', -2, 2, 0.25, v => v.toFixed(2) + ' m'],
  ['fov', 'CAMERA ANGLE', 40, 100, 1, v => v.toFixed(0) + '°'],
  ['bpm', 'BPM', 60, 180, 1, v => v.toFixed(0)],
  ['exp', 'EXPOSURE', -2, 1, 0.25, v => (v > 0 ? '+' : '') + v.toFixed(2) + ' EV'],   // #449
  ['night', 'LOW LIGHT', 0, 2, 1, v => ['OFF', 'ON', 'MAX'][v] || 'ON'],   // #466
  ['club', 'CLUB LIGHT', 0, 1, 1, v => v ? 'ON' : 'OFF'],   // #677 the Holodancer takes the club's light from the camera picture
];
function buildPanel() {
  const p = $('panel'); p.innerHTML = '';
  for (const [k, lab, a, b, st, fmt] of ROWS) {
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<span class="lab">${lab}</span><button>−</button><span class="val"></span><button>+</button>`;
    const val = r.querySelector('.val'), upd = () => { val.textContent = fmt(S[k]); };
    const [m, pl] = r.querySelectorAll('button');
    const step = d => { S[k] = clamp(Math.round((S[k] + d * st) / st) * st, a, b); upd(); save(); if (k === 'fov') resize(); else if (k === 'exp') applyExposure(); else if (k === 'night') applyNight(); else if (k === 'club') { /* hpStep reads it */ } else place(); };
    m.onclick = () => step(-1); pl.onclick = () => step(1); upd(); p.appendChild(r);
  }
  if (!DEV) return;
  for (const [k, lab, fn] of [['scroll', 'SCROLLER', drawScroller], ['np', 'NOW SPINNING', drawCaption]]) {   // #451 test fields, ?dev=1 only
    const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = `<span class="lab">${lab}</span><input type="text">`;
    const inp = r.querySelector('input'); inp.value = S[k];
    inp.onchange = () => { S[k] = inp.value || DEF[k]; save(); fn(); };
    p.appendChild(r);
  }
}
// #438 AIM opens a choice: AIM (the ring on the centre DJ, as before) or AIM WITH BEACON (DirroBeacon venues only)
function aimMenu(on) { show('aimMenu', on); if (on) { show('panel', false); show('sms', false); $('mBcn').classList.toggle('off', !roomPts()); } }   // #876
$('bAim').onclick = () => aimMenu($('aimMenu').classList.contains('hide'));
$('mAim').onclick = () => { aimMenu(false); BCN.step = 0; $('hint').textContent = 'Point the ring at the centre DJ, then tap'; show('aim', true); show('hint', true); aimF = null; BCN.fix = null; stage.visible = false; };
let BCN_HINT = [];
$('mBcn').onclick = () => {   // #876 AIM WITH ROOM (was AIM WITH BEACON)
  const R0 = roomPts(); if (!R0) { toast("The DJ hasn't scanned this room yet: use AIM"); return; }
  if (selfie) { toast('Switch to the back camera to aim at the room'); return; }
  const w = R0.corners ? 'ceiling corner' : 'marked point';
  BCN_HINT = ['', `Put the ring on the ${w} LEFT of the DJ, then tap`, 'Now on the DJ in the headset (the head), then tap', `Now the ${w} RIGHT of the DJ, then tap`];
  aimMenu(false); BCN.step = 1; BCN.dirs = []; BCN.pts = []; BCN.head = null; $('hint').textContent = BCN_HINT[1]; show('aim', true); show('hint', true);
};
function ringTap() {
  if (HP.picking) { hpPlace(); return; }   // #676
  if (BCN.step) {
    if (!roomPts()) { BCN.step = 0; toast('The room scan is gone: use AIM'); return; }
    BCN.dirs.push(V(0, 0, -1).applyQuaternion(camQuat(new THREE.Quaternion())));
    if (BCN.step === 2) BCN.head = djHead();
    if (BCN.step < 3) { BCN.step++; $('hint').textContent = BCN_HINT[BCN.step]; return; }
    BCN.step = 0;
    const fix = roomSolve(BCN.dirs, BCN.head || djHead());
    if (!fix) { toast('Those taps were all on one spot: try again'); BCN.step = 1; BCN.dirs = []; BCN.pts = []; $('hint').textContent = BCN_HINT[1]; return; }
    BCN.fix = fix; aimF = null; place(); show('aim', false); placedHint();
    toast(`Placed from the room: ${fix.dist.toFixed(1)} m from the stage`); return;
  }
  aim();
}
$('aim').onclick = ringTap;
$('bSet').onclick = () => { show('sms', false); const p = $('panel'); if (p.classList.contains('hide')) buildPanel(); p.classList.toggle('hide'); overBar(); aimMenu(false); };
$('bFlip').onclick = async () => {
  if (!stream) { toast('No camera on this device'); return; }
  selfie = !selfie; document.body.classList.toggle('selfie', selfie); $('bFlip').textContent = selfie ? 'BACK CAM' : 'SELFIE';
  try { await startCamera(selfie); resize(); } catch (e) { toast(e.message); }
  if (selfie && !people.on) setPeople(true);   // a selfie wants the show behind you
};
$('bPeople').onclick = () => setPeople(!people.on);
$('bPfx').onclick = async () => {   // #439
  people.fx = (people.fx + 1) % PFX.length; $('bPfx').textContent = people.fx ? 'FX\u207a\u207a: ' + PFX[people.fx] : 'FX\u207a\u207a';
  if (people.fx && !people.on) await setPeople(true);
  if (people.fx) toast(['', 'Your friend in op-art rings', 'Neon outline on the kick', 'Echo trails of every move', 'Hologram', 'A window onto the CYCLOWALL', 'Drawn in LED cells'][people.fx]);
};
// #437 RECORD: what is on screen (camera picture, the show, the people cutout; never the buttons) plus the phone's
// microphone (the club sound), up to 45 s (#512, was 30), saved straight to the phone. MP4 where the phone can make it (iPhone,
// newer Android Chrome), else WebM. No watermark (owner: the scene carries the branding).
const rec = { on: false, mr: null, chunks: [], t0: 0, mic: null, timer: 0, vs: null, ms: 0, tapT: 0 };
const REC_MAX = 45;   // #512 seconds
// #512 Chrome writes WebM without a duration (it is a live format), and Android galleries then guess a length, often the
// recorder's maximum: a 10 s clip showed as 30 s on the phone, fine on the PC. Before saving, the real duration (ms) is written into
// the file's Segment > Info (Duration, float64), replacing one if there is any. MP4 files are left as they are.
async function webmDuration(blob, ms) {
  try {
    const b = new Uint8Array(await blob.arrayBuffer());
    const idAt = p => { const f = b[p]; const n = f >= 0x80 ? 1 : f >= 0x40 ? 2 : f >= 0x20 ? 3 : 4; let v = 0; for (let i = 0; i < n; i++) v = v * 256 + b[p + i]; return [v, n]; };
    const szAt = p => { const f = b[p]; let n = 1; while (n <= 8 && !(f & (0x80 >> (n - 1)))) n++; let v = f & (0xff >> n), unk = v === (0xff >> n); for (let i = 1; i < n; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) unk = false; } return [v, n, unk]; };
    let p = 0; const [h, hn] = idAt(p); if (h !== 0x1A45DFA3) return blob;
    const [hs, hsn] = szAt(p + hn); p += hn + hsn + hs;
    const [sg, sgn] = idAt(p); if (sg !== 0x18538067) return blob;
    const [ss, ssn, sunk] = szAt(p + sgn); p += sgn + ssn; const segEnd = sunk ? b.length : p + ss;
    while (p < segEnd) {
      const [id, idn] = idAt(p), [sz, szn, unk] = szAt(p + idn), d0 = p + idn + szn;
      if (unk) return blob;
      if (id === 0x1549A966) {   // Info
        let q = d0, scale = 1e6, durAt = -1, durLen = 0;
        while (q < d0 + sz) { const [cid, cn] = idAt(q), [cs, csn] = szAt(q + cn), cd = q + cn + csn; if (cid === 0x2AD7B1) { let v = 0; for (let i = 0; i < cs; i++) v = v * 256 + b[cd + i]; scale = v || 1e6; } if (cid === 0x4489) { durAt = cd; durLen = cs; } q = cd + cs; }
        const val = ms * 1e6 / scale;
        if (durAt >= 0) { const dv = new DataView(b.buffer, durAt, durLen); if (durLen === 8) dv.setFloat64(0, val); else dv.setFloat32(0, val); return new Blob([b], { type: blob.type }); }
        const el = new Uint8Array(11); el[0] = 0x44; el[1] = 0x89; el[2] = 0x88; new DataView(el.buffer).setFloat64(3, val);
        const ns = sz + 11, size = new Uint8Array(8); size[0] = 0x01; let v = ns; for (let i = 7; i >= 1; i--) { size[i] = v % 256; v = Math.floor(v / 256); }
        return new Blob([b.subarray(0, p + idn), size, b.subarray(d0, d0 + sz), el, b.subarray(d0 + sz)], { type: blob.type });
      }
      if (id === 0x1F43B675) return blob;   // reached the clusters without an Info
      p = d0 + sz;
    }
  } catch (e) {}
  return blob;
}
function recMime() {
  if (!window.MediaRecorder) return '';
  for (const m of ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
  return '';
}
async function recStart() {
  if (!window.MediaRecorder || !canvas.captureStream) { toast('Recording is not supported in this browser'); return; }
  if (rec.mic === null) { try { rec.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) { rec.mic = false; toast('No microphone: recording without sound'); } }
  const vs = rec.vs = canvas.captureStream(30), tracks = [...vs.getVideoTracks()]; if (rec.mic) tracks.push(...rec.mic.getAudioTracks());
  const mime = recMime(); let mr;
  try { mr = new MediaRecorder(new MediaStream(tracks), mime ? { mimeType: mime, videoBitsPerSecond: 6e6 } : { videoBitsPerSecond: 6e6 }); } catch (e) { for (const t of vs.getTracks()) t.stop(); toast('Could not start recording'); return; }
  rec.chunks = []; mr.ondataavailable = e => { if (e.data && e.data.size) rec.chunks.push(e.data); };
  mr.onstop = () => recSave(mr.mimeType || mime);
  mr.start(1000); rec.mr = mr; rec.on = true; rec.t0 = performance.now();
  $('bRec').classList.add('recOn'); recTick(); rec.timer = setInterval(recTick, 250);
}
function recTick() { const s = (performance.now() - rec.t0) / 1000; $('bRec').textContent = `\u25a0 ${Math.floor(s)} / ${REC_MAX} s`; if (s >= REC_MAX) recStop(); }
function recStop() {
  if (!rec.on) return; rec.on = false; clearInterval(rec.timer); rec.ms = performance.now() - rec.t0;
  try { rec.mr.stop(); } catch (e) {}
  $('bRec').classList.remove('recOn'); $('bRec').textContent = '\u25cf REC';
}
async function recSave(type) {
  if (rec.vs) { for (const t of rec.vs.getTracks()) t.stop(); rec.vs = null; }   // the microphone stays open for the next clip
  let blob = new Blob(rec.chunks, { type: (type || 'video/webm').split(';')[0] }); rec.chunks = [];
  if (!blob.size) { toast('Nothing recorded'); return; }
  if (/webm/.test(blob.type)) blob = await webmDuration(blob, rec.ms);   // #512
  const ext = /mp4/.test(blob.type) ? 'mp4' : 'webm', d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `dirrogram-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext}`;
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
  toast(`Saved ${name} (${Math.round(rec.ms / 1000)} s, ${(blob.size / 1048576).toFixed(1)} MB)`);
}
$('bRec').onclick = () => { const t = performance.now(); if (t - rec.tapT < 700) return; rec.tapT = t; if (rec.on) recStop(); else if (!rec.mr || rec.mr.state === 'inactive') recStart(); };   // #512 a double tap must not stop and start a new clip
document.addEventListener('visibilitychange', () => { if (document.hidden) recStop(); });   // the phone locked or switched app: keep what was filmed
// #435 HoloSMS: up to 140 characters to the DJ's tablet; the DJ decides what reaches the hologram scroller
$('bSms').onclick = () => { show('panel', false); const box = $('sms'), on = box.classList.contains('hide'); show('sms', on); if (on) setTimeout(() => $('smsIn').focus(), 50); };
$('smsCancel').onclick = () => show('sms', false);
$('smsIn').oninput = () => { $('smsN').textContent = `${[...$('smsIn').value].length} / 140`; };
$('smsSend').onclick = () => {
  const t = $('smsIn').value.replace(/\s+/g, ' ').trim().slice(0, 140); if (!t) return;
  if (!NET.ws || NET.ws.readyState !== 1 || !netLive(performance.now())) { toast('Not connected to the DJ right now'); return; }
  NET.ws.send(JSON.stringify({ k: 'sms', t })); $('smsIn').value = ''; $('smsN').textContent = '0 / 140'; show('sms', false);
};
// tapping anywhere while the ring shows = AIM
canvas.addEventListener('click', () => { if (!$('aim').classList.contains('hide') && (BCN.step || !aimF || HP.picking)) ringTap(); });

$('go').onclick = async () => {
  $('err').textContent = '';
  try {   // iPhone: motion access only after a tap, asked here
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') toast('Motion access refused: drag to look around');
    }
  } catch (e) { /* desktop */ }
  try {
    if (Q.has('demo')) await startDemo(); else await startCamera(false);
  } catch (e) {
    $('err').textContent = (e && e.name === 'NotAllowedError') ? 'Camera access was refused. Allow it in the browser settings and try again.' : (e.message || String(e));
    try { await startDemo(); } catch (e2) { return; }
  }
  show('start', false); show('bar', true); aimMenu(true);   // #438 start with the AIM choice
  resize();
  if (Q.has('demo')) { aimF = V(0, 0, -1); place(); aimMenu(false); }   // PC: placed straight ahead
};

// ---------------------------------------------------------------- start
drawCaption(); drawPromo(); drawScroller(); resize();
buildBooth().then(() => robotReady).then(() => { window.__dirroReady = true; });
renderer.setAnimationLoop(frame);
window.dirro = { roomPts, roomSolve, roomOcc, lobby: () => LOBBY, lobbyList, lobbyJoin, lobbyTick, netMsg, PSK, portalFrames, syncPortalFrames, domePicIn, phoneSkyMesh, phoneSkyMat, HD, holoCfg, /* #575 */ get wfx() { return wfx; }, wallFx, /* #439 */ BCN, bcnSolve, bcnStage, liveCfg, rec, recStart, recStop, NET, people, setPeople, S, stage, booth, robot, laser, camera, scene, renderer, place, feedPose, live, beat, wall, scroller, set aim(v) { aimF = v; place(); }, get yaw() { return yaw; }, set yaw(v) { yaw = v; }, set pitch(v) { pitch = v; } };

// ---------------------------------------------------------------- #524 ⭐ in DirroComics (STAR IN IT)
// The guest makes a card (photo from this view, comic name, genre, up to two lines of their own), confirms age and the terms,
// and the relay logs the opt-in (hash chain) before the DJ's DirroVJ gets the card. Any line written for them comes back here
// as YES / NO (logged too); MY CONSENTS shows this phone's records and WITHDRAW.
const STAR_DEV = (() => { try { let d = localStorage.getItem('vire.dirro.dev'); if (!d) { d = 'd' + [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(36).padStart(2, '0')).join(''); localStorage.setItem('vire.dirro.dev', d); } return d; } catch (e) { return 'd' + Math.random().toString(36).slice(2, 14) + Date.now().toString(36); } })();
const TERMS = 'This event is recorded and may be sent to streaming platforms and Instagram. Patrons and Stars grant usage rights to reproduce the content featuring them on club screen, streams, and DirroComics and its reprints in media';   // #525 owner's wording, also shown on the start screen (general terms)
const STAR_K = new Set(['starok', 'starx', 'ask', 'ansok', 'ansx', 'wdok', 'mine']);
let stImg = '', askQ = [], askCur = null, termsVer = 'T2';
(async () => { try { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(TERMS))); termsVer = 'T2-' + [...b.slice(0, 8)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) {} })();
$('stTerms').textContent = TERMS; { const gt = document.getElementById('gTerms'); if (gt) gt.textContent = TERMS; }   // #525 general terms on the start screen
const rcpt = r => { try { const l = JSON.parse(localStorage.getItem('vire.dirro.rcpt') || '[]'); l.push(r); localStorage.setItem('vire.dirro.rcpt', JSON.stringify(l.slice(-100))); } catch (e) {} };
const netOpen = () => NET.ws && NET.ws.readyState === 1;
$('bStar').onclick = () => { show('panel', false); show('sms', false); const on = $('star').classList.contains('hide'); show('star', on); if (on) $('stList').classList.add('hide'); };
$('stCancel').onclick = () => show('star', false);
$('stSnap').onclick = () => {   // the next drawn frame of this view (camera + show + PEOPLE / FX), 480 px wide, under ~55 KB
  globalThis.cxSnap = () => {
    const W = 480, H = Math.round(W * canvas.height / canvas.width), c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(canvas, 0, 0, W, H);
    let q = 0.75, d = c.toDataURL('image/jpeg', q); while (d.length > 55000 && q > 0.3) { q -= 0.1; d = c.toDataURL('image/jpeg', q); }
    stImg = d; $('stPic').src = d;
  };
};
$('stSend').onclick = () => {
  const name = $('stName').value.replace(/\s+/g, ' ').trim().slice(0, 24), lines = [$('stL1').value, $('stL2').value].map(l => l.replace(/\s+/g, ' ').trim().slice(0, 100)).filter(Boolean);
  if (!stImg) { toast('TAKE PHOTO first'); return; } if (!name) { toast('Give yourself a comic name'); return; }
  if (!$('stAge').checked) { toast('Only for people 18 or older'); return; } if (!$('stOk').checked) { toast('Tick the terms to join'); return; }
  if (!netOpen()) { toast('Not connected to the show yet'); return; }
  if (Date.now() < stLock) { toast('Next photo in ' + lockTxt()); return; }
  const table = $('stTable').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  try { localStorage.setItem('vire.dirro.star', JSON.stringify({ name, genre: $('stGenre').value, table })); } catch (e) {}
  NET.ws.send(JSON.stringify({ k: 'star', dev: STAR_DEV, name, genre: $('stGenre').value, lines, img: stImg, terms: termsVer, age: true, table })); toast('Sending your photo…');
};
// #767 every photo is a new opt-in; one every 5 minutes (the relay keeps the time per device too). Name, genre and table code remembered.
let stLock = 0; try { stLock = +localStorage.getItem('vire.dirro.starLock') || 0; } catch (e) {}
const lockTxt = () => { const s = Math.max(0, Math.ceil((stLock - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const setLock = s => { stLock = Date.now() + s * 1000; try { localStorage.setItem('vire.dirro.starLock', String(stLock)); } catch (e) {} };
const stOkBtn = () => { const b = $('stSend'), ok = $('stAge').checked && $('stOk').checked, lk = Date.now() < stLock;
  b.textContent = lk ? 'NEXT PHOTO IN ' + lockTxt() : "I'M IN · SEND"; b.disabled = lk || !ok; b.style.opacity = lk || !ok ? 0.45 : 1; };
$('stAge').onchange = $('stOk').onchange = stOkBtn; setInterval(stOkBtn, 1000); stOkBtn();
try { const p = JSON.parse(localStorage.getItem('vire.dirro.star') || 'null'); if (p) { if (p.name) $('stName').value = p.name; if (p.genre) $('stGenre').value = p.genre; if (p.table) $('stTable').value = p.table; } } catch (e) {}
$('stMine').onclick = () => { if (!netOpen()) { toast('Not connected to the show yet'); return; } NET.ws.send(JSON.stringify({ k: 'mine', dev: STAR_DEV })); };
function nextAsk() { if (askCur || !askQ.length) return; askCur = askQ.shift(); $('askWho').textContent = askCur.who || 'you'; $('askText').textContent = askCur.text; show('star', false); show('ask', true); }
function answer(yes) { if (!askCur) return; if (netOpen()) NET.ws.send(JSON.stringify({ k: 'ans', dev: STAR_DEV, ask: askCur.ask, yes })); else toast('Not connected: answer again when you are back'); askCur = null; show('ask', false); setTimeout(nextAsk, 300); }
$('askYes').onclick = () => answer(true); $('askNo').onclick = () => answer(false);
const fmtT = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
function starMsg(m) {
  if (m.k === 'starok') { rcpt({ type: 'OPT_IN', cid: m.cid, at: m.at, name: m.name }); setLock(m.wait || 300); stImg = ''; $('stPic').src = ''; stOkBtn(); toast(`Photo in, ${m.name}! Receipt ${m.cid}`); show('star', false); return; }
  if (m.k === 'starx' || m.k === 'ansx') { if (m.wait) { setLock(m.wait); stOkBtn(); } toast(m.e || 'Not sent'); return; }
  if (m.k === 'ask') { if (!askQ.some(a => a.ask === m.ask) && (!askCur || askCur.ask !== m.ask)) askQ.push(m); nextAsk(); return; }
  if (m.k === 'ansok') { rcpt({ type: m.yes ? 'LINE_YES' : 'LINE_NO', cid: m.cid, at: m.at, text: m.text }); toast((m.yes ? 'YES sent' : 'NO sent') + `, receipt ${m.cid}`); return; }
  if (m.k === 'wdok') { rcpt({ type: 'WITHDRAW', cid: m.cid, at: m.at }); toast(`Withdrawn, receipt ${m.cid}. Your panels come out of future reprints.`); $('stList').classList.add('hide'); return; }
  if (m.k === 'mine') {
    const L = $('stList'), esc = s => String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    const wd = m.items.some(i => i.type === 'WITHDRAW') && !m.items.slice(m.items.findIndex(i => i.type === 'WITHDRAW')).some(i => i.type === 'OPT_IN');
    L.innerHTML = (m.items.length ? m.items.map(i => `<div class="it"><b>${{ OPT_IN: 'Joined the cast', LINE_YES: 'YES', LINE_NO: 'NO', WITHDRAW: 'Withdrawn' }[i.type] || i.type}</b> ${fmtT(i.at)}${i.name ? ' · ' + esc(i.name) : ''}${i.text ? '<br>“' + esc(i.text) + '”' : ''}<br><span class="c">receipt ${i.cid}</span></div>`).join('')
      : '<div class="it">Nothing yet from this phone.</div>') + (m.items.length && !wd ? '<div class="smsRow"><span></span><button class="btn ghost" id="stWd">WITHDRAW</button></div>' : '');
    L.classList.remove('hide');
    const b = $('stWd'); if (b) b.onclick = () => { if (confirm('Withdraw from DirroComics? Your panels come out of future reprints and the archive.') && netOpen()) NET.ws.send(JSON.stringify({ k: 'wd', dev: STAR_DEV })); };
  }
}

