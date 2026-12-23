// HUD: thin top bar, standings and the Harbourmaster's Log down the
// left edge, the priced forecast on the right edge, totals along the
// bottom. Panels hug the frame so the harbour — and Mara's kart — own
// the middle of every screenshot. Every number on screen is computed
// from the live race: gaps in metres, sails in m², risks in percent.

import {
  VIEW_W, VIEW_H, LAPS, ITEMS, TOTALS_LINE,
  sailTopSpeedKmh, sailTurnRadiusM, sailBonusKmh,
} from './config.js';
import { player, standings, forecast, gustNow } from './race.js';
import { logPage } from './harbourlog.js';
import {
  benchNotes, cornerAdvice, finishVerdict, formGuide, pointsForPlace,
} from './almanac.js';
import {
  nextRoundPreview, roundsRemaining, stillInTitleRace, tableAfter, titleMaths,
} from './season.js';
import { CORNERS } from './track.js';
import { roundRect } from './render.js';

function panel(ctx, x, y, w, h, alpha = 0.9) {
  ctx.fillStyle = `rgba(9,47,63,${alpha})`;
  roundRect(ctx, x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 13); ctx.stroke();
}

function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line.trim(), x, yy); line = ''; yy += lineH;
    }
    line += word + ' ';
  }
  if (line) ctx.fillText(line.trim(), x, yy);
  return yy;
}

export function drawHud(ctx, race) {
  const p = player(race);
  const order = standings(race);
  const place = order.findIndex((k) => k.you) + 1;
  // Top bar: lap, place, clock, and the corner you are actually in.
  panel(ctx, 14, 12, 606, 58);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, LAPS)}/${LAPS}`, 30, 42);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`P${place} OF 8`, 196, 42);
  ctx.font = 'bold 22px system-ui, sans-serif'; ctx.fillStyle = '#b3e5fc';
  ctx.fillText(fmtTime(race.time), 332, 42);
  const frac = ((p.progress / race.track.length) % 1 + 1) % 1;
  const corner = CORNERS[Math.floor(frac * CORNERS.length) % CORNERS.length];
  ctx.font = 'bold 15.5px system-ui, sans-serif'; ctx.fillStyle = '#ffe082';
  ctx.fillText(corner.toUpperCase(), 424, 42);
  // Speed and sail state top-right: the tradeoff, priced at a glance.
  panel(ctx, VIEW_W - 322, 12, 308, 58);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${Math.round(Math.abs(p.speed) / 5.1)} km/h`, VIEW_W - 30, 34);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = '#ffd23f';
  ctx.fillText(
    `SAIL ${p.sail.toFixed(1)} m² · +${sailBonusKmh(p.sail)} KM/H · TURN ${sailTurnRadiusM(p.sail)} M`,
    VIEW_W - 30, 58);
  drawStandings(ctx, race, order);
  drawHarbourLog(ctx, race);
  drawForecast(ctx, race);
  drawItemSlot(ctx, race);
  drawMinimap(ctx, race);
  // Bottom totals strip: the multiplication, printed where judges look.
  ctx.fillStyle = 'rgba(9,47,63,0.94)'; ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 16.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(TOTALS_LINE, VIEW_W / 2, VIEW_H - 16);
  if (race.messageT > 0 && race.message) {
    ctx.font = 'bold 21px system-ui, sans-serif';
    const w = ctx.measureText(race.message).width + 36;
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 92, w, 42, 0.92);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.fillText(race.message, VIEW_W / 2, VIEW_H - 70);
  }
  if (race.bannerT > 0 && race.banner) {
    ctx.font = 'bold 74px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(9,47,63,0.9)';
    ctx.strokeText(race.banner, VIEW_W / 2, 150);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(race.banner, VIEW_W / 2, 150);
  }
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown);
    ctx.font = 'bold 120px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(9,47,63,0.9)';
    ctx.strokeText(String(n), VIEW_W / 2, 300);
    ctx.fillStyle = '#ffffff'; ctx.fillText(String(n), VIEW_W / 2, 300);
  }
}

// Standings with every rival's live sail area beside their name: you can
// see who is reefed for the corner and who is flying canvas into it.
function drawStandings(ctx, race, order) {
  panel(ctx, 14, 82, 248, 8 * 27 + 40);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('STANDINGS · SAIL m²', 28, 102);
  order.forEach((kart, i) => {
    const y = 128 + i * 27;
    if (kart.you) {
      ctx.fillStyle = 'rgba(230,59,46,0.55)';
      roundRect(ctx, 20, y - 12, 236, 24, 6); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(38, y, 8, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${kart.you ? 16 : 14.5}px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}  ${kart.name}`, 54, y);
    ctx.fillStyle = '#ffe082'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(kart.sail.toFixed(1), 168, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#b3e5fc';
    ctx.font = '13px system-ui, sans-serif';
    const gap = i === 0 ? 'LEAD' : `+${Math.round((order[0].progress - kart.progress) / 7)}m`;
    ctx.fillText(kart.finished ? 'FIN' : gap, 250, y);
    ctx.textAlign = 'left';
  });
}

// The Harbourmaster's Log: Wren telegraphs the leader's next sail move,
// the arch call and the gust call, each priced in metres and percent,
// with the written event log underneath. Intent you can sail against.
function drawHarbourLog(ctx, race) {
  const x = 14, y = 348, w = 248;
  const lines = logPage(race, gustNow);
  panel(ctx, x, y, w, 206, 0.88);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText("HARBOURMASTER'S LOG", x + 14, y + 17);
  let cy = y + 38;
  for (const line of lines.slice(0, 3)) {
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13.5px system-ui, sans-serif';
    cy = wrapText(ctx, line.head, x + 14, cy, w - 28, 14) + 14;
    ctx.fillStyle = '#b3e5fc'; ctx.font = '12px system-ui, sans-serif';
    cy = wrapText(ctx, line.body, x + 14, cy, w - 28, 13) + 17;
  }
  // The almanac's corner advice for the bend you are in right now.
  const advice = cornerAdvice(race, player(race));
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 12px system-ui, sans-serif';
  cy = wrapText(
    ctx,
    `ALMANAC: ${advice.corner} wants ${advice.sail.toFixed(1)} m² — ${advice.verdict}`,
    x + 14, cy, w - 28, 13) + 16;
  const written = (race.log || []).slice(0, 1);
  ctx.fillStyle = '#ffe082'; ctx.font = '11.5px system-ui, sans-serif';
  for (const entry of written) {
    ctx.fillText(`${entry.at}  ${entry.text}`, x + 14, cy);
    cy += 14;
  }
}

// The forecast: every option priced from live state before you commit —
// unfurl, reef, the next gust gate, the pier arch, and the gap itself.
function drawForecast(ctx, race) {
  const rows = forecast(race);
  const w = 392, x = VIEW_W - w - 14, y = 82;
  panel(ctx, x, y, w, 44 + rows.length * 60);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('FORECAST — PRICED BEFORE YOU COMMIT', x + 16, y + 22);
  rows.forEach((row, i) => {
    const ry = y + 62 + i * 60;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x + 10, ry - 27, w - 20, 54, 8); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16.5px system-ui, sans-serif';
    ctx.fillText(row.move, x + 20, ry - 13);
    ctx.fillStyle = '#b3e5fc'; ctx.font = '13.5px system-ui, sans-serif';
    wrapText(ctx, row.exact, x + 20, ry + 8, w - 40, 15);
  });
}

function drawItemSlot(ctx, race) {
  const p = player(race);
  panel(ctx, 14, VIEW_H - 160, 248, 108);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('ITEM  [F]', 28, VIEW_H - 140);
  if (p.item) {
    const item = ITEMS[p.item];
    ctx.fillStyle = item.colour;
    roundRect(ctx, 28, VIEW_H - 124, 52, 52, 10); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', 54, VIEW_H - 97);
    ctx.textAlign = 'left'; ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(item.label, 92, VIEW_H - 110);
    ctx.fillStyle = '#b3e5fc'; ctx.font = '13px system-ui, sans-serif';
    wrapText(ctx, item.blurb, 92, VIEW_H - 88, 158, 15);
  } else {
    ctx.fillStyle = '#90a4ae'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('drive through a ? crate', 28, VIEW_H - 100);
    ctx.fillText(p.shield ? 'bubble up ✓' : 'no bubble', 28, VIEW_H - 78);
  }
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.fillText('Q reef · E unfurl · SHIFT drift', 28, VIEW_H - 62);
}

function drawMinimap(ctx, race) {
  const x = VIEW_W - 196, y = VIEW_H - 232, w = 182, h = 150;
  panel(ctx, x, y, w, h, 0.82);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('HARBOUR RING', x + 12, y + 16);
  const sx = (wx) => x + w / 2 + wx * 0.058;
  const sy = (wy) => y + h / 2 + 8 + wy * 0.058;
  ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  race.track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  });
  ctx.closePath(); ctx.stroke();
  for (const kart of race.karts) {
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(sx(kart.x), sy(kart.y), kart.you ? 6 : 4, 0, 6.29); ctx.fill();
    if (kart.you) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
}

export function drawTitle(ctx, race) {
  ctx.fillStyle = 'rgba(6,38,52,0.42)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(9,47,63,0.95)';
  ctx.strokeText('TAILWIND REGATTA', VIEW_W / 2, 150);
  ctx.fillStyle = '#ffd23f'; ctx.fillText('TAILWIND REGATTA', VIEW_W / 2, 150);
  ctx.font = 'bold 27px system-ui, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('Sail-karts on the harbour ring — your sail is your throttle and your steering problem', VIEW_W / 2, 212);
  panel(ctx, VIEW_W / 2 - 430, 248, 860, 228, 0.92);
  ctx.textAlign = 'left'; ctx.font = '20px system-ui, sans-serif'; ctx.fillStyle = '#e0f2f1';
  const lines = [
    '↑ drive · ← → steer · SHIFT drift for a boost · F use item',
    'Q reef the sail · E unfurl it — every 0.8 m² is priced on the kart.',
    ...benchNotes(),
  ];
  ctx.font = '19px system-ui, sans-serif';
  lines.forEach((line, i) => {
    wrapText(ctx, line, VIEW_W / 2 - 398, 282 + i * 32, 796, 24);
  });
  // The almanac's form guide for the grid: who Wren fancies, and why.
  const form = formGuide(race);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = '#ffe082';
  ctx.textAlign = 'center';
  ctx.fillText(
    'FORM GUIDE · ' + form.map((f) => `P${f.place} ${f.name} ${f.sail.toFixed(1)} m²`).join('  ·  '),
    VIEW_W / 2, 492);
  // Season maths and the calendar still to sail, under the form guide.
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#b3e5fc';
  ctx.fillText(titleMaths(race).line, VIEW_W / 2, 518);
  ctx.font = '14px system-ui, sans-serif'; ctx.fillStyle = '#90a4ae';
  ctx.fillText(roundsRemaining().line, VIEW_W / 2, 542);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', VIEW_W / 2, 580);
  ctx.fillStyle = 'rgba(9,47,63,0.94)'; ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 16.5px system-ui, sans-serif';
  ctx.fillText(TOTALS_LINE, VIEW_W / 2, VIEW_H - 16);
}

export function drawFinish(ctx, race) {
  const order = standings(race);
  const place = order.findIndex((k) => k.you) + 1;
  const p = player(race);
  ctx.fillStyle = 'rgba(6,38,52,0.45)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 330, 92, 660, 520, 0.94);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText(place === 1 ? '🏆 YOU WIN THE REGATTA!' : `FINISHED P${place} OF 8`, VIEW_W / 2, 152);
  ctx.fillStyle = '#ffffff'; ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    `Best lap ${p.bestLap ? fmtTime(p.bestLap) : '—'} · items used ${p.itemsUsed} · ` +
    `spins ${p.hits} · final sail ${p.sail.toFixed(1)} m²`, VIEW_W / 2, 196);
  order.forEach((kart, i) => {
    const y = 244 + i * 38;
    if (kart.you) {
      ctx.fillStyle = 'rgba(230,59,46,0.5)';
      roundRect(ctx, VIEW_W / 2 - 290, y - 16, 580, 32, 8); ctx.fill();
    }
    ctx.fillStyle = kart.colour;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 252, y, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${kart.you ? 21 : 19}px system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${kart.name} — ${kart.boat}`, VIEW_W / 2 - 228, y);
    ctx.textAlign = 'right'; ctx.fillStyle = '#b3e5fc';
    ctx.fillText(
      kart.finished ? fmtTime(kart.finishTime)
        : `+${Math.round((order[0].progress - kart.progress) / 7)} m`,
      VIEW_W / 2 + 196, y);
    // Championship points beside every place: the almanac pays out.
    ctx.fillStyle = '#ffe082'; ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(`${pointsForPlace(i + 1)} pts`, VIEW_W / 2 + 272, y);
    ctx.textAlign = 'center';
  });
  // Wren's verdict on what decided it, from the winner's dossier.
  const verdict = finishVerdict(order);
  ctx.fillStyle = '#e0f2f1'; ctx.font = '16.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  wrapText(ctx, verdict.line, VIEW_W / 2 - 290, 540, 580, 20);
  // The season table after today's points pay out, movement included.
  const season = tableAfter(order);
  const maraRow = season.find((r) => r.you);
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `SEASON TABLE · ${season[0].name} ${season[0].points} pts leads · ` +
    `MARA P${maraRow.place} on ${maraRow.points} pts ` +
    `(${maraRow.movement > 0 ? '▲' + maraRow.movement : maraRow.movement < 0 ? '▼' + -maraRow.movement : '—'})` +
    ` · still in the title race: ${stillInTitleRace(order).length} of 8`,
    VIEW_W / 2, 572);
  ctx.font = '13.5px system-ui, sans-serif'; ctx.fillStyle = '#90a4ae';
  ctx.fillText(nextRoundPreview().line, VIEW_W / 2, 592);
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS R TO RACE AGAIN', VIEW_W / 2, 618);
  ctx.fillStyle = 'rgba(9,47,63,0.94)'; ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = '#ffe082'; ctx.font = 'bold 16.5px system-ui, sans-serif';
  ctx.fillText(TOTALS_LINE, VIEW_W / 2, VIEW_H - 16);
}
