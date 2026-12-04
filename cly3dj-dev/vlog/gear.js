// Single Real DirroDJ MK2 1210 Turntable (turntable.glb + slipmat, NO flightcase, soft blob shadow)
// + Pitch Fader rewired as Touch Volume Fader + Standing 3D Album Cover (tap to flip front/back)
// + Half-Popped 12" Vinyl (tap for 2-second flip-out onto platter + auto-play)
// + Direct Finger-Draggable Dirrogram-Style HoloScroller for cabin.dirrodj.club/vlog/
import * as THREE from 'three';
import { initMaterials } from '../js/models.js';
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

function makeFrontCoverTex(title = '', artist = '', img = null) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  if (img) {
    const k = Math.max(512 / img.width, 512 / img.height);
    const dw = img.width * k, dh = img.height * k;
    g.drawImage(img, 256 - dw / 2, 256 - dh / 2, dw, dh);
  } else {
    const gr = g.createLinearGradient(0, 0, 512, 512);
    gr.addColorStop(0, '#0f172a'); gr.addColorStop(0.55, '#1e293b'); gr.addColorStop(1, '#0b1120');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(56,189,248,0.45)'; g.lineWidth = 4;
    g.strokeRect(22, 22, 468, 468);
    g.fillStyle = '#38bdf8'; g.font = '800 22px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('DIRRODJ · 12" CLUB EDITION', 256, 86);
    g.fillStyle = '#fff'; g.font = '900 42px system-ui, sans-serif';
    g.fillText((title || 'VINYL PROMO').slice(0, 16).toUpperCase(), 256, 252);
    g.fillStyle = '#f59e0b'; g.font = '700 26px system-ui, sans-serif';
    g.fillText((artist || '33 1/3 RPM STEREO').slice(0, 22), 256, 308);
  }
  // Subtle sleeve ringwear / edge border for realism
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 6;
  g.strokeRect(3, 3, 506, 506);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBackCoverTex(title = '', artist = '', img = null, backImg = null) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  if (backImg) {
    const k = Math.max(512 / backImg.width, 512 / backImg.height);
    g.drawImage(backImg, 256 - backImg.width * k / 2, 256 - backImg.height * k / 2, backImg.width * k, backImg.height * k);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  // Matte dark vinyl jacket back with subtle tinted backdrop from cover art
  g.fillStyle = '#111319';
  g.fillRect(0, 0, 512, 512);
  if (img) {
    g.save();
    g.globalAlpha = 0.14;
    const k = Math.max(512 / img.width, 512 / img.height);
    g.drawImage(img, 256 - img.width * k / 2, 256 - img.height * k / 2, img.width * k, img.height * k);
    g.restore();
  }
  g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2;
  g.strokeRect(24, 24, 464, 464);

  g.fillStyle = '#38bdf8'; g.font = '800 18px system-ui, sans-serif'; g.textAlign = 'left';
  g.fillText('SIDE A  ·  33 1/3 RPM  ·  STEREO', 46, 74);

  g.fillStyle = '#f8fafc'; g.font = '900 32px system-ui, sans-serif';
  g.fillText((title || 'UNTITLED PROMO').slice(0, 20).toUpperCase(), 46, 132);

  g.fillStyle = '#f59e0b'; g.font = '700 22px system-ui, sans-serif';
  g.fillText((artist || 'DIRRODJ CLUB SERIES').slice(0, 26), 46, 170);

  g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(46, 202); g.lineTo(466, 202); g.stroke();

  g.fillStyle = '#cbd5e1'; g.font = '600 18px "Courier New", monospace';
  g.fillText('A1.  CLUB EXTENDED MIX', 46, 248);
  g.fillText('A2.  DUB / INSTRUMENTAL', 46, 282);
  g.fillText('B1.  GEN X VINYL EDIT', 46, 316);

  g.fillStyle = '#94a3b8'; g.font = '600 13px system-ui, sans-serif';
  g.fillText('MASTERED FOR ANALOG PLAYBACK · DIRRODJ.CLUB', 46, 388);
  g.fillText('ALL RIGHTS RESERVED · PROMOTIONAL COPY', 46, 410);

  // Realistic barcode bottom-right
  g.fillStyle = '#f8fafc'; g.fillRect(346, 400, 120, 64);
  g.fillStyle = '#090b10';
  for (let x = 354; x < 458; x += 4) {
    const w = ((x * 13) % 3 === 0) ? 3 : 1.5;
    g.fillRect(x, 408, w, 44);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export class TabletopGear {
  constructor() {
    this.root = new THREE.Group();
    this.root.visible = false;
    this.deck = null;
    this.ready = false;

    // Interactive raycast targets
    this.faderHit = null;
    this.startHit = null;
    this.powerHit = null;
    this.armHit = null;
    this.coverHit = null;
    this.peekHit = null;
    this.platterHit = null;
    this.powerOn = true;
    this.scrubbing = false;
    this.scrubProgress = 0;

    // Standing album cover & half-popped vinyl state
    this.standGroup = null;
    this.sleevePivot = null;
    this.frontMat = null;
    this.backMat = null;
    this.peekVinyl = null;
    this.peekDiscMat = null;
    this.flyDisc = null;
    this.flyDiscMat = null;

    this.shownTrack = null;     // track currently displayed in standing cover
    this.loadedTrack = null;    // track currently on platter
    this.flipTarget = 0;        // 0 = front cover, Math.PI = back cover
    this.flipAngle = 0;
    this.volume = 0.78;         // 0..1 controlled by physical pitch fader

    // 2.0-second flip-out animation state
    this.animatingDrop = false;
    this.dropT = 0;
    this.onDropLanded = null;
    this._pStart = new THREE.Vector3();
    this._pEnd = new THREE.Vector3();
    this._qStart = new THREE.Quaternion();
    this._qEnd = new THREE.Quaternion();
  }

  async load() {
    if (this.ready) return;
    initMaterials();
    await loadDeckTemplate('../models/turntable.glb');

    const shadowTex = makeBlobShadowTex();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.90 });
    const mDark = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.55, metalness: 0.35 });
    const texLoader = new THREE.TextureLoader();

    // 1. Single centered real MK2 1210 Turntable — NO flightcase, soft blob shadow underneath
    const g = makeGlbDeck('A');
    g.position.set(0, 0, 0.05);
    this.root.add(g);

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.50), shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(0, -0.002, 0.01);
    g.add(sh);

    const u = g.userData;
    texLoader.load('../models/slipmat_right.jpg', t => {
      t.colorSpace = THREE.SRGBColorSpace;
      if (u.slipmat && u.slipmat.material) {
        u.slipmat.material = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92, metalness: 0.02 });
      }
    });

    // Platter 3D vinyl disc
    const discMat = new THREE.MeshStandardMaterial({ map: makeVinylTex(), roughness: 0.32, metalness: 0.18 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.0022, 64), [mDark, discMat, mDark]);
    disc.position.y = 0.004;
    disc.visible = false;
    if (u.platter) u.platter.add(disc);

    // Generous invisible platter tap target (play/pause)
    const platterHit = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.04, 24), new THREE.MeshBasicMaterial({ visible: false }));
    platterHit.position.y = 0.02;
    if (u.platter) u.platter.add(platterHit);
    this.platterHit = platterHit;

    // Generous invisible touch hitbox over the MK2 pitch fader (rewired as Volume Fader!)
    if (u.pitchTravel) {
      const fzMid = (u.pitchTravel.z0 + u.pitchTravel.z1) * 0.5;
      const fzLen = Math.abs(u.pitchTravel.z1 - u.pitchTravel.z0) + 0.09;
      const faderHit = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.09, fzLen), new THREE.MeshBasicMaterial({ visible: false }));
      faderHit.position.set(u.pitchTravel.x, (u.pitchCap ? u.pitchCap.position.y : 0.07) + 0.02, fzMid);
      g.add(faderHit);
      this.faderHit = faderHit;
    }

    // Single-click touch hitboxes for START/STOP button and POWER ON/OFF knob!
    if (u.start) {
      const startHit = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.07, 0.075), new THREE.MeshBasicMaterial({ visible: false }));
      startHit.position.copy(u.start.position);
      startHit.position.y += 0.015;
      g.add(startHit);
      this.startHit = startHit;
    }
    if (u.powerKnob) {
      const powerHit = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.07, 16), new THREE.MeshBasicMaterial({ visible: false }));
      powerHit.position.copy(u.powerKnob.position);
      powerHit.position.y += 0.015;
      g.add(powerHit);
      this.powerHit = powerHit;
    }

    const armYaw = u.arm && u.arm.userData && u.arm.userData.yaw;
    const armPitch = u.arm && u.arm.userData && u.arm.userData.pitch;
    const baseYaw = armYaw ? armYaw.rotation.y : 0;

    // Generous invisible touch hitbox mounted directly on the cartridge/headshell so user can push it across the vinyl!
    if (armPitch && u.stylusLocal) {
      const armHit = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, 0.115), new THREE.MeshBasicMaterial({ visible: false }));
      armHit.position.copy(u.stylusLocal);
      armHit.position.y += 0.02;
      armPitch.add(armHit);
      this.armHit = armHit;
    }

    this.deck = {
      group: g, u, platter: u.platter, disc, discMat, armYaw, armPitch, baseYaw,
      hasVinyl: false, playing: false, spinRate: 0, armT: 0,
    };

    // 2. Standing 3D Album Cover behind the turntable + half-popped 12" vinyl
    const stand = new THREE.Group();
    stand.position.set(0, 0, -0.205);
    stand.visible = false;
    this.root.add(stand);
    this.standGroup = stand;

    const standSh = new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.14), shadowMat);
    standSh.rotation.x = -Math.PI / 2;
    standSh.position.set(0, -0.001, 0.01);
    stand.add(standSh);

    const sleevePivot = new THREE.Group();
    sleevePivot.position.set(0, 0.162, 0);
    sleevePivot.rotation.x = -0.10;   // slight stylish backward lean
    stand.add(sleevePivot);
    this.sleevePivot = sleevePivot;

    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.85, metalness: 0.05 });
    this.frontMat = new THREE.MeshStandardMaterial({ map: makeFrontCoverTex(), roughness: 0.52, metalness: 0.04 });
    this.backMat = new THREE.MeshStandardMaterial({ map: makeBackCoverTex(), roughness: 0.62, metalness: 0.04 });
    // BoxGeometry material order: +x, -x, +y, -y, +z (front), -z (back)
    const sleeveMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.312, 0.312, 0.007),
      [edgeMat, edgeMat, edgeMat, edgeMat, this.frontMat, this.backMat]
    );
    sleevePivot.add(sleeveMesh);

    // Cover tap hitbox (flips front <-> back)
    const coverHit = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.32, 0.045), new THREE.MeshBasicMaterial({ visible: false }));
    sleevePivot.add(coverHit);
    this.coverHit = coverHit;

    // Half-popped 12" vinyl peeking out the top of the standing sleeve
    this.peekDiscMat = new THREE.MeshStandardMaterial({ map: makeVinylTex(), roughness: 0.32, metalness: 0.18 });
    const peekVinyl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.0022, 64), [mDark, this.peekDiscMat, this.peekDiscMat]);
    peekVinyl.rotation.x = Math.PI / 2;   // vertical standing disc facing camera
    peekVinyl.position.set(0, 0.125, -0.002);   // half-popped up out of top of sleeve!
    sleevePivot.add(peekVinyl);
    this.peekVinyl = peekVinyl;

    // Generous tap hitbox over the exposed upper half of the popping vinyl
    const peekHit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.19, 0.055), new THREE.MeshBasicMaterial({ visible: false }));
    peekHit.position.set(0, 0.215, 0);
    sleevePivot.add(peekHit);
    this.peekHit = peekHit;

    // Dedicated flying vinyl mesh for the 2-second flip-out & land animation (in root space)
    this.flyDiscMat = new THREE.MeshStandardMaterial({ map: makeVinylTex(), roughness: 0.32, metalness: 0.18 });
    const flyDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.0022, 64), [mDark, this.flyDiscMat, this.flyDiscMat]);
    flyDisc.visible = false;
    this.root.add(flyDisc);
    this.flyDisc = flyDisc;

    this.setVolume(this.volume);
    this.setPower(true);
    this.ready = true;
  }

  setPower(on) {
    this.powerOn = !!on;
    if (!this.deck || !this.deck.u) return;
    const u = this.deck.u;
    if (u.powerKnob) u.powerKnob.rotation.y = this.powerOn ? 0.55 : 0;
    if (u.strobe && u.strobe.lampPt) u.strobe.lampPt.intensity = this.powerOn ? 0.8 : 0;
    if (u.strobe && u.strobe.lens && u.strobe.lens.material && u.strobe.lens.material.emissive) {
      u.strobe.lens.material.emissiveIntensity = this.powerOn ? 2.5 : 0;
    }
    if (u.zeroLED && u.zeroLED.userData && typeof u.zeroLED.userData.set === 'function') {
      u.zeroLED.userData.set((this.powerOn && this.volume > 0.05) ? 1 : 0);
    }
  }

  setVolume(v) {
    this.volume = THREE.MathUtils.clamp(v, 0, 1);
    if (!this.deck || !this.deck.u) return;
    const u = this.deck.u;
    if (u.pitchCap && u.pitchTravel) {
      // Bottom of rail (z1) = 0% mute, Top of rail (z0) = 100% full volume (like a mixer channel fader)
      u.pitchCap.position.z = u.pitchTravel.z1 + (u.pitchTravel.z0 - u.pitchTravel.z1) * this.volume;
    }
    if (u.zeroLED && u.zeroLED.userData && typeof u.zeroLED.userData.set === 'function') {
      u.zeroLED.userData.set(this.volume > 0.05 ? 1 : 0);
    }
  }

  showAlbum(track) {
    if (!this.ready || !track) return;
    this.shownTrack = track;
    this.standGroup.visible = true;
    this.flipTarget = 0;   // reset to front cover when selecting a new album

    if (this.frontMat.map) this.frontMat.map.dispose();
    this.frontMat.map = makeFrontCoverTex(track.title, track.artist, track.img);
    this.frontMat.needsUpdate = true;

    if (this.backMat.map) this.backMat.map.dispose();
    this.backMat.map = makeBackCoverTex(track.title, track.artist, track.img, track.backImg);
    this.backMat.needsUpdate = true;

    if (this.peekDiscMat.map) this.peekDiscMat.map.dispose();
    this.peekDiscMat.map = makeVinylTex(track.title, track.artist, track.img);
    this.peekDiscMat.needsUpdate = true;

    // Show the half-popped vinyl unless this exact track is already on the platter
    const alreadyOnPlatter = (this.loadedTrack === track && this.deck.hasVinyl && !this.animatingDrop);
    this.peekVinyl.visible = !alreadyOnPlatter;
    this.peekHit.visible = !alreadyOnPlatter;
  }

  toggleCoverFlip() {
    if (!this.standGroup || !this.standGroup.visible) return false;
    this.flipTarget = (this.flipTarget < 1.5) ? Math.PI : 0;
    return this.flipTarget > 1.5;   // true = showing back cover
  }

  // Trigger the 2.0-second cinematic flip-out from the album sleeve onto the platter!
  triggerFlipDrop(track, onLanded) {
    if (!this.ready || !track || this.animatingDrop) return false;
    if (this.shownTrack !== track) this.showAlbum(track);

    if (this.flyDiscMat.map) this.flyDiscMat.map.dispose();
    this.flyDiscMat.map = makeVinylTex(track.title, track.artist, track.img);
    this.flyDiscMat.needsUpdate = true;

    // Capture exact start pose (peekVinyl in root-local space) & exact target platter pose
    this.root.updateMatrixWorld(true);
    const invRoot = new THREE.Matrix4().copy(this.root.matrixWorld).invert();

    const mStart = new THREE.Matrix4().multiplyMatrices(invRoot, this.peekVinyl.matrixWorld);
    const scTmp = new THREE.Vector3();
    mStart.decompose(this._pStart, this._qStart, scTmp);

    const platterWorld = new THREE.Vector3(0, 0.004, 0);
    if (this.deck.platter) this.deck.platter.localToWorld(platterWorld);
    this._pEnd.copy(platterWorld).applyMatrix4(invRoot);
    this._qEnd.identity();   // flat horizontal on the platter

    this.peekVinyl.visible = false;
    this.peekHit.visible = false;
    this.deck.disc.visible = false;
    this.deck.hasVinyl = false;
    this.deck.playing = false;

    this.flyDisc.position.copy(this._pStart);
    this.flyDisc.quaternion.copy(this._qStart);
    this.flyDisc.visible = true;

    this.loadedTrack = track;
    this.animatingDrop = true;
    this.dropT = 0;
    this.onDropLanded = onLanded || null;
    return true;
  }

  setPlaying(playing) {
    if (this.deck) this.deck.playing = !!playing;
  }

  setScrubbing(active, progress = 0) {
    this.scrubbing = !!active;
    this.scrubProgress = THREE.MathUtils.clamp(progress, 0, 1);
  }

  step(dt, motorRate = null, progress = 0) {
    if (!this.ready) return;

    // Smooth front <-> back cover flip
    if (this.sleevePivot) {
      this.flipAngle += (this.flipTarget - this.flipAngle) * Math.min(1, dt * 8);
      this.sleevePivot.rotation.y = this.flipAngle;
    }

    // 2.0-second flip-out & land animation
    if (this.animatingDrop) {
      this.dropT = Math.min(1, this.dropT + dt / 2.0);
      const t = this.dropT;
      if (t < 0.35) {
        // Phase 1 (0..0.7s): slide cleanly straight up out of the sleeve!
        const u = t / 0.35;
        const e = 1 - Math.pow(1 - u, 3);
        this.flyDisc.position.copy(this._pStart);
        this.flyDisc.position.y += e * 0.21;
        this.flyDisc.quaternion.copy(this._qStart);
      } else {
        // Phase 2 (0.7..2.0s): graceful arc forward + flip from vertical to flat onto spindle!
        const u = (t - 0.35) / 0.65;
        const e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        const liftTop = this._pStart.clone();
        liftTop.y += 0.21;
        this.flyDisc.position.lerpVectors(liftTop, this._pEnd, e);
        this.flyDisc.position.y += Math.sin(u * Math.PI) * 0.11;
        this.flyDisc.quaternion.slerpQuaternions(this._qStart, this._qEnd, e);
      }

      if (this.dropT >= 1) {
        this.animatingDrop = false;
        this.flyDisc.visible = false;
        if (this.deck.discMat.map) this.deck.discMat.map.dispose();
        this.deck.discMat.map = makeVinylTex(this.loadedTrack.title, this.loadedTrack.artist, this.loadedTrack.img);
        this.deck.discMat.needsUpdate = true;
        this.deck.disc.visible = true;
        this.deck.hasVinyl = true;
        this.deck.playing = this.powerOn;
        if (this.onDropLanded) {
          const cb = this.onDropLanded;
          this.onDropLanded = null;
          cb(this.loadedTrack);
        }
      }
    }

    // Platter spin (locked to real deck motorRate for authentic wind-down!) & outer-to-inner groove tonearm tracking
    const d = this.deck;
    if (d) {
      if (motorRate !== null) {
        d.spinRate = motorRate;
      } else {
        const targetRate = (d.hasVinyl && d.playing) ? 1 : 0;
        d.spinRate += (targetRate - d.spinRate) * Math.min(1, dt * 6);
      }
      if (d.platter) d.platter.rotation.y -= W33 * d.spinRate * dt;

      const onRecord = d.hasVinyl && (d.playing || d.spinRate > 0.015 || this.scrubbing);
      const wantArm = onRecord ? 1 : 0;
      d.armT += (wantArm - d.armT) * Math.min(1, dt * 7);

      // Outer lead-in groove = baseYaw - 0.19 rad; inner runout groove = baseYaw - 0.52 rad
      const p = THREE.MathUtils.clamp(this.scrubbing ? this.scrubProgress : progress, 0, 1);
      const grooveYaw = d.baseYaw - (0.19 + p * 0.33);
      if (d.armYaw) {
        const targetYaw = d.baseYaw + (grooveYaw - d.baseYaw) * d.armT;
        d.armYaw.rotation.y = this.scrubbing ? grooveYaw : targetYaw;
      }
      if (d.armPitch) {
        const lifted = this.scrubbing || (d.armT > 0.08 && d.armT < 0.92);
        d.armPitch.rotation.x = lifted ? -0.10 : 0.01;
      }
    }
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
  float dx = 0.0032 * uRep;
  float m  = texture2D(uTex, uv).r;
  float mr = texture2D(uTex, uv + vec2(dx, 0.0)).r;
  float mb = texture2D(uTex, uv - vec2(dx, 0.0)).r;
  // Wavy Dirrogram holographic scanlines + subtle organic hologram flicker
  float wave  = sin(vUv.x * 18.0 - uT * 4.5) * 1.45;
  float scan  = 0.56 + 0.44 * sin(vUv.y * 82.0 + wave - uT * 9.0);
  float flick = 0.88 + 0.12 * sin(uT * 37.0) * sin(uT * 13.0);
  float edge  = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
  vec3 c = vec3(0.26, 0.94, 1.0) * m
         + vec3(1.0, 0.10, 0.62) * max(mr - m, 0.0) * 0.95
         + vec3(0.18, 0.42, 1.0) * max(mb - m, 0.0) * 0.95;
  // Faint glowing cyan holographic light sheet behind the letters
  c += vec3(0.06, 0.34, 0.52) * 0.28 * smoothstep(0.0, 0.55, 1.0 - abs(vUv.y - 0.5) * 2.0);
  vec3 col = c * scan * flick * edge * (1.25 + 0.45 * uKick);
  gl_FragColor = vec4(col, 1.0);
}`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.mesh = new THREE.Group();
    this.mesh.visible = false;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(this.W, this.H), this.mat);
    this.mesh.add(plane);

    const lm = new THREE.MeshBasicMaterial({
      color: 0x39e6ff, transparent: true, opacity: 0.78,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const line = new THREE.Mesh(new THREE.PlaneGeometry(this.W * 0.9, 0.008), lm);
    line.position.y = -this.H / 2 - 0.022;
    this.mesh.add(line);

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
