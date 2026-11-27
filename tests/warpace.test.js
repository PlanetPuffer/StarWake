// The war's length (the war design, §1): a model of plausible runs over the real route cards and the real banking, to
// hold a campaign at about six to ten runs at ordinary play, early pushes easy and the last stretch to either end
// resisting, so it resolves slowly rather than flipping.
//
// The model: a pilot flying for the Compact launches each run with the line as it stands, picks a card at random at
// each warp, clears every sector to the last it reaches and dies in that one. Ordinary play reaches sector 4 to 10
// (evenly); a struggling pilot sector 1 to 4. Nothing else moves the line yet (the pilots' push is PR 2's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { advanceRun, createRun, endRun, routeCards } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { LINE_END, LOSS_PAY, WIN_PAY, lineFor } from '../src/sim/campaign.js';
import { runCredits } from './economykit.js';

const sim = (cleared) => ({
  score: 0, kills: 0, cleared, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** One run banked into `progress`, reaching sector `reach` (picks from `rng`): the progress after it. */
function fly(progress, rng, reach) {
  let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', progress.side, {}, lineFor(progress.war.campaign, progress.side));
  while (run.sector < reach) {
    const cards = routeCards(run);
    run = advanceRun(run, sim(true), rng.pick(cards));
  }
  return endRun(run, sim(false), progress);
}

/**
 * Campaign `seed` flown to its end (at most `cap` runs) by a pilot reaching sectors `[lo, hi]`: `{ runs, won, moves }`,
 * `moves` each run's `[line before, line after]` from the Compact's view.
 */
function campaign(seed, [lo, hi], cap = 40) {
  const rng = createRng(seed).fork('war pace');
  let progress = { ...startingProgress(seed), side: 'compact' };
  const moves = [];
  for (let n = 1; n <= cap; n++) {
    const r = fly(progress, rng, rng.int(lo, hi));
    const w = r.summary.war;
    moves.push([w.from, w.to]);
    if (w.resolved) return { runs: n, won: w.resolved.won, moves };
    progress = r.progress;
  }
  return { runs: Infinity, won: null, moves };
}

const CAMPAIGNS = 100;
const ordinary = Array.from({ length: CAMPAIGNS }, (_, seed) => campaign(seed, [4, 10]));

test('at ordinary play a campaign takes about six to ten runs, and never resolves in a run or two', (t) => {
  const runs = ordinary.map((c) => c.runs).sort((a, b) => a - b);
  const mean = runs.reduce((a, b) => a + b, 0) / runs.length;
  const at = (q) => runs[Math.floor(q * (runs.length - 1))];
  t.diagnostic(`runs to resolve: mean ${mean.toFixed(2)}, 10th ${at(0.1)}, median ${at(0.5)}, 90th ${at(0.9)}, least ${runs[0]}, most ${runs[runs.length - 1]}; won ${ordinary.filter((c) => c.won).length} of ${CAMPAIGNS}`);
  assert.ok(mean >= 6 && mean <= 10, `mean ${mean}`);
  assert.ok(at(0.5) >= 6 && at(0.5) <= 10, `median ${at(0.5)}`);
  assert.ok(runs[0] >= 4, `the quickest took ${runs[0]}`);
  assert.ok(runs.every(Number.isFinite), 'every campaign resolves');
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

test('a front that pushes back: the line moves back at ordinary play and for a struggling pilot', (t) => {
  const weak = Array.from({ length: 20 }, (_, seed) => campaign(1000 + seed, [1, 4]));
  const lost = weak.filter((c) => c.won === false).length;
  const backs = weak.flatMap((c) => c.moves).filter(([from, to]) => to < from).length;
  t.diagnostic(`a pilot reaching sectors 1–4: ${lost} of 20 lost, ${weak.filter((c) => c.won).length} won, ${weak.filter((c) => c.won === null).length} undecided in 40 runs`);
  assert.ok(backs > 0, 'the line moves back');
  assert.ok(ordinary.flatMap((c) => c.moves).some(([from, to]) => to < from), 'at ordinary play too');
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
