// #884 DirroVJdude (stage 1): the ROBOT v2 avatar standing beside a see-through holographic panel, a stage prop the
// DJ can carry and stretch (grip, two-hand grip) like the flight case. Stage 1 = SAY: the DJ dictates with the
// headset keyboard, fixes it on a draft card only he sees (USER_LAYER), taps the green tick, and the dude types it
// out on his panel letter by letter (on camera) before it goes on the sine scroller. The cue engine (SUNSET / MAIN /
// AFTER) and the camera cuts are the next stages (CLAUDE.md #880, #882, #883).
import * as THREE from 'three';
import { RobotAvatar2, ROBOT_GLB } from './robot2.js';
import { USER_LAYER } from './fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STORE = 'vire.vjdude';
// panel, in dude space (the dude stands at the origin facing -z; his right hand is +x)
const PANEL = { w: 0.62, h: 0.42, p: V(0.40, 1.30, -0.30), yaw: 2.36, cw: 1024, ch: 694 };   // front faces the DJ and the audience; he works it from behind
const DRAFT = { w: 0.36, h: 0.22, cw: 640, ch: 390 };   // the DJ's own card, beside the panel on the DJ's side
const KB_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const KB = { y0: 520, rh: 52, x0: 112, kw: 80 };   // keyboard strip on the panel canvas (px)
const CPS = 11;   // typing speed, characters a second
const HOLD_MS = 1000;   // #885 a whole second, so a stray grip press never opens SAY

export class VJDude {
  constructor(rig, home, opts = {}) {
    this.rig = rig; this.home = home; this.opts = opts;
    this.obj = new THREE.Group(); this.obj.name = 'vjdude'; rig.add(this.obj);
    this.robotRoot = new THREE.Group(); this.obj.add(this.robotRoot);
    this.robot = new RobotAvatar2(this.robotRoot);
    this.loading = null;
    this.draft = ''; this.draftOn = false; this.dictating = false;
    this.typing = null;   // { text, n, t, hand }
    this.shown = '';      // what the panel's field shows (typed so far / last sent)
    this.status = '';
    this.hover = null; this.armed = new Map(); this.sayArm = false;
    this.onSend = null;   // (text) => void : the main app's scroller step
    this.onDrop = null;
    this._buildPanel(); this._buildDraft(); this._buildDot();
    this.load();
  }
  // ---------------------------------------------------------------- build
  _buildPanel() {
    const c = this.pc = document.createElement('canvas'); c.width = PANEL.cw; c.height = PANEL.ch;
    this.pg = c.getContext('2d');
    this.ptex = new THREE.CanvasTexture(c); this.ptex.colorSpace = THREE.SRGBColorSpace; this.ptex.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: this.ptex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(PANEL.w, PANEL.h), m);
    this.panel.position.copy(PANEL.p); this.panel.rotation.y = PANEL.yaw; this.panel.renderOrder = 6; this.panel.name = 'vjdudePanel';
    this.obj.add(this.panel);
    this.pDirty = true;
  }
  _buildDraft() {
    const c = this.dc = document.createElement('canvas'); c.width = DRAFT.cw; c.height = DRAFT.ch;
    this.dg = c.getContext('2d');
    this.dtex = new THREE.CanvasTexture(c); this.dtex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: this.dtex, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false });
    this.card = new THREE.Mesh(new THREE.PlaneGeometry(DRAFT.w, DRAFT.h), m);
    // beside the panel, on its DJ side (panel-local +x), a little forward and lower
    this.card.position.set(PANEL.w / 2 + DRAFT.w / 2 + 0.03, -0.05, 0.03); this.card.renderOrder = 8;
    this.card.layers.set(USER_LAYER); this.card.visible = false; this.card.name = 'vjdudeDraft';
    this.panel.add(this.card);
    this.dDirty = true;
    this.btns = [];   // draft buttons in card px: { id, x, y, w, h }
  }
  _buildDot() {   // where the tip will land on the draft card: a small ring, DJ-only
    const g = new THREE.RingGeometry(0.004, 0.0065, 24);
    this.dot = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false }));
    this.dot.renderOrder = 9; this.dot.layers.set(USER_LAYER); this.dot.visible = false; this.card.add(this.dot);
  }
  async load() {
    if (this.loading) return this.loading;
    this.loading = this.robot.load(ROBOT_GLB).then(() => {
      // the dude is a real stage piece: drawn for the DJ's eyes and for every camera (the DJ's own avatar stays camera-only)
      this.robotRoot.traverse(o => { o.layers.set(0); });
      this.robot.ready = true;
    }).catch(e => { console.warn('vjdude robot', e); this.status = 'robot did not load'; this.pDirty = true; });
    return this.loading;
  }
  // ---------------------------------------------------------------- on / place / save
  get on() { return this.obj.visible; }
  setOn(v, save = true) { this.obj.visible = !!v; if (save) this.save(); }
  restore() {
    let s = null; try { s = JSON.parse(localStorage.getItem(STORE)); } catch {}
    if (s && s.p) { this.obj.position.fromArray(s.p); this.obj.rotation.set(0, s.yaw || 0, 0); this.obj.scale.setScalar(clamp(s.s || 1, 0.5, 2)); this.obj.visible = s.on !== false; }
    else this.reset(false);
  }
  reset(save = true) {
    const h = this.home(); this.obj.position.copy(h.p); this.obj.rotation.set(0, h.yaw || 0, 0); this.obj.scale.setScalar(1); this.obj.visible = true;
    if (save) this.save();
  }
  save() { try { localStorage.setItem(STORE, JSON.stringify({ p: this.obj.position.toArray(), yaw: this.obj.rotation.y, s: this.obj.scale.x, on: this.obj.visible })); } catch {} }
  // ---------------------------------------------------------------- prop interface (xr.js ctx.props)
  hit(P) {   // grip on his body or the panel's frame carries the whole piece
    if (!this.obj.visible) return false;
    this.obj.updateMatrixWorld();
    const l = this.obj.worldToLocal(P.clone()), s = 1;
    const body = Math.hypot(l.x, l.z) < 0.32 * s && l.y > 0.85 && l.y < 1.95;
    const pl = this.panel.worldToLocal(P.clone());
    const panel = Math.abs(pl.x) < PANEL.w / 2 + 0.03 && Math.abs(pl.y) < PANEL.h / 2 + 0.03 && Math.abs(pl.z) < 0.05
      && !(Math.abs(pl.x) < PANEL.w / 2 - 0.04 && Math.abs(pl.y) < PANEL.h / 2 - 0.04);   // the frame band, not the face
    return body || panel;
  }
  grab() { this.held = true; }
  hold(world) {   // stays upright, stands on the floor
    const p = V(), q = new THREE.Quaternion(), s = V();
    this.rig.updateMatrixWorld();
    new THREE.Matrix4().copy(this.rig.matrixWorld).invert().multiply(world).decompose(p, q, s);
    const f = V(0, 0, -1).applyQuaternion(q); f.y = 0;
    if (f.lengthSq() > 1e-6) this.obj.rotation.set(0, Math.atan2(-f.x, -f.z), 0);
    this.obj.position.set(p.x, 0, p.z);
  }
  release() { this.held = false; this.save(); }
  scaleTo(s) { this.obj.scale.setScalar(clamp(s, 0.5, 2)); }
  // ---------------------------------------------------------------- SAY
  setDictating(on) { this.dictating = !!on; this.draftOn = this.draftOn || !!on; this.dDirty = this.pDirty = true; }
  setDraft(t) { this.draft = String(t || ''); this.draftOn = true; this.dDirty = true; }
  clearDraft() { this.draft = ''; this.draftOn = false; this.dictating = false; this.dDirty = true; }
  setStatus(t) { if (t !== this.status) { this.status = t; this.pDirty = true; } }
  setArm(on) { if (on !== this.sayArm) { this.sayArm = on; this.pDirty = true; } }
  type(text) {   // the on-camera part: he types it out on the panel, then calls back
    return new Promise(res => { this.typing = { text: [...text], n: 0, t: 0, hand: 0, done: res }; this.shown = ''; this.pDirty = true; });
  }
  // ---------------------------------------------------------------- per frame
  tick(dt, tips, xrOn) {
    if (!this.obj.visible) return;
    this.obj.updateMatrixWorld(true);
    this._typeStep(dt);
    this._pokes(tips || []);
    this._pose(dt);
    if (this.pDirty) { this._drawPanel(); this.pDirty = false; }
    this.card.visible = this.draftOn;
    if (this.dDirty && this.draftOn) { this._drawDraft(); this.dDirty = false; }
  }
  _typeStep(dt) {
    const T = this.typing; if (!T) return;
    const total = T.text.length, rate = CPS * (total > 60 ? 1 + (total - 60) / 40 : 1);   // long messages speed up (the shot stays short)
    T.t += dt;
    const want = Math.min(total, Math.floor(T.t * rate));
    while (T.n < want) {
      const ch = T.text[T.n++]; this.shown += ch;
      T.key = ch; T.keyT = 0.12; T.hand = 1 - T.hand;
      if (ch === ' ') T.t -= 0.06;   // a small pause at each space
    }
    if (T.keyT > 0) T.keyT -= dt;
    this.pDirty = true;
    if (T.n >= total) { T.end = (T.end || 0) + dt; if (T.end > 0.45) { this.typing = null; T.done && T.done(); } }
  }
  _keyPx(ch) {   // panel canvas px of a key, or the space bar
    const u = String(ch || ' ').toUpperCase();
    for (let r = 0; r < KB_ROWS.length; r++) {
      const i = KB_ROWS[r].indexOf(u);
      if (i >= 0) return [KB.x0 + r * 30 + i * KB.kw + KB.kw / 2, KB.y0 + r * KB.rh + KB.rh / 2];
    }
    return [PANEL.cw / 2, KB.y0 + 3 * KB.rh + 18];
  }
  _panelPt(px, py, lift = 0) {   // canvas px -> world point on the panel (lift = metres off its face, toward the dude)
    const x = (px / PANEL.cw - 0.5) * PANEL.w, y = (0.5 - py / PANEL.ch) * PANEL.h;
    return this.panel.localToWorld(V(x, y, -lift));
  }
  _pose(dt) {
    const R = this.robot; if (!R.ready) return;
    const t = performance.now() / 1000, o = this.obj;
    const L = (x, y, z) => o.localToWorld(V(x, y, z));
    const T = this.typing;
    // head: looks at the panel (at the key being hit while typing), a light nod
    const head = L(0, 1.58, 0);
    const look = T ? this._panelPt(...this._keyPx(T.key), 0) : this.panel.localToWorld(V(0, 0.02, 0));
    const d = look.clone().sub(head).normalize();
    const nod = 0.03 * Math.sin(t * 2.1);
    const yaw = Math.atan2(-d.x, -d.z), pitch = Math.asin(clamp(d.y, -1, 1)) + nod;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
    // hands: resting at the bottom of the panel; while typing the hitting hand dips onto its key
    const fwd = V(0, 0, 1).applyQuaternion(this.panel.getWorldQuaternion(new THREE.Quaternion())).negate();   // panel face toward the dude
    const side = V(1, 0, 0).applyQuaternion(this.panel.getWorldQuaternion(new THREE.Quaternion()));
    const restL = this._panelPt(PANEL.cw * 0.34, KB.y0 + 70, 0.05), restR = this._panelPt(PANEL.cw * 0.66, KB.y0 + 70, 0.05);
    const hands = [restL, restR].map((p, i) => ({ p: p.add(V(0, 0.006 * Math.sin(t * 1.3 + i), 0)), f: fwd.clone().negate().add(V(0, -0.5, 0)).normalize(), s: side.clone().multiplyScalar(i ? 1 : -1), curl: 0.55, curlIndex: 0.25 }));
    if (T && T.key != null) {
      const k = this._keyPx(T.key), hi = (k[0] < PANEL.cw / 2 ? 0 : 1);
      const dip = T.keyT > 0 ? Math.sin(Math.PI * (1 - T.keyT / 0.12)) : 0;
      hands[hi].p = this._panelPt(k[0], k[1], 0.035 - 0.03 * dip);
      hands[hi].curlIndex = 0.05;
    }
    try { R.update({ head: { p: head, q }, hands, mic: T ? 0.3 : 0, dt }); } catch (e) { if (!this._warned) { this._warned = true; console.warn(e); } }
  }
  // ---------------------------------------------------------------- draft card: glow within a few cm, a dot where the tip lands, press on contact
  _pokes(tips) {
    let hov = null, best = 1e9, dotP = null;
    if (this.card.visible) {
      this.card.updateMatrixWorld();
      for (const t of tips) {
        const l = this.card.worldToLocal(t.p.clone());
        const px = (l.x / DRAFT.w + 0.5) * DRAFT.cw, py = (0.5 - l.y / DRAFT.h) * DRAFT.ch;
        const inside = px > -10 && px < DRAFT.cw + 10 && py > -10 && py < DRAFT.ch + 10;
        const near = inside && l.z < 0.15 && l.z > -0.03;
        if (near && Math.abs(l.z) < best) { best = Math.abs(l.z); dotP = [l.x, l.y, l.z]; }
        const b = inside ? this.btns.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) : null;
        if (b && l.z < 0.04 && l.z > -0.03) hov = b.id;
        // a press: the tip crosses the face (within 6 mm) over a button, once until it pulls back 3 cm
        const key = t.st;
        if (b && l.z < 0.006 && l.z > -0.03 && !this.armed.get(key)) { this.armed.set(key, true); this._press(b.id); }
        if (!b || l.z > 0.03) this.armed.set(key, false);
      }
    }
    if (hov !== this.hover) { this.hover = hov; this.dDirty = true; }
    if (dotP) {
      this.dot.visible = true; this.dot.position.set(dotP[0], dotP[1], 0.001);
      const k = clamp(1 - dotP[2] / 0.15, 0.2, 1); this.dot.scale.setScalar(2 - k); this.dot.material.opacity = 0.3 + 0.6 * k;
    } else this.dot.visible = false;
  }
  _press(id) {
    if (id === 'send') { const t = this.draft.trim(); if (!t) return; this.clearDraft(); this.onSend && this.onSend(t); }
    else if (id === 'drop') { this.clearDraft(); this.onDrop && this.onDrop(); }
    else if (id === 'edit') { this.opts.edit && this.opts.edit(); }
  }
  // ---------------------------------------------------------------- drawing
  _drawPanel() {
    const g = this.pg, W = PANEL.cw, H = PANEL.ch;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(6,26,42,0.55)'; this._rr(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.9)'; g.lineWidth = 4; this._rr(g, 4, 4, W - 8, H - 8, 26); g.stroke();
    g.fillStyle = '#7fe9ff'; g.font = '700 38px system-ui, sans-serif'; g.textBaseline = 'middle'; g.fillText('DIRROVJDUDE', 36, 52);
    g.font = '500 24px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(160,230,255,0.75)';
    g.fillText(this.typing ? 'TYPING…' : this.status || 'SAY: READY', W - 36, 52); g.textAlign = 'left';
    // message field
    g.fillStyle = 'rgba(0,0,0,0.35)'; this._rr(g, 36, 96, W - 72, 360, 14); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.45)'; g.lineWidth = 2; this._rr(g, 36, 96, W - 72, 360, 14); g.stroke();
    const txt = this.shown;
    g.fillStyle = '#eafcff'; g.font = '600 40px system-ui, sans-serif';
    const lines = this._wrap(g, txt + (this.typing && Math.floor(performance.now() / 300) % 2 ? '▌' : ''), W - 120);
    lines.slice(-6).forEach((l, i) => g.fillText(l, 60, 140 + i * 52));
    if (!txt && !this.typing) { g.fillStyle = 'rgba(160,230,255,0.5)'; g.font = '500 28px system-ui, sans-serif'; g.fillText(this.sayArm ? 'LET GO TO TALK' : 'WAITING FOR A MESSAGE', 60, 276); }
    // keyboard strip
    const T = this.typing, hot = T && T.keyT > 0 ? String(T.key).toUpperCase() : null;
    for (let r = 0; r < KB_ROWS.length; r++) for (let i = 0; i < KB_ROWS[r].length; i++) {
      const ch = KB_ROWS[r][i], x = KB.x0 + r * 30 + i * KB.kw, y = KB.y0 + r * KB.rh, on = ch === hot;
      g.fillStyle = on ? 'rgba(127,233,255,0.95)' : 'rgba(80,220,255,0.16)'; this._rr(g, x + 4, y + 4, KB.kw - 8, KB.rh - 8, 8); g.fill();
      g.fillStyle = on ? '#032' : 'rgba(200,245,255,0.8)'; g.font = '600 24px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(ch, x + KB.kw / 2, y + KB.rh / 2); g.textAlign = 'left';
    }
    const sp = hot === ' ' || (T && T.keyT > 0 && T.key === ' ');
    g.fillStyle = sp ? 'rgba(127,233,255,0.95)' : 'rgba(80,220,255,0.16)'; this._rr(g, W / 2 - 220, KB.y0 + 3 * KB.rh + 2, 440, 34, 8); g.fill();
    this.ptex.needsUpdate = true;
  }
  _drawDraft() {
    const g = this.dg, W = DRAFT.cw, H = DRAFT.ch;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(14,18,26,0.92)'; this._rr(g, 3, 3, W - 6, H - 6, 20); g.fill();
    g.strokeStyle = this.dictating ? 'rgba(255,80,80,0.95)' : 'rgba(120,200,255,0.8)'; g.lineWidth = 4; this._rr(g, 3, 3, W - 6, H - 6, 20); g.stroke();
    g.textBaseline = 'middle'; g.font = '600 22px system-ui, sans-serif'; g.fillStyle = this.dictating ? '#ff8a8a' : '#9fd8ff';
    g.fillText(this.dictating ? 'DRAFT · ONLY YOU SEE THIS · MIC OFF THE MASTER' : 'DRAFT · ONLY YOU SEE THIS', 24, 30);
    g.fillStyle = 'rgba(255,255,255,0.06)'; this._rr(g, 20, 52, W - 40, 196, 12); g.fill();
    const edit = { id: 'edit', x: 20, y: 52, w: W - 40, h: 196 };
    if (this.hover === 'edit') { g.strokeStyle = 'rgba(127,233,255,0.9)'; g.lineWidth = 3; this._rr(g, 20, 52, W - 40, 196, 12); g.stroke(); }
    g.font = '500 30px system-ui, sans-serif'; g.fillStyle = '#f2f6fa';
    const lines = this._wrap(g, this.draft || '', W - 72);
    if (!this.draft) { g.fillStyle = 'rgba(200,220,240,0.55)'; g.font = '500 24px system-ui, sans-serif'; g.fillText('Tap the keyboard mic and speak, or type', 36, 150); }
    else lines.slice(-5).forEach((l, i) => g.fillText(l, 36, 84 + i * 38));
    const bw = (W - 60) / 2, by = 268, bh = 98;
    const send = { id: 'send', x: 20, y: by, w: bw, h: bh }, drop = { id: 'drop', x: 40 + bw, y: by, w: bw, h: bh };
    for (const [b, col, lab] of [[send, '#1f9d55', '✓  SEND'], [drop, '#c0392b', '✕  DROP']]) {
      const hv = this.hover === b.id;
      g.fillStyle = col; g.globalAlpha = hv ? 1 : 0.72; this._rr(g, b.x, b.y, b.w, b.h, 16); g.fill(); g.globalAlpha = 1;
      if (hv) { g.strokeStyle = '#ffffff'; g.lineWidth = 4; this._rr(g, b.x, b.y, b.w, b.h, 16); g.stroke(); }
      g.fillStyle = '#fff'; g.font = '700 36px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(lab, b.x + b.w / 2, b.y + b.h / 2); g.textAlign = 'left';
    }
    this.btns = [edit, send, drop];
    this.dtex.needsUpdate = true;
  }
  _wrap(g, s, maxW) {
    const out = []; let line = '';
    for (const w of s.split(/(\s+)/)) { const tr = line + w; if (g.measureText(tr).width > maxW && line.trim()) { out.push(line.trimEnd()); line = w.trimStart(); } else line = tr; }
    if (line || !out.length) out.push(line); return out;
  }
  _rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
}
export { HOLD_MS };
