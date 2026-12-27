// Where the base's own ships stand at home, and how each goes from there to the strip and back (the home-planet design's §2):
// the first eight on the pads by the strip, two a pad, the rest in and before the open Hangar, wherever its lot is. A ship
// goes to the strip a little off the ground, rolls down it and lifts off its end; home, it comes in over the strip's inland
// end, rolls out and goes back to its place. Pure; the sim flies them (sim/baseships.js) and the scene stands them
// (render/base/parked.js).
import { Vector3 } from 'three';
import { LEVEL, LOTS, PADS, STRIP, STRIP_DECK, topAt, wallAt } from './baseplan.js';

/** How many stand on the pads. */
export const ON_PADS = 2 * PADS.length;
const ASIDE = 5;               // half of how far apart the two on a pad stand
const PAD_TOP = 1, UP = 1.2;   // a pad's deck over its ground; a standing ship's middle over what it stands on
/** In and before the great Hangar, in its lot's own [across, up, out]: a row before it, one under its arch, three on the floor above. */
const IN_HANGAR = [[-15, 3.4, 16.5], [-5, 3.4, 16.5], [5, 3.4, 16.5], [15, 3.4, 16.5], [0, 3.4, 5], [-8, 10.1, 5], [0, 10.1, 5], [8, 10.1, 5]];
/** With the Hangar broken or gone they stand before it, clear of what fell. */
const BEFORE_HANGAR = [-21, -15, -9, -3, 3, 9, 15, 21].map((x, i) => [x, 1.5, i % 2 ? 26 : 19]);
const OVER = 9;                // a ship crosses the rocks by the strip this high over the ground
const JOINS = [-100, -15, 45, 120]; // where along the strip one may come to it from the town: between its bridges, with room left to lift off
const OUTSIDE = 28;            // from the wall, on the way round it
const OPEN = 18.5;              // this far out from the middle of its lot a ship is clear of the Hangar's roof
const HIGH = LEVEL + 60;       // over the town's roofs and the Hangar's own mast
const OVER_STRIP = LEVEL + 25; // …and over the strip as one from the town comes straight down on it: its far wall is taller than the ground
/** By where one comes home: past the drop and `round` in line with the strip, and to where it starts down; it meets the strip at `down`. */
export const HOME_LINE = Object.freeze({ round: Object.freeze([[-390, LEVEL + 96, 430], [-505, LEVEL + 88, 352], [-440, LEVEL + 70, 280]].map(Object.freeze)), glide: Object.freeze([-270, LEVEL + 41, STRIP.z]), down: Object.freeze([-140, STRIP_DECK + UP, STRIP.z]), speed: 40 });
const DECK = STRIP_DECK + UP, STRIPWARD = Math.PI, EAST = Math.PI / 2; // (yaw 0 looks along +z, away from the strip as the pads see it)
const TAXI = 14, ROLL = 95, RUN = 125, LIFTS = 1.5, APART = 45;
const DOWN = 12; // the slowest one is taken on a way laid anew, its two ends' speeds together

/** Where the ship at berth `i` (sixteen of them) stands: `{ at: [x, y, z], yaw, to }` (`to`: how far before it is open sky, of one in the Hangar), `lots` the base's own (by lot id). */
export function berthOf(i, lots) {
  if (i < ON_PADS) {
    const [x, z] = PADS[i % PADS.length];
    return { at: [x + (i < PADS.length ? -ASIDE : ASIDE), topAt(x, z) + PAD_TOP + UP, z], yaw: STRIPWARD };
  }
  const [id, hangar] = Object.entries(lots).find(([, t]) => t.id === 'hangar') ?? [];
  const lot = LOTS.find((l) => l.id === id) ?? LOTS[4], [across, up, out] = (hangar && !hangar.broken ? IN_HANGAR : BEFORE_HANGAR)[i - ON_PADS];
  const s = Math.sin(lot.yaw), c = Math.cos(lot.yaw);
  return { at: [lot.x + across * c + out * s, LEVEL + up + UP, lot.z - across * s + out * c], yaw: lot.yaw, to: Math.max(0, OPEN - out) };
}

/** A way flown by the clock: `keys` of `{ t, p, v, yaw }`, the place, the velocity and the heading at each time. */
function byClock(places) {
  let t = 0;
  return places.map(({ p, v, yaw, takes }, i) => {
    if (i > 0) t += takes ?? (2 * Math.hypot(...p.map((x, k) => x - places[i - 1].p[k]))) / (Math.hypot(...v) + Math.hypot(...places[i - 1].v));
    return { t, p: new Vector3(...p), v: new Vector3(...v), yaw };
  });
}

/** From the town over the wall and round outside it to where the way meets the strip: the places on it, `at` the berth's first. */
function overTheWall([x, , z]) {
  const a = Math.atan2(z, x), from = a < -Math.PI / 2 ? a + 2 * Math.PI : a;
  const to = JOINS.map((j) => Math.atan2(STRIP.z, j)).reduce((best, t) => (Math.abs(t - from) < Math.abs(best - from) ? t : best)), n = Math.ceil(Math.abs(to - from) / 0.3), out = [];
  for (let k = 0; k <= n; k++) {
    const b = from + ((to - from) * k) / Math.max(1, n), r = wallAt(Math.atan2(Math.sin(b), Math.cos(b))) + OUTSIDE;
    out.push([Math.cos(b) * r, k === n && n > 0 ? LEVEL + 32 : HIGH, Math.sin(b) * r]);
  }
  return { round: out, join: STRIP.z / Math.tan(to) };
}

const dir = (a, b) => { const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1; return d.map((v) => v / l); };
const facing = (v) => Math.atan2(v[0], v[2]);

/**
 * The way from berth `i` to the air, `{ keys, join, down }`: it is on the strip at `join` along it from the time `down` on, its run begun. Its
 * last key is where it flies by itself.
 */
export function wayOut(i, lots) {
  const { at: [x, y, z], yaw, to: ahead } = berthOf(i, lots), places = [{ p: [x, y, z], v: [0, 0, 0], yaw }];
  let join = x + 13;
  if (i < ON_PADS) {
    const high = y + OVER;
    places.push({ p: [x, high, z - 4], v: [0, 1.5, -9], yaw: STRIPWARD, takes: 1.7 }, { p: [x + 1, high - 1, STRIP.z + 17], v: [2, -3, -TAXI], yaw: STRIPWARD - 0.35 });
  } else {
    const { round, join: to } = overTheWall([x, y, z]), s = Math.sin(yaw), c = Math.cos(yaw);
    places.push({ p: [x + s * ahead, y + 3.4, z + c * ahead], v: [s * 2, 5, c * 2], yaw, takes: 1 + ahead * 0.14 }, { p: [x + s * (ahead + 5), HIGH - 14, z + c * (ahead + 5)], v: [s * 8, 16, c * 8], yaw, takes: 3 });
    round.forEach((p, k) => {
      const next = round[k + 1], d = next ? dir(places.at(-1).p, next) : [0, -0.5, 1], fast = next ? 40 : 3;
      places.push({ p, v: d.map((v) => v * fast), yaw: next ? facing(d) : 0, takes: next ? undefined : Math.max(2.4, Math.hypot(...p.map((v, j) => v - places.at(-1).p[j])) / 21) });
    });
    places.push({ p: [to, OVER_STRIP, STRIP.z - 2], v: [2, -5, 2], yaw: 0.6, takes: 2.6 });
    join = to + 10;
  }
  const from = 2.6; // s from there to the strip
  places.push({ p: [join, DECK, STRIP.z], v: [TAXI + 2, 0, 0], yaw: EAST, takes: from });
  places.push({ p: [join + RUN, DECK, STRIP.z], v: [ROLL, 0, 0], yaw: EAST }, { p: [join + RUN + ROLL * LIFTS, DECK + 24, STRIP.z], v: [ROLL + 8, 30, 0], yaw: EAST, takes: LIFTS });
  const keys = byClock(places);
  return { keys, join, down: keys.at(-3).t };
}

/** Seconds after `before` is down on the strip that one on the way `after` may be: by then the first is well past where the second comes to it. */
export function runsClear(before, after) {
  const past = Math.max(0, after.join - before.join) + APART, a = (ROLL ** 2 - (TAXI + 2) ** 2) / (2 * RUN);
  return (Math.sqrt((TAXI + 2) ** 2 + 2 * a * past) - TAXI - 2) / a + 1.6; // (it comes over the strip that long before it is down)
}

/**
 * The way from where the strip is met (HOME_LINE.down) back to berth `i`, `{ keys, clear }`: from `clear` on the strip is free. What comes
 * before, from wherever a ship is as it is taken in, is glideIn's.
 */
export function wayIn(i, lots) {
  const { at: [x, y, z], yaw, to: ahead } = berthOf(i, lots), { down, speed } = HOME_LINE, places = [{ p: down, v: [speed, 0, 0], yaw: EAST }];
  let clear;
  if (i < ON_PADS) {
    const high = y + OVER;
    places.push({ p: [x - 13, DECK, STRIP.z], v: [TAXI, 0, 0], yaw: EAST }, { p: [x - 1, high - 1, STRIP.z + 17], v: [3, 3, TAXI], yaw: 0.4, takes: 2.4 });
    clear = 2;
    places.push({ p: [x, high, z - 3], v: [0, -1.5, 5], yaw: 0 }, { p: [x, y, z], v: [0, 0, 0], yaw, takes: 3 });
  } else {
    const { round, join } = overTheWall([x, y, z]), s = Math.sin(yaw), c = Math.cos(yaw);
    round.reverse();
    places.push({ p: [Math.max(down[0] + 45, join - 14), DECK, STRIP.z], v: [TAXI, 0, 0], yaw: EAST });
    places.push({ p: [places.at(-1).p[0] + 6, OVER_STRIP, STRIP.z - 2], v: [2, 8, -5], yaw: 2.4, takes: 3 });
    round.forEach((p, k) => {
      const next = round[k + 1] ?? [x + s * (ahead + 5), HIGH - 14, z + c * (ahead + 5)], d = dir(places.at(-1).p, next), fast = k === 0 ? 14 : 40;
      places.push({ p, v: d.map((v) => v * fast), yaw: facing(d), takes: k === 0 ? 2.6 : undefined });
    });
    clear = 2;
    places.push({ p: [x + s * (ahead + 5), HIGH - 14, z + c * (ahead + 5)], v: [-s * 3, -14, -c * 3], yaw: yaw + Math.PI }, { p: [x + s * ahead, y + 3.4, z + c * ahead], v: [-s * 2, -3, -c * 2], yaw: yaw + Math.PI, takes: 4 });
    places.push({ p: [x, y, z], v: [0, 0, 0], yaw, takes: 1.6 + ahead * 0.14 });
  }
  const keys = byClock(places);
  return { keys, clear: keys[clear].t };
}

/** The way home `keys` from time `t` on, there at `p`, `v` and `yaw`, to where berth `i` is by `lots` now: the Hangar broke meanwhile. */
export function wayAnew(keys, t, { p, v, yaw }, i, lots) {
  const over = keys.length - 3, next = keys.findIndex((k) => k.t > t), ends = wayIn(i, lots).keys.slice(-3); // (over its place, down before it, on it)
  const out = next < over ? keys.slice(0, over) : [{ t, p: p.clone(), v: v.clone(), yaw }];
  for (const k of next > over ? ends.slice(1) : ends) {
    const { t: from, p: at, v: fast } = out.at(-1);
    out.push({ ...k, t: from + Math.max(1.6, (2 * k.p.distanceTo(at)) / Math.max(DOWN, k.v.length() + fast.length())) });
  }
  return out;
}

/** The way from place `p` at velocity `v` down to the strip: its keys, ending as wayIn begins. */
export function glideIn(p, v, yaw) {
  const { down, speed } = HOME_LINE, far = Math.hypot(...down.map((x, k) => x - p.getComponent(k)));
  return [{ t: 0, p: p.clone(), v: v.clone(), yaw }, { t: (2 * far) / (Math.max(20, v.length()) + speed), p: new Vector3(...down), v: new Vector3(speed, 0, 0), yaw: EAST }];
}

const turned = (a, b, k) => a + (((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) * k;
/** The place, velocity and heading at time `t` of the way `keys`, into `p` and `v`; returns the heading. */
export function onWay(keys, t, p, v) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], h = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / h)), u2 = u * u, u3 = u2 * u;
  p.copy(a.p).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(a.v, (u3 - 2 * u2 + u) * h).addScaledVector(b.p, 3 * u2 - 2 * u3).addScaledVector(b.v, (u3 - u2) * h);
  v.copy(a.p).multiplyScalar((6 * u2 - 6 * u) / h).addScaledVector(a.v, 3 * u2 - 4 * u + 1).addScaledVector(b.p, (6 * u - 6 * u2) / h).addScaledVector(b.v, 3 * u2 - 2 * u);
  return turned(a.yaw, b.yaw, 3 * u2 - 2 * u3);
}
