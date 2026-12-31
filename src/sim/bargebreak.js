// One of the prison barge's two cell blocks breaks off her in her last stage (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4):
// which is drawn each time. Fire runs along its seam, it goes, with all that stood on it, rolling away from her, and comes apart from bow to
// stern; what is left of it swirls round her from then on (bargestorm.js). bargefight.js steps this.
import { Quaternion, Vector3 } from 'three';
import { DRUMS, LOST_AT, UNIT, blockSolid, lostPlan } from '../gen/warships/bargelayout.js';
import { hullOf, stageOf } from './boss.js';

/**
 * From stage `from`. Its seam burns `tears` seconds; loose, it goes off to its side, up to `speed`, rolling at `spin`, and `parts` seconds later has come apart, its last `bursts` blasts running along it over `runs`.
 * Whoever it goes into as it does is thrown clear at `shoves` and takes `harm` before the sector's scale, once.
 */
export const BREAKS = Object.freeze({ from: 4, tears: 2.2, seams: 0.28, parts: 2.6, speed: 8.6 * UNIT, spin: 0.34, runs: 0.9, bursts: 7, shoves: 110, harm: 20 });
const HALF = Object.freeze([12, 11, 60].map((v) => v * UNIT)), _q = new Quaternion(), _p = new Vector3(), _off = new Vector3(), ALONG = new Vector3(0, 0, 1);

/** `side` 1 her right or -1 her left, once it is drawn; `mode` whole, tears, loose, gone; `t` seconds into it; `next`, its next blast; loose: `since` when, `pos`, `turn` and `vel` of her as it went, `hit`, whom it has met. */
export const createBlock = () => ({ side: 0, mode: 'whole', t: 0, next: 0, since: 0, pos: new Vector3(), turn: new Quaternion(), vel: new Vector3(), hit: new Set() });

/** Whether the block of side `s` still works: none of what is on it fires from when its seam burns. */
export const blockStands = ({ block }, s) => block.mode === 'whole' || block.side !== s;

/** Where the loose block's middle is, `t` seconds after it went, into `out`, and how it is turned, into `q`. */
export function blockPose({ side, pos, turn, vel }, t, out, q) {
  const gone = BREAKS.speed * (t - 0.7 * (1 - Math.exp(-t / 0.7))); // it gathers way
  q.copy(turn).multiply(_q.setFromAxisAngle(ALONG, -side * BREAKS.spin * Math.max(0, t - 0.35 * (1 - Math.exp(-t / 0.35)))));
  return out.set(side * (LOST_AT[0] * UNIT + gone), -0.12 * gone, LOST_AT[2] * UNIT).applyQuaternion(turn).add(pos).addScaledVector(vel, t);
}

/** Her block a step on. `io`: bargefight.js stepBarge's, with `lose(part)`, one gone with no wreck of its own, and `blast(pos, size)`, a burst that hurts nobody. */
export function stepBlock(ship, sim, dt, io, { told }) {
  const { ai } = ship, { block } = ai, B = BREAKS;
  if (block.mode === 'gone' || stageOf(ship) < B.from) return;
  if (block.mode === 'whole') {
    const { broadside, line, elites } = ai;
    block.side ||= io.rng.next() < 0.5 ? 1 : -1;
    if ((broadside.mode !== 'rest' && broadside.side === block.side) || [line, elites].some((w) => w.mode === 'opens' || w.mode === 'comes')) return; // not in the middle of what it is firing, nor with anybody on the way out beside it
    Object.assign(block, { mode: 'tears', t: 0, next: 0 });
    told(ai, 'tears', io.point(ship, seam(block, 0.5)), sim.player, { side: block.side });
  }
  block.t += dt;
  if (block.mode === 'tears') {
    if (block.t >= block.next * B.seams) io.blast(io.point(ship, seam(block, ((block.next++ * 5) % 8) / 7)), 2 * UNIT);
    if (block.t < B.tears) return;
    const { position, quaternion, velocity } = ship.flight;
    block.pos.copy(position);
    block.turn.copy(quaternion);
    block.vel.copy(velocity);
    Object.assign(block, { mode: 'loose', t: 0, next: 0, since: sim.time });
    ship.plan = lostPlan(ship.plan, block.side);
    ship.hull = hullOf(ship.plan);
    DRUMS.forEach((d, i) => { if (blockSolid(d.at.map((v) => v * UNIT), block.side) && ship.parts[i].alive) io.lose(ship.parts[i]); });
    told(ai, 'tornOff', io.point(ship, seam(block, 0.5)), sim.player, { side: block.side });
    return;
  }
  blockPose(block, block.t, _p, _turn);
  meets(ship, block, io);
  lastBursts(block, sim.time, io.blast);
  if (block.t < B.parts) return;
  Object.assign(block, { mode: 'gone', t: 0 });
}
const _turn = new Quaternion();
/** The loose block's last blasts due by `time`, bow to stern along it, each given to `blast(pos, size)`: also once she is dead, for it flies on without her (world.js stepWrecks). */
export function lastBursts(block, time, blast) {
  const { parts, runs, bursts } = BREAKS, t = time - block.since;
  if (block.mode !== 'loose') return;
  blockPose(block, t, _p, _turn);
  while (block.next < bursts && t >= parts - runs + (block.next * runs) / bursts) blast(_off.set(0, 0, HALF[2] * (2 * (block.next++ / (bursts - 1)) - 1)).applyQuaternion(_turn).add(_p).clone(), 3.7 * UNIT);
}
/** A point `u` of the way along its seam, bow to stern, in her own frame. */
const seam = ({ side }, u) => new Vector3(side * 16.5, 2, -40 + 84 * u).multiplyScalar(UNIT);

/** Whoever the loose block goes into. */
function meets(ship, block, io) {
  io.each((s) => {
    if (block.hit.has(s.id)) return;
    _off.copy(s.flight.position).sub(_p).applyQuaternion(_q.copy(_turn).invert());
    const r = io.radius(s);
    if (Math.abs(_off.x) > HALF[0] + r || Math.abs(_off.y) > HALF[1] + r || Math.abs(_off.z) > HALF[2] + r) return;
    block.hit.add(s.id);
    const way = new Vector3(block.side, 0, 0).applyQuaternion(block.turn);
    io.shove(s, way.clone().multiplyScalar(BREAKS.shoves));
    io.damage(s, BREAKS.harm, s.flight.position.clone(), way.negate(), ship);
  });
}
