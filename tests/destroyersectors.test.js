// The navies' destroyers in ordinary sectors (src/sim/destroyerwaves.js): how often, in which wave, in place of what, and how one comes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FACTS } from '../src/sim/voices/facts.js';
import { createRng } from '../src/core/rng.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { TWO_FROM } from '../src/sim/destroyerwaves.js';
import { WAVE_WEIGHT, createRun, planWaves, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { drawFlight } from '../src/sim/seating.js';
import { lighten } from '../src/sim/snare.js';
import { createSim } from '../src/sim/world.js';
import { sectorSim } from './destroyersectorkit.js';
import { squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

const TAKES = WAVE_WEIGHT.destroyercompact; // (the other navy's the same)
const SEEDS = 2000, IN = { hegemony: { kind: 'rival', sides: ['hegemony'] }, compact: { kind: 'rival', sides: ['compact'] } };
const BOTH = { kind: 'border', sides: ['hegemony', 'compact'] }, BLOOM_EDGE = { kind: 'border', sides: ['compact', 'bloom'] };
/** Sector `s`'s waves from `seed` as the game plans them, with (`destroyers`) or without. */
const plan = (seed, s, { territory = IN.compact, you = 'hegemony', destroyers = { from: 0 }, ...more } = {}) => {
  const fork = (label) => createRng(seed).fork(label);
  return planWaves(fork('waves'), s, null, { finale: true, eliteRng: fork('elites'), kitRng: fork('kits'), territory, sideRng: fork('wave sides'), raidRng: fork('rogue raid'), reaverRng: fork('reaver'), cruiserRng: fork('rogue cruiser raid'), you, destroyers, ...more });
};
const has = (groups) => groups.filter((g) => isDestroyer(g.role)).length;
const weigh = (groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);
const WHO = [['hegemony', IN.compact], ['compact', IN.hegemony], [null, IN.hegemony], ['bloom', IN.compact], ['bloom', BOTH], [null, BOTH], ['hegemony', BLOOM_EDGE]];

test('40 sectors in 100 have one from sector 5, 60 from sector 8, a quarter of those two, whoever you fly for', () => {
  const off = [];
  for (const [you, territory] of WHO) for (const s of [4, 5, 6, 7, 8, 9, 12]) {
    let one = 0, two = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const n = plan(seed, s, { territory, you }).reduce((k, g) => k + has(g), 0);
      if (n > 0) one++;
      if (n > 1) two++;
    }
    const want = s < 5 ? 0 : s < TWO_FROM ? 40 : 60, share = (100 * one) / SEEDS, both = (100 * two) / Math.max(1, one);
    if (Math.abs(share - want) > 3 || Math.abs(both - (s < TWO_FROM ? 0 : 25)) > 4) off.push(`${you} in ${territory.sides.join('/')}, sector ${s}: ${share.toFixed(1)}, two ${both.toFixed(1)}`);
  }
  assert.deepEqual(off, []);
});

test('it takes one wave before the last, its own weight of it, and nothing else of the sector changes', () => {
  let seen = 0, led = 0, small = 0;
  for (const [you, territory] of WHO) for (const s of [5, 8, 12]) for (const twist of [null, 'bounty', 'elite']) for (let seed = 1; seed <= 150; seed++) {
    const was = plan(seed, s, { territory, you, twist, destroyers: null }), now = plan(seed, s, { territory, you, twist });
    const spared = was.slice(0, -1).some((g) => !g.some((x) => x.lead || x.ace || x.elite || x.side === 'rogue') && weigh(g) >= TAKES + 2 && g.some((x) => x.side !== you && ['hegemony', 'compact'].includes(x.side)));
    assert.equal(now.length, was.length);
    now.forEach((groups, w) => {
      const where = `seed ${seed}, sector ${s}, ${you} in ${territory.sides}, wave ${w}`, mine = groups.filter((g) => isDestroyer(g.role));
      if (mine.length === 0) return assert.deepEqual(groups, was[w], where);
      seen++;
      assert.equal(mine.length, 1, where);
      assert.equal(mine[0].count, 1, where);
      assert.equal(mine[0].role, `destroyer${mine[0].side}`, where);
      assert.ok(mine[0].side !== you && was[w].some((g) => g.side === mine[0].side), `${where}: a navy you fight, of the wave's own`);
      assert.ok(w < was.length - 1 && !was[w].some((g) => g.ace || g.elite || g.side === 'rogue'), `${where}: not the last, an ace's, an elite wave or the rogues'`);
      assert.equal(weigh(groups), weigh(was[w]), `${where}: the wave weighs what it did`);
      assert.ok(!groups.some((g) => g.lead), `${where}: no lone elite beside it`);
      if (was[w].some((g) => g.lead)) { led++; assert.ok(!spared || now.filter((g) => has(g)).length > 1, `${where}: an elite's place only with no other wave for the first`); }
      const ships = was[w].filter((g) => (g.role === 'gunboat' || g.role === 'frigate') && !g.lead);
      if (!was[w].some((g) => g.lead) && ships.length && weigh(ships) <= TAKES) { small++; assert.ok(!groups.some((g) => g.role === 'gunboat' || g.role === 'frigate'), `${where}: gunboats and frigates go first`); }
    });
  }
  assert.ok(seen > 1000 && led > 50 && small > 50, `${seen} seen, ${led} in an elite's place, ${small} with small ships`);
});

test('no wingman calls a wave with one a few', () => {
  const few = (...roles) => FACTS.few({ groups: roles.map((role) => ({ role, count: 1 })) });
  assert.ok(few('dart', 'dart') && !few('destroyerhegemony', 'dart') && !few('destroyercompact'));
});

test('none in Bloom-held or rogue space, or of your own side', () => {
  for (const [you, territory] of [['hegemony', { kind: 'rival', sides: ['bloom'] }], ['compact', { kind: 'open', sides: ['rogue'] }], ['compact', { kind: 'yours', sides: ['bloom'] }], ['hegemony', { kind: 'yours', sides: ['hegemony'] }]]) {
    for (let seed = 1; seed <= 200; seed++) assert.equal(plan(seed, 9, { territory, you }).reduce((n, g) => n + has(g), 0), 0, `${you} in ${territory.kind}`);
  }
});

/** A sector of theirs flown by nobody, of the first seed from `from` whose `wave`th wave has a destroyer. */
const sectorWith = (wave, { from = 1, number = 8, change = {} } = {}) => {
  for (let seed = from; ; seed++) {
    const sim = squadronSim({ side: 'compact', number, wing: 0, seed, ...change });
    if (sim.waves[wave] && has(sim.waves[wave])) return { sim, seed };
  }
};

test('it jumps in where there is room for it, and the wave waits for it', () => {
  for (let k = 0, from = 1; k < 6; k++) {
    const { sim, seed } = sectorWith(0, { from });
    from = seed + 1;
    let it = null;
    for (let t = 0; t < 90 && !it; t += DT) {
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      sim.step(DT, controls(sim));
      it = sim.enemies.find((e) => isDestroyer(e.role));
    }
    assert.ok(it, `seed ${seed}: it comes`);
    assert.ok(it.arrival > 0 && sim.drainEvents().some((e) => e.type === 'warpIn' && e.id === it.id), `seed ${seed}: out of a jump`);
    assert.equal(it.side, 'hegemony');
    assert.equal(it.wave, 0);
    const near = [sim.player, ...sim.enemies].filter((e) => e !== it && !e.mount).map((e) => e.flight.position.distanceTo(it.flight.position));
    assert.ok(Math.min(...near) > 170, `seed ${seed}: ${Math.min(...near).toFixed(0)} from the nearest ship`);
    for (const e of sim.enemies) if (e !== it) e.alive = false;
    for (let t = 0; t < 20; t += DT) {
      for (const e of sim.enemies) if (e !== it && !e.mount && e.carrier !== it.id) e.alive = false;
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      sim.step(DT, controls(sim));
    }
    assert.ok(sim.waveIndex === 0 && !sim.cleared, `seed ${seed}: its wave is not over while it stands`);
  }
});

test('the sector says from its start whose destroyers are to come, so that the picture has them ready', () => {
  let some = 0, none = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const sim = sectorSim({ navy: seed % 2 ? 'hegemony' : 'compact', number: 9, seed, destroyers: true }), sides = new Set(sim.waves.flat().filter((g) => isDestroyer(g.role)).map((g) => g.side));
    assert.deepEqual(sim.destroyersDue, [...sides], `seed ${seed}`);
    sides.size ? some++ : none++;
  }
  assert.ok(some >= 10 && none >= 5, `${some} with, ${none} without`);
});

test('no rival flight comes with it, a trap leaves it whole and its first wave has none, and a sector with the switch off has none', () => {
  const it = { role: 'destroyerhegemony', count: 1, side: 'hegemony' }, wave = [it, { role: 'dart', count: 2, side: 'hegemony' }], pilot = { id: 'a', side: 'hegemony' };
  assert.equal(drawFlight(createRng(1), 9, [[it]], { cast: [pilot], due: ['a'], forced: false }), null, 'a flight needs another group to come on');
  assert.deepEqual(drawFlight(createRng(1), 9, [wave], { cast: [pilot], due: ['a'], forced: false }).waves[0].map((g) => Boolean(g.flight)), [false, true]);
  assert.deepEqual(lighten([[it], [it, { role: 'dart', count: 1, side: 'hegemony' }]], 0), [[it], [it]], 'the claws left out take none of it');
  let out = 0, snared = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0), sector: 9, boss: null, planet: false, twist: null, territory: { kind: 'rival', sides: ['hegemony'] } };
    const { sector, ...rest } = sectorOptions(run), ship = shipStats({ ...startingProgress(1), side: 'compact' }, 'wayfarer');
    const sim = (change) => createSim({ ship, ...rest, sector: { ...sector, ...change } });
    assert.ok(sim({}).waves.every((w) => w.every((g) => !isDestroyer(g.role) || !g.flight)), `seed ${seed}: nobody flies on it`);
    assert.equal(sim({ destroyers: false }).waves.reduce((n, g) => n + has(g), 0), 0);
    if (sim({}).waves.some(has)) out++;
    const trapped = sim({ snared: true }).waves;
    assert.equal(has(trapped[0]), 0, `seed ${seed}: none in the wave the trap had`);
    if (trapped.some(has)) snared++;
  }
  assert.ok(out > 25 && snared > 20, `${out}, and ${snared} after a trap, of 60`);
});
