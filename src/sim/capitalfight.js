// Two capital ships fighting (see docs/superpowers/specs/2026-11-26-fleet-battles-design.md, PR 2). A capital may
// carry a hull bar (`armHull`); without one, as outside a fleet battle, nothing hurts it. Two hostile armed capitals
// within BROADSIDE_RANGE turn slowly to bring a flank to bear and trade broadsides at one base rate: a few heavy shells
// a volley (see broadside.js), which are no projectiles (only what the other puts out round itself stops them, see capitalguard.js) and land only on its bar. At zero its core is
// exposed for CORE_WINDOW, and its finisher opens (see finisher.js): the player takes it, or else the guns that exposed
// it end it. Then it breaks up: blasts down its length, and its hull splits into sections along it (the wreck system's
// cut, by its solids), each solid as drawn, drifting apart and gone after a hulk's life. Pure but for the ships it is
// handed: the world steps it (stepCapitalFight).
import { Vector3 } from 'three';
import { forwardOf, rightOf } from './flight.js';
import { hullPoint } from './boss.js';
import { LANE_TIME, layBroadside, noteTurn, stepVolley } from './broadside.js';
import { mainGuns } from './mainguns.js';
import { arriving } from './hyperspace.js';
import { hostile } from './sides.js';
import { BREAKUP_TIME, planBlasts, splitCapital, stepSections } from './capitalbreak.js';

export { BREAKUP_BLASTS, BREAKUP_TIME } from './capitalbreak.js';

export const MAX_CAPITALS = 2;          // capitals in a sector at once
export const CAPITAL_HULL = 7000;       // a full hull bar…
export const BROADSIDE_EVERY = 6;       // …and a broadside every this many seconds…
export const BROADSIDE_DAMAGE = 100;    // …of this much, all its shells together: seven minutes from full, unaided
export const BROADSIDE_RANGE = 1500;    // its main guns' reach, centre to centre
export const HOLD_RANGE = 900;          // the range it turns to hold, broadside to broadside
export const APPROACH = Math.PI / 4;    // the most it turns off the beam to close (or open) the range
export const HOLD_PACE = 0.3;           // the share of its speed it slows to holding the range (see fightPace)
export const GUN_ARC = (50 * Math.PI) / 180; // its guns bear on a foe no further than this off its beam
export const GUN_FLOOR = 0.5;           // the least its guns' multiplier (guns.scale) brings them down to
export const CORE_WINDOW = 30;          // seconds its core lies exposed for the player to finish it, before its foe's guns do

const _toward = new Vector3();
const _f = new Vector3();
const _beam = new Vector3();

/** Arm `cap` with a hull bar, `share` (0–1) of a full one, and its main guns, loaded. */
export function armHull(cap, share = 1) {
  cap.hullBar = { hp: CAPITAL_HULL * share, max: CAPITAL_HULL };
  cap.guns = { reload: 0, scale: 1, volleys: 0, facing: null, turning: new Vector3() }; // scale: what the battle makes of its guns (see GUN_FLOOR); how it faced and turns, see broadside.js noteTurn
  cap.volley = null; // its broadside laid or in flight (see broadside.js)
  mainGuns(cap.plan); // their arcs read now, not as they first fire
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

/**
 * `cap` lays its next broadside at its foe LANE_TIME before its guns are loaded, if they bear on it then, or as soon after
 * as they do.
 */
function layGuns(cap, capitals) {
  if (cap.volley || cap.guns.reload > LANE_TIME + 1e-9) return;
  const foe = foeOf(cap, capitals);
  if (foe && bears(cap, foe)) cap.volley = layBroadside(cap, foe);
}

/**
 * `cap`'s broadside a step on (see broadside.js): fired, its guns load again; each shell that lands strikes its foe's bar,
 * if both still stand, and the one that brings it to zero exposes its core. Its lanes go dark, unfired, if either falls first.
 */
function stepShells(cap, dt, emit) {
  const v = cap.volley;
  if (!v) return;
  const { foe, fired } = v, bar = foe.hullBar;
  const off = v.last ? foe.finishedBy === 'player' : !fired && !(standing(cap) && standing(foe));
  const damage = v.last ? 0 : BROADSIDE_DAMAGE * Math.max(GUN_FLOOR, cap.guns.scale);
  cap.volley = stepVolley(cap, dt, { off, damage, emit, land(s) {
    if (v.last || !foe.alive || bar.hp <= 0 || cap.hullBar.hp <= 0) return; // a downed capital's shells land on nothing: the first to fall loses
    bar.hp = Math.max(0, bar.hp - s.damage);
    emit({ type: 'broadsideHit', id: foe.id, from: cap.id, pos: hullPoint(foe, s.local, new Vector3()), damage: s.damage });
    if (bar.hp > 0) return;
    foe.core = { left: CORE_WINDOW, foe: cap.id };
    emit({ type: 'coreExposed', id: foe.id, pos: coreOf(foe, new Vector3()) });
  } });
  if (v.fired && !fired) cap.guns.reload = BROADSIDE_EVERY;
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
    sections: sections.map((s) => ({ id: s.id, solids: s.solids, mid: s.mid, colors: s.colors, position: s.flight.position.clone(), quaternion: s.flight.quaternion.clone() })),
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
  // In turn for every capital, so none goes first: the guns load, the shells fly and land, the next are laid, the break-ups go on.
  for (const cap of capitals) {
    if (armed(cap)) noteTurn(cap, dt);
    if (standing(cap)) cap.guns.reload = Math.max(0, cap.guns.reload - dt);
  }
  for (const cap of capitals) if (armed(cap)) stepShells(cap, dt, emit);
  for (const cap of capitals) if (standing(cap)) layGuns(cap, capitals);
  for (let i = capitals.length - 1; i >= 0; i--) if (capitals[i].finishedBy && stepBreakup(capitals[i], dt, fight)) capitals.splice(i, 1);
  stepSections(wrecks, dt, emit, fight.bodies);
}
