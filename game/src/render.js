// Canvas rendering for Emberlake Angler: dawn-to-dusk sky, layered hills,
// the lake with visible fish under the surface, the dock and angler, line and
// bobber, tension meter, catch log and shop panel. Everything is drawn with
// vector shapes — no image assets, no network.

import { RARITY_COLORS, RARITY_NAMES, UPGRADES, upgradeCost } from './species.js';
import { PHASE, VIEW } from './world.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1); const b = p(c2);
  return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
}
function skyPalette(dayPhase) {
  // dawn -> noon -> dusk
  if (dayPhase < 0.5) {
    const t = dayPhase * 2;
    return { top: mixColor('#2e4a7a', '#5fb2e8', t), low: mixColor('#f6a86b', '#cfeef7', t), sun: mixColor('#ffb347', '#fff3b0', t) };
  }
  const t = (dayPhase - 0.5) * 2;
  return { top: mixColor('#5fb2e8', '#33355e', t), low: mixColor('#cfeef7', '#f28c5a', t), sun: mixColor('#fff3b0', '#ff7b4d', t) };
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(10,26,38,0.82)') {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function text(ctx, value, x, y, size, color = '#fff', align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

/** Draw one fish silhouette/profile at (x,y), facing dir, length in px. */
export function drawFish(ctx, x, y, length, dir, species, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const h = length * 0.36;
  // tail
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-length * 0.42, 0);
  ctx.lineTo(-length * 0.68, -h * 0.85);
  ctx.lineTo(-length * 0.62, 0);
  ctx.lineTo(-length * 0.68, h * 0.85);
  ctx.closePath();
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, species.color);
  grad.addColorStop(1, species.belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-length * 0.48, 0);
  ctx.quadraticCurveTo(-length * 0.1, -h, length * 0.34, -h * 0.42);
  ctx.quadraticCurveTo(length * 0.55, 0, length * 0.34, h * 0.42);
  ctx.quadraticCurveTo(-length * 0.1, h, -length * 0.48, 0);
  ctx.fill();
  // dorsal + pectoral fins
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  ctx.moveTo(-length * 0.12, -h * 0.72);
  ctx.quadraticCurveTo(length * 0.08, -h * 1.25, length * 0.2, -h * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(length * 0.05, h * 0.35);
  ctx.quadraticCurveTo(length * 0.22, h * 0.95, length * 0.3, h * 0.3);
  ctx.closePath();
  ctx.fill();
  // gill + eye + spots for glamorous species
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = Math.max(1.5, length * 0.02);
  ctx.beginPath();
  ctx.arc(length * 0.22, 0, h * 0.62, -1.1, 1.1);
  ctx.stroke();
  if (species.rarity >= 2) {
    ctx.fillStyle = species.fin;
    for (const [sx, sy, sr] of [[-0.25, -0.2, 0.13], [0.02, 0.18, 0.16], [-0.02, -0.42, 0.1]]) {
      ctx.beginPath();
      ctx.arc(length * sx, h * sy, length * sr * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#10202c';
  ctx.beginPath();
  ctx.arc(length * 0.36, -h * 0.18, Math.max(2, length * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(length * 0.375, -h * 0.24, Math.max(1, length * 0.018), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawScenery(ctx, world) {
  const palette = skyPalette(world.dayPhase);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.surfaceY);
  sky.addColorStop(0, palette.top);
  sky.addColorStop(1, palette.low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.lakeRight, VIEW.surfaceY);
  // sun travelling the arc
  const sunX = lerp(120, 820, world.dayPhase);
  const sunY = VIEW.surfaceY - 60 - Math.sin(world.dayPhase * Math.PI) * 300;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255,230,160,0.95)');
  glow.addColorStop(0.25, 'rgba(255,200,110,0.45)');
  glow.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = palette.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  // clouds
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 230 + world.time * (4 + i)) % 1050) - 60;
    const cy = 58 + i * 34;
    for (const [ox, oy, r] of [[0, 0, 30], [34, 6, 24], [-34, 8, 22], [8, -14, 24]]) {
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // hills + pine shore
  ctx.fillStyle = mixColor('#3d6b5e', '#274b57', world.dayPhase);
  ctx.beginPath();
  ctx.moveTo(0, VIEW.surfaceY);
  ctx.quadraticCurveTo(180, 250, 420, 356);
  ctx.quadraticCurveTo(640, 268, VIEW.lakeRight, 372);
  ctx.lineTo(VIEW.lakeRight, VIEW.surfaceY);
  ctx.fill();
  ctx.fillStyle = mixColor('#2c544a', '#1d3a44', world.dayPhase);
  ctx.beginPath();
  ctx.moveTo(0, VIEW.surfaceY);
  ctx.quadraticCurveTo(300, 330, 560, 392);
  ctx.quadraticCurveTo(760, 340, VIEW.lakeRight, 398);
  ctx.lineTo(VIEW.lakeRight, VIEW.surfaceY);
  ctx.fill();
  for (let i = 0; i < 26; i += 1) {
    const tx = 18 + i * 36 + Math.sin(i * 7.3) * 8;
    const ty = VIEW.surfaceY - 14 - Math.abs(Math.sin(i * 2.1)) * 46;
    const th = 44 + (i % 4) * 13;
    ctx.fillStyle = '#173d33';
    ctx.beginPath();
    ctx.moveTo(tx, ty - th);
    ctx.lineTo(tx - 15, ty);
    ctx.lineTo(tx + 15, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tx - 2.5, ty, 5, 12);
  }
  // water body
  const water = ctx.createLinearGradient(0, VIEW.surfaceY, 0, VIEW.height);
  water.addColorStop(0, mixColor('#3f9db8', '#2b6f8e', world.dayPhase));
  water.addColorStop(0.35, '#1d6f8e');
  water.addColorStop(1, '#0d3d5c');
  ctx.fillStyle = water;
  ctx.fillRect(0, VIEW.surfaceY, VIEW.lakeRight, VIEW.height - VIEW.surfaceY);
  // sun glitter + light rays under surface
  ctx.strokeStyle = 'rgba(255,225,160,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 22; i += 1) {
    const gx = sunX + Math.sin(i * 12.9 + world.time * 1.7) * (26 + i * 7);
    const gy = VIEW.surfaceY + 10 + i * 11;
    if (gx < 0 || gx > VIEW.lakeRight) continue;
    ctx.beginPath();
    ctx.moveTo(gx - 16 - i, gy);
    ctx.lineTo(gx + 16 + i, gy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(190,240,255,0.07)';
  for (let i = 0; i < 4; i += 1) {
    const rx = 380 + i * 150 + Math.sin(world.time * 0.4 + i) * 18;
    ctx.beginPath();
    ctx.moveTo(rx, VIEW.surfaceY);
    ctx.lineTo(rx + 54, VIEW.surfaceY);
    ctx.lineTo(rx + 130, VIEW.height);
    ctx.lineTo(rx + 30, VIEW.height);
    ctx.fill();
  }
  // lake bed, rocks, reeds
  ctx.fillStyle = '#0a3049';
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  ctx.quadraticCurveTo(300, 668, 560, 690);
  ctx.quadraticCurveTo(760, 664, VIEW.lakeRight, 692);
  ctx.lineTo(VIEW.lakeRight, VIEW.height);
  ctx.fill();
  ctx.fillStyle = '#33566b';
  for (const [rx, ry, rw] of [[420, 692, 74], [640, 700, 96], [820, 690, 64], [520, 706, 52]]) {
    ctx.beginPath();
    ctx.ellipse(rx, ry, rw / 2, 18, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.strokeStyle = '#2e7d5b';
  ctx.lineWidth = 4;
  for (let i = 0; i < 16; i += 1) {
    const rx = 350 + i * 36 + Math.sin(i * 5.1) * 10;
    const sway = Math.sin(world.time * 1.3 + i) * 9;
    ctx.beginPath();
    ctx.moveTo(rx, VIEW.height - 12);
    ctx.quadraticCurveTo(rx + sway, 620, rx + sway * 1.6, 548 + (i % 3) * 26);
    ctx.stroke();
  }
  // surface wave line
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= VIEW.lakeRight; x += 14) {
    const y = VIEW.surfaceY + Math.sin(x * 0.045 + world.time * 2.4) * 3;
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawDockAndAngler(ctx, world) {
  // dock planks + posts
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(0, VIEW.dockY, 292, 16);
  ctx.fillStyle = '#7d5836';
  for (let x = 4; x < 292; x += 42) ctx.fillRect(x, VIEW.dockY + 2, 36, 12);
  ctx.fillStyle = '#4e3520';
  ctx.fillRect(36, VIEW.dockY + 14, 16, 120);
  ctx.fillRect(238, VIEW.dockY + 14, 16, 132);
  // bucket + tackle box
  ctx.fillStyle = '#c94f38';
  ctx.beginPath();
  ctx.moveTo(96, VIEW.dockY - 34);
  ctx.lineTo(140, VIEW.dockY - 34);
  ctx.lineTo(134, VIEW.dockY);
  ctx.lineTo(102, VIEW.dockY);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a3324';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(118, VIEW.dockY - 34, 22, Math.PI, 0);
  ctx.stroke();
  if (world.catchCount > 0) drawFish(ctx, 118, VIEW.dockY - 40, 52, 1, world.catches[world.catchCount - 1].species);
  ctx.fillStyle = '#2e6f6a';
  roundRect(ctx, 18, VIEW.dockY - 30, 58, 30, 5);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(40, VIEW.dockY - 20, 14, 8);
  // angler: legs, coat, head, hat, arms to rod grip
  const ax = 216; const ay = VIEW.dockY;
  const lean = world.phase === PHASE.REEL ? Math.max(-1, Math.min(1, world.fishRun)) * 7 : Math.sin(world.time * 1.6) * 1.6;
  ctx.strokeStyle = '#33415c';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ax - 4, ay - 62); ctx.lineTo(ax - 16, ay - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax + 8, ay - 62); ctx.lineTo(ax + 22, ay - 4); ctx.stroke();
  ctx.fillStyle = '#e4572e';
  roundRect(ctx, ax - 20 + lean * 0.4, ay - 122, 44, 66, 14);
  ctx.fill();
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(ax - 20 + lean * 0.4, ay - 84, 44, 8);
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(ax + 4 + lean * 0.6, ay - 140, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.ellipse(ax + 4 + lean * 0.6, ay - 154, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  roundRect(ctx, ax - 12 + lean * 0.6, ay - 178, 34, 26, 9);
  ctx.fill();
  ctx.fillStyle = '#10202c';
  ctx.beginPath();
  ctx.arc(ax + 14 + lean * 0.6, ay - 140, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // rod: grip at hands, tip bends with tension / charge
  const grip = { x: ax + 30, y: ay - 96 };
  const bend = world.phase === PHASE.REEL ? world.tension * 46 : world.phase === PHASE.CHARGE ? world.power * 26 : 8;
  const tip = { x: grip.x + 150 - bend * 0.5, y: grip.y - 118 + bend };
  ctx.strokeStyle = '#f0c8a0';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(ax + 16, ay - 104); ctx.lineTo(grip.x, grip.y); ctx.stroke();
  ctx.strokeStyle = '#5b3a22';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(grip.x - 22, grip.y + 16);
  ctx.quadraticCurveTo(grip.x + 78, grip.y - 84, tip.x, tip.y);
  ctx.stroke();
  ctx.fillStyle = '#c0c8d0';
  ctx.beginPath();
  ctx.arc(grip.x + 6, grip.y + 8, 10, 0, Math.PI * 2);
  ctx.fill();
  return tip;
}

function drawLineAndBobber(ctx, world, tip) {
  const bobber = world.bobber;
  const fishing = [PHASE.CAST, PHASE.WAIT, PHASE.BITE, PHASE.REEL].includes(world.phase);
  if (fishing) {
    // In a fight the line ends at the fish's mouth, not the old bobber spot.
    let endX = bobber.x;
    let endY = bobber.y;
    if (world.phase === PHASE.REEL && world.hooked) {
      const leap = Math.abs(world.fishRun) > 0.62;
      endY = leap ? VIEW.surfaceY - 34 - Math.abs(Math.sin(world.time * 6)) * 26 : VIEW.surfaceY + 30;
      endX = bobber.x + (world.fishRun < 0 ? -46 : 46);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    const sag = world.phase === PHASE.REEL ? 6 : 42;
    ctx.quadraticCurveTo((tip.x + endX) / 2, Math.max(tip.y, endY) + sag, endX, endY);
    ctx.stroke();
  }
  if (world.phase === PHASE.AIM || world.phase === PHASE.CHARGE) {
    // aim marker on the water + dotted cast arc preview
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.setLineDash([5, 9]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + world.aimX) / 2, 150, world.aimX, VIEW.surfaceY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(world.aimX, VIEW.surfaceY + 5, 30 + Math.sin(world.time * 5) * 5, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, world.aimX > 700 ? 'deep water · rare fish' : world.aimX > 520 ? 'mid water' : 'shallows · quick bites',
      world.aimX, VIEW.surfaceY + 34, 15, 'rgba(255,255,255,0.92)', 'center', 700);
  }
  if (fishing && world.phase !== PHASE.REEL) {
    const dipY = bobber.y + bobber.dip * 13 + Math.sin(world.time * 3.2) * 2.5;
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath();
    ctx.arc(bobber.x, dipY, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(bobber.x, dipY, 11, 0, Math.PI);
    ctx.fill();
    ctx.strokeStyle = '#33415c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bobber.x, dipY - 11);
    ctx.lineTo(bobber.x, dipY - 24);
    ctx.stroke();
    if (world.phase === PHASE.BITE) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(bobber.x + 30, dipY - 52, 21, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, '!', bobber.x + 30, dipY - 51, 30, '#7a2b12', 'center', 900);
    }
  }
  if (world.phase === PHASE.REEL && world.hooked) {
    const species = world.hooked.species;
    const leap = Math.abs(world.fishRun) > 0.62;
    const fy = leap ? VIEW.surfaceY - 34 - Math.abs(Math.sin(world.time * 6)) * 26 : VIEW.surfaceY + 30;
    drawFish(ctx, bobber.x, fy, 92 + world.hooked.kg * 7, world.fishRun < 0 ? -1 : 1, species);
    text(ctx, `${species.name} · ${world.hooked.kg.toFixed(1)} kg`, bobber.x, fy - 52, 17,
      RARITY_COLORS[species.rarity], 'center', 800);
  }
}

function drawHud(ctx, world) {
  panel(ctx, 16, 14, 884, 58);
  text(ctx, 'EMBERLAKE ANGLER', 34, 36, 21, '#ffd94d', 'left', 900);
  text(ctx, `Day ${world.day}`, 34, 60, 14, '#bfe3f2', 'left', 700);
  const stats = [
    ['CATCHES', `${world.catchCount}`],
    ['BASKET', `${world.basketValue} coins`],
    ['DAY VALUE', `${world.dayValue} / ${world.quota}`],
    ['COINS', `${world.coins}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 300 + i * 152;
    text(ctx, label, x, 32, 12, '#8fc7dd', 'left', 800);
    text(ctx, value, x, 56, 21, '#ffffff', 'left', 900);
  });
  // day progress sun bar
  roundRect(ctx, 300, 66, 560, 5, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fill();
  roundRect(ctx, 300, 66, 560 * world.dayPhase, 5, 3);
  ctx.fillStyle = '#ffb347';
  ctx.fill();

  if (world.phase === PHASE.CHARGE) {
    panel(ctx, 330, 616, 420, 62);
    text(ctx, 'CAST POWER', 354, 638, 14, '#8fc7dd', 'left', 800);
    roundRect(ctx, 354, 652, 372, 16, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    const grad = ctx.createLinearGradient(354, 0, 726, 0);
    grad.addColorStop(0, '#57d977');
    grad.addColorStop(0.65, '#ffd94d');
    grad.addColorStop(1, '#e63b2e');
    roundRect(ctx, 354, 652, 372 * world.power, 16, 8);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  if (world.phase === PHASE.REEL) {
    panel(ctx, 300, 606, 480, 82);
    text(ctx, 'LINE TENSION — release in the red', 324, 628, 15, '#fff', 'left', 800);
    roundRect(ctx, 324, 642, 432, 18, 9);
    ctx.fillStyle = '#57d977';
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(324 + 432 * 0.58, 642, 432 * 0.22, 18);
    ctx.fillStyle = '#e63b2e';
    ctx.fillRect(324 + 432 * 0.8, 642, 432 * 0.2, 18);
    const tx = 324 + 432 * Math.min(1, world.tension);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(tx, 636);
    ctx.lineTo(tx - 9, 622);
    ctx.lineTo(tx + 9, 622);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(tx - 2, 640, 4, 22);
    text(ctx, `distance ${Math.round(world.reelDistance * 28)} m`, 756, 628, 14, '#bfe3f2', 'right', 700);
  }
  if (world.messageTimer > 0 || world.phase === PHASE.AIM) {
    const w = Math.max(340, world.message.length * 9.4);
    panel(ctx, 458 - w / 2, 86, w, 42, world.phase === PHASE.BITE ? 'rgba(122,43,18,0.92)' : 'rgba(10,26,38,0.78)');
    text(ctx, world.message, 458, 108, 18, world.phase === PHASE.BITE ? '#ffd94d' : '#fff', 'center', 800);
  }
}

function drawSidePanel(ctx, world) {
  ctx.fillStyle = '#0b2233';
  ctx.fillRect(VIEW.lakeRight, 0, VIEW.width - VIEW.lakeRight, VIEW.height);
  ctx.fillStyle = '#123650';
  ctx.fillRect(VIEW.lakeRight, 0, 4, VIEW.height);
  const x = VIEW.lakeRight + 22;
  text(ctx, 'CATCH LOG', x, 34, 19, '#ffd94d', 'left', 900);
  text(ctx, `${world.catchCount} caught · ${world.escaped} escaped`, x, 60, 14, '#8fc7dd', 'left', 700);
  const recent = world.catches.slice(-6).reverse();
  if (recent.length === 0) {
    text(ctx, 'No catches yet today.', x, 96, 15, '#bfe3f2');
    text(ctx, 'Long casts reach deep,', x, 120, 14, '#7fa8bc');
    text(ctx, 'rare fish. Dawn and dusk', x, 142, 14, '#7fa8bc');
    text(ctx, 'bring the glamorous ones up.', x, 164, 14, '#7fa8bc');
  }
  recent.forEach((caught, i) => {
    const y = 92 + i * 47;
    panel(ctx, x - 6, y - 20, 326, 42, 'rgba(255,255,255,0.055)');
    drawFish(ctx, x + 30, y + 1, 54, 1, caught.species);
    text(ctx, caught.species.name, x + 68, y - 8, 15.5, RARITY_COLORS[caught.species.rarity], 'left', 800);
    text(ctx, `${RARITY_NAMES[caught.species.rarity]} · ${caught.kg.toFixed(1)} kg${caught.sold ? ' · sold' : ''}`,
      x + 68, y + 12, 12.5, '#9fc4d6', 'left', 600);
    text(ctx, `${caught.value}c`, x + 306, y + 1, 17, '#ffd94d', 'right', 900);
  });

  const shopY = 392;
  text(ctx, 'LAKESIDE SHOP', x, shopY, 19, '#ffd94d', 'left', 900);
  text(ctx, `Today's catch is worth ${world.dayValue} coins`, x, shopY + 26, 14.5, '#bfe3f2', 'left', 700);
  panel(ctx, x - 6, shopY + 42, 326, 46, world.basketValue > 0 ? 'rgba(255,201,77,0.16)' : 'rgba(255,255,255,0.05)');
  text(ctx, `[S] Sell basket`, x + 10, shopY + 65, 16, '#fff', 'left', 800);
  text(ctx, `+${world.basketValue} coins`, x + 306, shopY + 65, 16, '#ffd94d', 'right', 900);
  UPGRADES.forEach((upgrade, i) => {
    const y = shopY + 104 + i * 52;
    const level = world.levels[upgrade.id];
    const cost = level >= 3 ? null : upgradeCost(upgrade, level);
    panel(ctx, x - 6, y - 22, 326, 46, 'rgba(255,255,255,0.055)');
    text(ctx, `[${upgrade.key}] ${upgrade.name} ${'●'.repeat(level)}${'○'.repeat(3 - level)}`, x + 10, y - 9, 15, '#fff', 'left', 800);
    text(ctx, upgrade.blurb, x + 10, y + 12, 12.5, '#9fc4d6', 'left', 600);
    text(ctx, cost === null ? 'MAX' : `${cost}c`, x + 306, y + 1, 16,
      cost !== null && world.coins >= cost ? '#57d977' : '#ffd94d', 'right', 900);
  });
  text(ctx, 'SPACE/click cast·hook·reel   A/D lean rod', x, 692, 12.5, '#7fa8bc', 'left', 700);
}

function drawOverlays(ctx, world, ui) {
  if (world.phase === PHASE.CAUGHT && world.caughtCard) {
    const caught = world.caughtCard;
    panel(ctx, 258, 150, 400, 250, 'rgba(8,30,44,0.94)');
    text(ctx, 'CAUGHT!', 458, 182, 30, '#ffd94d', 'center', 900);
    drawFish(ctx, 458, 256, 196, 1, caught.species);
    text(ctx, caught.species.name, 458, 316, 26, RARITY_COLORS[caught.species.rarity], 'center', 900);
    text(ctx, `${RARITY_NAMES[caught.species.rarity]} · ${caught.kg.toFixed(1)} kg · worth ${caught.value} coins`,
      458, 348, 17, '#fff', 'center', 700);
    text(ctx, `Catch #${world.catchCount} today — press SPACE to cast again`, 458, 378, 14, '#9fc4d6', 'center', 600);
  }
  if (world.phase === PHASE.DAY_END) {
    const met = world.dayValue >= world.quota;
    panel(ctx, 238, 140, 440, 300, 'rgba(8,30,44,0.95)');
    text(ctx, `DAY ${world.day} OVER`, 458, 182, 32, '#ffd94d', 'center', 900);
    const rows = [
      ['Fish caught', `${world.catchCount}`],
      ['Escaped / snapped', `${world.escaped}`],
      ["Day's catch value", `${world.dayValue} coins`],
      ['Quota', `${world.quota} coins`],
      ['Coins in purse', `${world.coins}`],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, 290, 232 + i * 34, 17, '#bfe3f2');
      text(ctx, value, 626, 232 + i * 34, 17, '#fff', 'right', 900);
    });
    text(ctx, met ? 'Quota met! Press SPACE for the next day' : 'Quota missed — press SPACE to retry the day',
      458, 412, 16, met ? '#57d977' : '#ff9d7a', 'center', 800);
  }
  if (ui && ui.help) {
    panel(ctx, 208, 110, 500, 420, 'rgba(8,30,44,0.96)');
    text(ctx, 'HOW TO FISH', 458, 148, 28, '#ffd94d', 'center', 900);
    const lines = [
      'Hold SPACE / mouse: charge the cast, release to throw.',
      'Long casts land in deep water where rare fish live.',
      'Wait for the bobber: nibbles tease, then BITE flashes.',
      'Press SPACE / click inside the bite window to hook.',
      'Hold to reel. Tension climbs while the fish runs —',
      'release in the red or the line snaps. Slack frees it.',
      'A / D leans the rod against the fish\'s run.',
      'Sell the basket [S], buy rod / lure / line [1][2][3].',
      'Meet the daily quota before dusk to advance.',
      'P pause · M mute · H help · R restart day',
    ];
    lines.forEach((line, i) => text(ctx, line, 458, 196 + i * 32, 16.5, '#eaf6fb', 'center', 600));
  }
  if (ui && ui.paused) {
    panel(ctx, 358, 300, 200, 70, 'rgba(8,30,44,0.92)');
    text(ctx, 'PAUSED', 458, 336, 28, '#fff', 'center', 900);
  }
}

/** Draw the whole frame. ui: { help, paused }. */
export function drawGame(ctx, world, ui = {}) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawScenery(ctx, world);
  for (const fish of world.swimmers) {
    drawFish(ctx, fish.x, fish.y + Math.sin(fish.wobble) * 3, 58 * fish.size, fish.dir, fish.species, 0.82);
  }
  for (const ripple of world.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${ripple.alpha})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(ripple.x, ripple.y, ripple.radius, ripple.radius * 0.28, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tip = drawDockAndAngler(ctx, world);
  drawLineAndBobber(ctx, world, tip);
  for (const drop of world.splashes) {
    ctx.fillStyle = 'rgba(220,245,255,0.9)';
    ctx.beginPath();
    ctx.arc(drop.x, drop.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  drawSidePanel(ctx, world);
  drawHud(ctx, world);
  drawOverlays(ctx, world, ui);
}
