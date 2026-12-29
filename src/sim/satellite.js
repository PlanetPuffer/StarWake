// Your satellite over Cairn in an attack fought in space (docs/superpowers/specs/2026-12-28-satellite-design.md §2 and §3; its measures gen/satplan.js). While it is whole your ships come sooner and mend at
// its berths (baseshipsup.js), its guns fire on raiders, and their cruiser fires on it before it fires on Cairn (basespace.js). From III you may dock; at IV its great gun fires where you hit: it cripples
// and never kills. The ships' own shot does what it does without one: a base with everything built and level IV wins the 20 to 22 of 24 it is to all the same (tests/basebandssat.test.js).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { GREAT, SAT_PLANS, SAT_UNIT, greatDrop } from '../gen/satplan.js';
import { leadTarget } from './ai.js';
import { shipHit } from './boss.js';
import { past } from './berthway.js';

/** What a shot of the cruiser's takes off it, before the sector's scale, as its hull and shield are: so it stands as many at any sector. */
export const STRIKE = 300;
/**
 * By level, I to IV. `hull`, `shield`, before the sector's scale, and whether the shield `mends`; the alert: the first of your ships set out `sets` s after you arrive and are with you in `takes` more (0: they are there), the
 * Medical bay's wait is `bay` of what it is, and the Beacon calls as the tower falls under `beacon`; `repair`: s a ship lies in a berth; `dock`: you may.
 */
export const SAT_LEVELS = Object.freeze([
  { hull: 600, shield: 0, mends: false, alert: { sets: 0, takes: 8 }, bay: 0.8, beacon: 0.55, repair: 8, dock: false },
  { hull: 600, shield: 300, mends: false, alert: { sets: 0, takes: 8 }, bay: 0.7, beacon: 0.6, repair: 8, dock: false },
  { hull: 600, shield: 300, mends: true, alert: { sets: 0, takes: 4 }, bay: 0.6, beacon: 0.6, repair: 7, dock: true },
  { hull: 900, shield: 300, mends: true, alert: { sets: 0, takes: 0 }, bay: 0.5, beacon: 0.65, repair: 6, dock: true },
].map(Object.freeze));
/** s without a shot of the cruiser's on it till its shield is back. */
export const SHIELD_BACK = 35;
/** What a raider's shot does to it, of what it does to you, for each time as tough as in sector 1 it is: so that two of them left alone take some 75 a minute. They wear it down to its `last` and no further: the cruiser breaks it. */
export const SAT_RAIDER = 0.32, LAST = 1;
/** Its guns: `damage` a shot every `every` s at a raider within `reach`, the shot `speed` u/s; `others`: what it does to what is no raider; they turn `turns` rad/s, fire within `aims` of their mark and look for one every `look` s. */
export const SAT_GUNS = Object.freeze({ damage: 8, every: 0.8, reach: 600, speed: 520, others: 1 / 20, turns: 2.4, aims: 0.08, look: 0.25, low: -0.12, high: 1.35 });
/** Its missiles, from III: a salvo of `count` every `every` s. */
export const SAT_MISSILES = Object.freeze({ count: 4, every: 12, damage: 30, reach: 700, speed: 150, turn: 1.9, life: 7 });
/** Your own dock: so near a free berth, slower than `slow` u/s, for `held` s; `gives` of your hull, and all your shield. Within `near` of one you are told of it and within `shows` it is marked, if you need it. */
export const DOCK = Object.freeze({ near: 170, shows: 700, within: 40, slow: 15, held: 3, gives: 0.5 });
/** The great gun: ready at each of `at` s and no sooner than `gathers` s after its last shot; at what you or your wing hit within `lately` s. `cruiser`, `dropship`: the share of its hull it takes, and none is left under `least`. */
export const GREAT_SHOT = Object.freeze({ at: Object.freeze([100, 150, 200]), gathers: 10, lately: 10, cruiser: 0.1, dropship: 0.25, least: 0.25, turns: 0.9, aims: 0.04 });
const OFF = 60;       // units out from a berth that a ship makes for before it goes in
const CLEAR = 34;     // …flying round the satellite so far clear of it
const HOLDS = 0.72;   // the share of its shot's kick a gun has lost in a tenth of a second

const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion(), _m = new Matrix4();
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const toward = (from, to, by) => from + Math.max(-by, Math.min(by, to - from));

/**
 * The satellite at `level` (1 to 4) standing at `stands` ({ place, up, faces }). `world`: `{ sim, emit, body(plan, at, quaternion, struck) (its solid hull), bolt(from, vel, damage, life, body), missile(from, dir, target, spec, body),
 * cripple(share, least) (their cruiser: cruiserwave.js) }`. `raiders()`: theirs that fly; `force()`: their dropships, up here or gone; `cruiser()`: theirs, or null.
 */
export function createSatellite({ sim, emit, body: solid, bolt, missile, cripple }, { level, stands, raiders, force, cruiser }) {
  const as = SAT_LEVELS[level - 1], plan = SAT_PLANS[level - 1], scale = sim.difficulty.hull, inverse = new Quaternion();
  const turn = new Quaternion().setFromRotationMatrix(_m.lookAt(stands.place, _a.copy(stands.place).add(stands.faces), stands.up)), at = ([x, y, z]) => new Vector3(x, y, z).applyQuaternion(turn).add(stands.place);
  const body = solid(plan, stands.place, turn, graze), clear = body.hull.reach + CLEAR, dmg = { hull: as.hull * scale, hullMax: as.hull * scale, shield: as.shield * scale, shieldMax: as.shield * scale };
  inverse.copy(turn).invert();
  body.dmg = dmg;
  body.flight.off = stands.faces; // a raider that breaks off goes out the way they come from, for another pass (ai.js breakWaypoint)
  const berths = plan.berths.map(({ pos, out }) => {
    const p = at(pos), way = new Vector3(...out).applyQuaternion(turn);
    return { pos: p, out: way, off: p.clone().addScaledVector(way, OFF), quaternion: new Quaternion().setFromRotationMatrix(_m.lookAt(way, _a.set(0, 0, 0), stands.up)), ship: null, jaw: 0, held: false };
  });
  const guns = plan.guns.map((g, i) => ({ ...g, at: at(g.pos), yaw: 0, pitch: 0, kick: 0, foe: null, cool: (i * SAT_GUNS.every) / Math.max(1, plan.guns.length), look: (i * SAT_GUNS.look) / Math.max(1, plan.guns.length) }));
  const racks = plan.racks.map(at), great = plan.great && { rest: at(plan.great.pos), at: at(plan.great.pos), long: plan.great.long, turn: 0.55, aim: 0.75, kick: 0, light: 0, fired: 0, last: -Infinity, ready: false, mark: null, markAt: -Infinity };
  let clock = 0, since = 0, struck = 0, salvo = SAT_MISSILES.every / 2, near = false, docking = 0, docked = false, offered = false, told = false;

  const lit = { id: -2, alive: true, radius: 14, flight: { position: new Vector3(), quaternion: turn, velocity: new Vector3() }, dmg: { hull: 1, hullMax: 1, shield: 0, shieldMax: 0 } }; // the berth you may dock at, as the HUD marks it

  /** An enemy's shot has stopped on it. */
  function graze(shot) {
    if (!body.alive || shot.owner !== 'enemy') return;
    take(Math.min((shot.damage / sim.difficulty.damage) * scale * SAT_RAIDER, dmg.hull + dmg.shield - LAST));
  }
  function take(harm) {
    const off = Math.min(dmg.shield, harm);
    dmg.shield -= off;
    dmg.hull = Math.max(0, dmg.hull - (harm - off));
  }
  /** How many more of the cruiser's shots it stands: with the last of them it breaks. */
  const stood = () => Math.max(0, Math.ceil((dmg.hull - LAST + dmg.shield) / (STRIKE * scale))); // (all that raiders leave of a hull is as good as gone)
  /** A shot of the cruiser's, a `design`, lands on it. */
  function strike(design) {
    if (!body.alive) return;
    since = 0;
    struck++;
    const shield = dmg.shield > 0;
    take(STRIKE * scale);
    if (stood() > 0) return void emit({ type: 'yourSat', what: 'struck', design, left: stood(), shield, pos: stands.place.clone() });
    dmg.hull = 0;
    body.alive = false;
    for (const b of berths) b.ship = null;
    for (const g of guns) g.foe = null;
    emit({ type: 'yourSat', what: 'broken', design, level, pos: stands.place.clone() });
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
  /** Its mark, if it was hit lately and is still there to be hit; `dropship`: one of theirs up here, else the cruiser. */
  const marked = () => (great.mark?.alive && clock - great.markAt <= GREAT_SHOT.lately ? great.mark : null);
  function stepGreat(dt) {
    const { at: times, gathers } = GREAT_SHOT, g = great;
    g.kick *= 0.35 ** dt;
    if (g.fired >= times.length) return void (g.light = 0);
    const from = Math.max(times[g.fired], g.last + gathers);
    g.light = Math.min(1, Math.max(0, 1 - (from - clock) / gathers));
    if (!g.ready && g.light >= 1) {
      g.ready = true;
      emit({ type: 'yourSat', what: 'ready', first: g.fired === 0, left: times.length - g.fired, pos: g.at.clone() });
    }
    const foe = marked();
    if (!foe || g.light <= 0) return;
    _b.copy(_a.copy(foe.flight.position).sub(g.at).normalize()).applyQuaternion(inverse);
    const to = -Math.atan2(_b.x, -_b.z), aim = Math.min(GREAT.down, -Math.asin(_b.y)), by = GREAT_SHOT.turns * dt;
    g.turn = wrap(g.turn + Math.max(-by, Math.min(by, wrap(to - g.turn))));
    g.aim = toward(g.aim, Math.max(-GREAT.up, aim), by);
    g.at.copy(g.rest).addScaledVector(stands.up, -greatDrop(g.aim) * SAT_UNIT[level - 1]);
    if (!g.ready || Math.abs(wrap(to - g.turn)) > GREAT_SHOT.aims || Math.abs(aim - g.aim) > GREAT_SHOT.aims) return;
    const mouth = new Vector3().copy(g.at).addScaledVector(_a, g.long), on = foe === cruiser() ? 'cruiser' : 'dropship';
    let spoilt = false;
    if (on === 'cruiser') spoilt = cripple(GREAT_SHOT.cruiser, GREAT_SHOT.least);
    else foe.dmg.hull = Math.max(Math.min(foe.dmg.hull, foe.dmg.hullMax * GREAT_SHOT.least), foe.dmg.hull - foe.dmg.hullMax * GREAT_SHOT.dropship);
    Object.assign(g, { fired: g.fired + 1, last: clock, ready: false, light: 0, kick: 1, mark: null });
    emit({ type: 'yourSat', what: 'fires', on, spoilt, design: foe.design ?? null, left: times.length - g.fired, from: mouth, pos: foe.flight.position.clone() });
  }

  return {
    body, dmg, berths, guns, great, level, as,
    /** It stands and works. */
    get whole() { return body.alive; },
    /** How many more of the cruiser's shots it stands. */
    get left() { return body.alive ? stood() : 0; },
    /** You may dock here now. */
    get open() { return as.dock && body.alive && !docked; },
    /** The berth you may dock at and would gain by, near you, as the HUD marks it; or null. */
    get offers() { return offered && body.alive ? lit : null; },
    strike,
    /** You or your wing hit `ship`: the great gun fires at that, but at no raider. */
    hit(ship) {
      if (!great || !body.alive) return;
      const c = cruiser(), mark = c && (ship === c || ship.mount?.host === c) ? c : ship.ofLanding ? ship : null;
      if (mark) [great.mark, great.markAt] = [mark, clock];
    },
    /** What a shot of its own does to `ship`: its share of a raider's. */
    takes: (ship) => scale * (ship.ofLanding || ship === cruiser() || (ship.mount && ship.mount.host === cruiser()) ? SAT_GUNS.others : 1),
    /** The free berth nearest to `w`, which is its own now, or null. */
    berth(w) {
      const b = body.alive ? nearest(w.flight.position) : null;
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
      clock += dt;
      for (const b of berths) b.jaw = toward(b.jaw, b.held ? 1 : 0, dt * 1.6);
      if (!body.alive) return;
      if (over) {
        if (won && struck > 0 && !told) emit({ type: 'yourSat', what: 'held', pos: stands.place.clone() });
        told = true;
        offered = false;
        if (great) great.light = 0;
        return;
      }
      if (as.mends && dmg.shield < dmg.shieldMax && (since += dt) >= SHIELD_BACK) {
        dmg.shield = dmg.shieldMax;
        since = 0;
        emit({ type: 'yourSat', what: 'shield', pos: stands.place.clone() });
      }
      for (const g of guns) stepGun(g, dt);
      if (racks.length) stepRacks(dt);
      if (as.dock && !docked) stepDock(dt);
      if (great) stepGreat(dt);
    },
  };
}
