// The war's length (the war design, §1 and §2): a model of plausible runs over the real route cards, the real rival
// flights (the rival flights design, §2) and the real banking, to hold a campaign at about six to ten runs at ordinary play, won more often
// than not but not always, lost by weak play, early pushes easy and the last stretch to either end resisting, so it
// resolves slowly rather than flipping.
//
// The model: a pilot flying for the Compact launches each run with the line and the rival cast as they stand, picks a
// card at random at each warp, clears every sector to the last it reaches and dies in that one. In each sector the
// rival of its flight (seating.js, drawn on the sector's own planned waves) is met: each in turn is shot down by you
// with the play's odds (broken up a third of the time, else burned) while their flight's nerve holds (squad.js; those
// left when it breaks get away), and in the sector you die in, one you did not down may be
// the one who killed you. Ordinary play reaches sector 4 to 10 (evenly) and downs ORDINARY.downs of the names it
// meets; weak play sector 1 to 4, downing WEAK.downs.
//
// The war's pace is held with no squadron picked, so no duel comes. The rosters (the squadron duel design, §5) are
// held with three mates picked and flying each run, so squadron duels come (§4). A duel is won at
// `duels` odds, else lost, and puts out about as many pilots a side as the sim measured for that play
// (tests/tools/duelfight.mjs): `theirs` of theirs and `yours` of yours on the mean, two a side at most.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { DUEL, duelists } from '../src/sim/duel.js';
import { squadronFor } from '../src/sim/squadron.js';
import { rankPerks } from '../src/sim/ranks.js';
import { createSide, lose, stepSide } from '../src/sim/squad.js';
import { flightIn } from './flightkit.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { LINE_END, LOSS_PAY, WIN_PAY, castFor, lineFor } from '../src/sim/campaign.js';
import { TIER_XP, UPGRADE_MAX } from '../src/sim/pilots.js';
import { runCredits } from './economykit.js';

// A fleet battle (from sector 7, see battleroute.js) is won at `battles` odds: ordinary play wins more than it loses
// (unaided the battle is even, and your play tips it: tests/battlemodel.test.js), weak play loses more. Lost, the
// sector is not cleared but the run goes on (fleet battles PR 4); a battle brings no flight (it has no waves).
const ORDINARY = Object.freeze({ reach: [4, 10], downs: 0.6, killedBy: 0.3, battles: 0.65, duels: 0.55, theirs: 0.6, yours: 0.12 });
const WEAK = Object.freeze({ reach: [1, 4], downs: 0.25, killedBy: 0.5, battles: 0.35, duels: 0.3, theirs: 0.3, yours: 0.13 });
const STRONG = Object.freeze({ reach: [6, 14], downs: 0.8, killedBy: 0.2, battles: 0.8, duels: 0.7, theirs: 1.2, yours: 0.05 });
const PICKED = 3; // your mates picked

/** Your PICKED first fit pilots, as they fly (squadron.js squadronFor). */
function mates(campaign) {
  const picks = campaign.rosters.compact.filter((p) => p.out === 0).slice(0, PICKED).map((p) => p.id);
  return squadronFor({ ...campaign, squadron: { ...campaign.squadron, compact: picks } }, 'compact', rankPerks(5));
}

/** A duel flown in the model: its `result` and pilot log. */
function duelOf(run, play, rng) {
  const s = sectorOptions(run).sector;
  const drawn = duelists(rng.fork('duel'), { squadron: s.squadron, cast: s.pilots?.cast ?? [], places: s.mix.wing, theirs: s.mix.duel.theirs, sector: s.number, side: 'compact', rank: 5 });
  const won = rng.chance(play.duels), log = {};
  for (const [pilots, mean, by, winner] of [[drawn.mates, play.yours, 'other', won], [drawn.theirs, play.theirs, 'you', !won]]) {
    let out = 0;
    for (const p of pilots) {
      const downed = out < DUEL.out && rng.chance(mean / pilots.length) ? { how: rng.chance(1 / 3) ? 'brokeUp' : 'burned', by, duel: true } : null;
      if (downed) out++;
      log[p.id] = { downed, killedYou: false, kills: 0, ...(winner ? { duelXp: 1 } : {}), ...(p.reserve ? { reserve: true } : {}) };
    }
  }
  return { result: won ? 'won' : 'lost', log };
}

const sim = (cleared, pilotLog, battleOver = null, flight = null) => ({ flight,
  score: 0, kills: 0, cleared, battleOver, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, pilotLog,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** What a sector logs of the pilots met in it (world.js `pilotLog`), flown by `play` from `rng`; `died` there or not. */
function logOf(met, play, rng, died) {
  const log = {};
  let killer = died;
  const side = met.length > 1 ? createSide(met.map((_, i) => i)) : null; // a flight's nerve (squad.js)
  for (const [i, p] of met.entries()) {
    let downed = null;
    if (!side?.broken && rng.chance(play.downs)) {
      downed = { how: rng.chance(1 / 3) ? 'brokeUp' : 'burned', by: 'you' };
      if (side) {
        lose(side, i);
        stepSide(side, { members: [], yours: [], you: { id: -1 } }, 0); // breaks at half
      }
    }
    const killedYou = !downed && killer && rng.chance(play.killedBy);
    if (killedYou) killer = false;
    log[p.id] = { downed, killedYou, kills: 0 };
  }
  return log;
}

/** One run banked into `progress`, reaching sector `reach` (picks and outcomes from `rng`): the progress after it, and the names met. */
function fly(progress, rng, reach, play, squadron = () => []) {
  const c = progress.war.campaign;
  let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', progress.side, {}, lineFor(c, progress.side), castFor(c, progress.side), squadron(c));
  const names = new Set();
  let duels = 0, log_ = {};
  const sector = (died) => {
    if (run.mix.duel) {
      const { result, log } = duelOf(run, play, rng.fork(`sector ${run.sector}`));
      duels++;
      log_ = log;
      return { ...sim(result === 'won' && !died, log), duel: { over: died ? 'lost' : result } };
    }
    const flight = flightIn(run), met = flight?.pilots ?? [];
    for (const p of met) names.add(p.id);
    const log = logOf(met, play, rng, died);
    log_ = log;
    if (!run.battle || died) return sim(!died, log, null, flight);
    const won = rng.chance(play.battles);
    return sim(won, log, won ? 'won' : 'lost', flight);
  };
  while (run.sector < reach) {
    const flown = sector(false);
    run = advanceRun(run, flown, rng.pick(routeCards(run, undefined, log_)));
  }
  return { ...endRun(run, sector(true), progress), names: names.size, duels };
}

/**
 * Campaign `seed` flown to its end (at most `cap` runs) by `play`, its progress first passed through `invest`: `{ runs,
 * won, moves, names }`, `moves` each run's `[line before, line after]` from the Compact's view, `names` the named pilots
 * each run met.
 */
function campaign(seed, play, cap = 40, invest = (p) => p) {
  const rng = createRng(seed).fork('war pace');
  let progress = invest({ ...startingProgress(seed), side: 'compact' });
  const moves = [], names = [];
  for (let n = 1; n <= cap; n++) {
    const r = fly(progress, rng, rng.int(...play.reach), play);
    const w = r.summary.war;
    moves.push([w.from, w.to]);
    names.push(r.names);
    if (w.resolved) return { runs: n, won: w.resolved.won, moves, names };
    progress = r.progress;
  }
  return { runs: Infinity, won: null, moves, names };
}

// The rosters over a war (the squadron duel design, §5): 40 runs a player, one front after another.
const fit = (progress, side) => progress.war.campaign.rosters[side].filter((p) => p.out === 0).length;
function rosters(play, players = 60, length = 40) {
  const out = { after10: [0, 0], after30: [0, 0], short: [0, 0], deaths: [0, 0], duels: 0, runs: players * length };
  for (let seed = 0; seed < players; seed++) {
    const rng = createRng(seed).fork('rosters');
    let progress = { ...startingProgress(seed), side: 'compact' };
    for (let n = 1; n <= length; n++) {
      const before = progress.war.campaign;
      const r = fly(progress, rng, rng.int(...play.reach), play, mates);
      progress = r.progress;
      out.duels += r.duels;
      for (const [i, side] of ['compact', 'hegemony'].entries()) {
        const now = progress.war.campaign.rosters[side], ids = new Set(now.map((p) => p.id));
        if (progress.war.campaign.number === before.number) out.deaths[i] += before.rosters[side].filter((p) => !ids.has(p.id)).length / out.runs; // a new front brings a new rival roster
        if (fit(progress, side) < 4) out.short[i] += 1 / out.runs;
        if (n === 10) out.after10[i] += fit(progress, side) / players;
        if (n === 30) out.after30[i] += fit(progress, side) / players;
      }
    }
  }
  return out;
}

test('duels leave both rosters manned over a war, at weak, ordinary and strong play (the squadron duel design, §5)', (t) => {
  for (const [name, play] of [['weak', WEAK], ['ordinary', ORDINARY], ['strong', STRONG]]) {
    const r = rosters(play), pair = (x, f = (v) => v.toFixed(2)) => x.map(f).join(' / '), share = (v) => `${(100 * v).toFixed(1)}%`;
    t.diagnostic(`${name}: fit after 10 ${pair(r.after10)}, after 30 ${pair(r.after30)}; under four fit ${pair(r.short, share)}; deaths a run ${pair(r.deaths)}; duels a run ${(r.duels / r.runs).toFixed(2)} (yours / theirs)`);
    for (const n of [...r.after10, ...r.after30]) assert.ok(n >= 5.5, `${name}: ${n} fit`);
    assert.ok(r.short[0] <= 0.01, `${name}: yours short in ${r.short[0]}`);
    assert.ok(r.short[1] <= 0.2, `${name}: theirs short in ${r.short[1]}`);
    assert.ok(r.deaths[0] <= 0.3 && r.deaths[1] <= 0.45, `${name}: deaths ${r.deaths}`);
  }
});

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
