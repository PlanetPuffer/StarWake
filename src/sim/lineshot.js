// A line shot (the four bosses' design §1): a thin line from a muzzle that follows you (`follow` seconds), holds still
// (`hold`), then a straight shot down it, half-width `width`: at once, or burning `burn` seconds. It stops at the first
// rock, hulk, prop, body or ground on it, hurts each ship once (or, by its spec, `again` every so many seconds it is in it), and from the hold on is frozen in the world. The
// world holds the pool (`sim.lines`) and says what stops it and whom it hurts; render/lines.js draws it.
import { Vector3 } from 'three';
import { segmentSphereHit } from './collision.js';

export const MAX_LINES = 32;
/** The seconds a shot that does not burn is still drawn, fired. */
export const FLASH = 0.2;
const OVER = 1e-9; // a phase's clock this near nothing is run out

/**
 * A shot of `spec` ({ follow, hold, burn, width, damage, reach }) from `ship`, into `lines`; null if they are full.
 * `muzzle(out)` is where it leaves from. Its way: `lead(t, out)`, where its mark will be in `t` seconds, followed until
 * the hold; or `dir`, a unit vector it keeps. `pins`: once it holds, it goes on through where it was laid from its muzzle as
 * that flies on, not from where that was (a ship that keeps pace with you leaves the other behind). `ok()`: false once it
 * can fire no longer, and it is over. `fires()`: told as it does, before anybody is struck. `hit(who)`: told of whoever it strikes and harms.
 * `ends`: it stops at the first ship on it, and harms nobody behind. `clearOf`: the ship whose own hull does not stop it (its muzzle may stand in that). `struck`: whom it has struck and when by its clock, one for two shots that hurt as one.
 */
export function addLine(lines, { ship, spec, muzzle, lead = null, dir = null, pins = false, ok = null, fires = null, hit = null, ends = false, clearOf = null, struck = new Map() }) {
  if (lines.length >= MAX_LINES) return null;
  const shot = { ship, spec, muzzle, lead, phase: 'follow', t: spec.follow, from: new Vector3(), to: new Vector3(), dir: new Vector3(0, 0, -1), struck, at: pins ? new Vector3() : null, ok, fires, hit, ends, clearOf };
  if (dir) shot.dir.copy(dir);
  aim(shot, 0);
  shot.to.copy(shot.from).addScaledVector(shot.dir, spec.reach);
  lines.push(shot);
  return shot;
}

/** Its muzzle where it now is, and its way turned onto its mark, `dt` into this step's following. */
function aim(shot, dt) {
  shot.muzzle(shot.from);
  if (!shot.lead) return;
  shot.lead(Math.max(0, shot.t - dt) + shot.spec.hold, shot.dir);
  shot.at?.copy(shot.dir);
  shot.dir.sub(shot.from);
  if (shot.dir.lengthSq() < OVER) shot.dir.set(0, 0, -1);
  else shot.dir.normalize();
}

/**
 * Every shot in `lines` through `dt`; one run out, or whose ship is gone, is taken out. `io`: `stop(from, to, out, clearOf)` (truthy,
 * with where into `out`, if something but `clearOf` stops a line), `player`, `wing()`, `may(ship)` (may it, of those two, be hurt), `others(ship, each)` (whom else that ship's lines meet; none without it), `at(ship)`,
 * `radius(ship)` and `hurt(ship, damage, point, from direction, source)`, true if that did it any harm.
 */
export function stepLines(lines, dt, io) {
  let n = 0;
  for (const shot of lines) {
    if (step(shot, dt, io)) lines[n++] = shot;
  }
  lines.length = n;
}

/** Of `ship`'s shots in `lines` those still to be fired (or `one` of them) are called off. */
export function dropLines(lines, ship, one = null) {
  let n = 0;
  for (const shot of lines) if (shot.ship !== ship || shot.phase === 'burn' || (one && shot !== one)) lines[n++] = shot;
  lines.length = n;
}

const _end = new Vector3(), _hit = new Vector3();

function step(shot, dt, io) {
  const { spec, ship } = shot;
  if (!ship.alive || (shot.ok && !shot.ok())) return false;
  let fired = false;
  if (shot.phase === 'follow') aim(shot, dt);
  else if (shot.at) shot.dir.copy(shot.at).sub(shot.muzzle(shot.from)).normalize();
  shot.t -= dt;
  if (shot.phase === 'follow' && shot.t <= OVER) { shot.phase = 'hold'; shot.t += spec.hold; }
  if (shot.phase === 'hold' && shot.t <= OVER) { shot.phase = 'burn'; shot.t += Math.max(spec.burn, FLASH); fired = true; }
  if (shot.phase === 'burn' && !fired && shot.t <= OVER) return false;
  shot.to.copy(shot.from).addScaledVector(shot.dir, spec.reach);
  if (io.stop(shot.from, shot.to, _end, shot.clearOf)) shot.to.copy(_end);
  if (fired) shot.fires?.();
  if (shot.phase !== 'burn' || !(fired || spec.burn > 0) || spec.damage === 0) return true;
  _first.who = null;
  const meets = shot.ends ? nearer : strike;
  if (io.may(io.player)) meets(shot, io.player, io);
  for (const w of io.wing()) if (io.may(w)) meets(shot, w, io);
  io.others?.(ship, (e) => meets(shot, e, io));
  if (_first.who) {
    const { who } = _first;
    strike(shot, who, io);
    shot.to.lerpVectors(shot.from, shot.to, _first.t);
  }
  return true;
}

const _first = { who: null, t: 0 };
/** Keeps in `_first` the ship nearest along `shot`, and how far along it is. */
function nearer(shot, who, io) {
  const t = segmentSphereHit(shot.from, shot.to, io.at(who), io.radius(who) + shot.spec.width);
  if (t === null || (_first.who && t >= _first.t)) return;
  _first.who = who;
  _first.t = t;
}

function strike(shot, who, io) {
  const was = shot.struck.get(who.id);
  if (was !== undefined && !(was - shot.t > (shot.spec.again ?? Infinity) - OVER)) return;
  const t = segmentSphereHit(shot.from, shot.to, io.at(who), io.radius(who) + shot.spec.width);
  if (t === null) return;
  shot.struck.set(who.id, shot.t);
  const landed = io.hurt(who, shot.spec.damage, _hit.copy(shot.from).lerp(shot.to, t).clone(), shot.dir.clone().negate(), shot.ship);
  if (landed) shot.hit?.(who);
}
