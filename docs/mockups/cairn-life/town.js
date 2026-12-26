// The city's own movement: shuttles between the terraces, carts with lamps and people on the ways, a crew round a ship by the strip,
// a tug towing another out; and what an attack changes.
import { LEVEL, LOTS, PADS, STRIP, STRIP_DECK, WALL, topAt } from '../../../src/gen/baseplan.js';
import { P, berth, hash, within } from '../../../src/render/base/parts.js';
import { COATS, LIT, TRADES, cart, crane, crate, person, shuttle, tug } from './craft.js';
import { lampAt, world } from './port.js';
import { curve, hop, mix, road, round } from './movers.js';

const DEG = Math.PI / 180, top = (x, z, up = 0.3) => [x, topAt(x, z) + up, z], polar = (deg, r, y) => [Math.cos(deg * DEG) * r, LEVEL + y, Math.sin(deg * DEG) * r];
const people = (m) => COATS.forEach((coat, k) => m.shape(`walker ${k}`, (c, limb) => person(c, limb, coat, k === 6 ? TRADES[1].flat : null)));
/** Small landings on ledges, roofs and the wall. */
const PLACES = [polar(62, 112, 16.4), polar(100, 86, 32.4), polar(30, 60, 46.6), polar(140, 112, 16.4), polar(75, 60, 46.6), polar(-20, 86, 32.4), polar(170, 86, 32.4), polar(118, 60, 46.6), polar(10, 112, 16.4)];
export function shuttles(m, { port = true } = {}) {
  for (let k = 0; k < 3; k++) m.shape(`shuttle ${k}`, (c) => shuttle(c, k));
  const far = [[95, LEVEL + 23, 216], [205, LEVEL + 23, 184], [292, LEVEL + 23, -50], ...(port ? [world([-60, 1, -22]), world([54, 1, -22])] : [])];
  const trips = [[0, 9], [1, 4], [2, 10], [3, 12], [4, 13], [5, 11], [7, 0], [6, 3], [8, 13], [1, 12]], all = [...PLACES, ...far];
  trips.filter(([a, b]) => all[a] && all[b]).forEach(([a, b], i) => m.add(`shuttle ${i % 3}`, hop(all[a], all[b], { high: 18 + 10 * hash(i, 2), size: 1.25 }), { period: 30 + 6 * (i % 4), phase: hash(i, 9) }));
}
/** Carts round the way inside the wall, both ways. */
export function carts(m, { n = 14 } = {}) {
  for (let k = 0; k < 6; k++) m.shape(`cart ${k}`, (c) => cart(c, k));
  const way = (off) => WALL.map(([x, z]) => { const r = Math.hypot(x, z), k = (r * 0.905 + off) / r; return top(x * k, z * k, 0.4); });
  const out = round(way(1.9), { size: 1.15 }), back = round(way(-1.9).reverse(), { size: 1.15 });
  for (let i = 0; i < n; i++) m.add(`cart ${i % 6}`, i % 2 ? out : back, { period: 230, phase: (i + 0.6 * hash(i, 3)) / n });
}
/** People on foot, in twos and threes by the way inside the wall, and before the lots. */
export function walkers(m, { n = 110 } = {}) {
  people(m);
  for (let i = 0; i < n; i++) {
    let a, b;
    if (i % 3 < 2) { const e = Math.floor(hash(i >> 1, 1) * WALL.length), [p, q] = [WALL[e], WALL[(e + 1) % WALL.length]], t = 0.1 + 0.6 * hash(i >> 1, 2), k = 0.905 - 0.028 - 0.012 * hash(i, 4), d = 0.14 + 0.1 * hash(i, 5); a = [mix(p[0], q[0], t) * k, mix(p[1], q[1], t) * k]; b = [mix(p[0], q[0], t + d) * k, mix(p[1], q[1], t + d) * k]; }
    else { const l = LOTS[i % LOTS.length], turn = l.yaw + (hash(i, 6) - 0.5) * 1.6; a = [l.x + Math.sin(turn) * 27, l.z + Math.cos(turn) * 27]; b = [l.x + Math.sin(turn + 0.9) * 31, l.z + Math.cos(turn + 0.9) * 31]; }
    const s = 1.2 * (i % 2), long = Math.hypot(b[0] - a[0], b[1] - a[1]), T = Math.max(26, long * 1.7), A = top(a[0] + s, a[1] + s), B = top(b[0] + s, b[1] + s);
    m.add(`walker ${i % 6}`, road([[...A, 0], [...B, 0.42], [...B, 0.5], [...A, 0.92], [...A, 1]], { level: true }), { period: T, phase: hash(i >> 1, 7), step: 9 });
  }
}
/** The crew round the ship on the second pad, its gear about it; a tug taking another ship out to the strip. Which mover the towed ship is. */
export function crew(c, m) {
  people(m); m.shape('tug', tug); m.shape('cart 0', (d) => cart(d, 0));
  const [x, z] = PADS[1], y = topAt(x, z) + 1;
  const near = (draw) => c.s.stand([x, y, z], Math.PI / 2, () => c.glow.stand([x, y, z], Math.PI / 2, draw, 0.62), 0.62); // the ships are small beside the houses
  near(() => { // z along the ship
    const { s, glow } = c; for (const e of [-1, 1]) { s.rod([e * 2.2, 0, 2.4], [e * 1.4, 2.6, 2.4], 0.12, P.edge, 0.12, 4); s.rod([e * 2.2, 0, 3.2], [e * 1.4, 2.6, 3.2], 0.12, P.edge, 0.12, 4); for (let k = 1; k < 5; k++) s.rod([e * (2.2 - k * 0.16), k * 0.52, 2.4], [e * (2.2 - k * 0.16), k * 0.52, 3.2], 0.07, P.rose, 0.07, 3); }
    crate(c, [-7, 0, -4], [2.2, 1.8, 3.4], 1); crate(c, [-7, 0, 0.4], [2.2, 1.8, 3.4], 2); s.box([1.6, 1.1, 2.4], [6.2, 0, 1], TRADES[1].flat, { cut: 0.3 }); s.lathe([6.4, 0, -3], [[0.9, 0], [0.9, 2.2], [0.01, 2.5]], P.edge, { seg: 8 });
    for (let k = 0; k < 8; k++) { const a = k / 8, b = (k + 1) / 8, p = (t) => [6.2 - 4.8 * t, 1 + 0.6 * t - 2 * t * (1 - t), 1 - 3 * t]; s.rod(p(a), p(b), 0.13, P.dark, 0.13, 4); }
    for (const e of [-1, 1]) { s.rod([e * 8, 0, 6], [e * 8, 4.4, 6], 0.12, P.metal, 0.12, 4); s.box([1.4, 0.8, 0.4], [e * 8, 4.4, 5.8], P.steel); lampAt(c, [e * 8, 4.3, 5.4], LIT.white, 6); } lampAt(c, [1.3, 1.2, -2.9], LIT.white, 5, 9); void glow;
  });
  const g = (a, b) => [x + b * 0.62, y, z - a * 0.62]; // across and along the ship
  const jobs = [[[3.2, -1.6], [3.2, -1.7]], [[-2, -3], [-2, -3.1]], [[-6, -2], [-2.6, 1]], [[6, 2.6], [2.4, 3]], [[-7, 3], [-7.4, -6]], [[7.5, -1], [8, 7]], [[0.6, 7], [0.4, 7.1]]];
  jobs.forEach(([a, b], i) => { const A = g(...a), B = g(...b); m.add(`walker ${[1, 6, 3, 1, 6, 3, 0][i]}`, road([[...A, 0], [...B, 0.3], [...B, 0.5], [...A, 0.8], [...A, 1]], { level: true, size: 0.68 }), { period: 16 + 3 * i, phase: i * 0.29, step: 8 }); });
  m.add('cart 0', road([[...top(-40, 291, 0.6), 0], [...top(-7, 293, 0.6), 0.22], [...top(-7, 293, 0.6), 0.62], [...top(40, 292, 0.6), 0.85], [...top(40, 292, 0.6), 1]], { hide: true, size: 0.8 }), { period: 44 });
  const line = [[20, 350], [-30, 351], [-88, 351], [-112, 346], [-124, 332], [-126, 312], [-126, 296], [-124, 282], [-114, 271], [-96, STRIP.z], [-30, STRIP.z], [60, STRIP.z]], long = line.map(([a, b], i) => (i ? Math.hypot(a - line[i - 1][0], b - line[i - 1][1]) : 0)), all = long.reduce((a, b) => a + b, 0); let sum = 0;
  const pts = line.map(([a, b], i) => { sum += long[i]; const h = b > 297 ? topAt(a, b) + 0.4 : b < 290 ? STRIP_DECK + 0.1 : mix(STRIP_DECK + 0.1, topAt(a, 297) + 0.4, (b - 290) / 7); return [a, h, b, 0.03 + 0.94 * (sum / all)]; });
  m.add('tug', curve(pts, { hide: true, size: 0.75 }), { period: 62, phase: 0.2 });
  const tow = curve(pts, { size: 1 }); return (time) => { const u = (((time / 62 + 0.2) % 1) + 1) % 1; return { ...tow(Math.max(0, u - (5.4 / all) * 0.94)), size: u < 0.03 || u > 0.97 ? 0 : 1 }; };
}
/** After an attack: fire crews with their carts, cranes over what is broken. `burnt`: [x, z] places. Where their water goes: [from, to]. */
/** Poles and planks, four bays wide and four floors up, across `yaw`. */
function scaffold(c, [x, y, z], yaw) {
  const at = (e, h, d) => [x + Math.cos(yaw) * e + Math.sin(yaw) * d, y + h, z - Math.sin(yaw) * e + Math.cos(yaw) * d];
  for (let k = -2; k <= 2; k++) for (const d of [0, 3]) c.s.rod(at(k * 5, 0, d), at(k * 5, 21 - Math.abs(k) * 2, d), 0.22, P.edge, 0.22, 4);
  for (let f = 1; f <= 4; f++) { const w = f > 3 ? 7 : 10.6; for (const d of [0.7, 1.5, 2.3]) c.s.rod(at(-w, f * 4.4, d), at(w, f * 4.4, d), 0.42, TRADES[1].flat, 0.42, 4); c.s.rod(at(-w, f * 4.4 + 1.6, 0), at(w, f * 4.4 + 1.6, 0), 0.14, P.edge, 0.14, 4); if (f < 4) c.s.rod(at((f % 2 ? -1 : 1) * 5, f * 4.4 - 4.4, 0), at((f % 2 ? 1 : -1) * 5, f * 4.4, 0), 0.16, P.edge, 0.16, 4); }
}
export function mending(c, m, burnt) {
  people(m); const jets = [];
  m.shape('fire cart', (d) => { d.s.box([2.6, 0.7, 7], [0, 0.6, 0], P.steel); d.s.box([2.5, 1.8, 2], [0, 1.2, 2.4], P.edge, { cut: 0.3 }); d.s.lathe([0, 1.3, -1.4], [[1.1, 0], [1.1, 1.8], [0.01, 2.2]], TRADES[1].flat, { seg: 8 }); d.s.box([2.7, 0.4, 7.1], [0, 1.1, 0], TRADES[1].flat); d.s.box([0.9, 0.5, 0.5], [0, 3, 2.4], LIT.amber); for (const e of [-1, 1]) for (const z of [-2.2, 2.2]) d.s.box([0.5, 1.2, 1.3], [e * 1.3, 0, z], P.dark); });
  m.shape('mending crane', (d) => crane(d, 34, 30, 4));
  burnt.forEach(([x, z, w = 24], i) => {
    const a = Math.atan2(z, x) + 0.35 * (i % 2 ? 1 : -1), r = Math.hypot(x, z) + w, stand = (da, dr) => top(Math.cos(a + da) * (r + dr), Math.sin(a + da) * (r + dr), 0.4), from = stand(0, 0), yaw = Math.atan2(x - from[0], z - from[2]);
    m.add('fire cart', () => ({ at: from, yaw: yaw + 0.8 })); lampAt(c, [from[0], from[1] + 4, from[2]], LIT.amber, 16, 2.2);
    for (let k = 0; k < 5; k++) { const p = stand((k - 2) * 0.016, -4 - (k % 2) * 3); m.add(`walker ${k % 2 ? 3 : 6}`, k < 3 ? () => ({ at: p, yaw, size: 1.1 }) : road([[...p, 0], [...stand((k - 2) * 0.03, 3), 0.4], [...stand((k - 2) * 0.03, 3), 0.5], [...p, 0.9], [...p, 1]], { level: true, size: 1.1 }), { period: 12 + k, step: 9 }); if (k < 2) jets.push([[p[0], p[1] + 1.4, p[2]], [x + (k * 9 - 4), LEVEL + 9, z]]); }
    scaffold(c, [mix(from[0], x, 0.52), LEVEL, mix(from[2], z, 0.52)], yaw);
    if (i % 2 === 0) m.add('mending crane', (u) => ({ at: stand(-0.13, 6), yaw: yaw + 0.5 * Math.sin(u * Math.PI * 2) }), { period: 24, phase: i * 0.2 });
  });
  return jets;
}
/** Won: the city out by the strip, cloths of its own colours over them. */
export function crowd(c, m, n = 340) {
  people(m); COATS.forEach((coat, k) => m.shape(`cheer ${k}`, (d) => { d.s.box([0.6, 1.7, 0.4], [0, 0, 0], coat, { top: [0.9, 0.9] }); d.s.box([0.32, 0.36, 0.34], [0, 1.72, 0], P.shell); for (const e of [-1, 1]) d.s.box([0.14, 0.8, 0.16], [e * 0.4, 1.5, 0], coat); }));
  for (let i = 0; i < n; i++) { // on the strip itself, thick by its kerbs, and on the rock by the pads
    const out = i % 4 === 0, x = -188 + 290 * hash(i, 1), z = out ? 296 + 7 * hash(i, 2) : STRIP.z + (i % 2 ? 1 : -1) * (1.5 + 6 * hash(i, 2) ** 0.7), y = out ? topAt(x, z) + 0.2 : STRIP_DECK + 0.1, up = 0.4 + 0.5 * hash(i, 3), yaw = hash(i, 4) * 2.4 - 1.2 + (out ? Math.PI : i % 2 ? Math.PI : 0);
    m.add(`cheer ${i % 6}`, (u) => ({ at: [x, y + up * Math.max(0, Math.sin(u * Math.PI * 2 * 8)), z], yaw, size: 1 }), { period: 7 + (i % 5), phase: hash(i, 5) });
  }
  for (const e of [-1, 1]) for (let k = 0; k < 17; k++) { const x = -186 + k * 18, z = STRIP.z + e * 10.6, y = STRIP_DECK + 1; c.s.rod([x, y, z], [x, y + 8.5, z], 0.2, P.edge, 0.14, 4); c.lamps.push([x, y + 8.6, z, 6, LIT.warm, 0]); if (k < 16) for (let q = 0; q < 6; q++) { const u = q / 6, h = (v) => y + 8.2 - 7 * v * (1 - v), p = x + 18 * u; c.s.tri([p, h(u), z], [p + 2.4, h(u + 0.13), z], [p + 1.2, h(u + 0.07) - 1.9, z], [P.rose, P.edge, TRADES[1].flat][(q + k) % 3]); } }
}
export { berth };
