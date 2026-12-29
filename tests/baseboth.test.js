// One attack on your base fought in two places (the home-planet design's §14.3): what crosses with you, what goes on where you are not, and that nobody gains by it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIZES, drops } from '../src/sim/baseattack.js';
import { ALONE, FOLLOWS, PACE, SHOTS_STOPPED, beginBoth, bothDrops, bothWaves, createGroundAlone, settleBoth, shotsLeft } from '../src/sim/baseboth.js';
import { ABOVE } from '../src/sim/cruiserabove.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { DT, controls } from './simkit.js';
import { crossed } from './basefightkit.js';
import { BASES, baseSim, usualAt } from './basefightkit.js';

const begun = (o = {}) => baseSim({ kind: 'both', ...o });
/** `sim` flown for `seconds`, the pilot held out of it all; `each` after every step. What was told. */
function fly(sim, seconds, { each = () => {}, until = () => false } = {}) {
  const out = [], space = sim.baseFight.inSpace;
  for (let i = 0; i < Math.round(seconds / DT) && !until(); i++) {
    if (space) sim.player.flight.position.set(0, 700, 0);
    else sim.player.flight.position.set(0, 840, 0);
    sim.step(DT, controls(sim));
    out.push(...sim.drainEvents());
    each();
  }
  return out;
}
const record = (sim) => sim.baseFight.handBack();

test('who comes: three dropships beside the cruiser at sector 7, four from 8 on, seven in a siege, in three waves and four; an attack in one place has its own', () => {
  assert.deepEqual([7, 8, 12].map((s) => bothDrops(s, 'assault')), [3, 4, 4]);
  assert.equal(bothDrops(12, 'siege'), 7);
  assert.equal(bothWaves(8, 'assault').length, 3);
  assert.equal(bothWaves(12, 'siege').length, 4);
  assert.equal(drops(7, 'assault'), 4);
  assert.equal(SIZES.siege.waves(9), 5);
});

test('the record is plain, and crossing with nothing done between changes nothing in it but the count of legs', () => {
  let sim = begun({ base: BASES.full, seed: 3 });
  fly(sim, 100);
  const before = record(sim);
  assert.deepEqual(JSON.parse(JSON.stringify(before)), before);
  sim = crossed(sim, { base: BASES.full, seed: 3 });
  assert.ok(sim.baseFight.inSpace);
  const after = record(sim), same = ({ legs, ...rest }) => rest;
  assert.equal(after.legs, before.legs + 1);
  assert.deepEqual(same(after), same(before));
});

test('back and forth in both directions: hulls, shots, broken things, ships and the clock come back as they were', () => {
  const o = { base: BASES.full, seed: 5, by: 'compact', side: 'hegemony' };
  let sim = begun(o);
  fly(sim, 75);
  const a = record(sim);
  sim = crossed(sim, o);
  fly(sim, 1);
  const b = record(sim);
  assert.ok(Math.abs(b.t - a.t - 1) < 0.05);
  assert.ok(Math.abs(a.cruiser.due - b.cruiser.due - 1) < 0.1, `${a.cruiser.due} ${b.cruiser.due}`);
  sim = crossed(sim, o);
  fly(sim, 1);
  const c = record(sim);
  assert.ok(Math.abs(c.t - b.t - 1) < 0.05);
  assert.ok(Math.abs(b.cruiser.due - c.cruiser.due - 1) < 0.1);
  assert.equal(c.drops.length, a.drops.length);
  assert.ok(c.broken.length >= a.broken.length && c.tower <= a.tower + 1e-9);
  assert.equal(c.ships.filter((s) => s.at === 'up').length, a.ships.filter((s) => s.at === 'up').length);
});

test('two of the base\'s ships come up with you and no more; the others hold the ground', () => {
  const o = { base: BASES.full, seed: 1 };
  let sim = begun(o);
  fly(sim, 40);
  const two = record(sim).ships.filter((s) => s.withYou).map((s) => s.i);
  assert.equal(two.length, 2);
  sim = crossed(sim, o);
  fly(sim, 8);
  assert.equal(sim.baseFight.ships.ships.length, 2);
  assert.deepEqual(record(sim).ships.filter((s) => s.withYou).map((s) => s.i), two);
});

test('a squad left to the base is over after 40 s, whole or part, wherever you are in between, and pays nothing', () => {
  const o = { base: BASES.start, seed: 2 };
  let sim = begun({ ...o, above: true });
  const events = fly(sim, PACE.first + PACE.crosses * (1 - PACE.begun) + ALONE.lands + ALONE.takes + 8);
  assert.ok(events.some((e) => e.type === 'dropshipPast'));
  assert.ok(events.some((e) => e.type === 'squadAlone'));
  assert.equal(sim.score, 0);
  assert.equal(record(sim).drops[0].at, 'gone');
});

test('what the cruiser lost above it has lost for good, and a gun of its shot off never comes back', () => {
  const o = { base: BASES.full, seed: 1 };
  let sim = begun({ ...o, above: true });
  fly(sim, 66);
  const c = sim.baseFight.cruiser, part = c.vital[0];
  part.dmg.hull *= 0.4;
  c.vital[1].alive = false;
  sim = crossed(crossed(sim, o), o);
  fly(sim, 0.1);
  const again = sim.baseFight.cruiser, by = (name) => again.parts.find((p) => p.of === name);
  assert.ok(Math.abs(by(part.of).dmg.hull / by(part.of).dmg.hullMax - 0.4) < 0.01);
  assert.equal(by(c.vital[1].of).alive, false);
});

test('raiders come after you some seconds on, with the hull they had', () => {
  const o = { base: BASES.start, seed: 1 };
  let sim = begun({ ...o, above: true });
  fly(sim, 12);
  const e = sim.baseFight.fliers[0];
  e.dmg.hull = e.dmg.hullMax * 0.5;
  const n = sim.baseFight.fliers.length;
  sim = crossed(sim, o);
  fly(sim, FOLLOWS - 1);
  assert.equal(sim.baseFight.fliers.length, 0);
  fly(sim, 1.2);
  assert.ok(sim.baseFight.fliers.length >= n);
});

test('its shots are ten wherever they are fired, one every 30 s, and it leaves once they are gone', () => {
  const o = { base: BASES.full, seed: 4 };
  let sim = begun({ ...o, above: true }), landed = 0, leaves = 0;
  for (let i = 0; i < 9 && shotsLeft(record(sim)) > 0; i++) {
    const events = fly(sim, 45, { each: () => { for (const e of sim.enemies) if (e.role === 'dropship' || sim.baseFight.fliers.includes(e)) e.alive = false; if (sim.baseFight.stands) sim.baseFight.stands.tower.dmg.hull = sim.baseFight.stands.tower.dmg.hullMax; } });
    landed += events.filter((e) => e.type === 'baseStruck' || e.type === 'baseSpared' || (e.type === 'cruiserAbove' && (e.what === 'lands' || e.what === 'lost'))).length;
    leaves += events.filter((e) => e.type === 'cruiserAbove' && e.what === 'leaves').length;
    if (sim.baseFight.over) break;
    if (shotsLeft(record(sim)) > 0) sim = crossed(sim, o, (r) => { r.tower = 1; });
  }
  assert.equal(landed, ABOVE.shots.assault);
  assert.ok(leaves <= 1);
  assert.equal(shotsLeft(record(sim)), 0);
});

test('the same crossings at the same steps give the same end', () => {
  const o = { base: usualAt(8), seed: 6 }, go = () => {
    let sim = begun(o);
    for (const s of [30, 40, 25, 40]) { fly(sim, s); if (sim.baseFight.over) break; sim = crossed(sim, o); }
    return record(sim);
  };
  assert.deepEqual(go(), go());
});

test('left with it undecided, all that is left in both places counts, never more than the whole attack; under half the tower\'s hull it falls', () => {
  const both = beginBoth({ by: 'hegemony', size: 'assault', base: usualAt(8) }, { seed: 1, sector: 8 });
  assert.equal(settleBoth(both, null).fell, false);
  assert.ok(settleBoth(both, null).broken >= settleBoth({ ...both, cruiser: { ...both.cruiser, down: true }, sent: 4 }, null).broken);
  assert.equal(settleBoth({ ...both, tower: 0.49 }, null).fell, true);
  assert.equal(shotsLeft({ ...both, cruiser: { ...both.cruiser, down: true } }), 0);
  assert.ok(SHOTS_STOPPED.most <= 0.5 && typeof createGroundAlone === 'function' && BASE_STATES.full);
});
