// The station a defend has you hold: what is hit of each navy's is what is drawn of it, and its turrets stand on the drawn ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Triangle, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { GROUND, groundOf } from '../src/gen/shipkit/ground.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { planStation } from '../src/gen/shipplan.js';
import { hullOf } from '../src/sim/boss.js';
import { solidOut } from '../src/sim/solids.js';

const SIDES = ['compact', 'hegemony'], OUT = new Vector3();
/** `side`'s station as drawn, in its plan's units: a point for every patch of it about `fine` across, and the points of each of its moving parts. */
function drawn(side, plan, fine = 1.5) {
  const k = createKit({ fine: true }), id = groundOf(plan), unit = plan.radius / GROUND[id].reach;
  GROUND[id].draw(k);
  const { attributes: { position, part }, index } = k.finish(), moves = createMoves(k.parts), at = [], guns = new Map(), corner = [new Vector3(), new Vector3(), new Vector3()], tri = new Triangle();
  moves.set({ ...restState(), guns: Array.from({ length: GROUND[id].turrets }, () => ({ yaw: 0, pitch: 0, kick: 0 })) });
  const count = index ? index.count : position.count;
  for (let i = 0; i < count; i += 3) {
    const on = corner.map((c, j) => { const v = index ? index.getX(i + j) : i + j; moves.carry(c.fromBufferAttribute(position, v), part.getX(v)).multiplyScalar(unit); return part.getX(v); });
    if (on[0] >= 0) { if (!guns.has(on[0])) guns.set(on[0], []); guns.get(on[0]).push(...corner.map((c) => c.clone())); continue; }
    tri.set(...corner);
    const n = Math.ceil(Math.max(corner[0].distanceTo(corner[1]), corner[1].distanceTo(corner[2]), corner[2].distanceTo(corner[0])) / fine);
    for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) at.push(corner[0].clone().multiplyScalar(a / n).addScaledVector(corner[1], b / n).addScaledVector(corner[2], (n - a - b) / n));
  }
  return { at, guns: [...guns.values()] };
}
const gapOf = (hull, p) => Math.min(...hull.solids.map((s) => solidOut(s, p, OUT)));

for (const side of SIDES) {
  const plan = planStation(createRng(3), side), hull = hullOf(plan), { at, guns } = drawn(side, plan);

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
