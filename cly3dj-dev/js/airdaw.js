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
const TX0 = 112, TX1 = 1010, RU = [46, 78], LY0 = 84, LH = 86, LG = 4;
const COL = ['#7fe9ff', '#7fe9ff', '#7fe9ff', '#7fe9ff'], HOT = '#ffd65a', NAME = ['BED', 'VOX 1', 'VOX 2', 'VOX 3'];
export const GRIDS = ['BAR', 'BEAT', '1/16', 'OFF'];
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _s = new THREE.Vector3();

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
    this.fN = 320; const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.fN * 3), 3)); fg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.fN * 3), 3));
    this.flowPts = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.01045, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    this.flowPts.frustumCulled = false; this.flowPts.visible = false; this.flowPts.renderOrder = 10; rig.add(this.flowPts);
    this.fU = new Float32Array(this.fN); this.fA = new Float32Array(this.fN); this.fT = 0; this.fFade = 0;
    for (let i = 0; i < this.fN; i++) this.fU[i] = i / this.fN;
    this.on = false; this.cam = true; this.t = 0; this.dim = 1; this.idle = 0; this.drag = null; this.dirty = true; this.drawT = 0; this.sendT = 0;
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
  setOn(v) { this.on = !!v; if (this.on && !this.placed) this.reset(); this.obj.visible = this.on; this.dirty = true; this.dim = 1; this.idle = 0; }
  _layers() { const L = this.cam ? 0 : (this.api.userLayer || 7); this.panel.layers.set(L); this.head.layers.set(L); if (this.flowPts) this.flowPts.layers.set(L); }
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
    if (d.kind === 'vol') { const V = this._vol(); V[d.l] = Math.max(0, Math.min(1.5, Math.round((d.v0 + (d.c0.y - c.y) / 110) * 100) / 100)); d.changed = true; this.dirty = true; const now = performance.now(); if (now - this.sendT > 60) { this.sendT = now; this.api.changed(false); } return; }   // up = louder, 110 px = full
    if (d.kind === 'cur') { this.cursor = Math.max(0, Math.min(this._T() - 0.01, this._snap(this._xt(c.x)))); this.dirty = true; return; }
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
    const want = this.idle > 8 ? 0.35 : 1; this.dim += (want - this.dim) * Math.min(1, dt * 3); this.mat.opacity = this.dim;
    for (let i = 0; i < 3; i++) { const o = !!this.api.padOn(i); if (o !== this.lanesOn[i]) { this.lanesOn[i] = o; this.dirty = true; } }
    const now = performance.now(), bl = this.anyArmed() && Math.floor(now / 320) % 2 === 0, G = this.api.grab && this.api.grab();
    if (bl !== this.blink) { this.blink = bl; this.dirty = true; }
    if (G && G.w !== this._gw) { this._gw = G.w; this.dirty = true; }
    if (this.dirty && now - this.drawT > 33) { this.drawT = now; this.dirty = false; this._draw(); }
    this._flow(dt, G);
    let t = this.api.playT(); const parked = t == null; if (parked) t = this.cursor;   // #1015 stopped: the parked playhead
    this.head.visible = true; this.head.material.opacity = this.dim * (parked ? 0.45 : 1);
    this.head.position.x = (this._tx(t) / CW - 0.5) * PW;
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
    let lo = 0, hi = 0; if (G && G.pk.length >= 2) { lo = G.pk[G.pk.length - 2]; hi = G.pk[G.pk.length - 1]; }
    const pos = this.flowPts.geometry.attributes.position, col = this.flowPts.geometry.attributes.color, sc = this.obj.scale.x;
    this.fT += dt * 1.15;
    for (let i = 0; i < this.fN; i++) {
      const u0 = this.fU[i]; let u = (u0 + dt * 1.15) % 1; if (u < u0) this.fA[i] = lo + Math.random() * (hi - lo); this.fU[i] = u;   // re-emitted at the stylus with the take's level now
      const w = 1 - u, x = w * w * P0.x + 2 * w * u * P1.x + u * u * P2.x, z = w * w * P0.z + 2 * w * u * P1.z + u * u * P2.z;
      const y = w * w * P0.y + 2 * w * u * P1.y + u * u * P2.y + this.fA[i] * 0.09 * Math.sin(Math.PI * u) * sc;
      pos.setXYZ(i, x, y, z);
      const k = 1.1 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * this.fFade * this.dim, m = u;   // red at the record, cyan at the lane
      col.setXYZ(i, (1 - m * 0.7) * k, (0.35 + m * 0.5) * k, (0.35 + m * 0.65) * k);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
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
    g.font = '700 22px system-ui, sans-serif'; g.fillStyle = '#7fe9ff'; g.fillText('AIR DAW', 16, 23);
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
        const x0 = Math.round(this._tx(C.at)), xe = this._tx(C.at + (C.e - C.s)), x1 = Math.round(Math.min(TX1, xe)), xo = this._tx(mo);
        if (x1 <= x0) continue;
        g.fillStyle = 'rgba(80,220,255,0.18)'; this._rr(g, x0, ly + 4, x1 - x0, LH - 8, 7); g.fill();
        g.strokeStyle = 'rgba(127,233,255,0.9)'; g.lineWidth = 2; this._rr(g, x0 + 1, ly + 4, x1 - x0 - 2, LH - 8, 7); g.stroke();
        const S0 = P.a + C.s * P.sr, S1 = P.a + C.e * P.sr;
        this._wave(g, P, S0, Math.min(S1, P.a + (C.s + (this._xt(x1) - C.at)) * P.sr), x0 + 2, x1 - 2, ly + LH / 2, LH * 0.38, col, 0.95);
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
