// The broad phases the fleet battle performance pass added (see docs/superpowers/specs/2026-11-26-fleet-battles-design.md
// "Built: the performance pass"): shots against their foes by chunks (src/sim/broadphase.js), and a hull's solids by
// clusters (boss.js clustersOf). Each must find exactly what testing every ship, or every solid, finds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { CHUNK_MOST, eachMet, shotChunks } from '../src/sim/broadphase.js';
import { CLUSTER_MOST, clustersOf, hullGap, hullOf, nearHull, shipHit, solidsAlong, toLocal } from '../src/sim/boss.js';
import { solidBounds, solidEntry, solidGap, solidOut } from '../src/sim/solids.js';
import { hullAvoidance } from '../src/sim/capital.js';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';

const point = (rng, r) => new Vector3(rng.range(-r, r), rng.range(-r, r), rng.range(-r, r));

/** A capital-like ship of `plan`'s hull at `position`, turned by `turn`. */
const hulled = (plan, position = new Vector3(), turn = new Quaternion()) => ({ alive: true, radius: 0, hull: hullOf(plan), flight: { position, quaternion: turn, velocity: new Vector3() } });

test('shots meet the foes a chunked list holds exactly as testing every one does, in order, the dead passed over', () => {
  const rng = createRng(11).fork('broadphase');
  for (let round = 0; round < 40; round++) {
    // A capital's parts clustered round it, a few fighters out and about, a hull among them and the odd dead one.
    const host = point(rng, 600), ships = [];
    for (let i = 0; i < 50; i++) ships.push({ alive: rng.chance(0.9), radius: rng.range(4, 18), hull: null, flight: { position: point(rng, 450).add(host) } });
    ships.splice(20, 0, hulled(MERIDIAN, host.clone(), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rng.range(0, 6))));
    for (let i = 0; i < 12; i++) ships.push({ alive: true, radius: rng.range(4, 10), hull: null, flight: { position: point(rng, 1500) } });
    const loose = () => ({ alive: rng.chance(0.9), radius: rng.range(4, 10), hull: null, flight: { position: point(rng, 450).add(host) } });
    const takes = ships.map(() => rng.chance(0.8)), before = [loose(), loose()], after = [loose(), loose()]; // round the host, as a turned wingman fights
    const foes = { before, ships, chunks: shotChunks(ships), takes, after };
    assert.ok(foes.chunks.every((c) => c.end - c.start <= CHUNK_MOST && ships.slice(c.start, c.end).every((s) => !s.hull)), 'chunks, no more than CHUNK_MOST');
    for (let k = 0; k < 60; k++) {
      const p0 = rng.chance(0.5) ? point(rng, 500).add(host) : point(rng, 1500), p1 = p0.clone().add(point(rng, rng.chance(0.2) ? 400 : 20));
      const pad = rng.range(0.3, 3), scale = rng.pick([0.9, 1]), stopAfter = rng.int(1, 3);
      const found = [];
      eachMet(foes, p0, p1, pad, scale, (ship, t) => found.push([ship, t]) >= stopAfter);
      const all = [...before, ...ships.filter((s, i) => takes[i]), ...after].filter((s) => s.alive)
        .map((s) => [s, shipHit(s, p0, p1, pad, scale)]).filter(([, t]) => t !== null).slice(0, stopAfter);
      assert.deepEqual(found, all);
    }
  }
});

test('a shot aimed at a ship, or just past its edge, meets what testing every ship finds, however long it is and however its foes are scaled', () => {
  const rng = createRng(13).fork('grazes');
  let met = 0, missed = 0;
  for (let round = 0; round < 60; round++) {
    const ships = Array.from({ length: 30 }, () => ({ alive: true, radius: rng.range(3, 18), hull: null, flight: { position: point(rng, 200) } }));
    const foes = { before: [], ships, chunks: shotChunks(ships), takes: ships.map(() => true), after: [] };
    for (let k = 0; k < 100; k++) {
      const pad = rng.range(0, 3), scale = rng.pick([0.9, 1, 1.6, 2.5]), aim = rng.pick(ships), reach = aim.radius * scale + pad;
      const along = point(rng, 1).normalize(), side = point(rng, 1).cross(along).normalize();
      // A shot whose nearest point to its ship is just within or just past reach of it, anywhere along it; or one that has not moved.
      const near = side.multiplyScalar(reach * rng.pick([0, 0.6, 0.98, 0.9999, 1.0001, 1.02])).add(aim.flight.position), long = rng.pick([0, 5, 40, 400]), t = rng.next();
      const p0 = near.clone().addScaledVector(along, -long * t), p1 = near.clone().addScaledVector(along, long * (1 - t));
      const found = [];
      eachMet(foes, p0, p1, pad, scale, (ship, at) => { found.push([ship, at]); });
      const all = ships.map((s) => [s, shipHit(s, p0, p1, pad, scale)]).filter(([, at]) => at !== null);
      assert.deepEqual(found, all);
      if (all.some(([s]) => s === aim)) met++;
      else missed++;
    }
  }
  assert.ok(met > 2000 && missed > 1000, `${met} met the ship they were aimed at, ${missed} passed it`);
});

test(`a hull's clusters (no more than ${CLUSTER_MOST} solids each) hold every solid once, and a path meets the hull where testing every solid finds`, () => {
  const rng = createRng(12).fork('clusters');
  for (const plan of [MERIDIAN, BASTION]) {
    const ship = hulled(plan, point(rng, 300), new Quaternion().setFromAxisAngle(point(rng, 1).normalize(), rng.range(0, 6)));
    const { leaves } = clustersOf(ship.hull);
    assert.ok(leaves.every((l) => l.solids.length <= CLUSTER_MOST && l.solids.every((s) => { const lo = l.min.clone(), hi = l.max.clone(); solidBounds(s, lo, hi); return lo.equals(l.min) && hi.equals(l.max); })), 'each held in its box');
    assert.ok(leaves.every((l) => l.at.length === l.solids.length && l.at.every((i) => l.solids.includes(ship.hull.solids[i]))), 'by their places in the hull');
    assert.deepEqual(leaves.flatMap((l) => l.at).sort((p, q) => p - q), ship.hull.solids.map((_, i) => i));
    assert.equal(leaves.reduce((n, l) => n + l.solids.length, 0), ship.hull.solids.length);
    const a = new Vector3(), b = new Vector3();
    for (let k = 0; k < 3000; k++) {
      const p0 = point(rng, 600).add(ship.flight.position), p1 = p0.clone().add(point(rng, rng.chance(0.5) ? 500 : 15)), pad = rng.range(0, 30);
      toLocal(ship, p0, a);
      toLocal(ship, p1, b);
      let every = null;
      for (const s of ship.hull.solids) {
        const t = solidEntry(s, a, b, pad);
        if (t !== null && (every === null || t < every)) every = t;
      }
      assert.equal(shipHit(ship, p0, p1, pad, 1), every);
    }
  }
});

test('a hull made again after its solids change (a door) is clustered afresh', () => {
  const ship = hulled(MERIDIAN);
  const before = clustersOf(ship.hull);
  const door = ship.hull.solids.pop();
  ship.hull.clusters = null; // as capitaldoors.js does
  assert.notEqual(clustersOf(ship.hull), before);
  assert.ok(clustersOf(ship.hull).leaves.every((l) => !l.solids.includes(door)));
});

test("a fighter's push off a capital's hull, by its clusters, is what feeling every solid gives, to the last bit", () => {
  const rng = createRng(13).fork('avoid');
  for (const plan of [MERIDIAN, BASTION]) {
    const cap = hulled(plan, point(rng, 200), new Quaternion().setFromAxisAngle(point(rng, 1).normalize(), rng.range(0, 6)));
    let felt = 0;
    for (let k = 0; k < 2000; k++) {
      const ship = { radius: rng.range(3, 12), flight: { position: point(rng, 650).add(cap.flight.position), velocity: point(rng, 200), quaternion: new Quaternion() } };
      const got = hullAvoidance(ship, cap, 2, 14, 300, new Vector3());
      const want = everySolid(ship, cap, 2, 14, 300, new Vector3());
      assert.deepEqual(got.toArray(), want.toArray());
      if (want.lengthSq() > 0) felt++;
    }
    assert.ok(felt > 100, `some paths felt the hull: ${felt}`);
  }
});

test("a hull's distance, and the solids by a path or a point, by its clusters, are what measuring every solid gives", () => {
  const rng = createRng(14).fork('gap');
  for (const plan of [MERIDIAN, BASTION]) {
    const ship = hulled(plan, point(rng, 200), new Quaternion().setFromAxisAngle(point(rng, 1).normalize(), rng.range(0, 6))), { solids } = ship.hull;
    let inside = 0, passed = 0;
    for (let k = 0; k < 3000; k++) {
      const p = point(rng, 450).add(ship.flight.position), at = toLocal(ship, p, new Vector3()), gaps = solids.map((s) => solidGap(s, at));
      const gap = hullGap(ship, p), reach = rng.range(2, 40);
      assert.equal(gap, Math.min(...gaps));
      for (const most of [reach, gap, gap + 1e-6]) assert.equal(hullGap(ship, p, most), gap < most ? gap : Infinity, 'asked with a most: the same where it is nearer than that');
      if (gap < 0) inside++;
      const to = toLocal(ship, p.clone().add(point(rng, 60)), new Vector3()), along = (end) => { const list = []; list.length = solidsAlong(ship.hull, at, end, reach, list); return list; }, by = along(to), here = along(at);
      for (const list of [by, here]) assert.ok(list.every((i, j) => j === 0 || i > list[j - 1]), "in the hull's order, each once");
      solids.forEach((s, i) => {
        if (gaps[i] <= reach) assert.ok(here.includes(i) && by.includes(i), 'one within reach is among them');
        if (solidEntry(s, at, to, reach) !== null) assert.ok(by.includes(i), 'and one the path comes within reach of');
      });
      passed += solids.length - here.length;
    }
    assert.ok(inside > 30, `some points in it: ${inside}`);
    assert.ok(passed > 3000 * solids.length * 0.5, 'most solids passed over');
  }
});

/** capital.js hullAvoidance as it was before its clusters: every solid felt at every point (its AVOID_MOST is 12). */
function everySolid(ship, cap, lookahead, margin, strength, out) {
  const pos = ship.flight.position, vel = ship.flight.velocity, speed = vel.length(), reach = ship.radius + margin;
  const end = vel.clone().multiplyScalar(lookahead).add(pos);
  if (shipHit(cap, pos, end, reach, 1) === null) return out;
  const dir = vel.clone().divideScalar(speed), gaps = Math.min(12 - 1, Math.ceil((speed * lookahead) / reach));
  const at = new Vector3(), local = new Vector3(), n = new Vector3(), sum = new Vector3();
  let pushed = 0, least = reach;
  for (let k = 0; k <= gaps; k++) {
    const t = k / gaps;
    at.copy(vel).multiplyScalar(t * lookahead).add(pos);
    if (!nearHull(cap, at, reach)) continue;
    toLocal(cap, at, local);
    for (const s of cap.hull.solids) {
      if (local.distanceTo(s.center) >= reach + s.extent) continue;
      const gap = solidOut(s, local, n);
      if (gap >= reach) continue;
      n.applyQuaternion(cap.flight.quaternion);
      n.addScaledVector(dir, -n.dot(dir));
      if (n.lengthSq() < 1e-6) n.set(0, 1, 0).applyQuaternion(ship.flight.quaternion);
      const push = (1.2 - t) * (1 - Math.max(gap, 0) / reach) * strength;
      sum.addScaledVector(n.normalize(), push);
      pushed += push;
      least = Math.min(least, gap);
    }
  }
  const lost = pushed - sum.length(); // against each other, on a path into the hull: along it instead
  if (least < 0 && lost > 0.3 * pushed) {
    n.set(0, 0, -1).applyQuaternion(cap.flight.quaternion);
    const way = n.dot(dir) < 0 ? -1 : 1;
    if (n.addScaledVector(dir, -n.dot(dir)).lengthSq() > 1e-6) sum.addScaledVector(n.normalize(), way * 3 * lost);
  }
  return out.add(sum);
}

