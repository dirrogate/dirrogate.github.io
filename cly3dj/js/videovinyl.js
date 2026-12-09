// VideoVinyl (CLAUDE.md #177): an MP3 record plus a video file named exactly like the track's Rekordbox title
// (including the _a / _b suffix), e.g. "Ray of Light_a.mp4". The MP3 plays as before (audio, grooves, BPM,
// label); the video follows the record's playhead. On the LED wall's DECKS mode both decks' videos are added
// together by the channel faders and crossfader, like the audio.
// Browsers can't play video backwards or change speed as fast as a scratch, so while the record is stopped,
// scratched or reversed the video jumps to the matching frame ~12 times a second (encode with a keyframe every
// few frames so those jumps are quick).
import * as THREE from 'three';

export const VIDEO_EXT = /\.(mp4|m4v|webm|mov)$/i;
export const vvKey = s => (s || '').trim().toLowerCase();
export const baseName = p => p.split('/').pop().replace(/\.[^.]+$/, '');

// #967 the clip printed on the record's label: each new frame is centre-cropped to a square into `lab` (one small
// canvas texture), and while the record plays forward the last ~3 s of frames are kept small, so a scratch or a
// back-cue shows the right frame at once (a browser video can't play backwards); a jump further back seeks.
const LAB = 360, RING = 72, RSZ = 192;   // #971 label picture 360 x 360 (was 256)
function cropTo(g, src, w, h, S) { const m = Math.min(w, h); if (m > 0) g.drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, S, S); }
export class DeckVideo {
  constructor() {
    this.v = null; this.key = null; this.tex = null; this.url = null; this.lastSeek = 0; this.prevRate = 0;
    this.lab = document.createElement('canvas'); this.lab.width = this.lab.height = LAB; this.lg = this.lab.getContext('2d');
    this.labTex = new THREE.CanvasTexture(this.lab); this.labTex.colorSpace = THREE.SRGBColorSpace; this.labTex.anisotropy = 4;
    this.has = false; this.ring = []; this.ri = 0; this.newF = false; this.newT = 0; this.shownT = -1; this.lastCT = -1;
  }
  open(key, src) {   // src: URL string, or a File/Blob
    this.close();
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    if (typeof src === 'string') v.src = src; else { this.url = URL.createObjectURL(src); v.src = this.url; }
    this.v = v; this.key = key;
    this.tex = new THREE.VideoTexture(v); this.tex.colorSpace = THREE.SRGBColorSpace;
    for (const e of this.ring) e.t = -1;
    this.newF = false; this.shownT = -1; this.lastCT = -1;
    if (v.requestVideoFrameCallback) { const cb = (_, md) => { if (this.v !== v) return; this.newF = true; this.newT = md.mediaTime; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
    v.addEventListener('seeked', () => { if (this.v === v) { this.newF = true; this.newT = v.currentTime; } });
  }
  close() {
    const v = this.v; this.v = null; this.key = null; this.has = false;   // the label canvas keeps the last picture for the fade-out
    if (this.tex) { this.tex.dispose(); this.tex = null; }
    if (v) { v.pause(); v.removeAttribute('src'); v.load(); }
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
  }
  _show(src, w, h, t) { cropTo(this.lg, src, w, h, LAB); this.labTex.needsUpdate = true; this.has = true; this.shownT = t; }
  _keep(t) {   // a small copy of the frame on the label, for scratching back
    let e = this.ring[this.ri];
    if (!e) { const c = document.createElement('canvas'); c.width = c.height = RSZ; e = this.ring[this.ri] = { c, g: c.getContext('2d'), t: -1 }; }
    e.g.drawImage(this.lab, 0, 0, RSZ, RSZ); e.t = t; this.ri = (this.ri + 1) % RING;
  }
  // pos: where the clip should be (s); rate: the record's speed (1 = normal, negative = backwards); hold: stay on pos
  follow(pos, rate, hold = false, now = performance.now()) {
    const v = this.v; if (!v || v.readyState < 1) return;
    pos = Math.max(0, pos);
    const steady = !hold && rate > 0.25 && rate < 4 && Math.abs(rate - this.prevRate) < 0.08;
    this.prevRate = rate;
    if (steady) {
      if (Math.abs(v.playbackRate - rate) > 0.004) v.playbackRate = rate;
      if (v.paused) v.play().catch(() => {});
      if (!v.seeking && Math.abs(v.currentTime - pos) > 0.15) v.currentTime = pos;   // drifted: jump back in step
    } else {
      if (!v.paused) v.pause();
      if (!v.seeking && now - this.lastSeek > 80 && Math.abs(v.currentTime - pos) > 0.02) { v.currentTime = pos; this.lastSeek = now; }
    }
    if (!v.requestVideoFrameCallback && v.currentTime !== this.lastCT) { this.lastCT = v.currentTime; this.newF = true; this.newT = v.currentTime; }
    if (steady) {
      if (this.newF && v.readyState >= 2) { this.newF = false; this._show(v, v.videoWidth, v.videoHeight, this.newT); this._keep(this.newT); }
      return;
    }
    let best = null, bd = 1e9;   // scratching / held / backwards: the nearest kept frame
    for (const e of this.ring) if (e && e.t >= 0) { const dd = Math.abs(e.t - pos); if (dd < bd) { bd = dd; best = e; } }
    if (best && bd < 0.05) { this.newF = false; if (best.t !== this.shownT) this._show(best.c, RSZ, RSZ, best.t); }
    else if (this.newF && v.readyState >= 2 && !v.seeking) { this.newF = false; this._show(v, v.videoWidth, v.videoHeight, v.currentTime); }
  }
}

// constant-power crossfader and squared channel faders, exactly as audio.js
export function deckGains(mix) {
  const a = (mix.xfader + 1) / 2 * Math.PI / 2;
  const xa = Math.min(1, Math.cos(a) * Math.SQRT2), xb = Math.min(1, Math.sin(a) * Math.SQRT2);
  return [mix['A.fader'] ** 2 * xa, mix['B.fader'] ** 2 * xb];
}
