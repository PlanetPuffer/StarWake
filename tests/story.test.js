// The score to settle and the nemesis, decided (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.1 and §4.2):
// src/sim/story.js, and what the bank (pilots.js, campaign.js) and the flights (seating.js, squad.js) make of it. How they
// fly is in tests/oaths.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BEATEN_MAX, NEMESIS, TITLES, dealings, mergeNemesis, nameNemesis, oaths, titlesFor } from '../src/sim/story.js';
import { bankWar, castFor, castOf, mergeWar, nextCampaign, newWar } from '../src/sim/campaign.js';
import { TIER_XP, tierOf } from '../src/sim/pilots.js';
import { drawFlight } from '../src/sim/seating.js';
import { leaderOf } from '../src/sim/squad.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';

const copy = (v) => structuredClone(v);
/** A pilot of the Hegemony's fresh roster, `at` its place, with a record with you and `deeds`. */
const rivalWith = (war, at, you = {}, more = {}) => {
  const p = war.campaign.rosters.hegemony[at];
  Object.assign(p.record.you, you);
  Object.assign(p, more);
  return p;
};
const fell = (who, at, more = {}) => ({ what: 'fell', who, ...(who === 'you' ? {} : { name: 'KITE' }), at, ...more });
const got = (who, at, more = {}) => ({ what: 'got', who, ...(who === 'you' ? {} : { name: 'KITE' }), at, ...more });
const run = (extra = {}) => ({ side: 'compact', sector: 5, seed: 9, war: { line: 0, squadron: [] }, ...extra });
const downed = (by, more = {}) => ({ downed: { how: 'brokeUp', by, ...(by === 'you' ? { who: 'you' } : {}), ...more }, killedYou: false, kills: 0 });

test("an oath: a rival whose latest fall was to you comes for you, or for the squadmate it was to, if they fly here", () => {
  const rival = (id, owes) => ({ id, ...(owes ? { owes } : {}) });
  const mate = (id, deeds) => ({ id, ...(deeds ? { deeds } : {}) });
  assert.deepEqual(oaths([rival('r1', 'you')], []), { theirs: { by: 'r1', to: 'you' }, yours: null });
  assert.deepEqual(oaths([rival('r1', 'm1')], [mate('m1')]), { theirs: { by: 'r1', to: 'm1' }, yours: null });
  assert.deepEqual(oaths([rival('r1', 'm1')], [mate('m2')]), { theirs: null, yours: null }, 'the mate they want is not here: only talk');
  assert.deepEqual(oaths([rival('r1')], [mate('m1')]), { theirs: null, yours: null });
  assert.deepEqual(oaths([rival('r1', 'm1'), rival('r2', 'you')], [mate('m1')]).theirs, { by: 'r1', to: 'm1' }, 'one a side: the first of the flight, its leader');
});

test('a squadmate swears back at the rival who shot them down, or killed a friend beside them; one a side', () => {
  const mates = [
    { id: 'm1', deeds: [got('r1', 3)] },
    { id: 'm2', deeds: [{ what: 'lost', who: 'm9', name: 'LARK', by: 'r1', at: 2 }] },
    { id: 'm3', deeds: [fell('r1', 1)] },
  ];
  assert.deepEqual(oaths([{ id: 'r1' }], mates).yours, { by: 'm2', to: 'r1' });
  assert.deepEqual(oaths([{ id: 'r1' }], mates.slice(2)).yours, { by: 'm3', to: 'r1' });
  assert.equal(oaths([{ id: 'r2' }], mates).yours, null);
});

test('a cast carries whom a rival owes, their latest fall alone, and their title; a rival with neither is cast as before', () => {
  const war = newWar(4), p = war.campaign.rosters.hegemony[0];
  const plain = castOf(p);
  assert.ok(!('owes' in plain) && !('nemesis' in plain));
  p.deeds = [got('m1', 5), fell('m1', 4), fell('you', 2)];
  assert.equal(castOf(p).owes, 'm1');
  p.nemesis = { title: TITLES.closer, falls: 1 };
  assert.deepEqual(castOf(p).nemesis, { title: TITLES.closer, falls: 1 });
});

test('titles come of what the two of you have done', () => {
  const p = (you, deeds = []) => ({ record: { you: { kills: 0, downed: 0, wing: 0, ...you } }, deeds });
  const fit = (pilot, was = null) => titlesFor(pilot, { was, front: 'Here' }).sort();
  assert.deepEqual(fit(p({ downed: 2 })), [TITLES.buried]);
  assert.deepEqual(fit(p({ kills: 2 })), [TITLES.closer]);
  assert.deepEqual(fit(p({ kills: 1, downed: 1 })), [TITLES.level]);
  assert.deepEqual(fit(p({ kills: 3, downed: 2 })), [TITLES.buried, TITLES.closer, TITLES.regular].sort());
  assert.deepEqual(fit(p({ kills: 2, wing: 3 })), [TITLES.closer, TITLES.friend].sort());
  assert.deepEqual(fit(p({ kills: 2 }, [got('you', 9), got('m1', 8), got('m2', 7)])), [TITLES.closer, TITLES.wings].sort());
  assert.deepEqual(fit(p({ kills: 2 }, [got('you', 9, { front: 'There' })])), [TITLES.closer, TITLES.memory].sort());
  // Six runs between two dealings: by their two deeds with you, or by the one this run's took the place of.
  assert.deepEqual(fit(p({ kills: 1, downed: 1 }, [got('you', 9), fell('you', 3)])), [TITLES.level, TITLES.patient].sort());
  assert.deepEqual(fit(p({ downed: 2 }, [fell('you', 9, { n: 2 })]), p({ downed: 1 }, [fell('you', 3)])), [TITLES.buried, TITLES.patient].sort());
  assert.deepEqual(fit(p({ downed: 2 }, [fell('you', 9, { n: 2 })]), p({ downed: 1 }, [fell('you', 4)])), [TITLES.buried]);
});

test('the nemesis: the living rival with the most dealings, from two; the last met of equals; one at a time; no title twice', () => {
  const war = newWar(4), roster = war.campaign.rosters.hegemony, of = (more = {}) => nameNemesis(roster, { was: roster, front: 'Here', beaten: [], rng: createRng(1), ...more });
  assert.equal(of(), null, 'nobody with a dealing');
  rivalWith(war, 0, { downed: 1 });
  assert.equal(of(), null, 'one dealing is none');
  rivalWith(war, 1, { kills: 1, downed: 1 }, { deeds: [fell('you', 3)] });
  rivalWith(war, 2, { downed: 2 }, { deeds: [fell('you', 5)] });
  assert.deepEqual(of(), { id: roster[2].id, title: TITLES.buried });
  rivalWith(war, 3, { kills: 2, downed: 1 });
  assert.equal(of().id, roster[3].id);
  assert.equal(of({ beaten: [{ title: TITLES.closer }] }).title, TITLES.other, 'a title is not given twice while it is remembered');
  roster[0].nemesis = { title: TITLES.closer, falls: 0 };
  assert.equal(of(), null, 'there is one');
});

/** A war with a named nemesis on the Hegemony's roster. */
function withNemesis(falls = 0, more = {}) {
  const war = newWar(4);
  const p = rivalWith(war, 6, { downed: 2 }, { xp: 1, nemesis: { title: TITLES.buried, falls }, ...more });
  return { war, p, find: (w) => w.campaign.rosters.hegemony.find((x) => x.id === p.id) };
}

test('at the bank a nemesis is named, raised to a regular, and it is news', () => {
  const war = newWar(4), p = rivalWith(war, 6, { downed: 1 }, { xp: 0, deeds: [fell('you', 0)] });
  let banked = null;
  for (let seed = 0; !banked || !banked.war.campaign.rosters.hegemony.some((x) => x.id === p.id); seed++) banked = bankWar(copy(war), run({ seed }), {}, { [p.id]: downed('you', { how: 'burned' }) }); // one they lived through
  const now = banked.war.campaign.rosters.hegemony.find((x) => x.id === p.id);
  assert.deepEqual(now.nemesis, { title: TITLES.buried, falls: 0 });
  assert.equal(tierOf(now.xp), 'regular');
  assert.ok(now.xp >= TIER_XP.regular);
  const said = banked.line.pilots.find((n) => n.what === 'named');
  assert.deepEqual([said.id, said.title, said.callsign], [p.id, TITLES.buried, p.callsign]);
  assert.equal(banked.line.pilots[0], said, 'said first');
});

test('a nemesis lives through your first two victories, and through any other death; the third is the last', () => {
  for (let seed = 0; seed < 40; seed++) {
    const { war, p, find } = withNemesis(0);
    let w = war;
    const others = bankWar(copy(w), run({ seed }), {}, { [p.id]: downed('other') });
    assert.deepEqual(find(others.war).nemesis, { title: TITLES.buried, falls: 0 }, 'a squadmate\'s kill counts for nothing');
    assert.ok(find(others.war).out > 0, 'but they are out for it');
    for (const falls of [1, 2]) {
      const r = bankWar(w, run({ seed }), {}, { [p.id]: downed('you') });
      assert.equal(find(r.war).nemesis.falls, falls);
      assert.ok(find(r.war).out >= 5);
      find(r.war).out = 0;
      w = r.war;
    }
    const last = bankWar(w, run({ seed }), {}, { [p.id]: downed('you') });
    assert.equal(find(last.war), undefined, 'gone');
    const [bar] = last.war.beaten;
    assert.deepEqual([bar.callsign, bar.title, bar.side, bar.front], [p.callsign, TITLES.buried, 'hegemony', war.campaign.front.name]);
    assert.equal(last.line.pilots.filter((n) => n.id === p.id).map((n) => n.what).join(), 'beaten');
    assert.ok(!last.war.campaign.rosters.hegemony.some((x) => x.nemesis), 'the next is not named in the same breath');
  }
});

test('a victory in a duel counts as any other does', () => {
  const { war, p, find } = withNemesis(0);
  const r = bankWar(war, run(), {}, { [p.id]: downed('you', { duel: true }) });
  assert.equal(find(r.war).nemesis.falls, 1);
  assert.ok(find(r.war).out <= 3, 'out as a duel puts them out');
});

test('a nemesis goes on to the next front whatever their tier, in one of its three places', () => {
  const { war, p } = withNemesis(1);
  for (const q of war.campaign.rosters.hegemony) if (q !== p) q.xp = 20;
  const next = nextCampaign(war.campaign, []).rosters.hegemony, them = next.find((x) => x.id === p.id);
  assert.deepEqual(them.nemesis, { title: TITLES.buried, falls: 1 });
  assert.equal(them.out, 0);
  assert.equal(next.filter((x) => war.campaign.rosters.hegemony.some((y) => y.id === x.id)).length, 3);
});

test('change sides and the title sleeps: a colleague dies as any does, their runs pass, and the new enemy may have one', () => {
  const { war, p, find } = withNemesis(1);
  const r = bankWar(war, run({ side: 'hegemony' }), {}, {});
  if (find(r.war)) assert.deepEqual(find(r.war).nemesis, { title: TITLES.buried, falls: 1 });
  const q = r.war.campaign.rosters.compact[0];
  q.record.you.downed = 2;
  q.out = 0;
  const named = bankWar(r.war, run({ side: 'hegemony' }), {}, {});
  assert.ok(named.war.campaign.rosters.compact.find((x) => x.id === q.id).nemesis);
  // Asleep, they have no more lives than any pilot of yours.
  let died = 0;
  for (let seed = 0; seed < 60; seed++) {
    const w = withNemesis(1);
    const mate = castOf(w.p);
    const out = bankWar(w.war, run({ side: 'hegemony', seed, war: { line: 0, squadron: [mate] } }), {}, { [w.p.id]: downed('other') });
    if (!w.find(out.war)) died++;
    assert.equal(out.war.beaten, undefined);
  }
  assert.ok(died > 20, `${died} of 60`);
});

test('the bars: the last six, newest first, on whichever ship you fly; kept over a front and over a side at peace', () => {
  let w = newWar(4);
  for (let n = 1; n <= 8; n++) {
    const p = rivalWith(w, 0, { downed: 4 }, { callsign: `N${n}`, nemesis: { title: TITLES.regular, falls: 2 }, out: 0 });
    w = bankWar(w, run({ seed: n }), {}, { [p.id]: downed('you') }).war;
    for (const q of w.campaign.rosters.hegemony) delete q.nemesis;
  }
  assert.deepEqual(w.beaten.map((b) => b.callsign), ['N8', 'N7', 'N6', 'N5', 'N4', 'N3']);
  assert.equal(BEATEN_MAX, 6);
  const won = bankWar({ ...w, campaign: { ...w.campaign, line: 99 } }, run({ war: { line: 99, squadron: [] } }), { rivalCleared: 9 });
  assert.ok(won.line.resolved);
  assert.equal(won.war.beaten.length, 6);
  const progress = { ...startingProgress(1), side: 'compact', war: w };
  assert.equal(shipStats(progress).bars, 6);
  assert.equal(shipStats(progress, 'gunship').bars, 6);
  assert.equal(shipStats(startingProgress(1)).bars, 0);
});

test('a save: titles and bars kept and repaired, a save from before them as it was', () => {
  const { war, p } = withNemesis(2);
  war.beaten = [{ name: 'A B', callsign: 'KITE', side: 'compact', title: TITLES.closer, front: 'There', at: 4 }];
  const back = mergeWar(JSON.parse(JSON.stringify(war)), 1);
  assert.deepEqual(back.campaign.rosters.hegemony.find((x) => x.id === p.id).nemesis, { title: TITLES.buried, falls: 2 });
  assert.deepEqual(back.beaten, war.beaten);
  for (const bad of [7, {}, { title: 'the Best', falls: 0 }, { title: TITLES.closer, falls: -1 }]) assert.equal(mergeNemesis(bad), undefined);
  assert.deepEqual(mergeNemesis({ title: TITLES.closer, falls: 9 }), { title: TITLES.closer, falls: NEMESIS.lives - 1 });
  war.campaign.rosters.hegemony[0].nemesis = { title: TITLES.closer, falls: 0 };
  war.beaten = [{ name: 'A B' }, 3, ...Array.from({ length: 9 }, () => ({ name: 'A B', callsign: 'KITE', side: 'compact', title: TITLES.closer, front: 'There', at: 4 }))];
  const fixed = mergeWar(JSON.parse(JSON.stringify(war)), 1);
  assert.equal(fixed.campaign.rosters.hegemony.filter((x) => x.nemesis).length, 1, 'one a side');
  assert.equal(fixed.beaten.length, 6);
  const old = newWar(4), read = mergeWar(JSON.parse(JSON.stringify(old)), 1);
  assert.ok(!('beaten' in read));
  assert.deepEqual(read, old);
});

test('who leads: one sworn to you, else the nemesis, else one with a score, else the best', () => {
  const p = (id, more) => ({ id, tier: 'rookie', rival: false, ...more });
  const best = p('best', { tier: 'veteran' }), score = p('score', { rival: true }), nemesis = p('nemesis', { rival: true, nemesis: {} }), sworn = p('sworn', { rival: true, owes: 'you' });
  const other = p('other', { tier: 'veteran', owes: 'm1' });
  assert.equal(leaderOf([best, score, nemesis, sworn, other]).id, 'sworn');
  assert.equal(leaderOf([best, score, nemesis]).id, 'nemesis');
  assert.equal(leaderOf([best, score, other]).id, 'score');
  assert.equal(leaderOf([p('a', {}), other]).id, 'other', 'an oath to a mate is no score of yours');
});

test('a nemesis still to be met is drawn before any other score, and leads their flight', () => {
  const war = newWar(4);
  for (const i of [0, 1, 2]) rivalWith(war, i, { downed: 1 }, { xp: 20 });
  const n = rivalWith(war, 6, { downed: 2 }, { xp: 4, nemesis: { title: TITLES.buried, falls: 0 } });
  const cast = castFor(war.campaign, 'compact'), waves = [[{ role: 'dart', count: 4, side: 'hegemony' }]];
  let led = 0, met = 0;
  for (let seed = 0; seed < 60; seed++) {
    const first = drawFlight(createRng(seed), 12, waves, { cast, due: cast.filter((p) => p.rival).map((p) => p.id), forced: false });
    assert.equal(first.flight.pilots[0].id, n.id);
    const again = drawFlight(createRng(seed), 12, waves, { cast, due: cast.filter((p) => p.rival && p.id !== n.id).map((p) => p.id), forced: false }).flight.pilots;
    if (!again.some((p) => p.id === n.id)) continue;
    met++;
    if (again[0].id === n.id) led++;
  }
  assert.ok(met > 0 && led === met, `met again they lead still: ${led} of ${met}`);
});
