// The satellite over Cairn: round each level in space, the fourth's great gun from level to straight down, its jaws, and it from the strip by day and by night.
import { attackBase, hour, overCairn, park, run, sw, v } from '../kit.js';

const AWAY = () => park(v(900, 320, 900)), eased = (u) => u * u * (3 - 2 * u);
let it = null, out = null; // the satellite in the picture, and your ship's place out of it
/** `at` (right, up, toward them) of the satellite in space, in the world. */
const on = (x, y, z) => v(x, y, -z).applyQuaternion(it.object.quaternion).add(it.object.position);
/** Level `n` in space, in broad day. */
function over(n) {
  sw.satellite(n);
  attackBase({ n: 8, how: 'full', kind: 'space', by: 'hegemony' });
  hour(12);
  it = sw.view.satellite;
  out = on(0, 900, -1500);
  park(out);
  run(0.5);
}
const space = (words, seconds, n, rest) => ({ words, seconds, rigid: true, fov: 42, set: () => over(n), fly: () => park(out), up: () => v(0, 1, 0).applyQuaternion(it.object.quaternion), ...rest });
/** Round level `n`, `far` off, looking `down` under its middle. */
const round = (n, words, far, down = 0) => space(words, 4.5, n, { eye: (u) => { const a = -0.75 + 1.1 * u; return on(Math.sin(a) * far, 0.3 * far - down, Math.cos(a) * far); }, at: () => on(0, -down, 0) });
const strip = (words, h) => ({
  words, seconds: 4.5, rigid: true, fov: 62, fly: AWAY,
  set() { sw.satellite(4); overCairn('full'); hour(h); AWAY(); run(1); },
  eye: (u) => v(-128 + 16 * u, 226, 378 - 12 * u), at: () => v(110, 430, -300),
});

export const SCENES = {
  one: round(1, 'Level I: Lookout', 150),
  two: round(2, 'Level II: Armed', 200),
  three: round(3, 'Level III: Station', 350),
  four: round(4, 'Level IV: Fortress', 610, 68),
  gun: space('Its great gun, from level to straight down', 5.5, 4, {
    fly(u) { park(out); const s = it.state, w = eased(Math.min(1, u * 1.3)); s.greatAim = w * Math.PI / 2; s.greatTurn = 0.2 + 0.7 * w; },
    eye: () => on(-390, -20, 390), at: () => on(0, -90, 0),
  }),
  jaws: space('Its jaws, open and shut', 4, 4, {
    fly(u) { park(out); for (const i of [0, 1, 2, 3]) it.state[`jaw${i}`] = eased(1 - Math.abs(2 * u - 1)); },
    eye: () => on(-20, 40, 215), at: () => on(0, -14, 90),
  }),
  day: strip('From the strip, by day', 11),
  night: strip('And by night', 23),
};
