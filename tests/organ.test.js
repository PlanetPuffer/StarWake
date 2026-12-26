// The Organ's hull (docs/superpowers/specs/2026-12-25-organ-design.md, PR 1): its places as the layout has them, its
// turrets clear of it and able to look every way, how it holds and turns, its jets, its end, and what it costs to draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { ORGAN, ORGAN_PAINTS } from '../src/gen/warships/organ.js';
import { ORGAN_RACKS } from '../src/gen/warships/organracks.js';
import { ORGAN_SATS } from '../src/gen/warships/organsats.js';
import { BERTHS, HORNS, JETS, MOUNTS, UNIT } from '../src/gen/warships/organlayout.js';
import { planShip } from '../src/gen/shipplan.js';
import { bankLevels } from '../src/render/organview.js';
import { get } from '../src/render/kitbuild.js';
import { BOSS_FORMS, hullOf, shipHit } from '../src/sim/boss.js';
import { bossPay } from '../src/sim/bosspay.js';
import { FALLS } from '../src/sim/breakup.js';
import { barrel, gunPoint, turnPivot } from '../src/sim/pivots.js';
import { BOSS_DRAW, bossPool } from '../src/sim/run.js';
import { guardsNow } from '../src/sim/stages.js';
import { isEncounter } from '../src/sim/encounters.js';
import { encounterName } from '../src/sim/encounterfacts.js';
import { solidEntry, solidGap } from '../src/sim/solids.js';
import { DT, arena, controls } from './simkit.js';

const camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 5000);
const V = (...p) => new THREE.Vector3(...p);
const shape = get({ warship: ORGAN }, true), { act, part, position } = shape.geometry.attributes;
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); // enough of a canvas (actors.test.js)
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createActors } = await import('../src/render/actors.js');
const plan = planShip(createRng(1), 'organ');
const guns = (boss) => boss.parts.filter((p) => p.role === 'organgun');
const hits = (share) => share !== null && share <= 1;
/** An Organ `at` with you at `me`, everything arrived. */
function fight({ at = [0, 0, 0], me = [0, 0, -500], scene = null } = {}) {
  const sim = arena({}, {}, 3), actors = scene && createActors(sim, scene);
  sim.player.flight.position.set(...me);
  sim.player.flight.velocity.set(0, 0, 0);
  const boss = sim.spawnBoss(V(...at), 'organ');
  for (const s of [boss, ...boss.parts]) s.arrival = 0;
  boss.flight.quaternion.identity();
  return { sim, boss, actors };
}
/** You held at `me` for `seconds`. */
function wait(sim, me, seconds, each = () => {}, before = () => {}) {
  for (let t = 0; t < seconds; t += DT) { sim.player.flight.position.set(...me); sim.player.flight.velocity.set(0, 0, 0); before(); sim.step(DT, controls(sim)); sim.drainEvents(); each(); }
}

test('it has nine horns, six berths, thirteen turrets and nine banks of side jets, its turrets, its satellites and its bay its parts, none of them a guard', () => {
  assert.deepEqual([HORNS.length, BERTHS.length, MOUNTS.length, JETS.length, plan.thrusters.length], [9, 6, 13, 9, 24]);
  const { boss } = fight();
  assert.deepEqual(boss.parts.map((p) => p.role), [...Array(13).fill('organgun'), ...Array(6).fill('organsat'), 'organbay']);
  boss.parts.slice(0, 13).forEach((p, i) => assert.ok(p.flight.position.distanceTo(V(...MOUNTS[i].p).multiplyScalar(UNIT)) < 1e-6, `turret ${i + 1} stands at its place`));
  assert.equal(guardsNow(boss).length, 0);
});

test('it is drawn in at most 90,000 triangles at rest, its docked satellites, its turrets and what hangs in its bay in', () => {
  const sats = get({ warship: ORGAN_SATS }, true), racks = get({ warship: ORGAN_RACKS }, true);
  let n = 0;
  for (const { act: does, position: at } of [shape, sats, racks].map((g) => g.geometry.attributes)) for (let v = 0; v < at.count; v += 3) if (does.getX(v) < 0 || does.getY(v) < 2) n++;
  assert.ok(n <= 90000 && n > 60000, `${n}`);
  assert.ok(shape.parts.length <= 26 && sats.parts.length <= 18);
});

test('no crevice of its hull shuts a ship in: wherever one fits against it there are ways straight out', () => {
  const { solids } = hullOf(plan), ROOM = 2.6, STEP = 5, p = V(), at = V(), gap = (q) => Math.min(...solids.map((s) => solidGap(s, q)));
  const ways = Array.from({ length: 60 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 60, a = i * 2.39996, r = Math.sqrt(1 - y * y); return V(r * Math.cos(a), y, r * Math.sin(a)); });
  const caught = [];
  for (let x = -200; x <= 240; x += STEP) for (let y = -60; y <= 160; y += STEP) for (let z = -110; z <= 220; z += STEP) { // over its keel, whose bay is a hollow
    const room = gap(p.set(x, y, z));
    if (room < ROOM || room > 9) continue;
    let out = 0;
    for (const way of ways) {
      let clear = true;
      for (let d = 4; clear && d <= 60; d += 4) clear = gap(at.copy(p).addScaledVector(way, d)) >= ROOM;
      if (clear && ++out > 1) break;
    }
    if (out < 2) caught.push(p.toArray());
  }
  assert.ok(caught.length <= 3, `${caught.length}: ${caught.slice(0, 6).join(' | ')}`);
});

test('what a shot hits of it is what is drawn: its hull lies on its solids, but for spars and rims', () => {
  const { solids } = hullOf(plan), p = V();
  let far = 0, n = 0;
  for (let v = 0; v < position.count; v++) if (act.getX(v) < 0) { p.fromBufferAttribute(position, v).multiplyScalar(UNIT); n++; if (Math.min(...solids.map((s) => solidGap(s, p))) > 12) far++; }
  assert.ok(far / n < 0.03, `${((100 * far) / n).toFixed(1)}% of it stands farther than 12 out of them`);
  for (const s of solids) for (const axis of [0, 1, 2]) for (const way of [-1, 1]) { // and none of them stands out of the picture
    const at = V().setComponent(axis, way * s.half.getComponent(axis));
    if (s.turn) at.applyQuaternion(s.turn);
    at.add(s.center);
    if (solids.some((o) => o !== s && solidGap(o, at) < 0.01)) continue; // its face lies in another
    if (HORNS.some((h) => at.distanceTo(V(...h.at).multiplyScalar(UNIT)) < 12)) continue; // a horn is solid straight across its mouth
    let near = Infinity;
    for (const drawn of [position, get({ warship: ORGAN_SATS }, true).geometry.attributes.position]) for (let v = 0; v < drawn.count; v += 3) near = Math.min(near, p.fromBufferAttribute(drawn, v).multiplyScalar(UNIT).distanceTo(at));
    assert.ok(near < 24, `the face of the solid at ${s.center.toArray().map(Math.round)} is ${near.toFixed(0)} from anything drawn`);
  }
});

test('no turret\'s barrels ever go into the fort, however it is turned and lifted', () => {
  const { boss } = fight(), at = V();
  for (const [i, t] of guns(boss).entries()) for (let yaw = -3.1; yaw < 3.2; yaw += 0.2) for (const pitch of [0, 0.1, 0.3, 0.8]) {
    Object.assign(t.pivots[0], { yaw, pitch });
    for (const g of [0, 1]) for (const s of boss.hull.solids) assert.ok(!hits(solidEntry(s, t.flight.position, gunPoint(t, g, at), 1.5)), `turret ${i + 1} at ${yaw.toFixed(2)}, ${pitch}`);
  }
});

test('whichever way you come at it, over it and under it too, a turret bears on you past its hull', () => {
  const { boss } = fight(), at = V(), way = V(), from = V();
  for (let i = 0; i < 600; i++) {
    const y = 1 - (2 * i + 1) / 600, a = i * 2.39996, r = Math.sqrt(1 - y * y);
    at.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(500);
    const bears = guns(boss).some((t) => {
      way.copy(at).sub(t.flight.position).normalize();
      return way.dot(t.mount.up) > 0 && turnPivot(t, 0, way, 99) < 0.01 && shipHit(boss, gunPoint(t, 0, from), at, 0.5, 1) === null;
    });
    assert.ok(bears, `none bears on ${at.toArray().map(Math.round)}`);
  }
});

test('a turret turns and lifts until its barrels are on you, over it as well as beside it', () => {
  for (const me of [[60, 430, 60], [-420, -60, 60], [40, -400, 80]]) {
    const { sim, boss } = fight({ me });
    boss.flight.quaternion.identity();
    wait(sim, me, 6);
    const on = guns(boss).filter((t) => barrel(t, 0, V()).angleTo(V(...me).sub(t.flight.position)) < 0.06);
    assert.ok(on.length >= 1, `${on.length} on you at ${me}`);
  }
});

test('it turns its horns to you at about a fifth of a radian a second, and holds its ground inside 600', () => {
  const me = [500, 0, 0], { sim, boss } = fight({ me }), off = () => V(0, 0, -1).applyQuaternion(boss.flight.quaternion).angleTo(V(...me).sub(boss.flight.position));
  const was = off();
  wait(sim, me, 3);
  assert.ok(was - off() > 0.45 && was - off() < 0.65, `${(was - off()).toFixed(2)} in 3 s`);
  wait(sim, me, 8);
  assert.ok(off() < 0.1, `${off().toFixed(2)} left`);
  assert.ok(boss.flight.position.length() < 5, `it is ${boss.flight.position.length().toFixed(1)} from where it stood`);
});

test('past 600 it drifts after you, and past 900 faster than you cruise', () => {
  for (const [far, lo, hi] of [[750, 11, 13], [1400, 1.09, 1.11]]) {
    const me = [0, 0, -far], { sim, boss } = fight({ me }), top = far > 900 ? sim.player.params.maxSpeed : 1;
    let most = 0;
    wait(sim, me, 8, () => { if (boss.flight.position.distanceTo(V(...me)) > (far > 900 ? 905 : 600)) most = Math.max(most, boss.flight.velocity.length()); });
    assert.ok(most >= lo * top && most <= hi * top, `${far}: ${most.toFixed(1)}`);
  }
});

test('its jets: those that turn it fire as it turns, those that catch it after, and never all at once; softer at rest', () => {
  const at = (spin, t) => [...bankLevels(spin, t, new Float32Array(24))], blade = [0, 1, 2, 3, 4, 5], cheek = [6, 7, 8, 9];
  const left = at(0.2, 0.1), caught = at(0.2, 1.05), right = at(-0.2, 0.1), rest = at(0, 0.1);
  assert.ok(blade.every((i) => left[i] === 1) && cheek.every((i) => left[i] === 0), `${left}`);
  assert.ok(cheek.every((i) => caught[i] > 0.4) && blade.every((i) => caught[i] === 0), `${caught}`);
  assert.ok(cheek.every((i) => right[i] === 1) && blade.every((i) => right[i] === 0), `${right}`);
  assert.ok(Math.max(...rest) > 0.2 && Math.max(...rest) < 0.6);
});

test('its jets stream clear of its hull and its turrets, against a blast, most of them plainly seen from in front', () => {
  const ray = new THREE.Ray(), at = V(), hull = [], LONG = 90;
  for (let v = 0; v < position.count; v += 3) if (act.getX(v) < 0) hull.push([0, 1, 2].map((i) => V().fromBufferAttribute(position, v + i).multiplyScalar(UNIT)));
  const clear = (from, way, far) => { ray.set(from, way); return hull.every((t) => !ray.intersectTriangle(...t, false, at) || at.distanceTo(from) > far); };
  let seen = 0, first = 0;
  for (const j of JETS) {
    const bank = plan.thrusters.slice(first, first += j.count).map((t) => [V(...t.at), V(...t.dir)]);
    for (const [from, way] of bank) {
      assert.ok(way.z > 0.25 && clear(from.clone().addScaledVector(way, 2), way, LONG), `${j.at} streams into the hull`);
      for (const m of MOUNTS) assert.ok(ray.set(from, way).distanceToPoint(at.set(...m.p).multiplyScalar(UNIT)) > 17, `${j.at} streams over a turret`);
    }
    const [from, way] = bank[1];
    if ([40, 60, 80].some((s) => { const to = from.clone().addScaledVector(way, s), eye = V(0, 60, -600).sub(to); return clear(to, eye.clone().normalize(), eye.length()); })) seen += 1;
  }
  assert.ok(seen >= 6, `${seen} of 9 banks seen from in front`);
});

test('its jets are drawn as it turns after you, in bursts, a thin stream from each nozzle', () => {
  const scene = new THREE.Group(), { sim, actors } = fight({ me: [500, 0, 0], scene }), lit = [];
  actors.sync(DT, 1, sim.time); // it is met
  wait(sim, [500, 0, 0], 4, () => { actors.sync(DT, 1, sim.time); actors.draw(DT, camera, 800); lit.push(scene.getObjectByName('thrusters').count); }, () => actors.beforeStep());
  assert.ok(Math.max(...lit) >= 6 && Math.max(...lit) <= 24, `${Math.max(...lit)} at most`);
  assert.ok(lit.includes(0), 'and quiet between');
});

test('runs draw it from sector 6, as often as the Storm Fort; it has a place on the ladder and a form for the deep sectors', () => {
  assert.equal(BOSS_DRAW.organ, BOSS_DRAW.stormfort);
  assert.ok(!bossPool(5).includes('organ') && bossPool(6).includes('organ'));
  assert.ok(bossPay('organ', 6) > bossPay('ovarch', 6) && bossPay('organ', 6) < bossPay('prism', 6), `${bossPay('organ', 6)}`);
  assert.deepEqual(BOSS_FORMS.organ.map((f) => [f.from, f.hull, f.knee]), [[1, 2000, 0.02], [8, 4000, 0.019], [12, 3600, 0.018]]);
  for (const paints of Object.values(ORGAN_PAINTS)) assert.ok(!('body' in paints), 'its hull is its own in any paint');
});

test('killed by your own shot and drawn on after, it holds together, then breaks into its heart, blade, cheek and keel', () => {
  const scene = new THREE.Group(), me = [0, 0, -420], { sim, boss, actors } = fight({ me, scene }), quiet = controls(sim);
  const pieces = () => { let n = 0; scene.traverse((o) => { if (o.name === 'organ piece') n++; }); return n; };
  const on = (seconds) => { for (let t = 0; t < seconds; t += DT) { actors.beforeStep(); sim.step(DT, quiet); actors.sync(DT, 1, sim.time); actors.draw(DT, camera, 800); } };
  sim.invincible = true;
  on(0.5);
  Object.assign(boss.dmg, { hull: 1 });
  Object.assign(boss.dmg.staying, { marks: [], seal: 0 });
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(V(0, 0, -330)), vel: V(0, 0, 600), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  on(0.6);
  assert.ok(!boss.alive && sim.boss === null, 'your shot killed it');
  on(FALLS - 0.8);
  assert.equal(pieces(), 0, 'it is whole as its end walks the horns');
  on(0.6);
  assert.equal(pieces(), 4);
  on(3);
  const at = [];
  scene.traverse((o) => { if (o.name === 'organ piece') at.push(o.position.clone()); });
  assert.ok(at.every((p, i) => p.toArray().every(Number.isFinite) && at.slice(i + 1).every((q) => q.distanceTo(p) > 90)), 'and they part');
});

test('the guide has its page, so that a defeat counts, and names its parts and its guards', () => {
  assert.ok(isEncounter('organ'));
  for (const [role, name] of [['organ', 'Organ'], ['organgun', 'Bolt turret'], ['organsat', 'Horn satellite'], ['organbay', 'Keel bay'], ['fork', 'Fork'], ['anvil', 'Anvil']]) assert.equal(encounterName(role), name);
});
