// What a Storm Fort throws, drawn (src/render/stormlight.js), from its real fight: all of it in one draw whose buffers
// hold the most it can have in the air at once and are made once; a bolt that flashes once, and softly with less motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { createStormLight } from '../src/render/stormlight.js';
import { BALL, BOLT, SPEAR, SURGE } from '../src/sim/stormfortfight.js';
import { LIVE, WALL, layWall, letGo } from '../src/sim/stormwall.js';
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
const bolt = (boss, to, t = -(BOLT.grow + BOLT.hold[0])) => ({ of: BOLT, part: boss.parts[0], who: null, t, hold: BOLT.hold[0], from: boss.parts[0].flight.position.clone(), mark: to.clone(), to: null, serial: ++boss.ai.serial });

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
  for (let i = 0; i < 2; i++) boss.ai.walls.push(layWall(boss, me.flight.position.clone().add(new Vector3(0, 0, 60 * i)), new Vector3(0, 0, -60), me)); // two walls live…
  step(Math.ceil((LIVE - 0.1) / DT));
  boss.ai.bolts.length = 0;
  for (let i = 0; i < 6; i++) boss.ai.bolts.push(bolt(boss, me.flight.position.clone().add(new Vector3(60 * i, 0, 0)), -0.02 * i));
  let top = 0;
  for (let i = 0; i < 40; i++) { step(); top = Math.max(top, quads()); }
  for (const w of boss.ai.walls) letGo(w); // …and then the surge, as they fall
  boss.ai.surge = { t: 0, met: new Set(), serial: 1 };
  for (let i = 0; i < 40; i++) { step(); top = Math.max(top, quads()); }
  assert.ok(top > 1500 && top < 0.95 * most, `${top} of ${most}`);
  assert.ok(root.children.filter((c) => c.name === 'stormlight').length === 1 && mesh().geometry === geometry && geometry.attributes.position.array === array);
  assert.ok(array.slice(0, quads() * 12).every(Number.isFinite));
});

test('it leaves nothing on the graphics card', () => {
  const { sim, boss, root, view, step } = scene({ off: 300 }), gone = new Set(), all = new Set();
  boss.ai.spears.push({ part: boss.parts.find((p) => p.role === 'speargun'), who: sim.player, mode: 'in', t: 0, on: 1, beat: SPEAR.beat, pos: sim.player.flight.position.clone(), vel: new Vector3() });
  boss.ai.walls.push(layWall(boss, sim.player.flight.position.clone(), new Vector3(0, 0, -60), sim.player));
  step(90);
  root.traverse((o) => { if (o.isMesh) { all.add(o.geometry); o.geometry.addEventListener('dispose', () => gone.add(o.geometry)); } });
  assert.ok(all.size >= 4, 'its light, the dart in you, a rod and its masts');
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

test('a wall is drawn from its cradles to its fall: its rods, then its wires, then more light as it is live; and then nothing', () => {
  const { sim, boss, root, step, light, quads } = scene({ off: 500 }), rods = () => root.children.filter((c) => c.name === 'stormrod' && c.visible).length;
  const wall = layWall(boss, sim.player.flight.position.clone().add(new Vector3(0, 0, -100)), new Vector3(0, 0, -60), sim.player);
  boss.ai.walls.push(wall);
  step(10);
  assert.equal(rods(), 1, 'the outermost first');
  step(Math.ceil((LIVE - 1.1) / DT) - 10);
  const [stood, dark] = [rods(), light()];
  step(Math.ceil(1.5 / DT));
  assert.equal(stood, 4);
  assert.ok(light() > 2 * dark, `${light()} live, ${dark} before`);
  step(Math.ceil((WALL.stands + WALL.fades) / DT));
  assert.deepEqual([rods(), quads()], [0, 0]);
});

test('the surge gathers on the rim, flies out, and is gone; none of its light comes or goes at a blow', () => {
  for (const calm of [false, true]) {
    const { boss, step, light, quads } = scene({ calm });
    boss.ai.surge = { t: -SURGE.spin, met: new Set(), serial: 1 };
    const seen = [];
    for (let i = 0; i < (SURGE.spin + SURGE.life) / DT - 2; i++) { step(); seen.push(light()); }
    const top = Math.max(...seen);
    for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i] - seen[i - 1]) < 0.45 * top, `step ${i}: ${seen[i - 1].toFixed(0)} to ${seen[i].toFixed(0)} of ${top.toFixed(0)}`);
    step(4);
    assert.equal(quads(), 0);
  }
});

test('a bolt laid while a surge is out moves none of the surge', () => {
  const { sim, boss, step, mesh, quads } = scene({ off: 1000 });
  boss.ai.surge = { t: 1, met: new Set([sim.player.id]), serial: 1 };
  step();
  const n = quads(), { array } = mesh().geometry.attributes.position, was = array.slice(0, n * 12);
  boss.ai.serial += 5;
  step();
  const moved = Array.from({ length: Math.min(100, n) }, (_, i) => Math.hypot(array[i * 12] - was[i * 12], array[i * 12 + 1] - was[i * 12 + 1], array[i * 12 + 2] - was[i * 12 + 2]));
  assert.ok(Math.max(...moved) < 12, `${Math.max(...moved).toFixed(0)} in a step`);
});
