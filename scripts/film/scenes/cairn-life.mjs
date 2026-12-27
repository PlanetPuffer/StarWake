// Cairn alive: what moves there as you see it from the strip, from 60, 150 and 400 over it by day, dusk and night and from View city, then near.
import { hour, overCairn, park, run, v } from '../kit.js';

const AWAY = () => park(v(900, 320, 900)), RAD = Math.PI / 180;
const scene = (words, seconds, h, eye, at, fov = 60, state = 'full') => ({
  words, seconds, rigid: true, fov,
  set: () => { overCairn(state); hour(h); AWAY(); run(3); }, fly: AWAY, eye: (u) => v(...eye(u)), at: (u) => v(...(typeof at === 'function' ? at(u) : at)),
});
/** Round the city from bearing `a` to `b`, `far` off at height `y`. */
const about = (a, b, far, y) => (u) => { const t = (a + (b - a) * u) * RAD; return [Math.cos(t) * far, y, 20 + Math.sin(t) * far]; };
const slow = (from, to) => (u) => from.map((p, i) => p + (to[i] - p) * u);
const soft = (u) => u * u * (3 - 2 * u);

export const SCENES = {
  strip: scene('Off the strip', 8, 10, (u) => [262 + 330 * u * u, 206 + 62 * u ** 3, 274 + 10 * u], (u) => [330 + 420 * u, 200 + 40 * u, 268 - 190 * soft(u)], 66),
  up60: scene('60 up, by day', 7, 12, about(62, 24, 500, 262), [0, 245, 30]),
  up150: scene('150 up, at dusk', 7, 18.9, about(70, 108, 540, 350), [0, 225, 30]),
  up400: scene('400 up, by night', 7, 23, about(40, 74, 480, 600), [0, 205, 40]),
  city: scene('View city, by night', 6, 22, about(55, 76, 408, 410), [0, 245, 20], 48),
  ferry: scene('A ferry and skiffs over the wall', 5, 11, slow([60, 318, 330], [100, 316, 330]), slow([-30, 272, 120], [50, 272, 120]), 50),
  lift: scene('The lift and the waterfall', 5, 14, slow([-250, 214, 560], [-215, 222, 540]), [-90, 160, 380], 52),
  carts: scene('Carts on their way, at night', 5, 21.5, slow([-196, 252, 176], [-186, 246, 166]), [-122, 203, 84], 52),
  crew: scene('The crew at the pads', 4, 12, slow([34, 208, 328], [26, 206, 332]), [4, 201, 306], 42),
  tug: scene('A tug tows a plane', 4, 12, slow([-40, 222, 388], [-60, 220, 388]), [-58, 199, 341], 45),
};
