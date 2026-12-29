// The ending of the last duel (the boss design, "The ending"): the Starwake is not killed. Its engines are out, no shot
// leaves either of you, it comes to lie before you where you look, a little to one side, its back and its hatch turned to you, and
// its plates shut one by one as it speaks. Then its hatch opens. In a moment's dark you go aboard, and it is yours: you fly out along the road as the beacons
// light one after another, your wake behind you, to the warp gate at the last (voyageend.js), or, flown by a debug key, into the dark. Seconds since it stopped.
import { Vector3 } from 'three';

/** Its hatch opens at `hatch`, in `opens` s; you are `aboard`; the beacons light from `lights` on, one every `every`; and where the run does not go on it is over (`done`). */
export const END = Object.freeze({ hatch: 13, opens: 1.4, aboard: 16.5, lights: 18.3, every: 0.95, beacons: 9, done: 29 });
/** The dark you go aboard in: so long to fall, to last and to lift; and to fall at the end (s). */
const DARK = Object.freeze({ falls: 0.8, lasts: 0.4, lifts: 1.2, ends: 2 });
export const WORDS = Object.freeze([
  Object.freeze({ at: 2.5, who: 'The last watch', text: 'You can come in now.' }),
  Object.freeze({ at: 5, who: 'The Starwake', text: 'Somebody is outside.' }),
  Object.freeze({ at: 7.8, who: 'The Starwake', text: 'Are you warm?' }),
  Object.freeze({ at: 10.6, who: 'The Starwake', text: 'There you are.' }),
]);
/** …and where the story has ended for you once, for another side: the ship is yours, and what the Gate has grown again is what it remembers of it. */
export const WORDS_AGAIN = Object.freeze([['The last watch', 'The Gate grew again. It remembers her.'], ['The Starwake', 'Somebody is outside.'], ['The Starwake', 'It is you.'], ['The Starwake', 'There you are.']].map(([who, text], i) => Object.freeze({ at: WORDS[i].at, who, text })));
/** With each of its own lines a third of its open plates shut, over so long (s). */
const SPEAKS = WORDS.slice(1).map((w) => w.at), SHUTS = 2.2;
/** The road's beacons: the first so far before you, so far apart, and all to its right; however fast you fly, one burns by the time you are so far from it. */
const ROAD = Object.freeze({ from: 230, apart: 170, aside: 62, near: 400 });
/**
 * Where it comes to lie, from you, along where you look (`before`, `aside`, `over`; the chase camera is 11 behind you): it is there in some
 * two seconds (`pull`, a spring's that never swings past), round your ship by `wide` where it comes from behind. There it stays as you turn your
 * eyes a little, and comes along once they are `turns` off (rad), so that your own ship never covers it, or `away` from it, so that it stays whole in the picture; as you roll, it follows in some `rolls` s. `nose` and `back`: which way its nose and its back look, as [aside, over, before] of you.
 */
const REST = Object.freeze({ before: 15.5, aside: 8.3, over: 5, pull: 3, wide: 26, turns: 0.28, away: 0.05, rolls: 0.8, nose: Object.freeze([-0.9, 0.02, -0.12]), back: Object.freeze([0, 0.72, -1.05]) });

/** `{ beacons, lit, burning, goesOn, gate }`: where the road's beacons stand (none till they light), how many burn, and whether all do; whether the run `goesOn` from it, and then its warp `gate` (`{ pos, normal }`) by the last of them, there from the first; and the `words` said, others where it is not the first time (`again`). */
export const createEnding = (goesOn = false, again = false) => ({ beacons: [], lit: 0, burning: false, said: 0, words: again ? WORDS_AGAIN : WORDS, goesOn, gate: null });

/** `e` at `t`: what is said now, by `say(text, who)`, and the beacons that light on the road from `at` along `way`, `right` of it. */
export function stepEnding(e, t, at, way, right, say) {
  while (e.said < e.words.length && t >= e.words[e.said].at) { const { text, who } = e.words[e.said++]; say(text, who); }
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
export const plateShare = (t, share) => share + (1 - share) * SPEAKS.reduce((sum, at) => sum + Math.min(1, Math.max(0, (t - at) / SHUTS)), 0) / SPEAKS.length;

const share = (x) => Math.min(1, Math.max(0, x));
/** How dark the picture is at `t` (null: it has not stopped): 1 black; it ends in the dark unless the run `goesOn`. */
export function darkAt(t, goesOn = false) {
  if (t === null) return 0;
  const on = t - END.aboard;
  return Math.max(on < 0 ? share(1 + on / DARK.falls) : share(1 - (on - DARK.lasts) / DARK.lifts), goesOn ? 0 : share(1 + (t - END.done) / DARK.ends));
}

const _right = new Vector3(), _to = new Vector3();
/** `[aside, over, before]` of whoever looks along `way`, `up` over them, into `out`. */
const seen = (way, up, [aside, over, before], out) => out.copy(_right.crossVectors(way, up).normalize()).multiplyScalar(aside).addScaledVector(up, over).addScaledVector(way, before);

/**
 * Its way to where it lies, as it has stopped: `step(it, you, way, up, dt)` with its flight and yours, you looking along `way`; `vel` is then its velocity,
 * `nose` and `back` the ways its nose and its back turn to. It lies on the side of you it came from.
 */
export function createRest() {
  const looks = new Vector3(), over = new Vector3(), vel = new Vector3(), nose = new Vector3(), back = new Vector3();
  let side = 0;
  const of = ([aside, ...rest]) => [aside * side, ...rest];
  return {
    vel, nose, back,
    step(it, you, way, up, dt) {
      if (side === 0) {
        looks.copy(way);
        over.copy(up);
        vel.copy(it.velocity).sub(you.velocity);
        side = _to.copy(it.position).sub(you.position).dot(_right.crossVectors(way, up)) < 0 ? -1 : 1;
      }
      const off = looks.angleTo(way), from = -side * _to.copy(way).sub(looks).normalize().dot(_right.crossVectors(looks, over).normalize()); // (how much of the turn is away from it)
      const free = REST.turns + (REST.away - REST.turns) * Math.max(0, from);
      if (off > free) looks.lerp(way, 1 - free / off).normalize(); // your eyes have left it: it comes to where they are now
      over.lerp(up, 1 - Math.exp(-dt / REST.rolls));
      over.addScaledVector(looks, -over.dot(looks)).normalize();
      _to.copy(it.position).sub(you.position);
      const behind = Math.min(1, Math.max(0, (REST.before - _to.dot(looks)) / (2 * REST.before)));
      vel.addScaledVector(_to, -(REST.pull ** 2) * dt).addScaledVector(seen(looks, over, of([REST.aside + REST.wide * behind, REST.over, REST.before]), _to), REST.pull ** 2 * dt);
      vel.multiplyScalar(1 / (1 + 2 * REST.pull * dt));
      seen(looks, over, of(REST.nose), nose).normalize();
      seen(looks, over, of(REST.back), back).normalize();
    },
  };
}
