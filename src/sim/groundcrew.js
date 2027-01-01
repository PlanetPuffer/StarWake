// The ground defences that drive: the rocket carrier and the repair rig (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md).
// Each picks where it goes (its `drive`), the world drives it there (stepDrive). A carrier goes for you or one of your
// wing as the other ground guns do (groundguns.js preyOf); a rig fights nobody. What any ship aims by is ai.js's (its
// HELM), which imports this file.
import { Matrix4, Vector3 } from 'three';
import { TOWN_FOOT } from '../gen/baseplan.js';
import { REPAIR_RIG, RIG_TOOLS } from '../gen/shipkit/groundcrew.js';
import { restAfter, spend } from './bossquarry.js';
import { forwardOf } from './flight.js';
import { layPivot, preyOf } from './groundguns.js';
import { hypot2 } from './hypot.js';
import { breakSalvo, salvoState, stepSalvo } from './rocketsalvo.js';

/** How both drive: their most (units a second) and how fast they come up to it, how fast they turn (radians a second), and the least level ground (its normal's y) they cross. */
export const DRIVE = Object.freeze({ speed: 22, gather: 30, turn: 1.9, level: 0.85 });
/**
 * A rocket carrier drives to another stand, `move` off its last and within `roam` of the first, then sets: it settles, lifts its spine
 * and fans its side pods over `set` seconds, fires a rocket `every` so often, turning after its mark, and packs up over
 * `stow`. The middle pod's four go where its mark will be, and land what a missile battery's salvo does on one who stays
 * there; the others' go wide to either side (rocketsalvo.js, whose rule its salvo goes by).
 */
export const ROCKETS = Object.freeze({ reach: 650, rest: Object.freeze([2.5, 4]), set: 1.1, every: 1 / 12, stow: 1, speed: 190, damage: 14, roam: 60, move: Object.freeze([20, 45]) });
/**
 * A repair rig goes at once to what stands within `reach` of its first place and has lost over a tenth of its hull
 * (`under`), and waits beside it till nothing has hit it for `calm` seconds. Then it opens over `open` and gives it `rate`
 * of its hull a second for at most `most`, one of its `charges` a time. A hit stops it, and the charge is spent.
 */
export const REPAIR = Object.freeze({ reach: 200, under: 0.9, calm: 3, open: 1, rate: 0.2, most: 5, charges: 5, looks: 0.1 });
/**
 * One of your base's, as REPAIR: it goes farther and is quicker about it, for a gun it is slow to is broken before it comes. It mends
 * the tower too, from the foot of its terraces: once it is under `towerUnder` of its hull a charge gives it
 * `tower` of it, over `most`, and no hit on it stops that.
 */
export const BASE_REPAIR = Object.freeze({ ...REPAIR, reach: 320, calm: 1, rate: 0.4, tower: 0.08, towerUnder: 0.8 });
const repairOf = (ship) => (ship.friendly ? BASE_REPAIR : REPAIR);

const SPARKS = 4;       // sprays of sparks a second from a rig's torches
const STRIDE = 4;       // the ground of a way is looked at this often along it
const STEEP = Math.sqrt(1 - DRIVE.level ** 2) / DRIVE.level; // rise over run at the steepest it crosses
const LONG = 0.6;       // its nose and its tail stand on the ground this share of its radius from its middle
const ROUND = 8;        // looks at the ground all round where it stops
const ROOM = 0.8;       // two that stand on the ground keep this share of their radii apart
const GRAZE = 0.5;      // and one that drives by another comes this much nearer: its way is looked at only every STRIDE
const SPARE = 4;        // it stops this far short of one who is across its way, so that there is room to go round him
const STOPS = 1;        // it stands before him from this near to there on…
const PATIENCE = 2;     // …and lays a new way once it has stood there so many seconds
const ASIDE = [14, 20, 28, 36]; // how far one that makes way for another looks for a place, the nearest first…
const ASIDES = 12;      // …so many ways round…
const ASKS = 0.5;       // …and how often
const NARROW = 0.55;    // and one drives by a wall or a house of your base with this share of its own on either side of it
const OFF_GROUND = 4;   // one that stands this far over the ground is on a roof: nothing drives to it or from it…
const FOOT = 23;        // …but on your base's wall, a rig works from the foot of its bastion, this far out from its middle
const WAYS = [0, 45, -45, 90, -90].flatMap((aside) => [0, 0.9, -0.9, 1.8, -1.8, 2.7].map((round) => [round, aside])); // how a rig comes at its patient: from this far round it, by way of a point this far aside

const _at = new Vector3(), _near = [], _up = new Vector3(), _fwd = new Vector3(), _right = new Vector3(), _basis = new Matrix4();
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const flat = (e, x, z) => hypot2(e.flight.position.x - x, e.flight.position.z - z);

// ---------- driving ----------

/** How far the nose, the tail and the sides of one that drives stand from its middle. */
export const footOf = (ship) => ship.plan.radius * LONG;
/** Where one that drives is going: the points still ahead of it on its `way`, what it turns to `face` once there, its `speed` and heading (`yaw`, null till it is first asked); who it stands before (`by`), and for how long (`waits`). */
const drives = () => ({ way: [], face: null, speed: 0, yaw: null, by: null, waits: 0 });
const halt = (drive) => { drive.way.length = 0; drive.face = null; };
const arrived = (drive) => drive.way.length === 0 && drive.face === null;

/** The radius that one who stands on the ground takes up there: its own, or its plan's `ground` for a body that is longer than that. */
const roomOf = ({ plan }) => plan.ground ?? plan.radius;
/** Whether `ship` stands on the ground itself. */
const onGround = (ship, terrain) => Math.abs(ship.flight.position.y - ship.plan.foot - terrain.surfaceAt(ship.flight.position.x, ship.flight.position.z)) < OFF_GROUND;

/** Whether `ship` can stand at (x, z): dry level ground, clear of whatever is solid there and of all else that stands on it. */
function fits(sim, ship, x, z) {
  const { terrain } = sim;
  for (const e of sim.enemies) if (e !== ship && e.alive && e.grounded && flat(e, x, z) < (roomOf(e) + ship.plan.radius) * ROOM) return false;
  const y = terrain.surfaceAt(x, z), room = ship.plan.radius * ROOM;
  if (terrain.open && !terrain.open(x, z, ship.plan.radius * NARROW)) return false; // your base's own walls and houses
  _near.length = 0;
  for (const s of sim.obstacleGrid.query(_at.set(x, y + room * 0.5, z), room, _near)) if (s.alive && s.pos.distanceTo(_at) < s.radius + room) return false;
  return !terrain.liquidAt(x, z) && level(terrain, x, z);
}
const level = (terrain, x, z) => terrain.normalAt(x, z, _up).y >= DRIVE.level;
/**
 * Whether `ship` can drive straight from (ax, az) to (bx, bz), and turn there. The ground is looked at on past the end, as
 * far as its nose goes, and all round it; by its height from one look to the next too, since the floor of a crack is level.
 */
function clearWay(sim, ship, ax, az, bx, bz) {
  const { terrain } = sim, far = hypot2(bx - ax, bz - az), long = footOf(ship), n = Math.ceil(far / STRIDE);
  if (n === 0) return true;
  for (let i = n; i > 0; i--) if (!fits(sim, ship, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
  const ux = (bx - ax) / far, uz = (bz - az) / far, end = terrain.surfaceAt(bx, bz);
  for (let d = 0, last = terrain.surfaceAt(ax, az); d < far + long;) {
    const step = Math.min(STRIDE, far + long - d);
    d += step;
    const y = terrain.surfaceAt(ax + ux * d, az + uz * d);
    if (Math.abs(y - last) > step * STEEP) return false;
    last = y;
  }
  for (let k = 0; k < ROUND; k++) {
    const x = bx + Math.sin((k / ROUND) * 2 * Math.PI) * long, z = bz + Math.cos((k / ROUND) * 2 * Math.PI) * long;
    if (!level(terrain, x, z) || Math.abs(terrain.surfaceAt(x, z) - end) > long * STEEP) return false;
  }
  return level(terrain, bx + ux * long, bz + uz * long);
}

/** How far `ship` can drive on from (x, z) by (ux, uz), `left` at the most, short of one who stands on the ground across it: he goes into its drive's `by` once it is at him. */
function roomAhead(sim, ship, x, z, ux, uz, left) {
  const d = ship.ai.drive;
  let least = left, who = null;
  for (const e of sim.enemies) {
    if (e === ship || !e.grounded || !e.alive || e.under) continue;
    const dx = e.flight.position.x - x, dz = e.flight.position.z - z, on = dx * ux + dz * uz, keeps = (roomOf(e) + ship.plan.radius) * ROOM - GRAZE;
    if (on <= 0 || on - keeps - SPARE >= least) continue;
    const across = dx * uz - dz * ux;
    if (Math.abs(across) >= keeps) continue;
    const gap = on - Math.sqrt(keeps * keeps - across * across);
    if (gap < left && gap - SPARE < least) { least = gap - SPARE; who = e; }
  }
  d.by = who && least < STOPS ? who : null;
  return least > 1e-3 ? least : 0;
}

/** How far (x, z) is from what is left of the way of `ship`. */
function offWay(ship, x, z) {
  let { x: ax, z: az } = ship.flight.position, least = Infinity;
  for (const b of ship.ai.drive.way) {
    const dx = b.x - ax, dz = b.z - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    least = Math.min(least, hypot2(x - ax - k * dx, z - az - k * dz));
    ax = b.x; az = b.z;
  }
  return least;
}
/** The nearest place `ship` can pull aside to, off the way of `by`, or null. */
function asideOf(sim, ship, by) {
  const { x, z } = ship.flight.position, off = (by.plan.radius + ship.plan.radius) * ROOM;
  for (const far of ASIDE) for (let k = 0; k < ASIDES; k++) {
    const a = (k / ASIDES) * 2 * Math.PI, to = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far };
    if (offWay(by, to.x, to.z) >= off && clearWay(sim, ship, x, z, to.x, to.z)) return to;
  }
  return null;
}
/**
 * What `ship` does before one who stands on its way: it waits, and if he stays it gives up its way: 'anew', it is to lay another.
 * Of two that wait for each other the one that came later makes way at once: 'aside', it is on its way off the other's. Else null.
 */
function givesWay(ship, sim, dt) {
  const d = ship.ai.drive, { by } = d;
  if (!by) return null;
  const aside = by.ai?.drive?.by === ship && ship.id > by.id && d.waits % ASKS < dt ? asideOf(sim, ship, by) : null;
  if (!aside && d.waits < PATIENCE) return null;
  halt(d);
  if (!aside) return 'anew';
  d.way.push(aside);
  return 'aside';
}

/**
 * Drives `ship` for `dt`: turns it to its way, ahead or astern, whichever is nearer, and along it, no nearer to any who
 * stands on the ground than they keep apart, then to what it is to
 * face; stands it upright on the ground there, `sink` deep, and gives it the speed it has, which what aims at it reads.
 */
export function stepDrive(ship, sim, sink, dt) {
  const { terrain } = sim, d = ship.ai.drive, f = ship.flight, p = f.position, to = d.way[0] ?? d.face;
  const { by } = d;
  d.by = null;
  if (!to) {
    d.speed = d.waits = 0;
    f.velocity.set(0, 0, 0);
    return;
  }
  d.yaw ??= Math.atan2(-forwardOf(f.quaternion, _fwd).x, -_fwd.z);
  const high = ship.plan.foot - sink; // its middle stands this far up its own upright, so off its foot on a slope: it is its foot that drives
  let x = p.x - ship.up.x * high, z = p.z - ship.up.z * high;
  const dx = to.x - x, dz = to.z - z, left = hypot2(dx, dz), most = DRIVE.turn * dt;
  let off = wrap(Math.atan2(-dx, -dz) - d.yaw);
  if (d.way.length > 0 && Math.abs(off) > Math.PI / 2) off = wrap(off + Math.PI);
  d.yaw += Math.min(most, Math.max(-most, off));
  f.velocity.set(0, 0, 0);
  if (d.way.length === 0) {
    if (Math.abs(off) <= most) d.face = null;
  } else if (Math.abs(off) < 0.3) {
    const room = left > 1e-6 ? roomAhead(sim, ship, x, z, dx / left, dz / left, left) : 0;
    d.speed = Math.min(DRIVE.speed, d.speed + DRIVE.gather * dt, Math.sqrt(2 * DRIVE.gather * left) + 1, room < left ? Math.sqrt(2 * DRIVE.gather * room) : Infinity);
    const go = Math.min(room, d.speed * dt);
    if (left > 1e-6) {
      x += (dx / left) * go;
      z += (dz / left) * go;
      f.velocity.set((dx / left) * d.speed, 0, (dz / left) * d.speed);
    }
    if (left - go < 1e-3) {
      d.way.shift();
      d.speed = 0;
    }
  } else d.speed = 0;
  d.waits = d.by && d.by === by ? d.waits + dt : 0;
  // Upright on the slope under it: the mean of the ground's normals under its nose and its tail.
  const nx = -Math.sin(d.yaw), nz = -Math.cos(d.yaw), long = footOf(ship);
  terrain.normalAt(x + nx * long, z + nz * long, ship.up);
  ship.up.add(terrain.normalAt(x - nx * long, z - nz * long, _up)).normalize();
  _fwd.set(nx, 0, nz).addScaledVector(ship.up, -(nx * ship.up.x + nz * ship.up.z)).normalize();
  _right.crossVectors(_fwd, ship.up);
  f.quaternion.setFromRotationMatrix(_basis.makeBasis(_right, ship.up, _fwd.negate()));
  p.set(x, terrain.surfaceAt(x, z), z).addScaledVector(ship.up, high);
}

// ---------- the rocket carrier ----------

/** A rocket carrier's state: its salvo's (rocketsalvo.js), and `home` its first place. */
export const carrierState = (rng) => ({ ...salvoState(rng.range(1, 3)), home: null, drive: drives() });

export function rocketcarrier(ship, sim, dt, helm) {
  const { ai } = ship, count = ship.plan.guns.length;
  ai.timer = Math.max(0, ai.timer - dt);
  if (ai.mode === 'stow') {
    if (stepSalvo(ai, ROCKETS, count, dt) === 'packed') moveOn(ship, sim);
    return helm.HOLD;
  }
  if (ai.mode === 'pack' && givesWay(ship, sim, dt) === 'anew') moveOn(ship, sim);
  if (ai.mode === 'pack' && (ai.timer > 0 || !arrived(ai.drive) || sim.ordnance.max - sim.ordnance.activeCount < count)) return helm.HOLD;
  const mark = preyOf(ship, sim, helm, 'shot', ROCKETS.reach, ai.mode !== 'pack');
  if (ai.mode === 'pack') {
    if (!mark) return helm.HOLD;
    ai.mode = 'set';
    layPivot(ship, helm.attackAim(ship, sim, 'shot'), ROCKETS.set, ROCKETS.speed, dt, helm);
    return { ...helm.HOLD, act: 'cue' };
  }
  if (!mark) { // gone: it packs up with the rockets it has left
    packUp(ai);
    return helm.HOLD;
  }
  layPivot(ship, helm.attackAim(ship, sim, 'shot'), (1 - ai.up) * ROCKETS.set, ROCKETS.speed, dt, helm);
  const did = stepSalvo(ai, ROCKETS, count, dt);
  if (!did) return helm.HOLD;
  if (did === 'last') {
    ai.timer = restAfter(ship, 'shot', sim.rng.range(...ROCKETS.rest), sim.time, ROCKETS.set) + ROCKETS.stow;
    spend(ship, 'shot');
  }
  return { ...helm.HOLD, act: 'rocket' };
}

/** A carrier loses the rockets it has not fired: it packs up and drives on. */
export function packUp(ai) {
  halt(ai.drive);
  breakSalvo(ai, ROCKETS.stow + 1);
}

/** A carrier drives off to another stand near its first, or stays where it is with no clear way to one. */
function moveOn(ship, sim) {
  const { ai } = ship, p = ship.flight.position;
  ai.home ??= { x: p.x, z: p.z };
  if (!onGround(ship, sim.terrain) || (ship.friendly && sim.enemies.some((r) => r.alive && r.ai.patient === ship))) return; // (one of yours waits for the rig that comes to it)
  for (let k = 0; k < 5; k++) {
    const a = sim.rng.range(0, 2 * Math.PI), d = sim.rng.range(...ROCKETS.move), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
    if (hypot2(x - ai.home.x, z - ai.home.z) > ROCKETS.roam || !clearWay(sim, ship, p.x, p.z, x, z)) continue;
    ai.drive.way.push({ x, z });
    return;
  }
}

// ---------- the repair rig ----------

/** A repair rig's state: `open` how far it is open (0 shut to 1 at work), `patient` whom it mends or goes to, `left` its charges, `spent` how far it has fallen once they are gone, `looked` the ways it has looked at in vain. */
export const rigState = () => ({ mode: 'wait', timer: 1, open: 0, patient: null, left: REPAIR.charges, spent: 0, looked: 0, home: null, drive: drives() });

const isTower = (e) => e.stand?.kind === 'tower';
const hurt = (e) => e.dmg.hull < e.dmg.hullMax * (isTower(e) ? BASE_REPAIR.towerUnder : REPAIR.under);
/** Whether `e` stands where rig `ship` can mend it: still, on its site's ground; one of yours also on your base's wall, and a carrier while it is not driving. */
const inReach = (ship, e, sim) => (ship.friendly ? e !== ship && (!e.ai?.drive || arrived(e.ai.drive)) : !e.ai.drive && onGround(e, sim.terrain));
/** Whether a rig may mend `e`: a gun or a target of its side, on your base what stands there too but for the port, to which no way leads, hurt, with no other rig on it. */
const mendable = (ship, e, sim) => e.alive && e.grounded && e.class === 'structure' && e.friendly === ship.friendly
  && e.stand?.kind !== 'port' && !e.ofGarage && hurt(e) && flat(e, ship.ai.home.x, ship.ai.home.z) <= repairOf(ship).reach && inReach(ship, e, sim) && !sim.enemies.some((r) => r.alive && r.ai.patient === e);

export function repairrig(ship, sim, dt, helm) {
  const { ai } = ship, p = ship.flight.position, { patient } = ai;
  ai.home ??= { x: p.x, z: p.z };
  ai.timer = Math.max(0, ai.timer - dt);
  if (ai.mode === 'spent') {
    ai.spent = Math.min(1, ai.spent + dt);
    return helm.HOLD;
  }
  if (ai.mode === 'fold') {
    ai.open = Math.max(0, ai.open - dt / REPAIR.open);
    if (ai.open === 0) ai.mode = 'wait';
    return helm.HOLD;
  }
  if (ai.mode === 'wait') {
    if (!arrived(ai.drive)) givesWay(ship, sim, dt); // (it pulls aside)
    else if (ai.timer === 0) {
      ai.timer = REPAIR.looks;
      seekPatient(ship, sim);
    }
    return helm.HOLD;
  }
  const calm = isTower(patient) || sim.time - patient.hurtAt >= repairOf(ship).calm;
  if (!patient.alive || (ai.mode === 'mend' ? !calm : !hurt(patient))) { // gone, hit as it is mended, or whole before it began
    giveUpRepair(ai);
    return helm.HOLD;
  }
  if (ai.mode === 'go') {
    if (!arrived(ai.drive)) {
      if (givesWay(ship, sim, dt)) leavesOff(ai);
      return helm.HOLD;
    }
    ai.open = calm ? Math.min(1, ai.open + dt / REPAIR.open) : Math.max(0, ai.open - dt / REPAIR.open);
    if (ai.open < 1) return helm.HOLD;
    ai.left--; // a charge goes in as its torches light
    Object.assign(ai, { mode: 'mend', timer: REPAIR.most });
    return helm.HOLD;
  }
  const { dmg } = patient;
  dmg.hull = Math.min(dmg.hullMax, dmg.hull + dmg.hullMax * (isTower(patient) ? BASE_REPAIR.tower / BASE_REPAIR.most : repairOf(ship).rate) * dt);
  if (dmg.hull === dmg.hullMax || ai.timer === 0) {
    giveUpRepair(ai);
    return helm.HOLD;
  }
  return Math.floor(ai.timer * SPARKS) < Math.floor((ai.timer + dt) * SPARKS) ? { ...helm.HOLD, act: 'weld' } : helm.HOLD;
}

/** A rig leaves off: it folds its arms and looks for another, or with its last charge gone falls still. */
export function giveUpRepair(ai) {
  halt(ai.drive);
  leavesOff(ai);
}
function leavesOff(ai) {
  if (ai.mode === 'spent') return;
  Object.assign(ai, { mode: ai.left > 0 ? 'fold' : 'spent', patient: null, looked: 0 });
}

const LANE_ROUND = [0, 0.6, -0.6, 1.2, -1.2, 2]; // and on your base by its lanes, from this far round it
/** How soon a rig goes to `e`: the most hurt first, but the tower before all else once it is under half. */
const share = (e) => { const left = e.dmg.hull / e.dmg.hullMax; return isTower(e) && left < 0.5 ? -1 : left; };
/** Sends a rig to whom it may mend, the first of them by `share`, looking at one way to one of them each time it is asked. */
function seekPatient(ship, sim) {
  const { ai } = ship, p = ship.flight.position;
  const all = (ship.friendly ? sim.enemies.concat(sim.standing) : sim.enemies).filter((e) => mendable(ship, e, sim)).sort((a, b) => share(a) - share(b));
  if (all.length === 0 || !onGround(ship, sim.terrain)) {
    ai.looked = 0;
    return;
  }
  const { wayTo } = sim.terrain, count = WAYS.length + (wayTo ? LANE_ROUND.length : 0);
  const look = ai.looked++ % (all.length * count), patient = all[Math.floor(look / count)], byLane = look % count - WAYS.length, [round, aside] = byLane < 0 ? WAYS[look % count] : [LANE_ROUND[byLane], 0];
  const { x, z } = patient.flight.position, tower = isTower(patient), side = Math.atan2(p.x - x, p.z - z) + round, out = TOWN_FOOT + ship.plan.radius;
  const foot = tower ? { x: x + Math.sin(side) * out, z: z + Math.cos(side) * out } : { x, z }, by = byLane < 0 ? [] : wayTo(p.x, p.z, foot.x, foot.z) ?? [], near = by.at(-1) ?? p, from = Math.atan2(near.x - x, near.z - z), a = from + round;
  const off = onGround(patient, sim.terrain) ? (RIG_TOOLS * ship.plan.foot) / REPAIR_RIG.foot + patient.plan.radius * ROOM : FOOT + ship.plan.radius * ROOM;
  const spot = tower ? foot : by.length && !onGround(patient, sim.terrain) ? by.pop() : { x: x + Math.sin(a) * off, z: z + Math.cos(a) * off }, way = [spot]; // (one on the wall from where the lane comes nearest it)
  if (flat(ship, spot.x, spot.z) < 3) way.length = 0;
  else if (byLane >= 0) way.unshift(...by);
  else if (aside) way.unshift({ x: (p.x + spot.x) / 2 + Math.cos(from) * aside, z: (p.z + spot.z) / 2 - Math.sin(from) * aside });
  let [ax, az] = [p.x, p.z];
  for (const to of way) {
    if (!clearWay(sim, ship, ax, az, to.x, to.z)) return;
    [ax, az] = [to.x, to.z];
  }
  ai.drive.way.push(...way);
  ai.drive.face = { x, z };
  Object.assign(ai, { mode: 'go', patient });
}
