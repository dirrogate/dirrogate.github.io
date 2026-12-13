// #886 The Dirrogram hologram scroller (dirrogram.js, #425) brought into the Quest scene: a 3.4 x 0.3 m strip
// floating in front of the DJ cabin on the audience side, reading the right way for them. It shows the sine
// scroller's text whenever that is on. Drawn on layer 0, so the headset, every GoPro, SHOWTIME! and the stream see it
// (park GOPRO2 in front of the cabin to frame it).
import * as THREE from 'three';

const _hv = new THREE.Vector3(), _hq = new THREE.Quaternion(), _hs = new THREE.Vector3(), _hm = new THREE.Matrix4();
const SCR = { w: 3.4, h: 0.3, y: 1.15, out: 0.5 };   // out = metres in front of the mixer, on the audience side

export class HoloScroller {
  constructor(rig, home) {
    this.home = home;   // () => ({ p: mixer position (rig space), yaw: mixer yaw })
    this.cv = document.createElement('canvas'); this.cv.width = 512; this.cv.height = 128;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.wrapS = THREE.RepeatWrapping; this.tex.colorSpace = THREE.NoColorSpace;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTex: { value: this.tex }, uT: { value: 0 }, uOff: { value: 0 }, uRep: { value: 1 }, uKick: { value: 0 }, uFade: { value: 0 }, uWave: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uTex; uniform float uT, uOff, uRep, uKick, uFade, uWave; varying vec2 vUv;
void main() {
  vec2 uv = vec2(vUv.x * uRep + uOff, vUv.y);
  uv.y += uWave * sin(uv.x / max(uRep, 0.0001) * 25.1327 - uT * 3.0);   /* #1010 WAVE: the letters ride a travelling sine */
  float dx = 0.0025 * uRep;
  float m = texture2D(uTex, uv).r, mr = texture2D(uTex, uv + vec2(dx, 0.0)).r, mb = texture2D(uTex, uv - vec2(dx, 0.0)).r;
  float scan = 0.72 + 0.28 * sin(vUv.y * 90.0 - uT * 9.0);
  float flick = 0.9 + 0.1 * sin(uT * 37.0) * sin(uT * 13.0);
  float edge = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
  vec3 c = vec3(0.25, 0.9, 1.0) * m + vec3(1.0, 0.1, 0.6) * max(mr - m, 0.0) * 0.8 + vec3(0.2, 0.4, 1.0) * max(mb - m, 0.0) * 0.8;
  c += vec3(0.05, 0.25, 0.4) * 0.12 * smoothstep(0.0, 0.5, 1.0 - abs(vUv.y - 0.5) * 2.0);
  gl_FragColor = vec4(c * scan * flick * edge * (1.1 + 0.4 * uKick) * uFade, 1.0);
}`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,   // light only, framebuffer alpha kept (passthrough)
    });
    this.obj = new THREE.Group(); this.obj.name = 'holoScroller';
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), this.mat); strip.renderOrder = 7; this.obj.add(strip);
    const lm = new THREE.MeshBasicMaterial({ color: 0x39e6ff, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    this.line = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w * 0.9, 0.012), lm); this.line.position.y = -SCR.h / 2 - 0.05; this.obj.add(this.line);
    this.obj.visible = false; rig.add(this.obj); this.rig = rig;
    // #908 a second strip on the CYCLOWALL (same picture, same material), facing the DJ, while the wall is on
    this.wallStrip = new THREE.Mesh(new THREE.PlaneGeometry(SCR.w, SCR.h), this.mat); this.wallStrip.renderOrder = 7; this.wallStrip.visible = false;
    this.wallStrip.raycast = () => {};
    this.on = true; this.text = null; this.fade = 0; this.t = 0; this.y = SCR.y; this.held = false;
    try { this.on = localStorage.getItem('vire.holoScr') !== 'off'; const y = parseFloat(localStorage.getItem('vire.holoScrY')); if (y > 0) this.y = y; } catch {}
  }
  setOn(v) { this.on = !!v; try { localStorage.setItem('vire.holoScr', this.on ? 'on' : 'off'); } catch {} }
  // #908 grip (hands: pinch) on the strip = carry it up / down; only its height is kept (it stays in front of the cabin)
  hit(P) { if (!this.obj.visible) return false; this.obj.updateMatrixWorld(); const l = this.obj.worldToLocal(_hv.copy(P)); return Math.abs(l.x) < SCR.w / 2 + 0.05 && Math.abs(l.y) < SCR.h / 2 + 0.12 && Math.abs(l.z) < 0.12; }
  grab() { this.held = true; }
  hold(world) { this.rig.updateMatrixWorld(); _hm.copy(this.rig.matrixWorld).invert().multiply(world); _hm.decompose(_hv, _hq, _hs); this.y = Math.max(0.3, Math.min(3.2, _hv.y)); }
  release() { this.held = false; try { localStorage.setItem('vire.holoScrY', String(this.y.toFixed(3))); } catch {} }
  get bounds() { return { w: SCR.w, h: SCR.h }; }
  _draw(txt) {
    const g = this.cv.getContext('2d'); let fs = 88; g.font = `800 ${fs}px system-ui, sans-serif`;
    const s = txt + '      '; let w = Math.ceil(g.measureText(s).width);
    if (w > 4096) { fs = Math.floor(fs * 4096 / w); w = 4096; }
    if (this.cv.width !== w) this.tex.dispose();   // three allocates storage once: a new width needs a new texture
    this.cv.width = Math.max(64, w); g.font = `800 ${fs}px system-ui, sans-serif`;
    g.fillStyle = '#000'; g.fillRect(0, 0, this.cv.width, 128); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(s, 0, 66);
    this.tex.needsUpdate = true;
    this.mat.uniforms.uRep.value = (SCR.w / SCR.h) / (this.cv.width / 128);
  }
  // scroller: the app's sine Scroller (on, text); kick 0..1 = the bass pulse
  tick(dt, scroller, kick = 0, wall = null) {
    const want = this.on && scroller && scroller.on && scroller.text;
    this.fade = Math.max(0, Math.min(1, this.fade + (want ? dt * 2 : -dt * 2)));
    this.obj.visible = this.fade > 0.001;
    const wOn = !!(wall && wall.on && wall.obj && this.obj.visible);   // #908 also on the CYCLOWALL
    if (wOn) {
      if (this.wallStrip.parent !== wall.obj) wall.obj.add(this.wallStrip);
      const r = (wall.cur && wall.cur.r) || 2.6, h = (wall.cur && wall.cur.h) || 2.15;
      this.wallStrip.position.set(0, 0.02 + h * 0.22, -r + 0.12); this.wallStrip.rotation.set(0, 0, 0);   // low on the wall, just in front of the panels, facing the DJ
    }
    this.wallStrip.visible = wOn;
    if (!this.obj.visible) return;
    if (want && scroller.text !== this.text) { this.text = scroller.text; this._draw(this.text); }
    const h = this.home();
    const fwd = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), h.yaw);   // the mixer's audience side
    this.obj.position.copy(h.p).addScaledVector(fwd, SCR.out).setY(this.y);
    this.obj.rotation.set(0, h.yaw + Math.PI, 0);   // front toward the audience
    this.t += dt; const u = this.mat.uniforms;
    u.uT.value = this.t; u.uKick.value = kick; u.uFade.value = this.fade;
    u.uOff.value = (u.uOff.value + dt * 0.11 * ((scroller.speed ?? 5) / 5) * u.uRep.value) % 1;   // #1010 SPEED 1..10 (5 = the old rate)
    u.uWave.value = (scroller.wave ?? 0) * 0.011;   // #1010 WAVE 0..10
  }
}
