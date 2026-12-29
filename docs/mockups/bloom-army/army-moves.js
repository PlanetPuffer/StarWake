// The second film: how army A moves and shoots at Cairn. Nothing of it is in the game: jointed models (movers.js) posed on Cairn's own ground.
//   npm run round -- docs/mockups/bloom-army/army-moves.js <out> --stills | --film      then moves-sound.mjs beside this
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { BREAKS, IN_FOR, SHAKES, comesUp, goesAlong, goesIn, thrownOut } from './digging.js';
import { FLAK, G, GUN, GUNS, POSTS, SHELL, add, clamp, dust, ease, facing, lands, len, less, mix, muzzle, on, rnd, round, shaken, shock, unit } from './field.js';
import { GROUND, burst, clods, furrow, way } from './ground.js';
import { BOUND, BULWARK, LONGHORN, MOVERS } from './movers.js';

export const MODELS = [...MOVERS, ...GROUND, ...ALL.filter((m) => m.name === GUN || m.name === FLAK)];
const WEST = Math.PI / 2, AMBER = 0xff8a30, HOT = 0xffd8a0, list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), flatList = (n, f) => list(n, f).flat();
/** A beast at `[x, z]` that heads `yaw`: `p` in its own drawing, in the world. */
const from = ([x, z], yaw) => ([px, py, pz]) => add([x, G(x, z), z], [px * Math.cos(yaw) + pz * Math.sin(yaw), py, -px * Math.sin(yaw) + pz * Math.cos(yaw)]);
/** One going `far` on west from `[x, z]`, level with the slope under it. */
const goes = (model, x, z, far, state = {}, reach = 5) => { const X = x - far; return { model, at: on(X, z), yaw: WEST, pitch: Math.atan2(G(X - reach, z) - G(X + reach, z), 2 * reach), state: { far: far + 100 * BOUND * BULWARK.stride * LONGHORN.stride, ...state } }; };
const puff = (t, p, size = 3, way = [2, 3, 0]) => [t, { do: 'billow', at: add(p, [0, 0.6, 0]), way, size, life: 1 }];
/** The dust of a runner's feet: where each pair of them comes down. */
const boundDust = (x, z, back, speed, secs) => flatList(Math.ceil((secs * speed) / BOUND) + 2, (n) => [[0, 2.5], [0.55, -2.4]].flatMap(([at, foot]) => { const t = ((n + at) * BOUND - (back % BOUND)) / speed; return t > 0 && t < secs ? [puff(t, on(x - t * speed + foot - 2, z), 2.0, [5, 2.4, 0])] : []; }));

// 1. Runners from the side. 2. From a ship.
const SPEED = 24, PACK = [[96, 6, 0], [107, -4, 5], [101, 15, 9], [120, 9, 13]], pack = (t) => PACK.map(([x, z, on]) => ({ ...goes('runner', x, z, t * SPEED), state: { far: t * SPEED + on } }));
const bound = {
  seconds: 4.4, words: ['Runners', 'One long, low bound after another.'],
  events: PACK.flatMap(([x, z, on]) => boundDust(x, z, on, SPEED, 4.6)),
  play(t) { const x = 98 - SPEED * t; return { eye: [x - 9 + 3 * t, G(x, 36) + 5.5, 39], look: [x - 3, G(x, 6) + 4.2, 4], fov: 44, near: [[x, 6], 45], things: [...GUNS, ...pack(t)] }; },
};
const HERD = list(9, (i) => [18 + 11 * (i % 3) + 7 * rnd(i), -34 + 9.5 * i, 17 * rnd(i + 5)]), herd = (i, t) => HERD[i][0] - SPEED * t, SHIP = (t) => [92 - 34 * t, 27 - 1.6 * t, 24 - 3 * t], NOSE = unit([-34, -12, -9]), PULSE = { kind: 'pulse', owner: 'player' };
const SHOTS = list(26, (n) => 0.5 + n * 0.11).filter((t) => t % 1.15 < 0.8 && t < 3.4).map((t, n) => { const i = t < 1.7 ? 4 : 2, a = add(SHIP(t), [-2, -0.4, n % 2 ? 1.5 : -1.5]), T = t + 0.12, p = on(herd(i, T), HERD[i][1], 3); return [t, a, add(p, [(rnd(n) - 0.5) * 6, n % 3 ? -2.5 : 0, (rnd(n + 3) - 0.5) * 6])]; }), DOWN = { 4: 1.65, 2: 3.1 };
const above = {
  seconds: 3.6, words: ['Runners from your ship', 'Easy to read, and they keep coming.'],
  events: [...HERD.flatMap(([x, z, on]) => boundDust(x, z, on, SPEED, 3.6)), ...SHOTS.flatMap(([t, a, b]) => dust(lands(t, a, b, 620), b, 0.8)), ...Object.entries(DOWN).flatMap(([i, t]) => [[t, { do: 'explosion', at: on(herd(i, t), HERD[i][1], 3), size: 1.2 }], [t, { do: 'debris', at: on(herd(i, t), HERD[i][1], 3), size: 6 }]])],
  play(t) {
    const me = SHIP(t);
    return { eye: shaken(add(me, [15, 5.2, -4.6]), t, [[1.65, 0.3], [3.1, 0.3]]), look: add(me, [-40, -17, -12]), fov: 56, near: [[me[0] - 45, 0], 80], bolts: SHOTS.flatMap(([t0, a, b]) => round(t, t0, a, b, 620, PULSE)),
      things: [{ model: 'your ship', at: me, ...facing(NOSE), roll: 0.1 * Math.sin(t * 2), state: { burn: 12 } }, ...GUNS, ...HERD.flatMap(([x, z, on], i) => { const d = t - (DOWN[i] ?? 99); if (d > 0.9) return []; const w = goes('runner', x, z, t * SPEED); return [{ ...w, state: { far: Math.min(t, DOWN[i] ?? 99) * SPEED + on, crack: d > 0 ? 5 : 0 }, ...(d > 0 && { at: add(w.at, [0, 13 * d - 16 * d * d, 0]), roll: 5 * d }) }]; })] };
  },
};
// 3. The bulwark's walk: a foot down four times in nine units of ground.
const HEAVY = 6, plants = (x, z, secs, stride = BULWARK.stride, wide = 5.2) => flatList(Math.ceil((secs * HEAVY) / stride) + 1, (n) => [[0, 1.8, -1], [0.25, -4.6, -1], [0.5, 1.8, 1], [0.75, -4.6, 1]].flatMap(([at, ahead, k]) => { const t = ((n + at) * stride) / HEAVY; return t < secs ? [[t, on(x - t * HEAVY + ahead, z + k * wide)]] : []; }));
const TREAD = plants(34, 0, 4.6);
const walk = {
  seconds: 4.4, words: ['The bulwark', 'Slow and heavy, one foot at a time. Its shield hardly moves.'],
  events: [...TREAD, ...plants(58, -26, 4.6)].flatMap(([t, p]) => list(5, (i) => puff(t + 0.02, add(p, [Math.sin(i * 1.26) * 1.6, 0, Math.cos(i * 1.26) * 1.6]), 2.4, [Math.sin(i * 1.26) * 6, 1.6, Math.cos(i * 1.26) * 6]))),
  play(t) { const x = 34 - HEAVY * t; return { eye: shaken([x - 17 - 1.5 * t, G(x, 30) + 6, 33], t, TREAD.map(([at]) => [at, 0.1])), look: [x - 2, G(x, 0) + 6.4, -2], fov: 46, near: [[x, -6], 50], things: [...GUNS, goes('ram', 34, 0, HEAVY * t, {}, 7), goes('ram', 58, -26, HEAVY * t, {}, 7)] }; },
};
// 4. In. 5. Along. 6. Up, inside the wall.
const HOLE = [26, 0], hole = from(HOLE, WEST), spoil = (t0, t1, n, p, back, seed = 0) => list(n, (i) => { const t = mix(t0, t1, i / n); return [t, add(p, [2 * (rnd(i + seed) - 0.5), 1, 5 * (rnd(i + seed + 4) - 0.5)]), [back * (6 + 9 * rnd(i + seed + 7)), 10 + 9 * rnd(i + seed + 2), 12 * (rnd(i + seed + 9) - 0.5)]]; });
const KICKED = [...spoil(1.55, 1.75, 16, hole([0, 0, -2]), 0.6, 1), ...spoil(1.85, 2.3, 14, hole([4, 0, -1]), 1.2, 30), ...spoil(2.5, 2.95, 14, hole([-4, 0, -2]), 1.2, 60), ...spoil(3.0, 3.5, 12, hole([3, 0, -4]), 1.1, 90)];
const goIn = {
  seconds: 4.3, words: ['The digger goes in', 'Drill first, then it hauls itself under by its hands.'],
  events: [[1.5, { do: 'debris', at: hole([0, 1, -3]), size: 6 }], ...flatList(16, (i) => { const t = 1.5 + i * 0.12; return [puff(t, hole([7 * (rnd(i) - 0.5), 0, -4 + 5 * (rnd(i + 3) - 0.5)]), 1.7, [4, 4, 5 * (rnd(i + 6) - 0.5)])]; })],
  play(t) { return { eye: shaken(mix([22, 14, -36], [15, 14, -27], ease(t / 4)), t, [[1.52, 0.7]]), look: mix([32, G(...HOLE) + 5, 0], [27, G(...HOLE) + 1, 0], ease((t - 1.3) / 2)), fov: 46, near: [HOLE, 45], things: [...(t < IN_FOR ? [{ model: 'burrower', at: on(...HOLE), yaw: WEST, state: goesIn(t) }] : []), ...burst([HOLE[0] - 2, HOLE[1]], 6.4, ease((t - 1.5) / 0.35), clamp((t - 1.75) / 1.9)), ...clods(KICKED, t)] }; },
};
const TRAIL = way([58, 4], [-124, -14], 12), RATE = 17, headAt = (t, start = 30) => start + RATE * t;
/** What flies off a furrow's crown as it goes by, from `t0` to `t1`. */
const crumbs = (w, start, t0, t1, every = 0.055) => list(Math.floor((t1 - t0) / every), (i) => { const t = t0 + i * every, s = headAt(t, start), [x, z] = w.to(s), yaw = w.yaw(s), k = i % 2 ? 1 : -1, v = 4 + 5 * rnd(i); return [t, on(x, z, 1.4), [Math.cos(yaw) * k * v, 7 + 6 * rnd(i + 2), -Math.sin(yaw) * k * v]]; });
const CRUMBS = crumbs(TRAIL, 30, -1, 3.8), under = (w, s, t) => { const [x, z] = w.to(s); return { model: 'burrower', at: on(x, z), yaw: w.yaw(s), state: goesAlong(t) }; };
const along = {
  seconds: 3.8, words: ['Along, under the ground', 'The ground heaves up ahead of it and stays where it fell.'],
  events: flatList(38, (i) => { const t = i * 0.1, [x, z] = TRAIL.to(headAt(t)); return [puff(t, on(x, z, 1), 2.4, [2, 3, 3 * (rnd(i) - 0.5)])]; }),
  play(t) { const s = headAt(t), [x, z] = TRAIL.to(s); return { eye: [x + 6 - 2 * t, G(x, z + 30) + 12, z + 31], look: [x + 3 - 2 * t, G(x, z) + 1, z - 1], fov: 48, near: [[x, z], 50], things: [...GUNS, ...furrow(TRAIL, s), under(TRAIL, s, t), ...clods(CRUMBS, t)] }; },
};
const STREET = [-199, 57], TURNED = -2.3, street = from(STREET, TURNED), flung = (t0, t1, n, p, wild, high, seed) => list(n, (i) => { const a = i * 2.4 + seed; return [mix(t0, t1, i / n), add(p, [Math.sin(a) * 2, 1, Math.cos(a) * 2]), [Math.sin(a) * wild * (0.5 + rnd(i + seed)), high * (0.6 + 0.6 * rnd(i + seed + 1)), Math.cos(a) * wild * (0.5 + rnd(i + seed))]]; });
const FLUNG = [...flung(BREAKS, BREAKS + 0.3, 26, street([0, 0, 0]), 11, 19, 3), ...list(34, (i) => { const k = i % 2 ? 1 : -1; return [SHAKES + 0.02 + i * 0.016, street([k * 3.5, 6 + rnd(i), -8 + 9 * rnd(i + 3)]), [...less(street([k * (9 + 6 * rnd(i + 5)), 5 + 5 * rnd(i + 6), 0]), street([0, 0, 0]))]]; })];
const goUp = {
  seconds: 4.9, words: ['Up, behind your wall', 'It takes hold of the rim, climbs out and shakes off the earth.'],
  events: [...list(12, (i) => puff(0.1 + i * 0.08, street([7 * (rnd(i) - 0.5), 0, 7 * (rnd(i + 3) - 0.5)]), 2, [0, 4, 0])), [BREAKS, { do: 'debris', at: street([0, 2, 0]), size: 8 }], ...flatList(12, (i) => { const a = i * 2.4; return [puff(BREAKS + i * 0.015, street([Math.sin(a) * 6, 0, Math.cos(a) * 6]), 2.4, [Math.sin(a) * 10, 5, Math.cos(a) * 10])]; }), ...list(12, (i) => puff(SHAKES + i * 0.05, street([8 * (rnd(i) - 0.5), 5, -10 * rnd(i + 2)]), 2.6, [0, 2, 0]))],
  play(t) { return { eye: shaken(mix([-227, 14, 84], [-222, 11, 82], ease(t / 4)), t, [[0.2, 0.25], [0.6, 0.35], [BREAKS, 0.8]]), look: mix([-199, 4, 57], [-197, 5, 59], ease((t - 1.8) / 2)), fov: 46, near: [STREET, 50], things: [{ model: 'burrower', at: on(...STREET), yaw: TURNED, state: comesUp(t) }, ...burst([STREET[0], STREET[1]], 6.2, ease(t / 1.0), clamp((t - BREAKS) / 0.8)), ...clods(FLUNG, t)] }; },
};
// 7. The lobber. 8. The sky guard. 9. The longhorn.
const kicked = (t, at, long = 1.0) => { const d = t - at; return d < 0 ? 0 : d < 0.07 ? d / 0.07 : Math.max(0, 1 - ease((d - 0.07) / long)); }, charging = (t, at, long = 1.0) => (t < at ? clamp((t - at + long) / long) : Math.max(0, 1 - (t - at) * 5));
/** A shell lobbed at `t0` from `a` to `b`, `T` seconds on its way, `high` over the straight line. */
const lob = (t0, a, b, T, high) => ({ t0, b, end: t0 + T, at: (t) => { const q = (t - t0) / T; return add(mix(a, b, q), [0, 4 * high * q * (1 - q), 0]); } });
const lobThings = (l, t) => (t > l.t0 && t < l.end ? [{ model: 'shell', at: l.at(t), ...facing(less(l.at(t + 0.02), l.at(t))), roll: t * 6, scale: 1.5, state: { charge: 1 } }] : []);
const lobLights = (l, t) => (t > l.t0 && t < l.end ? [{ at: l.at(t), color: AMBER, size: 15 }, ...list(7, (i) => ({ at: l.at(Math.max(l.t0, t - 0.035 * (i + 1))), color: AMBER, size: 10 - i }))] : []);
/** Its fall marked on the ground: a ring that closes in till it is there. */
const lobMark = (l, t) => { const q = (t - l.t0) / (l.end - l.t0); return q > 0.08 && q < 1 ? [{ at: add(l.b, [0, 1.2, 0]), radius: 11, color: 0xff5a30, light: 1.8, turn: [WEST, 0, 0], thick: 0.09 }, { at: add(l.b, [0, 1.2, 0]), radius: 11 + 18 * (1 - q), color: 0xff8a50, light: 1.0, turn: [WEST, 0, 0], thick: 0.025 }] : []; };
const lobEvents = (l, a, big = 1) => [[l.t0, { do: 'muzzle', at: a, color: AMBER, light: 4 }], ...list(9, (i) => [l.t0 + i * 0.02, { do: 'billow', at: a, way: [-10 - 8 * rnd(i), 14 + 8 * rnd(i + 3), 8 * (rnd(i + 6) - 0.5)], size: 3.2, life: 1.2 }]), ...list(Math.floor((l.end - l.t0) / 0.05), (i) => [l.t0 + i * 0.05, { do: 'puff', at: l.at(l.t0 + i * 0.05), size: 2.4 }]), [l.end, { do: 'explosion', at: add(l.b, [0, 3, 0]), size: 2.4 * big }], [l.end, { do: 'debris', at: add(l.b, [0, 3, 0]), size: 9 * big }], ...list(12, (i) => puff(l.end + 0.02 * i, add(l.b, [Math.sin(i * 2.4) * 4, 0, Math.cos(i * 2.4) * 4]), 6, [Math.sin(i * 2.4) * 12, 4, Math.cos(i * 2.4) * 12]))];
const BATTERY = [[2, -14, 0.9], [14, 20, 1.75]], mouth = ([x, z]) => from([x, z], WEST)([0, 14.4, -5.0]), LOBS = BATTERY.map((b, i) => lob(b[2], mouth(b), on([-122, -120][i], [-34, 4][i], 0), 2.15, 62));
const lobber = {
  seconds: 4.6, words: ['The lobber', 'Shells the wall from far off. A ring marks where it will fall.'],
  events: LOBS.flatMap((l, i) => lobEvents(l, mouth(BATTERY[i]))),
  play(t) { return { eye: shaken([36, 14, 54 + t], t, [[0.9, 0.5], [1.75, 0.5]]), look: mix([-14, 16, 4], [-58, 20, 0], ease((t - 1.2) / 2)), fov: 58, near: [[0, 0], 60], things: [...GUNS, ...BATTERY.map(([x, z, at]) => ({ model: 'lobber', at: on(x, z), yaw: WEST, state: { kick: kicked(t, at), charge: charging(t, at, 0.8) } })), ...LOBS.flatMap((l) => lobThings(l, t))], lights: LOBS.flatMap((l) => lobLights(l, t)), rings: LOBS.flatMap((l) => lobMark(l, t)) }; },
};
/** Quills on their way: darts of bone, each with a streak of light behind it. */
const quillThings = (all, t) => all.flatMap(({ t0, a, b }) => round(t, t0, a, b, 170, {}).map(({ at, way }) => ({ model: 'shell', at, ...facing(way), scale: 0.8, state: { charge: 1 } }))), quillLights = (all, t) => all.flatMap(({ t0, a, b }) => round(t, t0, a, b, 170, {}).flatMap(({ at, way }) => list(8, (i) => ({ at: add(at, way, -1.7 * i), color: AMBER, size: 5.5 - 0.5 * i }))));
const FLY = (t) => [-62 + 27 * t, 47 + 6 * Math.sin(t * 1.5), -34 - 2 * t + 7 * Math.sin(t * 2.1)], NEST = [2, 4], fanAt = from(NEST, WEST), bear = (t) => { const p = FLY(t); return clamp(Math.atan2(-(p[0] - NEST[0]), -(p[2] - NEST[1])) - WEST, -2.2, 2.2); };
const VOLLEYS = [0.9, 2.2, 3.4].flatMap((at) => list(6, (i) => { const t0 = at + i * 0.055, a = add(fanAt([0, 15, 0]), [(rnd(i) - 0.5) * 8, 0, (i - 2.5) * 1.8]), T = len(less(FLY(t0 + 0.45), a)) / 170, b = add(FLY(t0 + T), [(rnd(i + at * 7) - 0.5) * 26, (rnd(i + 3 + at) - 0.5) * 18 - 3, (rnd(i + 6 + at) - 0.5) * 24]); return { t0, a, b, end: lands(t0, a, b, 170) }; }));
const skyward = {
  seconds: 4.2, words: ['The sky guard', 'Its quills light up, then burst all about you. Keep turning.'],
  events: VOLLEYS.flatMap(({ t0, a, b, end }) => [[t0, { do: 'muzzle', at: a, color: AMBER, light: 3 }], [end, { do: 'flame', at: b, color: AMBER, size: 9, life: 0.28 }], [end, { do: 'spray', at: b, color: AMBER, light: 1.6 }], [end + 0.05, { do: 'soot', at: b, size: 5, life: 1.8 }]]),
  play(t) { const p = FLY(t), quick = Math.max(0, ...[0.9, 2.2, 3.4].map((at) => kicked(t, at + 0.2, 0.5))); return { eye: [25, 7, 44], look: mix([-8, 23, 0], [6, 24, 0], ease(t / 4)), fov: 62, near: [NEST, 60], things: [{ model: 'sky guard', at: on(...NEST), yaw: WEST, state: { turn: bear(t), kick: quick, charge: Math.max(...[0.9, 2.2, 3.4].map((at) => charging(t, at + 0.15, 0.8))) } }, { model: 'your ship', at: p, ...facing(less(FLY(t + 0.05), p)), roll: 0.8 * Math.sin(t * 2.1 + 0.6), scale: 1.6, state: { burn: 14 } }, ...quillThings(VOLLEYS, t)], lights: quillLights(VOLLEYS, t), rings: VOLLEYS.flatMap(({ b, end }) => (t > end && t < end + 0.3 ? [{ at: b, radius: 2 + 26 * (t - end), color: AMBER, light: 1.2 * (1 - (t - end) / 0.3), thick: 0.06 }] : [])) }; },
};
const LINEUP = { z: 6, x: 26, stops: 1.1 }, gunFar = (t) => HEAVY * (t < LINEUP.stops ? t : LINEUP.stops + 0.35 * (1 - Math.exp(-(t - LINEUP.stops) * 3))), SHOT_AT = [2.0, 3.45];
const barrel = (x, z, far) => add(on(x - far, z), [-20.5, 8.6, 0]), SLUGS = SHOT_AT.map((t0, i) => ({ t0, a: barrel(LINEUP.x, LINEUP.z, gunFar(t0)), b: on([-126, -128][i], [30, -40][i], [9, 24][i]) }));
const slugLights = (s, t, speed = 330) => { const p = round(t, s.t0, s.a, s.b, speed, {})[0]; if (!p) return []; return [{ at: p.at, color: HOT, size: 13 }, ...list(16, (i) => add(p.at, p.way, -(i + 1) * 2.1)).filter((q) => q[0] < s.a[0] + 1).map((at, i) => ({ at, color: AMBER, size: 9 - i * 0.45 }))]; };
const slugEvents = (s, speed = 330) => { const end = lands(s.t0, s.a, s.b, speed); return [[s.t0, { do: 'muzzle', at: s.a, color: AMBER, light: 5 }], [s.t0, { do: 'flame', at: add(s.a, [-3, 0, 0]), color: AMBER, size: 11, life: 0.16 }], ...list(12, (i) => puff(s.t0 + 0.01 * i, add(s.a, [0, -1, 0]), 3.4, [-9 * rnd(i), 2, (i % 2 ? 1 : -1) * (8 + 8 * rnd(i + 3))])), [end, { do: 'explosion', at: s.b, size: 2.4 }], [end, { do: 'debris', at: s.b, size: 9 }], [end + 0.12, { do: 'explosion', at: add(s.b, [2, 3, 3]), size: 1.5 }]]; };
const longhorn = {
  seconds: 4.6, words: ['The longhorn', 'Walks behind a bulwark, stops, and fires dead straight.'],
  events: [...SLUGS.flatMap((s) => slugEvents(s)), ...plants(-14, -15, 4.6).flatMap(([t, p]) => [puff(t, p, 2.6), puff(t, p, 2.2, [-3, 2, 3])])],
  play(t) { const far = gunFar(t), kick = Math.max(...SHOT_AT.map((at) => kicked(t, at, 0.7))), next = SLUGS.find(({ t0 }) => t < t0 + 0.25) ?? SLUGS[1], aim = Math.atan2(next.b[1] - next.a[1], next.a[0] - next.b[0]); return { eye: shaken(mix([52, 17, 44], [48, 16, 44], ease(t / 4)), t, SHOT_AT.map((at) => [at, 0.8])), look: mix([2, 8, -2], [-8, 9, -2], ease((t - 1.4) / 1.5)), fov: 54, near: [[14, 0], 60], things: [...GUNS, goes('ram', -14, -15, HEAVY * t, {}, 7), goes('longhorn', LINEUP.x, LINEUP.z, far, { kick, aim: aim * ease((t - 1) / 0.8), charge: Math.max(...SHOT_AT.map((at) => charging(t, at, 0.85))) }, 6)], lights: SLUGS.flatMap((s) => slugLights(s, t)) }; },
};
// 10. What hurts one under the ground, and what does not.
const ROAD = way([70, -6], [-124, 10], 9), HIT = 3.0, NOW = (t) => headAt(Math.min(t, HIT), 34), STRUCK = ROAD.to(NOW(HIT)), RACE = (t) => [84 - 31 * t, 30 + 1.2 * Math.sin(t * 1.4), 34 - 10 * t];
const LIGHT = list(34, (n) => 0.25 + n * 0.07).filter((t) => t < 2.1).map((t, n) => { const wall = n % 3 === 0, a = wall ? add(muzzle(n % 2), [0, 0, 0]) : add(RACE(t), [-2, -0.5, n % 2 ? 1.5 : -1.5]), v = wall ? 330 : 620, s = NOW(t + 0.2), [x, z] = ROAD.to(s), b = on(x + 5 * (rnd(n) - 0.5), z + 4 * (rnd(n + 3) - 0.5), 2.2); return { t, a, b, v, look: wall ? SHELL : PULSE, end: lands(t, a, b, v), off: unit([rnd(n + 5) - 0.7, 0.55 + 0.5 * rnd(n + 7), 2 * (rnd(n + 8) - 0.5)]) }; });
const ROCKET = { t0: 2.2, a: add(RACE(2.2), [-3, -1.5, 0]), b: on(...STRUCK, 1) }, flies = (t) => { const q = clamp((t - ROCKET.t0) / (HIT - ROCKET.t0)); return add(mix(ROCKET.a, ROCKET.b, q ** 1.5), [0, 3 * Math.sin(Math.PI * q), 0]); };
const WRECK = [...flung(HIT, HIT + 0.08, 40, on(...STRUCK), 15, 24, 11), ...crumbs(ROAD, 34, -1, HIT)], KNOCKED = ROAD.yaw(NOW(HIT));
const shotAt = {
  events: [...LIGHT.flatMap(({ b, end }, n) => [[end, { do: 'spray', at: b, color: n % 3 ? 0x8fd8ff : 0xffc070, light: 1.3 }], [end, { do: 'flame', at: b, color: n % 3 ? 0xa0e8ff : 0xffc070, size: 1.5, life: 0.08, light: 1 }]]), ...flatList(30, (i) => { const t = i * 0.1, [x, z] = ROAD.to(NOW(t)); return [puff(t, on(x, z, 1), 2.2, [2, 3, 0])]; }), ...list(24, (i) => [ROCKET.t0 + i * 0.033, { do: 'puff', at: flies(ROCKET.t0 + i * 0.033), size: 2.6 }]),
    [HIT, { do: 'explosion', at: add(ROCKET.b, [0, 1, 0]), size: 1.9 }], [HIT, { do: 'debris', at: ROCKET.b, size: 13 }], ...list(20, (i) => puff(HIT + 0.012 * i, add(ROCKET.b, [Math.sin(i * 2.4) * 4, 0, Math.cos(i * 2.4) * 4]), 6, [Math.sin(i * 2.4) * 16, 6, Math.cos(i * 2.4) * 16])), ...list(10, (i) => puff(HIT + 1.17 + 0.01 * i, from(STRUCK, KNOCKED)([4.5 + 4 * Math.sin(i * 2.4), 0, 5 + 4 * Math.cos(i * 2.4)]), 4, [Math.sin(i * 2.4) * 8, 3, Math.cos(i * 2.4) * 8])), ...list(12, (i) => [HIT + 1.3 + i * 0.1, { do: 'soot', at: from(STRUCK, KNOCKED)([5.7, 5, 6]), size: 3, life: 1.2 }])],
  play(t) {
    const s = NOW(t), [x, z] = ROAD.to(s), me = RACE(t), gone = t - HIT, seen = mix([x + 2, G(x, z) + 6, z + 3], [STRUCK[0], G(...STRUCK) + 6, STRUCK[1] + 3], ease((t - 2.4) / 0.6));
    return { eye: shaken([x + 25 - 2.5 * Math.min(t, HIT) + 1.2 * Math.max(0, gone), G(x, z + 34) + 13, z + 36], t, [[HIT, 1.8], [HIT + 1.17, 0.5]]), look: seen, fov: 50 - 13 * ease((gone - 0.7) / 1.2), near: [[x, z], 50],
      things: [...GUNS, { model: 'your ship', at: me, ...facing([-31, -4, -10]), state: { burn: 14 } }, ...furrow(ROAD, s).filter(({ at }) => gone < 0 || Math.hypot(at[0] - STRUCK[0], at[2] - STRUCK[1]) > 8), ...(gone < 0 ? [under(ROAD, s, t)] : [{ model: 'burrower', at: on(...STRUCK), yaw: KNOCKED, state: thrownOut(gone) }, ...burst(STRUCK, 8, 1, 0.35 + clamp(gone / 0.4))]), ...clods(WRECK, t)],
      bolts: [...LIGHT.flatMap(({ t: t0, a, b, v, look }) => round(t, t0, a, b, v, look)), ...LIGHT.flatMap(({ b, off, look, end }) => round(t, end, b, add(b, off, 26), 150, look)), ...(t > ROCKET.t0 && gone < 0 ? [{ at: flies(t), way: unit(less(flies(t + 0.02), flies(t))), kind: 'rocket', owner: 'player' }] : [])],
      lights: [...(t > ROCKET.t0 && gone < 0 ? [{ at: flies(t), color: 0xffc070, size: 12 }] : []), ...(gone >= 0 ? [{ at: add(ROCKET.b, [0, 4, 0]), color: HOT, size: 62 * Math.exp(-gone * 8) }] : [])], rings: shock(t, HIT, ROCKET.b, 40) };
  },
};
const PART = 2.2, spark = { ...shotAt, seconds: PART, words: ['Light guns only spark off the ground', 'It is safe from them down there.'] };
const rocket = { seconds: 3.4, words: ['A rocket reaches it', 'It is thrown out, hurt, and lies open for a moment.'], events: shotAt.events.flatMap(([t, e]) => (t < PART ? [] : [[t - PART, e]])), play: (t) => shotAt.play(t + PART) };
// 11. All of them, at the wall.
const RUSH = list(22, (i) => [(i < 11 ? -6 : 66) + 13 * (i % 3) + 9 * rnd(i), -52 + 10.5 * (i % 11) + (i < 11 ? 0 : 4), 17 * rnd(i + 5)]), SHIELDS = [[-52, -30], [-46, 22]], GUNNERS = [[-20, -18], [-14, 38]], BACK = [[40, -40, 0.5], [46, 0, 1.4], [42, 44, 2.2]], WATCH = [22, 18], BURROW = way([44, 27], [-126, 6], 8);
const LATE = BACK.map((b, i) => lob(b[2], mouth(b), on([-124, -170, -122][i], [-52, -4, 48][i], [0, 4, 0][i]), 2.1, 60)), VOLLEY = [[0, 1.2], [1, 2.3], [0, 3.6], [1, 4.4]].map(([g, t0]) => ({ g, t0, a: barrel(...GUNNERS[g], 5 * Math.min(t0, 0.9)), b: on(-128, [-40, 60, -10, 30][Math.round(t0) % 4], 15) })), FALLEN = { 3: 2.4, 7: 3.4, 15: 4.6 };
const rushAt = (i, t) => on(RUSH[i][0] - SPEED * t, RUSH[i][1], 3), REPLY = list(46, (n) => 0.2 + n * 0.12).filter((t) => t < 5.6).map((t, n) => { const a = add(muzzle(n % 3), [0, rnd(n) * 2, 4 * (rnd(n + 1) - 0.5)]), dying = Object.entries(FALLEN).find(([, d]) => Math.abs(d - t - 0.3) < 0.07), i = dying ? +dying[0] : n % 11, p = rushAt(i, t + 0.35), b = p[0] < -118 ? on(-60 - 30 * rnd(n), 60 * (rnd(n + 2) - 0.5)) : dying ? p : on(p[0] + 10 * (rnd(n + 4) - 0.5) + 6, p[2] + 9 * (rnd(n + 6) - 0.5)); return [t, a, b]; });
const FLYBY = (t) => [70 - 44 * t, 52 - 2 * t, 64 - 20 * t], QUILLS = [1.0, 2.6].flatMap((at) => list(6, (i) => { const t0 = at + 0.05 * i, a = add(on(...WATCH), [0, 15, (i - 2.5) * 1.8]), T = len(less(FLYBY(t0 + 0.3), a)) / 170; return { t0, a, b: add(FLYBY(t0 + T), [(rnd(i) - 0.5) * 24, (rnd(i + 3) - 0.5) * 16, (rnd(i + 6) - 0.5) * 24]) }; }));
const all = {
  seconds: 5.6, words: ['All together at the wall', 'Shields ahead, guns behind, runners through the gaps.'],
  events: [...LATE.flatMap((l, i) => lobEvents(l, mouth(BACK[i]), 1.1)), ...VOLLEY.flatMap((s) => slugEvents(s)), ...REPLY.flatMap(([t, a, b]) => [[t, { do: 'muzzle', at: a, color: 0xffd28a, light: 3 }], ...dust(lands(t, a, b, 330), b, 1.1)]), ...QUILLS.flatMap(({ t0, a, b }) => { const end = lands(t0, a, b, 170); return [[end, { do: 'flame', at: b, color: AMBER, size: 8, life: 0.28 }], [end, { do: 'soot', at: b, size: 4, life: 1.4 }]]; }), ...Object.entries(FALLEN).flatMap(([i, t]) => [[t, { do: 'explosion', at: rushAt(+i, t), size: 1.4 }], [t, { do: 'debris', at: rushAt(+i, t), size: 7 }]]), ...RUSH.slice(11, 19).flatMap(([x, z, on]) => boundDust(x, z, on, SPEED, 5.0))],
  play(t) {
    const s = headAt(t, 20);
    return { eye: shaken(mix([74, 30, 58], [48, 24, 50], ease(t / 6)), t, [...VOLLEY.map(({ t0 }) => [t0, 0.35]), [2.6, 0.4], [3.5, 0.4]]), look: mix([-40, 6, -4], [-76, 8, -2], ease(t / 6)), fov: 58, near: [[-20, 0], 100],
      things: [...GUNS, ...RUSH.flatMap(([x, z, on], i) => { const d = t - (FALLEN[i] ?? 99); if (d > 0.9 || x - SPEED * t < -124) return []; const w = goes('runner', x, z, t * SPEED); return [{ ...w, state: { far: Math.min(t, FALLEN[i] ?? 99) * SPEED + on, crack: d > 0 ? 5 : 0 }, ...(d > 0 && { at: add(w.at, [0, 13 * d - 16 * d * d, 0]), roll: 5 * d }) }]; }), ...SHIELDS.map(([x, z], i) => goes('ram', x, z, HEAVY * t + 3 * i, {}, 7)),
        ...GUNNERS.map(([x, z], g) => { const mine = VOLLEY.filter((v) => v.g === g); return goes('longhorn', x, z, 5 * Math.min(t, 0.9), { kick: Math.max(...mine.map(({ t0 }) => kicked(t, t0, 0.7))), charge: Math.max(...mine.map(({ t0 }) => charging(t, t0, 0.8))) }, 6); }), ...BACK.map(([x, z, at]) => ({ model: 'lobber', at: on(x, z), yaw: WEST, state: { kick: kicked(t, at), charge: charging(t, at, 0.8) } })),
        { model: 'sky guard', at: on(...WATCH), yaw: WEST, state: { turn: clamp(Math.atan2(-(FLYBY(t)[0] - WATCH[0]), -(FLYBY(t)[2] - WATCH[1])) - WEST, -2.6, 2.6), kick: Math.max(kicked(t, 1.2, 0.5), kicked(t, 2.8, 0.5)), charge: Math.max(charging(t, 1.1, 0.8), charging(t, 2.7, 0.8)) } }, ...furrow(BURROW, s), under(BURROW, s, t), ...LATE.flatMap((l) => lobThings(l, t)), ...quillThings(QUILLS, t), { model: 'your ship', at: FLYBY(t), ...facing([-44, -2, -20]), roll: 0.4, scale: 1.4, state: { burn: 14 } }],
      bolts: REPLY.flatMap(([t0, a, b]) => round(t, t0, a, b, 330, SHELL)), lights: [...LATE.flatMap((l) => lobLights(l, t)), ...VOLLEY.flatMap((v) => slugLights(v, t)), ...quillLights(QUILLS, t)], rings: LATE.flatMap((l) => lobMark(l, t)) };
  },
};
export const SCENES = { bound, above, walk, goIn, along, goUp, lobber, skyward, longhorn, spark, rocket, all };
/** When what is heard happens, in each scene's own seconds (moves-sound.mjs). */
export const HEARD = { above: SHOTS.map(([t]) => t), down: Object.values(DOWN), tread: TREAD.map(([t]) => t), lobs: LOBS.map(({ t0, end }) => [t0, end]), quills: VOLLEYS.map(({ t0, end }) => [t0, end]), slugs: SLUGS.map((s) => [s.t0, lands(s.t0, s.a, s.b, 330)]), light: LIGHT.map(({ t, end }) => [t, end]), rocket: [ROCKET.t0, HIT], late: LATE.map(({ t0, end }) => [t0, end]), volley: VOLLEY.map((s) => [s.t0, lands(s.t0, s.a, s.b, 330)]), reply: REPLY.map(([t]) => t), fallen: Object.values(FALLEN), breaks: BREAKS, shakes: SHAKES };
export const ROUND = { place: 'cairn', rows: [{ title: 'Army A on the move', height: 700, shots: [{ label: '', ...all.play(2.6) }] }], scenes: Object.values(SCENES) };
