// The storm fort's second film: how often it reaches for you, and where its walls come from. From behind your ship, but for
// one look at a rod leaving its cradle. What is where at `t` seconds, thrown with the stage's own tools.
import { GUNS } from './storm-fort.js';
import { drawWall, LIVE, STEP } from './storm-fort-wall.js';
import { lerp } from './parts.js';

const TAU = Math.PI * 2, THIRD = TAU / 3;
const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const on = (a, r, y = 0) => [-Math.sin(a) * r, y, -Math.cos(a) * r];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const far = (a) => Math.hypot(...a);
const unit = (a) => { const l = far(a) || 1; return a.map((v) => v / l); };
/** A way through `keys` ([t, values]), smooth in time. */
const way = (keys) => (t) => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], d = t1 - t0, u = (t - t0) / d, p = keys[i - 1] ?? [t0 - d, sub(add(a, a), b)], q = keys[i + 2] ?? [t1 + d, sub(add(b, b), a)];
  return a.map((v, n) => { const m0 = ((b[n] - p[1][n]) / (t1 - p[0])) * d, m1 = ((q[1][n] - v) / (q[0] - t0)) * d, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[n] + (u3 - u2) * m1; });
};

/** The first wall's first rod away, for you, and when its third is shot; the second, for your squadmates, and when its cable is. */
const WALL = 8.7, SHOT = 14.4, WALL2 = 17.2, CUT = 22.8, CLOSE = [8.2, 10.1];
/** Your place, round the fort: [angle, reach, height]. */
const ROUND = way([[-1, [-0.62, 452, 64]], [0, [-0.52, 446, 62]], [1.6, [-0.36, 440, 58]], [2.7, [-0.24, 436, 66]], [4.2, [-0.09, 444, 58]], [6, [0.08, 438, 62]], [8, [0.27, 442, 56]], [10, [0.44, 446, 58]], [12, [0.6, 444, 52]], [14, [0.77, 440, 46]], [15.4, [0.9, 436, 42]], [17, [1.06, 436, 54]], [18.8, [1.22, 446, 64]], [20.6, [1.38, 440, 56]], [22.6, [1.56, 436, 60]], [25, [1.8, 432, 56]], [27, [2, 432, 56]]]);
const IN = (t) => on(...ROUND(t));
/** Your squadmates', two of them, ahead of you and nearer in, held back while the first wall stands. */
const MATES = way([[-1, [-0.5, 392, 96]], [0, [-0.4, 390, 96]], [5, [0.12, 384, 88]], [8, [0.4, 380, 92]], [11, [0.55, 372, 118]], [14, [0.86, 380, 124]], [17, [1.26, 392, 82]], [20, [1.52, 396, 74]], [22.4, [1.7, 398, 70]], [25, [2.02, 396, 72]], [27, [2.2, 396, 72]]]);
const mateAt = (i, t) => add(on(...MATES(t)), i ? [16, 7, -9] : [0, 0, 0]);
const shipAt = (i, t) => (i ? mateAt(0, t) : IN(t));

const TURN = (t) => 0.05 * t - 0.42;
/** A spear gun's pivot at `t`. */
const gunAt = (i, t) => { const { p, third } = GUNS[i]; return on(Math.atan2(-p[0], -p[2]) + third * THIRD + TURN(t), Math.hypot(p[0], p[2]) * 10 + 9, p[1] * 10); };

/** The spears: when each leaves, whose ship it goes for, and, if it hits, when, and when the wire goes. The nearest gun with a dart in it fires. */
const SPEARS = [
  { from: 0.7, ship: 0 },
  { from: 4.6, ship: 1, hit: 5.4, snap: 8, on: [0.7, 0.45, -0.5] },
  { from: 15.6, ship: 0, high: 7 },
  { from: 20.1, ship: 0, high: -8 },
];
SPEARS.forEach((s, i) => { const p = shipAt(s.ship, s.from + 0.6), busy = SPEARS.slice(0, i).filter((o) => s.from - o.from < 6).map((o) => o.gun); s.gun = GUNS.map((_, n) => n).filter((n) => !busy.includes(n)).toSorted((a, b) => far(sub(gunAt(a, s.from), p)) - far(sub(gunAt(b, s.from), p)))[0]; });
/** How much of a gun's wire is out. */
const paid = (s, t) => { const age = t - s.from; if (s.hit) return 0.75 * ease(0, s.hit - s.from, age) + 0.25 * ease(s.hit, s.snap, t) - ease(0.1, 1.8, t - s.snap); return Math.min(1, Math.max(0, age) / 1.15) - ease(1.9, 4, age); };
/** The bolts: their gas leaves at `at` - 1.7 s, holds still from `at` - 0.5 s, and lightning strikes down it `at`; `hit` the one you fly into. */
const BOLTS = [{ at: 3.9, ship: 0 }, { at: 7.4, ship: 0, hit: true }, { at: 12.4, ship: 1 }, { at: 18.8, ship: 0 }, { at: 24.1, ship: 0 }];
const mark = (b, t) => { if (b.hit) return mix(shipAt(b.ship, t), shipAt(b.ship, b.at), ease(b.at - 1.7, b.at - 0.5, t)); const s = Math.min(t, b.at - 0.5), p = shipAt(b.ship, s); return add(add(p, unit(sub(p, shipAt(b.ship, s - 0.1))), 36), unit(sub([0, 0, 0], p)), b.ship ? 14 : 20); };
/** How bright a strike is, frame by frame: it hits, dims, strikes again down the same way, and is gone. */
const FLICKER = [1, 0.95, 0.75, 0.6, 0.85, 0.7, 0.55, 0.45, 0.58, 0.44, 0.33, 0.24, 0.16, 0.1, 0.05];

/** A wall across the way at `a` round the fort, its rods from `r` out, `apart` from one another, fired at `from` out of bastion `third`. */
const wallAt = (from, third, a, r, y, apart, o) => ({ from, cradles: [1, 3, 2, 0].map((n) => third * 4 + n), places: [0, 1, 2, 3].map((n) => on(a + n * 0.02, r + n * apart, y + (n % 2) * 6)), face: [-Math.cos(a), 0, Math.sin(a)], ...o });
const near = (a, t) => [0, 1, 2].toSorted((x, y) => apart(x * THIRD + TURN(t), a) - apart(y * THIRD + TURN(t), a))[0];
const apart = (a, b) => Math.abs(((((a - b) % TAU) + TAU * 1.5) % TAU) - Math.PI);
const WALLS = [
  wallAt(WALL, near(0.5, WALL), 0.97, 318, 52, 56, { first: 0, lost: [2, SHOT - WALL], end: 8.6 }),
  wallAt(WALL2, near(1.45, WALL2), 1.98, 306, 64, 56, { first: 4, lost: [-1, CUT - WALL2], cutAt: 0.82 }),
];
/** Your shots: from, to, and at what. */
const FIRE = [[0, 0.6, () => [30, 40, -120]], [2.2, 3, () => [30, 40, -120]], [13.3, SHOT, () => WALLS[0].places[2]], [16.9, 18.2, () => [0, 30, 0]], [21.7, CUT, (f) => cableAt(f)]];
/** The middle of the second wall's cable. */
const cableAt = (f) => mix(f.drum(WALLS[1].cradles[0]), WALLS[1].places[0], 0.82);

/** A wire from `a` to `b`: taut, or `slack` (0 to 1) in loose turns, for nothing pulls it down. */
const wireWay = (a, b, slack, t, seed) => { const l = far(sub(b, a)); return Array.from({ length: 150 }, (_, i) => { const u = i / 149, k = Math.sin(Math.PI * u) * l * (0.003 + 0.02 * slack), w = 1 + 0.5 * slack, x = 0.5 * slack; return add(mix(a, b, u), [(Math.sin(u * 9 * w + t * 2 + seed) + x * Math.sin(u * 31 + t)) * k, (Math.sin(u * 15 * w - t * 1.6 + seed * 2) + x * Math.sin(u * 23 - t * 2)) * k, (Math.cos(u * 6 * w + t * 1.3) + x * Math.sin(u * 27)) * k]); }); };

/** One spear at `t`, once the ships and the fort stand: its glint, its dart, its wire, and what it does to the ship it holds. */
function spear(f, s, i, t, beat) {
  const age = t - s.from, m = f.muzzle(s.gun);
  if (age > -0.75 && age < 0) { const u = (age + 0.75) / 0.75; f.glow(m, 4 + 9 * u, 0.9 * u); f.lamp(m, 40 * u, 60); return; }
  if (age < 0) return;
  if (age < 0.3) f.glow(m, 13, 1 - age / 0.3, { kind: 2.3 });
  if (paid(s, t) > 0) f.wire([f.reel(s.gun), m], { light: 0.75 });
  const base = gunAt(s.gun, s.from);
  if (!s.hit) {
    if (age > 4) return;
    const past = add(add(IN(s.from + 1.1), unit(sub(IN(s.from + 1.1), IN(s.from + 1))), 15), [0, s.high ?? 1, 0]), d = unit(sub(past, base)), out = 34 + (far(sub(past, base)) - 37) * Math.min(1, age / 1.15), home = ease(1.9, 4, age), p = mix(add(base, d, out + 4 * Math.max(0, age - 1.15)), m, home), slack = ease(1.1, 1.9, age) * (1 - 0.6 * home);
    if (home < 1) { f.wire(wireWay(m, add(p, d, -3), slack, t, i), { light: 0.75 }); f.darts(i, p, mix(d, unit([d[2], 0.7, -d[0]]), 0.75 * slack)); }
    return;
  }
  const hold = f.onShip(s.ship, s.on), u = Math.min(1, age / (s.hit - s.from)), start = add(base, unit(sub(hold, base)), 34), p = mix(start, hold, u), d = unit(sub(hold, m));
  if (t < s.snap) {
    f.darts(i, add(p, d, -0.9), d);
    f.wire(wireWay(m, add(p, d, -2.7), 0.02, t, i), { light: 0.8, pulse: u < 1 ? [] : [0, 0.25, 0.5, 0.75].map((k) => (t * 1.1 + k) % 1) });
    if (u < 1) return;
    const jolt = Math.max(0, 1 - (t - s.hit) / 0.35);
    f.shock(s.ship, beat, 0.75 + 0.25 * Math.sin(t * 9) + 0.5 * jolt);
    if (jolt) f.glow(hold, 6 + 6 * (1 - jolt), 0.8 * jolt);
    return;
  }
  // It parts near your hull, and whips back to its gun.
  const gone = t - s.snap, tip = add(hold, d, -9);
  if (gone < 1.6) f.darts(i, add(hold, d, -0.9), d);
  if (gone < 0.35) { f.glow(tip, 3, 0.8 * (1 - gone / 0.35)); for (let k = 0; k < 4; k++) f.strike(tip, add(tip, [[2.4, 1.8, 0.7], [-2, 2, 1], [1, -2.4, -1.4], [-1.8, -1, 2]][k]), { seed: beat * 5 + k, wide: 0.04, light: 0.8 * (1 - gone / 0.35), fine: 0.25, forks: 2, rough: 0.25 }); }
  if (gone < 1.7) f.wire(wireWay(m, mix(tip, m, ease(0, 1.7, gone)), 0.25 + 0.6 * ease(0, 0.4, gone) * (1 - ease(0.8, 1.7, gone)), t * 3, i), { light: 0.7 });
}

/** A strike `age` seconds old, down the gas already laid along `path`. */
function strike(f, path, age, seed, wide = 0.4, near = 1, end = 1) {
  const k = Math.floor(age * 24 + 1e-6), l = k >= 0 ? FLICKER[k] : 0;
  if (!l) return;
  f.along(path.filter((_, i) => i % 9 === 0 || i === path.length - 1), { seed, rough: 0.14, fine: 1.5, forks: k < 2 ? 12 : 5, wide: wide * (0.5 + 0.5 * l), light: 1.1 * l, reach: 0.26 });
  f.glow(path[0], 20 * near, 0.6 * l); f.glow(path.at(-1), 7, 0.7 * end * l);
  f.lamp(path[0], 460 * near ** 2 * l, 240); f.lamp(add(path.at(-1), [0, 6, 0]), 60 * end * l, 120);
}

/** Sets everything for `t`, frame `n`, and says where the camera is. */
export function film(f, t, n) {
  const you = IN(t), beat = Math.floor(n / 3), slow = Math.floor(n / 5), home = unit(sub([0, 12, 0], you)), going = (a, b) => unit(sub(IN(t + b), IN(t + a)));
  // The way you look: at the fort as you go round it, and round to the wall ahead when one goes up before you.
  const wall = Math.max(ease(10, 11.4, t) * (1 - ease(15.6, 17, t)), 0.75 * ease(18.8, 20.4, t) * (1 - ease(23.6, 25, t))), along = going(-0.2, 1.1), look = unit(add(along.map((v) => v * lerp(0.2, 1, wall)), home, lerp(1, 0.62, wall)));
  const bend = (() => { const a = going(-0.4, 0), b = going(0, 0.4); return a[2] * b[0] - a[0] * b[2]; })(), roll = Math.max(-0.7, Math.min(0.7, bend * 4));
  f.calm();
  f.fly([[you, add(you, unit(add(look, along, 0.35)), 100), roll], ...[0, 1].map((i) => { const p = mateAt(i, t), q = mateAt(i, t + 0.4); return [p, add(p, unit(add(unit(sub(q, p)), unit(sub([0, 0, 0], p)), 0.5)), 100), i ? 0.2 : 0.3]; })], 1);

  // The fort: its charge climbs to each thing it throws and falls with it.
  const due = [...BOLTS.map((b) => b.at), ...WALLS.map((w) => w.from + LIVE - 0.4)].reduce((s, at) => Math.max(s, t < at ? ease(at - 1.8, at, t) : 1 - ease(at, at + 0.7, t)), 0), charge = 0.35 + 0.5 * due;
  const guns = SPEARS.flatMap((s) => { const u = ease(s.from - 1.4, s.from - 0.6, t); return u && t < s.from + 5 ? [[s.gun, mix(add(gunAt(s.gun, t), on(TURN(t) + GUNS[s.gun].third * THIRD, 200)), s.ship ? mateAt(0, t) : IN(Math.min(t, s.hit ? 99 : s.from + 1.1)), u), t < s.from || (!s.hit && t > s.from + 4), Math.max(0, paid(s, t))]] : []; });
  const fired = WALLS.flatMap((w) => w.cradles.filter((_, k) => t > w.from + (3 - k) * STEP));
  f.put({ turn: [TURN(t), 0.3 - 0.12 * t], charge: [charge, charge, charge, charge], time: t, guns, fired });
  f.haze(1);
  f.crackle(0.18 + 0.42 * charge, slow, 0.75);

  // Your shots; from outside they ripple the bubble as they go through.
  const hits = [];
  for (let k = Math.max(0, Math.floor((t - 1.5) * 8)); k <= t * 8; k++) {
    const t0 = k / 8, age = t - t0, at = FIRE.find(([a, b]) => t0 >= a && t0 <= b);
    if (age < 0 || !at) continue;
    const from = IN(t0), to = at[2](f), d = unit(sub(to, from)), stop = far(sub(to, from)), gone = age * 420, b = from.reduce((s, v, i) => s + v * d[i], 0), q = b * b - far(from) ** 2 + 262 * 262, skin = far(from) > 262 && q > 0 ? -b - Math.sqrt(q) : 1e9;
    if (gone < stop) for (const s of [1.6, -1.6]) f.bolt(add(add(from, d, gone), [s, -1, 0]), add(add(from, d, gone + 15), [s, -1, 0]), 0.45);
    if (skin < stop && gone > skin && k % 3 === 0) hits.push([add(from, d, skin), Math.min(1, (age - skin / 420) / 0.8)]);
  }
  f.bubble({ time: t, share: 0.85, hits: hits.slice(-6) });

  SPEARS.forEach((s, i) => spear(f, s, i, t, beat));

  // The bolts: a tall coil sprays a jet of gas after a ship, holds it still, and strikes down it.
  for (const b of BOLTS) {
    const from0 = b.at - 1.7;
    if (t < from0 || t > b.at + 0.65) continue;
    const from = f.head(f.nearest(mark(b, b.at))), path = f.way(from, mark(b, t), { seed: b.at, t: Math.min(t, b.at - 0.5), grown: ease(from0, from0 + 0.8, t) }), u = ease(from0, b.at, t);
    f.gas(path, { wide: 5, light: t < b.at ? 0.55 + 0.45 * u : 0.8 * (1 - (t - b.at) / 0.65) });
    if (t < b.at) { f.glow(from, 14 + 12 * u, 0.4 + 0.5 * u); f.lamp(from, 170 * u, 140); }
    strike(f, path, t - b.at, b.at * 7, 0.4, 1, b.hit ? 0.25 : 1);
    if (b.hit && t > b.at) f.shock(b.ship, beat, 0.9 * (1 - (t - b.at) / 0.65));
  }

  for (const w of WALLS) { w.berths = w.cradles.map((c, k) => f.berth(c, TURN(Math.min(t, w.from + (3 - k) * STEP)))); drawWall(f, w, t - w.from, { beat: slow, wire: (a, b, slack, seed) => wireWay(a, b, slack, t, seed) }); }

  // Close by the cradles as a rod goes.
  if (t > CLOSE[0] && t < CLOSE[1]) {
    const { p, ahead } = f.berth(WALLS[0].cradles[3], TURN(t)), o = unit([p[0], 0, p[2]]), u = ease(CLOSE[0], CLOSE[1], t);
    return { eye: add(add(add(p, ahead, 6 - 30 * u), o, 66 + 20 * u), [0, 38 + 14 * u, 0]), look: add(add(p, ahead, 12 + 60 * u), o, 2 + 40 * u), fov: 60, w: 1280, h: 720, fill: 0.6 };
  }
  return { eye: add(add(you, look, -17.5), [0, 5.2, 0]), look: add(add(you, look, 60), [0, 4, 0]), fov: 60, w: 1280, h: 720, fill: 0.4 };
}
