// Gathering: hitting a node with the axe, its drops, and the pickups
// that fly out. Berry bushes and fiber tufts regrow; trees and rocks do not.
import { CFG } from './config.js';

export function createPickups() {
  return {
    list: [],
    spawn(x, y, item, n, rng) {
      for (let i = 0; i < n; i++) {
        const a = rng.range(0, 6.28), d = rng.range(6, 26);
        this.list.push({
          item, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
          vx: Math.cos(a) * 40, vy: Math.sin(a) * 40,
          age: 0, ttl: 25, magnet: false,
        });
      }
    },
    update(dt, player) {
      for (const p of this.list) {
        p.age += dt;
        const d = Math.hypot(player.x - p.x, player.y - p.y);
        if (d < 110) {
          // Magnet: close pickups drift to the player.
          const a = Math.atan2(player.y - p.y, player.x - p.x);
          p.vx += Math.cos(a) * 500 * dt; p.vy += Math.sin(a) * 500 * dt;
        }
        p.vx *= 0.9; p.vy *= 0.9;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (d < 24 && !player.dead) {
          player.add(p.item, 1);
          p.age = p.ttl; // collected
        }
      }
      this.list = this.list.filter((p) => p.age < p.ttl);
    },
  };
}

// The node nearest the player's axe tip, inside reach and arc.
export function nodeInReach(nodes, px, py, angle) {
  let best = null, bd = Infinity;
  for (const n of nodes) {
    if (n.hp <= 0) continue;
    const d = Math.hypot(n.x - px, n.y - py);
    if (d > CFG.player.axeReach + 26) continue;
    const a = Math.atan2(n.y - py, n.x - px);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > CFG.player.axeArc) continue;
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// One axe hit on a node: lose 1 hp, drop its loot when it breaks.
export function hitNode(node, pickups, rng) {
  node.hp -= 1;
  if (node.hp > 0) return { broken: false, drops: [] };
  const drops = CFG.nodes[node.kind].drops;
  for (const d of drops) pickups.spawn(node.x, node.y, d.item, d.n, rng);
  if (node.kind === 'berry') node.regrow = CFG.nodes.berry.regrow;
  if (node.kind === 'fiber') node.regrow = CFG.nodes.fiber.regrow;
  return { broken: true, drops };
}

// A creature inside the axe arc and reach.
export function creatureInReach(creatures, px, py, angle) {
  let best = null, bd = Infinity;
  for (const c of creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - px, c.y - py);
    if (d > CFG.player.axeReach + c.radius) continue;
    const a = Math.atan2(c.y - py, c.x - px);
    let diff = Math.abs(a - angle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > CFG.player.axeArc) continue;
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
