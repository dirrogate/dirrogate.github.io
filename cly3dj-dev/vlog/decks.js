// Local phone MP3 vinyl deck manager (*_vlogvinyl.mp3) with ID3 art + OPFS persistence
// Plays directly into the shared AudioContext so music mixes cleanly into the recorded MP4!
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

export class VlogDecks {
  constructor(onUpdate = () => {}) {
    this.onUpdate = onUpdate;
    this.tracks = [];          // [{ name, title, artist, url, artUrl, img, file }]
    this.selected = 0;         // selected vinyl sleeve index
    this.decks = [
      { idx: 0, track: null, el: null, src: null, gain: null, playing: false },
      { idx: 1, track: null, el: null, src: null, gain: null, playing: false },
    ];
    this.audioCtx = null;
    this.masterGain = null;
    this.analyser = null;
    this.buf = null;
    this.xfade = 0.5;          // 0 = A, 1 = B
    this.volume = 0.72;
    this.powerOn = true;
    this.motorRate = 0;        // live platter & audio speed (0..1) for authentic spin-up / wind-down
    this.targetRate = 0;
    this.coastTau = 0.18;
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

    for (const d of this.decks) {
      d.el = Object.assign(document.createElement('audio'), { loop: true, crossOrigin: 'anonymous', preload: 'auto' });
      d.el.preservesPitch = false;
      if ('mozPreservesPitch' in d.el) d.el.mozPreservesPitch = false;
      if ('webkitPreservesPitch' in d.el) d.el.webkitPreservesPitch = false;
      d.src = audioCtx.createMediaElementSource(d.el);
      d.gain = audioCtx.createGain();
      d.src.connect(d.gain).connect(this.masterGain);
    }
    this._applyGains();
  }

  _applyGains() {
    if (!this.masterGain) return;
    this.masterGain.gain.value = this.volume;
    if (this.decks[0].gain) this.decks[0].gain.gain.value = 1.0;
    if (this.decks[1].gain) this.decks[1].gain.gain.value = 0.0;
  }

  setVolume(v) { this.volume = Math.max(0, Math.min(1, v)); this._applyGains(); }

  playDeck(deckIdx = 0) {
    const d = this.decks[deckIdx];
    if (!d || !d.track || !d.el || !this.powerOn) return false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
    this.motorRate = Math.max(this.motorRate, 0.35);
    this.targetRate = 1.0;
    this.coastTau = 0.12;
    d.el.playbackRate = this.motorRate;
    d.el.play().catch(() => {});
    d.playing = true;
    this.onUpdate();
    return true;
  }

  stopDeck(slowCoast = false) {
    const d = this.decks[0];
    this.targetRate = 0;
    this.coastTau = slowCoast ? 1.10 : 0.16;   // slow Technics power-off coast (~2.6s) vs quick brake (~0.45s)
    if (d) d.playing = false;
    this.onUpdate();
  }

  togglePower() {
    this.powerOn = !this.powerOn;
    if (!this.powerOn && (this.decks[0].playing || this.motorRate > 0.05)) {
      this.stopDeck(true);   // authentic power-off pitch wind-down!
    }
    this.onUpdate();
    return this.powerOn;
  }

  stepPhysics(dt) {
    const d = this.decks[0];
    const k = 1 - Math.exp(-dt / Math.max(0.05, this.coastTau));
    this.motorRate += (this.targetRate - this.motorRate) * k;
    if (this.targetRate === 0 && this.motorRate < 0.085) {
      this.motorRate = 0;
      if (d && d.el && !d.el.paused) {
        d.el.pause();
        d.el.playbackRate = 1.0;
      }
    } else if (d && d.el && !d.el.paused) {
      d.el.playbackRate = Math.max(0.08, Math.min(1.5, this.motorRate));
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
    // If user selected a folder/batch containing *_vlogvinyl.mp3, prioritize those!
    const suffixed = arr.filter(f => /_vlogvinyl\.mp3$/i.test(f.name));
    if (suffixed.length > 0) arr = suffixed;
    arr = arr.slice(0, MAX_VINYLS);
    if (!arr.length) return 0;

    // If restoring from OPFS (saveToOpfs=false), start fresh; if user picks from +MP3 (saveToOpfs=true),
    // APPEND onto existing tracks up to MAX_VINYLS (4) so picking 1 file at a time fills all 4 rack slots!
    if (!saveToOpfs) {
      for (const t of this.tracks) {
        if (t.url) URL.revokeObjectURL(t.url);
        if (t.artUrl) URL.revokeObjectURL(t.artUrl);
      }
      this.tracks = [];
    }

    const dir = saveToOpfs ? await this._opfsDir() : null;
    let addedCount = 0;

    for (const file of arr) {
      // Skip duplicate filename already in rack
      const existIdx = this.tracks.findIndex(t => t.name === file.name);
      if (existIdx >= 0) {
        this.selected = existIdx;
        continue;
      }
      // If rack is already full (4 records), evict the oldest track & remove from OPFS
      while (this.tracks.length >= MAX_VINYLS) {
        const old = this.tracks.shift();
        if (old.url) URL.revokeObjectURL(old.url);
        if (old.artUrl) URL.revokeObjectURL(old.artUrl);
        if (dir) { try { await dir.removeEntry(old.name); } catch {} }
      }
      const ab = await file.arrayBuffer();
      let tag = {};
      try { tag = readID3(ab) || {}; } catch {}
      const pic = await loadImageFromBlob(tag.picture);
      const backPic = await loadImageFromBlob(tag.back);
      const cleanName = file.name.replace(/_vlogvinyl\.mp3$/i, '').replace(/\.mp3$/i, '');
      this.tracks.push({
        name: file.name,
        title: (tag.title || cleanName).trim(),
        artist: (tag.artist || '').trim(),
        bpm: Number(tag.bpm) || 0,
        url: URL.createObjectURL(file),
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
    d.track = t;
    if (d.el) {
      d.el.pause();
      d.el.src = t.url;
      d.el.currentTime = 0;
    }
    d.playing = false;
    this.onUpdate();
    return t;
  }

  async togglePlay(deckIdx = 0) {
    const d = this.decks[deckIdx];
    if (!d || !d.track || !d.el) return false;
    if (d.playing) {
      this.stopDeck(false);
    } else {
      if (!this.powerOn) return false;
      this.playDeck(deckIdx);
    }
    return d.playing;
  }
}
