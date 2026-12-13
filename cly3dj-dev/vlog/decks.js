// Local phone MP3 vinyl deck manager (*_vlogvinyl.mp3) with ID3 art + OPFS persistence
// Uses WebAudio AudioBufferSourceNode for 100% authentic analog varispeed (1.0 -> 0.01 deep vinyl power-off wind-down!)
// and instant glitch-free cartridge needle-drop seeking, mixed straight into the recorded MP4!
import { readID3 } from '../js/id3.js';

const OPFS_DIR = 'vlog-vinyls';
const MAX_VINYLS = 4;

function loadImageFromBlob(blob) {
  return new Promise(resolve => {
    if (!blob) return resolve(null);
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

// #1003 just the ID3v2 tag at the head of an MP3 (10-byte header + syncsafe size, + 10 if a footer), not the whole file
async function tagBytes(file) {
  const h = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  if (h[0] !== 0x49 || h[1] !== 0x44 || h[2] !== 0x33) return new ArrayBuffer(0);
  const size = ((h[6] & 0x7f) << 21) | ((h[7] & 0x7f) << 14) | ((h[8] & 0x7f) << 7) | (h[9] & 0x7f);
  return file.slice(0, 10 + size + ((h[5] & 0x10) ? 10 : 0)).arrayBuffer();
}

function fmtMMSS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class VlogDecks {
  constructor(onUpdate = () => {}) {
    this.onUpdate = onUpdate;
    this.tracks = [];          // [{ name, title, artist, bpm, ab, audioBuffer, artUrl, img, backImg }]
    this.selected = 0;         // selected vinyl sleeve index
    this.decks = [
      { idx: 0, track: null, playing: false },
      { idx: 1, track: null, playing: false },
    ];
    this.audioCtx = null;
    this.masterGain = null;
    this.analyser = null;
    this.buf = null;
    this.source = null;        // active AudioBufferSourceNode
    this.volume = 0.72;
    this.powerOn = true;
    this.motorRate = 0;        // live platter & audio speed (0..1) for authentic spin-up / wind-down
    this.targetRate = 0;
    this.coastTau = 0.18;
    this.position = 0;         // current track playhead in seconds
    this.duration = 0;
  }

  attachAudio(audioCtx, recDest) {
    if (this.audioCtx) return;
    this.audioCtx = audioCtx;
    this.masterGain = audioCtx.createGain();
    this.masterGain.gain.value = this.volume;

    this.analyser = audioCtx.createAnalyser();
    this.analyser.fftSize = 128;
    this.buf = new Uint8Array(this.analyser.fftSize);

    this.masterGain.connect(this.analyser);
    this.masterGain.connect(audioCtx.destination);   // hear music on phone
    if (recDest) this.masterGain.connect(recDest);   // mix music straight into recorded MP4!
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain) this.masterGain.gain.setTargetAtTime(this.volume, this.audioCtx.currentTime, 0.015);   // #962 glide, no zipper clicks
  }

  _stopSource() {
    if (this.source) {
      try { this.source.stop(); } catch {}
      try { this.source.disconnect(); } catch {}
      this.source = null;
    }
  }

  async _ensureDecoded(track) {
    if (!track) return null;
    if (track.audioBuffer) return track.audioBuffer;
    if (!this.audioCtx) return null;
    try {
      // #1003 restored vinyls keep only their File; the full MP3 is read on first use, not at start-up
      if (!track.ab && track.file) track.ab = await track.file.arrayBuffer();
      if (!track.ab) return null;
      track.audioBuffer = await this.audioCtx.decodeAudioData(track.ab.slice(0));
      return track.audioBuffer;
    } catch (e) {
      console.warn('MP3 decode failed:', e);
      return null;
    }
  }

  _startSourceAt(posSec, rate) {
    const d = this.decks[0];
    if (!d || !d.track || !d.track.audioBuffer || !this.audioCtx || !this.masterGain) return false;
    this._stopSource();
    const buf = d.track.audioBuffer;
    this.duration = buf.duration || 1;
    this.position = ((posSec % this.duration) + this.duration) % this.duration;

    const src = this.audioCtx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = Math.max(0.01, rate);
    src.connect(this.masterGain);
    src.start(0, this.position);
    this.source = src;
    return true;
  }

  async playDeck(deckIdx = 0) {
    const d = this.decks[deckIdx];
    if (!d || !d.track || !this.powerOn) return false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') await this.audioCtx.resume();
    const buf = await this._ensureDecoded(d.track);
    if (!buf) return false;
    this.duration = buf.duration || 1;
    this.motorRate = Math.max(this.motorRate, 0.22);
    this.targetRate = 1.0;
    this.coastTau = 0.14;
    if (!this.source) this._startSourceAt(this.position, this.motorRate);
    d.playing = true;
    this.onUpdate();
    return true;
  }

  stopDeck(slowCoast = false) {
    const d = this.decks[0];
    this.targetRate = 0;
    // Authentic Technics 1210 power-off coast (~3.4s deep analog pitch wind-down!) vs quick brake (~0.5s)
    this.coastTau = slowCoast ? 1.25 : 0.18;
    if (d) d.playing = false;
    this.onUpdate();
  }

  togglePower() {
    this.powerOn = !this.powerOn;
    if (!this.powerOn && (this.decks[0].playing || this.motorRate > 0.02)) {
      this.stopDeck(true);   // authentic slow Technics power-off pitch wind-down!
    }
    this.onUpdate();
    return this.powerOn;
  }

  getProgress() {
    if (!this.duration || this.duration <= 0) return 0;
    return Math.max(0, Math.min(1, this.position / this.duration));
  }

  getTimeLabel(frac = null) {
    const dur = this.duration || 0;
    const pos = frac !== null ? frac * dur : this.position;
    return `${fmtMMSS(pos)} / ${fmtMMSS(dur)}`;
  }

  seekProgress(frac) {
    const d = this.decks[0];
    if (!d || !d.track || !this.duration) return;
    const f = Math.max(0, Math.min(0.99, frac));
    this.position = f * this.duration;
    if (this.source || d.playing) {
      this._startSourceAt(this.position, Math.max(0.02, this.motorRate || 1.0));
    }
  }

  stepPhysics(dt) {
    const k = 1 - Math.exp(-dt / Math.max(0.05, this.coastTau));
    this.motorRate += (this.targetRate - this.motorRate) * k;

    if (this.source && this.duration > 0) {
      this.position = (this.position + dt * this.motorRate) % this.duration;
    }

    if (this.targetRate === 0 && this.motorRate < 0.015) {
      this.motorRate = 0;
      this._stopSource();
    } else if (this.source) {
      // True WebAudio varispeed all the way down to 0.015x (no Chrome <audio> 0.5x mute cliff!)
      this.source.playbackRate.value = Math.max(0.015, Math.min(1.5, this.motorRate));
    }
    return this.motorRate;
  }

  readLevel() {
    if (!this.analyser || !this.buf) return 0;
    this.analyser.getByteTimeDomainData(this.buf);
    let s = 0;
    for (let i = 0; i < this.buf.length; i++) { const v = (this.buf[i] - 128) / 128; s += v * v; }
    return Math.min(1, Math.sqrt(s / this.buf.length) * 3.8);
  }

  async _opfsDir() {
    if (!navigator.storage || !navigator.storage.getDirectory) return null;
    try {
      const root = await navigator.storage.getDirectory();
      return await root.getDirectoryHandle(OPFS_DIR, { create: true });
    } catch { return null; }
  }

  async restoreCached() {
    const dir = await this._opfsDir();
    if (!dir) return 0;
    const files = [];
    try {
      for await (const [name, handle] of dir.entries()) {
        if (handle.kind === 'file' && /\.mp3$/i.test(name)) files.push(await handle.getFile());
      }
    } catch {}
    if (!files.length) return 0;
    await this.addFiles(files, false);
    return this.tracks.length;
  }

  async addFiles(fileList, saveToOpfs = true) {
    let arr = [...fileList].filter(f => /\.mp3$/i.test(f.name) || /audio\/mpeg/i.test(f.type));
    const suffixed = arr.filter(f => /_vlogvinyl\.mp3$/i.test(f.name));
    if (suffixed.length > 0) arr = suffixed;
    arr = arr.slice(0, MAX_VINYLS);
    if (!arr.length) return 0;

    if (!saveToOpfs) {
      for (const t of this.tracks) {
        if (t.artUrl) URL.revokeObjectURL(t.artUrl);
      }
      this.tracks = [];
    }

    const dir = saveToOpfs ? await this._opfsDir() : null;
    let addedCount = 0;

    for (const file of arr) {
      const existIdx = this.tracks.findIndex(t => t.name === file.name);
      if (existIdx >= 0) {
        this.selected = existIdx;
        continue;
      }
      while (this.tracks.length >= MAX_VINYLS) {
        const old = this.tracks.shift();
        if (old.artUrl) URL.revokeObjectURL(old.artUrl);
        if (dir) { try { await dir.removeEntry(old.name); } catch {} }
      }
      // #1003 a cached vinyl (saveToOpfs false) reads only its ID3 tag (title, BPM, covers) now; the audio waits for loadToDeck
      const ab = saveToOpfs ? await file.arrayBuffer() : null;
      let tag = {};
      try { tag = readID3(ab || await tagBytes(file)) || {}; } catch {}
      const pic = await loadImageFromBlob(tag.picture);
      const backPic = await loadImageFromBlob(tag.back);
      const cleanName = file.name.replace(/_vlogvinyl\.mp3$/i, '').replace(/\.mp3$/i, '');
      this.tracks.push({
        name: file.name,
        title: (tag.title || cleanName).trim(),
        artist: (tag.artist || '').trim(),
        bpm: Number(tag.bpm) || 0,
        ab,
        file,
        audioBuffer: null,
        artUrl: pic ? pic.url : null,
        img: pic ? pic.img : null,
        backImg: backPic ? backPic.img : null,
      });
      addedCount++;
      this.selected = this.tracks.length - 1;
      if (dir) {
        try {
          const fh = await dir.getFileHandle(file.name, { create: true });
          const w = await fh.createWritable();
          await w.write(ab);
          await w.close();
        } catch {}
      }
    }
    if (!saveToOpfs) this.selected = 0;
    this.onUpdate();
    return saveToOpfs ? addedCount : this.tracks.length;
  }

  loadToDeck(deckIdx, trackIdx = this.selected) {
    const d = this.decks[deckIdx];
    const t = this.tracks[trackIdx];
    if (!d || !t) return null;
    this._stopSource();
    this.motorRate = 0;
    this.targetRate = 0;
    this.position = 0;
    this.duration = t.audioBuffer ? t.audioBuffer.duration : 0;
    d.track = t;
    d.playing = false;
    // Start decoding MP3 in background immediately during the 2-second vinyl fly-in animation!
    this._ensureDecoded(t).then(buf => { if (buf && d.track === t) this.duration = buf.duration; });
    this.onUpdate();
    return t;
  }

  async togglePlay(deckIdx = 0) {
    const d = this.decks[deckIdx];
    if (!d || !d.track) return false;
    if (d.playing) {
      this.stopDeck(false);
    } else {
      if (!this.powerOn) return false;
      await this.playDeck(deckIdx);
    }
    return d.playing;
  }
}
