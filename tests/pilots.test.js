// Named pilots (the war design, §2): eight a side at war, each a name and callsign from their side's pools, a role and
// kit, traits and a habit, a tier from their experience and a record, all drawn from the campaign's seed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  HABITS, NAMES, ROSTER_SIZE, TIER_XP, TRAIT_IDS, fullName, habitsFor, kitOf, rivalKit, TIER_LEVEL, makePilot, mergePilot, mergeRoster,
  newRoster, pilotFlying, tierOf, traitsOf, RECOVERY_MAX,
} from '../src/sim/pilots.js';
import { KITS } from '../src/sim/kits.js';
import { ACE_NAMES } from '../src/sim/world.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { mergeWar, newWar } from '../src/sim/campaign.js';

const roster = (side = 'compact', seed = 11) => newRoster(seed, side, { made: 0, taken: [] }).pilots;

test('a roster is eight pilots, each a role that can carry a kit, a habit it can fly, traits 0 to 1, a record at nothing', () => {
  for (const side of SIDE_IDS) {
    const r = roster(side);
    assert.equal(r.length, ROSTER_SIZE);
    assert.equal(ROSTER_SIZE, 8);
    for (const p of r) {
      assert.equal(p.side, side);
      assert.ok(Object.hasOwn(KITS, p.role), p.role);
      assert.ok(habitsFor(p.role).includes(p.habit), `${p.role} ${p.habit}`);
      for (const t of TRAIT_IDS) assert.ok(p.traits[t] >= 0 && p.traits[t] <= 1, `${t} ${p.traits[t]}`);
      assert.deepEqual(p.record, { runs: 0, kills: 0, downed: 0, you: { kills: 0, downed: 0, wing: 0 } });
      assert.equal(p.out, 0);
      assert.ok(NAMES[side].given.includes(p.given) && NAMES[side].family.includes(p.family) && NAMES[side].callsigns.includes(p.callsign));
    }
    assert.equal(new Set(r.map((p) => p.id)).size, ROSTER_SIZE, 'ids');
    assert.equal(new Set(r.map(fullName)).size, ROSTER_SIZE, 'names');
    assert.equal(new Set(r.map((p) => p.callsign)).size, ROSTER_SIZE, 'callsigns');
    assert.equal(new Set(r.map((p) => `${p.role} ${p.habit}`)).size, ROSTER_SIZE, 'no two share a role and a habit, so none shares all');
  }
  assert.deepEqual(roster('compact', 11), roster('compact', 11), 'drawn from the seed');
  assert.notDeepEqual(roster('compact', 11), roster('compact', 12));
});

test("a fresh cast is a veteran, five regulars and two rookies, each kit a rival's at its tier", () => {
  const r = roster('hegemony', 5);
  const count = (tier) => r.filter((p) => tierOf(p.xp) === tier).length;
  assert.deepEqual([count('veteran'), count('regular'), count('rookie')], [1, 5, 2]);
  for (const p of r) {
    const tier = tierOf(p.xp);
    const kit = kitOf(p);
    assert.deepEqual(kit, rivalKit(p.seed, tier), "its kit is its tier's, from its own seed");
    assert.equal(kit.level, TIER_LEVEL[tier]);
    assert.equal(kit.module === null, tier === 'rookie', 'a rookie has no module');
    assert.ok(kit.shield !== null, 'every rival carries a shield, as a player does');
    assert.equal(rivalKit(p.seed, 'veteran').level, 5, 'a rise of tier re-kits them');
  }
});

test('the tiers come with experience: a rookie, a regular from TIER_XP.regular, a veteran from TIER_XP.veteran', () => {
  assert.equal(tierOf(0), 'rookie');
  assert.equal(tierOf(TIER_XP.regular - 1), 'rookie');
  assert.equal(tierOf(TIER_XP.regular), 'regular');
  assert.equal(tierOf(TIER_XP.veteran - 1), 'regular');
  assert.equal(tierOf(TIER_XP.veteran), 'veteran');
  assert.equal(tierOf(999), 'veteran', 'and no further');
});

test('traits grow with experience, to at most 1', () => {
  const p = roster()[0];
  const fresh = traitsOf({ ...p, xp: 0 });
  const grown = traitsOf({ ...p, xp: 10 });
  for (const t of TRAIT_IDS) {
    assert.equal(fresh[t], p.traits[t]);
    assert.ok(grown[t] > fresh[t] || grown[t] === 1, t);
    assert.ok(traitsOf({ ...p, xp: 1e6 })[t] === 1);
  }
});

test("the name pools: each side's own, large enough for thousands of names, none an ace's or the other side's", () => {
  for (const side of SIDE_IDS) {
    const n = NAMES[side];
    assert.ok(n.given.length * n.family.length >= 2000, `${side}: ${n.given.length} × ${n.family.length}`);
    assert.ok(n.callsigns.length >= 40, `${side}: ${n.callsigns.length} callsigns`);
    for (const list of [n.given, n.family, n.callsigns]) assert.equal(new Set(list).size, list.length, 'no repeats');
    for (const c of n.callsigns) assert.ok(!ACE_NAMES.includes(c), c);
  }
  const [a, b] = SIDE_IDS.map((s) => NAMES[s]);
  for (const key of ['given', 'family', 'callsigns']) for (const x of a[key]) assert.ok(!b[key].includes(x), `${key}: ${x} on both sides`);
});

test('a fresh pilot never takes a name in use or remembered, nor a callsign on its roster', () => {
  const r = roster();
  const taken = r.map(fullName);
  for (let i = 0; i < 50; i++) {
    const p = makePilot(1000 + i, 'compact', { id: `x${i}`, xp: 0, taken, roster: r });
    assert.ok(!taken.includes(fullName(p)));
    assert.ok(!r.some((q) => q.callsign === p.callsign));
    assert.ok(!r.some((q) => q.role === p.role && q.habit === p.habit));
  }
});

test('every habit has words and names the roles that can fly it', () => {
  for (const [id, h] of Object.entries(HABITS)) {
    assert.equal(typeof h.words, 'string', id);
    assert.ok(h.roles.length > 0 && h.roles.every((r) => Object.hasOwn(KITS, r)), id);
  }
  for (const role of Object.keys(KITS)) assert.ok(habitsFor(role).length >= 3, role);
});

test("the guardian takes the opener's place and roles: a seed draws the same pilots, and a saved opener is a guardian", () => {
  assert.equal(Object.hasOwn(HABITS, 'opener'), false, 'the opener is gone');
  assert.equal(Object.keys(HABITS)[0], 'guardian', 'in its place');
  assert.deepEqual(HABITS.guardian.roles, ['dart', 'strafer', 'gunboat', 'minelayer', 'rammer', 'shielder'], 'with its roles');
  // Drawn on main before the guardian, with the opener's name: the same pilots, the same roles and habits.
  const before = {
    compact: [['SPARROW', 'dart', 'stubborn'], ['FATHOM', 'strafer', 'stubborn'], ['PLUMB', 'rammer', 'jinker'], ['YARROW', 'minelayer', 'wingmate'], ['TERCEL', 'strafer', 'wingmate'], ['HERON', 'dart', 'opener'], ['HALCYON', 'minelayer', 'opener'], ['MIRROR', 'minelayer', 'jinker']],
    hegemony: [['OXIDE', 'frigate', 'wingmate'], ['UNDERTOW', 'dart', 'stubborn'], ['SLAG', 'minelayer', 'opener'], ['HAMMER', 'dart', 'jinker'], ['GRAPNEL', 'shielder', 'wingmate'], ['IRONSIDE', 'dart', 'wingmate'], ['CAST', 'sniper', 'jinker'], ['BELLOWS', 'gunboat', 'wingmate']],
  };
  const c = newWar(11).campaign;
  for (const side of ['compact', 'hegemony']) {
    const now = before[side].map(([cs, role, habit]) => [cs, role, habit === 'opener' ? 'guardian' : habit]);
    assert.deepEqual(c.rosters[side].map((p) => [p.callsign, p.role, p.habit]), now, side);
  }
  for (const role of HABITS.guardian.roles) {
    const p = { ...roster()[0], role, habit: 'opener' };
    assert.equal(mergePilot(p, 'compact').habit, 'guardian', role);
  }
  const saved = structuredClone(newWar(11));
  const heron = saved.campaign.rosters.compact.find((p) => p.callsign === 'HERON');
  heron.habit = 'opener';
  const merged = mergeWar(saved, 1).campaign.rosters.compact.find((p) => p.callsign === 'HERON');
  assert.equal(merged.habit, 'guardian', 'a saved war migrates');
  assert.equal(merged.id, heron.id, 'the same pilot');
});

test('a pilot flies its traits: at 1 as an elite does today, softer below it, every number in its range', () => {
  const best = pilotFlying({ accuracy: 1, aggression: 1, nerve: 1, reflexes: 1 });
  assert.deepEqual(best, { spread: 1, lead: 1, press: 1, breakAt: 0, react: 1, repick: 1, lock: 1 });
  const worst = pilotFlying({ accuracy: 0, aggression: 0, nerve: 0, reflexes: 0 });
  assert.ok(worst.spread > 1.5 && worst.lead < 0.7 && worst.press > 1.4 && worst.breakAt >= 0.4 && worst.react >= 2.5 && worst.repick >= 1.8 && worst.lock > 1.2);
});

test('a saved pilot is repaired field by field; one with no id, name or kit role is dropped', () => {
  const p = roster()[2];
  assert.deepEqual(mergePilot(structuredClone(p), 'compact'), p);
  const broken = mergePilot({ ...structuredClone(p), traits: { accuracy: 7, aggression: 'x' }, xp: -3, out: 9, habit: 'nope', record: null }, 'compact');
  assert.equal(broken.traits.accuracy, 1);
  assert.ok(broken.traits.aggression >= 0 && broken.traits.aggression <= 1);
  assert.equal(broken.xp, 0);
  assert.equal(broken.out, RECOVERY_MAX); // the most a pilot is out: a rival you shot down (RIVAL_RECOVERY)
  assert.equal(broken.seed, p.seed);
  assert.equal(mergePilot({ ...p, seed: -1 }, 'compact').seed, mergePilot({ ...p, seed: 'x' }, 'compact').seed, 'a lost seed comes from the id');
  assert.ok(habitsFor(p.role).includes(broken.habit));
  assert.deepEqual(broken.record, { runs: 0, kills: 0, downed: 0, you: { kills: 0, downed: 0, wing: 0 } });
  assert.equal(mergePilot({ ...p, role: 'jelly' }, 'compact'), null);
  assert.equal(mergePilot({ ...p, id: 4 }, 'compact'), null);
  assert.equal(mergePilot({ ...p, given: '' }, 'compact'), null);
  assert.equal(mergePilot(null, 'compact'), null);
});

test('a saved roster is eight: broken ones refilled with fresh rookies from the seed, a repeated name or id dropped, extras cut', () => {
  const r = roster();
  const fix = (saved, ids = []) => mergeRoster(saved, 'compact', { seed: 99, made: 16, taken: [], ids });
  const repaired = fix([r[0], { junk: true }, r[0], ...r.slice(1, 5)]).pilots;
  assert.equal(repaired.length, ROSTER_SIZE);
  assert.deepEqual(repaired.slice(0, 5), r.slice(0, 5));
  assert.equal(new Set(repaired.map(fullName)).size, ROSTER_SIZE);
  for (const p of repaired.slice(5)) assert.equal(tierOf(p.xp), 'rookie');
  assert.equal(fix([r[0], { junk: true }, ...r.slice(1, 5)]).made, 16 + 3, 'each refill a new pilot of the campaign');
  assert.deepEqual(fix([...r, ...roster('compact', 3)]), { pilots: r, made: 16 });
  assert.equal(fix('nope').pilots.length, ROSTER_SIZE);
  assert.deepEqual(fix([r[0], r[1]], [r[0].id]).pilots[0], r[1], 'an id the other side holds is dropped');
});
