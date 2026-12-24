// What a navy's capital shows of its improvements (src/render/capitallook.js; the capital tab's design, §9): pieces of its
// own meshes, so no draw is added, clear of the way in and out of its bays and of its rings; dark while their part is
// broken; and your own capital alone has them, in a battle and in a squadron sector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, setDark } from '../src/render/capital.js';
import { barrelCode } from '../src/render/batteries.js';
import { lookOf } from '../src/render/capitallook.js';
import { hullOf } from '../src/sim/boss.js';
import { LEVELS_MOST } from '../src/sim/capitalstate.js';
import { squadron, battle } from './baykit.js';
import { capitalsOf } from './battlekit.js';

const NAVY = ['meridian', 'bastion'], SOLD = ['bays', 'defences', 'engines', 'decks'], ALL = { bays: 2, defences: 2, engines: 2, decks: 2 };
const half = (p) => (p.radius ? [p.radius, p.radius, p.half] : p.half);
/** Each box's (or round piece's) two corners. */
const spans = (p) => half(p).map((h, i) => [p.at[i] - h, p.at[i] + h]);
const meets = (a, b) => a.every(([lo, hi], i) => lo < b[i][1] && hi > b[i][0]);
const vertices = (mesh, name) => mesh.getObjectByName(name).geometry.attributes.position.count;
const mainsOf = (plan) => plan.mounts.filter((m) => m.kind === 'main');
const draws = (mesh) => { let n = 0; mesh.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; };

test('every improvement sold shows, each level something more, and none sold shows nothing', () => {
  for (const design of NAVY) {
    const count = (levels) => { const l = lookOf(design, levels); return l.hull.length + l.lit.length; };
    assert.equal(count({}), 0);
    for (const id of SOLD) {
      assert.equal(LEVELS_MOST[id], 2);
      assert.ok(count({ [id]: 1 }) > 0 && count({ [id]: 2 }) > count({ [id]: 1 }), `${design}: ${id}`);
      for (const list of Object.values(lookOf(design, { [id]: 2 }))) assert.ok(list.every((p) => p.of === id));
    }
  }
  assert.equal(lookOf('hiveark', ALL).hull.length, 0);
});

test('the way in and out of every bay is clear, 80 out from its mouth and as wide as its opening', () => {
  for (const design of NAVY) {
    const { hull, lit } = lookOf(design, ALL);
    for (const b of CAPITAL_PLANS[design].bays) {
      const s = b.open[0], mouth = b.center[0] + s * b.half[0];
      const way = [[Math.min(mouth, mouth + 80 * s), Math.max(mouth, mouth + 80 * s)], [b.center[1] - b.half[1], b.center[1] + b.half[1]], [b.center[2] - b.half[2], b.center[2] + b.half[2]]];
      for (const p of [...hull, ...lit]) assert.ok(!meets(spans(p), way), `${design}: ${p.of} at ${p.at} is in the way of the bay at ${b.center}`);
    }
  }
});

test('they are no part of a ring, stand clear of every gun but the barrels on it, and make the ship no longer', () => {
  for (const design of NAVY) {
    const plan = CAPITAL_PLANS[design], { hull, lit } = lookOf(design, ALL), { min, max } = hullOf(plan);
    for (const p of [...hull, ...lit]) {
      const [x, y, z] = spans(p);
      if (p.gun === undefined) for (const r of plan.rings) assert.ok(z[0] > r.z + 20 || z[1] < r.z - 20, `${design}: ${p.of} at ${p.at} goes with the ring at ${r.z}`);
      assert.ok(z[0] > min.z && z[1] < max.z);
      for (const m of plan.mounts) {
        if (p.gun !== undefined && m === mainsOf(plan)[p.gun]) continue;
        const reach = m.pos.map((v, i) => { const e = m.size * (1 - Math.abs(m.up[i])); const o = 1.5 * m.size * m.up[i]; return [v - e + Math.min(0, o), v + e + Math.max(0, o)]; });
        assert.ok(!meets([x, y, z], reach), `${design}: ${p.of} at ${p.at} is in the gun ${m.kind} at ${m.pos}`);
      }
    }
  }
});

test('improved, a ship is as many draws as plain, and plain it is as it was', () => {
  for (const design of NAVY) for (const quality of ['high', 'low']) {
    const plan = CAPITAL_PLANS[design], plain = buildCapitalMesh(plan, quality, false), none = buildCapitalMesh(plan, quality, false, { levels: {}, dark: [] }), all = buildCapitalMesh(plan, quality, false, { levels: ALL, dark: [] });
    assert.equal(draws(all), draws(plain));
    for (const name of ['hull', 'lights']) assert.ok(vertices(none, name) === vertices(plain, name) && vertices(all, name) > vertices(plain, name), `${design} ${name}`);
    assert.ok(vertices(all, 'hull') < 1.4 * vertices(plain, 'hull'), `${design} at ${quality}: ${vertices(all, 'hull')} against ${vertices(plain, 'hull')}`);
    assert.equal(all.userData.flames.count, plan.engines.length, 'no engine more');
  }
});

test('with its defences improved twice every main gun has one barrel more, no longer than its own, that turns and runs back with them', () => {
  for (const design of NAVY) {
    const plan = CAPITAL_PLANS[design], mains = mainsOf(plan), { hull, lit } = lookOf(design, { defences: 2 }), codes = (mesh) => {
      const n = new Map();
      for (const c of mesh.getObjectByName('hull').geometry.attributes.aGun.array) n.set(c, (n.get(c) ?? 0) + 1);
      return n;
    };
    assert.ok(lit.every((p) => p.gun === undefined), 'the lights do not turn');
    const [once, twice] = [1, 2].map((n) => codes(buildCapitalMesh(plan, 'high', false, { levels: { defences: n }, dark: [] })));
    mains.forEach((m, i) => {
      const own = plan.solids.find((s) => s.part === 'barrels' && s.mount === m.name), added = hull.filter((p) => p.gun === i);
      assert.ok(added.length > 0 && twice.get(barrelCode(i)) > once.get(barrelCode(i)), `${design}: ${m.name}`);
      for (const p of added) {
        const [x, y, z] = spans(p);
        assert.ok(z[0] >= own.center[2] - own.half[2] && Math.max(...x.map((v) => Math.abs(v - m.pos[0]))) <= own.half[0], 'inside what its own swing through');
        assert.ok(m.up[1] > 0 ? y[0] > m.pos[1] : y[1] < m.pos[1], 'out from the hull');
      }
    });
    assert.equal(twice.get(0), once.get(0), 'nothing more on the hull itself');
  }
});

/** How bright `mesh`'s improvements of `of` are lit, all told. */
function lit(mesh, of) {
  const { array } = mesh.getObjectByName('lights').geometry.attributes.color;
  return mesh.userData.added.filter((a) => a.of === of).reduce((n, { start, own }) => n + array.slice(start, start + own.length).reduce((x, y) => x + y, 0), 0);
}

test("a broken part's improvements go dark, no other's; whole again they are lit", () => {
  for (const design of NAVY) {
    const plan = CAPITAL_PLANS[design], mesh = buildCapitalMesh(plan, 'high', false, { levels: ALL, dark: ['engines', 'bays'] });
    const whole = buildCapitalMesh(plan, 'high', false, { levels: ALL, dark: [] });
    for (const id of ['engines', 'bays']) assert.ok(lit(mesh, id) < 0.1 * lit(whole, id), `${design}: ${id}`);
    assert.equal(lit(mesh, 'decks'), lit(whole, 'decks'));
    setDark(mesh, []);
    for (const id of SOLD) assert.equal(lit(mesh, id), lit(whole, id));
  }
});

test("your own capital carries its look into a sector and a battle; the other side's has none", () => {
  const levels = { bays: 1, decks: 2 }, look = { levels, dark: ['decks'] };
  assert.deepEqual(squadron({ levels, broken: ['decks', 'engines'] }).home.cap.improved, look);
  const { ours, theirs } = capitalsOf(battle({ levels, broken: ['decks', 'engines'] }));
  assert.deepEqual([ours.improved, theirs.improved], [look, null]);
});
