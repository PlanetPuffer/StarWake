// The Starwake's design page (docs/superpowers/specs/2026-12-23-starwake-story-design.md, Part 4): three shapes for the
// ship beside the Ironclad and the Wayfarer at one scale, from the game's own ship parts, paints and materials, with its
// wake running. `node docs/mockups/starwake/build.mjs` bundles it into starwake.html, one file that asks for nothing.
import * as THREE from 'three';
import { planShip } from '../../../src/gen/shipplan.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { createRng } from '../../../src/core/rng.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { previewLights } from '../../../src/render/preview.js';
import { SHAPES, shapeGroup } from './shapes.js';

const CRUISE = 83, BOOST = 207; // 60 and 150 times its speed, 1.38
const WAKE = { life: 6, every: 0.05, near: [2.4, 6], width: 3.4, spread: 1.7 };

/** Each side's paint: its hull, its trim, its grown skin, and the light in its seams. */
const PAINTS = {
  compact: { body: 0xe9e6dc, accent: 0x8f98a6, grown: 0x2a66b4, light: 0xbfe6ff },
  hegemony: { body: 0x5b6069, accent: 0x34383f, grown: 0xb07f3e, light: 0xffc46a },
  bloom: { body: 0x74638c, accent: 0x43375a, grown: 0x2f7d52, light: 0x9dffb0 },
  none: { body: 0xd3d2cb, accent: 0x747b86, grown: 0x3d5a66, light: 0xffe0a8 },
};
/** The wake's light: the side's own. */
const WAKES = { compact: 0xcfe6ff, hegemony: 0xffc878, bloom: 0x8ff0a8, none: 0xffdca0 };

function starwake(shape, side) {
  const s = SHAPES[shape], paint = PAINTS[side], ship = shapeGroup(shape, paint);
  const metal = { ...wornPalette(createRng(3), 'compact', false, true), body: paint.body, accent: paint.accent, dark: 0x8a93a0, glow: paint.light, engine: new THREE.Color(paint.light).multiplyScalar(0.42).getHex(), glare: 0.16 };
  ship.add(buildShipMesh({ role: 'ironclad', design: 'starwake', radius: 6, parts: s.fittings, engines: s.engines, guns: [], pivots: [] }, metal));
  return ship;
}
const other = (role, side) => buildShipMesh(planShip(createRng(4), role, null, { primary: { id: 'pulse' }, turrets: { count: 2, arc: 20, traverse: 120 } }), wornPalette(createRng(3), side, false, true));

/** The wake: a band from each side's tip along the way the ship came, one mesh, `points` of its path at most. */
function createWake() {
  const points = Math.ceil(WAKE.life / WAKE.every) + 2, at = new Float32Array(points * 4 * 3), u = new Float32Array(points * 4 * 2), index = [];
  for (let i = 0; i < points - 1; i++) for (const b of [0, 2]) { const k = i * 4 + b; index.push(k, k + 4, k + 1, k + 1, k + 4, k + 5); }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(at, 3));
  shape.setAttribute('uv', new THREE.BufferAttribute(u, 2));
  const outward = new Float32Array(points * 4 * 3); // so a far wake is never thinner than a few pixels
  shape.setAttribute('out_', new THREE.BufferAttribute(outward, 3));
  shape.setIndex(index);
  const uniforms = { tone: { value: new THREE.Color() }, low: { value: 0 }, time: { value: 0 } };
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 at; varying float far; attribute vec3 out_; void main() { at = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); far = -p.z; p = modelViewMatrix * vec4(position + out_ * max(0.0, far * 0.0045 - 0.9), 1.0); gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 at; varying float far; uniform vec3 tone; uniform float low, time;
      void main() {
        float fade = pow(1.0 - at.x, 1.2) * smoothstep(${WAKE.near[0].toFixed(1)}, ${WAKE.near[1].toFixed(1)}, far);
        if (low > 0.5) { gl_FragColor = vec4(tone * 0.9, 0.85) * fade; return; }
        // Two strands that cross as they run, in a haze: light, not a surface. A thin dark lip holds it on a bright sky.
        float run = at.x * 34.0 - time * 0.5, mid = 0.55 + 0.2 * sin(run), low2 = 0.55 - 0.2 * sin(run + 0.7);
        float haze = smoothstep(0.0, 0.5, at.y) * (1.0 - smoothstep(0.62, 1.0, at.y));
        float one = 1.0 - smoothstep(0.0, 0.13, abs(at.y - mid)), two = 1.0 - smoothstep(0.0, 0.09, abs(at.y - low2));
        float a = min(1.0, haze * 0.34 + one * 0.75 + two * 0.5);
        float lip = smoothstep(0.0, 0.14, at.y) * (1.0 - smoothstep(0.86, 1.0, at.y)) * 0.26;
        vec3 c = mix(tone * 0.85, vec3(1.0, 0.98, 0.92), max(one, two) * 0.55);
        gl_FragColor = vec4(c * a, max(a * 0.9, lip)) * fade;
      }`,
  }));
  mesh.frustumCulled = false;
  const path = []; // newest first: { p, q, t }
  const v = new THREE.Vector3();
  return {
    mesh, uniforms, clear() { path.length = 0; },
    step(p, q, time, tip) {
      if (!path.length || time - path[0].t >= WAKE.every) path.unshift({ p: p.clone(), q: q.clone(), t: time });
      while (path.length && time - path[path.length - 1].t > WAKE.life) path.pop();
      const list = [{ p, q, t: time }, ...path], n = Math.min(points, list.length);
      for (let i = 0; i < n; i++) {
        const { p: o, q: turn, t } = list[i], age = (time - t) / WAKE.life;
        const wide = (uniforms.low.value ? 0.3 : WAKE.width) * (1 + WAKE.spread * age) * (1 - 0.8 * Math.exp(-age * 26)); // it leaves its slot narrow and opens within half a second
        [-1, 1].forEach((s, b) => [0, 1].forEach((k) => {
          v.set(s * (tip[0] + (k - 0.45) * wide), tip[1] - (k - 0.45) * 0.12 * wide, tip[2]).applyQuaternion(turn).add(o);
          v.toArray(at, (i * 4 + b * 2 + k) * 3);
          v.set(s * (k ? 1 : 0), 0, 0).applyQuaternion(turn).toArray(outward, (i * 4 + b * 2 + k) * 3);
          u.set([age, k], (i * 4 + b * 2 + k) * 2);
        }));
      }
      shape.setDrawRange(0, Math.max(0, n - 1) * 12);
      shape.attributes.position.needsUpdate = shape.attributes.uv.needsUpdate = shape.attributes.out_.needsUpdate = true;
      uniforms.time.value = time;
    },
  };
}

function skyTexture(kind) {
  const c = document.createElement('canvas'), w = (c.width = 2048), h = (c.height = 1024), x = c.getContext('2d'), r = createRng(9);
  const g = x.createLinearGradient(0, 0, 0, h);
  for (const [k, colour] of kind === 'bright' ? [[0, '#a8624a'], [0.45, '#efc298'], [0.6, '#f0cda6'], [1, '#8f5148']] : [[0, '#070a11'], [0.5, '#0c121d'], [1, '#06080d']]) g.addColorStop(k, colour);
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  if (kind === 'dark') for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(222,230,255,${r.range(0.15, 0.8)})`; x.fillRect(r.next() * w, r.next() * h, r.chance(0.06) ? 2 : 1, r.chance(0.06) ? 2 : 1); }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- the page ----------
const state = { shape: 'F', side: 'none', sky: 'dark', quality: 'high', view: 'beside', speed: 'cruise', run: true };
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.1, 6000);
const skies = { dark: skyTexture('dark'), bright: skyTexture('bright') };
scene.add(...previewLights(), new THREE.HemisphereLight(0xc4cee6, 0x5a4c40, 0.7));
const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x6b6259, roughness: 1, flatShading: true }), 140);
const spots = (() => { const r = createRng(4); return Array.from({ length: 140 }, () => ({ at: [r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1)].map((k) => k * 900), size: r.range(3, 16) })); })();
scene.add(rocks);
const wake = createWake();
scene.add(wake.mesh);
const ships = { ironclad: other('ironclad', 'hegemony'), wayfarer: other('wayfarer', 'compact') };
scene.add(ships.ironclad, ships.wayfarer);
const flight = { p: new THREE.Vector3(), q: new THREE.Quaternion(), turn: 0, eye: new THREE.Quaternion() };
const orbit = { turn: 0.62, tilt: 0.42, away: 34 };
let time = 0, own = null;

function rebuild() {
  if (own) scene.remove(own);
  scene.add((own = starwake(state.shape, state.side)));
  wake.uniforms.tone.value.set(WAKES[state.side]);
  wake.uniforms.low.value = state.quality === 'low' ? 1 : 0;
  scene.background = skies[state.sky];
}
const euler = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4();
function step(dt) {
  time += dt;
  const weave = state.view === 'beside' ? 0 : 1;
  // Slow bends, as you fly between targets: about 25 degrees a second at the most.
  const heading = weave * 1.1 * Math.sin(time * 0.38), pitch = weave * 0.22 * Math.sin(time * 0.27 + 1), bank = -weave * 0.75 * Math.cos(time * 0.38);
  flight.q.setFromEuler(euler.set(pitch, heading, bank, 'YXZ'));
  flight.p.addScaledVector(a.set(0, 0, -1).applyQuaternion(flight.q), (state.speed === 'boost' ? BOOST : CRUISE) * dt);
  wake.step(flight.p, flight.q, time, SHAPES[state.shape].tip);
}
const wrap = (v, c) => ((((v - c + 900) % 1800) + 1800) % 1800) - 900 + c;
function draw() {
  const { p, q } = flight, w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio()) || canvas.height !== Math.round(h * renderer.getPixelRatio())) renderer.setSize(w, h, false);
  own.position.copy(p);
  own.quaternion.copy(q);
  const place = (ship, x, y, z) => { ship.visible = true; ship.position.set(x, y, z).applyQuaternion(q).add(p); ship.quaternion.copy(q); };
  camera.aspect = w / h;
  camera.up.set(0, 1, 0);
  if (state.view === 'fly') { // the game's own chase view, a fifth further back (src/render/camera.js)
    ships.ironclad.visible = ships.wayfarer.visible = false;
    euler.setFromQuaternion(q, 'YXZ');
    flight.eye.setFromEuler(euler.set(euler.x, euler.y, euler.z * 0.55, 'YXZ'));
    camera.fov = state.speed === 'boost' ? 88 : 70;
    camera.position.copy(a.set(0, 3.84, 13.2).applyQuaternion(flight.eye)).add(p);
    camera.up.copy(a.set(0, 1, 0).applyQuaternion(flight.eye));
    camera.lookAt(a.set(0, 0, -40).applyQuaternion(flight.eye).add(p));
  } else if (state.view === 'far') { // 800 off, drawn at the size the game would draw it on this canvas
    place(ships.ironclad, -60, 0, 0); place(ships.wayfarer, -100, 0, 0);
    camera.fov = 70;
    camera.position.set(p.x + 420, p.y + 330, p.z + 595);
    camera.lookAt(p);
  } else {
    place(ships.ironclad, -13, 0, 0); place(ships.wayfarer, -22, 0, 0);
    camera.fov = 30;
    b.set(p.x - 7, p.y, p.z + 2);
    camera.position.set(Math.sin(orbit.turn) * Math.cos(orbit.tilt), Math.sin(orbit.tilt), Math.cos(orbit.turn) * Math.cos(orbit.tilt)).multiplyScalar(orbit.away * 1.55).add(b);
    camera.lookAt(b);
  }
  camera.updateProjectionMatrix();
  spots.forEach(({ at, size }, i) => rocks.setMatrixAt(i, m.makeScale(size, size * 0.8, size).setPosition(wrap(at[0], p.x), wrap(at[1], p.y), wrap(at[2], p.z))));
  rocks.visible = state.view === 'fly';
  rocks.instanceMatrix.needsUpdate = true;
  renderer.render(scene, camera);
}
function restart() { rebuild(); wake.clear(); for (let i = 0; i < 160; i++) step(0.05); draw(); }
for (const group of document.querySelectorAll('[data-set]')) group.addEventListener('click', (e) => {
  const value = e.target.closest('button')?.value;
  if (!value) return;
  if (group.dataset.set === 'run') state.run = !state.run;
  else state[group.dataset.set] = value;
  show();
  restart();
});
function show() {
  for (const group of document.querySelectorAll('[data-set]')) for (const k of group.querySelectorAll('button')) k.setAttribute('aria-pressed', String(group.dataset.set === 'run' ? !state.run : state[group.dataset.set] === k.value));
}
let held = null;
canvas.addEventListener('pointerdown', (e) => { held = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointerup', () => { held = null; });
canvas.addEventListener('pointermove', (e) => {
  if (!held) return;
  orbit.turn -= (e.clientX - held[0]) * 0.008;
  orbit.tilt = Math.max(-1.5, Math.min(1.5, orbit.tilt + (e.clientY - held[1]) * 0.008));
  held = [e.clientX, e.clientY];
  if (!state.run) draw();
});
canvas.addEventListener('wheel', (e) => { e.preventDefault(); orbit.away = Math.max(12, Math.min(220, orbit.away * Math.exp(e.deltaY * 0.001))); if (!state.run) draw(); }, { passive: false });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
let last = 0;
function loop(now) { // 30 a second, and nothing at all while hidden or paused
  requestAnimationFrame(loop);
  if (!state.run || document.hidden || now - last < 32) return;
  step(Math.min(0.05, (now - last) / 1000));
  last = now;
  draw();
}
window.addEventListener('resize', draw);
show();
restart();
requestAnimationFrame(loop);
window.starwakePage = { state, orbit, restart, show, draw, renderer, wake, scene, camera, ships, rocks, flight, sizeOf: (shape) => {
  const g = new THREE.Box3(), ship = shapeGroup(shape, PAINTS.none);
  ship.updateMatrixWorld(true);
  g.setFromObject(ship);
  return g.getSize(new THREE.Vector3()).toArray();
} };
