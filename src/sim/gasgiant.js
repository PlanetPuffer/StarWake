// The gas giant's own rules (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 3): how deep your ship may go into
// its cloud, and its floating works, solid, with the targets and their guards standing on them. Its lightning is in
// hazards.js, what the cloud hides in hazards.js inStorm, and what stops at its level in world.js groundHit.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { RACK, SEATS, UNIT, planWorks, solidsOf, turnOf, worksAt } from '../gen/gasworks.js';
import { GUARD_FROM, standIn } from '../gen/sites.js';
import { GAS } from '../gen/terrain.js';
import { hullOf } from './boss.js';

/**
 * How far under the cloud's level your ship is free to go; past that, `grace` seconds after the alarm, the hull loses `dps` a second, and
 * under `crush` `crushDps`; at `turn` the ship is flown up, by itself, to `crush` again.
 */
export const DEEP = Object.freeze({ free: 60, grace: 2, dps: 4, crush: 160, crushDps: 12, turn: 220 });
const ALARM = 1.1;     // seconds from one sounding of the alarm to the next
const SAY_AGAIN = 12;  // the comms say it again only after this long

/** Your ship's dive: `deep` (seconds past the free cloud, or 0) and `turning` (it is being flown up by itself). */
export const createDive = () => ({ deep: 0, turning: false, alarm: 0, said: -Infinity });

/**
 * `dive` with the ship `depth` under the cloud's level for `dt`: the hull it loses, `alarm()` called as the alarm sounds and
 * `say()` when the comms are to tell you to climb.
 */
export function stepDive(dive, depth, dt, time, { alarm, say }) {
  if (depth >= DEEP.turn) dive.turning = true;
  else if (depth < DEEP.crush) dive.turning = false;
  if (depth <= DEEP.free) {
    dive.deep = dive.alarm = 0;
    return 0;
  }
  if (time - dive.said >= SAY_AGAIN && dive.deep === 0) {
    dive.said = time;
    say();
  }
  dive.deep += dt;
  dive.alarm -= dt;
  if (dive.alarm <= 0) {
    dive.alarm += ALARM;
    alarm();
  }
  if (dive.deep <= DEEP.grace) return 0;
  return (depth > DEEP.crush ? DEEP.crushDps : DEEP.dps) * dt;
}

/** How far from a works' middle its deck, its cells and its landing arm reach, across. */
export const WORKS_REACH = 150;

const hulls = new Map(); // by its top, a works' solids: the same for every one
const hullFor = (top) => hulls.get(top) ?? hulls.set(top, hullOf({ solids: solidsOf(top) })).get(top);

/**
 * The works of the gas giant of `seed` over its cloud's `level`, as the world holds them: `{ all, step(time), stand(ship, i, seat, yaw) }`, `all`
 * of them solid things (as a capital's hull is, see the world's solidHulls), each with its `works` (gen/gasworks.js), swaying as they are drawn.
 * `id()` gives each its own.
 */
export function createWorks(seed, level, id) {
  const pose = {}, riders = [];
  const all = planWorks(seed).map((works) => {
    const hull = hullFor(works.top);
    return {
      id: id(), role: 'works', works, alive: true, friendly: false, arrival: 0, radius: WORKS_REACH, plan: { radius: WORKS_REACH }, hull, dmg: null, mount: null,
      flight: { position: new Vector3(), velocity: new Vector3(), quaternion: new Quaternion() },
      parts: [], hung: RACK.hooks.map(() => true), targets: [], hurt: { by: -1, at: -Infinity }, // its guards' (worksguard.js): its rack's hooks, what they hold it for, and who last hurt them
    };
  });
  for (const w of all) w.all = all;
  /** Every works, and all that stands on one, where it is at `time`. */
  function step(time) {
    for (const w of all) {
      worksAt(w.works, time, pose);
      w.flight.position.set(pose.x, level + pose.y, pose.z);
      turnOf(pose, w.flight.quaternion);
    }
    for (const r of riders) carry(r);
  }
  function carry({ ship, on, at, turn }) {
    const { position, quaternion } = on.flight;
    ship.flight.position.copy(at).applyQuaternion(quaternion).add(position);
    ship.flight.quaternion.copy(quaternion).multiply(turn);
    ship.up.set(0, 1, 0).applyQuaternion(quaternion);
  }
  step(0);
  return {
    all, step,
    /** Where seat `seat` of works `i` is now. */
    seatAt: (i, seat, out) => out.fromArray(SEATS[seat].at).multiplyScalar(UNIT).applyQuaternion(all[i].flight.quaternion).add(all[i].flight.position),
    /** `ship`, a ground target standing `foot` over its middle's foot, stands on seat `seat` of works `i` from now on, facing `yaw`. */
    stand(ship, i, seat, yaw, foot) {
      const at = new Vector3().fromArray(SEATS[seat].at).multiplyScalar(UNIT);
      at.y += foot;
      ship.stoodOn = all[i];
      if (ship.objective) all[i].targets.push(ship);
      const rider = { ship, on: all[i], at, turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw) };
      riders.push(rider);
      carry(rider);
    },
  };
}

const GUARDS = 6; // the most there are: about what the decks have room for beside the targets
/**
 * Who stands where on `count` works, as `[{ i, seat, role, guard }]`: the required targets `roles` dealt round the works in turn, then on
 * the seats left up to GUARDS guards, each works' flak first. From `seed`, in a stream of its own.
 */
export function dealSeats(seed, count, roles, sector) {
  const r = createRng(seed).fork('gas seats'), free = Array.from({ length: count }, () => shuffled(r, SEATS.map((_, s) => s)));
  const out = roles.map((role, k) => ({ i: k % count, seat: free[k % count].pop(), role, guard: false }));
  const open = Object.keys(GUARD_FROM).filter((role) => role !== 'flak' && GUARD_FROM[role] <= sector);
  const guards = [];
  for (let k = 0; k < SEATS.length; k++) for (let i = 0; i < count && guards.length < GUARDS; i++) {
    const seat = free[i][k], role = k === 0 && sector >= GUARD_FROM.flak ? 'flak' : open.length ? r.pick(open) : null;
    if (seat !== undefined && role) guards.push({ i, seat, role, guard: true });
  }
  for (let i = 0; i < count; i++) standIn(guards.filter((g) => g.i === i), sector, GAS, r);
  return [...out, ...guards];
}

function shuffled(r, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
