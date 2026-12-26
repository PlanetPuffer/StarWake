// The Organ's satellites as they are drawn (docs/superpowers/specs/2026-12-25-organ-design.md, PR 3): each where the sim has it, in
// its berth and out of it; its doors, its panels and its cannon; the one about to sing told from the rest; and its end.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BERTHS, HORNS, MOUNTS, SATGUN, UNIT } from '../src/gen/warships/organlayout.js';
import { ORGAN_SATS, SEATS } from '../src/gen/warships/organsats.js';
import { charges } from '../src/render/organsound.js';
import { get } from '../src/render/kitbuild.js';
import { createFall } from '../src/sim/breakup.js';
import { LEAVES, SOUND } from '../src/sim/organfight.js';
import { gunPoint } from '../src/sim/pivots.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000), V = (...p) => new THREE.Vector3(...p);
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); // enough of a canvas (actors.test.js)
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const shape = get({ warship: ORGAN_SATS }, true);

/** An Organ drawn in the game, you held before it. */
function met({ me = [0, 0, -500] } = {}) {
  const scene = new THREE.Group(), sim = openSpace(arena({}, {}, 3)), actors = createActors(sim, scene), boss = landed(sim.spawnBoss(V(), 'organ'));
  sim.invincible = true;
  const sats = boss.parts.filter((p) => p.role === 'organsat');
  for (const s of sats) s.arrival = 0;
  const frame = (hold = true) => {
    if (hold) { sim.player.flight.position.set(...me); sim.player.flight.velocity.set(0, 0, 0); }
    actors.beforeStep();
    sim.step(DT, controls(sim, { throttle: -1 }));
    actors.sync(DT, 1, sim.time);
    actors.draw(DT, camera, 800);
    assert.ok(!actors.bends(camera.position, new THREE.Vector4()), 'nor does it hide: the stars behind it are as they were');
  };
  const run = (seconds) => { for (let t = 0; t < seconds; t += DT) frame(); };
  frame();
  const drawn = () => scene.getObjectByName('organ satellites'), fort = () => scene.getObjectByName('organ');
  const dial = (mesh, i) => mesh.children[0].material.userData.u.uDial.value[i];
  /** Where the middle of satellite `i` is drawn, as its shader puts it. */
  const at = (i, p = SEATS[i], part = 3 * i) => {
    const u = drawn().children[0].material.userData.u, out = V(...p);
    for (let k = part; k >= 0; k = u.uAt.value[k].w) out.sub(V().copy(u.uAt.value[k])).add(V().copy(u.uSlide.value[k])).applyQuaternion(u.uTurn.value[k]).add(V().copy(u.uAt.value[k]));
    drawn().updateWorldMatrix(true, false);
    return drawn().localToWorld(out);
  };
  return { scene, sim, actors, boss, sats, frame, run, drawn, fort, dial, at };
}

test('they are eighteen moving parts, in the fort\'s own units', () => assert.deepEqual([shape.parts.length, ORGAN_SATS.unit], [18, UNIT]));

test('each is drawn where the sim has it, docked, on its way and out, its cannon\'s muzzles where the bolts leave', () => {
  const { boss, sats, run, at, sim } = met();
  const there = (what, within) => sats.forEach((s, i) => {
    assert.ok(at(i).distanceTo(s.flight.position) < within, `${what}: satellite ${i + 1} is ${at(i).distanceTo(s.flight.position).toFixed(2)} off`);
    const { at: foot, s: size } = SATGUN, tip = [foot[0], foot[1] + size * (1.9 + 0.5), foot[2] - size * 4.55].map((v, k) => v * 1.45 + SEATS[i][k]);
    const muzzles = [0, 1].map((g) => gunPoint(s, g, V()).distanceTo(at(i, tip, 3 * i + 2)));
    assert.ok(Math.min(...muzzles) < within + 1.5, `${what}: its muzzle is ${Math.min(...muzzles).toFixed(1)} off`);
  });
  run(1);
  there('docked', 2);
  boss.phase = 2;
  run(LEAVES.flight / 2);
  there('on its way', 1.5);
  run(LEAVES.flight / 2 + 0.2);
  there('out', 1.5);
  assert.ok(sim.boss);
});

test('its doors stay open till it is out, then shut, and its panels swing out; one lost in its berth leaves them open and burning, one lost out there does not burn there', () => {
  const { boss, sats, run, dial, fort, drawn } = met(), burning = () => fort().children[0].children[0].material.userData.u.uWound.value.slice(MOUNTS.length, MOUNTS.length + 6).map((w) => w.w > 0);
  const doorOf = (i) => fort().children[0].children[0].material.userData.u.uDial.value[MOUNTS.length + i];
  run(0.5);
  sats[4].alive = false;
  boss.phase = 2;
  run(0.6);
  assert.ok(sats.every((_, i) => doorOf(i).x === 0), 'open yet');
  run(3.5);
  assert.deepEqual(sats.map((_, i) => doorOf(i).x), [1, 1, 1, 1, 0, 1]);
  assert.deepEqual(sats.map((_, i) => dial(drawn(), i).x), [1, 1, 1, 1, 0, 1]);
  sats[0].alive = false;
  run(0.1);
  assert.deepEqual(sats.map((_, i) => dial(drawn(), i).w), [1, 0, 0, 0, 1, 0]);
  assert.ok(!burning()[0]);
});

test('the one about to sing fills, and is full the moment it has its spot; the others stay dark', () => {
  const { boss, sats, frame, run } = met(), out = new Float32Array(HORNS.length + BERTHS.length), of = (s, time) => charges(boss, time, out)[HORNS.length + sats.indexOf(s)];
  boss.phase = 2;
  run(LEAVES.flight);
  boss.ai.wait = Infinity;
  boss.ai.song = null;
  while (!boss.ai.solo) frame();
  const { solo } = boss.ai;
  let most = 0;
  while (!solo.spot) { most = Math.max(most, of(solo.sat, boss.ai.age)); assert.ok(sats.every((s) => s === solo.sat || of(s, boss.ai.age + 1e3) === 0)); frame(); }
  assert.ok(most > 0.2 && most < 0.6, `${most}`);
  assert.equal(of(solo.sat, 0), 1);
  assert.ok(solo.t < -SOUND.tell / 4);
});

test('as the fort falls its blasts go off where its satellites are, none for one already gone', () => {
  const { boss, sats, run, sim } = met();
  boss.phase = 2;
  run(LEAVES.flight + 0.1);
  sats[3].alive = false;
  const { along } = createFall(boss, sim.time, { range: (a) => a }), near = (s) => along.some(([, at]) => V(...at).distanceTo(s.mount.offset) < 1);
  assert.deepEqual(sats.map(near), [true, true, true, false, true, true]);
  assert.equal(along.length, HORNS.length + 5);
});

test('killed by your own shot with its satellites out, it is drawn on to its end and they burst with it', () => {
  const { sim, boss, scene, frame, run, drawn } = met();
  boss.phase = 2;
  run(LEAVES.flight + 0.4);
  boss.dmg.hull = 1;
  boss.phase = 3;
  sim.invincible = false;
  const from = V(0, 0, -300);
  for (let n = 0; n < 200 && sim.boss; n++) { sim.projectiles.spawn({ pos: from.clone(), vel: V(0, 0, 420), damage: 50, owner: 'player', life: 2, radius: 1, source: sim.player.id }); frame(); }
  assert.ok(!sim.boss, 'it is down');
  frame();
  assert.ok(drawn(), 'they are there yet');
  const gone = () => drawn()?.children[0].material.userData.u.uDial.value.slice(0, 6).filter((d) => d.w > 0).length ?? 6;
  assert.ok(gone() < 6);
  for (let t = 0; t < 2.2; t += DT) frame(false);
  assert.equal(gone(), 6);
  for (let t = 0; t < 2; t += DT) frame(false);
  assert.equal(scene.getObjectByName('organ satellites'), undefined, 'and put away as it breaks up');
});
