// EMBERVALE tuning, palette, recipes. One place for every number a
// designer would want to change. All times are seconds, distances px.
export const CFG = {
  title: 'EMBERVALE',
  subtitle: 'Survive the Long Night',
  hero: 'Wren, last warden of Embervale',
  winDay: 6, // survive until the dawn of day 6
  world: { w: 2600, h: 1900 },
  view: { w: 1280, h: 720 },

  // One day: day + dusk + night, in seconds of game time.
  dayLength: 240,
  dayPhase: 150, // bright day ends here
  duskPhase: 180, // dusk ends here, night begins
  nightStart: 180,

  player: {
    walk: 150, sprint: 215, radius: 14,
    hp: 100, hunger: 100, stamina: 100,
    hungerDrain: 0.42, hungerSprintMult: 1.6,
    staminaDrain: 18, staminaRegen: 14, staminaMinSprint: 25,
    starveDrain: 3, coldDrain: 2, shelterRegen: 2,
    axeDamage: 12, axeReach: 74, axeArc: 1.9, axeCooldown: 0.38,
    gatherTime: 0.55, // seconds of holding E / clicking a node
  },

  wolf: {
    hp: 30, speed: 118, radius: 15, bite: 10, biteCooldown: 1.0,
    chaseRange: 330, attackRange: 28, spawnPerDay: 2, spawnBase: 2, spawnCap: 6,
  },
  deer: { hp: 20, speed: 130, radius: 13, count: 4, fleeRange: 130 },

  fire: { lightRadius: 230, warmthRadius: 150, cookRange: 90 },
  torch: { lightRadius: 160 },
  shelter: { regenRadius: 70 },

  // Gathering yields and node health.
  nodes: {
    pine: { hp: 3, drops: [{ item: 'wood', n: 3 }] },
    oak: { hp: 3, drops: [{ item: 'wood', n: 2 }, { item: 'fiber', n: 1 }] },
    rock: { hp: 4, drops: [{ item: 'stone', n: 3 }] },
    berry: { hp: 1, drops: [{ item: 'berry', n: 3 }], regrow: 90 },
    fiber: { hp: 1, drops: [{ item: 'fiber', n: 2 }], regrow: 60 },
  },
  worldCounts: { pine: 70, oak: 40, rock: 26, berry: 30, fiber: 36, flower: 60 },

  food: {
    berry: { hunger: 12, hp: 0, label: 'Wild Berry' },
    cooked: { hunger: 35, hp: 8, label: 'Roast Meat' },
    raw: { hunger: 4, hp: -4, label: 'Raw Meat' },
  },

  // Crafting recipes: cost in inventory items, and what they build.
  recipes: [
    { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 5, stone: 3 },
      desc: 'Light, warmth, cooks meat. The night fears it.' },
    { key: '2', id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 },
      desc: 'Carry the light with you. +150 px sight at night.' },
    { key: '3', id: 'wall', name: 'Log Wall', cost: { wood: 4 },
      desc: 'A stout wall. Wolves cannot pass.' },
    { key: '4', id: 'shelter', name: 'Shelter', cost: { wood: 8, fiber: 4 },
      desc: 'Rest nearby to mend wounds. +2 HP/s.' },
  ],

  items: {
    wood: { name: 'Wood', color: '#a4713a', icon: '🪵' },
    stone: { name: 'Stone', color: '#9aa3ad', icon: '🪨' },
    fiber: { name: 'Fiber', color: '#c9b458', icon: '🌾' },
    berry: { name: 'Berry', color: '#c94f6d', icon: '🫐' },
    raw: { name: 'Raw Meat', color: '#d97b6c', icon: '🥩' },
    cooked: { name: 'Roast Meat', color: '#e8a34c', icon: '🍖' },
  },
  hotbar: ['wood', 'stone', 'fiber', 'berry', 'raw', 'cooked'],

  palette: {
    grassDay: '#5d8a48', grassDry: '#7a9a4e', grassNight: '#1d2f33',
    dirt: '#8a6b45', dirtDark: '#6b5436',
    water: '#3f7ea6', waterNight: '#16324a',
    pine: '#2c5d33', pineDark: '#1e4225', oak: '#4d7a35', oakDark: '#3a5c28',
    trunk: '#6b4a2b', rock: '#8d949c', rockDark: '#6e757e',
    player: '#e8b34c', cloak: '#7a4a8a', skin: '#e8c39a',
    wolf: '#5a5f6b', wolfDark: '#3c4049', deer: '#a97e4f',
    fire: '#ff9a2e', fireCore: '#ffd94a', ember: '#ff6a1e',
    hudBg: 'rgba(10,16,24,0.72)', hudLine: 'rgba(255,255,255,0.16)',
    hp: '#e84a4a', hunger: '#f2a541', stamina: '#5ec97a',
    text: '#f4ead8', muted: '#b8ab90',
  },
};
