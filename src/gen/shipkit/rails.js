// The rails two great rockets lie and stand on (the ground war's design, section 7b): each navy draws its own (breakers.js, lances.js) on its heavy hull;
// how they rise is here, once, for the drawing and for what a shot at them meets (sim/greatrockets.js). Forward is -z, the ground 0.
import { ease, posed } from './vehicleparts.js';

/** The hinge (up, along), how far over it the rockets' middles lie, how far past it their noses and behind it their tails are, how far to either side of the middle each is (the Compact's stand clear of the light gun between them), and how steep the rails stand (radians). */
export const RAILS = Object.freeze({ y: 6.3, z: 2.6, over: 2.4, nose: 15.4, tail: 2.6, aside: Object.freeze({ hegemony: 1.85, compact: 2.9 }), lift: 1.2 });
/** So many lamps run up them as they rise. */
export const LAMPS = 8;

/** A point on the middle line between the two rockets, `on` past the hinge toward their noses, with the rails `up` (0 to 1) of the way: [x, y, z]. */
export function railAt(on, up) {
  const a = RAILS.lift * ease(up), c = Math.cos(a), s = Math.sin(a);
  return [0, RAILS.y + RAILS.over * c + on * s, RAILS.z + RAILS.over * s - on * c];
}
/** Where each rocket's middle is as it leaves, of navy `side`'s: the right one first. */
export const railMuzzles = (side) => [1, -1].map((s) => { const [, y, z] = railAt((RAILS.nose - RAILS.tail) / 2, 1); return [s * RAILS.aside[side], y, z]; });
/** The rails' pose about their hinge. */
export const railsUp = () => posed((turn, _, s) => { turn[0] = RAILS.lift * ease(s.act); });
/** The two rockets, `draw(x, y, inward)` one of them lying on its rail at x with its middle line y up: each goes from its rail as it leaves (`load`), the right one first. */
export const bothRockets = ({ load }, side, draw) => [1, -1].forEach((s) => load(1, s > 0 ? 1 : 0, () => draw(s * RAILS.aside[side], RAILS.y + RAILS.over)));
/** The lamps that run up the rails, lit one after another as they rise: `draw(z)` a pair of them, so far along. */
export const railLamps = ({ load }, draw) => { for (let i = 0; i < LAMPS; i++) load(0, i, () => draw(RAILS.z + RAILS.tail - 1.2 - ((RAILS.nose + RAILS.tail - 3.4) * i) / (LAMPS - 1))); };
