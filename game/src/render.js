// All drawing: the world, day/night lighting, creatures, HUD, menus.
// Nothing here mutates game state; it only reads G.
import { CFG } from './config.js';
import { daylight, phaseOf } from './world.js';

const PAL = CFG.palette;
const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function blob(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 2, y - 2, w + 4, h + 4, 5); ctx.fill();
  ctx.fillStyle = '#222a33'; rr(ctx, x, y, w, h, 3); ctx.fill();
  ctx.fillStyle = color; rr(ctx, x, y, Math.max(0, w * Math.min(1, frac)), h, 3); ctx.fill();
  ctx.fillStyle = PAL.text;
  ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
  if (text !== undefined) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 8, y + h / 2 + 0.5);
  }
}

// ---------- world ----------

function drawTerrain(ctx, G, cam) {
  const { world } = G;
  const x0 = Math.max(0, cam.x - 40), y0 = Math.max(0, cam.y - 40);
  const x1 = Math.min(CFG.world.w, cam.x + CFG.view.w + 40);
  const y1 = Math.min(CFG.world.h, cam.y + CFG.view.h + 40);
  const light = daylight(world.time);
  const night = 1 - light;

  // Grass base with deterministic patches (small cells, close colours:
  // the ground should read as meadow, not a checkerboard).
  const cell = 32;
  for (let gy = Math.floor(y0 / cell) * cell; gy < y1; gy += cell) {
    for (let gx = Math.floor(x0 / cell) * cell; gx < x1; gx += cell) {
      const n = world.rng.noise2(gx * 0.02, gy * 0.02);
      let c = PAL.grassDay;
      if (n > 0.74) c = '#679049';
      else if (n < 0.2) c = '#55824a';
      ctx.fillStyle = c;
      ctx.fillRect(gx, gy, cell + 1, cell + 1);
      // Sparse grass tufts break the flat fill.
      if (n > 0.86) {
        ctx.strokeStyle = 'rgba(40,80,40,0.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(gx + 8, gy + 22); ctx.lineTo(gx + 10, gy + 14);
        ctx.moveTo(gx + 16, gy + 24); ctx.lineTo(gx + 18, gy + 15);
        ctx.moveTo(gx + 24, gy + 22); ctx.lineTo(gx + 26, gy + 16);
        ctx.stroke();
      }
    }
  }
  // Night tint on the ground itself.
  if (night > 0.05) {
    ctx.fillStyle = `rgba(16,26,48,${(night * 0.45).toFixed(3)})`;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }

  // Dirt paths.
  ctx.strokeStyle = PAL.dirt; ctx.lineCap = 'round';
  for (const p of world.paths) {
    ctx.lineWidth = 26;
    ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.stroke();
    ctx.strokeStyle = PAL.dirtDark; ctx.lineWidth = 20;
    ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2); ctx.stroke();
    ctx.strokeStyle = PAL.dirt;
  }

  // Lake with sandy shore and shimmer.
  const L = world.lake;
  ctx.fillStyle = '#c9b458';
  ctx.beginPath(); ctx.ellipse(L.x, L.y, L.rx + 14, L.ry + 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = night > 0.5 ? PAL.waterNight : PAL.water;
  ctx.beginPath(); ctx.ellipse(L.x, L.y, L.rx, L.ry, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const yy = L.y - 60 + i * 40 + Math.sin(G.animTime * 0.8 + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(L.x - 150 + i * 30, yy);
    ctx.quadraticCurveTo(L.x, yy + 6, L.x + 150 - i * 30, yy);
    ctx.stroke();
  }

  // Flowers.
  for (const f of world.flowers) {
    if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) continue;
    ctx.fillStyle = f.hue;
    ctx.beginPath(); ctx.arc(f.x, f.y - 4, 3.5, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2c5d33';
    ctx.fillRect(f.x - 1, f.y - 4, 2, 8);
  }
}

function drawPine(ctx, n, t) {
  const s = n.size, sway = Math.sin(t * 0.9 + n.sway) * 2 * s;
  ctx.fillStyle = PAL.trunk;
  ctx.fillRect(n.x - 4 * s, n.y - 6, 8 * s, 14 * s);
  ctx.fillStyle = PAL.pine;
  for (let i = 0; i < 3; i++) {
    const w = (34 - i * 8) * s, y = n.y - 8 - i * 18 * s, h = 26 * s;
    ctx.beginPath();
    ctx.moveTo(n.x + sway * (i + 1) * 0.3 - w / 2, y + h / 2);
    ctx.lineTo(n.x + sway * (i + 1) * 0.3, y - h / 2);
    ctx.lineTo(n.x + sway * (i + 1) * 0.3 + w / 2, y + h / 2);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = PAL.pineDark;
  ctx.beginPath();
  ctx.moveTo(n.x - 8 * s, n.y + 2); ctx.lineTo(n.x, n.y - 14 * s); ctx.lineTo(n.x + 8 * s, n.y + 2);
  ctx.closePath(); ctx.fill();
}

function drawOak(ctx, n, t) {
  const s = n.size, sway = Math.sin(t * 0.7 + n.sway) * 1.5 * s;
  ctx.fillStyle = PAL.trunk;
  ctx.fillRect(n.x - 5 * s, n.y - 10, 10 * s, 20 * s);
  ctx.fillStyle = PAL.oak;
  blob(ctx, n.x + sway - 14 * s, n.y - 22 * s, 16 * s, 13 * s, PAL.oak);
  blob(ctx, n.x + sway + 14 * s, n.y - 22 * s, 16 * s, 13 * s, PAL.oak);
  blob(ctx, n.x + sway, n.y - 34 * s, 18 * s, 15 * s, PAL.oak);
  ctx.fillStyle = PAL.oakDark;
  blob(ctx, n.x + sway - 6 * s, n.y - 20 * s, 9 * s, 7 * s, PAL.oakDark);
  blob(ctx, n.x + sway + 8 * s, n.y - 30 * s, 8 * s, 6 * s, PAL.oakDark);
}

function drawRock(ctx, n) {
  ctx.save();
  ctx.translate(n.x, n.y); ctx.rotate(n.rot); ctx.scale(n.size, n.size);
  ctx.fillStyle = PAL.rockDark;
  ctx.beginPath();
  ctx.moveTo(-20, 8); ctx.lineTo(-12, -12); ctx.lineTo(4, -18); ctx.lineTo(20, -6); ctx.lineTo(16, 10); ctx.lineTo(-6, 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.rock;
  ctx.beginPath();
  ctx.moveTo(-16, 6); ctx.lineTo(-10, -10); ctx.lineTo(4, -14); ctx.lineTo(16, -4); ctx.lineTo(12, 8); ctx.lineTo(-6, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawBerry(ctx, n, t) {
  const s = n.size;
  ctx.fillStyle = '#3a6b2f';
  blob(ctx, n.x, n.y - 8 * s, 20 * s, 14 * s, '#3a6b2f');
  blob(ctx, n.x - 12 * s, n.y - 4 * s, 12 * s, 9 * s, '#467a38');
  blob(ctx, n.x + 12 * s, n.y - 4 * s, 12 * s, 9 * s, '#467a38');
  if (n.hp > 0) {
    ctx.fillStyle = '#c94f6d';
    const offs = [[-8, -14], [4, -18], [12, -10], [-2, -6], [9, -2]];
    for (const [ox, oy] of offs) {
      ctx.beginPath(); ctx.arc(n.x + ox * s, n.y + oy * s, 3.4 * s, 0, TAU); ctx.fill();
    }
  }
}

function drawFiber(ctx, n, t) {
  const s = n.size, sway = Math.sin(t * 1.4 + n.x * 0.1) * 3;
  ctx.strokeStyle = '#c9b458'; ctx.lineWidth = 2.5 * s; ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(n.x + i * 6 * s, n.y + 4);
    ctx.quadraticCurveTo(n.x + i * 6 * s + sway, n.y - 10 * s, n.x + i * 7 * s + sway * 1.6, n.y - 20 * s);
    ctx.stroke();
  }
}

function drawNode(ctx, n, t) {
  if (n.hp <= 0 && (n.kind === 'pine' || n.kind === 'oak' || n.kind === 'rock')) return; // felled/mined: stump only
  if (n.hp <= 0) { // picked bush: bare twigs
    ctx.strokeStyle = '#4a5a3a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(n.x - 8, n.y); ctx.lineTo(n.x - 4, n.y - 10);
    ctx.moveTo(n.x + 6, n.y); ctx.lineTo(n.x + 2, n.y - 12); ctx.stroke();
    return;
  }
  if (n.kind === 'pine') drawPine(ctx, n, t);
  else if (n.kind === 'oak') drawOak(ctx, n, t);
  else if (n.kind === 'rock') drawRock(ctx, n);
  else if (n.kind === 'berry') drawBerry(ctx, n, t);
  else if (n.kind === 'fiber') drawFiber(ctx, n, t);
  // Damage cracks on a worked node.
  if (n.hp < n.maxHp) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('×'.repeat(n.maxHp - n.hp), n.x, n.y - 46);
  }
}

function drawCampfire(ctx, s, t) {
  const fl = 1 + Math.sin(s.flicker) * 0.18 + Math.sin(s.flicker * 2.7) * 0.1;
  ctx.fillStyle = '#6e757e';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    blob(ctx, s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 6, 5, '#6e757e');
  }
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s.x - 12, s.y + 4); ctx.lineTo(s.x + 12, s.y - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s.x + 12, s.y + 4); ctx.lineTo(s.x - 12, s.y - 4); ctx.stroke();
  // Flame: three layered tongues.
  const flame = (w, h, color, dy) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(s.x - w / 2, s.y - 2);
    ctx.quadraticCurveTo(s.x - w * 0.28, s.y - h * 0.6, s.x + Math.sin(s.flicker * 1.3) * 3, s.y - h + dy);
    ctx.quadraticCurveTo(s.x + w * 0.28, s.y - h * 0.6, s.x + w / 2, s.y - 2);
    ctx.closePath(); ctx.fill();
  };
  flame(30 * fl, 44 * fl, PAL.fire, 0);
  flame(20 * fl, 32 * fl, '#ff7a1e', -2);
  flame(11 * fl, 20 * fl, PAL.fireCore, -3);
}

function drawWall(ctx, s) {
  ctx.fillStyle = '#7a5a34';
  rr(ctx, s.x - 26, s.y - 20, 52, 12, 6); ctx.fill();
  ctx.fillStyle = '#8a6b45';
  rr(ctx, s.x - 26, s.y - 8, 52, 12, 6); ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  rr(ctx, s.x - 26, s.y + 4, 52, 12, 6); ctx.fill();
  ctx.fillStyle = '#5d4023';
  ctx.fillRect(s.x - 26, s.y - 20, 4, 36);
  ctx.fillRect(s.x + 22, s.y - 20, 4, 36);
}

function drawShelter(ctx, s) {
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + 14, 34, 9, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#a8763e';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 12); ctx.lineTo(s.x, s.y - 34); ctx.lineTo(s.x + 34, s.y + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5f30';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 12); ctx.lineTo(s.x, s.y - 34); ctx.lineTo(s.x + 12, s.y + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2b1d12';
  ctx.beginPath();
  ctx.moveTo(s.x - 12, s.y + 12); ctx.lineTo(s.x, s.y - 12); ctx.lineTo(s.x + 12, s.y + 12);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d4023'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(s.x - 34, s.y + 12); ctx.lineTo(s.x, s.y - 34); ctx.lineTo(s.x + 34, s.y + 12); ctx.stroke();
}

function drawStructure(ctx, s, t) {
  if (s.id === 'campfire') drawCampfire(ctx, s, t);
  else if (s.id === 'wall') drawWall(ctx, s);
  else if (s.id === 'shelter') drawShelter(ctx, s);
}

function drawPlayer(ctx, p, t, aimAngle) {
  // Shadow.
  blob(ctx, p.x, p.y + 12, 15, 5, 'rgba(0,0,0,0.35)');
  const bob = p.moving ? Math.sin(t * 11) * 1.5 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // Cloak: hooded warden in deep violet.
  ctx.fillStyle = PAL.cloak;
  ctx.beginPath();
  ctx.moveTo(-11, 12); ctx.quadraticCurveTo(-13, -6, -7, -10);
  ctx.lineTo(7, -10); ctx.quadraticCurveTo(13, -6, 11, 12);
  ctx.closePath(); ctx.fill();
  // Belt + satchel.
  ctx.fillStyle = '#c9a35a'; ctx.fillRect(-11, 2, 22, 3);
  ctx.fillStyle = '#8a6b45'; ctx.fillRect(6, 4, 8, 8);
  // Hood + face.
  ctx.fillStyle = PAL.cloak;
  ctx.beginPath(); ctx.arc(0, -15, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = PAL.skin;
  ctx.beginPath(); ctx.arc(Math.cos(p.face) * 2, -15 + Math.sin(p.face) * 2, 6.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(Math.cos(p.face) * 2 + Math.cos(p.face - 0.5) * 3, -16 + Math.sin(p.face) * 2, 1.3, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(Math.cos(p.face) * 2 + Math.cos(p.face + 0.5) * 3, -14 + Math.sin(p.face) * 2, 1.3, 0, TAU); ctx.fill();
  // Axe: held out toward the aim, swinging on attack.
  const swing = p.axeActive() ? Math.sin((1 - p.axeTimer / CFG.player.axeCooldown) * Math.PI) * 1.1 : 0;
  const aa = aimAngle + (p.axeActive() ? -0.9 + (1 - p.axeTimer / CFG.player.axeCooldown) * 1.8 : 0) + swing * 0.2;
  const hx = Math.cos(aa) * 16, hy = Math.sin(aa) * 16;
  ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(Math.cos(aa) * 6, Math.sin(aa) * 6 - 4); ctx.lineTo(hx, hy - 4); ctx.stroke();
  ctx.fillStyle = '#c8ccd2';
  ctx.save(); ctx.translate(hx, hy - 4); ctx.rotate(aa);
  ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(12, -2); ctx.lineTo(12, 2); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  // Torch flame when equipped.
  if (p.torch) {
    const tx = -Math.cos(p.face) * 14, ty = -Math.sin(p.face) * 14 - 6;
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx, ty + 8); ctx.lineTo(tx, ty); ctx.stroke();
    const fl = 1 + Math.sin(t * 9 + p.x) * 0.15;
    ctx.fillStyle = PAL.fire;
    ctx.beginPath();
    ctx.moveTo(tx - 4, ty); ctx.quadraticCurveTo(tx, ty - 12 * fl, tx + 4, ty); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PAL.fireCore;
    ctx.beginPath(); ctx.arc(tx, ty - 3, 2.5, 0, TAU); ctx.fill();
  }
  ctx.restore();
  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(232,74,74,${(p.hurtFlash * 0.5).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y - 4, 20, 0, TAU); ctx.fill();
  }
}

function drawWolf(ctx, w, t) {
  blob(ctx, w.x, w.y + 10, 16, 5, 'rgba(0,0,0,0.35)');
  const dir = w.state === 'chase' ? 1 : Math.sin(t * 2 + w.x) > 0 ? 1 : -1;
  ctx.save(); ctx.translate(w.x, w.y);
  ctx.fillStyle = w.hitFlash > 0 ? '#aab' : PAL.wolf;
  ctx.beginPath(); ctx.ellipse(0, 0, 17, 10, 0, 0, TAU); ctx.fill();
  // Head + ears + snout.
  ctx.beginPath(); ctx.arc(15 * dir, -6, 9, 0, TAU); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(10 * dir, -13); ctx.lineTo(13 * dir, -21); ctx.lineTo(17 * dir, -13); ctx.closePath(); ctx.fill();
  ctx.fillStyle = PAL.wolfDark;
  ctx.beginPath(); ctx.ellipse(20 * dir, -4, 5, 3.5, 0, 0, TAU); ctx.fill();
  // Tail.
  ctx.strokeStyle = PAL.wolfDark; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-16, -2); ctx.quadraticCurveTo(-24, -8 + Math.sin(t * 5) * 3, -26, -14); ctx.stroke();
  // Eyes: red at night, amber by day.
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(16 * dir, -8, 1.8, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(12 * dir, -8, 1.8, 0, TAU); ctx.fill();
  ctx.restore();
  if (w.growl > 0) {
    ctx.fillStyle = '#ffd94a'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', w.x, w.y - 26);
  }
}

function drawDeer(ctx, d, t) {
  blob(ctx, d.x, d.y + 10, 14, 5, 'rgba(0,0,0,0.3)');
  const dir = Math.cos(d.angle) >= 0 ? 1 : -1;
  ctx.save(); ctx.translate(d.x, d.y);
  ctx.fillStyle = d.hitFlash > 0 ? '#e8c39a' : PAL.deer;
  ctx.beginPath(); ctx.ellipse(0, -2, 15, 9, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(13 * dir, -10, 7, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7a3b2e'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12 * dir, -16); ctx.lineTo(10 * dir, -24); ctx.moveTo(14 * dir, -16); ctx.lineTo(17 * dir, -23);
  ctx.stroke();
  ctx.strokeStyle = PAL.deer; ctx.lineWidth = 3;
  for (const lx of [-9, -3, 4, 9]) {
    ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx + Math.sin(t * 6 + lx) * 2, 12); ctx.stroke();
  }
  ctx.restore();
}

function drawPickup(ctx, p, t) {
  const bob = Math.sin(t * 4 + p.x) * 2;
  const item = CFG.items[p.item];
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = item.color;
  ctx.beginPath(); ctx.arc(p.x, p.y + bob, 6.5, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(item.name[0], p.x, p.y + bob + 0.5);
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.ttl);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- lighting, rain, vignette ----------

function drawLighting(ctx, G) {
  const { world, player, structures } = G;
  const light = daylight(world.time);
  const night = 1 - light;
  if (night <= 0.02) return;
  const w = CFG.view.w, h = CFG.view.h;
  ctx.save();
  ctx.fillStyle = `rgba(7,11,28,${(night * 0.62).toFixed(3)})`;
  ctx.fillRect(0, 0, w, h);
  // Punch light holes: additive radial gradients around fires, torch, player.
  ctx.globalCompositeOperation = 'lighter';
  const hole = (sx, sy, r, color, strength) => {
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, color.replace('A', strength.toFixed(2)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
  };
  const cam = G.camera;
  for (const s of structures.campfires()) {
    const sx = s.x - cam.x, sy = s.y - cam.y;
    if (sx < -260 || sx > w + 260 || sy < -260 || sy > h + 260) continue;
    const fl = 0.55 + Math.sin(s.flicker) * 0.08;
    hole(sx, sy, CFG.fire.lightRadius, `rgba(255,150,50,A)`, fl);
  }
  if (player.torch) {
    hole(player.x - cam.x, player.y - cam.y, CFG.torch.lightRadius, 'rgba(255,170,80,A)', 0.4);
  }
  // Faint moonlight around the player so the night is never pitch black.
  hole(player.x - cam.x, player.y - cam.y, 120, 'rgba(120,150,220,A)', 0.16);
  ctx.restore();
}

function drawRain(ctx, G) {
  if (!G.world.raining) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.4)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + G.animTime * 420) % (CFG.view.w + 40) - 20;
    const y = (i * 97 + G.animTime * 640) % (CFG.view.h + 40) - 20;
    ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 16);
  }
  ctx.stroke();
}

// ---------- HUD ----------

function drawHUD(ctx, G) {
  const { player, world } = G;
  const w = CFG.view.w;
  ctx.save();
  // Top-left vitals panel.
  ctx.fillStyle = PAL.hudBg; rr(ctx, 12, 12, 250, 96, 10); ctx.fill();
  ctx.strokeStyle = PAL.hudLine; ctx.lineWidth = 1; rr(ctx, 12, 12, 250, 96, 10); ctx.stroke();
  bar(ctx, 24, 24, 226, 18, player.hp / 100, PAL.hp, 'HP', `${Math.ceil(player.hp)}`);
  bar(ctx, 24, 50, 226, 18, player.hunger / 100, PAL.hunger, 'HUNGER', `${Math.ceil(player.hunger)}`);
  bar(ctx, 24, 76, 226, 18, player.stamina / 100, PAL.stamina, 'STAMINA', `${Math.ceil(player.stamina)}`);
  if (player.hunger < 25) {
    ctx.fillStyle = `rgba(242,165,65,${(0.5 + Math.sin(G.animTime * 6) * 0.4).toFixed(2)})`;
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Hungry! Press Q to eat', 24, 122);
  }

  // Top-centre: day + clock dial + weather.
  const cx = w / 2;
  ctx.fillStyle = PAL.hudBg; rr(ctx, cx - 110, 12, 220, 54, 10); ctx.fill();
  ctx.strokeStyle = PAL.hudLine; rr(ctx, cx - 110, 12, 220, 54, 10); ctx.stroke();
  const phase = phaseOf(world.time);
  ctx.fillStyle = PAL.text; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`DAY ${world.day} / 5`, cx - 38, 34);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = phase === 'night' ? '#9ab4e8' : phase === 'dusk' ? '#f2a541' : '#ffd94a';
  ctx.fillText(phase.toUpperCase(), cx - 38, 54);
  // Clock dial: sun/moon travels the arc over the day.
  const dcx = cx + 72, dcy = 39, dr = 17;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(dcx, dcy, dr, Math.PI, 0); ctx.stroke();
  const f = world.time / CFG.dayLength;
  const a = Math.PI + f * Math.PI;
  const sx = dcx + Math.cos(a) * dr, sy = dcy + Math.sin(a) * dr;
  ctx.fillStyle = phase === 'night' ? '#dfe8ff' : '#ffd94a';
  ctx.beginPath(); ctx.arc(sx, sy, 6, 0, TAU); ctx.fill();
  if (world.raining) {
    ctx.fillStyle = '#9ab4e8'; ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('rain', cx + 72, 66);
  }

  // Top-right: inventory hotbar.
  const slots = CFG.hotbar;
  const sw = 46, gap = 6, bw = slots.length * (sw + gap) + 8;
  const bx = w - bw - 12;
  ctx.fillStyle = PAL.hudBg; rr(ctx, bx, 12, bw, 58, 10); ctx.fill();
  ctx.strokeStyle = PAL.hudLine; rr(ctx, bx, 12, bw, 58, 10); ctx.stroke();
  slots.forEach((item, i) => {
    const x = bx + 4 + i * (sw + gap), y = 16;
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(ctx, x, y, sw, 50, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; rr(ctx, x, y, sw, 50, 6); ctx.stroke();
    ctx.fillStyle = CFG.items[item].color;
    ctx.beginPath(); ctx.arc(x + sw / 2, y + 15, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = PAL.text; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${player.inv[item] || 0}`, x + sw / 2, y + 36);
    ctx.fillStyle = PAL.muted; ctx.font = '8px system-ui, sans-serif';
    ctx.fillText(CFG.items[item].name.toUpperCase(), x + sw / 2, y + 47);
  });

  // Bottom-left: objective.
  ctx.fillStyle = PAL.hudBg; rr(ctx, 12, CFG.view.h - 52, 330, 40, 10); ctx.fill();
  ctx.fillStyle = PAL.text; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  const obj = player.dead ? 'You fell in Embervale…' :
    world.day >= CFG.winDay ? 'The dawn breaks — you survived!' :
    phase === 'night' ? 'Night: stay by the fire, watch the dark' :
    phase === 'dusk' ? 'Dusk: finish building, the wolves wake soon' :
    `Gather and build — survive until dawn of day ${CFG.winDay}`;
  ctx.fillText(obj, 24, CFG.view.h - 32);

  // Bottom-centre: context prompt.
  if (G.prompt) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    const tw = ctx.measureText(G.prompt).width;
    ctx.fillStyle = PAL.hudBg; rr(ctx, w / 2 - tw / 2 - 14, CFG.view.h - 52, tw + 28, 36, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
    ctx.fillText(G.prompt, w / 2, CFG.view.h - 29);
  }

  // Wolf warning.
  const threat = G.nearestWolf;
  if (threat && threat.dist < 340 && !player.dead) {
    ctx.fillStyle = `rgba(232,74,74,${(0.75 + Math.sin(G.animTime * 8) * 0.25).toFixed(2)})`;
    ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText('! WOLVES NEAR !', w - 16, 96);
  }

  // Banner (dawn/dusk/night announcements).
  if (G.banner && G.bannerT > 0) {
    ctx.globalAlpha = Math.min(1, G.bannerT);
    ctx.fillStyle = 'rgba(10,16,24,0.72)';
    const tw = ctx.measureText(G.banner).width;
    rr(ctx, w / 2 - tw / 2 - 22, 92, tw + 44, 44, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.font = 'bold 20px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(G.banner, w / 2, 120);
    ctx.globalAlpha = 1;
  }

  // Hurt vignette + low HP pulse.
  if (player.hurtFlash > 0 || player.hp < 30) {
    const a = player.hurtFlash > 0 ? player.hurtFlash * 0.5 : 0.12 + Math.sin(G.animTime * 5) * 0.06;
    const g = ctx.createRadialGradient(w / 2, CFG.view.h / 2, CFG.view.h * 0.32, w / 2, CFG.view.h / 2, CFG.view.h * 0.75);
    g.addColorStop(0, 'rgba(200,30,30,0)');
    g.addColorStop(1, `rgba(200,30,30,${a.toFixed(2)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, CFG.view.h);
  }
  ctx.restore();
}

// ---------- screens ----------

function drawTitle(ctx, G) {
  const w = CFG.view.w, h = CFG.view.h;
  ctx.fillStyle = 'rgba(8,12,22,0.55)'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = PAL.fire;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(CFG.title, w / 2, 190);
  ctx.fillStyle = PAL.text;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText(CFG.subtitle, w / 2, 232);
  ctx.font = '15px system-ui, sans-serif'; ctx.fillStyle = PAL.muted;
  ctx.fillText(CFG.hero + ' — gather by day, build by dusk, survive the night.', w / 2, 268);
  ctx.fillText('Survive until the dawn of day 6. The wolves own the dark.', w / 2, 292);
  ctx.font = 'bold 16px system-ui, sans-serif'; ctx.fillStyle = PAL.text;
  const lines = [
    'WASD / Arrows — move      Shift — sprint      Mouse — aim',
    'Click / Space — swing axe      E — gather / cook      C — craft',
    'Q — eat      P — pause      M — mute',
  ];
  lines.forEach((l, i) => ctx.fillText(l, w / 2, 350 + i * 26));
  ctx.fillStyle = `rgba(255,233,168,${(0.6 + Math.sin(G.animTime * 3) * 0.4).toFixed(2)})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('— Press ENTER to begin —', w / 2, 470);
  ctx.fillStyle = PAL.muted; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original game. No network, no accounts — just you and the vale.', w / 2, 640);
}

function drawCraftMenu(ctx, G) {
  const w = CFG.view.w, h = CFG.view.h;
  ctx.fillStyle = 'rgba(6,10,18,0.6)'; ctx.fillRect(0, 0, w, h);
  const pw = 560, ph = 330, px = w / 2 - pw / 2, py = h / 2 - ph / 2;
  ctx.fillStyle = '#101825'; rr(ctx, px, py, pw, ph, 14); ctx.fill();
  ctx.strokeStyle = PAL.hudLine; ctx.lineWidth = 1.5; rr(ctx, px, py, pw, ph, 14); ctx.stroke();
  ctx.fillStyle = PAL.text; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Craft — what will you build?', px + 24, py + 40);
  ctx.fillStyle = PAL.muted; ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Keys 1–4 or click a recipe. C closes.', px + 24, py + 62);
  G.craftRects = [];
  CFG.recipes.forEach((r, i) => {
    const y = py + 84 + i * 58;
    const afford = canAffordCheck(G, r);
    const hover = G.mouse.x >= px + 16 && G.mouse.x <= px + pw - 16 && G.mouse.y >= y && G.mouse.y <= y + 50;
    ctx.fillStyle = hover ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)';
    rr(ctx, px + 16, y, pw - 32, 50, 8); ctx.fill();
    ctx.strokeStyle = afford ? 'rgba(94,201,122,0.6)' : 'rgba(232,74,74,0.45)';
    rr(ctx, px + 16, y, pw - 32, 50, 8); ctx.stroke();
    ctx.fillStyle = afford ? PAL.text : '#8a7f6a';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, px + 30, y + 20);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = PAL.muted;
    ctx.fillText(r.desc, px + 30, y + 40);
    const cost = Object.entries(r.cost).map(([it, n]) => `${n} ${CFG.items[it].name}`).join(' + ');
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#5ec97a' : '#e84a4a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(cost, px + pw - 30, y + 30);
    ctx.textAlign = 'left';
    G.craftRects.push({ x: px + 16, y, w: pw - 32, h: 50, recipe: r });
  });
}

function canAffordCheck(G, r) {
  return Object.entries(r.cost).every(([item, n]) => (G.player.inv[item] || 0) >= n);
}

function drawEnd(ctx, G, won) {
  const w = CFG.view.w, h = CFG.view.h;
  ctx.fillStyle = won ? 'rgba(20,40,20,0.72)' : 'rgba(30,8,10,0.72)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd94a' : '#e84a4a';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? 'THE VALE IS YOURS' : 'THE VALE CLAIMS YOU', w / 2, 220);
  ctx.fillStyle = PAL.text; ctx.font = '18px Georgia, serif';
  ctx.fillText(won
    ? 'Dawn breaks on day 6. Wren kept the fire — and the fire kept Wren.'
    : 'Wren fell in Embervale. The wolves eat well tonight.', w / 2, 262);
  const s = G.player.stats;
  ctx.font = 'bold 16px system-ui, sans-serif';
  const lines = [
    `Days survived: ${G.world.day}      Gathered: ${s.gathered}      Built: ${s.built}`,
    `Wolves slain: ${s.wolvesSlain}      Deer hunted: ${s.deerSlain}      Meals eaten: ${s.eaten}`,
  ];
  lines.forEach((l, i) => ctx.fillText(l, w / 2, 330 + i * 28));
  ctx.fillStyle = `rgba(255,233,168,${(0.6 + Math.sin(G.animTime * 3) * 0.4).toFixed(2)})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('— Press ENTER to play again —', w / 2, 440);
}

function drawPaused(ctx, G) {
  ctx.fillStyle = 'rgba(6,10,18,0.6)'; ctx.fillRect(0, 0, CFG.view.w, CFG.view.h);
  ctx.fillStyle = PAL.text; ctx.font = 'bold 40px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('Paused', CFG.view.w / 2, CFG.view.h / 2 - 10);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = PAL.muted;
  ctx.fillText('P — resume      M — mute      Enter — restart', CFG.view.w / 2, CFG.view.h / 2 + 28);
}

// ---------- main entry ----------

export function render(ctx, G) {
  const w = CFG.view.w, h = CFG.view.h;
  const cam = G.camera;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  drawTerrain(ctx, G, cam);

  // Painter's order: everything that stands on the ground, by y.
  const drawables = [];
  for (const n of G.world.nodes) drawables.push({ y: n.y, f: () => drawNode(ctx, n, G.animTime) });
  for (const s of G.structures.list) drawables.push({ y: s.y + 10, f: () => drawStructure(ctx, s, G.animTime) });
  for (const c of G.creatures) {
    if (c.dead) continue;
    drawables.push({ y: c.y, f: () => (c.kind === 'wolf' ? drawWolf(ctx, c, G.animTime) : drawDeer(ctx, c, G.animTime)) });
  }
  for (const p of G.pickups.list) drawables.push({ y: p.y, f: () => drawPickup(ctx, p, G.animTime) });
  drawables.push({ y: G.player.y, f: () => drawPlayer(ctx, G.player, G.animTime, G.aimAngle) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();
  drawParticles(ctx, G.particles);
  ctx.restore();

  drawLighting(ctx, G);
  drawRain(ctx, G);
  if (G.mode === 'play' || G.mode === 'paused' || G.mode === 'over' || G.mode === 'win') drawHUD(ctx, G);
  if (G.mode === 'title') drawTitle(ctx, G);
  if (G.mode === 'paused') drawPaused(ctx, G);
  if (G.craftOpen && G.mode === 'play') drawCraftMenu(ctx, G);
  if (G.mode === 'over') drawEnd(ctx, G, false);
  if (G.mode === 'win') drawEnd(ctx, G, true);
}
