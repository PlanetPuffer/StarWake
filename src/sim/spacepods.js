// The Bloom's shell pods in the attack on your base fought in space (basespace.js; the design of its attack on Cairn, sections 3 to 5):
// the same as fall on its ground (basepods.js), each on a lane of its own to the way down: from far out, or from its seat on the
// Crescent, which lets its eight go one by one. One shot in its seat or on its way is lost with all in it. The fight asks of it what
// it asks of a navy's dropships.
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { POD_REACH } from '../gen/shipplan.js';
import { SEATS } from '../gen/warships/crescent.js';
import { hullPoint } from './boss.js';
import { isSpent } from './crescentbeam.js';
import { arriving } from './hyperspace.js';
import { RING } from './ring.js';
import { podDue, podEarly, roomBelow, setsOut } from './podsboth.js';
import { POD_FLIGHT, offSeat } from './podtime.js';

/** A pod's lane: so many s from end to end, from `far` out, within `spread` radians to a side of the way they come and so steep a way down (`high`, radians), to within `apart` of the way down's middle. */
export const POD_LANE = Object.freeze({ takes: POD_FLIGHT.dark, far: 1580, spread: 0.42, high: Object.freeze([0.1, 0.42]), apart: 90 });
/** Of those that get down, every so many-th breaks one thing. */
export const POD_BREAKS = 2;
/** …and each takes this share of the tower, by the attack's size: with as many pods at every sector, as much at any. */
export const POD_ON_TOWER = Object.freeze({ raid: 0, assault: 1 / 7, siege: 1 / 11 });
/** Its hull up here, of one's over the ground: it is met alone, with nobody's guns but the base's few ships' beside yours (as basespace.js DROPSHIP_UP). */
export const POD_UP = 0.24;
/** In an attack the Crescent comes to, every pod is so many times as big as one of a raid: as wide as the seat it lies in. */
export const POD_BIG = 2;
/**
 * In an attack the Crescent comes to the first are on their way as you arrive, so much of their lane behind them; as big as those are they are longer on it, that would take `BEGUN_TAKES` s from end to end: at a raid's pace they were down before a base that no
 * satellite had warned had one ship up to meet them, and it was that, not its guns, that one with a satellite won by. Those from the dark after them take `DARK_TAKES`. (In an attack fought on the ground too they keep the raid's pace, by which the base below reckons with them: podsboth.js.)
 */
export const POD_BEGUN = Object.freeze([0.2, 0.42]);
export const BEGUN_TAKES = 95;
export const DARK_TAKES = 36;
/**
 * One let go of its seat: lit for `lit` s before; pushed off along its own length by `push` units in `pushes` s and out past the ship's bow by `ahead`, and `beside` it on the side it goes down by, in `clears`, or it would fall through a horn; turned over with its foot the way it goes in `turns`; `held` s after it falls, at `pace` u/s, gained in `gains` s. The ship lets
 * them go so many s `apart`, from alternate horns, so many units off the way down (`within`: from its way round and no nearer, so that none has a shorter way) and not as its beam is under way, nor for `gathers` s after it has lain spent: the time its charge once cost it on the way back to its ring, without which its last ones went 13 s sooner and felled the tower (in space only: fought below, its pods keep the raid's own clock, crescentabove.js `lights`); once you and your wing have shot `hurt` of its hull off it one every `rush` s, whether they are due or not, however far off it still is, and as near as `least` (right over it they would fall back through it): its answer to who goes for it first. What your base's ships and satellite do to it hurries none, or they would bring the pods down themselves.
 */
export const LET_GO = Object.freeze({ lit: 1.3, push: 34, pushes: 1.8, ahead: 60, beside: 130, clears: 3.5, held: POD_FLIGHT.held, turns: 1.9, pace: POD_FLIGHT.pace, gains: POD_FLIGHT.gains, gathers: 20, within: Object.freeze([RING - 50, 1000]), least: 250, apart: Object.freeze([2.6, 4.4]), hurt: 0.3, rush: 3 });
const TELLS = 60;   // units: no two of a wave set out nearer to each other
const STANDS = 13;  // units: a pod's middle over the seat it stands in (gen/shipkit/bloomarmy.js: 6.5 over its foot, and twice as big)
const BURNS = 0.28; // s between two that burn in their seats, the ship broken
const CARRIED = 8;  // s: what a pod has of its ship's own way dies away in about so long

const UP = new Vector3(0, 1, 0), _was = new Vector3(), _a = new Vector3(), _q = new Quaternion();
const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** Seat by seat: where its pod's middle is and how it lies, tip out, in the ship's own frame. */
export const POD_LIES = SEATS.map(({ at, out, horn }) => ({ at: new Vector3(...at).addScaledVector(new Vector3(...out), STANDS), out: new Vector3(...out), turn: new Quaternion().setFromUnitVectors(UP, new Vector3(...out)), horn }));

/**
 * Pods over `sim`'s base, `out` the way up from it, `way` the level way they come, `across` that, `through` where one is down; `pod(at, turn, reach)`: one made; `gone(ship)`: one let go of. `big`: the Crescent comes with them.
 * `sent(ship)`: one is on its way. `lands(n)`: the `n`th is down on Cairn; it gives how many more its tower stands, or null.
 * `both`: the attack is fought on the ground as well, this its record (podsboth.js): its pods go on from that, and one that is through is its again; `kept()` gives it as it stands. Each draws on a stream of its own there.
 */
export function createSpacePods({ sim, emit, pod, gone }, { rng: draws, out, way, across, through, big = false, sent = () => {}, lands, both = null }) {
  const rng = draws.fork('pods'), landings = [], crossing = (k) => k.phase === 'crosses' && k.ship.alive, aboard = (k) => (k.phase === 'seated' || k.phase === 'lights') && k.ship.alive;
  let down = 0, host = null, owed = 0, wait = 0, horn = 0, burning = 0;

  /** Where one sets out: anywhere of a broad front, high or low, off the others that are there. */
  function start(rng, tried = 12) {
    let at = null;
    for (let tries = 0; tries < tried; tries++) {
      const high = rng.range(...POD_LANE.high);
      at = way.clone().applyAxisAngle(out, rng.range(-POD_LANE.spread, POD_LANE.spread)).multiplyScalar(POD_LANE.far * Math.cos(high)).addScaledVector(out, POD_LANE.far * Math.sin(high));
      if (landings.every((k) => !crossing(k) || k.start.distanceTo(at) > TELLS)) break;
    }
    return at;
  }
  /** Where one comes down, and how it lies as it goes there from `from`: its foot ahead. */
  function lane(from, rng) {
    const to = through.clone().addScaledVector(across, rng.range(-POD_LANE.apart, POD_LANE.apart)), long = from.distanceTo(to), back = from.clone().sub(to).normalize();
    return { start: from, at: to, from: back, long, turn: new Quaternion().setFromUnitVectors(UP, back).multiply(new Quaternion().setFromAxisAngle(UP, rng.range(0, 2 * Math.PI))) };
  }
  /** One made at `at`, held where `step` has it, not on its own flight (see the world's anchored). */
  function made(at, turn) {
    const ship = Object.assign(pod(at, turn, big ? POD_REACH * POD_BIG : null), { landing: true }), { dmg } = ship;
    dmg.hull = dmg.hullMax *= POD_UP;
    return ship;
  }

  /** Pod `k` in its seat stands as the ship does. */
  function sits(k) {
    const { flight: f } = k.ship, { at, turn } = POD_LIES[k.seat];
    hullPoint(host, at, f.position);
    f.quaternion.copy(host.flight.quaternion).multiply(turn);
    f.velocity.copy(host.flight.velocity);
    f.spin.set(0, 0, 0);
    k.ship.arrival = host.arrival > 0 ? host.arrival + 1 : 0; // (it comes as its ship does, and is not told of as a ship of its own)
  }
  /** The next to go: from the other horn than the last, while that has one. */
  function next() {
    const of = (other) => landings.find((k) => k.phase === 'seated' && k.ship.alive && (!other || POD_LIES[k.seat].horn !== horn));
    return of(true) ?? of(false);
  }
  /** How the ship stands as one is let go of `at`, for the record. */
  const asItIs = (at) => ({ at: at.toArray(), lies: host.flight.quaternion.toArray(), goes: host.flight.velocity.toArray() });
  /** The way of the pod off seat `seat`, let go of as `was` (asItIs) says: its lane, and what takes it clear of the ship. */
  function off(seat, was, rng) {
    const q = new Quaternion(...was.lies), down = lane(new Vector3(...was.at), rng), side = _a.set(1, 0, 0).applyQuaternion(q).dot(down.from) > 0 ? -1 : 1;
    return { ...down, was, sat: q.clone().multiply(POD_LIES[seat].turn), push: POD_LIES[seat].out.clone().applyQuaternion(q), clear: new Vector3(side * LET_GO.beside, 0, -LET_GO.ahead).applyQuaternion(q), carried: new Vector3(...was.goes) };
  }
  /** Pod `k` on its way stands where it has come to. */
  function stands(k) {
    const { flight: f } = k.ship;
    f.position.copy(k.start).lerp(k.at, k.gone / k.long);
    if (!k.sat) return;
    const on = 1 - k.gone / k.long;
    f.position.addScaledVector(k.push, LET_GO.push * ease(k.t / LET_GO.pushes) * on).addScaledVector(k.clear, ease(k.t / LET_GO.clears) * (1 - (1 - on) ** 4)).addScaledVector(k.carried, CARRIED * (1 - Math.exp(-k.t / CARRIED)) * on);
    f.quaternion.slerpQuaternions(k.sat, k.turn, ease(k.t / LET_GO.turns));
  }
  /** Pod `k` is let go of. */
  function letGo(k) {
    const { flight: f } = k.ship;
    Object.assign(k, off(k.seat, asItIs(f.position), of(k.drop)), { phase: 'crosses', t: 0, gone: 0 });
    if (k.drop) Object.assign(k.drop, { at: 'here', seat: k.seat, lit: null });
    emit({ type: 'pod', what: 'sent', id: k.ship.id, pos: f.position.clone(), side: null, seat: k.seat });
    sent(k.ship);
  }
  /** The stream pod `d` of the record draws on, or that of them all. */
  const of = (d) => (d ? createRng(both.seed).fork(`pod lane ${d.n}`) : rng);
  const isOwed = (d) => d.at === 'seated' && d.lit === null, free = () => landings.reduce((n, k) => n + Number(k.phase === 'seated' && k.ship.alive), 0);
  /** How far one let go of its seat is along its lane `t` s after. */
  const flown = (t) => { const on = Math.max(0, t - LET_GO.held); return LET_GO.pace * (on < LET_GO.gains ? on * on / (2 * LET_GO.gains) : on - LET_GO.gains / 2); };
  /** Those of the record that set out from the dark, those on their way as you come, and one of the ship's as it is lit. */
  function comesOn(d) {
    const was = d.dark ? null : d.was ?? (host && asItIs(hullPoint(host, POD_LIES[d.seat].at, new Vector3()))), l = was ? off(d.seat, was, of(d)) : lane(start(of(d), 1), of(d)), t = d.dark ? 0 : d.gone * offSeat(l.long), gone = d.dark ? d.gone * l.long : Math.min(l.long, flown(t)), ship = made(l.start.clone(), l.turn), again = d.gone > 0 && !(d.w === 0 && both.legs === 0), k = { n: landings.length, wave: d.w, phase: 'crosses', t, ...l, gone, eases: !d.dark, ship, broke: undefined, drop: d, ...(was && { seat: d.seat }) };
    stands(k);
    ship.dmg.hull = ship.dmg.hullMax * d.hull;
    landings.push(k);
    if (!again) emit({ type: 'pod', what: 'sent', id: ship.id, pos: ship.flight.position.clone(), side: null });
    sent(ship);
    d.at = 'here';
  }
  const room = () => !both || roomBelow(both, both.pods.each * landings.reduce((n, k) => n + Number(Boolean(k.drop) && (crossing(k) || (k.phase === 'lights' && k.ship.alive))), 0));
  function stepShip(dt) {
    const s = host.laden;
    if (!host.alive) { // it burns, and they with it
      if ((burning -= dt) > 0) return;
      burning = BURNS;
      const k = landings.find(aboard);
      if (k) { breaks(k, 'seat'); gone(k.ship); }
      return;
    }
    s.left = 0;
    let lit = false;
    for (const k of landings) if (aboard(k)) { s.left++; lit ||= k.phase === 'lights'; }
    if (both) owed = Math.min(free(), both.drops.reduce((n, d) => n + Number(isOwed(d)), 0));
    if (s.left === 0) owed = 0;
    s.rushed ||= s.yours >= LET_GO.hurt * host.dmg.hullMax;
    if (isSpent(host)) wait = Math.max(wait, LET_GO.gathers); // (kept in `wait`, it is in the record of an attack fought below too)
    wait = (s.rushed ? Math.min(wait, LET_GO.rush) : wait) - dt;
    const off = host.flight.position.length(), due = s.left > 0 && (owed > 0 || s.rushed);
    s.goes = due || lit;
    if (!due || lit || wait > 0 || arriving(host) || host.beam.phase !== null || (s.rushed ? off < LET_GO.least : off < LET_GO.within[0] || off > LET_GO.within[1]) || !room()) return;
    const d = both?.drops.find(isOwed), k = landings.find((l) => d && d.seat !== null && l.seat === d.seat && l.phase === 'seated' && l.ship.alive) ?? next(); // (the one that was next below is so here)
    if (both) {
      k.drop = d ?? podEarly(both, free());
      k.drop.at = 'here';
    }
    Object.assign(k, { phase: 'lights', t: 0 });
    horn = POD_LIES[k.seat].horn;
    wait = owed > 0 ? (both ? createRng(both.seed).fork(`pod apart ${k.drop.n}`) : rng).range(...LET_GO.apart) : LET_GO.rush;
    owed = Math.max(0, owed - 1);
  }
  function breaks(k, how) {
    Object.assign(k, { phase: 'broken', broke: how, t: 0 });
    if (k.drop) k.drop.at = 'gone';
    emit({ type: 'pod', what: 'breaks', id: k.ship.id, pos: k.ship.flight.position.clone(), side: null, ...(k.seat !== undefined && { seat: k.seat }) });
  }

  return {
    landings,
    /** One of wave `w` sets out from the dark, or, `begun`, is on its way already. */
    send(w, begun = false) {
      const l = lane(start(rng), rng), had = begun ? rng.range(...POD_BEGUN) : 0, ship = made(l.start.clone().lerp(l.at, had), l.turn);
      landings.push({ n: landings.length, wave: w, phase: 'crosses', t: 0, ...l, gone: had * l.long, takes: begun ? BEGUN_TAKES : big ? DARK_TAKES : POD_LANE.takes, ship, broke: undefined });
      emit({ type: 'pod', what: 'sent', id: ship.id, pos: ship.flight.position.clone(), side: null });
      sent(ship);
    },
    /** Wave `w` of an attack fought below as well calls for one, from the dark or, `offShip`, out of its seats. */
    calls(w, offShip) { podDue(both, w, offShip, free()); },
    /** What the record had on its way up here. */
    again() { for (const d of both.drops) if (d.at === 'crosses') comesOn(d); },
    /** The Crescent `c` is here with a pod in each of its seats, but, back in an attack fought below as well, those that are empty. */
    aboard(c) {
      host = c;
      const as = both?.pods.ship;
      if (as) [wait, horn] = [as.wait, as.horn];
      POD_LIES.forEach(({ at, turn }, seat) => {
        if (as && !(as.seats[seat] > 0)) return;
        const q = c.flight.quaternion.clone().multiply(turn), k = { n: landings.length, wave: null, phase: 'seated', t: 0, seat, start: null, at: null, from: null, turn: q, long: 1, gone: 0, ship: made(hullPoint(c, at, new Vector3()), q), broke: undefined };
        k.ship.seatedOn = k.ship.brought = c;
        if (as) {
          k.ship.dmg.hull = k.ship.dmg.hullMax * as.seats[seat];
          const lit = both.drops.find((d) => d.at === 'seated' && d.lit !== null && d.seat === seat);
          if (lit) Object.assign(k, { phase: 'lights', t: lit.lit, drop: Object.assign(lit, { at: 'here' }) });
        }
        landings.push(k);
        sits(k);
      });
      const all = landings.filter((k) => k.seat !== undefined && k.wave === null);
      Object.assign(c.laden, { left: all.length, pods: all });
    },
    /** One more of its is due to go. */
    owes() { owed++; },
    /** How many lie in its seats, and how many it still owes a wave. */
    get left() { return host?.alive ? landings.reduce((n, k) => n + Number(aboard(k)), 0) : 0; },
    get owed() { return host ? Math.min(owed, this.left) : owed; },
    /** How many of its seats have a pod that is not lit. */
    get free() { return host?.alive ? free() : 0; },
    /** How many are on their way. */
    get up() { return landings.reduce((n, k) => n + Number(crossing(k)), 0); },
    step(dt) {
      if (both) {
        setsOut(both, room);
        this.again();
      }
      if (host) stepShip(dt);
      if (host) host.laden.bare = this.left === 0 && this.up > 0;
      for (const k of landings) {
        k.t += dt;
        if (aboard(k)) {
          if (k.phase === 'lights' && k.t >= LET_GO.lit && host.alive) { letGo(k); k.ship.seatedOn = null; } else sits(k);
          continue;
        }
        if (!crossing(k)) continue;
        const { ship } = k, { flight: f } = ship, held = ship.stun > 0;
        if (held) k.t -= dt;
        else k.gone = Math.min(k.long, k.gone + (k.seat === undefined && !k.eases ? (dt * k.long) / (k.takes ?? POD_LANE.takes) : dt * LET_GO.pace * Math.min(1, Math.max(0, k.t - LET_GO.held) / LET_GO.gains)));
        _was.copy(f.position);
        stands(k);
        f.velocity.copy(f.position).sub(_was).divideScalar(dt);
        if (k.gone < k.long) continue;
        Object.assign(k, { phase: 'past', t: 0 });
        emit({ type: 'dropshipPast', id: ship.id, pos: f.position.clone(), pod: true, stands: lands(++down, k) });
        gone(ship);
      }
    },
    /** The record's pods as they stand, and what is in each of the ship's seats. */
    kept() {
      const as = new Map(), seats = both.pods.ship.seats.map((hull, n) => { const k = host && landings.find((l) => l.seat === n && l.wave === null); return !host ? hull : k && aboard(k) && host.alive ? k.ship.dmg.hull / k.ship.dmg.hullMax : 0; });
      for (const k of landings) {
        if (k.drop?.at !== 'here') continue;
        const hull = k.ship.dmg.hull / k.ship.dmg.hullMax;
        if (k.phase === 'lights') as.set(k.drop, host.alive ? { at: 'seated', seat: k.seat, lit: k.t, hull } : { at: 'gone' });
        else as.set(k.drop, { at: 'crosses', gone: k.drop.dark ? k.gone / k.long : Math.min(1, k.t / offSeat(k.long)), hull, was: k.was ?? null });
      }
      let left = seats.filter((hull) => hull > 0).length - landings.filter((k) => k.phase === 'lights' && k.ship.alive).length;
      return { drops: both.drops.map((d) => ({ ...d, ...as.get(d), ...(isOwed(d) && host && left-- <= 0 && { at: 'gone' }) })), seats, wait: Math.max(0, wait), horn };
    },
    /** `ship` is shot down: with all that was in it. */
    fell(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k && (k.phase === 'crosses' || k.phase === 'seated' || k.phase === 'lights')) breaks(k, k.phase === 'crosses' ? 'crosses' : 'seat');
    },
  };
}
