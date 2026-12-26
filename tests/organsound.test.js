// The Organ's sound as it is drawn (src/render/organsound.js; docs/superpowers/specs/2026-12-25-organ-design.md, "Look"):
// few draws, nothing made anew, each front where the sim has it and as wide as it hits, its fall with sound in the air,
// and nothing that rocks or ripples for one who asked for less motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';
import * as THREE from 'three';
import { HORNS } from '../src/gen/warships/organlayout.js';
import { bankLevels, rockOrgan, shoved } from '../src/render/organview.js';
import { BEND, MARKS } from '../src/render/highframe.js';
import { charges, createOrganSound, swelling } from '../src/render/organsound.js';
import { GREAT, wideAt } from '../src/sim/organfront.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const V = (...p) => new THREE.Vector3(...p), eye = V(0, 20, -520);

/** An Organ with you held 420 before it, drawn into a scene of its own; `on(seconds, calm)` flies and draws. */
function met(calm = false) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(V(), 'organ')), scene = new THREE.Group(), view = createOrganSound(scene, { calm: () => calm });
  sim.invincible = true;
  boss.flight.quaternion.identity();
  const draw = (late = 0) => view.sync(sim, sim.time, late, (s) => s.flight, eye);
  const on = (seconds) => run(sim, seconds, () => { sim.player.flight.position.set(0, 0, -420); sim.player.flight.velocity.set(0, 0, 0); draw(); return controls(sim, { throttle: -1 }); });
  return { sim, boss, scene, view, draw, on };
}

test('a chord is three draws, each front where the sim has it, on High and on Low alike; the mouths filling are one more', () => {
  const { sim, boss, view, draw, on } = met();
  draw();
  assert.ok(![...view.drawn, view.fill].some((m) => m.visible), 'nothing before it sounds');
  assert.ok(MARKS.kept, 'but the frame is ready for its fronts to mark, as it comes and not in the fight');
  while (!boss.ai.song || boss.ai.song.t < -0.4) on(DT);
  assert.ok(view.fill.visible && view.fill.geometry.index.count / 3 < 6000);
  while (boss.ai.fronts.length < 7) on(DT);
  on(1);
  draw(0.01);
  const n = boss.ai.fronts.length, { aFrom, aDir, aKind } = view.drawn[2].geometry.attributes;
  assert.ok(view.drawn.every((m) => m.visible && m.geometry.instanceCount === n));
  assert.deepEqual([...view.drawn, view.fill].map((m) => m.material.blendDstAlpha === THREE.OneFactor), [true, true, false, true], 'only the fronts bend');
  const great = boss.ai.fronts.find((f) => f.kind === GREAT);
  let i = 0;
  while (aKind.getY(i) !== GREAT.size) i++;
  assert.ok(Math.abs(aFrom.getW(i) - (great.flown - great.speed * 0.01)) < 1e-3, 'as late as the ships are drawn');
  assert.ok(Math.abs(V().fromBufferAttribute(aDir, i).dot(great.dir) - 1) < 1e-6);
  const [mouth, size, grows] = [aKind.getX(i), aKind.getY(i), aKind.getZ(i)], d = great.flown;
  assert.ok(mouth === GREAT.mouth && Math.abs(size + grows * d - wideAt(GREAT, d)) < 0.5, 'as wide as it hits');
});

test('its mouths fill through the second before, the great horn most, and only the satellites that sing', () => {
  const { boss, on } = met(), out = new Float32Array(HORNS.length + 6);
  while (!boss.ai.song || boss.ai.song.t < -0.1) on(DT);
  const time = 0;
  assert.ok(swelling(boss.ai, time) > 0.9);
  boss.parts.find((p) => p.role === 'organsat').alive = false;
  charges(boss, time, out);
  assert.ok(out[0] > 0.9 && out[1] < 0.4 && out[HORNS.length] === 0 && out[HORNS.length + 1] > 0.9);
  assert.equal(swelling({ song: null, sounded: 5 }, 5.4), 0);
});

test('its fort gone, what is in the air flies on as it fades, and is put away', () => {
  const { sim, boss, view, draw, on } = met();
  while (boss.ai.fronts.length < 7) on(DT);
  on(0.5);
  sim.boss = null;
  const { aFrom, aDir } = view.drawn[2].geometry.attributes;
  draw();
  const flown = aFrom.getW(0), strong = aDir.getW(0);
  sim.time += 0.2;
  draw();
  assert.ok(view.drawn[2].visible && aFrom.getW(0) > flown + 20 && aDir.getW(0) < 0.7 * strong);
  assert.equal(BEND.uBend.value, 1);
  sim.time += 0.3;
  draw();
  assert.equal(BEND.uBend.value, 0, 'and nothing is bent any more');
  assert.ok(!view.drawn.some((m) => m.visible) && !view.fill.visible);
  assert.equal(MARKS.kept, false, 'and the frame needs no alpha more');
});

test('it shudders, gives and is caught; with less motion asked for it does neither, and its fronts do not ripple', () => {
  const hull = new THREE.Object3D(), ai = { song: null, sounded: 0, loud: true };
  rockOrgan(hull, { ai }, 0.45, false);
  assert.ok(hull.position.z > 5 && shoved(1.9) === 0);
  rockOrgan(hull, { ai }, 0.45, true);
  assert.equal(hull.position.length() + Math.abs(hull.rotation.x), 0);
  const { boss, view, on } = met(true);
  while (!boss.ai.fronts.length) on(DT);
  on(DT);
  assert.deepEqual([view.drawn[2].material.uniforms.uCalm.value, BEND.uBend.value], [0, 0]);
  const jets = bankLevels(0, 1, new Float32Array(24), 0.45);
  assert.ok(jets.every((l) => l > 0.9), `all its banks answer: ${jets}`);
});

test('killed by your own shot with sound in the air and in its mouths, it is drawn on to its end', () => {
  const sim = arena({}, {}, 3), scene = new THREE.Group(), actors = createActors(sim, scene), camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000), me = [0, 0, -420];
  const boss = landed(sim.spawnBoss(V(), 'organ')), quiet = controls(sim), fronts = () => scene.getObjectByName('organ fronts');
  sim.invincible = true;
  const on = (seconds, till = () => false) => { for (let t = 0; t < seconds && !till(); t += DT) { sim.player.flight.position.set(...me); sim.player.flight.velocity.set(0, 0, 0); actors.beforeStep(); sim.step(DT, quiet); actors.sync(DT, 1, sim.time); actors.draw(DT, camera, 800); } };
  on(20, () => boss.ai.fronts.length > 6); // a whole chord…
  boss.ai.wait = 0;                         // …and the next filling
  on(2, () => boss.ai.song?.t > -0.5);
  assert.ok(boss.ai.fronts.length > 6 && boss.ai.song);
  assert.ok(fronts().visible && scene.getObjectByName('organ mouths').visible);
  Object.assign(boss.dmg, { hull: 1 });
  Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  sim.projectiles.spawn({ pos: V(0, 0, -300), vel: V(0, 0, 900), damage: 1e6, owner: 'player', life: 1, radius: 2 });
  on(0.5, () => !boss.alive);
  assert.equal(boss.alive, false, 'by your shot');
  assert.equal(fronts().visible, true);
  on(9);
  assert.ok(!fronts().visible && !scene.getObjectByName('organ mouths').visible);
  actors.dispose();
  assert.equal(scene.getObjectByName('organ fronts'), undefined, 'and taken away with the sector');
});

test('with more in the air than it can draw, those that have flown farthest are left out, never one just leaving', () => {
  const { boss, view, draw, on } = met();
  while (boss.ai.fronts.length < 7) on(DT);
  const { aFrom } = view.drawn[2].geometry.attributes, room = aFrom.count, [f] = boss.ai.fronts;
  assert.ok(room >= 60, `${room}`); // 56 are the most seen, with a wing of four
  boss.ai.fronts = Array.from({ length: room + 5 }, (_, i) => ({ ...f, flown: 1000 - i }));
  draw();
  const drawn = Array.from({ length: room }, (_, i) => aFrom.getW(i));
  assert.deepEqual([view.drawn[2].geometry.instanceCount, Math.max(...drawn), Math.min(...drawn)], [room, 995, 1000 - room - 4]);
});

// Loose numbers handed about are some 150 bytes a frame, several times that where the code is not yet compiled at its best; sorting them by a list of its own, as it once did, made over 1,000.
test('drawing it makes nothing but loose numbers: a chord in the air, ten thousand frames, what is swept up counted too', async () => {
  const { boss, draw, on } = met(), session = new Session();
  while (boss.ai.fronts.length < 7) on(DT);
  for (let i = 0; i < 5000; i++) draw();
  session.connect();
  await session.post('HeapProfiler.startSampling', { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  for (let i = 0; i < 10000; i++) draw();
  const { profile } = await session.post('HeapProfiler.stopSampling');
  session.disconnect();
  const made = ({ selfSize, children }) => children.reduce((n, c) => n + made(c), selfSize), under = (node) => (node.callFrame.functionName === 'sync' ? made(node) : node.children.reduce((n, c) => n + under(c), 0));
  const each = under(profile.head) / 10000;
  assert.ok(each < 900, `${each.toFixed(1)} bytes a frame`);
});
