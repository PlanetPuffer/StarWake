// The prison barge's end (sim/bargefight.js, render/bargeview.js): brought down by your own shot while her beam holds you and her scrap
// flies, she is drawn on to her end, and nothing of her fight is left: no beam, no hold, no warning, no plate. Nor if you leave.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HOLD_BEAM, beamOn } from '../src/sim/bargefight.js';
import { FALLS } from '../src/sim/breakup.js';
import { tractorWarning } from '../src/ui/hud.js';
import { DT, arena, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); // enough of a canvas (actors.test.js)
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000);

/** You held, off her bow, a blast of her scrap just out of its barrels. */
function held() {
  const sim = arena({}, {}, 3), scene = new THREE.Group(), actors = createActors(sim, scene), boss = sim.spawnBoss(new THREE.Vector3(), 'barge'), f = sim.player.flight, quiet = controls(sim), events = [];
  f.position.set(200, 200, -620);
  f.velocity.set(0, 0, 0);
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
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
