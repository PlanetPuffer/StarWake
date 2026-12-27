// The base's own ships over it (the home-planet design's §2): the Beacon's, that come once an attack by themselves, and those
// bought, that stand by the strip and in the Hangar. Eight of these fly at once: they roll down the strip and lift off it one after another as the
// attack begins, the rest go up in turn as others fall or come home, and one badly hurt lands on it to be mended. They fly
// among the ships of your side (`sim.wing`), so whatever meets one of those meets them, but marked `ofBase`, on a roster of
// their own: they take no place of your wing, answer none of your calls, and what they destroy pays nothing, as with the
// base's guns. How they fly is a wingman's (wing.js wingControls); whom they go for is baseThink here.
import { Quaternion, Vector3 } from 'three';
import { HOME_LINE, ON_PADS, berthOf, glideIn, onWay, runsClear, wayAnew, wayIn, wayOut } from '../gen/baseberths.js';
import { LEVEL } from '../gen/baseplan.js';
import { MEDICAL, berthsOf, levelLeft, onDuty } from './base.js';
import { REPAIR_TIME, RETREAT_AT } from './capitalraid.js';
import { SHIPS } from './progress.js';
import { CROWD, SWITCH, WING_GUN, fair } from './wing.js';
import { hypot2 } from './hypot.js';

/** What a shot of theirs does, of a wingman's: the one number for all the base's ships, a flier takes it whole. */
export const BASE_SHIP_FIRE = 0.15;
/**
 * What of that a dropship or a vehicle of the attack takes, whether you shoot at it too or not: they are there for what flies, and to a dropship they
 * are what draws its fire (see PRESS_SHY). The base's guns lay on what
 * you have hit (baseguns.js SPOTTED_FIRE); eight ships doing so as well would leave you little of the force.
 */
export const SHIP_ON_FORCE = 0.01;
/** How much hull those bought have, of a wingman's of their kind (the Beacon's have all of it): the attack wears them down, so that they come home to be mended, and those that wait have their turn. */
export const BASE_SHIP_HULL = 0.45;
/**
 * To a dropship that has come for the tower one of those bought counts as this many times as far off as it is: it came for the tower, and eight ships
 * about it would keep its domes off that for good. Those the Beacon brings, as the tower falls, do draw them.
 */
export const PRESS_SHY = 1.33;
/** Every third of them never goes further than this from the tower. */
export const KEEPS = 500;
/** How many of those bought fly at once. */
export const UP_MOST = 8;
/**
 * With nobody to fight each pair of them has a beat of its own over the base, a new place on it once there: this far out from the tower and high, the
 * second of a pair behind and beside the first.
 */
const BEAT = Object.freeze({ out: [150, 390], high: [LEVEL + 90, LEVEL + 210], there: 70 }), BESIDE = Object.freeze([26, 5, 24]);
/** Where the Beacon's come in: this far out from the tower and high, this far round it from you (radians) and apart. */
const COME = Object.freeze({ out: 300, high: LEVEL + 230, off: 0.5, apart: 38 });
/** What the Beacon brings, in turn. */
const FLOWN = Object.freeze(['interceptor', 'gunship', 'wayfarer', 'nightjar']);
/** By a ship's level (I, II, III): how tough, and how much its fire does; and what it is seen to carry. */
const TOUGH = Object.freeze([1, 1.25, 1.5]), FIRE = Object.freeze([1, 1.15, 1.3]);
const item = (id) => ({ id, level: 1 });
const GEAR = Object.freeze([
  null,
  { primary: item('pulse'), secondarySlots: 1, secondaries: [item('seeker')], shield: item('standard'), moduleSlots: 0, modules: [] },
  { primary: item('scatter'), secondarySlots: 2, secondaries: [item('seeker'), item('swarm')], shield: item('bulwark'), moduleSlots: 1, modules: [item('flares')] },
]);
/** What the base's ship of number `look` (its own for good, see base.js), at `level`, is drawn from, standing or flying: `{ look, loadout }`. */
export const drawnAs = (look, level) => ({ look: 7001 + 13 * look, loadout: GEAR[level - 1] });
const gunOf = (level = 1) => ({ rate: WING_GUN.rate, damage: WING_GUN.damage * BASE_SHIP_FIRE * FIRE[level - 1] });
const TEMPER = Object.freeze({ spot: 'above', roam: Infinity, repick: 0, linger: 0 });
const BETWEEN = 1.2;            // s at least between two that set out
const TURNS_IN = 60, OVER_IT = 34; // how near a ship coming home is to the places of HOME_LINE as it goes on from them
const TURN = 3;                 // rad/s at most, on its way
const WELDS = 0.6;              // s between two sprays of sparks off one that is mended at its berth
const LANDS = 15;              // s before one that set out is down on the strip that another may still begin to land on it: that takes about 13
const CLEARS = 4;               // s after one is down on the strip for its run that it is off it
/** What it makes for home by, as an ally does for a capital's bay (wing.js dockControls): a home that stands still. */
const STRIP_HOST = Object.freeze({ id: -1, flight: Object.freeze({ velocity: Object.freeze(new Vector3()) }) });

const outOf = (p) => hypot2(p.x, p.z);

/** How far `e` counts as for base ship `w`: as it is, farther with another of the base's on it; Infinity where `w` may not go for it. */
function far(w, e, sim) {
  if (!fair(e) || e.arrival > 0 || (w.keeps && outOf(e.flight.position) > KEEPS)) return Infinity;
  const d = e.flight.position.distanceTo(w.flight.position);
  return sim.wing.some((o) => o !== w && o.ofBase && o.alive && o.mind.foe === e) ? d * CROWD : d;
}

/** The mind of base ship `w`, every step: the nearest enemy that flies, a dropship on the ground too, anywhere in the fight (or, for one that `keeps` by it, near the tower); with none, round the town. */
export function baseThink(w, sim) {
  const m = w.mind;
  let foe = null, near = Infinity;
  for (const e of sim.enemies) {
    const d = far(w, e, sim);
    if (d < near) [foe, near] = [e, d];
  }
  const still = m.foe ? far(w, m.foe, sim) : Infinity; // (Infinity: dead, or no longer one for it)
  if (still < Infinity && near >= SWITCH * still) foe = m.foe;
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : 'escort';
  w.rally = null;
  if (foe) return;
  const lead = w.beat % 2 ? sim.wing.find((o) => o.ofBase && o.alive && !o.taxi && !o.dock && o.beat === w.beat - 1) : null;
  w.post ??= new Vector3();
  if (lead) w.rally = w.post.set(BESIDE[0], BESIDE[1], BESIDE[2]).applyQuaternion(lead.flight.quaternion).add(lead.flight.position);
  else {
    if (!w.beats || w.post.distanceTo(w.flight.position) < BEAT.there) {
      const n = w.beats = (w.beats ?? 0) + 1, some = (k) => { const v = Math.sin(w.beat * 12.99 + n * 78.23 + k * 37.7) * 43758.5453; return v - Math.floor(v); };
      const p = w.flight.position, a = Math.atan2(p.z, p.x) + (w.beat % 4 < 2 ? 1 : -1) * (0.7 + 1.5 * some(1)), out = BEAT.out[0] + (BEAT.out[1] - BEAT.out[0]) * some(2);
      w.post.set(Math.cos(a) * out, BEAT.high[0] + (BEAT.high[1] - BEAT.high[0]) * some(3), Math.sin(a) * out);
    }
    w.rally = w.post;
  }
}

/**
 * The roster of the base's ships in a fight over it: those of `base` on duty, in the order of its line, and the Beacon's. `broken`: what has broken in the fight,
 * by its key in the save; one lost for good is added. `world`: `{ sim, emit, ship(spec, at, to, launched) (one of them made at `at`, its nose to
 * `to`: warping in, or `launched`, standing there) }`.
 */
export function createBaseShips({ sim, emit, ship }, { rng, base, broken }) {
  const ships = [], ids = new Set(), _in = new Vector3(), _at = new Vector3(), _to = new Vector3(), _q = new Quaternion(), _turn = new Quaternion(), AHEAD = new Vector3(0, 0, -1);
  // One of the base's own: `at` 'stands', 'sent' (on its way to the air), 'up', 'home' (making for the strip), 'in' (down on it, to its berth),
  // 'mends', 'bay' (shot down, a new hull coming) or 'gone'; `left` seconds of a mend or a wait; `again`: the Medical bay has sent it up once.
  // `i`: its place in the line, its key in the save; `n`: its place on duty, whose berth it has.
  const own = onDuty(base).map((key, n) => {
    const i = Number(key.slice(4)), { ship: id, level, look } = base.ships[i];
    return { i, n, id, level, look, at: 'stands', left: 0, again: false, w: null, way: null, t: 0, set: 0, berth: berthOf(n, base.lots), out: wayOut(n, base.lots) };
  });
  const [hangar] = Object.entries(base.lots).find(([, t]) => t.id === 'hangar' && !t.broken) ?? [];
  const turn = [...own];        // those that stand whole, whoever goes next first
  const stands = base.ships.map(() => false); // what is seen at its berth, by its place in the line: all that have one, at first
  for (const { i } of berthsOf(base)) stands[i] = true;
  let lots = base.lots, changed = 0, strip = null, last = null, now = 0, landed = false; // who comes down on the strip, and has it to itself; who set out last; s; whether the strip's last use was a landing
  const seen = (o, yes) => { stands[o.i] = yes; changed++; };
  const bay = () => levelLeft(base, 'medical', broken);

  /** `w` one of the base's from now on, the `n`th there has been. */
  function enrol(w, n) {
    w.keeps = n % 3 === 2;
    w.beat = n;
    ids.add(w.id);
    ships.push(w);
    return w;
  }
  /** `o` sets out: from its berth to the strip, down it and off. */
  function send(o) {
    const { berth: { at, yaw } } = o, { look, loadout } = drawnAs(o.look, o.level);
    _at.set(...at);
    _to.set(Math.sin(yaw), 0, Math.cos(yaw)).add(_at);
    o.w = enrol(ship({ ship: o.id, look, loadout, callsign: '', temper: TEMPER, gun: gunOf(o.level), tough: BASE_SHIP_HULL * SHIPS[o.id].hull * TOUGH[o.level - 1], ofBase: true }, _at, _to, true), o.n);
    o.w.pressShy = PRESS_SHY;
    Object.assign(o, { at: 'sent', t: 0, set: now, way: o.out });
    last = o;
    landed = false;
    o.w.taxi = o;
    seen(o, false);
  }
  /** Down on the strip, `o` goes back to its berth. */
  function land(o) {
    const { position, velocity, quaternion } = o.w.flight, f = _to.copy(AHEAD).applyQuaternion(quaternion);
    const down = glideIn(position, velocity, Math.atan2(f.x, f.z)), rest = wayIn(o.n, lots), from = down[1].t;
    o.way = { keys: [down[0], ...rest.keys.map((k) => ({ ...k, t: k.t + from }))], clear: from + rest.clear };
    Object.assign(o, { at: 'in', t: 0 });
    o.w.dock = null;
    o.w.taxi = o;
    strip = o;
  }
  /** `o` stands at its berth again, to be mended. */
  function park(o) {
    const { w } = o;
    Object.assign(o, { at: 'mends', left: REPAIR_TIME, w: null });
    w.alive = false;
    w.taxi = null;
    emit({ type: 'despawn', id: w.id });
    seen(o, true);
  }
  function ready(o) {
    o.at = 'stands';
    turn.push(o);
  }
  /** `o` was shot down: a new hull from the Medical bay in a while, once, else it is broken. */
  function lose(o) {
    if (strip === o) strip = null;
    o.w = null;
    if (!o.again && bay() > 0) Object.assign(o, { at: 'bay', again: true, left: MEDICAL[bay()] });
    else {
      o.at = 'gone';
      broken.push(`ship${o.i}`);
    }
  }
  const flies = (o) => o.at === 'sent' || o.at === 'up' || o.at === 'home' || o.at === 'in';

  /** The Hangar broken in the fight, those of it stand before it from then on, as the scene has them (gen/baseberths.js). */
  function moveOut() {
    lots = { ...lots, [hangar]: { ...lots[hangar], broken: true } };
    for (const o of own) {
      Object.assign(o, { berth: berthOf(o.n, lots), out: wayOut(o.n, lots) });
      if (o.at === 'in' && o.n >= ON_PADS) o.way = { ...o.way, keys: wayAnew(o.way.keys, o.t, { p: o.w.flight.position, v: o.w.flight.velocity, yaw: o.yaw }, o.n, lots) };
    }
  }

  /** What each of them does next. */
  function stepOwn(dt, over) {
    if (hangar && !lots[hangar].broken && broken.includes(hangar)) moveOut();
    let up = 0, waits = false; // …whether one that comes home waits for the strip: they and those that set out take turns on it
    now += dt;
    for (const o of own) if (flies(o)) up++;
    const goes = !over && turn.length > 0 && up < UP_MOST, down = last === null ? -Infinity : last.set + last.out.down, busy = now > down - LANDS && now < down + CLEARS; // …and whether one that set out has it, or soon will
    for (const o of own) {
      if (o.w && !o.w.alive) lose(o);
      if (o.at === 'bay' && bay() === 0) lose(o);
      if (o.at === 'mends' && Math.floor(o.left / WELDS) !== Math.floor((o.left - dt) / WELDS)) emit({ type: 'weld', pos: new Vector3(rng.range(-3, 3), rng.range(0.5, 1.8), rng.range(-3, 3)).add(_at.set(...o.berth.at)) });
      if ((o.at === 'mends' || o.at === 'bay') && (o.left -= dt) <= 0) {
        if (o.at === 'bay') seen(o, true);
        ready(o);
      }
      const { w } = o;
      if (o.at === 'up' && !w.taxi && w.dmg.hull <= RETREAT_AT * w.dmg.hullMax && !over) {
        o.at = 'home';
        w.dock = { cap: STRIP_HOST, bay: -1, phase: 'approach', leg: 0, point: new Vector3(...HOME_LINE.round[0]) }; // (round what is ahead all the way: see wing.js dockControls)
        Object.assign(w.mind, { foe: null, doing: 'escort', think: 0 });
      }
      if (o.at !== 'home') continue;
      const d = w.dock, off = d.point.distanceTo(w.flight.position);
      const { round, glide } = HOME_LINE;
      if (d.leg === 1) waits = true;
      if (d.leg > round.length - 1) {
        if (off < OVER_IT) land(o);
      } else if (off < TURNS_IN && (d.leg !== 1 || (strip === null && !busy && !(landed && goes)))) { // (where it waits for the strip)
        if (d.leg === 1) [strip, landed] = [o, true];
        d.leg++;
        d.point.set(...round[d.leg] ?? glide);
      }
    }
    if (over || (waits && !landed) || strip !== null || up >= UP_MOST || turn.length === 0) return;
    const [o] = turn;
    if (last && (now < last.set + BETWEEN || now + o.out.down < last.set + last.out.down + runsClear(last.out, o.out))) return;
    send(turn.shift());
  }

  return {
    /** Those that fly. */
    ships,
    /** Whether ship `id` is, or was, one of them. */
    has: (id) => ids.has(id),
    /** What stands at its berth now, by its place in the line; `changed` counts up whenever that does. */
    stands,
    get changed() { return changed; },
    call(n) {
      const p = sim.player.flight.position, a = Math.atan2(p.z, p.x) + (rng.chance(0.5) ? COME.off : -COME.off), way = new Vector3(-Math.sin(a), 0, Math.cos(a));
      _in.set(0, COME.high, 0);
      for (let i = 0; i < n; i++) {
        const at = new Vector3(Math.cos(a) * COME.out, COME.high, Math.sin(a) * COME.out).addScaledVector(way, (i - (n - 1) / 2) * COME.apart);
        enrol(ship({ ship: FLOWN[i % FLOWN.length], look: rng.int(0, 0xffffffff), callsign: '', temper: TEMPER, gun: gunOf(), ofBase: true }, at, _in), 16 + i);
      }
      emit({ type: 'baseShips', count: n });
    },
    /** `w`, one on its way between its berth and the air (`w.taxi`), `dt` further along it. */
    lead(w, dt) {
      const o = w.taxi, { flight: f } = w;
      o.t += dt;
      const yaw = onWay(o.way.keys, o.t, f.position, f.velocity), flat = Math.hypot(f.velocity.x, f.velocity.z);
      const pitch = flat > 30 ? Math.atan2(f.velocity.y, flat) : 0, round = o.yaw === undefined ? 0 : Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)) / dt;
      o.yaw = yaw;
      o.bank = (o.bank ?? 0) + (Math.min(0.5, Math.max(-0.5, round * Math.min(1, flat / 40) * 0.5)) - (o.bank ?? 0)) * Math.min(1, dt * 4);
      _q.setFromAxisAngle(_to.set(0, 1, 0), yaw + Math.PI).multiply(_turn.setFromAxisAngle(_to.set(1, 0, 0), pitch)).multiply(_turn.setFromAxisAngle(_to.set(0, 0, 1), o.bank));
      f.quaternion.rotateTowards(_q, TURN * dt);
      f.throttle = o.at === 'sent' && o.t > o.way.down ? 1 : 0.3;
      if (o.at === 'in' && strip === o && o.t >= o.way.clear) strip = null;
      if (o.t < o.way.keys.at(-1).t) return;
      if (o.at === 'in') park(o);
      else {
        Object.assign(o, { at: 'up', way: null, yaw: undefined, bank: 0 });
        w.taxi = null;
      }
    },
    step(dt, over = false) {
      stepOwn(dt, over);
      for (let i = ships.length - 1; i >= 0; i--) if (!ships[i].alive) ships.splice(i, 1);
    },
  };
}
