// The simple solids a compound hull is made of (see src/sim/solids.js): boxes, cylinders and rings, each in its
// host's frame, with a distance, a way out and a segment's entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { BASTION } from '../src/gen/capitalplan.js';
import { boundsEntry, makeSolid, solidBounds, solidEntry, solidGap, solidOut } from '../src/sim/solids.js';

const v = (x, y, z) => new Vector3(x, y, z);
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} is not ${b}`);
const nearVec = (a, b, eps = 1e-9) => assert.ok(a.distanceTo(b) <= eps, `${a.toArray()} is not ${b.toArray()}`);

test('a box: its distance outside and in, the way out through its nearest face, a segment entering it', () => {
  const box = makeSolid({ type: 'box', center: [10, 0, 0], half: [2, 3, 4] });
  near(solidGap(box, v(15, 0, 0)), 3);
  near(solidGap(box, v(10, 0, 0)), -2); // nearest face: x
  near(solidGap(box, v(15, 7, 0)), 5); // past a corner edge: hypot(3, 4)
  const n = new Vector3();
  near(solidOut(box, v(10, 2.5, 0), n), -0.5);
  nearVec(n, v(0, 1, 0));
  solidOut(box, v(20, 0, 0), n);
  nearVec(n, v(1, 0, 0));
  near(solidEntry(box, v(0, 0, 0), v(20, 0, 0), 0), 0.4);
  near(solidEntry(box, v(0, 0, 0), v(20, 0, 0), 1), 0.35); // grown by the pad
  assert.equal(solidEntry(box, v(0, 10, 0), v(20, 10, 0), 1), null);
});

test('a turned box is tested in its own frame', () => {
  const turn = new Quaternion().setFromAxisAngle(v(0, 1, 0), Math.PI / 2); // its x along the host's -z
  const box = makeSolid({ type: 'box', center: [0, 0, 0], half: [10, 1, 1], turn });
  assert.ok(solidGap(box, v(0, 0, 9)) < 0);
  assert.ok(solidGap(box, v(9, 0, 0)) > 0);
  const n = new Vector3();
  solidOut(box, v(3, 0, 0), n);
  nearVec(n, v(1, 0, 0));
});

test('a cylinder lies along its z: inside, outside round it and past its caps', () => {
  const c = makeSolid({ type: 'cylinder', center: [0, 0, 0], radius: 5, half: 10 });
  near(solidGap(c, v(8, 0, 0)), 3);
  near(solidGap(c, v(0, 0, 12)), 2);
  near(solidGap(c, v(0, 0, 0)), -5); // round it, not along: its axis is no face
  const n = new Vector3();
  solidOut(c, v(0, 1, 0), n);
  nearVec(n, v(0, 1, 0));
  solidOut(c, v(0, 0, 9.5), n);
  nearVec(n, v(0, 0, 1));
  near(solidEntry(c, v(-10, 0, 0), v(10, 0, 0), 0), 0.25);
  near(solidEntry(c, v(0, 0, -20), v(0, 0, 0), 0), 0.5); // through its cap
  assert.equal(solidEntry(c, v(-10, 6, 0), v(10, 6, 0), 0), null);
});

test('a ring: its hole is open, its inner face points to its axis, a segment through the hole misses', () => {
  const r = makeSolid({ type: 'ring', center: [0, 0, 0], inner: 90, outer: 110, half: 10 });
  assert.ok(solidGap(r, v(0, 0, 0)) > 80, 'the hole is clear');
  near(solidGap(r, v(0, 50, 0)), 40);
  near(solidGap(r, v(0, 105, 0)), -5);
  const n = new Vector3();
  solidOut(r, v(0, 92, 0), n);
  nearVec(n, v(0, -1, 0)); // out through its inner face, toward the axis
  solidOut(r, v(0, 108, 0), n);
  nearVec(n, v(0, 1, 0));
  solidOut(r, v(0, 100, 9), n);
  nearVec(n, v(0, 0, 1));
  assert.equal(solidEntry(r, v(0, 0, -50), v(0, 0, 50), 2), null, 'down its axis, through the hole');
  assert.equal(solidEntry(r, v(0, 50, -50), v(0, 50, 50), 2), null, 'through the hole, off its axis');
  near(solidEntry(r, v(0, 100, -50), v(0, 100, 50), 0), 0.4); // into its wall
  near(solidEntry(r, v(0, 0, 0), v(0, 200, 0), 0), 0.45); // from the hole out through its inner face
  near(solidEntry(r, v(0, 95, 0), v(0, 200, 0), 0), 0); // starting inside
});

test('a turned ring stands across its host', () => {
  const turn = new Quaternion().setFromUnitVectors(v(0, 0, 1), v(1, 0, 0)); // its axis along x
  const r = makeSolid({ type: 'ring', center: [5, 0, 0], inner: 4, outer: 6, half: 1, turn });
  assert.ok(solidGap(r, v(5, 5, 0)) < 0);
  assert.ok(solidGap(r, v(5, 0, 0)) > 0);
  assert.equal(solidEntry(r, v(-5, 0, 0), v(15, 0, 0), 0), null, 'along its axis, through the hole');
});

test('bounds hold every solid, turned or not, and a segment clear of them misses them', () => {
  const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
  const turn = new Quaternion().setFromAxisAngle(v(0, 0, 1), Math.PI / 4);
  solidBounds(makeSolid({ type: 'box', center: [0, 0, 0], half: [10, 1, 1], turn }), min, max);
  solidBounds(makeSolid({ type: 'ring', center: [0, 0, 100], inner: 20, outer: 30, half: 5 }), min, max);
  near(max.z, 105);
  near(max.y, 30);
  assert.ok(max.x >= 10 * Math.SQRT1_2);
  assert.equal(boundsEntry(min, max, v(-100, 40, 0), v(100, 40, 0), 5), false);
  assert.equal(boundsEntry(min, max, v(-100, 40, 0), v(100, 40, 0), 15), true);
  assert.equal(boundsEntry(min, max, v(0, 0, -50), v(0, 0, -20), 0), false);
  assert.equal(boundsEntry(min, max, v(0, 0, -50), v(0, 0, 0), 0), true);
});

test("a hull's bounding box lets through every hit its turned boxes, grown by the pad, take (as before it had one)", async () => {
  const { hullOf, shipHit } = await import('../src/sim/boss.js');
  const ship = { hull: hullOf({ boxes: [[0, 0, 0, 10, 0.1, 1, Math.PI / 4]] }), radius: 10, flight: { position: v(0, 0, 0), quaternion: new Quaternion() } };
  const a = v(8.8, 5, -6.5), b = v(8.8, -5, -6.5); // past its unpadded bounds by more than the pad, inside its reach
  const t = solidEntry(ship.hull.solids[0], a, b, 1);
  assert.notEqual(t, null, 'its corner, grown by the pad along its own axes, reaches here');
  near(shipHit(ship, a, b, 1, 1), t);
});

test("a hull's reach and its solids' extents pass on every hit their corners, grown by the pad along all three axes, take", async () => {
  const { hullOf, shipHit } = await import('../src/sim/boss.js');
  const ship = { hull: hullOf({ boxes: [[0, 0, 0, 1, 1, 1]] }), radius: 2, flight: { position: v(0, 0, 0), quaternion: new Quaternion() } };
  const a = v(5.5, 5.5, -20), b = v(5.5, 5.5, 20); // past the cube's extent (its hull's reach) and the pad, inside its grown corner
  const t = solidEntry(ship.hull.solids[0], a, b, 5);
  assert.notEqual(t, null, 'its corner, grown by the pad along its own axes, reaches here');
  near(shipHit(ship, a, b, 5, 1), t);
});

test('a solid carries its extent, and no point is nearer to it than its distance from the centre less that extent', async () => {
  const { solidExtent } = await import('../src/sim/solids.js');
  const turn = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.7);
  for (const s of [
    makeSolid({ type: 'box', center: [3, 1, -2], half: [10, 2, 4], turn }),
    makeSolid({ type: 'cylinder', center: [0, 5, 0], radius: 6, half: 9 }),
    makeSolid({ type: 'ring', center: [0, 0, 40], inner: 20, outer: 30, half: 5, turn }),
  ]) {
    assert.equal(s.extent, solidExtent(s));
    for (let i = 0; i < 200; i++) {
      const p = new Vector3(Math.sin(i * 1.3) * 60, Math.cos(i * 0.7) * 60, Math.sin(i * 2.1) * 60);
      assert.ok(solidGap(s, p) >= p.distanceTo(s.center) - s.extent - 1e-9);
    }
  }
});

test('a hull, a block of flat faces: its distance off a face, an edge and a corner and in it, the way out, a segment entering it, its bounds', () => {
  // A wedge along z: its floor at y 0, 6 wide, its two slopes meeting 4 up.
  const n = 5, planes = [[0, -1, 0, 0], [4 / n, 3 / n, 0, 12 / n], [-4 / n, 3 / n, 0, 12 / n], [0, 0, 1, 10], [0, 0, -1, 10]];
  const corners = [10, -10].flatMap((z) => [[3, 0, z], [-3, 0, z], [0, 4, z]]), wedge = makeSolid({ type: 'hull', center: [100, 0, 0], planes, corners });
  near(wedge.extent, Math.hypot(4, 10));
  near(solidGap(wedge, v(100, -7, 2)), 7); // under its floor
  near(solidGap(wedge, v(100, 9, 0)), 5); // over its ridge: from the edge, not the 3 it is out of a slope
  near(solidGap(wedge, v(106, -4, 13)), Math.hypot(3, 4, 3)); // off a corner
  near(solidGap(wedge, v(100, 1, 0)), -1); // in it, its floor the nearest
  const out = new Vector3();
  near(solidOut(wedge, v(100, 0.5, 0), out), -0.5);
  nearVec(out, v(0, -1, 0));
  near(solidEntry(wedge, v(100, -10, 0), v(100, 10, 0), 0), 0.5);
  near(solidEntry(wedge, v(100, -10, 0), v(100, 10, 0), 1), 0.45);
  assert.equal(solidEntry(wedge, v(90, 4.5, 0), v(110, 4.5, 0), 0), null, 'over its ridge');
  const min = v(1, 1, 1).multiplyScalar(Infinity), max = min.clone().negate();
  solidBounds(wedge, min, max);
  nearVec(min, v(97, 0, -10));
  nearVec(max, v(103, 4, 10));
});

test('a sloped block a point is known to be too far from is told so, and is otherwise measured the same', () => {
  const rng = createRng(5).fork('blocks'), p = new Vector3(), n = new Vector3(), m = new Vector3();
  let skipped = 0;
  for (const spec of BASTION.solids.filter((s) => s.type === 'hull').slice(0, 40)) {
    const s = makeSolid(spec);
    for (let i = 0; i < 200; i++) {
      p.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(2 * s.extent).add(s.center);
      const gap = solidOut(s, p, n), most = rng.range(1, 60), near = solidOut(s, p, m.set(0, 0, 0), most);
      if (near === Infinity) { skipped++; assert.ok(gap >= most - 1e-9 && m.length() === 0, `${gap} off, ${most} asked`); } else assert.ok(Math.abs(near - gap) < 1e-9 && m.distanceTo(n) < 1e-9);
    }
  }
  assert.ok(skipped > 100, `${skipped} left unmeasured`);
});

test('the way out of a sloped block at a point outside it is straight away from the nearest of it, off its edges and corners too', () => {
  const rng = createRng(6).fork('ways'), p = new Vector3(), n = new Vector3();
  let off = 0;
  for (const spec of BASTION.solids.filter((s) => s.type === 'hull')) {
    const s = makeSolid(spec);
    for (let i = 0; i < 60; i++) {
      p.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).multiplyScalar(1.2 * s.extent).add(s.center);
      const gap = solidOut(s, p, n);
      if (gap <= 0) continue;
      off++;
      const on = solidGap(s, p.addScaledVector(n, -gap));
      assert.ok(Math.abs(on) < 1e-4, `${gap.toFixed(2)} back along the way out it is ${on.toFixed(3)} off`);
    }
  }
  assert.ok(off > 1000, `${off} outside`);
});
