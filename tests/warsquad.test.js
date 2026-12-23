// Your squadron (the war design, §3): which of your side's roster fly with you, picked between runs and saved with the
// campaign per side; who launches with a run (the rank's slots, those not recovering, a Grand Marshal's as veterans);
// and their fate when the run is banked, settled from what happened to them in the sectors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SQUAD_MAX, bankWar, defaultPick, mergeWar, mergeWarLine, newWar, nextCampaign, toggleMate } from '../src/sim/campaign.js';
import { KILL_XP, MET_XP, RUN_XP, TIER_XP, settlePilots, tierOf, traitsOf } from '../src/sim/pilots.js';
import { MATE_HULL, MATE_LEVEL, flownTier, flyingMates, mateKit, mateShip, squadronFor } from '../src/sim/squadron.js';
import { ELITE_WING_HULL } from '../src/sim/wing.js';
import { SHARED_SHIPS } from '../src/sim/progress.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { NO_PERKS, rankPerks } from '../src/sim/ranks.js';
import { createRng } from '../src/core/rng.js';
import { createRun, mergeSummary, sectorOptions } from '../src/sim/run.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { ELITE_WING_FIRE, MATE_FIRE, MATE_PRESENCE, WING_PRESENCE, squadronWing } from './curvekit.js';

const NO_TALLY = Object.freeze({ rivalCleared: 0, borderCleared: 0, frontLost: 0 });
const ours = (c) => c.rosters.compact;
const pick = (c, side = 'compact') => c.squadron[side];
/** A campaign whose Compact pick is `ids`. */
const withPick = (c, ids) => ({ ...c, squadron: { ...c.squadron, compact: ids } });

test("a campaign opens with each side's two most experienced pilots picked, and the next front picks afresh", () => {
  const c = newWar(3).campaign;
  for (const side of SIDE_IDS) {
    const top = [...c.rosters[side]].sort((a, b) => b.xp - a.xp).slice(0, 2).map((p) => p.id);
    assert.deepEqual(pick(c, side), top, side);
    assert.deepEqual(defaultPick(c.rosters[side]), top);
  }
  const next = nextCampaign(c, []);
  for (const side of SIDE_IDS) assert.deepEqual(pick(next, side), defaultPick(next.rosters[side]));
  const resting = c.rosters.compact.map((p, i) => (i === 0 ? { ...p, out: 2 } : p));
  assert.ok(!defaultPick(resting).includes(resting[0].id), 'no one recovering is picked for you');
});

test('the pick is saved with the campaign and repaired: a save from before has the default, and only pilots still on the roster stay', () => {
  const w = newWar(5);
  const { squadron, ...before } = w.campaign;
  assert.deepEqual(mergeWar({ campaign: before, history: [] }, 1).campaign.squadron, squadron);
  assert.deepEqual(mergeWar(structuredClone(w), 1), w, 'a sound pick is kept');
  const saved = structuredClone(w);
  const [a, b, c] = ours(saved.campaign).map((p) => p.id);
  const theirs = saved.campaign.rosters.hegemony[0].id;
  saved.campaign.squadron.compact = [a, 'p-nobody', a, theirs, 7, b, c, ours(saved.campaign)[3].id, ours(saved.campaign)[4].id];
  saved.campaign.squadron.hegemony = 'junk';
  const repaired = mergeWar(saved, 1).campaign.squadron;
  assert.deepEqual(repaired.compact, [a, b, c, ours(saved.campaign)[3].id], `no repeats, no strangers, at most ${SQUAD_MAX}`);
  assert.deepEqual(repaired.hegemony, defaultPick(saved.campaign.rosters.hegemony));
  const empty = structuredClone(w);
  empty.campaign.squadron.compact = [];
  assert.deepEqual(mergeWar(empty, 1).campaign.squadron.compact, [], 'flying with no one is a pick too');
});

test("picking: a mate is added while a slot is free and they are not recovering, and taken out again; the other side's pick is untouched", () => {
  const c = withPick(newWar(5).campaign, []);
  const [p0, p1, p2] = ours(c);
  let next = toggleMate(c, 'compact', p0.id, 2);
  next = toggleMate(next, 'compact', p1.id, 2);
  assert.deepEqual(pick(next), [p0.id, p1.id]);
  assert.equal(toggleMate(next, 'compact', p2.id, 2), next, 'no third place with two slots');
  assert.deepEqual(pick(toggleMate(next, 'compact', p2.id, 3)), [p0.id, p1.id, p2.id], "a Lieutenant's third");
  assert.deepEqual(pick(toggleMate(next, 'compact', p0.id, 2)), [p1.id], 'picked again, taken out');
  const hurt = { ...next, rosters: { ...next.rosters, compact: ours(next).map((p) => (p.id === p2.id ? { ...p, out: 1 } : p)) } };
  assert.equal(toggleMate(hurt, 'compact', p2.id, 4), hurt, 'one recovering cannot be picked');
  assert.equal(toggleMate(next, 'compact', c.rosters.hegemony[0].id, 4), next, "nor one of the rival's");
  assert.equal(toggleMate(next, 'compact', 'p-nobody', 4), next);
  assert.equal(pick(next, 'hegemony'), pick(c, 'hegemony'));
});

test("who launches: the picked pilots not recovering, as many as the rank's slots, each as they fly now", () => {
  const c0 = newWar(8).campaign;
  const ids = ours(c0).slice(0, 4).map((p) => p.id);
  const c = withPick({ ...c0, rosters: { ...c0.rosters, compact: ours(c0).map((p, i) => (i === 1 ? { ...p, out: 2 } : p)) } }, ids);
  const at = (rank) => squadronFor(c, 'compact', rankPerks(rank)).map((m) => m.id);
  assert.deepEqual(at(0), [ids[0], ids[2]], 'two slots; the one recovering sits out');
  assert.deepEqual(at(3), [ids[0], ids[2], ids[3]]);
  assert.deepEqual(at(9), [ids[0], ids[2], ids[3]], 'a fourth slot, short one: you fly short');
  assert.deepEqual(squadronFor(c, null, NO_PERKS), [], 'unaligned: none');
  const [m] = squadronFor(c, 'compact', NO_PERKS), p = ours(c)[0];
  assert.deepEqual(
    { id: m.id, side: m.side, given: m.given, family: m.family, callsign: m.callsign, habit: m.habit, traits: m.traits, tier: m.tier, ship: m.ship },
    { id: p.id, side: 'compact', given: p.given, family: p.family, callsign: p.callsign, habit: p.habit, traits: traitsOf(p), tier: tierOf(p.xp), ship: mateShip(p) },
  );
  assert.deepEqual(m.kit, mateKit(p.seed, m.tier));
  assert.ok(Number.isInteger(m.look));
  assert.deepEqual(squadronFor(c, 'compact', NO_PERKS), squadronFor(c, 'compact', NO_PERKS), 'from their seed: the same each launch');
});

test("a Grand Marshal's mates arrive as veterans: their flown tier and kit lifted, their record and experience untouched", () => {
  assert.equal(flownTier('rookie', 'veteran'), 'veteran');
  assert.equal(flownTier('veteran', 'rookie'), 'veteran');
  assert.equal(flownTier('regular', 'rookie'), 'regular');
  const c = newWar(8).campaign, p = [...ours(c)].sort((a, b) => a.xp - b.xp)[0];
  assert.equal(tierOf(p.xp), 'rookie');
  const flown = (rank) => squadronFor(withPick(c, [p.id]), 'compact', rankPerks(rank))[0];
  assert.equal(flown(9).tier, 'rookie');
  assert.equal(flown(10).tier, 'veteran');
  assert.deepEqual(flown(10).kit, mateKit(p.seed, 'veteran', 1, 10)); // their rank's guns open to them
  assert.deepEqual(flown(10).traits, traitsOf(p), 'their traits are their own');
});

test("a mate's ship is one of the six player ships, their kit a wingman's at their tier's level (a rookie's with no module), their hull their tier's over an elite wingman's", () => {
  const seen = new Set();
  for (let seed = 1; seed < 200; seed++) {
    seen.add(mateShip({ seed }));
    for (const tier of ['rookie', 'regular', 'veteran']) {
      const kit = mateKit(seed, tier);
      assert.equal(kit.level, MATE_LEVEL[tier]);
      assert.equal(kit.module === null, tier === 'rookie', `${seed} ${tier}`);
      assert.ok(kit.primary && kit.secondaries.length === 1 && kit.shield);
    }
  }
  assert.deepEqual([...seen].sort(), [...SHARED_SHIPS].sort());
  assert.ok(MATE_LEVEL.rookie < MATE_LEVEL.regular && MATE_LEVEL.regular < MATE_LEVEL.veteran);
  for (const tier of ['rookie', 'regular', 'veteran']) assert.equal(MATE_HULL[tier], ELITE_WING_HULL * { rookie: 0.75, regular: 1, veteran: 2 }[tier]);
});

test("a sector with a wing flies the sector's count: the mates first, as many as its places (an escort's first two); a solo sector none", () => {
  const mates = ['a', 'b', 'c'].map((id) => ({ id }));
  assert.deepEqual(flyingMates(mates, { kind: 'escort', wing: 2 }).map((m) => m.id), ['a', 'b'], 'the first two fly an escort');
  assert.deepEqual(flyingMates(mates, { kind: 'escort', wing: 0 }), [], 'an escort with no wing has none');
  assert.deepEqual(flyingMates(mates, { kind: 'squadron', role: 'attack', wing: 2 }).map((m) => m.id), ['a', 'b']);
  assert.deepEqual(flyingMates(mates, { kind: 'squadron', role: 'defence', wing: 4 }).map((m) => m.id), ['a', 'b', 'c']);
  assert.deepEqual(flyingMates(mates, { kind: 'solo' }), []);
  assert.deepEqual(flyingMates([], { kind: 'squadron', role: 'attack', wing: 3 }), []);
});

test("the run keeps its squadron from launch; a sector is offered the mates not downed this run", () => {
  const c = newWar(8).campaign, mates = squadronFor(c, 'compact', NO_PERKS);
  const run = createRun(4, [], 'wayfarer', 'compact', {}, 0, [], mates);
  assert.deepEqual(run.war.squadron, mates);
  assert.deepEqual(createRun(4, [], 'wayfarer', 'compact').war.squadron, [], 'none by default');
  assert.deepEqual(sectorOptions(run).sector.squadron, mates);
  const hit = { ...run, war: { ...run.war, met: { [mates[0].id]: { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 0 }, [mates[1].id]: { downed: null, killedYou: false, kills: 2 } } } };
  assert.deepEqual(sectorOptions(hit).sector.squadron, [mates[1]], 'a mate downed is gone for the rest of the run');
});

// ---- Their fate, when the run is banked ----

/** Settle a Compact run flown with `squadron` (ids) and `met`, from seed `seed`. */
function settle(c, { squadron, met, seed = 1 }) {
  return settlePilots(c.rosters, {
    side: 'compact', rival: 'hegemony', met, squadron, rng: createRng(seed), seed: c.seed, made: c.made, taken: [], perks: NO_PERKS,
  });
}

test("a mate's kills and survival raise their record and experience, and the front's reckoning passes them by", () => {
  const c = newWar(9).campaign;
  const [mate, home] = ours(c);
  for (let seed = 1; seed < 60; seed++) {
    const out = settle(c, { squadron: [mate.id], met: { [mate.id]: { downed: null, killedYou: false, kills: 3 } }, seed });
    const m = out.rosters.compact.find((p) => p.id === mate.id);
    assert.equal(m.record.kills, mate.record.kills + 3);
    assert.equal(m.record.runs, mate.record.runs + 1);
    assert.equal(m.xp, mate.xp + RUN_XP + 3 * KILL_XP + MET_XP, 'a run, three kills and living through it');
    assert.equal(m.out, 0, 'never downed by the reckoning');
    assert.equal(m.record.you.kills + m.record.you.downed, mate.record.you.kills + mate.record.you.downed, 'kills with you are not kills of you');
  }
  // The reckoning still reaches the rest of your side: over many seeds, a pilot at home is downed now and then.
  let downed = 0;
  for (let seed = 1; seed < 400; seed++) if (settle(c, { squadron: [mate.id], met: {}, seed }).rosters.compact.find((p) => p.id === home.id)?.out !== 0) downed++;
  assert.ok(downed > 10, `${downed}`);
});

test('a mate who flew no squadron sector still flew with you: a run, no reckoning', () => {
  const c = newWar(9).campaign, [mate] = ours(c);
  for (let seed = 1; seed < 200; seed++) {
    const m = settle(c, { squadron: [mate.id], met: {}, seed }).rosters.compact.find((p) => p.id === mate.id);
    assert.equal(m.out, 0, `seed ${seed}`);
    assert.equal(m.xp, mate.xp + RUN_XP);
  }
});

test("a mate shot down goes through the survival roll: out recovering, or killed and replaced by a rookie, as any pilot", () => {
  const c = newWar(9).campaign, [mate] = ours(c);
  const fates = { downed: 0, killed: 0 };
  for (let seed = 1; seed < 200; seed++) {
    const out = settle(c, { squadron: [mate.id], met: { [mate.id]: { downed: { how: 'brokeUp', by: 'other' }, killedYou: false, kills: 1 } }, seed });
    const news = out.news.find((n) => n.id === mate.id);
    fates[news.what]++;
    const m = out.rosters.compact.find((p) => p.id === mate.id);
    if (news.what === 'downed') {
      assert.ok(m.out >= 1 && m.record.downed === mate.record.downed + 1);
      assert.equal(m.xp, mate.xp + KILL_XP + RUN_XP, 'their kill and the run count (as a rival downed and living), not the survival');
    } else {
      assert.equal(m, undefined);
      assert.equal(out.rosters.compact.length, ours(c).length, 'a rookie in their place');
      assert.ok(out.dead.some((d) => d.callsign === mate.callsign));
    }
  }
  assert.ok(fates.downed > 20 && fates.killed > 20, JSON.stringify(fates));
});

test("the summary's war line has a word on each mate: kills and fate, repaired when read back", () => {
  const w = newWar(9);
  const [a, b] = pick(w.campaign).map((id) => ours(w.campaign).find((p) => p.id === id));
  const mate = (p) => ({ id: p.id, given: p.given, family: p.family, callsign: p.callsign });
  const met = { [a.id]: { downed: null, killedYou: false, kills: 2 }, [b.id]: { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 1 } };
  const line = bankWar(w, { side: 'compact', sector: 6, seed: 3, war: { line: 0, squadron: [mate(a), mate(b)] } }, NO_TALLY, met).line;
  assert.deepEqual(line.squadron[0], { id: a.id, name: `${a.given} ${a.family}`, callsign: a.callsign, kills: 2, fate: 'flew' });
  assert.equal(line.squadron[1].kills, 1);
  assert.ok(['downed', 'killed'].includes(line.squadron[1].fate));
  assert.equal(line.squadron[1].out !== undefined, line.squadron[1].fate === 'downed');
  assert.deepEqual(mergeWarLine(structuredClone(line)), line, 'a sound line is kept');
  const junk = { ...structuredClone(line), squadron: [{ ...line.squadron[0], kills: -4, fate: 'lost', out: 3 }, 'x', { callsign: 'NONAME' }] };
  assert.deepEqual(mergeWarLine(junk).squadron, [{ ...line.squadron[0], kills: 0, fate: 'flew' }]);
  assert.deepEqual(mergeWarLine({ ...structuredClone(line), squadron: undefined }).squadron, [], 'a line from before the squadron');
});

test('banking a run settles its squadron, and the dead leave the pick (their rookie is not picked for you)', () => {
  const w = newWar(9);
  const [a, b] = pick(w.campaign);
  const run = { side: 'compact', sector: 6, seed: 3, war: { line: 0, squadron: [{ id: a }, { id: b }] } };
  let killed = 0;
  for (let seed = 1; seed < 80; seed++) {
    const met = { [a]: { downed: { how: 'brokeUp', by: 'other' }, killedYou: false, kills: 0 } };
    const out = bankWar(w, { ...run, seed }, NO_TALLY, met).war.campaign;
    const alive = ours(out).some((p) => p.id === a);
    if (!alive) killed++;
    assert.deepEqual(pick(out), alive ? [a, b] : [b], `seed ${seed}`);
  }
  assert.ok(killed > 5);
  assert.ok(TIER_XP.regular > 0);
});

test("the run-over screen's squadron cards: each mate's kills and fate, their downing not said again among the pilots", () => {
  const line = {
    name: 'The Rim', side: 'compact', from: 0, to: 3, runs: 2, reasons: [], weight: 1, resolved: null,
    squadron: [
      { id: 'a', name: 'Anwen Soll', callsign: 'KITE', kills: 3, fate: 'flew' },
      { id: 'b', name: 'Bram Teo', callsign: 'ORCA', kills: 0, fate: 'downed', out: 2 },
    ],
    pilots: [
      { id: 'b', side: 'compact', name: 'Bram Teo', callsign: 'ORCA', what: 'downed', out: 2 },
      { id: 'a', side: 'compact', name: 'Anwen Soll', callsign: 'KITE', what: 'promoted', tier: 'regular' },
    ],
  };
  const shown = (w) => summaryModel({ ...mergeSummary({}), war: w });
  const m = shown(line);
  assert.deepEqual(m.crew.map((c) => `${c.callsign} ${c.small}: ${c.word}`), ['KITE Anwen Soll · 3 kills: Came home', 'ORCA Bram Teo: Shot down, back in 2 runs']);
  assert.deepEqual(m.news.lines.map((n) => `${n.callsign} ${n.text}`), ['KITE is now a regular']);
  assert.deepEqual(shown({ ...line, squadron: [] }).crew, []);
});

test("the curve's model of a squadron: mates take places first, each a whole wingman at their tier's measured fire, under an elite's", () => {
  assert.ok(MATE_FIRE.rookie < MATE_FIRE.regular && MATE_FIRE.regular < MATE_FIRE.veteran && MATE_FIRE.veteran < ELITE_WING_FIRE);
  assert.deepEqual(squadronWing(8, 2, 0, false, ['veteran', 'rookie']), { wingmen: 2 * MATE_PRESENCE, fire: MATE_FIRE.veteran + MATE_FIRE.rookie });
  assert.deepEqual(squadronWing(8, 2, 0, false, ['veteran', 'veteran', 'veteran']), squadronWing(8, 2, 0, false, ['veteran', 'veteran']), 'no more fly than the places');
  const one = squadronWing(8, 3, 0, false, ['regular']), none = squadronWing(8, 2, 0);
  assert.equal(one.wingmen, MATE_PRESENCE + none.wingmen, 'the anonymous wing fills the rest');
  assert.equal(one.fire, MATE_FIRE.regular + none.fire);
  assert.deepEqual(squadronWing(8, 3, 0, true, ['regular']), { wingmen: MATE_PRESENCE + 2 * WING_PRESENCE, fire: MATE_FIRE.regular + 2 * ELITE_WING_FIRE }, "a Colonel's capital launches the rest as elites");
});
