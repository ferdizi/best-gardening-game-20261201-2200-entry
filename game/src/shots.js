// Petalbrook — screenshot states. One job: build deterministic, seeded game
// states for `?shot=<name>&seed=<n>`, so the screenshots are real renders of
// the game's own code. Every state is a normal playable state: the player can
// keep playing from it.
import { CROP_BY_ID } from './config.js';
import { newGame, growthStage } from './garden.js';

// Smallest banked progress that displays as `stage` for this crop.
function progressFor(crop, stage) {
  if (stage >= 4) return crop.days;
  if (stage <= 0) return 0;
  return Math.ceil((stage * crop.days) / 4);
}

function placeBed(state, index, cropId, stage, moisture = 2, extra = {}) {
  const crop = CROP_BY_ID[cropId];
  const bed = state.beds[index];
  bed.crop = cropId;
  bed.progress = progressFor(crop, stage);
  bed.moisture = moisture;
  Object.assign(bed, extra);
  // Guard: never claim a stage the rules cannot show.
  if (growthStage(bed) !== stage) bed.progress = progressFor(crop, growthStage(bed));
}

function fillBasket(state, counts) {
  for (const [id, n] of Object.entries(counts)) state.basket[id] = n;
}

// Returns { state, mode, selectedSeed } for a shot name.
export function buildShotState(shot, seed = 1) {
  const state = newGame(seed);
  let mode = 'playing';
  let selectedSeed = 'sunberry';

  if (shot === 'title') {
    mode = 'title';
    state.day = 1;
    placeBed(state, 1, 'sunberry', 2);
    placeBed(state, 2, 'starcarrot', 1);
    placeBed(state, 6, 'moonmelon', 2);
    placeBed(state, 7, 'sunberry', 3);
    placeBed(state, 11, 'frostbloom', 1, 1);
  } else if (shot === 'planting') {
    state.day = 2;
    state.coins = 24;
    state.seeds = { sunberry: 5, starcarrot: 4, moonmelon: 3, frostbloom: 2 };
    placeBed(state, 0, 'sunberry', 2);
    placeBed(state, 1, 'sunberry', 2, 1);
    placeBed(state, 2, 'starcarrot', 1);
    placeBed(state, 5, 'starcarrot', 1, 2);
    placeBed(state, 6, 'moonmelon', 1, 1);
    placeBed(state, 10, 'frostbloom', 1, 0);
    state.canWater = 8;
  } else if (shot === 'harvest') {
    state.day = 6;
    state.coins = 86;
    state.seeds = { sunberry: 2, starcarrot: 3, moonmelon: 1, frostbloom: 1 };
    fillBasket(state, { sunberry: 4, starcarrot: 2, moonmelon: 1, frostbloom: 0 });
    state.soldTotal = 54;
    state.harvestedTotal = 7;
    placeBed(state, 0, 'sunberry', 4);
    placeBed(state, 1, 'sunberry', 4);
    placeBed(state, 2, 'moonmelon', 4);
    placeBed(state, 3, 'starcarrot', 4);
    placeBed(state, 4, 'moonmelon', 3, 1);
    placeBed(state, 5, 'starcarrot', 3);
    placeBed(state, 6, 'sunberry', 4);
    placeBed(state, 7, 'frostbloom', 2, 1);
    placeBed(state, 8, 'moonmelon', 2, 2);
    placeBed(state, 9, 'starcarrot', 4);
    placeBed(state, 10, 'sunberry', 2, 0);
    placeBed(state, 11, 'moonmelon', 3, 2, { weed: true });
    placeBed(state, 12, 'frostbloom', 3, 1);
    placeBed(state, 13, 'sunberry', 4);
    placeBed(state, 14, 'starcarrot', 2, 2, { aphids: true });
    state.canWater = 5;
  } else if (shot === 'summary') {
    state.day = 29;
    state.over = true;
    state.coins = 342;
    state.soldTotal = 322;
    state.harvestedTotal = 31;
    fillBasket(state, { sunberry: 3, starcarrot: 2, moonmelon: 2, frostbloom: 1 });
    placeBed(state, 0, 'sunberry', 4);
    placeBed(state, 2, 'moonmelon', 3, 1);
    placeBed(state, 6, 'starcarrot', 4);
    placeBed(state, 12, 'frostbloom', 4);
    mode = 'summary';
  } else {
    // 'garden' (default cover): day 4 of summer, everything visible at once.
    state.day = 11;
    state.coins = 48;
    state.seeds = { sunberry: 3, starcarrot: 2, moonmelon: 2, frostbloom: 1 };
    fillBasket(state, { sunberry: 2, starcarrot: 1, moonmelon: 0, frostbloom: 0 });
    state.soldTotal = 31;
    state.harvestedTotal = 5;
    placeBed(state, 0, 'sunberry', 4);
    placeBed(state, 1, 'starcarrot', 3);
    placeBed(state, 2, 'moonmelon', 2);
    placeBed(state, 3, 'sunberry', 2, 1);
    placeBed(state, 4, 'frostbloom', 1, 0);
    placeBed(state, 5, 'moonmelon', 4);
    placeBed(state, 6, 'sunberry', 3);
    placeBed(state, 7, 'starcarrot', 4);
    placeBed(state, 8, 'moonmelon', 3, 2, { weed: true });
    placeBed(state, 9, 'frostbloom', 2, 1);
    placeBed(state, 10, 'starcarrot', 2, 0);
    placeBed(state, 11, 'sunberry', 4);
    placeBed(state, 12, 'moonmelon', 1, 2);
    placeBed(state, 13, 'starcarrot', 1, 1);
    placeBed(state, 14, 'sunberry', 3, 2);
    state.canWater = 6;
    selectedSeed = 'moonmelon';
  }
  return { state, mode, selectedSeed };
}

export const SHOT_NAMES = ['title', 'planting', 'garden', 'harvest', 'summary'];
