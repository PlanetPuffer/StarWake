// Escort (the objective sectors design, "Escort"): your side's convoy of three freighters crosses the sector from one
// edge toward a warp point at the far side, slowly, and the holder's attackers come in groups along the route, from
// ahead and the flanks, for the freighters. Won with any freighter through. This module is pure: it plans the sector
// from its own stream and says where each freighter flies; the world builds, flies and hurts them (see world.js), on
// the distress call's freighter (distress.js), and the frame settles it (objectives.js).
import { Vector3 } from 'three';
import { FREIGHTER_LOOKS } from '../gen/shipkit/freighters.js';
import { planWaves } from './run.js';
import { objectiveSizing } from './objectives.js';

/** The convoy: this many freighters. */
export const CONVOY_SIZE = 3;
/** The route runs through the arena's middle, this long: from one edge toward a warp point at the far side. */
export const ROUTE_LENGTH = 2800;
/**
 * The convoy's formation, each freighter's lane `[across, back]` off the route's line at its head: a vee, the lead on
 * the line, the other two this far to either side and back (well apart: each is about 20 long and 10 wide).
 */
export const FORMATION = Object.freeze([[0, 0], [-45, 55], [45, 55]].map(Object.freeze));
/** You start this far off the lead's left, level with it, facing along the route. */
export const BESIDE = 110;
/** A freighter steers for its lane this far ahead of where it is along it, so it closes on the lane gently. */
const LANE_LEAD = 120;
/**
 * The attacks: one for each of the sector's waves, sized as its space's sizing says (see objectives.js
 * objectiveSizing). The convoy gets a fair start, a rule of the sector: the first attack comes only once the convoy
 * has been under way FAIR_START, from ahead of it, FAIR_AHEAD out, so you can meet it before it reaches the
 * freighters. The rest come once the convoy is this far along its route (evenly from ATTACK_FIRST to ATTACK_LAST), so
 * the last leaves it time to get through.
 */
export const FAIR_START = 15;
export const FAIR_AHEAD = 650;
export const ATTACK_FIRST = 0.25;
export const ATTACK_LAST = 0.72;
/** An attack from ahead after the first comes in this far ahead of the convoy's lead; one from a flank this far off its side… */
export const ATTACK_AHEAD = 480;
export const ATTACK_FLANK = 450;
/** …and this far ahead of its middle. */
export const FLANK_AHEAD = 150;
/** Where the attacks after the first come from, drawn evenly (the first comes from ahead, where you can meet it). */
export const ATTACK_FROM = Object.freeze(['ahead', 'left', 'right']);

/**
 * An escort sector `s` held by `territory`, of `mix` (`{ kind: 'escort', wing }`), from its own stream `rng` (the
 * sector seed's `convoy` fork): `{ heading, looks, kinds, attacks }`. `heading` is the route's first try, an angle round the
 * up axis (the world turns it until the route is clear of the bodies' heat); `looks`, each freighter's design and
 * livery seed; `kinds`, how each is drawn (FREIGHTER_LOOKS), both in every convoy; `attacks`, each `{ at, from, ahead, groups }`: the convoy's progress it comes at (0 to 1; the first
 * at 0, held for the fair start), where it comes from (ahead, left, right), how far ahead (FAIR_AHEAD for the first,
 * else ATTACK_AHEAD) and its groups, a wave of the sector's raiders with no field's creatures (the holder's attackers,
 * not the field's), no twist and no rogue raid, its elites, kits and sides as a wave's (see planWaves), each drawn from
 * a fork of its own; with a wing, enlarged as a squadron's of that many, and more for each of the `veterans` of your
 * squadron flying in it (see sectormix.js waveScale).
 */
export function planEscort(rng, s, { territory, mix, veterans = 0 }) {
  const heading = rng.range(0, 2 * Math.PI);
  const looks = Array.from({ length: CONVOY_SIZE }, () => rng.int(0, 0xffffffff));
  const waves = planWaves(rng.fork('attacks'), s, null, {
    territory, mix, weight: objectiveSizing(mix, territory).weight, veterans,
    eliteRng: rng.fork('elites'), kitRng: rng.fork('kits'), sideRng: rng.fork('sides'),
  });
  const step = waves.length > 2 ? (ATTACK_LAST - ATTACK_FIRST) / (waves.length - 2) : 0;
  const attacks = waves.map((groups, w) => (w === 0
    ? { at: 0, from: 'ahead', ahead: FAIR_AHEAD, groups }
    : { at: ATTACK_FIRST + (w - 1) * step, from: rng.pick(ATTACK_FROM), ahead: ATTACK_AHEAD, groups }));
  return { heading, looks, kinds: kindsOf(rng.fork('kinds')), attacks };
}

/** How each freighter of a convoy is drawn: one of them unlike the rest. */
function kindsOf(rng) {
  const odd = rng.int(0, CONVOY_SIZE - 1), most = rng.int(0, 1);
  return Array.from({ length: CONVOY_SIZE }, (_, lane) => FREIGHTER_LOOKS[lane === odd ? 1 - most : most]);
}

/**
 * The route through an arena for a heading: `{ start, end, dir, across, length }`, from `length` / 2 behind the
 * middle (a convoy's ROUTE_LENGTH unless given: an intercept's courier flies a shorter one) to as far ahead of it along
 * `dir` (level, at `angle` round the up axis), `across` its right.
 */
export function routeAt(angle, length = ROUTE_LENGTH) {
  const dir = new Vector3(Math.sin(angle), 0, -Math.cos(angle));
  const across = new Vector3(-dir.z, 0, dir.x);
  return { start: dir.clone().multiplyScalar(-length / 2), end: dir.clone().multiplyScalar(length / 2), dir, across, length };
}

/** Where freighter `lane` (an index into FORMATION) of a convoy on `route` starts its lane, into `out`. */
export function laneStart(route, lane, out = new Vector3()) {
  const [a, b] = FORMATION[lane];
  return out.copy(route.start).addScaledVector(route.across, a).addScaledVector(route.dir, -b);
}

/** How far along its lane (0 to 1, and past 1 once through) a convoy freighter at `position` in `lane` is. */
export function progressOf(route, lane, position) {
  const back = FORMATION[lane][1];
  return ((position.x - route.start.x) * route.dir.x + (position.z - route.start.z) * route.dir.z + back) / route.length;
}

const _lane = new Vector3();

/** The way convoy freighter `f` (its `lane`) on `route` flies now, into `out`: at its lane LANE_LEAD ahead of it. */
export function laneCourse(route, f, out) {
  const p = Math.max(0, progressOf(route, f.convoy, f.flight.position));
  laneStart(route, f.convoy, _lane).addScaledVector(route.dir, p * route.length + LANE_LEAD);
  return out.copy(_lane).sub(f.flight.position).normalize();
}
