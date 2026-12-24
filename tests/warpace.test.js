// The war's length (the war design, §1 and §2): the war's model (tests/warkit.js) holds a campaign at about six to ten
// runs at ordinary play, won more often than not but not always, lost by weak play, early pushes easy and the last
// stretch to either end resisting, so it resolves slowly rather than flipping. The model keeps the pilots' deeds, so a
// rival with a score to settle and a nemesis (story.js) are in these figures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINE_END, LOSS_PAY, WIN_PAY } from '../src/sim/campaign.js';
import { TIER_XP, UPGRADE_MAX } from '../src/sim/pilots.js';
import { runCredits } from './economykit.js';
import { ORDINARY, STRONG, WEAK, campaign, mates, stories } from './warkit.js';

const CAMPAIGNS = 100;
const ordinary = Array.from({ length: CAMPAIGNS }, (_, seed) => campaign(seed, ORDINARY));

test('at ordinary play a campaign takes about six to ten runs, never resolves in a run or two, and is won more often than not', (t) => {
  const runs = ordinary.map((c) => c.runs).sort((a, b) => a - b);
  const mean = runs.reduce((a, b) => a + b, 0) / runs.length;
  const at = (q) => runs[Math.floor(q * (runs.length - 1))];
  const won = ordinary.filter((c) => c.won).length;
  t.diagnostic(`runs to resolve: mean ${mean.toFixed(2)}, 10th ${at(0.1)}, median ${at(0.5)}, 90th ${at(0.9)}, least ${runs[0]}, most ${runs[runs.length - 1]}; won ${won} of ${CAMPAIGNS}`);
  assert.ok(mean >= 6 && mean <= 10, `mean ${mean}`);
  assert.ok(at(0.5) >= 6 && at(0.5) <= 10, `median ${at(0.5)}`);
  assert.ok(runs[0] >= 4, `the quickest took ${runs[0]}`);
  assert.ok(runs.every(Number.isFinite), 'every campaign resolves');
  assert.ok(won > CAMPAIGNS / 2, `won ${won}`);
});

test('a rival flight is rare: a run at ordinary play meets fewer than one on the mean, and none in about half (the rival flights design, §2)', (t) => {
  const names = ordinary.flatMap((c) => c.names);
  const mean = names.reduce((a, b) => a + b, 0) / names.length, none = names.filter((n) => n === 0).length / names.length;
  t.diagnostic(`names met a run at ordinary play: mean ${mean.toFixed(2)}, none in ${names.filter((n) => n === 0).length} of ${names.length} runs, most ${Math.max(...names)}`);
  assert.ok(mean >= 0.5 && mean < 1, `mean ${mean}`);
  assert.ok(none >= 0.3 && none <= 0.6, `none in ${none}`);
});

test('early pushes are easy and the last stretch resists: a run moves the line less near the end than from the middle', (t) => {
  const pace = (keep) => {
    const m = ordinary.flatMap((c) => c.moves).filter(([from, to]) => keep(from) && to > from);
    return m.reduce((n, [from, to]) => n + (to - from), 0) / m.length;
  };
  const middle = pace((from) => Math.abs(from) < 30), last = pace((from) => from >= 70);
  t.diagnostic(`a forward run moves it ${middle.toFixed(1)} from the middle, ${last.toFixed(1)} from 70 on`);
  assert.ok(last < 0.75 * middle, `last ${last}, middle ${middle}`);
  // The last stretch, from 70, takes a run or more: it never flips from the middle third to the end in one.
  for (const c of ordinary) for (const [from, to] of c.moves) assert.ok(!(Math.abs(from) < 34 && Math.abs(to) >= LINE_END), `${from} → ${to}`);
});

test('weak play loses the war: the line moves back, and most such campaigns are lost', (t) => {
  const weak = Array.from({ length: 30 }, (_, seed) => campaign(1000 + seed, WEAK));
  const lost = weak.filter((c) => c.won === false).length;
  const runs = weak.filter((c) => Number.isFinite(c.runs)).map((c) => c.runs);
  const held = weak.filter((c) => c.won === null).map((c) => c.moves.at(-1)[1]);
  t.diagnostic(`weak play: ${lost} of 30 lost, ${weak.filter((c) => c.won).length} won, ${held.length} undecided in 40 runs (the line left at ${held.join(', ') || 'none'}); mean ${(runs.reduce((a, b) => a + b, 0) / (runs.length || 1)).toFixed(1)} runs to resolve`);
  assert.ok(lost > 15, `lost ${lost}`);
  assert.ok(ordinary.flatMap((c) => c.moves).some(([from, to]) => to < from), 'the line moves back at ordinary play too');
});

// The bonuses sized against the economy, as boss pay was (tests/economykit.js): a won war about half of what an
// ordinary run banks (one clearing six sectors, at the consumables design's ×1.5 combo), so a campaign's last run
// pays about half again; a lost one a fifth of a win. Standing: a win about two ordinary runs' (six sectors cleared,
// six bosses: 12 a run), a loss a fifth of it.
test("a won campaign pays about half an ordinary run's credits and two runs' standing; a lost one a fifth", (t) => {
  const run = runCredits(6, { combo: 1.5 }).total;
  t.diagnostic(`an ordinary run banks ${Math.round(run)}; a win pays ${WIN_PAY.credits} (×${(WIN_PAY.credits / run).toFixed(2)}), a loss ${LOSS_PAY.credits}`);
  assert.ok(WIN_PAY.credits / run >= 0.4 && WIN_PAY.credits / run <= 0.6, `×${WIN_PAY.credits / run}`);
  assert.equal(LOSS_PAY.credits, WIN_PAY.credits / 5);
  assert.ok(WIN_PAY.standing >= 2 * 12 && WIN_PAY.standing <= 2.5 * 12);
  assert.equal(LOSS_PAY.standing, WIN_PAY.standing / 5);
});

// Squadron upgrades (docs/superpowers/specs/2026-12-07-squadron-upgrades-design.md): your side's pilots push the line by
// tier, and the ejection seat and field medic keep more of them active. Past what credits can buy (every pilot of your
// side trained to a veteran, with the most seat and medic, from the first run, the replacements bare), the war still
// takes at least four runs and six on the mean.
test('a roster with everything bought from the first run still takes at least four runs, six on the mean', (t) => {
  const most = { kit: 1, armour: 1, seat: UPGRADE_MAX.seat, medic: UPGRADE_MAX.medic };
  const invest = (p) => {
    const c = p.war.campaign, up = (q) => ({ ...q, xp: Math.max(q.xp, TIER_XP.veteran), upgrades: most });
    return { ...p, war: { ...p.war, campaign: { ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map(up) } } } };
  };
  const runs = Array.from({ length: CAMPAIGNS }, (_, seed) => campaign(seed, ORDINARY, 40, invest).runs).sort((a, b) => a - b);
  const mean = runs.reduce((a, b) => a + b, 0) / runs.length;
  t.diagnostic(`runs to resolve: mean ${mean.toFixed(2)}, median ${runs[Math.floor(runs.length / 2)]}, least ${runs[0]}`);
  assert.ok(runs[0] >= 4, `the quickest took ${runs[0]}`);
  assert.ok(mean >= 6, `mean ${mean}`);
});

// Your capital improved (the capital tab, §4) is there in every squadron sector and its ward has every mate shot down there
// back after one run: more of your side fit to fly push the line. The weak pilot of the test above flies alone, where no
// improvement acts; with a full squadron they lose fewer wars than that however the ship is, and the ship must not move it.
test('with a full squadron and your capital improved in every part a war still takes six to ten runs, and weak play still wins none and loses about as many', (t) => {
  const every = { bays: 2, engines: 2, decks: 2 };
  const fought = (play, squadron, levels, seeds, from = 0) => Array.from({ length: seeds }, (_, seed) => campaign(from + seed, play, 40, undefined, squadron, levels));
  const [built, improved] = [{}, every].map((levels) => fought(ORDINARY, mates, levels, CAMPAIGNS).map((c) => c.runs)), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  t.diagnostic(`runs to resolve with a full squadron: mean ${mean(built).toFixed(2)} as built, ${mean(improved).toFixed(2)} improved, least ${Math.min(...improved)}`);
  assert.ok(mean(improved) >= 6 && mean(improved) <= 10, `mean ${mean(improved)}`);
  assert.ok(Math.min(...improved) >= 4, `the quickest took ${Math.min(...improved)}`);
  const [weak, helped] = [{}, every].map((levels) => fought(WEAK, mates, levels, 30, 1000)), lost = (wars) => wars.filter((c) => c.won === false).length;
  t.diagnostic(`weak play with a full squadron: ${lost(weak)} of 30 lost as built, ${lost(helped)} improved`);
  assert.ok(lost(weak) - lost(helped) <= 3, `weak play loses ${lost(weak)} as built, ${lost(helped)} improved`);
  assert.ok(helped.every((c) => c.won !== true), 'and wins none');
});

test('a score to settle and the nemesis happen about as often as they were meant to (the radio voices design, §4.1 and §4.2)', (t) => {
  for (const [name, play] of [['ordinary', ORDINARY], ['strong', STRONG]]) {
    const s = stories(play), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const firsts = s.first.filter((n) => n !== null).sort((a, b) => a - b), named = firsts.length / s.careers;
    t.diagnostic(`${name}: sworn to you ${(s.toYou / s.runs).toFixed(2)} a run; a nemesis in ${firsts.length} of ${s.careers} careers, first at run ${firsts[firsts.length >> 1]}, met ${mean(s.met).toFixed(1)} times in 30 runs, finished ${mean(s.ended).toFixed(2)}`);
    assert.ok(named >= 0.85, `${name}: named in ${named}`);
    assert.ok(mean(s.met) >= 3 && mean(s.met) <= 9, `${name}: met ${mean(s.met)}`);
    assert.ok(mean(s.ended) >= 0.4 && mean(s.ended) <= 2, `${name}: finished ${mean(s.ended)}`);
  }
});
