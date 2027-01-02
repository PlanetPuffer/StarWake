// The Garage's vehicles in an attack on your base (the ground war's design, §13d and 13e): at the alarm they drive out of its gate to posts before the wall,
// fight there as their kind does in a battle (vehicles.js), go in to be mended and come out again, go round to the side the next wave lands on, and drive home
// when it is over. The ways are garageways.js's, laid a piece a step so that no frame waits. All who are on the way go by one clock: where one has to wait
// (a foe across its way, the gate shut before it) they all do, so what was laid clear of the others stays so. basefight.js steps it.
import { Quaternion, Vector3 } from 'three';
import { inWall } from '../gen/baseplan.js';
import { GARAGE, HALL, hallEnd } from '../gen/garageplan.js';
import { BAY_QUICK, HEAVY, garageKept, garageOf } from './base.js';
import { LEVEL_FIRE, LEVEL_HULL } from './baseguns.js';
import { COLUMNS, DRIVE, LEAF, backOff, bodyOf, meets, mendingStands, parkedAt, postFor, postedAt, rollingHome, rollingOut, standing, throughGate, touch, wayAlong, wayHome, wayOut } from './garageways.js';
import { hypot2 } from './hypot.js';
import { easePivot } from './pivots.js';
import { spotted } from './spotted.js';
import { SMALLER } from './smallforce.js';
import { VEHICLES, createVehicles } from './vehicles.js';

/**
 * The repair bay by its level: how many `quick` repairs it has a battle, the whole hull in `takes` s; what one after those takes (`timed`, s) to `to` of the hull; how many are in it `at` once. One turns home at `home` of its
 * hull, never more than half of those that live at a time; and to be sent on again it is no nearer than `quiet` to a foe on the ground (units).
 */
export const BAY = Object.freeze({ quick: BAY_QUICK, takes: 3, timed: [30, 20, 12], to: 0.7, at: [1, 2, 2], home: 1 / 3, quiet: 230 });
/** Which repair one gets that comes in with `left` quick ones left: `had` whether it has had one, `without` how many others that live have had none. One is kept for each of those before anyone has a second. */
export const mendsBy = (left, had, without) => (left > (had ? without : 0) ? 'quick' : 'timed');

/**
 * What a shot of each is worth over its own numbers (vehicles.js) before what the base's fire is worth (baseguns.js BASE_FIRE), as GUNS has it of the guns; what flies takes `air` of its own numbers' harm. How many times its hull a
 * light one and a heavy one has for the attack: so little that one or two of six are lost in a siege though the attackers go for the guns first, and enough that they still save a weak pilot's base (at 0.8 they no longer did); a heavy one has far more of its own, though the raiders sent at them take it for two.
 */
export const FIRE = Object.freeze({ tank: 1, flaktank: 0.4, siegegun: 0.6, rack: 0.6, shield: 0.5, arcgun: 0.6, greatrockets: 0.4 });
export const AIR = Object.freeze({ tank: 0.5, flaktank: 1.5, siegegun: 0.5, rack: 0.5, shield: 0.5, arcgun: 0.75, greatrockets: 0.5 });
export const STOUT = Object.freeze({ light: 0.95, heavy: 0.72 });

/** What of theirs each goes for, in turn: whom you have hit, who drives or walks, a dropship that is down. */
const PREY = Object.freeze(['hit', 'foe', 'ship']), NOTHING = Object.freeze([]);
const JOBS = Object.freeze({ tank: PREY, siegegun: PREY, rack: PREY, flaktank: NOTHING, shield: NOTHING, arcgun: NOTHING, greatrockets: NOTHING });
const TURRETS = new Set(['tank', 'flaktank', 'arcgun']); // these fight from the road too, where they are held up on it
const LOOK = 0.5;                                  // s between two looks for foes, and for one's way being free
const SHIFTS = Object.freeze({ by: [10, 2, 13, 5], fast: 5, every: 3.5, hit: 2 }); // one that has been hit within `hit` s goes so far back toward the wall, or out again, so fast, and stands so long there at least
const SETTLES = 3.2, FOLDS = 1.2;                  // s before one leaves its post in which it is back on it, its guns lying for the way; and how long those take
const TURN = 1.4;                                  // radians a second at its post
const NEAR_GATE = 62, SOON = 1.4, STUCK = 14;      // units: a foe this near shuts the gate before whoever wants it; s before one comes to it that it opens; and how long all of them wait at the most for a foe across their way
const CLEAR = 9, AHEAD = 1.2;                      // units they keep off a foe on their way, looked for so far on (s)
const GOES_ON = 8;                                 // …before they go on in spite of it, for so long
const EASES = 0.5;                                 // s they take to stop, all of them, or go on
const TRIES = 3;                                   // times the way home is laid for one that found none
const SAYS = 9;                                    // s between two lines about them
const FAR = 1e4;                                   // units: one that another raider is at counts as so much further off
const PUSH = 0.6, FURTHEST = 60;                   // units a wreck in the way is pushed on at a time, and at the most
const UP = new Vector3(0, 1, 0), _turn = new Quaternion(), _lies = new Quaternion(), _ahead = new Vector3(), _x = new Vector3(1, 0, 0), _z = new Vector3(0, 0, 1), _on = {}, _then = {};

const GC = Math.cos(GARAGE.yaw), GS = Math.sin(GARAGE.yaw);
/** Whether (x, z) is under the roof of the Garage at `level`. */
function indoors(level, x, z) {
  const dx = x - GARAGE.x, dz = z - GARAGE.z, u = dx * GC - dz * GS, v = dx * GS + dz * GC;
  return u > HALL.x - HALL.side && u < hallEnd(level) + HALL.side && v > HALL.back && v < HALL.front + 4;
}
/** Whether (x, z) is inside the wall or in the gate: there is no room there beside one that drives. */
function narrow({ x, z }) {
  const [out, by] = throughGate(x, z);
  return inWall(x, z) || (Math.abs(by) < 24 && Math.abs(out) < 24);
}
/** A run that is one place all along. */
const stands = (pose, body) => ({ body, leaves: 0, arrives: 0, way: { lasts: 0, gate: [Infinity, -Infinity], at: (_, out) => Object.assign(out, pose, { going: false }) } });

/**
 * The vehicles of `base`, its Garage's `line` (base.js garageLine), that stand ready as an attack on it begins; null with none, or no Garage that stood as it began. `world`: `{ sim, emit, own(make, kind, times, x, z, yaw) (one made of yours, with `times` its hull), arms, open(from, to, except), growth }` (world.js
 * placeBaseFight); `side()`: the landing ground the wave that is on comes down on, or null while none is known; `whole()`: whether the Garage stands; `gated()`: whether the section of wall with their gate does; `from`: the
 * attack's record of them, where it is fought above and below (see `kept`).
 */
export function createGarageFight(world, { base, line, side, whole, gated, from = null, rng }) {
  const garage = garageOf(base);
  if (!garage || (garage.broken && !from) || !line.some((v) => v.ready && !v.broken)) return null;
  const { sim, emit } = world, { level } = garage, bay = (garage.bay ?? 1) - 1, stood = new Map(standing(level, line).map(({ i, stand }) => [i, stand])), marks = [], prey = [];
  const minds = createVehicles({ sim, emit, spent() {}, drawn: null, vehicle: null, arms: led(world.arms), clear: world.open }, {
    ground: {
      ways: [], lane: () => null, closes: () => null, route: () => null, tall: () => false, marks, jobOf: (kind) => JOBS[kind], atGoal: PREY, reached() {}, halt: () => 0, size: SMALLER,
      prey, pace: () => 0, mute: (v) => !fights(v.car),
    }, rng: rng.fork('fire'), stalkers: new Set(), squad: () => [],
  });
  let t = 0, rate = 1, held = 0, free = 0, leaves = 0, lift = 1, looks = 0, quick = from?.quick ?? BAY.quick[bay], roll = null, back = null, all = null, over = false, now = 0, said = -Infinity, told = false; // `free`: s they go on in spite of all; `roll`: what is being laid; `back`: the way home of those at their posts, till nobody still on the way out is in it; `all`: when the last of them was home; `now`: when what is laid begins

  const cars = line.flatMap((v, i) => {
    if (!v.ready || v.broken || !stood.get(i)) return [];
    const stand = stood.get(i), pose = parkedAt(level, stand, v.id), k = v.level - 1, was = from?.cars.find((c) => c.i === i) ?? null;
    const ship = world.own(v.make, v.id, VEHICLES[v.id].hull * STOUT[HEAVY.includes(v.id) ? 'heavy' : 'light'] * LEVEL_HULL[k] * world.growth.hull, pose.x, pose.z, pose.yaw + Math.PI), { plan } = ship;
    Object.assign(ship.ai, { power: FIRE[v.id] * LEVEL_FIRE[k] * world.growth.damage });
    ship.dmg.hull = ship.dmg.hullMax * (was ? was.hull : v.hull ?? 1);
    const mind = minds.enlist(v.id, ship, plan), body = bodyOf(v.id), hurts = ship.struckHull;
    // `at`: 'in' (parked, it has not left), 'out', 'post', 'home', 'bay', 'along' (to another side), 'parked' (home for good), 'down'; `run`: the way it is on or was on last; `by`, `to`: how far back from its post it stands, and goes; `place`: its stand in the bay; `had`: quick repairs it has had; `mended`: it was in the bay since it last stood at its post; `lifts`: it is on its way off the lift or onto it; `asked`: till when it is asked back to its post, out of another's way
    const c = { i, id: v.id, make: v.make, v: mind, ship, body, foot: plan.foot, stand, post: null, pose: { ...pose, far: 0 }, run: stands(pose, body), at: 'in', by: 0, to: 0, step: 0, rests: 0, place: null, had: was?.had ?? 0, mend: null, mended: false, lifts: false, tries: 0, wish: null, asked: -Infinity, speed: 0, moved: null };
    ship.struckHull = (...hit) => (ship.hidden ? 0 : hurts ? hurts(...hit) : hit[0]); // (nothing gets at one under the Garage's roof)
    mind.car = c;
    return [c];
  });
  const alive = (c) => c.at !== 'down', fighting = (c) => alive(c) && c.at !== 'home' && !c.ship.hidden && !inWall(c.pose.x, c.pose.z), living = () => cars.reduce((n, c) => n + alive(c), 0), away = (c) => ['home', 'bay'].includes(c.at) || (c.at === 'out' && c.mended);
  /** Whether `c` is to stand at its post, folded: it is about to leave it, or is in the way of another that is. */
  const called = (c) => Boolean(c.wish?.sent) || sim.time < c.asked;
  /** Whether `c` is in the middle of a shot or a salvo. */
  const busy = ({ v }) => Boolean(v.salvo && v.salvo.mode !== 'pack') || v.lit > 0;
  /** Whether `c` fires: from its post, and one with a turret from the road where they are held up on it. */
  const fights = (c) => (c.at === 'post' ? !called(c) : !over && rate === 0 && c.run.way.lasts > 0 && TURRETS.has(c.id) && !narrow(c.pose));

  /** `arms` for who stands: what they lob is laid where whoever drives will be as it comes down. */
  function led(arms) {
    const to = new Vector3(), lead = (ship, at, flies) => {
      const e = minds.list.find((v) => v.ship === ship)?.aim?.e;
      return e && at.distanceTo(e.flight.position) < 40 ? to.copy(at).addScaledVector(e.flight.velocity, flies) : at;
    }, flat = (from, at, { shot, loft }) => hypot2(at.x - from.x, at.z - from.z) / (shot * Math.cos(loft));
    return {
      ...arms,
      lob: (ship, from, at, flies, st) => arms.lob(ship, from, lead(ship, at, flies).clone(), flies, st),
      rocket: (ship, n, from, dir, at, st) => arms.rocket(ship, n, from, dir, at && lead(ship, at, flat(from, at, st) + 1), st),
      great(ship, from, dir, at, foe, st) { // (it looks for the thickest of them as it fires, so `at` is where one of them is now)
        const e = marks.find((m) => m.e.alive && hypot2(m.e.flight.position.x - at.x, m.e.flight.position.z - at.z) < 1)?.e;
        arms.great(ship, from, dir, e ? to.copy(at).addScaledVector(e.flight.velocity, flat(from, at, st)) : at, foe, st);
      },
    };
  }

  // ---------- where they are ----------

  function stand(c, pose) {
    const { x, y, z, yaw, pitch, roll } = pose, f = c.ship.flight;
    f.position.set(x, y + c.foot, z);
    // (its nose is the way `yaw` looks, a ship's its -z)
    f.quaternion.setFromAxisAngle(UP, yaw + Math.PI).multiply(_lies.setFromAxisAngle(_x, pitch)).multiply(_turn.setFromAxisAngle(_z, -roll));
    if (c.pose !== pose) Object.assign(c.pose, pose);
    c.ship.hidden = indoors(level, x, z) && c.at !== 'bay';
  }
  /** Those on the way over `dt`: each where its run has it at `t`, and at its end there. */
  function drive(c, dt) {
    const { pose } = c, { x, z } = pose;
    c.run.way.at(t - c.run.leaves, pose);
    stand(c, pose);
    c.speed = dt > 0 ? hypot2(pose.x - x, pose.z - z) / dt : 0;
    c.moved = dt > 0 ? [(pose.x - x) / dt, (pose.z - z) / dt] : null;
    if (t >= c.run.arrives) arrive(c);
  }
  function arrive(c) {
    c.speed = 0;
    c.moved = null;
    if (c.at === 'home') return void (over ? Object.assign(c, { at: 'parked' }) : (c.at = 'bay'));
    Object.assign(c, { at: 'post', by: 0, to: 0, rests: SHIFTS.every, mended: false });
    c.v.yaw = c.post.yaw + Math.PI;
  }
  /** `c` as it stands `by` units back from its post. */
  const shifted = (c, by) => stands(backOff(level, c.post, c.id, by, { ...c.pose }), c.body);
  /** At its post one faces as what it fires has it (vehicles.js turns `v.yaw`), and after a hit goes a little back or out again, but not while it stands to fire, nor into the way of one that goes by. */
  function hold(c, dt) {
    const { v, pose, ship } = c, leaving = called(c), firm = !leaving && (v.stands || (c.id === 'siegegun' && ship.ai.out > 0));
    c.rests = Math.max(0, c.rests - dt);
    if (leaving) c.to = 0;
    else if (!firm && c.rests === 0 && c.by === c.to && sim.time - ship.hurtAt < SHIFTS.hit) {
      const to = SHIFTS.by[c.step++ % SHIFTS.by.length], there = shifted(c, to);
      if (!cars.some((o) => o !== c && onWay(o) && meets(there, t, o.run, t))) c.to = to;
      c.rests = SHIFTS.every;
    }
    const was = c.by, face = leaving || !['siegegun', 'greatrockets', 'shield'].includes(c.id) ? c.post.yaw : null;
    if (!firm && c.by !== c.to) c.by += Math.sign(c.to - c.by) * Math.min(Math.abs(c.to - c.by), SHIFTS.fast * dt);
    if (face !== null) { const off = Math.atan2(Math.sin(face + Math.PI - v.yaw), Math.cos(face + Math.PI - v.yaw)); v.yaw += Math.sign(off) * Math.min(Math.abs(off), TURN * dt); }
    c.speed = dt > 0 ? Math.abs(c.by - was) / dt : 0;
    c.moved = c.speed ? [(-Math.sin(c.post.out) * (c.by - was)) / dt, (-Math.cos(c.post.out) * (c.by - was)) / dt] : null;
    pose.far -= c.by - was;
    if (c.by !== was || Math.abs(Math.cos(pose.yaw - v.yaw) + 1) > 1e-9) { pose.yaw = v.yaw - Math.PI; backOff(level, c.post, c.id, c.by, pose); stand(c, pose); }
  }
  /** Its guns lie for the way, and its wall of light is down, while it is not to fight. */
  function fold(c, dt) {
    const { ship, v } = c;
    if (v.wall) v.wall.up = false;
    ship.ai.out = Math.max(0, ship.ai.out - dt / FOLDS);
    if (c.at !== 'in' && c.at !== 'parked') for (let k = 0; k < ship.plan.pivots.length; k++) easePivot(ship, k, _ahead.set(0, 0, -1).applyQuaternion(ship.flight.quaternion), dt);
  }

  /** `c` was destroyed: it lies where it fell, and is out for the rest of the attack. */
  function fell(c) {
    Object.assign(c, { at: 'down', wish: null, mend: null, speed: 0, moved: null, run: stands({ ...c.pose }, c.body) });
    emit({ type: 'garage', what: 'lost', id: c.ship.id, kind: c.id, pos: c.ship.flight.position.clone(), left: living() });
  }
  /** A wreck in the way of one that drives is pushed out of it: off to the side it lies on, or on ahead where the way is narrow (the gate, the yard). */
  function push(c) {
    for (const w of cars) {
      if (w.at !== 'down' || !touch(c.pose, c.body, w.pose, w.body, 0.2)) continue;
      const s = Math.sin(c.pose.yaw), k = Math.cos(c.pose.yaw), dx = w.pose.x - c.pose.x, dz = w.pose.z - c.pose.z, on = c.moved && c.moved[0] * s + c.moved[1] * k < 0 ? -1 : 1;
      const aside = dx * k - dz * s >= 0 ? 1 : -1, [x, z] = narrow(c.pose) ? [s * on, k * on] : [k * aside, -s * aside];
      for (let by = 0; by < FURTHEST && touch(c.pose, c.body, w.pose, w.body, 0.2); by += PUSH) { w.pose.x += x * PUSH; w.pose.z += z * PUSH; }
      backOff(level, { x: w.pose.x, z: w.pose.z, out: 0 }, w.id, 0, w.pose);
      w.run = stands({ ...w.pose }, w.body);
    }
  }

  // ---------- the gate ----------

  const wants = (c, soon) => t >= c.run.leaves + c.run.way.gate[0] - soon && t <= c.run.leaves + c.run.way.gate[1], onWay = (c) => c.run.way.lasts > 0 && alive(c) && t < c.run.arrives;
  /** Whether a foe on the ground is by the gate. */
  const foeAtGate = () => marks.some(({ e, kind }) => { if (kind === 'ship' || !e.alive) return false; const [out, by] = throughGate(e.flight.position.x, e.flight.position.z); return hypot2(out, by) < NEAR_GATE; });
  let foes = false; // …as last looked
  function gate(dt) {
    const through = cars.some((c) => onWay(c) && wants(c, 0) && t > c.run.leaves), open = through || ((!foes || free > 0) && cars.some((c) => onWay(c) && wants(c, SOON))), to = open ? LEAF.open : all && t >= all.over ? 0 : LEAF.shut, most = ((LEAF.open - LEAF.shut) / DRIVE.gate) * dt;
    leaves += Math.min(most, Math.max(-most, to - leaves));
  }
  /** The lift goes down before one that leaves it, and for one that comes to it as that sets out; up again behind the one and under the other. */
  function raise(dt) {
    let to = 1;
    for (const c of cars) if (alive(c) && c.lifts && onWay(c)) {
      c.run.way.at(t - c.run.leaves, _then);
      if (c.at === 'home' || _then.lift < 1) to = Math.min(to, c.at === 'home' && t < c.run.leaves + DRIVE.lift ? 1 : _then.lift);
    }
    const most = (1.6 * dt) / DRIVE.lift;
    lift += Math.min(most, Math.max(-most, to - lift));
  }
  /** Whether all of them have to wait: one is stunned, one has a foe across its way, or comes to the gate with a foe by it. */
  function heldUp() {
    for (const c of cars) {
      if (!onWay(c) || t < c.run.leaves) continue;
      if (c.ship.stun > 0) return true;
      if (foes && gated() && !wants(c, 0) && wants(c, SOON)) return true;
      c.run.way.at(t + AHEAD - c.run.leaves, _on);
      for (const { e, kind } of marks) if (e.alive && kind !== 'ship' && hypot2(e.flight.position.x - _on.x, e.flight.position.z - _on.z) < c.body[1] + CLEAR) return true;
    }
    return false;
  }

  // ---------- who goes where ----------

  /** The post of `c` before side `to`: the first there that nobody else has, stands at or lies on, its own if it is one of them; null with none free as yet. */
  function postAt(c, to) {
    const own = COLUMNS[to].findIndex(([s]) => s === c.post?.s), free = (k) => {
      const p = postFor(to, k, c.id);
      return cars.every((o) => o === c || (alive(o) ? o.post?.s !== p.s && o.wish?.post?.s !== p.s : hypot2(o.pose.x - p.x, o.pose.z - p.z) > 26)) ? p : null;
    };
    if (own >= 0) return postFor(to, own, c.id);
    for (let k = 0; k < COLUMNS[to].length; k++) { const p = free(k); if (p) return p; }
    return null;
  }
  const ask = (c, to, { post = c.post, place = null } = {}) => { c.wish = { to, post, place, since: t, way: null, steps: to === 'home' ? wayHome(level, place, c.post, c.id) : to === 'out' ? wayOut(level, c.place, post, c.id) : wayAlong(level, c.post, post, c.id), sent: false }; };
  const quietBy = ({ ship }) => !marks.some(({ e }) => e.alive && e.flight.position.distanceTo(ship.flight.position) < BAY.quiet);
  /** What each that stands somewhere wants now. */
  function wishes() {
    const most = Math.ceil(living() / 2), side0 = side();
    for (const c of cars) {
      if (c.wish) { if (c.wish.to === 'home' && !c.wish.sent && !whole()) c.wish = null; continue; }
      if (c.at === 'bay' && c.mended) {
        const post = postAt(c, side0 ?? 'west') ?? c.post;
        ask(c, 'out', { post });
      } else if (c.at === 'post') {
        const { dmg } = c.ship, gone = cars.filter((o) => alive(o) && o !== c && (away(o) || o.wish?.to === 'home'));
        if (dmg.hull <= dmg.hullMax * BAY.home && whole() && gone.length < most && gone.filter((o) => o.at !== 'out').length < BAY.at[bay]) {
          const taken = cars.filter((o) => o !== c).flatMap((o) => [o.place, o.wish?.place]).filter(Boolean), place = mendingStands(level, c.id, c.stand).find((s) => !occupied.some((o) => same(o, s)) && !taken.some((o) => same(o, s)));
          if (place) { ask(c, 'home', { place }); say('hurt', c); }
        } else if (side0 && !COLUMNS[side0].some(([s]) => s === c.post.s) && quietBy(c)) {
          const post = postAt(c, side0);
          if (post) ask(c, 'along', { post });
        }
      }
    }
  }
  const same = (a, b) => a.on === b.on && a.at[0] === b.at[0], occupied = [...stood].filter(([i]) => !cars.some((c) => c.i === i)).map(([, s]) => s); // (the stands of those that are not ready)
  /** Sends `c` off if its way is laid, it has not begun a salvo, and it meets nobody on it; one that is back from its post into that way goes to its post first. Whether it goes. */
  function sends(c) {
    const { wish } = c;
    if (!wish.way || busy(c)) return false;
    const settles = c.at === 'post' ? SETTLES : 0, run = { way: wish.way, body: c.body };
    for (const o of cars) if (o !== c && alive(o) && meets(run, t + settles, o.run, t)) return false;
    for (const o of cars) if (o !== c && o.at === 'post' && Math.max(o.by, o.to) > 0 && meets(run, t + settles, shifted(o, Math.max(o.by, o.to)), t)) { if (!busy(o)) o.asked = sim.time + 2 * LOOK; return false; }
    c.run = { ...run, leaves: t + settles, arrives: t + settles + wish.way.lasts };
    wish.sent = true;
    return true;
  }
  /** `c`'s run begins. */
  function sets(c) {
    const { to, post, place } = c.wish;
    const lifts = (to === 'home' ? place : c.place)?.on === 'lift';
    c.place = to === 'home' ? place : null;
    Object.assign(c, { at: to, post, wish: null, mended: to === 'out', lifts });
  }
  /** One piece of what is to be laid: the way out at the alarm, home at the end, or the way of whoever has waited longest. */
  function lays() {
    if (roll) {
      const { done, value } = roll.next();
      if (!done) return;
      roll = null;
      if (over) { back = { runs: value.runs.filter((r) => r.leaves < Infinity), k: 0 }; now = t + SETTLES + 0.5; return; }
      now = t;
      for (const run of value.runs) if (run.leaves < Infinity) Object.assign(cars.find((o) => o.i === run.i), { at: 'out', post: run.post, lifts: run.on === 'lift', run: { way: run.way, body: run.body, leaves: run.leaves + now, arrives: run.arrives + now } });
      return;
    }
    if (back) return void clears();
    const next = cars.reduce((a, c) => (c.wish && c.wish.steps && (!a || c.wish.since < a.wish.since) ? c : a), null);
    if (!next) return;
    const { done, value } = next.wish.steps.next();
    if (done) Object.assign(next.wish, { way: value, steps: null });
  }

  /** Those who go home together set out once none of them meets anybody who is still on the way out: one of each looked at a step. */
  function clears() {
    const going = back.runs.filter((r) => alive(cars.find((c) => c.i === r.i))), late = cars.filter((c) => alive(c) && !going.some((r) => r.i === c.i) && onWay(c));
    if (back.k < going.length * late.length) {
      const run = going[Math.floor(back.k / late.length)];
      if (meets(run, now + run.leaves, late[back.k % late.length].run, t)) { now += 1; back.k = 0; } else back.k++;
      return;
    }
    if (now < t + SETTLES) { now = t + SETTLES + 0.5; back.k = 0; return; }
    for (const { i, way, body, stand, leaves: at, arrives } of going) Object.assign(cars.find((c) => c.i === i), { run: { way, body, leaves: at + now, arrives: arrives + now }, wish: { to: 'home', post: null, place: stand, sent: true } });
    all = { over: Math.max(t, ...cars.filter(alive).map((c) => (c.run.arrives < Infinity ? c.run.arrives : 0))) };
    back = null;
  }

  // ---------- the bay ----------

  function mends(c, dt) {
    const { dmg } = c.ship;
    if (!c.mend) {
      if (c.mended) return;
      if (!whole()) return void (c.mended = true); // (it broke as this one drove in: it goes out again as it is)
      const how = mendsBy(quick, c.had > 0, cars.filter((o) => o !== c && alive(o) && o.had === 0).length);
      if (how === 'quick') { quick--; c.had++; }
      c.mend = { how, t: 0, takes: how === 'quick' ? BAY.takes : BAY.timed[bay], adds: Math.max(0, (how === 'quick' ? 1 : BAY.to) - dmg.hull / dmg.hullMax) };
      c.ship.ai.tended = true; // (its fires are put out: render/actors.js)
      emit({ type: 'garage', what: how, id: c.ship.id, kind: c.id, pos: c.ship.flight.position.clone(), left: quick });
      return;
    }
    const m = c.mend, was = m.t, done = () => { c.mend = null; c.mended = true; c.ship.ai.tended = false; };
    if (!whole()) return void done(); // (it drives out as it is)
    m.t = Math.min(m.takes, m.t + dt);
    dmg.hull = Math.min(dmg.hullMax, dmg.hull + dmg.hullMax * m.adds * ((m.t - was) / m.takes)); // (what hits it meanwhile counts)
    if (Math.floor(m.t * 3) !== Math.floor(was * 3)) emit({ type: 'garage', what: 'spark', id: c.ship.id, kind: c.id, how: m.how, pos: c.ship.flight.position.clone() });
    if (m.t < m.takes) return;
    if (dmg.hull > dmg.hullMax * 0.9999) dmg.hull = dmg.hullMax; // whole is whole, for the save
    done();
  }
  function say(what, c) {
    if (sim.time - said < SAYS) return;
    said = sim.time;
    emit({ type: 'garage', what, id: c.ship.id, kind: c.id, pos: c.ship.flight.position.clone(), left: living() });
  }

  // ---------- step by step ----------

  /** Who of theirs is about, on the ground and in the air, a list each that is the same all along. */
  function look() {
    marks.length = prey.length = 0;
    for (const e of sim.enemies) {
      if (!e.alive || e.friendly || e.hidden || e.arrival > 0 || e.mount) continue;
      if (!e.grounded) prey.push(e);
      else if (e.ofLanding) marks.push({ e, kind: spotted(e, sim.time) ? 'hit' : e.lander ? 'ship' : 'foe' });
    }
    foes = foeAtGate();
  }
  /** The attack is over: they come home, those at their posts together, whoever is still on the way after them. */
  function ends() {
    over = true;
    for (const c of cars) if (c.wish && !c.wish.sent) c.wish = null;
  }
  /** …laid once nothing else is; and again, once all have come to where they go, for whoever has come to its post since. With the Garage broken there is no home to go to: they stay. */
  function homeward() {
    if (roll || back || (all && t < all.over)) return;
    const at = cars.filter((c) => c.at === 'post' && !c.wish), kept = new Map(cars.filter((c) => ['bay', 'home', 'parked'].includes(c.at) && c.place).map((c) => [c.i, c.place]));
    if (whole() && at.some((c) => c.tries < TRIES)) {
      for (const c of at) c.tries++; // (one that nobody could let by is asked for again once the rest are home)
      all = null;
      roll = rollingHome(level, state(), { runs: cars.filter((c) => c.at !== 'in' && !kept.has(c.i)).map((c) => ({ i: c.i, post: at.includes(c) ? c.post : null })) }, kept);
    } else all ??= { over: Math.max(t, ...cars.filter(onWay).map((c) => c.run.arrives)) };
  }
  /** The Garage's line as the fight has it now. */
  const state = () => line.map((v, i) => { const c = cars.find((o) => o.i === i); return !c ? v : alive(c) ? { ...v, hull: c.ship.dmg.hull / c.ship.dmg.hullMax } : { ...v, broken: true }; });

  if (from) { // they have been out while you were above: each stands where it would be by now
    const to = side();
    for (const c of cars) {
      const was = from.cars.find((o) => o.i === c.i);
      if (was?.shut) { stand(c, c.pose); continue; }
      if (was?.hull === 0) { const at = was.down ?? postAt(c, to); Object.assign(c.pose, was.down ?? (at && postedAt(level, at, c.id))); stand(c, c.pose); c.at = 'down'; c.run = stands({ ...c.pose }, c.body); c.ship.alive = false; continue; }
      c.post = postAt(c, to);
      if (!c.post) continue;
      c.at = 'post';
      c.v.yaw = c.post.yaw + Math.PI;
      Object.assign(c.pose, postedAt(level, c.post, c.id));
      stand(c, c.pose);
      c.run = stands({ ...c.pose }, c.body);
    }
    sim.enemies.splice(0, sim.enemies.length, ...sim.enemies.filter((e) => e.alive || !e.ofGarage));
    leaves = LEAF.shut;
    told = true;
  }

  return {
    cars, level,
    /** Whether the ship of this id is one of them. */
    has: (id) => cars.some((c) => c.ship.id === id),
    /** …whose navy's make it is of, or null. */
    makeOf: (id) => cars.find((c) => c.ship.id === id)?.make ?? null,
    /** The share of its own harm that a shot of theirs by ship `id` does to what flies: FIRE is for what is on the ground. */
    air(id) { const c = cars.find((o) => o.ship.id === id); return AIR[c.id] / FIRE[c.id]; },
    /**
     * `fights(ship)`: whether that of them is outside the wall and not on its way in to be mended. `prey`: whom of those one of theirs at `from` goes for (a dropship whose squad is broken, a raider sent at them): `was` while that is one, else the nearest,
     * a heavy one as if at half the way, being worth two, and one that is in `taken` only if all are; null with none out.
     */
    fights: (ship) => cars.some((c) => c.ship === ship && fighting(c)),
    prey(from, was = null, taken = NOTHING) {
      let best = null, least = Infinity;
      for (const c of cars) {
        if (!fighting(c)) continue;
        if (c.ship === was) return was;
        const d = c.ship.flight.position.distanceTo(from) / (HEAVY.includes(c.id) ? 2 : 1) + (taken.includes(c.ship) ? FAR : 0);
        if (d < least) [best, least] = [c.ship, d];
      }
      return best;
    },
    /** How many of them live, of how many. */
    get left() { return living(); }, get of() { return cars.length; },
    /** Quick repairs left. */
    get quick() { return quick; },
    /** How far the leaves of their gate stand out (garageways.js LEAF), and how high the lift is (1: up). */
    get gate() { return leaves; }, get lift() { return lift; },
    /** Whether the gate stands open to what flies through it or drives. */
    get open() { return leaves > (LEAF.open + LEAF.shut) / 2; },
    /** …and to a foe that has come to it. */
    get gaping() { return this.open && foes; },
    /** Whether all of them are where they stay. */
    get settled() { return over && all !== null && !roll && t >= all.over && !(whole() && cars.some((c) => c.at === 'post' && c.tries < TRIES)); },
    /** `base` with each as the attack leaves it. */
    keep(b) { return garageKept(b, this.kept); },
    /** …and for the record of one fought above and below: `{ quick, cars: [{ i, hull, had, shut (in a Garage that broke before it was out), down (where it lies, or null) }] }`. */
    get kept() { return { quick, cars: cars.map((c) => ({ i: c.i, hull: alive(c) ? c.ship.dmg.hull / c.ship.dmg.hullMax : 0, had: c.had, shut: c.at === 'in' && !whole(), down: alive(c) ? null : (({ x, y, z, yaw, pitch, roll }) => ({ x, y, z, yaw, pitch, roll }))(c.pose) })) }; },
    /** `ended`: the attack is over. */
    step(dt, ended) {
      if (ended && !over) ends();
      looks -= dt;
      const looked = looks <= 0;
      if (looked) { looks += LOOK; look(); }
      if (!told && !over && side()) { told = true; roll = rollingOut(level, line, side()); emit({ type: 'garage', what: 'out', id: cars[0].ship.id, kind: cars[0].id, pos: cars[0].ship.flight.position.clone(), left: cars.length }); }
      for (const c of cars) if (!c.ship.alive && c.at !== 'down') fell(c);
      if (!whole()) for (const c of cars) if (c.at === 'out' && !c.mended && t < c.run.leaves && ['bay', 'upper'].includes(c.stand.on)) Object.assign(c, { at: 'in', post: null, run: stands({ ...c.pose }, c.body) }); // (shut in under it, for good)
      if (over) homeward();
      else if (looked && !roll) wishes();
      lays();
      if (looked) for (const c of cars.filter((o) => o.wish?.way && !o.wish.sent).sort((a, b) => a.wish.since - b.wish.since)) if (sends(c)) break;
      free = Math.max(0, free - dt);
      const stop = free === 0 && heldUp();
      held = stop ? held + dt : 0;
      if (held > STUCK) [held, free] = [0, GOES_ON];
      rate = Math.min(1, Math.max(0, rate + (stop ? -dt : dt) / EASES));
      const on = dt * rate;
      t += on;
      gate(dt);
      for (const c of cars) {
        if (c.wish?.sent && t >= c.run.leaves) sets(c);
        if (c.at === 'out' || c.at === 'home' || c.at === 'along') { drive(c, on); if (c.moved) push(c); } else if (c.at === 'post') hold(c, dt);
        if (c.at === 'bay') mends(c, dt);
        if (alive(c) && !fights(c)) fold(c, dt);
      }
      raise(dt);
      minds.step(dt);
      for (const c of cars) if (alive(c) && c.moved) c.ship.flight.velocity.set(c.moved[0], 0, c.moved[1]);
    },
  };
}
