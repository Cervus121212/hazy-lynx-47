// World generation, the day/night clock and weather. Everything is
// derived from the seed: same seed, same vale, same weather.
import { CFG } from './config.js';
import { makeRng } from './random.js';

export function phaseOf(t) {
  // t: seconds into the current day (0..dayLength).
  if (t < CFG.dayPhase) return 'day';
  if (t < CFG.duskPhase) return 'dusk';
  return 'night';
}

export function daylight(t) {
  // 1 = full noon light, 0 = deep night. Smooth ramps at dawn/dusk.
  const p = phaseOf(t);
  if (p === 'day') {
    const f = t / CFG.dayPhase;
    if (f < 0.06) return 0.55 + (f / 0.06) * 0.45; // dawn ramp
    return 1;
  }
  if (p === 'dusk') {
    const f = (t - CFG.dayPhase) / (CFG.duskPhase - CFG.dayPhase);
    return 1 - f * 0.75;
  }
  const f = (t - CFG.duskPhase) / (CFG.dayLength - CFG.duskPhase);
  if (f < 0.1) return 0.25 - f * 0.5; // night settles in
  if (f > 0.9) return 0.2 + ((f - 0.9) / 0.1) * 0.35; // pre-dawn lift
  return 0.2;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const W = CFG.world.w, H = CFG.world.h;
  const cx = W / 2, cy = H / 2;

  // The lake: an ellipse in the north-west, with a sandy shore ring.
  const lake = { x: 560, y: 420, rx: 330, ry: 210 };
  const inLake = (x, y) => {
    const dx = (x - lake.x) / lake.rx, dy = (y - lake.y) / lake.ry;
    return dx * dx + dy * dy < 1;
  };
  const nearCamp = (x, y) => {
    const dx = x - cx, dy = y - cy;
    return dx * dx + dy * dy < 150 * 150;
  };
  const farEnough = (x, y, list, d) =>
    list.every((o) => (o.x - x) ** 2 + (o.y - y) ** 2 > d * d);

  const scatter = (count, minDist, avoidLake, avoidCamp) => {
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard++ < count * 60) {
      const x = rng.range(60, W - 60), y = rng.range(60, H - 60);
      if (avoidLake && inLake(x, y)) continue;
      if (avoidCamp && nearCamp(x, y)) continue;
      if (!farEnough(x, y, pts, minDist)) continue;
      pts.push({ x, y });
    }
    return pts;
  };

  const nodes = [];
  for (const p of scatter(CFG.worldCounts.pine, 46, true, true))
    nodes.push({ kind: 'pine', ...p, hp: CFG.nodes.pine.hp, maxHp: CFG.nodes.pine.hp, sway: rng.range(0, 6.28), size: rng.range(0.85, 1.25) });
  for (const p of scatter(CFG.worldCounts.oak, 52, true, true))
    nodes.push({ kind: 'oak', ...p, hp: CFG.nodes.oak.hp, maxHp: CFG.nodes.oak.hp, sway: rng.range(0, 6.28), size: rng.range(0.85, 1.2) });
  for (const p of scatter(CFG.worldCounts.rock, 60, true, true))
    nodes.push({ kind: 'rock', ...p, hp: CFG.nodes.rock.hp, maxHp: CFG.nodes.rock.hp, size: rng.range(0.8, 1.4), rot: rng.range(0, 6.28) });
  for (const p of scatter(CFG.worldCounts.berry, 56, true, true))
    nodes.push({ kind: 'berry', ...p, hp: CFG.nodes.berry.hp, maxHp: CFG.nodes.berry.hp, regrow: 0, size: rng.range(0.9, 1.15) });
  for (const p of scatter(CFG.worldCounts.fiber, 40, true, true))
    nodes.push({ kind: 'fiber', ...p, hp: CFG.nodes.fiber.hp, maxHp: CFG.nodes.fiber.hp, regrow: 0, size: rng.range(0.9, 1.2) });

  // Flower meadows: pure decoration, clustered where the noise says so.
  const flowers = [];
  for (const p of scatter(CFG.worldCounts.flower, 26, true, false)) {
    if (rng.noise2(p.x * 0.01, p.y * 0.01) < 0.45) continue;
    flowers.push({ ...p, hue: rng.pick(['#e86a8a', '#f2d24a', '#ffffff', '#c98ae8']) });
  }

  // Dirt paths: camp to lake, camp to the south gate.
  const paths = [
    { x1: cx, y1: cy, x2: lake.x + 220, y2: lake.y + 150 },
    { x1: cx, y1: cy, x2: cx + 80, y2: H - 80 },
  ];

  // Weather is rolled per day from the same seed: day d rains when the
  // deterministic roll for it says so.
  const rainDay = (day) => {
    const r = makeRng(seed * 31 + day * 7 + 3);
    return r.next() < 0.25;
  };

  return {
    seed, rng, lake, nodes, flowers, paths,
    time: 30, // seconds into day 1; shots override this
    day: 1,
    raining: rainDay(1),
    rainDay,
    inLake, nearCamp,
    update(dt) {
      this.time += dt;
      if (this.time >= CFG.dayLength) {
        this.time -= CFG.dayLength;
        this.day += 1;
        this.raining = this.rainDay(this.day);
      }
    },
    // Regrow picked berry bushes and fiber tufts over time.
    regrow(dt) {
      for (const n of this.nodes) {
        if (n.hp <= 0 && n.regrow !== undefined) {
          n.regrow -= dt;
          if (n.regrow <= 0) { n.hp = n.maxHp; n.regrow = 0; }
        }
      }
    },
  };
}
