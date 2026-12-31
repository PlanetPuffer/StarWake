// The Bloom's attack on your base fought on its ground and over it at once: what its record holds beside a navy's (baseboth.js, which it goes by: one record, plain data, that crosses with you; what of it is on the
// ground without you is baseboth.js createGroundAlone's: a pack marches, wears the tower and is shot one by one, a squad is settled in one stroke). `both.pods` is its great ship, the Crescent: its hull, its parts, the pod in each of its seats, when it broke or went. A pod is one of `both.drops`, a dropship's squad its soldiers:
// it `waits` in the dark for room below, or is `seated`; `crosses`, on its way to the planet's air; `lands`, from there till its last soldier is out; and is `down` till the base has settled it, or `gone`. Above, below or left to itself it is on one clock: the share
// of its lane that it has behind it in space is the share of its long fall seen from the ground, and as it is through above it comes in reach below. `here`: it flies, or its soldiers do, where you are.
import { createRng } from '../core/rng.js';
import { CRESCENT_PLAN } from '../gen/crescentplan.js';
import { SEATS } from '../gen/warships/crescent.js';
import { levelStands } from './base.js';
import { POD_SIDES, SQUAD, lastOfAll, podDraw, podsFor, podsMore, shuffled } from './baseattack.js';
import { BULWARK_COMES, bearerOf, outOf } from './bulwark.js';
import { DIGGER_COMES, diggerOf } from './digger.js';
import { SKYGUARD_COMES, skyguardOf } from './skyguard.js';
import { BELLS_MOST, POD_FLIGHT, POD_TIME, offSeat } from './podtime.js';
import { LADEN } from './crescent.js';
import { CHARGE } from './crescentcharge.js';

/** s from where a pod sets out till it is in the planet's air, below and by itself: from the dark, and from its seat; so much of that is behind the first of them as you arrive. */
export const POD_WAY = Object.freeze({ dark: POD_FLIGHT.dark, seat: offSeat(POD_FLIGHT.lane), begun: Object.freeze([0.25, 0.5]) });
/** Its great ship stays so long after its last pod has gone, to be fought (s). */
export const STAYS = 60;
/** The attack's waves by the clock, in place of a navy's (baseboth.js wavesAt): a siege's five, as on the ground alone, in the time a navy's four take. */
export const podWavesAt = (size) => ({ first: 0, lasts: size === 'siege' ? 68 : 84, breath: [12, 12] });
/**
 * A pack left to the base (baseboth.js createGroundAlone): it `marches` from where its pod stands, about as long as it does below, breaks what it breaks as it gets in, and goes in one by one from then on: the tower sinks a little each second, and the base shoots a whole pack in what is left of
 * `takes` s, a hurt one sooner. So who comes back in time finds what is left of both, its soldiers outside a wall that stands. `most`: what a whole pack would take in all, were none of it shot, with a whole wave of them (`together`) down; the less, the fewer they are. `past`: how much of that the base's guard keeps off, as with a navy's squads (baseboth.js ALONE).
 */
export const PODS_ALONE = Object.freeze({ marches: 30, takes: 60, together: 4, most: Object.freeze({ assault: 0.31, siege: 0.24 }), past: 0.001, luck: Object.freeze([0.5, 1.5]) });
export function podsAlone(both) {
  const { bulwarks, diggers, skyguards, waves } = podsOf(both), { each } = both.pods, share = SQUAD / each, there = (kind, of) => both.drops.filter((d) => d.at === 'down' && d[of] && (!d.squad || d.squad.some((v) => v[kind]))).length;
  return {
    ...PODS_ALONE, lands: POD_TIME.falls + POD_TIME.drills + POD_TIME.stands + POD_TIME.out * each,
    /** Pod `d` has opened: whether a bulwark came out of it, or a digger or a sky guard, and for how many of its soldiers, as basepods.js has it. */
    opened(d) {
      const n = waves[d.w]?.length, taken = bulwarks ? bearerOf(bearerDraw(both, d.w), n) : -1;
      d.bears = d.i === taken && there('bulwark', 'bears') < BULWARK_COMES.most ? bulwarks : 0;
      const other = diggers ? diggerOf(diggerDraw(both, d.w), n, taken) : -1;
      d.digs = d.i === other && there('digger', 'digs') < DIGGER_COMES.most ? diggers : 0;
      d.guards = skyguards && d.i === skyguardOf(skyguardDraw(both, d.w), n, taken, other) && there('skyguard', 'guards') < SKYGUARD_COMES.most ? skyguards : 0;
    },
    /** All that came out of `d`, as the record has a squad. */
    squad: (d) => outOf(each, d.bears, d.digs, d.guards).map((v) => ({ ...v, hull: 1, at: null, stands: null, counts: v.counts * share })),
    /** `n` soldiers of `d`'s are shot, the last out first; a bulwark, a digger or a sky guard is as much work as those it came for, and what is left of it does as much less. */
    shot(d, n) {
      const squad = d.squad.map((v) => ({ ...v }));
      for (; n > 0 && squad.length > 0; n--) {
        const v = squad.at(-1);
        v.counts -= share;
        if (v.counts < share / 2) squad.pop(); else v.hull = Math.min(v.hull, v.counts / share / (d.bears || d.digs || d.guards));
      }
      d.squad = squad;
    },
  };
}
/** The stream which pod of wave `w` bears a bulwark is drawn on, above and below. */
export const bearerDraw = ({ seed }, w) => createRng(seed).fork(`pod bulwark ${w}`);
/** …and which bears a digger. */
export const diggerDraw = ({ seed }, w) => createRng(seed).fork(`pod digger ${w}`);
/** …and which a sky guard. */
export const skyguardDraw = ({ seed }, w) => createRng(seed).fork(`pod skyguard ${w}`);

const PEAKS = CRESCENT_PLAN.parts.filter(({ kind }) => kind === 'peak').map(({ name }) => name);

/** What the Bloom sends in an attack fought in both places (baseattack.js podsFor), the same above and below. */
export const podsOf = ({ seed, sector, size, base }) => podsFor(sector, size, createRng(seed).fork('both pods apart'), true, true, lastOfAll(seed, levelStands(base.sat)), podsMore(size, levelStands(base.sat)));
/** Its part of the record as the attack begins. */
export function beginPods(at) {
  const { each, waves, ship } = podsOf(at), first = waves[0].map((_, n) => n);
  return {
    each, total: waves.flat().length, fromDark: waves.reduce((n, lots, w) => n + (ship.includes(w) ? 0 : lots.length), 0), dark: 0,
    next: first.length, told: { w: 0, offShip: false, left: first }, // the number of the next pod that has none, and those of the wave that is told of, or on, that have not set out
    ship: { at: 'due', seats: SEATS.map(() => 1), hull: 1, yours: 0, parts: {}, out: 0, packs: 0, bears: null, charge: { next: LADEN.charges, onSat: true }, wait: 0, horn: 0, idle: 0, place: null, went: null },
  };
}

/** The side of the base pod `n` comes down on: no two of a wave on one, for four in a row take four of the five; where a wave may have more than four (podsMore), any five in a row take all five, in one order over and over. */
export function sideOf({ seed, size, base }, n) {
  const draw = podDraw(seed, true), out = shuffled(draw, [...POD_SIDES]);
  if (podsMore(size, levelStands(base?.sat))) return out[n % out.length];
  while (out.length <= n) {
    const was = out.slice(-POD_SIDES.length);
    out.push(...shuffled(draw, was.slice(0, 2)), ...was.slice(2));
  }
  return out[n];
}

/** …and the first of wave `w`, or, if none of that has set out nor is told of, the next one. */
export const sideOfWave = (both, w) => sideOf(both, both.drops.find((d) => d.w === w)?.n ?? (both.pods.told.w === w ? both.pods.told.left[0] : undefined) ?? both.pods.next);

/** Wave `w` of `both`, `count` pods, is told of: each has its number from now on, whatever sets out before it. The sides they come down on. */
export function tellsOf(both, w, count, offShip) {
  const left = Array.from({ length: count }, () => both.pods.next++);
  both.pods.told = { w, offShip, left };
  return left.map((n) => sideOf(both, n));
}
/** How many of wave `w`'s `lots` there are pods for: of its ship's, as many as `seats` has that no wave is owed. */
export const podsFit = (both, lots, offShip, seats) => (offShip ? Math.min(lots.length, seatsFree(both, seats)) : lots.length);

/** Pod `n` of `both`, the next without a number if none is said, sets out, of wave `w`, `at` 'waits' (from the dark) or 'seated'. */
export function podOut(both, w, at, n = both.pods.next++) {
  both.sent++;
  const d = { n, w, i: both.drops.filter((o) => o.w === w).length, at, dark: at === 'waits', gone: 0, seat: null, lit: null, was: null, t: 0, alone: 0, there: false, share: 0, went: 0, hull: 1, spot: null, pack: null, squad: null, stands: null };
  if (d.dark) both.pods.dark++;
  if (d.dark && w === 0) d.gone = createRng(both.seed).fork(`pod begun ${n}`).range(...POD_WAY.begun);
  both.drops.push(d);
  return d;
}
/** Wave `w` of `both`, told of, calls for the next of its pods: from the dark, or, `offShip`, one of those that are left in the ship's seats and are owed to no wave yet. Null with none. */
export function podDue(both, w, offShip, seats = seatsLeft(both)) {
  const { told } = both.pods;
  if (told.w !== w || told.left.length === 0 || (offShip && seatsFree(both, seats) === 0)) return null;
  return podOut(both, w, offShip ? 'seated' : 'waits', told.left.shift());
}
/** What `w` is of a pod that is of no wave. */
export const NO_WAVE = -1;
/** Its hurt ship lets one more go before any wave calls for it: of none, or, with no more in its `seats` than the wave it has been told of is to have, the next of that, early. */
export function podEarly(both, seats) {
  const { told } = both.pods, of = told.offShip && told.left.length > 0 && told.left.length >= seatsFree(both, seats);
  return of ? podOut(both, told.w, 'seated', told.left.shift()) : podOut(both, NO_WAVE, 'seated');
}
/** How many of the pods in its ship's `seats` are owed to no wave yet. */
export const seatsFree = (both, seats = seatsLeft(both)) => Math.max(0, seats - both.drops.reduce((n, d) => n + (d.at === 'seated'), 0));

const flies = ({ at }) => at === 'due' || at === 'here';
/** Whether its great ship is still to come, or there. */
export const shipLeft = ({ pods }) => flies(pods.ship);
export const seatsLeft = ({ pods: { ship } }) => (flies(ship) ? ship.seats.reduce((n, hull) => n + (hull > 0), 0) : 0);
/** Its beams do your satellite harm: with a tip of its horns left. */
export const hasPeak = ({ parts }) => PEAKS.some((name) => (parts[name] ?? 1) > 0);
/** s a pod of the record takes to the planet's air, and is still off it. */
export const wayOf = (d) => (d.dark ? POD_WAY.dark : POD_WAY.seat);
export const stillOff = (d) => (1 - d.gone) * wayOf(d);

/** Its soldiers on the ground or on their way to it, those of the pods `here` aside. */
export const soldiersOf = ({ pods, drops }) => drops.reduce((n, d) => n + (d.at === 'crosses' || d.at === 'lands' ? pods.each : d.at === 'down' ? (d.squad ? Math.round((d.squad.reduce((m, v) => m + v.counts, 0) * pods.each) / SQUAD) : pods.each) : 0), 0);
/** Whether another pod may set out, with so many soldiers of those `here`: no more are on the ground at once than a frame has room for. */
export const roomBelow = (both, here) => soldiersOf(both) + here + both.pods.each <= BELLS_MOST;
/** Those that wait in the dark set out, while there is room. */
export function setsOut(both, room) {
  for (const d of both.drops) if (d.at === 'waits' && room()) d.at = 'crosses';
}

/** How many of its pods are undecided, one that is open by the soldiers left of it (`loadLeft`: baseboth.js). */
export const podsLeft = (both, loadLeft) => both.pods.fromDark - both.pods.dark + seatsLeft(both) + both.drops.reduce((n, d) => n + (d.at === 'seated' ? 0 : loadLeft(d)), 0);

/**
 * While you are below its great ship goes round over the clouds, and charges by its clock: `dt` on; whether its beams are on your satellite now. It goes for that as it does above (crescentcharge.js satOf): one charge in two, once the first of its pods is away,
 * and only as it `owes` pods or has none `left` in its seats; else at a ship. Its brood's clock runs on, too. `held`: hurt by you so far, it lets its last pods go first.
 */
export function shipAlone(both, dt, held, owes, left) {
  const { ship } = both.pods, { charge } = ship;
  if (ship.at !== 'here') return false;
  if (ship.bears !== null) ship.bears -= dt;
  charge.next -= dt;
  if (held) charge.next = Math.max(charge.next, CHARGE.wind);
  if (charge.next > 0) return false;
  const atSat = charge.onSat && hasPeak(ship) && left < SEATS.length && (owes || left === 0);
  Object.assign(charge, { next: charge.next + CHARGE.every, onSat: !atSat });
  return atSat;
}
