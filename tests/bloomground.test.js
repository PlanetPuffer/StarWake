// A Bloom pilot's own ground (the Bloom descent design, §2): the nests and spitters on their side, the landing force
// that comes down on them, its burners' fire, and how the objective is won and lost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { riderRefusal } from '../src/sim/abilities.js';
import { broodWave, sectorBrood, starterBrood } from '../src/sim/brood.js';
import { landingWaves } from '../src/sim/dropships.js';
import { BURN_TIME, FLIER_GAP, NESTS, landings, planLanding } from '../src/sim/landingforce.js';
import { groundSim, kill } from './groundkit.js';
import { DT, controls } from './simkit.js';

/** Step `sim` until `until()` or `seconds` are up; returns the events. */
function fly(sim, seconds, until = () => false) {
  const events = [];
  for (let t = 0; t < seconds && !until(); t += DT) {
    const f = sim.player.flight;
    f.position.set(0, sim.terrain.surfaceAt(0, 0) + 700, 0); // held high over the middle, out of the fight
    f.velocity.set(0, 0, -60);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const alive = (sim, role) => sim.enemies.filter((e) => e.alive && e.role === role);
const nests = (sim) => alive(sim, 'eggsac');

test('the landings grow with the sector, one alone first and no wave over two', () => {
  assert.deepEqual([3, 5, 6, 12, 20].map(landings), [2, 2, 3, 3, 3]);
  for (const s of [3, 6, 9, 12]) {
    const waves = landingWaves(landings(s));
    assert.equal(waves.reduce((a, b) => a + b, 0), landings(s));
    assert.ok(waves[0] === 1 && Math.max(...waves) <= 2);
  }
  assert.deepEqual(planLanding(6), planLanding(6));
});

test('the ground is yours: nests and spitters on your side, no defence of the enemy’s, no mimic', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = groundSim({ seed, sector: 6 });
    assert.equal(nests(sim).length, NESTS);
    assert.ok(alive(sim, 'spitter').length >= 2);
    for (const e of sim.enemies) assert.ok(e.friendly && !e.fenced && e.grounded && !e.objective, e.role);
    assert.equal(sim.objective.total, 2 * landings(6));
    assert.equal(sim.convoy ?? null, null);
  }
});

test('a dropship glides in, lands, sets a flak gun and a burner down, and takes off to fight', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  fly(sim, 40, () => alive(sim, 'dropship').length > 0);
  const [d] = alive(sim, 'dropship');
  assert.ok(d && d.objective && !d.friendly && !d.fenced);
  assert.equal(d.side, 'compact');
  const events = fly(sim, 60, () => alive(sim, 'burner').length > 0);
  const [b] = alive(sim, 'burner'), [f] = alive(sim, 'flak');
  assert.ok(b && f && b.grounded && f.grounded && b.objective && f.objective && b.fenced && f.fenced);
  assert.ok(b.flight.position.distanceTo(f.flight.position) > b.radius + f.radius, 'they stand clear of each other');
  assert.ok(d.flight.position.y - sim.terrain.surfaceAt(d.flight.position.x, d.flight.position.z) < 2 * d.radius, 'it is down');
  assert.ok(events.some((e) => e.type === 'beachhead'));
  fly(sim, 12);
  assert.ok(d.alive && d.flight.position.y - sim.terrain.surfaceAt(d.flight.position.x, d.flight.position.z) > 60, 'it is up again');
  const spot = b.flight.position.clone();
  for (let i = 0; i < 6; i++) {
    fly(sim, 5);
    assert.ok(d.flight.position.distanceTo(spot) < 420, 'it keeps about its beachhead');
  }
});

test('a burner’s fire spreads over the ground and burns the nests it reaches, the nearest first', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  for (const e of alive(sim, 'spitter')) kill(sim, e);
  fly(sim, 100, () => alive(sim, 'burner').length > 0);
  const [b] = alive(sim, 'burner'), near = nests(sim).sort((x, y) => x.flight.position.distanceTo(b.flight.position) - y.flight.position.distanceTo(b.flight.position))[0];
  const started = sim.time;
  fly(sim, 120, () => !near.alive);
  assert.ok(!near.alive, 'the nearest nest burned');
  assert.ok(sim.time - started > BURN_TIME + 10 && sim.time - started < 75, `${sim.time - started} s after the beachhead stood`);
  assert.equal(sim.objective.nests.left, nests(sim).length);
});

test('every nest burned: the objective is lost, its bonus gone, and the sector goes on', () => {
  const sim = groundSim({ seed: 2, sector: 4 });
  const events = fly(sim, 500, () => sim.objective.done);
  assert.ok(sim.objective.lost && sim.objective.done && sim.objective.bonus === 0);
  assert.ok(events.some((e) => e.type === 'groundLost'));
  assert.equal(sim.phase, 'surface', 'a boss sector: you climb out');
  const before = alive(sim, 'dropship').length;
  fly(sim, 60);
  assert.ok(alive(sim, 'dropship').length <= before, 'no more land');
});

test('no site is out of the fires’ reach: undefended, a ground whose landings are all at one site is lost too', () => {
  const sim = groundSim({ seed: 138 * 7919, sector: 4 });
  fly(sim, 600, () => sim.objective.done);
  assert.ok(sim.objective.lost, `${sim.objective.nests.left} nests left`);
});

test('a dropship is not a Rider’s to take: the ground could not be held with it flying for you', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  fly(sim, 60, () => alive(sim, 'dropship').length > 0);
  assert.equal(riderRefusal({ stats: { reach: 400 } }, alive(sim, 'dropship')[0], 10), 'held');
});

test('a boss-less sector lost ends as it does when won, with no bonus', () => {
  const sim = groundSim({ seed: 2, sector: 4, boss: null });
  const events = [];
  for (const n of nests(sim)) events.push(...kill(sim, n));
  events.push(...fly(sim, 5, () => sim.phase === 'gate'));
  assert.equal(sim.phase, 'gate');
  assert.equal(events.find((e) => e.type === 'sectorClear').surface, 0);
});

test('every dropship and beachhead down: held, with the surface bonus', () => {
  const sim = groundSim({ seed: 3, sector: 4 });
  const events = [];
  for (let i = 0; i < 400 && !sim.objective.done; i++) {
    events.push(...fly(sim, 1));
    for (const e of sim.enemies) if (e.alive && !e.friendly) events.push(...kill(sim, e));
  }
  assert.ok(sim.objective.done && !sim.objective.lost);
  assert.equal(sim.objective.left, 0);
  assert.ok(sim.objective.bonus > 0);
  assert.ok(events.some((e) => e.type === 'objectiveDone'));
});

test('a dropship downed before it has landed takes its beachhead with it', () => {
  const sim = groundSim({ seed: 3, sector: 4 });
  fly(sim, 40, () => alive(sim, 'dropship').length > 0);
  const [d] = alive(sim, 'dropship'), was = sim.objective.left;
  kill(sim, d);
  assert.equal(sim.objective.left, was - 2);
  fly(sim, 25); // past when it would have set it down, before the next wave's
  assert.equal(alive(sim, 'burner').length, 0);
});

test('a spitter shoots at what flies against you, and your shots pass it by', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  const [s] = alive(sim, 'spitter');
  const at = s.flight.position.clone().addScaledVector(s.up, 200);
  const e = sim.spawnEnemy('gunboat', at);
  const hull = e.dmg.hull + e.dmg.shield;
  fly(sim, 8, () => e.dmg.hull + e.dmg.shield < hull);
  assert.ok(e.dmg.hull + e.dmg.shield < hull, 'it hit it');
  assert.notEqual(sim.player.target, s);
});

test('a nest hatches a spore or a skimmer now and then, on your side', () => {
  const sim = groundSim({ seed: 1, sector: 4 });
  fly(sim, 40, () => sim.enemies.some((e) => e.alive && e.friendly && !e.grounded));
  const young = sim.enemies.filter((e) => e.alive && e.friendly && !e.grounded);
  assert.ok(young.length > 0);
  assert.ok(young.every((e) => e.keeps && ['spore', 'skimmer'].includes(e.role)));
});

test('a brood beside you brings the fliers more often, by what the waves of space grow with it', () => {
  const stages = ['grown', 'grown', 'elder'];
  const gaps = (brood) => {
    const sim = groundSim({ brood });
    return Array.from({ length: 12 }, () => {
      for (const e of sim.enemies) if (!e.grounded && !e.nest && !e.friendly) e.alive = false; // so each group fits
      sim.spawnTimer = 0;
      sim.step(DT, controls(sim));
      return sim.spawnTimer;
    });
  };
  const alone = gaps(null), flown = gaps(stages.map((stage, i) => ({ ...sectorBrood(starterBrood(1).map((m) => ({ ...m, picked: true })), 1)[0], id: i + 1, stage })));
  assert.ok(alone.every((g) => g > FLIER_GAP[0] - DT && g <= FLIER_GAP[1]), alone.join(' '));
  assert.ok(flown.every((g) => g <= FLIER_GAP[1] / (1 + broodWave(stages))), flown.join(' '));
});

test('a navy pilot on the alien world meets the Bloom as before: no nest theirs, no landing force', () => {
  const sim = groundSim({ seed: 1, sector: 6, side: 'compact', territory: { kind: 'rival', sides: ['bloom'] } });
  assert.ok(sim.enemies.every((e) => !e.friendly));
  assert.equal(sim.landing ?? null, null);
  assert.ok(sim.objective && !sim.objective.nests);
});
