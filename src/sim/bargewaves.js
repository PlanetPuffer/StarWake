// When the prison barge's next wave comes (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): her riot line (bargeriot.js) and her
// elites (bargeelites.js), turn about, whichever is first, from her second stage to her last. Which it is and how many come is drawn each time.
import { stageOf } from './boss.js';
import { holdMark, markFor } from './bossquarry.js';
import { begins, hemmed, mayBegin, waitsFor } from './bargeturns.js';
import { doorOf, standing } from './bargehatch.js';
import { ELITES, callElites } from './bargeelites.js';
import { RIOT, callLine } from './bargeriot.js';
import { Vector3 } from 'three';

/**
 * From stage `from` to her last: the first comes somewhere in `first` seconds after that stage begins; the next `every` after the last began, or as soon
 * as that is down to `left`, whichever is later. A wave comes smaller where the field has little room, but no fewer than its `least`; at one within `sees`.
 */
export const WAVES = Object.freeze({ from: 2, first: Object.freeze([0.5, 2]), every: 11, left: 1, least: Object.freeze({ line: 4, elites: 2 }), sees: 1500 });

/** `kind` is the next to come, `line` or `elites`, drawn as the first is due; `wait` seconds till it may; `last` the wave before it. */
export const createWaves = () => ({ kind: null, wait: null, last: null });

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
  if (waves.wait > 0 || (waves.last && standing(waves.last) > WAVES.left)) return;
  const { kind } = waves, room = io.room(), walls = kind === 'line';
  if (room < WAVES.least[kind]) return;
  const mark = markFor(ship, sim, kind, { seen: ai.seen, may: (f) => near(ship, f) && !(walls && hemmed(ai, f)) });
  if (!mark || !io.may(mark)) return;
  if (walls) { // a wall takes its turn with what else closes a way, and is next in it
    if (!mayBegin(turns, kind, mark, sim.time)) return void waitsFor(turns, kind, sim.time);
    begins(turns, kind, mark);
  }
  holdMark(ship, kind, sim.time);
  const most = byRank(walls ? RIOT.most : ELITES.many, sim), size = Math.min(room, walls ? rng.int(RIOT.least, most) : most);
  if (walls) callLine(line, mark, size, sim.curve ?? 1, rng);
  else callElites(elites, mark, size);
  Object.assign(waves, { kind: walls ? 'elites' : 'line', wait: WAVES.every, last: walls ? line : elites });
  told(ai, walls ? 'riot' : 'elites', doorOf(ship, _door), mark, { many: size });
}
