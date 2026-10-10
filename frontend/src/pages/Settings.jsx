import { useEffect, useState } from "react";
import { Navigation } from "@/components/ui-app/Navigation";
import { AudioSettings } from "@/components/audio/AudioSettings";
import { GraphicsSettings } from "@/components/panels/TheatreSettingsPanel";
import { diagnostics } from "@/lib/media";
import { rendererInfo } from "@/components/cinema/CinemaScene";
import { gpuInfo } from "@/lib/graphics";
import { engine } from "@/components/audio/AudioEngine";

function Diagnostics() {
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((t) => t + 1), 1000); return () => clearInterval(id); }, []);
  const g = gpuInfo();
  const rows = [
    ["WebGL", g.webgl ? "available" : "unavailable"], ["GPU", g.renderer || "—"], ["Max texture", g.maxTex || "—"],
    ["Object URLs created / revoked", `${diagnostics.objectUrlsCreated} / ${diagnostics.objectUrlsRevoked}`],
    ["Active object URLs", diagnostics.objectUrlsCreated - diagnostics.objectUrlsRevoked],
    ["Audio graph", engine.ctx ? `single graph · ${engine.ctx.state} · one media source` : "not started"],
    ["Movie color reaction", "active · 32×18 periodic sampler (~850ms)"],
    ["Last renderer: geometries / textures", `${rendererInfo.geometries} / ${rendererInfo.textures}`],
  ];
  return (
    <dl data-testid="diagnostics-list" className="divide-y divide-white/5 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6 py-2"><dt className="text-gray-400">{k}</dt><dd className="truncate font-mono text-xs text-gray-200" data-testid={`diag-${k.toLowerCase().replace(/[^a-z]+/g, "-")}`}>{v}</dd></div>
      ))}
    </dl>
  );
}

export default function Settings() {
  return (
    <div data-testid="settings-page" className="min-h-screen bg-[#070709] text-gray-200">
      <Navigation />
      <div className="mx-auto max-w-[1100px] px-5 pb-24 pt-28 sm:px-10">
        <p className="eyebrow">Preferences are saved on this device</p>
        <h1 className="font-heading text-5xl uppercase tracking-tight text-gray-50">Settings</h1>
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-white/10 bg-[#0e0e12] p-6"><h2 className="mb-3 font-heading text-xl uppercase tracking-wide">Audio</h2><AudioSettings /></section>
          <div className="space-y-6">
            <section className="rounded-2xl border border-white/10 bg-[#0e0e12] p-6"><h2 className="mb-3 font-heading text-xl uppercase tracking-wide">Graphics & camera</h2><GraphicsSettings /></section>
            <section className="rounded-2xl border border-white/10 bg-[#0e0e12] p-6"><h2 className="mb-3 font-heading text-xl uppercase tracking-wide">Diagnostics</h2><Diagnostics /></section>
          </div>
        </div>
      </div>
    </div>
  );
}
