// Where the base's own ships stand at home, and how each goes from there to the air and back (the home-planet design's §2):
// the first eight on the pads south of the strip, two a pad, the rest in the Hangar's halls, whose mouths open on the strip
// from under the wall. A ship rolls all the way, its nose ahead: off its place, down the paving and round onto the strip,
// along it and off its end. Home, it comes in over the strip's inland end, brakes, turns off it and goes round to its place
// from behind, so that it stands ready to go; one of the halls goes in at their gate and comes to its place through them.
// Pure; the sim moves them (sim/baseships.js), the scene stands them (render/base/parked.js) and paves the ways (render/base/taxiways.js).
import { Vector3 } from 'three';
import { HALLS, LEVEL, PADS, PAD_ASIDE, STRIP, STRIP_DECK, STRIP_END, TAXI_BACK, apronAt, pavedAt } from './baseplan.js';

/** How many stand on the pads. */
export const ON_PADS = 2 * PADS.length;
/** A standing or rolling ship's middle over what it is on. */
export const UP = 1.2;
const EAST = Math.PI / 2, DECK = STRIP_DECK + UP; // (yaw 0 looks along +z, away from the strip as the pads see it)
/** Home: past the drop and `round` in line with the strip, and to where it starts down; it meets the strip at `down`, this fast. */
export const HOME_LINE = Object.freeze({ round: Object.freeze([[-390, LEVEL + 96, 430], [-505, LEVEL + 88, 352], [-440, LEVEL + 70, 280]].map(Object.freeze)), glide: Object.freeze([-270, LEVEL + 41, STRIP.z]), down: Object.freeze([-140, DECK, STRIP.z]), speed: 40 });
// How it rolls: as fast as this, on a bend `BEND` of radius no faster than it takes across; gathering way and braking; hidden in the halls it may go faster.
const TAXI = 14, ACROSS = 15, GATHER = 6.5, BRAKE = 12, HIDDEN = 42;
const ROLL = 95, RUN = 125, LIFTS = 1.5, APART = 45, LIFT_AT = STRIP_END - 100; // its run: what it takes off at, how far it takes to that, and where along the strip its wheels leave it
/** The least radius of a bend on any of the ways. */
export const BEND = 7;

/** Where ship `i` of the base's list stands: `{ at: [x, y, z], yaw }`. */
export function berthOf(i) {
  if (i < ON_PADS) {
    const [x, z] = PADS[i % PADS.length], at = x + (i < PADS.length ? -PAD_ASIDE : PAD_ASIDE);
    return { at: [at, pavedAt(z) + UP, z], yaw: Math.PI };
  }
  return { at: [HALLS.from + HALLS.apart * (i - ON_PADS + 0.5), DECK, HALLS.z], yaw: 0 };
}

/** The line through `corners` ([x, z, how round]) as points `{ x, z, yaw, far, bend }`, `far` along it, `bend` the radius there. */
function line(corners) {
  const out = [];
  const add = (x, z, yaw, bend) => { const last = out.at(-1), far = last ? last.far + (bend === last.bend && bend < Infinity ? 2 * bend * Math.abs(Math.asin(Math.hypot(x - last.x, z - last.z) / 2 / bend)) : Math.hypot(x - last.x, z - last.z)) : 0; out.push({ x, z, yaw, far, bend }); };
  const straight = (x, z, yaw) => { const { x: p, z: q } = out.at(-1), n = Math.ceil(Math.hypot(x - p, z - q) / 2); for (let k = 1; k <= n; k++) add(p + ((x - p) * k) / n, q + ((z - q) * k) / n, yaw, Infinity); };
  corners.forEach(([x, z, r = 0], i) => {
    const before = corners[i - 1], after = corners[i + 1], into = before && Math.atan2(x - before[0], z - before[1]), on = after && Math.atan2(after[0] - x, after[1] - z);
    if (!before) return add(x, z, on, Infinity);
    if (!after) return straight(x, z, into);
    const turn = Math.atan2(Math.sin(on - into), Math.cos(on - into)), short = r * Math.tan(Math.abs(turn) / 2), side = Math.sign(turn), n = Math.ceil((Math.abs(turn) * r) / 1.6);
    const sx = x - Math.sin(into) * short, sz = z - Math.cos(into) * short, cx = sx + Math.cos(into) * side * r, cz = sz - Math.sin(into) * side * r;
    straight(sx, sz, into);
    for (let k = 0; k <= n; k++) { const yaw = into + (turn * k) / n; if (k === 0) out.at(-1).bend = r; else add(cx - Math.cos(yaw) * side * r, cz + Math.sin(yaw) * side * r, yaw, r); }
    return undefined;
  });
  return out;
}

/**
 * That line rolled along, from speed `v0` to `v1`, as keys `{ t, p, v, yaw }` from time `t0`: never faster than it may be there, gathering
 * way and braking no harder than it can.
 */
function rolled(points, v0, v1, t0 = 0) {
  const most = points.map(({ x, z, bend }) => (z < HALLS.hidden || (z < HALLS.z - 4 && x < HALLS.from) ? HIDDEN : Math.min(TAXI, Math.sqrt(ACROSS * bend)))), n = points.length - 1;
  const from = points.findIndex(({ bend, z }) => bend < Infinity || Math.abs(z - STRIP.z) > 1); // (on the strip it still has its landing's way on it)
  if (v0 > TAXI) for (let i = 0; i < from; i++) most[i] = v0;
  const v = [...most];
  v[0] = v0; v[n] = v1;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * GATHER * (most[i] > TAXI ? 6 : 1) * (points[i].far - points[i - 1].far)));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * BRAKE * (most[i] === HIDDEN ? 6 : v1 === 0 && points[n].far - points[i].far < 12 ? 0.5 : 1) * (points[i + 1].far - points[i].far)));
  let t = t0;
  return points.map(({ x, z, yaw, far }, i) => {
    if (i > 0) t += (2 * (far - points[i - 1].far)) / Math.max(0.5, v[i] + v[i - 1]);
    const next = points[Math.min(n, i + 1)], last = points[Math.max(0, i - 1)], climbs = (pavedAt(next.z) - pavedAt(last.z)) / Math.max(1e-6, next.far - last.far);
    return { t, p: new Vector3(x, pavedAt(z) + UP, z), v: new Vector3(Math.sin(yaw) * v[i], climbs * v[i], Math.cos(yaw) * v[i]), yaw };
  });
}

const ONTO = 14, OFF = 12; // how round it turns onto the strip and off it
const key = (t, p, v, yaw) => ({ t, p: new Vector3(...p), v: new Vector3(...v), yaw });

/**
 * The way from berth `i` to the air, `{ keys, join, down, lifts }`: it is on the strip at `join` along it from the time `down` on, its run begun,
 * and leaves the ground at `lifts`. Its last key is where it flies by itself.
 */
export function wayOut(i) {
  const { at: [x, , z] } = berthOf(i), join = x + ONTO, keys = rolled(line([[x, z], [x, STRIP.z, ONTO], [join + 0.01, STRIP.z]]), 0, TAXI), down = keys.at(-1).t;
  const fast = down + (2 * RUN) / (ROLL + TAXI), lifts = fast + (LIFT_AT - join - RUN) / ROLL;
  keys.push(key(fast, [join + RUN, DECK, STRIP.z], [ROLL, 0, 0], EAST), key(lifts, [LIFT_AT, DECK, STRIP.z], [ROLL, 0, 0], EAST), key(lifts + LIFTS, [LIFT_AT + ROLL * LIFTS, DECK + 24, STRIP.z], [ROLL + 8, 30, 0], EAST));
  return { keys, join, down, lifts };
}

/** Seconds after `before` is down on the strip that one on the way `after` may be: by then the first is well past where the second comes to it. */
export function runsClear(before, after) {
  const past = Math.max(0, after.join - before.join) + APART, a = (ROLL ** 2 - TAXI ** 2) / (2 * RUN);
  return (Math.sqrt(TAXI ** 2 + 2 * a * past) - TAXI) / a + 1.6; // (it is that long on the bend onto it)
}

/**
 * The way from where the strip is met (HOME_LINE.down) back to berth `i`, `{ keys, clear }`: from `clear` on the strip is free. What comes
 * before, from wherever a ship is as it is taken in, is glideIn's.
 */
export function wayIn(i) {
  const { at: [x, , z] } = berthOf(i), { down, speed } = HOME_LINE, start = [down[0], STRIP.z];
  const { lane } = i < ON_PADS ? apronAt(x) : HALLS, back = i < ON_PADS ? TAXI_BACK : HALLS.back;
  const keys = rolled(line([start, [lane, STRIP.z, OFF], [lane, back, 9], [x, back, BEND], [x, z]]), speed, 0);
  return { keys, clear: keys.find(({ p }) => Math.abs(p.z - STRIP.z) > STRIP.half + 5).t };
}

/** The way from place `p` at velocity `v` down to the strip: its keys, ending as wayIn begins. */
export function glideIn(p, v, yaw) {
  const { down, speed } = HOME_LINE, far = Math.hypot(...down.map((x, k) => x - p.getComponent(k)));
  return [{ t: 0, p: p.clone(), v: v.clone(), yaw }, key((2 * far) / (Math.max(20, v.length()) + speed), down, [speed, 0, 0], EAST)];
}

const turned = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/** The place, velocity and heading at time `t` of the way `keys`, into `p` and `v`; returns the heading: where it goes, or standing, as its keys have it. */
export function onWay(keys, t, p, v) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], h = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / h)), u2 = u * u, u3 = u2 * u;
  p.copy(a.p).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(a.v, (u3 - 2 * u2 + u) * h).addScaledVector(b.p, 3 * u2 - 2 * u3).addScaledVector(b.v, (u3 - u2) * h);
  v.copy(a.p).multiplyScalar((6 * u2 - 6 * u) / h).addScaledVector(a.v, 3 * u2 - 4 * u + 1).addScaledVector(b.p, (6 * u - 6 * u2) / h).addScaledVector(b.v, 3 * u2 - 2 * u);
  return v.x * v.x + v.z * v.z > 1 ? Math.atan2(v.x, v.z) : turned(a.yaw, b.yaw, u);
}
