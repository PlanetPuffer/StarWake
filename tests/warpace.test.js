// The war's length (the war design, §1 and §2): a model of plausible runs over the real route cards, the real rival
// flights (the rival flights design, §2) and the real banking, to hold a campaign at about six to ten runs at ordinary play, won more often
// than not but not always, lost by weak play, early pushes easy and the last stretch to either end resisting, so it
// resolves slowly rather than flipping.
//
// The model: a pilot flying for the Compact launches each run with the line and the rival cast as they stand, picks a
// card at random at each warp, clears every sector to the last it reaches and dies in that one. In each sector the
// rival of its flight (seating.js, drawn on the sector's own planned waves) is met: each is shot down by you with the
// play's odds (broken up a third of the time, else burned), and in the sector you die in, one you did not down may be
// the one who killed you. Ordinary play reaches sector 4 to 10 (evenly) and downs ORDINARY.downs of the names it
// meets; weak play sector 1 to 4, downing WEAK.downs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { environmentOf } from '../src/gen/scene.js';
import { advanceRun, createRun, endRun, planWaves, routeCards, sectorOptions } from '../src/sim/run.js';
import { drawFlight } from '../src/sim/seating.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { LINE_END, LOSS_PAY, WIN_PAY, castFor, lineFor } from '../src/sim/campaign.js';
import { TIER_XP, UPGRADE_MAX } from '../src/sim/pilots.js';
import { runCredits } from './economykit.js';

// A fleet battle (from sector 7, see battleroute.js) is won at `battles` odds: ordinary play wins more than it loses
// (unaided the battle is even, and your play tips it: tests/battlemodel.test.js), weak play loses more. Lost, the
// sector is not cleared but the run goes on (fleet battles PR 4); a battle brings no flight (it has no waves).
const ORDINARY = Object.freeze({ reach: [4, 10], downs: 0.6, killedBy: 0.3, battles: 0.65 });
const WEAK = Object.freeze({ reach: [1, 4], downs: 0.25, killedBy: 0.5, battles: 0.35 });

const sim = (cleared, pilotLog, battleOver = null, flight = null) => ({ flight,
  score: 0, kills: 0, cleared, battleOver, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, pilotLog,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** The run's sector's rival flight as it stands, as the world draws it (see world.js createSim), or null. */
function flightIn(run) {
  const { seed, sector: s } = sectorOptions(run);
  if (!s.pilots || s.battle || s.capital || ['escort', 'defend', 'intercept'].includes(s.mix?.kind)) return null; // no waves of their own there
  const waves = planWaves(createRng(seed).fork('waves'), s.number, environmentOf(seed), {
    spaceWaves: s.spaceWaves, twist: s.twist, eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'),
    territory: s.territory, mix: s.mix, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), reaverRng: createRng(seed).fork('reaver'),
    finale: !s.boss && s.planet !== true,
  });
  return drawFlight(createRng(seed).fork('flight'), s.number, waves, s.pilots)?.flight ?? null;
}

/** What a sector logs of the pilots met in it (world.js `pilotLog`), flown by `play` from `rng`; `died` there or not. */
function logOf(met, play, rng, died) {
  const log = {};
  let killer = died;
  for (const p of met) {
    const downed = rng.chance(play.downs) ? { how: rng.chance(1 / 3) ? 'brokeUp' : 'burned', by: 'you' } : null;
    const killedYou = !downed && killer && rng.chance(play.killedBy);
    if (killedYou) killer = false;
    log[p.id] = { downed, killedYou, kills: 0 };
  }
  return log;
}

/** One run banked into `progress`, reaching sector `reach` (picks and outcomes from `rng`): the progress after it, and the names met. */
function fly(progress, rng, reach, play) {
  const c = progress.war.campaign;
  let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', progress.side, {}, lineFor(c, progress.side), castFor(c, progress.side));
  const names = new Set();
  const sector = (died) => {
    const flight = flightIn(run), met = flight?.pilots ?? [];
    for (const p of met) names.add(p.id);
    const log = logOf(met, play, rng, died);
    if (!run.battle || died) return sim(!died, log, null, flight);
    const won = rng.chance(play.battles);
    return sim(won, log, won ? 'won' : 'lost', flight);
  };
  while (run.sector < reach) run = advanceRun(run, sector(false), rng.pick(routeCards(run)));
  return { ...endRun(run, sector(true), progress), names: names.size };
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
