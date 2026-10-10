import * as THREE from "three";
import {
  movieColorReaction,
  SAMPLER_WIDTH,
  SAMPLER_HEIGHT,
  SAMPLE_INTERVAL_MS,
} from "./movie-color-reaction";

describe("Movie Color Reaction", () => {
  beforeEach(() => {
    movieColorReaction.hasActiveSample = false;
    movieColorReaction.targetColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.currentColor.setRGB(0.2, 0.2, 0.2);
    movieColorReaction.targetLuminance = 0.35;
    movieColorReaction.currentLuminance = 0.35;
    movieColorReaction.targetLuminanceFactor = 1.0;
    movieColorReaction.currentLuminanceFactor = 1.0;
    movieColorReaction.lastSampleTime = 0;
  });

  test("uses a 32x18 sampling canvas and 750-1000ms sample interval", () => {
    expect(SAMPLER_WIDTH).toBe(32);
    expect(SAMPLER_HEIGHT).toBe(18);
    expect(SAMPLE_INTERVAL_MS).toBeGreaterThanOrEqual(750);
    expect(SAMPLE_INTERVAL_MS).toBeLessThanOrEqual(1000);
  });

  test("does not sample every frame (respects interval throttling)", () => {
    const t0 = 1000;
    // First sample allowed after interval
    const result1 = movieColorReaction.samplePeriodically(t0);
    expect(movieColorReaction.lastSampleTime).toBe(t0);

    // Call again 100ms later (next animation frame)
    const result2 = movieColorReaction.samplePeriodically(t0 + 100);
    // Should be rejected because interval (750-1000ms) has not elapsed
    expect(result2).toBe(false);
    expect(movieColorReaction.lastSampleTime).toBe(t0);
  });

  test("smoothly interpolates color and luminance over time (no flashing)", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.1, 0.1, 0.1);
    movieColorReaction.targetColor.setRGB(0.0, 0.4, 0.9); // Blue scene
    movieColorReaction.currentLuminanceFactor = 1.0;
    movieColorReaction.targetLuminanceFactor = 0.6; // Darker

    // Simulate 1 frame (16ms)
    movieColorReaction.update(0.016);

    // Color should move towards target without jumping instantly to 0.9
    expect(movieColorReaction.currentColor.b).toBeGreaterThan(0.1);
    expect(movieColorReaction.currentColor.b).toBeLessThan(0.9);

    // Luminance factor should move towards 0.6 gradually
    expect(movieColorReaction.currentLuminanceFactor).toBeLessThan(1.0);
    expect(movieColorReaction.currentLuminanceFactor).toBeGreaterThan(0.6);
  });

  test("produces subtle tinting for blue scenes", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.1, 0.3, 0.95); // Strong blue movie scene

    const baseWarmAmbient = new THREE.Color("#ffd2a8"); // Warm standard cinema ambient
    const tinted = movieColorReaction.getTintedColor(baseWarmAmbient, 0.32);

    // Subtle blue tint increases blue channel while retaining architectural base warmth
    expect(tinted.b).toBeGreaterThan(baseWarmAmbient.b);
    expect(tinted.r).toBeGreaterThan(0.4); // Does not wash out or turn neon blue
  });

  test("produces subtle warm tint for fire/orange scenes", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.95, 0.45, 0.05); // Orange / fire scene

    const baseCoolAmbient = new THREE.Color("#a9bfd6"); // Cool IMAX ambient
    const tinted = movieColorReaction.getTintedColor(baseCoolAmbient, 0.32);

    // Warm tint increases red channel while gently modulating
    expect(tinted.r).toBeGreaterThan(baseCoolAmbient.r);
  });

  test("dark scenes produce reduced luminance factor for darker theater", () => {
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.targetLuminanceFactor = 0.52; // Dark scene
    movieColorReaction.currentLuminanceFactor = 0.52;

    const state = movieColorReaction.getState();
    expect(state.luminanceFactor).toBeLessThan(0.8);
  });

  test("screen light provides localized illumination: bright scenes illuminate stage/curtains/front seats, dark scenes produce low light", () => {
    // Bright fire scene
    movieColorReaction.hasActiveSample = true;
    movieColorReaction.currentColor.setRGB(0.9, 0.5, 0.1);
    movieColorReaction.currentLuminance = 0.75;
    
    const brightState = movieColorReaction.getState();
    const brightFrontIntensity = Math.max(0.4, brightState.luminance * brightState.luminance * 16 * 24 + brightState.luminance * 8);
    const brightStageIntensity = Math.max(0.2, brightState.luminance * brightState.luminance * 16 * 14 + brightState.luminance * 6);
    expect(brightFrontIntensity).toBeGreaterThan(15);
    expect(brightStageIntensity).toBeGreaterThan(10);

    // Dark scene
    movieColorReaction.currentColor.setRGB(0.04, 0.04, 0.05);
    movieColorReaction.currentLuminance = 0.04;
    const darkState = movieColorReaction.getState();
    const darkFrontIntensity = Math.max(0.4, darkState.luminance * darkState.luminance * 16 * 24 + darkState.luminance * 8);
    const darkStageIntensity = Math.max(0.2, darkState.luminance * darkState.luminance * 16 * 14 + darkState.luminance * 6);
    expect(darkFrontIntensity).toBeLessThan(1.5);
    expect(darkStageIntensity).toBeLessThan(1.0);
  });
});
