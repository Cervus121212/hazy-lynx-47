// The player: Wren, last warden of Embervale. Movement, vitals
// (health / hunger / stamina), the axe swing and eating.
import { CFG } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, face: 0, // facing angle, radians
    moving: false, sprinting: false,
    hp: CFG.player.hp, hunger: CFG.player.hunger, stamina: CFG.player.stamina,
    axeTimer: 0, axeAngle: 0, hurtFlash: 0, eatFlash: 0,
    torch: false, // crafted a torch: portable light
    dead: false,
    inv: { wood: 0, stone: 0, fiber: 0, berry: 0, raw: 0, cooked: 0 },
    stats: { gathered: 0, built: 0, wolvesSlain: 0, deerSlain: 0, eaten: 0, daysLived: 0 },

    reset(x2, y2) {
      this.x = x2; this.y = y2; this.vx = 0; this.vy = 0; this.face = 0;
      this.hp = CFG.player.hp; this.hunger = CFG.player.hunger;
      this.stamina = CFG.player.stamina;
      this.axeTimer = 0; this.hurtFlash = 0; this.eatFlash = 0;
      this.torch = false; this.dead = false;
      this.inv = { wood: 0, stone: 0, fiber: 0, berry: 0, raw: 0, cooked: 0 };
      this.stats = { gathered: 0, built: 0, wolvesSlain: 0, deerSlain: 0, eaten: 0, daysLived: 0 };
    },

    add(item, n) {
      this.inv[item] = (this.inv[item] || 0) + n;
      this.stats.gathered += n;
    },

    eat(item) {
      const food = CFG.food[item];
      if (!food || (this.inv[item] || 0) <= 0) return false;
      this.inv[item] -= 1;
      this.hunger = Math.min(100, this.hunger + food.hunger);
      this.hp = Math.min(100, Math.max(0, this.hp + food.hp));
      this.stats.eaten += 1;
      this.eatFlash = 0.5;
      return true;
    },

    hurt(n) {
      if (this.dead) return;
      this.hp -= n;
      this.hurtFlash = 0.45;
      if (this.hp <= 0) { this.hp = 0; this.dead = true; }
    },

    // One fixed step. `move` is a normalized {x,y} from input; `wantSprint`
    // from Shift; `nearFire` / `nearShelter` from the structure list.
    update(dt, move, wantSprint, nearFire, nearShelter, isNight) {
      if (this.dead) return;
      const P = CFG.player;
      const wantMove = move.x !== 0 || move.y !== 0;
      this.moving = wantMove;
      this.sprinting = wantMove && wantSprint && this.stamina > P.staminaMinSprint * 0.4;
      const speed = this.sprinting ? P.sprint : P.walk;
      this.vx = move.x * speed; this.vy = move.y * speed;
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.x = Math.max(24, Math.min(CFG.world.w - 24, this.x));
      this.y = Math.max(24, Math.min(CFG.world.h - 24, this.y));
      if (wantMove) this.face = Math.atan2(move.y, move.x);

      // Stamina: sprint spends it, standing still earns it back.
      if (this.sprinting) this.stamina = Math.max(0, this.stamina - P.staminaDrain * dt);
      else this.stamina = Math.min(100, this.stamina + P.staminaRegen * dt * (wantMove ? 0.5 : 1));

      // Hunger always ticks; sprinting burns faster.
      this.hunger = Math.max(0, this.hunger - P.hungerDrain * dt * (this.sprinting ? P.hungerSprintMult : 1));
      if (this.hunger <= 0) this.hp = Math.max(0, this.hp - P.starveDrain * dt);

      // Cold: night away from fire bites. Shelter nearby mends.
      if (isNight && !nearFire) this.hp = Math.max(0, this.hp - P.coldDrain * dt);
      if (nearShelter && !this.dead) this.hp = Math.min(100, this.hp + P.shelterRegen * dt);
      if (this.hp <= 0) { this.hp = 0; this.dead = true; }

      if (this.axeTimer > 0) this.axeTimer -= dt;
      if (this.hurtFlash > 0) this.hurtFlash -= dt;
      if (this.eatFlash > 0) this.eatFlash -= dt;
    },

    swing() {
      if (this.axeTimer > 0 || this.dead) return false;
      this.axeTimer = CFG.player.axeCooldown;
      this.axeAngle = this.face;
      return true;
    },
    axeActive() { return this.axeTimer > CFG.player.axeCooldown * 0.45; },
  };
}
