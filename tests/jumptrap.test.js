// The jump trap's rules in the run (see docs/superpowers/specs/2026-12-23-jump-trap-design.md and run.js snared).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRAP_FROM, TRAP_GAP, advanceRun, createRun, endRun, foldLeg, restartSector, routeCards, sectorOptions, snared } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { bloomHeld } from '../src/sim/territory.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { CLAW_HULL, survivorsOf } from '../src/sim/snare.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { DT, controls } from './simkit.js';

/** A stand-in for a finished sector's sim, as advanceRun reads it. */
const over = () => ({
  score: 1200, kills: 5, cleared: true, chips: 25, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, scan: 0, wing: [], beacon: null, ship: BASE_SHIP,
  player: { dmg: { hull: 80, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** The run from `seed` flown `jumps` jumps, taking a different card each, with each jump's card. */
function flown(seed, jumps) {
  let run = createRun(seed, [], 'wayfarer', 'compact');
  const out = [];
  for (let k = 0; k < jumps; k++) {
    const cards = routeCards(run), card = cards[(seed + k) % cards.length], from = run;
    run = advanceRun(run, over(), card);
    out.push({ from, card, run });
  }
  return out;
}

const simOf = (run) => createSim({ ...sectorOptions(run), tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({}) });
/** The first run from 1 up whose jump `find` picks. */
function jump(find = (j) => j.run.leg === 'trap') {
  for (let seed = 1; seed < 400; seed++) {
    const hit = flown(seed, 9).find(find);
    if (hit) return hit;
  }
  throw new Error('no such jump');
}
const groups = (waves) => waves.map((w) => w.reduce((n, g) => n + g.count, 0));

test('a trap comes from sector 4, never within 4 sectors of the last, into solo sectors no Bloom holds that are no ambush, about half the jumps that allow it', () => {
  let traps = 0, allowed = 0;
  for (let seed = 1; seed <= 300; seed++) {
    let last = 0;
    for (const { from, card, run } of flown(seed, 9)) {
      if (snared({ ...from, seed }, card)) assert.equal(run.leg, 'trap');
      const open = run.sector >= TRAP_FROM && (!last || run.sector - last >= TRAP_GAP) && !from.capital && !from.battle && !from.mix?.duel
        && card.mix.kind === 'solo' && !card.capital && !card.battle && !card.planet && card.twist !== 'ambush' && !bloomHeld(card.territory);
      if (open) allowed++;
      if (run.leg !== 'trap') {
        assert.equal(run.snared, false);
        continue;
      }
      traps++;
      assert.ok(open, `run ${seed}, sector ${run.sector}`);
      assert.equal(run.snared, true);
      last = run.sector;
    }
  }
  assert.ok(Math.abs(traps / allowed - 0.5) < 0.07, `${traps} of ${allowed}`);
});

test('the same seed flies the same traps, and a trap moves neither the sector\'s number nor its route', () => {
  assert.deepEqual(flown(11, 9).map((j) => j.run), flown(11, 9).map((j) => j.run));
  const { run } = jump();
  const folded = foldLeg(run, { ...over(), survivors: () => [], snare: {}, combo: 0, comboTimer: 0, flawless: true, loadout: {}, player: { ...over().player, flight: { boost: 0 }, modules: [] } }, 'space');
  assert.equal(folded.sector, run.sector);
  assert.equal(folded.sectorSeed, run.sectorSeed);
  assert.deepEqual(routeCards(folded).map((c) => c.sectorSeed), routeCards(run).map((c) => c.sectorSeed));
});

test('the trap flies the sector\'s first wave on you at once, round the Snare, with its three joints; the sector opens at its second with the survivors, so every wave is met once', () => {
  const { run } = jump();
  const plain = simOf({ ...run, leg: 'space', snared: false }), trap = simOf(run);
  assert.equal(trap.snare.parts.length, 3);
  assert.equal(trap.phase, 'wave');
  assert.equal(trap.waveIndex, 0);
  for (let i = 0; i < 30; i++) trap.step(DT, controls(trap));
  const fighters = trap.enemies.filter((e) => e.alive && !e.mount && !e.friendly);
  assert.ok(fighters.length > 0);
  const survivors = trap.survivors();
  assert.equal(survivors.reduce((n, g) => n + g.count, 0), groups(plain.waves)[0], 'the whole first wave, out or still to come');

  const next = foldLeg(run, trap, 'space');
  assert.equal(next.leg, 'space');
  assert.equal(next.carry.survivors.length > 0, true);
  const after = simOf(next);
  assert.equal(after.snare, null);
  assert.equal(after.waveTotal, plain.waveTotal);
  assert.ok(groups(after.waves)[1] >= groups(plain.waves)[0], 'the survivors are in the second');
  for (let i = 0; after.phase === 'arrive'; i++) after.step(DT, controls(after));
  assert.equal(after.waveIndex, 1);
});

test('a ship that leaves every fighter dead takes none to the sector', () => {
  const { run } = jump();
  const trap = simOf(run);
  trap.invincible = true;
  for (let i = 0; i < 1200; i++) {
    trap.step(DT, controls(trap));
    for (const e of trap.enemies) if (e.alive && !e.mount && !e.friendly) e.alive = false;
  }
  assert.deepEqual(trap.survivors(), []);
  assert.equal(trap.phase, 'wave', 'the gate waits on the claws, however few are left');
});

test('a snared sector pays as an ambush more; dying or restarting it there banks it at the sector picked', () => {
  const { run } = jump((j) => j.run.leg === 'trap' && !j.run.twist);
  const space = { ...run, leg: 'space' };
  const done = { ...over(), score: run.sectorScore + 1000 };
  const plain = endRun({ ...space, snared: false }, done, startingProgress(1)).summary;
  const paid = endRun(space, done, startingProgress(1)).summary;
  assert.ok(paid.credits > plain.credits, `${paid.credits} over ${plain.credits}`);
  assert.equal(endRun(run, { ...done, cleared: false }, startingProgress(1)).summary.sector, run.sector);
  assert.equal(restartSector(run).snared, false);
});

test('the sector behind a trap leaves out ships as tough as the three claws, so it costs what any other does', () => {
  const tough = (waves) => waves.reduce((n, w) => n + w.reduce((m, g) => m + g.count * (ROLE_STATS[g.role].hull + ROLE_STATS[g.role].shield), 0), 0);
  // Without a navy's destroyer: the trap's own wave never has one, so it may stand in another of the two sectors' waves (destroyersectors.test.js has it with the claws).
  const quiet = (run) => { const of = sectorOptions(run); return createSim({ ...of, sector: { ...of.sector, destroyers: false }, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({}) }); };
  let seen = 0;
  for (let seed = 1; seed < 200; seed++) {
    for (const { run } of flown(seed, 14)) {
      if (run.leg !== 'trap') continue;
      const next = { ...run, leg: 'space', carry: null };
      const plain = quiet({ ...next, snared: false }), after = quiet(next);
      assert.ok(tough(plain.waves) - tough(after.waves) >= 3 * CLAW_HULL, `run ${seed}, sector ${run.sector}: ${tough(plain.waves)} to ${tough(after.waves)}`);
      assert.deepEqual(after.waves[0], plain.waves[0], 'the trap\'s own wave is untouched');
      assert.ok(after.waves.every((w) => w.length > 0));
      seen++;
    }
    if (seen >= 40) break;
  }
  assert.ok(seen >= 40);
});

test('a husk and a risen wreck are not fighters you left: the sector takes neither', () => {
  const ship = (more) => ({ alive: true, role: 'dart', side: 'hegemony', ...more });
  const left = survivorsOf([ship(), ship({ role: 'husk', side: 'bloom' }), ship({ woken: true }), ship({ friendly: true }), ship({ alive: false })], []);
  assert.deepEqual(left.map((g) => g.role), ['dart']);
});

test('the sector steps on with the survivors in it, a Bloom border among them', () => {
  let flownSectors = 0;
  for (let seed = 1; seed < 400 && flownSectors < 6; seed++) {
    for (const { run } of flown(seed, 9)) {
      if (run.leg !== 'trap' || !run.territory?.sides.includes('bloom')) continue;
      const trap = simOf(run);
      trap.invincible = true;
      for (let t = 0; t < 8; t += DT) trap.step(DT, controls(trap));
      const next = foldLeg(run, trap, 'space'), sector = simOf(next);
      sector.invincible = true;
      for (let t = 0; t < 30; t += DT) sector.step(DT, controls(sector));
      assert.ok(next.carry.survivors.length > 0 && next.carry.survivors.every((g) => g.role !== 'husk'));
      flownSectors++;
      break;
    }
  }
  assert.equal(flownSectors, 6);
});
