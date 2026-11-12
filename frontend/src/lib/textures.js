import * as THREE from "three";

function canvas(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")];
}

export function carpetTexture(a, b, repeat = [8, 8]) {
  const [c, g] = canvas(256);
  g.fillStyle = a;
  g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = b;
  g.globalAlpha = 0.55;
  g.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(i % 2 ? 0 : 256, i < 2 ? 0 : 256, 128, 0, Math.PI * 2);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function fabricTexture(base, repeat = [6, 3]) {
  const [c, g] = canvas(128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.globalAlpha = 0.08;
  for (let y = 0; y < 128; y += 2) {
    g.fillStyle = y % 4 ? "#000" : "#fff";
    g.fillRect(0, y, 128, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function idleScreenTexture(title = "", subtitle = "") {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(512, 256, 20, 512, 256, 560);
  grd.addColorStop(0, "#2a2a2c");
  grd.addColorStop(1, "#0c0c0d");
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 512);
  if (title) {
    g.fillStyle = "#e9e6e1";
    g.textAlign = "center";
    g.font = "600 92px 'Barlow Condensed', sans-serif";
    g.fillText(title, 512, 250);
  }
  if (subtitle) {
    g.fillStyle = "#8a8580";
    g.textAlign = "center";
    g.font = "400 30px 'Barlow', sans-serif";
    g.fillText(subtitle, 512, 310);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function softDotTexture() {
  const [c, g] = canvas(64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
