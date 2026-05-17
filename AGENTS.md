# Agent instructions for Vibezle

This file is the canonical guide for any AI coding agent (Claude Code, Codex,
Cursor, ...) working in this repo. It mirrors `CLAUDE.md` so non-Claude tools
that look for `AGENTS.md` get the same context.

## Project summary

A Vue 3 + Quasar SPA built on `llming-stage` that hosts a growing library of
small games. The point: keep developers occupied while their long-running AI
agents finish. A permanent footer shows simulated agent activity so the user
stays oriented.

The repo is intentionally small. Everything lives in `main.py` + the `views/`
directory.

## Stack

| Layer | What |
| --- | --- |
| Runtime | Python 3.14, Poetry |
| Backend | FastAPI app produced by `llming_stage.Stage()` |
| Session/WS | `llming_com.SessionRouter`, mounted via `stage.session().add_router(...)` |
| Frontend | Vue 3 + Quasar 2 + Tailwind utility classes (all vendored by Stage) |
| 3D | `three.js` bundled with llming-stage; loaded via `window.__stage.load('three')` |

## Run

```bash
poetry install
poetry run python main.py
```

The dev server lives at `http://127.0.0.1:19828`. Edits to `views/*.vue`
trigger SSE-driven dev reload — no manual restart needed.

## Where things go

- **A new app/game** → new `views/<name>.vue` + entry in `home.vue::ALL_GAMES`.
- **A new WS command** → `@games.handler("<type>")` in `main.py`.
- **Persistent UI (header / footer / notifications)** → `home.vue` only.
  Game views are mounted as child components inside the home shell.
- **Shared 3D code** → `views/three3d.js`. Served at `/_lib/three3d.js`.
  See CLAUDE.md for the load pattern. Do not paste renderer / lighting
  / floor / VR boilerplate into individual game files — extend the
  helper instead.

## Rules

1. **URL reflects view.** Opening a game pushes `/apps/<appId>` via
   the History API. Hard-reload at that URL must re-mount the same game.
   The Stage is registered at `/*` so every path serves the SPA shell;
   `home.vue` reads `location.pathname` to decide what to mount.
2. **Persist local state.** Every local/offline game writes its state to
   `localStorage` (key `vibezle:<appId>:v1`) and restores it on mount.
   An accidental reload must never lose progress. Server-backed games are
   exempt — server is their source of truth.
3. **VR-ready 3D.** Every three.js scene must set
   `renderer.xr.enabled = true`, drive its loop with
   `renderer.setAnimationLoop`, and expose an `enterVR()` method on the
   component. The unified game-chrome in `home.vue` surfaces a small,
   unobtrusive VR icon — do **not** add a prominent "Enter VR" button
   inside the game itself.
4. **No external network.** Don't add CDN imports — llming-stage vendors
   everything. Adding `<script src="https://..."></script>` breaks the
   privacy posture of the framework.
5. **One shell, one Vue app.** Switching games is reactive state plus a
   URL push, not a Vue-router round-trip. Don't `add_view` per game.
6. **Procedural assets.** No image binaries committed for prototypes —
   generate textures via canvas (see `cubicle.vue` for the pattern).
7. **Poetry, not pip.** Use `poetry add <pkg>` so the lockfile stays
   authoritative.

## Testing checklist for a new game

- [ ] Mounts cleanly into the home shell without console errors
- [ ] Unmounts cleanly when user picks another game (no leaked listeners /
      animation loops / GL contexts)
- [ ] If 3D: VR button visible, `navigator.xr` check guards activation
- [ ] Works on the latest stable Chrome (the only browser we promise)

## Common gotchas

- `window.THREE` is **not** set after `__stage.load('three')` — three.js
  loads as an ES module via importmap. Inside a Vue `<script>` block,
  use `const THREE = await import('three')` after `__stage.load('three')`,
  or import named members.
- `OrbitControls` lives at `three/addons/three-orbit-controls.module.js`.
  Load it with `await __stage.load('three/controls')` then `import { OrbitControls }`.
- Stage's component-registry mixin reads `stageId` (or `name`) from the Vue
  component. Set `stageId: "cubicle"` if you want Python to push events
  to a specific game with `await session.call("cubicle.scramble")`.

## Don't ship without

- Browser smoke test (open dev server, click each game tile, exit)
- `poetry check && poetry lock --check` clean
