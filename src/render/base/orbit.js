// The camera of the hangar's "View city" (ui/cityview.js): from the base's still view up to over the city, then slowly
// round it until you take over or about a minute has gone. Numbers only: a view is { eye, look, fov } as base.view is.
import { LEVEL } from '../../gen/baseplan.js';

const DEG = Math.PI / 180;
/**
 * What it goes round and where it may go: bearings from +x towards +z (the strip lies at about 45 degrees), `rise` the
 * angle above the middle, `range` the distance from it. Within `rise` and `range` it is over everything built and short
 * of the plateau's brink looking wrong, and no more than `high` above the middle: higher is in the cloud, all washed out. `way`: seconds to get there; `turn`: seconds of the slow turn, at `rate` rad/s.
 */
export const CITY = Object.freeze({
  middle: Object.freeze([0, LEVEL + 45, 20]), fov: 48,
  start: Object.freeze({ bearing: 55 * DEG, rise: 22 * DEG, range: 440 }),
  rise: Object.freeze([20 * DEG, 56 * DEG]), range: Object.freeze([240, 500]), high: 230,
  way: 2.6, turn: 60, rate: 3.5 * DEG,
});

const clamp = (v, [low, high]) => Math.min(high, Math.max(low, v));
const smoothstep = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** The orbit from the view `from`; `calm` (less motion): there at once, and never turning by itself. */
export function createOrbit(from, { calm = false } = {}) {
  let { bearing, rise, range } = CITY.start;
  let gone = calm ? CITY.way : 0;    // seconds of the way there
  let turned = calm ? CITY.turn : 0; // seconds of the slow turn

  /** `up`, kept within the limits as far off as the camera is. */
  const risen = (up) => clamp(up, [CITY.rise[0], Math.min(CITY.rise[1], Math.asin(Math.min(1, CITY.high / range)))]);
  /** Where a camera `range_` from the middle, at that bearing and rise, stands. */
  function stands(bearing_, rise_, range_) {
    const flat = Math.cos(rise_) * range_;
    return [CITY.middle[0] + Math.cos(bearing_) * flat, CITY.middle[1] + Math.sin(rise_) * range_, CITY.middle[2] + Math.sin(bearing_) * flat];
  }
  // Where it starts, seen from the middle: the way there goes round the city, never through it, wherever you pull it.
  const off = from.eye.map((v, i) => v - CITY.middle[i]);
  const begin = { bearing: Math.atan2(off[2], off[0]), rise: Math.asin(off[1] / Math.hypot(...off)), range: Math.hypot(...off) };
  /** You take over: no turn of its own. The way there goes on to wherever you have it by then. */
  const take = () => { turned = CITY.turn; };

  return {
    /** Whether it still moves by itself. */
    get moving() { return gone < CITY.way || turned < CITY.turn; },
    get view() {
      const k = smoothstep(Math.min(1, gone / CITY.way));
      const to = (a, b, by) => a + (b - a) * by;
      // Up first and round after: low down and far round at once would be in among the walls.
      // (at the very start the strip view's own numbers, not their way through the trigonometry)
      const eye = k === 0 ? [...from.eye] : stands(to(begin.bearing, bearing, k * k), to(begin.rise, rise, k * (2 - k)), to(begin.range, range, k));
      return { eye, look: mix(from.look, CITY.middle, k), fov: from.fov + (CITY.fov - from.fov) * k };
    },
    update(dt) {
      if (gone < CITY.way) gone += dt;
      else if (turned < CITY.turn) {
        turned += dt;
        bearing += CITY.rate * dt;
      }
    },
    /** Round by `by` and up by `up`, radians. */
    turnBy(by, up) {
      take();
      bearing += by;
      rise = risen(rise + up);
    },
    /** A drag of (dx, dy) pixels: the city goes with the pointer. */
    drag(dx, dy) { this.turnBy(dx * 0.006, dy * 0.004); },
    /** `factor` times as far off. */
    zoom(factor) {
      take();
      range = clamp(range * factor, CITY.range);
      rise = risen(rise);
    },
  };
}
