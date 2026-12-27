// The third round's sheets: what a big picture is (lit from the side it is seen from), and a moment of a scene as a picture.
import { near as litNear, seat as litSeat, unit } from './shots.js';

const bright = (shot, fill) => ({ ...shot, fill });
export const near = (...a) => bright(litNear(...a), 2.1), seat = (...a) => bright(litSeat(...a), 1.9);
/** `near`, with your ship before it: `[right, up]` of the middle of the picture, `off` of the way out to the camera. */
export const beside = (name, dir, far, state, [right, up], more = {}, off = 0.4) => {
  const d = unit(dir), x = unit([d[2], 0, -d[0]]), y = [d[1] * x[2], d[2] * x[0] - d[0] * x[2], -d[1] * x[0]], look = more.look ?? [0, 0, 0];
  return near(name, dir, far, state, { ...more, ship: look.map((v, i) => v + d[i] * far * off + x[i] * right + y[i] * up) });
};
/** `scene` (its film's) at `t`, without its words. */
export const still = (scene, t) => ({ ...scene(t), words: null });
export const cell = (says, shot, wide = 1) => ({ says, shot, wide });
/** Six attacks, two to a row: `[[says, scene, t], ...]`. */
export const attacks = (list, tall = 285) => [0, 2, 4].map((i) => ({ ...(i === 0 && { title: 'Six of its attacks' }), tall, cells: list.slice(i, i + 2).map(([says, scene, t]) => cell(says, still(scene, t))) }));
