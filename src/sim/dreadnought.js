// The Dreadnought's fight (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §4): how it lies, its broadsides,
// its racks and its beam. It flies a course round the player (course.js); with its beam not out it lies side-on to them,
// a side to them that still has armour. Each side's great guns fire together, rolling from bow to stern: WARN of warning,
// a lamp on each gun as its barrels swing after the player, each laid where they would be as its own shells reach them,
// did they fly on as they are; at LOCK before the first shot the barrels stop; then each gun fires GAP after the one
// before. So a turn made as the barrels stop is a turn out of every shell's way. The last shell of the whole broadside
// (the last gun's that can still fire it) is a flak shell, which bursts beside what it passes: a real turn clears it too,
// a slight or a late one does not. Its guns reach as far as any shot of yours can
// come from: past NEAR_REACH they rest the longer between broadsides the farther off you are, and their shells are
// longer on the way. Its racks throw missiles in its second
// stage, and its beam comes out in its last. From sector 4 on (its form `rolls`) it rolls in its second stage, to bring
// the gun row nearer you to bear on you over it or under it, or its small turrets on you off its side (see ownRoll), and level again before its beam. Its numbers: boss.js BOSS_FORMS, BOSS_PHASES and BEAMS, ai.js ROLE_STATS.
// What any ship flies and aims by is ai.js's, which hands it to each (its HELM): that file imports this one.
import { Quaternion, Vector3 } from 'three';
import { SEAT, phaseOf, stageOf } from './boss.js';
import { BEHIND, aboard, inWay, roomAlong } from './course.js';
import { forwardOf, rightOf, upOf } from './flight.js';
import { markFor, mateOf, restAfter, spend } from './bossquarry.js';
import { ON_AIM, gunPoint, reaches, turnPivot } from './pivots.js';

export const NEAR_REACH = 650; // with you this close a side's broadsides rest their own time, and past it longer (twice as far, twice as long)…
export const REACH = 3300;     // …and are fired at you this close, in at least one of its guns' arcs: no shot of yours hits the ship from farther (tests/broadside.test.js)
const SHELL_PAST = 0.5; // laid on you past NEAR_REACH, a great gun's shell flies this long past where it was laid, if any enemy's bolt lives less
export const WARN = 1.2;  // …this long after their lamps light…
export const LOCK = 0.5;  // …their barrels still for the last this long of it…
export const GAP = 0.3;   // …each gun this long after the one before it, bow to stern…
export const SHELLS = 3;  // …this many shells each
export const SHELL_GAP = 0.12; // …this long apart
// The broadside's last shell is a flak shell. The longer after the barrels stop it leaves, the longer you have had to get
// clear, and the wider it bursts: from `near`'s blast and fuse, as the bow gun's alone would leave, to `far`'s,
// `over` seconds later.
export const BROADSIDE_FLAK = Object.freeze({ damage: 11, near: Object.freeze({ blast: 16, fuse: 6 }), far: Object.freeze({ blast: 28, fuse: 10 }), over: 1.2 });
const FIRST = 2;       // a side's first rest: with you within NEAR_REACH, its first warning comes this long after it arrives
const AFRESH = 0.5;    // a player who gets away before the barrels stop is warned afresh no sooner than this rest after they are back
const LAST = 2.5;      // a broadside is over this long after its first shot, whatever held a gun up
export const SALVO_FIRST = 3;  // its racks fire this long into the stage that brings them…
export const RACK_TELL = 1;    // …their lids aglow over the last this long before…
const SALVO_REACH = 680;       // …at a player this close…
const SOON = 5;        // it lies side-on to where the player will be this long from now, so it does not hang end-on to one who flies round it faster than it turns
const NEAR = 330;      // farther off than this, and in reach, it turns its side to the player

const DEG = Math.PI / 180;
/**
 * Its roll: at most `most`, no faster than `rate` a second, which it takes up and leaves off at `ease` a second each
 * second (a faster one, of the turn it was in as its roll became its own, at `stop`). The row nearer you comes up with
 * you more than `over` over it, and goes down with you more than `under` under it, by as much as you are past that: well
 * inside its guns' arcs, 75° up and 45° down. Off its side its small turrets, two on its deck and two under its belly, reach
 * you only from over the one or under the other: it tips you the nearer of them, till you are `clear` into their arc. Only
 * a row that all the way over would bear on you comes, and it stays till you are `slack` out of its arc there; come over
 * more than `slack`, it warns at once, and not so again till it has been `level`. Its beam waits until it is `level`.
 */
export const ROLL = Object.freeze({ most: 20 * DEG, rate: 4 * DEG, ease: 4 * DEG, stop: 12 * DEG, over: 55 * DEG, under: 25 * DEG, clear: 4 * DEG, slack: 8 * DEG, level: 1 * DEG });

const _nose = new Vector3(), _way = new Vector3(), _aim = new Vector3(), _from = new Vector3(), _to = new Vector3(), _soon = new Vector3(), _axis = new Vector3(), _inv = new Quaternion();

/** One side's guns: how long they rest before they warn again (`rest`: seconds with you within NEAR_REACH, more beyond), when they first fire (`from`; Infinity: not warning), whether their barrels are still (`locked`), the `from` of the broadside whose flak shell is away (`flak`), and how the player flew as they were last laid, at time `at`; `turn` and `seen`: see ai.js readTurn; `on`: the wingman it was laid on (null: the player). */
const createBroadside = () => ({ rest: FIRST, from: Infinity, locked: false, flak: null, at: 0, pos: new Vector3(), vel: new Vector3(), bend: new Vector3(), turn: new Vector3(), seen: null, on: null });

/** Whether great gun `part` has a shell of its side's broadside left to fire: SHELLS of them, none once the flak is away. */
function loaded(part) {
  const b = broadsideOf(part);
  return b.flak !== b.from && !(part.ai.from === b.from && part.ai.shells >= SHELLS);
}

/** Whether great gun `part` will yet fire in the broadside it is in: standing, awake before its turn is over, and able to bear. */
const yetToFire = (part, time) => part.alive && part.ai.reaches && (part.stun ?? 0) < broadsideOf(part).from + GAP * part.mount.order + SHELLS * SHELL_GAP - time;

/**
 * Great gun `part` fires a shell at `time`: counted, and if it is the last of its side's broadside, its flak shell: what
 * that shell is, `{ life, blast, fuse }` (`life`: the seconds it flies to where it was laid); else null. The last is the
 * gun's last (its SHELLSth, or one it has no time to follow) with no gun further down the row still to fire.
 */
export function takeShell(part, time) {
  const b = broadsideOf(part), { order, host, offset } = part.mount, ai = part.ai;
  if (ai.from !== b.from) Object.assign(ai, { from: b.from, shells: 0 });
  ai.shells++;
  const into = time - b.from - GAP * order;
  if (ai.shells < SHELLS && into < (SHELLS - 1) * SHELL_GAP) return null;
  if (host.parts.some((p) => p.role === 'broadside' && p.mount.order > order && p.mount.offset.x * offset.x > 0 && yetToFire(p, time))) return null;
  b.flak = b.from;
  const { near, far, over } = BROADSIDE_FLAK, late = Math.min(1, Math.max(0, (time - b.from + LOCK - (LOCK + (SHELLS - 1) * SHELL_GAP)) / over));
  return { life: ai.flies, blast: near.blast + (far.blast - near.blast) * late, fuse: near.fuse + (far.fuse - near.fuse) * late };
}

/** How long great gun `part`'s shell lives, any enemy bolt living `bolt`: longer only where it was laid on a player past NEAR_REACH. */
export const shellLife = (part, bolt) => (broadsideOf(part).pos.distanceTo(part.mount.host.flight.position) > NEAR_REACH ? Math.max(bolt, part.ai.flies + SHELL_PAST) : bolt);

/** Its state for its broadsides, its right side's (+X) and its left's. */
export const createBroadsides = () => ({ right: createBroadside(), left: createBroadside() });

/** The broadside that great gun `part` fires in. */
const broadsideOf = (part) => part.mount.host.ai.broadsides[part.mount.offset.x > 0 ? 'right' : 'left'];

/**
 * How far great gun `part` is through its warning at `time`: 0 with none, up to 1 as it fires; its lamp stays at 1 until
 * its last shell is away.
 */
export function gunWarning(part, time) {
  const { from } = broadsideOf(part), mine = from + GAP * part.mount.order;
  if (time < from - WARN || time > mine + SHELLS * SHELL_GAP) return 0;
  return Math.min(1, (time - from + WARN) / (mine - from + WARN));
}

/** Whether Dreadnought `ship`'s guns are warning the player at `time`: a side laid on them, not on a wingman (see bossquarry.js), its first shell not yet away. */
export const broadsideWarns = (ship, time) => ['right', 'left'].some((side) => { const { from } = ship.ai.broadsides[side]; return time >= from - WARN && time < from && !mateOf(ship, side); });

/** One `side`'s guns a step on (see the top of this file), with `standing` those of them that stand, at the player or a wingman (see bossquarry.js); whether they start to warn their mark. */
function stepBroadside(side, ship, sim, dt, standing, { attackAim, readTurn, visible }) {
  const b = ship.ai.broadsides[side], { time } = sim;
  const mark = markFor(ship, sim, side, {
    seen: visible(sim, ship), may: (f) => f.position.distanceTo(ship.flight.position) <= REACH && standing.some((g) => bears(g, f.position)), held: b.from < Infinity,
  });
  const t = attackAim(ship, sim, side), on = mateOf(ship, side);
  if (b.on !== on) Object.assign(b, { on, seen: null }); // another ship's turn is not read off the last one's
  readTurn(b, t, dt);
  const pace = Math.min(1, NEAR_REACH / t.position.distanceTo(ship.flight.position));
  b.rest = Math.max(0, b.rest - dt * pace); // its rest runs the slower the farther off its mark is, and at once as fast as they come in
  const over = () => { b.rest = restAfter(ship, side, b.rest, time, 0, pace); };
  if (time > b.from + LAST) {
    Object.assign(b, { from: Infinity, locked: false });
    over();
    spend(ship, side);
    if (on) return false; // the next takes a mark of its own first
  }
  if (b.locked) return false;
  if (!mark) {
    if (b.from < Infinity && on) over(); // given up on a wingman: not at your expense
    b.from = Infinity;
    b.rest = Math.max(b.rest, AFRESH);
    return false;
  }
  const warns = b.from === Infinity && b.rest === 0;
  if (warns) {
    b.from = time + WARN;
    b.rest = everyOf(ship);
  }
  b.locked = time >= b.from - LOCK;
  b.at = time;
  b.pos.copy(t.position);
  b.vel.copy(t.velocity);
  b.bend.copy(b.turn);
  return warns;
}

/** Seconds from one of a side's broadsides to the next with you within NEAR_REACH, in the stage its fight is in. */
const everyOf = (ship) => ship.form.parts.broadside.every + (phaseOf(ship).reload ?? ship.form.last);

/** Whether `at` is in gun `part`'s arc. */
const bears = (part, at) => _to.copy(at).sub(part.flight.position).normalize().dot(part.mount.up) > part.mount.cone;

/** Great gun `ship`'s controls: its barrels after the player, and from its side's warning laid for its own shells, each barrel's own way to where they will be as those get there: up to its side's stop as they fly, then as they flew. It fires in its turn. */
export function greatGun(ship, sim, dt, { FIRE, HOLD, boltSpeed, curveAhead, track }) {
  const b = broadsideOf(ship), host = ship.mount.host, { time } = sim;
  if (b.from === Infinity) {
    track(ship, sim, dt);
    return HOLD;
  }
  const fires = b.from + GAP * ship.mount.order, into = time - fires, speed = boltSpeed(ship, sim);
  const muzzle = gunPoint(ship, ship.gunIndex % ship.plan.guns.length, _from), wait = Math.max(0, -into);
  let flies = b.pos.distanceTo(muzzle) / speed;
  for (let k = 0; k < 2; k++) {
    curveAhead(b.pos, b.vel, b.bend, time + wait + flies - b.at, _aim);
    flies = _aim.distanceTo(muzzle) / speed;
  }
  ship.ai.flies = flies;
  _aim.addScaledVector(host.flight.velocity, -flies - wait).sub(muzzle).normalize(); // a shell keeps the ship's own way, and so will the gun until it fires
  const off = turnPivot(ship, 0, _aim, dt);
  ship.ai.reaches = reaches(ship, 0, _aim);
  return b.locked && into >= 0 && into < SHELLS * SHELL_GAP && off < ON_AIM && loaded(ship) ? FIRE : HOLD;
}

/** Its missile tubes whose racks stand, by their places in its plan's `guns`. */
export const openTubes = (ship) => ship.parts.filter((p) => p.role === 'rack' && p.alive).map((p) => p.mount.order);

/** Whether its racks' missiles go now. Their clock runs only while they could, and holds their lids' whole glow back while they could not. */
function racksDue(ship, sim, dt, every, { visible }) {
  const ai = ship.ai, may = (f) => ship.flight.position.distanceTo(f.position) <= SALVO_REACH;
  if (!markFor(ship, sim, 'racks', { seen: visible(sim, ship), may, held: ai.salvo < RACK_TELL }) || openTubes(ship).length === 0) {
    ai.salvo = Math.max(ai.salvo, RACK_TELL);
    return false;
  }
  ai.salvo -= dt;
  if (ai.salvo > 0) return false;
  ai.salvo = restAfter(ship, 'racks', every, sim.time, RACK_TELL); // the world sends them at their mark, and spends it
  return true;
}

/** Its controls this step, one `act` at most: 'charge' as its beam starts to charge (see ai.js lance), 'warn' as a side's guns start to warn the player, 'launch' as its racks fire (they wait for the others). */
export function dreadnought(ship, sim, dt, helm) {
  const phase = phaseOf(ship);
  let warns = false, yours = false;
  for (const side of ['right', 'left']) {
    const x = side === 'right' ? 1 : -1;
    if (stepBroadside(side, ship, sim, dt, ship.parts.filter((p) => p.alive && p.role === 'broadside' && p.mount.offset.x * x > 0), helm)) {
      const mate = mateOf(ship, side);
      warns = true;
      yours ||= !mate;
      ship.ai.warned = yours ? null : mate; // whose the warning that starts now is: yours, if either side's is
    }
  }
  if (beamOut(phase) && Math.abs(ship.ai.roll.lean) > ROLL.level) ship.ai.beam.timer = Math.max(ship.ai.beam.timer, 2 * dt); // level first
  const charging = beamOut(phase) && helm.lance(ship, sim, dt, phase), c = ownRoll(ship, sim, dt, sail(ship, sim, dt, phase, helm), helm);
  if (!Number.isFinite(phase.salvo)) spend(ship, 'racks'); // a salvo its last stage cut short
  const tells = charging && !(warns && !ship.ai.warned && mateOf(ship, 'lance')); // a warning of yours is never lost to a wingman's
  if (charging || warns) return { ...c, act: tells ? 'charge' : 'warn' };
  return Number.isFinite(phase.salvo) && racksDue(ship, sim, dt, phase.salvo, helm) ? { ...c, act: 'launch' } : c;
}

/** Whether its beam is out: in its last stage alone. */
const beamOut = (phase) => Number.isFinite(phase.cooldown);

/** Its roll's state: which row it brings to bear (`side`: 1 its right, -1 its left, 0 neither) and which small turrets (`pair`: 1 its deck's, -1 its belly's, 0 neither), whether that row comes over to you (`brings`) and has, and warned as it did (`settled`, till it is level again), how fast it rolls (`rate`, radians a second, + its right side coming up) and how far over it is (`lean`): null and 0 while its helm banks it into its turns, as any ship's does, with `was` how far over that had it a step ago. */
export const createRoll = () => ({ side: 0, pair: 0, brings: false, settled: false, rate: null, lean: 0, was: null });

/**
 * Its helm's controls `c`, its roll its own from its second stage on in a form that `rolls`: over to bring the row
 * nearer you to bear (see rollFor), and level in its last stage, for its beam. Only its helm's roll is changed, so all
 * that is on its hull, or is hit of it, goes with it.
 */
function ownRoll(ship, sim, dt, c, { ROLE_STATS, target, visible }) {
  const { roll } = ship.ai, stage = stageOf(ship), q = ship.flight.quaternion, { flight } = ROLE_STATS.dreadnought;
  if (!ship.form?.rolls) return c;
  const lean = Math.atan2(rightOf(q, _to).y, upOf(q, _to).y);
  if (stage < 2) {
    roll.was = lean;
    return c;
  }
  roll.lean = lean;
  roll.rate ??= roll.was === null ? 0 : (lean - roll.was) / dt;
  const climb = forwardOf(q, _nose).y, about = (Math.sin(lean) * c.pitch * flight.pitchRate - Math.cos(lean) * c.yaw * flight.yawRate) / Math.sqrt(Math.max(0.1, 1 - climb * climb));
  const turned = climb * about; // how fast its turn rolls it, its nose up or down
  if (stage > 2 || !visible(sim, ship)) roll.brings = false;
  const left = (stage === 2 && visible(sim, ship) ? rollFor(ship, target(sim).position) : 0) - lean;
  if (Math.abs(lean) < ROLL.level) roll.settled = false; // level again: the next time it comes over is another
  if (roll.brings && !roll.settled && Math.abs(lean) > ROLL.slack && Math.abs(left) < ROLL.level) { // the row it brought to you warns as it settles, rested or not, unless it is firing already
    const row = ship.ai.broadsides[roll.side > 0 ? 'right' : 'left'];
    roll.settled = true;
    if (row.from === Infinity) row.rest = 0;
  }
  const wants = Math.sign(left) * Math.min(ROLL.rate, Math.sqrt(2 * ROLL.ease * Math.abs(left)), Math.abs(left) / dt); // no faster than it can leave off in what is left
  const most = (Math.abs(roll.rate) > ROLL.rate ? ROLL.stop : ROLL.ease) * dt;
  roll.rate += Math.max(-most, Math.min(most, wants - roll.rate));
  return { ...c, roll: (turned - roll.rate) / flight.rollRate };
}

/** How far over (+ its right side up) `ship` rolls for one at `at`: see ROLL. */
function rollFor(ship, at) {
  const { roll } = ship.ai, nose = forwardOf(ship.flight.quaternion, _nose), off = _to.copy(at).sub(ship.flight.position);
  const right = _axis.set(-nose.z, 0, nose.x).normalize(), x = off.dot(right), y = off.dot(right.cross(nose)), z = -off.dot(nose); // as it would lie level
  if (roll.side !== 0 && !rowReaches(ship, roll.side, x, y, z, ROLL.slack)) roll.side = 0;
  if (roll.side === 0) {
    const near = x < 0 ? -1 : 1;
    roll.brings = false;
    if (!rowReaches(ship, near, x, y, z, 0)) return 0;
    roll.side = near;
  }
  const over = angleOver(gunOf(ship, roll.side), roll.side, x, y);
  const past = over > 0 ? Math.max(0, over - ROLL.over) : Math.min(0, over + ROLL.under);
  roll.brings = past !== 0;
  return roll.side * withTurrets(ship, Math.max(-ROLL.most, Math.min(ROLL.most, past)), x, y);
}

/** How far up the row on its `roll.side` goes, `up` for its own sake: that, or the least from there that has a standing pair of its small turrets on one `x` to the ship's right and `y` up; the pair it has while the other's is not `slack` less. */
function withTurrets(ship, up, x, y) {
  const { roll } = ship.ai, held = roll.pair;
  let best = up, least = Infinity;
  roll.pair = 0;
  for (const pair of [1, -1]) {
    const gun = ship.parts.find((p) => p.alive && p.role === 'turret' && p.mount.offset.y * pair > 0);
    if (!gun) continue;
    const edge = Math.atan2(y - gun.mount.offset.y, roll.side * x); // rolled so far, one is on the plane their arc ends at
    const to = Math.max(-ROLL.most, Math.min(ROLL.most, pair * Math.min(pair * up, pair * edge - ROLL.clear)));
    const cost = Math.abs(to - up) - (pair === held ? ROLL.slack : 0);
    if (pair * (edge - to) <= 0 || cost >= least) continue; // out of their arc however far over, or the farther way
    best = to;
    least = cost;
    roll.pair = pair;
  }
  return best;
}

/** The first gun that stands of `ship`'s row on `side`. */
const gunOf = (ship, side) => ship.parts.find((p) => p.alive && p.role === 'broadside' && p.mount.offset.x * side > 0);
/** How far over straight out of the row `gun` is in, on `side`, one is who is `x` to the ship's right and `y` up from it. */
const angleOver = (gun, side, x, y) => Math.atan2(y - gun.mount.offset.y, side * (x - gun.mount.offset.x));

/** Whether a standing gun of the row on `side`, rolled all the way over after one `x` to the ship's right, `y` up and `z` astern of it as it would lie level, has them in its arc, or within `slack` of it. */
function rowReaches(ship, side, x, y, z, slack) {
  const first = gunOf(ship, side);
  if (!first) return false;
  const a = side * Math.sign(angleOver(first, side, x, y)) * ROLL.most, across = x * Math.cos(a) + y * Math.sin(a), up = y * Math.cos(a) - x * Math.sin(a);
  return ship.parts.some((p) => {
    if (!p.alive || p.role !== 'broadside' || p.mount.offset.x * side < 0) return false;
    const { offset, cone } = p.mount, out = side * (across - offset.x) - p.radius * SEAT.broadside, rise = up - offset.y, far = Math.hypot(out, rise, z - offset.z);
    return out > Math.cos(Math.acos(cone) + slack) * far && rise > Math.sin(p.plan.pivots[0].pitch[0] - slack) * far;
  });
}

/**
 * The way it flies this step: its course's legs (see course.js). Its hull sealed, or its beam not out and the player
 * farther off than NEAR and in its course's reach, it lies side-on to them. From `steady.lead` before its beam is ready,
 * at a player within `reach` and BEHIND of it, until the last pass is swept, it steadies: a leg of its own at its
 * steadying speed, and as the last pass ends another, on which it surges again; bow-on, if the player is farther than its
 * phase `closes` to, bearing down on them. It steadies the same way for a player in its path, not one low over its deck.
 * It leaves its leg to lie or to close only with room to (see course.js roomAlong), and takes a new leg when it is done.
 */
function sail(ship, sim, dt, phase, { ROLE_STATS, flyCourse, steer, target, visible }) {
  const ai = ship.ai, f = ship.flight, t = target(sim), { course, steady, flight } = ROLE_STATS.dreadnought, { beam } = ai;
  const far = f.position.distanceTo(t.position), out = beamOut(phase);
  const lancing = out && (beam.mode !== 'idle' || (beam.timer <= steady.lead && visible(sim, ship) && far <= course.reach + BEHIND));
  const sealed = (ship.dmg.staying?.seal ?? 0) > 0, lies = sealed || (!out && far > NEAR && far < course.reach);
  let veer = false;
  if (lies) veer = roomAlong(ship, sideOn(ship, _soon.copy(t.position).addScaledVector(t.velocity, SOON)), course.reach, course, flight, sim);
  else if (lancing && far > phase.closes) veer = roomAlong(ship, _way.copy(t.position).sub(f.position).normalize(), far - phase.closes, steady, flight, sim);
  const crowded = !(veer && !lies) && far < course.reach && inWay(ship, forwardOf(f.quaternion, _nose), t.position, course) && !aboard(ship, t.position, course.deck);
  if (ai.veered && !veer) ai.course.spec = null; // its old leg was laid from where it no longer is
  ai.veered = veer;
  const c = flyCourse(ship, sim, dt, lancing || crowded ? steady : course);
  return veer ? { ...c, ...steer(ship, sim, _way, 0.5) } : c;
}

/**
 * The level heading that puts its side to `at` (into `_way`): the one nearer the way it goes, or whichever turns to them
 * a side that still has a part of the stage it is in (see freshSide). With them straight over it or under, the way it goes.
 */
export function sideOn(ship, at) {
  const f = ship.flight, nose = forwardOf(f.quaternion, _nose);
  _way.set(f.position.z - at.z, 0, at.x - f.position.x); // flying so, they are off its left
  if (_way.lengthSq() < 1) return _way.copy(nose).setY(0).normalize();
  const fresh = freshSide(ship, at);
  if (fresh === 0 ? _way.dot(nose) < 0 : fresh > 0) _way.negate();
  return _way.normalize();
}

/** The side (1 its right, -1 its left) with a standing part that guards it now, the one toward `at` if both have; 0 with no such part on either. */
function freshSide(ship, at) {
  const has = [1, -1].filter((s) => ship.parts.some((p) => p.alive && p.mount.stage === stageOf(ship) && p.mount.offset.x * s > 1));
  if (has.length === 0) return 0;
  const now = Math.sign(_to.copy(at).sub(ship.flight.position).applyQuaternion(_inv.copy(ship.flight.quaternion).invert()).x) || 1;
  return has.includes(now) ? now : has[0];
}
