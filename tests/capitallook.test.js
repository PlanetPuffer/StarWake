// What a navy's capital shows of its improvements (src/render/capitallook.js; the capital tab's design, §9): pieces of its
// own meshes, so no draw is added, clear of the way in and out of its bays, gone with the shell they stand on when it is torn loose; dark while their part is
// broken; and your own capital alone has them, in a battle and in a squadron sector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { Vector3 } from 'three';
import { buildCapitalMesh, setDark, stripPiece } from '../src/render/capital.js';
import { lookOf } from '../src/render/capitallook.js';
import { SCARS } from '../src/render/breach.js';
import { scarsOf } from '../src/render/capitalscars.js';
import { hullOf } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { CAPITAL_PARTS } from '../src/sim/capitalparts.js';
import { LEVELS_MOST, OWN_UPGRADES } from '../src/sim/capitalstate.js';
import { squadron, battle } from './baykit.js';
import { capitalsOf } from './battlekit.js';

const NAVY = ['meridian', 'bastion'], SOLD = ['bays', 'engines', 'decks'], ALL = { bays: 3, defences: 3, engines: 3, decks: 3 };
/** Each box's two corners. */
const spans = (p) => p.half.map((h, i) => [p.at[i] - h, p.at[i] + h]);
const meets = (a, b) => a.every(([lo, hi], i) => lo < b[i][1] && hi > b[i][0]);
const vertices = (mesh, name) => mesh.getObjectByName(name).geometry.attributes.position.count;
const draws = (mesh) => { let n = 0; mesh.traverse((o) => { if (o.isMesh || o.isPoints) n++; }); return n; };

test('every improvement sold shows on the hull but the plates and platforms, which stand round it, and the drones and the tug; none sold shows nothing', () => {
  for (const design of NAVY) {
    const count = (levels) => { const l = lookOf(design, levels); return l.hull.length + l.lit.length; };
    assert.equal(count({}), 0);
    for (const id of SOLD) {
      assert.equal(LEVELS_MOST[id], 3);
      assert.ok(count({ [id]: 1 }) > 0 && count({ [id]: 2 }) > count({ [id]: 1 }) && count({ [id]: 3 }) >= count({ [id]: 2 }), `${design}: ${id}`);
      for (const list of Object.values(lookOf(design, { [id]: 3 }))) assert.ok(list.every((p) => p.of === id));
    }
    assert.ok(count({ bays: 3 }) > count({ bays: 2 }), 'its launch rails');
    assert.deepEqual([count({ defences: 2 }), count({ defences: 3 }) > 0], [0, true], 'the rest see capitalguards.js, but the flares have their racks');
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

test('what is fitted on a shell goes with it when that is torn loose, and with no other', () => {
  const plan = CAPITAL_PLANS.meridian, { hull, lit } = lookOf('meridian', ALL), fitted = [...hull, ...lit], solids = hullOf(plan).solids;
  // Boxes that meet are one fitting (a crane on its deck); it stands on whichever pieces of the ship its boxes touch (or their plates, up to 3 off what is solid).
  const wide = (p) => spans(p).map(([lo, hi]) => [lo - 0.5, hi + 0.5]), group = fitted.map((_, i) => i);
  for (let again = true; again;) {
    again = false;
    fitted.forEach((p, i) => fitted.forEach((q, j) => { if (group[j] > group[i] && meets(wide(p), wide(q))) { group[j] = group[i]; again = true; } }));
  }
  const touched = (p) => plan.solids.filter((s, i) => !s.mount && [-1, 0, 1].some((x) => [-1, 0, 1].some((y) => [-1, 0, 1].some((z) => solidGap(solids[i], new Vector3(...[x, y, z].map((k, c) => p.at[c] + k * p.half[c]))) < 3)))).map((s) => s.piece);
  const torn = plan.shells.map((s) => s.piece), stands = fitted.map((_, i) => [...new Set(fitted.flatMap((p, j) => (group[j] === group[i] ? touched(p) : [])))]);
  stands.forEach((pieces, i) => assert.ok(pieces.length, `${fitted[i].of} at ${fitted[i].at} stands on nothing`));
  /** How many triangles of `mesh`'s hull and lights are drawn between the corners of `p`'s box. */
  const drawn = (mesh, p) => {
    const box = spans(p);
    let n = 0;
    mesh.traverse((o) => {
      if (!o.userData.pieces) return;
      const { index, attributes: { position } } = o.geometry;
      for (let t = 0; t < index.count; t += 3) {
        const at = [0, 1, 2].map((k) => index.getX(t + k));
        if (new Set(at).size === 3 && at.every((v) => box.every((ends, c) => ends.some((e) => Math.abs(position.getComponent(v, c) - e) < 0.01)))) n++;
      }
    });
    return n;
  };
  const mesh = buildCapitalMesh(plan, 'low', false, { levels: ALL, dark: [] }), whole = fitted.map((p) => drawn(mesh, p)), gone = fitted.map(() => 'the hull');
  for (const piece of torn) {
    stripPiece(mesh, plan, piece);
    fitted.forEach((p, i) => {
      const left = drawn(mesh, p);
      if (gone[i] !== 'the hull') return;
      if (left === 0) gone[i] = piece;
      else assert.equal(left, whole[i], `${p.of} at ${p.at} is torn in two with ${piece}`);
    });
  }
  fitted.forEach((p, i) => {
    assert.ok(whole[i] > 0, `${p.of} at ${p.at} is drawn`);
    assert.equal(gone[i], gone[group[i]], `${p.of} at ${p.at} and what it is joined to come away together`);
    const hull = stands[i].some((piece) => !torn.includes(piece));
    assert.ok(hull ? gone[i] === 'the hull' : stands[i].includes(gone[i]), `${p.of} at ${p.at} stands on ${stands[i].join(' and ')} and goes with ${gone[i]}`);
  });
  for (const piece of torn) assert.ok(gone.includes(piece), `something is fitted on ${piece}`);
});

test('they stand clear of every gun, and make the ship no longer', () => {
  for (const design of NAVY) {
    const plan = CAPITAL_PLANS[design], { hull, lit } = lookOf(design, ALL), { min, max } = hullOf(plan);
    for (const p of [...hull, ...lit]) {
      const [x, y, z] = spans(p);
      assert.ok(z[0] > min.z && z[1] < max.z);
      for (const m of plan.mounts) {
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

/** What a ship you left shows, all of it bought (capitalstate.js meetShip). */
const leftShip = (design) => ({ laidUp: true, own: OWN_UPGRADES[design === 'meridian' ? 'compact' : 'hegemony'] });

test('the ship you left has all you bought on it: what would be out round it, and its own upgrades, laid up on the hull; your own has none of that', () => {
  for (const design of NAVY) {
    const count = (levels, more) => lookOf(design, levels, more).hull.length, laidUp = true;
    for (const id of ['defences', 'engines', 'decks']) for (let n = 1; n <= 3; n++) assert.ok(count({ [id]: n }, { laidUp }) > count({ [id]: n - 1 }, { laidUp }), `${design}: ${id} ${n}`);
    for (const id of leftShip(design).own) {
      assert.ok(count({}, { laidUp, own: [id] }) > 0, `${design}: ${id}`);
      assert.equal(count({}, { own: [id] }), 0);
    }
    assert.equal(count({}, { laidUp }), 0);
  }
});

test('what is laid up lies on the hull and clear of the ways of the bays and of the parts that work', () => {
  for (const design of NAVY) {
    const plan = CAPITAL_PLANS[design], solids = hullOf(plan).solids, plain = lookOf(design, ALL), all = lookOf(design, ALL, leftShip(design));
    const laid = [...all.hull, ...all.lit].slice().filter((p) => ![...plain.hull, ...plain.lit].some((q) => q.at.every((v, i) => v === p.at[i]) && q.half.every((v, i) => v === p.half[i])));
    const ways = plan.bays.map((b) => { const s = b.open[0], m = b.center[0] + s * b.half[0]; return [[Math.min(m, m + 80 * s), Math.max(m, m + 80 * s)], [b.center[1] - b.half[1], b.center[1] + b.half[1]], [b.center[2] - b.half[2], b.center[2] + b.half[2]]]; });
    const others = [...plain.hull, ...plain.lit].map(spans);
    for (const p of laid) {
      const at = `${design}: ${p.of} at ${p.at}`;
      assert.ok(!ways.some((w) => meets(spans(p), w)), `${at} is in the way of a bay`);
      assert.ok(!others.some((o) => meets(spans(p), o)), `${at} is in another improvement`);
      const gap = Math.min(...solids.map((s) => solidGap(s, new Vector3(...p.on))));
      assert.ok(gap < 30, `${at} hangs ${gap} off the hull`);
      for (const m of plan.partMounts) assert.ok(!spans(p).every(([lo, hi], i) => m.pos[i] > lo - 3 && m.pos[i] < hi + 3), `${at} is on the ${m.kind} at ${m.pos}`);
    }
  }
});

test('a scarred ship is burnt where its parts broke, in the same draws, and leaves the next one as it was', () => {
  const colors = (mesh) => mesh.userData.lit.geometry.attributes.color.array.reduce((a, b) => a + b, 0);
  for (const design of NAVY) {
    const plan = CAPITAL_PLANS[design], build = (broken) => buildCapitalMesh(plan, 'high', false, { levels: {}, own: [], laidUp: true, dark: broken, scars: broken });
    const plain = buildCapitalMesh(plan, 'high', false), clean = build([]), burnt = build(CAPITAL_PARTS), after = build([]);
    assert.equal(draws(burnt), draws(plain));
    assert.equal(clean.userData.uniforms.uScars.value, 0);
    assert.equal(burnt.userData.uniforms.uScars.value, SCARS, 'every part has all of its');
    assert.ok(colors(burnt) < colors(plain), 'its lights out there');
    assert.equal(colors(after), colors(plain));
    const solids = hullOf(plan).solids;
    for (const id of CAPITAL_PARTS) {
      const scars = scarsOf(plan, [id]);
      assert.equal(scars.length, 3, id);
      for (const [x, y, z, size] of scars) assert.ok(x > 0 && size > 0 && Math.min(...solids.map((s) => solidGap(s, new Vector3(x, y, z)))) < 14, `${design}: ${id} at ${[x, y, z]}`);
    }
  }
});
