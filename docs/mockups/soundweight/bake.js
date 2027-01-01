// One heavy sound made ready to play: its takes, dry and in the middle, and one wide tail for them all, at half the rate (a tail is dark).
import { ceiling, count, dice, finish, loudest, RATE, filter, shape, through } from './dsp.js';
import { ROOMS } from './rooms.js';
import { HEAVY } from './sounds.js';

const { max, min } = Math;
export const TAIL_RATE = RATE / 2;
const LEVEL = -16; // LUFS a take is brought to: the sheet sets the rest
const rooms = {};
const half = (x) => { const y = filter(filter(x, 'low', RATE * 0.2, 0.54), 'low', RATE * 0.2, 1.3), z = new Float32Array(x.length >> 1); for (let i = 0; i < z.length; i++) z[i] = y[2 * i]; return z; };
const scaled = (x, by) => x.map((v) => v * by);

/** `{ takes: [samples], tail: [left, right] }`; `seed` for another set of takes. */
export function bake(name, seed = 1) {
  const { takes, room, wet, tail, make } = HEAVY[name], id = [...name].reduce((n, c) => n * 31 + c.charCodeAt(0), seed);
  const dry = Array.from({ length: takes }, (_, i) => {
    const x = finish(make(dice(id + i * 7919), i)), by = 10 ** ((LEVEL - loudest([x], 0.1)) / 20);
    return ceiling(scaled(x, by), 0.98);
  });
  const ears = (rooms[room] ??= ROOMS[room]()), n = count(tail) + (dry[0].length >> 1);
  // as the sound starts the room has not answered yet; and it ends in nothing
  const answer = through(dry[0], ears, n).map((x) => shape(filter(x, 'high', 45), (t) => min(1, t / 0.006) * min(1, max(0, n / RATE - t) / (tail * 0.5))));
  const by = 10 ** ((loudest([dry[0]], 0.1) + wet - loudest(answer, 0.1)) / 20), far = answer.map((x) => ceiling(half(scaled(x, by)), 0.98));
  return { takes: dry, tail: far };
}
export const bytesOf = ({ takes, tail }) => 4 * [...takes, ...tail].reduce((n, x) => n + x.length, 0);
