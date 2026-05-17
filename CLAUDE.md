# Vibezle — guidance for Claude

## What this is

A single-page **app shell** that hosts dozens of small standalone apps —
mostly games, but the same shell is intended for serious / learning tools
too (sandbox calculators, visualizations, mini IDEs, whatever fits). The
URL prefix is `/apps/` for exactly that reason — don't bake "play" or
"games" into shell-level naming. Use "apps" or "tiles" in code.

Developers in 2026 spend half the day waiting for AI agents to finish —
vibezle is what they tab over to. A permanent agent-status footer keeps
one eye on the agents while they work or play in the foreground.

The stack is intentionally minimal:

- **Python 3.14** runtime
- **Poetry** for env + lockfile
- **[llming-stage](https://pypi.org/project/llming-stage/)** — Vue 3 + Quasar SPA shell, lazy asset loader, SPA router, dev reload
- **[llming-com](https://pypi.org/project/llming-com/)** — WebSocket session + typed router connecting JS views to Python handlers

3D games run on the **three.js** module bundled with llming-stage
(`vendor/three.module.min.js` via importmap, loaded through
`window.__stage.load('three')`).

## Project layout

```
main.py            FastAPI/Stage entry point — registers views, session
                   router, and the shared three3d.js module under /_lib/.
views/
  home.vue         SPA shell: tile grid, fullscreen toggle, notification
                   area, agent-status footer, unified 3D-game chrome.
                   Switches apps via reactive state + History API.
  cubicle.vue      Twisty 3×3 puzzle (a.k.a. the Cubicle).
  tilt.vue        Tilt-maze placeholder.
  sudoku.vue      Sudoku placeholder.
  three3d.js      Shared three.js scaffolding (see below).
```

## Shared 3D scaffolding (`views/three3d.js`)

Every 3D app should reuse the renderer config, lighting rig, soft
shadow, ground disc, and WebXR entry that the Cubicle established —
both for visual consistency and to keep individual game files focused
on what's actually game-specific.

The module is served as a real ES module at **`/_lib/three3d.js`**
(main.py route). Vue views load it via dynamic `import()` from
`mounted()`:

```js
async mounted() {
  const t3d = await import('/_lib/three3d.js');
  const { THREE, OrbitControls } = await t3d.loadThreeLibs();
  const renderer = t3d.makeRenderer(canvas, wrap, { THREE });
  const scene = new THREE.Scene();
  scene.background = t3d.makeGradientBackground({ THREE });
  const camera = t3d.makeCamera(wrap, { THREE });
  t3d.addStudioLights(scene, { THREE });
  t3d.makeFloorDisc(scene, { THREE });
  const controls = t3d.makeOrbitControls(camera, canvas, OrbitControls);
  // … then build your own meshes, materials, input handlers …
}

async enterVR() {
  await t3d.enterVR(this._renderer);
}
```

Don't reach for `new THREE.WebGLRenderer(...)` / inline lighting / your
own ground disc in a game file. If you need a variant (different
camera, no shadows, alternative palette), extend the helper rather
than duplicating it. Game-specific geometry, materials, raycasting,
animations, and input absolutely stay in the game's view file.

Why a `.js` module served outside the SPA router: Stage's view
compiler wraps view scripts in IIFEs (so static `import` at the top
breaks). A standalone ES module loaded via dynamic `import()` bypasses
that and lets us use `export` statements normally.

`Stage` mounts the `/` route plus an automatic catch-all that serves the shell.
View switching is **client-side and reactive** — the URL stays at `/`, and
home.vue swaps the active game `<component :is="...">`. This is by design:
games keep their WebSocket session and any cached three.js state across
switches.

## Running

```bash
poetry install
poetry run python main.py
# open http://127.0.0.1:19828
```

Dev reload is on by default (file edits push to the browser via SSE).
`STAGE_RELOAD=0` disables the uvicorn auto-reload.

## Conventions

- **URL reflects the active view.** Opening a game pushes
  `/apps/<appId>` via the History API. Hard-reload at that URL must
  re-mount the same game. The shell is registered at the wildcard route
  `/*` so any path serves the SPA.
- **State survives accidental reload.** Every local/offline game persists
  its own state to `localStorage` under `vibezle:<appId>:v1` (or a
  versioned successor key). Use the helper in `home.vue::useGameStorage`.
  Multiplayer / server-backed games are exempt — their state lives on
  the server.
- **3D games must be VR-ready.** Every three.js scene sets
  `renderer.xr.enabled = true` and exposes an `enterVR()` method via its
  `stageId`. Animation must use `renderer.setAnimationLoop` (not
  `requestAnimationFrame`) so the WebXR session can drive it.
- **VR is a niche control, not a tile.** Do not put "Enter VR" in the
  middle of a game's UI. The unified game-chrome (`home.vue` bottom-right
  cog) is the only place that surfaces it.
- **One canvas per game.** Reuse `THREE.WebGLRenderer` across mounts of
  the same game; dispose on unmount.
- **Agent status is fake.** The footer simulates real agent telemetry —
  rotating task descriptions, progress bars, elapsed timers. Wire a real
  source by replacing the timer in `home.vue::tickAgents`.
- **No external CDN fetches.** llming-stage vendors every asset locally;
  do not add `<script src="https://...">` tags.

## Adding a new game

1. Create `views/<game>.vue` with a `<canvas ref="canvas">` (or 2D area).
2. In `home.vue`, import it and add an entry to the `games` array.
3. If it's a 3D game, follow the VR-ready conventions above.

## Server-side commands

Per-session game commands hang off `stage.session().add_router("games")`. Add
a handler with `@games.handler("<name>")` that takes a typed `session`
parameter — see `main.py` for the canonical pattern. Server can push to a
mounted Vue component with `await session.call("game.<method>", ...args)`.

## Don't

- Don't introduce a build step (esbuild, vite, etc). Stage compiles `.vue`
  files in-process; that's the contract.
- Don't `pip install` directly — `poetry add` so the lock stays current.
- Don't put long-running work in WS handlers without rate-limit awareness;
  BaseController rate-limits at 30 requests / 60 s by default.
