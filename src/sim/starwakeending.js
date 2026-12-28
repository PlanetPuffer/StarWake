// The ending of the last duel (the boss design, "The ending"): the Starwake is not killed. Its engines are out, no shot
// leaves either of you, its plates shut one by one, and it comes to rest beside you while the last watch's voice and it
// speak. Then its hatch opens, and the beacons light one after another down the road. Seconds since it stopped.
import { Vector3 } from 'three';

/** Its plates shut from `shuts[0]` to `shuts[1]`; its hatch opens at `hatch`; the beacons light from `lights` on, one every `every`; then the road is open (`done`). */
export const END = Object.freeze({ shuts: Object.freeze([1.5, 9]), hatch: 13, lights: 15.5, every: 0.7, beacons: 9, done: 24 });
export const WORDS = Object.freeze([
  Object.freeze({ at: 2.5, who: 'The last watch', text: 'You can come in now.' }),
  Object.freeze({ at: 6, who: 'The Starwake', text: 'Somebody is outside.' }),
  Object.freeze({ at: 9.5, who: 'The Starwake', text: 'Are you warm?' }),
  Object.freeze({ at: 13, who: 'The Starwake', text: 'There you are.' }),
]);
/** The road's beacons: the first so far before you, so far apart, and to each side of it by turns. */
const ROAD = Object.freeze({ from: 150, apart: 130, aside: 42 });
/** Where it comes to rest beside you: aside, over and before; how fast at the most it slides there. */
const BESIDE = Object.freeze({ aside: 24, over: 1, before: 34, fast: 45 });

/** `{ beacons, lit }`: where the road's beacons stand (none till they light), and how many burn. */
export const createEnding = () => ({ beacons: [], lit: 0, said: 0 });

/** `e` at `t`: what is said now, by `say(text, who)`, and the beacons that light on the road from `at` along `way`, `right` of it. */
export function stepEnding(e, t, at, way, right, say) {
  while (e.said < WORDS.length && t >= WORDS[e.said].at) { const { text, who } = WORDS[e.said++]; say(text, who); }
  if (t < END.lights) return;
  if (e.beacons.length === 0) for (let k = 0; k < END.beacons; k++) e.beacons.push(at.clone().addScaledVector(way, ROAD.from + k * ROAD.apart).addScaledVector(right, (k % 2 ? 1 : -1) * ROAD.aside));
  e.lit = Math.min(END.beacons, 1 + Math.floor((t - END.lights) / END.every));
}

/** How shut its plates are (1 whole) at `t`, from the share they stood open at. */
export const plateShare = (t, share) => share + (1 - share) * Math.min(1, Math.max(0, (t - END.shuts[0]) / (END.shuts[1] - END.shuts[0])));

const _to = new Vector3();
/** The velocity that brings it from `from` beside you, at `at` flying `vel`, into `out`. */
export function besideYou(from, at, vel, way, right, up, out) {
  _to.copy(at).addScaledVector(right, BESIDE.aside).addScaledVector(up, BESIDE.over).addScaledVector(way, BESIDE.before).sub(from);
  return out.copy(vel).add(_to.multiplyScalar(0.7).clampLength(0, BESIDE.fast));
}
