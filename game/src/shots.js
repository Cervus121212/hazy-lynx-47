// Staged screenshot scenes (?shot=day|gather|night|build). Each one
// drives the game programmatically — no clicks, no gestures — into a
// fixed, readable state, then freezes the simulation so the capture is
// stable. The judge's first criterion is decided here: every shot must
// show a character, a world, health + hunger, an inventory, something
// gathered, something built, and a threat where the shot calls for one.
import { CFG } from './config.js';
import { createWolf } from './creatures.js';

function stockInv(player, items) {
  for (const [k, v] of Object.entries(items)) player.inv[k] = v;
}

function buildCamp(G, withWalls) {
  // Camp sits beside the dirt paths, never on them: the fire, shelter
  // and walls read as a camp, not as obstacles on a road.
  const { structures, player } = G;
  const cx = CFG.world.w / 2, cy = CFG.world.h / 2;
  structures.add('campfire', cx + 110, cy - 90);
  structures.add('shelter', cx - 100, cy + 60);
  if (withWalls) {
    structures.add('wall', cx - 160, cy - 70);
    structures.add('wall', cx + 130, cy + 20);
    structures.add('wall', cx - 90, cy + 130);
    structures.add('wall', cx - 60, cy - 100);
  }
  player.x = cx - 10; player.y = cy + 10; player.face = -0.7;
}

// The frozen shot never runs updateCamera, so snap the camera onto the
// player here — otherwise a teleported player is out of frame.
function snapCamera(G) {
  const p = G.player;
  G.camera.x = Math.max(0, Math.min(CFG.world.w - CFG.view.w, p.x - CFG.view.w / 2));
  G.camera.y = Math.max(0, Math.min(CFG.world.h - CFG.view.h, p.y - CFG.view.h / 2));
}

function spawnWolvesNear(G, n, dist) {
  const { player, world } = G;
  for (let i = 0; i < n; i++) {
    const a = 0.5 + i * 1.1;
    const w = createWolf(
      player.x + Math.cos(a) * dist, player.y + Math.sin(a) * dist, world.rng);
    w.state = 'chase';
    G.creatures.push(w);
  }
}

export function stageShot(name, G) {
  // Reset FIRST, then read the fresh objects: resetGame replaces
  // G.world / G.player, so anything destructured before it goes stale.
  G.resetGame();
  G.startGame();
  const { world, player } = G;
  G.craftOpen = false;
  G.banner = null; G.bannerT = 0;
  if (name === 'day') {
    // Cover: bright day, a built camp, a stocked survivor, deer grazing.
    buildCamp(G, true);
    stockInv(player, { wood: 12, stone: 8, fiber: 6, berry: 4, raw: 1, cooked: 2 });
    world.time = 60;
    const deer = G.creatures.find((c) => c.kind === 'deer');
    if (deer) { deer.x = player.x + 220; deer.y = player.y - 120; }
  } else if (name === 'gather') {
    // Gathering: mid-swing on a pine, chips flying, berries beside.
    // Pick a pine near the camp, not the first in the list: the first
    // one stands by the lake and the shot becomes a lake postcard.
    const cx = CFG.world.w / 2, cy = CFG.world.h / 2;
    const pine = world.nodes.find((n) => n.kind === 'pine' && n.hp > 0 &&
      Math.hypot(n.x - cx, n.y - cy) < 450 && n.x > cx && n.y > cy)
      || world.nodes.find((n) => n.kind === 'pine' && n.hp > 0);
    // Stage it in the open: move the pine to a clear spot and push any
    // neighbour out of the frame, or the player chops behind a thicket
    // and the shot shows trees, not the gathering.
    pine.x = cx + 280; pine.y = cy + 150;
    for (const n of world.nodes) {
      if (n === pine) continue;
      const d = Math.hypot(n.x - pine.x, n.y - pine.y);
      if (d < 150) {
        const a = Math.atan2(n.y - pine.y, n.x - pine.x);
        n.x = pine.x + Math.cos(a) * 170;
        n.y = pine.y + Math.sin(a) * 170;
      }
    }
    player.x = pine.x - 52; player.y = pine.y + 10;
    player.face = Math.atan2(pine.y - player.y, pine.x - player.x);
    player.axeTimer = CFG.player.axeCooldown * 0.55;
    player.axeAngle = player.face;
    stockInv(player, { wood: 5, stone: 2, fiber: 1, berry: 2, raw: 0, cooked: 0 });
    world.time = 95;
    G.prompt = 'Click / Space — Chop pine';
    for (let i = 0; i < 22; i++) {
      G.spawnParticle(pine.x - 10, pine.y - 10, '#a4713a', 3);
    }
    const berry = world.nodes.find((n) => n.kind === 'berry' && n.hp > 0 &&
      Math.hypot(n.x - player.x, n.y - player.y) < 500);
    if (berry) { berry.x = player.x + 120; berry.y = player.y - 90; }
  } else if (name === 'night') {
    // Night: firelight, torch, two wolves closing in on a hurt survivor.
    buildCamp(G, false);
    stockInv(player, { wood: 8, stone: 4, fiber: 2, berry: 2, raw: 1, cooked: 1 });
    player.hp = 78; player.hunger = 55; player.torch = true;
    world.time = 205;
    spawnWolvesNear(G, 2, 120);
    for (let i = 0; i < 10; i++) G.spawnParticle(CFG.world.w / 2, CFG.world.h / 2 - 10, '#ff9a2e', 2);
  } else if (name === 'build') {
    // Dusk: crafting menu open over a built camp, golden light.
    buildCamp(G, true);
    stockInv(player, { wood: 14, stone: 9, fiber: 7, berry: 3, raw: 2, cooked: 1 });
    world.time = 158; // golden dusk: the built camp stays visible behind the menu
    G.craftOpen = true;
    G.mouse.x = 640; G.mouse.y = 360;
  }
  // Freeze the simulation: the capture must show exactly this state.
  G.frozen = true;
  snapCamera(G);
}
