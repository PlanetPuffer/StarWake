// The war (docs/superpowers/specs/2026-11-26-war-campaign-design.md, §1). One campaign is fought at a time, between
// two sides on one front: a named stretch of space, its flavour an environment mix, both drawn from the campaign's
// seed. The front line is one number between the two sides' home ground, from LINE_END (the first side has pushed to
// the second's home) to −LINE_END, starting in the middle at 0. It moves once a run, when the run is banked (see
// run.js endRun), by what the run did (MOVES), and never in between: a run reads the line as it stood at launch, so
// its route never depends on its own earlier sectors. At either end the campaign is won or lost for the side the run
// flew for, it goes into the history (the last HISTORY_MAX), and the next front opens from its seed.
//
// For now the sides at war are the two playable human sides, and the rival a new front brings is the same. Switching
// sides keeps the campaign and leaves the line where it is (§5): it is read from whichever side you fly for
// (`lineFor`), your new side's roster and its own pick are your cast, and the pilots who flew on your wing are rivals
// of yours (pilots.js hasHistory). A run for a side not at war, or none, leaves the whole campaign as it stands: it is
// paused until you fly for one of its sides again (see bankWar).
import { createRng, hashSeed } from '../core/rng.js';
import { ENVIRONMENTS } from '../gen/scene.js';
import { SIDE_IDS } from './sides.js';
import { NO_PERKS } from './ranks.js';
import { NAME_MAX, ROSTER_SIZE, TIERS, TIER_XP, flewWith, fullName, hasHistory, kitOf, mergeRoster, newRoster, settlePilots, tierOf, traitsOf } from './pilots.js';
import { flownOf, recordDeeds } from './memory.js';
import { objectiveMove } from './objectives.js';
import { mergeScars } from './capitalparts.js';
import { BEATEN_MAX, isTitle, nameNemesis, owes } from './story.js';

/** The line's ends: at LINE_END the first side has won, at −LINE_END the second. */
export const LINE_END = 100;

/**
 * How far each thing a run does moves the line, forward (for the side flown) or back, in steps of the line. A run
 * tallies them sector by sector (see tallySector).
 * - `rivalCleared`: a sector of the rival's space cleared;
 * - `borderCleared`: a border cleared, the rival's space shared with the rogues, so half of it;
 * - `frontLost`: your space (a squadron's defence) entered and not cleared: you died there, or left it;
 * - `groundWon`, `groundPushed`: a battle on a planet's ground won (the ground war design, §9), in the rival's space as a sector of it cleared, in
 *   open space half of that; one lost moves nothing;
 * - `fleetWon`, `fleetLost`: a fleet battle won or lost (the fleet battles design, §6), the largest steps of all;
 * - `rivalDowned`: a named rival you shot down (the rival flights design, §8: the owner's of 2026-12-08, a rival shot
 *   down counts for more in the war), banked from what the run met rather than sector by sector (see bankWar). Rivals
 *   are rare since the flights (seating.js), so this is what speeds a war for a pilot who wins their duels and does
 *   nothing for one who does not. At 6 (the owner's of 2026-12-08: half a fleet battle won), with a rival you shoot down
 *   out longer (pilots.js RIVAL_RECOVERY, 5 to 7 runs), PILOT_PUSH 2.5 and RECKONING 0.11 (from 3 and 0.1), ordinary
 *   play resolves a campaign in a mean of 9.55 runs (median 9), weak play loses 17 of 30, and a roster with everything
 *   bought takes 6.44 on the mean, 4 at least (tests/warpace.test.js, with squadron sectors at 30%: fewer front lines
 *   to lose, so weak play loses fewer wars than its 19 of 30 before; 12.16 runs on the mean with flights and neither).
 *   With flights of up to five, duels, the nemesis and rivals living more often (pilots.js RIVAL_EDGE): 8.90 runs,
 *   17 of 30, 6.21.
 * The rest are not on the route yet, so they are 0 until their sectors land (the war design, §1), when the campaign's
 * length is tuned again: a raid on the rival's capital (the capital ships project) and a sector left through a warp
 * hole. With the battles at ±12 a campaign keeps its length: ordinary play resolves one in a mean of 9.72 runs, median
 * 9, 10th percentile 7 and 90th 13, with defend and intercept on the route too (9.1 before the battles and defend,
 * 9.86 with defend and intercept alone; tests/warpace.test.js, battles won at 0.65 odds there).
 * The named pilots' push (PR 2) is not a run's: it joins shiftOf's reasons there.
 * The war counts ground, not company (the sector mix): a squadron's attack is rival space and its defence your space.
 * `rivalCleared` was 7 and `borderCleared` 3.5 until the sector mix, whose attacks and solo map bring more rival space
 * to a run; at 5 and 2.5 a campaign keeps its length (tests/warpace.test.js).
 */
export const MOVES = Object.freeze({
  rivalCleared: 5, borderCleared: 2.5, frontLost: -9,
  groundWon: 5, groundPushed: 2.5, // a battle on the ground of the rival's space, or of open space
  capitalRaid: 0, fleetWon: 12, fleetLost: -12, warpHole: 0,
  duelWon: 6, duelLost: -6, duelLeft: -3,
  rivalDowned: 6, rivalLet: 3, // letting one go is half a downing (the radio voices design, §4.3)
});
/** The rivals of `met` (a run's, see pilots.js settlePilots) you shot down: the `rivalDowned` a run banks. */
// (A rival downed in a squadron duel or a fleet battle moves no line: it is counted once, see tallySector.)
export const downedByYou = (met) => Object.values(met).filter((m) => m.downed?.by === 'you' && !m.downed.duel && !m.downed.battle).length;

/** A run is worth its whole push from this many sectors entered; a shorter one its share of it (see runWeight). */
export const FULL_RUN = 4;
/**
 * The most a run in the Starwake pushes the line forward by, the pilots' push within it: it goes further than any other
 * ship, and no war is to end in fewer than five runs of it (at this it takes five, at 36 four; with the pilots' push on
 * top it took four, and now and then three; the story design, Part 5).
 */
export const GIVEN_PUSH = 30;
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
export const PLACES = Object.freeze([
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

/**
 * Each side's fresh cast for a campaign of seed `seed` (see pilots.js newRoster): `{ rosters, made }`, the veterans
 * `carried` (`{ [side]: [pilot] }`) first, no name in `names` (those in use or remembered) nor on the other side.
 */
function drawRosters(seed, names, carried = {}) {
  const rosters = {};
  let made = 0;
  for (const side of SIDE_IDS) {
    const kept = carried[side] ?? [];
    const cast = newRoster(seed, side, { made, kept, taken: [...names, ...Object.values(rosters).flat().map(fullName)] });
    rosters[side] = cast.pilots;
    made = cast.made;
  }
  return { rosters, made };
}

/**
 * A campaign from seed `seed`, the `number`th, between the playable sides, the line in the middle (see drawFront),
 * with a fresh cast on each side (see drawRosters), each side's squadron picked for it (see defaultPick), and no dead
 * yet.
 */
function startCampaign(seed, number, taken, after = null, names = [], carried = {}) {
  const cast = drawRosters(seed, names, carried);
  const squadron = Object.fromEntries(SIDE_IDS.map((s) => [s, defaultPick(cast.rosters[s])]));
  return { seed, number, sides: [...SIDE_IDS], front: drawFront(seed, taken, after), line: 0, runs: 0, path: [], ...cast, squadron, dead: [] };
}

// Your squadron (the war design, §3): the pilots of your side's roster you have picked to fly with you, saved with the
// campaign for each side (`campaign.squadron`, `{ [side]: [id] }`, in the order picked). Who of them launches with a
// run is squadron.js's (the rank's slots, those not recovering).

/** The most a side's pick holds: the most slots a rank gives (Marshal's, see ranks.js). */
export const SQUAD_MAX = 4;
/** The pick a campaign opens with: this many, the slots before any rank. */
const SQUAD_OPENING = 2;

/**
 * The squadron picked for you as a campaign opens (and for a save from before the squadron): `roster`'s most
 * experienced pilots not recovering, SQUAD_OPENING of them, the roster's order breaking a tie.
 */
export function defaultPick(roster) {
  return roster.filter((p) => p.out === 0).map((p, i) => [p, i]).sort(([a, i], [b, j]) => b.xp - a.xp || i - j).slice(0, SQUAD_OPENING).map(([p]) => p.id);
}

/**
 * A side's saved pick, repaired against its `roster`: the ids still on it, each once, at most SQUAD_MAX, in the order
 * picked; one recovering stays picked (they fly again once recovered). A pick that is not a list (a save from before)
 * is the default; an empty one is kept, flying with no one being a pick too.
 */
function mergePick(saved, roster) {
  if (!Array.isArray(saved)) return defaultPick(roster);
  const ids = new Set(roster.map((p) => p.id));
  return [...new Set(saved.filter((id) => ids.has(id)))].slice(0, SQUAD_MAX);
}

/**
 * `campaign` with pilot `id` of `side`'s roster taken out of its squadron if picked, else picked: only while one of
 * `slots` (the rank's, see ranks.js `squadSlots`) is free and they are not recovering. Unchanged (the same campaign)
 * when they cannot be.
 */
export function toggleMate(campaign, side, id, slots) {
  const pick = campaign.squadron[side] ?? [];
  if (pick.includes(id)) return { ...campaign, squadron: { ...campaign.squadron, [side]: pick.filter((x) => x !== id) } };
  const p = campaign.rosters[side]?.find((x) => x.id === id);
  if (!p || p.out > 0 || pick.length >= Math.min(slots, SQUAD_MAX)) return campaign;
  return { ...campaign, squadron: { ...campaign.squadron, [side]: [...pick, id] } };
}

/** The war a save starts with: its first campaign, from `seed`, and no history. */
export const newWar = (seed) => ({ campaign: startCampaign(hashSeed(seed, 'war'), 1, []), history: [] });

/** A new front carries this many of each side's veterans over (the most experienced, who still fly), the rest fresh. */
export const CARRY_VETERANS = 3;

/** The pilots' names a campaign with `history` may not give anyone: those in its rosters, its dead and the history's. */
const namesTaken = (c, history) => [...Object.values(c.rosters).flat().map(fullName), ...c.dead.map((d) => d.name), ...history.flatMap((h) => h.dead)];

/**
 * The campaign that opens when `campaign` ends: its seed from the finished one's, on a different front (another name,
 * none in `history`, and another environment mix), with a fresh cast on each side but for up to CARRY_VETERANS of its
 * veterans (your nemesis first, whatever their tier: story.js), back in a ship (none recovering). No name in use or remembered is given anyone new.
 */
export function nextCampaign(campaign, history) {
  const carried = Object.fromEntries(SIDE_IDS.map((side) => [side, campaign.rosters[side]
    .filter((p) => p.nemesis || tierOf(p.xp) === 'veteran')
    .sort((a, b) => Boolean(b.nemesis) - Boolean(a.nemesis) || b.xp - a.xp)
    .slice(0, CARRY_VETERANS)
    .map((p) => ({ ...p, out: 0 }))]));
  return startCampaign(
    hashSeed(campaign.seed, 'next front'), campaign.number + 1, [campaign.front.name, ...history.map((h) => h.name)], campaign.front,
    namesTaken(campaign, history), carried,
  );
}

/**
 * The rival pilots a run for `side` may meet, as they stand at launch (fixed into the run, see run.js createRun): the
 * other side's pilots not recovering, each `{ id, seed, side, given, family, callsign, habit, tier, traits, kit, rival }`
 * with their traits and kit now (pilots.js rivalKit), their `seed` choosing their player ship and look (see the
 * world's addRival), `rival` when they have a history with you (pilots.js hasHistory: they downed you, you them, or
 * they flew on your wing before you switched sides); and, where there is one (story.js), whom they come for (`owes`),
 * whether they owe you for quarter (`debt`) and
 * what they are as your nemesis (`nemesis`). None for a side not at war.
 */
export function castFor(campaign, side) {
  const i = campaign.sides.indexOf(side);
  if (i < 0) return [];
  return campaign.rosters[campaign.sides[1 - i]].filter((p) => p.out === 0).map(castOf);
}

/** Roster pilot `p` as they fly against you (see castFor). */
export function castOf(p) {
  const to = owes(p);
  return {
    id: p.id, seed: p.seed, side: p.side, given: p.given, family: p.family, callsign: p.callsign, habit: p.habit,
    tier: tierOf(p.xp), traits: traitsOf(p), kit: kitOf(p), rival: hasHistory(p),
    ...(to ? { owes: to } : {}), ...(p.debt ? { debt: true } : {}), ...(p.nemesis ? { nemesis: p.nemesis } : {}),
  };
}

/** How hard a pilot of each tier pushes the line for their side, in PILOT_PUSH… */
export const TIER_PUSH = Object.freeze({ rookie: 0.5, regular: 1, veteran: 1.5 });
/**
 * …steps of the line a banked run, wherever it stands (the resistance near either end is the line's own, see
 * moveLine). Measured in the pace model (tests/warpace.test.js): with RECKONING and MOVES.rivalDowned (see MOVES) it
 * holds a campaign at six to ten runs at ordinary play and loses it at weak play; 3 before the rival flights.
 */
export const PILOT_PUSH = 2.5;

/**
 * The pilots' push in `campaign` for a run flown for `side`: two reasons, `ourPilots` (`side`'s active pilots pushing
 * forward) and `theirPilots` (the rival's pushing back), each `{ key, count, move }`, `count` the active pilots and
 * `move` their push: TIER_PUSH by tier times PILOT_PUSH.
 */
export function pilotReasons(campaign, side) {
  const i = campaign.sides.indexOf(side);
  const push = (roster) => {
    const active = roster.filter((p) => p.out === 0);
    return { count: active.length, move: PILOT_PUSH * active.reduce((n, p) => n + TIER_PUSH[tierOf(p.xp)], 0) };
  };
  const ours = push(campaign.rosters[side]), theirs = push(campaign.rosters[campaign.sides[1 - i]]);
  return [{ key: 'ourPilots', count: ours.count, move: ours.move }, { key: 'theirPilots', count: theirs.count, move: -theirs.move || 0 }];
}

/** The line from side `side`'s view (forward is toward the rival's home), or null for a side not at war. */
export function lineFor(campaign, side) {
  if (side === campaign.sides[0]) return campaign.line;
  return side === campaign.sides[1] ? -campaign.line || 0 : null;
}

/**
 * Tally `tally` after a sector held by `territory` (see territory.js; null for none) was left, `cleared` or not: a
 * rival's space (solo, or a squadron's attack) or a border cleared, or your space (a squadron's defence) not. The war
 * is the navies': the Bloom's own space (an incursion) moves nothing. An objective sector cleared counts as its kind says, won or lost (its
 * `outcome`, `{ kind, won }`; null for none: see objectives.js objectiveMove), wherever it was; a fleet battle over
 * (`{ kind: 'battle', won }`) as fleetWon or fleetLost, cleared or not.
 */
export function tallySector(tally, territory, cleared, outcome = null) {
  if (outcome?.kind === 'battle') { // a fleet battle over, won (cleared) or lost (never cleared), whatever its space
    const move = outcome.won ? 'fleetWon' : 'fleetLost';
    return { ...tally, [move]: (tally[move] ?? 0) + 1 };
  }
  if (outcome?.kind === 'front') { // a battle on the ground, won or lost; lost it moves nothing
    const move = outcome.won ? (territory?.kind === 'open' ? 'groundPushed' : 'groundWon') : null;
    return move ? { ...tally, [move]: (tally[move] ?? 0) + 1 } : tally;
  }
  if (outcome?.kind === 'duel') { // a squadron duel, by how it ended, whatever its space; a draw moves nothing
    const move = { won: 'duelWon', lost: 'duelLost', left: 'duelLeft' }[outcome.result];
    return move ? { ...tally, [move]: (tally[move] ?? 0) + 1 } : tally;
  }
  if (cleared && outcome) {
    const move = objectiveMove(outcome.kind, outcome.won);
    return move ? { ...tally, [move]: tally[move] + 1 } : tally;
  }
  const kind = territory?.kind;
  if (cleared && kind === 'rival' && territory.sides[0] !== 'bloom') return { ...tally, rivalCleared: tally.rivalCleared + 1 };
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
 * Where a run that entered `sectors` sectors (none it `skipped`: run.js skipTo) with `tally` (see tallySector) leaves a line that stood at `from` (all
 * from the side flown's view): `{ reasons, weight, push, to }`. `reasons` lists each mover it did, `{ key, count, move }`
 * (`move` its push, before the weight), then the pilots' (see pilotReasons: `pilots`, pushing whatever the run's
 * length, for they fought the whole front); `weight` is runWeight's, on the run's own movers; `push` the total; `to` the
 * line after the resistance near the end it moves toward. Together they push it forward by `most` at most, and what is
 * over that is the last reason, `oneShip` (its `move` as it counts, whatever the weight).
 */
export function shiftOf(from, tally, sectors, pilots = [], most = Infinity) {
  const flown = Object.keys(MOVES)
    .filter((key) => MOVES[key] !== 0 && (tally[key] ?? 0) > 0)
    .map((key) => ({ key, count: tally[key], move: MOVES[key] * tally[key] }));
  const weight = runWeight(sectors);
  const total = (list) => list.reduce((n, r) => n + r.move, 0);
  const asked = weight * total(flown) + total(pilots), push = Math.min(asked, most);
  const held = push < asked ? [{ key: 'oneShip', count: 1, move: push - asked }] : [];
  return { reasons: [...flown, ...pilots, ...held], weight, push, to: moveLine(from, push) };
}

/** The notable dead a finished campaign's history keeps by name, at most. */
export const NOTABLE_MAX = 6;
/** The dead a campaign remembers while it runs (their names are not reused), at most: the latest. */
export const DEAD_MAX = 60;

/**
 * The summary's word on each mate of `mates` (the run's squadron, see squadron.js squadronFor) from `met` and the
 * settling's `news`: `{ id, name, callsign, kills, fate }`, `fate` `'flew'`, `'downed'` (with `out`, the runs they are
 * out) or `'killed'`.
 */
function squadronLines(mates, met, news) {
  return mates.map((m) => {
    const said = news.find((n) => n.id === m.id && (n.what === 'downed' || n.what === 'killed'));
    return {
      id: m.id, name: `${m.given} ${m.family}`, callsign: m.callsign, kills: met[m.id]?.kills ?? 0,
      fate: said?.what ?? 'flew', ...(said?.what === 'downed' ? { out: said.out } : {}),
    };
  });
}

/**
 * Bank `run` (its `side`, `sector`, `seed`, its `war.line`, the line as it stood at launch, null when it
 * was not flown for a side at war, and its `war.squadron` and `war.hires`, whose `met` says who flew: pilots.js flewWith) into `war`, with the run's
 * whole `tally` and `met`, the named pilots it met and its mates' logs (see pilots.js settlePilots), the flown side's
 * rank `perks` (ranks.js) and whether the run ended with you shot down (`fell`): `{ war, line, pay }`. A run for a side at war settles both rosters
 * (settlePilots, on a stream of the campaign's seed, its run and the run's seed), drops the dead from each side's
 * squadron, then moves the line by what it did and the pilots' push as they now stand (see shiftOf, pilotReasons) and
 * counts. `line` is the summary's report of it, from the side flown's view (`{ name, side, from, to, runs, reasons,
 * weight, pilots, squadron, resolved }`, `pilots` settlePilots's news, `squadron` each mate's word, see
 * squadronLines). The campaign keeps the rival capital's scars as the run left them (`run.foes`: capitalstate.js scarsAfter). At either end the campaign `resolved` (`{ won, runs, path, next }`, the path from the side's view and
 * `next` the new front's name), it joins the history with its notable dead, the next campaign opens, and `pay` is
 * WIN_PAY or LOSS_PAY. The war remembers the run (memory.js): its clock moves on (`flown`), it keeps the side flown for
 * (`lastSide`), a nemesis finished (`beaten`) or named (story.js: one of the side you fight, said first in the news), the pilots their deeds, and a squadmate killed the run they were lost in (`lost`) and who flew with them (`with`). Any other run leaves the war as it is, with no line: for a run
 * of a side not at war (or none) the campaign is paused, its rosters' recovery included.
 */
export function bankWar(war, run, tally, met = {}, perks = NO_PERKS, fell = false) {
  const was = war.campaign;
  const from = lineFor(was, run.side);
  if (from === null || run.war?.line === null || run.war?.line === undefined) return { war, line: null, pay: NO_PAY };
  const runs = was.runs + 1;
  const mates = flewWith(run.war, met);
  const settled = settlePilots(was.rosters, {
    side: run.side, rival: was.sides.find((s) => s !== run.side), met, perks, fell, squadron: mates.map((m) => m.id),
    rng: createRng(hashSeed(was.seed, 'reckoning', runs, run.seed ?? 0)), seed: was.seed, made: was.made, taken: namesTaken(was, war.history),
  });
  const flown = flownOf(war) + 1;
  const rosters = recordDeeds(settled.rosters, { met, was: was.rosters, side: run.side, squadron: mates.map((m) => m.id), at: flown, front: was.front.name });
  const rival = was.sides.find((s) => s !== run.side), { beaten } = settled;
  const bars = beaten
    ? [{ name: fullName(beaten), callsign: beaten.callsign, side: rival, title: beaten.nemesis.title, front: was.front.name, at: flown }, ...(war.beaten ?? [])].slice(0, BEATEN_MAX)
    : war.beaten;
  // The next nemesis is named as a run banks, never in the one that ended the last.
  const named = beaten ? null : nameNemesis(rosters[rival], {
    was: was.rosters[rival], front: was.front.name, beaten: bars, others: rosters[run.side].filter((p) => p.nemesis).map((p) => p.nemesis.title),
    rng: createRng(hashSeed(was.seed, 'story', runs, run.seed ?? 0)),
  });
  const news = [...settled.news];
  if (named) {
    const p = rosters[rival].find((x) => x.id === named.id);
    Object.assign(p, { nemesis: { title: named.title, falls: 0 }, xp: Math.max(p.xp, TIER_XP.regular) });
    news.unshift({ id: p.id, side: rival, name: fullName(p), callsign: p.callsign, what: 'named', title: named.title });
  }
  const mateNames = new Set(mates.map(fullName));
  const dead = settled.dead.map((d) => (d.side === run.side && mateNames.has(d.name)
    ? { ...d, lost: flown, with: mates.filter((m) => fullName(m) !== d.name).map((m) => m.id) }
    : d));
  const remembered = { flown, lastSide: run.side, ...(bars ? { beaten: bars } : {}) };
  const c = {
    ...was, rosters, made: settled.made, dead: [...was.dead, ...dead].slice(-DEAD_MAX),
    squadron: Object.fromEntries(was.sides.map((s) => [s, mergePick(was.squadron?.[s], rosters[s])])), // the dead leave it
  };
  if (run.foes) {
    delete c.scars;
    if (run.foes.scars) c.scars = run.foes.scars;
  }
  const rivalLet = Object.values(met).filter((m) => m.let).length;
  const shift = shiftOf(from, { ...tally, rivalDowned: downedByYou(met), rivalLet }, run.sector - (run.skipped ?? 0), pilotReasons(c, run.side), run.given ? GIVEN_PUSH : Infinity);
  const ours = run.side === c.sides[0];
  const view = (n) => (ours ? n : -n || 0);
  const path = [...c.path, view(shift.to)].slice(-PATH_MAX);
  const report = {
    name: c.front.name, side: run.side, from, to: shift.to, runs, reasons: shift.reasons, weight: shift.weight, pilots: news,
    squadron: squadronLines(mates, met, settled.news), resolved: null,
  };
  if (Math.abs(shift.to) < LINE_END) return { war: { ...war, ...remembered, campaign: { ...c, line: view(shift.to), runs, path } }, line: report, pay: NO_PAY };
  const won = shift.to > 0;
  const next = nextCampaign(c, war.history);
  const notable = c.dead.filter((d) => d.notable).map((d) => d.name).slice(-NOTABLE_MAX);
  const history = [{ name: c.front.name, side: run.side, won, runs, dead: notable }, ...war.history].slice(0, HISTORY_MAX);
  return {
    war: { campaign: next, history, ...remembered },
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
  const known = (key) => Object.hasOwn(MOVES, key) || ['ourPilots', 'theirPilots', 'oneShip'].includes(key);
  const reasons = Array.isArray(saved.reasons) ? saved.reasons.filter((r) => isRecord(r) && known(r.key) && typeof r.move === 'number' && Number.isFinite(r.move)) : [];
  const weight = typeof saved.weight === 'number' && Number.isFinite(saved.weight) ? Math.max(0, Math.min(1, saved.weight)) : 1;
  const r = saved.resolved;
  return {
    name: saved.name, side: saved.side, from: savedPoint(saved.from), to: savedPoint(saved.to), runs: whole(saved.runs), weight,
    reasons: reasons.map(({ key, count, move }) => ({ key, count: whole(count), move })),
    pilots: mergeNews(saved.pilots),
    squadron: mergeSquadronLines(saved.squadron),
    resolved: isRecord(r) ? {
      won: r.won === true, runs: whole(r.runs),
      path: Array.isArray(r.path) ? r.path.filter((n) => typeof n === 'number' && Number.isFinite(n)).map(savedPoint) : [],
      next: typeof r.next === 'string' ? r.next : '',
    } : null,
  };
}

/** A saved pilot's name (a full name: given, a space and family, see pilots.js NAME_MAX) or callsign. */
const named = (s) => typeof s === 'string' && s.length > 0 && s.length <= 2 * NAME_MAX + 1;
const NEWS = ['downed', 'killed', 'spared', 'joined', 'promoted', 'named', 'beaten'];
/** The news that says the runs a pilot is out. */
const AWAY = ['downed', 'spared'];
/** The news that says a nemesis's title. */
const TITLED = ['named', 'beaten'];

/**
 * A saved war line's pilot news (see pilots.js settlePilots), repaired: each with a name, a callsign, a playable side
 * and a known kind; a tier only where it is one, the runs out only for one downed or let go, a nemesis's title only one there is.
 */
function mergeNews(saved) {
  if (!Array.isArray(saved)) return [];
  return saved.filter((n) => isRecord(n) && named(n.name) && named(n.callsign) && SIDE_IDS.includes(n.side) && NEWS.includes(n.what) && (!TITLED.includes(n.what) || isTitle(n.title))).map((n) => ({
    id: typeof n.id === 'string' ? n.id : '', side: n.side, name: n.name, callsign: n.callsign, what: n.what,
    ...(TIERS.includes(n.tier) ? { tier: n.tier } : {}), ...(AWAY.includes(n.what) ? { out: Math.max(1, whole(n.out)) } : {}), ...(TITLED.includes(n.what) ? { title: n.title } : {}),
  }));
}

const FATES = ['flew', 'downed', 'killed'];

/**
 * A saved war line's word on its squadron (see squadronLines), repaired: each with a name and a callsign, its kills
 * whole, its fate a known one (else flew), the runs out only for one downed. None for a line from before the squadron.
 */
function mergeSquadronLines(saved) {
  if (!Array.isArray(saved)) return [];
  return saved.filter((m) => isRecord(m) && named(m.name) && named(m.callsign)).map((m) => {
    const fate = FATES.includes(m.fate) ? m.fate : 'flew';
    return { id: typeof m.id === 'string' ? m.id : '', name: m.name, callsign: m.callsign, kills: whole(m.kills), fate, ...(fate === 'downed' ? { out: Math.max(1, whole(m.out)) } : {}) };
  });
}

/** A campaign's saved dead: each with a name, a callsign and a playable side, notable only when true; the last DEAD_MAX. */
function mergeDead(saved) {
  if (!Array.isArray(saved)) return [];
  return saved.filter((d) => isRecord(d) && named(d.name) && named(d.callsign) && SIDE_IDS.includes(d.side))
    .map((d) => ({ name: d.name, callsign: d.callsign, side: d.side, notable: d.notable === true, ...(Number.isInteger(d.lost) && d.lost > 0 ? { lost: d.lost, with: Array.isArray(d.with) ? d.with.filter(named).slice(0, SQUAD_MAX) : [] } : {}) })).slice(-DEAD_MAX);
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
    .map((h) => ({ name: h.name, side: h.side, won: h.won === true, runs: whole(h.runs), dead: Array.isArray(h.dead) ? h.dead.filter(named).slice(0, NOTABLE_MAX) : [] }))
    .slice(0, HISTORY_MAX);
}

/** The saved nemeses finished (story.js), or undefined for none: each with a name, a callsign, a playable side, a title there is and its front; the first BEATEN_MAX. */
function mergeBeaten(saved) {
  if (!Array.isArray(saved)) return undefined;
  const out = saved.filter((b) => isRecord(b) && named(b.name) && named(b.callsign) && SIDE_IDS.includes(b.side) && isTitle(b.title) && named(b.front))
    .map((b) => ({ name: b.name, callsign: b.callsign, side: b.side, title: b.title, front: b.front, at: whole(b.at) })).slice(0, BEATEN_MAX);
  return out.length > 0 ? out : undefined;
}

/** Two different playable sides as saved, else the playable sides. */
const mergeSides = (s) => (Array.isArray(s) && s.length === 2 && s.every((id) => SIDE_IDS.includes(id)) && s[0] !== s[1] ? [...s] : [...SIDE_IDS]);

/**
 * A war from whatever was saved, field by field: a campaign needs its seed (else, as for a save from before the war,
 * its first campaign starts from `seed`, see newWar); its number at least 1; its sides two playable ones; its front
 * as saved, else drawn again from its seed; its line whole and short of either end; its runs whole; its path whole
 * positions, the last PATH_MAX; each side's squadron as mergePick repairs it. The history keeps entries with a name
 * and a playable side. Its clock and the side last flown for (memory.js) are kept where they are what they should be, and so are the nemeses finished.
 */
export function mergeWar(saved, seed) {
  if (!isRecord(saved) || !isRecord(saved.campaign) || !isU32(saved.campaign.seed)) return newWar(seed);
  const c = saved.campaign;
  const history = mergeHistory(saved.history), beaten = mergeBeaten(saved.beaten);
  const finite = (n) => typeof n === 'number' && Number.isFinite(n);
  const dead = mergeDead(c.dead), scars = mergeScars(c.scars);
  const remembered = [...dead.map((d) => d.name), ...history.flatMap((h) => h.dead)];
  const sides = mergeSides(c.sides);
  let cast;
  if (isRecord(c.rosters) && sides.every((s) => Array.isArray(c.rosters[s]))) {
    const rosters = {};
    let made = Math.max(whole(c.made), 2 * ROSTER_SIZE); // never below the first cast's, so no new seed repeats one
    for (const s of sides) {
      const kept = Object.values(rosters).flat();
      const r = mergeRoster(c.rosters[s], s, { seed: c.seed, made, taken: [...remembered, ...kept.map(fullName)], ids: kept.map((p) => p.id) });
      rosters[s] = r.pilots;
      made = r.made;
    }
    cast = { rosters, made };
  } else cast = drawRosters(c.seed, remembered);
  return {
    campaign: {
      seed: c.seed,
      number: Number.isInteger(c.number) && c.number >= 1 ? c.number : 1,
      sides,
      front: mergeFront(c.front) ?? drawFront(c.seed, history.map((h) => h.name)),
      line: finite(c.line) ? cleanLine(c.line) : 0,
      runs: whole(c.runs),
      path: Array.isArray(c.path) ? c.path.filter(finite).map(cleanLine).slice(-PATH_MAX) : [],
      ...cast,
      squadron: Object.fromEntries(sides.map((s) => [s, mergePick(isRecord(c.squadron) ? c.squadron[s] : undefined, cast.rosters[s])])),
      dead,
      ...(scars ? { scars } : {}),
    },
    history,
    ...(Number.isInteger(saved.flown) && saved.flown > 0 ? { flown: saved.flown } : {}),
    ...(SIDE_IDS.includes(saved.lastSide) ? { lastSide: saved.lastSide } : {}),
    ...(beaten ? { beaten } : {}),
  };
}
