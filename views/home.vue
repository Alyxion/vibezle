<template>
  <div class="vibezle-root">
    <header class="vibezle-bar">
      <button
        v-if="!activeGame"
        class="vibezle-logo"
        @click="openTile"
        title="Vibezle"
      >
        <span class="vibezle-logo-dot"></span>
        <span class="vibezle-logo-text">vibezle</span>
        <span class="vibezle-logo-sub">— while the agents are still thinking.</span>
      </button>
      <button
        v-else
        class="vibezle-back"
        @click="openTile"
        title="Back to home"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path fill="currentColor" d="M14.7 5.3 8 12l6.7 6.7 1.4-1.4L10.8 12l5.3-5.3z"/>
        </svg>
        <span class="vibezle-back-text">Home</span>
      </button>
      <div class="vibezle-bar-right">
        <span v-if="activeGame" class="vibezle-current">{{ activeGameMeta.name }}</span>
        <button class="vibezle-iconbtn" @click="toggleFullscreen" :title="fullscreen ? 'Exit fullscreen' : 'Fullscreen'">
          <svg v-if="!fullscreen" viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M4 9V4h5v2H6v3H4Zm11-5h5v5h-2V6h-3V4ZM4 15h2v3h3v2H4v-5Zm14 0h2v5h-5v-2h3v-3Z"/></svg>
          <svg v-else viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M5 9h4V5H7v2H5v2Zm10-4h-2v4h4V7h-2V5Zm-6 14H7v-2H5v-2h4v4Zm6 0h-2v-4h4v2h-2v2Z"/></svg>
        </button>
      </div>
    </header>

    <main class="vibezle-main">
      <section v-if="!activeGame" class="vibezle-tiles">
        <p class="vibezle-greeting">
          Pick a game. Your agent is still running — we'll keep an eye on it.
        </p>
        <div class="vibezle-grid">
          <button
            v-for="g in games"
            :key="g.id"
            class="vibezle-tile"
            :class="{ 'vibezle-tile-disabled': !g.playable }"
            @click="g.playable && launchGame(g.id)"
            :style="{ background: g.tile }"
          >
            <div class="vibezle-tile-emoji" v-html="g.icon"></div>
            <div class="vibezle-tile-name">{{ g.name }}</div>
            <div class="vibezle-tile-sub">{{ g.tagline }}</div>
            <div class="vibezle-tile-badge" v-if="g.vr">VR</div>
            <div class="vibezle-tile-soon" v-if="!g.playable">Soon</div>
          </button>
        </div>
      </section>
      <section v-else class="vibezle-game-area">
        <component :is="activeGame" :stage-ref="$stage" @notify="pushNotification" />
      </section>

      <div class="vibezle-notify-area" aria-live="polite">
        <transition-group name="vibezle-toast">
          <div v-for="n in notifications" :key="n.id" class="vibezle-toast" :class="'vibezle-toast-' + n.level">
            <span class="vibezle-toast-text">{{ n.text }}</span>
          </div>
        </transition-group>
      </div>

      <!-- Unified game-chrome: a single small cog in the bottom-right that
           expands into a tiny menu. Only visible when a 3D game is active.
           Niche features like Enter VR live here so they don't clutter
           individual games. -->
      <div v-if="activeGameMeta && activeGameMeta.vr" class="vibezle-chrome" :class="{ 'vibezle-chrome-open': chromeOpen }">
        <transition name="vibezle-chrome-menu">
          <div v-if="chromeOpen" class="vibezle-chrome-menu">
            <button
              class="vibezle-chrome-item"
              @click="enterVRIfAvailable"
              :disabled="!xrSupported"
              :title="xrSupported ? 'Enter VR session (WebXR)' : 'No WebXR headset detected in this browser'"
            >
              <svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M3 8h18a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-4.6a1.5 1.5 0 0 1-1.2-.6L13.6 14a2 2 0 0 0-3.2 0L8.8 15.4A1.5 1.5 0 0 1 7.6 16H3a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/></svg>
              <span>{{ xrSupported ? 'Enter VR' : 'VR — unavailable' }}</span>
            </button>
            <button class="vibezle-chrome-item" @click="resetActiveGameCamera" title="Reset camera / view">
              <svg viewBox="0 0 24 24" width="14" height="14"><path fill="currentColor" d="M12 4V1L7 6l5 5V7a6 6 0 0 1 6 6 6 6 0 0 1-6 6 6 6 0 0 1-6-6H4a8 8 0 0 0 16 0c0-4.4-3.6-8-8-8Z"/></svg>
              <span>Reset view</span>
            </button>
          </div>
        </transition>
        <button class="vibezle-chrome-cog" @click="chromeOpen = !chromeOpen" :title="chromeOpen ? 'Close' : 'Game settings'">
          <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm9.4 2.4-2.3-.4-.6-1.5 1.3-1.9-2.4-2.4-1.9 1.3-1.5-.6-.4-2.3h-3.4l-.4 2.3-1.5.6-1.9-1.3-2.4 2.4 1.3 1.9-.6 1.5-2.3.4v3.4l2.3.4.6 1.5-1.3 1.9 2.4 2.4 1.9-1.3 1.5.6.4 2.3h3.4l.4-2.3 1.5-.6 1.9 1.3 2.4-2.4-1.3-1.9.6-1.5 2.3-.4Z"/></svg>
        </button>
      </div>
    </main>

    <footer class="vibezle-status">
      <div class="vibezle-status-head">
        <span class="vibezle-status-dot" :class="'vibezle-status-dot-' + overallStatus"></span>
        <span class="vibezle-status-title">Agent fleet</span>
        <span class="vibezle-status-sub">{{ statusSubtitle }}</span>
        <span class="vibezle-status-spacer"></span>
        <button class="vibezle-status-toggle" @click="agentsExpanded = !agentsExpanded">
          {{ agentsExpanded ? 'collapse ▾' : 'expand ▴' }}
        </button>
      </div>
      <div class="vibezle-status-body" v-show="agentsExpanded">
        <div v-for="a in agents" :key="a.id" class="vibezle-agent">
          <div class="vibezle-agent-row">
            <span class="vibezle-agent-name">{{ a.name }}</span>
            <span class="vibezle-agent-state" :class="'vibezle-agent-state-' + a.state">{{ a.state }}</span>
            <span class="vibezle-agent-elapsed">{{ formatElapsed(a.startedAt) }}</span>
          </div>
          <div class="vibezle-agent-task">{{ a.task }}</div>
          <div class="vibezle-progress">
            <div class="vibezle-progress-bar" :style="{ width: a.progress + '%', background: a.state === 'error' ? '#f87171' : (a.state === 'done' ? '#34d399' : '#60a5fa') }"></div>
          </div>
        </div>
      </div>
    </footer>
  </div>
</template>

<script>
import Cubicle from './cubicle.vue';
import Tilt from './tilt.vue';
import Sudoku from './sudoku.vue';

const ALL_GAMES = [
  { id: 'cubicle', name: 'Cubicle',   tagline: 'Twist a glossy 3×3 in 3D',         component: Cubicle, icon: '🟧', vr: true,  playable: true, tile: 'linear-gradient(135deg,#ff7a3d 0%,#cf3c3c 100%)' },
  { id: 'tilt',    name: 'Tilt Maze', tagline: 'Roll a marble through a 3D maze',  component: Tilt,    icon: '🟢', vr: true,  playable: true, tile: 'linear-gradient(135deg,#f59e0b 0%,#b45309 100%)' },
  { id: 'sudoku',  name: 'Sudoku',    tagline: 'Numbers go where',                 component: Sudoku,  icon: '🔠', vr: false, playable: true, tile: 'linear-gradient(135deg,#475569 0%,#1f2937 100%)' },
];

const AGENT_TASKS = [
  'Reading src/components/...', 'Running unit tests',
  'Searching for symbol references', 'Drafting commit message',
  'Generating migration plan', 'Auditing imports',
  'Producing diff', 'Patching tsconfig', 'Spawning subagent',
  'Reviewing PR feedback', 'Re-running flaky test',
  'Resolving merge conflict', 'Compiling protobufs',
  'Type-checking after refactor',
];

let notifyCounter = 0;

export default {
  name: 'VibezleHome',
  stageId: 'home',
  data() {
    return {
      games: ALL_GAMES,
      activeId: null,
      fullscreen: false,
      xrSupported: false,
      chromeOpen: false,
      notifications: [],
      agentsExpanded: true,
      agents: [
        { id: 1, name: 'opus-reviewer',  state: 'thinking', task: 'Reading src/components/cubicle.vue', progress: 12, startedAt: Date.now() - 86_000 },
        { id: 2, name: 'haiku-tester',   state: 'tooling',  task: 'Running pytest tests/test_session.py', progress: 41, startedAt: Date.now() - 132_000 },
        { id: 3, name: 'sonnet-builder', state: 'thinking', task: 'Drafting commit message',           progress: 7,  startedAt: Date.now() - 8_000 },
        { id: 4, name: 'codex-helper',   state: 'tooling',  task: 'Searching for symbol references',   progress: 73, startedAt: Date.now() - 311_000 },
      ],
      _tickTimer: null,
      _elapsedTimer: null,
      _fsHandler: null,
      _popHandler: null,
      _pingTimer: null,
    };
  },
  computed: {
    activeGameMeta() {
      return this.games.find(g => g.id === this.activeId) || null;
    },
    activeGame() {
      return this.activeGameMeta ? this.activeGameMeta.component : null;
    },
    overallStatus() {
      if (this.agents.some(a => a.state === 'error')) return 'error';
      if (this.agents.some(a => a.state === 'tooling')) return 'tooling';
      if (this.agents.some(a => a.state === 'thinking')) return 'thinking';
      return 'idle';
    },
    statusSubtitle() {
      const busy = this.agents.filter(a => a.state !== 'idle' && a.state !== 'done').length;
      if (!busy) return 'all done, nothing to wait for';
      return busy + ' agent' + (busy > 1 ? 's' : '') + ' busy — keep playing';
    },
  },
  async mounted() {
    // Restore from URL — this is the primary source of truth. A hard
    // reload at /play/cubicle must come back into Cubicle. The shell is
    // wildcard-registered server-side so /play/* serves the SPA.
    this.syncFromUrl();
    this._popHandler = () => this.syncFromUrl();
    window.addEventListener('popstate', this._popHandler);

    this._tickTimer = setInterval(() => this.tickAgents(), 1200);
    this._elapsedTimer = setInterval(() => this.$forceUpdate(), 1000);
    this._fsHandler = () => {
      this.fullscreen = !!document.fullscreenElement;
    };
    document.addEventListener('fullscreenchange', this._fsHandler);

    if (navigator.xr && typeof navigator.xr.isSessionSupported === 'function') {
      try { this.xrSupported = await navigator.xr.isSessionSupported('immersive-vr'); }
      catch (_) { this.xrSupported = false; }
    }

    try {
      const stage = window.__stage;
      if (stage && stage.connect) {
        await stage.connect();
        this._pingTimer = setInterval(() => stage.send('games.ping').catch(() => {}), 20_000);
      }
    } catch (_) { /* offline mode is fine */ }

    if (!this.activeId) {
      this.pushNotification('Welcome — pick a game. Your agents are still grinding.', 'info');
    }
  },
  beforeUnmount() {
    if (this._tickTimer) clearInterval(this._tickTimer);
    if (this._elapsedTimer) clearInterval(this._elapsedTimer);
    if (this._pingTimer) clearInterval(this._pingTimer);
    if (this._fsHandler) document.removeEventListener('fullscreenchange', this._fsHandler);
    if (this._popHandler) window.removeEventListener('popstate', this._popHandler);
  },
  methods: {
    // ---- URL routing ----------------------------------------------------
    // `/play/<gameId>` is the canonical "playing X" URL. Anything else is
    // the arcade. We never round-trip through the SPA router for game
    // switching — the URL is just a shareable bookmark and a reload anchor.
    syncFromUrl() {
      const path = location.pathname || '/';
      const m = path.match(/^\/apps\/([^/?#]+)/);
      const wanted = m ? decodeURIComponent(m[1]) : null;
      if (wanted) {
        const meta = this.games.find((g) => g.id === wanted);
        this.activeId = meta && meta.playable ? wanted : null;
      } else {
        this.activeId = null;
      }
      this.chromeOpen = false;
    },
    pushUrlFor(id) {
      const target = id ? '/apps/' + encodeURIComponent(id) : '/';
      if (location.pathname !== target) {
        history.pushState({ vibezleApp: id || null }, '', target);
      }
    },

    launchGame(id) {
      const meta = this.games.find((g) => g.id === id);
      if (!meta || !meta.playable) return;
      this.activeId = id;
      this.pushUrlFor(id);
      this.pushNotification('Loaded ' + meta.name + '.', 'info');
    },
    openTile() {
      if (this.activeId) {
        this.activeId = null;
        this.chromeOpen = false;
        this.pushUrlFor(null);
      }
    },
    pushNotification(text, level = 'info', ttl = 4500) {
      const n = { id: ++notifyCounter, text: typeof text === 'string' ? text : (text && text.text) || '', level };
      this.notifications.push(n);
      if (this.notifications.length > 5) this.notifications.shift();
      setTimeout(() => {
        this.notifications = this.notifications.filter(x => x.id !== n.id);
      }, ttl);
    },
    async toggleFullscreen() {
      try {
        if (!document.fullscreenElement) {
          await this.$el.requestFullscreen({ navigationUI: 'hide' });
        } else {
          await document.exitFullscreen();
        }
      } catch (e) {
        this.pushNotification('Fullscreen rejected by browser', 'warn');
      }
    },
    async enterVRIfAvailable() {
      this.chromeOpen = false;
      const game = this.$el.querySelector('.vibezle-game-area canvas');
      if (!game) {
        this.pushNotification('Launch a 3D game first', 'warn');
        return;
      }
      const target = this.activeGameMeta && this.activeGameMeta.id;
      if (target && window.__stage && window.__stage.call) {
        const ok = window.__stage.call(target, 'enterVR');
        if (!ok) this.pushNotification('Active game does not support VR yet', 'warn');
      }
    },
    resetActiveGameCamera() {
      this.chromeOpen = false;
      const target = this.activeGameMeta && this.activeGameMeta.id;
      if (target && window.__stage && window.__stage.call) {
        window.__stage.call(target, 'resetView');
      }
    },
    tickAgents() {
      for (const a of this.agents) {
        if (a.state === 'done' || a.state === 'error') {
          if (Math.random() < 0.15) {
            // recycle to next task
            a.state = 'thinking';
            a.task = AGENT_TASKS[Math.floor(Math.random() * AGENT_TASKS.length)];
            a.progress = 1;
            a.startedAt = Date.now();
          }
          continue;
        }
        const tickSize = Math.random() * 8 + 1;
        a.progress = Math.min(100, a.progress + tickSize);
        if (a.state === 'thinking' && Math.random() < 0.2) {
          a.state = 'tooling';
          a.task = AGENT_TASKS[Math.floor(Math.random() * AGENT_TASKS.length)];
        } else if (a.state === 'tooling' && Math.random() < 0.15) {
          a.state = 'thinking';
        }
        if (a.progress >= 100) {
          if (Math.random() < 0.07) {
            a.state = 'error';
            a.task = 'TypeError: cannot read property "foo" of undefined';
            this.pushNotification(a.name + ' hit an error — retrying.', 'warn');
          } else {
            a.state = 'done';
            a.task = 'Idle — waiting for next instruction.';
            this.pushNotification(a.name + ' finished a task.', 'info');
          }
        }
      }
    },
    formatElapsed(startedAt) {
      const s = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return (m > 0 ? m + 'm ' : '') + r + 's';
    },
  },
};
</script>

<style>
.vibezle-root {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: radial-gradient(1200px 600px at 30% -10%, #1f2937 0%, transparent 60%),
              radial-gradient(900px 500px at 110% 110%, #1e1b4b 0%, transparent 55%),
              #0b0f17;
  color: #e2e8f0;
  font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
.vibezle-root:fullscreen,
.vibezle-root:-webkit-full-screen {
  background: #0b0f17;
}

.vibezle-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 22px;
  border-bottom: 1px solid rgba(255,255,255,0.06);
  background: rgba(11,15,23,0.7);
  backdrop-filter: blur(10px);
}
.vibezle-logo {
  display: inline-flex;
  align-items: baseline;
  gap: 10px;
  background: transparent;
  border: 0;
  color: inherit;
  cursor: pointer;
  padding: 4px 6px;
  border-radius: 8px;
}
.vibezle-logo:hover { background: rgba(255,255,255,0.04); }
.vibezle-logo-dot {
  display: inline-block;
  width: 11px; height: 11px;
  border-radius: 50%;
  background: linear-gradient(135deg,#22d3ee,#a855f7);
  box-shadow: 0 0 18px rgba(168,85,247,0.55);
}
.vibezle-logo-text { font-weight: 800; font-size: 20px; letter-spacing: 0.5px; }
.vibezle-logo-sub  { font-weight: 400; font-size: 12px; color: #94a3b8; }

.vibezle-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px 8px 8px;
  border: 1px solid rgba(255,255,255,0.12);
  border-radius: 999px;
  background: rgba(255,255,255,0.04);
  color: #e2e8f0;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.3px;
  transition: background 120ms ease, transform 120ms ease;
}
.vibezle-back:hover { background: rgba(255,255,255,0.1); transform: translateX(-2px); }
.vibezle-back svg { display: block; }
.vibezle-back-text { margin-right: 2px; }

.vibezle-bar-right { display: flex; align-items: center; gap: 10px; }
.vibezle-current  { font-size: 13px; color: #cbd5e1; padding: 6px 10px; background: rgba(255,255,255,0.04); border-radius: 8px; }
.vibezle-iconbtn  {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 11px; border-radius: 8px;
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);
  color: #e2e8f0; cursor: pointer; font-size: 12px;
}
.vibezle-iconbtn:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.vibezle-iconbtn:disabled { opacity: 0.4; cursor: not-allowed; }

.vibezle-main { flex: 1; position: relative; overflow: hidden; min-height: 0; display: flex; flex-direction: column; }

.vibezle-tiles { padding: 28px 26px 24px; overflow-y: auto; }
.vibezle-greeting { color: #94a3b8; font-size: 14px; margin: 0 0 18px 4px; }
.vibezle-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 16px;
}
.vibezle-tile {
  position: relative;
  border: none; border-radius: 18px;
  padding: 22px 18px 20px;
  min-height: 150px;
  color: white; text-align: left;
  cursor: pointer;
  font-family: inherit;
  display: flex; flex-direction: column; gap: 6px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.35), inset 0 1px 0 rgba(255,255,255,0.1);
  transition: transform 120ms ease, box-shadow 120ms ease;
  overflow: hidden;
}
.vibezle-tile::after {
  content: ''; position: absolute; inset: 0;
  background: radial-gradient(180px 90px at 80% -20%, rgba(255,255,255,0.18), transparent 60%);
  pointer-events: none;
}
.vibezle-tile:hover:not(.vibezle-tile-disabled) { transform: translateY(-2px); box-shadow: 0 14px 36px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.18); }
.vibezle-tile-disabled { cursor: default; filter: grayscale(0.3) opacity(0.7); }
.vibezle-tile-emoji { font-size: 36px; line-height: 1; }
.vibezle-tile-name { font-weight: 800; font-size: 20px; }
.vibezle-tile-sub  { font-size: 13px; color: rgba(255,255,255,0.85); }
.vibezle-tile-badge {
  position: absolute; top: 10px; right: 12px;
  font-size: 10px; letter-spacing: 1px; font-weight: 700;
  background: rgba(0,0,0,0.4); padding: 3px 7px; border-radius: 999px;
}
.vibezle-tile-soon {
  position: absolute; bottom: 10px; right: 12px;
  font-size: 10px; font-weight: 700; letter-spacing: 1px;
  background: rgba(0,0,0,0.5); padding: 3px 8px; border-radius: 999px;
}

.vibezle-game-area { flex: 1; position: relative; min-height: 0; }

.vibezle-fade-enter-active, .vibezle-fade-leave-active { transition: opacity 180ms ease; }
.vibezle-fade-enter-from, .vibezle-fade-leave-to { opacity: 0; }

.vibezle-notify-area {
  position: absolute; top: 16px; right: 16px;
  display: flex; flex-direction: column; gap: 8px;
  z-index: 10;
  pointer-events: none;
}
.vibezle-toast {
  pointer-events: auto;
  background: rgba(15,23,42,0.92);
  border: 1px solid rgba(255,255,255,0.1);
  color: #e2e8f0;
  padding: 9px 14px;
  border-radius: 10px;
  min-width: 220px;
  max-width: 340px;
  font-size: 13px;
  box-shadow: 0 10px 28px rgba(0,0,0,0.5);
}
.vibezle-toast-warn  { border-color: rgba(251,191,36,0.5); }
.vibezle-toast-error { border-color: rgba(248,113,113,0.6); }
.vibezle-toast-enter-active, .vibezle-toast-leave-active { transition: all 220ms ease; }
.vibezle-toast-enter-from { transform: translateX(40px); opacity: 0; }
.vibezle-toast-leave-to   { transform: translateX(40px); opacity: 0; }

.vibezle-status {
  border-top: 1px solid rgba(255,255,255,0.08);
  background: rgba(2,6,15,0.92);
  font-size: 12px;
}
.vibezle-status-head {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 22px;
  border-bottom: 1px solid rgba(255,255,255,0.04);
}
.vibezle-status-dot {
  width: 9px; height: 9px; border-radius: 50%;
  background: #64748b;
}
.vibezle-status-dot-thinking { background: #38bdf8; animation: vibezle-pulse 1.4s ease infinite; }
.vibezle-status-dot-tooling  { background: #c084fc; animation: vibezle-pulse 1.0s ease infinite; }
.vibezle-status-dot-error    { background: #f87171; }
@keyframes vibezle-pulse {
  0%,100% { box-shadow: 0 0 0 0 currentColor; opacity: 1; }
  50%     { box-shadow: 0 0 0 6px rgba(56,189,248,0); opacity: 0.6; }
}
.vibezle-status-title { font-weight: 700; }
.vibezle-status-sub   { color: #94a3b8; }
.vibezle-status-spacer { flex: 1; }
.vibezle-status-toggle {
  background: transparent; border: 0; color: #cbd5e1; cursor: pointer; font-size: 11px;
}

.vibezle-status-body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
  padding: 12px 22px 14px;
}
.vibezle-agent {
  background: rgba(255,255,255,0.025);
  border: 1px solid rgba(255,255,255,0.05);
  border-radius: 10px;
  padding: 10px 12px;
}
.vibezle-agent-row { display: flex; align-items: center; gap: 8px; }
.vibezle-agent-name { font-weight: 700; color: #e2e8f0; }
.vibezle-agent-state {
  font-size: 10px; letter-spacing: 1px;
  padding: 2px 8px; border-radius: 999px;
  background: rgba(255,255,255,0.06); color: #cbd5e1; text-transform: uppercase;
}
.vibezle-agent-state-thinking { background: rgba(56,189,248,0.18); color: #7dd3fc; }
.vibezle-agent-state-tooling  { background: rgba(168,85,247,0.18); color: #d8b4fe; }
.vibezle-agent-state-done     { background: rgba(52,211,153,0.18); color: #6ee7b7; }
.vibezle-agent-state-error    { background: rgba(248,113,113,0.18); color: #fda4af; }
.vibezle-agent-elapsed { margin-left: auto; color: #94a3b8; font-variant-numeric: tabular-nums; }
.vibezle-agent-task { color: #94a3b8; font-size: 12px; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vibezle-progress {
  margin-top: 6px;
  height: 4px; background: rgba(255,255,255,0.05); border-radius: 999px; overflow: hidden;
}
.vibezle-progress-bar { height: 100%; transition: width 350ms ease; }

/* --- Unified game chrome --------------------------------------------------
   Small cog in the bottom-right, only when a 3D game is active. Niche
   controls (Enter VR, reset view) live behind this cog so they never
   crowd a game's own UI. */
.vibezle-chrome {
  position: absolute;
  bottom: 18px;
  right: 18px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  pointer-events: none;
}
.vibezle-chrome > * { pointer-events: auto; }
.vibezle-chrome-cog {
  width: 38px; height: 38px;
  border-radius: 50%;
  background: rgba(11,15,23,0.55);
  border: 1px solid rgba(255,255,255,0.08);
  color: #94a3b8;
  cursor: pointer;
  display: grid; place-items: center;
  backdrop-filter: blur(6px);
  transition: color 120ms ease, background 120ms ease, opacity 120ms ease;
  opacity: 0.55;
}
.vibezle-chrome-cog:hover { color: #e2e8f0; background: rgba(11,15,23,0.85); opacity: 1; }
.vibezle-chrome-open .vibezle-chrome-cog { color: #e2e8f0; background: rgba(11,15,23,0.9); opacity: 1; }

.vibezle-chrome-menu {
  background: rgba(11,15,23,0.92);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 10px;
  padding: 6px;
  box-shadow: 0 12px 30px rgba(0,0,0,0.55);
  backdrop-filter: blur(8px);
  display: flex; flex-direction: column; gap: 2px;
  min-width: 170px;
}
.vibezle-chrome-item {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 7px 10px;
  background: transparent;
  border: 0;
  border-radius: 6px;
  color: #cbd5e1;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}
.vibezle-chrome-item:hover:not(:disabled) { background: rgba(255,255,255,0.06); color: #fafafa; }
.vibezle-chrome-item:disabled { color: #64748b; cursor: not-allowed; }
.vibezle-chrome-menu-enter-active,
.vibezle-chrome-menu-leave-active { transition: transform 140ms ease, opacity 140ms ease; transform-origin: bottom right; }
.vibezle-chrome-menu-enter-from,
.vibezle-chrome-menu-leave-to { transform: scale(0.9) translateY(6px); opacity: 0; }

/* --- Child-component styles (Stage drops <style> from sub-component .vue files,
   so we inline them all here.) ---------------------------------------------- */

.placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 12px; color: #cbd5e1; padding: 40px 20px; text-align: center; }
.placeholder-icon { font-size: 64px; }
.placeholder h2 { font-size: 28px; font-weight: 800; margin: 0; }
.placeholder p { color: #94a3b8; max-width: 420px; margin: 0; }

.cubicle-wrap {
  position: absolute;
  inset: 0;
  background: #05070d;
  outline: none;
  overflow: hidden;
}
.cubicle-canvas {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}

.cubicle-hud {
  position: absolute;
  pointer-events: auto;
  color: #e2e8f0;
  font-family: 'Inter', system-ui, sans-serif;
  z-index: 5;
}
.cubicle-dock {
  position: absolute;
  top: 18px;
  left: 18px;
  width: 232px;
  background: rgba(11,15,23,0.78);
  backdrop-filter: blur(6px);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  padding: 12px 14px 14px;
  color: #e2e8f0;
  font-family: 'Inter', system-ui, sans-serif;
  pointer-events: auto;
  z-index: 5;
}
.cubicle-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.cubicle-help-toggle {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(255,255,255,0.06);
  border: 1px solid rgba(255,255,255,0.1);
  color: #cbd5e1;
  font-family: inherit;
  font-size: 13px;
  cursor: pointer;
  line-height: 1;
}
.cubicle-help-toggle:hover { background: rgba(255,255,255,0.14); color: #fafafa; }
.cubicle-hud-sep {
  height: 1px;
  margin: 6px 0;
  background: rgba(255,255,255,0.06);
}
.cubicle-dock-grid-head {
  margin: 12px 0 6px;
  font-size: 11px;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: #94a3b8;
}
.cubicle-dock-views {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
  margin-bottom: 4px;
}
.cubicle-view-btn {
  /* The whole button is painted in that face's centre-piece color
     so the cubicle solver gets an immediate "click the yellow one
     to look at the yellow centre" affordance. Text contrast tuned
     per face. */
  padding: 6px 0;
  border: 1px solid rgba(0,0,0,0.35);
  border-radius: 6px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 100ms ease, transform 100ms ease;
}
.cubicle-view-btn:hover { filter: brightness(1.12); }
.cubicle-view-btn:active { transform: translateY(1px); }
.cubicle-view-f { background: #1ec469; color: #052017; }
.cubicle-view-r { background: #dc2626; color: #2a0606; }
.cubicle-view-b { background: #1f6dff; color: #06143a; }
.cubicle-view-l { background: #ff7a1a; color: #2a1206; }
.cubicle-view-u { background: #f8fafc; color: #0a0a0d; }
.cubicle-view-d { background: #f5d33b; color: #2a230a; }
.cubicle-dock-cube-wrap {
  display: grid;
  place-items: center;
  margin-bottom: 8px;
}
.cubicle-dock-cube {
  width: 92px;
  height: 92px;
  filter: drop-shadow(0 4px 8px rgba(0,0,0,0.5));
}
.cubicle-dock-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 5px;
}
.cubicle-move-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding: 6px 9px;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 7px;
  color: #e2e8f0;
  font-family: inherit;
  font-size: 12px;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.cubicle-move-btn:hover:not(:disabled) {
  background: rgba(255,255,255,0.1);
  border-color: rgba(255,255,255,0.18);
}
.cubicle-move-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.cubicle-move-face { font-weight: 700; }
.cubicle-move-arrow { color: #94a3b8; font-size: 13px; }
.cubicle-move-u { border-left: 3px solid #f8fafc; }
.cubicle-move-d { border-left: 3px solid #f5d33b; }
.cubicle-move-l { border-left: 3px solid #ff7a1a; }
.cubicle-move-r { border-left: 3px solid #dc2626; }
.cubicle-move-f { border-left: 3px solid #1ec469; }
.cubicle-move-b { border-left: 3px solid #1f6dff; }
.cubicle-hud-title {
  font-weight: 800; font-size: 18px; letter-spacing: 1px;
  margin-bottom: 6px; color: #fafafa;
}
.cubicle-hud-keys { font-size: 12px; line-height: 1.7; color: #cbd5e1; }
.cubicle-hud-dim  { color: #64748b; }
.cubicle-hud-keys kbd {
  display: inline-block;
  background: rgba(255,255,255,0.08);
  border: 1px solid rgba(255,255,255,0.12);
  border-bottom-width: 2px;
  border-radius: 5px;
  padding: 1px 6px;
  font-size: 11px;
  font-family: 'JetBrains Mono', monospace;
  margin: 0 1px;
}
.cubicle-hud-tr {
  /* Sit below the global notification area so toasts don't cover the buttons. */
  top: 78px; right: 18px;
  display: flex; flex-direction: column; gap: 8px;
}
.cubicle-btn {
  background: rgba(11,15,23,0.78);
  border: 1px solid rgba(255,255,255,0.1);
  color: #e2e8f0;
  padding: 8px 14px;
  border-radius: 9px;
  font-family: inherit;
  cursor: pointer;
  font-size: 13px;
  min-width: 110px;
  text-align: center;
}
.cubicle-btn:hover:not(:disabled) { background: rgba(255,255,255,0.1); }
.cubicle-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.cubicle-btn-vr {
  background: linear-gradient(135deg, rgba(124,58,237,0.85), rgba(37,99,235,0.85));
  border-color: transparent;
  color: white; font-weight: 600;
}
.cubicle-btn-reset {
  /* Visually separated from Scramble / View — destructive actions
     shouldn't sit next to the safe ones with the same weight. */
  margin-top: 12px;
  opacity: 0.7;
}
.cubicle-btn-reset:hover:not(:disabled) { opacity: 1; }
.cubicle-btn-armed {
  background: rgba(248, 113, 113, 0.85);
  border-color: rgba(248, 113, 113, 1);
  color: white;
  font-weight: 700;
  opacity: 1;
}
.cubicle-btn-armed:hover { background: rgba(248, 113, 113, 1); }

.cubicle-solved {
  position: absolute;
  bottom: 32px; left: 50%;
  transform: translateX(-50%);
  background: linear-gradient(135deg,#22d3ee 0%,#a855f7 100%);
  color: white;
  padding: 16px 28px;
  border-radius: 14px;
  display: flex; align-items: center; gap: 14px;
  box-shadow: 0 14px 40px rgba(168,85,247,0.45), 0 0 0 1px rgba(255,255,255,0.18) inset;
  font-weight: 700;
  z-index: 6;
}
.cubicle-trophy-emoji { font-size: 28px; }
.cubicle-trophy-text { font-size: 16px; letter-spacing: 0.4px; }
.cubicle-trophy-enter-active, .cubicle-trophy-leave-active { transition: all 260ms ease; }
.cubicle-trophy-enter-from { transform: translate(-50%, 24px); opacity: 0; }
.cubicle-trophy-leave-to   { transform: translate(-50%, 24px); opacity: 0; }

.cubicle-loading {
  position: absolute;
  inset: 0;
  display: grid; place-items: center;
  color: #94a3b8;
  font-size: 14px;
  pointer-events: none;
  background: rgba(5,7,13,0.6);
  z-index: 4;
}

/* Hover turn-arrows — four floating buttons around the hovered sticker. */
.cubicle-arrow {
  position: absolute;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #f8fafc;
  cursor: pointer;
  z-index: 8;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  /* The element is rotated via inline transform; the inner SVG points up
     by default so a 0° rotation reads as "up" in screen space. */
  transition: background 100ms ease, transform 100ms ease;
}
.cubicle-arrow:hover {
  background: rgba(30, 41, 59, 0.95);
  border-color: rgba(255, 255, 255, 0.45);
}
.cubicle-arrow:active {
  background: rgba(56, 70, 100, 1);
}
.cubicle-arrow-rot {
  /* Slight tint so the rotation buttons read as a different category
     from the four directional arrows, even at a glance. */
  background: rgba(56, 70, 100, 0.92);
  width: 34px;
  height: 34px;
}
</style>
