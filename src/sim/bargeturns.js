// Whose turn it is among what the prison barge does that holds you or closes a way (docs/superpowers/specs/2026-12-29-prison-barge-design.md,
// section 4): her holding beam, her corkscrew, her broadside, her fire drums, and her riot line as it comes out. One at a time, a gap
// after each, and none twice running at the same ship while another could come between. Her scrap guns and her salvos have clocks of their own.
import { Vector3 } from 'three';

/** Seconds between the end of one and the next; and after so long the same one may come again at the same ship with nothing else between. */
export const TURNS = Object.freeze({ gap: 1.2, again: 9 });
/** `on`: what is under way; `last`, `who`: the last thing she began and at whom; `ended`: when the last of these was over;
 * `before`: the last thing before what is under way, and at whom; `next`: what the next turn is kept for, till the time `till`. */
export const createTurns = () => ({ on: null, last: null, who: null, ended: -Infinity, before: { last: null, who: null }, next: null, till: -Infinity });

/** Whether `what` may begin at `who` now, at `time`. */
export const mayBegin = (turns, what, who, time) => turns.on === null && time - turns.ended >= TURNS.gap && (turns.next === what || time >= turns.till) && (turns.last !== what || turns.who !== who || time - turns.ended >= TURNS.again);
/** `what` is ready but for its turn: the next is its, for as long as this is said every step. */
export const waitsFor = (turns, what, time) => { Object.assign(turns, { next: what, till: time + 0.1 }); };
/** `what` begins at `who`. */
export const begins = (turns, what, who) => { Object.assign(turns, { before: { last: turns.last, who: turns.who }, on: what, last: what, who, next: null, till: -Infinity }); };
/** What was under way is called off before it did anything: no turn was taken. */
export const calledOff = (turns) => { Object.assign(turns, { on: null, ...turns.before }); };
/** A blast of scrap or a salvo at `who` comes between two of the others. */
export const between = (turns, what, who) => { if (turns.on === null) Object.assign(turns, { last: what, who }); };
/** What was under way is over at `time`. */
export const over = (turns, time) => { Object.assign(turns, { on: null, ended: time }); };

/** One this near a fire drum (past its fire), or this near before a riot line that stands, has enough to get round: nothing that holds or closes a way begins at them. */
const FIRE = 60, WALL = 300;
const _to = new Vector3();
/** Whether whoever flies `f` has a fire or her riot line close by. */
export function hemmed({ fuel, line }, f) {
  if (fuel.out.some((d) => d.pos.distanceTo(f.position) < d.wide + FIRE)) return true;
  if (line.mode !== 'stands') return false;
  const off = _to.copy(f.position).sub(line.at), before = off.dot(line.way);
  return before > -20 && before < WALL && off.lengthSq() - before * before < WALL * WALL;
}
