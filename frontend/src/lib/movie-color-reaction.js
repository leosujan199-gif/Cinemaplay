import * as THREE from "three";
import { getVideo } from "./video-element";
import { useCinema } from "../store/cinema-store";

// Sampling canvas dimensions as specified (32 x 18 = 16:9 widescreen ratio, 576 pixels)
export const SAMPLER_WIDTH = 32;
export const SAMPLER_HEIGHT = 18;

// Periodic sampling interval: approximately 750–1000 ms (default 850 ms)
export const SAMPLE_INTERVAL_MS = 850;

class MovieColorReactionController {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.lastSampleTime = 0;
    this.sampling = false;

    // Target sampled color values
    this.targetColor = new THREE.Color(0.2, 0.2, 0.2);
    this.targetLuminance = 0.35;
    this.targetLuminanceFactor = 1.0;

    // Smoothly interpolated values for the current frame
    this.currentColor = new THREE.Color(0.2, 0.2, 0.2);
    this.currentLuminance = 0.35;
    this.currentLuminanceFactor = 1.0;

    // Neutral baseline color when idle or stopped
    this.neutralColor = new THREE.Color(0.18, 0.18, 0.2);
    this.hasActiveSample = false;
  }

  initCanvas() {
    if (this.canvas || typeof document === "undefined") return;
    this.canvas = document.createElement("canvas");
    this.canvas.width = SAMPLER_WIDTH;
    this.canvas.height = SAMPLER_HEIGHT;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
  }

  /**
   * Sample the movie color periodically.
   * Do NOT sample every frame: checks elapsed time against SAMPLE_INTERVAL_MS (850 ms).
   */
  samplePeriodically(now = performance.now()) {
    if (now - this.lastSampleTime < SAMPLE_INTERVAL_MS) {
      return false;
    }

    const state = useCinema.getState();
    const isReactionEnabled = state.settings?.colorReaction !== false;
    if (!isReactionEnabled) {
      this.hasActiveSample = false;
      this.targetColor.copy(this.neutralColor);
      this.targetLuminance = 0.35;
      this.targetLuminanceFactor = 1.0;
      this.lastSampleTime = now;
      return false;
    }

    const source = state.source;
    const isLocalOrDirect = source?.kind === "file" || source?.kind === "direct";
    const playing = state.playback.status === "playing" || state.playback.status === "buffering";

    if (!isLocalOrDirect || !playing) {
      if (state.playback.status === "paused" && this.hasActiveSample) {
        // While paused, keep the last sampled scene color smoothly
        this.lastSampleTime = now;
        return false;
      }
      this.hasActiveSample = false;
      this.targetColor.copy(this.neutralColor);
      this.targetLuminance = 0.35;
      this.targetLuminanceFactor = 1.0;
      this.lastSampleTime = now;
      return false;
    }

    const v = getVideo();
    if (!v || v.readyState < 2 || !v.videoWidth || !v.videoHeight) {
      this.lastSampleTime = now;
      return false;
    }

    this.initCanvas();
    if (!this.ctx) {
      this.lastSampleTime = now;
      return false;
    }

    this.lastSampleTime = now;

    try {
      this.ctx.drawImage(v, 0, 0, SAMPLER_WIDTH, SAMPLER_HEIGHT);
      const imgData = this.ctx.getImageData(0, 0, SAMPLER_WIDTH, SAMPLER_HEIGHT);
      const data = imgData.data;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let totalWeight = 0;

      // Sample 32 x 18 grid with letterbox protection and weighted center bias
      for (let y = 0; y < SAMPLER_HEIGHT; y++) {
        // Middle rows (rows 2 to 15) represent the active widescreen picture
        const isLetterboxBorder = y < 2 || y >= SAMPLER_HEIGHT - 2;
        const rowWeight = isLetterboxBorder ? 0.4 : 1.0;

        for (let x = 0; x < SAMPLER_WIDTH; x++) {
          const idx = (y * SAMPLER_WIDTH + x) * 4;
          const r = data[idx] / 255;
          const g = data[idx + 1] / 255;
          const b = data[idx + 2] / 255;

          // Skip completely black pixels at letterbox margins if present
          const pixelLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (isLetterboxBorder && pixelLum < 0.02) {
            continue;
          }

          rSum += r * rowWeight;
          gSum += g * rowWeight;
          bSum += b * rowWeight;
          totalWeight += rowWeight;
        }
      }

      if (totalWeight > 0) {
        const rawR = rSum / totalWeight;
        const rawG = gSum / totalWeight;
        const rawB = bSum / totalWeight;

        // Perceived luminance: Y = 0.2126 R + 0.7152 G + 0.0722 B
        const lum = 0.2126 * rawR + 0.7152 * rawG + 0.0722 * rawB;
        this.targetLuminance = THREE.MathUtils.clamp(lum, 0, 1);

        // Calculate chromaticity tone (normalized hue/saturation)
        const maxChannel = Math.max(rawR, rawG, rawB, 0.04);
        const normR = Math.min(1, rawR / maxChannel);
        const normG = Math.min(1, rawG / maxChannel);
        const normB = Math.min(1, rawB / maxChannel);

        // Subtle color saturation preservation
        this.targetColor.setRGB(normR, normG, normB);

        // Movie scene = dark -> theater becomes slightly darker (down to ~0.5x ambient)
        // Movie scene = bright -> theater gets gentle room lift (~1.15x ambient)
        // Movie scene = normal -> steady baseline (~0.9x to 1.0x)
        // Smooth continuous curve: prevents jarring spikes
        this.targetLuminanceFactor = THREE.MathUtils.clamp(0.48 + 0.75 * Math.pow(lum, 0.8), 0.45, 1.25);
        this.hasActiveSample = true;
      }
    } catch {
      // Gracefully ignore potential cross-origin / canvas read errors
    }

    return true;
  }

  /**
   * Smoothly interpolate the sampled result every animation frame.
   * Uses damping across delta-time (dt) so transitions take ~1.0-1.4s to smoothly blend.
   * This guarantees that the room NEVER flashes colors abruptly.
   */
  update(dt) {
    // Damping factor: lambda 2.2 provides silky smooth cinematic glides
    const lambda = 2.2;
    this.currentColor.lerp(this.targetColor, THREE.MathUtils.damp(0, 1, lambda, dt));
    this.currentLuminance = THREE.MathUtils.damp(this.currentLuminance, this.targetLuminance, lambda, dt);
    this.currentLuminanceFactor = THREE.MathUtils.damp(this.currentLuminanceFactor, this.targetLuminanceFactor, lambda, dt);
  }

  /**
   * Calculate a subtle ambient lighting tint for the theater.
   * Blends the theater's architectural base ambient color with the movie tint.
   *
   * @param {THREE.Color | string} baseColor - The architectural ambient/sconce color
   * @param {number} tintStrength - Subtle blend fraction (e.g. 0.30 for subtle tinting)
   * @returns {THREE.Color}
   */
  getTintedColor(baseColor, tintStrength = 0.3) {
    const base = baseColor instanceof THREE.Color ? baseColor.clone() : new THREE.Color(baseColor);
    if (!this.hasActiveSample) {
      return base;
    }

    // Blend gently: e.g. 70% theater base color + 30% movie tint
    // Keeps the theater feeling natural, architectural, and subtle, never disco-like
    return base.lerp(this.currentColor, tintStrength);
  }

  /**
   * Returns current movie reaction metrics for lighting components
   */
  getState() {
    return {
      color: this.currentColor,
      targetColor: this.targetColor,
      luminance: this.currentLuminance,
      luminanceFactor: this.currentLuminanceFactor,
      active: this.hasActiveSample,
    };
  }
}

export const movieColorReaction = new MovieColorReactionController();
