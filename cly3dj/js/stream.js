// #331 LIVE STREAM (owner): the Quest goes live on Twitch by itself, no PC, no BeamXR. WebRTC straight to Twitch's
// WHIP ingest (g.webrtc.live-video.net, checked from a web page on 13 Oct 2026: CORS passes, the stream key goes in
// the Authorization header). The sound is the MASTER bus only (after the master fader and limiter, with the MIC when
// it goes through the mixer), tapped before the headphone split, so CUE never reaches the stream. BeamXR records the
// headset's output, which carries the cue too.
// Picture sources: CARD (a Cly3DJ card with what is playing, nearly free), AVACAM (the DJ CAM robot shot, copied to
// 960 x 540 and read back without stalling the GPU), HEADSET (the Quest's own camera, sent as it comes, no
// rendering) and PHONE (the spectator phone's LIVE composite, passed on).
// #333 HEADSET CAM is mixed reality: the Quest camera picture with the gear drawn over it from that camera's point of
// view (offset from the centre eye, field of view and lag set on TOOLS > STREAM > CAM FIT, saved as 'vire.mrcam').
// Each camera frame's capture time (requestVideoFrameCallback) picks the head pose from a short history, so the gear
// doesn't swim against the picture. GEAR OFF sends the raw camera as before.
// The key is kept on this headset only (localStorage 'vire.twitchKey') and goes nowhere but the Twitch endpoint.
import { HOLO_GLSL, HOLO_COL } from './holofx.js';   // #745
import * as THREE from 'three';
import { drawChat, chatChannel } from './chat.js';
import { tvHost, tvNewKey, tvPairSend } from './net-link.js';   // #376 Cly3DTV

const TVK = 'vire.tv';
// #380 S8 STUDIO (owner's core redesign): the S8 (spectator page, fixed tripod camera) becomes the studio. The Quest draws only the scene, packs it
// with its matte into one 1920 x 720 frame (colour 1280 wide, a timestamp strip, the matte 624 wide at x 1296, like the #347 phone packer) and sends
// it with the master sound over the spectator link at 4.5 Mbit/s. The S8 puts its own backdrop behind it (NONE / DOME / its own copy of the LED
// clip), adds its camera (LIVE DJ!: your real room; LIVE KEY!: keyed), shows the result full screen (HDMI) and sends it to Twitch.
// Modes: 'show' (the SHOWTIME! camera pick: GOPRO / FRONT / FADERS; HEADSET CAM goes as it is, opaque), 'dj' (LIVE DJ!) and 'key' (LIVE KEY!):
// both drawn from the S8's calibrated pose. Studio ON closes the Fire Stick screen (#376) and GO LIVE goes through the S8; OFF = everything as before.
const STUK = 'vire.studio';
export const STUDIO_DEF = { on: false, mode: 'show', snd: true, local: false, trim: 0,   // #504 local: DirroVJ draws the SHOW scene itself (RENDER: LAPTOP)
  fps25: true, ev: 1, gain: 1.2 };   // #382 LOW LIGHT: the S8 camera held at 25 fps, exposure compensation (EV), the studio's GAIN
export const STUDIO_MODES = { show: 'SHOWTIME!', cam: 'WEBCAM+GEAR!' };   /* #729 owner's name (was WEBCAM SHOT) */   // #700 three WEBCAM buttons on one page   // #699 SHOW was ambiguous   // #530 WEBCAM unifies WEBCAM / LIVE DJ! / LIVE KEY! (keying follows GREEN SCREEN, 3D gear follows GEAR)
export const STU = { PW: 1920, CW: 1280, SX: 1284, SW: 8, MX: 1296, MW: 624, BITS: 28 };   // packed frame layout (studio.js reads the same)
// timestamp strip: 28 blocks down x 1284..1292: 1, 0 (sync), 24 bits of the Quest's clock in ms (low bit first), 2 bits of the bit count (a check)
export function stampBits(t) {
  const v = Math.round(t) & 0xFFFFFF, out = [1, 0]; let n = 0;
  for (let i = 0; i < 24; i++) { const b = (v >> i) & 1; out.push(b); n += b; }
  out.push(n & 1, (n >> 1) & 1); return out;
}
export function readStamp(bits) {   // -> ms (24 bits) or -1
  if (bits.length < 28 || bits[0] !== 1 || bits[1] !== 0) return -1;
  let v = 0, n = 0; for (let i = 0; i < 24; i++) { if (bits[2 + i]) { v |= 1 << i; n++; } }
  return bits[26] === (n & 1) && bits[27] === ((n >> 1) & 1) ? v : -1;
}
export const stampBlock = H => Math.floor((H - 24) / 28);   // block height (24 px at 720)   // #376 { key, on, audio }: the paired venue screen
export const TWITCH_WHIP = 'https://g.webrtc.live-video.net:4443/v2/offer';
// #370 (owner): the CARD plate carries a QR code for the Twitch channel, top right, so people in the room (or on a club
// screen) can scan it. Static: made offline (Python qrcode, version 3, error correction M, 29 x 29 modules) for the text
// below and kept here as rows of 0 / 1, because the app has no QR library and no network dependencies. To change the
// address, remake the rows (the text is what the code says; a phone opens it as a link).
const QR_TEXT = 'https://www.twitch.tv/dirrogate', QR_SHOW = 'twitch.tv/dirrogate';
const QR_ROWS = '11111110010100100011001111111|10000010001110001110101000001|10111010010100110111101011101|10111010010001001010001011101|10111010011000000110101011101|10000010110100011001101000001|11111110101010101010101111111|00000000001011011111100000000|10010110101100101000110100000|10001001011111011110101001001|11110111001101110111110001110|10011000101001001001010110110|11100011100100110100011001011|00000101111111111111100100000|00101111111111100010011001111|01101101011000010100101001010|11000110111001000100110100010|01010001000011111100111101001|10010110001110111100100100011|00000001010110100110001000011|10111110010100011001111110100|00000000111110110101100010111|11111110000000001100101010010|10000010110010111010100011101|10111010010110001100111110010|10111010111001000101101011101|10111010000011001110010011101|10000010001000011111100010010|11111110110001001100100110010'.split('|');
export const SOURCES = { card: 'CARD', show: 'SHOWTIME!', headset: 'HEADSET CAM', phone: 'PHONE', pcam: 'WEBCAM' };   // #530 WEBCAM (was PHONE CAM)   // #338 VIDEOWALL gone: SHOWTIME! with ROBOT and GEAR off is the same
const VBR = { card: 600, avacam: 2500, show: 3500, headset: 3000, phone: 2000, pcam: 3500 };
// #336 SHOW = three layers: the visuals backdrop full frame (clip / image / VidVinyl / phone LIVE), the robot DJ and
// gear from the DJ CAM drawn on a see-through background, and flat overlays (scroller, now playing, logo).
// Toggles saved as 'vire.showOpts'.
// #372 backdrop: 'none' | 'visuals' | 'dome' (one at a time); object toggles gopro (the prop), panel (chat panel), chalk (chalkboard), neon
export const SHOW_DEF = { backdrop: 'visuals', robot: true, gear: true, wall: false, gopro: true, panel: true, chalk: true, neon: false, scroll: true, np: true, logo: true, chat: false, handsReal: false };   // #375 handsReal: HEADSET CAM / WEBCAM leave your hands bare (no drawn hands, glove or sleeves)
export const BACKDROPS = ['none', 'visuals', 'dome'];
export const SHOW_PRESETS = {   // #372 FULL = everything on air, LEAN = visuals + robot only (cheap), FIRST PERSON = the DJ's own view (gear, no robot)
  full: { backdrop: 'visuals', robot: true, gear: true, wall: false, gopro: true, panel: true, chalk: true, neon: false },   // #503 neon off in every preset (owner); its own toggle still turns it on
  lean: { backdrop: 'visuals', robot: true, gear: false, wall: false, gopro: false, panel: false, chalk: false, neon: false },
  first: { backdrop: 'visuals', robot: false, gear: true, wall: false, gopro: true, panel: true, chalk: true, neon: false },
};
// #372 migration of saved 'vire.showOpts': the old 'visuals' on / off becomes the backdrop; settings saved before the object
// toggles existed keep what they did (neon, GoPro, panel and chalkboard followed GEAR / ROBOT: with both off,
// nothing 3D was drawn, so the new object toggles start off too)
export function migrateShowOpts(s) {
  s = { ...(s || {}) };
  if ('visuals' in s) { if (!('backdrop' in s)) s.backdrop = s.visuals ? 'visuals' : 'none'; delete s.visuals; }
  if (!('wall' in s) && s.gear === false && s.robot === false) Object.assign(s, { wall: false, gopro: false, panel: false, chalk: false, neon: false });
  s.wall = false;   // #530 3D LED wall removed; visuals are always the 2D backdrop
  if (!s.neon503) { s.neon = false; s.neon503 = 1; }   // #503 the neon logo starts off once (it stood in front of the hands); its toggle still works
  return s;
}   // #340 CHAT: Twitch chat on the right   // #338 VISUALS: the background on / off   // video kbit/s caps per source
const ABR = 160;   // Opus stereo kbit/s

const KEY = 'vire.twitchKey', SRC = 'vire.streamSrc', FIT = 'vire.mrcam', SHOWO = 'vire.showOpts', PCAMK = 'vire.pcam';
// Quest 3 RGB camera: in front of and a little below the centre eye; ~73 deg across at 4:3 (starting values, CAM FIT tunes)
export const FIT_DEF = { x: -32, y: -19, z: -75, tilt: 0, turn: 0, roll: 0, hfov: 73, lag: 0, gear: true };
const lsJ = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
export const streamKey = { get: () => ls.get(KEY) || '', set: v => ls.set(KEY, (v || '').trim() || null) };

// AVACAM copy: the DJ CAM target is linear HDR (half float, 4x MSAA). This pass tone-maps it (ACES, like the scene),
// encodes sRGB, flips it upright and writes 8-bit RGBA at stream size, so the async read-back is a plain putImageData.
const COPY_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const COPY_FS = `uniform sampler2D map; varying vec2 vUv;
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= 1.0 / 0.6; return clamp(O * rrt(I * c), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
void main() { vec3 c = texture2D(map, vec2(vUv.x, 1.0 - vUv.y)).rgb; gl_FragColor = vec4(srgb(aces(c)), 1.0); }`;

// MR: gear rendered on transparent black (linear HDR, premultiplied by MSAA), tone-mapped like the scene and laid
// over the raw camera picture (sRGB as it comes, not tone-mapped).
const MR_FS = `uniform sampler2D map; uniform sampler2D cam; uniform vec2 cv; uniform sampler2D hm; uniform vec4 hk; uniform vec3 hcol; varying vec2 vUv;   // #745 hm: the near-hands mask (soft occlusion pass), hk: mode (0 off, 1 soft, 2 holo), time, texel
${HOLO_GLSL}   // #590 cv: the camera picture's v offset / scale (16:9 crop of the 4:3 camera)
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= 1.0 / 0.6; return clamp(O * rrt(I * c), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
void main() { vec2 uv = vec2(vUv.x, 1.0 - vUv.y); vec4 g = texture2D(map, uv); vec3 c = texture2D(cam, vec2(uv.x, cv.x + uv.y * cv.y)).rgb;
  if (hk.x > 1.5) {   // #745 HOLO hands: the near-hands mask, softened; the camera picture sheared in glitch bands, tinted, scanlined, edge glow
    vec2 tx = hk.zw * 2.0; float m = 0.0; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) m += texture2D(hm, uv + vec2(float(i), float(j)) * tx).r; m /= 25.0;
    if (m > 0.01) { float sh = holoShear(uv, hk.y, 90.0) * smoothstep(0.1, 0.6, m); vec3 c2 = texture2D(cam, vec2(uv.x + sh, cv.x + uv.y * cv.y)).rgb;
      float e = clamp(1.0 - abs(2.0 * m - 1.0), 0.0, 1.0); e *= e; c = holoLook(c2, smoothstep(0.05, 0.5, m), e, uv, hk.y, 260.0, hcol); }
  }
  float a = clamp(g.a, 0.0, 1.0); vec3 gc = srgb(aces(g.rgb / max(a, 0.001)));
  vec3 L = srgb(aces(g.rgb)) * (1.0 - smoothstep(0.0, 0.05, a));   // #412 additive light (laser beams, neon glow) leaves alpha at 0: add it on top
  gl_FragColor = vec4(min(mix(c, gc, a) + L, 1.0), 1.0); }`;

const DEG = Math.PI / 180, _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s1 = new THREE.Vector3(1, 1, 1), _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _e1 = new THREE.Euler(), _c1 = new THREE.Color();

// SHOW layer: gear / robot on transparent black, tone-mapped, sRGB, flipped, with its alpha (un-premultiplied) for 2D drawing
const PIP_FS = `uniform sampler2D map; varying vec2 vUv;
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= 1.0 / 0.6; return clamp(O * rrt(I * c), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
void main() { vec4 g = texture2D(map, vec2(vUv.x, 1.0 - vUv.y)); gl_FragColor = vec4(srgb(aces(g.rgb)), 1.0); }`;   // #735 the GoPro PiP: opaque
const SHOW_FS = `uniform sampler2D map; varying vec2 vUv; uniform float uWarp, uAsp;   /* #990 */
vec2 lensUv(vec2 uv, float tm, float asp) {   /* #990 GoPro NORMAL lens: equidistant fisheye look from the wider rectilinear render (tm = half-diagonal angle, 0 = off) */
  if (tm <= 0.0) return uv;
  vec2 p = (uv - 0.5) * vec2(asp, 1.0); float D = 0.5 * sqrt(asp * asp + 1.0), ro = length(p) / D;
  if (ro < 1e-5) return uv;
  return p * (tan(ro * tm) / tan(tm) / ro) / vec2(asp, 1.0) + 0.5; }
float lensVig(vec2 uv, float tm, float asp) { if (tm <= 0.0) return 1.0; vec2 p = (uv - 0.5) * vec2(asp, 1.0); float ro = length(p) / (0.5 * sqrt(asp * asp + 1.0)); return 1.0 - 0.16 * ro * ro * ro; }
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= 1.0 / 0.6; return clamp(O * rrt(I * c), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
void main() { vec2 lu = lensUv(vUv, uWarp, uAsp); vec4 g = texture2D(map, vec2(lu.x, 1.0 - lu.y)); g.rgb *= lensVig(vUv, uWarp, uAsp); float a = clamp(g.a, 0.0, 1.0);
  vec3 gc = srgb(aces(g.rgb / max(a, 0.001)));
  vec3 L = srgb(aces(g.rgb)) * (1.0 - smoothstep(0.0, 0.05, a));   // #412 additive light (laser, neon glow) has alpha 0: give it alpha from its brightness so it survives
  vec3 P = min(gc * a + L, 1.0); float A = max(a, max(P.r, max(P.g, P.b)));
  gl_FragColor = vec4(P / max(A, 0.001), A); }`;

// #347 PHONE CAM (owner): the spectator phone on a tripod (fixed camera mode, calibrated) sends its plain camera video;
// the Quest draws the gear, LED wall, chalkboard and the DJ's drawn hands (3D hands / glove / controllers, with black
// forearm sleeves) from the phone's own pose over it. GREEN SCREEN on: the phone sends one packed 1920 x 720 frame
// (pcampack.js: colour 1280 wide, matte 624 wide at x 1296); the person is cut out over a background (the VISUALS, or
// the dome / pano drawn from the phone's view), graded toward the panorama (LIGHT MATCH: camera cast neutralised and
// exposure levelled from the person only, re-tinted to the pano, light wrap, a glow on the side the key light comes
// from). LATENCY MATCH: hands and gear drawn as they were when the frame was filmed, the stream sound delayed as much.
// Layers back to front: background, person, gear + hands, overlays (scroller, now playing, logo, chat).
export const PCAM_DEF = { green: false, light: true, lightStr: 0.7, wrap: 0.5, glow: 0.4, expo: 0, gam: 1, temp: 0, tint: 0, lat: false, trim: 0, manual: 150, matte: false };   // #734 expo = EV, gam, tint
const PCAM_FS = `uniform sampler2D map; uniform sampler2D cam; uniform sampler2D bg; varying vec2 vUv;
uniform float green, bgLin, showMatte, wrap, glow, gEv, gGam, gTint, gTemp; uniform vec4 pack; uniform vec3 gain, wrapCol, glowCol; uniform vec2 glowDir, texel;
vec3 rrt(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 c) {
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  c *= 1.0 / 0.6; return clamp(O * rrt(I * c), 0.0, 1.0); }
vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 camGrade(vec3 k) {   // #734 the tablet's EXPOSURE (EV) / GAMMA / TINT on the webcam picture (- green, + magenta)
  k = pow(max(k, vec3(0.0)), vec3(2.2)) * exp2(gEv); k = pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2));
  k = pow(k, vec3(1.0 / max(gGam, 0.2)));
  k *= vec3(1.0 + 0.16 * gTemp, 1.0 + 0.02 * gTemp, 1.0 - 0.16 * gTemp);   /* #742 TEMP: - blue (cool), + amber (warm) */
  return clamp(k * vec3(1.0 + 0.14 * gTint, 1.0 - 0.14 * gTint, 1.0 + 0.14 * gTint), 0.0, 1.0); }
float matteAt(vec2 uv) { uv = clamp(uv, vec2(0.0), vec2(1.0)); return texture2D(cam, vec2(pack.z + uv.x * pack.w, uv.y)).r; }
void main() { vec2 uv = vec2(vUv.x, 1.0 - vUv.y); vec4 g = texture2D(map, uv);
  float a = clamp(g.a, 0.0, 1.0); vec3 gc = srgb(aces(g.rgb / max(a, 0.001)));
  vec3 c;
  if (green > 0.5) {
    vec3 col = camGrade(texture2D(cam, vec2(uv.x * pack.x, uv.y)).rgb); float m = matteAt(uv);
    vec3 b = texture2D(bg, uv).rgb; if (bgLin > 0.5) b = srgb(aces(b));
    vec3 p = col * gain;
    if (wrap > 0.0 && m > 0.01) {   // light wrap: how much background surrounds this kept pixel
      float k = 0.0; for (int i = 0; i < 6; i++) { float t = float(i) * 1.0472; k += matteAt(uv + vec2(cos(t), sin(t)) * texel * 8.0); }
      p += wrapCol * (1.0 - k / 6.0) * wrap * 0.9;
    }
    if (glow > 0.0 && m > 0.01) {   // key-side glow: the silhouette's edge that faces the light
      float s = 0.5 * (matteAt(uv + glowDir * texel * 10.0) + matteAt(uv + glowDir * texel * 20.0));
      p += glowCol * (1.0 - s) * glow;
    }
    c = showMatte > 0.5 ? vec3(m) : mix(b, clamp(p, 0.0, 1.0), m);
  } else c = camGrade(texture2D(cam, uv).rgb);
  vec3 L = srgb(aces(g.rgb)) * (1.0 - smoothstep(0.0, 0.05, a));   // #412 additive light on top
  gl_FragColor = vec4(min(mix(c, gc, a) + L, 1.0), 1.0); }`;
const _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();

export class Streamer {
  // env: { engine, renderer, djcam, phoneTrack() -> MediaStreamTrack|null, phoneLive(on), nowPlaying() -> {a, b, bpm}, onChange() }
  constructor(env) {
    this.env = env;
    this.state = 'off';   // off | connecting | live | error
    this.msg = ''; this.kbps = 0; this.t0 = 0; this.retries = 0;
    this.source = 'show'; ls.set(SRC, 'show');   // #918 every start: SHOWTIME! (with DIRRODJ CAM, main.js); DirroDj📹 is no longer a source (merged into DIRRODJ CAM)
      // #736 every start: the CYCLOWALL's DirroDj📹 robot cam (not the card, not the last source); #735 at start the CYCLOWALL's DirroDj📹 robot cam, never the Twitch card (CARD is still a button on the TWITCH page)
    this.pc = null; this.vSender = null; this.aTrack = null; this.vTrack = null; this.camStream = null;
    this.canvas = document.createElement('canvas'); this.canvas.width = 1280; this.canvas.height = 720;
    this.g = this.canvas.getContext('2d');
    this.canvasTrack = null; this.cardT = 0; this.frameT = 0; this.busy = false; this.camN = -1; this.cardPic = null;   // #445 cardPic: a picture / GIF on the CARD instead of the main card
    this.fit = { ...FIT_DEF, ...(lsJ(FIT) || {}) };
    this.hres = ls.get('vire.hcamRes') === '1280' ? 1280 : 960;
    this.shres = ls.get('vire.showRes') === '1280' ? 1280 : 960;   // #913 SHOWTIME! 3D layer: 960 x 540 (default) or full 1280 x 720
    this.hocc = ['soft', 'holo'].includes(ls.get('vire.hcamOcc')) ? ls.get('vire.hcamOcc') : 'off';   // #745 HEADSET CAM occlusion: off / soft / holo (real hands in front of the gear)
    this.hnear = Math.max(0.4, Math.min(1.5, +(ls.get('vire.hcamNear') || 0.85)));   // #745 HOLO: real things closer than this (metres) are 'you'   // #590 HEADSET CAM out: 960 (camera shape, 960 x 720) or 1280 (16:9 crop, 1280 x 720)
    this.testing = false;   // CAM FIT TEST: the MR picture runs off air, for lining up
    this.rehearse = false;
    this.hist = []; this.mr = null;
    { const raw = lsJ(SHOWO); this.showOpt = { ...SHOW_DEF, ...migrateShowOpts(raw) }; if (raw && 'visuals' in raw) ls.set(SHOWO, JSON.stringify(this.showOpt)); }
    this._wallShot = false; this.ly = null; this.showT = 0; this.layerOk = false;
    this.pc_ = { ...PCAM_DEF, ...(lsJ(PCAMK) || {}) };
    // #374 PHONE CAM follows the SHOWTIME! backdrop (NONE / VISUALS / DOME); its own BG setting is dropped, a saved DOME carries over once if no SHOWTIME! settings were saved
    if ('bg' in this.pc_) { if (this.pc_.bg === 'dome' && !lsJ(SHOWO)) { this.showOpt.backdrop = 'dome'; ls.set(SHOWO, JSON.stringify(this.showOpt)); } delete this.pc_.bg; ls.set(PCAMK, JSON.stringify(this.pc_)); }
    if (this.source === 'phone') { this.source = 'show'; ls.set(SRC, 'show'); }   // #374 the plain PHONE source has no button any more
    // #376 Cly3DTV: the paired venue screen (venue.html); listens as soon as the app is up when a key is saved
    this.tvSet = { key: '', on: true, audio: true, ...(lsJ(TVK) || {}) }; this.tvLink = null; this.tvUp = false; this.tvMsg = ''; this.tvPairing = 0; this.tvKbps = 0; this.tvFps = 0;
    if (this.tvSet.key && this.tvSet.on) this._tvOpen();
    this.pk = null; this.pkNew = false; this.pkMsg = ''; this.delay = null; this.grade = new THREE.Vector3(1, 1, 1); this.gradeT = 0;   // #347
    this.stu = { ...STUDIO_DEF, ...(lsJ(STUK) || {}) }; if (!this.stu.q506) { this.stu.local = false; this.stu.q506 = 1; } this.stu.snd = true;   // #736 the sound always goes to DirroVJ   // #506 RENDER: QUEST is the default (owner)
    if (this.stu.mode === 'dj' || this.stu.mode === 'key') { if (this.stu.mode === 'key') { this.pc_.green = true; ls.set(PCAMK, JSON.stringify(this.pc_)); } this.stu.mode = 'cam'; ls.set(STUK, JSON.stringify(this.stu)); }   // #530 unified WEBCAM
    try { this.vjOk = new Set(JSON.parse(localStorage.getItem('vire.vjOk') || '[]')); } catch { this.vjOk = new Set(); }   // #506 DirroVJs / phones allowed to receive the show
    this.vjAsk = null; this.vjLost = false; this.s8 = null; this.stuAtt = false; this.stuTw = false; this.stuMsg = ''; this.stuFrames = 0; this.stuH = 720;   // #380
  }
  // ---- #380 S8 STUDIO ----
  get stuLink() { const L = this.env.studio && this.env.studio(); return L && L.open ? L : null; }
  get stuRun() { const L = this.stuLink; return this.stu.on && !!L && L.ok; }
  get stuShow() { return this.stuRun && this.stu.mode === 'show'; }
  // #504 RENDER: LAPTOP: DirroVJ (which says lr in its status) draws the SHOW scene from its own mirror; the Quest sends only the show camera's pose + the overlays
  get stuLocal() { return this.stuShow && !!this.stu.local && !!(this.s8 && this.s8.lr) && this.source === 'show' && this.show3d; }
  setStudio(k, v) {
    if (!(k in STUDIO_DEF)) return;
    if (k === 'mode') {
      if (v === 'dj' || v === 'key') { if (v === 'key') this.setPcam('green', true); v = 'cam'; }
      if (!STUDIO_MODES[v]) return;
    }
    if (k === 'trim') v = Math.max(-300, Math.min(300, Math.round(v)));
    if (k === 'ev') v = Math.max(-2, Math.min(3, Math.round(v * 2) / 2));
    if (k === 'gain') v = Math.max(1, Math.min(2.5, Math.round(v * 10) / 10));
    const was = this.stu.on; this.stu[k] = v; ls.set(STUK, JSON.stringify(this.stu));
    if (k === 'on') {
      if (v && !was) { if (this.source === 'pcam' || this.source === 'phone') this.setSource('show'); this._tvClose(); this.tvMsg = 'DirroVJ is on: paired TVs switch to DirroVJ by themselves.'; }
      if (!v && was) { if (this.stuTw && this.live) this.stop(); this._stuDetach(); if (this.tvSet.key && this.tvSet.on) this._tvOpen(); }
    }
    if (this.stu.on && this.stu.mode === 'show' && (k === 'mode' || (k === 'on' && v)) && !['show', 'headset'].includes(this.source)) this.setSource('show');   // SHOW = the SHOWTIME! shot (CARD / AVACAM stay one tap away on STREAM)
    if (k === 'mode' && this.stuAtt) this._stuFollow();   // the picture track can differ (HEADSET CAM's camera)
    if (k === 'snd' && this.stuAtt) this._stuAttach(true);
    this.layerOk = false; this._stuSync(true); this.env.onChange && this.env.onChange();
  }
  // ---- #506 override: pairing (the tablet allows a new DirroVJ / phone before it gets picture, sound or the stream key), heartbeat, TAKE BACK
  get vjAllowed() { const s = this.s8; return !!(s && s.vid); }   // #697 knowing the code is enough (NEW CODE drops everyone)
  _vjAuto() {   // #697 DirroVJ said hello or pressed a desk button: it gets the show (DIRROVJ + SOUND on), unless the Quest is on Twitch itself (then the desk shows QUEST LIVE and needs a deliberate STOP)
    if (this.live && !this.stuTw) return;
    if (!this.stu.on) { if (!this.stu.snd) this.setStudio('snd', true); this.setStudio('on', true); }
  }
  dvAuto(on, sec) { const L = this.stuLink; if (!L) return false; L.ctl({ k: 'dvAuto', on, sec }); if (this.s8) this.s8.dv = { ...(this.s8.dv || {}), ...(on != null && on !== 'toggle' ? { on: !!on } : {}), ...(sec != null ? { sec } : {}) }; return true; }   // #710 AUTO DIRROVERSE on DirroVJ's desk
  _qtwTell(force) { const L = this.stuLink, q = !!(this.live && !this.stuTw); if (L && (force || q !== this._qtw)) { this._qtw = q; L.ctl({ k: 'qtw', live: q }); } }
  allowVj(yes) {
    const id = this.vjAsk; this.vjAsk = null; if (!id) return;
    if (yes) { this.vjOk.add(id); try { localStorage.setItem('vire.vjOk', JSON.stringify([...this.vjOk].slice(-12))); } catch {} this._stuSync(true); }
    else this.vjDenied = id;
    this.env.onChange && this.env.onChange();
  }
  forgetVjs() { this.vjOk.clear(); try { localStorage.removeItem('vire.vjOk'); } catch {} if (this.stuAtt) this._stuDetach(); this.env.onChange && this.env.onChange(); }
  takeBack() {   // DirroVJ off; if it was on Twitch, the Quest goes live itself (DirroVJ stops its own stream when told, or a minute after it lost the link)
    const wasLive = this.stuTw && (this.live || this.state === 'connecting');
    this.vjLost = false; this.setStudio('on', false);
    if (wasLive) setTimeout(() => this.start(), 1500);
  }
  onStudio(what, m) {   // from the spectator host: 'open' | 'close' | 'sst' (the S8's status, once a second)
    if (what === 'open') { this.stuAtt = false; this._vjHi = false; this._qtw = null; this._stuSync(true); }
    else if (what === 'take') { if (this.s8 && this.s8.vj) this._vjAuto(); }   // #697 a desk button: last press wins
    else if (what === 'qstop') { if (this.live && !this.stuTw) { this.stop(); setTimeout(() => { this._qtwTell(); this._vjAuto(); }, 400); } }   // #697 the desk's deliberate STOP of the Quest's own Twitch
    else if (what === 'close') {
      this.stuAtt = false; this.s8 = null; this._vjHi = false;
      if (this.stuTw && this.live) this._set('error', 'The DirroVJ link dropped: DirroVJ stays on Twitch by itself (stop it on the desk, or reconnect and press END here)');   // #556
      this._stuIdle();
    } else if (what === 'ack') { if (m.tok && m.tok === this._stuTok) this._stuAck = m.tok;   // #556 DirroVJ got GO LIVE
    } else if (what === 'sst') {
      this.s8 = { ...m, at: performance.now() }; this.vjLost = false;
      if (m.vj && !this._vjHi) { this._vjHi = true; this._vjAuto(); }   // #697 no ALLOW: the right code = the show, once per link (DIRROVJ: OFF on the tablet stays off until the desk presses something)
      this._qtwTell();
      if (!this.stuTw && m.tw === 'live' && !this.live) this.stuTw = true;   // #697 DirroVJ went live by itself: the tablet's Twitch button shows it and END stops it
      if (this.stuTw) {
        const tw = m.tw || 'off';
        if (tw === 'live') { if (this.state !== 'live') { this.t0 = this.t0 || performance.now(); this._set('live', ''); } this.kbps = m.kbps || 0; }
        else if (tw === 'connecting') { if (this.state !== 'connecting') this._set('connecting', m.twMsg || 'DirroVJ is connecting to Twitch…'); }
        else if (tw === 'error') { this.t0 = 0; this._stuFallback('DirroVJ: ' + (m.twMsg || 'Twitch failed')); }   // #556 the Quest tries itself
        else if (tw === 'off' && this.live) { this.stuTw = false; this.t0 = 0; this._set('off', ''); }
      }
    }
    this.env.onChange && this.env.onChange();
  }
  _stuIdle() { if (!this.live && !this.tvUp && !this.rehearse) { if (this.canvasTrack) { this.canvasTrack.stop(); this.canvasTrack = null; } this.env.engine && this.env.engine.streamStop && this.env.engine.streamStop(); } }
  _stuDetach() {
    const L = this.stuLink; this.stuAtt = false;
    if (L) { if (L.ok) L.set(null, null).catch(() => {}); L.ctl({ k: 'stu', on: false }); }
    this._stuIdle();
  }
  async _stuAttach(force) {   // the picture and sound onto the S8's slots
    const L = this.stuLink; if (!L || !L.ok || (this.stuAtt && !force) || this._stuBusy) return;
    this._stuBusy = true;
    try {
      const v = await this._videoTrack(this.stu.mode === 'show' ? this.source : 'show');
      if (this.stu.mode !== 'show' || this.source === 'show') this._sizeCanvas(STU.PW, this.stuH);
      let a = null;
      if (this.stu.snd) { const e = this.env.engine; if (e) { if (!e.ctx) await e.init({ latencyHint: 'interactive' }); await e.resume(); a = e.streamTrack(); } }
      if (await L.set(v, a, 4500)) { this.stuAtt = true; this.stuTrack = v; this.stuMsg = ''; }
    } catch (e) { this.stuMsg = 'DirroVJ: ' + e.message; }
    finally { this._stuBusy = false; }
  }
  _stuSync(now) {   // keep the S8 told (mode, backdrop, sound, trim) and the tracks attached
    const L = this.stuLink;
    if (!this.stu.on) return;
    if (!L) { this.stuMsg = 'DirroVJ not linked: open dirrovj.html on the laptop (or the camera page on a phone) and connect.'; return; }
    if (!L.ok) { this.stuMsg = 'The DirroVJ page is too old: reload it.'; return; }
    if (!this.vjAllowed) { this.stuMsg = 'Waiting for DirroVJ to say hello (reload its page if this stays).'; if (this.stuAtt) { this.stuAtt = false; if (L.ok) L.set(null, null).catch(() => {}); L.ctl({ k: 'stu', on: false }); } return; }   // #506 nothing goes out before the DJ allows it
    if (!this.stuAtt) this._stuAttach();
    { const list = (this.env.smsList && this.env.smsList()) || [], sent = this._smsSent || (this._smsSent = new Set()), items = list.filter(m => !sent.has(m.id)).slice(0, 10).map(m => [m.id, m.t]);   // #507 HoloSMS to the scroller desk
      if (items.length) { for (const [id] of items) sent.add(id); L.ctl({ k: 'vjsms', items }); } }
    { const q = (this.env.cxQueue && this.env.cxQueue()) || [], items = q.filter(x => !x.sent).slice(0, 6);   // #524 STAR IN IT: cards, answers, withdrawals, the log, to DirroVJ (a few per second: cards carry a photo)
      if (items.length) { for (const x of items) x.sent = 1; L.ctl({ k: 'vjstar', items: items.map(x => x.m) }); } }
    const O = this.showOpt, stuMode = this.stu.mode === 'cam' ? (this.pc_.green ? 'key' : 'cam') : 'show';
    L.ctl({ k: 'stu', on: true, sh: this.env.showState ? this.env.showState() : null, mode: stuMode, bd: O.backdrop, snd: !!this.stu.snd, ch: chatChannel.get(), tv: this.tvSet.key && this.tvSet.on ? this.tvSet.key : '', tvA: !!this.tvSet.audio,   // #509 DirroVJ answers the paired TVs while it is on (sent only after ALLOW)
      local: !!this.stu.local, O: { gear: !!O.gear, robot: !!O.robot, neon: !!O.neon }, trim: this.stu.trim, cam: { fps25: !!this.stu.fps25, ev: this.stu.ev, gain: this.stu.gain, expo: this.pc_.expo || 0, gam: this.pc_.gam || 1, tint: this.pc_.tint || 0, temp: this.pc_.temp || 0, matte: !!this.pc_.matte }, src: this.source, mon: !!(this.env.monitorOn && this.env.monitorOn()), clip: this._ledClip() });
  }
  _ledClip() { const c = this.env.ledClip && this.env.ledClip(); return c || ''; }
  get s8HasClip() { const c = this._ledClip(); return !!c && !!this.s8 && this.s8.clip === c; }
  async _stuFollow() { if (this.stuAtt) { this.stuAtt = false; await this._stuAttach(); } }
  // one packed frame: colour premultiplied over black (the 2D canvas does that by drawing a see-through picture onto black), the stamp, the matte
  _stuPack(layer, stamp) {
    const W = STU.CW, H = this.stuH, O = this.showOpt;
    this._sizeCanvas(STU.PW, H);
    if (!this.stuLay) { this.stuLay = document.createElement('canvas'); this.stuMat = document.createElement('canvas'); }
    const lc = this.stuLay, mc = this.stuMat;
    if (lc.width !== W || lc.height !== H) { lc.width = W; lc.height = H; mc.width = STU.MW; mc.height = H; }
    const lg = lc.getContext('2d'), mg = mc.getContext('2d'), g = this.g;
    lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1; lg.clearRect(0, 0, W, H);
    // VISUALS that only the Quest has (VidVinyl, AVACAM, a still, or a clip the S8 hasn't got): drawn here, so the frame is opaque and the S8 shows it as it is
    if (this.stu.mode === 'show' && O.backdrop === 'visuals' && !this.s8HasClip) {
      const gr = lg.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H / 2, W * 0.65); gr.addColorStop(0, '#141a28'); gr.addColorStop(1, '#030409'); lg.fillStyle = gr; lg.fillRect(0, 0, W, H);
      for (const L of (this.env.wallSource && this.env.wallSource()) || []) { if (!L || !L.el || L.gain === 0) continue; lg.globalAlpha = L.gain == null ? 1 : Math.min(1, L.gain); lg.globalCompositeOperation = L.add ? 'lighter' : 'source-over'; this._cover(lg, L.el, W, H, L.flip); }
      lg.globalAlpha = 1; lg.globalCompositeOperation = 'source-over'; this.stuBaked = true;
    } else this.stuBaked = false;
    if (layer) lg.drawImage(layer, 0, 0, W, H);
    const clean = this.stu.mode === 'cam' && this.s8 && this.s8.cl && performance.now() - this.s8.at < 3500;   // #707 DirroVJ puts this shot inside a DirroVerse window: no scroller / now playing / logo / chat in it
    if (!clean) this._overlays(lg, W, H);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, STU.PW, H);
    g.drawImage(lc, 0, 0);
    mg.globalCompositeOperation = 'copy'; mg.drawImage(lc, 0, 0, STU.MW, H);
    mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, STU.MW, H);
    mg.globalCompositeOperation = 'destination-over'; mg.fillStyle = '#000'; mg.fillRect(0, 0, STU.MW, H); mg.globalCompositeOperation = 'source-over';
    g.drawImage(mc, STU.MX, 0);
    const bits = stampBits(stamp), bh = stampBlock(H);
    for (let i = 0; i < bits.length; i++) { g.fillStyle = bits[i] ? '#fff' : '#000'; g.fillRect(STU.SX, 12 + i * bh, STU.SW, bh); }
    if (this.canvasTrack && this.sending) this.canvasTrack.requestFrame();
    this.stuFrames++;
  }
  // #530 WEBCAM on DirroVJ: overlays only when GEAR is off or camera is uncalibrated; 3D gear + hands from calibrated camera pose when GEAR is on
  _stuPhoneTick(now) {
    if (this.busy || now - this.showT < 33) return; this.showT = now;
    const r = this.env.renderer, c6 = this.env.phoneCam && this.env.phoneCam(), rig = this.env.rig;
    this.stuMsg = '';
    if (!this.showOpt.gear || !c6 || !c6.ff || !rig) {
      const ps = c6 || (this.env.phoneSize && this.env.phoneSize()), asp = ps && ps.vw && ps.vh ? ps.vw / ps.vh : 16 / 9, H = Math.round(STU.CW / asp / 2) * 2;
      if (H !== this.stuH) { this.stuH = H; this._sizeCanvas(STU.PW, H); }
      let lay = null;   // #735 the GoPro picture-in-picture, even with an uncalibrated webcam
      if (this.showOpt.gear && this.env.boothCam && this.env.boothCam()) {   // #746 the gear as a strip along the bottom (the old GoPro box, #735)
        if (!this.pipLay) this.pipLay = document.createElement('canvas');
        const pl = this.pipLay; if (pl.width !== STU.CW || pl.height !== this.stuH) { pl.width = STU.CW; pl.height = this.stuH; }
        const pg = pl.getContext('2d'); pg.clearRect(0, 0, pl.width, pl.height); if (this._pipDraw(pg, pl.width, pl.height)) lay = pl;
      }
      this._stuPack(lay, performance.now()); return;
    }
    const asp = c6.vw && c6.vh ? c6.vw / c6.vh : 16 / 9, W = STU.CW, H = Math.round(W / asp / 2) * 2;
    if (H !== this.stuH) { this.stuH = H; this._sizeCanvas(STU.PW, H); }
    if (!this.sp || this.sp.W !== W || this.sp.H !== H) {
      if (this.sp) { this.sp.rt.dispose(); this.sp.out.dispose(); }
      const half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
      const sp = this.sp = { W, H };
      sp.rt = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }); sp.rt.vireAces = true;
      sp.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      sp.cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 40); sp.cam.updateMatrixWorld = () => {};
      sp.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: sp.rt.texture }, uWarp: { value: 0 }, uAsp: { value: 16 / 9 } }, vertexShader: COPY_VS, fragmentShader: SHOW_FS, depthTest: false, depthWrite: false });
      sp.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sp.mat); q.frustumCulled = false; sp.scene.add(q);
      sp.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      sp.buf = new Uint8Array(W * H * 4); sp.img = new ImageData(new Uint8ClampedArray(sp.buf.buffer), W, H);
      sp.canvas = document.createElement('canvas'); sp.canvas.width = W; sp.canvas.height = H; sp.g = sp.canvas.getContext('2d');
    }
    const sp = this.sp, cam = sp.cam;
    _m2.compose(_v1.fromArray(c6.p), _q1.fromArray(c6.q), _s1); rig.updateMatrixWorld();
    cam.matrixWorld.multiplyMatrices(rig.matrixWorld, _m2); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    cam.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale);
    if (cam.fov !== c6.ff || cam.aspect !== asp) { cam.fov = c6.ff; cam.aspect = asp; cam.updateProjectionMatrix(); }
    this._wallShot = false;   // no 3D LED wall in this shot (#374), the scroller is the flat band
    const stamp = performance.now();
    const sc = this.env.scene, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled, prevSh = r.shadowMap.autoUpdate, prevCol = r.getClearColor(_c1), prevA = r.getClearAlpha();
    cam.layers.mask = 1;   // #734 before pcamPrep: it may add the robot's layer (robot hands)
    const undo = this.env.pcamPrep ? this.env.pcamPrep(cam) : null;   // the PHONE CAM rules: no room / sky / wall, props behind you left out (#374), your own hands (#377)
    try {
      r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0);
      cam.layers.mask = 1 | (this.env.pcamLayers ? this.env.pcamLayers() : 0);
      r.setRenderTarget(sp.rt); r.clear(); r.render(sc, cam);
      r.setRenderTarget(sp.out); r.render(sp.scene, sp.oc);
    } finally {
      r.setClearColor(prevCol, prevA); r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevSh; r.setRenderTarget(prevRT);
      if (undo) undo();
    }
    this.busy = true;
    r.readRenderTargetPixelsAsync(sp.out, 0, 0, W, H, sp.buf).then(() => {
      this.busy = false; if (this.sp !== sp || !this.stuRun || this.stu.mode === 'show') return;
      sp.g.putImageData(sp.img, 0, 0); this._stuPack(sp.canvas, stamp);   // #746 calibrated: the gear stands where it is, no strip
    }).catch(() => { this.busy = false; });
  }
  // #746 WEBCAM+GEAR! with an uncalibrated webcam: the decks and mixer seen from the audience side (crossfader toward the DJ),
  // see-through, as a strip across the whole bottom of the webcam picture, so the DJ stands behind them (a DirroVerse window
  // may cut the sides). Own 1024 x 214 render, ~15 fps, read back without stalling; the last strip is reused between renders.
  _pipTick() {
    const cam = this.env.boothCam && this.env.boothCam(), r = this.env.renderer; if (!cam) { this.ppOk = false; return null; }
    const W = 1024, H = 214;   // = BOOTH_ASP 4.8 in main.js
    if (!this.pp) {
      const half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'), pp = this.pp = {};
      pp.rt = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }); pp.rt.vireAces = true;
      pp.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      pp.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: pp.rt.texture }, uWarp: { value: 0 }, uAsp: { value: 16 / 9 } }, vertexShader: COPY_VS, fragmentShader: SHOW_FS, depthTest: false, depthWrite: false });
      pp.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pp.mat); q.frustumCulled = false; pp.scene.add(q);
      pp.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      pp.buf = new Uint8Array(W * H * 4); pp.img = new ImageData(new Uint8ClampedArray(pp.buf.buffer), W, H);
      pp.canvas = document.createElement('canvas'); pp.canvas.width = W; pp.canvas.height = H; pp.g = pp.canvas.getContext('2d');
    }
    const pp = this.pp, now = performance.now();
    if (!this.ppBusy && now - (this.ppT || 0) > 66) {
      this.ppT = now;
      const sc = this.env.scene, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled, prevSh = r.shadowMap.autoUpdate, prevCol = r.getClearColor(_c1).clone(), prevA = r.getClearAlpha();
      const undo = this.env.boothPrep ? this.env.boothPrep() : null;
      try {
        r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0);
        r.setRenderTarget(pp.rt); r.clear(); r.render(sc, cam); r.setRenderTarget(pp.out); r.render(pp.scene, pp.oc);
      } finally {
        r.setClearColor(prevCol, prevA); r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevSh; r.setRenderTarget(prevRT); if (undo) undo();
      }
      this.ppBusy = true;
      r.readRenderTargetPixelsAsync(pp.out, 0, 0, W, H, pp.buf).then(() => { this.ppBusy = false; if (this.pp === pp) { pp.g.putImageData(pp.img, 0, 0); this.ppOk = true; } }).catch(() => { this.ppBusy = false; });
    }
    return this.ppOk ? pp.canvas : null;
  }
  _pipDraw(g, W, H) {   // #746 full width, on the bottom edge
    const c = this._pipTick(); if (!c) return false;
    const h = Math.round(W * c.height / c.width);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(c, 0, H - h, W, h);
    return true;
  }
  _stuPose(cam, W, H, stamp) {   // SHOW: the show camera's rig-space pose for the S8's dome, tagged with the frame's stamp
    const L = this.stuLink, rig = this.env.rig; if (!L || !rig) return;
    rig.updateMatrixWorld(); _m1.copy(rig.matrixWorld).invert().multiply(cam.matrixWorld); _m1.decompose(_v1, _q1, _v2);
    const r3 = x => Math.round(x * 1000) / 1000, r4 = x => Math.round(x * 10000) / 10000;
    L.state({ k: 'scp', t: Math.round(stamp) & 0xFFFFFF, p: _v1.toArray().map(r3), q: _q1.toArray().map(r4), fov: cam.fov, asp: W / H });
  }
  setPcam(k, v) {   // #347 / #530 WEBCAM SETUP
    if (!(k in PCAM_DEF)) return; this.pc_[k] = v; ls.set(PCAMK, JSON.stringify(this.pc_));
    if (k === 'green' && this.active && this.source === 'pcam') this.env.phoneLive && this.env.phoneLive(true, this._pcamOpts());
    if (k === 'lat' || k === 'trim' || k === 'manual') this._audioDelay();
    if (this.stu.on) this._stuSync(true);
    this.env.onChange && this.env.onChange();
  }
  _pcamOpts() { return this.source === 'pcam' ? { pcam: true, green: !!this.pc_.green } : {}; }
  get latMs() { return Math.max(0, (this.delay != null ? this.delay : this.pc_.manual) + this.pc_.trim); }   // the delay used by LATENCY MATCH
  _audioDelay() { const e = this.env.engine; if (e && e.setStreamDelay) e.setStreamDelay(this.active && this.source === 'pcam' && this.pc_.lat ? this.latMs / 1000 : 0); }
  setShowOpt(k, v) { if (k in SHOW_DEF) { this.showOpt[k] = v; ls.set(SHOWO, JSON.stringify(this.showOpt)); if (this.stu.on) this._stuSync(true); this.env.onChange && this.env.onChange(); } }
  applyPreset(name) { const p = SHOW_PRESETS[name]; if (!p) return; Object.assign(this.showOpt, p); ls.set(SHOWO, JSON.stringify(this.showOpt)); if (this.stu.on) this._stuSync(true); this.env.onChange && this.env.onChange(); }
  nextBackdrop() { this.setShowOpt('backdrop', BACKDROPS[(BACKDROPS.indexOf(this.showOpt.backdrop) + 1) % BACKDROPS.length]); }
  get show3d() { const O = this.showOpt; return this.source === 'show' && !!(O.robot || O.gear || O.gopro || O.panel || O.chalk || O.neon || O.backdrop === 'dome'); }
  get running() { return this.live || this.testing || this.stuShow; }
  get active() { return this.live || this.rehearse || this.stuRun; }   // #380 the S8 studio keeps the shot running
  get sending() { return this.live || this.tvUp || this.stuRun; }   // #376 the canvas track is fed for Twitch and / or the venue screen   // #339 REHEARSAL: the chosen source is drawn for the tablet MONITOR without going live
  setRehearse(on) {
    on = !!on; if (!on && this.tvUp) return;   // #376 the venue screen needs the shot running
    if (on === this.rehearse) return; this.rehearse = on;
    if (on && !this.live) { this._sizeFor(this.source); this.layerOk = false; }
    if (this.source === 'pcam' && !this.live) { this.env.phoneLive && this.env.phoneLive(on, this._pcamOpts()); this._audioDelay(); }
    if (this.source === 'headset' && !this.live) this.setTesting(on);
    this.env.onChange && this.env.onChange();
  }
  _sizeFor(src) { if (src === 'avacam') this._sizeCanvas(960, 540); else if (src === 'headset') { if (this.camStream) this._mrSize(); } else this._sizeCanvas(1280, 720); }
  setFit(k, v) { if (k in FIT_DEF) { this.fit[k] = v; ls.set(FIT, JSON.stringify(this.fit)); if (k === 'gear') this._gearChanged(); this.env.onChange && this.env.onChange(); } }
  setHocc(v) { this.hocc = ['soft', 'holo'].includes(v) ? v : 'off'; ls.set('vire.hcamOcc', this.hocc); this.env.onChange && this.env.onChange(); }   // #745
  setHnear(v) { this.hnear = Math.max(0.4, Math.min(1.5, Math.round(v * 20) / 20)); ls.set('vire.hcamNear', String(this.hnear)); this.env.onChange && this.env.onChange(); }
  setShres(w) { this.shres = w === 1280 ? 1280 : 960; ls.set('vire.showRes', String(this.shres)); this.env.onChange && this.env.onChange(); }   // #913 the layer is rebuilt at the new size on its next frame
  setHres(w) { this.hres = w === 1280 ? 1280 : 960; ls.set('vire.hcamRes', String(this.hres)); if (this.source === 'headset' && this.camStream) { this._mrSize(); this._caps(); } this.env.onChange && this.env.onChange(); }   // #590
  resetFit() { const g = this.fit.gear; this.fit = { ...FIT_DEF, gear: g }; ls.set(FIT, JSON.stringify(this.fit)); this.env.onChange && this.env.onChange(); }
  async _gearChanged() {   // HEADSET CAM on air: switch between the MR canvas and the raw camera
    if (!this.live || this.source !== 'headset' || !this.vSender) return;
    try { const t = await this._videoTrack('headset'); await this.vSender.replaceTrack(t); this.vTrack = t; this._tvFollow(); } catch (e) { this.msg = 'Camera: ' + e.message; }
  }
  get _vrHeadset() { return this.source === 'headset' && !(this.env.inAR && this.env.inAR()); }   // #942 FULL VR: virtual 1st-person headset camera (no physical passthrough cam)
  async setTesting(on) {
    if (on === this.testing) return;
    if (on) {
      if (this._vrHeadset) { this._stopCam(); this._sizeCanvas(1280, 720); this.testing = true; }
      else { try { await this._openCam(); this._mrSize(); this.testing = true; } catch (e) { this.msg = 'Camera: ' + e.message; } }
    }
    else { this.testing = false; if (!(this.live && this.source === 'headset')) this._stopCam(); }
    this.env.onChange && this.env.onChange();
  }
  get live() { return this.state === 'live' || this.state === 'connecting'; }
  get wantsCam() { return this.active && (this.source === 'avacam' || this.show3d || (this.stuRun && this.source === 'show')) && !(this.stuRun && this.stu.mode !== 'show'); }   // #544 + DirroVJ in SHOWTIME!: its camera (pose for the dome / RENDER: LAPTOP) follows the GoPro pick even with no 3D object on   // #380 LIVE DJ! / KEY! film from the S8, not the DJ camera   // main.js keeps the DJ CAM (pose, aim, robot) running for us
  get needsCamRT() { return this.active && this.source === 'avacam'; }   // only AVACAM uses the DJ CAM's own picture
  hasKey() { return !!streamKey.get(); }
  keyHint() { const k = streamKey.get(); return k ? '••••' + k.slice(-4) : 'no key'; }
  elapsed() { if (!this.t0) return '00:00:00'; const s = Math.floor((performance.now() - this.t0) / 1000); return [s / 3600, s / 60 % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':'); }
  _set(state, msg = '') { this.state = state; this.msg = msg; this.env.onChange && this.env.onChange(); }

  // ---- picture ----
  async _videoTrack(src) {
    if (src === 'headset') {
      if (!(this.env.inAR && this.env.inAR())) {   // #942 FULL VR: virtual 1st-person VR camera on canvasTrack (never wakes physical passthrough cam)
        this._stopCam();
        this._sizeCanvas(1280, 720);
        if (!this.canvasTrack || this.canvasTrack.readyState !== 'live') { this.canvasTrack = this.canvas.captureStream(0).getVideoTracks()[0]; this.canvasTrack.contentHint = 'motion'; }
        return this.canvasTrack;
      }
      await this._openCam();
      if (!this.fit.gear) { const t = this.camStream.getVideoTracks()[0]; t.contentHint = 'motion'; return t; }
      this._mrSize();
      if (!this.canvasTrack || this.canvasTrack.readyState !== 'live') { this.canvasTrack = this.canvas.captureStream(0).getVideoTracks()[0]; this.canvasTrack.contentHint = 'motion'; }
      return this.canvasTrack;
    }
    if (src === 'phone') {
      const t = this.env.phoneTrack && this.env.phoneTrack();
      if (!t) throw new Error('no phone LIVE picture (link the phone first)');
      return t;
    }
    if (!this.canvasTrack || this.canvasTrack.readyState !== 'live') { this.canvasTrack = this.canvas.captureStream(0).getVideoTracks()[0]; this.canvasTrack.contentHint = 'motion'; }
    if (src === 'avacam') this._sizeCanvas(960, 540); else this._sizeCanvas(1280, 720);   // card, show, wall: 1280 x 720
    this.layerOk = false;
    this.cardT = 0;
    return this.canvasTrack;
  }
  _sizeCanvas(w, h) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; } }
  async _openCam() {
    if (this.camStream && this.camStream.getVideoTracks()[0].readyState === 'live') return;
    this.camStream = this.env.testCam ? this.env.testCam() : await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } }, audio: false });
    const v = this.camVideo || (this.camVideo = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true }));
    if (!v.isConnected) { Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' }); document.body.appendChild(v); }   // frame callbacks only run for a video on the page
    v.srcObject = this.camStream; await v.play().catch(() => {});
    this.camFrameT = 0; this.camNew = false; this.rvfcT = 0;
    if (v.requestVideoFrameCallback) {
      const cb = (now, md) => { if (v.srcObject !== this.camStream) return; this.camFrameT = md.captureTime || md.expectedDisplayTime - 45 || now - 45; this.camNew = true; this.rvfcT = performance.now(); v.requestVideoFrameCallback(cb); };
      v.requestVideoFrameCallback(cb);
    }
  }
  _mrSize() {   // the camera's own shape, 960 wide; #590 or 1280 wide cropped to 16:9 (the full camera width, a strip off the top and bottom)
    const st = this.camStream ? this.camStream.getVideoTracks()[0].getSettings() : {}, a = st.width && st.height ? st.width / st.height : 4 / 3;
    if (this.hres === 1280) this._sizeCanvas(1280, Math.min(720, Math.round(1280 / a / 2) * 2));
    else this._sizeCanvas(960, Math.round(960 / a / 2) * 2);
  }
  _stopCam() { if (this.camStream) { this.camStream.getTracks().forEach(t => t.stop()); this.camStream = null; } if (this.camVideo) this.camVideo.srcObject = null; }

  async setSource(src) {
    if (src === 'avacam') src = 'show';   // #918 old callers: DirroDj📹 is DIRRODJ CAM now
    if (!SOURCES[src]) return;
    const prev = this.source; this.source = src; ls.set(SRC, src);
    if (this.rehearse && !this.live) {   // #339 MONITOR off air: follow the new source
      this._sizeFor(src); this.layerOk = false;
      if (prev === 'headset' && src !== 'headset') this.setTesting(false); else if (src === 'headset') await this.setTesting(true);
      if (src === 'phone' || src === 'pcam') this.env.phoneLive && this.env.phoneLive(true, this._pcamOpts()); else if (prev === 'phone' || prev === 'pcam') this.env.phoneLive && this.env.phoneLive(false);
      this._audioDelay();
    }
    this._tvFollow();   // #376
    this._stuFollow();   // #380
    if (!this.live || !this.vSender) { this.env.onChange && this.env.onChange(); return; }
    try {
      if (src === 'phone' || src === 'pcam') this.env.phoneLive && this.env.phoneLive(true, this._pcamOpts());
      const t = await this._videoTrack(src);
      await this.vSender.replaceTrack(t); this.vTrack = t;
      await this._caps();
      if (prev === 'headset' && src !== 'headset' && !this.testing) this._stopCam();
      if ((prev === 'phone' || prev === 'pcam') && src !== 'phone' && src !== 'pcam') this.env.phoneLive && this.env.phoneLive(false);
      this._audioDelay();
      this.msg = '';
    } catch (e) { this.source = prev; ls.set(SRC, prev); this.msg = 'Source: ' + e.message; }
    this.env.onChange && this.env.onChange();
  }

  // #445 a picture or an animated GIF on the CARD (sponsor message, theme night, a QR code); null = the main card again
  setCardPic(file) {
    const o = this.cardPic; if (o) { URL.revokeObjectURL(o.url); if (o.el.parentNode) o.el.remove(); }
    this.cardPic = null; this.cardT = 0;
    if (!file) { this.env.onChange && this.env.onChange(); return Promise.resolve(false); }
    const url = URL.createObjectURL(file), el = new Image(), gif = /gif$/i.test(file.type) || /\.gif$/i.test(file.name);
    el.style.cssText = 'position:fixed;left:-20000px;top:0;width:8px;height:8px;opacity:0.01;pointer-events:none';
    if (gif) document.body.appendChild(el);   // an animated GIF only moves while it is in the page
    return new Promise(res => {
      el.onload = () => { this.cardPic = { el, url, gif, name: file.name }; this.cardT = 0; this.env.onChange && this.env.onChange(); res(true); };
      el.onerror = () => { URL.revokeObjectURL(url); if (el.parentNode) el.remove(); res(false); };
      el.src = url;
    });
  }
  drawCard(now) {   // ~1 fps redraw, the encoder gets a frame every 100 ms so Twitch never sees a stall (a GIF: every 70 ms)
    const g = this.g, W = 1280, H = 720;
    if (this.cardPic) {   // the whole picture on black
      const im = this.cardPic.el, iw = im.naturalWidth || 1, ih = im.naturalHeight || 1, k = Math.min(W / iw, H / ih);
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.drawImage(im, (W - iw * k) / 2, (H - ih * k) / 2, iw * k, ih * k); return;
    }
    const gr = g.createRadialGradient(640, 300, 40, 640, 360, 780); gr.addColorStop(0, '#1b2233'); gr.addColorStop(1, '#05070c');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.textBaseline = 'middle'; g.font = '800 150px system-ui,sans-serif';
    g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.fillText('Dirro', 640, 250);
    g.textAlign = 'left'; g.fillStyle = '#e0202a'; g.fillText('DJ', 640, 250);
    const blink = Math.floor(now / 700) % 2 === 0;
    g.fillStyle = blink ? '#e0202a' : '#5a1014'; g.beginPath(); g.arc(560, 400, 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 54px system-ui,sans-serif'; g.fillText('LIVE  ON VINYL', 595, 402);
    const np = (this.env.nowPlaying && this.env.nowPlaying()) || {};
    g.textAlign = 'center'; g.font = '600 38px system-ui,sans-serif'; g.fillStyle = '#dfe6f2';
    const fit = (s, y) => { s = s || ''; while (s.length > 4 && g.measureText(s).width > 1160) s = s.slice(0, -2); g.fillText(s, 640, y); };
    if (np.a) fit('▶ ' + np.a, 520);
    if (np.b) fit(np.b, 580);
    this._drawQr(g);
  }
  // #370 the Twitch QR: white plate with the 4-module quiet zone the scanners want, 7 px modules (≈ 260 px), top right,
  // address under it. Drawn once into its own canvas, then copied (the card redraws every second).
  _drawQr(g) {
    if (!this._qrCv) {
      const n = QR_ROWS.length, M = 7, Q = 4, S = (n + 2 * Q) * M, c = this._qrCv = document.createElement('canvas'); c.width = c.height = S;
      const q = c.getContext('2d'); q.fillStyle = '#ffffff'; q.fillRect(0, 0, S, S); q.fillStyle = '#000000';
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (QR_ROWS[y][x] === '1') q.fillRect((x + Q) * M, (y + Q) * M, M, M);
    }
    const S = this._qrCv.width, x = 1280 - 24 - S, y = 24;
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect ? g.roundRect(x - 6, y - 6, S + 12, S + 12, 14) : g.rect(x - 6, y - 6, S + 12, S + 12); g.fill();
    g.drawImage(this._qrCv, x, y);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b9a3ff'; g.font = '700 22px system-ui,sans-serif'; g.fillText('FOLLOW ON TWITCH', x + S / 2, y + S + 28);
    g.fillStyle = '#ffffff'; g.font = '700 24px system-ui,sans-serif'; g.fillText(QR_SHOW, x + S / 2, y + S + 56);
  }

  _avacamFrame() {
    const dc = this.env.djcam, r = this.env.renderer; if (!dc || this.busy || dc.n === this.camN) return;
    this.camN = dc.n;
    const W = 960, H = 540;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      this.cpMat = new THREE.ShaderMaterial({ uniforms: { map: { value: null } }, vertexShader: COPY_VS, fragmentShader: COPY_FS, depthTest: false, depthWrite: false });
      this.cpScene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.cpMat); q.frustumCulled = false; this.cpScene.add(q);
      this.cpCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.buf = new Uint8Array(W * H * 4); this.img = new ImageData(new Uint8ClampedArray(this.buf.buffer), W, H);
    }
    this.cpMat.uniforms.map.value = dc.rt.texture;
    const prevRT = r.getRenderTarget(), prevXR = r.xr.enabled;
    r.xr.enabled = false; r.setRenderTarget(this.rt); r.render(this.cpScene, this.cpCam); r.setRenderTarget(prevRT); r.xr.enabled = prevXR;
    let readRT = this.rt;
    { const C = this.env.cine; if (C && C.lookActive(false)) readRT = C.processLook(r, this.rt.texture, null, W, H, dc.cam || this.env.camera, false); }   // #917 MIAMI on DirroDj📹 too (no depth here: no rack focus)
    this.busy = true;
    r.readRenderTargetPixelsAsync(readRT, 0, 0, W, H, this.buf).then(() => {
      this.busy = false; if (!this.active || this.source !== 'avacam') return;
      this.g.putImageData(this.img, 0, 0); if (this.canvasTrack) this.canvasTrack.requestFrame();
    }).catch(() => { this.busy = false; });
  }

  _headPose(now) {   // centre-eye pose history (~0.5 s), for matching each camera frame's capture time
    const r = this.env.renderer, c = r.xr.isPresenting ? r.xr.getCamera() : this.env.camera; if (!c) return;
    let e = this.hist.length > 40 ? this.hist.shift() : { t: 0, m: new THREE.Matrix4() };
    e.t = now; e.m.copy(c.matrixWorld); this.hist.push(e);
  }
  _poseAt(t, out) {
    const H = this.hist; if (!H.length) return false;
    let b = H.length - 1; while (b > 0 && H[b - 1].t >= t) b--;
    const B = H[b], A = H[Math.max(0, b - 1)];
    if (B.t <= t || A === B) { out.copy(B.m); return true; }
    const k = Math.min(1, Math.max(0, (t - A.t) / (B.t - A.t)));
    const pa = _v1.setFromMatrixPosition(A.m), pb = _v2.setFromMatrixPosition(B.m), qa = _q1.setFromRotationMatrix(A.m), qb = _q2.setFromRotationMatrix(B.m);
    out.compose(pa.lerp(pb, k), qa.slerp(qb, k), _s1); return true;
  }
  _mrFrame() {   // one camera frame -> gear from the camera's pose -> laid over the picture -> read back
    const r = this.env.renderer, v = this.camVideo; if (!v || !this.camNew || this.busy || !v.videoWidth) return;
    this.camNew = false;
    const W = this.canvas.width, H = this.canvas.height, F = this.fit;
    if (!this.mr || this.mr.W !== W || this.mr.H !== H) {
      if (this.mr) { this.mr.rt.dispose(); this.mr.out.dispose(); this.mr.hmRT.dispose(); }
      const half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
      const mr = this.mr = { W, H };
      mr.rt = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }); mr.rt.vireAces = true;
      mr.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      mr.hmRT = new THREE.WebGLRenderTarget(Math.round(W / 2), Math.round(H / 2), { depthBuffer: true });   // #745 the near-hands mask (half size)
      mr.cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 40);
      mr.tex = new THREE.VideoTexture(v); mr.tex.colorSpace = THREE.NoColorSpace;
      mr.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: mr.rt.texture }, cam: { value: mr.tex }, cv: { value: new THREE.Vector2(0, 1) }, hm: { value: mr.hmRT.texture }, hk: { value: new THREE.Vector4(0, 0, 2 / W, 2 / H) }, hcol: { value: new THREE.Vector3(...HOLO_COL) } }, vertexShader: COPY_VS, fragmentShader: MR_FS, depthTest: false, depthWrite: false });
      mr.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mr.mat); q.frustumCulled = false; mr.scene.add(q);
      mr.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      mr.buf = new Uint8Array(W * H * 4); mr.img = new ImageData(new Uint8ClampedArray(mr.buf.buffer), W, H);
    }
    const mr = this.mr;
    if (mr.tex.image !== v) { mr.tex.image = v; }
    { const k = Math.min(1, (H / W) / (v.videoHeight / v.videoWidth)); mr.mat.uniforms.cv.value.set((1 - k) / 2, k); }   // #590 centre crop when the stream is wider than the camera (the gear's vertical fov follows W / H already)
    if (v.readyState >= 2) mr.tex.needsUpdate = true;   // three's VideoTexture waits for frame callbacks, which may not run (see above)
    if (!this._poseAt(this.camFrameT - F.lag, _m1)) return;
    // camera = head pose x lens offset (mm, head axes) x tilt / turn / roll
    _m2.compose(_v1.set(F.x / 1000, F.y / 1000, F.z / 1000), _q1.setFromEuler(_e1.set(F.tilt * DEG, F.turn * DEG, F.roll * DEG, 'YXZ')), _s1);
    mr.cam.matrixWorld.multiplyMatrices(_m1, _m2); mr.cam.matrixWorldInverse.copy(mr.cam.matrixWorld).invert();
    mr.cam.matrixWorld.decompose(mr.cam.position, mr.cam.quaternion, mr.cam.scale);
    const vf = 2 * Math.atan(Math.tan(F.hfov * DEG / 2) / (W / H)) / DEG;
    if (mr.cam.fov !== vf || mr.cam.aspect !== W / H) { mr.cam.fov = vf; mr.cam.aspect = W / H; mr.cam.updateProjectionMatrix(); }
    const sc = this.env.scene, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled, prevSh = r.shadowMap.autoUpdate, prevCol = r.getClearColor(_c1), prevA = r.getClearAlpha();
    const undo = this.env.mrPrep ? this.env.mrPrep() : null;
    try {
      r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0);
      mr.cam.updateMatrixWorld = () => {};   // keep the composed pose (three would rebuild it from position / quaternion)
      r.setRenderTarget(mr.rt); r.clear(); r.render(sc, mr.cam);
      {   // #745 SOFT / HOLO: the headset's depth (redrawn from this camera's pose) cuts the gear where real things are in front; HOLO also marks your hands
        const rd = this.hocc !== 'off' && this.env.realDepth && this.env.realDepth(), cp = rd ? rd.camPasses() : null, go = !!(cp && cp.set(true, this.hnear)), ac = r.autoClear;
        mr.mat.uniforms.hk.value.x = go ? (this.hocc === 'holo' ? 2 : 1) : 0; mr.mat.uniforms.hk.value.y = performance.now() / 1000; this.hoccOk = go;
        if (go) { r.autoClear = false; r.render(cp.occ, mr.cam); r.autoClear = ac;
          if (this.hocc === 'holo') { r.setRenderTarget(mr.hmRT); r.setClearColor(0x000000, 1); r.clear(); r.render(cp.mask, mr.cam); r.setClearColor(0x000000, 0); } }
      }
      r.setRenderTarget(mr.out); r.render(mr.scene, mr.oc);
      const hcRT = this.env.cine ? this.env.cine.processHeadsetRT(r, mr.out.texture, W, H) : null;
      mr.readRT = hcRT || mr.out;
    } finally {
      r.setClearColor(prevCol, prevA); r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevSh; r.setRenderTarget(prevRT);
      if (undo) undo();
    }
    this.busy = true; const buf = mr.buf, img = mr.img;
    r.readRenderTargetPixelsAsync(mr.readRT || mr.out, 0, 0, W, H, buf).then(() => {
      this.busy = false; if (!this.running || this.source !== 'headset' || this.mr !== mr) return;
      this.g.putImageData(img, 0, 0); if (this.canvasTrack && this.sending) this.canvasTrack.requestFrame();
      this.mrFrames = (this.mrFrames || 0) + 1;
    }).catch(() => { this.busy = false; });
  }

  // ---- #347 PHONE CAM ----
  _pcamTick(now) {
    const v = this.env.phoneVideo && this.env.phoneVideo();
    if (this.pc_.lat) this._record(now);
    if (!v || !v.videoWidth) { this.pkMsg = 'waiting for the phone video (link the phone, fixed camera mode)'; if (now - this.frameT > 500) { this.frameT = now; this._pcamWaiting(); } return; }
    if (v !== this.pkV) {   // new frame callbacks for this element (they also measure the delay)
      this.pkV = v; this.pkRv = 0;
      if (!v.isConnected) { Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none' }); document.body.appendChild(v); }
      if (v.requestVideoFrameCallback) {
        const cb = (t, md) => {
          if (this.pkV !== v) return; this.pkNew = true; this.pkRv = performance.now();
          const d = md.captureTime ? t - md.captureTime : md.receiveTime ? t - md.receiveTime + 70 : null;   // +70: the phone's own camera + encoder, not measured
          if (d != null && d > 0 && d < 2000) this.delay = this.delay == null ? d : this.delay * 0.95 + d * 0.05;
          v.requestVideoFrameCallback(cb);
        };
        v.requestVideoFrameCallback(cb);
      }
    }
    if (now - (this.pkRv || 0) > 300 && now - (this.pkPoll || 0) > 33) { this.pkPoll = now; this.pkNew = true; }   // no frame callbacks: ~30 a second
    if (now - this.gradeT > 500) { this.gradeT = now; this._pcamGrade(v); this._audioDelay(); }
    if (this.pkNew && !this.busy) { this.pkNew = false; this._pcamFrame(v, now); }
  }
  _pcamWaiting() {
    const g = this.g, W = this.canvas.width, H = this.canvas.height;
    g.fillStyle = '#05070c'; g.fillRect(0, 0, W, H); g.fillStyle = '#8c96a8'; g.font = '600 30px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('WEBCAM: ' + this.pkMsg, W / 2, H / 2); g.textBaseline = 'alphabetic';
    this._overlays(g, W, H); if (this.canvasTrack && this.sending) this.canvasTrack.requestFrame();
  }
  // LATENCY MATCH: the fast movers (hands, controllers, glove, sleeves) keep ~1 s of their local poses; the PHONE CAM
  // render puts them back where they were when the phone filmed the frame, then restores them.
  _record(now) {
    const nodes = this.env.movers ? this.env.movers() : []; if (!this.lh) this.lh = new Map();
    for (const o of nodes) {
      let h = this.lh.get(o); if (!h) this.lh.set(o, h = { t: new Float64Array(96), d: new Float32Array(96 * 10), i: 0, n: 0 });
      const k = h.i * 10; h.t[h.i] = now;
      o.position.toArray(h.d, k); o.quaternion.toArray(h.d, k + 3); o.scale.toArray(h.d, k + 7);
      h.i = (h.i + 1) % 96; h.n = Math.min(96, h.n + 1); h.seen = now;
    }
    if (this.lh.size > nodes.length + 64) for (const [o, h] of this.lh) if (now - h.seen > 2000) this.lh.delete(o);
  }
  _rewind(T) {   // -> undo
    if (!this.lh) return null; const undo = [];
    for (const [o, h] of this.lh) {
      if (performance.now() - h.seen > 200) continue;
      let best = -1; for (let j = 0; j < h.n; j++) { const i = (h.i - 1 - j + 96) % 96; if (h.t[i] <= T) { best = i; break; } }
      if (best < 0) best = (h.i - h.n + 96) % 96;   // older than the history: the oldest kept
      undo.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone(), o.matrixAutoUpdate ? null : o.matrix.clone()]);
      const k = best * 10; o.position.fromArray(h.d, k); o.quaternion.fromArray(h.d, k + 3); o.scale.fromArray(h.d, k + 7);
      if (!o.matrixAutoUpdate) o.matrix.compose(o.position, o.quaternion, o.scale);
    }
    return () => { for (const [o, p, q, sc, m] of undo) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(sc); if (m) o.matrix.copy(m); } };
  }
  _pcamGrade(v) {   // LIGHT MATCH: average colour of the person (matte-weighted, packed frame) and of the background
    const P = this.pc_, li = this.env.lightInfo ? this.env.lightInfo() : {}, pano = li.pano;
    const c = this.gc || (this.gc = Object.assign(document.createElement('canvas'), { width: 96, height: 36 })), g = c.getContext('2d', { willReadFrequently: true });
    const packed = Math.abs(v.videoWidth / v.videoHeight - 1920 / 720) < 0.06;
    let gain = [1, 1, 1];
    if (packed && P.light) {
      g.drawImage(v, 0, 0, 96, 36); const px = g.getImageData(0, 0, 96, 36).data;
      let r = 0, gg = 0, b = 0, w = 0;
      for (let y = 0; y < 36; y++) for (let x = 0; x < 64; x++) {
        const mx = Math.min(95, Math.round(64.8 + x * 31.2 / 64)), m = px[(y * 96 + mx) * 4] / 255; if (m < 0.5) continue;
        const i = (y * 96 + x) * 4; r += px[i] * m; gg += px[i + 1] * m; b += px[i + 2] * m; w += m;
      }
      if (w > 20) {
        r /= w * 255; gg /= w * 255; b /= w * 255;
        const lum = Math.max(0.03, 0.2126 * r + 0.7152 * gg + 0.0722 * b), cl = (x, a, z) => Math.min(z, Math.max(a, x));
        const pl = pano ? Math.max(0.03, 0.2126 * pano[0] + 0.7152 * pano[1] + 0.0722 * pano[2]) : 1;
        const tint = pano ? pano.map(x => cl(x / pl, 0.8, 1.25)) : [1, 1, 1], ex = cl(Math.sqrt(0.42 / lum), 0.7, 1.35);
        gain = [r, gg, b].map((m, i) => 1 + (cl(lum / Math.max(0.01, m), 0.8, 1.25) * tint[i] * ex - 1) * P.lightStr);
      }
    }
    const e = Math.pow(2, P.expo); this.gradeTo = gain.map(x => x * e);
    // what surrounds the person: the background's average (the wrap light)
    let bgAvg = pano || [0.3, 0.3, 0.35];
    if (this.showOpt.backdrop !== 'dome' && this.bgC) { g.drawImage(this.bgC, 0, 0, 16, 9); const px = g.getImageData(0, 0, 16, 9).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < px.length; i += 4) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; } const n = px.length / 4 * 255; bgAvg = [r / n, gg / n, b / n]; }
    this.wrapCol = bgAvg;
  }
  _pcamFrame(v, now) {
    const r = this.env.renderer, P = this.pc_, cam6 = this.env.phoneCam && this.env.phoneCam(), rig = this.env.rig;
    const packed = Math.abs(v.videoWidth / v.videoHeight - 1920 / 720) < 0.06;
    const asp = cam6 && cam6.vw ? cam6.vw / cam6.vh : packed ? 16 / 9 : v.videoWidth / v.videoHeight;
    const W = 1280, H = Math.round(W / asp / 2) * 2;
    this._sizeCanvas(W, H);
    this.pkMsg = !cam6 ? 'plain camera: gear not drawn' : !cam6.ff ? 'phone in AR mode: switch it to fixed camera' : '';
    if (!this.pk || this.pk.W !== W || this.pk.H !== H) {
      if (this.pk) { this.pk.rt.dispose(); this.pk.out.dispose(); this.pk.bgRT.dispose(); }
      const half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
      const pk = this.pk = { W, H };
      pk.rt = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }); pk.rt.vireAces = true;
      pk.bgRT = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType }); pk.bgRT.vireAces = true;
      pk.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      pk.cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 40); pk.cam.updateMatrixWorld = () => {};
      pk.tex = new THREE.VideoTexture(v); pk.tex.colorSpace = THREE.NoColorSpace; pk.tex.generateMipmaps = false;
      this.bgC = this.bgC || Object.assign(document.createElement('canvas'), { width: W, height: H }); this.bgC.width = W; this.bgC.height = H;
      pk.bgTex = new THREE.CanvasTexture(this.bgC); pk.bgTex.colorSpace = THREE.NoColorSpace;
      pk.mat = new THREE.ShaderMaterial({ uniforms: {
        map: { value: pk.rt.texture }, cam: { value: pk.tex }, bg: { value: pk.bgTex }, green: { value: 0 }, bgLin: { value: 0 }, showMatte: { value: 0 }, gEv: { value: 0 }, gGam: { value: 1 }, gTint: { value: 0 }, gTemp: { value: 0 },
        wrap: { value: 0 }, glow: { value: 0 }, pack: { value: new THREE.Vector4(1280 / 1920, 0, 1296 / 1920, 624 / 1920) },
        gain: { value: new THREE.Vector3(1, 1, 1) }, wrapCol: { value: new THREE.Vector3() }, glowCol: { value: new THREE.Vector3() }, glowDir: { value: new THREE.Vector2(1, 0) }, texel: { value: new THREE.Vector2(1 / W, 1 / H) } },
        vertexShader: COPY_VS, fragmentShader: PCAM_FS, depthTest: false, depthWrite: false });
      pk.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pk.mat); q.frustumCulled = false; pk.scene.add(q);
      pk.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      pk.buf = new Uint8Array(W * H * 4); pk.img = new ImageData(new Uint8ClampedArray(pk.buf.buffer), W, H);
    }
    const pk = this.pk, U = pk.mat.uniforms, cam = pk.cam;
    if (pk.tex.image !== v) pk.tex.image = v;
    if (v.readyState >= 2) pk.tex.needsUpdate = true;
    const green = packed, li = this.env.lightInfo ? this.env.lightInfo() : {};
    // camera = rig x the phone's rig-space pose; the FULL video's vertical fov
    const ok = !!(cam6 && cam6.ff && rig);
    if (ok) {
      _m2.compose(_v1.fromArray(cam6.p), _q1.fromArray(cam6.q), _s1); rig.updateMatrixWorld();
      cam.matrixWorld.multiplyMatrices(rig.matrixWorld, _m2); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.matrixWorld.decompose(cam.position, cam.quaternion, cam.scale);
      if (cam.fov !== cam6.ff || cam.aspect !== asp) { cam.fov = cam6.ff; cam.aspect = asp; cam.updateProjectionMatrix(); }
    }
    // background (green screen): the VISUALS full frame, or the dome / pano from the phone's view
    let bgLin = 0;
    if (green) {
      const sky = this.env.skyGroup && this.env.skyGroup(), bd = this.showOpt.backdrop;   // #374 the shared backdrop: dome, the VISUALS frame, or just the dark gradient (NONE)
      if (bd === 'dome' && ok && sky && li.skyReady) bgLin = 1;
      else {
        const g = this.bgC.getContext('2d'), L = (this.env.wallSource && this.env.wallSource()) || [];
        const gr = g.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H / 2, W * 0.65); gr.addColorStop(0, '#141a28'); gr.addColorStop(1, '#030409'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        if (bd === 'visuals') for (const l of L) { if (!l || !l.el || l.gain === 0) continue; g.globalAlpha = l.gain == null ? 1 : Math.min(1, l.gain); g.globalCompositeOperation = l.add ? 'lighter' : 'source-over'; this._cover(g, l.el, W, H, l.flip); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; pk.bgTex.needsUpdate = true;
      }
    }
    U.bg.value = bgLin ? pk.bgRT.texture : pk.bgTex; U.bgLin.value = bgLin; U.green.value = green ? 1 : 0; U.showMatte.value = P.matte ? 1 : 0; U.gEv.value = +P.expo || 0; U.gGam.value = +P.gam || 1; U.gTint.value = +P.tint || 0; U.gTemp.value = +P.temp || 0;   // #734 #742
    // LIGHT MATCH
    const gt = this.gradeTo || [1, 1, 1]; this.grade.lerp(_v3.set(gt[0], gt[1], gt[2]), 0.25); U.gain.value.copy(this.grade);
    const lm = P.light && green; U.wrap.value = lm ? P.wrap : 0; U.glow.value = lm && ok && li.keyDir ? P.glow : 0;
    if (this.wrapCol) U.wrapCol.value.fromArray(this.wrapCol);
    if (lm && ok && li.keyDir) {
      const d = _v4.copy(li.keyDir).transformDirection(cam.matrixWorldInverse), len = Math.hypot(d.x, d.y);
      U.glowDir.value.set(d.x, d.y).divideScalar(len || 1); U.glow.value *= Math.min(1, len * 1.5);
      const kc = li.keyCol || [1, 1, 1]; U.glowCol.value.set(kc[0], kc[1], kc[2]).multiplyScalar(0.55);
    }
    U.texel.value.set(1 / W, 1 / H);
    this._wallShot = false;   // #374 no 3D LED wall in the phone shot (it would paint over you), so the scroller is the flat band
    const sc = this.env.scene, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled, prevSh = r.shadowMap.autoUpdate, prevCol = r.getClearColor(_c1), prevA = r.getClearAlpha();
    const undo = ok && this.env.pcamPrep ? this.env.pcamPrep(cam) : null;   // #374 cam: props farther from it than the DJ are left out
    const back = ok && P.lat ? this._rewind(now - this.latMs) : null;
    try {
      r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0);
      if (bgLin) {
        const sky = this.env.skyGroup(), sv = sky.visible; sky.visible = true; cam.layers.mask = 3;
        r.setRenderTarget(pk.bgRT); r.clear(); r.render(sky, cam); sky.visible = sv;
      }
      cam.layers.mask = 1 | (this.env.pcamLayers ? this.env.pcamLayers() : 0);   // layer 0: gear, LED wall, chalkboard; #734 + the robot's layer when only its hands are drawn
      r.setRenderTarget(pk.rt); r.clear(); if (ok) r.render(sc, cam);
      r.setRenderTarget(pk.out); r.render(pk.scene, pk.oc);
    } finally {
      if (back) back();
      r.setClearColor(prevCol, prevA); r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevSh; r.setRenderTarget(prevRT);
      if (undo) undo();
    }
    this.busy = true; const buf = pk.buf, img = pk.img;
    r.readRenderTargetPixelsAsync(pk.out, 0, 0, W, H, buf).then(() => {
      this.busy = false; if (!this.active || this.source !== 'pcam' || this.pk !== pk) return;
      this.g.putImageData(img, 0, 0); this._overlays(this.g, W, H);
      if (this.canvasTrack && this.sending) this.canvasTrack.requestFrame();
      this.pkFrames = (this.pkFrames || 0) + 1;
    }).catch(() => { this.busy = false; });
  }
  // the real lamp hint: where the panorama's light comes from, seen from the DJ facing the phone
  lampHint() {
    const li = this.env.lightInfo ? this.env.lightInfo() : {}, c6 = this.env.phoneCam && this.env.phoneCam(), rig = this.env.rig;
    if (!li.keyDir || !c6 || !c6.q || !rig) return '';
    _q2.fromArray(c6.q).premultiply(rig.getWorldQuaternion(_q1)).invert();
    const d = _v4.copy(li.keyDir).applyQuaternion(_q2);   // phone camera space: +x camera right = the DJ's left, +z toward the phone = in front of the DJ
    const side = d.x > 0.35 ? 'to your left' : d.x < -0.35 ? 'to your right' : '', fb = d.z > 0.35 ? 'in front of you' : d.z < -0.35 ? 'behind you' : '';
    const ht = d.y > 0.6 ? 'high up' : d.y > 0.25 ? 'above head height' : 'at head height';
    return 'Real lamp: ' + [fb, side].filter(Boolean).join(', ') + (fb || side ? ', ' : '') + ht + ' (where the panorama\'s light comes from)';
  }

  // ---- SHOW / VIDEOWALL ----
  _showTick(now) {
    if (now - this.showT < 33) return;   // ~30 fps
    if ((this.source === 'show' && this.show3d) || this._vrHeadset) { if (!this.busy) { this.showT = now; this._layerFrame(); } }   // composed when the layer arrives
    else { this.showT = now; this._compose(); }
  }
  _layerFrame() {
    const r = this.env.renderer, vrHead = this._vrHeadset;
    const src = vrHead ? (r.xr.isPresenting ? r.xr.getCamera() : this.env.camera) : (this.env.showCam && this.env.showCam());
    if (!src) return;
    const W = this.shres || 960, H = Math.round(W * 9 / 16), O = this.showOpt;   // #913
    if (this.ly && this.ly.rt.width !== W && !this.busy) { const o = this.ly; this.ly = null; this.layerOk = false; if (o.rtD) { o.rtD.depthTexture.dispose(); o.rtD.dispose(); } o.rt.dispose(); o.out.dispose(); o.mat.dispose(); }
    if (this.ly && this.ly.rt.width !== W) return;   // a read-back of the old size is still in flight
    if (!this.ly) {
      const half = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
      const ly = this.ly = {};
      ly.rt = new THREE.WebGLRenderTarget(W, H, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4 }); ly.rt.vireAces = true;
      ly.rtOpts = { type: ly.rt.texture.type, samples: 4 };   /* #927 the depth-texture target (ly.rtD) is made only when a push-in needs the rack focus */
      ly.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      ly.cam = new THREE.PerspectiveCamera(50, W / H, 0.008, 40); ly.cam.updateMatrixWorld = () => {};   // #939 8 mm near plane (was 5 cm) for GoPro macro close-ups
      ly.mat = new THREE.ShaderMaterial({ uniforms: { map: { value: ly.rt.texture }, uWarp: { value: 0 }, uAsp: { value: 16 / 9 } }, vertexShader: COPY_VS, fragmentShader: SHOW_FS, depthTest: false, depthWrite: false });
      ly.scene = new THREE.Scene(); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ly.mat); q.frustumCulled = false; ly.scene.add(q);
      ly.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      ly.buf = new Uint8Array(W * H * 4); ly.img = new ImageData(new Uint8ClampedArray(ly.buf.buffer), W, H);
      ly.canvas = document.createElement('canvas'); ly.canvas.width = W; ly.canvas.height = H; ly.g = ly.canvas.getContext('2d');
    }
    const ly = this.ly, cam = ly.cam;
    cam.matrixWorld.copy(src.matrixWorld); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const fov = vrHead ? ((src.fov && isFinite(src.fov)) ? src.fov : 65) : src.fov;
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    // layer 0 holds every prop (gear, neon, ...): showPrep hides the ones that are switched off; the robot has its own layer
    if (vrHead) {
      cam.layers.mask = 1 | 2;   // #942 FULL VR 1st-person headset camera: layer 0 (booth/gear/hands/mono dome) + layer 1 (stereo dome left eye), no avatar body
    } else {
      cam.layers.mask = ((O.gear || O.gopro || O.panel || O.chalk || O.neon || O.backdrop === 'dome') ? 1 : 0) | (O.robot && this.env.avLayer != null ? 1 << this.env.avLayer : 0);
      // #933 owner: a stereo pano (e.g. the 5760 x 4320 over-under video, #931) vanished from the PREVIEW with DOME 3D on in the headset:
      // skybox.setStereo moves the dome's left-eye mesh to layer 1 and the right-eye mesh to layer 2. Add layer 1 so the PREVIEW shows the left eye.
      // Nothing else uses layers 1 / 2 (three's XR eye cameras); with DOME 2D or a mono pano the dome stays on layer 0 as before.
      if (O.backdrop === 'dome') cam.layers.mask |= 2;
    }
    this._wallShot = false;
    if (this.stuLocal) { const st = performance.now(); this._stuPose(cam, W, H, st); this.layerOk = false; this._stuPack(null, st); return; }   // #504 no scene render here: DirroVJ draws it
    const sc = this.env.scene, prevRT = r.getRenderTarget(), prevXR = r.xr.enabled, prevSh = r.shadowMap.autoUpdate, prevCol = r.getClearColor(_c1), prevA = r.getClearAlpha();
    const undo = vrHead ? (this.env.mrPrep ? this.env.mrPrep() : null) : (this.env.showPrep ? this.env.showPrep() : null);
    const stamp = performance.now(); if (this.stuShow) this._stuPose(cam, W, H, stamp);   // #380
    try {
      r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0);
      /* #927 (owner: the record crate flashed through the flight case for a frame or two on the PREVIEW, GoPros and DIRRODJ CAM):
         since #912 every shot rendered into an MSAA target with a depth texture. Now the plain target (as before #912) is used
         unless a DIRRODJ CAM push-in is actually blurring; only then the scene goes into the depth-texture target. */
      const C = this.env.cine, rack = !!(this.env.rackOn && this.env.rackOn()), pf = C && C.pushFocus;
      const needD = false;   // #930 owner: no depth buffer on the push-ins either (black shading on the face during punch in / out); was rack && pf && pf.w > 0.01
      if (needD && !ly.rtD) { ly.rtD = new THREE.WebGLRenderTarget(W, H, ly.rtOpts); ly.rtD.vireAces = true; ly.rtD.depthTexture = new THREE.DepthTexture(W, H); }
      const tgt = needD ? ly.rtD : ly.rt; ly.mat.uniforms.map.value = tgt.texture;
      ly.mat.uniforms.uWarp.value = (!vrHead && this.env.lensWarp) ? this.env.lensWarp() : 0; ly.mat.uniforms.uAsp.value = W / H;   /* #990 GoPro NORMAL fisheye */
      r.setRenderTarget(tgt); r.clear(); r.render(sc, cam);
      const gpRT = (this.env.cine && this.env.cine.S.mist !== 'off' && this.source === 'show' && O.backdrop === 'dome')
        ? this.env.cine.processGoProRT(r, tgt.texture, W, H, true, true) : null;
      if (gpRT) { ly.readRT = gpRT; }
      else { r.setRenderTarget(ly.out); r.render(ly.scene, ly.oc); ly.readRT = ly.out; }
      if (C && C.lookActive(rack)) ly.readRT = C.processLook(r, ly.readRT.texture, needD ? ly.rtD.depthTexture : null, W, H, cam, rack);   // #912 MIAMI grade / rack focus (push-ins only) + vignette
    } finally {
      r.setClearColor(prevCol, prevA); r.xr.enabled = prevXR; r.shadowMap.autoUpdate = prevSh; r.setRenderTarget(prevRT);
      if (undo) undo();
    }
    this.busy = true;
    r.readRenderTargetPixelsAsync(ly.readRT || ly.out, 0, 0, W, H, ly.buf).then(() => {
      this.busy = false; if (this.ly !== ly) return;
      ly.g.putImageData(ly.img, 0, 0); this.layerOk = true; ly.stamp = stamp;
      if (this.source === 'show' || this._vrHeadset) this._compose();
    }).catch(() => { this.busy = false; });
  }
  _cover(g, el, W, H, flip) {   // fill the frame, crop the long side
    const w = el.videoWidth || el.width, h = el.videoHeight || el.height; if (!w || !h) return false;
    const k = Math.max(W / w, H / h), dw = w * k, dh = h * k;
    g.save(); if (flip) { g.translate(0, H); g.scale(1, -1); }
    g.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh); g.restore(); return true;
  }
  _compose() {
    if (this.stuShow) {   // #380 the S8 adds the backdrop: send the scene with its matte
      const lay = this.source === 'show' && this.show3d && this.layerOk && this.ly;
      if (!lay) { const L = this.stuLink, c = this.env.showCam && this.env.showCam(); if (c && L) this._stuPose(c, 16, 9, performance.now()); }   // the dome still follows the camera with nothing 3D on
      return this._stuPack(lay ? this.ly.canvas : null, lay ? this.ly.stamp : performance.now());
    }
    const g = this.g, W = this.canvas.width, H = this.canvas.height, O = this.showOpt;
    // 1. visuals
    const bg = (O.backdrop === 'visuals' && this.env.wallSource && this.env.wallSource()) || [];
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const gr = g.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H / 2, W * 0.65); gr.addColorStop(0, '#141a28'); gr.addColorStop(1, '#030409');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (const L of bg) {
      if (!L || !L.el || L.gain === 0) continue;
      g.globalAlpha = L.gain == null ? 1 : Math.min(1, L.gain); g.globalCompositeOperation = L.add ? 'lighter' : 'source-over';
      this._cover(g, L.el, W, H, L.flip);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // 2. robot + gear
    if (((this.source === 'show' && this.show3d) || this._vrHeadset) && this.layerOk && this.ly) g.drawImage(this.ly.canvas, 0, 0, W, H);
    this._overlays(g, W, H);
    if (this.canvasTrack && this.sending) this.canvasTrack.requestFrame();
    this.showFrames = (this.showFrames || 0) + 1;
  }
  // #396 (owner) NOW PLAYING bar for Twitch and Cly3DTV: no BPM. A red tab with a spinning record, then a dark glass
  // panel with "NOW SPINNING" and artist – title. A new track: the old bar slides out (0.35 s), the new one slides in
  // from the left with a little overshoot (0.7 s), the red underline runs across, then the title is wiped in.
  _npBar(g, W, H) {
    const np = (this.env.nowPlaying && this.env.nowPlaying()) || {}, now = performance.now(), S = this._npS || (this._npS = { cur: '', t: 0, old: '', ot: -1e9 });
    const txt = np.a || '';
    if (txt !== S.cur) { if (S.cur) { S.old = S.cur; S.ot = now; } S.cur = txt; S.t = now + (S.old && now - S.ot < 350 ? 300 : 0); }
    const OUT = 350, IN = 700;
    if (S.old && now - S.ot < OUT) { const k = (now - S.ot) / OUT; this._npDraw(g, W, H, S.old, 1 - k * k, 1, now); }
    if (S.cur && now >= S.t) {
      const k = Math.min(1, (now - S.t) / IN), c1 = 1.4, back = 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);   // ease-out-back
      const reveal = Math.min(1, Math.max(0, (now - S.t - IN * 0.55) / 520));
      this._npDraw(g, W, H, S.cur, back, reveal, now);
    }
  }
  _npDraw(g, W, H, text, k, reveal, now) {
    const u = H / 720, x0 = Math.round(24 * u), y0 = Math.round(22 * u), h = Math.round(66 * u), tab = h;
    g.save(); g.textBaseline = 'middle'; g.textAlign = 'left';
    const tf = `700 ${Math.round(27 * u)}px system-ui,sans-serif`; g.font = tf;
    let s = text; while (s.length > 6 && g.measureText(s).width > W * 0.56) s = s.slice(0, -2); if (s !== text) s = s.slice(0, -1) + '…';
    const tw = g.measureText(s).width, pw = tw + Math.round(46 * u), full = tab + pw;
    const off = -(full + x0 + 20 * u) * (1 - k);
    g.translate(off, 0);
    // shadow + glass panel
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 18 * u; g.shadowOffsetY = 4 * u;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, 'rgba(26,29,38,0.6)'); gr.addColorStop(1, 'rgba(8,9,13,0.6)');   // #397 40 % see-through (owner)
    g.fillStyle = gr; g.beginPath(); g.roundRect(x0 + tab - 8 * u, y0, pw + 8 * u, h, [0, 10 * u, 10 * u, 0]); g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x0 + tab, y0, pw - 6 * u, Math.max(1, u));   // top edge light
    // the red tab with a spinning record (33 rpm)
    const tg = g.createLinearGradient(0, y0, 0, y0 + h); tg.addColorStop(0, '#f0303a'); tg.addColorStop(1, '#a8121b');
    g.fillStyle = tg; g.beginPath(); g.roundRect(x0, y0, tab, h, [10 * u, 0, 0, 10 * u]); g.fill();
    const cx = x0 + tab / 2, cy = y0 + h / 2, R = h * 0.36, a = now / 1000 * 3.49;
    g.fillStyle = '#0b0b0d'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = Math.max(1, u); for (const rr of [0.55, 0.72, 0.88]) { g.beginPath(); g.arc(cx, cy, R * rr, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.32)'; g.lineWidth = 2 * u; g.beginPath(); g.arc(cx, cy, R * 0.8, a, a + 0.9); g.stroke();   // the sheen going round
    g.fillStyle = '#e0202a'; g.beginPath(); g.arc(cx, cy, R * 0.34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.18, cy + Math.sin(a) * R * 0.18, R * 0.07, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0b0b0d'; g.beginPath(); g.arc(cx, cy, R * 0.06, 0, Math.PI * 2); g.fill();
    // the red underline runs across as it lands
    g.fillStyle = '#e0202a'; g.fillRect(x0 + tab, y0 + h - 3 * u, (pw - 6 * u) * Math.min(1, Math.max(0, k)), 3 * u);
    // NOW SPINNING, then the title wiped in
    const tx = x0 + tab + 18 * u;
    g.font = `800 ${Math.round(12 * u)}px system-ui,sans-serif`; g.fillStyle = '#ff5a62';
    try { g.letterSpacing = `${2.4 * u}px`; } catch {}
    g.fillText('NOW SPINNING', tx, y0 + 19 * u);
    try { g.letterSpacing = '0px'; } catch {}
    g.save(); g.beginPath(); g.rect(tx - 2, y0, (tw + 6) * reveal, h); g.clip();
    g.font = tf; g.fillStyle = '#ffffff'; g.fillText(s, tx, y0 + 43 * u);
    g.restore();
    g.restore();
  }
  _overlays(g, W, H) {   // 3. overlays (#347 PHONE CAM uses them too)
    const O = this.showOpt;
    const sc = this.env.scroller && this.env.scroller();
    if (false && O.scroll && sc && sc.on && sc.canvas && !this._wallShot) {   /* #908 sine band retired: the holoscroller is in the 3D shot */ const bh = Math.round(W * sc.canvas.height / sc.canvas.width * 0.66), yPos = typeof sc.yPos === 'number' ? sc.yPos : 0.05; const sy = Math.round((1 - yPos) * (H - bh - 16)) + 8; g.drawImage(sc.canvas, 0, sy, W, bh); /* #869 adjustable Y position */ }
    if (O.np) this._npBar(g, W, H);   // #396 the now-playing bar (no BPM), slides in on every new track
    if (O.chat && this.env.chat) {   // #340 the newest messages on the right, each fading out 40 s after it arrived
      const ch = this.env.chat(), now = performance.now(), recent = ch && ch.msgs.filter(m => !m.sys && now - m.t < 42000);
      if (recent && recent.length) {
        const sc2 = this.env.scroller && this.env.scroller(), bottom = H - 16 + 0 * (sc2 ? 1 : 0);   // #908
        drawChat(g, W - 452, 92, 432, bottom - 92, recent, { fs: 22, maxAge: 40, lineBg: 'rgba(0,0,0,0.45)' });
      }
    }
    if (O.logo) {
      g.font = '800 40px system-ui,sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'right';
      const x = W - 28, y = 48, w3 = g.measureText('DJ').width;
      g.fillStyle = '#e0202a'; g.fillText('DJ', x, y); g.fillStyle = '#ffffff'; g.fillText('Dirro', x - w3, y);
    }
    g.textBaseline = 'alphabetic';
  }

  tick(now = performance.now()) {   // from the frame loop, after the DJ CAM render
    if (this.stu.on && now - (this._stuT || 0) > 1000) { this._stuT = now; this._stuSync(); }   // #380
    if (this.stu.on && this.vjAllowed && this.s8 && now - this.s8.at > 10000 && !this.vjLost) { this.vjLost = true; this.env.onChange && this.env.onChange(); }   // #506 heartbeat: no status for 10 s
    if (this.source === 'headset' && !this._vrHeadset && (this.testing || ((this.live || this.stuShow) && this.fit.gear))) {
      this._headPose(now);
      // no frame callbacks (immersive session, video not composited): take a new picture ~30 times a second, 45 ms old
      if (now - (this.rvfcT || 0) > 300 && now - (this.pollT || 0) > 33) { this.pollT = now; this.camNew = true; this.camFrameT = now - 45; }
      this._mrFrame();
    }
    if (!this.active) return;
    if (this.stuRun && this.stu.mode !== 'show') { this._stuPhoneTick(now); return; }   // #380 LIVE DJ! / LIVE KEY!
    if (this.source === 'show' || this._vrHeadset || (this.stuRun && (this.source === 'pcam' || this.source === 'phone'))) {
      if (this._vrHeadset && this.camStream) this._stopCam();
      this._showTick(now);
    }
    else if (this.source === 'pcam') this._pcamTick(now);
    else if (this.source === 'card') {
      if (now - this.cardT > (this.cardPic && this.cardPic.gif ? 70 : 1000)) { this.cardT = now; this.drawCard(now); }
      if (now - this.frameT > 100 && this.canvasTrack) { this.frameT = now; this.canvasTrack.requestFrame(); }
    } else if (this.source === 'avacam') this._avacamFrame();
    if (this.live && now - (this.statT || 0) > 2000) { this.statT = now; this._stats(); }
  }

  async _stats() {
    if (!this.pc) return;
    try {
      const rep = await this.pc.getStats(); let bytes = 0;
      rep.forEach(s => { if (s.type === 'outbound-rtp') bytes += s.bytesSent || 0; });
      const t = performance.now();
      if (this._lb != null) this.kbps = Math.max(0, Math.round((bytes - this._lb) * 8 / (t - this._lt)));
      this._lb = bytes; this._lt = t; this.env.onChange && this.env.onChange();
    } catch {}
  }

  // ---- #376 Cly3DTV: a venue screen (venue.html) gets the same picture as Twitch, and the master sound if the tablet allows it ----
  // One second WebRTC link, made by net-link.js tvHost. The picture is the SAME track Twitch gets (the stream canvas, composed once), so the
  // Quest pays only one more encode; it also works off air (the shot then runs like the PREVIEW does, setRehearse), so a club-only night
  // needs no Twitch. Sound is the same master track Twitch gets (after the limiter, no CUE), with the same LATENCY MATCH hold-back.
  tvState() { return !this.tvSet.key ? (this.tvPairing ? 'pairing' : 'unpaired') : this.tvPairing ? 'pairing' : !this.tvSet.on ? 'off' : this.tvUp ? 'up' : 'waiting'; }
  _tvNote(m) { this.tvMsg = m; this.env.onChange && this.env.onChange(); }
  _tvSave() { ls.set(TVK, JSON.stringify(this.tvSet)); this.env.onChange && this.env.onChange(); }
  async _tvVideo() { return this.live && this.vTrack ? this.vTrack : await this._videoTrack(this.source); }
  async _tvAudio() {
    if (!this.tvSet.audio) return null;
    const eng = this.env.engine; if (!eng) return null;
    if (!eng.ctx) await eng.init({ latencyHint: 'interactive' });
    await eng.resume(); return eng.streamTrack();
  }
  async _tvFollow() { const l = this.tvLink; if (!l || !this.tvUp) return; try { await l.setVideo(await this._tvVideo()); } catch (e) { console.warn('venue screen picture', e); } }
  _tvOpen() {
    if (this.tvLink || !this.tvSet.key || (!this.tvSet.on && !this.tvPairing)) return;
    if (this.stu && this.stu.on) return;   // #380 the S8 studio is the screen while it is on
    this.tvLink = tvHost(this.tvSet.key, {
      video: () => this._tvVideo(), audio: () => this._tvAudio(),
      onOffer: () => { if (this.tvPairing) { clearTimeout(this._tvPairT); this.tvPairing = 0; this._tvSave(); this._tvNote('TV paired.'); } },
      onUp: () => this._tvUp(), onDown: () => this._tvDown(),
      onCtlOpen: () => { this.tvLink && this.tvLink.ctl({ t: 'hi', audio: !!this.tvSet.audio }); },
    });
  }
  _tvClose() { const l = this.tvLink; this.tvLink = null; if (l) l.close(); this._tvDown(); }
  _tvUp() {
    this.tvUp = true;
    if (!this.active) this.setRehearse(true);   // off air: draw the shot for the screen
    clearInterval(this._tvIv); let lb = 0, lt = 0;
    this._tvIv = setInterval(async () => {   // kbit/s and frames per second leaving for the screen, every 2 s
      const pc = this.tvLink && this.tvLink.pc; if (!pc) return;
      try { (await pc.getStats()).forEach(r => { if (r.type === 'outbound-rtp' && r.kind === 'video') { if (lt && r.timestamp > lt) this.tvKbps = Math.round((r.bytesSent - lb) * 8 / (r.timestamp - lt)); lb = r.bytesSent; lt = r.timestamp; this.tvFps = Math.round(r.framesPerSecond || 0); } }); } catch {}
    }, 2000);
    this.env.onChange && this.env.onChange();
  }
  _tvDown() {
    const was = this.tvUp; this.tvUp = false; clearInterval(this._tvIv); this._tvIv = 0; this.tvKbps = this.tvFps = 0;
    if (was) {
      if (this.rehearse && !this.live && !(this.env.monitorOn && this.env.monitorOn())) this.setRehearse(false);
      if (!this.live) { if (this.canvasTrack) { this.canvasTrack.stop(); this.canvasTrack = null; } this.env.engine && this.env.engine.streamStop && this.env.engine.streamStop(); }
    }
    this.env.onChange && this.env.onChange();
  }
  // pairing: the TV shows a 6-digit code, the tablet types it here; a fresh long key goes to the TV over the code's own relay topic, and the
  // pairing counts once the TV calls back under that key (45 s). On failure the old pairing (if any) comes back.
  async tvPair(code) {
    code = String(code || '').replace(/\D/g, '');
    if (code.length !== 6) { this._tvNote('The code has 6 digits.'); return false; }
    if (this.tvPairing) return false;
    const prev = { ...this.tvSet }, key = tvNewKey();
    this._tvClose(); this.tvSet = { ...prev, key, on: true }; this.tvPairing = Date.now(); this._tvNote('Looking for the TV…');
    this._tvOpen();
    try { await this.tvLink.ready; await tvPairSend(code, key); } catch (e) { return this._tvPairFail(prev, 'Could not reach the relay (' + e.message + ').'); }
    this._tvPairT = setTimeout(() => { if (this.tvPairing) this._tvPairFail(prev, 'No TV answered. Check the code on the TV (venue.html) and that it is still showing.'); }, 45000);
    return true;
  }
  _tvPairFail(prev, msg) { clearTimeout(this._tvPairT); this.tvPairing = 0; this._tvClose(); this.tvSet = prev; this._tvOpen(); this._tvNote(msg); return false; }
  tvForget() {
    const l = this.tvLink; this.tvLink = null;
    if (l) { l.ctl({ t: 'forget' }); setTimeout(() => l.close(), 500); }
    this._tvDown(); this.tvSet = { ...this.tvSet, key: '' }; this.tvPairing = 0; this._tvSave(); this._tvNote('Forgotten. The TV shows a new code.');
  }
  async setTv(k, v) {
    if (k === 'on') { this.tvSet.on = !!v; this._tvSave(); if (v) this._tvOpen(); else this._tvClose(); }
    else if (k === 'audio') { this.tvSet.audio = !!v; this._tvSave(); if (this.tvLink) { try { await this.tvLink.setAudio(v ? await this._tvAudio() : null); } catch (e) { console.warn('venue screen sound', e); } } }
  }

  // ---- WHIP ----
  async start() {
    if (this.live) return;
    const key = streamKey.get();
    if (!key) { this._set('error', 'No Twitch stream key: enter it on the start page'); return; }
    if (this.s8 && this.s8.tw === 'live' && this.stuLink && !this.stuTw) { this.stuTw = true; this.t0 = performance.now(); this._set('live', ''); return; }   // #697 never two streams on one key
    if (this.stu.on) {   // #380 the S8 goes live: it gets the key over the link (encrypted, DTLS) and keeps it
      // #556 DirroVJ streams first, the Quest is the fallback: DirroVJ must answer 'stuAck' within 3 s and be live within 20 s, else the
      // Quest switches DirroVJ off (as TAKE BACK) and goes live itself. Not linked / not allowed = the Quest goes live itself at once.
      if (!this.stuRun || !this.vjAllowed) { this._stuFallback(!this.stuRun ? 'DirroVJ not linked' : 'DirroVJ has not said hello yet'); return; }   // #506 the key never goes to a device the DJ hasn't allowed
      if (this.s8 && this.s8.tw === 'live') { this.stuTw = true; this.t0 = this.t0 || performance.now(); this._set('live', ''); return; }   // the desk is already live: adopt it
      const tok = this._stuTok = (this._stuTok || 0) + 1; this._stuAck = 0;
      this.stuTw = true; this.t0 = 0; this.stuLink.ctl({ k: 'stuLive', on: true, key, ack: tok }); this._set('connecting', 'Asking DirroVJ to go live…');
      setTimeout(() => { if (this.stuTw && this._stuTok === tok && this._stuAck !== tok) this._stuFallback('DirroVJ did not answer in 3 s'); }, 3000);
      setTimeout(() => { if (this.stuTw && this._stuTok === tok && this.state === 'connecting') this._stuFallback('DirroVJ could not reach Twitch in 20 s'); }, 20000);
      return;
    }
    this._set('connecting', 'Connecting to Twitch…');
    try {
      const eng = this.env.engine; if (!eng.ctx) await eng.init({ latencyHint: 'interactive' }); await eng.resume();
      this.aTrack = eng.streamTrack();
      if (this.source === 'phone' || this.source === 'pcam') this.env.phoneLive && this.env.phoneLive(true, this._pcamOpts());
      this.vTrack = await this._videoTrack(this.source);
      this._audioDelay();
      await this._connect(key);
      this.t0 = performance.now(); this.retries = 0; this._lb = null;
      this._set('live', '');
    } catch (e) { this._teardown(); this._set('error', e.message || String(e)); }
  }

  _stuFallback(why) {   // #556 the Quest takes Twitch over: tell DirroVJ to stand down (never two streams on one key), DirroVJ off, then go live here
    const L = this.stuLink; if (L && (this.stuTw || this._stuAck)) L.ctl({ k: 'stuLive', on: false });
    this.stuTw = false; this._stuTok = (this._stuTok || 0) + 1; this.vjFell = why;
    if (this.stu.on) this.setStudio('on', false);
    this._set('connecting', why + ': the Quest goes live itself…');
    setTimeout(() => { if (!this.live && this.state === 'connecting') this.start(); }, 900);
  }

  async _connect(key) {
    const pc = this.pc = new RTCPeerConnection({ bundlePolicy: 'max-bundle' });
    const at = pc.addTransceiver(this.aTrack, { direction: 'sendonly' });
    const vt = pc.addTransceiver(this.vTrack, { direction: 'sendonly' });
    this.vSender = vt.sender; this.aSender = at.sender;
    try {   // Twitch takes H.264 (as OBS sends it); keep its repair codecs
      const caps = RTCRtpSender.getCapabilities('video').codecs;
      const h264 = caps.filter(c => /h264/i.test(c.mimeType)).sort((a, b) => (/42e01f/.test(b.sdpFmtpLine) ? 1 : 0) - (/42e01f/.test(a.sdpFmtpLine) ? 1 : 0));
      const rest = caps.filter(c => /rtx|red|ulpfec/i.test(c.mimeType));
      if (h264.length) vt.setCodecPreferences([...h264, ...rest]);
    } catch {}
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (pc !== this.pc) return;
      if (s === 'failed' || s === 'disconnected') this._lost(s);
    };
    await pc.setLocalDescription(await pc.createOffer());
    await new Promise(res => {   // gather candidates first (WHIP has no trickle here); at most 2 s
      if (pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, 2000);
      pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
    });
    const r = await fetch(TWITCH_WHIP, { method: 'POST', headers: { 'Content-Type': 'application/sdp', Authorization: 'Bearer ' + key }, body: pc.localDescription.sdp });
    const body = await r.text();
    if (!r.ok) throw new Error(r.status === 403 || r.status === 401 ? 'Twitch refused the stream key' : `Twitch said ${r.status}: ${body.slice(0, 80)}`);
    this.resource = r.headers.get('Location');
    // ask for full-band stereo music: Opus defaults to mono unless the answer says stereo
    const sdp = body.replace(/a=fmtp:(\d+) (.*)\r?\n/g, (line, pt, p) => new RegExp(`a=rtpmap:${pt} opus/`, 'i').test(body)
      ? `a=fmtp:${pt} ${p.replace(/;?(stereo|sprop-stereo|maxaveragebitrate|useinbandfec)=[^;]*/g, '')};stereo=1;sprop-stereo=1;maxaveragebitrate=${ABR * 1000};useinbandfec=1\r\n` : line);
    await pc.setRemoteDescription({ type: 'answer', sdp });
    await this._caps();
  }

  async _caps() {
    const set = async (s, maxBitrate, extra = {}) => {
      if (!s) return; const p = s.getParameters(); if (!p.encodings || !p.encodings.length) p.encodings = [{}];
      Object.assign(p.encodings[0], { maxBitrate, ...extra });
      try { await s.setParameters(p); } catch {}
    };
    await set(this.vSender, (this.source === 'headset' && this.hres === 1280 ? 3500 : VBR[this.source]) * 1000, { maxFramerate: 30 });   // #590 1280 x 720 headset: SHOW's rate
    await set(this.aSender, ABR * 1000, { priority: 'high', networkPriority: 'high' });
  }

  _lost(why) {
    if (this.state !== 'live') return;
    if (this.retries >= 3) { this.stop(); this._set('error', 'Connection lost (' + why + ')'); return; }
    this.retries++; this._set('connecting', `Reconnecting (${this.retries} of 3)…`);
    const key = streamKey.get(), old = this.pc; this.pc = null; try { old.close(); } catch {}
    setTimeout(async () => {
      if (this.state !== 'connecting') return;
      try { await this._connect(key); this._set('live', ''); } catch (e) { this.state = 'live'; this._lost(e.message); }
    }, 3000);
  }

  _teardown() {
    if (this.pc) { try { this.pc.close(); } catch {} this.pc = null; }
    if (this.resource) { const u = new URL(this.resource, TWITCH_WHIP).href, k = streamKey.get(); fetch(u, { method: 'DELETE', headers: { Authorization: 'Bearer ' + k } }).catch(() => {}); this.resource = null; }
    if (this.source === 'phone' || this.source === 'pcam') this.env.phoneLive && this.env.phoneLive(false);
    this.env.engine.setStreamDelay && this.env.engine.setStreamDelay(0);
    if (!this.testing) this._stopCam();
    if (this.canvasTrack && !this.tvUp) { this.canvasTrack.stop(); this.canvasTrack = null; }   // #376 kept while the venue screen is using it
    if (!this.tvUp) this.env.engine.streamStop && this.env.engine.streamStop();
    this.aTrack = this.vTrack = this.vSender = this.aSender = null; this.t0 = 0; this.kbps = 0;
  }
  stop() {
    if (this.stuTw) { this.stuTw = false; const L = this.stuLink; if (L) L.ctl({ k: 'stuLive', on: false }); this.t0 = 0; this.kbps = 0; this._set('off', ''); return; }   // #380
    this._teardown(); this._set('off', '');
  }
}
