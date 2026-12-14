// #1006 Constant 24 fps recorder for the vlog. MediaRecorder (Chrome on Android) writes a fragmented MP4 / WebM with
// variable frame timing and no proper duration in the header, so phone galleries and Instagram showed a 3 minute take
// as about 15 seconds. This one encodes the output canvas with WebCodecs (hardware H.264), every frame stamped exactly
// n / 24 s (a slow frame is repeated, so the length always matches real time), voice + music as AAC, and writes a normal
// (non-fragmented) MP4 with mp4-muxer: duration and frame rate in the header.
// The muxer's output goes to the take's folder in the phone's private storage as small numbered pieces while recording
// (nothing piles up in RAM); assemble() puts them together into the finished file.
import { Muxer, StreamTarget } from '../vendor/mp4muxer/mp4-muxer.mjs';

export const CFR_FPS = 24;
const FRAME_US = 1e6 / CFR_FPS;

export function cfrSupported() {
  return typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

async function pickVideo(W, H, bitrate) {
  for (const [codec, hwa] of [
    ['avc1.4d0028', 'prefer-hardware'], ['avc1.640028', 'prefer-hardware'], ['avc1.42e028', 'prefer-hardware'],
    ['avc1.4d0028', 'no-preference'], ['avc1.42e028', 'no-preference'],
  ]) {
    const cfg = { codec, width: W, height: H, bitrate, framerate: CFR_FPS, hardwareAcceleration: hwa, bitrateMode: 'variable', avc: { format: 'avc' } };
    try { const s = await VideoEncoder.isConfigSupported(cfg); if (s && s.supported) return cfg; } catch {}
  }
  return null;
}
async function pickAudio(rate, ch, needProc = true) {
  if (typeof AudioEncoder === 'undefined' || (needProc && typeof MediaStreamTrackProcessor === 'undefined')) return null;
  for (const [mp4Codec, codec, bitrate] of [['aac', 'mp4a.40.2', 160000], ['opus', 'opus', 160000]]) {
    const cfg = { codec, sampleRate: rate, numberOfChannels: ch, bitrate };
    try { const s = await AudioEncoder.isConfigSupported(cfg); if (s && s.supported) return { mp4Codec, cfg }; } catch {}
  }
  return null;
}

export class CfrRecorder {
  // dir: the take's OPFS directory handle; audioTrack: the recording mix (voice + music) or null
  // audioNode + audioCtx (#1017): the sound is tapped straight from the Web Audio graph by an AudioWorklet (no drops);
  // audioTrack is only the fallback.
  async start({ canvas, audioTrack, audioNode = null, audioCtx = null, dir, bitrate = 6_000_000, sampleRate = 48000, onError = () => {} }) {
    const W = canvas.width & ~1, H = canvas.height & ~1;
    const vCfg = await pickVideo(W, H, bitrate);
    if (!vCfg) return false;
    let tapOk = false;
    if (audioNode && audioCtx && typeof AudioData !== 'undefined') {
      try { await audioCtx.audioWorklet.addModule(new URL('./rectap-worklet.js', import.meta.url)); tapOk = true; } catch (e) { console.warn('rec tap', e); }
    }
    const aSet = !tapOk && audioTrack && audioTrack.getSettings ? audioTrack.getSettings() : {};
    const rate = tapOk ? audioCtx.sampleRate : (aSet.sampleRate || sampleRate), ch = tapOk ? 2 : Math.min(2, aSet.channelCount || 2);
    const aPick = (tapOk || audioTrack) ? await pickAudio(rate, ch, !tapOk) : null;

    this.canvas = canvas; this.dir = dir; this.W = W; this.H = H; this.onError = onError;
    this.seq = 0; this.bytes = 0; this.write = Promise.resolve(); this.failed = false;
    const target = new StreamTarget({
      chunked: true, chunkSize: 2 * 1024 * 1024,
      onData: (data, position) => {
        const n = this.seq++, copy = data.slice();
        this.bytes += copy.byteLength;
        this.write = this.write.then(async () => {
          try {
            const w = await (await dir.getFileHandle(`w${String(n).padStart(6, '0')}_${position}`, { create: true })).createWritable();
            await w.write(copy); await w.close();
          } catch (e) { this.failed = true; onError('Storage write failed: ' + e.message); }
        });
      }
    });
    this.muxer = new Muxer({
      target,
      video: { codec: 'avc', width: W, height: H, frameRate: CFR_FPS },
      ...(aPick ? { audio: { codec: aPick.mp4Codec, numberOfChannels: ch, sampleRate: rate } } : {}),
      fastStart: false,
      firstTimestampBehavior: 'offset'
    });
    this.ve = new VideoEncoder({
      output: (chunk, meta) => { try { this.muxer.addVideoChunk(chunk, meta); } catch {} },
      error: e => onError('Video encoder: ' + e.message)
    });
    this.ve.configure(vCfg);

    this.t0 = performance.now(); this.frames = 0; this.on = true;
    this.ae = null; this.aStop = false;
    if (aPick) {
      try {
        const ae = new AudioEncoder({ output: (c, m) => { try { this.muxer.addAudioChunk(c, m); } catch {} }, error: e => { console.warn('vlog audio enc', e); onError('Sound encoder: ' + e.message); } });
        ae.configure(aPick.cfg);
        this.ae = ae;
        if (tapOk) {
          // every sample, stamped by its count: continuous sound, starting with the first video frame
          const tap = this.tap = new AudioWorkletNode(audioCtx, 'vlog-rectap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: 'explicit' });
          this.tapSink = audioCtx.createGain(); this.tapSink.gain.value = 0;
          audioNode.connect(tap); tap.connect(this.tapSink).connect(audioCtx.destination);
          this.tapNode = audioNode;
          let samples = 0;
          tap.port.onmessage = e => {
            if (this.aStop || !this.ae || this.ae.state !== 'configured') return;
            const { L, R } = e.data, n = L.length;
            const buf = new Float32Array(n * 2); buf.set(L, 0); buf.set(R, n);
            try {
              const ad = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(samples / rate * 1e6), data: buf });
              this.ae.encode(ad); ad.close();
            } catch (err) { console.warn('rec tap encode', err); }
            samples += n; this.aSamples = samples; this.aRate = rate;
          };
        } else {
        const reader = this.reader = new MediaStreamTrackProcessor({ track: audioTrack }).readable.getReader();
        let first = null, offUs = 0;
        (async () => {
          for (;;) {
            let r; try { r = await reader.read(); } catch { break; }
            if (r.done) break;
            const a = r.value;
            if (this.aStop || !this.ae || this.ae.state !== 'configured') { a.close(); if (this.aStop) break; continue; }
            if (first == null) { first = a.timestamp; offUs = Math.max(0, Math.round((performance.now() - this.t0) * 1000) - Math.round((a.numberOfFrames / a.sampleRate) * 1e6)); }
            try {
              const planar = a.format && a.format.endsWith('-planar');
              const pb = a.allocationSize({ planeIndex: 0 });
              const buf = new ArrayBuffer(pb * (planar ? a.numberOfChannels : 1));
              if (planar) for (let p = 0; p < a.numberOfChannels; p++) a.copyTo(new Uint8Array(buf, p * pb, pb), { planeIndex: p });
              else a.copyTo(buf, { planeIndex: 0 });
              const ad = new AudioData({ format: a.format, sampleRate: a.sampleRate, numberOfFrames: a.numberOfFrames, numberOfChannels: a.numberOfChannels, timestamp: offUs + (a.timestamp - first), data: buf });
              this.ae.encode(ad); ad.close();
            } catch {}
            a.close();
          }
        })();
        }
      } catch (e) { console.warn('vlog audio setup', e); this.ae = null; }
    }
    this.tick(performance.now());
    return { audio: !!this.ae, codec: vCfg.codec };
  }

  // Call once per drawn frame, after the canvas is finished. Encodes every 1/24 s slot that has come due since the last
  // call, all from the current picture (a slow frame on the phone = the picture held, never a shorter video).
  tick(now) {
    if (!this.on || !this.ve || this.ve.state !== 'configured') return;
    const due = Math.floor((now - this.t0) / (1000 / CFR_FPS)) + 1;
    if (due - this.frames > 12) this.frames = due - 1;   // a long stall (app paused): skip ahead, the held gap stays in the timeline
    let n = 0;
    while (this.frames < due && n < 6) {
      const ts = Math.round(this.frames * FRAME_US);
      if (this.ve.encodeQueueSize <= 8) {
        const vf = new VideoFrame(this.canvas, { timestamp: ts, duration: Math.round(FRAME_US) });
        try { this.ve.encode(vf, { keyFrame: this.frames % (CFR_FPS * 2) === 0 }); } catch (e) { this.onError('Encode: ' + e.message); }
        vf.close();
      }
      this.frames++; n++;
    }
  }

  get secs() { return this.on ? (performance.now() - this.t0) / 1000 : 0; }

  async stop() {
    if (!this.on) return;
    this.on = false;
    // #1017 let the tapped sound catch up with the last video frame (queued blocks), up to 1.2 s, so the take ends together
    if (this.tap) {
      const vSecs = this.frames / CFR_FPS, t = performance.now();
      while ((this.aSamples || 0) / (this.aRate || 48000) < vSecs && performance.now() - t < 1200) await new Promise(r => setTimeout(r, 30));
    }
    this.aStop = true;
    try { if (this.reader) this.reader.cancel().catch(() => {}); } catch {}
    try { if (this.tap) { this.tap.port.postMessage('stop'); this.tapNode.disconnect(this.tap); this.tap.disconnect(); this.tapSink.disconnect(); } } catch {}
    try { await this.ve.flush(); } catch {}
    try { if (this.ae && this.ae.state === 'configured') await this.ae.flush(); } catch {}
    try { this.ve.close(); } catch {}
    try { if (this.ae) this.ae.close(); } catch {}
    this.muxer.finalize();
    await this.write;
  }
}

// Put a finished take's pieces together (in order, each at its own byte position) into one MP4 in the same folder.
export async function assembleTake(dir) {
  const parts = [];
  for await (const [n, h] of dir.entries()) {
    const m = h.kind === 'file' && /^w(\d+)_(\d+)$/.exec(n);
    if (m) parts.push([+m[1], +m[2], h]);
  }
  if (!parts.length) return null;
  parts.sort((x, y) => x[0] - y[0]);
  const out = await dir.getFileHandle('take.mp4', { create: true });
  const w = await out.createWritable();
  for (const [, pos, h] of parts) await w.write({ type: 'write', position: pos, data: await h.getFile() });
  await w.close();
  return out.getFile();
}
