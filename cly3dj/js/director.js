// DJ CAM (CLAUDE.md #220): a virtual camera on the LED wall, plus an avatar of the DJ that copies the DJ's head and
// hands. Everything here runs on the Quest; no phone. The avatar lives on its own layer (AV_LAYER), so the headset's
// eye cameras never draw it (the DJ sees his real body); only the DJ CAM camera sees it. Whatever is on the LED wall
// reaches the Meta cast when the DJ looks at the wall.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/libs/meshopt_decoder.module.js';
import { skinHandEntry } from './ctlhands.js';   // #469
import { mouthOfVis } from './lipsync.js';   // #902
import { ktx2Loader } from './models.js';   // #816 KTX2 avatars
// #823 REAL 3 SCAN: unlit output; R3_ACES_INV = the value three's ACES (x 1/0.6) maps back onto c (same maths as skybox.js)
const R3_ACES_INV = `vec3 r3AcesInv(vec3 y) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  vec3 z = clamp(inverse(O) * clamp(y, 0.0, 1.0), 0.0, 0.995);
  vec3 a = 1.0 - 0.983729 * z, b = 0.0245786 - 0.4329510 * z, c = -0.000090537 - 0.238081 * z;
  return max(inverse(I) * ((-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a)) * 0.6, 0.0);
}
`;
// #824 uScan = how much of the result is the unlit scan: SCAN 1.0, LIT 0.5 (#827: 50 % scene / pano light). The unlit scan gets a
// little contrast and saturation (in display space) before going out: R3_CON / R3_SAT.
const R3_GRADE = `const float R3_CON = 1.12; const float R3_SAT = 1.18;
vec3 r3Grade(vec3 c) { vec3 s = pow(max(c, 0.0), vec3(1.0 / 2.2)); float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
  s = mix(vec3(l), s, R3_SAT); s = (s - 0.5) * R3_CON + 0.5; return pow(clamp(s, 0.0, 1.0), vec3(2.2)); }
`;
const R3_UNLIT_OUT = 'if (r3Skin > 0.5 && uScan > 0.0) { vec3 r3U = r3Grade(r3Base); r3U = uAcesOut > 0.5 ? r3AcesInv(r3U) : r3U; outgoingLight = mix(outgoingLight, r3U, uScan); } outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722))), outgoingLight, 0.85);';   /* #831 15 % less saturation on all of REAL 3 */

export const AV_LAYER = 6;   // 1/2 = three's XR eyes, 5 = deck-inst HIDE_LAYER
const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const _v = [...Array(12)].map(() => new THREE.Vector3());
const _q = [...Array(6)].map(() => new THREE.Quaternion());
const _m = new THREE.Matrix4();
const _ev1 = new THREE.Vector3(), _ev2 = new THREE.Vector3(), _ev3 = new THREE.Vector3();
const _eq1 = new THREE.Quaternion(), _eq2 = new THREE.Quaternion(), _eq3 = new THREE.Quaternion();
const EYE_MAX = 10 * Math.PI / 180;     // #813 follow GOPRO 2 up to 10 deg N/S/E/W relative to headset
const EYE_REL = 10.8 * Math.PI / 180;   // subtle release hysteresis to avoid jitter at 10 deg boundary

// orientation from a "fingers" direction and an index -> pinky direction (same construction for target and rest)
function basisQ(f, s, out) {
  const F = _v[10].copy(f).normalize(), N = _v[11].crossVectors(F, s).normalize(), S = _v[9].crossVectors(N, F);
  return out.setFromRotationMatrix(_m.makeBasis(S, N, F));
}
function worldQ(o, out) { return o.getWorldQuaternion(out); }
function worldP(o, out) { return o.getWorldPosition(out); }
function setWorldQ(bone, q) {   // bone world orientation = q
  const pq = bone.parent.getWorldQuaternion(_q[5]).invert();
  bone.quaternion.copy(pq.multiply(q)); bone.updateMatrixWorld(true);
}
function rotWorld(bone, dq) { setWorldQ(bone, _q[4].copy(dq).multiply(worldQ(bone, _q[3]))); }
function aim(bone, child, target) {   // turn bone so that child lies along bone -> target
  const b = worldP(bone, _v[0]), c = worldP(child, _v[1]);
  const cur = _v[2].subVectors(c, b).normalize(), des = _v[3].subVectors(target, b);
  if (des.lengthSq() < 1e-10 || cur.lengthSq() < 0.5) return;
  rotWorld(bone, _q[2].setFromUnitVectors(cur, des.normalize()));
}
function aimDir(bone, child, dir) { const b = worldP(bone, _v[4]); aim(bone, child, _v[5].copy(b).add(dir)); }
// two-bone IK: upper -> mid -> end reaches T, elbow / knee toward pole
function twoBone(upper, mid, end, T, pole) {
  const S = worldP(upper, _v[6]).clone(), E0 = worldP(mid, _v[7]).clone(), H0 = worldP(end, _v[8]).clone();
  const a = S.distanceTo(E0), b = E0.distanceTo(H0);
  const D = T.clone().sub(S); let d = D.length(); if (d < 1e-5) return;
  const dir = D.divideScalar(d); d = clamp(d, Math.abs(a - b) + 1e-3, a + b - 1e-3);
  const pv = pole.clone().sub(S); pv.addScaledVector(dir, -pv.dot(dir)); if (pv.lengthSq() < 1e-8) pv.set(0, -1, 0); pv.normalize();
  const cosA = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
  const elbow = S.clone().addScaledVector(dir, a * cosA).addScaledVector(pv, a * sinA);
  aim(upper, mid, elbow);
  aim(mid, end, S.addScaledVector(dir, d));
}

const FINGERS = [   // RPM bone prefix, WebXR joint names base -> tip
  ['Thumb', ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']],
  ['Index', ['index-finger-phalanx-proximal', 'index-finger-phalanx-intermediate', 'index-finger-phalanx-distal', 'index-finger-tip']],
  ['Middle', ['middle-finger-phalanx-proximal', 'middle-finger-phalanx-intermediate', 'middle-finger-phalanx-distal', 'middle-finger-tip']],
  ['Ring', ['ring-finger-phalanx-proximal', 'ring-finger-phalanx-intermediate', 'ring-finger-phalanx-distal', 'ring-finger-tip']],
  ['Pinky', ['pinky-finger-phalanx-proximal', 'pinky-finger-phalanx-intermediate', 'pinky-finger-phalanx-distal', 'pinky-finger-tip']],
];

export class Avatar {
  constructor(rig) {
    this.rig = rig; this.root = new THREE.Group(); this.root.name = 'avatar'; rig.add(this.root);
    this.ready = false; this.standEye = null; this.yaw = null; this.hipsXZ = null; this.mouthV = 0;
    this.visV = { open: 0, round: 0, wide: 0, fric: 0, brow: 0 };
    this.winkT = -1;   // #815 left-eye wink + left mouth corner lift (left controller Y)
    this.blinkT = 2.5 + Math.random() * 2.5; this.blinkPhase = -1; this.blinkDbl = false;
    this.eyeYaw = 0; this.eyePitch = 0; this.eyeLocked = false;   // #813 GOPRO 2 eye-contact gaze state
    this.arm = [null, null]; this.foot = [null, null]; this.status = 'loading';
  }
  async load(url) {
    const loader = new GLTFLoader();
    if (MeshoptDecoder) loader.setMeshoptDecoder(MeshoptDecoder);
    const k2 = ktx2Loader(); if (k2) loader.setKTX2Loader(k2);
    let gltf;
    try { gltf = await loader.loadAsync(url); }
    catch (e) { if (!this.fallbackUrl) throw e; console.warn('avatar KTX2 load failed, using WebP copy', e); gltf = await loader.loadAsync(this.fallbackUrl); }   // #816
    this.noBody = /nobody|cyber.*plate|cyber.*tee/i.test(url);
    this.ownExtents = /cyber.*plate/i.test(url);   // #902 its mouth keys are already set to the owner's extents: drive them to 1, not x0.58
    const m = gltf.scene; this.root.add(m);
    const B = {}; this.mouth = []; this.morphs = {};
    this.clothesMats = { beanie: [], shirt: [] };
    this.shadesMeshes = [];
    const TRACK_MORPHS = ['jawOpen', 'mouthOpen', 'mouthFunnel', 'mouthPucker', 'mouthSmileLeft', 'mouthSmileRight', 'mouthSmile', 'mouthStretchLeft', 'mouthStretchRight', 'mouthClose', 'mouthRollLower', 'mouthRollUpper', 'mouthPressLeft', 'mouthPressRight', 'eyeBlinkLeft', 'eyeBlinkRight', 'browInnerUp', 'vrTemples',
      'mouthLowerDownLeft', 'mouthLowerDownRight', 'mouthUpperUpLeft', 'mouthUpperUpRight', 'mouthShrugLower', 'mouthShrugUpper', 'jawForward', 'cheekSquintLeft', 'cheekSquintRight', 'noseSneerLeft', 'noseSneerRight'];   // #902
    m.traverse(o => {
      if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o;
      if (o.isMesh) {
        o.layers.set(AV_LAYER); o.frustumCulled = false; o.castShadow = o.receiveShadow = false;
        if (/sunglasses|glasses/i.test(o.name)) this.shadesMeshes.push(o);
        const d = o.morphTargetDictionary;
        if (d) {
          const mk = d.mouthOpen ?? d.jawOpen;
          if (mk != null) this.mouth.push([o, mk]);
          for (const mn of TRACK_MORPHS) {
            if (d[mn] != null) (this.morphs[mn] || (this.morphs[mn] = [])).push([o, d[mn]]);
          }
        }
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mt of mats) {
          if (!mt || !mt.color) continue;
          const mn = (mt.name || '').toLowerCase();
          if (mn.startsWith('tripo_') && 'envMapIntensity' in mt) mt.envMapIntensity = 0.45;
          // #814 DIRRO REAL 3: the scan's shading is painted into the texture, keep the skin matte so app lighting doesn't wash it out
          if (mn.startsWith('r3_skin')) { this._r3Beanie(mt); if ('roughness' in mt) mt.roughness = Math.max(mt.roughness, 0.85); if ('metalness' in mt) mt.metalness = 0; if ('envMapIntensity' in mt) mt.envMapIntensity = 0.45; }
          if (mn === 'shades_mat' && !this.shadesMeshes.includes(o)) this.shadesMeshes.push(o);
          if (mn === 'beanie_mat' || mn === 'hat') { if (!this.clothesMats.beanie.includes(mt)) this.clothesMats.beanie.push(mt); }
          if (mn === 'outfit_top' || mn === 'wolf3d_outfit_top') { if (!this.clothesMats.shirt.includes(mt)) this.clothesMats.shirt.push(mt); }
          if (mn === 'r3_body_atlas') this._r3Shirt(mt);   // #818 REAL 3 body + clothes in one atlas: the T-shirt is its top-right tile
        }
      }
    });
    if (this.r3BeanieMats || this.r3ShirtMats) m.traverse(o => {   // #823 REAL 3 SCAN: eyes, teeth, lashes unlit too (corneas stay: see-through)
      if (!o.isMesh) return; for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) if (mt && mt.isMeshStandardMaterial && !mt.transparent && !mt.userData.r3b && !mt.userData.r3s) { if (/teeth/i.test(mt.name || '')) this._r3Teeth(mt, o.geometry); else this._r3Unlit(mt); }
    });
    // #842 CYBERDIRRO PLATE: Quest Ghost fiber-optic glowing hem along the bottom rim of the breastplate
    // #847 Full-avatar 1.5s vertical holographic wipe (breastplate + head) so previous avatar completely hides at end
    if (this.noBody) {
      this.headWipeU = { value: 0.0 };
      this._headMeshes = [];
      m.traverse(o => {
        if (!o.isMesh) return;
        this._headMeshes.push(o);
        if (/avatarrobot/i.test(o.name + ' ' + ((o.material && o.material.name) || ''))) {
          for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) if (mt && mt.isMeshStandardMaterial) this._plateGhostHem(o, mt);
        }
        for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) if (mt) this._headWipe(mt);
      });
    }
    if (this.r3BeanieMats || this.r3ShirtMats) { const U = this._acesU(); m.traverse(o => { if (o.isMesh) o.onBeforeRender = r => { const t = r.getRenderTarget(); U.value = t && t.texture && t.texture.type === THREE.UnsignedByteType && !t.vireAces ? 0 : 1; }; }); }
    for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftEye', 'RightEye', 'LeftArm', 'RightArm']) if (!B[n]) throw new Error('avatar rig: no ' + n + ' bone (Ready Player Me rig expected)');
    this.B = B;
    this.root.position.set(0, 0, 0); this.root.quaternion.identity(); this.root.scale.setScalar(1); this.root.updateMatrixWorld(true);
    const inv = this.root.matrixWorld.clone().invert(), rqInv = this.root.getWorldQuaternion(new THREE.Quaternion()).invert();
    this.bind = new Map(); this.rp = {}; this.rq = {};
    for (const [n, b] of Object.entries(B)) {
      this.bind.set(b, b.quaternion.clone());
      this.rp[n] = b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
      this.rq[n] = rqInv.clone().multiply(b.getWorldQuaternion(new THREE.Quaternion()));
    }
    const eye = this.rp.LeftEye.clone().add(this.rp.RightEye).multiplyScalar(0.5);
    this.restEye = eye; this.restEyeY = eye.y;
    this.fwdSign = eye.z - this.rp.Head.z >= 0 ? 1 : -1;   // RPM faces +Z
    this.F = new THREE.Quaternion().setFromAxisAngle(UP, this.fwdSign > 0 ? Math.PI : 0);   // XR camera frame in root space
    this.Finv = this.F.clone().invert();
    this.ankleY = B.LeftFoot ? this.rp.LeftFoot.y : 0.1;
    this.restHand = ['Left', 'Right'].map(s => {   // rest hand frame (root space) for the basis mapping
      if (!B[s + 'Hand'] || !B[s + 'HandMiddle1'] || !B[s + 'HandIndex1'] || !B[s + 'HandPinky1']) return null;
      const f = this.rp[s + 'HandMiddle1'].clone().sub(this.rp[s + 'Hand']), sd = this.rp[s + 'HandPinky1'].clone().sub(this.rp[s + 'HandIndex1']);
      return { inv: basisQ(f, sd, new THREE.Quaternion()).invert(), q: this.rq[s + 'Hand'] };
    });
    this.ready = true; this.status = 'ready';
    if (this._clothes) this.setClothes(...this._clothes);
    if (this._shades != null) this.setShades(this._shades);
    return this;
  }
  // #815 DIRRO REAL 3: the beanie is part of the scan skin texture -> recolour only its navy knit texels in the shader
  _r3Beanie(mt) {
    if (mt.userData.r3b) return;
    const u = mt.userData.r3b = { uBeanie: { value: new THREE.Vector4(0, 0, 0, 0) } };
    mt.onBeforeCompile = (sh) => {
      sh.uniforms.uBeanie = u.uBeanie;
      sh.fragmentShader = 'uniform vec4 uBeanie;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float bl = clamp((diffuseColor.b - diffuseColor.r) * 14.0 - 0.15, 0.0, 1.0);
          float lm = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          vec3 tint = uBeanie.rgb * clamp(lm / 0.035, 0.35, 2.2);
          diffuseColor.rgb = mix(diffuseColor.rgb, tint, bl * uBeanie.a); }
        vec3 r3Base = diffuseColor.rgb; float r3Skin = 1.0;`).replace('#include <opaque_fragment>', R3_UNLIT_OUT + '\n#include <opaque_fragment>');
      this._r3Uniforms(sh);
    };
    mt.customProgramCacheKey = () => 'r3beanie5';
    mt.needsUpdate = true;
    (this.r3BeanieMats || (this.r3BeanieMats = [])).push(mt);
  }
  wink() { this.winkT = 0; }
  // #818 REAL 3 atlas: tint only the T-shirt tile (glTF uv x > 0.5, y > 0.5)
  _r3Shirt(mt) {
    if (mt.userData.r3s) return;
    const u = mt.userData.r3s = { uShirt: { value: new THREE.Color(1, 1, 1) } };
    (this.r3ShirtMats = this.r3ShirtMats || []).push(mt);
    mt.onBeforeCompile = (sh) => {
      sh.uniforms.uShirt = u.uShirt;
      sh.fragmentShader = 'uniform vec3 uShirt;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef USE_MAP
        if (vMapUv.x > 0.5 && vMapUv.y > 0.5) diffuseColor.rgb *= uShirt;
        #endif
        vec3 r3Base = diffuseColor.rgb; float r3Skin = 1.0;`).replace('#include <opaque_fragment>', R3_UNLIT_OUT + '\n#include <opaque_fragment>');
      this._r3Uniforms(sh);
    };
    mt.customProgramCacheKey = () => 'r3shirt5';
    if (this._clothes) u.uShirt.value.setHex(this._clothes[1]);
  }
  // #820 REAL 3 LOOK; #823 (owner: SCAN must look like the unlit scan render, not brighter) SCAN = no lighting at all: each texel's
  // own colour, written so the camera's ACES display gives that colour back exactly (inverse ACES, as the dome does, #594);
  // LIT = fully lit by the scene / pano. uAcesOut: 1 when the target is tone-mapped later (DJ CAM's HDR target, the stream's
  // layers, the screen), 0 for a plain 8-bit target.
  _acesU() { return this.r3AcesU || (this.r3AcesU = { value: 1 }); }
  _r3Uniforms(sh) { sh.uniforms.uScan = this._scanU(); sh.uniforms.uAcesOut = this._acesU(); sh.fragmentShader = 'uniform float uScan;\nuniform float uAcesOut;\n' + R3_ACES_INV + R3_GRADE + sh.fragmentShader; }
  _r3Unlit(mt) {
    if (mt.userData.r3u) return; mt.userData.r3u = true;
    const prev = mt.onBeforeCompile;
    mt.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n vec3 r3Base = diffuseColor.rgb; float r3Skin = 1.0;').replace('#include <opaque_fragment>', R3_UNLIT_OUT + '\n#include <opaque_fragment>');
      this._r3Uniforms(sh);
    };
    mt.customProgramCacheKey = () => 'r3unlit3'; mt.needsUpdate = true;
  }
  // #910 (owner: teeth too bright and no enamel shine) teeth keep their reflections in SCAN: the unlit colour is warmer / darker,
  // darker towards the back of the mouth, and the scene's specular (lights + room / pano reflections) goes back on top.
  _r3Teeth(mt, geo) {
    if (mt.userData.r3t) return; mt.userData.r3t = true;
    let z0 = -1, z1 = 1;
    if (geo && geo.attributes && geo.attributes.position) { if (!geo.boundingBox) geo.computeBoundingBox(); z0 = geo.boundingBox.min.z; z1 = geo.boundingBox.max.z; }
    mt.roughness = 0.60; mt.metalness = 0; mt.envMapIntensity = 0.85;   // #906 -15 % shine
    const u = { uTZ: { value: new THREE.Vector2(z0, z1) } };
    mt.onBeforeCompile = (sh) => {
      sh.uniforms.uTZ = u.uTZ;
      sh.vertexShader = 'varying float vTZ;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTZ = transformed.z;');
      sh.fragmentShader = 'uniform vec2 uTZ;\nvarying float vTZ;\n' + sh.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
        float tOcc = mix(0.38, 1.0, smoothstep(0.0, 0.85, (vTZ - uTZ.x) / max(1e-4, uTZ.y - uTZ.x)));
        diffuseColor.rgb *= vec3(0.68, 0.6375, 0.5695) * tOcc;   /* #906 -15 % */
        vec3 r3Base = diffuseColor.rgb; float r3Skin = 1.0;`)
        .replace('#include <opaque_fragment>', R3_UNLIT_OUT + '\n outgoingLight += totalSpecular * tOcc * uScan * 1.19;   /* #906 -15 % */\n#include <opaque_fragment>');
      this._r3Uniforms(sh);
    };
    mt.customProgramCacheKey = () => 'r3teeth2'; mt.needsUpdate = true;
  }
  _plateGhostHem(mesh, mt) {
    const geo = mesh.geometry; if (!geo || !geo.attributes.position) return;
    if (!geo.attributes.aHemDist) {
      const pos = geo.attributes.position, n = pos.count;
      let xMin = Infinity, xMax = -Infinity;
      for (let i = 0; i < n; i++) { const x = pos.getX(i); if (x < xMin) xMin = x; if (x > xMax) xMax = x; }
      // Measure the true bottom V-hem contour across 16 X columns (immune to split UV/facet seam vertices)
      const BINS = 16, span = Math.max(xMax - xMin, 1e-4), yBot = new Float32Array(BINS).fill(Infinity);
      for (let i = 0; i < n; i++) {
        const b = Math.min(BINS - 1, Math.max(0, Math.floor((pos.getX(i) - xMin) / span * BINS)));
        const y = pos.getY(i); if (y < yBot[b]) yBot[b] = y;
      }
      const dist = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const f = Math.min(BINS - 1, Math.max(0, (pos.getX(i) - xMin) / span * (BINS - 1)));
        const b0 = Math.floor(f), b1 = Math.min(BINS - 1, b0 + 1), t = f - b0;
        const yb = Math.min(yBot[b0], yBot[b1]) * (1 - t) + yBot[b1] * t;
        dist[i] = Math.max(0, pos.getY(i) - yb);
      }
      geo.setAttribute('aHemDist', new THREE.BufferAttribute(dist, 1));
    }
    if (mt.userData.vireHem) return; mt.userData.vireHem = true;
    const prev = mt.onBeforeCompile, prevKey = mt.customProgramCacheKey ? mt.customProgramCacheKey.bind(mt) : null;
    mt.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aHemDist; varying float vHemDist; varying vec3 vHemP;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHemDist = aHemDist; vHemP = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHemDist; varying vec3 vHemP;')
        .replace('#include <dithering_fragment>', `
{ float _hCore = smoothstep(0.018, 0.0, vHemDist);
  float _hBleed = smoothstep(0.055, 0.0, vHemDist);
  if (_hBleed > 0.001) {
    float _hNdv = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
    float _hFr = pow(1.0 - _hNdv, 2.0);
    float _hWeave = 0.76 + 0.24 * sin(vHemP.x * 320.0 + vHemP.z * 160.0);
    vec3 _hCol = mix(vec3(0.32, 0.78, 1.0), vec3(0.96, 0.99, 1.0), clamp(_hCore * 0.8 + _hFr * 0.5, 0.0, 1.0));
    gl_FragColor.rgb += _hCol * (_hCore * 1.45 + _hBleed * (0.40 + 0.85 * _hFr)) * _hWeave;
  } }
#include <dithering_fragment>`);
    };
    mt.customProgramCacheKey = () => (prevKey ? prevKey() + '|' : '') + 'vire-plate-hem-2';
    mt.needsUpdate = true;
  }
  _headWipe(mt) {
    if (!mt || mt.userData.vireHw) return; mt.userData.vireHw = true;
    const U = this.headWipeU, prev = mt.onBeforeCompile, prevKey = mt.customProgramCacheKey ? mt.customProgramCacheKey.bind(mt) : null;
    mt.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      sh.uniforms.uHeadWipe = U;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vHwT;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHwT = clamp((position.y - 1.33) / 0.49, 0.0, 1.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uHeadWipe; varying float vHwT;')
        .replace('#include <dithering_fragment>', `
if (uHeadWipe > 0.001) {
  if (vHwT < uHeadWipe) discard;
  if (uHeadWipe < 0.999) {
    float _hwB = smoothstep(0.065, 0.0, abs(vHwT - uHeadWipe));
    gl_FragColor.rgb += vec3(0.42, 0.90, 1.0) * _hwB * 2.4;
  }
}
#include <dithering_fragment>`);
    };
    mt.customProgramCacheKey = () => (prevKey ? prevKey() + '|' : '') + 'vire-av-hw-1';
    mt.needsUpdate = true;
  }
  setHeadWipe(v) {
    if (!this.headWipeU) return;
    const c = clamp(v, 0, 1);
    this.headWipeU.value = c;
    if (this._headMeshes) { const vis = c < 0.998; for (const o of this._headMeshes) o.visible = vis; }
  }
  _scanU() { return this.r3ScanU || (this.r3ScanU = { value: this._look === 'lit' ? 0.5 : 0.75 }); }   // #824 / #827 LIT = 50 % unlit + 50 % lit; #831 SCAN = 75 % scan + 25 % scene / pano light
  setLook(look) { this._look = look; this._scanU().value = look === 'lit' ? 0.5 : 0.75; }
  setClothes(beanieHex, shirtHex, beanieIdx) {
    this._clothes = [beanieHex, shirtHex, beanieIdx];
    // REAL 3: shade 0 keeps the scan's own navy beanie; other shades recolour the knit
    if (this.r3BeanieMats) for (const m of this.r3BeanieMats) { const v = m.userData.r3b.uBeanie.value; const c = new THREE.Color(beanieHex);
      v.set(c.r, c.g, c.b, beanieIdx ? 1 : 0); }
    if (this.r3ShirtMats && shirtHex != null) for (const m of this.r3ShirtMats) m.userData.r3s.uShirt.value.setHex(shirtHex);
    if (!this.clothesMats) return;
    if (beanieHex != null) this.clothesMats.beanie.forEach(m => { m.color.setHex(beanieHex); m.needsUpdate = true; });
    if (shirtHex != null) this.clothesMats.shirt.forEach(m => { m.color.setHex(shirtHex); m.needsUpdate = true; });
  }
  // #810 DIRRO REAL 2: the beanie's vrTemples morph shows the VR glasses arms tucked under the knit (eased)
  setVrTemples(on, dt = 0.016) {
    const arr = this.morphs && this.morphs.vrTemples; if (!arr) return;
    const t = on ? 1 : 0; this._vrT = this._vrT == null ? t : this._vrT + (t - this._vrT) * Math.min(1, dt * 8);
    for (const [o, k] of arr) o.morphTargetInfluences[k] = this._vrT;
  }
  setShades(on) {
    this._shades = !!on;
    if (this.shadesMeshes) this.shadesMeshes.forEach(o => { o.visible = this._shades; });
  }

  // pose: { head: {p: Vector3 world eye point, q: Quaternion world (XR camera)}, hands: [left, right] each null or
  //   { p: wrist world, f: fingers dir, s: index->pinky dir, joints?: Map name->world pos, curl?: 0..1, curlIndex?: 0..1 } },
  //   floorY (world), mic (0..1), dt
  update(pose) {
    if (!this.ready || !pose || !pose.head) return;
    const { head, hands, floorY = 0, dt = 1 / 60 } = pose, B = this.B;
    const headY = head.p.y - floorY;
    // standing eye height: rises at once, sinks very slowly (so crouching doesn't shrink the avatar)
    this.standEye = this.standEye == null ? Math.max(headY, 1.45) : Math.max(this.standEye - 0.004 * dt, headY);
    const s = clamp(this.standEye / this.restEyeY, 0.8, 1.3);
    // body yaw: follows the head, pulled toward the hands, never more than ~50 deg off the head
    const hf = _v[0].set(0, 0, -1).applyQuaternion(head.q); hf.y = 0;
    let headYaw = hf.lengthSq() > 1e-4 ? Math.atan2(hf.x, hf.z) : (this.yaw ?? 0);
    let tgt = headYaw;
    const hv = (hands || []).filter(Boolean);
    if (hv.length) {
      const mid = _v[1].set(0, 0, 0); hv.forEach(h => mid.add(h.p)); mid.multiplyScalar(1 / hv.length).sub(head.p); mid.y = 0;
      if (mid.lengthSq() > 0.01) { const hy = Math.atan2(mid.x, mid.z); tgt = headYaw + 0.5 * Math.atan2(Math.sin(hy - headYaw), Math.cos(hy - headYaw)); }
    }
    if (this.yaw == null) this.yaw = tgt;
    let dy = Math.atan2(Math.sin(tgt - this.yaw), Math.cos(tgt - this.yaw));
    this.yaw += dy * Math.min(1, dt * 3);
    dy = Math.atan2(Math.sin(this.yaw - headYaw), Math.cos(this.yaw - headYaw)); if (Math.abs(dy) > 0.9) this.yaw = headYaw + Math.sign(dy) * 0.9;
    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);   // right of the body
    // hips under / behind the head; follow lazily, crouch when the head drops well below standing height
    const want = head.p.clone().addScaledVector(fwd, -(this.restEye.z * this.fwdSign) * s); want.y = 0;
    if (!this.hipsXZ) this.hipsXZ = want.clone();
    const off = want.clone().sub(this.hipsXZ), dist = off.length();
    if (dist > 0.22) this.hipsXZ.addScaledVector(off, (dist - 0.22) / dist);
    this.hipsXZ.lerp(want, Math.min(1, dt * 1.2));
    const drop = Math.max(0, this.standEye - headY - 0.12) * 0.85;
    // root (world): yaw so the avatar faces fwd, feet at the floor
    const rootYaw = Math.atan2(fwd.x, fwd.z) + (this.fwdSign > 0 ? 0 : Math.PI);
    const rootQw = _q[0].setFromAxisAngle(UP, rootYaw);
    const rigQ = this.rig.getWorldQuaternion(_q[1]);
    this.root.quaternion.copy(rigQ.clone().invert().multiply(rootQw));
    this.root.scale.setScalar(s);
    const rootW = new THREE.Vector3(this.hipsXZ.x, floorY - drop, this.hipsXZ.z);
    this.root.position.copy(this.rig.worldToLocal(rootW.clone()));
    for (const [b, q] of this.bind) b.quaternion.copy(q);
    this.root.updateMatrixWorld(true);
    // spine: bend the chain so hips -> eyes points at the real eyes
    const eyeW = () => worldP(B.LeftEye, _v[2]).add(worldP(B.RightEye, _v[3])).multiplyScalar(0.5);
    const hipsW = worldP(B.Hips, new THREE.Vector3());
    const cur = eyeW().sub(hipsW).normalize(), des = head.p.clone().sub(hipsW).normalize();
    const qs = new THREE.Quaternion().setFromUnitVectors(cur, des);
    const ang = 2 * Math.acos(clamp(Math.abs(qs.w), -1, 1)); if (ang > 1.1) qs.slerp(new THREE.Quaternion(), 1 - 1.1 / ang);
    const third = new THREE.Quaternion().slerp(qs, this.noBody ? 0.14 : 1 / 3);
    for (const n of ['Spine', 'Spine1', 'Spine2']) rotWorld(B[n], third);
    // neck takes 40 % of the head's turn, head the rest (exact)
    // rq.* are root-space rest orientations. At rest the camera would be rootQ * F and the head rootQ * rq.Head,
    // so head = camera * F^-1 * rq.Head (the root's turn cancels out)
    const HdW = head.q.clone().multiply(this.Finv).multiply(this.rq.Head);
    const Hc = worldQ(B.Head, new THREE.Quaternion());
    const delta = HdW.clone().multiply(Hc.clone().invert());
    rotWorld(B.Neck, new THREE.Quaternion().slerp(delta, 0.4));
    setWorldQ(B.Head, HdW);
    // put the avatar's eyes exactly on the real eyes
    const err = head.p.clone().sub(eyeW());
    this.root.position.add(err.applyQuaternion(rigQ.clone().invert()));
    this.root.updateMatrixWorld(true);
    // #813 DJ eye-contact tracking toward GOPRO 2: follow up to +/-10 deg N/S/E/W relative to headset,
    // smoothly returning to headset forward gaze once outside 10 deg.
    if (B.LeftEye && B.RightEye) {
      let tgtYaw = 0, tgtPitch = 0;
      if (pose.lookAt) {
        _ev1.copy(pose.lookAt).sub(head.p).applyQuaternion(_eq1.copy(head.q).invert());
        const fwdD = -_ev1.z;
        if (fwdD > 0.05) {
          const rawYaw = Math.atan2(-_ev1.x, fwdD);
          const rawPitch = Math.atan2(_ev1.y, Math.hypot(_ev1.x, fwdD));
          const lim = this.eyeLocked ? EYE_REL : EYE_MAX;
          if (Math.abs(rawYaw) <= lim && Math.abs(rawPitch) <= lim) {
            this.eyeLocked = true;
            tgtYaw = clamp(rawYaw, -EYE_MAX, EYE_MAX);
            tgtPitch = clamp(rawPitch, -EYE_MAX, EYE_MAX);
          } else {
            this.eyeLocked = false;
          }
        } else {
          this.eyeLocked = false;
        }
      } else {
        this.eyeLocked = false;
      }
      const ek = 1 - Math.exp(-dt * (this.eyeLocked ? 12 : 5.5));
      this.eyeYaw += (tgtYaw - this.eyeYaw) * ek;
      this.eyePitch += (tgtPitch - this.eyePitch) * ek;
      if (Math.abs(this.eyeYaw) > 1e-4 || Math.abs(this.eyePitch) > 1e-4) {
        const headUp = _ev2.set(0, 1, 0).applyQuaternion(head.q);
        const headRight = _ev3.set(1, 0, 0).applyQuaternion(head.q);
        const dqEye = _eq2.setFromAxisAngle(headUp, this.eyeYaw).multiply(_eq3.setFromAxisAngle(headRight, this.eyePitch));
        rotWorld(B.LeftEye, dqEye);
        rotWorld(B.RightEye, dqEye);
      }
    }
    // arms & legs (skipped for no-body raggy-tee avatar: floating ghost-glove hands handle all hand motion)
    if (!this.noBody) {
    const down = new THREE.Vector3(0, -1, 0);
    ['Left', 'Right'].forEach((side, i) => {
      const up = B[side + 'Arm'], lo = B[side + 'ForeArm'], hb = B[side + 'Hand']; if (!up || !lo || !hb) return;
      const h = hands && hands[i], sh = worldP(up, new THREE.Vector3()), sgn = i ? 1 : -1;   // left hand on the body's left (-right)
      let T;
      if (h) T = h.p.clone();
      else T = sh.clone().addScaledVector(down, 0.55 * s).addScaledVector(right, sgn * 0.08 * s).addScaledVector(fwd, 0.08 * s);
      if (!this.arm[i]) this.arm[i] = T.clone();
      this.arm[i].lerp(T, Math.min(1, dt * (h ? 25 : 4)));
      const pole = sh.clone().addScaledVector(down, 0.5).addScaledVector(right, sgn * 0.35).addScaledVector(fwd, -0.35);
      twoBone(up, lo, hb, this.arm[i], pole);
      const rh = this.restHand[i];
      if (h && rh) {
        setWorldQ(hb, basisQ(h.f, h.s, new THREE.Quaternion()).multiply(rh.inv).multiply(rh.q));
        this.fingers(side, i, h);
      }
    });
    // legs: feet planted under the hips, knees forward
    ['Left', 'Right'].forEach((side, i) => {
      const ul = B[side + 'UpLeg'], lg = B[side + 'Leg'], ft = B[side + 'Foot']; if (!ul || !lg || !ft) return;
      const sgn = i ? 1 : -1;
      const want = new THREE.Vector3(this.hipsXZ.x, floorY + this.ankleY * s, this.hipsXZ.z).addScaledVector(right, sgn * 0.11 * s);
      if (!this.foot[i] || this.foot[i].distanceTo(want) > 0.3) this.foot[i] = want.clone();
      this.foot[i].lerp(want, Math.min(1, dt * 4));
      const hp = worldP(ul, new THREE.Vector3());
      twoBone(ul, lg, ft, this.foot[i], hp.clone().addScaledVector(fwd, 0.6).addScaledVector(down, 0.4));
      setWorldQ(ft, new THREE.Quaternion().setFromAxisAngle(UP, rootYaw).multiply(this.rq[side + 'Foot']));
    });
    }
    // Real-time formant viseme lip-sync + natural auto-blinking (#793)
    const setM = (name, val) => { const arr = this.morphs && this.morphs[name]; if (!arr) return; for (const [o, k] of arr) o.morphTargetInfluences[k] = val; };
    const vis = pose.vis;
    const mv = clamp(((vis ? vis.rms : (pose.mic || 0)) - 0.018) * 4.2, 0, 1);
    this.mouthV += (mv - this.mouthV) * Math.min(1, dt * (mv > this.mouthV ? 28 : 12));
    if (vis && vis.v15 && this.morphs && (this.morphs.jawOpen || this.morphs.mouthFunnel)) {
      // Gemini_NEON #852 On-Quest MFCC 15-Oculus-Viseme -> 11 ARKit mouth morphs + brow with fast attack / co-articulation release
      // v15: [0:sil, 1:PP, 2:FF, 3:TH, 4:DD, 5:kk, 6:CH, 7:SS, 8:nn, 9:RR, 10:aa, 11:E, 12:ih, 13:oh, 14:ou]
      // #902 targets come from lipsync.js mouthOfVis (same numbers the VOICE CAL page draws); 7 more shapes on CYBERDIRRO PLATE
      const tm = mouthOfVis(vis.v15);
      if (this.ownExtents) for (const k in tm) tm[k] = Math.min(1, tm[k] / 0.58);
      const sp = clamp((vis.rms - 0.014) * 4.2, 0, 1);
      tm.br = clamp((sp - 0.45) * 0.65, 0, 0.35);
      const m15 = this._m15 || (this._m15 = {});
      for (const k in tm) { const cur = m15[k] || 0, tgt = tm[k]; m15[k] = cur + (tgt - cur) * Math.min(1, dt * (tgt > cur ? 34 : 15)); }
      setM('jawOpen', m15.jaw); setM('mouthOpen', m15.jaw);
      setM('mouthFunnel', m15.fun); setM('mouthPucker', m15.puck);
      setM('mouthStretchLeft', m15.str); setM('mouthStretchRight', m15.str);
      setM('mouthSmileLeft', m15.sm); setM('mouthSmileRight', m15.sm);
      setM('mouthClose', m15.cl); setM('mouthPressLeft', m15.pr); setM('mouthPressRight', m15.pr);
      setM('mouthRollLower', m15.rl); setM('mouthRollUpper', m15.ru);
      setM('mouthLowerDownLeft', m15.ld); setM('mouthLowerDownRight', m15.ld);
      setM('mouthUpperUpLeft', m15.uu); setM('mouthUpperUpRight', m15.uu);
      setM('mouthShrugLower', m15.shl); setM('mouthShrugUpper', m15.shu);
      setM('jawForward', m15.jf);
      setM('browInnerUp', m15.br);
    } else if (vis && this.morphs && (this.morphs.jawOpen || this.morphs.mouthFunnel)) {
      const sp = clamp((vis.rms - 0.015) * 4.5, 0, 1);
      const sum = vis.lo + vis.mid + vis.hi + 1e-4;
      const rLo = vis.lo / sum, rMid = vis.mid / sum, rHi = vis.hi / sum;
      // Map live speech formants to ARKit mouth visemes:
      // AA/AH (open vowel), OO/OH (round low formant), EE/IH (wide mid formant), S/F/V/T (high fricative)
      // #836 (owner) all shapes ~25 % softer (VK); S / F: teeth nearly together, lips a little wide, hardly any roll;
      // M (vis.nasal, a hum through the nose): lips closed and lightly pressed, jaw shut.
      const VK = 0.72, nas = clamp(vis.nasal || 0, 0, 1), opn = 1 - nas;
      const tOpen  = clamp(sp * (0.35 + 0.95 * rLo + 0.55 * rMid - 0.45 * rHi), 0, 0.85) * opn * (1 - 0.6 * clamp((rHi - 0.24) * 3, 0, 1));
      const tRound = clamp(sp * Math.max(0, (rLo - 0.36) * 2.2) * (1 - rHi * 1.4), 0, 0.72) * opn;
      const tWide  = clamp(sp * Math.max(0, (rMid - 0.28) * 2.1), 0, 0.58) * opn;
      const tFric  = clamp(sp * Math.max(0, (rHi - 0.24) * 2.4), 0, 0.65) * opn;
      const tBrow  = clamp((sp - 0.45) * 0.65, 0, 0.35);
      const tNas   = clamp(nas * Math.min(1, sp * 3 + 0.3), 0, 1);
      const vv = this.visV;
      const sm = (cur, tgt) => cur + (tgt - cur) * Math.min(1, dt * (tgt > cur ? 28 : 13));
      vv.open = sm(vv.open, tOpen); vv.round = sm(vv.round, tRound);
      vv.wide = sm(vv.wide, tWide); vv.fric = sm(vv.fric, tFric); vv.brow = sm(vv.brow, tBrow); vv.nas = sm(vv.nas || 0, tNas);
      setM('jawOpen', vv.open * 0.78 * VK);
      setM('mouthOpen', vv.open * 0.80 * VK);
      setM('mouthFunnel', vv.round * 0.65 * VK);
      setM('mouthPucker', vv.round * 0.55 * VK);
      setM('mouthStretchLeft', (vv.wide * 0.55 + vv.fric * 0.22) * VK);
      setM('mouthStretchRight', (vv.wide * 0.55 + vv.fric * 0.22) * VK);
      setM('mouthSmileLeft', vv.wide * 0.28 * VK);
      setM('mouthSmileRight', vv.wide * 0.28 * VK);
      setM('mouthClose', (vv.fric * 0.15 + vv.nas * 0.2) * VK);
      setM('mouthRollLower', (vv.fric * 0.08 + vv.nas * 0.08) * VK);
      setM('mouthPressLeft', (vv.fric * 0.08 + vv.nas * 0.4) * VK);
      setM('mouthPressRight', (vv.fric * 0.08 + vv.nas * 0.4) * VK);
      setM('browInnerUp', vv.brow);
    } else {
      for (const [o, k] of this.mouth) o.morphTargetInfluences[k] = this.mouthV * 0.8;
    }
    // Natural auto-blinking (every 2.6 - 5.4s, with occasional natural double-blink)
    if (this.morphs && (this.morphs.eyeBlinkLeft || this.morphs.eyeBlinkRight)) {
      let blinkV = 0;
      if (this.blinkPhase >= 0) {
        this.blinkPhase += dt;
        const dur = 0.14;
        if (this.blinkPhase < 0.06) blinkV = this.blinkPhase / 0.06;
        else if (this.blinkPhase < dur) blinkV = 1 - (this.blinkPhase - 0.06) / (dur - 0.06);
        else {
          this.blinkPhase = -1;
          this.blinkT = this.blinkDbl ? 0.12 : (2.6 + Math.random() * 2.8);
          this.blinkDbl = !this.blinkDbl && Math.random() < 0.15;
        }
      } else {
        this.blinkT -= dt;
        if (this.blinkT <= 0) this.blinkPhase = 0;
      }
      // #815 wink (left controller Y): left eye closes softly, left mouth corner lifts and lingers
      let wv = 0, sv = 0;
      if (this.winkT >= 0) {
        const t = (this.winkT += dt);
        wv = t < 0.09 ? t / 0.09 : t < 0.32 ? 1 : t < 0.52 ? 1 - (t - 0.32) / 0.2 : 0;
        sv = t < 0.15 ? t / 0.15 : t < 0.75 ? 1 : t < 1.15 ? 1 - (t - 0.75) / 0.4 : 0;
        if (t >= 1.15) this.winkT = -1;
      }
      setM('eyeBlinkLeft', Math.max(blinkV, wv * 0.92));
      setM('eyeBlinkRight', blinkV);
      // #825 (owner) the left mouth corner opens and closes with the wink itself, to 0.675 (was a 0.32 lift that lingered)
      if (wv > 0 || this._smW) { setM('mouthSmileLeft', (vis ? this.visV.wide * 0.28 * 0.72 : 0) + wv * 0.675); setM('cheekSquintLeft', wv * (this.ownExtents ? 1 : 0.6)); setM('noseSneerLeft', wv * (this.ownExtents ? 0.4 : 0.15)); this._smW = wv > 0; }   // #902 cheek and nose join the wink
    }
  }
  fingers(side, i, h) {
    const B = this.B;
    if (h.joints) {   // hand tracking: each finger bone along the tracked bone
      for (const [name, js] of FINGERS) for (let k = 0; k < 3; k++) {
        const bone = B[side + 'Hand' + name + (k + 1)], child = B[side + 'Hand' + name + (k + 2)];
        const a = h.joints.get(js[k]), b = h.joints.get(js[k + 1]);
        if (bone && child && a && b) aimDir(bone, child, b.clone().sub(a));
      }
      return;
    }
    // controller / no joints: curl the fingers toward the palm (grip), index by the trigger
    const f = h.f.clone().normalize(), sd = h.s.clone().normalize();
    const palm = i === 0 ? new THREE.Vector3().crossVectors(sd, f) : new THREE.Vector3().crossVectors(f, sd);
    const axis = new THREE.Vector3().crossVectors(f, palm).normalize();
    for (const [name] of FINGERS) {
      const c = name === 'Index' ? (h.curlIndex ?? h.curl ?? 0.2) : name === 'Thumb' ? (h.curl ?? 0.2) * 0.4 : (h.curl ?? 0.2);
      const dq = new THREE.Quaternion().setFromAxisAngle(axis, c * 0.75);
      for (let k = 1; k <= 3; k++) { const b = B[side + 'Hand' + name + k]; if (b) rotWorld(b, dq); }
    }
  }
}

// Gather the DJ's pose from WebXR (head = XR camera, hands = joints or controller grips)
const HANDS_J = ['wrist', ...FINGERS.flatMap(f => f[1])];
export function xrPose(renderer, inputs) {
  const xc = renderer.xr.getCamera(); xc.updateMatrixWorld();
  const head = { p: new THREE.Vector3().setFromMatrixPosition(xc.matrixWorld), q: xc.getWorldQuaternion(new THREE.Quaternion()) };
  const hands = [null, null];
  for (const st of inputs || []) {
    if (!st || !st.connected || !st.source) continue;
    const i = st.source.handedness === 'left' ? 0 : st.source.handedness === 'right' ? 1 : -1; if (i < 0) continue;
    if (st.isHand) {
      const J = st.hand.joints; if (!J || !J.wrist || !J.wrist.visible) continue;
      const joints = new Map();
      for (const n of HANDS_J) { const j = J[n]; if (j && j.visible) joints.set(n, j.getWorldPosition(new THREE.Vector3())); }
      const w = joints.get('wrist'), mp = joints.get('middle-finger-phalanx-proximal'), ip = joints.get('index-finger-phalanx-proximal'), pp = joints.get('pinky-finger-phalanx-proximal');
      if (!w || !mp || !ip || !pp) continue;
      hands[i] = { p: w, f: mp.clone().sub(w), s: pp.clone().sub(ip), joints };
    } else if (st.ctlHand && st.ctlHand.ready && st.ctlHand.root.visible && st.ctlHand.args) {
      // #469 (owner) the robot's hand = the drawn hand (3D hand / glove, or the hidden one in CONTROLLER look): its 25
      // joints, after the pinch slide and HAND FIT / PINCH FIT, so the robot touches what the DJ touches
      const h = st.ctlHand; h.root.updateMatrixWorld(true);
      const J = new Map(); for (const n in h.bones) J.set(n, h.bones[n].getWorldPosition(new THREE.Vector3()));
      const e = skinHandEntry(J); if (e) { hands[i] = e; continue; }
    }
    if (!st.isHand && st.grip && !hands[i]) {
      st.grip.updateMatrixWorld();
      const gq = st.grip.getWorldQuaternion(new THREE.Quaternion()), gp = st.grip.getWorldPosition(new THREE.Vector3());
      const gp2 = st.source.gamepad, bt = gp2 && gp2.buttons;
      hands[i] = {
        p: gp.clone().add(new THREE.Vector3(0, 0, 0.07).applyQuaternion(gq)),   // wrist sits a little behind the grip centre
        f: new THREE.Vector3(0, -0.35, -1).applyQuaternion(gq), s: new THREE.Vector3(0, -1, 0.25).applyQuaternion(gq),
        curl: bt && bt[1] ? 0.25 + 0.75 * bt[1].value : 0.3, curlIndex: bt && bt[0] ? 0.15 + 0.85 * bt[0].value : 0.2,
        tip: st.tip ? st.tip.clone() : null,   // #247: the blue tip ball; the robot's index fingertip is put on it
      };
    }
  }
  return { head, hands };
}

// Desktop (no headset): a DJ standing at the decks, nodding, left hand on deck A, right hand on the mixer
export function demoPose(rig, gear, t) {
  const L = (x, y, z) => rig.localToWorld(new THREE.Vector3(x, y, z));
  const rq = rig.getWorldQuaternion(new THREE.Quaternion());
  const bob = Math.sin(t * Math.PI * 2 * 2.1);   // ~126 BPM nod
  const mx = gear.mixer.x, mz = gear.mixer.z, a = gear.deckA, top = gear.top;
  const head = {
    p: L(mx + 0.05 + 0.03 * Math.sin(t * 0.7), 1.62 + 0.012 * bob, mz + 0.38),
    q: rq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55 + 0.05 * bob, 0.15 * Math.sin(t * 0.4), 0, 'YXZ'))),
  };
  const sc = Math.sin(t * 3.1);   // scratch back and forth on deck A's record edge
  // #248: wrists 4 cm higher (the demo's fingertips sat 2 to 4 cm under the plinth and mixer tops)
  const lp = L(a.x + 0.06 + 0.04 * sc, top + 0.11, a.z + 0.13 + 0.02 * Math.cos(t * 3.1));
  const rp = L(mx + 0.02 + 0.05 * Math.sin(t * 0.9), top + 0.10, mz + 0.14);
  const d = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(rq);
  return { head, hands: [
    { p: lp, f: d(0.15, -0.45, -1), s: d(-1, 0, 0.1), curl: 0.3, curlIndex: 0.25 },
    { p: rp, f: d(-0.1, -0.5, -1), s: d(1, 0, 0.1), curl: 0.45, curlIndex: 0.3 },
  ] };
}

// The DJ CAM: renders the stage (with the avatar) from the active GoPro angle into a 16:9 texture
export const CAM_PRESETS = {
  // #530 gemini_argon_: FRONT and FADERS removed; only the two movable GoPro angles remain here
  gopro: { label: 'GOPRO', fov: 46 }, gopro2: { label: 'GOPRO2', fov: 62 }, cabin: { label: 'DIRRODJ CAM', fov: 46 },   // #908 the whole cabin from the front
};
export class DjCam {
  constructor(renderer, rig) {
    this.renderer = renderer; this.rig = rig;
    this.cam = new THREE.PerspectiveCamera(46, 16 / 9, 0.008, 40); this.cam.layers.enable(AV_LAYER); rig.add(this.cam);   // #939 8 mm near plane (was 5 cm) for macro close-ups
    this.cam.layers.enable(1);   // #934 DOME 3D in the headset puts the dome's left eye on layer 1 (skybox.setStereo): the GoPro screens / GOPRO 2 rec / CYCLOWALL cam show it (same as #933 for the PREVIEW)
    const half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    this.rt = new THREE.WebGLRenderTarget(1024, 576, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 });
    this.rt.texture.name = 'djcam';
    this.rt.texture.generateMipmaps = false; this.rt.texture.minFilter = THREE.LinearFilter;
    this.preset = 'gopro'; this.n = 0; this.t = 0; this.lastMs = 0; this.ms = 0;
  }
  setSize(w, h) {   // #795 bump to 1280x720 while GOPRO 2 is recording, restore 1024x576 on stop
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
  }
  aimAt(gear, dj) {   // fallback rig-local positions if no GoPro object is active
    const now = performance.now(), k = this.zT ? Math.min(1, (now - this.zT) / 2000) : 1; this.zT = now;
    this.zs = this.zs == null ? dj.z : this.zs + (dj.z - this.zs) * k;
    const m = gear.mixer, top = gear.top, z = this.zs;
    let P = {
      gopro: [[m.x, top + 0.3, m.z - 0.55], [m.x, top + 0.36, z]],
      gopro2: [[m.x, top + 1.4, m.z], [m.x, top, m.z]],
    }[this.preset] || [[m.x, top + 0.3, m.z - 0.55], [m.x, top + 0.36, z]];
    if (this.preset === 'cabin') {   // #908 DIRRODJ CAM: the whole cabin from the audience side, framed to hold the holoscroller (3.4 m), the DJ, the dude and the decks
      const f = this.fit || {}, sy = f.y != null ? f.y : 1.15, sz = m.z - (f.out != null ? f.out : 0.5), hw = Math.max(1.85, (f.w || 3.4) / 2 + 0.15);
      const lo = Math.min(0.25, sy - 0.3), hi = Math.max(2.05, sy + 0.35), cy = (lo + hi) / 2, cx = m.x + (f.dx || -0.12);
      const asp = this.cam.aspect || 16 / 9, tv = Math.tan(23 * Math.PI / 180), dW = hw / (tv * asp), dH = (hi - lo) / 2 / tv - 1.1;
      const d = Math.max(dW, dH, 1.6);
      P[0] = [cx, cy + 0.05, sz - d]; P[1] = [cx, cy - 0.02, m.z];
      { const t = performance.now() / 1000, n = (a, b, c) => Math.sin(t * a + c) * 0.6 + Math.sin(t * b + c * 1.7) * 0.4;   // #912 operator on a shoulder rig: slow sway, never still
        P[0][0] += 0.012 * n(0.31, 0.73, 1.1); P[0][1] += 0.008 * n(0.43, 0.91, 2.3); P[0][2] += 0.006 * n(0.27, 0.62, 3.7);
        P[1][0] += 0.010 * n(0.37, 0.83, 4.1); P[1][1] += 0.007 * n(0.29, 0.77, 5.3); }
    }
    this.cam.position.set(P[0][0], P[0][1], P[0][2]);
    this.cam.updateMatrixWorld();
    this.aimRig = (this.aimRig || new THREE.Vector3()).set(...P[1]);   // #918 rig-local aim point (the cabin push blends from it)
    this.cam.lookAt(this.rig.localToWorld(new THREE.Vector3(...P[1])));
    if (this.preset === 'cabin') { const t = performance.now() / 1000; this.cam.rotateZ(0.0035 * Math.sin(t * 0.41 + 0.7) + 0.002 * Math.sin(t * 1.13)); }   // #912 a little roll
    const fov = (CAM_PRESETS[this.preset] || CAM_PRESETS.gopro).fov; if (this.cam.fov !== fov) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  // every: render one frame in `every` (90 Hz headset / 3 = 30 fps); when minMs > 0 (#940 GOPRO 2 24 fps rec),
  // gate by elapsed time instead of frame count so 36-50 Hz ASW dips don't divide the recording down to 12 fps.
  render(scene, dt, every, prep, minMs = 0) {
    this.t += dt;
    const t0 = performance.now();
    if (minMs > 0) {
      if (t0 - this.lastMs < minMs) return false;
    } else if (++this.n % every) return false;
    this.lastMs = t0;
    const r = this.renderer;
    const prevRT = r.getRenderTarget(), prevXR = r.xr.enabled, prevSh = r.shadowMap.autoUpdate;
    const undo = prep ? prep() : null;
    try {
      r.xr.enabled = false; r.shadowMap.autoUpdate = false;
      r.setRenderTarget(this.rt); r.clear(); r.render(scene, this.cam);
    } finally {
      r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevSh; r.setRenderTarget(prevRT);
      if (undo) undo();
    }
    this.ms = this.ms * 0.9 + (performance.now() - t0) * 0.1;
    return true;
  }
}
