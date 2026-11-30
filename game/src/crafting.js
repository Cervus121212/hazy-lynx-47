// Crafting and structures: what the player builds, what it costs,
// and what each structure does once it stands.
import { CFG } from './config.js';

export function canAfford(player, recipe) {
  return Object.entries(recipe.cost).every(([item, n]) => (player.inv[item] || 0) >= n);
}

export function payCost(player, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) player.inv[item] -= n;
}

export function createStructures() {
  return {
    list: [], // { id, x, y, hp?, lit? }
    add(id, x, y) {
      const s = { id, x, y, born: 0 };
      if (id === 'campfire') { s.lit = true; s.flicker = Math.random() * 6.28; }
      if (id === 'wall') s.hp = 60;
      this.list.push(s);
      return s;
    },
    campfires() { return this.list.filter((s) => s.id === 'campfire'); },
    nearFire(x, y, radius) {
      return this.campfires().some((s) => Math.hypot(s.x - x, s.y - y) < radius);
    },
    nearShelter(x, y) {
      return this.list.some((s) => s.id === 'shelter' &&
        Math.hypot(s.x - x, s.y - y) < CFG.shelter.regenRadius);
    },
    // Walls block wolves (and the player): circle collision.
    blocked(x, y, radius) {
      for (const s of this.list) {
        if (s.id !== 'wall') continue;
        if (Math.hypot(s.x - x, s.y - y) < 26 + radius) return s;
      }
      return null;
    },
    update(dt) {
      for (const s of this.list) {
        s.born += dt;
        if (s.id === 'campfire') s.flicker += dt * 7;
      }
    },
  };
}

// Where a structure lands when crafted: in front of the player,
// nudged out of the lake and other structures.
export function placementFor(structures, player, id) {
  const a = player.face;
  const d = id === 'wall' ? 52 : 46;
  let x = player.x + Math.cos(a) * d;
  let y = player.y + Math.sin(a) * d;
  x = Math.max(40, Math.min(CFG.world.w - 40, x));
  y = Math.max(40, Math.min(CFG.world.h - 40, y));
  // Do not stack structures on each other.
  for (const s of structures.list) {
    if (Math.hypot(s.x - x, s.y - y) < 44) {
      x = s.x + 60; y = s.y;
    }
  }
  return { x, y };
}

export function craft(player, structures, recipe) {
  if (!canAfford(player, recipe)) return { ok: false, why: 'need more ' + Object.entries(recipe.cost).map(([i, n]) => `${n} ${CFG.items[i].name}`).join(' + ') };
  payCost(player, recipe);
  if (recipe.id === 'torch') {
    player.torch = true;
    player.stats.built += 1;
    return { ok: true, built: null };
  }
  const at = placementFor(structures, player, recipe.id);
  const s = structures.add(recipe.id, at.x, at.y);
  player.stats.built += 1;
  return { ok: true, built: s };
}
