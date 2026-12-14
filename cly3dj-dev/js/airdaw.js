// #1013 AIR DAW: a holographic 4-lane panel in mid air for the LOOP MASTER. Lane 1 = the BED (the loop that plays),
// lanes 2-4 = VOX 1-3 clips on a timeline as long as the bed. The worklet fires the clips sample-exact against the
// bed's playhead (deck-worklet.js Looper.arr); this panel only shows and edits the arrangement held by main.js.
// Trigger (hands: pinch) on the panel: a clip's middle = move, its edges = trim, held 0.6 s then dragged = a copy,
// its corner X = delete, an empty spot on a VOX lane = place the whole sample there. The ruler's IN / OUT markers
// set the part of the bed that loops. Grip on the panel = move it; a second grip = resize. One panel mesh + a
// playhead bar: 2 draw calls; the canvas is redrawn only on edits and when a lane starts / stops.
// #1018 only the two side tray handles move it (grip) / size it (a second grip on the other handle). GRIP on a clip or the
// BED = pull it out into a glass tube in mid air; GRIP the tube's ends to stretch / squeeze it (varispeed, like a record's
// pitch), its middle to move it, let go of it at the panel = back in. GRIP a clip's edge on the track = stretch it there.
// Master BPM dial above BED: drag = coarse, - / + = 0.1, tap the middle = type it.
import * as THREE from 'three';
import { peaks } from './loopbank.js';

const CW = 1024, CH = 470, PW = 0.96, PH = PW * CH / CW;
const TX0 = 112, TX1 = 1010, RU = [46, 78], LY0 = 84, LH = 86, LG = 4;
const COL = ['#7fe9ff', '#7fe9ff', '#7fe9ff', '#7fe9ff'], HOT = '#ffd65a', NAME = ['BED', 'VOX 1', 'VOX 2', 'VOX 3'];
export const GRIDS = ['BAR', 'BEAT', '1/16', 'OFF'];
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();
const HX = PW / 2 + 0.032, MD = { x: 56, y: 33, r: 27, by: 58 };   // #1018 tray handle x (panel metres); the master BPM dial (canvas px)
const TR = 0.028, LBW = 0.17, LBH = 0.048;   // #1018 tube radius, its label (metres)
const rateTxt = (r, bpm) => { const p = (r - 1) * 100, sg = p > 0.04 ? '+' : p < -0.04 ? '−' : '±'; return (bpm ? bpm.toFixed(1) + ' ' : '') + sg + Math.abs(p).toFixed(1) + ' %' + (bpm ? ' = ' + (bpm * r).toFixed(1) : ''); };
function dotTex() { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); }
let TGEO = null;   // #1018 shared tube parts
function tubeParts() {
  if (TGEO) return TGEO;
  const glass = new THREE.CylinderGeometry(TR, TR, 1, 28, 1, true); glass.rotateZ(-Math.PI / 2);
  const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vX; void main(){ vX = position.x; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uT; varying vec3 vN; varying vec3 vV; varying float vX; void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = 0.04 + 0.62 * pow(f, 2.4) + 0.05 * smoothstep(0.92, 1.0, sin(vX * 40.0 - uT * 3.0)); gl_FragColor = vec4(vec3(0.45, 0.9, 1.0) * a, a); }' });
  const cap = new THREE.SphereGeometry(TR, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2); cap.rotateZ(-Math.PI / 2);   // #1018b closed capsule ends in the same glass (dome toward +x)
  const cm = gm;
  const plane = new THREE.PlaneGeometry(1, 1);
  TGEO = { glass, gm, cap, cm, plane }; return TGEO;
}

export class AirDaw {
  // api: { arr (main's arrangement object), bed() -> { L, len, beat } | null, pad(i) -> slot | null, playT() -> seconds | null,
  //        padOn(i), active(), changed(final), buzz(), userLayer }
  constructor(rig, home, api) {
    this.rig = rig; this.home = home; this.api = api;
    this.cv = document.createElement('canvas'); this.cv.width = CW; this.cv.height = CH;
    this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    // #1013b same look as the DirroVJdude's desk: a translucent dark-blue glass panel, cyan rim, plain colours (no scanlines)
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });   // #1016 seen (mirrored) from the audience side too, like the DirroVJdude's desk
    this.obj = new THREE.Group(); this.obj.name = 'airDaw';
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), this.mat); this.panel.renderOrder = 8; this.obj.add(this.panel);
    const ph = (RU[0] - (LY0 + 4 * (LH + LG))) / CH * PH;
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(0.0028, -ph), new THREE.MeshBasicMaterial({ color: 0xffd65a, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    this.head.position.set(0, PH / 2 - ((RU[0] + LY0 + 4 * (LH + LG)) / 2) / CH * PH, 0.002); this.head.renderOrder = 9; this.obj.add(this.head);
    this.obj.visible = false; rig.add(this.obj);
    // #1016 the grab's flight: a stream of points from the record's stylus to the growing clip, each carrying a level from
    // the take as an up / down offset, so it reads as a waveform travelling into the lane. One draw call, only while grabbing.
    this.fN = 900; const fg = new THREE.BufferGeometry();   // #1018 a continuous waveform of round dots (was 320 square points)
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.fN * 3), 3)); fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.fN * 3), 3));
    this.flowPts = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.0099, map: dotTex(), alphaTest: 0.02, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.flowPts.frustumCulled = false; this.flowPts.visible = false; this.flowPts.renderOrder = 10; rig.add(this.flowPts);
    this.fT = 0; this.fFade = 0; this.fH = new Float32Array(160); this.fHw = 0;   // #1018 the take's level, one entry a frame (the wave's envelope travels along the arc)
    // #1018 tray handles: one bar each side, outside the panel. Only these move / size the panel.
    const hm = new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });
    this.handles = [-1, 1].map(sd => { const g = new THREE.Group(), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, PH * 0.72, 12), hm), st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.006), hm);
      bar.position.x = sd * HX; g.add(bar); for (const yy of [-1, 1]) { const b = st.clone(); b.position.set(sd * (PW / 2 + 0.013), yy * PH * 0.33, 0); g.add(b); } this.obj.add(g); return g; });
    this.tubes = []; this.tgrip = new Map(); this.gid = 0;   // #1018 pulled-out clips / the BED, and the grips holding them
    this.on = false; this.cam = true; this.t = 0; this.dim = 1; this.mTap = 0; this.idle = 0; this.drag = null; this.dirty = true; this.drawT = 0; this.sendT = 0;
    this.lanesOn = [false, false, false]; this.armed = [false, false, false]; this.cursor = 0; this.blink = false; this.undo = []; this.pk = new WeakMap(); this.clearArm = 0;   // #1015 R (arm) per VOX lane; the parked playhead while the bed is stopped
    this._restore();
  }
  // ---------- placement ----------
  _restore() {
    try {
      const d = JSON.parse(localStorage.getItem('vire.airdaw') || 'null');
      if (d && d.p) { this.obj.position.fromArray(d.p); this.obj.quaternion.fromArray(d.q); this.obj.scale.setScalar(d.s || 1); this.placed = true; }
      if (d && d.cam === false) this.cam = false;
    } catch {}
    this._layers();
  }
  save() { try { localStorage.setItem('vire.airdaw', JSON.stringify({ p: this.obj.position.toArray(), q: this.obj.quaternion.toArray(), s: this.obj.scale.x, cam: this.cam })); } catch {} }
  reset() {
    const h = this.home(), fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), h.yaw);
    this.obj.position.copy(h.p).addScaledVector(fwd, 0.28); this.obj.position.y = h.y;
    this.obj.rotation.set(-0.12, h.yaw, 0, 'YXZ'); this.obj.scale.setScalar(1); this.placed = true; this.save();
  }
  setOn(v) { this.on = !!v; if (this.on && !this.placed) this.reset(); this.obj.visible = this.on; for (const T of this.tubes) T.g.visible = this.on; this.dirty = true; this.dim = 1; this.idle = 0; }
  _layers() { const L = this.cam ? 0 : (this.api.userLayer || 7); this.panel.layers.set(L); this.head.layers.set(L); if (this.flowPts) this.flowPts.layers.set(L);
    for (const h of this.handles || []) h.traverse(o => o.layers.set(L)); for (const T of this.tubes || []) T.g.traverse(o => o.layers.set(L)); }
  // the prop interface (xr.js ctx.props): grip moves, a second grip stretches, trigger / pinch edits (knob)
  hit(P) { if (!this.on) return false; const l = this._local(P); return Math.abs(Math.abs(l.x) - HX) < 0.04 && Math.abs(l.y) < PH * 0.42 && Math.abs(l.z) < 0.06; }   // #1018 the tray handles only
  grab() { this.held = true; }
  hold(world) { this.rig.updateMatrixWorld(); _m.copy(this.rig.matrixWorld).invert().multiply(world); _m.decompose(this.obj.position, this.obj.quaternion, _s); }
  release() { this.held = false; this.save(); }
  scaleTo(s) { this.obj.scale.setScalar(Math.min(3, Math.max(0.5, s))); }
  _local(P) { this.obj.updateMatrixWorld(); const l = this.obj.worldToLocal(_v.copy(P)); return l; }   // panel metres (scale undone)
  _toC(P, free) {
    const l = this._local(P); if (!free && (Math.abs(l.z) > 0.04 || Math.abs(l.x) > PW / 2 || Math.abs(l.y) > PH / 2)) return null;
    return { x: (l.x / PW + 0.5) * CW, y: (0.5 - l.y / PH) * CH };
  }
  knob(P) { if (!this.on) return false; const c = this._toC(P); return !!c && c.x > 12 && c.x < CW - 12 && c.y > 3 && c.y < CH - 4; }   // the outer rim stays for a pinch to move the panel
  knobMove(P) {
    const d = this.drag;
    if (d && d.kind === 'tube') { this.gripMove(d.id, P); return; }
    if (d && (d.kind === 'move' || d.kind === 'pend') && Math.abs(this._local(P).z) > 0.07) {   // #1018 pulled off the panel: the clip goes into a tube in the hand
      d.C.at = d.at0; const id = this._pull({ C: d.C }, P); if (id) { this.undo.pop(); this.drag = { kind: 'tube', id }; return; }
    }
    const c = this._toC(P, true); if (!this.drag) this._begin(c); else this._move(c);
  }
  knobEnd() { const d = this.drag; if (d && d.kind === 'tube') { this.drag = null; this.gripEnd(d.id); return; } this._end(); }
  // ---------- time ----------
  _bed() { return this.api.bed(); }
  _T() { const B = this._bed(); return B ? B.len : 16; }
  _beat() { const B = this._bed(); return B && B.beat ? B.beat : this._T() / 32; }
  _tx(t) { return TX0 + t / this._T() * (TX1 - TX0); }
  _xt(x) { return (x - TX0) / (TX1 - TX0) * this._T(); }
  _snap(t, fine) {
    const A = this.api.arr, g = A.grid || 'BEAT'; if (g === 'OFF') return t;
    let st = g === 'BAR' ? 4 : g === 'BEAT' ? 1 : 0.25; if (fine) st = Math.min(st, 0.25);
    const q = st * this._beat(); return Math.round(t / q) * q;
  }
  _br() { return this.api.bedRate ? this.api.bedRate() : 1; }   // #1018 the bed's rate (master BPM / its own BPM)
  _w(C) { return (C.e - C.s) * this._br() / (C.r || 1); }   // a clip's length on the timeline (bed seconds)
  _lr(l) { const A = this.api.arr; if (!Array.isArray(A.lr) || A.lr.length !== 3) A.lr = [1, 1, 1]; return A.lr[l] || 1; }
  bedBpm() { const B = this._bed(); return B && B.L && B.L.bpm > 0 ? B.L.bpm : 0; }
  masterBpm() { const A = this.api.arr; return A.bpm > 0 ? A.bpm : this.bedBpm() || 120; }
  setMaster(v, fine) {   // #1018 the master BPM: the BED is varispeeded to it
    const A = this.api.arr, b = this.bedBpm(); let x = +v; if (!(x > 0)) return;
    if (b) x = Math.max(b * 0.5, Math.min(b * 2, x)); x = Math.max(40, Math.min(250, x));
    A.bpm = Math.round(x * 10) / 10; if (b && Math.abs(A.bpm - b) < 0.05) A.bpm = 0;   // = the bed's own BPM: no stretch
    this.dirty = true; for (const T of this.tubes) if (!T.C) T.dirty = true;
    if (fine === false) { const now = performance.now(); if (now - this.sendT > 60) { this.sendT = now; this.api.changed(false); } } else this.api.changed(true);
  }
  _padLen(l) { const P = this.api.pad(l); return P ? (P.b - P.a) / P.sr : 0; }
  // ---------- edits ----------
  _snapshot() { const A = this.api.arr; this.undo.push(JSON.stringify({ clips: A.clips, mi: A.mi, mo: A.mo, bpm: A.bpm || 0 })); if (this.undo.length > 30) this.undo.shift(); }
  doUndo() { const s = this.undo.pop(); if (!s) return; const o = JSON.parse(s), A = this.api.arr; A.clips = o.clips; A.mi = o.mi; A.mo = o.mo; A.bpm = o.bpm || 0; this.dirty = true; this._dropTubes(); this.api.changed(true); }
  _clipAt(c) {
    const l = Math.floor((c.y - LY0) / (LH + LG)); if (l < 1 || l > 3) return null;
    const A = this.api.arr, ly = LY0 + l * (LH + LG);
    for (let k = A.clips.length - 1; k >= 0; k--) {
      const C = A.clips[k]; if (C.l !== l - 1) continue;
      const x0 = this._tx(C.at), x1 = Math.max(x0 + 16, Math.min(TX1, this._tx(C.at + this._w(C))));
      if (c.x >= x0 - 4 && c.x <= x1 + 4) {
        const w = x1 - x0, ez = w < 40 ? 9 : Math.max(14, w * 0.15);
        const del = w >= 36 && c.x >= x1 - 22 && c.y <= ly + 20;
        return { C, k, x0, x1, part: del ? 'del' : c.x <= x0 + ez ? 'L' : c.x >= x1 - ez ? 'R' : 'mid' };
      }
    }
    return { lane: l - 1 };
  }
  _begin(c) {
    const A = this.api.arr; this.drag = { kind: 'none', c0: c, t0: performance.now() };
    if (c.x < TX0 - 2 && c.y < LY0 - 2) {   // #1018 the master BPM dial: minus and plus boxes step 0.1, drag is coarse, a tap types it
      if (c.y > MD.by && c.x < 28) { this.setMaster(this.masterBpm() - 0.1); this.api.buzz && this.api.buzz(); return; }
      if (c.y > MD.by && c.x > TX0 - 30) { this.setMaster(this.masterBpm() + 0.1); this.api.buzz && this.api.buzz(); return; }
      this._snapshot(); this.drag = { kind: 'mbpm', v0: Math.round(this.masterBpm()), c0: c, changed: false }; return;
    }
    if (c.y < 42) { this._button(c); return; }
    if (c.y >= RU[0] - 4 && c.y < LY0 - 2) {   // the ruler: the nearer of IN / OUT follows the finger
      const T = this._T(), mo = A.mo > 0 ? A.mo : T, which = Math.abs(c.x - this._tx(A.mi || 0)) <= Math.abs(c.x - this._tx(mo)) ? 'mi' : 'mo';
      this._snapshot(); this.drag = { kind: 'mark', which, c0: c, changed: false }; this._move(c); return;
    }
    if (c.x < TX0 - 2) {   // #1015 the lane's R (arm) button; #1016 its volume knob (drag up / down)
      const l = Math.floor((c.y - LY0) / (LH + LG)); if (l < 0 || l > 3 || c.y < LY0) return;
      if (c.x >= 54 || l === 0) { const V = this._vol(); this.drag = { kind: 'vol', l, v0: V[l], c0: c, changed: false }; return; }
      this.setArm(l - 1, !this.armed[l - 1]); this.api.buzz && this.api.buzz();
      return;
    }
    if (c.y >= LY0 && c.y < LY0 + LH) {   // #1015 a tap on the BED lane parks the playhead there (used while the bed is stopped)
      this.cursor = Math.max(0, Math.min(this._T() - 0.01, this._snap(this._xt(c.x)))); this.dirty = true; this.drag = { kind: 'cur', c0: c }; return;
    }
    const h = this._clipAt(c); if (!h) return;
    if (h.C) {
      if (h.part === 'del') { this._snapshot(); A.clips.splice(h.k, 1); this.dirty = true; this.api.changed(true); this.api.buzz && this.api.buzz(); return; }
      this._snapshot();
      if (h.part === 'L' || h.part === 'R') this.drag = { kind: 'trim' + h.part, C: h.C, at0: h.C.at, s0: h.C.s, e0: h.C.e, c0: c, changed: false };
      else this.drag = { kind: 'pend', C: h.C, at0: h.C.at, c0: c, t0: performance.now(), changed: false };
      return;
    }
    if (h.lane != null && this.api.pad(h.lane)) { this._snapshot(); this.drag = { kind: 'add', lane: h.lane, c0: c, changed: false }; }
  }
  _move(c) {
    const d = this.drag; if (!d || !c) return; const A = this.api.arr, T = this._T(), dt = (c.x - d.c0.x) / (TX1 - TX0) * T;
    if (d.kind === 'pend' || d.kind === 'add') {
      if (Math.abs(c.x - d.c0.x) > 8 || Math.abs(c.y - d.c0.y) > 8) { if (d.kind === 'pend') d.kind = 'move'; else { d.kind = 'none'; this.undo.pop(); return; } }
      else return;
    }
    if (d.kind === 'mbpm') { if (Math.abs(c.y - d.c0.y) < 4 && !d.changed) return; this.setMaster(d.v0 + Math.round((d.c0.y - c.y) / 5), false); d.changed = true; return; }   // up = faster, 5 px = 1 BPM
    if (d.kind === 'vol') { const V = this._vol(); V[d.l] = Math.max(0, Math.min(1.5, Math.round((d.v0 + (d.c0.y - c.y) / 110) * 100) / 100)); d.changed = true; this.dirty = true; const now = performance.now(); if (now - this.sendT > 60) { this.sendT = now; this.api.changed(false); } return; }   // up = louder, 110 px = full
    if (d.kind === 'cur') { this.cursor = Math.max(0, Math.min(this._T() - 0.01, this._snap(this._xt(c.x)))); this.dirty = true; return; }
    const f = this._br() / ((d.C && d.C.r) || 1);   // #1018 bed seconds per clip second
    if (d.kind === 'move') { d.C.at = Math.max(0, Math.min(T - 0.01, this._snap(d.at0 + dt))); }
    else if (d.kind === 'trimL') {
      const s = Math.max(0, Math.min(d.e0 - 0.05, this._snap(d.s0 + dt / f, true))); const at = d.at0 + (s - d.s0) * f;
      if (at >= 0) { d.C.s = s; d.C.at = at; }
    } else if (d.kind === 'trimR') { d.C.e = Math.max(d.C.s + 0.05, Math.min(this._padLen(d.C.l), this._snap(d.e0 + dt / f, true))); }
    else if (d.kind === 'mark') {
      const t = Math.max(0, Math.min(T, this._snap(this._xt(c.x)))), b = this._beat(), mo = A.mo > 0 ? A.mo : T;
      if (d.which === 'mi') A.mi = Math.max(0, Math.min(mo - b, t)); else A.mo = Math.min(T, Math.max((A.mi || 0) + b, t));
      if (A.mo >= T - 0.001) A.mo = 0;   // 0 = the bed's end
    } else return;
    d.changed = true; this.dirty = true;
    const now = performance.now(); if (now - this.sendT > 100) { this.sendT = now; this.api.changed(false); }
  }
  _end() {
    const d = this.drag; this.drag = null; if (!d) return; const A = this.api.arr;
    if (d.kind === 'add') {   // a tap on an empty spot of a VOX lane: the whole sample there
      const len = this._padLen(d.lane), t = Math.max(0, Math.min(this._T() - 0.01, this._snap(this._xt(d.c0.x))));
      if (len > 0) { A.clips.push({ l: d.lane, at: t, s: 0, e: len, r: this._lr(d.lane) }); this.dirty = true; this.api.changed(true); return; }
      this.undo.pop(); return;
    }
    if (d.kind === 'pend') { this.undo.pop(); return; }
    if (d.kind === 'mbpm' && !d.changed) { this.undo.pop(); if (this.api.typeBpm) this.api.typeBpm(); return; }   // #1018 a tap on the dial: type the BPM
    if (d.changed) this.api.changed(true); else if (d.kind !== 'none') this.undo.pop();
  }
  setArm(i, on) { this.armed[i] = !!on; this.dirty = true; this.api.armChanged && this.api.armChanged(i, this.armed[i]); }
  anyArmed() { return this.armed.some(Boolean); }
  _vol() { const A = this.api.arr; if (!Array.isArray(A.vol) || A.vol.length !== 4) A.vol = [1, 1, 1, 1]; return A.vol; }   // #1016 BED, VOX 1-3 (0 .. 1.5)
  _button(c) {
    const B = this.btns.find(b => c.x >= b.x && c.x <= b.x + b.w); if (!B) return;
    B.act(); this.dirty = true; this.api.buzz && this.api.buzz();
  }
  // ---------- per frame ----------
  tick(dt) {
    if (!this.on) return;
    this.t += dt;
    const d = this.drag;
    if (d && d.kind === 'pend' && performance.now() - d.t0 > 600) {   // held still: a copy, and the drag moves the copy
      const A = this.api.arr, C = { ...d.C }; A.clips.push(C); d.C = C; d.kind = 'move'; d.at0 = C.at; d.changed = true; this.dirty = true; this.api.buzz && this.api.buzz();
    }
    const act = this.api.active() || !!d;
    this.idle = act ? 0 : this.idle + dt;
    this.dim = 1; this.mat.opacity = 1;   // #1018 no dimming (the X turns it off)
    for (let i = 0; i < 3; i++) { const o = !!this.api.padOn(i); if (o !== this.lanesOn[i]) { this.lanesOn[i] = o; this.dirty = true; } }
    const now = performance.now(), bl = this.anyArmed() && Math.floor(now / 320) % 2 === 0, G = this.api.grab && this.api.grab();
    if (bl !== this.blink) { this.blink = bl; this.dirty = true; }
    if (G && G.w !== this._gw) { this._gw = G.w; this.dirty = true; }
    if (this.dirty && now - this.drawT > 33) { this.drawT = now; this.dirty = false; this._draw(); }
    this._flow(dt, G);
    let t = this.api.playT(); const parked = t == null; if (parked) t = this.cursor;   // #1015 stopped: the parked playhead
    this.head.visible = true; this.head.material.opacity = parked ? 0.45 : 1;
    this.head.position.x = (this._tx(t) / CW - 0.5) * PW;
    this._tubes();
  }
  _flow(dt, G) {   // #1016
    const from = G && this.api.grabFrom ? this.api.grabFrom() : null;
    this.fFade = Math.max(0, Math.min(1, this.fFade + (from ? dt * 4 : -dt * 3)));
    if (this.fFade <= 0) { this.flowPts.visible = false; return; }
    this.flowPts.visible = true;
    if (from) this._from = (this._from || new THREE.Vector3()).copy(from);
    if (!this._from) return;
    const lane = G ? G.lane : this._fLane || 0; this._fLane = lane;
    const tEnd = G ? G.at + G.w / G.sr : this._fEnd || 0; this._fEnd = tEnd;
    const ly = LY0 + (lane + 1) * (LH + LG) + LH / 2, tx = Math.min(TX1, this._tx(tEnd));
    this.obj.updateMatrixWorld(); this.rig.updateMatrixWorld();
    const P0 = this.rig.worldToLocal(_v.copy(this._from)).clone();
    const P2 = this.rig.worldToLocal(this.obj.localToWorld(_v.set((tx / CW - 0.5) * PW, PH / 2 - ly / CH * PH, 0.004))).clone();
    const P1 = P0.clone().add(P2).multiplyScalar(0.5); P1.y += 0.22 + P0.distanceTo(P2) * 0.15;
    let lv = 0; if (G && G.pk.length >= 2) lv = Math.min(1, (G.pk[G.pk.length - 1] - G.pk[G.pk.length - 2]) * 0.5);
    const H = this.fH, nh = H.length; this.fHw = (this.fHw + 1) % nh; H[this.fHw] = G ? lv : H[this.fHw] * 0.5;   // #1018 the level now enters at the stylus and travels to the lane
    const pos = this.flowPts.geometry.attributes.position, col = this.flowPts.geometry.attributes.color, sc = this.obj.scale.x, FL = 0.87;
    this.fT += dt;
    for (let i = 0; i < this.fN; i++) {
      const u = i / (this.fN - 1), w = 1 - u, age = Math.round(u * FL * 72), env = H[((this.fHw - age) % nh + nh) % nh];
      const x = w * w * P0.x + 2 * w * u * P1.x + u * u * P2.x, z = w * w * P0.z + 2 * w * u * P1.z + u * u * P2.z;
      const y = w * w * P0.y + 2 * w * u * P1.y + u * u * P2.y + (0.006 + env * 0.075) * Math.sin(Math.PI * u) * sc * Math.sin(2 * Math.PI * (u * 22 - this.fT * 3.2));   // a wave whose height is the take's level
      pos.setXYZ(i, x, y, z);
      const k = 1.1 * Math.sin(Math.PI * Math.min(1, u * 1.04)) * this.fFade, m = u;   // red at the record, cyan at the lane
      col.setXYZ(i, (1 - m * 0.7) * k, (0.35 + m * 0.5) * k, (0.35 + m * 0.65) * k);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
  }
  // ---------- #1018 grips: clips / the BED pulled out into tubes, tube ends, clip edges on the track ----------
  gripAt(P, isHand) {
    if (!this.on) return null; this.rig.updateMatrixWorld(); const Pr = this.rig.worldToLocal(P.clone());
    for (let k = this.tubes.length - 1; k >= 0; k--) {
      const T = this.tubes[k], d0 = Pr.distanceTo(T.E0), d1 = Pr.distanceTo(T.E1);
      if (Math.min(d0, d1) < 0.05) { this._snapshot(); if (T.C) this._aud(T.C, true); return this._gid({ T, part: d0 <= d1 ? 'e0' : 'e1' }); }
      const ab = _s.subVectors(T.E1, T.E0), t = Math.max(0, Math.min(1, _v.subVectors(Pr, T.E0).dot(ab) / Math.max(1e-6, ab.lengthSq())));
      if (Pr.distanceTo(_v.copy(T.E0).addScaledVector(ab, t)) < TR + 0.03) return this._gid({ T, part: 'mid', off: T.E0.clone().add(T.E1).multiplyScalar(0.5).sub(Pr) });
    }
    if (isHand) return null;
    const c = this._toC(P); if (!c) return null;
    const l = Math.floor((c.y - LY0) / (LH + LG)); if (c.y < LY0 || l < 0 || l > 3 || c.x < TX0) return null;
    if (l === 0) return this._bed() ? this._pull({ bed: true }, P) : null;
    const h = this._clipAt(c); if (!h || !h.C) return null;
    if (h.part === 'L' || h.part === 'R') { this._snapshot(); this._edge = h.C; this.dirty = true; this._aud(h.C, true); return this._gid({ edge: h.C, side: h.part, at0: h.C.at, w0: this._w(h.C), r0: h.C.r || 1 }); }
    return this._pull({ C: h.C }, P);
  }
  _aud(C, on) { if (this.api.audition && C) this.api.audition(C.l, on, C); }   // #1020 hear it while it is held / stretched
  _gid(o) { const id = ++this.gid; this.tgrip.set(id, o); if (o.T) o.T.held = (o.T.held || 0) + 1; return id; }
  gripMove(id, P) {
    const o = this.tgrip.get(id); if (!o) return; const A = this.api.arr;
    if (o.edge) {   // stretched on the track: the other end stays put
      const C = o.edge, c = this._toC(P, true), t = this._xt(c.x), xe = o.at0 + o.w0, f = this._br() * (C.e - C.s);
      const W = Math.max(f / 2, Math.min(f * 2, o.side === 'R' ? t - o.at0 : xe - t)); let r = f / W; if (Math.abs(r - 1) < 0.006) r = 1;
      C.r = Math.max(0.5, Math.min(2, r)); if (o.side === 'L') C.at = Math.max(0, xe - this._w(C)); this._lr(C.l); A.lr[C.l] = C.r; this._send(); this._aud(C, true); return;
    }
    this.rig.updateMatrixWorld(); const Pr = this.rig.worldToLocal(P.clone()), T = o.T;
    if (o.part === 'mid') { const m = T.E0.clone().add(T.E1).multiplyScalar(0.5), sh = Pr.add(o.off).sub(m); T.E0.add(sh); T.E1.add(sh); return; }
    const fix = o.part === 'e0' ? T.E1 : T.E0, mov = o.part === 'e0' ? T.E0 : T.E1, v = _v.subVectors(Pr, fix), L = Math.max(T.L0 / 2, Math.min(T.L0 * 2, v.length()));
    if (v.lengthSq() > 1e-6) mov.copy(fix).addScaledVector(v.normalize(), L);
    let r = T.L0 / L; if (Math.abs(r - 1) < 0.006) r = 1; this._setRate(T, r);
  }
  gripEnd(id) {
    const o = this.tgrip.get(id); if (!o) return; this.tgrip.delete(id);
    if (o.edge) { this._edge = null; this.dirty = true; this._aud(o.edge, false); this.api.changed(true); return; }
    const T = o.T; T.held = Math.max(0, (T.held || 1) - 1); if (!T.held && T.C) this._aud(T.C, false);
    if (o.part === 'mid' && !T.held) {   // let go at the panel: back in
      this.obj.updateMatrixWorld(); const m = this.rig.localToWorld(T.E0.clone().add(T.E1).multiplyScalar(0.5)), l = this.obj.worldToLocal(m);
      if (Math.abs(l.z) < 0.1 && Math.abs(l.x) < PW / 2 + 0.05 && Math.abs(l.y) < PH / 2 + 0.05) { this._dropTube(T); this.api.buzz && this.api.buzz(); }
    }
    this.api.changed(true);
  }
  _send() { this.dirty = true; const now = performance.now(); if (now - this.sendT > 60) { this.sendT = now; this.api.changed(false); } }
  _rate(T) { return T.C ? T.C.r || 1 : this._br(); }
  _setRate(T, r) {
    r = Math.max(0.5, Math.min(2, r)); T.dirty = true;
    if (T.C) { T.C.r = r; this._lr(T.C.l); this.api.arr.lr[T.C.l] = r; this._send(); this._aud(T.C, true); }
    else { const b = this.bedBpm(); if (b) this.setMaster(b * r, false); }
  }
  _pull(ref, P) {   // a clip / the BED into a glass tube held at its middle
    let T = this.tubes.find(x => ref.C ? x.C === ref.C : !x.C);
    this.rig.updateMatrixWorld(); this.obj.updateMatrixWorld(); const Pr = this.rig.worldToLocal(P.clone());
    if (!T) {
      const B = this._bed(), sec = ref.C ? ref.C.e - ref.C.s : B ? (B.L.b - B.L.a) / B.L.sr : 2, L0 = Math.max(0.22, Math.min(0.8, sec * 0.09));
      const { glass, gm, cap, cm, plane } = tubeParts(), g = new THREE.Group();
      const wcv = document.createElement('canvas'); wcv.width = 512; wcv.height = 96; const wtex = new THREE.CanvasTexture(wcv); wtex.colorSpace = THREE.SRGBColorSpace;
      const lcv = document.createElement('canvas'); lcv.width = 340; lcv.height = 96; const ltex = new THREE.CanvasTexture(lcv); ltex.colorSpace = THREE.SRGBColorSpace;
      const gl = new THREE.Mesh(glass, gm), wv = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: wtex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      const caps = [new THREE.Mesh(cap, cm), new THREE.Mesh(cap, cm)], lab = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: ltex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      caps[0].rotation.y = Math.PI; caps[0].renderOrder = caps[1].renderOrder = 12; gl.renderOrder = 12; wv.renderOrder = 11; lab.renderOrder = 13; lab.scale.set(LBW, LBH, 1); wv.scale.y = TR * 1.6;
      for (const o of [gl, wv, ...caps, lab]) { o.frustumCulled = false; g.add(o); }
      T = { g, gl, wv, caps, lab, wcv, wtex, lcv, ltex, C: ref.C || null, L0, E0: new THREE.Vector3(), E1: new THREE.Vector3(), dirty: true, held: 0, lastR: -1 };
      const dir = new THREE.Vector3(1, 0, 0).applyQuaternion(this.obj.quaternion), L = L0 / this._rate(T);
      T.E0.copy(Pr).addScaledVector(dir, -L / 2); T.E1.copy(Pr).addScaledVector(dir, L / 2);
      this._waveTex(T); this.rig.add(g); this.tubes.push(T); this._layers(); this.dirty = true;
    }
    if (T.C) this._aud(T.C, true);
    return this._gid({ T, part: 'mid', off: T.E0.clone().add(T.E1).multiplyScalar(0.5).sub(Pr) });
  }
  _waveTex(T) {
    const g = T.wcv.getContext('2d'), W = T.wcv.width, H = T.wcv.height; g.clearRect(0, 0, W, H);
    let L, s0, s1; if (T.C) { L = this.api.pad(T.C.l); if (L) { s0 = L.a + T.C.s * L.sr; s1 = L.a + T.C.e * L.sr; } } else { const B = this._bed(); L = B && B.L; if (L) { s0 = L.a; s1 = L.b; } }
    if (L) this._wave(g, L, s0, s1, 0, W, H / 2, H * 0.46, T.C ? '#7fe9ff' : '#9ff4ff', 0.95);
    T.wtex.needsUpdate = true;
  }
  _label(T) {
    const g = T.lctx || (T.lctx = T.lcv.getContext('2d')), W = T.lcv.width, H = T.lcv.height, r = this._rate(T);
    const P = T.C ? this.api.pad(T.C.l) : null, bpm = T.C ? (P && P.bpm) || 0 : this.bedBpm(), p = (r - 1) * 100;
    g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(6,26,42,0.72)'; this._rr(g, 2, 2, W - 4, H - 4, 12); g.fill(); g.strokeStyle = 'rgba(80,220,255,0.8)'; g.lineWidth = 2; this._rr(g, 2, 2, W - 4, H - 4, 12); g.stroke();
    g.textBaseline = 'middle'; g.font = '700 20px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.9)';
    g.fillText((T.C ? NAME[T.C.l + 1] : 'BED') + (bpm ? ' · ' + bpm.toFixed(1) + ' BPM' : ' · BPM ?'), 14, 26);
    g.font = '800 34px system-ui, sans-serif'; g.fillStyle = Math.abs(p) < 0.05 ? '#eafcff' : HOT;
    g.fillText((p > 0.04 ? '+' : p < -0.04 ? '−' : '±') + Math.abs(p).toFixed(1) + ' %' + (bpm ? '  ' + (bpm * r).toFixed(1) : ''), 14, 66);
    T.ltex.needsUpdate = true;
  }
  _dropTube(T) { const i = this.tubes.indexOf(T); if (i >= 0) this.tubes.splice(i, 1); this.rig.remove(T.g); T.wtex.dispose(); T.ltex.dispose(); T.wv.material.dispose(); T.lab.material.dispose(); for (const [k, o] of this.tgrip) if (o.T === T) this.tgrip.delete(k); this.dirty = true; }
  _dropTubes() { for (const T of [...this.tubes]) this._dropTube(T); }
  _tubes() {
    if (!this.tubes.length) return; const A = this.api.arr, { gm } = tubeParts(); gm.uniforms.uT.value = this.t;
    const zN = new THREE.Vector3(0, 0, 1).applyQuaternion(this.obj.quaternion), M = new THREE.Matrix4(), x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
    for (const T of [...this.tubes]) {
      if (T.C ? !A.clips.includes(T.C) : !this._bed()) { this._dropTube(T); continue; }
      const r = this._rate(T), L = T.L0 / r, mid = T.E0.clone().add(T.E1).multiplyScalar(0.5);
      x.subVectors(T.E1, T.E0); if (x.lengthSq() < 1e-8) x.set(1, 0, 0); x.normalize();
      if (!T.held && Math.abs(T.E0.distanceTo(T.E1) - L) > 1e-4) { T.E0.copy(mid).addScaledVector(x, -L / 2); T.E1.copy(mid).addScaledVector(x, L / 2); }   // the rate changed elsewhere (the dial)
      z.copy(zN).addScaledVector(x, -zN.dot(x)); if (z.lengthSq() < 1e-6) z.set(0, 1, 0).addScaledVector(x, -x.y); z.normalize(); y.crossVectors(z, x);
      T.g.position.copy(mid); T.g.quaternion.setFromRotationMatrix(M.makeBasis(x, y, z));
      const len = T.E0.distanceTo(T.E1); T.gl.scale.x = len; T.wv.scale.x = len * 0.96;
      T.caps[0].position.x = -len / 2; T.caps[1].position.x = len / 2;
      T.lab.position.set(-len / 2 + LBW / 2, TR + LBH / 2 + 0.01, 0);
      if (T.dirty || r !== T.lastR) { T.lastR = r; T.dirty = false; this._label(T); }
    }
  }
  // ---------- drawing ----------
  _peaks(L, s0, s1) {   // waveform of a slot, cached per slot object at 2048 columns over its IN..OUT
    let p = this.pk.get(L); if (!p) { p = peaks(L, 2048, L.a, L.b); this.pk.set(L, p); }
    const n = 2048, span = L.b - L.a; return { p, i0: (s0 - L.a) / span * n, i1: (s1 - L.a) / span * n };
  }
  _wave(g, L, s0, s1, x0, x1, ym, hh, col, alpha) {
    if (!L || x1 - x0 < 2) return; const { p, i0, i1 } = this._peaks(L, s0, s1);
    g.fillStyle = col; g.globalAlpha = alpha;
    for (let x = x0; x < x1; x++) {
      const i = Math.max(0, Math.min(2047, Math.floor(i0 + (x - x0) / (x1 - x0) * (i1 - i0))));
      const lo = p[2 * i], hi = p[2 * i + 1]; g.fillRect(x, ym - hi * hh, 1, Math.max(1, (hi - lo) * hh));
    }
    g.globalAlpha = 1;
  }
  _rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  _draw() {
    const g = this.g, A = this.api.arr, B = this._bed(), T = this._T(), beat = this._beat();
    g.clearRect(0, 0, CW, CH); g.textBaseline = 'middle';
    g.fillStyle = 'rgba(6,26,42,0.55)'; this._rr(g, 3, 3, CW - 6, CH - 6, 18); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.9)'; g.lineWidth = 3; this._rr(g, 3, 3, CW - 6, CH - 6, 18); g.stroke();
    g.font = '700 22px system-ui, sans-serif'; g.fillStyle = '#7fe9ff'; g.fillText('AIR DAW', 688, 23);
    { const mb = this.masterBpm(), bb = this.bedBpm(), st = A.bpm > 0 && bb;   // #1018 master BPM dial
      g.beginPath(); g.arc(MD.x, MD.y, MD.r, 0, Math.PI * 2); g.fillStyle = 'rgba(80,220,255,0.14)'; g.fill(); g.lineWidth = 2; g.strokeStyle = st ? HOT : 'rgba(80,220,255,0.7)'; g.stroke();
      const a = -Math.PI / 2 + (mb % 10) / 10 * Math.PI * 2; for (let k = 0; k < 20; k++) { const aa = a + k * Math.PI / 10; g.fillStyle = k ? 'rgba(160,230,255,0.45)' : HOT; g.fillRect(MD.x + Math.cos(aa) * (MD.r - 5) - 1, MD.y + Math.sin(aa) * (MD.r - 5) - 1, k ? 2 : 4, k ? 2 : 4); }
      g.textAlign = 'center'; g.font = '800 17px system-ui, sans-serif'; g.fillStyle = '#eafcff'; g.fillText(mb.toFixed(1), MD.x, MD.y - 2);
      g.font = '700 10px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.8)'; g.fillText(st ? 'BED ' + bb.toFixed(1) : 'BPM', MD.x, MD.y + 13);
      for (const [bx, lab] of [[4, '−'], [TX0 - 28, '+']]) { g.fillStyle = 'rgba(80,220,255,0.14)'; this._rr(g, bx, MD.by, 24, 22, 5); g.fill(); g.strokeStyle = 'rgba(80,220,255,0.55)'; g.lineWidth = 2; this._rr(g, bx, MD.by, 24, 22, 5); g.stroke(); g.font = '800 17px system-ui, sans-serif'; g.fillStyle = '#eafcff'; g.fillText(lab, bx + 12, MD.by + 11); }
      g.textAlign = 'left'; }
    const btn = (x, w, lab, on, col, act) => {   // the DirroVJdude's button: filled cyan when on, dark text
      const c = col || 'rgba(127,233,255,0.95)';
      g.fillStyle = on ? c : 'rgba(80,220,255,0.14)'; this._rr(g, x, 7, w, 30, 8); g.fill();
      g.strokeStyle = 'rgba(80,220,255,0.55)'; g.lineWidth = 2; this._rr(g, x, 7, w, 30, 8); g.stroke();
      g.font = '700 15px system-ui, sans-serif'; g.fillStyle = on ? '#021a24' : 'rgba(210,248,255,0.92)'; g.textAlign = 'center'; g.fillText(lab, x + w / 2, 23); g.textAlign = 'left';
      this.btns.push({ x, w, act });
    };
    this.btns = []; let x = 140;
    btn(x, 110, A.on ? 'SEQ ON' : 'SEQ OFF', A.on, null, () => { A.on = !A.on; this.api.changed(true); }); x += 116;
    btn(x, 120, 'GRID ' + (A.grid || 'BEAT'), false, null, () => { A.grid = GRIDS[(GRIDS.indexOf(A.grid || 'BEAT') + 1) % GRIDS.length]; this.api.changed(true); }); x += 126;
    btn(x, 80, 'UNDO', false, null, () => this.doUndo()); x += 86;
    const armed = performance.now() - this.clearArm < 3000;
    btn(x, 100, armed ? 'TAP AGAIN' : 'CLEAR', armed, 'rgba(255,80,80,0.9)', () => { if (performance.now() - this.clearArm < 3000) { this._snapshot(); A.clips = []; A.mi = 0; A.mo = 0; this.clearArm = 0; this.api.changed(true); } else { this.clearArm = performance.now(); setTimeout(() => { this.dirty = true; }, 3100); } }); x += 106;
    btn(x, 96, this.cam ? 'CAM: ON' : 'CAM: OFF', this.cam, null, () => { this.cam = !this.cam; this._layers(); this.save(); }); x += 102;
    btn(CW - 50, 38, '✕', false, null, () => this.setOn(false));
    // ruler: bars and beats, IN..OUT shaded
    const mo = A.mo > 0 ? A.mo : T, mi = A.mi || 0;
    g.fillStyle = 'rgba(255,214,90,0.16)'; g.fillRect(this._tx(mi), RU[0], this._tx(mo) - this._tx(mi), RU[1] - RU[0]);
    const nb = Math.round(T / beat);
    for (let k = 0; k <= nb; k++) {
      const bx = this._tx(k * beat), bar = k % 4 === 0;
      g.fillStyle = bar ? 'rgba(160,230,255,0.85)' : 'rgba(160,230,255,0.35)'; g.fillRect(bx, bar ? RU[0] + 6 : RU[1] - 10, 1, bar ? RU[1] - RU[0] - 6 : 10);
      if (bar && k < nb) { g.font = '600 15px system-ui, sans-serif'; g.fillStyle = '#eafcff'; g.fillText(String(k / 4 + 1), bx + 4, RU[0] + 12); }
    }
    const flag = (t, col, lab, left) => { const fx = this._tx(t); g.fillStyle = col; g.fillRect(fx - 1, RU[0], 3, CH - RU[0] - 8); g.beginPath(); g.moveTo(fx, RU[0]); g.lineTo(fx + (left ? 16 : -16), RU[0]); g.lineTo(fx, RU[0] + 16); g.fill(); g.font = '800 11px system-ui, sans-serif'; g.fillText(lab, fx + (left ? 4 : -26), RU[1] - 4); };
    // lanes
    for (let l = 0; l < 4; l++) {
      const ly = LY0 + l * (LH + LG), col = COL[l], lit = l > 0 && this.lanesOn[l - 1];
      g.fillStyle = lit ? 'rgba(255,214,90,0.16)' : 'rgba(0,0,0,0.25)'; this._rr(g, TX0, ly, TX1 - TX0, LH, 8); g.fill();
      if (lit) { g.strokeStyle = 'rgba(255,214,90,0.9)'; g.lineWidth = 2; this._rr(g, TX0, ly, TX1 - TX0, LH, 8); g.stroke(); }
      g.font = '700 16px system-ui, sans-serif'; g.fillStyle = lit ? HOT : 'rgba(160,230,255,0.85)'; g.fillText(NAME[l], 10, l ? ly + 22 : ly + LH / 2);
      if (l) {   // #1015 R = arm this lane: a pad tap (or a LOOP grab) writes a clip at the playhead
        const ar = this.armed[l - 1], on = ar && this.blink, cx = 28, cy = ly + 58;
        g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.fillStyle = on ? 'rgba(255,80,80,0.95)' : ar ? 'rgba(255,80,80,0.35)' : 'rgba(80,220,255,0.14)'; g.fill();
        g.lineWidth = 2; g.strokeStyle = ar ? 'rgba(255,110,110,0.95)' : 'rgba(80,220,255,0.55)'; g.stroke();
        g.font = '800 17px system-ui, sans-serif'; g.fillStyle = on ? '#fff' : ar ? '#ffb0b0' : 'rgba(210,248,255,0.92)'; g.textAlign = 'center'; g.fillText('R', cx, cy + 1); g.textAlign = 'left';
      }
      { const V = this._vol()[l], kx = 80, ky = ly + 58, a0 = Math.PI * 0.75, a1 = a0 + Math.PI * 1.5 * Math.min(1, V / 1.5);   // #1016 volume knob
        g.beginPath(); g.arc(kx, ky, 18, 0, Math.PI * 2); g.fillStyle = 'rgba(80,220,255,0.14)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(80,220,255,0.55)'; g.stroke();
        g.beginPath(); g.arc(kx, ky, 18, a0, a0 + Math.PI * 1.5); g.lineWidth = 3; g.strokeStyle = 'rgba(80,220,255,0.18)'; g.stroke();
        g.beginPath(); g.arc(kx, ky, 18, a0, a1); g.strokeStyle = V > 1.001 ? HOT : 'rgba(127,233,255,0.95)'; g.stroke();
        g.beginPath(); g.moveTo(kx, ky); g.lineTo(kx + Math.cos(a1) * 13, ky + Math.sin(a1) * 13); g.lineWidth = 3; g.strokeStyle = '#eafcff'; g.stroke();
        g.font = '700 12px system-ui, sans-serif'; g.fillStyle = 'rgba(210,248,255,0.85)'; g.textAlign = 'right'; g.fillText(Math.round(V * 100) + '%', 104, ly + 22); g.textAlign = 'left'; }
      if (l === 0) {
        if (B && B.L) { this._wave(g, B.L, B.L.a, B.L.b, TX0, TX1, ly + LH / 2, LH * 0.45, col, 0.9);
          g.fillStyle = 'rgba(2,10,18,0.7)'; g.fillRect(TX0, ly + 1, this._tx(mi) - TX0, LH - 2); g.fillRect(this._tx(mo), ly + 1, TX1 - this._tx(mo), LH - 2); }
        else { g.font = '600 14px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.5)'; g.fillText('No BED loop: load one on LOOP MASTER (SIDEB-BED, or STORE a take in slot 1)', TX0 + 12, ly + LH / 2); }
        continue;
      }
      const P = this.api.pad(l - 1);
      if (!P) { g.font = '600 13px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.5)'; g.fillText('empty slot', TX0 + 12, ly + LH / 2); continue; }
      for (const C of A.clips) {
        if (C.l !== l - 1) continue;
        const x0 = Math.round(this._tx(C.at)), xe = this._tx(C.at + this._w(C)), x1 = Math.round(Math.min(TX1, xe)), xo = this._tx(mo), out = this.tubes.some(T => T.C === C);
        if (x1 <= x0) continue;
        g.fillStyle = 'rgba(80,220,255,0.18)'; this._rr(g, x0, ly + 4, x1 - x0, LH - 8, 7); g.fill();
        g.strokeStyle = 'rgba(127,233,255,0.9)'; g.lineWidth = 2; this._rr(g, x0 + 1, ly + 4, x1 - x0 - 2, LH - 8, 7); g.stroke();
        const S0 = P.a + C.s * P.sr, S1 = P.a + C.e * P.sr;
        this._wave(g, P, S0, Math.min(S1, P.a + (C.s + (this._xt(x1) - C.at) * (C.r || 1) / this._br()) * P.sr), x0 + 2, x1 - 2, ly + LH / 2, LH * 0.38, col, out ? 0.35 : 0.95);
        if ((C.r || 1) !== 1 || this._edge === C) { g.font = '700 12px system-ui, sans-serif'; g.fillStyle = HOT; g.fillText(rateTxt(C.r || 1, P.bpm), x0 + 6, ly + 15); }   // #1018 the stretch reading
        if (out) { g.font = '700 12px system-ui, sans-serif'; g.fillStyle = 'rgba(210,248,255,0.85)'; g.fillText('IN THE AIR', x0 + 6, ly + LH - 12); }
        if (xo < x1) { g.fillStyle = 'rgba(2,10,18,0.7)'; g.fillRect(Math.max(x0, xo), ly + 4, x1 - Math.max(x0, xo), LH - 8); }   // past OUT: never heard
        if (x0 < this._tx(mi)) { g.fillStyle = 'rgba(2,10,18,0.7)'; g.fillRect(x0, ly + 4, Math.min(x1, this._tx(mi)) - x0, LH - 8); }
        g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x0 + 2, ly + LH / 2 - 10, 3, 20); g.fillRect(x1 - 5, ly + LH / 2 - 10, 3, 20);   // trim grips
        if (x1 - x0 >= 36) { g.font = '800 16px system-ui, sans-serif'; g.fillStyle = 'rgba(255,110,110,0.95)'; g.fillText('✕', x1 - 18, ly + 14); }
      }
    }
    flag(mi, HOT, 'IN', true); flag(mo, 'rgba(255,80,80,0.95)', 'OUT', false);
    const G = this.api.grab && this.api.grab();
    if (G) {   // #1015 the grab growing on its lane
      const ly = LY0 + (G.lane + 1) * (LH + LG), x0 = this._tx(G.at), x1 = Math.min(TX1, this._tx(G.at + G.w / G.sr));
      g.fillStyle = 'rgba(255,80,80,0.16)'; this._rr(g, x0, ly + 4, Math.max(6, x1 - x0), LH - 8, 7); g.fill();
      g.strokeStyle = 'rgba(255,110,110,0.95)'; g.lineWidth = 2; this._rr(g, x0, ly + 4, Math.max(6, x1 - x0), LH - 8, 7); g.stroke();
      const np = G.pk.length >> 1, ym = ly + LH / 2, hh = LH * 0.38; g.fillStyle = 'rgba(255,150,150,0.95)';
      for (let xx = Math.floor(x0) + 2; xx < x1 - 1; xx++) { const i = Math.min(np - 1, Math.floor((xx - x0) / Math.max(1, x1 - x0) * np)); if (i < 0) continue; const lo = G.pk[2 * i], hi = G.pk[2 * i + 1]; g.fillRect(xx, ym - hi * hh, 1, Math.max(1, (hi - lo) * hh)); }
      g.font = '600 14px system-ui, sans-serif'; g.fillText('● GRAB · press LOOP again to stop', TX0 + 6, CH - 12);
    } else if (this.anyArmed()) { g.font = '600 14px system-ui, sans-serif'; g.fillStyle = 'rgba(255,110,110,0.95)'; g.fillText('ARMED: a pad tap writes a clip at the playhead · LOOP on the mixer grabs from the last CUE channel', TX0 + 6, CH - 12); }
    this.tex.needsUpdate = true;
  }
}
