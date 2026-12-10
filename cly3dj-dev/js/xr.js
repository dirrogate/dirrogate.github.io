// XR input: controllers and tracked hands.
//
// Direct interaction only (CLAUDE.md #29): no rays. A DJ touches the gear.
//  * Hand pinch, or controller trigger/grip, close to a control grabs it.
//  * An index fingertip (or the controller tip) pokes buttons and the crate screen.
//  * A fingertip resting on the vinyl holds it; moving it scratches.
import * as THREE from 'three';
import { applyNeon } from './neonenv.js';   // #355
import { XRControllerModelFactory } from '../vendor/three/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from '../vendor/three/webxr/XRHandModelFactory.js';
import { createControllerHand, driveGloveHand, gloveCap, gloveHide, chromePads, gloveTips, setControllerGhost, POSE as CTL_POSE } from './ctlhands.js';   // #276, #291
const LIFT_OUT = 0.05;
// #260 the record on a deck: 12" or 7" sizes (lift zone just past a 45's label, 1.2 cm)
let REC12 = null; const RD = d => (d.record && d.record.dims) || REC12; const LO = D => (D.SIZE === 7 ? 0.012 : LIFT_OUT);   // #136: record lift-off zone reaches this far past the label edge (m)

const REACH = 0.04;        // metres, direct-grab radius for knobs/faders (#293: 3 -> 4 cm, the ball is 13.5 mm now)
const ARM_REACH = 0.05;
const PINCH_ON = 0.018, PINCH_OFF = 0.032;
const PLATTER_R = 0.166;
const PITCH_STEP = 0.0001;   // #270 (owner): 0.01 % per thumbstick flick (was 0.05 %)

// #378 the turntables turn in 45 degree steps. g.snap is the step the deck is on; a twist of more than 30 degrees (22.5 plus a 7.5 degree detent) moves it to the next
// step, with a buzz, so it ratchets instead of wobbling at the halfway point. battle mode (both decks turned 90) is then two clean clicks.
const SNAP_STEP = Math.PI / 4, SNAP_HOLD = 0.52;
function snapStep(g, raw, onStep) {
  const two = Math.PI * 2, wrapTo = a => a - two * Math.round(a / two);
  if (g.snap === undefined) { g.snap = Math.round(raw / SNAP_STEP) * SNAP_STEP; return g.snap; }
  if (Math.abs(wrapTo(raw - g.snap)) > SNAP_HOLD) { const n = Math.round(raw / SNAP_STEP) * SNAP_STEP; if (Math.abs(n - g.snap) > 1e-6) { g.snap = n; onStep && onStep(); } }
  return g.snap;
}
// #385 (owner) the 45 degree ratchet was clunky. The deck now follows the twist freely; within 6 degrees of a 45 it is pulled in (exact inside 2 degrees,
// eased between, no jump), with one light tick when it settles. No per-step buzz, no holding at the halfway point.
const DET_DZ = 0.035, DET_MAG = 0.105;
function softSnap(g, raw, onDetent) {
  const n = Math.round(raw / SNAP_STEP) * SNAP_STEP, d = raw - n, a = Math.abs(d);
  let out = raw;
  if (a < DET_DZ) out = n; else if (a < DET_MAG) { const u = (a - DET_DZ) / (DET_MAG - DET_DZ); out = n + Math.sign(d) * DET_MAG * u * u; }
  if (a < DET_DZ) { if (!g.det) { g.det = true; onDetent && onDetent(); } } else if (a > DET_MAG) g.det = false;
  return out;
}
// #998 (owner): a GoPro grabbed by the handle sits in the palm (gripOff) but keeps the heading it was left at:
// the palm pose is turned about world Y, round the GoPro's own origin, so its lens points the same way as before.
const _kyF = new THREE.Vector3(), _kyG = new THREE.Vector3(), _kyM = new THREE.Matrix4(), _kyR = new THREE.Matrix4(), _kyP = new THREE.Vector3(), _kyQ = new THREE.Quaternion(), _kyS = new THREE.Vector3();
function keepYaw(anchorM, off, obj) {
  const W = _kyM.multiplyMatrices(anchorM, off);
  _kyF.set(0, 0, -1).applyQuaternion(obj.getWorldQuaternion(_kyQ));
  W.decompose(_kyP, _kyQ, _kyS); _kyG.set(0, 0, -1).applyQuaternion(_kyQ);
  if (Math.hypot(_kyF.x, _kyF.z) < 0.2 || Math.hypot(_kyG.x, _kyG.z) < 0.2) return off;   // lens straight up / down: no heading to keep
  const d = Math.atan2(-_kyF.x, -_kyF.z) - Math.atan2(-_kyG.x, -_kyG.z);
  _kyR.makeRotationY(d); _kyQ.premultiply(new THREE.Quaternion().setFromRotationMatrix(_kyR));
  W.compose(_kyP, _kyQ, _kyS);
  return new THREE.Matrix4().copy(anchorM).invert().multiply(W);
}
export function setupXR(ctx) {
  REC12 = ctx.REC;   // #260
  const { renderer, scene } = ctx;
  // #215 controller and hand models ship with the app (vendor/webxr-input-profiles), so nothing is fetched from
  // cdn.jsdelivr.net: works offline and can't break if the CDN changes. Quest 3/3S, Quest Pro, Quest 2 + hands.
  const PROF = new URL('../vendor/webxr-input-profiles', import.meta.url).href;   // no trailing slash: motion-controllers adds '/'
  const cmf = new XRControllerModelFactory().setPath(PROF);
  const hmf = new XRHandModelFactory().setPath(PROF + '/generic-hand/');

  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
  const tipGeo = new THREE.SphereGeometry(0.0078175, 12, 8);   // #868 (owner) +2 mm larger diameter (13.6 -> 15.6 mm); was #630 0.0068175
  // #140 (owner): the blue tip ball sits at the front centre of the controller's own model (the fixed grip-space
  // point was off to one side on Quest 3 Touch Plus). Measured once from the loaded model: the front-most 2.5 cm of
  // its vertices give the centre (x, y); the ball's centre sits 2 mm inside the front face. Fallback until the model loads.
  const TIP_DEFAULT = new THREE.Vector3(0, -0.01, -0.055);
  function measureTip(grip) {
    const inv = new THREE.Matrix4().copy(grip.matrixWorld).invert(), v = new THREE.Vector3(), pts = [];
    grip.traverse(o => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      o.updateMatrixWorld(); const P = o.geometry.attributes.position, M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      for (let i = 0; i < P.count; i += Math.max(1, Math.floor(P.count / 4000))) pts.push(v.fromBufferAttribute(P, i).applyMatrix4(M).clone());
    });
    if (pts.length < 50) return null;   // model not loaded yet
    let minZ = Infinity; for (const p of pts) minZ = Math.min(minZ, p.z);
    if (minZ < -0.2 || minZ > 0) return null;
    let x = 0, y = 0, n = 0; for (const p of pts) if (p.z < minZ + 0.025) { x += p.x; y += p.y; n++; }
    return n ? new THREE.Vector3(x / n, y / n, minZ + 0.002) : null;
  }

  const inputs = [0, 1].map(i => {
    const ray = renderer.xr.getController(i);
    const grip = renderer.xr.getControllerGrip(i);
    const hand = renderer.xr.getHand(i);
    scene.add(ray, grip, hand);
    try { grip.add(cmf.createControllerModel(grip)); } catch (e) { console.warn(e); }
    let handModel = null;
    try { handModel = hmf.createHandModel(hand, 'mesh'); hand.add(handModel); } catch (e) { console.warn(e); }
    // #323 (owner: hands sometimes drawn mangled but working): three's hand model loads its mesh ONCE, for whichever
    // hand first connects in this slot; when the slot later carries the other hand (Quest swaps them), a left mesh
    // was driven by right-hand joints. Rebuild it when the handedness changes.
    hand.addEventListener('connected', e => {
      const src = e.data, st = inputs && inputs[i]; if (!src || !src.hand || !st || !st.handModel) return;
      const was = st.handModel.xrInputSource && st.handModel.xrInputSource.handedness;
      if (!was || was === src.handedness) return;
      hand.remove(st.handModel);
      try { st.handModel = hmf.createHandModel(hand, 'mesh'); hand.add(st.handModel); st.handMatFor = null; hand.dispatchEvent({ type: 'connected', data: src }); } catch (err) { console.warn(err); }
    });
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0x7cc4ff, transparent: true, opacity: 0.7, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    line.visible = false; // no pointing rays
    // #140 (owner): a solid, depth-tested ball, so it reads as a nub on the controller's nose (it used to be drawn
    // over the model and looked like a dot floating off to one side). Hands keep the same ball at the fingertip.
    const tipDot = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xd2d6dc, transparent: true, opacity: 0.225, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));   // #295 light grey, 25 % more see-through   // #279 semi-transparent; #282 40 % more (0.5 -> 0.3)
    tipDot.visible = false; scene.add(tipDot);
    const hitDot = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    hitDot.visible = false; scene.add(hitDot);
    const anchor = new THREE.Object3D(); scene.add(anchor); // follows the pinch/grip; held records attach here
    const st = {
      i, ray, grip, hand, handModel, handMatFor: null, line, tipDot, hitDot, anchor, source: null, isHand: false, connected: false,
      pointer: { mouse: false, ray: new THREE.Ray(), space: ray, drag: null },
      rayActive: false, direct: null, pinching: false, squeezing: false,
      tip: new THREE.Vector3(), pinchPt: new THREE.Vector3(), poke: new Map(), scratch: null, scrollT: 0,
    };
    ray.addEventListener('connected', e => { st.source = e.data; st.isHand = !!e.data.hand; st.connected = true; st.tipLocal = null; });
    ray.addEventListener('disconnected', () => { release(st); st.connected = false; if (st.occS) st.occS.visible = st.occC.visible = false; line.visible = false; tipDot.visible = false; hitDot.visible = false; });
    // controllers: trigger or grip grabs whatever is at the tip. Hands: pinches are detected from joints.
    // the crate LCD's mic button is checked first, inside the select event itself: focusing the search
    // field needs a user gesture for the Meta system keyboard (with voice dictation) to appear (#73)
    // #104 (owner): on the turntables (tonearm, power dial, platter, record) only the TRIGGER acts; the grip
    // (middle finger) still grabs and moves everything else. A grab ends only when its own button is let go.
    const down = btn => {
      st.held = st.held || {}; st.held[btn] = true;   // #291 button state as the events see it (the gamepad snapshot can lag a frame)
      if (btn === 'trigger' && !st.isHand && ctx.vjdude && ctx.vjdude.rayPress) { syncRay(st); if (ctx.vjdude.rayPress(st.pointer.ray)) { buzz(st, 0.3, 15); return; } }   // #908 trigger aimed at the dude's draft card (laser or plain ray) presses SEND / DROP / the text box
      if (ctx.mprops && ctx.mprops.placer.active(st)) return;   // #479 the right controller is the placement laser: its trigger / grip are read there
      if (btn === 'trigger' && st.sayT0) { st.sayT0 = 0; if (ctx.sayArm) ctx.sayArm(false); }   // #887 grip + trigger = the dude's MIMIC gesture, never SAY
      if (btn === 'trigger' && ctx.calTap && ctx.calTap()) { buzz(st, 0.3, 15); return; }   // #829 RELEASE TIMING calibration: trigger taps with the clicks
      if (ctx.crateMicSelect(st.isHand ? st.pinchPt : st.tip, st.isHand ? 'pinch' : btn)) { buzz(st, 0.4, 20); return; }
      if (!st.isHand) { const hl = ctlTipLocal(st); if (hl) { st.grip.updateMatrixWorld(); st.grip.localToWorld(st.tip.copy(hl)); } }   // #283 / #284 grab from the touch point now, not last frame's
      if (!st.isHand && !st.direct && grabStart(st, st.tip, btn)) st.btn = btn;   // #422 (owner) the #416 grab restored: one fixed touch point
      // #884 SAY: the right GRIP pressed in empty air (nothing grabbed) starts the hold timer
      if (btn === 'grip' && !st.isHand && !st.direct && st.source && st.source.handedness === 'right' && ctx.sayOpen && !(st.held && st.held.trigger)) st.sayT0 = performance.now();
    };
    const up = btn => {
      if (st.held) st.held[btn] = false;
      // #884 held at least HOLD time with nothing grabbed: open the dude's draft here, inside the squeezeend event (a user gesture)
      if (btn === 'grip' && st.sayT0) { const ok = !st.direct && performance.now() - st.sayT0 >= 1000; st.sayT0 = 0; if (ctx.sayArm) ctx.sayArm(false); if (ok && ctx.sayOpen) ctx.sayOpen(); }
      if (!st.isHand && (!st.direct || st.btn === btn)) release(st);
    };
    ray.addEventListener('selectstart', () => down('trigger')); ray.addEventListener('selectend', () => up('trigger'));
    ray.addEventListener('squeezestart', () => down('grip')); ray.addEventListener('squeezeend', () => up('grip'));
    return st;
  });

  // ---------------------------------------------------------------- helpers
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const joint = (st, name) => st.hand.joints && st.hand.joints[name];
  function jointPos(st, name, out) { const j = joint(st, name); if (!j || !j.visible) return null; return j.getWorldPosition(out); }

  // Yaw of an orientation about world up (for turning knobs and rotating furniture).
  function yawOf(q) { const x = v1.set(1, 0, 0).applyQuaternion(q); return Math.atan2(-x.z, x.x); }
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  // #604 a tick when a deck passes square to the mixer (0 / 90 / 180 / 270 degrees relative to it); it never pulls the deck
  const _twQ = new THREE.Quaternion(), _twI = new THREE.Quaternion();
  function alignTick(st, g, obj) {
    const mx = ctx.MOVABLE.mixer; if (!mx || mx === obj) return;
    const rel = wrap(obj.rotation.y - mx.rotation.y), q = Math.PI / 2, d = rel - Math.round(rel / q) * q;
    if (g.alD !== undefined && Math.sign(d) !== Math.sign(g.alD) && Math.abs(d) < 0.05 && Math.abs(g.alD) < 0.05) buzz(st, 0.3, 10);
    g.alD = d;
  }
  function handQuat(st, out) {
    if (st.isHand) { const w = joint(st, 'wrist'); if (w) return w.getWorldQuaternion(out); }
    return st.grip.getWorldQuaternion(out);
  }

  function rayDown(st) {
    const p = st.pointer; syncRay(st);
    st.rayActive = ctx.pointerDown(p) || false;
    if (p.drag == null) st.rayActive = false; // clicks finish immediately
  }
  function rayUp(st) { ctx.pointerUp(st.pointer); st.rayActive = false; }
  function syncRay(st) {
    st.ray.updateMatrixWorld();
    m4.identity().extractRotation(st.ray.matrixWorld);
    st.pointer.ray.origin.setFromMatrixPosition(st.ray.matrixWorld);
    st.pointer.ray.direction.set(0, 0, -1).applyMatrix4(m4).normalize();
  }

  // ---------------------------------------------------------------- direct grabs
  function knobList() {
    const out = [];
    for (const [id, g] of Object.entries(ctx.mixer.userData.controls)) {
      if (ctx.mixVal[id] === undefined) continue;
      out.push({ id, g, kind: id.endsWith('.fader') || id === 'xfader' ? 'slider' : 'knob' });
    }
    for (const d of ctx.decks) out.push({ id: 'pitch', deck: d, g: d.g.userData.pitchCap, kind: 'pitch' });
    return out;
  }
  function headshellDist(d, P) {
    const u = d.g.userData, pg = u.arm.userData.pitch;
    if (u.headPts) {   // GLB deck: distance to the cartridge + finger lift itself, reach 2 cm (CLAUDE.md #62)
      let best = Infinity; pg.updateMatrixWorld();
      for (const q of u.headPts) best = Math.min(best, v2.copy(q).applyMatrix4(pg.matrixWorld).distanceTo(P));
      return best + ARM_REACH - 0.02;
    }
    const s = u.stylusLocal ? u.stylusLocal : v1.set(-0.008, -0.016, ctx.ARM.L - 0.006);
    let best = Infinity;
    for (let k = 0; k <= 7; k++) {
      const w = pg.localToWorld(v2.set(s.x, s.y + 0.008, s.z - k * 0.01));
      best = Math.min(best, w.distanceTo(P));
    }
    return best;
  }
  function stylusWorld(d, out) {
    const u = d.g.userData;
    return u.arm.userData.pitch.localToWorld(u.stylusLocal ? out.copy(u.stylusLocal) : out.set(-0.008, -0.016, ctx.ARM.L - 0.006));
  }

  const W33_XR = 2 * Math.PI * (100 / 3) / 60;   // rad/s at 33 1/3 rpm. #322: SPINDLE_GEAR (1/64 ... 1) is gone, the spindle is a torque now
  // #120: how hard a finger presses on the platter rim (N), for the worklet's friction model. Tracking can't
  // measure force, so: controllers = the analogue trigger (0.35 N at the click point .. 2 N squeezed); fingertip =
  // how far the tracked tip sits inside the platter's edge (0.35 N just touching .. 2 N at 12 mm); pinch = 0.6 N.
  // For scale: ~0.9 N of still finger stalls a Classic (MK2) platter; under ~0.5 N the servo wins it back.
  function rimForce(st, r) { return rimForce0(st, r); }   // #272: friction back to normal (#270/#271 changed it); the nudge is halved in the worklet
  function rimForce0(st, r) {
    if (!st.isHand) {
      const b = st.source && st.source.gamepad && st.source.gamepad.buttons && st.source.gamepad.buttons[0];
      const v = b ? b.value : 0.5;
      return 0.35 + 1.65 * Math.max(0, Math.min(1, (v - 0.25) / 0.75));
    }
    if (st.direct && st.direct.kind === 'scratch') return 0.6;   // pinching the rim
    return 0.35 + 1.65 * Math.max(0, Math.min(1, (PLATTER_R + 0.008 - r) / 0.012));
  }
  function rimR(d, l) { return Math.hypot(l.x - ctx.DECK.spindle.x, l.z - ctx.DECK.spindle.z); }
  // #120: controller feel. Classic motor not driving: a tick per cogging detent (48 per turn) while the hand turns
  // the platter. A held record rubbing on the mat / the motor straining: a soft rumble.
  function deckFeel(st, dt) {
    const s = st.direct && st.direct.kind === 'scratch' ? st.direct.s : st.scratch;
    if (!s || st.isHand || !ctx.deckState) { st.detK = null; return; }
    const f = ctx.deckState(s.deck), S = f.st;
    if (f.model === 'classic' && !f.driving && S.pang != null && Math.abs(S.prate || 0) < 0.3) {
      const k = Math.floor(S.pang * 48 / (2 * Math.PI));
      if (st.detK != null && k !== st.detK) buzz(st, 0.12, 6);
      st.detK = k;
    } else st.detK = null;
    st.rubT = (st.rubT || 0) - dt;
    if (st.rubT <= 0) {
      let v = Math.min(0.3, Math.abs(S.slip || 0) * 0.08 + Math.max(0, Math.abs(S.load || 0) - 0.6) * 0.3);
      if (ctx.isVReal && ctx.isVReal() && s.nudge) {
        // VReal PlatterController.RoutinePlatterFeedback: continuous rim-dot rumble proportional to relative slip
        const vr = Math.max(0, Math.abs(S.prate || 0) - (s.vNudge || 0) * 0.5) * 0.15;
        if (vr > v) v = Math.min(0.3, vr);
      }
      if (v > 0.03) buzz(st, v, 45);
      st.rubT = 0.04;
    }
  }
  // #630 the mixer tablet screen: taps, long presses, trigger-held slider drags (#629). Called from pokes() and, while a trigger 'tap' grab is active, from the frame loop.
  function screenPoke(st, T) {
      const ms = ctx.mixer.userData.screen, l = ms.worldToLocal(v2.copy(T));
      const sw = ms.geometry.parameters.width, sh = ms.geometry.parameters.height;
      const inside = Math.abs(l.x) < sw / 2 && Math.abs(l.y) < sh / 2, armed = st.poke.get(ms) !== false, uv = { x: Math.min(1, Math.max(0, l.x / sw + 0.5)), y: Math.min(1, Math.max(0, l.y / sh + 0.5)) };
      // #629 sliders / drag controls on the tablet: a controller grabs one only with the TRIGGER held while touching it,
      // it follows while the trigger stays held (even a little off the glass) and lets go the moment the trigger is
      // released; touching a slider without the trigger does nothing. Hands keep touch-and-drag (no trigger).
      const gpT = !st.isHand && st.source && st.source.gamepad, trig = gpT ? !!(gpT.buttons[0] && gpT.buttons[0].value > 0.5) : null;
      const tWas = st.trigWasScr; st.trigWasScr = !!trig;
      if (st.scrGrab) {
        const keep = (st.isHand || st.scrGrab === 'btn') ? (inside && l.z < 0.03 && l.z > -0.03) : trig;   // #633 a held button (TRAY) stays held while touched
        if (!keep) { st.scrGrab = false; if (ctx.mixScreenRelease) ctx.mixScreenRelease(); buzz(st, 0.2, 10); }
        else if (Math.abs(l.x) < sw / 2 + 0.04 && Math.abs(l.y) < sh / 2 + 0.04 && Math.abs(l.z) < 0.08 && ctx.mixScreenDrag) ctx.mixScreenDrag(uv);
        if (!inside || l.z > 0.02) st.poke.set(ms, true);
      }
      else if (inside && l.z < 0.006 && l.z > -0.015 && armed) { if (ctx.mixScreenPress(uv, st.isHand ? true : trig)) { st.poke.set(ms, false); buzz(st, 0.4, 20); st.scrGrab = (ctx.mixScreenDragging && ctx.mixScreenDragging()) || false; } }
      else if (!st.isHand && trig && !tWas && inside && l.z < 0.02 && l.z > -0.03 && ctx.mixScreenGrabAt && ctx.mixScreenGrabAt(uv)) { st.scrGrab = true; st.poke.set(ms, false); buzz(st, 0.4, 20); }   // #630 touch first, then squeeze: the trigger grabs the slider under the tip (or hovering within 2 cm)
      else if (!inside || l.z > 0.02) { if (!armed && ctx.mixScreenRelease) ctx.mixScreenRelease(); st.poke.set(ms, true); }   // #222 fingertip off = end of a long press
      }
  function grabStart(st, P, btn) {
    if (st.direct) return true;
    if (st.scratch) { ctx.scratchEnd(st.scratch); st.scratch = null; }   // #282 a touch-nudge gives way to a button grab (#325 hands too: a pinch ends the fingertip scratch)
    const deckOk = st.isHand || btn !== 'grip';   // #104: turntable actions = trigger (or hand pinch)
    if (ctx.getHeld() && ctx.getHeld().attach === st.anchor) return true; // already holding a record
    // #229 the other hand on the record peeking out of a sleeve in your hand: slide it out
    // #242 also a sleeve lying about (any hand but the one holding that sleeve)
    if (ctx.sleeveSlideTest && (st.isHand || btn === 'grip')) {   // #316 grip only with controllers
      const sl = ctx.sleeveSlideTest(P, st.anchor);
      if (sl) { st.direct = { kind: 'sleeveSlide', sl: sl.sl, y0: sl.y0, s0: sl.s0 }; buzz(st, 0.3, 20); return true; }
    }
    // #242 a sleeve lying about: grab it anywhere to pick it up again
    if (ctx.sleeveGrabTest && (st.isHand || btn === 'grip')) { const h = ctx.sleeveGrabTest(P); if (h && (h.sl || h.milk)) {   // #398 h.milk: a sleeve standing in a milk crate
        // #324 grip only (missed in #316)
      updateAnchor(st); if (ctx.sleeveGrab(st.anchor, P)) { st.direct = { kind: 'sleeve' }; buzz(st, 0.4, 30); return true; } } }
    // 0. target lamp, controllers only: the trigger (or grip) at the lamp head toggles it (CLAUDE.md #58).
    //    Controllers never toggle it by hovering; bare hands still press it with a fingertip poke.
    if (!ctx.targetLightOn || ctx.targetLightOn()) for (const d of ctx.decks) {   // #605 TURNTABLE FEEL > TARGET LIGHT off: the lamp head isn't a control at all
      const t = d.g.userData.target; if (!t) continue;
      t.grp.getWorldPosition(v2); v2.y += t.headY;
      if (Math.hypot(P.x - v2.x, P.z - v2.z) < 0.02 && P.y - v2.y < 0.025 && P.y - v2.y > -0.03) {
        // #324 (owner) bare hands: pinch and HOLD 1.5 s to raise / sink it (grabMove), never by touch
        if (st.isHand) { st.direct = { kind: 'lampHold', d, t0: performance.now(), done: false }; return true; }
        ctx.pressControl({ deck: d.name, id: 'target' }); st.direct = { kind: 'tap' }; buzz(st, 0.5, 30); return true;
      }
    }
    // 0a0. #337 the GOPRO: grip (hands: pinch) on the little camera picks it up; it keeps its pose relative to the hand
    // #340 the same for the floating chat panel: ctx.props = objects with hit / grab / hold / release / obj
    const palmP = !st.isHand && btn === 'grip' && st.grip ? st.grip.getWorldPosition(new THREE.Vector3()) : null;   // #907
    for (const pr of (ctx.props || [ctx.gopro])) {
      if (!pr) continue;
      // #341 resizable props (the chalkboard): a second grip while the other hand holds it = stretch; trigger / pinch on its corner tab = drag to size
      const holder = pr.scaleTo && inputs.find(o => o !== st && o.direct && o.direct.kind === 'gopro' && o.direct.prop === pr);
      if (holder && (btn === 'grip' || st.isHand) && pr.hit(P)) {
        st.direct = { kind: 'propStretch', prop: pr, other: holder, d0: Math.max(0.02, pinchOf(holder).distanceTo(P)), s0: pr.obj.scale.x }; buzz(st, 0.5, 40); buzz(holder, 0.5, 40); return true;
      }
      // #795 GOPRO 2 red record button on top: finger pinch or controller trigger toggles 720p30 recording
      if (pr.recBtnHit && (st.isHand || btn !== 'grip') && pr.recBtnHit(P)) { pr.onRecTap(); buzz(st, 0.5, 40); return true; }
      // CyberCinematics near-lens side tap buttons (MIST / DoF)
      if (pr.sideBtnHit && (st.isHand || btn !== 'grip')) {
        const sb = pr.sideBtnHit(P);
        if (sb === 'mist' && pr.onMistTap) { pr.onMistTap(); buzz(st, 0.4, 30); return true; }
        if (sb === 'dof' && pr.onDofTap) { pr.onDofTap(); buzz(st, 0.4, 30); return true; }
      }
      // #379 props with a slider or handle of their own (FLOAT slider, WATER corner): trigger / pinch on it, then drag
      if (pr.knob && (st.isHand || btn !== 'grip') && pr.knob(P)) { st.direct = { kind: 'propKnob', prop: pr }; pr.knobMove(P); buzz(st, 0.3, 20); return true; }
      if (pr.scaleTo && pr.corner && (st.isHand || btn !== 'grip') && pr.corner(P)) {
        const c = pr.obj.getWorldPosition(new THREE.Vector3());
        st.direct = { kind: 'propScale', prop: pr, c0: c, d0: Math.max(0.02, c.distanceTo(P)), s0: pr.obj.scale.x }; buzz(st, 0.4, 25); return true;
      }
      if (!((btn === 'grip' || st.isHand) && (pr.hit(P) || (palmP && pr.hit(palmP))))) continue;   // #907 a controller GRIP also counts at the palm: the ball sits on the index tip, ~9 cm past a hand closed round the GoPro handle
      updateAnchor(st); const o = pr.obj; o.updateMatrixWorld();
      st.direct = { kind: 'gopro', prop: pr, off: (!st.isHand && btn === 'grip' && pr.gripOff) ? keepYaw(st.anchor.matrixWorld, pr.gripOff(), o) : pr.penOff ? pr.penOff.clone() : new THREE.Matrix4().copy(st.anchor.matrixWorld).invert().multiply(o.matrixWorld) };   // #395 a marker: held like a pen; #998 a GoPro keeps the way it was facing
      pr.grab(st); buzz(st, 0.4, 25); return true;
    }
    // #621 ACID cassette deck. A reel: trigger (hands: pinch) grabs it, the wrist twist about the tablet face turns it
    // (clockwise = push the tape ahead, anticlockwise = hold it back), like the turntable spindle.
    if (deckOk && ctx.reelAt) {
      const ri = ctx.reelAt(P);
      if (ri >= 0) { st.direct = { kind: 'reel', i: ri, qL: handQuat(st, new THREE.Quaternion()), tL: performance.now() }; buzz(st, 0.12, 5); return true; }
    }
    // #621 a micro-cassette (in the tray on the PREVIEW screen, or in the well): grip (hands: pinch) picks it up
    if ((btn === 'grip' || st.isHand) && ctx.cassGrab) {
      updateAnchor(st);
      if (ctx.cassGrab(P, st.anchor)) { st.direct = { kind: 'cassette' }; buzz(st, 0.15, 8); return true; }
    }
    // #608 the raised TB-03 knobs on the ACID page (main.js acidKnobs): trigger (hands: pinch) turns them like mixer knobs.
    // Tested before the tablet grab, so a pinch on a knob turns the knob instead of picking the tablet up.
    if (deckOk && ctx.acidKnobs) {
      let best = null, bd = 0.016;   // #616 tighter (was 2.2 cm): neighbours are 12 mm apart
      for (const k of ctx.acidKnobs()) { k.g.getWorldPosition(v2); const dd = v2.distanceTo(P); if (dd < bd) { bd = dd; best = k; } }
      if (best) { st.direct = { kind: 'knob', id: best.id, yawL: yawOf(handQuat(st, q1)), qL: handQuat(st, new THREE.Quaternion()), hist: [], dmin: Infinity }; return true; }
    }
    // 0a. #189 the mixer's tablet: grip (controllers) or pinch (hands) on its frame picks it up; it keeps its pose
    //     relative to the hand while held (main.js places it; it stays a child of the mixer so the phone mirrors it)
    // #195 (owner): pick-up = grip only (hands: pinch); resize = trigger (or pinch) on the lower-right corner handle and
    // drag, or a second grip on the tablet while the other hand holds it, pulling apart
    {
      const tb = ctx.mixer.userData.tablet;
      if (tb) {
        tb.updateMatrixWorld();
        const l = tb.worldToLocal(v2.copy(P)), corner = tb.localToWorld(v1.set(0.095, 0.035, 0));   // #196b the silver corner L (#202 top-right)
        const onCorner = corner.distanceTo(P) < 0.03 * Math.max(1, tb.scale.x * 0.8);
        const dir = ctx.scrDir ? ctx.scrDir() : 'up';
        const botQuarter = dir === 'px' ? l.x < -0.05 : dir === 'nx' ? l.x > 0.05 : l.y < -0.02;   // bottom quarter non-grabbable to avoid accidental bottom-row button presses
        const inside = !botQuarter && Math.abs(l.x) < 0.115 && Math.abs(l.y) < 0.05 && l.z > -0.035 && l.z < 0.035;
        const docked = tb.position.distanceTo(ctx.mixer.userData.tabletDock.p) < 1e-4;
        if (onCorner && !docked && (st.isHand || btn !== 'grip')) {
          const c = tb.getWorldPosition(new THREE.Vector3());
          st.direct = { kind: 'tabletScale', c0: c, d0: Math.max(0.02, c.distanceTo(P)), s0: tb.scale.x }; buzz(st, 0.4, 25); return true;
        }
        if (inside && (btn === 'grip' || st.isHand)) {
          const other = inputs.find(o => o !== st && o.direct && o.direct.kind === 'tablet');
          if (other && !docked) {   // second hand: two-handed stretch (the first hand keeps holding it)
            st.direct = { kind: 'tabletStretch', other, d0: Math.max(0.02, pinchOf(other).distanceTo(P)), s0: tb.scale.x }; buzz(st, 0.5, 40); buzz(other, 0.5, 40); return true;
          }
          ctx.tabletGrab && ctx.tabletGrab();
          updateAnchor(st); tb.updateMatrixWorld();
          st.direct = { kind: 'tablet', off: new THREE.Matrix4().copy(st.anchor.matrixWorld).invert().multiply(tb.matrixWorld) };
          buzz(st, 0.4, 25); return true;
        }
      }
    }
    // 0b. 33 / 45: trigger (or grip) at the button, never by hovering (owner, #64); #324 bare hands: a pinch, not a tap
    {
      let best = null, bd = 0.016;
      for (const d of ctx.decks) for (const [key, id] of [['b33', 'rpm33'], ['b45', 'rpm45'], ['x2', 'x2']]) {   // #253 + X2
        const b = d.g.userData[key]; if (!b) continue; b.getWorldPosition(v2);
        const dd = Math.hypot(P.x - v2.x, P.z - v2.z); if (dd < bd && P.y - v2.y < 0.03 && P.y - v2.y > -0.015) { bd = dd; best = { deck: d.name, id }; }
      }
      if (best) { ctx.pressControl(best); st.direct = { kind: 'tap' }; buzz(st, 0.5, 30); return true; }
    }
    // 1. tonearm
    // grab zone covers the whole headshell and cartridge: points from the stylus 7 cm back along the arm
    if (deckOk) for (const d of ctx.decks) {
      if (headshellDist(d, P) < ARM_REACH) { ctx.armGrab(d); st.direct = { kind: 'arm', d, y0: P.y }; buzz(st); return true; }
    }
    // 1b. power dial: twist it (about a quarter turn) to switch the deck on or off
    // #252 (owner): with controllers the power dial and START / STOP answer the grip only (a trigger or a brushing tip
    // never switches a deck off or stops it); bare hands as before (pinch the dial, poke the button)
    const gripOk = st.isHand || btn === 'grip';
    if (gripOk) for (const d of ctx.decks) {
      const pk = d.g.userData.powerKnob;
      if (pk && pk.getWorldPosition(v2).distanceTo(P) < 0.035) { st.direct = { kind: 'power', d, yaw0: yawOf(handQuat(st, q1)), done: false }; buzz(st); return true; }
    }
    if (st.isHand || btn === 'grip') for (const d of ctx.decks) {   // #324 bare hands: a deliberate pinch (no tap)
      const sb = d.g.userData.start; if (!sb) continue;
      sb.getWorldPosition(v2);
      if (Math.hypot(P.x - v2.x, P.z - v2.z) < 0.03 && P.y - v2.y < 0.04 && P.y - v2.y > -0.02) { ctx.pressControl({ deck: d.name, id: 'start' }, st); st.direct = { kind: 'tap' }; buzz(st, 0.5, 30); return true; }
    }
    // #256 the 45 adapter (in its recess, on a spindle or lying about): grip (controllers) or pinch (hands)
    if (gripOk && ctx.spiderGrabTest) {
      const sp = ctx.spiderGrabTest(P);
      if (sp) { updateAnchor(st); ctx.spiderGrab(sp, st.anchor); st.direct = { kind: 'spider' }; buzz(st, 0.3, 20); return true; }
    }
    // 2. faders, pitch, knobs
    // #195 knobs, faders and pitch faders take the trigger (hands: pinch). (#282 tried the grip; #284 owner: back to the
    // trigger, the 3D hand closes its thumb-and-index O on the trigger now)
    let best = null, bestD = REACH;
    if (deckOk) for (const k of knobList()) {
      k.g.getWorldPosition(v2); v2.y += 0.012;
      const dd = v2.distanceTo(P); if (dd < bestD) { bestD = dd; best = k; }
    }
    if (best) {
      // #230 faders and pitch move relative to where they were grabbed (the cap no longer jumps to the pinch)
      if (best.kind === 'knob') st.direct = { kind: 'knob', id: best.id, yawL: yawOf(handQuat(st, q1)), qL: handQuat(st, new THREE.Quaternion()) };
      else if (best.kind === 'slider') st.direct = { kind: 'slider', id: best.id, v0: ctx.mixVal[best.id], m0: ctx.sliderFromLocal(best.id, ctx.mixer.worldToLocal(v2.copy(P))) };
      else { st.direct = { kind: 'pitch', d: best.deck, v0: best.deck.pitch, m0: ctx.pitchFromLocalZ(best.deck, best.deck.g.worldToLocal(v2.copy(P)).z) }; ctx.setLastTouched(best.deck.i); ctx.heldPitch.add(best.deck.i); }
      st.direct.hist = []; st.direct.dmin = Infinity;
      if (best.kind !== 'knob') buzz(st); return true;   // #605 owner: no haptics on knobs (only PAN's centre click)
    }
    // 3. platter and record (CLAUDE.md #35): label = lift off (only after a 3 cm lift), grooves = scratch,
    //    platter rim = nudge. Grabbing the edge never takes the record off.
    //    #104 (owner): lift-off zone = the plain vinyl ring just outside the label, from 3 mm to 2 cm past its
    //    edge; the label itself does nothing (kept free for the spindle); scratch = the grooves beyond that.
    // #181 (owner): the grip also lifts a record off the platter (label or the ring just outside it), like pulling one
    // from a sleeve; every other turntable action stays trigger-only (#104)
    if (!deckOk) for (const d of ctx.decks) {
      if (!d.record) continue;
      const l = d.g.worldToLocal(v2.copy(P));
      const r = Math.hypot(l.x - ctx.DECK.spindle.x, l.z - ctx.DECK.spindle.z), h = l.y - (d.g.userData.platterSurface + RD(d).THICK);
      // #451 (owner): the grip grabs the whole record, label to rim (was label + 5 cm), with extra height for the tip ball;
      // with the needle down it can't be lifted (two short buzzes, nothing else happens). Trigger / touch still scratch and nudge.
      if (h > -0.04 && h < 0.07 && r < RD(d).R + 0.012) {
        if (ctx.needleDown && ctx.needleDown(d)) { st.direct = { kind: 'tap' }; buzz(st, 0.5, 40); setTimeout(() => buzz(st, 0.5, 40), 90); return true; }
        st.direct = { kind: 'lift', d, y0: P.y }; buzz(st, 0.2, 15); return true;
      }
    }
    if (deckOk) for (const d of ctx.decks) {
      const l = d.g.worldToLocal(v2.copy(P));
      const r = Math.hypot(l.x - ctx.DECK.spindle.x, l.z - ctx.DECK.spindle.z);
      const h = l.y - (d.g.userData.platterSurface + RD(d).THICK);
      if (h < -0.035 || h > 0.05 || r > PLATTER_R + 0.015) continue;
      // #106 (owner): twist only on the spindle itself (3.5 mm pin + 4.5 mm reach, from the record surface to
      // 2 cm above it); the rest of the label does nothing, so a hand resting there never twists by accident
      // #316 (owner: the spindle did nothing): with a controller the touch point is the 13.5 mm ball's centre (#294), not a
      // fingertip, so the zone grows by the ball's radius (else the ball sits on the pin and the label's dead zone answers)
      const sp = st.isHand ? 0 : 0.0135;
      if (d.record && r < 0.008 + sp && h > -0.005 && h < 0.02 + sp) { st.direct = { kind: 'spindle', d, yawL: yawOf(handQuat(st, q1)), qL: handQuat(st, new THREE.Quaternion()), tL: performance.now(), w: 0, acc: 0 }; ctx.spindleHold(d, 0, 1); buzz(st, 0.3, 15); return true; }   // #105, #322
      // #107: lift zone widened 5 mm into the label (45-70 mm radius); inside that the label does nothing
      // #325 (owner) bare hands: a pinch anywhere on the record (label to rim) holds it while the platter spins under the
      // mat; #326 it moves with the pinch (rock it back and forth on the kick); pinch and lift 3 cm takes it off.
      if (st.isHand && r < RD(d).R + 0.003) {   // #364 no record: the pinch holds the bare slipmat (never lifts it)
        const s = ctx.scratchBegin(d, l); ctx.scratchMove(s, l);
        st.direct = { kind: 'pinchHold', d, s, y0: P.y, mat: !d.record }; return true;
      }
      if (d.record && r < RD(d).LABEL - 0.005) { st.direct = { kind: 'tap' }; return true; }
      // #136 (owner): lift zone 3 cm wider (label edge + 5 cm, was + 2 cm); lifting a record off was too fiddly
      // #249 (owner): with a controller the record only comes off with the grip (block above); the trigger there scratches,
      // so a rough scratch that pulls up can never take it off. Bare hands still lift with a pinch.
      if (st.isHand && d.record && r < RD(d).LABEL + LO(RD(d))) { st.direct = { kind: 'lift', d, y0: P.y }; buzz(st, 0.2, 15); return true; }
      // #273 (owner): the trigger on the record's edge holds the record (and the mat under it) still while the
      // platter keeps spinning underneath, as on an SL-1200; it never lifts. Only the platter rim beyond the
      // record (the strobe dots) nudges.
      if (r < RD(d).R + 0.003) { st.direct = { kind: 'scratch', d, s: ctx.scratchBegin(d, l) }; buzz(st); return true; }   // #364 also the bare slipmat (holds the mat)
      // #324 (owner) bare hands don't pinch the platter: the fingertip on its side nudges (pokes / touch, either way)
      if (r > RD(d).R + 0.003) { if (st.isHand) { st.direct = { kind: 'tap' }; return true; } st.direct = { kind: 'scratch', d, s: ctx.scratchBegin(d, l, true, rimForce(st, r)) }; buzz(st, 0.2, 15); return true; }
    }
    // 3b. a record lying around (thrown or dropped): grab it anywhere on the disc
    // #316 (owner): with controllers, records and sleeves are picked up with the grip only (the trigger never takes them)
    if (gripOk) for (const L of ctx.loose) {
      const c = L.rec.group.getWorldPosition(v1), n = v2.set(0, 1, 0).applyQuaternion(L.rec.mesh.getWorldQuaternion(q1));
      const rel = P.clone().sub(c), h = rel.dot(n), radial = rel.addScaledVector(n, -h).length();
      if (Math.abs(h) < 0.04 && radial < (L.rec.dims || ctx.REC).R + 0.02) { updateAnchor(st); ctx.pickUpLoose(L.rec, st.anchor); st.direct = { kind: 'held' }; buzz(st); return true; }
    }
    // 3c. crate lid: grab the handle or the lid's free edge and swing it on its hinges; let go and it
    //     falls shut or back open depending on which side of upright it is (main.js stepLid)
    //     Lid shut: its carry handle picks up the whole crate instead (owner, #86).
    const lg = ctx.lidGrabTest(P);
    if (lg === 'handle' && ctx.lidShut() && gripOk) {   // #253 carrying the crate = grip
      const g = ctx.MOVABLE.crate;
      st.direct = { kind: 'move', target: 'crate', stMove: ctx.stage.beginMove('crate'), p0: P.clone(), pos0: g.position.clone(), yaw0: g.rotation.y, hyaw0: yawOf(handQuat(st, q1)), hq0: handQuat(st, new THREE.Quaternion()) };
      buzz(st); return true;
    }
    if (lg) { ctx.lidGrab(); st.direct = { kind: 'lid', off: ctx.lidOffset(P) }; buzz(st); return true; }
    // 4. the record riding out of its sleeve: grab its top half to pull it
    const cl = ctx.crate.worldToLocal(v2.copy(P));
    const C = ctx.CRATE;
    const cd = ctx.crateDisc;
    const lidOpen = ctx.crateLidOpen();
    // 4a. #229 / #274 (checked first) a hand on the selected sleeve, up to its top edge: the sleeve comes out with the record
    if (gripOk && lidOpen && ctx.sleeveGrabTest && ctx.sleeveGrabTest(P)) {
      updateAnchor(st); if (ctx.sleeveGrab(st.anchor, P)) { st.direct = { kind: 'sleeve' }; buzz(st, 0.4, 30); return true; }
    }
    // 4b. the record riding out above the sleeve: only the record comes out
    if (gripOk && lidOpen && cd.visible && Math.abs(cl.z - cd.position.z) < 0.05 && cl.y > cd.position.y - 0.03 && Math.hypot(cl.x - cd.position.x, cl.y - cd.position.y) < ctx.REC.R + 0.02) {
      updateAnchor(st); if (ctx.pullSelected(st.anchor)) { st.direct = { kind: 'held' }; buzz(st); return true; }
    }
    // 5. digging: pinch inside the crate and move along the rack to flip, lift out to pull
    if (lidOpen && Math.abs(cl.x) < C.W / 2 && Math.abs(cl.z) < C.D / 2 && cl.y > 0.05 && cl.y < C.H + 0.15) {
      st.direct = { kind: 'dig', y0: cl.y, zRef: cl.z, py: cl.y, pz: cl.z }; buzz(st); return true;   // #350 relative: no jump on the pinch
    }
    // 6. gear bodies, flight-case bottom handles (resize), flight-case bodies (move)
    // #253 (owner): moving, turning, tilting and resizing stage items (decks, mixer, crates, milk crates, LED wall,
    // neon, flight cases) = the grip on controllers; the trigger never moves them. Bare hands: pinch, as before.
    const hit = gripOk ? hitMovable(P) : null;
    // neon sign: a second hand on the other centre bar resizes it (pull apart = bigger); anywhere else is ignored
    if (hit && hit.key === 'neon') {
      const other = inputs.find(o => o !== st && o.direct && o.direct.kind === 'move' && o.direct.target === 'neon');
      if (other) {
        const a = neonBar(pinchOf(other)), b = neonBar(P);
        if (a && b && a !== b) {
          ctx.stage.endMove(other.direct.stMove);
          const R = { a: other, b: st, d0: Math.max(0.02, pinchOf(other).distanceTo(P)), s0: ctx.neon.scale.x };
          other.direct = { kind: 'neonScale', R }; st.direct = { kind: 'neonScale', R };
          buzz(st, 0.5, 40); buzz(other, 0.5, 40); return true;
        }
        st.direct = { kind: 'tap' }; return true;
      }
    }
    if (hit && ctx.cases[hit.key]) {
      // second hand on a case the other hand already holds = two-handed resize (CLAUDE.md #43)
      const other = inputs.find(o => o !== st && o.direct && o.direct.kind === 'move' && o.direct.target === hit.key);
      if (other) { startTwoHand(other, st, hit.key); buzz(st, 0.5, 40); buzz(other, 0.5, 40); return true; }
    }
    if (hit) {
      if (ctx.gearLocked && ctx.gearLocked(hit.key)) { ctx.gearLockMsg && ctx.gearLockMsg(); buzz(st, 0.6, 60); return true; }   // #378 GEAR LOCKDOWN: decks and mixer can't be picked up
      const g = ctx.MOVABLE[hit.key];
      if (ctx.flyingMilk && ctx.flyingMilk.has(g)) { ctx.flyingMilk.delete(g); g.rotation.x = 0; g.rotation.z = 0; }   // #200 caught mid-bounce
      st.direct = { kind: 'move', lift: !!hit.handle, target: hit.key, stMove: ctx.stage.beginMove(hit.key), p0: P.clone(), pos0: g.position.clone(), yaw0: g.rotation.y, hyaw0: yawOf(handQuat(st, q1)), hq0: handQuat(st, new THREE.Quaternion()) };
      buzz(st); return true;
    }
    return false;
  }
  // Where on the stage is P? Gear sides first (not their tops, where the controls are), then the
  // bottom resize handles of the flight cases, then the cases themselves.
  const GEAR = {
    deckA: { x: 0.24, z: 0.19, y0: -0.03, y1: 0.075 }, deckB: { x: 0.24, z: 0.19, y0: -0.03, y1: 0.075 },
    mixer: { x: 0.14, z: 0.19, y0: 0, y1: 0.09 }, crate: { x: 0.2, z: 0.19, y0: 0, y1: 0.32 },
    milk: { x: 0.19, z: 0.19, y0: 0, y1: 0.29 },
    neon: { x: 0.33, z: 0.07, y0: -0.33, y1: 0.33 },   // sign-local (unscaled) units: worldToLocal takes its scale out
  };
  // which centre bar of the neon sign P is on: -1 left, 1 right, 0 neither
  function neonBar(P) {
    const l = ctx.neon.worldToLocal(v1.copy(P)), N = ctx.NEON;
    if (Math.abs(l.y) > N.pillarHalfH + 0.025 || Math.abs(l.z) > 0.07 || Math.abs(Math.abs(l.x) - Math.abs(N.pillarX)) > 0.05) return 0;
    return Math.sign(l.x);
  }
  function hitMovable(P) {
    for (const k in ctx.cases) {   // #627 the front carry handle first: grip it = carry the case (and the gear on it), lift allowed
      const c = ctx.cases[k], l = c.group.worldToLocal(v2.copy(P)), hy = c.handleY != null ? c.handleY : c.H - 0.075, hw = (c.handleW || 0.2) / 2 + 0.04;
      if (Math.abs(l.x) < hw && Math.abs(l.y - hy) < 0.065 && l.z > c.D / 2 - 0.02 && l.z < c.D / 2 + 0.1) return { key: k, handle: true };
    }
    for (const k of [...Object.keys(GEAR), ...Object.keys(ctx.stage.items).filter(k => /^milk\d$/.test(k))]) {   // + spawned milk crates (#88)
      const o = ctx.MOVABLE[k]; if (!o || !o.visible) continue;   // #235 switched-off pieces can't be grabbed
      // #200 milk crates: the grab box follows the crate's real size (#193 made it longer and taller than the old box), 3 cm
      // of reach round the sides and 6 cm over the rim, so it can be picked up by its rim, ends or sides
      const M = ctx.MILK, b = k.startsWith('milk') && M ? { x: M.W / 2 + 0.03, z: M.D / 2 + 0.03, y0: -0.02, y1: M.H + 0.06 } : GEAR[k];
      const l = o.worldToLocal(v2.copy(P));
      if (Math.abs(l.x) < b.x && Math.abs(l.z) < b.z && l.y > b.y0 && l.y < b.y1) return { key: k };
    }
    for (const k in ctx.cases) {
      const c = ctx.cases[k], l = c.group.worldToLocal(v2.copy(P));
      if (Math.abs(l.x) < c.W / 2 + 0.03 && Math.abs(l.z) < c.D / 2 + 0.03 && l.y > 0.08 && l.y < c.H + 0.03) return { key: k };
    }
    return null;
  }
  const pinchOf = s => (s.isHand ? s.pinchPt : s.tip);
  // Both hands on a case: pull apart / push together along the axis the hands are on to change width
  // (hands on the left and right sides) or depth (front and back); raise or lower both to change height.
  function startTwoHand(a, b, key) {
    ctx.stage.endMove(a.direct.stMove);           // the first hand was carrying it: leave it where it is
    const c = ctx.cases[key], g = c.group; g.updateMatrixWorld(true);
    const la = g.worldToLocal(pinchOf(a).clone()), lb = g.worldToLocal(pinchOf(b).clone());
    const axis = Math.abs(la.x - lb.x) >= Math.abs(la.z - lb.z) ? 'x' : 'z';
    const R = { key, axis, a, b, W0: c.W, D0: c.D, H0: c.H,
      sep0: Math.abs(axis === 'x' ? la.x - lb.x : la.z - lb.z), y0: (pinchOf(a).y + pinchOf(b).y) / 2 };
    a.direct = { kind: 'twoHand', R }; b.direct = { kind: 'twoHand', R };
  }
  function twoHandStep(R) {
    const c = ctx.cases[R.key], g = c.group;
    const la = g.worldToLocal(pinchOf(R.a).clone()), lb = g.worldToLocal(pinchOf(R.b).clone());
    const sep = Math.abs(R.axis === 'x' ? la.x - lb.x : la.z - lb.z);
    const dH = (pinchOf(R.a).y + pinchOf(R.b).y) / 2 - R.y0;
    ctx.stage.resize(R.key, R.axis === 'x' ? R.W0 + sep - R.sep0 : c.W, R.axis === 'z' ? R.D0 + sep - R.sep0 : c.D, R.H0 + dH, null);
  }

  // #350 finger-walking (owner): records step one at a time as the hand travels along the rack, relative to where it
  // started (no jump to the slot under the hand). Back (away from the DJ) = the next record, toward you = the previous.
  // Mostly-vertical motion (reaching down to grab) doesn't count, so going for the current sleeve doesn't flip on.
  const WALK_STEP = 0.011;
  function walkSteps(w, cl) {
    const dz = cl.z - w.pz, dy = cl.y - w.py; w.pz = cl.z; w.py = cl.y;
    if (Math.abs(dy) > Math.abs(dz) * 1.5) w.zRef += dz;
    const n = Math.trunc((w.zRef - cl.z) / WALK_STEP); if (!n) return false;
    w.zRef -= n * WALK_STEP; let moved = false;
    for (let i = 0; i < Math.abs(n); i++) moved = ctx.crateWalkStep(Math.sign(n)) || moved;
    return moved;
  }
  // Bare hands: walk the index fingertip over the tops of the jackets (no pinch). The pinch stays free for taking the
  // current sleeve or the record riding out of it.
  function crateTouchWalk(st) {
    if (!st.isHand || st.pinching || st.direct || !ctx.crateLidOpen()) { st.walk = null; return; }
    const C = ctx.CRATE, cl = ctx.crate.worldToLocal(v2.copy(st.tip));
    const inZone = Math.abs(cl.x) < C.W / 2 - 0.005 && Math.abs(cl.z) < C.D / 2 && cl.y > 0.24 && cl.y < C.H + 0.06;
    if (!inZone) { st.walk = null; return; }
    if (!st.walk) { st.walk = { zRef: cl.z, pz: cl.z, py: cl.y }; return; }
    walkSteps(st.walk, cl);
  }


  const _kq = new THREE.Quaternion(), _kq2 = new THREE.Quaternion(), _kv = new THREE.Vector3();   // #328
  function grabMove(st, P) {
    const g = st.direct; if (!g) return;
    if (g.kind === 'arm') {
      const l = g.d.g.worldToLocal(v2.copy(P)); const pv = g.d.g.userData.pivot;
      if (ctx.armDrag(g.d, Math.atan2(l.x - pv.x, l.z - pv.z), P.y - g.y0) === 'drop') buzz(st, 0.6, 35);   // #104: needle found the lead-in
      if (g.d.arm.dragDown && (g.buzzT = (g.buzzT || 0) + 1) % 3 === 0) buzz(st, 0.15, 12);   // feel the grooves
    } else if (g.kind === 'pinchHold') {   // #325 held; lifted 3 cm = the record comes off
      if (!g.mat && P.y - g.y0 > 0.03 && !(ctx.needleDown && ctx.needleDown(g.d))) { ctx.scratchEnd(g.s); updateAnchor(st); ctx.pickUpFromDeck(g.d, st.anchor); st.direct = { kind: 'held' }; }
      else ctx.scratchMove(g.s, g.d.g.worldToLocal(v2.copy(P)));   // #326 (owner) the pinched record follows the hand: rock it to hear the kick
    } else if (g.kind === 'lampHold') {   // #324 pinch held 1.5 s at the lamp head
      if (!g.done && performance.now() - g.t0 > 1500) { g.done = true; ctx.pressControl({ deck: g.d.name, id: 'target' }); }
    } else if (g.frozen) {   // #230 fingers opening: the control stays put
      if (g.kind === 'knob') { g.yawL = yawOf(handQuat(st, q1)); if (g.qL) handQuat(st, g.qL); }
    } else if (g.kind === 'knob') {
      // Hard stops (owner, 26 Sep): the value moves by each frame's twist and is clamped at 0 / 1, so turning
      // past an end does nothing and turning back leaves the stop at once. The old version mapped the total
      // twist since the grab through wrap(), which jumped from -180 to +180 deg and flipped min <-> max.
      const y = yawOf(handQuat(st, q1));
      let dy = Math.max(-0.6, Math.min(0.6, wrap(y - g.yawL))); g.yawL = y;   // cap: ignore yaw flips when the hand points straight up/down
      // #328 (owner) 3D HANDS / GLOVE looks: the O grip holds the controller level or nose-up, where the turn seen from
      // above is weak or even reversed. There the knob follows the twist about the controller's own long axis (grip -Z),
      // like turning a key: clockwise seen from behind the hand = clockwise. The CONTROLLER look keeps the old reading.
      const kAx = ctx.knobAxis ? ctx.knobAxis(g.id) : null;
      if (kAx && g.qL) {   // #616 TB-03 knobs: the twist about the tablet face's normal (clockwise seen from the front = up), hands and controllers alike
        const q = handQuat(st, q1), d = _kq.copy(q).multiply(_kq2.copy(g.qL).invert()); g.qL.copy(q);
        dy = Math.max(-0.6, Math.min(0.6, wrap(2 * Math.atan2(d.x * kAx.x + d.y * kAx.y + d.z * kAx.z, d.w))));
      } else if (!st.isHand && ctlLook !== 'controller' && g.qL) {
        const q = handQuat(st, q1), d = _kq.copy(q).multiply(_kq2.copy(g.qL).invert()); g.qL.copy(q);
        const h = _kv.set(0, 0, -1).applyQuaternion(q);
        let tw = 2 * Math.atan2(d.x * h.x + d.y * h.y + d.z * h.z, d.w); tw = wrap(tw);
        dy = -Math.max(-0.6, Math.min(0.6, tw));   // same sign convention as the yaw: clockwise = dy < 0 = up
      }
      // #605 KNOB FRICTION (DJ TOOLS > MIXER FEEL): from rest the wrist has to turn a little before the knob lets go
      // (static friction, up to 4 deg), tracking jitter under a noise floor is ignored, and the turn is eased (viscous drag:
      // the same total travel, just less twitchy). Held still for 0.25 s it grips again. No haptics.
      { const fr = Math.max(0, Math.min(1, ((ctx.mixFeel && ctx.mixFeel().kfric) || 0) / 100));
        if (fr > 0) {
          const now = performance.now(), BRK = fr * 0.07, NOISE = fr * 0.004;
          if (Math.abs(dy) < NOISE) dy = 0;
          if (dy) g.tMove = now; else if (g.slip && now - (g.tMove || 0) > 250) { g.slip = false; g.acc = 0; }
          if (!g.slip) { g.acc = (g.acc || 0) + dy; if (Math.abs(g.acc) < BRK) dy = 0; else { dy = g.acc - Math.sign(g.acc) * BRK; g.slip = true; g.acc = 0; } }
          g.dyF = (g.dyF || 0) + (dy - (g.dyF || 0)) * (1 - 0.65 * fr); dy = Math.abs(g.dyF) < 1e-5 ? 0 : g.dyF;
        } }
      // #421 (owner: far too much twist, the hand ended up buried in the mixer): controllers 0 -> full in 90 deg of twist
      let nv = ctx.mixVal[g.id] - (st.isHand ? dy / (300 * Math.PI / 180) * 2.4 : dy / (pf('kt') * Math.PI / 180));   // #422 TWIST slider (deg of wrist for 0 -> full)   // turn clockwise (seen from above) = up; full travel = 250 deg of wrist (#327 bare hands: 125 deg)
      // #254 (owner) sticky PAN: centred, it holds until turned 8 % of its travel away (a brush can't swing it);
      // turned back within 3 % of the middle it settles there again. The hold keeps the turn so far in g.panAcc.
      if (g.id.endsWith('.pan')) {
        if (ctx.mixVal[g.id] === 0.5) { g.panAcc = (g.panAcc || 0) + (nv - 0.5); nv = Math.abs(g.panAcc) > 0.08 ? 0.5 + g.panAcc : 0.5; if (nv !== 0.5) g.panAcc = 0; }
        else if (Math.abs(nv - 0.5) < 0.03 && Math.abs(ctx.mixVal[g.id] - 0.5) >= 0.03) { nv = 0.5; g.panAcc = 0; g.dyF = 0; buzz(st, 0.25, 8); }   // #605 a small click at the centre (the only knob haptic)
      }
      ctx.setMix(g.id, nv);
      if (ctx.knobTick && ctx.knobTick(g.id)) buzz(st, 0.08, 4);   // #608 owner: the slightest tick per TRACK / MODE notch (controller batteries)
    } else if (g.kind === 'reel') {   // #621 twist about the tablet face = turn the reel
      const ax = ctx.knobAxis && ctx.knobAxis('tb.reel'), now = performance.now();
      let da = 0;
      if (ax && g.qL) { const q = handQuat(st, q1), d = _kq.copy(q).multiply(_kq2.copy(g.qL).invert()); g.qL.copy(q); da = -wrap(2 * Math.atan2(d.x * ax.x + d.y * ax.y + d.z * ax.z, d.w)); }
      if (Math.abs(da) < 0.004) da = 0;   // tracking jitter
      const dt = Math.max(0.008, (now - g.tL) / 1000); g.tL = now;
      ctx.reelTurn(Math.max(-0.6, Math.min(0.6, da)), dt);
    } else if (g.kind === 'slider') {
      const m = ctx.sliderFromLocal(g.id, ctx.mixer.worldToLocal(v2.copy(P)), true);   // #293 unclamped: grabbed off the cap, the ends are still reachable
      if (g.m0 == null) { g.m0 = m; g.v0 = ctx.mixVal[g.id]; }
      // #293 past an end the cap stays there and the grab re-anchors, so coming back moves it at once (no dead travel)
      let nv = g.v0 + (m - g.m0); const lo = g.id === 'xfader' ? -1 : 0;
      if (nv > 1) { g.m0 += nv - 1; nv = 1; } else if (nv < lo) { g.m0 += nv - lo; nv = lo; }
      ctx.setMix(g.id, nv);
    } else if (g.kind === 'pitch') {
      const m = ctx.pitchFromLocalZ(g.d, g.d.g.worldToLocal(v2.copy(P)).z);
      // #253 fine pitch: while the other hand pulls its trigger (or pinches), the fader moves at quarter speed;
      // switching in or out re-anchors here, so the pitch never jumps
      // #265 (owner DJs with one controller): squeezing the grip on the SAME controller that holds the fader is fine mode;
      // the other hand's trigger / pinch still works too (bare hands: only that way)
      const gpS = !st.isHand && st.source && st.source.gamepad, ob = st.btn === 'grip' ? 0 : 1, ownGrip = !!(gpS && gpS.buttons[ob] && gpS.buttons[ob].pressed);   // #282 the fader is held with the grip: fine = the same controller's trigger
      const fine = ownGrip || inputs.some(o => o !== st && o.connected && (o.isHand ? !!o.pinching : !!(o.source && o.source.gamepad && o.source.gamepad.buttons[0] && o.source.gamepad.buttons[0].pressed)));
      if (g.m0 == null || fine !== !!g.fine) { g.m0 = m; g.v0 = g.d.pitch; if (fine !== !!g.fine) { g.fine = fine; buzz(st, fine ? 0.35 : 0.2, 15); } }
      const k = fine ? 0.25 : 1, want = g.v0 + (m - g.m0) * k;
      ctx.setPitch(g.d, want);
      if (Math.abs(g.d.pitch - want) > 1e-6) g.m0 = m - (g.d.pitch - g.v0) / k;   // #293 clamped at an end: re-anchor (no dead travel)
    } else if (g.kind === 'spindle') {
      // #322 the fingers' turning speed about the vertical (clockwise from above = forward), smoothed over a couple of
      // frames; the worklet turns it into friction on the pin against the servo (no gearing: physics decides)
      const now = performance.now(), dts = Math.max(0.004, (now - g.tL) / 1000); g.tL = now;
      let dy;
      if (ctx.isVReal && ctx.isVReal() && g.qL) {
        // VReal mode: quaternion swing-twist about world-Y (no gimbal jump when wrist points down at spindle)
        const hq = handQuat(st, q1), dq = _twQ.copy(hq).multiply(_twI.copy(g.qL).invert()); g.qL.copy(hq);
        dy = wrap(2 * Math.atan2(dq.y, dq.w));
        g.w += (-dy / dts - g.w) * 0.5;
        const vSpin = Math.max(0, Math.min(2.0, 1 + (g.w / W33_XR) * 0.18));
        ctx.spindleHold(g.d, g.w / W33_XR, vSpin);
      } else {
        const y = yawOf(handQuat(st, q1)); dy = wrap(y - g.yawL); g.yawL = y;
        g.w += (-dy / dts - g.w) * 0.5;
        ctx.spindleHold(g.d, g.w / W33_XR);
      }
      g.acc += Math.abs(dy); if (g.acc >= 0.035) { g.acc -= 0.035; buzz(st, 0.15, 8); }   // a tick every 2 deg of twist
    } else if (g.kind === 'lift') {
      if (P.y - g.y0 > 0.03 && !(ctx.needleDown && ctx.needleDown(g.d))) { updateAnchor(st); ctx.pickUpFromDeck(g.d, st.anchor); st.direct = { kind: 'held' }; buzz(st); }
    } else if (g.kind === 'scratch') {
      const l = g.d.g.worldToLocal(v2.copy(P));
      ctx.scratchMove(g.s, l, g.s.nudge ? rimForce(st, rimR(g.d, l)) : undefined);
    } else if (g.kind === 'lid') {
      ctx.lidDragTo(P, g.off);
    } else if (g.kind === 'sleeveSlide') {   // #229
      const r = ctx.sleeveSlideTo(P, g);
      if (r === null) st.direct = null;
      else if (r === 'out') {
        updateAnchor(st);   // #242 the sleeve stays where it is (in the other hand or lying about)
        if (ctx.sleevePulled(g, st.anchor)) { st.direct = { kind: 'held' }; buzz(st, 0.5, 40); } else st.direct = null;
      } else if ((g.bz = (g.bz || 0) + 1) % 4 === 0) buzz(st, 0.1, 8);   // the record rubbing on the inner sleeve
    } else if (g.kind === 'dig') {
      const cl = ctx.crate.worldToLocal(v2.copy(P));
      if (cl.y > ctx.CRATE.H + 0.1) { updateAnchor(st); if (ctx.pullSelected(st.anchor)) { st.direct = { kind: 'held' }; buzz(st); } }
      else if (walkSteps(g, cl)) buzz(st, 0.15, 10);
    } else if (g.kind === 'move') {
      // gear lifts with the hand and settles onto whatever case is under it on release; cases stay on the floor
      const obj = ctx.MOVABLE[g.target];
      const delta = v2.copy(P).sub(g.p0).applyQuaternion(obj.parent.getWorldQuaternion(q1).invert());
      const isCase = !!ctx.cases[g.target];
      obj.position.set(g.pos0.x + delta.x, isCase && !g.lift ? g.pos0.y : Math.max(0, g.pos0.y + delta.y), g.pos0.z + delta.z);   // #627 a case carried by its handle can be lifted (tray onto a real table)
      // #604 (owner: turning a deck to battle mode caught and jumped, hit and miss) the turn is the hand's twist about the
      // vertical since the grab (swing-twist of the hand's rotation change), not the yaw of one hand axis: that axis goes
      // near vertical when the wrist rolls or points down, and its yaw then jumped. No pull to fixed angles any more.
      // Fine twist: the other hand's trigger / pinch (or this controller's trigger while it holds with the grip) = a quarter of the turn.
      const hq = handQuat(st, q1), dq = _twQ.copy(hq).multiply(_twI.copy(g.hq0).invert());
      const twist = 2 * Math.atan2(dq.y, dq.w);
      const gpS = !st.isHand && st.source && st.source.gamepad, ownTrig = st.btn === 'grip' && !!(gpS && gpS.buttons[0] && gpS.buttons[0].pressed);
      const fine = ctx.snapYaw && ctx.snapYaw(g.target) && (ownTrig || inputs.some(o => o !== st && o.connected && (o.isHand ? !!o.pinching : !!(o.source && o.source.gamepad && o.source.gamepad.buttons[0] && o.source.gamepad.buttons[0].pressed))));
      if (fine !== !!g.fine) { g.fine = fine; g.yaw0 = obj.rotation.y; g.hq0.copy(hq); buzz(st, fine ? 0.35 : 0.2, 15); }   // re-anchor: no jump when fine mode starts or ends
      else obj.rotation.y = g.yaw0 + wrap(fine ? 2 * Math.atan2(dq.y, dq.w) * 0.25 : twist);
      if (ctx.snapYaw && ctx.snapYaw(g.target)) alignTick(st, g, obj);   // a light tick (no pull) when the deck passes square to the mixer
      if (!isCase) ctx.clampStack(g.target);   // #142: crates can't sink into what is under them
      // hand velocity (world), so a milk crate can be tossed (#88)
      const now = performance.now();
      if (g.lastP) { const dtm = Math.max(0.004, (now - g.lastT) / 1000), v = v1.copy(P).sub(g.lastP).divideScalar(dtm); g.vel = g.vel ? g.vel.lerp(v, 0.4) : v.clone(); }
      g.lastP = (g.lastP || new THREE.Vector3()).copy(P); g.lastT = now;
    } else if (g.kind === 'propStretch') {   // #341
      if (!g.other.direct || g.other.direct.kind !== 'gopro') st.direct = null;
      else g.prop.scaleTo(g.s0 * pinchOf(g.other).distanceTo(P) / g.d0);
    } else if (g.kind === 'propKnob') {   // #379
      g.prop.knobMove(P);
    } else if (g.kind === 'propScale') {   // #341 corner drag: size follows the distance from the centre
      g.prop.scaleTo(g.s0 * g.c0.distanceTo(P) / g.d0);
    } else if (g.kind === 'gopro') {   // #337
      updateAnchor(st); g.prop.hold(new THREE.Matrix4().multiplyMatrices(st.anchor.matrixWorld, g.off));
    } else if (g.kind === 'tablet') {   // #189
      updateAnchor(st); ctx.tabletHold(new THREE.Matrix4().multiplyMatrices(st.anchor.matrixWorld, g.off));
    } else if (g.kind === 'tabletScale') {   // #195 corner drag: size follows the distance from the tablet's centre
      ctx.tabletScale(g.s0 * g.c0.distanceTo(P) / g.d0);
    } else if (g.kind === 'tabletStretch') {   // #195 two grips: size follows the distance between the hands
      if (!g.other.direct || g.other.direct.kind !== 'tablet') st.direct = null;
      else ctx.tabletScale(g.s0 * pinchOf(g.other).distanceTo(P) / g.d0);
    } else if (g.kind === 'power') {
      const dy = wrap(yawOf(handQuat(st, q1)) - g.yaw0);
      if (!g.done && Math.abs(dy) > 0.35) { ctx.setPower(g.d, g.d.power === false); g.done = true; buzz(st, 0.6, 40); }
    } else if (g.kind === 'neonScale') {
      if (g.R.a === st) ctx.setNeonScale(g.R.s0 * pinchOf(g.R.a).distanceTo(pinchOf(g.R.b)) / g.R.d0);
    } else if (g.kind === 'twoHand') {
      if (g.R.a === st) twoHandStep(g.R);            // computed once per frame, by the first hand
    }
  }

  function release(st) {
    const g = st.direct; st.direct = null; st.grabTip = null;   // #419
    if (st.rayActive) rayUp(st);
    if (!g) return;
    if (g.kind === 'arm') ctx.armRelease(g.d);
    else if (g.kind === 'pitch') ctx.heldPitch.delete(g.d.i);
    else if (g.kind === 'scratch') ctx.scratchEnd(g.s);
    else if (g.kind === 'spindle') ctx.spindleRelease(g.d);   // #322
    else if (g.kind === 'pinchHold') ctx.scratchEnd(g.s);   // #325
    else if (g.kind === 'held') { const h = ctx.getHeld(); if (h && h.attach === st.anchor) ctx.releaseHeld(); }
    else if (g.kind === 'move') { if (g.lift && ctx.cases[g.target]) { const o = ctx.MOVABLE[g.target]; if (o && o.position.y < 0.05) o.position.y = 0; }   /* #627 let go near the floor: back on it */ ctx.stage.endMove(g.stMove); if (g.target.startsWith('milk')) ctx.releaseMilk(g.target, g.vel); else ctx.settleStack(g.target); }   // #200 milk: releaseMilk drops / throws / settles it
    else if (g.kind === 'lid') ctx.lidRelease();
    else if (g.kind === 'spider') { ctx.spiderRelease(st.anchor); buzz(st, 0.3, 20); }   // #256
    else if (g.kind === 'sleeve') ctx.sleeveRelease(st.anchor);   // #242 let go: it stays there (over the record crate: back in)
    else if (g.kind === 'gopro') { for (const o of inputs) if (o !== st && o.direct && o.direct.kind === 'propStretch' && o.direct.prop === g.prop) o.direct = null; g.prop.release(); }   // #337 (#340 any prop)
    else if (g.kind === 'propStretch' || g.kind === 'propScale') g.prop.save();   // #341
    else if (g.kind === 'propKnob') { if (g.prop.knobEnd) g.prop.knobEnd(); }   // #379
    else if (g.kind === 'knob') { if (ctx.knobEnd) ctx.knobEnd(g.id); }   // #608 detented TB-03 knobs settle on their notch
    else if (g.kind === 'reel') { if (ctx.reelEnd) ctx.reelEnd(); }   // #621
    else if (g.kind === 'cassette') { if (ctx.cassRelease) ctx.cassRelease(st.anchor); buzz(st, 0.15, 8); }   // #621 into the well = load, else back to the tray
    else if (g.kind === 'tablet') { for (const o of inputs) if (o !== st && o.direct && o.direct.kind === 'tabletStretch') o.direct = null; if (ctx.tabletRelease()) buzz(st, 0.6, 35); }   // #189 (a buzz when it snaps into the slot)
    else if (g.kind === 'tabletScale' || g.kind === 'tabletStretch') ctx.saveTablet();
    else if (g.kind === 'neonScale') {
      const o = g.R.a === st ? g.R.b : g.R.a;
      if (o.direct && o.direct.kind === 'neonScale') o.direct = null;   // either hand letting go ends the resize
      ctx.saveNeonScale(); ctx.stage.save();
    }
    else if (g.kind === 'twoHand') {
      const o = g.R.a === st ? g.R.b : g.R.a;
      if (o.direct && o.direct.kind === 'twoHand') o.direct = null;   // either hand letting go ends the resize
      ctx.stage.save();
    }
  }

  function buzz(st, v = 0.35, ms = 25) {
    const a = st.source && st.source.gamepad && st.source.gamepad.hapticActuators && st.source.gamepad.hapticActuators[0];
    if (a && a.pulse) a.pulse(v, ms);
  }

  function updateAnchor(st) {
    if (st.isHand) st.anchor.position.copy(st.pinchPt); else st.grip.getWorldPosition(st.anchor.position);
    handQuat(st, st.anchor.quaternion);
    st.anchor.updateMatrixWorld();
  }

  // ---------------------------------------------------------------- pokes (fingertip / controller tip)
  function buttonList() {
    const out = [];
    const mc = ctx.mixer.userData.controls;
    for (const id of ['sync', 'splitcue', 'mic', 'A.cue', 'B.cue', 'bpmtap', 'looper', 'acid.cue']) if (mc[id]) out.push({ g: mc[id], c: { mixer: true, id }, r: 0.013 });   // BPM TAP replaced A.beat1; LOOPER replaced B.beat1; #607 ACID CUE was missing (not pokeable in the headset)
    for (const d of ctx.decks) {
      const u = d.g.userData;
      out.push({ g: u.start, c: { deck: d.name, id: 'start' }, r: 0.022 });
      out.push({ g: u.b33, c: { deck: d.name, id: 'rpm33' }, r: 0.012 });
      out.push({ g: u.b45, c: { deck: d.name, id: 'rpm45' }, r: 0.012 });
      if (u.x2) out.push({ g: u.x2, c: { deck: d.name, id: 'x2' }, r: 0.01 });   // #253
      if (u.target) out.push({ g: u.target.grp, c: { deck: d.name, id: 'target' }, r: 0.016, top: () => u.target.headY - 0.006 });
    }
    return out;
  }
  let buttons = null;

  function pokes(st, T) {
    buttons = buttons || buttonList();
    let lift = 0;   // #282 how far the fingertip has sunk below a button cap (the 3D hand is drawn that much higher)
    for (const b of buttons) {
      if (b.c.id === 'target' || b.c.id === 'rpm33' || b.c.id === 'rpm45' || b.c.id === 'x2' || b.c.id === 'start') continue;   // never by touch: controllers trigger (START / STOP: grip, #252), #324 hands a pinch (lamp: pinch and hold), see grabStart
      b.g.getWorldPosition(v2); v2.y += b.top ? b.top() + 0.006 : 0.006;
      const h = T.y - v2.y, dxz = Math.hypot(T.x - v2.x, T.z - v2.z);
      if (dxz < b.r * 1.2 && h < -0.004 && h > -0.03) lift = Math.max(lift, -0.004 - h);   // cap top = 4 mm under the press line (tip on the cap, pressed in)
      const key = b;
      const armed = st.poke.get(key) !== false;
      if (dxz < b.r && h < 0.006 && h > -0.02) {
        if (armed) { ctx.pressControl(b.c, st); st.poke.set(key, false); buzz(st, 0.5, 30); }
        else if (b.c.id === 'looper') ctx.holdLooper(st);   // #470 hold 0.8 s = clear
        else if (b.c.id && (b.c.id === 'bpmtap' || b.c.id.endsWith('.beat1'))) ctx.holdBeat1(ctx.decks[0], st);   // #117: still pressing (long press clears)
      }
      else if (h > 0.02 || dxz > b.r * 2) { if (!armed && b.c.id && (b.c.id === 'bpmtap' || b.c.id === 'looper' || b.c.id.endsWith('.beat1'))) ctx.releaseBeat1(st); st.poke.set(key, true); }
    }
    st.pokeLift = (st.pokeLift || 0) + (Math.min(0.03, lift) - (st.pokeLift || 0)) * 0.5;
    screenPoke(st, T);   // #630 the tablet screen (also runs while a trigger 'tap' is active)
    // #870 Popout Twitch ChatPanel interactive buttons ([✕] delete, REPLY, draft box, SEND)
    if (ctx.chatPanelPoke) {
      const hit = ctx.chatPanelPoke(T, false);
      const cpKey = 'chatPanel';
      const armed = st.poke.get(cpKey) !== false;
      if (hit && armed) { ctx.chatPanelPoke(T, true); st.poke.set(cpKey, false); buzz(st, 0.4, 20); }
      else if (!hit) st.poke.set(cpKey, true);
    }
    // #619 the ACID cassette tray on the PREVIEW slide-out screen (fingertip / controller tip, like the tablet screen)
    if (ctx.trayScreen) {
      const ts = ctx.trayScreen();
      if (ts) {
        const l = ts.worldToLocal(v2.copy(T)), inside = Math.abs(l.x) < 0.5 && Math.abs(l.y) < 0.5, armed = st.poke.get(ts) !== false;   // plane 1 x 1, scaled
        if (inside && l.z < 0.006 && l.z > -0.015) { const uv = { x: l.x + 0.5, y: l.y + 0.5 }; if (armed) { if (ctx.trayPress(uv)) { st.poke.set(ts, false); buzz(st, 0.15, 6); } } else ctx.trayDrag(uv); }
        else if (!inside || l.z > 0.02) { if (!armed) ctx.trayRelease(); st.poke.set(ts, true); }
      }
    }
    // crate screen
    const scr = ctx.crate.userData.screen;
    const l = scr.worldToLocal(v2.copy(T));
    const sw = scr.geometry.parameters.width, sh = scr.geometry.parameters.height;
    const inside = Math.abs(l.x) < sw / 2 && Math.abs(l.y) < sh / 2;
    const armed = st.poke.get(scr) !== false;
    if (inside && l.z < 0.008 && l.z > -0.02 && ctx.crateLidOpen()) {
      if (armed) { ctx.crateScreenPress({ x: l.x / sw + 0.5, y: l.y / sh + 0.5 }); st.poke.set(scr, false); buzz(st, 0.4, 20); }
    } else if (!inside || l.z > 0.02) { if (!armed && ctx.crateScreenRelease) ctx.crateScreenRelease(); st.poke.set(scr, true); }   // #226 fingertip off = end of a long press
    // fingertip on the vinyl (hands): touch = hold, move = scratch, lift = let go
    // #282 (owner) controllers: the blue ball on the platter's edge nudges with no button (forward / back with the ball);
    // the record itself still needs the trigger
    if (!st.direct) {
      const ctl = !st.isHand;
      let touching = null, local = null;
      for (const d of ctx.decks) {
          const ll = d.g.worldToLocal(v2.copy(T));
        const r = Math.hypot(ll.x - ctx.DECK.spindle.x, ll.z - ctx.DECK.spindle.z);
        const h = ll.y - (d.g.userData.platterSurface + RD(d).THICK);
        const cur = st.scratch && st.scratch.deck === d;
        let on = false, rim = false;
        if (cur && st.scratch.nudge) on = rim = r > RD(d).R - 0.01 && r < PLATTER_R + 0.02 && h < 0.02 && h > -0.03;
        else if (cur) on = !ctl && h < 0.02 && r < RD(d).R + 0.01;
        else if (r > RD(d).R + 0.002 && r < PLATTER_R + 0.01 && h < 0.004 && h > -0.022) on = rim = true;   // side of the platter
        else if (d.record && !ctl) on = h < 0.008 && h > -0.015 && r > RD(d).LABEL + LO(RD(d)) && r < RD(d).R + 0.002;   // on the grooves (#104), to the very edge (#273)
        else if (!d.record && !ctl) on = h < 0.006 && h > -0.015 && r > 0.03 && r < RD(d).R + 0.002;   // #364 the bare slipmat: a fingertip holds it
        if (on) { touching = d; local = ll.clone(); local.rim = rim; break; }
      }
      if (touching) {
        const F = local.rim ? (ctl ? 0.35 + 1.65 * Math.max(0, Math.min(1, (PLATTER_R + 0.008 - rimR(touching, local)) / 0.012)) : rimForce(st, rimR(touching, local))) : undefined;   // #282 ball depth on the rim
        if (!st.scratch || st.scratch.deck !== touching) { if (st.scratch) ctx.scratchEnd(st.scratch); st.scratch = ctx.scratchBegin(touching, local, local.rim, F); buzz(st, 0.2, 15); }
        else ctx.scratchMove(st.scratch, local, F);
      } else if (st.scratch) { ctx.scratchEnd(st.scratch); st.scratch = null; }
    }
  }

  // #230 precise let-go for knobs, faders and pitch with bare hands. Tracking calls it a pinch until the fingers are
  // 3.2 cm apart, and the control used to follow the hand all the while they opened: hit and miss. Now the control
  // freezes as soon as the pinch opens 5 mm past its tightest, and rolls back ~60 ms (the slip already under way).
  // Close the pinch again (within 3 mm of the tightest) and it carries on from there without a jump.
  const CTL = { knob: 1, slider: 1, pitch: 1 };
  const ctlGet = g => g.kind === 'pitch' ? g.d.pitch : ctx.mixVal[g.id];
  const ctlPut = (g, v) => { if (g.kind === 'pitch') ctx.setPitch(g.d, v); else ctx.setMix(g.id, v); };
  function ctlLetGo(st, dd) {
    const g = st.direct; if (!g || !CTL[g.kind] || !st.pinching) return;
    const now = performance.now();
    if (!g.frozen) {
      g.hist.push({ t: now, v: ctlGet(g) }); while (g.hist.length && now - g.hist[0].t > 300) g.hist.shift();
      if (dd < g.dmin) g.dmin = dd;
      if (dd > g.dmin + 0.005) {
        g.frozen = true;
        let back = null; for (let i = g.hist.length - 1; i >= 0; i--) if (now - g.hist[i].t >= 60) { back = g.hist[i].v; break; }
        if (back != null) ctlPut(g, back);
      }
    } else if (dd < g.dmin + 0.003) {   // pinched again: carry on from here
      g.frozen = false; g.hist.length = 0; g.m0 = null;
    }
  }

  // ---------------------------------------------------------------- per-frame
  function update(dt) {
    for (const st of inputs) {
      if (!st.connected) continue;
      // tip + pinch points
      let hasTip = false;
      if (st.isHand) {
        const it = jointPos(st, 'index-finger-tip', st.tip), tt = jointPos(st, 'thumb-tip', v2);
        // #228 finger spin: the index finger's direction (knuckle to tip) and whether it is held out straight
        {
          const F = st.finger || (st.finger = { tip: new THREE.Vector3(), dir: new THREE.Vector3(), ok: false, st });
          const kn = it && jointPos(st, 'index-finger-phalanx-proximal', v1);
          F.ok = !!(kn && tt) && !st.pinching && st.tip.distanceTo(kn) > 0.055 && st.tip.distanceTo(tt) > 0.05;
          if (F.ok) { F.tip.copy(st.tip); F.dir.copy(st.tip).sub(kn).normalize(); }
        }
        if (it && tt) {
          hasTip = true;
          st.pinchPt.copy(st.tip).add(tt).multiplyScalar(0.5);
          const dd = st.tip.distanceTo(tt);
          ctlLetGo(st, dd);   // #230
          if (!st.pinching && dd < PINCH_ON) {
            st.pinching = true;
            grabStart(st, st.pinchPt);
          } else if (st.pinching && dd > PINCH_OFF) { st.pinching = false; release(st); }
        }
      } else {
        // tip just protruding from the controller's front edge (grip space: -z forward)
        st.grip.updateMatrixWorld();
        // #849 exact Quest 3 Touch Plus rim ball position placed in Blender (mirrored X for left controller)
        if (!st.tipLocal && st.source) {
          const isL = st.source.handedness === 'left';
          st.tipLocal = new THREE.Vector3(isL ? 0.01196 : -0.01196, -0.01901, -0.05348);
        }
        const hl = ctlTipLocal(st);   // #280 / #283 3D hands: index fingertip, or the middle of the O while the grip is held
        st.grip.localToWorld(st.tip.copy(hl || st.tipLocal || TIP_DEFAULT));
        st.pinchPt.copy(st.tip); hasTip = true;
      }
      st.tipDot.visible = hasTip && !(st.isHand && handMode === 'real'); if (hasTip) { st.tipDot.position.copy(st.tip); st.tipDot.scale.setScalar(st.isHand ? 0.5 : 1); }   // #324 (owner) hands: back on the index fingertip, half size (#323 had it at the pinch)
      if (st.isHand) applyHandLook(st);
      ctlHandStep(st);   // #276
      if (!st.isHand && st.ctlHand && st.ctlHand.root.visible && st.ctlHand.tipLive && ctlLook !== 'controller') {   // #419 no one-frame lag
        // #422 the drawn index + thumb tips give the pinch centre (root space) for the snap
        const h = st.ctlHand, glv = ctlLook === 'glove' && st.gloveH && gloveTips(st.gloveH, _bw, _bt);
        if (!glv) { _bw.copy(h.tipLive).applyMatrix4(h.root.matrix); _bt.copy(h.thumbLive || h.tipLive).applyMatrix4(h.root.matrix); }
        _ri.copy(h.root.matrix).invert();
        (st.pinchRoot || (st.pinchRoot = new THREE.Vector3())).copy(_bw).add(_bt).multiplyScalar(0.5).applyMatrix4(_ri);
        // the glove's own relaxed index pad (its finger is longer than the skin hand's), measured while relaxed, then fixed
        if (glv && (st.tA || 0) < 0.05 && !(st.pin > 0) && h.padDir) {
          st.gloveH.B.Index_Distal.getWorldPosition(_bp);
          (st.gloveRest || (st.gloveRest = new THREE.Vector3())).copy(_bw).add(_bp).multiplyScalar(0.5).applyMatrix4(_ri).addScaledVector(h.padDir, 0.009);
        }
        // #865 HOLOHAND & GHOST GLOVE: dot sits right on the straight index fingertip (h.tipRest) at rest for crisp button pokes, then snaps onto the knob/fader cap when pinched!
        const base = ctlLook === 'glove' && st.gloveRest ? st.gloveRest : ((ctlLook === 'ghostglove' || ctlLook === 'holohand') && h.tipRest ? h.tipRest : (h.padRest || h.tipRest));
        const sg = st.source.handedness === 'left' ? -1 : 1;
        (st.sphereLocal || (st.sphereLocal = new THREE.Vector3())).set(pf('bx') * sg, pf('by'), pf('bz')).multiplyScalar(0.001).add(base);   // PINCH FIT sphere offsets (mm, grip space)
        st.grip.localToWorld(st.tip.copy(st.sphereLocal)); st.pinchPt.copy(st.tip);
        st.tipDot.position.copy(st.tip); if (st.pokeLift > 0.0005 && !st.direct) st.tipDot.position.y += st.pokeLift;
        // #847 Keep the visual interaction ball pinned to the latched knob/fader/power cap while twisting wrist (releases cleanly on trigger up)
        if (st.pin > 0.001) {
          const snapP = snapTarget(st);
          if (snapP) { const k = st.pin * st.pin * (3 - 2 * st.pin); st.tipDot.position.lerp(snapP, k); }
        }
      } else if (!st.isHand && ctlLook === 'controller' && st.direct) {
        const snapP = snapTarget(st);
        if (snapP) st.tipDot.position.copy(snapP);
      }
      updateOccluder(st);
      updateAnchor(st);

      if (st.direct) { grabMove(st, st.isHand ? st.pinchPt : st.tip); if (hasTip && st.direct && st.direct.kind === 'tap') screenPoke(st, st.tip); }   // #630
      else if (hasTip) pokes(st, st.tip);
      if (st.isHand) crateTouchWalk(st);   // #350
      deckFeel(st, dt);

      if (st.sayT0) { if (st.direct) st.sayT0 = 0; else if (ctx.sayArm) ctx.sayArm(performance.now() - st.sayT0 >= 1000); }   // #884 'let go to talk' on the dude's panel
      // #881 A on the right controller (gamepad button 4): ctx.onA = HEADSET CAM on / off the output (was the #404 GoPro summon)
      { const g4 = !st.isHand && st.source && st.source.handedness === 'right' && st.source.gamepad && st.source.gamepad.buttons[4];
        const down = !!(g4 && g4.pressed); if (down && !st.aWas && ctx.onA && ctx.onA(st)) buzz(st, 0.5, 40); st.aWas = down; }
      // #815 Y on the left controller (gamepad button 5): ctx.onLeftY (avatar wink)
      { const g5 = !st.isHand && st.source && st.source.handedness === 'left' && st.source.gamepad && st.source.gamepad.buttons[5];
        const down = !!(g5 && g5.pressed); if (down && !st.yWas && ctx.onLeftY && ctx.onLeftY(st)) buzz(st, 0.25, 20); st.yWas = down; }
      // #864 X on the left controller (gamepad button 4): ctx.onLeftX (toggle HOLOHAND <-> holographic CONTROLLER)
      { const g4 = !st.isHand && st.source && st.source.handedness === 'left' && st.source.gamepad && st.source.gamepad.buttons[4];
        const down = !!(g4 && g4.pressed); if (down && !st.xWas && ctx.onLeftX && ctx.onLeftX(st)) buzz(st, 0.35, 25); st.xWas = down; }
      // #846 Tap left-hand DIRRO wrist band with right hand -> 1.5s synchronized HOLOHAND <-> GHOST GLOVE + CYBERDIRRO <-> ROBOT wipe
      if (st.source && st.source.handedness === 'right' && st.tip) {
        const L = inputs.find(s => s !== st && s.connected && s.source && s.source.handedness === 'left');
        const band = L && L.ctlHand && L.ctlHand.wristBand;
        const now = performance.now();
        if (band && band.visible && L.ctlHand.root.visible) {
          band.getWorldPosition(_bw);
          const hit = st.tip.distanceTo(_bw) < 0.036;
          if (hit && !_bandHit && now - _bandT > 900) {
            _bandT = now;
            buzz(st, 0.7, 35); buzz(L, 0.5, 25);
            if (ctx.onDirroMorph) ctx.onDirroMorph();
          }
          _bandHit = hit;
        } else _bandHit = false;
      }
      // gemini_neon 2026-11-19: Quest right thumbstick click (gamepad button 3) -> toggle playback of currently armed Looper slot
      { const g3 = !st.isHand && st.source && st.source.handedness === 'right' && st.source.gamepad && st.source.gamepad.buttons[3];
        const down = !!(g3 && g3.pressed && !(ctx.mprops && ctx.mprops.placer.active(st)));
        if (down && !st.rStickWas && ctx.onRightStick && ctx.onRightStick(st)) buzz(st, 0.45, 30);
        st.rStickWas = down; }
      if (ctx.mprops && !st.isHand && st.source && st.source.handedness === 'right') ctx.mprops.placer.step(st, dt, buzz);   // #479 B = placement laser for the MOVIE PROPS
      // thumbstick: rotate / raise furniture while moving it, scroll the crate while the hand is at it
      const gp = st.source && st.source.gamepad;
      if (gp && gp.axes && gp.axes.length >= 4 && !(ctx.mprops && ctx.mprops.placer.active(st))) {
        const ax = gp.axes[2], ay = gp.axes[3];
        const mv = (st.direct && st.direct.kind === 'move') ? st.direct : null;
        const sl = st.scrGrab === true && !st.isHand && ctx.mixScreenNudge;   // #835 a tablet slider held with this trigger: the stick nudges it
        const pd = !sl && !mv && !st.isHand ? pitchFaderNear(st.tip) : null;
        if (sl) { if (ctx.mixScreenNudge(ax, dt)) { st.nudgeBz = (st.nudgeBz || 0) - dt; if (st.nudgeBz <= 0) { buzz(st, 0.08, 4); st.nudgeBz = 0.12; } } }
        else if (pd) {
          // flick forward = -0.05 %, back = +0.05 % (flipped by the owner, 26 Sep: matches the fader, whose + end is
          // toward the DJ); hold to repeat
          const dir = ay < -0.7 ? -1 : ay > 0.7 ? 1 : 0;
          if (!dir) { st.flickArmed = true; st.flickT = 0; }
          else if (st.flickArmed) { ctx.nudgePitch(pd, dir * PITCH_STEP); buzz(st, 0.25, 12); st.flickArmed = false; st.flickT = 0.45; }
          else { st.flickT -= dt; if (st.flickT <= 0) { ctx.nudgePitch(pd, dir * PITCH_STEP); buzz(st, 0.15, 8); st.flickT = 0.08; } }
        } else if (mv) {
          const obj = ctx.MOVABLE[mv.target];
          if (Math.abs(ax) > 0.2) { obj.rotation.y -= ax * dt * 1.2; if (mv.yaw0 !== undefined) mv.yaw0 -= ax * dt * 1.2; }

        } else if (nearCrate(st.tip)) {
          st.scrollT -= dt;
          if (Math.abs(ay) > 0.5 && st.scrollT <= 0) { ctx.crateSelect(Math.sign(ay)); st.scrollT = 0.14; }
          if (Math.abs(ay) <= 0.5) st.scrollT = 0;
        } else if (!st.isHand && st.source.handedness === 'right' && ctx.onRightStickX) {
          // #871 Idle right thumbstick +X / -X slowly rotates the active GoPro around its center Y axis
          if (Math.abs(ax) > 0.15) { ctx.onRightStickX(ax, dt); st.gpPanning = true; }
          else if (st.gpPanning) { ctx.onRightStickX(0, dt); st.gpPanning = false; }
        }
      }
    }
  }

  // ---------------------------------------------------------------- hand look
  // 'real': the tracked hand mesh writes depth and transparent black, which punches a hole in the
  // virtual scene so the passthrough camera image of your actual hand shows through, in front of the
  // decks. '3d': a shaded skin-tone hand (always used in full VR).
  const OCCLUDER = new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending });
  const SKIN = new THREE.MeshStandardMaterial({ color: 0xbe8969,   // #269 owner: 5% darker (was 0xc8906f)
    roughness: 0.55, metalness: 0 });
  let handMode = '3d';
  function setHandMode(m) { handMode = m; for (const st of inputs) st.handMatFor = null; }
  function applyHandLook(st) {
    if (!st.handModel || st.handMatFor === handMode) return;
    let found = false;
    st.handModel.traverse(o => {
      if (!o.isMesh) return; found = true;
      o.material = SKIN; o.castShadow = false; o.frustumCulled = false;
    });
    st.handModel.visible = handMode !== 'real';   // real hands use the joint capsules below instead
    if (found) st.handMatFor = handMode; // the mesh arrives asynchronously; retry until it has
  }

  // #276 (owner) controller mode: a 3D hand holding each controller (DJ TOOLS > CONTROLLERS: 3D HANDS / CONTROLLER).
  // It is not a child of the grip (measureTip reads the grip's meshes), it copies the grip's pose each frame.
  let ctlLook = '3dhands', _bandHit = false, _bandT = 0;
  try { const v = localStorage.getItem('vire.ctlLook'); if (v === 'controller' || v === '3dhands' || v === 'glove' || v === 'ghostglove' || v === 'holohand') ctlLook = v; } catch (e) {}
  // #287 (owner) GLOVE: the robot DJ's glove (avatar_robot.glb, #245) on each controller instead of the skin hand. The
  // skin hand is still posed (hidden) and its 25 joints drive the glove through robot2.js's own hand solver, which also
  // puts the glove's index fingertip on the blue ball (#247). Measured: the glove's knuckle width 6.4 cm and middle finger
  // 9.9 cm against the generic hand's 6.0 / 8.6 cm, so it is drawn at 94 %; its palm (wrist to knuckles 14.1 cm, a hand's
  // ~9 cm) is long because it carries a cuff, which then sits back over the wrist.
  const GLOVE_SCALE = 1.0;   // #301 1.1 (was 0.94); #355 the size is HAND FIT > GLOVE SIZE (adj.gs %, default 94 = the robot avatar's own, as in the carousel renders)
  let glove = null, gloveLoading = false;
  function gloveFor(st) {
    if (glove && glove.ready) return glove;
    if (!gloveLoading) {
      gloveLoading = true;
      import('./robot2.js').then(R => {
        const holder = new THREE.Group(); holder.name = 'gloves'; scene.add(holder);
        const a = new R.RobotAvatar2(holder);
        return a.load(R.ROBOT_GLB).then(() => {
          const keep = new Set(); for (const H of a.hands) { H.node.traverse(o => keep.add(o)); H.node.userData.s0 = H.node.scale.clone().multiplyScalar(GLOVE_SCALE); }
          a.root.traverse(o => { if (o.isMesh) { if (keep.has(o)) { o.layers.set(0); o.castShadow = false; o.frustumCulled = false; o.material = o.material.clone(); o.material.side = THREE.DoubleSide; chromePads(o.material); } else o.visible = false; } });   // #302 inside drawn too
          for (const H of a.hands) { const ng = gloveCap(H); if (ng) H.mesh.geometry = ng; }   // #303 smooth + capped; #312 each glove its own (since the Blender export the two meshes differ: sharing the left's stretched the right's fingers)   // #302 the cuff closed
          if (a.headBone) a.headBone.visible = false;   // the cup crests hang off it
          for (const H of a.hands) { H.vis = 0; if (H.mesh) H.mesh.visible = false; }
          glove = a; gloveLook();
        });
      }).catch(e => { console.warn('glove', e); });
    }
    return null;
  }
  const _gJ = new Map(), _gV = new THREE.Vector3();
  function gloveStep(st, h, dt) {
    const g = gloveFor(st); if (!g) return;
    const H = g.hands[st.source.handedness === 'left' ? 0 : 1];
    h.root.updateMatrixWorld(true);
    const J = new Map(); for (const n in h.bones) J.set(n, h.bones[n].getWorldPosition(new THREE.Vector3()));
    if (J.size < 25) return;
    driveGloveHand(g, H, J, dt);   // #300 knuckles on the skin hand's knuckles, no fingertip shift
    st.gloveH = H;
  }
  // #291 HAND FIT: the owner's move / turn of the 3D hands (and glove) on the controllers, saved
  try {
    const a = JSON.parse(localStorage.getItem('vire.handFit') || 'null');
    // #440 knob resistance back to 250 deg of wrist for full travel (#421 / #422 had made 90 the default): a saved 90 (the old default, e.g. from RESET PINCH FIT) is dropped once
    if (a && a.kt === 90 && !localStorage.getItem('vire.kt250')) { delete a.kt; localStorage.setItem('vire.handFit', JSON.stringify(a)); }
    localStorage.setItem('vire.kt250', '1');
    if (a) Object.assign(CTL_POSE.adj, a);
  } catch (e) {}
  // #355 GLOVE SIZE and NEON CHROME (kept with the HAND FIT values, so the phone gets them too)
  function gloveLook() {
    if (!glove) return; const A = CTL_POSE.adj, k = (A.gs || 94) / 100;
    for (const H of glove.hands) if (H.node.userData.s0) H.node.scale.copy(H.node.userData.s0).multiplyScalar(k);
    applyNeon(glove.root, renderer, A.neon !== 0);
  }
  function setHandFit(k, v) {
    CTL_POSE.adj[k] = v; try { localStorage.setItem('vire.handFit', JSON.stringify(CTL_POSE.adj)); } catch (e) {}
    if (k === 'gs' || k === 'neon') gloveLook();
    for (const st of inputs) if (st.ctlHand) { st.ctlHand.place(); st.ctlHand.cur = ''; }
  }
  function setCtlLook(v) { ctlLook = v; try { localStorage.setItem('vire.ctlLook', v); } catch (e) {} }
  // #284 the ball / touch point is the index fingertip: relaxed with no button, the fingertip of the closed O while the
  // trigger or grip is held (a fixed point, so a held knob, fader or record never slips as the pressure varies)
  function ctlTipLocal(st) {
    const h = st.ctlHand; if (ctlLook === 'controller' || !h || !h.root.visible || !h.tipLive) return null;
    // #293 (owner): one fixed point, the relaxed hand's index fingertip. #284-#292 moved it to the closed O's fingertip on a
    // press: 4.8 cm up and back from where the ball was aimed, so knobs and faders were only caught with the hand an inch
    // into the mixer. The finger still curls into the O; the ball and the touch point stay where you aimed.
    // #422 (owner): #419-#421 made the touch point follow the curling finger, which broke the controller grab zone.
    // Back to ONE point fixed in grip space (as #416): the interaction sphere, on the inside (pad) of the relaxed index
    // finger, plus the owner's PINCH FIT offsets.
    return st.sphereLocal || h.padRest || h.tipRest || h.tipLive;
  }
  // #422 PINCH FIT values (DJ TOOLS > HAND FIT > PINCH FIT, sliders), kept with the HAND FIT values ('vire.handFit')
  const PF = { bx: 0, by: 0, bz: 0, lh: 10, lg: 15, kt: 250, pa: 0, pt: 0 };
  const pf = k => (CTL_POSE.adj[k] != null ? CTL_POSE.adj[k] : PF[k]);
  // #420 (owner): a trigger grab latched on a knob, fader, pitch fader or power dial pulls the drawn hand onto it: the hand
  // closes into a pinch and slides so the middle of the pinch sits on the control's cap, following the cap as it moves.
  // The touch point itself is untouched (fixed sphere), so how far you move or twist your real hand is what the control does.
  const _kqI = new THREE.Quaternion(), _kq3 = new THREE.Quaternion(), _kq4 = new THREE.Quaternion(), _snP = new THREE.Vector3(), _snS = new THREE.Vector3(), _snA = new THREE.Vector3(), _snQa = new THREE.Quaternion(), _sm2 = new THREE.Matrix4();
  const _bw = new THREE.Vector3(), _bp = new THREE.Vector3(), _bt = new THREE.Vector3(), _ri = new THREE.Matrix4(), _gi = new THREE.Matrix4(), _sn = new THREE.Vector3(), _sm = new THREE.Matrix4();
  function snapTarget(st) {
    const d = st.direct; if (!d || st.btn !== 'trigger') return null;
    let o = null, dy = 0.008;
    if (d.kind === 'knob' || d.kind === 'slider') o = (ctx.mixer.userData.controls && ctx.mixer.userData.controls[d.id]) || (ctx.knobObj && ctx.knobObj(d.id));   // #608 raised TB-03 knobs too
    else if (d.kind === 'pitch') o = d.d && d.d.g.userData.pitchCap;
    else if (d.kind === 'power') { o = d.d && d.d.g.userData.powerKnob; dy = 0.01; }
    if (!o) return null;
    o.getWorldPosition(_sn); _sn.y += dy; return _sn;
  }
  function ctlHandStep(st) {
    const ok = st.connected && !st.isHand && st.source && (st.source.handedness === 'left' || st.source.handedness === 'right');
    const want = ok && ctlLook !== 'controller';   // #469 CONTROLLER look: the hand is still posed (hidden) for the robot hands
    if (st.gloveH && (!want || ctlLook !== 'glove')) { gloveHide(glove, st.gloveH); st.gloveH = null; }   // #287 glove off: hide it
    // #279 / #849: 3D hands / glove / ghostglove / holohand hide controller; CONTROLLER mode renders Quest 3 controller in Quest Holo Fresnel shader
    const ctlModel = st.grip.children[0];
    if (ctlModel) {
      ctlModel.visible = !want;
      setControllerGhost(ctlModel, !want && ok);
    }
    if (!ok) { if (st.ctlHand) st.ctlHand.root.visible = false; return; }
    const hd = st.source.handedness;
    if (!st.ctlHand || st.ctlHand.handed !== hd) {
      if (st.ctlHand) scene.remove(st.ctlHand.root);
      st.ctlHand = createControllerHand(hd, PROF + '/generic-hand/' + hd + '.glb', SKIN); st.ctlHand.handed = hd;
      st.ctlHand.root.matrixAutoUpdate = false; scene.add(st.ctlHand.root);
    }
    const h = st.ctlHand; h.root.visible = true;
    st.grip.updateMatrixWorld(); h.root.matrix.copy(st.grip.matrixWorld);
    if (st.direct) st.pokeLift = 0;
    if (st.pokeLift > 0.0005) { h.root.matrix.elements[13] += st.pokeLift; st.tipDot.position.y += st.pokeLift; }   // #282 finger rests on the cap, not through it
    { // #420 pinch snap, #422 rebuilt with the owner's PINCH FIT sliders. Eases in / out over ~0.1 s.
      // Pinched pose: the hand's angle from the moment of the grab (knobs: turned about the cap by the wrist twist that
      // turned the knob; faders etc.: follows the controller), then the owner's TILT and TURN, the middle of the pinch on
      // the cap, raised by LIFT (3D hand / glove). The touch point is not moved by any of this.
      const T = want ? snapTarget(st) : null, d = st.direct;   // #469 no pinch slide in CONTROLLER look
      st.pin = Math.max(0, Math.min(1, (st.pin || 0) + (T ? 1 : -1) / 60 / 0.045));   // #868 snappier 45 ms pinch-snap (was 100 ms)
      if (T && st.pinchRoot) {
        const kc = d.kind === 'knob' ? (ctx.mixer.userData.controls[d.id] || (ctx.knobObj && ctx.knobObj(d.id))) : null;   // #608
        if (!st.snapQ || st.snapQ.d !== d) st.snapQ = { d, qGrip: st.grip.getWorldQuaternion(new THREE.Quaternion()), qKnob: kc ? kc.getWorldQuaternion(new THREE.Quaternion()) : null };
        let q;
        if (kc) {
          const qk = kc.getWorldQuaternion(_kq3).multiply(_kq4.copy(st.snapQ.qKnob).invert());
          qk.slerp(_kqI, 1 - Math.min(1, pf('kt') / 300));   // the hand turns as far as the wrist did (TWIST deg for the knob's 300)
          q = _kq4.copy(qk).multiply(st.snapQ.qGrip);
        } else q = st.grip.getWorldQuaternion(_kq4);
        // TILT: about the hand's own sideways axis (level); TURN: about straight up through the cap
        const side = _snA.set(1, 0, 0).applyQuaternion(q); side.y = 0; if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
        const sg = st.source.handedness === 'left' ? -1 : 1;
        q.premultiply(_kq3.setFromAxisAngle(side, pf('pa') * Math.PI / 180)).premultiply(_kq3.setFromAxisAngle(_snS.set(0, 1, 0), pf('pt') * sg * Math.PI / 180));
        _snP.copy(T); _snP.y += (ctlLook === 'glove' ? pf('lg') : pf('lh')) / 1000;
        _sm.compose(_snP, q, _snS.set(1, 1, 1)).multiply(_sm2.makeTranslation(-st.pinchRoot.x, -st.pinchRoot.y, -st.pinchRoot.z));
        st.snapM = (st.snapM || new THREE.Matrix4()).copy(_sm);
      }
      if (st.pin > 0.001 && st.snapM) {
        const k = st.pin * st.pin * (3 - 2 * st.pin);
        h.root.matrix.decompose(_snA, _snQa, _snS); st.snapM.decompose(_snP, _kq3, _snS);
        h.root.matrix.compose(_snA.lerp(_snP, k), _snQa.slerp(_kq3, k), _snS.set(1, 1, 1));
      } else { st.snapM = null; st.snapQ = null; }
    }
    h.root.matrixWorldNeedsUpdate = true;
    const gp = st.source.gamepad, b = gp ? gp.buttons : [];
    const val = i => (b[i] ? (b[i].value || (b[i].pressed ? 1 : 0)) : 0);
    const thumb = [3, 4, 5].some(i => b[i] && (b[i].touched || b[i].pressed));
    // #284 buttons drive the pose as pressed / released, eased over ~80 ms (the analog value made the touch point wander)
    const ease = (k, on) => (st[k] = (st[k] || 0) + Math.max(-1, Math.min(1, ((on ? 1 : 0) - (st[k] || 0)))) * Math.min(1, 1 / 60 / 0.08 * 1.5));
    // #296 (owner: on the trigger the ball sometimes sat on the back of the thumb): the pose follows the select / squeeze
    // events (st.held, with the system's own hysteresis) instead of gamepad.pressed, which flickers on a light trigger
    // and left the O half closed. The thumb-stick touch no longer changes the thumb either (it moved the thumb off the ball).
    const hb = st.held || {};   // (#298: was "hd", which clashed with the handedness above)
    // #418 (owner): the drawn index follows the real trigger travel (analog value), the other three fingers the grip, and
    // the thumb lowers when it rests on the stick / A-B / X-Y, like the real hand. The touch point is fixed (h.tipRest),
    // so the analog travel no longer moves it. Held state (#296) still forces a full squeeze if the value reads 0.
    const tv = Math.max(val(0), hb.trigger ? 1 : 0), gv = Math.max(val(1), hb.grip ? 1 : 0);
    st.tA = (st.tA || 0) + (tv - (st.tA || 0)) * 0.5; st.gA = (st.gA || 0) + (gv - (st.gA || 0)) * 0.5;
    h.update(Math.round(st.tA * 20) / 20, Math.round(st.gA * 20) / 20, thumb, Math.round((st.pin || 0) * 20) / 20);   // #420 pin = pinch on a latched control
    if (h.soft !== (ctlLook === 'glove')) { h.soft = ctlLook === 'glove'; h.cur = ''; }   // #301 looser relaxed hand for the glove
    if (h.setGhostMode) h.setGhostMode(ctlLook === 'ghostglove' || ctlLook === 'holohand' ? ctlLook : null);
    h.holder.visible = ctlLook === '3dhands' || ctlLook === 'ghostglove' || ctlLook === 'holohand';   // #287 the skin hand stays posed (it drives the glove) but is not drawn; #469 nor in CONTROLLER look
    if (ctlLook === 'glove') gloveStep(st, h, 1 / 60);
  }

  // Passthrough cut-out built straight from the tracked joints (CLAUDE.md #44): a sphere on every joint
  // and a capsule along every bone, sized from each joint's measured radius. It fits your own hand,
  // and unlike the generic skinned hand it cannot twist or pinch when tracking is shaky.
  const FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
  const CHAIN = f => f === 'thumb'
    ? ['wrist', 'thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']
    : ['wrist', `${f}-metacarpal`, `${f}-phalanx-proximal`, `${f}-phalanx-intermediate`, `${f}-phalanx-distal`, `${f}-tip`];
  const SEGS = [];
  for (const f of FINGERS) { const c = CHAIN(f); for (let i = 0; i < c.length - 1; i++) SEGS.push([c[i], c[i + 1]]); }
  // palm webbing so the palm is solid
  for (const [a, b] of [['index-finger-phalanx-proximal', 'middle-finger-phalanx-proximal'], ['middle-finger-phalanx-proximal', 'ring-finger-phalanx-proximal'],
    ['ring-finger-phalanx-proximal', 'pinky-finger-phalanx-proximal'], ['thumb-metacarpal', 'index-finger-metacarpal'], ['thumb-phalanx-proximal', 'index-finger-phalanx-proximal'],
    ['index-finger-metacarpal', 'middle-finger-metacarpal'], ['middle-finger-metacarpal', 'ring-finger-metacarpal'], ['ring-finger-metacarpal', 'pinky-finger-metacarpal'],
    ['wrist', 'middle-finger-phalanx-proximal'], ['wrist', 'ring-finger-phalanx-proximal'], ['index-finger-metacarpal', 'pinky-finger-phalanx-proximal'],
    ['pinky-finger-metacarpal', 'index-finger-phalanx-proximal']]) SEGS.push([a, b]);
  const JOINTS = ['wrist', ...FINGERS.flatMap(f => CHAIN(f).slice(1))];
  const GROW = 1.064, PAD = 0.001; // a touch larger than the real hand so no virtual edge crosses a finger
  const sphG = new THREE.SphereGeometry(1, 12, 8), cylG = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  for (const st of inputs) {
    st.occS = new THREE.InstancedMesh(sphG, OCCLUDER, JOINTS.length);
    st.occC = new THREE.InstancedMesh(cylG, OCCLUDER, SEGS.length);
    for (const m of [st.occS, st.occC]) { m.renderOrder = -10; m.frustumCulled = false; m.visible = false; scene.add(m); }
  }
  const jp = {}, jr = {}, mtx = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), dirV = new THREE.Vector3(), mid = new THREE.Vector3(), scl = new THREE.Vector3();
  function updateOccluder(st) {
    const on = st.isHand && handMode === 'real' && st.connected;
    st.occS.visible = st.occC.visible = false;
    if (!on || !st.hand.joints) return;
    for (const n of JOINTS) {
      const j = st.hand.joints[n]; if (!j || !j.visible) return;   // lost tracking: show nothing rather than a broken shape
      jp[n] = (jp[n] || new THREE.Vector3()); j.getWorldPosition(jp[n]);
      jr[n] = (j.jointRadius || 0.008) * GROW + PAD;
    }
    JOINTS.forEach((n, i) => { mtx.compose(jp[n], qq.identity(), scl.setScalar(jr[n])); st.occS.setMatrixAt(i, mtx); });
    SEGS.forEach(([a, b], i) => {
      dirV.subVectors(jp[b], jp[a]); const len = dirV.length() || 1e-4;
      mid.addVectors(jp[a], jp[b]).multiplyScalar(0.5);
      qq.setFromUnitVectors(up, dirV.multiplyScalar(1 / len));
      const r = Math.min(jr[a], jr[b]);
      mtx.compose(mid, qq, scl.set(r, len, r)); st.occC.setMatrixAt(i, mtx);
    });
    st.occS.instanceMatrix.needsUpdate = st.occC.instanceMatrix.needsUpdate = true;
    st.occS.visible = st.occC.visible = true;
  }

  function pitchFaderNear(P) {
    for (const d of ctx.decks) {
      const t = d.g.userData.pitchTravel; const l = d.g.worldToLocal(v2.copy(P));
      if (Math.abs(l.x - t.x) < 0.035 && l.z > t.z0 - 0.03 && l.z < t.z1 + 0.03 && l.y > 0.05 && l.y < 0.2) return d;
    }
    return null;
  }
  function nearCrate(P) {
    const cl = ctx.crate.worldToLocal(v2.copy(P)); const C = ctx.CRATE;
    return Math.abs(cl.x) < C.W / 2 + 0.12 && Math.abs(cl.z) < C.D / 2 + 0.15 && cl.y > -0.05 && cl.y < C.H + 0.35;
  }
  function end() { for (const st of inputs) release(st); }

  // #228 for the finger spin: each tracked hand's index finger, and every fingertip / controller tip (to flick the rim)
  const fingers = () => inputs.filter(st => st.connected && st.isHand && st.finger && st.finger.ok).map(st => st.finger);
  const tips = () => inputs.filter(st => st.connected).map(st => ({ st, p: st.tip, anchor: st.anchor, hand: st.isHand }));
  const buzzAnchor = (anchor, v, ms) => { const st = inputs.find(o => o.anchor === anchor); if (st) buzz(st, v, ms); };   // #243
  return { get glove() { return glove; }, setHandFit, handFit: CTL_POSE.adj, update, end, inputs, setHandMode, setCtlLook, getCtlLook: () => ctlLook, fingers, tips, buzz, buzzAnchor, _t: { grabStart, grabMove, release, pokes, updateAnchor } };
}
