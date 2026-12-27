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
const JOIN = [-170, 120];      // where along the strip one may come to it from the town, with room left to lift off
const OUTSIDE = 28;            // from the wall, on the way round it
const HIGH = LEVEL + 50;       // over the town's roofs
/** Where one coming home turns in (far out in line with the strip) and where it starts down; it meets the strip at `down`. */
export const HOME_LINE = Object.freeze({ turn: Object.freeze([-520, LEVEL + 78, STRIP.z]), glide: Object.freeze([-262, LEVEL + 24, STRIP.z]), down: Object.freeze([-178, STRIP_DECK + UP, STRIP.z]), speed: 52 });
const DECK = STRIP_DECK + UP, STRIPWARD = Math.PI, EAST = Math.PI / 2; // (yaw 0 looks along +z, away from the strip as the pads see it)
const TAXI = 14, ROLL = 95, RUN = 125, LIFTS = 1.5;

/** Where ship `i` of the base's list stands: `{ at: [x, y, z], yaw }`, `lots` the base's own (by lot id). */
export function berthOf(i, lots) {
  if (i < ON_PADS) {
    const [x, z] = PADS[i % PADS.length];
    return { at: [x + (i < PADS.length ? -ASIDE : ASIDE), topAt(x, z) + PAD_TOP + UP, z], yaw: STRIPWARD };
  }
  const [id, hangar] = Object.entries(lots).find(([, t]) => t.id === 'hangar') ?? [];
  const lot = LOTS.find((l) => l.id === id) ?? LOTS[4], [across, up, out] = (hangar && !hangar.broken ? IN_HANGAR : BEFORE_HANGAR)[i - ON_PADS];
  const s = Math.sin(lot.yaw), c = Math.cos(lot.yaw);
  return { at: [lot.x + across * c + out * s, LEVEL + up + UP, lot.z - across * s + out * c], yaw: lot.yaw };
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
  const a = Math.atan2(z, x), first = Math.atan2(STRIP.z, JOIN[1]), last = Math.atan2(STRIP.z, JOIN[0]);
  const from = a < -Math.PI / 2 ? a + 2 * Math.PI : a, to = Math.min(last, Math.max(first, from)), n = Math.ceil(Math.abs(to - from) / 0.3), out = [];
  for (let k = 0; k <= n; k++) {
    const b = from + ((to - from) * k) / Math.max(1, n), r = wallAt(Math.atan2(Math.sin(b), Math.cos(b))) + OUTSIDE;
    out.push([Math.cos(b) * r, k === n && n > 0 ? LEVEL + 26 : HIGH, Math.sin(b) * r]);
  }
  return { round: out, join: STRIP.z / Math.tan(to) };
}

const dir = (a, b) => { const d = b.map((v, k) => v - a[k]), l = Math.hypot(...d) || 1; return d.map((v) => v / l); };
const facing = (v) => Math.atan2(v[0], v[2]);

/**
 * The way from berth `i` to the air, `{ keys, strip, rolls }`: from the time `strip` on it needs the strip to itself (till then it may be held
 * where it is, all but still), and from `rolls` on it is on its run, and the next may set out. Its last key is where it flies by itself.
 */
export function wayOut(i, lots) {
  const { at: [x, y, z], yaw } = berthOf(i, lots), places = [{ p: [x, y, z], v: [0, 0, 0], yaw }];
  let join = x + 13, strip = 0;
  if (i < ON_PADS) {
    const high = y + OVER;
    places.push({ p: [x, high, z - 4], v: [0, 1.5, -9], yaw: STRIPWARD, takes: 1.7 }, { p: [x + 1, high - 1, STRIP.z + 17], v: [2, -3, -TAXI], yaw: STRIPWARD - 0.35 });
  } else {
    const { round, join: to } = overTheWall([x, y, z]), s = Math.sin(yaw), c = Math.cos(yaw);
    places.push({ p: [x + s * 5, y + 2, z + c * 5], v: [s * 7, 2, c * 7], yaw, takes: 1.6 }, { p: [x + s * 22, HIGH - 14, z + c * 22], v: [s * 9, 20, c * 9], yaw, takes: 3.4 });
    round.forEach((p, k) => {
      const next = round[k + 1], d = next ? dir(places.at(-1).p, next) : [0, -0.5, 1], fast = next ? 40 : 3;
      places.push({ p, v: d.map((v) => v * fast), yaw: next ? facing(d) : 0, takes: next ? undefined : Math.max(2.4, Math.hypot(...p.map((v, j) => v - places.at(-1).p[j])) / 21) });
    });
    strip = places.length - 1;
    join = to + 14;
  }
  const from = i < ON_PADS ? 2.6 : 3.4; // s from there to the strip
  places.push({ p: [join, DECK, STRIP.z], v: [TAXI + 2, 0, 0], yaw: EAST, takes: from });
  places.push({ p: [join + RUN, DECK, STRIP.z], v: [ROLL, 0, 0], yaw: EAST }, { p: [join + RUN + ROLL * LIFTS, DECK + 24, STRIP.z], v: [ROLL + 8, 30, 0], yaw: EAST, takes: LIFTS });
  const keys = byClock(places);
  return { keys, strip: keys[strip].t, rolls: keys.at(-3).t + 0.8 };
}

/**
 * The way from where the strip is met (HOME_LINE.down) back to berth `i`, `{ keys, clear }`: from `clear` on the strip is free. What comes
 * before, from wherever a ship is as it is taken in, is glideIn's.
 */
export function wayIn(i, lots) {
  const { at: [x, y, z], yaw } = berthOf(i, lots), { down, speed } = HOME_LINE, places = [{ p: down, v: [speed, 0, 0], yaw: EAST }];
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
    round.forEach((p, k) => {
      const next = round[k + 1] ?? [x + s * 24, HIGH - 14, z + c * 24], d = dir(places.at(-1).p, next), fast = k === 0 ? 14 : 40;
      places.push({ p, v: d.map((v) => v * fast), yaw: facing(d), takes: k === 0 ? 3.6 : undefined });
    });
    clear = 2;
    places.push({ p: [x + s * 24, HIGH - 14, z + c * 24], v: [-s * 5, -16, -c * 5], yaw: yaw + Math.PI }, { p: [x + s * 7, y + 3, z + c * 7], v: [-s * 5, -2, -c * 5], yaw: yaw + Math.PI, takes: 4 });
    places.push({ p: [x, y, z], v: [0, 0, 0], yaw, takes: 2.6 });
  }
  const keys = byClock(places);
  return { keys, clear: keys[clear].t };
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
