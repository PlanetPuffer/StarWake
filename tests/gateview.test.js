// The Gate as actors.js draws it (render/gateview.js, gatefire.js): in every stage, through its changes, its great fires, with parts of it
// shot off, and through the killing blow as it happens, your own shot, when the sim has let go of it by the time its last hit is drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the glow texture (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { SHEETS } = await import('../src/sim/gateshapes.js');
const { GATE } = await import('../src/sim/gatebody.js');
const { SHAPES } = await import('../src/gen/warships/gate/gate.js');
const { createKit } = await import('../src/gen/shipkit/kit.js');
const { controls, DT } = await import('./simkit.js');
const { gateFight, hit, partOn, put, shootOff, still } = await import('./gatekit.js');

/** The Gate in open space, every step of it drawn, from a camera where you are. */
function drawn() {
  const { sim, boss } = gateFight(), root = new THREE.Group(), actors = createActors(sim, root), camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000), step = sim.step;
  let time = 0;
  sim.step = (dt, input) => {
    actors.beforeStep();
    step(dt, input);
    actors.sync(dt, 1, (time += dt));
    camera.position.copy(sim.player.flight.position);
    camera.lookAt(boss.flight.position);
    camera.updateMatrixWorld();
    actors.draw(dt, camera, 1000);
  };
  const seen = (test) => { const found = []; root.traverseVisible((o) => { if (test(o)) found.push(o); }); return found; };
  return { sim, boss, on: (seconds) => { for (let t = 0; t < seconds; t += DT) sim.step(DT, controls(sim)); }, hulls: () => seen((o) => o.isBatchedMesh), flares: () => seen((o) => o.renderOrder === 3 || o.renderOrder === 4).length, seen };
}
/** How many pieces of it are drawn. */
const pieces = (hulls) => hulls.reduce((n, m) => n + m._instanceInfo.filter((i) => i.visible).length, 0);

test('near, all of it that can be drawn at once is under 90,000 triangles', () => {
  let total = 0;
  for (const { draw, rides } of Object.values(SHAPES)) { const k = createKit({ fine: true }); draw(k); total += k.size() * rides.length; }
  assert.ok(total > 60000 && total < 90000, `${total}`);
});

test('it is four draws in every stage, and its lost part is gone from it and comes back', () => {
  const { sim, boss, on, hulls } = drawn();
  on(0.1);
  assert.equal(hulls().length, 4);
  for (let stage = 2; stage <= 5; stage++) {
    sim.wearGate(stage, true);
    still(boss);
    on(0.1);
    assert.equal(boss.ai.at, stage);
    assert.equal(hulls().length, 4);
    if (stage !== 2) continue;
    const whole = pieces(hulls()), petal = partOn(boss, 'gatepetal', 1), n = boss.parts.indexOf(petal);
    shootOff(sim, boss, petal);
    assert.ok(pieces(hulls()) < whole, 'its petal is off it');
    boss.ai.gaps[n].shut = 0.5;
    on(0.05);
    assert.equal(pieces(hulls()), whole + 1, 'two lids in its place');
    boss.ai.gaps[n].shut = 1;
    on(GATE.held + 0.2);
    assert.equal(pieces(hulls()), whole);
  }
});

test('its great fires are drawn while they burn, and nothing of them after', () => {
  const { sim, boss, on, flares, seen } = drawn();
  sim.wearGate(3, true);
  still(boss);
  for (const kind of Object.keys(SHEETS)) {
    sim.lightGate(kind, 2.6);
    on(0.05);
    assert.equal(flares(), SHEETS[kind].length + 1, `${kind}: its sheets, and its sparks`);
    for (const o of seen((x) => x.renderOrder === 3 || x.renderOrder === 4)) for (const a of Object.values(o.geometry.attributes)) for (let i = 0; i < Math.min(a.array.length, (o.geometry.instanceCount ?? Infinity) * a.itemSize); i++) assert.ok(Number.isFinite(a.array[i]), `${kind}: a place that is no number`);
    boss.ai.fire.length = 0;
    on(0.05);
    assert.equal(flares(), 0);
  }
});

test('its heart killed by your own shot, its fire still burning: its wreck stands open, drawn as it was, and its fire is out', () => {
  const { sim, boss, on, hulls, flares } = drawn();
  sim.wearGate(5, true);
  still(boss);
  put(sim, boss, new THREE.Vector3(0, 0, -900));
  sim.lightGate('filled', 2.6);
  boss.ai.whole = 'done';
  on(0.2);
  assert.equal(hulls().length, 4);
  const whole = pieces(hulls());
  boss.dmg.hull = 1;
  hit(sim, boss, new THREE.Vector3(170, 300, -900), new THREE.Vector3(170, 300, 0), 60);
  assert.equal(sim.boss, null);
  on(GATE.opens + 1);
  assert.equal(pieces(hulls()), whole, 'all of it that there was');
  assert.equal(flares(), 0);
});

test('a second one after the first is drawn as whole as the first was', () => {
  const { sim, boss, on, hulls } = drawn();
  on(0.1);
  const whole = pieces(hulls());
  sim.wearGate(5, true);
  still(boss);
  boss.ai.whole = 'done';
  on(0.05);
  boss.dmg.hull = 1;
  hit(sim, boss, new THREE.Vector3(170, 300, -900), new THREE.Vector3(170, 300, 0), 60);
  on(0.5);
  const next = sim.spawnBoss(sim.player.flight.position.clone().add(new THREE.Vector3(0, 0, -1800)), 'greatgate');
  next.arrival = 0;
  on(0.2);
  assert.equal(hulls().length, 4);
  assert.equal(pieces(hulls()), whole);
});
