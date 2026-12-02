// Petalbrook — tuning and definitions. One job: every number and name the game uses.
// Crops are original: Sunberry, Moonmelon, Starcarrot, Frostbloom.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

export const COLS = 5;
export const ROWS = 3;
export const BED_COUNT = COLS * ROWS;

export const DAYS_PER_SEASON = 7;
export const SEASON_COUNT = 4;
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASON_COUNT;

export const CAN_CAPACITY = 8;
export const START_COINS = 20;

// Growth stages shown on a bed: 0 seed mound, 1 sprout, 2 growing, 3 mature, 4 ready.
export const STAGE_COUNT = 5;

// A crop: days = watered days to reach ready; price = seed cost; sell = coins at day end.
// thrives = seasons where it grows at full speed (otherwise half speed).
// color = fruit color, leaf = foliage color, shape = how render.js draws it.
export const CROPS = [
  {
    id: 'sunberry', name: 'Sunberry', days: 2, price: 3, sell: 6,
    thrives: ['spring', 'summer'], color: '#e5484d', leaf: '#3f9e4d',
    shape: 'berry', blurb: 'Quick and sweet. Loves the sun.',
  },
  {
    id: 'starcarrot', name: 'Starcarrot', days: 3, price: 4, sell: 10,
    thrives: ['autumn', 'spring'], color: '#f76b15', leaf: '#2f9e44',
    shape: 'carrot', blurb: 'Crunchy stars from cool soil.',
  },
  {
    id: 'moonmelon', name: 'Moonmelon', days: 4, price: 6, sell: 15,
    thrives: ['summer', 'autumn'], color: '#5aa469', leaf: '#2b8a3e',
    shape: 'melon', blurb: 'Big, slow, worth the wait.',
  },
  {
    id: 'frostbloom', name: 'Frostbloom', days: 5, price: 8, sell: 22,
    thrives: ['winter', 'spring'], color: '#7dd3fc', leaf: '#4c9a6a',
    shape: 'bloom', blurb: 'A winter flower worth a fortune.',
  },
];

export const CROP_BY_ID = Object.fromEntries(CROPS.map((c) => [c.id, c]));

// Starting seed pouch.
export const START_SEEDS = { sunberry: 4, starcarrot: 3, moonmelon: 2, frostbloom: 2 };

// Rain chance per season (0..1). Rain waters every bed and refills the can.
export const RAIN_CHANCE = { spring: 0.2, summer: 0.1, autumn: 0.25, winter: 0.15 };
// Weed chance per bed each night (empty beds weed more easily).
export const WEED_CHANCE_EMPTY = 0.15;
export const WEED_CHANCE_PLANTED = 0.1;
// Aphids only in summer: chance per planted bed each night.
export const APHID_CHANCE_SUMMER = 0.08;
// Thrive-season harvest bonus, in coins.
export const THRIVE_BONUS = 2;

// Year-end grades by final coins.
export const GRADES = [
  { min: 500, title: 'Master of Petalbrook', note: 'The garden sings your name.' },
  { min: 300, title: 'Green Thumb', note: 'Every bed bloomed for you.' },
  { min: 150, title: 'Steady Gardener', note: 'A fine first year.' },
  { min: 0, title: 'Sprout Tender', note: 'Next year the soil will know you.' },
];

export function gradeForCoins(coins) {
  for (const g of GRADES) if (coins >= g.min) return g;
  return GRADES[GRADES.length - 1];
}
