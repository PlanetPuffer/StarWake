// The new primaries (docs/superpowers/specs/2026-12-07-new-primaries-design.md): the rank gate (§0), the Shop card and
// the ladders (§0), the Loadout rows (§1, §2). The darts in the sim: tests/primariessim.test.js; the arcs: tests/arcsim.test.js; the slugs: tests/ricochetsim.test.js; the kits: tests/kits.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS, PRIMARY_IDS, statsFor } from '../src/sim/arsenal.js';
import { PRICES, armedLoadout, buy, chooseSide, ownedIds, priceOf, refusalOf, startingProgress } from '../src/sim/progress.js';
import { PLAYABLE_SIDES, STANDING_RANKS } from '../src/sim/sides.js';
import { hangarSections, rankTrack } from '../src/ui/hangar.js';
import { loadoutRows } from '../src/ui/loadout.js';
import { DEFAULT_LOADOUT } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BASE_SHIP } from '../src/sim/progress.js';

/** The new primaries in the catalogue now (each later PR adds its own): a rank and no side. */
const RANKED = PRIMARY_IDS.filter((id) => ITEMS[id].rank !== undefined && ITEMS[id].side === undefined);

/** A rich pilot flying for `side` at standing `rank` with it, owning `items` at level 1. */
function pilot(side, rank, items = []) {
  const p = startingProgress(1);
  p.credits = 100000;
  p.side = side;
  if (side) p.standing = rank > 0 ? { [side]: { points: STANDING_RANKS[rank - 1] } } : {};
  for (const id of items) p.items[id] = 1;
  return p;
}

test('the new primaries in this build: the Needle gun at rank 1 for 500 credits, the Arc caster at rank 3 for 800, the Ricochet gun at rank 5 for 1,000, after the rail driver', () => {
  assert.deepEqual(RANKED, ['needlegun', 'arccaster', 'ricochet']);
  assert.equal(PRIMARY_IDS.indexOf('ricochet'), PRIMARY_IDS.indexOf('arccaster') + 1);
  assert.equal(ITEMS.ricochet.rank, 5);
  assert.equal(PRICES.unlock.ricochet, 1000);
  assert.equal(PRIMARY_IDS.indexOf('arccaster'), PRIMARY_IDS.indexOf('needlegun') + 1);
  assert.equal(PRICES.unlock.arccaster, 800);
  assert.equal(PRICES.unlock.arccaster, PRICES.unlock.beamcarbine, "the side primaries' price");
  assert.equal(PRIMARY_IDS.indexOf('needlegun'), PRIMARY_IDS.indexOf('rail') + 1);
  assert.equal(PRICES.unlock.needlegun, 500);
  assert.equal(PRICES.unlock.needlegun, PRICES.unlock.scatter, "the scatter gun's price, at rank 1");
});

test("a new primary is refused 'side' unaligned and 'rank' below its rank with the side flown, and sold at it", () => {
  for (const id of RANKED) {
    const { rank } = ITEMS[id];
    assert.equal(refusalOf(pilot(null, 0), { kind: 'unlock', id }), 'side', `${id} unaligned`);
    for (const side of PLAYABLE_SIDES) {
      assert.equal(refusalOf(pilot(side, rank - 1), { kind: 'unlock', id }), 'rank', `${id} for the ${side} below rank ${rank}`);
      assert.equal(priceOf(pilot(side, rank), { kind: 'unlock', id }), PRICES.unlock[id], `${id} for the ${side} at rank ${rank}`);
      const r = buy(pilot(side, rank), { kind: 'unlock', id });
      assert.ok(r.ok, side);
      assert.equal(r.progress.items[id], 1);
    }
    // the rank counted is the one with the side you fly for: standing with another side does not sell it
    const elsewhere = { ...pilot('compact', 0), standing: { hegemony: { points: 400 } } };
    assert.equal(refusalOf(elsewhere, { kind: 'unlock', id }), 'rank');
  }
});

test('once bought, a new primary is yours on any side and at any rank: armed, and its levels sold', () => {
  for (const id of RANKED) {
    const owned = pilot('compact', ITEMS[id].rank, [id]);
    for (const p of [owned, chooseSide(owned, 'hegemony'), { ...owned, side: null }, { ...owned, standing: {} }]) {
      assert.equal(priceOf(p, { kind: 'level', id }), PRICES.level[0], `levels for ${p.side} ${JSON.stringify(p.standing)}`);
      assert.ok(ownedIds(p, 'primary').includes(id), 'armed');
      assert.equal(armedLoadout(p, { ...DEFAULT_LOADOUT, primary: { id, level: 1 } }).primary.id, id);
    }
  }
});

test('side gear is refused as before: another side, and its rank', () => {
  assert.equal(refusalOf(pilot('hegemony', 5), { kind: 'unlock', id: 'beamcarbine' }), 'side');
  assert.equal(refusalOf(pilot('compact', 1), { kind: 'unlock', id: 'beamcarbine' }), 'rank');
  assert.equal(refusalOf(pilot('hegemony', 5, ['beamcarbine']), { kind: 'level', id: 'beamcarbine' }), 'side');
  assert.equal(refusalOf(pilot('compact', 1, ['beamcarbine']), { kind: 'level', id: 'beamcarbine' }), 'rank');
});

test("the Shop shows a new primary in Primaries, locked until its rank with the side gear's look, its price shown", () => {
  const card = (p, id) => hangarSections(p).find((s) => s.title === 'Primaries').cards.find((c) => c.key === `item:${id}`);
  for (const id of RANKED) {
    const { rank } = ITEMS[id], price = PRICES.unlock[id];
    const below = card(pilot('compact', rank - 1), id);
    assert.equal(below.effect, `Primary · from rank ${rank} with any side`);
    assert.equal(below.label, `Rank ${rank} first · ${price}`);
    assert.equal(below.price, price);
    assert.equal(below.purchase, null);
    assert.equal(below.action, null);
    assert.equal(card(pilot(null, 0), id).label, `Fly for a side first · ${price}`);
    const at = card(pilot('hegemony', rank), id);
    assert.equal(at.label, `Unlock ${price}`);
    assert.equal(at.action, 'buy');
    const owned = card(pilot('bloom', 0, [id]), id);
    assert.equal(owned.label, `Level up ${PRICES.level[0]}`, 'its levels on sale on any side, at any rank');
  }
  const primaries = hangarSections(pilot('compact', 0)).find((s) => s.title === 'Primaries').cards.map((c) => c.key);
  assert.deepEqual(primaries, ['item:pulse', 'item:scatter', 'item:rail', 'item:needlegun', 'item:arccaster', 'item:ricochet'], 'in catalogue order, no side gear');
});

test("each side's ladder lists the common gun of each rank beside its own items", () => {
  for (const side of PLAYABLE_SIDES) {
    const ranks = rankTrack(pilot(side, 0)).ranks;
    assert.equal(ranks[0].unlocks[0], 'Needle gun', side);
    for (const r of ranks) {
      const own = Object.values(ITEMS).filter((i) => i.side === side && i.rank === r.rank).map((i) => i.name);
      const common = RANKED.filter((id) => ITEMS[id].rank === r.rank).map((id) => ITEMS[id].name);
      assert.deepEqual([...r.unlocks].sort(), [...common, ...own].sort(), `${side} rank ${r.rank}`);
    }
  }
  assert.deepEqual(rankTrack(pilot('compact', 0)).next.unlocks, ['Needle gun', 'Arc burst', 'Phase blink']);
});

test("the Needle gun's Loadout rows: fire rate, damage per dart, homing in degrees a second, range", () => {
  const rows = loadoutRows({ ...DEFAULT_LOADOUT, primary: { id: 'needlegun', level: 5 } }, TUNING_DEFAULTS, BASE_SHIP);
  const shown = Object.fromEntries(rows.find((r) => r.id === 'needlegun').stats);
  const st = statsFor('needlegun', 5);
  assert.deepEqual(shown, {
    'Fire rate': `${st.rate} /s`, 'Damage per dart': String(st.damage), Homing: `${Math.round((st.turn * 180) / Math.PI)}°/s`, Range: String(st.range),
  });
});

test("the Arc caster's Loadout rows: fire rate, damage, leaps, leap reach, what each leap deals, range", () => {
  const rows = loadoutRows({ ...DEFAULT_LOADOUT, primary: { id: 'arccaster', level: 5 } }, TUNING_DEFAULTS, BASE_SHIP);
  const shown = Object.fromEntries(rows.find((r) => r.id === 'arccaster').stats);
  assert.deepEqual(shown, { 'Fire rate': '8 /s', Damage: '13.5', Leaps: '4', 'Leap reach': '160', 'Each leap': '75%', Range: '350' });
});

test("the Ricochet gun's Loadout rows: fire rate, damage, bounces, what a bounce deals, its reach, range", () => {
  const rows = loadoutRows({ ...DEFAULT_LOADOUT, primary: { id: 'ricochet', level: 5 } }, TUNING_DEFAULTS, BASE_SHIP);
  const shown = Object.fromEntries(rows.find((r) => r.id === 'ricochet').stats);
  assert.deepEqual(shown, { 'Fire rate': '3 /s', Damage: '55', Bounces: '2', 'Bounce damage': '70%', 'Bounce reach': '260', Range: '820' });
});

test("the Encounters' elite entry names the new guns its elites may carry and from which sector; the roster chip NDL", async () => {
  const { encounterFacts } = await import('../src/sim/encounterfacts.js');
  const { KIT_ABBR } = await import('../src/ui/hud.js');
  assert.match(encounterFacts('dart').elite.carries, /from sector 7 a needle gun in place of its guns$/);
  assert.match(encounterFacts('strafer').elite.carries, /from sector 7 a needle gun, from sector 9 an arc caster in place of its guns$/);
  assert.equal(KIT_ABBR.arccaster, 'ARC');
  assert.equal(KIT_ABBR.ricochet, 'RICO');
  assert.match(encounterFacts('gunboat').elite.carries, /from sector 11 a ricochet gun in place of its guns$/);
  for (const role of ['gunboat', 'sniper', 'frigate']) assert.doesNotMatch(encounterFacts(role).elite.carries, /needle gun/i, role);
  assert.equal(KIT_ABBR.needlegun, 'NDL');
});
