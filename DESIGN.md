# EMBERVALE — Survive the Long Night

A complete top-down 2D survival game. Original idea, art, sounds and names.
Built for make.fun bounty `best-survival-game-20261130-2200` ($100, top 50 paid).

## Pitch

You are Wren, the last warden of Embervale. Winter is coming and the wolves
own the night. Gather by day, build by dusk, survive the dark — hold out
until the dawn of day 6 and the vale is yours.

## Core loop (seconds)

Move (WASD/arrows) → chop trees, mine rocks, pick berries and fiber
(E or mouse click) → resources tick into the hotbar → craft (C menu:
campfire, torch, wall, shelter) → cook raw meat at the fire → eat to keep
hunger up → wolves come at night → swing the axe (click / Space) → meat.

## Session loop (minutes)

One day = 150 s day + 30 s dusk + 60 s night (240 s). Dawn advances the day
counter. Survive to the dawn of day 6 = win. Death (HP 0) = game over with
days survived and stats. A full win run is about 20 minutes.

## Systems and numbers

- **Health 100.** Wolf bite −10. Cold at night −2/s when more than 140 px
  from a lit campfire. Hunger at 0 drains −3 HP/s. Shelter nearby regens
  +2 HP/s. Berry +12 hunger, cooked meat +35 hunger and +8 HP.
- **Hunger 100.** Drains 0.42/s, ×1.6 while sprinting. Rain adds nothing.
- **Stamina 100.** Sprint drains 18/s, regens 14/s idle. Empty stamina =
  no sprint until 25.
- **Axe.** 12 damage, 0.38 s swing, 70 px reach, 100° arc. Wolf HP 30
  (3 hits), deer HP 20 (2 hits, drops 2 raw meat).
- **Wolves.** Spawn at dusk at the world edge: 2 + 1 per day, cap 6.
  Chase within 320 px, bite within 26 px (1 s cooldown). Drop 1 raw meat.
- **Cold.** At night, outside any campfire warmth radius (140 px) you
  freeze. The fire is the answer: build it before dusk.
- **Crafting.** Campfire 5 wood + 3 stone (light 220 px, warmth, cook).
  Torch 2 wood + 1 fiber (portable light 150 px). Wall 4 wood (blocks
  wolves). Shelter 8 wood + 4 fiber (regen nearby).
- **Weather.** Each day has a 25% rain chance: darker sky, rain streaks,
  patter sound. Fire still burns.
- **World.** 2600×1900 px, seeded (mulberry32, `?seed=N`): ~70 pines,
  40 oaks, 26 rocks, 30 berry bushes, 36 fiber tufts, a lake, a camp
  clearing at the centre. Camera follows the player.

## Controls

WASD / arrows move · Shift sprint · Mouse aim, click or Space swing axe ·
E gather / pick up / cook · C crafting menu (1–4 craft, click also works) ·
P pause · M mute · Enter start / restart.

## Judging targets (bounty criteria)

Screenshots must show at a glance: a character in a world with day AND
night, health + hunger readouts, a small inventory, something gathered AND
something built, and a threat on screen. Four staged shots (`?shot=`):
`day` (cover: camp with fire, shelter, walls in daylight), `gather`
(chopping a pine, chips flying), `night` (campfire glow, torch, two wolves
closing in), `build` (dusk, crafting menu open over a built camp).

## Tech

Plain 2D canvas, ES modules, no library, no network, no build step.
All art is drawn in code; all sound is procedural WebAudio. Fixed 1/60 s
timestep, seeded RNG, deterministic `?shot=` scenes. `window.__game`
exposes the live state for playtests; `window.__shotReady` signals a
staged screenshot is rendered.

Files, one job each: `game/src/config.js` (tuning, palette, recipes),
`random.js` (seeded RNG), `world.js` (terrain, day/night clock, weather),
`player.js` (movement, vitals), `creatures.js` (wolf + deer AI),
`gather.js` (nodes, drops, pickups), `crafting.js` (recipes, structures),
`input.js` (keyboard + mouse), `render.js` (world, lighting, HUD, menus),
`audio.js` (procedural sound), `shots.js` (staged scenes), `main.js`
(loop, screens, wiring).
