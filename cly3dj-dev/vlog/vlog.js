// Standalone CYBERDIRRO PLATE Mobile Vlogger (cabin.dirrodj.club/vlog/)
// Selfie 6DOF ARKit face tracking + Avatar Opacity (100% avatar <-> 0% VR glasses only)
// + live scrolling phosphor-green visor title + mid-recording Front/Rear camera flip
// + direct-to-phone-storage MediaRecorder export. Zero edits to core DirroDJ files.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const W = 720, H = 1280;
const STORE_KEY = 'vire.vlog.v1';

const outCanvas = document.getElementById('outCanvas');
const outCtx = outCanvas.getContext('2d');
const statusDot = document.getElementById('statusDot');
const statusTxt = document.getElementById('statusTxt');
const toastEl = document.getElementById('toast');
const startGate = document.getElementById('startGate');
const startStatus = document.getElementById('startStatus');
const startTitle = document.getElementById('startTitle');
const visorTitle = document.getElementById('visorTitle');
const startPitch = document.getElementById('startPitch');
const vStartPitch = document.getElementById('vStartPitch');
const pitchSlider = document.getElementById('pitchSlider');
const vPitch = document.getElementById('vPitch');
const monOffBtn = document.getElementById('monOff');
const monOnBtn = document.getElementById('monOn');
const opacitySide = document.getElementById('opacitySide');
const opacitySlider = document.getElementById('opacitySlider');
const opacityVal = document.getElementById('opacityVal');
const vOp = document.getElementById('vOp');
const scaleSlider = document.getElementById('scaleSlider');
const vScale = document.getElementById('vScale');
const offYSlider = document.getElementById('offYSlider');
const vOffY = document.getElementById('vOffY');
const drawer = document.getElementById('drawer');
const btnRec = document.getElementById('btnRec');
const btnFlip = document.getElementById('btnFlip');
const btnFill = document.getElementById('btnFill');
const btnSetup = document.getElementById('btnSetup');
const sideOpacity = document.getElementById('sideOpacity');
const modeAutoBtn = document.getElementById('modeAuto');
const modeManualBtn = document.getElementById('modeManual');
const glassesOnBtn = document.getElementById('glassesOn');
const glassesOffBtn = document.getElementById('glassesOff');

let toastT = 0;
function toast(msg, ms = 2400) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
}

// Saved state
const S = Object.assign({
  title: 'GEN X DJs · 33 1/3 · LIVE VLOG',
  pitch: 0,
  monitor: false,
  opacity: 100,
  trackMode: 'auto',   // 'auto' (6DOF MediaPipe) | 'manual' (locked for Quest 3)
  glasses: true,
  scale: 1.0,
  offX: 0,
  offY: 0,
  fillLight: false,
}, (() => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; } })());

function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch {}
}

function fmtPitch(st) {
  const n = Number(st) || 0;
  if (Math.abs(n) < 0.05) return '0.0 st (Natural)';
  return (n > 0 ? '+' : '') + n.toFixed(1) + ' st';
}

// Sync initial UI from saved state
startTitle.value = S.title;
visorTitle.value = S.title;
startPitch.value = String(S.pitch);
pitchSlider.value = String(S.pitch);
vStartPitch.textContent = fmtPitch(S.pitch);
vPitch.textContent = fmtPitch(S.pitch);
opacitySide.value = String(S.opacity);
opacitySlider.value = String(S.opacity);
scaleSlider.value = String(S.scale);
offYSlider.value = String(S.offY);
if (S.fillLight) { document.body.classList.add('fill-light'); btnFill.classList.add('active'); }

// ---- Three.js transparent 3D overlay renderer ----
const glCanvas = document.createElement('canvas');
glCanvas.width = W; glCanvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setSize(W, H, false);
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(42, W / H, 0.05, 20);
camera.position.set(0, 0, 1.35);

// Moody club-friendly 3-point lighting (subtle cyan rim + warm amber key)
const hemi = new THREE.HemisphereLight(0xd8ecff, 0x201824, 0.75);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.15);
keyLight.position.set(0.6, 0.9, 1.4);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
rimLight.position.set(-1.1, 0.5, -0.8);
scene.add(rimLight);

// Root rig driven by 6DOF tracking + manual drag/pinch offsets
const headRig = new THREE.Group();
scene.add(headRig);
const avatarPivot = new THREE.Group();
headRig.add(avatarPivot);
const glassesPivot = new THREE.Group();
headRig.add(glassesPivot);

// ---- Live phosphor-green VR visor HUD (256x64 CanvasTexture, matches eyewear.js) ----
const hudCanvas = document.createElement('canvas');
hudCanvas.width = 256; hudCanvas.height = 64;
const hudCtx = hudCanvas.getContext('2d');
const hudTex = new THREE.CanvasTexture(hudCanvas);
hudTex.colorSpace = THREE.SRGBColorSpace;
hudTex.flipY = false;
hudTex.minFilter = THREE.LinearFilter;
hudTex.magFilter = THREE.LinearFilter;
hudTex.generateMipmaps = false;
const hudMat = new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, opacity: 0.96, depthWrite: false, toneMapped: false });

let hudScroll = 0, hudT = 0, hudAcc = 1;
function stepVisorHud(dt) {
  hudT += dt; hudAcc += dt;
  if (hudAcc < 0.05) return;
  const stepDt = hudAcc; hudAcc = 0;
  const g = hudCtx, cw = 256, ch = 64;
  g.clearRect(0, 0, cw, ch);
  g.fillStyle = 'rgba(2, 16, 8, 0.86)';
  g.fillRect(0, 0, cw, ch);

  const label = (S.title || 'CYBERDIRRO · LIVE VLOG').trim().toUpperCase();
  g.save();
  g.fillStyle = 'rgba(72, 245, 122, 0.94)';
  g.shadowColor = 'rgba(32, 235, 92, 0.8)';
  g.shadowBlur = 4;
  g.textBaseline = 'middle';
  g.font = '700 22px "Courier New", Consolas, monospace';
  const full = label + '   •   ';
  const fw = Math.max(40, g.measureText(full).width);
  hudScroll = (hudScroll + stepDt * 38) % fw;
  g.textAlign = 'left';
  for (let x = -hudScroll; x < cw + fw; x += fw) g.fillText(full, x, 24);

  g.shadowBlur = 1;
  g.fillStyle = 'rgba(68, 240, 118, 0.28)';
  g.fillRect(6, 40, cw - 12, 1);

  g.fillStyle = 'rgba(60, 232, 110, 0.85)';
  g.shadowBlur = 3;
  g.font = '700 15px "Courier New", Consolas, monospace';
  const recStr = recording ? (Math.floor(hudT * 2) % 2 === 0 ? '● REC ' + recElapsed() : '  REC ' + recElapsed()) : 'CYBERDIRRO VLOG';
  g.fillText(recStr, 8, 53);
  g.textAlign = 'right';
  g.fillText('33 1/3', cw - 8, 53);
  g.restore();
  hudTex.needsUpdate = true;
}

// ---- Load CYBERDIRRO PLATE + VR GLASSES ----
const loader = new GLTFLoader();
if (MeshoptDecoder) loader.setMeshoptDecoder(MeshoptDecoder);

const avatarMeshes = [];
const avatarMats = [];
const morphTargets = [];   // [{ mesh, dict }]
let vrGlassesRoot = null;

async function loadModels() {
  // 1. Load CYBERDIRRO PLATE
  const avGltf = await loader.loadAsync('../models/avatar/cyberdirro_plate.glb');
  const root = avGltf.scene;
  root.updateMatrixWorld(true);

  // Locate head / eyes midpoint to center head pivot at (0,0,0)
  let headBone = null, leftEye = null, rightEye = null;
  root.traverse(o => {
    if (o.isBone) {
      const n = o.name.toLowerCase();
      if (!headBone && (n === 'head' || n.endsWith('head'))) headBone = o;
      if (!leftEye && /lefteye|eye_l/.test(n)) leftEye = o;
      if (!rightEye && /righteye|eye_r/.test(n)) rightEye = o;
    }
    if (o.isMesh) {
      o.frustumCulled = false;
      avatarMeshes.push(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        m.userData._baseTrans = !!m.transparent;
        m.userData._baseOp = m.opacity != null ? m.opacity : 1;
        avatarMats.push(m);
      }
      if (o.morphTargetDictionary && o.morphTargetInfluences) {
        const lowerDict = {};
        for (const [k, idx] of Object.entries(o.morphTargetDictionary)) lowerDict[k.toLowerCase()] = idx;
        morphTargets.push({ mesh: o, dict: lowerDict });
      }
    }
  });

  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const eyePos = new THREE.Vector3(center.x, box.max.y - size.y * 0.28, center.z);
  if (leftEye && rightEye) {
    const lp = new THREE.Vector3(), rp = new THREE.Vector3();
    leftEye.getWorldPosition(lp); rightEye.getWorldPosition(rp);
    eyePos.copy(lp).add(rp).multiplyScalar(0.5);
  } else if (headBone) {
    headBone.getWorldPosition(eyePos);
    eyePos.y += 0.055;
  }

  // Place avatar so its eye midpoint sits right at (0, 0, 0) in avatarPivot
  root.position.sub(eyePos);
  avatarPivot.add(root);

  // 2. Load VR GLASSES GLB and mount at the exact cyberdirro_plate eye offset (#900: fwd +0.021, up +0.002)
  const glGltf = await loader.loadAsync('../models/props/vr_glasses.glb');
  vrGlassesRoot = glGltf.scene;
  vrGlassesRoot.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (/temples_rear/i.test(o.name)) o.visible = false;
    if (/visor_hud/i.test(o.name) || (o.material && /visor_hud/i.test(o.material.name || ''))) {
      o.material = hudMat;
      o.renderOrder = 2;
      return;
    }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const mt of mats) {
      if (!mt) continue;
      const mn = (mt.name || '').toLowerCase();
      if (mn.includes('visor_glossy') && 'envMapIntensity' in mt) mt.envMapIntensity = 1.3;
    }
  });
  vrGlassesRoot.position.set(0, 0.002, 0.021);
  glassesPivot.add(vrGlassesRoot);

  applyVisualSettings();
}

function applyVisualSettings() {
  const op = S.opacity / 100;
  opacityVal.textContent = S.opacity + '%';
  vOp.textContent = S.opacity + '%';
  vScale.textContent = S.scale.toFixed(2) + '×';
  vOffY.textContent = (S.offY >= 0 ? '+' : '') + S.offY.toFixed(2);

  // Fade avatar cleanly 100% -> 0% while keeping VR Glasses 100% opaque
  const showAv = op > 0.01;
  avatarPivot.visible = showAv;
  for (const m of avatarMats) {
    const eff = m.userData._baseOp * op;
    m.transparent = op < 0.99 || m.userData._baseTrans;
    m.opacity = eff;
    m.depthWrite = op > 0.5;
    m.needsUpdate = true;
  }

  // At 0% avatar opacity, force VR glasses visible so the user always sees the visor overlay
  glassesPivot.visible = S.glasses || !showAv;
  modeAutoBtn.classList.toggle('active', S.trackMode === 'auto');
  modeManualBtn.classList.toggle('active', S.trackMode === 'manual');
  glassesOnBtn.classList.toggle('active', S.glasses);
  glassesOffBtn.classList.toggle('active', !S.glasses);
}

// ---- Camera + Mic + Audio Fallback Lip-Sync ----
const camVideo = Object.assign(document.createElement('video'), { muted: true, playsInline: true, autoplay: true });
let facing = 'user';   // 'user' (selfie) | 'environment' (rear B-roll)
let videoStream = null;
let micStream = null;
let audioCtx = null, analyser = null, micBuf = null, micRms = 0;
let pitchNode = null, recAudioDest = null, monGain = null;
let flipping = false;

function syncVoiceAudio() {
  vStartPitch.textContent = fmtPitch(S.pitch);
  vPitch.textContent = fmtPitch(S.pitch);
  if (pitchNode) {
    const p = pitchNode.parameters.get('semitones');
    if (p) p.setValueAtTime(Number(S.pitch) || 0, audioCtx.currentTime);
  }
  if (monGain) monGain.gain.setValueAtTime(S.monitor ? 0.9 : 0.0, audioCtx.currentTime);
  monOffBtn.classList.toggle('active', !S.monitor);
  monOnBtn.classList.toggle('active', S.monitor);
}

async function startMic() {
  if (micStream && micStream.getAudioTracks().some(t => t.readyState === 'live')) return;
  micStream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: false
  });
  audioCtx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const src = audioCtx.createMediaStreamSource(micStream);
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  micBuf = new Uint8Array(analyser.fftSize);
  src.connect(analyser);

  recAudioDest = audioCtx.createMediaStreamDestination();
  monGain = audioCtx.createGain();
  monGain.gain.value = 0;
  monGain.connect(audioCtx.destination);

  try {
    await audioCtx.audioWorklet.addModule('./pitch-worklet.js');
    pitchNode = new AudioWorkletNode(audioCtx, 'vlog-pitch', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
    src.connect(pitchNode);
    pitchNode.connect(recAudioDest);
    pitchNode.connect(monGain);
  } catch (e) {
    console.warn('Pitch worklet unavailable, recording dry mic:', e);
    src.connect(recAudioDest);
    src.connect(monGain);
  }
  syncVoiceAudio();
}

function readMicRms() {
  if (!analyser || !micBuf) return 0;
  analyser.getByteTimeDomainData(micBuf);
  let sum = 0;
  for (let i = 0; i < micBuf.length; i++) { const v = (micBuf[i] - 128) / 128; sum += v * v; }
  const rms = Math.sqrt(sum / micBuf.length);
  micRms = micRms * 0.65 + Math.min(1, rms * 5.5) * 0.35;
  return micRms;
}

async function openCamera(mode) {
  facing = mode;
  if (videoStream) { videoStream.getTracks().forEach(t => t.stop()); videoStream = null; }
  videoStream = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
    audio: false
  });
  camVideo.srcObject = videoStream;
  await camVideo.play();
  sideOpacity.style.display = (facing === 'user') ? 'flex' : 'none';
}

btnFlip.onclick = async () => {
  if (flipping) return;
  flipping = true;
  const next = facing === 'user' ? 'environment' : 'user';
  toast(next === 'environment' ? 'Rear Camera (voice only)' : 'Selfie + CYBERDIRRO');
  try { await openCamera(next); }
  catch (e) { toast('Camera flip failed: ' + e.message, 3000); }
  finally { flipping = false; }
};

// ---- MediaPipe FaceLandmarker (6DOF + 52 ARKit Blendshapes) ----
let faceLandmarker = null;
let mpReady = false;
let lastVideoT = -1;
let faceLocked = false;
let lastFaceMs = 0;

const smoothPos = new THREE.Vector3(0, 0, 0);
const smoothQuat = new THREE.Quaternion();
let smoothScale = 1.0;
const _m4 = new THREE.Matrix4(), _pos = new THREE.Vector3(), _q = new THREE.Quaternion(), _sc = new THREE.Vector3(), _eul = new THREE.Euler();
const smoothMorphs = {};

async function initFaceTracker() {
  try {
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14');
    const fileset = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    faceLandmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
        delegate: 'GPU'
      },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
      outputFacialTransformationMatrixes: true,
    });
    mpReady = true;
    setStatus('6DOF READY', 'ok');
  } catch (e) {
    console.warn('MediaPipe unavailable, using Mic Lip-Sync + Manual Lock:', e);
    setStatus('MIC LIP-SYNC', 'warn');
    toast('Face tracker offline — using Mic Lip-Sync + drag/pinch', 3200);
  }
}

function setStatus(txt, kind = 'ok') {
  statusTxt.textContent = txt;
  statusDot.className = 'dot' + (kind === 'rec' ? ' rec' : kind === 'warn' ? ' warn' : '');
}

function setMorph(name, val) {
  const key = name.toLowerCase();
  const prev = smoothMorphs[key] || 0;
  const v = prev + (val - prev) * 0.45;
  smoothMorphs[key] = v;
  for (const mt of morphTargets) {
    const idx = mt.dict[key];
    if (idx !== undefined) mt.mesh.morphTargetInfluences[idx] = v;
  }
}

function stepTracking(now, dt) {
  const rms = readMicRms();
  const wantTrack = (facing === 'user' && S.trackMode === 'auto' && mpReady && faceLandmarker && camVideo.readyState >= 2 && !flipping);

  if (wantTrack && camVideo.currentTime !== lastVideoT) {
    lastVideoT = camVideo.currentTime;
    try {
      const res = faceLandmarker.detectForVideo(camVideo, now);
      if (res && res.faceLandmarks && res.faceLandmarks.length > 0) {
        faceLocked = true;
        lastFaceMs = now;

        // 1. 6DOF Rotation from MediaPipe facialTransformationMatrix (mirrored for selfie!)
        if (res.facialTransformationMatrixes && res.facialTransformationMatrixes.length > 0) {
          _m4.fromArray(res.facialTransformationMatrixes[0].data);
          _m4.decompose(_pos, _q, _sc);
          _eul.setFromQuaternion(_q, 'YXZ');
          // Selfie video is horizontally mirrored: invert yaw & roll so avatar turns with your mirror reflection
          _q.setFromEuler(_eul.set(_eul.x, -_eul.y, -_eul.z, 'YXZ'));
          smoothQuat.slerp(_q, Math.min(1, dt * 16));
        }

        // 2. 2D Face Position + Depth Scale from eye midpoint & inter-ocular distance
        const lm = res.faceLandmarks[0];
        const le = lm[33], re = lm[263], nose = lm[168];
        if (le && re && nose) {
          const vw = camVideo.videoWidth || 1280, vh = camVideo.videoHeight || 720;
          // Map video crop (cover into 720x1280) to normalized canvas coords
          const srcAsp = vw / vh, dstAsp = W / H;
          let nx = 1.0 - nose.x;   // mirrored horizontally
          let ny = nose.y;
          if (srcAsp > dstAsp) {
            const k = srcAsp / dstAsp;
            nx = (nx - 0.5) * k + 0.5;
          } else {
            const k = dstAsp / srcAsp;
            ny = (ny - 0.5) * k + 0.5;
          }
          // Project to Three.js world plane at z = 0 (camera at z = 1.35, fov = 42°)
          const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
          const halfW = halfH * (W / H);
          const tx = (nx - 0.5) * 2 * halfW;
          const ty = -(ny - 0.5) * 2 * halfH;
          const kPos = Math.min(1, dt * 14);
          smoothPos.x += (tx - smoothPos.x) * kPos;
          smoothPos.y += (ty - smoothPos.y) * kPos;

          // Inter-ocular width scales the avatar/glasses naturally as you move closer/farther
          const eyeDist = Math.hypot((le.x - re.x) * (srcAsp > dstAsp ? srcAsp / dstAsp : 1), (le.y - re.y));
          const targetSc = THREE.MathUtils.clamp(eyeDist * 5.2, 0.55, 2.1);
          smoothScale += (targetSc - smoothScale) * Math.min(1, dt * 10);
        }

        // 3. Full 52 ARKit Blendshapes -> CYBERDIRRO PLATE morph targets
        if (res.faceBlendshapes && res.faceBlendshapes.length > 0) {
          for (const cat of res.faceBlendshapes[0].categories) {
            setMorph(cat.categoryName, cat.score);
          }
        }
      } else if (now - lastFaceMs > 600) {
        faceLocked = false;
      }
    } catch {}
  }

  // Graceful fallback (dark club strobe / Manual Lock / Quest 3 on face):
  // hold last smooth pose (or center in manual mode) and drive mouth from mic RMS!
  if (S.trackMode === 'manual') {
    smoothPos.lerp(_pos.set(0, 0, 0), Math.min(1, dt * 8));
    smoothQuat.slerp(_q.identity(), Math.min(1, dt * 8));
    smoothScale += (1.0 - smoothScale) * Math.min(1, dt * 8);
    setMorph('jawOpen', rms * 0.85);
    setMorph('mouthOpen', rms * 0.85);
  } else if (!faceLocked) {
    setMorph('jawOpen', rms * 0.85);
    setMorph('mouthOpen', rms * 0.85);
  }

  headRig.position.set(smoothPos.x + S.offX, smoothPos.y + S.offY, 0);
  headRig.quaternion.copy(smoothQuat);
  const sc = smoothScale * S.scale * 1.15;
  headRig.scale.setScalar(sc);

  if (!recording) {
    if (facing === 'environment') setStatus('REAR CAM', 'ok');
    else if (S.trackMode === 'manual') setStatus('MANUAL + MIC', 'ok');
    else if (faceLocked) setStatus('6DOF LOCKED', 'ok');
    else setStatus(mpReady ? 'SEARCHING FACE…' : 'MIC LIP-SYNC', 'warn');
  } else {
    setStatus('REC ' + recElapsed(), 'rec');
  }
}

// ---- 1-Finger Drag + 2-Finger Pinch-to-Scale ----
const pointers = new Map();
let pinchDist0 = 0, pinchScale0 = 1, dragX0 = 0, dragY0 = 0, offX0 = 0, offY0 = 0;

outCanvas.addEventListener('pointerdown', e => {
  if (drawer.classList.contains('open')) return;
  outCanvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    dragX0 = e.clientX; dragY0 = e.clientY; offX0 = S.offX; offY0 = S.offY;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchDist0 = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    pinchScale0 = S.scale;
  }
});
outCanvas.addEventListener('pointermove', e => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) {
    const rect = outCanvas.getBoundingClientRect();
    const dx = (e.clientX - dragX0) / Math.max(1, rect.width);
    const dy = (e.clientY - dragY0) / Math.max(1, rect.height);
    S.offX = THREE.MathUtils.clamp(offX0 + dx * 0.9, -0.5, 0.5);
    S.offY = THREE.MathUtils.clamp(offY0 - dy * 1.2, -0.6, 0.6);
    offYSlider.value = S.offY.toFixed(2);
    applyVisualSettings();
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    S.scale = THREE.MathUtils.clamp(pinchScale0 * (d / pinchDist0), 0.45, 2.2);
    scaleSlider.value = S.scale.toFixed(2);
    applyVisualSettings();
  }
});
const endPtr = e => { if (pointers.delete(e.pointerId)) saveState(); };
outCanvas.addEventListener('pointerup', endPtr);
outCanvas.addEventListener('pointercancel', endPtr);

// ---- Direct-to-Phone-Storage MediaRecorder ----
let recording = false, recorder = null, recChunks = [], recStartT = 0;

function recElapsed() {
  const s = Math.floor((performance.now() - recStartT) / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function pickMime() {
  for (const m of [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ]) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return '';
}

function toggleRec() {
  if (recording) {
    recording = false;
    btnRec.classList.remove('recording');
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    return;
  }
  try {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    const mime = pickMime();
    const tracks = [...outCanvas.captureStream(30).getVideoTracks()];
    const aStream = recAudioDest ? recAudioDest.stream : micStream;
    if (aStream) tracks.push(...aStream.getAudioTracks());
    const stream = new MediaStream(tracks);
    recChunks = [];
    recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 128_000 } : { videoBitsPerSecond: 6_000_000 });
    recorder.ondataavailable = e => { if (e.data && e.data.size > 0) recChunks.push(e.data); };
    recorder.onstop = () => {
      const ext = (mime && mime.includes('mp4')) ? 'mp4' : 'webm';
      const blob = new Blob(recChunks, { type: mime || 'video/webm' });
      const d = new Date(), p = n => String(n).padStart(2, '0');
      const fname = `cyberdirro_vlog_${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.${ext}`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = fname; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast(`Saved ${fname} (${(blob.size / 1e6).toFixed(1)} MB) to Downloads`, 4000);
    };
    recorder.start(500);
    recStartT = performance.now();
    recording = true;
    btnRec.classList.add('recording');
    drawer.classList.remove('open');
    toast('● Recording started', 1500);
  } catch (e) {
    toast('Recording error: ' + e.message, 4000);
  }
}
btnRec.onclick = toggleRec;

// ---- Main Composite Render Loop ----
let prevT = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - prevT) / 1000);
  prevT = now;

  // 1. Draw live camera feed (cover-cropped to 720x1280; mirrored in selfie mode)
  // During ~0.5s camera flip, hold last frame cleanly instead of flashing black
  if (!flipping && camVideo.readyState >= 2 && camVideo.videoWidth) {
    const vw = camVideo.videoWidth, vh = camVideo.videoHeight;
    const k = Math.max(W / vw, H / vh), dw = vw * k, dh = vh * k;
    outCtx.save();
    if (facing === 'user') { outCtx.translate(W, 0); outCtx.scale(-1, 1); }
    outCtx.drawImage(camVideo, (W - dw) / 2, (H - dh) / 2, dw, dh);
    outCtx.restore();
  }

  // 2. In selfie mode only: track face, update visor HUD, render CYBERDIRRO PLATE + VR glasses over feed
  if (facing === 'user') {
    stepVisorHud(dt);
    stepTracking(now, dt);
    renderer.render(scene, camera);
    outCtx.drawImage(glCanvas, 0, 0, W, H);
  } else {
    readMicRms();
    if (!recording) setStatus('REAR CAM', 'ok');
    else setStatus('REC ' + recElapsed(), 'rec');
  }
}

// ---- UI Wiring ----
function setTitle(val) { S.title = val; startTitle.value = val; visorTitle.value = val; saveState(); }
startTitle.oninput = () => setTitle(startTitle.value);
visorTitle.oninput = () => setTitle(visorTitle.value);

function setPitchVal(val) {
  S.pitch = Number(val) || 0;
  startPitch.value = String(S.pitch);
  pitchSlider.value = String(S.pitch);
  syncVoiceAudio(); saveState();
}
startPitch.oninput = () => setPitchVal(startPitch.value);
pitchSlider.oninput = () => setPitchVal(pitchSlider.value);
monOffBtn.onclick = () => { S.monitor = false; syncVoiceAudio(); saveState(); };
monOnBtn.onclick = () => { S.monitor = true; syncVoiceAudio(); saveState(); toast('Monitor ON — use headphones to avoid feedback', 2600); };

function setOpacity(v) {
  S.opacity = Number(v);
  opacitySide.value = String(S.opacity);
  opacitySlider.value = String(S.opacity);
  applyVisualSettings(); saveState();
}
opacitySide.oninput = () => setOpacity(opacitySide.value);
opacitySlider.oninput = () => setOpacity(opacitySlider.value);

scaleSlider.oninput = () => { S.scale = Number(scaleSlider.value); applyVisualSettings(); saveState(); };
offYSlider.oninput = () => { S.offY = Number(offYSlider.value); applyVisualSettings(); saveState(); };
modeAutoBtn.onclick = () => { S.trackMode = 'auto'; applyVisualSettings(); saveState(); toast('6DOF Face Track ON'); };
modeManualBtn.onclick = () => { S.trackMode = 'manual'; applyVisualSettings(); saveState(); toast('Manual Lock + Mic Lip-Sync (Quest mode)'); };
glassesOnBtn.onclick = () => { S.glasses = true; applyVisualSettings(); saveState(); };
glassesOffBtn.onclick = () => { S.glasses = false; applyVisualSettings(); saveState(); };

btnFill.onclick = () => {
  S.fillLight = !S.fillLight;
  document.body.classList.toggle('fill-light', S.fillLight);
  btnFill.classList.toggle('active', S.fillLight);
  saveState();
  toast(S.fillLight ? 'Screen Fill Light ON' : 'Screen Fill Light OFF', 1400);
};
btnSetup.onclick = () => drawer.classList.toggle('open');
document.getElementById('btnCloseDrawer').onclick = () => drawer.classList.remove('open');
document.getElementById('btnResetPose').onclick = () => {
  S.scale = 1.0; S.offX = 0; S.offY = 0;
  scaleSlider.value = '1.00'; offYSlider.value = '0';
  applyVisualSettings(); saveState();
  toast('Position & scale reset');
};

document.getElementById('btnStart').onclick = async () => {
  const btn = document.getElementById('btnStart');
  btn.disabled = true;
  startStatus.textContent = 'Opening selfie camera & mic…';
  try {
    await startMic();
    await openCamera('user');
    startStatus.textContent = 'Loading CYBERDIRRO PLATE & VR Glasses…';
    await loadModels();
    startGate.style.display = 'none';
    requestAnimationFrame(loop);
    initFaceTracker();   // load MediaPipe asynchronously so viewfinder is live immediately!
  } catch (e) {
    btn.disabled = false;
    startStatus.textContent = 'Error: ' + (e.message || e);
  }
};
