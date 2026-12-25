import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { SHIPS } from '../src/sim/progress.js';
import { createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { buy, shipStats, startingProgress } from '../src/sim/progress.js';
import { MIX_FROM } from '../src/sim/sectormix.js';
import { docksOf } from '../src/sim/landing.js';
import { HOME_SKIMMERS } from '../src/sim/hivehome.js';
import { grownSet } from '../src/sim/rack.js';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { headIn } from './landingkit.js';
import { controls, DT } from './simkit.js';

const SEEDS = 400;
const cardsAt = (seed, side, sector) => routeCards({ ...createRun(seed, [], 'wayfarer', side), sector });
const isHome = (c) => c.mix.kind === 'squadron';

test("a Bloom pilot's route offers a home sector: its own space attacked by a navy, the Hive-ark mostly there", () => {
  let cards = 0, home = 0, ark = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    for (const c of cardsAt(seed, 'bloom', 5).filter((x) => !x.planet)) { // a planet's home ground: bloomgroundcards.test.js
      cards++;
      if (!isHome(c)) continue;
      home++;
      assert.equal(c.mix.role, 'defence');
      assert.equal(c.mix.wing, 0);
      assert.equal(c.territory.kind, 'yours');
      assert.ok(['compact', 'hegemony'].includes(c.territory.sides[0]));
      if (c.mix.capital) assert.equal(c.mix.capital, 'hiveark');
      ark += c.mix.capital ? 1 : 0;
    }
  }
  assert.ok(home / cards > 0.08 && home / cards < 0.2, `${home} of ${cards}`);
  assert.ok(ark / home > 0.75 && ark / home < 0.95, `${ark} of ${home}`);
});

test('no home sector before the mixes open, and none for any other side', () => {
  for (let seed = 1; seed <= 100; seed++) {
    assert.ok(!cardsAt(seed, 'bloom', MIX_FROM - 2).some(isHome));
    for (const c of cardsAt(seed, 'compact', 5)) assert.notEqual(c.mix.capital, 'hiveark');
  }
});

const BROOD = [
  { id: 'a', name: 'Sable', kind: 'skimmer', stage: 'grown', temperament: 'loyal', look: 11 },
  { id: 'b', name: 'Pip', kind: 'veilwing', stage: 'grown', temperament: 'loyal', look: 12 },
];

function homeSim(seed = 3, brood = []) {
  const run = { ...createRun(seed, [], 'wayfarer', 'bloom'), sector: 5, planet: false, twist: null,
    territory: { kind: 'yours', sides: ['compact'] }, mix: { kind: 'squadron', role: 'defence', wing: 0, capital: 'hiveark' } };
  const options = sectorOptions(run);
  const sim = createSim({ ...options, sector: { ...options.sector, brood }, ship: shipStats({ ...startingProgress(seed), side: 'bloom' }) });
  sim.invincible = true;
  return sim;
}
const run = (sim, seconds, until = () => false) => {
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (until()) return true;
  }
  return false;
};
const skimmers = (sim) => sim.enemies.filter((e) => e.keeps && e.alive);

test('the ark is beside you, and its sacs send out skimmers on your side that take no room of the field', () => {
  const sim = homeSim();
  assert.equal(sim.home.cap.design, 'hiveark');
  assert.ok(!sim.home.cap.parts);
  run(sim, 8);
  assert.equal(skimmers(sim).length, HOME_SKIMMERS);
  for (const e of skimmers(sim)) {
    assert.equal(e.role, 'skimmer');
    assert.equal(e.friendly, true);
  }
});

test('a hurt skimmer mends in the maw and comes out again whole', () => {
  const sim = homeSim();
  run(sim, 8);
  const e = skimmers(sim)[0];
  e.dmg.shield = 0;
  e.dmg.hull = e.dmg.hullMax * 0.2;
  assert.ok(run(sim, 60, () => !e.alive), 'never reached the maw');
  assert.ok(run(sim, REPAIR_TIME + 10, () => skimmers(sim).length === HOME_SKIMMERS), 'never came out again');
});

test('the maw is its one bay', () => {
  const sim = homeSim();
  assert.deepEqual(docksOf(sim.home.cap.plan), [sim.home.cap.plan.maw]);
});

test('your brood can be called home to the maw, and comes out again as the same creature', () => {
  const sim = homeSim(3, BROOD);
  run(sim, 4);
  const w = sim.wing.find((x) => x.brood);
  w.dmg.hull = w.dmg.hullMax * 0.6;
  assert.ok(sim.homeStatus().rows.some((r) => r.callsign === 'Sable' && r.act === 'call'));
  assert.ok(sim.callHome(w.id));
  assert.ok(run(sim, 90, () => !w.alive), 'never reached the maw');
  assert.ok(sim.homeStatus().rows.some((r) => r.callsign === w.callsign && r.state === 'aboard'));
  assert.ok(run(sim, REPAIR_TIME + 2, () => w.alive), 'never came out');
  assert.ok(sim.wing.includes(w));
  assert.equal(w.dmg.hull, w.dmg.hullMax);
  assert.equal(sim.wing.filter((x) => x.brood).length, 2);
});

test('you land in the maw as in a bay, unhurt, and launch out of it again', () => {
  const sim = homeSim();
  run(sim, 4);
  for (const e of sim.enemies) if (!e.friendly) e.alive = false;
  sim.invincible = false;
  const hull = sim.player.dmg.hull;
  headIn(sim);
  assert.ok(run(sim, 12, () => sim.player.landing?.phase === 'aboard'), `not aboard: ${sim.player.landing?.phase}`);
  assert.equal(sim.player.dmg.hull, hull);
  sim.launch();
  assert.ok(run(sim, 6, () => !sim.player.landing), 'never left');
  run(sim, 6);
  assert.ok(sim.player.alive);
  assert.equal(sim.player.dmg.hull, hull);
});

test('aboard the maw no navy ships are for sale, and nothing at all with no brood flying', () => {
  const sim = homeSim();
  headIn(sim);
  assert.ok(run(sim, 20, () => sim.player.landing?.phase === 'aboard'), 'not aboard');
  assert.equal(sim.orderStatus(), null);
  assert.equal(sim.send('fighters', 'with', 250), false);
});

test('every ship you can fly gets into the maw and out', () => {
  for (const id of Object.keys(SHIPS)) {
    const sim = homeSim();
    sim.changeShip(shipStats({ ...startingProgress(3), side: 'bloom' }, id), sim.loadout, []);
    run(sim, 1);
    headIn(sim);
    assert.ok(run(sim, 12, () => sim.player.landing?.phase === 'aboard'), id);
  }
});

test('a Grafter first boarded in mid-run comes with a set the ark grew, and the guns are there again when you come back to it', () => {
  const sim = homeSim(), rich = { ...startingProgress(3), credits: 1e5, side: 'bloom', standing: { bloom: { points: 60 } } };
  const owned = { ...buy(rich, { kind: 'ship', id: 'grafter' }).progress, mastery: { grafter: { points: 60, perks: ['a', 'a', 'a'] } } }; // with Fourth slot
  const board = (id) => {
    headIn(sim);
    assert.ok(run(sim, 20, () => sim.player.landing?.phase === 'aboard'), 'not aboard');
    assert.equal(sim.changeShip(shipStats(owned, id), sim.loadout, []), true, id);
    sim.launch();
    run(sim, 6);
  };
  assert.equal(sim.rack.guns, null);
  board('grafter');
  assert.deepEqual(sim.rack.guns.map((g) => g.kind), grownSet(sim.sector, 4).map((g) => g.kind));
  const guns = [{ kind: 'launcher', paint: 0x336699 }, null, null];
  sim.rack.guns = guns;
  board('wayfarer');
  run(sim, 2);
  assert.equal(sim.rack.guns, guns, 'kept while another flies');
  board('grafter');
  assert.equal(sim.rack.guns, guns);
});

test('the maw takes you wherever its mouth falls between two steps: the ark moves along the way it opens', () => {
  for (let k = 0; k < 8; k++) {
    const sim = homeSim();
    run(sim, 1);
    assert.ok(sim.home.cap.flight.velocity.length() > 0, 'under way');
    headIn(sim, 25, 40 + k * 0.07);
    assert.ok(run(sim, 12, () => Boolean(sim.player.landing)), `flew through, ${k}`);
  }
});

test('your brood goes for a boss beside the Hive-ark as anywhere', () => {
  const sim = homeSim(3, BROOD);
  run(sim, 2);
  assert.ok(sim.wing.filter((w) => w.brood).every((w) => (w.carrier ?? null) === null));
});

test('its skimmers leave a foe far off the ark, and keep about it', () => {
  const sim = homeSim();
  run(sim, 8);
  const cap = sim.home.cap, far = cap.flight.position.clone().add(new Vector3(0, 0, 2600));
  let dart = null;
  for (let t = 0; t < 30; t += DT) {
    for (const e of sim.enemies) if (!e.friendly && e !== dart) e.alive = false;
    dart ??= sim.spawnEnemy('dart', far.clone());
    dart?.flight.position.copy(far);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.ok(dart);
  for (const e of skimmers(sim)) assert.ok(e.flight.position.distanceTo(cap.flight.position) < 900, `${e.flight.position.distanceTo(cap.flight.position)}`);
});
