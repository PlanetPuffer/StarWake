// What the hangar's Capital tab and the run's end say of your capital ship (src/ui/capitalmodel.js; the capital tab's
// design, §8): its four parts whole or broken, what a broken one costs you and what fixing it does, and the run-over
// screen's one line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capitalLine, capitalTab } from '../src/ui/capitalmodel.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { mergeSummary } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';

const flying = (side, broken = [], credits = 5000) => ({ ...startingProgress(1), side, credits, capitals: broken.length ? { [side]: { broken } } : {} });

test("flying for no side there is no capital ship, and the tab says how to have one", () => {
  assert.deepEqual(capitalTab(flying(null), null), { design: null, note: 'Choose a side to have a capital ship.' });
});

test('a whole ship: its name, four whole parts, nothing to fix and no word of crews', () => {
  for (const [side, design, name] of [['compact', 'meridian', 'Meridian'], ['hegemony', 'bastion', 'Bastion']]) {
    const m = capitalTab(flying(side), null);
    assert.deepEqual([m.design, m.name, m.sub, m.fixAll], [design, name, null, null]);
    assert.deepEqual(m.parts.map((p) => [p.id, p.name, p.state]), [['bays', 'Bays', 'Whole'], ['defences', 'Defences', 'Whole'], ['engines', 'Engines', 'Whole'], ['decks', 'Decks', 'Whole']]);
    assert.deepEqual(m.chosen, { id: 'bays', name: 'Bays', line: 'Nothing to fix.', fix: null });
  }
});

test('a broken part says what it costs you and what its fix does; the tab opens on the first broken one', () => {
  const m = capitalTab(flying('compact', ['defences']), null);
  assert.equal(m.sub, 'Clear two sectors and crews mend the defences.');
  assert.deepEqual(m.parts.filter((p) => p.broken).map((p) => [p.id, p.state]), [['defences', 'Broken']]);
  assert.deepEqual(m.chosen, { id: 'defences', name: 'Defences', line: 'Its shields and guns start your next battle damaged.', fix: { price: 800, afford: true } });
  assert.equal(m.fixAll, null, 'one broken: its own button does');
  const line = (id) => capitalTab(flying('compact', [id]), id).chosen.line;
  assert.equal(line('bays'), 'You can send one order fewer each sector.');
  assert.equal(line('engines'), 'It joins you less often.');
  assert.equal(line('decks'), 'Repair and rearm aboard cost half as much again.');
});

test('two or more broken: Fix all is their price together; the part chosen stays chosen; short of credits says so', () => {
  const m = capitalTab(flying('hegemony', ['bays', 'defences', 'decks'], 1000), 'decks');
  assert.equal(m.sub, 'Clear two sectors and crews mend the bays.');
  assert.deepEqual(m.fixAll, { price: 2400, afford: false });
  assert.deepEqual([m.chosen.id, m.chosen.fix], ['decks', { price: 800, afford: true }]);
  assert.equal(capitalTab(flying('hegemony', ['bays', 'decks']), 'engines').chosen.line, 'Nothing to fix.', 'a whole one may be chosen too');
});

test("the Bloom's Hive-ark heals itself: shown, with nothing to fix", () => {
  assert.deepEqual(capitalTab(flying('bloom'), null), { design: 'hiveark', name: 'Hive-ark', note: 'It heals itself: nothing to fix.' });
});

test("the run's end names what is broken in one line, and nothing for a whole ship", () => {
  assert.equal(capitalLine(null), null);
  assert.equal(capitalLine({ design: 'meridian', broken: ['bays'] }), 'Meridian: bays broken');
  assert.equal(capitalLine({ design: 'bastion', broken: ['bays', 'defences'] }), 'Bastion: bays and defences broken');
  assert.equal(capitalLine({ design: 'bastion', broken: ['bays', 'defences', 'engines', 'decks'] }), 'Bastion: bays, defences, engines and decks broken');
  const saved = mergeSummary({ sector: 3, score: 100, best: 200, capital: { design: 'meridian', broken: ['bays', 'defences'] } });
  assert.equal(summaryModel(saved).capital, 'Meridian: bays and defences broken');
  assert.equal(summaryModel(mergeSummary({ sector: 3, score: 100, best: 200 })).capital, null);
});
