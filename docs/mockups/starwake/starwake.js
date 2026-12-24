// The Starwake's design page (docs/superpowers/specs/2026-12-23-starwake-story-design.md, Part 5): the ship
// beside the Ironclad and the Wayfarer at one scale, from the game's own ship parts, paints and materials, with its
// wake running. `node docs/mockups/starwake/build.mjs` bundles it into starwake.html, one file that asks for nothing.
import * as THREE from 'three';
import { planShip } from '../../../src/gen/shipplan.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { createRng } from '../../../src/core/rng.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { previewLights } from '../../../src/render/preview.js';
import { flameLength } from '../../../src/render/flames.js';
import { MOVES, SHIP, hullGroup } from './ship.js';

const CRUISE = 83, BOOST = 207, SLOW = 30; // 60 and 150 times its speed, 1.38, and braking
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

/** The loop the page and the film play: what you are doing, and for how long. Ten seconds, and all that turns does so in tenths of it, so it ends as it began. */
const ACTS = [['cruise', 1.0], ['turn', 2.6], ['boost', 2.2], ['brake', 1.2], ['fire', 1.2], ['mend', 1.8]];
const LOOP = ACTS.reduce((n, [, t]) => n + t, 0);
/** The act at `t` into the loop, and how far into it that is, in seconds. */
function actAt(t) {
  let at = ((t % LOOP) + LOOP) % LOOP;
  for (const [name, long] of ACTS) { if (at < long) return { name, at, long }; at -= long; }
  return { name: 'cruise', at: 0, long: 1 };
}

const GUNS = ['gunInR', 'gunOutL', 'gunInL', 'gunOutR'], MUZZLES = ['gunInR', 'gunInL', 'gunOutR', 'gunOutL'], SHOT = 0.15; // one after another; SHIP.muzzles' order
const SCALES = 6;
/** The order a side's plates close in over a wound: from both ends to the middle. */
const CLOSING = [0, 5, 1, 4, 2, 3];
const near = (v, to, rate, dt) => to + (v - to) * Math.exp(-dt * rate);
const rise = (t, from, to) => { const k = Math.max(0, Math.min(1, (t - from) / (to - from))); return k * k * (3 - 2 * k); };

/** How the ship's parts stand: eased toward what you do, and written into its `pose`. */
function createMotion() {
  const now = { roll: 0, pitch: 0, yaw: 0, boost: 0, brake: 0, breath: 0 }, kick = Object.fromEntries(GUNS.map((g) => [g, 0]));
  let since = 0;
  return {
    now, kick,
    /** `c`: { roll, pitch, yaw (each -1 to 1), boost, brake, shots (guns that fired this step), open (0 to 1 a scale, by name), glint (light a scale) }. */
    step(c, dt, pose, ship) {
      for (const k of ['roll', 'pitch', 'yaw']) now[k] = near(now[k], c[k], 9, dt);
      now.boost = near(now.boost, c.boost, c.boost > now.boost ? 7 : 4, dt);
      now.brake = near(now.brake, c.brake, 9, dt);
      since += dt;
      const set = (name, angle, light = 0) => pose[MOVES[name]].set(angle, light);
      for (const [s, k] of [['R', 1], ['L', -1]]) {
        const turn = 0.42 * Math.max(-1, Math.min(1, now.pitch + now.roll * k)), split = 0.95 * now.brake;
        set(`flapTop${s}`, turn + split);
        set(`flapLow${s}`, turn - split);
        set(`fin${s}`, -0.3 * now.yaw * k);
      }
      set('nozzle', -0.16 + 0.62 * now.boost - 0.14 * now.brake);
      for (const g of c.shots) kick[g] = 1;
      for (const g of GUNS) { kick[g] = near(kick[g], 0, 9, dt); set(g, 0.62 * kick[g]); set(g.replace('gun', 'vent'), 0.6 * kick[g], 5 * kick[g]); }
      // The breath: a wave from the spine out along both wings as it boosts, held a little open, then let go in turn.
      const wave = (order) => rise(now.boost, order * 0.09, order * 0.09 + 0.45) * (0.85 + 0.15 * Math.sin(since * 4.398 - order * 0.8));
      for (let i = 0; i < 3; i++) set(`spine${i}`, 0.21 * wave(i), 1.6 * wave(i));
      for (const s of ['R', 'L']) for (let i = 0; i < SCALES; i++) {
        const name = `scale${i}${s}`, open = c.open[name] ?? 0;
        set(name, 0.2 * wave(2 + i * 0.6) * (1 - open) + 0.75 * open, 1.2 * wave(2 + i * 0.6) + (c.glint[name] ?? 0));
      }
      ship.userData.under.color.set(PAINTS[state.side].light).multiplyScalar(0.25 + 0.95 * Math.max(now.boost, now.brake));
      ship.userData.core.color.set(PAINTS[state.side].light).multiplyScalar(0.68 + 0.85 * now.boost - 0.25 * now.brake);
    },
  };
}

function starwake(side) {
  const paint = PAINTS[side], ship = hullGroup(paint);
  const metal = { ...wornPalette(createRng(3), 'compact', false, true), glow: paint.light, engine: new THREE.Color(paint.light).multiplyScalar(0.26).getHex(), glare: 0.03 };
  const flames = buildShipMesh({ role: 'ironclad', design: 'starwake', radius: 6, parts: [], engines: SHIP.engines, guns: [], pivots: [] }, metal);
  ship.add(flames);
  ship.userData.setEngines = flames.userData.setEngines;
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
        float run = at.x * 34.0 - time * 0.6283, mid = 0.55 + 0.2 * sin(run), low2 = 0.55 - 0.2 * sin(run + 0.7);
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
const state = { side: 'none', sky: 'dark', quality: 'high', view: 'beside', act: 'all', run: true };
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, 1, 0.1, 6000);
const skies = { dark: skyTexture('dark'), bright: skyTexture('bright') };
scene.add(...previewLights(), new THREE.HemisphereLight(0xc4cee6, 0x5a4c40, 0.7));
const rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x6b6259, roughness: 1, flatShading: true }), 140);
const spots = (() => { const r = createRng(4); return Array.from({ length: 140 }, () => ({ at: [r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1)].map((k) => k * 900), size: r.range(3, 16) })); })();
rocks.frustumCulled = false; // they move with you, far from where they first stood
scene.add(rocks);
const wake = createWake();
scene.add(wake.mesh);
const ships = { ironclad: other('ironclad', 'hegemony'), wayfarer: other('wayfarer', 'compact') };
scene.add(ships.ironclad, ships.wayfarer);
const flight = { p: new THREE.Vector3(), q: new THREE.Quaternion(), eye: new THREE.Quaternion(), speed: CRUISE, fov: 70, wrap: 1800, flash: 0 };
const motion = createMotion();
/** The shots in flight, and the light at each muzzle as it fires. */
const bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.07, 5, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false }), 40), shots = [];
bolts.frustumCulled = false;
scene.add(bolts);
const spark = (() => { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 64; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const flash = (color) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: spark, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); scene.add(o); return o; };
const flashes = SHIP.muzzles.map(() => flash(0xffffff)), hit = flash(0xffa050);
const orbit = { turn: 0.62, tilt: 0.42, away: 34 };
let time = 0, own = null;

function rebuild() {
  if (own) scene.remove(own);
  scene.add((own = starwake(state.side)));
  wake.uniforms.tone.value.set(WAKES[state.side]);
  wake.uniforms.low.value = state.quality === 'low' ? 1 : 0;
  scene.background = skies[state.sky];
}
const euler = new THREE.Euler(), a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
/** A turn one way and back the other: how far over it is, -1 to 1, at `u` (0 to 1) of it. */
const swing = (u) => Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u) ** 2;
let clock = 0, shot = -1;
function step(dt) {
  time += dt;
  clock += dt;
  let act = actAt(clock);
  if (state.act !== 'all') { const long = ACTS.find(([n]) => n === state.act)[1]; act = { name: state.act, at: clock % long, long }; }
  const { name, at, long } = act, u = at / long, h = 1e-3;
  const heading = name === 'turn' ? 0.62 * swing(u) : 0, rate = name === 'turn' ? (swing(u + h) - swing(u - h)) / (2 * h) / 5 : 0; // -1 to 1
  const pitch = name === 'turn' ? 0.12 * Math.sin(4 * Math.PI * u) * Math.sin(Math.PI * u) ** 2 : 0;
  const bank = 0.85 * rate, rolling = name === 'turn' ? (swing(u + 0.05) - 2 * swing(u) + swing(u - 0.05)) / 0.05 : 0;
  flight.q.setFromEuler(euler.set(pitch, heading, bank, 'YXZ'));
  flight.speed = near(flight.speed, name === 'boost' ? BOOST : name === 'brake' ? SLOW : CRUISE, name === 'boost' ? 3 : 4, dt);
  flight.fov = near(flight.fov, name === 'boost' ? 88 : 70, 5, dt);
  flight.p.addScaledVector(a.set(0, 0, -1).applyQuaternion(flight.q), flight.speed * dt);
  const c = { roll: Math.max(-1, Math.min(1, -rolling * 0.55 + rate * 0.35)), pitch: name === 'turn' ? Math.abs(rate) * 0.45 : 0, yaw: rate, boost: name === 'boost' ? 1 : 0, brake: name === 'brake' ? 1 : 0, shots: [], open: {}, glint: {} };
  // The guns, one after another.
  const beat = name === 'fire' ? Math.floor(at / SHOT) : -1;
  if (beat >= 0 && beat !== shot) {
    const gun = GUNS[beat % GUNS.length], from = SHIP.muzzles.find((_, i) => MUZZLES[i] === gun);
    c.shots.push(gun);
    shots.push({ at: a.fromArray(from).applyQuaternion(flight.q).add(flight.p).clone(), q: flight.q.clone(), t: time });
  }
  shot = beat;
  while (shots.length && time - shots[0].t > 1.2) shots.shift();
  for (const s of shots) s.at.addScaledVector(b.set(0, 0, -1).applyQuaternion(s.q), 620 * dt);
  // A hit on the left wing, then its plates close over it, from both ends to the middle, light running along each lip.
  flight.flash = 0;
  if (name === 'mend') {
    flight.flash = Math.max(0, 1 - at / 0.22);
    CLOSING.forEach((i, k) => {
      const shut = 0.55 + k * 0.17, scale = `scale${i}L`;
      c.open[scale] = rise(at, 0, 0.08) * (0.7 + 0.3 * Math.sin(i * 2.4 + 1)) * (1 - rise(at, shut, shut + 0.22));
      c.glint[scale] = 5 * Math.max(0, 1 - Math.abs(at - shut - 0.2) / 0.22);
    });
  }
  motion.step(c, dt, own.userData.pose, own);
  const params = { minSpeed: 11, maxSpeed: CRUISE, boostSpeed: BOOST, accel: 55 }, steady = flameLength(flight.speed * 0.72, 0, params);
  own.userData.setEngines(flameLength(flight.speed * 0.72, name === 'brake' && at < 0.5 ? -55 : 0, params), steady);
  wake.step(flight.p, flight.q, time, SHIP.tip);
}
const wrap = (v, c, by = 1800) => ((((v - c + by / 2) % by) + by) % by) - by / 2 + c;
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
    camera.fov = flight.fov;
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
  spots.forEach(({ at, size }, i) => rocks.setMatrixAt(i, m.makeScale(size, size * 0.8, size).setPosition(wrap(at[0], p.x), wrap(at[1], p.y), wrap(at[2], p.z, flight.wrap))));
  rocks.visible = state.view === 'fly';
  rocks.instanceMatrix.needsUpdate = true;
  bolts.count = shots.length;
  bolts.material.color.set(WAKES[state.side]).multiplyScalar(1.5);
  shots.forEach((s, i) => bolts.setMatrixAt(i, m.compose(s.at, s.q, one)));
  bolts.instanceMatrix.needsUpdate = true;
  SHIP.muzzles.forEach((at, i) => {
    const level = motion.kick[MUZZLES[i]] ** 2;
    flashes[i].visible = level > 0.02;
    flashes[i].material.color.set(WAKES[state.side]).multiplyScalar(level * 1.6);
    flashes[i].scale.setScalar(2.6);
    flashes[i].position.fromArray(at).applyQuaternion(q).add(p);
  });
  hit.visible = flight.flash > 0;
  hit.material.opacity = flight.flash;
  hit.scale.setScalar(3 + 4 * (1 - flight.flash));
  hit.position.set(-5.2, 0.5, 4).applyQuaternion(q).add(p);
  renderer.render(scene, camera);
}
function restart() { rebuild(); wake.clear(); clock = 0; for (let i = 0; i < Math.round(LOOP * 30); i++) step(1 / 30); draw(); }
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
window.starwakePage = { state, orbit, restart, show, draw, step, LOOP, actAt: () => actAt(clock).name, motion, renderer, wake, scene, camera, ships, rocks, flight, size: () => {
  const g = new THREE.Box3(), ship = hullGroup(PAINTS.none);
  ship.updateMatrixWorld(true);
  g.setFromObject(ship);
  return g.getSize(new THREE.Vector3()).toArray();
} };
