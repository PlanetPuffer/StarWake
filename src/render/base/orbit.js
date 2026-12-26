// The camera of the hangar's "View city" (ui/cityview.js): from the base's still view up to over the city, then slowly
// round it until you take over or about a minute has gone. Numbers only: a view is { eye, look, fov } as base.view is.
import { LEVEL } from '../../gen/baseplan.js';

const DEG = Math.PI / 180;
/**
 * What it goes round and where it may go: bearings from +x towards +z (the strip lies at about 45 degrees), `rise` the
 * angle above the middle, `range` the distance from it. Within `rise` and `range` it is over everything built and short
 * of the plateau's brink looking wrong, and no more than `high` above the middle: higher is in the cloud, all washed out. Nearer than `near.from`, it goes round the tower no longer: what it looks at slides out to the ring the defences
 * stand on, on your side of the tower (`near.out` from the middle, `near.down` lower), so turning goes along them; it looks
 * down more steeply there (`near.rise` at least), over the walls and roofs. `way`: seconds to get there; `turn`: seconds of the slow turn, at `rate` rad/s.
 */
export const CITY = Object.freeze({
  middle: Object.freeze([0, LEVEL + 45, 20]), fov: 48,
  start: Object.freeze({ bearing: 55 * DEG, rise: 22 * DEG, range: 440 }),
  rise: Object.freeze([20 * DEG, 56 * DEG]), range: Object.freeze([120, 500]), high: 230,
  near: Object.freeze({ from: 260, out: 225, down: 37, rise: 36 * DEG }),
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

  /** How far it has left the middle for the ring, 0 to 1, as near as `range_`. */
  const nearness = (range_) => smoothstep(clamp((CITY.near.from - range_) / (CITY.near.from - CITY.range[0]), [0, 1]));
  /** `up`, kept within the limits as far off as the camera is. */
  const risen = (up) => clamp(up, [CITY.rise[0] + (CITY.near.rise - CITY.rise[0]) * nearness(range), Math.min(CITY.rise[1], Math.asin(Math.min(1, CITY.high / range)))]);
  /** What a camera `range_` off at that bearing looks at. */
  function centre(bearing_, range_) {
    const k = nearness(range_), [x, y, z] = CITY.middle;
    return [x + Math.cos(bearing_) * CITY.near.out * k, y - CITY.near.down * k, z + Math.sin(bearing_) * CITY.near.out * k];
  }
  /** Where a camera `range_` from what it looks at, at that bearing and rise, stands. */
  function stands(bearing_, rise_, range_) {
    const flat = Math.cos(rise_) * range_, [x, y, z] = centre(bearing_, range_);
    return [x + Math.cos(bearing_) * flat, y + Math.sin(rise_) * range_, z + Math.sin(bearing_) * flat];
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
      const round = to(begin.bearing, bearing, k * k), far = to(begin.range, range, k);
      const eye = k === 0 ? [...from.eye] : stands(round, to(begin.rise, rise, k * (2 - k)), far);
      return { eye, look: mix(from.look, centre(round, far), k), fov: from.fov + (CITY.fov - from.fov) * k };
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
