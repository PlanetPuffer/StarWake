// The film of the fight, from behind your ship: what is where at `t` seconds, thrown with the stage's own tools. Your
// way in, a bolt dodged, a bolt on your squadmates, the rods, the bubble and the gate, a lap inside, the pulse, the end.
import { lerp } from './parts.js';

const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const on = (a, r, y = 0) => [-Math.sin(a) * r, y, -Math.cos(a) * r];
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => a.map((v, i) => v - b[i]);
const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
/** A way through `keys` ([t, place]), smooth in time. */
const way = (keys) => (t) => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1], d = t1 - t0, u = (t - t0) / d, p = keys[i - 1] ?? [t0 - d, sub(add(a, a), b)], q = keys[i + 2] ?? [t1 + d, sub(add(b, b), a)];
  return a.map((v, n) => { const m0 = ((b[n] - p[1][n]) / (t1 - p[0])) * d, m1 = ((q[1][n] - v) / (q[0] - t0)) * d, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * b[n] + (u3 - u2) * m1; });
};

const DOOR = 0.4, PULSE = 15.3, STEADY = 16.6;
const IN = way([[0, [80, 78, -690]], [1.4, [62, 72, -600]], [2.8, [40, 66, -512]], [3.5, [16, 56, -472]], [4.4, [-38, 38, -446]], [5.6, [-108, 26, -432]], [6.7, [-154, 20, -388]], [7.7, on(DOOR, 368, 17)], [8.8, on(DOOR, 298, 13)], [9.8, on(DOOR, 232, 9)], [10.8, on(DOOR, 170, 4)], [11.6, on(DOOR + 0.16, 124, 8)], [12.6, on(0.98, 110, 20)], [13.6, on(1.4, 110, 32)], [14.6, on(1.9, 110, 22)], [15.3, on(2.22, 114, 16)], [15.8, on(2.32, 150, 50)], [16.7, on(2.3, 250, 100)], [18.2, on(2.2, 372, 108)], [20, on(2.14, 366, 92)], [22, on(2.08, 316, 78)]]);
const MATE = way([[0, [22, 88, -640]], [3, [-62, 74, -490]], [5, [-138, 62, -410]], [6.3, [-196, 54, -352]], [8, [-262, 82, -250]], [10, [-318, 90, -90]], [13, [-250, 100, 200]], [16, [-330, 120, 250]], [19, [-400, 110, 60]], [22, [-330, 90, 20]]]);
const RODS = [-2, -1, 0, 1, 2].map((i) => on(DOOR + i * 0.165, 322, 14 + (i % 2) * 9));
/** The threads and their bolts: when the thread leaves, when it strikes, whom it is for (it holds still the last half second). */
const BOLTS = [
  { from: 2.3, at: 3.6, coil: 6, mark: (t) => { const s = Math.min(t, 3.1); return add(IN(s), sub(IN(s), IN(s - 0.1)), 5); } },
  { from: 5.0, at: 6.1, mark: (t) => MATE(Math.min(t + 0.4, 6.1)), leap: (t) => add(MATE(t), [17, 6, -7]) },
];
/** How bright a strike is, frame by frame: it hits, dims, strikes again down the same way, and is gone. */
const FLICKER = [1, 0.8, 0.35, 0.95, 0.5, 0.2, 0.55, 0.22, 0.08];
const ARCS = [[11.9, 1.2, 15, 13], [12.7, 1.95, -10, 14], [13.5, 2.05, 16, -6], [14.2, 2.75, 12, 16]];
const SHOT = 7.15, BURST = 17.6, BREAK = 18.3;

/** Sets everything for `t`, frame `n`, and says where the camera is. */
export function film(f, t, n) {
  const you = IN(t), out = t > PULSE, way = (a, b) => unit(sub(IN(t + b), IN(t + a))), home = unit(sub([0, 14, 0], you)), ahead = out ? home : way(0, 0.35), before = out ? home : way(-0.35, 0);
  const bend = before[2] * ahead[0] - before[0] * ahead[2], tumble = out ? 1 - ease(PULSE, STEADY, t) : 0, roll = Math.max(-1, Math.min(1, bend * 3.2)) + tumble * Math.sin((t - PULSE) * 5) * 2;
  const mate = MATE(t), mateWay = unit(sub(MATE(t + 0.3), mate));
  f.calm();
  f.fly([[you, add(you, unit(add(ahead, [0.3, 1, 0.4], 0.7 * tumble)), 100), roll], [mate, add(mate, mateWay, 100), 0.3], [add(mate, [17, 6, -7]), add(add(mate, [17, 6, -7]), mateWay, 100), 0.2]], 1);

  const broken = ease(BREAK, 23.5, t), due = BOLTS.find((b) => t < b.at), climb = t > 11 && t < PULSE ? 0.75 : due ? ease(due.from - 2.2, due.at, t) : 0.7;
  const all = t > STEADY ? 1 : Math.max(0.25, 0.8 * climb), fresh = BOLTS.some((b) => t >= b.at && t < b.at + 0.4) ? 0.25 : all, pulse = ease(14.3, PULSE, t) * (t < PULSE + 0.05 ? 1 : 0);
  const hurt = t < BREAK - 0.4 ? [] : [[0, [40, 10, -190], 34], [0, [-60, 10, -170], 26], [1, [30, 0, -190], 40], [2, [0, 10, -200], 40], [3, [10, 30, -40], 26], [3, [-20, -20, -50], 22]].map(([i, p, r]) => [i, p, r * ease(BREAK - 0.4, BREAK + 0.8, t)]);
  f.put({ turn: [DOOR - Math.PI / 3 + 0.055 * (t - 10.8), 0.3 - 0.12 * t], charge: [fresh, fresh, fresh, Math.max(fresh, pulse * 1.4)], apart: broken, hurt, time: t });
  const beat = Math.floor(n / 3), gleam = [1, 0.75, 0.45][n % 3];
  f.crackle(t > STEADY ? 0.9 * (1 - 0.6 * ease(20, 21.5, t)) : 0.2 + 0.45 * fresh, beat, gleam * (t > BREAK ? 0.6 : 0.8));

  // Your shots, and where they land on the bubble.
  const hits = [], guns = [[0.7, 2.3], [6.7, 7.2], [16.9, 17.8], [18.9, 20.2]];
  for (let k = Math.max(0, Math.floor((t - 1.5) * 8)); k <= t * 8; k++) {
    const t0 = k / 8, age = t - t0;
    if (age < 0 || !guns.some(([a, b]) => t0 >= a && t0 <= b)) continue;
    const from = IN(t0), rod = t0 > 6 && t0 < 8, to = rod ? RODS[2] : t0 > STEADY ? [0, 20, 0] : [20, 20, -170], d = unit(sub(to, from)), stop = rod ? Math.hypot(...sub(to, from)) : t0 > BURST ? 330 : Math.hypot(...from) - 258, gone = age * 420;
    if (gone < stop) for (const s of [1.6, -1.6]) f.bolt(add(add(from, d, gone), [s, -1, 0]), add(add(from, d, gone + 15), [s, -1, 0]), 0.22);
    else if (t0 < BURST && !rod) hits.push([add(from, d, stop), Math.min(1, (age - stop / 420) / 0.8)]);
  }
  const open = ease(BURST, BURST + 1.1, t);
  if (open < 1) f.bubble({ time: t, share: t > 10 && t < 16.4 ? 0.5 : 0.85, burst: open, hits: hits.slice(-6) });

  for (const b of BOLTS) {
    if (t >= b.from && t < b.at) {
      const u = (t - b.from) / (b.at - b.from), end = b.mark(t), from = f.head(b.coil ?? f.nearest(b.mark(b.at)));
      f.feel(from, end, { seed: b.at, t, grown: ease(0, 0.4, u), light: 0.4 + 0.35 * u, wide: 0.08 });
      f.glow(from, 14 + 16 * u, 0.5 + 0.5 * u);
      if (u > 0.4) f.glow(end, 3, 0.45);
      f.lamp(from, 200 * u, 140);
    }
    const k = Math.floor((t - b.at) * 24 + 1e-6), l = k >= 0 ? FLICKER[k] : 0;
    if (!l) continue;
    const end = b.mark(b.at), from = f.head(b.coil ?? f.nearest(end));
    f.strike(from, end, { seed: b.at * 7 + 3, wide: 0.4 * (0.5 + 0.5 * l), light: 1.1 * l, forks: k < 2 ? 11 : 4, rough: 0.13, fine: 1.5 });
    if (b.leap) f.strike(end, b.leap(b.at), { seed: b.at + k, wide: 0.2, light: l, forks: 4, rough: 0.2, fine: 0.8 });
    f.glow(from, 24, 0.7 * l); f.glow(end, 7, 0.8 * l);
    f.lamp(from, 600 * l, 240); f.lamp(add(end, [0, 6, 0]), 90 * l, 120);
  }

  // The rods: out of the ring, stood in your way, lit; the middle one shot down.
  if (t > 5.2 && t < 11.5) {
    const sent = ease(5.2, 6.1, t), down = t < SHOT ? 0 : 1 - Math.exp(-(t - SHOT) * 1.6);
    const heads = f.rods(RODS.map((p, i) => { const s = add([0, 0, 0], p, 0.62); return [lerp(s[0], p[0], sent), lerp(s[1], p[1], sent) - (i === 2 ? 46 * down : 0), lerp(s[2], p[2], sent), i * 0.4 + (1 - sent) * 5, i === 2 ? down * 1.5 : 0]; }), ease(6.0, 6.3, t));
    if (t > 6.2) for (let i = 0; i < 4; i++) if (t < SHOT || (i !== 1 && i !== 2)) { f.fence(heads[i], heads[i + 1], beat * 3 + i, 0.5 * (0.7 + 0.3 * gleam) * ease(6.2, 6.4, t)); f.lamp(RODS[i], 30, 120); }
    if (t > SHOT && t < SHOT + 0.7) f.glow(add(RODS[2], [0, -46 * down, 0]), 16 + 26 * (t - SHOT), 1.4 * (1 - (t - SHOT) / 0.7), { kind: 2.2 + (t - SHOT) * 0.4 });
  }

  // Inside: arcs across the lane, each warned by a glow at both its ends.
  for (const [at, a, y0, y1] of ARCS) {
    const p = on(a, 72, y0), q = on(a + 0.06, 157, y1), k = Math.floor((t - at) * 24 + 1e-6);
    if (t > at - 0.6 && t < at) { const u = (t - at + 0.6) / 0.6; f.glow(p, 10 * u, 0.7 * u); f.glow(q, 10 * u, 0.7 * u); f.feel(p, q, { seed: at, t, light: 0.3 * u, wide: 0.07 }); }
    const l = k >= 0 && k < 16 ? FLICKER[k % 7] * (1 - k / 20) : 0;
    if (l) { f.strike(p, q, { seed: at + Math.floor(k / 7), wide: 0.4, light: l, forks: 8, fine: 1.4 }); f.lamp(p, 90 * l, 130); f.lamp(q, 90 * l, 130); }
  }
  // The pulse: the keep lights, and a shell of it runs out and takes you with it.
  if (t > 14.3 && t < PULSE) f.glow([0, 0, 0], 60 + 50 * pulse, 0.5 * pulse);
  if (t > PULSE && t < PULSE + 1.05) { const u = (t - PULSE) / 1.05; f.bubble({ time: t * 6, tone: 0xb8c8ea, share: 1.7 * (1 - u), r: 0.28 + 0.72 * u ** 0.7 }); f.lamp([0, 60, 0], 700 * (1 - u), 300); for (let i = 0; i < 7; i++) { const r = 73 + 190 * u ** 0.7, a = i * 0.9 + beat; f.strike(on(a, r, 20 * Math.sin(i * 2)), on(a + 0.25, r, 20 * Math.cos(i * 3)), { seed: beat * 9 + i, wide: 0.25, light: 0.7 * (1 - u) * gleam, forks: 4 }); } }

  // The end: every coil lets go at once, burning places open, armour drifts off.
  if (t > BURST) {
    const wild = ease(BURST, BURST + 0.6, t) * (1 - 0.75 * ease(19.8, 21.3, t));
    for (let i = 0; i < 6; i++) { const a = (beat * 7 + i * 11) % 31, b = (beat * 5 + i * 13 + 4) % 31; if (a !== b) f.strike(f.head(a), f.head(b), { seed: beat * 13 + i, wide: 0.3, light: 0.8 * wild * gleam, forks: 6, rough: 0.23, fine: 2.4 }); }
    for (let i = 0; i < 4; i++) { const h = f.head((beat * 3 + i * 6) % 18); f.strike(h, h.map((v, m) => v * 1.45 + [30, -20, 25][(m + i) % 3]), { seed: beat * 17 + i, wide: 0.25, light: 0.7 * wild * gleam, forks: 8, rough: 0.22, fine: 2.4, reach: 0.55 }); }
    f.lamp([0, 90, -80], 380 * wild * gleam, 300); f.lamp([-110, 80, -170], 240 * wild * gleam, 260);
    [[BREAK - 0.3, [-40, 20, -196]], [BREAK + 0.3, [150, -10, 80]], [BREAK + 0.7, [-20, 34, -10]], [BREAK + 1.2, [-170, -6, -70]], [BREAK + 1.7, [80, 10, -180]], [BREAK + 2.2, [0, 60, 0]]].forEach(([s, p], i) => { const u = (t - s) / 1.6; if (u > 0 && u < 1) f.glow(p, 18 + 60 * u ** 0.5, 1.3 * (1 - u) ** 1.4, { kind: 2 + i * 0.13 + u * 0.12 }); });
    if (t > BREAK - 0.2) f.scraps(70, 0.45 * ease(BREAK - 0.2, 24, t) + 0.05, t);
  }

  // The camera: behind you along your way, drawn a little toward the fort; after the pulse, swung round to face it.
  const turn = ease(PULSE - 0.1, PULSE + 0.95, t), along = out ? unit(sub(IN(PULSE), IN(PULSE - 0.4))) : unit(sub(IN(Math.min(PULSE, t + 0.9)), IN(Math.min(PULSE - 0.1, t + 0.1))));
  const near = 23 - 6 * ease(10.2, 11.2, t) + 5 * ease(PULSE, STEADY, t);
  const lead = unit(add(along, home, t > 10.6 ? 0.12 : 0.5)), look = unit(add(lead.map((v) => v * (1 - turn)), home, turn * 1.001)), back = unit(add(along.map((v) => v * (1 - turn)), look));
  return { eye: add(add(you, back, -near), [0, 0.3 * near, 0]), look: add(add(you, look, 60), [0, 4, 0]), fov: 62, w: 1280, h: 720 };
}
