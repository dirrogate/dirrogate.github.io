// Gemini_NEON #852 On-Quest MFCC 15-Viseme Lip-Sync AudioWorklet (~15 ms latency, zero GC in process(), auto-sleeps on silence)
// Runs on the pre-pitch mic tap (m.gain, before voice pitch-shift). Extracts 12 MFCCs + ZCR + spectral flux + nasal ratio
// every 16 ms (512-pt Hann FFT -> 20-band Mel filterbank -> 12 DCT-II MFCCs) and outputs 15 standard Oculus visemes:
//   0:sil, 1:PP, 2:FF, 3:TH, 4:DD, 5:kk, 6:CH, 7:SS, 8:nn, 9:RR, 10:aa, 11:E, 12:ih, 13:oh, 14:ou
// Supports one-time 20 s personal voice MFCC calibration (AA, EE, OO, OH, FFF, SSS, SHH, MMM).
// #897 (Claude): calibration gate follows the noise floor, onset skipped, so soft fricatives calibrate.

const N = 512;          // FFT window (~10.7 ms @ 48 kHz)
const HOP = 768;        // ~16 ms update rate @ 48 kHz (~62.5 Hz)
const NBINS = N >> 1;   // 256
const NMEL = 20;
const NMFCC = 12;
const CAL_KEYS = ['aa', 'E', 'ou', 'oh', 'FF', 'SS', 'CH', 'PP', 'TH', 'nn', 'RR', 'ih'];   // #902 12 (an 8-entry profile still works)
const CAL_TO_VIS = [10, 11, 14, 13, 2, 7, 6, 1, 3, 8, 9, 12];

// Precompute bit-reversal & twiddle tables for 512-pt radix-2 FFT
const BITREV = new Uint16Array(N);
for (let i = 0; i < N; i++) {
  let x = i, r = 0;
  for (let b = 0; b < 9; b++) { r = (r << 1) | (x & 1); x >>= 1; }
  BITREV[i] = r;
}
const COS_T = new Float32Array(N >> 1);
const SIN_T = new Float32Array(N >> 1);
for (let i = 0; i < (N >> 1); i++) {
  const a = -2 * Math.PI * i / N;
  COS_T[i] = Math.cos(a);
  SIN_T[i] = Math.sin(a);
}
const HANN = new Float32Array(N);
for (let i = 0; i < N; i++) HANN[i] = 0.5 * (1 - Math.cos(2 * Math.PI * i / (N - 1)));

// Precompute 12x20 DCT-II matrix (c1..c12; c0 is overall energy)
const DCT = new Float32Array(NMFCC * NMEL);
for (let k = 0; k < NMFCC; k++) {
  const s = Math.sqrt(2 / NMEL);
  for (let m = 0; m < NMEL; m++) {
    DCT[k * NMEL + m] = s * Math.cos(Math.PI * (k + 1) * (m + 0.5) / NMEL);
  }
}

function hzToMel(hz) { return 2595 * Math.log10(1 + hz / 700); }
function melToHz(mel) { return 700 * (Math.pow(10, mel / 2595) - 1); }

function buildMelBank(sr) {
  const mMin = hzToMel(120), mMax = hzToMel(Math.min(7600, sr * 0.47));
  const pts = new Float32Array(NMEL + 2);
  for (let i = 0; i < NMEL + 2; i++) pts[i] = melToHz(mMin + (mMax - mMin) * i / (NMEL + 1)) * N / sr;
  const bank = new Array(NMEL);
  for (let m = 0; m < NMEL; m++) {
    const a = Math.max(1, Math.floor(pts[m])), c = Math.max(a + 1, Math.round(pts[m + 1])), b = Math.min(NBINS - 1, Math.ceil(pts[m + 2]));
    const idx = [], w = [];
    for (let k = a; k <= b; k++) {
      let v = 0;
      if (k < c) v = (k - a) / Math.max(1, c - a);
      else v = (b - k) / Math.max(1, b - c);
      if (v > 0.001) { idx.push(k); w.push(v); }
    }
    bank[m] = { idx: new Uint16Array(idx), w: new Float32Array(w) };
  }
  return bank;
}

class VireLipSyncProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sr = sampleRate || 48000;
    this.hop = Math.max(256, Math.round(this.sr * 0.016));
    this.melBank = buildMelBank(this.sr);
    this.ring = new Float32Array(N);
    this.wpos = 0;
    this.sinceHop = 0;
    this.re = new Float32Array(N);
    this.im = new Float32Array(N);
    this.mag = new Float32Array(NBINS);
    this.logMel = new Float32Array(NMEL);
    this.mfcc = new Float32Array(NMFCC);
    this.vis = new Float32Array(15);

    // Voice-activity auto-sleep (0% FFT/MFCC CPU after 150 ms of silence)
    this.quietSamples = Math.round(this.sr * 0.2);
    this.sleepLimit = Math.round(this.sr * 0.15);
    this.sleeping = true;
    this.prevRms = 0;
    this.plosiveT = 0;
    this.bandAvg = new Float32Array([0.02, 0.02, 0.02]);

    // Optional personal voice calibration centroids (8 x 12 MFCC normalized vectors)
    this.calCentroids = null;   // Array of 8 or 12 Float32Array(NMFCC) or null
    this.calActive = -1;        // 0..7 while recording a calibration sound
    this.calAcc = new Float32Array(NMFCC);
    this.calN = 0;
    this.calSkip = 0;        // #897 first ~0.25 s of each held sound is the onset, not the sound
    this.floor = 0.004;      // #897 noise floor (fast down, slow up): the calibration gate follows it, so quiet F / S still count
    this.gate = 0.025;

    this.port.onmessage = e => {
      const d = e.data || {};
      if (d.type === 'profile') {
        this.calCentroids = d.centroids ? d.centroids.map(a => new Float32Array(a)) : null;
      } else if (d.type === 'calAwake') {
        this.calAwake = !!d.on;   // #897 stay awake through a whole calibration, so the noise floor is measured in the pauses
      } else if (d.type === 'calStart') {
        this.calActive = d.idx;
        this.calAcc.fill(0);
        this.calN = 0;
        this.calSkip = 0;
        this.floor = Math.min(this.floor, 0.02);
      } else if (d.type === 'calFinish') {
        const idx = this.calActive;
        this.calActive = -1;
        if (idx >= 0 && this.calN >= 8) {
          const out = new Float32Array(NMFCC);
          let n2 = 0;
          for (let i = 0; i < NMFCC; i++) { out[i] = this.calAcc[i] / this.calN; n2 += out[i] * out[i]; }
          const inv = 1 / Math.max(1e-6, Math.sqrt(n2));
          for (let i = 0; i < NMFCC; i++) out[i] *= inv;
          this.port.postMessage({ type: 'calResult', idx, vec: Array.from(out), samples: this.calN });
        } else {
          this.port.postMessage({ type: 'calResult', idx, vec: null, samples: this.calN });
        }
      }
    };
  }

  _fft512() {
    const re = this.re, im = this.im;
    for (let size = 2; size <= N; size <<= 1) {
      const half = size >> 1, step = N / size;
      for (let i = 0; i < N; i += size) {
        let tw = 0;
        for (let j = i; j < i + half; j++) {
          const k = j + half, wr = COS_T[tw], wi = SIN_T[tw];
          const tr = wr * re[k] - wi * im[k], ti = wr * im[k] + wi * re[k];
          re[k] = re[j] - tr; im[k] = im[j] - ti;
          re[j] += tr;        im[j] += ti;
          tw += step;
        }
      }
    }
  }

  _analyze() {
    const ring = this.ring, re = this.re, im = this.im, mag = this.mag;
    let sum2 = 0, zc = 0, prev = 0;
    for (let i = 0; i < N; i++) {
      const s = ring[(this.wpos + i) & (N - 1)];
      sum2 += s * s;
      if (i > 0 && ((s >= 0 && prev < 0) || (s < 0 && prev >= 0))) zc++;
      prev = s;
      const br = BITREV[i];
      re[br] = s * HANN[i];
      im[br] = 0;
    }
    const rms = Math.sqrt(sum2 / N) * 2.4;
    const zcr = zc / N;

    this._fft512();
    for (let k = 0; k < NBINS; k++) mag[k] = Math.hypot(re[k], im[k]) / N;

    // 20-band Mel log energies + 12 MFCCs
    const lm = this.logMel, mfcc = this.mfcc;
    for (let m = 0; m < NMEL; m++) {
      const b = this.melBank[m], idx = b.idx, w = b.w;
      let e = 1e-9;
      for (let j = 0; j < idx.length; j++) e += mag[idx[j]] * w[j];
      lm[m] = Math.log(e);
    }
    let mn2 = 0;
    for (let k = 0; k < NMFCC; k++) {
      let s = 0, off = k * NMEL;
      for (let m = 0; m < NMEL; m++) s += DCT[off + m] * lm[m];
      mfcc[k] = s;
      mn2 += s * s;
    }
    const mInv = 1 / Math.max(1e-6, Math.sqrt(mn2));

    // #897 noise floor + gate: the old fixed 0.025 gate never opened for a soft FFFF, so calibration stuck there.
    if (rms < this.floor) this.floor = rms; else this.floor += (rms - this.floor) * 0.0005;
    if (this.floor < 0.0008) this.floor = 0.0008;
    this.gate = Math.min(0.03, Math.max(0.006, this.floor * 2.2));
    // If calibrating a sound and the user is voicing it, accumulate MFCCs (after skipping its onset)
    if (this.calActive >= 0 && rms > this.gate) {
      if (this.calSkip < 15) this.calSkip++;
      else {
        for (let k = 0; k < NMFCC; k++) this.calAcc[k] += mfcc[k] * mInv;
        this.calN++;
      }
    }

    // Spectral bands for universal fallback & consonant/nasal/plosive cues
    const binHz = this.sr / N;
    const band = (h0, h1) => {
      const a = Math.max(1, Math.floor(h0 / binHz)), b = Math.min(NBINS - 1, Math.ceil(h1 / binHz));
      let s = 0; for (let k = a; k <= b; k++) s += mag[k];
      return s / Math.max(1, b - a + 1);
    };
    const eLow = band(120, 480), eF1 = band(250, 950), eF2 = band(950, 2600), eMid = band(1800, 4200), eHi = band(3600, 7600);
    const ba = this.bandAvg;
    if (rms > 0.028) {
      ba[0] += (eF1 - ba[0]) * 0.015;
      ba[1] += (eF2 - ba[1]) * 0.015;
      ba[2] += (eHi - ba[2]) * 0.015;
    }
    const rLo = Math.pow(eF1 / (ba[0] + 1e-5), 1.35);
    const rMid = Math.pow(eF2 / (ba[1] + 1e-5), 1.35);
    const rHi = Math.pow(eHi / (ba[2] + 1e-5), 1.35);
    const rSum = rLo + rMid + rHi + 1e-4;
    const pLo = rLo / rSum, pMid = rMid / rSum, pHi = rHi / rSum;

    // Nasal hum ratio ('M/N'): dominant < 480 Hz with weak 480..1600 Hz
    const nasal = Math.max(0, Math.min(1, (eLow / (band(480, 1600) + 1e-5) - 1.55) / 1.8));

    // Plosive onset detector: sharp transient jump from quiet/low into burst -> brief PP/DD/kk closure
    const flux = rms - this.prevRms;
    if (flux > 0.045 && this.prevRms < 0.045) this.plosiveT = 1.0;
    else this.plosiveT = Math.max(0, this.plosiveT - 0.28);
    this.prevRms = rms;

    const vis = this.vis;
    vis.fill(0);
    // #897 speaking amount from the noise-floor gate (was a fixed 0.014, so a soft FF or SS counted as silence)
    // #898 softer curve (the #897 one hit full mouth at a normal speaking level): soft F / S still move a little, shouting opens it most
    const sp = Math.max(0, Math.min(1, Math.sqrt(Math.max(0, rms - this.gate) * 2.2)));
    if (sp < 0.02) {
      vis[0] = 1.0; // sil
    } else if (this.calCentroids) {
      // Calibrated personal voice MFCC cosine-similarity softmax across the 8 anchor visemes
      // #902 as many centroids as were recorded (8 old, 12 now); buffers made once
      const n = Math.min(this.calCentroids.length, CAL_TO_VIS.length);
      const sims = this._sims || (this._sims = new Float32Array(CAL_TO_VIS.length)), wts = this._wts || (this._wts = new Float32Array(CAL_TO_VIS.length));
      let maxSim = -9;
      for (let i = 0; i < n; i++) {
        const c = this.calCentroids[i];
        let dot = 0;
        for (let k = 0; k < NMFCC; k++) dot += (mfcc[k] * mInv) * c[k];
        sims[i] = dot;
        if (dot > maxSim) maxSim = dot;
      }
      let wSum = 0;
      for (let i = 0; i < n; i++) { wts[i] = Math.exp((sims[i] - maxSim) * 7.5); wSum += wts[i]; }
      for (let i = 0; i < n; i++) vis[CAL_TO_VIS[i]] = (wts[i] / wSum) * sp;
      // Blend in plosive closure & unvoiced ZCR cues for crisp P/B/S/F consonants
      if (this.plosiveT > 0.2) vis[1] = Math.max(vis[1], this.plosiveT * 0.72 * sp);
      if (zcr > 0.22 && pHi > 0.42) vis[7] = Math.max(vis[7], Math.min(1, (zcr - 0.18) * 3.5) * sp);
      // #897 no nasal override here: its low-band test also fires on EE and OO (F1 under 480 Hz); the MMMM centroid covers M
    } else {
      // Universal MFCC + spectral fallback (works accurately before calibration!)
      const c1 = mfcc[0] * mInv, c2 = mfcc[1] * mInv;
      const fric = Math.max(0, Math.min(1, (zcr - 0.14) * 4.0 + (pHi - 0.34) * 1.8));
      const chSh = Math.max(0, Math.min(1, (eMid / (eHi + eF1 + 1e-5) - 0.45) * 2.2)) * (zcr > 0.11 ? 1 : 0.3);
      const vOpen = Math.max(0, 1 - fric * 0.85 - nasal * 0.85);

      vis[1]  = Math.min(1, Math.max(nasal * 0.9, this.plosiveT * 0.75)) * sp;                       // PP (P/B/M)
      vis[2]  = Math.min(1, fric * (pHi < 0.52 ? 0.65 : 0.25)) * sp;                                 // FF (F/V)
      vis[6]  = Math.min(1, chSh * 0.85) * sp;                                                       // CH (CH/SH/J)
      vis[7]  = Math.min(1, fric * (pHi >= 0.42 ? 0.9 : 0.3)) * sp;                                  // SS (S/Z)
      vis[8]  = Math.min(1, nasal * 0.45 + (pMid > 0.38 && c2 > 0.1 ? 0.25 : 0)) * sp;               // nn (N/L)
      vis[10] = Math.min(1, vOpen * Math.max(0, pLo * 0.95 + pMid * 0.45 - Math.max(0, c1) * 0.25)) * sp; // aa (AA/AH)
      vis[11] = Math.min(1, vOpen * Math.max(0, (pMid - 0.28) * 2.4)) * sp;                          // E  (EE/EH)
      vis[12] = Math.min(1, vOpen * Math.max(0, (pMid - 0.22) * 1.4) * (1 - pLo)) * sp;              // ih (IH)
      vis[13] = Math.min(1, vOpen * Math.max(0, (pLo - 0.36) * 2.1) * (1 - pHi)) * sp;               // oh (OH)
      vis[14] = Math.min(1, vOpen * Math.max(0, (pLo - 0.44) * 2.6 + Math.max(0, c1) * 0.35)) * sp;  // ou (OO/W)
    }

    this.port.postMessage({ type: 'vis', rms, vis: Array.from(vis), sleeping: false, calN: this.calN, gate: this.gate });
  }

  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch || !ch.length) return true;
    const len = ch.length;

    // Ultra-cheap RMS voice-activity gate (~10 ns)
    let sum2 = 0;
    for (let i = 0; i < len; i++) {
      const s = ch[i];
      sum2 += s * s;
      this.ring[this.wpos] = s;
      this.wpos = (this.wpos + 1) & (N - 1);
    }
    const qRms = Math.sqrt(sum2 / len);

    if (qRms * 2.4 > Math.max(0.006, this.gate * 0.8) || this.calActive >= 0 || this.calAwake) {   // #897 wake on the gate (a soft FFFF stayed under the old fixed 0.008)
      this.quietSamples = 0;
      this.sleeping = false;
    } else {
      this.quietSamples += len;
      if (this.quietSamples > this.sleepLimit) {
        if (!this.sleeping) {
          this.sleeping = true;
          this.prevRms = 0;
          this.plosiveT = 0;
          this.port.postMessage({ type: 'vis', rms: 0, vis: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], sleeping: true, calN: 0, gate: this.gate });
        }
        return true;   // 0% FFT/MFCC CPU while silent!
      }
    }

    this.sinceHop += len;
    if (this.sinceHop >= this.hop) {
      this.sinceHop = 0;
      this._analyze();
    }
    return true;
  }
}

registerProcessor('vire-lipsync', VireLipSyncProcessor);
