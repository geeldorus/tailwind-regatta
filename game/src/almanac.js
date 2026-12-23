// The Harbour Almanac: the paper every sailor in the regatta actually
// reads. Corner notes written by the harbourmaster over twenty seasons,
// a dossier on each rival's sail habits, the championship points table,
// and a form guide computed from the live standings. The forecast tells
// you what the next move costs; the almanac tells you who you are
// sailing against and what the harbour does at each corner, so the
// numbers in the log land on a race you understand.

import { ARCH_CLEARANCE, sailTopSpeedKmh, sailTurnRadiusM } from './config.js';
import { CORNERS } from './track.js';
import { WIND_SHIFTS, windNow, windNext } from './harbourlog.js';

// One note per named corner, in lap order. Each note names the hazard
// or the gift the corner holds and the sail the harbourmaster would
// fly through it, so a first-time racer can reef on knowledge instead
// of on the spin that teaches it.
export const CORNER_NOTES = [
  { corner: 'Start Straight', sail: 6.4, note: 'Full canvas off the grid; the first crate row decides the opening order.' },
  { corner: 'Chandlery Bend', sail: 5.6, note: 'A gentle right past the rope shop; keep canvas up, watch the inside kerb.' },
  { corner: 'Lighthouse Hairpin', sail: 3.2, note: 'The tightest turn on the ring, with a gust gate on its exit. Reef early.' },
  { corner: 'Fishmarket Sweep', sail: 4.8, note: 'Fast left past the stalls; the pier shortcut forks off here under its arch.' },
  { corner: 'Pier Planks', sail: 4.8, note: 'Planks are grippy but narrow, and the arch clears 4.8 m² and not a stitch more.' },
  { corner: 'Customs House Curve', sail: 5.6, note: 'A long loaded curve; drift here and the boost carries you to the boatyard.' },
  { corner: 'Boatyard Esses', sail: 4.0, note: 'Left-right-left between the hulls, second gust gate blowing across the second apex.' },
  { corner: 'Salt Pan Corner', sail: 4.8, note: 'Sand on the outside line slows a wide kart; stay on the road or pay for it.' },
  { corner: 'Ferry Slip', sail: 6.4, note: 'The ferry wake rocks the straight; unfurl and take the free speed.' },
  { corner: 'Net Loft Bend', sail: 4.0, note: 'Blind entry, honest exit. The crate row before it is the comeback row.' },
  { corner: 'Gull Rock Kink', sail: 4.8, note: 'Third gust gate, weakest wind, sharpest kink. Small canvas, big patience.' },
  { corner: 'Harbourmaster Turn', sail: 5.6, note: 'Wren watches from the tower. Unfurl on exit and the finish gantry is yours to chase.' },
];

export function cornerNote(frac) {
  const index = Math.floor(((frac % 1) + 1) % 1 * CORNERS.length) % CORNERS.length;
  return CORNER_NOTES[index];
}

// What the almanac advises for the corner you are in, priced against
// the sail you actually fly: the difference in top speed and turn
// radius between your canvas and the harbourmaster's pick.
export function cornerAdvice(race, kart) {
  const frac = ((kart.progress / race.track.length) % 1 + 1) % 1;
  const note = cornerNote(frac);
  return {
    ...note,
    yourSail: kart.sail,
    speedDeltaKmh: sailTopSpeedKmh(kart.sail) - sailTopSpeedKmh(note.sail),
    radiusDeltaM: Math.round((sailTurnRadiusM(kart.sail) - sailTurnRadiusM(note.sail)) * 10) / 10,
    verdict: kart.sail > note.sail + 0.4
      ? 'over-canvased for this corner'
      : kart.sail < note.sail - 0.4
        ? 'under-canvased — free speed left here'
        : 'sailing the almanac line',
  };
}

// A dossier on every rival: how they sail, where they are weak, and
// the exact habit the Harbourmaster's Log will telegraph. Mara's own
// page is in here too; Wren plays no favourites.
export const DOSSIERS = {
  MARA: {
    style: 'balanced, reads the log',
    strength: 'prices every reef before committing',
    weakness: 'hesitates a beat at the pier arch',
    tell: 'unfurls the moment a straight opens',
  },
  TOMAS: {
    style: 'metronome, never improvises',
    strength: 'identical lap times, pressure without drama',
    weakness: 'reefs on schedule even when the gust has died',
    tell: 'folds to 3.2 m² at the same board every lap',
  },
  PRIYA: {
    style: 'all canvas, all the time',
    strength: 'fastest straight-line kart on the ring',
    weakness: 'flies 7.2 m² into gust gates and pays in spins',
    tell: 'unfurls before the corner has finished',
  },
  'OLD FEN': {
    style: 'small sail, clean lines',
    strength: 'never spins, never clips, always there at the finish',
    weakness: 'gives away 14 km/h on every straight',
    tell: 'holds 4.0 m² from grid to gantry',
  },
  SUKI: {
    style: 'drift artist',
    strength: 'boosts out of corners nobody else boosts from',
    weakness: 'drift line leaves the inside open',
    tell: 'slides wide at the Boatyard Esses, every lap',
  },
  BRAM: {
    style: 'anvil: slow, immovable, unbothered',
    strength: 'bubble discipline, items always saved for the last lap',
    weakness: 'smallest sail in the fleet, 3.2 m² of pure stubbornness',
    tell: 'takes the pier shortcut every single lap',
  },
  INES: {
    style: 'albatross, long wings, longer memory',
    strength: 'remembers every slick and gate from lap one',
    weakness: 'big canvas makes her turn radius a harbour tour',
    tell: 'swings widest at the Lighthouse Hairpin',
  },
  'CAPT. RUE': {
    style: 'widowmaker, sails like the sea owes her money',
    strength: 'fearless through the gust gates',
    weakness: 'the arch has her name carved in it, twice',
    tell: 'never reefs for the pier; sometimes it works',
  },
};

export function dossierFor(kart) {
  return DOSSIERS[kart.name] || {
    style: 'unknown', strength: 'unknown', weakness: 'unknown', tell: 'watch the log',
  };
}

// The championship points table: what each finishing place is worth
// over a season of regattas. The finish screen pays these out so a
// P2 by thirty metres still reads as a result, not a failure.
export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4];

export function pointsForPlace(place) {
  return POINTS_TABLE[place - 1] || 0;
}

export function pointsLine(order) {
  return order.map((kart, i) => ({
    name: kart.name,
    boat: kart.boat,
    place: i + 1,
    points: pointsForPlace(i + 1),
    you: kart.you,
  }));
}

// The form guide: the three karts the almanac fancies from the live
// standings, with the reason in numbers — gap, sail, and whether
// their canvas suits the corner coming up.
export function formGuide(race) {
  const order = [...race.karts].sort((a, b) => b.progress - a.progress);
  return order.slice(0, 3).map((kart, i) => {
    const advice = cornerAdvice(race, kart);
    const gapM = i === 0 ? 0 : Math.round((order[0].progress - kart.progress) / 7);
    return {
      place: i + 1,
      name: kart.name,
      boat: kart.boat,
      sail: kart.sail,
      gapM,
      verdict: advice.verdict,
      corner: advice.corner,
    };
  });
}

// The wind almanac page: every shift on the harbour clock with the
// sail the harbourmaster would fly in it, and which shift the race
// is in now. A gust gate is only a surprise to a kart that did not
// read the table.
export function windAlmanac(time) {
  const now = windNow(time);
  const next = windNext(time);
  return WIND_SHIFTS.map((shift) => ({
    at: shift.at,
    ms: shift.ms,
    label: shift.label,
    advisedSail: advisedSailForWind(shift.ms),
    current: shift.at === now.at,
    next: next ? shift.at === next.at : false,
    inSecs: next && shift.at === next.at ? next.inSecs : null,
  }));
}

// The sail that keeps gust spin risk at zero in a given wind, capped
// to the arch clearance when the pier is the plan: the almanac's one
// rule, derived from the same risk sum the forecast prints.
export function advisedSailForWind(ms, viaPier = false) {
  const safe = Math.floor(ms / 1.15 * 10) / 10;
  const capped = viaPier ? Math.min(safe, ARCH_CLEARANCE) : safe;
  return Math.max(2.4, Math.min(8.0, capped));
}

// The sailmaker's bench note for the title screen: three lines that
// teach the whole game before the grid — the tradeoff, the arch, and
// the log — each with its number attached.
export function benchNotes() {
  return [
    `Every 0.8 m² of sail is +${sailTopSpeedKmh(3.2) - sailTopSpeedKmh(2.4)} km/h ` +
      `and a wider turn: 2.4 m² turns in ${sailTurnRadiusM(2.4)} m, ` +
      `8.0 m² needs ${sailTurnRadiusM(8.0)} m.`,
    `The pier arch clears ${ARCH_CLEARANCE} m². Reef before it or wear it; ` +
      'the shortcut is worth about 4.2 s a lap.',
    'Wren logs every rival reef before it happens. ' +
      'Sail against the telegraph, not against the kart.',
  ];
}

// A one-line almanac verdict for the finish screen: what the result
// was worth in points, and which habit decided it, from the winner's
// dossier.
export function finishVerdict(order) {
  const winner = order[0];
  const you = order.findIndex((k) => k.you) + 1;
  const dossier = dossierFor(winner);
  return {
    winner: winner.name,
    yourPlace: you,
    yourPoints: pointsForPlace(you),
    winnerPoints: pointsForPlace(1),
    decidedBy: dossier.strength,
    line: you === 1
      ? `25 points and the harbour's respect — ${dossier.strength}.`
      : `${winner.name} takes 25 points (${dossier.strength}); ` +
        `your P${you} pays ${pointsForPlace(you)}.`,
  };
}
