<template>
  <div class="cubicle-wrap" ref="wrap">
    <canvas ref="canvas" class="cubicle-canvas"></canvas>

    <aside class="cubicle-dock">
      <div class="cubicle-dock-head">
        <div class="cubicle-hud-title">Cubicle</div>
        <button
          class="cubicle-help-toggle"
          @click="helpOpen = !helpOpen"
          :title="helpOpen ? 'Hide shortcuts' : 'Show shortcuts'"
          :aria-expanded="helpOpen"
        >
          {{ helpOpen ? '×' : '?' }}
        </button>
      </div>
      <div v-if="helpOpen" class="cubicle-hud-keys">
        <div><b>Hover a sticker</b>, then:</div>
        <div><kbd>A</kbd>/<kbd>D</kbd> — left/right · <kbd>W</kbd>/<kbd>S</kbd> — up/down</div>
        <div><kbd>Q</kbd>/<kbd>E</kbd> — turn the outer face of that cubie <span class="cubicle-hud-dim">(CCW/CW)</span></div>
        <div class="cubicle-hud-sep"></div>
        <div><kbd>↑</kbd> <kbd>↓</kbd> <kbd>←</kbd> <kbd>→</kbd> — tilt · <kbd>Z</kbd>/<kbd>X</kbd> — roll <span class="cubicle-hud-dim">(Shift = 90°)</span></div>
        <div><kbd>U</kbd> <kbd>D</kbd> <kbd>L</kbd> <kbd>R</kbd> <kbd>F</kbd> <kbd>B</kbd> — face <span class="cubicle-hud-dim">(Shift = ′)</span></div>
        <div>Drag = spin cube · <kbd>V</kbd> reset view · <kbd>Esc</kbd> reset cube</div>
      </div>

      <div class="cubicle-dock-grid-head">View <span class="cubicle-hud-dim">(1–6)</span></div>
      <div class="cubicle-dock-views">
        <button
          v-for="v in viewList"
          :key="v.id"
          class="cubicle-view-btn"
          :class="'cubicle-view-' + v.faceClass"
          @click="snapToView(v.face)"
          :title="v.label"
        >{{ v.id }}</button>
      </div>

      <div class="cubicle-dock-grid-head">All moves</div>
      <div class="cubicle-dock-cube-wrap">
        <svg class="cubicle-dock-cube" viewBox="0 0 100 100" aria-hidden="true">
          <!-- Top face (U) — white -->
          <polygon points="22,26 50,12 78,26 50,40" fill="#f8fafc" stroke="#0a0a0d" stroke-width="1"/>
          <line x1="32" y1="21" x2="60" y2="35" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="40" y1="17" x2="68" y2="31" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="33" y1="35" x2="60" y2="21" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="42" y1="40" x2="69" y2="26" stroke="#0a0a0d" stroke-width="0.5"/>
          <!-- Front face (F) — green -->
          <polygon points="22,26 50,40 50,82 22,68" fill="#1ec469" stroke="#0a0a0d" stroke-width="1"/>
          <line x1="32" y1="31" x2="32" y2="73" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="41" y1="35" x2="41" y2="77" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="22" y1="40" x2="50" y2="54" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="22" y1="54" x2="50" y2="68" stroke="#0a0a0d" stroke-width="0.5"/>
          <!-- Right face (R) — red -->
          <polygon points="50,40 78,26 78,68 50,82" fill="#dc2626" stroke="#0a0a0d" stroke-width="1"/>
          <line x1="59" y1="35" x2="59" y2="77" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="68" y1="31" x2="68" y2="73" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="50" y1="54" x2="78" y2="40" stroke="#0a0a0d" stroke-width="0.5"/>
          <line x1="50" y1="68" x2="78" y2="54" stroke="#0a0a0d" stroke-width="0.5"/>
        </svg>
      </div>
      <div class="cubicle-dock-grid">
        <button
          v-for="move in moveList"
          :key="move.notation"
          class="cubicle-move-btn"
          :class="'cubicle-move-' + move.face"
          @click="queueMove(move.notation)"
          :disabled="busy"
          :title="move.title"
        >
          <span class="cubicle-move-face">{{ move.label }}</span>
          <span class="cubicle-move-arrow">{{ move.arrow }}</span>
        </button>
      </div>
    </aside>

    <div class="cubicle-hud cubicle-hud-tr">
      <button class="cubicle-btn" @click="scramble" :disabled="busy" title="Random scramble">Scramble</button>
      <button class="cubicle-btn" @click="resetView"                 title="Reset camera orientation (V)">View</button>
      <!-- Reset is gapped from the other actions and requires a second
           click to actually fire — too easy to nuke a half-solve
           otherwise. -->
      <button
        class="cubicle-btn cubicle-btn-reset"
        :class="{ 'cubicle-btn-armed': resetArmed }"
        @click="onResetClick"
        :disabled="busy"
        :title="resetArmed ? 'Click again to confirm' : 'Solve and clear (Esc)'"
      >
        {{ resetArmed ? 'Confirm?' : 'Reset' }}
      </button>
    </div>

    <!-- Per-hover turn indicators. Four directional arrows around the
         hovered sticker (vertical at top/bottom, horizontal at
         left/right) plus two diagonal corner buttons for clockwise and
         counter-clockwise *face* turns of that cubie's outer face.
         Clicking performs the move; press-and-drag on any of them is
         silently absorbed and becomes a cube spin instead. -->
    <button
      v-for="a in hoverArrows"
      :key="a.key"
      class="cubicle-arrow"
      :class="['cubicle-arrow-' + a.name, a.kind && a.kind.startsWith('rotate') ? 'cubicle-arrow-rot' : '']"
      :style="{ left: a.x + 'px', top: a.y + 'px', transform: 'translate(-50%, -50%)' + (a.rotDeg !== undefined ? ' rotate(' + a.rotDeg + 'deg)' : '') }"
      @pointerdown.stop="onArrowPointerDown($event, a)"
    >
      <svg v-if="a.kind === 'rotate-ccw'" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="currentColor" d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/>
      </svg>
      <svg v-else-if="a.kind === 'rotate-cw'" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="currentColor" d="M12 5V2l5 4-5 4V7a5 5 0 1 0 5 5h2a7 7 0 1 1-7-7z"/>
      </svg>
      <svg v-else viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path fill="currentColor" d="M12 4l-7 8h4v8h6v-8h4z"/>
      </svg>
    </button>

    <transition name="cubicle-trophy">
      <div v-if="solved" class="cubicle-solved">
        <div class="cubicle-trophy-emoji">🏆</div>
        <div class="cubicle-trophy-text">Solved in {{ moveCount }} moves</div>
      </div>
    </transition>

    <div v-if="loading" class="cubicle-loading">Booting three.js …</div>
  </div>
</template>

<script>
const STORAGE_KEY = 'vibezle:cubicle:v1';

export default {
  name: 'Cubicle',
  stageId: 'cubicle',
  data() {
    return {
      loading: true,
      busy: false,
      moveCount: 0,
      solved: false,
      xrActive: false,
      hoverArrows: [],
      helpOpen: false,
      resetArmed: false,
    };
  },
  computed: {
    viewList() {
      // Six colour-coded shortcuts. Each button is painted in its
      // centre-piece colour, and clicking it rotates the cube so that
      // colour ends up on top — the standard "bring this side up to
      // work on it" gesture you do during a solve. 1 = white up
      // (start), 2 = yellow up (last-layer flip), then the four side
      // colours.
      return [
        { id: '1', face: 'U', faceClass: 'u', label: '1 — white up'  },
        { id: '2', face: 'D', faceClass: 'd', label: '2 — yellow up' },
        { id: '3', face: 'R', faceClass: 'r', label: '3 — red up'    },
        { id: '4', face: 'L', faceClass: 'l', label: '4 — orange up' },
        { id: '5', face: 'F', faceClass: 'f', label: '5 — green up'  },
        { id: '6', face: 'B', faceClass: 'b', label: '6 — blue up'   },
      ];
    },
    moveList() {
      // Flat list of all 12 quarter turns. Kept as a computed property
      // because a `<template v-for>` inside the SFC template would
      // confuse Stage's lazy `<template>(.*?)</template>` extractor and
      // truncate the rest of the markup. Flat v-for sidesteps that.
      const out = [];
      for (const face of ['U', 'D', 'L', 'R', 'F', 'B']) {
        const lower = face.toLowerCase();
        out.push({ face: lower, notation: face,        label: face,        arrow: '↻', title: face + ' clockwise' });
        out.push({ face: lower, notation: face + "'",  label: face + '′',  arrow: '↺', title: face + ' counter-clockwise' });
      }
      return out;
    },
  },
  async mounted() {
    // Drive keyboard from the window so the listener survives any
    // button click that would otherwise steal focus from the wrap.
    // We guard against typing inside text inputs (none in this view
    // today, but cheap insurance for later).
    this._onWindowKey = (ev) => {
      const tag = (ev.target && ev.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;
      this.onKey(ev);
    };
    window.addEventListener('keydown', this._onWindowKey);
    try {
      const t3d = await import('/_lib/three3d.js');
      const { THREE, OrbitControls } = await t3d.loadThreeLibs();
      this._THREE = THREE;
      this._OrbitControls = OrbitControls;
      this._t3d = t3d;
      this.initScene();
      this.buildCube();
      this._loadState();  // restore any saved puzzle state
      this.startLoop();
      this.loading = false;
    } catch (e) {
      console.error('[cubicle] init failed', e);
      this.$emit('notify', { text: 'Failed to start three.js: ' + e.message, level: 'error' });
    }
  },
  beforeUnmount() {
    this._saveState();
    if (this._onWindowKey) {
      window.removeEventListener('keydown', this._onWindowKey);
      this._onWindowKey = null;
    }
    this.stopLoop();
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this._unbindPointer();
    if (this._cubeGroup) {
      this._cubeGroup.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry && obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m && m.dispose && m.dispose());
          else obj.material && obj.material.dispose && obj.material.dispose();
        }
      });
    }
    if (this._textures) for (const t of Object.values(this._textures)) t && t.dispose();
    if (this._renderer) this._renderer.dispose();
    this._renderer = null; this._scene = null; this._camera = null;
  },
  methods: {
    initScene() {
      const THREE = this._THREE;
      const t3d = this._t3d;
      const canvas = this.$refs.canvas;
      const wrap = this.$refs.wrap;
      this._canvas = canvas;

      // All the boring scaffolding lives in the shared helper so future
      // 3D games get the same camera placement, lighting rig, ground
      // disc, and shadow setup for free.
      const renderer = t3d.makeRenderer(canvas, wrap, { THREE });
      const scene = new THREE.Scene();
      scene.background = t3d.makeGradientBackground({ THREE });
      const camera = t3d.makeCamera(wrap, { THREE });
      t3d.addStudioLights(scene, { THREE });
      t3d.makeFloorDisc(scene, { THREE });
      // Rotation is handled by our own pointer code (we rotate the cube,
      // not the camera) — OrbitControls is here only for wheel zoom.
      const controls = t3d.makeOrbitControls(camera, canvas, this._OrbitControls);

      this._renderer = renderer;
      this._scene = scene;
      this._camera = camera;
      this._controls = controls;
      this._cubeGroup = new THREE.Group();
      scene.add(this._cubeGroup);

      this._raycaster = new THREE.Raycaster();
      this._pointer = new THREE.Vector2();

      // Hover highlight — a slightly-oversized wireframe box added to
      // the scene (not the cube group) so we can position it freely
      // even while a slice rotation is animating. We keep its world
      // transform in sync with the hovered cubie in _updateHover.
      const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04));
      const hlMat = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthTest: false,  // draw on top so the outline isn't occluded
      });
      this._hoverHighlight = new THREE.LineSegments(hlGeo, hlMat);
      this._hoverHighlight.renderOrder = 999;
      this._hoverHighlight.visible = false;
      scene.add(this._hoverHighlight);

      this._bindPointer();

      this._resizeObserver = new ResizeObserver(() => this.onResize());
      this._resizeObserver.observe(wrap);

      this._queue = [];
      this._currentMove = null;
    },

    makeBulgeNormalMap() {
      // Procedural normal map encoding a soft outward dome across each
      // cubie face. Pure-blue (flat) at the corners, tilting outward
      // toward the rim — gives the plastic a "real product" curvature
      // without changing the underlying geometry.
      const SIZE = 256;
      const c = document.createElement('canvas');
      c.width = c.height = SIZE;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(SIZE, SIZE);
      const data = img.data;
      const cx = SIZE / 2, cy = SIZE / 2, r = SIZE / 2;
      const strength = 0.18; // 18% normal tilt at the rim — visible but subtle
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const dx = (x - cx) / r;
          const dy = (y - cy) / r;
          const d2 = dx * dx + dy * dy;
          let nx = 0, ny = 0, nz = 1;
          if (d2 < 1) {
            // Smooth easing toward the rim so the curvature isn't linear.
            const t = Math.pow(Math.min(1, Math.sqrt(d2)), 1.4);
            nx = dx * strength * t;
            ny = dy * strength * t;
            const len = Math.sqrt(nx * nx + ny * ny + 1);
            nx /= len;
            ny /= len;
            nz = 1 / len;
          }
          const i = (y * SIZE + x) * 4;
          data[i]     = Math.floor(((nx + 1) / 2) * 255);
          data[i + 1] = Math.floor(((ny + 1) / 2) * 255);
          data[i + 2] = Math.floor(((nz + 1) / 2) * 255);
          data[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      const tex = new this._THREE.CanvasTexture(c);
      // Normal maps must NOT be sRGB-tagged — they encode geometry, not color.
      tex.colorSpace = this._THREE.NoColorSpace;
      return tex;
    },

    makeBumpTexture() {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 6000; i++) {
        const v = 96 + Math.floor(Math.random() * 64);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
      }
      for (let y = 0; y < 256; y += 2) {
        ctx.fillStyle = `rgba(${y % 2 ? 255 : 0},${y % 2 ? 255 : 0},${y % 2 ? 255 : 0},0.03)`;
        ctx.fillRect(0, y, 256, 1);
      }
      const tex = new this._THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = this._THREE.RepeatWrapping;
      tex.repeat.set(2, 2);
      return tex;
    },

    makeStickerTexture(color) {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const ctx = c.getContext('2d');
      // Plastic body around sticker — this dark margin is what visually
      // separates adjacent stickers, since the cubies now physically touch.
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, 0, 256, 256);

      for (let i = 0; i < 800; i++) {
        ctx.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.025) + ')';
        ctx.fillRect(Math.random() * 256, Math.random() * 256, 1, 1);
      }

      // Wider margin → the dark groove between adjacent stickers reads
      // more clearly when viewed straight-on, even though the cubies
      // themselves are physically interlocked.
      const m = 34, r = 32;
      this._roundRect(ctx, m, m, 256 - 2 * m, 256 - 2 * m, r);
      ctx.fillStyle = color;
      ctx.fill();

      ctx.save();
      this._roundRect(ctx, m, m, 256 - 2 * m, 256 - 2 * m, r);
      ctx.clip();
      const sg = ctx.createLinearGradient(0, m, 0, 256 - m);
      sg.addColorStop(0, 'rgba(255,255,255,0.18)');
      sg.addColorStop(0.35, 'rgba(255,255,255,0.0)');
      sg.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 25; i++) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (Math.random() * 0.04) + ')';
        ctx.lineWidth = 1;
        const sx = Math.random() * 256;
        const sy = Math.random() * 256;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + 12 + Math.random() * 30, sy + (Math.random() - 0.5) * 4);
        ctx.stroke();
      }
      ctx.restore();

      const hl = ctx.createRadialGradient(140, 70, 4, 140, 70, 110);
      hl.addColorStop(0, 'rgba(255,255,255,0.10)');
      hl.addColorStop(1, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = hl;
      ctx.fillRect(0, 0, 256, 256);

      const tex = new this._THREE.CanvasTexture(c);
      tex.colorSpace = this._THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      return tex;
    },

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    },

    buildCube() {
      const THREE = this._THREE;
      const cubeGroup = this._cubeGroup;
      while (cubeGroup.children.length) cubeGroup.remove(cubeGroup.children[0]);

      const bump = this.makeBumpTexture();
      const bulge = this.makeBulgeNormalMap();
      this._textures = { bump, bulge };
      const colors = {
        U: '#f8fafc',
        D: '#f5d33b',
        F: '#1ec469',
        B: '#1f6dff',
        R: '#dc2626',
        L: '#ff7a1a',
      };
      for (const k of Object.keys(colors)) {
        this._textures[k] = this.makeStickerTexture(colors[k]);
      }

      // Stickers are subtly domed (via normalMap) and noticeably less
      // reflective than before — the original 0.32 roughness made them
      // read as a glossy mirror; 0.55 gives that "matte plastic with a
      // soft sheen" look.
      const stickerMat = (k) => new THREE.MeshStandardMaterial({
        map: this._textures[k],
        bumpMap: bump,
        bumpScale: 0.012,
        normalMap: bulge,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughness: 0.55,
        metalness: 0.04,
      });
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0a0a0d,
        bumpMap: bump,
        bumpScale: 0.008,
        normalMap: bulge,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughness: 0.85,
        metalness: 0.03,
      });

      // Cubies physically touch — no gaps. The dark sticker-texture margin
      // is what visually separates the colored squares.
      const cubieSize = 1.0;
      const geo = new THREE.BoxGeometry(cubieSize, cubieSize, cubieSize, 1, 1, 1);

      this._cubies = [];

      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            const mats = [
              x ===  1 ? stickerMat('R') : bodyMat,
              x === -1 ? stickerMat('L') : bodyMat,
              y ===  1 ? stickerMat('U') : bodyMat,
              y === -1 ? stickerMat('D') : bodyMat,
              z ===  1 ? stickerMat('F') : bodyMat,
              z === -1 ? stickerMat('B') : bodyMat,
            ];
            const mesh = new THREE.Mesh(geo, mats);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.position.set(x, y, z);
            mesh.userData.isCubie = true;
            cubeGroup.add(mesh);
            this._cubies.push(mesh);
          }
        }
      }

      cubeGroup.quaternion.identity();
      this.moveCount = 0;
      this.solved = false;
    },

    // -------------- Persistence ---------------------------------------------

    _saveState() {
      if (!this._cubeGroup || !this._cubies) return;
      try {
        const payload = {
          cubeRotation: this._cubeGroup.quaternion.toArray(),
          cubies: this._cubies.map((c) => ({
            pos: [c.position.x, c.position.y, c.position.z],
            rot: c.quaternion.toArray(),
          })),
          moveCount: this.moveCount,
          solved: this.solved,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (_) { /* quota / privacy mode — silently skip */ }
    },

    _loadState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return false;
        const s = JSON.parse(raw);
        if (!s || !Array.isArray(s.cubies) || s.cubies.length !== this._cubies.length) return false;

        // Validate every cubie's saved orientation BEFORE we touch the
        // scene. A corrupted store (out-of-spec quaternion, hand-edited
        // localStorage, schema mismatch from a future version) could
        // produce a cube with body-black faces showing outward — we'd
        // rather discard the load and rebuild than display something
        // broken.
        for (let i = 0; i < s.cubies.length; i++) {
          const d = s.cubies[i];
          if (!d || !Array.isArray(d.pos) || d.pos.length !== 3) return false;
          if (!Array.isArray(d.rot) || d.rot.length !== 4) return false;
          if (!this._isValidCubieState(i, d.pos, d.rot)) {
            try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
            return false;
          }
        }

        if (Array.isArray(s.cubeRotation) && s.cubeRotation.length === 4) {
          this._cubeGroup.quaternion.fromArray(s.cubeRotation);
        }
        for (let i = 0; i < this._cubies.length; i++) {
          const c = this._cubies[i];
          const d = s.cubies[i];
          c.position.fromArray(d.pos);
          c.quaternion.fromArray(d.rot);
        }
        this.moveCount = Number.isFinite(s.moveCount) ? s.moveCount : 0;
        this.solved = !!s.solved;
        return true;
      } catch (_) { return false; }
    },

    _clearState() {
      try { localStorage.removeItem(STORAGE_KEY); } catch (_) {}
    },

    // -------------- Animation loop ------------------------------------------

    startLoop() {
      const renderer = this._renderer;
      const scene = this._scene;
      const camera = this._camera;
      const controls = this._controls;
      const clock = new this._THREE.Clock();
      const tick = () => {
        const dt = clock.getDelta();
        controls.update();
        if (this._viewSlerp) this._stepSlerp(dt);
        else if (this._viewRotation) this._stepViewRotation(dt);
        if (this._currentMove) {
          this._stepMove(dt);
        } else if (this._queue.length) {
          this._beginGenericMove(this._queue.shift());
        }
        renderer.render(scene, camera);
      };
      renderer.setAnimationLoop(tick);
      this._running = true;
    },
    stopLoop() {
      if (this._renderer) this._renderer.setAnimationLoop(null);
      this._running = false;
    },

    onResize() {
      const wrap = this.$refs.wrap;
      if (!wrap || !this._renderer || !this._camera) return;
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w === 0 || h === 0) return;
      this._renderer.setSize(w, h, false);
      this._camera.aspect = w / h;
      this._camera.updateProjectionMatrix();
    },

    // -------------- Pointer interaction -------------------------------------

    _bindPointer() {
      this._onCanvasPointerDown = this.onCanvasPointerDown.bind(this);
      this._onWrapPointerMoveHover = this.onWrapPointerMoveHover.bind(this);
      this._onDocPointerMoveDrag = this.onDocPointerMoveDrag.bind(this);
      this._onDocPointerUp = this.onDocPointerUp.bind(this);
      // Bind hover tracking on the wrap rather than the canvas so the
      // mouse moving from the canvas onto one of the floating arrows
      // doesn't fire pointerleave and tear them down. The arrows are
      // siblings of the canvas inside the wrap.
      this._onWrapPointerLeave = () => { if (!this._dragState) this._clearHover(); };
      this._canvas.addEventListener('pointerdown', this._onCanvasPointerDown);
      const wrap = this.$refs.wrap;
      wrap.addEventListener('pointermove', this._onWrapPointerMoveHover);
      wrap.addEventListener('pointerleave', this._onWrapPointerLeave);
    },
    _unbindPointer() {
      if (this._canvas) {
        this._canvas.removeEventListener('pointerdown', this._onCanvasPointerDown);
      }
      const wrap = this.$refs.wrap;
      if (wrap) {
        wrap.removeEventListener('pointermove', this._onWrapPointerMoveHover);
        wrap.removeEventListener('pointerleave', this._onWrapPointerLeave);
      }
      document.removeEventListener('pointermove', this._onDocPointerMoveDrag);
      document.removeEventListener('pointerup', this._onDocPointerUp);
    },

    // -- Drag tracking (shared between canvas and arrow pointerdown) ---

    _startDrag(ev, arrowMove) {
      if (this._currentMove) return;
      if (ev.button !== 0 && ev.button !== undefined) return;
      this._dragState = {
        pointerId: ev.pointerId,
        startX: ev.clientX, startY: ev.clientY,
        lastX: ev.clientX, lastY: ev.clientY,
        mode: 'pending',
        arrowMove: arrowMove || null,
      };
      // While the user might be initiating a drag, hide the hover arrows
      // — the user said "when DRAGGING don't show anything".
      this._clearHover();
      // Move hover off canvas listener for the duration; drag traffic
      // happens on document so it survives the pointer leaving the
      // canvas area mid-spin.
      this._canvas.removeEventListener('pointermove', this._onCanvasPointerMoveHover);
      document.addEventListener('pointermove', this._onDocPointerMoveDrag);
      document.addEventListener('pointerup', this._onDocPointerUp);
      document.addEventListener('pointercancel', this._onDocPointerUp);
    },

    onCanvasPointerDown(ev) {
      this._startDrag(ev, null);
    },

    onArrowPointerDown(ev, arrow) {
      // The pointerdown landed on an arrow. Track it the same way as a
      // canvas drag, but remember the arrow's move so a no-drag release
      // fires the slice rotation. A drag overrides and spins the cube.
      this._startDrag(ev, arrow.move);
    },

    onDocPointerMoveDrag(ev) {
      const s = this._dragState;
      if (!s) return;
      const dx = ev.clientX - s.lastX;
      const dy = ev.clientY - s.lastY;
      s.lastX = ev.clientX;
      s.lastY = ev.clientY;
      if (s.mode === 'pending') {
        const tdx = ev.clientX - s.startX;
        const tdy = ev.clientY - s.startY;
        if (tdx * tdx + tdy * tdy < 36) return; // 6px dead-zone
        s.mode = 'rotating';
      }
      if (s.mode === 'rotating') {
        this._rotateCubeByScreen(dx, dy);
      }
    },

    onDocPointerUp(ev) {
      const s = this._dragState;
      document.removeEventListener('pointermove', this._onDocPointerMoveDrag);
      document.removeEventListener('pointerup', this._onDocPointerUp);
      document.removeEventListener('pointercancel', this._onDocPointerUp);
      this._canvas.addEventListener('pointermove', this._onCanvasPointerMoveHover);
      if (!s) return;
      this._dragState = null;
      if (s.mode === 'rotating') {
        this._saveState();
      } else if (s.arrowMove) {
        // No real movement → treat as a click on the arrow.
        this._beginGenericMove(s.arrowMove);
      }
    },

    _startViewRotation(axisName, angle) {
      const THREE = this._THREE;
      // If there's a tween already running for view-rotation, snap it to
      // its end first so successive key presses compose cleanly.
      if (this._viewRotation) {
        const remaining = this._viewRotation.targetAngle - this._viewRotation.appliedAngle;
        if (Math.abs(remaining) > 1e-6) {
          const q = new THREE.Quaternion().setFromAxisAngle(this._viewRotation.axis, remaining);
          this._cubeGroup.quaternion.premultiply(q);
        }
        this._viewRotation = null;
      }
      let axis;
      const camQ = new THREE.Quaternion();
      this._camera.getWorldQuaternion(camQ);
      if      (axisName === 'right')   axis = new THREE.Vector3(1, 0, 0).applyQuaternion(camQ);
      else if (axisName === 'up')      axis = new THREE.Vector3(0, 1, 0);
      else if (axisName === 'forward') axis = new THREE.Vector3(0, 0, -1).applyQuaternion(camQ);
      if (!axis) return;
      this._viewRotation = {
        axis,
        targetAngle: angle,
        appliedAngle: 0,
        elapsed: 0,
        duration: 0.16,
      };
      // The hover arrows reflect the current viewing angle; once that
      // changes the cached positions are wrong. Drop them.
      this._clearHover();
    },

    _stepViewRotation(dt) {
      const THREE = this._THREE;
      const v = this._viewRotation;
      v.elapsed += dt;
      const k = Math.min(1, v.elapsed / v.duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const wantedTotal = v.targetAngle * eased;
      const delta = wantedTotal - v.appliedAngle;
      v.appliedAngle = wantedTotal;
      const q = new THREE.Quaternion().setFromAxisAngle(v.axis, delta);
      this._cubeGroup.quaternion.premultiply(q).normalize();
      if (k >= 1) {
        this._viewRotation = null;
        this._saveState();
        this._reevalHoverAtLastPointer();
      }
    },

    _rotateCubeByScreen(dx, dy) {
      const THREE = this._THREE;
      const speed = 0.008;
      // Use the camera's *world-space local axes* (its +X and +Y rows
      // of the world matrix) as the rotation axes, NOT world (1,0,0)
      // and (0,1,0). The camera sits high and forward of the cube, so
      // its real screen-vertical axis is tilted ~30° away from world
      // +Y — using world up for yaw produced a clearly visible wobble
      // on every horizontal swipe (the cube actually was rotating
      // around the wrong axis). Extracting the basis from the camera
      // matrix gives the true screen-aligned axes.
      const camRight = new THREE.Vector3();
      const camUp = new THREE.Vector3();
      const camBack = new THREE.Vector3();
      this._camera.matrixWorld.extractBasis(camRight, camUp, camBack);
      // Compose into a *single* axis-angle so the result is a true
      // trackball rotation rather than a yaw-then-pitch sequence.
      const axis = camUp.clone().multiplyScalar(dx).add(camRight.clone().multiplyScalar(dy));
      const angle = axis.length() * speed;
      if (angle < 1e-6) return;
      axis.normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
      // Renormalize after every step — long sessions otherwise lose
      // unit-length precision and the rotation starts to drift.
      this._cubeGroup.quaternion.premultiply(q).normalize();
    },

    // -- Hover-driven turn-arrow indicators ----------------------------

    onWrapPointerMoveHover(ev) {
      // Remember the cursor coordinates so we can re-evaluate hover
      // after a slice animation completes (the user typically presses
      // A/D/W/S/Q/E in rapid succession on the *same* sticker, but the
      // cubies move under the cursor between moves — without this the
      // second key falls back to the U/D/L/R/F/B face-notation path,
      // which is almost never what was intended).
      this._lastPointerX = ev.clientX;
      this._lastPointerY = ev.clientY;
      if (this._dragState || this._currentMove) return;
      // If the cursor is currently over (or inside) one of the arrow
      // buttons, leave the existing hover state alone — otherwise the
      // raycaster would find no cubie, clear the arrows, and the user
      // could never reach them.
      const t = ev.target;
      if (t && t.closest && t.closest('.cubicle-arrow')) return;
      this._updateHover(ev);
    },

    _reevalHoverAtLastPointer() {
      if (this._dragState || this._currentMove) return;
      if (typeof this._lastPointerX !== 'number') return;
      this._updateHover({ clientX: this._lastPointerX, clientY: this._lastPointerY });
    },

    _clearHover() {
      if (this.hoverArrows.length) this.hoverArrows = [];
      this._hoverContext = null;
      this._lastHoverSig = '';
      if (this._hoverHighlight) this._hoverHighlight.visible = false;
    },

    _updateHover(ev) {
      if (!this._cubies || !this._cubeGroup) return this._clearHover();
      const THREE = this._THREE;
      const rect = this._canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((ev.clientX - rect.left) / rect.width) * 2 - 1,
        -((ev.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this._raycaster.setFromCamera(ndc, this._camera);
      const hits = this._raycaster.intersectObjects(this._cubies, false);
      if (!hits.length) return this._clearHover();
      const hit = hits[0];
      const cubie = hit.object;

      // Face normal in world space, transformed via the cubie's matrix.
      const worldNormal = hit.face.normal
        .clone()
        .transformDirection(cubie.matrixWorld)
        .normalize();
      // Same, but in the cube's local frame so we can talk about slices.
      const cubeWorldInv = new THREE.Matrix4().copy(this._cubeGroup.matrixWorld).invert();
      const localNormal = worldNormal.clone().transformDirection(cubeWorldInv);
      const fx = Math.abs(localNormal.x), fy = Math.abs(localNormal.y), fz = Math.abs(localNormal.z);
      let faceAxisName, faceAxisSign;
      if (fx >= fy && fx >= fz) { faceAxisName = 'x'; faceAxisSign = Math.sign(localNormal.x) || 1; }
      else if (fy >= fz)        { faceAxisName = 'y'; faceAxisSign = Math.sign(localNormal.y) || 1; }
      else                       { faceAxisName = 'z'; faceAxisSign = Math.sign(localNormal.z) || 1; }
      const faceLocalVec = new THREE.Vector3(); faceLocalVec[faceAxisName] = faceAxisSign;

      // Sticker center on screen — for arrow placement.
      const cubieWorld = new THREE.Vector3();
      cubie.getWorldPosition(cubieWorld);
      const stickerWorld = cubieWorld.clone().add(worldNormal.clone().multiplyScalar(0.5));
      const stickerNDC = stickerWorld.clone().project(this._camera);
      const stickerX = (stickerNDC.x * 0.5 + 0.5) * rect.width;
      const stickerY = (-stickerNDC.y * 0.5 + 0.5) * rect.height;

      // Camera-aligned screen-space directions, expressed in world space.
      const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this._camera.quaternion);
      const camUp    = new THREE.Vector3(0, 1, 0).applyQuaternion(this._camera.quaternion);
      const projectOnFace = (v) => {
        const out = v.clone().sub(worldNormal.clone().multiplyScalar(v.dot(worldNormal)));
        if (out.lengthSq() < 1e-6) return null;
        return out.normalize();
      };
      const planeUp = projectOnFace(camUp);
      const planeRight = projectOnFace(camRight);
      if (!planeUp || !planeRight) return this._clearHover();

      // Quantize a world in-plane direction onto the cube-local axis it
      // most aligns with, then compute the resulting slice rotation.
      const cubeQuatInv = this._cubeGroup.quaternion.clone().invert();
      const arrowFromWorldDir = (worldDir, name, rotDeg, offset) => {
        const local = worldDir.clone().applyQuaternion(cubeQuatInv);
        const ax = Math.abs(local.x), ay = Math.abs(local.y), az = Math.abs(local.z);
        let dragAxis, dragSign;
        if (ax >= ay && ax >= az) { dragAxis = 'x'; dragSign = Math.sign(local.x) || 1; }
        else if (ay >= az)        { dragAxis = 'y'; dragSign = Math.sign(local.y) || 1; }
        else                       { dragAxis = 'z'; dragSign = Math.sign(local.z) || 1; }
        if (dragAxis === faceAxisName) return null; // can't drag into the face
        const dragVec = new THREE.Vector3(); dragVec[dragAxis] = dragSign;
        // The slice axis is whatever is perpendicular to both the face
        // normal and the drag direction. The order is faceNormal × drag
        // (NOT drag × faceNormal) so the rotation carries the clicked
        // cubie *in* the drag direction — the previous order produced
        // the opposite rotation, e.g. clicking the up-arrow rotated the
        // slice so the cubie moved down. Right-hand-rule sanity check
        // for the front face: face=+Z, drag=+Y, axis = +Z × +Y = -X,
        // so positive rotation around -X = negative rotation around +X
        // which Rx-rotates the front-center cubie from +Z toward +Y. ✓
        const rotAxis = new THREE.Vector3().crossVectors(faceLocalVec, dragVec);
        const rx = Math.round(rotAxis.x), ry = Math.round(rotAxis.y), rz = Math.round(rotAxis.z);
        let axisName, sign;
        if (rx) { axisName = 'x'; sign = rx; }
        else if (ry) { axisName = 'y'; sign = ry; }
        else { axisName = 'z'; sign = rz; }
        const sliceCoord = Math.round(cubie.position[axisName]);
        return {
          key: `${name}:${axisName}:${sliceCoord}:${sign}`,
          name,
          x: stickerX + offset[0],
          y: stickerY + offset[1],
          rotDeg,
          move: { axisName, sliceCoord, sign, turns: 1 },
        };
      };

      const ARROW_PX = 56;
      const candidates = [
        arrowFromWorldDir(planeUp,                       'up',    0,   [0, -ARROW_PX]),
        arrowFromWorldDir(planeUp.clone().negate(),      'down',  180, [0,  ARROW_PX]),
        arrowFromWorldDir(planeRight,                    'right', 90,  [ ARROW_PX, 0]),
        arrowFromWorldDir(planeRight.clone().negate(),   'left',  270, [-ARROW_PX, 0]),
      ];
      const arrows = candidates.filter(Boolean);

      // Pick which face Q/E rotates. Concept: the outermost face the
      // hovered cubie actually belongs to — i.e. if the cubie sits on
      // one of the cube's outer edges relative to the hovered face,
      // the adjacent face wins. Center cubie of the face falls back to
      // the face itself. Corner cubies (on two edges of the face) use
      // the cursor's offset within the sticker as a tie-breaker. This
      // makes the BACK face reachable from a tilted front view by
      // hovering a top cubie's back row, etc.
      const inPlaneAxes = ['x', 'y', 'z'].filter((a) => a !== faceAxisName);
      const axisB = inPlaneAxes[0];
      const axisC = inPlaneAxes[1];
      const cubieB = Math.round(cubie.position[axisB]);
      const cubieC = Math.round(cubie.position[axisC]);
      let qeAxisName, qeSliceCoord;
      if (cubieB === 0 && cubieC === 0) {
        qeAxisName = faceAxisName;
        qeSliceCoord = faceAxisSign;
      } else if (cubieB !== 0 && cubieC === 0) {
        qeAxisName = axisB;
        qeSliceCoord = cubieB;
      } else if (cubieB === 0 && cubieC !== 0) {
        qeAxisName = axisC;
        qeSliceCoord = cubieC;
      } else {
        // Corner cubie — compare the cursor's local-space offset along
        // the two in-plane axes to see which edge it leans toward.
        const hitLocal = hit.point.clone().applyMatrix4(cubeWorldInv);
        const offsetB = hitLocal[axisB] - cubie.position[axisB];
        const offsetC = hitLocal[axisC] - cubie.position[axisC];
        if (Math.abs(offsetB) > Math.abs(offsetC)) {
          qeAxisName = axisB;
          qeSliceCoord = cubieB;
        } else {
          qeAxisName = axisC;
          qeSliceCoord = cubieC;
        }
      }

      // CCW = positive rotation around the face's outward normal
      // (right-hand rule). CW = negative. Named explicitly so the
      // corner buttons and key bindings are unambiguous regardless
      // of which letter is bound to which.
      const faceCCW = { axisName: qeAxisName, sliceCoord: qeSliceCoord, sign:  qeSliceCoord, turns: 1 };
      const faceCW  = { axisName: qeAxisName, sliceCoord: qeSliceCoord, sign: -qeSliceCoord, turns: 1 };

      this._hoverContext = {
        cubie,
        faceAxisName,
        faceAxisSign,
        arrows: arrows.reduce((m, a) => { m[a.name] = a; return m; }, {}),
        faceCCW,
        faceCW,
      };

      // Place the wireframe highlight box on the hovered cubie. The
      // mesh lives in the scene (not the cube group) so we transform
      // its position/quaternion explicitly to the cubie's *world*
      // transform — this also automatically handles the case where the
      // cubie is currently parented to the rotor during an animation.
      if (this._hoverHighlight) {
        cubie.getWorldPosition(this._hoverHighlight.position);
        cubie.getWorldQuaternion(this._hoverHighlight.quaternion);
        this._hoverHighlight.visible = true;
      }

      // Two diagonal corner buttons that turn the cubie's outer face
      // CCW (top-left) and CW (top-right). For clickers — the keyboard
      // already exposes the same via Q/E.
      const CORNER = ARROW_PX * 0.78;
      const rotArrows = [
        {
          key: 'ccw',
          name: 'ccw',
          kind: 'rotate-ccw',
          x: stickerX - CORNER,
          y: stickerY - CORNER,
          move: faceCCW,
        },
        {
          key: 'cw',
          name: 'cw',
          kind: 'rotate-cw',
          x: stickerX + CORNER,
          y: stickerY - CORNER,
          move: faceCW,
        },
      ];
      const all = arrows.concat(rotArrows);

      // Avoid pointless Vue re-renders if nothing actually changed.
      const sig = all.map(a => a.key + '|' + a.x.toFixed(0) + '|' + a.y.toFixed(0)).join(';');
      if (sig === this._lastHoverSig) return;
      this._lastHoverSig = sig;
      this.hoverArrows = all;
    },

    // -------------- Keyboard + button moves --------------------------------

    onKey(ev) {
      // View-changing keys (resetView, Escape, view-snap 1-6,
      // Shift-front-view) are allowed at any time — even mid-animation,
      // so the user can reorient the cube while a scramble is still
      // playing out. Slice-rotation keys (face notation + hover keys +
      // tilt) are gated on `_currentMove` further down.
      const k = ev.key;
      if (k === 'Escape') { this.onResetClick(); return; }
      if (k === 'v' || k === 'V' || k === 'Home') {
        ev.preventDefault();
        this.resetView();
        return;
      }

      // Cube reorientation from the current view. Pitch/yaw on the arrow
      // keys, roll on Z/X. We intentionally do not bind space —
      // scrambling is destructive and a far-too-common stray keystroke.
      const VIEW_KEYS = {
        ArrowUp:    ['right',   -1], // pitch top toward viewer
        ArrowDown:  ['right',    1], // pitch top away
        ArrowLeft:  ['up',       1], // yaw left
        ArrowRight: ['up',      -1], // yaw right
        z:          ['forward',  1], // roll CCW
        Z:          ['forward',  1],
        x:          ['forward', -1], // roll CW
        X:          ['forward', -1],
      };
      if (Object.prototype.hasOwnProperty.call(VIEW_KEYS, k)) {
        ev.preventDefault();
        const [axisName, sign] = VIEW_KEYS[k];
        // Shift = "big step" — exactly 90° per press, so two presses
        // flip the cube to the opposite side. Plain press stays gentle
        // for nudging the view.
        const step = ev.shiftKey ? (Math.PI / 2) : (Math.PI / 12);
        this._startViewRotation(axisName, sign * step);
        return;
      }

      // Digits 1-6 (independent of keyboard layout via ev.code) snap
      // a coloured side into view:
      //   plain 1-6   → that colour goes to the TOP
      //   Shift+1-6   → that colour goes to the FRONT (white still up
      //                  for the four side colours; for white/yellow
      //                  themselves it's the front-of-cube colour
      //                  swap, since "white up" and "white front" are
      //                  geometrically incompatible).
      const NUMBER_TO_FACE = { '1': 'U', '2': 'D', '3': 'R', '4': 'L', '5': 'F', '6': 'B' };
      if (ev.code && /^Digit[1-6]$/.test(ev.code)) {
        ev.preventDefault();
        const digit = ev.code.slice(5);
        const face = NUMBER_TO_FACE[digit];
        if (ev.shiftKey) this.snapToFrontView(face);
        else this.snapToView(face);
        return;
      }
      // Fallback for keyboards where ev.code isn't reported the
      // expected way: also match the literal digit character.
      if (Object.prototype.hasOwnProperty.call(NUMBER_TO_FACE, k)) {
        ev.preventDefault();
        this.snapToView(NUMBER_TO_FACE[k]);
        return;
      }

      // Below this point are slice/rotation keys — these have to
      // wait for any in-flight slice animation to finish so we don't
      // try to compose two slice moves on the same rotor.
      if (this._currentMove) return;

      // Hover-aware slice keys. While the cursor is on a sticker, A/D
      // and W/S spin the row / column under the cursor (horizontal /
      // vertical drag-equivalents) and Q/E spin the *face* the cursor
      // is on (CW / CCW from outside). When the cursor isn't on a
      // sticker these keys are silent — that's intentional, the user
      // gets the canonical U/D/L/R/F/B notation instead.
      const lk = k.toLowerCase();
      if (this._hoverContext && 'adwsqe'.includes(lk)) {
        ev.preventDefault();
        this._sliceFromHoverKey(lk);
        return;
      }

      const upper = k.toUpperCase();
      if ('UDLRFB'.includes(upper)) {
        ev.preventDefault();
        const prime = ev.shiftKey ? "'" : '';
        // Don't reorient the cube — keep it where it is, and let
        // _notationToMove pick the slice whose centre is currently
        // most aligned with the requested side of the screen.
        this.queueMove(upper + prime);
      }
    },

    _sliceFromHoverKey(key) {
      const ctx = this._hoverContext;
      if (!ctx) return;
      let move = null;
      if      (key === 'a') move = ctx.arrows.left  && ctx.arrows.left.move;
      else if (key === 'd') move = ctx.arrows.right && ctx.arrows.right.move;
      else if (key === 'w') move = ctx.arrows.up    && ctx.arrows.up.move;
      else if (key === 's') move = ctx.arrows.down  && ctx.arrows.down.move;
      else if (key === 'q') move = ctx.faceCCW;
      else if (key === 'e') move = ctx.faceCW;
      if (move) this._beginGenericMove(move);
    },

    queueMove(notation) {
      this._queue.push(this._notationToMove(notation));
    },

    _notationToMove(notation) {
      // Resolve "U/D/L/R/F/B" against the cube's *current* visible
      // orientation without reorienting it. The cube can be at any
      // tilt — we find the face whose centre is currently most aligned
      // with the requested side of the user's view, with a visibility
      // bias so "L" picks "visible left" rather than "back-left".
      const face = notation[0];
      const inverse = notation.includes("'");
      const turns = notation.includes('2') ? 2 : 1;
      const T = this._THREE;

      // Camera direction "toward camera" from origin. For F/B we use
      // this so a fixed-axis cube tilt doesn't make F mean a slice
      // that's not actually facing the user.
      const camDir = this._camera ? this._camera.position.clone().normalize() : new T.Vector3(0, 0, 1);

      const TARGETS = {
        U: new T.Vector3(0,  1, 0),
        D: new T.Vector3(0, -1, 0),
        L: new T.Vector3(-1, 0, 0),
        R: new T.Vector3(1,  0, 0),
        F: camDir.clone(),
        B: camDir.clone().negate(),
      };
      const target = TARGETS[face];
      if (!target) return { axisName: 'y', sliceCoord: 1, sign: 1, turns: 1 };

      const FACE_LOCALS = [
        new T.Vector3( 0,  1, 0),
        new T.Vector3( 0, -1, 0),
        new T.Vector3(-1,  0, 0),
        new T.Vector3( 1,  0, 0),
        new T.Vector3( 0,  0, 1),
        new T.Vector3( 0,  0, -1),
      ];

      const cubeQuat = this._cubeGroup.quaternion;
      let bestLocal = null;
      let bestScore = -Infinity;
      for (const local of FACE_LOCALS) {
        const world = local.clone().applyQuaternion(cubeQuat);
        const alignment = world.dot(target);
        const visibility = world.dot(camDir);
        // Base score = alignment with the requested side.
        //
        // Bonus rule: when a face is BOTH visibly facing the camera
        // AND has a strong alignment with the target, give it a big
        // bump. This lets "L" pick the orange face on a 50° tilted
        // cube (front-left, visible) over the blue face (back-left,
        // hidden) — but it never penalises hidden faces. Previously
        // the algorithm used a hidden-penalty, which made `B` lose to
        // `D` for the default camera (both are hidden, but `B` is
        // hidden "more strongly").
        let score = alignment;
        if (visibility > 0.1 && alignment > 0.3) score += 10;
        if (score > bestScore) {
          bestScore = score;
          bestLocal = local;
        }
      }

      const c = bestLocal;
      const ax = Math.abs(c.x), ay = Math.abs(c.y), az = Math.abs(c.z);
      let axisName, sliceCoord;
      if (ax >= ay && ax >= az) { axisName = 'x'; sliceCoord = Math.sign(c.x) || 1; }
      else if (ay >= az)         { axisName = 'y'; sliceCoord = Math.sign(c.y) || 1; }
      else                        { axisName = 'z'; sliceCoord = Math.sign(c.z) || 1; }

      // Standard "CW seen from outside the face": rotation around the
      // face's outward normal by -π/2. In local rotation around the
      // dominant axis that's `sign = -sliceCoord`. Shift inverts.
      const sign = -sliceCoord * (inverse ? -1 : 1);
      return { axisName, sliceCoord, sign, turns };
    },

    _beginGenericMove(move) {
      const { axisName, sliceCoord, sign, turns = 1 } = move;
      // Animation will move pieces around — kill any stale hover hints.
      this._clearHover();
      this._lastHoverSig = '';
      const slice = this._cubies.filter(
        (c) => Math.round(c.position[axisName]) === sliceCoord,
      );
      if (!slice.length) return;
      const rotor = new this._THREE.Group();
      this._cubeGroup.add(rotor); // attach under cubeGroup so the user's
                                  // cube rotation also applies (and the
                                  // animated rotor inherits it).
      for (const c of slice) rotor.attach(c);

      // While a scramble queue is draining, fly through the moves —
      // scrambling 22 moves at 0.22 s each is way too leisurely. User
      // moves (single queued from arrow / key / drag) get the full
      // animation time so they read as deliberate.
      const perMove = this._queue.length > 0 ? 0.09 : 0.22;
      this._currentMove = {
        rotor,
        slice,
        axis: axisName,
        targetAngle: (sign * Math.PI / 2) * turns,
        elapsed: 0,
        duration: perMove * turns,
      };
      this.busy = true;
    },

    _stepMove(dt) {
      const m = this._currentMove;
      m.elapsed += dt;
      const k = Math.min(1, m.elapsed / m.duration);
      const eased = 1 - Math.pow(1 - k, 3);
      m.rotor.rotation[m.axis] = eased * m.targetAngle;
      if (k >= 1) {
        m.rotor.rotation[m.axis] = m.targetAngle;
        m.rotor.updateMatrixWorld(true);
        // Reattach cubies to the main cube group, then snap their local
        // transforms back onto the integer/quaternion lattice so we don't
        // accumulate floating-point drift across many moves.
        for (const c of [...m.rotor.children]) {
          this._cubeGroup.attach(c);
          c.position.set(
            Math.round(c.position.x),
            Math.round(c.position.y),
            Math.round(c.position.z),
          );
          this._snapQuaternion(c.quaternion);
          c.updateMatrix();
        }
        this._cubeGroup.remove(m.rotor);
        this._currentMove = null;
        // Keep `busy` true if there are still queued moves — that's
        // how the dock buttons stop flickering during a scramble. busy
        // only drops to false on the *last* move in the queue.
        this.busy = this._queue.length > 0;
        this.moveCount++;
        this.checkSolved();
        this._saveState();
        // Cubies have shifted under the cursor — the hover state from
        // before the move now points at the wrong cubie. Re-cast a ray
        // at the last known pointer position so successive A/D/W/S/Q/E
        // keys keep targeting whatever's currently under the mouse.
        this._reevalHoverAtLastPointer();
      }
    },

    _snapQuaternion(q) {
      // Snap an arbitrary quaternion to the nearest cube-symmetry rotation.
      //
      // Per-component snapping of a quaternion's (x,y,z,w) doesn't work —
      // it can produce orientations that aren't among the 24 valid cube
      // rotations, which then leaves "internal" cubie faces (which we
      // painted body-black) facing outward. So we snap the ROTATION MATRIX
      // instead: take the quaternion's 3×3 rotation, round each entry to
      // {-1, 0, 1}, and rebuild the quaternion. For any quaternion close
      // to a valid cube rotation this yields an exact axis-aligned
      // permutation matrix, which means every cubie's stickered faces
      // continue to point at "outward" world directions.
      const THREE = this._THREE;
      const m = new THREE.Matrix4().makeRotationFromQuaternion(q);
      const e = m.elements;
      const snap = (v) => (Math.abs(v) < 0.5 ? 0 : (v > 0 ? 1 : -1));
      // Matrix4 is column-major; the 3×3 rotation lives in indexes
      // 0,1,2,4,5,6,8,9,10.
      e[0] = snap(e[0]); e[1] = snap(e[1]); e[2] = snap(e[2]);
      e[4] = snap(e[4]); e[5] = snap(e[5]); e[6] = snap(e[6]);
      e[8] = snap(e[8]); e[9] = snap(e[9]); e[10] = snap(e[10]);
      q.setFromRotationMatrix(m);
    },

    _isValidCubieState(originalIdx, position, quaternion) {
      // A cubie is in a *valid* state when each of the faces that was
      // stickered at build time still points to an outward world
      // direction at its current position. That's a stricter invariant
      // than "the quaternion is a cube symmetry" — every one of the 24
      // cube symmetries is a valid rotation in the abstract, but only 3
      // of them (corners), 4 (edges), or 24 (centers) leave a particular
      // cubie's stickers facing outward at any given grid position.
      // Anything else means the stored state would render with body-
      // black showing through the cube exterior, which is the bug we
      // want to catch.
      const THREE = this._THREE;
      // Original build position from the deterministic index used in
      // buildCube(): nested x∈{-1,0,1}, y∈{-1,0,1}, z∈{-1,0,1}.
      const ox = Math.floor(originalIdx / 9) - 1;
      const oy = Math.floor(originalIdx / 3) % 3 - 1;
      const oz = (originalIdx % 3) - 1;
      // Outward directions at current grid position.
      const cx = Math.round(position[0]);
      const cy = Math.round(position[1]);
      const cz = Math.round(position[2]);
      const want = new Set();
      if (cx !== 0) want.add(`${cx},0,0`);
      if (cy !== 0) want.add(`0,${cy},0`);
      if (cz !== 0) want.add(`0,0,${cz}`);
      // Stickered face normals (in cubie-local space) — exactly the
      // outward directions at the *original* position.
      const normals = [];
      if (ox !== 0) normals.push(new THREE.Vector3(ox, 0, 0));
      if (oy !== 0) normals.push(new THREE.Vector3(0, oy, 0));
      if (oz !== 0) normals.push(new THREE.Vector3(0, 0, oz));
      if (normals.length !== want.size) return false;
      const have = new Set();
      const q = new THREE.Quaternion(quaternion[0], quaternion[1], quaternion[2], quaternion[3]);
      for (const n of normals) {
        n.applyQuaternion(q);
        const rx = Math.round(n.x), ry = Math.round(n.y), rz = Math.round(n.z);
        if (Math.abs(rx * rx + ry * ry + rz * rz - 1) > 0.01) return false;
        have.add(`${rx},${ry},${rz}`);
      }
      if (have.size !== want.size) return false;
      for (const k of have) if (!want.has(k)) return false;
      return true;
    },

    checkSolved() {
      const eps = 0.01;
      const identityCheck = this._cubies.every((c) => {
        const e = c.rotation;
        const mods = [Math.abs(e.x), Math.abs(e.y), Math.abs(e.z)];
        return mods.every((m) => m < eps || Math.abs(m - Math.PI * 2) < eps);
      });
      this.solved = identityCheck && this.moveCount > 0;
    },

    async scramble() {
      if (this.busy) return;
      this.solved = false;
      this.moveCount = 0;
      // Generate locally — the cube is the source of truth for its own
      // state. We still fire-and-forget a games.scramble event to the
      // server so any future telemetry has a record, but the actual moves
      // happen here regardless of network state.
      const moves = this._localScramble(22);
      this.applyScramble(moves);
      const stage = window.__stage;
      if (stage && stage.send) {
        stage.send('games.scramble', { count: 22 }).catch(() => {});
      }
    },

    _localScramble(n) {
      const faces = ['U', 'D', 'L', 'R', 'F', 'B'];
      const suffixes = ['', "'", '2'];
      const out = [];
      let last = '';
      for (let i = 0; i < n; i++) {
        const pool = faces.filter((f) => f !== last);
        const face = pool[Math.floor(Math.random() * pool.length)];
        out.push(face + suffixes[Math.floor(Math.random() * suffixes.length)]);
        last = face;
      }
      return out;
    },

    applyScramble(moves) {
      for (const m of moves) this.queueMove(m);
    },

    reset() {
      if (this.busy) return;
      this._queue = [];
      this._clearState();
      this.buildCube();
      this.solved = false;
      this.resetArmed = false;
      if (this._resetTimer) { clearTimeout(this._resetTimer); this._resetTimer = null; }
    },

    onResetClick() {
      // Two-step confirm — first click arms, second click within the
      // window actually resets. Stops accidental clicks from blowing
      // up a half-solve.
      if (this.busy) return;
      if (this.resetArmed) {
        this.reset();
        return;
      }
      this.resetArmed = true;
      if (this._resetTimer) clearTimeout(this._resetTimer);
      this._resetTimer = setTimeout(() => {
        this.resetArmed = false;
        this._resetTimer = null;
      }, 2500);
    },

    // -------------- Public methods called by the game chrome ----------------

    resetView() {
      // Default cube orientation is "white up" — the canonical solve
      // starting position. Same as clicking the "1" view button.
      this.snapToView('U');
    },

    snapToView(id) {
      if (!this._cubeGroup || !this._THREE) return;
      const T = this._THREE;
      const R = Math.SQRT1_2; // sin/cos of π/4 — rotation quaternion components for 90° turns
      // Each quaternion rotates the cube so the named face's centre
      // piece is at world +Y (the top of the view).
      const TARGETS = {
        U: new T.Quaternion( 0, 0,  0, 1), // white up — identity
        D: new T.Quaternion( 1, 0,  0, 0), // yellow up — Rx(π)
        R: new T.Quaternion( 0, 0,  R, R), // red up — Rz(+π/2)
        L: new T.Quaternion( 0, 0, -R, R), // orange up — Rz(-π/2)
        F: new T.Quaternion(-R, 0,  0, R), // green up — Rx(-π/2)
        B: new T.Quaternion( R, 0,  0, R), // blue up — Rx(+π/2)
      };
      const target = TARGETS[id];
      if (!target) return;
      this._startSlerpToQuat(target);
    },

    snapToFrontView(id) {
      // Shift+1..6 — bring this colour to the FRONT (facing the
      // camera). For the four side colours we additionally keep white
      // on top. For white and yellow that's geometrically impossible
      // (the front face would also be the top), so we just pick a
      // sensible default: bring that colour to the front, side colours
      // stay where they are.
      if (!this._cubeGroup || !this._THREE) return;
      const T = this._THREE;
      const R = Math.SQRT1_2;
      const TARGETS = {
        // Rx(+π/2) brings cube-local +Y (white) up-and-then-front;
        // Rx(-π/2) brings cube-local -Y (yellow) up-and-then-front.
        // Previously these were sign-flipped, which made Shift+1 show
        // yellow and Shift+2 show white. Triple-checked vs. the
        // rotation matrix this time.
        U: new T.Quaternion( R, 0,  0, R), // white front (blue top)
        D: new T.Quaternion(-R, 0,  0, R), // yellow front (green top)
        R: new T.Quaternion( 0, -R, 0, R), // red front, white up
        L: new T.Quaternion( 0,  R, 0, R), // orange front, white up
        F: new T.Quaternion( 0,  0, 0, 1), // green front, white up (identity)
        B: new T.Quaternion( 0,  1, 0, 0), // blue front, white up
      };
      const target = TARGETS[id];
      if (!target) return;
      this._startSlerpToQuat(target);
    },

    // -- Canonical-orientation snapping for face-notation keys -----

    _nearestCanonicalQuat() {
      // Return the unit quaternion describing the closest of the 24
      // cube symmetries to the cube's current orientation. We compute
      // it by snapping the cube's local +X and +Y axes to whichever
      // world axis they're most aligned with, then deriving the
      // right-handed +Z from x × y.
      const T = this._THREE;
      const q = this._cubeGroup.quaternion;
      const xLocal = new T.Vector3(1, 0, 0).applyQuaternion(q);
      const yLocal = new T.Vector3(0, 1, 0).applyQuaternion(q);
      const snap = (v) => {
        const ax = Math.abs(v.x), ay = Math.abs(v.y), az = Math.abs(v.z);
        if (ax >= ay && ax >= az) return new T.Vector3(Math.sign(v.x) || 1, 0, 0);
        if (ay >= az)              return new T.Vector3(0, Math.sign(v.y) || 1, 0);
        return new T.Vector3(0, 0, Math.sign(v.z) || 1);
      };
      const x = snap(xLocal);
      let y = snap(yLocal);
      if (Math.abs(x.dot(y)) > 0.5) {
        // Snap collision — pick a y orthogonal to x. Fall back to
        // identity for that axis.
        if (x.x !== 0) y = new T.Vector3(0, 1, 0);
        else if (x.y !== 0) y = new T.Vector3(1, 0, 0);
        else y = new T.Vector3(0, 1, 0);
      }
      const z = new T.Vector3().crossVectors(x, y);
      const m = new T.Matrix4().makeBasis(x, y, z);
      return new T.Quaternion().setFromRotationMatrix(m);
    },

    _isCanonicalQuat() {
      const canonical = this._nearestCanonicalQuat();
      // angleTo returns radians in [0, π]; under ~3° feels like a
      // perfectly-aligned canonical orientation in practice.
      return this._cubeGroup.quaternion.angleTo(canonical) < 0.05;
    },

    _startSlerpToQuat(targetQ) {
      // Spherical-linear-interpolate from the current cube quaternion
      // to the target. The cube's slice-rotation animation also lives
      // on the render loop, so we cancel any in-flight incremental
      // view rotation to avoid composing them.
      this._viewRotation = null;
      this._viewSlerp = {
        start: this._cubeGroup.quaternion.clone(),
        end: targetQ.clone(),
        elapsed: 0,
        duration: 0.35,
      };
      this._clearHover();
    },

    _stepSlerp(dt) {
      const s = this._viewSlerp;
      s.elapsed += dt;
      const k = Math.min(1, s.elapsed / s.duration);
      const eased = 1 - Math.pow(1 - k, 3);
      this._cubeGroup.quaternion.copy(s.start).slerp(s.end, eased).normalize();
      if (k >= 1) {
        this._viewSlerp = null;
        this._saveState();
        this._reevalHoverAtLastPointer();
        // If a face notation was queued while we were snapping to
        // canonical, fire it now that the cube is aligned. _notationToMove
        // will read the freshly-snapped quaternion and pick the correct
        // slice (the user's intended "visible left", etc.).
        if (this._pendingPostSlerp) {
          const move = this._pendingPostSlerp;
          this._pendingPostSlerp = null;
          this.queueMove(move);
        }
      }
    },

    async enterVR() {
      if (this.xrActive) return;
      try {
        const session = await this._t3d.enterVR(this._renderer);
        this.xrActive = true;
        session.addEventListener('end', () => { this.xrActive = false; });
      } catch (e) {
        this.$emit('notify', { text: 'WebXR session refused: ' + e.message, level: 'warn' });
      }
    },
  },
};
</script>
