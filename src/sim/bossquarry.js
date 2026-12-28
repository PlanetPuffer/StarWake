// Whom a boss's fire is for (docs/superpowers/specs/2026-12-24-boss-quarry-design.md): you, or one of the wing that
// flies with you. One rule for every boss. Each small gun picks for itself, by weigh. Each aimed attack (a lance, a
// salvo, a lunge) takes a mark as it starts: you, but one in SHARE goes for a wingman, and so does one you are out of
// reach of; it keeps that mark to its end, so a warning never changes hands. A boss's movement, and what it does about
// itself (a pulse, a burst, mines), are not asked here: they are yours, as they were.
// A boss's, and those ground guns' that ask for it (`squad`: see markFor and groundguns.js): a fleet battle's ships and a
// raid's capital keep their own rules, and any other ship that has such an attack goes for you with it.
// With no wing there is nothing to choose and nothing is drawn: a boss fights you alone exactly as it did.
import { veiled } from './smoke.js';

/** The share of a boss's aimed attacks that go for your wing, while you are in reach of them. */
export const SHARE = 0.25;
/** An attack on a wingman in your place is over and above yours: its next is due this soon (seconds), or as its warning needs… */
export const GAP = 1;
/** …and the time it took is made up from your next rests, at most this share of each. */
export const MAKES_UP = 0.5;
/** A gun counts your distance as this much of it, so it prefers you… */
const YOU = 0.6;
/** …and a ship's that did all the recent harm to the boss as this much of it (one that did a share of it, a share of the way there). */
const HARM = 0.5;
/** Harm done to a boss is half forgotten after this long. */
export const FORGETS = 5;
/** A gun picks again this often. */
export const REPICK = 1.5;

/** The wingmen a boss goes for: yours, here and showing, no storm or smoke round them; not your capital's allies, which never go for it (see wing.js spares), nor a mimic lying shut. */
export const fairGame = (w, sim) => w.alive && !(w.arrival > 0) && !w.hidden && w.side === sim.player.side && (w.carrier ?? null) === null && !w.brood?.shut
  && !veiled(sim, w.flight.position);

/** `boss` takes `amount` of harm from ship `id` at `time`. */
export function noteHarm(boss, id, amount, time) {
  boss.harm ??= new Map();
  boss.harm.set(id, { amount: harmOf(boss, id, time) + amount, at: time });
}

/** What is not yet forgotten of ship `id`'s harm to `boss` at `time`. */
function harmOf(boss, id, time) {
  const h = boss.harm?.get(id);
  return h ? h.amount * 0.5 ** ((time - h.at) / FORGETS) : 0;
}

/** All the harm lately done to `ship` that was noted on it (a body's, by your wing: see the world's hurt). */
export function harmed(ship, time) {
  let all = 0;
  for (const k of ship.harm?.keys() ?? []) all += harmOf(ship, k, time);
  return all;
}

/** The share of the harm lately done to `boss` that is ship `id`'s (0 with none done). */
export function harmShare(boss, id, time) {
  const all = harmed(boss, time);
  return all > 1e-6 ? harmOf(boss, id, time) / all : 0;
}

/** Whoever of you and the wingmen a boss goes for has lately done `boss` the most harm, or null with none done: whom its escorts turn on. */
export function harmer(boss, sim) {
  let best = null, most = 0;
  for (const s of [sim.player, ...sim.wing]) {
    if (s === sim.player ? !s.alive || s.unseen : !fairGame(s, sim)) continue;
    const share = harmShare(boss, s.id, sim.time);
    if (share > most) [best, most] = [s, share];
  }
  return best;
}

/** What ship `s`'s distance counts as to `ship` for the harm `s` lately did it: HARM of itself with all of it theirs, all of it with none noted. */
export const stung = (ship, s, time) => (ship.harm ? 1 - (1 - HARM) * harmShare(ship, s.id, time) : 1);

/** How far off ship `s` counts as from `from` for `boss`: nearer for you, and for whoever hurts it. */
const weigh = (boss, s, from, sim) => s.flight.position.distanceTo(from) * (s === sim.player ? YOU : 1) * stung(boss, s, sim.time);

/** The wingman that weighs nearest of those that `may` (a test of a ship's flight), or null. */
function mateFor(boss, from, sim, may) {
  let best = null, bestD = Infinity;
  for (const w of sim.wing) {
    if (!fairGame(w, sim) || !may(w.flight)) continue;
    const d = weigh(boss, w, from, sim);
    if (d < bestD) [best, bestD] = [w, d];
  }
  return best;
}

/**
 * Small gun `gun` of `boss`'s picks whom it is on (its `ai.quarry`: a wingman, or null for you, as every gun is with no
 * wing), every REPICK and as soon as the one it is on is gone or out of its `sights` (a test of a ship's flight): of
 * those in them, whoever weighs nearest.
 */
export function pickGunMark(gun, boss, sim, dt, sights) {
  const ai = gun.ai;
  if (sim.wing.length === 0) {
    ai.quarry = null;
    return;
  }
  ai.quarryT = (ai.quarryT ?? 0) - dt;
  if (ai.quarryT > 0 && (!ai.quarry || (fairGame(ai.quarry, sim) && sights(ai.quarry.flight)))) return;
  ai.quarryT = REPICK;
  const p = sim.player, from = gun.flight.position, mate = mateFor(boss, from, sim, sights);
  ai.quarry = mate && p.alive && !p.unseen && sights(p.flight) && weigh(boss, p, from, sim) <= weigh(boss, mate, from, sim) ? null : mate;
}

/**
 * Whom `attack` of `ship`'s (a boss, or a part of one; `attack` a name) is for now: you, a wingman, or null with nobody
 * it `may` go for. `seen`: you are to be seen; `may`: a test of a ship's flight, and `mayMate` a wingman's own where it
 * is stricter. Until the attack is under way (`held`, its warning begun) the mark follows who may be hit; from then on
 * it is kept, null while it may not be hit (an attack given up so is yours next). spend() ends it.
 * With you out of its reach the wing's attacks come at their own pace (`next`: see restAfter), and it stays ready for you.
 * `share`: how often it is a wingman's with you in reach; `mate`: it is this one's, while it may be hit. `squad`: a ship that is no boss goes for the wing so too (a
 * ground gun's: see groundguns.js).
 */
export function markFor(ship, sim, attack, { seen, may, mayMate = may, held = false, share = SHARE, mate = null, squad = false }) {
  const p = sim.player, you = seen && may(p.flight);
  const boss = ship.mount?.host ?? ship, was = ship.ai.marks?.[attack];
  if ((boss !== sim.boss && !squad) || (sim.wing.length === 0 && !was?.on)) return you ? p : null;
  const m = was ?? ((ship.ai.marks ??= {})[attack] = { on: null, wing: null, spared: false, held: false, picked: false, from: 0, next: 0, flies: null, until: 0 });
  if (held && (m.held || m.picked)) { // kept from the step it was lit in
    if (!m.held) holdMark(ship, attack, sim.time);
    if (you) m.from = Math.min(m.from, sim.time);
    if (m.on === null) return you ? p : null;
    if (fairGame(m.on, sim) && mayMate(m.on.flight)) return m.on;
    m.wing = false; // a wingman got away from it: the next is yours, not theirs again
    return null;
  }
  if (mate) m.wing = true;
  m.wing ??= sim.bossDraws.next() < share;
  if (you ? !m.wing : sim.time < m.next) m.on = null;
  else if (mate && fairGame(mate, sim) && mayMate(mate.flight)) m.on = mate;
  else if (!(m.on && fairGame(m.on, sim) && mayMate(m.on.flight))) m.on = mateFor(boss, ship.flight.position, sim, mayMate);
  m.spared = you && m.on !== null;
  m.picked = you || m.on !== null;
  m.held = false;
  if (held) holdMark(ship, attack, sim.time);
  return m.on ?? (you ? p : null);
}

/** The wingman `attack` of `ship`'s is for, alive or not, or null: it is for you. */
export const mateOf = (ship, attack) => ship.ai.marks?.[attack]?.on ?? null;

/** `attack` of `ship`'s is under way at its mark, at your expense `from` now if it is in your place, else from when you come into its reach: what markFor is not asked about again (a lance once it charges) is held here. */
export function holdMark(ship, attack, time) {
  const m = ship.ai.marks?.[attack];
  if (m) Object.assign(m, { held: true, from: m.spared ? time : Infinity });
}

/**
 * The seconds `ship` rests after `attack` as it is marked now, over at `time`: `rest` as a rule. One that went for a
 * wingman in your place is over and above yours: its rest is but GAP, or its next one's warning, `tell`, and what it took
 * is made up from the rests after yours (see MAKES_UP), so as many come at you as with no wing. One that went for a
 * wingman with you out of its reach leaves it as ready for you (what it took once you were back is made up too), and only the
 * next such one waits `rest`. `pace`: how
 * much of `rest` goes by in a second (a Dreadnought's broadside's rests run the slower the farther off its mark is).
 * `gap`: GAP, but for shots that come one by one.
 */
export function restAfter(ship, attack, rest, time, tell = 0, pace = 1, gap = GAP) {
  const m = ship.ai.marks?.[attack], least = Math.min(rest, Math.max(gap, tell) * pace);
  if (!m) return rest;
  const owed = ((ship.mount?.host ?? ship).owed ??= {}); // seconds, by attack: the whole boss's, so what one of its ships owes outlives it
  owed[attack] ??= 0;
  if (m.on) {
    if (m.held && m.from < time) owed[attack] += time - m.from;
    if (m.spared) owed[attack] += least / pace;
    else m.next = time + rest / pace;
    return least;
  }
  const back = Math.min(owed[attack] * pace, rest * MAKES_UP, rest - least);
  owed[attack] -= back / pace;
  return rest - back;
}

/** As restAfter, for an attack that goes off by its clock whoever is in reach (an Arsenal's doors): one for a wingman with you out of its reach has cost you nothing, and rests its whole `rest`. */
export const beatAfter = (ship, attack, rest, time, tell, gap) => (mateOf(ship, attack) && !ship.ai.marks[attack].spared ? rest : restAfter(ship, attack, rest, time, tell, 1, gap));

/** `attack` of `ship`'s is over: the next takes a mark afresh, but yours if a wingman got away from this one. */
export function spend(ship, attack) {
  const m = ship.ai.marks?.[attack];
  if (m) Object.assign(m, { on: null, wing: m.on && m.wing === false ? false : null, spared: false, held: false, picked: false });
}

/** What `attack` of `ship`'s looses now goes on telling its mark till `until`, whatever the next is for: a ring drawn, a piece glowing. */
export function showsTill(ship, attack, until) {
  const m = ship.ai.marks?.[attack];
  if (m) Object.assign(m, { flies: m.on, until });
}

/** `attack` of `ship`'s, still under way, is no longer at its mark, who need not be told of it: what is left of it is for another (see pointsAt). */
export function turnsFrom(ship, attack) {
  const m = ship.ai.marks?.[attack];
  if (m) Object.assign(m, { on: null, held: false });
}

/** Piece `e` of a boss is seen till `until` to do `attack` at `who` (you, or a wingman), whoever the boss's next of the same is for: yours from the same piece does not end a wingman's warning. */
export function pointsAt(sim, e, attack, who, until) {
  const was = e.ai.marks?.[attack], yours = who === sim.player;
  if (yours && ((!was && sim.wing.length === 0) || (was?.flies && sim.time < was.until))) return;
  (e.ai.marks ??= {})[attack] = { on: null, held: false, flies: yours ? null : who, until };
}

/** Whether an attack of `e`'s under way at `time` is for wingman `w`: it is lit, and they can see it is for them. */
export function warned(e, w, time) {
  if (e.ai?.ring > 0 && w.flight.position.distanceTo(e.flight.position) <= e.ai.ring) return true; // a ring swelling or out, all round (the Ovarch's)
  // A boss of several bodies is not itself among the ships: its attacks show on each body.
  return marked(e.ai?.marks, w, time) || (!!e.mount?.free && marked(e.mount.host.ai?.marks, w, time));
}

function marked(marks, w, time) {
  if (marks) for (const k in marks) if ((marks[k].held && marks[k].on === w) || (marks[k].flies === w && time < marks[k].until)) return true;
  return false;
}
