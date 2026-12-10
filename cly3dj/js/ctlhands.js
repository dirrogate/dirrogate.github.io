// #276 (owner): in controller mode the 3D hands are shown holding the controllers. The generic hand model (the same
// one used for tracked hands) is posed here from fixed grip angles, fixed to the controller's grip space; the trigger
// curls the index finger, the grip button the middle / ring / pinky, touching the thumbstick or buttons lowers the thumb.
// The model's bones are flat (all children of the armature) in WebXR joint convention: -Z along the bone toward the
// fingertip, +Y out of the back of the hand, so a finger curls by turning each joint about its own X axis.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const CH = f => [`${f}-metacarpal`, `${f}-phalanx-proximal`, `${f}-phalanx-intermediate`, `${f}-phalanx-distal`, `${f}-tip`];
const THUMB = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'];
const D = Math.PI / 180;

// Pose numbers (degrees), open = button released, shut = fully pressed. Tuned on the PC against the Touch Plus model.
export const POSE = {
  index: { open: [18, 22, 12], shut: [45, 60, 35], rest: [18, 22, 12] },   // #418 shut = full trigger squeeze   // #416 rest straight again (pointing at the ball); #295 had it curled into the palm [60, 80, 45]
  gloveSoft: 0.45,
  gloveO: { thumb: 1, swing: 0.2, roll: 0.2, index: 0.8 },   // #302 glove O: thumb turn 20 %, index curl 80 % (PC: glove tips 11 mm apart, was 33 mm with the thumb under the index)   // #301 glove mode: relaxed curls at 45 % (pressing the grip still closes the fist fully)      // on the trigger; rest = curled when not pressed (#295)
  rest: { open: [55, 75, 40], shut: [75, 85, 45] },       // middle / ring / pinky round the handle
  thumb: { open: [8, 10, 10], down: [18, 22, 18], spread: 0 },
  // #280 grip = an O of thumb and index (tips meeting), blended from whatever the trigger / thumb were doing
  // #416 (owner): no O any more. A press is a pointing press: the index curls a little (its tip moves 6 mm, so it stays on the
  // ball) and the thumb comes up beside it. The hand's thumb can't reach a straight index tip while holding the controller
  // (PC search: closest 38 mm); closing the O needed the index curled 47 mm away from the ball, the #293 problem.
  // Old O: { index: [25, 70, 50], thumb: [5, 30, 15], swing: 45, roll: 20 }
  O: { index: [20, 26, 14], thumb: [0, 15, 15], swing: 60, swingAxis: 'z', roll: 40 },
  // #420 (owner): the PINCH the hand closes into once a trigger grab has latched on a knob / fader / pitch / power dial
  // (the hand is then moved so the middle of this pinch sits on the control). Thumb and index tips meet (the #280-#292 O).
  pinch: { index: [25, 70, 50], thumb: [5, 30, 15], swing: 45, roll: 20 },
  // where the hand sits in grip space (right hand; the left is the mirror in X; grip -Z runs along the handle toward
  // the face): back of the hand facing out (+X),
  // the knuckle line along the handle (index at the front by the trigger, pinky toward the back), the middle knuckle at `knuckle`
  // #291 owner's live fit from the tablet (DJ TOOLS > HAND FIT): move (mm, grip space: x out, y up, z back) and turn
  // (deg, about the middle knuckle: rx tips the fingers up / down, ry swings them in / out, rz rolls the hand); mirrored for the left
  adj: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 },
  handle: [0, -0.6, 1], knuckle: [0.056, 0, 0], twist: 0,   // #290 (owner: the 3D hand sat inside the real one) knuckle 3 cm further out (was 0.026); mirrored for the left hand
};

// Quest 3-style translucent Fresnel "ghost outline" hand material (works on any SkinnedMesh).
export function makeGhostHandMat() {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGhN; varying vec3 vGhV;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>')
      .replace('#include <project_vertex>', `
#include <project_vertex>
vec3 _ghN = objectNormal;
#ifdef USE_SKINNING
  mat4 _ghSM = mat4(0.0);
  _ghSM += boneMatX * skinWeight.x; _ghSM += boneMatY * skinWeight.y;
  _ghSM += boneMatZ * skinWeight.z; _ghSM += boneMatW * skinWeight.w;
  _ghN = (bindMatrixInverse * _ghSM * bindMatrix * vec4(_ghN, 0.0)).xyz;
#endif
vGhN = normalize(normalMatrix * _ghN);
vGhV = normalize(-mvPosition.xyz);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGhN; varying vec3 vGhV;')
      .replace('#include <dithering_fragment>', `
float _ndv = clamp(abs(dot(normalize(vGhN), normalize(vGhV))), 0.0, 1.0);
float _fr = pow(1.0 - _ndv, 2.35);
vec3 _rim = mix(vec3(0.42, 0.78, 1.0), vec3(0.95, 0.99, 1.0), smoothstep(0.25, 0.9, _fr));
gl_FragColor = vec4(_rim, clamp(0.07 + 0.88 * _fr, 0.0, 0.94));
#include <dithering_fragment>`);
  };
  m.customProgramCacheKey = () => 'vire-quest-ghost-hand-1';
  return m;
}

const GHOST_DEPTH_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.FrontSide });

// #846 Synchronized 1.5 s holographic wipe uniform for the tattered leather glove (0 = pure HOLOHAND, 1 = full GHOST GLOVE)
const GLOVE_WIPE_U = { uGloveWipe: { value: 1.0 } };
const _wipeHands = new Set();
export function setGloveWipe(v) {
  const c = Math.max(0, Math.min(1, v));
  GLOVE_WIPE_U.uGloveWipe.value = c;
  for (const h of _wipeHands) {
    if (h.ghostGlove) h.ghostGlove.visible = (h.ghostMode === 'ghostglove' || h.ghostMode === 'holohand') && c > 0.002;
  }
}

function patchGloveWipe(mt) {
  if (!mt || mt.userData.vireGloveWipe) return mt;
  mt.userData.vireGloveWipe = true;
  const prev = mt.onBeforeCompile, prevKey = mt.customProgramCacheKey ? mt.customProgramCacheKey.bind(mt) : null;
  mt.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uGloveWipe = GLOVE_WIPE_U.uGloveWipe;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vGwT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGwT = clamp((0.068 - position.y) / 0.125, 0.0, 1.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGloveWipe; varying float vGwT;')
      .replace('#include <dithering_fragment>', `
if (uGloveWipe < 0.999) {
  if (vGwT > uGloveWipe) discard;
  if (uGloveWipe > 0.003) {
    float _gwBand = smoothstep(0.085, 0.0, abs(vGwT - uGloveWipe));
    gl_FragColor.rgb += vec3(0.42, 0.90, 1.0) * _gwBand * 2.4;
  }
}
#include <dithering_fragment>`);
  };
  mt.customProgramCacheKey = () => (prevKey ? prevKey() + '|' : '') + 'vire-glove-wipe-1';
  mt.needsUpdate = true;
  return mt;
}

let _wristBandMat = null;
function makeWristBandMat() {
  if (_wristBandMat) return _wristBandMat;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  const draw = img => {
    g.clearRect(0, 0, 512, 128);
    g.fillStyle = 'rgba(8, 16, 26, 0.80)'; g.fillRect(0, 0, 512, 128);
    // Glowing fiber-optic top & bottom edge rails
    g.fillStyle = '#5ee0ff'; g.fillRect(0, 0, 512, 7); g.fillRect(0, 121, 512, 7);
    g.fillStyle = 'rgba(180, 245, 255, 0.55)'; g.fillRect(0, 7, 512, 3); g.fillRect(0, 118, 512, 3);
    // Two repeats (top of wrist & inner wrist) of [Dirrogate Emblem + DIRRO]
    for (const ox of [20, 276]) {
      if (img) {
        g.save();
        g.shadowColor = '#4cd6ff'; g.shadowBlur = 10;
        g.drawImage(img, ox, 22, 84, 84);
        g.restore();
      }
      g.save();
      g.font = '800 44px system-ui, sans-serif';
      g.fillStyle = '#e8fbff';
      g.shadowColor = '#38c8ff'; g.shadowBlur = 12;
      g.textBaseline = 'middle';
      g.fillText('DIRRO', ox + 94, 66);
      g.restore();
    }
    tex.needsUpdate = true;
  };
  draw(null);
  const im = new Image();
  im.onload = () => draw(im);
  im.src = 'img/dirro_emblem.png';
  _wristBandMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, toneMapped: false, depthWrite: true });
  return _wristBandMat;
}

function makeWristBandMesh() {
  // Open cylinder cuff hugging the wrist bone (-Z toward fingers -> rotate X by 90 deg)
  const geo = new THREE.CylinderGeometry(0.030, 0.033, 0.019, 28, 1, true);
  geo.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(geo, makeWristBandMat());
  m.name = 'DirroWristBand';
  m.position.set(0, 0.002, 0.012);   // sits right at the base of the wrist
  m.frustumCulled = false; m.castShadow = false; m.renderOrder = 3;
  m.visible = false;
  return m;
}
let _ghostCtlMat = null;
export function makeGhostCtlMat() {
  if (_ghostCtlMat) return _ghostCtlMat;
  _ghostCtlMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    toneMapped: false,
    vertexShader: /* glsl */`
      varying vec3 vGcN;
      varying vec3 vGcV;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vGcN = normalize(normalMatrix * normal);
        vGcV = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vGcN;
      varying vec3 vGcV;
      void main() {
        float ndv = clamp(abs(dot(normalize(vGcN), normalize(vGcV))), 0.0, 1.0);
        float fr = pow(1.0 - ndv, 2.25);
        vec3 col = mix(vec3(0.42, 0.78, 1.0), vec3(0.95, 0.99, 1.0), smoothstep(0.22, 0.88, fr));
        gl_FragColor = vec4(col, clamp(0.10 + 0.84 * fr, 0.0, 0.94));
      }
    `,
  });
  return _ghostCtlMat;
}

export function setControllerGhost(ctlRoot, on) {
  if (!ctlRoot) return;
  const gm = on ? makeGhostCtlMat() : null;
  ctlRoot.traverse(o => {
    if (!o.isMesh || o.userData._isGhostDepth) return;
    if (on) {
      if (!o.userData._origCtlMat) o.userData._origCtlMat = o.material;
      if (o.material !== gm) { o.material = gm; o.renderOrder = 2; }
      if (!o.userData._ghostDepth && o.parent) {
        const dp = new THREE.Mesh(o.geometry, GHOST_DEPTH_MAT);
        dp.userData._isGhostDepth = true; dp.frustumCulled = false; dp.castShadow = false; dp.renderOrder = 1001;   /* #991 depth pre-pass after the dome (1000): it used to punch a hand-shaped hole in the dome, so the see-through hand showed black behind it */
        dp.matrixAutoUpdate = true; o.add(dp); o.userData._ghostDepth = dp;
      }
      if (o.userData._ghostDepth) o.userData._ghostDepth.visible = true;
    } else {
      if (o.userData._origCtlMat) { o.material = o.userData._origCtlMat; o.renderOrder = 0; }
      if (o.userData._ghostDepth) o.userData._ghostDepth.visible = false;
    }
  });
}

export function createControllerHand(handed, url, material) {
  const root = new THREE.Group(); root.name = 'ctlHand-' + handed;
  const holder = new THREE.Group(); root.add(holder);
  const h = { handed, root, holder, ready: false, bones: {}, bind: {}, t: 0, g: 0, th: 0, cur: '', skinMat: material, handMesh: null, ghostOn: false, ghostMode: null, ghostDepth: null, ghostMat: null, ghostGlove: null, ghostGloveLoading: false, wristBand: null };
  _wipeHands.add(h);
  const applyGhost = () => {
    if (!h.handMesh) return;
    const mode = h.ghostMode;
    const on = mode === 'ghostglove' || mode === 'holohand';
    h.ghostOn = on;
    if (h.wristBand) h.wristBand.visible = on;
    if (on) {
      if (!h.ghostMat) h.ghostMat = makeGhostHandMat();
      if (!h.ghostDepth) {
        const dp = new THREE.SkinnedMesh(h.handMesh.geometry, GHOST_DEPTH_MAT);
        dp.bind(h.handMesh.skeleton, h.handMesh.bindMatrix);
        dp.frustumCulled = false; dp.castShadow = false; dp.renderOrder = 1001;   /* #991 depth pre-pass after the dome (1000): it used to punch a hand-shaped hole in the dome, so the see-through hand showed black behind it */
        dp.layers.mask = h.handMesh.layers.mask;
        h.handMesh.parent.add(dp); h.ghostDepth = dp;
      }
      h.handMesh.material = h.ghostMat; h.handMesh.renderOrder = 2;
      h.ghostDepth.visible = true;
      // Preload glove mesh in both ghostglove and holohand so animated wipe never hitches
      if (!h.ghostGlove && !h.ghostGloveLoading) {
        h.ghostGloveLoading = true;
        new GLTFLoader().loadAsync(`models/avatar/ghost_glove_${handed}.glb`).then(gltf => {
          let gm = null;
          gltf.scene.traverse(o => { if (o.isSkinnedMesh && !gm) gm = o; });
          if (!gm || !h.handMesh) return;
          const m = new THREE.SkinnedMesh(gm.geometry, patchGloveWipe(gm.material));
          m.bind(h.handMesh.skeleton, h.handMesh.bindMatrix);
          m.frustumCulled = false; m.castShadow = false; m.renderOrder = 0;
          m.layers.mask = h.handMesh.layers.mask;
          m.visible = (h.ghostMode === 'ghostglove' || h.ghostMode === 'holohand') && GLOVE_WIPE_U.uGloveWipe.value > 0.002;
          h.handMesh.parent.add(m); h.ghostGlove = m;
        }).catch(e => { h.ghostGloveLoading = false; console.warn('ghost glove', e); });
      }
      if (h.ghostGlove) h.ghostGlove.visible = GLOVE_WIPE_U.uGloveWipe.value > 0.002;
    } else {
      h.handMesh.material = h.skinMat; h.handMesh.renderOrder = 0;
      if (h.ghostDepth) h.ghostDepth.visible = false;
      if (h.ghostGlove) h.ghostGlove.visible = false;
    }
  };
  new GLTFLoader().loadAsync(url).then(gltf => {
    const s = gltf.scene; holder.add(s);
    s.traverse(o => {
      if (o.isBone) { h.bones[o.name] = o; h.bind[o.name] = { p: o.position.clone(), q: o.quaternion.clone() }; }
      if (o.isMesh) { o.material = material; o.castShadow = false; o.frustumCulled = false; if (o.isSkinnedMesh) h.handMesh = o; }
    });
    if (handed === 'left' && h.bones['wrist']) {
      h.wristBand = makeWristBandMesh();
      h.bones['wrist'].add(h.wristBand);
    }
    h.ready = true; h.cur = ''; place(h, handed); update(h, 0, 0, false);
    if (h.ghostMode) applyGhost();
  }).catch(e => console.warn('controller hand', e));
  h.update = (t, g, th, pin) => update(h, t, g, th, pin || 0);
  h.place = () => place(h, handed);
  h.setGhostMode = mode => {
    const m = (mode === 'ghostglove' || mode === 'holohand') ? mode : null;
    if (h.ghostMode === m && (!m || h.ghostGlove || h.ghostGloveLoading)) return;
    h.ghostMode = m; h.ghostOn = !!m; h.cur = '';
    if (m === 'ghostglove' && GLOVE_WIPE_U.uGloveWipe.value < 0.01) GLOVE_WIPE_U.uGloveWipe.value = 1.0;
    else if (m === 'holohand' && GLOVE_WIPE_U.uGloveWipe.value > 0.99) GLOVE_WIPE_U.uGloveWipe.value = 0.0;
    applyGhost();
  };
  h.setGhostGlove = on => h.setGhostMode(on ? 'ghostglove' : null);
  return h;
}

function place(h, handed) {
  if (!h.ready) return;
  const B = h.bind, sx = handed === 'left' ? -1 : 1;
  const n = new THREE.Vector3(0, 1, 0).applyQuaternion(B['wrist'].q).normalize();
  const f = B['middle-finger-phalanx-proximal'].p.clone().sub(B['wrist'].p); f.addScaledVector(n, -f.dot(n)).normalize();
  const nt = new THREE.Vector3(sx, 0, 0), at = new THREE.Vector3().fromArray(POSE.handle).normalize();
  const ft = new THREE.Vector3().crossVectors(new THREE.Vector3(1, 0, 0), at).normalize();   // same for both hands
  if (POSE.twist) ft.applyAxisAngle(nt, POSE.twist * D * sx);
  const mb = new THREE.Matrix4().makeBasis(n, f, new THREE.Vector3().crossVectors(n, f));
  const mt = new THREE.Matrix4().makeBasis(nt, ft, new THREE.Vector3().crossVectors(nt, ft));
  const R = mt.multiply(mb.transpose());
  h.holder.quaternion.setFromRotationMatrix(R);
  const k = B['middle-finger-phalanx-proximal'].p.clone().applyQuaternion(h.holder.quaternion);
  h.holder.position.set(POSE.knuckle[0] * sx, POSE.knuckle[1], POSE.knuckle[2]).sub(k);
  { // #291 the owner's fit: turn about the middle knuckle, then move
    const A = POSE.adj || {}, K = new THREE.Vector3(POSE.knuckle[0] * sx, POSE.knuckle[1], POSE.knuckle[2]);
    const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler((A.rx || 0) * D, (A.ry || 0) * D * sx, (A.rz || 0) * D * sx, 'XYZ'));
    h.holder.quaternion.premultiply(qa); h.holder.position.sub(K).applyQuaternion(qa).add(K);
    h.holder.position.add(new THREE.Vector3((A.x || 0) * sx, A.y || 0, A.z || 0).multiplyScalar(0.001));
  }
  // #283 the middle of the closed O (thumb tip and index tip at full grip), in root (grip) space: while the grip is
  // held this fixed point is the ball and the touch point, so a knob or fader never slips as the grip pressure varies
  pose(h, 0, 1, false); h.holder.updateMatrix();
  const it = h.bones['index-finger-tip'], tt = h.bones['thumb-tip']; it.updateWorldMatrix(true, false); tt.updateWorldMatrix(true, false);
  const inv = new THREE.Matrix4().copy(h.root.matrixWorld).invert();
  h.oLocal = new THREE.Vector3().setFromMatrixPosition(it.matrixWorld).add(new THREE.Vector3().setFromMatrixPosition(tt.matrixWorld)).multiplyScalar(0.5).applyMatrix4(inv);
  // Pre-pinched GHOST GLOVE closure midpoint: exact spot where index tip and thumb tip meet at full pinch (pin = 1)
  pose(h, 1, 0, false, false, 1); h.holder.updateMatrix(); it.updateWorldMatrix(true, false); tt.updateWorldMatrix(true, false);
  h.pinchMid = new THREE.Vector3().setFromMatrixPosition(it.matrixWorld).add(new THREE.Vector3().setFromMatrixPosition(tt.matrixWorld)).multiplyScalar(0.5).applyMatrix4(inv);
  // #284 the closed O's index fingertip (6 mm past the tip joint): the touch point while a button is held
  // #293 (owner) back on the INDEX tip (#289 had moved it to the thumb)
  const dj = h.bones['index-finger-phalanx-distal']; dj.updateWorldMatrix(true, false);
  const ti = new THREE.Vector3().setFromMatrixPosition(it.matrixWorld).applyMatrix4(inv), di = new THREE.Vector3().setFromMatrixPosition(dj.matrixWorld).applyMatrix4(inv);
  h.tipO = ti.clone().addScaledVector(ti.clone().sub(di).normalize(), 0.006);
  // #294 (owner) THE touch point and ball, fixed in grip space: the inner side of the relaxed thumb's pad (60 % of the
  // way from the thumb's last joint to its tip, 8 mm toward the index fingertip). A press closes the O and slides the
  // drawn hand (h.oShift, eased with the press) so the middle of the O lands on that point: the fingers close round
  // whatever the ball was on, and the touch point itself never moves.
  pose(h, 0, 0, false, true); h.holder.updateMatrix(); it.updateWorldMatrix(true, false); tt.updateWorldMatrix(true, false);   // #295 measured with the old straight index, so the ball stays where it was
  // #416 (owner): #294's thumb-pad ball and the hand slide are gone. The ball and touch point are back on the relaxed
  // index fingertip (6 mm past its tip joint, as #279 / #293), fixed in grip space; nothing slides on a press.
  dj.updateWorldMatrix(true, false);
  const P = o => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
  const ip = P(it), dp = P(dj);
  h.tipRest = ip.clone().addScaledVector(ip.clone().sub(dp).normalize(), 0.006);
  // #422 (owner) the interaction sphere sits on the INSIDE of the relaxed index finger (its pad), not the tip: half way
  // along the last finger bone, 7 mm out on the palm side (-Y of the joint, WebXR convention). Fixed in grip space.
  const qd = new THREE.Quaternion(); dj.getWorldQuaternion(qd);
  h.padDir = new THREE.Vector3(0, -1, 0).applyQuaternion(qd).transformDirection(inv).normalize();
  h.padRest = ip.clone().add(dp).multiplyScalar(0.5).addScaledVector(h.padDir, 0.007);
  h.basePos = null; h.oShift = null;
  h.cur = '';
}

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qr = new THREE.Quaternion(), ax = new THREE.Vector3(), vv = new THREE.Vector3();
// turn joints[k+1..] about joint k's own X axis by -angle (curl toward the palm)
function curl(h, chain, k, deg, axis = 'x') {
  const j = h.bones[chain[k]]; if (!j || !deg) return;
  ax.set(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0).applyQuaternion(j.quaternion);
  qr.setFromAxisAngle(ax, -deg * D);
  for (let i = k; i < chain.length; i++) {
    const b = h.bones[chain[i]]; if (!b) continue;
    if (i > k) b.position.sub(j.position).applyQuaternion(qr).add(j.position);
    b.quaternion.premultiply(qr);
  }
}
const lerp3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const add3 = (a, b, k) => a.map((x, i) => x + b[i] * k);
const _ta = new THREE.Vector3(), _tb = new THREE.Vector3();
function pose(h, t, g, th, openIndex = false, pin = 0) {
  for (const n in h.bind) { h.bones[n].position.copy(h.bind[n].p); h.bones[n].quaternion.copy(h.bind[n].q); }
  // #280 (owner): the grip closes thumb and index into an O (record grabs, the power dial, faders and knobs look like
  // real fingers on the casts); the trigger alone curls the index (scratching). Grip wins over the trigger.
  // #284 (owner): the trigger closes the O too (knobs, faders, scratching); the grip also curls the other three fingers
  // #418 (owner: the trigger moved the thumb into the palm and the index hardly moved). Back to a real controller hand:
  // the TRIGGER curls only the index (a trigger squeeze, rest -> shut), the GRIP only the middle / ring / pinky, and the
  // thumb only drops onto the face buttons / stick when it touches them. No O, no thumb swing or roll on a press.
  // The touch point / ball stays the relaxed index tip fixed in grip space (h.tipRest), so the curl never moves it.
  const k = h.soft ? POSE.gloveSoft : 1;
  const PI = POSE.pinch, GO = h.soft ? POSE.gloveO : { thumb: 1, swing: 1, roll: 1, index: 1 };   // #302 the glove's longer thumb turns less
  // #865 HOLOHAND & GHOST GLOVE: straight relaxed pointing index at rest (pin = 0) -> smooth thumb+index pinch on latched knob/fader grab (pin -> 1)
  const pinEff = pin;
  let idx = lerp3(openIndex ? POSE.index.open : POSE.index.rest.map(v => v * k), POSE.index.shut, t);   // ball measured with the unscaled open index (as before)
  if (pinEff > 0) idx = lerp3(idx, PI.index.map(v => v * GO.index), pinEff);   // #420 pinch on a latched control (or GHOST GLOVE pre-pinch)
  const rest = lerp3(POSE.rest.open, POSE.rest.shut, g);
  if (h.soft) for (let j = 0; j < 3; j++) rest[j] *= k + (1 - k) * g;   // #301 glove: looser relaxed fingers, full fist on grip
  for (const f of FINGERS) { const c = CH(f), a = f === 'index-finger' ? idx : rest; for (let j = 0; j < 3; j++) curl(h, c, j + 1, a[j]); }
  let tp = th ? POSE.thumb.down : POSE.thumb.open;
  if (pinEff > 0) {
    const sg = h.handed === 'left' ? -1 : 1;
    tp = lerp3(tp, PI.thumb.map(v => v * GO.thumb), pinEff);
    curl(h, THUMB, 0, PI.swing * GO.swing * pinEff * sg, 'z');   // thumb across toward the index
    curl(h, THUMB, 0, PI.roll * GO.roll * pinEff * sg, 'y');
  }
  for (let j = 0; j < 3; j++) curl(h, THUMB, j, tp[j]);
}
const _t = new THREE.Vector3(), _d = new THREE.Vector3(), _inv = new THREE.Matrix4();
function update(h, t, g, th, pin = 0) {
  if (!h.ready) return;
  const key = `${t.toFixed(2)}|${g.toFixed(2)}|${th ? 1 : 0}|${pin.toFixed(2)}`; if (key === h.cur) return; h.cur = key;
  pose(h, t, g, th, false, pin); h.args = [t, g, th ? 1 : 0, pin];   // #469 what this pose was made from (sent to the phones)
  // #280 / #289 the blue ball and the touch point follow the thumb tip (6 mm past the tip joint, which is inside the
  // skin), in the hand root's space (= grip space)
  h.holder.updateMatrix();
  const tb = h.bones['index-finger-tip'], db = h.bones['index-finger-phalanx-distal'];   // #293 the index tip again
  tb.updateWorldMatrix(true, false); db.updateWorldMatrix(true, false); _inv.copy(h.root.matrixWorld).invert();
  _t.setFromMatrixPosition(tb.matrixWorld).applyMatrix4(_inv); _d.setFromMatrixPosition(db.matrixWorld).applyMatrix4(_inv);
  (h.tipLive || (h.tipLive = new THREE.Vector3())).copy(_t);   // #420 the ball sits ON the drawn fingertip (was 6 mm past it, in the air)
  (h.tipBall || (h.tipBall = new THREE.Vector3())).copy(_t).addScaledVector(_d.subVectors(_t, _d).normalize(), 0.010);   // #421 (owner) the ball 1 cm ahead of the 3D hand's fingertip, along the last finger bone
  const th2 = h.bones['thumb-tip']; th2.updateWorldMatrix(true, false);
  (h.thumbLive || (h.thumbLive = new THREE.Vector3())).setFromMatrixPosition(th2.matrixWorld).applyMatrix4(_inv);   // #420 for the pinch centre
}

// #300 (owner: the glove looked mangled / squashed). The glove follows the skin hand's 25 joints through robot2.js's
// solver, which also shifted it so its index fingertip sat on the tracked one (#247). Since the index rests curled
// (#295) that shift chased a fingertip inside the fist and dragged the glove's hand through itself. Now no fingertip
// shift: the glove's middle knuckle is put on the skin hand's middle knuckle each frame (its long cuff then sits back
// over the wrist, as measured in #287).
const _gv = new THREE.Vector3(), _gw = new THREE.Vector3();
export function driveGloveHand(g, H, J, dt) {
  if (!H.node0) H.node0 = H.node.position.clone();
  H.node.position.copy(H.node0); H.node.updateMatrixWorld(true); H.off = null;
  g.hand(H, { joints: J, tip: J.get('index-finger-tip'), curlIndex: 1 }, dt);   // tip + curl 1 = robot2 skips its fingertip shift
  const want = J.get('middle-finger-phalanx-proximal'); if (!want || !H.B.Middle_Proximal) return;
  H.B.Middle_Proximal.getWorldPosition(_gv);
  H.node.getWorldPosition(_gw).add(want).sub(_gv);
  H.node.parent.updateWorldMatrix(true, false); H.node.position.copy(H.node.parent.worldToLocal(_gw)); H.node.updateMatrixWorld(true);
}

// #303 (owner: cap it properly, and smoother without more triangles). Done once on the glove's own geometry (both
// gloves share it), nothing in the licensed GLB is changed:
//  - smooth shading: vertices at the same spot share an averaged normal when their faces are within 50 deg of each
//    other (sharp creases between the plates and the glove stay sharp); the triangle count is unchanged;
//  - the cuff's open end is closed with a fan from its own rim (16 triangles or so), skinned like the rim, so it moves
//    with the glove exactly (replaces #302's black disc).
export function gloveCap(H) {
  const mesh = H.mesh; if (!mesh || !mesh.geometry || mesh.geometry.userData.vireFixed) return;
  const g = mesh.geometry, pa = g.attributes.position, na = g.attributes.normal, n = pa.count;
  // weld by position
  const key = i => `${pa.getX(i).toFixed(5)},${pa.getY(i).toFixed(5)},${pa.getZ(i).toFixed(5)}`;
  const wid = new Int32Array(n), ids = new Map();
  for (let i = 0; i < n; i++) { const k = key(i); let w = ids.get(k); if (w === undefined) ids.set(k, w = ids.size); wid[i] = w; }
  // 1. smooth normals within 50 deg
  if (na) {
    const groups = new Map(); for (let i = 0; i < n; i++) { let a = groups.get(wid[i]); if (!a) groups.set(wid[i], a = []); a.push(i); }
    const out = new Float32Array(n * 3), v = new THREE.Vector3(), u = new THREE.Vector3(), cs = Math.cos(50 * Math.PI / 180);
    for (const a of groups.values()) for (const i of a) {
      v.fromBufferAttribute(na, i); const sum = new THREE.Vector3();
      for (const j of a) { u.fromBufferAttribute(na, j); if (u.dot(v) > cs) sum.add(u); }
      sum.normalize(); out.set([sum.x, sum.y, sum.z], i * 3);
    }
    na.array.set(out); na.needsUpdate = true;
  }
  // 2. cap the cuff: boundary edges (welded) of the Root-skinned part, the biggest loop
  const sk = mesh.skeleton, ri = sk.bones.indexOf(H.B.Root), si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const main = i => { let b = 0, bw = -1; for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w > bw) { bw = w; b = si.getComponent(i, c); } } return b; };
  const A = g.index.array, ec = new Map(), rep = new Map();
  for (let t = 0; t < A.length; t += 3) for (const [x, y] of [[A[t], A[t + 1]], [A[t + 1], A[t + 2]], [A[t + 2], A[t]]]) {
    const a = wid[x], b = wid[y], k = a < b ? a + '_' + b : b + '_' + a; ec.set(k, (ec.get(k) || 0) + 1); rep.set(a, x); rep.set(b, y);
  }
  const adj = new Map(); for (const [k, c] of ec) if (c === 1) { const [a, b] = k.split('_').map(Number); (adj.get(a) || adj.set(a, []).get(a)).push(b); (adj.get(b) || adj.set(b, []).get(b)).push(a); }
  const seen = new Set(); let best = null;
  for (const st of adj.keys()) {
    if (seen.has(st)) continue;
    const loop = [st]; seen.add(st); let prev = -1, cur = st;
    for (;;) { const nx = (adj.get(cur) || []).find(x => x !== prev && !seen.has(x)); if (nx === undefined) break; loop.push(nx); seen.add(nx); prev = cur; cur = nx; }
    const rootish = loop.filter(w => main(rep.get(w)) === ri).length / loop.length;
    if (loop.length >= 6 && rootish > 0.6 && (!best || loop.length > best.length)) best = loop;
  }
  if (best && ri >= 0) {
    const vs = best.map(w => rep.get(w)), P = i => new THREE.Vector3().fromBufferAttribute(pa, i);
    const c = vs.reduce((s, i) => s.add(P(i)), new THREE.Vector3()).multiplyScalar(1 / vs.length);
    let nrm = new THREE.Vector3(); for (let k = 0; k < vs.length; k++) nrm.add(new THREE.Vector3().crossVectors(P(vs[k]).sub(c), P(vs[(k + 1) % vs.length]).sub(c)));
    nrm.normalize();
    const all = new THREE.Vector3(); for (let i = 0; i < n; i++) all.add(P(i)); all.multiplyScalar(1 / n);
    const outward = c.clone().sub(all).dot(nrm) > 0; if (!outward) nrm.negate();
    // new vertices: the rim again (with the cap's normal) + the centre
    const add = vs.length + 1, attrs = {};
    for (const [name, at] of Object.entries(g.attributes)) {
      const isz = at.itemSize, arr = new at.array.constructor((n + add) * isz); arr.set(at.array);
      for (let k = 0; k <= vs.length; k++) {
        const src = k < vs.length ? vs[k] : vs[0], o = (n + k) * isz;
        for (let q = 0; q < isz; q++) arr[o + q] = at.array[src * isz + q];
      }
      attrs[name] = new THREE.BufferAttribute(arr, isz, at.normalized);
    }
    const o = (n + vs.length) * 3; attrs.position.array.set([c.x, c.y, c.z], o);
    for (let k = 0; k <= vs.length; k++) attrs.normal.array.set([nrm.x, nrm.y, nrm.z], (n + k) * 3);
    attrs.skinIndex.array.set([ri, 0, 0, 0], (n + vs.length) * 4); attrs.skinWeight.array.set([1, 0, 0, 0], (n + vs.length) * 4);
    const tri = [], cen = n + vs.length;
    for (let k = 0; k < vs.length; k++) {
      const a = n + k, b = n + (k + 1) % vs.length;
      const fn = new THREE.Vector3().crossVectors(P(vs[k]).sub(c), P(vs[(k + 1) % vs.length]).sub(c));
      if (fn.dot(nrm) > 0) tri.push(cen, a, b); else tri.push(cen, b, a);
    }
    const ng = new THREE.BufferGeometry();
    for (const [name, at] of Object.entries(attrs)) ng.setAttribute(name, at);
    const IA = Array.from(A).concat(tri); ng.setIndex(IA);
    ng.boundingSphere = g.boundingSphere; ng.boundingBox = g.boundingBox; ng.userData.vireFixed = true;
    H.capTris = tri.length / 3;
    return ng;
  }
  g.userData.vireFixed = true;
  return null;
}
export function gloveHide(g, H) { g.hand(H, null, 1); }   // #302

// #304 (owner): the glove's white pads in the same chrome as the robot's helmet (metalness 1, roughness 0.14, #245).
// The glove has one painted texture, so the pads are found per pixel: the brighter the painted colour, the more chrome.
export function chromePads(mat) {
  mat.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n  float vireChrome = smoothstep(0.45, 0.7, dot(diffuseColor.rgb, vec3(0.3333)));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 1.0, vireChrome);')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.14, vireChrome);');
  };
  mat.customProgramCacheKey = () => 'vire-glove-chrome';
  mat.needsUpdate = true;
}

// #420 the glove's own drawn fingertips (its fingers are longer than the skin hand's, #287): the farthest skinned vertex
// of Index_Distal (robot2's H.tip) and of Thumb_Distal, in world space
const _gm = new THREE.Vector3();
function boneTipLocal(H, name) {
  const mesh = H.mesh; if (!mesh) return null;
  const sk = mesh.skeleton, di = sk.bones.findIndex(b => b.name.replace(/_\d+$/, '') === name); if (di < 0) return null;
  const M = sk.boneInverses[di].clone().multiply(mesh.bindMatrix), g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pa = g.attributes.position;
  let best = null, bl = -1;
  for (let k = 0; k < pa.count; k++) {
    let b = 0, bw = -1; for (let c = 0; c < 4; c++) { const wv = sw.getComponent(k, c); if (wv > bw) { bw = wv; b = si.getComponent(k, c); } }
    if (b !== di) continue; _gm.fromBufferAttribute(pa, k).applyMatrix4(M); const l = _gm.length(); if (l > bl) { bl = l; best = _gm.clone(); }
  }
  return best;
}
export function gloveTips(H, outIndex, outThumb) {
  if (!H || !H.B || !H.B.Index_Distal || !H.B.Thumb_Distal) return false;
  if (!H.tipIdx) H.tipIdx = H.tip || boneTipLocal(H, 'Index_Distal') || new THREE.Vector3(0, 0, 0.025);
  if (!H.tipThumb) H.tipThumb = boneTipLocal(H, 'Thumb_Distal') || new THREE.Vector3(0, 0, 0.02);
  H.B.Index_Distal.updateWorldMatrix(true, false); H.B.Thumb_Distal.updateWorldMatrix(true, false);
  outIndex.copy(H.tipIdx).applyMatrix4(H.B.Index_Distal.matrixWorld);
  if (outThumb) outThumb.copy(H.tipThumb).applyMatrix4(H.B.Thumb_Distal.matrixWorld);
  return true;
}

// #469 (owner) the robot hands (DirroDj📹 / Twitch / venue on the Quest, the robot on the camera phone, Dirrogram) are
// the DJ's own drawn hand: a hidden posed skin hand per side, placed with the drawn hand's matrix (after the pinch slide
// and the PINCH FIT / HAND FIT values) and posed from the same numbers; its 25 joints drive the robot glove the same
// way the headset's glove is driven (driveGloveHand). One poser per page; it keeps its own two hands, never drawn.
const _sp = new THREE.Vector3();
const SKIN_URL = new URL('../vendor/webxr-input-profiles/generic-hand/', import.meta.url).href;
export function makeSkinPoser() {
  const hands = {}, mat = new THREE.MeshBasicMaterial();
  let fitKey = '';
  return function poseSkin(handed, M, t, g, th, pin, soft) {   // M: the drawn hand root's world matrix; returns Map of world joints or null
    let h = hands[handed];
    if (!h) { h = hands[handed] = createControllerHand(handed, SKIN_URL + handed + '.glb', mat); h.root.matrixAutoUpdate = false; }
    if (!h.ready) return null;
    const k = JSON.stringify(POSE.adj); if (k !== fitKey) { fitKey = k; for (const x of Object.values(hands)) if (x.ready) { x.place(); x.cur = ''; } }
    if (h.soft !== !!soft) { h.soft = !!soft; h.cur = ''; }
    h.root.matrix.copy(M); h.update(t || 0, g || 0, !!th, pin || 0); h.root.updateMatrixWorld(true);
    const J = new Map(); for (const n in h.bones) J.set(n, h.bones[n].getWorldPosition(new THREE.Vector3()));
    return J;
  };
}
// the robot's hand entry from skin joints (p / f / s for the other avatars, joints + skin for robot2)
export function skinHandEntry(J, gs) {
  const w = J.get('wrist'), mp = J.get('middle-finger-phalanx-proximal'), ip = J.get('index-finger-phalanx-proximal'), pp = J.get('pinky-finger-phalanx-proximal');
  if (!w || !mp || !ip || !pp) return null;
  return { p: w, f: mp.clone().sub(w), s: pp.clone().sub(ip), joints: J, skin: true, gs: gs || (POSE.adj.gs || 94) / 100 };
}
