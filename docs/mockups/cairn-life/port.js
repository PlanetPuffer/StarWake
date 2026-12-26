// The trade port on Cairn's south cliff, five levels of it, two ways: A, piers standing out over the drop; B, a harbour cut into the
// cliff's face. Placed by the brink, so it goes with the plateau. Local frame: x along the cliff, y over the top's level, z out.
import { LEVEL, brink } from '../../../src/gen/baseplan.js';
import { P, hang, hash, litter, mast, within } from '../../../src/render/base/parts.js';
import { SECTION, TAU } from '../../../src/render/base/soup.js';
import { LIT, crate, crane, gantry, hauler, skiff, trader } from './craft.js';
import { call, ease, mix } from './movers.js';

const DEG = Math.PI / 180;
export const PORT_AT = 77 * DEG, YAW = Math.PI / 2 - PORT_AT, OUT = brink(PORT_AT), ORIGIN = [Math.cos(PORT_AT) * OUT, LEVEL, Math.sin(PORT_AT) * OUT];
/** A place of the port's frame in the world. */
export const world = ([x, y, z]) => [ORIGIN[0] + x * Math.cos(YAW) + z * Math.sin(YAW), LEVEL + y, ORIGIN[2] - x * Math.sin(YAW) + z * Math.cos(YAW)];
/** How far out the brink lies at x along the cliff. */
export function rim(x) { let z = 40; for (let k = 0; k < 90; k++, z -= 1) { const [a, , b] = world([x, 0, z]); if (Math.hypot(a, b) <= brink(Math.atan2(b, a))) break; } return z; }

/** A lamp standing on something: its light, and the glow it throws at dusk. */
export function lampAt(c, at, tone = LIT.warm, size = 7, blink = 0) { c.glow.box([0.8, 0.7, 0.8], at, tone); c.lamps.push([...c.s.at(at), size, tone, blink]); }
export const post = (c, [x, y, z], h = 5, tone = LIT.warm) => { c.s.rod([x, y, z], [x, y + h, z], 0.22, P.edge, 0.14, 4); lampAt(c, [x, y + h, z], tone, 8); };
export const ring = (c, [x, y, z], r) => { c.s.lathe([x, y + 0.08, z], [[r * 0.86, 0], [r, 0]], P.rose, { seg: 28 }); c.s.lathe([x, y + 0.08, z], [[r * 0.3, 0], [r * 0.4, 0]], P.edge, { seg: 16 }); };

/** A pier along `line(t)` ([x, z]), `half(t)` across, on a keel `deep(t)` under it, railed and lamped, white with a rose kerb. */
function pier(c, line, half, deep, { steps = 14, lamps = 5 } = {}) {
  const row = (t) => { const [x, z] = line(t), [p, q] = [line(Math.max(0, t - 0.01)), line(Math.min(1, t + 0.01))], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l, w = half(t), d = deep(t); return [[w + 2.6, -1.8], [w + 2.4, 1.1], [w + 0.6, 1.3], [w, 0], [-w, 0], [-w - 0.6, 1.3], [-w - 2.4, 1.1], [-w - 2.6, -1.8], [-w * 0.72, -d * 0.55], [-w * 0.2, -d], [w * 0.2, -d], [w * 0.72, -d * 0.55], [w + 2.6, -1.8]].map(([u, v]) => [x + nx * u, v, z + nz * u]); };
  const skins = [P.shell, P.edge, P.rose, P.floor, P.rose, P.edge, P.shell, P.shell, P.shell, P.dim, P.shell, P.shell], rows = Array.from({ length: steps + 1 }, (_, i) => row(i / steps));
  for (let i = 0; i < steps; i++) for (let j = 0; j < 12; j++) c.s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], skins[j]);
  c.s.fan(rows[steps].slice(0, 12), P.rose);
  for (let k = 0; k < lamps; k++) { const r = rows[Math.round(((k + 1) / lamps) * steps)]; for (const j of [1, 6]) post(c, r[j], 3.4); }
  for (let i = 1; i < steps; i += 2) { const r = rows[i]; for (const [a, b] of [[7, 8], [8, 9], [10, 11], [11, 12]]) c.s.rod(r[a], r[b], 0.7, P.edge, 0.7, 4); } // ribs under it
}
/** A great strut from under a deck back into the cliff, a rose collar on it. */
const strut = (c, a, b, r = 2) => { c.s.rod(a, b, r * 0.7, P.shell, r * 1.3, 8); const m = a.map((v, i) => mix(v, b[i], 0.55)), n = a.map((v, i) => mix(v, b[i], 0.6)); c.s.rod(m, n, r * 1.35, P.rose, r * 1.4, 8); };

/** A vaulted hall `w` across, `h` high and `l` deep, its lit mouth to +z. */
export function hall(c, at, [w, h, l], yaw = 0, { ribs = 3, salt = 0 } = {}) {
  within(c, at, yaw, () => {
    c.s.box([w + 5, 7, l + 5], [0, -6, 0], P.rock, { cut: 3, cap: P.stone });
    c.s.hull([[-l / 2, w / 2, h], [l / 2, w / 2, h]], (_, j) => (j === 1 || j === 3 || j === 5 ? P.shell : j === 0 || j === 6 ? P.windows : P.patch), { section: SECTION.hall, open: true, ends: [P.shell, null] });
    for (let k = 0; k <= ribs; k++) { const v = -l / 2 + (l * k) / ribs; c.s.hull([[v - 0.7, w / 2 + 0.7, h + 0.7], [v + 0.7, w / 2 + 0.7, h + 0.7]], k === ribs ? P.rose : P.edge, { section: SECTION.hall, open: true }); }
    const lit = salt % 2 ? P.cool : P.room; c.s.hull([[l / 2 - 3, w / 2 - 0.4, h - 0.4], [l / 2 - 2.9, w / 2 - 0.4, h - 0.4]], P.shell, { section: SECTION.hall, open: true, ends: [lit, lit] });
    for (const e of [-0.26, 0, 0.26]) c.s.box([0.6, h * (e ? 0.86 : 0.98), 0.6], [w * e, 0, l / 2 - 2.6], P.edge);
    within(c, [0, h * 0.93, 0], 0, () => litter(c, [w * 0.3, l * 0.8], 0.6, 4, salt)); lampAt(c, [0, h + 0.8, l / 2 + 0.6], LIT.warm, 10);
  });
}
/** The harbour master's tower, `h` high: two blades as the city's own, a round glazed head between them. */
export function tower(c, at, h, R) {
  const { s } = c; within(c, at, 0, () => {
    s.lathe([0, 0, 0], [[R * 2, -8], [R * 1.7, 2], [R * 1.1, 5], [R * 0.62, h * 0.42], [R * 0.6, h * 0.74]], [P.rock, P.edge, P.shell, P.shell], { seg: 8 });
    for (let k = 0; k < 4; k++) s.lathe([0, h * (0.2 + 0.13 * k), 0], [[R * 0.86, 0], [R * 0.86, 1]], k === 3 ? P.rose : P.windows, { seg: 8 });
    s.lathe([0, h * 0.74, 0], [[R * 0.6, 0], [R * 1.5, h * 0.05], [R * 1.72, h * 0.06], [R * 1.72, h * 0.075], [R * 1.5, h * 0.08], [R * 1.62, h * 0.15], [R * 1.74, h * 0.155], [R * 1.5, h * 0.18], [R * 0.5, h * 0.2], [0.01, h * 0.205]], [P.shell, P.edge, P.rose, P.edge, P.windows, P.edge, P.shell, P.shell, P.edge], { seg: 16 });
    for (const k of [-1, 1]) {
      const e = [[k * R * 1.2, 0], [k * R * 2.7, 0], [k * R * 1.95, h * 0.62], [k * R * 2.3, h * 0.9], [k * R * 1.5, h * 1.16], [k * R * 1.72, h * 0.8], [k * R * 1.2, h * 0.5]];
      for (const q of [-0.9, 0.9]) for (const [a, b, d] of [[0, 1, 2], [0, 2, 6], [6, 2, 5], [2, 3, 5], [5, 3, 4]]) s.tri([...e[a], q], [...e[b], q], [...e[d], q], P.shell);
      e.forEach(([a, b], i) => { const [p, q] = e[(i + 1) % e.length]; s.quad([a, b, -0.9], [a, b, 0.9], [p, q, 0.9], [p, q, -0.9], P.rose); }); lampAt(c, [k * R * 1.5, h * 1.16, 0], LIT.warm, 9, 1);
    }
    mast(c, [0, h * 0.94, 0], h * 0.24, { lamp: LIT.warm });
  });
}
/** Freight stacked on a quay: `n` along, up to `high` up. */
const stacks = (c, at, n, high, salt) => within(c, at, 0, () => { for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) for (let v = 0; v < 1 + Math.floor(high * hash(i + q * 5, salt)); v++) crate(c, [i * 5.2, v * 3.3, q * 8], [4.4, 3.2, 7], Math.floor(hash(i * 3 + q * 7 + v, salt + 2) * 10)); });

/** The quay along the brink: a carved shelf from x0 to x1, `out` past the edge, on corbels. */
function quay(c, x0, x1, out, back = 16) {
  const n = Math.max(3, Math.round((x1 - x0) / 11)), at = (i) => { const t = i / n, x = mix(x0, x1, t), end = Math.min(1, Math.min(t, 1 - t) * n * 0.5); return [x, rim(x) + out * (0.45 + 0.55 * end)]; };
  for (let i = 0; i < n; i++) {
    const [[a, p], [b, q]] = [at(i), at(i + 1)], [r, t] = [rim(a) - back, rim(b) - back];
    c.s.quad([a, 0.6, r], [b, 0.6, t], [b, 0.6, q], [a, 0.6, p], P.stone);
    for (const [y0, y1, o0, o1, skin] of [[0.6, 1.9, 0, 0.2, P.edge], [1.9, 1.9, 0.2, 1.8, P.edge], [1.9, -0.4, 1.8, 1.8, P.rose], [-0.4, -5.5, 1.8, 1.2, P.shell], [-5.5, -15, 1.2, -9, P.shell], [-15, -34, -9, -out, P.rock]]) c.s.quad([a, y0, p + o0], [b, y0, q + o0], [b, y1, q + o1], [a, y1, p + o1], skin);
    if (i) { c.s.box([1.6, 15, 3], [a, -16, p - 4.4], P.edge, { top: [1, 2.6], shift: [0, 2] }); if (i % 2) post(c, [a, 1.9, p + 1], 4); }
    if (i % 3 === 1) hang(c, [a, -5.4, p + 1.2], [b, -5.4, q + 1.2], 9, 0.5);
  }
  for (const [x, i] of [[x0, 0], [x1, n]]) { const [, p] = at(i), r = rim(x) - back; c.s.fan([[x, 0.6, r], [x, 1.9, p], [x, -5.5, p + 1], [x, -34, rim(x) - 2], [x, -3, r]], P.rock); }
}
/** A round landing on a short neck from the pier's side at (x, z) `root`. Where a ship lies on it. */
function pad(c, [x, y, z], r, [rx, rz]) {
  c.s.lathe([x, y, z], [[r * 0.3, -r * 0.42], [r * 0.8, -r * 0.24], [r + 0.8, -1.8], [r + 1, 0.7], [r, 0.9], [r - 0.3, 0], [0.01, 0]], [P.shell, P.shell, P.edge, P.rose, P.edge, P.floor], { seg: 20 }); ring(c, [x, y, z], r * 0.62);
  const e = Math.sign(x - rx) || 1, l = Math.abs(x - rx) - r + 1; c.s.box([l + 3, 2.2, 5], [rx + e * (l / 2), y - 2.1, z], P.shell, { cap: P.floor }); strut(c, [x, y - r * 0.4, z], [rx, y - r * 0.6 - 4, rz], 1);
  for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + 0.78; lampAt(c, [x + Math.cos(a) * r, y + 0.9, z + Math.sin(a) * r], LIT.white, 5); }
  return [x, y + 0.4, z];
}
/** A crane on the quay, swinging between ship and stack; and a gantry running along the middle pier. */
function swing(m, at, h, reach, i, turn) {
  const name = `crane ${Math.round(h)} ${Math.round(reach)} ${i % 4}`; m.shape(name, (c) => crane(c, h, reach, i));
  m.add(name, (u) => ({ at: world(at), yaw: YAW + 0.2 + turn * 0.4 + 1.1 * (ease((u - 0.1) / 0.25) - ease((u - 0.6) / 0.25)) }), { period: 26 + 5 * (i % 3), phase: i * 0.31 });
}
function rails(m, w, h, z0, z1, i) { const name = `gantry ${w} ${h} ${i}`; m.shape(name, (c) => gantry(c, w, h, i + 1)); m.add(name, (u) => ({ at: world([0, 0.2, mix(z0, z1, ease((u - 0.1) / 0.32) - ease((u - 0.6) / 0.32))]), yaw: YAW }), { period: 38 + i * 7, phase: i * 0.4 }); }

// ---------- A: the piers ----------
function piers(c, m, lv) {
  const of = (list) => list[lv - 1], wide = of([26, 44, 62, 78, 92]), out = lv === 1 ? 30 : 24, berths = [], add = (name, at, yaw) => berths.push({ name, at, yaw }), Z = rim(0), base = (x) => rim(x) + out - 4;
  quay(c, -wide, wide, out);
  if (lv === 1) { ring(c, [9, 0.6, Z + 15], 9); add('skiff', [9, 0.8, Z + 15], 0.5); hall(c, [-15, 0.6, rim(-15) - 4], [15, 9, 14], 0, { ribs: 2 }); stacks(c, [-24, 0.6, Z + 12], 2, 1.4, 3); }
  const long = of([0, 62, 86, 112, 150]), half = of([0, 6, 7, 8, 11]); // the middle pier: longer and broader at each level
  if (lv > 1) {
    pier(c, (t) => [0, base(0) - 6 + t * long], (t) => half * (1 - 0.32 * ease((t - 0.8) / 0.2)), (t) => 5 + (9 + lv * 2.6) * (1 - t) ** 0.8, { steps: 8 + lv * 2, lamps: 2 + lv });
    for (const e of [-1, 1]) strut(c, [e * 3, -7, base(0) + long * 0.42], [e * 13, -54, rim(e * 13) + 27], 1.4 + lv * 0.25);
    of([[], [0.62], [0.42, 0.86], [0.36, 0.66], [0.3]]).forEach((t, i) => { for (const e of i % 2 && lv === 3 ? [-1] : [-1, 1]) { const z = base(0) + t * long; add('skiff', pad(c, [e * (half + 13), 0, z], 10, [e * half, z]), e * 1.57 + 3.14); } });
    hall(c, [-27, 0.6, rim(-27) - 3], [22, 13, 20], 0, { salt: 1 }); stacks(c, [14, 0.6, rim(20) + 6], 2 + lv, 0.8 + lv * 0.5, 5);
  }
  if (lv === 3) add('trader', pad(c, [24, 0, base(0) + long * 0.7], 16, [half, base(0) + long * 0.7]), 0.1);
  // Arms either side, swept out and in like a harbour's two moles.
  const far = lv === 5, reach = far ? 118 : 84;
  for (const e of of([[], [], [-1], [-1, 1], [-1, 1]])) {
    const x0 = e * (far ? 66 : 54), line = (t) => [x0 + e * (22 * Math.sin(t * 2.4) - (far ? 6 : 0) * t), base(x0) - 6 + t * reach];
    pier(c, line, (t) => 6 - 2 * t * t, (t) => 4 + 13 * (1 - t), { steps: 14, lamps: 4 }); strut(c, [line(0.4)[0], -6, line(0.4)[1]], [x0, -52, rim(x0) + 26], 1.8);
    for (const t of far ? [0.5, 0.92] : [0.8]) { const [x, z] = line(t); add('trader', pad(c, [x + e * 21, 0, z], 16, [x + e * 3, z]), e * 0.25); }
  }
  if (far) { // the great berth across the pier's head, in a cradle; and a gate of two horns over its root
    const z = base(0) + long + 8, r = base(0);
    for (const e of [-1, 1]) {
      c.s.sweep((t) => ({ x: e * (6 + 40 * t), y: 0.5 - Math.sin(t * 1.57), z, nx: 0, nz: 1 }), [[8, -3], [8.6, 0], [7, 1.4], [-7, 1.4], [-8.6, 0], [-8, -3], [0, -9], [8, -3]], [P.edge, P.rose, P.floor, P.rose, P.edge, P.shell, P.shell], { steps: 8, ends: P.rose });
      for (const x of [16, 32, 44]) for (const q of [-1, 1]) { c.s.box([3, 7, 2], [e * x, 0, z + q * 11.5], P.edge, { cut: 0.4, top: [0.7, 0.6] }); c.s.box([3.4, 0.8, 2.4], [e * x, 7, z + q * 11.5], P.rose); post(c, [e * x, 7.6, z + q * 11.5], 2, LIT.white); }
      strut(c, [e * 24, -5, z], [e * 9, -13, z - 46], 2.2);
      c.s.hull([[r + 2, 3.4, 9, e * 20, 9], [r + 22, 3, 8, e * 19, 14], [r + 24, 3.1, 7.6, e * 18.6, 15], [r + 44, 1, 1.6, e * 14.5, 31]], (v, j) => (v > r + 22 && v < r + 24 ? P.rose : j === 1 || j === 7 ? P.windows : P.shell), { section: SECTION.belt, ends: [P.shell, P.edge] }); lampAt(c, [e * 14.5, 32, r + 44], LIT.warm, 12, 1);
    }
    add('hauler', [0, 2.2, z], Math.PI / 2);
    hall(c, [66, 0.6, rim(66) - 5], [32, 22, 24], 0, { ribs: 4, salt: 5 }); stacks(c, [38, 0.6, rim(50) + 9], 5, 2.8, 12);
  }
  if (lv >= 3) { tower(c, [far ? 34 : 38, 0.6, rim(38) - 6], of([0, 0, 38, 56, 82]), of([0, 0, 4.2, 5, 6])); for (let g = 0; g < lv - 2; g++) rails(m, half + 1.6, 13 + lv, base(0) + long * (0.02 + g * 0.3), base(0) + long * (far ? 0.2 + g * 0.3 : 0.34 + 0.36 * g), g); }
  if (lv >= 4) { hall(c, [-52, 0.6, rim(-52) - 5], [30, 19, 24], 0, { ribs: 4, salt: 2 }); stacks(c, [-40, 0.6, rim(-40) + 9], 5, 2.6, 8); }
  of([[[-14, 14]], [[-13, 13], [26, 12]], [[-16, 12], [50, 12], [-44, 14]], [[-16, 14], [52, 14], [-66, 14], [22, 16]], [[-18, 14], [24, 16], [-54, 14], [54, 14], [-84, 10]]]).forEach(([x, o], i) => swing(m, [x, 0.6, rim(x) + o - 2], 17 + 3 * lv + 4 * (i % 2), 18 + 2.4 * lv, i, i * 1.7));
  return berths;
}

// ---------- B: the harbour in the rock ----------
const LEAN = 0.1; // how much the face leans out going down
/** A bay cut in the rock: a wall cell [x0, x1, y0, y1] with an arch in it, a lit dock behind it and a lip before it. Where a ship lies. */
function bay(c, [x0, x1, y0, y1], Z, deep, { lip = 14, great = false, salt = 0 } = {}) {
  const { s } = c, w = x1 - x0, m = (x0 + x1) / 2, half = w / 2 - (great ? 5 : 3.2), top = y1 - (great ? 8 : 4.5), floor = y0 + 2.4, rise = top - floor, p = (x, y, o = 0) => [x, y, Z + (y1 - y) * LEAN + o];
  const arc = [[1, 0], [1, 0.42], [0.86, 0.72], [0.52, 0.94], [0, 1], [-0.52, 0.94], [-0.86, 0.72], [-1, 0.42], [-1, 0]].map(([x, y]) => [m + x * half, floor + y * rise]);
  const edge = [[x1, floor], [x1, floor + rise * 0.42], [x1, floor + rise * 0.72], [m + w * 0.3, y1], [m, y1], [m - w * 0.3, y1], [x0, floor + rise * 0.72], [x0, floor + rise * 0.42], [x0, floor]], big = ([x, y], k = 1.07) => [m + (x - m) * k, floor + (y - floor) * k];
  s.tri(p(...edge[2]), p(x1, y1), p(...edge[3]), P.rock); s.tri(p(...edge[6]), p(x0, y1), p(...edge[5]), P.rock); s.quad(p(x0, y0), p(x1, y0), p(x1, floor), p(x0, floor), P.rock);
  for (let i = 0; i < 8; i++) {
    const [a, b, q, r] = [edge[i], edge[i + 1], arc[i], arc[i + 1]]; s.quad(p(...a), p(...b), p(...r), p(...q), P.rock);
    s.quad(p(...q, 1.4), p(...r, 1.4), p(...big(r), 1.4), p(...big(q), 1.4), great || salt % 2 ? P.rose : P.edge); s.quad(p(...big(q), 1.4), p(...big(r), 1.4), p(...big(r), -0.4), p(...big(q), -0.4), P.edge); s.quad(p(...q, 1.4), p(...r, 1.4), p(...r, -deep), p(...q, -deep), P.shell);
    for (let d = 7; d < deep; d += 10) { const k = 0.95; s.quad(p(...big(q, k), -d), p(...big(r, k), -d), p(...big(r, k), -d - 1.6), p(...big(q, k), -d - 1.6), P.edge); s.quad(p(...q, -d), p(...r, -d), p(...big(r, k), -d), p(...big(q, k), -d), P.edge); }
  }
  s.fan(arc.map(([x, y]) => p(x, y, -deep)), P.dusk); s.box([half * 1.3, rise * 0.13, 1.4], [m, floor + rise * 0.36, Z + (y1 - floor) * LEAN - deep + 0.7], P.cool, { cap: P.edge }); s.box([half * 1.44, 0.8, 2.6], [m, floor + rise * 0.33, Z + (y1 - floor) * LEAN - deep + 1], P.rose); stacks(c, [m - half * 0.6, floor, Z + (y1 - floor) * LEAN - deep + 5], Math.floor(half / 5), great ? 3.4 : 1.8, salt + 3);
  // Its dock: a floor that runs out into a lip, a kerb, lamps under the arch and along the lip.
  const zf = Z + (y1 - floor) * LEAN, L = half * 0.94, o = [[m - L - 2, zf], [m - L - 2, zf + lip * 0.55], [m - L * 0.6, zf + lip], [m + L * 0.6, zf + lip], [m + L + 2, zf + lip * 0.55], [m + L + 2, zf]];
  s.quad([m - half, floor, zf - deep], [m + half, floor, zf - deep], [m + half, floor, zf], [m - half, floor, zf], P.floor); s.fan(o.map(([x, z]) => [x, floor + 0.05, z]), P.floor);
  for (let i = 0; i < 5; i++) { const [[a, d], [b, e]] = [o[i], o[i + 1]], low = (x, z) => [m + (x - m) * 0.7, floor - 5 - lip * 0.35, zf + (z - zf) * 0.2]; s.quad([a, floor + 1, d], [b, floor + 1, e], [b, floor - 1.4, e], [a, floor - 1.4, d], i % 2 ? P.edge : P.rose); s.quad([a, floor - 1.4, d], [b, floor - 1.4, e], low(b, e), low(a, d), P.shell); lampAt(c, [mix(a, b, 0.5), floor + 1, mix(d, e, 0.5)], LIT.white, 6); }
  lampAt(c, p(m, top - 1.4, -5), LIT.warm, great ? 26 : 15); for (const e of [-1, 1]) lampAt(c, p(m + e * half * 0.9, floor + rise * 0.45, -deep * 0.5), LIT.warm, 9);
  return [m, floor + 0.4, zf];
}
/** Raw rock from the bays' outer edge at x running back to the cliff. */
function flank(c, x, e, Z, y0, y1) {
  const lv = [y0, y0 + (y1 - y0) * 0.4, y0 + (y1 - y0) * 0.44, y1], at = (k, y) => { const h = k > 0 && k < 1 ? 5 * hash(k * 9 + (y > y0 + 1 ? 1 : 0), e + 3) : 0, low = (y1 - y) * LEAN; return k === 0 ? [x, y, Z + low - (y === y0 ? 34 : 0)] : [x + e * (3 + 17 * k + low * 2 + h), y, mix(Z + low - (y === y0 ? 20 : 0), rim(x + e * 20) - 2, k) + h]; }, ks = [0, 0.3, 0.62, 1];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) c.s.quad(at(ks[i], lv[j]), at(ks[i], lv[j + 1]), at(ks[i + 1], lv[j + 1]), at(ks[i + 1], lv[j]), j === 1 ? P.moss : P.rock);
  c.s.fan([...ks.map((k) => at(k, y1)), [x, y1, rim(x) - 6]], P.green);
}
function harbour(c, m, lv) {
  const of = (list) => list[lv - 1], berths = [], Z = Math.max(...[-90, -60, -30, 0, 30, 60, 90].map(rim)) + (lv === 5 ? 64 : 48), up = -2, cell = (x, y, k, w, h) => ({ r: [x - w / 2, x + w / 2, y - h, y], k }), low = up - 38;
  const plan = of([
    [cell(0, up, 'skiff', 42, 34)],
    [cell(-21, up, 'skiff', 42, 36), cell(21, up, 'skiff', 42, 36)],
    [cell(-44, up, 'skiff', 40, 38), cell(6, up, 'trader', 60, 38), cell(56, up, 'skiff', 40, 38)],
    [cell(-70, up, 'skiff', 40, 38), cell(-20, up, 'trader', 60, 38), cell(40, up, 'trader', 60, 38), cell(-70, low, 'skiff', 40, 36), cell(-20, low, 'skiff', 60, 36), cell(40, low, 'skiff', 60, 36)],
    [cell(0, up + 10, 'hauler', 92, 88), cell(-72, up, 'trader', 52, 38), cell(72, up, 'trader', 52, 38), cell(-72, low, 'skiff', 52, 38), cell(72, low, 'skiff', 52, 38), cell(-114, up, 'skiff', 32, 36), cell(114, up, 'skiff', 32, 36)],
  ]);
  plan.forEach(({ r, k }, i) => {
    const great = k === 'hauler', second = r[3] < -30, face = second ? Z + (up - r[3]) * LEAN : Z, [x, f, z] = bay(c, r, face, great ? 34 : 27, { lip: great ? 34 : k === 'trader' ? 24 : second ? 22 : 15, great, salt: i }), foot = face + (r[3] - r[2]) * LEAN;
    berths.push({ name: k, at: [x, f + (great ? 1.6 : 0), z + (great ? 8 : k === 'trader' ? 7 : 5)], yaw: 0, mouth: true });
    c.s.quad([r[0], r[2], foot], [r[1], r[2], foot], [r[1], r[2] - 30, foot - 26], [r[0], r[2] - 30, foot - 26], P.rock); // the rock under it, back into the cliff
  });
  const x0 = Math.min(...plan.map((b) => b.r[0])), x1 = Math.max(...plan.map((b) => b.r[1])), deck = up + 2.4;
  flank(c, x0, -1, Z, up - 60, up); flank(c, x1, 1, Z, up - 60, up);
  // The roof of it: a paved terrace back to the plateau, a rose kerb, green hanging down between the arches.
  for (const { r: [a, d, , y] } of plan.filter((b) => b.r[3] > -10)) { const back = rim((a + d) / 2) - 8; c.s.box([d - a, 3.4, Z - back + 2], [(a + d) / 2, y - 1, (Z + back) / 2 + 1], P.shell, { cap: P.stone }); c.s.box([d - a, 1.4, 1.6], [(a + d) / 2, y + 2.4, Z + 1.6], P.rose); for (const x of [a + 3, d - 3]) post(c, [x, y + 3, Z + 1], 4); hang(c, [a, y - 1, Z + 2.2], [d, y - 1, Z + 2.2], 11, 0.5); }
  if (lv === 1) hall(c, [-11, deck, Z - 26], [16, 9, 14], 0, { ribs: 2 });
  if (lv === 2) { hall(c, [-24, deck, Z - 26], [22, 13, 20], 0, { salt: 1 }); stacks(c, [6, deck, Z - 22], 4, 1.8, 5); }
  if (lv === 3) { hall(c, [-46, deck, Z - 27], [26, 15, 22], 0, { salt: 1 }); stacks(c, [-20, deck, Z - 26], 5, 2.2, 5); tower(c, [56, deck, Z - 24], 40, 4.4); }
  if (lv === 4) { hall(c, [-72, deck, Z - 27], [30, 18, 24], 0, { ribs: 4, salt: 1 }); hall(c, [20, deck, Z - 27], [26, 15, 22], 0, { salt: 4 }); stacks(c, [-46, deck, Z - 26], 6, 2.6, 5); tower(c, [54, deck, Z - 24], 56, 5); }
  if (lv === 5) { for (const e of [-1, 1]) { hall(c, [e * 74, deck, Z - 27], [34, 21, 26], 0, { ribs: 4, salt: e + 3 }); stacks(c, [e * 112 - 10, deck, Z - 26], 4, 2.6, e + 9); } tower(c, [0, deck + 10, Z - 26], 84, 6.4); }
  of([[13], [-6, 34], [-24, 30, -64], [-48, 4, 66, -88], [-94, -50, 50, 94]]).forEach((x, i) => swing(m, [x, deck, Z - 6], 16 + 2 * lv + 3 * (i % 2), 20 + 2 * lv, i, i % 2 ? -0.4 : 0.4));
  return berths;
}

/** The port in site `c` and its movers in `m`: way 'A' or 'B', level 1 to 5. Its berths, in the port's frame. */
export function port(c, m, way, level) {
  let berths; within(c, ORIGIN, YAW, () => { berths = (way === 'A' ? piers : harbour)(c, m, level); });
  for (let k = 0; k < 3; k++) { m.shape(`skiff ${k}`, (d) => skiff(d, k)); m.shape(`trader ${k}`, (d) => trader(d, k)); }
  if (level === 5) m.shape('hauler', hauler);
  const far = (deg, r, y) => [Math.cos(deg * DEG) * r, y, Math.sin(deg * DEG) * r]; let n = 0;
  const HOW = { skiff: { calls: 2, stay: 0.2, out: 40, over: 14, period: 64 }, trader: { calls: 1, stay: 0.4, out: 62, over: 14, period: 84 }, hauler: { calls: 1, stay: 0.42, out: 150, over: 60, period: 150 } };
  berths.forEach((b, i) => {
    const { calls, stay, out, over, period } = HOW[b.name], [x, y, z] = b.at, great = b.name === 'hauler';
    // By a mouth a ship comes straight in and backs out; on a pier it comes down from over it.
    const into = world(b.mouth ? [x, y + 5, z + out] : [x, y + 24, z + over]), yaw = b.mouth ? YAW + Math.PI : YAW + b.yaw;
    for (let k = 0; k < calls; k++, n++) {
      const sides = [52 + 26 * hash(n, 3), 108 + 34 * hash(n, 5)], [a, d] = hash(n, 7) > 0.5 ? sides : sides.reverse();
      m.add(great ? 'hauler' : `${b.name} ${n % 3}`, call({ from: far(a, 1500, 260 + 130 * hash(n, 1)), to: far(d, 1500, 270 + 140 * hash(n, 2)), berth: world(b.at), yaw, into, stay, bank: great ? 0.12 : 0.4, bow: b.mouth ? yaw : yaw + (b.name === 'skiff' ? 1.4 : 0) }), { period: period + 6 * (i % 3), phase: great ? 0.35 : k / calls + hash(i, 4) * 0.7 });
    }
  });
  return berths;
}
