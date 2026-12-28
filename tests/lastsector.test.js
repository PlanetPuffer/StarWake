// The story's last sector flown whole (src/sim/voyageend.js), from its card to the next route screen, by the scripted hands the
// Gate and the duel were measured with, who cannot die here: how hard it is, is measured by tools/gatefight.mjs and starwakefight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { matesAt } from './handskit.js';
import { heeder } from './gateways.js';
import { flyer } from './starwakekit.js';
import { DT, controls } from './simkit.js';
import { GIVEN_SHIP, armedLoadout, mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, atWarp, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { STARWAKE_SEED, offerStory } from '../src/sim/storycard.js';
import { END } from '../src/sim/starwakeending.js';
import { bankVoyage, endsStory, voyageAfter } from '../src/sim/voyage.js';
import { THE_GATE_AHEAD, boards, endPay } from '../src/sim/voyageend.js';
import { planSector } from '../src/gen/scene.js';
import { createSim } from '../src/sim/world.js';
import { createAbility } from '../src/sim/abilities.js';
import { foeRows, pilotMarks } from '../src/ui/hud.js';
import { SIDE_MARKS, markOf, sidesPresent, legendRows } from '../src/ui/sidemarks.js';

const LEVEL = 5, items = { pulse: LEVEL, seeker: LEVEL, swarm: LEVEL, standard: LEVEL };
const PROGRESS = { ...startingProgress(3), side: 'compact', items: { ...startingProgress(3).items, ...items }, voyage: { heard: 20, done: 4 } };
/** The run in its last sector, by its card, with two of the squadron. */
function begun(progress, seed = 9) {
  const mates = matesAt('compact', 'regular', 2);
  const before = { ...createRun(seed, [], 'wayfarer', 'compact', { wayfarer: { primary: { id: 'pulse' }, secondaries: [{ id: 'seeker' }] } }, 0, [], mates, '', null, null, [], undefined, { ...progress.voyage, rank: 10 }), sector: 5 };
  const sim = createSim({ ...sectorOptions(before), ship: shipStats(progress, 'wayfarer') });
  const cards = offerStory(routeCards(before), { run: before, k: 6, voyage: before.voyage, mates: 2, out: 5 }), card = cards.find((c) => c.mix.story);
  return advanceRun(before, sim, card);
}
const simOf = (run, progress) => createSim({ ...sectorOptions(run), ship: shipStats(progress, run.ship), loadout: armedLoadout(progress, run.loadouts[run.ship] ?? null, run.ship) });

test('it opens on the Gate standing ahead, nothing else in the sector but your two mates, under its own sky; its draws are its card\'s', () => {
  const run = begun(PROGRESS), sim = simOf(run, PROGRESS), from = sim.player.flight.position.clone(), seen = [];
  sim.step(DT, controls(sim));
  seen.push(...sim.drainEvents());
  const { boss } = sim;
  assert.equal(boss.role, 'greatgate');
  assert.equal(boss.arrival, 0, 'it was there before you');
  assert.ok(Math.abs(boss.flight.position.distanceTo(from) - THE_GATE_AHEAD) < 20);
  assert.ok(!seen.some((e) => e.type === 'warpIn' && e.id === boss.id));
  assert.equal(sim.wing.length, 2);
  assert.ok(sim.starwake.waits && sim.seed === run.sectorSeed && run.sectorSeed !== STARWAKE_SEED);
  assert.deepEqual(sim.plan.nebula, planSector(STARWAKE_SEED, null, { sector: 6 }).nebula);
  for (let t = 0; t < 5; t += DT) sim.step(DT, controls(sim));
  assert.ok(sim.enemies.every((e) => (e.mount?.host ?? e) === boss || e === sim.starwake.foe), 'nobody else');
});

test('what an ability brought leaves with your wing, and none is brought in the duel', () => {
  const run = begun(PROGRESS), sim = simOf(run, PROGRESS), seen = [];
  const press = (ability) => { sim.step(DT, controls(sim, { ability })); seen.push(...sim.drainEvents()); };
  const shoal = () => sim.enemies.filter((e) => e.alive && e.called === 'callshoal');
  sim.invincible = true;
  for (let t = 0; t < 4; t += DT) press(false); // past your own arrival
  const fit = (id) => { sim.player.ability = createAbility(id, 1); press(false); seen.length = 0; }; // (a key already down does not press it)
  fit('callshoal');
  press(true);
  assert.ok(shoal().length > 0, 'at the Gate it comes');
  sim.wearGate(5, true);
  for (let i = 0; i < 4000 && sim.starwake.waits; i++) {
    const b = sim.boss;
    if (b) {
      b.dmg.hull = 0;
      b.dmg.staying.heat = 0;
      sim.projectiles.spawn({ pos: (b.parts.find((p) => p.alive) ?? b).flight.position.clone(), vel: sim.player.flight.velocity.clone(), damage: 1e6, owner: 'player', life: 0.1, radius: 2 });
    }
    press(false);
  }
  press(false);
  assert.equal(sim.starwake.waits, false);
  assert.deepEqual(shoal(), []);
  for (const id of ['callshoal', 'wakewreck', 'launchrider']) {
    fit(id);
    press(true);
    assert.deepEqual(seen.filter((e) => e.type.startsWith('ability')).map((e) => [e.type, e.reason]), [['abilityRefused', 'alone']], id);
  }
});

test('a death in it ends the run as any does: no chapter, no ship, and the card may come again', () => {
  const run = begun(PROGRESS), sim = simOf(run, PROGRESS);
  sim.step(DT, controls(sim));
  sim.player.alive = false;
  const { progress } = endRun(run, sim, PROGRESS);
  assert.deepEqual(progress.voyage, { heard: 20, done: 4 });
});

test('flown whole: the Gate, the duel with no break and without your wing, the ship, the road, and on in the run', () => {
  let progress = PROGRESS, run = begun(progress);
  const sim = simOf(run, progress), p = sim.player, gateHand = heeder('good')(2), duelHand = flyer('good', 2), at = {}, to = new Vector3();
  sim.invincible = true;
  let pay = null, scored = 0;
  /** The hands of whichever part it is in: at the Gate, in the duel, or out along the road. */
  const hands = () => {
    if (sim.starwake.waits) return gateHand(sim);
    if (!sim.mission.done) return duelHand.fly(sim);
    const { gate } = sim.starwake.ending;
    return controls(sim, gate ? { aimDir: to.copy(gate.pos).sub(p.flight.position).normalize().clone(), throttle: 1 } : {});
  };
  while (sim.phase !== 'warped' && sim.time < 1500) {
    scored = sim.score;
    if (sim.starwake.waits) for (const w of sim.wing) w.dmg.hull = w.dmg.hullMax; // (they live to see it open)
    sim.step(DT, hands());
    const events = sim.drainEvents();
    if (!sim.starwake.waits) duelHand.saw(events);
    for (const ev of events) {
      const what = ev.type === 'greatgate' && ev.what === 'open' ? 'open' : ev.type;
      at[what] ??= sim.time;
      if (ev.type === 'callout' && ev.what === 'lastsector') at.said = sim.time;
      if (ev.type === 'sectorClear') pay = ev;
      if (ev.type === 'starwakeStops') { // saved at once: the game may be closed from here
        progress = { ...progress, voyage: bankVoyage(progress.voyage, voyageAfter(run, sim, 5)) };
        assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(progress)), 3).voyage, { heard: 20, done: 5, ship: true, ends: ['compact'] });
      }
      if (ev.type === 'starwakeAboard') {
        const got = boards(run, sim, progress);
        run = got.run;
        sim.armGiven(got.ship, got.loadout, got.consumables);
        assert.equal(p.dmg.hull, p.dmg.hullMax);
      }
      assert.notEqual(ev.type, 'starwakeOver');
    }
    const still = at.starwakeStops !== undefined && at.starwakeAboard === undefined && sim.starwake.foe;
    if (still && sim.time > at.starwakeStops + 1) { // stopped, it is nobody's foe: not listed, not named, not marked as one, not locked onto
      assert.deepEqual([foeRows(sim), pilotMarks(sim)], [[], []]);
      assert.equal(still.friendly, true, 'friendly');
      assert.notEqual(sim.player.target, still, 'locked');
      assert.equal(markOf(still, sim), SIDE_MARKS.ally, 'mark');
      assert.ok(legendRows(sidesPresent(sim), sim.player.side).every((r) => r.key === 'ally'));
    }
    if (at.open !== undefined && !sim.mission.done) assert.ok(sim.wing.every((w) => !w.alive), 'your wing sits the duel out');
  }
  console.log(Object.entries(at).filter(([k]) => ['open', 'said', 'starwakeStops', 'starwakeAboard', 'gateOpen', 'sectorClear'].includes(k)).map(([k, t]) => `${k} ${t.toFixed(0)}`).join(', '), `out at ${sim.time.toFixed(0)} s`);
  assert.equal(sim.phase, 'warped');
  assert.ok(at.open < at.starwakeStops && at.said >= at.open - DT);
  assert.ok(Math.abs(at.starwakeAboard - at.starwakeStops - END.aboard) < 0.1);
  assert.ok(sim.starwake.ending.burning && at.gateOpen <= at.starwakeStops + END.lights + END.every * END.beacons + 0.1);
  assert.equal(pay.boss, endPay(6));
  assert.ok(sim.cleared && endsStory(sim) && sim.score >= scored);
  assert.equal(sim.ship.id, GIVEN_SHIP);
  assert.equal(p.primary.level, LEVEL);
  // On from the next route screen, in the ship; the chapter done, its card never dealt again, and the sector counted as a boss's.
  run = atWarp(run, sim);
  const cards = routeCards(run, sim.ship.perks, sim.pilotLog, null, voyageAfter(run, sim, 5));
  assert.ok(cards.length >= 2 && cards.every((c) => !c.mix.story));
  const next = advanceRun(run, sim, cards[0]);
  assert.deepEqual([next.ship, next.given, next.sector], [GIVEN_SHIP, true, 7]);
  const on = simOf(next, progress);
  for (let t = 0; t < 2; t += DT) on.step(DT, controls(on));
  assert.ok(on.ship.id === GIVEN_SHIP && on.player.alive);
  assert.deepEqual(endRun(next, on, progress).progress.voyage.ends, ['compact']);
});
