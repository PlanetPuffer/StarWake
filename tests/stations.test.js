// The station a defend has you hold: what is hit of each navy's is what is drawn of it, and its turrets stand on the drawn ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ray, Triangle, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { GROUND, groundOf } from '../src/gen/shipkit/ground.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { planStation } from '../src/gen/shipplan.js';
import { hullOf } from '../src/sim/boss.js';
import { solidEntry, solidOut } from '../src/sim/solids.js';

const SIDES = ['compact', 'hegemony'], OUT = new Vector3();
/** `side`'s station as drawn, in its plan's units: a point for every patch of it about `fine` across, and the points of each of its moving parts. */
function drawn(side, plan, fine = 1.5) {
  const k = createKit({ fine: true }), id = groundOf(plan), unit = plan.radius / GROUND[id].reach;
  GROUND[id].draw(k);
  const { attributes: { position, part }, index } = k.finish(), moves = createMoves(k.parts), at = [], guns = new Map(), faces = [], corner = [new Vector3(), new Vector3(), new Vector3()], tri = new Triangle();
  moves.set({ ...restState(), guns: Array.from({ length: GROUND[id].turrets }, () => ({ yaw: 0, pitch: 0, kick: 0 })) });
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const on = corner.map((c, j) => { const v = index ? index.getX(i + j) : i + j; moves.carry(c.fromBufferAttribute(position, v), part.getX(v)).multiplyScalar(unit); return part.getX(v); });
    if (on[0] >= 0) { if (!guns.has(on[0])) guns.set(on[0], []); guns.get(on[0]).push(...corner.map((c) => c.clone())); continue; }
    tri.set(...corner);
    faces.push(corner.map((c) => c.clone()));
    const n = Math.ceil(Math.max(corner[0].distanceTo(corner[1]), corner[1].distanceTo(corner[2]), corner[2].distanceTo(corner[0])) / fine);
    for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) at.push(corner[0].clone().multiplyScalar(a / n).addScaledVector(corner[1], b / n).addScaledVector(corner[2], (n - a - b) / n));
  }
  return { at, faces, guns: [...guns.values()] };
}
const gapOf = (hull, p) => Math.min(...hull.solids.map((s) => solidOut(s, p, OUT)));
/** How far along `a` to `b` the first of the drawing and of the solids is met; the whole length where neither is. */
function firsts(hull, faces, a, b) {
  const long = a.distanceTo(b), ray = new Ray(a, b.clone().sub(a).normalize());
  const seen = faces.reduce((least, f) => (ray.intersectTriangle(...f, false, OUT) ? Math.min(least, OUT.distanceTo(a)) : least), long);
  return [seen, long * Math.min(1, ...hull.solids.map((s) => solidEntry(s, a, b, 0) ?? 1))];
}
/** The ways in, by navy, as [turn, out from, out to, across, up] in the drawing's units. */
const WAYS = {
  compact: [0.25, 0.75].flatMap((t) => [-1.2, -0.6, 0, 0.6, 1.2].flatMap((x) => [-0.45, 0.1, 0.6].map((y) => [t, 10.8, 6, x, y]))), // into each hangar, over the boat on its floor
  hegemony: [0, 0.5].flatMap((t) => [-1.2, 0, 1.2].flatMap((x) => [0, 0.8, 1.6].map((y) => [t, 4.5, -4.5, x, y]))), // through the gate, from each end
};
const BIGGEST = 4.5 * 0.8; // the Starwake's collide radius, the largest a player flies

for (const side of SIDES) {
  const plan = planStation(createRng(3), side), hull = hullOf(plan), { at, faces, guns } = drawn(side, plan), unit = plan.radius / GROUND[groundOf(plan)].reach;
  const place = (t, out, x, y) => new Vector3(Math.sin(t * 2 * Math.PI) * out + Math.cos(t * 2 * Math.PI) * x, y, -Math.cos(t * 2 * Math.PI) * out + Math.sin(t * 2 * Math.PI) * x).multiplyScalar(unit);

  test(`${side}: a ship and a shot go in as far as the eye says`, () => {
    for (const [t, from, to, x, y] of WAYS[side]) {
      const [seen, met] = firsts(hull, faces, place(t, from, x, y), place(t, to, x, y));
      assert.ok(Math.abs(seen - met) < 1.5, `turn ${t}, ${x} across, ${y} up: drawn ${seen.toFixed(1)} in, solid ${met.toFixed(1)}`);
    }
  });

  test(`${side}: each thin post stands where the drawn one does`, () => {
    const verts = faces.flat();
    for (const s of hull.solids.filter((o) => o.type === 'cylinder' && o.outer < 0.4 * unit)) {
      const near = verts.filter((v) => Math.hypot(v.x - s.center.x, v.z - s.center.z) < 0.8 * unit && v.y > s.center.y && v.y < s.center.y + s.half + 0.3 * unit);
      const top = Math.max(...near.map((v) => v.y)), head = near.filter((v) => v.y > top - 0.05 * unit);
      const mid = (k) => (Math.min(...head.map((v) => v[k])) + Math.max(...head.map((v) => v[k]))) / 2;
      const off = Math.hypot(mid('x') - s.center.x, mid('z') - s.center.z);
      assert.ok(off < 0.5, `post at ${s.center.toArray().map((n) => n.toFixed(1))}: ${off.toFixed(1)} off the drawn one`);
    }
  });

  test(`${side}: what is drawn is what is hit: nothing drawn stands more than a thin post's width clear of it, and little of it is empty`, () => {
    const far = at.map((p) => [gapOf(hull, p), p]).sort((a, b) => b[0] - a[0]), bare = far.filter(([d]) => d > 1.6);
    assert.ok(bare.length < far.length * 0.02, `${bare.length} of ${far.length} points uncovered`);
    assert.ok(far[0][0] < 3, `a part ${far[0][0].toFixed(1)} clear of its solids at ${far[0][1].toArray().map(Math.round)}`);
  });

  test(`${side}: no solid stands out in clear space: its ends and faces are on something drawn, or within another`, () => {
    const all = [...at, ...guns.flat()];
    hull.solids.forEach((s) => {
      const [x, y, z] = s.type === 'box' ? s.half.toArray() : [s.outer, s.outer, s.half];
      for (const c of [[x, 0, 0], [-x, 0, 0], [0, y, 0], [0, -y, 0], [0, 0, z], [0, 0, -z]]) {
        const v = new Vector3(...c);
        if (s.turn) v.applyQuaternion(s.turn);
        v.add(s.center);
        if (hull.solids.some((o) => o !== s && solidOut(o, v, OUT) < 0.1)) continue;
        const near = Math.sqrt(all.reduce((least, q) => Math.min(least, q.distanceToSquared(v)), Infinity));
        assert.ok(near < 4.5, `${s.type} at ${s.center.toArray().map((n) => n.toFixed(1))}: its face at ${v.toArray().map((n) => n.toFixed(1))} is ${near.toFixed(1)} off anything drawn`);
      }
    });
  });

  test(`${side}: each light turret fires from a drawn one, one for one, and they face every way round`, () => {
    assert.equal(plan.mounts.length, guns.length);
    assert.equal(plan.mounts.length, side === 'compact' ? 6 : 8);
    plan.mounts.forEach(({ pos, up }, i) => {
      const from = new Vector3(...pos), near = Math.min(...guns[i].map((p) => p.distanceTo(from)));
      assert.ok(near < 2, `turret ${i} is ${near.toFixed(1)} off the drawn one`);
      assert.ok(from.x * up[0] + from.z * up[2] > 0 && Math.abs(up[1]) > 0.8, 'out, and up or down');
    });
    assert.equal(new Set(plan.mounts.map(({ up }) => Math.sign(up[1]))).size, 2, 'over and under');
    for (let t = 0; t < 360; t += 15) assert.ok(plan.mounts.some(({ up }) => up[0] * Math.sin(t / 57.3) + up[2] * Math.cos(t / 57.3) > 0.33), `none faces ${t} degrees`);
  });

  test(`${side}: one design, whatever its seed, as large as a station is`, () => {
    for (const seed of [1, 2, 9]) {
      const other = planStation(createRng(seed), side), s = other.radius / plan.radius;
      assert.ok(other.radius >= 44 && other.radius <= 48);
      other.mounts.forEach((m, i) => m.pos.forEach((v, c) => assert.ok(Math.abs(v - plan.mounts[i].pos[c] * s) < 1e-6)));
    }
  });
}

test('compact: the largest player ship flies as far into a hangar as there is to see, and out again, touching nothing', () => {
  const plan = planStation(createRng(3), 'compact'), hull = hullOf(plan), unit = plan.radius / GROUND[groundOf(plan)].reach;
  const room = BIGGEST * (plan.radius / 44); // (a smaller station of the run is tighter by this)
  for (const t of [0.25, 0.75]) for (let out = 7.9 + room / unit + 0.05; out < 11; out += 0.1) { // from the spoke's end, which stands out of its back
    const p = new Vector3(Math.sin(t * 2 * Math.PI) * out, 0, -Math.cos(t * 2 * Math.PI) * out).multiplyScalar(unit);
    assert.ok(gapOf(hull, p) >= room, `turn ${t}, ${out.toFixed(1)} out: ${gapOf(hull, p).toFixed(1)} clear, wants ${room.toFixed(1)}`);
  }
});
