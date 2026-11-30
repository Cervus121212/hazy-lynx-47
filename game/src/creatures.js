// Creatures: wolves (the night's threat) and deer (skittish prey).
// Both are simple state machines: wander / chase or flee / attack / dead.
import { CFG } from './config.js';

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWolf(x, y, rng) {
  return {
    kind: 'wolf', x, y, hp: CFG.wolf.hp, radius: CFG.wolf.radius,
    state: 'stalk', // stalk | chase | attack | dead
    biteTimer: 0, wanderAngle: rng.range(0, 6.28), wanderTimer: rng.range(1, 3),
    growl: 0, hitFlash: 0, dead: false,
    update(dt, player, structures, rng) {
      if (this.dead) return;
      const W = CFG.wolf;
      const d = dist(this.x, this.y, player.x, player.y);
      if (this.biteTimer > 0) this.biteTimer -= dt;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      if (this.growl > 0) this.growl -= dt;

      // A lit campfire holds wolves at bay: they circle it, they do not cross it.
      // `structures` is the structure store, not its list.
      const nearFire = structures.list.some((s) => s.id === 'campfire' &&
        dist(this.x, this.y, s.x, s.y) < CFG.fire.warmthRadius + 40);

      if (player.dead) { this.state = 'stalk'; }
      else if (d < W.attackRange) { this.state = 'attack'; }
      else if (d < W.chaseRange && !nearFire) { this.state = 'chase'; }
      else { this.state = 'stalk'; }

      let mx = 0, my = 0;
      if (this.state === 'chase') {
        const a = Math.atan2(player.y - this.y, player.x - this.x);
        mx = Math.cos(a); my = Math.sin(a);
        if (this.growl <= 0 && d < 220) this.growl = 0.6;
      } else if (this.state === 'stalk') {
        this.wanderTimer -= dt;
        if (this.wanderTimer <= 0) {
          this.wanderTimer = rng.range(1.5, 4);
          this.wanderAngle = rng.range(0, 6.28);
        }
        // Stalking wolves drift toward the player slowly, unless a fire blocks them.
        const a = nearFire
          ? Math.atan2(this.y - player.y, this.x - player.x)
          : Math.atan2(player.y - this.y, player.x - this.x) * 0.4 + this.wanderAngle * 0.6;
        mx = Math.cos(a) * 0.35; my = Math.sin(a) * 0.35;
      }
      const sp = this.state === 'chase' ? W.speed : W.speed * 0.35;
      this.x += mx * sp * dt; this.y += my * sp * dt;
      this.x = Math.max(20, Math.min(CFG.world.w - 20, this.x));
      this.y = Math.max(20, Math.min(CFG.world.h - 20, this.y));

      if (this.state === 'attack' && this.biteTimer <= 0 && !player.dead) {
        this.biteTimer = W.biteCooldown;
        player.hurt(W.bite);
      }
    },
    hurt(n) {
      this.hp -= n; this.hitFlash = 0.25;
      if (this.hp <= 0) { this.hp = 0; this.dead = true; this.state = 'dead'; }
    },
  };
}

export function createDeer(x, y, rng) {
  return {
    kind: 'deer', x, y, hp: CFG.deer.hp, radius: CFG.deer.radius,
    state: 'graze', fleeTimer: 0, angle: rng.range(0, 6.28), timer: rng.range(1, 4),
    hitFlash: 0, dead: false,
    update(dt, player, rng) {
      if (this.dead) return;
      const d = dist(this.x, this.y, player.x, player.y);
      if (this.hitFlash > 0) this.hitFlash -= dt;
      this.timer -= dt;
      if (d < CFG.deer.fleeRange || this.state === 'flee') {
        this.state = 'flee';
        this.fleeTimer = 1.2;
        const a = Math.atan2(this.y - player.y, this.x - player.x);
        this.x += Math.cos(a) * CFG.deer.speed * dt;
        this.y += Math.sin(a) * CFG.deer.speed * dt;
      } else {
        this.state = 'graze';
        if (this.timer <= 0) {
          this.timer = rng.range(2, 6);
          this.angle = rng.range(0, 6.28);
        }
        this.x += Math.cos(this.angle) * 14 * dt;
        this.y += Math.sin(this.angle) * 14 * dt;
      }
      this.x = Math.max(20, Math.min(CFG.world.w - 20, this.x));
      this.y = Math.max(20, Math.min(CFG.world.h - 20, this.y));
    },
    hurt(n) {
      this.hp -= n; this.hitFlash = 0.25;
      if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    },
  };
}

// Spawn tonight's wolves at the world edge, away from the camp.
export function spawnWolves(world, day, rng) {
  const n = Math.min(CFG.wolf.spawnBase + (day - 1) * CFG.wolf.spawnPerDay, CFG.wolf.spawnCap);
  const wolves = [];
  for (let i = 0; i < n; i++) {
    const edge = rng.int(0, 3);
    const m = 70;
    let x, y;
    if (edge === 0) { x = rng.range(m, CFG.world.w - m); y = m; }
    else if (edge === 1) { x = rng.range(m, CFG.world.w - m); y = CFG.world.h - m; }
    else if (edge === 2) { x = m; y = rng.range(m, CFG.world.h - m); }
    else { x = CFG.world.w - m; y = rng.range(m, CFG.world.h - m); }
    wolves.push(createWolf(x, y, rng));
  }
  return wolves;
}

export function nearestThreat(creatures, x, y) {
  let best = null, bd = Infinity;
  for (const c of creatures) {
    if (c.dead || c.kind !== 'wolf') continue;
    const d = dist(c.x, c.y, x, y);
    if (d < bd) { bd = d; best = c; }
  }
  return best ? { creature: best, dist: bd } : null;
}
