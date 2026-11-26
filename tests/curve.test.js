// The difficulty curve's bands (see the spec, docs/superpowers/specs/2026-11-24-difficulty-curve-design.md, "The
// bands"): every sector to 15 against a stock and a maxed Wayfarer, each a multiple of a stock Wayfarer in sector 3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import {
  AIM_TIME, BUZZ_CLOSE, BUZZ_CONTACT, BUZZ_DASH, BUZZ_FLOOR, BUZZ_GRIND, BUZZ_ORBIT, BUZZ_TELL, FRIGATE_RELOAD, JELLY_PULSE, JELLY_WAVE, LAY_TIME, LUNGE_TIME, MIMIC_GAP, MINE_GAP, ROLE_STATS, RUN_UP, SCAVENGER_SPEW, SHOAL_EVERY, SHOAL_RUN, SHOAL_SIZE,
  SHOAL_TELL, SNIPER_REST, SPORE_LIFE,
} from '../src/sim/ai.js';
import { difficulty, planWaves, waveCount, waveSize } from '../src/sim/run.js';
import {
  BITE_DAMAGE, ENEMY_MINE, ENEMY_MISSILE, FIN_NIP, LEECH_DRAIN, RAMMER_BLAST_DAMAGE, SNIPE_DAMAGE, SPORE_DAMAGE,
} from '../src/sim/world.js';
import { GUNNED, LANDS, MAXED, NO_SHIFT, REFERENCE_SECTOR, STOCK, THREAT, bossSoak, cost, groupCost, pilot, sectorWaves } from './curvekit.js';
import { SIDES, SIDE_IDS } from '../src/sim/sides.js';

const LAST = 15;
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const model = sectors.map((s) => {
  const waves = sectorWaves(s), boss = bossSoak(s);
  return { s, waves, boss, stock: cost(s, STOCK, { waves, boss }), maxed: cost(s, MAXED, { waves, boss }) };
});
const at = (s) => model[s - 1];
const ref = at(REFERENCE_SECTOR).stock;
const x = (v, r) => v / r; // as a multiple of the reference
const fix = (v, d = 2) => v.toFixed(d).padStart(7);

test('the curve, sector by sector (as multiples of a stock Wayfarer in sector 3)', (t) => {
  t.diagnostic(`reference: work ${ref.work.toFixed(0)}, kill time ${ref.killTime.toFixed(1)} s, attrition ${ref.attrition.toFixed(3)}`);
  t.diagnostic('sector    work  threat  boss  | stock kill  attr | maxed kill  attr');
  for (const { s, stock, maxed } of model) {
    t.diagnostic(`${String(s).padStart(6)} ${fix(x(stock.work, ref.work))} ${fix(x(stock.threat, ref.threat))} ${fix(x(stock.bossWork, ref.work), 1)} |`
      + ` ${fix(x(stock.killTime, ref.killTime))} ${fix(x(stock.attrition, ref.attrition))} | ${fix(x(maxed.killTime, ref.killTime))} ${fix(x(maxed.attrition, ref.attrition))}`);
  }
  assert.ok(ref.work > 0 && ref.attrition > 0);
});

test('sectors 1–6 are unchanged: wave sizes and the hull and damage multipliers', () => {
  for (let s = 1; s <= 6; s++) {
    for (let w = 0; w < waveCount(s); w++) assert.equal(waveSize(s, w), Math.min(18, Math.round(4 + 1.2 * (s - 1) + 1.5 * w)), `sector ${s} wave ${w}`);
    assert.deepEqual(difficulty(s), { hull: Math.min(2.5, 1 + 0.12 * (s - 1)), damage: Math.min(2, 1 + 0.06 * (s - 1)) }, `sector ${s}`);
  }
});

/** FNV-1a of sector `s`'s plans (waves and lone elites, and with `kits` their kits) over a few seeds, every environment and twist. */
function planDigest(s, kits) {
  let h = 0x811c9dc5;
  for (const env of [null, ...ENVIRONMENTS]) for (const twist of [null, 'elite', 'bounty']) for (let seed = 0; seed < 12; seed++) {
    const plan = planWaves(createRng(seed).fork('waves'), s, env, { twist, eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits') });
    for (const c of JSON.stringify(plan, (k, v) => (k === 'kit' && !kits ? undefined : v))) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  }
  return h.toString(16);
}

test('sectors 1–6 keep their plans: 1–4 as before the curve (digests from that build), 5 since pulse drones joined, 6 since scavengers and buzzsaws did; their kits as drawn group by group', () => {
  // Sector 5 re-pinned when pulse drones joined its waves, sector 6 when scavengers and then buzzsaws joined (the small
  // machines design): new roles, not the curve's change. Sectors 1–4 are the curve's build's.
  assert.deepEqual(sectors.slice(0, 6).map((s) => planDigest(s, false)), ['a36079af', 'd6e49e78', 'cde9b9e', '699f4591', 'abd12e92', 'dee9f5d9']);
  // Kits are drawn group by group from forks of the kits stream since the backlog fixes (a lone elite shifts no other
  // group's kit), so these come from that build (sector 6's re-pinned with its machines).
  assert.deepEqual(sectors.slice(0, 6).map((s) => planDigest(s, true)), ['c11d5c61', '7082fc10', '877dc167', '6a65bdf1', 'f9a2467', '511072b7']);
});

test('the model counts each ship\'s threat once: a shoal by its fins\' nips, a dart pack by its darts', () => {
  const shoal = groupCost({ role: 'needlefin', count: 1 });
  assert.ok(Math.abs(shoal.threat - ((SHOAL_SIZE * FIN_NIP) / (SHOAL_EVERY + SHOAL_TELL + SHOAL_RUN)) * 0.5) < 1e-9, `a shoal deals ${shoal.threat}/s`);
  assert.ok(Math.abs(groupCost({ role: 'dart', count: 3 }).threat - 3 * groupCost({ role: 'dart', count: 1 }).threat) < 1e-9);
  assert.equal(shoal.slots, 2);
});

test("the threat table is the sim's own numbers: a cycle's damage over the cycle's length, times the share that lands", () => {
  const mid = ([lo, hi]) => (lo + hi) / 2;
  const want = {
    rammer: (RAMMER_BLAST_DAMAGE / RUN_UP) * LANDS.blast,
    sniper: (SNIPE_DAMAGE / (AIM_TIME + mid(SNIPER_REST))) * LANDS.beam,
    minelayer: ((ENEMY_MINE.damage * Math.ceil(LAY_TIME / MINE_GAP)) / (LAY_TIME + RUN_UP)) * LANDS.mine, // the first mine as the lay starts
    frigate: ((2 * ENEMY_MISSILE.damage) / mid(FRIGATE_RELOAD)) * LANDS.missile,
    leech: LEECH_DRAIN * LANDS.latch,
    jelly: (JELLY_WAVE.damage / JELLY_PULSE) * LANDS.ring,
    spore: (SPORE_DAMAGE / (SPORE_LIFE / 2)) * LANDS.contact,
    mimic: (BITE_DAMAGE / (MIMIC_GAP + LUNGE_TIME)) * LANDS.contact,
    pulsedrone: (ROLE_STATS.pulsedrone.wave.damage / ROLE_STATS.pulsedrone.pulse.every) * LANDS.ring,
    scavenger: ((ROLE_STATS.scavenger.spew.damage * ROLE_STATS.scavenger.spew.count) / SCAVENGER_SPEW) * LANDS.bolt,
    buzzsaw: ((BUZZ_CONTACT.damage * (BUZZ_GRIND / BUZZ_CONTACT.rest)) / ((BUZZ_ORBIT - BUZZ_FLOOR) / BUZZ_CLOSE + BUZZ_TELL + BUZZ_DASH)) * LANDS.contact,
  };
  for (const [role, dps] of Object.entries(want)) assert.ok(Math.abs(THREAT[role] - dps) < 1e-9, `${role}: ${THREAT[role]} against the sim's ${dps}`);
});

test('a maxed Wayfarer can clear every sector to 12: attrition at most 1.5× the reference, kill time at most 1.8×', () => {
  for (let s = 1; s <= 12; s++) {
    const { maxed } = at(s);
    assert.ok(x(maxed.attrition, ref.attrition) <= 1.5, `sector ${s}: attrition ${x(maxed.attrition, ref.attrition).toFixed(2)}×`);
    assert.ok(x(maxed.killTime, ref.killTime) <= 1.8, `sector ${s}: kill time ${x(maxed.killTime, ref.killTime).toFixed(2)}×`);
  }
});

test('deeper, looser: to sector 15 a maxed Wayfarer\'s attrition stays at most 2× the reference, its kill time 2.1×', () => {
  for (let s = 13; s <= LAST; s++) {
    const { maxed } = at(s);
    assert.ok(x(maxed.attrition, ref.attrition) <= 2, `sector ${s}: attrition ${x(maxed.attrition, ref.attrition).toFixed(2)}×`);
    assert.ok(x(maxed.killTime, ref.killTime) <= 2.1, `sector ${s}: kill time ${x(maxed.killTime, ref.killTime).toFixed(2)}×`);
  }
});

// From sector 6 on: each step out of it. The step into it (about 29%) is the sectors 1–6 the curve leaves as they are.
test('no wall: past sector 6 each sector\'s maxed attrition is at most 8% above the sector before', () => {
  for (let s = 7; s <= LAST; s++) {
    const step = at(s).maxed.attrition / at(s - 1).maxed.attrition;
    assert.ok(step <= 1.08, `sector ${s}: ${((step - 1) * 100).toFixed(1)}% above sector ${s - 1}`);
  }
});

test('still harder: sector 12 costs a maxed Wayfarer more than sector 6', () => {
  assert.ok(at(12).maxed.attrition > at(6).maxed.attrition);
});

test('the mix earns its place: sector 12\'s maxed attrition is at least 5% above the same sector without its mix shift', () => {
  const plain = cost(12, MAXED, { waves: sectorWaves(12, { shift: NO_SHIFT }) });
  const gain = at(12).maxed.attrition / plain.attrition;
  assert.ok(gain >= 1.05, `the mix shift adds ${((gain - 1) * 100).toFixed(1)}%`);
});

test('upgrades matter: a stock Wayfarer\'s attrition in sector 8 is at least 3× the reference', () => {
  assert.ok(x(at(8).stock.attrition, ref.attrition) >= 3, `${x(at(8).stock.attrition, ref.attrition).toFixed(2)}×`);
});

test("the gun tracks leave the curve standing: sector 12 costs a Wayfarer maxed with its guns maxed too at least the reference's attrition", () => {
  const gunned = cost(12, GUNNED, { waves: sectorWaves(12), boss: bossSoak(12) });
  assert.ok(GUNNED.dps > MAXED.dps, 'the gun tracks add damage per second');
  assert.ok(x(gunned.attrition, ref.attrition) >= 1, `sector 12: attrition ${x(gunned.attrition, ref.attrition).toFixed(2)}× the reference`);
});

// The sides design: every band holds for both playable sides, each pilot flying in its side's refit, measured
// against the curve's own reference (a stock Wayfarer with no side), so a refit can neither carry nor sink the curve.
for (const side of SIDE_IDS) {
  test(`the bands hold flying for the ${SIDES[side].short}: its refit against the unaligned reference`, (t) => {
    const stock = pilot(1, 1, side), maxed = pilot(5, 1, side), gunned = pilot(5, 5, side);
    const of = sectors.map((s) => ({ stock: cost(s, stock, { waves: at(s).waves, boss: at(s).boss }), maxed: cost(s, maxed, { waves: at(s).waves, boss: at(s).boss }) }));
    const on = (s) => of[s - 1];
    t.diagnostic(`${side}: stock dps ×${(stock.dps / STOCK.dps).toFixed(3)}, effective hull ×${(stock.hull / STOCK.hull).toFixed(3)}; sector 12 maxed attrition ${x(on(12).maxed.attrition, ref.attrition).toFixed(2)}×`);
    for (let s = 1; s <= LAST; s++) {
      const [attr, kill] = s <= 12 ? [1.5, 1.8] : [2, 2.1];
      assert.ok(x(on(s).maxed.attrition, ref.attrition) <= attr, `sector ${s}: attrition ${x(on(s).maxed.attrition, ref.attrition).toFixed(2)}×`);
      assert.ok(x(on(s).maxed.killTime, ref.killTime) <= kill, `sector ${s}: kill time ${x(on(s).maxed.killTime, ref.killTime).toFixed(2)}×`);
    }
    for (let s = 7; s <= LAST; s++) assert.ok(on(s).maxed.attrition / on(s - 1).maxed.attrition <= 1.08, `sector ${s}: a wall`);
    assert.ok(on(12).maxed.attrition > on(6).maxed.attrition, 'sector 12 is harder than sector 6');
    assert.ok(x(on(8).stock.attrition, ref.attrition) >= 3, `upgrades matter: stock sector 8 at ${x(on(8).stock.attrition, ref.attrition).toFixed(2)}×`);
    const g = cost(12, gunned, { waves: at(12).waves, boss: at(12).boss });
    assert.ok(x(g.attrition, ref.attrition) >= 1, `the gun tracks leave the curve standing: ${x(g.attrition, ref.attrition).toFixed(2)}×`);
  });
}
