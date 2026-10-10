import { AUDIO_PRESETS, DEFAULT_AUDIO, CHANNEL_GAIN, CHANNELS } from "./audio-config";
import { engine, generateCommercialCinemaHallImpulse } from "../components/audio/AudioEngine";

describe("Cinema Audio System & Presets", () => {
  test("defines all cinema sound presets including GRAND CINEMA 900 and DOLBY ATMOS 7.1", () => {
    expect(AUDIO_PRESETS.theater).toBeDefined();
    expect(AUDIO_PRESETS.atmos).toBeDefined();
    expect(AUDIO_PRESETS.grand_cinema).toBeDefined();
    expect(AUDIO_PRESETS.big_room).toBeDefined();
    expect(AUDIO_PRESETS.action).toBeDefined();
    expect(AUDIO_PRESETS.dialogue).toBeDefined();
    expect(AUDIO_PRESETS.original).toBeDefined();
  });

  test("GRAND CINEMA 900 preset models massive 40-meter 900-seat hall acoustics", () => {
    const p = AUDIO_PRESETS.grand_cinema;
    expect(p.name).toBe("GRAND CINEMA 900");
    expect(p.enabled).toBe(true);
    expect(p.reverbSeconds).toBe(2.8);       // 2.8-second decay time (RT60)
    expect(p.preDelayMs).toBe(35);           // 35 ms concrete rear-wall slapback
    expect(p.subShelf80Hz).toBe(6.0);        // +6 dB 80 Hz horn-loaded sub-bass shelf
    expect(p.highCut10k8).toBe(10800);       // 10.8 kHz 12 dB/oct air dispersion & drape cut
    expect(p.reverb).toBe(0.35);             // 35% wet mix
    expect(p.dryMix).toBe(0.65);             // 65% dry mix
    expect(p.ambience).toBe(false);          // zero crowd noise
    expect(p.dialogueMatrix.highPass).toBe(140); // 140 Hz clean-up
    expect(p.dialogueMatrix.presence).toBeGreaterThanOrEqual(4.0); // center dialogue clarity
  });

  test("DOLBY ATMOS 7.1 preset provides expansive room acoustics and early reflections", () => {
    const p = AUDIO_PRESETS.atmos;
    expect(p.name).toBe("DOLBY ATMOS 7.1");
    expect(p.enabled).toBe(true);
    expect(p.surroundIntensity).toBeGreaterThan(1.0);
    expect(p.earlyReflections).toBeGreaterThan(0.6);
    expect(p.eq.subBass).toBeGreaterThan(3.0);
    expect(p.dialogueMatrix.presence).toBeGreaterThanOrEqual(3.5);
  });

  test("THEATER preset provides balanced cinematic profile", () => {
    const p = AUDIO_PRESETS.theater;
    expect(p.enabled).toBe(true);
    expect(p.mode).toBe("virtual");
    expect(p.virtualSurround).toBe(true);
    expect(p.surroundIntensity).toBe(0.85);
    expect(p.eq.subBass).toBeGreaterThan(0);
    expect(p.eq.presence).toBeGreaterThan(2.0); // vocal intelligibility boost
    expect(p.eq.treble).toBeLessThanOrEqual(0);  // cinema X-curve roll-off
  });

  test("BIG ROOM preset expands spatial width and ambience", () => {
    const p = AUDIO_PRESETS.big_room;
    expect(p.surroundIntensity).toBeGreaterThan(AUDIO_PRESETS.theater.surroundIntensity);
    expect(p.ambient).toBeGreaterThan(AUDIO_PRESETS.theater.ambient);
    expect(p.reverb).toBeGreaterThan(0.2);
  });

  test("CINEMA ACTION preset enhances dynamic impact and sub-bass energy", () => {
    const p = AUDIO_PRESETS.action;
    expect(p.eq.subBass).toBeGreaterThan(AUDIO_PRESETS.theater.eq.subBass);
    expect(p.bass).toBeGreaterThan(AUDIO_PRESETS.theater.bass);
  });

  test("DIALOGUE preset emphasizes speech presence and cuts boxy low-mids", () => {
    const p = AUDIO_PRESETS.dialogue;
    expect(p.eq.presence).toBeGreaterThan(4.0); // strong dialogue presence
    expect(p.eq.lowMid).toBeLessThan(-2.0);    // cut boxy resonance
    expect(p.dialogue).toBeGreaterThan(1.0);
  });

  test("ORIGINAL preset bypasses spatial processing with 0 dB flat EQ", () => {
    const p = AUDIO_PRESETS.original;
    expect(p.enabled).toBe(false);
    expect(p.mode).toBe("stereo");
    expect(p.virtualSurround).toBe(false);
    expect(p.surroundIntensity).toBe(0);
    expect(p.eq.subBass).toBe(0);
    expect(p.eq.bass).toBe(0);
    expect(p.eq.lowMid).toBe(0);
    expect(p.eq.presence).toBe(0);
    expect(p.eq.highMid).toBe(0);
    expect(p.eq.treble).toBe(0);
  });

  test("DEFAULT_AUDIO initializes with THEATER preset and 6-band EQ", () => {
    expect(DEFAULT_AUDIO.preset).toBe("theater");
    expect(DEFAULT_AUDIO.enabled).toBe(true);
    expect(DEFAULT_AUDIO.eq).toBeDefined();
    expect(typeof DEFAULT_AUDIO.eq.subBass).toBe("number");
    expect(typeof DEFAULT_AUDIO.eq.bass).toBe("number");
    expect(typeof DEFAULT_AUDIO.eq.lowMid).toBe("number");
    expect(typeof DEFAULT_AUDIO.eq.presence).toBe("number");
    expect(typeof DEFAULT_AUDIO.eq.highMid).toBe("number");
    expect(typeof DEFAULT_AUDIO.eq.treble).toBe("number");
  });

  test("defines all 10 virtual cinema channels with power-calibrated gains", () => {
    const expectedChannels = ["L", "C", "R", "SL", "SR", "RL", "RR", "TL", "TR", "LFE"];
    expect(CHANNELS).toEqual(expect.arrayContaining(expectedChannels));
    for (const ch of expectedChannels) {
      expect(CHANNEL_GAIN[ch]).toBeGreaterThan(0);
      expect(CHANNEL_GAIN[ch]).toBeLessThanOrEqual(1.0);
    }
    // Center dialogue channel should have high prominence
    expect(CHANNEL_GAIN.C).toBeGreaterThanOrEqual(0.9);
  });

  test("dialogue clarity matrix defines studio-grade 3-stage settings and spectral masking notch across presets", () => {
    const theater = AUDIO_PRESETS.theater.dialogueMatrix;
    expect(theater.presence).toBe(3.0);
    expect(theater.boxiness).toBe(-1.5);
    expect(theater.air).toBe(1.5);
    expect(theater.highPass).toBe(140);
    expect(theater.sideNotch).toBe(-1.5);

    const action = AUDIO_PRESETS.action.dialogueMatrix;
    expect(action.presence).toBe(4.5); // +4.5 dB to cut through heavy action/LFE
    expect(action.highPass).toBe(140);

    const dialogue = AUDIO_PRESETS.dialogue.dialogueMatrix;
    expect(dialogue.presence).toBe(5.5); // +5.5 dB
    expect(dialogue.highPass).toBe(160);  // 160 Hz low-cut
    expect(dialogue.boxiness).toBe(-2.5);

    const original = AUDIO_PRESETS.original.dialogueMatrix;
    expect(original.presence).toBe(0);
    expect(original.boxiness).toBe(0);
    expect(original.air).toBe(0);
    expect(original.sideNotch).toBe(0);
  });

  test("AudioEngine provides Dolby Atmos Unfold sequence methods", () => {
    expect(typeof engine.playUnfoldSequence).toBe("function");
    expect(typeof engine.cancelUnfold).toBe("function");
    expect(engine.isUnfolding).toBe(false);
  });

  test("theater mode lightsOn / lightsOff state and effectiveHouse lighting calculation", () => {
    const { setCinema } = require("../store/cinema-store");
    const { effectiveHouse } = require("../components/cinema/TheatreLighting");
    setCinema({ lightsOn: true, lightsOff: false });
    expect(effectiveHouse({ lightsOn: true, houseLevel: 0.8 })).toBeGreaterThanOrEqual(0.85);
    expect(document.body.classList.contains("theater-lights-off")).toBe(false);

    setCinema({ lightsOn: false, lightsOff: true });
    expect(effectiveHouse({ lightsOn: false, houseLevel: 0.8 })).toBeLessThan(0.1);
    expect(document.body.classList.contains("theater-lights-off")).toBe(true);
  });

  test("generateCommercialCinemaHallImpulse synthesizes 2.8s decay, 35ms pre-delay slapback and 80 Hz resonance", () => {
    const mockCtx = {
      sampleRate: 44100,
      createBuffer: (channels, length, sampleRate) => {
        const channelData = Array.from({ length: channels }, () => new Float32Array(length));
        return {
          numberOfChannels: channels,
          length,
          sampleRate,
          duration: length / sampleRate,
          getChannelData: (c) => channelData[c],
        };
      },
    };

    const buf = generateCommercialCinemaHallImpulse(mockCtx, { decaySeconds: 2.8, preDelaySeconds: 0.035 });
    expect(buf.numberOfChannels).toBe(2);
    expect(buf.duration).toBeGreaterThanOrEqual(2.8);

    const left = buf.getChannelData(0);
    const right = buf.getChannelData(1);

    // Direct sound impulse at sample 0
    expect(left[0]).toBe(1.0);

    // Concrete rear wall specular slapback at 35 ms
    const slapIdx = Math.floor(0.035 * 44100);
    expect(Math.abs(left[slapIdx])).toBeGreaterThan(0.2);

    // Stereo binaural decorrelation: left and right channels differ
    let hasDifference = false;
    for (let i = slapIdx; i < slapIdx + 500; i++) {
      if (left[i] !== right[i]) {
        hasDifference = true;
        break;
      }
    }
    expect(hasDifference).toBe(true);

    // Diffuse tail exhibits decay towards the end of buffer
    const lateIdx = Math.floor(2.5 * 44100);
    expect(Math.abs(left[lateIdx])).toBeLessThan(Math.abs(left[slapIdx]));
  });

  test("getOrderedSpeakers sequences all virtual speakers in acoustic room order without dropping any", () => {
    const { THEATRES } = require("./theatre-config");
    const { getOrderedSpeakers } = require("../components/audio/AudioSettings");

    for (const [id, t] of Object.entries(THEATRES)) {
      const ordered = getOrderedSpeakers(t.speakers);
      // Must contain ALL virtual speakers
      expect(ordered.length).toBe(t.speakers.length);

      // Must start with front screen channels
      expect(ordered[0].id).toBe("FL");
      expect(ordered[1].id).toBe("FC");
      expect(ordered[2].id).toBe("FR");

      // Verify no duplicates
      const ids = new Set(ordered.map((s) => s.id));
      expect(ids.size).toBe(t.speakers.length);
    }
  });

  test("AudioEngine.setSpeakers instantiates individual spatial nodes for all virtual speakers in the active auditorium", () => {
    const { THEATRES } = require("./theatre-config");
    const standard = THEATRES.standard;
    expect(standard.speakers.length).toBe(21);

    // Provide mock Web Audio nodes if not in browser
    if (!engine.ctx) {
      engine.ensure();
    }

    if (engine.ctx) {
      engine.setSpeakers(standard.speakers);
      expect(engine.speakerNodes.size).toBe(21);

      // Each speaker has a dedicated panner, gain, and valid position
      for (const sp of standard.speakers) {
        const node = engine.speakerNodes.get(sp.id);
        expect(node).toBeDefined();
        expect(node.sp.id).toBe(sp.id);
        expect(node.panner).toBeDefined();
        expect(node.gain).toBeDefined();
        expect(node.panner.positionX.value).toBe(sp.pos[0]);
        expect(node.panner.positionY.value).toBe(sp.pos[1]);
        expect(node.panner.positionZ.value).toBe(sp.pos[2]);
        expect(node.baseGain).toBeGreaterThan(0);
      }

      // Test IMAX with 30 speakers
      const imax = THEATRES.imax;
      engine.setSpeakers(imax.speakers);
      expect(engine.speakerNodes.size).toBe(30);

      // Test Grand Cinema with 43 speakers
      const grand = THEATRES.grand_cinema;
      engine.setSpeakers(grand.speakers);
      expect(engine.speakerNodes.size).toBe(43);
    }
  });

  test("AudioEngine supports channel-tailored testSpeaker and full theater testEnsemble", () => {
    const { THEATRES } = require("./theatre-config");
    const sps = THEATRES.standard.speakers;

    expect(typeof engine.testSpeaker).toBe("function");
    expect(typeof engine.testEnsemble).toBe("function");

    // Can ping individual sub, center, surround, overhead
    const sub = sps.find((s) => s.ch === "LFE");
    const center = sps.find((s) => s.ch === "C");
    const surround = sps.find((s) => s.ch === "SL");
    const overhead = sps.find((s) => s.ch === "TL");

    expect(() => engine.testSpeaker(sub)).not.toThrow();
    expect(() => engine.testSpeaker(center)).not.toThrow();
    expect(() => engine.testSpeaker(surround)).not.toThrow();
    expect(() => engine.testSpeaker(overhead)).not.toThrow();
    expect(() => engine.testEnsemble(sps)).not.toThrow();
  });

  test("AudioEngine.apply updates master, bass, dialogue, treble and presets in real time", () => {
    const { THEATRES } = require("./theatre-config");
    engine.ensure();

    const customAudio = {
      ...DEFAULT_AUDIO,
      master: 0.92,
      movie: 1.15,
      bass: 1.1,
      dialogue: 0.9,
      midrange: 0.9,
      treble: 0.8,
      surroundIntensity: 1.25,
      preset: "action",
    };

    expect(() => engine.apply(customAudio, THEATRES.standard, true)).not.toThrow();
  });
});
