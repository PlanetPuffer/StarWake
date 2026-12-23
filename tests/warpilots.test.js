// The war's named pilots in the campaign (the war design, §2): both rosters in the save, settled when a run is banked
// (shot down, recovery, rookies in place of the dead, records, experience and tiers), their push on the front line,
// and a fresh cast for the next front with a few veterans carried over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARRY_VETERANS, MOVES, PILOT_PUSH, TIER_PUSH,
  bankWar, castFor, mergeWar, newWar, nextCampaign, pilotReasons,
} from '../src/sim/campaign.js';
import { RECKONING, RECOVERY, RIVAL_RECOVERY, ROSTER_SIZE, TIER_XP, fullName, settlePilots, tierOf } from '../src/sim/pilots.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { rankPerks } from '../src/sim/ranks.js';

const NO_TALLY = Object.freeze({ rivalCleared: 0, borderCleared: 0, frontLost: 0 });
const run = (side = 'compact', extra = {}) => ({ side, sector: 4, seed: 5, war: { line: 0 }, ...extra });
const war = (seed = 3) => newWar(seed);
const rival = (w) => w.campaign.rosters.hegemony;
const ours = (w) => w.campaign.rosters.compact;

test('a new war holds a roster of eight for each side at war, no name on both', () => {
  const w = war();
  for (const side of SIDE_IDS) assert.equal(w.campaign.rosters[side].length, ROSTER_SIZE);
  const names = SIDE_IDS.flatMap((s) => w.campaign.rosters[s].map(fullName));
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(w.campaign.dead, []);
  assert.deepEqual(newWar(3), w, 'drawn from the seed');
});

test('a save from before the pilots gets a fresh cast; a saved one is repaired field by field', () => {
  const w = war();
  const { rosters, made, dead, ...before } = w.campaign;
  const old = mergeWar({ campaign: before, history: [] }, 1);
  assert.deepEqual(old.campaign.rosters, w.campaign.rosters, 'the cast its seed would have drawn');
  assert.equal(old.campaign.made, made);
  const saved = structuredClone(w);
  saved.campaign.rosters.hegemony[0].traits.nerve = 'brave';
  saved.campaign.rosters.compact.splice(2, 3);
  saved.campaign.dead = [{ name: 'Nobody Here', callsign: 'X', side: 'compact' }, 'junk'];
  const repaired = mergeWar(saved, 1);
  assert.equal(repaired.campaign.rosters.compact.length, ROSTER_SIZE);
  assert.equal(repaired.campaign.rosters.hegemony[0].traits.nerve, 0.4);
  assert.deepEqual(repaired.campaign.dead, [{ name: 'Nobody Here', callsign: 'X', side: 'compact', notable: false }]);
  assert.deepEqual(mergeWar(structuredClone(w), 1), w, 'a sound save is kept as it is');
});

test('a roster repaired again and again never repeats an id, on either side: each refill is a new pilot of the campaign', () => {
  let w = war();
  const ids = () => SIDE_IDS.flatMap((s) => w.campaign.rosters[s].map((p) => p.id));
  for (let i = 0; i < 3; i++) {
    const saved = structuredClone(w);
    saved.campaign.rosters.compact.splice(i, 1);
    w = mergeWar(saved, 1);
    assert.equal(new Set(ids()).size, 2 * ROSTER_SIZE, `repair ${i + 1}: an id repeated`);
  }
  const crossed = structuredClone(w);
  crossed.campaign.rosters.hegemony[0] = { ...crossed.campaign.rosters.compact[0], callsign: crossed.campaign.rosters.hegemony[0].callsign };
  w = mergeWar(crossed, 1);
  assert.equal(new Set(ids()).size, 2 * ROSTER_SIZE, "a pilot copied onto the other side's roster is dropped there");
});

test("the cast a run meets: the rival's pilots not recovering, each at their tier with their kit and traits now; none unaligned", () => {
  const w = war();
  rival(w)[1].out = 2;
  const cast = castFor(w.campaign, 'compact');
  assert.equal(cast.length, ROSTER_SIZE - 1);
  assert.ok(cast.every((p) => p.side === 'hegemony' && p.kit && p.traits && typeof p.tier === 'string' && p.rival === false));
  assert.ok(!cast.some((p) => p.id === rival(w)[1].id), 'a pilot recovering flies nothing');
  assert.ok(castFor(w.campaign, 'hegemony').every((p) => p.side === 'compact'));
  assert.deepEqual(castFor(w.campaign, null), []);
  rival(w)[0].record.you.kills = 1;
  assert.equal(castFor(w.campaign, 'compact')[0].rival, true, 'one who downed you is your rival');
});

test('a rival you downed is out RIVAL_RECOVERY runs if they live (the owner, 2026-12-08), or gone and replaced by a fresh rookie at once', () => {
  let lived = 0, died = 0;
  for (let seed = 0; seed < 60; seed++) {
    const w = war(seed);
    const p = rival(w)[3];
    const out = bankWar(w, run('compact', { seed }), NO_TALLY, { [p.id]: { downed: { how: 'brokeUp', by: 'you' }, killedYou: false, kills: 0 } });
    const r = rival(out.war);
    assert.equal(r.length, ROSTER_SIZE, 'a roster is always eight');
    const after = r.find((q) => q.id === p.id);
    if (after) {
      lived++;
      assert.ok(after.out >= RIVAL_RECOVERY[0] && after.out <= RIVAL_RECOVERY[1], `out ${after.out}`);
      assert.equal(after.record.downed, 1);
      assert.equal(after.record.you.downed, 1);
    } else {
      died++;
      const rookie = r[3];
      assert.equal(tierOf(rookie.xp), 'rookie');
      assert.notEqual(fullName(rookie), fullName(p));
      assert.ok(out.war.campaign.dead.some((d) => d.name === fullName(p)));
    }
  }
  assert.ok(lived > 0 && died > 0, `${lived} lived, ${died} died`);
});

test('a rival downed by anyone else is out the ordinary RECOVERY runs if they live', () => {
  let lived = 0;
  for (let seed = 0; seed < 60; seed++) {
    const w = war(seed), p = rival(w)[3];
    const after = rival(bankWar(w, run('compact', { seed }), NO_TALLY, { [p.id]: { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 0 } }).war).find((q) => q.id === p.id);
    if (!after) continue;
    lived++;
    assert.ok(after.out >= RECOVERY[0] && after.out <= RECOVERY[1], `out ${after.out}`);
  }
  assert.ok(lived > 0);
  assert.ok(RIVAL_RECOVERY[0] > RECOVERY[1], 'out for longer, every time');
});

test('nerve and how they died weigh the roll: a ship that burns spares its pilot more often than one that breaks up', () => {
  const lives = (how, nerve) => {
    let n = 0;
    for (let seed = 0; seed < 200; seed++) {
      const w = war(seed % 7);
      const p = rival(w)[2];
      p.traits.nerve = nerve;
      p.xp = 0;
      const out = bankWar(w, run('compact', { seed }), NO_TALLY, { [p.id]: { downed: { how, by: 'you' }, killedYou: false, kills: 0 } });
      if (rival(out.war).some((q) => q.id === p.id)) n++;
    }
    return n;
  };
  assert.ok(lives('burned', 0.2) > lives('brokeUp', 0.2), 'burning is kinder than breaking up');
  assert.ok(lives('brokeUp', 1) > lives('brokeUp', 0), 'nerve helps');
});

/** The odds settlePilots rolls for the one pilot `side` loses, met by a run flown for the Compact. */
function oddsOf(side, how, nerve, { by = 'you', duel = false, seat = 1, xp = 0 } = {}) {
  const w = war();
  const p = w.campaign.rosters[side][3];
  p.traits.nerve = nerve;
  p.xp = xp;
  if (seat > 1) p.upgrades = { seat };
  const odds = [];
  // Every roll but your side's reckoning comes up: nobody else is lost, so the odds left are the pilot's own.
  settlePilots(w.campaign.rosters, {
    side: 'compact', rival: 'hegemony', met: { [p.id]: { downed: { how, by, duel }, killedYou: false, kills: 0 } }, squadron: side === 'compact' ? [p.id] : [],
    rng: { chance: (x) => (odds.push(x), x !== RECKONING), int: (lo) => lo }, seed: w.campaign.seed, made: w.campaign.made, taken: [], perks: rankPerks(0),
  });
  return odds.filter((x) => x !== RECKONING);
}

test("a downed rival lives on your pilots' odds for the same loss and nerve plus 0.2, at most 0.9 (the rival flights design, §5)", () => {
  for (const [how, nerve] of [['brokeUp', 0], ['brokeUp', 0.6], ['burned', 0]]) {
    const [yours] = oddsOf('compact', how, nerve);
    for (const by of [{ by: 'you' }, { by: 'other' }, { by: 'you', duel: true }]) {
      const [theirs] = oddsOf('hegemony', how, nerve, by);
      assert.ok(Math.abs(theirs - (yours + 0.2)) < 1e-9, `${how} at ${nerve} ${JSON.stringify(by)}: ${theirs} against ${yours}`);
    }
  }
  assert.deepEqual(oddsOf('hegemony', 'burned', 1, { xp: TIER_XP.veteran }), [0.9], 'the steadiest veteran still dies one time in ten');
  assert.deepEqual(oddsOf('compact', 'burned', 1, { seat: 5 }), [1], 'the cap is a rival\'s: your ejection seat still goes past it');
});

test('a run settles the record: kills, kills of you, runs flown; experience from flying, meeting you and living, and kills', () => {
  const w = war();
  const p = rival(w)[4];
  const xp = p.xp;
  const out = bankWar(w, run(), NO_TALLY, { [p.id]: { downed: null, killedYou: true, kills: 2 } });
  const after = rival(out.war).find((q) => q.id === p.id);
  assert.deepEqual(after.record, { runs: 1, kills: 3, downed: 0, you: { kills: 1, downed: 0, wing: 0 } });
  assert.ok(after.xp > xp + 3, `xp ${xp} → ${after.xp}`);
  const idle = rival(out.war).find((q) => q.id === rival(w)[5].id);
  assert.equal(idle.record.runs, 1, 'every active pilot fights somewhere on the front each run');
  assert.ok(idle.xp > rival(w)[5].xp);
});

test('a pilot recovering counts down a run each banked run, and returns', () => {
  const w = war();
  rival(w)[0].out = 2;
  const once = bankWar(w, run(), NO_TALLY, {}).war;
  assert.equal(rival(once)[0].out, 1);
  assert.equal(rival(once)[0].record.runs, rival(w)[0].record.runs, 'no run flown while recovering');
  assert.equal(rival(bankWar(once, run(), NO_TALLY, {}).war)[0].out, 0);
});

test("a tier rises with experience, and the kit with it; a rookie becomes a regular", () => {
  const w = war();
  const p = rival(w).find((q) => tierOf(q.xp) === 'rookie');
  p.xp = TIER_XP.regular - 1;
  const out = bankWar(w, run(), NO_TALLY, {});
  assert.equal(tierOf(rival(out.war).find((q) => q.id === p.id).xp), 'regular');
  assert.ok(out.line.pilots.some((n) => n.id === p.id && n.what === 'promoted' && n.tier === 'regular'));
});

test("your side's pilots fight elsewhere on the front: now and then one is downed in the reckoning, at low odds", () => {
  let downed = 0, runs = 0;
  for (let seed = 0; seed < 100; seed++) {
    const out = bankWar(war(seed), run('compact', { seed }), NO_TALLY, {});
    downed += ours(out.war).filter((p) => p.out > 0).length + out.war.campaign.dead.filter((d) => d.side === 'compact').length;
    runs += ROSTER_SIZE;
    assert.ok(rival(out.war).every((p) => p.out === 0), 'the rival loses pilots only to you');
  }
  assert.ok(downed > 0 && downed / runs < 2 * RECKONING, `${downed} of ${runs}`);
});

test("the recovery perk: your side's downed pilots are out a run less, never under one; the rival's are not", () => {
  const outs = (perks) => {
    const ours = [], theirs = [];
    for (let seed = 0; seed < 300; seed++) {
      const w = war(seed % 7);
      const p = rival(w)[1];
      const out = bankWar(w, run('compact', { seed }), NO_TALLY, { [p.id]: { downed: { how: 'burned', by: 'you' }, killedYou: false, kills: 0 } }, perks);
      ours.push(...ours_(out.war).filter((q) => q.out > 0).map((q) => q.out));
      theirs.push(...rival(out.war).filter((q) => q.out > 0).map((q) => q.out));
    }
    return { ours, theirs };
  };
  const ours_ = (w) => w.campaign.rosters.compact;
  const plain = outs(rankPerks(0)), perked = outs(rankPerks(4));
  const mean = (a) => a.reduce((n, x) => n + x, 0) / a.length;
  assert.equal(rankPerks(4).recovery, 1);
  assert.ok(plain.ours.length > 10 && perked.ours.length > 10, 'too few downed in the reckoning to tell');
  assert.ok(Math.max(...perked.ours) <= 2 && Math.min(...perked.ours) >= 1, `perked out ${[...new Set(perked.ours)]}`);
  assert.ok(Math.max(...plain.ours) === 3);
  assert.ok(mean(perked.ours) < mean(plain.ours));
  assert.deepEqual(perked.theirs, plain.theirs, "the rival's recovery is their own");
});

test('the reckoning downs only pilots who flew: one recovering through the run is spared it', () => {
  for (let seed = 0; seed < 200; seed++) {
    const w = war(seed % 5);
    ours(w).forEach((p) => { p.out = 1; });
    const out = bankWar(w, run('compact', { seed }), NO_TALLY, {});
    assert.ok(ours(out.war).every((p) => p.out === 0 && p.record.downed === 0), `seed ${seed}: one recovering was downed`);
  }
});

test("the pilots push: each side's active pilots for their side, a veteran more", () => {
  const w = war();
  const reasons = pilotReasons(w.campaign, 'compact');
  const mine = reasons.find((r) => r.key === 'ourPilots'), theirs = reasons.find((r) => r.key === 'theirPilots');
  const weight = (r) => r.filter((p) => p.out === 0).reduce((n, p) => n + TIER_PUSH[tierOf(p.xp)], 0);
  assert.equal(mine.count, ROSTER_SIZE);
  assert.ok(Math.abs(mine.move - PILOT_PUSH * weight(ours(w))) < 1e-9);
  assert.ok(Math.abs(theirs.move + PILOT_PUSH * weight(rival(w))) < 1e-9);
  assert.ok(TIER_PUSH.veteran > TIER_PUSH.regular && TIER_PUSH.regular > TIER_PUSH.rookie);
  rival(w)[0].out = 1;
  assert.equal(pilotReasons(w.campaign, 'compact').find((r) => r.key === 'theirPilots').count, ROSTER_SIZE - 1, 'one recovering pushes nothing');
});

test('the pilots push in every banked run whatever its length, and the summary lists them', () => {
  const w = war();
  const out = bankWar(w, run('compact', { sector: 1 }), NO_TALLY, {});
  const keys = out.line.reasons.map((r) => r.key);
  assert.deepEqual(keys, ['ourPilots', 'theirPilots']);
  const push = out.line.reasons.reduce((n, r) => n + r.move, 0);
  assert.ok(Math.abs(out.line.to - Math.round(push)) <= 1, `${push} → ${out.line.to}`);
});

test("a rival you shot down moves the line MOVES.rivalDowned more, at the run's weight; one downed by anyone else, or met and alive, none", () => {
  const w = war(), [a, b, c] = castFor(w.campaign, 'compact');
  const met = {
    [a.id]: { downed: { how: 'burned', by: 'you' }, killedYou: false, kills: 0 }, [b.id]: { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 0 },
    [c.id]: { downed: null, killedYou: false, kills: 0 },
  };
  const out = bankWar(w, run('compact', { sector: 4 }), NO_TALLY, met);
  assert.deepEqual(out.line.reasons.find((r) => r.key === 'rivalDowned'), { key: 'rivalDowned', count: 1, move: MOVES.rivalDowned });
  assert.ok(MOVES.rivalDowned > MOVES.rivalCleared, 'a rival shot down counts for more than a sector cleared (the owner, 2026-12-08)');
  assert.ok(!bankWar(w, run('compact', { sector: 4 }), NO_TALLY, {}).line.reasons.some((r) => r.key === 'rivalDowned'));
});

test("a new front: a fresh cast on each side but for up to CARRY_VETERANS veterans carried over, no name reused", () => {
  const w = war();
  for (const side of SIDE_IDS) for (const p of w.campaign.rosters[side].slice(0, 4)) p.xp = TIER_XP.veteran + 2;
  const dead = [{ name: 'Gone Away', callsign: 'X', side: 'compact' }];
  const next = nextCampaign({ ...w.campaign, dead }, [{ name: 'Old', side: 'compact', won: true, runs: 7, dead: ['Long Gone'] }]);
  for (const side of SIDE_IDS) {
    const r = next.rosters[side];
    assert.equal(r.length, ROSTER_SIZE);
    const kept = r.filter((p) => w.campaign.rosters[side].some((q) => q.id === p.id));
    assert.equal(kept.length, CARRY_VETERANS);
    assert.ok(kept.every((p) => tierOf(p.xp) === 'veteran' && p.out === 0));
    assert.ok(!r.some((p) => ['Gone Away', 'Long Gone'].includes(fullName(p))));
  }
  assert.deepEqual(next.dead, []);
});

test('a campaign that ends puts its notable dead in the history, by name', () => {
  const w = war();
  w.campaign.line = 99;
  w.campaign.dead = [{ name: 'Aleran Dunmere', callsign: 'LUMEN', side: 'compact', notable: true }, { name: 'Pell Rosmere', callsign: 'KITE', side: 'compact', notable: false }];
  const out = bankWar(w, run('compact', { sector: 6 }), { ...NO_TALLY, rivalCleared: 5 }, {});
  assert.ok(out.line.resolved);
  assert.deepEqual(out.war.history[0].dead, ['Aleran Dunmere']);
  assert.deepEqual(mergeWar(out.war, 1).history[0].dead, ['Aleran Dunmere'], 'kept in the save');
});
