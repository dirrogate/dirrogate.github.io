// #182 (owner): grounded panorama skybox, mono or stereo.
// The panorama is drawn on a big sphere whose lower half is squashed flat onto the real floor (y = 0), so the
// pano's floor lies in the same plane as the gear's feet and stays locked to it when the head or the desktop
// camera moves (a plain sky sphere puts the floor "far below", and the gear seems to slide over it).
// `height` = how high the panorama camera was above its floor when it was shot (Settings > Pano height).
// Each pixel is looked up from its exact direction in the shader, so the flattened floor isn't distorted.
// Stereo panoramas (over-under 1:1, or side-by-side 4:1): in the headset the left eye sees one half and the right
// eye the other (three.js XR layers 1 and 2); on the desktop and in recordings only the left eye is used.
import * as THREE from 'three';

const R = 20;               // default sphere radius (m): inside the camera's 30 m far plane
const MAX_PIX = 8192 * 4096; // biggest texture kept (about 180 MB with mipmaps); larger files are scaled down

// #403 (owner: dome flicker, passthrough showing when looking down) cheaper and steadier:
//  - UVs come from the sphere's own vertices (SphereGeometry's equirect uv, mirrored to match), not atan / asin per
//    pixel; flattening only moves vertices along their own direction, so the floor is still undistorted. The hardware
//    gradients are then correct everywhere (the geometry has its own seam column), so the old textureGrad seam fix goes.
//  - drawn LAST among the opaque objects, pinned just inside the far plane: the GPU skips every dome pixel the decks,
//    mixer, tablet, hands and walls already cover (it used to shade the whole sphere first and paint over it).
//  - video panos (no mipmaps): where one screen pixel spans more than ~1.2 texels (far floor, grazing angles) four
//    rotated-grid taps are averaged instead of one, which stops the sparkle that read as flicker; where the video is
//    magnified (most of the view: a 5.7K video is coarser than the Quest 3's pixels) it stays a single sharp tap.
//  Still pictures keep full resolution, trilinear mipmaps and 4x anisotropy.
const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;   // #756 the panorama position is worked out per pixel from this (exact on the flattened floor at any segment count)
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w * 0.9999;   // just inside the far plane: early-Z skips every dome pixel behind gear, tablet, hands & walls
}`;
const FRAG = /* glsl */`
uniform sampler2D map;
uniform vec4 so;            // u = u * so.x + so.y, v = v * so.z + so.w (picks the eye's half)
uniform vec2 texSize;       // texels (whole picture)
uniform float aa;           // 1 = video (no mipmaps): footprint-adaptive 4-tap
uniform float gain;         // #404 DOME EXPOSURE (2^EV)
uniform float uCon;         // #629 DOME CONTRAST, retired by #638 (stays 1)
uniform float uGam;         // #638 DOME GAMMA (1 = as shot; < 1 darker mid-tones, > 1 lighter; black and white stay put)
uniform float uAces;        // #594 1 = drawing into the stream's linear layer, which gets ACES (x 1/0.6) afterwards
uniform float uEac;         // #797 1 = YouTube 3x2 Equi-Angular Cubemap (EAC) projection, 0 = Equirectangular
uniform vec3 uTint;         // CyberCinematics bar-driven Anjunadeep palette grade
uniform float uGainMul;     // CyberCinematics 8-bar gentle horizon breathing
uniform sampler2D mapB;     // Freeze-Frame Handover incoming pano texture
uniform vec4 soB;           // layout rect for mapB
uniform float uEacB;        // 1 = EAC for mapB
uniform float uMix;         // 0 = map only, 0..1 = crossfade to mapB
uniform sampler2D mapOver;  // #860 optional alpha-cutout panoramic WebP/PNG overlay (e.g. cyberpunk city skyline)
uniform float uHasOver;     // 1 = composite mapOver over generative/base sky
uniform float uOverTime;    // elapsed wall seconds for 5-minute chroma-green window fades & rising fog
uniform float uOverY;       // vertical horizon offset (-0.25..+0.25) for alpha-cutout skyline height adjustment
uniform float uOverFog;     // 0..1 rising atmospheric mist strength in front of alpha-cutout skyline
uniform float uColorGrade;  // #871 Pano color grade: 0 = OFF, 1 = MIAMI, 2 = TEAL-ORANGE
uniform float uSharp;       // Gemini_NEON #853 0..1 Contrast-Adaptive Sharpening (CAS, 0% GPU cost when 0)
vec2 eacUV(vec3 d) {        // #797 YouTube 3x2 EAC; #826 faces re-fitted (Gemini's put the wrong tiles / turns on most faces: a patch above and below).
  // Fitted against ffmpeg's v360 e->eac (the YouTube layout) in this dome's own direction frame, where the equirect's centre is +X:
  // top row Left (-Z) / Front (+X) / Right (+Z); bottom row Bottom (-Y) / Back (-X) / Top (+Y), turned as YouTube stores them.
  vec3 a = abs(d);
  float tx, ty, fu, fv;
  if (a.x >= a.y && a.x >= a.z) {
    if (d.x > 0.0) { tx = 1.0; ty = 1.0; fu = d.z / a.x; fv = d.y / a.x; }            // Front (+X)
    else           { tx = 1.0; ty = 0.0; fu = d.y / a.x; fv = d.z / a.x; }            // Back (-X)
  } else if (a.z >= a.y) {
    if (d.z < 0.0) { tx = 0.0; ty = 1.0; fu = d.x / a.z; fv = d.y / a.z; }            // Left (-Z)
    else           { tx = 2.0; ty = 1.0; fu = -d.x / a.z; fv = d.y / a.z; }           // Right (+Z)
  } else {
    if (d.y < 0.0) { tx = 0.0; ty = 0.0; fu = -d.x / a.y; fv = d.z / a.y; }           // Bottom (-Y)
    else           { tx = 2.0; ty = 0.0; fu = d.x / a.y; fv = d.z / a.y; }            // Top (+Y)
  }
  vec2 tUv = clamp(vec2(atan(fu), atan(fv)) * 0.63661977237 + 0.5, 0.002, 0.998);    // 2/pi * atan + 0.5, inset 0.2% against tile seam bleed
  return vec2((tx + tUv.x) / 3.0, (ty + tUv.y) / 2.0);
}
vec3 acesInv(vec3 y) {      // the value ACES maps back onto the pano's own colour (same as the SCREEN portals, #591)
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  vec3 z = clamp(inverse(O) * y, 0.0, 0.995);
  vec3 a = 1.0 - 0.983729 * z, b = 0.0245786 - 0.4329510 * z, c = -0.000090537 - 0.238081 * z;
  return max(inverse(I) * ((-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a)) * 0.6, 0.0);
}
varying vec3 vDir;
void main() {
  // #756 per pixel: every point of the dome, flattened or not, lies on the ray from the centre to its panorama direction.
  // The same mapping as SphereGeometry's uv (u mirrored), so nothing moves; derivatives taken from whichever of two
  // copies of u is continuous here, so the 0 / 1 seam gets no line of wrong mip level.
  vec3 d = normalize(vDir);
  vec2 bs = uEac > 0.5
    ? eacUV(d)
    : vec2(1.0 - fract(atan(d.z, -d.x) / 6.28318530718), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359);
  vec2 uv = vec2(bs.x * so.x + so.y, bs.y * so.z + so.w);
  vec4 c;
  if (aa > 0.5 || uEac > 0.5) {
#ifdef PORTAL_SKY
    if (portalRain.x + portalRain.y > 0.001) {
      vec2 bx = dFdx(bs), by = dFdy(bs), ba = vec2(fract(bs.x + 0.5), bs.y), ax = dFdx(ba), ay = dFdy(ba);
      if (abs(ax.x) < abs(bx.x)) bx.x = ax.x; if (abs(ay.x) < abs(by.x)) by.x = ay.x;
      vec2 dx = bx * so.xz, dy = by * so.xz;
      vec2 pdx = dFdx(pRev), pdy = dFdy(pRev); mat2 Jp = mat2(pdx, pdy); float jd = determinant(Jp);
      if (dot(rBend, rBend) > 1e-10 && abs(jd) > 1e-14) { vec2 duv = mat2(dx, dy) * (inverse(Jp) * rBend); uv += duv * min(1.0, 0.03 / max(length(duv), 1e-6)); }
    }
#endif
    c = texture2D(map, uv);   // video has no mipmaps: single fast tap (no dFdx/dFdy or multi-tap stall on Quest 3)
  } else {
    vec2 bx = dFdx(bs), by = dFdy(bs), ba = vec2(fract(bs.x + 0.5), bs.y), ax = dFdx(ba), ay = dFdy(ba);
    if (abs(ax.x) < abs(bx.x)) bx.x = ax.x; if (abs(ay.x) < abs(by.x)) by.x = ay.x;
    vec2 dx = bx * so.xz, dy = by * so.xz;
#ifdef PORTAL_SKY
    if (portalRain.x + portalRain.y > 0.001) {
      vec2 pdx = dFdx(pRev), pdy = dFdy(pRev); mat2 Jp = mat2(pdx, pdy); float jd = determinant(Jp);
      if (dot(rBend, rBend) > 1e-10 && abs(jd) > 1e-14) { vec2 duv = mat2(dx, dy) * (inverse(Jp) * rBend); uv += duv * min(1.0, 0.03 / max(length(duv), 1e-6)); }
    }
#endif
    c = textureGrad(map, uv, dx, dy);
  }
  if (uSharp > 0.001) {
    vec2 px = 1.0 / max(texSize, vec2(64.0));
    vec3 cN = texture2D(map, uv + vec2(0.0, px.y)).rgb;
    vec3 cS = texture2D(map, uv - vec2(0.0, px.y)).rgb;
    vec3 cE = texture2D(map, uv + vec2(px.x, 0.0)).rgb;
    vec3 cW = texture2D(map, uv - vec2(px.x, 0.0)).rgb;
    vec3 mn = min(c.rgb, min(min(cN, cS), min(cE, cW)));
    vec3 mx = max(c.rgb, max(max(cN, cS), max(cE, cW)));
    vec3 amp = clamp(min(mn, 1.0 - mx) / max(mx, vec3(1e-4)), 0.0, 1.0);
    vec3 w = -sqrt(amp) * (0.195 * uSharp);
    c.rgb = clamp((c.rgb + (cN + cS + cE + cW) * w) / (1.0 + 4.0 * w), 0.0, 1.0);
  }
  if (uMix > 0.001) {
    vec2 bsB = uEacB > 0.5
      ? eacUV(d)
      : vec2(1.0 - fract(atan(d.z, -d.x) / 6.28318530718), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359);
    vec2 uvB = vec2(bsB.x * soB.x + soB.y, bsB.y * soB.z + soB.w);
    vec4 cB = texture2D(mapB, uvB);
    float m = smoothstep(0.0, 1.0, uMix);
    float mistPeak = sin(m * 3.14159265) * 0.08;
    c.rgb = mix(c.rgb, cB.rgb, m) + vec3(mistPeak * 0.95, mistPeak * 0.90, mistPeak * 0.82);
  }
  vec3 o = c.rgb * gain * uGainMul * uTint;
  if (uHasOver > 0.5) {
    // Respect flattened dome ray direction (bs) + adjustable Y elevation shift (uOverY)
    // Clamp bottom edge (max(ovUv.y, 0.0)) so raising CUTOUT Y never tears open a hole at the flattened floor nadir
    vec2 ovUv = vec2(bs.x, bs.y - uOverY);
    vec4 ov = (ovUv.y <= 1.0) ? texture2D(mapOver, vec2(ovUv.x, max(ovUv.y, 0.0))) : vec4(0.0);
    if (ov.a > 0.003) {
      vec3 fgCol = ov.rgb;
      // Chroma-green window key (#00ff00): turns green-painted windows in any alpha PNG/WebP cutout into
      // living interior lights that fade smoothly on/off at random ~5-minute intervals!
      float gExcess = ov.g - max(ov.r, ov.b);
      float chromaW = smoothstep(0.10, 0.30, gExcess) * smoothstep(0.18, 0.42, ov.g) * step(0.4, ov.a);
      if (chromaW > 0.005) {
        vec2 wCell = floor(ovUv * vec2(260.0, 130.0));
        float h1 = fract(sin(dot(wCell, vec2(127.1, 311.7))) * 43758.5453);
        float h2 = fract(sin(dot(wCell, vec2(269.5, 183.3))) * 43758.5453);
        float period = 120.0 + 60.0 * h2; // 2x faster random interval
        float cyc = fract(uOverTime / period + h1);
        float onDur = 0.35 + 0.40 * fract(h1 * 17.3);
        float edge = clamp(2.5 / period, 0.01, 0.08);
        float wFade = smoothstep(0.0, edge, cyc) * (1.0 - smoothstep(onDur - edge, onDur, cyc));
        vec3 litCol = mix(vec3(1.05, 0.78, 0.44), vec3(0.76, 0.92, 1.08), step(0.68, h2));
        vec3 offCol = vec3(0.014, 0.017, 0.024) + o * 0.14;
        fgCol = mix(fgCol, mix(offCol, litCol, wFade), chromaW);
      }
      // True alpha-respecting foreground (no additive sky bleed onto solid cutout areas!)
      vec3 fg = fgCol * gain;
      // Equirectangular rising mist wisps starting smoothly from NADIR (-PI/2) upward (ZERO hard equator line!)
      if (uOverFog > 0.01 && d.y < 0.55) {
        float el = asin(clamp(d.y, -1.0, 1.0));
        vec2 fp = vec2(bs.x * 12.0, el * 6.0 - uOverTime * 0.18);
        vec2 fi = floor(fp), ff = fract(fp); ff = ff * ff * (3.0 - 2.0 * ff);
        float x0 = mod(fi.x, 12.0), x1 = mod(fi.x + 1.0, 12.0);
        float n00 = fract(sin(dot(vec2(x0, fi.y), vec2(127.1, 311.7))) * 43758.5453);
        float n10 = fract(sin(dot(vec2(x1, fi.y), vec2(127.1, 311.7))) * 43758.5453);
        float n01 = fract(sin(dot(vec2(x0, fi.y + 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float n11 = fract(sin(dot(vec2(x1, fi.y + 1.0), vec2(127.1, 311.7))) * 43758.5453);
        float wisp = mix(mix(n00, n10, ff.x), mix(n01, n11, ff.x), ff.y);
        float fMask = smoothstep(0.55, -0.45, el) * smoothstep(0.32, 0.85, wisp) * uOverFog * 0.45;
        fg = mix(fg, vec3(0.16, 0.20, 0.24), fMask);
      }
      o = mix(o, fg, ov.a);
    }
  }
  o = 0.18 * pow(max(o, vec3(0.0)) / 0.18, vec3(uCon)); o = pow(o, vec3(1.0 / uGam));
  if (uColorGrade > 0.5) {
    float lum = dot(o, vec3(0.2126, 0.7152, 0.0722));
    float hi = smoothstep(0.28, 0.88, lum);
    float sh = 1.0 - smoothstep(0.06, 0.58, lum);
    if (uColorGrade < 1.5) {
      // MIAMI: neon turquoise/violet shadows + warm coral/hot-pink/sunset-gold highlights
      vec3 shTint = vec3(0.18, 0.78, 1.08);
      vec3 hiTint = vec3(1.26, 0.62, 0.92);
      o = mix(o, o * shTint + vec3(0.012, 0.024, 0.045), sh * 0.55);
      o = mix(o, o * hiTint + vec3(0.035, 0.006, 0.022) * hi, hi * 0.52);
      float l2 = dot(o, vec3(0.2126, 0.7152, 0.0722));
      o = mix(vec3(l2), o, 1.24);
    } else {
      // TEAL-ORANGE: cinematic deep teal-cyan shadows + warm molten amber-orange highlights
      vec3 shTint = vec3(0.42, 0.94, 1.12);
      vec3 hiTint = vec3(1.28, 0.86, 0.52);
      o = mix(o, o * shTint + vec3(0.004, 0.022, 0.032), sh * 0.68);
      o = mix(o, o * hiTint + vec3(0.032, 0.012, 0.0), hi * 0.62);
      float l2 = dot(o, vec3(0.2126, 0.7152, 0.0722));
      o = mix(vec3(l2), o, 1.18);
    }
    o = max(o, vec3(0.0));
  }
#ifdef PORTAL_SKY
  if (portalRain.x + portalRain.y > 0.001 && inRev) {   // #639 the water itself: condensation (milky, cooler, lower contrast) wiped clear where water runs; dark rims, bright lens cores
    float mist = portalRain.y * (1.0 - rClear), lu = dot(o, vec3(0.2126, 0.7152, 0.0722));
    o = mix(o, mix(vec3(lu), o, 0.55) * 0.8 + vec3(0.016, 0.02, 0.026), mist * 0.6);
    o *= (1.0 - 0.45 * rEdge * portalRain.x) * (1.0 + 0.1 * rCore + 0.04 * rBead);
  }
#endif
  if (uAces > 0.5) o = acesInv(clamp(o, 0.0, 1.0));
  gl_FragColor = vec4(o, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.a = 1.0;
}`;

// Stereo layout from the picture's shape: 1:1 = over-under, 4:1 = side-by-side, 2:1 = mono. Anything else isn't a panorama.
export function detectLayout(w, h) {
  const a = w / h;
  if (a > 0.9 && a < 1.1) return 'ou';
  if (a > 3.6 && a < 4.4) return 'sbs';
  if (a > 1.8 && a < 2.2) return 'mono';
  return null;
}
// #931 videos only: 4:3 (e.g. 5760 x 4320) = over-under 3D 360 with each eye squeezed vertically to 8:3; the dome stretches
// each eye back over the full sphere. Not for stills (a 4:3 photo is far more likely a plain picture).
export function detectVideoLayout(w, h) { const a = w / h; return a > 1.25 && a < 1.42 ? 'ou' : detectLayout(w, h); }
// [left eye, right eye] as `so` vectors. Top of the texture is v = 1 (flipY).
function halves(layout, swap) {
  const full = [1, 0, 1, 0];
  if (layout === 'ou') { const top = [1, 0, 0.5, 0.5], bot = [1, 0, 0.5, 0]; return swap ? [bot, top] : [top, bot]; }
  if (layout === 'sbs') { const l = [0.5, 0, 1, 0], r = [0.5, 0.5, 1, 0]; return swap ? [r, l] : [l, r]; }
  return [full, full];
}
// The left eye as its own 2:1 canvas (for reflections and lighting), at most `w` wide.
export function leftEyeCanvas(src, layout, swap, w = 2048) {
  const sw = src.videoWidth || src.width, sh = src.videoHeight || src.height;   // #831 a <video>'s width / height are 0
  let sx = 0, sy = 0, cw = sw, ch = sh;
  if (layout === 'ou') { ch = sh / 2; sy = swap ? sh / 2 : 0; }
  if (layout === 'sbs') { cw = sw / 2; sx = swap ? sw / 2 : 0; }
  const W = Math.min(w, cw), c = document.createElement('canvas'); c.width = W; c.height = Math.round(W / 2);
  c.getContext('2d').drawImage(src, sx, sy, cw, ch, 0, 0, c.width, c.height);
  return c;
}
// Direction and colour of the brightest part of the upper half (windows, lamps, sun) for the key light.
export function brightestDir(canvas) {
  const W = 128, H = 64, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data, lum = [];
  let max = 0;
  for (let y = 4; y < H / 2 - 1; y++) for (let x = 0; x < W; x++) {   // from about 80 degrees up down to the horizon
    const i = (y * W + x) * 4, l = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    lum.push([l, x, y, i]); if (l > max) max = l;
  }
  // only the brightest pixels count, weighted steeply by brightness (a window beats a plain white ceiling)
  const d = new THREE.Vector3(), col = [0, 0, 0];
  for (const [l, x, y, i] of lum) {
    if (l < max * 0.9) continue;
    const u = (x + 0.5) / W, v = 1 - (y + 0.5) / H, phi = (u - 0.5) * 2 * Math.PI, lat = (v - 0.5) * Math.PI;
    const w = (l / max) ** 16 * Math.cos(lat);
    d.x += w * Math.cos(phi) * Math.cos(lat); d.y += w * Math.sin(lat); d.z += w * Math.sin(phi) * Math.cos(lat);
    col[0] += w * px[i]; col[1] += w * px[i + 1]; col[2] += w * px[i + 2];
  }
  d.normalize();
  const m = Math.max(...col) || 1;
  return { dir: d, color: new THREE.Color(col[0] / m, col[1] / m, col[2] / m) };   // sRGB-ish, brightest channel = 1
}

export class Skybox {
  constructor(renderer) {
    this.maxTex = Math.min(16384, renderer.capabilities.maxTextureSize || 8192);
    this.group = new THREE.Group(); this.group.visible = false; this.group.name = 'skybox';
    this.height = 1.5; this.radius = R; this.layout = 'mono'; this.swap = false; this.stereoOn = false; this.allow3d = false; this.tex = null; this.isGen = false; this.overTex = null;   // #756 allow3d: DOME 3D (stereo panoramas shown in stereo); off = the left eye for both
    this.mats = [0, 1].map(() => new THREE.ShaderMaterial({
      uniforms: { map: { value: null }, so: { value: new THREE.Vector4(1, 0, 1, 0) }, texSize: { value: new THREE.Vector2(4096, 2048) }, aa: { value: 0 }, gain: { value: 1 }, uAces: { value: 0 }, uCon: { value: 1 }, uGam: { value: 1 }, uEac: { value: 0 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uGainMul: { value: 1 }, mapB: { value: null }, soB: { value: new THREE.Vector4(1, 0, 1, 0) }, uEacB: { value: 0 }, uMix: { value: 0 }, mapOver: { value: null }, uHasOver: { value: 0 }, uOverTime: { value: 0 }, uOverY: { value: 0 }, uOverFog: { value: 0 }, uColorGrade: { value: 0 }, uSharp: { value: 0 } },
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthTest: true, depthWrite: false, toneMapped: false, transparent: false, opacity: 1.0,
    }));
    this._frozenTex = null;
    this._xf = null;
    this.geo = null; this.setHeight(this.height);
    this.meshes = this.mats.map(m => {
      const s = new THREE.Mesh(this.geo, m); s.onBeforeRender = r => { const t = r.getRenderTarget(); m.uniforms.uAces.value = t && t.vireAces ? 1 : 0; };   /* #594 */ s.frustumCulled = false; s.renderOrder = 1000; s.raycast = () => {};   // #403 last of the opaque objects: early-Z skips every dome pixel behind gear, tablet, hands & walls
      this.group.add(s); return s;
    });
    this.setStereo(false);
  }
  // Rebuild the flattened sphere for a new camera height (#536: 64 x 32 segments = 2,145 vertices, 15x lighter than 256 x 128).
  setColorGrade(mode) { const v = mode === 'miami' ? 1 : mode === 'tealorange' ? 2 : 0; this.mats.forEach(m => { m.uniforms.uColorGrade.value = v; }); }
  setSharp(k) { const v = Math.max(0, Math.min(1, +k || 0)); this.mats.forEach(m => { m.uniforms.uSharp.value = v; }); }
  setHeight(h) {
    h = Math.max(0.2, h);
    if (this.geo && Math.abs(h - this.height) < 1e-4) { this.group.position.y = h; return; }
    this.height = h;
    const g = new THREE.SphereGeometry(this.radius, 64, 32), pos = g.getAttribute('position'), v = new THREE.Vector3();
    const y1 = -h * 1.5;   // below this the sphere lies flat on the floor; between it and the horizon it curves down smoothly
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i); if (v.y >= 0) continue;
      v.multiplyScalar(v.y < y1 ? -h / v.y : 1 - v.y * v.y / (3 * y1 * y1));
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeBoundingSphere();
    if (this.geo) this.geo.dispose();
    this.geo = g; if (this.meshes) this.meshes.forEach(m => { m.geometry = g; });
    this.group.position.y = h;
  }
  // #346 DOME SIZE (PORTALS SETUP): a smaller sphere brings the walls in (3 m = a room round the booth); the floor
  // stays flat at the pano's camera height, so the gear still stands on it
  setRadius(r) { r = Math.min(R, Math.max(3, r)); if (r === this.radius) return; this.radius = r; if (this.geo) { this.geo.dispose(); this.geo = null; } this.setHeight(this.height); }
  fit(w, h) {   // size the texture may have (GPU limit and memory cap)
    const k = Math.min(1, this.maxTex / w, this.maxTex / h, Math.sqrt(MAX_PIX / (w * h)));
    return [Math.round(w * k), Math.round(h * k)];
  }
  // src: an ImageBitmap already sized with fit() and made with imageOrientation 'flipY'. It is closed once it is on
  // the GPU, so the full-size picture doesn't also sit in memory.
  async load(file, layout, swap = false) {
    const full = await createImageBitmap(file, { imageOrientation: 'flipY' }), [w, h] = this.fit(full.width, full.height);
    const bmp = (w === full.width && h === full.height) ? full : await createImageBitmap(full, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
    if (bmp !== full) full.close();
    this.setImage(bmp, layout, swap);
  }
  setImage(bmp, layout, swap = false) {
    if (this.tex && !this.isGen) { this.tex.dispose(); } this.tex = null; this.isGen = false;
    if (!bmp) { this.mats.forEach(m => { m.uniforms.map.value = null; }); return; }
    const t = new THREE.Texture(bmp);
    t.flipY = false;   // flipped when the bitmap was made
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
    try { this.lightStill = leftEyeCanvas(bmp, layout, swap, 1024); } catch (e) { this.lightStill = null; }   // #611 a small copy for DOME LIGHT (the bitmap is closed after upload)
    t.onUpdate = () => { if (bmp.close) bmp.close(); };
    this.tex = t; this.size = [bmp.width, bmp.height];
    this.mats.forEach(m => { m.uniforms.map.value = t; m.uniforms.texSize.value.set(bmp.width, bmp.height); m.uniforms.aa.value = 0; });   // #403
    this.setLayout(layout, swap);
  }
  // #185 video panorama: a looping muted <video> (see openPanoVideo); no mipmaps, decoded every frame
  setVideo(video, layout, swap = false) {
    if (this.tex && !this.isGen) { this.tex.dispose(); } this.tex = null; this.isGen = false;
    const t = new THREE.VideoTexture(video);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false;
    this.tex = t; this.size = [video.videoWidth, video.videoHeight];
    this.lightStill = null;   // #611 a video pano: DOME LIGHT grabs the frame on screen
    this.mats.forEach(m => { m.uniforms.map.value = t; m.uniforms.texSize.value.set(video.videoWidth, video.videoHeight); m.uniforms.aa.value = 1; });   // #403 4-tap where minified
    this.setLayout(layout, swap);
  }
  // Generative SkyDome: bind throttled offscreen equirectangular RenderTarget texture (single fast tap, no mipmaps)
  setGenerative(tex, w = 2048, h = 1024) {
    this._clearXf();
    if (this.tex && !this.isGen) { this.tex.dispose(); }
    this.tex = tex; this.isGen = !!tex; this.size = [w, h]; this.lightStill = null; this.eac = false;
    this.mats.forEach(m => { m.uniforms.map.value = tex; m.uniforms.texSize.value.set(w, h); m.uniforms.aa.value = 1; m.uniforms.uEac.value = 0; });
    this.setLayout('mono', false);
  }
  // #860 Alpha-Cutout Panoramic WebP/PNG overlay composited directly over any SkyDome
  setOverlay(bmp) {
    if (this.overTex) { this.overTex.dispose(); this.overTex = null; }
    if (!bmp) {
      this.mats.forEach(m => { m.uniforms.mapOver.value = null; m.uniforms.uHasOver.value = 0; });
      return;
    }
    const t = new THREE.Texture(bmp);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
    t.needsUpdate = true;
    t.onUpdate = () => { if (bmp.close) bmp.close(); };
    this.overTex = t;
    this.mats.forEach(m => { m.uniforms.mapOver.value = t; m.uniforms.uHasOver.value = 1; });
  }
  setLayout(layout, swap) {
    this.layout = layout; this.swap = !!swap;
    const [l, r] = halves(layout, this.swap);
    this.mats[0].uniforms.so.value.fromArray(l); this.mats[1].uniforms.so.value.fromArray(r);
    this.setStereo(this.stereoOn);
  }
  // In the headset with a stereo picture: mesh 0 only in the left eye (layer 1), mesh 1 only in the right (layer 2).
  // Otherwise mesh 0 on layer 0 (desktop, mono, recordings) and mesh 1 hidden.
  setStereo(on) {
    this.stereoOn = on; const st = on && this.allow3d && this.layout !== 'mono';
    this.meshes[0].layers.set(st ? 1 : 0);
    this.meshes[1].layers.set(2); this.meshes[1].visible = st;
  }
  set3D(on) { this.allow3d = !!on; this.setStereo(this.stereoOn); }   // #756 DOME 3D / 2D
  setDepthTest(on) { const v = !!on; for (const m of this.mats) m.depthTest = v; }
  setTurn(rad) { this.group.rotation.y = rad; }
  setGamma(k) { this.mats.forEach(m => { m.uniforms.uGam.value = k || 1; }); }   // #638 DOME GAMMA
  setContrast(k) { this.mats.forEach(m => { m.uniforms.uCon.value = k || 1; }); }   // #629 DOME CONTRAST
  setExposure(ev) { const g = Math.pow(2, ev || 0); this.mats.forEach(m => { m.uniforms.gain.value = g; }); }   // #404 DOME EXPOSURE
  setEac(on) { const v = on ? 1 : 0; this.eac = !!on; this.mats.forEach(m => { m.uniforms.uEac.value = v; }); }   // #797 YouTube 3x2 EAC projection
  setEvo(tint, gainMul = 1) { this.mats.forEach(m => { if (tint) m.uniforms.uTint.value.set(tint.r, tint.g, tint.b); m.uniforms.uGainMul.value = gainMul; }); }
  setOverlayY(v) { this.overY = v; this.mats.forEach(m => { m.uniforms.uOverY.value = v || 0; }); }
  tickOverlay(dt, fogAmt = 0) { if (this.overTex) this.mats.forEach(m => { m.uniforms.uOverTime.value += dt; m.uniforms.uOverFog.value = fogAmt; }); }

  // Freeze-Frame Handover: snapshot current video (or hold current still) into mapA so caller can immediately close the old video decoder
  freezeCurrent(videoEl = null) {
    this._clearXf();
    if (videoEl && videoEl.videoWidth && videoEl.videoHeight) {
      const W = Math.min(2048, videoEl.videoWidth), H = Math.min(1024, videoEl.videoHeight);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      try { c.getContext('2d').drawImage(videoEl, 0, 0, W, H); } catch {}
      const ft = new THREE.CanvasTexture(c);
      ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = THREE.RepeatWrapping; ft.wrapT = THREE.ClampToEdgeWrapping;
      ft.minFilter = THREE.LinearFilter; ft.magFilter = THREE.LinearFilter; ft.generateMipmaps = false; ft.needsUpdate = true;
      if (this.tex && !this.isGen) { this.tex.dispose(); } this.tex = null; this.isGen = false;
      this._frozenTex = ft;
      this.mats.forEach(m => { m.uniforms.map.value = ft; m.uniforms.aa.value = 1; m.uniforms.uMix.value = 0; });
    } else if (this.tex && !this.isGen) {
      // Current is already a still texture: promote it to _frozenTex so next load doesn't dispose it mid-fade
      this._frozenTex = this.tex;
      this.tex = null;
      this.mats.forEach(m => { m.uniforms.map.value = this._frozenTex; m.uniforms.uMix.value = 0; });
    }
  }

  // Begin crossfading from frozen mapA -> incoming video or still texture on mapB
  beginCrossfade(nextTex, layout = 'mono', swap = false, eac = false, durSec = 8.0) {
    const [l, r] = halves(layout, !!swap);
    this.mats[0].uniforms.soB.value.fromArray(l);
    this.mats[1].uniforms.soB.value.fromArray(r);
    this.mats.forEach(m => { m.uniforms.mapB.value = nextTex; m.uniforms.uEacB.value = eac ? 1 : 0; m.uniforms.uMix.value = 0; });
    this._xf = { t: 0, dur: Math.max(0.5, durSec), nextTex, layout, swap: !!swap, eac: !!eac };
  }

  tickCrossfade(dt) {
    const x = this._xf;
    if (!x) return false;
    x.t += dt;
    const u = Math.min(1, x.t / x.dur);
    this.mats.forEach(m => { m.uniforms.uMix.value = u; });
    if (u >= 1) {
      // Promote mapB -> mapA and immediately dispose frozen snapshot
      this.tex = x.nextTex;
      this.mats.forEach(m => {
        m.uniforms.map.value = x.nextTex;
        m.uniforms.mapB.value = null;
        m.uniforms.uMix.value = 0;
        m.uniforms.aa.value = x.nextTex && x.nextTex.isVideoTexture ? 1 : 0;
      });
      this.setLayout(x.layout, x.swap);
      this.setEac(x.eac);
      if (this._frozenTex) { this._frozenTex.dispose(); this._frozenTex = null; }
      this._xf = null;
      return true;
    }
    return false;
  }

  _clearXf() {
    if (this._xf) { this._xf = null; }
    if (this._frozenTex) { this._frozenTex.dispose(); this._frozenTex = null; }
    this.mats.forEach(m => { m.uniforms.mapB.value = null; m.uniforms.uMix.value = 0; });
  }
}

// The chosen panorama file is kept in the site's private storage (OPFS) at full size; localStorage only has room for
// the small copy used for lighting.
const DIR = 'vire-sky';
export async function savePano(file) {
  try {
    const root = await navigator.storage.getDirectory(), d = await root.getDirectoryHandle(DIR, { create: true });
    const fh = await d.getFileHandle('pano', { create: true }), w = await fh.createWritable();
    await w.write(file); await w.close(); return true;
  } catch (e) { console.warn('pano not saved', e); return false; }
}
export async function loadPano() {
  try {
    const root = await navigator.storage.getDirectory(), d = await root.getDirectoryHandle(DIR);
    return await (await d.getFileHandle('pano')).getFile();
  } catch { return null; }
}
export async function clearPano() {
  try { const root = await navigator.storage.getDirectory(); await root.removeEntry(DIR, { recursive: true }); } catch {}
}

// #185 open a video panorama file: looping, muted, playing; plus a still of its first frame (<= 2048 wide) for the
// lighting / reflections and the layout check
export async function openPanoVideo(file) {
  const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
  v._url = URL.createObjectURL(file); v.src = v._url;
  await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('this video does not play here')); });
  await v.play().catch(() => {});
  const W = Math.min(512, v.videoWidth), c = document.createElement('canvas'); c.width = W; c.height = Math.round(W * v.videoHeight / v.videoWidth);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return { video: v, snap: c };
}
export function closePanoVideo(v) { if (!v) return; v.pause(); URL.revokeObjectURL(v._url); v.removeAttribute('src'); v.load(); }
