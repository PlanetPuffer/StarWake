// The prison barge's end (sim/bargefight.js, render/bargeview.js): brought down by your own shot while her beam holds you and her scrap
// flies, she is drawn on to her end, and nothing of her fight is left: no beam, no hold, no warning, no plate. Nor if you leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mouthOf } from '../src/sim/bargebeam.js';
import { HOLD_BEAM, beamOn, emitterOf } from '../src/sim/bargefight.js';
import { FALLS } from '../src/sim/breakup.js';
import { tractorWarning } from '../src/ui/hud.js';
import { DT, arena, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); // enough of a canvas (actors.test.js)
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000);

/** You held, off her bow, a blast of her scrap just out of its barrels. */
function held(at = [200, 200, -620], roll = 0) {
  const sim = arena({}, {}, 3), scene = new THREE.Group(), actors = createActors(sim, scene), boss = sim.spawnBoss(new THREE.Vector3(), 'barge'), f = sim.player.flight, quiet = controls(sim), events = [];
  f.position.set(...at);
  f.velocity.set(0, 0, 0);
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll);
  sim.invincible = true;
  const { grip, scrap, turnIn } = boss.ai;
  turnIn.wait = scrap.wait = 1e9;
  grip.wait = HOLD_BEAM.tell;
  const on = (seconds, till = () => false) => { for (let t = 0; t < seconds && !till(); t += DT) { actors.beforeStep(); sim.step(DT, quiet); events.push(...actors.sync(DT, 1, sim.time));  actors.draw(DT, camera, 800); } };
  on(9, () => { f.velocity.multiplyScalar(grip.held ? 1 : 0); return grip.held === sim.player; });
  assert.ok(grip.held === sim.player, 'she holds you');
  Object.assign(scrap, { tell: DT, who: sim.player });
  on(0.2);
  return { sim, scene, actors, boss, on, events, plates: () => scene.getObjectByName('barge scrap'), lines: () => scene.getObjectByName('lines').count };
}

test('the beam that holds you is drawn from her emitter\'s mouth all the way to your ship, thin there and never gone, wherever you are and however she lies', () => {
  const m = new THREE.Matrix4(), from = new THREE.Vector3(), to = new THREE.Vector3(), way = new THREE.Vector3();
  for (const [at, roll] of [[[200, 200, -620]], [[700, 160, 60]], [[60, 200, 900]], [[-640, 60, 100], 0.5]]) {
    const { sim, scene, boss, on } = held(at, roll), you = scene.getObjectByName('lines'), end = sim.player.flight.position;
    on(DT);
    assert.ok(boss.ai.grip.held === sim.player);
    const mouth = mouthOf(emitterOf(boss), new THREE.Vector3()), whole = [], about = [];
    for (let i = 0; i < you.count; i++) {
      you.getMatrixAt(i, m);
      from.setFromMatrixPosition(m);
      way.setFromMatrixColumn(m, 2);
      if (way.length() < 100) { // the ice, and the light on you: from before your middle to behind it, no wider than your ship
        const middle = from.clone().addScaledVector(way, 0.5), wide = to.setFromMatrixColumn(m, 0).length();
        if (wide > 0.5) about.push(middle.distanceTo(end) < 1 && way.length() > 2 * sim.player.radius && wide <= sim.player.radius);
        continue;
      }
      const near = you.geometry.getAttribute('aNear').getX(i), ends = you.geometry.getAttribute('aEnd'), wide = new THREE.Vector3().setFromMatrixColumn(m, 0).length() * ends.getX(i);
      whole.push({ start: from.distanceTo(mouth), stop: to.copy(from).add(way).distanceTo(end), wide, share: Math.max(ends.getY(i), Math.min(1, (11 / Math.max(near, 1e-3)) ** 2)) });
    }
    assert.ok(about.length >= 3 && about.every(Boolean), 'its light on you');
    assert.equal(whole.length, 3, 'its glow, its light, its core');
    for (const l of whole) {
      assert.ok(l.start < 2 && l.stop < 1, `${at}: starts ${l.start.toFixed(1)} off the mouth, ends ${l.stop.toFixed(1)} off you`);
      assert.ok(l.wide < 3.2, `${at}: ${l.wide.toFixed(1)} wide at you: your eye is not in it`); // it stands 3.2 over your ship, 11 behind (camera.js CHASE)
      assert.ok(l.share >= 0.35, `${at}: ${l.share.toFixed(2)} of it left at your seat`);
    }
  }
});

test('killed by your own shot as she holds you and her scrap flies, she is drawn on to her end in three pieces, and nothing of her fight is left', () => {
  const { sim, scene, boss, on, events, plates, lines } = held();
  assert.ok(plates().visible && lines() > 30 && tractorWarning(sim) !== '');
  Object.assign(boss.dmg, { hull: 1 });
  boss.phase = 4;
  if (boss.dmg.staying) Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  const inHer = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(boss.flight.quaternion);
  sim.projectiles.spawn({ pos: inHer(180, 250, 150).add(boss.flight.position), vel: inHer(0, -700, 0), damage: 1e5, owner: 'player', life: 1, radius: 2 }); // onto the roof of a block
  on(0.6, () => !boss.alive);
  assert.ok(!boss.alive && sim.boss === null, 'your shot killed her');
  on(DT);
  assert.equal(beamOn(sim.boss, sim.player), null);
  assert.equal(tractorWarning(sim), '');
  assert.equal(lines(), 0, 'no beam, no ice');
  events.length = 0;
  on(1.4);
  assert.ok(!plates().visible, 'her last plates burn out');
  const pieces = [];
  on(FALLS + 1);
  scene.traverse((o) => { if (o.name === 'barge piece') pieces.push(o.position.clone()); });
  assert.equal(pieces.length, 3);
  assert.ok(pieces.every((p) => p.toArray().every(Number.isFinite)));
  assert.ok(!events.some((e) => e.type === 'barge'), 'nor a word of hers after');
});

test('left behind while she holds you, everything she had drawn goes with the sector', () => {
  const { scene, actors } = held();
  actors.dispose();
  const left = [];
  scene.traverse((o) => { if (/barge|lines/.test(o.name)) left.push(o.name); });
  assert.deepEqual(left, []);
});
