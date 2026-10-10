// Cinema Audio System Configuration & Presets

export const AUDIO_PRESETS = {
  theater: {
    id: "theater",
    name: "THEATER",
    label: "Theater",
    tagline: "Main recommended profile — balanced, immersive cinema sound with clear dialogue and controlled sub-bass",
    enabled: true,
    mode: "virtual",
    virtualSurround: true,
    surroundIntensity: 0.85,
    dialogue: 0.65,
    bass: 0.6,
    ambience: true,
    ambient: 0.22,
    reverb: null, // theatre default
    dialogueMatrix: {
      presence: 3.0,   // Formant intelligibility band: Center at 2.4 kHz (+3.0 dB)
      boxiness: -1.5,  // Body & boxiness attenuation: 380 Hz (-1.5 dB)
      air: 1.5,        // Air & consonant diction band: 4.5 kHz (+1.5 dB)
      highPass: 140,   // Low-end cleanup highpass @ 140 Hz
      sideNotch: -1.5, // Side-channel masking pocket (-1.5 dB @ 2.2 kHz)
    },
    eq: {
      subBass: 2.0,   // 50 Hz (+2 dB sub weight)
      bass: 1.0,      // 130 Hz (+1 dB punch)
      lowMid: -0.8,   // 420 Hz (-0.8 dB de-mud)
      presence: 2.6,  // 2.5 kHz (+2.6 dB dialogue clarity)
      highMid: 1.2,   // 5.0 kHz (+1.2 dB detail)
      treble: -1.2,   // 9.5 kHz (-1.2 dB cinema X-curve roll-off)
    },
  },
  atmos: {
    id: "atmos",
    name: "DOLBY ATMOS 7.1",
    label: "Dolby Atmos 7.1",
    tagline: "Expansive physical room acoustics — 7.1 surround bed, ceiling height planes, wall reflection network & deep LFE shelf",
    enabled: true,
    mode: "virtual",
    virtualSurround: true,
    surroundIntensity: 1.15,
    dialogue: 0.75,
    bass: 0.85,
    earlyReflections: 0.75,
    ambience: true,
    ambient: 0.28,
    reverb: 0.18,
    dialogueMatrix: {
      presence: 3.8,   // Formant intelligibility band: 2.4 kHz (+3.8 dB)
      boxiness: -1.8,  // Body & boxiness: 380 Hz (-1.8 dB)
      air: 2.2,        // Air & consonant diction: 4.5 kHz (+2.2 dB)
      highPass: 140,   // Low-end cleanup: 140 Hz
      sideNotch: -1.8, // Side-channel masking pocket: -1.8 dB
    },
    eq: {
      subBass: 3.2,    // 50 Hz (+3.2 dB deep sub-bass impact)
      bass: 1.8,       // 130 Hz (+1.8 dB clean punch)
      lowMid: -1.0,    // 420 Hz (-1.0 dB clarity)
      presence: 3.0,   // 2.5 kHz (+3.0 dB vocal intelligibility)
      highMid: 2.0,    // 5.0 kHz (+2.0 dB spatial detail)
      treble: -0.5,    // 9.5 kHz (-0.5 dB gentle cinematic roll-off)
    },
  },
  grand_cinema: {
    id: "grand_cinema",
    name: "GRAND CINEMA 900",
    label: "900-Seat Hall",
    tagline: "Massive 900-seat commercial cinema hall — 40m deep, 2.8s convolution reverb, 35ms slapback, +6 dB 80 Hz horn subs & 10.8 kHz air dispersion",
    enabled: true,
    mode: "virtual",
    virtualSurround: true,
    surroundIntensity: 1.15,
    dialogue: 0.85,
    bass: 1.0,
    ambience: false, // zero crowd noise! Pure acoustic room
    ambient: 0.0,
    reverb: 0.35,    // 35% wet mix
    dryMix: 0.65,    // 65% dry mix
    subShelf80Hz: 6.0,  // +6 dB low-shelf boost at 80 Hz
    highCut10k8: 10800, // 10.8 kHz 12 dB/octave lowpass cut
    reverbSeconds: 2.8, // 2.8-second decay time (RT60)
    preDelayMs: 35,     // 35 ms rear-wall slapback pre-delay
    dialogueMatrix: {
      presence: 4.2,   // Formant intelligibility band: 2.4 kHz (+4.2 dB)
      boxiness: -2.0,  // Body & boxiness: 380 Hz (-2.0 dB)
      air: 2.0,        // Air & consonant diction: 4.5 kHz (+2.0 dB)
      highPass: 140,   // Low-end cleanup: 140 Hz (preserves front-center clarity)
      sideNotch: -2.0, // Side-channel masking pocket: -2.0 dB
    },
    eq: {
      subBass: 6.0,    // +6 dB 80 Hz horn-loaded subwoofer low-shelf
      bass: 2.0,       // 130 Hz punch
      lowMid: -1.2,    // 420 Hz de-mud
      presence: 3.2,   // 2.5 kHz speech clarity
      highMid: 1.0,    // 5.0 kHz
      treble: -2.5,    // 9.5 kHz roll-off matching 10.8k slope
    },
  },
  big_room: {
    id: "big_room",
    name: "BIG ROOM",
    label: "Big Room",
    tagline: "Wider soundstage, expanded spatial depth and controlled early reflections without muddy echo",
    enabled: true,
    mode: "virtual",
    virtualSurround: true,
    surroundIntensity: 1.2,
    dialogue: 0.6,
    bass: 0.7,
    ambience: true,
    ambient: 0.42,
    reverb: 0.25,
    dialogueMatrix: {
      presence: 2.5,
      boxiness: -1.5,
      air: 1.4,
      highPass: 140,
      sideNotch: -1.2,
    },
    eq: {
      subBass: 2.5,
      bass: 1.5,
      lowMid: -1.2,
      presence: 2.2,
      highMid: 1.8,
      treble: 0.0,
    },
  },
  action: {
    id: "action",
    name: "CINEMA ACTION",
    label: "Cinema Action",
    tagline: "Maximum dynamic impact, deep controlled low-frequency energy and crisp foley effects",
    enabled: true,
    mode: "virtual",
    virtualSurround: true,
    surroundIntensity: 0.95,
    dialogue: 0.7,
    bass: 1.0,
    ambience: true,
    ambient: 0.2,
    reverb: null,
    dialogueMatrix: {
      presence: 4.5,   // Formant intelligibility band: +4.5 dB (to compete cleanly against heavy action/LFE)
      boxiness: -2.0,  // Body & boxiness: -2.0 dB
      air: 2.0,        // Air & consonant diction: +2.0 dB
      highPass: 140,   // Low-end cleanup: 140 Hz
      sideNotch: -2.0, // Side-channel masking protection: -2.0 dB
    },
    eq: {
      subBass: 4.2,
      bass: 2.4,
      lowMid: -1.5,
      presence: 2.8,
      highMid: 2.2,
      treble: -0.6,
    },
  },
  dialogue: {
    id: "dialogue",
    name: "DIALOGUE",
    label: "Dialogue",
    tagline: "Speech-focused profile — clear dialogue articulation, low-mid resonance cut, minimal ambience",
    enabled: true,
    mode: "virtual",
    virtualSurround: true,
    surroundIntensity: 0.45,
    dialogue: 1.2,
    bass: 0.2,
    ambience: false,
    ambient: 0.08,
    reverb: 0.04,
    dialogueMatrix: {
      presence: 5.5,   // Formant intelligibility: +5.5 dB
      boxiness: -2.5,  // Body & boxiness: -2.5 dB
      air: 2.2,        // Air & consonant diction: +2.2 dB
      highPass: 160,   // Low-cut at 160 Hz
      sideNotch: -2.5, // Side-channel masking pocket: -2.5 dB
    },
    eq: {
      subBass: -1.5,
      bass: -1.0,
      lowMid: -2.5,
      presence: 4.8,
      highMid: 1.5,
      treble: -0.8,
    },
  },
  original: {
    id: "original",
    name: "ORIGINAL",
    label: "Original",
    tagline: "Pure stereo bypass — plays the original soundtrack without spatialization, EQ, or room processing",
    enabled: false,
    mode: "stereo",
    virtualSurround: false,
    surroundIntensity: 0.0,
    dialogue: 0.0,
    bass: 0.0,
    ambience: false,
    ambient: 0.0,
    reverb: 0.0,
    dialogueMatrix: {
      presence: 0.0,
      boxiness: 0.0,
      air: 0.0,
      highPass: 20,
      sideNotch: 0.0,
    },
    eq: {
      subBass: 0.0,
      bass: 0.0,
      lowMid: 0.0,
      presence: 0.0,
      highMid: 0.0,
      treble: 0.0,
    },
  },
};

export const DEFAULT_AUDIO = {
  enabled: true,
  preset: "theater",
  master: 0.85,
  movie: 1.0,
  muted: false,
  mode: "virtual", // stereo | virtual | discrete
  virtualSurround: true,
  surroundIntensity: 0.85,
  dialogue: 0.65,
  midrange: 0.65,
  bass: 0.6,
  treble: 0.5,
  ambience: true,
  ambient: 0.22,
  effectsVolume: 0.5,
  cheeringVolume: 1.0,
  reverb: null,
  earlyReflections: 0.65,
  dialogueMatrix: {
    presence: 3.0,
    boxiness: -1.5,
    air: 1.5,
    highPass: 140,
    sideNotch: -1.5,
  },
  eq: {
    subBass: 2.0,
    bass: 1.0,
    lowMid: -0.8,
    presence: 2.6,
    highMid: 1.2,
    treble: -1.2,
  },
};

// Calibrated relative feed level per virtual speaker channel in the HRTF virtual-surround matrix
// Power-normalized to prevent comb filtering or distortion when summing feeds
export const CHANNEL_GAIN = {
  L: 0.85,
  C: 0.95,
  R: 0.85,
  SL: 0.48,
  SR: 0.48,
  RL: 0.38,
  RR: 0.38,
  TL: 0.24,
  TR: 0.24,
  LFE: 0.65,
};

export const CHANNELS = Object.keys(CHANNEL_GAIN);
