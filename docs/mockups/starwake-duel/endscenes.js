// The duel's last place, past the end of the road, each attack a scene (as scenes.js: what stands where at second `t`; you
// fly toward -z). Its trail is gold and stays; what it hangs about you is red; its star map is white until the fire runs.
import { chase, flown, pilot, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { COLD, add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { heading, lit, on } from '../starwake-boss/scenes.js';
import { GOLD, ROAD, STOLEN } from './models.js';
import { GUNS, SUN, WHITE, fire, ghost, poseOf, range, starwake, up01 } from './scenes.js';

export const EMBER = 0xff3c14;
const STAR = 0xcfe0ff, MINE = 0xb8ffb0, WINGS = [[-1.6, 0, -4], [1.6, 0, -4]];
export const dark = (things) => things.push({ model: 'dark', at: [0, 0, -60], state: { on: true } });
/** Turned from `at` to face `to`, its nose dipped by `dip` so that its back is seen. */
export const toward = (at, to, dip = 0, roll = 0) => { const h = heading(sub(to, at), roll); return { at, ...h, pitch: h.pitch - dip }; };
/** One of its two bands along `points` ([x, y, z, light]), `wide` across; `wake`: it is its trail (a whole fight draws that itself, ../starwake-fight). */
export const band = (fx, points, wide, k, wake = false) => put(fx, 'curtain', { hex: GOLD, k, wake, rows: points.map(([x, y, z, l = 1]) => [[-1, 0], [-0.45, 0.75], [0, 0.4], [0.45, 0.75], [1, 0]].map(([e, m]) => [x + e * wide * 0.7, y + e * wide * 0.7, z, l * m])) });
/** The trail it has laid since second `from`: it does not fade. */
export function trail(fx, pose, t, from, { k = 0.9, n = 90 } = {}) { if (t - from < 0.05) return; for (const s of [-1, 1]) band(fx, range(n, (i) => { const age = ((i / (n - 1)) ** 1.3) * (t - from); return [...on(pose(t - age), [s * 7.6, 0.2, 2]), 0.6 + 0.6 * Math.exp(-age * 3)]; }), 1.1, k, true); }
/** What it laid before you looked: a broad curve of it, still burning. */
const LONG = way([[-430, 40, -120], [-260, 170, -400], [60, 120, -640], [330, 190, -470], [300, 300, -200]].map((at, i) => [i, at]));
export const old = (fx) => { for (const s of [-1, 1]) band(fx, range(60, (j) => add(LONG((j / 59) * 4), [0, s * 9, s * 5])), 4.5, 0.5, true); };
/** Its plates' seams alight as they lift, `warn` of the way from its spine to its wingtips. */
export const seams = (fx, o, warn, k = 1) => { for (let i = 0; i < 9; i++) { const s = i - 4, a = Math.abs(s), g = up01(warn, a * 0.2, 0.2), z = 0.4 + a * 0.45; if (g > 0) { put(fx, 'line', [on(o, [s * 1.6, 0.95, z - 2.1 + a * 0.2]), on(o, [s * 1.6, 0.95, z + 2.1 - a * 0.2]), 0.1, SUN, 1.5 * g * k]); put(fx, 'glow', [on(o, [s * 1.6, 1.1, z]), 2, GOLD, 0.45 * g * k]); } } };
/** A slow flight: you at `from`, going `v` a second. */
const drift = (from, v) => (q) => add(from, v, q);

const NOTES = [[-125, 40, -170], [-45, 92, -230], [60, 52, -180], [140, 88, -250], [118, -38, -200], [28, -62, -150], [-62, -70, -210], [-150, -34, -250]];
// What you flew and what you shot at, and the same again in light.
const PAST = way([[-1.2, [-190, -6, -95]], [0, [-86, 0, -66]], [0.9, [-22, 5, -52]], [1.8, [38, 14, -58]], [2.6, [92, 34, -92]], [3.6, [150, 70, -170]]]), PREY = way([[-1.2, [-60, 6, -70]], [0, [22, 12, -62]], [0.9, [78, 16, -66]], [1.8, [128, 34, -100]], [2.6, [160, 60, -160]], [3.6, [190, 100, -260]]]);
const yourFire = (fx, pose, t, hex) => fire(fx, pose, t, { t0: 0.35, n: 13, gap: 0.12, speed: 300, wide: 0.75, long: 13, hex, at: (q) => PREY(q + 0.12), guns: WINGS, reach: 330, flash: 1.6 });
const beside = (t) => ({ eye: add(PAST(t), [-17, 7, 17]), look: lerp(PAST(t), PREY(t), 0.42) });

/** You in light on your old way, its line lit, its shots where yours were. */
function light(things, fx, t, fires = true) {
  const pose = (q) => poseOf(PAST, q, 160), g = up01(t, -0.1, 0.4); if (!fires) { ghost(things, fx, pose(t), 'you of light', 1.9, STOLEN); return; }
  ghost(things, fx, pose(t), 'you of light', 1.9 * g, STOLEN); put(fx, 'glow', [pose(t).at, 11, STOLEN, 0.16 * g]);
  put(fx, 'curtain', { hex: STOLEN, k: 0.28, rows: range(60, (i) => { const p = PAST(-1.1 + (i / 59) * 4.4); return [-1, 0, 1].map((e) => [p[0], p[1] + e * 0.7, p[2], e ? 0 : 0.8]); }) }); yourFire(fx, pose, t, STOLEN); const o = pose(t); put(fx, 'line', [on(o, [0, 0, -6]), add(o.at, unit(sub(PREY(t + 0.12), o.at)), 260), 0.16, STOLEN, 0.8 * g]);
}

export const END = {
  thrown(t, things, fx) { // the wall goes out lane by lane, the road's mouth comes, and there is nothing beyond it
    const mouth = -1500 + 900 * t, out = 1.62; dark(things);
    if (mouth < 40) { things.push({ model: 'tunnel', at: [0, 0, mouth + ROAD.long - ROAD.behind], state: { travel: 0.8 * t, shine: 0.75, grey: clamp((t - 0.05) / 1.3), mouth: true } }); put(fx, 'curtain', { hex: 0x7fbcff, k: 0.8, rows: [0.93, 0.985, 1].map((r, i) => range(73, (j) => { const a = (j / 72) * TAU, w = ROAD.radius * r * (1 - 0.02 * hash(j % 72, 3)); return [Math.cos(a) * w, Math.sin(a) * w, mouth, i === 1 ? 1 : 0]; })) }); }
    const line = way([[-0.5, [-14, 2, -58]], [0.6, [12, 9, -56]], [1.62, [0, 5, -64]], [2.1, [16, 12, -110]], [2.6, [62, 26, -165]], [3.2, [130, 36, -160]], [4, [170, 40, -90]]]), pose = (q) => (q < 1.5 ? { at: line(q), yaw: 0, pitch: 0, roll: 0.35 * Math.sin(q * 3) } : poseOf(line, q));
    starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6 }); trail(fx, pose, t, out, { k: 1.1 });
    const spin = ease((t - out) / 0.35) * (1 - ease((t - out - 0.35) / 0.9)), you = { model: 'your ship', at: [2 * Math.sin(t), -2, 0], yaw: 0.4 * spin, pitch: -0.25 * spin, roll: 0.15 * Math.sin(t * 2) + 1.1 * spin }; things.push(you); lit(fx, you, COLD, 0.7);
    const shake = 3 * Math.exp(-((t - out) ** 2) * 14); return { eye: [shake * Math.sin(t * 50), 7 + shake * Math.sin(t * 63), 25], look: lerp([0, 3, -160], line(t), 0.3 * ease((t - out) / 0.6)) };
  },
  thrownAside(t, things, fx) { // a ragged hole of the road's light, shutting; both of you come out of it, and only its trail is left
    dark(things); const shut = 1 - ease((t - 0.9) / 0.9), k = Math.max(shut, 0), ring = (a, r) => { const j = 1 + 0.05 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 13) + 0.03 * Math.sin(a * 29 + 2); return [Math.cos(a) * 54 * r * j * k, Math.sin(a) * 54 * r * j * k, 0]; };
    if (k > 0.02) { put(fx, 'curtain', { hex: 0x7fbcff, k: 0.75, rows: [0.7, 0.94, 1, 1.05, 1.2].map((r, i) => range(97, (j) => [...ring((j / 96) * TAU, r), [0, 0.35, 1.4, 0.3, 0][i]])) }, { hex: 0x2a3cff, k: 0.5, rows: [0, 0.6, 1].map((r, i) => range(97, (j) => [...ring((j / 96) * TAU, r), [1, 0.6, 0.35][i]])) }); for (let i = 0; i < 110; i++) { const a = hash(i, 1) * TAU, q = (hash(i, 2) + t * 1.4) % 1; put(fx, 'line', [ring(a, 0.1 + 0.85 * q * q), ring(a, 0.12 + 0.95 * q * q + 0.08 * q), 0.4, 0xbfe6ff, q]); } }
    if (t > 0.9) burst(fx, [0, 0, 0], t - 1.7, 40, 2, 0x9fdcff, 0.6);
    const line = way([[-0.4, [0, 0, -50]], [0.1, [0, 2, 6]], [0.7, [-26, 12, 66]], [1.3, [-46, 30, 62]], [2, [-14, 46, 22]], [2.7, [46, 44, 4]], [3.4, [100, 30, 10]]]), pose = (q) => poseOf(line, q); if (t > 0.05) { starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6 }); trail(fx, pose, t, 0.05, { k: 1.2 }); }
    const path = way([[0.3, [0, 0, -30]], [0.6, [3, -4, 6]], [1.4, [10, -12, 58]], [2.7, [14, -14, 104]]]), u = clamp((t - 0.5) / 1.5); if (t > 0.5) { const o = flown(path, t); o.roll += 5.5 * (1 - (1 - u) ** 2) - 5.5; things.push(o); lit(fx, o, COLD, 0.7); }
    return { eye: [58, 26, 132], look: [-4 + 5 * t, 9 + 3 * t, 30] };
  },
  dashNear(t, things, fx) { // from before it: its plates lift one after another
    dark(things); old(fx); const warn = up01(t, 0.3, 0.95), o = { at: [0, 0.6 * Math.sin(t * 2), 0], yaw: Math.PI, pitch: -0.5, roll: 0.1 * Math.sin(t * 3) };
    starwake(things, fx, o, { gun: 1, boost: warn, breath: warn, burn: 0.3 + 1.2 * warn }); seams(fx, o, warn, 0.45); const u = ease((t - 1.3) / 0.3); return { eye: [mix(-9, -5, t / 1.7), 10, mix(17, 15, t / 1.7) + 2 * u], look: [0, 0, 1] };
  },
  dash(t, things, fx, aside = false) { // then it is through where you were, and its two bands stand there
    dark(things); old(fx); const go = 1.5, z = (q) => -38 - 3 * Math.min(q, go) + 330 * Math.max(0, q - go) ** 1.25, pose = (q) => ({ at: [mix(9, 0, ease(q / go)), 7 - 6 * ease((q - go) / 0.3), z(q)], yaw: Math.PI, pitch: -0.62 * (1 - ease((q - go) / 0.25)), roll: 0.12 * Math.sin(q * 3) }), warn = up01(t, 0.4, 0.95);
    const path = way([[0, [0, -3, 10]], [1.45, [0, -3, 0]], [1.8, [-17, -1, -8]], [2.2, [-34, 12, -20]], [3, [-46, 40, -52]], [4.6, [-30, 70, -140]]]);
    if (t < 3) { starwake(things, fx, pose(t), { gun: 1, boost: warn, breath: warn, burn: 0.4 + 1.2 * warn }); seams(fx, pose(t), warn); } if (t > go) trail(fx, pose, t, go - 0.05, { k: 1.4, n: 50 });
    pilot(things, fx, path, t, t > 1.42 ? 1 : 0.4); if (aside) return { eye: [33, 22, 30], look: [-10, 5, -14] };
    return chase(path, t, { far: 21, up: 7.5, side: 2, to: [0, 0, -120], w: 0.8, shake: 2.5 * Math.exp(-((t - 1.93) ** 2) * 30) });
  },
  /** At a third of its speed: through where you were, and you out of its bands. */
  dashAside(t, things, fx) { return END.dash(1.4 + (t - 1.4) * 0.36, things, fx, true); },
  breath(t, things, fx, aside = false) { // its shots stop about you and hang, points out; its plates lift and they turn on you; then all fly at the one place
    dark(things); old(fx); const lifts = 2.75, out = 3.6, path = way([[0, [0, -2, 2]], [2.6, [0, 0, -16]], [3.4, [1, 1, -22]], [3.75, [22, 12, -44]], [4.2, [62, 38, -80]], [5.4, [140, 90, -150]]]), heart = path(out - 0.12);
    const turn = (q) => -Math.PI / 2 + 0.95 * Math.cos(Math.min(q, 3) * 1.6 + 0.2) * (1 - ease((q - 2) / 1)), line = (q) => [heart[0] + Math.cos(turn(q)) * 78, heart[1] + 14 + 13 * Math.sin(Math.min(q, 3) * 2.6), heart[2] + Math.sin(turn(q)) * 78 - 5 * q], lift = up01(t, lifts, 0.8), face = ease((t - 2.3) / 0.5);
    const free = (q) => poseOf(line, q, 260), pose = (q) => { const a = free(q), f = ease((q - 2.2) / 0.5), b = toward(a.at, heart, 0.45); let d = b.yaw - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); return { at: a.at, yaw: a.yaw + d * f, pitch: mix(a.pitch, b.pitch, f), roll: a.roll * (1 - f) }; };
    starwake(things, fx, pose(t), { gun: 2, breath: lift, boost: lift, burn: 1 - 0.5 * face, kick: t < 2.4 && (t * 7) % 1 < 0.4 ? 1 : 0 }); trail(fx, free, t, 0.02, { k: aside ? 0.35 : 0.55, n: 120 }); seams(fx, pose(t), lift, aside ? 0.7 : 1);
    for (let i = 0; i < 60; i++) {
      const q = -0.3 + i * 0.045, age = t - q; if (age < 0) continue; const from = on(pose(q), GUNS[i % 2]), R = 46 + 30 * hash(i, 9), a = hash(i, 3) * TAU, v = hash(i, 5) * 1.7 - 0.85, s = Math.sqrt(1 - v * v); let dir = [Math.cos(a) * s, v * 0.85, Math.sin(a) * s]; if (dir[2] > 0.1 && Math.abs(dir[0]) < 0.7) dir = [Math.sign(dir[0] || 1) * 0.9, dir[1] * 0.6, 0.15 * dir[2]]; if (dir[2] < -0.4 && Math.hypot(dir[0], dir[1]) < 0.42) dir = [Math.sign(dir[0] || 1) * 0.6, dir[1], dir[2]]; // none in the way out ahead, nor before the eye
      const rest = add(heart, dir, R), stop = 1 - (1 - clamp(age / 0.5)) ** 2.4, go = t - out - 0.015 * hash(i, 1), aim = unit(sub(heart, rest)), far = go > 0 ? 60 * go + 420 * go * go : 0, reach = R + 70 * hash(i, 12) + 10; if (far > reach) continue;
      const p = go > 0 ? add(rest, aim, far) : lerp(from, rest, stop), turned = ease((t - lifts - 0.35 * hash(i, 2)) / 0.35), nose = go > 0 ? aim : unit(lerp(unit(sub(rest, from)), aim, turned)), long = go > 0 ? 15 : mix(18, 6.5, stop); put(fx, 'bolt', [p, nose, 1.05, long, EMBER, 1.35]); if (stop > 0.95) put(fx, 'glow', [p, 2.4 + 0.4 * Math.sin(t * 8 + i), EMBER, 0.4]); if (turned > 0.4 && go < 0) put(fx, 'line', [p, add(p, aim, 13), 0.13, EMBER, 1.1 * turned]);
    }
    burst(fx, heart, t - out - 0.24, 18, 3, EMBER, 0.5); pilot(things, fx, path, t, t > out - 0.3 ? 1.1 : 0.3);
    if (aside) return { eye: add(heart, [-62, 40, 92]), look: add(lerp(heart, path(t), 0.35), [0, 2, 0]) };
    return { ...chase(path, t, { far: 30, up: 9, to: add(heart, [0, 10, -90]), w: t < out ? 0.9 : 0.5 }), fov: 66 };
  },
  /** At half its speed once it breathes out. */
  breathAside(t, things, fx) { return END.breath(t < 3.5 ? t : 3.5 + (t - 3.5) * 0.5, things, fx, true); },
  stars(t, things, fx, beyond = false) { // white points where it has been; thin lines from each to the next; then fire runs along them, one after another
    dark(things); old(fx); const laid = 1.75, first = 2.5, step = 0.27, line = way([[-0.4, [-260, 60, -120]], ...NOTES.map((p, i) => [0.1 + i * 0.22, p]), [2.3, [-250, 70, -330]], [3.4, [-60, 170, -420]], [5, [260, 130, -420]]]), pose = (q) => poseOf(line, q, 900);
    const path = way([[0, [0, 4, 40]], [2, [4, 6, -40]], [3, [6, 8, -82]], [3.6, [8, 10, -140]], [4.2, [10, 11, -222]], [4.8, [13, 13, -305]], [5.4, [16, 15, -388]], [6, [18, 17, -470]]]);
    starwake(things, fx, pose(t), { gun: 4, boost: 1, breath: 1 }); trail(fx, pose, t, -0.4, { k: 0.22, n: 140 });
    const loop = [...NOTES, NOTES[0]], when = (i) => first + i * step; NOTES.forEach((p, i) => { const age = t - 0.1 - i * 0.22; if (age < 0) return; const f = Math.exp(-age * 5), size = 11 + 12 * f; put(fx, 'glow', [p, 9 + 18 * f, STAR, 1.1], [p, 3.6, WHITE, 1.9]); for (const d of [[1, 0, 0], [0, 1, 0]]) put(fx, 'line', [add(p, d, -size), add(p, d, size), 0.32, STAR, 1.4]); });
    for (let i = 0; i < loop.length - 1; i++) { const a = loop[i], b = loop[i + 1], drawn = up01(t, laid + i * 0.05, 0.25), u = up01(t, when(i), step), long = Math.hypot(...sub(b, a)), n = Math.round(long / 9);
      if (u < 1) for (let j = 0; j < n; j++) if ((j + 0.55) / n <= drawn && (j + 0.2) / n >= u) put(fx, 'line', [lerp(a, b, j / n), lerp(a, b, (j + 0.55) / n), 0.3, STAR, 1.3]); // (dashed until it burns)
      if (u > 0) { put(fx, 'beam', [a, lerp(a, b, u), 1.5, 0xff8a30, 1.35 + 0.8 * Math.exp(-Math.max(0, t - when(i + 1)) * 5)]); if (u < 1) put(fx, 'glow', [lerp(a, b, u), 24, 0xffb060, 1.7]); else put(fx, 'glow', [b, 14, 0xff9a40, 1]); } }
    pilot(things, fx, path, t, 0.6); if (beyond) { put(fx, 'glow', [path(t), 5, COLD, 0.5]); return { eye: [36, 30, -436], look: lerp([4, 8, -190], path(t), 0.3) }; }
    return chase(path, t, { far: 34, up: 8, to: [4, 14, -260], w: 0.85 });
  },
  starsBeyond(t, things, fx) { return END.stars(t, things, fx, true); },
  youFirst(t, things, fx) { // you go by, firing at it
    dark(things); old(fx); const prey = (q) => poseOf(PREY, q), you = (q) => poseOf(PAST, q, 160);
    starwake(things, fx, prey(t), { gun: 4, tornL: 6, tornR: 6 }); trail(fx, prey, t, -1.2, { k: 0.6 }); pilot(things, fx, PAST, t, 0.6); yourFire(fx, you, t, MINE); return beside(t);
  },
  youAgain(t, things, fx) { // a ship of light slides off you, runs back down your way, and flies it again, with the same shots
    dark(things); old(fx); const off = 0.35, back = 1.15, g = t < off ? 1.8 : t < back ? mix(1.8, 0.1, ease((t - off) / (back - off))) : t - back + 0.1, prey = (q) => poseOf(PREY, q);
    starwake(things, fx, prey(1.8 + t), { gun: 4, tornL: 6, tornR: 6 }); trail(fx, prey, 1.8 + t, -1.2, { k: 0.35 }); pilot(things, fx, PAST, 1.8 + 0.8 * t, 0.6);
    if (t > 0.1) light(things, fx, g, t > back); return beside(g);
  },
  youSeat(t, things, fx) { // it flies on ahead of you, across the line of your own fire; you go up instead
    dark(things); old(fx); light(things, fx, t - 0.5); const line = way([[-1, [-10, 0, -10]], [0, [6, 2, -34]], [1, [10, 6, -78]], [1.8, [20, 8, -130]], [2.6, [60, 14, -170]], [3.6, [130, 24, -190]]]), pose = (q) => poseOf(line, q); starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6 }); trail(fx, pose, t, -1, { k: 0.5 });
    const path = way([[0, [0, -4, 0]], [1, [2, -3, -12]], [1.5, [2, 0, -18]], [2, [0, 18, -26]], [2.6, [-4, 46, -42]], [3.6, [-10, 80, -100]]]); pilot(things, fx, path, t, t > 1.3 ? 1.1 : 0.5); const p = path(t); return { eye: [p[0] * 0.5, 6 + 0.35 * p[1], 26 + 0.7 * p[2]], look: [4, 4 + 0.45 * p[1], -70] };
  },
  passNear(t, things, fx) { // every plate open, for good
    dark(things); old(fx); const o = { at: [0, 0.4 * Math.sin(t * 2), 0], yaw: Math.PI + 0.15, pitch: -0.3, roll: 0.06 * Math.sin(t * 3) }, g = up01(t, 0.7, 0.9); starwake(things, fx, o, { gun: 1, tornL: 6, tornR: 6, boost: 1, breath: 1, burn: 0.5 + 1.3 * g }); seams(fx, o, 1, 0.2 + 0.35 * g);
    return { eye: [mix(9, 5, t / 1.9), 7, mix(20, 15, t / 1.9)], look: [0, 0.5, 0] };
  },
  pass(t, things, fx) { // head on, three times, a shorter sign and a faster ship each time; each leaves its bands standing
    dark(things); old(fx); const goes = [[0.95, 0.95, 0.42, 2], [2.45, 0.75, 0.33, -14], [3.75, 0.55, 0.26, 10]], path = way([[0, [0, 0, 30]], [0.95, [0, 0, 12]], [1.25, [20, 2, 4]], [1.7, [32, 6, -8]], [2.3, [22, 6, -24]], [2.5, [18, 5, -30]], [2.75, [-4, 0, -38]], [3.2, [-16, -2, -50]], [3.7, [-12, -4, -62]], [3.95, [-6, 18, -70]], [4.4, [0, 34, -88]], [5.4, [6, 40, -130]]]);
    let shake = 0; goes.forEach(([go, sign, long, x], i) => { const you = path(go - 0.05), far = 74, at = (q) => { const u = (q - go) / long; return add([you[0] + x * clamp(1 - u), you[1] + 6 * clamp(1 - u * 1.3), you[2]], [0, 0, -1], u < 0 ? far - 4 * (go - q) : far * (1 - u)); }, pose = (q) => ({ at: at(q), yaw: Math.PI, pitch: -0.45 * clamp(1 - (q - go) / (long * 0.5)), roll: 0.12 * Math.sin(q * 3 + i) }), age = t - go; if (age < -sign) return;
      if (age > 0) trail(fx, pose, Math.min(t, go + long * 2.6), go, { k: 1.25, n: 40 }); shake += Math.exp(-((age - long) ** 2) * 90) * (1.6 + i); if (age > long * 2.6) return;
      const g = up01(age, -sign, sign * 0.85); starwake(things, fx, pose(t), { gun: 1, tornL: 6, tornR: 6, boost: 1, breath: 1, burn: 0.5 + 1.4 * g }); seams(fx, pose(t), 1, 0.4 + 0.8 * g); put(fx, 'glow', [on(pose(t), [0, 0, 6]), 9 + 8 * g, SUN, 0.8 * g]); });
    pilot(things, fx, path, t, 0.8); return chase(path, t, { far: 24, up: 8, to: [path(t)[0] * 0.5, 0, -700], w: 1, shake });
  },
  passLast(t, things, fx) { // the third goes by; its fires stutter and are out; it coasts, open and dark, and stops not far from you
    dark(things); const z = (q) => (q < 0.5 ? -120 + 300 * q : 30 + 46 * (1 - Math.exp(-(q - 0.5) * 2.2)) + 2 * (q - 0.5)), pose = (q) => ({ at: [0, 1 + 1.5 * ease((q - 0.6) / 3), z(q)], yaw: Math.PI + 0.55 * ease((q - 0.7) / 3.4), pitch: 0.05 * ease((q - 0.8) / 2), roll: 0.4 * ease((q - 0.8) / 3.2) });
    const alive = clamp(1 - (t - 0.55) / 1.25), burn = t < 0.55 ? 0.8 : alive * (Math.sin(t * 37) + Math.sin(t * 23) > -0.5 * alive ? 0.9 : 0.1), left = clamp(1.15 - (t - 0.6) / 1.9); for (const s of [-1, 1]) if (t > 0.1) band(fx, range(70, (i) => { const q = mix(0.05, Math.min(t, 2), i / 69); return [...on(pose(q), [s * 7.6, 0.2, 2]), clamp((1.5 - q) / 1)]; }), 0.8, 0.9);
    starwake(things, fx, pose(t), { gun: 1, tornL: 6, tornR: 6, breath: 1, boost: 1, burn, speed: 0.1 }); seams(fx, pose(t), 1, 0.08 + 0.2 * left);
    const path = way([[0, [-3, -2, -20]], [0.35, [-13, 0, -19]], [0.8, [-23, 1, -12]], [1.8, [-25, -1, 14]], [3, [-15, -2, 54]], [4.4, [-11, -2.5, 65]]]), you = { model: 'your ship', at: path(t), yaw: -Math.PI * ease((t - 0.5) / 1.1), pitch: 0, roll: 0.9 * Math.sin(Math.PI * clamp((t - 0.4) / 1.3)) - 0.7 * ease(t / 0.3) * (1 - ease((t - 0.4) / 0.5)) }; things.push(you); lit(fx, you, COLD, mix(1, 0.55, ease(t / 2.5)));
    const u = ease((t - 0.6) / 2.6); return { eye: lerp([-26, 9, 62], [-25, 7, 49], u), look: lerp([-6, 0, -30], [-2, 1, 78], ease((t - 0.35) / 1.1)) };
  },
};
