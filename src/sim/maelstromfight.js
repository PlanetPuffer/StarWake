// The Maelstrom's fight (docs/superpowers/specs/2026-12-24-four-bosses-design.md §4). It holds its ground with its bow on
// you and breathes: shut, its turrets firing and its black orbs circling the arms, some flung at you; then it draws the
// orbs into its ball, swings its arms open and fires two volleys of straight beams, each laid as still violet lines
// first, with a clear second between; then the arms shut and the orbs come back out. How many beams is drawn afresh for
// every volley from the table of its stage. What any ship flies by is ai.js's, which hands it in (its HELM): that file
// imports this one. The world calls `stepMaelstrom`, which a stun holds.
import { Vector3 } from 'three';
import { FIRES_AT, armSolids, clampMount } from '../gen/warships/maelstrom.js';
import { phaseOf, stageOf } from './boss.js';
import { holdMark, markFor, mateOf, showsTill, spend } from './bossquarry.js';
import { pickFling, refillDebris } from './debris.js';
import { addLine } from './lineshot.js';
import { solidBounds, solidSpread } from './solids.js';

const DEG = Math.PI / 180;
/** The black ball, in its ship's frame: where every beam leaves from. */
export const BALL_AT = Object.freeze([0, 0, -59.4]);
/**
 * The times of a breath, seconds, beside its phase's `closed`: the orbs are drawn in over `draw` of the last `drawn`
 * seconds shut; the arms swing open over `open` and shut over `close`; `clear` is the time between the volleys, from
 * when the last beam is wholly gone. `flings`: when in its shut time the orbs that come at you start to glow.
 */
export const BREATH = Object.freeze({ drawn: 1.5, draw: 1.2, open: 1, clear: 1, close: 1, flings: Object.freeze([0.2, 2.2]), again: 5 });
/** A beam: a line shot (lineshot.js), still from the start, drawn as dark energy (render/darkbeams.js). */
export const BEAM = Object.freeze({ follow: 0, hold: 1.4, burn: 0.8, width: 3.5, damage: 40, reach: 1500, dark: true });
/** How many beams a volley has, by stage: each a count and its chance. */
export const COUNTS = Object.freeze([
  [[3, 0.7], [4, 0.15], [5, 0.1], [6, 0.05]],
  [[6, 0.6], [7, 0.15], [8, 0.12], [9, 0.13]],
  [[12, 0.6], [13, 0.2], [14, 0.12], [15, 0.08]],
]);
/**
 * The beams aimed at you, by stage: one on your lead point, the rest on a ring `ring` round it at these angles from
 * opposite the door (the door is what is left of the ring, `door` to either side of its middle).
 */
export const AIMED = Object.freeze({ ring: 45, door: 55 * DEG, angles: Object.freeze([[62, -62], [0, 62, -62, 125, -125], [0, 62, -62, 125, -125]].map((a) => Object.freeze(a.map((d) => d * DEG)))) });
/**
 * The rest are wild: they cross your plane `cross` from your lead point, within `cone` of its bow, never within `keep` of
 * the door's middle, nor within `path` of your way to it. Up to `onMate` of them are laid on a squadmate, `apart`.
 */
export const WILD = Object.freeze({ cross: Object.freeze([70, 220]), cone: 60 * DEG, keep: 75 * DEG, path: 25, onMate: 3, apart: 12 });
/** Your lead: where you will be this long on. */
export const LEAD = 1.6;
/** A volley is laid no nearer the ball than this: nearer, its ring would stand out past where its arms are. */
export const LEAST = 100;
/** No beam leaves farther than this off its bow (its swung arms stand clear of that), and its arms open only with you within `open`. */
export const BOW = Object.freeze({ beam: 70 * DEG, open: 60 * DEG });
/**
 * Its black orbs (held pieces, see debris.js): circling its long axis among the prongs, about `at`, drawn into `into`.
 * Flung ones glow `tell` and fly straight, leaving `apart` from one another.
 */
export const ORBS = Object.freeze({
  count: 9, size: Object.freeze([4, 6]), orbit: Object.freeze([45, 70]), along: 30, at: Object.freeze([0, 0, -55]), into: BALL_AT,
  tilt: 0.3, turn: 0.5, hp: 40, tell: 0.8, speed: 140, reach: 1200, damage: 22, life: 9, apart: 0.25,
});
/** A clamp takes this much of a hit while its arm is shut over the ball, all of it once it is open. */
export const SHUT_TAKES = 0.5;

/** Its mind as it arrives. */
export const createMaelstrom = () => ({
  mode: 'closed', t: 0, waited: 0, flung: 0, drawing: false, silent: false, volley: 0, lit: false, called: false,
  door: null, arms: [0, 0, 0], posed: false, clamps: null, seen: null, turn: new Vector3(),
});

const _v = new Vector3(), _way = new Vector3();

/**
 * It holds station with its bow on you, coming about upright; while you are beyond its phase's range it drifts after
 * you. From a volley's first line to the last beam of the second it holds its heading, so that no arm crosses a beam.
 */
export function maelstrom(ship, sim, dt, helm) {
  const ai = ship.ai, f = ship.flight, params = helm.ROLE_STATS.maelstrom.flight, t = helm.target(sim);
  helm.readTurn(ai, t, dt);
  const still = ai.mode === 'volley' || ai.mode === 'clear';
  _way.copy(t.position).sub(f.position);
  const far = _way.length() > phaseOf(ship).range;
  const throttle = helm.throttleFor(f, params, far && !still ? params.maxSpeed : 0);
  if (still || _way.lengthSq() < 1) return { ...helm.HOLD, throttle };
  return { ...helm.HOLD, ...helm.uprightHelm(ship, sim, _way.normalize(), params, 0), throttle };
}

const _ball = new Vector3(), _bow = new Vector3();
/** Where its ball is, into `out`. */
export const ballOf = (ship, out) => out.fromArray(BALL_AT).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
const bowOf = (ship, out) => out.set(0, 0, -1).applyQuaternion(ship.flight.quaternion);
/** Whether `pos` is near enough ahead of it for its arms to open. */
const ahead = (ship, pos) => _v.copy(pos).sub(ballOf(ship, _ball)).angleTo(bowOf(ship, _bow)) <= BOW.open;

/**
 * Its breath a step on. `io`: `sim`, `rng`, `target()` (you, as it sees you), `seen(ship)`, `ahead(p, turn, t, out)`
 * (ai.js curveAhead) and `emit(event)`.
 */
export function stepMaelstrom(ship, dt, io) {
  const ai = ship.ai, { sim } = io;
  const tell = (what, more) => io.emit({ type: 'maelstrom', id: ship.id, what, pos: ballOf(ship, new Vector3()), ...more });
  ai.t += dt;
  if (ai.mode === 'closed') shut(ship, dt, io, tell);
  else if (ai.mode === 'open') {
    if (ai.t >= BREATH.open) volley(ship, io, tell, 1);
  } else if (ai.mode === 'volley') {
    const mine = sim.lines.filter((l) => l.ship === ship);
    if (!ai.lit && mine.some((l) => l.phase === 'burn')) {
      ai.lit = true;
      tell('beams');
    }
    if (mine.length === 0) {
      to(ai, ai.volley === 1 ? 'clear' : 'close');
      if (ai.mode === 'close') {
        if (ship.debris) refillDebris(sim.debris, ship.debris);
        tell('close');
      }
    }
  } else if (ai.mode === 'clear') {
    if (ai.t >= BREATH.clear) volley(ship, io, tell, 2);
  } else {
    if (ship.debris) ship.debris.draw = Math.max(0, 1 - ai.t / BREATH.close);
    if (ai.t >= BREATH.close) {
      to(ai, 'closed');
      Object.assign(ai, { flung: 0, waited: 0, drawing: false, silent: false });
    }
  }
  stepArms(ship, dt);
}

const to = (ai, mode) => Object.assign(ai, { mode, t: 0 });

/** Shut: it flings its orbs, then draws them in and opens, but only with you ahead of it; until then it waits, flinging. */
function shut(ship, dt, io, tell) {
  const ai = ship.ai, { sim } = io, closed = phaseOf(ship).closed, drawAt = closed - BREATH.drawn;
  if (!ai.drawing) {
    if (ai.flung < BREATH.flings.length && ai.t >= BREATH.flings[ai.flung]) {
      ai.flung++;
      fling(ship, io);
    }
    if (ai.t < drawAt) return;
    if (!ahead(ship, io.target().position)) { // not yet come round: the clock waits, its orbs still coming
      ai.t = drawAt;
      ai.waited += dt;
      if (ai.waited >= BREATH.again) {
        ai.waited = 0;
        if (ship.debris) refillDebris(sim.debris, ship.debris); // no breath will bring them back while you keep behind it
        fling(ship, io);
      }
      return;
    }
    ai.drawing = true;
    tell('draw', !ai.called && { first: true });
    ai.called = true;
  }
  if (ship.debris) ship.debris.draw = Math.min(1, (ai.t - drawAt) / BREATH.draw);
  if (ai.t < closed) return;
  to(ai, 'open');
  ai.silent = true;
  tell('open');
}

/**
 * A string of its orbs is flung at one mark (you, or a wingman: see bossquarry.js), each starting to glow `apart` after
 * the last. One that goes for a wingman with you in reach is on top of yours.
 */
function fling(ship, io) {
  const { sim } = io, hold = ship.debris;
  if (!hold) return;
  const may = (f) => f.position.distanceTo(ship.flight.position) <= ORBS.reach;
  const mark = markFor(ship, sim, 'fling', { seen: io.seen(ship), may });
  if (!mark) return;
  holdMark(ship, 'fling', sim.time);
  const mate = mateOf(ship, 'fling');
  const string = (who) => {
    let n = 0;
    for (; n < phaseOf(ship).orbs; n++) {
      const piece = pickFling(sim.debris, hold, (who ?? sim.player).flight.position, who);
      if (!piece) break;
      piece.tell += n * ORBS.apart;
    }
    return n;
  };
  const n = string(mate);
  if (mate && sim.player.alive && io.seen(ship) && may(sim.player.flight)) string(null);
  if (n > 0) showsTill(ship, 'fling', sim.time + ORBS.tell + (n - 1) * ORBS.apart);
  spend(ship, 'fling');
}

/** A count drawn from the stage's row of the table. */
export function drawCount(stage, rng) {
  let left = rng.next();
  for (const [count, chance] of COUNTS[stage - 1]) {
    left -= chance;
    if (left < 0) return count;
  }
  return COUNTS[stage - 1].at(-1)[0];
}

const _lead = new Vector3(), _mate = new Vector3();

/** A volley is drawn and laid: its lines stand still until they are beams. */
function volley(ship, io, tell, nth) {
  const ai = ship.ai, { sim, rng } = io, p = io.target();
  const stage = stageOf(ship), count = drawCount(stage, rng), aimed = 1 + AIMED.angles[stage - 1].length;
  const ball = ballOf(ship, new Vector3()), bow = bowOf(ship, new Vector3());
  let mate = null;
  if (count > aimed) {
    const near = (f) => f.position.distanceTo(ball) <= BEAM.reach && _v.copy(f.position).sub(ball).angleTo(bow) <= WILD.cone;
    if (markFor(ship, sim, 'wild', { seen: io.seen(ship), may: near })) {
      holdMark(ship, 'wild', sim.time);
      mate = mateOf(ship, 'wild');
      showsTill(ship, 'wild', sim.time + BEAM.hold + BEAM.burn);
      spend(ship, 'wild');
    }
  }
  const laid = layVolley({
    ball, bow, lead: io.ahead(p, ai.turn, LEAD, _lead), from: p.position, count, stage, rng, door: ai.door,
    mate: mate && io.ahead(mate.flight, sim.zero, LEAD, _mate),
  });
  ai.door = laid.door;
  const struck = new Set(); // at most one hit a volley
  for (const { dir } of laid.beams) {
    const line = addLine(sim.lines, { ship, spec: BEAM, muzzle: (out) => ballOf(ship, out), dir });
    if (line) line.struck = struck;
  }
  to(ai, 'volley');
  ai.volley = nth;
  ai.lit = false;
  const onMate = laid.beams.some((b) => b.mate);
  tell('volley', { count: laid.beams.length, wild: laid.beams.filter((b) => b.wild).length, ...(onMate && { mate: mate.id }) });
}

/** The angle between two angles, 0 to π. */
const apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

const _d1 = new Vector3(), _d2 = new Vector3(), _r = new Vector3(), _on = new Vector3();
/** How near the line from `origin` along unit `dir` comes to the segment a → b. */
export function lineNear(origin, dir, a, b) {
  _d1.copy(b).sub(a);
  _r.copy(a).sub(origin);
  const length = _d1.lengthSq(), along = _d1.dot(dir), c = _d1.dot(_r), f = dir.dot(_r), denom = length - along * along;
  const s = denom > 1e-9 ? Math.min(1, Math.max(0, (along * f - c) / denom)) : 0;
  _on.copy(a).addScaledVector(_d1, s);
  _d2.copy(_on).sub(origin);
  return _d2.addScaledVector(dir, -_d2.dot(dir)).length();
}

const _axis = new Vector3(), _to = new Vector3(), _u = new Vector3(), _w = new Vector3(), _line = new Vector3(), _exit = new Vector3();

/**
 * The beams of a volley, from `ball`, round `lead` (where you will be), as seen `from` where you are: `{ door, beams }`,
 * each beam `{ dir, wild, mate }`. `bow` is its nose's way, `count` how many, `door` the last volley's (the angle of its
 * middle round the lead, or null), `mate` where a squadmate the wild ones are for will be, or null.
 */
export function layVolley({ ball, bow, lead, from, count, stage, rng, door: last = null, mate = null }) {
  // The door moves at least a quarter turn from the last, so it is never the same way out twice.
  const door = last === null ? rng.range(0, 2 * Math.PI) : (last + rng.range(Math.PI / 2, (3 * Math.PI) / 2)) % (2 * Math.PI);
  // The whole pattern is kept ahead of the bow: a lead too far off it is drawn in, its distance kept.
  _line.copy(lead).sub(ball);
  if (_line.lengthSq() < 1e-6) _line.copy(bow);
  const d = Math.max(LEAST, _line.length());
  _line.setLength(d);
  const off = _line.angleTo(bow), most = Math.max(0, Math.min(WILD.cone, BOW.beam - Math.atan2(AIMED.ring, d)));
  if (off > most) {
    _axis.crossVectors(bow, _line).normalize();
    _line.copy(bow).multiplyScalar(d).applyAxisAngle(_axis, most);
  }
  const centre = new Vector3().copy(ball).add(_line);
  _line.normalize();
  _u.set(0, 1, 0).cross(_line);
  if (_u.lengthSq() < 1e-6) _u.set(1, 0, 0).addScaledVector(_line, -_line.x);
  _u.normalize();
  _w.crossVectors(_line, _u);
  const round = (angle, r, out) => out.copy(centre).addScaledVector(_u, r * Math.cos(angle)).addScaledVector(_w, r * Math.sin(angle));
  const way = (point) => point.clone().sub(ball).normalize();
  const beams = [{ dir: way(centre), wild: false, mate: false }];
  for (const a of AIMED.angles[stage - 1]) beams.push({ dir: way(round(door + Math.PI + a, AIMED.ring, _to)), wild: false, mate: false });
  const exit = round(door, AIMED.ring, _exit);
  const clear = (dir) => lineNear(ball, dir, from, exit) >= WILD.path;
  if (mate) {
    for (const across of [0, WILD.apart, -WILD.apart].slice(0, Math.min(WILD.onMate, count - beams.length))) {
      const dir = way(_to.copy(mate).addScaledVector(_u, across));
      if (dir.angleTo(bow) > BOW.beam || !clear(dir)) continue;
      const k = dir.dot(_line);
      if (k > 0) { // where it crosses your plane: not through the door
        _to.copy(dir).multiplyScalar(centre.distanceTo(ball) / k).add(ball).sub(centre);
        if (_to.length() <= WILD.cross[1] && apart(Math.atan2(_to.dot(_w), _to.dot(_u)), door) <= WILD.keep) continue;
      }
      beams.push({ dir, wild: true, mate: true });
    }
  }
  const [near, far] = WILD.cross;
  const wild = (angle, r, open = clear) => {
    if (apart(angle, door) <= WILD.keep) return null;
    const dir = way(round(angle, r, _to));
    return dir.angleTo(bow) <= WILD.cone && open(dir) ? dir : null;
  };
  while (beams.length < count) {
    let dir = null;
    for (let tries = 0; tries < 60 && !dir; tries++) dir = wild(rng.range(0, 2 * Math.PI), rng.range(near, far));
    for (let k = 0; k < 360 && !dir; k++) dir = wild(k * DEG, near); // nearly none of the sky fits: the first that does
    // With you right by the ball every beam passes near your way out: the count holds, and the door's wedge stays shut to them.
    for (let k = 0; k < 360 && !dir; k++) dir = wild(rng.range(0, 2 * Math.PI), near, () => true);
    if (!dir) break;
    beams.push({ dir, wild: true, mate: false });
  }
  return { door, beams };
}

const _up = new Vector3(0, 1, 0);

/**
 * Its arms a step on: shut while it is, swung out to fire from its opening to its last beam, and hanging loose for good
 * once their clamp is broken. No arm moves while a volley is up. What is drawn moves in the sim with them: their solids
 * and their clamps.
 */
function stepArms(ship, dt) {
  const ai = ship.ai;
  ai.clamps ??= [0, 1, 2].map((i) => {
    const n = clampMount(i, 0).normal;
    const part = (ship.parts ?? []).find((p) => p.role === 'clamp' && p.mount.normal.dot(n) > 0.99) ?? null;
    if (part) part.mount.arm = i;
    return part;
  });
  if (ai.mode === 'volley') return;
  const fires = ai.mode === 'open' || ai.mode === 'clear';
  let moved = !ai.posed;
  for (let i = 0; i < 3; i++) {
    const loose = !ai.clamps[i]?.alive, want = loose ? 1 : fires ? FIRES_AT : 0;
    const most = (FIRES_AT / (want < ai.arms[i] ? BREATH.close : BREATH.open)) * dt, step = Math.max(-most, Math.min(most, want - ai.arms[i]));
    if (step === 0 && ai.posed) continue;
    ai.arms[i] += step;
    poseArm(ship, i);
    moved = true;
  }
  if (!moved) return;
  ai.posed = true;
  const h = ship.hull;
  h.min.setScalar(Infinity);
  h.max.setScalar(-Infinity);
  for (const s of h.solids) solidBounds(s, h.min, h.max);
  h.spread = Math.max(...h.solids.map(solidSpread));
  h.reach = Math.max(...h.solids.map((s) => s.center.length() + s.extent));
  h.clusters = null;
}

/** Arm `i`'s solids, and its clamp's mount, where the arm has swung to. */
function poseArm(ship, i) {
  const open = ship.ai.arms[i], solids = armSolids(i, open), first = ship.plan.boxes.length + i * solids.length;
  solids.forEach(({ center, turn }, k) => {
    const s = ship.hull.solids[first + k];
    s.center.fromArray(center);
    s.turn = turn;
    s.inv = turn.clone().invert();
  });
  const clamp = ship.ai.clamps[i];
  if (!clamp?.alive) return;
  const { pos, normal, turn } = clampMount(i, open);
  clamp.mount.offset.fromArray(pos);
  clamp.mount.normal.copy(normal);
  clamp.mount.rest.setFromUnitVectors(_up, clampMount(i, 0).normal).premultiply(turn);
}

/** The share of a hit clamp `part` takes: less while its arm is shut. */
export function clampTakes(part) {
  const open = part.mount.host.ai.arms[part.mount.arm] ?? 0;
  return SHUT_TAKES + (1 - SHUT_TAKES) * Math.min(1, open / FIRES_AT);
}
