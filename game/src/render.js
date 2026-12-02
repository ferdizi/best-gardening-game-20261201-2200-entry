// Petalbrook — all canvas drawing. One job: turn state into a lush garden picture.
// Layout is fixed at 1280x800; the page scales the canvas to the window.
import { CANVAS_W, CANVAS_H, COLS, ROWS, CROPS, CROP_BY_ID, CAN_CAPACITY, TOTAL_DAYS, gradeForCoins } from './config.js';
import { growthStage, isReady } from './garden.js';
import { seasonOfDay, dayInSeason, SEASONS } from './seasons.js';

export const LAYOUT = {
  topBar: { x: 0, y: 0, w: CANVAS_W, h: 64 },
  pouch: { x: 8, y: 72, w: 210, h: 632 },
  garden: { x: 230, y: 72, w: 834, h: 628 },
  right: { x: 1072, y: 72, w: 200, h: 632 },
  bottom: { x: 8, y: 712, w: CANVAS_W - 16, h: 80 },
};

// Bed geometry, computed from the garden rect.
export function bedRect(index) {
  const g = LAYOUT.garden;
  const gap = 12;
  const bw = (g.w - gap * (COLS - 1)) / COLS;
  const bh = (g.h - gap * (ROWS - 1)) / ROWS;
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return { x: g.x + col * (bw + gap), y: g.y + row * (bh + gap), w: bw, h: bh };
}

export function bedAt(px, py) {
  for (let i = 0; i < COLS * ROWS; i++) {
    const r = bedRect(i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

// ---- tiny drawing helpers ----
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function panel(ctx, x, y, w, h, fill, stroke) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// ---- particles / ambience ----
export function createFx(seed) {
  let s = seed * 7919 + 11;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  return {
    droplets: [],
    sparkles: [],
    butterflies: [
      { x: 300, y: 180, p: 0, c: '#ffd166' },
      { x: 700, y: 130, p: 2, c: '#ff8fa3' },
      { x: 950, y: 220, p: 4, c: '#a78bfa' },
    ],
    clouds: [
      { x: 150, y: 90, s: 1, v: 6 },
      { x: 620, y: 60, s: 0.7, v: 9 },
      { x: 1020, y: 110, s: 1.2, v: 5 },
    ],
    rnd,
  };
}

export function spawnWater(fx, x, y) {
  for (let i = 0; i < 14; i++) {
    fx.droplets.push({ x: x + (fx.rnd() - 0.5) * 40, y, vy: 60 + fx.rnd() * 90, life: 0.7 });
  }
}

export function spawnHarvest(fx, x, y) {
  for (let i = 0; i < 12; i++) {
    fx.sparkles.push({ x: x + (fx.rnd() - 0.5) * 70, y: y + (fx.rnd() - 0.5) * 40, life: 0.9, s: 3 + fx.rnd() * 4 });
  }
}

export function spawnPlant(fx, x, y) {
  for (let i = 0; i < 8; i++) {
    fx.sparkles.push({ x: x + (fx.rnd() - 0.5) * 50, y: y + (fx.rnd() - 0.5) * 20, life: 0.6, s: 2 + fx.rnd() * 3 });
  }
}

function updateFx(fx, dt) {
  for (const d of fx.droplets) { d.y += d.vy * dt; d.life -= dt; }
  fx.droplets = fx.droplets.filter((d) => d.life > 0);
  for (const s of fx.sparkles) { s.y -= 24 * dt; s.life -= dt; }
  fx.sparkles = fx.sparkles.filter((s) => s.life > 0);
  for (const b of fx.butterflies) {
    b.p += dt;
    b.x += 14 * dt;
    if (b.x > CANVAS_W + 30) b.x = -30;
    b.y += Math.sin(b.p * 2) * 12 * dt;
  }
  for (const c of fx.clouds) {
    c.x += c.v * dt;
    if (c.x > CANVAS_W + 120) c.x = -120;
  }
}

// ---- crop drawing: one plant, stage 0..4, size s (height px) ----
export function drawCrop(ctx, crop, stage, cx, baseY, s, time, wilted) {
  const sway = Math.sin(time * 1.4 + cx * 0.05) * (wilted ? 0.5 : 2);
  const droop = wilted ? 0.5 : 0;
  const leaf = wilted ? '#8a7a4a' : crop.leaf;
  ctx.save();
  ctx.translate(cx, baseY);
  if (stage === 0) {
    // Just-planted seed mound.
    ctx.fillStyle = '#6b4a2a';
    circle(ctx, -6, -3, 3);
    circle(ctx, 4, -4, 3);
    circle(ctx, 0, -2, 3);
    ctx.restore();
    return;
  }
  const h = s * (0.35 + stage * 0.16);
  // Stem.
  ctx.strokeStyle = leaf;
  ctx.lineWidth = Math.max(2, s * 0.05);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(sway, -h * 0.55, sway * 1.4, -h);
  ctx.stroke();
  // Leaves.
  ctx.fillStyle = leaf;
  const ly = -h * (0.35 + droop * 0.3);
  ctx.beginPath();
  ctx.ellipse(-s * 0.2 + sway * 0.5, ly, s * 0.22, s * 0.09, -0.5 - droop, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(s * 0.2 + sway * 0.5, ly - s * 0.05, s * 0.22, s * 0.09, 0.5 + droop, 0, Math.PI * 2);
  ctx.fill();

  const topX = sway * 1.4;
  const topY = -h;
  if (crop.shape === 'berry') {
    if (stage >= 2) {
      ctx.fillStyle = leaf;
      circle(ctx, topX - s * 0.16, topY + s * 0.1, s * 0.2);
      circle(ctx, topX + s * 0.16, topY + s * 0.08, s * 0.2);
      circle(ctx, topX, topY - s * 0.05, s * 0.22);
    }
    if (stage >= 3) {
      ctx.fillStyle = crop.color;
      const n = stage === 4 ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        circle(ctx, topX + Math.cos(a) * s * 0.18, topY + Math.sin(a) * s * 0.14, s * 0.09);
      }
    }
  } else if (crop.shape === 'carrot') {
    // Leafy tops, orange shoulders underground at stage 3+.
    ctx.strokeStyle = leaf;
    ctx.lineWidth = Math.max(2, s * 0.04);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + i * s * 0.14, topY - s * 0.22, topX + i * s * 0.2, topY - s * (0.3 + stage * 0.04));
      ctx.stroke();
    }
    if (stage >= 3) {
      ctx.fillStyle = crop.color;
      const n = stage === 4 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const ox = (i - 1) * s * 0.16;
        ctx.beginPath();
        ctx.ellipse(topX + ox, -s * 0.05, s * 0.09, s * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (crop.shape === 'melon') {
    if (stage >= 2) {
      ctx.fillStyle = crop.color;
      const r = s * (0.16 + stage * 0.05);
      circle(ctx, topX, topY - r * 0.4, r);
      ctx.strokeStyle = '#2f6b3a';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.arc(topX, topY - r * 0.4, r, -0.4 + i * 0.5, 0.4 + i * 0.5);
        ctx.stroke();
      }
    }
  } else if (crop.shape === 'bloom') {
    if (stage >= 3) {
      const petals = stage === 4 ? 6 : 4;
      ctx.fillStyle = stage === 4 ? crop.color : '#bfe3f5';
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * Math.PI * 2 + time * 0.2;
        ctx.beginPath();
        ctx.ellipse(topX + Math.cos(a) * s * 0.16, topY + Math.sin(a) * s * 0.16, s * 0.13, s * 0.07, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffd93b';
      circle(ctx, topX, topY, s * 0.09);
    } else {
      ctx.fillStyle = '#9dc89a';
      circle(ctx, topX, topY, s * 0.08);
    }
  }
  ctx.restore();
}

function drawWateringCan(ctx, x, y, s, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.fillStyle = '#4a90d9';
  rr(ctx, -s * 0.5, -s * 0.3, s, s * 0.6, s * 0.12);
  ctx.fill();
  ctx.fillStyle = '#3a78b8';
  rr(ctx, -s * 0.5, -s * 0.3, s, s * 0.18, s * 0.08);
  ctx.fill();
  // Spout.
  ctx.strokeStyle = '#4a90d9';
  ctx.lineWidth = s * 0.12;
  ctx.beginPath();
  ctx.moveTo(s * 0.45, -s * 0.05);
  ctx.lineTo(s * 0.85, s * 0.25);
  ctx.stroke();
  ctx.fillStyle = '#7fb8e8';
  circle(ctx, s * 0.88, s * 0.28, s * 0.1);
  // Handle.
  ctx.strokeStyle = '#3a78b8';
  ctx.lineWidth = s * 0.08;
  ctx.beginPath();
  ctx.arc(-s * 0.55, 0, s * 0.28, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.restore();
}

// ---- main draw ----
export function drawGame(ctx, ui, fx, time) {
  const { state, mode, selectedSeed, mouse, hoverBed, showHelp } = ui;
  const season = seasonOfDay(Math.min(state.day, TOTAL_DAYS));
  updateFx(fx, ui.dt);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, season.skyTop);
  sky.addColorStop(1, season.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Sun sits behind the top bar, so skip it: the weather icon up top carries it.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const c of fx.clouds) {
    circle(ctx, c.x, c.y, 26 * c.s);
    circle(ctx, c.x + 28 * c.s, c.y + 6 * c.s, 20 * c.s);
    circle(ctx, c.x - 28 * c.s, c.y + 8 * c.s, 18 * c.s);
  }

  // Grass field behind the beds.
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, 64, CANVAS_W, CANVAS_H - 64);
  ctx.fillStyle = season.grassDark;
  for (let i = 0; i < 40; i++) {
    const gx = ((i * 173) % CANVAS_W) + 10;
    const gy = 700 + ((i * 61) % 90);
    ctx.fillRect(gx, gy, 14, 3);
  }

  drawTopBar(ctx, state, season);
  drawPouch(ctx, state, selectedSeed);
  drawBeds(ctx, state, season, time, hoverBed);
  drawRightPanel(ctx, state, season);
  drawBottomBar(ctx, state, selectedSeed);

  // Butterflies.
  for (const b of fx.butterflies) {
    const flap = Math.sin(time * 18 + b.p) * 0.5;
    ctx.fillStyle = b.c;
    ctx.save();
    ctx.translate(b.x, b.y + Math.sin(b.p * 2) * 8);
    ctx.beginPath();
    ctx.ellipse(-4, -flap * 3, 5, 3 + flap * 2, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4, flap * 3, 5, 3 + flap * 2, 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Particles.
  for (const d of fx.droplets) {
    ctx.fillStyle = `rgba(90,160,230,${Math.max(0, d.life)})`;
    circle(ctx, d.x, d.y, 3);
  }
  for (const s of fx.sparkles) {
    ctx.fillStyle = `rgba(255,215,80,${Math.max(0, s.life)})`;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(time * 2);
    ctx.fillRect(-s.s / 2, -s.s / 2, s.s, s.s);
    ctx.restore();
  }

  drawToasts(ctx, state);

  if (mode === 'title') drawTitle(ctx, state);
  if (mode === 'summary') drawSummary(ctx, state);
  if (showHelp) drawHelp(ctx);

  // Watering can in hand: follows the mouse over the garden.
  if (mode === 'playing' && mouse.inside && mouse.x > LAYOUT.garden.x && mouse.x < LAYOUT.garden.x + LAYOUT.garden.w) {
    drawWateringCan(ctx, mouse.x + 14, mouse.y - 8, 34, -0.35);
  }
}

function drawTopBar(ctx, state, season) {
  const b = LAYOUT.topBar;
  ctx.fillStyle = 'rgba(46,74,42,0.92)';
  ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌻 Petalbrook', 16, 34);

  // Coins.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd93b';
  ctx.fillText(`🪙 ${state.coins}`, 220, 34);
  ctx.fillStyle = '#cfe8c0';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Harvested ${state.harvestedTotal}`, 330, 34);

  // Season calendar strip: 28 day dots in 4 season colors.
  const calX = 560;
  ctx.fillStyle = '#fff8e6';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const day = Math.min(state.day, TOTAL_DAYS);
  ctx.fillText(`${season.name} · Day ${day} / ${TOTAL_DAYS}`, calX, 20);
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const s = SEASONS[Math.floor((d - 1) / 7)];
    const dx = calX + (d - 1) * 15;
    ctx.fillStyle = s.color;
    ctx.fillRect(dx, 32, 12, 12);
    if (d === day) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx - 1.5, 30.5, 15, 15);
    }
  }
  // Weather.
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(state.weather === 'rain' ? '🌧 Rain' : '☀️ Clear', 1010, 34);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8c0';
  ctx.fillText(state.weather === 'rain' ? 'beds stay wet' : 'water your beds', 1010, 52);
}

function drawPouch(ctx, state, selectedSeed) {
  const p = LAYOUT.pouch;
  panel(ctx, p.x, p.y, p.w, p.h, 'rgba(255,248,230,0.94)', '#8a6d3b');
  ctx.fillStyle = '#5d4126';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🌱 Seed Pouch', p.x + 12, p.y + 22);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#7a5c33';
  ctx.fillText('Click a seed, then a bed.', p.x + 12, p.y + 42);

  let y = p.y + 62;
  CROPS.forEach((crop, i) => {
    const h = 118;
    const sel = selectedSeed === crop.id;
    rr(ctx, p.x + 10, y, p.w - 20, h, 10);
    ctx.fillStyle = sel ? '#ffe9a8' : '#fffdf6';
    ctx.fill();
    ctx.strokeStyle = sel ? '#d18f00' : '#d8c49a';
    ctx.lineWidth = sel ? 3 : 1.5;
    ctx.stroke();
    drawCrop(ctx, crop, 4, p.x + 34, y + h - 18, 40, 0.6, false);
    ctx.fillStyle = '#3d2b12';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(crop.name, p.x + 62, y + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#7a5c33';
    ctx.fillText(`${crop.days} days · sells ${crop.sell}`, p.x + 62, y + 40);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`Thrives: ${crop.thrives.join(' + ')}`, p.x + 62, y + 58);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#2b6b2b';
    ctx.fillText(`Own: ${state.seeds[crop.id] ?? 0}`, p.x + 62, y + 80);
    // Buy button.
    rr(ctx, p.x + 62, y + 90, 86, 20, 6);
    ctx.fillStyle = state.coins >= crop.price ? '#4a90d9' : '#b9b9b9';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(`+ Buy ${crop.price}🪙`, p.x + 68, y + 100);
    y += h + 10;
  });

  ctx.fillStyle = '#7a5c33';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Tip: plant what the', p.x + 12, y + 8);
  ctx.fillText('season rewards.', p.x + 12, y + 26);
}

function drawBeds(ctx, state, season, time, hoverBed) {
  // Wooden fence frame.
  const g = LAYOUT.garden;
  panel(ctx, g.x - 6, g.y - 6, g.w + 12, g.h + 12, 'rgba(0,0,0,0)', '#8a6d3b');
  state.beds.forEach((bed, i) => {
    const r = bedRect(i);
    const soil = bed.moisture === 2 ? season.soilWet : bed.moisture === 1 ? season.soilMoist : season.soilDry;
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = soil;
    ctx.fill();
    // Soil rows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (let k = 1; k <= 3; k++) {
      ctx.beginPath();
      ctx.moveTo(r.x + 10, r.y + (r.h / 4) * k);
      ctx.lineTo(r.x + r.w - 10, r.y + (r.h / 4) * k);
      ctx.stroke();
    }
    // Moisture drop.
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(bed.moisture === 0 ? '💧·' : bed.moisture === 1 ? '💧' : '💧💧', r.x + 8, r.y + 22);
    if (bed.crop) {
      const crop = CROP_BY_ID[bed.crop];
      const stage = growthStage(bed);
      drawCrop(ctx, crop, stage, r.x + r.w / 2, r.y + r.h - 26, 84, time, bed.wilted);
      if (isReady(bed)) {
        const pulse = 0.6 + Math.sin(time * 4) * 0.4;
        ctx.fillStyle = `rgba(255,215,80,${0.25 + pulse * 0.25})`;
        rr(ctx, r.x + r.w / 2 - 34, r.y + 8, 68, 22, 8);
        ctx.fill();
        ctx.fillStyle = '#7a5200';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('READY!', r.x + r.w / 2, r.y + 23);
        ctx.textAlign = 'left';
      }
      if (bed.wilted) {
        ctx.fillStyle = '#8a6d3b';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🥀 wilted — water!', r.x + r.w / 2, r.y + r.h - 8);
        ctx.textAlign = 'left';
      }
    }
    if (bed.weed) {
      ctx.fillStyle = '#2f6b2a';
      ctx.beginPath();
      ctx.moveTo(r.x + r.w - 26, r.y + r.h - 12);
      ctx.lineTo(r.x + r.w - 18, r.y + r.h - 34);
      ctx.lineTo(r.x + r.w - 10, r.y + r.h - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('weed — click!', r.x + r.w / 2, r.y + r.h - 8);
      ctx.textAlign = 'left';
    }
    if (bed.aphids) {
      ctx.fillStyle = '#222';
      for (let k = 0; k < 5; k++) circle(ctx, r.x + 20 + k * 12, r.y + r.h - 30, 3);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('aphids — click!', r.x + r.w / 2, r.y + r.h - 8);
      ctx.textAlign = 'left';
    }
    if (hoverBed === i) {
      rr(ctx, r.x, r.y, r.w, r.h, 12);
      ctx.strokeStyle = '#ffd93b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  });
}

function drawRightPanel(ctx, state, season) {
  const p = LAYOUT.right;
  panel(ctx, p.x, p.y, p.w, p.h, 'rgba(255,248,230,0.94)', '#8a6d3b');
  ctx.fillStyle = '#5d4126';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('🧺 Harvest Basket', p.x + 12, p.y + 22);
  let y = p.y + 52;
  let any = false;
  for (const crop of CROPS) {
    const n = state.basket[crop.id] ?? 0;
    if (n > 0) any = true;
    drawCrop(ctx, crop, 4, p.x + 30, y + 18, 30, 0.6, false);
    ctx.fillStyle = '#3d2b12';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(`${crop.name}: ${n}`, p.x + 52, y + 10);
    y += 30;
  }
  if (!any) {
    ctx.fillStyle = '#7a5c33';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('Nothing yet —', p.x + 12, y);
    ctx.fillText('harvest ready crops!', p.x + 12, y + 18);
    y += 40;
  }
  ctx.fillStyle = '#2b6b2b';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`Sold so far: ${state.soldTotal}🪙`, p.x + 12, y + 16);
  y += 44;

  // Well.
  ctx.fillStyle = '#5d4126';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('⛲ Well — tap to refill', p.x + 12, y + 10);
  rr(ctx, p.x + 12, y + 26, p.w - 24, 64, 10);
  ctx.fillStyle = '#7ec8f7';
  ctx.fill();
  ctx.fillStyle = '#2b6b8a';
  ctx.beginPath();
  ctx.ellipse(p.x + p.w / 2, y + 58, 62, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('REFILL CAN', p.x + p.w / 2, y + 62);
  ctx.textAlign = 'left';
  y += 108;

  // Water can gauge.
  ctx.fillStyle = '#5d4126';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('🚿 Watering Can', p.x + 12, y + 8);
  drawWateringCan(ctx, p.x + 34, y + 52, 44, -0.2);
  rr(ctx, p.x + 66, y + 36, p.w - 78, 18, 8);
  ctx.fillStyle = '#d8e8f5';
  ctx.fill();
  rr(ctx, p.x + 66, y + 36, ((p.w - 78) * state.canWater) / CAN_CAPACITY, 18, 8);
  ctx.fillStyle = '#4a90d9';
  ctx.fill();
  ctx.fillStyle = '#3d2b12';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`${state.canWater} / ${CAN_CAPACITY}`, p.x + 66, y + 70);
  ctx.fillStyle = '#7a5c33';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('Click a bed to water it.', p.x + 12, y + 96);
  ctx.fillText('Rain refills it free.', p.x + 12, y + 114);
  ctx.fillText(`${season.name} tip: ${season.id === 'summer' ? 'watch for aphids!' : season.id === 'winter' ? 'Frostbloom thrives.' : season.id === 'autumn' ? 'rain is coming.' : 'Sunberry is quick.'}`, p.x + 12, y + 140);
}

function drawBottomBar(ctx, state, selectedSeed) {
  const b = LAYOUT.bottom;
  panel(ctx, b.x, b.y, b.w, b.h, 'rgba(46,74,42,0.92)', '#2c4a2a');
  const crop = CROP_BY_ID[selectedSeed];
  ctx.fillStyle = '#fff8e6';
  ctx.font = '16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Tool: 🚿 can (${state.canWater}/${CAN_CAPACITY})  ·  Seed: ${crop.name}  ·  Click a bed to plant, water, or harvest`, 20, b.y + 26);
  ctx.fillStyle = '#cfe8c0';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Keys 1–4 pick a seed · Space ends the day · M mute · H help', 20, b.y + 56);

  // End Day button.
  const eb = endDayButtonRect();
  rr(ctx, eb.x, eb.y, eb.w, eb.h, 12);
  ctx.fillStyle = '#f2b705';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#4a2f00';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.day >= TOTAL_DAYS ? '☀️ Finish Year' : '🌙 End Day →', eb.x + eb.w / 2, eb.y + eb.h / 2 + 1);
  ctx.textAlign = 'left';
}

export function endDayButtonRect() {
  const b = LAYOUT.bottom;
  return { x: b.x + b.w - 220, y: b.y + 14, w: 200, h: 52 };
}

// Well hit area, mirroring drawRightPanel's layout exactly.
export function wellRect(state) {
  const p = LAYOUT.right;
  let y = p.y + 52;
  y += CROPS.length * 30;
  const any = CROPS.some((c) => (state.basket[c.id] ?? 0) > 0);
  if (!any) y += 40;
  y += 44;
  return { x: p.x + 12, y: y + 26, w: p.w - 24, h: 64 };
}

export function playAgainRect() {
  return { x: CANVAS_W / 2 - 110, y: 560, w: 220, h: 52 };
}

function drawToasts(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  state.log.slice(-3).forEach((msg, i) => {
    const y = 84 + i * 30;
    const w = ctx.measureText(msg).width + 24;
    rr(ctx, CANVAS_W / 2 - w / 2, y, w, 26, 8);
    ctx.fillStyle = 'rgba(46,74,42,0.9)';
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(msg, CANVAS_W / 2 - w / 2 + 12, y + 14);
  });
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(20,40,20,0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 340, 150, 600, 470, 'rgba(255,248,230,0.97)', '#8a6d3b');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2b6b2b';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('🌻 Petalbrook', 640, 220);
  ctx.fillStyle = '#5d4126';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('A year in the garden — plant, water, harvest.', 640, 262);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#3d2b12';
  const lines = [
    'Pick a seed (1–4), click a bed to plant it.',
    'Click a planted bed to water it — crops only',
    'grow in moist soil. Harvest when READY!',
    'Weeds and aphids block growth: click them away.',
    'Each season rewards different crops. 28 days,',
    'four seasons — how rich can your harvest get?',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, 640, 310 + i * 26));
  ctx.fillStyle = '#d18f00';
  ctx.font = 'bold 24px system-ui, sans-serif';
  const pulse = 0.7 + Math.sin(Date.now() / 300) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('▶ Click anywhere to start', 640, 520);
  ctx.globalAlpha = 1;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#7a5c33';
  ctx.fillText('Keyboard + mouse · Sound on (M to mute) · H for help', 640, 570);
  ctx.textAlign = 'left';
}

function drawSummary(ctx, state) {
  ctx.fillStyle = 'rgba(20,40,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 340, 110, 600, 500, 'rgba(255,248,230,0.97)', '#8a6d3b');
  const grade = gradeForCoins(state.coins);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2b6b2b';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText('🌻 The Year Ends', 640, 168);
  ctx.fillStyle = '#d18f00';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText(grade.title, 640, 212);
  ctx.fillStyle = '#5d4126';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText(grade.note, 640, 242);
  ctx.fillStyle = '#3d2b12';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(`Final coins: ${state.coins} 🪙`, 640, 290);
  ctx.fillText(`Crops harvested: ${state.harvestedTotal}`, 640, 322);
  ctx.fillText(`Coins earned from sales: ${state.soldTotal} 🪙`, 640, 354);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#7a5c33';
  ctx.fillText('The garden rests under winter snow. Same soil,', 640, 410);
  ctx.fillText('new seeds — next year it grows even better.', 640, 434);
  const pa = playAgainRect();
  rr(ctx, pa.x, pa.y, pa.w, pa.h, 12);
  ctx.fillStyle = '#4a90d9';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('↻ Play Again', pa.x + pa.w / 2, pa.y + pa.h / 2 + 1);
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(20,40,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  panel(ctx, 390, 180, 500, 380, 'rgba(255,248,230,0.97)', '#8a6d3b');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#2b6b2b';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText('How to play', 640, 228);
  ctx.fillStyle = '#3d2b12';
  ctx.font = '16px system-ui, sans-serif';
  const lines = [
    '1–4 — pick a seed from the pouch',
    'Click an empty bed — plant the seed',
    'Click a planted bed — water it (can: 8)',
    'Click a READY crop — harvest it',
    'Click weeds & aphids — clear them',
    'Click the well — refill the can',
    'Space — end the day (crops grow,',
    '  basket sells, seasons turn)',
    'M — mute · H — close this help',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, 640, 272 + i * 28));
  ctx.textAlign = 'left';
}
