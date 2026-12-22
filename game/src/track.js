// The harbour ring: one closed Catmull-Rom centreline around the bay,
// sampled once, with named corners, gust gates, item rows and the pier
// shortcut laid over it. Everything scenic is seeded so a race is the
// same harbour every time you load it.

export const CONTROL = [
  [0, -920], [720, -840], [1180, -430], [1060, 130], [1280, 640],
  [720, 980], [80, 850], [-430, 1060], [-1080, 780], [-1290, 190],
  [-1000, -400], [-570, -790],
];

export const CORNERS = [
  'Start Straight', 'Chandlery Bend', 'Lighthouse Hairpin', 'Fishmarket Sweep',
  'Pier Planks', 'Customs House Curve', 'Boatyard Esses', 'Salt Pan Corner',
  'Ferry Slip', 'Net Loft Bend', 'Gull Rock Kink', 'Harbourmaster Turn',
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const per = 60, pts = [];
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i + CONTROL.length - 1) % CONTROL.length];
    const p1 = CONTROL[i], p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) pts.push(catmull(p0, p1, p2, p3, j / per));
  }
  const samples = pts.map(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length];
    const [px, py] = pts[(i + pts.length - 1) % pts.length];
    let tx = nx - px, ty = ny - py;
    const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
    return { x, y, tx, ty, nx: -ty, ny: tx, angle: Math.atan2(ty, tx) };
  });
  let length = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return { samples, length };
}

export function sampleAt(track, frac) {
  const n = track.samples.length;
  const i = ((Math.floor(frac * n) % n) + n) % n;
  return { ...track.samples[i], index: i };
}

// Deterministic scenery: houses, trees, boats, crowd, buoys, bunting poles.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function buildScenery(track) {
  const rnd = seededRandom(20261223);
  const houses = [], trees = [], boats = [], crowd = [], buoys = [];
  const houseColours = ['#fff3e0', '#ffe0b2', '#f8bbd0', '#c8e6c9', '#bbdefb', '#fff9c4', '#ffccbc'];
  const roofColours = ['#c62828', '#6d4c41', '#1565c0', '#2e7d32', '#ef6c00'];
  for (let i = 0; i < track.samples.length; i += 14) {
    const s = track.samples[i];
    for (const side of [-1, 1]) {
      const d = 250 + rnd() * 190;
      const x = s.x + s.nx * side * d, y = s.y + s.ny * side * d;
      const r = rnd();
      if (r < 0.42) houses.push({ x, y, w: 74 + rnd() * 60, h: 58 + rnd() * 46, wall: houseColours[(rnd() * houseColours.length) | 0], roof: roofColours[(rnd() * roofColours.length) | 0], rot: s.angle + (rnd() - 0.5) * 0.5 });
      else if (r < 0.8) trees.push({ x, y, r: 26 + rnd() * 30, tone: rnd() });
      else crowd.push({ x: s.x + s.nx * side * (196 + rnd() * 40), y: s.y + s.ny * side * (196 + rnd() * 40), tone: rnd(), phase: rnd() * 6.28 });
    }
    if (i % 56 === 0) buoys.push({ x: s.x - s.nx * 330, y: s.y - s.ny * 330, phase: rnd() * 6.28 });
  }
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, rad = 240 + rnd() * 420;
    boats.push({ x: Math.cos(a) * rad * 1.25, y: Math.sin(a) * rad * 0.82, rot: rnd() * 6.28, hue: rnd(), phase: rnd() * 6.28 });
  }
  return { houses, trees, boats, crowd, buoys };
}

// Item crate rows and gust gates sit at fixed fractions of the lap so the
// forecast can name the next one and price it before you arrive.
export const CRATE_ROWS = [0.10, 0.30, 0.52, 0.74, 0.92];
export const GUST_GATES = [
  { frac: 0.205, name: 'LIGHTHOUSE GUST', base: 6.8 },
  { frac: 0.565, name: 'BOATYARD GUST', base: 7.6 },
  { frac: 0.855, name: 'GULL ROCK GUST', base: 6.1 },
];
// The pier shortcut cuts the Fishmarket corner over planks, under an arch
// with 4.8 m² of clearance: reef before it or wear the arch.
export const PIER = { x: 1010, y: 300, rx: 300, ry: 210, rot: 0.9, archX: 1010, archY: 300 };
