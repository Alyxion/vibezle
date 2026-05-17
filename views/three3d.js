// Shared three.js scaffolding for Vibezle's 3D apps.
//
// Served at `/_lib/three3d.js` (see main.py). Game views load it with
//
//     const t3d = await import('/_lib/three3d.js');
//     const { THREE, OrbitControls } = await t3d.loadThreeLibs();
//     const renderer = t3d.makeRenderer(canvas, wrap, { THREE });
//     ...
//
// The module deliberately stays small: it owns the boring scaffolding
// (renderer config, three-point studio lighting, OrbitControls, a soft
// ground disc, the gradient background, WebXR entry, resize wiring) so
// every 3D app starts from the same baseline. Game-specific geometry,
// materials, and input still live in the view file.

export async function loadThreeLibs() {
  await window.__stage.load('three');
  await window.__stage.load('three/controls');
  const THREE = await import('three');
  const orbit = await import('three/addons/three-orbit-controls.module.js');
  return { THREE, OrbitControls: orbit.OrbitControls };
}

export function makeRenderer(canvas, wrap, { THREE, exposure = 1.08 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(wrap.clientWidth, wrap.clientHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Every 3D app is VR-ready — see CLAUDE.md's "VR-ready 3D" rule.
  renderer.xr.enabled = true;
  return renderer;
}

export function makeCamera(wrap, { THREE, fov = 38, position, target } = {}) {
  const camera = new THREE.PerspectiveCamera(fov, wrap.clientWidth / wrap.clientHeight, 0.1, 100);
  if (position) camera.position.copy(position);
  else camera.position.set(5.2, 5.8, 7.2);
  camera.lookAt(target ?? new THREE.Vector3(0, 0, 0));
  return camera;
}

export function makeGradientBackground({ THREE, stops } = {}) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const palette = stops ?? [
    [0.0,  '#1c2540'],
    [0.55, '#0f1424'],
    [1.0,  '#05070d'],
  ];
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [pos, col] of palette) g.addColorStop(pos, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addStudioLights(scene, { THREE } = {}) {
  const lights = {};
  lights.hemi = new THREE.HemisphereLight(0xe6f0ff, 0x202028, 0.55);
  lights.hemi.position.set(0, 10, 0);
  scene.add(lights.hemi);

  lights.key = new THREE.DirectionalLight(0xfff3da, 1.5);
  lights.key.position.set(6, 9, 7);
  lights.key.castShadow = true;
  lights.key.shadow.mapSize.set(2048, 2048);
  lights.key.shadow.camera.left = -8;
  lights.key.shadow.camera.right = 8;
  lights.key.shadow.camera.top = 8;
  lights.key.shadow.camera.bottom = -8;
  lights.key.shadow.camera.near = 1;
  lights.key.shadow.camera.far = 40;
  lights.key.shadow.bias = -0.0003;
  lights.key.shadow.normalBias = 0.025;
  lights.key.shadow.radius = 10;
  scene.add(lights.key);

  lights.fill = new THREE.DirectionalLight(0xc6d4ff, 0.6);
  lights.fill.position.set(-6, 4, -3);
  scene.add(lights.fill);

  lights.rim = new THREE.DirectionalLight(0xffe2b5, 0.5);
  lights.rim.position.set(-3, -5, 6);
  scene.add(lights.rim);

  lights.amb = new THREE.AmbientLight(0xffffff, 0.18);
  scene.add(lights.amb);

  return lights;
}

export function makeFloorDisc(scene, { THREE, radius = 10, y = -2.2 } = {}) {
  // Radial alpha-fading disc. Visible enough to give the cast soft-shadow
  // a brighter surface to sit against, but fades cleanly into the
  // background instead of cutting a hard circle.
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  g.addColorStop(0.0,  'rgba(74, 86, 118, 1)');
  g.addColorStop(0.35, 'rgba(46, 56, 84, 0.95)');
  g.addColorStop(0.7,  'rgba(20, 26, 42, 0.55)');
  g.addColorStop(1.0,  'rgba(5, 7, 13, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1500; i++) {
    const x = Math.random() * 512;
    const yp = Math.random() * 512;
    const dx = x - 256, dy = yp - 256;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const alpha = Math.max(0, 0.05 * (1 - dist / 256));
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillRect(x, yp, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const geo = new THREE.CircleGeometry(radius, 128);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    transparent: true,
    roughness: 0.94,
    metalness: 0,
  });
  const floor = new THREE.Mesh(geo, mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  scene.add(floor);
  return floor;
}

export function makeOrbitControls(camera, canvas, OrbitControls, {
  enableRotate = false,
  enablePan = false,
  enableZoom = true,
  minDistance = 4,
  maxDistance = 14,
} = {}) {
  const controls = new OrbitControls(camera, canvas);
  controls.enableRotate = enableRotate;
  controls.enablePan = enablePan;
  controls.enableZoom = enableZoom;
  controls.zoomSpeed = 0.7;
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.target.set(0, 0, 0);
  return controls;
}

export async function enterVR(renderer, optionalFeatures) {
  if (!navigator.xr) throw new Error('WebXR unavailable in this browser');
  const session = await navigator.xr.requestSession('immersive-vr', {
    optionalFeatures: optionalFeatures ?? ['local-floor', 'bounded-floor', 'hand-tracking'],
  });
  await renderer.xr.setSession(session);
  return session;
}
