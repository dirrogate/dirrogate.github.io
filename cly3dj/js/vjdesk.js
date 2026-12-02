// #507 DirroVJ desk, output side (CLAUDE.md #507, project doc dirrovj-plan.md phase 3). Runs inside the DirroVJ page (studio.js, vj).
// The studio's composite (the Quest's picture + backdrop + overlays) becomes one source among several. Two buses A / B and a crossfader
// make the program picture on the screen (HDMI) and on Twitch. Sources: QUEST, FRACTAL (Amiga-style Mandelbrot landscape), WEBCAM,
// LED CLIP, BLACK. The control window (vjdesk.html) talks to this page over a BroadcastChannel; it gets the state, the queue and a small
// program preview, and sends commands back. Scroller desk: Twitch chat (read here, anonymous) + HoloSMS (forwarded by the Quest) in one
// queue; APPROVE sends the line to the Quest's own sine scroller ('vjsine'), which the Quest accepts only from a DirroVJ the DJ allowed.
// LINE IN: an audio input on this laptop replaces the Quest's sound for Twitch. No beat sync anywhere: the VJ fades and rides by hand.
import { TwitchChat } from './chat.js';
import { PersonMask } from './dirro-mask.js';   // #745 PERSON KEY: you cut out of the webcam (MediaPipe selfie segmentation), no green screen
import { HOLO_GLSL, HOLO_COL } from './holofx.js';   // #745 the HOLO portal look
import { makeComics } from './comics.js';   // #516 DirroComics
import * as media from './medialib.js';   // #532 IMAGES / VIDEOS / PANOS clip decks
import { holoDefaults, makeHoloDesk } from './holodesk.js';   // #573 HOLO: Holodancer performers (small modules; the atlas video loads on first use)
import { Scroller } from './tools.js';
import { DirroHost, fanUrl, roomKey } from './dirro-host.js';   // #674 DIRROGRAM from this laptop (SOLO)
import { makeDirroverse, levelStats, lvLerp, lvGain, STUDIO as DV_STUDIO } from './dirroverse.js';   // #662 DIRROVERSE: Cyber-Window sets (the studio on this laptop) on the buses   // #556 the same bitmap sine scroller as the Quest's, for the program when there is no Quest
// #550 DANCER: js/dancerdesk.js is imported only when the desk first needs her (its loaders, post chain and the 5 MB GLB stay out of the start)
function dzDefaults() {
  const S = { loaded: false, loading: false, err: '', clip: '', clips: [], stage: 'rim', outfit: 'Red', speed: 1, soft: { c1: '#35d6ff', c2: '#ffa24a', rim: 1, face: 1 }, props: { manhole: false, pumpkin: false, fog: false }, fog: { den: 0.5, h: 0.8, speed: 0.6, col: 'cold' }, cam: { mode: 'orbit', x: 0, y: 8, zoom: 1 }, pv: false, rec: { on: false, t: 0, msg: '' } };
  try { const o = JSON.parse(localStorage.getItem('vire.dancer') || '{}'); for (const k of ['clip', 'stage', 'outfit']) if (typeof o[k] === 'string') S[k] = o[k]; if (+o.speed > 0) S.speed = Math.max(0.25, Math.min(2, +o.speed)); if (o.soft && typeof o.soft === 'object') Object.assign(S.soft, o.soft); for (const k of ['props', 'fog', 'cam']) if (o[k] && typeof o[k] === 'object') Object.assign(S[k], o[k]); } catch {}
  S.props.manhole = S.props.pumpkin = false;   // #558 the PROPS row is gone (props stay in dancerdesk.js, switched off)
  return S;
}

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// #704 BEAT ZOOM (owner: 'a simpler random zoom / rotate to the beat ... every 4 or 8 bars'): the program holds a smaller copy of
// itself (similarity M: scale dz.y, turn dz.z, centre dzo) and the view flies into it over one bar, then carries on as normal.
// The copy pops in first (dz.w = its size 0..1), the camera follows the log-spiral from identity to M, and at the end M^-1
// brings every point back to where it started: no cut. dz.x = 0 off, else the zoom (0..1).
const MIX_FS = `uniform sampler2D tA, tB; uniform vec4 fA, fB; uniform float kA, kB, x; uniform vec4 dz; uniform vec2 dzo; uniform float asp; uniform vec4 mg; uniform vec3 mgT; uniform vec3 qS, qB, qG; uniform vec2 qA; uniform float tr; uniform vec4 wg; uniform vec2 wB; uniform sampler2D tP, tPM; uniform vec4 pkOn, pkR, pkF; uniform vec3 pkCol; varying vec2 vUv;
${HOLO_GLSL}
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 src(sampler2D t, vec4 f, float k, vec2 uv) { if (k < 0.5) return vec3(0.0); vec3 c = texture2D(t, f.xy + uv * f.zw).rgb; return k > 1.5 ? clamp(srgb(c), 0.0, 1.0) : c; }
vec3 qLv(vec3 c) { vec3 l = qB + (pow(max(c, vec3(0.0)), vec3(2.2)) - qS) * qG; l = max(l, 0.0); float m = dot(l, vec3(0.2126, 0.7152, 0.0722)); l = vec3(m) + (l - vec3(m)) * 0.85; return pow(clamp(l, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 wgr(vec3 c) { vec3 l = pow(max(c, vec3(0.0)), vec3(2.2)) * exp2(wg.x) * vec3(1.0 + 0.15 * wg.z, 1.0 - 0.3 * wg.z, 1.0 + 0.15 * wg.z) * vec3(1.0 + 0.16 * wg.w, 1.0 + 0.02 * wg.w, 1.0 - 0.16 * wg.w);   /* #742 TEMP in wg.w */ return pow(clamp(l, 0.0, 1.0), vec3(1.0 / (2.2 * wg.y))); }   /* #741 WEBCAM grade: exposure (stops), gamma, tint (- green, + magenta) */
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() {
  vec2 uv = vUv; float edge = 1.0;
  if (dz.x > 0.0) {
    float s = dz.y * max(dz.w, 0.001), a = dz.z * dz.w; vec2 o = dzo * dz.w;
    vec2 q = (vUv - 0.5) * vec2(asp, 1.0);
    // fixed point of M(p) = o + s R(a) p
    float c = cos(a), sn = sin(a); mat2 A = mat2(1.0 - s * c, -s * sn, s * sn, 1.0 - s * c); float det = A[0][0] * A[1][1] - A[1][0] * A[0][1];
    vec2 fp = vec2(A[1][1] * o.x - A[1][0] * o.y, -A[0][1] * o.x + A[0][0] * o.y) / det;
    float z = dz.x - 1.0;   // dz.x = 1 + zoom
    vec2 p = fp + pow(s, z) * rot(q - fp, a * z);
    for (int i = 0; i < 8; i++) {   // inside the copy: step back out to the frame it shows
      vec2 r = rot(p - o, -a) / s;
      if (abs(r.x) > 0.5 * asp || abs(r.y) > 0.5) break;
      float d = min(0.5 * asp - abs(r.x), 0.5 - abs(r.y)); edge *= mix(0.55, 1.0, smoothstep(0.0, 0.012, d));
      p = r;
    }
    uv = p / vec2(asp, 1.0) + 0.5; uv = 1.0 - abs(1.0 - mod(uv, 2.0));   // a turned corner past the frame: mirrored, no smear
  }
  vec3 ca = src(tA, fA, kA, uv), cb = src(tB, fB, kB, uv);   // #712 MATCH SCENE on a QUEST bus: the cast takes the DirroVerse scene's palette
  if (qA.x > 0.0) ca = mix(ca, qLv(ca), qA.x);   // #714 levels: the cast's blacks onto the target's shadows, its whites onto its lit parts
  if (qA.y > 0.0) cb = mix(cb, qLv(cb), qA.y);
  if (wB.x > 0.5) ca = wgr(ca); if (wB.y > 0.5) cb = wgr(cb);   /* #741 */
  float kx = x;   // #735 T-bar WIPE: bus B comes in from the top (tr 1) or from the bottom (tr 2), a soft edge
  if (tr > 0.5) { float sf = 0.025, e = tr < 1.5 ? 1.0 + sf - x * (1.0 + 2.0 * sf) : x * (1.0 + 2.0 * sf) - sf; kx = tr < 1.5 ? smoothstep(e - sf, e + sf, vUv.y) : 1.0 - smoothstep(e - sf, e + sf, vUv.y); }
  vec3 pc = mix(ca, cb, kx) * edge;
  if (pkOn.x > 0.5) {   // #745 PERSON KEY: the webcam person (MediaPipe mask) over the program, graded like the WEBCAM bus, optional HOLO look
    vec2 q = (vUv - pkR.xy) / pkR.zw + 0.5;
    if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
      if (pkOn.w > 0.5) q.x = 1.0 - q.x;
      float sh = pkOn.y > 0.5 ? holoShear(q, pkOn.z, 70.0) : 0.0;
      vec2 cu = pkF.xy + vec2(q.x + sh, q.y) * pkF.zw; float r = texture2D(tPM, vec2(cu.x, 1.0 - cu.y)).r, m = smoothstep(0.35, 0.75, r);
      if (m > 0.002) { vec3 pcl = wgr(clamp(texture2D(tP, cu).rgb, 0.0, 1.0));
        if (pkOn.y > 0.5) { float e = clamp(1.0 - abs(2.0 * r - 1.0), 0.0, 1.0); pcl = holoLook(pcl, 1.0, e * e, q, pkOn.z, 220.0, pkCol); m *= 0.9; }
        pc = mix(pc, pcl, m); }
    }
  }
  if (mg.w > 0.5) {   // #711 MASTER GRADE: exposure (stops, in linear light), gamma, colour tint (keeps brightness)
    vec3 l = pow(max(pc, vec3(0.0)), vec3(2.2)) * exp2(mg.x) * mgT;
    pc = pow(clamp(l, 0.0, 1.0), vec3(1.0 / (2.2 * mg.y)));
  }
  gl_FragColor = vec4(pc, 1.0);
}`;
// #668 HOLO+CAM: the webcam with the Holodancer stood on a spot in it (feet at F, her height hH of the frame), a soft contact
// shadow under her feet and her colours pulled toward the webcam's light. cut > 0 hides her below a line (a bar front, a rail)
const HC_FS = `uniform sampler2D cam, ho; uniform vec4 cf; uniform vec2 F, foot; uniform vec3 mean; uniform float hoOn, A, k, flip, shadow, light, cut, sEl, hH, pm; varying vec2 vUv;
void main() {
  vec3 c = texture2D(cam, cf.xy + vUv * cf.zw).rgb;
  if (hoOn > 0.5) {
    vec2 dq = vUv - F; dq.x *= A;
    vec2 e = dq / vec2(0.17 * hH, 0.17 * hH * max(0.12, sEl));
    c *= 1.0 - shadow * 0.75 * (1.0 - smoothstep(0.2, 1.0, length(e)));
    vec2 r = foot + vec2((flip > 0.5 ? -1.0 : 1.0) * dq.x / (16.0 / 9.0), dq.y) * k;
    bool hide = cut > 0.0 && 1.0 - vUv.y > cut;
    if (!hide && r.x > 0.0 && r.x < 1.0 && r.y > 0.0 && r.y < 1.0) {
      vec4 h = texture2D(ho, r);
      float L = dot(mean, vec3(0.299, 0.587, 0.114));
      vec3 tint = mean / max(max(mean.r, mean.g), max(mean.b, 0.02));
      vec3 g = mix(vec3(1.0), tint * clamp(0.45 + L * 1.6, 0.45, 1.25), light);
      float a = clamp(h.a, 0.0, 1.0);
      c = c * (1.0 - a) + (pm > 0.5 ? h.rgb : h.rgb * a) * g;   // holo target is premultiplied, the dancer canvas is not
    }
  }
  gl_FragColor = vec4(c, 1.0);
}`;
// heights (r), colour detail (g), inside the set (b). Four formulas; inside the set the height comes from an orbit trap (how close the
// orbit passes the axes and the origin), so the old flat plateau becomes ridges, domes and swirls (#508)
const H_FS = `uniform vec2 c0, jc; uniform float span, maxI, ftype; varying vec2 vUv;
vec2 cmul(vec2 a, vec2 b) { return vec2(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x); }
void main() {
  vec2 p = c0 + (vUv - 0.5) * span, z, c;
  if (ftype > 0.5 && ftype < 1.5) { z = p; c = jc; } else { z = vec2(0.0); c = p; }
  float n = 0.0, trap = 1e9, ax = 1e9; bool inside = true;
  for (int i = 0; i < 400; i++) {
    if (float(i) >= maxI) break;
    if (ftype > 1.5 && ftype < 2.5) { z = abs(z); z = vec2(z.x * z.x - z.y * z.y, -2.0 * z.x * z.y) + c; }   // Burning Ship
    else if (ftype > 2.5) z = cmul(cmul(z, z), z) + c;                                                     // z^3 + c
    else z = cmul(z, z) + c;                                                                               // Mandelbrot / Julia
    trap = min(trap, length(z)); ax = min(ax, min(abs(z.x), abs(z.y)));
    if (dot(z, z) > 64.0) { inside = false; break; }
    n += 1.0;
  }
  float h, d;
  if (inside) {
    float r = clamp(trap * 1.6, 0.0, 1.0), q = clamp(ax * 6.0, 0.0, 1.0);
    h = 0.36 + 0.22 * (1.0 - r) + 0.12 * (1.0 - q) * (1.0 - q);   // domes round the orbit's centre, ridges along the axes
    d = fract(r * 3.0 + q);
  } else {
    float sm = n + 1.0 - log2(log2(max(dot(z, z), 1.0001)) * 0.5);
    h = pow(clamp(sm / maxI, 0.0, 1.0), 0.45) * 0.78; d = fract(sm * 0.05);
  }
  gl_FragColor = vec4(h, d, inside ? 1.0 : 0.0, 1.0);
}`;
// the landscape: a ray through each chunky pixel walks the height map; flat-topped columns, tops lighter than sides.
// PUMP (beat or the VJ's tap) shoots the outside spikes up and moves the inside only a little.
const R_FS = `uniform sampler2D hT; uniform vec3 ro, cx, cy, cz; uniform float HS, pal, pump, cyc, flash; uniform vec2 res; varying vec2 vUv;
vec3 band(vec3 a, vec3 b, float h, float n) { float q = floor(h * n) / n; return mix(a, b, q); }
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
vec3 colG(float h, float d) {
  if (h < 0.02) return vec3(0.0, 0.78, 0.0);
  if (h < 0.30) return band(vec3(0.0, 0.62, 0.0), vec3(0.0, 0.30, 0.02), h / 0.30, 6.0);
  if (h < 0.55) return band(vec3(0.42, 0.22, 0.12), vec3(0.78, 0.48, 0.32), (h - 0.30) / 0.25, 5.0);
  return band(vec3(0.36, 0.33, 0.40), vec3(0.60, 0.52, 0.66), fract((h - 0.55) * 4.0 + d * 0.5), 5.0);
}
vec3 colI(float h, float d) {
  if (h < 0.10) return band(vec3(0.20, 0.20, 0.55), vec3(0.20, 0.45, 0.70), h / 0.10, 4.0);
  if (h < 0.14) return vec3(0.88, 0.76, 0.30);
  if (h < 0.50) return band(vec3(0.08, 0.50, 0.12), vec3(0.03, 0.30, 0.06), (h - 0.14) / 0.36, 6.0);
  return band(vec3(0.42, 0.40, 0.18), vec3(0.85, 0.85, 0.80), fract((h - 0.5) * 3.0 + d * 0.4), 4.0);   // rock to snow
}
vec3 colL(float h, float d) {   // LAVA
  float q = floor(fract(h * 1.4 + d * 0.25 + cyc) * 8.0) / 8.0;
  return h < 0.03 ? vec3(0.05, 0.0, 0.0) : mix(mix(vec3(0.15, 0.0, 0.02), vec3(0.85, 0.12, 0.02), smoothstep(0.0, 0.5, q)), vec3(1.0, 0.85, 0.25), smoothstep(0.5, 1.0, q));
}
vec3 colC(float h, float d) {   // ICE
  float q = floor(fract(h * 1.2 + d * 0.3 + cyc) * 7.0) / 7.0;
  return h < 0.03 ? vec3(0.02, 0.04, 0.12) : mix(vec3(0.05, 0.15, 0.45), vec3(0.85, 0.97, 1.0), q);
}
vec3 colP(float h, float d) {   // COPPER: Amiga copper-bar rainbow, CYCLE rolls it
  return h < 0.03 ? vec3(0.0, 0.0, 0.08) : hsv(floor(fract(h * 2.5 + d * 0.3 + cyc) * 16.0) / 16.0, 0.85, 1.0);
}
vec3 colN(float h, float d) {   // NEON
  float q = fract(h * 3.0 + d * 0.5 + cyc), s = step(0.86, fract(h * 12.0 + cyc * 3.0));
  return h < 0.03 ? vec3(0.03, 0.0, 0.06) : mix(mix(vec3(0.10, 0.0, 0.18), vec3(0.9, 0.1, 0.8), q), vec3(0.2, 1.0, 1.0), s);
}
vec3 pick(float h, float d) {
  if (pal < 0.5) return colG(h, d); if (pal < 1.5) return colI(h, d); if (pal < 2.5) return colL(h, d);
  if (pal < 3.5) return colC(h, d); if (pal < 4.5) return colP(h, d); return colN(h, d);
}
vec3 T(vec2 p) { if (p.x < 0.0 || p.y < 0.0 || p.x > 1.0 || p.y > 1.0) return vec3(0.0); return texture2D(hT, p).rgb; }
float lift(vec3 t) { return min(t.r * (1.0 + pump * mix(smoothstep(0.15, 0.7, t.r) * 0.9, 0.12, t.b)), 1.1); }   // capped: a kick never lifts a spike into the camera   // spikes jump, the inside breathes
void main() {
  vec2 sp = (vUv * 2.0 - 1.0) * vec2(res.x / res.y, 1.0);
  vec3 rd = normalize(cx * sp.x + cy * sp.y + cz * 1.7);
  vec3 col = vec3(0.0); float t = 0.01; vec2 pxz = ro.xz;
  for (int i = 0; i < 260; i++) {
    vec3 q = ro + rd * t; vec3 tx = T(q.xz); float h = lift(tx) * HS;
    if (q.y <= h) {
      bool side = lift(T(pxz)) * HS < h - 0.0004;
      col = pick(tx.r, tx.g) * (side ? 0.62 : 1.0) * (1.0 - smoothstep(1.6, 3.0, t) * 0.4) * (1.0 + flash * 0.35); break;
    }
    pxz = q.xz; t += 0.002 + t * 0.012; if (t > 3.2) break;
  }
  gl_FragColor = vec4(min(col, 1.0), 1.0);
}`;
const FRACTALS = {   // #508 per formula: start centre and span, zoom targets
  mandel: { t: 0, c: [-0.6, 0], span: 3.2, tg: [[-0.7453, 0.1127], [-0.1011, 0.9563], [-1.25, 0.02], [0.285, 0.01], [-0.77, -0.09]] },
  julia: { t: 1, c: [0, 0], span: 3.0, tg: [[0, 0], [0.3, 0.2], [-0.4, 0.1]] },
  ship: { t: 2, c: [-0.45, -0.5], span: 3.4, tg: [[-1.762, -0.028], [-1.6, -0.0], [-0.53, -0.62]] },
  multi: { t: 3, c: [0, 0], span: 2.8, tg: [[0.38, 0.0], [-0.19, 0.33], [-0.19, -0.33]] },
};
const PALS = ['green', 'island', 'lava', 'ice', 'copper', 'neon'];
const SOURCES = ['quest', 'fractal', 'webcam', 'led', 'comic', 'dancer', 'holo', 'dverse', 'hocam', 'dzcam'];   // #729 QUESTCAST (cast) removed (owner)   // #667 cast = the Quest 3 casting window, #668 hocam = Holodancer stood in the webcam, #669 dzcam = the 3D Dancer stood in it   // #573 holo = Holodancer, #662 dverse = DirroVerse
// (was) const SOURCES = ['quest', 'fractal', 'webcam', 'led', 'comic', 'dancer'];   // #516 comic = DirroComics page, #550 dancer = DirroDancer, #555 BLACK removed (owner: never used)

const HP0 = { x: 0.5, y: 0.8, h: 0.4, el: 8, face: 0, flip: false, shadow: 0.55, light: 0.6, cut: 0 };   // #668 x, y = her feet (0..1, from the top left), h = her height (part of the frame)
export function makeDesk({ THREE, renderer, fixed, led, getLink, getQuestAudio, studioCtl }) {
  const D = { a: 'quest', b: 'fractal', x: 0, fadeTo: null, fadeMs: 2000, fr: { type: 'mandel', pal: 'green', speed: 1, height: 1, react: 0, beat: 0.8, cycle: 0.3, zoom: 1 }, kick: 0, audio: 'quest', lineDev: '', lineErr: '', sine: true, ch: '', chat: 'off', media: '', ledKind: 'clip', panoYaw: 0, dz: dzDefaults(), holo: holoDefaults(), chDesk: '', audioAuto: false, lsc: '', cue: '',
    tempo: 'tap', bpm: 0, beatN: 0, tr: (() => { try { return localStorage.getItem('vire.vjTr') || 'mix'; } catch { return 'mix'; } })(), drz: (() => { try { return { bars: 0, size: 0.4, turn: true, ...JSON.parse(localStorage.getItem('vire.vjDrz') || '{}') }; } catch { return { bars: 0, size: 0.4, turn: true }; } })(), dv: (() => { const o = { set: '', sets: [], files: [], arrivals: [], status: '', studio: '', cam: true, playing: '', job: null, match: 0.7, feed: 'cam', verses: [], verse: '', auto: 0, ta: false, tsec: 60, tleft: 0, hold: false, loading: '', next: '', versesErr: '', gearSt: '' };   // #707 feed cam | gear, DirroVerse banks, AUTO bars
      try { const v = JSON.parse(localStorage.getItem('vire.vjDv') || '{}'); if (v.feed === 'gear' || v.feed === 'cam') o.feed = v.feed; if (v.cam === false) o.cam = false; if (v.fcase) o.fcase = true; if ([0, 8, 16, 32].includes(+v.auto)) o.auto = +v.auto; if (v.ta) o.ta = true; if (v.zm === false) o.zm = false; if (v.nz) o.nz = true; if (Number.isFinite(+v.match) && v.match !== null) o.match = Math.max(0, Math.min(1, +v.match)); if (v.qm === false) o.qm = false; if (+v.tsec >= 30 && +v.tsec <= 180) o.tsec = +v.tsec; if (v.verse) o.verse = String(v.verse); o.wm = {}; if (v.wm && typeof v.wm === 'object') for (const [k, m] of Object.entries(v.wm)) if (['cam', 'gear', 'orig', 'holo'].includes(m)) o.wm[k] = m; if (Number.isFinite(+v.cs) && v.cs !== null) o.cs = Math.max(0.4, Math.min(3, +v.cs)); if (Array.isArray(v.orig)) for (const n of v.orig) if (typeof n === 'string' && !o.wm[n]) o.wm[n] = 'orig'; } catch {} return o; })(),   // #747 per-set window mode (the #735 orig list moves in)
    cast: { on: false, label: '', l: 0, r: 0, t: 0, b: 0 }, hp: { ...HP0 }, gram: { on: false, st: 'Off', url: '', room: '' }, beatT: 0 };   // #667 CAST crop, #668 HOLO+CAM placement   // #662 master tempo (LINE IN / TAP) + DirroVerse   // #557 cue: 'a' | 'b' = the desk monitor shows that bus alone (program unchanged)
  try { D.chDesk = localStorage.getItem('vire.vjChat') || ''; } catch {}
  try { if (localStorage.getItem('vire.vjTempo') === 'line') D.tempo = 'line'; } catch {}   // #688 TAP unless LINE IN was picked (no mic opened by itself)   // #556 the desk's own Twitch chat channel (the Quest's wins while linked)
  try { Object.assign(D.fr, JSON.parse(localStorage.getItem('vire.vjFr') || '{}')); } catch {}
  D.wg = { ev: 0, gam: 1, temp: 0, tint: 0 };   // #741 WEBCAM grade on the desk
  D.perf = { kind: 'dancer', cam: false };   // #743 PERFORMER = DANCER or HOLO (which one the library picked), PERFORMERCAM+ = in the webcam
  try { const o = JSON.parse(localStorage.getItem('vire.vjPerf') || '{}'); if (o.kind === 'holo' || o.kind === 'dancer') D.perf.kind = o.kind; D.perf.cam = !!o.cam; } catch {}
  D.pk = { on: false, holo: false, mir: false, x: 0.5, y: 0.5, s: 0.9, st: '' };   // #745 PERSON KEY: placement x / y (centre), s = height share of the picture
  try { const o = JSON.parse(localStorage.getItem('vire.vjPk') || '{}'); for (const k of ['holo', 'mir']) if (o[k] != null) D.pk[k] = !!o[k]; for (const k of ['x', 'y', 's']) if (Number.isFinite(+o[k])) D.pk[k] = +o[k]; } catch {}
  D.ap = { on: false, bars: 16, dv: true, zoom: true, drz: false, cx: true, swap: false };   // #743 AUTOPILOT: one bar count on the master beat, ticks for what it may change
  try { const o = JSON.parse(localStorage.getItem('vire.vjAp') || '{}'); for (const k of Object.keys(D.ap)) if (o[k] != null) D.ap[k] = k === 'bars' ? ([8, 16, 32].includes(+o[k]) ? +o[k] : 16) : !!o[k]; } catch {}
  try { const g = JSON.parse(localStorage.getItem('vire.vjWg') || '{}'); for (const k of Object.keys(D.wg)) if (Number.isFinite(+g[k])) D.wg[k] = +g[k]; } catch {}
  D.mg = { ev: 0, gam: 1, hue: 35, tint: 0, temp: 0, gm: 0 };   // #743 temp (blue..amber) and gm (green..magenta) like the webcam grade   // #711 MASTER GRADE on the program: exposure in stops, gamma, tint hue (degrees) and amount (0..1)
  try { const g = JSON.parse(localStorage.getItem('vire.vjMg') || '{}'); for (const k of Object.keys(D.mg)) if (Number.isFinite(+g[k])) D.mg[k] = +g[k]; } catch {}
  try { const o = JSON.parse(localStorage.getItem('vire.vjCast') || '{}'); for (const k of ['l', 'r', 't', 'b']) if (+o[k] >= 0) D.cast[k] = Math.min(0.45, +o[k]); } catch {}
  try { const o = JSON.parse(localStorage.getItem('vire.vjHp') || '{}'); for (const k of Object.keys(HP0)) if (o[k] != null && k !== 'face') D.hp[k] = typeof HP0[k] === 'boolean' ? !!o[k] : +o[k]; } catch {}   // #680 FACING slider gone (the pad turns the dancer): a saved one is dropped
  const queue = []; let qid = 1;
  const quad = mat => { const sc = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.frustumCulled = false; sc.add(m); return sc; };
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const NEAR = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false };
  const hRT = new THREE.WebGLRenderTarget(512, 512, { ...NEAR, type: THREE.HalfFloatType }), fRT = new THREE.WebGLRenderTarget(320, 256, NEAR);
  const hMat = new THREE.ShaderMaterial({ uniforms: { c0: { value: new THREE.Vector2(-0.6, 0) }, jc: { value: new THREE.Vector2(-0.8, 0.156) }, span: { value: 3.2 }, maxI: { value: 96 }, ftype: { value: 0 } }, vertexShader: VS, fragmentShader: H_FS, depthTest: false, depthWrite: false }), hSc = quad(hMat);
  const rU = { hT: { value: hRT.texture }, ro: { value: new THREE.Vector3() }, cx: { value: new THREE.Vector3() }, cy: { value: new THREE.Vector3() }, cz: { value: new THREE.Vector3() }, HS: { value: 0.25 }, pal: { value: 0 }, pump: { value: 0 }, cyc: { value: 0 }, flash: { value: 0 }, res: { value: new THREE.Vector2(320, 256) } };
  const rMat = new THREE.ShaderMaterial({ uniforms: rU, vertexShader: VS, fragmentShader: R_FS, depthTest: false, depthWrite: false }), rSc = quad(rMat);
  const camTex = new THREE.VideoTexture(fixed.video); camTex.colorSpace = THREE.NoColorSpace; camTex.generateMipmaps = false;
  let dvx = null; const dvGet = () => dvx || (dvx = makeDirroverse({ THREE, renderer, camTex, camVideo: fixed.video, S: D.dv, post: () => post() }));   // #662
  // #667 CAST: the Quest 3 casting window (Chrome's casting page, picked in the desk window with getDisplayMedia, video only)
  const castV = document.createElement('video'); castV.muted = true; castV.playsInline = true; castV.autoplay = true;
  const castTex = new THREE.VideoTexture(castV); castTex.colorSpace = THREE.NoColorSpace; castTex.generateMipmaps = false;
  function setCast(stream) {
    const old = castV.srcObject; if (old && old !== stream) { try { old.getTracks().forEach(t => t.stop()); } catch {} }
    castV.srcObject = stream || null; D.cast.on = !!stream; D.cast.label = '';
    if (stream) { const tr = stream.getVideoTracks()[0]; if (tr) { D.cast.label = tr.label || ''; tr.addEventListener('ended', () => { if (castV.srcObject === stream) setCast(null); }); } castV.play().catch(() => {}); }
    post();
  }
  // #668 / #669 HOLO+CAM, DANCER+CAM: a composite target each, at the program's shape, so a click on the desk monitor is where her feet go
  const mkComp = () => { const rt = new THREE.WebGLRenderTarget(1280, 720, { depthBuffer: false, generateMipmaps: false });
    const U = { cam: { value: camTex }, ho: { value: null }, cf: { value: new THREE.Vector4(0, 0, 1, 1) }, F: { value: new THREE.Vector2() }, foot: { value: new THREE.Vector2() }, mean: { value: new THREE.Vector3(0.5, 0.5, 0.5) },
      hoOn: { value: 0 }, A: { value: 16 / 9 }, k: { value: 1 }, flip: { value: 0 }, shadow: { value: 0 }, light: { value: 0 }, cut: { value: 0 }, sEl: { value: 0.2 }, hH: { value: 0.4 }, pm: { value: 1 } };
    return { rt, U, sc: quad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: HC_FS, depthTest: false, depthWrite: false })), t: -1 }; };
  const comp = { holo: mkComp(), dancer: mkComp() };
  const mc = document.createElement('canvas'); mc.width = mc.height = 8; const mcx = mc.getContext('2d', { willReadFrequently: true });
  const camMean = new THREE.Vector3(0.5, 0.5, 0.5); let meanT = 0;
  function inCam(who, U, fit, W, H, now) {
    const C = comp[who], cu = C.U;
    if (C.t !== now) {
      C.t = now;
      const A = W / H, hw = Math.max(320, Math.min(1920, Math.round(720 * A))), P = D.hp, v = fixed.video;
      if (C.rt.width !== hw) C.rt.setSize(hw, 720);
      cover(v.videoWidth, v.videoHeight, W, H, cu.cf.value);
      if (now - meanT > 400) { meanT = now; try { mcx.drawImage(v, 0, 0, 8, 8); const d = mcx.getImageData(0, 0, 8, 8).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4 * 255; camMean.set(r / n, g / n, b / n); } catch {} }
      cu.mean.value.copy(camMean);
      const pl = who === 'holo' ? (ho && ho.ready ? ho.renderPlaced(now, P) : null) : (dz && dz.ready ? dz.renderPlaced(now, P) : null);
      cu.hoOn.value = pl ? 1 : 0;
      if (pl) { cu.ho.value = pl.tex; cu.pm.value = pl.pm ? 1 : 0; cu.foot.value.copy(pl.foot); cu.k.value = Math.max(0.02, pl.head.y - pl.foot.y) / Math.max(0.03, (+P.h || 0.4) * (pl.zoom || 1)); cu.hH.value = (+P.h || 0.4) * (pl.zoom || 1); }   // #679 zoom T-bar = size
      const el = +P.el || 0;   // the soft patch only shows while the camera sees the top of the surface; the dancer has a real shadow instead
      cu.F.value.set(+P.x, 1 - +P.y); cu.A.value = A; cu.flip.value = P.flip ? 1 : 0; cu.light.value = +P.light || 0;
      cu.shadow.value = who === 'holo' ? (+P.shadow || 0) * Math.max(0, Math.min(1, (el + 2) / 8)) : 0;
      cu.cut.value = +P.cut || 0; cu.sEl.value = Math.sin(Math.max(5, Math.min(80, el)) * Math.PI / 180); if (!pl) cu.hH.value = +P.h || 0.4;
      const prev = renderer.getRenderTarget(); renderer.setRenderTarget(C.rt); renderer.render(C.sc, oc); renderer.setRenderTarget(prev);
    }
    U.value = C.rt.texture; fit.set(0, 0, 1, 1); return 1;
  }
  let ledTex = null, lastLedVid = null, ledImgTex = null, lastLedImg = null;
  // #740 the Quest's CYCLOWALL picture (it only sends while this desk shows the CYCLOWALL bus and its wall isn't on a library clip)
  const qcy = { start: 0, mediaT: 0, tex: null, t: 0, w: 480, h: 270, old: null, busy: false }; let cycAskT = 0, cycAskOn = false;
  function onCyclo(buf) {
    if (qcy.busy) return; qcy.busy = true; if (performance.now() - qcy.t > 1500) qcy.start = performance.now();   // a new run of the Quest's wall (it switched to a Quest-only source)
    createImageBitmap(new Blob([buf], { type: 'image/jpeg' }), { imageOrientation: 'flipY' }).then(b => {
      qcy.busy = false;
      if (!qcy.tex || qcy.w !== b.width || qcy.h !== b.height) { if (qcy.tex) qcy.tex.dispose(); qcy.tex = new THREE.Texture(b); qcy.tex.flipY = false; qcy.tex.colorSpace = THREE.NoColorSpace; qcy.tex.generateMipmaps = false; qcy.tex.minFilter = qcy.tex.magFilter = THREE.LinearFilter; }
      else { if (qcy.old) qcy.old.close(); qcy.old = qcy.tex.image; qcy.tex.image = b; }
      qcy.tex.needsUpdate = true; qcy.w = b.width; qcy.h = b.height; qcy.t = performance.now();
    }).catch(() => { qcy.busy = false; });
  }
  const mU = { tA: { value: null }, tB: { value: null }, fA: { value: new THREE.Vector4(0, 0, 1, 1) }, fB: { value: new THREE.Vector4(0, 0, 1, 1) }, kA: { value: 0 }, kB: { value: 0 }, x: { value: 0 }, dz: { value: new THREE.Vector4() }, tr: { value: 0 }, wg: { value: new THREE.Vector4(0, 1, 0, 0) }, tP: { value: null }, tPM: { value: null }, pkOn: { value: new THREE.Vector4() }, pkR: { value: new THREE.Vector4(0.5, 0.5, 1, 1) }, pkF: { value: new THREE.Vector4(0, 0, 1, 1) }, pkCol: { value: new THREE.Vector3(...HOLO_COL) }, wB: { value: new THREE.Vector2() }, dzo: { value: new THREE.Vector2() }, asp: { value: 16 / 9 }, mg: { value: new THREE.Vector4(0, 1, 0, 0) }, mgT: { value: new THREE.Vector3(1, 1, 1) }, qS: { value: new THREE.Vector3() }, qB: { value: new THREE.Vector3() }, qG: { value: new THREE.Vector3(1, 1, 1) }, qA: { value: new THREE.Vector2() } };   // #712 qM / qS / qT / qA: MATCH SCENE on the QUEST bus   // #704 dz / dzo: BEAT ZOOM   // #711 mg / mgT: MASTER GRADE
  const mMat = new THREE.ShaderMaterial({ uniforms: mU, vertexShader: VS, fragmentShader: MIX_FS, depthTest: false, depthWrite: false }), mSc = quad(mMat);
  // #563 every DirroComics grab (GRAB QUEST / GRAB WEBCAM stills, GRAB RGB-D clips and stills) also lands in the desk's IMAGES or VIDEOS bank
  async function toBank(blob, name) {
    try { const vid = /^video\//.test(blob.type) || /\.(mp4|webm|mov|m4v)$/i.test(name), folder = vid ? 'Video' : 'Images';
      let n = String(name || (vid ? 'grab.webm' : 'grab.jpg')); if (!/\.[a-z0-9]{2,4}$/i.test(n)) n += vid ? (/mp4/.test(blob.type) ? '.mp4' : '.webm') : (/png/.test(blob.type) ? '.png' : '.jpg');
      const saved = await media.importFile(folder, new File([blob], n, { type: blob.type })); bc.postMessage({ k: 'bank', folder, name: saved }); bc.postMessage({ k: 'cxmsg', t: 'Grab also saved to ' + (vid ? 'VIDEOS' : 'IMAGES') + ': ' + saved }); }
    catch (e) { bc.postMessage({ k: 'cxmsg', t: 'Grab not saved to the bank: ' + (e.message || e) }); }
  }
  const comics = makeComics({ THREE, renderer, fixed, send: m => bc.postMessage(m), onChange: () => post(), onGrab: toBank,   // #516
    relayAsk: o => { const L = getLink(); if (!L || !L.isOpen) return 'no Quest link'; L.send('ctl', o); return ''; },   // #524 vjask / vjclog through the Quest
    requestRgbd: still => { const L = getLink(); if (!L || !L.isOpen) return 'no Quest link (connect DirroVJ to the Quest first)'; L.send('ctl', { k: 'cxgrab', still: !!still, ms: 5000 }); return ''; } });   // #520
  let comicTex = null;
  // #550 DANCER: her own renderer + canvas (js/dancerdesk.js), loaded on first use
  let dz = null, dzP = null;
  const dzLoad = () => dzP || (dzP = import('./dancerdesk.js').then(m => { dz = m.makeDancer({ S: D.dz, post: () => post(), bc, media }); dz.ensure(); return dz; }).catch(e => { D.dz.err = 'load: ' + (e.message || e); dzP = null; post(); }));
  const dzNeed = used => !!dz && !used.includes('dzcam') && (used.includes('dancer') || dz.recording);   // #669 DANCER+CAM draws her itself (one picture of her a frame)
  // #573 HOLO: drawn with this renderer into its own target, only while the T-bar shows (or CUE) its bus
  let ho = null;
  const hoLoad = () => { if (!ho) ho = makeHoloDesk({ THREE, renderer, S: D.holo, post: () => post() }); ho.ensure(); return ho; };
  const hoNeed = used => !!ho && (used.includes('holo') || used.includes('hocam'));   // #668
  // #575 SEND TO DIRROGRAM: every 2 s (and on a change) the performer + where the dance is, through the Quest link; the Quest puts it
  // in the config the relay keeps for the phones (dirro-host.js setHolo), the phones keep in step on the Quest clock they already track
  // #674 DIRROGRAM from this laptop (SOLO, owner 11 Nov): the Quest's own sender (dirro-host.js) run here with a still 'head', the
  // master tempo as the beat, no lasers. Its own room (kept in this browser), its own QR and short link dirrodj.club/<ROOM>. The phones
  // in it get the beat, the Holodancer (SEND TO DIRROGRAM) and their LIVE pill; HoloSMS land here (the desk shows them).
  let gram = null;
  const gramHost = () => gram || (gram = (() => {
    const rig = new THREE.Object3D(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 10); cam.position.set(0, 1.62, 0.2); cam.updateMatrixWorld();
    return new DirroHost({ renderer, rig, camera: cam, getXr: () => null, getBeat: () => ({ count: D.beatN, last: D.beatT }), tapBpm: () => D.bpm || 0, micLevel: () => 0,
      nowPlaying: () => ({ a: '', bpm: D.bpm || 0 }), scrollText: () => '', onChange: () => gramSt(), onSms: t => bc.postMessage({ k: 'cxmsg', t: 'HoloSMS from a phone: ' + t }) });
  })());
  function gramSt() { const g = gram; const G = D.gram; G.on = !!(g && g.on); G.st = g ? g.status() : 'Off'; G.url = G.on ? fanUrl() : ''; G.room = G.on ? roomKey() : ''; post(); }
  try { if (localStorage.getItem('vire.dirroOn') === '1') { gramHost(); gramSt(); } } catch {}
  setInterval(() => { if (gram && gram.on) gram.tick(performance.now()); }, 33);
  setInterval(() => { if (gram && gram.on) gramSt(); }, 2000);
  let hoSent = false;
  function holoGram() {
    const H = D.holo, L = getLink(), open = !!(L && L.isOpen);
    if (gram && gram.on) gram.setHolo(H.gram && ho && ho.ready && ho.player.meta ? { on: true, id: H.perf, src: H.pub.replace(/\/?$/, '/') + H.perf + '/performer.json', pos: ho.t, sp: H.speed, dur: ho.player.meta.duration || ho.player.video.duration || 0 } : { on: false });   // #674
    if (!open) { hoSent = false; return; }
    if (!H.gram || !ho || !ho.ready || !ho.player.meta) { if (hoSent) { L.send('ctl', { k: 'vjholo', on: false }); hoSent = false; } return; }
    L.send('ctl', { k: 'vjholo', on: true, id: H.perf, src: H.pub.replace(/\/?$/, '/') + H.perf + '/performer.json', pos: ho.t, sp: H.speed, dur: ho.player.meta.duration || ho.player.video.duration || 0 });
    hoSent = true;
  }
  setInterval(holoGram, 2000);
  fetch('holo/library.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j || !Array.isArray(j.performers)) return;
    D.holo.lib = j.performers.map(p => ({ id: p.id, name: p.name || p.id, path: 'holo/' + p.id + '/performer.json', layout: p.layout || '' }));
    if (['holo', 'hocam'].includes(D.a) || ['holo', 'hocam'].includes(D.b)) hoLoad(); post();
  }).catch(() => {});   // #552 no own preview: she is drawn where the T-bar shows her, or for REC

  // ---- fractal flight: zoom in toward a target and out again (ping-pong), orbit round it; REACT lifts the heights on the bass
  const F = { z: 0, dir: 1, a: 0, ti: 0, j: 0, type: '', c: new THREE.Vector2(-0.6, 0) };
  let an = null, anBuf = null, anTrack = null, bass = 0, avg = 0, kickT = 0, pulse = 0, cyc = 0;
  // #508 kicks: bass energy jumping well over its running average (no BPM, no lock: each kick is heard, then the peaks fall back)
  function analyse(dt, now) {
    const tr = liveAudio();   // #556 BEAT listens to whatever sound is live (Quest, LINE IN or the automatic LINE IN)
    if (tr !== anTrack) { anTrack = tr; an = null; if (tr && tr.readyState === 'live') { try { const ac = analyse.ac || (analyse.ac = new AudioContext()); const s = ac.createMediaStreamSource(new MediaStream([tr])); an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.1; s.connect(an); anBuf = new Uint8Array(an.frequencyBinCount); } catch { an = null; } } }
    if (an) {
      if (analyse.ac && analyse.ac.state === 'suspended') analyse.ac.resume().catch(() => {});
      an.getByteFrequencyData(anBuf); let s = 0; for (let i = 1; i < 6; i++) s += anBuf[i]; const v = s / (5 * 255);
      bass = v > bass ? v : bass * 0.88; avg += (v - avg) * Math.min(1, dt * 1.5);
      if (v > 0.22 && v > avg * 1.32 && now - kickT > 230) {
        if (D.tempo === 'line') { tempoKick(now); pulse = 1; D.kick++; if (peers) post(); }   // #662 LINE IN: each kick is a beat (and feeds the BPM readout)
        kickT = now;
      }
    } else bass *= 0.9;
    if (D.tempo === 'tap' && D.bpm > 0) {   // #662 TAP: a steady clock at the tapped BPM
      const per = 60000 / D.bpm; if (!tClock.next || tClock.next < now - per) tClock.next = now;
      if (now >= tClock.next) { tClock.next += per; pulse = 1; D.kick++; D.beatN++; D.beatT = now; if (peers) post(); }
    }
    pulse *= Math.exp(-dt * 5.5);
  }
  // #662 master tempo: LINE IN estimates the BPM from the kick spacing (median of the last 8, folded into 70..180); TAP = taps averaged
  const tClock = { next: 0, kicks: [], taps: [] };
  function tempoKick(now) {
    const K = tClock.kicks; K.push(now); while (K.length > 9) K.shift(); D.beatN++; D.beatT = now;
    if (K.length >= 5) { const iv = K.slice(1).map((t, i) => t - K[i]).filter(x => x > 250 && x < 1600).sort((a, b) => a - b);
      if (iv.length >= 4) { let b = 60000 / iv[iv.length >> 1]; while (b < 70) b *= 2; while (b > 180) b /= 2; D.bpm = Math.round((D.bpm ? D.bpm * 0.7 + b * 0.3 : b) * 10) / 10; } }
  }
  function tempoTap(now) {
    const T = tClock.taps; if (T.length && now - T[T.length - 1] > 2000) T.length = 0; T.push(now); while (T.length > 8) T.shift();
    if (D.tempo !== 'tap') { D.tempo = 'tap'; try { localStorage.setItem('vire.vjTempo', 'tap'); } catch {} }
    if (T.length >= 2) { const iv = T.slice(1).map((t, i) => t - T[i]), m = iv.reduce((a, b) => a + b, 0) / iv.length; D.bpm = Math.round(60000 / m * 10) / 10; }
    tClock.next = now; pulse = 1; D.kick++; D.beatN++;   // the tap is the downbeat
  }
  function fractal(dt, now) {
    const fr = D.fr, FD = FRACTALS[fr.type] || FRACTALS.mandel;
    if (F.type !== fr.type) { F.type = fr.type; F.z = 0; F.dir = 1; F.ti = 0; }
    F.z += F.dir * dt * 0.06 * fr.speed * fr.zoom; const zmax = FD.t === 1 ? 2.5 : 6.5;
    if (F.z > zmax) { F.z = zmax; F.dir = -1; } if (F.z < 0) { F.z = 0; F.dir = 1; F.ti = (F.ti + 1) % FD.tg.length; }
    const tg = FD.tg[F.ti % FD.tg.length], k = Math.min(1, F.z / 2.5); F.c.set(FD.c[0] + (tg[0] - FD.c[0]) * k, FD.c[1] + (tg[1] - FD.c[1]) * k);
    F.j += dt * 0.07 * fr.speed; hMat.uniforms.jc.value.set(0.7885 * Math.cos(F.j), 0.7885 * Math.sin(F.j));   // Julia: c runs round a circle, the landscape morphs
    hMat.uniforms.c0.value.copy(F.c); hMat.uniforms.span.value = FD.span * Math.exp(-F.z); hMat.uniforms.maxI.value = Math.min(380, 80 + F.z * 40); hMat.uniforms.ftype.value = FD.t;
    F.a += dt * 0.12 * fr.speed; cyc = (cyc + dt * fr.cycle * 0.25) % 1;
    const R = 0.62, ro = rU.ro.value.set(0.5 + Math.sin(F.a) * R, 0.42, 0.5 + Math.cos(F.a) * R), tgt = new THREE.Vector3(0.5, 0.02, 0.5);
    const cz = tgt.clone().sub(ro).normalize(), cx = new THREE.Vector3().crossVectors(cz, new THREE.Vector3(0, 1, 0)).normalize(), cy = new THREE.Vector3().crossVectors(cx, cz);
    rU.cx.value.copy(cx); rU.cy.value.copy(cy); rU.cz.value.copy(cz);
    rU.HS.value = 0.22 * fr.height * (1 + fr.react * bass * 0.9); rU.pal.value = Math.max(0, PALS.indexOf(fr.pal));
    rU.pump.value = pulse * fr.beat; rU.flash.value = pulse * fr.beat * 0.6; rU.cyc.value = cyc;
    renderer.setRenderTarget(hRT); renderer.render(hSc, oc);
    renderer.setRenderTarget(fRT); renderer.render(rSc, oc);
  }
  // #704 BEAT ZOOM: every 4 or 8 bars of the master tempo (LINE IN / TAP; 120 BPM when there is none) one zoom through a copy, one bar long
  const DRZ = { on: false, t0: 0, len: 0, a: 0, o: new THREE.Vector2(), lastN: -1 };
  function drzStart(now) {
    const Z = D.drz, bpm = D.bpm > 0 ? D.bpm : 120;
    DRZ.on = true; DRZ.t0 = now; DRZ.len = 4 * 60000 / bpm;
    DRZ.a = Z.turn ? (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 1.2) : 0;
    DRZ.o.set((Math.random() - 0.5) * 0.35 * (1 - Z.size), (Math.random() - 0.5) * 0.2 * (1 - Z.size));
  }
  function drzTick(now, asp) {
    const Z = D.drz, every = (Z.bars || 0) * 4;
    if (every && D.beatN !== DRZ.lastN) { if (DRZ.lastN >= 0 && D.beatN % every === 0 && !DRZ.on) drzStart(now); DRZ.lastN = D.beatN; }
    const u = mU.dz.value;
    if (!DRZ.on) { u.set(0, 0, 0, 0); return; }
    const e = (now - DRZ.t0) / DRZ.len;
    if (e >= 1) { DRZ.on = false; u.set(0, 0, 0, 0); return; }
    const pop = Math.min(1, e / 0.18), zz = Math.max(0, (e - 0.18) / 0.82), ease = zz * zz * (3 - 2 * zz);
    u.set(1 + ease, Math.max(0.15, Math.min(0.7, Z.size)), DRZ.a, pop * pop * (3 - 2 * pop)); mU.dzo.value.copy(DRZ.o); mU.asp.value = asp;
  }
  // #707 DirroVerse: the window feed WEBCAM + GEAR = DirroVJ's own composite (QUEST source in SHOWTIME! WEBCAM: the webcam with the Quest's gear,
  // records, sleeves and hands drawn from the calibrated webcam's pose; no robot). Linked but SHOWTIME! on another camera: the plain webcam.
  const shown = src => (D.x < 1 && D.a === src) || (D.x > 0 && D.b === src) || (!!D.cue && D[D.cue] === src);
  let airC = null, airT = 0; const air = () => { const t = performance.now(); if (!airC || t - airT > 400) { airT = t; airC = studioCtl && studioCtl.airState ? studioCtl.airState() : null; } return airC; };
  const wmOf = n => (D.dv.wm && D.dv.wm[n]) || (D.dv.feed === 'gear' ? 'gear' : 'cam');   // #747 a set's window: cam | gear | orig | holo
  const linkCam = () => { const a = air(); return !!a && !!a.link && (a.mode === 'cam' || a.mode === 'dj' || a.mode === 'key'); };
  const holoWin = () => !!D.dv.cam && wmOf(D.dv.set) === 'holo';
  const bbdWin = () => !!D.dv.cam && !!(D.dv && D.dv.hasBbd) && wmOf(D.dv.set) !== 'orig';   // #776 open-air cutout billboard in a panorama / puddle
  const pkWin = () => (!!(D.pk && D.pk.on) || bbdWin()) && shown('dverse') && !!D.dv.cam && wmOf(D.dv.set) !== 'orig';   // #752 #776 PERSON KEY or billboard goes INTO the DirroVerse windows (no second, flat copy over the program)
  function gearFeed() { if (!D.dv.cam || wmOf(D.dv.set) !== 'gear') return false; const a = air(); return !!a && !!a.link && (a.mode === 'cam' || a.mode === 'dj' || a.mode === 'key'); }   // SOLO: no gear to draw, the plain webcam (no extra composite pass)
  const needQuest = () => !!dvx && dvx.ready && shown('dverse') && gearFeed();   // studio.js draws its composite for the window even with QUEST off the buses
  const cleanPack = () => (needQuest() || (!!dvx && dvx.ready && shown('dverse') && (holoWin() || bbdWin()) && linkCam())) && !shown('quest');   // #747 HOLOEDGE / #776 billboard too   // the Quest leaves the scroller / now playing / logo / chat out of its pack (not wanted inside a window)
  function gearSt() {
    const md = wmOf(D.dv.set); if ((md !== 'gear' && md !== 'holo' && !bbdWin()) || !D.dv.cam) return '';
    if ((md === 'holo' || bbdWin()) && pkMask.state !== 'ready') return (md === 'holo' ? 'HOLOEDGE' : 'BILLBOARD') + ': loading the person cutout (MediaPipe)…';
    const a = air(); if (!a || !a.link) return 'SOLO: no Quest, so no gear. The window shows the plain webcam.';
    if (!(a.mode === 'cam' || a.mode === 'dj' || a.mode === 'key')) return 'SHOWTIME! is on another camera: press SHOWTIME! WEBCAM (the window shows the plain webcam until then).';
    return fixed.gear ? 'Gear drawn over the webcam by the Quest (calibrated).' : 'Webcam not calibrated (or Gear off): calibrate it on the DirroVJ page so the gear lines up.';
  }
  // #707 DirroVerse banks: AUTO steps to the next scene every N bars of the master tempo; the next scene loads a bar ahead in the idle player, the cut lands on the bar
  const PERF_SRC = ['dancer', 'holo', 'dzcam', 'hocam'];   // #743
  const perfSrc = () => D.perf.kind === 'holo' ? (D.perf.cam ? 'hocam' : 'holo') : (D.perf.cam ? 'dzcam' : 'dancer');
  // #743 AUTOPILOT drives the older per-feature autos (scene steps, zoom, Droste) and does the comic page and the A / B swap itself, all on the bar count
  function apApply() {
    const A = D.ap, on = !!A.on;
    D.dv.auto = on && A.dv ? A.bars : 0; if (on && A.dv) D.dv.ta = false; D.dv.zm = on ? !!A.zoom : D.dv.zm;
    D.drz.bars = on && A.drz ? A.bars : 0;
    try { localStorage.setItem('vire.vjDrz', JSON.stringify(D.drz)); } catch {} dvSave && dvSave();
    if (on && A.cx) comics.onMsg({ k: 'cx', op: 'cfg', v: { auto: 0 } });
  }
  const APC = { lastN: -1 };
  function apTick() {
    if (D.beatN === APC.lastN) return; const prev = APC.lastN; APC.lastN = D.beatN; const A = D.ap;
    if (!A.on || prev < 0) { D.apLeft = 0; return; }
    const every = A.bars * 4, ph = D.beatN % every; D.apLeft = Math.ceil((every - ph) / 4);
    if (ph !== 0) return;
    if (A.cx && shown('comic')) comics.onMsg({ k: 'cx', op: 'next' });
    if (A.swap && D.fadeTo == null && (D.x <= 0 || D.x >= 1)) { D.fadeTo = D.x < 0.5 ? 1 : 0; D.cue = ''; }
    post();
  }
  const DVC = { lastN: -1 };
  const dvScenes = () => { const v = (D.dv.verses || []).find(x => x.name === D.dv.verse); return v ? v.scenes.filter(n => D.dv.sets.includes(n)) : []; };
  function dvStep(d, opt) { const sc = dvScenes(); if (!sc.length || !dvx) return; const i = sc.indexOf(D.dv.set), n = sc[((i < 0 ? (d > 0 ? -1 : 0) : i) + d + sc.length) % sc.length]; if (n && (n !== D.dv.set || !dvx.ready)) dvx.load(n, opt); }
  function dvTick() {
    if (D.beatN === DVC.lastN) return; const prev = DVC.lastN; DVC.lastN = D.beatN;
    const every = (+D.dv.auto || 0) * 4; if (!every || D.dv.hold || !dvx || !dvx.ready || prev < 0 || !shown('dverse') || D.dv.playing) return;
    const sc = dvScenes(); if (sc.length < 2) return;
    const ph = D.beatN % every, nx = sc[(Math.max(0, sc.indexOf(D.dv.set)) + 1) % sc.length];
    if (ph === every - 4 && dvx.pendingName !== nx) dvx.load(nx, { defer: true });   // a bar ahead
    else if (ph === 0) { if (dvx.pendingName === nx) dvx.commit(); else if (!D.dv.loading) dvx.load(nx); }
  }
  // #710 AUTO DIRROVERSE: steps through the loaded bank every tsec seconds (30 to 180), the next scene loading 4 s ahead in the idle player
  const DVT = { t0: 0, set: '', shown: -1 };
  function dvTime() {
    if (!D.dv.ta || D.dv.hold || !dvx || D.dv.playing) { DVT.t0 = 0; if (D.dv.tleft) { D.dv.tleft = 0; } return; }
    if (!dvx.ready || D.dv.loading && !dvx.pendingName) return;
    const sc = dvScenes(); if (sc.length < 2) { DVT.t0 = 0; return; }
    const now = performance.now(); if (!DVT.t0 || DVT.set !== D.dv.set) { DVT.t0 = now; DVT.set = D.dv.set; }   // a manual pick restarts the count
    const el = (now - DVT.t0) / 1000, per = Math.max(30, Math.min(180, +D.dv.tsec || 60)), nx = sc[(Math.max(0, sc.indexOf(D.dv.set)) + 1) % sc.length];
    const left = Math.max(0, Math.ceil(per - el)); if (left !== DVT.shown) { DVT.shown = left; D.dv.tleft = left; post(); }
    if (el >= per - 4 && dvx.pendingName !== nx && !D.dv.loading) dvx.load(nx, { defer: true });
    if (el >= per) { if (dvx.pendingName === nx) dvx.commit(); else if (!D.dv.loading) dvx.load(nx); DVT.t0 = now; DVT.set = nx; }
  }
  // #711 AUTO ZOOM: every scene is shot wide; over its slot (AUTO DIRROVERSE seconds, AUTO bars, or the seconds slider for a manual pick)
  // it holds wide for a third, eases 1.5x in (the mid shot), holds, eases a further 1.25x (1.875x, the close-up), holds to the cut.
  // The zoom is in plate space, so the window and the webcam in it grow with the set and its edges go out of frame. noZoom: manual picks stay wide.
  const DVZ = { set: '', t0: 0, man: false, nextMan: false, z: 1, st: '' };
  const ease = (a, b, e) => { const k = Math.max(0, Math.min(1, (e - a) / (b - a))); return k * k * (3 - 2 * k); };
  function dvZoom() {
    if (!dvx || !dvx.ready) return;
    const now = performance.now();
    if (D.dv.set !== DVZ.set) { DVZ.set = D.dv.set; DVZ.t0 = now; DVZ.man = DVZ.nextMan; DVZ.nextMan = false; }
    const bars = +D.dv.auto || 0, bpm = D.bpm || 0;
    const slot = D.dv.ta ? Math.max(30, Math.min(180, +D.dv.tsec || 60)) : bars && bpm > 0 ? bars * 4 * 60 / bpm : Math.max(30, Math.min(180, +D.dv.tsec || 60));
    let z = 1, st = 'wide';
    if (D.dv.zm !== false && !(DVZ.man && D.dv.nz)) { const e = (now - DVZ.t0) / 1000 / slot;
      z = 1 + 0.5 * ease(0.28, 0.40, e) + 0.375 * ease(0.62, 0.74, e); st = z < 1.02 ? 'wide' : z < 1.49 ? 'into mid' : z < 1.51 ? 'mid' : z < 1.87 ? 'into close' : 'close'; }
    else st = D.dv.zm === false ? '' : 'wide (noZoom)';
    DVZ.z = z; dvx.zoom(z); if (st !== DVZ.st) { DVZ.st = st; D.dv.zst = st; post(); }
  }
  function dvAutoSet(m) {   // from the desk page or the Quest (SHOWTIME! OBJECTS): { on, sec }
    if (m.sec != null) D.dv.tsec = Math.round(Math.max(30, Math.min(180, +m.sec || 60)) / 5) * 5;
    if (m.on != null) {
      D.dv.ta = m.on === 'toggle' ? !D.dv.ta : !!m.on; DVT.t0 = 0;
      if (D.dv.ta) { D.dv.auto = 0; D.dv.hold = false; const x = dvGet();
        (async () => {   // nothing loaded yet (e.g. switched on from the Quest): list the studio's scenes, take the kept bank or the first one
          if (!(D.dv.sets || []).length || !(D.dv.verses || []).length) await x.list();
          if (!dvScenes().length) { const v = (D.dv.verses || []).find(y => y.scenes.some(n => D.dv.sets.includes(n))); if (v) D.dv.verse = v.name; }
          const sc = dvScenes(); if (sc.length && !x.ready) x.load(sc[0]); dvSave(); post();
        })().catch(() => {});
        if (!fixed.on && fixed.start && D.dv.cam) fixed.start().catch(() => {}); }
    }
    dvSave(); post();
  }
  const dvState = () => ({ on: !!D.dv.ta, sec: D.dv.tsec, left: D.dv.tleft || 0, verse: D.dv.verse || '', set: D.dv.set || '', n: dvScenes().length });
  const dvSave = () => { try { localStorage.setItem('vire.vjDv', JSON.stringify({ cs: D.dv.cs || 1, fcase: !!D.dv.fcase, wm: D.dv.wm || {}, feed: D.dv.feed, cam: D.dv.cam, auto: D.dv.auto, verse: D.dv.verse, ta: D.dv.ta, tsec: D.dv.tsec, zm: D.dv.zm, nz: D.dv.nz, match: D.dv.match, qm: D.dv.qm })); } catch {} };
  function cover(tw, th, W, H, out) { if (!tw || !th) return out.set(0, 0, 1, 1); const k = Math.max(W / tw, H / th), w = W / (tw * k), h = H / (th * k); return out.set((1 - w) / 2, (1 - h) / 2, w, h); }
  function bind(name, U, fit, W, H, questTex, now) {   // a bus's texture and its cover crop
    if (name === 'quest') { U.value = questTex; fit.set(0, 0, 1, 1); return 1; }
    if (name === 'fractal') { U.value = fRT.texture; cover(320, 256, W, H, fit); return 1; }
    if (name === 'dancer') { if (!dz || !dz.ready) return 0; U.value = dz.tex; cover(1280, 720, W, H, fit); return 1; }   // #550
    if (name === 'holo') { if (!ho || !ho.ready) return 0; U.value = ho.tex; cover(1280, 720, W, H, fit); return 1; }   // #573
    if (name === 'comic') { if (!comicTex) return 0; U.value = comicTex; cover(1920, 1080, W, H, fit); return 1; }   // #516
    if (name === 'dverse') { const hq = (holoWin() || pkWin()) && studioCtl && studioCtl.qInfo ? studioCtl.qInfo() : null; const pw = pkWin() && !holoWin(), gearOn = wmOf(D.dv.set) === 'gear' || holoWin() || (bbdWin() && !!D.dv.fcase); const t = dvx && dvx.ready ? dvx.render(now, holoWin() || pw ? { holo: holoWin(), bbd: bbdWin(), q: hq && hq.tex, qok: !!(hq && hq.ok) && linkCam() && gearOn, pm: pkMask.state === 'ready' ? pkMask.tex : null, pkT: (D.pk && D.pk.on) ? [D.pk.x - 0.5, 0.5 - D.pk.y, D.pk.s / 0.9, (D.pk.holo || holoWin()) ? 1 : 0] : [0, 0, 1, holoWin() ? 1 : 0] } : gearFeed() ? { tex: questTex, w: W, h: H } : null) : null; if (!t) return 0; U.value = t; cover(dvx.w, dvx.h, W, H, fit); return 1; }   // #662 #776
    if (name === 'cast') { const v = castV; if (!D.cast.on || !v.videoWidth) return 0;   // #667 crop off the casting page's own frame, then cover
      const C = D.cast, w = Math.max(0.05, 1 - C.l - C.r), h = Math.max(0.05, 1 - C.t - C.b); cover(v.videoWidth * w, v.videoHeight * h, W, H, fit);
      fit.set(C.l + fit.x * w, C.b + fit.y * h, fit.z * w, fit.w * h); U.value = castTex; return 1; }
    if (name === 'hocam') { const v = fixed.video; if (!fixed.on || !v.videoWidth) return 0; return inCam('holo', U, fit, W, H, now); }   // #668
    if (name === 'dzcam') { const v = fixed.video; if (!fixed.on || !v.videoWidth) return 0; return inCam('dancer', U, fit, W, H, now); }   // #669
    if (name === 'webcam') { const v = fixed.video; if (!fixed.on || !v.videoWidth) return 0; U.value = camTex; cover(v.videoWidth, v.videoHeight, W, H, fit); return 1; }
    if (name === 'led') {
      if (D.ledKind !== 'pano' && qcy.tex && performance.now() - qcy.t < 1500 && qcy.start > qcy.mediaT) {   /* the later of the two wins: the Quest's wall switching, or a clip picked on this desk */ U.value = qcy.tex; cover(qcy.w, qcy.h, W, H, fit); return 1; }   // #740 the Quest's CYCLOWALL picture (DirroDj📹, MANDEL ...), else this laptop's own clip
      if (D.ledKind === 'pano') {
        const dt = studioCtl && studioCtl.renderDome ? studioCtl.renderDome(W, H, now) : null;
        if (!dt) return 0;
        U.value = dt; fit.set(0, 0, 1, 1); return 2;
      }
      if (!led.on) return 0;
      if (led.img && led.curImage) {
        if (lastLedImg !== led.curImage) {
          lastLedImg = led.curImage;
          if (ledImgTex) ledImgTex.dispose();
          ledImgTex = new THREE.Texture(lastLedImg); ledImgTex.flipY = false; ledImgTex.colorSpace = THREE.NoColorSpace; ledImgTex.generateMipmaps = false; ledImgTex.minFilter = ledImgTex.magFilter = THREE.LinearFilter; ledImgTex.needsUpdate = true;
        }
        U.value = ledImgTex; cover(lastLedImg.width, lastLedImg.height, W, H, fit); return 1;
      }
      const v = led.video; if (!v || !v.videoWidth) return 0;
      if (v.paused) v.play().catch(() => {});
      if (lastLedVid !== v) {
        lastLedVid = v;
        if (ledTex) ledTex.dispose();
        ledTex = new THREE.VideoTexture(v); ledTex.colorSpace = THREE.NoColorSpace; ledTex.generateMipmaps = false; ledTex.minFilter = ledTex.magFilter = THREE.LinearFilter;
      }
      if (v.readyState >= 2) ledTex.needsUpdate = true;
      U.value = ledTex; cover(v.videoWidth, v.videoHeight, W, H, fit); return 1;
    }
    return 0;
  }
  // ---- the program picture: called by studio.js with its composite, draws to the screen
  let lastT = 0, pvT = 0; const PVW = 480, PVH = 270, pv = document.createElement('canvas'); pv.width = PVW; pv.height = PVH;   // #557 desk monitor 480 x 270 (was 256 x 144)
  const pvRT = new THREE.WebGLRenderTarget(PVW, PVH, { depthBuffer: false }), pvBuf = new Uint8Array(PVW * PVH * 4), pvImg = new ImageData(PVW, PVH);   // #557 CUE picture
  function mgSet() {   // #711 MASTER GRADE uniforms; the tint is a hue at full saturation scaled to luminance 1, mixed in by its amount
    const G = D.mg, tp = +G.temp || 0, gm = +G.gm || 0, on = Math.abs(G.ev) > 0.001 || Math.abs(G.gam - 1) > 0.001 || G.tint > 0.001 || Math.abs(tp) > 0.001 || Math.abs(gm) > 0.001; mU.mg.value.set(G.ev, G.gam, 0, on ? 1 : 0);
    const h = G.hue / 60, f = (n) => Math.max(0, Math.min(1, Math.abs(((h + n) % 6) - 3) - 1)), c = [f(0), f(4), f(2)], Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] || 1;
    mU.mgT.value.set((1 + G.tint * (c[0] / Y - 1)) * (1 + 0.16 * tp) * (1 + 0.15 * gm), (1 + G.tint * (c[1] / Y - 1)) * (1 + 0.02 * tp) * (1 - 0.3 * gm), (1 + G.tint * (c[2] / Y - 1)) * (1 - 0.16 * tp) * (1 + 0.15 * gm));   // #743
  }
  // #712 MATCH SCENE on the QUEST bus: the cast's colour spread read back at 16 x 16 a few times a second, mapped onto the loaded DirroVerse scene's (MKL)
  const qRT = new THREE.WebGLRenderTarget(32, 32, { depthBuffer: false }), qBuf = new Uint8Array(32 * 32 * 4), qCU = { t: { value: null } };
  const qSc = quad(new THREE.ShaderMaterial({ uniforms: qCU, vertexShader: VS, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb, 1.0); }', depthTest: false, depthWrite: false }));
  let qSt = null, qT0 = 0;
  // #713 a DirroVerse bank's panorama (PANOS bank, browser storage): one frame at 128 x 64, rows weighted by cos(latitude) within 55 degrees
  // of the horizon (what portals and the dome show most), as the QUEST cast's colour target
  const PT = { key: '', st: null, busy: false, err: '', name: '' };
  function panoTarget() {
    const v = (D.dv.verses || []).find(x => x.name === D.dv.verse), p = v && v.pano; if (!p) return null;
    const key = p.folder + '/' + p.name; if (PT.key === key) return PT.st;
    if (PT.busy) return null; PT.busy = true; PT.err = '';
    (async () => {
      const f = await media.getFile(p.folder, p.name); if (!f) throw new Error('the pano "' + p.name + '" is not in the PANOS bank on this laptop');
      const w = 128, h = 64, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true });
      if (p.folder === 'Pano') { const bm = await createImageBitmap(f); x.drawImage(bm, 0, 0, w, h); bm.close && bm.close(); }
      else { const vd = document.createElement('video'), u = URL.createObjectURL(f); vd.muted = true; vd.preload = 'auto'; vd.src = u;
        try { await new Promise((ok, no) => { vd.onloadeddata = ok; vd.onerror = () => no(new Error('the pano video would not decode')); setTimeout(() => no(new Error('the pano video timed out')), 15000); });
          await new Promise(ok => { vd.onseeked = ok; vd.currentTime = Math.min(5, (vd.duration || 0) * 0.25); setTimeout(ok, 4000); }); x.drawImage(vd, 0, 0, w, h); }
        finally { vd.removeAttribute('src'); vd.load(); URL.revokeObjectURL(u); } }
      const d = x.getImageData(0, 0, w, h).data, wt = new Float32Array(w * h);
      for (let yy = 0; yy < h; yy++) { const lat = ((yy + 0.5) / h - 0.5) * Math.PI, k = Math.abs(lat) < 0.96 ? Math.cos(lat) : 0; wt.fill(k, yy * w, yy * w + w); }
      PT.st = levelStats(d, { lo: 0.05, hi: 0.02, satMax: 0.75, keep: k => wt[k] > 0 }); PT.name = p.name;
    })().catch(e => { PT.st = null; PT.err = 'QUEST CAST: ' + (e.message || e); }).finally(() => { PT.key = key; PT.busy = false; qSt = qSt; post(); });
    return null;
  }
  function questMatch(questTex, now) {
    const pt = panoTarget(), sc = dvx && dvx.ready ? dvx.target() : null, tg = pt || sc;   // #713 the bank's pano first, else the loaded scene
    const src = pt ? 'QUEST CAST matches the pano ' + PT.name : sc ? 'QUEST CAST matches the scene ' + (D.dv.set || '') : PT.err || 'QUEST CAST: load a DirroVerse scene (or give its bank a pano)';
    if (D.dv.qmSrc !== src) { D.dv.qmSrc = src; post(); }
    const amt = true || D.dv.qm === false || D.dv.match === 0 ? 0 :   /* #741 QUEST CAST matching gone with its button */ (D.dv.match ?? 0.7);
    const onA = D.a === 'quest', onB = D.b === 'quest';
    if (!amt || !tg || !questTex || !(onA || onB)) { mU.qA.value.set(0, 0); return; }
    if (now - qT0 > 300 || !qSt || tg !== questMatch.tg) { qT0 = now; questMatch.tg = tg;
      try { qCU.t.value = questTex; renderer.setRenderTarget(qRT); renderer.render(qSc, oc); renderer.readRenderTargetPixels(qRT, 0, 0, 32, 32, qBuf); renderer.setRenderTarget(null);
        const st = levelStats(qBuf); if (st) { qSt = lvLerp(qSt, st, 0.25); mU.qS.value.set(...qSt.b); mU.qB.value.set(...tg.b); mU.qG.value.set(...lvGain(qSt, tg)); } }
      catch { renderer.setRenderTarget(null); } }
    mU.qA.value.set(onA && qSt ? amt : 0, onB && qSt ? amt : 0);
  }
  const pkMask = new PersonMask();   // #745 loaded on first PERSON KEY
  const qd = { want: 0, t: 0, c: Object.assign(document.createElement('canvas'), { width: 256, height: 144 }), last: '', lastT: 0 };   // #743 tablet DESK page
  let outT = 0;   // #519 last program frame: the desk says when DirroVJ is waiting for the Quest
  function output(questTex, now, W, H) {
    outT = now;
    const dt = Math.min(0.1, lastT ? (now - lastT) / 1000 : 0.016); lastT = now;
    if (D.fadeTo != null) { const step = dt * 1000 / Math.max(50, D.fadeMs); D.x += Math.sign(D.fadeTo - D.x) * step; if (Math.abs(D.fadeTo - D.x) <= step) { D.x = D.fadeTo; D.fadeTo = null; post(); } }
    if ((D.cue === 'a' && D.x <= 0) || (D.cue === 'b' && D.x >= 1)) { D.cue = ''; post(); }   // #557 the T-bar reached the cued bus: it is LIVE now, CUE ends
    const onAir = (D.x < 1 ? [D.a] : []).concat(D.x > 0 ? [D.b] : []), cueSrc = D.cue ? D[D.cue] : '';
    const used = cueSrc && !onAir.includes(cueSrc) ? onAir.concat([cueSrc]) : onAir;   // a cued source is drawn too (FRACTAL, DANCER, COMICS)
    { const want = used.includes('led') && D.ledKind !== 'pano', tn = performance.now();   // #740 ask the Quest for its CYCLOWALL picture while the bus is used
      if ((want && tn - cycAskT > 2500) || (!want && cycAskOn)) { const L = getLink(); if (L && L.isOpen) L.send('ctl', { k: 'vjcyc', on: want }); cycAskT = tn; cycAskOn = want; } }
    analyse(dt, now);   // #662 the master tempo runs whatever is on the buses
    dvTick();   // #707 AUTO scene steps on the bar
    apTick();   // #743 AUTOPILOT
    dvTime();   // #710 AUTO DIRROVERSE every N seconds
    dvZoom();   // #711 AUTO ZOOM wide > mid > close
    if (used.includes('fractal')) fractal(dt, now);
    if (dzNeed(used)) dz.render(now);
    if (ho && used.includes('holo')) ho.render(now);   // #668 HOLO+CAM draws her itself (in bind)
    if (castV.srcObject) { if (used.includes('cast')) { if (castV.paused) castV.play().catch(() => {}); } else if (!castV.paused) castV.pause(); }   // #667
    { const hv = ho && ho.player && ho.player.video;   // #666 off air = no decoding: the holo atlas and the DirroVerse loop pause when no bus (or CUE) shows them
      if (hv && hv.src) { if (hoNeed(used)) { if (hv.paused) hv.play().catch(() => {}); } else if (!hv.paused) hv.pause(); }
      if (dvx) dvx.active(used.includes('dverse')); }   // #573   // #550 only while the T-bar shows her bus, or REC runs
    comics.tick(questTex, now, dt); comicTex = used.includes('comic') ? comics.render(W, H) : null;   // #516
    mU.kA.value = D.x < 1 ? bind(D.a, mU.tA, mU.fA.value, W, H, questTex, now) : 0;
    mU.kB.value = D.x > 0 ? bind(D.b, mU.tB, mU.fB.value, W, H, questTex, now) : 0;
    { const G = D.wg, on = Math.abs(G.ev) > 0.001 || Math.abs(G.gam - 1) > 0.001 || Math.abs(G.tint) > 0.001 || Math.abs(G.temp) > 0.001; mU.wg.value.set(G.ev, G.gam, G.tint, G.temp); mU.wB.value.set(on && D.a === 'webcam' ? 1 : 0, on && D.b === 'webcam' ? 1 : 0); if (dvx && dvx.camGrade) dvx.camGrade(G); }   // #741, #744 the webcam inside the DirroVerse windows too
    {   // #745 PERSON KEY: step the mask (20 a second at most), place the cut-out
      const P = D.pk, U = mU, v = fixed.video, inWin = pkWin(), ok = P.on && !inWin && fixed.on && v && v.videoWidth && pkMask.tex;   // #752 in the windows instead when DIRROVERSE is up
      if (dvx && (D.dv.pkWin || false) !== inWin) { D.dv.pkWin = inWin; dvx.refreshOrig(); }
      if ((P.on || (shown('dverse') && (holoWin() || bbdWin()))) && fixed.on && v) pkMask.step(v, now);   // #747 HOLOEDGE / #776 billboard uses the same mask
      if (shown('dverse') && (holoWin() || pkWin()) && pkMask.state === 'off') pkMask.load().then(() => post());
      U.pkOn.value.set(ok ? 1 : 0, P.holo ? 1 : 0, now / 1000, P.mir ? 1 : 0);
      if (ok) { const h = P.s, w = h * (v.videoWidth / v.videoHeight) / (W / H); U.pkR.value.set(P.x, 1 - P.y, w, h); U.tP.value = camTex; U.tPM.value = pkMask.tex;
        const G = D.wg; U.wg.value.set(G.ev, G.gam, G.tint, G.temp || 0); }
    }
    mU.x.value = D.x; mU.tr.value = D.tr === 'down' ? 1 : D.tr === 'up' ? 2 : 0; drzTick(now, W / H); mgSet(); questMatch(questTex, now);
    renderer.setRenderTarget(null); renderer.render(mSc, oc);
    if (lsc.on) { lsc.tick(dt); lscTex.needsUpdate = true; const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(lscSc, oc); renderer.autoClear = ac; }   // #556 local scroller over the program (no Quest)
    if (moon.on) { moonMesh.scale.x = H / W; const ac = renderer.autoClear; renderer.autoClear = false; renderer.render(moonSc, oc); renderer.autoClear = ac; }   // #724 MOON CASE: the Moon, top right of the program
    if (peers && now - pvT > 250 && cueSrc) {   // #557 CUE: the cued bus alone into a small target, read back for the desk monitor (Twitch / DirroTV keep the program)
      pvT = now;
      try {
        mU.kA.value = bind(cueSrc, mU.tA, mU.fA.value, W, H, questTex, now); mU.kB.value = 0; mU.x.value = 0; mU.qA.value.set(cueSrc === 'quest' ? mU.qA.value.x || mU.qA.value.y : 0, 0); mU.wB.value.set(cueSrc === 'webcam' && (mU.wB.value.x || mU.wB.value.y) ? 1 : 0, 0);
        renderer.setRenderTarget(pvRT); renderer.render(mSc, oc); renderer.readRenderTargetPixels(pvRT, 0, 0, PVW, PVH, pvBuf); renderer.setRenderTarget(null);
        const row = PVW * 4; for (let y = 0; y < PVH; y++) pvImg.data.set(pvBuf.subarray((PVH - 1 - y) * row, (PVH - y) * row), y * row);
        pv.getContext('2d').putImageData(pvImg, 0, 0); bc.postMessage({ k: 'pv', img: pv.toDataURL('image/jpeg', 0.7), cue: D.cue });
      } catch (e) { console.warn('cue preview', e); }
    }
    if (qd.want > now && now - qd.t > 1000) { qd.t = now; try { qd.c.getContext('2d').drawImage(renderer.domElement, 0, 0, 256, 144); const L = getLink(); if (L && L.isOpen) L.send('ctl', { k: 'vjdesk', img: qd.c.toDataURL('image/jpeg', 0.6) }); } catch {} }   // #743 the tablet DESK page's program thumbnail
    if (peers && now - pvT > 250) { pvT = now; try { pv.getContext('2d').drawImage(renderer.domElement, 0, 0, PVW, PVH); bc.postMessage({ k: 'pv', img: pv.toDataURL('image/jpeg', 0.6) }); } catch {} }
  }
  // ---- scroller desk
  function enqueue(src, who, t, id) {
    t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 140); if (!t) return;
    if (id && queue.some(q => q.ext === id)) return;
    queue.unshift({ id: qid++, ext: id || null, src, who: who || '', t, at: Date.now() }); if (queue.length > 80) queue.length = 80; post();
  }
  const chat = new TwitchChat(what => {
    D.chat = chat.status;
    if (what !== 'status') { const m = chat.msgs[chat.msgs.length - 1]; if (m && !m.sys && m !== chat._last) { chat._last = m; enqueue('chat', m.name || '', (m.toks || []).map(k => k.t).join('')); } }
    post();
  });
  function chatChan() { return D.chQ || D.chDesk || ''; }   // #556 the Quest's channel while it sends one, else the desk's
  function chatFollow() { const c = chatChan(); if (c !== D.ch) { D.ch = c; chat.stop(); if (c) chat.start(c); post(); } }
  function onStu(m) {
    if ('sh' in m && JSON.stringify(m.sh) !== JSON.stringify(D.sh)) { D.sh = m.sh; post(); }   // #523 SHOWTIME! state from the Quest
    if (m.ch && m.ch !== D.chQ) { D.chQ = m.ch; chatFollow(); }
  }
  function onVjSms(m) { for (const [id, t] of m.items || []) enqueue('sms', 'HoloSMS', t, 'sms:' + id); }
  // #556 no Quest link: approved lines go to a sine scroller drawn over DirroVJ's own program (all buses, Twitch, DirroTV); CLEAR on the desk stops it
  const lsc = new Scroller(); lsc.save = () => {};
  const lscTex = new THREE.CanvasTexture(lsc.canvas); lscTex.colorSpace = THREE.SRGBColorSpace; lscTex.generateMipmaps = false; lscTex.minFilter = THREE.LinearFilter;
  const lscSc = new THREE.Scene(); { const h = 2 * (1280 * 128 / 768) / 720, m = new THREE.Mesh(new THREE.PlaneGeometry(2, h), new THREE.MeshBasicMaterial({ map: lscTex, transparent: true, depthTest: false, depthWrite: false })); m.position.y = -1 + h / 2 + 0.03; m.frustumCulled = false; lscSc.add(m); }
  // #724 MOON CASE: the Moon over the program (desk mooncase.js sends {k:'moon', on, v}); v = how much is still lit, eaten by a shadow disc from the left
  const moon = { on: false, v: -1, cv: document.createElement('canvas') }; moon.cv.width = moon.cv.height = 256;
  const moonTex = new THREE.CanvasTexture(moon.cv); moonTex.colorSpace = THREE.SRGBColorSpace;
  const moonSc = new THREE.Scene(), moonMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), new THREE.MeshBasicMaterial({ map: moonTex, transparent: true, depthTest: false, depthWrite: false }));
  moonMesh.geometry.translate(-0.18, -0.18, 0); moonMesh.position.set(0.97, 0.93, 0); moonMesh.frustumCulled = false; moonSc.add(moonMesh);
  function drawMoon(v) {
    const g = moon.cv.getContext('2d'), c = 128, r = 96; g.clearRect(0, 0, 256, 256);
    const halo = g.createRadialGradient(c, c, r * 0.9, c, c, 126); halo.addColorStop(0, `rgba(220,230,255,${0.35 * v})`); halo.addColorStop(1, 'rgba(220,230,255,0)');
    g.fillStyle = halo; g.fillRect(0, 0, 256, 256);
    const disc = g.createRadialGradient(c - 30, c - 30, 10, c, c, r); disc.addColorStop(0, '#fbf8ef'); disc.addColorStop(1, '#c9c4b6');
    g.save(); g.beginPath(); g.arc(c, c, r, 0, 7); g.clip(); g.fillStyle = disc; g.fillRect(0, 0, 256, 256);
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 22; i++) { const x = c + (rnd() - 0.5) * 1.7 * r, y = c + (rnd() - 0.5) * 1.7 * r, rr = 4 + rnd() * 16; g.fillStyle = `rgba(120,112,98,${0.18 + rnd() * 0.2})`; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(6,8,22,0.94)'; g.beginPath(); g.arc(c - 2 * r * v, c, r * 1.04, 0, 7); g.fill(); g.restore();
    moonTex.needsUpdate = true;
  }
  const questLinked = () => { const L = getLink(); return !!(L && L.isOpen); };
  function approve(id, t) {
    const q = id != null ? queue.find(x => x.id === id) : null, text = q ? q.t : t; if (!text) return;
    const L = getLink(); if (L && L.isOpen) L.send('ctl', { k: 'vjsine', t: text });
    else { lsc.start(text); D.lsc = text; }
    if (q) { q.sent = Date.now(); queue.splice(queue.indexOf(q), 1); queue.push(q); }
    post();
  }
  // ---- LINE IN
  // #687 (owner, 11 Nov: Bluetooth music from this laptop goes bad once DirroVJ runs) opening a Bluetooth headset's microphone makes
  // Windows switch that headset / speaker from its music profile (A2DP, stereo) to the phone-call one (Hands-Free: mono, muffled),
  // for every app. So with no input picked, DirroVJ takes the first input that is not Bluetooth; if there is none it opens nothing.
  const isBt = d => /hands-?free|bluetooth|\bbt\b|headset|airpods|buds|wh-1000|bose|jbl/i.test(d.label || '');
  async function inputId() {
    if (D.lineDev) return D.lineDev;
    let ds = []; try { ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'); } catch {}
    if (!ds.length || ds.every(d => !d.label)) return undefined;   // no labels yet (no permission): the default, as before
    const def = ds.find(d => d.deviceId === 'default');
    if (def && !isBt(def)) return undefined;
    const ok = ds.find(d => d.deviceId !== 'default' && d.deviceId !== 'communications' && !isBt(d));
    return ok ? ok.deviceId : null;   // null = only Bluetooth inputs: leave them alone
  }
  let lineTrack = null;
  async function setAudio(src, dev) {
    D.audio = src; D.lineDev = dev || D.lineDev; D.lineErr = '';
    if (lineTrack) { lineTrack.stop(); lineTrack = null; }
    if (src === 'line') {
      const id = await inputId(); if (id === null) { D.lineErr = 'No LINE IN: the only input is a Bluetooth mic, and opening it would drop Bluetooth speakers / headphones to phone-call sound. Plug in a line in / USB audio, or pick the Bluetooth one by hand.'; D.audio = 'quest'; onAudio && onAudio(); post(); return; }
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 } }); lineTrack = s.getAudioTracks()[0]; }
      catch (e) { D.lineErr = e.message; D.audio = 'quest'; }
    }
    onAudio && onAudio(); post();
  }
  let onAudio = null;
  // #556 automatic LINE IN: when the desk is on QUEST sound but no Quest sound has come for 3 s, this laptop's input (the picked one, else the
  // default) stands in for Twitch, DirroTV and BEAT; it is let go as soon as the Quest's sound is back. The DIRROVJ page may ask once for the mic.
  let autoTrack = null, autoBusy = false, qGoneT = 0;
  const qAudio = () => { const t = getQuestAudio && getQuestAudio(); return t && t.readyState === 'live' ? t : null; };
  const liveAudio = () => (D.audio === 'line' && lineTrack && lineTrack.readyState === 'live' ? lineTrack : null) || qAudio() || (autoTrack && autoTrack.readyState === 'live' ? autoTrack : null);
  setInterval(async () => {
    const now = performance.now(), q = qAudio();
    if (q || D.audio !== 'quest' || D.tempo !== 'line') { qGoneT = 0; if (autoTrack) { autoTrack.stop(); autoTrack = null; D.audioAuto = false; onAudio && onAudio(); post(); } return; }   // #688 the automatic LINE IN only while the tempo is on LINE IN (TAP = no mic at all)
    if (!qGoneT) qGoneT = now;
    if (autoTrack || autoBusy || now - qGoneT < 3000) return;
    autoBusy = true;
    const id = await inputId(); if (id === null) { D.lineErr = 'automatic LINE IN skipped: only a Bluetooth mic (it would drop Bluetooth sound to phone-call quality)'; qGoneT = performance.now() + 57000; autoBusy = false; post(); return; }
    try { const s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { ideal: id } : undefined, echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 } });
      if (qAudio() || D.audio !== 'quest') s.getTracks().forEach(t => t.stop()); else { autoTrack = s.getAudioTracks()[0]; D.audioAuto = true; D.lineErr = ''; onAudio && onAudio(); post(); } }
    catch (e) { D.lineErr = 'automatic LINE IN: ' + e.message; qGoneT = now + 27000; post(); }   // try again in 30 s
    finally { autoBusy = false; }
  }, 1000);
  let devCache = null, devT = 0;   // #518 the input list is asked for at most every 5 s (it was every state post)
  async function devices() { const now = performance.now(); if (devCache && now - devT < 5000) return devCache; devT = now; try { devCache = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput').map(d => [d.deviceId, d.label || 'Input']); } catch { devCache = []; } return devCache; }
  // ---- the control window
  const bc = new BroadcastChannel('dirrovj'); let peers = 0, postT = 0;
  // #729 the laptop's cameras for the desk's WEBCAM list (names appear once the browser has been allowed a camera)
  let camCache = [], camT = -1e9;
  async function cams() {
    const now = performance.now(); if (now - camT < 4000) return camCache; camT = now;
    try { camCache = (fixed.devList ? await fixed.devList() : []).map((d, i) => ({ id: d.deviceId, label: (d.label || 'Camera ' + (i + 1)).replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)/i, '') })).filter(d => d.id); } catch { camCache = []; }
    return camCache;
  }
  async function post() {
    const now = performance.now(); if (now - postT < 60) { clearTimeout(post.t); post.t = setTimeout(post, 70); return; } postT = now;
    D.dv.gearSt = gearSt();   // #707
    D.qlink = questLinked(); if (!D.qlink && D.chQ) { D.chQ = ''; chatFollow(); }   // #556 the Quest's chat channel only counts while it is linked
    bc.postMessage({ k: 'state', D: { ...D, fr: { ...D.fr } }, tw: studioCtl && studioCtl.twState ? studioCtl.twState() : null, air: studioCtl && studioCtl.airState ? studioCtl.airState() : null, prec: studioCtl && studioCtl.prec ? studioCtl.prec.state() : null, queue, devs: await devices(), cams: await cams(), cam: fixed.devId ? fixed.devId() : '', sources: SOURCES, C: comics.state(), live: outT > 0 && performance.now() - outT < 3000 });
  }
  bc.onmessage = e => {
    const m = e.data || {}; peers = 1;
    if (!e.fromQuest && m.k && m.k !== 'hello' && m.k !== 'tw' && studioCtl && studioCtl.take) studioCtl.take();   // (#735 a tablet press is not a desk press)   // #697 a desk press while the Quest has DIRROVJ off: the desk has the show again
    if (m.k === 'hello') { post(); if (!m.again) comics.sendList(); }
    else if (m.k === 'cx') comics.onMsg(m);   // #516 DirroComics
    else if (m.k === 'dz') { const p = dzLoad(); if (p) p.then(z => z && z.onMsg(m)); }
    else if (m.k === 'holo') { hoLoad().onMsg(m); if (m.op === 'gram' || m.op === 'perf' || m.op === 'speed' || m.op === 'restart') setTimeout(holoGram, m.op === 'perf' ? 1500 : 50); }   // #573 HOLO panel, #575 tell the phones at once   // #550 DANCER panel and DANCER CLIPS
    else if (m.k === 'tw') { if (studioCtl) { if (m.op === 'key') studioCtl.setTwKey(m.key); else studioCtl.twToggle(m.key); } post(); }   // #532 Twitch key + GO LIVE on the VJ desk
    else if (m.k === 'media') {   // #532 / #533 IMAGES / VIDEOS / PANOS clip decks
      const { folder, name } = m; if (!folder || !name) return;
      D.media = folder + '/' + name;
      const live = D.x < 0.5 ? 'a' : 'b', off = live === 'a' ? 'b' : 'a', liveLed = D[live] === 'led' && (D.x <= 0 || D.x >= 1), actBus = liveLed ? live : off;   // #743 a library pick goes to the bus that is off air (CUE), never straight to air; with the CYCLOWALL already live the clip changes there
      if (!liveLed) D.cue = off;
      if (folder === 'Images' || folder === 'Video') {
        D.ledKind = 'clip'; D[actBus] = 'led'; qcy.mediaT = performance.now(); post();   // #740 a desk pick wins over the Quest's wall
        media.getFile(folder, name).then(f => {
          if (!f) return;
          led.play(f, true);
          if (studioCtl && studioCtl.setVisuals) studioCtl.setVisuals();
          post();
        }).catch(() => {});
      } else if (folder === 'Pano' || folder === 'Video pano') {
        D.ledKind = 'pano'; D[actBus] = 'led';
        if (studioCtl && studioCtl.pickPano) studioCtl.pickPano(folder, name);
        const L = getLink(); if (L && L.isOpen && D.sh && D.sh.o && !D.sh.o.dome) L.send('ctl', { k: 'vjshow', cam: '', opt: 'dome', v: true });
        post();
      }
    }
    else if (m.k === 'panoYaw') { D.panoYaw = Math.max(0, Math.min(360, +m.v || 0)); if (studioCtl && studioCtl.setPanoYaw) studioCtl.setPanoYaw(D.panoYaw); post(); }
    else if (m.k === 'prec') { const P = studioCtl && studioCtl.prec; if (!P) bc.postMessage({ k: 'cxmsg', t: 'PROGRAM REC: only on the DirroVJ page' }); else if (m.op === 'start') P.start(m.res); else if (m.op === 'stop') P.stop(); post(); }   // #751
    else if (m.k === 'show') {
      if (m.cam === 'pcam' && !fixed.on && fixed.start) fixed.start().catch(() => {});
      if (m.cam) { const act = D.x < 0.5 ? 'a' : 'b'; if (D[act] === 'webcam') { D[act] = 'quest'; post(); } }
      const L = getLink(); if (L && L.isOpen) L.send('ctl', { k: 'vjshow', cam: m.cam || '', opt: m.opt || '', v: !!m.v, render: m.render || '' });   // #748 render: laptop | quest else bc.postMessage({ k: 'cxmsg', t: 'SHOWTIME!: no Quest link' });
    }   // #523 / #530
    else if (m.k === 'bus' && m.v === 'performer') bc.onmessage({ data: { ...m, v: perfSrc() }, fromQuest: e.fromQuest });   // #743 PERFORMER = the library's pick
    else if (m.k === 'perf') {   // #743 the library picked a dance (DANCER) or a performer (HOLO), or PERFORMERCAM+ changed: buses holding a performer follow
      if (m.kind === 'dancer' || m.kind === 'holo') D.perf.kind = m.kind; if (m.cam != null) D.perf.cam = !!m.cam;
      try { localStorage.setItem('vire.vjPerf', JSON.stringify(D.perf)); } catch {}
      const src = perfSrc(), held = ['a', 'b'].filter(b => PERF_SRC.includes(D[b]));
      for (const b of held) if (D[b] !== src) bc.onmessage({ data: { k: 'bus', bus: b, v: src }, fromQuest: e.fromQuest });
      if (!held.length && m.place) { const off = D.x < 0.5 ? 'b' : 'a'; bc.onmessage({ data: { k: 'bus', bus: off, v: src }, fromQuest: e.fromQuest }); D.cue = off; }
      post(); }
    else if (m.k === 'pk') {   // #745 PERSON KEY
      const v = m.v || {}; for (const k of ['on', 'holo', 'mir']) if (v[k] != null) D.pk[k] = !!v[k]; if (v.x != null) D.pk.x = Math.max(0, Math.min(1, +v.x)); if (v.y != null) D.pk.y = Math.max(0, Math.min(1, +v.y)); if (v.s != null) D.pk.s = Math.max(0.2, Math.min(2, +v.s));
      if (m.reset) Object.assign(D.pk, { x: 0.5, y: 0.5, s: 0.9 });
      if (D.pk.on) { if (!fixed.on && fixed.start) fixed.start().catch(() => {}); pkMask.load().then(st => { D.pk.st = st === 'ready' ? '' : 'mask: ' + (pkMask.err || st); post(); }); }
      try { localStorage.setItem('vire.vjPk', JSON.stringify({ holo: D.pk.holo, mir: D.pk.mir, x: D.pk.x, y: D.pk.y, s: D.pk.s })); } catch {} post(); }
    else if (m.k === 'ap') { if (m.v) for (const k of Object.keys(D.ap)) if (m.v[k] != null) D.ap[k] = k === 'bars' ? ([8, 16, 32].includes(+m.v[k]) ? +m.v[k] : D.ap.bars) : !!m.v[k];   // #743 AUTOPILOT
      try { localStorage.setItem('vire.vjAp', JSON.stringify(D.ap)); } catch {} apApply(); post(); }
    else if (m.k === 'bus') { if (SOURCES.includes(m.v)) { if (m.v === 'webcam' && !fixed.on && fixed.start) fixed.start().catch(() => {}); if (m.v === 'dancer') dzLoad(); if (m.v === 'holo') hoLoad(); if (m.v === 'dzcam') { if (!fixed.on && fixed.start) fixed.start().catch(() => {}); dzLoad(); } if (m.v === 'hocam') { if (!fixed.on && fixed.start) fixed.start().catch(() => {}); hoLoad(); } if (m.v === 'dverse') { const x = dvGet(); if (!D.dv.sets.length) x.list(); } D[m.bus === 'b' ? 'b' : 'a'] = m.v; } post(); }
    else if (m.k === 'x') { D.x = Math.max(0, Math.min(1, +m.v)); D.fadeTo = null; post(); }
    else if (m.k === 'tr') { D.tr = ['mix', 'down', 'up'].includes(m.v) ? m.v : 'mix'; try { localStorage.setItem('vire.vjTr', D.tr); } catch {} post(); }   // #735 T-bar: MIX / WIPE ↓ / WIPE ↑
    else if (m.k === 'cue') { const b = m.bus === 'a' || m.bus === 'b' ? m.bus : ''; const live = b && ((b === 'a' && D.x <= 0) || (b === 'b' && D.x >= 1)); D.cue = !b || live || D.cue === b ? '' : b; post(); }   // #557 tap = CUE, tap again = out of CUE; the fully live bus can't be cued
    else if (m.k === 'cut') { D.x = D.x < 0.5 ? 1 : 0; D.fadeTo = null; post(); }
    else if (m.k === 'auto') { D.fadeMs = +m.ms || D.fadeMs; D.fadeTo = D.x < 0.5 ? 1 : 0; post(); }
    else if (m.k === 'fr') { Object.assign(D.fr, m.v || {}); try { localStorage.setItem('vire.vjFr', JSON.stringify(D.fr)); } catch {} post(); }
    else if (m.k === 'mg') { const G = D.mg, v = m.reset ? { ev: 0, gam: 1, tint: 0, temp: 0, gm: 0 } : (m.v || {});   // #711 MASTER GRADE
      if (v.temp != null) G.temp = Math.max(-1, Math.min(1, +v.temp || 0)); if (v.gm != null) G.gm = Math.max(-1, Math.min(1, +v.gm || 0));   // #743
      if (v.ev != null) G.ev = Math.max(-3, Math.min(3, +v.ev || 0)); if (v.gam != null) G.gam = Math.max(0.4, Math.min(2.5, +v.gam || 1));
      if (v.hue != null) G.hue = ((+v.hue || 0) % 360 + 360) % 360; if (v.tint != null) G.tint = Math.max(0, Math.min(1, +v.tint || 0));
      try { localStorage.setItem('vire.vjMg', JSON.stringify(G)); } catch {} post(); }
    else if (m.k === 'wg') { const G = D.wg, v = m.reset ? { ev: 0, gam: 1, temp: 0, tint: 0 } : (m.v || {});   // #741 WEBCAM grade
      if (v.ev != null) G.ev = Math.max(-2, Math.min(2, +v.ev || 0)); if (v.gam != null) G.gam = Math.max(0.5, Math.min(2, +v.gam || 1)); if (v.tint != null) G.tint = Math.max(-1, Math.min(1, +v.tint || 0)); if (v.temp != null) G.temp = Math.max(-1, Math.min(1, +v.temp || 0));
      try { localStorage.setItem('vire.vjWg', JSON.stringify(G)); } catch {} post(); }
    else if (m.k === 'drz') { if (m.go) drzStart(performance.now()); else { Object.assign(D.drz, m.v || {}); try { localStorage.setItem('vire.vjDrz', JSON.stringify(D.drz)); } catch {} } post(); }   // #704
    else if (m.k === 'pump') { pulse = 1; D.kick++; }   // #508 the VJ's own hit
    else if (m.k === 'tap') { tempoTap(performance.now()); post(); }   // #662 TAP (button or T)
    else if (m.k === 'tempo') { D.tempo = m.v === 'tap' ? 'tap' : 'line'; if (D.tempo === 'line') tClock.kicks.length = 0; try { localStorage.setItem('vire.vjTempo', D.tempo); } catch {} post(); }   // #688 remembered
    else if (m.k === 'nudge') { if (D.bpm > 0) D.bpm = Math.max(40, Math.min(220, Math.round((D.bpm + (+m.d || 0)) * 10) / 10)); post(); }
    else if (m.k === 'tvpair') { if (studioCtl && studioCtl.tvPair) studioCtl.tvPair(String(m.code || '')).then(t => bc.postMessage({ k: 'cxmsg', t })).catch(e => bc.postMessage({ k: 'cxmsg', t: 'DirroTV: ' + e.message })); }   // #662 SOLO: pair a TV from the desk
    else if (m.k === 'gram') { gramHost().setOn(!!m.on); gramSt(); setTimeout(holoGram, 300); return; }   // #674
    else if (m.k === 'wcam') { if (fixed.useDev) fixed.useDev(String(m.id || '')).catch(() => {}).then(() => { camT = -1e9; post(); }); }   // #729 pick the webcam by name
    else if (m.k === 'cast') { if (m.op === 'stop') setCast(null); else if (m.op === 'crop' && m.v) { for (const k of ['l', 'r', 't', 'b']) if (m.v[k] != null) D.cast[k] = Math.max(0, Math.min(0.45, +m.v[k] || 0)); try { localStorage.setItem('vire.vjCast', JSON.stringify({ l: D.cast.l, r: D.cast.r, t: D.cast.t, b: D.cast.b })); } catch {} } post(); }   // #667
    else if (m.k === 'hp') { if (m.reset) Object.assign(D.hp, HP0); else if (m.v) for (const k of Object.keys(HP0)) if (m.v[k] != null) D.hp[k] = typeof HP0[k] === 'boolean' ? !!m.v[k] : +m.v[k];   // #668
      try { localStorage.setItem('vire.vjHp', JSON.stringify(D.hp)); } catch {} post(); }
    else if (m.k === 'dv') {   // #662 DirroVerse
      const x = dvGet();
      if (m.act === 'list') x.list();
      else if (m.act === 'zoom') { D.dv.zm = m.v == null ? D.dv.zm === false : !!m.v; DVZ.t0 = performance.now(); dvSave(); post(); }   // #711
      else if (m.act === 'nozoom') { D.dv.nz = m.v == null ? !D.dv.nz : !!m.v; dvSave(); post(); }
      else if (m.act === 'load') { DVZ.nextMan = true; DVZ.set = ''; if (m.verse != null) { D.dv.verse = String(m.verse); dvSave(); } x.load(String(m.set || '')); if (!fixed.on && fixed.start) fixed.start().catch(() => {}); }
      else if (m.act === 'csize') { D.dv.cs = Math.max(0.4, Math.min(3, +m.v || 1)); dvSave(); post(); }   // #749 WEBCAM SIZE in the windows
      else if (m.act === 'fcase') { D.dv.fcase = m.v == null ? !D.dv.fcase : !!m.v; dvSave(); post(); }   // #776 FLIGHT CASE below the decks for waist-up shots
      else if (m.act === 'orig' || m.act === 'wmode') {   // #735 / #747 a scene's window: WEBCAM + GEAR, WEBCAM, ORIGINAL WINDOW or HOLOEDGE
        const n = String(m.set || ''), md = m.act === 'orig' ? (m.v ? 'orig' : 'cam') : String(m.v || ''); if (!n || !['cam', 'gear', 'orig', 'holo'].includes(md)) return;
        D.dv.wm = { ...(D.dv.wm || {}), [n]: md }; if (md !== 'orig') D.dv.cam = true; dvSave(); x.refreshOrig();
        if (md !== 'orig' && !fixed.on && fixed.start) fixed.start().catch(() => {});
        if (md === 'holo') pkMask.load().then(() => post());
        if (md === 'gear' || md === 'holo') { const a = air(), L = getLink(); if (a && a.link && L && L.isOpen && !linkCam()) { L.send('ctl', { k: 'vjshow', cam: 'pcam', opt: '', v: false }); bc.postMessage({ k: 'cxmsg', t: (md === 'holo' ? 'HOLOEDGE' : 'WEBCAM + GEAR') + ': SHOWTIME! switched to WEBCAM so the Quest draws the gear strip' }); airC = null; } }
        post(); }
      else if (m.act === 'cam') { D.dv.cam = !!m.v; dvSave(); if (D.dv.cam && !fixed.on && fixed.start) fixed.start().catch(() => {}); post(); }
      else if (m.act === 'feed') {   // #707 WINDOWS: OFF / WEBCAM / WEBCAM + GEAR
        D.dv.cam = m.v !== 'off'; if (m.v === 'gear' || m.v === 'cam') D.dv.feed = m.v; dvSave();
        if (D.dv.cam && !fixed.on && fixed.start) fixed.start().catch(() => {});
        if (m.v === 'gear') { const a = air(), L = getLink(); if (a && a.link && L && L.isOpen && !(a.mode === 'cam' || a.mode === 'dj' || a.mode === 'key')) { L.send('ctl', { k: 'vjshow', cam: 'pcam', opt: '', v: false }); bc.postMessage({ k: 'cxmsg', t: 'WEBCAM + GEAR: SHOWTIME! switched to WEBCAM so the Quest draws the gear from the webcam' }); airC = null; } }
        post(); }
      else if (m.act === 'verse') { DVZ.nextMan = true; DVZ.set = ''; const v = (D.dv.verses || []).find(y => y.name === m.name); D.dv.verse = v ? v.name : ''; dvSave(); const sc = dvScenes(); if (sc.length) { x.load(sc[0]); if (!fixed.on && fixed.start) fixed.start().catch(() => {}); } else post(); }
      else if (m.act === 'step') (DVZ.nextMan = true, dvStep(+m.d < 0 ? -1 : 1));
      else if (m.act === 'auto') { D.dv.auto = [0, 8, 16, 32].includes(+m.v) ? +m.v : 0; if (D.dv.auto) D.dv.ta = false; dvSave(); post(); }
      else if (m.act === 'tauto') dvAutoSet({ on: m.v == null ? 'toggle' : !!m.v });   // #710
      else if (m.act === 'tsec') dvAutoSet({ sec: +m.v });
      else if (m.act === 'hold') { D.dv.hold = m.v == null ? !D.dv.hold : !!m.v; post(); }
      else if (m.act === 'arrive') x.arrive(String(m.file || ''));
      else if (m.act === 'stopArr') { D.dv.playing = ''; post(); }
      else if (m.act === 'render') x.renderArrival(String(m.name || '').slice(0, 40));
      else if (m.act === 'look') { if (m.match != null) D.dv.match = Math.max(0, Math.min(1, +m.match || 0)); if (m.qm != null) D.dv.qm = !!m.qm; dvSave(); post(); }   // #664 / #712   // #664 webcam palette match to the plate
    }
    else if (m.k === 'approve') approve(m.id);
    else if (m.k === 'reject') { const i = queue.findIndex(x => x.id === m.id); if (i >= 0) queue.splice(i, 1); post(); }
    else if (m.k === 'say') approve(null, String(m.t || '').slice(0, 120));
    else if (m.k === 'audio') setAudio(m.v, m.dev);
    else if (m.k === 'chan') { D.chDesk = String(m.v || '').replace(/^#/, '').trim().toLowerCase().slice(0, 40); try { localStorage.setItem('vire.vjChat', D.chDesk); } catch {} chatFollow(); }   // #556
    else if (m.k === 'moon') { moon.on = !!m.on; const v = Math.max(0, Math.min(1, +m.v || 0)); if (v !== moon.v) { moon.v = v; drawMoon(v); } }   // #724
    else if (m.k === 'lsc') { lsc.stop(); D.lsc = ''; post(); }   // #556 CLEAR the local scroller
  };
  setInterval(() => { if (peers) post(); }, 1500);
  setTimeout(apApply, 0);   // #743 the hidden per-feature autos follow AUTOPILOT from the start
  if (D.a === 'dancer' || D.b === 'dancer') dzLoad();
  setTimeout(chatFollow, 1500);   // #556 the desk's own chat channel, if no Quest sends one
  // #519 the Quest hasn't turned DirroVJ on (no program frames): keep DirroComics editing alive (desk preview, grabs, AUTO).
  // tick() draws only into its own render targets, never to the screen, so it doesn't fight the camera page's own drawing.
  let idleT = 0; setInterval(() => { const now = performance.now(); if (now - outT < 1000 || !peers) return; if (dzNeed([])) try { dz.render(now); } catch (e) { console.warn('dancer idle', e); }   // #550 REC with no program frames
    const dt = idleT ? Math.min(0.25, (now - idleT) / 1000) : 0.12; idleT = now; try { comics.tick(null, now, dt); } catch (e) { console.warn('comics idle', e); } }, 120);
  const camWanted = () => !!(D.pk && D.pk.on) || shown('webcam') || shown('hocam') || shown('dzcam') || (shown('dverse') && !!D.dv.cam);   // #716 studio.js opens / closes the webcam from this
  // #735 the tablet's DIRROVERSE page: the scene list (with whether each has a plate loop), a small picture of each, what is loaded / next / on air
  const dvR = { L: null, sent: new Set(), last: '', lastT: 0, has: new Map(), hasT: 0, busy: false };
  async function dvRemoteTick() {
    const L = getLink(); if (!(L && L.isOpen)) { dvR.L = null; return; }
    if (dvR.L !== L) { dvR.L = L; dvR.sent.clear(); dvR.last = ''; }
    const dv = D.dv || {}, sets = dv.sets || [], now = performance.now();
    if (sets.length && now - dvR.hasT > 60000 && !dvR.busy) { dvR.busy = true; dvR.hasT = now;   // which scenes can play (a plate loop), once a minute
      Promise.all(sets.map(n => fetch(`${DV_STUDIO}/api/set/${encodeURIComponent(n)}/files`).then(r => r.json()).then(j => dvR.has.set(n, (j.files || []).includes('plate_loop.mp4') ? 1 : 0)).catch(() => {}))).finally(() => { dvR.busy = false; dvR.last = ''; }); }
    const st = { k: 'vjdvs', set: dv.set || '', next: dv.next || '', loading: dv.loading || '', status: dv.status || '', verse: dv.verse || '', a: D.a, b: D.b, x: Math.round(D.x * 100) / 100, list: sets.map(n => [n, dvR.has.has(n) ? dvR.has.get(n) : null]) };
    const js = JSON.stringify(st); if (js !== dvR.last || now - dvR.lastT > 5000) { dvR.last = js; dvR.lastT = now; L.send('ctl', st); }
    const n = sets.find(x => !dvR.sent.has(x)); if (n && !dvR.thumbBusy) { dvR.thumbBusy = true; dvR.sent.add(n);   // one small picture a second
      try { const im = new Image(); im.crossOrigin = 'anonymous'; im.src = `${DV_STUDIO}/api/plateframe?name=${encodeURIComponent(n)}&t=0&w=240`; await im.decode();
        const c = document.createElement('canvas'); c.width = 192; c.height = Math.round(192 * im.naturalHeight / im.naturalWidth) || 108; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        const l2 = getLink(); if (l2 && l2.isOpen) l2.send('ctl', { k: 'vjdvt', n, img: c.toDataURL('image/jpeg', 0.7) }); } catch { } finally { dvR.thumbBusy = false; } }
  }
  setInterval(() => { dvRemoteTick().catch(() => {}); }, 1000);
  // #743 the tablet's DESK page: buses, AUTO / CUT, AUTOPILOT, the scroller queue's top lines; commands come back as 'qdesk'
  setInterval(() => {
    const L = getLink(); if (!(L && L.isOpen)) return; const now = performance.now();
    const st = { k: 'vjdesk', a: D.a, b: D.b, x: Math.round(D.x * 100) / 100, cue: D.cue, perf: D.perf, ap: { on: D.ap.on, bars: D.ap.bars, left: D.apLeft || 0 }, bpm: D.bpm || 0, q: queue.filter(q => !q.sent).slice(0, 4).map(q => ({ id: q.id, src: q.src, who: q.who, t: q.t })) };
    const js = JSON.stringify(st); if (js !== qd.last || now - qd.lastT > 4000) { qd.last = js; qd.lastT = now; L.send('ctl', st); }
  }, 400);
  function onQdesk(m) {
    const run = d => bc.onmessage({ data: d, fromQuest: true });
    if (m.act === 'watch') { qd.want = performance.now() + 5000; qd.last = ''; return; }
    if (m.act === 'bus' && (m.bus === 'a' || m.bus === 'b') && (m.v === 'performer' || SOURCES.includes(m.v))) run({ k: 'bus', bus: m.bus, v: m.v });
    else if (m.act === 'xf') run({ k: 'x', v: Math.max(0, Math.min(1, +m.v || 0)) });   // #886 DirroVJdude pulls the T-bar
    else if (m.act === 'cut') run({ k: 'cut' });
    else if (m.act === 'auto') run({ k: 'auto', ms: D.fadeMs });
    else if (m.act === 'cue') run({ k: 'cue', bus: m.bus });
    else if (m.act === 'ap') run({ k: 'ap', v: m.v || {} });
    else if (m.act === 'approve') run({ k: 'approve', id: +m.id });
    else if (m.act === 'reject') run({ k: 'reject', id: +m.id });
    qd.last = '';
  }
  function onQdv(m) {   // the tablet: load a scene (and put DIRROVERSE on the off-air bus if it is on neither), or put it on a bus
    const run = d => bc.onmessage({ data: d, fromQuest: true });
    if (m.act === 'list') { if (!(D.dv.sets || []).length) run({ k: 'dv', act: 'list' }); }
    else if (m.act === 'bus' && (m.bus === 'a' || m.bus === 'b')) run({ k: 'bus', bus: m.bus, v: 'dverse' });
    else if (m.act === 'load' && m.set) { if (D.a !== 'dverse' && D.b !== 'dverse') run({ k: 'bus', bus: D.x < 0.5 ? 'b' : 'a', v: 'dverse' }); run({ k: 'dv', act: 'load', set: String(m.set) }); }
    dvR.last = '';
  }
  return { _pk: pkMask, onCyclo, onQdv, onQdesk, D, camWanted, dvAutoSet, dvState, post, output, setCast, needQuest, cleanPack, onStu, onVjSms, set onAudio(f) { onAudio = f; }, audioTrack: () => (D.audio === 'line' && lineTrack && lineTrack.readyState === 'live' ? lineTrack : null) || (autoTrack && autoTrack.readyState === 'live' ? autoTrack : null), queue, comics, onCx: m => { if (m.star) { comics.onStar(m.star); return; } if (m.blob) { comics.onMsg({ k: 'cx', op: 'add', files: [{ blob: m.blob, name: m.name || 'quest-rgbd' }] }); toBank(m.blob, m.name || 'quest-rgbd'); } else if (m.t) bc.postMessage({ k: 'cxmsg', t: 'Quest: ' + m.t }); }, _F: F };   // #520 GRAB RGB-D replies
}
