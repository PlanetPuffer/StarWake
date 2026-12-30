// The Bloom's three middle-sized flyers (docs/superpowers/specs/2026-12-29-bloom-attack-design.md, "The flyers"), in every
// sector it holds, in space and over planets. All three hover: they slide where they mean to (flight.js `drift`), whatever way
// they face, and turn slowly; so each can be got round.
//
// - The striker stands off, turns its nose onto where whoever it goes for will be, and shows its line along it, with a ring as wide as
//   its blast where it passes them; it holds the line for the last part, and fires. The shot goes off where it passes nearest to anybody it is a danger to.
// - The gunner's three twin guns fire in turn, each run begun before the last is done, with one short breath in a round. Each gun has
//   its arc (gen/shipplan.js): nothing covers its belly or its left side.
// - The shutter lies between its own side and whoever hurts it, its plates shut. What strikes them from ahead fills it: of a first gun's shot
//   little comes through, of a heavy weapon's most. Full, it goes for whoever filled it, still shut, until it is so near that the whole of its
//   throw lands on one who does not move, or its time is up; then it opens and throws it all back, and for as long as it is open its eye is bare. From behind it is always bare. Left alone, its own side loads it: a gunner breaks off to fire into it, a run at a time (else
//   another of theirs with a gun, a few shots), which never hurts it; with nobody of its side near, what it holds fades.
//
// Pure: each draws from the stream it is made with, and nothing here imports ai.js, which hands it a helm (see warden.js).
import { Vector3 } from 'three';
import { fairGame, harmer } from './bossquarry.js';
import { forwardOf, throttleFor, uprightTo } from './flight.js';
import { ON_AIM, pivotOf, pivotPoint, turnPivot } from './pivots.js';

/** They come in sectors the Bloom holds from these on. */
export const FLYERS_FROM = Object.freeze({ striker: 5, gunner: 5, shutter: 6 });
export const FLYER_ROLES = Object.freeze(Object.keys(FLYERS_FROM));

/**
 * The striker: it stands about `stand` off, begins its line within `sees` once its nose is within `near` radians of its aim, and shows it for
 * `line` s, held for the last `lock`; `rest` s to the next. The shot flies at `speed` for `life` s and goes off within `blast` of whoever
 * it passes, for `damage` at its middle. Every `mate`th shot is for one of your wing.
 */
export const STRIKER = Object.freeze({ stand: 250, sees: 420, near: 0.2, line: 1.5, lock: 0.4, rest: Object.freeze([4.5, 5.5]), first: Object.freeze([1.5, 3]), speed: 420, life: 1.6, blast: 12, damage: 26, mate: 4 });
/**
 * The gunner: it stands about `stand` off and fires within `reach`, its lamps lit for `lamps` before it begins on anybody. Its guns
 * take turns `turn` s apart, each a run of `run`; after `runs` of them it draws breath for `breath`.
 */
export const GUNNER = Object.freeze({ stand: 165, reach: 340, lamps: 0.7, turn: 0.6, run: 0.85, runs: 6, breath: 0.2 });
/**
 * The shutter. Shut, `lets` of a first gun's shot comes through its plates, and `letsHeavy` of a heavy weapon's; they cover what comes from within `covers` radians
 * of ahead. `full` of its hull in harm fills it, seen in `steps`; unfed for `calm` s, that fades over `fades`. Then it closes on whoever it is for, at its ordinary pace, till it is
 * `from` off (or `closes` s are up), and `runs` at them for so long at the most, at `pace`, told every `tells` s, `clears` off their hull at the nearest. It `opens`, throws `bolts` within `wide` radians, always as many and as heavy whatever filled it, stays
 * `bare` and `shuts`; its eye takes `eye` times a hit meanwhile. It lies `ahead` of one of its side within
 * `guards`, else stands `stand` off. Not shot at for `hungry` s, it is loaded by its own side within `feeds`: a gunner's `run` (s), `between` two of them, `fill` a bolt; or `sips`
 * shots of another's, `sip` s apart, `sipFill` each, if it lies within `sipCone` radians of their nose.
 */
export const SHUTTER = Object.freeze({
  lets: 0.25, letsHeavy: 0.8, covers: 1.25, full: 0.6, fades: 8, calm: 4, steps: 4, opens: 0.7, bare: 0.5, shuts: 0.5, eye: 2,
  from: 200, closes: 12, runs: 5, pace: 56, clears: 12, tells: 1.2, bolts: 24, wide: 0.1, damage: 2, speed: 230, life: 2.6, ahead: 26, stand: 130, guards: 450,
  hungry: 3, feeds: 280, run: 0.85, between: 1.6, fill: 0.025, sips: 4, sip: 0.25, sipFill: 0.08, sipDamage: 4, sipCone: 1.2,
});

const EASE = 0.8;       // each closes on where it would be at this share of what is left, a second
const RUSH = 1.3;       // …and a full shutter at this, on its run
const SWING = 11;       // none stands still: it goes this many seconds round the line to its quarry, there and back,
const SWAYS = 0.28;     // this far either side (radians)
const KEEPS = 16;       // over a planet it keeps this much off the ground, over its own radius,
const LOOKS = [0, 0.6, 1.4]; // where it is and will be so many seconds on
const CLIMB = 30;       // and goes up no faster than this for it
const HITS = 0.9;       // a ship is hit within this share of its radius (the world's HIT_SCALE)
const NEARS = 0.85;     // a full shutter makes for this share of the distance it throws from, so it is not for ever arriving
const LEAN = 0.25;      // it leans into a turn

const _to = new Vector3(), _way = new Vector3(), _want = new Vector3(), _push = new Vector3(), _rel = new Vector3(), _aim = new Vector3(), _from = new Vector3(), _nose = new Vector3(), _side = new Vector3();
const UP = new Vector3(0, 1, 0);

const mind = (rng, more) => ({ mode: 'rest', timer: 0, charge: 0, swing: rng.range(0, Math.PI * 2), side: rng.chance(0.5) ? 1 : -1, drift: new Vector3(), ...more });
export const createStriker = (rng) => mind(rng, { timer: rng.range(...STRIKER.first), aim: new Vector3(0, 0, -1), locked: false, reach: 0, shots: 0 });
export const createGunner = (rng) => mind(rng, { clock: 0, on: -1, feeds: null, left: 0 });
export const createShutter = (rng) => mind(rng, { mode: 'shut', load: 0, open: 0, born: null, struckAt: -Infinity, fedAt: -Infinity, step: 0, feeder: null, sips: 0, feedT: 0, guards: null, guardT: 0 });

/** `ship`'s controls sliding to `_to`, which moves at `velocity`, its nose turned to `_way` (of length 1): round what is in its way, and over the ground. */
function slide(ship, sim, helm, velocity, params, most = params.maxSpeed, ease = EASE) {
  const f = ship.flight, p = f.position, { ai } = ship;
  _want.copy(_to).sub(p).multiplyScalar(ease).add(velocity).clampLength(0, most);
  const speed = _want.length();
  if (speed > 1) _want.addScaledVector(helm.avoidance(ship, sim, _push), 1.5 * speed).clampLength(0, most);
  if (sim.terrain) {
    let under = -Infinity;
    for (const s of LOOKS) under = Math.max(under, sim.terrain.surfaceAt(p.x + f.velocity.x * s, p.z + f.velocity.z * s));
    const need = under + ship.radius + KEEPS - p.y;
    _want.y = need > 0 ? Math.max(_want.y, Math.min(CLIMB, need * 2)) : Math.max(_want.y, need); // (it comes down no faster than leaves it room)
    _want.y = Math.min(_want.y, sim.terrain.ceiling - ship.radius - p.y);
  }
  ai.drift.copy(_want);
  return { ...uprightTo(f.quaternion, _way, params, LEAN), drift: ai.drift, boost: false, fire: false, throttle: throttleFor(f, params, Math.max(params.maxSpeed * 0.35, f.velocity.length())) };
}

/** Into `_to`: `far` off `t`, on the side of it that `ship` is already on, swung slowly to and fro. */
function standOff(ship, t, far, dt) {
  const { ai } = ship;
  ai.swing += (dt * 2 * Math.PI) / SWING;
  _to.copy(ship.flight.position).sub(t.position);
  if (_to.lengthSq() < 1) _to.set(0, 0, 1);
  _to.y *= 0.8; // it settles toward their level, so it is not left hanging over them
  _to.setLength(far).applyAxisAngle(UP, ai.side * SWAYS * Math.sin(ai.swing)).add(t.position);
}

/** Into `_way`: from `ship` toward `at`, of length 1. */
function toward(ship, at) {
  _way.copy(at).sub(ship.flight.position);
  if (_way.lengthSq() < 1e-6) forwardOf(ship.flight.quaternion, _way);
  _way.normalize();
}
/** Into `_way`: toward where `t` will be when a shot at `speed` gets there (or where they are, if it never would). */
const leadOn = (ship, helm, t, speed) => toward(ship, helm.leadTarget(ship.flight.position, t.position, t.velocity, speed, _aim) ? _aim : t.position);

/** Whom of your wing a striker's shot is for: the nearest it could reach, or null. */
function mateMark(ship, sim) {
  let best = null, near = STRIKER.sees;
  if (!ship.friendly) for (const w of sim.wing) {
    if (!fairGame(w, sim)) continue;
    const d = w.flight.position.distanceTo(ship.flight.position);
    if (d < near) [best, near] = [w, d];
  }
  return best;
}

export function striker(ship, sim, dt, helm, t) {
  const { ai } = ship, params = helm.ROLE_STATS.striker.flight, nose = forwardOf(ship.flight.quaternion, _nose);
  if (ai.mode === 'line') {
    ai.timer -= dt;
    ai.charge = 1 - Math.max(0, ai.timer) / STRIKER.line;
    if (!ai.locked) { // its line is its nose, following them till it is held
      ai.aim.copy(nose);
      ai.locked = ai.timer <= STRIKER.lock;
    }
    if (ai.locked) _way.copy(ai.aim);
    else leadOn(ship, helm, t, STRIKER.speed);
    _to.copy(ship.flight.position); // it stops to fire
    const c = slide(ship, sim, helm, sim.zero, params);
    if (ai.timer > 0) return c;
    Object.assign(ai, { mode: 'rest', timer: helm.draws(ship, sim).range(...STRIKER.rest), charge: 0, locked: false, side: -ai.side, shots: ai.shots + 1 });
    return { ...c, act: 'strike' };
  }
  standOff(ship, t, STRIKER.stand, dt);
  leadOn(ship, helm, t, STRIKER.speed);
  const off = nose.angleTo(_way), c = slide(ship, sim, helm, t.velocity, params);
  ai.timer -= dt;
  if (ai.timer > 0 || ship.disarmed) return c;
  if (ai.shots % STRIKER.mate === STRIKER.mate - 1) {
    const mate = mateMark(ship, sim);
    if (mate && ai.quarry !== mate) {
      Object.assign(ai, { quarry: mate, quarryT: STRIKER.line + 2 });
      return c;
    }
  }
  if (!helm.visible(sim, ship) || t.position.distanceTo(ship.flight.position) > STRIKER.sees || off > STRIKER.near) return c;
  Object.assign(ai, { mode: 'line', timer: STRIKER.line, charge: 0, locked: false, quarryT: STRIKER.line + 0.1 }); // whom it is for stays so till it is fired
  ai.aim.copy(nose);
  return { ...c, act: 'strikeCue' };
}

/** A stun loses a striker its line. */
export function spoilLine(ai) { if (ai.mode === 'line') Object.assign(ai, { mode: 'rest', timer: STRIKER.rest[0] / 2, charge: 0, locked: false }); }

export function gunner(ship, sim, dt, helm, t) {
  standOff(ship, t, GUNNER.stand, dt);
  toward(ship, t.position);
  return slide(ship, sim, helm, t.velocity, helm.ROLE_STATS.gunner.flight);
}

/** Which gun's turn it is `clock` s into its fire, at a shot every `every` s: two shoot turn about while one run runs into the next; -1 as it draws breath. */
export function gunnerTurn(clock, every) {
  const s = clock % (GUNNER.turn * GUNNER.runs + GUNNER.breath), k = Math.floor(s / GUNNER.turn);
  if (k >= GUNNER.runs) return -1;
  const overlaps = k > 0 && s - k * GUNNER.turn < GUNNER.run - GUNNER.turn;
  return (overlaps && Math.floor(clock / every) % 2 ? k - 1 : k) % 3;
}

/** Its three guns, each laid on where `t` will be as far as its arc goes: whether one fires, and which. One whose turn it is but cannot bear gives it to the next that can. */
export function gunnerGuns(ship, sim, dt, helm, t) {
  const { ai } = ship;
  ai.on = -1;
  if (ai.feeds && !(ai.feeds.alive && ai.feeds.ai.mode === 'shut' && ai.left > 0)) ai.feeds = null;
  if (ai.feeds && !ship.disarmed) return feedingRun(ship, sim, dt, helm, ai.feeds.flight);
  if (ship.disarmed || !helm.visible(sim, ship) || t.position.distanceTo(ship.flight.position) > GUNNER.reach) { spoilFire(ai); return false; }
  if (ai.mode === 'rest') Object.assign(ai, { mode: 'lamps', timer: GUNNER.lamps, clock: 0 });
  const bears = layGuns(ship, sim, dt, helm, t);
  if (ai.mode === 'lamps') {
    ai.timer -= dt;
    ai.charge = 1 - Math.max(0, ai.timer) / GUNNER.lamps;
    if (ai.timer > 0) return false;
    ai.mode = 'fire';
  }
  ai.clock += dt;
  return shoots(ship, bears, gunnerTurn(ai.clock, helm.ROLE_STATS.gunner.fireInterval), helm.ROLE_STATS.gunner.fireInterval);
}

/** Lay each of gunner `ship`'s guns on where `t` will be, as far as its arc goes: the bits of those that bear. */
function layGuns(ship, sim, dt, helm, t) {
  const speed = helm.boltSpeed(ship, sim);
  _rel.copy(t.velocity).sub(ship.flight.velocity);
  let bears = 0;
  for (let k = 0; k < ship.pivots.length; k++) {
    const from = pivotPoint(ship, k, _from);
    if (!helm.leadTarget(from, t.position, _rel, speed, _aim)) _aim.copy(t.position);
    if (turnPivot(ship, k, _aim.sub(from).normalize(), dt) < ON_AIM && !ship.pivots[k].out) bears |= 1 << k;
  }
  return bears;
}
/** Whether one of its guns fires, in the `turn`th's turn (-1: none's), and which: `ai.on`. */
function shoots(ship, bears, turn, every) {
  const { ai } = ship;
  if (turn < 0) return false;
  for (let i = 0; i < 3 && ai.on < 0; i++) if (bears & (1 << ((turn + i) % 3))) ai.on = (turn + i) % 3;
  if (ai.on < 0) return false;
  let left = Math.floor(ai.clock / every / 2) % 2; // its two barrels turn about
  for (let g = 0; g < ship.plan.guns.length; g++) if (pivotOf(ship.plan, g) === ai.on && left-- === 0) ship.gunIndex = g;
  return true;
}

/** A run of a gunner's fire into the shutter it loads (`t`), its fire at anybody else broken off: whether one of its guns fires. */
function feedingRun(ship, sim, dt, helm, t) {
  const { ai } = ship, bears = layGuns(ship, sim, dt, helm, t), every = helm.ROLE_STATS.gunner.fireInterval;
  if (!bears) { ai.left -= dt / 4; return false; } // it gives up on one it cannot bring a gun to
  ai.left -= dt;
  ai.clock += dt;
  return shoots(ship, bears, gunnerTurn(ai.clock % GUNNER.turn, every), every);
}

/** A stun, or nobody to fire at, stops a gunner's fire: it must light its lamps again. */
export function spoilFire(ai) { Object.assign(ai, { mode: 'rest', timer: 0, charge: 0, on: -1 }); }

/** Whether `e` can load shutter `ship` now: of its side, able to fire, within reach, and a gunner loading no other, or one with a gun that faces it. */
function canFeed(e, ship, helm) {
  if (e === ship || !e.alive || e.hidden || e.side !== ship.side || e.friendly !== ship.friendly || e.mount || e.grounded || e.disarmed || e.stun > 0) return false;
  if (_rel.copy(ship.flight.position).sub(e.flight.position).length() > SHUTTER.feeds) return false;
  if (e.role === 'gunner') return !e.ai.feeds;
  return helm.ROLE_STATS[e.role].fireInterval < Infinity && e.plan.guns.length > 0 && _rel.angleTo(forwardOf(e.flight.quaternion, _nose)) < SHUTTER.sipCone;
}
/** Who of its side is to load shutter `ship`: the nearest gunner that can, else the nearest other; null: nobody. */
function feederOf(ship, sim, helm) {
  let best = null, near = Infinity;
  for (const e of sim.enemies) {
    if (!canFeed(e, ship, helm)) continue;
    const gunner = e.role === 'gunner', d = e.flight.position.distanceTo(ship.flight.position);
    if (best && (gunner === (best.role === 'gunner') ? d >= near : !gunner)) continue;
    [best, near] = [e, d];
  }
  return best;
}
/** Nobody has shot at shutter `ship` for a while: its own side loads it. Whether a shot goes into it now from `ai.feeder` (a gunner's own guns fire its run). */
function fed(ship, sim, dt, helm) {
  const { ai } = ship;
  if (sim.time - ai.struckAt <= SHUTTER.hungry || ai.load >= 1) { ai.sips = 0; return false; }
  if ((ai.feedT -= dt) > 0) return false;
  if (ai.sips > 0 && canFeed(ai.feeder, ship, helm)) {
    ai.sips--;
    ai.feedT = ai.sips > 0 ? SHUTTER.sip : SHUTTER.between;
    return true;
  }
  ai.feeder = feederOf(ship, sim, helm);
  ai.sips = 0;
  ai.feedT = 0.25;
  if (ai.feeder?.role === 'gunner') {
    Object.assign(ai.feeder.ai, { feeds: ship, left: SHUTTER.run });
    ai.feedT = SHUTTER.run + SHUTTER.between;
  } else if (ai.feeder) ai.sips = SHUTTER.sips;
  return false;
}
/** A shot of its own side's goes into shutter `ship`, at `time`: `share` of what fills it. */
export function fillShutter(ship, share, time) {
  if (ship.ai.mode !== 'shut') return;
  ship.ai.load = Math.min(1, ship.ai.load + share);
  ship.ai.fedAt = time;
}

/** Whom a shutter lies before: of its own side within reach, the one nearest whoever it goes for (never another shutter). Looked for twice a second. */
function guardOf(ship, sim, t, dt) {
  const { ai } = ship;
  if ((ai.guardT -= dt) > 0 && (!ai.guards || ai.guards.alive)) return ai.guards;
  ai.guardT = 0.5;
  let best = null, near = Infinity;
  for (const e of sim.enemies) {
    if (e === ship || !e.alive || e.hidden || e.side !== ship.side || e.role === 'shutter' || e.mount || e.grounded || e.latch || e.flight.position.distanceTo(ship.flight.position) > SHUTTER.guards) continue;
    const d = e.flight.position.distanceTo(t.position);
    if (d < near) [best, near] = [e, d];
  }
  return (ai.guards = best);
}

const preyRadius = (ship, sim) => (ship.ai.quarry ?? sim.player).radius;
/** It heads for where all of a throw would land on `t`, its nose to them, at `pace` at the most: how far off them it is. */
function makesFor(ship, sim, dt, helm, t, pace, ease) {
  _to.copy(ship.flight.position).sub(t.position);
  const off = _to.length();
  _to.setLength(NEARS * throwsFrom(ship, preyRadius(ship, sim))).add(t.position);
  toward(ship, t.position);
  return { c: slide(ship, sim, helm, t.velocity, helm.ROLE_STATS.shutter.flight, pace, ease), off };
}
/** A full shutter out of its run's reach closes in first, shut: its run begins once it is `from` off, or after `closes` s from where it is. */
function closeIn(ship, sim, dt, helm, t) {
  const { ai } = ship, { c, off } = makesFor(ship, sim, dt, helm, t);
  ai.timer -= dt;
  ai.charge = 1;
  if (off > Math.max(SHUTTER.from, throwsFrom(ship, preyRadius(ship, sim))) && ai.timer > 0) return c;
  if (ship.disarmed || !helm.visible(sim, ship)) { // nobody to run at yet
    if (ai.timer <= 0) ai.mode = 'shut';
    return c;
  }
  Object.assign(ai, { mode: 'runs', timer: SHUTTER.runs, quarryT: SHUTTER.runs + 0.1 });
  return { ...c, act: 'shutterRuns' };
}
/** How near a throw must be begun for all of it to land on a ship of `radius` that stays where it is: as wide there as the ship is hit (HITS of its radius), and never into its hull. */
export const throwsFrom = (ship, radius) => Math.max((HITS * radius) / Math.tan(SHUTTER.wide), radius + ship.radius + SHUTTER.clears);
/** A full shutter's run at whom its throw is for: shut, straight at them, till it is near enough or its time is up. */
function runIn(ship, sim, dt, helm, t) {
  const { ai } = ship, near = throwsFrom(ship, preyRadius(ship, sim)), { c, off } = makesFor(ship, sim, dt, helm, t, SHUTTER.pace, RUSH), was = ai.timer;
  ai.timer -= dt;
  ai.charge = 1;
  if (ship.disarmed || !helm.visible(sim, ship)) { // it holds what it has, for when it can throw it at somebody
    if (ai.timer <= 0) ai.mode = 'shut';
    return c;
  }
  if (ai.timer <= 0 || (off <= near && forwardOf(ship.flight.quaternion, _nose).angleTo(_way) < SHUTTER.wide)) {
    Object.assign(ai, { mode: 'opens', timer: SHUTTER.opens, quarryT: SHUTTER.opens + 0.1 });
    return { ...c, act: 'shutterOpens' };
  }
  return Math.floor(was / SHUTTER.tells) > Math.floor(ai.timer / SHUTTER.tells) ? { ...c, act: 'shutterRuns' } : c;
}

/** `_to` moved out to `least` off `t` if it, or `ship` itself, is nearer than that: it never lies in the hull of whom it goes for. Whether it was. */
function keepOff(ship, t, least) {
  const p = ship.flight.position;
  if (p.distanceTo(t.position) >= least && _to.distanceTo(t.position) >= least) return false;
  _to.copy(p).sub(t.position);
  if (_to.lengthSq() < 1e-6) _to.copy(UP);
  _to.setLength(least * 1.1).add(t.position);
  return true;
}

export function shutter(ship, sim, dt, helm, t) {
  ship.ai.struckAt = Math.max(ship.ai.struckAt, ship.ai.born ??= sim.time); // it is not hungry as it comes
  if (ship.ai.mode === 'closes') return closeIn(ship, sim, dt, helm, t);
  if (ship.ai.mode === 'runs') return runIn(ship, sim, dt, helm, t);
  const { ai } = ship, guarded = guardOf(ship, sim, t, dt), shields = guarded && ai.mode === 'shut';
  if (shields) {
    const g = guarded.flight.position, far = t.position.distanceTo(g);
    _to.copy(t.position).sub(g).setLength(Math.min(SHUTTER.ahead, 0.4 * far)).add(g);
  } else standOff(ship, t, ai.mode === 'shut' ? SHUTTER.stand : NEARS * throwsFrom(ship, preyRadius(ship, sim)), dt);
  const near = keepOff(ship, t, preyRadius(ship, sim) + ship.radius + SHUTTER.clears);
  toward(ship, t.position);
  const c = slide(ship, sim, helm, shields && !near ? guarded.flight.velocity : t.velocity, helm.ROLE_STATS.shutter.flight);
  if (ai.mode === 'shut') {
    ai.open = 0;
    ai.charge = 0;
    if (ai.load >= 1 && !ship.disarmed && helm.visible(sim, ship)) {
      Object.assign(ai, { mode: 'closes', timer: SHUTTER.closes, step: 0, sips: 0, quarry: harmer(ship, sim) ?? ai.quarry, quarryT: SHUTTER.closes + SHUTTER.runs });
      return c;
    }
    if (sim.time - Math.max(ai.struckAt, ai.fedAt) > SHUTTER.calm) ai.load = Math.max(0, ai.load - dt / SHUTTER.fades);
    if (fed(ship, sim, dt, helm)) return { ...c, act: 'feeds' };
    const step = Math.floor(ai.load * SHUTTER.steps), rises = step > ai.step;
    ai.step = step;
    return rises ? { ...c, act: 'shutterFills' } : c;
  }
  ai.timer -= dt;
  if (ai.mode === 'opens') {
    ai.open = ai.charge = 1 - Math.max(0, ai.timer) / SHUTTER.opens;
    if (ai.timer > 0) return c;
    Object.assign(ai, { mode: 'bare', timer: SHUTTER.bare, load: 0, charge: 0 });
    return { ...c, act: 'throwBack' };
  }
  if (ai.mode === 'bare') {
    if (ai.timer <= 0) Object.assign(ai, { mode: 'shuts', timer: SHUTTER.shuts });
    return c;
  }
  ai.open = Math.max(0, ai.timer) / SHUTTER.shuts;
  if (ai.timer <= 0) ai.mode = 'shut';
  return c;
}

/** Which sides a shutter's plates cover: whether a hit flying at `vel`, or with none come from `from` (from its middle), strikes them on `ship`; one from nowhere does not. */
function covered(ship, vel, from) {
  if (vel) _rel.copy(vel).negate();
  else if (from) _rel.copy(from);
  else return false;
  return _rel.lengthSq() > 1e-12 && _rel.angleTo(forwardOf(ship.flight.quaternion, _nose)) < SHUTTER.covers;
}
/** What your side's fire puts in a shutter: `amount` of harm, at `time`. */
function gather(ship, amount, time) {
  ship.ai.load = Math.min(1, ship.ai.load + amount / (SHUTTER.full * ship.dmg.hullMax));
  ship.ai.struckAt = time;
}
/** The share of a hit of `amount` that shutter `ship` takes. Shut, it is filled by what its plates keep of a first gun's shot, and by all of a `heavy` weapon's. */
export function shutterTakes(ship, amount, vel, from, time, heavy = false) {
  const { ai } = ship;
  if (!covered(ship, vel, from)) return 1;
  if (ai.mode === 'opens' || ai.mode === 'bare') return SHUTTER.eye;
  if (ai.mode === 'shuts') return 1;
  gather(ship, heavy ? amount : amount * (1 - SHUTTER.lets), time);
  return heavy ? SHUTTER.letsHeavy : SHUTTER.lets;
}
/** A stunned shutter that was opening loses what it held, and gapes. */
export function spoilThrow(ai) { if (ai.mode === 'opens') Object.assign(ai, { mode: 'bare', timer: SHUTTER.bare, load: 0, open: 1, charge: 0 }); }

/** The way of bolt `i` of a throw along `way` (of length 1), into `out`: the first straight at them, the rest closer together the nearer to it. */
export function thrownWay(i, way, out) {
  const r = SHUTTER.wide * (i / (SHUTTER.bolts - 1)) ** 0.8, a = i * 2.39996;
  _side.set(way.z, 0, -way.x);
  if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
  _side.normalize();
  _push.crossVectors(way, _side);
  return out.copy(way).addScaledVector(_side, Math.tan(r) * Math.cos(a)).addScaledVector(_push, Math.tan(r) * Math.sin(a)).normalize();
}
