// The trade port on Cairn's south cliff, five levels of it: a harbour cut into the cliff's face, and from level 3 curved piers with
// round landing pads and cranes, out over the drop on either side of it and lower, so that its arches still read from afar.
// Placed by the brink, so it goes with the plateau. Local frame: x along the cliff, y over the top's level, z out.
import { LEVEL, brink } from '../../../src/gen/baseplan.js';
import { P, hang, hash, litter, mast, within } from '../../../src/render/base/parts.js';
import { SECTION, TAU } from '../../../src/render/base/soup.js';
import { LIT, cart, crate, crane, hauler, skiff, trader } from './craft.js';
import { call, ease, mix, round } from './movers.js';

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

/** A pier along `line(t)` ([x, z, y]), `half(t)` across, on a keel `deep(t)` under it, railed and lamped, white with a rose kerb. */
function pier(c, line, half, deep, { steps = 14, lamps = 5 } = {}) {
  const row = (t) => { const [x, z, y] = line(t), [p, q] = [line(Math.max(0, t - 0.01)), line(Math.min(1, t + 0.01))], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l, w = half(t), d = deep(t); return [[w + 2.6, -1.8], [w + 2.4, 1.1], [w + 0.6, 1.3], [w, 0], [-w, 0], [-w - 0.6, 1.3], [-w - 2.4, 1.1], [-w - 2.6, -1.8], [-w * 0.72, -d * 0.55], [-w * 0.2, -d], [w * 0.2, -d], [w * 0.72, -d * 0.55], [w + 2.6, -1.8]].map(([u, v]) => [x + nx * u, y + v, z + nz * u]); };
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

/** A round landing on a short neck from the pier's side at (x, z) `root`. Where a ship lies on it. */
function pad(c, [x, y, z], r, [rx, rz]) {
  c.s.lathe([x, y, z], [[r * 0.3, -r * 0.42], [r * 0.8, -r * 0.24], [r + 0.8, -1.8], [r + 1, 0.7], [r, 0.9], [r - 0.3, 0], [0.01, 0]], [P.shell, P.shell, P.edge, P.rose, P.edge, P.floor], { seg: 20 }); ring(c, [x, y, z], r * 0.62);
  const e = Math.sign(x - rx) || 1, l = Math.abs(x - rx) - r + 1; c.s.box([l + 3, 2.2, 5], [rx + e * (l / 2), y - 2.1, z], P.shell, { cap: P.floor }); strut(c, [x, y - r * 0.4, z], [rx, y - r * 0.6 - 4, rz], 1);
  for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + 0.78; lampAt(c, [x + Math.cos(a) * r, y + 0.9, z + Math.sin(a) * r], LIT.white, 5); }
  return [x, y + 0.4, z];
}
/** A crane on the quay, swinging between ship and stack. */
function swing(m, at, h, reach, i, turn) {
  const name = `crane ${Math.round(h)} ${Math.round(reach)} ${i % 4}`; m.shape(name, (c) => crane(c, h, reach, i));
  m.add(name, (u) => ({ at: world(at), yaw: YAW + 0.2 + turn * 0.4 + 1.1 * (ease((u - 0.1) / 0.25) - ease((u - 0.6) / 0.25)) }), { period: 26 + 5 * (i % 3), phase: i * 0.31 });
}

/**
 * A pier from the harbour's outer rock on side `e`: out sideways from [x0, y0, z0], round and forward `reach` over the drop, `wide` to the
 * side, down to y1; `pads`: [share, kind] landings on its outer side, `cranes`: shares, each on a round stand on its inner side; a light at its head.
 */
function arm(c, m, { e, x0, y0, y1, z0, wide, reach, half = 6, pads = [], cranes = [], carts: n = 0, i = 0 }) {
  const berths = [], line = (t) => [x0 + e * wide * Math.sin(t * 1.75), z0 + reach * (1 - Math.cos(t * 1.75)) / 1.178, mix(y0, y1, ease(t * 1.12))], pt = (t, d = 0, up = 0) => { const [x, z, y] = line(t); return [x + e * d, y + up, z]; };
  pier(c, line, (t) => half * (1 - 0.25 * t), (t) => 4 + half * 2.1 * (1 - t) ** 0.8, { steps: 18, lamps: 6 });
  for (const t of reach > 90 ? [0.45, 0.74] : [0.55]) strut(c, pt(t, 0, -6), [x0 + e * 5, y1 - 26 - 40 * t, z0 + 26], 1.2 + half * 0.1);
  for (const [t, name] of pads) { const r = name === 'skiff' ? 10 : 16, [x, z, y] = line(t); berths.push({ name, at: pad(c, [x + e * (half + r - 1.5), y, z], r, [x + e * half * 0.6, z]), yaw: name === 'skiff' ? e * 1.57 + 3.14 : e * 0.25 }); }
  cranes.forEach((t, k) => { const [x, z, y] = line(t), at = [x - e * (half + 5), y, z]; pad(c, at, 6.4, [x - e * half * 0.6, z]); swing(m, [at[0], y + 0.4, at[2]], 20 + 3 * (k % 2) + half, 24 + half, i * 2 + k, e * 1.1); });
  within(c, pt(1, 0, 0), 0, () => { const { s } = c; s.lathe([0, 0, 0], [[half * 0.9, -9], [half * 1.35, -2], [half * 1.35, 1], [half * 0.5, 2.2], [half * 0.34, 11], [half * 0.62, 12], [half * 0.62, 13], [half * 0.44, 13.2], [half * 0.44, 16], [half * 0.6, 16.3], [half * 0.56, 17], [half * 0.1, 17.3], [half * 0.05, 25], [0.01, 25.1]], [P.shell, P.edge, P.floor, P.shell, P.rose, P.edge, P.edge, P.cool, P.rose, P.edge, P.shell, P.edge, P.edge], { seg: 12 }); lampAt(c, [0, 15, 0], LIT.white, 20, 0.35); });
  for (let k = 0; k < n; k++) { const w = half * 0.45, go = Array.from({ length: 15 }, (_, j) => 0.02 + j * 0.064), pts = [...go.map((t) => world(pt(t, w, 0.35))), ...go.toReversed().map((t) => world(pt(t, -w, 0.35)))]; m.shape(`cart ${k % 6}`, (d) => cart(d, k % 6)); m.add(`cart ${k % 6}`, round(pts, { size: 1.05 }), { period: 70 + reach * 0.2, phase: (k + 0.4 * hash(k, i)) / n }); }
  return berths;
}

// ---------- the harbour in the rock ----------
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
  // The piers, on its outer sides and down from the terrace: one at level 3, two at 4, two great ones and two low ones at 5.
  const side = (e, more) => berths.push(...arm(c, m, { e, x0: (e < 0 ? x0 : x1) - e * 4, y0: deck, z0: Z - 22, i: e < 0 ? 0 : 1, ...more }));
  if (lv === 3) side(-1, { y1: -22, wide: 34, reach: 74, half: 5, pads: [[0.6, 'skiff'], [0.95, 'trader']], cranes: [0.76], carts: 3 });
  if (lv === 4) for (const e of [-1, 1]) side(e, { y1: -30, wide: 38, reach: 88, half: 5.6, pads: [[0.56, 'skiff'], [0.92, 'trader']], cranes: [0.76], carts: 4 });
  if (lv === 5) for (const e of [-1, 1]) {
    side(e, { y1: -36, wide: 46, reach: 124, half: 7.4, pads: [[0.52, 'trader'], [0.96, 'trader']], cranes: [0.64, 0.86], carts: 6 });
    side(e, { y0: -66, y1: -72, z0: Z - 8, wide: 30, reach: 54, half: 4.4, pads: [[0.55, 'skiff'], [0.98, 'skiff']], i: 2 + e });
  }
  return berths;
}

/** The port in site `c` and its movers in `m`, level 1 to 5. Its berths, in the port's frame. */
export function port(c, m, level) {
  let berths; within(c, ORIGIN, YAW, () => { berths = harbour(c, m, level); });
  for (let k = 0; k < 3; k++) { m.shape(`skiff ${k}`, (d) => skiff(d, k)); m.shape(`trader ${k}`, (d) => trader(d, k)); }
  if (level === 5) m.shape('hauler', hauler);
  const far = (deg, r, y) => [Math.cos(deg * DEG) * r, y, Math.sin(deg * DEG) * r]; let n = 0;
  const PAD = { skiff: { calls: 1, stay: 0.56, period: 88 }, trader: { calls: 1, stay: 0.62, period: 118 } }; // on a pier they stand a good while
  const HOW = { skiff: { calls: 2, stay: 0.2, out: 40, over: 14, period: 64 }, trader: { calls: 1, stay: 0.4, out: 62, over: 14, period: 84 }, hauler: { calls: 1, stay: 0.42, out: 150, over: 60, period: 150 } };
  berths.forEach((b, i) => {
    const { calls, stay, out, over, period } = { ...HOW[b.name], ...(b.mouth ? {} : PAD[b.name]) }, [x, y, z] = b.at, great = b.name === 'hauler';
    // By a mouth a ship comes straight in and backs out; on a pier it comes down from over it.
    const into = world(b.mouth ? [x, y + 5, z + out] : [x, y + 24, z + over]), yaw = b.mouth ? YAW + Math.PI : YAW + b.yaw;
    for (let k = 0; k < calls; k++, n++) {
      const sides = [52 + 26 * hash(n, 3), 108 + 34 * hash(n, 5)], [a, d] = hash(n, 7) > 0.5 ? sides : sides.reverse();
      m.add(great ? 'hauler' : `${b.name} ${n % 3}`, call({ from: far(a, 1500, 260 + 130 * hash(n, 1)), to: far(d, 1500, 270 + 140 * hash(n, 2)), berth: world(b.at), yaw, into, stay, bank: great ? 0.12 : 0.4, bow: b.mouth ? yaw : yaw + (b.name === 'skiff' ? 1.4 : 0) }), { period: period + 6 * (i % 3), phase: great ? 0.35 : k / calls + hash(i, 4) * 0.7 });
    }
  });
  return berths;
}
