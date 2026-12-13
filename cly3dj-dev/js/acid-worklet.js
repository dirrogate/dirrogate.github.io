// Gemini_acid: Roland Boutique TB-03 (DIRROACID) analog-modelled acid synthesizer, FX & sequencer AudioWorklet
// Implements bandlimited PolyBLEP oscillators (Saw/Square), authentic 4-pole saturated diode ladder filter,
// exponential decay envelope with accent snap, ~60ms slide portamento, TB-03 Overdrive & Tape Delay FX,
// plus 76 pattern patches (70 TB-03 .PRM patterns + Goa presets) and 7 multi-bar .PRM tracks.

class AcidWorkletProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sampleRate = sampleRate;

    // Gemini_acid: Synth & FX Parameters (0..1 normalized where applicable)
    this.running = false;
    this.bpm = 120.0;
    this.tuning = 0.5;        // 0..1, 0.5 = 440 Hz standard
    this.cutoff = 0.35;       // base cutoff (35 Hz .. 5000 Hz; #607 was 2400)
    this.resonance = 0.65;    // 0 .. 0.98 (diode ladder resonance)
    this.envMod = 0.70;       // envelope to filter cutoff depth
    this.decay = 0.40;        // 200 ms .. 2000 ms
    this.accent = 0.60;       // accent boost amount
    this.overdrive = 0.25;    // TB-03 Overdrive distortion amount (0..1)
    this.delayTime = 0.35;    // TB-03 Delay time (0..1 -> 20ms..600ms)
    this.delayFeedback = 0.25;// TB-03 Delay feedback & wet mix (0..1)
    this.waveform = 0;        // 0 = Sawtooth, 1 = Square
    this.transpose = 0;       // Manual semitone transpose (-12 .. +12)
    this.tapeCut = null;      // #693
    this.rateMul = 1;         // #618 NUDGE: the cassette reels push / hold the sequencer (1 = locked tempo)
    this.voice = 0;           // #1005 0 = 303, 1 = SUB (square an octave down added), 2 = SUPER (5 detuned saws)
    this.keyCents = 0;        // #1005 KEYSYNC: the record sits between semitones (vinyl pitch), the synth follows by these cents
    this.keyTonic = -1;       // #1005 KEYSYNC tonic 0..11 (-1 = off): bank patterns are shifted onto it, a bar at a time
    this.keyShift = 0;
    this.pendingTape = null;  // #1005 a re-keyed cassette waits for the next bar
    this.subPh = 0; this.sp = new Float64Array(5); for (let v = 0; v < 5; v++) this.sp[v] = Math.random();
    this.makeup = 0.32;       // #607 output gain (was 0.8 into a double ladder): default patch about -9.5 dBFS RMS, like a mastered track

    // Clock, Step & Track Sequencer
    this.samplesPerStep = (60 / (this.bpm * 4)) * this.sampleRate;
    this.stepTimer = 0;
    this.currentStep = 0;
    this.currentPattern = 0;
    this.trackMode = false;
    this.currentTrack = 0;
    this.currentBar = 0;
    this.trackTranspose = 0;

    // Gemini_acid: 76 Compiled Patterns (Banks 1-3 from TB-03_patches/*.PRM + Bank 4 Goa Acid Presets)
    // Each step is [midiNote (-1 = rest), accent (0|1), slide (0|1)]
    this.patterns = [
      {id:'PTN1_01',endStep:16,triplet:0,steps:[[45,0,0],[29,0,1],[47,0,0],[29,0,0],[57,0,1],[52,0,0],[52,0,0],[41,0,1],[53,0,1],[33,0,0],[45,0,0],[45,0,1],[50,0,1],[29,0,0],[55,0,1],[57,0,0]]},
      {id:'PTN1_02',endStep:16,triplet:0,steps:[[59,0,1],[40,0,1],[40,0,0],[40,0,0],[40,1,0],[45,0,1],[45,0,0],[52,1,0],[67,0,1],[52,0,1],[-1,0,0],[66,0,1],[52,0,1],[52,0,1],[40,0,0],[52,0,1]]},
      {id:'PTN1_03',endStep:8,triplet:0,steps:[[31,0,0],[31,0,0],[55,0,0],[43,0,0],[31,0,1],[43,0,1],[34,0,1],[31,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_04',endStep:16,triplet:0,steps:[[22,0,1],[22,0,1],[22,0,1],[42,0,0],[46,0,0],[34,0,0],[41,0,0],[39,0,0],[34,0,0],[46,0,1],[41,0,1],[39,0,0],[46,0,1],[42,0,0],[34,0,0],[49,0,0]]},
      {id:'PTN1_05',endStep:16,triplet:0,steps:[[39,0,0],[44,1,0],[46,0,1],[42,0,0],[41,0,1],[39,0,0],[41,0,1],[42,0,1],[42,0,0],[46,0,1],[39,0,1],[42,0,0],[39,1,0],[46,0,0],[39,0,0],[58,0,1]]},
      {id:'PTN1_06',endStep:16,triplet:0,steps:[[36,0,0],[39,0,0],[24,0,0],[36,0,0],[36,0,1],[36,0,0],[24,0,0],[-1,0,0],[-1,0,0],[27,0,0],[36,0,1],[36,0,0],[24,0,0],[36,0,1],[24,0,1],[24,0,1]]},
      {id:'PTN1_07',endStep:16,triplet:0,steps:[[28,0,1],[28,0,1],[28,0,1],[28,0,1],[28,0,1],[28,0,1],[28,0,1],[31,0,1],[31,0,0],[33,0,0],[33,0,0],[35,0,1],[36,0,1],[31,0,0],[47,0,0],[40,0,0]]},
      {id:'PTN1_08',endStep:16,triplet:0,steps:[[24,0,0],[24,0,1],[24,0,1],[24,0,1],[36,0,1],[36,0,0],[24,0,1],[24,0,1],[12,0,0],[-1,0,0],[-1,0,0],[24,0,0],[36,0,0],[24,0,0],[36,0,0],[39,0,0]]},
      {id:'PTN1_09',endStep:8,triplet:0,steps:[[21,0,1],[45,0,0],[45,0,0],[43,0,0],[45,0,1],[33,0,0],[33,0,0],[45,0,0],[28,0,0],[33,0,0],[33,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_10',endStep:8,triplet:0,steps:[[70,0,0],[67,0,0],[62,0,0],[55,0,0],[58,0,0],[55,0,1],[50,0,0],[55,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_11',endStep:16,triplet:0,steps:[[67,1,0],[70,0,0],[62,0,0],[67,1,0],[67,0,1],[62,0,0],[70,0,1],[67,0,0],[69,0,0],[60,0,1],[63,0,0],[67,1,0],[55,0,0],[70,0,0],[31,0,1],[50,0,0]]},
      {id:'PTN1_12',endStep:16,triplet:0,steps:[[50,1,0],[38,0,0],[38,0,0],[38,0,0],[38,0,0],[38,0,0],[50,1,0],[38,0,0],[38,0,0],[38,0,0],[38,0,0],[50,1,0],[38,0,0],[50,1,0],[38,0,1],[38,0,0]]},
      {id:'PTN1_13',endStep:16,triplet:0,steps:[[38,0,0],[38,0,0],[26,0,0],[26,0,0],[38,0,0],[50,0,0],[38,0,0],[26,0,0],[38,0,0],[38,0,0],[36,0,0],[38,0,0],[38,0,0],[41,0,1],[41,0,0],[43,0,1]]},
      {id:'PTN1_14',endStep:16,triplet:0,steps:[[70,0,0],[68,0,0],[67,0,0],[70,0,0],[68,0,0],[67,0,0],[70,0,0],[68,0,0],[67,0,0],[72,0,0],[68,0,0],[67,0,1],[72,0,0],[68,0,0],[67,0,1],[67,0,1]]},
      {id:'PTN1_15',endStep:16,triplet:0,steps:[[48,0,0],[47,0,0],[57,0,1],[45,0,0],[33,0,0],[48,0,0],[57,0,0],[52,0,0],[38,0,0],[40,0,1],[40,0,0],[52,0,1],[52,0,0],[40,0,1],[55,0,0],[55,0,1]]},
      {id:'PTN1_16',endStep:16,triplet:0,steps:[[51,1,0],[51,0,1],[56,0,1],[56,0,0],[58,0,1],[58,0,0],[59,0,1],[59,0,0],[56,0,1],[68,0,1],[63,0,1],[63,0,0],[56,0,1],[68,0,1],[70,0,1],[70,0,0]]},
      {id:'PTN1_17',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_18',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_19',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_20',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_21',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_22',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_23',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN1_24',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_01',endStep:16,triplet:0,steps:[[48,0,1],[48,0,1],[51,0,1],[53,0,1],[53,0,1],[55,0,1],[55,0,0],[58,0,1],[58,0,0],[60,0,0],[60,0,1],[31,0,0],[43,0,0],[58,0,0],[60,0,1],[48,0,0]]},
      {id:'PTN2_02',endStep:6,triplet:0,steps:[[53,0,1],[39,0,0],[43,0,1],[43,0,0],[31,0,0],[46,0,1],[24,0,1],[60,0,0],[70,1,0],[67,1,1],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_03',endStep:16,triplet:0,steps:[[43,0,0],[50,0,1],[51,1,0],[53,0,0],[55,0,0],[48,1,0],[50,0,0],[39,1,1],[55,0,1],[43,0,0],[48,0,1],[51,0,0],[43,0,0],[55,0,0],[51,0,1],[53,0,0]]},
      {id:'PTN2_04',endStep:16,triplet:0,steps:[[43,0,1],[43,0,0],[62,0,0],[62,0,1],[60,0,1],[60,0,1],[59,0,1],[59,0,0],[65,0,0],[55,0,0],[43,0,0],[65,0,1],[65,0,0],[55,0,0],[67,0,1],[55,0,0]]},
      {id:'PTN2_05',endStep:16,triplet:0,steps:[[40,0,1],[52,0,1],[59,0,1],[59,0,1],[55,0,1],[55,0,1],[60,0,1],[60,0,1],[59,0,1],[59,0,1],[64,0,1],[64,0,1],[57,0,1],[57,0,1],[59,0,1],[59,0,0]]},
      {id:'PTN2_06',endStep:16,triplet:0,steps:[[39,0,1],[27,0,0],[27,0,0],[15,0,0],[27,0,0],[15,0,1],[27,0,0],[39,0,1],[27,0,0],[30,0,0],[30,0,1],[42,0,0],[46,0,1],[54,0,0],[42,0,0],[54,0,0]]},
      {id:'PTN2_07',endStep:8,triplet:0,steps:[[43,0,0],[43,0,0],[31,0,0],[43,0,0],[31,0,1],[43,0,0],[43,0,0],[55,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_08',endStep:16,triplet:0,steps:[[55,0,1],[55,0,1],[31,0,1],[31,0,1],[31,0,1],[31,0,0],[31,0,1],[43,0,1],[43,0,1],[43,0,0],[43,0,0],[43,0,0],[43,0,0],[43,0,0],[43,0,0],[43,0,1]]},
      {id:'PTN2_09',endStep:16,triplet:0,steps:[[39,0,0],[39,0,0],[27,0,1],[27,0,0],[39,0,0],[39,0,1],[51,0,1],[41,0,0],[51,0,1],[42,0,0],[42,0,1],[53,0,1],[53,0,1],[54,0,0],[44,0,1],[46,0,1]]},
      {id:'PTN2_10',endStep:16,triplet:0,steps:[[50,0,1],[50,0,0],[55,0,1],[55,0,0],[45,0,1],[45,0,1],[45,0,0],[45,0,0],[45,0,0],[45,0,0],[40,0,1],[40,0,0],[48,0,1],[48,0,1],[43,0,1],[43,0,1]]},
      {id:'PTN2_11',endStep:8,triplet:0,steps:[[69,0,0],[45,0,1],[33,0,0],[45,0,0],[45,0,0],[62,0,0],[64,0,1],[67,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_12',endStep:8,triplet:0,steps:[[44,0,0],[44,1,0],[32,0,0],[32,1,1],[44,0,0],[44,1,0],[56,0,0],[44,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_13',endStep:16,triplet:0,steps:[[51,0,1],[39,0,0],[39,0,0],[44,0,1],[46,0,0],[51,0,0],[49,0,0],[53,0,0],[54,0,0],[51,0,0],[39,0,0],[39,0,0],[44,0,0],[46,0,1],[51,0,0],[49,0,1]]},
      {id:'PTN2_14',endStep:16,triplet:0,steps:[[51,0,1],[51,0,0],[58,0,1],[58,0,1],[59,0,0],[59,0,0],[58,0,1],[58,0,0],[58,0,1],[58,0,0],[39,0,1],[63,0,1],[63,0,0],[65,0,1],[61,0,1],[61,0,1]]},
      {id:'PTN2_15',endStep:16,triplet:0,steps:[[58,0,1],[58,0,1],[51,0,1],[51,0,1],[58,0,1],[39,0,1],[56,0,1],[56,0,0],[59,0,1],[56,0,0],[56,0,1],[58,0,1],[58,0,0],[63,0,0],[56,0,0],[61,0,0]]},
      {id:'PTN2_16',endStep:16,triplet:0,steps:[[58,0,1],[58,0,0],[56,0,1],[56,0,1],[59,0,1],[59,0,0],[56,1,0],[61,0,1],[63,0,0],[63,0,1],[56,0,1],[56,0,1],[56,0,1],[56,1,1],[39,0,1],[51,0,1]]},
      {id:'PTN2_17',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_18',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_19',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_20',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_21',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_22',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_23',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN2_24',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_01',endStep:16,triplet:0,steps:[[27,0,1],[27,0,1],[46,0,1],[46,0,1],[54,0,1],[54,0,1],[58,0,1],[58,0,1],[65,0,1],[65,0,1],[65,0,1],[65,0,1],[63,0,1],[63,0,1],[66,0,1],[66,0,0]]},
      {id:'PTN3_02',endStep:16,triplet:0,steps:[[39,0,1],[70,0,1],[70,0,1],[70,0,1],[66,0,1],[66,0,1],[65,0,1],[65,0,1],[51,0,0],[51,0,0],[58,0,1],[58,0,1],[54,0,1],[54,0,1],[53,0,1],[51,0,0]]},
      {id:'PTN3_03',endStep:16,triplet:0,steps:[[40,0,1],[52,0,0],[52,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[52,0,1],[64,0,1],[66,0,1],[66,0,1],[66,0,0],[66,0,1],[67,0,1],[67,0,1],[69,0,0],[71,0,0]]},
      {id:'PTN3_04',endStep:8,triplet:0,steps:[[40,0,1],[52,0,0],[50,0,0],[40,0,0],[52,0,1],[40,0,0],[28,1,1],[40,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_05',endStep:8,triplet:0,steps:[[40,0,0],[55,0,0],[52,0,0],[40,0,0],[40,0,1],[40,0,1],[40,0,0],[40,1,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_06',endStep:16,triplet:0,steps:[[71,0,1],[71,0,1],[67,0,1],[67,0,1],[-1,0,0],[-1,0,0],[72,0,1],[72,0,1],[62,0,1],[62,0,1],[62,0,1],[64,0,1],[64,0,1],[64,0,1],[64,0,1],[64,0,0]]},
      {id:'PTN3_07',endStep:16,triplet:0,steps:[[45,0,1],[45,0,0],[50,1,1],[50,0,0],[50,0,1],[50,0,0],[38,0,0],[-1,0,0],[46,1,0],[-1,0,0],[-1,0,0],[43,0,0],[-1,0,0],[-1,0,0],[58,0,1],[57,0,0]]},
      {id:'PTN3_08',endStep:14,triplet:0,steps:[[39,0,1],[51,0,0],[63,0,0],[39,0,0],[27,0,0],[39,0,1],[51,0,0],[63,0,0],[70,0,1],[70,0,0],[65,0,1],[65,0,1],[66,0,0],[66,0,0],[63,0,0],[63,0,0]]},
      {id:'PTN3_09',endStep:16,triplet:0,steps:[[39,1,0],[39,0,0],[27,0,1],[27,0,0],[27,0,0],[27,0,0],[39,0,0],[39,0,1],[39,0,0],[39,0,0],[27,0,1],[27,0,0],[39,0,0],[27,0,0],[15,0,1],[15,0,0]]},
      {id:'PTN3_10',endStep:16,triplet:0,steps:[[30,0,0],[30,0,0],[30,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[42,0,1],[42,0,0],[42,0,0],[42,0,1],[-1,0,0],[-1,0,0],[-1,0,0],[30,0,0],[30,0,0]]},
      {id:'PTN3_11',endStep:8,triplet:0,steps:[[32,0,0],[44,0,0],[20,0,1],[32,0,0],[32,1,0],[44,0,0],[32,0,0],[20,0,0],[-1,0,0],[-1,0,0],[44,0,0],[32,0,0],[20,0,0],[32,0,0],[44,0,0],[32,0,0]]},
      {id:'PTN3_12',endStep:16,triplet:0,steps:[[38,1,0],[38,0,0],[-1,0,0],[50,0,1],[69,0,1],[70,0,1],[69,0,0],[57,0,0],[38,1,0],[67,0,0],[38,0,0],[50,0,0],[72,0,0],[62,0,0],[70,0,1],[67,0,0]]},
      {id:'PTN3_13',endStep:16,triplet:0,steps:[[38,0,0],[-1,0,0],[70,0,1],[70,0,0],[62,0,0],[-1,0,0],[70,0,0],[-1,0,0],[69,0,0],[-1,0,0],[67,0,0],[62,0,0],[50,0,0],[38,0,1],[50,0,0],[62,0,1]]},
      {id:'PTN3_14',endStep:16,triplet:0,steps:[[69,0,1],[70,0,0],[69,0,1],[69,0,0],[62,0,1],[62,0,0],[62,0,1],[67,0,0],[67,0,1],[72,0,0],[72,0,1],[69,0,0],[69,0,1],[70,0,0],[70,0,1],[69,0,0]]},
      {id:'PTN3_15',endStep:16,triplet:0,steps:[[46,0,0],[46,0,0],[39,0,0],[46,0,1],[46,0,1],[39,0,0],[42,0,1],[41,0,0],[39,0,0],[42,0,0],[39,0,0],[46,0,0],[41,0,1],[46,0,0],[46,0,0],[39,0,0]]},
      {id:'PTN3_16',endStep:16,triplet:0,steps:[[39,0,0],[39,0,0],[39,0,0],[39,0,0],[27,0,0],[39,0,1],[51,0,0],[39,0,0],[39,0,0],[27,0,0],[42,0,0],[32,0,0],[46,0,1],[46,0,0],[54,0,1],[53,0,0]]},
      {id:'PTN3_17',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_18',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_19',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_20',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_21',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'PTN3_22',endStep:16,triplet:0,steps:[[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0],[-1,0,0]]},
      {id:'GOA_1',endStep:16,triplet:0,steps:[[38,1,0],[38,0,0],[50,0,1],[38,0,0],[41,0,0],[38,0,0],[50,1,1],[48,0,0],[38,1,0],[38,0,0],[43,1,0],[41,0,1],[38,0,0],[50,0,1],[51,1,1],[38,0,0]]},
      {id:'GOA_2',endStep:16,triplet:0,steps:[[42,1,0],[-1,0,0],[42,0,1],[45,0,1],[42,0,0],[54,1,0],[-1,0,0],[42,0,0],[57,1,1],[55,0,1],[47,0,0],[42,1,0],[-1,0,0],[45,0,1],[44,1,0],[42,0,0]]},
      {id:'GOA_3',endStep:16,triplet:0,steps:[[33,1,0],[45,0,0],[45,0,1],[48,0,0],[33,0,0],[40,1,0],[45,0,1],[43,0,0],[33,1,0],[45,0,0],[50,0,1],[48,1,0],[33,0,0],[41,0,1],[40,1,0],[33,0,0]]},
      {id:'GOA_4',endStep:16,triplet:0,steps:[[36,1,0],[48,0,1],[51,1,0],[50,0,1],[48,0,0],[43,0,0],[46,0,1],[48,1,0],[44,0,0],[46,0,1],[48,1,0],[51,0,1],[53,1,1],[51,0,0],[50,0,1],[48,0,0]]}
    ];

    // Gemini_acid: 7 Compiled Multi-Bar Tracks from TB-03_patches/TB03_TRACK1..7.PRM
    // Each bar is [patternIndex, transposeSemitones]
    this.tracks = [
      {id:'TRACK1',len:32,dsBar:0,bars:[[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[1,0],[1,0],[1,0],[1,0],[1,0],[1,0],[1,0],[2,0],[2,0],[3,0],[3,0],[3,0],[3,0],[3,0],[3,0],[3,0],[7,1],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},
      {id:'TRACK2',len:95,dsBar:95,bars:[[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[14,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[11,0],[13,0],[14,0],[14,0],[14,0],[14,0],[13,0],[13,0],[13,0],[13,0],[13,0],[13,0],[13,0],[15,0],[13,0],[13,0],[13,0],[13,0],[13,0],[13,0],[13,0],[15,0],[8,0],[8,0],[8,0],[15,0],[8,0],[8,0],[8,0],[15,0],[13,0],[13,0],[13,0],[13,0],[13,0],[13,0],[13,0],[15,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[8,0],[14,0],[14,3],[14,7],[14,10],[13,0],[13,7],[13,3],[13,5],[13,0],[13,7],[13,3],[13,5],[8,0],[8,0],[8,0],[15,0],[8,0],[8,0],[8,0]]},
      {id:'TRACK3',len:35,dsBar:0,bars:[[2,0],[2,0],[2,0],[2,0],[3,0],[3,0],[3,0],[3,0],[1,0],[1,0],[1,0],[1,0],[4,0],[4,0],[4,0],[4,0],[6,0],[6,0],[6,0],[6,0],[5,0],[5,0],[5,0],[5,0],[7,0],[7,0],[7,0],[7,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0],[0,0]]},
      {id:'TRACK4',len:15,dsBar:9,bars:[[8,0],[9,0],[10,0],[11,0],[8,0],[9,0],[10,0],[11,0],[8,0],[11,0],[11,0],[11,0],[8,0],[8,0],[8,0]]},
      {id:'TRACK5',len:35,dsBar:0,bars:[[0,0],[0,0],[0,0],[1,0],[0,0],[0,0],[0,0],[1,0],[0,0],[0,0],[0,0],[1,0],[0,0],[0,0],[0,0],[1,0],[0,0],[0,0],[0,0],[1,0],[2,0],[2,0],[2,0],[2,0],[2,0],[2,0],[2,0],[2,0],[0,0],[0,0],[0,0],[1,0],[0,0],[0,0],[0,0]]},
      {id:'TRACK6',len:1,dsBar:0,bars:[[3,0]]},
      {id:'TRACK7',len:31,dsBar:35,bars:[[0,0],[0,0],[0,0],[0,0],[1,0],[1,0],[1,0],[1,0],[2,0],[2,0],[2,0],[2,0],[3,0],[3,0],[3,0],[3,0],[4,0],[4,0],[4,0],[4,0],[5,0],[5,0],[5,0],[5,0],[6,0],[6,0],[6,0],[6,0],[7,0],[7,0],[7,0]]}
    ];

    // Voice State
    this.phase = 0;
    this.freq = 110;
    this.targetFreq = 110;
    this.slideSpeed = Math.exp(-1 / (0.060 * this.sampleRate)); // ~60 ms slide

    // Envelopes
    this.filterEnv = 0;
    this.vcaEnv = 0;
    this.currentAccent = false;
    this.gateOn = false;
    // #688 303 articulation: the gate closes half way through a step unless that step slides into the next; the VCA
    // fades slowly while the gate is open and closes fast; accents charge an 'accent sweep' that builds up over runs
    this.gateTimer = Infinity;   // samples left until the gate closes (Infinity = held: slide, or a key held)
    this.vcaPeak = 0;            // the VCA's slowly fading level while the gate is open
    this.prevSlide = false;      // the last played step asked to slide into this one
    this.accSweep = 0;           // accent sweep 'capacitor'
    this.odDcIn = 0; this.odDcOut = 0;   // #688 post-overdrive DC blocker
    this.idle = 0;               // #688 samples of silence while stopped (the DSP sleeps after 0.1 s)

    // 4-Pole Diode Ladder Filter state
    this.s1 = 0;
    this.s2 = 0;
    this.s3 = 0;
    this.s4 = 0;

    // Highpass DC-blocker
    this.dcIn = 0;
    this.dcOut = 0;

    // Gemini_acid: Pre-allocated Circular Tape Delay Line (65536 samples = ~1.36s @ 48kHz, zero GC in process)
    this.delaySize = 65536;
    this.delayMask = 65535;
    this.delayBuf = new Float32Array(this.delaySize);
    this.delayWrite = 0;
    this.smoothDelay = (0.020 + this.delayTime * 0.580) * this.sampleRate;
    this.delayLp = 0;
    this.delayDcIn = 0;
    this.delayDcOut = 0;

    // #1006 round 2: PUMP, filter LFO, BUILD, ping-pong delay, reverb, SUPER width, ratchet / ghost steps, nonlinear ladder
    this.pump = 0;            // 0..1 duck on the TB-03's own quarter notes (sidechain feel, no link to the decks)
    this.lfoBars = 0;         // 0 off, 1 / 2 / 4 / 8 bars: slow cutoff wave
    this.reverb = 0;          // 0..1 send to a small 4-line reverb
    this.ping = 0;            // 1 = ping-pong delay (left, then right)
    this.beatPh = 0;          // beats since PLAY (the TB-03's own clock: tempo x nudge)
    this.buildOn = false; this.buildAmt = 0; this.buildStart = 0; this.buildBars = 8; this.dropAt = -1;
    this.ratchetT = 0; this.ratchetNote = 0; this.ghost = false;
    this.delayBufR = new Float32Array(this.delaySize);
    this.delayLpR = 0; this.delayDcInR = 0; this.delayDcOutR = 0;
    const sr = this.sampleRate, L = [1116, 1188, 1277, 1356].map(n => Math.round(n * sr / 44100 * 1.6));
    this.rvLen = L; this.rvBuf = L.map(n => new Float32Array(n)); this.rvPos = [0, 0, 0, 0]; this.rvLp = [0, 0, 0, 0];
    this.chBuf = new Float32Array(4096); this.chPos = 0; this.chPh = 0;   // SUPER width: a short stereo chorus
    this.xPrev = 0; this.fbHp = 0; this.rvTail = 0;   // ladder: input for 2x interpolation, high-pass in the resonance loop

    // Listen for messages from main thread
    this.port.onmessage = e => this.handleMessage(e.data);
  }

  updateStepTiming() {
    const clampedBpm = Math.max(20, Math.min(300, this.bpm));
    const p = this.patterns[this.currentPattern];
    const mult = (p && p.triplet) ? 3 : 4;
    this.samplesPerStep = (60 / (clampedBpm * mult)) * this.sampleRate;
  }

  handleMessage(msg) {
    if (!msg || !msg.type) return;
    switch (msg.type) {
      case 'run':
        this.running = !!msg.value;
        if (this.running) {
          this.beatPh = 0; this.buildOn = false; this.buildAmt = 0; this.dropAt = -1;   // #1006
          this.currentStep = -1;
          this.stepTimer = this.samplesPerStep;
          if (this.trackMode) {
            this.currentBar = 0;
            const trk = this.tracks[this.currentTrack];
            if (trk && trk.bars && trk.bars.length > 0) {
              this.currentPattern = Math.max(0, Math.min(this.patterns.length - 1, trk.bars[0][0]));
              this.trackTranspose = trk.bars[0][1] || 0;
            }
          } else {
            this.trackTranspose = 0;
          }
          this.updateStepTiming();
        } else {
          this.gateOn = false;   // #688 let the note close naturally (fast VCA release) instead of cutting to 0
          this.gateTimer = Infinity; this.prevSlide = false;
          this.currentStep = 0;
          this.stepTimer = 0;
        }
        break;
      case 'pattern':
        if (msg.value >= 0 && msg.value < this.patterns.length) {
          this.currentPattern = msg.value;
          this.updateStepTiming();
        }
        break;
      case 'track':
        if (msg.value >= 0 && msg.value < this.tracks.length) {
          this.currentTrack = msg.value;
          this.currentBar = 0;
          if (this.trackMode) {
            const trk = this.tracks[this.currentTrack];
            if (trk && trk.bars && trk.bars.length > 0) {
              this.currentPattern = Math.max(0, Math.min(this.patterns.length - 1, trk.bars[0][0]));
              this.trackTranspose = trk.bars[0][1] || 0;
              this.updateStepTiming();
            }
          }
        }
        break;
      case 'trackMode':
        this.trackMode = !!msg.value;
        if (!this.trackMode) this.trackTranspose = 0;
        break;
      case 'loadTape':   // #619 a micro-cassette side; #1005 atBar: while playing, swap at the next bar (KEYSYNC re-key)
        if (msg.atBar && this.running) this.pendingTape = msg; else { this.pendingTape = null; this.applyTape(msg); }
        break;
      case 'build':   // #1006 BUILD: on = ramp over msg.bars from now; off = drop on the next downbeat (bar start)
        if (msg.value) { this.buildOn = true; this.buildStart = this.beatPh; this.buildBars = msg.bars || 8; this.dropAt = -1; }
        else if (this.buildOn) { this.buildOn = false; this.dropAt = this.running ? (Math.floor(this.beatPh / 4) + 1) * 4 : this.beatPh; }
        break;
      case 'keyTonic':   // #1005 KEYSYNC for bank patterns (cassettes are re-rendered in the key instead)
        this.keyTonic = typeof msg.value === 'number' ? msg.value : -1;
        if (!this.running) this.keyShift = this.calcShift();
        break;
      case 'tapeCut':   // #693 a tape's filter curve over its phrase (offset per chain bar, on top of the CUTOFF knob)
        this.tapeCut = Array.isArray(msg.value) && msg.value.length ? msg.value.slice() : null;
        break;
      case 'clearPattern': {
        const p = this.patterns[this.currentPattern];
        if (p && p.steps) {
          for (let s = 0; s < p.steps.length; s++) p.steps[s] = [36, 0, 0]; delete p._ton;
        }
        break;
      }
      case 'setStep': {
        const p = this.patterns[this.currentPattern];
        if (p && p.steps && msg.step >= 0 && msg.step < p.steps.length) {
          p.steps[msg.step] = [msg.note, msg.accent ? 1 : 0, msg.slide ? 1 : 0]; delete p._ton;
        }
        break;
      }
      case 'param':
        if (msg.key && typeof msg.value === 'number' && AcidWorkletProcessor.PARAMS.has(msg.key)) {   // #607 only real synth params
          this[msg.key] = msg.value;
          if (msg.key === 'bpm') {
            this.updateStepTiming();
          }
        }
        break;
      case 'noteOn':
        this.triggerNote(msg.note + this.transpose, false, msg.accent || false);
        this.gateTimer = Infinity;   // #688 held until noteOff
        break;
      case 'noteOff':
        this.gateOn = false;
        break;
    }
  }

  applyTape(msg) {   // #619 its patterns go to slots 76.. (or copies of bank patterns), its chain to track 7
        const base = 76, pats = msg.patterns || [];
        this.patterns.length = base;
        for (const q of pats) {
          if (q.fromBank !== undefined) { const src = this.patterns[q.fromBank]; this.patterns.push({ id: 'TAPE', endStep: src.endStep, triplet: src.triplet, steps: src.steps.map(x => x.slice()) }); }
          else this.patterns.push({ id: 'TAPE', endStep: q.endStep || 16, triplet: q.triplet ? 1 : 0, steps: q.steps.map(x => x.slice()) });
        }
        this.tracks.length = 7;
        if (msg.track) this.tracks.push({ id: 'TAPE', len: msg.track.bars.length, dsBar: msg.track.dsBar || 0, bars: msg.track.bars.map(([pi, tr]) => [base + pi, tr || 0]) });
  }

  calcShift() {   // #1005 semitones that put the current bank pattern's tonic on the KEYSYNC tonic (nearest way, -6..+5)
    if (this.keyTonic < 0) return 0;
    const p = this.patterns[this.currentPattern];
    if (!p || p.id === 'TAPE' || !p.steps) return 0;
    if (p._ton === undefined) {   // tonic guess, once per pattern: note count, accents and the first note weigh more, plus the lowest note
      const h = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; let lo = 999;
      const n = p.endStep || p.steps.length;
      for (let k = 0; k < n; k++) { const st = p.steps[k]; if (!st || st[0] < 0) continue; h[st[0] % 12] += 1 + (st[1] ? 1 : 0) + (k === 0 ? 2 : 0); if (st[0] < lo) lo = st[0]; }
      if (lo < 999) h[lo % 12] += 1.5;
      let best = 0; for (let k = 1; k < 12; k++) if (h[k] > h[best]) best = k;
      p._ton = best;
    }
    let d = (((this.keyTonic - p._ton) % 12) + 12) % 12; if (d > 6) d -= 12;
    return d;
  }

  midiToFreq(midi) {
    // 0.5 tuning = 0 cents offset; range: -100 to +100 cents
    const tuneCents = (this.tuning - 0.5) * 200 + this.keyCents;   // #1005 + KEYSYNC cents
    return 440 * Math.pow(2, (midi - 69 + tuneCents / 100) / 12);
  }

  triggerNote(midi, isSlide, isAccent) {
    const clampedMidi = Math.max(12, Math.min(84, midi));
    const f = this.midiToFreq(clampedMidi);
    this.targetFreq = f;
    this.currentAccent = isAccent;
    this.gateOn = true;

    this.idle = 0;   // #688 wake the DSP
    if (!isSlide) {
      this.freq = f;
      // Retrigger envelopes (#688 the VCA rises over ~2 ms from where it is, no click)
      this.vcaPeak = 1.0;
      this.filterEnv = 1.0;
    }
  }

  stepSequencer() {
    if (!this.running) return;
    if (this.ratchetT > 0 && --this.ratchetT <= 0) {   // #1006 ratchet: the second hit, half way through the step
      this.triggerNote(this.ratchetNote, false, false); this.vcaPeak = 0.8;
      this.gateTimer = this.prevSlide ? Infinity : this.samplesPerStep * 0.24;
    }

    this.stepTimer += this.rateMul;   // #618 nudge
    if (this.stepTimer >= this.samplesPerStep) {
      this.stepTimer -= this.samplesPerStep;
      const curP = this.patterns[this.currentPattern] || this.patterns[0];
      const len = (curP && curP.endStep) ? curP.endStep : 16;

      this.currentStep++;
      if (this.currentStep >= len) {
        this.currentStep = 0;
        if (this.pendingTape) { this.applyTape(this.pendingTape); this.pendingTape = null; }   // #1005
        // If in TRACK PLAY mode, advance to next bar in track chain
        if (this.trackMode) {
          const trk = this.tracks[this.currentTrack];
          if (trk && trk.bars && trk.bars.length > 0) {
            this.currentBar++;
            const maxBars = Math.min(trk.len || trk.bars.length, trk.bars.length);
            if (this.currentBar >= maxBars) {
              const loopBar = (trk.dsBar >= 0 && trk.dsBar < maxBars) ? trk.dsBar : 0;
              this.currentBar = loopBar;
            }
            const barSpec = trk.bars[this.currentBar] || trk.bars[0];
            this.currentPattern = Math.max(0, Math.min(this.patterns.length - 1, barSpec[0]));
            this.trackTranspose = barSpec[1] || 0;
            this.updateStepTiming();
          }
        }
      }

      if (this.currentStep === 0) {   // #1005 bar start: a waiting re-keyed tape, then the bank pattern's key shift
        if (this.pendingTape) { this.applyTape(this.pendingTape); this.pendingTape = null; }
        this.keyShift = this.calcShift();
      }
      const p = this.patterns[this.currentPattern] || this.patterns[0];
      const stepArr = p.steps[this.currentStep] || p.steps[0];
      const note = stepArr[0];
      const acc = !!stepArr[1];
      const sld = !!stepArr[2];
      const fl = stepArr[3] | 0;   // #1006 1 = ratchet (two hits in the step), 2 = ghost (soft, no accent)

      // #688 TB-303 slide: a step's SLIDE holds its gate into the next step, and the next note glides there (no
      // retrigger). Without slide the gate closes half way through the step.
      if (note >= 0) {
        const glide = this.prevSlide && this.gateOn;
        const nn = note + this.transpose + this.trackTranspose + this.keyShift;
        this.ghost = (fl & 2) !== 0;
        this.triggerNote(nn, glide, acc && !this.ghost);
        if (this.ghost && !glide) { this.vcaPeak = 0.5; this.filterEnv = 0.45; }
        if (fl & 1) { this.ratchetT = this.samplesPerStep * 0.5; this.ratchetNote = nn; this.gateTimer = this.samplesPerStep * 0.24; }
        else { this.ratchetT = 0; this.gateTimer = sld ? Infinity : this.samplesPerStep * 0.5; }
        this.prevSlide = sld;
      } else {
        this.gateOn = false; this.gateTimer = Infinity; this.prevSlide = false;
      }

      // Notify main thread for UI LED sync
      this.port.postMessage({
        type: 'step',
        step: this.currentStep,
        pattern: this.currentPattern,
        bar: this.currentBar,
        accent: acc && note >= 0
      });
    }
  }

  // PolyBLEP anti-aliasing residual for sharp transitions
  polyBlep(t, dt) {
    if (t < dt) {
      t /= dt;
      return t + t - t * t - 1.0;
    } else if (t > 1.0 - dt) {
      t = (t - 1.0) / dt;
      return t * t + t + t + 1.0;
    }
    return 0.0;
  }

  process(inputs, outputs) {
    const output = outputs[0];
    if (!output || !output[0]) return true;
    const outL = output[0];
    const outR = output[1] || output[0];
    const len = outL.length;

    // Envelope decay multipliers
    const baseDecaySec = 0.20 + this.decay * 1.80;
    const decaySec = this.currentAccent ? Math.min(baseDecaySec, 0.20) : baseDecaySec;
    const envDecayCoef = Math.exp(-1 / (decaySec * this.sampleRate));
    const vcaHoldCoef = Math.exp(-1 / (1.6 * this.sampleRate));     // #688 slow fade while the gate is open
    const vcaAtt = 1 - Math.exp(-1 / (0.002 * this.sampleRate));    // 2 ms rise
    const vcaRel = 1 - Math.exp(-1 / (0.010 * this.sampleRate));    // 10 ms close when the gate shuts
    const accUp = 1 - Math.exp(-1 / (0.012 * this.sampleRate));     // accent sweep charge
    const accDown = 1 - Math.exp(-1 / ((0.10 + 0.35 * this.resonance) * this.sampleRate));   // slow discharge: runs of accents stack (more 'wow' with resonance)
    // #688 sleep: stopped, gate shut, and 0.1 s of silence (delay tail gone) = output zeros without running the DSP
    if (!this.running && !this.gateOn && this.idle > this.sampleRate * 0.1) { outL.fill(0); if (outR !== outL) outR.fill(0); return true; }

    // Base cutoff: 35 Hz to 5000 Hz (#607: was 2400, the filter never really opened)
    const minCut = 35;
    const maxCut = 5000;
    let cutK = this.cutoff;
    if (this.tapeCut && this.trackMode && this.currentTrack === 7) {   // #693 the cassette's own filter movement, eased across bars
      const tc = this.tapeCut, n = tc.length, p = this.patterns[this.currentPattern], plen = (p && p.endStep) || 16;
      const pos = this.currentBar + Math.max(0, this.currentStep) / plen, i0 = Math.floor(pos) % n, f = pos - Math.floor(pos);
      cutK = Math.max(0, Math.min(1, cutK + tc[i0] + (tc[(i0 + 1) % n] - tc[i0]) * f));
    }
    // #1006 clock, BUILD, LFO (per block: 128 samples is fine for these slow moves)
    const beatInc = this.running ? this.rateMul * this.bpm / 60 / this.sampleRate : 0;
    if (this.dropAt >= 0 && this.beatPh >= this.dropAt) { this.buildAmt = 0; this.dropAt = -1; this.port.postMessage({ type: 'build', on: false, amt: 0 }); }
    if (this.buildOn) {
      const a = Math.min(1, (this.beatPh - this.buildStart) / (this.buildBars * 4));
      this.buildAmt = a * a;   // slow at first, steeper towards the drop
    }
    const B = this.buildAmt;
    if (this.lfoBars > 0) cutK += 0.16 * Math.sin(2 * Math.PI * this.beatPh / (this.lfoBars * 4));
    cutK = Math.max(0, Math.min(1, cutK + 0.38 * B));
    const baseCutoff = minCut * Math.pow(maxCut / minCut, cutK);
    const resoNow = Math.min(0.97, this.resonance + 0.22 * B);
    const verbAmt = Math.min(1, this.reverb + 0.35 * B);
    const pumpAmt = this.pump * 0.8;

    // TB-03 Overdrive & Delay constants
    const odAmount = this.overdrive;
    const odDrive = 1.0 + odAmount * 14.0;
    const odMakeup = 1.0 / (1.0 + odAmount * 0.65);
    // #618 DELAY TIME is tempo-synced: the knob picks 1/16, 1/8T, 1/16., 1/8, 1/4T, 1/8., 1/4, 1/4. (beats of the current BPM)
    const beats = AcidWorkletProcessor.DLY_BEATS[Math.max(0, Math.min(7, Math.round(this.delayTime * 7)))];
    const targetDelaySamples = Math.min(this.delaySize - 4, beats * 60 / Math.max(20, this.bpm) * this.sampleRate);
    const fbGain = Math.min(0.93, this.delayFeedback * 0.90 + 0.3 * B);
    const delayWet = (this.delayFeedback < 0.01 && this.delayTime < 0.01)
      ? 0.0
      : Math.min(0.65, Math.max(this.delayFeedback * 0.72, this.delayTime > 0.02 ? 0.28 : 0.0));

    for (let i = 0; i < len; i++) {
      this.stepSequencer();

      // Pitch slide portamento
      if (Math.abs(this.targetFreq - this.freq) > 0.01) {
        this.freq = this.targetFreq + (this.freq - this.targetFreq) * this.slideSpeed;
      }

      // Advance Oscillator Phase
      const dt = this.freq / this.sampleRate;
      this.phase += dt;
      if (this.phase >= 1.0) this.phase -= 1.0;

      // Raw Oscillator Output
      let rawOsc = 0;
      if (this.voice === 2) {   // #1005 SUPER: 5 saws, 0 / +-11 / +-23 cents, one filter
        const R = AcidWorkletProcessor.SUP_R; let sum = 0;
        for (let v = 0; v < 5; v++) { const dv = dt * R[v]; let ph = this.sp[v] + dv; if (ph >= 1) ph -= 1; this.sp[v] = ph; sum += (2 * ph - 1) - this.polyBlep(ph, dv); }
        rawOsc = sum * 0.5;
      } else if (this.waveform === 0) {
        rawOsc = (2.0 * this.phase) - 1.0;
        rawOsc -= this.polyBlep(this.phase, dt);
      } else {
        const duty = 0.55;
        rawOsc = this.phase < duty ? 1.0 : -1.0;
        rawOsc += this.polyBlep(this.phase, dt);
        rawOsc -= this.polyBlep((this.phase + (1.0 - duty)) % 1.0, dt);
      }

      if (this.voice === 1) {   // #1005 SUB: a square one octave down under the 303 (Moroder bass)
        const ds = dt * 0.5; this.subPh += ds; if (this.subPh >= 1) this.subPh -= 1;
        let sq = this.subPh < 0.5 ? 1 : -1; sq += this.polyBlep(this.subPh, ds); sq -= this.polyBlep((this.subPh + 0.5) % 1, ds);
        rawOsc = rawOsc * 0.72 + sq * 0.62;
      }

      // Envelope step
      this.filterEnv *= envDecayCoef;
      // #688 gate timing and VCA
      if (this.gateTimer !== Infinity && --this.gateTimer <= 0) { this.gateOn = false; this.gateTimer = Infinity; }
      if (this.gateOn) { this.vcaPeak *= vcaHoldCoef; this.vcaEnv += (this.vcaPeak - this.vcaEnv) * vcaAtt; }
      else this.vcaEnv -= this.vcaEnv * vcaRel;
      // accent sweep: charges towards the accented filter envelope, drains slowly
      const accT = this.currentAccent ? this.accent * this.filterEnv : 0;
      this.accSweep += (accT - this.accSweep) * (accT > this.accSweep ? accUp : accDown);

      // Cutoff calculation: base + (envMod * filterEnv) + extra accent spike
      let envCut = this.envMod * this.filterEnv + this.accSweep * 0.75;   // #688 accent through the sweep circuit
      const targetCutoff = Math.min(18000, baseCutoff * Math.pow(16, envCut));

      // 4-Pole Diode Ladder Filter (2x oversampled for numerical stability)
      const k = resoNow * 3.85;
      const f = Math.tan((Math.PI * targetCutoff) / (this.sampleRate * 2));
      const g = f / (1.0 + f);

      // #607 both passes take the same oscillator sample (real 2x oversampling). Before, pass 2 was fed pass 1's
      // output, so the 'oversampling' was two ladders in series, and any input gain compounded and blew up.
      // #1006 nonlinear ladder: real 2x oversampling (the input is interpolated between samples, the two outputs averaged),
      // a soft clip on every stage input, and a high-pass (~120 Hz) inside the resonance loop like the 303: bass stays
      // thin at high RESONANCE, squelch gets rounder instead of harsher.
      const xin = rawOsc * (1.0 + k * 0.5);
      const hpA = 0.0157 * 48000 / this.sampleRate;   // ~120 Hz one-pole on the 2x rate
      let sig = 0;
      for (let os = 0; os < 2; os++) {
        const x = os === 0 ? 0.5 * (this.xPrev + xin) : xin;
        this.fbHp += (this.s4 - this.fbHp) * hpA;
        const fb = Math.tanh(k * (this.s4 - this.fbHp * 0.45));
        const u = x - fb;
        const v1 = (2 * Math.tanh(0.5 * u) - this.s1) * g;   /* soft above ~1 */ const y1 = v1 + this.s1; this.s1 = y1 + v1;
        const v2 = (y1 - this.s2) * g; const y2 = v2 + this.s2; this.s2 = y2 + v2;
        const v3 = (y2 - this.s3) * g; const y3 = v3 + this.s3; this.s3 = y3 + v3;
        const v4 = (y3 - this.s4) * g; const y4 = v4 + this.s4; this.s4 = y4 + v4;
        sig += y4 * 0.5;
      }
      this.xPrev = xin;

      // VCA & Accent Gain boost
      let amp = this.vcaEnv;
      if (this.currentAccent) {
        amp *= (1.0 + this.accent * 0.6);
      }
      let outSig = sig * amp * this.makeup;   // #607 was x 0.8; makeup calibrated so the default patch sits near a mastered track's level

      // High-Pass DC-Blocker (15 Hz)
      const dcAlpha = 0.998;
      this.dcOut = outSig - this.dcIn + dcAlpha * this.dcOut;
      this.dcIn = outSig;

      // Gemini_acid: TB-03 Overdrive stage
      let postOd = this.dcOut;
      if (odAmount > 0.005) {
        const x = postOd * odDrive;
        const sat = Math.tanh(x + 0.14 * x * x);   // #688 was '- 0.11': a constant DC offset into the master whenever OVERDRIVE was up
        postOd = postOd * (1.0 - odAmount) + sat * odMakeup * odAmount * 1.35;
      }

      // #688 DC blocker after the overdrive (its asymmetric curve makes a little DC on loud notes)
      this.odDcOut = postOd - this.odDcIn + 0.998 * this.odDcOut; this.odDcIn = postOd; postOd = this.odDcOut;

      // Gemini_acid: TB-03 Tape / Digital Delay stage
      this.smoothDelay += (targetDelaySamples - this.smoothDelay) * 0.0012;
      const readPos = this.delayWrite - this.smoothDelay;
      const rInt = Math.floor(readPos);
      const frac = readPos - rInt;
      const idx0 = rInt & this.delayMask;
      const idx1 = (rInt + 1) & this.delayMask;
      const delayed = this.delayBuf[idx0] + frac * (this.delayBuf[idx1] - this.delayBuf[idx0]);

      // Warm bandpass filter in feedback path (~3.2 kHz LP + DC block)
      this.delayLp += 0.32 * (delayed - this.delayLp);
      const fbSig = this.delayLp - this.delayDcIn + 0.995 * this.delayDcOut;
      this.delayDcIn = this.delayLp;
      this.delayDcOut = fbSig;

      let dL = delayed, dR = delayed;
      if (this.ping) {   // #1006 ping-pong: the dry note feeds the left line only, each line feeds the other
        const dRr = this.delayBufR[idx0] + frac * (this.delayBufR[idx1] - this.delayBufR[idx0]);
        this.delayLpR += 0.32 * (dRr - this.delayLpR);
        const fbR = this.delayLpR - this.delayDcInR + 0.995 * this.delayDcOutR; this.delayDcInR = this.delayLpR; this.delayDcOutR = fbR;
        this.delayBuf[this.delayWrite] = Math.tanh(postOd + fbR * fbGain);
        this.delayBufR[this.delayWrite] = Math.tanh(fbSig * fbGain);
        dR = dRr;
      } else {
        this.delayBuf[this.delayWrite] = Math.tanh(postOd + fbSig * fbGain);
        this.delayBufR[this.delayWrite] = 0;
      }
      this.delayWrite = (this.delayWrite + 1) & this.delayMask;

      let sL = postOd + dL * delayWet, sR = postOd + dR * delayWet;
      if (this.voice === 2) {   // #1006 SUPER width: a short chorus, opposite phases left / right (sums back to a chorus in mono)
        this.chBuf[this.chPos] = postOd; this.chPh += 0.35 / this.sampleRate; if (this.chPh >= 1) this.chPh -= 1;
        const m = Math.sin(2 * Math.PI * this.chPh), ms = 0.001 * this.sampleRate, cb = this.chBuf;
        const pL = this.chPos - (9 + 3 * m) * ms, iL = Math.floor(pL), fL = pL - iL, cL = cb[iL & 4095] + (cb[(iL + 1) & 4095] - cb[iL & 4095]) * fL;
        const pR = this.chPos - (9 - 3 * m) * ms, iR = Math.floor(pR), fR = pR - iR, cR = cb[iR & 4095] + (cb[(iR + 1) & 4095] - cb[iR & 4095]) * fR;
        sL = sL * 0.78 + cL * 0.42; sR = sR * 0.78 + cR * 0.42;
        this.chPos = (this.chPos + 1) & 4095;
      }
      if (verbAmt > 0.005 || this.rvTail > 0) {   // #1006 reverb: 4 delay lines, Hadamard mix, damped, ~1.6 s
        const ri = (postOd + (dL + dR) * 0.5 * delayWet) * 0.35;
        const o0 = this.rvBuf[0][this.rvPos[0]], o1 = this.rvBuf[1][this.rvPos[1]], o2 = this.rvBuf[2][this.rvPos[2]], o3 = this.rvBuf[3][this.rvPos[3]];
        const h0 = (o0 + o1 + o2 + o3) * 0.5, h1 = (o0 - o1 + o2 - o3) * 0.5, h2 = (o0 + o1 - o2 - o3) * 0.5, h3 = (o0 - o1 - o2 + o3) * 0.5;
        const lp = this.rvLp, bf = this.rvBuf, ps = this.rvPos, ln = this.rvLen;   // no arrays made per sample (audio thread)
        lp[0] += (h0 - lp[0]) * 0.65; lp[1] += (h1 - lp[1]) * 0.65; lp[2] += (h2 - lp[2]) * 0.65; lp[3] += (h3 - lp[3]) * 0.65;
        bf[0][ps[0]] = ri + lp[0] * 0.82; bf[1][ps[1]] = ri + lp[1] * 0.82; bf[2][ps[2]] = ri + lp[2] * 0.82; bf[3][ps[3]] = ri + lp[3] * 0.82;
        if (++ps[0] >= ln[0]) ps[0] = 0; if (++ps[1] >= ln[1]) ps[1] = 0; if (++ps[2] >= ln[2]) ps[2] = 0; if (++ps[3] >= ln[3]) ps[3] = 0;
        const w = verbAmt * 0.55;
        sL += (o0 + o2) * w; sR += (o1 + o3) * w;
        this.rvTail = Math.abs(o0) + Math.abs(o1) > 1e-5 ? 1 : 0;
      }
      if (pumpAmt > 0.005 && this.running) {   // #1006 PUMP: down on each quarter of the TB-03's own clock, back up over the beat
        const fq = this.beatPh - Math.floor(this.beatPh), atkB = 0.004 * this.bpm / 60;   // 4 ms down, so no click
        const gd = 1 - pumpAmt * Math.exp(-fq * 4.5) * Math.min(1, fq / atkB);
        sL *= gd; sR *= gd;
      }
      this.beatPh += beatInc;
      // #607 soft safety stage: untouched below 0.7, rounds off above it, never past 1.0
      { const aL = Math.abs(sL); if (aL > 0.7) sL = Math.sign(sL) * (0.7 + 0.3 * Math.tanh((aL - 0.7) / 0.3)); }
      { const aR = Math.abs(sR); if (aR > 0.7) sR = Math.sign(sR) * (0.7 + 0.3 * Math.tanh((aR - 0.7) / 0.3)); }
      if (Math.abs(sL) + Math.abs(sR) < 2e-5) this.idle++; else this.idle = 0;   // #688
      outL[i] = sL;
      outR[i] = sR;
    }

    return true;
  }
}

AcidWorkletProcessor.DLY_BEATS = [0.25, 1 / 3, 0.375, 0.5, 2 / 3, 0.75, 1, 1.5];   // #618
AcidWorkletProcessor.SUP_R = [1, Math.pow(2, -11 / 1200), Math.pow(2, 11 / 1200), Math.pow(2, -23 / 1200), Math.pow(2, 23 / 1200)];   // #1005
AcidWorkletProcessor.PARAMS = new Set(['pump', 'lfoBars', 'reverb', 'ping', 'voice', 'keyCents', 'rateMul', 'bpm', 'tuning', 'cutoff', 'resonance', 'envMod', 'decay', 'accent', 'overdrive', 'delayTime', 'delayFeedback', 'waveform', 'transpose']);
registerProcessor('vire-acid', AcidWorkletProcessor);
