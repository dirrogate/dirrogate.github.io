// #1017 Recording tap: copies the recording mix (voice + music, after the limiter) to the main thread in 2048-sample
// stereo blocks. Messages on a MessagePort are queued, never dropped, so a busy main thread (face tracking, drawing)
// can't lose sound the way MediaStreamTrackProcessor did. Missing input = silence, so the timeline never has holes.
class RecTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.n = 2048; this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); this.i = 0; this.on = true;
    this.port.onmessage = e => { if (e.data === 'stop') this.on = false; };
  }
  process(inputs) {
    if (!this.on) return false;
    const inp = inputs[0] || [];
    const a = inp[0], b = inp[1] || inp[0];
    const len = a ? a.length : 128;
    for (let k = 0; k < len; k++) {
      this.L[this.i] = a ? a[k] : 0; this.R[this.i] = b ? b[k] : 0;
      if (++this.i === this.n) {
        this.port.postMessage({ L: this.L, R: this.R }, [this.L.buffer, this.R.buffer]);
        this.L = new Float32Array(this.n); this.R = new Float32Array(this.n); this.i = 0;
      }
    }
    return true;
  }
}
registerProcessor('vlog-rectap', RecTap);
