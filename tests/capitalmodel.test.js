// What the hangar's Capital tab and the run's end say of your capital ship (src/ui/capitalmodel.js; the capital tab's
// design, §8): its four parts whole, broken or improved, what a broken one costs you, what an improvement does and when it is sold, and the run-over
// screen's one line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { capitalLine, capitalTab, leftLine } from '../src/ui/capitalmodel.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { mergeSummary } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { FLARE_THROWS } from '../src/sim/capitalflares.js';
import { DECOY_THROWS } from '../src/sim/capitalguard.js';
import { CODES_LATE, FOUNDRY_EVERY, FOUNDRY_MOST, SHELTER_RATE } from '../src/sim/capitalown.js';
import { ARK_RANK, TOUGHER } from '../src/sim/capitalstate.js';
import { STANDING_RANKS } from '../src/sim/sides.js';

const flying = (side, broken = [], credits = 5000, levels = {}) => ({ ...startingProgress(1), side, credits, capitals: { [side]: { broken, levels } } });

test("flying for no side there is no capital ship, and the tab says how to have one", () => {
  assert.deepEqual(capitalTab(flying(null), null), { design: null, note: 'Choose a side to have a capital ship.' });
});

test('a whole ship: its name, four whole parts, an improvement on offer for each, and no word of crews', () => {
  for (const [side, design, name] of [['compact', 'meridian', 'Meridian'], ['hegemony', 'bastion', 'Bastion']]) {
    const m = capitalTab(flying(side), null);
    assert.deepEqual([m.design, m.name, m.sub, m.fixAll], [design, name, null, null]);
    assert.deepEqual(m.parts.map((p) => [p.id, p.name, p.state]), [['bays', 'Bays', 'Whole'], ['defences', 'Defences', 'Whole'], ['engines', 'Engines', 'Whole'], ['decks', 'Decks', 'Whole']]);
    assert.deepEqual(m.parts.map((p) => [p.level, p.most]), [[0, 3], [0, 3], [0, 3], [0, 3]]);
    assert.deepEqual(m.chosen, { id: 'bays', name: 'Bays', line: 'Ships taken aboard are ready in 4 seconds, not 9.', then: null, fix: null, improve: { price: 5000, afford: true, locked: false } });
    for (const id of ['defences', 'engines', 'decks']) assert.deepEqual(capitalTab(flying(side), id).chosen.improve, { price: 5000, afford: true, locked: false }, id);
  }
});

test('a broken part says what it costs you and what its fix does; the tab opens on the first broken one', () => {
  const m = capitalTab(flying('compact', ['defences']), null);
  assert.equal(m.sub, 'Clear two sectors and crews mend the defences.');
  assert.deepEqual(m.parts.filter((p) => p.broken).map((p) => [p.id, p.state]), [['defences', 'Broken']]);
  assert.deepEqual(m.chosen, { id: 'defences', name: 'Defences', line: 'Its shields and guns start your next battle damaged.', then: null, fix: { price: 800, afford: true }, improve: null });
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
  assert.equal(capitalTab(flying('hegemony', ['bays', 'decks']), 'engines').chosen.improve.price, 5000, 'a whole one may be chosen, and improved, too');
});

test('improvements: the first on offer, the second and third once a war is won for that side, what each does, and a part finished', () => {
  const chosen = (id, level, over = {}) => capitalTab({ ...flying('hegemony', [], 12000, { [id]: level }), ...over }, id).chosen;
  const won = { warsWon: { hegemony: 1 } };
  for (const [id, first, second, third] of [
    ['bays', 'Ships taken aboard are ready in 4 seconds, not 9.', 'Later orders cost no more than the first, and a battle takes three.', 'You launch at full speed with a full boost gauge.'],
    ['defences', 'Two shield plates stand out beside it and stop enemy fire until they break.', 'Two gun platforms stand by it and fire on enemies that come near.', 'It throws flares that blow up missiles on their way in, four times a battle.'],
    ['engines', 'Its guns, shields, bays and engines have a twentieth more hit points in a battle.', 'It throws decoys that draw bombers off, twice a battle.', 'Small drones mend one small gun or bay in each battle.'],
    ['decks', 'Pilots shot down where it flies always live, and miss one run at most.', 'Repair and rearm aboard cost half.', 'A small tug brings wrecks home for credits.'],
  ]) {
    assert.deepEqual([chosen(id, 0).line, chosen(id, 0).improve], [first, { price: 5000, afford: true, locked: false }]);
    assert.deepEqual([chosen(id, 1).line, chosen(id, 1).then, chosen(id, 1).improve], [second, 'Opens when you win a war for the Hegemony.', { price: 10000, afford: true, locked: true }]);
    assert.deepEqual([chosen(id, 1, won).line, chosen(id, 1, won).then, chosen(id, 1, won).improve], [second, null, { price: 10000, afford: true, locked: false }]);
    assert.deepEqual([chosen(id, 2).line, chosen(id, 2).then, chosen(id, 2).improve], [third, 'Opens when you win a war for the Hegemony.', { price: 10000, afford: true, locked: true }]);
    assert.deepEqual([chosen(id, 3).line, chosen(id, 3).then, chosen(id, 3).improve], [third, `${first} ${second}`, null]);
  }
  assert.deepEqual([TOUGHER, DECOY_THROWS, FLARE_THROWS], [0.05, 2, 4], 'the twentieth, the two and the four they speak of');
  assert.equal(chosen('bays', 0, { credits: 4999 }).improve.afford, false);
  assert.deepEqual(capitalTab(flying('compact', [], 0, { bays: 1, engines: 2, decks: 3 }), null).parts.map((p) => [p.state, p.level]), [['Improved once', 1], ['Whole', 0], ['Improved twice', 2], ['Finished', 3]]);
});

test('a broken part is fixed before it is improved, and what was bought for it waits', () => {
  const m = capitalTab(flying('compact', ['bays'], 90000, { bays: 1 }), null);
  assert.deepEqual([m.parts[0].state, m.parts[0].level], ['Broken', 1]);
  assert.deepEqual([m.chosen.line, m.chosen.then, m.chosen.improve], ['You can send one order fewer each sector.', 'What you improved here works again once it is whole.', null]);
  assert.equal(m.chosen.fix.price, 800);
});

test("the Bloom's Hive-ark: three parts to heal and to grow, in words of its own, the second growth for a Captain, and the upgrades only it has", () => {
  const ark = (more = {}) => ({ ...flying('bloom'), credits: 6000, ...more }), ship = (it) => ({ capitals: { bloom: { broken: [], ...it } } }), captain = { standing: { bloom: { points: STANDING_RANKS[ARK_RANK - 1] } } };
  const { own, ...m } = capitalTab(ark(), null);
  assert.deepEqual([m.design, m.name, m.words, m.sub, m.fixAll], ['hiveark', 'Hive-ark', { fix: 'Heal', improve: 'Grow' }, null, null]);
  assert.deepEqual(m.parts.map((p) => [p.name, p.state, p.level, p.most]), [['Sacs', 'Whole', 0, 2], ['Bladders', 'Whole', 0, 1], ['Gut', 'Whole', 0, 2]]);
  assert.deepEqual(m.chosen, { id: 'sacs', name: 'Sacs', line: 'Creatures taken in are ready in 4 seconds, not 9.', then: null, fix: null, improve: { price: 5000, afford: true, locked: false } });
  assert.deepEqual(own.map((u) => u.id), ['veil', 'oldcodes']);
  const hurt = capitalTab(ark(ship({ broken: ['bladders', 'gut'], levels: { bladders: 1 } })), null);
  assert.deepEqual([hurt.sub, hurt.fixAll, hurt.chosen.line, hurt.chosen.then, hurt.chosen.fix.price], ['Clear two sectors and its bladders will heal.', { price: 1600, afford: true }, 'It joins you less often.', 'What you grew here works again once it is whole.', 800]);
  const gut = (more) => capitalTab(ark({ ...ship({ levels: { gut: 1, bladders: 1 } }), ...more }), 'gut');
  assert.deepEqual([gut().chosen.line, gut().chosen.then, gut().chosen.improve.locked], ['Repair and rearm aboard cost half.', 'Opens at Captain of the Bloom.', true]);
  assert.deepEqual([gut(captain).chosen.then, gut(captain).chosen.improve], [null, { price: 10000, afford: false, locked: false }]);
  assert.deepEqual(gut().parts.map((p) => p.state), ['Whole', 'Fully grown', 'Grown once']);
  assert.equal(capitalLine({ design: 'hiveark', broken: ['sacs', 'gut'] }), 'Hive-ark: sacs and gut broken');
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

test("the upgrades only the Compact's ship has: words, price and whether they are bought; the other sides' their own, with the numbers they have", () => {
  const m = capitalTab({ ...flying('compact', ['bays'], 12000), capitals: { compact: { broken: ['bays'], own: ['shelter'] } } }, null);
  assert.deepEqual(m.own.map((u) => [u.id, u.name, u.buy]), [['shelter', 'Shelter', null], ['pullback', 'Pull-back', { price: 10000, afford: true }]]);
  assert.match(m.own[0].line, new RegExp({ 2: 'twice as fast' }[SHELTER_RATE]), 'the number it has');
  assert.equal(capitalTab(flying('compact'), null).own[1].buy.afford, false);
  const [foundry, armour, ...more] = capitalTab(flying('hegemony'), null).own;
  assert.deepEqual([foundry.id, foundry.name, armour.id, armour.name, more], ['foundry', 'Foundry', 'armour', 'Bolt-on armour', []]);
  assert.ok(foundry.line.includes(`${FOUNDRY_EVERY} seconds`) && foundry.line.includes(`${{ 3: 'three' }[FOUNDRY_MOST]} a sector`));
  assert.ok(capitalTab(flying('bloom'), null).own[1].line.includes(`${CODES_LATE} seconds`));
});

test("a part chosen on one side's ship is not kept for another's: the first broken, or the first, is", () => {
  const at = (side, picked, broken = []) => capitalTab({ ...startingProgress(1), side, capitals: { [side]: { broken } } }, picked).chosen.id;
  assert.equal(at('bloom', 'bays'), 'sacs');
  assert.equal(at('bloom', 'bays', ['gut']), 'gut');
  assert.equal(at('bloom', 'gut'), 'gut');
  assert.equal(at('compact', 'sacs'), 'bays');
});

test('leaving the Bloom, the side screen says how the ark waits; it is never met in battle', () => {
  const left = (broken) => leftLine({ ...startingProgress(1), side: 'bloom', capitals: { bloom: { broken } } }, true);
  assert.equal(left([]), 'Your Hive-ark waits as you left it, whole.');
  assert.equal(left(['gut']), 'Your Hive-ark waits as you left it, one part broken.');
  assert.equal(left(['sacs', 'bladders', 'gut']), 'Your Hive-ark waits as you left it, every part broken.');
});
