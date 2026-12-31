// The bulwark on the move, for the owner to pick (30 December): A, afloat and alive; B, carried on its own walls (their drawings: bulwark-takes.js). Each goes past from the side, is seen turning from a
// player's height and shoots a gun: it stops, settles, its lids lift, and four small missiles, its flares' own shape, climb, tip over and dive. Rough, day, on Cairn's ground, the city's wall behind.
//   npm run round -- docs/mockups/bloom-army/bulwark-moves.js <out> [--stills | --film]     (ONLY=<start of a scene's name> for one of them)
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { TAKES, HANG, K, CELLS, VENTS, WALLS, bodyAt, point } from './bulwark-takes.js';
import { LAID, SOLDIER, lie, under } from './units.js';
import { ACID, HEART } from './beast.js';
import { FLAK, G, GUN, GUNS, SHELL, add, clamp, ease, facing, less, len, mix, on, rnd, round, shaken, unit, upright } from './field.js';
import { boom, flat, list, span } from './flight.js';

const { PI, sin, cos, max, min } = Math, TAU = 2 * PI, WEST = PI / 2, S = SOLDIER;
export const MODELS = [...TAKES, ...LAID, ...ALL.filter(({ name }) => [GUN, FLAK].includes(name))];

// ---------- where one is ----------
const DT = 0.02;
/** A way over the ground: from `[x, z]` turned `yaw`, `speed(t)` a second, turning `turn(t)` radians a second; `whole(d)` what its whole length is to be brought to. */
function course(start, yaw0, speed, turn, { whole = null, seconds = 9 } = {}) {
  const walk = (k) => { const at = []; let [x, z] = start, yaw = yaw0, d = 0; for (let t = 0; t < seconds; t += DT) { const v = k * speed(t); at.push({ x, z, yaw, d, v }); yaw += turn(t) * DT; x -= sin(yaw) * v * DT; z -= cos(yaw) * v * DT; d += v * DT; } return at; };
  let at = walk(1); if (whole) at = walk(whole(at.at(-1).d) / at.at(-1).d);
  const read = (t) => { const i = clamp(t / DT, 0, at.length - 1.001), a = at[Math.floor(i)], b = at[Math.floor(i) + 1], q = i % 1; const o = {}; for (const key in a) o[key] = mix(a[key], b[key], q); if (t < 0) { o.x += sin(o.yaw) * -t * at[0].v; o.z += cos(o.yaw) * -t * at[0].v; o.d = t * at[0].v; } return o; };
  /** The same by how far it has gone, straight on before its start and past its end. */
  const far = (d) => { const end = at.at(-1); if (d <= 0 || d >= end.d) { const o = d <= 0 ? at[0] : end, more = d - o.d; return { ...o, d, x: o.x - sin(o.yaw) * more, z: o.z - cos(o.yaw) * more }; } let a = 0, b = at.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (at[m].d < d) a = m; else b = m; } return at[b]; };
  return { read, far, seconds, when: (d) => { const i = at.findIndex((o) => o.d >= d); return i < 0 ? null : i * DT; } };
}
const placed = ({ x, z, yaw }, [px, pz], k = 1) => [x + k * (px * cos(yaw) + pz * sin(yaw)), z + k * (-px * sin(yaw) + pz * cos(yaw))];
const level = (o) => list(5, (i) => G(...placed(o, [[0, -5], [0, 6], [5, 0], [-5, 0], [0, 0]][i]))).reduce((a, b) => a + b, 0) / 5;
const go = (a, b, v) => (t) => v * span(t, ...a) * (1 - span(t, ...b)), steady = (v) => () => v, none = () => 0;
const veer = (a, b, by) => (t) => (by * 30 * clamp((t - a) / (b - a)) ** 2 * (1 - clamp((t - a) / (b - a))) ** 2) / (b - a); // `by` radians in all

// ---------- A ----------
const TOPV = 6, BEAT = 2.3;
/** Take A on its way `c` at second `t`: [its thing, its lights in its own drawing, how its fires stand]. `shut(t)`, `lids(t)`, `ready` as in bulwark-takes.js; `sunk(t)` how far it has settled (0 to 1). */
function afloat(c, t, { shut = none, lids = none, sunk = none, ready = 4, k = 0 } = {}) {
  const o = c.read(t), later = c.read(t + 0.45), acc = (c.read(t + 0.12).v - c.read(t - 0.45).v) / 0.57, rate = (c.read(t + 0.15).yaw - c.read(t - 0.15).yaw) / 0.3, on1 = clamp(o.v / TOPV), beat = t / BEAT + k;
  const wave = (side, j) => { const w = 0.5 + 0.5 * sin(TAU * (beat - 0.17 * j + (side > 0 ? 0 : 0.12))), open = mix(0.12 + 0.14 * w, 0.08 + 1.0 * w ** 1.4, on1); return open * (1 - shut(t)) * (1 - 0.7 * sunk(t)); };
  const opens = { 1: list(4, (j) => wave(1, j)), [-1]: list(4, (j) => wave(-1, j)) }, pulse = 0.5 + 0.5 * sin(TAU * (beat + 0.1)), down = max(1.0 * shut(t), 1.25 * sunk(t));
  const st = { lift: HANG + 0.5 * on1 + (0.28 + 0.35 * on1) * sin(TAU * beat) - down, lean: -0.075 * on1 - 0.055 * acc + 0.03 * on1 * sin(TAU * beat - 1), roll: 0.38 * rate + 0.03 * sin(TAU * beat * 0.5), opens, shut: shut(t), lids: lids(t), ready, glow: 1.15 + 0.5 * pulse, jet: 0.75 + 0.6 * on1 * (0.6 + 0.4 * pulse) - 0.3 * sunk(t) + 0.16 * sin(t * 23) * sin(t * 17) };
  const own = bodyAt(st), yaw = o.yaw + 0.9 * (later.yaw - o.yaw) + 0.25 * rate; // (its nose goes in first, its stern swings out behind)
  const gaps = [1, -1].flatMap((s) => [[[s * 5.6, 3.6, -3.4], opens[s][0]], [[s * 7.6, 3.6, 0.2], opens[s][1]], [[s * 6.6, 3.4, 4.6], opens[s][2]], [[s * 5.2, 3.4, 8.2], opens[s][3]]]);
  const lights = [...gaps.map(([p, open]) => ({ at: point(own, p), color: ACID, size: 0.6 + 4.6 * open })), ...VENTS.map(([x, y, z]) => ({ at: point(own, [x, y - 0.6, z]), color: ACID, size: 2.7 + 1.7 * st.jet })), { at: point(own, [0, 2.7, 10]), color: ACID, size: 2.4 + 1.6 * pulse + 1.4 * on1 }];
  return { o, thing: { model: 'take A', at: [o.x, level(o), o.z], yaw, scale: K, state: st }, lights, flat: [...pressed(c, t, 6.2, k), ...under([o.x, o.z], 8, 0.78 + 0.12 * pulse)], own };
}
/** The grass it has pressed flat, laid out behind it and rising again within some three seconds. */
const pressed = (c, t, wide, k = 0) => { const o = c.read(t), gap = wide * 0.45; return list(9, (i) => { const n = Math.floor(o.d / gap) - i, d = n * gap, p = c.far(d), when = d < 0 ? t - (o.d - d) / max(1, c.read(0).v) : c.when(d) ?? t, a = 0.85 * (1 - clamp((t - when) / 3.4)); return a > 0.04 && lie('pressed', [p.x, p.z], wide * (1 + 0.05 * rnd(n)), 0.7, { yaw: 0, state: { a: Math.round(a * 20) / 20 } }); }).filter(Boolean); };
/** What its fires drive outward along the ground: thin, low, and left where it was. */
const wash = (c, a, b, wide = 6.5, every = 0.16, size = 1.7) => { const all = []; for (let t = a, n = 0; t < b; t += every, n++) { const o = c.read(t), s = n % 2 ? 1 : -1, z = 7 * rnd(n) - 1, [x, y] = placed(o, [s * wide * (0.8 + 0.3 * rnd(n + 9)), z]), w = placed({ x: 0, z: 0, yaw: o.yaw }, [s * 5, 1.2]); all.push([t, { do: 'billow', at: on(x, y, 0.4), way: [w[0], 0.5, w[1]], size: size * (0.7 + 0.6 * rnd(n + 3)), life: 0.8 }]); } return all; };

// ---------- B ----------
const STRIDE = 6.6, DUTY = 0.62, OFF = [0, 0.5, 0.5, 0], FIRST = 0.06, WHOLE = (d) => (Math.round(d / STRIDE - 0.5) + 0.5) * STRIDE; // (it starts and ends with all four on the ground)
const homeOf = (i) => { const [k, z, , x] = WALLS[i]; return [k * x * K, z * K - 1.6]; };
/** Where wall `i` comes down the `n`th time. */
const planted = (c, i, n) => { const o = c.far((n - OFF[i] - FIRST + DUTY / 2) * STRIDE), [x, z] = placed(o, homeOf(i)); return { x, z, yaw: o.yaw }; };
function walking(c, t, { lids = none, sunk = none, shut = none, ready = 4 } = {}) {
  const o = c.read(t), on1 = clamp(o.v / 3.4), base = level(o), rate = (c.read(t + 0.2).yaw - c.read(t - 0.2).yaw) / 0.4, turnBack = (p) => { const [dx, dz] = [p.x - o.x, p.z - o.z]; return [(dx * cos(o.yaw) - dz * sin(o.yaw)) / K, (dx * sin(o.yaw) + dz * cos(o.yaw)) / K]; };
  const step = o.d / STRIDE + FIRST, ups = [];
  const walls = WALLS.map((_, i) => {
    const ph = step + OFF[i], n = Math.floor(ph), q = clamp((ph - n - DUTY) / (1 - DUTY)), a = planted(c, i, n), b = planted(c, i, n + 1), e = ease(q), p = { x: mix(a.x, b.x, e), z: mix(a.z, b.z, e), yaw: mix(a.yaw, b.yaw, e) }, up = 1.75 * sin(PI * q ** 0.8) ** 0.9;
    ups.push(up); const [x, z] = turnBack(p); return { off: [x, (G(p.x, p.z) - base) / K + up, z], yaw: p.yaw - o.yaw, tip: 0.15 * sin(TAU * q) * -1 };
  });
  const heave = cos(2 * TAU * (step + 0.03)), st = { lift: 1.75 - 0.5 * heave * on1 - 1.3 * sunk(t), lean: -0.03 * on1 + 0.045 * on1 * sin(2 * TAU * step), roll: 0.045 * ((ups[0] + ups[2]) - (ups[1] + ups[3])) / 1.75 + 0.1 * rate, walls, lids: lids(t), shut: shut(t), ready, glow: 1.15 + 0.35 * max(0, -heave) * on1 };
  const own = bodyAt(st), lights = [...walls.map(({ off: [x, y, z] }, i) => ({ at: [x * 0.72, y + 1.2, z], color: ACID, size: 1.6 + 2.2 * ups[i] })), ...[[-0.6], [6.4]].map(([z]) => ({ at: point(own, [0, 1.2, z]), color: ACID, size: 4 })), { at: point(own, [0, 2.7, 10]), color: ACID, size: 3.2 }];
  return { o, thing: { model: 'take B', at: [o.x, base, o.z], yaw: o.yaw, scale: K, state: st }, lights, flat: under([o.x, o.z], 7.4, 0.7), own };
}
/** What a wall throws up where it comes down, and leaves there; and the seconds they come down at. */
const landings = (c, a = 0, b = c.seconds) => WALLS.flatMap((_, i) => list(12, (n) => [n, c.when((n - OFF[i] - FIRST) * STRIDE)])
  .filter(([n, t]) => t > a && t < b && (n - OFF[i] - FIRST) > 0).map(([n, t]) => ({ t, p: planted(c, i, n), k: WALLS[i][0] })));
const falls = (c, a, b) => landings(c, a, b).flatMap(({ t, p, k }) => list(7, (j) => { const [x, z] = placed(p, [k * (0.7 + 0.5 * rnd(j)), (j - 3) * 0.75]), w = placed({ x: 0, z: 0, yaw: p.yaw }, [k * (2.6 + rnd(j)), (j - 3) * 0.5]); return [t, { do: 'billow', at: on(x, z, 0.3), way: [w[0], 0.9, w[1]], size: 1.5 + 0.8 * rnd(j + t), life: 1.3 }]; }));

// ---------- what shoots, and what goes with it ----------
const UPS = 0.5, LONG = 3.0;
/** Four small missiles from the one `who(t)` gives, the first at `t0`, on `target`: { things(t), lights(t), events, ends }. */
function salvo(who, t0, target) {
  const all = CELLS.map((p, i) => { const t1 = t0 + i * UPS, w = who(t1), at = point(w.own, p), [x, z] = placed({ x: w.thing.at[0], z: w.thing.at[2], yaw: w.thing.yaw }, [at[0], at[2]], K), a = [x, w.thing.at[1] + at[1] * K, z], b = add(target, [3 * rnd(i) - 1.5, 0, 3 * rnd(i + 5) - 1.5]), hi = [a[0], a[1] + 25, a[2]], over = add(mix(a, b, 0.88), [0, 30, 0]);
    return { t1, end: t1 + LONG, a, b, at: (t) => { const q = clamp((t - t1) / LONG), e = 0.55 * q + 0.45 * q * q, u = 1 - e; return a.map((v, j) => u ** 3 * v + 3 * u * u * e * hi[j] + 3 * u * e * e * over[j] + e ** 3 * b[j]); } }; });
  const up = (t) => all.filter((m) => t > m.t1 && t < m.end);
  return { all, left: (t) => all.filter((m) => t <= m.t1).length,
    things: (t) => up(t).map((m) => ({ model: 'small missile', at: m.at(t), scale: K, ...upright(less(m.at(t + 0.02), m.at(t - 0.02))) })),
    lights: (t) => [...up(t).map((m) => ({ at: m.at(t), color: HEART, size: 1.3 })), ...all.flatMap((m) => list(26, (i) => { const s = t - i * 0.035; return s > m.t1 && s < m.end && { at: m.at(s), color: ACID, size: 0.95 * (1 - i / 26) + 0.12 }; }).filter(Boolean))],
    events: [...all.flatMap((m) => [[m.t1, { do: 'spray', at: m.a, color: ACID, light: 0.8 }], [m.t1, { do: 'puff', at: m.a, size: 0.5 }], [m.end, { do: 'flame', at: m.b, color: ACID, size: 4, life: 0.5, light: 2.5 }], [m.end, { do: 'spray', at: m.b, color: HEART, light: 1.6 }], [m.end, { do: 'billow', at: m.b, way: [0, 3, 0], size: 2.4, life: 1.2 }]]), ...boom(all[3].end + 0.05, target, 0.16), [all[3].end + 0.1, { do: 'soot', at: target, size: 3 }]] };
}
const FILE = [[-11, 17, 0], [10, 19, 1], [-15, 25, 2], [15.5, 27, 3], [-10, 33, 4], [9, 35, 5]];
/** Soldiers behind it, with no loose pieces and with their fire: they hang on their own light, tipped ahead as they go. */
const soldiers = (c, t, n = 6) => list(n, (i) => { const [dx, dz, k] = FILE[i], o = c.far(c.read(t).d - dz), run = clamp(c.read(t).v / 4), [x, z] = placed(o, [dx, 0]), bob = sin(t * 2.7 + k * 2); return { x, z, thing: { model: 'soldier bare', at: on(x, z), yaw: o.yaw, scale: S, state: { lean: 0.3 * run + 0.04 * bob, up: 0.35 + 0.3 * bob, glow: 1.1 + 0.2 * bob } }, lights: [{ at: [0, 1.0, 0.4], color: ACID, size: 2.2 + 0.5 * bob }] }; });
const washes = (c, a, b, n = 6) => { const all = []; for (let t = a, m = 0; t < b; t += 0.13, m++) { const { x, z } = soldiers(c, t, n)[m % n], w = rnd(m) * TAU; all.push([t, { do: 'billow', at: on(x + 1.6 * sin(w), z + 1.6 * cos(w), 0.3), way: [2.6 * sin(w), 0.4, 2.6 * cos(w)], size: 0.8, life: 0.7 }]); } return all; };
/** A picture of these: each of `ones` ({ thing, lights, flat }), its lights in its own drawing. */
function shown(ones, more = {}) {
  const things = [...ones.flatMap((w) => w.flat ?? []), ...ones.map((w) => w.thing), ...(more.things ?? [])], base = things.length - ones.length - (more.things?.length ?? 0);
  return { ...more, things, lights: [...ones.flatMap((w, i) => w.lights.map((l) => ({ ...l, on: base + i }))), ...(more.lights ?? [])] };
}
const withMen = (c, t, w, more, n) => { const men = soldiers(c, t, n); return shown([w, ...men.map((m) => ({ ...m, flat: [...under([m.x, m.z], 4.2 * (S / K), 0.75)] }))], { ...more, things: [...GUNS, ...(more.things ?? [])] }); };

// ---------- the scenes ----------
const NAME = { A: 'A. Afloat and alive', B: 'B. Walks on its own walls' }, LINE = { A: 'its slabs breathe from gate to stern, its fires press the grass flat', B: 'no legs, no bottom half: two walls lift, plant and carry it on' };
const drawnAs = (id) => (id === 'A' ? afloat : walking), madeBy = (id, c, a, b) => (id === 'A' ? wash(c, a, b) : falls(c, a, b)), shake = (id, c, eye, t) => (id === 'A' ? eye : shaken(eye, t, landings(c).map(({ t: s }) => [s, 0.035])));
function past(id) {
  const c = course([14, 24], WEST, steady(id === 'A' ? TOPV : 3.6), none), far = c.read(6.8).d, mid = 14 - far * 0.55;
  return { name: `${id} side`, seconds: 6.8, words: [NAME[id], LINE[id]], events: [...madeBy(id, c, 0, 6.8), ...washes(c, 0, 6.8)], play(t) { const w = drawnAs(id)(c, t), eye = on(mid, 52, 6.5), look = [mix(w.o.x, mid, 0.18) + 1.5, G(w.o.x, w.o.z) + 4.2, w.o.z]; return withMen(c, t, w, { eye: shake(id, c, eye, t), look, fov: 37, near: [[mid, 26], 44] }); } };
}
function clap() {
  const c = course([2, 24], WEST, go([-1, -0.5], [0.7, 1.9], 6), none), shut = (t) => span(t, 0.72, 0.95) - 0.9 * span(t, 3.0, 3.8), shots = list(9, (i) => { const b = placed(c.read(0.7 + i * 0.22), [1.6 * (rnd(i) - 0.5) * 3, -5.2]); return [0.62 + i * 0.22, on(-110, 10, 22), on(b[0], b[1], 4 + 3.4 * rnd(i + 2))]; });
  const when = ([t, a, b]) => t + len(less(b, a)) / 330;
  return { name: 'A shot', seconds: 3.6, words: ['A. Shot from ahead', 'its gate claps shut and it settles low behind it'], events: [...wash(c, 0, 3.9), ...shots.flatMap((s) => [[when(s), { do: 'spray', at: s[2], color: 0xffd28a, light: 1.6 }], [when(s), { do: 'flame', at: s[2], color: 0xffb060, size: 1.6, life: 0.12, light: 1 }]])],
    play(t) { const w = afloat(c, t, { shut, sunk: (s) => 0.8 * span(s, 0.8, 1.3) - 0.8 * span(s, 3.0, 3.9) }), [x, z] = [w.o.x, w.o.z]; return withMen(c, t, w, { eye: on(-23, 40, 7), look: [x + 1, G(x, z) + 3.8, z], fov: 42, bolts: shots.flatMap(([a, p, q]) => round(t, a, p, q, 330, SHELL)), near: [[-6, 26], 30] }); } };
}
function above(id) {
  const v = id === 'A' ? TOPV : 3.6, c = course([8, 40], WEST + 0.35, steady(v), veer(0.6, 4.6, id === 'A' ? -1.15 : -0.85));
  return { name: `${id} above`, seconds: 5.0, words: [`${id}. From a player's height, turning`, id === 'A' ? 'it leans into the turn and its stern swings out' : 'each wall comes down where the turn takes it'], events: [...madeBy(id, c, 0, 5.6), ...washes(c, 0, 5.6)],
    play(t) { const w = drawnAs(id)(c, t), q = t / 5.6; return withMen(c, t, w, { eye: on(mix(128, 66, q), mix(86, 62, q), mix(62, 34, q)), look: [w.o.x, G(w.o.x, w.o.z) + 2, w.o.z], fov: 24, near: [[-4, 26], 46] }); } };
}
function shoots(id) {
  const v = id === 'A' ? TOPV : 3.6, c = course([id === 'A' ? 10 : 8, 24], WEST, go([-1, -0.5], id === 'A' ? [0.6, 1.9] : [1.0, 2.0], v), none, { whole: id === 'B' ? WHOLE : null }), stop = c.read(3), gun = on(stop.x - 38, 14), lids = (t) => span(t, 2.1, 2.7) - span(t, 5.2, 6.0), sunk = (t) => span(t, 1.7, 2.5) - 0.0, draw = (t, ready = 4) => drawnAs(id)(c, t, { lids, sunk, ready });
  const all = salvo((t) => draw(t), 2.85, add(gun, [0, 4, 0])), mount = { model: GUN, at: gun, yaw: -WEST, scale: 1.6 }, end = all.all[3].end + 0.05;
  return { name: `${id} attack`, seconds: 8.0, words: [`${id}. Shoots a gun`, 'it stops and settles, its lids lift, four small missiles climb, tip over and dive'], events: [...madeBy(id, c, 0, 3), ...washes(c, 0, 2), ...all.events],
    play(t) {
      const w = draw(t, all.left(t)), q = span(t, 2.6, 5.4), eye = [stop.x + mix(15, 24, q), G(stop.x + 16, 42) + mix(12, 25, q), mix(43, 48, q)], look = mix([w.o.x - 1, G(w.o.x, w.o.z) + 4.6, w.o.z], add(gun, [14, 5, 5]), q);
      return withMen(c, t, w, { eye: shaken(eye, t, [[end, 0.25]]), look, fov: mix(40, 42, q) - 9 * span(t, 5.2, 6.4), things: t < end ? [mount, ...all.things(t)] : all.things(t), lights: all.lights(t), near: [mix([stop.x, 24], [gun[0], gun[2]], q), 40] });
    } };
}
function both() {
  const [a, b] = [-9, 13].map((z) => course([12, 24 + z], WEST, steady(3.6), none));
  return { name: 'both', seconds: 5.0, words: ['A (left) and B (right), at one pace', 'which of them should the bulwark be?'], events: [...wash(a, 0, 5.6), ...falls(b, 0, 5.6)], play(t) { const [p, q] = [afloat(a, t), walking(b, t)], x = p.o.x; return shown([p, q], { things: GUNS, eye: shake('B', b, [x - 27, G(x - 27, 24) + 9.5, 26], t), look: [x + 4, G(x, 24) + 3.2, 26], fov: 50, near: [[x, 26], 34] }); } };
}
const scenes = [past('A'), clap(), above('A'), shoots('A'), past('B'), above('B'), shoots('B'), both()];

// ---------- the stills: each as the approved one was shown, and as a player sees it ----------
const SPOT = [150, 40], here = ([x, y, z]) => add(on(...SPOT), [x, y, z]);
const pose = (id, t = 3.1) => { const c = course([SPOT[0], SPOT[1] + (id === 'A' ? TOPV : 3.6) * t], 0, steady(id === 'A' ? TOPV : 3.6), none, { seconds: 6 }); return [c, drawnAs(id)(c, t)]; };
const still = (id, eye, look, more) => { const [c, w] = pose(id); return { label: id, ...shown([w]), eye: here(eye), look: here(look), near: [SPOT, 30], fresh: true, effects: (id === 'A' ? wash(c, 2.3, 3.0) : falls(c, 2.2, 3.05)).map(([t, e]) => ({ ...e, ago: 3.1 - t })), ...more }; };
const rowsOf = (eye, look, more) => ['A', 'B'].map((id) => still(id, eye, look, more));
const only = globalThis.process?.env?.ONLY;
export const ROUND = {
  place: 'cairn', rows: [{ title: 'From ahead', height: 520, shots: rowsOf([-20.5, 7.6, -12], [0.2, 3.9, 0.9], { fov: 38 }) }], scenes: only ? scenes.filter((s) => only.split(',').some((x) => s.name.startsWith(x))) : scenes,
  alone: { 'bulwark-height': [{ title: 'From your ship, 120 off, above and behind', height: 420, shots: rowsOf([40, 62, 95], [0, 3, 2], { fov: 14 }) }, { title: 'From above', height: 420, shots: rowsOf([6, 60, 30], [0, 3, 2], { fov: 22 }) }, { title: 'Its outline, 120 off', height: 320, shots: rowsOf([110, 34, 30], [0, 3, 2], { fov: 13, outline: true }) }] },
};
