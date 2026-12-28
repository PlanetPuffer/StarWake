// The Gate by ear: ten of its sixteen attacks from your seat, each from the first moment of its sign, the ring breaking in six, and its
// end. Filmed with the game's own sound, and no music, so that nothing is over them.
//
//   npm run film -- gate-sounds <out> --sound effects
import { change, fought, gun, only, press, taken, there } from './gate-fight.mjs';
import { f, nose, sim, steer, sw } from '../kit.js';

let n = 0, at = null;
/** `scene`, `words` under the HUD. */
const named = (words, scene) => ({ ...scene, words });
/** It breaks open to your guns, and stands. */
const ends = { seconds: 7.6, seat: true,
  set: () => { there(5, 1100); sim.phaseTimer = Infinity; sim.boss.ai.whole = 'done'; n = 0; at = sim.boss.flight.position.clone(); },
  fly: () => {
    n++;
    if (sim.boss) { only(); at.copy(sim.boss.flight.position); press(700); gun(); } else { at.copy(sim.gateWreck.flight.position); steer(at, 0.06); f.throttle = 0.2; sw.input.fire = false; }
    if (n === 40) sim.projectiles.spawn({ pos: at.clone().addScaledVector(nose(), -260), vel: nose().multiplyScalar(600), damage: 1e6, owner: 'player', life: 2, radius: 60 });
  },
};
export const SCENES = {
  wall: named('The wall', fought('', [0.98, 0.95], taken('wall', 1, 5, { later: 0, lean: 1.2 }))),
  pinwheel: named('The pinwheel', fought('', [0.95, 0.93], taken('pinwheel', 1, 4, { later: 0, from: 1, till: 4.2, lean: 0.8 }))),
  door: named('The door', fought('', [0.72, 0.68], taken('door', 2, 5, { far: 1000, later: 0, lean: 1.2 }))),
  slot: named('The slot', fought('', [0.68, 0.63], taken('slot', 2, 4, { later: 0, lean: 1.6 }))),
  cartwheel: named('The cartwheel', fought('', [0.55, 0.5], taken('cartwheel', 3, 4.8, { far: 1500, later: 0, from: 0.3, lean: 1.2 }, 900))),
  cuts: named('The cuts', fought('', [0.5, 0.45], taken('cuts', 3, 4.8, { far: 1140, later: 0, from: 0.4, lean: 1.2 }, 800))),
  breaks: named('It breaks in six', fought('', [0.38, 0.37], change(4, 4.8, 0, 1500))),
  letgo: named('Let go: a warship is thrown', fought('', [0.36, 0.33], taken('letgo', 4, 5.4, { far: 1500, later: 0, from: 0.5, lean: 1 }))),
  mills: named('The millstones', fought('', [0.33, 0.28], taken('millstones', 4, 5.6, { later: 0, from: 1.2, lean: 0.6 }))),
  spring: named('Wreck to wreck', fought('', [0.14, 0.11], taken('spring', 5, 3.8, { far: 1100, later: 0, lean: 1 }))),
  flower: named('The flower', fought('', [0.1, 0.07], taken('flower', 5, 4.2, { far: 950, later: 0, lean: 1 }))),
  ends: named('Its end', fought('', [0.01, 0.005], ends)),
};
