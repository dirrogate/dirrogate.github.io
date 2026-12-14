// #1013 AIR DAW: a holographic 4-lane panel in mid air for the LOOP MASTER. Lane 1 = the BED (the loop that plays),
// lanes 2-4 = VOX 1-3 clips on a timeline as long as the bed. The worklet fires the clips sample-exact against the
// bed's playhead (deck-worklet.js Looper.arr); this panel only shows and edits the arrangement held by main.js.
// Trigger (hands: pinch) on the panel: a clip's middle = move, its edges = trim, held 0.6 s then dragged = a copy,
// its corner X = delete, an empty spot on a VOX lane = place the whole sample there. The ruler's IN / OUT markers
// set the part of the bed that loops. Grip on the panel = move it; a second grip = resize. One panel mesh + a
// playhead bar: 2 draw calls; the canvas is redrawn only on edits and when a lane starts / stops.
import * as THREE from 'three';
import { peaks } from './loopbank.js';

const CW = 1024, CH = 470, PW = 0.96, PH = PW * CH / CW;
const TX0 = 74, TX1 = 1010, RU = [46, 78], LY0 = 84, LH = 92, LG = 4;
const COL = ['#39e6ff', '#ff4fd8', '#ffcc33', '#5dff9a'], NAME = ['BED', 'VOX 1', 'VOX 2', 'VOX 3'];
export const GRIDS = ['BAR', 'BEAT', '1/16', 'OFF'];
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();

export class AirDaw {
  // api: { arr (main's arrangement object), bed() -> { L, len, beat } | null, pad(i) -> slot | null, playT() -> seconds | null,
  //        padOn(i), active(), changed(final), buzz(), userLayer }
  constructor(rig, home, api) {
    this.rig = rig; this.home = home; this.api = api;
    this.cv = document.createElement('canvas'); this.cv.width = CW; this.cv.height = CH;
    this.g = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.NoColorSpace; this.tex.anisotropy = 4;
    const blend = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };   // light only, framebuffer alpha kept (passthrough)
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: this.tex }, uT: { value: 0 }, uDim: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uTex; uniform float uT, uDim; varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb;
  float scan = 0.82 + 0.18 * sin(vUv.y * 470.0 * 1.6 - uT * 6.0);
  float flick = 0.93 + 0.07 * sin(uT * 31.0) * sin(uT * 11.0);
  c += vec3(0.0, 0.05, 0.08) * 0.10;
  gl_FragColor = vec4(c * scan * flick * uDim, 1.0);
}`, transparent: true, depthWrite: false, toneMapped: false, ...blend });
    this.obj = new THREE.Group(); this.obj.name = 'airDaw';
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), this.mat); this.panel.renderOrder = 8; this.obj.add(this.panel);
    const ph = (RU[0] - (LY0 + 4 * (LH + LG))) / CH * PH;
    this.head = new THREE.Mesh(new THREE.PlaneGeometry(0.0028, -ph), new THREE.MeshBasicMaterial({ color: 0xbff8ff, transparent: true, depthWrite: false, toneMapped: false, ...blend }));
    this.head.position.set(0, PH / 2 - ((RU[0] + LY0 + 4 * (LH + LG)) / 2) / CH * PH, 0.002); this.head.renderOrder = 9; this.obj.add(this.head);
    this.obj.visible = false; rig.add(this.obj);
    this.on = false; this.cam = true; this.t = 0; this.dim = 1; this.idle = 0; this.drag = null; this.dirty = true; this.drawT = 0; this.sendT = 0;
    this.lanesOn = [false, false, false]; this.undo = []; this.pk = new WeakMap(); this.clearArm = 0;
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
  setOn(v) { this.on = !!v; if (this.on && !this.placed) this.reset(); this.obj.visible = this.on; this.dirty = true; this.dim = 1; this.idle = 0; }
  _layers() { const L = this.cam ? 0 : (this.api.userLayer || 7); this.panel.layers.set(L); this.head.layers.set(L); }
  // the prop interface (xr.js ctx.props): grip moves, a second grip stretches, trigger / pinch edits (knob)
  hit(P) { if (!this.on) return false; const l = this._local(P); return Math.abs(l.x) < PW / 2 + 0.03 && Math.abs(l.y) < PH / 2 + 0.03 && Math.abs(l.z) < 0.06; }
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
  knobMove(P) { const c = this._toC(P, true); if (!this.drag) this._begin(c); else this._move(c); }
  knobEnd() { this._end(); }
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
  _padLen(l) { const P = this.api.pad(l); return P ? (P.b - P.a) / P.sr : 0; }
  // ---------- edits ----------
  _snapshot() { const A = this.api.arr; this.undo.push(JSON.stringify({ clips: A.clips, mi: A.mi, mo: A.mo })); if (this.undo.length > 30) this.undo.shift(); }
  doUndo() { const s = this.undo.pop(); if (!s) return; const o = JSON.parse(s), A = this.api.arr; A.clips = o.clips; A.mi = o.mi; A.mo = o.mo; this.dirty = true; this.api.changed(true); }
  _clipAt(c) {
    const l = Math.floor((c.y - LY0) / (LH + LG)); if (l < 1 || l > 3) return null;
    const A = this.api.arr, ly = LY0 + l * (LH + LG);
    for (let k = A.clips.length - 1; k >= 0; k--) {
      const C = A.clips[k]; if (C.l !== l - 1) continue;
      const x0 = this._tx(C.at), x1 = Math.max(x0 + 16, Math.min(TX1, this._tx(C.at + (C.e - C.s))));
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
    if (c.y < 42) { this._button(c); return; }
    if (c.y >= RU[0] - 4 && c.y < LY0 - 2) {   // the ruler: the nearer of IN / OUT follows the finger
      const T = this._T(), mo = A.mo > 0 ? A.mo : T, which = Math.abs(c.x - this._tx(A.mi || 0)) <= Math.abs(c.x - this._tx(mo)) ? 'mi' : 'mo';
      this._snapshot(); this.drag = { kind: 'mark', which, c0: c, changed: false }; this._move(c); return;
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
    if (d.kind === 'move') { d.C.at = Math.max(0, Math.min(T - 0.01, this._snap(d.at0 + dt))); }
    else if (d.kind === 'trimL') {
      const s = Math.max(0, Math.min(d.e0 - 0.05, this._snap(d.s0 + dt, true))); const at = d.at0 + (s - d.s0);
      if (at >= 0) { d.C.s = s; d.C.at = at; }
    } else if (d.kind === 'trimR') { d.C.e = Math.max(d.C.s + 0.05, Math.min(this._padLen(d.C.l), this._snap(d.e0 + dt, true))); }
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
      if (len > 0) { A.clips.push({ l: d.lane, at: t, s: 0, e: len }); this.dirty = true; this.api.changed(true); return; }
      this.undo.pop(); return;
    }
    if (d.kind === 'pend') { this.undo.pop(); return; }
    if (d.changed) this.api.changed(true); else if (d.kind !== 'none') this.undo.pop();
  }
  _button(c) {
    const B = this.btns.find(b => c.x >= b.x && c.x <= b.x + b.w); if (!B) return;
    B.act(); this.dirty = true; this.api.buzz && this.api.buzz();
  }
  // ---------- per frame ----------
  tick(dt) {
    if (!this.on) return;
    this.t += dt; this.mat.uniforms.uT.value = this.t;
    const d = this.drag;
    if (d && d.kind === 'pend' && performance.now() - d.t0 > 600) {   // held still: a copy, and the drag moves the copy
      const A = this.api.arr, C = { ...d.C }; A.clips.push(C); d.C = C; d.kind = 'move'; d.at0 = C.at; d.changed = true; this.dirty = true; this.api.buzz && this.api.buzz();
    }
    const act = this.api.active() || !!d;
    this.idle = act ? 0 : this.idle + dt;
    const want = this.idle > 8 ? 0.35 : 1; this.dim += (want - this.dim) * Math.min(1, dt * 3); this.mat.uniforms.uDim.value = this.dim; this.head.material.opacity = this.dim;
    for (let i = 0; i < 3; i++) { const o = !!this.api.padOn(i); if (o !== this.lanesOn[i]) { this.lanesOn[i] = o; this.dirty = true; } }
    const now = performance.now();
    if (this.dirty && now - this.drawT > 33) { this.drawT = now; this.dirty = false; this._draw(); }
    const t = this.api.playT();
    this.head.visible = t != null;
    if (t != null) this.head.position.x = (this._tx(t) / CW - 0.5) * PW;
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
  _draw() {
    const g = this.g, A = this.api.arr, B = this._bed(), T = this._T(), beat = this._beat();
    g.clearRect(0, 0, CW, CH); g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = 'rgba(57,230,255,0.55)'; g.lineWidth = 2; g.strokeRect(3, 3, CW - 6, CH - 6);
    // top bar
    g.font = '800 22px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#7ff3ff'; g.fillText('AIR DAW', 14, 22);
    const btn = (x, w, lab, on, col, act) => {
      g.strokeStyle = on ? col : 'rgba(150,200,220,0.45)'; g.lineWidth = 2; g.strokeRect(x, 6, w, 32);
      if (on) { g.fillStyle = col; g.globalAlpha = 0.22; g.fillRect(x, 6, w, 32); g.globalAlpha = 1; }
      g.font = '700 15px system-ui, sans-serif'; g.fillStyle = on ? '#fff' : '#9fd8e6'; const tw = g.measureText(lab).width; g.fillText(lab, x + (w - tw) / 2, 23);
      this.btns.push({ x, w, act });
    };
    this.btns = []; let x = 140;
    btn(x, 110, A.on ? 'SEQ ON' : 'SEQ OFF', A.on, '#3cff7a', () => { A.on = !A.on; this.api.changed(true); }); x += 116;
    btn(x, 160, A.rec ? '● REC ARRANGE' : 'REC ARRANGE', A.rec, '#ff3b3b', () => { A.rec = !A.rec; if (A.rec) A.on = true; this.api.changed(true); }); x += 166;
    btn(x, 120, 'GRID ' + (A.grid || 'BEAT'), false, '#39e6ff', () => { A.grid = GRIDS[(GRIDS.indexOf(A.grid || 'BEAT') + 1) % GRIDS.length]; this.api.changed(true); }); x += 126;
    btn(x, 80, 'UNDO', false, '#39e6ff', () => this.doUndo()); x += 86;
    const armed = performance.now() - this.clearArm < 3000;
    btn(x, 100, armed ? 'TAP AGAIN' : 'CLEAR', armed, '#ff3b3b', () => { if (performance.now() - this.clearArm < 3000) { this._snapshot(); A.clips = []; A.mi = 0; A.mo = 0; this.clearArm = 0; this.api.changed(true); } else { this.clearArm = performance.now(); setTimeout(() => { this.dirty = true; }, 3100); } }); x += 106;
    btn(x, 96, this.cam ? 'CAM: ON' : 'CAM: OFF', this.cam, '#39e6ff', () => { this.cam = !this.cam; this._layers(); this.save(); }); x += 102;
    btn(CW - 50, 40, '✕', false, '#ff3b3b', () => this.setOn(false));
    // ruler: bars and beats, IN..OUT shaded
    const mo = A.mo > 0 ? A.mo : T, mi = A.mi || 0;
    g.fillStyle = 'rgba(57,230,255,0.10)'; g.fillRect(this._tx(mi), RU[0], this._tx(mo) - this._tx(mi), RU[1] - RU[0]);
    const nb = Math.round(T / beat);
    for (let k = 0; k <= nb; k++) {
      const bx = this._tx(k * beat), bar = k % 4 === 0;
      g.fillStyle = bar ? 'rgba(170,240,255,0.8)' : 'rgba(120,190,210,0.4)'; g.fillRect(bx, bar ? RU[0] + 6 : RU[1] - 10, 1, bar ? RU[1] - RU[0] - 6 : 10);
      if (bar && k < nb) { g.font = '600 14px system-ui, sans-serif'; g.fillStyle = '#bff3ff'; g.fillText(String(k / 4 + 1), bx + 4, RU[0] + 12); }
    }
    const flag = (t, col, lab, left) => { const fx = this._tx(t); g.fillStyle = col; g.fillRect(fx - 1, RU[0], 3, CH - RU[0] - 8); g.beginPath(); g.moveTo(fx, RU[0]); g.lineTo(fx + (left ? 16 : -16), RU[0]); g.lineTo(fx, RU[0] + 16); g.fill(); g.font = '800 11px system-ui, sans-serif'; g.fillText(lab, fx + (left ? 4 : -26), RU[1] - 4); };
    // lanes
    for (let l = 0; l < 4; l++) {
      const ly = LY0 + l * (LH + LG), col = COL[l], lit = l > 0 && this.lanesOn[l - 1];
      g.fillStyle = col; g.globalAlpha = lit ? 0.16 : 0.06; g.fillRect(TX0, ly, TX1 - TX0, LH); g.globalAlpha = 1;
      g.strokeStyle = col; g.globalAlpha = lit ? 0.95 : 0.35; g.lineWidth = lit ? 2 : 1; g.strokeRect(TX0, ly, TX1 - TX0, LH); g.globalAlpha = 1;
      g.font = '800 15px system-ui, sans-serif'; g.fillStyle = col; g.fillText(NAME[l], 10, ly + LH / 2);
      if (l === 0) {
        if (B && B.L) { this._wave(g, B.L, B.L.a, B.L.b, TX0, TX1, ly + LH / 2, LH * 0.45, col, 0.9);
          g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(TX0, ly + 1, this._tx(mi) - TX0, LH - 2); g.fillRect(this._tx(mo), ly + 1, TX1 - this._tx(mo), LH - 2); }
        else { g.font = '600 14px system-ui, sans-serif'; g.fillStyle = '#7fb8c8'; g.fillText('No BED loop: load one on LOOP MASTER (SIDEB-BED, or STORE a take in slot 1)', TX0 + 12, ly + LH / 2); }
        continue;
      }
      const P = this.api.pad(l - 1);
      if (!P) { g.font = '600 13px system-ui, sans-serif'; g.fillStyle = '#7fb8c8'; g.fillText('empty slot', TX0 + 12, ly + LH / 2); continue; }
      for (const C of A.clips) {
        if (C.l !== l - 1) continue;
        const x0 = Math.round(this._tx(C.at)), xe = this._tx(C.at + (C.e - C.s)), x1 = Math.round(Math.min(TX1, xe)), xo = this._tx(mo);
        if (x1 <= x0) continue;
        g.fillStyle = col; g.globalAlpha = 0.18; g.fillRect(x0, ly + 4, x1 - x0, LH - 8); g.globalAlpha = 1;
        g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(x0 + 1, ly + 4, x1 - x0 - 2, LH - 8);
        const S0 = P.a + C.s * P.sr, S1 = P.a + C.e * P.sr;
        this._wave(g, P, S0, Math.min(S1, P.a + (C.s + (this._xt(x1) - C.at)) * P.sr), x0 + 2, x1 - 2, ly + LH / 2, LH * 0.38, col, 0.95);
        if (xo < x1) { g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(Math.max(x0, xo), ly + 4, x1 - Math.max(x0, xo), LH - 8); }   // past OUT: never heard
        if (x0 < this._tx(mi)) { g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(x0, ly + 4, Math.min(x1, this._tx(mi)) - x0, LH - 8); }
        g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x0 + 2, ly + LH / 2 - 10, 3, 20); g.fillRect(x1 - 5, ly + LH / 2 - 10, 3, 20);   // trim grips
        if (x1 - x0 >= 36) { g.font = '800 16px system-ui, sans-serif'; g.fillStyle = '#ff6b6b'; g.fillText('✕', x1 - 18, ly + 14); }
      }
    }
    flag(mi, '#3cff7a', 'IN', true); flag(mo, '#ff3b3b', 'OUT', false);
    if (A.rec) { g.font = '800 13px system-ui, sans-serif'; g.fillStyle = '#ff6b6b'; g.fillText('● REC ARRANGE: pad taps are written to their lanes', TX0 + 6, CH - 12); }
    this.tex.needsUpdate = true;
  }
}
