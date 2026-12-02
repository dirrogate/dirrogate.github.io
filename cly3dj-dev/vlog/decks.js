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
    if (!d || !d.track || !d.el) return false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') this.audioCtx.resume();
    d.el.play().catch(() => {});
    d.playing = true;
    this.onUpdate();
    return true;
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

    // Clear old URLs
    for (const t of this.tracks) {
      if (t.url) URL.revokeObjectURL(t.url);
      if (t.artUrl) URL.revokeObjectURL(t.artUrl);
    }
    this.tracks = [];

    const dir = saveToOpfs ? await this._opfsDir() : null;
    if (dir) {
      try {
        for await (const [name] of dir.entries()) await dir.removeEntry(name);
      } catch {}
    }

    for (const file of arr) {
      const ab = await file.arrayBuffer();
      let tag = {};
      try { tag = readID3(ab) || {}; } catch {}
      const pic = await loadImageFromBlob(tag.picture);
      const cleanName = file.name.replace(/_vlogvinyl\.mp3$/i, '').replace(/\.mp3$/i, '');
      this.tracks.push({
        name: file.name,
        title: (tag.title || cleanName).trim(),
        artist: (tag.artist || '').trim(),
        url: URL.createObjectURL(file),
        artUrl: pic ? pic.url : null,
        img: pic ? pic.img : null,
      });
      if (dir) {
        try {
          const fh = await dir.getFileHandle(file.name, { create: true });
          const w = await fh.createWritable();
          await w.write(ab);
          await w.close();
        } catch {}
      }
    }
    this.selected = 0;
    this.onUpdate();
    return this.tracks.length;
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

  async togglePlay(deckIdx) {
    const d = this.decks[deckIdx];
    if (!d || !d.track || !d.el) return false;
    if (this.audioCtx && this.audioCtx.state === 'suspended') await this.audioCtx.resume();
    if (d.playing) {
      d.el.pause();
      d.playing = false;
    } else {
      try { await d.el.play(); d.playing = true; } catch { d.playing = false; }
    }
    this.onUpdate();
    return d.playing;
  }
}
