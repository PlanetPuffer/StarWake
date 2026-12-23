// What holds of a brood beside the bands (tests/broodbands.js, run by broodbands-*.test.js): every mix is flown there,
// each of the Bloom's abilities stays worth a navy's rung with a full one, and a brood costs no credits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilitiesOf } from '../src/sim/arsenal.js';
import { BROOD_SIZE, STAGES } from '../src/sim/brood.js';
import { SOLO } from '../src/sim/sectormix.js';
import { fillTerritory } from '../src/sim/territory.js';
import { armedCost, pilot, sectorCredits } from './curvekit.js';
import { MIXES, heldAt } from './broodbands.js';

test('the mixes are every one', () => assert.equal(MIXES.length, 34));

/** What a maxed pilot flying for `side` gains in sector 12 from ability `id`, a full elder or grown brood beside a Bloom one. */
const gain = (side, id, finale, brood = []) => {
  const held = { territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), mix: SOLO, finale };
  const at = (fit) => armedCost(12, pilot(5, 1, side, 'pulse', fit), held, 0, false, [], brood).attrition;
  return at({}) / at({ ability: id });
};
test("each of the Bloom's abilities is worth what a navy's rung is, within 5%, with a full brood flying", (t) => {
  for (const finale of [false, true]) {
    for (const stage of STAGES) {
      abilitiesOf('bloom').forEach((id, k) => {
        const bloom = gain('bloom', id, finale, Array(BROOD_SIZE).fill(stage));
        const navies = ['compact', 'hegemony'].map((side) => gain(side, abilitiesOf(side)[k], finale));
        t.diagnostic(`${stage}${finale ? ' boss-less' : ''} rung ${k + 1}: ${id} ×${bloom.toFixed(3)} (${navies.map((n) => n.toFixed(3)).join(', ')})`);
        assert.ok(bloom > 1 && navies.some((n) => Math.abs(bloom / n - 1) <= 0.05), `${stage} rung ${k + 1}: ×${bloom.toFixed(3)} against ${navies.map((n) => n.toFixed(3))}`);
      });
    }
  }
});

test('a brood costs no credits: a sector pays at least what it pays a pilot alone', () => {
  const p = pilot(5, 1, 'bloom');
  for (const s of [3, 8, 12]) {
    const held = heldAt('rival1')[0];
    for (const brood of [['grown', 'grown'], ['elder', 'elder', 'elder']]) {
      const alone = sectorCredits(s, p, held, { you: 'bloom' }), with_ = sectorCredits(s, p, held, { brood });
      assert.ok(with_ >= alone * 0.95 && with_ <= alone * 1.4, `sector ${s}, ${brood.join(' ')}: ${with_} against ${alone}`);
    }
  }
});
