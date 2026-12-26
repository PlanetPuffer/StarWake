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
  /** Where the camera stands over the city, the way there left out. */
  function over() {
    const flat = Math.cos(rise) * range;
    return [CITY.middle[0] + Math.cos(bearing) * flat, CITY.middle[1] + Math.sin(rise) * range, CITY.middle[2] + Math.sin(bearing) * flat];
  }
  /** You take over: no turn of its own. The way there goes on to wherever you have it by then. */
  const take = () => { turned = CITY.turn; };

  return {
    /** Whether it still moves by itself. */
    get moving() { return gone < CITY.way || turned < CITY.turn; },
    get view() {
      const k = smoothstep(Math.min(1, gone / CITY.way));
      return { eye: mix(from.eye, over(), k), look: mix(from.look, CITY.middle, k), fov: from.fov + (CITY.fov - from.fov) * k };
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
