// How a stalker (stalkers.js) goes over the wall of your base, as numbers: it has stopped before the wall, it crouches, its jets
// light, it leaps, crosses with its legs drawn in, and slams down inside, its legs taking the blow. For the fight to fly it by,
// and for any picture of it. What does not move here (its guns, `walk`, `act`) is the caller's.
import { ease } from './vehicleparts.js';

/** Units out from the wall's line (less than 0: inside) it leaps from and to, and how high its feet's ground is over the ground at the top of it. */
export const LEAP = Object.freeze({ from: 27, to: -27, high: 27 });
/** Seconds from its standing still: its jets light, it leaves the ground, it is at its highest, it is down, it stands again. Between `go` and `land` it is in the air. */
export const WHEN = Object.freeze({ burn: 0.4, go: 1.0, top: 2.35, land: 3.9, up: 4.9 });

const { burn, go, land, up } = WHEN, freeze = (keys) => Object.freeze(keys.map(Object.freeze));
/**
 * Each dial over time, `[second, value, how it comes to it]`: eased at both ends, or `in` (ever faster) or `out` (ever slower).
 * `low`: 1 its rig's `crouch`, -1 its `push`. `burn`: how hard its jets burn, 0 to 1. `lean`: radians its nose is up, about its middle, level as its feet leave the ground and meet it.
 */
export const DIALS = Object.freeze({
  low: freeze([[0, 0], [0.55, 1], [go - 0.2, 1], [go, -1, 'in'], [go + 0.5, 0], [land - 0.5, 0], [land, -0.8], [land + 0.18, 1.08, 'out'], [land + 0.45, 0.9], [up, 0]]),
  tuck: freeze([[go, 0], [go + 0.65, 1], [land - 0.75, 1], [land - 0.1, 0]]),
  jet: freeze([[0.1, 0], [go - 0.25, 1], [land + 0.25, 1], [up, 0]]),
  burn: freeze([[burn, 0], [go - 0.15, 0.5], [go, 1], [go + 0.9, 0.85], [go + 1.35, 0.4], [land - 0.9, 0.5], [land - 0.4, 1], [land, 0.85], [land + 0.15, 0]]),
  lean: freeze([[go, 0], [go + 0.45, 0.2], [go + 1.35, -0.1], [land - 0.7, 0.12], [land, 0]]),
});
/** The value of `keys` at `t`. */
function at(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const to = keys[i], was = keys[i - 1], how = to[2]; // (taken by their places: spread out, they would make something every frame)
    if (t >= to[0]) continue;
    const u = was[1], v = to[1], k = (t - was[0]) / (to[0] - was[0]);
    return u + (v - u) * (how === 'in' ? k * k : how === 'out' ? 1 - (1 - k) ** 2 : ease(k));
  }
  return keys.at(-1)[1];
}

/**
 * How one comes down whose dropship is shot from around it: it falls at `falls` units a second, each second, for `least` seconds or more, in which it unfolds (from `opens[0]` to
 * `opens[1]`), lights its jets `lights` before they bite, and brakes at up to `brakes` to meet the ground at `meets` units a second; it goes no faster over it than `flies`.
 */
export const FALL = Object.freeze({ falls: 30, least: 1, opens: Object.freeze([0.15, 0.95]), lights: 0.25, brakes: 42, meets: 7, flies: 78 });
/**
 * The fall from `high` over where it is to land, going down at `down` already, `far` off over the ground: `{ long (s in all), burns (when its jets bite), down }`; null where it is too low,
 * or too far off for how high it is, to brake in time.
 */
export function fallFrom(high, down, far) {
  const { falls: g, brakes: a, meets: m, least, flies } = FALL, slow = 1.5 * far / flies; // (it eases to a stand over the last of it)
  // Falling for t it goes down + g t; what is left it brakes over evenly. As hard as it can: the shortest it can take.
  const A = (g + (g * g) / a) / 2, B = down * (1 + g / a), C = (down * down - m * m) / (2 * a) - high, root = B * B - 4 * A * C;
  const t = root < 0 ? 0 : (Math.sqrt(root) - B) / (2 * A), long = Math.max(t + (down + g * t - m) / a, slow);
  const burns = (high - ((down + m) * long) / 2) / ((down - m + g * long) / 2);
  return high > 0 && burns >= least ? { long, burns, down } : null;
}
/** That `fall` `t` seconds in, into `out`: `up`, how high it still is over where it lands, and its dials as leapAt's (`lean`, its nose up). */
export function fallAt(rig, { long, burns, down }, high, t, out) {
  const { falls: g, meets: m, opens, lights } = FALL, on = Math.min(t, burns), most = down + g * burns, after = Math.max(0, Math.min(t, long) - burns), left = long - burns;
  const lands = land + t - long, low = lands > land - 0.5 ? at(DIALS.low, lands) : 0, lit = Math.min(1, Math.max(0, (t - burns + lights) / lights));
  out.low = low * (low > 0 ? rig.crouch : rig.push) * rig.size;
  out.up = (t >= long ? 0 : high - down * on - (g * on * on) / 2 - most * after + ((most - m) * after * after) / (2 * left)) - out.low; // (stretched out to meet the ground)
  out.tuck = 1 - ease(Math.min(1, Math.max(0, (t - opens[0]) / (opens[1] - opens[0]))));
  out.jet = t > long ? at(DIALS.jet, lands) : lit;
  out.burn = t > long ? at(DIALS.burn, lands) : lit * (1 - 0.35 * ease(Math.min(1, after / 0.8)) + 0.35 * ease(Math.min(1, Math.max(0, 1 - (long - t) / 0.9))));
  out.lean = t < burns ? -0.3 * ease(on / burns) : 0.24 * ease(Math.min(1, after / 0.7)) * ease(Math.min(1, (long - Math.min(t, long)) / 0.6)) - 0.3 * (1 - ease(Math.min(1, after / 0.7)));
  return out;
}

/** `out` to be filled by leapAt. */
export const leaping = () => ({ along: LEAP.from, up: 0, low: 0, tuck: 0, jet: 0, burn: 0, lean: 0 });
/**
 * The leap of a stalker of `rig` (legs.js) `t` seconds after it stands still, into `out`: `along` how far out from the wall's line it is, `up` how high the ground of
 * its drawing is over the ground before the wall (its middle is its `foot` over that; how far it is sunk on its legs is taken off already), and the dials above, `low` in units as the model takes it.
 * `rise`: how much higher the ground is inside than out.
 */
export function leapAt(rig, t, out, rise = 0) {
  const q = Math.min(1, Math.max(0, (t - go) / (land - go))), low = at(DIALS.low, t), crouch = rig.crouch * rig.size, push = rig.push * rig.size;
  out.along = LEAP.from + (LEAP.to - LEAP.from) * ease(q, 0.06, 0.96); // straight up first, so its guns clear the wall
  out.low = low * (low > 0 ? crouch : push);
  const top = (WHEN.top - go) / (land - go), off = q < top ? 1 - q / top : (q - top) / (1 - top);
  // On the ground its feet hold it; off it, its legs may do as they like.
  out.up = rise * ease(q) + (q > 0 && q < 1 ? LEAP.high * (1 - off ** 2.2) + push * (1 - 0.2 * q) : -out.low);
  out.tuck = at(DIALS.tuck, t); out.jet = at(DIALS.jet, t); out.burn = at(DIALS.burn, t); out.lean = at(DIALS.lean, t);
  return out;
}
