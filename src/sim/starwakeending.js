// The ending of the last duel (the boss design, "The ending"): the Starwake is not killed. Its engines are out, no shot
// leaves either of you, its plates shut one by one, and it comes to rest beside you while the last watch's voice and it
// speak. Then its hatch opens. In a moment's dark you go aboard, and it is yours: you fly out along the road as the beacons
// light one after another, your wake behind you, to the warp gate at the last (voyageend.js), or, flown by a debug key, into the dark. Seconds since it stopped.
import { Vector3 } from 'three';

/** Its plates shut from `shuts[0]` to `shuts[1]`; its hatch opens at `hatch`; you are `aboard`; the beacons light from `lights` on, one every `every`; and where the run does not go on it is over (`done`). */
export const END = Object.freeze({ shuts: Object.freeze([1.5, 9]), hatch: 13, aboard: 16.5, lights: 18.3, every: 0.95, beacons: 9, done: 29 });
/** The dark you go aboard in: so long to fall, to last and to lift; and to fall at the end (s). */
const DARK = Object.freeze({ falls: 0.8, lasts: 0.4, lifts: 1.2, ends: 2 });
export const WORDS = Object.freeze([
  Object.freeze({ at: 2.5, who: 'The last watch', text: 'You can come in now.' }),
  Object.freeze({ at: 6, who: 'The Starwake', text: 'Somebody is outside.' }),
  Object.freeze({ at: 9.5, who: 'The Starwake', text: 'Are you warm?' }),
  Object.freeze({ at: 13, who: 'The Starwake', text: 'There you are.' }),
]);
/** The road's beacons: the first so far before you, so far apart, and all to its right; however fast you fly, one burns by the time you are so far from it. */
const ROAD = Object.freeze({ from: 230, apart: 170, aside: 62, near: 400 });
/** Where it comes to rest beside you: aside, over and before; how fast at the most it slides there. */
const BESIDE = Object.freeze({ aside: 19, over: -1, before: 22, fast: 45 });

/** `{ beacons, lit, burning, goesOn, gate }`: where the road's beacons stand (none till they light), how many burn, and whether all do; whether the run `goesOn` from it, and then its warp `gate` (`{ pos, normal }`) by the last of them, there from the first. */
export const createEnding = (goesOn = false) => ({ beacons: [], lit: 0, burning: false, said: 0, goesOn, gate: null });

/** `e` at `t`: what is said now, by `say(text, who)`, and the beacons that light on the road from `at` along `way`, `right` of it. */
export function stepEnding(e, t, at, way, right, say) {
  while (e.said < WORDS.length && t >= WORDS[e.said].at) { const { text, who } = WORDS[e.said++]; say(text, who); }
  if (t < END.aboard) return;
  if (e.beacons.length === 0) {
    for (let k = 0; k < END.beacons; k++) e.beacons.push(at.clone().addScaledVector(way, ROAD.from + k * ROAD.apart).addScaledVector(right, ROAD.aside));
    if (e.goesOn) e.gate = { pos: e.beacons.at(-1).clone().addScaledVector(right, -ROAD.aside), normal: way.clone().negate() };
  }
  if (t < END.lights) return;
  const near = e.beacons.findLastIndex((b) => b.distanceTo(at) < ROAD.near);
  e.lit = Math.min(END.beacons, Math.max(e.lit, near + 1, 1 + Math.floor((t - END.lights) / END.every)));
  e.burning = e.lit === END.beacons;
}

/** How shut its plates are (1 whole) at `t`, from the share they stood open at. */
export const plateShare = (t, share) => share + (1 - share) * Math.min(1, Math.max(0, (t - END.shuts[0]) / (END.shuts[1] - END.shuts[0])));

const share = (x) => Math.min(1, Math.max(0, x));
/** How dark the picture is at `t` (null: it has not stopped): 1 black; it ends in the dark unless the run `goesOn`. */
export function darkAt(t, goesOn = false) {
  if (t === null) return 0;
  const on = t - END.aboard;
  return Math.max(on < 0 ? share(1 + on / DARK.falls) : share(1 - (on - DARK.lasts) / DARK.lifts), goesOn ? 0 : share(1 + (t - END.done) / DARK.ends));
}

const _to = new Vector3();
/** The velocity that brings it from `from` beside you, at `at` flying `vel`, into `out`. */
export function besideYou(from, at, vel, way, right, up, out) {
  _to.copy(at).addScaledVector(right, BESIDE.aside).addScaledVector(up, BESIDE.over).addScaledVector(way, BESIDE.before).sub(from);
  return out.copy(vel).add(_to.multiplyScalar(0.7).clampLength(0, BESIDE.fast));
}
