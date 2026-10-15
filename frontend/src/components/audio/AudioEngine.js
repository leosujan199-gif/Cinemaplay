import { getVideo } from "@/lib/video-element";
import { CHANNEL_GAIN, CHANNELS, AUDIO_PRESETS } from "@/lib/audio-config";

// Generates synthetic cinema ambient HVAC / room tone buffer
function noiseBuffer(ctx, seconds, brown = false) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      } else d[i] = w;
    }
  }
  return buf;
}

// Generates an auditorium impulse response with authentic cinema acoustics:
// 1. Initial direct silence / pre-delay (~18ms)
// 2. Early reflections cluster (screen wall, side walls, ceiling bounce)
// 3. Diffuse late tail with frequency-dependent absorption (soft wall panels)
function generateCinemaImpulse(ctx, seconds = 1.0) {
  const sampleRate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sampleRate * seconds));
  const buf = ctx.createBuffer(2, len, sampleRate);

  // Early reflection delay taps in seconds
  const earlyTaps = [
    { t: 0.016, amp: 0.45 },
    { t: 0.024, amp: -0.38 },
    { t: 0.035, amp: 0.30 },
    { t: 0.048, amp: -0.22 },
    { t: 0.065, amp: 0.18 },
  ];

  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    const stereoOffset = c === 1 ? 0.003 : 0;

    // Direct sound impulse
    d[0] = 1.0;

    // Apply discrete early reflections
    for (const tap of earlyTaps) {
      const idx = Math.floor((tap.t + stereoOffset) * sampleRate);
      if (idx < len) {
        d[idx] += tap.amp * (c === 1 ? -0.9 : 1.0);
      }
    }

    // Diffuse tail with high-frequency acoustic damping
    let lpFilter = 0;
    const decayRate = 4.2 / seconds;
    for (let i = Math.floor(0.018 * sampleRate); i < len; i++) {
      const t = i / sampleRate;
      const env = Math.exp(-t * decayRate);
      const rawNoise = (Math.random() * 2 - 1) * env * 0.28;

      // Single-pole lowpass to model high-frequency absorption of cinema wall fabric
      lpFilter = lpFilter * 0.88 + rawNoise * 0.12;
      d[i] += lpFilter;
    }
  }
  return buf;
}

/**
 * Acoustic impulse response synthesis representing a massive 900-seat single-screen commercial cinema hall:
 * - Environment: 40-meter deep auditorium, high ceiling, carpeted floor, heavy acoustic side drapes, concrete rear wall.
 * - Sub-bass: 80 Hz horn-loaded subwoofer resonance modeling acoustic room mode excitation behind screen.
 * - High-end: Smooth low-pass 12 dB/octave slope cut at 10.8 kHz to emulate high-frequency air dispersion and wall absorption.
 * - Spatial Reverb: Convolution hall reverb, 2.8-second decay time (RT60), 35 ms pre-delay representing initial reflection slapback from concrete back wall.
 * - Overall character: Deep, reverberant, cinematic, booming, zero crowd noise, preserving front-center dialogue clarity.
 *
 * @param {AudioContext} ctx
 * @param {Object} [options]
 * @param {number} [options.decaySeconds=2.8] RT60 decay time in seconds
 * @param {number} [options.preDelaySeconds=0.035] Pre-delay for concrete rear-wall slapback in seconds (35 ms)
 * @returns {AudioBuffer} 2-channel stereo acoustic impulse response
 */
export function generateCommercialCinemaHallImpulse(ctx, options = {}) {
  const sampleRate = ctx.sampleRate;
  const decaySeconds = options.decaySeconds ?? 2.8;
  const preDelaySeconds = options.preDelaySeconds ?? 0.035;
  const lengthSeconds = Math.max(0.6, decaySeconds + 0.4);
  const totalSamples = Math.floor(sampleRate * lengthSeconds);
  const preDelaySamples = Math.floor(sampleRate * preDelaySeconds);
  const buf = ctx.createBuffer(2, totalSamples, sampleRate);

  // RT60 = 2.8s -> amplitude decays by 60 dB (factor of 1000):
  // env(t) = exp(-decayRate * t), where decayRate = ln(1000) / decaySeconds
  const decayRate = 6.907755 / decaySeconds;

  // Discrete early reflection slapback taps representing back concrete wall and high ceiling bounces:
  // Pre-delay is 35 ms (direct-to-rear-wall reflection at listener position in 40m hall)
  const reflections = [
    { t: preDelaySeconds, amp: 0.52, phase: 1.0 },             // Primary specular concrete rear wall slapback
    { t: preDelaySeconds + 0.0125, amp: -0.38, phase: -0.9 },    // High ceiling bounce (~14m truss)
    { t: preDelaySeconds + 0.0262, amp: 0.31, phase: 0.8 },     // Rear wall / side drape corner reflection
    { t: preDelaySeconds + 0.0435, amp: -0.25, phase: -0.7 },    // Balcony / upper concrete riser slapback
    { t: preDelaySeconds + 0.0610, amp: 0.20, phase: 0.6 },     // High ceiling rear perimeter bounce
    { t: preDelaySeconds + 0.0820, amp: -0.16, phase: -0.5 },    // Secondary cross-auditorium reflection
  ];

  // 10.8 kHz 2-pole (12 dB/octave) Butterworth low-pass filter coefficients:
  // fc = 10800 Hz, Q = 0.7071
  const fc = Math.min(10800, sampleRate * 0.45);
  const omega = (2 * Math.PI * fc) / sampleRate;
  const sinOmega = Math.sin(omega);
  const cosOmega = Math.cos(omega);
  const alpha = sinOmega / (2 * 0.70710678);
  const b0 = (1 - cosOmega) / 2;
  const b1 = 1 - cosOmega;
  const b2 = (1 - cosOmega) / 2;
  const a0 = 1 + alpha;
  const a1 = -2 * cosOmega;
  const a2 = 1 - alpha;

  const nb0 = b0 / a0;
  const nb1 = b1 / a0;
  const nb2 = b2 / a0;
  const na1 = a1 / a0;
  const na2 = a2 / a0;

  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    // Subtle interaural delay (0.75 ms) between Left and Right ear for wide binaural envelopment
    const stereoOffset = c === 1 ? 0.00075 : 0;

    // 1. Direct Sound Arrival at t = 0
    d[0] = 1.0;

    // 2. Concrete Rear Wall Slapback & Early Reflections Cluster (starting at 35 ms)
    for (const ref of reflections) {
      const idx = Math.floor((ref.t + stereoOffset) * sampleRate);
      if (idx < totalSamples) {
        const chScale = c === 1 ? ref.phase : 1.0;
        d[idx] += ref.amp * chScale;
      }
    }

    // 3. Diffuse Hall Reverberation Tail (RT60 = 2.8s) with Frequency-Dependent Drape & Air Absorption
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    let progressiveAbsorption = 0;

    for (let i = preDelaySamples; i < totalSamples; i++) {
      const t = (i - preDelaySamples) / sampleRate;
      const env = Math.exp(-t * decayRate);

      // Clean Gaussian random noise (zero crowd noise, pure auditorium air acoustics)
      const u1 = Math.max(1e-7, Math.random());
      const u2 = Math.random();
      const whiteNoise = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);

      const rawSample = whiteNoise * env * 0.35;

      // Apply 12 dB/octave 10.8 kHz Butterworth lowpass
      const filtered10k8 = nb0 * rawSample + nb1 * x1 + nb2 * x2 - na1 * y1 - na2 * y2;
      x2 = x1;
      x1 = rawSample;
      y2 = y1;
      y1 = filtered10k8;

      // Progressive high-frequency damping modeling velour side drapes and air travel over 40m
      const dampingFactor = Math.min(0.92, 0.72 + (t / decaySeconds) * 0.20);
      progressiveAbsorption = progressiveAbsorption * dampingFactor + filtered10k8 * (1.0 - dampingFactor);

      // 4. Sub-Bass Horn-Loaded Subwoofer Modal Resonance (80 Hz)
      // Screen-mounted horn subwoofers excite room modes at 80 Hz with punchy acoustic resonance
      const subResonance = 0.18 * Math.sin(2 * Math.PI * 80 * t) * Math.exp(-t * 2.2);

      d[i] += progressiveAbsorption + (c === 1 ? -subResonance * 0.8 : subResonance);
    }
  }

  return buf;
}

/**
 * Instantiates the complete standalone DSP processing chain for the 900-seat Commercial Cinema Hall:
 *
 *   Source (MediaElementAudioSourceNode)
 *       │
 *       ▼
 *   Preamp Headroom (-2 dB)
 *       │
 *       ├───────────────────────────────────────────────────────┐ (Dialogue Preservation)
 *       │                                                       │
 *       ▼                                                       ▼
 *   Horn-Loaded Subwoofer Low-Shelf (+6 dB @ 80 Hz)         3-Stage Dialogue Clarity Matrix
 *       │                                                   - 140 Hz Highpass (low rumble cleanup)
 *       ▼                                                   - 380 Hz Peaking (-2 dB boxiness cut)
 *   Air Dispersion Low-Pass (12 dB/oct @ 10.8 kHz)          - 2.4 kHz Peaking (+4.2 dB formant presence)
 *       │                                                   - 4.5 kHz Peaking (+2.0 dB consonant air)
 *       ├───────────────────────────────┐                       │
 *       │ (Dry Path - 65%)              │ (Reverb Path)         │
 *       ▼                               ▼                       ▼
 *   Dry Gain (0.65)             Convolution Reverb       Front-Center Channel
 *       │                       (2.8s decay, 35ms slap)         │
 *       │                               │                       │
 *       │                               ▼                       │
 *       │                       Wet Gain (0.35)                 │
 *       │                               │                       │
 *       └───────────────────────┬───────┴───────────────────────┘
 *                               ▼
 *                       Summing Bus
 *                               │
 *                               ▼
 *                       Protection Limiter (-1.0 dB peak)
 *                               │
 *                               ▼
 *                       Master Output Gain
 *                               │
 *                               ▼
 *                       Destination (Speakers / Headphones)
 */
export function createCommercialCinemaDSPChain(ctx, options = {}) {
  const preamp = new GainNode(ctx, { gain: options.preampGain ?? 0.80 });

  // Sub-bass: +6 dB low-shelf boost tuned at 80 Hz (horn-loaded screen subwoofers)
  const hornSub = new BiquadFilterNode(ctx, {
    type: "lowshelf",
    frequency: options.subFrequency ?? 80,
    gain: options.subGain ?? 6.0,
  });

  // High-end: Smooth low-pass 12 dB/octave slope cut at 10.8 kHz (air dispersion & drape absorption)
  const airDispersion = new BiquadFilterNode(ctx, {
    type: "lowpass",
    frequency: options.highCutFrequency ?? 10800,
    Q: options.highCutQ ?? 0.7071,
  });

  // 3-Stage Dialogue Clarity Matrix (Center speech preservation)
  const dialHP = new BiquadFilterNode(ctx, { type: "highpass", frequency: 140, Q: 0.707 });
  const dialBox = new BiquadFilterNode(ctx, { type: "peaking", frequency: 380, Q: 1.4, gain: -2.0 });
  const dialPresence = new BiquadFilterNode(ctx, { type: "peaking", frequency: 2400, Q: 1.5, gain: 4.2 });
  const dialAir = new BiquadFilterNode(ctx, { type: "peaking", frequency: 4500, Q: 1.2, gain: 2.0 });
  dialHP.connect(dialBox).connect(dialPresence).connect(dialAir);

  // Convolution Reverb (2.8s decay, 35 ms pre-delay)
  const convolver = ctx.createConvolver();
  convolver.buffer = generateCommercialCinemaHallImpulse(ctx, {
    decaySeconds: options.decaySeconds ?? 2.8,
    preDelaySeconds: options.preDelaySeconds ?? 0.035,
  });

  // Spatial Reverb Wet/Dry Split: 35% wet / 65% dry
  const dryGain = new GainNode(ctx, { gain: options.dryMix ?? 0.65 });
  const wetGain = new GainNode(ctx, { gain: options.wetMix ?? 0.35 });

  const bus = ctx.createGain();

  // Master Transparent Protection Limiter
  const limiter = new DynamicsCompressorNode(ctx, {
    threshold: -1.0,
    knee: 3,
    ratio: 20,
    attack: 0.002,
    release: 0.15,
  });

  const master = ctx.createGain();

  preamp.connect(hornSub).connect(airDispersion);
  airDispersion.connect(dryGain).connect(bus);
  airDispersion.connect(convolver).connect(wetGain).connect(bus);
  bus.connect(limiter).connect(master);

  return {
    input: preamp,
    output: master,
    preamp,
    hornSub,
    airDispersion,
    convolver,
    dryGain,
    wetGain,
    bus,
    limiter,
    master,
    dialogue: { hp: dialHP, box: dialBox, presence: dialPresence, air: dialAir },
  };
}

const ramp = (param, v, ctx, tc = 0.06) => {
  if (!param) return;
  try {
    param.setTargetAtTime(Math.max(-100, Math.min(24000, v)), ctx.currentTime, tc);
  } catch {
    param.value = v;
  }
};

class AudioEngine {
  ctx = null;
  n = {};
  panners = {};
  chGains = {};
  speakerNodes = new Map();
  feeds = null;
  fxNodes = new Set();
  ambientSrc = null;
  cheerBuffer = null;
  cheerLoading = false;
  cheerSource = null;
  cheerGain = null;
  state = { playing: false };
  reverbFor = null;
  isUnfolding = false;
  pendingSpeakers = null;
  activeSpeakers = [];
  sourceChannels = 2;
  lastAudio = null;
  lastTheatre = null;

  ensure() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC({ latencyHint: "playback" });
    this.ctx = ctx;
    const n = this.n;

    // 1. Input Gain & Preamp Headroom (-2 dB to prevent filter inter-sample peaks)
    n.preamp = new GainNode(ctx, { gain: 0.85 });

    // 2. Cinema 6-Band Parametric EQ
    // Band 1: Sub-Bass Lowshelf (50 Hz)
    n.eqSub = new BiquadFilterNode(ctx, { type: "lowshelf", frequency: 50, gain: 0 });
    // Band 2: Punch Bass Peaking (130 Hz, Q 1.0)
    n.eqBass = new BiquadFilterNode(ctx, { type: "peaking", frequency: 130, Q: 1.0, gain: 0 });
    // Band 3: Low-Mid Peaking (420 Hz, Q 1.1) — removes auditorium boxiness
    n.eqLowMid = new BiquadFilterNode(ctx, { type: "peaking", frequency: 420, Q: 1.1, gain: 0 });
    // Band 4: Dialogue Presence Peaking (2500 Hz, Q 1.2) — vocal intelligibility
    n.eqPresence = new BiquadFilterNode(ctx, { type: "peaking", frequency: 2500, Q: 1.2, gain: 0 });
    // Band 5: High-Mid Peaking (5000 Hz, Q 1.0) — crisp foley and sound effects
    n.eqHighMid = new BiquadFilterNode(ctx, { type: "peaking", frequency: 5000, Q: 1.0, gain: 0 });
    // Band 6: Cinema Treble Highshelf (9500 Hz) — gentle cinematic X-curve roll-off
    n.eqTreble = new BiquadFilterNode(ctx, { type: "highshelf", frequency: 9500, gain: 0 });

    // Dedicated 900-Seat Commercial Cinema Hall Acoustic Processing Nodes:
    // Sub-bass: +6 dB low-shelf boost tuned at 80 Hz, mimicking horn-loaded screen subwoofers
    n.hornSub = new BiquadFilterNode(ctx, { type: "lowshelf", frequency: 80, gain: 0 });
    // High-end: Smooth low-pass 12 dB/octave slope cut at 10.8 kHz to emulate air dispersion & wall drape absorption
    n.airDispersion = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 22000, Q: 0.707 });

    n.preamp
      .connect(n.eqSub)
      .connect(n.eqBass)
      .connect(n.eqLowMid)
      .connect(n.eqPresence)
      .connect(n.eqHighMid)
      .connect(n.eqTreble)
      .connect(n.hornSub)
      .connect(n.airDispersion);

    // Movie Level Gain
    n.movie = ctx.createGain();
    n.airDispersion.connect(n.movie);

    // 3. Summing Bus & Master Protection Limiter
    n.bus = ctx.createGain();

    // Studio-grade transparent protective limiter
    // Catches dynamic peaks from action scenes without pumping or distortion
    n.limiter = new DynamicsCompressorNode(ctx, {
      threshold: -1.5,
      knee: 4,
      ratio: 18,
      attack: 0.003,
      release: 0.18,
    });

    n.master = ctx.createGain();
    n.bus.connect(n.limiter).connect(n.master).connect(ctx.destination);

    // 4. Clean Stereo Bypass Path (for "Original" preset and stereo mode)
    n.direct = ctx.createGain();
    n.direct.gain.value = 1;
    n.hallDry = n.direct; // Explicit alias for dry mix
    n.movie.connect(n.direct).connect(n.bus);

    // 5. Virtual Surround Matrix Processing
    n.surround = ctx.createGain();
    n.surround.gain.value = 0;
    n.surround.connect(n.bus);

    // 6-Channel Splitter (handles both stereo and multichannel sources)
    const split = ctx.createChannelSplitter(6);
    n.movie.connect(split);

    const L = ctx.createGain();
    const R = ctx.createGain();
    split.connect(L, 0);
    split.connect(R, 1);

    // Mid extraction: (L + R) * 0.707
    const mid = new GainNode(ctx, { gain: 0.707 });
    L.connect(mid);
    R.connect(mid);

    // -------------------------------------------------------------
    // 3-STAGE STUDIO-GRADE DIALOGUE CLARITY MATRIX (Center Channel)
    // -------------------------------------------------------------
    // Stage 1: High-Pass Filter (Low-end cleanup below 140 Hz)
    // Strips muddy rumble and heavy explosions so speech fundamentals stay punchy and clear
    n.dialHP = new BiquadFilterNode(ctx, { type: "highpass", frequency: 140, Q: 0.707 });

    // Stage 2: Body & Boxiness Attenuation (Peaking @ 380 Hz, Q 1.4, default -2.0 dB)
    // Strips boominess, chesty resonance and boxy room acoustics
    n.dialBox = new BiquadFilterNode(ctx, { type: "peaking", frequency: 380, Q: 1.4, gain: -2.0 });

    // Stage 3a: Formant Intelligibility Band (Center @ 2.4 kHz, Q 1.5, default +3.0 dB)
    // Enhances vowel formants and dialogue presence to cut through dense music
    n.dialPresence = new BiquadFilterNode(ctx, { type: "peaking", frequency: 2400, Q: 1.5, gain: 3.0 });

    // Stage 3b: Air & Consonant Diction Band (Center @ 4.5 kHz, Q 1.2, default +1.8 dB)
    // Delivers crisp sibilance and consonant diction (t, k, s, p) without harsh digital sizzle
    n.dialAir = new BiquadFilterNode(ctx, { type: "peaking", frequency: 4500, Q: 1.2, gain: 1.8 });

    // Maintain backwards compatibility alias
    n.dialogueProcessor = n.dialPresence;

    // Connect Mid through 3-Stage Dialogue Clarity Matrix
    mid.connect(n.dialHP).connect(n.dialBox).connect(n.dialPresence).connect(n.dialAir);

    // Discrete Center Channel (from channel 2 in 5.1/7.1 sources if available)
    const discreteCenter = ctx.createGain();
    split.connect(discreteCenter, 2);

    // Unified Center Speech Bus: combines extracted dialogue + discrete center
    const centerBus = ctx.createGain();
    n.dialAir.connect(centerBus);
    discreteCenter.connect(centerBus);

    // -------------------------------------------------------------
    // CENTER DIALOGUE SUBTRACTION FROM FRONT STAGE (FL & FR)
    // Prevents center speech from smearing into left/right screen speakers,
    // eliminating comb filtering and widening the acoustic movie stage.
    // -------------------------------------------------------------
    const lStage = ctx.createGain();
    const rStage = ctx.createGain();
    L.connect(lStage);
    R.connect(rStage);

    const centerSubtract = new GainNode(ctx, { gain: -0.42 });
    mid.connect(centerSubtract);
    centerSubtract.connect(lStage);
    centerSubtract.connect(rStage);

    // -------------------------------------------------------------
    // SPECTRAL MASKING PROTECTION (Side & Surround Channels)
    // -------------------------------------------------------------
    // Side extraction: (L - R) * 0.707
    const side = new GainNode(ctx, { gain: 0.707 });
    const invR = new GainNode(ctx, { gain: -1 });
    L.connect(side);
    R.connect(invR).connect(side);

    // Notch 1 kHz - 3.5 kHz range on side (surround) channels (default -1.5 dB @ 2.2 kHz)
    // Carves out a clean physical acoustic pocket for center dialogue
    n.sidePocket = new BiquadFilterNode(ctx, { type: "peaking", frequency: 2200, Q: 1.0, gain: -1.5 });
    side.connect(n.sidePocket);

    // -------------------------------------------------------------
    // EARLY REFLECTIONS NETWORK (Auditorium Wall Delays)
    // Simulates physical discrete auditorium wall and ceiling reflections.
    // Uses prime incommensurate delay times (14.6ms, 22.3ms, 34.7ms, 11.6ms)
    // with acoustic wall fabric absorption filtering to wrap sound around
    // walls without introducing comb filtering or muddy echoes.
    // -------------------------------------------------------------
    n.erMaster = new GainNode(ctx, { gain: 0.7 });

    // Left Auditorium Wall reflection: ~14.6 ms + 6.2 kHz wall fabric absorption
    const erLeftD = new DelayNode(ctx, { delayTime: 0.0146 });
    const erLeftLP = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 6200, Q: 0.7 });
    const erLeftGain = new GainNode(ctx, { gain: 0.65 });
    n.sidePocket.connect(erLeftD).connect(erLeftLP).connect(erLeftGain);

    // Right Auditorium Wall reflection: ~22.3 ms prime offset + 5.8 kHz absorption
    const erRightD = new DelayNode(ctx, { delayTime: 0.0223 });
    const erRightLP = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 5800, Q: 0.7 });
    const erRightGain = new GainNode(ctx, { gain: 0.65 });
    n.sidePocket.connect(erRightD).connect(erRightLP).connect(erRightGain);

    // Rear Auditorium Back-Wall reflection: ~34.7 ms + 4.8 kHz depth roll-off
    const erRearD = new DelayNode(ctx, { delayTime: 0.0347 });
    const erRearLP = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 4800, Q: 0.7 });
    const erRearGain = new GainNode(ctx, { gain: 0.5 });
    n.sidePocket.connect(erRearD).connect(erRearLP).connect(erRearGain);

    // Ceiling Plane reflection: ~11.6 ms overhead acoustic bounce
    const erCeilD = new DelayNode(ctx, { delayTime: 0.0116 });
    const erCeilBP = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 2200, Q: 0.8 });
    const erCeilGain = new GainNode(ctx, { gain: 0.45 });
    mid.connect(erCeilD).connect(erCeilBP).connect(erCeilGain);

    // Side surround processing: decorrelation delay + high-frequency roll-off (7.2 kHz)
    const sideLP = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 7200, Q: 0.7 });
    const sideD = new DelayNode(ctx, { delayTime: 0.018 });
    n.sidePocket.connect(sideLP).connect(sideD);

    const sideNeg = new GainNode(ctx, { gain: -1 });
    sideD.connect(sideNeg);

    // Discrete Surrounds (from channels 4 & 5 if 5.1/7.1 source)
    const discreteSL = ctx.createGain();
    const discreteSR = ctx.createGain();
    split.connect(discreteSL, 4);
    split.connect(discreteSR, 5);

    // Blend Left/Right wall delays into Surround Left & Surround Right
    const slMix = new GainNode(ctx, { gain: 1 });
    sideD.connect(slMix);
    erLeftGain.connect(n.erMaster).connect(slMix);
    discreteSL.connect(slMix);

    const srMix = new GainNode(ctx, { gain: 1 });
    sideNeg.connect(srMix);
    erRightGain.connect(n.erMaster).connect(srMix);
    discreteSR.connect(srMix);

    // Rear surround processing: longer delay + 5.5 kHz roll-off for depth
    const rearD = new DelayNode(ctx, { delayTime: 0.028 });
    const rearLP = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 5500, Q: 0.7 });
    sideD.connect(rearD).connect(rearLP);

    const rearNeg = new GainNode(ctx, { gain: -1 });
    rearLP.connect(rearNeg);

    const rlMix = new GainNode(ctx, { gain: 1 });
    rearLP.connect(rlMix);
    erRearGain.connect(n.erMaster).connect(rlMix);
    discreteSL.connect(rlMix);

    const rrMix = new GainNode(ctx, { gain: 1 });
    const erRearNeg = new GainNode(ctx, { gain: -1 });
    erRearGain.connect(erRearNeg);
    rearNeg.connect(rrMix);
    erRearNeg.connect(n.erMaster).connect(rrMix);
    discreteSR.connect(rrMix);

    // Height / Overhead processing: subtle bandpass decorrelation + ceiling plane reflections
    const heightBP = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 1800, Q: 0.8 });
    const heightD = new DelayNode(ctx, { delayTime: 0.012 });
    mid.connect(heightBP).connect(heightD);

    const tlMix = new GainNode(ctx, { gain: 1 });
    heightD.connect(tlMix);
    erCeilGain.connect(n.erMaster).connect(tlMix);

    const trMix = new GainNode(ctx, { gain: 1 });
    heightD.connect(trMix);
    erCeilGain.connect(n.erMaster).connect(trMix);

    // -------------------------------------------------------------
    // BASS MANAGEMENT / LFE SHELF & ACTION PUNCH
    // - Subsonic highpass filter (22 Hz) to strip muddy DC rumble
    // - 80 Hz Linkwitz-Riley 4th order Lowpass crossover (cascaded Butterworth Q=0.707)
    // - Dedicated LFE sub-bass shelf (+2.5 dB @ 65 Hz) for deep physical chest impact
    // - 75 Hz sub punch filter for action scenes & explosions
    // -------------------------------------------------------------
    n.lfeSubsonic = new BiquadFilterNode(ctx, { type: "highpass", frequency: 22, Q: 0.707 });
    n.lfeLP1 = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 80, Q: 0.707 });
    n.lfeLP2 = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 80, Q: 0.707 });
    n.subPunch = new BiquadFilterNode(ctx, { type: "peaking", frequency: 75, Q: 1.2, gain: 0 });
    n.lfeShelf = new BiquadFilterNode(ctx, { type: "lowshelf", frequency: 65, gain: 2.0 });

    // Sum stereo bass with discrete LFE (channel 3) if present
    const discreteLFE = ctx.createGain();
    split.connect(discreteLFE, 3);

    mid.connect(n.lfeSubsonic);
    discreteLFE.connect(n.lfeSubsonic);

    n.lfeSubsonic
      .connect(n.lfeLP1)
      .connect(n.lfeLP2)
      .connect(n.subPunch)
      .connect(n.lfeShelf);

    const feeds = {
      L: lStage,
      R: rStage,
      C: centerBus,
      SL: slMix,
      SR: srMix,
      RL: rlMix,
      RR: rrMix,
      TL: tlMix,
      TR: trMix,
      LFE: n.lfeShelf,
    };
    this.feeds = feeds;

    // Instantiate composite HRTF 3D Panners for all 10 standard channel types (backwards compatibility)
    for (const ch of CHANNELS) {
      const g = new GainNode(ctx, { gain: CHANNEL_GAIN[ch] || 0.5 });
      const p = new PannerNode(ctx, {
        panningModel: "HRTF",
        distanceModel: "inverse",
        refDistance: 5.5,
        rolloffFactor: 0.55,
        maxDistance: 250,
      });
      feeds[ch].connect(g).connect(p).connect(n.surround);
      this.chGains[ch] = g;
      this.panners[ch] = p;
    }

    // If speakers were queued before audio context was initialized, configure them now
    if (this.pendingSpeakers) {
      const sps = this.pendingSpeakers;
      this.pendingSpeakers = null;
      this.setSpeakers(sps);
    }

    // 6. Auditorium Acoustics / Convolution Reverb
    n.conv = ctx.createConvolver();
    n.reverb = new GainNode(ctx, { gain: 0 });
    n.hallWet = n.reverb; // Explicit alias for wet mix
    n.movie.connect(n.conv).connect(n.reverb).connect(n.bus);

    // 7. Synthetic Room Tone (HVAC air ambience)
    n.ambient = new GainNode(ctx, { gain: 0 });
    n.ambientLP = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 260 });
    n.ambientLP.connect(n.ambient).connect(n.bus);

    // 8. 4DX Simulated Effects & Speaker Testing
    n.fx = new GainNode(ctx, { gain: 0.5 });
    n.fx.connect(n.bus);

    // 9. Subwoofer Bass Shake Analyser (20Hz - 80Hz low-frequency detection)
    n.bassAnalyser = ctx.createAnalyser();
    n.bassAnalyser.fftSize = 256;
    n.bassAnalyser.smoothingTimeConstant = 0.75;
    n.movie.connect(n.bassAnalyser);
    this.bassDataArray = new Uint8Array(n.bassAnalyser.frequencyBinCount);

    this.noise = noiseBuffer(ctx, 2);
    this.brown = noiseBuffer(ctx, 4, true);

    ctx.onstatechange = () => this.connectSource();
    this.connectSource();
    return ctx;
  }

  getBassEnergy() {
    if (!this.n?.bassAnalyser || !this.bassDataArray) return 0;
    try {
      this.n.bassAnalyser.getByteFrequencyData(this.bassDataArray);
      // Sample bins 1 to 5 (corresponds to approx 20Hz - 80Hz at 44.1/48kHz sample rate)
      let sum = 0;
      for (let i = 1; i <= 5; i++) {
        sum += this.bassDataArray[i];
      }
      return sum / (5 * 255);
    } catch {
      return 0;
    }
  }

  // Connects the single persistent HTML video element into Web Audio
  connectSource() {
    const ctx = this.ctx;
    if (!ctx || this.n.source) return;
    try {
      const v = getVideo();
      const src = ctx.createMediaElementSource(v);
      this.n.source = src;
      src.connect(this.n.preamp);
      this.sourceChannels = src.channelCount || 2;
      if (this.lastAudio) {
        this.apply(this.lastAudio, this.lastTheatre, this.state.playing);
      }
    } catch {
      // Element might already be connected or not ready
    }
  }

  get connected() {
    return !!this.n.source;
  }

  resume() {
    const ctx = this.ensure();
    if (ctx && ctx.state === "suspended") {
      ctx
        .resume()
        .then(() => this.connectSource())
        .catch(() => {});
    }
  }

  get outputChannels() {
    return this.ctx ? this.ctx.destination.maxChannelCount : 2;
  }

  /**
   * Applies audio settings, EQ bands, presets, and acoustics parameters.
   */
  apply(audio, theatre, playing) {
    this.lastAudio = audio;
    this.lastTheatre = theatre;
    if (this.isUnfolding) return; // Preserve active Dolby Atmos Unfold sequence
    const v = getVideo();

    // Fallback volume if Web Audio is suspended/not yet connected
    if (!this.n.source) {
      v.muted = audio.muted;
      v.volume = Math.max(0, Math.min(1, audio.master * audio.movie));
    } else {
      v.muted = false;
      v.volume = 1;
    }

    const ctx = this.ctx;
    if (!ctx) return;
    const n = this.n;
    this.state.playing = playing;

    // Ensure speakers are initialized for active theater
    if (theatre?.speakers && (!this.speakerNodes || this.speakerNodes.size !== theatre.speakers.length)) {
      this.setSpeakers(theatre.speakers);
    }

    // Master & Movie gain
    ramp(n.master.gain, audio.muted ? 0 : audio.master, ctx, 0.04);
    ramp(n.movie.gain, audio.movie, ctx, 0.04);

    const isCinemaAudioEnabled = audio.enabled !== false;
    const isOriginal = audio.preset === "original" || !isCinemaAudioEnabled;

    const bassKnob = (audio.bass ?? 0.6) - 0.6;
    const trebleKnob = (audio.treble ?? 0.5) - 0.5;
    const midKnob = (audio.midrange ?? 0.65) - 0.65;

    // 6-Band Parametric Cinema EQ
    if (isOriginal) {
      // Flat bypass for cinema EQ
      ramp(n.eqSub.gain, 0, ctx);
      ramp(n.eqBass.gain, 0, ctx);
      ramp(n.eqLowMid.gain, 0, ctx);
      ramp(n.eqPresence.gain, 0, ctx);
      ramp(n.eqHighMid.gain, 0, ctx);
      ramp(n.eqTreble.gain, 0, ctx);
      if (n.hornSub) ramp(n.hornSub.gain, 0, ctx);
      if (n.airDispersion) ramp(n.airDispersion.frequency, 22000, ctx);

      // Flat bypass for Dialogue Clarity Matrix, Wall Delays & LFE Shelf
      if (n.dialHP) ramp(n.dialHP.frequency, 20, ctx);
      if (n.dialBox) ramp(n.dialBox.gain, 0, ctx);
      if (n.dialPresence) ramp(n.dialPresence.gain, 0, ctx);
      if (n.dialAir) ramp(n.dialAir.gain, 0, ctx);
      if (n.sidePocket) ramp(n.sidePocket.gain, 0, ctx);
      if (n.erMaster) ramp(n.erMaster.gain, 0, ctx);
      if (n.lfeShelf) ramp(n.lfeShelf.gain, 0, ctx);
      if (n.subPunch) ramp(n.subPunch.gain, 0, ctx);
    } else {
      const eq = audio.eq || {};

      ramp(n.eqSub.gain, (eq.subBass ?? 2.0) + bassKnob * 4.0, ctx, 0.08);
      ramp(n.eqBass.gain, (eq.bass ?? 1.0) + bassKnob * 2.5, ctx, 0.08);
      ramp(n.eqLowMid.gain, (eq.lowMid ?? -0.8) + midKnob * 1.5, ctx, 0.08);
      ramp(n.eqPresence.gain, (eq.presence ?? 2.6) + midKnob * 3.0, ctx, 0.08);
      ramp(n.eqHighMid.gain, (eq.highMid ?? 1.2) + trebleKnob * 2.0, ctx, 0.08);
      ramp(n.eqTreble.gain, (eq.treble ?? -1.2) + trebleKnob * 3.5, ctx, 0.08);

      // -------------------------------------------------------------
      // 900-SEAT COMMERCIAL CINEMA HALL FILTERS & ACOUSTIC SPEC
      // -------------------------------------------------------------
      const isGrandCinema = audio.preset === "grand_cinema" || theatre?.id === "grand_cinema";
      if (n.hornSub) {
        const hornBoost = isGrandCinema ? (audio.subShelf80Hz ?? 6.0) : 0;
        ramp(n.hornSub.gain, hornBoost + bassKnob * 2.0, ctx, 0.08);
      }
      if (n.airDispersion) {
        const highCut = isGrandCinema ? (audio.highCut10k8 ?? 10800) : 22000;
        ramp(n.airDispersion.frequency, highCut, ctx, 0.08);
        n.airDispersion.Q.value = 0.707;
      }

      // -------------------------------------------------------------
      // DIALOGUE CLARITY MATRIX AUTOMATION & PROPORTIONAL HOOKUP
      // -------------------------------------------------------------
      const presetKey = audio.preset || "theater";
      const presetConfig = AUDIO_PRESETS[presetKey] || AUDIO_PRESETS.theater;
      const dm = presetConfig.dialogueMatrix || {
        presence: 3.0,
        boxiness: -1.5,
        air: 1.5,
        highPass: 140,
        sideNotch: -1.5,
      };

      const dialSlider = audio.dialogue ?? 0.65;
      const scale = dialSlider / 0.65;

      const targetPresence = dm.presence * scale;
      const targetAir = dm.air * Math.sqrt(Math.max(0.1, scale));
      const targetBox = dm.boxiness * Math.sqrt(Math.max(0.1, scale));
      const targetHP = dm.highPass || 140;
      const targetSideNotch = dm.sideNotch * Math.min(2.5, Math.max(0, scale));

      if (n.dialHP) ramp(n.dialHP.frequency, targetHP, ctx, 0.08);
      if (n.dialBox) ramp(n.dialBox.gain, targetBox, ctx, 0.08);
      if (n.dialPresence) ramp(n.dialPresence.gain, targetPresence, ctx, 0.08);
      if (n.dialAir) ramp(n.dialAir.gain, targetAir, ctx, 0.08);
      if (n.sidePocket) ramp(n.sidePocket.gain, targetSideNotch, ctx, 0.08);

      // Early Reflections Network (Auditorium Wall Delays)
      const erVal = audio.earlyReflections ?? (presetConfig.earlyReflections || 0.65);
      if (n.erMaster) ramp(n.erMaster.gain, erVal, ctx, 0.08);

      // Bass Management / LFE Shelf & Action Explosion Impact
      const lfeGain = (presetConfig.id === "atmos" ? 3.0 : 2.0) + bassKnob * 3.5;
      if (n.lfeShelf) ramp(n.lfeShelf.gain, lfeGain, ctx, 0.08);
      if (n.subPunch) ramp(n.subPunch.gain, Math.max(0, bassKnob * 4.0), ctx, 0.08);
    }

    // Routing Mode: Virtual Surround vs Direct Stereo
    const isGrandCinema = audio.preset === "grand_cinema" || theatre?.id === "grand_cinema";
    const useVirtual = !isOriginal && audio.mode === "virtual" && audio.virtualSurround !== false;
    const surroundIntensity = audio.surroundIntensity ?? 0.85;

    if (isGrandCinema) {
      // 900-seat Hall acoustic balance: 65% dry / 35% wet
      const dryTarget = isOriginal ? 1.0 : (audio.dryMix ?? 0.65);
      ramp(n.direct.gain, dryTarget, ctx, 0.1);
      ramp(n.surround.gain, useVirtual ? Math.min(1.4, 0.95 * surroundIntensity) : 0, ctx, 0.1);
    } else {
      ramp(n.direct.gain, useVirtual ? 0 : 1.0, ctx, 0.1);
      ramp(n.surround.gain, useVirtual ? Math.min(1.4, 0.95 * surroundIntensity) : 0, ctx, 0.1);
    }

    // Scale individual virtual speaker nodes in real time
    if (this.speakerNodes && useVirtual) {
      for (const node of this.speakerNodes.values()) {
        const { ch, gain, baseGain } = node;
        let scale = 1.0;
        if (ch === "SL" || ch === "SR" || ch === "RL" || ch === "RR" || ch === "TL" || ch === "TR") {
          scale = surroundIntensity;
        } else if (ch === "LFE") {
          scale = Math.max(0.2, 1.0 + bassKnob * 0.7);
        }
        ramp(gain.gain, baseGain * scale, ctx, 0.08);
      }
    }

    // Multichannel device output (Dolby Atmos Surround 7.1)
    const dest = ctx.destination;
    const wantChannels = (audio.mode === "discrete" || audio.preset === "atmos") ? Math.min(dest.maxChannelCount, 8) : 2;
    if (dest.channelCount !== wantChannels) {
      dest.channelCount = wantChannels;
      dest.channelInterpretation = "speakers";
    }

    // 4DX and test sound effects volume
    ramp(n.fx.gain, audio.effectsVolume ?? 0.5, ctx);

    // Synthetic Room Tone / HVAC Ambience (zero crowd noise for pure acoustic hall)
    const ambientTarget =
      !isOriginal && audio.ambience && !isGrandCinema ? (audio.ambient ?? 0.22) * (playing ? 0.15 : 0.8) * 0.4 : 0;
    ramp(n.ambient.gain, ambientTarget, ctx, playing ? 0.5 : 1.0);

    if (audio.ambience && !this.ambientSrc && !isOriginal && !isGrandCinema) {
      this.ambientSrc = new AudioBufferSourceNode(ctx, { buffer: this.brown, loop: true });
      this.ambientSrc.connect(n.ambientLP);
      this.ambientSrc.start();
    } else if ((!audio.ambience || isOriginal || isGrandCinema) && this.ambientSrc) {
      const s = this.ambientSrc;
      this.ambientSrc = null;
      setTimeout(() => {
        try {
          s.stop();
          s.disconnect();
        } catch {}
      }, 1200);
    }

    // Auditorium Reverb & Early Reflections
    if (theatre || isGrandCinema) {
      const wantsGrandImpulse = isGrandCinema || (theatre?.audio?.reverbSeconds && theatre.audio.reverbSeconds >= 2.5);
      const reverbKey = wantsGrandImpulse ? "grand_cinema" : (theatre?.id || "standard");

      if (this.reverbFor !== reverbKey) {
        if (wantsGrandImpulse) {
          n.conv.buffer = generateCommercialCinemaHallImpulse(ctx, {
            decaySeconds: 2.8,
            preDelaySeconds: 0.035,
          });
        } else {
          n.conv.buffer = generateCinemaImpulse(ctx, theatre?.audio?.reverbSeconds || 1.1);
        }
        this.reverbFor = reverbKey;
      }

      if (isGrandCinema) {
        // Spatial Reverb: 35% wet mix
        const wetTarget = isOriginal ? 0 : (audio.reverb ?? 0.35);
        ramp(n.reverb.gain, wetTarget, ctx, 0.15);
      } else {
        const reverbLevel = isOriginal ? 0 : (audio.reverb ?? theatre?.audio?.reverbDefault ?? 0.15);
        ramp(n.reverb.gain, Math.max(0, Math.min(0.5, reverbLevel * 0.8)), ctx, 0.15);
      }
    }
  }

  /**
   * Sets speaker coordinates in 3D space for the active theater.
   * Dynamically constructs calibrated HRTF panner nodes for ALL virtual speakers in the theater.
   */
  setSpeakers(speakers) {
    if (!speakers || !speakers.length) return;
    this.activeSpeakers = speakers;
    if (!this.ctx) {
      this.pendingSpeakers = speakers;
      return;
    }
    const ctx = this.ctx;

    // 1. Update legacy composite channel panners and gains for backwards compatibility
    for (const ch of CHANNELS) {
      const list = speakers.filter((s) => s.ch === ch);
      if (!list.length) {
        if (this.chGains[ch]) this.chGains[ch].gain.value = 0;
        continue;
      }
      const c = [0, 1, 2].map((i) => list.reduce((a, s) => a + s.pos[i], 0) / list.length);
      const p = this.panners[ch];
      if (p) {
        p.positionX.value = c[0];
        p.positionY.value = c[1];
        p.positionZ.value = c[2];
      }
      if (this.chGains[ch]) {
        this.chGains[ch].gain.value = CHANNEL_GAIN[ch] || 0.5;
      }
    }

    // 2. Disconnect previous individual virtual speaker nodes
    if (this.speakerNodes) {
      for (const node of this.speakerNodes.values()) {
        try {
          node.input?.disconnect();
          node.gain?.disconnect();
          node.panner?.disconnect();
        } catch {}
      }
      this.speakerNodes.clear();
    } else {
      this.speakerNodes = new Map();
    }

    if (!this.feeds) return;

    // 3. Connect all individual virtual speakers in the active theater
    const groupCounts = {};
    for (const sp of speakers) {
      groupCounts[sp.ch] = (groupCounts[sp.ch] || 0) + 1;
    }

    const groupIndices = {};
    for (const sp of speakers) {
      const ch = sp.ch;
      const count = groupCounts[ch] || 1;
      const idx = groupIndices[ch] || 0;
      groupIndices[ch] = idx + 1;

      // Power normalization: total acoustic power scaled by 1 / sqrt(N)
      const norm = 1 / Math.sqrt(count);
      const baseGain = (CHANNEL_GAIN[ch] || 0.6) * norm;

      const panner = new PannerNode(ctx, {
        panningModel: "HRTF",
        distanceModel: "inverse",
        refDistance: ch === "LFE" ? 6.0 : 4.0,
        rolloffFactor: ch === "LFE" ? 0.35 : 0.65,
        maxDistance: 250,
        positionX: sp.pos[0],
        positionY: sp.pos[1],
        positionZ: sp.pos[2],
      });

      const gainNode = new GainNode(ctx, { gain: baseGain });

      // Physical acoustic dispersion network per speaker array
      let inputNode = gainNode;
      let delayNode = null;
      let filterNode = null;

      if (ch === "SL") {
        delayNode = new DelayNode(ctx, { delayTime: Math.min(0.06, 0.014 + idx * 0.0032) });
        filterNode = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(4800, 7200 - idx * 250), Q: 0.7 });
        delayNode.connect(filterNode).connect(gainNode);
        inputNode = delayNode;
      } else if (ch === "SR") {
        delayNode = new DelayNode(ctx, { delayTime: Math.min(0.06, 0.018 + idx * 0.0032) });
        filterNode = new BiquadFilterNode(ctx, { type: "lowpass", frequency: Math.max(4800, 6800 - idx * 250), Q: 0.7 });
        delayNode.connect(filterNode).connect(gainNode);
        inputNode = delayNode;
      } else if (ch === "RL" || ch === "RR") {
        delayNode = new DelayNode(ctx, { delayTime: Math.min(0.07, 0.026 + idx * 0.0035) });
        filterNode = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 5200, Q: 0.7 });
        delayNode.connect(filterNode).connect(gainNode);
        inputNode = delayNode;
      } else if (ch === "TL" || ch === "TR") {
        delayNode = new DelayNode(ctx, { delayTime: Math.min(0.05, 0.011 + idx * 0.0025) });
        filterNode = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 8000, Q: 0.7 });
        delayNode.connect(filterNode).connect(gainNode);
        inputNode = delayNode;
      } else if (ch === "LFE") {
        filterNode = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 120, Q: 0.7 });
        filterNode.connect(gainNode);
        inputNode = filterNode;
      }

      if (this.feeds[ch]) {
        this.feeds[ch].connect(inputNode);
      }
      gainNode.connect(panner).connect(this.n.surround);

      this.speakerNodes.set(sp.id, {
        sp,
        ch,
        panner,
        gain: gainNode,
        baseGain,
        input: inputNode,
      });
    }
  }

  /**
   * Sets the listener's ear position and head orientation in the theater.
   */
  setListener(pos, fwd, up) {
    const l = this.ctx?.listener;
    if (!l) return;
    if (l.positionX) {
      l.positionX.value = pos.x;
      l.positionY.value = pos.y;
      l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x;
      l.forwardY.value = fwd.y;
      l.forwardZ.value = fwd.z;
      l.upX.value = up.x;
      l.upY.value = up.y;
      l.upZ.value = up.z;
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  /**
   * Spatially located sound burst for 4DX and speaker testing
   */
  burst({ pos, seconds, filter, freq, q = 1, sweepTo, gain = 0.6, osc }) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();
    const t = ctx.currentTime;
    const src = osc
      ? new OscillatorNode(ctx, { type: "sine", frequency: osc })
      : new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const f = new BiquadFilterNode(ctx, { type: filter, frequency: freq, Q: q });
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + seconds);
    const env = new GainNode(ctx, { gain: 0 });
    env.gain.linearRampToValueAtTime(gain, t + Math.min(0.3, seconds * 0.25));
    env.gain.setTargetAtTime(0, t + seconds * 0.6, seconds * 0.15);

    let out = env;
    if (pos) {
      const p = new PannerNode(ctx, {
        panningModel: "HRTF",
        distanceModel: "inverse",
        refDistance: 4,
        rolloffFactor: 0.7,
        positionX: pos[0],
        positionY: pos[1],
        positionZ: pos[2],
      });
      env.connect(p);
      out = p;
    }
    src.connect(f).connect(env);
    out.connect(this.n.fx);
    src.start(t);
    src.stop(t + seconds + 0.6);
    this.fxNodes.add(src);
    src.onended = () => {
      this.fxNodes.delete(src);
      src.disconnect();
      out.disconnect();
    };
  }

  /**
   * Tests an individual speaker in the auditorium with channel-tailored spatial acoustics
   */
  testSpeaker(sp) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();

    if (sp.ch === "LFE" || sp.kind === "sub") {
      // Subwoofer: Deep 50 Hz sub tone + 75 Hz lowpass rumble burst
      this.burst({
        pos: sp.pos,
        seconds: 0.85,
        filter: "lowpass",
        freq: 75,
        q: 1.2,
        gain: 0.85,
        osc: 50,
      });
    } else if (sp.ch === "C" || sp.kind === "centre") {
      // Front Centre: Vocal-band speech noise + 880 Hz chime (screen dialogue anchor)
      this.burst({
        pos: sp.pos,
        seconds: 0.8,
        filter: "bandpass",
        freq: 1400,
        q: 0.8,
        gain: 0.65,
        osc: 880,
      });
    } else if (sp.ch === "L" || sp.ch === "R") {
      // Screen Left / Right: Full stage chime + 1000 Hz bandpass noise
      this.burst({
        pos: sp.pos,
        seconds: 0.8,
        filter: "bandpass",
        freq: 1000,
        q: 0.7,
        gain: 0.6,
        osc: sp.ch === "L" ? 587.33 : 659.25,
      });
    } else if (sp.ch === "SL" || sp.ch === "SR") {
      // Side Surrounds: Wall-diffuse 2.2 kHz spatial noise
      this.burst({
        pos: sp.pos,
        seconds: 0.75,
        filter: "bandpass",
        freq: 2200,
        q: 1.0,
        gain: 0.55,
      });
    } else if (sp.ch === "RL" || sp.ch === "RR") {
      // Rear Surrounds: Back-wall depth 1.6 kHz noise
      this.burst({
        pos: sp.pos,
        seconds: 0.75,
        filter: "bandpass",
        freq: 1600,
        q: 0.9,
        gain: 0.52,
      });
    } else if (sp.ch === "TL" || sp.ch === "TR") {
      // Overhead Height: Shimmering 2.8 kHz ceiling chime
      this.burst({
        pos: sp.pos,
        seconds: 0.8,
        filter: "highpass",
        freq: 2800,
        gain: 0.48,
        osc: sp.ch === "TL" ? 1046.5 : 1174.66,
      });
    } else {
      this.burst({
        pos: sp.pos,
        seconds: 0.8,
        filter: "bandpass",
        freq: 1200,
        gain: 0.55,
      });
    }
  }

  /**
   * Tests the entire multi-speaker layout working together in unified acoustic harmony.
   * Plays a spatialized cinema ensemble chord, sub-bass sweep, and surround envelopment.
   */
  testEnsemble(speakers) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();

    // 1. Deep Subwoofer Foundation (Sub-bass drop)
    const subs = (speakers || []).filter((s) => s.ch === "LFE");
    const subPos = subs.length ? subs[0].pos : [0, 0.35, 0.7];
    this.burst({
      pos: subPos,
      seconds: 1.8,
      filter: "lowpass",
      freq: 85,
      sweepTo: 38,
      q: 1.4,
      gain: 0.9,
      osc: 45,
    });

    // 2. Front Screen Stage Triad (L - C - R)
    const fl = (speakers || []).find((s) => s.ch === "L") || { pos: [-5, 2, 0] };
    const fc = (speakers || []).find((s) => s.ch === "C") || { pos: [0, 2, 0] };
    const fr = (speakers || []).find((s) => s.ch === "R") || { pos: [5, 2, 0] };

    // Centre root note (Dialogue anchor)
    this.burst({
      pos: fc.pos,
      seconds: 1.6,
      filter: "bandpass",
      freq: 880,
      gain: 0.65,
      osc: 440,
    });
    // Left harmonic third
    this.burst({
      pos: fl.pos,
      seconds: 1.6,
      filter: "bandpass",
      freq: 1100,
      gain: 0.55,
      osc: 554.37,
    });
    // Right harmonic fifth
    this.burst({
      pos: fr.pos,
      seconds: 1.6,
      filter: "bandpass",
      freq: 1300,
      gain: 0.55,
      osc: 659.25,
    });

    // 3. Side & Rear Surround Envelopment Sweep
    const surrounds = (speakers || []).filter((s) => s.ch === "SL" || s.ch === "SR" || s.ch === "RL" || s.ch === "RR");
    for (const sp of surrounds) {
      this.burst({
        pos: sp.pos,
        seconds: 1.4,
        filter: "bandpass",
        freq: 1800,
        sweepTo: 3200,
        gain: 0.32,
      });
    }

    // 4. Overhead Ceiling Shimmer
    const heights = (speakers || []).filter((s) => s.ch === "TL" || s.ch === "TR");
    for (const sp of heights) {
      this.burst({
        pos: sp.pos,
        seconds: 1.5,
        filter: "highpass",
        freq: 2600,
        gain: 0.3,
        osc: 880,
      });
    }
  }

  rumble(seconds, intensity) {
    this.burst({ seconds, filter: "lowpass", freq: 70, gain: 0.7 * intensity });
    this.burst({ seconds, filter: "lowpass", freq: 120, osc: 38, gain: 0.35 * intensity });
  }

  wind(seconds, intensity, pos) {
    this.burst({ pos, seconds, filter: "bandpass", freq: 400, sweepTo: 1600, q: 0.7, gain: 0.45 * intensity });
  }

  stopEffects() {
    for (const s of this.fxNodes) {
      try {
        s.stop();
      } catch {}
    }
    this.fxNodes.clear();
    this.stopCrowdCheer();
  }

  /**
   * Preloads and caches the crowd cheering audio file (audio1.flac).
   */
  async loadCheerBuffer() {
    if (this.cheerBuffer) return this.cheerBuffer;
    if (this.cheerLoading) return null;
    this.cheerLoading = true;
    try {
      const res = await fetch("/audio1.flac");
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const ab = await res.arrayBuffer();
      const ctx = this.ensure();
      if (!ctx) return null;
      this.cheerBuffer = await ctx.decodeAudioData(ab);
      return this.cheerBuffer;
    } catch (e) {
      console.warn("Notice: could not load crowd cheering audio:", e);
      return null;
    } finally {
      this.cheerLoading = false;
    }
  }

  /**
   * Plays the authentic crowd cheering audio (audio1.flac) with realistic cinema hall acoustics.
   * Prevents overlapping duplicate playback and applies smooth fade-out.
   *
   * @param {number} [duration=6.0] Duration of the cheering in seconds
   */
  playCrowdCheer(duration = 6.0) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();

    // Prevent accidental overlapping copies by cleanly stopping any active cheer
    if (this.cheerSource) {
      try {
        if (this.cheerGain) {
          this.cheerGain.gain.setValueAtTime(this.cheerGain.gain.value, ctx.currentTime);
          this.cheerGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.1);
        }
        this.cheerSource.stop(ctx.currentTime + 0.12);
        this.cheerSource.disconnect();
      } catch {}
      this.cheerSource = null;
      this.cheerGain = null;
    }

    const startCheer = (buf) => {
      if (!buf || !ctx) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buf;

      // Realistic auditorium crowd processing:
      // Subtle high-frequency air dispersion (8.5 kHz) + warm body filter (450 Hz)
      const airCut = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 8500, Q: 0.7 });
      const warmth = new BiquadFilterNode(ctx, { type: "peaking", frequency: 450, Q: 1.0, gain: 1.5 });

      // Clean envelope: smooth 0.15s fade-in, sustain, and 1.2s gradual natural fade-out
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.85, t + 0.15);
      const fadeStart = Math.max(t + 0.5, t + duration - 1.2);
      gain.gain.setValueAtTime(0.85, fadeStart);
      gain.gain.linearRampToValueAtTime(0, t + duration);

      // Connect dry path to auditorium bus
      src.connect(airCut).connect(warmth).connect(gain);
      gain.connect(this.n.bus);

      // Subtle room acoustic ambience via convolution reverb send (30%)
      if (this.n.conv) {
        const revSend = ctx.createGain();
        revSend.gain.value = 0.3;
        gain.connect(revSend).connect(this.n.conv);
      }

      src.start(t);
      src.stop(t + duration + 0.1);

      this.cheerSource = src;
      this.cheerGain = gain;
      this.fxNodes.add(src);

      src.onended = () => {
        this.fxNodes.delete(src);
        if (this.cheerSource === src) {
          this.cheerSource = null;
          this.cheerGain = null;
        }
        try {
          src.disconnect();
          gain.disconnect();
        } catch {}
      };
    };

    if (this.cheerBuffer) {
      startCheer(this.cheerBuffer);
    } else {
      this.loadCheerBuffer().then(startCheer);
    }
  }

  /**
   * Stops the active crowd cheer cleanly with a brief fade-out.
   */
  stopCrowdCheer() {
    if (this.cheerSource && this.ctx) {
      try {
        if (this.cheerGain) {
          this.cheerGain.gain.setValueAtTime(this.cheerGain.gain.value, this.ctx.currentTime);
          this.cheerGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.15);
        }
        this.cheerSource.stop(this.ctx.currentTime + 0.2);
      } catch {}
      this.cheerSource = null;
      this.cheerGain = null;
    }
  }

  /**
   * The Dolby Atmos "Unfold" Sequence
   * Transitions sound from a single concentrated node at center screen into an
   * expansive physical room, wrapping acoustic energy around walls and ceiling planes.
   *
   * @param {Function} [onProgress] Callback receiving { phase, label, progress, activeSpeakers }
   */
  async playUnfoldSequence(onProgress) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();
    this.isUnfolding = true;

    const report = (phase, label, progress, activeSpeakers) => {
      try {
        onProgress?.({ phase, label, progress, activeSpeakers });
      } catch {}
    };

    try {
      // ----------------------------------------------------------------------
      // PHASE 1: Concentrated Single Screen Node (0.0s - 0.9s)
      // Focuses sound into a single pin-point node at screen center [0, 0, -8.5]
      // ----------------------------------------------------------------------
      report(1, "Single Concentrated Screen Node", 0.18, ["C"]);

      // Collapse virtual surround and wall reflections; clamp center dialogue to narrow band
      ramp(this.n.surround.gain, 0, ctx, 0.05);
      if (this.n.erMaster) ramp(this.n.erMaster.gain, 0, ctx, 0.05);
      if (this.n.dialHP) ramp(this.n.dialHP.frequency, 300, ctx, 0.05);
      if (this.n.lfeShelf) ramp(this.n.lfeShelf.gain, -10, ctx, 0.05);

      // Audition focused crystal chime at screen center
      this.burst({
        pos: [0, 0, -8.5],
        seconds: 0.8,
        filter: "bandpass",
        freq: 1760,
        q: 2.2,
        gain: 0.65,
        osc: 880,
      });

      await new Promise((r) => setTimeout(r, 900));
      if (!this.isUnfolding) return;

      // ----------------------------------------------------------------------
      // PHASE 2: Screen Stage Unfolds (0.9s - 1.8s)
      // Front stage expands across Left, Center, Right with full stereo aperture
      // ----------------------------------------------------------------------
      report(2, "Screen Stage Unfolding (L / C / R)", 0.4, ["L", "C", "R"]);

      if (this.n.dialHP) ramp(this.n.dialHP.frequency, 140, ctx, 0.1);
      if (this.chGains.L) ramp(this.chGains.L.gain, CHANNEL_GAIN.L || 0.85, ctx, 0.1);
      if (this.chGains.R) ramp(this.chGains.R.gain, CHANNEL_GAIN.R || 0.85, ctx, 0.1);
      ramp(this.n.surround.gain, 0.45, ctx, 0.1);

      this.burst({
        pos: [-4.5, 0, -8],
        seconds: 0.75,
        filter: "peaking",
        freq: 550,
        sweepTo: 1400,
        gain: 0.5,
        osc: 440,
      });
      this.burst({
        pos: [4.5, 0, -8],
        seconds: 0.75,
        filter: "peaking",
        freq: 550,
        sweepTo: 1400,
        gain: 0.5,
        osc: 554,
      });

      await new Promise((r) => setTimeout(r, 950));
      if (!this.isUnfolding) return;

      // ----------------------------------------------------------------------
      // PHASE 3: Auditorium Wall Delays & Side Surrounds (1.8s - 2.8s)
      // Early Reflections Network wraps acoustic energy along physical side walls
      // ----------------------------------------------------------------------
      report(3, "Auditorium Wall Delays Wrapping Room", 0.65, ["SL", "SR"]);

      if (this.n.erMaster) ramp(this.n.erMaster.gain, 0.85, ctx, 0.1);
      ramp(this.n.surround.gain, 0.85, ctx, 0.1);
      if (this.chGains.SL) ramp(this.chGains.SL.gain, CHANNEL_GAIN.SL || 0.48, ctx, 0.1);
      if (this.chGains.SR) ramp(this.chGains.SR.gain, CHANNEL_GAIN.SR || 0.48, ctx, 0.1);

      this.burst({
        pos: [-6.5, 0, -1],
        seconds: 0.85,
        filter: "bandpass",
        freq: 1200,
        sweepTo: 3400,
        q: 1.0,
        gain: 0.52,
      });
      this.burst({
        pos: [6.5, 0, -1],
        seconds: 0.85,
        filter: "bandpass",
        freq: 1200,
        sweepTo: 3400,
        q: 1.0,
        gain: 0.52,
      });

      await new Promise((r) => setTimeout(r, 1000));
      if (!this.isUnfolding) return;

      // ----------------------------------------------------------------------
      // PHASE 4: Ceiling Height Planes & Rear Enclosure (2.8s - 3.8s)
      // Overhead top plane and rear surrounds lift sound into 3D dome
      // ----------------------------------------------------------------------
      report(4, "Ceiling Planes & Rear Spatial Enclosure", 0.85, ["TL", "TR", "RL", "RR"]);

      if (this.chGains.TL) ramp(this.chGains.TL.gain, CHANNEL_GAIN.TL || 0.28, ctx, 0.1);
      if (this.chGains.TR) ramp(this.chGains.TR.gain, CHANNEL_GAIN.TR || 0.28, ctx, 0.1);
      if (this.chGains.RL) ramp(this.chGains.RL.gain, CHANNEL_GAIN.RL || 0.38, ctx, 0.1);
      if (this.chGains.RR) ramp(this.chGains.RR.gain, CHANNEL_GAIN.RR || 0.38, ctx, 0.1);

      this.burst({
        pos: [-3.5, 4.0, -2],
        seconds: 0.9,
        filter: "highpass",
        freq: 2600,
        gain: 0.42,
        osc: 659.25,
      });
      this.burst({
        pos: [3.5, 4.0, -2],
        seconds: 0.9,
        filter: "highpass",
        freq: 2600,
        gain: 0.42,
        osc: 880,
      });

      await new Promise((r) => setTimeout(r, 1000));
      if (!this.isUnfolding) return;

      // ----------------------------------------------------------------------
      // PHASE 5: Bass Management / LFE Shelf Bloom (3.8s - 4.8s)
      // Deep 80 Hz crossover & 65 Hz sub shelf drop in with chest-thumping weight
      // ----------------------------------------------------------------------
      report(5, "Full 7.1 Dolby Atmos Immersion Unfolded", 1.0, ["L", "C", "R", "SL", "SR", "RL", "RR", "TL", "TR", "LFE"]);

      if (this.n.lfeShelf) ramp(this.n.lfeShelf.gain, 3.2, ctx, 0.1);
      if (this.chGains.LFE) ramp(this.chGains.LFE.gain, CHANNEL_GAIN.LFE || 0.65, ctx, 0.1);

      this.burst({
        pos: [0, -2.5, -7],
        seconds: 1.1,
        filter: "lowpass",
        freq: 85,
        sweepTo: 36,
        q: 1.2,
        gain: 0.85,
        osc: 55,
      });

      await new Promise((r) => setTimeout(r, 1100));
    } finally {
      this.isUnfolding = false;
      if (this.lastAudio && this.lastTheatre) {
        this.apply(this.lastAudio, this.lastTheatre, this.state.playing);
      }
    }
  }

  cancelUnfold() {
    this.isUnfolding = false;
    this.stopEffects();
    if (this.lastAudio && this.lastTheatre) {
      this.apply(this.lastAudio, this.lastTheatre, this.state.playing);
    }
  }

  // -------------------------------------------------------------
  // REALISTIC MULTI-LAYERED AUDIENCE CELEBRATION & 3D SPATIAL AUDIO
  // -------------------------------------------------------------
  crowdBuffers = {};
  crowdBuffersLoaded = false;
  crowdBuffersLoading = null;
  activeCrowdSources = new Set();
  crowdMasterGain = null;

  async loadCheerBuffer() {
    const lib = await this.loadCrowdSoundLibrary();
    return lib["cheer_main_1"] || null;
  }

  async loadCrowdSoundLibrary() {
    if (this.crowdBuffersLoaded) return this.crowdBuffers;
    if (this.crowdBuffersLoading) return this.crowdBuffersLoading;
    const ctx = this.ensure();
    if (!ctx) return {};

    const SOUND_ASSETS = [
      { id: "cheer_main_1", url: "/sounds/crowd_cheer_1.mp3" },
      { id: "cheer_main_2", url: "/sounds/crowd_cheer_2.mp3" },
      { id: "applause", url: "/sounds/crowd_applause.mp3" },
      { id: "clapping_soft", url: "/sounds/crowd_clapping_soft.mp3" },
      { id: "shout_yes", url: "/sounds/crowd_shout_yes.mp3" },
      { id: "whistle", url: "/sounds/crowd_whistle.mp3" },
      { id: "whoops", url: "/sounds/crowd_whoops.mp3" },
      { id: "yey", url: "/sounds/crowd_yey.mp3" },
      { id: "shout_excited", url: "/sounds/crowd_shout_excited.mp3" },
      { id: "shout_cheer", url: "/sounds/crowd_shout_cheer.mp3" },
      { id: "murmur", url: "/sounds/crowd_murmur.mp3" },
    ];

    this.crowdBuffersLoading = (async () => {
      const buffers = {};
      await Promise.all(
        SOUND_ASSETS.map(async (item) => {
          try {
            const res = await fetch(item.url).catch(() => fetch(item.url.slice(1)));
            if (!res.ok) return;
            const arrayBuf = await res.arrayBuffer();
            const audioBuf = await ctx.decodeAudioData(arrayBuf);
            buffers[item.id] = audioBuf;
          } catch (err) {
            console.warn(`CinemaPlay: crowd sound decode error for ${item.id}`, err);
          }
        })
      );
      this.crowdBuffers = buffers;
      this.crowdBuffersLoaded = true;
      return buffers;
    })();

    return this.crowdBuffersLoading;
  }

  async playCrowdCheer(duration = 6.5, customVolume = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.resume();

    // Prevent accidental overlapping copies: stop any active cheer source cleanly
    this.stopCrowdCheer();

    const buffers = await this.loadCrowdSoundLibrary();
    if (!buffers || Object.keys(buffers).length === 0) return;

    // Master Crowd Celebration Sub-Mixer & Acoustic Shaping Filters
    const crowdMaster = new GainNode(ctx, { gain: 0 });
    this.crowdMasterGain = crowdMaster;

    // Air absorption low-pass: softens extreme highs above 9.2 kHz for large room acoustic distance
    const airFilter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 9200, Q: 0.707 });
    // Acoustic chest warmth: preserves human speech energy and cheering body
    const warmthFilter = new BiquadFilterNode(ctx, { type: "peaking", frequency: 440, Q: 1.1, gain: 1.8 });
    // Sub rumble filter: captures collective excitement and floor vibration
    const subFilter = new BiquadFilterNode(ctx, { type: "lowshelf", frequency: 110, gain: 2.0 });

    crowdMaster
      .connect(airFilter)
      .connect(warmthFilter)
      .connect(subFilter);

    // Routing: 72% dry to summing bus (ahead of protection limiter), 28% wet to auditorium convolution reverb
    const drySend = new GainNode(ctx, { gain: 0.72 });
    subFilter.connect(drySend).connect(this.n.bus);

    if (this.n.conv) {
      if (!this.n.conv.buffer) {
        this.n.conv.buffer = generateCommercialCinemaHallImpulse(ctx, { decaySeconds: 2.5, preDelaySeconds: 0.035 });
      }
      const wetSend = new GainNode(ctx, { gain: 0.28 });
      subFilter.connect(wetSend).connect(this.n.conv);
    }

    const cheeringVol = customVolume != null ? customVolume : (this.lastAudio?.cheeringVolume ?? 1.0);
    const peakGain = Math.min(2.0, Math.max(0.05, 0.82 * cheeringVol));

    const now = ctx.currentTime;
    const playDuration = Math.max(3.0, duration);
    const fadeOutDuration = 1.4;
    const fadeStartTime = Math.max(now + 0.3, now + playDuration - fadeOutDuration);

    // Multi-Layered Crowd Schedule Definition:
    // Hundreds of overlapping voices, spatialized whistles, applause, whoops, and collective roar
    const LAYER_SCHEDULE = [
      // 1. Core Collective Roar (Hundreds of voices simultaneously cheering)
      { bufferId: "cheer_main_1", delay: 0.0, gain: 0.85, pos: [0, 1.2, 7.0], loop: true },
      { bufferId: "cheer_main_2", delay: 0.35, gain: 0.80, pos: [1.8, 1.6, 9.0], rate: 1.02, loop: true },
      { bufferId: "shout_cheer", delay: 0.70, gain: 0.75, pos: [-2.2, 1.5, 8.5], rate: 0.98 },

      // 2. Continuous Background Murmur & Large Crowd Energy
      { bufferId: "murmur", delay: 0.0, gain: 0.50, pos: [0, 0.8, 10.0], loop: true },

      // 3. Dense Hand Clapping & Auditorium Applause
      { bufferId: "clapping_soft", delay: 0.08, gain: 0.55, pos: [-1.2, 1.1, 7.5] },
      { bufferId: "applause", delay: 0.45, gain: 0.75, pos: [0, 1.4, 9.5], loop: true },

      // 4. Spatial 3D Whistles from Seating Tiers
      { bufferId: "whistle", delay: 0.22, gain: 0.65, pos: [-5.2, 2.4, 8.0], rate: 1.04 }, // Left seating tier
      { bufferId: "whistle", delay: 1.10, gain: 0.60, pos: [4.8, 2.9, 11.5], rate: 0.96 }, // Right seating tier
      { bufferId: "whistle", delay: 2.25, gain: 0.52, pos: [-1.8, 3.8, 15.0], rate: 1.01 }, // Far rear tier

      // 5. Excited Individual Shouts, Whoops & Screams
      { bufferId: "shout_yes", delay: 0.04, gain: 0.80, pos: [-1.5, 1.0, 6.2], rate: 1.0 },
      { bufferId: "whoops", delay: 0.38, gain: 0.70, pos: [-3.4, 1.8, 8.2], rate: 1.03 },
      { bufferId: "yey", delay: 0.85, gain: 0.75, pos: [3.2, 1.6, 9.5], rate: 1.05 },
      { bufferId: "shout_excited", delay: 1.60, gain: 0.70, pos: [0.8, 2.6, 11.5], rate: 0.97 },
      { bufferId: "whoops", delay: 2.80, gain: 0.62, pos: [2.5, 3.5, 13.8], rate: 0.95 },
    ];

    this.activeCrowdSources = new Set();

    LAYER_SCHEDULE.forEach((item) => {
      const buf = buffers[item.bufferId];
      if (!buf) return;

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = !!item.loop;
      if (item.rate) src.playbackRate.value = item.rate;

      const layerGain = new GainNode(ctx, { gain: item.gain });

      // 3D Spatial Positioning using HRTF
      let panner;
      try {
        panner = new PannerNode(ctx, {
          panningModel: "HRTF",
          distanceModel: "inverse",
          refDistance: 5.0,
          maxDistance: 120,
          rolloffFactor: 0.5,
          positionX: item.pos[0],
          positionY: item.pos[1],
          positionZ: item.pos[2],
        });
      } catch {
        // Fallback for environments where PannerNode HRTF is restricted
        const panX = Math.max(-1, Math.min(1, item.pos[0] / 6.0));
        try {
          panner = new StereoPannerNode(ctx, { pan: panX });
        } catch {
          panner = ctx.createGain();
        }
      }

      src.connect(layerGain).connect(panner).connect(crowdMaster);

      const startTime = now + item.delay;
      const stopTime = now + playDuration + 0.1;
      src.start(startTime);
      src.stop(stopTime);

      this.activeCrowdSources.add(src);
      src.onended = () => {
        this.activeCrowdSources.delete(src);
        try { src.disconnect(); } catch {}
      };
    });

    // Master Envelope:
    // - Fast punchy rise in 120ms (immediate human excitement on C key)
    // - Full energetic crowd roar sustain
    // - Natural 1.4s exponential decay at conclusion
    crowdMaster.gain.setValueAtTime(0.001, now);
    crowdMaster.gain.exponentialRampToValueAtTime(peakGain, now + 0.12);
    crowdMaster.gain.setValueAtTime(peakGain, fadeStartTime);
    crowdMaster.gain.exponentialRampToValueAtTime(0.001, now + playDuration);

    setTimeout(() => {
      if (this.crowdMasterGain === crowdMaster) {
        this.stopCrowdCheer();
      }
    }, (playDuration + 0.2) * 1000);
  }

  stopCrowdCheer() {
    if (this.crowdMasterGain && this.ctx) {
      try {
        this.crowdMasterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      } catch {}
      this.crowdMasterGain = null;
    }
    if (this.activeCrowdSources && this.activeCrowdSources.size > 0) {
      const sources = Array.from(this.activeCrowdSources);
      this.activeCrowdSources.clear();
      setTimeout(() => {
        sources.forEach((src) => {
          try {
            src.stop();
            src.disconnect();
          } catch {}
        });
      }, 50);
    }
  }
}

export const engine = new AudioEngine();
export const CinemaAudioEngine = AudioEngine;
export const cinemaAudioEngine = engine;
