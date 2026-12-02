// Gemini_NEON #852 On-Quest MFCC 15-Viseme Lip-Sync controller + 20 s personal voice calibration.
// Taps engine.mic.gain (pre-pitch!) via lipsync-worklet.js, auto-sleeps on silence (0% CPU),
// and persists personal MFCC voice centroids to localStorage ('vire.voiceCal').

const CAL_KEY = 'vire.voiceCal';
export const CAL_STEPS = [
  { id: 'aa',  label: 'AAAH', hint: 'Hold "AAAH" (as in father)' },
  { id: 'E',   label: 'EEEE', hint: 'Hold "EEEE" (as in cheese)' },
  { id: 'ou',  label: 'OOOO', hint: 'Hold "OOOO" (as in moon)' },
  { id: 'oh',  label: 'OHHH', hint: 'Hold "OHHH" (as in boat)' },
  { id: 'FF',  label: 'FFFF', hint: 'Hold "FFFF" (top teeth on lip)' },
  { id: 'SS',  label: 'SSSS', hint: 'Hold "SSSS" (hiss like snake)' },
  { id: 'CH',  label: 'SHHH', hint: 'Hold "SHHH" (rounded lips)' },
  { id: 'PP',  label: 'MMMM', hint: 'Hold "MMMM" (lips closed hum)' },
  { id: 'TH',  label: 'THHH', hint: 'Hold "THHH" (tongue tip between the teeth, as in think)' },   // #902
  { id: 'nn',  label: 'NNNN', hint: 'Hold "NNNN" (tongue up behind the top teeth, lips apart)' },
  { id: 'RR',  label: 'RRRR', hint: 'Hold "RRRR" (as in red, lips a little round)' },
  { id: 'ih',  label: 'IHHH', hint: 'Hold "IHHH" (as in sit)' },
];

// #899 viseme index each calibration sound trains, and the 15-viseme -> mouth mapping used by director.js (kept equal; it
// draws the VOICE CAL page's lips). Values are what the avatar gets (VK 0.58 applied).
export const CAL_VIS = [10, 11, 14, 13, 2, 7, 6, 1, 3, 8, 9, 12];   // #902 12 sounds (first 8 as before, so an old 8-sound profile still maps)
export const VIS_NAMES = ['', 'M B P', 'F V', 'TH', 'D T', 'K G', 'SH CH', 'S Z', 'N L', 'R', 'AA', 'EE', 'IH', 'OH', 'OO'];
export function mouthOfVis(v) {   // #902: all 15 visemes used; 6 more mouth shapes (ld, uu, shl, shu, jf, ru). director.js uses this too
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), VK = 0.58;
  const pp = v[1] || 0, ff = v[2] || 0, th = v[3] || 0, dd = v[4] || 0, kk = v[5] || 0, ch = v[6] || 0, ss = v[7] || 0, nn = v[8] || 0, rr = v[9] || 0;
  const aa = v[10] || 0, ee = v[11] || 0, ih = v[12] || 0, oh = v[13] || 0, ou = v[14] || 0;
  return {
    jaw: cl((aa * 0.92 + oh * 0.68 + ee * 0.34 + ih * 0.38 + ou * 0.28 + ch * 0.22 + nn * 0.20 + kk * 0.34 + dd * 0.26 + th * 0.22 + rr * 0.24) * (1 - pp * 0.85), 0, 0.75) * VK,
    fun: cl(ou * 0.75 + oh * 0.62 + ch * 0.72 + rr * 0.45, 0, 0.88) * VK, puck: cl(ou * 0.82 + oh * 0.32 + ch * 0.30 + rr * 0.55, 0, 0.85) * VK,
    str: cl(ee * 0.72 + ss * 0.45 + ih * 0.34 + ff * 0.22 + aa * 0.14 + th * 0.20 + dd * 0.18, 0, 0.78) * VK, sm: cl(ee * 0.42 + ss * 0.16, 0, 0.48) * VK,
    cl: cl(pp * 0.75 + ss * 0.24 + ff * 0.18, 0, 0.82) * VK, pr: cl(pp * 0.78 + ff * 0.38, 0, 0.82) * VK, rl: cl(ff * 0.68 + pp * 0.22, 0, 0.72) * VK,
    // lower lip down / upper lip up show the teeth on open and dental sounds (their shapes are weak, so up to 1.2)
    ld: cl(aa * 0.70 + ee * 0.55 + ih * 0.50 + ss * 0.55 + ch * 0.45 + dd * 0.50 + kk * 0.40 + th * 0.55 + nn * 0.30, 0, 1.2) * VK,
    uu: cl(ee * 0.40 + ss * 0.45 + ff * 0.50 + ch * 0.35 + th * 0.40 + ih * 0.25, 0, 0.8) * VK,
    shl: cl(ch * 0.40 + ou * 0.25 + pp * 0.30, 0, 0.6) * VK, shu: cl(ch * 0.35 + ou * 0.25 + pp * 0.20, 0, 0.5) * VK,
    ru: cl(pp * 0.40 + ff * 0.20, 0, 0.5) * VK, jf: cl(ss * 0.35 + ff * 0.25 + th * 0.40, 0, 0.5) * VK,
  };
}

export class LipSyncEngine {
  constructor() {
    this.node = null;
    this.ready = false;
    this.sleeping = true;
    this.rms = 0;
    this.vis = new Float32Array(15);   // 15 Oculus visemes
    this.vis[0] = 1;
    this.centroids = this._loadProfile();
    this.cal = { on: false, idx: 0, t: 0, dur: 2.2, vecs: [], calN: 0, msg: '', phase: 'wait', quietT: 0, goT: 0, fin: false };
    this.gate = 0.025;
    this._onCalUi = null;
  }

  _loadProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(CAL_KEY) || 'null');
      if (Array.isArray(raw) && (raw.length === 8 || raw.length === CAL_STEPS.length) && raw.every(v => Array.isArray(v) && v.length === 12)) return raw;
    } catch {}
    return null;
  }

  hasProfile() { return !!this.centroids; }
  oldProfile() { return !!this.centroids && this.centroids.length < CAL_STEPS.length; }   // #902 8-sound profile from before: recalibrate for TH / N / R / IH

  clearProfile() {
    this.centroids = null;
    try { localStorage.removeItem(CAL_KEY); } catch {}
    if (this.node) this.node.port.postMessage({ type: 'profile', centroids: null });
  }

  async attach(ctx, prePitchNode) {
    if (!ctx || !prePitchNode) return false;
    this.detach();
    try {
      await ctx.audioWorklet.addModule(new URL('./lipsync-worklet.js', import.meta.url));
      const node = new AudioWorkletNode(ctx, 'vire-lipsync', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1 });
      prePitchNode.connect(node);
      node.port.onmessage = e => {
        const d = e.data || {};
        if (d.type === 'vis') {
          this.rms = d.rms || 0;
          this.sleeping = !!d.sleeping;
          if (d.vis) for (let i = 0; i < 15; i++) this.vis[i] = d.vis[i] || 0;
          if (d.gate != null) this.gate = d.gate;
          if (this.cal.on && this.cal.phase === 'go') this.cal.calN = d.calN || 0;
        } else if (d.type === 'calResult') {
          this._onCalStepDone(d.idx, d.vec, d.samples);
        }
      };
      if (this.centroids) node.port.postMessage({ type: 'profile', centroids: this.centroids });
      this.node = node;
      this.ready = true;
      return true;
    } catch (e) {
      console.warn('LipSync worklet attach failed, falling back to FFT:', e);
      this.ready = false;
      return false;
    }
  }

  detach() {
    if (this.node) { try { this.node.disconnect(); } catch {} this.node = null; }
    this.ready = false;
    this.sleeping = true;
    this.rms = 0;
    this.vis.fill(0); this.vis[0] = 1;
  }

  startCal(onUi) {
    if (!this.node) return false;
    this._onCalUi = onUi || null;
    // #897 each sound waits for a moment of quiet before it starts listening, so the end of the last sound
    // (or a cough) is never filed under the next one.
    this.cal = { on: true, idx: 0, t: 0, dur: 2.2, vecs: new Array(CAL_STEPS.length).fill(null), calN: 0, msg: `Get ready: ${CAL_STEPS[0].hint}`, phase: 'wait', quietT: 0, goT: 0, fin: false };
    this.node.port.postMessage({ type: 'calAwake', on: true });
    if (this._onCalUi) this._onCalUi();
    return true;
  }

  cancelCal() {
    if (!this.cal.on) return;
    this.cal.on = false;
    if (this.node) { this.node.port.postMessage({ type: 'calStart', idx: -1 }); this.node.port.postMessage({ type: 'calAwake', on: false }); }
    if (this._onCalUi) this._onCalUi();
  }

  stepCal(dt) {
    const c = this.cal;
    if (!c.on || !this.node) return;
    if (c.phase === 'review') return;
    if (c.phase === 'wait') {
      // #897 quiet for 0.35 s first (the worklet's own gate decides what quiet is)
      c.quietT = this.rms < this.gate ? c.quietT + dt : 0;
      if (c.quietT >= 0.35) {
        c.phase = 'go'; c.goT = 0; c.t = 0; c.calN = 0; c.fin = false;
        c.msg = CAL_STEPS[c.idx].hint;
        this.node.port.postMessage({ type: 'calStart', idx: c.idx });
        if (this._onCalUi) this._onCalUi('step');
      }
      return;
    }
    // #897 the timer is the worklet's own count of voiced frames (16 ms each): it only runs while the sound is held
    c.goT += dt;
    c.t = c.calN * 0.016;
    if (c.goT > 8 && c.calN < 20) c.msg = `Too quiet: move closer to the mic or raise MIC LEVEL. ${CAL_STEPS[c.idx].hint}`;
    if (c.t >= c.dur && !c.fin) {
      c.fin = true;
      this.node.port.postMessage({ type: 'calFinish' });
    }
  }

  _onCalStepDone(idx, vec, samples) {
    if (!this.cal.on || idx !== this.cal.idx) return;
    if (!vec) {
      // Retry current sound if too quiet
      this.cal.t = 0; this.cal.phase = 'wait'; this.cal.quietT = 0;
      this.cal.msg = `Too quiet, again: ${CAL_STEPS[idx].hint}`;
      if (this._onCalUi) this._onCalUi();
      return;
    }
    this.cal.vecs[idx] = vec;
    // #899 owner: a tick to move on. Each sound waits in 'review' (watch the lips, then ✓ NEXT or REDO).
    this.cal.phase = 'review';
    this.cal.msg = idx + 1 >= CAL_STEPS.length ? `All ${CAL_STEPS.length} recorded. Tap ✓ SAVE, or REDO this one` : `Got ${CAL_STEPS[idx].label}. Tap ✓ NEXT, or REDO`;
    if (this._onCalUi) this._onCalUi('review');
  }

  redo() {   // #899 record the current sound again
    const c = this.cal; if (!c.on || c.phase === 'wait') return;
    if (this.node && c.phase === 'go') this.node.port.postMessage({ type: 'calStart', idx: -1 });
    c.vecs[c.idx] = null; c.phase = 'wait'; c.quietT = 0; c.t = 0; c.calN = 0;
    c.msg = `Again: ${CAL_STEPS[c.idx].hint}`;
    if (this._onCalUi) this._onCalUi('step');
  }

  next() {   // #899 ✓ NEXT / ✓ SAVE
    const c = this.cal; if (!c.on || c.phase !== 'review') return;
    const idx = c.idx;
    const next = idx + 1;
    if (next >= CAL_STEPS.length) {
      this.cal.on = false;
      this.centroids = this.cal.vecs;
      try { localStorage.setItem(CAL_KEY, JSON.stringify(this.centroids)); } catch {}
      this.node.port.postMessage({ type: 'profile', centroids: this.centroids });
      this.node.port.postMessage({ type: 'calAwake', on: false });
      this.cal.msg = 'Voice calibrated and saved. Talk to check the lips';
      if (this._onCalUi) this._onCalUi('done');
    } else {
      this.cal.idx = next;
      this.cal.t = 0; this.cal.calN = 0; this.cal.phase = 'wait'; this.cal.quietT = 0;
      this.cal.msg = `Stop, breathe. Next: ${CAL_STEPS[next].hint}`;
      if (this._onCalUi) this._onCalUi('step');
    }
  }
}
