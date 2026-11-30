// Seeded RNG (mulberry32) plus small helpers. The whole world, the
// weather and every spawn derive from one seed, so `?seed=N` replays the
// same vale. No Math.random anywhere in game code.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    range(min, max) { return min + next() * (max - min); },
    int(min, max) { return Math.floor(this.range(min, max + 1)); },
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    chance(p) { return next() < p; },
    // Deterministic 2D value noise in [0,1) for terrain patches.
    noise2(x, y) {
      const s = Math.sin(x * 127.1 + y * 311.7 + seed * 0.13) * 43758.5453;
      return s - Math.floor(s);
    },
  };
}
