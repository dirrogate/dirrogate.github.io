// Real-time dual-tap Hann-windowed granular voice pitch shifter (AudioWorkletProcessor)
// Zero-latency clean bypass when pitch (semitones) === 0.
class VlogPitchShifter extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [{ name: 'semitones', defaultValue: 0, minValue: -12, maxValue: 12, automationRate: 'k-rate' }];
  }
  constructor() {
    super();
    this.bufLen = 4096;
    this.mask = this.bufLen - 1;
    this.buf = new Float32Array(this.bufLen);
    this.w = 0;
    this.ph = 0;
    this.grain = Math.round(sampleRate * 0.042);   // ~42 ms smooth vocal grain
  }
  process(inputs, outputs, parameters) {
    const inp = inputs[0] && inputs[0][0];
    const outL = outputs[0] && outputs[0][0];
    const outR = outputs[0] && outputs[0][1];
    if (!outL) return true;
    if (!inp) { outL.fill(0); if (outR) outR.fill(0); return true; }

    const st = parameters.semitones[0];
    const n = outL.length;

    // Clean bypass when pitch is 0 semitones
    if (Math.abs(st) < 0.05) {
      for (let i = 0; i < n; i++) {
        const s = inp[i];
        this.buf[this.w] = s;
        this.w = (this.w + 1) & this.mask;
        outL[i] = s;
        if (outR) outR[i] = s;
      }
      return true;
    }

    const ratio = Math.pow(2, st / 12);
    const step = (1 - ratio) / this.grain;
    const buf = this.buf, mask = this.mask, gLen = this.grain;

    for (let i = 0; i < n; i++) {
      buf[this.w] = inp[i];

      // Two 180-deg out-of-phase taps with complementary Hann windows
      let p1 = this.ph;
      let p2 = p1 + 0.5;
      if (p2 >= 1) p2 -= 1;

      const d1 = p1 * gLen + 2;
      const d2 = p2 * gLen + 2;

      const r1 = (this.w - d1 + this.bufLen) & mask;
      const r1i = r1 | 0, r1f = (this.w - d1) - Math.floor(this.w - d1);
      const s1 = buf[r1i] * (1 - r1f) + buf[(r1i + 1) & mask] * r1f;

      const r2 = (this.w - d2 + this.bufLen) & mask;
      const r2i = r2 | 0, r2f = (this.w - d2) - Math.floor(this.w - d2);
      const s2 = buf[r2i] * (1 - r2f) + buf[(r2i + 1) & mask] * r2f;

      const w1 = 0.5 - 0.5 * Math.cos(6.28318530718 * p1);
      const w2 = 0.5 - 0.5 * Math.cos(6.28318530718 * p2);

      const y = s1 * w1 + s2 * w2;
      outL[i] = y;
      if (outR) outR[i] = y;

      this.w = (this.w + 1) & mask;
      this.ph += step;
      if (this.ph >= 1) this.ph -= 1;
      else if (this.ph < 0) this.ph += 1;
    }
    return true;
  }
}
registerProcessor('vlog-pitch', VlogPitchShifter);
