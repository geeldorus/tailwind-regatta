// The Harbourmaster's Log: old Wren in the tower watches every sail on
// the ring and writes down what each rival is about to do before they do
// it. Rivals reef for corners and unfurl on straights by the same rule
// you sail by, so their next move is readable — the log telegraphs it
// with the exact metres and seconds attached, and prices what their
// reef costs them against the canvas you are flying. No hidden intent:
// if Tomas is about to fold his sail at the arch, the log says when,
// where, and how many metres that hands you.

import {
  ARCH_CLEARANCE, SAIL_MIN, SAIL_MAX,
  sailTopSpeedKmh, gustSpinRisk,
} from './config.js';
import { GUST_GATES, CORNERS } from './track.js';

// Wren's wind table: the harbour breeze veers on a fixed clock, and the
// log always shows the next shift before it lands, in m/s and seconds,
// so a gust gate never surprises a sail that read the board.
export const WIND_SHIFTS = [
  { at: 0,   ms: 5.4, label: 'morning offshore' },
  { at: 45,  ms: 6.6, label: 'sea breeze building' },
  { at: 95,  ms: 7.4, label: 'lighthouse freshening' },
  { at: 140, ms: 6.2, label: 'fishmarket lull' },
  { at: 185, ms: 8.1, label: 'final-lap squall' },
  { at: 235, ms: 5.9, label: 'evening glass-off' },
];

export function windNow(time) {
  let current = WIND_SHIFTS[0];
  for (const shift of WIND_SHIFTS) if (time >= shift.at) current = shift;
  return current;
}

export function windNext(time) {
  for (const shift of WIND_SHIFTS) {
    if (shift.at > time) return { ...shift, inSecs: Math.round(shift.at - time) };
  }
  return null;
}

// How far along the lap a kart sits, 0..1, the same fraction the gust
// gates and the pier arch are pinned to.
export function lapFrac(race, kart) {
  return ((kart.progress / race.track.length) % 1 + 1) % 1;
}

// Metres of track between a kart and a fixed lap fraction, ahead only.
export function metresAhead(race, kart, frac) {
  const ahead = ((frac - lapFrac(race, kart)) + 1) % 1;
  return Math.round(ahead * race.track.length / 7);
}

export function cornerNameAt(frac) {
  return CORNERS[Math.floor(((frac % 1) + 1) % 1 * CORNERS.length) % CORNERS.length];
}

// Read one rival's next move off the same bend rule their steering uses:
// a sharp bend ahead means a reef is coming, a straight means canvas.
// The log names the move, the corner it happens at, and the exact top
// speed that move leaves them with.
export function rivalIntent(race, kart) {
  const samples = race.track.samples;
  const here = samples[kart.sampleIdx % samples.length];
  const aheadIdx = (kart.sampleIdx + 42) % samples.length;
  let bend = samples[aheadIdx].angle - here.angle;
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;
  const cornering = Math.abs(bend) > 0.34;
  const targetSail = cornering ? 3.2 : 6.4;
  const corner = cornerNameAt(lapFrac(race, kart) + 42 / samples.length);
  if (Math.abs(kart.sail - targetSail) < 0.45) {
    return {
      kart, move: cornering ? 'holding reefed' : 'holding full canvas',
      corner, targetSail, changing: false,
    };
  }
  return {
    kart,
    move: cornering ? `reefs to ${targetSail.toFixed(1)} m²` : `unfurls to ${targetSail.toFixed(1)} m²`,
    corner, targetSail, changing: true,
  };
}

// Price a rival's coming reef against your own canvas: while they sit
// at their cornering sail and you hold yours, this is the closing rate
// in metres per second and the metres it is worth over the corner.
export function reefPrice(race, intent) {
  const you = race.karts[0];
  const theirTop = sailTopSpeedKmh(intent.targetSail);
  const yourTop = sailTopSpeedKmh(you.sail);
  const closeMs = Math.round((yourTop - theirTop) * 0.28 * 10) / 10;
  const cornerSecs = 4.2;
  return {
    theirTop, yourTop, closeMs,
    worthM: Math.max(0, Math.round(closeMs * cornerSecs)),
    cornerSecs,
  };
}

// The arch call: who reaches the pier shortcut next, whether their
// canvas clears its 4.8 m², and what reefing for it costs in km/h.
export function archCall(race) {
  const pierFrac = 0.36;
  const ranked = [...race.karts]
    .map((kart) => ({ kart, metres: metresAhead(race, kart, pierFrac) }))
    .sort((a, b) => a.metres - b.metres);
  const next = ranked[0];
  const clears = next.kart.sail <= ARCH_CLEARANCE;
  return {
    ...next, clears,
    reefCostKmh: clears ? 0
      : sailTopSpeedKmh(next.kart.sail) - sailTopSpeedKmh(ARCH_CLEARANCE),
  };
}

// The gust call: the next gate on the ring, its live wind, and the spin
// risk it holds for the leader's sail against yours, side by side.
export function gustCall(race, gustNowFn) {
  const you = race.karts[0];
  const leader = [...race.karts].sort((a, b) => b.progress - a.progress)[0];
  const gates = GUST_GATES
    .map((gate) => ({ gate, metres: metresAhead(race, you, gate.frac) }))
    .sort((a, b) => a.metres - b.metres);
  const { gate, metres } = gates[0];
  const ms = gustNowFn(race, gate);
  return {
    gate, metres, ms, leader,
    yourRisk: gustSpinRisk(you.sail, ms),
    leaderRisk: gustSpinRisk(leader.sail, ms),
    safeSail: Math.max(SAIL_MIN, Math.min(SAIL_MAX, Math.floor(ms / 1.15 * 10) / 10)),
  };
}

// One log page for the HUD: the leader's telegraphed move priced, the
// arch call, the gust call, and the next wind shift. Every line carries
// its number; Wren does not deal in vibes.
export function logPage(race, gustNowFn) {
  const order = [...race.karts].sort((a, b) => b.progress - a.progress);
  const leader = order.find((k) => !k.you) || order[0];
  const intent = rivalIntent(race, leader);
  const price = reefPrice(race, intent);
  const arch = archCall(race);
  const gust = gustCall(race, gustNowFn);
  const next = windNext(race.time);
  const lines = [
    {
      head: `${leader.name} ${intent.move}`,
      body: `at ${intent.corner} · top ${price.theirTop} km/h · ` +
        (price.closeMs > 0
          ? `you close ${price.closeMs} m/s, worth ≈${price.worthM} m`
          : `your canvas gains nothing — unfurl`),
    },
    {
      head: `ARCH: ${arch.kart.name} in ${arch.metres} m`,
      body: arch.clears
        ? `${arch.kart.sail.toFixed(1)} m² clears the ${ARCH_CLEARANCE} m² arch`
        : `${arch.kart.sail.toFixed(1)} m² clips — reef costs ${arch.reefCostKmh} km/h`,
    },
    {
      head: `GUST GATE ${gust.metres} m · ${gust.ms} m/s`,
      body: `${gust.gate.name.toLowerCase()} · spin you ${gust.yourRisk}% · ` +
        `${gust.leader.name} ${gust.leaderRisk}% · safe ≤${gust.safeSail.toFixed(1)} m²`,
    },
  ];
  if (next) {
    lines.push({
      head: `WIND ${windNow(race.time).ms} → ${next.ms} m/s in ${next.inSecs} s`,
      body: next.label,
    });
  }
  return lines;
}

// The written log itself: race events stamped with the clock, newest
// first, kept short enough to read at speed. Wren writes down spins,
// items, laps and sail changes — the regatta's paper trail.
export function stampLog(race, text) {
  if (!race.log) race.log = [];
  const m = Math.floor(race.time / 60);
  const s = Math.floor(race.time % 60);
  race.log.unshift({ at: `${m}:${String(s).padStart(2, '0')}`, text });
  race.log = race.log.slice(0, 6);
}
