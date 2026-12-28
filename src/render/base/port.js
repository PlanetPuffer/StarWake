// The trade port on Cairn's cliff, drawn from its plan (gen/baseport.js): bays cut into the rock, a paved roof with halls, stacks and a harbour
// tower, piers with round pads out over the drop, and its cranes. With its top level broken the mouths it added are dark, the pier it added has
// snapped, and it burns there. Its ships are traffic.js's; its cranes and the carts on its piers move here.
import { LEAN, DECK, PORT_ORIGIN, PORT_YAW, onPier, padAt, padWide, portAt, portPlan, rim, standAt } from '../../gen/baseport.js';
import { LIT, cart, crate } from './craft.js';
import { ease, round } from './movers.js';
import { L, P, hall, hang, hash, jib, lampAt, mast, mix, rubble, scaffold, within } from './parts.js';
import { SECTION, TAU } from './soup.js';

const post = (c, [x, y, z], h = 5) => { c.s.rod([x, y, z], [x, y + h, z], 0.22, P.edge, 0.14, 4); lampAt(c, [x, y + h, z], LIT.warm, 8); };
const ring = (c, [x, y, z], r) => { c.s.lathe([x, y + 0.08, z], [[r * 0.86, 0], [r, 0]], P.rose, { seg: 28 }); c.s.lathe([x, y + 0.08, z], [[r * 0.3, 0], [r * 0.4, 0]], P.edge, { seg: 16 }); };
/** Freight stacked on a quay: `n` along, up to `high` up. */
const stacks = (c, at, n, high, salt) => within(c, at, 0, () => { for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) for (let v = 0; v < 1 + Math.floor(high * hash(i + q * 5, salt)); v++) crate(c, [i * 5.2, v * 3.3, q * 8], [4.4, 3.2, 7], Math.floor(hash(i * 3 + q * 7 + v, salt + 2) * 10)); });
/** A great strut from under a deck back into the cliff, a rose collar on it. */
const strut = (c, a, b, r) => { const at = (t) => a.map((v, i) => mix(v, b[i], t)); c.s.rod(a, b, r * 0.7, P.shell, r * 1.3, 8); c.s.rod(at(0.55), at(0.6), r * 1.35, P.rose, r * 1.4, 8); };

/** The harbour master's tower, `h` high: two blades as the city's own, a round glazed head between them. */
function tower(c, at, h, R) {
  const { s } = c;
  within(c, at, 0, () => {
    s.lathe([0, 0, 0], [[R * 2, -8], [R * 1.7, 2], [R * 1.1, 5], [R * 0.62, h * 0.42], [R * 0.6, h * 0.74]], [P.rock, P.edge, P.shell, P.shell], { seg: 8 });
    for (let k = 0; k < 4; k++) s.lathe([0, h * (0.2 + 0.13 * k), 0], [[R * 0.55, 0], [R * 0.86, 0], [R * 0.86, 1], [R * 0.55, 1]], k === 3 ? P.rose : [P.edge, P.windows, P.edge], { seg: 8 });
    s.lathe([0, h * 0.74, 0], [[R * 0.6, 0], [R * 1.5, h * 0.05], [R * 1.72, h * 0.06], [R * 1.72, h * 0.075], [R * 1.5, h * 0.08], [R * 1.62, h * 0.15], [R * 1.74, h * 0.155], [R * 1.5, h * 0.18], [R * 0.5, h * 0.2], [0.01, h * 0.205]], [P.shell, P.edge, P.rose, P.edge, P.windows, P.edge, P.shell, P.shell, P.edge], { seg: 16 });
    for (const k of [-1, 1]) {
      const e = [[k * R * 1.2, 0], [k * R * 2.7, 0], [k * R * 1.95, h * 0.62], [k * R * 2.3, h * 0.9], [k * R * 1.5, h * 1.16], [k * R * 1.72, h * 0.8], [k * R * 1.2, h * 0.5]];
      for (const q of [-0.9, 0.9]) for (const [a, b, d] of [[0, 1, 2], [0, 2, 6], [6, 2, 5], [2, 3, 5], [5, 3, 4]]) s.tri([...e[a], q], [...e[b], q], [...e[d], q], P.shell);
      e.forEach(([a, b], i) => { const [p, q] = e[(i + 1) % e.length]; s.quad([a, b, -0.9], [a, b, 0.9], [p, q, 0.9], [p, q, -0.9], P.rose); });
      lampAt(c, [k * R * 1.5, h * 1.16, 0], LIT.warm, 9);
    }
    mast(c, [0, h * 0.94, 0], h * 0.24, { lamp: L.rose });
  });
}

// ---------- the harbour in the rock ----------
/** Bay `b`: an arch in a cell of the face, behind it a lit dock with its freight, before it a lip; dark and empty where it is broken. */
function bay(c, { x0, x1, y0, y1, Z, deep, lip, kind, dark, freight }, salt) {
  const { s } = c, great = kind === 'bulker', w = x1 - x0, m = (x0 + x1) / 2, half = w / 2 - (great ? 5 : 3.2), top = y1 - (great ? 8 : 4.5), floor = y0 + 2.4, rise = top - floor, p = (x, y, o = 0) => [x, y, Z + (y1 - y) * LEAN + o];
  const arc = [[1, 0], [1, 0.42], [0.86, 0.72], [0.52, 0.94], [0, 1], [-0.52, 0.94], [-0.86, 0.72], [-1, 0.42], [-1, 0]].map(([x, y]) => [m + x * half, floor + y * rise]);
  const edge = [[x1, floor], [x1, floor + rise * 0.42], [x1, floor + rise * 0.72], [m + w * 0.3, y1], [m, y1], [m - w * 0.3, y1], [x0, floor + rise * 0.72], [x0, floor + rise * 0.42], [x0, floor]], big = ([x, y], k = 1.07) => [m + (x - m) * k, floor + (y - floor) * k];
  s.tri(p(...edge[2]), p(x1, y1), p(...edge[3]), P.rock); s.tri(p(...edge[6]), p(x0, y1), p(...edge[5]), P.rock); s.quad(p(x0, y0), p(x1, y0), p(x1, floor), p(x0, floor), P.rock);
  for (let i = 0; i < 8; i++) {
    const [a, b, q, r] = [edge[i], edge[i + 1], arc[i], arc[i + 1]];
    s.quad(p(...a), p(...b), p(...r), p(...q), P.rock);
    s.quad(p(...q, 1.4), p(...r, 1.4), p(...big(r), 1.4), p(...big(q), 1.4), great || salt % 2 ? P.rose : P.edge); s.quad(p(...big(q), 1.4), p(...big(r), 1.4), p(...big(r), -0.4), p(...big(q), -0.4), P.edge); s.quad(p(...q, 1.4), p(...r, 1.4), p(...r, -deep), p(...q, -deep), dark ? P.black : P.shell);
    if (!dark) for (let d = 7; d < deep - 2; d += 10) { const k = 0.95; s.quad(p(...big(q, k), -d), p(...big(r, k), -d), p(...big(r, k), -d - 1.6), p(...big(q, k), -d - 1.6), P.edge); s.quad(p(...q, -d), p(...r, -d), p(...big(r, k), -d), p(...big(q, k), -d), P.edge); }
  }
  const zf = Z + (y1 - floor) * LEAN, L1 = half * 0.94;
  s.fan(arc.map(([x, y]) => p(x, y, -deep)), dark ? P.black : P.dusk);
  if (dark) rubble(c, [m, floor, zf - deep * 0.4], half * 0.6, great ? 9 : 5, salt + 20);
  else { s.box([half * 1.3, rise * 0.13, 1.4], [m, floor + rise * 0.36, p(m, floor + rise * 0.36, -deep)[2] + 0.7], P.cool, { cap: P.edge }); s.box([half * 1.44, 0.8, 2.6], [m, floor + rise * 0.33, p(m, floor + rise * 0.33, -deep)[2] + 1], P.rose); if (freight) stacks(c, [m - half * 0.6, floor, zf - deep + 5], Math.floor(half / 5), great ? 3.4 : 1.8, salt + 3); }
  // Its dock: a floor that runs out into a lip, a kerb at its sides, lamps under the arch and along the lip.
  const o = [[m - L1 - 2, zf], [m - L1 - 2, zf + lip * 0.55], [m - L1 * 0.6, zf + lip], [m + L1 * 0.6, zf + lip], [m + L1 + 2, zf + lip * 0.55], [m + L1 + 2, zf]];
  s.quad([m - half, floor, zf - deep], [m + half, floor, zf - deep], [m + half, floor, zf], [m - half, floor, zf], P.floor); s.fan(o.map(([x, z]) => [x, floor + 0.05, z]), P.floor);
  for (let i = 0; i < 5; i++) {
    const [[a, d], [b, e]] = [o[i], o[i + 1]], up = floor + (i > 0 && i < 4 ? 0.05 : 1), low = (x, z) => [m + (x - m) * 0.7, floor - 5 - lip * 0.35, zf + (z - zf) * 0.2];
    s.quad([a, up, d], [b, up, e], [b, floor - 1.4, e], [a, floor - 1.4, d], i % 2 ? P.edge : P.rose); s.quad([a, floor - 1.4, d], [b, floor - 1.4, e], low(b, e), low(a, d), P.shell);
    if (!dark) lampAt(c, [mix(a, b, 0.5), floor + 0.3, mix(d, e, 0.5)], LIT.white, 6);
  }
  if (!dark) { lampAt(c, p(m, top - 0.6, -5), LIT.warm, great ? 26 : 15); for (const e of [-1, 1]) lampAt(c, p(m + e * half * 0.975, floor + rise * 0.45, -deep * 0.5), LIT.warm, 9); }
  const foot = Z + (y1 - y0) * LEAN;
  s.quad([x0, y0, foot], [x1, y0, foot], [x1, y0 - 30, foot - 26], [x0, y0 - 30, foot - 26], P.rock); // the rock under it, back into the cliff
}
/** Raw rock from the harbour's outer edge at `x`, on side `e`, running back to the cliff. */
function flank(c, x, e, Z, y0, y1) {
  const lv = [y0, y0 + (y1 - y0) * 0.4, y0 + (y1 - y0) * 0.44, y1], ks = [0, 0.3, 0.62, 1], back = rim(x + e * 20) - 2;
  const at = (k, y) => { const h = k > 0 && k < 1 ? 5 * hash(k * 9 + (y > y0 + 1 ? 1 : 0), e + 3) : 0, low = (y1 - y) * LEAN; return k === 0 ? [x, y, Z + low - (y === y0 ? 34 : 0)] : [x + e * (3 + 17 * k + low * 2 + h), y, mix(Z + low - (y === y0 ? 20 : 0), back, k) + h]; };
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) c.s.quad(at(ks[i], lv[j]), at(ks[i], lv[j + 1]), at(ks[i + 1], lv[j + 1]), at(ks[i + 1], lv[j]), j === 1 ? P.moss : P.rock);
  c.s.fan([...ks.map((k) => at(k, y1)), [x, y1, rim(x) - 6]], P.green);
}

// ---------- its piers ----------
/** The deck of pier `p` on its keel, railed but at its foot and by its pads, where the carts turn, and lamped, white with a rose kerb, as far as it stands. */
function deck(c, p, steps = 18, lamps = 6) {
  const half = (t) => p.half * (1 - 0.25 * t), deep = (t) => 4 + p.half * 2.1 * (1 - t) ** 0.8, n = Math.round(steps * p.to);
  const row = (t) => {
    const [x, y, z] = onPier(p, t), [a, b] = [onPier(p, Math.max(0, t - 0.01)), onPier(p, Math.min(1, t + 0.01))], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (b[2] - a[2]) / l, nz = -(b[0] - a[0]) / l, w = half(t), d = deep(t), rail = t < 0.2 || p.pads.some(([at], i) => Math.abs(at - t) < (i ? 0.18 : 0.1)) ? 0 : 1;
    return [[w + 2.6, -1.8], [w + 2.4, 1.1 * rail], [w + 0.6, 1.3 * rail], [w, 0], [-w, 0], [-w - 0.6, 1.3 * rail], [-w - 2.4, 1.1 * rail], [-w - 2.6, -1.8], [-w * 0.72, -d * 0.55], [-w * 0.2, -d], [w * 0.2, -d], [w * 0.72, -d * 0.55], [w + 2.6, -1.8]].map(([u, v]) => [x + nx * u, y + v, z + nz * u]);
  };
  const skins = [P.shell, P.edge, P.rose, P.floor, P.rose, P.edge, P.shell, P.shell, P.shell, P.dim, P.shell, P.shell], rows = Array.from({ length: n + 1 }, (_, i) => row(i / steps));
  if (p.to < 1) rows[n] = rows[n].map(([x, y, z], j) => { const [a, , b] = rows[n - 1][j], k = hash(j % 12, 7) * 1.2 - 0.4; return [x + (x - a) * k, y, z + (z - b) * k]; }); // snapped off
  for (let i = 0; i < n; i++) for (let j = 0; j < 12; j++) c.s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], skins[j]);
  c.s.fan(rows[n].slice(0, 12), p.to < 1 ? P.black : P.rose);
  for (let k = 0; k < lamps; k++) { const i = Math.round(((k + 1) / lamps) * steps); if (i < n || p.to === 1) for (const j of [1, 6]) post(c, rows[i][j], 3.4); }
  for (let i = 1; i < n; i += 2) for (const [a, b] of [[7, 8], [8, 9], [10, 11], [11, 12]]) c.s.rod(rows[i][a], rows[i][b], 0.7, P.edge, 0.7, 4); // ribs under it
}
/** A round landing at [x, y, z], `r` wide, on a short neck from the pier's side at [rx, rz]. */
function pad(c, [x, y, z], r, [rx, rz]) {
  c.s.lathe([x, y, z], [[r * 0.3, -r * 0.42], [r * 0.8, -r * 0.24], [r + 0.8, -1.8], [r + 1, 0.7], [r, 0.9], [r - 0.3, 0], [0.01, 0]], [P.shell, P.shell, P.edge, P.rose, P.edge, P.floor], { seg: 20 }); ring(c, [x, y, z], r * 0.62);
  const l = Math.hypot(x - rx, z - rz) - r + 1.5;
  within(c, [rx, y, rz], Math.atan2(x - rx, z - rz), () => c.s.box([4, 2.2, l], [0, -2.4, l / 2], P.shell, { cap: P.floor })); strut(c, [x, y - r * 0.4, z], [rx, y - r * 0.6 - 4, rz], 1);
  for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + 0.78; lampAt(c, [x + Math.cos(a) * r, y + 0.9, z + Math.sin(a) * r], LIT.white, 5); }
}
/** Pier `p`: its deck, struts, pads, the stands of its cranes, and a light at its head. */
function pier(c, p) {
  const { e, x0, y1, z0, reach, half: h } = p, neck = (t) => { const [x, , z] = onPier(p, t, p.inner ? -h : h); return [x, z]; };
  deck(c, p);
  for (const t of reach > 90 ? [0.45, 0.74] : [0.55]) if (t < p.to || t < 0.6) strut(c, onPier(p, Math.min(t, p.to - 0.06), 0, -6), [x0 + e * 5, y1 - 26 - 40 * t, z0 + 26], 1.2 + h * 0.1);
  for (const [t, kind] of p.pads) if (t < p.to) { const r = padWide(kind); pad(c, padAt(p, t, kind), r, neck(t)); }
  for (const t of p.cranes) if (t < p.to) { const [x, , z] = onPier(p, t, -h); pad(c, standAt(p, t), 6.4, [x, z]); }
  if (p.to < 1) return;
  within(c, onPier(p, 1), 0, () => {
    c.s.lathe([0, 0, 0], [[h * 0.9, -9], [h * 1.35, -2], [h * 1.35, 1], [h * 0.5, 2.2], [h * 0.34, 11], [h * 0.62, 12], [h * 0.62, 13], [h * 0.44, 13.2], [h * 0.44, 16], [h * 0.6, 16.3], [h * 0.56, 17], [h * 0.1, 17.3], [h * 0.05, 25], [0.01, 25.1]], [P.shell, P.edge, P.floor, P.shell, P.rose, P.edge, P.edge, P.cool, P.rose, P.edge, P.shell, P.edge, P.edge], { seg: 12 });
    lampAt(c, [0, 15, 0], LIT.white, 20);
  });
}

// ---------- its cranes ----------
/** Every crane of plan `p`, on the terrace and on what stands of its piers: { at, h, reach, yaw, k }, in the port's frame. */
function cranesOf({ level, Z, cranes, piers }) {
  const out = cranes.map((x, k) => ({ at: [x, DECK, Z - 6], h: 16 + 2 * level + 3 * (k % 2), reach: 15 + 2 * level, yaw: 0.2 + (k % 2 ? -0.16 : 0.16), k }));
  piers.forEach((p, i) => p.cranes.forEach((t, k) => { if (t < p.to) out.push({ at: standAt(p, t), h: 20 + 3 * (k % 2) + p.half, reach: 19 + p.half, yaw: 0.2 + p.e * 0.44, k: i * 2 + k }); }));
  return out;
}
const crane = (h, reach, k) => (c) => jib(c, [0, 0, 0], h, reach, 0, { drop: h * 0.45, load: () => crate(c, [0, -3.4, 0], [4.4, 3.2, 7], k) });

// ---------- all of it ----------
/** The port as `{ level, broken, mending }` in site `c`, but for its cranes. */
export function port(c, { level, broken, mending }) {
  const p = portPlan(level, broken), { Z, x0, x1, bays } = p, quay = Z - 27;
  within(c, PORT_ORIGIN, PORT_YAW, () => {
    bays.forEach((b, i) => bay(c, b, i));
    flank(c, x0, -1, Z, -62, -2); flank(c, x1, 1, Z, -62, -2);
    // The roof of it: a paved terrace back to the plateau, a rose kerb, green hanging down between the arches.
    for (const { x0: a, x1: d, y1: y } of bays.filter((b) => !b.low)) {
      const back = rim((a + d) / 2) - 8;
      c.s.box([d - a, 3.4, Z - back + 2], [(a + d) / 2, y - 1, (Z + back) / 2 + 1], P.shell, { cap: P.stone });       c.s.box([d - a, 1.4, 1.6], [(a + d) / 2, y + 2.4, Z + 1.6], P.rose);
      for (const x of [a + 3, d - 3]) post(c, [x, y + 3, Z + 1], 4);
      hang(c, [a, y - 1, Z + 2.2], [d, y - 1, Z + 2.2], 11, 0.5);
    }
    for (const [x, ...size] of p.halls) hall(c, [x, DECK, quay], size, 0);
    p.stacks.forEach(([x, n, high], i) => stacks(c, [x, DECK, quay + 1], n, high, i + 5));
    if (p.tower) tower(c, [p.tower[0], DECK + p.tower[1], Z - 25], p.tower[2], p.tower[3]);
    p.piers.forEach((q) => pier(c, q));
    if (broken) wrecked(c, p, mending);
  });
}
/** Its cranes as they stand while nothing moves: in a fight, and on Low. */
export const cranes = (c, { level, broken }) => within(c, PORT_ORIGIN, PORT_YAW, () => { for (const { at, h, reach, yaw, k } of cranesOf(portPlan(level, broken))) within(c, at, yaw, () => crane(h, reach, k % 4)(c)); });
/** Where plan `p` is broken: soot, fire and smoke, or, while it is `mending`, scaffolding. */
function wrecked(c, { bays, piers }, mending) {
  const at = (q) => c.s.at(q), marks = bays.filter((b) => b.dark).map((b) => ({ p: [(b.x0 + b.x1) / 2, b.y0 + 4, b.Z + 6], R: (b.x1 - b.x0) * 0.62, w: b.x1 - b.x0 - 8 }));
  for (const q of piers) if (q.to < 1) { const p = onPier(q, q.to); marks.push({ p, R: 26, w: 16 }); rubble(c, onPier(q, q.to - 0.04, 0, 0.4), 4, 3, 31); }
  marks.forEach(({ p, R, w }, i) => {
    c.burns.push([...at(p), R]);
    if (mending) within(c, p, 0, () => scaffold(c, [w, 20, 12], { crane: i === 0 }));
    else if (i < 3) { c.smoke.push([...at([p[0], p[1] + 6, p[2] + 2]), i ? 0.9 : 1.6]); c.fires.push([...at([p[0] + 3, p[1] + 1, p[2]]), 5]); }
  });
}

const WAIT = 9; // s a cart stands at each end
/** From the quay down pier `p` to a pad and back on the other side, a wait at each: a cart's way at share `u` of its `period`. */
function rounds(p, period) {
  const w = p.half * 0.4, far = p.pads.at(-1)[0] - 0.06, go = Array.from({ length: 15 }, (_, j) => mix(0.13, far, j / 14)), down = go.map((t) => portAt(onPier(p, t, -p.e * w, 0.35))), up = go.toReversed().map((t) => portAt(onPier(p, t, p.e * w, 0.35)));
  const long = (l) => l.slice(1).reduce((n, q, i) => n + Math.hypot(...q.map((v, k) => v - l[i][k])), 0), line = [...down, ...up], legs = [long(down), Math.hypot(...up[0].map((v, k) => v - down.at(-1)[k])), long(up), Math.hypot(...down[0].map((v, k) => v - up.at(-1)[k]))], all = legs.reduce((a, b) => a + b, 0), on = round(line);
  const turn = (legs[0] + legs[1] / 2) / all, end = 1 - legs[3] / 2 / all, idle = WAIT / period, half = 0.5 - idle;
  return (u) => on(u < idle ? end - 1 : u < 0.5 ? mix(end - 1, turn, ease((u - idle) / half)) : u < 0.5 + idle ? turn : mix(turn, end, ease((u - 0.5 - idle) / half)));
}
/** What of the port moves beside its ships, into the crowd `m` (movers.js): its cranes swing between ship and stack, and carts go from the quay to the pads of its piers and back. */
export function portMoves(m, { level, broken }) {
  const p = portPlan(level, broken);
  cranesOf(p).forEach(({ at, h, reach, yaw, k }, i) => {
    const name = `crane ${Math.round(h)} ${Math.round(reach)} ${k % 4}`;
    m.shape(name, crane(h, reach, k % 4));
    m.add(name, (u) => ({ at: portAt(at), yaw: PORT_YAW + yaw + 1.1 * (ease((u - 0.1) / 0.25) - ease((u - 0.6) / 0.25)) }), { stays: true, period: 41 + 7 * (i % 4), phase: i * 0.31 });
  });
  p.piers.forEach((q, i) => {
    if (q.to < 1) return;
    const period = 24 * q.carts + 20, way = q.carts ? rounds(q, period) : null;
    for (let k = 0; k < q.carts; k++) { m.shape(`cart ${(k + i) % 6}`, cart((k + i) % 6)); m.add(`cart ${(k + i) % 6}`, way, { period, phase: k / q.carts, size: 1.05 }); }
  });
}
