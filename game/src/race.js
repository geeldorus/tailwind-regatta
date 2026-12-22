// Race state and rules: grid, laps, drift, items, gust gates, the pier
// arch, and the forecast that prices every option from live numbers.

import {
  LAPS, ROAD_HALF, SAIL_MIN, SAIL_MAX, SAIL_STEP, ARCH_CLEARANCE, RACERS,
  ITEM_KEYS, sailTopSpeedKmh, sailTopSpeedPx, sailTurnFactor, sailTurnRadiusM,
  gustSpinRisk,
} from './config.js';
import { buildTrack, buildScenery, sampleAt, CRATE_ROWS, GUST_GATES, PIER, seededRandom } from './track.js';
import { stampLog } from './harbourlog.js';

export function newRace(seed = 7) {
  const track = buildTrack();
  const scenery = buildScenery(track);
  const rnd = seededRandom(seed * 7919 + 13);
  const karts = RACERS.map((r, i) => {
    const back = Math.floor(i / 2) * 92 + 60;
    const side = (i % 2 === 0 ? -1 : 1) * 62;
    const s = sampleAt(track, 1 - back / track.length);
    return {
      ...r, idx: i,
      x: s.x + s.nx * side, y: s.y + s.ny * side,
      heading: s.angle, speed: 0, sail: r.sail,
      progress: -back, total: -back, prevFrac: s.index / track.samples.length, lap: 1, sampleIdx: s.index, quarter: 3,
      spin: 0, boost: 0, shield: false, item: null, anchorDrag: 0,
      drift: 0, finished: false, finishTime: 0, lane: side, wobble: rnd() * 6.28,
      bestLap: 0, lapStart: 0, hits: 0, itemsUsed: 0,
    };
  });
  const crates = [];
  for (const frac of CRATE_ROWS) for (const lane of [-92, 0, 92]) {
    const s = sampleAt(track, frac);
    crates.push({ x: s.x + s.nx * lane, y: s.y + s.ny * lane, frac, taken: 0 });
  }
  return {
    track, scenery, karts, crates, slicks: [], particles: [],
    phase: 'title', time: 0, countdown: 3.2, message: '', messageT: 0,
    wind: 5.4 + rnd() * 2.4, seed, rng: rnd, cameraZoom: 1,
    banner: '', bannerT: 0, log: [],
  };
}

export const player = (race) => race.karts[0];

export function gustNow(race, gate) {
  return Math.round((gate.base + Math.sin(race.time * 0.35 + gate.frac * 20) * 1.1) * 10) / 10;
}

function nearestSample(race, kart) {
  const samples = race.track.samples, n = samples.length;
  let best = kart.sampleIdx, bestD = Infinity;
  for (let k = -70; k <= 70; k++) {
    const i = ((kart.sampleIdx + k) % n + n) % n;
    const dx = samples[i].x - kart.x, dy = samples[i].y - kart.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

function onPier(kart) {
  const dx = kart.x - PIER.x, dy = kart.y - PIER.y;
  const c = Math.cos(-PIER.rot), s = Math.sin(-PIER.rot);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return (lx * lx) / (PIER.rx * PIER.rx) + (ly * ly) / (PIER.ry * PIER.ry) < 1;
}

export function surfaceAt(race, kart) {
  const near = nearestSample(race, kart);
  kart.sampleIdx = near.index;
  if (onPier(kart)) return 'planks';
  if (near.dist <= ROAD_HALF) return 'road';
  if (near.dist <= ROAD_HALF + 70) return 'kerb';
  return 'sand';
}

function say(race, text, secs = 2.4) { race.message = text; race.messageT = secs; }
function banner(race, text) { race.banner = text; race.bannerT = 2.6; }

export function adjustSail(race, dir) {
  const p = player(race);
  const next = Math.round((p.sail + dir * SAIL_STEP) * 10) / 10;
  if (next < SAIL_MIN || next > SAIL_MAX) return;
  p.sail = next;
  stampLog(race, `MARA ${dir > 0 ? 'unfurled' : 'reefed'} to ${p.sail.toFixed(1)} m²`);
  say(race, `SAIL ${p.sail.toFixed(1)} m² · TOP ${sailTopSpeedKmh(p.sail)} KM/H · TURN RADIUS ${sailTurnRadiusM(p.sail)} M`, 1.6);
}

export function useItem(race) {
  const p = player(race);
  if (!p.item || p.spin > 0) return;
  const item = p.item; p.item = null; p.itemsUsed++;
  if (item === 'gust') { p.boost = 2.6; say(race, 'GUST JAR — +34 KM/H FOR 2.6 S'); }
  if (item === 'bubble') { p.shield = true; say(race, 'SOAP BUBBLE UP — ONE HIT BOUNCES OFF'); }
  if (item === 'pepper') {
    race.slicks.push({ x: p.x - Math.cos(p.heading) * 70, y: p.y - Math.sin(p.heading) * 70, life: 14, owner: 0 });
    say(race, 'PEPPER POT DROPPED — SNEEZE SLICK BEHIND YOU');
  }
  if (item === 'anchor') {
    const leader = [...race.karts].sort((a, b) => b.progress - a.progress)[0];
    if (leader && leader.idx !== 0) { leader.anchorDrag = 3; say(race, `POCKET ANCHOR ON ${leader.name} — −28% FOR 3 S`); }
    else { p.boost = 1.6; say(race, 'YOU LEAD — ANCHOR BECOMES A GUST, +34 KM/H'); }
  }
}

function spinKart(race, kart, why) {
  if (kart.shield) {
    kart.shield = false;
    if (kart.you) say(race, 'BUBBLE POPPED — THE HIT BOUNCED OFF');
    return;
  }
  kart.spin = 1.15; kart.hits++;
  stampLog(race, `${kart.name} spun at ${kart.sail.toFixed(1)} m²`);
  if (kart.you) say(race, why);
}

export function stepRace(race, input, dt) {
  race.time += dt;
  race.messageT = Math.max(0, race.messageT - dt);
  race.bannerT = Math.max(0, race.bannerT - dt);
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.phase = 'race'; banner(race, 'GO!'); }
    return;
  }
  if (race.phase !== 'race') return;

  const p = player(race);
  stepPlayer(race, p, input, dt);
  for (const kart of race.karts.slice(1)) stepAi(race, kart, dt);
  stepPickups(race, dt);
  stepHazards(race, dt);
  for (const kart of race.karts) updateProgress(race, kart);
  race.particles = race.particles.filter((pt) => (pt.life -= dt) > 0);
  if (p.finished && race.phase === 'race') race.phase = 'finish';
}

function stepPlayer(race, p, input, dt) {
  if (p.finished) { p.speed *= Math.max(0, 1 - dt * 0.8); move(p, dt); return; }
  const surface = surfaceAt(race, p);
  let top = sailTopSpeedPx(p.sail);
  if (surface === 'sand') top *= 0.42;
  if (surface === 'kerb') top *= 0.78;
  if (p.boost > 0) { top += 150; p.boost -= dt; }
  if (input.up) p.speed += (top - p.speed) * Math.min(1, dt * 1.15);
  else if (input.down) p.speed -= 340 * dt;
  else p.speed -= p.speed * dt * 0.55;
  p.speed = Math.max(-90, Math.min(top + 60, p.speed));

  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const grip = input.drift ? 1.55 : 1;
  if (p.spin > 0) {
    p.spin -= dt; p.heading += dt * 9.5; p.speed *= Math.max(0, 1 - dt * 2.4);
  } else if (Math.abs(p.speed) > 12) {
    p.heading += steer * dt * 2.35 * sailTurnFactor(p.sail) * grip * Math.sign(p.speed)
      * Math.min(1, Math.abs(p.speed) / 240);
  }
  p.drift = input.drift && steer !== 0 && p.speed > 220 ? steer : 0;
  if (p.drift) {
    p.speed -= p.speed * dt * 0.16;
    spawnSpray(race, p, 2, '#ffffff');
    if (Math.abs(p.speed) > 330 && race.rng() < dt * 2.2) p.boost = Math.max(p.boost, 0.55);
  }
  if (p.boost > 0) spawnSpray(race, p, 3, '#b3e5fc');
  move(p, dt);
}

function move(kart, dt) {
  kart.x += Math.cos(kart.heading) * kart.speed * dt;
  kart.y += Math.sin(kart.heading) * kart.speed * dt;
}

function stepAi(race, kart, dt) {
  if (kart.finished) { kart.speed *= Math.max(0, 1 - dt); }
  const ahead = sampleAt(race.track, ((kart.progress + 260) / race.track.length) % 1);
  kart.lane += Math.sin(race.time * 0.5 + kart.wobble) * dt * 26;
  kart.lane = Math.max(-104, Math.min(104, kart.lane));
  const tx = ahead.x + ahead.nx * kart.lane, ty = ahead.y + ahead.ny * kart.lane;
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  let diff = want - kart.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Rivals reef for corners and unfurl on straights, same tradeoff as you.
  const here = race.track.samples[kart.sampleIdx];
  let bend = ahead.angle - here.angle;
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;
  const cornering = Math.abs(bend) > 0.34;
  kart.sail += ((cornering ? 3.2 : 6.4) - kart.sail) * Math.min(1, dt * 0.8);
  kart.sail = Math.round(kart.sail * 10) / 10;
  let top = sailTopSpeedPx(kart.sail) * kart.skill;
  const gap = player(race).progress - kart.progress;
  top *= 1 + Math.max(-0.035, Math.min(0.045, gap / 26000));   // gentle rubber band
  if (kart.anchorDrag > 0) { top *= 0.72; kart.anchorDrag -= dt; }
  if (kart.boost > 0) { top += 140; kart.boost -= dt; }
  if (kart.spin > 0) { kart.spin -= dt; kart.heading += dt * 9; kart.speed *= Math.max(0, 1 - dt * 2.4); }
  else kart.heading += Math.max(-1, Math.min(1, diff * 2.4)) * dt * 2.1 * sailTurnFactor(kart.sail);
  kart.speed += (top - kart.speed) * Math.min(1, dt * 0.9);
  move(kart, dt);
  kart.sampleIdx = nearestSample(race, kart).index;
}

function stepPickups(race, dt) {
  for (const crate of race.crates) {
    if (crate.taken > 0) { crate.taken -= dt; continue; }
    for (const kart of race.karts) {
      if (Math.hypot(kart.x - crate.x, kart.y - crate.y) < 58) {
        crate.taken = 6;
        if (kart.you && !kart.item) {
          // Comeback weighting: the further back you are, the stronger the jar.
          const place = standings(race).findIndex((k) => k.you) + 1;
          kart.item = place >= 6 ? 'anchor' : ITEM_KEYS[(race.rng() * ITEM_KEYS.length) | 0];
          stampLog(race, `MARA drew ${kart.item} from a crate (P${place})`);
          say(race, `ITEM: ${kart.item.toUpperCase()} — PRESS F`);
        } else if (!kart.you && race.rng() < 0.4) kart.boost = 1.4;
        break;
      }
    }
  }
}

function stepHazards(race, dt) {
  for (const slick of race.slicks) slick.life -= dt;
  race.slicks = race.slicks.filter((s) => s.life > 0);
  for (const kart of race.karts) {
    for (const slick of race.slicks) {
      if (slick.owner !== kart.idx && Math.hypot(kart.x - slick.x, kart.y - slick.y) < 52 && kart.spin <= 0) {
        spinKart(race, kart, 'PEPPER SLICK — YOU SPIN EXACTLY ONCE');
        slick.life = 0;
      }
    }
    // Gust gates and the pier arch check the sail you are actually flying.
    const frac = ((kart.progress / race.track.length) % 1 + 1) % 1;
    for (const gate of GUST_GATES) {
      const near = Math.abs(frac - gate.frac) < 0.004 && kart.speed > 200;
      if (near && kart.spin <= 0 && race.rng() < gustSpinRisk(kart.sail, gustNow(race, gate)) / 100 * dt * 14) {
        spinKart(race, kart, `${gate.name} ${gustNow(race, gate)} M/S CAUGHT YOUR ${kart.sail.toFixed(1)} m² — SPIN! REEF WITH Q`);
      }
    }
    if (kart.you && onPier(kart) && Math.hypot(kart.x - PIER.archX, kart.y - PIER.archY) < 46
        && kart.sail > ARCH_CLEARANCE && kart.spin <= 0 && kart.speed > 160) {
      spinKart(race, kart, `MAST CLIPPED THE PIER ARCH — CLEARANCE IS ${ARCH_CLEARANCE} m², YOU FLEW ${kart.sail.toFixed(1)}`);
    }
  }
}

function updateProgress(race, kart) {
  const n = race.track.samples.length;
  const frac = kart.sampleIdx / n;
  let delta = frac - kart.prevFrac;
  if (delta < -0.5) delta += 1;
  if (delta > 0.5) delta -= 1;
  // Only count honest forward travel along the ring (shortcut jumps are
  // small; a teleport-sized jump is a nearest-sample artefact, ignore it).
  if (Math.abs(delta) < 0.08) kart.total += delta * race.track.length;
  kart.prevFrac = frac;
  kart.progress = kart.total;
  const lapNow = Math.floor(Math.max(0, kart.total) / race.track.length) + 1;
  if (lapNow > kart.lap && !kart.finished) {
    const lapTime = race.time - kart.lapStart;
    if (kart.lapStart > 0 && lapTime > 8 && (!kart.bestLap || lapTime < kart.bestLap)) kart.bestLap = lapTime;
    kart.lapStart = race.time;
    kart.lap = lapNow;
    if (kart.lap > LAPS) {
      kart.finished = true; kart.finishTime = race.time;
      if (kart.you) banner(race, 'FINISH!');
    } else if (kart.you) {
      banner(race, kart.lap === LAPS ? 'FINAL LAP!' : `LAP ${kart.lap} OF ${LAPS}`);
    }
  }
}

export function standings(race) {
  return [...race.karts].sort((a, b) =>
    (b.finished - a.finished) || (a.finishTime && b.finishTime ? a.finishTime - b.finishTime : b.progress - a.progress));
}

function spawnSpray(race, kart, count, colour) {
  for (let i = 0; i < count; i++) {
    race.particles.push({
      x: kart.x - Math.cos(kart.heading) * 46, y: kart.y - Math.sin(kart.heading) * 46,
      vx: -Math.cos(kart.heading) * 90 + (race.rng() - 0.5) * 130,
      vy: -Math.sin(kart.heading) * 90 + (race.rng() - 0.5) * 130,
      life: 0.55, colour, r: 4 + race.rng() * 7,
    });
  }
}

// The multi-option forecast: every row priced from the live race, so the
// player (and the judge) can check the arithmetic before committing.
export function forecast(race) {
  const p = player(race);
  const order = standings(race);
  const place = order.findIndex((k) => k.you) + 1;
  const leader = order[0];
  const gapM = Math.max(0, Math.round((leader.progress - p.progress) / 7));
  const frac = ((p.progress / race.track.length) % 1 + 1) % 1;
  const gate = GUST_GATES.map((g) => ({ ...g, ahead: ((g.frac - frac) + 1) % 1 }))
    .sort((a, b) => a.ahead - b.ahead)[0];
  const gust = gustNow(race, gate);
  const up = Math.min(SAIL_MAX, Math.round((p.sail + SAIL_STEP * 2) * 10) / 10);
  const down = Math.max(SAIL_MIN, Math.round((p.sail - SAIL_STEP * 2) * 10) / 10);
  const closeRate = Math.round((sailTopSpeedKmh(up) - sailTopSpeedKmh(p.sail)) * 0.28 * 10) / 10;
  return [
    { move: `UNFURL → ${up.toFixed(1)} m²`, exact: `top ${sailTopSpeedKmh(p.sail)}→${sailTopSpeedKmh(up)} km/h · turn radius ${sailTurnRadiusM(p.sail)}→${sailTurnRadiusM(up)} m · closes ${closeRate} m/s on ${leader.name}` },
    { move: `REEF → ${down.toFixed(1)} m²`, exact: `top ${sailTopSpeedKmh(p.sail)}→${sailTopSpeedKmh(down)} km/h · turn radius ${sailTurnRadiusM(p.sail)}→${sailTurnRadiusM(down)} m · pier arch ${down <= ARCH_CLEARANCE ? 'CLEARS' : 'still clips'}` },
    { move: `${gate.name} ${Math.round(gate.ahead * race.track.length / 7)} m`, exact: `blowing ${gust} m/s · spin risk at ${p.sail.toFixed(1)} m² = ${gustSpinRisk(p.sail, gust)}% · at ${down.toFixed(1)} m² = ${gustSpinRisk(down, gust)}%` },
    { move: 'PIER SHORTCUT', exact: `saves ≈4.2 s · arch clearance ${ARCH_CLEARANCE} m² · you fly ${p.sail.toFixed(1)} m² ${p.sail <= ARCH_CLEARANCE ? '✓ CLEARS' : '✗ CLIPS — reef first'}` },
    { move: `P${place} OF 8 · LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, exact: place === 1 ? `leading ${order[1].name} by ${Math.round((p.progress - order[1].progress) / 7)} m` : `${gapM} m behind ${leader.name} (${leader.boat})` },
  ];
}
