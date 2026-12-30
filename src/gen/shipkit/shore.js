// What stands about the Breaking Shore's hulls (its layout: gen/shore.js), drawn with the ship kit: what its people live in,
// what they hang out and sail in, and what they work with. A home has its back at z = 0, its front to +z and its foot at
// y = 0. What the kit calls `lamp` is a window here, `fibre` cloth and `fire` a furnace; a window's and a cloth's number
// (`tag`) tells it from the others, for its light and its colour. What is solid of each: gen/shore.js STANDING.
import { createRng } from '../../core/rng.js';
import { UNIT } from '../shore.js';

const STEEL = Object.freeze({ body: 0x98a0a8, accent: 0xffffff, patch: 0xc4c8c8, dark: 0x4a5058, metal: 0xa4a9ae, glass: 0x18242e, soot: 0x1a1a1c, iron: 0x9a5a4a, primer: 0x6a8478, lamp: 0x18242e, fire: 0xff4c10 });
const WALLED = Object.freeze({ ...STEEL, iron: 0x8c9aa0 });
const IRONWORK = Object.freeze({ ...STEEL, dark: 0x868e98, iron: 0xc08a76 }); // of the works: plain against the sand
const P = { both: false };
const box = (k, size, at, paint, o = {}) => k.box(size, at, { paint, ...P, ...o });
const up = (k, x, z, rows, seg = 12) => k.drum([x, 0], rows.map(([y, r, paint]) => [y, r, r, paint]), { ...P, seg, stand: [0, z] });
const round = (k, rows, seg = 18) => k.drum([0, 0], rows.map(([z, r, paint]) => [z, r, r, paint]), { ...P, seg });
const pipe = (k, points, r, paint = 'metal', seg = 7) => { for (let i = 1; i < points.length; i++) k.rod(points[i - 1], points[i], r, { paint, seg }); };

// ---- homes ----
let pane = 0;
/** One lit window, told apart from every other so that some stay dark. */
const pane_ = (k, p, w = 0.32, h = 0.26, rot = null) => { box(k, [w + 0.12, h + 0.12, 0.06], p, 'dark', { cut: 0, rot }); k.tag((pane = (pane % 60) + 1), () => box(k, [w, h, 0.09], [p[0], p[1], p[2] + 0.015], 'lamp', { cut: 0, rot })); };
const row = (k, x0, x1, y, z, n) => { for (let i = 0; i < n; i++) pane_(k, [x0 + ((x1 - x0) * (i + 0.5)) / n, y, z]); };
const patches = (k, r, w, y0, y1, z, n) => { for (let i = 0; i < n; i++) box(k, [r.range(0.5, 1.1), r.range(0.4, 0.8), 0.05], [r.range(-w / 2 + 0.4, w / 2 - 0.4), r.range(y0, y1), z + r.range(0, 0.02)], r.pick(['iron', 'patch', 'accent', 'dark', 'primer']), { cut: 0.02, rot: [0, 0, r.range(-0.14, 0.14)] }); };
const awning = (k, x, y, z, w, d) => k.tag((pane = (pane % 60) + 1), () => k.drape([0, 1, 2].map((i) => Array.from({ length: 5 }, (_, j) => [x + (j / 4 - 0.5) * w, y - (i / 2) * d * 0.42 - 0.12 * Math.sin((j / 4) * Math.PI) * (i / 2), z - 0.2 + (i / 2) * (d + 0.2)])), { paint: 'fibre', way: [0, 1, 0.3] }));
const struts = (k, w, d, drop, top = -0.05) => { for (const x of [-w * 0.38, w * 0.38]) k.rod([x, top, d * 0.9], [x, -drop, 0], 0.1, { paint: 'iron', seg: 5 }); };
const mast = (k, x, y, z, h) => { k.rod([x, y, z], [x + 0.04, y + h, z], 0.05, { r1: 0.02, paint: 'dark', seg: 4 }); for (let i = 1; i < 3; i++) k.rod([x - 0.3, y + h * (0.45 + i * 0.16), z], [x + 0.3, y + h * (0.47 + i * 0.16), z], 0.02, { paint: 'metal', seg: 3 }); };
const rail = (k, x0, x1, y, z) => { k.rod([x0, y + 0.42, z], [x1, y + 0.42, z], 0.03, { paint: 'metal', seg: 3 }); const n = Math.round((x1 - x0) / 1.1); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.rod([x, y, z], [x, y + 0.42, z], 0.025, { paint: 'metal', seg: 3 }); } };
const stackpipe = (k, x, z, y0, y1, r = 0.22) => up(k, x, z, [[y0, r, 'iron'], [y1, r * 0.85, 'soot'], [y1, r * 1.2, 'dark'], [y1 + 0.2, r * 1.2, 'dark'], [y1 + 0.2, 0.01, 'soot']], 7);
const roof = (k, w, d, y, z, lean, paint = 'accent') => { const n = Math.round(w / 0.3); k.drape([0, 1].map((i) => Array.from({ length: n * 2 + 1 }, (_, j) => [(j / (2 * n) - 0.5) * w, y - i * lean + (j % 2) * 0.09, z + (i - 0.5) * d])), { paint, way: [0, 1, 0] }); };
const HOUSES = {
  /** Storeys pushed out over one another, each its own scrap. */
  stack(k) {
    const r = createRng(11); let y = 0;
    [[4.4, 1.7, 2.6], [3.7, 1.5, 3.2], [4.1, 1.35, 2.3], [2.2, 1.2, 1.8]].forEach(([w, h, d], i) => {
      const x = [0, 0.35, -0.4, 0.7][i], rot = [0, [0.02, -0.07, 0.06, -0.12][i], [0, 0.02, -0.025, 0.04][i]];
      box(k, [w, h, d], [x, y + h / 2, d / 2], ['body', 'accent', 'iron', 'patch'][i], { cut: 0.12, rot }); box(k, [w + 0.35, 0.12, d + 0.35], [x, y, d / 2 + 0.1], 'dark', { cut: 0.03, rot });
      row(k, x - w * 0.38, x + w * 0.38, y + h * 0.56, d + 0.04, [4, 3, 4, 2][i]);
      if (i < 3) { patches(k, r, w, y + 0.3, y + h - 0.3, d + 0.02, 2); awning(k, x + r.range(-0.6, 0.6), y + h * 0.95, d + 0.05, 1.6, 0.8); }
      y += h;
    });
    box(k, [1.5, 0.1, 1.5], [0.7, y + 0.05, 0.9], 'dark', { rot: [0.15, 0, 0.1] }); mast(k, 0.2, y, 0.6, 2.2); pipe(k, [[-2.3, 0.2, 0.6], [-2.35, 3.6, 0.6], [-2.1, 4.9, 0.7]], 0.12, 'iron', 5); stackpipe(k, -1.2, 0.7, 4.4, 6.2); struts(k, 4.2, 2.6, 2.4);
  },
  /** A length of some ship's hull, laid down and lived in. */
  fuselage(k) {
    const R = 1.7;
    k.turned(([x, y, z]) => [z - 4, y + R + 0.2, x + 1.75], () => { round(k, [[0.2, 0.01, 'soot'], [0.2, R * 0.9, 'dark'], [0, R * 0.92, 'metal'], [0, R, 'body'], [2.6, R, 'accent'], [3.6, R, 'body'], [7.4, R * 0.96, 'patch'], [8, R * 0.86, 'iron'], [8, 0.01, 'iron']], 16); for (const z of [0.9, 3.7, 6.6]) round(k, [[z, R, 'dark'], [z, R + 0.12, 'dark'], [z + 0.16, R + 0.12, 'dark'], [z + 0.16, R, 'dark']], 16); });
    for (let i = 0; i < 7; i++) pane_(k, [-3.2 + i * 1.02, 2.35, 3.42], 0.42, 0.42); for (let i = 0; i < 4; i++) pane_(k, [-2.6 + i * 1.5, 1.25, 3.35], 0.3, 0.2);
    box(k, [7.6, 0.12, 1.6], [0, 0.35, 3.4], 'dark'); rail(k, -3.8, 3.8, 0.42, 4.15); box(k, [2.2, 1.1, 1.5], [1.6, 4.0, 1.7], 'iron', { rot: [0, 0.12, 0.03] }); row(k, 0.8, 2.4, 4.05, 2.5, 3); awning(k, -1.6, 3.7, 2.3, 2.2, 1.2); mast(k, 2.4, 4.5, 1.5, 1.8); stackpipe(k, -3, 1.4, 3, 5.4); struts(k, 6.6, 3.8, 2.6, 0.33);
  },
  /** A fuel tank stood on end, galleries round it. */
  tower(k) {
    up(k, 0, 2, [[-0.6, 0.6, 'dark'], [0, 1.5, 'iron'], [0.5, 1.7, 'body'], [2.6, 1.7, 'accent'], [3.6, 1.7, 'body'], [6.4, 1.7, 'patch'], [7.4, 1.35, 'patch'], [8, 0.6, 'dark'], [8.4, 0.5, 'dark'], [8.4, 0.01, 'dark']], 16);
    for (const y of [1.9, 4.5]) up(k, 0, 2, [[y, 1.7, 'dark'], [y, 2.45, 'dark'], [y + 0.12, 2.45, 'dark'], [y + 0.12, 1.7, 'dark']], 16);
    for (const [y, n, off] of [[1.2, 6, 0], [2.9, 7, 0.3], [5.3, 7, 0.1]]) for (let i = 0; i < n; i++) { const a = off + (i / n) * (Math.PI * 2); if (Math.sin(a) < -0.75) continue; k.turned(([x, yy, z]) => [Math.cos(a) * (1.7 + z) + Math.sin(a) * x, yy, 2 + Math.sin(a) * (1.7 + z) - Math.cos(a) * x], () => pane_(k, [0, y, 0.02])); }
    box(k, [1.9, 1.3, 1.6], [1.7, 5.3, 2.4], 'iron', { rot: [0, 0.3, 0] }); awning(k, 0, 3.7, 3.7, 1.8, 1); mast(k, 0, 8.3, 2, 2.6); pipe(k, [[-1.5, -0.4, 1.2], [-1.75, 6.6, 1.2], [-0.8, 7.7, 1.6]], 0.13, 'iron', 5); struts(k, 3, 2.6, 2);
  },
  /** A long low row under one patched roof, its fronts open and lit. */
  terrace(k) {
    const r = createRng(5);
    box(k, [9, 1.9, 2.6], [0, 0.95, 1.3], 'body', { cut: 0.08 }); box(k, [9.4, 0.14, 3.6], [0, 0, 1.8], 'dark', { cut: 0.03 });
    [-3.5, -1.2, 1.1, 3.4].forEach((x, i) => { box(k, [1.7, 1.25, 0.1], [x, 0.75, 2.6], 'dark', { cut: 0.02 }); k.tag(70 + i, () => box(k, [1.5, 1.05, 0.12], [x, 0.75, 2.62], 'lamp', { cut: 0 })); box(k, [1.4, 0.35, 0.3], [x, 0.3, 2.8], r.pick(['iron', 'patch']), { cut: 0.03 }); awning(k, x, 1.75, 2.65, 1.9, 1.05); });
    roof(k, 9.3, 3.1, 2.3, 1.45, 0.4); box(k, [3, 1.3, 2], [-2, 2.9, 1.1], 'iron', { rot: [0, 0.05, 0.02] }); row(k, -3.2, -0.8, 2.95, 2.13, 4); roof(k, 3.4, 2.4, 3.8, 1.1, 0.35, 'patch'); stackpipe(k, 1.6, 0.8, 2, 4.2); stackpipe(k, 3.6, 0.8, 2, 3.8); patches(k, r, 8.5, 0.5, 1.6, 2.62, 3); struts(k, 8.4, 3.4, 2.4);
  },
  /** An engine's bell turned on its side: a smelter's mouth, its fire lit. */
  forge(k) {
    k.turned(([x, y, z]) => [x, y + 2.3, z], () => { round(k, [[0, 1.1, 'dark'], [0.8, 1.2, 'metal'], [1.6, 1.5, 'iron'], [3, 2.05, 'body'], [4.4, 2.35, 'metal'], [4.6, 2.35, 'dark'], [4.6, 2.15, 'soot'], [3, 1.85, 'soot'], [2.4, 1.6, 'fire'], [2, 0.01, 'fire']], 20); for (const z of [1.7, 2.6, 3.6]) { const R = 1.5 + (z - 1.6) * 0.33; round(k, [[z, R, 'dark'], [z, R + 0.16, 'iron'], [z + 0.2, R + 0.22, 'dark'], [z + 0.2, R, 'dark']], 20); } });
    box(k, [5.4, 0.18, 5.2], [0, -0.1, 2.6], 'dark'); for (const s of [-1, 1]) for (const z of [2.2, 3.8]) box(k, [0.4, 1.9, 0.5], [s * 2, 0.8, z], 'iron', { rot: [0, 0, s * 0.4] });
    box(k, [2.2, 1.6, 1.8], [3.1, 0.8, 1.4], 'accent', { rot: [0, 0.1, 0] }); row(k, 2.3, 3.9, 0.95, 2.4, 2); stackpipe(k, 1.2, 0.8, 3.6, 7.6, 0.34); pipe(k, [[-2.6, 0, 1], [-2.6, 3.4, 1], [-1.2, 3.9, 1]], 0.18); struts(k, 5, 4.6, 3);
  },
  /** A thin crooked house, a watch room at its head. */
  spire(k) {
    let y = 0;
    for (const [w, h, x, a, p] of [[2.4, 2, 0, 0, 'body'], [2, 2.1, 0.2, 0.08, 'accent'], [2.2, 1.7, -0.1, -0.06, 'patch'], [1.6, 2, 0.15, 0.1, 'iron']]) { box(k, [w, h, w * 0.9], [x, y + h / 2, 1.3], p, { cut: 0.22, rot: [0, a * 2, a * 0.4] }); row(k, x - w * 0.3, x + w * 0.3, y + h * 0.6, 1.3 + w * 0.47, 2); box(k, [w + 0.3, 0.1, w * 0.9 + 0.3], [x, y, 1.3], 'dark', { cut: 0.02, rot: [0, a * 2, 0] }); y += h; }
    up(k, 0.1, 1.3, [[y, 0.8, 'dark'], [y + 0.2, 1.5, 'metal'], [y + 0.5, 1.6, 'body'], [y + 0.6, 1.55, 'lamp'], [y + 1.15, 1.45, 'dark'], [y + 1.3, 1.7, 'iron'], [y + 1.9, 0.4, 'dark'], [y + 2.1, 0.01, 'dark']], 12); mast(k, 0.1, y + 1.9, 1.3, 2.2); awning(k, 0, 1.9, 2.4, 1.6, 0.9); struts(k, 2.4, 2.2, 2.2);
  },
};

// ---- cloth and boats ----
/** Something small hung out, each piece its own colour. */
const hung = (k, p, w, h, rot = null) => k.tag((pane = (pane % 60) + 1), () => box(k, [w, h, 0.05], p, 'fibre', { cut: 0, rot }));
const HUNG = {
  /** Washing on a line between two poles. */
  washing(k) { const r = createRng(21), y = (x) => 4 - 0.55 * (1 - (x / 5) ** 2); for (const s of [-1, 1]) k.rod([s * 5, -0.6, 0], [s * 5.05, 4.3, 0], 0.08, { paint: 'dark', seg: 5 }); for (let x = -5; x < 5; x += 2) k.rod([x, y(x), 0], [x + 2, y(x + 2), 0], 0.025, { paint: 'dark', seg: 3 }); for (let x = -4.3; x < 4.3;) { const w = r.range(0.6, 1.3), h = r.range(0.8, 1.9); const a = r.range(-0.25, 0.25), m = h / 2 - 0.06; hung(k, [x + w / 2, y(x + w / 2) - m * Math.cos(a), -m * Math.sin(a)], w, h, [a, 0, 0]); x += w + r.range(0.12, 0.4); } },
  /** Flags on a line, slung from wall to wall: 16 across. */
  bunting(k) { const y = (x) => -1.5 * (1 - (x / 8) ** 2); for (let i = 0; i < 32; i++) { const x = -8 + i * 0.5; k.rod([x, y(x), 0], [x + 0.5, y(x + 0.5), 0], 0.02, { paint: 'dark', seg: 3 }); if (i % 3) hung(k, [x + 0.25, y(x) - 0.27, 0], 0.36, 0.5, [0.2 * Math.sin(i * 2.3), 0, 0]); } },
  /** A great sheet stretched over a market, on four poles. */
  canopy(k) {
    const high = (u, v) => 2.4 + 0.75 * Math.max(u * u, v * v) ** 1.5 + 0.14 * Math.sin(v * 4 + u);
    for (const x of [-4, 4]) for (const z of [-3, 3]) k.rod([x, -0.5, z], [x, high(z / 3.3, x / 4.3) + 0.25, z], 0.09, { paint: 'dark', seg: 5 });
    k.tag((pane = (pane % 60) + 1), () => k.drape(Array.from({ length: 6 }, (_, i) => Array.from({ length: 7 }, (_, j) => { const u = i / 2.5 - 1, v = j / 3 - 1; return [v * 4.3, high(u, v), u * 3.3]; })), { paint: 'fibre', way: [0, 1, 0] }));
    for (let i = 0; i < 5; i++) { const at = [-3 + i * 1.5, 1.2 * Math.sin(i * 2.2)]; box(k, [1, 0.8, 0.7], [at[0], 0.2, at[1]], 'iron', { cut: 0.04, rot: [0, i, 0] }); hung(k, [at[0], 0.6, at[1]], 1.1, 0.8, [1.57, i, 0]); } // stalls, a cloth over each
  },
  /** A small boat, its nose up, a sheet over its back. */
  boat(k) { box(k, [2, 1.1, 6.4], [0, 0.35, 0], 'accent', { nose: [0.15, 1], tail: [0.8, 0.9], cut: 0.3 }); box(k, [1.7, 0.1, 5], [0, 0.92, 0.3], 'iron', { nose: [0.4, 1] }); box(k, [1.2, 1, 1.4], [0, 1.4, 1.3], 'body', { cut: 0.1 }); box(k, [1.26, 0.35, 1.1], [0, 1.6, 1.2], 'glass', { cut: 0 }); awning(k, 0, 2.1, -1.5, 1.7, 2); k.rod([0, 1, -0.4], [0, 3.6, -0.4], 0.05, { paint: 'dark', seg: 4 }); hung(k, [0.4, 3.3, -0.4], 0.8, 0.5); },
};

// ---- works ----
const WORKS = {
  chimney(k) { up(k, 0, 0, [[0, 1.5, 'iron'], [1, 1.2, 'body'], [6, 0.95, 'accent'], [7, 0.93, 'body'], [13, 0.75, 'soot'], [15, 0.72, 'soot'], [15, 0.95, 'dark'], [15.6, 0.95, 'dark'], [15.6, 0.7, 'soot'], [14.8, 0.6, 'fire'], [14.6, 0.01, 'fire']], 14); for (const y of [3, 6.4, 9.8]) up(k, 0, 0, [[y, 1, 'dark'], [y, 1.3, 'dark'], [y + 0.12, 1.3, 'dark'], [y + 0.12, 0.9, 'dark']], 14); pipe(k, [[1.5, 0, 0.3], [1.2, 9, 0.3]], 0.12); },
  /** A winch house: a great drum of chain between two cheeks. */
  winch(k) { for (const s of [-1, 1]) k.sheet([[-2.6, 0], [2.6, 0], [1.2, 4], [-1.2, 4]].map(([a, b]) => [a, b]), s * 2, 0.5, { paint: 'accent', both: false, rot: [0, 0, Math.PI / 2], pivot: [0, 0, 0] }); k.turned(([x, y, z]) => [z, y + 2.4, x], () => { round(k, [[-2, 0.01, 'dark'], [-2, 2.2, 'dark'], [-1.8, 2.2, 'iron'], [-1.8, 1.4, 'iron'], [1.8, 1.4, 'iron'], [1.8, 2.2, 'dark'], [2, 2.2, 'dark'], [2, 0.01, 'dark']], 18); for (let i = 0; i < 6; i++) round(k, [[-1.7 + i * 0.58, 1.4, 'dark'], [-1.55 + i * 0.58, 1.75, 'metal'], [-1.3 + i * 0.58, 1.75, 'dark'], [-1.15 + i * 0.58, 1.4, 'dark']], 14); }); box(k, [3, 2.2, 2.6], [4.2, 1.1, 0], 'body'); box(k, [6.4, 0.5, 6], [0.6, 0.1, 0], 'dark'); row(k, 3.2, 5.2, 1.3, 1.34, 3); },
  link(k) { const n = 8; for (let i = 0; i < n; i++) { const p = (j) => { const a = (j / n) * (Math.PI * 2); return [Math.cos(a) * 0.55, 0, Math.sin(a) * 1.05]; }; k.rod(p(i), p(i + 1), 0.24, { paint: i % 3 ? 'iron' : 'dark', seg: 5 }); } },
  lamp(k) { k.rod([0, 0, 0], [0, 9, 0], 0.14, { r1: 0.09, paint: 'dark', seg: 5 }); box(k, [1.6, 0.5, 0.5], [0, 9, 0.2], 'dark'); k.tag(92, () => box(k, [1.4, 0.34, 0.2], [0, 8.95, 0.45], 'lamp', { cut: 0 })); },
  /** Cargo blocks still lashed in their stack. */
  cargo(k) {
    const r = createRng(9);
    [[0, 0, 0, 'accent'], [0.1, 1.42, 0.3, 'iron'], [1.8, 0, 0.4, 'patch'], [1.9, 1.42, -0.2, 'accent'], [1.1, 2.83, 0.1, 'body']].forEach(([x, y, z, paint]) => {
      const rot = [0, r.range(-0.1, 0.1), r.range(-0.04, 0.04)]; box(k, [1.75, 1.45, 4.6], [x, y, z], paint, { cut: 0.05, rot });
      for (let i = 0; i < 9; i++) box(k, [1.9, 1.25, 0.16], [x, y, z - 2 + i * 0.5], paint, { cut: 0, rot: [0, 0, rot[2]] });
      for (const e of [-1, 1]) box(k, [1.5, 1.2, 0.08], [x, y, z + e * 2.33], 'dark', { cut: 0.02, rot });
    });
  },
  /** Pipes in a heap, strapped. */
  pipes(k) { const r = createRng(6); for (let i = 0; i < 11; i++) { const a = i * 2.4, R = 0.42 * Math.sqrt(i), l = r.range(3.4, 6), z = r.range(-1.4, 1.4); k.turned(([x, y, zz]) => [x + Math.cos(a) * R * 1.4, y + Math.sin(a) * R * 1.4, zz + z], () => round(k, [[-l, 0.46, 'dark'], [-l, 0.52, i % 3 ? 'iron' : 'accent'], [l, 0.52, 'dark'], [l, 0.42, 'soot'], [-l, 0.4, 'soot']], 10)); } for (const z of [-1.8, 1.8]) round(k, [[z, 2.2, 'dark'], [z, 2.45, 'metal'], [z + 0.3, 2.45, 'dark'], [z + 0.3, 2.2, 'dark']], 16); },
  /** A slipway: two rails on sleepers, 24 long, down into the water. */
  slipway(k) {
    for (const s of [-1, 1]) box(k, [0.34, 0.6, 24], [s * 1.5, 0.7, 0], 'iron', { cut: 0.05 });
    for (let z = -11.4; z < 12; z += 1.9) box(k, [4.6, 0.5, 0.7], [0, 0.2, z], 'dark', { cut: 0.05 });
    for (const z of [-11.5, 11.5]) for (const s of [-1, 1]) box(k, [0.6, 1, 0.6], [s * 1.5, 0.9, z], 'accent', { cut: 0.08 });
  },
};

// ---- the yards ---- (sim/yards.js: what the rogues built there, and what is left of it)
/** A gun as it hangs, muzzles down, from (x, y): a house torn open, two barrels, one of them bent. */
const wreckedGun = (k, x, y) => k.turned(([a, b, c]) => { const t = 0.35; return [x + a * Math.cos(t) - b * Math.sin(t), y + a * Math.sin(t) + b * Math.cos(t), c]; }, () => {
  box(k, [1.5, 1.7, 2.1], [0, -0.9, 0], 'accent', { cut: 0.2 }); box(k, [1.1, 0.5, 2.3], [0.1, -0.35, 0], 'dark', { cut: 0.1 }); box(k, [0.4, 1.1, 1.2], [0.72, -1, 0.1], 'soot', { cut: 0.08, rot: [0, 0, 0.2] });
  up(k, 0, 0, [[-0.1, 0.9, 'dark'], [0.12, 0.9, 'dark'], [0.12, 0.3, 'dark'], [0.4, 0.2, 'metal'], [0.4, 0.01, 'metal']], 10);
  pipe(k, [[0.1, -1.6, -0.5], [0.2, -4, -0.55]], 0.19, 'dark'); pipe(k, [[0.1, -1.6, 0.5], [0.15, -3, 0.5], [0.75, -4, 0.7]], 0.19, 'dark');
});
const YARDS = {
  /** What a gun stands on, on a hull's back: a ring of plate on six legs of girder, welded down. Its top is 2 high (gen/shore.js MOUNT). */
  gunmount(k) {
    up(k, 0, 0, [[1.55, 0.6, 'dark'], [1.55, 2.5, 'dark'], [1.95, 2.55, 'accent'], [2, 2.45, 'metal'], [2, 0.01, 'metal']], 12);
    up(k, 0, 0, [[-1, 1.2, 'dark'], [1.7, 0.95, 'iron']], 10);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26, c = Math.cos(a), s = Math.sin(a); k.rod([c * 1.9, 1.7, s * 1.9], [c * 3.1, -1.1, s * 3.1], 0.2, { paint: 'iron', seg: 6 }); }
  },
  /** A length of the cable a yard's reactor feeds its guns by, as long as a chain's link lies apart. */
  cable(k) { round(k, [[-0.84, 0.01, 'dark'], [-0.84, 0.26, 'dark'], [-0.12, 0.26, 'dark'], [-0.1, 0.34, 'iron'], [0.1, 0.34, 'iron'], [0.12, 0.26, 'dark'], [0.84, 0.26, 'dark'], [0.84, 0.01, 'dark']], 7); },
  /** A gun shot off its mount, hanging by its chain over the hull's shoulder (+x), from the mount at the origin. */
  hunggun(k) {
    const way = [[0, 2.1, 0], [6, 1.6, 0], [11.6, 0.4, 0], [15.6, -2, 0], [18.6, -5.4, 0], [20.4, -9.6, 0], [20.9, -13, 0]];
    for (let i = 1; i < way.length; i++) k.rod(way[i - 1], way[i], 0.2, { paint: i % 2 ? 'iron' : 'dark', seg: 6 });
    wreckedGun(k, 20.95, -13);
  },
  /** A yard's reactor once it has burst: its two ends apart on their sledge, the middle open and still hot. */
  deadreactor(k) {
    for (const s of [-1, 1]) { box(k, [8.6, 0.5, 0.62], [0, -0.1, s * 1.55], 'dark'); box(k, [0.7, 1.3, 0.5], [2.75, 0.6, s * 1.5], 'accent'); }
    k.turned(([x, y, z]) => [z, y + 1.95, x], () => round(k, [[1.5, 0.01, 'fire'], [1.3, 1.1, 'soot'], [1.1, 1.72, 'soot'], [1.6, 1.78, 'body'], [2.9, 1.75, 'accent'], [3.45, 1.5, 'body'], [3.95, 0.95, 'body'], [4.1, 0.01, 'dark']], 12));
    k.turned(([x, y, z]) => [-z * 0.92 - y * 0.35 - 0.6, y * 0.92 - z * 0.3 + 1.9, x], () => round(k, [[1.6, 0.01, 'fire'], [1.5, 1.2, 'soot'], [1.3, 1.7, 'soot'], [1.9, 1.76, 'body'], [2.9, 1.75, 'body'], [3.45, 1.5, 'accent'], [3.95, 0.95, 'body'], [4.1, 0.01, 'dark']], 12));
    for (let i = 0; i < 5; i++) { const a = i * 1.25 + 0.4; k.rod([1.2, 1.95 + Math.cos(a) * 1.7, Math.sin(a) * 1.7], [-0.5 - 0.3 * i, 2.1 + Math.cos(a) * 2.5, Math.sin(a) * 2.6], 0.16, { paint: 'iron', seg: 6 }); }
    box(k, [2.6, 0.4, 1.7], [-0.2, 0.15, 0.2], 'soot', { rot: [0, 0.4, 0.1] });
  },
};

const of = (drawings, more) => Object.entries(drawings).map(([name, draw]) => [name, Object.freeze({ draw, unit: UNIT, paints: STEEL, skin: false, grain: 18, line: 0, ...more })]);
/** Every kind by name, as LITTER's (litter.js); `walls`: its walls are washed, each in a colour of its own. */
export const SHORE_KINDS = Object.freeze(Object.fromEntries([...of(HOUSES, { paints: WALLED, walls: true }), ...of(HUNG), ...of({ ...WORKS, ...YARDS }, { paints: IRONWORK }), ...of({ boat: HUNG.boat }, { walls: true })]));
