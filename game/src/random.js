// Petalbrook — seeded randomness. One job: deterministic rolls (weather, weeds,
// pests) so a screenshot seed always builds the same garden.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll `chance` (0..1) with a seeded rng.
export function chance(rng, p) {
  return rng() < p;
}

// Pick one element with a seeded rng.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Integer in [min, max] with a seeded rng.
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
