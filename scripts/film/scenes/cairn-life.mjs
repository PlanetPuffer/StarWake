// Cairn alive: long quiet looks at the city from the strip, from 60 and 150 over it and from View city, by day, dusk and night, long enough to
// follow a craft from where it lifts to where it lands.
import { hour, overCairn, park, run, v } from '../kit.js';

const AWAY = () => park(v(900, 320, 900)), RAD = Math.PI / 180;
const scene = (words, seconds, h, eye, at, fov = 60, state = 'full') => ({
  words, seconds, rigid: true, fov,
  set: () => { overCairn(state); hour(h); AWAY(); run(3); }, fly: AWAY, eye: (u) => v(...eye(u)), at: (u) => v(...(typeof at === 'function' ? at(u) : at)),
});
/** Round the city from bearing `a` to `b`, `far` off at height `y`. */
const about = (a, b, far, y) => (u) => { const t = (a + (b - a) * u) * RAD; return [Math.cos(t) * far, y, 20 + Math.sin(t) * far]; };
const slow = (from, to) => (u) => from.map((p, i) => p + (to[i] - p) * u);

export const SCENES = {
  strip: scene('By the strip', 8, 10, slow([120, 206, 300], [112, 208, 304]), [-140, 236, 330], 62),
  up60: scene('60 up, by day', 11, 12, about(68, 58, 500, 262), [0, 240, 40]),
  up150: scene('150 up, at dusk', 11, 18.9, about(76, 88, 540, 350), [0, 225, 40]),
  city: scene('View city, by night', 10, 22, about(55, 62, 408, 410), [0, 245, 20], 48),
  bridge: scene("The lift's bridge", 8, 14, slow([60, 236, 510], [30, 238, 520]), [-80, 205, 400], 52),
};
