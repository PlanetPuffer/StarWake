// Your satellite over Cairn in an attack (docs/superpowers/specs/2026-12-28-satellite-design.md §2, §3 and §5; its measures gen/satplan.js): in space (createSatellite), and as those on the ground have it (createSatelliteFar). While it is whole your ships come sooner and mend at
// its berths (baseshipsup.js), its guns fire on raiders, and their cruiser fires on it before it fires on Cairn (basespace.js, cruiserabove.js). From III you may dock; at IV its great gun fires where you hit, and with nothing hit by you for a while at what your base does: it cripples
// and never kills. The ships' own shot does what it does without one: a base with everything built and level IV wins the 20 to 22 of 24 it is to all the same (tests/basebandssat.test.js).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { wallAt } from '../gen/baseplan.js';
import { GREAT, SAT_PLANS, SAT_SKY, SAT_UNIT, greatDrop } from '../gen/satplan.js';
import { leadTarget } from './ai.js';
import { shipHit } from './boss.js';
import { past } from './berthway.js';
import { GREAT_GUN } from './cruiser.js';

/** What a shot of the cruiser's takes off it, before the sector's scale, as its hull and shield are: so it stands as many at any sector. */
export const STRIKE = 300;
/**
 * By level, I to IV. `hull`, `shield`, before the sector's scale, and whether the shield `mends`; the alert: the first of your ships set out `sets` s after you arrive and are with you in `takes` more (0: they are there), the
 * Medical bay's wait is `bay` of what it is, and the Beacon calls as the tower falls under `beacon`; on the ground so many of your ships `fly` as you arrive; `repair`: s a ship lies in a berth; `dock`: you may.
 */
export const SAT_LEVELS = Object.freeze([
  { hull: 600, shield: 0, mends: false, alert: { sets: 0, takes: 8 }, fly: 2, bay: 0.8, beacon: 0.55, repair: 8, dock: false },
  { hull: 600, shield: 300, mends: false, alert: { sets: 0, takes: 8 }, fly: 4, bay: 0.7, beacon: 0.6, repair: 8, dock: false },
  { hull: 600, shield: 300, mends: true, alert: { sets: 0, takes: 4 }, fly: 6, bay: 0.6, beacon: 0.6, repair: 7, dock: true },
  { hull: 900, shield: 300, mends: true, alert: { sets: 0, takes: 0 }, fly: 8, bay: 0.5, beacon: 0.65, repair: 6, dock: true },
].map(Object.freeze));
/** s without a shot of the cruiser's on it till its shield is back, for a cruiser that fires every `every` s: longer than from one shot to the next, its rams gone too, or it would never break, and shorter than over one that you spoil, however early. In space 33. */
export const shieldBack = (every = GREAT_GUN.every) => 1.65 * every;
/** s its guns, its missiles, its great gun and your dock are out once the Crescent's beams have been on it (crescentbeam.js), whatever took the harm, and its berths let go of who lies in them: the Bloom's own answer to it. With it out their raiders leave it be, and no ship of yours mends there. */
export const SEARED = 35;
/** What a raider's shot does to it, of what it does to you, for each time as tough as in sector 1 it is: so that two of them left alone take some 75 a minute. They wear it down to its `last` and no further: the cruiser breaks it. */
export const SAT_RAIDER = 0.32, LAST = 1;
/** Its guns: `damage` a shot every `every` s at a raider within `reach`, the shot `speed` u/s; `others`: what it does to what is no raider; they turn `turns` rad/s, fire within `aims` of their mark and look for one every `look` s. */
export const SAT_GUNS = Object.freeze({ damage: 8, every: 0.8, reach: 600, speed: 520, others: 1 / 20, turns: 2.4, aims: 0.08, look: 0.25, low: -0.12, high: 1.35 });
/** Its missiles, from III: a salvo of `count` every `every` s. */
export const SAT_MISSILES = Object.freeze({ count: 4, every: 12, damage: 30, reach: 700, speed: 150, turn: 1.9, life: 7 });
/** Your own dock: so near a free berth, slower than `slow` u/s, for `held` s; `gives` of your hull, and all your shield. Within `near` of one you are told of it and within `shows` it is marked, if you need it. */
export const DOCK = Object.freeze({ near: 170, shows: 700, within: 40, slow: 15, held: 3, gives: 0.5 });
/** The great gun: ready at each of `at` s and no sooner than `gathers` s after its last shot; at what you or your wing hit within `lately` s. A shot ready for `waits` s with none of what it goes for hit by you in them is its own to place: at the heaviest of what the base's guns and ships hit within `lately` s; that spoils no shot of the cruiser's. `cruiser`, `dropship`: the share of its hull it takes, and none is left under `least`.
 * On the ground: `vehicle`, of each within `wide` of its mark, and they stand still for `stops` s; never so near a ship of yours as `spares`, nor the wall as `wall`.
 */
export const GREAT_SHOT = Object.freeze({ at: Object.freeze([100, 150, 200]), gathers: 10, lately: 10, waits: 40, cruiser: 0.1, dropship: 0.25, vehicle: 0.5, least: 0.25, turns: 0.9, aims: 0.04, wide: 20, stops: 6, spares: 60, wall: 45 });
/** s till the ground hears what befalls it up there. */
export const HEARD = 3;
const OFF = 60;       // units out from a berth that a ship makes for before it goes in
const CLEAR = 34;     // …flying round the satellite so far clear of it
const HOLDS = 0.72;   // the share of its shot's kick a gun has lost in a tenth of a second

const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion(), _m = new Matrix4();
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const toward = (from, to, by) => from + Math.max(-by, Math.min(by, to - from));
/** What takes `share` of `dmg`'s hull and leaves `least` of it. */
const cripples = (dmg, share, least) => { dmg.hull = Math.max(Math.min(dmg.hull, dmg.hullMax * least), dmg.hull - dmg.hullMax * share); };

/**
 * The record of the satellite at `level` as an attack begins, plain (baseboth.js `sat`): its `hull` and `shield` (null: whole), s `since` a shot of the cruiser's, how many of those `struck` it, the great gun's shots `fired`, when the `last` was and
 * whether one is `ready`, when you last hit what it goes for (`yours`), s till its next `salvo`, whether you have `docked`, whether a ship has `lain` in a berth, and whether its alert has `met` you on the ground.
 */
export const satBegins = (level) => ({ level, broken: false, hull: null, shield: null, since: 0, struck: 0, fired: 0, last: null, ready: false, yours: null, salvo: SAT_MISSILES.every / 2, seared: 0, docked: false, lain: false, met: false });

/**
 * What it is wherever you are in the attack, over Cairn or on its ground, told of as at `place`: its hull and shield, what the cruiser's shots do to it, and when its great gun may fire. `from`: its record as you came, `t` s into the attack.
 * `every`: s from one of their cruiser's shots to the next. `marks(ship)`: what the great gun goes for of what is hit, or null; `clear(mark)`: whether its shot may land there.
 */
function createStation({ sim, emit }, { level, place, from, t, every, marks, clear = () => true }) {
  const as = SAT_LEVELS[level - 1], scale = sim.difficulty.hull, { at: times, gathers, lately, waits, least } = GREAT_SHOT;
  const dmg = { hull: from.hull ?? as.hull * scale, hullMax: as.hull * scale, shield: from.shield ?? as.shield * scale, shieldMax: as.shield * scale };
  const great = SAT_PLANS[level - 1].great && { fired: from.fired, last: from.last ?? -Infinity, ready: from.ready, light: 0, mark: null, markAt: from.yours ?? -Infinity, own: false, base: new Map() }; // (`base`: when its guns and ships last hit each of the force)
  let clock = t, { since, struck, seared } = from, alive = true, told = false;

  function take(harm) {
    const off = Math.min(dmg.shield, harm);
    dmg.shield -= off;
    dmg.hull = Math.max(0, dmg.hull - (harm - off));
  }
  const spare = ({ alive, dmg: d }) => alive && d.hull > d.hullMax * least;
  /** The heaviest of what the base has hit lately that a shot would still hurt and may land on, or null. */
  function ownPick() {
    let best = null;
    for (const [mark, at] of great.base) {
      if (!mark.alive || clock - at > lately) great.base.delete(mark);
      else if ((mark.vital ? mark.vital.some(spare) : spare(mark)) && mark.dmg.hullMax > (best?.dmg.hullMax ?? 0) && clear(mark)) best = mark;
    }
    return best;
  }
  /** How many more of the cruiser's shots it stands: with the last of them it breaks. */
  const stood = () => Math.max(0, Math.ceil((dmg.hull - LAST + dmg.shield) / (STRIKE * scale))); // (all that raiders leave of a hull is as good as gone)
  return {
    as, dmg, scale, great, take,
    get alive() { return alive; },
    get left() { return alive ? stood() : 0; },
    get kept() { return { level, broken: !alive, hull: dmg.hull, shield: dmg.shield, since, struck, seared, ...(great ? { fired: great.fired, last: Number.isFinite(great.last) ? great.last : null, ready: great.ready, yours: Number.isFinite(great.markAt) ? great.markAt : null } : {}) }; },
    /** s it is still out for, seared (SEARED). */
    get seared() { return alive ? seared : 0; },
    /** A shot of the cruiser's, a `design`, lands on it: whether that broke it. `faster`: it fires faster at Cairn from then on (cruiserabove.js). `sears`: it was the Crescent's beam, which puts it out for a while. `share`: of a whole shot, so much lands (half, of a beam fed by one horn). */
    strike(design, faster = false, sears = false, share = 1) {
      if (!alive) return false;
      since = 0;
      if (sears) seared = SEARED;
      struck++;
      const shield = dmg.shield > 0;
      take(STRIKE * scale * share);
      if (stood() > 0) {
        emit({ type: 'yourSat', what: 'struck', design, left: stood(), shield, pos: place.clone(), ...(sears && { sears: true }) });
        return false;
      }
      dmg.hull = 0;
      alive = false;
      emit({ type: 'yourSat', what: 'broken', design, level, faster, pos: place.clone() });
      return true;
    },
    /** `dt` more of the attack, `over` or not. */
    pass(dt, over) {
      clock += dt;
      if (!(seared > 0)) return;
      seared = over ? 0 : Math.max(0, seared - dt);
      if (seared === 0 && alive && !over) emit({ type: 'yourSat', what: 'wakes', pos: place.clone() });
    },
    /** The attack is over, `won` or not. */
    ends(won) {
      if (won && struck > 0 && !told) emit({ type: 'yourSat', what: 'held', pos: place.clone() });
      told = true;
      if (great) great.light = 0;
    },
    /** From III its shield comes back. */
    mends(dt) {
      if (!as.mends || dmg.shield >= dmg.shieldMax || (since += dt) < shieldBack(every)) return;
      dmg.shield = dmg.shieldMax;
      since = 0;
      emit({ type: 'yourSat', what: 'shield', pos: place.clone() });
    },
    /** You or your wing hit `ship`. */
    hit(ship) {
      const mark = great && alive ? marks(ship) : null;
      if (mark) [great.mark, great.markAt] = [mark, clock];
    },
    /** The base's own guns or ships hit `ship`. */
    helped(ship) {
      const mark = great && alive && great.fired < times.length ? marks(ship) : null;
      if (mark) great.base.set(mark, clock);
    },
    /** The great gun gathers its light, `mouth` where it is, and gives its mark: what you hit lately, still there to be hit, or once it has waited long enough for you its `own` pick. Null with neither, with no shot left or no light yet. */
    gathers(mouth) {
      const g = great;
      if (seared > 0) g.last = clock; // (it gathers its light anew)
      if (g.fired >= times.length || seared > 0) { g.light = 0; g.ready = false; return null; }
      const due = Math.max(times[g.fired], g.last + gathers);
      g.light = Math.min(1, Math.max(0, 1 - (due - clock) / gathers));
      if (!g.ready && g.light >= 1) {
        g.ready = true;
        emit({ type: 'yourSat', what: 'ready', first: g.fired === 0, left: times.length - g.fired, pos: mouth.clone() });
      }
      const yours = g.light > 0 && g.mark?.alive && clock - g.markAt <= lately;
      g.own = !yours && clock - Math.max(due, g.markAt) >= waits;
      return yours ? g.mark : g.own ? ownPick() : null;
    },
    /** It has fired: `what` of that is told, and whether it was its `own` pick. */
    fires(what) {
      const { own } = great;
      Object.assign(great, { fired: great.fired + 1, last: clock, ready: false, light: 0, mark: null });
      if (great.fired >= times.length) great.base.clear();
      emit({ type: 'yourSat', what: 'fires', left: times.length - great.fired, own, ...what });
    },
  };
}

/**
 * The satellite at `level` (1 to 4) standing at `stands` ({ place, up, faces }). `world`: `{ sim, emit, body(plan, at, quaternion, struck) (its solid hull), bolt(from, vel, damage, life, body), missile(from, dir, target, spec, body),
 * cripple(share, least, spoils) (their cruiser: cruiserwave.js) }`. `raiders()`: theirs that fly; `force()`: their dropships, up here or gone; `cruiser()`: theirs, or null. `from`: its record as you came, `t` s into the attack (baseboth.js), which `kept` gives again.
 */
export function createSatellite({ sim, emit, body: solid, bolt, missile, cripple }, { level, stands, raiders, force, cruiser, every, from = satBegins(level), t = 0 }) {
  const plan = SAT_PLANS[level - 1], inverse = new Quaternion();
  const station = createStation({ sim, emit }, { level, place: stands.place, from, t, every, marks }), { as, dmg, scale } = station;
  const turn = new Quaternion().setFromRotationMatrix(_m.lookAt(stands.place, _a.copy(stands.place).add(stands.faces), stands.up)), at = ([x, y, z]) => new Vector3(x, y, z).applyQuaternion(turn).add(stands.place);
  const body = solid(plan, stands.place, turn, graze), clear = body.hull.reach + CLEAR;
  inverse.copy(turn).invert();
  body.dmg = dmg;
  body.flight.off = stands.faces; // a raider that breaks off goes out the way they come from, for another pass (ai.js breakWaypoint)
  const berths = plan.berths.map(({ pos, out }, slot) => {
    const p = at(pos), way = new Vector3(...out).applyQuaternion(turn);
    return { slot, pos: p, out: way, off: p.clone().addScaledVector(way, OFF), quaternion: new Quaternion().setFromRotationMatrix(_m.lookAt(way, _a.set(0, 0, 0), stands.up)), ship: null, jaw: 0, held: false };
  });
  const guns = plan.guns.map((g, i) => ({ ...g, at: at(g.pos), yaw: 0, pitch: 0, kick: 0, foe: null, cool: (i * SAT_GUNS.every) / Math.max(1, plan.guns.length), look: (i * SAT_GUNS.look) / Math.max(1, plan.guns.length) }));
  const racks = plan.racks.map(at), great = station.great && Object.assign(station.great, { rest: at(plan.great.pos), at: at(plan.great.pos), long: plan.great.long, turn: 0.55, aim: 0.75, kick: 0 });
  let { salvo, docked, lain } = from, near = false, docking = 0, offered = false;

  const lit = { id: -2, alive: true, radius: 14, flight: { position: new Vector3(), quaternion: turn, velocity: new Vector3() }, dmg: { hull: 1, hullMax: 1, shield: 0, shieldMax: 0 } }; // the berth you may dock at, as the HUD marks it

  /** An enemy's shot has stopped on it. */
  function graze(shot) {
    if (!body.alive || shot.owner !== 'enemy') return;
    station.take(Math.min((shot.damage / sim.difficulty.damage) * scale * SAT_RAIDER, dmg.hull + dmg.shield - LAST));
  }
  /** A shot of the cruiser's, a `design`, lands on it. */
  function strike(design, faster, sears, share) {
    const broke = station.strike(design, faster, sears, share);
    if (broke || sears) for (const b of berths) Object.assign(b, { ship: null, held: false }); // (whoever lies in one is let go of)
    if (!broke) return;
    body.alive = false;
    for (const g of guns) g.foe = null;
  }

  // ---------- its guns ----------
  /** Whether gun `g` may fire at what is at `to`: in reach, over its own deck, and nothing of the satellite between. */
  function bears(g, to) {
    if (g.at.distanceToSquared(to) > SAT_GUNS.reach ** 2) return false;
    const high = Math.asin(_a.copy(to).sub(g.at).normalize().dot(stands.up)) * g.up;
    if (high < SAT_GUNS.low || high > SAT_GUNS.high || (!g.lifts && high > 0.6)) return false;
    return shipHit(body, _b.copy(g.at).addScaledVector(_a, g.long), to, 0, 1) === null;
  }
  function pick(g) {
    let best = null, bestD = Infinity;
    for (const list of [raiders(), force()]) {
      for (const e of list) {
        if (!e.alive || e.arrival > 0) continue;
        const d = e.flight.position.distanceToSquared(g.at);
        if (d < bestD && bears(g, e.flight.position)) [best, bestD] = [e, d];
      }
      if (best) return best;
    }
    const c = cruiser();
    return c && bears(g, c.flight.position) ? c : null;
  }
  function stepGun(g, dt) {
    g.cool -= dt;
    g.kick *= HOLDS ** (dt * 10);
    if ((g.look -= dt) <= 0) {
      g.look += SAT_GUNS.look;
      g.foe = pick(g);
    }
    if (!g.foe?.alive) return void (g.foe = null);
    const { flight: f } = g.foe;
    if (!leadTarget(g.at, f.position, f.velocity, SAT_GUNS.speed, _a)) return;
    _a.sub(g.at).normalize();
    _b.copy(_a).applyQuaternion(inverse);
    const yaw = wrap(g.up * (g.faces - Math.atan2(_b.x, -_b.z))), pitch = g.lifts ? Math.asin(_b.y) - 0.35 : 0, by = SAT_GUNS.turns * dt; // (0.35: how far its barrels stand up at rest)
    g.yaw = wrap(g.yaw + Math.max(-by, Math.min(by, wrap(yaw - g.yaw))));
    g.pitch = toward(g.pitch, pitch, by);
    if (g.cool > 0 || Math.abs(wrap(yaw - g.yaw)) > SAT_GUNS.aims || Math.abs(pitch - g.pitch) > SAT_GUNS.aims) return;
    g.cool = SAT_GUNS.every;
    g.kick = 1;
    bolt(new Vector3().copy(g.at).addScaledVector(_a, g.long), _a.multiplyScalar(SAT_GUNS.speed), SAT_GUNS.damage, SAT_GUNS.reach * 1.15 / SAT_GUNS.speed, body);
  }
  function stepRacks(dt) {
    if ((salvo -= dt) > 0) return;
    const marks = raiders().filter((e) => e.alive && !(e.arrival > 0) && e.flight.position.distanceTo(stands.place) < SAT_MISSILES.reach).slice(0, SAT_MISSILES.count);
    if (marks.length === 0) return;
    salvo = SAT_MISSILES.every;
    for (let i = 0; i < SAT_MISSILES.count; i++) missile(racks[i % racks.length], stands.up, marks[i % marks.length], SAT_MISSILES, body);
  }

  // ---------- your dock ----------
  /** The free berth nearest to `p`. */
  const nearest = (p) => berths.reduce((n, b) => (!b.ship && (!n || b.pos.distanceToSquared(p) < n.pos.distanceToSquared(p)) ? b : n), null);
  function stepDock(dt) {
    const { player } = sim, { dmg: d, flight: f } = player, needs = player.alive && (d.shield < d.shieldMax || d.hull < d.hullMax), b = needs ? nearest(f.position) : null, off = b ? b.pos.distanceTo(f.position) : Infinity;
    offered = off < DOCK.shows;
    if (offered) lit.flight.position.copy(b.pos);
    if (off < DOCK.near && !near) emit({ type: 'yourSat', what: 'free', pos: b.pos.clone() });
    near = off < DOCK.near * (near ? 1.5 : 1);
    docking = off < DOCK.within && f.velocity.length() < DOCK.slow ? docking + dt : 0;
    if (docking < DOCK.held) return;
    d.shield = d.shieldMax;
    d.hull = Math.min(d.hullMax, d.hull + DOCK.gives * d.hullMax);
    docked = true;
    offered = false;
    docking = 0;
    emit({ type: 'yourSat', what: 'docked', pos: b.pos.clone() });
  }

  // ---------- the great gun ----------
  /** What it fires at for a hit on `ship`: that or the cruiser it is part of, and no raider. */
  function marks(ship) {
    const c = cruiser();
    return c && (ship === c || ship.mount?.host === c) ? c : ship.ofLanding ? ship : null;
  }
  function stepGreat(dt) {
    const g = great;
    g.kick *= 0.35 ** dt;
    const foe = station.gathers(g.at);
    if (!foe) return;
    _b.copy(_a.copy(foe.flight.position).sub(g.at).normalize()).applyQuaternion(inverse);
    const to = -Math.atan2(_b.x, -_b.z), aim = Math.min(GREAT.down, -Math.asin(_b.y)), by = GREAT_SHOT.turns * dt;
    g.turn = wrap(g.turn + Math.max(-by, Math.min(by, wrap(to - g.turn))));
    g.aim = toward(g.aim, Math.max(-GREAT.up, aim), by);
    g.at.copy(g.rest).addScaledVector(stands.up, -greatDrop(g.aim) * SAT_UNIT[level - 1]);
    if (!g.ready || Math.abs(wrap(to - g.turn)) > GREAT_SHOT.aims || Math.abs(aim - g.aim) > GREAT_SHOT.aims) return;
    const mouth = new Vector3().copy(g.at).addScaledVector(_a, g.long), on = foe === cruiser() ? 'cruiser' : foe.role === 'shellpod' ? 'pod' : 'dropship';
    let spoilt = false;
    if (on === 'cruiser') spoilt = cripple(GREAT_SHOT.cruiser, GREAT_SHOT.least, !great.own);
    else cripples(foe.dmg, GREAT_SHOT.dropship, GREAT_SHOT.least);
    g.kick = 1;
    station.fires({ on, spoilt, design: foe.design ?? null, from: mouth, pos: foe.flight.position.clone() });
  }

  return {
    body, dmg, berths, guns, great, level, as,
    /** Its record, to go on from (baseboth.js). */
    get kept() { return { ...from, ...station.kept, salvo, docked, lain }; },
    /** It stands and works. */
    get whole() { return body.alive; },
    /** How many more of the cruiser's shots it stands. */
    get left() { return station.left; },
    /** You may dock here now. */
    get open() { return as.dock && body.alive && !docked && station.seared === 0; },
    /** s its guns are still out for (SEARED). */
    get seared() { return station.seared; },
    /** The berth you may dock at and would gain by, near you, as the HUD marks it; or null. */
    get offers() { return offered && body.alive ? lit : null; },
    strike, hit: station.hit, helped: station.helped,
    /** A ship lies in a berth: whether one has before. */
    lies() { const before = lain; lain = true; return before; },
    /** What a shot of its own does to `ship`: its share of a raider's. */
    takes: (ship) => scale * (ship.ofLanding || ship === cruiser() || (ship.mount && ship.mount.host === cruiser()) ? SAT_GUNS.others : 1),
    /** The free berth nearest to `w`, which is its own now, or null. */
    berth(w) {
      const b = body.alive && station.seared === 0 ? nearest(w.flight.position) : null;
      if (b) Object.assign(b, { ship: w, held: false });
      return b;
    },
    /** Berth `b` is free again. */
    leave(b) { Object.assign(b, { ship: null, held: false }); },
    /** The way to berth `b` from `at`, round the satellite: a scratch vector. */
    wayTo: (b, at) => past(stands.place, clear, at, b.off),
    /** `p`, a place on somebody's way that is laid, is moved out of it where it runs through. */
    keepOff(p) {
      const d = p.distanceTo(stands.place);
      if (d < clear && d > 1e-3) p.sub(stands.place).multiplyScalar(clear / d).add(stands.place);
      return p;
    },
    /** `over`: the attack is over, `won` or not. */
    step(dt, over = false, won = false) {
      station.pass(dt, over);
      for (const b of berths) b.jaw = toward(b.jaw, b.held ? 1 : 0, dt * 1.6);
      if (!body.alive) return;
      if (over) {
        offered = false;
        return void station.ends(won);
      }
      station.mends(dt);
      if (station.seared > 0) {
        offered = false;
        for (const g of guns) g.kick *= HOLDS ** (dt * 10);
      } else {
        for (const g of guns) stepGun(g, dt);
        if (racks.length) stepRacks(dt);
        if (as.dock && !docked) stepDock(dt);
      }
      if (great) stepGreat(dt);
    },
  };
}

const SKY = Object.freeze(new Vector3().setFromSphericalCoords(SAT_SKY.far, Math.PI / 2 - SAT_SKY.high, SAT_SKY.round));

/**
 * The satellite at `level` as those on the ground have it, a light in the sky: a rule and no fight. Each shot of the cruiser's over it lands (cruiserabove.js), no raider hurts it, and its great gun fires down at the vehicle you hit, or its own pick, and those round it.
 * `vehicles()`: theirs that drive (vehicles.js). `cruisers`: whether one of theirs is over it, for only then can it be hurt. `from`, `t`: as createSatellite's.
 */
export function createSatelliteFar({ sim, emit }, { level, vehicles, cruisers, every, from = satBegins(level), t = 0 }) {
  const station = createStation({ sim, emit }, { level, place: SKY, from, t, every, marks: (ship) => (vehicles().some((v) => v.ship === ship) ? ship : null), clear: (mark) => clearAt(mark.flight.position) }), { great, dmg } = station;
  const body = { id: -3, friendly: true, class: 'structure', get alive() { return station.alive; }, dmg, flight: { position: SKY, quaternion: new Quaternion(), velocity: new Vector3() } };
  let { salvo } = from, sounds = 0, heard = null;

  const nearBy = (w, p) => w.alive && w.flight.position.distanceTo(p) < GREAT_SHOT.spares;
  /** Whether a shot may come down at `p`: clear of your ships and of the wall. */
  function clearAt(p) {
    if (Math.abs(Math.hypot(p.x, p.z) - wallAt(Math.atan2(p.z, p.x))) < GREAT_SHOT.wall) return false;
    if (nearBy(sim.player, p)) return false;
    for (const w of sim.wing) if (nearBy(w, p)) return false;
    return true;
  }
  function stepGreat() {
    const mark = station.gathers(SKY);
    if (!mark || !great.ready || !clearAt(mark.flight.position)) return;
    const { position: p } = mark.flight, on = vehicles().filter(({ ship }) => ship.alive && ship.flight.position.distanceTo(p) < GREAT_SHOT.wide);
    for (const { ship } of on) {
      cripples(ship.dmg, GREAT_SHOT.vehicle, GREAT_SHOT.least);
      ship.stun = Math.max(ship.stun, GREAT_SHOT.stops);
    }
    station.fires({ on: 'vehicle', count: on.length, from: SKY.clone(), pos: p.clone() });
  }
  return {
    level, as: station.as, dmg, great, body, cruisers, far: true,
    /** Whether you have been on the ground in this attack before: its alert has met you. */
    met: from.met,
    /** Whether the attack begins here: begun above, its alert was given there. */
    first: t === 0,
    get whole() { return station.alive; },
    get left() { return station.left; },
    get seared() { return station.seared; },
    get kept() { return { ...from, ...station.kept, salvo, met: true }; },
    hit: station.hit, helped: station.helped,
    /** Where the ground sees it. */
    place: SKY,
    strike(design, faster, sears, share) {
      const broke = station.strike(design, faster, sears, share);
      [sounds, heard] = [HEARD, broke ? 'broken' : 'struck'];
    },
    step(dt, over = false, won = false) {
      station.pass(dt, over);
      if (heard && (sounds -= dt) <= 0) {
        emit({ type: 'yourSat', what: 'heard', of: heard, pos: SKY.clone() });
        heard = null;
      }
      if (!station.alive) return;
      if (over) return void station.ends(won);
      salvo = Math.max(0, salvo - dt);
      station.mends(dt);
      if (great) stepGreat();
    },
  };
}
