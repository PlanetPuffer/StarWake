// The paving the base's own ships roll on (gen/baseplan.js APRONS, HALLS): two aprons south of the strip with the pads in them, and the Hangar's
// halls in the rock north of it. The lines painted on it are the very ways the ships take (gen/baseberths.js).
import { ON_PADS, wayIn, wayOut } from '../../gen/baseberths.js';
import { APRONS, HALLS, LEVEL, PADS, STRIP, STRIP_DECK, TAXI_BACK, TAXI_HALF, TAXI_SOUTH, pavedAt } from '../../gen/baseplan.js';
import { L, P, hang, within } from './parts.js';

const EDGE = STRIP.half + 4, NORTH = STRIP.z - EDGE, SOUTH = STRIP.z + EDGE; // the strip's own sides
const RISES = [SOUTH, SOUTH + 8, SOUTH + 16]; // where the slope up to the pads begins and ends
const HALLS_TO = HALLS.from + HALLS.apart * HALLS.many, GATE = [HALLS.lane - 6, HALLS.lane + 6];
/** Where the far wall of the strip's cutting is the halls' own front, [from, to] along it: their gate, and the halls. */
export const FRONTS = Object.freeze([GATE, [HALLS.from, HALLS_TO]]);
/** Where ships roll over the strip's edge, [from, to] along it, on its north side and its south: no kerb stands there. */
export const LEVELS = Object.freeze({ north: [[HALLS.lane - 12, HALLS.lane + 6], [HALLS.from, HALLS_TO + 10]], south: APRONS.map(({ from, to }) => [from, to]) });
/** Whether `q` along the strip lies in one of `ranges`, or `by` near it. */
export const among = (ranges, q, by = 0) => ranges.some(([a, b]) => q > a - by && q < b + by);

/** A floor of paving from (x0, z0) to (x1, z1) as it lies there, `up` over that, its sides going down into the ground. */
function floor({ s }, [x0, z0], [x1, z1], up = 0) {
  const at = (x, z, y = up) => [x, pavedAt(z) + y, z], rows = [z0, ...RISES.filter((z) => z > z0 && z < z1), z1];
  for (let i = 1; i < rows.length; i++) {
    const [a, b] = [rows[i - 1], rows[i]];
    s.quad(at(x0, b), at(x1, b), at(x1, a), at(x0, a), P.deck);
    for (const [x, p, q] of [[x0, a, b], [x1, b, a]]) { s.quad(at(x, p, -0.7), at(x, q, -0.7), at(x, q), at(x, p), P.edge); s.quad(at(x, p, -6), at(x, q, -6), at(x, q, -0.7), at(x, p, -0.7), P.rock); }
  }
  for (const [z, p, q] of [[z0, x1, x0], [z1, x0, x1]]) { s.quad(at(p, z, -0.7), at(q, z, -0.7), at(q, z), at(p, z), P.edge); s.quad(at(p, z, -6), at(q, z, -6), at(q, z, -0.7), at(p, z, -0.7), P.rock); }
}
/** A painted band `wide` across from [x, z] to [x, z] on it. */
function band({ s }, [ax, az], [bx, bz], wide, paint, up = 0.07) {
  const n = Math.hypot(bx - ax, bz - az) || 1, ox = ((bz - az) / n) * wide * 0.5, oz = (-(bx - ax) / n) * wide * 0.5, at = (x, z) => [x, pavedAt(z) + up, z];
  const rows = [0, ...RISES.map((z) => (z - az) / (bz - az)).filter((k) => k > 0 && k < 1).sort((a, b) => a - b), 1]; // (it bends where the slope does)
  for (let i = 1; i < rows.length; i++) { const [p, q] = [rows[i - 1], rows[i]].map((k) => [ax + (bx - ax) * k, az + (bz - az) * k]); s.quad(at(p[0] - ox, p[1] - oz), at(p[0] + ox, p[1] + oz), at(q[0] + ox, q[1] + oz), at(q[0] - ox, q[1] - oz), paint); }
}
/** Lamps along the side of a way from [x, z] to [x, z]. */
function lamps({ glow }, [ax, az], [bx, bz], apart = 8) {
  const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / apart));
  for (let k = 0; k <= n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; glow.box([0.6, 0.35, 0.6], [x, pavedAt(z), z], L.lamp); }
}
/** The line down the middle of the ways to and from berth `i`, from its place to the strip's edge. */
function middle(c, i) {
  for (const { keys } of [wayOut(i), wayIn(i)]) {
    const way = keys.filter(({ p }) => Math.abs(p.z - STRIP.z) > EDGE - 3 && p.z > HALLS.hidden);
    let from = way[0];
    for (let k = 1; k < way.length; k++) if (k === way.length - 1 || way[k].p.distanceTo(way[k + 1].p) > 6 || Math.abs(Math.sin(way[k + 1].yaw - from.yaw)) > 0.01) { if (way[k].p.distanceTo(way[k - 1].p) < 6) band(c, [from.p.x, from.p.z], [way[k].p.x, way[k].p.z], 0.34, P.edge); from = way[k]; }
  }
}

/** An apron: down to the strip before its pads, round behind them, and the way in at its side. */
function apron(c, { from, pads, lane, to }) {
  const near = lane - TAXI_HALF, back = TAXI_BACK - TAXI_HALF - 2;
  floor(c, [from, SOUTH], [pads, TAXI_SOUTH], -0.04); floor(c, [near, SOUTH], [to, TAXI_SOUTH], -0.04); floor(c, [pads, back], [near, TAXI_SOUTH], -0.04);
  for (const [a, b] of [[[from + 0.5, SOUTH], [from + 0.5, TAXI_SOUTH]], [[from, TAXI_SOUTH - 0.5], [to, TAXI_SOUTH - 0.5]], [[to - 0.5, TAXI_SOUTH], [to - 0.5, SOUTH]], [[near + 0.5, back], [near + 0.5, SOUTH]], [[pads - 0.5, SOUTH], [pads - 0.5, back]], [[pads, back + 0.5], [near, back + 0.5]]]) band(c, a, b, 0.8, P.rose, 0.05);
  for (const [a, b] of [[[from + 0.5, SOUTH + 3], [from + 0.5, TAXI_SOUTH - 0.6]], [[from + 8, TAXI_SOUTH - 0.6], [to - 8, TAXI_SOUTH - 0.6]], [[to - 0.6, TAXI_SOUTH - 0.6], [to - 0.6, SOUTH + 3]], [[near + 0.6, back], [near + 0.6, SOUTH + 3]], [[pads - 0.6, SOUTH + 3], [pads - 0.6, back]]]) lamps(c, a, b);
  for (const x of [near + 0.9, from + 0.9]) band(c, [x, SOUTH + 1.4], [x === near + 0.9 ? to - 0.9 : pads - 0.9, SOUTH + 1.4], 0.5, P.edge); // hold here
}
/** A pad: its deck, a ring round its middle, four lamps at its corners. */
function pad(c, [x, z]) {
  within(c, [x, pavedAt(z), z], 0, () => {
    c.s.box([21, 0.5, 19], [0, -0.5, 0], P.floor, { cut: 3, cap: P.floor });
    c.s.lathe([0, 0.05, 0], [[5, 0], [5.8, 0]], P.rose, { seg: 24 });
    for (const a of [-9.9, 9.9]) for (const b of [-6.6, 6.6]) c.glow.box([0.6, 0.4, 0.6], [a, 0, b], L.lamp);
  });
}

/** A mouth in the rock from `x0` to `x1` along it, `wide` and `tall`, its room as far as what is hidden; `closed`: what its far end is painted; `light`: lit, the way on from it left dark. */
function mouth(c, x0, x1, [wide, tall], closed, inside, light) {
  const { s, glow } = c, Z = HALLS.mouth, back = HALLS.hidden, H = LEVEL + 6 - STRIP_DECK, m = (x0 + x1) / 2, w = wide / 2, cut = 1.7, at = ([x, y], z = Z) => [x, STRIP_DECK + y, z];
  const hole = [[m - w, 0], [m + w, 0], [m + w, tall - cut], [m + w - cut, tall], [m - w + cut, tall], [m - w, tall - cut]], face = [[x0, 0], [x1, 0], [x1, tall - cut], [x1, H], [x0, H], [x0, tall - cut]];
  const out = (k) => ([x, y]) => [m + (x - m) * (1 + k / w), y > 0 ? y + k : 0];
  for (let j = 1; j < 6; j++) {
    const i = (j + 1) % 6, lip = out(0.7), far = out(1.3);
    s.quad(at(face[j]), at(face[i]), at(hole[i]), at(hole[j]), P.rock);
    s.quad(at(hole[j]), at(hole[i]), at(hole[i], back), at(hole[j], back), inside);
    s.quad(at(hole[j], Z + 0.5), at(hole[i], Z + 0.5), at(hole[i]), at(hole[j]), P.white); s.quad(at(lip(hole[j]), Z + 0.5), at(lip(hole[i]), Z + 0.5), at(hole[i], Z + 0.5), at(hole[j], Z + 0.5), P.white);
    s.quad(at(far(hole[j]), Z + 0.3), at(far(hole[i]), Z + 0.3), at(lip(hole[i]), Z + 0.5), at(lip(hole[j]), Z + 0.5), P.rose);
  }
  s.fan(hole.map((p) => at(p, back)), closed);
  if (!light) return;
  s.fan([[m - w * 0.88, 0.02], [m + w * 0.88, 0.02], [m + w * 0.88, tall * 0.6], [m + w * 0.6, tall * 0.82], [m - w * 0.6, tall * 0.82], [m - w * 0.88, tall * 0.6]].map((p) => at(p, back + 0.12)), P.black); // the way on, into the dark
  for (const e of [-1, 1]) glow.box([0.24, 0.24, Z - back - 4], [m + e * (w - cut - 0.3), STRIP_DECK + tall - 0.4, (Z + back) / 2], L.gold);
}

/** All of it, but what of the strip's cutting makes way for it (build.js). */
export function taxiways(c) {
  for (const one of APRONS) apron(c, one);
  for (const at of PADS) pad(c, at);
  const { s } = c, H = LEVEL + 6, Z = HALLS.mouth;
  for (const [a, b] of FRONTS) {
    floor(c, [a, HALLS.hidden], [b, NORTH]);
    s.quad([a, H, Z], [b, H, Z], [b, H, Z - 9], [a, H, Z - 9], P.rock); s.quad([a, H, Z - 9], [b, H, Z - 9], [b, LEVEL - 3, Z - 22], [a, LEVEL - 3, Z - 22], P.rock);
    for (const [q, k] of [[a, 1], [b, -1]]) s.quad(...[[q, STRIP_DECK - 1, Z + 1], [q, H, Z], [q, H, Z - 9], [q, STRIP_DECK - 1, Z - 20]].map(([x, y, z]) => [x - k * 0.05, y, z]), P.rock);
    hang(c, [a, H, Z], [b, H, Z], 5, 0.4);
  }
  mouth(c, ...GATE, [10.4, 6.6], P.black, P.dark, false);
  for (const e of [-1, 1]) c.glow.box([0.7, 3.4, 0.3], [HALLS.lane + e * 5.5, STRIP_DECK + 1.2, Z + 0.5], L.rose);
  for (let k = 0; k < HALLS.many; k++) { const x = HALLS.from + HALLS.apart * k; mouth(c, x, x + HALLS.apart, [10, 6.6], P.room, P.shell, true); c.glow.box([3, 0.5, 0.4], [x + HALLS.apart / 2, STRIP_DECK + 8.2, Z + 0.5], L.lamp); }
  floor(c, [HALLS_TO, Z], [HALLS_TO + 6, NORTH]);
  for (let i = 0; i < ON_PADS + HALLS.many; i++) middle(c, i);
}
