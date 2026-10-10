let video = null;

// Single persistent media element: it feeds the WebGL VideoTexture and the Web Audio graph.
export function getVideo() {
  if (video) return video;
  video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  video.setAttribute("data-testid", "cinema-video-element");
  video.setAttribute("aria-hidden", "true");
  Object.assign(video.style, { position: "fixed", width: "2px", height: "2px", opacity: "0", pointerEvents: "none", left: "0", top: "0", zIndex: "-1" });
  document.body.appendChild(video);
  return video;
}
