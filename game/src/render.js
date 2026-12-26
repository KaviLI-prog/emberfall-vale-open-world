// Emberfall Vale — renderer. Draws the whole open world with Canvas 2D
// primitives only (no images, no network), so the same code renders in a
// desktop browser and in the headless screenshot tool.

import { WORLD, LANDMARKS, ROADS, HOUSES, TREES, ROCKS, FLOWERS, GRASS, CACTI, LAMPS, COINS, HERBS, BERRIES } from './world.js';
import { objective, nearestInteraction } from './state.js';
import { QUESTS } from './world.js';

const INK = '#2b2118';
const PAPER = 'rgba(250,243,225,0.94)';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function poly(ctx, pts, fill, stroke, lineWidth) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth || 2; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill, alpha) {
  ctx.save();
  if (alpha !== undefined) ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
}

function circle(ctx, x, y, r, fill, alpha) { ellipse(ctx, x, y, r, r, fill, alpha); }

function line(ctx, x1, y1, x2, y2, color, width, dash) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '700', font = 'Georgia, serif') {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function shadow(ctx, x, y, rx, ry) { ellipse(ctx, x, y, rx, ry, 'rgba(43,33,24,0.22)'); }

// ---------- terrain ----------
function drawTerrain(ctx, view) {
  // Base meadow with a soft vertical wash.
  const g = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  g.addColorStop(0, '#8fbf6a'); g.addColorStop(0.45, '#79b45c'); g.addColorStop(1, '#6aa653');
  ctx.fillStyle = g;
  ctx.fillRect(view.x0 - 80, view.y0 - 80, view.x1 - view.x0 + 160, view.y1 - view.y0 + 160);

  // Biome blobs (big soft ellipses, layered).
  const blob = (x, y, rx, ry, color, alpha = 1) => ellipse(ctx, x, y, rx, ry, color, alpha);
  blob(2700, 700, 1050, 620, '#4e7d46');            // Pinewatch forest floor
  blob(2700, 700, 820, 470, '#598a4e');
  blob(3050, 2280, 820, 520, '#e6c47c');           // Sunscar desert
  blob(3050, 2280, 620, 380, '#eccd8a');
  blob(1800, 120, 2100, 330, '#eef3f2');           // snowfield
  blob(1800, 60, 2100, 260, '#f7faf8');
  blob(520, 520, 700, 520, '#84b95f');             // Halloway hills
  blob(1250, 1500, 620, 460, '#82ba60', 0.55);     // village green
  blob(1500, 1850, 520, 360, '#8abb5e', 0.5);      // market meadow

  // Patchwork fields near the village and windmill.
  const fields = [
    [880, 1180, 300, 190, '#d9b84e'], [950, 1420, 260, 170, '#a9c65a'],
    [1560, 1240, 300, 200, '#c9a84c'], [1620, 1520, 240, 170, '#93bd57'],
    [560, 860, 300, 200, '#d9b84e'], [620, 1120, 250, 170, '#a9c65a'],
  ];
  for (const [x, y, w, h, c] of fields) {
    if (x + w < view.x0 || x > view.x1 || y + h < view.y0 || y > view.y1) continue;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = c;
    rr(ctx, x, y, w, h, 26); ctx.fill();
    ctx.globalAlpha = 0.25; ctx.strokeStyle = '#7a5c22'; ctx.lineWidth = 3;
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + 14, y + (h / 6) * i); ctx.lineTo(x + w - 14, y + (h / 6) * i); ctx.stroke(); }
    ctx.restore();
  }

  // Sea (west) and Lake Miren, with shore, gradient and wave sparkle.
  const sea = ctx.createLinearGradient(0, 1400, 520, 2600);
  sea.addColorStop(0, '#3d8fb5'); sea.addColorStop(1, '#256d94');
  poly(ctx, [[-80, 1420], [300, 1500], [380, 1850], [340, 2250], [460, 2680], [-80, 2680]], sea);
  poly(ctx, [[300, 1500], [380, 1850], [340, 2250], [460, 2680], [520, 2680], [420, 2240], [450, 1840], [380, 1490]], '#eed9a4');
  const lake = ctx.createRadialGradient(2650, 1650, 60, 2650, 1650, 560);
  lake.addColorStop(0, '#57b6cf'); lake.addColorStop(0.75, '#3793b8'); lake.addColorStop(1, '#2b7ba3');
  ellipse(ctx, 2650, 1650, 545, 355, '#eed9a4');
  ellipse(ctx, 2650, 1650, 520, 330, lake);
  // River from the lake to the southern edge.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(2500, 1920);
  ctx.quadraticCurveTo(2250, 2200, 2320, 2680);
  ctx.strokeStyle = '#3793b8'; ctx.lineWidth = 74; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 10; ctx.stroke();
  ctx.restore();

  // Waves.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const wx = 30 + ((i * 173) % 300), wy = 1560 + ((i * 211) % 980);
    if (wx < view.x0 - 60 || wx > view.x1 + 60 || wy < view.y0 - 60 || wy > view.y1 + 60) continue;
    ctx.beginPath(); ctx.arc(wx, wy, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399, r = 60 + ((i * 97) % 400);
    const wx = 2650 + Math.cos(a) * r, wy = 1650 + Math.sin(a) * r * 0.6;
    if (wx < view.x0 - 60 || wx > view.x1 + 60 || wy < view.y0 - 60 || wy > view.y1 + 60) continue;
    ctx.beginPath(); ctx.arc(wx, wy, 15, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  ctx.restore();

  // Mountains along the north, dunes in the desert.
  for (let i = 0; i < 9; i++) {
    const mx = 240 + i * 400, mh = 210 + (i % 3) * 60;
    if (mx < view.x0 - 320 || mx > view.x1 + 320 || view.y0 > 420) continue;
    poly(ctx, [[mx - 230, 330], [mx, 330 - mh], [mx + 230, 330]], '#8d9aa8');
    poly(ctx, [[mx - 230, 330], [mx, 330 - mh], [mx + 40, 330]], '#7b8a99');
    poly(ctx, [[mx - 62, 330 - mh + 74], [mx, 330 - mh], [mx + 62, 330 - mh + 74], [mx + 24, 330 - mh + 52], [mx, 330 - mh + 80], [mx - 26, 330 - mh + 50]], '#ffffff');
  }
  ctx.save();
  ctx.strokeStyle = 'rgba(184,140,70,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const dx = 2480 + ((i * 269) % 980), dy = 1960 + ((i * 181) % 560);
    if (dx < view.x0 - 90 || dx > view.x1 + 90 || dy < view.y0 - 60 || dy > view.y1 + 60) continue;
    ctx.beginPath(); ctx.arc(dx, dy, 58, Math.PI * 1.08, Math.PI * 1.72); ctx.stroke();
  }
  ctx.restore();
}

function drawRoads(ctx, state) {
  for (const road of ROADS) {
    ctx.save();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(road[0][0], road[0][1]);
    for (let i = 1; i < road.length; i++) ctx.lineTo(road[i][0], road[i][1]);
    ctx.strokeStyle = '#c8a468'; ctx.lineWidth = 54; ctx.stroke();
    ctx.strokeStyle = '#dec08a'; ctx.lineWidth = 42; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,225,0.75)'; ctx.lineWidth = 4; ctx.setLineDash([26, 30]); ctx.stroke();
    ctx.restore();
  }
  // Gold quest route from the player to the objective.
  const obj = objective(state);
  if (obj && state.mode === 'play') {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(state.player.x, state.player.y - 8);
    const mx = (state.player.x + obj.x) / 2, my = Math.min(state.player.y, obj.y) - 90;
    ctx.quadraticCurveTo(mx, my, obj.x, obj.y - 14);
    ctx.strokeStyle = 'rgba(255,196,64,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.setLineDash([4, 18]); ctx.lineDashOffset = -state.t * 46;
    ctx.stroke();
    ctx.restore();
    const bob = Math.sin(state.t * 3.2) * 8;
    poly(ctx, [[obj.x, obj.y - 78 + bob], [obj.x - 17, obj.y - 112 + bob], [obj.x + 17, obj.y - 112 + bob]], '#ffc440', INK, 2.5);
    circle(ctx, obj.x, obj.y - 126 + bob, 17, '#ffc440');
    text(ctx, '!', obj.x, obj.y - 125 + bob, 24, INK, 'center', '900', 'Arial, sans-serif');
  }
}

// ---------- props ----------
function drawTree(ctx, tr) {
  const { x, y, s } = tr;
  shadow(ctx, x + 10 * s, y + 8 * s, 34 * s, 12 * s);
  ctx.fillStyle = '#6d4a2f';
  ctx.fillRect(x - 5 * s, y - 18 * s, 10 * s, 24 * s);
  if (tr.kind === 'pine') {
    const greens = ['#2f6b3e', '#35784a', '#3f8754'];
    for (let i = 0; i < 3; i++) {
      const w = (52 - i * 13) * s, top = y - (86 - i * 26) * s, base = y - (26 - i * 4) * s;
      poly(ctx, [[x - w, base], [x, top], [x + w, base]], greens[i]);
    }
    circle(ctx, x, y - 88 * s, 4.5 * s, '#e8f3e2', 0.85);
  } else {
    const greens = ['#4d8f3f', '#5da34a', '#6fb457'];
    circle(ctx, x - 24 * s, y - 42 * s, 30 * s, greens[0]);
    circle(ctx, x + 24 * s, y - 42 * s, 30 * s, greens[0]);
    circle(ctx, x, y - 66 * s, 38 * s, greens[1]);
    circle(ctx, x - 13 * s, y - 76 * s, 20 * s, greens[2]);
    circle(ctx, x + 16 * s, y - 58 * s, 6 * s, '#e4572e', 0.9);
    circle(ctx, x - 22 * s, y - 48 * s, 5 * s, '#e4572e', 0.9);
  }
}

function drawHouse(ctx, h, state) {
  shadow(ctx, h.x + h.w / 2 + 12, h.y + h.h + 8, h.w * 0.58, 16);
  ctx.fillStyle = h.wall;
  rr(ctx, h.x, h.y + 26, h.w, h.h - 26, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.35)'; ctx.lineWidth = 2.5; ctx.stroke();
  // Timber beams.
  ctx.save();
  ctx.strokeStyle = 'rgba(109,74,47,0.55)'; ctx.lineWidth = 5;
  for (const fx of [0.08, 0.5, 0.92]) line(ctx, h.x + h.w * fx, h.y + 34, h.x + h.w * fx, h.y + h.h - 6, 'rgba(109,74,47,0.55)', 5);
  ctx.restore();
  // Roof with ridge shading and chimney smoke.
  poly(ctx, [[h.x - 14, h.y + 40], [h.x + h.w / 2, h.y - 38], [h.x + h.w + 14, h.y + 40]], h.roof, 'rgba(43,33,24,0.4)', 2.5);
  poly(ctx, [[h.x + h.w / 2, h.y - 38], [h.x + h.w + 14, h.y + 40], [h.x + h.w / 2, h.y + 40]], 'rgba(0,0,0,0.14)');
  ctx.fillStyle = '#8a7360';
  ctx.fillRect(h.x + h.w * 0.72, h.y - 34, 20, 36);
  for (let i = 0; i < 3; i++) {
    const ph = (state.t * 0.35 + i / 3) % 1;
    circle(ctx, h.x + h.w * 0.72 + 10 + ph * 26, h.y - 44 - ph * 52, 7 + ph * 13, 'rgba(255,255,255,0.75)', 0.55 * (1 - ph));
  }
  // Door and lit windows.
  ctx.fillStyle = '#6d4a2f';
  rr(ctx, h.x + h.w / 2 - 16, h.y + h.h - 52, 32, 52, 12); ctx.fill();
  circle(ctx, h.x + h.w / 2 + 8, h.y + h.h - 26, 3.5, '#f2c14e');
  const dusk = state.dayPhase > 0.6 || state.dayPhase < 0.12;
  for (const fx of [0.2, 0.8]) {
    ctx.fillStyle = dusk ? '#ffd97a' : '#bfe0ea';
    rr(ctx, h.x + h.w * fx - 15, h.y + 52, 30, 32, 5); ctx.fill();
    ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 3; ctx.stroke();
    line(ctx, h.x + h.w * fx, h.y + 52, h.x + h.w * fx, h.y + 84, '#6d4a2f', 2.5);
  }
  // Sign.
  text(ctx, h.name, h.x + h.w / 2, h.y + h.h + 20, 17, 'rgba(43,33,24,0.75)', 'center', '700');
}

function drawLighthouse(ctx, state) {
  const x = 250, y = 1780;
  shadow(ctx, x + 16, y + 96, 86, 18);
  ellipse(ctx, x, y + 92, 96, 30, '#9aa5a8');
  ellipse(ctx, x, y + 84, 78, 24, '#b7c0c2');
  for (let i = 0; i < 5; i++) {
    const wTop = 34 - i * 2.4, wBot = 38 - i * 2.4, yy = y + 84 - (i + 1) * 52;
    poly(ctx, [[x - wBot, yy + 52], [x - wTop, yy], [x + wTop, yy], [x + wBot, yy + 52]], i % 2 ? '#f4ead2' : '#c74b3a');
  }
  ctx.fillStyle = '#33404f';
  rr(ctx, x - 30, y - 208, 60, 34, 6); ctx.fill();
  const lit = state.dayPhase > 0.55 || state.dayPhase < 0.15;
  circle(ctx, x, y - 191, 15, lit ? '#ffe9a8' : '#cfe6ef');
  poly(ctx, [[x - 38, y - 208], [x, y - 252], [x + 38, y - 208]], '#33404f');
  if (lit) {
    const a = state.t * 0.5;
    for (const dir of [0, Math.PI]) {
      const bx = x + Math.cos(a + dir) * 560, by = y - 191 + Math.sin(a + dir) * 150;
      poly(ctx, [[x, y - 191], [bx, by - 66], [bx, by + 66]], 'rgba(255,233,168,0.20)');
    }
    circle(ctx, x, y - 191, 44, 'rgba(255,233,168,0.35)');
  }
  ctx.fillStyle = '#5e3a26';
  rr(ctx, x - 14, y + 34, 28, 50, 10); ctx.fill();
}

function drawWindmill(ctx, state) {
  const x = 820, y = 620;
  shadow(ctx, x + 18, y + 104, 92, 18);
  poly(ctx, [[x - 58, y + 104], [x - 34, y - 120], [x + 34, y - 120], [x + 58, y + 104]], '#f0e3c4', 'rgba(43,33,24,0.35)', 2.5);
  poly(ctx, [[x - 46, y - 118], [x, y - 178], [x + 46, y - 118]], '#a03d3d');
  ctx.fillStyle = '#6d4a2f';
  rr(ctx, x - 16, y + 52, 32, 52, 12); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  rr(ctx, x - 13, y - 78, 26, 30, 5); ctx.fill();
  const a = state.t * 0.55;
  for (let i = 0; i < 4; i++) {
    const ang = a + (i * Math.PI) / 2;
    const tipX = x + Math.cos(ang) * 138, tipY = y - 128 + Math.sin(ang) * 138;
    const sideX = x + Math.cos(ang + 0.32) * 128, sideY = y - 128 + Math.sin(ang + 0.32) * 128;
    poly(ctx, [[x, y - 128], [tipX, tipY], [sideX, sideY]], 'rgba(250,243,225,0.92)', 'rgba(109,74,47,0.7)', 2);
    line(ctx, x, y - 128, tipX, tipY, '#6d4a2f', 5);
  }
  circle(ctx, x, y - 128, 13, '#6d4a2f');
}

function drawCastle(ctx, state) {
  const x = 1850, y = 640;
  shadow(ctx, x + 24, y + 128, 250, 30);
  ellipse(ctx, x, y + 118, 268, 52, '#8fae62');
  // Curtain wall.
  ctx.fillStyle = '#b9b3a4';
  rr(ctx, x - 210, y - 30, 420, 150, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  ctx.strokeStyle = 'rgba(90,84,70,0.4)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 5; i++) line(ctx, x - 200, y + 2 + i * 28, x + 200, y + 2 + i * 28, 'rgba(90,84,70,0.4)', 2.5);
  ctx.restore();
  for (let i = 0; i < 10; i++) { ctx.fillStyle = '#a89f8d'; ctx.fillRect(x - 206 + i * 43, y - 56, 26, 28); }
  // Towers.
  for (const tx of [x - 210, x + 210]) {
    ctx.fillStyle = '#c4bda9';
    rr(ctx, tx - 52, y - 170, 104, 290, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(43,33,24,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    poly(ctx, [[tx - 66, y - 166], [tx, y - 262], [tx + 66, y - 166]], '#7a4a8c', 'rgba(43,33,24,0.4)', 2.5);
    const wave = Math.sin(state.t * 4 + tx) * 6;
    poly(ctx, [[tx, y - 262], [tx + 54, y - 248 + wave], [tx, y - 232]], '#e4572e');
    ctx.fillStyle = state.dayPhase > 0.6 ? '#ffd97a' : '#33404f';
    rr(ctx, tx - 11, y - 120, 22, 36, 10); ctx.fill();
    rr(ctx, tx - 11, y - 40, 22, 36, 10); ctx.fill();
  }
  // Keep and gate.
  ctx.fillStyle = '#cbc3ae';
  rr(ctx, x - 92, y - 190, 184, 200, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  poly(ctx, [[x - 108, y - 186], [x, y - 292], [x + 108, y - 186]], '#5d3a75', 'rgba(43,33,24,0.4)', 2.5);
  const wave = Math.sin(state.t * 4) * 7;
  poly(ctx, [[x, y - 292], [x + 66, y - 276 + wave], [x, y - 258]], '#ffc440');
  ctx.fillStyle = '#4a3826';
  rr(ctx, x - 42, y + 34, 84, 86, 36); ctx.fill();
  ctx.save();
  ctx.strokeStyle = 'rgba(242,193,78,0.8)'; ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) line(ctx, x + i * 17, y + 44, x + i * 17, y + 116, 'rgba(242,193,78,0.8)', 3);
  ctx.restore();
  circle(ctx, x, y - 120, 26, state.dayPhase > 0.6 ? '#ffd97a' : '#bfe0ea');
  ctx.strokeStyle = '#6d4a2f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y - 120, 26, 0, Math.PI * 2); ctx.stroke();
  // Beacon brazier on the north terrace.
  const bx = x, by = y - 80;
  poly(ctx, [[bx - 30, by + 34], [bx + 30, by + 34], [bx + 16, by + 58], [bx - 16, by + 58]], '#5e4a36');
  if (state.beaconLit) {
    const fl = 1 + Math.sin(state.t * 9) * 0.16;
    poly(ctx, [[bx - 24, by + 36], [bx, by - 66 * fl], [bx + 24, by + 36]], 'rgba(255,140,50,0.9)');
    poly(ctx, [[bx - 13, by + 36], [bx, by - 34 * fl], [bx + 13, by + 36]], '#ffd97a');
    circle(ctx, bx, by - 6, 74, 'rgba(255,170,70,0.30)');
  } else {
    ellipse(ctx, bx, by + 30, 26, 9, '#3a3230');
  }
}

function drawObservatory(ctx, state) {
  const x = 3150, y = 430;
  shadow(ctx, x + 20, y + 108, 150, 24);
  ctx.fillStyle = '#dfe6ea';
  rr(ctx, x - 104, y - 40, 208, 148, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.35)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y - 40, 104, Math.PI, 0);
  ctx.fillStyle = '#7d93a8'; ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.4)'; ctx.lineWidth = 3; ctx.stroke();
  // Dome slit and telescope.
  poly(ctx, [[x + 6, y - 144], [x + 44, y - 138], [x + 30, y - 42], [x + 2, y - 42]], '#33404f');
  ctx.save();
  ctx.translate(x + 22, y - 96); ctx.rotate(-0.62);
  ctx.fillStyle = '#c98a2d'; rr(ctx, -8, -15, 128, 30, 12); ctx.fill();
  ctx.fillStyle = '#8c5f1d'; rr(ctx, 96, -19, 30, 38, 8); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5e3a26';
  rr(ctx, x - 20, y + 50, 40, 58, 14); ctx.fill();
  for (const fx of [-64, 64]) {
    ctx.fillStyle = '#ffd97a';
    rr(ctx, x + fx - 14, y + 16, 28, 34, 6); ctx.fill();
  }
  // Dawn Bell tower beside it.
  const bx = x - 168, by = y + 40;
  ctx.fillStyle = '#b9b3a4';
  rr(ctx, bx - 34, by - 120, 68, 190, 8); ctx.fill();
  poly(ctx, [[bx - 48, by - 116], [bx, by - 176], [bx + 48, by - 116]], '#33406e');
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(bx - 24, by - 58);
  ctx.quadraticCurveTo(bx - 24, by - 104, bx, by - 104);
  ctx.quadraticCurveTo(bx + 24, by - 104, bx + 24, by - 58);
  ctx.closePath(); ctx.fill();
  circle(ctx, bx, by - 50, 8, '#c98a2d');
}

function drawRuin(ctx) {
  const x = 3050, y = 2250;
  shadow(ctx, x + 20, y + 96, 190, 26);
  ellipse(ctx, x, y + 84, 205, 44, '#dcb96e');
  for (const [cx, hgt, broken] of [[-150, 190, 0], [-78, 250, 0], [0, 150, 1], [78, 250, 0], [150, 185, 0]]) {
    ctx.fillStyle = '#e4d3a8';
    rr(ctx, x + cx - 24, y + 84 - hgt, 48, hgt, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(120,90,40,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = '#d3ba82';
    ctx.fillRect(x + cx - 30, y + 84 - hgt, 60, 18);
    if (!broken) ctx.fillRect(x + cx - 30, y + 66, 60, 18);
  }
  ctx.fillStyle = '#e4d3a8';
  rr(ctx, x - 186, y - 196, 372, 34, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,40,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
  poly(ctx, [[x - 120, y - 196], [x, y - 268], [x + 120, y - 196]], '#d3ba82');
  circle(ctx, x, y - 218, 20, '#c98a2d');
  // Fallen column drums.
  for (const [dx, dy] of [[-210, 96], [196, 104], [60, 122]]) {
    ellipse(ctx, x + dx, y + dy, 34, 20, '#e4d3a8');
    ellipse(ctx, x + dx, y + dy, 20, 11, '#cbb27c');
  }
}

function drawMarket(ctx, state) {
  const stalls = [
    [1400, 1700, '#c74b3a'], [1520, 1680, '#2e6f8e'], [1640, 1700, '#c98a2d'],
    [1460, 1830, '#3f7d6b'], [1580, 1840, '#7a4a8c'],
  ];
  for (const [x, y, c] of stalls) {
    shadow(ctx, x + 8, y + 58, 72, 14);
    ctx.fillStyle = '#8a5a36';
    rr(ctx, x - 58, y + 6, 116, 48, 6); ctx.fill();
    for (let i = 0; i < 5; i++) {
      poly(ctx, [[x - 70 + i * 28, y + 12], [x - 56 + i * 28, y - 44], [x - 42 + i * 28, y + 12]], i % 2 ? '#f7ead0' : c);
    }
    const goods = ['#e4572e', '#f2c14e', '#9be15d', '#e86a92', '#57b6cf'];
    for (let i = 0; i < 5; i++) circle(ctx, x - 40 + i * 20, y + 26, 9, goods[i]);
    line(ctx, x - 62, y + 12, x - 62, y + 58, '#6d4a2f', 6);
    line(ctx, x + 62, y + 12, x + 62, y + 58, '#6d4a2f', 6);
  }
  // Bunting.
  ctx.save();
  ctx.strokeStyle = 'rgba(43,33,24,0.55)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(1330, 1620); ctx.quadraticCurveTo(1520, 1700, 1710, 1620); ctx.stroke();
  ctx.restore();
  const cols = ['#e4572e', '#f2c14e', '#3f7d6b', '#2e6f8e', '#e86a92'];
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const bx = 1330 + 380 * t, by = 1620 + Math.sin(t * Math.PI) * 62;
    poly(ctx, [[bx - 13, by], [bx + 13, by], [bx, by + 30]], cols[i % 5]);
  }
}

function drawHarbor(ctx, state) {
  // Dock, boats, crates.
  ctx.fillStyle = '#8a5a36';
  ctx.fillRect(120, 2060, 330, 34);
  ctx.save();
  ctx.strokeStyle = 'rgba(60,38,20,0.6)'; ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) line(ctx, 140 + i * 38, 2060, 140 + i * 38, 2094, 'rgba(60,38,20,0.6)', 3);
  ctx.restore();
  for (const [bx, by, c] of [[210, 1990, '#c74b3a'], [300, 2150, '#2e6f8e'], [150, 2240, '#3f7d6b']]) {
    const bob = Math.sin(state.t * 1.6 + bx) * 5;
    poly(ctx, [[bx - 62, by + bob], [bx + 62, by + bob], [bx + 38, by + 34 + bob], [bx - 38, by + 34 + bob]], c, 'rgba(43,33,24,0.4)', 2.5);
    line(ctx, bx, by + bob, bx, by - 92 + bob, '#6d4a2f', 6);
    poly(ctx, [[bx + 4, by - 90 + bob], [bx + 4, by - 8 + bob], [bx + 52, by - 8 + bob]], '#f7ead0', 'rgba(43,33,24,0.3)', 2);
  }
  for (const [cx, cy] of [[500, 2110], [548, 2126], [524, 2076]]) {
    ctx.fillStyle = '#b98a54'; rr(ctx, cx - 24, cy - 24, 48, 48, 5); ctx.fill();
    ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 3; ctx.stroke();
    line(ctx, cx - 24, cy - 24, cx + 24, cy + 24, '#7a5a36', 3);
    line(ctx, cx + 24, cy - 24, cx - 24, cy + 24, '#7a5a36', 3);
  }
  // Lakeside dock and boat.
  ctx.fillStyle = '#8a5a36';
  ctx.fillRect(2260, 1620, 260, 30);
  const bob = Math.sin(state.t * 1.4) * 5;
  poly(ctx, [[2380, 1740 + bob], [2520, 1740 + bob], [2488, 1776 + bob], [2412, 1776 + bob]], '#7a4a8c', 'rgba(43,33,24,0.4)', 2.5);
  line(ctx, 2450, 1740 + bob, 2450, 1646 + bob, '#6d4a2f', 6);
  poly(ctx, [[2454, 1650 + bob], [2454, 1732 + bob], [2506, 1732 + bob]], '#f7ead0');
}

function drawVillageProps(ctx, state) {
  // Well at the green's heart.
  const x = 1250, y = 1500;
  shadow(ctx, x + 8, y + 34, 56, 13);
  ellipse(ctx, x, y + 22, 54, 24, '#a89f8d');
  ellipse(ctx, x, y + 14, 46, 19, '#8d8471');
  ellipse(ctx, x, y + 12, 34, 13, '#3793b8');
  line(ctx, x - 44, y + 16, x - 44, y - 62, '#6d4a2f', 7);
  line(ctx, x + 44, y + 16, x + 44, y - 62, '#6d4a2f', 7);
  poly(ctx, [[x - 62, y - 58], [x, y - 104], [x + 62, y - 58]], '#b5542f');
  line(ctx, x, y - 58, x, y - 16, '#4a3826', 3);
  ctx.fillStyle = '#8a5a36'; rr(ctx, x - 13, y - 18, 26, 24, 4); ctx.fill();
  // Fences and hay bales.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const fx = 980 + i * 44;
    line(ctx, fx, 1330, fx, 1296, '#8a5a36', 6);
  }
  line(ctx, 980, 1312, 1244, 1312, '#8a5a36', 5);
  ctx.restore();
  for (const [hx, hy] of [[1030, 1260], [1680, 1400], [700, 980]]) {
    shadow(ctx, hx + 6, hy + 22, 40, 10);
    circle(ctx, hx, hy, 34, '#e3c66a');
    circle(ctx, hx, hy, 22, '#d9b84e');
    circle(ctx, hx, hy, 10, '#c9a84c');
  }
}

// ---------- characters ----------
function drawPerson(ctx, x, y, opts) {
  const { color, hat, dir = 1, walk = 0, moving = false, name = null, hero = false, swing = 0, hurt = 0, t = 0 } = opts;
  const bob = moving ? Math.abs(Math.sin(walk)) * 5 : Math.sin(t * 2 + x * 0.01) * 1.6;
  shadow(ctx, x, y + 6, 26, 9);
  ctx.save();
  ctx.translate(x, y - bob);
  if (hurt > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  // Legs.
  const step = moving ? Math.sin(walk) * 13 : 0;
  line(ctx, -7, -26, -7 + step, 2, '#4a3826', 9);
  line(ctx, 7, -26, 7 - step, 2, '#4a3826', 9);
  // Cloak / tunic.
  poly(ctx, [[-20, -28], [-14, -72], [14, -72], [20, -28], [8, -20], [-8, -20]], color, 'rgba(43,33,24,0.35)', 2);
  if (hero) poly(ctx, [[-14, -72], [14, -72], [18, -30], [0, -44], [-18, -30]], 'rgba(255,255,255,0.16)');
  // Belt and satchel.
  ctx.fillStyle = '#5e3a26'; ctx.fillRect(-16, -42, 32, 8);
  ctx.fillStyle = '#c98a2d'; rr(ctx, dir * 10 - 8, -40, 17, 20, 4); ctx.fill();
  // Arms.
  const armSwing = moving ? Math.sin(walk) * 10 : 0;
  line(ctx, -15, -64, -24, -38 + armSwing, color, 10);
  line(ctx, 15, -64, 24, -38 - armSwing, color, 10);
  circle(ctx, -24, -36 + armSwing, 6, '#f2c49b');
  circle(ctx, 24, -36 - armSwing, 6, '#f2c49b');
  // Sword (hero).
  if (hero) {
    const a = swing > 0 ? -2.2 + (0.32 - swing) * 9 : 0.7;
    const hx = 24, hy = -36 - armSwing;
    const tx = hx + Math.cos(a) * 52 * dir, ty = hy + Math.sin(a) * 52;
    line(ctx, hx, hy, tx, ty, '#dfe6ea', 6);
    line(ctx, hx, hy, hx + Math.cos(a + 1.57) * 11, hy + Math.sin(a + 1.57) * 11, '#c98a2d', 5);
    if (swing > 0) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.arc(0, -48, 74, dir > 0 ? -1.9 : Math.PI - 0.6, dir > 0 ? 0.4 : Math.PI + 1.7);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.stroke();
      ctx.restore();
    }
  }
  // Head, hair/hat, scarf.
  circle(ctx, 0, -86, 17, '#f2c49b');
  if (hero) {
    poly(ctx, [[-18, -88], [0, -112], [18, -88], [12, -80], [-12, -80]], '#2e6f5e');
    ctx.fillStyle = '#e4572e'; rr(ctx, -15, -74, 30, 9, 4); ctx.fill();
    poly(ctx, [[dir * -12, -66], [dir * -30, -44 + Math.sin(t * 5) * 4], [dir * -8, -52]], '#e4572e');
  } else {
    ctx.beginPath(); ctx.arc(0, -90, 18, Math.PI, 0); ctx.fillStyle = hat; ctx.fill();
    ctx.fillStyle = hat; ctx.fillRect(-22, -92, 44, 6);
  }
  circle(ctx, dir * 6, -86, 2.6, INK);
  ctx.restore();
  if (name) {
    ctx.save();
    ctx.font = '700 17px Georgia, serif';
    const w = ctx.measureText ? ctx.measureText(name).width : name.length * 9;
    ctx.fillStyle = 'rgba(43,33,24,0.72)';
    rr(ctx, x - w / 2 - 10, y - 138 - bob, w + 20, 27, 13); ctx.fill();
    ctx.restore();
    text(ctx, name, x, y - 124 - bob, 17, '#fff7e0', 'center');
  }
}

function drawVehicle(ctx, v, state, withDriver) {
  ctx.save();
  ctx.translate(v.x, v.y);
  ctx.rotate(v.angle);
  shadow(ctx, 6, 30, 74, 18);
  // Dusty body, canopy, cargo.
  ctx.fillStyle = '#b5542f';
  rr(ctx, -58, -30, 116, 56, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(43,33,24,0.45)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#d96f3f';
  rr(ctx, -58, -30, 116, 20, 14); ctx.fill();
  ctx.fillStyle = '#f2c14e';
  rr(ctx, 34, -24, 22, 44, 8); ctx.fill(); // brass nose
  circle(ctx, 58, -12, 7, '#ffe9a8');
  circle(ctx, 58, 12, 7, '#ffe9a8');
  // Canopy over the bench.
  poly(ctx, [[-46, -34], [-6, -58], [30, -34]], '#3f7d6b', 'rgba(43,33,24,0.4)', 2.5);
  line(ctx, -42, -34, -42, -8, '#6d4a2f', 5);
  line(ctx, 26, -34, 26, -8, '#6d4a2f', 5);
  // Parcel crate in the back.
  ctx.fillStyle = '#b98a54'; rr(ctx, -54, -16, 30, 30, 4); ctx.fill();
  ctx.strokeStyle = '#7a5a36'; ctx.lineWidth = 2.5; ctx.stroke();
  // Wheels.
  for (const [wx, wy] of [[-38, 28], [38, 28], [-38, -28], [38, -28]]) {
    circle(ctx, wx, wy, 17, '#3a3230');
    circle(ctx, wx, wy, 8, '#c98a2d');
    const a = v.wheel;
    line(ctx, wx, wy, wx + Math.cos(a) * 14, wy + Math.sin(a) * 14, '#8a7360', 4);
    line(ctx, wx, wy, wx + Math.cos(a + 1.57) * 14, wy + Math.sin(a + 1.57) * 14, '#8a7360', 4);
  }
  ctx.restore();
  if (withDriver) {
    drawPerson(ctx, v.x - Math.cos(v.angle) * 4, v.y - 16, {
      color: '#2e6f5e', hat: '#2e6f5e', dir: Math.cos(v.angle) >= 0 ? 1 : -1,
      hero: true, t: state.t, walk: 0, moving: false,
    });
  }
}

function drawEnemy(ctx, e, state) {
  if (!e.alive) return;
  const bob = Math.sin(state.t * 3.4 + e.phase) * 7;
  shadow(ctx, e.x, e.y + 8, 30, 10);
  ctx.save();
  ctx.translate(e.x, e.y - 34 + bob);
  if (e.hurt > 0) ctx.globalAlpha = 0.55;
  // Thorn body: spiky star.
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + state.t * 0.7;
    const r = i % 2 ? 24 : 42;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  poly(ctx, pts, '#3d5a2a', '#2c421e', 2.5);
  circle(ctx, 0, 0, 25, '#4d7038');
  circle(ctx, -9, -4, 5.5, '#ffe9a8');
  circle(ctx, 9, -4, 5.5, '#ffe9a8');
  circle(ctx, -9, -4, 2.6, INK);
  circle(ctx, 9, -4, 2.6, INK);
  poly(ctx, [[-10, 10], [-4, 18], [0, 10], [5, 18], [11, 10]], '#f7ead0');
  ctx.restore();
  // HP pips.
  for (let i = 0; i < e.hp; i++) circle(ctx, e.x - 16 + i * 16, e.y - 92 + bob, 5, '#9be15d');
}

// ---------- HUD ----------
function panel(ctx, x, y, w, h, alpha = 0.94) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PAPER;
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(109,74,47,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight, weight = '600') {
  ctx.save();
  ctx.font = `${weight} ${size}px Georgia, serif`;
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    const width = ctx.measureText ? ctx.measureText(trial).width : trial.length * size * 0.52;
    if (width > maxWidth && cur) { lines.push(cur); cur = w; } else cur = trial;
  }
  if (cur) lines.push(cur);
  ctx.restore();
  lines.forEach((ln, i) => text(ctx, ln, x, y + i * lineHeight, size, color, 'left', weight));
  return lines.length;
}

function drawMinimap(ctx, state, x, y, w, h, big = false) {
  panel(ctx, x - 8, y - 8, w + 16, h + 16, 0.96);
  const sx = (wx) => x + (wx / WORLD.w) * w;
  const sy = (wy) => y + (wy / WORLD.h) * h;
  ctx.save();
  rr(ctx, x, y, w, h, 10); ctx.clip();
  ctx.fillStyle = '#79b45c'; ctx.fillRect(x, y, w, h);
  ellipse(ctx, sx(2650), sy(760), w * 0.2, h * 0.19, '#4e7d46');
  ellipse(ctx, sx(3050), sy(2280), w * 0.23, h * 0.2, '#e6c47c');
  ctx.fillStyle = '#eef3f2'; ctx.fillRect(x, y, w, h * 0.09);
  poly(ctx, [[x, sy(1420)], [sx(300), sy(1500)], [sx(380), sy(1850)], [sx(340), sy(2250)], [sx(460), y + h], [x, y + h]], '#3793b8');
  ellipse(ctx, sx(2650), sy(1650), w * 0.145, h * 0.127, '#3793b8');
  ctx.strokeStyle = '#dec08a'; ctx.lineWidth = big ? 5 : 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    ctx.moveTo(sx(road[0][0]), sy(road[0][1]));
    for (let i = 1; i < road.length; i++) ctx.lineTo(sx(road[i][0]), sy(road[i][1]));
    ctx.stroke();
  }
  // Quest route.
  const obj = objective(state);
  if (obj) {
    ctx.beginPath();
    ctx.moveTo(sx(state.player.x), sy(state.player.y));
    ctx.quadraticCurveTo(sx((state.player.x + obj.x) / 2), sy(Math.min(state.player.y, obj.y) - 120), sx(obj.x), sy(obj.y));
    ctx.strokeStyle = '#ffc440'; ctx.lineWidth = big ? 5 : 3.5;
    ctx.setLineDash([2, 9]); ctx.lineDashOffset = -state.t * 30;
    ctx.stroke(); ctx.setLineDash([]);
    const pulse = 1 + Math.sin(state.t * 4) * 0.25;
    circle(ctx, sx(obj.x), sy(obj.y), (big ? 13 : 9) * pulse, '#ffc440');
    text(ctx, '!', sx(obj.x), sy(obj.y), big ? 19 : 14, INK, 'center', '900', 'Arial, sans-serif');
  }
  for (const lm of LANDMARKS) {
    circle(ctx, sx(lm.x), sy(lm.y), big ? 6 : 4, '#fff7e0');
    ctx.strokeStyle = 'rgba(43,33,24,0.7)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(sx(lm.x), sy(lm.y), big ? 6 : 4, 0, Math.PI * 2); ctx.stroke();
    if (big) { const right = lm.x > 2850; text(ctx, lm.name, sx(lm.x) + (right ? -12 : 12), sy(lm.y), 19, INK, right ? 'right' : 'left', '700'); }
  }
  // Vehicle and player markers.
  circle(ctx, sx(state.vehicle.x), sy(state.vehicle.y), big ? 7 : 5, '#b5542f');
  const px = sx(state.player.x), py = sy(state.player.y);
  poly(ctx, [[px + Math.cos(state.player.angle) * (big ? 17 : 12), py + Math.sin(state.player.angle) * (big ? 17 : 12)],
             [px + Math.cos(state.player.angle + 2.5) * (big ? 12 : 9), py + Math.sin(state.player.angle + 2.5) * (big ? 12 : 9)],
             [px + Math.cos(state.player.angle - 2.5) * (big ? 12 : 9), py + Math.sin(state.player.angle - 2.5) * (big ? 12 : 9)]], '#e4572e', '#fff7e0', 2);
  ctx.restore();
  text(ctx, 'N', x + w - 16, y + 18, big ? 22 : 16, INK, 'center', '900', 'Arial, sans-serif');
  poly(ctx, [[x + w - 16, y + 28], [x + w - 23, y + 44], [x + w - 9, y + 44]], '#e4572e');
}

function drawHUD(ctx, state, W, H) {
  const p = state.player;
  // Hearts + stamina + coins.
  panel(ctx, 18, 16, 318, 86);
  for (let i = 0; i < p.maxHp; i++) {
    const hx = 48 + i * 34, hy = 44;
    ctx.save();
    ctx.fillStyle = i < p.hp ? '#e4572e' : 'rgba(43,33,24,0.22)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 12);
    ctx.bezierCurveTo(hx - 20, hy - 6, hx - 9, hy - 20, hx, hy - 8);
    ctx.bezierCurveTo(hx + 9, hy - 20, hx + 20, hy - 6, hx, hy + 12);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(43,33,24,0.18)';
  rr(ctx, 34, 72, 190, 13, 6); ctx.fill();
  ctx.fillStyle = '#3f9d63';
  rr(ctx, 34, 72, Math.max(10, 190 * (p.stamina / 100)), 13, 6); ctx.fill();
  circle(ctx, 258, 44, 14, '#f2c14e');
  circle(ctx, 258, 44, 9, '#ffd97a');
  text(ctx, `${state.coins}`, 282, 45, 24, INK, 'left', '800', 'Arial, sans-serif');
  text(ctx, p.inVehicle ? 'DUNE CART' : 'ON FOOT', 258, 79, 15, '#6d4a2f', 'left', '800', 'Arial, sans-serif');

  // Quest panel.
  if (!state.questDone) {
    const q = QUESTS[state.questIndex];
    const obj = objective(state);
    const dist = obj ? Math.round(Math.hypot(obj.x - p.x, obj.y - p.y) / 10) : 0;
    panel(ctx, W - 442, 16, 424, 142);
    circle(ctx, W - 404, 50, 17, '#ffc440');
    text(ctx, '!', W - 404, 51, 24, INK, 'center', '900', 'Arial, sans-serif');
    text(ctx, q.title, W - 376, 44, 25, INK, 'left', '800');
    text(ctx, `${obj ? obj.label : ''} · ${dist} paces`, W - 376, 70, 17, '#8c5f1d', 'left', '700', 'Arial, sans-serif');
    wrapText(ctx, q.text, W - 424, 100, 392, 16.5, '#4a3a28', 21);
  }

  // Inventory.
  if (state.inventory.length) {
    const label = state.inventory.map((i) => (i === 'star herb' ? `star herbs ×${state.herbs}` : i)).join('  ·  ');
    panel(ctx, 18, H - 64, 44 + (label.length + 9) * 10.6, 46);
    text(ctx, `Satchel: ${label}`, 34, H - 41, 19, INK, 'left', '700');
  }

  // Controls hint.
  text(ctx, 'WASD move · Shift sprint · E interact · Space sword · M map', W / 2, H - 24, 16.5, 'rgba(255,247,224,0.92)', 'center', '700', 'Arial, sans-serif');

  // Minimap.
  drawMinimap(ctx, state, W - 292, H - 232, 274, 198);

  // Interaction prompt.
  const it = state.mode === 'play' && !state.dialogue ? nearestInteraction(state) : null;
  if (it) {
    const label = it.label;
    panel(ctx, W / 2 - (label.length * 6.4 + 44), H - 128, label.length * 12.8 + 88, 50);
    text(ctx, label, W / 2, H - 103, 22, INK, 'center', '800', 'Arial, sans-serif');
  }

  // Toast.
  if (state.toast) {
    const label = state.toast.text;
    const w = Math.min(W - 120, label.length * 11 + 64);
    panel(ctx, W / 2 - w / 2, 172, w, 52, 0.96);
    text(ctx, label, W / 2, 199, 20, INK, 'center', '700');
  }

  // Dialogue.
  if (state.dialogue) {
    panel(ctx, W / 2 - 460, H - 236, 920, 148, 0.97);
    text(ctx, state.dialogue.name, W / 2 - 420, H - 202, 25, '#8c5f1d', 'left', '800');
    wrapText(ctx, state.dialogue.lines[state.dialogue.index], W / 2 - 420, H - 164, 840, 23, INK, 31, '600');
    text(ctx, 'E / Enter ▸', W / 2 + 420, H - 112, 18, '#6d4a2f', 'right', '800', 'Arial, sans-serif');
  }
}

function dayTint(ctx, state, W, H) {
  const ph = state.dayPhase;
  let color = null, alpha = 0;
  if (ph > 0.58 && ph < 0.78) { color = '255,140,60'; alpha = 0.16 * Math.sin(((ph - 0.58) / 0.2) * Math.PI); }
  else if (ph >= 0.78 || ph < 0.1) { color = '24,32,84'; alpha = 0.34; }
  else if (ph >= 0.1 && ph < 0.22) { color = '255,190,110'; alpha = 0.1; }
  if (color && alpha > 0.01) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = `rgb(${color})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  if (ph >= 0.78 || ph < 0.1) {
    ctx.save();
    for (let i = 0; i < 90; i++) {
      const sx = (i * 397) % W, sy = (i * 173) % (H * 0.55);
      ctx.globalAlpha = 0.35 + ((i * 37) % 60) / 100;
      circle(ctx, sx, sy, 1.8, '#ffffff');
    }
    ctx.restore();
    circle(ctx, W - 130, 86, 30, '#f7ead0', 0.95);
    circle(ctx, W - 118, 78, 26, 'rgba(24,32,84,0.55)');
  }
}

function drawTitle(ctx, state, W, H) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(24,20,48,0.42)');
  g.addColorStop(0.55, 'rgba(24,20,48,0.08)');
  g.addColorStop(1, 'rgba(24,20,48,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  text(ctx, 'EMBERFALL VALE', W / 2 + 3, 133, 92, 'rgba(43,33,24,0.65)', 'center', '900');
  text(ctx, 'EMBERFALL VALE', W / 2, 130, 92, '#fff3d6', 'center', '900');
  text(ctx, 'An open-world errand across one small, stubbornly beautiful vale', W / 2, 196, 27, '#ffe9a8', 'center', '600');
  // Route strip: the whole journey in one line.
  const stops = ['Bramblewick', 'Saffron Lighthouse', 'Pinewatch', 'Emberfall Castle', 'Dawn Bell'];
  panel(ctx, W / 2 - 520, 238, 1040, 76, 0.92);
  stops.forEach((s, i) => {
    const x = W / 2 - 416 + i * 208;
    circle(ctx, x, 266, 13, i === 0 ? '#e4572e' : '#ffc440');
    text(ctx, `${i + 1}`, x, 267, 16, INK, 'center', '900', 'Arial, sans-serif');
    text(ctx, s, x, 296, 17.5, INK, 'center', '700');
    if (i < stops.length - 1) line(ctx, x + 20, 266, x + 188, 266, 'rgba(140,95,29,0.7)', 4, [3, 10]);
  });
  panel(ctx, W / 2 - 330, H - 196, 660, 132, 0.94);
  text(ctx, 'Press Enter to set out', W / 2, H - 152, 32, INK, 'center', '800');
  text(ctx, 'WASD / arrows walk · Shift sprint · E talk, drive, light, ring', W / 2, H - 112, 20, '#4a3a28', 'center', '600', 'Arial, sans-serif');
  text(ctx, 'Space sword · M full map · Walk the vale or take the dune cart', W / 2, H - 82, 20, '#4a3a28', 'center', '600', 'Arial, sans-serif');
}

function drawMapScreen(ctx, state, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(24,20,48,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  text(ctx, 'Emberfall Vale', W / 2, 52, 44, '#fff3d6', 'center', '900');
  drawMinimap(ctx, state, 150, 92, W - 300, H - 196, true);
  text(ctx, 'Gold dashes: your route · M or Esc to close', W / 2, H - 48, 20, '#ffe9a8', 'center', '700', 'Arial, sans-serif');
}

function drawWin(ctx, state, W, H) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,190,110,0.35)');
  g.addColorStop(1, 'rgba(24,20,48,0.6)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  panel(ctx, W / 2 - 430, 120, 860, 430, 0.96);
  text(ctx, 'The Dawn Bell Rings', W / 2, 196, 58, INK, 'center', '900');
  wrapText(ctx, 'Beacon lit, parcel delivered, herbs gathered, bell rung. From Port Saffron to the snow road, the vale wakes up knowing your name — mostly because Mayor Bramble is already telling everyone.',
    W / 2 - 360, 268, 720, 24, '#4a3a28', 34, '600');
  const mins = Math.max(1, Math.round(state.t / 60));
  text(ctx, `Coins gathered: ${state.coins}    Thorn sprites scattered: ${state.stats.defeated}`, W / 2, 404, 23, INK, 'center', '700', 'Arial, sans-serif');
  text(ctx, `Distance travelled: ${Math.round(state.stats.distance / 10)} paces    Time on the road: ${mins} min`, W / 2, 442, 23, INK, 'center', '700', 'Arial, sans-serif');
  text(ctx, 'Press R to walk the vale again', W / 2, 502, 26, '#8c5f1d', 'center', '800');
}

export function draw(ctx, state, W, H) {
  const cam = state.cam;
  const view = {
    x0: cam.x - W / 2 / cam.zoom, x1: cam.x + W / 2 / cam.zoom,
    y0: cam.y - H / 2 / cam.zoom, y1: cam.y + H / 2 / cam.zoom,
  };
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawTerrain(ctx, view);
  drawRoads(ctx, state);

  const inView = (x, y, m = 160) => x > view.x0 - m && x < view.x1 + m && y > view.y0 - m && y < view.y1 + m;

  for (const f of FLOWERS) if (inView(f.x, f.y, 30)) circle(ctx, f.x, f.y, 4.2 * f.s, f.c, 0.9);
  ctx.save();
  ctx.strokeStyle = 'rgba(62,120,52,0.8)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (const gr of GRASS) {
    if (!inView(gr.x, gr.y, 30)) continue;
    ctx.beginPath();
    ctx.moveTo(gr.x, gr.y); ctx.lineTo(gr.x - 5 * gr.s, gr.y - 13 * gr.s);
    ctx.moveTo(gr.x + 4, gr.y); ctx.lineTo(gr.x + 4, gr.y - 16 * gr.s);
    ctx.moveTo(gr.x + 8, gr.y); ctx.lineTo(gr.x + 13 * gr.s, gr.y - 12 * gr.s);
    ctx.stroke();
  }
  ctx.restore();

  for (const r of ROCKS) {
    if (!inView(r.x, r.y, 80)) continue;
    shadow(ctx, r.x + 6, r.y + 8, 26 * r.s, 9 * r.s);
    poly(ctx, [[r.x - 26 * r.s, r.y + 8], [r.x - 14 * r.s, r.y - 20 * r.s], [r.x + 8 * r.s, r.y - 28 * r.s], [r.x + 27 * r.s, r.y + 6]], '#9aa5a8');
    poly(ctx, [[r.x - 14 * r.s, r.y - 20 * r.s], [r.x + 8 * r.s, r.y - 28 * r.s], [r.x + 10 * r.s, r.y + 4], [r.x - 8 * r.s, r.y + 4]], '#b7c0c2');
  }
  for (const c of CACTI) {
    if (!inView(c.x, c.y, 80)) continue;
    shadow(ctx, c.x + 6, c.y + 6, 20 * c.s, 7 * c.s);
    ctx.fillStyle = '#3f7d4e';
    rr(ctx, c.x - 9 * c.s, c.y - 58 * c.s, 18 * c.s, 62 * c.s, 9 * c.s); ctx.fill();
    rr(ctx, c.x - 30 * c.s, c.y - 42 * c.s, 13 * c.s, 30 * c.s, 6 * c.s); ctx.fill();
    rr(ctx, c.x + 17 * c.s, c.y - 50 * c.s, 13 * c.s, 34 * c.s, 6 * c.s); ctx.fill();
    circle(ctx, c.x, c.y - 62 * c.s, 6 * c.s, '#e86a92');
  }

  // Pickups.
  for (const coin of COINS) {
    if (state.taken.has(coin.id) || !inView(coin.x, coin.y, 60)) continue;
    const bob = Math.sin(state.t * 3 + coin.x * 0.05) * 4;
    shadow(ctx, coin.x, coin.y + 8, 13, 5);
    circle(ctx, coin.x, coin.y - 12 + bob, 13, '#f2c14e');
    circle(ctx, coin.x, coin.y - 12 + bob, 8.5, '#ffd97a');
    text(ctx, '¢', coin.x, coin.y - 11 + bob, 15, '#8c5f1d', 'center', '900', 'Arial, sans-serif');
  }
  for (const b of BERRIES) {
    if (state.taken.has(b.id) || !inView(b.x, b.y, 80)) continue;
    shadow(ctx, b.x + 5, b.y + 8, 34, 10);
    circle(ctx, b.x - 18, b.y - 16, 24, '#4d8f3f');
    circle(ctx, b.x + 18, b.y - 16, 24, '#5da34a');
    circle(ctx, b.x, b.y - 32, 27, '#6fb457');
    for (let i = 0; i < 7; i++) circle(ctx, b.x - 24 + (i * 37) % 50, b.y - 40 + (i * 23) % 34, 5.5, '#e86a92');
  }
  if (state.questIndex === 2) {
    for (const herb of HERBS) {
      if (state.taken.has(herb.id) || !inView(herb.x, herb.y, 90)) continue;
      const pulse = 1 + Math.sin(state.t * 4 + herb.x) * 0.2;
      circle(ctx, herb.x, herb.y - 18, 34 * pulse, 'rgba(255,233,168,0.4)');
      line(ctx, herb.x, herb.y + 6, herb.x, herb.y - 26, '#3f7d4e', 5);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ellipse(ctx, herb.x + Math.cos(a) * 13, herb.y - 34 + Math.sin(a) * 13, 10, 6, '#ffe9a8');
      }
      circle(ctx, herb.x, herb.y - 34, 7, '#f2c14e');
      text(ctx, 'star herb', herb.x, herb.y + 28, 16, 'rgba(43,33,24,0.8)', 'center', '700');
    }
  }

  // Lamps.
  for (const lamp of LAMPS) {
    if (!inView(lamp.x, lamp.y, 80)) continue;
    line(ctx, lamp.x, lamp.y + 26, lamp.x, lamp.y - 44, '#4a3826', 6);
    const lit = state.dayPhase > 0.55 || state.dayPhase < 0.15;
    if (lit) circle(ctx, lamp.x, lamp.y - 52, 34, 'rgba(255,217,122,0.35)');
    circle(ctx, lamp.x, lamp.y - 52, 11, lit ? '#ffd97a' : '#cfe6ef');
    poly(ctx, [[lamp.x - 15, lamp.y - 60], [lamp.x, lamp.y - 78], [lamp.x + 15, lamp.y - 60]], '#33404f');
  }

  // Depth-sorted world: buildings, trees, people, vehicle, enemies.
  const drawables = [];
  for (const h of HOUSES) if (inView(h.x + h.w / 2, h.y + h.h / 2, 320)) drawables.push({ y: h.y + h.h, fn: () => drawHouse(ctx, h, state) });
  for (const tr of TREES) if (inView(tr.x, tr.y, 140)) drawables.push({ y: tr.y, fn: () => drawTree(ctx, tr) });
  if (inView(250, 1780, 520)) drawables.push({ y: 1870, fn: () => drawLighthouse(ctx, state) });
  if (inView(820, 620, 420)) drawables.push({ y: 724, fn: () => drawWindmill(ctx, state) });
  if (inView(1850, 640, 620)) drawables.push({ y: 768, fn: () => drawCastle(ctx, state) });
  if (inView(3150, 430, 560)) drawables.push({ y: 538, fn: () => drawObservatory(ctx, state) });
  if (inView(3050, 2250, 560)) drawables.push({ y: 2340, fn: () => drawRuin(ctx) });
  if (inView(1520, 1760, 560)) drawables.push({ y: 1900, fn: () => drawMarket(ctx, state) });
  if (inView(430, 2050, 700) || inView(2450, 1700, 560)) drawables.push({ y: 2260, fn: () => drawHarbor(ctx, state) });
  if (inView(1250, 1500, 700)) drawables.push({ y: 1560, fn: () => drawVillageProps(ctx, state) });
  for (const npc of state.npcs) {
    if (!inView(npc.x, npc.y, 160)) continue;
    const near = Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 340;
    drawables.push({
      y: npc.y,
      fn: () => drawPerson(ctx, npc.x, npc.y, {
        color: npc.color, hat: npc.hat, dir: npc.tx >= npc.x ? 1 : -1,
        walk: npc.phase, moving: Math.hypot(npc.tx - npc.x, npc.ty - npc.y) >= 8,
        name: near && state.mode !== 'title' ? npc.name : null, t: state.t,
      }),
    });
  }
  for (const e of state.enemies) if (inView(e.x, e.y, 160)) drawables.push({ y: e.y, fn: () => drawEnemy(ctx, e, state) });
  drawables.push({ y: state.vehicle.y + 10, fn: () => drawVehicle(ctx, state.vehicle, state, state.player.inVehicle) });
  if (!state.player.inVehicle) {
    const p = state.player;
    drawables.push({
      y: p.y + 4,
      fn: () => drawPerson(ctx, p.x, p.y, {
        color: '#2e6f5e', hat: '#2e6f5e', dir: p.dir, walk: p.walk, moving: p.moving,
        hero: true, swing: p.swing, hurt: p.hurt, t: state.t,
      }),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Particles.
  for (const pt of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    circle(ctx, pt.x, pt.y, pt.size, pt.color);
    ctx.restore();
  }

  // Landmark nameplates when close.
  for (const lm of LANDMARKS) {
    if (!inView(lm.x, lm.y, 120)) continue;
    if (state.mode === 'title') continue;
    if (Math.hypot(lm.x - state.player.x, lm.y - state.player.y) > 620) continue;
    text(ctx, lm.name, lm.x + 2, lm.y - 196 + 2, 30, 'rgba(43,33,24,0.55)', 'center', '800');
    text(ctx, lm.name, lm.x, lm.y - 196, 30, '#fff7e0', 'center', '800');
  }

  ctx.restore();

  dayTint(ctx, state, W, H);
  // Vignette.
  ctx.save();
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,14,8,0.28)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  ctx.restore();

  if (state.mode === 'title') drawTitle(ctx, state, W, H);
  else if (state.mode === 'map') drawMapScreen(ctx, state, W, H);
  else if (state.mode === 'win') drawWin(ctx, state, W, H);
  else drawHUD(ctx, state, W, H);
}
