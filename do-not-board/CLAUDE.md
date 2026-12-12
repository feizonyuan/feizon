# DO NOT BOARD 《请勿乘坐》 (formerly THE HALL) — working rules

Browser horror-puzzle game (renamed from THE HALL; story set in January 2027, unit 6417, NOCTA KR-7 bodycam, west/east wing; localStorage keys keep the old `thehall.*` names so saves still load): Vite + TypeScript + three.js (`three/webgpu`, TSL), no external assets.
Design source: the Drive doc 《THE HALL 扩建与落地计划（修正版）》. Progress log: `docs/PROGRESS.md`. Update it after each step.

## Commands
- `npm run dev`: dev server (`__game` / `__debug` on `window`)
- `npm run check`: tsc, then `tests/lint.cjs`, then `tests/flow.cjs` (Playwright end-to-end run of the whole puzzle chain, endings, replay, hints, save migration), then `tests/intro.cjs` (opening sequence, screenshots in `tests/out/intro-*.png`). Run it after every change.
- `npm run check:static`: plays the flow with merging off and checks that no static-merge candidate ever changes.
- `npm run check:shots`: loads all `?shot=N` cameras, fails on console errors or a scene over budget, and writes screenshots to `tests/out/` for a person to look at.
  `SHOT=N node tests/shots.cjs` rechecks one camera.
- `npm run package`: production build zipped for itch (`release/`, not in git), then `tests/itch.cjs` runs it in a cross-site sandboxed iframe.

## Rules
- **Randomness.**
  - Gameplay uses `rng` from `src/rng.ts`, which is seeded (`?seed=N`).
  - Cosmetic noise uses `fx()`.
  - Never call `Math.random` in gameplay files; `tests/lint.cjs` enforces this.
- **Timing.** Delays use `game.sched.after(secs, fn)`, which runs on the game clock and freezes while paused. Never use `setTimeout` for game logic.
- **Saves.**
  - The current format is v3, in `settings.ts`.
  - Refer to pickups by their stable id (`L.addPickup(kind, obj, 'fuse.safe')`).
  - New story state goes in `game.flags`. Don't add new top-level save fields.
  - Any format change needs a step in `migrateSave`.
- **Puzzles and hints.**
  - Every puzzle node has an entry in `src/hints.ts`: when it's active, its zones, and three hint tiers (direction, then object, then near-answer).
  - Tapes never contain numbers, orders or solutions. The test for this: delete every tape and the game must still be solvable.
- **Anti-brute-force.** A wrong input costs something small: a mistake, a lockout or a reset. It must also return a little information. It must never cause a dead end.
- **Anomalies.** These live in `src/director.ts`. Each one fires off-screen, can be confirmed once, and then reverts. Keep them inside the budget and cooldowns.
- **Accessibility.**
  - Respect `settings.photosensitive`: no full-screen flashes, nothing flickering faster than 3 Hz.
  - Respect `settings.headBob`.
  - Important sounds need a caption (`settings.captions`).
- **Text.** Every player-facing string goes in `i18n.ts` with both EN and ZH. Paper notes are keyed by their first English line. Use `{F}` / `{T}` for the fuse and tape totals.
- **Opening sequence.** `src/intro.ts` is imported first by `main.ts` and starts before three.js loads. Blocking boot steps wait for `introQuiet()`; the 3D view isn't drawn while `introCovering()`. It never runs under automation unless the URL has `?intro`.
- **Lights.**
  - Level point lights are sources for the zone light pool (`src/lightZones.ts`); don't toggle `light.visible` to switch them, since that recompiles every shader. Change `intensity` or `base` instead.
  - A light that moves at runtime needs `userData.zone` set when it is built.
  - A new zone needs entries in `ZONES` and `PORTALS` (`nav.ts`), so the pool knows which lights are next door.
- **Materials.** Identical materials are merged after the build (`src/materialLib.ts`). If code changes a material at runtime (color, map, emissive), set `mat.userData.dynamic = true` where it is made, or it may be shared with other meshes.
- **Static merging.** Plain meshes directly under the level root that no code references are baked together (`src/staticMerge.ts`). If you animate, hide or recolour a mesh only from a closure (e.g. `L.extraUpdates`), set `mesh.userData.dynamic = true` on it. `npm run check:static` catches misses; run it after changing level building.
- **Floors.** L1 stands at `L1_Y` (`nav.ts`); walkable surfaces are `FLOORS`, zones carry `floor`/`y0`/`y1`. A collider without `y0`/`y1` counts as L0/B2 (below `L0_TOP`); boxes reaching higher get their real range from `Level.box`. Pass the floor height to `rig.reset(x, z, yaw, y)` when placing the player on L1.
- **Zone culling.** Meshes inside one zone are drawn only when the camera is in that zone or within two doorways (`src/zoneCull.ts`, via layers). A new camera that should see everything needs `cam.layers.enableAll()`. Don't use layers for anything else. A wall that also bounds a zone more than two doorways away needs `userData.anyZone = true`, or it disappears from there.
- **Performance.** Before/after numbers go in `docs/PERF.md`; `?alllights`, `?ownmats`, `?nomerge`, `?nocull` and `?nowarm` switch each optimisation off for comparison.
- **New zone or puzzle.** Add a `skipTo` node in `debug.ts`, an assertion in `tests/flow.cjs`, and a reference camera in `SHOTS`.
- **File size.** `game.ts` is still too big (the target is 400 lines per file). Put new systems in their own modules, as `hints.ts`, `director.ts` and `replay.ts` already are, rather than growing `game.ts`.
- **Git.** Don't commit or push unless the user asks. Game changes go on a separate branch, never straight to `main`. Test them on that branch's preview deploy; merge into `main` (production) only once they are final, and only with the user's approval.
