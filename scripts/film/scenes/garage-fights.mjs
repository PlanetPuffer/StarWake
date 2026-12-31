// The Garage's vehicles fight for Cairn (the ground war's design, §13d and §13e; sim/garagefight.js): parked, the alarm, out by the west gate, the fight with the
// enemy's tanks and a walker, one hurt that drives in to be mended and out again, one lost, and home when it is over. One battle, played: every scene flies it from the
// alarm to its own second. Two things are staged in it, both a vehicle's hull lowered at a given second: the flak tank's, so that it goes in, and a tank's, so that it is lost.
import { attackBase, hour, park, sim, sw, v } from '../kit.js';
import { LEVEL, gateAt } from '../../../src/gen/baseplan.js';
import { garageAt } from '../../../src/gen/garageplan.js';

/** Steps of the battle a second, and what is staged: `[second, which vehicle, the share of its hull it has from then]`. */
const STEPS = 10, STAGED = [[70, 2, 0.3], [170, 1, 0.01]];
export let cars = [];
let steps = 0;
const ours = () => sim.enemies.filter((e) => e.friendly && e.role === 'vehicle');
/** One step on: your ship far off, the tower kept whole. */
export function step() {
  park();
  const tower = sim.baseFight.stands.tower;
  tower.dmg.hull = tower.dmg.hullMax;
  sw.advance(1 / STEPS);
  steps++;
  if (steps === 1) cars = ours();
  for (const [at, i, hull] of STAGED) if (steps === at * STEPS) cars[i].dmg.hull = cars[i].dmg.hullMax * hull;
}
/** The battle from the alarm to second `s`. */
export function to(s) {
  attackBase({ how: 'fullgarage', by: 'hegemony' });
  hour(10);
  steps = 0;
  while (steps < s * STEPS) step();
}
/** …and on till it is over, everything of theirs gone, and `after` s more. */
export function home(after) {
  to(225);
  const go = () => { for (const e of sim.enemies) if (!e.friendly) e.alive = false; step(); };
  for (let n = 0; !sim.baseFight.over; n++) { if (n > 600 * STEPS) throw new Error('the attack never ended'); go(); }
  for (let n = 0; n < after * STEPS; n++) go();
}

const [GX, GZ] = gateAt(9), by = (x, y, z) => () => v(x, LEVEL + y, z), on = ([a, y, b]) => () => { const [x, z] = garageAt([a, b]); return v(x, LEVEL + y, z); };
/** At vehicle `i` as it goes, `off` from it. */
const near = (i, x = 0, y = 2, z = 0) => () => cars[i].flight.position.clone().add(v(x, y, z));
const still = () => { park(); };
/** The walker, and where your vehicles stand before it: the camera `far` behind it as they see it, `side` off that line and `up`, looking `share` of the way to them. */
const walker = () => sim.enemies.find((e) => e.alive && !e.friendly && e.role === 'vehicle' && e.plan.design.includes('stalker')).flight.position, posts = () => cars[1].flight.position;
const behind = (far, side, up) => () => { const d = walker().clone().sub(posts()).setY(0).normalize(); return walker().clone().addScaledVector(d, far).add(v(d.z * side, up, -d.x * side)); };
const between = (share) => () => walker().clone().lerp(posts(), share).add(v(0, 4, 0));
const scene = (words, seconds, set, eye, toEye, look, toLook) => ({ words, seconds, cut: true, rigid: true, fov: 48, set, fly: still, eye: (u) => eye().lerp(toEye(), u), at: (u) => look().lerp(toLook(), u) });

export const SCENES = {
  alarm: scene('The alarm: your vehicles roll out from where they are parked', 7, () => to(0.5), on([16, 19, 50]), on([4, 16, 56]), on([4, 6, 4]), on([-6, 5, 14])),
  gate: scene('Down the road and out by the west gate', 5, () => to(10), by(GX - 72, 24, GZ + 40), by(GX - 62, 18, GZ + 46), by(GX + 6, 6, GZ - 4), by(GX - 8, 5, GZ - 6)),
  meadow: scene('Loose on the meadow, in front of your guns', 5, () => to(46), by(-470, 62, -300), by(-448, 52, -318), by(-300, 0, -130), by(-300, 0, -130)),
  tanks: scene('Tank, flak and rockets, each with its own shot', 6, () => to(78), by(-392, 34, -112), by(-398, 30, -130), by(-322, 0, -208), by(-316, 0, -218)),
  hurt: scene('Hurt, one drives home…', 4, () => to(86), near(2, -44, 30, 40), near(2, -34, 24, 44), near(2), near(2)),
  mend: scene('…is mended…', 5, () => to(108), near(2, 26, 16, 34), near(2, 18, 14, 36), near(2, 0, 3), near(2, 0, 3)),
  again: scene('…and comes out again', 4, () => to(122), near(2, -48, 44, 40), near(2, -52, 46, 32), near(2), near(2)),
  walker: scene('And a walker', 6, () => to(162), behind(70, 42, 40), behind(56, 34, 34), between(0.3), between(0.36)),
  lost: scene('Not all of them come back', 5, () => to(169), near(1, -90, 76, -110), near(1, -100, 80, -96), near(1, 0, 8), near(1, 0, 8)),
  home: scene('The battle over, they drive home', 5, () => home(29), by(GX - 74, 40, GZ - 66), by(GX - 70, 36, GZ - 48), by(GX - 8, 3, GZ - 6), by(GX + 6, 3, GZ - 2)),
  parked: scene('…to where they stood', 4, () => home(68), on([28, 56, 74]), on([20, 50, 76]), on([4, 2, 14]), on([0, 2, 14])),
};
