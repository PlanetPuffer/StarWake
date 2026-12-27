// Cairn alive: craft of the city each followed on its errand, from where it sets off to what it is for, then the city whole. The seconds are those
// of the traffic's round over the full base: node tests/tools/cairntraffic.mjs --states full --when.
import { hour, moverBy, overCairn, park, roundAt, run, v } from '../kit.js';

const AWAY = () => park(v(900, 320, 900));
let craft = null, held = null;
const base = (h, from) => { overCairn('full'); hour(h); AWAY(); roundAt(from); run(1); };
/** The craft that stands by `at` at second `when`, from second `from`, seen from `off` it, the view easing after it; `look`: what else stays in sight, by its share. */
const follow = (words, seconds, from, when, at, off, { h = 11, fov = 50, look = null, share = 0.25 } = {}) => {
  const goal = () => (look ? craft().lerp(v(...look), share) : craft());
  return { words, seconds, rigid: true, fov, set: () => { base(h, from); craft = moverBy(at, when); held = goal(); }, fly: AWAY, eye: (u) => { held.lerp(goal(), 0.06); return held.clone().add(v(...off(u))); }, at: () => held.clone() };
};
const slow = (a, b) => (u) => a.map((p, i) => p + (b[i] - p) * u);

export const SCENES = {
  freight: follow('A freighter from space sets its freight down at the lift', 9, 172, 176, [-58, 203, 426], slow([72, 44, 60], [44, 34, 46])),
  shells: follow('A hauler takes shells from the lift to a gun by the strip', 13.5, 132, 131, [-87, 201, 376], slow([34, 24, 52], [14, 36, 40])),
  empty: follow('and leaves without them', 3.5, 157.5, 155, [-20, 198, 342], slow([16, 38, 42], [30, 46, 54])),
  people: follow('A shuttle brings people from the houses to the tower', 21.5, 92.5, 92, [75, 200, -157], slow([-26, 17, -20], [30, 15, -22])),
  patrol: follow('The patrol leaves from the strip', 6, 106, 105, [-80, 191, 268], slow([66, 30, 36], [50, 30, 66])),
  wide: { words: 'The city at work', seconds: 6.5, rigid: true, fov: 58, set: () => base(12, 275), fly: AWAY, eye: (u) => v(50 - 50 * u, 290, 520 - 20 * u), at: () => v(-60, 215, 200) },
};
