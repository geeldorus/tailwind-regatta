// Rendering: a bright harbour at regatta noon. Water, a land ring, the
// road ribbon with red-white kerbs, houses, boats, crowd, bunting, the
// pier shortcut and its arch — and sail-karts big enough to read at a
// glance, the player's largest, with its sail number painted on the canvas.

import { VIEW_W, VIEW_H, ROAD_HALF, ARCH_CLEARANCE } from './config.js';
import { PIER, GUST_GATES, sampleAt } from './track.js';
import { player, gustNow } from './race.js';

export function drawScene(ctx, race) {
  const p = player(race);
  const zoom = race.cameraZoom || 1;
  const camX = p.x + Math.cos(p.heading) * 90;
  const camY = p.y + Math.sin(p.heading) * 90;
  ctx.save();
  ctx.fillStyle = '#37b6d9';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2 + 46);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawWater(ctx, race, camX, camY, zoom);
  drawLand(ctx, race);
  drawPier(ctx, race);
  drawRoad(ctx, race);
  drawStartLine(ctx, race);
  drawGustGates(ctx, race);
  drawScenery(ctx, race);
  drawCrates(ctx, race);
  for (const slick of race.slicks) drawSlick(ctx, slick);
  const order = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of order) drawKart(ctx, race, kart);
  drawParticles(ctx, race);
  drawGantry(ctx, race);
  ctx.restore();
}

function visible(race, x, y, pad = 260) {
  const p = player(race);
  return Math.abs(x - p.x) < 1150 + pad && Math.abs(y - p.y) < 800 + pad;
}

function drawWater(ctx, race, camX, camY, zoom) {
  const grad = ctx.createRadialGradient(0, 0, 200, 0, 0, 1900);
  grad.addColorStop(0, '#4fc3e8'); grad.addColorStop(1, '#1d8fb8');
  ctx.fillStyle = grad;
  ctx.fillRect(camX - VIEW_W / zoom, camY - VIEW_H / zoom, VIEW_W * 2 / zoom, VIEW_H * 2 / zoom);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 733) % 3400) - 1700, y = ((i * 389) % 2600) - 1300;
    if (!visible(race, x, y)) continue;
    const w = 34 + (i % 5) * 12, bob = Math.sin(race.time * 1.6 + i) * 4;
    ctx.beginPath(); ctx.moveTo(x, y + bob); ctx.quadraticCurveTo(x + w / 2, y - 9 + bob, x + w, y + bob); ctx.stroke();
  }
}

function ringPath(ctx, race, offset) {
  const samples = race.track.samples;
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i += 4) {
    const s = samples[i % samples.length];
    const x = s.x + s.nx * offset, y = s.y + s.ny * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawLand(ctx, race) {
  // Sand rim, then grass, both as fat ribbons under the road.
  for (const [offset, colour] of [[ROAD_HALF + 190, '#f2d492'], [ROAD_HALF + 130, '#7ec850']]) {
    ctx.strokeStyle = colour; ctx.lineWidth = offset * 2; ctx.lineJoin = 'round';
    ctx.beginPath();
    const samples = race.track.samples;
    for (let i = 0; i <= samples.length; i += 4) {
      const s = samples[i % samples.length];
      if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y);
    }
    ctx.closePath(); ctx.stroke();
  }
  // Inner bay stays water; sprinkle grass tufts on the ring.
  ctx.fillStyle = 'rgba(46,125,50,0.5)';
  for (let i = 0; i < race.track.samples.length; i += 9) {
    const s = race.track.samples[i];
    const side = i % 18 === 0 ? 1 : -1;
    const x = s.x + s.nx * side * (ROAD_HALF + 60), y = s.y + s.ny * side * (ROAD_HALF + 60);
    if (visible(race, x, y, 60)) { ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.29); ctx.fill(); }
  }
}

function drawRoad(ctx, race) {
  const samples = race.track.samples;
  const ribbon = (offset, width, colour) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= samples.length; i += 3) {
      const s = samples[i % samples.length];
      const x = s.x + s.nx * offset, y = s.y + s.ny * offset;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
  };
  ribbon(0, ROAD_HALF * 2 + 26, '#ffffff');
  ribbon(0, ROAD_HALF * 2, '#546e7a');
  ribbon(0, ROAD_HALF * 2 - 34, '#607d8b');
  // Red-white kerb blocks.
  for (let i = 0; i < samples.length; i += 6) {
    const s = samples[i];
    if (!visible(race, s.x, s.y, 80)) continue;
    ctx.fillStyle = (i / 6) % 2 ? '#e53935' : '#ffffff';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(s.x + s.nx * side * (ROAD_HALF + 4), s.y + s.ny * side * (ROAD_HALF + 4));
      ctx.rotate(s.angle); ctx.fillRect(-26, -9, 52, 18); ctx.restore();
    }
  }
  // Centre dashes.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < samples.length; i += 10) {
    const s = samples[i];
    if (!visible(race, s.x, s.y, 60)) continue;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    ctx.fillRect(-22, -4, 44, 8); ctx.restore();
  }
}

function drawStartLine(ctx, race) {
  const s = sampleAt(race.track, 0);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#212121' : '#ffffff';
    ctx.fillRect(-26 + r * 13, -ROAD_HALF + c * (ROAD_HALF * 2 / 12), 13, ROAD_HALF * 2 / 12);
  }
  ctx.restore();
}

function drawPier(ctx, race) {
  ctx.save(); ctx.translate(PIER.x, PIER.y); ctx.rotate(PIER.rot);
  ctx.fillStyle = '#a1887f';
  ctx.beginPath(); ctx.ellipse(0, 0, PIER.rx, PIER.ry, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(93,64,55,0.55)'; ctx.lineWidth = 4;
  for (let x = -PIER.rx; x <= PIER.rx; x += 42) {
    ctx.beginPath(); ctx.moveTo(x, -PIER.ry * 0.92); ctx.lineTo(x, PIER.ry * 0.92); ctx.stroke();
  }
  ctx.fillStyle = '#6d4c41';
  for (const px of [-PIER.rx + 30, PIER.rx - 30]) for (const py of [-PIER.ry + 24, PIER.ry - 24]) {
    ctx.beginPath(); ctx.arc(px, py, 13, 0, 6.29); ctx.fill();
  }
  ctx.restore();
  // The arch itself, with its clearance painted where you must decide.
  ctx.save(); ctx.translate(PIER.archX, PIER.archY);
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-120, 66); ctx.quadraticCurveTo(0, -118, 120, 66); ctx.stroke();
  ctx.fillStyle = '#fff8e1'; ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 3;
  roundRect(ctx, -118, -128, 236, 40, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b71c1c'; ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(`PIER ARCH · CLEARANCE ${ARCH_CLEARANCE} m²`, 0, -107);
  ctx.restore();
}

function drawGustGates(ctx, race) {
  for (const gate of GUST_GATES) {
    const s = sampleAt(race.track, gate.frac);
    if (!visible(race, s.x, s.y)) continue;
    const gust = gustNow(race, gate);
    for (const side of [-1, 1]) {
      const x = s.x + s.nx * side * (ROAD_HALF + 26), y = s.y + s.ny * side * (ROAD_HALF + 26);
      ctx.fillStyle = '#37474f'; ctx.fillRect(x - 5, y - 74, 10, 74);
      // Windsock, streaming harder the faster the gust blows.
      const flap = Math.sin(race.time * 9 + gate.frac * 40) * 6;
      ctx.fillStyle = '#fb8c00';
      ctx.beginPath();
      ctx.moveTo(x, y - 74); ctx.lineTo(x + 34 + gust * 5, y - 64 + flap); ctx.lineTo(x, y - 52);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(x + 12, y - 70); ctx.lineTo(x + 24, y - 66 + flap * 0.6); ctx.lineTo(x + 12, y - 58); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(s.x, s.y - ROAD_HALF - 58);
    ctx.fillStyle = 'rgba(13,59,76,0.88)'; roundRect(ctx, -128, -19, 256, 38, 9); ctx.fill();
    ctx.fillStyle = '#ffe082'; ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${gate.name} · ${gust} m/s`, 0, 1);
    ctx.restore();
  }
}

function drawScenery(ctx, race) {
  const { houses, trees, boats, crowd, buoys } = race.scenery;
  for (const boat of boats) {
    if (!visible(race, boat.x, boat.y)) continue;
    ctx.save(); ctx.translate(boat.x, boat.y + Math.sin(race.time * 1.3 + boat.phase) * 4); ctx.rotate(boat.rot);
    ctx.fillStyle = ['#ef5350', '#42a5f5', '#ffee58', '#ab47bc'][(boat.hue * 4) | 0];
    ctx.beginPath(); ctx.moveTo(-44, 0); ctx.quadraticCurveTo(0, 26, 48, 0); ctx.quadraticCurveTo(0, -14, -44, 0); ctx.fill();
    ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -62); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(2, -60); ctx.lineTo(38, -6); ctx.lineTo(2, -6); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  for (const buoy of buoys) {
    if (!visible(race, buoy.x, buoy.y, 60)) continue;
    ctx.fillStyle = '#e53935';
    ctx.beginPath(); ctx.arc(buoy.x, buoy.y + Math.sin(race.time * 2 + buoy.phase) * 3, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(buoy.x - 11, buoy.y - 3, 22, 6);
  }
  for (const house of houses) {
    if (!visible(race, house.x, house.y)) continue;
    ctx.save(); ctx.translate(house.x, house.y); ctx.rotate(house.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-house.w / 2 + 7, -house.h / 2 + 9, house.w, house.h);
    ctx.fillStyle = house.wall; ctx.fillRect(-house.w / 2, -house.h / 2, house.w, house.h);
    ctx.fillStyle = house.roof;
    ctx.beginPath(); ctx.moveTo(-house.w / 2 - 7, -house.h / 2); ctx.lineTo(0, -house.h / 2 - 30);
    ctx.lineTo(house.w / 2 + 7, -house.h / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e342e'; ctx.fillRect(-9, house.h / 2 - 30, 18, 30);
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(-house.w / 2 + 12, -8, 15, 15); ctx.fillRect(house.w / 2 - 27, -8, 15, 15);
    ctx.restore();
  }
  for (const tree of trees) {
    if (!visible(race, tree.x, tree.y, 80)) continue;
    ctx.fillStyle = '#6d4c41'; ctx.fillRect(tree.x - 5, tree.y, 10, 22);
    ctx.fillStyle = tree.tone > 0.5 ? '#2e9e5b' : '#43a047';
    ctx.beginPath(); ctx.arc(tree.x, tree.y - 8, tree.r, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(tree.x - tree.r * 0.32, tree.y - 8 - tree.r * 0.32, tree.r * 0.55, 0, 6.29); ctx.fill();
  }
  for (const fan of crowd) {
    if (!visible(race, fan.x, fan.y, 60)) continue;
    const jump = Math.abs(Math.sin(race.time * 4.4 + fan.phase)) * 7;
    ctx.fillStyle = ['#ef5350', '#42a5f5', '#ffee58', '#66bb6a', '#ab47bc', '#ffa726'][(fan.tone * 6) | 0];
    ctx.beginPath(); ctx.arc(fan.x, fan.y - jump, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffccbc';
    ctx.beginPath(); ctx.arc(fan.x, fan.y - 15 - jump, 6.5, 0, 6.29); ctx.fill();
  }
  drawLighthouse(ctx, race);
}

function drawLighthouse(ctx, race) {
  const s = sampleAt(race.track, 0.205);
  const x = s.x + s.nx * 330, y = s.y + s.ny * 330;
  if (!visible(race, x, y, 420)) return;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(10, 12, 52, 18, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e53935';
    const w = 46 - i * 5;
    ctx.fillRect(-w / 2, -i * 44 - 44, w, 44);
  }
  ctx.fillStyle = '#263238'; ctx.fillRect(-17, -252, 34, 30);
  ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(0, -237, 11, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#37474f';
  ctx.beginPath(); ctx.moveTo(-24, -252); ctx.lineTo(0, -284); ctx.lineTo(24, -252); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCrates(ctx, race) {
  for (const crate of race.crates) {
    if (crate.taken > 0 || !visible(race, crate.x, crate.y, 80)) continue;
    const bob = Math.sin(race.time * 3.2 + crate.x * 0.01) * 4;
    ctx.save(); ctx.translate(crate.x, crate.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 26 - bob, 30, 9, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#29b6f6'; roundRect(ctx, -27, -27, 54, 54, 11); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; roundRect(ctx, -27, -27, 54, 54, 11); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawSlick(ctx, slick) {
  ctx.save(); ctx.translate(slick.x, slick.y);
  ctx.fillStyle = 'rgba(183,28,28,0.75)';
  ctx.beginPath(); ctx.ellipse(0, 0, 44, 26, 0.4, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffcdd2'; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('PEPPER', 0, 5);
  ctx.restore();
}

export function drawKart(ctx, race, kart) {
  const scale = kart.you ? 1.22 : 0.92;
  ctx.save(); ctx.translate(kart.x, kart.y); ctx.scale(scale, scale);
  // Name tag floats above the sail so rivals read before they hit you.
  ctx.fillStyle = kart.you ? '#b71c1c' : 'rgba(13,59,76,0.85)';
  ctx.font = `bold ${kart.you ? 19 : 16}px system-ui, sans-serif`;
  const label = kart.you ? `YOU · ${kart.name} · ${kart.boat.toUpperCase()}` : `${kart.name} · ${kart.sail.toFixed(1)} m²`;
  const w = ctx.measureText(label).width + 20;
  const tagY = -(86 + kart.sail * 15); roundRect(ctx, -w / 2, tagY, w, 28, 8); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, tagY + 15);
  ctx.rotate(kart.heading);
  if (kart.shield) {
    ctx.strokeStyle = 'rgba(186,104,200,0.85)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, -30, 92, 0, 6.29); ctx.stroke();
    ctx.fillStyle = 'rgba(225,190,231,0.20)';
    ctx.beginPath(); ctx.arc(0, -30, 92, 0, 6.29); ctx.fill();
  }
  // Shadow and wake.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 34, 74, 24, 0, 0, 6.29); ctx.fill();
  if (kart.speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const off of [-24, 0, 24]) {
      ctx.beginPath(); ctx.moveTo(-70, off); ctx.lineTo(-70 - (kart.speed - 240) * 0.32, off * 1.7); ctx.stroke();
    }
  }
  if (kart.boost > 0) {
    ctx.fillStyle = '#29b6f6';
    ctx.beginPath(); ctx.moveTo(-66, -16); ctx.lineTo(-128 - Math.sin(race.time * 30) * 16, 0); ctx.lineTo(-66, 16); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e1f5fe';
    ctx.beginPath(); ctx.moveTo(-66, -8); ctx.lineTo(-102, 0); ctx.lineTo(-66, 8); ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#212121';
  for (const [wx, wy] of [[42, -40], [42, 40], [-44, -42], [-44, 42]]) {
    ctx.save(); ctx.translate(wx, wy); roundRect(ctx, -17, -11, 34, 22, 8); ctx.fill();
    ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#212121'; ctx.restore();
  }
  // Hull body with a painted stripe and number roundel.
  ctx.fillStyle = kart.colour;
  ctx.beginPath();
  ctx.moveTo(78, 0); ctx.quadraticCurveTo(66, -38, 18, -42); ctx.lineTo(-52, -40);
  ctx.quadraticCurveTo(-76, -34, -76, 0); ctx.quadraticCurveTo(-76, 34, -52, 40);
  ctx.lineTo(18, 42); ctx.quadraticCurveTo(66, 38, 78, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.moveTo(78, 0); ctx.quadraticCurveTo(60, -20, 24, -22); ctx.lineTo(24, 22);
  ctx.quadraticCurveTo(60, 20, 78, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(46, 0, 17, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#263238'; ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.idx + 1), 46, 1);
  // Driver: helmet, visor, scarf streaming with speed.
  ctx.fillStyle = '#37474f'; ctx.beginPath(); ctx.arc(-8, 0, 21, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.trim; ctx.beginPath(); ctx.arc(-8, 0, 18, Math.PI * 0.55, Math.PI * 1.75); ctx.fill();
  ctx.fillStyle = '#ffccbc'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#263238'; ctx.fillRect(2, -9, 13, 7);
  ctx.strokeStyle = kart.colour; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, 6);
  ctx.quadraticCurveTo(-44, 14 + Math.sin(race.time * 11 + kart.idx) * 7, -66, 8 + Math.sin(race.time * 13) * 9);
  ctx.stroke();
  // Mast and sail: the canvas GROWS with the number — the twist, visible.
  const sailH = 62 + kart.sail * 15;              // 2.4 m² → 98 px, 8.0 → 182 px
  const sailW = 44 + kart.sail * 11;
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(14, -sailH); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(14, -6); ctx.lineTo(14 - sailW, -6); ctx.stroke();
  const belly = Math.sin(race.time * 5 + kart.idx * 2) * 6 + kart.sail * 2.2;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(14, -sailH);
  ctx.quadraticCurveTo(14 - sailW * 0.55, -sailH * 0.55, 14 - sailW, -8);
  ctx.lineTo(14, -8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = kart.colour; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = kart.colour;
  ctx.beginPath();
  ctx.moveTo(14, -sailH * 0.62);
  ctx.quadraticCurveTo(14 - sailW * 0.42 - belly * 0.3, -sailH * 0.4, 14 - sailW * 0.72, -8);
  ctx.lineTo(14, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#263238'; ctx.font = `bold ${kart.you ? 25 : 21}px system-ui, sans-serif`;
  ctx.fillText(kart.sail.toFixed(1), 14 - sailW * 0.30, -sailH * 0.46);
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.fillStyle = '#546e7a';
  ctx.fillText('m² SAIL', 14 - sailW * 0.30, -sailH * 0.46 + 20);
  if (kart.spin > 0) {
    ctx.fillStyle = '#fdd835'; ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('✦ ✦ ✦', 0, -sailH - 24);
  }
  if (kart.anchorDrag > 0) {
    ctx.fillStyle = '#ffb300'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('⚓ −28%', -52, 58);
  }
  ctx.restore();
}

function drawParticles(ctx, race) {
  for (const pt of race.particles) {
    pt.x += pt.vx * 0.016; pt.y += pt.vy * 0.016;
    ctx.globalAlpha = Math.max(0, pt.life * 1.6);
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGantry(ctx, race) {
  const s = sampleAt(race.track, 0);
  if (!visible(race, s.x, s.y, 500)) return;
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = '#37474f';
  ctx.fillRect(-12, -ROAD_HALF - 44, 24, 52); ctx.fillRect(-12, ROAD_HALF - 8, 24, 52);
  ctx.fillStyle = '#b71c1c'; roundRect(ctx, -34, -ROAD_HALF - 30, 68, ROAD_HALF * 2 + 60, 12); ctx.fill();
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TAILWIND REGATTA · FINISH', 0, 0);
  ctx.restore();
  // Bunting strings off the gantry.
  const colours = ['#ef5350', '#ffee58', '#42a5f5', '#66bb6a', '#ab47bc'];
  for (let i = 0; i < 14; i++) {
    const y = -ROAD_HALF - 20 + i * ((ROAD_HALF * 2 + 40) / 13);
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath(); ctx.moveTo(38, y); ctx.lineTo(38, y + 22); ctx.lineTo(62, y + 11); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
