// The Garage by the west gate (gen/garageplan.js): a hall of white stone with a wide door and lit bays you see into, vaulted roofs, the ramp to
// its upper floor, a round watch tower at the corner, and the repair bay's lift under its gantry. Drawn with the base's own kit, in its own frame.
import { BAY, BAYS, HALL, RAMP, hallEnd, liftAt, padAt } from '../../gen/garageplan.js';
import { L, P, hang, hash, lampAt, litter, mast, within } from './parts.js';
import { SECTION, TAU } from './soup.js';

const { front: F, back: B, floor: Y, up: UP, side: SIDE } = HALL, ROOF = 13.4; // how high over a floor its ceiling's beam begins
const mid = (F + B) / 2, deep = F - B;

/** A bay's opening from `x0` to `x1` on the floor at `y`: jambs that lean out to their feet, a brow with rounded shoulders, its door rolled up under it, and lamps down both sides. */
function doorway({ s, glow }, x0, x1, y, n) {
  const w = x1 - x0, x = (x0 + x1) / 2, h = ROOF - 1.6, z = F + 0.6;
  const lip = [[0, 0], [0, h - 4.6], [1.4, h - 1.9], [4.2, h]], ring = [...lip.map(([a, b]) => [x0 + a, y + b]), ...lip.toReversed().map(([a, b]) => [x1 - a, y + b])];
  for (let i = 0; i < ring.length - 1; i++) { // the reveal, from the hall's face in to the door's own frame
    const [a, b] = [ring[i], ring[i + 1]];
    s.quad([a[0], a[1], z + 1.2], [b[0], b[1], z + 1.2], [b[0], b[1], z - 2.4], [a[0], a[1], z - 2.4], i === 3 ? P.dark : P.edge);
  }
  for (const [k, e] of [[x0, 1], [x1, -1]]) { s.tri([k, y + h - 4.6, z + 1.2], [k, y + h, z + 1.2], [k + 4.2 * e, y + h, z + 1.2], P.white); glow.box([0.4, 5.6, 0.5], [k + e * 0.35, y + 1.6, z + 1.1], L.gold); }
  for (let q = 0; q < 4; q++) s.box([w - 7, 0.42, 1.7], [x, y + h - 0.5 - q * 0.56, z - 1.6], q % 2 ? P.steel : P.dark); // the door, rolled up
  glow.box([w * 0.52, 0.42, 0.5], [x, y + h - 2.7, z - 1.2], L.lamp);
  for (let q = 0; q < n; q++) glow.box([0.55, 1.5, 0.3], [x + (q - (n - 1) / 2) * 1.5, y + ROOF - 1.1, F + 2.35], L.pale); // which bay it is, in strokes of light
}
/** What hangs and stands along the back of bay `i`: racks, spare wheels, shells and a bench, no two bays alike. */
function gear({ s, glow }, x, y, i) {
  const z = B + 3.6; s.box([BAY - 2.6, 6.2, 0.6], [x, y + 3.4, B + 2.4], P.room);
  for (const e of [-1, 1]) s.box([0.7, 9.4, 1.2], [x + e * 6.4, y, z - 0.6], P.steel);
  if (i % 3 === 0) { for (let q = 0; q < 3; q++) s.lathe([x - 4.2 + q * 3.1, y, z + 1.4], [[1.35, 0], [1.5, 0.5], [1.35, 1], [0.6, 1], [0.6, 0.4]], [P.dark, P.dark, P.steel, P.dark], { seg: 10 }); s.box([4, 2.2, 2], [x + 4.6, y, z + 1.4], P.rose, { cut: 0.3, cap: P.steel }); }
  else if (i % 3 === 1) { for (let q = 0; q < 6; q++) s.lathe([x - 5 + q * 1.3, y, z + 1.2], [[0.5, 0], [0.5, 2.4], [0.3, 3.4], [0.01, 3.9]], [P.metal, P.rose, P.rose], { seg: 7 }); s.box([5, 1.1, 2.4], [x + 4, y, z + 1.4], P.steel, { cut: 0.2 }); s.rod([x + 2.4, y + 1.4, z + 1.4], [x + 6, y + 1.4, z + 1.4], 0.5, P.dark); }
  else { s.box([8, 0.5, 2.6], [x - 1.6, y + 2.4, z + 1.2], P.metal); for (const e of [-1, 1]) s.box([0.5, 2.4, 2.2], [x - 1.6 + e * 3.6, y, z + 1.2], P.dark); glow.box([1.2, 0.5, 0.2], [x - 3, y + 3.2, z + 0.6], L.pale); s.lathe([x + 5, y, z + 1.6], [[1.3, 0], [1.3, 3.4], [0.9, 4], [0.01, 4]], [P.rose, P.steel, P.steel], { seg: 10 }); }
}
/** One floor of the hall: its deck and side walls with fins, a doorway to each bay, light down its ceilings. */
function floorOf(c, level, f) {
  const { s, glow } = c, [across] = BAYS[level], x0 = HALL.x, x1 = hallEnd(level), w = x1 - x0, x = (x0 + x1) / 2, y = Y + f * UP;
  s.box([w, 0.5, deep + 1], [x, y, mid + 0.5], P.dark, { cap: P.deck }); s.box([w + 2, ROOF - 0.6, 1.8], [x, y, B + 0.9], P.shell);
  for (const [k, e] of [[x0, -1], [x1, 1]]) {
    s.box([SIDE, ROOF, deep - 1], [k + (e * SIDE) / 2, y, mid - 0.5], P.white, { cut: 0.9, cap: P.edge });
    s.box([0.7, 3.4, deep - 9], [k + e * (SIDE + 0.05), y + 5.6, mid - 1], P.windows);
    for (let q = 0; q < 4; q++) s.box([2.4, ROOF - 1, 1.7], [k + e * (SIDE + 0.5), y, B + 3 + q * (deep - 7) / 3], P.shell, { cut: 0.4, top: [0.4, 0.8], shift: [-e * 0.6, 0] });
  }
  const doors = f === 0 ? [[0, 2], ...(across > 2 ? [[2, 3]] : [])] : Array.from({ length: across }, (_, i) => [i, i + 1]); // below, a door two bays wide: the heavy ones' own
  doors.forEach(([a, b], n) => doorway(c, x0 + a * BAY + (a ? 0.9 : 0), x0 + b * BAY - (b < across ? 0.9 : 0), y + 0.5, n + 1 + (f ? doors.length - 1 : 0)));
  for (const [, b] of doors.slice(0, -1)) { // the piers between, wide at the foot
    const at = x0 + b * BAY; s.box([4.4, ROOF - 1, 4.4], [at, y, F - 0.1], P.white, { cut: 1, top: [0.44, 0.62], shift: [0, -0.5] }); s.box([4.7, 1.5, 4.7], [at, y, F - 0.1], P.rose, { cut: 1, top: [0.94, 0.94] }); s.box([1, ROOF - 1.4, deep - 6], [at, y, mid - 2], P.shell);
  }
  for (const [k, e] of [[x0, -1], [x1, 1]]) { s.box([4.6, ROOF - 0.6, 4.8], [k + e * 1.6, y, F - 0.1], P.white, { cut: 1.1, top: [0.6, 0.62], shift: [e * 0.2, -0.5] }); s.box([4.9, 1.5, 5.1], [k + e * 1.6, y, F - 0.1], P.rose, { cut: 1.1, top: [0.94, 0.94] }); }
  for (let i = 0; i < across; i++) { const m = x0 + (i + 0.5) * BAY; gear(c, m, y + 0.5, i + f * 2 + level); for (const e of [-1, 1]) glow.box([0.45, 0.3, deep - 8], [m + e * 4.6, y + UP - 1, mid], L.lamp); s.box([1.1, 0.7, deep - 7.4], [m, y + UP - 0.7, mid], P.steel); for (const k of [-1, 0, 1]) s.box([10.4, 1.1, 0.5], [m, y + UP - 0.75, mid + k * 7], P.steel); for (const e of [-1, 1]) s.box([0.5, 0.08, deep - 6], [m + e * 6.6, y + 0.5, mid + 1.5], P.rose); }
  // Its brow, a long soft fold of stone that runs round both corners, a band of rose under it.
  const brow = y + ROOF - 1.6, line = [[0, 0], [2.2, 0.5], [3, 1.6], [2.7, 3], [1.2, 3.9], [-1.6, 4]], q = 3.2, r0 = x0 - SIDE + q, r1 = x1 + SIDE - q;
  const run = [[r0 - q, B + 2, -1, 0], [r0 - q, F - q, -1, 0], ...[1, 2, 3].map((k) => { const a = (k / 4) * (TAU / 4); return [r0 - q * Math.cos(a), F - q + q * Math.sin(a), -Math.cos(a), Math.sin(a)]; }), [r0, F, 0, 1], [r1, F, 0, 1], ...[1, 2, 3].map((k) => { const a = (k / 4) * (TAU / 4); return [r1 + q * Math.sin(a), F - q + q * Math.cos(a), Math.sin(a), Math.cos(a)]; }), [r1 + q, F - q, 1, 0], [r1 + q, B + 2, 1, 0]];
  s.sweep((t) => { const [a, b, nx, nz] = run[Math.round(t * (run.length - 1))]; return { x: a, y: brow, z: b, nx, nz }; }, line, [P.edge, P.rose, P.white, P.white, P.edge], { steps: run.length - 1, ends: P.shell });
}
/** The roof over the top floor: a vault over each bay with a lit glass ridge, gutters of green between. */
function roof(c, level) {
  const { s, glow } = c, [across, floors] = BAYS[level], y = Y + floors * UP - 0.4, x0 = HALL.x, w = across * BAY;
  s.box([w + SIDE * 2 - 1, 1.2, deep + 1], [x0 + w / 2, y - 1.4, mid - 0.2], P.shell, { cut: 1.4, cap: P.floor });
  for (let i = 0; i < across; i++) within(c, [x0 + (i + 0.5) * BAY, y - 0.3, 0], 0, () => {
    const R = BAY / 2 - 1.1, H = 5.2;
    s.hull([[B + 1.4, R, H], [F - 1.2, R, H]], (z, j) => (j === 0 || j === 6 ? P.windows : j === 3 ? P.garden : j === 1 || j === 5 ? P.white : P.shell), { section: SECTION.hall, open: true, ends: [P.shell, null] });
    for (const [z, more, ink] of [[B + 1.6, 0.4, P.edge], [mid - 4.5, 0.3, P.edge], [mid + 4.5, 0.3, P.edge], [F - 1.6, 0.6, P.rose]]) s.hull([[z - 0.6, R + more, H + more], [z + 0.6, R + more, H + more]], ink, { section: SECTION.hall, open: true });
    s.hull([[F - 1.2, R + 0.6, H + 0.6], [F - 1.19, R - 0.5, H - 0.5]], P.rose, { section: SECTION.hall, open: true }); s.hull([[F - 1.35, R - 0.4, H - 0.4], [F - 1.3, R - 0.4, H - 0.4]], P.room, { section: SECTION.hall, open: true, ends: [null, P.room] });
    for (const e of [-0.5, 0, 0.5]) s.box([0.5, (H - 0.5) * (e ? 0.86 : 0.98), 0.4], [R * e, 0, F - 1.2], P.edge); s.box([R * 1.86, 0.5, 0.4], [0, H * 0.42, F - 1.2], P.edge);
    s.box([1.5, 0.5, deep - 6], [0, H - 0.1, mid], P.edge); for (let q = 0; q < 4; q++) glow.box([0.4, 0.2, 1.1], [0, H + 0.42, B + 5 + q * 5.6], L.pale);
  });
  for (let i = 1; i < across; i++) { s.box([1.8, 0.9, deep - 4], [x0 + i * BAY, y - 0.3, mid], P.edge, { cap: P.green }); hang(c, [x0 + i * BAY - 1.6, y + 1.2, F + 2.4], [x0 + i * BAY + 1.6, y + 1.2, F + 2.4], 4, 0.3); }
  hang(c, [x0 - 2, y + 1.4, F + 2.9], [x0 + 5, y + 1.4, F + 2.9], 5, 0.3); hang(c, [x0 + w - 4, y + 1.4, F + 2.9], [x0 + w + 2, y + 1.4, F + 2.9], 4, 0.3);
  s.stand([x0 + w - 5, y - 0.2, B + 3], 0, () => { for (const e of [0, 1]) s.lathe([-e * 5.6, 0, 0], [[1.9, 0], [1.9, 3], [2.5, 3.6], [2.5, 4.4], [1.6, 4.4], [1.5, 3.6], [0.01, 3.6]], [P.steel, P.rose, P.edge, P.edge, P.dark, P.dark], { seg: 12 }); });
}
/** The watch tower at the corner by the ramp: round, a glazed room under a wide cap for whoever says who drives. */
function tower(c, level) {
  const { s, glow } = c, h = [0, 19, 35, 39][level], at = [HALL.x - 3.2, 0, B + 5.4], R = 4.9;
  s.lathe(at, [[R + 1.6, -6], [R + 1.2, 2.4], [R + 0.2, 3.6], [R - 0.5, h - 4], [R + 0.4, h - 1.4], [R + 2.2, h]], [P.rock, P.edge, P.white, P.shell, P.edge], { seg: 16 });
  for (let k = 0; k < 3; k++) if (h > 14 + k * 9) s.lathe([at[0], 11 + k * 9, at[2]], [[R + 0.35 - k * 0.1, 0], [R + 0.7 - k * 0.1, 0.4], [R + 0.7 - k * 0.1, 1.3], [R + 0.2 - k * 0.1, 1.7]], [P.edge, P.rose, P.edge], { seg: 16 });
  s.lathe([at[0], h, at[2]], [[R + 2.2, 0], [R + 2.4, 0.7], [R + 1.1, 0.9], [R + 1.7, 4.2], [R + 3, 4.5], [R + 3.1, 5.3], [R + 1.4, 6.5], [1.4, 7.2], [0.01, 7.2]], [P.white, P.edge, P.windows, P.edge, P.rose, P.white, P.shell, P.shell], { seg: 16 });
  glow.lathe([at[0], h + 4.25, at[2]], [[R + 1.75, 0], [R + 1.85, 0.3]], L.gold, { seg: 16 }); mast(c, [at[0], h + 7, at[2]], 9);
}
/** The ramp along its gate end up to the deck behind the upper bays: on arches, with a kerb, a rail of lamps and green over its edge. */
function ramp(c) {
  const { s, glow } = c, { x, half, foot, top } = RAMP, h = Y + UP + 0.5, a = x - half, b = x + half, y0 = 0.4, long = foot - top, at = (t) => [y0 + (h - y0) * t, foot - long * t], S = 12;
  const lie = (t) => { const e = t * t * (3 - 2 * t); return at(t * 0.55 + e * 0.45)[0]; }; // eased at its foot and its head
  for (let i = 0; i < S; i++) {
    const [t0, t1] = [i / S, (i + 1) / S], [u, v] = [lie(t0), lie(t1)], [z0, z1] = [at(t0)[1], at(t1)[1]], low = (y) => Math.max(-6, y - 1.8);
    s.quad([a, u, z0], [b, u, z0], [b, v, z1], [a, v, z1], P.deck); s.quad([a, low(u), z0], [a, low(v), z1], [b, low(v), z1], [b, low(u), z0], P.dark);
    for (const [k, e] of [[a, -1], [b, 1]]) {
      s.quad([k, u + 1.5, z0], [k, v + 1.5, z1], [k + e * 0.9, v + 1.5, z1], [k + e * 0.9, u + 1.5, z0], P.rose);
      s.quad([k, u, z0], [k, v, z1], [k, v + 1.5, z1], [k, u + 1.5, z0], P.edge); s.quad([k + e * 0.9, low(u), z0], [k + e * 0.9, u + 1.5, z0], [k + e * 0.9, v + 1.5, z1], [k + e * 0.9, low(v), z1], P.white);
      if (i % 2) glow.box([0.5, 0.45, 0.9], [k + e * 0.45, u + 1.5, z0], L.gold);
    }
    if (i % 3 === 1) for (const e of [-1, 1]) s.quad([x + e * 0.2, u + 0.09, z0], [x + e * 3.4, u + 0.09, z0 + 2], [x + e * 3.4, u + 0.09 - (v - u) * 0.0, z0 + 2.8], [x + e * 0.2, u + 0.09 + (v - u) * 0.27, z0 - 0.8], P.edge);
  }
  for (const e of [a - 0.9, b + 0.9]) s.quad([e, -4, foot], [e, y0 + 1.5, foot], [e + (e < x ? 0.9 : -0.9), y0 + 1.5, foot], [e + (e < x ? 0.9 : -0.9), -4, foot], P.white);
  for (const t of [0.42, 0.62, 0.82, 1]) { const [, z] = at(t), y = lie(t); s.box([half * 2 + 1.4, y + 4.4, 1.7], [x, -6, z], P.shell, { cut: 0.4 }); s.box([half * 2 + 3, 1.2, 2.6], [x, Math.max(0.2, y - 3), z], P.edge, { cut: 0.5 }); }
  const deck = B - top; s.box([half * 2 + 1.8, 2, -deck + 0.6], [x, h - 2, (B + top) / 2], P.edge, { cut: 1.2, cap: P.deck }); // the landing at its head, and the way in behind the bays
  s.box([half * 2 - 1, 1.5, 0.9], [x - 0.3, h, B + 0.6], P.white, { cut: 0.2, cap: P.rose }); s.box([0.9, 1.5, -deck], [a - 0.3, h, (B + top) / 2], P.white, { cap: P.rose }); for (const z of [B + 1.4]) s.box([half * 2, h + 4, 1.8], [x, -6, z], P.shell);
  hang(c, [a - 0.9, h + 0.4, top], [a - 0.9, h + 0.4, B + 0.6], 7, 0.3);
}
/** The repair bay: a round lift on a ram under a curved gantry whose two arms reach over what stands on it, a marked pad for the next, and at level II a crane over that one too; at III a second pair of arms. */
function repairBay(c, level, bay) {
  const { s, glow } = c, { x, z, r, up } = liftAt(level), pad = padAt(level);
  s.lathe([x, 0, z], [[r + 1.6, -6], [r + 1, Y - 0.9], [r + 0.2, Y - 0.2], [r - 0.6, Y - 0.2], [r - 0.8, Y - 1.2], [0.01, Y - 1.2]], [P.rock, P.edge, P.rose, P.dark, P.dark], { seg: 26 });
  s.lathe([x, Y - 1.4, z], [[3.4, 0], [3.4, up - 0.4], [4.8, up]], [P.steel, P.dark], { seg: 14 }); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; s.rod([x + Math.cos(a) * 8, Y - 1.2, z + Math.sin(a) * 8], [x + Math.cos(a) * 3.6, Y + up - 1.6, z + Math.sin(a) * 3.6], 0.5, P.metal); }
  s.lathe([x, Y + up - 1.5, z], [[4.4, 0], [r - 1.6, 0.4], [r - 1.2, 1], [r - 1.2, 1.5], [r - 2.6, 1.5], [0.01, 1.5]], [P.dark, P.steel, P.white, P.edge, P.deck], { seg: 26 }); glow.lathe([x, Y + up - 0.75, z], [[r - 1.15, 0], [r - 1.15, 0.36]], L.rose, { seg: 26 });
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; s.stand([x + Math.cos(a) * (r - 2.7), Y + up, z + Math.sin(a) * (r - 2.7)], -a, () => s.box([0.7, 0.08, 2.6], [0, 0, 0], P.rose)); }
  // The gantry, one bow of stone from foot to foot behind it, its arms on a rail under the crown.
  const N = 26, bow = Array.from({ length: N + 1 }, (_, i) => { const a = Math.PI * (i / N); return [x + Math.cos(a) * (r + 1.8), 2 + Math.max(0, Math.sin(a)) ** 0.62 * 20.5, z - 7.4 + 2.6 * Math.sin(a)]; });
  const thick = (i) => 1.7 - 0.75 * Math.sin((Math.PI * i) / N); for (let i = 0; i < N; i++) s.rod(bow[i], bow[i + 1], thick(i), i === 4 || i === N - 5 ? P.rose : P.white, thick(i + 1), 8);
  s.box([18, 1.2, 1.8], [x, 20.6, z - 5], P.steel, { cut: 0.4 }); s.box([18.4, 0.5, 2.1], [x, 21.8, z - 5], P.rose, { cut: 0.4 }); // the rail its arms run on
  for (const e of [bow[0], bow[N]]) s.box([4.4, 9, 5], [e[0], -6, e[2]], P.shell, { cut: 0.9, top: [0.8, 0.8] });
  for (const u of [-5, 0, 5]) glow.box([2.6, 0.35, 0.6], [x + u, 20.3, z - 4.6], L.lamp);
  const arm = (u, reach, low) => { const from = [x + u, 20.4, z - 5]; s.box([2.6, 2.4, 2.6], [from[0], from[1] - 1, from[2]], P.steel, { cut: 0.5 }); const elbow = [x + u * 1.35, 16.4, z + 1 + reach], tip = [x + u * 0.86, low, z + 2.6 + reach]; s.rod(from, elbow, 0.75, P.metal, 0.55); s.lathe([elbow[0], elbow[1] - 0.8, elbow[2]], [[1.05, 0], [1.05, 1.6], [0.01, 1.6]], [P.rose, P.edge], { seg: 8 }); s.rod(elbow, tip, 0.5, P.rose, 0.3); glow.box([0.6, 0.8, 0.6], [tip[0], tip[1] - 0.6, tip[2]], L.pale); };
  arm(-7, 0, 13.6); arm(7, 0, 13.6); if (bay > 2) { arm(-4, 4.5, 14.4); arm(4, 4.5, 14.4); }
  // The next one's pad, flat in the ground; and what they work with.
  s.lathe([pad.x, 0, pad.z], [[pad.r + 0.6, -4], [pad.r, 0.5], [pad.r - 0.9, 0.55], [0.01, 0.55]], [P.rock, P.rose, P.deck], { seg: 22 }); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; glow.box([0.6, 0.3, 0.6], [pad.x + Math.cos(a) * (pad.r - 0.4), 0.5, pad.z + Math.sin(a) * (pad.r - 0.4)], L.gold); }
  if (bay > 1) { const f = [x + r + 1.6, 0, z - 8]; s.box([3, 17, 3], f, P.white, { cut: 0.6, top: [0.6, 0.6] }); s.box([3.3, 1.2, 3.3], [f[0], 15.2, f[2]], P.rose, { cut: 0.6 }); s.rod([f[0], 17, f[2]], [pad.x + 1.4, 19, pad.z - 1], 0.8, P.white, 0.5, 6); s.rod([f[0], 21.4, f[2]], [pad.x - 2, 18.6, pad.z - 3], 0.22, P.metal, 0.22, 3); s.rod([f[0], 16, f[2]], [f[0], 21.6, f[2]], 0.5, P.steel, 0.3); s.rod([pad.x + 0.6, 18.8, pad.z - 1.6], [pad.x + 0.6, 12.6, pad.z - 1.6], 0.16, P.dark, 0.16, 3); s.box([1.6, 1.4, 1.6], [pad.x + 0.6, 11.4, pad.z - 1.6], P.steel, { cut: 0.4 }); glow.box([0.5, 0.4, 0.5], [pad.x + 1.4, 19.4, pad.z - 1], L.gold); }
  const sx = hallEnd(level) + SIDE + 1.6; for (let i = 0; i < 3; i++) s.lathe([sx + 0.6, 0.2 + i * 1.3, 12.6], [[1.9, 0], [2.2, 0.6], [1.9, 1.2], [0.8, 1.2], [0.8, 0.5]], [P.dark, P.steel, P.dark, P.dark], { seg: 12 });
  for (let k = 0; k < bay; k++) s.lathe([sx + 1.2 + k * 0.2, 0, -13 + k * 4.2], [[1.7, 0], [1.7, 5.4], [1.1, 6.6], [0.01, 6.9]], [P.white, P.rose, P.edge], { seg: 12 });
}
/** The paving before its doors, with each door's lane marked to the way it takes. */
function apron({ s, glow }, level) {
  const x1 = padAt(level).x - 2, x0 = level > 1 ? RAMP.x + RAMP.half + 1.4 : HALL.x - SIDE, d = F + 16.5;
  s.box([x1 - x0, 6.3, d - 6], [(x0 + x1) / 2, -6, (F - 2 + d) / 2 - 2.2], P.rock, { cut: 5, cap: P.stone });
  s.quad([HALL.x - 2, Y + 0.5, F + 1], [HALL.x - 3, 0.34, F + 6], [hallEnd(level) + 3, 0.34, F + 6], [hallEnd(level) + 2, Y + 0.5, F + 1], P.deck);
  for (const e of [[HALL.x - 2, HALL.x - 3], [hallEnd(level) + 2, hallEnd(level) + 3]]) s.tri([e[0], Y + 0.5, F + 1], [e[1], 0.3, F + 6], [e[1], 0.3, F + 1], P.edge);
  for (let i = 0; i <= BAYS[level][0]; i++) if (i !== 1) for (let q = 0; q < 3; q++) glow.box([0.5, 0.12, 1.7], [HALL.x + i * BAY, 0.36, F + 7.4 + q * 2.8], L.pale);
}
/** The Garage at `level` with its repair bay at `bay`. */
export function garage(c, level, bay = 1) {
  const { s } = c, x1 = hallEnd(level), w = x1 - HALL.x + SIDE * 2;
  s.box([w + 3, 6 + Y, deep + 5], [(HALL.x + x1) / 2, -6, mid], P.rock, { cut: 3, cap: P.floor });
  apron(c, level);
  for (let f = 0; f < BAYS[level][1]; f++) floorOf(c, level, f);
  roof(c, level); tower(c, level); if (level > 1) ramp(c);
  repairBay(c, level, bay);
  for (const [a, b, size] of [[HALL.x - SIDE - 0.5, F + 6, 13], [x1 + SIDE + 0.5, F + 6, 13], [padAt(level).x + 5.4, padAt(level).z + 8.2, 11]]) { s.box([0.8, 7, 0.8], [a, 0, b], P.steel, { top: [0.6, 0.6] }); lampAt(c, [a, 7, b], L.gold, size); }
  s.stand([HALL.x - 0.5, 0.3, 16.4], 0, () => litter(c, [5, 3.4], 0, 4, level + Math.round(hash(level, 3) * 5)));
}
/** How high it stands at each level. */
export const GARAGE_HIGH = Object.freeze([26, 42, 46]);
