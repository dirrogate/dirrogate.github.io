// Two turntables in one AudioWorkletProcessor, so SYNC phase maths sees both playheads
// at the same sample. Output 0 = deck A (stereo), output 1 = deck B (stereo).
//
// Turntable physics (CLAUDE.md #120). Each deck is two spinning bodies, stepped once per audio sample:
//   platter (+ rotor magnet)  <- motor servo torque, electronic brake, bearing friction, cogging, a finger on the rim
//   record (+ slipmat)        <- slipmat friction against the platter (sticks or slips), the hand, stylus drag
// The sound's playback rate is the RECORD's angular speed / 33 1/3 rpm, so holding the record stops the music
// while the platter keeps turning underneath, letting go lets the mat pull it back up to speed, and a hard press
// drags on the motor. The motor is a speed servo modelled on the SL-1200MK2's quartz PLL (KAB cogging study,
// owner's PDF, 27 Sep): P on speed error + I on angle error, the angle term limited to half a frequency-generator
// pulse (91 per rev), torque limited to the starting torque. So a load under ~0.09 N m leaves no speed error once
// the servo has caught up (~0.3 s), bigger loads pull the speed down, and anything past ~0.15 N m stalls it.
// 'legacy' keeps the pre-#120 kinematic model (fixed ramps) for side-by-side comparison.

const PAN_K = 1 - Math.exp(-1 / (0.012 * sampleRate));   // #254 pan smoothing per sample
const REV_PER_SEC = (100 / 3) / 60;
const W33 = 2 * Math.PI * REV_PER_SEC;   // rad/s at 33 1/3 rpm = rate 1
const W45 = W33 * 1.35;
const GRAV = 9.81;
const NEEDLE_TAU = 0.006;
const DRAG_K = 1 / (0.02 * sampleRate);   // spread a hand move over ~20 ms
// #320 the stylus + phono stage. A moving-magnet cartridge puts out a voltage proportional to the groove's VELOCITY,
// and the groove was cut with the RIAA pre-emphasis (lows cut ~20 dB, highs boosted) that the preamp's RIAA
// de-emphasis undoes, exactly, only at the speed it was cut at. Move the record at another speed (back-cueing, a
// scratch, a nudge, a start / stop) and every frequency lands somewhere else on the RIAA curve: the output is
// rate x E(f) x D(rate f). So a slowly rocked kick comes out as the fat, boomy thump of real vinyl, not the thin,
// level-constant sound of plain resampling. Built as three first-order sections at the output rate whose time
// constants slide with the rate; at the speed the deck is set to (incl. the pitch fader) they cancel exactly.
const RIAA_T = [3180e-6, 75e-6, 318e-6];   // the two de-emphasis poles and its zero (s)
const BIL_K = 2 * sampleRate;

// ---- legacy (pre-#120) constants
const ACCEL = 6.0, BRAKE = 2.2, WINDUP = 1.2, COAST = 0.14;
const HAND_TAU = 0.004, TOUCH_TAU = 0.45, TOUCH_GRIP = 0.03;

// ---- motor / platter profiles. Numbers: Technics spec sheets + KAB measurements; see CLAUDE.md findings (27 Sep).
// I: platter + rotor inertia (kg m^2). classic: set so 0.147 N m (tapering 15 % toward 45 rpm) reaches 33 1/3 in
// the spec's 0.7 s; 0.024 = a ~1.8 kg die-cast platter (MK2: 2.0 kg with the rubber mat, which a slipmat replaces).
// ki x phiMax = 0.12 N m = the spec's 0.09 N m of extra load with no speed change + the running drag.
// modern: MK7 1.8 kg incl. slipmat; coreless (no cogging), digital control ramps the start over 0.7 s. Its servo
// gains are estimates (Technics does not publish them): stiffer than the MK2's.
// visc: motor/electrical + bearing oil drag per rad/s. Not measured: set so a power-off coast from 33 1/3 with a
// 180 g record and the needle down still takes ~7 s (#48). bearing: KAB gram-gauge value, 1.5 g at 6 in.
const PROFILES = {
  classic: { I: 0.024, tau0: 0.147, taper: 0.15, kp: 0.50, ki: 3.5, phiMax: Math.PI / 91, cog: 0.0028, cogN: 48,
             bearing: 0.0022, visc: 0.0077, slew: 0 },
  modern:  { I: 0.0245, tau0: 0.180, taper: 0.0, kp: 0.80, ki: 6.0, phiMax: 0.024, cog: 0, cogN: 48,
             bearing: 0.0018, visc: 0.0074, slew: W33 / 0.7 },
};
// slipmat against the platter (static / kinetic friction). Estimates: felt on a slipsheet is slick, bare felt on
// the aluminium drags, a rubber mat grips (scratching then drags the platter against the motor).
const MATS = { slick: { muS: 0.24, muK: 0.18 }, felt: { muS: 0.45, muK: 0.35 }, rubber: { muS: 1.5, muK: 1.2 } };
const MAT_MASS = 0.025, REC_R = 0.1508, HOLE_R = 0.0036;
const IR_MAT = 0.5 * 0.025 * 0.15 * 0.15;   // #364 the slipmat alone (25 g felt disc, R 15 cm)
const R_EFF = 2 / 3 * REC_R;       // mean friction radius of a full-disc contact
const R_PLATTER = 0.166;
const RIM_NUDGE_GAIN = 0.5;        // #272 rim nudge strength (1 = finger speed fully)
// #322 spindle twist, as on an SL-1200: the 7.2 mm spindle is pressed into the platter, so fingers pinching it
// act on the platter through friction on a tiny polished pin. Two fingers at ~6 N, skin on steel mu ~0.5, radius
// 3.6 mm: at most ~0.022 N m, under a quarter of the quartz servo's 0.09 N m that it holds with NO speed change.
// So a twist or a pinch barely changes the speed (the servo's angle term absorbs it); what it moves is the phase,
// a couple of ms at most, and the fingers simply slide on the pin beyond that.
const SPIN_T = 0.022;              // N m: the most a pinch on the spindle passes to the platter
const SPIN_SLIP = 0.3;             // rad/s of finger-vs-platter slip for the friction to build up fully
const STYLUS_DRAG = 0.0012;        // N m: ~4 g tracking force, groove friction ~0.3, ~0.1 m radius
const MU_FINGER = 0.6;             // skin on the platter's dotted rim
const HAND_DOWN = 2.0;             // N: a DJ's hand pressing on the record while holding / scratching
const HAND_HZ = 60;                // hand-to-record coupling stiffness (critically damped)
const HAND_LOOKAHEAD = 0.03;       // s: dead-reckon the hand between video-frame messages, at most this far
// #423 (owner: warbling while holding / back-cueing). The hand arrives once per headset frame (72 Hz) with tracking
// jitter; jumping the spring's target to each new reading (plus a velocity guess from frame-to-frame differences)
// shook the record at 72 Hz. Now the target CHASES each reading over one frame interval at constant speed (a smooth,
// piecewise-linear path, ~1 frame behind), aimed HAND_PRED of a frame ahead along the hand's (filtered) speed so the
// delay is made up. main.js filters the angle (one-euro) before sending it.
const HAND_PRED = 1.0;
// #423 better still: readings stamped with the headset frame's display time (m.t, ms) are played back on the audio
// clock at a fixed small delay and interpolated between, so uneven delivery (main-thread / message timing) no longer
// turns into speed wobble. The clock offset is the fastest delivery seen (it creeps up slowly to follow drift).
const HAND_DELAY = 0.008;          // s of safety margin past the fastest delivery
const HAND_EXTRA = 0.03;           // s: a late reading is extrapolated at most this far, then the hand holds
const BRAKE_KNEE = 0.08 * W33;     // electronic brake: full torque above this speed, proportional below
const BRAKE_OFF = 0.005 * W33;     // brake releases here; the platter is then free (spin it by hand)
// Brake strength as a share of the motor's torque limit. The MK2 service manual only says "electronic brake";
// reviews of the 1200 family put STOP-to-standstill at ~0.7-0.8 s, so this is set to land in that range.
const BRAKE_GAIN = 0.8;

class Deck {
  constructor() {
    this.L = null; this.R = null; this.len = 0; this.srcRate = sampleRate;
    this.pos = 0; this.rate = 0; this.motorOn = false; this.speed = 1; this.pitch = 0; this.power = true;
    this.lastRev = 0; this.tick = 0;
    this.holding = false; this.handRate = 0;
    this.touch = false; this.touchRate = 0; this.touchF = 0.35;
    this.nudgeE = 0; this.nudgeLeft = 0;
    this.needle = false; this.needleGain = 0;
    this.pan = 0; this.panS = 0; this.split = false;
    this.wobble = 0; this.wobPh = 0;   // #260 a 45 off-centre on the bare spindle: rate x (1 + wobble cos(record angle - wobPh))   // #254 panS: the pan eased toward pan (~12 ms), so a jump never clicks
    this.lastLevel = 0;
    // needle dragged across the vinyl (CLAUDE.md #61)
    this.drag = false; this.dragPending = 0; this.dragAcc = 0; this.gps = 0; this.click = 0; this.hp = 0; this.nz = 0;
    this.rz = new Float64Array(12);   // #320 cartridge / RIAA sections: per channel 3 x (x1, y1)
    this.shiftPending = 0; this.spinPend = 0; this.spinW = 0; this.spinOn = false; this.spinRate = 0;   // #322 fingers on the spindle, their turning speed (x W33)   // #319 spindle twist: platter angle still to turn (rad), the speed it is adding now
    // physics state
    this.model = 'classic'; this.P = PROFILES.classic; this.mat = MATS.slick; this.pll = false;
    this.recMass = 0.18;
    this.wp = 0; this.wr = 0; this.thp = 0; this.thr = 0; this.phi = 0; this.refCur = 0;
    this.hasRec = false; this.stuck = false; this.slipDir = 1; this.braking = false; this.starting = false;
    this.handOn = false; this.handAng = 0; this.handW = 0; this.handAge = 0; this.handOff = 0;
    this.hT = 0; this.hV = 0; this.hInt = 1 / 72; this.hChase = false;   // #423 chased hand target
    this.fricK = 1; this.nudgeK = 1; this.spinK = 1;   // #423 TURNTABLE FEEL: slipmat friction, rim nudge, spindle pinch (1 = as built)
    this.hq = []; this.hOff = null; this.hClock = 0;   // #423 stamped readings (display s, angle), clock offset, audio clock
    this.grip = 50;   // N m: far above any real finger, so the record never slides under a tracked hand (the hand is the truth in VR)
    this.quietPhi = 0; this.wasDisturbed = false; this.load = 0; this.matT = 0;
    // #829 stamped release (played out on the audio clock like the hand readings) + RELEASE TIMING compensation
    this.relAt = null; this.relWait = 0; this.relComp = 0; this.relShift = 0;
    this.hRingT = new Float64Array(512); this.hRingW = new Float64Array(512); this.hRi = 0; this.hRn = 0; this.hRc = 0;
    // VReal workflow (Vinyl Reality kinematic model: PlatterController -> PlatterModel -> SlipmatController)
    this.workflow = 'original';
    this.vNudgeTarget = 0; this.vNudgeSmooth = 0; this.vNudgeVel = 0;
    this.vSpinTarget = 1; this.vSpinMult = 1; this.vSpinVel = 0;
    this.vHandTarget = 0; this.vHandAng = 0; this.vHandOff = 0; this.vHandVel = 0; this.vHandInit = false;
    this.setRecord(0.18);
  }
  setRecord(mass, R = REC_R, holeR = HOLE_R) {   // #261 R / holeR: a 7" single is smaller, with a big hole
    this.recMass = mass;
    const m = mass + MAT_MASS;
    this.Ir = 0.5 * mass * (R * R + holeR * holeR) + 0.5 * MAT_MASS * 0.15 * 0.15;
    this.mTot = m;
    const k = this.Ir * Math.pow(2 * Math.PI * HAND_HZ, 2);
    this.kHand = k; this.cHand = 2 * Math.sqrt(k * this.Ir);
  }
  sample(ch, p) {
    // 4-point cubic Hermite on Int16 data
    const a = ch; const i = Math.floor(p); const f = p - i;
    const n = this.len - 1;
    const xm1 = a[i > 0 ? i - 1 : 0], x0 = a[i], x1 = a[i < n ? i + 1 : n], x2 = a[i + 1 < n ? i + 2 : n];
    const c = (x1 - xm1) * 0.5, v = x0 - x1, w = c + v, aa = w + v + (x2 - x0) * 0.5, bb = w + aa;
    return ((((aa * f) - bb) * f + c) * f + x0) * (1 / 32768);
  }

  // ---- one audio sample of turntable physics. Returns the record's rate (1 = 33 1/3 rpm).
  step(dt, handK, touchK) {
    this.hClock += dt;   // #423 audio clock for stamped hand readings
    if (this.workflow === 'vreal') return this.stepVReal(dt);
    if (this.model === 'legacy') return this.stepLegacy(dt, handK, touchK);
    const P = this.P, Ip = P.I;
    // #319 spindle twist: the fingers carry the platter (and a record gripping the mat) round by the twisted angle,
    // spread over ~20 ms, as an extra speed on top of whatever the platter is doing. The servo sees the platter run
    // fast (or slow) and pushes back; with PLL memory off the lost / won phase stays, as on a real deck.
    if (this.spinW) { this.wp -= this.spinW; if (this.spinRec) this.wr -= this.spinW; this.spinW = 0; }
    if (this.spinPend) {
      const take = this.spinPend * DRAG_K; this.spinPend -= take; if (Math.abs(this.spinPend) < 1e-6) this.spinPend = 0;
      this.spinW = take / dt; this.spinRec = this.hasRec && this.stuck; this.wp += this.spinW; if (this.spinRec) this.wr += this.spinW;
    }
    // motor servo
    const on = this.motorOn && this.power;
    const lim = P.tau0 * (1 - P.taper * Math.min(1, Math.abs(this.wp) / W45));
    let tm = 0;
    if (on) {
      let refT = this.speed * (1 + this.pitch) * W33;
      if (this.nudgeLeft > 0) { refT *= 1 + this.nudgeE; if (--this.nudgeLeft === 0) this.nudgeE = 0; }
      if (P.slew && this.starting) {   // modern: the digital control ramps a START over 0.7 s
        const s = P.slew * dt, e = refT - this.refCur; this.refCur += e > s ? s : e < -s ? -s : e;
        if (this.refCur === refT) this.starting = false;
      } else { this.refCur = refT; this.starting = false; }
      const e = this.refCur - this.wp;
      // angle term, limited to half an FG pulse; it only winds up while the motor has torque to spare, so a
      // start from standstill locks in without a big overshoot
      const u0 = P.kp * e + P.ki * this.phi;
      if (!this.starting && !((u0 >= lim && e > 0) || (u0 <= -lim && e < 0))) {
        let phi = this.phi + e * dt;
        if (phi > P.phiMax) phi = P.phiMax; else if (phi < -P.phiMax) phi = -P.phiMax;
        this.phi = phi;
      }
      tm = P.kp * e + P.ki * this.phi;
      if (tm > lim) tm = lim; else if (tm < -lim) tm = -lim;
      this.braking = false;
    } else {
      this.phi = 0; this.refCur = this.wp;
      if (this.nudgeLeft > 0) { this.nudgeLeft = 0; this.nudgeE = 0; }
      if (this.braking && this.power) {
        const a = Math.abs(this.wp);
        if (a < BRAKE_OFF) this.braking = false;
        else tm = -Math.sign(this.wp) * lim * BRAKE_GAIN * Math.min(1, a / BRAKE_KNEE);
      }
    }
    this.load = tm / P.tau0;
    // platter: cogging detents (iron-cored motor only), bearing (Coulomb, smoothed at standstill) + drag
    const tCog = -P.cog * Math.sin(P.cogN * this.thp);
    let tp = tm + tCog - P.bearing * Math.tanh(this.wp / 0.02) - P.visc * this.wp;
    if (this.touch) {   // finger on the rim: friction pulls the platter edge toward the finger's speed
      // #272 (owner: a nudge moved the record twice as far as wanted): the finger counts for half its speed
      // difference from the motor's speed, so a push or a drag shifts the beat half as much
      const ref = on ? this.refCur : this.wp, fw = ref + Math.min(1, RIM_NUDGE_GAIN * this.nudgeK) * (this.touchRate * W33 - ref);   // #423 NUDGE AMOUNT
      const vrel = (fw - this.wp) * R_PLATTER;
      tp += MU_FINGER * this.touchF * this.nudgeK * Math.tanh(vrel / 0.02) * R_PLATTER;
    }
    if (this.spinOn) tp += SPIN_T * this.spinK * Math.tanh((this.spinRate * W33 - this.wp) / SPIN_SLIP);   // #322 pinch on the spindle
    let disturbed = this.touch || this.spinOn;
    // #829 a stamped release takes effect when the audio clock reaches the frame it was made in, so the hand's last
    // movement (the little push DJs give on letting go) is played out first and the release lands at the right moment
    if (this.relAt != null) { this.relWait += dt; if (!this.handOn || this.hOff == null || this.hClock - this.hOff - HAND_DELAY >= this.relAt || this.relWait > 0.2) this.releaseNow(); }
    // #364 (owner) no record: a hand on the bare slipmat holds the MAT (25 g felt) while the platter spins under it,
    // the same slip friction as with a record but with only the mat's weight + the hand pressing it down
    if (!this.hasRec && !this.handOn) {
      this.wp += tp / Ip * dt; this.wr = this.wp; this.matT = 0; this.stuck = true;
    } else {
      const mat = !this.hasRec, Ir = mat ? IR_MAT : this.Ir;
      const kH = mat ? IR_MAT * Math.pow(2 * Math.PI * HAND_HZ, 2) : this.kHand, cH = mat ? 2 * Math.sqrt(kH * IR_MAT) : this.cHand;
      let tr = mat ? 0 : -STYLUS_DRAG * this.needleGain * Math.tanh(this.wr / 0.05);
      if (this.handOn) {   // the hand holds / moves the record through a stiff spring, limited by grip
        let tgt, tw;
        if (this.hq.length) {   // #423 stamped: interpolate at (audio time - offset - delay) on the display clock
          const q = this.hq, tq = this.hClock - this.hOff - HAND_DELAY;
          while (q.length > 2 && q[1].t <= tq) q.shift();
          let a, v;
          if (q.length === 1) { a = q[0].a; v = 0; }
          else {
            const A = q[0], B = q[1], span = Math.max(1e-4, B.t - A.t); v = (B.a - A.a) / span;
            if (tq <= B.t) a = A.a + v * Math.max(0, tq - A.t);
            else { const L = q[q.length - 1], P = q[q.length - 2], vl = (L.a - P.a) / Math.max(1e-4, L.t - P.t), ex = tq - L.t; a = L.a + vl * Math.min(ex, HAND_EXTRA); v = ex < HAND_EXTRA ? vl : 0; }
          }
          tgt = a + this.handOff; tw = v; this.hT = tgt; this.hV = v;
        } else if (this.hChase) {   // #423
          if (this.handAge < 1.5 * this.hInt) this.hT += this.hV * dt; else this.hV = 0;   // reading late: hold where it got to
          tgt = this.hT; tw = this.hV;
        } else { tgt = this.handAng + this.handOff + this.handW * Math.min(this.handAge, HAND_LOOKAHEAD); tw = this.handW; }
        this.handAge += dt;
        let th = kH * (tgt - this.thr) + cH * (tw - this.wr);
        if (th > this.grip) { const x = (th - this.grip) / kH; this.handOff -= x; this.hT -= x; th = this.grip; }        // the record slides under the fingers
        else if (th < -this.grip) { const x = (th + this.grip) / kH; this.handOff -= x; this.hT -= x; th = -this.grip; }
        tr += th; disturbed = true;
      }
      const N = (mat ? MAT_MASS : this.mTot) * GRAV + (this.handOn ? HAND_DOWN : 0);
      const Ts = this.mat.muS * this.fricK * N * R_EFF, Tk = this.mat.muK * this.fricK * N * R_EFF;   // #423 PLATTER FRICTION
      if (this.stuck) {
        const a = (tp + tr) / (Ip + Ir), need = Ir * a - tr;   // torque the mat must pass to the record
        if (Math.abs(need) <= Ts) { this.wp += a * dt; this.wr = this.wp; this.matT = need; }
        else { this.stuck = false; this.slipDir = need > 0 ? 1 : -1; }
      }
      if (!this.stuck) {
        const rel = this.wp - this.wr;
        const dir = rel > 1e-9 ? 1 : rel < -1e-9 ? -1 : this.slipDir;
        const mt = dir * Tk;
        this.wp += (tp - mt) / Ip * dt; this.wr += (tr + mt) / Ir * dt; this.matT = mt;
        const nrel = this.wp - this.wr;
        if ((dir > 0 && nrel <= 0) || (dir < 0 && nrel >= 0)) {   // relative motion stopped: they grip again
          const w = (Ip * this.wp + Ir * this.wr) / (Ip + Ir); this.wp = this.wr = w; this.stuck = true;
        } else this.slipDir = dir;
        disturbed = true;
      }
    }
    // PLL phase memory (option, off by default): the angle term keeps what a touch cost and wins it back after.
    // Off: once the hands are off and the record grips again, the angle term returns to its quiet value, like a
    // PLL that has slipped cycles; the speed still recovers either way.
    if (on && !this.pll) {
      if (disturbed || this.shiftPending || this.spinW) this.wasDisturbed = true;
      else {
        if (this.wasDisturbed) { this.phi = this.quietPhi; this.wasDisturbed = false; }
        this.quietPhi += (this.phi - this.quietPhi) * 2e-4;
      }
    } else if (!on) { this.quietPhi = 0; this.wasDisturbed = false; }
    // static friction: a nearly stopped, untouched platter comes to rest instead of creeping, unless the cogging
    // detent pulls harder than the bearing holds (then it rocks into the detent and stops there, as KAB describes)
    if (!tm && !this.touch && !this.handOn && !this.spinW && (!this.hasRec || this.stuck) && Math.abs(this.wp) < 0.004 && Math.abs(tCog) <= P.bearing) {
      this.wp = 0; this.wr = 0;
    }
    this.thp += this.wp * dt; this.thr += this.wr * dt;
    if (this.handOn && ++this.hRc >= 32) { this.hRc = 0; this.hRingT[this.hRi] = this.thr; this.hRingW[this.hRi] = this.wr; this.hRi = (this.hRi + 1) & 511; if (this.hRn < 512) this.hRn++; }   // #829 last ~0.34 s of the held record
    return this.wr / W33;
  }
  // #829 let go of the record. RELEASE TIMING (owner): the DJ lets go on the beat he HEARS, which reached his ears late by
  // the audio output delay, and the hand reached us later still; so a cued record always started ~L late. Here the record
  // is put where it would be had it been let go L earlier: from the record's state L ago (history ring), the slipmat pulls
  // it up to speed for L (same friction as the step), and the difference goes on as a ~20 ms slide (shiftPending), with
  // the speed it would have now. Only for a record held still or moved slowly (cueing, back-cue rocking), never a scratch.
  releaseNow() {
    this.handOn = false; this.relAt = null; this.hq.length = 0;
    const L = this.relComp; this.relComp = 0; this.relShift = 0;
    if (!(L > 0) || !this.hasRec || this.model === 'legacy' || !this.len) return;
    let k = Math.round(L * sampleRate / 32); if (k > this.hRn) k = this.hRn; if (k < 2) return;
    let vmax = Math.abs(this.wr);
    for (let i = 1; i <= k; i++) { const v = Math.abs(this.hRingW[(this.hRi - i + 512) & 511]); if (v > vmax) vmax = v; }
    if (vmax > 0.6 * W33) return;
    const j = (this.hRi - k + 512) & 511; let th = this.hRingT[j], w = this.hRingW[j];
    const n = k * 32, dt = 1 / sampleRate, wp = this.wp, Ir = this.Ir;
    const Tk = this.mat.muK * this.fricK * this.mTot * GRAV * R_EFF;
    for (let i = 0; i < n; i++) {
      const rel = wp - w;
      if (rel > 1e-6 || rel < -1e-6) {
        const a = ((rel > 0 ? Tk : -Tk) - STYLUS_DRAG * this.needleGain * Math.tanh(w / 0.05)) / Ir, nw = w + a * dt;
        w = rel > 0 ? Math.min(nw, wp) : Math.max(nw, wp);
      }
      th += w * dt;
    }
    let delta = th - this.thr; const lim = n * dt * W33 * 1.5; if (delta > lim) delta = lim; else if (delta < -lim) delta = -lim;
    this.wr = w; this.stuck = Math.abs(w - wp) < 1e-6; if (!this.stuck) this.slipDir = wp > w ? 1 : -1;
    this.shiftPending += delta / W33 * this.srcRate; this.relShift = delta;
  }

  // VReal workflow: Vinyl Reality's kinematic pipeline (PlatterController -> PlatterModel -> SlipmatController).
  // Zero allocations per sample. Keeps this.wp / this.wr / this.thp / this.thr continuous for live A/B switching.
  stepVReal(dt) {
    // 1. PlatterController.Update: SmoothDamp(0.1s) on rim nudge delta
    {
      const omega = 20.0, x = omega * dt, exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const ch = this.vNudgeSmooth - this.vNudgeTarget, tmp = (this.vNudgeVel + omega * ch) * dt;
      this.vNudgeVel = (this.vNudgeVel - omega * tmp) * exp;
      this.vNudgeSmooth = this.vNudgeTarget + (ch + tmp) * exp;
    }
    // 2. PlatterSpindleController.UpdateController: SmoothDamp(0.1s) on wrist-twist spindle multiplier
    {
      const omega = 20.0, x = omega * dt, exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const ch = this.vSpinMult - this.vSpinTarget, tmp = (this.vSpinVel + omega * ch) * dt;
      this.vSpinVel = (this.vSpinVel - omega * tmp) * exp;
      this.vSpinMult = this.vSpinTarget + (ch + tmp) * exp;
    }
    // 3. PlatterModel.UpdateModel: linear MoveTowards motor torque / unpowered coast
    const rimMult = Math.max(0, 1 + this.vNudgeSmooth * this.nudgeK);
    const spinMult = Math.max(0, this.vSpinMult);
    if (!this.power) {
      const step = 0.55 * dt;   // unpowered coast-to-stop (~6.3 s from 33 1/3 rpm)
      if (Math.abs(this.wp) <= step) this.wp = 0; else this.wp -= Math.sign(this.wp) * step;
      if (this.nudgeLeft > 0) { this.nudgeLeft = 0; this.nudgeE = 0; }
    } else {
      let tgt = 0;
      if (this.motorOn) {
        tgt = this.speed * (1 + this.pitch) * W33 * rimMult * spinMult;
        if (this.nudgeLeft > 0) { tgt *= 1 + this.nudgeE; if (--this.nudgeLeft === 0) this.nudgeE = 0; }
      }
      const step = 5.0 * dt;   // motor start/stop ramp (~0.7 s to 33 1/3 rpm)
      const diff = tgt - this.wp;
      if (Math.abs(diff) <= step) this.wp = tgt; else this.wp += Math.sign(diff) * step;
    }
    // 4. SlipmatController: hand-on SmoothDampAngle(0.02s) scratching OR hand-off linear MoveTowards friction
    if (!this.hasRec && !this.handOn) {
      this.wr = this.wp; this.stuck = true;
    } else if (this.handOn) {
      const omega = 100.0, x = omega * dt, exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const prev = this.vHandAng, ch = prev - this.vHandTarget, tmp = (this.vHandVel + omega * ch) * dt;
      this.vHandVel = (this.vHandVel - omega * tmp) * exp;
      const next = this.vHandTarget + (ch + tmp) * exp;
      this.vHandAng = next;
      this.wr = (next - prev) / dt;
      this.stuck = false;
    } else {
      const baseFric = this.mat === MATS.rubber ? 90 : this.mat === MATS.felt ? 30 : 18;
      const step = baseFric * this.fricK * dt;
      const diff = this.wp - this.wr;
      if (Math.abs(diff) <= step) { this.wr = this.wp; this.stuck = true; }
      else { this.wr += Math.sign(diff) * step; this.stuck = false; }
    }
    this.thp += this.wp * dt; this.thr += this.wr * dt;
    this.load = 0; this.matT = 0;
    return this.wr / W33;
  }

  // pre-#120 behaviour, unchanged: the record rate IS the platter speed, fixed ramps
  stepLegacy(dt, handK, touchK) {
    if (this.holding) this.rate += (this.handRate - this.rate) * handK;
    else if (this.touch) {
      const motor = this.motorOn ? this.speed * (1 + this.pitch) : this.rate;
      const target = motor + TOUCH_GRIP * (this.touchRate - motor);
      this.rate += (target - this.rate) * touchK;
    } else {
      const on = this.motorOn && this.power;
      const target = on ? this.speed * (1 + this.pitch) : 0;
      const step = (target > this.rate ? (this.windUp ? WINDUP : ACCEL) : (on ? ACCEL : this.power ? BRAKE : COAST)) * dt;
      if (Math.abs(target - this.rate) <= step) { this.rate = target; this.windUp = false; }
      else this.rate += Math.sign(target - this.rate) * step;
    }
    let r = this.rate;
    if (this.nudgeLeft > 0) { r *= 1 + this.nudgeE; if (--this.nudgeLeft === 0) this.nudgeE = 0; }
    this.wp = this.wr = r * W33; this.thp += this.wp * dt; this.thr = this.thp; this.load = 0; this.matT = 0; this.stuck = true;
    return r;
  }
}

class Decks extends AudioWorkletProcessor {
  constructor() {
    super();
    this.d = [new Deck(), new Deck()];
    this.frame = 0;
    this.port.onmessage = (e) => this.onMsg(e.data);
  }

  onMsg(m) {
    if (m.type === 'physics') { for (const d of (m.deck == null ? this.d : [this.d[m.deck]])) this.setPhysics(d, m); return; }
    const d = this.d[m.deck];
    switch (m.type) {
      case 'load':
        d.L = m.L; d.R = m.R; d.len = m.L.length; d.srcRate = m.rate;
        d.split = !!m.split; d.pos = m.startFrame || 0; d.needle = false; d.needleGain = 0;
        d.nudgeE = 0; d.nudgeLeft = 0; d.shiftPending = 0; d.spinPend = 0;
        d.hasRec = true;
        break;
      case 'unload':
        d.L = d.R = null; d.len = 0; d.pos = 0; d.needle = false;
        break;
      case 'record':   // a record put on / taken off the platter (#120). It lands still; the mat pulls it up to speed.
        d.hasRec = !!m.on; d.handOn = false; d.holding = false; d.relAt = null; d.relComp = 0;
        if (d.hasRec) { d.is7 = m.size === 7; d.setRecord(d.is7 ? 0.040 : (d.massSetting || 0.18), d.is7 ? 0.0873 : REC_R, d.is7 ? 0.0191 : HOLE_R); }   // #261 a 45 weighs ~40 g
        if (d.hasRec) { d.wr = m.w != null ? m.w * W33 : 0; d.thr = d.thp; d.stuck = Math.abs(d.wr - d.wp) < 1e-6; }
        else { d.wr = d.wp; d.stuck = false; }
        break;
      case 'set':
        if (m.key === 'motorOn' && !m.value && d.motorOn && d.power) d.braking = true;   // STOP: electronic brake
        if (m.key === 'motorOn' && m.value && !d.motorOn) d.starting = true;
        if (m.key === 'power' && !m.value) d.braking = false;
        d[m.key] = m.value;
        break;
      case 'touch':
        d.touch = m.active; d.touchRate = m.rate; if (m.force != null) d.touchF = m.force;
        d.vNudgeTarget = m.active && m.vNudge != null ? m.vNudge : 0;
        break;
      case 'hand':
        if (d.workflow === 'vreal') {
          d.holding = m.holding; d.handRate = m.rate || 0;
          if (m.holding) {
            const a = m.ang || 0;
            if (!d.vHandInit) { d.vHandAng = d.thr; d.vHandOff = d.thr - a; d.vHandTarget = d.thr; d.vHandVel = d.wr; d.vHandInit = true; }
            else d.vHandTarget = a + d.vHandOff;
            d.handOn = true;
          } else {
            d.handOn = false; d.vHandInit = false; d.vHandVel = 0; d.relAt = null;
          }
          break;
        }
        d.holding = m.holding; d.handRate = m.rate || 0;
        if (m.holding) {
          if (d.relAt != null) { d.relAt = null; d.relComp = 0; }   // #829 grabbed again before a stamped release played out
          if (!d.handOn) { d.hRn = 0; d.hRc = 0; }
          const w = (m.rate || 0) * W33;
          if (m.ang != null) {
            if (m.t != null) {   // #423 stamped reading
              const ts = m.t / 1000, off = d.hClock - ts;
              d.hOff = d.hOff == null || !d.handOn ? off : Math.min(off, d.hOff + 2e-4);
              if (!d.handOn) d.hq.length = 0;
              d.hq.push({ t: ts, a: m.ang }); if (d.hq.length > 12) d.hq.shift();
            } else d.hq.length = 0;
            if (!d.handOn) { d.handOff = d.thr - m.ang; d.hT = d.thr; d.hV = d.wr; }   // grab: no jump, the record is held where it is
            else {   // #423 chase the new reading over one frame interval, aimed HAND_PRED of a frame ahead
              d.hInt += (Math.min(0.05, Math.max(0.005, d.handAge)) - d.hInt) * 0.2;
              d.hV = (m.ang + d.handOff + HAND_PRED * w * d.hInt - d.hT) / d.hInt;
            }
            d.hChase = true; d.handAng = m.ang;
          } else { d.hChase = false; if (!d.handOn) { d.handOff = d.thr; d.handAng = 0; } else d.handAng += d.handW * d.handAge; }
          d.handW = w; d.handAge = 0; d.handOn = true;
          if (m.grip != null) d.grip = m.grip;
        } else {
          if (m.throwRate !== undefined) { d.handOn = false; d.relAt = null; d.rate = m.throwRate; d.wr = m.throwRate * W33; d.stuck = false; break; }
          d.relComp = m.comp > 0 ? Math.min(0.25, m.comp) : 0;   // #829 RELEASE TIMING (s)
          if (d.handOn && m.t != null && d.hq.length && d.hOff != null) { d.relAt = m.t / 1000; d.relWait = 0; }   // played out on the audio clock
          else d.releaseNow();
        }
        break;
      case 'seek':
        if (d.len) d.pos = Math.max(0, Math.min(d.len - 1, m.time * d.srcRate));
        break;
      case 'phase': this.phase(m, m.maxE || 0.08); break;
      case 'shift':   // spindle twist (#105): move the record by m.delta seconds over the mat; the motor keeps running
        // #319 (owner: a real spindle is part of the platter): the twist turns the PLATTER, so the strobe dots, the
        // record (through the mat), the heard speed and the readouts all move with it, and the servo fights it.
        // The legacy model keeps the old record-only shift.
        if (d.model === 'legacy') { if (d.len) d.shiftPending = (d.shiftPending || 0) + m.delta * d.srcRate; }
        else d.spinPend += m.delta * W33;
        break;
      case 'spin':   // #322 fingers pinching the spindle: active, and how fast they turn (1 = 33 1/3 rpm)
        d.spinOn = !!m.active; d.spinRate = m.rate || 0;
        d.vSpinTarget = m.active && m.vSpin != null ? Math.max(0, m.vSpin) : 1;
        break;
      case 'needleDrag':
        if (m.active === true) { d.drag = true; d.dragPending = 0; d.dragAcc = 0; }
        else if (m.active === false) { d.drag = false; d.dragPending = 0; d.dragAcc = 0; }
        if (m.delta && d.drag && d.len) d.dragPending += m.delta * d.srcRate;
        break;
    }
  }

  setPhysics(d, m) {
    if (m.model && (m.model === 'legacy' || PROFILES[m.model])) {
      const was = d.model; d.model = m.model;
      if (m.model !== 'legacy') d.P = PROFILES[m.model];
      if (was === 'legacy' && m.model !== 'legacy') { d.wp = d.wr = d.rate * W33; d.stuck = true; d.phi = 0; d.refCur = d.wp; }
      if (m.model === 'legacy') d.rate = d.wr / W33;
    }
    if (m.mat && MATS[m.mat]) d.mat = MATS[m.mat];
    if (m.recMass) { d.massSetting = m.recMass; if (!d.is7) d.setRecord(m.recMass); }   // #261 a 45 keeps its own weight
    if (m.pll != null) d.pll = !!m.pll;
    if (m.fricK != null) d.fricK = m.fricK; if (m.nudgeK != null) d.nudgeK = m.nudgeK; if (m.spinK != null) d.spinK = m.spinK;   // #423
    if (m.workflow && (m.workflow === 'original' || m.workflow === 'vreal') && d.workflow !== m.workflow) {
      d.workflow = m.workflow;
      d.vNudgeTarget = 0; d.vNudgeSmooth = 0; d.vNudgeVel = 0;
      d.vSpinTarget = 1; d.vSpinMult = 1; d.vSpinVel = 0;
      d.vHandInit = false; d.vHandVel = 0;
      d.phi = 0; d.refCur = d.wp; d.wasDisturbed = false;
    }
  }

  // LOCK phase step (#116): nudge-only, to the NEAREST beat. Beat positions come from the DJ's BEAT 1 taps
  // (m.beat1[k], seconds into the file) and each track's BPM (m.bpm[k]); no Rekordbox grid. The lead keeps its
  // phase; the follower's motor runs up to maxE faster/slower for as long as it takes to close the gap (#120: the
  // nudge goes through the motor's reference, whose angle term makes the platter land on it exactly).
  phase(m, maxE) {
    const lead = m.lead, L = this.d[lead], F = this.d[1 - lead];
    const aL = m.beat1[lead], aF = m.beat1[1 - lead], bpmL = m.bpm[lead], bpmF = m.bpm[1 - lead];
    const ok = L.len && F.len && aL != null && aF != null && bpmL > 0 && bpmF > 0 && Math.abs(L.wr / W33) > 0.3 && Math.abs(F.wr / W33) > 0.3 && !F.holding && !F.handOn;
    if (!ok) { this.port.postMessage({ type: 'phaseDone', ok: false }); return; }
    const bL = (L.pos / L.srcRate - aL) * bpmL / 60, bF = (F.pos / F.srcRate - aF) * bpmF / 60;
    let dph = (bL - bF) - Math.floor(bL - bF);       // 0..1
    if (dph >= 0.5) dph -= 1;                          // -0.5..0.5, + means follower is behind
    const eff = bpmF * F.wr / W33;                     // follower beats per minute right now
    let e, T;
    if (Math.abs(dph) <= maxE) { e = dph; T = 60 / eff; }
    else { e = Math.sign(dph) * maxE; T = Math.abs(dph) * 60 / (maxE * eff); }
    F.nudgeE = e; F.nudgeLeft = Math.round(T * sampleRate);
    this.port.postMessage({ type: 'phaseDone', ok: true, offset: dph, seconds: T, follower: 1 - lead, bend: e });
  }

  process(inputs, outputs) {
    const dt = 1 / sampleRate;
    const handK = 1 - Math.exp(-dt / HAND_TAU);
    const touchK = 1 - Math.exp(-dt / TOUCH_TAU);
    const needleK = 1 - Math.exp(-dt / NEEDLE_TAU);
    for (let k = 0; k < 2; k++) {
      const d = this.d[k];
      const out = outputs[k]; const oL = out[0], oR = out[1] || out[0];
      const n = oL.length;
      let peak = 0;
      for (let s = 0; s < n; s++) {
        const r = d.step(dt, handK, touchK);
        if (d.shiftPending) {   // spread over ~20 ms like the needle drag: the record slides over the mat
          const take = d.shiftPending * DRAG_K; d.shiftPending -= take; if (Math.abs(d.shiftPending) < 0.5) d.shiftPending = 0;
          d.pos = Math.max(0, d.pos + take); d.thr += take / d.srcRate * W33;
        }

        d.needleGain += ((d.needle && d.len ? 1 : 0) - d.needleGain) * needleK;
        // Dragged needle: the hand's movement arrives in bursts (one message per video frame), so spread it
        // over ~20 ms. Every groove crossed jumps the playhead one revolution of audio (1.8 s) with a click;
        // fast drags add surface-scrape noise and the music is tracked more weakly.
        let scrape = 0, dragDuck = 1;
        if (d.drag && d.len) {
          const revF = d.srcRate / REV_PER_SEC;
          const take = d.dragPending * DRAG_K; d.dragPending -= take; d.dragAcc += take;
          while (d.dragAcc >= revF) { d.dragAcc -= revF; d.pos = Math.min(d.len + 1, d.pos + revF); d.click = 1; }
          while (d.dragAcc <= -revF) { d.dragAcc += revF; d.pos = Math.max(0, d.pos - revF); d.click = 1; }
          d.gps += (Math.abs(take) / revF * sampleRate - d.gps) * 0.002;        // grooves per second, smoothed
          const amt = Math.min(1, d.gps / 60);
          const w = Math.random() * 2 - 1; d.hp = 0.6 * d.hp + w; d.nz = w - d.hp * 0.4;   // bright noise
          scrape = (d.nz * 0.1 * amt + (Math.random() - 0.5) * d.click * 0.5) * d.needleGain;
          d.click *= 0.93;
          dragDuck = 1 / (1 + d.gps / 40);
        } else d.gps = 0;
        let l = 0, rr = 0;
        if (d.len && d.needleGain > 1e-4 && d.pos >= d.len - 2) {
          // run-out groove: silence, plus the soft click of the locked groove once per revolution
          const rev = Math.floor((d.pos - d.len) / d.srcRate * REV_PER_SEC);
          if (rev !== d.lastRev) { d.lastRev = rev; d.tick = 1; }
          if (d.tick > 0.001) { l = rr = (Math.random() - 0.5) * 0.05 * d.tick * d.needleGain; d.tick *= 0.985; }
        } else if (d.len && d.needleGain > 1e-4) {
          l = d.sample(d.L, d.pos) * d.needleGain;
          rr = d.sample(d.R, d.pos) * d.needleGain;
          {   // #320 velocity cartridge + RIAA at the record's real speed relative to the deck's set speed (no allocations)
            const nom = d.speed * (1 + d.pitch) || 1, rn = r / nom, ar = Math.max(0.01, Math.abs(rn)), g = rn < 0 ? -ar : ar;
            // sections (1 + s a)/(1 + s b), bilinear: y = b0 x + b1 x1 - a1 y1
            const a0 = RIAA_T[0] / ar * BIL_K, c0 = RIAA_T[0] * BIL_K, n0 = 1 / (1 + c0);
            const a1_ = RIAA_T[1] / ar * BIL_K, c1 = RIAA_T[1] * BIL_K, n1 = 1 / (1 + c1);
            const a2 = RIAA_T[2] * BIL_K, c2 = RIAA_T[2] / ar * BIL_K, n2 = 1 / (1 + c2);
            const p0 = (1 + a0) * n0, q0 = (1 - a0) * n0, f0 = (1 - c0) * n0;
            const p1 = (1 + a1_) * n1, q1 = (1 - a1_) * n1, f1 = (1 - c1) * n1;
            const p2 = (1 + a2) * n2, q2 = (1 - a2) * n2, f2 = (1 - c2) * n2;
            const z = d.rz;
            for (let ch = 0; ch < 2; ch++) {
              const o = ch * 6; let x = ch ? rr : l, y;
              y = p0 * x + q0 * z[o] - f0 * z[o + 1]; z[o] = x; z[o + 1] = y; x = y;
              y = p1 * x + q1 * z[o + 2] - f1 * z[o + 3]; z[o + 2] = x; z[o + 3] = y; x = y;
              y = p2 * x + q2 * z[o + 4] - f2 * z[o + 5]; z[o + 4] = x; z[o + 5] = y;
              if (ch) rr = y * g; else l = y * g;
            }
          }
          const p = d.panS += (d.pan - d.panS) * PAN_K;
          const gL = p > 0 ? 1 - p : 1, gR = p < 0 ? 1 + p : 1;
          if (d.split) { const m = l * gL + rr * gR; l = m; rr = m; }
          else { l *= gL; rr *= gR; }
        }
        if (scrape || dragDuck !== 1) { l = l * dragDuck + scrape; rr = rr * dragDuck + scrape; }
        oL[s] = l; oR[s] = rr;
        const a = Math.abs(l) > Math.abs(rr) ? Math.abs(l) : Math.abs(rr);
        if (a > peak) peak = a;
        if (d.len) {
          d.pos += r * d.srcRate * dt * (d.wobble ? 1 + d.wobble * Math.cos(d.thr - d.wobPh) : 1);   // #260 wow
          if (d.pos < 0) d.pos = 0;
          // past the last sample the stylus is in the locked run-out groove: the record keeps turning
          if (d.pos > d.len + d.srcRate * 36000) d.pos = d.len;
        }
      }
      d.lastLevel = peak;
    }
    this.frame += outputs[0][0].length;
    if (this.frame >= sampleRate / 60) {
      this.frame = 0;
      this.port.postMessage({
        type: 'state', time: currentTime,
        decks: this.d.map(d => ({
          pos: d.len ? d.pos / d.srcRate : 0, rate: d.wr / W33, needle: d.needle, nudging: d.nudgeLeft > 0,
          prate: d.wp / W33, pang: d.thp, rang: d.thr, rec: d.hasRec, slip: d.hasRec && !d.stuck ? (d.wp - d.wr) / W33 : 0,
          load: d.load, matT: d.matT, model: d.model,
        })),
      });
    }
    return true;
  }
}

registerProcessor('vire-decks', Decks);

// Master limiter (owner, #111). Replaces the DynamicsCompressorNode, which is not a brick-wall: at 2 ms attack /
// 100 ms release it modulated the gain inside each bass cycle (audible distortion) and still let peaks through
// to the output, where they clipped. This one looks 5 ms ahead, so the gain is already down when a peak
// arrives; holds it for the lookahead; releases slowly (250 ms, slower than any bass cycle); stereo-linked. A
// soft knee just under the ceiling catches anything the smoothing leaves, so the output never exceeds 1.0.
class Limiter extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ceil = Math.pow(10, -1 / 20);                  // -1 dBFS
    this.L = Math.max(1, Math.round(0.005 * sampleRate));
    this.buf = [new Float32Array(this.L), new Float32Array(this.L)]; this.w = 0;
    this.held = 1; this.hold = 0; this.g = 1;
    this.attK = 1 - Math.exp(-1 / (this.L / 5));       // reaches the held gain well within the lookahead
    this.relK = 1 - Math.exp(-1 / (0.25 * sampleRate));
    this.gr = 0; this.frame = 0;
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0]; if (!out || !out.length) return true;
    const iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), oL = out[0], oR = out[1] || out[0], n = oL.length;
    const c = this.ceil, K = 0.94, L = this.L, bL = this.buf[0], bR = this.buf[1];
    let minG = 1;
    for (let s = 0; s < n; s++) {
      const xl = iL ? iL[s] : 0, xr = iR ? iR[s] : 0;
      const pk = Math.max(Math.abs(xl), Math.abs(xr)), req = pk > c ? c / pk : 1;
      if (req <= this.held) { this.held = req; this.hold = L; }
      else if (this.hold > 0) this.hold--;
      else this.held += (req - this.held) * this.relK;
      this.g += (this.held - this.g) * (this.held < this.g ? this.attK : this.relK);
      const w = this.w, dl = bL[w], dr = bR[w]; bL[w] = xl; bR[w] = xr; this.w = (w + 1) % L;
      let yl = dl * this.g, yr = dr * this.g;
      const sc = v => { const a = Math.abs(v); if (a <= K) return v; const t = K + (1 - K) * Math.tanh((a - K) / (1 - K)); return v < 0 ? -t : t; };
      oL[s] = sc(yl); if (oR !== oL) oR[s] = sc(yr);
      if (this.g < minG) minG = this.g;
    }
    this.gr = Math.max(-20 * Math.log10(minG), this.gr * 0.95);
    if ((this.frame += n) >= sampleRate / 20) { this.frame = 0; this.port.postMessage({ gr: this.gr }); }
    return true;
  }
}
registerProcessor('vire-limiter', Limiter);

// LOOPER (owner): samples up to 30 s of the channel(s) that have CUE on, taken after the channel's TRIM and before its
// EQ / filter / fader / crossfader (input k = channel k), then plays the same audio back in a loop on that channel's
// output (output k), which audio.js feeds into the strip ahead of the EQ, so the loop gets that channel's EQ, filter,
// fader and crossfader like a deck would. Messages in: rec { mask: [bool, bool] } (start sampling those channels),
// play (stop sampling, loop what was sampled), stop. Message out: looper { state, len } when the state changes by
// itself (30 s full: straight into the loop; a sample under 0.25 s is dropped). A 4 ms fade at the loop seam takes the click out.
// LOOPER (#458, #470): up to 30 s of the cued channel(s), taken after TRIM. States: empty | rec | play | stop (loop kept,
// armed). In / out points (a, b, samples) set the played part; 4 ms seam fade at in and out; stop / clear fade out over
// 6 ms (no click). After a take the recorded audio goes to the main thread once ('data') for the waveform and the slots.
class Looper extends AudioWorkletProcessor {
  constructor() {
    super();
    this.max = Math.round(30 * sampleRate);
    this.buf = [null, null];                 // per channel: [L, R]
    this.mask = [false, false];
    this.state = 'empty';
    this.w = 0; this.len = 0; this.r = 0; this.a = 0; this.b = 0;
    this.fade = Math.max(1, Math.round(0.004 * sampleRate));
    this.outF = Math.max(1, Math.round(0.006 * sampleRate)); this.out = 0; this.after = null;   // stop / clear fade
    this.posT = 0;
    // #1007 PADS: slots 2 to 4 fired one-shot over the bed (the main loop). Per pad: its audio and one voice; a restart
    // fades the old voice out over 4 ms while the new one starts. q = beats in the bed's IN..OUT (0 = no quantize).
    this.pads = [null, null, null];
    this.pv = [0, 1, 2].map(() => ({ on: false, p: 0, rt: 1, wait: 0, old: -1, ort: 1, oldF: 0, end: 0, seq: false, cut: -1 }));
    // #1013 AIR DAW: the arrangement (clips on the VOX lanes, fired against the bed's playhead, sample-exact) and the
    // master IN / OUT that the bed loops between. Positions are samples from the bed's own start (this.a).
    this.arr = { on: false, clips: [], mi: 0, mo: 0 };
    this.br = 1; this.lr = [1, 1, 1]; this.fresh = true; this.aud = [null, null, null];   // #1020 a clip held in the AIR DAW: { s, e } pad samples, looped while held   // #1018 bed rate (master BPM / bed BPM) and each VOX lane's rate for live taps (varispeed, like a record)
    this.vt = [1, 1, 1, 1]; this.vs = [1, 1, 1, 1]; this.vk = 1 - Math.exp(-1 / (0.012 * sampleRate));   // #1016 AIR DAW lane volumes (BED, VOX 1-3), eased ~12 ms
    // #1015 GRAB: a second recorder for the AIR DAW's armed VOX lane, running alongside the bed. While armed it keeps the
    // last 0.5 s of the cue channel in a ring (pre-roll: the hand presses LOOP after the record is let go).
    this.gr = { arm: false, k: 0, on: false, pre: Math.round(0.5 * sampleRate), ring: null, rw: 0, rn: 0, buf: null, w: 0, pk: 0, pkN: 0, pkLo: 0, pkHi: 0, pkOut: [], pkT: 0 };
    this.port.onmessage = e => this._msg(e.data);
  }
  _padFire(i, q, win) {
    const P = this.pads[i], v = this.pv[i]; if (!P) return;
    if (v.on && v.wait <= 0) { v.old = v.p; v.ort = v.rt; v.oldF = this.fade; } else { v.old = -1; v.oldF = 0; }
    let off = 0, wait = 0; const br = this.br, lr = this.lr[i];
    if (q > 0 && this.state === 'play' && this.b - this.a > 64) {   // light quantize: only within win of a beat of the bed
      const bl = (this.b - this.a) / q, ph = (this.r - this.a) % bl, w = win * bl;
      if (ph <= w * 0.5) off = Math.round(ph / br * lr); else if (bl - ph <= w) wait = Math.round((bl - ph) / br);   // #1018 bed samples -> real samples -> pad samples   // late taps jump in by at most half the window (keeps the vocal's attack)
    }
    v.p = Math.min(P.b - 1, P.a + off); v.rt = lr; v.wait = wait; v.on = true; v.fin = off ? 0 : Math.max(1, Math.round(0.002 * sampleRate)); v.fi = 0;
    v.end = P.b; v.seq = false; v.cut = -1;   // #1013 a live tap: the whole sample, and it cuts a sequenced clip on this lane
    let pos = null;   // #1013 where on the timeline the sound starts (seconds from the bed's start), for REC ARRANGE
    if (this.state === 'play') { const la = this._la(), lb = this._lb(), L = lb - la; let x = this.r + (wait - off / lr) * br; if (L > 0) x = la + (((x - la) % L) + L) % L; pos = (x - this.a) / sampleRate; }
    this.port.postMessage({ type: 'pad', i, on: true, wait, off, pos });
  }
  _la() { return Math.min(this.b - 64, this.a + Math.max(0, this.arr.mi | 0)); }   // #1013 master IN / OUT (absolute samples)
  _lb() { const mo = this.arr.mo | 0; return mo > 0 ? Math.max(this._la() + 64, Math.min(this.b, this.a + mo)) : this.b; }
  _seqFire(c, s) {   // #1013 a sequenced clip starts at sample s of this block
    const P = this.pads[c.l], v = this.pv[c.l]; if (!P) return;
    if (v.on && v.wait <= 0) { v.old = v.p; v.ort = v.rt; v.oldF = this.fade; } else { v.old = -1; v.oldF = 0; }
    v.rt = c.r || 1; v.p = Math.max(P.a, Math.min(P.b - 1, P.a + (c.s | 0))); v.end = Math.max(v.p + 64, Math.min(P.b, P.a + (c.e | 0)));
    v.wait = s; v.on = true; v.seq = true; v.cut = -1; v.fin = Math.max(1, Math.round(0.002 * sampleRate)); v.fi = 0;
    this.port.postMessage({ type: 'pad', i: c.l, on: true, seq: true });
  }
  _pads(outputs, n) {
    for (let i = 0; i < 3; i++) {
      const P = this.pads[i], v = this.pv[i]; if (!P || (!v.on && v.oldF <= 0)) continue;
      const E = v.end > 0 ? Math.min(v.end, P.b) : P.b, F = Math.min(this.fade, (E - P.a) >> 1);
      const vi = i + 1;
      for (let s = 0; s < n; s++) {
        this.vs[vi] += (this.vt[vi] - this.vs[vi]) * this.vk; const lv = this.vs[vi];
        const add = (pos, gain0) => { const gain = gain0 * lv, i0 = pos | 0, f = pos - i0, i1 = Math.min(P.len - 1, i0 + 1); for (let k = 0; k < 2; k++) { const bf = P.bufs[k]; if (!bf || !outputs[k] || !outputs[k][0]) continue; const oL = outputs[k][0], oR = outputs[k][1] || oL, a0 = bf[0], a1 = bf[1]; oL[s] += (a0[i0] + (a0[i1] - a0[i0]) * f) * gain; if (oR !== oL) oR[s] += (a1[i0] + (a1[i1] - a1[i0]) * f) * gain; } };   // #1018 varispeed: linear interpolation
        if (v.oldF > 0 && v.old >= 0 && v.old < P.b - 1) { add(v.old, v.oldF / this.fade); v.old += v.ort; v.oldF--; }
        if (!v.on) continue;
        if (v.cut === s) { if (v.wait <= 0) { v.old = v.p; v.oldF = this.fade; } v.on = false; v.cut = -1; this.port.postMessage({ type: 'pad', i, on: false }); continue; }   // #1013 the loop wrapped past OUT: a sequenced clip stops there
        if (v.wait > 0) { v.wait--; continue; }
        let g = E - v.p <= F ? (E - v.p) / F : 1;
        if (v.fi < v.fin) { g *= v.fi / v.fin; v.fi++; }
        add(v.p, g);
        if ((v.p += v.rt) >= E - 1) {
          const H = this.aud[i];
          if (H) { v.old = v.p - v.rt; v.ort = v.rt; v.oldF = this.fade; v.p = H.s; v.end = H.e; v.fi = 0; v.fin = Math.max(1, Math.round(0.002 * sampleRate)); v.seq = false; }   // #1020 held: round again, crossfaded
          else { v.on = false; this.port.postMessage({ type: 'pad', i, on: false }); }
        }
      }
    }
  }
  _say() { this.port.postMessage({ type: 'looper', state: this.state, len: this.len / sampleRate, a: this.a, b: this.b, n: this.len, mask: this.mask }); }
  _msg(m) {
    if (m.type === 'rec') {
      this.mask = [!!(m.mask && m.mask[0]), !!(m.mask && m.mask[1])];
      for (let k = 0; k < 2; k++) if (this.mask[k] && !this.buf[k]) this.buf[k] = [new Float32Array(this.max), new Float32Array(this.max)];
      this.w = 0; this.len = 0; this.r = 0; this.a = 0; this.b = 0; this.out = 0; this.state = 'rec'; this._say();
    } else if (m.type === 'play') {
      if (this.state === 'rec') this._endRec();
      else if (this.state === 'stop' && this.len) { this.r = this.a; this.out = 0; this.state = 'play'; this.fresh = true; this._say(); }
    } else if (m.type === 'stop') {
      if (this.state === 'play') { this.out = this.outF; this.after = 'stop'; }
      else if (this.state === 'rec') this._endRec(true);
    } else if (m.type === 'clear') {
      if (this.state === 'play') { this.out = this.outF; this.after = 'empty'; }
      else { this.state = 'empty'; this.len = 0; this._say(); }
    } else if (m.type === 'region') {
      const a = Math.max(0, Math.min(this.len - 64, m.a | 0)), b = Math.max(a + 64, Math.min(this.len, m.b | 0));
      this.a = a; this.b = b; if (this.r < a || this.r >= b) this.r = a;
    } else if (m.type === 'arr') {   // #1013 { on, clips: [{ l, at, s, e }] (samples), mi, mo }
      this.arr = { on: !!m.on, clips: (m.clips || []).filter(c => c.l >= 0 && c.l < 3).map(c => ({ l: c.l | 0, at: c.at | 0, s: c.s | 0, e: c.e | 0, r: Math.max(0.5, Math.min(2, +c.r || 1)) })), mi: m.mi | 0, mo: m.mo | 0 };
      this.br = Math.max(0.5, Math.min(2, +m.br || 1)); if (Array.isArray(m.lr)) for (let j = 0; j < 3; j++) this.lr[j] = Math.max(0.5, Math.min(2, +m.lr[j] || 1));   // #1018
      if (Array.isArray(m.vol)) for (let j = 0; j < 4; j++) this.vt[j] = Math.max(0, Math.min(1.5, +m.vol[j] || 0));
      if (this.state === 'play') { const la = this._la(), lb = this._lb(); if (this.r < la || this.r >= lb) this.r = la; }
    } else if (m.type === 'grabArm') {   // #1015 { on, k: channel 0 = A, 1 = B }
      const G = this.gr; G.arm = !!m.on; G.k = m.k ? 1 : 0;
      if (G.arm && !G.ring) G.ring = [new Float32Array(G.pre), new Float32Array(G.pre)];
      if (!G.arm) G.rn = 0;
    } else if (m.type === 'grabStart') {
      const G = this.gr; if (!G.ring) G.ring = [new Float32Array(G.pre), new Float32Array(G.pre)];
      if (!G.buf) G.buf = [new Float32Array(this.max), new Float32Array(this.max)];
      G.k = m.k ? 1 : 0; G.w = 0;
      const n = Math.min(G.rn, G.pre);   // the pre-roll first, oldest sample first
      for (let i = 0; i < n; i++) { const j = (G.rw - n + i + G.pre) % G.pre; G.buf[0][i] = G.ring[0][j]; G.buf[1][i] = G.ring[1][j]; }
      G.w = n; G.preN = n; G.on = true; G.pkN = 0; G.pkLo = 0; G.pkHi = 0; G.pkOut = []; G.pkT = 0;
      this.port.postMessage({ type: 'grab', on: true, pre: n / sampleRate });
    } else if (m.type === 'grabStop') { this._grabEnd();
    } else if (m.type === 'padLoad') {   // #1007 { i, len, a, b, bufs: [[L, R] | null, ...] } (transferred)
      const i = m.i | 0; if (i < 0 || i > 2) return;
      this.pads[i] = m.len ? { len: m.len, a: Math.max(0, m.a | 0), b: Math.min(m.len, m.b || m.len), bufs: m.bufs } : null;
      if (!this.pads[i]) { this.pv[i].on = false; this.pv[i].oldF = 0; }
    } else if (m.type === 'aud') {   // #1020 { i, on, r, s, e (pad samples), q (bed beats) }: hear a clip while it is stretched
      const i = m.i | 0, P = this.pads[i], v = this.pv[i]; if (i < 0 || i > 2 || !P) return;
      if (!m.on) { this.aud[i] = null; if (v.on && v.aud) { if (v.wait <= 0) { v.old = v.p; v.ort = v.rt; v.oldF = this.fade; } v.on = false; v.wait = 0; this.port.postMessage({ type: 'pad', i, on: false }); } v.aud = false; return; }
      const r = Math.max(0.5, Math.min(2, +m.r || 1)), s = Math.max(P.a, Math.min(P.b - 65, P.a + (m.s | 0))), e = Math.max(s + 64, Math.min(P.b, P.a + (m.e | 0)));
      this.aud[i] = { s, e }; v.rt = r;   // whatever is sounding on the lane follows the hand at once
      if (!v.on) {
        let wait = 0; const q = +m.q || 0;
        if (q > 0 && this.state === 'play' && this.b - this.a > 64) { const bl = (this.b - this.a) / q, ph = (this.r - this.a) % bl; wait = Math.round((bl - ph) / this.br); }   // starts on the next beat of the bed
        v.old = -1; v.oldF = 0; v.p = s; v.end = e; v.wait = wait; v.on = true; v.aud = true; v.seq = false; v.cut = -1; v.fin = Math.max(1, Math.round(0.002 * sampleRate)); v.fi = 0;
        this.port.postMessage({ type: 'pad', i, on: true });
      }
    } else if (m.type === 'padFire') { this._padFire(m.i | 0, +m.q || 0, +m.w || 0);
    } else if (m.type === 'padStop') { this.pv.forEach((v, i) => { if (m.i >= 0 && i !== m.i) return; if (v.on) { if (v.wait <= 0) { v.old = v.p; v.oldF = this.fade; } this.port.postMessage({ type: 'pad', i, on: false }); } v.on = false; v.wait = 0; });   // #1012 m.i = one pad, else all; 4 ms fade-out
    } else if (m.type === 'load') {   // a saved loop: { mask, len, a, b, bufs: [[L, R] | null, [L, R] | null] } -> armed (stop)
      const len = Math.min(this.max, m.len | 0);
      this.mask = [!!m.bufs[0], !!m.bufs[1]];
      for (let k = 0; k < 2; k++) {
        if (!m.bufs[k]) continue;
        if (!this.buf[k]) this.buf[k] = [new Float32Array(this.max), new Float32Array(this.max)];
        this.buf[k][0].set(m.bufs[k][0].subarray(0, len)); this.buf[k][1].set((m.bufs[k][1] || m.bufs[k][0]).subarray(0, len));
      }
      this.len = len; this.a = Math.max(0, Math.min(len - 64, m.a | 0)); this.b = Math.max(this.a + 64, Math.min(len, m.b || len));
      this.r = this.a; this.out = 0; this.state = 'stop'; this._say();
    }
  }
  _grabEnd() {   // #1015
    const G = this.gr; if (!G.on) return; G.on = false;
    const L = G.buf[0].slice(0, G.w), R = G.buf[1].slice(0, G.w);
    this.port.postMessage({ type: 'grabData', k: G.k, len: G.w, pre: G.preN, sr: sampleRate, L, R }, [L.buffer, R.buffer]);
  }
  _grab(inputs, n) {   // #1015 the ring while armed, the take while grabbing; peaks (min / max per 256 samples) ~10 a second
    const G = this.gr; if (!G.arm && !G.on) return;
    const inp = inputs[G.k], iL = inp && inp[0], iR = inp && (inp[1] || inp[0]);
    if (!G.on) { for (let s = 0; s < n; s++) { G.ring[0][G.rw] = iL ? iL[s] : 0; G.ring[1][G.rw] = iR ? iR[s] : 0; if (++G.rw >= G.pre) G.rw = 0; } G.rn = Math.min(G.pre, G.rn + n); return; }
    const take = Math.min(n, this.max - G.w);
    for (let s = 0; s < take; s++) {
      const l = iL ? iL[s] : 0, r = iR ? iR[s] : 0; G.buf[0][G.w] = l; G.buf[1][G.w] = r; G.w++;
      const v = (l + r) * 0.5; if (v < G.pkLo) G.pkLo = v; if (v > G.pkHi) G.pkHi = v;
      if (++G.pkN >= 256) { G.pkOut.push(G.pkLo, G.pkHi); G.pkN = 0; G.pkLo = 0; G.pkHi = 0; }
    }
    if ((G.pkT += n) >= sampleRate / 10 || G.w >= this.max) { G.pkT = 0; if (G.pkOut.length) { this.port.postMessage({ type: 'grabPk', w: G.w, pk: G.pkOut }); G.pkOut = []; } }
    if (G.w >= this.max) this._grabEnd();
  }
  _endRec(stopAfter) {
    if (this.w < sampleRate * 0.25) { this.state = 'empty'; this.len = 0; this.port.postMessage({ type: 'looper', state: 'empty', len: 0, short: true }); return; }
    this.len = this.w; this.a = 0; this.b = this.w; this.r = 0; this.state = stopAfter ? 'stop' : 'play';
    this._say();
    const bufs = [null, null], tr = [];
    for (let k = 0; k < 2; k++) if (this.mask[k]) { bufs[k] = [this.buf[k][0].slice(0, this.len), this.buf[k][1].slice(0, this.len)]; tr.push(bufs[k][0].buffer, bufs[k][1].buffer); }
    this.port.postMessage({ type: 'data', len: this.len, sr: sampleRate, mask: this.mask, bufs }, tr);
  }
  process(inputs, outputs) {
    const o0 = outputs[0] && outputs[0][0]; if (!o0) return true;
    const n = o0.length;
    if (this.state === 'rec') {
      const take = Math.min(n, this.max - this.w), w0 = this.w;
      for (let k = 0; k < 2; k++) {
        if (!this.mask[k]) continue;
        const inp = inputs[k], iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), bL = this.buf[k][0], bR = this.buf[k][1];
        for (let s = 0; s < take; s++) { bL[w0 + s] = iL ? iL[s] : 0; bR[w0 + s] = iR ? iR[s] : 0; }
      }
      this.w += take;
      if (this.w >= this.max) this._endRec();
    } else if (this.state === 'play') {
      const a = this._la(), b = this._lb(), F = Math.min(this.fade, (b - a) >> 1), A = this.arr, seqOn = A.on && A.clips.length > 0 && !this.out, a0 = this.a;   // #1013 loops between the master IN / OUT
      let r = this.r, stopped = false; const br = this.br;   // #1018 r is a fractional bed position, advanced by the bed rate
      if (r < a || r >= b) { r = a; this.fresh = true; }
      for (const v of this.pv) if (v.cut === -2) v.cut = 0;   // a wrap on the last sample of the block before
      for (let s = 0; s < n; s++) {
        let g = r - a < F ? (r - a) / F : b - r <= F ? (b - r) / F : 1;
        this.vs[0] += (this.vt[0] - this.vs[0]) * this.vk; g *= this.vs[0];   // #1016 BED volume
        if (this.out) { g *= this.out / this.outF; if (--this.out === 0) { this.state = this.after; this.after = null; if (this.state === 'empty') this.len = 0; this.r = this.a; this._say(); stopped = true; break; } }
        const i0 = r | 0, f = r - i0, i1 = i0 + 1 < b ? i0 + 1 : a;
        for (let k = 0; k < 2; k++) {
          if (!this.mask[k] || !outputs[k] || !outputs[k][0]) continue;
          const oL = outputs[k][0], oR = outputs[k][1] || oL, bf = this.buf[k], x = bf[0], y = bf[1];
          oL[s] = (x[i0] + (x[i1] - x[i0]) * f) * g; if (oR !== oL) oR[s] = (y[i0] + (y[i1] - y[i0]) * f) * g;
        }
        const r0 = r, inc = this.fresh; this.fresh = false; r += br; let wr = false;
        if (r >= b) { r = a + (r - b); if (r >= b) r = a; wr = true; if (s + 1 < n) { for (const v of this.pv) if (v.on && v.seq) v.cut = s + 1; } else for (const v of this.pv) if (v.on && v.seq) v.cut = -2; }   // #1013 wrap: sequenced clips stop at OUT
        if (seqOn) for (const c of A.clips) { const x = a0 + c.at; if (inc ? x === r0 : false) { this._seqFire(c, s); continue; }   // #1013 sample-exact, #1018 on the crossing
          if (!wr ? (x > r0 && x <= r) : (x > r0 && x < b) || (x >= a && x <= r)) this._seqFire(c, s + 1 < n ? s + 1 : s); }
      }
      if (!stopped) this.r = r;
      if ((this.posT += n) >= sampleRate / 20) { this.posT = 0; this.port.postMessage({ type: 'lpos', r: this.r }); }
    }
    this._grab(inputs, n);   // #1015
    this._pads(outputs, n);   // #1007 pads add on top of the bed (outputs start at 0 each block)
    return true;
  }
}
registerProcessor('vire-looper', Looper);
