// What stands at your base in a fight (src/sim/basestands.js): its solids against what is drawn, and how high the town is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BASE_PLAN, FILL, LEVEL, LOTS, OUTPOSTS, POST_FLOOR, POST_STRIP, SPOTS, TOWN_FOOT, WAYS, WAYS_BY_GARAGE, bare, onPost } from '../src/gen/baseplan.js';
import { createBaseTerrain } from '../src/sim/baseground.js';
import { createTerrain } from '../src/gen/terrain.js';
import { portAt, portPlan } from '../src/gen/baseport.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { BUILDINGS } from '../src/sim/base.js';
import { hullBounds, hullOf } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { createTops, standsOf } from '../src/sim/basestands.js';
import { avoidance } from '../src/sim/ai.js';
import { BASES, baseSim } from './basefightkit.js';

const levels = (level) => ({ ...BASE_STATES.full, tower: { level }, spots: {}, lots: Object.fromEntries(Object.entries({ ...BASE_STATES.full.lots, l10: { id: 'garage' } }).map(([k, l]) => [k, { ...l, level }])), walls: Object.fromEntries(Object.entries(BASE_STATES.full.walls).map(([k]) => [k, { level }])) });
/** Points all over the drawn triangles of piece `name` of `state`. */
function drawn(state, name) {
  const p = drawPiece(name, piecesOf(state)[name], bare).s.pos, out = [];
  for (let t = 0; t < p.length; t += 9) for (let a = 0; a <= 1; a += 0.25) for (let b = 0; a + b <= 1; b += 0.25) out.push(new Vector3(...[0, 1, 2].map((k) => p[t + k] + (p[t + 3 + k] - p[t + k]) * a + (p[t + 6 + k] - p[t + k]) * b)));
  return out;
}
const gapTo = (stand, p) => { const own = new Vector3(p.x - stand.x, p.y - LEVEL, p.z - stand.z); return Math.min(...stand.hull3.solids.map((s) => solidGap(s, own))); };
const standing = (base) => standsOf(base).map((s) => ({ ...s, hull3: hullOf({ solids: s.solids }) }));

for (const level of [1, 2, 3]) {
  test(`level ${level}: what is drawn over the ground is solid, and what is solid is drawn`, () => {
    const state = levels(level), stands = standing(state), yard = drawn(state, 'yard');
    const near = (x, z, r, from) => from.filter((p) => p.y > LEVEL + 3 && Math.hypot(p.x - x, p.z - z) < r);
    const pieces = stands.flatMap((s) => (s.id === 'garage' ? [[s, drawn(state, 'garage').filter((p) => p.y > LEVEL + 3)]] : s.kind === 'building' ? [[s, near(s.x, s.z, 30, yard)]]
      : s.kind === 'wall' ? [[s, drawn(state, s.at).filter((p) => p.y > LEVEL + 3)]]
        : s.kind === 'tower' ? [[s, [...drawn(state, 'tower'), ...drawn(state, 'town').filter((p) => Math.hypot(p.x, p.z) < TOWN_FOOT)].filter((p) => p.y > LEVEL + 3)]] : []));
    assert.equal(pieces.length, 1 + LOTS.length + 1 + 8);
    for (const [stand, points] of pieces) {
      const out = points.filter((p) => gapTo(stand, p) > 4).length / points.length;
      assert.ok(out < 0.1, `${stand.id} ${stand.at}: ${(out * 100).toFixed(0)} in 100 of it is drawn past its solids`);
      // Every solid's top has something drawn near it, and near its edge on four sides.
      for (const s of stand.solids) {
        const high = LEVEL + s.center[1] + (s.type === 'box' ? s.half[1] : s.half), most = points.reduce((m, p) => (p.y > m && gapTo({ ...stand, hull3: hullOf({ solids: [s] }) }, p) < 3 ? p.y : m), 0);
        assert.ok(high - most < 8, `${stand.id} ${stand.at}: a solid ${(high - most).toFixed(0)} over what is drawn`);
      }
    }
  });
}

test('the houses of the town are solid and never break; what is broken or not bought is not there', () => {
  const full = standsOf(BASE_STATES.full), houses = full.at(-1);
  assert.deepEqual([houses.kind, houses.hull, houses.solids.length], ['houses', 0, FILL.length]);
  assert.deepEqual(full.map((s) => s.at).filter((at) => at?.startsWith('l')).length, LOTS.length);
  const broken = standsOf(BASE_STATES.broken).map((s) => s.at);
  assert.ok(!broken.includes('wall2') && !broken.includes('wall8') && broken.includes('wall1'));
  const start = standsOf(BASE_STATES.start);
  assert.deepEqual(start.map((s) => s.kind), ['tower', 'houses']);
  assert.ok(start.at(-1).solids.length < FILL.length, 'a small town at first');
});

test('no gun of yours stands inside a solid, and every way in is open but at its own section of wall', () => {
  const stands = standing(levels(3));
  for (const spot of SPOTS) if (spot.zone !== 'wall') for (const s of stands) assert.ok(gapTo(s, new Vector3(spot.x, LEVEL + 5, spot.z)) > 4, `${spot.id} in ${s.id} ${s.at}`);
  for (const way of [...WAYS, ...WAYS_BY_GARAGE]) way.points.forEach(([ax, az], i) => {
    if (i === way.points.length - 1) return;
    const [bx, bz] = way.points[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4);
    for (let k = 0; k <= n; k++) {
      const p = new Vector3(ax + ((bx - ax) * k) / n, LEVEL + 4, az + ((bz - az) * k) / n);
      for (const s of stands) if (s.at !== `wall${way.section}` && (way.garage || s.id !== 'garage')) assert.ok(gapTo(s, p) > 2, `the way to ${way.section} meets ${s.id} ${s.at} at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
    }
  });
});

test('the tops: the ground outside, the town and the wall as high as they stand, the spire left out, a broken section gone', () => {
  const ground = { surfaceAt: () => LEVEL, highest: LEVEL }, tops = createTops(ground), stands = standsOf(BASE_STATES.full), wall = stands.find((s) => s.at === 'wall3');
  assert.equal(tops.highest, LEVEL);
  tops.lay(stands);
  assert.equal(tops.surfaceAt(420, 0), LEVEL);
  assert.equal(tops.surfaceAt(0, 0), LEVEL + 58);
  assert.ok(tops.surfaceAt(279, 31) > LEVEL + 15, 'over the gate');
  tops.lay(stands.filter((s) => s !== wall));
  assert.equal(tops.surfaceAt(279, 31), LEVEL);
  const up = tops.normalAt(420, 0, new Vector3());
  assert.ok(up.y > 0.999);
});

test('nothing is higher than what its squares tell of, on the laid ground with everything built, the Garage at III too, and as it breaks', () => {
  const tops = createTops(createBaseTerrain(true)), full = BASE_STATES.full, stands = standsOf({ ...full, lots: { ...full.lots, l10: { id: 'garage', level: 3 } } }), garage = stands.find((s) => s.id === 'garage');
  for (const left of [stands, stands.filter((s) => s !== garage), []]) {
    tops.lay(left);
    let lower = 0, n = 0;
    for (let x = -838; x <= 838; x += 4) for (let z = -838; z <= 838; z += 4, n++) {
      const most = tops.highestIn(x, z, x, z);
      assert.ok(tops.surfaceAt(x, z) <= most + 0.05, `${x}, ${z}`);
      if (most < tops.highest - 1) lower++;
    }
    assert.ok(lower > n / 2, 'and it tells more than the highest of all');
    if (left === stands) assert.ok(tops.highestIn(garage.x, garage.z, garage.x, garage.z) > LEVEL + 30);
  }
});

test('nothing over the base is higher than the highest it tells of: the land, the town, the outposts, and what is left as they break', () => {
  const land = createTerrain(BASE_PLAN), tops = createTops(land), posts = Object.fromEntries(OUTPOSTS.map(({ id }) => [id, { level: 4 }])), stands = standsOf({ ...BASE_STATES.full, posts });
  let most = -Infinity;
  for (let x = -2500; x <= 2500; x += 12.5) for (let z = -2500; z <= 2500; z += 12.5) most = Math.max(most, land.surfaceAt(x, z));
  assert.ok(most <= land.highest && most > land.highest - 25, `the land comes to ${most.toFixed(1)} of ${land.highest}`);
  for (const left of [stands, stands.filter(({ kind }) => kind !== 'post'), []]) {
    tops.lay(left);
    for (const o of OUTPOSTS) for (let a = 0; a < 6; a += 0.4) for (const r of [0, 40, 90, 130]) assert.ok(tops.surfaceAt(o.x + r * Math.cos(a), o.z + r * Math.sin(a)) <= tops.highest);
    for (let x = -700; x <= 700; x += 5) for (let z = -700; z <= 700; z += 5) { const y = tops.surfaceAt(x, z); assert.ok(y <= tops.highest && y <= tops.highestIn(x, z, x, z) + 0.05, `${x}, ${z}`); }
  }
  assert.equal(tops.highest, land.highest, 'as low again as the land with all of it gone');
});

for (const level of [1, 2, 3, 4, 5]) for (const broken of [false, true]) {
  test(`the port at level ${level}${broken ? ', its top level broken' : ''}: what is drawn is solid, its bays and all, and what is solid is drawn`, () => {
    const state = { ...BASE_STATES.start, port: { level, ...(broken && { broken }) } }, stand = standing(state).find((s) => s.at === 'port');
    assert.equal(stand.hull, broken ? 0 : [400, 500, 600, 750, 900][level - 1]);
    const points = drawn(state, 'port'), out = points.filter((p) => gapTo(stand, p) > 4);
    assert.ok(out.length / points.length < 0.13, `${((100 * out.length) / points.length).toFixed(0)} in 100 of it is drawn past its solids`);
    for (const s of stand.hull3.solids) {
      const alone = { ...stand, hull3: { solids: [s] } }, near = points.filter((p) => gapTo(alone, p) < 3);
      assert.ok(near.length > 0, `a solid at ${s.center.toArray().map(Math.round)} with nothing drawn by it`);
    }
    for (const { mouth, at } of portPlan(level, broken).berths) if (mouth) { const [x, y, z] = portAt([at[0], at[1] + 6, at[2] - 8]); assert.ok(gapTo(stand, new Vector3(x, y, z)) > 5, 'a bay is hollow'); }
  });
}

for (const level of [1, 2, 3, 4]) for (const broken of [false, true]) test(`an outpost at level ${level}${broken ? ', that burnt' : ''}: what is drawn is solid, and what is solid is drawn`, () => {
  const state = { ...BASE_STATES.start, posts: Object.fromEntries(OUTPOSTS.map(({ id }) => [id, { level, broken }])) };
  for (const o of OUTPOSTS) {
    const stand = standing(state).find((s) => s.at === `post${o.id}`), floor = o.top + POST_FLOOR, points = drawn(state, stand.at).filter((p) => p.y > floor - 0.5);
    assert.equal(stand.y, floor);
    const gap = (solids, p) => { const own = new Vector3(p.x - stand.x, p.y - stand.y, p.z - stand.z); return Math.min(...solids.map((s) => solidGap(s, own))); };
    const out = points.filter((p) => gap(stand.hull3.solids, p) > 4).length / points.length;
    assert.ok(out < 0.1, `${o.id}: ${(out * 100).toFixed(0)} in 100 of it is drawn past its solids`);
    for (const s of stand.hull3.solids) {
      const near = points.filter((p) => gap([s], p) < 2), high = s.center.y + s.half.y ;
      assert.ok(high - (Math.max(...near.map((p) => p.y)) - floor) < 4, `${o.id}: a solid ${high} high with nothing drawn so high`);
    }
    // Low over its strip there is nothing to hit: that is where a shield is filled.
    for (let along = -80; along <= 80; along += 5) for (const across of [-6, 0, 6]) { const [x, z] = onPost(o, along, POST_STRIP.off + across); assert.ok(gap(stand.hull3.solids, new Vector3(x, floor + 5, z)) > 3, `${o.id}: something over its strip at ${along}`); }
  }
});

test('no part of what stands is as high as its roof, under which alone it is tested against what flies', () => {
  const sim = baseSim({ base: { ...BASES.full, port: { level: 5 } }, quiet: true }), lo = new Vector3(), hi = new Vector3();
  sim.step(1 / 60, { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0) });
  assert.ok(sim.solidHulls.length > 15);
  for (const s of sim.solidHulls) {
    hullBounds(s, lo, hi);
    assert.ok(s.roof > hi.y && s.roof < hi.y + 3, `${s.stand.at}: ${s.roof}, its top ${hi.y}`);
  }
  // and what steers round them steers the same as if each were tested
  const flat = { ...sim, solidHulls: sim.solidHulls.map((s) => ({ ...s, roof: undefined })) }, got = new Vector3(), want = new Vector3();
  let pushed = 0;
  for (let i = 0; i < 6000; i++) {
    const at = (k) => Math.sin(i * 12.9898 + k * 78.233), f = { position: new Vector3(at(1) * 320, LEVEL + 90 + at(2) * 90, at(3) * 320), velocity: new Vector3(at(4), at(5), at(6)).multiplyScalar(110), quaternion: sim.player.flight.quaternion };
    avoidance({ flight: f, radius: 3 }, sim, got);
    avoidance({ flight: f, radius: 3 }, flat, want);
    assert.deepEqual(got, want);
    if (want.lengthSq() > 0) pushed++;
  }
  assert.ok(pushed > 200, `${pushed} pushed`);
});
