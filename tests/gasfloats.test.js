// What floats over a gas giant besides its works (gen/gasfloats.js, sim/gasfloats.js, render/gasgiant/floats.js): where it is, that it is solid where it looks
// solid, what can be shot down and how it falls, and what it keeps out of the way of.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { InstancedMesh, Matrix4, Vector3 } from 'three';
import { GAS, SURFACE } from '../src/gen/terrain.js';
import { SEATS, UNIT, planWorks } from '../src/gen/gasworks.js';
import { FLOAT_BALLS, FLOAT_KINDS, FLOAT_REACH, fallAt, fallen, floatAt, floatSolids, planFloats, sinks } from '../src/gen/gasfloats.js';
import { FLOATS } from '../src/gen/shipkit/gasfloats.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { STRUCTURES } from '../src/gen/sites.js';
import { hullGap, hullOf, shipHit } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { BOLT } from '../src/sim/hazards.js';
import { DT, controls, inRun } from './simkit.js';
import { LANCE, lance } from './gaskit.js';

const KINDS = Object.keys(FLOAT_KINDS), SHOT = Object.keys(FLOAT_BALLS);
const planned = (seed) => { const works = planWorks(seed); return { works, floats: planFloats(seed, works) }; };
/** A gas giant in a run, quiet: no guns, fliers or lightning, you high over the middle. */
function quiet(seed = 7, n = 8, options) {
  const sim = inRun(GAS, n, seed, options);
  sim.enemies.length = 0;
  sim.hazards.bolt.timer = Infinity;
  sim.objective = null;
  sim.player.flight.position.set(0, 320, 0);
  return sim;
}
const step = (sim, seconds, input) => { const events = []; for (let k = 0; k < Math.round(seconds / DT); k++) { sim.step(DT, controls(sim, input ?? {})); events.push(...sim.drainEvents()); } return events; };
const one = (sim, kind) => sim.afloat.find((o) => o.f.kind === kind);
/** A bolt of yours at `o` from `off` it, landing in a step or two; the events. */
function hit(sim, o, damage, from = new Vector3(0, 4, 90), more = {}) {
  const at = new Vector3().fromArray(FLOAT_BALLS[o.f.kind][0].at).multiplyScalar(UNIT).add(o.flight.position), start = at.clone().add(from);
  sim.projectiles.spawn({ pos: start, vel: at.clone().sub(start).normalize().multiplyScalar(600), damage, owner: 'player', life: 1, radius: 0.5, source: sim.player.id, ...more });
  return step(sim, 0.4);
}

test('each planet has a few of each kind, the same for a seed, apart from each other, from the works and from where you come in', () => {
  const met = Object.fromEntries(KINDS.map((k) => [k, 0]));
  for (let seed = 1; seed <= 120; seed++) {
    const { works, floats } = planned(seed);
    assert.deepEqual(floats, planFloats(seed, works));
    for (const kind of KINDS) {
      const n = floats.filter((f) => f.kind === kind).length;
      assert.ok(n <= FLOAT_KINDS[kind]);
      met[kind] += n / 120;
    }
    const still = floats.filter((f) => !f.way);
    for (const f of still) {
      assert.ok(Math.hypot(f.x, f.z) > 270 && Math.hypot(f.x, f.z) < 1100, `${f.kind} at ${f.x}, ${f.z}`);
      for (const w of works) assert.ok(Math.hypot(w.x - f.x, w.z - f.z) > 215 + FLOAT_REACH[f.kind], `a ${f.kind} by a works`);
      for (const o of still) if (o !== f) assert.ok(Math.hypot(o.x - f.x, o.z - f.z) > FLOAT_REACH[f.kind] + FLOAT_REACH[o.kind] + 30, `${f.kind} by ${o.kind}`);
    }
  }
  for (const kind of KINDS) assert.ok(met[kind] > FLOAT_KINDS[kind] * 0.85, `${kind}: ${met[kind].toFixed(2)} a planet`);
});

test('the barges go slowly round by a works, the station and another works, in a line, clear of all that stands', () => {
  const a = {}, b = {};
  for (let seed = 1; seed <= 25; seed++) {
    const { works, floats } = planned(seed), line = floats.filter((f) => f.way);
    if (!line.length) continue;
    const near = new Set();
    for (let t = 0; t < line[0].way.round; t += 1.5) for (const f of line) {
      floatAt(f, t, a);
      floatAt(f, t + 0.1, b);
      const speed = Math.hypot(b.x - a.x, b.z - a.z) / 0.1, turn = Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw))) / 0.1;
      assert.ok(speed < 15 && turn < 0.12, `seed ${seed}: ${speed.toFixed(1)} a second, turning ${turn.toFixed(2)}`);
      if (speed > 4) assert.ok(-Math.sin(a.yaw) * (b.x - a.x) - Math.cos(a.yaw) * (b.z - a.z) > 0.9 * Math.hypot(b.x - a.x, b.z - a.z), 'a barge goes bow first');
      assert.ok(Math.max(Math.abs(a.x), Math.abs(a.z)) < SURFACE.half - 300);
      for (const w of works) { const d = Math.hypot(w.x - a.x, w.z - a.z); assert.ok(d > 175, `${d} from a works`); if (d < 200) near.add(w); }
      for (const o of floats) if (!o.way) { const d = Math.hypot(o.x - a.x, o.z - a.z); assert.ok(d > FLOAT_REACH[o.kind] + FLOAT_REACH.gasbarge, `${d} from a ${o.kind}`); if (d < 200) near.add(o); }
      for (const o of line) if (o !== f) { const c = floatAt(o, t, {}); assert.ok(Math.hypot(c.x - a.x, c.z - a.z) > 2 * FLOAT_REACH.gasbarge * 0.9, 'two barges touch'); }
    }
    assert.ok([...near].filter((o) => o.top).length >= 2 && [...near].some((o) => o.kind === 'station'), 'it carries nothing anywhere');
  }
});

test('its solids are what is drawn: next to none of it stands out of them, and what a blast finds one by covers them', () => {
  for (const kind of KINDS) {
    const k = createKit();
    FLOATS[kind](k);
    const p = k.finish().getAttribute('position'), hull = hullOf({ solids: floatSolids(kind) }), a = new Vector3(), b = new Vector3(), c = new Vector3(), mid = new Vector3();
    let all = 0, bare = 0;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      mid.copy(a).add(b).add(c).divideScalar(3).multiplyScalar(UNIT);
      if (mid.y < -45) continue; // (cables and pipes on their way into the cloud)
      const area = b.sub(a).cross(c.sub(a)).length() / 2;
      all += area;
      if (Math.min(...hull.solids.map((s) => solidGap(s, mid))) > 4) bare += area;
    }
    assert.ok(bare / all < (['spentworks', 'balloon'].includes(kind) ? 0.12 : 0.09), `${kind}: ${((bare / all) * 100).toFixed(1)}% of it is over 4 out of every solid`); // (rails, hoops, stays, vanes; a balloon's rigging and what is strung on its cable)
    if (!SHOT.includes(kind)) continue;
    for (const { at, r } of FLOAT_BALLS[kind]) assert.ok(Math.min(...hull.solids.map((s) => solidGap(s, mid.fromArray(at).multiplyScalar(UNIT)))) < 0 && r > 0, `${kind}: a ball off it`);
  }
  assert.deepEqual(Object.keys(STRUCTURES).filter((k) => STRUCTURES[k].afloat).sort(), [...SHOT].sort());
});

test('a run in on any target is as open as it was: what floats stands in next to no line to a seat', () => {
  let lines = 0, shut = 0;
  const from = new Vector3(), to = new Vector3();
  for (let seed = 1; seed <= 12; seed++) {
    const sim = quiet(seed);
    for (const t of [0, 60, 140]) {
      sim.afloat.forEach((o) => { const q = floatAt(o.f, t, {}); o.flight.position.set(q.x, q.y, q.z); });
      for (const w of sim.works) for (const { at } of SEATS) {
        to.fromArray(at).multiplyScalar(UNIT).applyQuaternion(w.flight.quaternion).add(w.flight.position);
        for (let a = 0; a < 12; a++) for (const up of [0.1, 0.3, 0.6]) {
          from.set(Math.sin((a * Math.PI) / 6) * Math.cos(up), Math.sin(up), Math.cos((a * Math.PI) / 6) * Math.cos(up)).multiplyScalar(450).add(to);
          lines++;
          if (sim.afloat.some((o) => shipHit(o, from, to, 3, 1) !== null)) shut++;
        }
      }
    }
  }
  assert.ok(shut / lines < 0.02, `${((shut / lines) * 100).toFixed(2)}% of the lines are shut`);
});

test('every one is solid to ships and to shots, where it is drawn, and moves with what it is', () => {
  const sim = quiet();
  assert.ok(sim.afloat.length >= 12);
  step(sim, 0.1);
  for (const o of sim.afloat) assert.ok(sim.solidHulls.includes(o), o.f.kind);
  const barge = one(sim, 'gasbarge'), was = barge.flight.position.clone();
  step(sim, 30);
  assert.ok(barge.flight.position.distanceTo(was) > 60, 'the line stands still');
  const v = barge.flight.velocity.clone(), at = barge.flight.position.clone();
  step(sim, 0.5);
  assert.ok(barge.flight.position.clone().sub(at).divideScalar(0.5).distanceTo(v) < 1.5, 'it does not move as it says');
  // You flown at the station: you never get inside it, and it costs you.
  const o = one(sim, 'station'), f = sim.player.flight;
  f.position.copy(o.flight.position).add(new Vector3(0, 0, 120));
  f.velocity.set(0, 0, -90);
  f.quaternion.set(0, 0, 0, 1);
  const full = sim.player.dmg.hull + sim.player.dmg.shield;
  for (let k = 0; k < 120; k++) { step(sim, DT, { throttle: 1 }); assert.ok(hullGap(o, f.position) > -1); }
  assert.ok(sim.player.dmg.hull + sim.player.dmg.shield < full);
});

test('buoys, balloons and barges are shot down, by you alone, for points; they fall into the cloud and are solid no more', () => {
  for (const kind of SHOT) {
    const sim = quiet(), o = one(sim, kind), s = o.structure, { points, hp } = STRUCTURES[kind];
    step(sim, 0.1);
    hit(sim, o, hp * 5, undefined, { owner: 'enemy' });
    assert.ok(s.alive && s.hp === hp, `${kind}: theirs hurt it`);
    hit(sim, o, hp * 0.5);
    assert.ok(s.alive && s.hp < hp, `${kind}: a hit did nothing`);
    const was = sim.score, events = hit(sim, o, hp);
    assert.ok(!s.alive && events.some((e) => e.type === 'structureDown' && e.kind === kind), `${kind} stands`);
    assert.equal(sim.score - was, points);
    assert.ok(o.fell !== null && !sim.solidHulls.includes(o));
    const down = fallAt(o.f, o.fell, o.fell + sinks(o.f), {});
    assert.ok(down.y < -70 && fallAt(o.f, o.fell, o.fell, {}).y > 40, `${kind}: from ${fallAt(o.f, o.fell, o.fell, {}).y} to ${down.y}`);
    assert.ok(sinks(o.f) < 9);
  }
  assert.ok(fallen(1) < fallen(2) && fallen(9) - fallen(8) < 63);
});

test('the rest never breaks, and a missile and a blast find what does', () => {
  const sim = quiet();
  for (const kind of ['station', 'spentworks', 'flaretower']) assert.equal(one(sim, kind).structure, null);
  step(sim, 0.1);
  const [first, second] = sim.afloat.filter((o) => o.f.kind === 'gasbarge');
  sim.ordnance.spawn({ kind: 'missile', pos: first.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -140, 0), speed: 140, turnRate: 0, life: 4, damage: 500, owner: 'player', target: null, targetId: null, source: sim.player.id });
  step(sim, 1);
  assert.ok(!first.structure.alive, 'a missile did nothing to it');
  // Its blast hurts who is near, and what else can break near it.
  const ship = sim.spawnGroup('strafer', second.flight.position.clone().add(new Vector3(0, 45, 0)), 1)[0], whole = ship.dmg.hull + ship.dmg.shield;
  second.structure.hp = 1;
  hit(sim, second, 50, new Vector3(0, 4, 90));
  assert.ok(!second.structure.alive && (!ship.alive || ship.dmg.hull + ship.dmg.shield < whole), 'its blast hurt nobody by it');
});

test('a Lance hurts whichever it stops on, wherever on it that is', () => {
  let hurt = 0, all = 0;
  for (const kind of SHOT) for (const { at } of FLOAT_BALLS[kind]) for (let a = 0; a < 5; a++) {
    const sim = quiet(7, 8, { loadout: LANCE }), o = one(sim, kind), was = o.structure.hp;
    sim.solidHulls.length = 0;
    sim.afloat.forEach((e) => { if (e !== o) e.alive = false; }); // (nothing else in the way)
    const to = new Vector3().fromArray(at).multiplyScalar(UNIT).applyQuaternion(o.flight.quaternion).add(o.flight.position);
    const beam = lance(sim, to, new Vector3(Math.sin(a * 1.26) * 150, 20, Math.cos(a * 1.26) * 150));
    if (hullGap(o, beam.to) > 4) continue; // stopped by a works
    all++;
    if (o.structure.hp < was) hurt++;
  }
  assert.ok(all > 20 && hurt === all, `${hurt} of ${all}`);
});

test('no bolt is laid by the great ones that stand, nor does anything come, or the gate open, in one', () => {
  for (const seed of [2, 7]) {
    const sim = quiet(seed), great = sim.afloat.filter((o) => ['station', 'spentworks', 'flaretower'].includes(o.f.kind));
    for (const o of great) {
      const k = sim.hazards.keepOut.find((c) => Math.hypot(c.x - o.flight.position.x, c.z - o.flight.position.z) < 12);
      assert.ok(k && k.r >= FLOAT_REACH[o.f.kind] + BOLT.radius, o.f.kind);
    }
  }
});

test('drawn: one draw a kind, each where the sim has it; one shot down falls, smoking, and is gone', async () => {
  const { createFloats, floatsAlone } = await import('../src/render/gasgiant/floats.js');
  const { gasMaterial } = await import('../src/render/gasgiant/vapour.js');
  const THREE = await import('three');
  const sim = quiet(), gas = gasMaterial(new THREE.Color(1, 1, 1), new THREE.Color(0, 0, 0)), view = createFloats(sim.afloat, sim.terrain.mean, new THREE.MeshBasicMaterial(), gas);
  step(sim, 0.2);
  view.update(sim.time);
  const meshes = view.object.children.filter((o) => o instanceof InstancedMesh), m = new Matrix4(), at = new Vector3();
  assert.equal(meshes.length, KINDS.length);
  for (const mesh of meshes) sim.afloat.filter((o) => `floats: ${o.f.kind}` === mesh.name).forEach((o, i) => {
    mesh.getMatrixAt(i, m);
    assert.ok(at.setFromMatrixPosition(m).distanceTo(o.flight.position) < 0.5, o.f.kind);
  });
  const shown = () => view.object.children.filter((o) => o.material === gas && o.visible).length, burning = shown();
  const o = one(sim, 'balloon'), hung = o.flight.position.y;
  hit(sim, o, 500);
  step(sim, 1.5);
  view.update(sim.time);
  const mesh = meshes.find((q) => q.name === 'floats: balloon');
  mesh.getMatrixAt(0, m);
  assert.ok(at.setFromMatrixPosition(m).y < hung - 8, 'it hangs there still');
  assert.equal(shown(), burning + 1, 'it does not smoke');
  step(sim, 14);
  view.update(sim.time);
  mesh.getMatrixAt(0, m);
  assert.equal(m.determinant(), 0);
  assert.equal(shown(), burning);
  view.dispose();
  const alone = floatsAlone(sim.afloat, 0), flame = alone.object.children.find((o) => o.material.uniforms?.uTime); // the encounters show's
  alone.update(3.5);
  assert.equal(flame.material.uniforms.uTime.value, 3.5, 'its smoke stands still');
  alone.dispose();
});
