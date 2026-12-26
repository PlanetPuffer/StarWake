// The nine buildings a pilot can put on the yard's lots, each at its three levels and told by its outline alone: round
// garden towers, great arches, a ring of blades, a sawtooth hall, a dish, tall cranes, a row of round targets, a slim
// lantern, a low round-cornered hall with its pad. And what the town fills itself with between them.
import { L, P, berth, dish, hang, hash, jib, litter, mast, within } from './parts.js';
import { SECTION, TAU } from './soup.js';

/** The lot's own stand, [w, l] across, its corners marked; `lid` its floor. */
const plinth = (c, w, l, lid = P.floor) => { c.s.box([w, 11, l], [0, -8, 0], P.rock, { cut: 4, top: [0.97, 0.97], cap: lid }); for (const [k, m] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { c.s.box([6, 0.5, 1.2], [k * (w / 2 - 6), 3, m * (l / 2 - 1.6)], P.rose); c.s.box([1.2, 0.5, 6], [k * (w / 2 - 1.6), 3, m * (l / 2 - 6)], P.rose); } };
/** A lot with nothing on it yet. */
export function emptyLot(c) {
  c.s.box([44, 9, 37], [0, -8, 0], P.rock, { cut: 4, cap: P.deck });
  for (const [k, m] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { c.s.box([9, 0.6, 2], [k * 16, 1, m * 17], P.rose); c.s.box([2, 0.6, 9], [k * 20.4, 1, m * 12.6], P.rose); c.glow.box([7, 0.12, 0.8], [k * 14, 1.1, m * 14.6], L.pale); c.glow.box([0.8, 0.12, 6], [k * 17.6, 1.1, m * 11.6], L.pale); }
  c.glow.box([8, 0.12, 1.5], [0, 1.1, 0], L.pale); c.glow.box([1.5, 0.12, 8], [0, 1.1, 0], L.pale);
}

/** A round house of `n` floors, a planted balcony round each and a glazed garden under its cap. Its height. */
function roundHouse(c, [x, z], R, n) {
  const { s } = c; let y = 3;
  s.lathe([x, y, z], [[R * 1.12, 0], [R * 1.06, 1.4], [R * 0.94, 1.6]], [P.shell, P.edge], { seg: 14 }); y += 1.2;
  for (let k = 0; k < n; k++, y += 4.6) {
    const r = R * (1 - 0.035 * k);
    s.lathe([x, y, z], [[r * 0.94, 0], [r * 0.94, 3.4], [r * 1.16, 3.5], [r * 1.2, 4.9], [r * 1.1, 4.9], [r * 1.09, 4.4], [r * 0.9, 4.4]], [P.windows, P.shell, P.white, P.edge, P.green, P.green], { seg: 14 });
    for (let q = 0; q < 4; q++) { const a = (q * TAU) / 4 + k * 1.1, b = a + 0.7; hang(c, [x + Math.cos(a) * r * 1.2, y + 4.7, z + Math.sin(a) * r * 1.2], [x + Math.cos(b) * r * 1.2, y + 4.7, z + Math.sin(b) * r * 1.2], 3, 0.3); }
  }
  const r = R * (1 - 0.035 * n);
  s.lathe([x, y, z], [[r * 0.8, 0], [r * 0.8, 2.6], [r * 1.02, 2.8], [r * 1.02, 3.6], [r * 0.86, 5.2], [r * 0.5, 6.6], [0.01, 7.2]], [P.garden, P.shell, P.rose, P.green, P.green, P.green], { seg: 14 });
  return y + 7;
}
const hallOf = (c, [w, h, l], at) => { c.s.box([w, h, l], at, P.white, { cut: 1.4, top: [0.97, 0.94], cap: P.floor }); c.s.box([w + 0.5, 1, l + 0.5], [at[0], at[1] + h - 2.2, at[2]], P.edge, { cut: 1.4, top: [0.99, 0.99] }); };
/** One great open arch, lit inside, `k` its size, `decks` of berths in it, `ships` in its mouth: [id, x, z, deck]. */
function arch(c, at, k, decks, ships) {
  const { s, glow } = c, size = (p) => p.map((v) => v * k);
  within(c, at, 0, () => s.turned(size, () => glow.turned(size, () => {
    s.hull([[-19, 18.5, 17, 0, 1], [-17, 21, 21, 0, 1], [10, 22, 23.5, 0, 1], [16, 23, 25, 0, 1]], (z, j) => (z > 11 ? P.rose : j === 0 || j === 5 ? P.dusk : j === 3 ? P.white : P.shell), { section: SECTION.hall, ends: [P.shell, null], open: true });
    s.hull([[-6.2, 17.4, 18, 0, 1.2], [15.9, 20.4, 22.4, 0, 1.2]], P.dark, { section: SECTION.hall, ends: [P.room, null], open: true });
    const lip = (z, [w0, h0], [w1, h1], ink) => { const p = ([u, v], w, h) => [u * w, 1 + v * h, z]; for (let j = 0; j < SECTION.hall.length - 1; j++) { const [a, b] = [SECTION.hall[j], SECTION.hall[j + 1]]; s.quad(p(a, w0, h0), p(b, w0, h0), p(b, w1, h1), p(a, w1, h1), ink); } };
    for (const z of [-12, -3, 6]) { s.hull([[z - 1, 22.9, 24.3, 0, 1], [z + 1, 22.9, 24.3, 0, 1]], P.edge, { section: SECTION.hall, open: true }); for (const e of [-1, 1]) lip(z + e, [20.6, 21.4], [22.9, 24.3], P.edge); }
    lip(16, [20.4, 22.6], [23, 25], P.edge);
    for (const e of [-1, 1]) { for (let q = 0; q < 4; q++) glow.box([0.6, 0.3, 2.6], [e * 14, 1.8, 2 + q * 5], L.lamp); s.box([1.2, 0.25, 20], [e * 16, 1.6, 10], P.edge); }
    s.turned(([x, y, z]) => [x, y + 24.6, z - 4], () => litter(c, [10, 20], 0, 5, 3));
    for (let d = 0; d < decks; d++) { // decks of berths inside, a lit wall behind each
      const y = 1.4 + (d * 6.6) / k, w = d === 0 ? 34 : 30; if (d) s.box([w, 1, 15], [0, y - 1, 1.5], P.edge, { cap: P.deck }); s.box([w - 3, 4.6 / k, 0.6], [0, y + 0.6, -5.6], P.room);
      for (let q = -1; q <= 1; q++) if (k > 0.6 || q) s.box([1, 6 / k, 4], [q * w * 0.25, y, -3.6], P.steel);
    }
    for (const [id, x, z, d = 0] of ships) berth(c, id, [x / k, 1.4 + (d * 6.6) / k, z / k]);
  })));
}

export const BUILDINGS = {
  homes(c, lv) { // round garden towers of different height, close together
    plinth(c, 46, 39, P.green);
    const set = [[[[-6, 0], 8.4, 2], [[11, 5], 6.4, 1]], [[[-9, -3], 8.6, 5], [[9, -6], 7.2, 3], [[3, 10], 6.6, 2]], [[[-10, -5], 9, 8], [[8, -9], 7.8, 6], [[15, 6], 6.4, 4], [[1, 9], 7, 3], [[-16, 11], 5.6, 2]]][lv - 1];
    set.forEach(([at, R, n], i) => { const y = roundHouse(c, at, R, n); if (lv > 1 && !i) mast(c, [at[0], y, at[1]], 9); });
  },
  hangar(c, lv) { // one arch, then two, then a great one between them with a flight deck over it; ships in every mouth
    const { s, glow } = c; plinth(c, 54, 44);
    if (lv === 1) arch(c, [-3, 2, -4], 0.66, 2, [['interceptor', 0, 9]]);
    if (lv === 2) { arch(c, [-12, 2, -4], 0.62, 2, [['interceptor', 0, 9]]); arch(c, [15, 2, -5], 0.5, 1, [['gunship', 0, 8]]); }
    if (lv === 3) {
      arch(c, [-17, 2, 0], 0.46, 1, []); arch(c, [18, 2, 0], 0.42, 1, []); arch(c, [0, 2, -5], 0.98, 3, [['gunship', 0, 14], ['wayfarer', -8, 5, 1], ['interceptor', 0, 5, 1], ['wayfarer', 8, 5, 1]]);
      for (const x of [-9, 9]) s.box([2.4, 27, 4], [x, 2, -20], P.white, { cut: 0.5 }); s.box([34, 2, 19], [0, 28, -13], P.white, { cut: 3, cap: P.deck }); s.box([35, 0.9, 20], [0, 28.4, -13], P.rose, { cut: 3, cap: P.deck }); for (const x of [-8, 8]) { s.lathe([x, 29.5, -12], [[5, 0], [5.8, 0]], P.edge, { seg: 20 }); if (x < 0) berth(c, 'nightjar', [x, 29.4, -12]); } for (const x of [-15, -5, 5, 15]) glow.box([0.7, 0.5, 0.7], [x, 29.4, -4.2], L.lamp);
    }
    const [x, z, h] = [[19, -13, 13], [2.5, -15, 22], [-22, -17, 34]][lv - 1]; // its control tower
    s.box([7, h, 7], [x, 3, z], P.white, { top: [0.7, 0.7], cut: 1.4 }); s.box([10, 4.4, 9], [x, 2 + h, z], P.windows, { top: [1.14, 1.14], cut: 2 }); s.box([12, 1.1, 11], [x, 6.4 + h, z], P.rose, { cut: 2, cap: P.floor }); mast(c, [x, 7.4 + h, z], 10);
  },
  power(c, lv) { // tall cooling blades in a ring round a bright column
    const { s, glow } = c, k0 = [0.56, 0.84, 1.16][lv - 1], n = [4, 6, 8][lv - 1]; plinth(c, 42, 38);
    const big = (p) => [p[0] * (0.62 + 0.38 * k0), 3 + (p[1] - 3) * k0, p[2] * (0.62 + 0.38 * k0)];
    s.turned(big, () => glow.turned(big, () => {
      s.lathe([0, 3, 0], [[15, 0], [14, 4], [9, 6], [7.6, 9]], [P.shell, P.edge, P.steel], { seg: 12 });
      glow.lathe([0, 12, 0], [[3.8, 0], [3.8, 20]], L.gold, { seg: 12 });
      for (const y of [14, 19, 24, 29]) s.lathe([0, y, 0], [[3.9, 0], [5.8, 0.2], [5.8, 1.9], [3.9, 2.1]], [P.dark, P.steel, P.dark], { seg: 12 });
      s.lathe([0, 32, 0], [[7, 0], [8.4, 1], [8.4, 4], [5, 7], [0.01, 7.4]], [P.dark, P.rose, P.white, P.edge], { seg: 12 });
      for (let k = 0; k < n; k++) s.stand([0, 3, 0], ((k + 0.5) / n) * TAU, () => {
        const blade = [[8.6, 3], [16.5, 0], [18, 12], [16.5, 30], [13.4, 37], [9.8, 34], [8.6, 14]];
        for (const x of [-0.9, 0.9]) s.fan(blade.map(([z, y]) => [x, y, z]), P.white); blade.forEach(([z, y], i) => { const [q, v] = blade[(i + 1) % blade.length]; s.quad([-0.9, y, z], [0.9, y, z], [0.9, v, q], [-0.9, v, q], i > 2 && i < 5 ? P.rose : P.edge); });
        for (let v = 6; v < 30; v += 4.8) s.box([2.8, 0.9, 6.4], [0, v, 12.6], P.dark);
      });
    }));
    for (const k of [-1, 1]) { s.lathe([k * 16, 3, 14.5], [[2.6, 0], [2.6, 6], [1.8, 7.6], [0.01, 8]], [P.steel, P.rose, P.steel], { seg: 10 }); s.rod([k * 15, 6, 12.6], [k * 7, 6, 7], 0.8, P.dark); }
  },
  workshop(c, lv) { // a long hall under a sawtooth roof, a ship being built at its open front
    const { s, glow } = c, n = lv + 1, w = [28, 38, 46][lv - 1], h = [8, 11, 14][lv - 1], bay = w / n; plinth(c, 48, 40);
    hallOf(c, [w, h, 19], [0, 3, -9]);
    for (let k = 0; k < n; k++) { // a tooth: steep glass one side, a long slope the other
      const x0 = -w / 2 + k * bay + 0.3, x1 = x0 + bay - 0.6, y = 3 + h, t = 5 + lv, F = 0.2, B = -18.2, tip = x0 + bay * 0.24, m = -w / 2 + (k + 0.5) * bay;
      s.quad([x0, y, F], [x0, y, B], [tip, y + t, B], [tip, y + t, F], P.windows); s.quad([tip, y + t, F], [tip, y + t, B], [x1, y, B], [x1, y, F], P.white); for (const z of [F, B]) s.tri([x0, y, z], [x1, y, z], [tip, y + t, z], P.shell); s.rod([tip, y + t, F + 0.3], [tip, y + t, B - 0.3], 0.6, P.rose, 0.6, 4);
      s.box([bay - 2.6, h - 3, 1], [m, 3, 0.4], k % 2 ? P.room : P.dark); s.box([bay - 1.6, 1.2, 1.8], [m, h, 0.8], P.rose, { cut: 0.3 });
    }
    const long = [15, 20, 26][lv - 1]; // the hull on its blocks, plated at the stern and bare ribs at the bow
    s.stand([-long / 2 - 3, 9.4, 11], Math.PI / 2, () => {
      s.hull([[0, 3.4, 3], [3, 4.6, 3.6], [long * 0.55, 4.8, 3.6]], (z, j) => (z < 3 ? P.rose : j % 2 ? P.white : P.shell), { ends: [P.black, P.dark] }); s.hull([[long * 0.55, 3.4, 2.4], [long, 1.2, 0.9]], P.dark, { ends: [null, P.dark] });
      for (let q = 0; q < 4; q++) { const z = long * (0.62 + q * 0.1), k = 1 - q * 0.2; s.hull([[z - 0.35, 4.8 * k, 3.6 * k], [z + 0.35, 4.8 * k, 3.6 * k]], P.metal, { ends: [P.metal, P.metal] }); }
    });
    for (let q = 0; q < 3; q++) s.box([1.4, 4, 8], [-long / 2 + 1 + q * long * 0.36, 3, 11], P.steel);
    for (const x of [-w / 2 + 2, w / 2 - 2]) glow.box([0.8, 0.8, 0.8], [x, 3 + h, 1.4], L.lamp);
    if (lv > 2) { for (const x of [-19, 19]) { for (const z of [4.4, 17.6]) s.box([1.8, 15, 1.8], [x, 3, z], P.rose, { top: [0.8, 0.8] }); s.box([2.2, 1.6, 15.4], [x, 17.6, 11], P.shell); } s.box([40, 2.2, 2.6], [0, 19, 11], P.rose, { cut: 0.4 }); s.box([5, 3, 4], [6, 16.6, 11], P.steel, { cut: 0.6 }); }
  },
  radar(c, lv) { // one great dish on a braced leg; two small ones by it at last
    const { s } = c, R = [8.6, 13, 18.5][lv - 1], h = [9, 14, 19][lv - 1]; plinth(c, 40, 38);
    s.box([19, 8, 14], [0, 3, -7], P.windows, { top: [0.86, 0.8], cut: 2, cap: P.floor }); s.box([20, 1.2, 15], [0, 10.6, -7], P.rose, { cut: 2, cap: P.fine });
    s.lathe([0, 10, -5], [[5.4, 0], [3.2, h * 0.7], [4.6, h * 0.8], [4.6, h], [2.5, h + 2]], [P.white, P.edge, P.steel, P.dark], { seg: 8 }); for (const k of [-1, 1]) s.rod([k * 9, 11, -10], [k * 2, 10 + h * 0.8, -5], 0.7, P.metal);
    dish(c, [0, 12 + h, -1], R, 0.95);
    if (lv > 1) mast(c, [9, 11, -11], 20);
    if (lv > 2) for (const k of [-1, 1]) { s.box([4, 5.4, 4], [k * 14, 3, 12], P.shell, { top: [0.6, 0.6], cut: 0.6 }); dish(c, [k * 14, 10, 12.6], 5, 0.6); }
  },
  builders(c, lv) { // tall cranes over stacked plates, small repair drones at work round them
    const { s, glow } = c; plinth(c, 48, 40, P.deck);
    hallOf(c, [15 + lv * 2, 7 + lv, 11], [-13, 3, -12]); s.box([9, 5, 0.6], [-13, 3, -6.4], P.room);
    const stack = (x, z, n, w, l) => { for (let k = 0; k < n; k++) s.box([w - (k % 2) * 0.8, 1.1, l - (k % 3) * 0.5], [x + 0.5 * hash(k, x), 3 + k * 1.4, z], [P.white, P.shell, P.patch, P.roseplate][k % 4]); };
    stack(-15, 7, 3 + lv, 11, 7); if (lv > 1) { stack(-3, 12, 5, 9, 6); stack(15, 13, 4, 8, 7); } if (lv > 2) stack(-17, 15, 7, 8, 5);
    const slab = () => { s.box([7, 1, 4.4], [0, -2.6, 0], P.white); for (const e of [-1, 1]) s.rod([e * 3, -1.6, 0], [0, 0, 0], 0.14, P.dark, 0.14, 3); };
    jib(c, [8, 3, -8], [24, 34, 46][lv - 1], [20, 25, 31][lv - 1], -0.75, { load: slab }); if (lv > 2) jib(c, [-4, 3, -3], 30, 22, 1.2, { load: slab, drop: 15 });
    const drone = (at) => within(c, at, at[0], () => { s.box([3, 1.5, 3], [0, 0, 0], P.white, { cut: 0.8, cap: P.rose }); for (const [p, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { s.rod([p, 0.8, q], [p * 2.6, 1.1, q * 2.6], 0.24, P.steel, 0.24, 3); s.lathe([p * 2.9, 0.9, q * 2.9], [[1.2, 0], [1.2, 0.5], [0.01, 0.5]], [P.edge, P.dark], { seg: 8 }); } s.rod([0, 0, 0], [0.4, -1.6, 0.8], 0.2, P.metal, 0.1, 3); glow.box([0.5, 0.5, 0.5], [0.4, -1.9, 0.8], L.gold); });
    [[17, 8, 3], [-6, 16, 6], [19, 19, -3], [-20, 13, 2], [2, 25, 9]].slice(0, lv * 2 - 1).forEach(drone);
  },
  gunnery(c, lv) { // a low hall, and a walled range beside it: a training gun at one end, a row of great round targets at the other
    const { s, glow } = c, n = lv + 1, R = [5, 5.8, 6.6][lv - 1]; plinth(c, 50, 40, P.stone);
    hallOf(c, [30 + lv * 5, 6.4, 9], [0, 3, -14]); s.box([28 + lv * 5, 2.6, 0.6], [0, 5, -9.4], P.windows); if (lv > 1) { s.box([14, 4.6, 7], [-8, 9.2, -14], P.windows, { cut: 1.2, top: [0.9, 0.84], cap: P.shell }); s.box([15, 0.8, 8], [-8, 13.6, -14], P.rose, { cut: 1.2 }); }
    s.box([1.6, 4.4, 27], [-23.4, 3, 5], P.rock, { cut: 0.3 }); s.box([48, 3.4, 1.6], [0, 3, 18.4], P.rock, { cut: 0.3 }); s.box([2.4, 9, 27], [23, 3, 5], P.rock, { top: [0.6, 0.96], cut: 0.4 });
    for (let k = 0; k < n; k++) { // the targets, leaning back a little, face on to where you come from
      const x = 19 - k * (R * 1.75), z = 14 - k * 5.6; s.box([1.4, 4, 1.4], [x, 3, z - 1], P.steel);
      s.turned(([p, q, r]) => [x + p, 7 + R * 0.7 + r * 0.97, z + q - r * 0.24], () => [[1, P.steel], [0.9, P.shell], [0.4, P.rose], [0.2, P.edge]].forEach(([w, ink], q) => s.lathe([0, q * 0.12, 0], [[R * w * 0.86, -1], [R * w * 0.86, 0], [0.01, 0]], [P.steel, ink], { seg: 18 })));
    }
    for (let k = 0; k < 4; k++) s.box([0.5, 0.3, 24], [-6 + k * 6, 3, 5], P.edge);
    s.lathe([-15.5, 3, 6], [[6.4, 0], [6, 1.6], [0.01, 1.6]], [P.edge, P.deck], { seg: 10 });
    s.stand([-15.5, 4.4, 6], 1.9, () => { s.lathe([0, 0, 0], [[3.8, 0], [3.2, 2.4], [2.4, 3]], [P.shell, P.edge], { seg: 8 }); s.box([5.4, 4, 6], [0, 2.8, -0.6], P.white, { cut: 1, top: [0.7, 0.8], cap: P.rose }); for (const e of [-1.1, 1.1]) { s.rod([e, 5, 2], [e, 7.4, 13], 0.55, P.steel, 0.45); s.rod([e, 7.2, 12.2], [e, 7.5, 13.6], 0.8, P.dark, 0.8); } });
    if (lv > 2) { s.box([7, 16, 7], [17, 3, -14.5], P.white, { cut: 1.2, top: [0.72, 0.72] }); s.box([9, 4, 9], [17, 18, -14.5], P.windows, { cut: 1.6, top: [1.1, 1.1], cap: P.rose }); glow.box([0.8, 0.8, 0.8], [17, 22.4, -14.5], L.rose); }
  },
  beacon(c, lv) { // a slim stayed mast with a lantern for a head
    const { s, glow } = c, h = [22, 33, 45][lv - 1], R = [2.6, 3.4, 4.4][lv - 1], y = 9 + h * 0.88; plinth(c, 36, 36, P.green);
    s.lathe([0, 3, 0], [[10, 0], [9, 3], [6, 4], [5, 6]], [P.shell, P.edge, P.rose], { seg: 10 }); s.lathe([0, 9, 0], [[3.6, 0], [1.9, h * 0.34], [1.5, h * 0.8], [2.6, h * 0.86], [2.6, h * 0.88]], [P.white, P.white, P.shell, P.edge], { seg: 10 });
    for (const v of [0.3, 0.56].slice(0, lv)) s.lathe([0, 9 + h * v, 0], [[2, 0], [3.2, 0.3], [3.2, 1.3], [2, 1.6]], [P.edge, P.rose, P.edge], { seg: 10 });
    glow.lathe([0, y + 0.6, 0], [[R * 0.86, 0], [R, R * 0.8], [R * 0.86, R * 1.7]], L.gold, { seg: 10 });
    s.lathe([0, y - 0.4, 0], [[R * 0.4, -1], [R * 1.5, 0], [R * 1.5, 0.9], [R * 0.9, 1]], [P.shell, P.edge, P.rose], { seg: 10 }); s.lathe([0, y + R * 1.8, 0], [[R * 1.3, 0], [R * 1.3, 0.6], [R * 0.5, R * 0.9], [0.01, R]], [P.rose, P.white, P.edge], { seg: 10 }); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, X = Math.cos(a) * R * 1.2, Z = Math.sin(a) * R * 1.2; s.rod([X, y, Z], [X, y + R * 1.8, Z], 0.26, P.edge, 0.26, 4); }
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.4, X = Math.cos(a) * 15, Z = Math.sin(a) * 15; s.rod([X, 3, Z], [0, 9 + h * 0.8, 0], 0.26, P.metal, 0.26, 4); s.box([4, 2.4, 4], [X, 3, Z], P.shell, { cut: 0.8, top: [0.7, 0.7], cap: P.rose }); if (lv > 2) s.lathe([X * 0.6, 3, Z * 0.6], [[2.8, 0], [2.8, 4], [1.6, 5.6], [0.01, 5.8]], [P.windows, P.edge, P.rose], { seg: 8 }); }
  },
  medical(c, lv) { // a low hall with round ends, glass all round, and a pad for the ship that brings them in
    const { s, glow } = c, w = [22, 27, 31][lv - 1], floors = lv > 1 ? 2 : 1, mid = -22.5 + w / 2; plinth(c, 50, 38, P.green);
    const pill = (long, r, y, profile, paints) => { const p = (i, [k, up]) => { const a = ((i + 0.5) / 24) * TAU; return [mid + Math.cos(a) * r * k + Math.sign(Math.cos(a)) * (long / 2 - r) * Math.min(1, k * 2), y + up, -3 + Math.sin(a) * r * k]; }; for (let j = 0; j < profile.length - 1; j++) for (let i = 0; i < 24; i++) s.quad(p(i, profile[j]), p(i + 1, profile[j]), p(i + 1, profile[j + 1]), p(i, profile[j + 1]), paints[j]); };
    for (let k = 0; k < floors; k++) pill(w - k * 7, 9.6 - k * 1.7, 3 + k * 6.2, [[1.04, 0], [1.04, 1.2], [0.96, 1.4], [0.96, 4.4], [1.08, 4.6], [1.08, 6], [0.98, 6.6], [0.5, 6.6], [0.01, 6.6]], [P.white, P.edge, P.room, P.edge, P.white, P.edge, ...Array(2).fill(k === floors - 1 ? P.fine : P.green)]);
    s.stand([mid, 3.4 + floors * 6.2, -3], 0.8, () => { for (const [k, ink] of [[1, P.rose], [-1, P.steel]]) { s.box([5, 0.7, 5], [0, 0, k * 2.5], ink); s.lathe([0, 0, k * 5], [[2.5, 0], [2.5, 0.7], [0.01, 0.7]], ink, { seg: 16 }); } }); // its sign, a capsule: never a cross, which the law keeps for the Red Cross
    const R = [7.4, 8.6, 9.6][lv - 1], px = 23.4 - R, py = lv > 1 ? 9 : 6; s.lathe([px, 3, 6], [[R * 0.5, 0], [R * 0.5, py - 4], [R, py - 2.4], [R, py - 1], [R * 0.94, py - 0.8], [0.01, py - 0.8]], [P.shell, P.steel, P.edge, P.edge, P.deck], { seg: 20 }); s.lathe([px, 2.4 + py, 6], [[R * 0.6, 0], [R * 0.72, 0]], P.rose, { seg: 20 }); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; glow.box([0.7, 0.4, 0.7], [px + Math.cos(a) * R * 0.9, 2.2 + py, 6 + Math.sin(a) * R * 0.9], L.pale); }
    if (lv > 1) s.box([w * 0.3, 1, 3.4], [px - R, 1 + py, 2], P.edge); if (lv > 2) berth(c, 'tendership', [px, 2.4 + py, 6]);
  },
};
/** How high each stands at its three levels. */
export const HIGH = { homes: [18, 34, 50], hangar: [22, 32, 42], power: [24, 36, 48], workshop: [20, 26, 32], radar: [28, 40, 52], builders: [32, 44, 58], gunnery: [16, 18, 24], beacon: [36, 48, 62], medical: [12, 18, 20] };

/** What comes by itself between them. Each stands about the origin, within 19 of it; `grow`: how much of it there is, 0 to 1. */
export const TOWN = {
  house(c) { const { s } = c; s.box([9, 6, 7], [0, 0, 0], P.rock, { cut: 1.4, top: [0.88, 0.84], cap: P.green }); s.box([6.6, 3, 0.7], [0, 1.2, 3.2], P.room); s.box([9.6, 0.8, 7.4], [0, 5.6, 0], P.edge, { cut: 1.4, top: [0.94, 0.94], cap: P.green }); },
  vault(c) { const { s } = c; s.turned(([p, q, r]) => [r, q, p], () => { s.hull([[-6.5, 4, 5], [6.5, 4, 5]], (_, j) => (j === 2 ? P.edge : P.garden), { section: SECTION.hall, open: true, ends: [P.shell, P.shell] }); for (const v of [-6.5, -2.2, 2.2, 6.5]) s.hull([[v - 0.35, 4.2, 5.3], [v + 0.35, 4.2, 5.3]], P.edge, { section: SECTION.hall, open: true, ends: [P.edge, P.edge] }); }); },
  houses(c, salt, grow) { // white rock houses round a small court, some with a second floor
    const { s } = c;
    [[-9, -8, 1.25], [9, -9, 1.1], [-11, 8, 1], [10, 7, 1.2], [0, 1, 0.9]].slice(0, Math.round(5 * grow)).forEach(([x, z, k], i) => s.stand([x, 0, z], hash(i, salt) * 0.9 - 0.45, () => { TOWN.house(c); if ((i + salt) % 2 === 0) { s.box([5.6, 4.4, 5], [1.2, 5.8, -0.6], P.windows, { cut: 0.8, top: [0.94, 0.94] }); s.box([6.4, 0.8, 5.8], [1.2, 10, -0.6], P.rose, { cut: 0.8, cap: P.green }); } }, k));
  },
  market(c, salt, grow) { // rows of stalls under pitched cloth, white and pink in turn
    const { s, glow } = c; s.box([34, 1, 24], [0, -0.4, 0], P.stone, { cut: 3 });
    for (let r = 0; r < 2; r++) for (let k = 0; k < Math.round(5 * grow); k++) { const x = -13 + k * 6.6, z = r ? 6 : -6, cloth = (k + r) % 2 ? P.rose : P.edge; for (const e of [-1, 1]) { s.quad([x - 2.8, 6.6, z], [x + 2.8, 6.6, z], [x + 2.8, 4.4, z + e * 4], [x - 2.8, 4.4, z + e * 4], cloth); for (const q of [-2.5, 2.5]) s.rod([x + q, 0.6, z + e * 3.6], [x + q, 4.6, z + e * 3.6], 0.16, P.metal, 0.16, 3); } s.box([4.4, 1.8, 3], [x, 0.6, z], P.patch, { cut: 0.2, cap: k % 2 ? P.green : P.rose }); if (k % 2) glow.box([0.5, 0.5, 0.5], [x, 4.4, z], L.gold); }
  },
  garden(c, salt, grow) { // beds round a pool
    const { s, glow } = c; s.lathe([0, -0.4, 0], [[16, 0], [16, 1.2], [15, 1.4], [0.01, 1.2]], [P.stone, P.edge, P.stone], { seg: 16 }); s.lathe([0, 0.8, 0], [[5.4, 0], [5.4, 1.2], [4.6, 1.2], [4.6, 0.7], [0.01, 0.7]], [P.shell, P.edge, P.shell, P.cool], { seg: 16 });
    for (let k = 0; k < Math.round(8 * grow); k++) s.stand([0, 0, 0], (k / 8) * TAU, () => { s.box([5.2, 1.6, 5], [0, 0.8, 10.4], P.edge, { cut: 0.6, cap: P.green }); s.lathe([0, 1.6, 10.4], [[1.9, 0], [2.2, 1.6], [1.2, 3.1], [0.01, 3.4]], k % 3 === 0 ? P.rose : P.green, { seg: 6, turn: k }); });
    glow.box([0.8, 0.8, 0.8], [0, 2.4, 0], L.pale);
  },
  greenhouse(c, salt, grow) { for (let k = 0; k < Math.round(3 * grow); k++) c.s.stand([0, 0, -10 + k * 10], 0, () => { c.s.turned(([x, y, z]) => [x * 1.7, y * 1.1, z], () => TOWN.vault(c)); c.s.box([24, 0.8, 9.4], [0, -0.3, 0], P.stone); }); },
};
