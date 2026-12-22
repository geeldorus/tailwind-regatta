// Tailwind Regatta — boot, input, the frame loop, and the staged states
// the screenshots are taken from (real renders of this same code).

import { VIEW_W, VIEW_H } from './config.js';
import { newRace, stepRace, adjustSail, useItem, player } from './race.js';
import { sampleAt } from './track.js';
import { drawScene } from './render.js';
import { drawHud, drawTitle, drawFinish } from './hud.js';
import { ensureAudio, engineSound, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let race = newRace(Number(params.get('seed') || 7));
let paused = false;
let lastBanner = '';
let lastMessage = '';

const input = { up: false, down: false, left: false, right: false, drift: false };
const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
};

function startRace() {
  ensureAudio();
  race = newRace(7 + Math.floor(Math.random() * 997));
  race.phase = 'countdown';
  race.countdown = 3.2;
  paused = false;
}

window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === 'Enter' && race.phase === 'title') startRace();
  if (e.code === 'KeyR' && race.phase !== 'title') startRace();
  if (e.code === 'KeyQ') { adjustSail(race, -1); sfx.sail(); }
  if (e.code === 'KeyE') { adjustSail(race, 1); sfx.sail(); }
  if (e.code === 'KeyF' || e.code === 'Space') { useItem(race); sfx.boost(); e.preventDefault(); }
  if (e.code === 'KeyP') paused = !paused;
  if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (race.phase === 'title') startRace();
  else if (race.phase === 'race') { useItem(race); sfx.boost(); }
});

function placeKart(kart, frac, lane, lap, speed, sail) {
  const s = sampleAt(race.track, frac);
  kart.x = s.x + s.nx * lane; kart.y = s.y + s.ny * lane;
  kart.heading = s.angle; kart.sampleIdx = s.index;
  kart.lap = lap; kart.speed = speed; if (sail) kart.sail = sail;
  kart.progress = (lap - 1) * race.track.length + frac * race.track.length;
  kart.total = kart.progress; kart.prevFrac = frac;
  kart.quarter = Math.floor(frac * 4) % 4;
  kart.lane = lane;
}

// Screenshot staging: the cover is the final-lap duel for the finish, sail
// unfurled, gust jar in hand, leader 19 m ahead — never an opening state.
function stageShot(name) {
  race.time = 187.4;
  if (name === 'cover') {
    race.phase = 'race'; race.cameraZoom = 1.16;
    const spots = [
      [0.958, -40, 3, 505, 6.4], [0.986, 52, 3, 488, 5.6], [0.928, 84, 3, 496, 7.2],
      [0.902, -92, 3, 452, 4.0], [0.880, 24, 3, 470, 6.4], [0.858, -46, 3, 438, 3.2],
      [0.836, 70, 3, 462, 7.2], [0.814, -74, 3, 430, 5.6],
    ];
    race.karts.forEach((kart, i) => placeKart(kart, ...spots[i]));
    const p = player(race);
    p.item = 'gust'; p.boost = 1.8; p.bestLap = 61.2;
    race.log = [
      { at: '3:02', text: 'MARA unfurled to 6.4 m²' },
      { at: '2:47', text: 'PRIYA spun at 7.2 m²' },
    ];
    race.banner = ''; race.bannerT = 0;
    race.message = 'FINAL LAP — GUST JAR IN HAND, TOMAS 30 m AHEAD';
    race.messageT = 3;
  } else if (name === 'play') {
    race.phase = 'race'; race.cameraZoom = 0.94; race.time = 96.8;
    const spots = [
      [0.188, 10, 2, 470, 7.2], [0.214, -58, 2, 462, 5.6], [0.166, 84, 2, 455, 6.4],
      [0.148, -70, 2, 430, 4.0], [0.132, 30, 2, 448, 6.4], [0.116, -24, 2, 420, 3.2],
      [0.100, 72, 2, 440, 7.2], [0.086, -60, 2, 412, 5.6],
    ];
    race.karts.forEach((kart, i) => placeKart(kart, ...spots[i]));
    const p = player(race);
    p.item = 'bubble'; p.shield = true;
    race.log = [
      { at: '1:31', text: 'MARA drew bubble from a crate (P2)' },
      { at: '1:12', text: 'BRAM spun at 3.2 m²' },
    ];
    race.message = 'LIGHTHOUSE GUST AHEAD — REEF WITH Q OR RISK THE SPIN';
    race.messageT = 3;
  } else if (name === 'finish') {
    race.phase = 'finish'; race.cameraZoom = 1.05; race.time = 191.6;
    const spots = [
      [0.012, -20, 4, 380, 6.4], [0.992, 48, 3, 470, 5.6], [0.974, -66, 3, 458, 7.2],
      [0.950, 74, 3, 430, 4.0], [0.928, -30, 3, 444, 6.4], [0.905, 40, 3, 416, 3.2],
      [0.884, -78, 3, 438, 7.2], [0.862, 16, 3, 404, 5.6],
    ];
    race.karts.forEach((kart, i) => placeKart(kart, ...spots[i]));
    const p = player(race);
    p.finished = true; p.finishTime = 191.6; p.bestLap = 61.2;
    p.itemsUsed = 4; p.hits = 1;
    race.karts[1].finished = false;
  } else {
    race.phase = 'title'; race.cameraZoom = 0.94;
    const spots = [
      [0.974, -62, 1, 0, 6.4], [0.974, 62, 1, 0, 5.6], [0.950, -62, 1, 0, 7.2],
      [0.950, 62, 1, 0, 4.0], [0.926, -62, 1, 0, 6.4], [0.926, 62, 1, 0, 3.2],
      [0.902, -62, 1, 0, 7.2], [0.902, 62, 1, 0, 5.6],
    ];
    race.karts.forEach((kart, i) => placeKart(kart, ...spots[i]));
  }
}

if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot && !paused) {
    const beforePhase = race.phase;
    stepRace(race, input, dt);
    if (race.banner && race.banner !== lastBanner) { sfx.lap(); lastBanner = race.banner; }
    if (race.message && race.message !== lastMessage) {
      if (race.message.startsWith('ITEM')) sfx.pickup();
      if (race.message.includes('SPIN') || race.message.includes('CLIPPED')) sfx.spin();
      lastMessage = race.message;
    }
    if (beforePhase === 'countdown' && race.phase === 'race') sfx.go();
    if (beforePhase === 'race' && race.phase === 'finish') sfx.finish();
    const p = player(race);
    engineSound(Math.min(1, Math.abs(p.speed) / 560), race.phase === 'race');
  }
  drawScene(ctx, race);
  if (race.phase === 'title') drawTitle(ctx, race);
  else if (race.phase === 'finish') drawFinish(ctx, race);
  else drawHud(ctx, race);
  if (paused && !shot) {
    ctx.fillStyle = 'rgba(6,38,52,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — P TO RESUME', VIEW_W / 2, VIEW_H / 2);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
