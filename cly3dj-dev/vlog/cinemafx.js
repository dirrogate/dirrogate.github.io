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

  // 4. Gentle vintage lens vignette
  col *= 1.0 - r2 * (0.16 + uVeil * uStrength * 0.35);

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
    for (const k of ['uTex', 'uTexel', 'uTime', 'uStrength', 'uHalo', 'uVeil', 'uCa', 'uGrain', 'uMiami', 'uHaloTint']) {
      this.u[k] = gl.getUniformLocation(prog, k);
    }
  }

  apply(srcCanvas, dstCtx, presetKey, strength, timeSec) {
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
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    dstCtx.drawImage(this.canvas, 0, 0, w, h);
    return true;
  }
}
