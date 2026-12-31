// How the rogues' cruiser comes into a run (the design's §7): who gets one, with the raid or dark on the edge, what wakes it, what it holds, and what it pays.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ROGUE_SPACE } from '../src/gen/scene.js';
import { SHEATH_FROM, SHEATH_ODDS, SHEATH_OPEN_ODDS, WAVE_WEIGHT, SHEATH_RAID, planWaves } from '../src/sim/run.js';
import { arriving } from '../src/sim/hyperspace.js';
import { DT, controls } from './simkit.js';
import { ROGUE_HELD } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';

const HOME = { kind: 'rival', sides: ['hegemony'] }, OPEN = { kind: 'open', sides: ['rogue'] };
const fork = (seed, name) => createRng(seed).fork(name);
const plan = (seed, s, { territory = HOME, sheath = true, environment = 'nebula' } = {}) => planWaves(fork(seed, 'waves'), s, environment, {
  territory, sideRng: fork(seed, 'wave sides'), raidRng: fork(seed, 'rogue raid'), reaverRng: fork(seed, 'reaver'), eliteRng: fork(seed, 'elites'), kitRng: fork(seed, 'kits'),
  cruiserRng: sheath ? fork(seed, 'rogue cruiser raid') : null,
});
const raidOf = (waves) => waves.flat().filter((g) => g.raid);
const weight = (groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);

test('a raid from its first sector on has it three times in five, in open space one in two, half of them on the edge; never with a Reaver', () => {
  for (const [s, territory, odds] of [[SHEATH_FROM, HOME, SHEATH_ODDS], [10, HOME, SHEATH_ODDS], [SHEATH_FROM, OPEN, SHEATH_OPEN_ODDS], [10, OPEN, SHEATH_OPEN_ODDS]]) {
    let raids = 0, met = 0, edge = 0;
    for (let seed = 0; seed < 4000; seed++) {
      const raid = raidOf(plan(seed, s, { territory })), its = raid.filter((g) => g.sheath);
      if (!raid.length) continue;
      raids++;
      if (!its.length) continue;
      met++;
      assert.equal(its.length, 1);
      assert.ok(!raid.some((g) => g.role === 'reaver'));
      assert.equal(weight(raid), SHEATH_RAID);
      if (its[0].sheath === 'edge') edge++;
    }
    assert.ok(Math.abs(met / raids - odds) < 0.045, `${s} ${territory.kind}: ${met} of ${raids}`);
    assert.ok(Math.abs(edge / met - 0.5) < 0.09, `${edge} of ${met}`);
  }
});

test('none before its first sector, and no other wave, raid or Reaver of the seed is moved by it', () => {
  for (let seed = 0; seed < 600; seed++) {
    assert.deepEqual(plan(seed, SHEATH_FROM - 1), plan(seed, SHEATH_FROM - 1, { sheath: false }));
    const its = plan(seed, 9), bare = plan(seed, 9, { sheath: false });
    if (raidOf(its).some((g) => g.sheath)) assert.deepEqual(its.map((w) => w.filter((g) => !g.raid)), bare.map((w) => w.filter((g) => !g.raid)));
    else assert.deepEqual(its, bare);
  }
});

/** A sector of `seed`, as a run hands it over. */
const sectorAt = (seed, more = {}, opts = {}) => createSim({ seed, sector: { number: 9, boss: null, territory: OPEN, ...more }, ...opts });
/** The first seed from `from` whose sector has it due, `how` ('raid', 'edge', or either). */
function due(how = null, more = {}, from = 1) {
  for (let seed = from; seed < from + 200; seed++) {
    const raid = raidOf(plan(seed, more.number ?? 9, { territory: more.territory ?? OPEN })).find((g) => g.sheath);
    if (raid && (!how || raid.sheath === how) && sectorAt(seed, more).rogueCruiserDue) return seed;
  }
  throw new Error('none due');
}

test('the sector says how it comes, the same at every asking; none on a planet, in the rogues\' space, or in a run that has met it', () => {
  for (const how of ['raid', 'edge']) {
    const seed = due(how);
    assert.equal(sectorAt(seed).rogueCruiserDue, how);
    assert.equal(sectorAt(seed).rogueCruiserDue, how);
    assert.equal(sectorAt(seed, { cruiserMet: true }).rogueCruiserDue, null);
    assert.equal(sectorAt(seed, { planet: true, stage: 'space' }).rogueCruiserDue, null);
    assert.equal(sectorAt(seed, { territory: ROGUE_HELD }).rogueCruiserDue, null);
    assert.equal(sectorAt(seed, {}, { environment: ROGUE_SPACE }).rogueCruiserDue, null);
  }
});

test('with the raid it jumps in where they do, shut, far off, nothing touching it till it is here, and is then at a run', () => {
  const sim = sectorAt(due('raid'));
  Object.assign(sim.player.dmg, { hull: 1e9, hullMax: 1e9 });
  let c = null, from = null;
  for (let i = 0; i < 60 * 240 && !c; i++) {
    sim.step(DT, controls(sim));
    if (sim.drainEvents().some((e) => e.type === 'rogueRaid')) from = sim.enemies.find((e) => e.raid);
    if (!sim.waveCruiser) sim.killAllEnemies();
    c = sim.waveCruiser;
  }
  assert.ok(c?.rogue && from, 'it comes with them');
  assert.ok(arriving(c) && c.parts.every(arriving));
  assert.equal(c.fly.act, 0);
  const way = (p) => p.clone().sub(sim.player.flight.position);
  assert.ok(way(c.flight.position).length() > 2000);
  assert.ok(way(c.flight.position).angleTo(way(from.flight.position)) < 1.2, 'from the way of the raid');
  for (let i = 0; i < 60 * 3; i++) sim.step(DT, controls(sim));
  assert.ok(!arriving(c) && !c.parts.some(arriving) && c.flight.velocity.length() > 100);
});
