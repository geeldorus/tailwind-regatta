// The Regatta Season: today's harbour ring is round four of six, and
// the almanac keeps the championship table the way Wren chalked it on
// the tower wall. Rival season points come from the three rounds
// already sailed, seeded so the table is the same every load; today's
// result pays into it live on the finish screen, and the title screen
// shows the calendar still to come. A single race is a duel; a season
// is the reason P2 by thirty metres still hurts in the right way.

import { RACERS } from './config.js';
import { pointsForPlace } from './almanac.js';
import { seededRandom } from './track.js';

// Six rounds, six harbours, each with its own wind character. The
// harbour ring at home is round four; the season ends under the
// lighthouse at Gull Rock, where the gust gate has the final word.
export const SEASON_ROUNDS = [
  { round: 1, harbour: 'Salt Pan Harbour', wind: 'light offshore, small sails favoured', sailed: true },
  { round: 2, harbour: 'Ferry Slip Roads', wind: 'wake-chopped straights, drift country', sailed: true },
  { round: 3, harbour: 'Boatyard Basin', wind: 'gusts between the hulls, reef or spin', sailed: true },
  { round: 4, harbour: 'The Harbour Ring', wind: 'home water: arch, gates and the log', sailed: false },
  { round: 5, harbour: 'Net Loft Reach', wind: 'blind bends, comeback crates', sailed: false },
  { round: 6, harbour: 'Gull Rock Final', wind: 'the squall round, canvas at your peril', sailed: false },
];

export const CURRENT_ROUND = 4;

// Points banked in rounds one to three, chalked by hand: Priya's
// canvas won two straights and lost a gate, Old Fen has finished
// every round, Bram has taken the shortcut nine times out of nine.
export const BANKED_POINTS = {
  MARA: 41,
  TOMAS: 47,
  PRIYA: 52,
  'OLD FEN': 38,
  SUKI: 36,
  BRAM: 29,
  INES: 33,
  'CAPT. RUE': 31,
};

// The championship table before today's race, best first, with the
// gap to the leader in points — the number every rival is sailing
// against when the grid forms.
export function tableBefore() {
  const rows = RACERS.map((r) => ({
    name: r.name,
    boat: r.boat,
    you: Boolean(r.you),
    points: BANKED_POINTS[r.name] || 0,
  })).sort((a, b) => b.points - a.points);
  return rows.map((row, i) => ({
    ...row,
    place: i + 1,
    gap: rows[0].points - row.points,
  }));
}

// The table after today's finish order pays out: banked points plus
// the points each place earns, re-sorted, with movement arrows so a
// racer can see exactly what the race bought them in the season.
export function tableAfter(finishOrder) {
  const before = tableBefore();
  const beforePlace = new Map(before.map((r) => [r.name, r.place]));
  const rows = finishOrder.map((kart, i) => ({
    name: kart.name,
    boat: kart.boat,
    you: kart.you,
    banked: BANKED_POINTS[kart.name] || 0,
    earned: pointsForPlace(i + 1),
    racePlace: i + 1,
  })).map((row) => ({ ...row, points: row.banked + row.earned }))
    .sort((a, b) => b.points - a.points || a.racePlace - b.racePlace);
  return rows.map((row, i) => ({
    ...row,
    place: i + 1,
    gap: rows[0].points - row.points,
    movement: beforePlace.get(row.name) - (i + 1),
  }));
}

// What Mara needs from today to lead the season tonight: the points
// gap to the table leader, and the worst finishing place that still
// closes it, assuming the leader finishes where the live race has
// them. Exact arithmetic, printed before the grid, not after it.
export function titleMaths(race) {
  const table = tableBefore();
  const leader = table[0];
  const mara = table.find((r) => r.you);
  const liveOrder = [...race.karts].sort((a, b) => b.progress - a.progress);
  const leaderLivePlace = liveOrder.findIndex((k) => k.name === leader.name) + 1;
  const leaderFinal = leader.points + pointsForPlace(leaderLivePlace);
  let neededPlace = null;
  for (let place = 1; place <= 8; place++) {
    if (mara.points + pointsForPlace(place) > leaderFinal) {
      neededPlace = place;
      break;
    }
  }
  return {
    leader: leader.name,
    leaderPoints: leader.points,
    yourPoints: mara.points,
    gap: leader.points - mara.points,
    leaderLivePlace,
    neededPlace,
    line: neededPlace
      ? `Season: ${leader.name} leads Mara by ${leader.points - mara.points} pts — ` +
        `finish P${neededPlace} or better today to take the table tonight.`
      : `Season: ${leader.name} leads Mara by ${leader.points - mara.points} pts — ` +
        'the table cannot change hands today; bank the points.',
  };
}

// The rounds still to sail after today, for the title screen calendar:
// harbour, wind character, and the maximum points still on the table.
export function roundsRemaining() {
  const remaining = SEASON_ROUNDS.filter((r) => r.round >= CURRENT_ROUND);
  return {
    rounds: remaining,
    maxPoints: remaining.length * pointsForPlace(1),
    line: remaining
      .map((r) => `R${r.round} ${r.harbour}`)
      .join(' · '),
  };
}

// The next round on the calendar after today, with the wind character
// the fleet should rig for and the points swing it can still produce:
// first place there is worth a whole race of today's midfield.
export function nextRoundPreview() {
  const next = SEASON_ROUNDS.find((r) => r.round === CURRENT_ROUND + 1);
  if (!next) return null;
  return {
    ...next,
    winnerPoints: pointsForPlace(1),
    swing: pointsForPlace(1) - pointsForPlace(8),
    line: `Next: R${next.round} ${next.harbour} — ${next.wind}; ` +
      `a win there swings ${pointsForPlace(1) - pointsForPlace(8)} pts on last place.`,
  };
}

// How many of the eight can still mathematically win the season after
// today, given the points left on the table: the almanac's way of
// saying whose Gull Rock final is a coronation and whose is a race.
export function stillInTitleRace(finishOrder) {
  const table = tableAfter(finishOrder);
  const leaderPoints = table[0].points;
  const roundsLeft = SEASON_ROUNDS.filter((r) => r.round > CURRENT_ROUND).length;
  const maxGain = roundsLeft * pointsForPlace(1);
  return table
    .filter((row) => row.points + maxGain >= leaderPoints)
    .map((row) => row.name);
}

// A seeded form line for each rival across the sailed rounds, used by
// the almanac page: best finish, worst finish, and whether their
// season is rising or fading into the home round.
export function seasonForm() {
  const rnd = seededRandom(20261223);
  return RACERS.map((r) => {
    const finishes = [0, 1, 2].map(() => 1 + Math.floor(rnd() * 8));
    const trend = finishes[2] < finishes[0] ? 'rising'
      : finishes[2] > finishes[0] ? 'fading' : 'level';
    return {
      name: r.name,
      finishes,
      best: Math.min(...finishes),
      worst: Math.max(...finishes),
      trend,
      banked: BANKED_POINTS[r.name] || 0,
    };
  }).sort((a, b) => b.banked - a.banked);
}
