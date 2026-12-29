// The camera of the hangar's "View city" (ui/cityview.js): from the base's still view up to over the city, then slowly
// round it until you take over or about a minute has gone; and, once you have one, before your trade port. Numbers only: a view is { eye, look, fov } as base.view is.
import { LEVEL } from '../../gen/baseplan.js';
import { portAt } from '../../gen/baseport.js';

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

/**
 * …and before your trade port at `level`, as CITY: it keeps to the port's front, out over the drop (`bearings`), and clear of its piers. The slow turn goes from one side of it
 * to the other.
 */
export const portRound = (level) => Object.freeze({
  middle: portAt([0, -30, 20]), fov: 48, bearings: Object.freeze([20 * DEG, 150 * DEG]),
  start: Object.freeze({ bearing: 45 * DEG, rise: 13 * DEG, range: [190, 220, 290, 320, 370][level - 1] }),
  rise: Object.freeze([3 * DEG, 45 * DEG]), range: Object.freeze([[150, 160, 220, 240, 290][level - 1], 420]), high: 230,
  near: Object.freeze({ from: 0, out: 0, down: 0, rise: 3 * DEG }),
  way: 2.6, turn: 60, rate: 1.4 * DEG,
});

/** …and up from the strip at your satellite beside the tower, as CITY: what it goes round is over the city, and it looks up at that from below. */
export const SKY_ROUND = Object.freeze({
  middle: Object.freeze([120, LEVEL + 250, -300]), fov: 62, bearings: Object.freeze([98 * DEG, 120 * DEG]),
  start: Object.freeze({ bearing: 104 * DEG, rise: -16 * DEG, range: 740 }),
  rise: Object.freeze([-16 * DEG, -13 * DEG]), range: Object.freeze([640, 740]), high: 230,
  near: Object.freeze({ from: 0, out: 0, down: 0, rise: -16 * DEG }),
  way: 2.6, turn: 60, rate: 0.2 * DEG,
});

const clamp = (v, [low, high]) => Math.min(high, Math.max(low, v));
const smoothstep = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** The orbit from the view `from` round `of`; `there`: no way to it, it begins there; `calm` (less motion): the same, and never turning by itself. */
export function createOrbit(from, { calm = false, there = calm, of = CITY } = {}) {
  let { bearing, rise, range } = of.start;
  let gone = there ? of.way : 0;   // seconds of the way there
  let turned = calm ? of.turn : 0; // seconds of the slow turn

  /** How far it has left the middle for the ring, 0 to 1, as near as `range_`. */
  const nearness = (range_) => (range_ < of.near.from ? smoothstep(clamp((of.near.from - range_) / (of.near.from - of.range[0]), [0, 1])) : 0);
  /** `up`, kept within the limits as far off as the camera is. */
  const risen = (up) => clamp(up, [of.rise[0] + (of.near.rise - of.rise[0]) * nearness(range), Math.min(of.rise[1], Math.asin(Math.min(1, of.high / range)))]);
  /** What a camera `range_` off at that bearing looks at. */
  function centre(bearing_, range_) {
    const k = nearness(range_), [x, y, z] = of.middle;
    return [x + Math.cos(bearing_) * of.near.out * k, y - of.near.down * k, z + Math.sin(bearing_) * of.near.out * k];
  }
  /** Where a camera `range_` from what it looks at, at that bearing and rise, stands. */
  function stands(bearing_, rise_, range_) {
    const flat = Math.cos(rise_) * range_, [x, y, z] = centre(bearing_, range_);
    return [x + Math.cos(bearing_) * flat, y + Math.sin(rise_) * range_, z + Math.sin(bearing_) * flat];
  }
  // Where it starts, seen from the middle: the way there goes round the city, never through it, wherever you pull it.
  const off = from.eye.map((v, i) => v - of.middle[i]);
  const begin = { bearing: Math.atan2(off[2], off[0]), rise: Math.asin(off[1] / Math.hypot(...off)), range: Math.hypot(...off) };
  /** You take over: no turn of its own. The way there goes on to wherever you have it by then. */
  const take = () => { turned = of.turn; };

  return {
    /** Whether it still moves by itself. */
    get moving() { return gone < of.way || turned < of.turn; },
    get view() {
      const k = smoothstep(Math.min(1, gone / of.way));
      const to = (a, b, by) => a + (b - a) * by;
      // Up first and round after: low down and far round at once would be in among the walls.
      // (at the very start the strip view's own numbers, not their way through the trigonometry)
      const round = to(begin.bearing, bearing, k * k), far = to(begin.range, range, k);
      const eye = k === 0 ? [...from.eye] : stands(round, to(begin.rise, rise, k * (2 - k)), far);
      return { eye, look: mix(from.look, centre(round, far), k), fov: from.fov + (of.fov - from.fov) * k };
    },
    update(dt) {
      if (gone < of.way) gone += dt;
      else if (turned < of.turn) {
        turned += dt;
        bearing += of.rate * dt;
      }
    },
    /** Round by `by` and up by `up`, radians. */
    turnBy(by, up) {
      take();
      bearing = of.bearings ? clamp(bearing + by, of.bearings) : bearing + by;
      rise = risen(rise + up);
    },
    /** A drag of (dx, dy) pixels: the city goes with the pointer. */
    drag(dx, dy) { this.turnBy(dx * 0.006, dy * 0.004); },
    /** `factor` times as far off. */
    zoom(factor) {
      take();
      range = clamp(range * factor, of.range);
      rise = risen(rise);
    },
  };
}
