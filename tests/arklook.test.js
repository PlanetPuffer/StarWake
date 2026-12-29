// What the Hive-ark shows of its improvements (src/render/hivegrowth.js; the capital tab's design, §7): grown on it, in the
// ship's own draws, each part's in its own place and more with each level, clear of its bays' ways, its maw and every part
// that works, dark while their part is broken; and the ship as it was with none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { MAW_Z, MOUTH_Y } from '../src/gen/hivehull.js';
import { buildCapitalMesh, setDark } from '../src/render/capital.js';
import { growthOf } from '../src/render/hivegrowth.js';
import { inOneGo } from '../src/core/steps.js';
import { ARK_PARTS } from '../src/sim/capitalparts.js';
import { LEVELS_MOST } from '../src/sim/capitalstate.js';
import { solidGap } from '../src/sim/solids.js';
import { hullOf } from '../src/sim/boss.js';
import { depthOf } from '../src/sim/landing.js';
import { Vector3 } from 'three';

const PLAN = CAPITAL_PLANS.hiveark, ALL = Object.fromEntries(ARK_PARTS.map((id) => [id, LEVELS_MOST[id]]));
const grownNow = (levels, high) => inOneGo(growthOf(levels, high));
const pieces = (levels, high = true) => { const g = grownNow(levels, high); return [...g.grown, ...g.lights]; };
/** Each corner of `piece`. */
const corners = ({ piece: { attributes: { position: p } } }) => Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
const vertices = (mesh, name) => mesh.getObjectByName(name).geometry.attributes.position.count;
const draws = (mesh) => { let n = 0; mesh.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; };

test('each level grows something more, of its own part; none grows nothing', () => {
  for (const high of [true, false]) {
    assert.equal(pieces({}, high).length, 0);
    for (const id of ARK_PARTS) {
      for (let level = 1; level <= LEVELS_MOST[id]; level++) {
        const now = grownNow({ [id]: level }, high), was = grownNow({ [id]: level - 1 }, high);
        assert.ok(now.grown.length > was.grown.length && now.lights.length > was.lights.length, `${id} ${level}`);
        assert.ok([...now.grown, ...now.lights].every((p) => p.of === id));
      }
    }
  }
});

test('it stands clear of the ways out of the sacs, the way into the maw and every part that works, and makes the ship no longer', () => {
  const { min, max } = hullOf(PLAN);
  for (const p of pieces(ALL)) for (const [x, y, z] of corners(p)) {
    const at = `${p.of} at ${[x, y, z].map(Math.round)}`;
    assert.ok(z > min.z && z < max.z, `${at} is past the ship's ends`);
    for (const b of PLAN.bays) {
      const out = (x - b.center[0]) * b.open[0];
      assert.ok(out < -b.half[0] || out > b.half[0] + 80 || Math.abs(y - b.center[1]) > b.half[1] || Math.abs(z - b.center[2]) > b.half[2], `${at} is in the way of the sac at ${b.center}`);
    }
    assert.ok(z > MAW_Z + depthOf(PLAN.maw) || Math.hypot(x, y - MOUTH_Y) > 60, `${at} is in the way of the maw`);
    for (const m of PLAN.partMounts) assert.ok(Math.hypot(x - m.pos[0], y - m.pos[1], z - m.pos[2]) > 13, `${at} is on the ${m.kind} at ${m.pos}`);
  }
});

test('all of it is rooted: every piece begins at the hull or at another that does', () => {
  const { solids } = hullOf(PLAN), all = grownNow(ALL, false).grown.map((p) => corners(p)), near = (a, b, d) => a.some((v) => b.some((w) => Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) < d));
  const loose = all.filter((c) => !c.some((v) => solids.some((s) => solidGap(s, new Vector3(...v)) < 6))), held = all.filter((c) => !loose.includes(c));
  for (const c of loose) assert.ok(held.some((h) => near(c, h, 8)), `a piece at ${c[0].map(Math.round)} is joined to nothing`);
});

test('grown, it is as many draws as plain; ungrown, it is as it was; and it stays light to draw', () => {
  for (const [pd, most] of [[true, 1.25], [false, 1.5]]) for (const quality of ['high', 'low']) {
    const plain = buildCapitalMesh(PLAN, quality, pd), none = buildCapitalMesh(PLAN, quality, pd, { levels: {}, dark: [] }), all = buildCapitalMesh(PLAN, quality, pd, { levels: ALL, dark: [] });
    assert.equal(draws(all), draws(plain));
    const count = (mesh) => ['hull', 'growth', 'lights'].reduce((n, name) => n + vertices(mesh, name), 0);
    assert.deepEqual([count(none), count(all) > count(plain), count(all) < most * count(plain)], [count(plain), true, true], `${quality}: ${count(all)} against ${count(plain)}`);
    assert.equal(all.userData.flames.count, PLAN.engines.length, 'no engine more');
  }
});

test("a broken part's growth goes dark, no other's; whole again it is lit", () => {
  const lit = (mesh, of) => { const { array } = mesh.userData.lit.geometry.attributes.color; return mesh.userData.added.filter((a) => a.of === of).reduce((n, { start, own }) => n + array.slice(start, start + own.length).reduce((x, y) => x + y, 0), 0); };
  const mesh = buildCapitalMesh(PLAN, 'high', true, { levels: ALL, dark: ['sacs'] }), whole = buildCapitalMesh(PLAN, 'high', true, { levels: ALL, dark: [] });
  assert.ok(lit(mesh, 'sacs') < 0.1 * lit(whole, 'sacs'));
  for (const id of ['bladders', 'gut']) assert.equal(lit(mesh, id), lit(whole, id));
  setDark(mesh, []);
  assert.equal(lit(mesh, 'sacs'), lit(whole, 'sacs'));
});

test('what it grew is made a piece at a time, so the picture never waits for all of it', () => {
  const steps = growthOf(ALL, true);
  let n = 0;
  while (!steps.next().done) n++;
  assert.ok(n >= 25, `${n} steps`);
});
