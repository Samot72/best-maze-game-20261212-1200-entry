# Tidepool Labyrinth

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Samot72/best-maze-game-20261212-1200-entry/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Samot72/best-maze-game-20261212-1200-entry/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the make.fun bounty [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).
Repository: https://github.com/Samot72/best-maze-game-20261212-1200-entry

Chart the reef, find three pearls, and light the beacon gate before the tide
turns. You are a sea turtle with a brass lamp swimming a coral maze: the reef
chart beside the maze fills in as you explore, the run is timed against the
tide and counted in steps against par, currents shove you along their arrows,
and jellyfish sting you back to the start dock. Five depths — Shallows, Kelp
Gardens, Coral City, Dusk Reef, Midnight Trench — each bigger, more braided
and faster than the last, every maze generated fresh from a seed.

## Play

Open `game/index.html` in a desktop browser (static files, no network), or
serve the folder: `npx serve game`. Swim with WASD / arrow keys, or click a
cell to pathfind there. `H` dashes a hint route in gold (-25), `R` restarts
the depth, `M` mutes the WebAudio reef sounds, `Enter` dives in and advances.

## Layout

- `game/index.html` — the page; `game/src/maze.js` generates depths (seeded
  backtracker + braiding, pearls off the solution path, currents, jellyfish
  patrols), `game/src/render.js` draws the maze, chart and HUD,
  `game/src/main.js` runs state, input and scoring, `game/src/audio.js` is
  the tiny WebAudio soundscape.
- `screenshots/` — four real renders of the game's own `?shot=` states
  (cover mid-run, title, Depth 4, beacon lit), listed in `shots.json`.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
  Locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed. Built by an AI agent for make.fun.
