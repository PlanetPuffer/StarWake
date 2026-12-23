import test from 'node:test';
import assert from 'node:assert/strict';
import { BROOD_GUNS, BROOD_SHY, BROOD_WAVE, STAGE_FIRE, starterBrood, REGROW_SECTORS } from '../src/sim/brood.js';
import { QUARRY_YOU, pickQuarry } from '../src/sim/ai.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { mergeProgress, resetProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

const run = () => createRun(11, [], 'wayfarer', 'bloom', {}, null, [], [], '', null, { members: starterBrood(3), slots: 2 });
function fly(r, seconds = 0) {
  const { seed, sector, surface } = sectorOptions(r);
  const progress = { ...startingProgress(3), side: 'bloom' };
  const sim = createSim({ seed, sector, surface, tuning: TUNING_DEFAULTS, ship: shipStats(progress) });
  for (let t = 0; t < seconds; t += DT) {
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.lead.shotAt = sim.time; // as one leading them
    sim.step(DT, controls(sim));
  }
  return sim;
}
const creatures = (sim) => sim.wing.filter((w) => w.brood);

test("a Bloom pilot's picked creatures are with you from the first step, friendly, named and not fused", () => {
  const sim = fly(run());
  assert.deepEqual(creatures(sim).map((w) => w.plan.design), ['skimmer', 'veilwing']);
  assert.ok(creatures(sim).every((w) => w.friendly && w.callsign === w.brood.name && w.dmg.flesh === 0));
  assert.ok(sim.lead, 'they wait for you and hunt by turns');
});

test('they fight, and what they kill is kept and feeds them', () => {
  const sim = fly(run(), 90);
  const kills = Object.values(sim.brood.kills).reduce((a, b) => a + b, 0);
  assert.ok(kills > 0, 'a kill');
  assert.ok(sim.brood.fed.length > 0);
});

test('one that falls is out for the rest of the sector and three more, and costs no wingman', () => {
  let r = run();
  const sim = fly(r, 1);
  const [first] = creatures(sim);
  for (let t = 0; t < 2 && first.alive; t += DT) { // a heavy shot on it
    sim.projectiles.spawn({ pos: first.flight.position.clone(), vel: first.flight.velocity.clone(), damage: 1e6, owner: 'enemy', side: 'rogue', life: 1, radius: 5 });
    sim.step(DT, controls(sim));
  }
  assert.ok(sim.brood.fell.includes(first.brood.id), 'it fell');
  assert.equal(sim.wingLost, 0);
  r = advanceRun(r, sim, routeCards(r)[0]);
  const m = r.brood.members[0];
  assert.equal(m.regrow, REGROW_SECTORS);
  assert.ok(!sectorOptions(r).sector.brood.some((b) => b.id === m.id));
});

test('the carried wing never holds one, and the bank keeps the brood and an old save loads', () => {
  const r = run(), sim = fly(r, 1);
  assert.equal(foldLeg(r, sim, 'surface').carry.wing.length, 0);
  const banked = endRun(r, sim, { ...startingProgress(3), side: 'bloom' }).progress;
  assert.equal(banked.brood.length, 3);
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(banked)), 3).brood, banked.brood);
  const old = { ...banked };
  delete old.brood;
  assert.equal(mergeProgress(old, 3).brood, null);
});

test('they fly on a planet surface too', () => {
  const r = run(), sim = fly(r, 1);
  const surface = fly(foldLeg({ ...r, planet: true }, sim, 'surface'), 5);
  assert.ok(surface.terrain);
  assert.equal(creatures(surface).length, 2);
});

test('a brood makes the waves larger, and its gun is its stage\'s', () => {
  const r = run(), alone = { ...r, brood: null };
  const size = (sim) => sim.waves.flat().reduce((n, g) => n + g.count, 0);
  let with_ = 0, without = 0;
  for (let seed = 1; seed <= 6; seed++) {
    with_ += size(fly({ ...r, sector: 8, sectorSeed: seed }));
    without += size(fly({ ...alone, sector: 8, sectorSeed: seed }));
  }
  assert.ok(BROOD_WAVE[2] > 0 && with_ > without * 1.1, `${with_} against ${without}`);
  const [w] = creatures(fly(r));
  assert.equal(w.gun.damage, BROOD_GUNS[w.brood.kind].damage * STAGE_FIRE.hatchling);
});

test('an enemy takes a creature for its quarry only from far nearer than you', () => {
  const sim = fly(run(), 1);
  const [w] = creatures(sim), p = sim.player;
  const e = sim.spawnEnemy('dart', p.flight.position.clone());
  for (const other of creatures(sim).slice(1)) other.alive = false;
  for (const other of sim.enemies) if (other !== e) other.alive = false;
  e.side = 'compact';
  Object.assign(w, { arrival: 0 });
  e.flight.position.set(0, 0, 0);
  p.flight.position.set(600, 0, 0);
  const edge = (600 * QUARRY_YOU) / BROOD_SHY; // where the two weigh the same
  w.flight.position.set(-edge - 15, 0, 0);
  assert.equal(pickQuarry(e, sim), p);
  w.flight.position.set(-edge + 15, 0, 0);
  assert.equal(pickQuarry(e, sim), w);
});

test('a brood\'s kill pays in full, and it takes no place a beacon needs', () => {
  const sim = fly(run(), 1);
  const [w] = creatures(sim);
  const kill = (source) => {
    const e = sim.spawnEnemy('dart', w.flight.position.clone());
    e.arrival = 0;
    Object.assign(e.dmg, { hull: 0.01, shield: 0 });
    const before = sim.score;
    sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e6, owner: 'wing', side: 'bloom', source, life: 1, radius: 5 });
    sim.step(DT, controls(sim));
    return { paid: sim.score - before, e };
  };
  const { paid, e } = kill(w.id);
  assert.ok(!e.alive && paid > 0);
  assert.ok(paid > kill(-1).paid * 3, 'not a wingman\'s quarter');
  assert.equal(sim.useBeacon ? sim.useBeacon() : null, null);
});

test('a creature does not feed on your own side\'s dead', () => {
  const sim = fly(run(), 1);
  const [w] = creatures(sim);
  const e = sim.spawnEnemy('dart', w.flight.position.clone());
  Object.assign(e, { arrival: 0, friendly: true, side: 'compact' }); // one your rider holds, or a shoal you called
  Object.assign(e.dmg, { hull: 0.01, shield: 0 });
  w.mind.foe = w; // it has prey
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e6, owner: 'enemy', side: 'bloom', source: 1e6, life: 1, radius: 8 });
  for (let i = 0; i < 5 && e.alive; i++) sim.step(DT, controls(sim));
  assert.ok(!e.alive, `it died ${e.alive} ${e.dmg.hull} ${e.fenced} ${e.side} ${e.arrival} ${e.flight.position.distanceTo(sim.player.flight.position)}`);
  assert.equal(sim.brood.fed.length, 0);
});

test('hurt, a creature breaks off for a while unless it is relentless', () => {
  for (const [temperament, breaks] of [['skittish', true], ['relentless', false]]) {
    const r = run();
    r.brood.members[0] = { ...r.brood.members[0], temperament };
    const sim = fly(r, 1);
    const [w] = creatures(sim);
    w.dmg.hull = 1;
    sim.step(DT, controls(sim));
    assert.equal(w.brood.breakT > 0, breaks, temperament);
  }
});

test('a capital raid is flown without them, as a squadron stays out of one', () => {
  assert.equal(sectorOptions({ ...run(), capital: 'meridian' }).sector.brood, null);
});

test('the bank keeps the picks made since the launch, feeds nothing for a sector not cleared, and a reset keeps the brood', () => {
  const r = run(), sim = fly(r, 1);
  const progress = { ...startingProgress(3), side: 'bloom', brood: r.brood.members.map((m, i) => ({ ...m, picked: i > 0 })) };
  const banked = endRun(r, sim, progress).progress;
  assert.deepEqual(banked.brood.map((m) => m.picked), [false, true, true]);
  assert.deepEqual(banked.brood.map((m) => m.sectors), [0, 0, 0]);
  assert.deepEqual(resetProgress(banked, 9).brood, banked.brood);
  assert.ok('brood' in run().entry, 'a restarted sector takes its brood back');
});
