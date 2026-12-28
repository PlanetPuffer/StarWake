// The Gate's last two stages as a pilot fights them: it breaks into two wheels, throws a warship, claps its wheels together and sends up its
// geysers; its ring dies and its heart fights on, leaps from wreck to wreck, opens like a flower and is once more whole; and it breaks open
// and stands. From your seat, but for a few short looks from aside.
//
//   npm run film -- gate-heart <out>
import { Matrix4, Vector3 } from 'three';
import { change, fought, gun, only, press, taken, there, wide } from './gate-fight.mjs';
import { act, b, put } from './gate-attacks.mjs';
import { f, nose, sim, steer, sw } from '../kit.js';

let n = 0, at = null;
/** It breaks open to your guns, and stands. */
const opens = { seconds: 6, seat: true,
  set: () => {
    there(5, 1100);
    sim.phaseTimer = Infinity; // (the sector's own boss never comes)
    sim.boss.ai.whole = 'done'; // (its last attack over: nothing holds its hull up)
    n = 0;
    at = sim.boss.flight.position.clone();
  },
  fly: () => {
    n++;
    if (sim.boss) { only(); at.copy(sim.boss.flight.position); press(700); gun(); } else { at.copy(sim.gateWreck.flight.position); steer(at, 0.06); f.throttle = 0.3; sw.input.fire = false; }
    if (n === 60) sim.projectiles.spawn({ pos: at.clone().addScaledVector(nose(), -260), vel: nose().multiplyScalar(600), damage: 1e6, owner: 'player', life: 2, radius: 60 });
  },
};
const _to = new Vector3(), _at = new Vector3(), _up = new Vector3(), _m = new Matrix4();
/** The warship it throws: where she lies, comes, goes by and burns. */
const her = () => act.fire.body?.flight.position ?? act.fire.at;
/** `scene`, you put at `at` of its fire's frame as it opens, turned to `to` of it with its axis up. */
const putAt = (scene, at, to, more = {}) => ({ ...scene, ...more, set() {
  scene.set();
  f.position.copy(put(at));
  _up.set(0, 0, -1).applyQuaternion(act.fire.turn);
  f.quaternion.setFromRotationMatrix(_m.lookAt(f.position, put(to), _up));
  f.velocity.copy(nose()).multiplyScalar(more.pace ?? 0);
  sw.aim.reset(f.quaternion);
  more.then?.();
  sw.advance(1 / 60);
} });
const GROUND = [430, -330, -330];
/** Low along its broken plates, weaving, its fire standing up before you and beside you. */
const skims = putAt(taken('geysers', 4, 5, { later: 0.7, from: null }), GROUND, [400, 300, -230], { pace: 90,
  then: () => { n = 0; act.goes.copy(f.velocity); b.flight.velocity.copy(f.velocity); },
  fly: () => {
    only();
    n++;
    _to.set(400 - 260 * Math.sin(n / 38), 300, -210).sub(_at.set(...GROUND)).applyQuaternion(act.fire.turn);
    steer(_to.add(f.position), 0.1);
    f.throttle = 0.5;
    gun();
  } });
/** Well out before it, turned to it, as its ring shuts and bursts. */
const watched = putAt(taken('whole', 5, 6, { far: 700, later: 3.4, from: null }), [330, -120, -1150], [0, 0, 0], { then: () => { n = 0; }, fly: () => { only(); steer(b.flight.position, 0.1); f.throttle = 0; gun(); } });
export const SCENES = {
  breaks: fought('', [0.38, 0.37], change(4, 5, 1.2, 1500), 'The Gate, broken'),
  letgowide: fought('Let go', [0.36, 0.36], wide('letgo', 4, 3, [[-900, 700, -500], [0, 0, -500]], { far: 1500, later: 1 })),
  letgo: fought('Let go', [0.36, 0.33], taken('letgo', 4, 6.5, { far: 1500, later: 0.2, from: 0, till: 1.6, boost: true, lean: 0.9, faces: her, ease: 2 })),
  millswide: fought('The millstones', [0.33, 0.33], wide('millstones', 4, 3.4, [[1500, 700, -350], [0, 0, -350]], { later: 1.4 })),
  mills: fought('The millstones', [0.33, 0.28], taken('millstones', 4, 5.4, { later: 0.4, lean: 0.6 })),
  geyserswide: fought('The geysers', [0.28, 0.27], wide('geysers', 4, 3, [[1700, 0, -900], [0, 0, -350], [0, 0, -1]], { later: 1.8 })),
  geysers: fought('The geysers', [0.27, 0.2], skims),
  dies: fought('', [0.16, 0.15], change(5, 5, 1.2, 1100)),
  springwide: fought('Wreck to wreck', [0.15, 0.14], wide('spring', 5, 3, [[1500, 700, -500], [0, 0, -500]], { far: 1100, later: 1.6 })),
  spring: fought('Wreck to wreck', [0.14, 0.11], taken('spring', 5, 5, { far: 1100, later: 0.3, lean: 1 })),
  flowerwide: fought('The flower', [0.11, 0.1], wide('flower', 5, 3.4, [[-1500, 1100, -2100], [0, 0, 0]], { far: 950, later: 1 })),
  flower: fought('The flower', [0.1, 0.07], taken('flower', 5, 5, { far: 950, later: 0.4, lean: 1 })),
  wholewide: fought('Whole again', [0.04, 0.04], wide('whole', 5, 5, [[900, 700, -2300], [0, 0, 0]], { far: 700, later: 3.6 })),
  whole: fought('Whole again', [0.04, 0.03], watched),
  opens: fought('', [0.01, 0.005], opens),
};
