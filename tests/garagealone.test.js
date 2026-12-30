// The Garage's vehicles in an attack nobody sees: skipped, left undecided, or on the ground while you are above (src/sim/garagealone.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { GARAGE } from '../src/gen/garageplan.js';
import { drops, forceAt, groundGuard, guardOf, settleAlone } from '../src/sim/baseattack.js';
import { beginBoth, settleBoth } from '../src/sim/baseboth.js';
import { brokenIn, garageBegins, garageLine } from '../src/sim/base.js';
import { afterSquads, vehiclesGuard } from '../src/sim/garagealone.js';
import { BASES, baseSim, withLoad } from './basefightkit.js';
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
 * `node tests/tools/basefight.mjs --hands away --bases full --sectors 8,12 --seeds 101-172 --sizes assault,siege --plus garage:light,garage:mixed,garage:heavy`, its `lost`.
 */
const FLOWN = { light: { assault: 1.31, siege: 1.75 }, mixed: { assault: 0.67, siege: 0.86 }, heavy: { assault: 0.25, siege: 0.38 } };
test('a skipped attack costs as many vehicles as one that is flown, within a quarter, or a tenth of one', () => {
  for (const [load, by] of Object.entries(FLOWN)) for (const [size, flown] of Object.entries(by)) {
    const { wrecks: lost } = skippedAt(withLoad(BASES.full, load), 8, size, 2000, { kind: 'ground' });
    assert.ok(Math.abs(lost - flown) <= Math.max(0.1, flown / 4), `${load}, ${size}: ${lost.toFixed(2)} skipped, ${flown} flown`);
  }
});
