# Tailwind Regatta — sail-karts on the harbour ring

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/geeldorus/tailwind-regatta/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/geeldorus/tailwind-regatta/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An entry for the make.fun bounty
[best-kart-racer-game-20261222-1600](https://make.fun/bounty/best-kart-racer-game-20261222-1600):
make the best kart racer game.

Eight sail-karts race three laps of a harbour ring — past the lighthouse,
the fishmarket, the boatyard and the ferry slip. Every kart flies one sail,
and the sail is the whole game: **one state variable, SAIL m², with an exact
numeric tradeoff painted on the canvas itself.** Unfurl with E and the sail
visibly grows: at 6.4 m² you top out at 101 km/h (+18 over bare mast) but
your turn radius stretches to 13.3 m, gust gates grab harder, and the pier
shortcut's arch — clearance 4.8 m² — will clip your mast. Reef with Q for
the hairpin and the arch, unfurl on the straight, and check the forecast
panel first: it prices every option from the live race (top speed, turn
radius, gust spin risk %, arch clearance, metres to the leader) before you
commit.

## The race

- **Grid & laps** — 8 named racers (Mara's Gullwing against Tomas, Priya,
  Old Fen, Suki, Bram, Ines and Capt. Rue), 3 laps, 12 named corners,
  live standings with gaps in metres, minimap of the harbour ring.
- **Items** — drive through ? crates for a Gust Jar (+34 km/h, 2.6 s),
  a Soap Bubble (one hit bounces off), a Pepper Pot (sneeze slick behind
  you) or a Pocket Anchor (leader drags −28% for 3 s). Comeback weighting:
  run sixth or worse and the crate deals you the anchor.
- **Drift** — hold SHIFT through a corner for a boost; hits spin you
  exactly once, bubble permitting.
- **Hazards with numbers** — three gust gates show their wind in m/s and
  your spin risk at your current sail; the pier shortcut saves ≈4.2 s if
  you reef to 4.8 m² or less before the arch.
- **Rivals sail too** — AI racers reef for corners and unfurl on straights,
  same tradeoff, their sail area tagged above every kart and listed live
  in the standings.
- **The Harbourmaster's Log** — Wren in the tower telegraphs each rival's
  next sail move before they make it, priced in metres: who reefs at
  which corner, what their reef costs in km/h, who reaches the pier arch
  next and whether their canvas clears it, the next gust gate's spin
  risk for your sail against the leader's, and the next wind shift in
  m/s and seconds. Spins, items and sail changes are stamped into the
  written log with the race clock.

8 karts × 8 sail steps × 4 items × 6 winds = 1,536 races the generator can
deal. Static files, no network, no build step: serve `game/` with any
static server in a desktop browser. Arrows/WASD drive, Q/E reef and unfurl,
SHIFT drifts, F uses the item, P pauses, M mutes, R restarts.

Hand in with `node main.ts` (Node 22), which copies `game/` and
`screenshots/` to `/output` and writes the dossier.
