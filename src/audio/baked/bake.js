// One heavy sound made ready to play: its takes, dry and in the middle, and one wide tail for them all, at half the rate (a tail is dark).
import { blank, ceiling, count, dice, drive, even, finish, loudest, peakOf, RATE, filter, shape, through } from './dsp.js';
import { ROOMS } from './rooms.js';
import { RECIPES } from './recipes.js';

const { max, min } = Math;
const LEVEL = -16; // LUFS a take is brought to: the sheet sets the rest
const rooms = {};
const half = (x) => { const y = filter(filter(x, 'low', RATE * 0.2, 0.54), 'low', RATE * 0.2, 1.3), z = new Float32Array(x.length >> 1); for (let i = 0; i < z.length; i++) z[i] = y[2 * i]; return z; };
const scaled = (x, by) => x.map((v) => v * by);

const twice = (x, kind, f) => filter(filter(x, kind, f, 0.54), kind, f, 1.3), power = (x) => x.reduce((n, v) => n + v * v, 1e-12);
/**
 * Three bands weighed against each other, as at a mixing desk: `low` the share of the power under 110 Hz, `air` that over 1 kHz
 * (without it, as it is). The overtones of the low lie over the middle: they are what of it a phone or a laptop can play.
 */
function weigh(x, low, air) {
  const deep = twice(x, 'low', 110), rest = twice(x, 'high', 110), top = peakOf(deep) || 1, over = twice(deep.map((v) => top * Math.tanh((3.5 * v) / top)), 'high', 140);
  const body = rest.map((v, i) => v + 0.5 * over[i]), mid = air ? twice(body, 'low', 1000) : body, high = air ? twice(body, 'high', 1000) : blank(0);
  const share = 1 - low - (air ?? 0), a = Math.sqrt((low / share) * (power(mid) / power(deep))), b = air ? Math.sqrt((air / share) * (power(mid) / power(high))) : 0;
  return mid.map((v, i) => v + a * deep[i] + (air ? b * high[i] : 0));
}

const WARNINGS = 1770, WIDE = 1.6, GIVES = 0.5, MARK = 1.1; // the warnings' own range, 1.3 to 2.4 kHz: a heavy sound leaves out this share of it, unless its recipe `gives` more
const out = (x, hz, q, share) => { const y = filter(x, 'band', hz, q); return x.map((v, i) => v - share * y[i]); };
/** `x` without its share of the warnings' range, and without the bands round `marks`, each in hertz: where the marks that are played over it live. */
const dip = (x, gives, marks) => marks.reduce((y, hz) => out(y, hz, MARK, 1), out(x, WARNINGS, WIDE, gives));
/** What is over 200 Hz brought up by `lift` dB: what a laptop can play of a sound that is mostly under it. */
const lifted = (x, lift) => { const y = twice(x, 'high', 200), more = 10 ** (lift / 20) - 1; return x.map((v, i) => v + more * y[i]); };

/** `{ takes: [samples], tail: [left, right] }`; `seed` for another set of takes, `book` where the recipe is. */
export function bake(name, seed = 1, book = RECIPES) {
  const { takes, room, wet, low, air, tail, make, gives = GIVES, marks = [], lift = 0, hard = 0 } = book[name], id = [...name].reduce((n, c) => n * 31 + c.charCodeAt(0), seed);
  const dry = Array.from({ length: takes }, (_, i) => {
    const y = dip(weigh(make(dice(id + i * 7919), i), low, air), gives, marks), x = finish(hard ? drive(even(y), hard) : lift ? lifted(y, lift) : y), by = 10 ** ((LEVEL - loudest([x], 0.1)) / 20);
    return ceiling(scaled(x, by), 0.98);
  });
  const ears = (rooms[room] ??= ROOMS[room]()), n = count(tail) + (dry[0].length >> 1);
  // as the sound starts the room has not answered yet; and it ends in nothing
  const answer = through(dry[0], ears, n).map((x) => shape(dip(weigh(filter(x, 'high', 45), low * 0.4), gives, marks), (t) => min(1, t / 0.006) * min(1, max(0, n / RATE - t) / (tail * 0.5))));
  const by = 10 ** ((loudest([dry[0]], 0.1) + wet - loudest(answer, 0.1)) / 20), far = answer.map((x) => ceiling(half(scaled(x, by)), 0.98));
  return { takes: dry, tail: far };
}
