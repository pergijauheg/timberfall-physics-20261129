# TIMBERFALL — 12 bridge spans, 8 quake trials, wind gusts & collapse physics

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/pergijauheg/timberfall-physics-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/pergijauheg/timberfall-physics-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A physics sandbox game for the [make.fun "Make the best physics sandbox game" bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build bridges and towers from timber in a forest valley — then test them against gravity, a load cart, wind gusts and earthquakes. Beams glow green → amber → red as they strain, then snap, and the whole thing comes down in a shower of wood chips.

## What you get

- **12 bridge spans** — gaps widen from 180 px to 540 px, budgets tighten, the cart gets heavier and the wind picks up. Triangulate or the deck folds.
- **8 quake trials** — build a tower to the red line, then survive 6–10 seconds of shaking, from Tremor I to The Big One.
- **Sandbox** — free build with a $5,000 budget: balls, crates, ropes, wind, quakes.
- **Own physics engine** — verlet points + beam constraints with breaking strain, ropes that only pull, balls that rest on beams, wind and quake forces. No library, no network.
- **Build toolbar** — Wood Beam, Steel Beam, Plank, Rope, Weight Ball, Eraser, Wind Gust, Quake. Snap-to-grid placement with a cost preview ghost.
- **Collapse you can learn from** — stress colours, a stability meter, dust particles, and a rebuild loop: break it, brace it, test it again.

## How to play

1. Pick a tool (keys **1–8** or the toolbar) and drag joint-to-joint on the canvas to place beams. Short beams and triangles hold; long beams and squares fold.
2. Press **TEST (Space)** — the cart rolls across your bridge, or the quake starts shaking your tower.
3. If it clears, you bank 100 points plus your leftover budget. Press **N** for the next challenge.
4. **R** loads an example truss, **Del** clears, **G** fires a wind gust, **Q** shakes the ground.

## Play it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Screenshot presets (deterministic scenes for the entry's screenshots):

- `?shot=bridge` — cart mid-crossing on Span 4
- `?shot=collapse` — a weak truss folding on Span 6
- `?shot=build` — build mode with the toolbar and a ghost beam
- `?shot=quake` — Quake Trial 5 mid-shake

## Layout

- `game/index.html` — page, HUD and toolbar
- `game/src/main.js` — game loop, challenge state, HUD
- `game/src/physics.js` — verlet physics: points, beams, ropes, breaking strain
- `game/src/world.js` — the 12 spans, 8 quake trials, truss/tower/cart builders
- `game/src/render.js` — canvas art: valley, river, stress colours, particles
- `game/src/input.js` — mouse, keyboard and toolbar
- `game/src/audio.js` — WebAudio bleeps (no audio files)
- `game/src/shots.js` — deterministic screenshot presets
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Entry

Built for the make.fun competition `best-physics-sandbox-game-20261129-0300`. Original game, art, sounds and names — no commercial game is copied.
