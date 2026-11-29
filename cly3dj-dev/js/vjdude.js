// DirroVJdude: the ROBOT v2 avatar standing behind a see-through holographic VJ desk, a stage prop the DJ can carry
// and stretch (grip, two-hand grip) like the flight case.
// #884 stage 1, SAY: the DJ dictates with the headset keyboard, fixes it on a draft card only he sees (USER_LAYER),
//   taps the green tick, and the dude types it out letter by letter (on camera) before it goes on the scroller.
// #886 stage 2, the cue engine: a setlist in three sections (SUNSET / MAIN / AFTER), each a list of cues "after n
//   bars, do X" on the bar clock (the playing deck's BPM). About a second before a cue is due the dude reaches for
//   the matching pad, slider or T-bar on his panel and pokes / drags it; the action fires when his finger lands.
//   The DJ can press the same panel himself (glow + a dot where the tip lands, no haptics); a DJ press on the control
//   the dude is reaching for wins (that cue is done). REC writes the DJ's own panel presses into the section.
import * as THREE from 'three';
import { RobotAvatar2, ROBOT_GLB } from './robot2.js';
import { USER_LAYER } from './fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const STORE = 'vire.vjdude', SET_STORE = 'vire.vjSet';
// panel, in dude space (the dude stands at the origin facing -z; his right hand is +x). Front (+z local) = DJ / audience
const PANEL = { w: 0.86, h: 0.56, p: V(0.40, 1.30, -0.32), yaw: 2.36, cw: 1400, ch: 912 };
const DRAFT = { w: 0.36, h: 0.22, cw: 640, ch: 390 };
const KB_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const KB = { y0: 712, rh: 46, x0: 330, kw: 74 };
const CPS = 11;
const HOLD_MS = 1000;   // #885
const SECTIONS = ['sunset', 'main', 'after'], SEC_NAME = { sunset: 'SUNSET', main: 'MAIN', after: 'AFTER' };
const REACH_S = 1.0;   // he starts reaching this long before a cue is due
// the panel's controls (canvas px). Pads fire one action; sliders and the T-bar take a value
const PADS = ['cyclo', 'dome', 'laser', 'mist', 'pano', 'gopro1', 'gopro2', 'headset'];
const PAD_R = { x0: 676, y0: 228, w: 168, h: 74, gx: 10, gy: 12 };
const SLIDERS = { turn: { y: 420 }, ev: { y: 488 } }, SL = { x0: 830, x1: 1350 };
const TBAR = { x0: 760, x1: 1350, y: 590 };
const TRANSPORT = ['auto', 'fire', 'hold', 'skip', 'back', 'rec'], TR = { x0: 676, y: 148, w: 108, h: 56, g: 7 };
const ROW = { x0: 30, y0: 200, w: 620, h: 52, n: 7 };

const DEFAULT_SET = {   // gap = bars after the cue before it (the first: after the section starts)
  sunset: [{ gap: 0, a: 'dome', v: true }, { gap: 4, a: 'mist', v: '1/4' }, { gap: 8, a: 'gopro1' }, { gap: 8, a: 'turn', v: 90 }, { gap: 16, a: 'pano' }, { gap: 16, a: 'gopro2' }],
  main: [{ gap: 0, a: 'cyclo', v: true }, { gap: 8, a: 'laser', v: true }, { gap: 8, a: 'tbar', v: 1 }, { gap: 16, a: 'gopro2' }, { gap: 16, a: 'mist', v: 'off' }, { gap: 16, a: 'tbar', v: 0 }, { gap: 16, a: 'headset' }],
  after: [{ gap: 0, a: 'laser', v: false }, { gap: 4, a: 'cyclo', v: false }, { gap: 4, a: 'mist', v: '1/2' }, { gap: 8, a: 'ev', v: -1 }, { gap: 16, a: 'pano' }],
};

export class VJDude {
  // opts.acts: { id: { label, kind: 'pad'|'slider'|'tbar', fire(v), get() -> current state/value, next?() -> value a tap sets,
  //   min, max, fmt(v) } }; opts.bpm() -> beats a minute for the bar clock; opts.edit() opens SAY
  constructor(rig, home, opts = {}) {
    this.rig = rig; this.home = home; this.opts = opts; this.acts = opts.acts || {};
    this.obj = new THREE.Group(); this.obj.name = 'vjdude'; rig.add(this.obj);
    this.robotRoot = new THREE.Group(); this.obj.add(this.robotRoot);
    this.robot = new RobotAvatar2(this.robotRoot);
    this.loading = null;
    this.draft = ''; this.draftOn = false; this.dictating = false;
    this.typing = null; this.shown = ''; this.status = '';
    this.hover = null; this.phover = null; this.armed = new Map(); this.sayArm = false;
    this.onSend = null; this.onDrop = null;
    // cue engine
    this.set = this._loadSet();
    this.sec = 'sunset'; this.idx = 0; this.bars = 0; this.auto = false; this.hold = false;
    this.rec = false; this.recBars = 0; this.scroll = 0;
    this.anim = null;   // the dude's reach: { cue, ctl, t, phase, from, to, v0, v1, fired }
    this.djDrag = null; // the DJ dragging a slider / the T-bar: { id, st }
    this.flash = new Map();   // control id -> seconds left of a press flash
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
    this.card.position.set(PANEL.w / 2 + DRAFT.w / 2 + 0.03, -0.05, 0.03); this.card.renderOrder = 8;
    this.card.layers.set(USER_LAYER); this.card.visible = false; this.card.name = 'vjdudeDraft';
    this.panel.add(this.card);
    this.dDirty = true; this.btns = [];
  }
  _buildDot() {   // where the tip will land: a small ring on the draft card and one on the panel, DJ-only
    const mk = parent => {
      const d = new THREE.Mesh(new THREE.RingGeometry(0.004, 0.0065, 24), new THREE.MeshBasicMaterial({ color: 0x7fe9ff, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false, toneMapped: false }));
      d.renderOrder = 9; d.layers.set(USER_LAYER); d.visible = false; parent.add(d); return d;
    };
    this.dot = mk(this.card); this.pdot = mk(this.panel);
  }
  async load() {
    if (this.loading) return this.loading;
    this.loading = this.robot.load(ROBOT_GLB).then(() => {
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
    if (s && s.p) { this.obj.position.fromArray(s.p); this.obj.rotation.set(0, s.yaw || 0, 0); this.obj.scale.setScalar(clamp(s.s || 1, 0.5, 2)); this.obj.visible = s.on !== false; if (SECTIONS.includes(s.sec)) this.sec = s.sec; }
    else this.reset(false);
  }
  reset(save = true) {
    const h = this.home(); this.obj.position.copy(h.p); this.obj.rotation.set(0, h.yaw || 0, 0); this.obj.scale.setScalar(1); this.obj.visible = true;
    if (save) this.save();
  }
  save() { try { localStorage.setItem(STORE, JSON.stringify({ p: this.obj.position.toArray(), yaw: this.obj.rotation.y, s: this.obj.scale.x, on: this.obj.visible, sec: this.sec })); } catch {} }
  _loadSet() {
    let s = null; try { s = JSON.parse(localStorage.getItem(SET_STORE)); } catch {}
    const out = {};
    for (const k of SECTIONS) out[k] = (s && Array.isArray(s[k]) ? s[k] : DEFAULT_SET[k]).filter(c => c && typeof c.a === 'string').map(c => ({ gap: Math.max(0, Math.round(+c.gap || 0)), a: c.a, v: c.v }));
    return out;
  }
  saveSet() { try { localStorage.setItem(SET_STORE, JSON.stringify(this.set)); } catch {} }
  resetSet() { this.set = JSON.parse(JSON.stringify(DEFAULT_SET)); this.saveSet(); this.idx = 0; this.bars = 0; this.pDirty = true; }
  // ---------------------------------------------------------------- prop interface (xr.js ctx.props)
  hit(P) {
    if (!this.obj.visible) return false;
    this.obj.updateMatrixWorld();
    const l = this.obj.worldToLocal(P.clone());
    const body = Math.hypot(l.x, l.z) < 0.32 && l.y > 0.85 && l.y < 1.95;
    const pl = this.panel.worldToLocal(P.clone());
    const panel = Math.abs(pl.x) < PANEL.w / 2 + 0.03 && Math.abs(pl.y) < PANEL.h / 2 + 0.03 && Math.abs(pl.z) < 0.05
      && !(Math.abs(pl.x) < PANEL.w / 2 - 0.04 && Math.abs(pl.y) < PANEL.h / 2 - 0.04);
    return body || panel;
  }
  grab() { this.held = true; }
  hold(world) {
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
  type(text) { return new Promise(res => { this.typing = { text: [...text], n: 0, t: 0, done: res }; this.shown = ''; this.pDirty = true; }); }
  // ---------------------------------------------------------------- cue engine
  get cues() { return this.set[this.sec] || []; }
  get next() { return this.cues[this.idx] || null; }
  cueLabel(c) {
    const A = this.acts[c.a]; if (!A) return c.a.toUpperCase();
    return A.label + (c.v === undefined ? '' : ' ' + (A.fmt ? A.fmt(c.v) : (c.v === true ? 'ON' : c.v === false ? 'OFF' : String(c.v).toUpperCase())));
  }
  setSection(k) { if (!SECTIONS.includes(k)) return; this.sec = k; this.idx = 0; this.bars = 0; this.scroll = 0; this.anim = null; this.save(); this.pDirty = true; }
  setAuto(v) { this.auto = !!v; if (this.auto) this.hold = false; this.pDirty = true; }
  fireNow() { const c = this.next; if (!c || this.anim) return; this._startReach(c, 0.45); }
  skip() { if (this.idx < this.cues.length) { this.idx++; this.bars = 0; this.anim = null; this.pDirty = true; } }
  back() { if (this.idx > 0) { this.idx--; this.bars = 0; this.anim = null; this.pDirty = true; } }
  _bpm() { const b = this.opts.bpm ? +this.opts.bpm() : 0; return b > 40 && b < 250 ? b : 124; }
  _stepEngine(dt) {
    const barsPerS = this._bpm() / 240;
    if (this.rec) this.recBars += dt * barsPerS;
    if (!this.auto || this.hold) return;
    const c = this.next; if (!c) return;
    if (!this.anim) {
      this.bars += dt * barsPerS;
      if (this.bars >= c.gap - REACH_S * barsPerS) this._startReach(c, REACH_S);
    }
    this.pDirty = true;
  }
  _ctlPx(id, v) {   // canvas px the finger goes to for a control (and value, for sliders / the T-bar)
    const pi = PADS.indexOf(id);
    if (pi >= 0) { const col = pi % 4, row = Math.floor(pi / 4); return [PAD_R.x0 + col * (PAD_R.w + PAD_R.gx) + PAD_R.w / 2, PAD_R.y0 + row * (PAD_R.h + PAD_R.gy) + PAD_R.h / 2]; }
    if (SLIDERS[id]) return [SL.x0 + (SL.x1 - SL.x0) * this._norm(id, v), SLIDERS[id].y];
    if (id === 'tbar') return [TBAR.x0 + (TBAR.x1 - TBAR.x0) * clamp(+v || 0, 0, 1), TBAR.y];
    const ti = TRANSPORT.indexOf(id);
    if (ti >= 0) return [TR.x0 + ti * (TR.w + TR.g) + TR.w / 2, TR.y + TR.h / 2];
    return [PANEL.cw * 0.7, 300];
  }
  _norm(id, v) { const A = this.acts[id]; if (!A) return 0; return clamp(((+v) - A.min) / (A.max - A.min), 0, 1); }
  _val(id) { const A = this.acts[id]; try { return A && A.get ? A.get() : 0; } catch { return 0; } }
  _startReach(cue, lead) {
    const A = this.acts[cue.a]; if (!A) { this.idx++; this.bars = 0; return; }
    const slide = A.kind === 'slider' || A.kind === 'tbar';
    const v0 = slide ? +this._val(cue.a) || 0 : 0, v1 = slide ? +cue.v : 0;
    this.anim = { cue, id: cue.a, kind: A.kind, t: 0, lead, v0, v1, fired: false, sent: -1 };
    this.pDirty = true;
  }
  _stepAnim(dt) {
    const a = this.anim; if (!a) return;
    a.t += dt;
    const slide = a.kind === 'slider' || a.kind === 'tbar', drag = slide ? 0.7 : 0.14;
    if (slide && a.t > a.lead) {   // pulling it: send the value along the way (about 10 a second), the last one exact
      const k = clamp((a.t - a.lead) / drag, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
      const v = a.v0 + (a.v1 - a.v0) * e;
      if (k >= 1 || a.t - a.sent > 0.1) { a.sent = a.t; this._fire(a.id, k >= 1 ? a.v1 : v, false); }
      a.cur = v;
    }
    if (!a.fired && a.t >= a.lead + (slide ? drag : 0)) {
      a.fired = true;
      if (!slide) this._fire(a.id, a.cue.v === undefined ? this._tapValue(a.id) : a.cue.v, false);
      this.idx++; this.bars = 0; this.flash.set(a.id, 0.35);
    }
    if (a.t >= a.lead + (slide ? drag : 0.14) + 0.45) this.anim = null;
    this.pDirty = true;
  }
  _tapValue(id) { const A = this.acts[id]; if (!A) return undefined; try { return A.next ? A.next() : undefined; } catch { return undefined; } }
  _fire(id, v, byDJ) {
    const A = this.acts[id]; if (!A) return;
    try { A.fire(v); } catch (e) { console.warn('vjdude cue', id, e); }
    if (byDJ && this.rec && A.kind === 'pad') {   // REC: the DJ's own pad presses go into the section
      this.set[this.sec].push({ gap: Math.round(this.recBars), a: id, v }); this.recBars = 0; this.saveSet();
    }
    this.pDirty = true;
  }
  // ---------------------------------------------------------------- per frame
  tick(dt, tips, xrOn) {
    if (!this.obj.visible) return;
    this.obj.updateMatrixWorld(true);
    this._typeStep(dt);
    this._stepEngine(dt);
    this._stepAnim(dt);
    for (const [k, t] of this.flash) { if (t - dt <= 0) this.flash.delete(k); else this.flash.set(k, t - dt); this.pDirty = true; }
    this._pokes(tips || []);
    this._pose(dt);
    const now = performance.now();   // the panel canvas is big: redraw at most ~12 times a second (Quest upload cost)
    if (this.pDirty && now - (this._drawT || 0) > 80) { this._drawT = now; this._drawPanel(); this.pDirty = false; }
    this.card.visible = this.draftOn;
    if (this.dDirty && this.draftOn) { this._drawDraft(); this.dDirty = false; }
  }
  _typeStep(dt) {
    const T = this.typing; if (!T) return;
    const total = T.text.length, rate = CPS * (total > 60 ? 1 + (total - 60) / 40 : 1);
    T.t += dt;
    const want = Math.min(total, Math.floor(T.t * rate));
    while (T.n < want) { const ch = T.text[T.n++]; this.shown += ch; T.key = ch; T.keyT = 0.12; if (ch === ' ') T.t -= 0.06; }
    if (T.keyT > 0) T.keyT -= dt;
    this.pDirty = true;
    if (T.n >= total) { T.end = (T.end || 0) + dt; if (T.end > 0.45) { this.typing = null; T.done && T.done(); } }
  }
  _keyPx(ch) {
    const u = String(ch || ' ').toUpperCase();
    for (let r = 0; r < KB_ROWS.length; r++) { const i = KB_ROWS[r].indexOf(u); if (i >= 0) return [KB.x0 + r * 28 + i * KB.kw + KB.kw / 2, KB.y0 + r * KB.rh + KB.rh / 2]; }
    return [PANEL.cw / 2, KB.y0 + 3 * KB.rh + 16];
  }
  _panelPt(px, py, lift = 0) {   // canvas px -> world point on the panel (lift = metres toward the dude, behind the face)
    const x = (px / PANEL.cw - 0.5) * PANEL.w, y = (0.5 - py / PANEL.ch) * PANEL.h;
    return this.panel.localToWorld(V(x, y, -lift));
  }
  _pose(dt) {
    const R = this.robot; if (!R.ready) return;
    const t = performance.now() / 1000, o = this.obj;
    const pq = this.panel.getWorldQuaternion(new THREE.Quaternion());
    const toDude = V(0, 0, -1).applyQuaternion(pq);           // from the panel face toward him
    const right = V(1, 0, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));   // his right
    const T = this.typing, A = this.anim;
    // the point he is working on (canvas px) and which hand: canvas left (small px) is on his right, he stands behind it
    let work = null, lift = 0.03;
    if (T && T.key != null) { work = this._keyPx(T.key); lift = T.keyT > 0 ? 0.035 - 0.03 * Math.sin(Math.PI * (1 - T.keyT / 0.12)) : 0.035; }
    else if (A) {
      const slide = A.kind === 'slider' || A.kind === 'tbar';
      const k = clamp(A.t / A.lead, 0, 1), reach = k * k * (3 - 2 * k);
      const target = this._ctlPx(A.id, slide ? (A.cur ?? A.v0) : 0);
      const restPx = target[0] < PANEL.cw / 2 ? [PANEL.cw * 0.30, KB.y0 + 70] : [PANEL.cw * 0.70, KB.y0 + 70];
      work = [restPx[0] + (target[0] - restPx[0]) * reach, restPx[1] + (target[1] - restPx[1]) * reach];
      const after = A.t - A.lead, press = slide ? (after > 0 && after < 0.7) : (after > 0 && after < 0.14);
      lift = press ? (slide ? 0.004 : 0.035 - 0.03 * Math.sin(Math.PI * clamp(after / 0.14, 0, 1))) : 0.035 + 0.04 * (1 - reach);
      if (after > (slide ? 0.7 : 0.14)) { const back = clamp((after - (slide ? 0.7 : 0.14)) / 0.45, 0, 1); work = [target[0] + (restPx[0] - target[0]) * back, target[1] + (restPx[1] - target[1]) * back]; lift = 0.035 + 0.04 * back; }
    }
    const head = o.localToWorld(V(0, 1.58, 0));
    const look = work ? this._panelPt(work[0], work[1], 0) : this.panel.localToWorld(V(0, 0.02, 0));
    const d = look.clone().sub(head).normalize();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.asin(clamp(d.y, -1, 1)) + 0.03 * Math.sin(t * 2.1), Math.atan2(-d.x, -d.z), 0, 'YXZ'));
    const F = toDude.clone().negate().add(V(0, -0.45, 0)).normalize();   // fingers toward the panel, a little down
    const hand = (px, i, lf) => {   // index tip on (px, lf metres behind the face): the wrist sits back along the fingers
      const tip = this._panelPt(px[0], px[1], lf);
      return { p: tip.addScaledVector(F, -0.10), f: F.clone(), s: right.clone().multiplyScalar(i ? 1 : -1), curl: 0.55, curlIndex: 0.25 };
    };
    // hands: [left, right]. Rest: his right hand under canvas 0.30, his left under 0.70
    const hands = [hand([PANEL.cw * 0.70, KB.y0 + 70], 0, 0.06), hand([PANEL.cw * 0.30, KB.y0 + 70], 1, 0.06)];
    hands.forEach((h, i) => h.p.y += 0.006 * Math.sin(t * 1.3 + i));
    if (work) { const hi = work[0] < PANEL.cw / 2 ? 1 : 0; hands[hi] = hand(work, hi, lift); hands[hi].curlIndex = 0.05; }
    try { R.update({ head: { p: head, q }, hands, mic: T ? 0.3 : 0, dt }); } catch (e) { if (!this._warned) { this._warned = true; console.warn(e); } }
  }
  // ---------------------------------------------------------------- the DJ's pokes: draft card and panel (glow within a few cm, a dot where the tip lands)
  _pokes(tips) {
    let hov = null, best = 1e9, dotP = null, phov = null, pbest = 1e9, pdotP = null;
    this.panel.updateMatrixWorld();
    for (const t of tips) {
      const key = t.st;
      if (this.card.visible) {
        const l = this.card.worldToLocal(t.p.clone());
        const px = (l.x / DRAFT.w + 0.5) * DRAFT.cw, py = (0.5 - l.y / DRAFT.h) * DRAFT.ch;
        const inside = px > -10 && px < DRAFT.cw + 10 && py > -10 && py < DRAFT.ch + 10;
        if (inside && l.z < 0.15 && l.z > -0.03) {
          if (Math.abs(l.z) < best) { best = Math.abs(l.z); dotP = [l.x, l.y, l.z]; }
          const b = this.btns.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
          if (b && l.z < 0.04) hov = b.id;
          if (b && l.z < 0.006 && !this.armed.get(key)) { this.armed.set(key, true); this._press(b.id); }
          if (!b || l.z > 0.03) this.armed.set(key, false);
          continue;   // the card is in front of the panel's edge: it takes the tip
        }
      }
      const l = this.panel.worldToLocal(t.p.clone());
      const px = (l.x / PANEL.w + 0.5) * PANEL.cw, py = (0.5 - l.y / PANEL.h) * PANEL.ch;
      const inside = px > 0 && px < PANEL.cw && py > 0 && py < PANEL.ch;
      if (this.djDrag && this.djDrag.st === key) {   // dragging: follow while the tip stays within 2 cm of the face
        if (!inside || l.z > 0.02 || l.z < -0.04) this.djDrag = null;
        else this._djSlide(this.djDrag.id, px);
      }
      if (!inside || l.z > 0.15 || l.z < -0.04) { this.armed.set('p' + key, false); continue; }
      if (Math.abs(l.z) < pbest) { pbest = Math.abs(l.z); pdotP = [l.x, l.y, l.z]; }
      const c = this._ctlAt(px, py);
      if (c && l.z < 0.04) phov = c;
      if (c && l.z < 0.006 && !this.armed.get('p' + key)) { this.armed.set('p' + key, true); this._djPress(c, px, key); }
      if (!c || l.z > 0.03) this.armed.set('p' + key, false);
    }
    if (hov !== this.hover) { this.hover = hov; this.dDirty = true; }
    if (phov !== this.phover) { this.phover = phov; this.pDirty = true; }
    const place = (dot, P, w) => {
      if (!P) { dot.visible = false; return; }
      dot.visible = true; dot.position.set(P[0], P[1], 0.001);
      const k = clamp(1 - P[2] / 0.15, 0.2, 1); dot.scale.setScalar(w * (2 - k)); dot.material.opacity = 0.3 + 0.6 * k;
    };
    place(this.dot, dotP, 1); place(this.pdot, pdotP, 1.3);
  }
  _ctlAt(px, py) {   // which control is under a canvas point
    for (let i = 0; i < PADS.length; i++) { const [cx, cy] = this._ctlPx(PADS[i]); if (Math.abs(px - cx) < PAD_R.w / 2 && Math.abs(py - cy) < PAD_R.h / 2) return PADS[i]; }
    for (let i = 0; i < TRANSPORT.length; i++) { const [cx, cy] = this._ctlPx(TRANSPORT[i]); if (Math.abs(px - cx) < TR.w / 2 && Math.abs(py - cy) < TR.h / 2) return TRANSPORT[i]; }
    for (const id in SLIDERS) if (Math.abs(py - SLIDERS[id].y) < 26 && px > SL.x0 - 20 && px < SL.x1 + 20) return id;
    if (Math.abs(py - TBAR.y) < 34 && px > TBAR.x0 - 20 && px < TBAR.x1 + 20) return 'tbar';
    for (let i = 0; i < SECTIONS.length; i++) { if (px > 420 + i * 180 && px < 420 + i * 180 + 168 && py > 22 && py < 80) return 'sec:' + SECTIONS[i]; }
    if (py > ROW.y0 && py < ROW.y0 + ROW.n * ROW.h && px > ROW.x0 && px < ROW.x0 + ROW.w) return 'row:' + Math.floor((py - ROW.y0) / ROW.h);
    if (px > ROW.x0 && px < ROW.x0 + ROW.w && py > ROW.y0 + ROW.n * ROW.h + 8 && py < ROW.y0 + ROW.n * ROW.h + 56) return px < ROW.x0 + ROW.w / 2 ? 'up' : 'down';
    return null;
  }
  _djPress(c, px, st) {
    if (c.startsWith('sec:')) { this.setSection(c.slice(4)); return; }
    if (c.startsWith('row:')) { const i = this.scroll + +c.slice(4); if (i < this.cues.length) { this.idx = i; this.bars = 0; this.anim = null; this.pDirty = true; } return; }
    if (c === 'up') { this.scroll = Math.max(0, this.scroll - 4); this.pDirty = true; return; }
    if (c === 'down') { this.scroll = Math.max(0, Math.min(Math.max(0, this.cues.length - ROW.n), this.scroll + 4)); this.pDirty = true; return; }
    if (c === 'auto') { this.setAuto(!this.auto); return; }
    if (c === 'fire') { this.fireNow(); return; }
    if (c === 'hold') { this.hold = !this.hold; this.pDirty = true; return; }
    if (c === 'skip') { this.skip(); return; }
    if (c === 'back') { this.back(); return; }
    if (c === 'rec') { this.rec = !this.rec; this.recBars = 0; this.pDirty = true; return; }
    // a control: the DJ wins over the dude's reach for the same one
    if (this.anim && this.anim.id === c) { if (!this.anim.fired) { this.idx++; this.bars = 0; } this.anim = null; }
    const A = this.acts[c]; if (!A) return;
    if (A.kind === 'pad') { this._fire(c, this._tapValue(c), true); this.flash.set(c, 0.35); }
    else { this.djDrag = { id: c, st }; this._djSlide(c, px); }
  }
  _djSlide(id, px) {
    const A = this.acts[id]; if (!A) return;
    const k = clamp((px - (id === 'tbar' ? TBAR.x0 : SL.x0)) / ((id === 'tbar' ? TBAR.x1 - TBAR.x0 : SL.x1 - SL.x0)), 0, 1);
    const v = id === 'tbar' ? k : A.min + (A.max - A.min) * k;
    const now = performance.now(); if (this._slideT && now - this._slideT < 90) return; this._slideT = now;
    this._fire(id, v, true);
  }
  _press(id) {
    if (id === 'send') { const t = this.draft.trim(); if (!t) return; this.clearDraft(); this.onSend && this.onSend(t); }
    else if (id === 'drop') { this.clearDraft(); this.onDrop && this.onDrop(); }
    else if (id === 'edit') { this.opts.edit && this.opts.edit(); }
  }
  // ---------------------------------------------------------------- drawing
  _btn(g, x, y, w, h, label, on, id, col = 'rgba(127,233,255,0.95)') {
    const hot = this.flash.has(id), hv = this.phover === id, reach = this.anim && this.anim.id === id && !this.anim.fired;
    g.fillStyle = hot ? '#ffffff' : on ? col : 'rgba(80,220,255,0.14)'; this._rr(g, x, y, w, h, 10); g.fill();
    g.strokeStyle = hv ? '#ffffff' : reach ? 'rgba(255,214,90,0.95)' : 'rgba(80,220,255,0.55)'; g.lineWidth = hv || reach ? 4 : 2; this._rr(g, x, y, w, h, 10); g.stroke();
    g.fillStyle = hot || on ? '#021a24' : 'rgba(210,248,255,0.92)'; g.font = `700 ${label.length > 9 ? 20 : 24}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(label, x + w / 2, y + h / 2 + 1); g.textAlign = 'left';
  }
  _drawPanel() {
    const g = this.pg, W = PANEL.cw, H = PANEL.ch;
    g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
    g.fillStyle = 'rgba(6,26,42,0.55)'; this._rr(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.9)'; g.lineWidth = 4; this._rr(g, 4, 4, W - 8, H - 8, 26); g.stroke();
    g.fillStyle = '#7fe9ff'; g.font = '700 36px system-ui, sans-serif'; g.fillText('DIRROVJDUDE', 30, 52);
    SECTIONS.forEach((k, i) => this._btn(g, 420 + i * 180, 24, 168, 54, SEC_NAME[k], this.sec === k, 'sec:' + k));
    g.font = '600 24px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(160,230,255,0.85)';
    g.fillText(this.typing ? 'TYPING…' : this.status || (this.rec ? '● REC' : this.auto ? (this.hold ? 'HOLD' : 'AUTO') : 'MANUAL'), W - 30, 52); g.textAlign = 'left';
    // bar clock + next cue
    const bpm = this._bpm(), c = this.next, A = this.anim;
    g.font = '600 26px system-ui, sans-serif'; g.fillStyle = '#eafcff';
    g.fillText(`${bpm.toFixed(1)} BPM · BAR ${Math.floor(this.bars) + 1}`, 30, 118);
    g.textAlign = 'right';
    const left = c ? Math.max(0, c.gap - this.bars) : 0;
    g.fillStyle = A && !A.fired ? '#ffd65a' : '#9fe8ff';
    g.fillText(!c ? SEC_NAME[this.sec] + ' DONE' : A && !A.fired ? 'NOW: ' + this.cueLabel(c) : 'NEXT: ' + this.cueLabel(c) + (this.auto ? `  IN ${left < 1 ? left.toFixed(1) : Math.ceil(left)} BARS` : ''), 650, 118);
    g.textAlign = 'left';
    // cue list (scrolls)
    const cues = this.cues;
    if (this.idx < this.scroll) this.scroll = this.idx; if (this.idx >= this.scroll + ROW.n) this.scroll = this.idx - ROW.n + 1;
    for (let r = 0; r < ROW.n; r++) {
      const i = this.scroll + r, y = ROW.y0 + r * ROW.h; if (i >= cues.length) break;
      const cur = i === this.idx, done = i < this.idx, hv = this.phover === 'row:' + r;
      g.fillStyle = cur ? 'rgba(255,214,90,0.22)' : 'rgba(0,0,0,0.25)'; this._rr(g, ROW.x0, y + 3, ROW.w, ROW.h - 6, 8); g.fill();
      if (cur || hv) { g.strokeStyle = hv ? '#fff' : 'rgba(255,214,90,0.9)'; g.lineWidth = 2; this._rr(g, ROW.x0, y + 3, ROW.w, ROW.h - 6, 8); g.stroke(); }
      g.font = '600 22px system-ui, sans-serif'; g.fillStyle = done ? 'rgba(160,200,210,0.45)' : 'rgba(160,230,255,0.85)';
      g.fillText(`+${cues[i].gap}`, ROW.x0 + 14, y + ROW.h / 2);
      g.fillStyle = done ? 'rgba(200,230,240,0.45)' : '#eafcff'; g.font = '600 26px system-ui, sans-serif';
      g.fillText(this.cueLabel(cues[i]), ROW.x0 + 90, y + ROW.h / 2);
    }
    const ly = ROW.y0 + ROW.n * ROW.h + 8;
    this._btn(g, ROW.x0, ly, ROW.w / 2 - 4, 46, '▲', false, 'up'); this._btn(g, ROW.x0 + ROW.w / 2 + 4, ly, ROW.w / 2 - 4, 46, '▼', false, 'down');
    g.font = '500 20px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.6)'; g.fillText(`${Math.min(this.idx, cues.length)} / ${cues.length} CUES · +n = bars after the one before`, ROW.x0, 168);
    // transport
    const TL = { auto: 'AUTO', fire: 'FIRE NOW', hold: 'HOLD', skip: 'SKIP', back: 'BACK', rec: '● REC' };
    TRANSPORT.forEach((id, i) => this._btn(g, TR.x0 + i * (TR.w + TR.g), TR.y, TR.w, TR.h, TL[id], id === 'auto' ? this.auto : id === 'hold' ? this.hold : id === 'rec' ? this.rec : false, id, id === 'rec' ? '#ff5a5a' : id === 'auto' ? '#4be38a' : undefined));
    // pads
    PADS.forEach((id, i) => {
      const col = i % 4, row = Math.floor(i / 4), x = PAD_R.x0 + col * (PAD_R.w + PAD_R.gx), y = PAD_R.y0 + row * (PAD_R.h + PAD_R.gy);
      const Ac = this.acts[id]; let on = false; try { on = Ac && Ac.lit ? !!Ac.lit() : false; } catch {}
      this._btn(g, x, y, PAD_R.w, PAD_R.h, Ac ? Ac.short || Ac.label : id.toUpperCase(), on, id);
    });
    // sliders
    for (const id in SLIDERS) {
      const Ac = this.acts[id]; if (!Ac) continue;
      const y = SLIDERS[id].y, v = A && A.id === id && A.cur != null ? A.cur : this._val(id), k = this._norm(id, v), x = SL.x0 + (SL.x1 - SL.x0) * k;
      g.font = '600 22px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.9)'; g.fillText(Ac.short || Ac.label, 676, y);
      g.fillStyle = 'rgba(80,220,255,0.2)'; this._rr(g, SL.x0, y - 7, SL.x1 - SL.x0, 14, 7); g.fill();
      g.fillStyle = 'rgba(127,233,255,0.75)'; this._rr(g, SL.x0, y - 7, Math.max(14, x - SL.x0), 14, 7); g.fill();
      const hv = this.phover === id || (A && A.id === id);
      g.fillStyle = hv ? '#ffffff' : '#bff4ff'; g.beginPath(); g.arc(x, y, hv ? 20 : 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#021a24'; g.font = '700 16px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(Ac.fmt ? Ac.fmt(v) : Math.round(v), x, y + 1); g.textAlign = 'left';
    }
    // T-bar (the DirroVJ desk's A / B when linked)
    { const At = this.acts.tbar, y = TBAR.y, v = A && A.id === 'tbar' && A.cur != null ? A.cur : clamp(+this._val('tbar') || 0, 0, 1), x = TBAR.x0 + (TBAR.x1 - TBAR.x0) * v;
      const ok = !At || !At.ready || At.ready();
      g.font = '700 26px system-ui, sans-serif'; g.fillStyle = ok ? '#eafcff' : 'rgba(160,200,210,0.5)'; g.fillText('A', TBAR.x0 - 48, y); g.fillText('B', TBAR.x1 + 18, y);
      g.font = '600 20px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.7)'; g.fillText(ok ? 'T-BAR · VJ DESK' : 'T-BAR · DirroVJ not linked', 676, y - 40);
      g.fillStyle = 'rgba(0,0,0,0.5)'; this._rr(g, TBAR.x0, y - 10, TBAR.x1 - TBAR.x0, 20, 10); g.fill();
      g.fillStyle = 'rgba(255,80,80,0.7)'; this._rr(g, TBAR.x0, y - 10, Math.max(20, x - TBAR.x0), 20, 10); g.fill();
      const hv = this.phover === 'tbar' || (A && A.id === 'tbar');
      g.fillStyle = hv ? '#ffffff' : '#dfe6ee'; this._rr(g, x - 16, y - 34, 32, 68, 8); g.fill();
      g.fillStyle = '#556'; g.fillRect(x - 2, y - 26, 4, 52); }
    // message field + keyboard (SAY)
    g.fillStyle = 'rgba(0,0,0,0.35)'; this._rr(g, 30, 632, W - 60, 62, 12); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.45)'; g.lineWidth = 2; this._rr(g, 30, 632, W - 60, 62, 12); g.stroke();
    g.font = '600 32px system-ui, sans-serif'; g.fillStyle = '#eafcff';
    const shown = this.shown + (this.typing && Math.floor(performance.now() / 300) % 2 ? '▌' : '');
    if (shown) { let s = shown; while (s.length > 1 && g.measureText(s).width > W - 110) s = s.slice(1); g.fillText(s, 52, 664); }
    else { g.fillStyle = 'rgba(160,230,255,0.5)'; g.font = '500 24px system-ui, sans-serif'; g.fillText(this.sayArm ? 'LET GO TO TALK' : 'SAY: hold the right grip 1 s in empty air, then let go', 52, 664); }
    const T = this.typing, hot = T && T.keyT > 0 ? String(T.key).toUpperCase() : null;
    g.font = '600 22px system-ui, sans-serif'; g.textAlign = 'center';
    for (let r = 0; r < KB_ROWS.length; r++) for (let i = 0; i < KB_ROWS[r].length; i++) {
      const ch = KB_ROWS[r][i], x = KB.x0 + r * 28 + i * KB.kw, y = KB.y0 + r * KB.rh, on = ch === hot;
      g.fillStyle = on ? 'rgba(127,233,255,0.95)' : 'rgba(80,220,255,0.14)'; this._rr(g, x + 4, y + 4, KB.kw - 8, KB.rh - 8, 7); g.fill();
      g.fillStyle = on ? '#032' : 'rgba(200,245,255,0.75)'; g.fillText(ch, x + KB.kw / 2, y + KB.rh / 2);
    }
    g.textAlign = 'left';
    const sp = T && T.keyT > 0 && T.key === ' ';
    g.fillStyle = sp ? 'rgba(127,233,255,0.95)' : 'rgba(80,220,255,0.14)'; this._rr(g, W / 2 - 220, KB.y0 + 3 * KB.rh + 2, 440, 30, 7); g.fill();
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
