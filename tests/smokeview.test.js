// A smoke gun's shots on screen (src/render/smoke.js): the cloud is drawn in the shape that hides you, and the spark, the
// bomb and the cloud each come and go with what they show. Node has no WebGL, so the shape is checked by running the
// shader's own function as JavaScript; the look is `npm run film -- ground-guns <folder> --guns smokegun`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the glow's texture (see surfaceview.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createSmokeView } = await import('../src/render/smoke.js');
const { SMOKE, SMOKE_DEPTH, SMOKE_TELL, openCloud, openOf, smokeDepth } = await import('../src/sim/smoke.js');
const { createSim } = await import('../src/sim/world.js');
const { DT, controls } = await import('./simkit.js');

const EFFECTS = { flame() {}, soot() {}, cough() {} };
/** The smoke of a quiet lava surface with a smoke gun on it, drawn, the camera at your ship: `frame(n)` steps both. */
function drawn({ gun = true } = {}) {
  const sim = createSim({ seed: 3, surface: { biome: 'lava' } }), scene = new THREE.Scene(), root = new THREE.Group(), actors = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  sim.invincible = true;
  scene.fog = new THREE.Fog(0x8899aa, 450, 1600);
  actors.name = 'actors';
  root.add(actors);
  let x = 0;
  while (sim.terrain.liquidAt(x, 0) !== null) x += 25;
  const it = gun ? sim.spawnGround('smokegun', x, 0, 77, { guard: true }) : null, view = createSmokeView(sim, root, scene, EFFECTS);
  const p = new THREE.Vector3(x - 30, sim.terrain.surfaceAt(x, 0) + 130, 420), v = new THREE.Vector3(0, 0, -60);
  const named = (name) => root.children.filter((o) => o.name === name && o.visible);
  let time = 0;
  return {
    sim, gun: it, view, root, actors, camera, p, v, named,
    frame(seconds, each) {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        sim.player.flight.position.copy(p);
        sim.player.flight.velocity.copy(v);
        p.addScaledVector(v, DT);
        sim.step(DT, controls(sim));
        const events = sim.drainEvents();
        for (const ev of events) view.handle(ev);
        camera.position.copy(p);
        view.update(DT, time += DT, camera, 'high');
        if (each?.(events)) return true;
      }
      return false;
    },
  };
}

test('the cloud is drawn where it hides you: the shader measures its depth as the rule does, still or torn', () => {
  const [, args] = SMOKE_DEPTH.match(/float smokeDepth\(([^)]*)\)/);
  const js = SMOKE_DEPTH.replace(/float smokeDepth\([^)]*\) \{/, `function smokeDepth(${args.replace(/float /g, '')}) {`).replace(/\bfloat\b/g, 'let');
  for (const [tear, age, way] of [[0, 0.1, [1, 0, 0]], [0, 5, [1, 0, 0]], [0.4, 1.2, [0.6, 0.1, -0.7]], [1, 3, [-0.3, 0.2, 0.9]]]) {
    const cloud = { ...openCloud({ clouds: [] }, new THREE.Vector3(120, 340, -80), 'you'), tear, age, way: new THREE.Vector3(...way).normalize() };
    const shader = new Function('sqrt', 'clamp', 'uWay', 'uTear', 'uOpen', `${js}; return smokeDepth;`)(Math.sqrt, THREE.MathUtils.clamp, cloud.way, tear, openOf(cloud));
    let inside = 0;
    for (let i = 0; i < 3000; i++) {
      const r = (n) => { const s = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return ((s - Math.floor(s)) * 2 - 1) * SMOKE.radius * 1.3; };
      const at = [r(1), r(2), r(3)], ruled = smokeDepth(cloud, 120 + at[0], 340 + at[1], -80 + at[2]);
      assert.ok(Math.abs(shader(...at) - ruled) < 0.002 * (1 + Math.abs(ruled)), `drawn ${shader(...at)}, ruled ${ruled}`);
      if (ruled > 0) inside++;
    }
    assert.ok(inside > 40, `${inside} inside: the test proves little`);
  }
});

test('its spark, its bomb and its cloud come in turn, and each goes when it is done', () => {
  const s = drawn(), order = [];
  const now = () => (s.named('smokeCloud').length ? 'cloud' : s.root.getObjectByName('smokeBombs')?.count ? 'bomb' : s.named('smokeGlow').length ? 'spark' : 'none');
  s.frame(16, () => { if (order.at(-1) !== now()) order.push(now()); });
  assert.deepEqual(order.filter((o, i) => o !== 'none' || i === 0 || i === order.length - 1).slice(0, 4), ['none', 'spark', 'bomb', 'cloud']);
  assert.equal(order.at(-1), 'none');
  assert.equal(s.actors.renderOrder, 0);
});

test('the cloud stands in its place, sorts at its near side, and lets the shots over it while it hangs', () => {
  const s = drawn();
  assert.ok(s.frame(9, () => s.sim.smoke.clouds.length === 1 && s.sim.smoke.clouds[0].age > 0.5), 'no cloud');
  const [mesh] = s.named('smokeCloud'), [c] = s.sim.smoke.clouds, u = mesh.material.uniforms;
  assert.ok(u.uAt.value.distanceTo(c.pos) < 1e-6 && Math.abs(u.uOpen.value - openOf(c)) < 1e-6);
  assert.ok(mesh.position.distanceTo(s.camera.position) >= 45 - 1e-6, 'your own flames would go under it');
  assert.equal(s.actors.renderOrder, 1);
  s.camera.position.copy(c.pos);
  s.view.update(0, 1, s.camera, 'high');
  assert.equal(u.uInside.value, 1);
  const steps = u.uSteps.value;
  s.view.update(0, 1, s.camera, 'low');
  assert.ok(u.uSteps.value < steps && u.uFine.value === 0);
});

test("a shield's dome behind the smoke goes under it, and one in front of it over it", () => {
  const s = drawn();
  assert.ok(s.frame(9, () => s.sim.smoke.clouds.length === 1 && s.sim.smoke.clouds[0].age > 0.5), 'no cloud');
  const [c] = s.sim.smoke.clouds, shells = new THREE.Group();
  shells.name = 'domes';
  for (const z of [-400, 400]) { const d = new THREE.Mesh(); d.position.copy(c.pos).z += z; d.scale.setScalar(60); shells.add(d); }
  s.actors.add(shells);
  const view = createSmokeView(s.sim, s.root, new THREE.Scene(), EFFECTS), [far, near] = shells.children;
  for (const step of view.ready()) void step;
  s.camera.position.copy(c.pos).z += 600;
  view.update(0, 1, s.camera, 'high');
  assert.ok(far.renderOrder < 0 && near.renderOrder > 0);
  s.camera.position.copy(c.pos);
  view.update(0, 1, s.camera, 'high');
  assert.ok(far.renderOrder < 0 && near.renderOrder < 0, 'from inside it');
  far.position.copy(c.pos).z += 200; // the cloud and you both under it, you by its wall
  far.scale.setScalar(250);
  s.camera.position.copy(c.pos).z += 420;
  view.update(0, 1, s.camera, 'high');
  assert.ok(far.renderOrder < 0, 'under one dome with it');
  s.sim.smoke.clouds.length = 0;
  view.update(0, 1, s.camera, 'high');
  assert.ok(far.renderOrder > 0 && near.renderOrder > 0);
});

test('its spark goes out if it gives up its shot, and if it is destroyed before its bomb leaves', () => {
  for (const how of ['cloak', 'kill']) {
    const s = drawn();
    assert.ok(s.frame(8, () => s.gun.ai.mode === 'marked'), 'it never marked');
    s.frame(SMOKE_TELL / 2);
    assert.ok(s.root.children.some((o) => o.name === 'smokeGlow'));
    if (how === 'cloak') s.sim.player.cloaked = true; else s.gun.alive = false;
    let lit = 0;
    s.frame(3, () => { lit += s.named('smokeGlow').length; });
    assert.ok(lit <= 4, `${how}: its spark was still lit on ${lit} counts`);
  }
});

test('what it made on the GPU goes with it', () => {
  const s = drawn();
  assert.ok(s.frame(8, () => s.gun.ai.mode === 'marked'));
  const gone = new Set(), all = s.root.children.filter((o) => /^smoke[A-Z]/.test(o.name));
  for (const o of all) for (const part of [o.geometry, o.material, o.isInstancedMesh && o]) if (part) part.addEventListener('dispose', () => gone.add(part));
  s.view.dispose();
  for (const o of all) {
    assert.ok(gone.has(o.material), `${o.name}'s material`);
    if (!o.isSprite) assert.ok(gone.has(o.geometry), `${o.name}'s shape`); // (every sprite shares three's own)
    if (o.isInstancedMesh) assert.ok(gone.has(o), `${o.name}'s instances`);
  }
});

test("the dock's show of it draws its spark, its bomb and its cloud", async () => {
  const { createShowView } = await import('../src/render/show.js');
  const { BASE_SHIP } = await import('../src/sim/progress.js');
  const { DEFAULT_LOADOUT } = await import('../src/sim/loadout.js');
  const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
  const { encounterVariants } = await import('../src/sim/encountervariants.js');
  const view = createShowView({ id: 'smokegun', variant: encounterVariants('smokegun', {}, null)[0], ship: BASE_SHIP, loadout: DEFAULT_LOADOUT, tuning: TUNING_DEFAULTS });
  const seen = new Set();
  for (let i = 0; i < 40 * 60 && seen.size < 3; i++) {
    view.frame(DT, 800, 600);
    view.scene.traverse((o) => { if (/^smoke[A-Z]/.test(o.name) && o.visible && o.count !== 0) seen.add(o.name); });
  }
  assert.deepEqual([...seen].sort(), ['smokeBombs', 'smokeCloud', 'smokeGlow']);
  view.dispose();
});

test('a surface with no smoke gun makes nothing of it', () => {
  const s = drawn({ gun: false });
  s.frame(1);
  assert.equal(s.root.children.length, 1);
  s.view.dispose();
});

test('over your base the smoke is lit as its hour is: it keeps the light it was given', () => {
  const { sim, root } = drawn({ gun: false }), light = { way: new THREE.Vector3(0, 1, 0), tone: new THREE.Color(0.3, 0.4, 0.6) };
  const view = createSmokeView(sim, root, new THREE.Scene(), EFFECTS, light);
  for (const step of view.ready()) void step;
  const cloud = root.children.findLast((o) => o.name === 'smokeCloud'), { uSun, uTone } = cloud.material.uniforms;
  assert.ok(uSun.value === light.way && uTone.value === light.tone);
});
