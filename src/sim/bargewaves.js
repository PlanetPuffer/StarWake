// When the prison barge's next wave comes (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): her riot line (bargeriot.js) and her
// elites (bargeelites.js), turn about, whichever is first, from her second stage to her last. Which it is and how many come is drawn each time.
import { stageOf } from './boss.js';
import { holdMark, markFor } from './bossquarry.js';
import { begins, hemmed, mayBegin, waitsFor } from './bargeturns.js';
import { doorOf, riding, yetToCome } from './bargehatch.js';
import { ELITES, callElites } from './bargeelites.js';
import { RIOT, callLine } from './bargeriot.js';
import { Vector3 } from 'three';

/**
 * From stage `from` to her last: the first comes somewhere in `first` seconds after that stage begins; the next `every` after the last began and no sooner than
 * a breath after no more than `left` of hers fly: `rests` of the time that one took to beat, `most` at the most, so that a slow ship gets a longer one. Those left
 * over count among the next. Each stage after `from` owes one round at once, with no rest and no `every` to wait out: as soon as no more than `left` fly.
 * A wave comes smaller where the field has little room, but no fewer than its `least`; at one within `sees`.
 */
export const WAVES = Object.freeze({ from: 2, first: Object.freeze([0.5, 2]), every: 10, left: 1, rests: 0.5, most: 20, least: Object.freeze({ line: 4, elites: 2 }), sees: 1500 });

/**
 * `kind` is the next to come, `line` or `elites`, drawn as the first is due; `wait` seconds till it may; `fought`, how long the last has flown, all of it out, till it is beaten; `beaten`, whether it is;
 * `stage`, the last of hers seen here; `owed`, whether a later one has begun with no round called since.
 */
export const createWaves = () => ({ kind: null, wait: null, fought: 0, beaten: true, stage: 0, owed: false });

const _door = new Vector3();
const near = (ship, f) => f.position.distanceTo(ship.flight.position) < WAVES.sees;
/** Ships of hers that fly or are still to come, whichever round they came in: one let go of by its wave as the next of its kind is called counts still. */
function flying(ship, sim) {
  let n = yetToCome(ship.ai.line) + yetToCome(ship.ai.elites);
  for (const e of sim.enemies) if (e.alive && e.carrier === ship.id) n++;
  return n;
}
const byRank = (rows, sim) => rows.findLast(([from]) => (sim.curve ?? 1) >= from)[1];

/** Whether her next wave is due, whom it is for and how many come. `io`: bargefight.js stepBarge's, with `room()`, how many more ships the field takes; `rng` hers alone. */
export function stepWaves(ship, sim, dt, io, { told }) {
  const { ai } = ship, { waves, turns, line, elites } = ai, { rng } = io;
  const stage = stageOf(ship);
  if (stage < WAVES.from) return;
  if (stage > waves.stage) Object.assign(waves, { stage, owed: waves.stage > 0 });
  waves.kind ??= rng.next() < 0.5 ? 'line' : 'elites';
  waves.wait ??= rng.range(...WAVES.first);
  waves.wait = Math.max(0, waves.wait - dt);
  const over = flying(ship, sim);
  if (!waves.beaten) {
    if (!riding(line) && !riding(elites) && yetToCome(line) + yetToCome(elites) === 0) waves.fought += dt;
    if (over > WAVES.left) return;
    Object.assign(waves, { beaten: true, wait: Math.max(waves.wait, Math.min(WAVES.most, waves.fought * WAVES.rests)) });
  }
  if (waves.owed) waves.wait = 0;
  if (waves.wait > 0 || over > WAVES.left) return;
  const { kind } = waves, room = io.room(), walls = kind === 'line';
  if (room < WAVES.least[kind]) return;
  const mark = markFor(ship, sim, kind, { seen: ai.seen, may: (f) => near(ship, f) && !(walls && hemmed(ai, f)) });
  if (!mark || !io.may(mark)) return;
  if (walls) { // a wall takes its turn with what else closes a way, and is next in it
    if (!mayBegin(turns, kind, mark, sim.time)) return void waitsFor(turns, kind, sim.time);
    begins(turns, kind, mark);
  }
  holdMark(ship, kind, sim.time);
  const most = byRank(walls ? RIOT.most : ELITES.many, sim), size = Math.min(room, Math.max(WAVES.least[kind], (walls ? rng.int(RIOT.least, most) : most) - over));
  if (walls) callLine(line, mark, size, sim.curve ?? 1, rng);
  else callElites(elites, mark, size);
  Object.assign(waves, { kind: walls ? 'elites' : 'line', wait: WAVES.every, fought: 0, beaten: false, owed: false });
  told(ai, walls ? 'riot' : 'elites', doorOf(ship, _door), mark, { many: size });
}
