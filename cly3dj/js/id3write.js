// #925 Write (or replace) the BPM (TBPM) in an MP3's ID3v2 tag. Shared by the app (headset songs in OPFS) and the
// test server (PC songs on disk). Returns a new Uint8Array of the whole file, or throws with a plain reason.
// Keeps every other frame as it is. ID3v2.3 / 2.4: the frames are rebuilt with the new TBPM, in the old tag's
// space when it fits (padding absorbs it, so the audio never moves), else the tag grows with 2 KB of padding.
// No tag: a new ID3v2.3 tag with just TBPM goes in front. ID3v2.2 (very old) and 2.4 footers are refused.
const ss = (b, o) => ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);
const be = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
const putSS = (b, o, v) => { b[o] = (v >>> 21) & 0x7f; b[o + 1] = (v >>> 14) & 0x7f; b[o + 2] = (v >>> 7) & 0x7f; b[o + 3] = v & 0x7f; };
const putBE = (b, o, v) => { b[o] = (v >>> 24) & 0xff; b[o + 1] = (v >>> 16) & 0xff; b[o + 2] = (v >>> 8) & 0xff; b[o + 3] = v & 0xff; };
function unsync(b) { const o = []; for (let i = 0; i < b.length; i++) { o.push(b[i]); if (b[i] === 0xff && b[i + 1] === 0x00) i++; } return Uint8Array.from(o); }

export function bpmText(bpm) {   // whole numbers stay whole, else up to 2 decimals (Rekordbox / Traktor read both)
  const v = Math.round(+bpm * 100) / 100;
  if (!(v >= 40 && v <= 250)) throw new Error('BPM must be between 40 and 250');
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '');
}

export function writeID3Bpm(input, bpm) {
  const file = input instanceof Uint8Array ? input : new Uint8Array(input);
  const txt = bpmText(bpm), body = new Uint8Array(1 + txt.length);
  body[0] = 0; for (let i = 0; i < txt.length; i++) body[i + 1] = txt.charCodeAt(i);
  const hasTag = file.length >= 10 && file[0] === 0x49 && file[1] === 0x44 && file[2] === 0x33;
  if (!hasTag) {   // no tag: new ID3v2.3 tag, TBPM + padding
    const fr = frame('TBPM', body, 3), pad = 2048, out = new Uint8Array(10 + fr.length + pad + file.length);
    out.set([0x49, 0x44, 0x33, 3, 0, 0], 0); putSS(out, 6, fr.length + pad); out.set(fr, 10); out.set(file, 10 + fr.length + pad);
    return out;
  }
  const ver = file[3], flags = file[5];
  if (ver !== 3 && ver !== 4) throw new Error('old ID3v2.' + ver + ' tag (re-save it in a tag editor first)');
  if (flags & 0x10) throw new Error('ID3 tag with a footer (not supported)');
  const size = ss(file, 6), end = 10 + size;
  if (end > file.length) throw new Error('damaged ID3 tag');
  let tag = file.subarray(10, end), newFlags = flags;
  if ((flags & 0x80) && ver === 3) { tag = unsync(tag); newFlags &= ~0x80; }   // whole-tag unsync (2.3): undone, written plain
  let o = 0; const keep = [];
  if (flags & 0x40) { const n = ver === 4 ? ss(tag, 0) : be(tag, 0) + 4; keep.push(tag.subarray(0, n)); o = n; }   // extended header kept
  while (o + 10 <= tag.length) {
    const id = String.fromCharCode(tag[o], tag[o + 1], tag[o + 2], tag[o + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;   // padding
    const fsz = ver === 4 ? ss(tag, o + 4) : be(tag, o + 4);
    if (o + 10 + fsz > tag.length) break;
    if (id !== 'TBPM') keep.push(tag.subarray(o, o + 10 + fsz));
    o += 10 + fsz;
  }
  keep.push(frame('TBPM', body, ver));
  const used = keep.reduce((a, k) => a + k.length, 0), oldLen = end - 10;
  const room = used <= oldLen && !(newFlags !== flags) ? oldLen : used + 2048;   // same size = the audio stays where it is
  const out = new Uint8Array(10 + room + (file.length - end));
  out.set([0x49, 0x44, 0x33, ver, file[4], newFlags], 0); putSS(out, 6, room);
  let p = 10; for (const k of keep) { out.set(k, p); p += k.length; }
  out.set(file.subarray(end), 10 + room);
  return out;
}

function frame(id, body, ver) {
  const f = new Uint8Array(10 + body.length);
  for (let i = 0; i < 4; i++) f[i] = id.charCodeAt(i);
  if (ver === 4) putSS(f, 4, body.length); else putBE(f, 4, body.length);
  f.set(body, 10);
  return f;
}
