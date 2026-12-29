// Your capital ship between battles (see docs/superpowers/specs/2026-12-23-capital-tab-design.md, §3, §5 and §7): what a
// battle breaks of its four parts, what its crews mend, what a fix costs, what a broken part changes, what improving one
// costs and does, and the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_PARTS } from '../src/sim/capitalparts.js';
import {
  AS_BUILT, FIX_PRICE, IMPROVE_PRICES, LEVELS_MOST, MEND_SECTORS, PART_FLOOR, TOUGHER, WHOLE_PERKS, YOUR_CAPITAL_ODDS, battleEnd, brokenBy, capitalPerks, fixCapital, homeAfter,
  OWN_PRICE, OWN_UPGRADES, buyOwn, improveCapital, launchHome, leftBeside, mended, mergeCapitals, nextLevel, partOf, shipIn, withBroken,
} from '../src/sim/capitalstate.js';
import { createRng } from '../src/core/rng.js';
import { BATTERY, BAY, COOLANT, EMITTER, ENGINE, NODE, TURRET } from '../src/sim/capitalraid.js';
import { chooseSide, mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';

const ALL = ['bays', 'defences', 'engines', 'decks'];
/** A capital with `up` and `down` parts of each role, its bar at `bar` of full. */
function capital(roles, bar = 1) {
  const parts = Object.entries(roles).flatMap(([role, [up, down]]) => [
    ...Array.from({ length: up }, () => ({ role, alive: true })), ...Array.from({ length: down }, () => ({ role, alive: false })),
  ]);
  return { alive: true, hullBar: { hp: bar * 1000, max: 1000 }, parts };
}
/** A run's ship launched with `broken` parts, improved to `levels`. */
const launched = (broken, levels = {}) => launchHome({ broken, levels });
const WHOLE = { [BAY]: [4, 0], [ENGINE]: [4, 0], [EMITTER]: [3, 0], [NODE]: [3, 0] };

test('every working part of a capital belongs to one of the four, the decks having none', () => {
  assert.deepEqual([BAY, ENGINE, TURRET, BATTERY, EMITTER, NODE, COOLANT].map((role) => partOf({ role })), ['bays', 'engines', 'defences', 'defences', 'defences', 'defences', 'defences']);
  assert.deepEqual(CAPITAL_PARTS, ALL);
});

test('a battle breaks what has half or more of it down at the end, and the decks under a quarter of the bar', () => {
  assert.deepEqual(brokenBy(capital(WHOLE)), []);
  assert.deepEqual(brokenBy(capital({ ...WHOLE, [BAY]: [3, 1] })), [], 'one bay of four is no broken part');
  assert.deepEqual(brokenBy(capital({ ...WHOLE, [BAY]: [2, 2] })), ['bays']);
  assert.deepEqual(brokenBy(capital({ ...WHOLE, [EMITTER]: [1, 2], [NODE]: [2, 1] })), ['defences'], 'its shields and fire control count together');
  assert.deepEqual(brokenBy(capital(WHOLE, 0.25)), []);
  assert.deepEqual(brokenBy(capital(WHOLE, 0.249)), ['decks']);
  assert.deepEqual(brokenBy(capital(WHOLE, 0)), ALL, 'lost: all of it');
  assert.deepEqual(brokenBy({ ...capital(WHOLE), alive: false }), ALL);
});

test('what its crews are still on counts as down, and a repair that stands as up', () => {
  const cap = capital({ ...WHOLE, [ENGINE]: [2, 2] });
  assert.deepEqual(brokenBy(cap), ['engines']);
  cap.parts.filter((p) => p.role === ENGINE && !p.alive)[0].alive = true; // repaired
  assert.deepEqual(brokenBy(cap), []);
  cap.parts.filter((p) => p.role === ENGINE)[0].mending = true;
  assert.deepEqual(brokenBy(cap), ['engines']);
});

/** A sim mid-battle: the two hull bars at `ours` and `theirs`, undecided, you alive. */
const mid = (ours, theirs, over = {}) => ({
  battleOver: null, battleLeft: null, player: { alive: true }, battleStatus: () => ({ ours: { hp: ours, max: 200 }, theirs: { hp: theirs, max: 100 } }), ...over,
});

test('an undecided battle left is lost with your bar further down than theirs, as a share; even or ahead, or dead, it is not', () => {
  assert.equal(battleEnd(mid(99, 50)), 'lost');
  assert.equal(battleEnd(mid(100, 50)), null, 'even');
  assert.equal(battleEnd(mid(101, 50)), null);
  assert.equal(battleEnd(mid(1, 100, { player: { alive: false } })), null, 'dying is not leaving');
  assert.equal(battleEnd(mid(1, 100, { battleOver: 'won' })), 'won', 'decided is decided');
});

test('a battle lost, or left while losing, breaks all; left even or ahead the defences and the decks, and whatever is down', () => {
  const home = launchHome({ broken: ['engines'], levels: { bays: 1 }, own: ['shelter'] }), battle = { rival: 'hegemony' };
  assert.deepEqual(homeAfter(home, null, { home: { cap: capital(WHOLE) } }), home, 'no battle, no harm');
  assert.deepEqual(homeAfter(home, battle, mid(99, 50)), { broken: ALL, hit: ALL, lost: true, levels: { bays: 1 }, own: ['shelter'] });
  assert.deepEqual(homeAfter(home, battle, { battleOver: 'won', battleLeft: ['bays'] }), { broken: ['bays', 'engines'], hit: ['bays'], lost: false, levels: { bays: 1 }, own: ['shelter'] }, 'what was bought is kept');
  assert.deepEqual(homeAfter(home, battle, { battleOver: 'lost', battleLeft: ALL }), { broken: ALL, hit: ALL, lost: true, levels: { bays: 1 }, own: ['shelter'] });
  const left = mid(200, 100, { home: { cap: capital({ ...WHOLE, [BAY]: [0, 4] }) } });
  assert.deepEqual(homeAfter(home, battle, left), { broken: ALL, hit: ['bays', 'defences', 'decks'], lost: false, levels: { bays: 1 }, own: ['shelter'] });
  assert.deepEqual(homeAfter(home, battle, mid(200, 100, { home: null })).hit, ['defences', 'decks'], 'left before it had arrived');
  assert.equal(homeAfter(null, battle, left), null, 'no ship of yours');
  assert.deepEqual(home, launchHome({ broken: ['engines'], levels: { bays: 1 }, own: ['shelter'] }), 'the run before is not touched');
});

test('a run that ends beside it breaks one part still whole, drawn from the run', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const home = leftBeside(launched(['bays']), 'compact', createRng(seed));
    assert.equal(home.broken.length, 2);
    assert.deepEqual(home.hit, home.broken.filter((id) => id !== 'bays'));
    seen.add(home.hit[0]);
    assert.deepEqual(home, leftBeside(launched(['bays']), 'compact', createRng(seed)));
  }
  assert.deepEqual([...seen].sort(), ['decks', 'defences', 'engines']);
  const all = launched(ALL);
  assert.equal(leftBeside(all, 'compact', createRng(1)), all, 'nothing left to break');
});

test('its crews mend one part a run, the first in order that was broken before it and not hit in it, after two sectors', () => {
  assert.deepEqual(mended(launched(ALL), MEND_SECTORS), ['defences', 'engines', 'decks']);
  assert.deepEqual(mended(launched(ALL), MEND_SECTORS - 1), ALL, 'a quick start mends nothing');
  assert.deepEqual(mended({ broken: ['bays', 'decks'], hit: ['bays'] }, 9), ['bays'], 'what this run broke is seen first');
  assert.deepEqual(mended({ broken: ['bays'], hit: ['bays'] }, 9), ['bays']);
  assert.deepEqual(mended(launched([]), 9), []);
});

/** None of the upgrades only one side's ship has. */
const NOTHING = { shelter: false, pullback: false, foundry: false, armour: false, veil: false, oldcodes: false };

test('a broken part changes the numbers it should and no other', () => {
  assert.deepEqual(WHOLE_PERKS, {
    odds: YOUR_CAPITAL_ODDS, orders: { battle: 2, sector: 3 }, flatOrders: false, quick: false, ward: false, service: 1,
    tough: 1, hulls: { bays: 1, defences: 1, engines: 1 }, guards: { plates: false, platforms: false, decoys: false }, crew: { flares: false, drones: false, tug: false }, rails: false, freeRegrow: false, sooner: 0, improved: { levels: {}, dark: [] },
    own: NOTHING,
  });
  const but = (id, over) => assert.deepEqual(capitalPerks({ broken: [id], levels: {} }), { ...WHOLE_PERKS, ...over }, id);
  but('bays', { orders: { battle: 1, sector: 1 }, hulls: { ...WHOLE_PERKS.hulls, bays: PART_FLOOR } });
  but('defences', { hulls: { ...WHOLE_PERKS.hulls, defences: PART_FLOOR } });
  but('engines', { odds: { defence: 0.6, attack: 0.3 }, hulls: { ...WHOLE_PERKS.hulls, engines: PART_FLOOR } });
  but('decks', { service: 1.5 });
  assert.equal(PART_FLOOR, 0.75);
});

test('fixing: one part or all of them, 800 each, only what is broken and only what you can pay', () => {
  const rich = { ...startingProgress(1), side: 'compact', credits: 2000, capitals: { compact: { broken: ['bays', 'decks'] }, hegemony: { broken: ['engines'] } } };
  const one = fixCapital(rich, 'decks');
  assert.deepEqual([one.ok, one.progress.credits, one.progress.capitals], [true, 2000 - FIX_PRICE, { compact: { broken: ['bays'] }, hegemony: { broken: ['engines'] } }]);
  const all = fixCapital(rich, 'all');
  assert.deepEqual([all.progress.credits, shipIn(all.progress.capitals, 'compact').broken, shipIn(all.progress.capitals, 'hegemony').broken], [400, [], ['engines']]);
  assert.equal(FIX_PRICE, 800);
  for (const [progress, part] of [[rich, 'engines'], [{ ...rich, credits: 799 }, 'bays'], [{ ...rich, credits: 1599 }, 'all'], [{ ...rich, side: 'bloom' }, 'all'], [{ ...rich, side: null }, 'bays']]) {
    assert.deepEqual(fixCapital(progress, part), { ok: false });
  }
});

test('an improvement changes the numbers it should and no other, and sleeps while its part is broken', () => {
  const but = (levels, over, broken = []) => assert.deepEqual(capitalPerks({ broken, levels }), { ...WHOLE_PERKS, improved: { levels, dark: broken }, ...over }, JSON.stringify(levels));
  but({ bays: 1 }, { quick: true });
  but({ bays: 2 }, { quick: true, flatOrders: true, orders: { battle: 3, sector: 3 } });
  but({ defences: 1 }, { guards: { plates: true, platforms: false, decoys: false } });
  but({ defences: 2 }, { guards: { plates: true, platforms: true, decoys: false } });
  but({ engines: 1 }, { tough: 1 + TOUGHER });
  but({ engines: 2 }, { tough: 1 + TOUGHER, guards: { plates: false, platforms: false, decoys: true } });
  but({ decks: 1 }, { ward: true });
  but({ decks: 2 }, { ward: true, service: 0.5 });
  const crew = (id) => ({ flares: false, drones: false, tug: false, [id]: true });
  but({ bays: 3 }, { quick: true, flatOrders: true, orders: { battle: 3, sector: 3 }, rails: true });
  but({ defences: 3 }, { guards: { plates: true, platforms: true, decoys: false }, crew: crew('flares') });
  but({ engines: 3 }, { tough: 1 + TOUGHER, guards: { plates: false, platforms: false, decoys: true }, crew: crew('drones') });
  but({ decks: 3 }, { ward: true, service: 0.5, crew: crew('tug') });
  for (const id of ALL) assert.deepEqual(capitalPerks({ broken: [id], levels: { [id]: 3 } }), { ...capitalPerks({ broken: [id], levels: {} }), improved: { levels: { [id]: 3 }, dark: [id] } });
  assert.deepEqual(capitalPerks({ broken: ['defences'], levels: { bays: 1 } }).improved.dark, [], 'only its own go dark');
  const bays = capitalPerks({ broken: ['bays'], levels: { engines: 1 } });
  assert.deepEqual([bays.tough, bays.hulls.bays], [1 + TOUGHER, PART_FLOOR], "a part broken is no less of the ship its engines' improvement is for: three quarters of the more");
});

const RICH = { ...startingProgress(1), side: 'compact', credits: 100000, warsWon: { compact: 1 } };

test('improving: 5,000, then 10,000 twice a part, for good, 100,000 for them all', () => {
  assert.deepEqual(IMPROVE_PRICES, [5000, 10000, 10000]);
  let p = RICH;
  for (const id of ALL) for (const level of [1, 2, 3]) {
    assert.deepEqual(nextLevel(p, id), { level, price: IMPROVE_PRICES[level - 1], locked: false });
    const r = improveCapital(p, id);
    assert.deepEqual([r.ok, r.progress.credits], [true, p.credits - IMPROVE_PRICES[level - 1]]);
    p = r.progress;
  }
  assert.deepEqual([p.credits, p.capitals], [0, { compact: { broken: [], levels: { bays: 3, defences: 3, engines: 3, decks: 3 } } }]);
  assert.deepEqual(RICH.capitals, {}, 'nothing passed in is changed');
  for (const id of CAPITAL_PARTS) assert.deepEqual([nextLevel({ ...p, credits: 1e6 }, id), improveCapital({ ...p, credits: 1e6 }, id)], [null, { ok: false }], id);
});

test('what cannot be bought: a broken part, one short of its price, a second or third before a war is won for that side, and no navy\'s', () => {
  const no = (progress, part = 'bays') => assert.deepEqual(improveCapital(progress, part), { ok: false });
  no({ ...RICH, credits: 4999 });
  no({ ...RICH, capitals: { compact: { broken: ['bays'] } } });
  no({ ...RICH, side: null });
  no({ ...RICH, side: 'bloom' });
  no(RICH, 'nose');
  no(RICH, 'all');
  const once = { ...RICH, capitals: { compact: { broken: ['decks'], levels: { bays: 1 } } } };
  assert.equal(improveCapital(once, 'bays').progress.capitals.compact.levels.bays, 2, 'another part broken stops nothing');
  assert.deepEqual(improveCapital(once, 'bays').progress.capitals.compact.broken, ['decks']);
  no({ ...once, warsWon: {} });
  no({ ...once, warsWon: { hegemony: 3 } });
  assert.deepEqual(nextLevel({ ...once, warsWon: {} }, 'bays'), { level: 2, price: 10000, locked: true });
  assert.deepEqual(nextLevel({ ...once, capitals: { compact: { broken: [], levels: { bays: 2 } } }, warsWon: {} }, 'bays'), { level: 3, price: 10000, locked: true });
  no({ ...once, credits: 9999 });
});

test('what was bought outlives damage, fixing and the crews, and each side has its own', () => {
  const capitals = { compact: { broken: ['bays'], levels: { bays: 2 } }, hegemony: { broken: [], levels: { decks: 1 } } };
  assert.deepEqual(fixCapital({ ...RICH, capitals }, 'bays').progress.capitals, { compact: { broken: [], levels: { bays: 2 } }, hegemony: capitals.hegemony });
  assert.deepEqual(withBroken(capitals, 'compact', ['decks']), { compact: { broken: ['decks'], levels: { bays: 2 } }, hegemony: capitals.hegemony });
  assert.deepEqual(chooseSide({ ...RICH, capitals }, 'hegemony').capitals, capitals);
});

test('the save: improvements and wars won are kept, one from before them has none and the wars its history holds, a bad one is repaired', () => {
  const load = (p) => mergeProgress(JSON.parse(JSON.stringify(p)), 1);
  const bought = { ...RICH, capitals: { compact: { broken: ['bays'], levels: { bays: 2, decks: 1 } } } };
  assert.deepEqual([load(bought).capitals, load(bought).warsWon], [bought.capitals, { compact: 1 }]);
  const engines = { ...bought, capitals: { hegemony: { broken: [], levels: { engines: 2 } } } }; // bought when they had it join you more
  assert.deepEqual(load(engines).capitals, engines.capitals);
  const history = [['compact', true], ['hegemony', false], ['compact', true], ['hegemony', true]].map(([side, won], i) => ({ name: `Front ${i}`, side, won, runs: 9, dead: [] }));
  const { warsWon: _, ...first } = { ...bought, capitals: { compact: { broken: ['bays'] } }, war: { ...RICH.war, history } }; // as the tab's first build saved it
  assert.deepEqual([load(first).capitals, load(first).warsWon], [{ compact: { broken: ['bays'] } }, { compact: 2, hegemony: 1 }]);
  const { capitals: __, ...old } = first;
  assert.deepEqual([load(old).capitals, load(old).warsWon], [{}, { compact: 2, hegemony: 1 }]);
  assert.deepEqual(load({ ...first, warsWon: { compact: 0, bloom: 4, hegemony: 'x' } }).warsWon, {}, 'once kept, the count is its own');
  for (const levels of [null, 'x', [], { bays: 0 }, { bays: -1 }, { bays: '2' }, { nose: 2 }, { toString: 1 }]) assert.deepEqual(mergeCapitals({ compact: { levels } }), {}, JSON.stringify(levels));
  assert.deepEqual(mergeCapitals({ compact: { broken: 'x', levels: { bays: 9, engines: 1.7 } } }), { compact: { broken: [], levels: { bays: 3, engines: 1 } } });
  const reset = resetProgress(bought, 2);
  assert.deepEqual([reset.capitals, reset.warsWon], [{}, { compact: 1 }], 'a reset takes what was bought, not the wars won');
});

test("the save: an old one's ship is whole, a bad one is repaired, a side's waits while you fly for another, a reset mends all", () => {
  const { capitals: _, ...old } = startingProgress(1);
  assert.deepEqual(mergeProgress(old, 1).capitals, {});
  assert.deepEqual(shipIn({}, 'compact'), AS_BUILT);
  for (const bad of [null, 7, 'x', [], { compact: null }, { compact: { broken: 'bays' } }, { compact: { broken: ['nose', 4] } }, { bloom: { broken: ['bays'] } }, { rogue: { broken: ['bays'] } }]) assert.deepEqual(mergeCapitals(bad), {}, JSON.stringify(bad));
  assert.deepEqual(mergeCapitals({ compact: { broken: ['decks', 'bays', 'bays', 'nose'] }, hegemony: { broken: [] } }), { compact: { broken: ['bays', 'decks'] } });
  const hurt = { ...startingProgress(1), side: 'compact', capitals: { compact: { broken: ['bays'] } } };
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(hurt)), 1).capitals, hurt.capitals);
  assert.deepEqual(chooseSide(hurt, 'hegemony').capitals, hurt.capitals);
  assert.deepEqual(resetProgress(hurt, 2).capitals, {});
});

test("the upgrades only one side's ship has: bought once each for their price, in either order, for good, with whatever is broken", () => {
  const p = { ...startingProgress(1), side: 'compact', credits: 2 * OWN_PRICE + 5, capitals: { compact: { broken: ['bays'], levels: { decks: 2 } }, hegemony: { broken: ['decks'] } } };
  const one = buyOwn(p, 'pullback').progress, both = buyOwn(one, 'shelter').progress;
  assert.deepEqual([one.credits, one.capitals.compact], [OWN_PRICE + 5, { broken: ['bays'], levels: { decks: 2 }, own: ['pullback'] }]);
  assert.deepEqual([both.credits, both.capitals.compact.own], [5, ['shelter', 'pullback']], 'in the order they are listed');
  assert.deepEqual(both.capitals.hegemony, p.capitals.hegemony);
  for (const [why, from, id] of [['bought', one, 'pullback'], ['short', { ...p, credits: OWN_PRICE - 1 }, 'shelter'], ['no such', p, 'bays'], ['another side', { ...p, side: 'hegemony' }, 'shelter'], ['the Bloom', { ...p, side: 'bloom' }, 'shelter'], ['no side', { ...p, side: null }, 'shelter']]) {
    assert.deepEqual(buyOwn(from, id), { ok: false }, why);
  }
  const later = fixCapital({ ...both, credits: 1e6, warsWon: { compact: 1 } }, 'all').progress;
  assert.deepEqual(improveCapital(later, 'decks').progress.capitals.compact, { broken: [], levels: { decks: 3 }, own: ['shelter', 'pullback'] }, 'a fix and an improvement keep them');
  assert.deepEqual(buyOwn({ ...startingProgress(1), side: 'compact', credits: OWN_PRICE }, 'shelter').progress.capitals, { compact: { broken: [], own: ['shelter'] } }, 'a ship with no record');
});

test('what is saved of them: only what that side is sold, once each; an older save has none, and flies as ever', () => {
  assert.deepEqual(OWN_UPGRADES, { compact: ['shelter', 'pullback'], hegemony: ['foundry', 'armour'], bloom: ['veil', 'oldcodes'] });
  assert.deepEqual(mergeCapitals({ compact: { own: ['pullback', 'shelter', 'pullback', 'x'] }, hegemony: { own: ['shelter'] } }), { compact: { broken: [], own: ['shelter', 'pullback'] } });
  assert.deepEqual(mergeCapitals({ hegemony: { own: ['foundry'] }, bloom: { broken: ['bays'], levels: { bays: 2 }, own: ['oldcodes', 'foundry'] } }), { hegemony: { broken: [], own: ['foundry'] }, bloom: { broken: [], own: ['oldcodes'] } }, 'the ark has no parts to keep');
  const ark = buyOwn({ ...startingProgress(1), side: 'bloom', credits: OWN_PRICE }, 'veil').progress;
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(ark)), 1).capitals, { bloom: { broken: [], own: ['veil'] } }, 'and what it was sold is saved');
  for (const own of [null, 'shelter', {}, [], [7]]) assert.deepEqual(mergeCapitals({ compact: { own } }), {}, JSON.stringify(own));
  const old = { compact: { broken: ['decks'], levels: { bays: 2 } } };
  assert.deepEqual(mergeCapitals(old), old);
  assert.deepEqual(shipIn(old, 'compact').own, []);
  assert.deepEqual(capitalPerks(launchHome(shipIn(old, 'compact'))).own, NOTHING);
  assert.deepEqual(capitalPerks(launchHome({ broken: ['bays', 'decks'], levels: {}, own: ['pullback'] })).own, { ...NOTHING, pullback: true }, 'nothing broken puts them to sleep');
});
