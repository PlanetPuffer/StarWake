// What the Gate's great fires are shaped like: pure sums the sim's hits and the drawn sheets (render/gatefire.js) both read, so what
// is seen is what burns. A fire is `{ kind, t, at, turn }` (gatefight.js `ai.fire`), `t` its age in seconds; its frame has the Gate's
// middle at 0 as it was lit, and what it is fired at down -Z. Lengths are the world's units.
import { hullGap } from './boss.js';
import { HULLS, N, POINTS, STAGES, UNIT, along, clamp, createStand, ease, mix, standGate } from '../gen/warships/gate/rig.js';

const TAU = Math.PI * 2;
export const FIRE = Object.freeze({
  /** One wall, let go at `go`: from `narrow` to `wide` across its half, over `opens` s, at `speed`; one slice of it, `open` to each side of its middle and never less than `clear` to each side of that, is no fire, and turns. */
  wall: Object.freeze({ warns: 1.95, narrow: 520, wide: 830, hole: 20, opens: 0.62, speed: 427, from: 230, open: 0.36, clear: 60, turns: 0.3, ends: 9 }),
  /** Six arms from its rim, that turn with it: `root` to `root + long` from its middle, half as wide as `narrow` to `wide`, `high` of that thick, each bent back by `bend` radians for every 1,000 out. */
  arms: Object.freeze({ warns: 1.5, opens: 1.6, root: 545, long: 1150, narrow: 80, wide: 290, high: 0.36, bend: 1.25, off: 0.62, ends: 5.4 }),
  /** A bell from its rim: the hem falls to `deep`, draws shut like an iris under whoever is in it, and comes up through them. */
  lid: Object.freeze({ warns: 1.45, falls: 3.3, closes: 0.9, rises: 1.1, r: 720, flares: 40, from: 100, deep: 800, ends: 6.75 }),
  /** A floor and a ceiling of bursts: the slot between them closes from `high` to `low` (half its height) and rolls. */
  slot: Object.freeze({ warns: 1.3, lays: 0.7, half: 1150, high: 235, low: 90, shuts: 2.8, long: 2200, from: 150, ends: 4.6, rolls: 0.42, pace: 1.15 }),
  /** Its own face ablaze, from `r` to `r + wide` from its middle, `ahead` of it, till it has gone by (its fire says when: `ends`). */
  face: Object.freeze({ warns: 1.6, r: 285, wide: 480, ahead: 235, deep: 110, ends: 9 }),
  /** What its three warships fire at each other: three rivers, `half` as wide and `tall` as deep, from `off` before one's bow to as near the next's. */
  war: Object.freeze({ warns: 1.4, half: 28, tall: 120, off: 60, ends: 5.4 }),
  /** Fire that stands out of the rim of the hole, `r` from its middle: none inside. */
  hollow: Object.freeze({ warns: 2.3, r: 300, long: 2350, comes: 0.45, stands: 1.85, goes: 0.5, sways: 0 }),
  /** Fire out of the hole itself, in great rolls, `r` from its middle. Lit `sways` s after the hollow one, it sways as that one did. */
  filled: Object.freeze({ warns: 4.15, r: 190, long: 2350, comes: 0.4, stands: 1.4, goes: 0.5, sways: 4.2 }),
  /** The whole star: behind each spoke a fan of fire, `from` to `past` its point out, `back` radians deep at its point and `slim` of that at its foot; its ring burns too, from `hole`. */
  wheel: Object.freeze({ warns: 1.7, hole: 290, from: 440, past: 110, back: 0.6, slim: 0.6, ahead: 60, ends: 9 }),
  /** Six beams, one from the point of each horn and bow, `half` as wide, wrung till each goes by `waist` from their middle half way along; then it turns. */
  rope: Object.freeze({ warns: 1.4, wrings: 2.2, half: 38, waist: 390, ends: 5.7 }),
  /** What a horn has cut: a dished sheet, `from` to `reach` from its root, through `swing` s of it; it stands `burns` s from where it was cut. */
  cut: Object.freeze({ warns: 1.75, swing: 0.55, from: 330, reach: 800, burns: 2.4, ends: 4.7 }),
  /** A warship it throws, arc and all (gatebody.js throwArc): what burns is her hull, till she has gone by (`ends`). */
  ship: Object.freeze({ warns: 1.6, ends: 14 }),
  /** Its two wheels, `wide` apart as they stand and `meet` as they clap `shuts` s after their sign: a disc of fire on the face of each, from `hole` to `far`, `face` before its middle; and then a ring that goes out to `out` in `gone` s, `high` thick to each side. */
  mill: Object.freeze({ warns: 2.4, parts: 1.4, shuts: 2.2, hole: 290, far: 720, face: 230, meet: 480, out: 1650, gone: 1.7, high: 30, ends: 6.3 }),
  /** Pillars out of its plates, one every `every` s, `many` of them, each `shows` s after its plate glows: it stands `stands` s, `high` tall, `foot` wide at its foot and `head` at its top, from `from` before the ring's middle. */
  geysers: Object.freeze({ warns: 1.8, shows: 1.8, every: 0.2, many: 12, rises: 0.25, stands: 1.2, from: 125, high: 700, foot: 28, head: 66, ends: 5.4 }),
  /** The way it leaps, as wide as itself, `half`, till it is there (`ends`). */
  lane: Object.freeze({ warns: 2.6, half: 430, ends: 9 }),
  /** Six petals of fire that rise, curl over and come down all round it, each `half` radians to each side at its widest, and go round by `turns` a second. */
  petals: Object.freeze({ warns: 1.4, opens: 2.1, stands: 1.2, goes: 0.5, half: 0.41, turns: 0.2, ends: 5.2 }),
  /** Its dead ring come home: its arcs burn, `thick` to each side of its plane, as they come in from `warns` to `shut`; then it `bursts`, a ring of fire that dies `out` from it in `gone` s, `high` thick to each side. */
  whole: Object.freeze({ warns: 4.8, shut: 6.1, bursts: 7.4, thick: 165, ring: 410, from: 280, out: 1700, gone: 2, high: 100, ends: 9.4 }),
});
/** How a horn slashes: from `back` of whom it is at to `through` past them (radians), `dish` out of flat. */
export const CUT = Object.freeze({ back: -1.95, through: 1.75, dish: 0.3 });
/** What fires that go by where they were begun are given to be looked at by themselves (the debug light, a picture). */
export const SHOWN = Object.freeze({ ship: { long: 1500 }, lane: { long: 1500, far: 900, was: 860, wreck: null }, mill: { wide: 1400 }, geysers: { pillars: Float32Array.from({ length: 2 * FIRE.geysers.many }, (_, i) => { const k = i >> 1, a = -0.7 + 0.12 * k, r = 460 + 90 * Math.sin(k * 2.2); return r * (i % 2 ? Math.sin(a) : Math.cos(a)); }), laid: FIRE.geysers.many } });
/** Seconds the whole of `kind` takes. */
export const lasts = (kind) => { const f = FIRE[kind]; return f.ends ?? f.warns + f.comes + f.stands + f.goes; };

/** The middle of a barrel `d` ahead of the Gate at second `t`, into `out` ([across, up]): it sways as it stands, the more the farther. */
export function barrelMid(d, t, out) {
  const v = clamp(d / 2300);
  out[0] = 150 * v * Math.sin(t * 0.8 + v * 2);
  out[1] = 110 * v * Math.cos(t * 0.65 + v * 1.7);
  return out;
}
/** Where barrel `kind` burns at second `t`: from `out[0]` ahead of the Gate to `out[1]`; nothing while they are equal. */
export function barrelReach(kind, t, out) {
  const f = FIRE[kind], u = t - f.warns;
  out[1] = f.long * clamp(u / f.comes);
  out[0] = f.long * clamp((u - f.comes - f.stands) / f.goes);
  return out;
}
/** How far from its middle the hollow barrel's fire is, `d` ahead and `a` round it at second `t`. */
const hollowEdge = (a, d, t) => FIRE.hollow.r * (1 + 0.03 * Math.sin(a * 5 + d * 0.012 - t * 9));
/** …and the filled one's edge, `d` ahead, its head having come as far as `head`, `v` of the whole of it that burns along it. */
function filledEdge(a, d, v, head, t) {
  const f = FIRE.filled, w = d / f.long;
  return f.r * mix(0.72, 1, clamp(w * 6)) * (0.86 + 0.24 * rollOf(w, t)) * (1 + 0.09 * Math.sin(a * 3 + w * 16 - t * 6) + 0.05 * Math.sin(a * 7 - w * 40 + t * 9)) * (head < f.long ? 1 + 0.5 * clamp((v - 0.86) * 8) : 1);
}
/** Where the bows of its three warships are, awake, in the ring's frame (the world's units), and which two each river runs between. */
const BOWS = (() => { const stand = standGate(STAGES[1], createStand()); return HULLS.map((i) => { const { on, at } = POINTS[`point${i}`], e = stand[on].elements, [x, y, z] = at; return [0, 1, 2].map((r) => UNIT * (e[r] * x + e[4 + r] * y + e[8 + r] * z + e[12 + r])); }); })();
/** How far before the ring's middle its rivers run: ahead of its bows, so whoever is between them sees it before them and not beside them. */
export const WAR_DEEP = 170 - BOWS.reduce((sum, b) => sum + b[2] / 3, 0);
/** Each river: from, to, how long, and the way across it (out from the ring's middle), how far that is from the middle, and round. */
export const RIVERS = Object.freeze([[0, 1], [1, 2], [2, 0]].map(([i, j]) => {
  const [ax, ay] = BOWS[i], [bx, by] = BOWS[j], long = Math.hypot(bx - ax, by - ay), x = (bx - ax) / long, y = (by - ay) / long, side = ax * y - ay * x > 0 ? 1 : -1, nx = y * side, ny = -x * side;
  return Object.freeze({ ships: [i, j], ax, ay, x, y, long, nx, ny, far: ax * nx + ay * ny, round: Math.atan2(ny, nx) });
}));
/** How far from its middle the edge of the filled barrel is, `v` of the way along it at second `t`: it comes in rolls. */
export const rollOf = (v, t) => Math.max(0, 0.62 * Math.sin(v * 23 - t * 13) + 0.5 * Math.sin(v * 41.7 - t * 17 + 2) + 0.25 * Math.sin(v * 9.3 - t * 8)) ** 1.5;
/** Half how wide its open slice is `r` from the wall's middle, in radians. */
const sliceAt = (r) => Math.max(FIRE.wall.open, Math.asin(Math.min(1, FIRE.wall.clear / r)));
/** The wall at second `t`: how far ahead, how wide, and where the middle of its open slice is (radians round), into `out`. */
export function wallAt(t, out) {
  const f = FIRE.wall, u = Math.max(0, t - f.warns);
  out.ahead = f.from + f.speed * u;
  out.wide = mix(f.narrow, f.wide, clamp(u / f.opens));
  out.open = f.turns * t;
  out.burns = t > f.warns && t < f.ends;
  return out;
}
/** The slot at second `t`: half its height, how it is rolled, and how much of its length is laid, into `out`. */
export function slotAt(t, out) {
  const f = FIRE.slot, u = t - f.warns;
  out.high = mix(f.high, f.low, ease((u - 0.2) / f.shuts));
  out.roll = f.rolls * Math.sin((t - 0.6) * f.pace);
  out.laid = ease(u / f.lays);
  out.burns = u > 0 && t < f.ends;
  return out;
}

/** Its spokes unfolded, by arc: how far out and round each goes, from its root to its point (the ring's frame, the world's units), how wide it is, and how deep its point stands. */
const SPOKES = (() => {
  const stand = standGate(STAGES[2], createStand());
  return Array.from({ length: N }, (_, i) => {
    const { on, at } = POINTS[`point${i}`], e = stand[on].elements, place = (p) => [0, 1, 2].map((r) => UNIT * (e[r] * p[0] + e[4 + r] * p[1] + e[8 + r] * p[2] + e[12 + r]));
    const line = Array.from({ length: 13 }, (_, k) => { const v = k / 12, [x, y] = place(i % 2 ? along(66 * v) : at.map((c) => c * v)); return [Math.hypot(x, y), Math.atan2(y, x)]; });
    for (let k = 1; k < line.length; k++) line[k][1] -= TAU * Math.round((line[k][1] - line[k - 1][1]) / TAU);
    return Object.freeze({ line, far: line.at(-1)[0], round: line.at(-1)[1], deep: place(at)[2], wide: i % 2 ? 50 : 125 });
  });
})();
/** How far round spoke `i` is, `r` out. */
export function spokeAt(i, r) {
  const { line } = SPOKES[i];
  let k = 1;
  while (k < line.length - 1 && line[k][0] < r) k++;
  return mix(line[k - 1][1], line[k][1], clamp((r - line[k - 1][0]) / (line[k][0] - line[k - 1][0])));
}
/** …and how far round the back of the fan behind it is. */
export const fanBack = (i, r) => { const f = FIRE.wheel; return spokeAt(i, r) - f.back * mix(f.slim, 1, clamp((r - f.from) / (SPOKES[i].far + f.past - f.from))); };
/** How far the rope is wrung at second `t`, 0 to 1. */
const wrungAt = (t) => ease((t - FIRE.rope.warns) / FIRE.rope.wrings);
/** Beam `i` of the rope `deep` to its waist, `v` of the way along it at second `t`, into `out` ([x, y, z]). */
export function ropeAt(i, v, t, deep, out) {
  const { far, round, deep: z } = SPOKES[i], to = round + 2 * Math.acos(FIRE.rope.waist / far) * wrungAt(t);
  out[0] = far * mix(Math.cos(round), Math.cos(to), v);
  out[1] = far * mix(Math.sin(round), Math.sin(to), v);
  out[2] = mix(z, -2 * deep - z, v);
  return out;
}
/** The millstones `wide` apart at second `t`: how far apart they stand, and the ring that goes out from between them: its edge, how wide it is and how hot, into `out`. */
export function millAt(t, wide, out) {
  const f = FIRE.mill, u = clamp((t - f.warns) / f.shuts), age = (t - f.warns - f.shuts) / f.gone;
  out.off = t < f.warns ? wide * ease(t / f.parts) : mix(wide, f.meet, u ** 2.2);
  out.shut = age > 0;
  out.edge = mix(f.far, f.out, 1 - (1 - clamp(age)) ** 2.2);
  out.lit = age > 0 ? (1 - clamp(age)) ** 0.8 : ease((t - 0.8) / (f.warns - 0.8));
  return out;
}
/** Where a pillar is that is not (its place on each axis). */
export const NOWHERE = 1e5;
/** Pillar `k` of the geysers at second `t`: how tall it stands, 0 to 1, and how hot, into `out`. */
export function pillarAt(k, t, out) {
  const f = FIRE.geysers, age = t - f.shows - k * f.every;
  out.age = age;
  out.tall = age <= 0 ? 0 : 1 - (1 - clamp(age / f.rises)) ** 2;
  out.lit = age <= 0 ? 0 : 1 - ease((age - f.stands + 0.35) / 0.35);
  return out;
}
const pillarWide = (v) => mix(FIRE.geysers.foot, FIRE.geysers.head, v ** 0.8);
/** How far out a petal has grown at second `t`, 0 to 1, and how hot it is, into `out`. */
export function petalsAt(t, out) {
  const f = FIRE.petals, u = t - f.warns;
  out.out = ease(u / f.opens);
  out.lit = u <= 0 ? 0 : 1 - ease((u - f.opens - f.stands) / f.goes);
  return out;
}
/** The line a petal grows along, `v` of the way: how far out from its axis, and how far before the heart, into `out`. */
const PETAL = [[190, 60], [260, 900], [1050, 1080], [1330, -120]];
export function petalLine(v, out) {
  const a = (1 - v) ** 3, b = 3 * (1 - v) ** 2 * v, c = 3 * (1 - v) * v * v, d = v ** 3;
  for (let i = 0; i < 2; i++) out[i] = a * PETAL[0][i] + b * PETAL[1][i] + c * PETAL[2][i] + d * PETAL[3][i];
  return out;
}
/** Half how wide it is there, in radians. */
const petalWide = (v) => FIRE.petals.half * Math.sin(Math.PI * clamp(0.16 + v * 0.84)) ** 0.6;
/** Its ring, whole again, at second `t`: how far out its fire's edge is, where it begins, and how hot it is, into `out`. */
export function wholeAt(t, out) {
  const f = FIRE.whole, age = (t - f.bursts) / f.gone;
  out.burst = age > 0;
  out.edge = age > 0 ? mix(620, f.out, 1 - (1 - clamp(age)) ** 2) : mix(480, 620, ease((t - f.shut) / (f.bursts - f.shut)));
  out.from = age > 0 ? out.edge * mix(0.45, 0.64, clamp(age * 3)) : f.from;
  out.lit = age > 0 ? (1 - clamp(age)) ** 0.7 : 0.75 * ease((t - f.shut) / (f.bursts - f.shut));
  return out;
}

/** How far round its slash a horn is at second `t` of its cut. */
export const cutEdge = (t) => mix(CUT.back, CUT.through, ease((t - FIRE.cut.warns) / FIRE.cut.swing));
/** How long ago, at second `t`, a horn went by `a` round its slash; under 0: not yet. */
const cutAge = (a, t) => t - FIRE.cut.warns - FIRE.cut.swing * (0.5 - Math.sin(Math.asin(1 - 2 * clamp((a - CUT.back) / (CUT.through - CUT.back))) / 3));
/** The way a horn points `a` round its slash, in its cut's frame, into `out` (a Vector3). */
export const cutArm = (a, out) => out.set(Math.cos(CUT.dish) * Math.sin(a), Math.sin(CUT.dish), -Math.cos(CUT.dish) * Math.cos(a));

/** Arm fire at second `t`, out by `ends`: how far out from its root it is, 0 to 1, and how much of it burns, into `out`. */
export function armsAt(t, out, ends = FIRE.arms.ends) {
  const f = FIRE.arms;
  out.out = ease((t - f.warns) / f.opens);
  out.lit = 1 - ease((t - ends + 0.5) / 0.5);
  return out;
}
/** Half how wide an arm is `v` of the way along it. */
const armWide = (v) => mix(FIRE.arms.narrow, FIRE.arms.wide, v);
/** The middle of arm `i` as far out as `r`: radians round. */
const armRound = (i, r) => i * (TAU / 6) + FIRE.arms.off - ((r - FIRE.arms.root) / 1000) * FIRE.arms.bend;
/** The lid at second `t`, its hem to fall `deep`: how deep the hem is, and how wide the hole in the floor under it, into `out`. */
export function lidAt(t, deep, out) {
  const f = FIRE.lid, u = t - f.warns, up = (u - f.falls - f.closes) / f.rises;
  out.deep = up > 0 ? mix(deep, f.from, clamp(up)) : f.from + (deep - f.from) * clamp(u / f.falls) ** 1.15;
  out.hole = (f.r + f.flares) * (1 - ease((u - f.falls) / f.closes));
  out.burns = u > 0 && up < 1;
  return out;
}

const _on = [0, 0, 0], _to = [0, 0, 0], _mill = {}, _pillar = {}, _petals = {}, _whole = {};
const PILLARS = 7; // pillars that stand at once, at most
const _mid = [0, 0], _reach = [0, 0], _wall = {}, _slot = {}, _arms = {}, _lid = {};
/**
 * Each fire's sheets, for the drawing: `cols` by `rows` corners, and `lay(u, v, t, out)` putting corner `u`, `v` (each 0 to 1; `v` along what
 * it flows) at second `t` (of fire `f`, for one that is not always the same) into `out`: its place, its heat, and where it is in the fire's grain [along, across] (`across` whole at both ends of a ring).
 * `core`: how much hotter it is where the eye looks into it square. `front`: a tube, of which only the near side is drawn. `side`: +1 a floor, -1 a ceiling. `strip`: so many columns are one ribbon, and there is nothing between it and the next.
 */
export const SHEETS = Object.freeze({
  hollow: [{ cols: 41, rows: 36, core: 0, lay(u, v, t, out) {
    const f = FIRE.hollow; barrelReach('hollow', t, _reach);
    const d = mix(_reach[0], _reach[1], v), a = u * TAU, r = hollowEdge(a, d, t); barrelMid(d, t + f.sways, _mid);
    const ends = (_reach[1] < f.long && v === 1) || (_reach[0] > 0 && v === 0) ? 0 : 1;
    out[0] = _mid[0] + Math.cos(a) * r; out[1] = _mid[1] + Math.sin(a) * r; out[2] = -d;
    out[3] = ends * (v === 1 ? 0 : 1) * (0.75 + 0.5 * Math.max(0, Math.sin(d * 0.0091 - t * 15)));
    out[4] = d / 420; out[5] = u * 4;
  } }],
  filled: [{ cols: 41, rows: 56, core: 2, lay(u, v, t, out) {
    const f = FIRE.filled; barrelReach('filled', t, _reach);
    const d = mix(_reach[0], _reach[1], v), w = d / f.long, a = u * TAU, lap = rollOf(w, t); barrelMid(d, t + f.sways, _mid);
    const r = filledEdge(a, d, v, _reach[1], t);
    out[0] = _mid[0] + Math.cos(a) * r; out[1] = _mid[1] + Math.sin(a) * r; out[2] = -d;
    out[3] = (v === 1 ? 0 : _reach[0] > 0 ? clamp(v * 4.2) : 1) * (0.72 + 0.55 * lap);
    out[4] = d / 420; out[5] = u * 3;
  } }],
  wall: [{ cols: 65, rows: 11, core: 0, lay(u, v, t, out) {
    const f = FIRE.wall, w = wallAt(t, _wall), r = mix(f.hole, w.wide, v), half = sliceAt(r), a = w.open + half + u * (TAU - 2 * half);
    const lip = Math.min(1, Math.min(u, 1 - u) * (TAU - 2 * half) * r / 26); // bright and sharp along the slice
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -w.ahead - 14 * Math.sin(v * 9 - t * 5);
    out[3] = (v === 1 || !w.burns ? 0 : 1) * (0.8 + 0.35 * v + 1.1 * (1 - lip));
    out[4] = r / 330; out[5] = (a - w.open) * 1.2;
  } }],
  arms: [0, 1].map((stands) => ({ cols: 30, rows: 24, strip: 5, core: 0, lay(u, v, t, out, fire) { // each arm a flat ribbon and one that stands on it
    const f = FIRE.arms, a = armsAt(t, _arms, fire?.ends), c = Math.round(u * 29), i = Math.floor(c / 5), e = (c % 5) / 2 - 1, r = f.root + f.long * v * a.out, w = armWide(v * a.out), q = armRound(i, r), slant = Math.atan(r * f.bend / 1000), C = Math.cos(q - slant), S = Math.sin(q - slant);
    out[0] = Math.cos(q) * r + (stands ? 0 : S * e * w); out[1] = Math.sin(q) * r - (stands ? 0 : C * e * w); out[2] = stands ? e * w * f.high * 1.25 : 0;
    out[3] = (a.out > 0 ? a.lit : 0) * [0, 0.8, 1.4, 0.8, 0][c % 5] * (1 - v) ** 0.45;
    out[4] = r / 260 + i * 0.37; out[5] = e * 0.3 + stands * 0.5;
  } })),
  lid: [{ cols: 65, rows: 22, core: 0, lay(u, v, t, out, fire) {
    const f = FIRE.lid, s = lidAt(t, fire?.deep ?? f.deep, _lid), a = u * TAU, down = clamp(v / 0.55), over = clamp((v - 0.55) / 0.45), long = s.deep - f.from;
    const r = over > 0 ? mix(f.r + f.flares, s.hole, over) : f.r + f.flares * down;
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -f.from - long * down - (over > 0 && over < 1 ? 10 * Math.sin(a * 6 + r * 0.02 - t * 5) : 0);
    out[3] = (s.burns ? 1 : 0) * (0.62 + 0.8 * clamp((down - 0.75) / 0.2)) * (over > 0 && s.hole > 1 ? 1 + 0.5 * over ** 6 : 1);
    out[4] = over > 0 ? (f.from + long + (f.r - r)) / 330 : (f.from + long * down) / 330; out[5] = u * 6;
  } }],
  face: [{ cols: 49, rows: 8, core: 0, lay(u, v, t, out, fire) {
    const f = FIRE.face, k = ease((t - 0.7) / 0.9) * (1 - ease((t - (fire?.ends ?? f.ends) + 0.6) / 0.6)), a = u * TAU, r = f.r + f.wide * k * v * (1 + 0.05 * v * Math.sin(a * 9 + t * 5));
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -f.ahead - 30 * v * Math.sin(a * 5 - t * 6);
    out[3] = k * (v === 1 ? 0 : 1.25 * (1 - v) ** 0.6);
    out[4] = r / 300; out[5] = u * 5;
  } }],
  war: RIVERS.map((w, n) => ({ cols: 10, rows: 30, strip: 5, core: 0, hue: n === 1 ? 0x58a8ff : 0xff7a2a, lay(u, v, t, out, fire) { // each a ribbon across and one that stands on it
    const f = FIRE.war, c = Math.round(u * 9), stands = c > 4, e = (c % 5) / 2 - 1, d = f.off + (w.long - 2 * f.off) * v, on = (fire?.rivers?.[n] ?? true) ? ease((t - f.warns) / 0.25) * (1 - ease((t - f.ends + 0.4) / 0.4)) : 0;
    const off = stands ? 0 : e * f.half * 1.2;
    out[0] = w.ax + w.x * d + w.nx * off; out[1] = w.ay + w.y * d + w.ny * off; out[2] = -WAR_DEEP + (stands ? e * f.tall * 1.15 : 0);
    out[3] = on * [0, 0.9, 1.3, 0.9, 0][c % 5] * (0.75 + 0.7 * Math.max(0, Math.sin(d * 0.05 - t * 26)));
    out[4] = d / 260; out[5] = e * 0.4 + (stands ? 0.5 : 0);
  } })),
  slot: [1, -1].map((side) => ({ cols: 33, rows: 28, core: 0, lay(u, v, t, out) {
    const f = FIRE.slot, s = slotAt(t, _slot), x = u * 2 - 1, d = f.from + f.long * v * s.laid, off = -side * (s.high + 16 * Math.sin(x * 9 - d * 0.012 + t * 3) + 82 * Math.abs(x) ** 3), across = x * f.half, c = Math.cos(s.roll), q = Math.sin(s.roll);
    out[0] = across * c - off * q; out[1] = across * q + off * c; out[2] = -d;
    out[3] = (s.burns ? 1 - ease((t - f.ends + 0.4) / 0.4) : 0) * (1 - x ** 8) * (v === 1 ? 0 : 1) * (0.95 + 0.25 * Math.sin(t * 11 - d * 0.02));
    out[4] = d / 330 + side; out[5] = across / 330;
  } })),
  wheel: [{ cols: 78, rows: 9, strip: 13, core: 0, lay(u, v, t, out, fire) { // a fan behind each spoke, hottest at it; `v` out along it
    const f = FIRE.wheel, c = Math.round(u * 77), i = Math.floor(c / 13), e = (c % 13) / 12, on = fire?.spokes?.[i] ?? true, r = mix(f.from, SPOKES[i].far + f.past, v), a = mix(fanBack(i, r), spokeAt(i, r) + 20 / r, e);
    const k = ease((t - 0.2) / (f.warns - 0.2)) * (1 - ease((t - (fire?.ends ?? f.ends) + 0.6) / 0.6));
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -f.ahead - 24 * Math.sin(e * 9 + t * 6);
    out[3] = on ? k * (v === 1 ? 0 : 1) * (e === 1 ? 0 : 0.7 + 0.75 * e ** 2 + (e === 0 ? 0.7 : 0)) : 0;
    out[4] = (1 - e) * 1.6 + i * 0.4; out[5] = r / 300;
  } }],
  rope: [[[1, 3, 5], 0x62e63c], [[0], 0xff7a2a], [[2, 4], 0x58a8ff]].map(([arcs, hue]) => ({ cols: 5 * arcs.length, rows: 25, strip: 5, core: 0, hue, lay(u, v, t, out, fire) { // each beam a flat ribbon square to the way it is wrung
    const f = FIRE.rope, c = Math.round(u * (5 * arcs.length - 1)), i = arcs[Math.floor(c / 5)], e = (c % 5) / 2 - 1, deep = fire?.deep ?? 1000;
    ropeAt(i, 0, t, deep, _on); ropeAt(i, 1, t, deep, _to);
    const x = _to[0] - _on[0], y = _to[1] - _on[1], z = _to[2] - _on[2], long = Math.sqrt(x * x + y * y), w = e * f.half * 1.25, a = SPOKES[i].round, sx = long > 1 ? -y / long : -Math.sin(a), sy = long > 1 ? x / long : Math.cos(a);
    out[0] = _on[0] + x * v + sx * w; out[1] = _on[1] + y * v + sy * w; out[2] = _on[2] + z * v;
    out[3] = (fire?.spokes?.[i] ?? true) ? ease((t - f.warns) / 0.15) * (1 - ease((t - f.ends + 0.3) / 0.3)) * [0, 1.5, 2.1, 1.5, 0][c % 5] : 0;
    out[4] = v * deep / 160; out[5] = e * 0.3 + i * 0.17;
  } })),
  cut: [{ cols: 14, rows: 45, core: 0, lay(u, v, t, out) { // `v` along the slash as far as it has come
    const f = FIRE.cut, edge = cutEdge(t), a = mix(CUT.back, edge, v), r = mix(f.from, f.reach, u), age = cutAge(a, t);
    out[0] = Math.cos(CUT.dish) * Math.sin(a) * r; out[1] = Math.sin(CUT.dish) * r; out[2] = -Math.cos(CUT.dish) * Math.cos(a) * r;
    out[3] = t <= f.warns || age < 0 && v < 1 ? 0 : (1 - ease((age - f.burns + 0.5) / 0.5)) * (0.55 + 0.7 * Math.exp(-age * 5)) * ACROSS[Math.round(u * 13)] * clamp(v * 8);
    out[4] = r / 420 + a * 0.5; out[5] = a * 1.4;
  } }],
  ship: [],
  mill: [0, 1].map((back) => ({ cols: 49, rows: 8, core: 0, lay(u, v, t, out, fire) { // a disc on the face of each; and then, of the first, the ring that goes out
    const f = FIRE.mill, m = millAt(t, fire?.wide ?? 1400, _mill), a = u * TAU, r = m.shut ? mix(m.edge * 0.72, m.edge, v) : mix(f.hole, mix(f.hole, f.far, m.lit), v), open = inGap(a, fire?.gone, fire?.rolls ?? 0, 0);
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -(m.shut ? f.meet / 2 : back ? m.off - f.face : f.face) - 12 * v * Math.sin(a * 7 + t * 5);
    out[3] = (m.shut ? (back ? 0 : 1.35 * m.lit * (0.5 + v)) : open ? 0 : m.lit * (1.35 - 0.75 * v)) * (v === 1 || (m.shut && v === 0) ? 0 : 1);
    out[4] = r / 320 + back; out[5] = u * 5;
  } })),
  geysers: [{ cols: PILLARS * 9, rows: 9, strip: 9, front: true, core: 0, lay(u, v, t, out, fire) { // each a tube that widens as it goes up; the last to be lit has the place of the first
    const f = FIRE.geysers, c = Math.round(u * (PILLARS * 9 - 1)), n = Math.floor(c / 9), a = ((c % 9) / 8) * TAU, k = pillarIn(n, t), s = pillarAt(k, t, _pillar), at = fire?.pillars, w = pillarWide(v * s.tall) * (1 + (0.1 + 0.12 * v) * Math.sin(a * 3 + v * 9 - t * 9) + 0.5 * (1 - v) ** 6), lean = 26 * v * v * Math.sin(t * 5 + k * 2);
    out[0] = (at ? at[2 * k] : 0) + Math.cos(a) * w + lean; out[1] = (at ? at[2 * k + 1] : 0) + Math.sin(a) * w; out[2] = -f.from - f.high * v * s.tall * (1 + 0.07 * v * Math.sin(a * 2 + t * 11));
    out[3] = (at && k < f.many && at[2 * k] < NOWHERE ? s.lit : 0) * (v === 1 ? 0 : 1.7 - 1.05 * v);
    out[4] = v * 2.2 + k * 0.37; out[5] = ((c % 9) / 8) * 2;
  } }],
  lane: [{ cols: 18, rows: 14, strip: 3, core: 0, lay(u, v, t, out, fire) { // six lines along it, that burn thicker as it comes
    const f = FIRE.lane, c = Math.round(u * 17), a = (Math.floor(c / 3) / 6) * TAU, e = (c % 3) - 1, long = fire?.long ?? 1800, gone = fire?.far ?? 0, k = ease(t / 0.4) * (0.7 + 0.5 * ease(t / f.warns)) * (1 - ease((t - (fire?.ends ?? f.ends) + 0.3) / 0.3)), w = 5 + 9 * ease(t / f.warns);
    out[0] = Math.cos(a) * f.half - Math.sin(a) * e * w; out[1] = Math.sin(a) * f.half + Math.cos(a) * e * w; out[2] = -mix(Math.min(gone, long), long, v * ease(t / 0.5));
    out[3] = k * (e === 0 ? 2.1 : 0);
    out[4] = v * 3; out[5] = e * 0.2 + c * 0.13;
  } }],
  petals: [0xff7a2a, 0xff2a20].map((hue, odd) => ({ hue, cols: 27, rows: 17, strip: 9, core: 0, lay(u, v, t, out) { // gold and crimson by turns, so that each is told from the next
    const f = FIRE.petals, s = petalsAt(t, _petals), c = Math.round(u * 26), j = 2 * Math.floor(c / 9) + odd, e = (c % 9) / 4 - 1, w = v * s.out, a = j * (TAU / 6) + f.turns * t + e * petalWide(w);
    petalLine(w, _to);
    out[0] = Math.cos(a) * _to[0]; out[1] = Math.sin(a) * _to[0]; out[2] = -_to[1] - 60 * (1 - e * e) * w;
    out[3] = s.lit * (Math.abs(e) === 1 || v === 1 ? 0 : 1 + 0.7 * e ** 4) * (0.9 + 0.6 * clamp((v - 0.8) / 0.2)) * (1 - 0.15 * w);
    out[4] = w * 3.4 + j * 0.31; out[5] = e * 0.7 + j * 0.17;
  } })),
  whole: [{ cols: 65, rows: 9, core: 0, lay(u, v, t, out, fire) {
    const w = wholeAt(t, _whole), a = u * TAU, r = mix(w.from, w.edge, v) * (1 + 0.03 * v * Math.sin(a * 11 + t * 4));
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -20 * v * Math.sin(a * 5 - t * 6) - (w.burst ? 0 : 140);
    out[3] = w.lit * (v === 1 || v === 0 || inGap(a, fire?.gone, 0, 0) ? 0 : 0.95 + 0.9 * v);
    out[4] = r / 330; out[5] = u * 7;
  } }],
});
/** A warship gone from the outer wheel leaves so much of it dark to each side of where her arc's middle was. */
const MILL_GAP = 0.5;
/** Whether angle `a` is in such a gap, one round each of `gone` and `rolls` on, `less` in from its edges. */
export function inGap(a, gone, rolls, less) {
  if (gone) for (let k = 0; k < gone.length; k++) if (apart(a, gone[k] + rolls) < MILL_GAP - less) return true;
  return false;
}
/** Which pillar is drawn in place `n` at second `t`: the last lit of those that take it by turns. */
const pillarIn = (n, t) => { const f = FIRE.geysers, last = Math.min(f.many - 1, Math.floor((t - f.shows) / f.every)); return n + PILLARS * Math.max(0, Math.floor((last - n) / PILLARS)); };
/** How hot a cut is across it, from the horn's root to its point. */
const ACROSS = [0, 1.25, 0.95, 0.75, 0.66, 0.62, 0.62, 0.66, 0.75, 0.95, 1.5, 2, 1.1, 0];

// ---------- what they burn ----------

/** How far angle `a` is from `b`, either way round. */
const apart = (a, b) => Math.abs((((a - b + Math.PI) % TAU) + TAU) % TAU - Math.PI);
/** How long [x, y] is (Math.hypot makes an array of what it is given). */
const lengthOf = (x, y) => Math.sqrt(x * x + y * y);
const THICK = 14; // a sheet of fire is so thick to each side
/** Whether fire `f` of each kind burns a ship `r` wide at `p` in its frame, `dt` after it was last asked: as it is drawn, no more. */
export const BURNS = Object.freeze({
  wall({ t }, p, r, dt) {
    const w = wallAt(t, _wall), d = -p.z, far = lengthOf(p.x, p.y);
    if (!w.burns || d > w.ahead + THICK + r || d < w.ahead - FIRE.wall.speed * dt - THICK - r || far > w.wide + r || far + r < FIRE.wall.hole) return false;
    const c = Math.cos(w.open), s = Math.sin(w.open), along = p.x * c + p.y * s, aside = Math.abs(p.y * c - p.x * s);
    return along < 0 || (FIRE.wall.clear - aside < r && along * Math.sin(FIRE.wall.open) - aside * Math.cos(FIRE.wall.open) < r); // in neither its cut nor its cone
  },
  arms({ t, ends }, p, r) {
    const f = FIRE.arms, a = armsAt(t, _arms, ends), far = lengthOf(p.x, p.y), v = (far - f.root) / f.long;
    if (a.out <= 0 || a.lit < 0.3 || far < f.root - r || v > a.out) return false;
    const w = 0.8 * armWide(v), high = w * f.high + r, turn = armRound(0, far), slant = Math.cos(Math.atan(far * f.bend / 1000)), step = TAU / 6;
    if (Math.abs(p.z) > high) return false;
    const off = apart((((Math.atan2(p.y, p.x) - turn) % step) + step + step / 2) % step, step / 2) * far * slant;
    return (off / (w + r)) ** 2 + (p.z / high) ** 2 < 1;
  },
  lid({ t, deep }, p, r, dt) {
    const f = FIRE.lid, d = -p.z, far = lengthOf(p.x, p.y), was = lidAt(t - dt, deep ?? f.deep, _lid).deep, s = lidAt(t, deep ?? f.deep, _lid);
    if (!s.burns) return false;
    if (d > f.from && d < s.deep && Math.abs(far - f.r - f.flares * (d - f.from) / Math.max(1, s.deep - f.from)) < THICK + r) return true;
    return far > s.hole - r && far < f.r + f.flares && d > Math.min(was, s.deep) - THICK - r && d < Math.max(was, s.deep) + THICK + r && s.hole < f.r + f.flares - 1;
  },
  hollow({ t }, p, r) {
    const f = FIRE.hollow, d = -p.z;
    barrelReach('hollow', t, _reach);
    if (d < _reach[0] || d > _reach[1]) return false;
    barrelMid(d, t + f.sways, _mid);
    const x = p.x - _mid[0], y = p.y - _mid[1];
    return Math.abs(lengthOf(x, y) - hollowEdge(Math.atan2(y, x), d, t)) < THICK + r;
  },
  filled({ t }, p, r) {
    const f = FIRE.filled, d = -p.z;
    barrelReach('filled', t, _reach);
    if (d < _reach[0] || d > _reach[1]) return false;
    barrelMid(d, t + f.sways, _mid);
    const x = p.x - _mid[0], y = p.y - _mid[1];
    return lengthOf(x, y) < filledEdge(Math.atan2(y, x), d, (d - _reach[0]) / Math.max(1, _reach[1] - _reach[0]), _reach[1], t) + r;
  },
  /** Its face; or, half as hard, its petals as they shut: `door` is how open they are. */
  face({ t, ends, door }, p, r) {
    const f = FIRE.face, far = lengthOf(p.x, p.y);
    if (t > ends - 0.3 || p.z > 150 || p.z < -f.ahead - r) return 0;
    if (far > f.r - r) return far < f.r + f.wide + r ? 1 : 0;
    return Math.abs(p.z) < 90 && far > 270 - 260 * Math.cos(1.72 * door) - r ? 0.5 : 0;
  },
  war({ t, rivers }, p, r) {
    const f = FIRE.war;
    if (t > f.ends - 0.2 || Math.abs(p.z + WAR_DEEP) > f.tall + r) return false;
    for (let n = 0; n < RIVERS.length; n++) {
      const w = RIVERS[n], along = (p.x - w.ax) * w.x + (p.y - w.ay) * w.y;
      if ((rivers?.[n] ?? true) && along > f.off && along < w.long - f.off && Math.abs(p.x * w.nx + p.y * w.ny - w.far) < f.half + r) return true;
    }
    return false;
  },
  /** In the bursts over it or under it: from the sheet as it is drawn, and so far out as they go off. */
  slot({ t }, p, r) {
    const f = FIRE.slot, s = slotAt(t, _slot), c = Math.cos(s.roll), q = Math.sin(s.roll), x = (p.x * c + p.y * q) / f.half, off = Math.abs(p.y * c - p.x * q), d = -p.z;
    if (!s.burns || Math.abs(x) > 0.94 || d < f.from || d > f.from + f.long * s.laid) return false;
    const from = s.high + 16 * Math.sin(x * 9 - d * 0.012 + t * 3) + 82 * Math.abs(x) ** 3;
    return off > from - r && off < from + 110;
  },
  /** Its ring, its spokes and the fans behind them, as they go by. */
  wheel({ t, ends, spokes }, p, r) {
    const f = FIRE.wheel, far = lengthOf(p.x, p.y);
    if (t > ends - 0.3 || Math.abs(p.z + f.ahead) > THICK + r + 8 || far < f.hole - r) return false;
    if (far < 540) return true;
    const a = Math.atan2(p.y, p.x), near = r / far;
    for (let i = 0; i < N; i++) {
      if (!(spokes?.[i] ?? true) || far > SPOKES[i].far + f.past + r) continue;
      const to = spokeAt(i, far) + (far < SPOKES[i].far ? 0.6 * SPOKES[i].wide / far : 0), back = to - fanBack(i, far), off = (((to + near - a) % TAU) + TAU) % TAU;
      if (off < back + 2 * near) return true;
    }
    return false;
  },
  rope({ t, spokes, deep }, p, r) {
    const f = FIRE.rope;
    if (t > f.ends - 0.15) return false;
    for (let i = 0; i < N; i++) {
      if (!(spokes?.[i] ?? true)) continue;
      ropeAt(i, 0, t, deep, _on); ropeAt(i, 1, t, deep, _to);
      const x = _to[0] - _on[0], y = _to[1] - _on[1], z = _to[2] - _on[2], X = p.x - _on[0], Y = p.y - _on[1], Q = p.z - _on[2], v = clamp((X * x + Y * y + Q * z) / (x * x + y * y + z * z));
      if ((X - x * v) ** 2 + (Y - y * v) ** 2 + (Q - z * v) ** 2 < (f.half + r) ** 2) return true;
    }
    return false;
  },
  /** The horn as it goes by; or, half as hard, what it has cut. */
  cut({ t }, p, r, dt) {
    const f = FIRE.cut, far = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z);
    if (far < f.from - r || far > f.reach + r) return 0;
    const off = far * Math.abs(Math.sin(Math.asin(p.y / far) - CUT.dish)), a = Math.atan2(p.x, -p.z), age = a > CUT.back && a < CUT.through ? cutAge(a, t) : -1;
    if (age < 0) return 0;
    if (age < dt + 0.02) return off < 26 + r ? 1 : 0;
    return age < f.burns - 0.25 && off < THICK + r ? 0.5 : 0;
  },
  /** Her hull, as it stands. */
  ship: ({ body, ends }, p, r, dt, at) => ends === undefined && body !== undefined && hullGap(body, at, r + 12) < r + 12,
  /** Between its faces as they shut; or, not half as hard, in the ring that goes out from there. */
  mill({ t, wide, gone, rolls }, p, r, dt) {
    const f = FIRE.mill, far = lengthOf(p.x, p.y), m = millAt(t, wide, _mill), d = -p.z;
    if (m.shut) return m.lit > 0.2 && far > 0.72 * m.edge - r && far < m.edge + r && Math.abs(d - f.meet / 2) < f.high + r ? 0.4 : 0;
    if (far < f.hole - r || far > f.far + r) return 0;
    const was = millAt(t - dt, wide, _mill).off, near = THICK + r, shift = (was - millAt(t, wide, _mill).off) / 2; // (it comes on itself by half of what they close)
    if (Math.abs(d - f.face - shift / 2) > near + shift && Math.abs(d - was + f.face + shift / 2) > near + shift) return 0;
    const a = Math.atan2(p.y, p.x);
    return inGap(a, gone, rolls, near / far) ? 0 : 1;
  },
  geysers({ t, pillars }, p, r) {
    const f = FIRE.geysers, up = -p.z - f.from;
    if (up < -40 || up > f.high + r) return false;
    for (let k = 0; k < f.many; k++) {
      const s = pillarAt(k, t, _pillar);
      if (s.age <= 0) return false;
      if (s.lit > 0.3 && up < f.high * s.tall + r && lengthOf(p.x - pillars[2 * k], p.y - pillars[2 * k + 1]) < pillarWide(clamp(up / f.high)) + r) return true;
    }
    return false;
  },
  /** Itself, as it goes by: from where it was, `was`, to where it is, `far`. */
  lane: ({ far, was }, p, r) => far > was && lengthOf(p.x, p.y) < FIRE.lane.half + r && -p.z > was - 130 - r && -p.z < far + 130 + r,
  petals({ t }, p, r) {
    const f = FIRE.petals, s = petalsAt(t, _petals), far = lengthOf(p.x, p.y), d = -p.z;
    if (s.lit < 0.4 || far > 1400 || d < -200 || d > 1000) return false;
    const off = apart(((Math.atan2(p.y, p.x) - f.turns * t) % (TAU / 6) + TAU / 6 + TAU / 12) % (TAU / 6), TAU / 12);
    for (let k = 0; k <= 32; k++) {
      const v = k / 32 * s.out;
      petalLine(v, _to);
      if (lengthOf(far - _to[0], d - _to[1] - 30 * v) < 34 + r && off < petalWide(v) + 0.5 * r / far) return true;
    }
    return false;
  },
  /** An arc of its ring on its way home; or what goes out as it bursts, less hard by what it has thrown (`less`). */
  whole({ t, body, less, gone }, p, r, dt, at) {
    const f = FIRE.whole;
    if (t < f.shut) return Math.abs(p.z) < f.thick + r && hullGap(body, at, r + 12) < r + 12 ? 1 : 0;
    const w = wholeAt(t, _whole), far = lengthOf(p.x, p.y);
    return w.burst && w.lit > 0.15 && far > w.from - r && far < w.edge + r && Math.abs(p.z) < f.high + r && !inGap(Math.atan2(p.y, p.x), gone, 0, r / far) ? less : 0;
  },
});
