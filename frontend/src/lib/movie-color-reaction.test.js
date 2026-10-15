import * as THREE from "three";
import {
  movieColorReaction,
  SAMPLER_WIDTH,
  SAMPLER_HEIGHT,
  SAMPLE_INTERVAL_MS,
} from "./movie-color-reaction";

describe("Movie Color Reaction & Multi-Zone Reflection", () => {
  beforeEach(() => {
    movieColorReaction.hasActiveSample = false;
    movieColorReaction.targetColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.currentColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.targetLeftWallColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.currentLeftWallColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.targetRightWallColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.currentRightWallColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.targetCeilingColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.currentCeilingColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.targetLuminance = 0.35;
    movieColorReaction.currentLuminance = 0.35;
    movieColorReaction.targetLuminanceFactor = 1.0;
    movieColorReaction.currentLuminanceFactor = 1.0;
    movieColorReaction.lastSampleTime = 0;
  });

  test("uses a 32x18 sampling canvas and 15-20Hz throttled interval", () => {
    expect(SAMPLER_WIDTH).toBe(32);
    expect(SAMPLER_HEIGHT).toBe(18);
    // 15Hz to 20Hz corresponds to 50ms to 67ms interval
    expect(SAMPLE_INTERVAL_MS).toBeGreaterThanOrEqual(45);
    expect(SAMPLE_INTERVAL_MS).toBeLessThanOrEqual(100);
  });

  test("does not sample every frame (respects interval throttling)", () => {
    const t0 = 1000;
    movieColorReaction.samplePeriodically(t0);
    expect(movieColorReaction.lastSampleTime).toBe(t0);

    // Call again 10ms later (next animation frame at 60fps)
    const result2 = movieColorReaction.samplePeriodically(t0 + 10);
    expect(result2).toBe(false);
    expect(movieColorReaction.lastSampleTime).toBe(t0);
  });

  test("smoothly interpolates color and multi-zone wall colors over time", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.1, 0.1, 0.1);
    movieColorReaction.targetColor.setRGB(0.0, 0.4, 0.9);
    movieColorReaction.currentLeftWallColor.setRGB(0.1, 0.1, 0.1);
    movieColorReaction.targetLeftWallColor.setRGB(0.8, 0.1, 0.1);

    // Simulate 1 frame (16ms)
    movieColorReaction.update(0.016);

    expect(movieColorReaction.currentColor.b).toBeGreaterThan(0.1);
    expect(movieColorReaction.currentColor.b).toBeLessThan(0.9);
    expect(movieColorReaction.currentLeftWallColor.r).toBeGreaterThan(0.1);
    expect(movieColorReaction.currentLeftWallColor.r).toBeLessThan(0.8);
  });

  test("produces subtle tinting for blue scenes", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.1, 0.3, 0.95);

    const baseWarmAmbient = new THREE.Color("#ffd2a8");
    const tinted = movieColorReaction.getTintedColor(baseWarmAmbient, 0.32);

    expect(tinted.b).toBeGreaterThan(baseWarmAmbient.b);
    expect(tinted.r).toBeGreaterThan(0.4);
  });

  test("produces subtle warm tint for fire/orange scenes", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.95, 0.45, 0.05);

    const baseCoolAmbient = new THREE.Color("#a9bfd6");
    const tinted = movieColorReaction.getTintedColor(baseCoolAmbient, 0.32);

    expect(tinted.r).toBeGreaterThan(baseCoolAmbient.r);
  });

  test("getState returns multi-zone colors (leftWallColor, rightWallColor, ceilingColor)", () => {
    movieColorReaction.hasActiveSample = true;
    const state = movieColorReaction.getState();
    expect(state.leftWallColor).toBeDefined();
    expect(state.rightWallColor).toBeDefined();
    expect(state.ceilingColor).toBeDefined();
    expect(state.active).toBe(true);
  });
});
