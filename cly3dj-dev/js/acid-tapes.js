// #1005 DIRROACID Mk2 factory micro-cassettes (owner, 13 Dec: the 16 Goa tapes of #693 replaced). Original riffs in the
// styles of today's melodic techno, acid / peak techno, big room, trance, Moroder / Italo, French touch and Goa-to-modern.
// Format as #693: each side = a few 16-step bars (12 = triplet bar) chained like a TB-03 TRACK, its own sound and a filter
// curve (cut: offset per chain bar on top of the CUTOFF knob). Steps are SCALE DEGREES of the tape's scale: 'r' rest,
// a number = degree (7 = octave up, -1 = the note below the root), '!' accent, '~' slide (hold into the next note and glide),
// '-' tie, '*' ratchet (two hits in the step), '.' ghost (soft, no accent). Because steps are degrees, KEYSYNC re-renders a tape in the playing record's key: buildTape(def, { tonic, minor })
// puts it on that tonic (nearest octave to the tape's own root) in plain minor or major (owner: switch to the track's key).
// sound.voice: 0 = 303, 1 = SUB (square an octave down), 2 = SUPER (5 detuned saws).
export const SCALES = {
  min: [0, 2, 3, 5, 7, 8, 10], maj: [0, 2, 4, 5, 7, 9, 11], dor: [0, 2, 3, 5, 7, 9, 10],
  phr: [0, 1, 3, 5, 7, 8, 10], hmin: [0, 2, 3, 5, 7, 8, 11],
};
const SCALE_NAME = { min: 'Minor', maj: 'Major', dor: 'Dorian', phr: 'Phrygian', hmin: 'Harm. Minor' };
const PC = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 };
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function degNote(root, sc, d) { const s = SCALES[sc], o = Math.floor(d / 7); return root + s[((d % 7) + 7) % 7] + 12 * o; }
function parseBar(str, root, sc) {
  const out = [];
  for (const t of str.trim().split(/\s+/)) {
    if (t === 'r') { out.push([-1, 0, 0, 0]); continue; }
    if (t === '-') {   // tie: hold the previous note through this step
      const p = out[out.length - 1]; if (!p || p[0] < 0) throw new Error('acid tape: tie after a rest');
      p[2] = 1; out.push([p[0], 0, 0, 0]); continue;
    }
    const m = /^(-?\d+)([!~*.]*)$/.exec(t); if (!m) throw new Error('acid tape step ' + t);
    out.push([degNote(root, sc, +m[1]), m[2].includes('!') ? 1 : 0, m[2].includes('~') ? 1 : 0, (m[2].includes('*') ? 1 : 0) | (m[2].includes('.') ? 2 : 0)]);
  }
  if (out.length !== 16 && out.length !== 12) throw new Error(`acid tape bar has ${out.length} steps: ${str}`);
  return out;
}
// sound: panel values 0..1; dly = delay division 0..7 (1/16, 1/8T, 1/16., 1/8, 1/4T, 1/8., 1/4, 1/4.)
// #1006 fx: { pump 0..1, verb 0..1, ping 0 / 1, lfo 0 / 1 / 2 / 4 / 8 bars } (missing = off)
const snd = (cutoff, reso, envMod, decay, accent, overdrive, dly, delayFeedback, waveform = 0, voice = 0, fx = {}) =>
  ({ cutoff, reso, envMod, decay, accent, overdrive, delayTime: dly / 7, delayFeedback, waveform, voice, tuning: 0.5, pump: fx.pump || 0, reverb: fx.verb || 0, ping: fx.ping || 0, lfoBars: fx.lfo || 0 });
const MELO = { pump: 0.35, verb: 0.38, ping: 1 }, ROOM = { pump: 0.55, verb: 0.3, ping: 1 }, TRANCE = { pump: 0.5, verb: 0.32, ping: 1 }, DRY = { verb: 0.1 };
const UP = [-0.1, -0.02, 0.05, 0.15], WAVE = [-0.06, 0.08, -0.02, 0.14], LOW = [-0.2, -0.1, -0.14, -0.02], OPEN = [-0.25, -0.08, 0.08, 0.25];
const rotate = (motif, n) => Array.from({ length: n }, (_, i) => motif[i % motif.length]);   // a motif run across the bar lines (3, 5, 7 or 15 against 16)
const bars16 = arr => { const out = []; for (let i = 0; i < arr.length; i += 16) out.push(arr.slice(i, i + 16).join(' ')); return out; };
const sh = (str, c) => str.trim().split(/\s+/).map(t => { const m = /^(-?\d+)(.*)$/.exec(t); return m ? (+m[1] + c) + m[2] : t; }).join(' ');
const seq = (roots, bar) => roots.map(c => sh(bar, c));   // one bar per chord root (scale degree), the bar's degrees above it
const gate = (roots, mask, deg) => roots.map(c => [...mask].map((ch, i) => ch === '1' ? `${c + deg}${i % 4 === 0 ? '!' : ''}` : 'r').join(' '));
const bounce = (roots, deg) => roots.map(c => Array.from({ length: 16 }, (_, i) => i % 2 ? `${c + deg}` : `${c}${i % 4 === 0 ? '!' : ''}`).join(' '));
const C4 = [0, 1, 2, 3];
const DEF = [
  // ---- melodic techno (122-127): wide detuned plucks, long delay tails
  { name: 'Neon Monsoon', key: 'A', oct: 1, sc: 'min', bpm: 124, tag: 'MELODIC ARP',
    A: { bars: seq([0, 5, 2, 6], '0! 2 4 0 2! 4 0 2 4! 0 2 4 7! 4 2 0'), chain: C4, sound: snd(0.42, 0.45, 0.45, 0.42, 0.5, 0.08, 5, 0.42, 0, 2, MELO), cut: WAVE },
    B: { bars: seq([0, 5, 2, 6], '0! r 2 r 4! r 2 r 7! r 4 r 2! r 0 r'), chain: C4, sound: snd(0.34, 0.5, 0.35, 0.6, 0.4, 0.05, 6, 0.55, 0, 2, { verb: 0.5, ping: 1, lfo: 4 }), cut: LOW } },
  { name: 'Holo Cathedral', key: 'F', oct: 1, sc: 'min', bpm: 122, tag: 'CINEMATIC',
    A: { bars: seq([0, 5, 3, 4], '7! r 4 r 2 r 0 r -3 r 0 r 2 r 4~ 2'), chain: C4, sound: snd(0.38, 0.4, 0.5, 0.7, 0.45, 0.05, 6, 0.5, 0, 2, MELO), cut: UP },
    B: { bars: seq([0, 5, 3, 4], '7! - - - 4 - - - 2! - - - 0 - - -'), chain: C4, sound: snd(0.3, 0.45, 0.3, 0.8, 0.35, 0.04, 6, 0.6, 0, 2, { verb: 0.6, ping: 1 }), cut: LOW } },
  { name: 'Dorian Undertow', key: 'D', oct: 0, sc: 'dor', bpm: 123, tag: 'ROLLING BASS',
    A: { bars: ['r 0! 0. 7 r 0 0. 0 r 0! 0. 2 r 0 2~ 0', 'r 0! 0. 7 r 0 0. 0 r 0! 3 0. r 4~ 3 2', 'r 0! 0. 7 r 0 0. 0 r 0! 0. 2 r 0 2~ 0*', 'r 5! 5. 12 r 5 5. 5 r 4! 4. 4 r 3~ 2 1*'],
      chain: C4, sound: snd(0.3, 0.55, 0.4, 0.25, 0.5, 0.2, 0, 0.1, 0, 1, { pump: 0.3, verb: 0.15 }), cut: [0, 0.04, 0, 0.1] },
    B: { bars: ['r 0! r 0 r 0 r 7~ r 0! r 0 r 3 r 2~', 'r 0! r 0 r 5 r 4~ r 0! r 0 r 7 r 0'], chain: [0, 1, 0, 1], sound: snd(0.24, 0.6, 0.3, 0.3, 0.45, 0.15, 3, 0.25, 0, 1, { pump: 0.3, verb: 0.25, ping: 1 }), cut: LOW } },
  // ---- acid / peak techno (130-134): the 303 squelch, polymeter lines
  { name: 'Nagrana Lane Acid', key: 'E', oct: 1, sc: 'min', bpm: 132, tag: 'ACID 15/16',
    A: { bars: bars16(rotate(['0!', '0', '7~', '0', '0', '3', '0!', '0', '0~', '5', '0', '0', '10!', '7~', '0'], 64)), chain: C4, sound: snd(0.32, 0.88, 0.8, 0.32, 0.85, 0.55, 3, 0.3, 0, 0, DRY), cut: [-0.12, 0, 0.1, 0.22] },
    B: { bars: bars16(rotate(['0!', 'r', '0', 'r', '7~', '0', 'r', '0', '0!', 'r', '3~', 'r', '0', 'r', 'r'], 64)), chain: C4, sound: snd(0.26, 0.92, 0.7, 0.45, 0.8, 0.4, 5, 0.5, 0, 0, { verb: 0.2, ping: 1 }), cut: LOW } },
  { name: 'Warehouse Pump', key: 'G', oct: 0, sc: 'min', bpm: 130, tag: 'PEAK TECHNO',
    A: { bars: ['r 0 0. 0! r 0 0. 0 r 0 0. 0! r 3~ r 0', 'r 0 0. 0! r 0 r 7 r 0 0. 0! r 5~ 4 3*', 'r 0 r 0! r 0 r 0 r 0 r 0! r 3~ r 0', 'r 7 r 7! r 5 r 5 r 3 r 3! r 2~ 1 0'],
      chain: C4, sound: snd(0.3, 0.85, 0.75, 0.25, 0.8, 0.75, 1, 0.25, 0, 0, { pump: 0.45, verb: 0.1 }), cut: UP },
    B: { bars: ['r 0! r r r 0 r r r 0! r r r 7~ r 0'], chain: [0, 0, 0, 0], sound: snd(0.24, 0.9, 0.6, 0.4, 0.75, 0.6, 1, 0.35, 0, 0, { pump: 0.45, verb: 0.2 }), cut: [-0.22, -0.12, -0.04, 0.06] } },
  { name: 'Seven Rain', key: 'C', oct: 1, sc: 'min', bpm: 134, tag: 'ACID 7/16',
    A: { bars: bars16(rotate(['0!', '0*', '7', '0~', '3.', '0', '5*'], 64)), chain: C4, sound: snd(0.36, 0.84, 0.72, 0.3, 0.8, 0.45, 4, 0.35, 0, 0, DRY), cut: WAVE },
    B: { bars: bars16(rotate(['0!', 'r', '7', 'r', '3~', 'r', 'r'], 64)), chain: C4, sound: snd(0.3, 0.88, 0.6, 0.45, 0.75, 0.35, 6, 0.5, 0, 0, { verb: 0.25, ping: 1 }), cut: LOW } },
  // ---- big room / progressive (126-127)
  { name: 'Skyline Run', key: 'C#', oct: 1, sc: 'maj', bpm: 127, tag: 'BIG ROOM PLUCK',
    A: { bars: seq([5, 3, 0, 4], '0! 2 4 2 0! 2 4 7 4! 2 0 2 4! 7 4 2'), chain: C4, sound: snd(0.5, 0.35, 0.55, 0.3, 0.5, 0.1, 5, 0.38, 0, 2, ROOM), cut: UP },
    B: { bars: seq([5, 3, 0, 4], '0! r r 4 r r 7! r r 4 r r 0! r 2 r'), chain: C4, sound: snd(0.4, 0.4, 0.4, 0.5, 0.4, 0.08, 6, 0.5, 0, 2, { pump: 0.4, verb: 0.45, ping: 1 }), cut: LOW } },
  { name: 'Arena Offbeats', key: 'A', oct: 1, sc: 'min', bpm: 126, tag: 'OFFBEAT STABS',
    A: { bars: [0, 5, 2, 6].map(c => `r r ${c}! r r r ${c + 2} r r r ${c}! r r r ${c + 4} r`), chain: C4, sound: snd(0.44, 0.4, 0.5, 0.22, 0.6, 0.15, 3, 0.3, 0, 2, ROOM), cut: WAVE },
    B: { bars: [0, 5, 2, 6].map(c => `${c}! - - - r r r r ${c + 4} - - - r r r r`), chain: C4, sound: snd(0.34, 0.45, 0.35, 0.6, 0.4, 0.1, 6, 0.55, 0, 2, { pump: 0.4, verb: 0.5, ping: 1 }), cut: LOW } },
  // ---- trance (138)
  { name: 'Gate of Dawn', key: 'E', oct: 1, sc: 'min', bpm: 138, tag: 'TRANCE GATE',
    A: { bars: gate([0, 5, 6, 6], '1101101011011010', 7), chain: C4, sound: snd(0.48, 0.4, 0.35, 0.2, 0.55, 0.1, 1, 0.4, 0, 2, TRANCE), cut: UP },
    B: { bars: [0, 5, 6, 6].map(c => `${c + 7}! - - - - - - - ${c + 4} - - - - - - -`), chain: C4, sound: snd(0.36, 0.45, 0.3, 0.7, 0.4, 0.05, 6, 0.6, 0, 2, { verb: 0.55, ping: 1 }), cut: LOW } },
  { name: 'Uplift Ladder', key: 'B', oct: 0, sc: 'min', bpm: 138, tag: 'BUILD',
    A: { bars: ['0! 1 2 3 4! 5 6 7 0! 1 2 3 4! 5 6 7', '2! 3 4 5 6! 7 8 9 2! 3 4 5 6! 7 8 9', '4! 5 6 7 8! 9 10 11 4! 5 6 7 8! 9 10 11', '7! 8 9 10 11! 12 13 14 14! 13 12 11 10! 9 8 7'],
      chain: C4, sound: snd(0.44, 0.45, 0.45, 0.25, 0.55, 0.1, 5, 0.4, 0, 2, TRANCE), cut: [-0.2, -0.05, 0.1, 0.28] },
    B: { bars: ['0! - - - - - - - 4 - - - - - - -', '5! - - - - - - - 6 - - - 7~ - - -'], chain: [0, 1, 0, 1], sound: snd(0.34, 0.5, 0.3, 0.8, 0.4, 0.05, 6, 0.6, 0, 2, { verb: 0.6, ping: 1 }), cut: LOW } },
  // ---- Moroder / Italo (118-120): octave bounce, sub bass, square sequencers
  { name: 'Munich Pulse', key: 'A', oct: 0, sc: 'min', bpm: 120, tag: 'MORODER BASS',
    A: { bars: bounce([0, 0, 5, 6], 7), chain: C4, sound: snd(0.38, 0.45, 0.45, 0.2, 0.4, 0.1, 3, 0.25, 1, 1, { verb: 0.15, ping: 1 }), cut: WAVE },
    B: { bars: [0, 5].map(c => Array.from({ length: 16 }, (_, i) => i % 2 ? 'r' : `${c}${i % 4 === 0 ? '!' : ''}`).join(' ')), chain: [0, 0, 1, 1], sound: snd(0.3, 0.5, 0.35, 0.3, 0.35, 0.08, 3, 0.35, 1, 1, { verb: 0.25, ping: 1 }), cut: LOW } },
  { name: 'Midnight Sequencer', key: 'F#', oct: 1, sc: 'min', bpm: 118, tag: 'ITALO SEQ',
    A: { bars: bars16(rotate(['0!', '7', '9'], 64)), chain: C4, sound: snd(0.42, 0.55, 0.5, 0.25, 0.5, 0.1, 3, 0.5, 1, 0, { verb: 0.2, ping: 1 }), cut: WAVE },
    B: { bars: bars16(rotate(['0!', 'r', '7', 'r', '9', 'r'], 64)), chain: C4, sound: snd(0.34, 0.6, 0.4, 0.35, 0.45, 0.08, 5, 0.6, 1, 0, { verb: 0.3, ping: 1 }), cut: LOW } },
  // ---- French touch (124-125): filtered square riffs, house squelch
  { name: 'Robot Filter Disco', key: 'G', oct: 1, sc: 'min', bpm: 124, tag: 'FILTER DISCO',
    A: { bars: ['0! r 0 2 r 4 r 2 0! r 7 r 6~ 4 r 2', '0! r 0 2 r 4 r 2 0! r 4 r 3~ 2 1 0'], chain: [0, 1, 0, 1], sound: snd(0.3, 0.6, 0.3, 0.4, 0.4, 0.15, 3, 0.3, 1, 0, { pump: 0.45, verb: 0.15, lfo: 8 }), cut: OPEN },
    B: { bars: ['0! - r 2 - r 4 - 0! - r 7 - r 4 -'], chain: [0, 0, 0, 0], sound: snd(0.26, 0.65, 0.25, 0.5, 0.35, 0.1, 5, 0.45, 1, 0, { pump: 0.45, verb: 0.2, lfo: 4 }), cut: [-0.3, -0.15, 0, 0.15] } },
  { name: 'Paris Squelch', key: 'D', oct: 1, sc: 'min', bpm: 125, tag: 'FRENCH ACID',
    A: { bars: ['0! 7 0. 0~ 7 0 0! 3 0. 7~ 0 0* 0! 5~ 4 2', '0! 7 0. 0~ 7 0 0! 3 0. 7~ 0 0* 10! 9~ 7 5*'], chain: [0, 0, 0, 1], sound: snd(0.33, 0.9, 0.8, 0.28, 0.85, 0.7, 5, 0.3, 0, 0, { pump: 0.3, verb: 0.12 }), cut: UP },
    B: { bars: ['0! r 0~ r 7 r 0! r 3~ r 0 r 0! r 5~ r'], chain: [0, 0, 0, 0], sound: snd(0.27, 0.92, 0.65, 0.4, 0.8, 0.55, 5, 0.45, 0, 0, { pump: 0.3, verb: 0.2 }), cut: LOW } },
  // ---- Goa to modern (140)
  { name: 'Cyber Moon Day', key: 'E', oct: 0, sc: 'phr', bpm: 140, tag: 'CYBER GOA',
    A: { bars: ['r 0 0 0! r 0 0 1~ r 0 0 0! r 0 7~ 0', 'r 0 0 0! r 0 0 0 r 0 3~ 1 r 0 -1~ 0'], chain: [0, 0, 0, 1], sound: snd(0.3, 0.65, 0.5, 0.18, 0.6, 0.35, 0, 0.1, 0, 0, { verb: 0.1 }), cut: [-0.04, 0, 0.04, 0.1] },
    B: { bars: bars16(rotate(['7!', '11', '14', '8'], 64)), chain: C4, sound: snd(0.4, 0.84, 0.66, 0.28, 0.7, 0.3, 5, 0.35, 0, 0, { verb: 0.2, ping: 1, lfo: 4 }), cut: WAVE } },
  { name: 'Dirroverse Rain', key: 'G', oct: 1, sc: 'hmin', bpm: 140, tag: 'DARK ARP',
    A: { bars: seq([0, 5, 3, 4], '0! 2 4 6 4! 2 0 2 4! 6 7 6 4! 2 0 -1'), chain: C4, sound: snd(0.4, 0.6, 0.5, 0.35, 0.6, 0.15, 5, 0.55, 0, 2, { verb: 0.4, ping: 1 }), cut: WAVE },
    B: { bars: seq([0, 5, 3, 4], '0! r 4 r 7! r 4 r 0! r 4 r 7! r 6 r'), chain: C4, sound: snd(0.32, 0.65, 0.4, 0.5, 0.5, 0.1, 6, 0.65, 0, 2, { verb: 0.55, ping: 1, lfo: 8 }), cut: LOW } },
];
// ko = null: the tape as written. ko = { tonic 0..11, minor }: KEYSYNC, same tape on that tonic in plain minor / major.
export function buildTape(d, ko, id) {
  let sc = d.sc, root = 36 + PC[d.key] + 12 * d.oct, key = `${d.key} ${SCALE_NAME[d.sc]}`;
  if (ko) {
    sc = ko.minor ? 'min' : 'maj';
    let dd = (((ko.tonic - root) % 12) + 12) % 12; if (dd > 6) dd -= 12; if (root + dd < 38) dd += 12;   // never under D2 (SUB would be subsonic)
    root += dd; key = `${NAMES[ko.tonic]}${ko.minor ? 'm' : ''} (KEYSYNC)`;
  }
  const side = s => {
    const patterns = s.bars.map(b => { const steps = parseBar(b, root, sc), n = steps.length; while (steps.length < 16) steps.push([-1, 0, 0, 0]); return { steps, endStep: n, triplet: n === 12 ? 1 : 0 }; });
    return { patterns, chain: s.chain, sound: s.sound, cut: s.cut };
  };
  return { id, factory: true, name: d.name, bpm: d.bpm, key, tag: d.tag, A: side(d.A), B: side(d.B), def: d };
}
export const TAPE_DEFS = DEF;
export const FACTORY_TAPES = DEF.map((d, i) => buildTape(d, null, 'm' + (i + 1)));
