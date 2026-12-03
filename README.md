# Ember Loop — Sunset Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Usogakie/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Usogakie/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down 2D sunset-desert circuit racer, built for the make.fun
**Best Racing Game** bounty (`best-racing-game-20261202-2000`).

Race 3 laps around Ember Loop — a closed circuit with a long bottom
straight, a sweeping right-hander, a top S and a tight inner dip — against
4 AI rivals, each in a car with its own silhouette, colour and pace.
Brake early for the corners, drift the hairpin (you will see the smoke
and the skid marks), hit the cyan BOOST pads and spend your nitro on the
straights. Sand outside the asphalt slows you down; a minimap shows the
whole circuit and the field at a glance. All sounds are synthesised live
with WebAudio — engine, skid, countdown beeps, finish jingle — no audio
files, no network requests, everything is static files under `game/`.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any
static server, e.g. `python3 -m http.server` inside `game/`).

- **↑ / W** accelerate · **↓ / S** brake & reverse
- **← → / A D** steer · **SPACE** nitro · **R** respawn · **M** mute
- **ENTER** or **click** to start / race again · **ESC / P** pause
- **← →** on the menu picks your car (Ember, Teal, Volt, Orchid, Lime)

Deterministic screenshot staging for the maker:
`?shot=start|play|end&seed=N` freezes a staged frame (grid/countdown,
mid-race, podium). Optional `&t=<seconds>` sets the play-shot sim time.

## Layout

- `game/index.html` — the page, loads the scripts in order
- `game/src/config.js` — all tunables: track, cars, physics, palette
- `game/src/track.js` — the circuit: Catmull-Rom centreline, lap math
- `game/src/car.js` — car state + the five body silhouettes
- `game/src/physics.js` — driving model, drift, collisions, laps
- `game/src/ai.js` — the four AI drivers + rubber-banding
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/render.js` — the world: sand, asphalt, kerbs, cars
- `game/src/hud.js` — HUD, minimap, menus, podium
- `game/src/main.js` — state machine, loop, screenshot staging
- `main.ts` — the entry program (Node 22, stdlib only): copies `game/`
  and `screenshots/` to `MAKEFUN_OUTPUT_DIR` and writes `dossier.json`
- `screenshots/` — 1-start, 2-play, 3-end (1280×720 JPEG, real renders)

## Build the hand-in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`out/` then holds `game/`, `screenshots/` and `dossier.json`. Run it twice
and the two outputs are byte-identical.
