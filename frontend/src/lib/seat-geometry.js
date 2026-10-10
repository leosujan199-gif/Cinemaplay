import { THEATRES } from "./theatre-config";

const deg = (r) => (r * 180) / Math.PI;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const PRIORITIES = {
  balanced: { label: "Balanced", w: { fov: 0.35, angle: 0.25, vertical: 0.25, centered: 0.15 } },
  immersion: { label: "Immersion", w: { fov: 0.6, angle: 0.15, vertical: 0.15, centered: 0.1 } },
  comfort: { label: "Comfort", w: { fov: 0.2, angle: 0.2, vertical: 0.45, centered: 0.15 } },
  centered: { label: "Centered", w: { fov: 0.2, angle: 0.35, vertical: 0.1, centered: 0.35 } },
};

function screenEdges(t) {
  const s = t.screen;
  const cy = s.bottom + s.height / 2;
  if (s.curveRadius) {
    const a = s.width / (2 * s.curveRadius);
    const x = s.curveRadius * Math.sin(a);
    const z = s.curveRadius * (1 - Math.cos(a));
    return { left: [-x, cy, z], right: [x, cy, z], top: [0, s.bottom + s.height, 0], bottom: [0, s.bottom, 0] };
  }
  return { left: [-s.width / 2, cy, 0], right: [s.width / 2, cy, 0], top: [0, s.bottom + s.height, 0], bottom: [0, s.bottom, 0] };
}

function angleBetween(a, b) {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const m = Math.hypot(...a) * Math.hypot(...b);
  return deg(Math.acos(Math.max(-1, Math.min(1, d / m))));
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export function computeMetrics(t, eye) {
  const s = t.screen;
  const c = t.screenCenter;
  const e = screenEdges(t);
  const dx = eye[0] - c[0];
  const dz = eye[2] - c[2];
  const flat = Math.hypot(dx, dz);
  const distance = Math.hypot(dx, eye[1] - c[1], dz);
  const hAngle = deg(Math.atan2(dx, dz));
  const vAngle = deg(Math.atan2(c[1] - eye[1], flat));
  const l = sub(e.left, eye);
  const r = sub(e.right, eye);
  const hFov = angleBetween([l[0], 0, l[2]], [r[0], 0, r[2]]);
  const vFov = angleBetween(sub(e.top, eye), sub(e.bottom, eye));
  const topAngle = deg(Math.atan2(s.bottom + s.height - eye[1], flat));
  const immersion = Math.round((hFov / 120) * 100);
  const target = t.fovTarget;
  const tol = target * 0.45;
  const scores = {
    fov: Math.exp(-(((hFov - target) / tol) ** 2)),
    angle: clamp01(1 - Math.abs(hAngle) / 40),
    vertical: clamp01(1 - Math.max(0, vAngle - 14, -6 - vAngle) / 20) * clamp01(1 - Math.max(0, topAngle - 38) / 20),
    centered: clamp01(1 - Math.abs(dx) / (s.width / 2)),
  };
  return { distance, hAngle, vAngle, hFov, vFov, topAngle, immersion, target, scores };
}

export function scoreSeat(m, priority = "balanced") {
  const w = PRIORITIES[priority].w;
  return w.fov * m.scores.fov + w.angle * m.scores.angle + w.vertical * m.scores.vertical + w.centered * m.scores.centered;
}

export function ratingFor(score) {
  if (score >= 0.78) return "great";
  if (score >= 0.55) return "good";
  return "less";
}

const cache = new Map();
export function getSeats(theatreId) {
  if (cache.has(theatreId)) return cache.get(theatreId);
  const t = THEATRES[theatreId];
  const st = t.seating;
  const seats = [];
  for (let r = 0; r < st.rows; r++) {
    const row = String.fromCharCode(65 + r);
    const total = st.blocks.reduce((a, n) => a + n * st.pitch, 0) + st.aisle * (st.blocks.length - 1);
    let x = -total / 2;
    let num = 1;
    const baseZ = st.firstZ + r * st.rowSpacing;
    const floorY = r * st.rise;
    st.blocks.forEach((n, bi) => {
      for (let i = 0; i < n; i++) {
        const cx = x + st.pitch * (i + 0.5);
        const z = baseZ + cx * cx * st.rowCurve;
        const yaw = st.faceCenter ? Math.atan2(cx, z) * st.faceCenter : 0;
        const eye = [cx - Math.sin(yaw) * 0.02, floorY + st.eyeHeight, z + Math.cos(yaw) * 0.06];
        const metrics = computeMetrics(t, eye);
        seats.push({ id: `${row}${num}`, row, number: num, rowIndex: r, block: bi, position: [cx, floorY, z], yaw, eye, metrics });
        num++;
      }
      x += n * st.pitch + st.aisle;
    });
  }
  cache.set(theatreId, seats);
  return seats;
}

export function rateSeats(seats, priority) {
  const out = {};
  for (const s of seats) {
    const score = scoreSeat(s.metrics, priority);
    out[s.id] = { score, rating: ratingFor(score) };
  }
  return out;
}

export function bestSeat(seats, priority = "balanced") {
  let best = null;
  let bestScore = -1;
  for (const s of seats) {
    const sc = scoreSeat(s.metrics, priority) - Math.abs(s.position[0]) * 1e-4;
    if (sc > bestScore) {
      bestScore = sc;
      best = s;
    }
  }
  return best;
}

export function explainSeat(m) {
  const pros = [];
  const cons = [];
  const a = Math.abs(m.hAngle);
  if (a <= 6) pros.push(`Within ${a.toFixed(1)}° of the screen axis, so the picture is geometrically true.`);
  else if (a <= 20) pros.push(`${a.toFixed(0)}° off-axis — slight but acceptable perspective skew.`);
  else cons.push(`${a.toFixed(0)}° off-axis — the image appears noticeably skewed.`);
  const diff = m.hFov - m.target;
  if (Math.abs(diff) <= m.target * 0.15) pros.push(`Screen fills ${m.hFov.toFixed(0)}° of your view, close to this room's ${m.target}° target.`);
  else if (diff > 0) cons.push(`Screen fills ${m.hFov.toFixed(0)}° — more than the ${m.target}° target; you'll scan edges with your eyes.`);
  else cons.push(`Screen fills only ${m.hFov.toFixed(0)}° — below the ${m.target}° target, less immersive.`);
  if (m.vAngle >= -6 && m.vAngle <= 14) pros.push(`Eye line is ${Math.abs(m.vAngle).toFixed(0)}° ${m.vAngle >= 0 ? "below" : "above"} screen centre — comfortable neck angle.`);
  else if (m.vAngle > 14) cons.push(`You look up ${m.vAngle.toFixed(0)}° to the screen centre — neck strain over a long film.`);
  else cons.push(`You look down ${Math.abs(m.vAngle).toFixed(0)}° to the screen centre.`);
  if (m.topAngle > 38) cons.push(`Top edge is ${m.topAngle.toFixed(0)}° above eye level.`);
  return { pros, cons };
}
