// Playtest + screenshots for EMBERVALE. Serves game/ itself.
//   node tools/test.mjs         (screenshots + live playtest)
//   node tools/test.mjs shots   (screenshots only)
//   node tools/test.mjs play    (live playtest only)
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { statSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/misty-fox-27/node_modules/playwright-core');

const BASE = 'http://localhost:8080';
const EXE = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const mode = process.argv[2] || 'all';
const errors = [];
const netErrors = [];

async function serve() {
  const srv = spawn('node', ['serve.ts'], { cwd: new URL('..', import.meta.url).pathname });
  await new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('server did not start')), 15000);
    srv.stdout.on('data', (d) => { if (String(d).includes('game/ is on')) { clearTimeout(t); res(); } });
    srv.stderr.on('data', (d) => errors.push(`server stderr: ${String(d).trim()}`));
  });
  return srv;
}

async function newPage(browser) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('request', (req) => {
    if (!req.url().startsWith(BASE)) netErrors.push(req.url());
  });
  return page;
}

const SHOTS = [
  ['day', '1-day.jpg'],
  ['gather', '2-gather.jpg'],
  ['night', '3-night.jpg'],
  ['build', '4-build.jpg'],
];

async function takeShots(browser) {
  for (const [shot, file] of SHOTS) {
    const page = await newPage(browser);
    await page.goto(`${BASE}/?shot=${shot}&seed=7`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `screenshots/${file}`, type: 'jpeg', quality: 85 });
    const size = statSync(`screenshots/${file}`).size;
    const st = await page.evaluate(() => {
      const G = window.__game;
      return { mode: G.mode, day: G.world.day, phase: G.world.time, hp: Math.round(G.player.hp), inv: G.player.inv, structures: G.structures.list.map((s) => s.id), wolves: G.creatures.filter((c) => c.kind === 'wolf').length };
    });
    console.log(`shot ${shot} -> ${file} ${size}B (limit 262144) state=${JSON.stringify(st)}`);
    if (size > 262144) errors.push(`screenshot ${file} over 256 KiB: ${size}`);
    await page.close();
  }
}

async function playtest(browser) {
  const page = await newPage(browser);
  await page.goto(`${BASE}/?seed=42`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const fail = (msg) => { console.log(`FAIL: ${msg}`); errors.push(msg); };
  const ok = (msg) => console.log(`ok: ${msg}`);

  let s = await page.evaluate(() => window.__game.mode);
  if (s !== 'title') fail(`expected title screen, got ${s}`); else ok('title screen shows');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  s = await page.evaluate(() => window.__game.mode);
  if (s !== 'play') fail(`expected play after Enter, got ${s}`); else ok('Enter starts the game');

  // Walk: hold D, position must change.
  const x0 = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('d');
  await page.waitForTimeout(800);
  await page.keyboard.up('d');
  const x1 = await page.evaluate(() => window.__game.player.x);
  if (x1 <= x0 + 20) fail(`player did not move (x ${x0} -> ${x1})`); else ok(`movement works (x ${x0.toFixed(0)} -> ${x1.toFixed(0)})`);

  // Chop: teleport beside a pine, wait for the camera to catch up, then
  // click exactly on the pine's screen position. Node hp must drop.
  const chop = await page.evaluate(() => {
    const G = window.__game;
    const pine = G.world.nodes.find((n) => n.kind === 'pine' && n.hp > 0);
    G.player.x = pine.x - 50; G.player.y = pine.y + 8;
    G.player.face = Math.atan2(pine.y - G.player.y, pine.x - G.player.x);
    G.aimAngle = G.player.face;
    return { hpBefore: pine.hp, px: pine.x, py: pine.y };
  });
  await page.waitForTimeout(1000); // camera lerps onto the player
  const scr = await page.evaluate(({ px, py }) => {
    const G = window.__game;
    return { x: px - G.camera.x, y: py - G.camera.y };
  }, { px: chop.px, py: chop.py });
  await page.mouse.move(scr.x, scr.y);
  await page.waitForTimeout(200);
  await page.mouse.click(scr.x, scr.y); // click swings the axe at the pine
  await page.waitForTimeout(600);
  const chopAfter = await page.evaluate(({ px, py }) => {
    const G = window.__game;
    const pine = G.world.nodes.find((n) => n.x === px && n.y === py);
    return { hp: pine ? pine.hp : -1, pickups: G.pickups.list.length, invWood: G.player.inv.wood };
  }, { px: chop.px, py: chop.py });
  console.log(`chop: hp ${chop.hpBefore} -> ${chopAfter.hp}, pickups=${chopAfter.pickups}, wood=${chopAfter.invWood}`);
  if (chopAfter.hp >= chop.hpBefore) fail(`axe swing did not damage the pine (hp ${chop.hpBefore} -> ${chopAfter.hp})`);
  else ok(`axe chops the pine (hp ${chop.hpBefore} -> ${chopAfter.hp})`);

  // Craft: grant resources, open the menu, craft a campfire with key 1.
  await page.evaluate(() => {
    const G = window.__game;
    G.player.inv.wood = 10; G.player.inv.stone = 5; G.player.inv.fiber = 5;
  });
  await page.keyboard.press('c');
  await page.waitForTimeout(300);
  let craftOpen = await page.evaluate(() => window.__game.craftOpen);
  if (!craftOpen) fail('craft menu did not open with C'); else ok('craft menu opens');
  await page.keyboard.press('1');
  await page.waitForTimeout(300);
  const built = await page.evaluate(() => window.__game.structures.list.map((x) => x.id));
  if (!built.includes('campfire')) fail(`campfire not built: ${JSON.stringify(built)}`); else ok(`campfire built: ${JSON.stringify(built)}`);
  await page.keyboard.press('c');

  // Dusk: jump the clock, wolves must spawn.
  await page.evaluate(() => { const G = window.__game; G.world.time = 178; G.prevPhase = 'day'; });
  await page.waitForTimeout(2500);
  const wolves = await page.evaluate(() => window.__game.creatures.filter((c) => c.kind === 'wolf').length);
  if (wolves < 1) fail('no wolves spawned at dusk'); else ok(`${wolves} wolves spawned at dusk`);

  // Night cold: far from fire, HP must fall.
  await page.evaluate(() => {
    const G = window.__game;
    G.world.time = 205; G.player.x = 200; G.player.y = 200; G.player.hp = 80;
  });
  await page.waitForTimeout(3000);
  const hpCold = await page.evaluate(() => window.__game.player.hp);
  if (hpCold >= 80) fail(`no cold drain at night away from fire (hp ${hpCold})`); else ok(`cold drains HP at night (80 -> ${hpCold.toFixed(1)})`);

  // Eat: berry restores hunger.
  const eat = await page.evaluate(() => {
    const G = window.__game;
    G.player.inv.berry = 2; G.player.hunger = 50;
    return { before: G.player.hunger };
  });
  await page.keyboard.press('q');
  await page.waitForTimeout(300);
  const hungerAfter = await page.evaluate(() => window.__game.player.hunger);
  if (hungerAfter <= eat.before) fail(`eating did not restore hunger (${eat.before} -> ${hungerAfter})`); else ok(`eating restores hunger (${eat.before} -> ${hungerAfter.toFixed(1)})`);

  // Pause / resume.
  await page.keyboard.press('p');
  await page.waitForTimeout(300);
  let m = await page.evaluate(() => window.__game.mode);
  if (m !== 'paused') fail(`P did not pause (mode ${m})`);
  await page.keyboard.press('p');
  await page.waitForTimeout(300);
  m = await page.evaluate(() => window.__game.mode);
  if (m !== 'play') fail(`P did not resume (mode ${m})`); else ok('pause/resume works');

  // Death: HP to 1 + starve must end the game.
  await page.evaluate(() => { const G = window.__game; G.player.hp = 1; G.player.hunger = 0; });
  await page.waitForTimeout(2500);
  m = await page.evaluate(() => window.__game.mode);
  if (m !== 'over') fail(`death did not end the game (mode ${m})`); else ok('game over on death');

  // Restart from the over screen.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  m = await page.evaluate(() => window.__game.mode);
  const hp2 = await page.evaluate(() => window.__game.player.hp);
  if (m !== 'play' || hp2 < 100) fail(`restart failed (mode ${m}, hp ${hp2})`); else ok('restart works, HP back to 100');

  // Win: jump to the last seconds of day 5; dawn of day 6 must win.
  await page.evaluate(() => { const G = window.__game; G.world.day = 5; G.world.time = 239.2; G.prevDay = 5; });
  await page.waitForTimeout(2000);
  m = await page.evaluate(() => window.__game.mode);
  if (m !== 'win') fail(`dawn of day 6 did not win (mode ${m})`); else ok('surviving to dawn of day 6 wins the game');

  await page.close();
}

const srv = await serve();
const browser = await chromium.launch({ executablePath: EXE, args: ['--no-sandbox'] });
try {
  if (mode === 'all' || mode === 'shots') await takeShots(browser);
  if (mode === 'all' || mode === 'play') await playtest(browser);
} finally {
  await browser.close();
  srv.kill();
}
console.log(`console/page errors: ${errors.length}`);
for (const e of errors) console.log(`  ${e}`);
console.log(`off-origin network requests: ${netErrors.length}`);
for (const u of netErrors) console.log(`  ${u}`);
if (errors.length > 0 || netErrors.length > 0) process.exitCode = 1;
else console.log('PLAYTEST PASS');
