// What a shield vehicle has on its hull (the ground war's design, section 7b): a drum of coils on the ring, and two arms that swing out ahead from the front
// corners of the deck and stand a post up at each end, between which the wall of light stands (sim/walls.js, render/walls.js). Folded, the arms lie back along
// the flanks and the posts flat beside them. Each navy draws its own arm and post; how they move is here. Forward is -z, the ground 0.
import { ease, posed } from './vehicleparts.js';

/** Where an arm hinges (x, z), how long it is, how far out it stands (radians) and how far back it folds, how far beside its end its post stands; a post's foot and head. */
export const ARMS = Object.freeze({ x: 4.2, z: -4.2, long: 14, splay: 0.47, back: 3.02, off: 1.7, post: [5.9, 16.2] });

/** The arms, hinged `y` up: `arm(x, along)` draws one lying ahead (`along(t)`: z at that share of it), `post(x, z)` the post it carries, standing. */
export function wallArms({ move }, y, { arm, post }) {
  const { x, z, long, splay, back, off } = ARMS, tip = z - long;
  move([x, y, z], posed((turn, _, s) => { turn[1] = -splay - (back - splay) * (1 - ease(s.act, 0, 0.75)); }), () => {
    arm(x, (t) => z - long * t);
    move([x + off, y, tip], posed((turn, _, s) => { turn[0] = (Math.PI / 2) * (1 - ease(s.act, 0.45, 1)); }), () => post(x + off, tip));
  });
}
