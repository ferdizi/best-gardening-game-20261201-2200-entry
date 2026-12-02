// Petalbrook — boot, game loop, and click dispatch. One job: wire state,
// input, sound and rendering together, and run the day flow.
import { CANVAS_W, CANVAS_H, CROPS, TOTAL_DAYS } from './config.js';
import {
  newGame, plantSeed, waterBed, refillCan, pullWeed, shooAphids,
  harvestCrop, buySeed, endDay, toast, isReady,
} from './garden.js';
import { drawGame, createFx, spawnWater, spawnHarvest, spawnPlant, bedAt, bedRect, endDayButtonRect, wellRect, playAgainRect, LAYOUT } from './render.js';
import { attachInput } from './input.js';
import {
  unlockAudio, toggleMute, clickSound, plantSound, waterSound, harvestSound,
  coinSound, weedSound, errorSound, seasonSound, daySound, updateBirdsong,
} from './sound.js';
import { buildShotState } from './shots.js';

// Surface load errors where a headless check can see them.
window.addEventListener('error', (event) => {
  document.title = `ERR: ${event.message}`;
});

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

let fx = createFx(seed);
let mode = 'title';
let selectedSeed = 'sunberry';
let showHelp = false;
let mouse = { x: -1, y: -1, inside: false };
let hoverBed = -1;

let state;
if (shot) {
  const built = buildShotState(shot, seed);
  state = built.state;
  mode = built.mode;
  selectedSeed = built.selectedSeed;
} else {
  state = newGame(seed);
}

function inRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

// Pouch card / buy-button hits, mirroring render.js drawPouch.
function pouchHit(px, py) {
  const p = LAYOUT.pouch;
  let y = p.y + 62;
  for (let i = 0; i < CROPS.length; i++) {
    const h = 118;
    if (px >= p.x + 10 && px <= p.x + p.w - 10 && py >= y && py <= y + h) {
      const buy = { x: p.x + 62, y: y + 90, w: 86, h: 20 };
      return inRect(px, py, buy) ? { buy: i } : { seed: i };
    }
    y += h + 10;
  }
  return null;
}

function doEndDay() {
  if (mode !== 'playing') return;
  const before = state.day;
  const result = endDay(state);
  daySound();
  if (result.seasonChanged) seasonSound();
  if (result.sold > 0) coinSound();
  if (state.over) {
    mode = 'summary';
    seasonSound();
  }
  void before;
}

function onPointer(px, py) {
  unlockAudio();
  if (mode === 'title') {
    mode = 'playing';
    clickSound();
    return;
  }
  if (mode === 'summary') {
    if (inRect(px, py, playAgainRect())) {
      state = newGame(seed);
      fx = createFx(seed);
      mode = 'playing';
      selectedSeed = 'sunberry';
      clickSound();
    }
    return;
  }
  if (showHelp) {
    showHelp = false;
    return;
  }
  // End Day / Finish Year button.
  if (inRect(px, py, endDayButtonRect())) {
    doEndDay();
    return;
  }
  // Well refill.
  if (inRect(px, py, wellRect(state))) {
    refillCan(state);
    waterSound();
    toast(state, 'Can refilled at the well.');
    return;
  }
  // Seed pouch.
  const pouch = pouchHit(px, py);
  if (pouch) {
    if (pouch.buy !== undefined) {
      const crop = CROPS[pouch.buy];
      if (buySeed(state, crop.id)) {
        coinSound();
        toast(state, `Bought 1 ${crop.name} seed.`);
      } else {
        errorSound();
        toast(state, 'Not enough coins for that seed.');
      }
    } else {
      selectedSeed = CROPS[pouch.seed].id;
      clickSound();
    }
    return;
  }
  // Garden beds.
  const bedIndex = bedAt(px, py);
  if (bedIndex >= 0) {
    const bed = state.beds[bedIndex];
    const r = bedRect(bedIndex);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    if (bed.weed) {
      pullWeed(state, bedIndex);
      weedSound();
      spawnPlant(fx, cx, cy);
      toast(state, 'Weed pulled.');
      return;
    }
    if (bed.aphids) {
      shooAphids(state, bedIndex);
      weedSound();
      toast(state, 'Aphids shooed away.');
      return;
    }
    if (bed.crop) {
      const ready = harvestCrop(state, bedIndex);
      if (ready) {
        harvestSound();
        spawnHarvest(fx, cx, cy);
        toast(state, `Harvested a ${ready}! It sells tonight.`);
        return;
      }
      if (waterBed(state, bedIndex)) {
        waterSound();
        spawnWater(fx, cx, r.y + 20);
      } else {
        errorSound();
        toast(state, 'The can is empty — click the well.');
      }
      return;
    }
    if (plantSeed(state, bedIndex, selectedSeed)) {
      plantSound();
      spawnPlant(fx, cx, cy);
    } else {
      errorSound();
      toast(state, `No ${selectedSeed} seeds — buy more in the pouch.`);
    }
  }
}

function onKey(action) {
  unlockAudio();
  if (action === 'mute') {
    toggleMute();
    return;
  }
  if (action === 'help') {
    showHelp = !showHelp;
    return;
  }
  if (action === 'refill') {
    if (mode === 'playing') {
      refillCan(state);
      waterSound();
    }
    return;
  }
  if (action === 'endday') {
    if (mode === 'title') mode = 'playing';
    else doEndDay();
    return;
  }
  if (action.startsWith('seed')) {
    const i = Number(action.slice(4));
    if (CROPS[i]) {
      selectedSeed = CROPS[i].id;
      clickSound();
    }
  }
}

attachInput(canvas, {
  onPointer,
  onMove: (x, y, inside) => {
    mouse = { x, y, inside };
    hoverBed = inside ? bedAt(x, y) : -1;
  },
  onKey,
});

// Status line for screen readers.
const statusEl = document.getElementById('status');
function announce() {
  if (!statusEl) return;
  const ready = state.beds.filter((b) => isReady(b)).length;
  statusEl.textContent = `Day ${Math.min(state.day, TOTAL_DAYS)} of ${TOTAL_DAYS}. Coins ${state.coins}. ${ready} crops ready.`;
}

// Main loop.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  updateBirdsong(dt);
  drawGame(ctx, { state, mode, selectedSeed, mouse, hoverBed, showHelp, dt }, fx, now / 1000);
  if (Math.floor(now / 500) !== Math.floor((now - dt * 1000) / 500)) announce();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
