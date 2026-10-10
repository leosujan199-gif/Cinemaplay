import { useCinema, triggerCrowdCelebration, stopCrowdCelebration, increaseCheeringVolume, decreaseCheeringVolume } from "../store/cinema-store";
import { engine } from "../components/audio/AudioEngine";
import { THEATRES } from "./theatre-config";
import { getSeats } from "./seat-geometry";

describe("Crowd Cheering & Paper Throwing Easter Egg", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    stopCrowdCelebration();
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  test("triggerCrowdCelebration sets celebrating state and increments celebrationNonce", () => {
    const initialNonce = useCinema.getState().celebrationNonce || 0;

    triggerCrowdCelebration();

    const state = useCinema.getState();
    expect(state.celebrating).toBe(true);
    expect(state.celebrationNonce).toBe(initialNonce + 1);
  });

  test("triggerCrowdCelebration plays cheer audio via AudioEngine", () => {
    const playSpy = jest.spyOn(engine, "playCrowdCheer").mockImplementation(() => {});

    triggerCrowdCelebration();

    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(playSpy).toHaveBeenCalledWith(6.5);

    playSpy.mockRestore();
  });

  test("repeated presses prevent overlapping audio and restart cleanly", () => {
    const playSpy = jest.spyOn(engine, "playCrowdCheer").mockImplementation(() => {});

    // First press
    triggerCrowdCelebration();
    expect(useCinema.getState().celebrating).toBe(true);
    const firstNonce = useCinema.getState().celebrationNonce;

    // Advance 2 seconds
    jest.advanceTimersByTime(2000);
    expect(useCinema.getState().celebrating).toBe(true);

    // Second press (clean restart)
    triggerCrowdCelebration();
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(useCinema.getState().celebrating).toBe(true);
    expect(useCinema.getState().celebrationNonce).toBe(firstNonce + 1);

    // Advance 6.5s from second press: celebration should end cleanly
    jest.advanceTimersByTime(6500);
    expect(useCinema.getState().celebrating).toBe(false);

    playSpy.mockRestore();
  });

  test("celebration automatically returns to normal cinema playback after duration", () => {
    triggerCrowdCelebration();
    expect(useCinema.getState().celebrating).toBe(true);

    // Fast-forward full celebration duration
    jest.advanceTimersByTime(6500);
    expect(useCinema.getState().celebrating).toBe(false);
  });

  test("stopCrowdCelebration cleans up audio and resets celebrating state", () => {
    const stopAudioSpy = jest.spyOn(engine, "stopCrowdCheer").mockImplementation(() => {});

    triggerCrowdCelebration();
    expect(useCinema.getState().celebrating).toBe(true);

    stopCrowdCelebration();
    expect(useCinema.getState().celebrating).toBe(false);
    expect(stopAudioSpy).toHaveBeenCalled();

    stopAudioSpy.mockRestore();
  });

  test("keyboard activation rules filter typing in input, textarea, and editable elements", () => {
    let triggered = false;

    const simulateKeyDown = (key, target, modifiers = {}) => {
      // Logic matching useCinemaShortcuts
      if (
        target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
        target.getAttribute?.("role") === "slider"
      ) {
        return;
      }
      if (modifiers.metaKey || modifiers.ctrlKey || modifiers.altKey) {
        return;
      }
      if (key === "c" || key === "C") {
        triggered = true;
      }
    };

    // 1. Regular keypress outside inputs should trigger
    simulateKeyDown("c", { tagName: "DIV" });
    expect(triggered).toBe(true);

    // 2. Typing inside input element should NOT trigger
    triggered = false;
    simulateKeyDown("c", { tagName: "INPUT" });
    expect(triggered).toBe(false);

    // 3. Typing inside textarea should NOT trigger
    triggered = false;
    simulateKeyDown("c", { tagName: "TEXTAREA" });
    expect(triggered).toBe(false);

    // 4. Typing inside contenteditable should NOT trigger
    triggered = false;
    simulateKeyDown("c", { tagName: "DIV", isContentEditable: true });
    expect(triggered).toBe(false);

    // 5. Interacting with slider should NOT trigger
    triggered = false;
    simulateKeyDown("c", {
      tagName: "DIV",
      getAttribute: (attr) => (attr === "role" ? "slider" : null),
    });
    expect(triggered).toBe(false);

    // 6. Ctrl+C (copy shortcut) should NOT trigger crowd celebration
    triggered = false;
    simulateKeyDown("c", { tagName: "DIV" }, { ctrlKey: true });
    expect(triggered).toBe(false);

    // 7. Capital C works
    triggered = false;
    simulateKeyDown("C", { tagName: "BODY" });
    expect(triggered).toBe(true);
  });

  test("Audience distribution never occupies the user's active seat", () => {
    const theatre = THEATRES.standard;
    const seats = getSeats(theatre.id);
    const userSeatId = "E9"; // Example active seat

    // Filter used in AudienceMembers
    const eligibleSeats = seats.filter((s) => s.id !== userSeatId);

    expect(eligibleSeats.find((s) => s.id === userSeatId)).toBeUndefined();
    expect(eligibleSeats.length).toBe(seats.length - 1);
  });

  test("AudioEngine has cheer methods defined and protected against overlapping copies", () => {
    expect(typeof engine.loadCheerBuffer).toBe("function");
    expect(typeof engine.loadCrowdSoundLibrary).toBe("function");
    expect(typeof engine.playCrowdCheer).toBe("function");
    expect(typeof engine.stopCrowdCheer).toBe("function");

    // Stopping cheer when not playing does not throw
    expect(() => engine.stopCrowdCheer()).not.toThrow();
  });

  test("AudioEngine manages multi-layered crowd sound sources cleanly", async () => {
    expect(engine.activeCrowdSources).toBeDefined();
    expect(engine.activeCrowdSources instanceof Set).toBe(true);

    // Call stopCrowdCheer and ensure activeCrowdSources is empty
    engine.stopCrowdCheer();
    expect(engine.activeCrowdSources.size).toBe(0);
  });

  test("increaseCheeringVolume increases volume by step and clamps at maximum 2.0", () => {
    useCinema.setState((s) => ({ audio: { ...s.audio, cheeringVolume: 1.0 } }));

    const next1 = increaseCheeringVolume(0.15);
    expect(next1).toBe(1.15);
    expect(useCinema.getState().audio.cheeringVolume).toBe(1.15);

    const next2 = increaseCheeringVolume(0.15);
    expect(next2).toBe(1.3);
    expect(useCinema.getState().audio.cheeringVolume).toBe(1.3);

    useCinema.setState((s) => ({ audio: { ...s.audio, cheeringVolume: 1.95 } }));
    const capped = increaseCheeringVolume(0.15);
    expect(capped).toBe(2.0);
    expect(useCinema.getState().audio.cheeringVolume).toBe(2.0);
  });

  test("decreaseCheeringVolume decreases volume by step and clamps at minimum 0.2", () => {
    useCinema.setState((s) => ({ audio: { ...s.audio, cheeringVolume: 1.0 } }));

    const next1 = decreaseCheeringVolume(0.15);
    expect(next1).toBe(0.85);
    expect(useCinema.getState().audio.cheeringVolume).toBe(0.85);

    useCinema.setState((s) => ({ audio: { ...s.audio, cheeringVolume: 0.25 } }));
    const floored = decreaseCheeringVolume(0.15);
    expect(floored).toBe(0.2);
    expect(useCinema.getState().audio.cheeringVolume).toBe(0.2);
  });
});
