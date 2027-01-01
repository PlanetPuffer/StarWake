// The baked sounds as they are heard, in plain maths, no browser: every warning clear of the sample fight (docs/mockups/soundweight/items.js),
// what each keeps on a small speaker, how low and how bright each is, and how far your guns are from each other. The limiter and the buses' rooms
// are left out: docs/mockups/soundweight/render.mjs measures the real mix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT, FIGHT_LONG, HEAVY_OF, PAIRS } from '../docs/mockups/soundweight/items.js';
import { differ, frames, measure, over, thirds } from '../docs/mockups/soundweight/measure.js';
import { HEAVY } from '../docs/mockups/soundweight/sounds.js';
import { bake } from '../src/audio/baked/bake.js';
import { blank, dice, filter, loudest, noise, put, RATE } from '../src/audio/baked/dsp.js';
import { RECIPES } from '../src/audio/baked/recipes.js';
import { USERS, userOf } from '../src/audio/baked/users.js';
import { DUCKS } from '../src/audio/mix.js';
import { bakedLevel, levelOf } from '../src/audio/sheet.js';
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
function plain(name, args) {
  const x = blank(long(SOUNDS[name], args) + 0.6);
  SOUNDS[name].play(plainKit(x, dice(7)), 0, null, ...args);
  const level = levelOf(name, ...args);
  return x.map((v) => v * level);
}
const kept = {}, baked = (of) => (kept[of] ??= bake(of, 1, HEAVY)), full = (x) => Float32Array.from({ length: x.length * 2 }, (_, i) => x[i >> 1]);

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
function fight(list, seconds) {
  const warns = blank(seconds + 8), rest = blank(seconds + 8), warned = [], turns = {}, r = dice(5);
  for (const [t, name, arg] of list) {
    const [game, ...args] = PAIRS[name] ?? [name, arg];
    if (SOUNDS[game].bus !== 'warn') continue;
    put(warns, plain(game, args), 1, t);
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
const WARNED = [['a missile', 7.95, 9.3], ['a missile, urgent', 9.3, 10.1], ["a boss's tell", 11.4, 12.8], ["a great gun's charge", 13.4, 15.4]];

const CLEAR = 22; // dB: 20 in the real mix, which render.mjs found 0.8 to 1.8 dB under this for the two nearest
test('every warning stands at least 20 dB clear of the fight, where it is clearest', () => {
  const [warns, rest] = fight(FIGHT, FIGHT_LONG);
  const by = WARNED.map(([name, from, until]) => [name, over(warns, rest, from, until).by]);
  for (const [name, v] of by) assert.ok(v >= CLEAR, `${name}: ${v.toFixed(1)} dB`);
});

const every = (gap, from, until, name, place) => Array.from({ length: Math.floor((until - from) / gap) }, (_, i) => [from + i * gap, name, place]);
/**
 * Hits and blasts as thick as the game throws them, 0 to 9 s: the worst three seconds of its own dogfight and of its fleet battle (tests/tools/
 * soundrecord.mjs's, counted from what they ask for), kept up, and with them your own hull hit twice a second and shots going by; a large ship blows up by you in the battle.
 */
const ON_YOU = [...every(0.5, 0.15, 9, 'youHull'), ...every(1, 0.7, 9, 'passing', { near: 0.8 })];
const THICK = {
  'a dogfight': [...ON_YOU, ...every(0.3, 0, 9, 'hullHeavy', { near: 0.55 }), ...every(1, 0.5, 9, 'smallBlast', { near: 0.55 })],
  'a fleet battle': [...ON_YOU, ...every(0.33, 0.1, 9, 'hullLight', { near: 0.3 }), ...every(1, 0.2, 9, 'shield', { near: 0.6 }), ...every(1, 0.5, 9, 'smallBlast', { near: 0.45 }), ...every(1.5, 0.4, 9, 'missileHit', { near: 0.3 }), [1.2, 'bigBlast', { near: 0.6 }]],
};
/**
 * How far each warning stands over them, dB: [the warning, in the dogfight, in the battle]. The lock's two thin notes are 20 dB over no thick fight
 * (14 over the plain sounds, in the battle), nor your shield's two beside a large ship's death: what they keep is held here until they have sounds of their own.
 */
const OVER_HITS = [
  ['a missile', every(0.22, 2, 4, 'missileWarn'), CLEAR, 20], ['a missile, urgent', every(0.09, 2, 4, 'missileWarn', true), CLEAR, 20],
  ['your shield down', [[2, 'shieldDown']], CLEAR, 17],
  ['an enemy\'s lock begun', every(0.27, 2, 4, 'lockWarn', 0.15), 16, 7], ['an enemy\'s lock all but on', every(0.1, 2, 4, 'lockWarn', 0.9), 11, 9],
];
for (const [name, warning, ...least] of OVER_HITS) for (const [i, [where, thick]] of Object.entries(THICK).entries()) test(`${name}: clear of the hits and blasts of ${where}`, () => {
  const until = Math.max(...warning.map(([at]) => at)) + 0.1, { by } = over(...fight([...warning, ...thick], 9), 2, Math.max(until, 2.34));
  assert.ok(by >= least[i], `${name}: ${by.toFixed(1)} dB`);
});

const REACH = 0.2; // of the whole power: the bands of bake.js lean into each other, and the warnings' dip takes some of the high
const padded = (x) => { const y = blank(x.length / RATE + 0.1); y.set(x); return [y, y]; };
const share = (x, from, to) => { const all = frames(padded(x), 2048, 512), sum = (a, b) => all.reduce((n, p) => { for (let k = max(1, Math.round((a * 2048) / RATE)); k < (b * 2048) / RATE && k < 1024; k++) n += p[k]; return n; }, 0); return sum(from, to) / sum(20, 20000); };

for (const [name, { low, air }] of Object.entries(RECIPES)) test(`${name}: as low and as bright as asked, and still there on a small speaker`, () => {
  for (const x of baked(name).takes) {
    const deep = share(x, 20, 100), high = share(x, 1000, 20000), lost = measure(padded(x)).laptop;
    assert.ok(lost > -6, `${lost.toFixed(1)} dB without what is under 200 Hz`);
    assert.ok(Math.abs(deep - low) < REACH, `${deep.toFixed(2)} under 100 Hz, asked ${low}`);
    assert.ok(Math.abs(high - air) < REACH, `${high.toFixed(2)} over 1 kHz, asked ${air}`);
  }
});

/** How far each two of `names` are apart, dry first takes, the nearest pair first. */
const apart = (names) => {
  const all = names.map((name) => thirds([baked(name).takes[0], baked(name).takes[0]]));
  return names.flatMap((a, i) => names.slice(i + 1).map((b, j) => [differ(all[i], all[i + 1 + j]), a, b])).sort((x, y) => x[0] - y[0]);
};

test('your guns are told apart, and the rail from a missile\'s hit', () => {
  const [[nearest, a, b]] = apart(Object.keys(RECIPES).filter((name) => RECIPES[name].gun));
  assert.ok(nearest >= 10, `${a} and ${b}: ${nearest.toFixed(1)} dB`);
  const [[hit]] = apart(['rail', 'missileHit']);
  assert.ok(hit >= nearest - 1, `rail and missile hit ${hit.toFixed(1)} dB, the nearest guns ${nearest.toFixed(1)}`);
});

const HITS_APART = 6.5; // dB: the approved samples' nearest two, a heavy hit and one of your own hull, are 7.6 apart
test('a hit on a shield, a light and a heavy hull, on your own hull, and a near miss are told apart', () => {
  const [[nearest, a, b]] = apart(['shield', 'hullLight', 'hullHeavy', 'youHull', 'passing']);
  assert.ok(nearest >= HITS_APART, `${a} and ${b}: ${nearest.toFixed(1)} dB`);
});

const AS_LOUD = 1.2; // dB, from the one furthest over to the one furthest under
/** Each blast beside the plain one, at the smallest it comes at, between, and the greatest. */
const SIZES = { 'explosion.small': [0.2, 1, 4, 11, 20], 'explosion.large': [21, 40, 66], 'explosion.missile': [0.3, 0.8, 2], 'explosion.great': [1, 1.5, 4] };
test('a blast grows louder with its size as the plain one does', () => {
  for (const [user, sizes] of Object.entries(SIZES)) {
    const offs = sizes.map((size) => 20 * Math.log10(bakedLevel(user, size)) - loudest([plain('explosion', [size])]));
    assert.ok(max(...offs) - min(...offs) <= AS_LOUD, `${user}: ${offs.map((v) => (v - offs[0]).toFixed(2))} dB`);
  }
});
