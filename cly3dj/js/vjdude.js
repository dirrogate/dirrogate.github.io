// DirroVJdude: the ROBOT v2 avatar standing behind a see-through holographic VJ desk, a stage prop the DJ can carry
// and stretch (grip, two-hand grip) like the flight case.
// #884 SAY: the DJ dictates with the headset keyboard, fixes it on a draft card only he sees (USER_LAYER), taps the
//   green tick, and the dude types it out letter by letter (on camera) before it goes on the scroller.
// #887 the MIX: he builds his own 2-hour VJ mix at the master BPM (default 124, the DJ can change it): SUNDOWNER,
//   NIGHT, LATE NIGHT, 40 minutes each, then it loops to the start. Cues sit on bars; about a second before one is
//   due he reaches for the pad, slider or T-bar on his panel and pokes / drags it; the action fires when his finger
//   lands. The DJ can press the same panel (glow + a dot where the tip lands, no haptics); a press on the control he
//   is reaching for wins and he backs off, hands up beside his head. CUTS: while he works (or types a SAY) the GoPro
//   that is the camera cuts to a shot of him (main.js cutPose), with a club panorama behind him for the camera only.
//   MIMIC: with both controllers' grip and trigger held for 0.6 s in empty air near him, he mirrors the DJ's hands
//   (knuckle bumps, high fives); the same again, or walking away, stops it.
import * as THREE from 'three';
import { RobotAvatar2, ROBOT_GLB } from './robot2.js';
import { USER_LAYER } from './fx.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => k * k * (3 - 2 * k);
const STORE = 'vire.vjdude';
// panel, in dude space (the dude stands at the origin facing -z; his right hand is +x). Front (+z local) = DJ / audience
const PANEL = { w: 0.86, h: 0.56, p: V(0.40, 1.30, -0.32), yaw: Math.PI, cw: 1400, ch: 912 };
const DRAFT = { w: 0.36, h: 0.22, cw: 640, ch: 390 };
const KB_ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL?', "ZXCVBNM,.!"];   // #888 number row, ? and !
const KB = { y0: 704, rh: 38, x0: 330, kw: 74 };
const CPS = 11;
const HOLD_MS = 1000;   // #885
const SEC_S = 7200;     // #888 each part (SUNDOWNER, NIGHT, LATE NIGHT) is its own 2-hour playlist that loops on itself
const MIX_S = SEC_S * 3;
const SECTIONS = ['sundowner', 'night', 'late'], SEC_NAME = { sundowner: 'SUNDOWNER', night: 'NIGHT', late: 'LATE NIGHT' };
const REACH_S = 1.0;
const PADS = ['cyclo', 'dome', 'laser', 'mist', 'pano', 'gopro1', 'gopro2', 'miami'], PAD_COLS = 4;   // #941 HEADSET CAM removed from DirroVJdude (4 x 2 grid)
const PAD_R = { x0: 676, y0: 228, w: 128, h: 74, gx: 10, gy: 12 };
const SLIDERS = { focus: { y: 420 }, ev: { y: 488 } }, SL = { x0: 830, x1: 1350 };   // #912 FOCUS (DIRRODJ CAM rack) where DOME TURN was (#911: he never turns the dome). #914 SL had been swallowed by this comment
const TBAR = { x0: 760, x1: 1350, y: 590 };
const TRANSPORT = ['auto', 'fire', 'skip', 'back', 'cuts', 'newmix'], TR = { x0: 676, y: 148, w: 108, h: 56, g: 7 };
const ROW = { x0: 30, y0: 200, w: 620, h: 52, n: 7 };
// #893 MOVE REC: the DJ records 10 s of head + both controllers, the dude plays it back as one of his moves, on his beat
// #914 hand-built playlists: the actions the DJ may put in one, and the values each can take (no DOME TURN, no GEAR: #911)
const PL_KEY = 'vire.vjPlaylists', PL_SLOTS = 6;
const PL_VALS = {
  cyclo: [true, false], dome: [true, false], laser: [true, false], miami: [true, false],   // #941 headset removed from VJDude playlists
  mist: ['off', '1/4', '1/2', 'full'], pano: [undefined], gopro1: [undefined], gopro2: [undefined], tbar: [0, 1],
  ev: [-1.5, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 1], focus: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9],
};
const PL_ACTS = Object.keys(PL_VALS);
function plCue(c) {   // a cue from a file / slot, checked: null if it isn't allowed
  if (!c || !PL_VALS[c.a]) return null;
  const s = c.s | 0, b = +c.b; if (s < 0 || s > 2 || !isFinite(b) || b < 0) return null;
  const L = PL_VALS[c.a]; let v = c.v;
  if (typeof L[0] === 'number') { v = +v; if (!isFinite(v)) v = L[0]; v = clamp(v, Math.min(...L), Math.max(...L)); }
  else if (!L.includes(v)) v = L[0];
  return { s, b: Math.round(b * 100) / 100, a: c.a, v };
}
const DEF_S = 0.9;   // #896 his default size: 90 %
const BLEND_S = 1.5;   // #896 idle <-> move and move <-> move blends, seconds
const MOVE_S = 10, MOVE_HZ = 60, MOVE_MAX = 12, MOVE_KEY = 'vire.vjMoves';   // #895 12 kept (two rows of chips)
const MOVE_DEF = new URL('../vjdude/moves_default.json', import.meta.url).href;   // #895 the built-in set: the owner's 6 recorded moves
const MV = { rec: [30, 704, 280, 56], chip: { x0: 30, y: 766, w: 42, h: 44, g: 5, rg: 4 }, on: [1176, 704, 190, 56], del: [1176, 770, 190, 48] };
const BPM_BTN = { minus: [30, 92, 54, 52], plus: [234, 92, 54, 52] };
const MIMIC_HOLD = 1.0, MIMIC_NEAR = 0.6, MIMIC_FAR = 1.5;   // #888 a whole second, within 0.6 m (cramped cabins)

const rng = seed => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (r, list) => { let tot = 0; for (const [, w] of list) tot += w; let x = r() * tot; for (const [v, w] of list) { if ((x -= w) <= 0) return v; } return list[0][0]; };
// his playlists: three 2-hour parts, each at its own BPM (SUNDOWNER and NIGHT default 124, LATE NIGHT = the peak,
// 135..145, default 140). Cues are kept in seconds; each section opens with its look, then changes on the phrase
// (16 / 32 bars, LATE NIGHT 8 / 16), never the same action twice in a row
const BPM_LIM = { sundowner: [60, 200], night: [60, 200], late: [135, 145] };
function buildMix(bpms, seed) {
  const r = rng(seed), cues = [];
  const turn = () => Math.round(r() * 359), ev = (a, b) => Math.round((a + r() * (b - a)) * 4) / 4;
  const sec = (k, open, steps, menu) => {
    const i = SECTIONS.indexOf(k), barS = 240 / bpms[k], from = i * SEC_S, to = from + SEC_S;
    open.forEach(([a, v], n) => cues.push({ t: from + n * 2 * barS, a, v }));
    let t = from + (open.length * 2 + 16) * barS, last = '';
    while (t < to - 4 * barS) {
      let a = pick(r, menu); if (a === last) a = pick(r, menu); last = a;
      const v = a === 'focus' ? Math.round((0.08 + r() * 0.84) * 100) / 100 : a === 'turn' ? turn() : a === 'ev' ? ev(...(steps.ev || [-1, 0])) : a === 'mist' ? pick(r, steps.mist) : a === 'tbar' ? (r() < 0.5 ? 0 : 1)
        : a === 'laser' ? r() < (steps.laserOn ?? 0.5) : a === 'cyclo' ? r() < (steps.cycloOn ?? 0.5) : undefined;
      cues.push({ t, a, v }); t += pick(r, steps.gap) * barS;
    }
  };
  sec('sundowner', [['dome', true], ['cyclo', false], ['laser', false], ['mist', '1/4'], ['ev', 0], ['miami', true], ['gopro1']],   // #912 MIAMI look for the sunset
    { gap: [[32, 3], [16, 1]], mist: [['1/4', 3], ['1/2', 1]], ev: [-1, 0] },
    [['pano', 3], ['gopro1', 2], ['gopro2', 2], ['ev', 1], ['mist', 1], ['tbar', 1], ['focus', 3], ['miami', 1]]);
  sec('night', [['cyclo', true], ['laser', false], ['mist', '1/4'], ['ev', 0], ['miami', false], ['gopro2']],
    { gap: [[16, 3], [32, 1]], mist: [['1/4', 2], ['off', 2]], ev: [-0.5, 0.25], laserOn: 0.55, cycloOn: 0.8 },
    [['gopro1', 3], ['gopro2', 3], ['laser', 2], ['cyclo', 1], ['tbar', 2], ['pano', 1], ['focus', 3]]);
  sec('late', [['cyclo', true], ['laser', true], ['mist', 'off'], ['ev', 0.25], ['miami', false], ['gopro2']],   // the peak: lasers, fast cuts, bright
    { gap: [[16, 3], [8, 2]], mist: [['off', 3], ['1/4', 1]], ev: [0, 0.5], laserOn: 0.85, cycloOn: 0.9 },
    [['gopro1', 3], ['gopro2', 3], ['tbar', 3], ['laser', 2], ['pano', 2], ['cyclo', 1], ['ev', 1], ['focus', 2]]);
  cues.sort((a, b) => a.t - b.t);   // #911 owner: he never turns the dome (a turn sweep spins the panorama = dizzy) and never touches GEAR (no gear cue exists)
  return { cues };
}

export class VJDude {
  // opts.acts: { id: { label, kind: 'pad'|'slider'|'tbar', fire(v), get(), next(), lit(), min, max, fmt(v) } }
  // opts.edit() opens SAY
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
    // the mix
    this.bpms = { sundowner: 124, night: 124, late: 140 }; this.seed = 1; this.pos = 0; this.custom = null;   // #914 custom = { name, cues: [{ s, b, a, v }] } a hand-built playlist, else the dealt mix   // pos = seconds into the 2-hour mix
    this._side = -1; this._djSide = 1; this.bph = 0; this._kick = 0; this._gest = { kind: 'rest', beat: 0 }; this._free = [0, 0]; this._pump = [0, 0];   // #890 idle fist pumps
    this.mrec = null; this._mw = 0; this.movesNew = 0; this._loadMoves();   // #889 _side -1: the canvas is mirrored on the panel, his side reads it
    this.auto = true; this.cuts = true; this.scroll = 0;   // #933 were swallowed by the comment above since #889 (first run: auto / cuts off, scroll undefined)
    this.anim = null;   // his reach { cue, id, kind, t, lead, v0, v1, fired } or a back-off { kind: 'back', t }
    this.djDrag = null; this.flash = new Map();
    this.cut = null;    // { until } while the camera should be on him
    this.mim = { on: false, held: 0, latch: false, k: 0 };
    this._buildPanel(); this._buildDraft(); this._buildDot();
    this._rebuild(0);
    this.load();
  }
  // ---------------------------------------------------------------- build
  _buildPanel() {
    const c = this.pc = document.createElement('canvas'); c.width = PANEL.cw; c.height = PANEL.ch;
    this.pg = c.getContext('2d');
    this.ptex = new THREE.CanvasTexture(c); this.ptex.colorSpace = THREE.SRGBColorSpace; this.ptex.anisotropy = 4;
    // #889 one face, reading the right way for HIM (he stands on its -z side); from the DJ / audience side it reads in reverse
    this.ptex.wrapS = THREE.RepeatWrapping; this.ptex.repeat.x = -1; this.ptex.offset.x = 1;
    const m = new THREE.MeshBasicMaterial({ map: this.ptex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const geo = new THREE.PlaneGeometry(PANEL.w, PANEL.h);
    this.panel = new THREE.Mesh(geo, m);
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
    // #908 (owner: out of reach) the draft card hangs beside the dude on the DJ's side, about 0.55 m from the DJ, facing him
    this.card.position.set(0.62, 1.22, 0.06); this.card.rotation.set(-0.12, Math.PI / 2, 0, 'YXZ'); this.card.renderOrder = 8;
    this.card.layers.set(USER_LAYER); this.card.visible = false; this.card.name = 'vjdudeDraft';
    this.obj.add(this.card);
    this.dDirty = true; this.btns = [];
  }
  _buildDot() {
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
    if (s && s.p) { this.obj.position.fromArray(s.p); this.obj.rotation.set(0, s.yaw || 0, 0); this.obj.scale.setScalar(clamp(s.s || DEF_S, 0.5, 2)); if (!s.s9 && Math.abs((s.s || 1) - 1) < 1e-3) this.obj.scale.setScalar(DEF_S); this.obj.visible = s.on !== false; }   // #896 an untouched 100 % becomes 90 % once
    else this.reset(false);
    if (s && s.bpms) for (const k of SECTIONS) { const [lo, hi] = BPM_LIM[k]; if (s.bpms[k]) this.bpms[k] = clamp(Math.round(+s.bpms[k]), lo, hi); }
    else if (s && s.bpm) { this.bpms.sundowner = this.bpms.night = clamp(Math.round(+s.bpm), 60, 200); }
    if (s) { this.seed = (s.seed | 0) || 1; this.pos = s.v === 2 ? Math.max(0, +s.pos || 0) : Math.max(0, +s.pos || 0) * 240 / ((s.bpm | 0) || 124); this.auto = s.auto !== false; this.cuts = s.cuts !== false; }
    if (s && s.cu && Array.isArray(s.cu.cues)) { const cues = s.cu.cues.map(plCue).filter(Boolean); this.custom = { name: String(s.cu.name || 'MY PLAYLIST').slice(0, 32), cues }; }   // #914
    this._rebuild(this.pos);
  }
  reset(save = true) {
    const h = this.home(); this.obj.position.copy(h.p); this.obj.rotation.set(0, h.yaw || 0, 0); this.obj.scale.setScalar(DEF_S); this.obj.visible = true;
    if (save) this.save();
  }
  save() { try { localStorage.setItem(STORE, JSON.stringify({ p: this.obj.position.toArray(), yaw: this.obj.rotation.y, s: this.obj.scale.x, s9: 1, on: this.obj.visible, v: 2, bpms: this.bpms, seed: this.seed, pos: Math.round(this.pos * 10) / 10, auto: this.auto, cuts: this.cuts, cu: this.custom })); } catch {} }
  // ---------------------------------------------------------------- prop interface (xr.js ctx.props)
  hit(P) {
    if (!this.obj.visible || this.mim.on) return false;   // mimicking: the DJ's grips near him are his, not a carry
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
  type(text) { return new Promise(res => { this.typing = { text: [...text], n: 0, t: 0, done: res }; this.shown = ''; this.pDirty = true; this._cutFor(1.2); }); }
  // ---------------------------------------------------------------- the mix
  _rebuild(keepT) {   // a new mix (new seed or BPM), keeping the place in time
    this.mix = this.custom ? this._customMix() : buildMix(this.bpms, this.seed);   // #914
    this.jumpTo(((keepT || 0) % MIX_S + MIX_S) % MIX_S);
  }
  get secNow() { return SECTIONS[clamp(Math.floor(this.pos / SEC_S), 0, 2)]; }
  get bpm() { return this.bpms[this.secNow]; }   // the master BPM now (its section's)
  get next() { return this.mix.cues[this.idx] || null; }
  _barS() { return 240 / this.bpm; }
  setBpm(b) { const k = this.secNow, [lo, hi] = BPM_LIM[k]; this.bpms[k] = clamp(Math.round(b), lo, hi); this._rebuild(this.pos); this.save(); }
  newMix() { this.custom = null; this.seed = (this.seed * 7919 + 13) % 100000 || 1; this._rebuild(this.pos); this.save(); }   // #914 NEW MIX always goes back to a dealt mix
  // ---------------------------------------------------------------- #914 hand-built playlists (edited on the tablet's DUDE PLAYLIST page)
  _customMix() {
    const cues = [];
    for (const c of this.custom.cues) { const k = SECTIONS[c.s], bS = 240 / this.bpms[k], t = c.s * SEC_S + c.b * bS; if (t < (c.s + 1) * SEC_S - 0.5) cues.push({ t, a: c.a, v: c.v, src: c }); }
    cues.sort((a, b) => a.t - b.t); return { cues };
  }
  get playlistName() { return this.custom ? this.custom.name : null; }
  barsIn(s) { return Math.floor(SEC_S / (240 / this.bpms[SECTIONS[s]])); }
  editStart(name) {   // the dealt mix becomes a playlist you can change
    if (this.custom) return;
    const cues = [];
    for (const c of this.mix.cues) { const s = clamp(Math.floor(c.t / SEC_S), 0, 2), bS = 240 / this.bpms[SECTIONS[s]]; const q = plCue({ s, b: Math.round((c.t - s * SEC_S) / bS), a: c.a, v: c.v }); if (q) cues.push(q); }
    this.custom = { name: name || 'MY PLAYLIST', cues }; this._edited();
  }
  useDealt() { if (!this.custom) return; this.custom = null; this._rebuild(this.pos); this.save(); }
  _edited() { this.custom.cues.sort((a, b) => a.s - b.s || a.b - b.b); this._rebuild(this.pos); this.save(); this.pDirty = true; }
  plCues(s) { return this.custom ? this.custom.cues.filter(c => c.s === s) : []; }
  plMove(c, d) { c.b = clamp(Math.round((c.b + d) * 100) / 100, 0, this.barsIn(c.s) - 1); this._edited(); }
  plAct(c, d = 1) { const i = PL_ACTS.indexOf(c.a); c.a = PL_ACTS[(i + d + PL_ACTS.length) % PL_ACTS.length]; c.v = PL_VALS[c.a][0]; this._edited(); }
  plVal(c, d = 1) { const L = PL_VALS[c.a], i = L.findIndex(v => v === c.v || (typeof v === 'number' && Math.abs(v - c.v) < 1e-6)); c.v = L[((i < 0 ? 0 : i) + d + L.length) % L.length]; this._edited(); }
  plDel(c) { const i = this.custom.cues.indexOf(c); if (i >= 0) this.custom.cues.splice(i, 1); this._edited(); }
  plAdd(s, b, a = 'gopro1') { const c = plCue({ s, b: clamp(b, 0, this.barsIn(s) - 1), a, v: PL_VALS[a][0] }); this.custom.cues.push(c); this._edited(); return c; }
  plRename(n) { if (this.custom) { this.custom.name = String(n || '').trim().slice(0, 32) || this.custom.name; this.save(); this.pDirty = true; } }
  plCueLabel(c) { return this.cueLabel(c); }
  playlistObj() { return { app: 'DirroDJ', kind: 'dirrovjdude-playlist', v: 1, name: this.custom ? this.custom.name : "VJDUDE'S MIX " + this.seed, saved: new Date().toISOString(), bpms: { ...this.bpms },
    cues: (this.custom ? this.custom.cues : []).map(c => ({ s: c.s, b: c.b, a: c.a, v: c.v })) }; }
  loadPlaylist(j) {   // a playlist object (slot or file): replaces what he follows; returns the number of cues kept
    if (!j || !Array.isArray(j.cues)) return 0;
    const cues = j.cues.map(plCue).filter(Boolean); if (!cues.length) return 0;
    if (j.bpms) for (const k of SECTIONS) { const [lo, hi] = BPM_LIM[k]; if (j.bpms[k]) this.bpms[k] = clamp(Math.round(+j.bpms[k]), lo, hi); }
    this.custom = { name: String(j.name || 'PLAYLIST').slice(0, 32), cues }; this._edited(); return cues.length;
  }
  slots() { let a = null; try { a = JSON.parse(localStorage.getItem(PL_KEY) || 'null'); } catch {} a = Array.isArray(a) ? a : []; while (a.length < PL_SLOTS) a.push(null); return a.slice(0, PL_SLOTS); }
  saveSlot(i) { if (!this.custom) this.editStart(); const a = this.slots(); a[i] = this.playlistObj(); try { localStorage.setItem(PL_KEY, JSON.stringify(a)); return true; } catch { return false; } }
  loadSlot(i) { const j = this.slots()[i]; return j ? this.loadPlaylist(j) : 0; }
  clearSlot(i) { const a = this.slots(); a[i] = null; try { localStorage.setItem(PL_KEY, JSON.stringify(a)); } catch {} }
  jumpTo(t) { this.pos = clamp(t, 0, MIX_S - 0.01); this.idx = this.mix.cues.findIndex(c => c.t >= this.pos); if (this.idx < 0) this.idx = this.mix.cues.length; if (this.anim && this.anim.kind !== 'back') this.anim = null; this.pDirty = true; }
  setSection(k) { const i = SECTIONS.indexOf(k); if (i >= 0) { this.jumpTo(i * SEC_S); this.save(); } }
  setAuto(v) { this.auto = !!v; this.save(); this.pDirty = true; }
  fireNow() { const c = this.next; if (!c || (this.anim && this.anim.kind !== 'back')) return; this.idx++; this.pos = Math.max(this.pos, c.t); this._startReach(c, 0.45); }
  skip() { const c = this.next; if (c) { this.idx++; this.pos = Math.max(this.pos, c.t); this.pDirty = true; } }
  back() { const i = Math.max(0, this.idx - 1), c = this.mix.cues[i]; if (c) this.jumpTo(c.t - REACH_S - 0.3); }
  cueLabel(c) {
    const A = this.acts[c.a]; if (!A) return c.a.toUpperCase();
    return A.label + (c.v === undefined ? '' : ' ' + (A.fmt ? A.fmt(c.v) : (c.v === true ? 'ON' : c.v === false ? 'OFF' : String(c.v).toUpperCase())));
  }
  clock(t) { const s = Math.floor(t); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
  _stepEngine(dt) {
    if (!this.auto || !this.mix) return;
    this.pos += dt;
    const s0 = Math.floor((this.pos - dt) / SEC_S) * SEC_S;   // the end of a part's 2 hours: back to that part's start
    if (this.pos >= s0 + SEC_S) this.jumpTo(this.pos - SEC_S);
    if (this.mim.on || this.typing) {   // busy: cues that come due meanwhile are let go (no catch-up burst afterwards)
      while (this.next && this.next.t < this.pos) this.idx++;
    } else if (!this.anim) {
      const c = this.next;
      if (c && this.pos >= c.t - REACH_S) { this.idx++; const Aw = this.acts[c.a]; let ok = true; try { ok = !Aw || !Aw.when || Aw.when(); } catch {} if (ok) this._startReach(c, Math.max(0.3, c.t - this.pos)); }   // #912 FOCUS only while DIRRODJ CAM is the camera
    }
    this._saveT = (this._saveT || 0) + dt; if (this._saveT > 5) { this._saveT = 0; this.save(); }
    this.pDirty = true;
  }
  _ctlPx(id, v) {
    const pi = PADS.indexOf(id);
    if (pi >= 0) { const col = pi % PAD_COLS, row = Math.floor(pi / PAD_COLS); return [PAD_R.x0 + col * (PAD_R.w + PAD_R.gx) + PAD_R.w / 2, PAD_R.y0 + row * (PAD_R.h + PAD_R.gy) + PAD_R.h / 2]; }
    if (SLIDERS[id]) return [SL.x0 + (SL.x1 - SL.x0) * this._norm(id, v), SLIDERS[id].y];
    if (id === 'tbar') return [TBAR.x0 + (TBAR.x1 - TBAR.x0) * clamp(+v || 0, 0, 1), TBAR.y];
    const ti = TRANSPORT.indexOf(id);
    if (ti >= 0) return [TR.x0 + ti * (TR.w + TR.g) + TR.w / 2, TR.y + TR.h / 2];
    return [PANEL.cw * 0.7, 300];
  }
  _norm(id, v) { const A = this.acts[id]; if (!A) return 0; return clamp(((+v) - A.min) / (A.max - A.min), 0, 1); }
  _val(id) { const A = this.acts[id]; try { return A && A.get ? A.get() : 0; } catch { return 0; } }
  _startReach(cue, lead) {
    const A = this.acts[cue.a]; if (!A) return;
    const slide = A.kind === 'slider' || A.kind === 'tbar';
    const v0 = slide ? +this._val(cue.a) || 0 : 0, v1 = slide ? +cue.v : 0;
    this.anim = { cue, id: cue.a, kind: A.kind, t: 0, lead, v0, v1, fired: false, sent: -1 };
    this._cutFor(lead + (slide ? 0.7 : 0.15) + 1.3);
    this.pDirty = true;
  }
  _cutFor(s) { if (this.cuts && this.obj.visible) { const u = performance.now() + s * 1000; this.cut = { until: Math.max(u, this.cut ? this.cut.until : 0) }; } }
  get cutOn() { return !!(this.cut && performance.now() < this.cut.until && this.obj.visible && this.cuts) || !!(this.typing && this.cuts && this.obj.visible); }
  _stepAnim(dt) {
    const a = this.anim; if (!a) return;
    a.t += dt;
    if (a.kind === 'back') { if (a.t > 1.6) this.anim = null; this.pDirty = true; return; }
    const slide = a.kind === 'slider' || a.kind === 'tbar', drag = slide ? 0.7 : 0.14;
    if (slide && a.t > a.lead) {
      const k = clamp((a.t - a.lead) / drag, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k);
      const v = a.v0 + (a.v1 - a.v0) * e;
      if (k >= 1 || a.t - a.sent > 0.1) { a.sent = a.t; this._fire(a.id, k >= 1 ? a.v1 : v); }
      a.cur = v;
    }
    if (!a.fired && a.t >= a.lead + (slide ? drag : 0)) {
      a.fired = true;
      if (!slide) this._fire(a.id, a.cue.v === undefined ? this._tapValue(a.id) : a.cue.v);
      this.flash.set(a.id, 0.35);
    }
    if (a.t >= a.lead + (slide ? drag : 0.14) + 0.45) this.anim = null;
    this.pDirty = true;
  }
  _tapValue(id) { const A = this.acts[id]; if (!A) return undefined; try { return A.next ? A.next() : undefined; } catch { return undefined; } }
  _fire(id, v) { const A = this.acts[id]; if (!A) return; try { A.fire(v); } catch (e) { console.warn('vjdude cue', id, e); } this.pDirty = true; }
  // ---------------------------------------------------------------- #893 MOVE REC
  _loadMoves() {
    let m = null; try { m = JSON.parse(localStorage.getItem(MOVE_KEY) || 'null'); } catch {}
    this.moves = m && Array.isArray(m.list) ? m : { on: true, list: [] };
    if (!m) fetch(MOVE_DEF).then(r => (r.ok ? r.json() : null)).then(j => { if (j && Array.isArray(j.list) && !this.moves.list.length) { this.setMoves(j.list, false); } }).catch(() => {});   // #895 a fresh headset starts with the built-in moves
  }
  setMoves(list, keepNew = true) {   // #895 load a saved moves file: its moves replace the set (up to 12), all switched on
    const ok = (list || []).filter(m => m && Array.isArray(m.d) && m.d.length > 2 && m.bpm && m.beats).slice(-MOVE_MAX);
    if (!ok.length) return 0;
    ok.forEach((m, i) => { m.id = i + 1; m.on = m.on !== false; });
    this.moves = { on: true, list: ok }; this._saveMoves(); if (!keepNew) this.movesNew = 0;
    this._gest = { kind: 'rest', beat: Math.floor(this.bph), len: 4 }; this.pDirty = true; return ok.length;
  }
  _saveMoves() { try { localStorage.setItem(MOVE_KEY, JSON.stringify(this.moves)); } catch (e) { this.setStatus('MOVE NOT SAVED: storage full'); } }
  movesJson() { return JSON.stringify({ app: 'DirroDJ', kind: 'dirrovjdude-moves', saved: new Date().toISOString(), ...this.moves }); }
  recMove() {   // tap: 3-2-1 then 10 s; tap again while recording = stop
    if (this.mrec && this.mrec.phase === 'rec') { this._endRec(); return; }
    if (this.mrec) { this.mrec = null; this.setStatus(''); return; }
    this.mrec = { phase: 'count', t: 0 }; this.pDirty = true;
  }
  _stepRec(dt, M) {
    const r = this.mrec; if (!r) return;
    r.t += dt; this.pDirty = true;
    if (r.phase === 'count') { if (r.t >= 3) Object.assign(r, { phase: 'rec', t: 0, acc: 1, b0: this.bph, bpm: this.bpm, data: [], P0: null }); return; }
    r.acc += dt;
    if (M && M.headQ && r.acc >= 1 / MOVE_HZ) {
      r.acc = Math.min(0.05, r.acc - 1 / MOVE_HZ);   // #894 keep the 60 Hz average (a reset to 0 gave ~37 Hz at 72 fps)
      if (!r.P0) {
        r.P0 = M.head.clone(); const f = V(0, 0, -1).applyQuaternion(M.headQ);
        r.qi = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), -Math.atan2(-f.x, -f.z));
      }
      const rp = p => p.clone().sub(r.P0).applyQuaternion(r.qi), rq = q => r.qi.clone().multiply(q);
      const n3 = v => [+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)], n4 = q => [+q.x.toFixed(4), +q.y.toFixed(4), +q.z.toFixed(4), +q.w.toFixed(4)];
      const prev = r.data.length ? r.data[r.data.length - 1] : null, row = [+r.t.toFixed(3), ...n3(rp(M.head)), ...n4(rq(M.headQ))];
      for (let i = 0; i < 2; i++) {
        const h = M.hands[i];
        if (h) row.push(...n3(rp(h.p)), ...n4(rq(h.q)), +(h.gripRaw ?? h.grip ?? 0).toFixed(2), +(h.trigRaw ?? h.trig ?? 0).toFixed(2));
        else if (prev) row.push(...prev.slice(8 + i * 9, 17 + i * 9));
        else row.push(-0.25 + 0.5 * i, -0.75, -0.05, 0, 0, 0, 1, 0, 0);
      }
      r.data.push(row);
    }
    if (r.t >= MOVE_S) this._endRec();
  }
  _endRec() {
    const r = this.mrec; this.mrec = null;
    if (!r || !r.data || r.data.length < MOVE_HZ * 2) { this.setStatus('MOVE TOO SHORT'); return; }
    const dur = r.data[r.data.length - 1][0], beats = dur * r.bpm / 60;
    const L = Math.max(4, Math.floor(beats / 4) * 4 || Math.floor(beats));
    const list = this.moves.list, id = (list.reduce((a, m) => Math.max(a, m.id), 0) || 0) + 1;
    list.push({ id, on: true, bpm: r.bpm, beats: Math.min(L, Math.floor(beats)), b0f: +(r.b0 % 1).toFixed(3), hz: MOVE_HZ, cols: 'dt hx hy hz hqx hqy hqz hqw  Lx Ly Lz Lqx Lqy Lqz Lqw Lgrip Ltrig  Rx Ry Rz Rqx Rqy Rqz Rqw Rgrip Rtrig', d: r.data });
    while (list.length > MOVE_MAX) list.shift();
    this.moves.on = true; this._saveMoves(); this.movesNew++;
    this.setStatus(`MOVE ${id} SAVED`); this.opts.onMove && this.opts.onMove(this.movesNew);
  }
  _moveRaw(m, t) {   // the recorded frame at t seconds (recording frame)
    const d = m.d, hz = m.hz || MOVE_HZ;
    let i = Math.min(d.length - 2, Math.max(0, Math.floor(t * hz * d.length / Math.max(1, d[d.length - 1][0] * hz))));
    while (i > 0 && d[i][0] > t) i--; while (i < d.length - 2 && d[i + 1][0] < t) i++;
    const A = d[i], B = d[i + 1], f = clamp((t - A[0]) / Math.max(1e-3, B[0] - A[0]), 0, 1);
    const lv = o => V(A[o] + (B[o] - A[o]) * f, A[o + 1] + (B[o + 1] - A[o + 1]) * f, A[o + 2] + (B[o + 2] - A[o + 2]) * f);
    const lq = o => new THREE.Quaternion(A[o], A[o + 1], A[o + 2], A[o + 3]).slerp(new THREE.Quaternion(B[o], B[o + 1], B[o + 2], B[o + 3]), f);
    const ln = o => A[o] + (B[o] - A[o]) * f;
    return { h: lv(1), hq: lq(4), hands: [0, 1].map(k => { const o = 8 + k * 9; return { p: lv(o), q: lq(o + 3), g: ln(o + 7), t: ln(o + 8) }; }) };
  }
  _movePose(m) {   // the move's frame now, on his beat: { head, q, hands } in world space; the loop seam is cross-faded
    const L = m.beats, b = (((this.bph - m.b0f) % L) + L) % L, sb = 60 / m.bpm, d = m.d;
    const extra = d[d.length - 1][0] / sb - L, X = Math.min(1, extra - 0.05);
    let F = this._moveRaw(m, b * sb);
    if (X > 0.05 && b < X) {   // #894 the first beat after the loop point blends from the frames just past the end
      const E = this._moveRaw(m, (b + L) * sb), k = ease(b / X);
      F = { h: E.h.lerp(F.h, k), hq: E.hq.slerp(F.hq, k), hands: F.hands.map((h, i) => ({ p: E.hands[i].p.lerp(h.p, k), q: E.hands[i].q.slerp(h.q, k), g: E.hands[i].g + (h.g - E.hands[i].g) * k, t: E.hands[i].t + (h.t - E.hands[i].t) * k })) };
    }
    const pq = this.panel.getWorldQuaternion(new THREE.Quaternion()), fw = V(0, 0, 1).applyQuaternion(pq).setY(0).normalize();
    const qY = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(-fw.x, -fw.z)), s = this.obj.scale.x, base = this._headW();
    const W = v => base.clone().addScaledVector(v.clone().applyQuaternion(qY), s);
    const ho = F.h.clone(); if (ho.length() > 0.35) ho.setLength(0.35);
    const head = W(ho), q = qY.clone().multiply(F.hq);
    const hands = F.hands.map(h => {
      let p = W(h.p); const off = p.clone().sub(head); if (off.length() > 0.95 * s) p = head.clone().addScaledVector(off.normalize(), 0.95 * s);
      const hq = qY.clone().multiply(h.q);
      return { p, f: V(0, 0, -1).applyQuaternion(hq), s: V(0, -1, 0).applyQuaternion(hq), curl: 0.2 + 0.8 * h.g, curlIndex: 0.1 + 0.85 * h.t };
    });
    return { head, q, hands };
  }
  // ---------------------------------------------------------------- per frame
  // mimic: { head: Vector3 (world), hands: [left|null, right|null] with { p, q, grip, trig } } (world), or null
  tick(dt, tips, xrOn, mimic) {
    if (!this.obj.visible) return;
    this.obj.updateMatrixWorld(true);
    this._typeStep(dt);
    if (!this.mrec) this._stepMimic(dt, mimic); else if (this.mim.on) { this.mim.on = false; this.mim.held = 0; }
    this._stepRec(dt, mimic);
    this._stepEngine(dt);
    this._stepAnim(dt);
    for (const [k, t] of this.flash) { if (t - dt <= 0) this.flash.delete(k); else this.flash.set(k, t - dt); this.pDirty = true; }
    this._sides();
    this._pokes(tips || []);
    this._pose(dt, mimic);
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
    if (T.n >= total) { T.end = (T.end || 0) + dt; if (T.end > 0.45) { this.typing = null; this._cutFor(1.0); T.done && T.done(); } }
  }
  _headW() { return this.obj.localToWorld(V(0, 1.58, 0)); }
  _sides() {   // #888 which face the camera on air (else the DJ) sees, and which face the DJ pokes
    this.panel.updateMatrixWorld();
    const c = this.panel.getWorldPosition(V()), n = V(0, 0, 1).applyQuaternion(this.panel.getWorldQuaternion(new THREE.Quaternion()));
    const side = p => (p && p.clone().sub(c).dot(n) < 0 ? -1 : 1);
    let dj = null; try { dj = this.opts.djHead ? this.opts.djHead() : null; } catch {}
    const ds = side(dj);
    if (ds !== this._djSide) {   // the draft card goes to the DJ's face
      this._djSide = ds;   // #908 the draft card hangs beside the dude now (not on the panel)
    }
  }
  _vx(px) { return this._side < 0 ? PANEL.cw - px : px; }   // his finger goes where the viewer sees the control
  _stepMimic(dt, M) {
    const m = this.mim, both = M && M.hands[0] && M.hands[1] && M.hands[0].grip && M.hands[0].trig && M.hands[1].grip && M.hands[1].trig;
    const head = this._headW(), near = M ? Math.hypot(M.head.x - head.x, M.head.z - head.z) : 99;
    if (both && !m.latch) { m.held += dt; if (m.held >= MIMIC_HOLD && (m.on || near < MIMIC_NEAR)) { m.on = !m.on; m.latch = true; m.held = 0; if (m.on && this.anim && this.anim.kind !== 'back') this.anim = null; this.pDirty = true; } }
    if (!both) { m.held = 0; m.latch = false; }
    if (m.on && (!M || near > MIMIC_FAR)) { m.on = false; this.pDirty = true; }
    m.k = clamp(m.k + (m.on ? dt * 4 : -dt * 3), 0, 1);
  }
  _keyPx(ch) {
    const u = String(ch || ' ').toUpperCase();
    for (let r = 0; r < KB_ROWS.length; r++) { const i = KB_ROWS[r].indexOf(u); if (i >= 0) return [KB.x0 + r * 28 + i * KB.kw + KB.kw / 2, KB.y0 + r * KB.rh + KB.rh / 2]; }
    return [PANEL.cw / 2, KB.y0 + KB_ROWS.length * KB.rh + 16];
  }
  _panelPt(px, py, lift = 0) {
    const x = (px / PANEL.cw - 0.5) * PANEL.w, y = (0.5 - py / PANEL.ch) * PANEL.h;
    return this.panel.localToWorld(V(x, y, -lift));
  }
  _pose(dt, M) {
    const R = this.robot; if (!R.ready) return;
    const t = performance.now() / 1000, o = this.obj;
    // #889 he bobs to the master BPM; a detected kick pulls his phase onto the music
    this.bph += dt * this.bpm / 60;
    let kc = 0; try { kc = this.opts.kicks ? this.opts.kicks() : 0; } catch {}
    if (kc !== this._kick) { this._kick = kc; const f = this.bph - Math.round(this.bph); this.bph -= f * 0.5; }
    const ph = ((this.bph % 1) + 1) % 1, amp = (this.secNow === 'late' ? 1.4 : this.secNow === 'night' ? 1.1 : 0.8) * (this.mim.on ? 0.4 : 1);
    const dip = Math.pow(0.5 + 0.5 * Math.cos(2 * Math.PI * ph), 2) * (1 - this._mw);   // 1 on the beat (a recorded move brings its own)
    const pq = this.panel.getWorldQuaternion(new THREE.Quaternion());
    const toDude = V(0, 0, -1).applyQuaternion(pq);
    const right = V(1, 0, 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()));
    const T = this.typing, A = this.anim && this.anim.kind !== 'back' ? this.anim : null, B = this.anim && this.anim.kind === 'back' ? this.anim : null;
    let work = null, lift = 0.03;
    if (T && T.key != null) { work = this._keyPx(T.key); lift = T.keyT > 0 ? 0.035 - 0.03 * Math.sin(Math.PI * (1 - T.keyT / 0.12)) : 0.035; }
    else if (A) {
      const slide = A.kind === 'slider' || A.kind === 'tbar';
      const reach = ease(clamp(A.t / A.lead, 0, 1));
      const target = this._ctlPx(A.id, slide ? (A.cur ?? A.v0) : 0);
      const restPx = target[0] < PANEL.cw / 2 ? [PANEL.cw * 0.30, KB.y0 + 70] : [PANEL.cw * 0.70, KB.y0 + 70];
      work = [restPx[0] + (target[0] - restPx[0]) * reach, restPx[1] + (target[1] - restPx[1]) * reach];
      const after = A.t - A.lead, press = slide ? (after > 0 && after < 0.7) : (after > 0 && after < 0.14);
      lift = press ? (slide ? 0.004 : 0.035 - 0.03 * Math.sin(Math.PI * clamp(after / 0.14, 0, 1))) : 0.035 + 0.04 * (1 - reach);
      if (after > (slide ? 0.7 : 0.14)) { const back = clamp((after - (slide ? 0.7 : 0.14)) / 0.45, 0, 1); work = [target[0] + (restPx[0] - target[0]) * back, target[1] + (restPx[1] - target[1]) * back]; lift = 0.035 + 0.04 * back; }
    }
    const head = this._headW().add(V(0, -0.022 * amp * dip, 0));
    const F = toDude.clone().negate().add(V(0, -0.45, 0)).normalize();
    const hand = (px, i, lf) => {
      const tip = this._panelPt(this._vx(px[0]), px[1], lf);
      return { p: tip.addScaledVector(F, -0.10), f: F.clone(), s: right.clone().multiplyScalar(i ? 1 : -1), curl: 0.55, curlIndex: 0.25 };
    };
    let hands = [hand([this._vx(PANEL.cw * 0.70), KB.y0 + 70], 0, 0.06), hand([this._vx(PANEL.cw * 0.30), KB.y0 + 70], 1, 0.06)];   // rest: _vx here and in hand() cancel, so the arms never cross
    hands.forEach((h, i) => h.p.y += 0.006 * Math.sin(t * 1.3 + i) - 0.012 * amp * dip);
    let hi = -1;
    if (work) { hi = this._vx(work[0]) < PANEL.cw / 2 ? 1 : 0; hands[hi] = hand(work, hi, lift); hands[hi].curlIndex = 0.05; }
    // #890 a hand he isn't working with: down by his side at hip height, or fist-pumping up to chest height on the beat.
    // Every 8 beats he picks again: rest, left, right or both (never the same twice running). While typing both stay on the keys.
    {
      const bn = Math.floor(this.bph);
      if (bn - this._gest.beat >= (this._gest.len || 8) || bn < this._gest.beat) {
        // #895 only the recorded moves: a move for 4 bars, then 2 to 4 bars idle (hands loose by his sides), then another
        // random move; with none on he just idles. The built-in speed-bag rolls are gone.
        const mv = this.moves.on ? this.moves.list.filter(m => m.on) : [];
        if (mv.length && this._gest.kind !== 'move') { const pick2 = mv.length > 1 ? mv.filter(m => m !== this._lastMove) : mv, m = pick2[Math.floor(Math.random() * pick2.length)];
          this._gest = { kind: 'move', m, pm: this._mw > 0.02 ? this._lastMove : null, ts: performance.now() / 1000, beat: bn, b0: this.bph, len: 16 }; this._lastMove = m; }
        else this._gest = { kind: 'rest', beat: bn, len: mv.length ? 4 * (2 + Math.floor(Math.random() * 3)) : 8 };
      }
      const g = this._gest.kind, up = V(0, 1, 0), fwd = toDude.clone().negate().setY(0).normalize(), back = fwd.clone().negate(), gr = fwd.clone().cross(up).normalize();   // his right, square to the way he faces the desk
      for (let i = 0; i < 2; i++) {
        const free = !T && i !== hi && !B;
        this._free[i] += ((free ? 1 : 0) - this._free[i]) * Math.min(1, dt * 6);
        const pumping = free && (g === 'both' || (g === 'left' && i === 0) || (g === 'right' && i === 1));
        this._pump[i] += ((pumping ? 1 : 0) - this._pump[i]) * Math.min(1, dt * 4);
        const w = ease(clamp(this._free[i], 0, 1)); if (w < 0.001) continue;
        const sd = i ? 1 : -1, pk = ease(clamp(this._pump[i], 0, 1));
        const hip = head.clone().addScaledVector(gr, sd * 0.24).addScaledVector(up, -0.74 + 0.01 * Math.sin(t * 1.1 + i)).addScaledVector(fwd, 0.04);
        // #891 speed-bag rolls: each fist circles forward (over the top, out to the front on the beat, down, back) in the
        // plane he faces, palms down; with both hands the fists roll half a turn apart, one circle a beat
        const a = -2 * Math.PI * (ph + (g === 'both' && i === 0 ? 0.5 : 0)), R = 0.08;   // #892 smaller
        const ctr = head.clone().addScaledVector(gr, sd * 0.11).addScaledVector(up, -0.26).addScaledVector(fwd, 0.17);   // #892 upper chest, close in   // kept clear of the desk
        const pp = ctr.addScaledVector(fwd, R * Math.cos(a)).addScaledVector(up, R * Math.sin(a));
        const fRest = V(0, -1, 0), fPump = fwd.clone().addScaledVector(up, 0.15 + 0.3 * Math.sin(a)).normalize();
        const P = hip.lerp(pp, pk), Fd = fRest.lerp(fPump, pk).normalize();
        const Sd = back.clone().lerp(gr.clone().multiplyScalar(sd).addScaledVector(up, -0.15).normalize(), pk).normalize();   // hanging: palm to the thigh; rolling: palm down
        const h = hands[i];
        hands[i] = { p: h.p.clone().lerp(P, w), f: h.f.clone().lerp(Fd, w).normalize(), s: h.s.clone().lerp(Sd, w).normalize(),
          curl: h.curl + ((0.35 + 0.65 * pk) - h.curl) * w, curlIndex: (h.curlIndex ?? 0.25) + ((0.3 + 0.7 * pk) - (h.curlIndex ?? 0.25)) * w };
      }
    }
    // #893 a recorded move: his whole upper body (head + both hands) when he is free
    if (this._gest.kind === 'move' && (!this.moves.on || !this._gest.m || !this._gest.m.on || !this.moves.list.includes(this._gest.m))) this._gest.len = -1;   // switched off: pick again now
    const G = this._gest, mvOn = G.kind === 'move' && G.m && !T && !work && !B && !this.mim.on && this.moves.list.includes(G.m) && G.m.on && this.moves.on;
    this._mw = clamp(this._mw + (mvOn ? 1 : -1) * dt / BLEND_S, 0, 1);   // #896 1.5 s blend in / out (eased)
    let MP = null;
    const MM = G.kind === 'move' ? G.m : this._lastMove;   // #895 keeps playing while it blends out into the idle
    if (this._mw > 0.002 && MM && MM.d && MM.d.length > 2 && this.moves.list.includes(MM)) {
      MP = this._movePose(MM); const w = ease(clamp(this._mw, 0, 1));
      const xk = G.pm && G.pm.d && G.pm.d.length > 2 && this.moves.list.includes(G.pm) ? ease(clamp((performance.now() / 1000 - (G.ts || 0)) / BLEND_S, 0, 1)) : 1;
      if (xk < 1) {   // #894 cross-fade from the move before
        const P = this._movePose(G.pm);
        MP.head = P.head.lerp(MP.head, xk); MP.q = P.q.slerp(MP.q, xk);
        MP.hands = MP.hands.map((h, i) => ({ p: P.hands[i].p.clone().lerp(h.p, xk), f: P.hands[i].f.clone().lerp(h.f, xk).normalize(), s: P.hands[i].s.clone().lerp(h.s, xk).normalize(),
          curl: P.hands[i].curl + (h.curl - P.hands[i].curl) * xk, curlIndex: P.hands[i].curlIndex + (h.curlIndex - P.hands[i].curlIndex) * xk }));
      }
      hands = hands.map((h, i) => ({ p: h.p.clone().lerp(MP.hands[i].p, w), f: h.f.clone().lerp(MP.hands[i].f, w).normalize(), s: h.s.clone().lerp(MP.hands[i].s, w).normalize(),
        curl: h.curl + (MP.hands[i].curl - h.curl) * w, curlIndex: (h.curlIndex ?? 0.25) + (MP.hands[i].curlIndex - (h.curlIndex ?? 0.25)) * w }));
      MP.w = w;
    }
    let look = work ? this._panelPt(this._vx(work[0]), work[1], 0) : this.panel.localToWorld(V(0, 0.02, 0)), headBack = 0;
    if (B) {   // the DJ beat him to it: hands up and back, in line with both sides of his head, then down again
      const k = B.t < 0.22 ? ease(B.t / 0.22) : B.t < 1.05 ? 1 : 1 - ease(clamp((B.t - 1.05) / 0.55, 0, 1));
      const up = V(0, 1, 0), wob = 0.012 * Math.sin(t * 19) * (B.t < 1.05 ? 1 : 0);
      hands = hands.map((h, i) => {
        const side = i ? 1 : -1, P = head.clone().addScaledVector(right, side * (0.24 + wob)).addScaledVector(up, 0.04).addScaledVector(toDude, -0.06);   // a touch in front of his head, so the cameras see them
        const Fu = up.clone().addScaledVector(toDude, -0.25).normalize();
        return { p: h.p.clone().lerp(P, k), f: h.f.clone().lerp(Fu, k).normalize(), s: right.clone().multiplyScalar(side), curl: 0.55 * (1 - k) + 0.08 * k, curlIndex: 0.25 * (1 - k) + 0.05 * k };
      });
      headBack = 0.18 * k;
    }
    if (M && this.mim.k > 0) {   // mimic: the DJ's hands, mirrored across the plane halfway between their heads
      const n = V(head.x - M.head.x, 0, head.z - M.head.z); const dist = n.length() || 1; n.divideScalar(dist);
      const mid = M.head.clone().add(head).multiplyScalar(0.5);
      const refl = p => p.clone().addScaledVector(n, -2 * p.clone().sub(mid).dot(n)), reflV = v => v.clone().addScaledVector(n, -2 * v.dot(n));
      const k = ease(this.mim.k);
      const mh = [M.hands[1], M.hands[0]].map((h, i) => {   // the DJ's right hand mirrors onto his left (hands[0])
        if (!h) return hands[i];
        const fw = V(0, 0, -1).applyQuaternion(h.q), sd = V(0, -1, 0).applyQuaternion(h.q);   // grip -z = knuckles, -y = index -> pinky
        let p = refl(h.p); const off = p.clone().sub(head); if (off.length() > 0.95) p = head.clone().addScaledVector(off.normalize(), 0.95);
        return { p: hands[i].p.clone().lerp(p, k), f: hands[i].f.clone().lerp(reflV(fw), k).normalize(), s: reflV(sd),
          curl: 0.2 + 0.8 * (h.grip ?? 0) * k, curlIndex: 0.1 + 0.85 * (h.trig ?? 0) * k };
      });
      hands = mh; look = look.clone().lerp(M.head, k);
    }
    const d = look.clone().sub(head).normalize();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.asin(clamp(d.y, -1, 1)) - 0.07 * amp * dip + 0.015 * Math.sin(t * 2.1) + headBack, Math.atan2(-d.x, -d.z), 0, 'YXZ'));
    let hp = head, hq = q; if (MP && !(M && this.mim.k > 0)) { hp = head.clone().lerp(MP.head, MP.w); hq = q.clone().slerp(MP.q, MP.w); }
    try { R.update({ head: { p: hp, q: hq }, hands, mic: T ? 0.3 : B && B.t < 1 ? 0.5 : 0, dt }); } catch (e) { if (!this._warned) { this._warned = true; console.warn(e); } }
  }
  // the camera shot of him while he works (world): in front of his panel, a little to the side, aimed between his head
  // and the panel, so the panel reads the right way and the club panorama is behind him
  cutPose() {
    if (!this.cutOn) return null;
    this.panel.updateMatrixWorld();
    const pq = this.panel.getWorldQuaternion(new THREE.Quaternion()), c = this.panel.getWorldPosition(V());
    const nrm = V(0, 0, 1).applyQuaternion(pq), side = V(1, 0, 0).applyQuaternion(pq), s = this.obj.scale.x;
    const t = performance.now() / 1000, drift = 0.03 * Math.sin(t * 0.37);
    const p = c.clone().addScaledVector(nrm, 1.25 * s).addScaledVector(side, (0.42 + drift) * s).add(V(0, 0.2 * s, 0));
    const aim = c.clone().lerp(this._headW(), 0.4);
    const m = new THREE.Matrix4().lookAt(p, aim, V(0, 1, 0));
    return { p, q: new THREE.Quaternion().setFromRotationMatrix(m), fov: 48, center: this._headW() };
  }
  // ---------------------------------------------------------------- the DJ's pokes: draft card and panel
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
          if (b && l.z < 0.014 && !this.armed.get(key)) { this.armed.set(key, true); this._press(b.id); }   // #908 1.4 cm: a fingertip stopping at the card counts (6 mm was rarely reached)
          if (!b || l.z > 0.03) this.armed.set(key, false);
          continue;
        }
      }
      const l = this.panel.worldToLocal(t.p.clone());
      l.x = -l.x; if (this._djSide < 0) l.z = -l.z;   // #889 the canvas is mirrored on the panel; poking from his side counts too
      const px = (l.x / PANEL.w + 0.5) * PANEL.cw, py = (0.5 - l.y / PANEL.h) * PANEL.ch;
      const inside = px > 0 && px < PANEL.cw && py > 0 && py < PANEL.ch;
      if (this.djDrag && this.djDrag.st === key) {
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
  _chipR(i) { const C = MV.chip; return [C.x0 + (i % 6) * (C.w + C.g), C.y + Math.floor(i / 6) * (C.h + C.rg), C.w, C.h]; }
  _ctlAt(px, py) {
    for (let i = 0; i < PADS.length; i++) { const [cx, cy] = this._ctlPx(PADS[i]); if (Math.abs(px - cx) < PAD_R.w / 2 && Math.abs(py - cy) < PAD_R.h / 2) return PADS[i]; }
    for (let i = 0; i < TRANSPORT.length; i++) { const [cx, cy] = this._ctlPx(TRANSPORT[i]); if (Math.abs(px - cx) < TR.w / 2 && Math.abs(py - cy) < TR.h / 2) return TRANSPORT[i]; }
    for (const id in SLIDERS) if (Math.abs(py - SLIDERS[id].y) < 26 && px > SL.x0 - 20 && px < SL.x1 + 20) return id;
    if (Math.abs(py - TBAR.y) < 34 && px > TBAR.x0 - 20 && px < TBAR.x1 + 20) return 'tbar';
    for (const k in BPM_BTN) { const [x, y, w, h] = BPM_BTN[k]; if (px > x && px < x + w && py > y && py < y + h) return 'bpm:' + k; }
    for (let i = 0; i < SECTIONS.length; i++) { if (px > 380 + i * 205 && px < 380 + i * 205 + 195 && py > 22 && py < 80) return 'sec:' + SECTIONS[i]; }
    const inR = ([x, y, w, h]) => px > x && px < x + w && py > y && py < y + h;
    if (inR(MV.rec)) return 'mvrec'; if (inR(MV.on)) return 'mvon'; if (inR(MV.del)) return 'mvdel';
    for (let i = 0; i < MOVE_MAX; i++) if (inR(this._chipR(i))) return 'mv:' + i;
    if (px > 30 && px < 30 + 1400 - 60 && py > 632 && py < 694) return 'say';   // #1014 the SAY strip opens SAY
    if (py > ROW.y0 && py < ROW.y0 + ROW.n * ROW.h && px > ROW.x0 && px < ROW.x0 + ROW.w) return 'row:' + Math.floor((py - ROW.y0) / ROW.h);
    if (px > ROW.x0 && px < ROW.x0 + ROW.w && py > ROW.y0 + ROW.n * ROW.h + 8 && py < ROW.y0 + ROW.n * ROW.h + 56) return px < ROW.x0 + ROW.w / 2 ? 'up' : 'down';
    return null;
  }
  _djPress(c, px, st) {
    if (c.startsWith('sec:')) { this.setSection(c.slice(4)); return; }
    if (c.startsWith('bpm:')) { this.setBpm(this.bpm + (c === 'bpm:plus' ? 1 : -1)); return; }
    if (c.startsWith('row:')) { const i = this.scroll + +c.slice(4), q = this.mix.cues[i]; if (q) this.jumpTo(q.t - REACH_S - 0.3); return; }
    if (c === 'up') { this.scroll = Math.max(0, this.scroll - 6); this._manualScroll = performance.now(); this.pDirty = true; return; }
    if (c === 'down') { this.scroll = Math.min(Math.max(0, this.mix.cues.length - ROW.n), this.scroll + 6); this._manualScroll = performance.now(); this.pDirty = true; return; }
    if (c === 'auto') { this.setAuto(!this.auto); return; }
    if (c === 'fire') { this.fireNow(); return; }
    if (c === 'skip') { this.skip(); return; }
    if (c === 'back') { this.back(); return; }
    if (c === 'cuts') { this.cuts = !this.cuts; if (!this.cuts) this.cut = null; this.save(); this.pDirty = true; return; }
    if (c === 'newmix') { this.newMix(); return; }
    if (c === 'say') { this.opts.edit && this.opts.edit(); return; }   // #1014
    if (c === 'mvrec') { this.recMove(); return; }
    if (c === 'mvon') { this.moves.on = !this.moves.on; this._saveMoves(); this.pDirty = true; return; }
    if (c === 'mvdel') { const L = this.moves.list; if (this._delArm && performance.now() - this._delArm < 3000 && L.length) { L.pop(); this._saveMoves(); this._delArm = 0; this.setStatus('LAST MOVE DELETED'); } else { this._delArm = performance.now(); this.setStatus('TAP DEL AGAIN'); } this.pDirty = true; return; }
    if (c.startsWith('mv:')) { const m = this.moves.list[+c.slice(3)]; if (m) { m.on = !m.on; this._saveMoves(); } this.pDirty = true; return; }   // #894 on / off only; he picks them himself
    // a control: the DJ wins over his reach for the same one; he backs off, hands up
    if (this.anim && this.anim.kind !== 'back' && this.anim.id === c && !this.anim.fired) this.anim = { kind: 'back', t: 0 };
    const A = this.acts[c]; if (!A) return;
    if (A.kind === 'pad') { this._fire(c, this._tapValue(c)); this.flash.set(c, 0.35); }
    else { this.djDrag = { id: c, st }; this._djSlide(c, px); }
  }
  _djSlide(id, px) {
    const A = this.acts[id]; if (!A) return;
    if (this.anim && this.anim.kind !== 'back' && this.anim.id === id && !this.anim.fired) this.anim = { kind: 'back', t: 0 };
    const k = clamp((px - (id === 'tbar' ? TBAR.x0 : SL.x0)) / ((id === 'tbar' ? TBAR.x1 - TBAR.x0 : SL.x1 - SL.x0)), 0, 1);
    const v = id === 'tbar' ? k : A.min + (A.max - A.min) * k;
    const now = performance.now(); if (this._slideT && now - this._slideT < 90) return; this._slideT = now;
    this._fire(id, v);
  }
  // #908 a controller trigger aimed at the draft card from anywhere presses the button under the ray
  rayPress(ray) {
    if (!this.card.visible || !this.obj.visible) return false;
    this.card.updateMatrixWorld();
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(this.card.getWorldQuaternion(new THREE.Quaternion()));
    const c = this.card.getWorldPosition(new THREE.Vector3()), dn = ray.direction.dot(n);
    if (Math.abs(dn) < 1e-4) return false;
    const t = c.clone().sub(ray.origin).dot(n) / dn; if (t < 0 || t > 8) return false;
    const P = ray.origin.clone().addScaledVector(ray.direction, t), l = this.card.worldToLocal(P);
    const px = (l.x / DRAFT.w + 0.5) * DRAFT.cw, py = (0.5 - l.y / DRAFT.h) * DRAFT.ch;
    const b = this.btns.find(b => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h);
    if (!b) return false;
    this.hover = b.id; this.dDirty = true; this._press(b.id); return true;
  }
  _press(id) {
    if (id === 'send') { const t = this.draft.trim(); if (!t) return; this.clearDraft(); this.onSend && this.onSend(t); }
    else if (id === 'drop') { this.clearDraft(); this.onDrop && this.onDrop(); }
    else if (id === 'edit') { this.opts.edit && this.opts.edit(); }
  }
  // ---------------------------------------------------------------- drawing
  _btn(g, x, y, w, h, label, on, id, col = 'rgba(127,233,255,0.95)') {
    const hot = this.flash.has(id), hv = this.phover === id, reach = this.anim && this.anim.kind !== 'back' && this.anim.id === id && !this.anim.fired;
    g.fillStyle = hot ? '#ffffff' : on ? col : 'rgba(80,220,255,0.14)'; this._rr(g, x, y, w, h, 10); g.fill();
    g.strokeStyle = hv ? '#ffffff' : reach ? 'rgba(255,214,90,0.95)' : 'rgba(80,220,255,0.55)'; g.lineWidth = hv || reach ? 4 : 2; this._rr(g, x, y, w, h, 10); g.stroke();
    g.fillStyle = hot || on ? '#021a24' : 'rgba(210,248,255,0.92)'; g.font = `700 ${label.length > 9 ? 18 : label.length > 7 ? 20 : 24}px system-ui, sans-serif`;   /* #912 narrower pads */ g.textAlign = 'center'; g.fillText(label, x + w / 2, y + h / 2 + 1); g.textAlign = 'left';
  }
  _drawPanel() {
    const g = this.pg, W = PANEL.cw, H = PANEL.ch, mx = this.mix;
    g.clearRect(0, 0, W, H); g.textBaseline = 'middle';
    g.fillStyle = 'rgba(6,26,42,0.55)'; this._rr(g, 4, 4, W - 8, H - 8, 26); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.9)'; g.lineWidth = 4; this._rr(g, 4, 4, W - 8, H - 8, 26); g.stroke();
    g.fillStyle = '#7fe9ff'; g.font = '700 34px system-ui, sans-serif'; g.fillText('DIRROVJDUDE', 30, 52);
    { let nm = this.custom ? '▶ ' + this.custom.name : "VJDUDE'S MIX"; g.font = '600 17px system-ui, sans-serif'; g.fillStyle = this.custom ? '#ffd65a' : 'rgba(160,230,255,0.6)'; while (nm.length > 4 && g.measureText(nm).width > 330) nm = nm.slice(0, -2); g.fillText(nm, 30, 80); }   // #914
    const cur = this.secNow;
    SECTIONS.forEach((k, i) => this._btn(g, 380 + i * 205, 24, 195, 54, SEC_NAME[k], cur === k, 'sec:' + k));
    g.font = '600 24px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(160,230,255,0.85)';
    g.fillText(this.typing ? 'TYPING…' : this.mim.on ? 'MIMIC' : this.status || (this.auto ? 'AUTO' : 'PAUSED'), W - 30, 52); g.textAlign = 'left';
    // master BPM and the 2-hour clock
    this._btn(g, ...BPM_BTN.minus, '−', false, 'bpm:minus'); this._btn(g, ...BPM_BTN.plus, '+', false, 'bpm:plus');
    g.font = '700 30px system-ui, sans-serif'; g.fillStyle = '#eafcff'; g.textAlign = 'center'; g.fillText(`${this.bpm} BPM`, 161, 118); g.textAlign = 'left';
    g.font = '600 26px system-ui, sans-serif'; g.fillStyle = '#9fe8ff';
    g.fillText(`${this.clock(this.pos % SEC_S)} / 2:00:00 · BAR ${Math.floor((this.pos % SEC_S) / this._barS()) + 1}`, 304, 118);
    const c = this.next, A = this.anim && this.anim.kind !== 'back' ? this.anim : null;
    const left = c ? Math.max(0, c.t - this.pos) / this._barS() : 0;
    g.font = '600 24px system-ui, sans-serif'; g.fillStyle = A && !A.fired ? '#ffd65a' : 'rgba(200,240,255,0.85)';
    g.fillText(A && !A.fired ? 'NOW: ' + this.cueLabel(A.cue) : c ? 'NEXT: ' + this.cueLabel(c) + (this.auto ? `  IN ${left < 1 ? left.toFixed(1) : Math.ceil(left)} BARS` : '') : 'END OF THE MIX: LOOPING TO THE START', 30, 168);
    // the mix list (follows the playhead unless the DJ just scrolled)
    const cues = mx.cues;
    if (!(this._manualScroll && performance.now() - this._manualScroll < 8000)) this.scroll = clamp(this.idx - 2, 0, Math.max(0, cues.length - ROW.n));
    for (let r = 0; r < ROW.n; r++) {
      const i = this.scroll + r, y = ROW.y0 + r * ROW.h; if (i >= cues.length) break;
      const isNext = i === this.idx, done = i < this.idx, hv = this.phover === 'row:' + r;
      g.fillStyle = isNext ? 'rgba(255,214,90,0.22)' : 'rgba(0,0,0,0.25)'; this._rr(g, ROW.x0, y + 3, ROW.w, ROW.h - 6, 8); g.fill();
      if (isNext || hv) { g.strokeStyle = hv ? '#fff' : 'rgba(255,214,90,0.9)'; g.lineWidth = 2; this._rr(g, ROW.x0, y + 3, ROW.w, ROW.h - 6, 8); g.stroke(); }
      g.font = '600 21px system-ui, sans-serif'; g.fillStyle = done ? 'rgba(160,200,210,0.45)' : 'rgba(160,230,255,0.85)';
      g.fillText(this.clock(cues[i].t % SEC_S), ROW.x0 + 14, y + ROW.h / 2);
      g.fillStyle = done ? 'rgba(200,230,240,0.45)' : '#eafcff'; g.font = '600 25px system-ui, sans-serif';
      g.fillText(this.cueLabel(cues[i]), ROW.x0 + 130, y + ROW.h / 2);
    }
    const ly = ROW.y0 + ROW.n * ROW.h + 8;
    this._btn(g, ROW.x0, ly, ROW.w / 2 - 4, 46, '▲', false, 'up'); this._btn(g, ROW.x0 + ROW.w / 2 + 4, ly, ROW.w / 2 - 4, 46, '▼', false, 'down');
    // transport
    const TL = { auto: 'AUTO', fire: 'FIRE NOW', skip: 'SKIP', back: 'BACK', cuts: 'CUTS', newmix: 'NEW MIX' };
    TRANSPORT.forEach((id, i) => this._btn(g, TR.x0 + i * (TR.w + TR.g), TR.y, TR.w, TR.h, TL[id], id === 'auto' ? this.auto : id === 'cuts' ? this.cuts : false, id, id === 'auto' ? '#4be38a' : undefined));
    PADS.forEach((id, i) => {
      const col = i % PAD_COLS, row = Math.floor(i / PAD_COLS), x = PAD_R.x0 + col * (PAD_R.w + PAD_R.gx), y = PAD_R.y0 + row * (PAD_R.h + PAD_R.gy);
      const Ac = this.acts[id]; let on = false; try { on = Ac && Ac.lit ? !!Ac.lit() : false; } catch {}
      this._btn(g, x, y, PAD_R.w, PAD_R.h, Ac ? Ac.short || Ac.label : id.toUpperCase(), on, id);
    });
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
    { const At = this.acts.tbar, y = TBAR.y, v = A && A.id === 'tbar' && A.cur != null ? A.cur : clamp(+this._val('tbar') || 0, 0, 1), x = TBAR.x0 + (TBAR.x1 - TBAR.x0) * v;
      const ok = !At || !At.ready || At.ready();
      g.font = '700 26px system-ui, sans-serif'; g.fillStyle = ok ? '#eafcff' : 'rgba(160,200,210,0.5)'; g.fillText('A', TBAR.x0 - 48, y); g.fillText('B', TBAR.x1 + 18, y);
      g.font = '600 20px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.7)'; g.fillText(ok ? 'T-BAR · VJ DESK' : 'T-BAR · DirroVJ not linked', 676, y - 40);
      g.fillStyle = 'rgba(0,0,0,0.5)'; this._rr(g, TBAR.x0, y - 10, TBAR.x1 - TBAR.x0, 20, 10); g.fill();
      g.fillStyle = 'rgba(255,80,80,0.7)'; this._rr(g, TBAR.x0, y - 10, Math.max(20, x - TBAR.x0), 20, 10); g.fill();
      const hv = this.phover === 'tbar' || (A && A.id === 'tbar');
      g.fillStyle = hv ? '#ffffff' : '#dfe6ee'; this._rr(g, x - 16, y - 34, 32, 68, 8); g.fill();
      g.fillStyle = '#556'; g.fillRect(x - 2, y - 26, 4, 52); }
    g.fillStyle = 'rgba(0,0,0,0.35)'; this._rr(g, 30, 632, W - 60, 62, 12); g.fill();
    g.strokeStyle = 'rgba(80,220,255,0.45)'; g.lineWidth = 2; this._rr(g, 30, 632, W - 60, 62, 12); g.stroke();
    g.font = '600 32px system-ui, sans-serif'; g.fillStyle = '#eafcff';
    const shown = this.shown + (this.typing && Math.floor(performance.now() / 300) % 2 ? '▌' : '');
    if (shown) { let s = shown; while (s.length > 1 && g.measureText(s).width > W - 110) s = s.slice(1); g.fillText(s, 52, 664); }
    else { g.fillStyle = 'rgba(160,230,255,0.5)'; g.font = '500 24px system-ui, sans-serif'; g.fillText('SAY: tap here, then the keyboard mic (or a trigger press)', 52, 664); }
    { // #893 MOVE REC block (left of the keys) and MOVES on / DEL (right of the keys)
      const r = this.mrec, recOn = !!r, lab = !r ? '● REC MOVE' : r.phase === 'count' ? `MOVE IN ${Math.ceil(3 - r.t)}` : `■ ${r.t.toFixed(1)} / ${MOVE_S} s`;
      this._btn(g, ...MV.rec, lab, recOn, 'mvrec', '#ff5a5a');
      const L = this.moves.list;
      for (let i = 0; i < MOVE_MAX; i++) { const m = L[i], [x, cy] = this._chipR(i);
        if (m) this._btn(g, x, cy, MV.chip.w, MV.chip.h, String(i + 1), m.on && this.moves.on, 'mv:' + i, this._gest.m === m && this._mw > 0.5 ? '#ffd65a' : undefined);
        else { g.strokeStyle = 'rgba(80,220,255,0.25)'; g.lineWidth = 2; this._rr(g, x, cy, MV.chip.w, MV.chip.h, 10); g.stroke(); } }
      g.font = '500 18px system-ui, sans-serif'; g.fillStyle = 'rgba(160,230,255,0.75)';
      g.fillText(L.length ? `${L.length} MOVE${L.length > 1 ? 'S' : ''} · tap = on / off` : 'Record 10 s to the beat', 30, 878);
      this._btn(g, ...MV.on, this.moves.on ? 'MOVES ON' : 'MOVES OFF', this.moves.on && L.length > 0, 'mvon', '#4be38a');
      this._btn(g, ...MV.del, 'DEL LAST', false, 'mvdel');
    }
    const T = this.typing, hot = T && T.keyT > 0 ? String(T.key).toUpperCase() : null;
    g.font = '600 22px system-ui, sans-serif'; g.textAlign = 'center';
    for (let r = 0; r < KB_ROWS.length; r++) for (let i = 0; i < KB_ROWS[r].length; i++) {
      const ch = KB_ROWS[r][i], x = KB.x0 + r * 28 + i * KB.kw, y = KB.y0 + r * KB.rh, on = ch === hot;
      g.fillStyle = on ? 'rgba(127,233,255,0.95)' : 'rgba(80,220,255,0.14)'; this._rr(g, x + 4, y + 4, KB.kw - 8, KB.rh - 8, 7); g.fill();
      g.fillStyle = on ? '#032' : 'rgba(200,245,255,0.75)'; g.fillText(ch, x + KB.kw / 2, y + KB.rh / 2);
    }
    g.textAlign = 'left';
    const sp = T && T.keyT > 0 && T.key === ' ';
    g.fillStyle = sp ? 'rgba(127,233,255,0.95)' : 'rgba(80,220,255,0.14)'; this._rr(g, W / 2 - 220, KB.y0 + KB_ROWS.length * KB.rh + 2, 440, 30, 7); g.fill();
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
export { HOLD_MS, buildMix, PL_VALS, PL_ACTS, SECTIONS as DUDE_SECTIONS, SEC_NAME as DUDE_SEC_NAME };
