import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { bossStats } from '../src/sim/stages.js';
import { BOSS_PHASES, isShut } from '../src/sim/boss.js';
import { BOSS_CLEAR_SHARE, BOSS_WEIGHT, bossPay } from '../src/sim/bosspay.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { PRICES, SHIP_IDS } from '../src/sim/progress.js';
import { ROGUE_FROM } from '../src/sim/roguecard.js';
import { bossPool } from '../src/sim/run.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, POINTS, createSim } from '../src/sim/world.js';
import { DT, controls, landed, openDoors, run } from './simkit.js';
import { SPEC_COMBO, runCredits, sectorCredits, shipMaxCost } from './economykit.js';

/** The first sector whose pool holds `role`. */
const joins = (role) => Array.from({ length: 20 }, (_, i) => i + 1).find((s) => bossPool(s).includes(role)) ?? ({ greatgate: 8, barge: ROGUE_FROM })[role]; // (the story's last and the rogues' own: in no pool)
const ofType = (events, type) => events.filter((e) => e.type === type);
const hold = (sim) => () => controls(sim);

/** Every role that can fly as a stage boss: every boss a sector draws, every boss the Encounters tab lists, spawnBoss's default, and the story's last, which is in neither. */
const BOSS_ROLES = [...new Set([...bossPool(Infinity), ...ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids, 'carrier', 'greatgate'])];

/** The owner's bands (credits at ×1 for a boss's whole take), by the sectors each holds for. */
const BANDS = [[[1, 2], 150, 250], [[4, 5], 400, 500], [[8], 700, 900]];

test('every boss role has a weight, and nothing else does: a new boss must opt in', () => {
  for (const role of BOSS_ROLES) {
    assert.ok(Object.hasOwn(BOSS_WEIGHT, role), `${role} has no weight in BOSS_WEIGHT`);
    assert.ok(BOSS_WEIGHT[role] >= 0 && BOSS_WEIGHT[role] <= 1, `${role}: ${BOSS_WEIGHT[role]}`);
  }
  assert.deepEqual(Object.keys(BOSS_WEIGHT).filter((r) => !BOSS_ROLES.includes(r)), [], 'a weight for a role that is no boss');
  assert.throws(() => bossPay('dart', 1), /no weight/);
});

test('the weights follow the bosses\' toughness: the order each joins the pool, the dreadnought above the carrier, the Arsenal between the Devilfish and the Storm Fort', () => {
  const ladder = ['carrier', 'dreadnought', 'devilfish', 'arsenal', 'stormfort', 'barge', 'droneswarm', 'maelstrom', 'ghost', 'ovarch', 'organ', 'prism', 'ironmaw', 'greatgate'];
  assert.deepEqual([...BOSS_ROLES].sort((a, b) => BOSS_WEIGHT[a] - BOSS_WEIGHT[b]), ladder);
  assert.deepEqual([BOSS_WEIGHT.carrier, BOSS_WEIGHT.ironmaw], [0, 1], 'the weakest at the bottom of each band, the toughest at the top');
  const hp = (role) => bossStats(role, 1).hull + bossStats(role, 1).shield;
  assert.ok(hp('dreadnought') > hp('carrier'), 'the tie at sector 1 broken by hull');
});

test('a boss pays within its sector\'s band, the tougher more, and the band reaches each of its sectors', () => {
  for (const [sectors, lo, hi] of BANDS) {
    for (const s of sectors) {
      const pays = bossPool(s).map((role) => bossPay(role, s));
      for (const [i, role] of bossPool(s).entries()) assert.ok(pays[i] >= lo && pays[i] <= hi, `${role} in sector ${s} pays ${pays[i]}, outside ${lo}–${hi}`);
    }
  }
  for (let s = 1; s <= 12; s++) {
    const pays = [...BOSS_ROLES].sort((a, b) => BOSS_WEIGHT[a] - BOSS_WEIGHT[b]).map((role) => bossPay(role, s));
    for (let i = 1; i < pays.length; i++) assert.ok(pays[i] >= pays[i - 1], `sector ${s}: ${pays}`);
  }
  assert.deepEqual([bossPay('carrier', 1), bossPay('ironmaw', 8)], [150, 900], 'the band\'s ends');
  assert.equal(bossPay('arsenal', 4), 431, 'the Arsenal, half a step under the Storm Fort');
});

test('between the bands the pay rises evenly, and past sector 8 it keeps the growth from 5 to 8', () => {
  for (const role of BOSS_ROLES) {
    const pay = (s) => bossPay(role, s);
    assert.ok(Math.abs(pay(3) - (pay(2) + pay(4)) / 2) <= 1, `${role}: sector 3`);
    assert.ok(Math.abs(pay(6) - (2 * pay(5) + pay(8)) / 3) <= 1 && Math.abs(pay(7) - (pay(5) + 2 * pay(8)) / 3) <= 1, `${role}: sectors 6–7`);
    const step = (pay(8) - pay(5)) / 3;
    for (const s of [9, 10, 12]) assert.ok(Math.abs(pay(s) - (pay(8) + step * (s - 8))) <= 2, `${role}: sector ${s}`);
  }
});

test('each band is about one upgrade level of the hangar: from one level\'s cheapest to the next level\'s dearest', () => {
  const level = (i) => [PRICES.level[i], PRICES.track[i], PRICES.gunTrack[i]]; // index i buys level i + 2
  BANDS.forEach(([sectors, lo, hi], n) => {
    const from = Math.min(...level(n)), to = Math.max(...level(n + 1));
    assert.ok(lo >= from && hi <= to, `sectors ${sectors}: ${lo}–${hi} is not within level ${n + 2}–${n + 3}'s ${from}–${to}`);
  });
});

test('bosses are at most about 30% of a clearing 5-sector run\'s credits (at ×1, where their share is greatest)', () => {
  const r = runCredits(5);
  assert.ok(r.boss / r.total <= 0.3, `bosses are ${(100 * r.boss / r.total).toFixed(1)}% of ${Math.round(r.total)}`);
});

test('a whole ship (every track, slot and unlock) is two to four good runs, at the economy\'s own combo assumption', () => {
  for (const combo of SPEC_COMBO) {
    const good = runCredits(5, { combo }).total; // a good run clears five sectors (the top of the mid-game's 3–5)
    for (const id of SHIP_IDS) {
      const runs = shipMaxCost(id) / good;
      assert.ok(runs >= 2 && runs <= 4, `${id} at ×${combo}: ${runs.toFixed(2)} runs of ${Math.round(good)}`);
    }
  }
  assert.equal(shipMaxCost('wayfarer'), 17800, 'the ships design\'s own table');
  assert.equal(shipMaxCost('mattock'), 21000);
});

test('a first purchase is affordable after one or two runs', () => {
  const first = Math.min(PRICES.level[0], PRICES.track[0], PRICES.gunTrack[0], ...Object.values(PRICES.unlock));
  const one = sectorCredits(1);
  assert.ok(one.total >= first, `a run clearing sector 1 banks ${Math.round(one.total)}`);
  assert.ok(2 * (one.kills + one.chips) >= first, 'two runs that die before sector 1\'s boss'); // no clear, no boss, none of its chips
});

/**
 * Sector `s` flown to its stage boss of `role`, then each of the boss's parts and the boss itself (a boss that shatters
 * through its ships, as a fight goes) destroyed by a player blast on it, all inside one combo (a dart first starts
 * it). Returns the sim, the boss's and its parts' kill events, the sector-clear event and the combo at the end.
 */
function killBoss(role, s) {
  const sim = createSim({ seed: 5, environment: 'belt', sector: { number: s, boss: role } });
  sim.invincible = true;
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, hold(sim));
    sim.skipWave();
    run(sim, DT, hold(sim));
  }
  run(sim, BOSS_DELAY + 0.1, hold(sim));
  const boss = openDoors(landed(sim.boss));
  assert.equal(boss?.role, role);
  const events = [];
  const blow = (ship) => { // a player mine set off on it, its blast just its own size
    for (const e of sim.enemies) e.stun = 1e9;
    sim.ordnance.spawn({ kind: 'mine', pos: ship.flight.position.clone(), vel: new Vector3(), damage: 1e9, blast: ship.radius * 0.5, fuse: 400, arm: 0, life: 5, owner: 'player' });
    for (let i = 0; i < 30 && ship.alive; i++) events.push(...run(sim, DT, hold(sim)));
    events.push(...run(sim, DT * 2, hold(sim))); // the director clears the sector the step after
  };
  blow(sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -60))));
  const killable = (p) => p.alive && ROLE_STATS[p.role].relay === undefined;
  boss.dmg.floor = 1; // the blasts on its parts leave its hull as it is (see damage.js)
  for (let tries = 0; tries < 160 && boss.parts.some(killable); tries++) {
    const next = boss.parts.find((p) => killable(p) && (!p.hidden || p.mount.free) && !isShut(p)); // a dark command drone is hurt all the same
    if (next) blow(next);
    else { // the rest are shut: on to the stage they guard
      boss.dmg.hull = BOSS_PHASES[role][boss.phase].at * boss.dmg.hullMax;
      sim.updateBossPhase();
    }
  }
  boss.dmg.floor = 0;
  const shatter = ROLE_STATS[role].shatter;
  if (shatter) { // into its shattering phase, and on until it breaks, then its ships, the last taking it down
    boss.dmg.hull = 0.9 * BOSS_PHASES[role].find((p) => p.shatters).at * boss.dmg.hullMax;
    sim.updateBossPhase();
    for (let i = 0; i < (shatter.whole + 1) / DT && !boss.split; i++) {
      for (const e of sim.enemies) e.stun = 1e9;
      events.push(...run(sim, DT, hold(sim)));
    }
    assert.ok(boss.split, `${role}: it never shattered`);
    for (let tries = 0; tries < 30 && boss.alive; tries++) blow(boss.split.bodies.find((x) => x.alive));
  }
  boss.dmg.hull = Math.min(boss.dmg.hull, 1); // its last point: no blow takes a boss past its phase marks (see staying.js)
  for (let tries = 0; tries < 30 && boss.alive; tries++) blow(boss);
  assert.equal(boss.alive, false, `${role}: the boss survived`);
  const kills = ofType(events, 'kill').filter((k) => k.role !== 'dart');
  return { sim, kills, clear: ofType(events, 'sectorClear')[0], combo: sim.combo };
}

test("a boss's whole take, its kill, all its parts and its share of the clear, is its pay at ×1, whatever combo is running", () => {
  for (const role of BOSS_ROLES) {
    for (const s of [joins(role), 8]) {
      const { kills, clear } = killBoss(role, s);
      const take = kills.reduce((n, k) => n + k.points, 0) + clear.boss;
      assert.ok(Math.abs(take - 10 * bossPay(role, s)) <= kills.length + 1, `${role} in sector ${s}: ${take} for a pay of ${bossPay(role, s)}`);
      assert.equal(kills.some((k) => k.role === role), !ROLE_STATS[role].bodies, `${role}: its own kill scored, unless it is only its bodies, whose kills were it`);
      assert.equal(clear.boss, Math.round(10 * bossPay(role, s) * BOSS_CLEAR_SHARE), `${role}: the clear's share`);
    }
  }
});

test('a boss and its parts raise the combo and keep it running for the ordinary kills after them', () => {
  const { sim, kills, combo } = killBoss('carrier', 1);
  assert.equal(combo, Math.min(8, 1 + kills.length), 'each kill raised it');
  assert.ok(sim.comboTimer > 0, 'still running');
  const dart = sim.spawnEnemy('dart', sim.player.flight.position.clone().add(new Vector3(0, 0, -60)));
  dart.stun = 1e9;
  sim.projectiles.spawn({ pos: dart.flight.position.clone().add(new Vector3(0, 4, 0)), vel: new Vector3(0, -500, 0), damage: 1e9, owner: 'player', life: 1, radius: 0.6 });
  const [kill] = ofType(run(sim, DT * 3, hold(sim)), 'kill');
  assert.deepEqual([kill.role, kill.points], ['dart', POINTS.dart * Math.min(8, combo + 1)]);
});
