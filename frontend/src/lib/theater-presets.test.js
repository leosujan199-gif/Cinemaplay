import { DEFAULT_PRESETS, fetchPresets } from "./theater-presets";

describe("Theater Presets Library", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("includes default presets with required schema fields", () => {
    expect(DEFAULT_PRESETS.length).toBeGreaterThanOrEqual(3);
    const imax = DEFAULT_PRESETS.find((p) => p.theatre_id === "imax");
    expect(imax).toBeDefined();
    expect(imax.screen.scale).toBe(1.35);
    expect(imax.screen.scaleY).toBe(1.0);
    expect(imax.screen.verticalOffset).toBe(0.15);
    expect(imax.screen.curvature).toBe(0.15);
    expect(imax.seating.row).toBeDefined();
    expect(imax.lighting.preShowBrightness).toBe(0.95);
    expect(imax.immersion.bassShakeIntensity).toBe(0.55);
  });

  test("fetchPresets returns defaults when localStorage is empty", async () => {
    const presets = await fetchPresets();
    expect(presets.length).toBeGreaterThanOrEqual(3);
    expect(presets[0].id).toBeDefined();
  });
});
