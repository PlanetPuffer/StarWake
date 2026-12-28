// The war's model (the war design, §1 and §2), for tests/warpace.test.js and tests/tools/storyrates.mjs: plausible runs over
// the real route cards, the real rival flights and duels and the real banking, by a pilot of the Compact's. Not a test
// file itself.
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
//
// With mates picked and your capital improved to `levels` (the capital tab, §4), each mate who flies a squadron sector is
// shot down in it at `mates` odds: where your capital stands with its ward, home at once and out one run; else a third
// broken up and the rest burned, their pods unfetched. The rates are assumptions, on the high side of what the sim shows.
//
// Of those met, `spared` asked for quarter and were let go: every one who asks, at tests/tools/parleyrates.mjs's rate. They
// may be any of them, shot down or not had they never asked (six in ten who ask would have been, measured in the sim), so
// a let go replaces whatever came of them (story.js QUARTER). A steady one sworn to you,
// the last of theirs, who is shot down (or downs you) did so in a one on one CHALLENGE.odds times ONE_ON_ONE_TAKEN of the
// time, which settles their oath (parley.js).
//
// Each downing has its name behind it, as the world logs it, so the pilots keep their deeds (memory.js): the rivals with
// a score to settle and the nemesis (story.js) are in every run the model flies.
import { createRng } from '../src/core/rng.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { DUEL, duelists } from '../src/sim/duel.js';
import { flyingMates, squadronFor } from '../src/sim/squadron.js';
import { rankPerks } from '../src/sim/ranks.js';
import { createSide, lose, stepSide } from '../src/sim/squad.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { castFor, lineFor } from '../src/sim/campaign.js';
import { CHALLENGE, oaths } from '../src/sim/story.js';
import { tierOf } from '../src/sim/pilots.js';
import { flightIn } from './flightkit.js';

// A fleet battle (from sector 7, see battleroute.js) is won at `battles` odds: ordinary play wins more than it loses
// (unaided the battle is even, and your play tips it: tests/battlemodel.test.js), weak play loses more. Lost, the
// sector is not cleared but the run goes on (fleet battles PR 4); a battle brings no flight (it has no waves).
export const ORDINARY = Object.freeze({ reach: [4, 10], downs: 0.6, killedBy: 0.3, battles: 0.65, duels: 0.55, theirs: 0.8, yours: 0.13, spared: 0.12, mates: 0.15 });
export const WEAK = Object.freeze({ reach: [1, 4], downs: 0.25, killedBy: 0.5, battles: 0.35, duels: 0.3, theirs: 0.4, yours: 0.12, spared: 0.05, mates: 0.25 });
export const STRONG = Object.freeze({ reach: [6, 14], downs: 0.8, killedBy: 0.2, battles: 0.8, duels: 0.7, theirs: 1.4, yours: 0.1, spared: 0.25, mates: 0.1 });
const PICKED = 3; // your mates picked
/** The share of calls taken and fought to a downing, an assumption: tests/tools/parleyrates.mjs has most hit in time. */
const ONE_ON_ONE_TAKEN = 0.7;

/** Your PICKED first fit pilots, as they fly (squadron.js squadronFor). */
export function mates(campaign) {
  const picks = campaign.rosters.compact.filter((p) => p.out === 0).slice(0, PICKED).map((p) => p.id);
  return squadronFor({ ...campaign, squadron: { ...campaign.squadron, compact: picks } }, 'compact', rankPerks(5));
}

/** A duel flown in the model: its `result` and pilot log. */
function duelOf(run, play, rng) {
  const s = sectorOptions(run).sector;
  const drawn = duelists(rng.fork('duel'), { squadron: s.squadron, cast: s.pilots?.cast ?? [], places: s.mix.wing, theirs: s.mix.duel.theirs, sector: s.number, side: 'compact', rank: 5 });
  const won = rng.chance(play.duels), log = {};
  const against = (pilots) => pilots.find((p) => !p.reserve)?.id; // their leader is behind each of yours lost
  for (const [pilots, mean, by, who, winner] of [[drawn.mates, play.yours, 'other', against(drawn.theirs), won], [drawn.theirs, play.theirs, 'you', 'you', !won]]) {
    let out = 0;
    for (const p of pilots) {
      const downed = out < DUEL.out && rng.chance(mean / pilots.length) ? { how: rng.chance(1 / 3) ? 'brokeUp' : 'burned', by, duel: true, ...(who ? { who, sector: s.number } : {}) } : null;
      if (downed) out++;
      log[p.id] = { downed, killedYou: false, kills: 0, ...(winner ? { duelXp: 1 } : {}), ...(p.reserve ? { reserve: true } : {}) };
    }
  }
  return { result: won ? 'won' : 'lost', log, theirs: drawn.theirs, mates: drawn.mates };
}

const sim = (cleared, pilotLog, battleOver = null, flight = null) => ({ flight,
  score: 0, kills: 0, cleared, battleOver, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, pilotLog,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** What a sector logs of the pilots met in it (world.js `pilotLog`), flown by `play` from `rng`; `died` there or not. */
function logOf(met, play, rng, died, sector, seed) {
  const log = {};
  let killer = died;
  const side = met.length > 1 ? createSide(met.map((_, i) => i)) : null; // a flight's nerve (squad.js)
  for (const [i, p] of met.entries()) {
    const talk = rng.fork(`parley ${seed} ${sector} ${p.id}`); // its own draws, the run's: a play with no parley flies as before
    const spared = !p.nemesis && p.owes !== 'you' && talk.chance(play.spared);
    let downed = null;
    if (!side?.broken && rng.chance(play.downs) && !spared) {
      downed = { how: rng.chance(1 / 3) ? 'brokeUp' : 'burned', by: 'you', who: 'you', sector };
      if (side) {
        lose(side, i);
        stepSide(side, { members: [], yours: [], you: { id: -1 } }, 0); // breaks at half
      }
    }
    const killedYou = !downed && !spared && killer && rng.chance(play.killedBy);
    if (killedYou) killer = false;
    log[p.id] = { downed, killedYou, kills: 0, ...(killedYou ? { felled: { sector } } : {}), ...(spared ? { let: { sector } } : {}), ...(side ? { flight: met.filter((q) => q !== p).map((q) => q.id) } : {}) };
  }
  // A one on one with one sworn to you, the last of theirs flying: won by you, or by them in the sector you die in.
  for (const p of met) {
    const last = met.every((q) => q === p || log[q.id].downed);
    if (p.owes !== 'you' || p.traits.nerve < CHALLENGE.nerve || !last || !(log[p.id].downed || log[p.id].killedYou)) continue;
    if (rng.fork(`one on one ${seed} ${sector} ${p.id}`).chance(CHALLENGE.odds * ONE_ON_ONE_TAKEN)) log[p.id].square = true;
  }
  return log;
}

/** What a squadron sector of `run` logs of the mates who flew it (`levels`: see above), for a pilot flown as `play`. */
function matesOf(run, play, levels) {
  const { squadron, yours } = sectorOptions(run).sector, log = {};
  if (levels === null || run.mix.kind !== 'squadron') return log;
  for (const m of flyingMates(squadron, run.mix)) {
    const rng = createRng(run.seed).fork(`mate ${run.sector} ${m.id}`); // its own draws: the war flies as it did without
    if (!rng.chance(play.mates)) continue;
    log[m.id] = { downed: yours.ward && run.mix.capital ? { how: 'gotOut', fetched: true, by: 'other' } : { how: rng.chance(1 / 3) ? 'brokeUp' : 'burned', by: 'other' }, killedYou: false, kills: 0 };
  }
  return log;
}

/** One run banked into `progress`, reaching sector `reach` (picks and outcomes from `rng`): the progress after it, the names met, and each fight with named rivals (`fights`: `{ sector, duel, theirs, mates }`, the leader first). `levels`: your capital's, whose mates may be shot down (see above); null, none is. */
export function fly(progress, rng, reach, play, squadron = () => [], levels = null) {
  const c = progress.war.campaign;
  let run = createRun(rng.int(0, 2 ** 31), [], progress.ship, progress.side, {}, lineFor(c, progress.side), castFor(c, progress.side), squadron(c), '', null, null, [], { broken: [], levels: levels ?? {} });
  const names = new Set();
  const fights = [];
  let duels = 0, log_ = {};
  const sector = (died) => {
    if (run.mix.duel) {
      const { result, log, theirs, mates } = duelOf(run, play, rng.fork(`sector ${run.sector}`));
      fights.push({ sector: run.sector, duel: true, theirs, mates });
      duels++;
      log_ = log;
      return { ...sim(result === 'won' && !died, log), duel: { over: died ? 'lost' : result } };
    }
    const flight = flightIn(run), met = flight?.pilots ?? [];
    if (met.length > 0) fights.push({ sector: run.sector, duel: false, theirs: met, mates: flyingMates(sectorOptions(run).sector.squadron, run.mix) });
    for (const p of met) names.add(p.id);
    const log = { ...logOf(met, play, rng, died, run.sector, run.seed), ...matesOf(run, play, levels) };
    log_ = log;
    if (!run.battle || died) return sim(!died, log, null, flight);
    const won = rng.chance(play.battles);
    return sim(won, log, won ? 'won' : 'lost', flight);
  };
  while (run.sector < reach) {
    const flown = sector(false);
    run = advanceRun(run, flown, rng.pick(routeCards(run, undefined, log_)));
  }
  return { ...endRun(run, sector(true), progress), names: names.size, duels, fights };
}

/**
 * Campaign `seed` flown to its end (at most `cap` runs) by `play`, its progress first passed through `invest`, `squadron`
 * and `levels` as fly takes them: `{ runs,
 * won, moves, names }`, `moves` each run's `[line before, line after]` from the Compact's view, `names` the named pilots
 * each run met.
 */
export function campaign(seed, play, cap = 40, invest = (p) => p, squadron = undefined, levels = null) {
  const rng = createRng(seed).fork('war pace');
  let progress = invest({ ...startingProgress(seed), side: 'compact' });
  const moves = [], names = [];
  for (let n = 1; n <= cap; n++) {
    const r = fly(progress, rng, rng.int(...play.reach), play, squadron, levels);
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
const veterans = (progress, side) => progress.war.campaign.rosters[side].filter((p) => tierOf(p.xp) === 'veteran').length;
export function rosters(play, players, length = 40) {
  const out = { after10: [0, 0], after30: [0, 0], short: [0, 0], deaths: [0, 0], veterans10: [0, 0], veterans30: [0, 0], thin: [0, 0, 0], duels: 0, runs: players * length };
  for (let seed = 0; seed < players; seed++) {
    const rng = createRng(seed).fork('rosters');
    let progress = { ...startingProgress(seed), side: 'compact' };
    for (let n = 1; n <= length; n++) {
      const before = progress.war.campaign;
      const r = fly(progress, rng, rng.int(...play.reach), play, mates);
      progress = r.progress;
      out.duels += r.duels;
      for (const [i, under] of [5, 2, 1].entries()) if (fit(progress, 'hegemony') < under) out.thin[i] += 1 / out.runs;
      for (const [i, side] of ['compact', 'hegemony'].entries()) {
        const now = progress.war.campaign.rosters[side], ids = new Set(now.map((p) => p.id));
        if (progress.war.campaign.number === before.number) out.deaths[i] += before.rosters[side].filter((p) => !ids.has(p.id)).length / out.runs; // a new front brings a new rival roster
        if (fit(progress, side) < 4) out.short[i] += 1 / out.runs;
        if (n === 10) out.after10[i] += fit(progress, side) / players;
        if (n === 30) out.after30[i] += fit(progress, side) / players;
        if (n === 10) out.veterans10[i] += veterans(progress, side) / players;
        if (n === 30) out.veterans30[i] += veterans(progress, side) / players;
      }
    }
  }
  return out;
}

/**
 * `careers` careers of `length` runs by `play` (the radio voices design, §4: how often its stories happen), `squadron`
 * your mates picked (mates; none by default): `{ careers, runs, fights, toYou, toMate, back, first, met, ended, wars }`.
 * `fights` with named rivals, and of them those where a rival was sworn to you, or to a mate, and where a mate swore
 * back; a career each, the run its `first` nemesis was named (null: none), how often it `met` one and how many it `ended`;
 * and the `wars` it saw to their end, each its runs.
 */
export function stories(play, { careers = 40, length = 30, squadron } = {}) {
  const out = { careers, runs: careers * length, fights: 0, toYou: 0, toMate: 0, back: 0, first: [], met: [], ended: [], wars: [] };
  for (let seed = 0; seed < careers; seed++) {
    const rng = createRng(seed).fork('stories');
    let progress = { ...startingProgress(seed), side: 'compact' }, first = null, met = 0, ended = 0;
    for (let n = 1; n <= length; n++) {
      const r = fly(progress, rng, rng.int(...play.reach), play, squadron);
      for (const f of r.fights) {
        const { theirs, yours } = oaths(f.theirs, f.mates);
        out.fights++;
        if (theirs) out[theirs.to === 'you' ? 'toYou' : 'toMate']++;
        if (yours) out.back++;
        if (f.theirs.some((p) => p.nemesis)) met++;
      }
      const war = r.summary.war;
      if (war.pilots.some((p) => p.what === 'named')) first ??= n;
      if (war.pilots.some((p) => p.what === 'beaten')) ended++;
      if (war.resolved) out.wars.push(war.resolved.runs);
      progress = r.progress;
    }
    out.first.push(first);
    out.met.push(met);
    out.ended.push(ended);
  }
  return out;
}
