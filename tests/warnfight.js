// A warning over a fight, in plain maths, no browser: the game's own sounds as they would be heard, each at its level, what gives way to a warning
// turned down as mix.js turns it, and how far each warning then stands clear. For tests/bakedmix.test.js and tests/tools/warnclear.mjs.
import { HEAVY_OF, PAIRS } from '../docs/mockups/soundweight/items.js';
import { over } from '../docs/mockups/soundweight/measure.js';
import { HEAVY } from '../docs/mockups/soundweight/sounds.js';
import { bake } from '../src/audio/baked/bake.js';
import { blank, dice, filter, loudest, noise, put, RATE } from '../src/audio/baked/dsp.js';
import { MESSAGES } from '../src/audio/baked/messages.js';
import { USERS, userOf } from '../src/audio/baked/users.js';
import { DUCKS } from '../src/audio/mix.js';
import { BAKED_SHEET, bakedLevel, levelOf } from '../src/audio/sheet.js';
import { SOUNDS } from '../src/audio/sounds.js';

const { exp, log, max, min, PI, sin } = Math;
const WAVES = { sine: sin, thump: sin, square: (p) => (sin(p) < 0 ? -1 : 1), sawtooth: (p) => 2 * ((p / (2 * PI)) % 1) - 1, triangle: (p) => 1 - 4 * Math.abs(((p / (2 * PI)) % 1) - 0.5) };

/** The makers of src/audio/kit.js that the fight's sounds use, in plain maths, added into `to`. */
function plainKit(to, r) {
  const slides = (f0, f1, over) => (t) => f0 * (f1 / f0) ** min(1, t / over);
  const env = (dur, peak, { a = 0.002, hold = 0, rel = 0 } = {}) => {
    const rise = min(a, dur * 0.95), end = max(dur, rise + hold + 0.01);
    return (t) => (t < rise ? (peak * t) / rise : rel > 0 ? peak * min(1, max(0, (dur + rel - t) / rel)) : t < rise + hold ? peak : peak * exp((log(0.001) * (t - rise - hold)) / (end - rise - hold)));
  };
  function buzz(type, f0, f1, ratio, index, t, dur, peak, out, o) {
    const x = blank(dur + (o?.rel ?? 0)), f = slides(f0, f1, o?.slide ?? dur), loud = env(dur, peak, o), deep = f0 * ratio * index, last = max(0.01, f1 * ratio * index * 0.1);
    for (let i = 0, p = 0, q = 0; i < x.length; i++) {
      const s = i / RATE;
      q += (2 * PI * f(s) * ratio) / RATE;
      p += (2 * PI * (f(s) + (index ? deep * (last / deep) ** (s / dur) * sin(q) : 0))) / RATE;
      x[i] = loud(s) * WAVES[type](p + 200 * PI);
    }
    put(to, x, 1, t);
  }
  const tone = (type, f0, f1, t, dur, peak, out, o) => buzz(type, f0, f1, 1, 0, t, dur, peak, out, o);
  return {
    tone, buzz, about: (by) => 1 + (r() * 2 - 1) * by, rnd: r,
    burst(t, dur, peak, kind, f0, f1, out, o) {
      const loud = env(dur, peak, o);
      put(to, filter(noise(dur + (o?.rel ?? 0), r), { lowpass: 'low', highpass: 'high', bandpass: 'band' }[kind], slides(f0, f1, o?.slide ?? dur), o?.q ?? 1).map((v, i) => v * loud(i / RATE)), 1, t);
    },
    clang(f, t, dur, peak) { [1, 2.76, 5.4].forEach((k, i) => tone('sine', f * k, f * k, t, dur / (i + 1), peak / (i + 1))); },
  };
}
const long = ({ dur }, args) => (typeof dur === 'function' ? dur(...args) : dur);
/** The game's plain sound `name`, at its level. */
export function plain(name, args) {
  const x = blank(long(SOUNDS[name], args) + 0.6);
  SOUNDS[name].play(plainKit(x, dice(7)), 0, null, ...args);
  const level = levelOf(name, ...args);
  return x.map((v) => v * level);
}
const kept = {};
/** Recipe `of`, made once. */
export const baked = (of) => (kept[of] ??= bake(of, 1, { ...HEAVY, ...MESSAGES }));
const full = (x) => Float32Array.from({ length: x.length * 2 }, (_, i) => x[i >> 1]);

/** How far what is on `bus` is turned down through `n` samples by the warnings `warned`, a `tail` to that share of it again: as fast as mix.js turns it, and back. */
function ducked(warned, bus, tail, n) {
  const at = new Float32Array(n).fill(1), ends = warned.map(([from, until, { after, ...share }]) => [from * RATE, until * RATE, (share[bus] ?? 1) * tail, after]);
  for (let i = 0, now = 1, back = 0.25; i < n; i++) {
    let to = 1;
    for (const [from, until, share, after] of ends) if (i >= from && i < until) { to = min(to, share); back = after; }
    at[i] = now += (to - now) / (RATE * (to < now ? 0.02 : back));
  }
  return at;
}
/**
 * A `list` of the fight's form heard for `seconds`: [its warnings, all the rest], the rest the baked sounds: at the sheet's level, or
 * those of later builds as loud as the plain one they stand for.
 */
export function fight(list, seconds) {
  const warns = blank(seconds + 8), rest = blank(seconds + 8), warned = [], turns = {}, r = dice(5);
  for (const [t, name, arg] of list) {
    const [game, ...args] = PAIRS[name] ?? [name, arg];
    if (SOUNDS[game].bus !== 'warn') continue;
    const user = userOf(game, ...args);
    put(warns, USERS[user] && BAKED_SHEET[user] ? baked(USERS[user].recipe).takes[0].map((v) => v * bakedLevel(user, ...args)) : plain(game, args), 1, t);
    warned.push([t, t + (SOUNDS[game].hold ?? long(SOUNDS[game], args)) + 0.05, DUCKS[SOUNDS[game].duck] ?? DUCKS.warn]);
  }
  for (const [t, name, place] of list) {
    if (!PAIRS[name]) continue;
    const [game, ...args] = PAIRS[name], bus = SOUNDS[game].bus === 'yours' && place?.theirs ? 'guns' : SOUNDS[game].bus;
    if (bus === 'warn') continue;
    const near = place?.near ?? 1, turned = (x, tail) => { const to = turns[bus + tail] ??= ducked(warned, bus, tail, warns.length), from = Math.round(t * RATE); return x.map((v, i) => v * (to[from + i] ?? 1)); };
    const of = HEAVY_OF[name] ?? name, { takes, tail } = baked(of), take = takes[Math.floor(r() * takes.length)];
    const user = userOf(game, ...args), level = user && USERS[user] ? bakedLevel(user, ...args) : 10 ** ((loudest([plain(game, args)]) - loudest([take])) / 20);
    put(rest, turned(take, 1), level * near, t);
    put(rest, turned(full(tail[0]), 0.5), level * near ** 0.6, t);
  }
  return [[warns, warns], [rest, rest]];
}

export const every = (gap, from, until, name, place) => Array.from({ length: Math.floor((until - from) / gap) }, (_, i) => [from + i * gap, name, place]);
/**
 * Hits and blasts as thick as the game throws them, 0 to 9 s: the worst three seconds of its own dogfight and of its fleet battle (tests/tools/
 * soundrecord.mjs's, counted from what they ask for), kept up, and with them your own hull hit twice a second and shots going by; a large ship blows up by you in the battle.
 */
const ON_YOU = [...every(0.5, 0.15, 9, 'youHull'), ...every(1, 0.7, 9, 'passing', { near: 0.8 })];
export const THICK = {
  'a dogfight': [...ON_YOU, ...every(0.3, 0, 9, 'hullHeavy', { near: 0.55 }), ...every(1, 0.5, 9, 'smallBlast', { near: 0.55 })],
  'a fleet battle': [...ON_YOU, ...every(0.33, 0.1, 9, 'hullLight', { near: 0.3 }), ...every(1, 0.2, 9, 'shield', { near: 0.6 }), ...every(1, 0.5, 9, 'smallBlast', { near: 0.45 }), ...every(1.5, 0.4, 9, 'missileHit', { near: 0.3 }), [1.2, 'bigBlast', { near: 0.6 }]],
};
/** How far `warning`, a list of the fight's form from 2 s on, stands over the thick fight `where` where it is clearest, dB. */
export function clearOf(warning, where) {
  const until = Math.max(...warning.map(([at]) => at)) + 0.1;
  return over(...fight([...warning, ...THICK[where]], 9), 2, Math.max(until, 2.34)).by;
}
/** The warnings as they come in a fight, by what they are. */
export const WARNINGS = {
  'a missile': every(0.22, 2, 4, 'missileWarn'), 'a missile, urgent': every(0.09, 2, 4, 'missileWarn', true),
  'your shield down': [[2, 'shieldDown']],
  'your hull low': [[2, 'lowHull']],
  "an enemy's lock begun": every(0.27, 2, 4, 'lockWarn', 0.15), "an enemy's lock all but on": every(0.1, 2, 4, 'lockWarn', 0.9),
};
