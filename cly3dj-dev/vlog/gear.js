// Real DirroDJ Tabletop DJ Gear (turntable.glb + mixer_parts.glb + slipmats, NO flightcase, soft blob shadows)
// + Direct Finger-Draggable Glowing HoloScroller for cabin.dirrodj.club/vlog/ (Rear Camera Mode)
import * as THREE from 'three';
import { initMaterials, loadMixerParts, makeMixer } from '../js/models.js';
import { loadDeckTemplate, makeGlbDeck } from '../js/deck-glb.js';

const W33 = (2 * Math.PI * (100 / 3)) / 60;   // 33 1/3 RPM in rad/s

function makeBlobShadowTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 22, 128, 128, 124);
  gr.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  gr.addColorStop(0.55, 'rgba(0, 0, 0, 0.48)');
  gr.addColorStop(0.85, 'rgba(0, 0, 0, 0.14)');
  gr.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeVinylTex(title = '', artist = '', img = null) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#090a0d';
  g.fillRect(0, 0, 512, 512);
  for (let r = 98; r < 250; r += 3) {
    g.strokeStyle = (r % 9 === 0) ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.035)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke();
  }
  g.save();
  g.translate(256, 256);
  for (const ang of [0.55, Math.PI + 0.55]) {
    g.rotate(ang);
    const wg = g.createRadialGradient(0, 0, 95, 0, 0, 252);
    wg.addColorStop(0, 'rgba(120, 210, 255, 0.14)');
    wg.addColorStop(1, 'rgba(120, 210, 255, 0.02)');
    g.fillStyle = wg;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 252, -0.25, 0.25); g.closePath(); g.fill();
    g.rotate(-ang);
  }
  g.restore();

  g.save();
  g.beginPath(); g.arc(256, 256, 92, 0, Math.PI * 2); g.clip();
  if (img) {
    const k = Math.max(184 / img.width, 184 / img.height);
    const dw = img.width * k, dh = img.height * k;
    g.drawImage(img, 256 - dw / 2, 256 - dh / 2, dw, dh);
  } else {
    const lg = g.createRadialGradient(256, 256, 12, 256, 256, 92);
    lg.addColorStop(0, '#f59e0b'); lg.addColorStop(1, '#9a3412');
    g.fillStyle = lg; g.fillRect(164, 164, 184, 184);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 18px system-ui, sans-serif';
    g.fillText((title || 'SIDE A').slice(0, 14).toUpperCase(), 256, 224);
    g.font = '600 13px system-ui, sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText((artist || '33 1/3 RPM').slice(0, 16), 256, 290);
  }
  g.restore();

  g.fillStyle = '#050608';
  g.beginPath(); g.arc(256, 256, 10, 0, Math.PI * 2); g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class TabletopGear {
  constructor() {
    this.root = new THREE.Group();
    this.root.visible = false;
    this.decks = [];
    this.mixer = null;
    this.ready = false;
  }

  async load() {
    if (this.ready) return;
    initMaterials();
    await Promise.all([
      loadDeckTemplate('../models/turntable.glb'),
      loadMixerParts('../models/mixer_parts.glb').catch(() => null),
    ]);

    const shadowTex = makeBlobShadowTex();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.90 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.55, metalness: 0.35 });
    const texLoader = new THREE.TextureLoader();

    // Build real MK2 1210 Deck A (left) & Deck B (right) — NO flightcase, soft blob shadow under each
    this.decks = [0, 1].map(i => {
      const g = makeGlbDeck(i === 0 ? 'A' : 'B');
      g.position.set(i === 0 ? -0.375 : 0.375, 0, 0);
      this.root.add(g);

      const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.48), shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0, -0.002, 0.01);
      g.add(sh);

      const u = g.userData;
      // Load custom slipmat textures onto the real GLB slipmat
      const smUrl = i === 0 ? '../models/slipmat_left.jpg' : '../models/slipmat_right.jpg';
      texLoader.load(smUrl, t => {
        t.colorSpace = THREE.SRGBColorSpace;
        if (u.slipmat && u.slipmat.material) {
          u.slipmat.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0.02 });
        }
      });

      // 3D Vinyl disc mounted on real GLB platter
      const discMat = new THREE.MeshStandardMaterial({ map: makeVinylTex(), roughness: 0.32, metalness: 0.18 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.0022, 64), [mDark, discMat, mDark]);
      disc.position.y = 0.004;
      disc.visible = false;
      if (u.platter) u.platter.add(disc);

      // Keep tonearm cleanly parked initially
      const armYaw = u.arm && u.arm.userData && u.arm.userData.yaw;
      const armPitch = u.arm && u.arm.userData && u.arm.userData.pitch;
      const baseYaw = armYaw ? armYaw.rotation.y : 0;

      return {
        i, group: g, platter: u.platter, disc, discMat, armYaw, armPitch, baseYaw,
        hasVinyl: false, playing: false, spinRate: 0, dropT: 0, armT: 0,
      };
    });

    // Build real DirroDJ 2-channel Mixer in the center + blob shadow
    const mix = makeMixer();
    mix.position.set(0, 0, 0);
    this.root.add(mix);
    const mixSh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.48), shadowMat);
    mixSh.rotation.x = -Math.PI / 2;
    mixSh.position.set(0, -0.002, 0.01);
    mix.add(mixSh);
    this.mixer = mix;
    this.ready = true;
  }

  loadVinyl(deckIdx, track) {
    const d = this.decks[deckIdx];
    if (!d) return;
    if (d.discMat.map) d.discMat.map.dispose();
    d.discMat.map = makeVinylTex(track.title, track.artist, track.img);
    d.discMat.needsUpdate = true;
    d.hasVinyl = true;
    d.disc.visible = true;
    d.dropT = 0.001;
  }

  setPlaying(deckIdx, playing) {
    const d = this.decks[deckIdx];
    if (d) d.playing = !!playing;
  }

  setCrossfader(val) {
    const xf = this.mixer && this.mixer.userData && this.mixer.userData.xf;
    if (xf) xf.position.x = (val - 0.5) * 0.09;
  }

  step(dt, level = 0) {
    if (!this.ready) return;
    for (const d of this.decks) {
      if (d.dropT > 0 && d.dropT < 1) {
        d.dropT = Math.min(1, d.dropT + dt * 3.2);
        const e = 1 - Math.pow(1 - d.dropT, 3);
        d.disc.position.y = 0.004 + (1 - e) * 0.22;
        d.disc.rotation.x = (1 - e) * 0.45;
      } else if (d.hasVinyl) {
        d.disc.position.y = 0.004;
        d.disc.rotation.x = 0;
      }
      const targetRate = (d.hasVinyl && d.playing) ? 1 : 0;
      d.spinRate += (targetRate - d.spinRate) * Math.min(1, dt * 6);
      if (d.platter) d.platter.rotation.y -= W33 * d.spinRate * dt;

      const wantArm = (d.hasVinyl && d.playing) ? 1 : 0;
      d.armT += (wantArm - d.armT) * Math.min(1, dt * 5);
      if (d.armYaw) d.armYaw.rotation.y = d.baseYaw - d.armT * 0.48;
      if (d.armPitch) d.armPitch.rotation.x = (d.armT > 0.1 && d.armT < 0.9) ? -0.10 : 0.01;
    }
    // Drive mixer master VU meter if exposed
    const vu = this.mixer && this.mixer.userData && this.mixer.userData.vu;
    if (vu && typeof vu.set === 'function') vu.set(level, level);
  }
}

export class HoloScroller {
  // Exact Dirrogram hologram scroller style (web/js/dirrogram.js):
  // Cyan hologram letters with pink-magenta & blue chromatic edges, animated scanlines,
  // faint holographic light sheet, soft edge fade, and glowing cyan projector line underneath.
  constructor() {
    this.W = 1.25;
    this.H = 0.135;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 128;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.wrapS = THREE.RepeatWrapping;
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: this.tex },
        uT: { value: 0 },
        uOff: { value: 0 },
        uRep: { value: 1 },
        uKick: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uTex; uniform float uT, uOff, uRep, uKick; varying vec2 vUv;
void main() {
  vec2 uv = vec2(vUv.x * uRep + uOff, vUv.y);
  float dx = 0.0025 * uRep;
  float m  = texture2D(uTex, uv).r;
  float mr = texture2D(uTex, uv + vec2(dx, 0.0)).r;
  float mb = texture2D(uTex, uv - vec2(dx, 0.0)).r;
  float scan  = 0.72 + 0.28 * sin(vUv.y * 90.0 - uT * 9.0);
  float flick = 0.90 + 0.10 * sin(uT * 37.0) * sin(uT * 13.0);
  float edge  = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
  vec3 c = vec3(0.25, 0.9, 1.0) * m
         + vec3(1.0, 0.1, 0.6) * max(mr - m, 0.0) * 0.85
         + vec3(0.2, 0.4, 1.0) * max(mb - m, 0.0) * 0.85;
  c += vec3(0.05, 0.25, 0.4) * 0.16 * smoothstep(0.0, 0.5, 1.0 - abs(vUv.y - 0.5) * 2.0);
  vec3 col = c * scan * flick * edge * (1.15 + 0.45 * uKick);
  float a = clamp(max(max(col.r, col.g), col.b) * 1.15, 0.0, 0.96);
  gl_FragColor = vec4(col, a);
}`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.mesh = new THREE.Group();
    this.mesh.visible = false;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), this.mat);
    this.mesh.add(plane);

    // Iconic Dirrogram glowing cyan projector line floating just underneath the hologram text
    const lm = new THREE.MeshBasicMaterial({
      color: 0x39e6ff, transparent: true, opacity: 0.72,
      depthWrite: false, toneMapped: false,
    });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(this.W * 0.9, 0.008), lm);
    line.position.y = -this.H / 2 - 0.022;
    this.mesh.add(line);

    // Generous invisible touch-hit pad so finger-dragging & pinching on the phone is effortless
    const hitPad = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
    this.mesh.add(hitPad);
    this.hitObj = hitPad;

    this.t = 0;
    this.text = 'TONIGHT LIVE IN THE BOOTH  ✦  33 1/3 RPM';
    this._redraw();
  }

  setText(t) {
    this.text = (t || 'DIRRODJ LIVE').trim().toUpperCase();
    this._redraw();
  }

  _redraw() {
    const g = this.ctx;
    let fs = 88;
    g.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
    const txt = this.text + '   ✦   ';
    let w = Math.ceil(g.measureText(txt).width);
    if (w > 4096) { fs = Math.floor(fs * 4096 / w); w = 4096; }
    w = Math.max(256, w);
    if (this.canvas.width !== w) {
      this.tex.dispose();
      this.canvas.width = w;
    }
    g.font = `800 ${fs}px system-ui, -apple-system, sans-serif`;
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, 128);
    g.fillStyle = '#fff';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText(txt, 0, 66);
    this.tex.needsUpdate = true;
    this.mat.uniforms.uRep.value = (this.W / this.H) / (w / 128);
  }

  step(dt, kick = 0) {
    if (!this.mesh.visible) return;
    this.t += dt;
    this.mat.uniforms.uT.value = this.t;
    this.mat.uniforms.uOff.value = (this.mat.uniforms.uOff.value + dt * 0.16) % 1.0;
    this.mat.uniforms.uKick.value = kick;
  }
}
