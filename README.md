# EMBERVALE — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Cervus121212/hazy-lynx-47/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Cervus121212/hazy-lynx-47/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

<!-- NOTE TO COORDINATOR: replace hazy-lynx-47 (2 places) with the random public repo name when the repo is created. -->

You are Wren, the last warden of Embervale. Gather by day, build by dusk,
survive the night — hold out until the dawn of day 6 and the vale is yours.

A complete top-down 2D survival game: a seeded open vale with pines, oaks,
rocks, berry bushes and a lake; a full day/night cycle with dusk and cold
nights; health, hunger and stamina; a six-slot inventory; gathering that
leads to crafting (campfire, torch, log wall, shelter); cooking at the
fire; wolves that hunt after dark and deer to hunt for meat; rain, firelight
and procedural WebAudio sound. Original idea, art, sounds and names.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No network, no build step, no assets to download — plain static files
under `game/`, ES modules, 2D canvas. Keyboard + mouse on desktop.

| Key | Action |
|---|---|
| WASD / Arrows | Move |
| Shift | Sprint |
| Mouse | Aim |
| Click / Space | Swing axe |
| E | Gather / cook at the fire |
| C | Crafting menu (1–4 craft) |
| Q | Eat |
| P | Pause |
| M | Mute |
| Enter | Start / restart |

## Files

One job each: `game/src/config.js` (tuning, palette, recipes),
`random.js` (seeded RNG), `world.js` (terrain, day/night, weather),
`player.js` (movement, vitals), `creatures.js` (wolf + deer AI),
`gather.js` (nodes, drops, pickups), `crafting.js` (recipes, structures),
`input.js` (keyboard + mouse), `render.js` (world, lighting, HUD, menus),
`audio.js` (procedural sound), `shots.js` (staged scenes), `main.js`
(loop, screens, wiring). Design notes in `DESIGN.md`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hb8k835f&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
