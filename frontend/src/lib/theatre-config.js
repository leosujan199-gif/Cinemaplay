// Data-driven theatre definitions. Units are metres. Screen centre axis is x=0, screen plane at z=0, audience at +z.

function buildSpeakers(t, o) {
  const { width: W, depth: D, height: H } = t.room;
  const s = t.screen;
  const st = t.seating;
  const cy = s.bottom + s.height * 0.5;
  const list = [];
  const zf = o.frontVisible ? 0.45 : -0.4;
  const fx = o.frontVisible ? s.width / 2 + 0.55 : s.width * 0.36;
  const fy = o.frontVisible ? 0.6 : cy;
  list.push({ id: "FL", ch: "L", label: "Front Left", group: "front", pos: [-fx, fy, zf], hidden: !o.frontVisible });
  list.push({ id: "FC", ch: "C", label: "Front Centre", group: "front", pos: [0, o.frontVisible ? s.bottom - 0.35 : cy, zf], hidden: !o.frontVisible, kind: o.frontVisible ? "centre" : undefined });
  list.push({ id: "FR", ch: "R", label: "Front Right", group: "front", pos: [fx, fy, zf], hidden: !o.frontVisible });
  const z0 = st.firstZ - 0.5;
  const z1 = D - 1.2;
  for (let i = 0; i < o.sides; i++) {
    const z = z0 + ((i + 0.5) / o.sides) * (z1 - z0);
    const rowIdx = Math.max(0, Math.min(st.rows - 1, Math.round((z - st.firstZ) / st.rowSpacing)));
    const y = Math.min(H - 0.8, rowIdx * st.rise + o.sideHeight);
    list.push({ id: `SL${i + 1}`, ch: "SL", label: `Left Surround ${i + 1}`, group: "side", pos: [-W / 2 + 0.2, y, z] });
    list.push({ id: `SR${i + 1}`, ch: "SR", label: `Right Surround ${i + 1}`, group: "side", pos: [W / 2 - 0.2, y, z] });
  }
  const backY = Math.min(H - 0.8, (st.rows - 1) * st.rise + o.sideHeight + 0.4);
  for (let i = 0; i < o.rears; i++) {
    const x = (W / 2 - 1.2) * ((i + 0.5) / o.rears);
    list.push({ id: `RL${i + 1}`, ch: "RL", label: `Rear Left ${i + 1}`, group: "rear", pos: [-x, backY, D - 0.2] });
    list.push({ id: `RR${i + 1}`, ch: "RR", label: `Rear Right ${i + 1}`, group: "rear", pos: [x, backY, D - 0.2] });
  }
  for (let i = 0; i < o.overhead; i++) {
    const z = st.firstZ + ((i + 0.5) / o.overhead) * (z1 - st.firstZ);
    list.push({ id: `TL${i + 1}`, ch: "TL", label: `Overhead Left ${i + 1}`, group: "overhead", pos: [-W / 4, H - 0.25, z] });
    list.push({ id: `TR${i + 1}`, ch: "TR", label: `Overhead Right ${i + 1}`, group: "overhead", pos: [W / 4, H - 0.25, z] });
  }
  for (let i = 0; i < o.subs; i++) {
    const x = o.subs === 1 ? 0 : (i / (o.subs - 1) - 0.5) * s.width * 0.6;
    list.push({ id: `SUB${i + 1}`, ch: "LFE", label: `Subwoofer ${i + 1}`, group: "sub", pos: [x, 0.35, 0.7], kind: "sub" });
  }
  return list;
}

const RAW = [
  {
    id: "standard",
    code: "A",
    name: "Standard Cinema",
    tagline: "Classic stadium auditorium",
    description: "A traditional flat 1.85:1 screen, fabric seats and warm house lights.",
    room: { width: 16, depth: 21, height: 9, wall: "#2a1d1c", floor: "#3a1418", floorAlt: "#24090c", ceiling: "#0d0b0b" },
    screen: { width: 12, height: 6.49, bottom: 1.6, curveRadius: 0, aspectLabel: "1.85:1 flat" },
    seating: { type: "standard", rows: 12, firstZ: 6, rowSpacing: 1.0, rise: 0.25, blocks: [18], aisle: 1.1, pitch: 0.58, rowCurve: 0.006, faceCenter: 0.6, eyeHeight: 1.18 },
    materials: { upholstery: "#7a1f24", upRough: 0.92, plastic: "#141214", metal: "#3a3a3d" },
    lighting: { ambient: "#ffd2a8", ambientIntensity: 0.55, sconce: "#ffb370", sconceCount: 4, aisle: "#ffb35c" },
    speakerOpts: { sides: 4, rears: 2, overhead: 2, subs: 2, sideHeight: 3.6 },
    audio: { reverbSeconds: 1.1, reverbDefault: 0.18 },
    fovTarget: 40,
  },
  {
    id: "imax",
    code: "B",
    name: "IMAX-Inspired",
    tagline: "Giant curved wall-to-wall screen",
    description: "A 22 m curved 1.43:1 screen with steep stadium tiers built for scale.",
    room: { width: 26, depth: 24, height: 19, wall: "#161a20", floor: "#14181e", floorAlt: "#0b0e12", ceiling: "#07080a" },
    screen: { width: 22, height: 15.4, bottom: 0.9, curveRadius: 30, aspectLabel: "1.43:1 curved" },
    seating: { type: "standard", rows: 14, firstZ: 7, rowSpacing: 1.05, rise: 0.42, blocks: [6, 14, 6], aisle: 1.2, pitch: 0.58, rowCurve: 0.01, faceCenter: 0.8, eyeHeight: 1.15 },
    materials: { upholstery: "#2a3442", upRough: 0.9, plastic: "#0f1114", metal: "#45484d" },
    lighting: { ambient: "#a9bfd6", ambientIntensity: 0.45, sconce: "#9fb6d0", sconceCount: 0, aisle: "#8fb3d9" },
    speakerOpts: { sides: 5, rears: 3, overhead: 4, subs: 3, sideHeight: 4.5 },
    audio: { reverbSeconds: 1.6, reverbDefault: 0.15 },
    fovTarget: 70,
  },
  {
    id: "dolby",
    code: "C",
    name: "Premium Dolby-Inspired",
    tagline: "Leather recliners, black box acoustics",
    description: "A 2.39:1 scope screen, power-recliner rows and red aisle lighting in a near-black room.",
    room: { width: 20, depth: 22, height: 12, wall: "#0b0b0c", floor: "#121012", floorAlt: "#070607", ceiling: "#040404" },
    screen: { width: 15, height: 6.28, bottom: 2.0, curveRadius: 42, aspectLabel: "2.39:1 scope" },
    seating: { type: "recliner", rows: 8, firstZ: 7, rowSpacing: 1.75, rise: 0.5, blocks: [3, 8, 3], aisle: 1.3, pitch: 0.92, rowCurve: 0.004, faceCenter: 0.7, eyeHeight: 1.05 },
    materials: { upholstery: "#1b1718", upRough: 0.45, plastic: "#0c0c0d", metal: "#2b2b2e" },
    lighting: { ambient: "#ff8a8a", ambientIntensity: 0.22, sconce: "#ff3030", sconceCount: 0, aisle: "#e0161e" },
    speakerOpts: { sides: 5, rears: 3, overhead: 4, subs: 4, sideHeight: 3.8 },
    audio: { reverbSeconds: 0.8, reverbDefault: 0.1 },
    fovTarget: 48,
  },
  {
    id: "4dx",
    code: "D",
    name: "4DX-Inspired",
    tagline: "Motion seats & simulated effects",
    description: "Effect-enabled seats on motion bases with simulated vibration, wind, haze and strobes.",
    room: { width: 16, depth: 19, height: 9, wall: "#15161a", floor: "#1b1d22", floorAlt: "#101114", ceiling: "#08090a" },
    screen: { width: 11, height: 5.95, bottom: 1.8, curveRadius: 0, aspectLabel: "1.85:1 flat" },
    seating: { type: "fx", rows: 8, firstZ: 6, rowSpacing: 1.3, rise: 0.3, blocks: [4, 4, 4], aisle: 0.9, pitch: 0.62, rowCurve: 0, faceCenter: 0, eyeHeight: 1.2 },
    materials: { upholstery: "#2c2f36", upRough: 0.6, plastic: "#0e0f12", metal: "#5a5d63" },
    lighting: { ambient: "#cfe3ff", ambientIntensity: 0.4, sconce: "#e8f2ff", sconceCount: 0, aisle: "#4fb7ff" },
    speakerOpts: { sides: 4, rears: 2, overhead: 2, subs: 2, sideHeight: 3.6 },
    audio: { reverbSeconds: 1.0, reverbDefault: 0.16 },
    fovTarget: 42,
    effects: true,
  },
  {
    id: "luxury",
    code: "E",
    name: "Personal Luxury",
    tagline: "Private eight-seat screening room",
    description: "An intimate room with caramel leather recliners, wood acoustic slats and a star ceiling.",
    room: { width: 8, depth: 8.4, height: 3.8, wall: "#2a1c14", floor: "#2b1f1a", floorAlt: "#1a120e", ceiling: "#0a0808" },
    screen: { width: 5.4, height: 3.04, bottom: 0.7, curveRadius: 0, aspectLabel: "16:9 flat" },
    seating: { type: "luxury", rows: 2, firstZ: 4.1, rowSpacing: 2.0, rise: 0.55, blocks: [4], aisle: 0, pitch: 1.0, rowCurve: 0, faceCenter: 0.5, eyeHeight: 1.05 },
    materials: { upholstery: "#7b4a2b", upRough: 0.42, plastic: "#2b1a12", metal: "#3d3532" },
    lighting: { ambient: "#ffcf9e", ambientIntensity: 0.5, sconce: "#ffb877", sconceCount: 4, aisle: "#ffb066" },
    speakerOpts: { sides: 1, rears: 1, overhead: 2, subs: 1, sideHeight: 1.6, frontVisible: true },
    audio: { reverbSeconds: 0.45, reverbDefault: 0.08 },
    fovTarget: 40,
    customLighting: true,
  },
  {
    id: "grand_cinema",
    code: "G",
    name: "Grand Cinema Hall",
    tagline: "Massive 900-seat commercial cinema",
    description: "A 40-meter deep commercial auditorium with high ceilings, carpeted floor, heavy velour side drapes, concrete rear wall, and 80 Hz horn-loaded subwoofers.",
    room: { width: 28, depth: 40, height: 15, wall: "#18181c", floor: "#1a1618", floorAlt: "#0e0c0d", ceiling: "#0a0a0c" },
    screen: { width: 24, height: 13, bottom: 1.8, curveRadius: 36, aspectLabel: "1.85:1 commercial" },
    seating: { type: "standard", rows: 25, firstZ: 8, rowSpacing: 1.15, rise: 0.36, blocks: [10, 16, 10], aisle: 1.2, pitch: 0.58, rowCurve: 0.008, faceCenter: 0.75, eyeHeight: 1.18 },
    materials: { upholstery: "#8b181b", upRough: 0.95, plastic: "#121214", metal: "#36363a" },
    lighting: { ambient: "#ffcf99", ambientIntensity: 0.5, sconce: "#ffa652", sconceCount: 8, aisle: "#ff9940" },
    speakerOpts: { sides: 8, rears: 4, overhead: 6, subs: 4, sideHeight: 4.8 },
    audio: { reverbSeconds: 2.8, preDelayMs: 35, reverbDefault: 0.35, dryMixDefault: 0.65 },
    fovTarget: 52,
  },
];

export const THEATRES = Object.fromEntries(
  RAW.map((t) => [t.id, { ...t, speakers: buildSpeakers(t, t.speakerOpts), screenCenter: [0, t.screen.bottom + t.screen.height / 2, 0] }])
);
export const THEATRE_LIST = RAW.map((t) => THEATRES[t.id]);
export const DEFAULT_THEATRE = "standard";
