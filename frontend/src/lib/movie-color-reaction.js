import * as THREE from "three";
import { getVideo } from "./video-element";
import { useCinema } from "../store/cinema-store";

// Sampling canvas dimensions (32 x 18 = 16:9 widescreen ratio, 576 pixels)
export const SAMPLER_WIDTH = 32;
export const SAMPLER_HEIGHT = 18;

// Throttled sampling at 16.6Hz (~60ms) as specified in performance guardrails (15-20Hz)
export const SAMPLE_INTERVAL_MS = 60;

class MovieColorReactionController {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.lastSampleTime = 0;
    this.sampling = false;

    // Target sampled color values (Multi-Zone: Left wall, Right wall, Ceiling, Screen center)
    this.targetColor = new THREE.Color(0.2, 0.2, 0.2);
    this.targetLeftWallColor = new THREE.Color(0.2, 0.2, 0.2);
    this.targetRightWallColor = new THREE.Color(0.2, 0.2, 0.2);
    this.targetCeilingColor = new THREE.Color(0.2, 0.2, 0.2);
    this.targetLuminance = 0.35;
    this.targetLuminanceFactor = 1.0;

    // Smoothly interpolated values for the current frame
    this.currentColor = new THREE.Color(0.2, 0.2, 0.2);
    this.currentLeftWallColor = new THREE.Color(0.2, 0.2, 0.2);
    this.currentRightWallColor = new THREE.Color(0.2, 0.2, 0.2);
    this.currentCeilingColor = new THREE.Color(0.2, 0.2, 0.2);
    this.currentLuminance = 0.35;
    this.currentLuminanceFactor = 1.0;

    // Neutral baseline color when idle or stopped
    this.neutralColor = new THREE.Color(0.16, 0.16, 0.18);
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
   * Sample the movie color throttled at 15-20Hz (~60 ms).
   * Extracts multi-zone sector lighting (left wall, right wall, ceiling, center)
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
      this.targetLeftWallColor.copy(this.neutralColor);
      this.targetRightWallColor.copy(this.neutralColor);
      this.targetCeilingColor.copy(this.neutralColor);
      this.targetLuminance = 0.25;
      this.targetLuminanceFactor = 1.0;
      this.lastSampleTime = now;
      return false;
    }

    const source = state.source;
    const isLocalOrDirect = source?.kind === "file" || source?.kind === "direct";
    const playing = state.playback.status === "playing" || state.playback.status === "buffering";

    if (!isLocalOrDirect || !playing) {
      if (state.playback.status === "paused" && this.hasActiveSample) {
        // While paused, softly preserve the last sampled scene colors
        this.lastSampleTime = now;
        return false;
      }
      this.hasActiveSample = false;
      this.targetColor.copy(this.neutralColor);
      this.targetLeftWallColor.copy(this.neutralColor);
      this.targetRightWallColor.copy(this.neutralColor);
      this.targetCeilingColor.copy(this.neutralColor);
      this.targetLuminance = 0.25;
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

      let rSum = 0, gSum = 0, bSum = 0, totalW = 0;
      let leftR = 0, leftG = 0, leftB = 0, leftW = 0;
      let rightR = 0, rightG = 0, rightB = 0, rightW = 0;
      let ceilR = 0, ceilG = 0, ceilB = 0, ceilW = 0;

      // Sample 32 x 18 grid with multi-zone separation
      for (let y = 0; y < SAMPLER_HEIGHT; y++) {
        const isLetterboxBorder = y < 2 || y >= SAMPLER_HEIGHT - 2;
        const rowWeight = isLetterboxBorder ? 0.4 : 1.0;
        const isCeilingRow = y <= 5; // Top 33%

        for (let x = 0; x < SAMPLER_WIDTH; x++) {
          const idx = (y * SAMPLER_WIDTH + x) * 4;
          const r = data[idx] / 255;
          const g = data[idx + 1] / 255;
          const b = data[idx + 2] / 255;

          const pixelLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (isLetterboxBorder && pixelLum < 0.02) continue;

          // Global
          rSum += r * rowWeight;
          gSum += g * rowWeight;
          bSum += b * rowWeight;
          totalW += rowWeight;

          // Left zone (columns 0 to 10)
          if (x <= 10) {
            leftR += r * rowWeight;
            leftG += g * rowWeight;
            leftB += b * rowWeight;
            leftW += rowWeight;
          }

          // Right zone (columns 21 to 31)
          if (x >= 21) {
            rightR += r * rowWeight;
            rightG += g * rowWeight;
            rightB += b * rowWeight;
            rightW += rowWeight;
          }

          // Ceiling zone (top rows)
          if (isCeilingRow) {
            ceilR += r;
            ceilG += g;
            ceilB += b;
            ceilW += 1;
          }
        }
      }

      if (totalW > 0) {
        const rawR = rSum / totalW;
        const rawG = gSum / totalW;
        const rawB = bSum / totalW;
        const lum = 0.2126 * rawR + 0.7152 * rawG + 0.0722 * rawB;
        this.targetLuminance = THREE.MathUtils.clamp(lum, 0, 1);

        const maxCh = Math.max(rawR, rawG, rawB, 0.04);
        this.targetColor.setRGB(rawR / maxCh, rawG / maxCh, rawB / maxCh);
        this.targetLuminanceFactor = THREE.MathUtils.clamp(0.48 + 0.75 * Math.pow(lum, 0.8), 0.45, 1.25);

        // Left wall target color
        if (leftW > 0) {
          const lR = leftR / leftW, lG = leftG / leftW, lB = leftB / leftW;
          const lMax = Math.max(lR, lG, lB, 0.04);
          this.targetLeftWallColor.setRGB(lR / lMax, lG / lMax, lB / lMax);
        } else {
          this.targetLeftWallColor.copy(this.targetColor);
        }

        // Right wall target color
        if (rightW > 0) {
          const rR = rightR / rightW, rG = rightG / rightW, rB = rightB / rightW;
          const rMax = Math.max(rR, rG, rB, 0.04);
          this.targetRightWallColor.setRGB(rR / rMax, rG / rMax, rB / rMax);
        } else {
          this.targetRightWallColor.copy(this.targetColor);
        }

        // Ceiling target color
        if (ceilW > 0) {
          const cR = ceilR / ceilW, cG = ceilG / ceilW, cB = ceilB / ceilW;
          const cMax = Math.max(cR, cG, cB, 0.04);
          this.targetCeilingColor.setRGB(cR / cMax, cG / cMax, cB / cMax);
        } else {
          this.targetCeilingColor.copy(this.targetColor);
        }

        this.hasActiveSample = true;
      }
    } catch {
      // Gracefully ignore cross-origin canvas read
    }

    return true;
  }

  /**
   * Smoothly interpolate the sampled colors every animation frame.
   * Directly updates Three.js Color instances without triggering React component re-renders!
   */
  update(dt) {
    const lambda = 2.4;
    const factor = THREE.MathUtils.damp(0, 1, lambda, dt);
    this.currentColor.lerp(this.targetColor, factor);
    this.currentLeftWallColor.lerp(this.targetLeftWallColor, factor);
    this.currentRightWallColor.lerp(this.targetRightWallColor, factor);
    this.currentCeilingColor.lerp(this.targetCeilingColor, factor);
    this.currentLuminance = THREE.MathUtils.damp(this.currentLuminance, this.targetLuminance, lambda, dt);
    this.currentLuminanceFactor = THREE.MathUtils.damp(this.currentLuminanceFactor, this.targetLuminanceFactor, lambda, dt);
  }

  getTintedColor(baseColor, tintStrength = 0.3) {
    const base = baseColor instanceof THREE.Color ? baseColor.clone() : new THREE.Color(baseColor);
    if (!this.hasActiveSample) return base;
    return base.lerp(this.currentColor, tintStrength);
  }

  getState() {
    return {
      color: this.currentColor,
      leftWallColor: this.currentLeftWallColor,
      rightWallColor: this.currentRightWallColor,
      ceilingColor: this.currentCeilingColor,
      targetColor: this.targetColor,
      luminance: this.currentLuminance,
      luminanceFactor: this.currentLuminanceFactor,
      active: this.hasActiveSample,
    };
  }
}

export const movieColorReaction = new MovieColorReactionController();
