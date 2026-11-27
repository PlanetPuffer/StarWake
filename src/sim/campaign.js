// The war (docs/superpowers/specs/2026-11-26-war-campaign-design.md, §1). One campaign is fought at a time, between
// two sides on one front: a named stretch of space, its flavour an environment mix, both drawn from the campaign's
// seed. The front line is one number between the two sides' home ground, from LINE_END (the first side has pushed to
// the second's home) to −LINE_END, starting in the middle at 0. It moves once a run, when the run is banked (see
// run.js endRun), by what the run did (MOVES), and never in between: a run reads the line as it stood at launch, so
// its route never depends on its own earlier sectors. At either end the campaign is won or lost for the side the run
// flew for, it goes into the history (the last HISTORY_MAX), and the next front opens from its seed.
//
// For now the sides at war are the two playable human sides, and the rival a new front brings is the same. Switching
// sides keeps the campaign and leaves the line where it is: it is read from whichever side you fly for (`lineFor`).
import { createRng, hashSeed } from '../core/rng.js';
import { ENVIRONMENTS } from '../gen/scene.js';
import { SIDE_IDS } from './sides.js';

/** The line's ends: at LINE_END the first side has won, at −LINE_END the second. */
export const LINE_END = 100;

/**
 * How far each thing a run does moves the line, forward (for the side flown) or back, in steps of the line. A run
 * tallies them sector by sector (see tallySector).
 * - `rivalCleared`: a sector of the rival's space cleared;
 * - `borderCleared`: a border cleared, the rival's space shared with the rogues, so half of it;
 * - `frontLost`: your space (a squadron's defence) entered and not cleared: you died there, or left it.
 * The rest are not on the route yet, so they are 0 until their sectors land (the war design, §1), when the campaign's
 * length is tuned again: a raid on the rival's capital (the capital ships project), a fleet battle won or lost (the
 * fleet battles project), and a sector left through a warp hole.
 * The named pilots' push (PR 2) is not a run's: it joins shiftOf's reasons there.
 * The war counts ground, not company (the sector mix): a squadron's attack is rival space and its defence your space.
 * `rivalCleared` was 7 and `borderCleared` 3.5 until the sector mix, whose attacks and solo map bring more rival space
 * to a run; at 5 and 2.5 a campaign keeps its length (tests/warpace.test.js).
 */
export const MOVES = Object.freeze({
  rivalCleared: 5, borderCleared: 2.5, frontLost: -9,
  capitalRaid: 0, fleetWon: 0, fleetLost: 0, warpHole: 0,
});

/** A run is worth its whole push from this many sectors entered; a shorter one its share of it (see runWeight). */
export const FULL_RUN = 4;
/**
 * The last stretch to either end resists: past RESIST_FROM toward an end, each step of push moves the line less, down
 * to RESIST_MIN of a step at the end itself. Coming away from an end is never resisted.
 */
export const RESIST_FROM = 40;
export const RESIST_MIN = 0.3;
const STEP = 0.25; // the push is walked in steps this big, each at the resistance where the line then is

/** The campaigns the history keeps, newest first, and the runs of the line's path a campaign keeps. */
export const HISTORY_MAX = 5;
export const PATH_MAX = 40;
/** A front's flavour: this many environments. */
export const FRONT_ENVIRONMENTS = 2;

/**
 * What a campaign's end pays the side flown, in credits and standing: a win about half of an ordinary run's credits
 * (one clearing six sectors banks about 8,100 at a ×1.5 combo, tests/economykit.js) and two ordinary runs' standing;
 * a loss a fifth of that, so a lost war still pays something and takes nothing away.
 */
export const WIN_PAY = Object.freeze({ credits: 4000, standing: 25 });
export const LOSS_PAY = Object.freeze({ credits: 800, standing: 5 });
const NO_PAY = Object.freeze({ credits: 0, standing: 0 });

/** The words a front's name is drawn from: a place and the kind of stretch it is. */
const PLACES = Object.freeze([
  'Ostrel', 'Halvard', 'Myrrin', 'Cassen', 'Tolvane', 'Sennet', 'Aurel', 'Voskar',
  'Ilith', 'Dremmon', 'Corrow', 'Ferran', 'Quillon', 'Varga', 'Teshen', 'Lorrick',
]);
const STRETCHES = Object.freeze(['Narrows', 'Marches', 'Verge', 'Shoals', 'Gulf', 'Straits', 'Deeps', 'Crossing', 'Fold', 'Spur']);

/** A tally with nothing in it: what a run starts with. */
export const NO_TALLY = Object.freeze({ rivalCleared: 0, borderCleared: 0, frontLost: 0 });

const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isU32 = (n) => Number.isInteger(n) && n >= 0 && n < 2 ** 32;
const whole = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
/** A line position, whole and short of either end (a campaign at an end has resolved). */
const cleanLine = (n) => Math.max(1 - LINE_END, Math.min(LINE_END - 1, Math.round(n))) || 0;

/**
 * The front a campaign of seed `seed` is fought on: `{ name, environments }`, drawn on its own fork, its name never
 * one of `taken` (the names in the history and the campaign just finished) and its environments never the mix of
 * `after` (the front just finished; null for none).
 */
function drawFront(seed, taken, after = null) {
  const rng = createRng(seed).fork('front');
  const mix = (envs) => [...envs].sort().join(' ');
  let environments;
  do {
    const pool = [...ENVIRONMENTS];
    environments = Array.from({ length: FRONT_ENVIRONMENTS }, () => pool.splice(rng.int(0, pool.length - 1), 1)[0]);
  } while (after && mix(environments) === mix(after.environments));
  let name;
  do name = `${rng.pick(PLACES)} ${rng.pick(STRETCHES)}`; while (taken.includes(name));
  return { name, environments };
}

/** A campaign from seed `seed`, the `number`th, between the playable sides, the line in the middle (see drawFront). */
function startCampaign(seed, number, taken, after = null) {
  return { seed, number, sides: [...SIDE_IDS], front: drawFront(seed, taken, after), line: 0, runs: 0, path: [] };
}

/** The war a save starts with: its first campaign, from `seed`, and no history. */
export const newWar = (seed) => ({ campaign: startCampaign(hashSeed(seed, 'war'), 1, []), history: [] });

/**
 * The campaign that opens when `campaign` ends: its seed from the finished one's, on a different front (another name,
 * none in `history`, and another environment mix).
 */
export function nextCampaign(campaign, history) {
  return startCampaign(hashSeed(campaign.seed, 'next front'), campaign.number + 1, [campaign.front.name, ...history.map((h) => h.name)], campaign.front);
}

/** The line from side `side`'s view (forward is toward the rival's home), or null for a side not at war. */
export function lineFor(campaign, side) {
  if (side === campaign.sides[0]) return campaign.line;
  return side === campaign.sides[1] ? -campaign.line || 0 : null;
}

/**
 * Tally `tally` after a sector held by `territory` (see territory.js; null for none) was left, `cleared` or not: a
 * rival's space (solo, or a squadron's attack) or a border cleared, or your space (a squadron's defence) not. Today
 * the rival there is always the side at war.
 */
export function tallySector(tally, territory, cleared) {
  const kind = territory?.kind;
  if (cleared && kind === 'rival') return { ...tally, rivalCleared: tally.rivalCleared + 1 };
  if (cleared && kind === 'border') return { ...tally, borderCleared: tally.borderCleared + 1 };
  if (!cleared && kind === 'yours') return { ...tally, frontLost: tally.frontLost + 1 };
  return tally;
}

/** What share of its push a run that entered `sectors` sectors moves the line by: a short run less (see FULL_RUN). */
export const runWeight = (sectors) => Math.min(1, Math.max(0, sectors) / FULL_RUN);

/** How much of a step of push moves the line at `at`, measured toward the end it is moving to. */
const resistance = (at) => (at <= RESIST_FROM ? 1 : 1 - ((1 - RESIST_MIN) * (at - RESIST_FROM)) / (LINE_END - RESIST_FROM));

/** The line from `from` after `push` (forward if above 0), walked against the resistance, whole, at most an end. */
function moveLine(from, push) {
  const dir = Math.sign(push);
  let at = from, left = Math.abs(push);
  while (left > 0 && dir * at < LINE_END) {
    const step = Math.min(STEP, left);
    at += dir * step * resistance(dir * at);
    left -= step;
  }
  const whole = Math.sign(at) * Math.round(Math.abs(at)); // a half away from the middle, for either side alike
  return Math.max(-LINE_END, Math.min(LINE_END, whole)) || 0;
}

/**
 * Where a run that entered `sectors` sectors with `tally` (see tallySector) leaves a line that stood at `from` (all
 * from the side flown's view): `{ reasons, weight, push, to }`. `reasons` lists each mover it did, `{ key, count, move }`
 * (`move` its push, before the weight); `weight` is runWeight's; `push` the total after it; `to` the line after the
 * resistance near the end it moves toward. PR 2's pilots' push joins the reasons.
 */
export function shiftOf(from, tally, sectors) {
  const reasons = Object.keys(MOVES)
    .filter((key) => MOVES[key] !== 0 && (tally[key] ?? 0) > 0)
    .map((key) => ({ key, count: tally[key], move: MOVES[key] * tally[key] }));
  const weight = runWeight(sectors);
  const push = weight * reasons.reduce((n, r) => n + r.move, 0);
  return { reasons, weight, push, to: moveLine(from, push) };
}

/**
 * Bank `run` (its `side`, `assisted`, `sector` and its `war.line`, the line as it stood at launch, null when it was not
 * flown for a side at war) into `war`, with the run's whole `tally`: `{ war, line, pay }`. A run for a side at war that
 * was not assisted moves the line (see shiftOf) and counts; `line` is the summary's report of it, from the side
 * flown's view (`{ name, side, from, to, runs, reasons, weight, resolved }`). At either end the campaign `resolved`
 * (`{ won, runs, path, next }`, the path from the side's view and `next` the new front's name), it joins the history,
 * the next campaign opens, and `pay` is WIN_PAY or LOSS_PAY. Any other run leaves the war as it is, with no line.
 */
export function bankWar(war, run, tally) {
  const c = war.campaign;
  const from = lineFor(c, run.side);
  if (run.assisted || from === null || run.war?.line === null || run.war?.line === undefined) return { war, line: null, pay: NO_PAY };
  const shift = shiftOf(from, tally, run.sector);
  const ours = run.side === c.sides[0];
  const view = (n) => (ours ? n : -n || 0);
  const runs = c.runs + 1;
  const path = [...c.path, view(shift.to)].slice(-PATH_MAX);
  const report = { name: c.front.name, side: run.side, from, to: shift.to, runs, reasons: shift.reasons, weight: shift.weight, resolved: null };
  if (Math.abs(shift.to) < LINE_END) return { war: { ...war, campaign: { ...c, line: view(shift.to), runs, path } }, line: report, pay: NO_PAY };
  const won = shift.to > 0;
  const next = nextCampaign(c, war.history);
  const history = [{ name: c.front.name, side: run.side, won, runs }, ...war.history].slice(0, HISTORY_MAX);
  return {
    war: { campaign: next, history },
    line: { ...report, resolved: { won, runs, path: path.map(view), next: next.front.name } },
    pay: won ? WIN_PAY : LOSS_PAY,
  };
}

/** A position on the line from whatever was saved: whole, at most an end, else the middle. */
const savedPoint = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(-LINE_END, Math.min(LINE_END, Math.round(n))) || 0 : 0);

/**
 * A saved run summary's war line (see bankWar), repaired, or null when it names no front or no playable side: its
 * positions whole and at most an end, its runs whole, its weight 0 to 1, the reasons it lists with a known mover and
 * a number, and its resolution (`won` only when true, the path's positions, the next front's name) or none.
 */
export function mergeWarLine(saved) {
  if (!isRecord(saved) || typeof saved.name !== 'string' || saved.name.length === 0 || !SIDE_IDS.includes(saved.side)) return null;
  const reasons = Array.isArray(saved.reasons) ? saved.reasons.filter((r) => isRecord(r) && Object.hasOwn(MOVES, r.key) && typeof r.move === 'number' && Number.isFinite(r.move)) : [];
  const weight = typeof saved.weight === 'number' && Number.isFinite(saved.weight) ? Math.max(0, Math.min(1, saved.weight)) : 1;
  const r = saved.resolved;
  return {
    name: saved.name, side: saved.side, from: savedPoint(saved.from), to: savedPoint(saved.to), runs: whole(saved.runs), weight,
    reasons: reasons.map(({ key, count, move }) => ({ key, count: whole(count), move })),
    resolved: isRecord(r) ? {
      won: r.won === true, runs: whole(r.runs),
      path: Array.isArray(r.path) ? r.path.filter((n) => typeof n === 'number' && Number.isFinite(n)).map(savedPoint) : [],
      next: typeof r.next === 'string' ? r.next : '',
    } : null,
  };
}

/** A saved front, or null when it is not one: a name, and FRONT_ENVIRONMENTS different known environments. */
function mergeFront(saved) {
  if (!isRecord(saved) || typeof saved.name !== 'string' || saved.name.length === 0 || saved.name.length > 60) return null;
  const envs = saved.environments;
  const ok = Array.isArray(envs) && envs.length === FRONT_ENVIRONMENTS && envs.every((e) => ENVIRONMENTS.includes(e)) && new Set(envs).size === envs.length;
  return ok ? { name: saved.name, environments: [...envs] } : null;
}

/** The saved history: entries with a name and a playable side, the last HISTORY_MAX. */
function mergeHistory(saved) {
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((h) => isRecord(h) && typeof h.name === 'string' && h.name.length > 0 && SIDE_IDS.includes(h.side))
    .map((h) => ({ name: h.name, side: h.side, won: h.won === true, runs: whole(h.runs) }))
    .slice(0, HISTORY_MAX);
}

/** Two different playable sides as saved, else the playable sides. */
const mergeSides = (s) => (Array.isArray(s) && s.length === 2 && s.every((id) => SIDE_IDS.includes(id)) && s[0] !== s[1] ? [...s] : [...SIDE_IDS]);

/**
 * A war from whatever was saved, field by field: a campaign needs its seed (else, as for a save from before the war,
 * its first campaign starts from `seed`, see newWar); its number at least 1; its sides two playable ones; its front
 * as saved, else drawn again from its seed; its line whole and short of either end; its runs whole; its path whole
 * positions, the last PATH_MAX. The history keeps entries with a name and a playable side.
 */
export function mergeWar(saved, seed) {
  if (!isRecord(saved) || !isRecord(saved.campaign) || !isU32(saved.campaign.seed)) return newWar(seed);
  const c = saved.campaign;
  const history = mergeHistory(saved.history);
  const finite = (n) => typeof n === 'number' && Number.isFinite(n);
  return {
    campaign: {
      seed: c.seed,
      number: Number.isInteger(c.number) && c.number >= 1 ? c.number : 1,
      sides: mergeSides(c.sides),
      front: mergeFront(c.front) ?? drawFront(c.seed, history.map((h) => h.name)),
      line: finite(c.line) ? cleanLine(c.line) : 0,
      runs: whole(c.runs),
      path: Array.isArray(c.path) ? c.path.filter(finite).map(cleanLine).slice(-PATH_MAX) : [],
    },
    history,
  };
}
