// The Garage's vehicles in an attack nobody sees: skipped, left undecided, or on the ground while you are above (src/sim/garagealone.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { GARAGE } from '../src/gen/garageplan.js';
import { bothDrops, drops, forceAt, groundGuard, guardOf, settleAlone } from '../src/sim/baseattack.js';
import { beginBoth, createGroundAlone, settleBoth } from '../src/sim/baseboth.js';
import { PODS_ALONE, podOut, podsAlone, sideOf } from '../src/sim/podsboth.js';
import { brokenIn, garageBegins, garageLine } from '../src/sim/base.js';
import { COLUMNS } from '../src/sim/garageways.js';
import { afterSquads, vehiclesGuard } from '../src/sim/garagealone.js';
import { BASES, baseSim, crossed, withLoad } from './basefightkit.js';
import { skippedAt } from './basepacekit.js';
import { DT, controls } from './simkit.js';

const base = withLoad(BASES.tenth, 'light'), skips = (b, size, more = {}) => Array.from({ length: 300 }, (_, i) => settleAlone(b, { by: 'hegemony', kind: 'ground', size, seed: i + 1, posts: null, force: forceAt(8, size), drops: drops(8, size), ...more }));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length, wrecks = ({ base: { vehicles = [] } }) => vehicles.filter((v) => v.broken).length;

test('each stands for what a gun of its level does, a heavy one for two, a wreck or one in store for nothing', () => {
  const more = (load, level, cars) => { const b = withLoad(BASES.tenth, load, level, cars); return groundGuard(b) - guardOf(b); };
  assert.equal(more('light', 3, 1), 6);
  assert.equal(more('heavy', 3, 1), 6);
  assert.equal(more('mixed', 3, 3), 9);
  const some = { ...base, vehicles: base.vehicles.map((v, i) => (i ? v : { ...v, broken: true })) };
  assert.equal(groundGuard(some) - guardOf(some), 7.5);
  assert.equal(groundGuard(BASES.tenth), guardOf(BASES.tenth));
  assert.equal(vehiclesGuard(garageLine(base), null), 0);
});

test('a skipped attack breaks less with them, and they are the worse for it, wrecks among them after a siege; one in space has nothing to do with them', () => {
  for (const size of ['raid', 'assault', 'siege']) {
    const [bare, held] = [BASES.tenth, base].map((b) => skips(b, size));
    assert.ok(mean(held.map((r) => r.broken)) < mean(bare.map((r) => r.broken)), size);
    assert.ok(held.every((r) => r.broken === brokenIn(r.base) && (r.wrecks ?? 0) === wrecks(r)), 'wrecks are told apart');
    assert.ok(mean(held.map((r) => Number(r.base.vehicles.some((v) => v.broken || v.hull < 1)))) > 0.9, size);
  }
  assert.ok(mean(skips(base, 'siege').map(wrecks)) > mean(skips(base, 'raid').map(wrecks)));
  assert.deepEqual(skips(base, 'assault').slice(0, 5), skips(base, 'assault').slice(0, 5));
  assert.ok(skips(base, 'assault', { kind: 'space' }).every((r) => r.base.vehicles === base.vehicles));
});

test('one left as it begins is as one skipped, on the ground alone and in both places', () => {
  const sim = baseSim({ base, size: 'siege' }), bare = baseSim({ base: BASES.tenth, size: 'siege' });
  for (const s of [sim, bare]) for (let i = 0; i < 5 / DT; i++) { s.player.flight.position.set(0, 900, 0); s.step(DT, controls(s)); }
  const left = sim.baseFight.settle(), none = bare.baseFight.settle();
  assert.ok(left.broken <= none.broken && left.base.vehicles.some((v) => v.broken || v.hull < 1));
  const [both, without] = [base, BASES.tenth].map((b) => Array.from({ length: 60 }, (_, i) => settleBoth(beginBoth({ by: 'hegemony', size: 'siege', base: b }, { seed: i + 1, sector: 8 }), null)));
  assert.ok(mean(both.map((r) => r.broken)) < mean(without.map((r) => r.broken)));
  assert.ok(both.every((r) => r.base.vehicles.some((v) => v.broken || v.hull < 1)));
});

test('the bay mends them as they come in, while the Garage stands', () => {
  const after = (stands) => Array.from({ length: 200 }, (_, i) => afterSquads(garageBegins(base), garageLine(base), createRng(i), 9, stands)), lost = (all) => mean(all.map(({ cars }) => cars.filter((c) => c.hull === 0).length));
  assert.ok(lost(after(true)) < lost(after(false)));
  assert.ok(after(true).some((k) => k.quick < 4) && after(false).every((k) => k.quick === 4));
  assert.ok(base.lots[GARAGE.id].bay === 3);
});

/**
 * How many of each load are lost in a fight flown to its end with nobody firing, what the tower's fall breaks left out (no skipped attack fells it), the mean of sectors 8 and 12:
 * `node tests/tools/basefight.mjs --hands away --bases full --sectors 8,12 --seeds 101-148 --sizes assault,siege --plus garage:light,garage:mixed,garage:heavy`, its `lost`.
 */
const FLOWN = { light: { assault: 0.8, siege: 1.4 }, mixed: { assault: 0.56, siege: 0.89 }, heavy: { assault: 0.15, siege: 0.3 } };
test('a skipped attack costs as many vehicles as one that is flown, within a quarter, or a tenth of one', () => {
  for (const [load, by] of Object.entries(FLOWN)) for (const [size, flown] of Object.entries(by)) {
    const { wrecks: lost } = skippedAt(withLoad(BASES.full, load), 8, size, 2000, { kind: 'ground' });
    assert.ok(Math.abs(lost - flown) <= Math.max(0.1, flown / 4), `${load}, ${size}: ${lost.toFixed(2)} skipped, ${flown} flown`);
  }
});

/** The ground of `base` left alone in the Bloom's attack above and below, by `seed`, `n` whole packs just down on it: its record `both`, what has `broken`, and `on(s)`, so many seconds more. */
function packsOn(base, seed, n = 4) {
  const both = beginBoth({ by: 'bloom', size: 'assault', base }, { seed, sector: 8 }), broken = [];
  Object.assign(both, { rigs: {}, tower: 2 }); // (nobody mends the tower, and there is enough of it)
  for (let i = 0; i < n; i++) Object.assign(podOut(both, 0, 'waits'), { at: 'down', hull: 0 });
  const ground = createGroundAlone(both, { emit() {}, broken, withYou: () => [], lost() {} }, podsAlone(both));
  return { both, broken, on(s) { for (let t = 0; t < s; t += DT) ground.step(DT); } };
}
const seeds = Array.from({ length: 40 }, (_, i) => i + 1), hulls = ({ garage }) => garage.cars.map((c) => c.hull);

test('the Bloom\'s packs left alone take less of the tower and break less with the vehicles in their way, who are the worse for it; and each pack meets them once, as it gets in', () => {
  const run = (b) => seeds.map((seed) => { const g = packsOn(b, seed); g.on(PODS_ALONE.takes + 1); return g; }), [held, bare] = [base, BASES.tenth].map(run);
  const took = (all) => mean(all.map(({ both }) => 2 - both.tower)), broke = (all) => mean(all.map(({ broken }) => broken.length));
  assert.ok(took(held) < took(bare), `${took(held)} of the tower, ${took(bare)} without`);
  for (const seed of seeds.slice(0, 10)) { // (one alone: nothing has broken before it, and none has met them)
    const [a, b] = [base, BASES.tenth].map((of) => { const g = packsOn(of, seed, 1); g.on(PODS_ALONE.takes + 1); return 2 - g.both.tower; });
    assert.ok(a < b, `${a}, ${b} without, by seed ${seed}`);
  }
  assert.ok(broke(held) < broke(bare), `${broke(held)} broken, ${broke(bare)} without`);
  assert.ok(bare.every(({ both }) => !both.garage));
  assert.ok(mean(held.map(({ both }) => Number(hulls(both).some((h) => h < 1)))) > 0.9);
  for (const seed of seeds) {
    const { both, on } = packsOn(base, seed);
    on(PODS_ALONE.marches - 1);
    assert.deepEqual(hulls(both), base.vehicles.map(() => 1), 'none is met on its way');
    on(3);
    const met = structuredClone(both.garage);
    on(PODS_ALONE.takes);
    assert.deepEqual(both.garage, met, 'nor again while it stays');
  }
});

test('all of the Bloom\'s pods wear them as a navy\'s dropships of that attack would, and one that has got in is not met again when the attack is left', () => {
  const at = (by) => ({ by, size: 'siege', base }), worn = (r) => r.base.vehicles.reduce((n, v) => n + (v.broken ? 1 : 1 - (v.hull ?? 1)), 0), left = (by) => mean(Array.from({ length: 400 }, (_, i) => worn(settleBoth(beginBoth(at(by), { seed: i + 1, sector: 8 }), null))));
  const [pods, navy] = [left('bloom'), left('hegemony')], skipped = mean(skips(base, 'siege', { kind: 'both', by: 'bloom', drops: bothDrops(8, 'siege') }).map(worn));
  for (const as of [navy, skipped]) assert.ok(Math.abs(pods / as - 1) < 0.1, `${pods} by pods, ${as}`);
  const ground = mean(Array.from({ length: 60 }, (_, i) => worn(baseSim({ ...at('bloom'), seed: i + 1 }).baseFight.settle()))), whole = mean(skips(base, 'siege', { by: 'bloom' }).map(worn));
  assert.ok(Math.abs(ground / whole - 1) < 0.2, `${ground} on the ground alone, ${whole} skipped`);
  for (const seed of seeds) {
    const { both, on } = packsOn(base, seed);
    on(PODS_ALONE.marches + 2);
    Object.assign(both, { tower: 1, sent: both.pods.total, pods: { ...both.pods, dark: both.pods.fromDark, ship: { ...both.pods.ship, at: 'broken' } } }); // (nothing else is to come)
    const was = hulls(both);
    assert.ok(both.drops.every((d) => d.there && d.at === 'down'));
    settleBoth(both, null).base.vehicles.forEach((v, i) => assert.equal(v.broken ? 0 : v.hull ?? 1, was[i], `vehicle ${i} by seed ${seed}`));
  }
});

test('in the Bloom\'s attack above and below they stand before the side its wave\'s first pod comes down on, as you begin below and as you come down', () => {
  const o = { by: 'bloom', kind: 'both', size: 'assault', base: withLoad(BASES.full, 'light') }, posted = (sim) => sim.baseFight.garage.cars.map((c) => c.post.s);
  const fly = (sim, s) => { for (let i = 0; i < s / DT && sim.baseFight.garage.cars.some((c) => !c.post); i++) { sim.player.flight.position.set(0, 840, 0); sim.step(DT, controls(sim)); } };
  for (const seed of [1, 2, 3, 4]) {
    const below = baseSim({ ...o, seed }), down = crossed(baseSim({ ...o, seed, above: true }), { ...o, seed }), side = sideOf(below.baseFight.handBack(), 0), before = COLUMNS[side].map(([at]) => at);
    fly(below, 60);
    for (const sim of [below, down]) assert.ok(posted(sim).every((at) => before.includes(at)), `${posted(sim)} for the ${side}`);
  }
});

test('crossing twenty times in the Bloom\'s attack loses no vehicle and mends none', () => {
  const o = { by: 'bloom', kind: 'both', size: 'assault', base: withLoad(BASES.full, 'light'), seed: 3 };
  let sim = baseSim({ ...o, above: true });
  const record = () => sim.baseFight.handBack(), fly = (s, until) => { for (let i = 0; i < s / DT && !until?.(); i++) { sim.player.flight.position.set(0, sim.baseFight.inSpace ? 700 : 840, 0); sim.step(DT, controls(sim)); } };
  fly(200, () => sim.time % 1 < DT && record().drops.some((d) => d.there && d.at === 'down'));
  const was = record();
  assert.ok(was.drops.some((d) => d.there && d.at === 'down') && hulls(was).some((h) => h < 1), 'a pack has met them');
  for (let i = 0; i < 20; i++) { sim = crossed(sim, o); fly(DT); }
  const now = record(), what = ({ garage: { quick, cars } }) => ({ quick, cars: cars.map(({ i, had, hull }) => ({ i, had, hull })) });
  assert.equal(now.garage.cars.length, was.garage.cars.length);
  assert.equal(what(now).quick, what(was).quick);
  now.garage.cars.forEach((c, i) => assert.ok(c.had === was.garage.cars[i].had && Math.abs(c.hull - was.garage.cars[i].hull) < 0.02, `${i}: ${c.hull}, was ${was.garage.cars[i].hull}`));
  // …and over it again for a while each time: none is met by a pack that has met them, only by another that gets in
  const met = (rec) => rec.drops.filter((d) => d.there).length;
  let stayed = 0;
  for (let i = 0; i < 6; i++) {
    if (!sim.baseFight.inSpace) sim = crossed(sim, o);
    const before = record();
    fly(2.5);
    const after = record();
    if (met(after) === met(before)) { stayed += before.drops.some((d) => d.there && d.at === 'down'); assert.deepEqual(what(after), what(before)); }
    sim = crossed(sim, o);
    fly(DT);
  }
  assert.ok(stayed > 0, 'one that had met them was still there');
});
