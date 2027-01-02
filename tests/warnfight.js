// A warning over a fight, in plain maths, no browser: the game's own sounds as they would be heard, each at its level, what gives way to a warning
// turned down as mix.js turns it, and how far each warning then stands clear. For tests/bakedmix.test.js, tests/destroyercomms.test.js and tests/tools/warnclear.mjs.
import { HEAVY_OF as GUNS_OF, PAIRS as GUNS } from '../docs/mockups/soundweight/items.js';
import { over } from '../docs/mockups/soundweight/measure.js';
import { HEAVY } from '../docs/mockups/soundweight/sounds.js';
import { bake } from '../src/audio/baked/bake.js';
import { blank, dice, filter, loudest, noise, put, RATE } from '../src/audio/baked/dsp.js';
import { MESSAGES } from '../src/audio/baked/messages.js';
import { SPLIT } from '../src/audio/baked/recipes.js';
import { USERS, userOf } from '../src/audio/baked/users.js';
import { BUSES, cutOf, DIP, DUCKS, LOUD, LOUD_SPARE, MUSIC_DIP, TURNS } from '../src/audio/mix.js';
import { BAKED_SHEET, bakedLevel, levelOf } from '../src/audio/sheet.js';
import { SOUNDS } from '../src/audio/sounds.js';

/** The heavy sounds of a fight, by name, as what the game plays for each, and the recipe of those with another name: the guns', and the deaths of great ships. */
const KINDS = ['steel', 'living', 'scrap', 'steel.lesser', 'living.lesser', 'scrap.lesser'];
/** s into death `kind` as it is heard that she splits. */
const splitOf = (kind) => SPLIT / USERS[`shipDies.${kind}`].rate;
/** `x` run `rate` times as fast. */
const faster = (x, rate) => (rate === 1 ? x : Float32Array.from({ length: Math.floor(x.length / rate) - 1 }, (_, i) => { const at = i * rate, k = Math.floor(at); return x[k] + (at - k) * (x[k + 1] - x[k]); }));
const PAIRS = { ...GUNS, ...Object.fromEntries(KINDS.map((kind) => [`${kind} dies`, ['shipDies', splitOf(kind), kind]])) };
const HEAVY_OF = { ...GUNS_OF, ...Object.fromEntries(KINDS.map((kind) => [`${kind} dies`, USERS[`shipDies.${kind}`].recipe])) };
const { cos, exp, log, max, min, PI, sin } = Math;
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
const made = (name, args, by) => {
  const x = blank(long(SOUNDS[name], args) + 0.6), level = levelOf(name, ...args);
  SOUNDS[name][by](plainKit(x, dice(7)), 0, null, ...args);
  return x.map((v) => v * level);
};
/** The game's plain sound `name`, at its level. */
export const plain = (name, args) => made(name, args, 'play');
/** What of it plays over the baked one. */
export const beside = (name, args) => made(name, args, 'over');
const kept = {};
/** Recipe `of`, made once. */
export const baked = (of) => (kept[of] ??= bake(of, 1, { ...HEAVY, ...MESSAGES }));
const full = (x) => Float32Array.from({ length: x.length * 2 }, (_, i) => x[i >> 1]);

/** The `warned` sounding at each of `n` samples, as [what of them, sample by sample]: `first`, compared two by two, says which of several stands. */
function standing(warned, n, first) {
  const at = new Array(n).fill(null);
  for (const one of [...warned].sort((a, b) => first(b, a))) at.fill(one, one.from * RATE, one.until * RATE);
  return at;
}
/** What the warnings and blows `warned` bring `bus` to over `n` samples, one of its `tail` or not (a blow, `blow`, leaves those alone): as fast as mix.js turns it, and back. */
function turned(warned, n, bus, tail) {
  const at = new Float32Array(n), stands = standing(warned, n, (a, b) => (a.duck[bus] ?? 1) - (b.duck[bus] ?? 1));
  for (let i = 0, now = 1, back = 0.25; i < n; i++) {
    if (stands[i]) back = stands[i].duck.after;
    const aim = stands[i] ? (stands[i].duck[bus] ?? 1) * (stands[i].blow ? 1 : tail) : 1;
    at[i] = now += (aim - now) / (RATE * (stands[i] ? TURNS : back));
  }
  return at;
}
/** `x` less what the warnings `warned` cut of it (mix.js `cutOf`): the browser's bandpass, its figures new every 128 samples. */
function dipped(x, warned, down = TURNS) {
  const y = new Float32Array(x.length), wide = ({ duck }) => duck.q ?? DIP.q, stands = standing(warned.filter(({ duck }) => duck.dip), x.length, (a, b) => wide(a) - wide(b) || b.duck.dip - a.duck.dip || b.from - a.from);
  for (let i = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0, c = 0, k = 0, norm = 1, less = 0, back = 0.25; i < x.length; i++) {
    const one = stands[i], { take, Q } = one && i % 128 === 0 ? cutOf(one.duck.dip, wide(one)) : {};
    if (take) {
      const w = (2 * PI * one.f) / RATE, bend = sin(w) / (2 * Q);
      norm = 1 + bend; k = bend / norm; c = (2 * cos(w)) / norm;
      back = one.duck.after;
    }
    less += ((one ? cutOf(one.duck.dip).take : 0) - less) / (RATE * (one ? down : back));
    const band = k * (x[i] - x2) + c * y1 - ((2 - norm) / norm) * y2;
    y[i] = x[i] - less * band;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = band;
  }
  return y;
}
/** How loud entry `user` of `USERS` is as the game plays it with `args`, near and with nothing else: its loudest half second, LUFS, the mean of its takes. */
export function played(user, ...args) {
  const { recipe, rate = 1 } = USERS[user], { takes, tail: [tail] } = baked(recipe), level = bakedLevel(user, ...args);
  const powers = takes.map((take) => {
    const x = blank(2 * Math.max(take.length, 2 * tail.length) / RATE);
    put(x, faster(take, rate), level);
    put(x, faster(full(tail), rate), 0.5 * level);
    return 10 ** (loudest([x, x], 0.5) / 10);
  });
  return 10 * Math.log10(powers.reduce((n, v) => n + v, 0) / powers.length);
}
/**
 * A `list` of the fight's form heard for `seconds`: [its warnings, all the rest], the rest the baked sounds: at the sheet's level, or
 * those of later builds as loud as the plain one they stand for. A bus that is full plays no more (mix.js `open`, which also lets one that is `sure` replace the quietest: none here is). `draw` says which take of a sound
 * each time plays. `music`: recorded music as it comes to its bus, played under it all.
 */
export function fight(list, seconds, draw, music = null) {
  const warns = blank(seconds + 8), rest = blank(seconds + 8), warned = [], r = dice(draw);
  for (const [t, name, arg] of list) {
    const [game, ...args] = PAIRS[name] ?? [name, arg];
    if (SOUNDS[game].bus !== 'warn') continue;
    const user = userOf(game, ...args);
    put(warns, USERS[user] && BAKED_SHEET[user] ? baked(USERS[user].recipe).takes[0].map((v) => v * bakedLevel(user, ...args)) : plain(game, args), 1, t);
    const { duck, hold = long(SOUNDS[game], args) } = SOUNDS[game], says = typeof duck === 'function' ? duck(...args) : { kind: duck, hold };
    warned.push({ from: t, until: t + says.hold + 0.05, duck: DUCKS[says.kind] ?? DUCKS.warn, f: says.at ?? DIP.f });
  }
  const buses = {}, heard = (bus, tail) => (buses[bus + tail] ??= { bus, tail, x: blank(seconds + 8) }).x;
  const playing = {}; // when what each bus plays ends
  for (const [t, name, place] of [...list].sort(([a], [b]) => a - b)) {
    if (!PAIRS[name]) continue;
    const [game, ...args] = PAIRS[name], bus = SOUNDS[game].bus === 'yours' && place?.theirs ? 'guns' : SOUNDS[game].bus;
    if (bus === 'warn') continue;
    const near = place?.near ?? 1, ends = (playing[bus] ??= []);
    if (ends.filter((end) => end > t).length >= BUSES[bus].cap + (near >= LOUD ? LOUD_SPARE : 0)) continue;
    ends.push(t + long(SOUNDS[game], args));
    const { duck } = SOUNDS[game], says = typeof duck === 'function' ? duck(...args) : null;
    if (says) warned.push({ from: t + (says.wait ?? 0), until: t + (says.wait ?? 0) + says.hold, duck: DUCKS[says.kind], blow: true }); // a great ship's death, as she splits
    const of = HEAVY_OF[name] ?? name, { takes, tail } = baked(of), take = takes[Math.floor(r() * takes.length)];
    const user = userOf(game, ...args), level = user && USERS[user] ? bakedLevel(user, ...args) : 10 ** ((loudest([plain(game, args)]) - loudest([take])) / 20);
    const runs = game === 'shipDies' ? USERS[user].rate : 1;
    put(heard(bus, 1), faster(take, runs), level * near, t);
    put(heard(bus, 0.5), faster(full(tail[0]), runs), level * near ** 0.6, t);
  }
  for (const { bus, tail, x } of Object.values(buses)) {
    const share = turned(warned, x.length, bus, tail), y = x.map((v, i) => v * share[i]);
    put(rest, DIP.buses.includes(bus) ? dipped(y, warned) : y);
  }
  if (music) {
    const share = turned(warned, rest.length, 'recorded', 1), kept = MUSIC_DIP.beside.reduce((y, by) => dipped(y, warned.map((one) => ({ ...one, f: one.f * by, duck: { ...one.duck, ...(one.duck.dip && { dip: MUSIC_DIP.dip, q: MUSIC_DIP.q, after: MUSIC_DIP.after }) } })), MUSIC_DIP.down), music.subarray(0, rest.length).map((v, i) => v * share[i] * BUSES.recorded.level));
    put(rest, kept);
  }
  return [[warns, warns], [rest, rest]];
}

export const every = (gap, from, until, name, place) => Array.from({ length: Math.floor((until - from) / gap) }, (_, i) => [from + i * gap, name, place]);
/**
 * Hits and blasts as thick as the game throws them, 0 to 9 s: what is heard in the loudest three seconds of its own dogfight and of its fleet battle
 * (tests/tools/soundrecord.mjs's), how many a second and how near, kept up; and with them your own hull hit twice a second and shots going by; a large ship
 * blows up by you in the battle.
 */
const ON_YOU = [...every(0.5, 0.15, 9, 'youHull'), ...every(1, 0.7, 9, 'passing', { near: 0.8 })];
export const THICK = {
  'a dogfight': [...ON_YOU, ...every(0.3, 0, 9, 'hullHeavy', { near: 0.56 }), ...every(1, 0.5, 9, 'smallBlast', { near: 0.73 })],
  'a fleet battle': [...ON_YOU, ...every(1 / 5.7, 0.1, 9, 'hullLight', { near: 0.42 }), ...every(1, 0.2, 9, 'shield', { near: 0.72 }), ...every(1.5, 0.5, 9, 'smallBlast', { near: 0.66 }), ...every(1.5, 0.4, 9, 'missileHit', { near: 0.3 }), [1.2, 'bigBlast', { near: 0.6 }]],
};
/** The fleet battle with a great ship dying in it, near: as she splits, 0.2 s into a warning of `WARNINGS`, and as she strains, a warning's whole length before it. */
export const DEATHS = Object.fromEntries(KINDS.flatMap((kind) => [['splits', 2.2], ['strains', 3.9]].map(([does, at]) => [`${kind}, as she ${does}`, [...THICK['a fleet battle'], [at - splitOf(kind), `${kind} dies`]]])));
const WHERE = { ...THICK, ...DEATHS };
/** The draws a clearance is taken over: one alone may be lucky, as some takes of a sound cover a warning more than others. */
export const DRAWS = [1, 2, 3, 4, 5, 6, 7, 8];
/** What `clear` finds for each of `DRAWS`: their mean, and the worst. */
export function overDraws(clear) {
  const all = DRAWS.map(clear);
  return { mean: all.reduce((sum, v) => sum + v, 0) / all.length, worst: min(...all) };
}
const UNLUCKY = 1.5; // dB: as far as the worst of the draws may be under what their mean is to reach
/** Whether a warning as clear as `{ mean, worst }` reaches `least` dB. */
export const reaches = ({ mean, worst }, least) => mean >= least && worst >= least - UNLUCKY;
/** How far `warning`, a list of the fight's form from 2 s on, stands over the thick fight or the death `where` (none, over nothing else), and recorded `music` under that (one piece, or a list of one for each draw), where it is clearest, dB: see `overDraws`. */
export function clearOf(warning, where, music) {
  const until = max(Math.max(...warning.map(([at]) => at)) + 0.1, 2.34);
  return overDraws((draw, i) => over(...fight([...warning, ...(WHERE[where] ?? [])], until + 0.1, draw, Array.isArray(music) ? music[i] : music), 2, until).by);
}
/** The warnings as they come in a fight, by what they are. */
export const WARNINGS = {
  "a destroyer's rail": [[2, 'destroyerWhine', 2.6]], 'its charge': [[2, 'destroyerDrop', 1.5]], 'its hatches': [[2, 'destroyerKnocks', 1.2]],
  'its great missile': [[2, 'destroyerNote', 1.6]], 'its dish': [[2, 'destroyerHum', 1.2]],
  'a missile': every(0.22, 2, 4, 'missileWarn'), 'a missile, urgent': every(0.09, 2, 4, 'missileWarn', true),
  'your shield down': [[2, 'shieldDown']],
  'your hull low': [[2, 'lowHull']],
  "an enemy's lock begun": every(0.27, 2, 4, 'lockWarn', 0.15), "an enemy's lock a third on": every(0.22, 2, 4, 'lockWarn', 0.35), "an enemy's lock half on": every(0.17, 2, 4, 'lockWarn', 0.6), "an enemy's lock all but on": every(0.1, 2, 4, 'lockWarn', 0.9),
};
