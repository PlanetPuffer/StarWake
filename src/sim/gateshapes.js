// What the Gate's great fires are shaped like: pure sums the sim's hits and the drawn sheets (render/gatefire.js) both read, so what
// is seen is what burns. A fire is `{ kind, t, at, turn }` (gatefight.js `ai.fire`), `t` its age in seconds; its frame has the Gate's
// middle at 0 as it was lit, and what it is fired at down -Z. Lengths are the world's units.
import { clamp, ease, mix } from '../gen/warships/gate/rig.js';

const TAU = Math.PI * 2;
export const FIRE = Object.freeze({
  /** One wall, let go at `go`: from `narrow` to `wide` across its half, over `opens` s, at `speed`; one slice of it, `open` to each side of its middle, is no fire, and turns. */
  wall: Object.freeze({ warns: 1.7, narrow: 520, wide: 830, hole: 20, opens: 0.62, speed: 427, from: 230, open: 0.27, turns: 0.3, ends: 9 }),
  /** A floor and a ceiling of bursts: the slot between them closes from `high` to `low` (half its height) and rolls. */
  slot: Object.freeze({ warns: 1.1, lays: 0.7, half: 1150, high: 230, low: 62, shuts: 2.2, long: 2200, from: 150, ends: 4.6, rolls: 0.5, pace: 1.15 }),
  /** Fire that stands out of the rim of the hole, `r` from its middle: none inside. */
  hollow: Object.freeze({ warns: 1.2, r: 300, long: 2350, comes: 0.45, stands: 1.85, goes: 0.5, sways: 0 }),
  /** Fire out of the hole itself, in great rolls, `r` from its middle. Lit `sways` s after the hollow one, it sways as that one did. */
  filled: Object.freeze({ warns: 2, r: 190, long: 2350, comes: 0.4, stands: 1.4, goes: 0.5, sways: 3.3 }),
});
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
/** How far from its middle the edge of the filled barrel is, `v` of the way along it at second `t`: it comes in rolls. */
export const rollOf = (v, t) => Math.max(0, 0.62 * Math.sin(v * 23 - t * 13) + 0.5 * Math.sin(v * 41.7 - t * 17 + 2) + 0.25 * Math.sin(v * 9.3 - t * 8)) ** 1.5;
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

const _mid = [0, 0], _reach = [0, 0], _wall = {}, _slot = {};
/**
 * Each fire's sheets, for the drawing: `cols` by `rows` corners, and `lay(u, v, t, out)` putting corner `u`, `v` (each 0 to 1; `v` along what
 * it flows) at second `t` into `out`: its place, its heat, and where it is in the fire's grain [along, across] (`across` whole at both ends of a ring).
 * `core`: how much hotter it is where the eye looks into it square. `side`: +1 a floor, -1 a ceiling.
 */
export const SHEETS = Object.freeze({
  hollow: [{ cols: 41, rows: 36, core: 0, lay(u, v, t, out) {
    const f = FIRE.hollow; barrelReach('hollow', t, _reach);
    const d = mix(_reach[0], _reach[1], v), a = u * TAU, r = f.r * (1 + 0.03 * Math.sin(a * 5 + d * 0.012 - t * 9)); barrelMid(d, t + f.sways, _mid);
    const ends = (_reach[1] < f.long && v === 1) || (_reach[0] > 0 && v === 0) ? 0 : 1;
    out[0] = _mid[0] + Math.cos(a) * r; out[1] = _mid[1] + Math.sin(a) * r; out[2] = -d;
    out[3] = ends * (v === 1 ? 0 : 1) * (0.75 + 0.5 * Math.max(0, Math.sin(d * 0.0091 - t * 15)));
    out[4] = d / 420; out[5] = u * 4;
  } }],
  filled: [{ cols: 41, rows: 56, core: 2, lay(u, v, t, out) {
    const f = FIRE.filled; barrelReach('filled', t, _reach);
    const d = mix(_reach[0], _reach[1], v), w = d / f.long, a = u * TAU, lap = rollOf(w, t); barrelMid(d, t + f.sways, _mid);
    const r = f.r * mix(0.72, 1, clamp(w * 6)) * (0.86 + 0.24 * lap) * (1 + 0.09 * Math.sin(a * 3 + w * 16 - t * 6) + 0.05 * Math.sin(a * 7 - w * 40 + t * 9)) * (_reach[1] < f.long ? 1 + 0.5 * clamp((v - 0.86) * 8) : 1);
    out[0] = _mid[0] + Math.cos(a) * r; out[1] = _mid[1] + Math.sin(a) * r; out[2] = -d;
    out[3] = (v === 1 ? 0 : _reach[0] > 0 ? clamp(v * 4.2) : 1) * (0.72 + 0.55 * lap);
    out[4] = d / 420; out[5] = u * 3;
  } }],
  wall: [{ cols: 65, rows: 11, core: 0, lay(u, v, t, out) {
    const f = FIRE.wall, w = wallAt(t, _wall), a = w.open + f.open + u * (TAU - 2 * f.open), r = mix(f.hole, w.wide, v);
    const lip = Math.min(1, Math.min(u, 1 - u) * (TAU - 2 * f.open) * r / 26); // bright and sharp along the slice
    out[0] = Math.cos(a) * r; out[1] = Math.sin(a) * r; out[2] = -w.ahead - 14 * Math.sin(v * 9 - t * 5);
    out[3] = (v === 1 || !w.burns ? 0 : 1) * (0.8 + 0.35 * v + 0.25 * (1 - lip));
    out[4] = r / 330; out[5] = (a - w.open) * 1.2;
  } }],
  slot: [1, -1].map((side) => ({ cols: 33, rows: 28, core: 0, lay(u, v, t, out) {
    const f = FIRE.slot, s = slotAt(t, _slot), x = u * 2 - 1, d = f.from + f.long * v * s.laid, off = -side * (s.high + 16 * Math.sin(x * 9 - d * 0.012 + t * 3) + 82 * Math.abs(x) ** 3), across = x * f.half, c = Math.cos(s.roll), q = Math.sin(s.roll);
    out[0] = across * c - off * q; out[1] = across * q + off * c; out[2] = -d;
    out[3] = (s.burns ? 1 - ease((t - f.ends + 0.4) / 0.4) : 0) * (1 - x ** 8) * (v === 1 ? 0 : 1) * (0.95 + 0.25 * Math.sin(t * 11 - d * 0.02));
    out[4] = d / 330 + side; out[5] = across / 330;
  } })),
});
