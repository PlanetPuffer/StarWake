// When the prison barge's next wave comes (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): her riot line (bargeriot.js) and her
// elites (bargeelites.js), turn about, whichever is first, from her second stage to her last. Which it is and how many come is drawn each time.
import { stageOf } from './boss.js';
import { holdMark, markFor } from './bossquarry.js';
import { begins, hemmed, mayBegin, waitsFor } from './bargeturns.js';
import { doorOf, riding, standing, yetToCome } from './bargehatch.js';
import { ELITES, callElites } from './bargeelites.js';
import { RIOT, callLine } from './bargeriot.js';
import { Vector3 } from 'three';

/**
 * From stage `from` to her last: the first comes somewhere in `first` seconds after that stage begins; the next `every` after the last began and no sooner than
 * a breath after no more than `left` of hers fly: `rests` of the time that one took to beat, `most` at the most, so that a slow ship gets a longer one. Those left
 * over count among the next. A wave comes smaller where the field has little room, but no fewer than its `least`; at one within `sees`.
 */
export const WAVES = Object.freeze({ from: 2, first: Object.freeze([0.5, 2]), every: 11, left: 1, rests: 0.5, most: 20, least: Object.freeze({ line: 4, elites: 2 }), sees: 1500 });

/** `kind` is the next to come, `line` or `elites`, drawn as the first is due; `wait` seconds till it may; `fought`, how long the last has flown, all of it out, till it is beaten; `beaten`, whether it is. */
export const createWaves = () => ({ kind: null, wait: null, fought: 0, beaten: true });

const _door = new Vector3();
const near = (ship, f) => f.position.distanceTo(ship.flight.position) < WAVES.sees;
const byRank = (rows, sim) => rows.findLast(([from]) => (sim.curve ?? 1) >= from)[1];

/** Whether her next wave is due, whom it is for and how many come. `io`: bargefight.js stepBarge's, with `room()`, how many more ships the field takes; `rng` hers alone. */
export function stepWaves(ship, sim, dt, io, { told }) {
  const { ai } = ship, { waves, turns, line, elites } = ai, { rng } = io;
  if (stageOf(ship) < WAVES.from) return;
  waves.kind ??= rng.next() < 0.5 ? 'line' : 'elites';
  waves.wait ??= rng.range(...WAVES.first);
  waves.wait = Math.max(0, waves.wait - dt);
  const over = standing(line) + standing(elites);
  if (!waves.beaten) {
    if (!riding(line) && !riding(elites) && yetToCome(line) + yetToCome(elites) === 0) waves.fought += dt;
    if (over > WAVES.left) return;
    Object.assign(waves, { beaten: true, wait: Math.max(waves.wait, Math.min(WAVES.most, waves.fought * WAVES.rests)) });
  }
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
  Object.assign(waves, { kind: walls ? 'elites' : 'line', wait: WAVES.every, fought: 0, beaten: false });
  told(ai, walls ? 'riot' : 'elites', doorOf(ship, _door), mark, { many: size });
}
