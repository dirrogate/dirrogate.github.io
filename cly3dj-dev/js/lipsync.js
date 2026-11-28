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
];

export class LipSyncEngine {
  constructor() {
    this.node = null;
    this.ready = false;
    this.sleeping = true;
    this.rms = 0;
    this.vis = new Float32Array(15);   // 15 Oculus visemes
    this.vis[0] = 1;
    this.centroids = this._loadProfile();
    this.cal = { on: false, idx: 0, t: 0, dur: 2.2, vecs: [], calN: 0, msg: '' };
    this._onCalUi = null;
  }

  _loadProfile() {
    try {
      const raw = JSON.parse(localStorage.getItem(CAL_KEY) || 'null');
      if (Array.isArray(raw) && raw.length === 8 && raw.every(v => Array.isArray(v) && v.length === 12)) return raw;
    } catch {}
    return null;
  }

  hasProfile() { return !!this.centroids; }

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
          if (this.cal.on) this.cal.calN = d.calN || 0;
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
    this.cal = { on: true, idx: 0, t: 0, dur: 2.2, vecs: new Array(8).fill(null), calN: 0, msg: CAL_STEPS[0].hint };
    this.node.port.postMessage({ type: 'calStart', idx: 0 });
    if (this._onCalUi) this._onCalUi();
    return true;
  }

  cancelCal() {
    if (!this.cal.on) return;
    this.cal.on = false;
    if (this.node) this.node.port.postMessage({ type: 'calStart', idx: -1 });
    if (this._onCalUi) this._onCalUi();
  }

  stepCal(dt) {
    if (!this.cal.on || !this.node) return;
    // Advance timer only while user is voicing (so you can pause/breathe between sounds!)
    if (this.rms > 0.025) this.cal.t += dt;
    if (this.cal.t >= this.cal.dur) {
      this.cal.t = 0;
      this.node.port.postMessage({ type: 'calFinish' });
    }
  }

  _onCalStepDone(idx, vec, samples) {
    if (!this.cal.on || idx !== this.cal.idx) return;
    if (!vec) {
      // Retry current sound if too quiet
      this.cal.t = 0;
      this.cal.msg = `Too quiet — ${CAL_STEPS[idx].hint}`;
      this.node.port.postMessage({ type: 'calStart', idx });
      if (this._onCalUi) this._onCalUi();
      return;
    }
    this.cal.vecs[idx] = vec;
    const next = idx + 1;
    if (next >= CAL_STEPS.length) {
      this.cal.on = false;
      this.centroids = this.cal.vecs;
      try { localStorage.setItem(CAL_KEY, JSON.stringify(this.centroids)); } catch {}
      this.node.port.postMessage({ type: 'profile', centroids: this.centroids });
      this.cal.msg = 'Voice calibrated! (saved)';
      if (this._onCalUi) this._onCalUi('done');
    } else {
      this.cal.idx = next;
      this.cal.t = 0;
      this.cal.msg = CAL_STEPS[next].hint;
      this.node.port.postMessage({ type: 'calStart', idx: next });
      if (this._onCalUi) this._onCalUi('step');
    }
  }
}
