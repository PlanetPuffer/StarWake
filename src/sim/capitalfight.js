// Two capital ships fighting (see docs/superpowers/specs/2026-11-26-fleet-battles-design.md, PR 2). A capital may
// carry a hull bar (`armHull`); without one, as outside a fleet battle, nothing hurts it. Two hostile armed capitals
// within BROADSIDE_RANGE turn slowly to bring a flank to bear and trade broadsides at one base rate: a few heavy shells
// a volley, which are no projectiles (nothing stops them) and land only on the other's bar. At zero its core is
// exposed for CORE_WINDOW, and its finisher opens (see finisher.js): the player takes it, or else the guns that exposed
// it end it. Then it breaks up: blasts down its length, and its hull splits into sections along it (the wreck system's
// cut, by its solids), each solid as drawn, drifting apart and gone after a hulk's life. Pure but for the ships it is
// handed: the world steps it (stepCapitalFight).
import { Vector3 } from 'three';
import { forwardOf, rightOf } from './flight.js';
import { hullPoint, shipHit, toLocal } from './boss.js';
import { arriving } from './hyperspace.js';
import { hostile } from './sides.js';
import { BREAKUP_TIME, planBlasts, splitCapital, stepSections } from './capitalbreak.js';

export { BREAKUP_BLASTS, BREAKUP_TIME } from './capitalbreak.js';

export const MAX_CAPITALS = 2;          // capitals in a sector at once
export const CAPITAL_HULL = 7000;       // a full hull bar…
export const BROADSIDE_EVERY = 6;       // …and a broadside every this many seconds…
export const BROADSIDE_DAMAGE = 100;    // …of this much, all its shells together: seven minutes from full, unaided
export const BROADSIDE_GUNS = 4;        // shells a broadside, one from each main gun on the flank that bears
export const BROADSIDE_RANGE = 1500;    // its main guns' reach, centre to centre
export const HOLD_RANGE = 900;          // the range it turns to hold, broadside to broadside
export const APPROACH = Math.PI / 4;    // the most it turns off the beam to close (or open) the range
export const HOLD_PACE = 0.3;           // the share of its speed it slows to holding the range (see fightPace)
export const GUN_ARC = (50 * Math.PI) / 180; // its guns bear on a foe no further than this off its beam
export const GUN_FLOOR = 0.5;           // the least its guns' multiplier (guns.scale) brings them down to
export const SHELL_SPEED = 600;         // a shell's flight (u/s)
export const VOLLEY_STAGGER = 0.15;     // seconds between one gun's shell and the next's: a ripple down the flank
export const CORE_WINDOW = 30;          // seconds its core lies exposed for the player to finish it, before its foe's guns do

const _toward = new Vector3();
const _f = new Vector3();
const _beam = new Vector3();
const _r = new Vector3();
const _gun = new Vector3();
const _aim = new Vector3();

/** Arm `cap` with a hull bar, `share` (0–1) of a full one, and its main guns, loaded. */
export function armHull(cap, share = 1) {
  cap.hullBar = { hp: CAPITAL_HULL * share, max: CAPITAL_HULL };
  cap.guns = { reload: 0, scale: 1, volleys: 0 }; // scale: what the battle makes of its guns (see GUN_FLOOR)
  cap.shells = []; // in flight: { target, local (where it lands, in the target's frame), left (s), damage }
  cap.core = null; // once its bar is down: { left (s of CORE_WINDOW), foe (the id of the capital that exposed it) }
  cap.finishedBy = null; // once its finisher is done: 'player' or 'capital' (its foe's guns)
  cap.breakup = null;    // once finished: { t (s into it), blasts (see capitalbreak.js planBlasts), next (the next blast's index) }
  return cap;
}

/** Whether `cap` is armed (it has a hull bar) and has arrived. */
const armed = (cap) => cap.hullBar !== null && !arriving(cap);

/** Whether `cap` fights on: armed, its bar not yet down. */
const standing = (cap) => armed(cap) && cap.hullBar.hp > 0;

/** Whether capitals `a` and `b` are at war: both fighting on, of sides hostile to each other (see sides.js). */
const atWar = (a, b) => a !== b && standing(a) && standing(b) && hostile(a.side, b.side);

/** `cap`'s core in the world (its plan's `core`, in its own frame), into `out`. */
export const coreOf = (cap, out) => hullPoint(cap, out.fromArray(cap.plan.core), out);

/** The nearest capital of `capitals` hostile to `cap`, or null. */
function foeOf(cap, capitals) {
  let best = null, bestD = Infinity;
  for (const c of capitals) {
    if (!atWar(cap, c)) continue;
    const d = c.flight.position.distanceToSquared(cap.flight.position);
    if (d < bestD) { best = c; bestD = d; }
  }
  return best;
}

/** Whether `cap`'s guns bear on `foe`: in range, and no further than GUN_ARC off its beam. */
function bears(cap, foe) {
  _toward.copy(foe.flight.position).sub(cap.flight.position);
  const d = _toward.length();
  if (d > BROADSIDE_RANGE) return false;
  return Math.abs(forwardOf(cap.flight.quaternion, _f).dot(_toward.divideScalar(d))) <= Math.sin(GUN_ARC);
}

/**
 * The way `cap` turns to fight its foe among `capitals`, into `out` (a unit vector), or null with none: along its
 * beam to the foe nearest its heading, turned toward the foe by up to APPROACH while beyond HOLD_RANGE (most at
 * BROADSIDE_RANGE and past) and away from it inside, so the two close slowly and hold the range broadside to broadside.
 */
export function fightHeading(cap, capitals, out) {
  const foe = foeOf(cap, capitals);
  if (!foe) return null;
  _toward.copy(foe.flight.position).sub(cap.flight.position);
  const d = _toward.length();
  _toward.divideScalar(d);
  forwardOf(cap.flight.quaternion, _f);
  _beam.copy(_f).addScaledVector(_toward, -_f.dot(_toward));
  if (_beam.lengthSq() < 1e-9) rightOf(cap.flight.quaternion, _beam); // nose on: either beam
  _beam.normalize();
  const k = Math.max(-1, Math.min(1, (d - HOLD_RANGE) / (BROADSIDE_RANGE - HOLD_RANGE)));
  const a = k * APPROACH;
  return out.copy(_beam).multiplyScalar(Math.cos(a)).addScaledVector(_toward, Math.sin(a));
}

/**
 * The share of its speed `cap` makes fighting its foe among `capitals` (1 with none): HOLD_PACE at HOLD_RANGE, rising
 * to its full speed at BROADSIDE_RANGE and past (and as far inside), so two holding the range broadside to broadside
 * crawl on together rather than steam across the arena over a seven-minute fight.
 */
export function fightPace(cap, capitals) {
  const foe = foeOf(cap, capitals);
  if (!foe) return 1;
  const k = Math.min(1, Math.abs(foe.flight.position.distanceTo(cap.flight.position) - HOLD_RANGE) / (BROADSIDE_RANGE - HOLD_RANGE));
  return HOLD_PACE + (1 - HOLD_PACE) * k;
}

/** The flank of `cap` that faces `foe`: 1 starboard, -1 port. */
const flankTo = (cap, foe) => Math.sign(rightOf(cap.flight.quaternion, _r).dot(_toward.copy(foe.flight.position).sub(cap.flight.position))) || 1;

/**
 * The last shells of `cap`'s guns at its beaten foe `foe`: one at each of `marks` (`{ pos (in the foe's frame), at (s
 * from now it lands) }`), from its flank's guns in turn. Shots as volley's, for the view; what they do is the finisher's
 * (see finisher.js).
 */
export function finishingShots(cap, foe, marks) {
  const flank = flankTo(cap, foe);
  return marks.map(({ pos, at }, k) => {
    const [x, y, z] = cap.plan.guns[k % BROADSIDE_GUNS];
    const from = hullPoint(cap, _gun.set(flank * x, y, z), new Vector3()), to = hullPoint(foe, _aim.fromArray(pos), new Vector3());
    const travel = Math.min(at, from.distanceTo(to) / SHELL_SPEED);
    return { from, to, delay: at - travel, travel };
  });
}

/** `cap`'s guns a step on: loaded, they fire a broadside at their foe if their guns bear. */
function stepGuns(cap, capitals, dt, emit) {
  cap.guns.reload = Math.max(0, cap.guns.reload - dt);
  const foe = foeOf(cap, capitals);
  if (!foe || cap.guns.reload > 0 || !bears(cap, foe)) return;
  cap.guns.reload = BROADSIDE_EVERY;
  emit({ type: 'broadside', id: cap.id, target: foe.id, shots: volley(cap, foe) });
}

/**
 * A broadside from `cap` at `foe`: a shell from each main gun on the flank facing it (the plan's `guns`, starboard,
 * mirrored to port), each at the point of the foe's hull it first meets, aimed at a point on the foe's centreline
 * by its own guns' spots (shifted each volley): inside its hull, so the line from the gun always meets it. Its share
 * of the damage is scaled by its guns. Returns the shots, for the view: `{ from, to, delay, travel }` (seconds to its
 * firing and its flight).
 */
function volley(cap, foe) {
  const flank = flankTo(cap, foe);
  const shift = ((cap.guns.volleys++ % 3) - 1) * 30;
  const damage = (BROADSIDE_DAMAGE * Math.max(GUN_FLOOR, cap.guns.scale)) / BROADSIDE_GUNS;
  return cap.plan.guns.slice(0, BROADSIDE_GUNS).map(([x, y, z], k) => {
    const from = hullPoint(cap, _gun.set(flank * x, y, z), new Vector3());
    const [, ty, tz] = foe.plan.guns[k % foe.plan.guns.length];
    const to = hullPoint(foe, _aim.set(0, ty, tz + shift), new Vector3());
    to.lerp(from, 1 - shipHit(foe, from, to, 0, 1)); // where the line from the gun first meets its hull
    const delay = k * VOLLEY_STAGGER, travel = from.distanceTo(to) / SHELL_SPEED;
    cap.shells.push({ target: foe, local: toLocal(foe, to, new Vector3()), left: delay + travel, damage });
    return { from, to, delay, travel };
  });
}

/**
 * `cap`'s shells a step on: each that lands strikes its target's bar, if both still stand; the one that brings it to
 * zero exposes its core.
 */
function stepShells(cap, dt, emit) {
  for (let i = cap.shells.length - 1; i >= 0; i--) {
    const s = cap.shells[i];
    if ((s.left -= dt) > 1e-9) continue;
    cap.shells.splice(i, 1);
    const target = s.target, bar = target.hullBar;
    if (!target.alive || bar.hp <= 0 || cap.hullBar.hp <= 0) continue; // a downed capital's shells land on nothing: the first to fall loses
    bar.hp = Math.max(0, bar.hp - s.damage);
    emit({ type: 'broadsideHit', id: target.id, from: cap.id, pos: hullPoint(target, s.local, new Vector3()), damage: s.damage });
    if (bar.hp > 0) continue;
    target.core = { left: CORE_WINDOW, foe: cap.id };
    emit({ type: 'coreExposed', id: target.id, pos: coreOf(target, new Vector3()) });
  }
}

/**
 * A finished capital's break-up a step on (see capitalbreak.js): its blasts as they come due, from `rng` on its first
 * step, and at BREAKUP_TIME its split into sections, which join `wrecks`. True once it has split (it is gone).
 */
function stepBreakup(cap, dt, { wrecks, rng, emit, newId }) {
  const b = cap.breakup ??= { t: 0, blasts: planBlasts(cap, rng), next: 0 };
  b.t += dt;
  for (; b.next < b.blasts.length && b.blasts[b.next].at <= b.t + 1e-9; b.next++) {
    const { local, size } = b.blasts[b.next];
    emit({ type: 'capitalBlast', id: cap.id, pos: hullPoint(cap, local, new Vector3()), size });
  }
  if (b.t < BREAKUP_TIME - 1e-9) return false;
  const sections = splitCapital(cap, rng, newId);
  wrecks.push(...sections);
  cap.alive = false;
  emit({
    type: 'capitalBreak', id: cap.id,
    sections: sections.map((s) => ({ id: s.id, solids: s.solids, colors: s.colors, position: s.flight.position.clone(), quaternion: s.flight.quaternion.clone() })),
  });
  return true;
}

/**
 * The fight a step on, in `fight`: `{ capitals, wrecks (the sections of those broken up), rng (the break-ups'
 * stream), emit, newId, bodies (the sector's) }`. Each armed capital's shells land and its guns fire; a finished one (see
 * finisher.js) breaks up, and once split leaves `capitals`; the sections drift on, clear of the bodies (see
 * capitalbreak.js stepSections).
 */
export function stepCapitalFight(fight, dt) {
  const { capitals, wrecks, emit } = fight;
  // In turn for every capital, so none goes first: the shells land, the guns fire, the break-ups go on.
  for (const cap of capitals) if (armed(cap)) stepShells(cap, dt, emit);
  for (const cap of capitals) if (standing(cap)) stepGuns(cap, capitals, dt, emit);
  for (let i = capitals.length - 1; i >= 0; i--) if (capitals[i].finishedBy && stepBreakup(capitals[i], dt, fight)) capitals.splice(i, 1);
  stepSections(wrecks, dt, emit, fight.bodies);
}
