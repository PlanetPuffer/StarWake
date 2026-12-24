import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TWISTS, TWIST_IDS, bountyFor, twistReward } from '../src/sim/twists.js';
import { advanceRun, createRun, endRun, foldLeg, mergeSummary, routeCards, sectorOptions } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { ELITE_SHARE, WAVE_WEIGHT, difficulty, planWaves, waveSize } from '../src/sim/run.js';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { Vector3 } from 'three';
import { ACE_HULL, ACE_NAMES, ELITE_HULL, EVENT_TYPES, ION_REGEN, MAGNET, SALVAGE_DROPS, createSim } from '../src/sim/world.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, controls } from './simkit.js';
import { SOLO } from '../src/sim/sectormix.js';

/** A stand-in for a finished sector's (or leg's) sim: only the fields the run reads. */
const left = (over = {}) => ({
  score: 4000, kills: 5, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, wing: [], beacon: null, ship: BASE_SHIP,
  player: {
    dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], selected: 0, modules: [], novaArmed: false,
    consumables: [], pick: 0, overcharge: 0,
  },
  ...over,
});
const card = { index: 0, sectorSeed: 9, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: 'ambush', mix: SOLO, territory: null };

// ---- The twists and what they pay ----

test('the twists and their rewards', () => {
  assert.deepEqual(TWIST_IDS, ['ion', 'elite', 'bounty', 'salvage', 'ambush']);
  assert.deepEqual(TWIST_IDS.map((id) => TWISTS[id].name), ['ION STORM', 'ELITE WAVE', 'BOUNTY', 'SALVAGE FIELD', 'AMBUSH']);
  assert.deepEqual(TWIST_IDS.map((id) => TWISTS[id].reward), [40, 35, 0, 0, 25]); // whole percents
});

test("a reward multiplies the sector's credits", () => {
  assert.equal(twistReward('ion', 600), 240);
  assert.equal(twistReward('elite', 601), 210);
  assert.equal(twistReward('salvage', 600), 0);
  // Whole: 35% of 180 is 63 (0.35 * 180 in floating point is 62.99…, which floored to 62).
  assert.equal(twistReward('elite', 180), 63);
  for (const id of TWIST_IDS) for (let credits = 0; credits <= 2000; credits++) { // an exact share pays exactly
    const share = TWISTS[id].reward * credits;
    if (share % 100 === 0) assert.equal(twistReward(id, credits) * 100, share);
  }
  assert.equal(twistReward(null, 600), 0);
  assert.deepEqual([2, 4, 8, 12, 15].map(bountyFor), [350, 650, 1250, 1850, 2300]);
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
  assert.equal(next.twistCredits, 160 /* 40% of 300 score credits + 100 for the clear */);
  assert.equal(next.sectorScore, 4000);
  assert.equal(advanceRun(run, left({ cleared: false }), card).twistCredits, 0, 'an uncleared sector pays no reward');
  const planet = foldLeg({ ...run, planet: true }, left({ score: 2500 }), 'surface');
  assert.equal(planet.twistCredits, 0, 'a leg pays no reward');
  assert.equal(advanceRun(planet, left(), card).twistCredits, 160, 'the reward counts every leg');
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

// ---- In the sim: elite waves and bounties ----

/** `sim` stepped to the start of wave `w` (earlier waves skipped), with the events since. */
function toWave(sim, w) {
  const events = [];
  for (let i = 0; i < 60 / DT && !(sim.phase === 'wave' && sim.waveIndex === w); i++) {
    if (sim.phase === 'wave') sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.equal(sim.waveIndex, w);
  return events;
}
/** Step until the wave's queue has spawned (6 s at most); the events. */
const fly = (sim, seconds) => {
  const events = [];
  for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return events;
};

test('an elite wave is fewer, tougher enemies', () => {
  const plain = planWaves(createRng(5), 4, 'belt');
  const elite = planWaves(createRng(5), 4, 'belt', { twist: 'elite' });
  assert.deepEqual(elite.slice(0, -1), plain.slice(0, -1), 'the other waves are as planned');
  const last = elite.at(-1);
  assert.ok(last.every((g) => g.elite), 'every group of the last wave is elite');
  assert.equal(last.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0), Math.round(ELITE_SHARE * waveSize(4, plain.length - 1)));
  const sim = twistSim('elite');
  const start = toWave(sim, sim.waveTotal - 1);
  assert.deepEqual(ofType(start, 'waveStart').at(-1).elite, true);
  fly(sim, 6);
  const wave = sim.enemies.filter((e) => e.wave === sim.waveIndex);
  assert.ok(wave.length > 0);
  for (const e of wave) {
    assert.equal(e.elite, true);
    assert.equal(e.dmg.hullMax, ELITE_HULL * ROLE_STATS[e.role].hull * difficulty(3).hull, e.role);
  }
  const before = twistSim(null);
  toWave(before, 0);
  fly(before, 6);
  assert.ok(before.enemies.every((e) => !e.elite), 'a plain sector has no elites');
});

test('a bounty puts a named ace in the middle wave, and pays when it falls', () => {
  const waves = planWaves(createRng(5), 3, 'belt', { twist: 'bounty' });
  const mid = Math.floor(waves.length / 2);
  waves.forEach((w, i) => assert.equal(w.filter((g) => g.ace).length, i === mid ? 1 : 0, `wave ${i}`));
  assert.deepEqual(waves[mid].find((g) => g.ace), { role: 'frigate', count: 1, ace: true }, "sector 3's toughest raider");
  assert.equal(planWaves(createRng(5), 2, 'belt', { twist: 'bounty' }).flat().find((g) => g.ace).role, 'strafer');
  assert.equal(planWaves(createRng(5), 6, 'belt', { twist: 'bounty' }).flat().find((g) => g.ace).role, 'gunboat');

  const sim = twistSim('bounty');
  assert.equal(sim.aceDue, true, 'the ace is due until it comes');
  assert.equal(twistSim(null).aceDue, false);
  const orbit = twistSim('bounty', { planet: true, stage: 'orbit' });
  assert.equal(orbit.aceDue, false, 'the orbit leg has no waves, so no ace');
  toWave(sim, mid);
  const arrivals = [];
  const comes = (s) => { // the ace is its wave's last group: clear the field each second until it has come
    for (let i = 0; i < 30 / DT; i++) {
      if (i % 60 === 59) s.killAllEnemies();
      s.step(DT, controls(s));
      arrivals.push(...ofType(s.drainEvents(), 'aceArrive'));
      const found = s.enemies.find((e) => e.ace && e.alive);
      if (found) return found;
    }
    return null;
  };
  const ace = comes(sim);
  assert.ok(ace, 'the ace never came');
  assert.deepEqual(arrivals, [{ type: 'aceArrive', id: ace.id, name: ace.ace, role: ace.role }], 'its arrival is called, once');
  assert.ok(EVENT_TYPES.includes('aceArrive'));
  assert.equal(sim.aceDue, false, 'it has come');
  const skipped = twistSim('bounty');
  toWave(skipped, mid);
  skipped.skipWave(); // debug: the rest of the ace's wave never comes
  assert.equal(skipped.aceDue, false, 'its wave skipped before it came');
  assert.ok(ACE_NAMES.includes(ace.ace), ace.ace);
  assert.equal(ace.dmg.hullMax, ACE_HULL[ace.role] * ROLE_STATS[ace.role].hull * difficulty(3).hull);
  for (const e of sim.enemies) if (e !== ace && e.wave === mid) e.alive = false;
  fly(sim, 3);
  assert.equal(sim.phase, 'wave', 'the wave waits for its ace');
  ace.stun = 100;
  ace.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: ace.flight.position.clone().add(new Vector3(0, ace.radius + 4, 0)), vel: new Vector3(0, -300, 0), damage: 1e7, owner: 'player', life: 1, radius: 0.6 });
  const events = fly(sim, 0.2);
  assert.deepEqual(ofType(events, 'bounty').map((e) => [e.name, e.credits]), [[ace.ace, bountyFor(3)]]);
  assert.equal(sim.bounty, bountyFor(3));
  assert.ok(EVENT_TYPES.includes('bounty'));

  const other = twistSim('bounty');
  toWave(other, mid);
  assert.ok(comes(other));
  other.killAllEnemies();
  other.step(DT, controls(other));
  assert.equal(other.bounty, 0, 'an ace not shot down by the player pays nothing');
});

test('salvage drifts in only where it is clear: never inside a rock', () => {
  const sim = twistSim('salvage');
  const ship = sim.player.flight.position.clone();
  // Eight unbreakable rocks 100 off the ship toward the corners of a cube about it, covering much of where salvage
  // comes from; every other rock sent far off.
  const around = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z).normalize())));
  const rocks = sim.asteroids.slice(0, around.length);
  for (const [i, r] of rocks.entries()) {
    Object.assign(r, { radius: 45, hp: Infinity, hpMax: Infinity, alive: true });
    r.pos.copy(ship).addScaledVector(around[i], 100);
  }
  for (const r of sim.asteroids.slice(around.length)) r.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  for (const r of sim.asteroids) if (r.alive) sim.obstacleGrid.insert(r, r.pos, r.radius);
  let seen = 0;
  for (let i = 0; i < 60 / DT; i++) {
    sim.player.flight.position.copy(ship); // held among the rocks
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    for (const d of ofType(sim.drainEvents(), 'drop')) {
      if (!d.salvage) continue;
      seen++;
      for (const r of rocks) assert.ok(r.pos.distanceTo(d.pos) >= r.radius, 'salvage drifted in inside a rock');
    }
  }
  assert.ok(seen >= 3, `${seen} pieces of salvage in 60 s`);
});

test("salvage drifts all the way in: an idle ship collects every piece before it fades", () => {
  const sim = twistSim('salvage');
  sim.invincible = true;
  const tracked = new Map(); // pickup → seconds since it appeared
  const fates = [];
  for (let i = 0; i < 60 / DT; i++) {
    sim.step(DT, controls(sim));
    for (const d of ofType(sim.drainEvents(), 'drop')) {
      if (!d.salvage) continue;
      const p = sim.pickups.find((x) => x.alive && !tracked.has(x) && x.pos.distanceTo(d.pos) < 2); // it has moved on this step
      assert.ok(p, 'the piece is in the pool');
      tracked.set(p, 0);
    }
    for (const [p, t] of tracked) {
      if (!p.alive) { fates.push({ collected: p.life > 0, t }); tracked.delete(p); } else tracked.set(p, t + DT);
    }
  }
  assert.ok(fates.length >= 4, `${fates.length} pieces settled`);
  for (const f of fates) assert.ok(f.collected && f.t < 8, `a piece ${f.collected ? 'took' : 'faded after'} ${f.t.toFixed(1)} s`);
});
