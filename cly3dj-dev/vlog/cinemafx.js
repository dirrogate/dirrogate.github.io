// Live single-pass WebGL Cinema FX for CYBERDIRRO Mobile Vlogger (cabin.dirrodj.club/vlog/)
// Matches DirroDJ CYBERCINEMATICS (Black Pro-Mist + 35mm Halation + Corner CA + MIAMI Grade + Film Grain + Vignette)
// Runs in ~2-4 ms on Samsung M33 Mali-G68; bypassed completely when preset === 'off'.

const VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FS = `
precision mediump float;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uTime;
uniform float uStrength;
uniform float uHalo;
uniform float uVeil;
uniform float uCa;
uniform float uGrain;
uniform float uMiami;
uniform vec3 uHaloTint;
uniform float uNoir;      // #1007 NOIR: black and white, hard contrast
uniform vec4 uBlind;      // amount, slat angle (rad), slat size (frame heights), softness
uniform vec3 uFace;       // face centre (uv) + radius (frame heights): slats bend over the face
uniform float uAccent;    // keep saturated green (the visor HUD) in colour
uniform float uAspect;
uniform float uVig;       // #1016 NOIR vignette 0..1
uniform sampler2D uGoboTex; // #1020 NOIR gobo: alpha = shadow
uniform vec4 uGobo;       // centre (screen uv, y down), size (frame heights), turn (rad)
uniform float uGoboAmt;   // 0 = off
varying vec2 vUv;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 sampleHi(vec2 uv, float thresh) {
  vec3 c = texture2D(uTex, clamp(uv, 0.0, 1.0)).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float hi = smoothstep(thresh, 1.0, l);
  return c * hi;
}

void main() {
  vec2 centered = vUv - 0.5;
  float r2 = dot(centered, centered);

  // 1. Subtle radial corner chromatic aberration (kept tight so it never creates double-image ghosting)
  vec3 base;
  if (uCa > 0.001) {
    vec2 caOff = centered * r2 * uTexel * (3.2 * uCa * uStrength);
    base.r = texture2D(uTex, clamp(vUv + caOff, 0.0, 1.0)).r;
    base.g = texture2D(uTex, vUv).g;
    base.b = texture2D(uTex, clamp(vUv - caOff, 0.0, 1.0)).b;
  } else {
    base = texture2D(uTex, vUv).rgb;
  }

  // 1b. Smooth Gaussian optical soften + Radial DoF (tight 1.2..3.2 px radius so edges soften cleanly with ZERO double images!)
  float dofAmt = smoothstep(0.14, 0.62, r2) * uStrength;
  vec2 sp1 = uTexel * (1.1 + dofAmt * 1.4);
  vec2 sp2 = uTexel * (2.0 + dofAmt * 2.4);
  vec3 soft =
    base * 0.24 +
    (texture2D(uTex, clamp(vUv + vec2( sp1.x,  0.0), 0.0, 1.0)).rgb +
     texture2D(uTex, clamp(vUv + vec2(-sp1.x,  0.0), 0.0, 1.0)).rgb +
     texture2D(uTex, clamp(vUv + vec2( 0.0,  sp1.y), 0.0, 1.0)).rgb +
     texture2D(uTex, clamp(vUv + vec2( 0.0, -sp1.y), 0.0, 1.0)).rgb) * 0.12 +
    (texture2D(uTex, clamp(vUv + vec2( sp2.x,  sp2.y), 0.0, 1.0)).rgb +
     texture2D(uTex, clamp(vUv + vec2(-sp2.x,  sp2.y), 0.0, 1.0)).rgb +
     texture2D(uTex, clamp(vUv + vec2( sp2.x, -sp2.y), 0.0, 1.0)).rgb +
     texture2D(uTex, clamp(vUv + vec2(-sp2.x, -sp2.y), 0.0, 1.0)).rgb) * 0.07;
  base = mix(base, soft, clamp(0.28 * uStrength + dofAmt * 0.65, 0.0, 0.88));

  // 2. Smooth Black Pro-Mist + 35mm Halation bloom (only on genuine bright highlights >= 0.56 so dark beanies/records never ghost!)
  float thresh = mix(0.72, 0.54, uStrength);
  vec2 r1 = uTexel * 3.5;
  vec2 r2r = uTexel * 7.5;
  vec3 bloom =
    (sampleHi(vUv + vec2( r1.x, 0.0), thresh) +
     sampleHi(vUv + vec2(-r1.x, 0.0), thresh) +
     sampleHi(vUv + vec2(0.0,  r1.y), thresh) +
     sampleHi(vUv + vec2(0.0, -r1.y), thresh)) * 0.16 +
    (sampleHi(vUv + vec2( r2r.x,  r2r.y), thresh) +
     sampleHi(vUv + vec2(-r2r.x,  r2r.y), thresh) +
     sampleHi(vUv + vec2( r2r.x, -r2r.y), thresh) +
     sampleHi(vUv + vec2(-r2r.x, -r2r.y), thresh)) * 0.09;

  // Screen-blend highlight halation + dreamy Black Pro-Mist atmospheric veil
  vec3 halo = bloom * uHaloTint * (uHalo * uStrength * 1.65);
  vec3 col = 1.0 - (1.0 - base) * (1.0 - clamp(halo, 0.0, 0.90));
  if (uVeil > 0.001) {
    float vAmt = uVeil * uStrength * 1.15;
    col = mix(col, max(col * 0.96, bloom * 0.85 + 0.022), clamp(vAmt, 0.0, 0.28));
  }

  // 3. Optional MIAMI cinema grade (exact DirroDJ cinematics.js formula: teal shadows + pink-magenta highlights)
  if (uMiami > 0.001) {
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    vec3 g = col;
    g += vec3(-0.02, 0.05, 0.08) * pow(1.0 - l, 2.0);
    g = mix(g, g * vec3(1.10, 0.90, 1.06), smoothstep(0.35, 0.95, l));
    g = mix(vec3(dot(g, vec3(0.2126, 0.7152, 0.0722))), g, 1.12);
    g = g * 0.94 + vec3(0.045, 0.02, 0.06);
    col = mix(col, clamp(g, 0.0, 1.0), uMiami * uStrength);
  }

  // 3b. #1007 FILM NOIR + window blinds
  if (uNoir > 0.001) {
    vec3 orig = col;
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    l = smoothstep(0.03, 0.97, l);
    l = pow(l, 1.18);
    vec3 mono = vec3(l) * vec3(1.02, 1.0, 0.96);
    float shade = 1.0;
    if (uBlind.x > 0.001) {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float a = uBlind.y;
      float s = dot(p, vec2(-sin(a), cos(a)));
      if (uFace.z > 0.0) {
        vec2 fc = (uFace.xy - 0.5) * vec2(uAspect, 1.0);
        float d = length(p - fc) / uFace.z;
        float dome = max(0.0, 1.0 - d * d);
        s -= dome * dome * uFace.z * 0.32;
      }
      s += sin(uTime * 0.35) * 0.006 + uTime * 0.0025;
      float f = fract(s / max(uBlind.z, 0.01));
      float sf = max(uBlind.w, 0.005);
      float band = smoothstep(0.0, sf, f) * (1.0 - smoothstep(0.52, 0.52 + sf, f));
      shade = mix(1.0, 0.22 + band * 0.88, uBlind.x);
    }
    if (uGoboAmt > 0.001) {
      vec2 gp = (vUv - uGobo.xy) * vec2(uAspect, 1.0);
      float gc = cos(uGobo.w), gs = sin(uGobo.w);
      vec2 gq = vec2(gc * gp.x + gs * gp.y, -gs * gp.x + gc * gp.y) / max(uGobo.z, 0.01) + 0.5;
      float gm = 0.0;
      if (gq.x > 0.0 && gq.y > 0.0 && gq.x < 1.0 && gq.y < 1.0) gm = texture2D(uGoboTex, gq).a;
      shade *= 1.0 - gm * uGoboAmt * 0.9;
    }
    vec3 nc = clamp(mono * shade, 0.0, 1.0);
    float green = orig.g - max(orig.r, orig.b);
    float acc = smoothstep(0.07, 0.22, green) * smoothstep(0.18, 0.40, orig.g) * uAccent;
    nc = mix(nc, clamp(orig * (0.55 + 0.6 * shade), 0.0, 1.0), acc);
    col = mix(col, nc, clamp(uNoir * (0.35 + uStrength * 0.65), 0.0, 1.0));
  }

  // 4. Gentle vintage lens vignette
  col *= 1.0 - r2 * (0.16 + uVeil * uStrength * 0.35);

  // 4b. #1016 adjustable NOIR vignette (dark oval toward the edges)
  if (uVig > 0.001) {
    float vr = r2 * 2.0;
    col *= 1.0 - uVig * smoothstep(0.06, 0.95, vr) * (0.55 + 0.45 * vr);
  }

  // 5. Fine animated 35mm film grain (weighted toward midtones/shadows)
  if (uGrain > 0.0005) {
    float n = hash12(floor(vUv / max(uTexel, vec2(1e-4))) + fract(uTime * 17.31) * 100.0) - 0.5;
    float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col += n * (uGrain * uStrength * 2.2) * (1.0 - lum * 0.45);
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const PRESETS = {
  off:      null,
  mist:     { halo: 0.52, veil: 0.11, ca: 1.0, grain: 0.018, miami: 0.00, tint: [1.06, 0.99, 0.92] },
  miami:    { halo: 0.56, veil: 0.12, ca: 1.1, grain: 0.020, miami: 0.85, tint: [1.08, 0.94, 1.02] },
  halation: { halo: 0.78, veil: 0.15, ca: 1.4, grain: 0.024, miami: 0.22, tint: [1.26, 0.76, 0.56] },
  noir:     { halo: 0.34, veil: 0.09, ca: 0.6, grain: 0.034, miami: 0.00, tint: [1.0, 1.0, 1.0], noir: 1 },
};

export class CinemaFX {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.gl = null;
    this.prog = null;
    this.tex = null;
    this.u = {};
    this.w = 0;
    this.h = 0;
    this._init();
  }

  _init() {
    const gl = this.canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return;
    const mk = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, mk(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('CinemaFX shader link failed:', gl.getProgramInfoLog(prog));
      return;
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.gl = gl;
    this.prog = prog;
    this.tex = tex;
    for (const k of ['uTex', 'uTexel', 'uTime', 'uStrength', 'uHalo', 'uVeil', 'uCa', 'uGrain', 'uMiami', 'uHaloTint', 'uNoir', 'uBlind', 'uFace', 'uAccent', 'uAspect', 'uVig', 'uGoboTex', 'uGobo', 'uGoboAmt']) {
      this.u[k] = gl.getUniformLocation(prog, k);
    }
  }

  // #1020 the gobo picture (a canvas; its alpha is the shadow). Uploaded only when it changes.
  setGobo(canvas) {
    const gl = this.gl; if (!gl || !canvas) return;
    if (!this.goboTex) {
      this.goboTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.goboTex);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    } else gl.bindTexture(gl.TEXTURE_2D, this.goboTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  }

  apply(srcCanvas, dstCtx, presetKey, strength, timeSec, nx = null) {
    const p = PRESETS[presetKey];
    if (!p || strength <= 0.01 || !this.gl) return false;
    const gl = this.gl;
    const w = srcCanvas.width, h = srcCanvas.height;
    if (this.w !== w || this.h !== h) {
      this.w = w; this.h = h;
      this.canvas.width = w; this.canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    gl.useProgram(this.prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
    gl.uniform1i(this.u.uTex, 0);
    gl.uniform2f(this.u.uTexel, 1 / w, 1 / h);
    gl.uniform1f(this.u.uTime, timeSec);
    gl.uniform1f(this.u.uStrength, strength);
    gl.uniform1f(this.u.uHalo, p.halo);
    gl.uniform1f(this.u.uVeil, p.veil);
    gl.uniform1f(this.u.uCa, p.ca);
    gl.uniform1f(this.u.uGrain, p.grain);
    gl.uniform1f(this.u.uMiami, p.miami);
    gl.uniform3f(this.u.uHaloTint, p.tint[0], p.tint[1], p.tint[2]);
    const n = nx || {};
    gl.uniform1f(this.u.uNoir, p.noir || 0);
    gl.uniform4f(this.u.uBlind, n.blinds || 0, n.angle || 0, n.size || 0.08, n.soft || 0.08);
    const fc = n.face;
    gl.uniform3f(this.u.uFace, fc ? fc[0] : 0.5, fc ? fc[1] : 0.5, fc ? fc[2] : 0);
    gl.uniform1f(this.u.uAccent, n.accent ? 1 : 0);
    gl.uniform1f(this.u.uAspect, w / h);
    gl.uniform1f(this.u.uVig, (p.noir ? (n.vig || 0) : 0));
    const gb = n.gobo;
    if (gb && this.goboTex) {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.goboTex); gl.uniform1i(this.u.uGoboTex, 1);
      gl.uniform4f(this.u.uGobo, gb.x, gb.y, gb.size, gb.rot); gl.uniform1f(this.u.uGoboAmt, gb.amt);
      gl.activeTexture(gl.TEXTURE0);
    } else { gl.uniform1i(this.u.uGoboTex, 1); gl.uniform1f(this.u.uGoboAmt, 0); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    dstCtx.drawImage(this.canvas, 0, 0, w, h);
    return true;
  }
}
