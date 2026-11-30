// EMBERVALE — wiring: fixed-step loop, screens, combat, prompts,
// particles, camera, and the debug handles the playtest uses.
import { CFG } from './config.js';
import { makeRng } from './random.js';
import { createWorld, phaseOf } from './world.js';
import { createPlayer } from './player.js';
import { createDeer, spawnWolves, nearestThreat } from './creatures.js';
import { createPickups, nodeInReach, hitNode, creatureInReach } from './gather.js';
import { createStructures, craft } from './crafting.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '', 10) || ((Date.now() % 100000) + 7);
const SHOT = params.get('shot') || null;

const input = createInput(canvas);
const audio = createAudio();

const G = {
  mode: 'title', // title | play | paused | over | win
  seed: SEED,
  world: null, player: null, creatures: [], structures: null, pickups: null,
  particles: [],
  camera: { x: 0, y: 0 },
  animTime: 0,
  aimAngle: 0,
  prompt: null, banner: null, bannerT: 0,
  craftOpen: false, craftRects: [],
  nearestWolf: null,
  frozen: false, shotMode: !!SHOT,
  mouse: input.mouse,
  wolvesSpawnedDay: 0,
  prevPhase: 'day', prevDay: 1,
  framesRendered: 0,
};

function spawnParticle(x, y, color, size) {
  G.particles.push({
    x, y,
    vx: (Math.random() - 0.5) * 90, vy: -Math.random() * 70 - 10,
    age: 0, ttl: 0.6 + Math.random() * 0.4, color, size: size || 2.5,
  });
}
G.spawnParticle = spawnParticle;

function burst(x, y, color, n, size) {
  for (let i = 0; i < n; i++) spawnParticle(x, y, color, size);
}

function resetGame() {
  const seed = G.seed;
  G.world = createWorld(seed);
  G.player = createPlayer(CFG.world.w / 2, CFG.world.h / 2 + 60);
  G.structures = createStructures();
  G.pickups = createPickups();
  G.creatures = [];
  G.particles = [];
  const rng = makeRng(seed + 99);
  for (let i = 0; i < CFG.deer.count; i++) {
    G.creatures.push(createDeer(
      CFG.world.w / 2 + rng.range(-500, 500), CFG.world.h / 2 + rng.range(-400, 400), rng));
  }
  G.camera.x = G.player.x - CFG.view.w / 2;
  G.camera.y = G.player.y - CFG.view.h / 2;
  G.banner = null; G.bannerT = 0; G.craftOpen = false; G.prompt = null;
  G.wolvesSpawnedDay = 0; G.prevPhase = 'day'; G.prevDay = 1;
  G.frozen = false;
}
G.resetGame = resetGame;

function startGame() {
  audio.unlock();
  G.mode = 'play';
}
G.startGame = startGame;

function setBanner(text, dur) {
  G.banner = text; G.bannerT = dur || 3.2;
}

function updateCamera(dt) {
  const tx = G.player.x - CFG.view.w / 2;
  const ty = G.player.y - CFG.view.h / 2;
  const k = 1 - Math.exp(-dt * 6);
  G.camera.x += (tx - G.camera.x) * k;
  G.camera.y += (ty - G.camera.y) * k;
  G.camera.x = Math.max(0, Math.min(CFG.world.w - CFG.view.w, G.camera.x));
  G.camera.y = Math.max(0, Math.min(CFG.world.h - CFG.view.h, G.camera.y));
}

function trySwing() {
  const p = G.player;
  if (!p.swing()) return;
  audio.swing();
  // Creatures first: the axe answers danger before timber.
  const c = creatureInReach(G.creatures, p.x, p.y, p.face);
  if (c) {
    c.hurt(CFG.player.axeDamage);
    burst(c.x, c.y, '#e84a4a', 8, 3);
    audio.rockHit();
    if (c.dead) {
      if (c.kind === 'wolf') {
        p.stats.wolvesSlain += 1;
        G.pickups.spawn(c.x, c.y, 'raw', 1, G.world.rng);
        audio.wolfDie();
      } else {
        p.stats.deerSlain += 1;
        G.pickups.spawn(c.x, c.y, 'raw', 2, G.world.rng);
      }
    }
    return;
  }
  const n = nodeInReach(G.world.nodes, p.x, p.y, p.face);
  if (n) {
    const res = hitNode(n, G.pickups, G.world.rng);
    const col = n.kind === 'rock' ? '#9aa3ad' : n.kind === 'pine' || n.kind === 'oak' ? '#a4713a' : '#c9b458';
    burst(n.x, n.y - 8, col, res.broken ? 14 : 6, 3);
    if (n.kind === 'rock') audio.rockHit(); else audio.chop();
    if (res.broken && (n.kind === 'pine' || n.kind === 'oak' || n.kind === 'rock')) {
      // A felled tree leaves a stump marker: keep the node spent.
    }
    return;
  }
  // Whiff: nothing in reach.
}

function nearestNodeInReach() {
  const p = G.player;
  return nodeInReach(G.world.nodes, p.x, p.y, p.face);
}

function updatePrompt() {
  const p = G.player, w = G.world;
  G.prompt = null;
  if (G.mode !== 'play' || p.dead) return;
  const nearFire = G.structures.nearFire(p.x, p.y, CFG.fire.cookRange);
  if (nearFire && (p.inv.raw || 0) > 0) {
    G.prompt = 'E — Cook raw meat at the fire';
    return;
  }
  const n = nearestNodeInReach();
  if (n) {
    const label = { pine: 'Chop pine', oak: 'Chop oak', rock: 'Mine rock', berry: 'Pick berries', fiber: 'Gather fiber' }[n.kind];
    G.prompt = `Click / Space — ${label}`;
    return;
  }
  if (p.hunger < 60 && ((p.inv.cooked || 0) > 0 || (p.inv.berry || 0) > 0)) {
    G.prompt = 'Q — Eat something';
  }
}

function update(dt) {
  G.animTime += dt;
  if (G.bannerT > 0) G.bannerT -= dt;
  const w = G.world, p = G.player;

  if (G.mode === 'title') {
    // Attract mode: slow pan around the camp, deer grazing.
    const t = G.animTime * 0.05;
    G.camera.x = CFG.world.w / 2 - CFG.view.w / 2 + Math.cos(t) * 260;
    G.camera.y = CFG.world.h / 2 - CFG.view.h / 2 + Math.sin(t * 0.7) * 160;
    for (const c of G.creatures) if (c.kind === 'deer') c.update(dt, p, w.rng);
    return;
  }
  if (G.mode !== 'play' || G.frozen) {
    // Paused / frozen shot / end screens: particles settle, nothing else moves.
    updateParticles(dt);
    return;
  }

  // Day/night transitions.
  const phase = phaseOf(w.time);
  if (phase !== G.prevPhase) {
    if (phase === 'dusk') {
      setBanner('DUSK — the wolves wake soon', 3.5);
      audio.dusk();
      if (G.wolvesSpawnedDay !== w.day) {
        G.wolvesSpawnedDay = w.day;
        G.creatures.push(...spawnWolves(w, w.day, w.rng));
      }
    } else if (phase === 'night') {
      setBanner('NIGHT — stay by the fire', 3.5);
    }
    G.prevPhase = phase;
  }
  w.update(dt);
  if (w.day !== G.prevDay) {
    G.prevDay = w.day;
    p.stats.daysLived = w.day - 1;
    if (w.day >= CFG.winDay) {
      G.mode = 'win';
      audio.win();
      return;
    }
    setBanner(`DAWN — Day ${w.day}`, 3.5);
    audio.dawn();
  }
  w.regrow(dt);

  // Aim follows the mouse; movement follows the keys.
  const rect = canvas.getBoundingClientRect();
  const scaleX = CFG.view.w / rect.width, scaleY = CFG.view.h / rect.height;
  const mx = input.mouse.x * scaleX + G.camera.x;
  const my = input.mouse.y * scaleY + G.camera.y;
  input.mouse.worldX = mx; input.mouse.worldY = my;
  G.aimAngle = Math.atan2(my - p.y, mx - p.x);
  p.face = G.aimAngle;

  const nearFire = G.structures.nearFire(p.x, p.y, CFG.fire.warmthRadius);
  const nearShelter = G.structures.nearShelter(p.x, p.y);
  const isNight = phase === 'night';
  const move = input.moveVector();
  const hpBefore = p.hp;
  p.update(dt, move, input.held('Shift'), nearFire, nearShelter, isNight);
  if (p.hp < hpBefore && p.hurtFlash > 0.3) audio.hurt();
  // Walls block the player.
  const wall = G.structures.blocked(p.x, p.y, p.radius);
  if (wall) {
    const a = Math.atan2(p.y - wall.y, p.x - wall.x);
    p.x = wall.x + Math.cos(a) * (26 + p.radius);
    p.y = wall.y + Math.sin(a) * (26 + p.radius);
  }

  // Combat input.
  if (input.wasClicked() || input.wasPressed('Space')) trySwing();
  if (input.wasPressed('e')) {
    if (nearFire && (p.inv.raw || 0) > 0) {
      p.inv.raw -= 1; p.add('cooked', 1);
      audio.cook();
      burst(p.x, p.y - 10, '#ff9a2e', 6, 2.5);
    } else {
      trySwing();
    }
  }
  if (input.wasPressed('q')) {
    if (p.eat('cooked')) audio.eat();
    else if (p.eat('berry')) audio.eat();
    else if (p.eat('raw')) audio.eat();
  }

  // Crafting.
  if (input.wasPressed('c')) G.craftOpen = !G.craftOpen;
  if (G.craftOpen) {
    for (const r of CFG.recipes) {
      if (input.wasPressed(r.key)) tryCraft(r);
    }
    if (input.wasClicked()) {
      for (const cr of G.craftRects || []) {
        if (input.mouse.x >= cr.x && input.mouse.x <= cr.x + cr.w &&
            input.mouse.y >= cr.y && input.mouse.y <= cr.y + cr.h) {
          tryCraft(cr.recipe);
        }
      }
    }
  }

  // Creatures.
  for (const c of G.creatures) {
    if (c.dead) continue;
    if (c.kind === 'wolf') {
      c.update(dt, p, G.structures, w.rng);
      const wall2 = G.structures.blocked(c.x, c.y, c.radius);
      if (wall2) {
        const a = Math.atan2(c.y - wall2.y, c.x - wall2.x);
        c.x = wall2.x + Math.cos(a) * (26 + c.radius);
        c.y = wall2.y + Math.sin(a) * (26 + c.radius);
      }
      if (c.growl > 0.4 && c.growl < 0.45) audio.growl();
    } else {
      c.update(dt, p, w.rng);
    }
  }
  // Drop dead creatures once their loot is out.
  G.creatures = G.creatures.filter((c) => !c.dead);

  G.pickups.update(dt, p);
  G.structures.update(dt);
  updateParticles(dt);
  updateCamera(dt);
  updatePrompt();
  G.nearestWolf = nearestThreat(G.creatures, p.x, p.y);

  // Ambience: wind always, fire crackle near a fire.
  let nearFireDist = Infinity;
  for (const s of G.structures.campfires()) {
    nearFireDist = Math.min(nearFireDist, Math.hypot(s.x - p.x, s.y - p.y));
  }
  audio.ambience(dt, nearFireDist, w.raining);

  if (p.dead && G.mode === 'play') {
    G.mode = 'over';
    audio.lose();
  }

  // Global keys (pause only; Enter/Escape are handled once per frame).
  if (input.wasPressed('p')) G.mode = 'paused';
  if (input.wasPressed('m')) audio.toggleMute();
}

function tryCraft(recipe) {
  const res = craft(G.player, G.structures, recipe);
  if (res.ok) {
    audio.craft();
    if (res.built) burst(res.built.x, res.built.y - 10, '#ffd94a', 10, 3);
    else burst(G.player.x, G.player.y - 10, '#ffd94a', 8, 3);
  } else {
    setBanner(res.why, 2);
  }
}

function updateParticles(dt) {
  for (const pt of G.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  G.particles = G.particles.filter((pt) => pt.age < pt.ttl);
  // Campfire embers, alive while the game runs.
  if (G.mode === 'play' && !G.frozen) {
    for (const s of G.structures.campfires()) {
      if (Math.random() < dt * 8) {
        G.particles.push({
          x: s.x + (Math.random() - 0.5) * 14, y: s.y - 6,
          vx: (Math.random() - 0.5) * 12, vy: -30 - Math.random() * 30,
          age: 0, ttl: 0.9, color: Math.random() < 0.5 ? '#ff9a2e' : '#ffd94a', size: 2,
        });
      }
    }
  }
}

function handleGlobalKeys() {
  if (input.wasPressed('Enter')) {
    audio.unlock();
    if (G.mode === 'title') startGame();
    else if (G.mode === 'over' || G.mode === 'win') { resetGame(); startGame(); }
    else if (G.mode === 'paused') G.mode = 'play';
  }
  if (input.wasPressed('m')) audio.toggleMute();
  if (G.mode === 'paused' && input.wasPressed('p')) G.mode = 'play';
  if (G.mode === 'play' && input.wasPressed('Escape')) G.mode = 'paused';
}

// Fixed-step loop: simulation at 1/60 s, render every frame.
let last = performance.now();
let acc = 0;
const STEP = 1 / 60;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  handleGlobalKeys(); // once per frame: edge presses must not double-fire
  let n = 0;
  while (acc >= STEP && n < 5) {
    update(STEP);
    acc -= STEP;
    n += 1;
  }
  if (n === 5) acc = 0;
  render(ctx, G);
  G.framesRendered += 1;
  if (SHOT && G.framesRendered >= 3 && !window.__shotReady) {
    window.__shotReady = true;
  }
  input.endFrame();
  requestAnimationFrame(frame);
}

// Boot.
resetGame();
if (SHOT) {
  stageShot(SHOT, G);
  G.mode = 'play';
} else {
  G.mode = 'title';
}
window.__game = G;
window.__shotReady = false;
requestAnimationFrame(frame);
