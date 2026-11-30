# Ember Clash — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zhongkeliu001-ship-it/makefun-ember-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zhongkeliu001-ship-it/makefun-ember-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

An original two-player fighting game for the make.fun bounty
"Make the best two-player fighting game" (https://make.fun/bounty/best-two-player-fighting-game-20261129-1200). It plays offline in a desktop
browser from static files — no network, no libraries, no build step.

## Play

Serve it locally and open http://localhost:8080:

```sh
node serve.ts
```

On the title screen pick a mode with ↑/↓ (or W/S), Space or click to
start:

- **1 player vs CPU — Easy / Medium / Hard:** you are Ember (A/D move ·
  W jump · S block · F jab · G roundhouse · T fireball) against a CPU
  Frost that closes in, blocks, throws fireballs and chains combos. Hard
  reacts fast and punishes whiffs; Easy hesitates and wastes meter.
- **2 players — Versus:** Ember as above; Frost with ←/→ move · ↑ jump ·
  ↓ block · K jab · L roundhouse · ; fireball.

**P** pauses. While the title is up, two CPUs fight behind the menu
(attract mode) — the demo never stops until you take over.

First to 2 rounds takes the match. Jab is fast and short, roundhouse is
slow, long and heavy, fireball costs 25 meter (meter builds when you hit,
get hit, or block). Blocking cuts damage to a chip. Hits freeze the
fight for a beat (hit-stop), a chain of hits counts as a combo, and the
KO blow plays in slow motion. A round ends on a KO or on the 60-second
timer (the healthier fighter takes it).

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` (`MAKEFUN_OUTPUT_DIR` outside the grader) and writes
  `/output/dossier.json` with the vendored `vendor/makefun-game.ts`.
- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  - `config.js` — tuning, palette, fighter and move definitions
  - `world.js` — rules: fighters, physics, combat, projectiles, rounds,
    combos, hit-stop and KO slow motion
  - `render.js` — canvas drawing: arena, fighters, HUD, panels, title menu
  - `ai.js` — the CPU opponent (Easy / Medium / Hard) and the attract mode
  - `input.js` — keyboard and mouse for both players, plus menu navigation
  - `audio.js` — synthesised Web Audio sound effects, no assets
  - `shots.js` — the `?shot=start|play|end` screenshot scenes (real rules,
    autopilot, seeded so the same seed always gives the same frame)
  - `main.js` — boot, the fixed-step loop, screens
- `shots.json` — the three screenshot scenes and their URLs.
- `screenshots/` — 3 real renders of the game in a browser (1-start, 2-play,
  3-end); the first by name is the cover.

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## License

MIT — see LICENSE.
