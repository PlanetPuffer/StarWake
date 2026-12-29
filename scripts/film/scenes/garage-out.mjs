// The Garage's vehicles drive out (the ground war's design, §13d; sim/garageways.js, render/base/driving.js): the alarm, six leaving from both floors and the lift, the gate
// opening and shutting, their line at its posts from your ship, and home again, a hurt one onto the lift. It is not on sale yet: the debug calls garageOut and garageHome send them.
import { attackBase, hour, later, nose, f, park, point, sim, sw, v } from '../kit.js';
import { LEVEL, gateAt } from '../../../src/gen/baseplan.js';
import { garageAt } from '../../../src/gen/garageplan.js';

const SIDE = 'north-west', [GX, GZ] = gateAt(9), on = ([a, y, b]) => () => { const [x, z] = garageAt([a, b]); return v(x, LEVEL + y, z); }, by = (x, y, z) => () => v(x, LEVEL + y, z);
/** Nobody of theirs in the air or on the ground: only the Garage's own are filmed. */
const quiet = () => { for (const e of sim.enemies) if (!e.friendly) e.alive = false; }, alone = () => { quiet(); park(v(900, 420, 900)); };
const POSTS = () => v(-160, LEVEL + 4, -314);
const alarm = (after = 0) => { attackBase({ how: 'fullgarage', by: 'hegemony' }); hour(10); alone(); sw.advance(1 / 60); sw.garageOut(SIDE); later(after); };
/** On to `s` seconds after the alarm. */
const at = (s) => () => alarm(s);
/** Home, from `s` seconds after they set out for it, the third tank hurt. */
const homeward = (s) => () => { alarm(56); sw.garageHome([undefined, undefined, undefined, undefined, 0.35]); later(s); };
const scene = (words, seconds, set, eye, to, look, turn, more = {}) => ({ words, seconds, cut: true, rigid: true, fov: 50, set, fly: alone, eye: (u) => eye().lerp(to(), u), at: (u) => look().lerp(turn(), u), ...more });

export const SCENES = {
  alarm: scene('The alarm: they leave from where they are parked', 7, at(0), on([16, 19, 50]), on([4, 16, 56]), on([4, 6, 4]), on([-6, 5, 14])),
  above: scene('Two floors, the ramp and the lift', 8, at(5.5), on([26, 74, 74]), on([-6, 70, 80]), on([4, 4, 4]), on([-14, 2, 18])),
  opens: scene('The west gate opens', 5, at(7), by(GX - 74, 17, GZ + 40), by(GX - 66, 14, GZ + 44), by(GX, 8, GZ), by(GX - 10, 7, GZ - 6)),
  ramp: scene('Down the ramp from the upper floor', 6, at(16.5), on([-54, 20, 66]), on([-48, 13, 62]), on([-34, 14, 0]), on([-36, 6, 22])),
  road: scene('Fast along the wall', 5, at(24), by(-372, 26, -84), by(-318, 30, -186), by(-300, 2, -126), by(-226, 2, -226)),
  shuts: scene('…and shuts behind the last', 6, at(38.6), by(GX - 74, 20, GZ + 34), by(GX - 60, 15, GZ + 40), by(GX - 4, 8, GZ), by(GX - 4, 8, GZ)),
  line: { words: 'At their posts before the wall, from your ship', seconds: 7, seat: true, set: () => { alarm(46); f.position.set(-70, 272, -196); point(POSTS()); sw.advance(1 / 60); }, fly: (u) => { quiet(); f.position.set(-70 - 34 * u, 272 - 30 * u, -196 - 40 * u); point(POSTS()); f.velocity.copy(nose()).multiplyScalar(30); } },
  home: scene('Home when it is over', 6, homeward(14), by(GX - 44, 50, GZ + 34), by(GX - 26, 46, GZ + 40), by(GX + 4, 2, GZ - 6), by(GX + 36, 4, GZ - 22)),
  lift: scene('The hurt one onto the lift', 8, homeward(57.5), on([74, 17, 40]), on([64, 15, 44]), on([36, 6, 8]), on([34, 8, 4])),
};
