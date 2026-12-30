// Where the rogues are at work in their space (src/gen/roguework.js), over many seeds: every gang has its place, and every place and way is clear.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ARENA_RADIUS, ROGUE_SPACE, planSector } from '../src/gen/scene.js';
import { DRAWN_RADIUS, tankerSolids } from '../src/gen/shipkit/freighters.js';
import { CUTTERS, HAULER, RING, SPOTS, alongWay, createRing, haulerRoom, heldBy } from '../src/gen/roguework.js';
import { NEAR, cutterAt } from '../src/sim/roguegangs.js';

const layouts = Array.from({ length: 100 }, (_, seed) => planSector(seed, ROGUE_SPACE).litter);
const solidsOf = ({ ships, work }) => [...ships.flatMap((s) => [...s.pieces.flatMap((p) => p.spheres), ...s.scrap]), ...work.crane.spheres].map((s) => ({ pos: new Vector3(...s.pos), radius: s.radius }));
const gapAt = (p, solids) => solids.reduce((n, s) => Math.min(n, s.pos.distanceTo(p) - s.radius), Infinity);

test('four gangs of cutters, each at a ship of its own, a crane with its hauler, carriers and a ring under tow, in every layout', () => {
  for (const { work, ships } of layouts) {
    assert.deepEqual(work.cutters.map((g) => g.places.length), [...CUTTERS]);
    assert.equal(new Set(work.cutters.map((g) => g.ship)).size, CUTTERS.length);
    for (const g of work.cutters) for (const spots of g.places) assert.ok(spots.length >= 2 && spots.length <= SPOTS, 'a cutter goes from place to place');
    assert.ok(work.carriers.length >= 2 && work.carriers.length <= 3);
    assert.equal(heldBy({ ships, work }).length, work.carriers.length + 1);
    assert.ok(work.lamps.length >= 8);
  }
});

test('nobody at work is ever in a wreck, nor on the way of another', () => {
  const at = new Vector3(), out = { pos: new Vector3(), cut: new Vector3(), burns: false };
  for (const litter of layouts.slice(0, 40)) {
    const { work } = litter, solids = solidsOf(litter);
    for (const { places } of work.cutters) for (const p of places) for (let t = 0; t < 90; t += 1.5) {
      cutterAt({ places: p, off: 0 }, t, out);
      assert.ok(gapAt(out.pos, solids) > 4.5, 'a cutter');
      const beam = out.pos.distanceTo(out.cut);
      assert.ok(beam > 20 && beam < 70, `its beam is ${beam.toFixed(0)} long`);
      if (out.burns) assert.ok(gapAt(out.cut, solids) < 12, 'and on the wreck');
    }
    for (const way of work.carriers) for (let i = 0; i <= 60; i++) assert.ok(gapAt(alongWay(way, i / 60, at), solids) > 5, 'a carrier');
    const from = new Vector3(...work.hauler.at), to = new Vector3(...work.hauler.out);
    const room = haulerRoom(from, to.clone().sub(from)), run = to.clone().sub(from);
    for (let i = 0; i <= 80; i++) for (const s of room) assert.ok(gapAt(at.copy(s.pos).addScaledVector(run, i / 80), solids) > s.radius, 'the hauler, all its way out');
    assert.ok(to.length() < ARENA_RADIUS);
  }
});

test('the ring the tugs haul has its way clear from end to end, their own ahead of it, and moves whole', () => {
  for (const litter of layouts.slice(0, 40)) {
    const { tow } = litter.work, solids = solidsOf(litter), at = new Vector3(), from = new Vector3(...tow.from), to = new Vector3(...tow.to), long = from.distanceTo(to);
    assert.ok(long >= 700, `${long}`);
    for (let d = 0; d <= long; d += 15) assert.ok(gapAt(at.copy(from).lerp(to, d / long), solids) > tow.reach, 'the ring');
    assert.ok(gapAt(at.copy(to).addScaledVector(to.clone().sub(from).normalize(), RING.ahead), solids) > 30, 'and its tugs');
    assert.ok(Math.max(from.length(), to.length()) + tow.reach < ARENA_RADIUS);
    const dir = to.clone().sub(from).normalize();
    for (at.copy(to).addScaledVector(dir, RING.ahead); at.length() < ARENA_RADIUS; at.addScaledVector(dir, 12)) assert.ok(gapAt(at, solids) > RING.beside + 5, 'and their way on, once it is laid');
  }
  const ring = createRing(layouts[0].work.tow), was = ring.spheres.map((s) => s.pos.clone());
  ring.move(3, 4, 5);
  assert.deepEqual(ring.pos.toArray(), [3, 4, 5]);
  ring.spheres.forEach((s, i) => assert.ok(s.pos.distanceTo(was[i].add(new Vector3(3, 4, 5))) < 1e-9 && s.pos.distanceTo(ring.pos) + s.radius <= ring.reach + 1e-6));
});

test('nobody works where you come in: you have to fly to a gang before it minds you', () => {
  const at = new Vector3(), out = { pos: new Vector3(), cut: new Vector3(), burns: false }, off = (p) => p.length();
  for (const { work } of layouts) {
    let least = off(at.fromArray(work.hauler.at)) - HAULER.radius;
    for (const { places } of work.cutters) for (const p of places) for (let t = 0; t < 60; t += 3) { cutterAt({ places: p, off: 0 }, t, out); least = Math.min(least, off(out.pos)); }
    for (const way of work.carriers) for (let i = 0; i <= 40; i++) least = Math.min(least, off(alongWay(way, i / 40, at)));
    for (let i = 0; i <= 40; i++) least = Math.min(least, off(at.fromArray(work.tow.from).lerp(new Vector3(...work.tow.to), i / 40)) - work.tow.reach);
    assert.ok(least > 1.3 * NEAR, `${least.toFixed(0)}`);
  }
});

test('the hauler\'s hull, as it is hit, lies within the room left for it', () => {
  const at = new Vector3(), room = haulerRoom(new Vector3(), new Vector3(0, 0, -1));
  for (const { center, half } of tankerSolids(HAULER.radius / DRAWN_RADIUS)) for (let n = 0; n < 8; n++) {
    at.set(...center.map((v, i) => v + (n & (1 << i) ? half[i] : -half[i])));
    assert.ok(gapAt(at, room) <= 0, at.toArray().map((v) => v.toFixed(0)).join());
  }
});
