import { setCinema } from "@/store/cinema-store";
import { toast } from "sonner";

export const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;

export async function toggleFullscreen() {
  const el = document.documentElement;
  try {
    if (fsElement()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else if (el.requestFullscreen || el.webkitRequestFullscreen) await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: "hide" });
    else toast("Browser fullscreen isn't available here", { description: "Theatre mode stays active — the auditorium already fills the viewport." });
  } catch {
    toast("Fullscreen was blocked by the browser", { description: "Theatre mode remains active." });
  }
}

export function watchFullscreen() {
  const f = () => setCinema({ fullscreen: !!fsElement() });
  document.addEventListener("fullscreenchange", f);
  document.addEventListener("webkitfullscreenchange", f);
  return () => {
    document.removeEventListener("fullscreenchange", f);
    document.removeEventListener("webkitfullscreenchange", f);
  };
}
