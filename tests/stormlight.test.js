// What a Storm Fort throws, drawn (src/render/stormlight.js), from its real fight: all of it in one draw whose buffers
// hold the most it can have in the air at once and are made once; a bolt that flashes once, and softly with less motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { createStormLight } from '../src/render/stormlight.js';
import { BALL, BOLT, SPEAR } from '../src/sim/stormfortfight.js';
import { alarming, incomingMissiles } from '../src/ui/hud.js';
globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };
import { DT, arena, controls, landed, openSpace } from './simkit.js';

function scene({ calm = false, off = 420 } = {}) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(new Vector3(0, 0, -off), 'stormfort')), root = new Group();
  boss.ai.wait = Infinity;
  const view = createStormLight(root, { calm: () => calm }), camera = new PerspectiveCamera(60, 16 / 9), at = sim.player.flight.position.clone();
  const step = (n = 1) => { for (let i = 0; i < n; i++) { sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim, { throttle: -1 })); sim.drainEvents(); view.sync(sim, sim.time, 0, (s) => s.flight); view.draw(camera, 900); } };
  const mesh = () => root.children.find((c) => c.name === 'stormlight');
  const quads = () => (mesh()?.visible ? mesh().geometry.drawRange.count / 6 : 0);
  /** All the light there is: each corner's, by how big it is. */
  const light = () => { const { shape } = mesh().geometry.attributes; let sum = 0; for (let i = 0; i < quads() * 4; i++) sum += shape.getW(i); return sum; };
  return { sim, boss, root, view, step, mesh, quads, light };
}
const bolt = (boss, to, t = -(BOLT.grow + BOLT.hold[0])) => ({ part: boss.parts[0], who: null, t, hold: BOLT.hold[0], from: boss.parts[0].flight.position.clone(), mark: to.clone(), to: null, serial: ++boss.ai.serial });

test('with no Storm Fort there is nothing: nothing is even made', () => {
  const root = new Group(), view = createStormLight(root);
  view.sync(openSpace(arena()), 0, 0, (s) => s.flight);
  assert.equal(root.children.length, 0);
  view.dispose();
});

test('all it can have in the air at once is one draw, inside buffers made once', () => {
  const { sim, boss, root, step, mesh, quads } = scene({ off: 300 }), me = sim.player;
  step();
  assert.equal(quads(), 0, 'nothing thrown, nothing drawn');
  const { geometry } = mesh(), { array } = geometry.attributes.position, most = array.length / 12;
  const spears = boss.parts.filter((p) => p.role === 'speargun').map((part) => ({ part, who: me, mode: 'in', t: 0, on: 1, beat: SPEAR.beat, pos: me.flight.position.clone(), vel: new Vector3() }));
  boss.ai.spears.push(...spears);
  for (let i = 0; i < 6; i++) boss.ai.bolts.push(bolt(boss, me.flight.position.clone().add(new Vector3(60 * i, 0, 0)), -0.02 * i));
  for (let i = 0; i < 3 * BALL.count; i++) sim.ordnance.spawn({ kind: 'missile', ball: true, size: BALL.size, pos: new Vector3(300, 40 * i, 0), vel: new Vector3(BALL.speed, 0, 0), life: 5, owner: 'enemy' });
  let top = 0;
  for (let i = 0; i < 40; i++) { step(); top = Math.max(top, quads()); }
  assert.ok(top > 1500 && top < 0.95 * most, `${top} of ${most}`);
  assert.ok(root.children.filter((c) => c.name === 'stormlight').length === 1 && mesh().geometry === geometry && geometry.attributes.position.array === array);
  assert.ok(array.slice(0, quads() * 12).every(Number.isFinite));
});

test('it leaves nothing on the graphics card', () => {
  const { sim, boss, root, view, step } = scene({ off: 300 }), gone = new Set(), all = new Set();
  boss.ai.spears.push({ part: boss.parts.find((p) => p.role === 'speargun'), who: sim.player, mode: 'in', t: 0, on: 1, beat: SPEAR.beat, pos: sim.player.flight.position.clone(), vel: new Vector3() });
  step(2);
  root.traverse((o) => { if (o.isMesh) { all.add(o.geometry); o.geometry.addEventListener('dispose', () => gone.add(o.geometry)); } });
  assert.ok(all.size >= 2, 'its light, and the dart in you');
  view.dispose();
  assert.equal(gone.size, all.size);
  assert.equal(root.children.length, 0);
});

test('a bolt flashes once, brightest as it strikes and then only fading; with less motion it comes up softly, and dimmer', () => {
  const tops = {};
  for (const calm of [false, true]) {
    const { sim, boss, step, light, quads } = scene({ calm, off: 600 });
    boss.ai.bolts.push(bolt(boss, sim.player.flight.position, -DT));
    const seen = [];
    for (let i = 0; i < BOLT.fades / DT - 3; i++) { step(); seen.push(light()); }
    const top = seen.indexOf(Math.max(...seen));
    tops[calm] = seen[top];
    calm ? assert.ok(top > 0.06 / DT, `its top at step ${top}`) : assert.ok(top < 3, `its top at step ${top}`);
    for (let i = top + 1; i < seen.length; i++) assert.ok(seen[i] <= seen[i - 1] + 1e-6, `step ${i}`);
    step(6);
    assert.equal(quads(), 0);
  }
  assert.ok(tops.true < 0.6 * tops.false);
});

test('a ball of lightning is marked like a missile, but neither the words nor the tone call it one', () => {
  const { sim } = scene(), at = sim.player.flight.position.clone().add(new Vector3(0, 0, -200));
  const spawn = (more) => sim.ordnance.spawn({ kind: 'missile', pos: at, vel: new Vector3(0, 0, 78), speed: 78, life: 6, turnRate: 1, target: sim.player, targetId: sim.player.id, owner: 'enemy', ...more });
  spawn({ ball: true });
  const one = incomingMissiles(sim);
  assert.deepEqual([one.length, alarming(one).length], [1, 0]);
  const missile = spawn({}), both = incomingMissiles(sim);
  assert.deepEqual(alarming(both).map((i) => i.missile), [missile]);
});
