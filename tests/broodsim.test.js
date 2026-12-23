import test from 'node:test';
import assert from 'node:assert/strict';
import { starterBrood, REGROW_SECTORS } from '../src/sim/brood.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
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
