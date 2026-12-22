// Tailwind Regatta — every sail-kart on the harbour ring flies one sail,
// and the sail is the whole game: more canvas catches more wind and goes
// faster, but the same canvas makes the kart steer like a wardrobe and
// gives every gust gate something to grab. One number, SAIL m², priced
// exactly everywhere it matters: on the kart, in the forecast, at the arch.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const LAPS = 3;
export const ROAD_HALF = 158;          // px from centreline to the kerb
export const SAIL_MIN = 2.4;           // m², fully reefed
export const SAIL_MAX = 8.0;           // m², every stitch flying
export const SAIL_STEP = 0.8;          // one reef point per press
export const ARCH_CLEARANCE = 4.8;     // m² — bigger sail clips the pier arch

// The tradeoff, in one place so the kart tag, the forecast table and the
// physics can never disagree with each other.
export function sailTopSpeedKmh(sail) { return Math.round(72 + sail * 4.6); }
export function sailTopSpeedPx(sail) { return 188 + sail * 24.5; }
export function sailTurnFactor(sail) { return 1 - (sail - SAIL_MIN) * 0.072; }
export function sailTurnRadiusM(sail) { return Math.round((9.5 / sailTurnFactor(sail)) * 10) / 10; }
export function sailBonusKmh(sail) { return sailTopSpeedKmh(sail) - sailTopSpeedKmh(SAIL_MIN); }
// A gust gate spins you when the wind it is blowing beats the sail you fly:
// the gate shows its m/s, your sail shows its m², the forecast does the sum.
export function gustSpinRisk(sail, gustMs) {
  const over = sail * 1.15 - gustMs;
  if (over <= 0) return 0;
  return Math.min(92, Math.round(over * 26));
}

export const RACERS = [
  { name: 'MARA',   boat: 'Gullwing',     colour: '#e63b2e', trim: '#ffd23f', sail: 6.4, skill: 1.00, you: true },
  { name: 'TOMAS',  boat: 'Kettle',       colour: '#1d7fd1', trim: '#ffffff', sail: 5.6, skill: 0.985 },
  { name: 'PRIYA',  boat: 'Monsoon',      colour: '#7b3fd4', trim: '#ffe45e', sail: 7.2, skill: 0.978 },
  { name: 'OLD FEN', boat: 'Mudlark',     colour: '#2e9e5b', trim: '#fff3b0', sail: 4.0, skill: 0.972 },
  { name: 'SUKI',   boat: 'Paper Crane',  colour: '#ff7ab6', trim: '#ffffff', sail: 6.4, skill: 0.966 },
  { name: 'BRAM',   boat: 'Anvil',        colour: '#f08c1e', trim: '#263238', sail: 3.2, skill: 0.960 },
  { name: 'INES',   boat: 'Albatross',    colour: '#12b5a5', trim: '#ffffff', sail: 7.2, skill: 0.954 },
  { name: 'CAPT. RUE', boat: 'Widowmaker', colour: '#37474f', trim: '#ff5252', sail: 5.6, skill: 0.948 },
];

export const ITEMS = {
  gust:   { label: 'GUST JAR',      blurb: '+34 km/h for 2.6 s', colour: '#29b6f6' },
  bubble: { label: 'SOAP BUBBLE',   blurb: 'one hit bounces off', colour: '#ba68c8' },
  pepper: { label: 'PEPPER POT',    blurb: 'sneeze slick behind you', colour: '#ef5350' },
  anchor: { label: 'POCKET ANCHOR', blurb: 'leader drags −28% for 3 s', colour: '#ffb300' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Combinatorial totals for the bottom strip: the generator really can deal
// every one of these races (8 karts × 8 sail steps × 4 items × 6 winds).
export const TOTALS_LINE =
  '8 SAIL-KARTS · 3 LAPS · 12 NAMED CORNERS · 4 ITEMS · 3 GUST GATES · 1 PIER SHORTCUT · ' +
  '8 KARTS × 8 SAIL STEPS × 4 ITEMS × 6 WINDS = 1,536 RACES';
