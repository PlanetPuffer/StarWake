// The difficulty curve's bands (see the spec, docs/superpowers/specs/2026-11-24-difficulty-curve-design.md, "The
// bands"): every sector to 15 against a stock and a maxed Wayfarer, each a multiple of a stock Wayfarer in sector 3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { difficulty, waveCount, waveSize } from '../src/sim/run.js';
import { MAXED, NO_SHIFT, REFERENCE_SECTOR, STOCK, bossSoak, cost, sectorWaves } from './curvekit.js';

const LAST = 15;
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const model = sectors.map((s) => {
  const waves = sectorWaves(s), boss = bossSoak(s);
  return { s, stock: cost(s, STOCK, { waves, boss }), maxed: cost(s, MAXED, { waves, boss }) };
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
