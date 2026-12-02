// Petalbrook — garden state and rules. One job: beds, soil, crops, and what a
// night does to them. No drawing, no sound, no browser APIs: Node can import this.
//
// Bed: { crop: cropId|null, progress: number (watered days banked, may be .5),
//        moisture: 0 dry | 1 moist | 2 wet, weed: bool, aphids: bool,
//        wilted: bool, dryDays: number }
//
// State: { day, coins, seeds: {id: n}, basket: {id: n}, earnedToday,
//          harvestedTotal, soldTotal, canWater, beds: Bed[], weather,
//          log: string[] (toasts), seasonJustChanged: bool }
import {
  BED_COUNT, CAN_CAPACITY, CROPS, CROP_BY_ID, START_COINS, START_SEEDS,
  TOTAL_DAYS, THRIVE_BONUS, APHID_CHANCE_SUMMER, WEED_CHANCE_EMPTY,
  WEED_CHANCE_PLANTED, RAIN_CHANCE,
} from './config.js';
import { seasonOfDay } from './seasons.js';
import { chance, mulberry32 } from './random.js';

export function newBed() {
  return { crop: null, progress: 0, moisture: 0, weed: false, aphids: false, wilted: false, dryDays: 0 };
}

export function newGame(seed = 1) {
  return {
    seed,
    day: 1,
    coins: START_COINS,
    seeds: { ...START_SEEDS },
    basket: { sunberry: 0, starcarrot: 0, moonmelon: 0, frostbloom: 0 },
    earnedToday: 0,
    harvestedTotal: 0,
    soldTotal: 0,
    canWater: CAN_CAPACITY,
    beds: Array.from({ length: BED_COUNT }, () => newBed()),
    weather: 'clear',
    log: [],
    over: false,
  };
}

// Growth stage 0..4 from banked progress and the crop's schedule.
export function growthStage(bed) {
  if (!bed.crop) return -1;
  const crop = CROP_BY_ID[bed.crop];
  if (bed.progress >= crop.days) return 4;
  return Math.floor((bed.progress / crop.days) * 4);
}

export function isReady(bed) {
  return bed.crop !== null && growthStage(bed) === 4;
}

export function isThriving(bed, seasonId) {
  if (!bed.crop) return false;
  return CROP_BY_ID[bed.crop].thrives.includes(seasonId);
}

function toast(state, msg) {
  state.log.push(msg);
  if (state.log.length > 4) state.log.shift();
}

// Plant the selected seed in an empty bed. Returns true on success.
export function plantSeed(state, bedIndex, cropId) {
  const bed = state.beds[bedIndex];
  const crop = CROP_BY_ID[cropId];
  if (!bed || bed.crop || bed.weed) return false;
  if ((state.seeds[cropId] ?? 0) <= 0) return false;
  state.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.progress = 0;
  bed.wilted = false;
  bed.dryDays = 0;
  return true;
}

// Water a bed: moisture to wet, clears wilt, costs 1 can water. Returns true.
export function waterBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || state.canWater <= 0) return false;
  state.canWater -= 1;
  bed.moisture = 2;
  if (bed.wilted) {
    bed.wilted = false;
    bed.dryDays = 0;
  }
  return true;
}

// Refill the watering can at the well. Always free.
export function refillCan(state) {
  state.canWater = CAN_CAPACITY;
}

// Pull a weed off a bed. Returns true.
export function pullWeed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !bed.weed) return false;
  bed.weed = false;
  return true;
}

// Shoo aphids off a bed. Returns true.
export function shooAphids(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !bed.aphids) return false;
  bed.aphids = false;
  return true;
}

// Harvest a ready crop into the basket. Returns the crop id or null.
export function harvestCrop(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !isReady(bed)) return null;
  const id = bed.crop;
  state.basket[id] = (state.basket[id] ?? 0) + 1;
  state.harvestedTotal += 1;
  state.beds[bedIndex] = { ...newBed(), moisture: bed.moisture };
  return id;
}

// Buy one seed of a crop. Returns true on success.
export function buySeed(state, cropId) {
  const crop = CROP_BY_ID[cropId];
  if (!crop || state.coins < crop.price) return false;
  state.coins -= crop.price;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  return true;
}

// Sell the whole basket at day end. Returns coins earned.
export function sellBasket(state) {
  const seasonId = seasonOfDay(state.day).id;
  let earned = 0;
  for (const crop of CROPS) {
    const n = state.basket[crop.id] ?? 0;
    if (n === 0) continue;
    const bonus = crop.thrives.includes(seasonId) ? THRIVE_BONUS : 0;
    earned += n * (crop.sell + bonus);
    state.basket[crop.id] = 0;
  }
  state.coins += earned;
  state.soldTotal += earned;
  state.earnedToday = earned;
  return earned;
}

// Run the night: growth, drying, weeds, aphids, weather, season change.
// Returns { rained, seasonChanged, sold }.
export function endDay(state) {
  const rng = mulberry32(state.seed * 1000 + state.day * 77 + 13);
  const seasonId = seasonOfDay(state.day).id;
  const sold = sellBasket(state);

  // Weather for the coming night.
  const rainP = RAIN_CHANCE[seasonId] ?? 0.15;
  const rained = chance(rng, rainP);
  state.weather = rained ? 'rain' : 'clear';
  if (rained) state.canWater = CAN_CAPACITY;

  for (const bed of state.beds) {
    if (rained) bed.moisture = 2;
    // Growth: a planted, weed-free, aphid-free crop with moist soil banks progress.
    if (bed.crop && !bed.weed && !bed.aphids && !bed.wilted) {
      if (bed.moisture >= 1) {
        const full = CROP_BY_ID[bed.crop].thrives.includes(seasonId);
        bed.progress += full ? 1 : 0.5;
        bed.dryDays = 0;
      } else {
        bed.dryDays += 1;
        if (bed.dryDays >= 2) bed.wilted = true;
      }
    } else if (bed.crop && bed.moisture < 1) {
      bed.dryDays += 1;
      if (bed.dryDays >= 2) bed.wilted = true;
    }
    // Soil dries one step overnight (rain already re-wet it above).
    if (!rained) bed.moisture = Math.max(0, bed.moisture - 1);
    // Weeds sprout.
    if (!bed.weed && chance(rng, bed.crop ? WEED_CHANCE_PLANTED : WEED_CHANCE_EMPTY)) bed.weed = true;
    // Aphids in summer, on planted beds.
    if (seasonId === 'summer' && bed.crop && !bed.aphids && chance(rng, APHID_CHANCE_SUMMER)) bed.aphids = true;
  }

  const prevSeason = seasonId;
  state.day += 1;
  const seasonChanged = state.day <= TOTAL_DAYS && seasonOfDay(state.day).id !== prevSeason;
  if (state.day > TOTAL_DAYS) state.over = true;
  if (rained) toast(state, 'Rain fell overnight — every bed is wet!');
  if (seasonChanged) toast(state, `${seasonOfDay(state.day).name} arrives — check what thrives now.`);
  if (sold > 0) toast(state, `Sold the harvest for ${sold} coins.`);
  return { rained, seasonChanged, sold };
}

export { toast };
