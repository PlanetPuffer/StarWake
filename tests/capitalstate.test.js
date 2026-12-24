// Your capital ship between battles (see docs/superpowers/specs/2026-12-23-capital-tab-design.md, §3, §5 and §7): what a
// battle breaks of its four parts, what its crews mend, what a fix costs, what a broken part changes, what improving one
// costs and does, and the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AS_BUILT, CAPITAL_PARTS, FIX_PRICE, IMPROVE_PRICES, LEVELS_MOST, MEND_SECTORS, PART_FLOOR, TOUGHER, WHOLE_PERKS, YOUR_CAPITAL_ODDS, brokenBy, capitalPerks, fixCapital, homeAfter,
  improveCapital, launchHome, leftBeside, mended, mergeCapitals, nextLevel, partOf, shipIn, withBroken,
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

test('a battle decided leaves what it left; one left undecided the defences and the decks, and whatever is down', () => {
  const home = launched(['engines'], { bays: 1 }), battle = { rival: 'hegemony' };
  assert.deepEqual(homeAfter(home, null, { home: { cap: capital(WHOLE) } }), home, 'no battle, no harm');
  assert.deepEqual(homeAfter(home, battle, { battleOver: 'won', battleLeft: ['bays'] }), { broken: ['bays', 'engines'], hit: ['bays'], lost: false, levels: { bays: 1 } }, 'what was bought is kept');
  assert.deepEqual(homeAfter(home, battle, { battleOver: 'lost', battleLeft: ALL }), { broken: ALL, hit: ALL, lost: true, levels: { bays: 1 } });
  const left = { battleOver: null, battleLeft: null, home: { cap: capital({ ...WHOLE, [BAY]: [0, 4] }) } };
  assert.deepEqual(homeAfter(home, battle, left), { broken: ALL, hit: ['bays', 'defences', 'decks'], lost: false, levels: { bays: 1 } });
  assert.deepEqual(homeAfter(home, battle, { battleOver: null, battleLeft: null, home: null }).hit, ['defences', 'decks'], 'left before it had arrived');
  assert.equal(homeAfter(null, battle, left), null, 'no ship of yours');
  assert.deepEqual(home, launched(['engines'], { bays: 1 }), 'the run before is not touched');
});

test('with its engines improved twice a battle, however it ends, leaves at least two of its parts whole; one more hurt than that is no better off', () => {
  const battle = { rival: 'hegemony' }, home = (broken = [], engines = 2) => launched(broken, { engines });
  const left = (ship, sim) => { const after = homeAfter(ship, battle, sim); return [after.broken, after.hit, after.lost]; };
  const lost = { battleOver: 'lost', battleLeft: ALL }, won = (...parts) => ({ battleOver: 'won', battleLeft: parts });
  assert.deepEqual(left(home(), lost), [['defences', 'decks'], ['defences', 'decks'], true], 'its engines and bays come home whole');
  assert.deepEqual(left(home([], 1), lost), [ALL, ALL, true], 'improved once they do not');
  assert.deepEqual(left(home(['bays']), lost), [['bays', 'decks'], ['bays', 'decks'], true], 'the next one in place of one already broken');
  assert.deepEqual(left(home(['bays', 'defences', 'decks']), lost), [['bays', 'defences', 'decks'], ['bays', 'defences', 'decks'], true], 'nothing broken before it is mended');
  assert.deepEqual(left(home(['engines']), lost), [ALL, ALL, true], 'asleep while they are broken');
  assert.deepEqual(left(home(), won(...ALL)), [['defences', 'decks'], ['defences', 'decks'], false], 'a win never costs more than a loss');
  assert.deepEqual(left(home(), won('bays', 'defences', 'decks')), [['defences', 'decks'], ['defences', 'decks'], false]);
  assert.deepEqual(left(home(), won('bays', 'defences')), [['bays', 'defences'], ['bays', 'defences'], false], 'two are whole already');
  const gone = { battleOver: null, battleLeft: null, home: { cap: capital({ ...WHOLE, [BAY]: [0, 4], [ENGINE]: [0, 4] }) } };
  assert.deepEqual(left(home(), gone), [['defences', 'decks'], ['defences', 'decks'], false], 'nor does one you did not see to its end');
});

test('a run that ends beside it breaks one part still whole, drawn from the run', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const home = leftBeside(launched(['bays']), createRng(seed));
    assert.equal(home.broken.length, 2);
    assert.deepEqual(home.hit, home.broken.filter((id) => id !== 'bays'));
    seen.add(home.hit[0]);
    assert.deepEqual(home, leftBeside(launched(['bays']), createRng(seed)));
  }
  assert.deepEqual([...seen].sort(), ['decks', 'defences', 'engines']);
  const all = launched(ALL);
  assert.equal(leftBeside(all, createRng(1)), all, 'nothing left to break');
});

test('its crews mend one part a run, the first in order that was broken before it and not hit in it, after two sectors', () => {
  assert.deepEqual(mended(launched(ALL), MEND_SECTORS), ['defences', 'engines', 'decks']);
  assert.deepEqual(mended(launched(ALL), MEND_SECTORS - 1), ALL, 'a quick start mends nothing');
  assert.deepEqual(mended({ broken: ['bays', 'decks'], hit: ['bays'] }, 9), ['bays'], 'what this run broke is seen first');
  assert.deepEqual(mended({ broken: ['bays'], hit: ['bays'] }, 9), ['bays']);
  assert.deepEqual(mended(launched([]), 9), []);
});

test('a broken part changes the numbers it should and no other', () => {
  assert.deepEqual(WHOLE_PERKS, {
    odds: YOUR_CAPITAL_ODDS, orders: null, flatOrders: false, quick: false, ward: false, service: 1,
    tough: { bays: 1, defences: 1, engines: 1 }, hulls: { bays: 1, defences: 1, engines: 1 }, repaired: 0.5, kept: 0, improved: { levels: {}, dark: [] },
  });
  const but = (id, over) => assert.deepEqual(capitalPerks({ broken: [id], levels: {} }), { ...WHOLE_PERKS, ...over }, id);
  but('bays', { orders: { battle: 2, sector: 1 }, hulls: { ...WHOLE_PERKS.hulls, bays: PART_FLOOR } });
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
  but({ bays: 2 }, { quick: true, flatOrders: true, orders: { battle: 4, sector: 3 } });
  const more = 1 + TOUGHER;
  but({ defences: 1 }, { tough: { bays: 1, defences: more, engines: 1 } });
  but({ defences: 2 }, { tough: { bays: 1, defences: more, engines: 1 }, repaired: 1 });
  but({ engines: 1 }, { tough: { bays: more, defences: 1, engines: more } });
  but({ engines: 2 }, { tough: { bays: more, defences: 1, engines: more }, kept: 2 });
  but({ decks: 1 }, { ward: true });
  but({ decks: 2 }, { ward: true, service: 0.5 });
  for (const id of ALL) assert.deepEqual(capitalPerks({ broken: [id], levels: { [id]: 2 } }), { ...capitalPerks({ broken: [id], levels: {} }), improved: { levels: { [id]: 2 }, dark: [id] } });
  assert.deepEqual(capitalPerks({ broken: ['defences'], levels: { bays: 1 } }).improved.dark, [], 'only its own go dark');
  const bays = capitalPerks({ broken: ['bays'], levels: { engines: 1 } });
  assert.deepEqual([bays.tough.bays, bays.hulls.bays], [more, PART_FLOOR], "the engines' armour stands over broken bays: three quarters of the more");
});

const RICH = { ...startingProgress(1), side: 'compact', credits: 60000, warsWon: { compact: 1 } };

test('improving: 5,000 then 10,000 a part, for good, 60,000 for them all', () => {
  assert.deepEqual(IMPROVE_PRICES, [5000, 10000]);
  let p = RICH;
  for (const id of ALL) for (const level of [1, 2]) {
    assert.deepEqual(nextLevel(p, id), { level, price: IMPROVE_PRICES[level - 1], locked: false });
    const r = improveCapital(p, id);
    assert.deepEqual([r.ok, r.progress.credits], [true, p.credits - IMPROVE_PRICES[level - 1]]);
    p = r.progress;
  }
  assert.deepEqual([p.credits, p.capitals], [0, { compact: { broken: [], levels: { bays: 2, defences: 2, engines: 2, decks: 2 } } }]);
  assert.deepEqual(RICH.capitals, {}, 'nothing passed in is changed');
  for (const id of CAPITAL_PARTS) assert.deepEqual([nextLevel({ ...p, credits: 1e6 }, id), improveCapital({ ...p, credits: 1e6 }, id)], [null, { ok: false }], id);
});

test('what cannot be bought: a broken part, one short of its price, a second before a war is won for that side, and no navy\'s', () => {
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
  assert.deepEqual(mergeCapitals({ compact: { broken: 'x', levels: { bays: 9, engines: 1.7 } } }), { compact: { broken: [], levels: { bays: 2, engines: 1 } } });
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
