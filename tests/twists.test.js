import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TWISTS, TWIST_IDS, bountyFor, twistReward } from '../src/sim/twists.js';
import { advanceRun, createRun, endRun, foldLeg, mergeSummary, routeCards, sectorOptions } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { waveSize } from '../src/sim/run.js';
import { Vector3 } from 'three';
import { ION_REGEN, MAGNET, SALVAGE_DROPS, createSim } from '../src/sim/world.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, controls } from './simkit.js';

/** A stand-in for a finished sector's (or leg's) sim: only the fields the run reads. */
const left = (over = {}) => ({
  score: 4000, kills: 5, cleared: true, chips: 0, bounty: 0, defeated: {}, plan: { environment: 'belt' },
  player: {
    dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], selected: 0, modules: [], novaArmed: false,
  },
  ...over,
});
const card = { index: 0, sectorSeed: 9, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: 'ambush' };

// ---- The twists and what they pay ----

test('the twists and their rewards', () => {
  assert.deepEqual(TWIST_IDS, ['ion', 'elite', 'bounty', 'salvage', 'ambush']);
  assert.deepEqual(TWIST_IDS.map((id) => TWISTS[id].name), ['ION STORM', 'ELITE WAVE', 'BOUNTY', 'SALVAGE FIELD', 'AMBUSH']);
  assert.deepEqual(TWIST_IDS.map((id) => TWISTS[id].reward), [0.4, 0.35, 0, 0, 0.25]);
});

test("a reward multiplies the sector's credits", () => {
  assert.equal(twistReward('ion', 600), 240);
  assert.equal(twistReward('elite', 601), 210);
  assert.equal(twistReward('salvage', 600), 0);
  assert.equal(twistReward(null, 600), 0);
  assert.equal(bountyFor(3), 400);
});

// ---- On the cards ----

test('twists come from sector 2, about one card in two, replayably', () => {
  let cards = 0, twisted = 0;
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    assert.equal(createRun(seed).twist, null, 'sector 1 has no twist');
    for (let sector = 1; sector <= 5; sector++) {
      const run = { ...createRun(seed), sector, lastPlanet: 0 };
      const drawn = routeCards(run);
      assert.deepEqual(routeCards(run), drawn, 'the same run draws the same cards');
      for (const c of drawn) {
        cards++;
        if (c.twist === null) continue;
        assert.ok(TWIST_IDS.includes(c.twist), c.twist);
        twisted++;
        seen.add(c.twist);
      }
    }
  }
  assert.ok(twisted / cards > 0.4 && twisted / cards < 0.6, `${twisted} of ${cards}`);
  assert.equal(seen.size, TWIST_IDS.length, 'every twist comes up');
});

test("a run carries the sector's twist into the sim's sector", () => {
  const run = advanceRun(createRun(4), left(), card);
  assert.equal(run.twist, 'ambush');
  assert.equal(sectorOptions(run).sector.twist, 'ambush');
});

// ---- In the run's credits ----

test("advanceRun pays a cleared sector's twist reward once, from the whole sector", () => {
  const run = { ...createRun(4), sector: 3, twist: 'ion', sectorScore: 1000, score: 1000 };
  const next = advanceRun(run, left(), card);
  assert.equal(next.twistCredits, Math.floor(0.4 * (300 + 100)));
  assert.equal(next.sectorScore, 4000);
  assert.equal(advanceRun(run, left({ cleared: false }), card).twistCredits, 0, 'an uncleared sector pays no reward');
  const planet = foldLeg({ ...run, planet: true }, left({ score: 2500 }), 'surface');
  assert.equal(planet.twistCredits, 0, 'a leg pays no reward');
  assert.equal(advanceRun(planet, left(), card).twistCredits, Math.floor(0.4 * (300 + 100)), 'the reward counts every leg');
});

test('a bounty is kept whatever happens next', () => {
  const run = { ...createRun(4), sector: 3, twist: 'bounty', sectorScore: 1000, score: 1000 };
  assert.equal(foldLeg(run, left({ bounty: 300 }), 'surface').twistCredits, 300);
  assert.equal(advanceRun(run, left({ bounty: 300 }), card).twistCredits, 300);
  assert.equal(advanceRun(run, left({ bounty: 300, cleared: false }), card).twistCredits, 300);
});

test('endRun pays the twist credits', () => {
  const run = { ...createRun(4), sector: 3, twist: 'ion', sectorScore: 1000, score: 1000, twistCredits: 50 };
  const cleared = endRun(run, left({ bounty: 20 }), startingProgress(1)).summary;
  assert.equal(cleared.fromTwists, 50 + 20 + 160);
  assert.equal(cleared.credits, cleared.fromScore + cleared.fromSectors + cleared.fromChips + cleared.fromTwists);
  assert.equal(endRun(run, left({ bounty: 20, cleared: false }), startingProgress(1)).summary.fromTwists, 70);
  const saved = { ...cleared };
  delete saved.fromTwists;
  assert.equal(mergeSummary(saved).fromTwists, 0, 'a summary saved before twists reads 0');
  assert.equal(mergeSummary(cleared).fromTwists, cleared.fromTwists);
});

// ---- In the sim: ion storm, salvage field, ambush ----

/** A sector-3 sim (invincible) with `twist`; `extra` for a planet sector's leg. */
const twistSim = (twist, extra = {}, seed = 3) => {
  const sim = createSim({
    seed, environment: 'belt', surface: extra.stage === 'surface' ? { biome: 'rocky' } : null,
    sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist, ...extra },
  });
  sim.invincible = true;
  return sim;
};
const ofType = (events, type) => events.filter((e) => e.type === type);

test('an ion storm halves the shield\'s recharge, in space only', () => {
  const plain = twistSim(null).player.dmg.regenRate;
  const ion = twistSim('ion');
  assert.equal(ion.twist, 'ion');
  assert.equal(ion.player.dmg.regenRate, ION_REGEN * plain);
  const surface = twistSim('ion', { planet: true, stage: 'surface' });
  assert.equal(surface.twist, null, 'the surface keeps its own rules');
  assert.equal(surface.player.dmg.regenRate, plain);
  assert.equal(twistSim('ion', { planet: true, stage: 'orbit' }).twist, 'ion', 'the orbit leg is in space');
});

/** A dart killed by a player bolt, held still `ahead` of the ship; the step's events. */
function playerKill(sim, ahead = -80) {
  const f = sim.player.flight;
  const dir = forwardOf(f.quaternion, new Vector3()).multiplyScalar(Math.sign(ahead));
  const e = sim.spawnEnemy('dart', f.position.clone().addScaledVector(dir, Math.abs(ahead)));
  e.stun = 100;
  e.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(dir, -4), vel: dir.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  assert.equal(e.alive, false);
  return sim.drainEvents();
}

test('a salvage field drops more', () => {
  const drops = (twist) => {
    const sim = twistSim(twist);
    let n = 0;
    for (let i = 0; i < 400; i++) {
      n += ofType(playerKill(sim), 'drop').filter((d) => !d.salvage).length;
      for (const p of sim.pickups) p.alive = false;
    }
    return n;
  };
  const plain = drops(null), salvage = drops('salvage');
  assert.ok(salvage >= SALVAGE_DROPS * 0.8 * plain, `${salvage} drops against ${plain}`);
});

test('a salvage field drifts salvage in during the fight', () => {
  const sim = twistSim('salvage');
  const seen = [];
  for (let i = 0; i < 40 / DT; i++) {
    sim.step(DT, controls(sim));
    for (const d of ofType(sim.drainEvents(), 'drop')) if (d.salvage) seen.push(d.pos.distanceTo(sim.player.flight.position));
  }
  assert.ok(seen.length >= 5, `${seen.length} pieces of salvage in 40 s`);
  for (const d of seen) assert.ok(d > MAGNET && d < 150, `salvage ${d.toFixed(0)} from the ship`);
  const plain = twistSim(null);
  let none = 0;
  for (let i = 0; i < 40 / DT; i++) {
    plain.step(DT, controls(plain));
    none += ofType(plain.drainEvents(), 'drop').filter((d) => d.salvage).length;
  }
  assert.equal(none, 0);
});

test('an ambush skips the quiet arrival and comes from both sides', () => {
  const sim = twistSim('ambush');
  const sides = new Set();
  let first = null;
  for (let i = 0; i < 4 / DT; i++) {
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    first ??= events;
    const right = rightOf(sim.player.flight.quaternion, new Vector3());
    for (const s of ofType(events, 'spawn')) sides.add(Math.sign(s.ship.flight.position.clone().sub(sim.player.flight.position).dot(right)));
  }
  assert.deepEqual(ofType(first, 'waveStart').map((e) => [e.index, e.ambush]), [[0, true]]);
  assert.equal(sim.enemies.filter((e) => e.wave === 0).length, waveSize(3, 0), 'the whole first wave is there within 4 s');
  assert.ok(sides.has(1) && sides.has(-1), 'from both sides');
  const plain = twistSim(null);
  plain.step(DT, controls(plain));
  assert.equal(plain.phase, 'arrive');
  for (let i = 0; i < 4 / DT; i++) plain.step(DT, controls(plain));
  assert.ok(ofType(plain.drainEvents(), 'waveStart').every((e) => !e.ambush));
});
