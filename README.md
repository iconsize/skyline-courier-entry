# Skyline Courier — Dawn Patrol

An original browser flight game. You fly a little cream-and-teal courier
plane up a river valley at dawn, thread twelve amber delivery rings in
order, then bring the parcels home and land on the lit strip.

## Play

Open `game/index.html` in any desktop browser (or serve `game/` with any
static server). No build step, no network requests, no external assets —
the valley, plane, instruments and sound are all drawn and synthesised
in code.

## Controls

- Arrow keys — pitch and bank (banking turns the plane)
- W / S — throttle up / down; Shift boosts, Space brakes
- A / D — rudder
- Hold the mouse and move to steer toward the pointer
- P — pause, R — restart, Enter / click — take off

## The flight

Pitch trades speed for height; fly too slowly and the wing stalls.
Rings must be taken in order — the HUD arrow, minimap and numbered
amber ring always show the next one, and quick rings build a combo
bonus. Centre hits score more. After the last ring, land on the
runway slow, level and aligned: soft touchdowns and a full set of
rings earn the big bonuses. Terrain, a hot approach or a stall at
ground level end the flight in the valley.

Instruments are live: attitude ball, compass tape, speed and altitude
tapes, valley minimap, stall / sink-rate / low-terrain warnings, and
an engine hum that follows the throttle.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/src/world.js` — deterministic valley, river, runway, rings
- `game/src/plane.js` — flight model, scoring, landing judgement
- `game/src/render.js` — chase-camera renderer (terrain, rings, plane)
- `game/src/hud.js` — instruments, minimap, title/end screens
- `game/src/main.js` — input, loop, synth audio, screenshot poses
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` via `vendor/makefun-game.ts`

MIT licensed; see `LICENSE`.

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/iconsize/skyline-courier-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/iconsize/skyline-courier-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
