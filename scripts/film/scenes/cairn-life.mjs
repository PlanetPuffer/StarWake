// Cairn alive: long quiet looks at the city from the strip, from 60 and 150 over it and from View city, by day, dusk and night, long enough to
// follow a craft from where it lifts to where it lands.
import { hour, later, overCairn, park, run, v } from '../kit.js';

const AWAY = () => park(v(900, 320, 900)), RAD = Math.PI / 180;
/** `from`: the second of the traffic's round it begins at (`tests/tools/cairntraffic.mjs`). */
const scene = (words, seconds, h, from, eye, at, fov = 60, state = 'full') => ({
  words, seconds, rigid: true, fov,
  set: () => { overCairn(state); hour(h); AWAY(); later(from); run(3); }, fly: AWAY, eye: (u) => v(...eye(u)), at: (u) => v(...(typeof at === 'function' ? at(u) : at)),
});
/** Round the city from bearing `a` to `b`, `far` off at height `y`. */
const about = (a, b, far, y) => (u) => { const t = (a + (b - a) * u) * RAD; return [Math.cos(t) * far, y, 20 + Math.sin(t) * far]; };
const slow = (from, to) => (u) => from.map((p, i) => p + (to[i] - p) * u);

export const SCENES = {
  strip: scene('From the strip', 8, 10, 386, slow([262, 207, 274], [268, 211, 273]), [334, 201, 266], 64),
  up60: scene('60 up, by day', 11, 12, 758, about(68, 60, 500, 262), [0, 245, 40]),
  up150: scene('150 up, at dusk', 11, 18.9, 357, about(76, 86, 540, 350), [0, 225, 40]),
  city: scene('View city, by night', 10, 22, 243, about(55, 61, 408, 410), [0, 245, 20], 48),
  bridge: scene("The lift's bridge", 10, 14, 254, slow([60, 236, 510], [36, 238, 520]), [-80, 205, 400], 54),
};
