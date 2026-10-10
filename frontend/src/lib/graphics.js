export const PRESETS = {
  low: { label: "Low", dpr: 1, aa: false, shadows: false, shadowMap: 512, segments: 0, particles: 120 },
  medium: { label: "Medium", dpr: 1.25, aa: true, shadows: false, shadowMap: 512, segments: 1, particles: 350 },
  high: { label: "High", dpr: 1.6, aa: true, shadows: true, shadowMap: 1024, segments: 2, particles: 700 },
  ultra: { label: "Ultra", dpr: 2, aa: true, shadows: true, shadowMap: 2048, segments: 3, particles: 1400 },
};

export const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(pointer: coarse)").matches : false);

export function defaultGraphics() {
  if (isMobile() || gpuInfo().software) return "low";
  return (navigator.hardwareConcurrency || 4) >= 8 ? "high" : "medium";
}

let gpu = null;
export function gpuInfo() {
  if (gpu) return gpu;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return (gpu = { webgl: false });
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "Unknown GPU";
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const software = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
    gpu = { webgl: true, renderer, maxTex, software, ultraCapable: !isMobile() && !software && maxTex >= 16384 };
  } catch {
    gpu = { webgl: false };
  }
  return gpu;
}
