<template>
  <div class="placeholder">
    <div class="placeholder-icon">🟢</div>
    <h2>Tilt Maze</h2>
    <p>Roll a marble through a tilting 3D labyrinth.</p>
  </div>
</template>

<script>
export default {
  name: 'TiltMaze',
  stageId: 'tilt',
  methods: {
    enterVR() { /* placeholder */ },
  },
};
</script>

<style>
.placeholder { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 12px; color: #cbd5e1; padding: 40px 20px; text-align: center; }
.placeholder-icon { font-size: 64px; }
.placeholder h2 { font-size: 28px; font-weight: 800; margin: 0; }
.placeholder p { color: #94a3b8; max-width: 420px; margin: 0; }
</style>
