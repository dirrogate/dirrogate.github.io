// Lightweight mobile 3D Tabletop DJ Gear (2x SL-1200 + 2-ch Mixer, NO flightcase, soft blob shadows)
// + Draggable Glowing HoloScroller for cabin.dirrodj.club/vlog/ (Rear Camera Mode)
import * as THREE from 'three';

const W33 = (2 * Math.PI * (100 / 3)) / 60;   // 33 1/3 RPM in rad/s

function makeBlobShadowTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  // Soft rounded-rect radial ambient occlusion shadow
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
  // Dark vinyl grooves base
  g.fillStyle = '#090a0d';
  g.fillRect(0, 0, 512, 512);
  // Subtle concentric groove rings
  for (let r = 98; r < 250; r += 3) {
    g.strokeStyle = (r % 9 === 0) ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.035)';
    g.lineWidth = 1;
    g.beginPath(); g.arc(256, 256, r, 0, Math.PI * 2); g.stroke();
  }
  // Specular sheen wedges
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

  // Center label (radius 92)
  g.save();
  g.beginPath(); g.arc(256, 256, 92, 0, Math.PI * 2); g.clip();
  if (img) {
    const k = Math.max(184 / img.width, 184 / img.height);
    const dw = img.width * k, dh = img.height * k;
    g.drawImage(img, 256 - dw / 2, 256 - dh / 2, dw, dh);
  } else {
    const lg = g.createRadialGradient(256, 256, 12, 256, 256, 92);
    lg.addColorStop(0, '#f59e0b');
    lg.addColorStop(1, '#9a3412');
    g.fillStyle = lg;
    g.fillRect(164, 164, 184, 184);
    g.fillStyle = '#fff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 18px system-ui, sans-serif';
    g.fillText((title || 'SIDE A').slice(0, 14).toUpperCase(), 256, 224);
    g.font = '600 13px system-ui, sans-serif';
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText((artist || '33 1/3 RPM').slice(0, 16), 256, 290);
  }
  g.restore();

  // Spindle hole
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

    const shadowTex = makeBlobShadowTex();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.92 });

    const mBody = new THREE.MeshStandardMaterial({ color: 0x1a1d24, roughness: 0.42, metalness: 0.65 });
    const mPlatter = new THREE.MeshStandardMaterial({ color: 0xcbd2dc, roughness: 0.25, metalness: 0.88 });
    const mMat = new THREE.MeshStandardMaterial({ color: 0x101217, roughness: 0.92, metalness: 0.05 });
    const mChrome = new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.2, metalness: 0.92 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.55, metalness: 0.35 });
    const mCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const mRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const mAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

    this.decks = [0, 1].map(i => {
      const g = new THREE.Group();
      const xOff = i === 0 ? -0.37 : 0.37;
      g.position.set(xOff, 0, 0);
      this.root.add(g);

      // Soft blob shadow directly under the deck (no flightcase!)
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.46), shadowMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(0, -0.002, 0.01);
      g.add(sh);

      // SL-1200 plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.042, 0.35), mBody);
      plinth.position.y = 0.021;
      g.add(plinth);

      // Aluminum platter + dark slipmat
      const platter = new THREE.Group();
      platter.position.set(-0.04, 0.048, -0.005);
      g.add(platter);
      const platMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.165, 0.014, 48), mPlatter);
      platter.add(platMesh);
      const slipmat = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.002, 48), mMat);
      slipmat.position.y = 0.008;
      platter.add(slipmat);
      const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.022, 12), mChrome);
      spindle.position.y = 0.012;
      platter.add(spindle);

      // Start/stop button + pitch fader + strobe tower
      const startBtn = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.035), mDark);
      startBtn.position.set(-0.185, 0.044, 0.13);
      g.add(startBtn);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.005, 0.012), i === 0 ? mCyan : mAmber);
      led.position.set(-0.185, 0.046, 0.095);
      g.add(led);
      const pitchSlot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.11), mDark);
      pitchSlot.position.set(0.185, 0.044, 0.04);
      g.add(pitchSlot);
      const pitchCap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.012, 0.016), mChrome);
      pitchCap.position.set(0.185, 0.05, 0.04);
      g.add(pitchCap);

      // Tonearm gimbal + yaw/pitch pivots
      const armBase = new THREE.Group();
      armBase.position.set(0.155, 0.056, -0.105);
      g.add(armBase);
      armBase.add(new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.031, 0.016, 24), mDark));
      const armYaw = new THREE.Group();
      armYaw.position.y = 0.016;
      armBase.add(armYaw);
      const armPitch = new THREE.Group();
      armYaw.add(armPitch);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.21, 10), mChrome);
      tube.rotation.x = Math.PI / 2; tube.position.z = 0.095;
      armPitch.add(tube);
      const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.025, 16), mDark);
      cw.rotation.x = Math.PI / 2; cw.position.z = -0.032;
      armPitch.add(cw);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.032), mDark);
      head.position.set(0, -0.005, 0.205); head.rotation.y = -0.35;
      armPitch.add(head);

      // 3D Vinyl disc (flies smoothly onto platter when loaded!)
      const discMat = new THREE.MeshStandardMaterial({ map: makeVinylTex(), roughness: 0.35, metalness: 0.18 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.0024, 48), [mDark, discMat, mDark]);
      disc.position.y = 0.011;
      disc.visible = false;
      platter.add(disc);

      return {
        i, group: g, platter, disc, discMat, armYaw, armPitch, led,
        hasVinyl: false, playing: false, spinRate: 0, dropT: 0, armT: 0,
      };
    });

    // Central 2-Channel DJ Mixer + Blob Shadow
    const mix = new THREE.Group();
    this.root.add(mix);
    const mixSh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.45), shadowMat);
    mixSh.rotation.x = -Math.PI / 2;
    mixSh.position.set(0, -0.002, 0.01);
    mix.add(mixSh);
    const mixBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.048, 0.34), mBody);
    mixBody.position.y = 0.024;
    mix.add(mixBody);
    // EQ knobs (2 columns x 3)
    for (let c = 0; c < 2; c++) {
      for (let r = 0; r < 3; r++) {
        const k = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.016, 12), mDark);
        k.position.set(c === 0 ? -0.065 : 0.065, 0.056, -0.11 + r * 0.045);
        mix.add(k);
      }
      // Channel fader
      const cf = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.012), mChrome);
      cf.position.set(c === 0 ? -0.055 : 0.055, 0.055, 0.045);
      mix.add(cf);
    }
    // Crossfader
    this.xfader = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.014, 0.022), mChrome);
    this.xfader.position.set(0, 0.055, 0.13);
    mix.add(this.xfader);
    // Center VU meter LEDs
    this.vuLeds = [];
    for (let v = 0; v < 5; v++) {
      const lm = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.008), v === 4 ? mRed : v === 3 ? mAmber : mCyan);
      lm.position.set(0, 0.05, 0.02 - v * 0.022);
      mix.add(lm);
      this.vuLeds.push(lm);
    }
  }

  loadVinyl(deckIdx, track) {
    const d = this.decks[deckIdx];
    if (!d) return;
    if (d.discMat.map) d.discMat.map.dispose();
    d.discMat.map = makeVinylTex(track.title, track.artist, track.img);
    d.discMat.needsUpdate = true;
    d.hasVinyl = true;
    d.disc.visible = true;
    d.dropT = 0.001;   // triggers smooth 3D drop-onto-platter animation
  }

  setPlaying(deckIdx, playing) {
    const d = this.decks[deckIdx];
    if (d) d.playing = !!playing;
  }

  setCrossfader(val) {
    // val: 0 (Deck A) .. 1 (Deck B)
    this.xfader.position.x = (val - 0.5) * 0.12;
  }

  step(dt, level = 0) {
    for (const d of this.decks) {
      // Smooth fly-in drop animation
      if (d.dropT > 0 && d.dropT < 1) {
        d.dropT = Math.min(1, d.dropT + dt * 3.2);
        const e = 1 - Math.pow(1 - d.dropT, 3);
        d.disc.position.y = 0.011 + (1 - e) * 0.22;
        d.disc.rotation.x = (1 - e) * 0.45;
      } else if (d.hasVinyl) {
        d.disc.position.y = 0.011;
        d.disc.rotation.x = 0;
      }
      // Smooth platter spin up/down
      const targetRate = (d.hasVinyl && d.playing) ? 1 : 0;
      d.spinRate += (targetRate - d.spinRate) * Math.min(1, dt * 6);
      d.platter.rotation.y -= W33 * d.spinRate * dt;

      // Tonearm swings onto groove when playing, parks when stopped
      const wantArm = (d.hasVinyl && d.playing) ? 1 : 0;
      d.armT += (wantArm - d.armT) * Math.min(1, dt * 5);
      d.armYaw.rotation.y = -0.05 - d.armT * 0.52;
      d.armPitch.rotation.x = (d.armT > 0.1 && d.armT < 0.9) ? -0.14 : 0.02;
    }
    // Live VU LED bounce
    for (let i = 0; i < this.vuLeds.length; i++) {
      this.vuLeds[i].visible = level > (i * 0.17 + 0.04);
    }
  }
}

export class HoloScroller {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024; this.canvas.height = 128;
    this.ctx = this.canvas.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.minFilter = THREE.LinearFilter;
    this.tex.generateMipmaps = false;

    this.mat = new THREE.MeshBasicMaterial({
      map: this.tex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    // Subtle curved holographic ribbon
    const geo = new THREE.PlaneGeometry(1.15, 0.145, 16, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, -x * x * 0.16);
    }
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.visible = false;
    this.scroll = 0;
    this.acc = 1;
    this.text = 'LIVE FROM THE CLUB · PROMO VLOG · 33 1/3';
  }

  setText(t) {
    this.text = (t || 'DIRRODJ LIVE').trim().toUpperCase();
  }

  step(dt) {
    if (!this.mesh.visible) return;
    this.acc += dt;
    if (this.acc < 0.033) return;
    const stepDt = this.acc; this.acc = 0;

    const g = this.ctx, W = 1024, H = 128;
    g.clearRect(0, 0, W, H);

    // Translucent dark holographic glass bar with glowing cyan/amber rails
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(6, 18, 32, 0.78)');
    bg.addColorStop(0.5, 'rgba(4, 12, 22, 0.86)');
    bg.addColorStop(1, 'rgba(6, 18, 32, 0.78)');
    g.fillStyle = bg;
    g.fillRect(0, 6, W, H - 12);

    g.fillStyle = '#38bdf8';
    g.fillRect(0, 4, W, 3);
    g.fillStyle = '#f59e0b';
    g.fillRect(0, H - 7, W, 3);

    g.save();
    g.font = '800 56px system-ui, -apple-system, sans-serif';
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = '#e0f7ff';
    g.shadowColor = 'rgba(56, 189, 248, 0.85)';
    g.shadowBlur = 14;
    const full = this.text + '   ★   ';
    const fw = Math.max(120, g.measureText(full).width);
    this.scroll = (this.scroll + stepDt * 135) % fw;
    for (let x = -this.scroll; x < W + fw; x += fw) {
      g.fillText(full, x, H / 2 + 2);
    }
    g.restore();
    this.tex.needsUpdate = true;
  }
}
