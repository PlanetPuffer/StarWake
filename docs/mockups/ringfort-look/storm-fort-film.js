// The film of the fight, from behind your ship: what is where at `t` seconds, thrown with the stage's own tools. Your way
// round it: spears, a bolt, ball lightning, rods, a coil shot off, the surge; then in, thrown out, and the end.
import { GUNS } from './storm-fort.js';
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

/** When things happen: the wall up, its rod shot; two coils off; the ring spins up and lets go; through the gate; the pulse, over; the bubble bursts, the fort breaks. */
const WALL = 18.4, SHOT = 21.2, OFF = [24.7, 26.0], SPIN = 26.4, SURGE = 29.3, GATE = 36.2, PULSE = 41.5, STEADY = 42.8, BURST = 46.0, BREAK = 46.7;
/** Your place, round the fort: [angle, reach, height]. */
const ROUND = way([[0, [-0.62, 800, 95]], [1.5, [-0.58, 670, 84]], [3, [-0.5, 545, 70]], [4.3, [-0.38, 462, 58]], [5.3, [-0.22, 446, 66]], [6.6, [-0.16, 440, 60]], [7.5, [-0.1, 436, 60]], [9, [0, 490, 66]], [10.2, [0.1, 548, 72]], [11.5, [0.24, 520, 66]], [12.8, [0.36, 480, 56]], [13.6, [0.5, 468, 66]], [15, [0.66, 462, 60]], [17, [0.82, 462, 58]], [19, [1.02, 476, 52]], [21, [1.17, 458, 42]], [22.3, [1.24, 385, 28]], [23.3, [1.28, 330, 36]], [24.5, [1.38, 326, 52]], [26, [1.56, 350, 62]], [28, [1.76, 392, 62]], [29.5, [1.89, 412, 76]], [30.6, [2, 422, 92]], [31.4, [2.07, 424, 92]], [32.6, [2.2, 398, 62]], [33.8, [2.35, 330, 30]], [34.9, [2.4, 262, 15]], [36.2, [2.4, 178, 4]], [37.2, [2.28, 122, 8]], [38.4, [1.98, 110, 20]], [39.6, [1.6, 110, 36]], [40.6, [1.28, 110, 33]], [41.5, [0.98, 112, 22]], [42, [0.84, 150, 52]], [42.9, [0.78, 250, 100]], [44.2, [0.76, 372, 108]], [47, [0.82, 430, 96]], [50, [0.9, 442, 88]]]);
const IN = (t) => on(...ROUND(t));
/** Your squadmates', two of them, a little ahead and nearer in; they wait outside while you are in. */
const MATES = way([[0, [-0.575, 740, 112]], [3, [-0.42, 490, 90]], [7, [-0.02, 384, 86]], [10.2, [0.2, 470, 96]], [13.5, [0.6, 410, 92]], [17, [0.93, 392, 84]], [19.6, [1.17, 408, 84]], [22, [1.42, 420, 88]], [26, [1.7, 332, 88]], [29.5, [2.02, 380, 104]], [33, [2.5, 400, 84]], [38, [1.7, 420, 80]], [42, [0.7, 372, 112]], [43.6, [0.71, 362, 120]], [46, [0.75, 384, 116]], [50, [0.8, 400, 110]]]);
const mateAt = (i, t) => add(on(...MATES(t)), i ? [16, 7, -9] : [0, 0, 0]);

/** How far round the ring is: a slow turn, spun up for the surge, slowing after. */
const TURN = (() => {
  const rate = (t) => 0.05 + 0.85 * ease(SPIN, SURGE - 0.2, t) * (1 - ease(SURGE + 0.2, SURGE + 3.4, t)), at = [0];
  for (let i = 1; i <= 60 * 52; i++) at.push(at[i - 1] + rate(i / 60) / 60);
  const turn = (t) => { const x = Math.min(at.length - 1.001, Math.max(0, t * 60)), i = Math.floor(x); return lerp(at[i], at[i + 1], x - i); }, start = 2.4 - Math.PI / 3 - turn(GATE); // a gate stands before you as you come to it
  return (t) => start + turn(t);
})();
const apart = (a, b) => Math.abs(((((a - b) % TAU) + TAU * 1.5) % TAU) - Math.PI);
/** A spear gun's pivot at `t`. */
const gunAt = (i, t) => { const { p, third } = GUNS[i]; return on(Math.atan2(-p[0], -p[2]) + third * THIRD + TURN(t), Math.hypot(p[0], p[2]) * 10 + 9, p[1] * 10); };
const gunFor = (p, t, not = -1) => GUNS.map((_, i) => i).filter((i) => i !== not).toSorted((a, b) => far(sub(gunAt(a, t), p)) - far(sub(gunAt(b, t), p)))[0];
const bastion = (t) => [0, 1, 2].toSorted((a, b) => apart(a * THIRD + TURN(t), ROUND(t)[0]) - apart(b * THIRD + TURN(t), ROUND(t)[0]))[0];

/** The spears: when each leaves, whose ship it goes for, and, if it hits, when, and when the wire goes. */
const SPEARS = [
  { from: 4.3, ship: 0 },
  { from: 6.6, ship: 0, hit: 7.5, snap: 10.15, on: [0.9, 0.45, -0.7] },
  { from: 43.4, ship: 1, hit: 44.1, snap: BURST + 0.1, on: [0.7, 0.45, -0.5] },
];
SPEARS.forEach((s, i) => { s.gun = gunFor(s.ship ? mateAt(0, s.from) : IN(s.from), s.from, i === 1 ? SPEARS[0].gun : -1); });
const CLOSE = [2.9, 4.95];
/** How much of a gun's wire is out. */
const paid = (s, t) => { const age = t - s.from; if (s.hit) return 0.75 * ease(0, s.hit - s.from, age) + 0.25 * ease(s.hit, s.snap, t) - ease(0.1, 1.8, t - s.snap); return Math.min(1, Math.max(0, age) / 1.15) - ease(1.9, 4, age); };
const BOLT = { from: 11.5, still: 12.8, at: 13.3 };
const mark = (t) => { const s = Math.min(t, BOLT.still); return add(add(IN(s), unit(sub(IN(s), IN(s - 0.1))), 36), unit(sub([0, 0, 0], IN(s))), 20); };
/** How bright a strike is, frame by frame: it hits, dims, strikes again down the same way, and is gone. */
const FLICKER = [1, 0.95, 0.75, 0.6, 0.85, 0.7, 0.55, 0.45, 0.58, 0.44, 0.33, 0.24, 0.16, 0.1, 0.05];
/** Knots of gas: let go at `from`, the coil, where to, and when each is shot or bursts. */
const KNOTS = [
  { from: 14.0, coil: 1, end: 16.9, to: () => add(add(IN(16.9), unit(sub([0, 0, 0], IN(16.9))), 78), [0, 12, 0]) },
  { from: 14.4, coil: 0, end: 17.9, to: () => add(mix(IN(17.9), [0, 0, 0], 0.16), on(0.9, 0, -14)) },
  { from: 14.9, coil: 2, end: 18.6, mate: true, to: () => add(mateAt(0, 18.6), unit(sub([0, 0, 0], mateAt(0, 18.6))), 15) },
];
const A = 1.24, RODS = [-2, -1, 0, 1, 2].map((i) => on(A + i * 0.17, 345, 34 + (i % 2) * 9));
/** Arcs across the lane inside: when, where round, from what height to what. */
const ARCS = [[37.9, 1.74, 30, 4], [39.0, 1.32, 8, 50], [40.2, 0.92, 44, 8]];
/** Your shots: from, to, and at what. */
const FIRE = [[1.4, 3, () => [20, 16, -170]], [16.1, 16.9, () => KNOTS[0].to()], [17.1, 17.9, () => KNOTS[1].to()], [20.4, 21.2, () => RODS[2]], [23.4, 24.7, (f) => f.stump(6 * bastion(24))], [25, 26, (f) => f.stump(6 * bastion(24) + 1)], [37, 41, () => [0, 26, 0]], [44.2, 46, () => [0, 30, 0]], [47.4, 48.6, () => [0, 20, 0]]];

/** A wire from `a` to `b`: taut, or `slack` (0 to 1) in loose turns, for nothing pulls it down. */
const wireWay = (a, b, slack, t, seed) => { const l = far(sub(b, a)); return Array.from({ length: 150 }, (_, i) => { const u = i / 149, k = Math.sin(Math.PI * u) * l * (0.003 + 0.03 * slack), w = 1 + 0.5 * slack, x = 0.5 * slack; return add(mix(a, b, u), [(Math.sin(u * 9 * w + t * 2 + seed) + x * Math.sin(u * 31 + t)) * k, (Math.sin(u * 15 * w - t * 1.6 + seed * 2) + x * Math.sin(u * 23 - t * 2)) * k, (Math.cos(u * 6 * w + t * 1.3) + x * Math.sin(u * 27)) * k]); }); };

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
    const past = add(add(IN(s.from + 1.1), unit(sub(IN(s.from + 1.1), IN(s.from + 1))), 15), [0, 1, 0]), d = unit(sub(past, base)), out = 34 + (far(sub(past, base)) - 37) * Math.min(1, age / 1.15), home = ease(1.9, 4, age), p = mix(add(base, d, out + 4 * Math.max(0, age - 1.15)), m, home), slack = ease(1.1, 1.9, age) * (1 - 0.6 * home);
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
function strike(f, path, age, seed, wide = 0.4, near = 1) {
  const k = Math.floor(age * 24 + 1e-6), l = k >= 0 ? FLICKER[k] : 0;
  if (!l) return;
  f.along(path.filter((_, i) => i % 9 === 0 || i === path.length - 1), { seed, rough: 0.14, fine: 1.5, forks: k < 2 ? 12 : 5, wide: wide * (0.5 + 0.5 * l), light: 1.1 * l, reach: 0.26 });
  f.glow(path[0], 20 * near, 0.6 * l); f.glow(path.at(-1), 7, 0.7 * l);
  f.lamp(path[0], 460 * near ** 2 * l, 240); f.lamp(add(path.at(-1), [0, 6, 0]), 60 * l, 120);
}

/** Sets everything for `t`, frame `n`, and says where the camera is. */
export function film(f, t, n) {
  const you = IN(t), out = t > PULSE, inside = ease(33, 35, t) * (1 - ease(PULSE - 0.05, PULSE + 0.9, t)), beat = Math.floor(n / 3), slow = Math.floor(n / 5);
  const home = unit(sub([0, 12, 0], you)), going = (a, b) => unit(sub(IN(Math.min(PULSE - 0.02, t + b)), IN(Math.min(PULSE - 0.1, t + a))));
  // The way you look: at the fort as you go round it, down the lane when you are in, and back at it once you are thrown out.
  const along = out ? going(-0.4, 0) : going(-0.2, 1.1), look = unit(add(add([0, 0, 0], along, lerp(0.2, 1, inside)), home, lerp(1, 0.16, inside) + 2 * ease(PULSE + 0.1, PULSE + 1.1, t)));
  const bend = out ? 0 : (() => { const a = going(-0.4, 0), b = going(0, 0.4); return a[2] * b[0] - a[0] * b[2]; })(), tumble = out ? 1 - ease(PULSE, STEADY, t) : 0;
  const hitJolt = SPEARS.reduce((s, p) => s + (p.hit && !p.ship && t > p.hit && t < p.hit + 0.6 ? Math.sin((t - p.hit) * 26) * (1 - (t - p.hit) / 0.6) * 0.28 : 0), 0);
  const roll = Math.max(-0.7, Math.min(0.7, bend * lerp(4, 2, inside))) + hitJolt + tumble * Math.sin((t - PULSE) * 5) * 1.6;
  f.calm();
  f.fly([[you, add(you, unit(add(add(look, along, 0.35), [0.3, 1, 0.4], 0.6 * tumble)), 100), roll], ...[0, 1].map((i) => { const p = mateAt(i, t), q = mateAt(i, t + 0.4); return [p, add(p, unit(add(unit(sub(q, p)), unit(sub([0, 0, 0], p)), 0.5)), 100), i ? 0.2 : 0.3]; })], 1);

  // The fort: its charge climbs to each thing it throws and falls with it.
  const broken = ease(BREAK - 0.2, 50.6, t), third = bastion(24), climb = [[9.5, BOLT.at], [SPIN, SURGE], [37, PULSE]].reduce((s, [a, b]) => Math.max(s, t < b ? ease(a, b, t) : 0.3 * (1 - ease(b, b + 1, t))), 0.35), all = t > STEADY ? 0.9 : climb, thin = 0.28 * ease(OFF[0], OFF[0] + 0.8, t) + 0.27 * ease(OFF[1], OFF[1] + 0.8, t), pulse = t < PULSE + 0.05 ? ease(40.4, PULSE, t) : 0;
  const lost = OFF.flatMap((at, i) => (t > at ? [[6 * third + i, Math.min(3, (t - at) * 0.75)]] : []));
  const hurt = t < BREAK - 0.4 ? [] : [[0, [40, 10, -190], 34], [0, [-60, 10, -170], 26], [1, [30, 0, -190], 40], [2, [0, 10, -200], 40], [3, [10, 30, -40], 26], [3, [-20, -20, -50], 22]].map(([i, p, r]) => [i, p, r * ease(BREAK - 0.4, BREAK + 0.8, t)]);
  const guns = SPEARS.flatMap((s) => { const u = ease(s.from - 1.7, s.from - 0.7, t); return u && t < s.from + 5 ? [[s.gun, mix(add(gunAt(s.gun, t), on(TURN(t) + GUNS[s.gun].third * THIRD, 200)), s.ship ? mateAt(0, t) : IN(Math.min(t, s.hit ? 99 : s.from + 1.1)), u), t < s.from || (!s.hit && t > s.from + 4), Math.max(0, paid(s, t))]] : []; });
  f.put({ turn: [TURN(t), 0.3 - 0.12 * t], charge: [all, all, all, Math.max(all, pulse * 1.3)], apart: broken, hurt, time: t, lost, guns });
  f.haze(1 - 0.45 * ease(BURST, 49, t));
  f.crackle(t > STEADY ? 0.8 * (1 - 0.6 * ease(48, 49.6, t)) : 0.18 + 0.42 * all, slow, t > BREAK ? 0.55 : 0.75);

  // Your shots; from outside they ripple the bubble as they go through.
  const hits = [];
  for (let k = Math.max(0, Math.floor((t - 1.5) * 8)); k <= t * 8; k++) {
    const t0 = k / 8, age = t - t0, at = FIRE.find(([a, b]) => t0 >= a && t0 <= b);
    if (age < 0 || !at) continue;
    const from = IN(t0), to = at[2](f), d = unit(sub(to, from)), stop = far(sub(to, from)), gone = age * 420, b = from.reduce((s, v, i) => s + v * d[i], 0), q = b * b - far(from) ** 2 + 262 * 262, skin = far(from) > 262 && q > 0 ? -b - Math.sqrt(q) : 1e9;
    if (gone < stop) for (const s of [1.6, -1.6]) f.bolt(add(add(from, d, gone), [s, -1, 0]), add(add(from, d, gone + 15), [s, -1, 0]), 0.22);
    if (t0 < BURST && skin < stop && gone > skin && k % 3 === 0) hits.push([add(from, d, skin), Math.min(1, (age - skin / 420) / 0.8)]);
  }
  const open = ease(BURST, BURST + 1.1, t), over = (i) => { const p = f.stump(6 * third + i); return p.map((v) => (v * 262) / far(p)); };
  if (open < 1) f.bubble({ time: t, share: lerp(0.85, 0.42, inside), burst: open, thin, hits: hits.slice(-6), patch: t > OFF[0] ? [over(0), 125 * ease(OFF[0], OFF[0] + 1, t)] : null });

  SPEARS.forEach((s, i) => spear(f, s, i, t, beat));

  // The bolt: a tall coil sprays a jet of gas after you, holds it still, and strikes down it.
  if (t > BOLT.from && t < BOLT.at + 0.65) {
    const from = f.head(f.nearest(mark(BOLT.at))), end = mark(t), path = f.way(from, end, { seed: 4, t: Math.min(t, BOLT.still), grown: ease(BOLT.from, BOLT.from + 0.8, t) }), u = ease(BOLT.from, BOLT.at, t);
    f.gas(path, { wide: 5, light: (t < BOLT.at ? 0.55 + 0.45 * u : 0.8 * (1 - (t - BOLT.at) / 0.65)) });
    if (t < BOLT.at) { f.glow(from, 14 + 12 * u, 0.4 + 0.5 * u); f.lamp(from, 170 * u, 140); }
    strike(f, path, t - BOLT.at, 31);
  }

  // Ball lightning: let go by the coils, adrift after you; two shot, the last bursts by your squadmates.
  KNOTS.forEach((k, i) => {
    if (t < k.from || t > k.end + 0.6) return;
    const from = f.head(6 * bastion(14) + k.coil), to = k.to(), at = (s) => mix(from, to, 1 - (1 - Math.min(1, Math.max(0, s - k.from) / (k.end - k.from))) ** 1.35), p = at(t), u = (t - k.end) / 0.6;
    if (u < 0) { f.knot(p, 6 * ease(k.from, k.from + 0.7, t), slow + i * 9, { trail: t < k.from + 0.5 ? [] : [1, 2, 3, 4, 5, 6].map((n) => at(t - n * 0.09)) }); return; }
    f.puff(p, 10 + 18 * u, 0.5 * (1 - u), i);
    const l = FLICKER[Math.floor(u * 15)] ?? 0;
    if (k.mate) { for (const m of [1, 2]) f.strike(p, f.onShip(m, [0, 0.4, 0]), { seed: beat + m, wide: 0.12, light: 0.9 * l, fine: 0.7, rough: 0.2, forks: 5 }); if (u < 0.8) f.shock(1, beat, 0.8 * l); }
    for (let n = 0; n < 5; n++) f.strike(p, add(p, unit([Math.sin(n * 2.4 + i), Math.cos(n * 1.7), Math.sin(n * 3.9)]), 13 + 9 * u), { seed: beat * 3 + n, wide: 0.09, light: 0.7 * l, fine: 0.7, rough: 0.24, forks: 3 });
    f.glow(p, 9, 0.6 * l);
  });

  // The wall: rods out of the ring, stood in your way, lit; the middle one shot down, the rest let go soon after.
  if (t > WALL && t < 25.3) {
    const sent = ease(WALL, WALL + 1.4, t), down = t < SHOT ? 0 : 1 - Math.exp(-(t - SHOT) * 1.6);
    const heads = f.rods(RODS.map((p, i) => { const s = mix([0, 0, 0], p, 0.62); return [...mix(s, p, sent).map((v, k) => (k === 1 ? v - (i === 2 ? 50 * down : 0) - 190 * ease(23.4, 25.3, t) : v)), i * 0.4 + (1 - sent) * 5, i === 2 ? down * 1.5 : 0]; }), ease(19.5, 20, t));
    const lit = ease(19.7, 20.3, t) * (1 - ease(23, 23.6, t));
    if (lit) for (let i = 0; i < 4; i++) if (t < SHOT || (i !== 1 && i !== 2)) { f.fence(heads[i], heads[i + 1], i, slow, 0.52 * lit); f.lamp(RODS[i], 22 * lit, 120); }
    if (t > SHOT && t < SHOT + 0.8) { const u = (t - SHOT) / 0.8; f.glow(add(RODS[2], [0, -50 * down, 0]), 14 + 20 * u, 1.2 * (1 - u), { kind: 2.2 + u * 0.3 }); }
  }

  // Coils shot through: they spit, snap, and go over dark.
  OFF.forEach((at, i) => {
    const p = f.stump(6 * third + i), age = t - at;
    if (age > -0.7 && age < 3.2 && t < BREAK) { const l = (age < 0 ? 0.45 * (1 + age / 0.7) : Math.max(0, 1 - age / 3.2)) * (0.6 + 0.4 * Math.sin(slow * 2.3 + i)); for (let k = 0; k < 4; k++) f.strike(p, add(p, unit([Math.sin(slow * 1.7 + k * 1.9), Math.cos(slow + k * 2.3), Math.sin(slow * 0.9 + k * 3.1)]), 16 + 14 * ((k * 0.37 + slow * 0.21) % 1)), { seed: slow * 7 + k, wide: 0.15, light: 0.9 * l, fine: 0.9, rough: 0.24, forks: 4, reach: 0.5 }); f.glow(p, 14, 0.5 * l); f.lamp(p, 150 * l, 120); }
    if (age > 0 && age < 1) f.glow(p, 10 + 18 * age ** 0.5, 1.3 * (1 - age), { kind: 2.2 + age * 0.3 });
  });

  // The surge: gas gathers glowing on the spinning rim, and is thrown off it.
  if (t > SPIN && t < SURGE + 3.2) f.surge(t - SURGE, { heap: ease(SPIN + 0.4, SURGE, t), spun: TURN(Math.min(t, SURGE)), seed: 3, beat: slow });

  // Inside: arcs across the lane, each down a jet laid for it.
  for (const [at, a, y0, y1] of ARCS) {
    if (t < at - 0.8 || t > at + 0.65) continue;
    const u = ease(at - 0.8, at, t), path = f.way(on(a, 74, y0), on(a + 0.06, 155, y1), { seed: at, t: at, grown: ease(at - 0.8, at - 0.35, t) });
    f.gas(path, { wide: 2.6, light: t < at ? 0.25 + 0.35 * u : 0.4 * (1 - (t - at) / 0.65) });
    if (t < at) { f.glow(path[0], 8 * u, 0.6 * u); f.glow(path.at(-1), 5 * u, 0.4 * u); }
    strike(f, path, t - at, at, 0.3, 0.35);
  }
  // The pulse: the keep lights, and a shell of it runs out and takes you with it.
  if (pulse) f.glow([0, 0, 0], 60 + 50 * pulse, 0.45 * pulse);
  if (t > PULSE && t < PULSE + 1.7) { const u = (t - PULSE) / 1.7; f.bubble({ time: t * 6, tone: 0xb8c8ea, share: 1.5 * (1 - u), r: 0.28 + 0.72 * u ** 0.7 }); f.lamp([0, 60, 0], 500 * (1 - u), 300); for (let i = 0; i < 7; i++) { const r = 73 + 190 * u ** 0.7, a = i * 0.9 + slow; f.strike(on(a, r, 20 * Math.sin(i * 2)), on(a + 0.25, r, 20 * Math.cos(i * 3)), { seed: slow * 9 + i, wide: 0.2, light: 0.6 * (1 - u), forks: 4 }); } }

  // The end: every coil lets go at once, burning places open, armour drifts off.
  if (t > BURST) {
    const wild = ease(BURST, BURST + 0.6, t) * (1 - 0.8 * ease(48, 49.6, t));
    for (let i = 0; i < 6; i++) { const a = (slow * 7 + i * 11) % 31, b = (slow * 5 + i * 13 + 4) % 31; if (a !== b) f.strike(f.head(a), f.head(b), { seed: slow * 13 + i, wide: 0.26, light: 0.7 * wild, forks: 6, rough: 0.23, fine: 2.4 }); }
    for (let i = 0; i < 4; i++) { const h = f.head((slow * 3 + i * 6) % 18); f.strike(h, h.map((v, m) => v * 1.45 + [30, -20, 25][(m + i) % 3]), { seed: slow * 17 + i, wide: 0.22, light: 0.6 * wild, forks: 8, rough: 0.22, fine: 2.4, reach: 0.55 }); }
    f.lamp(on(0.9, 200, 90), 300 * wild, 300);
    [[-0.3, 0.7, 196, 20], [0.3, 1.6, 180, -10], [0.7, 0.9, 40, 34], [1.2, 0.1, 190, -6], [1.7, 1.1, 190, 10], [2.2, 0, 0, 60]].forEach(([s, a, r, y], i) => { const u = (t - BREAK - s) / 1.6; if (u > 0 && u < 1) f.glow(on(a, r, y), 18 + 55 * u ** 0.5, 1.2 * (1 - u) ** 1.4, { kind: 2 + i * 0.13 + u * 0.12 }); });
    if (t > BREAK - 0.2) f.scraps(70, 0.5 * ease(BREAK - 0.2, 50.6, t) + 0.05, t);
  }

  // Close by the first gun as it lays itself, fires, and its drum runs.
  if (t > CLOSE[0] && t < CLOSE[1]) {
    const s = SPEARS[0], b = gunAt(s.gun, t), d = unit(sub(IN(s.from + 1.1), b)), side = [d[2], 0, -d[0]];
    return { eye: add(add(add(b, d, 30), side, 50), [0, 24, 0]), look: add(b, d, 20), fov: 52, w: 1280, h: 720, fill: 0.4 };
  }
  // The camera: behind you, farther back and wider when you are in.
  const near = 17.5 - 1.5 * inside + 2 * ease(PULSE, STEADY, t);
  return { eye: add(add(you, look, -near), [0, 0.3 * near, 0]), look: add(add(you, look, 60), [0, 4, 0]), fov: lerp(60, 74, inside), w: 1280, h: 720, fill: 0.4 + 0.9 * inside };
}
