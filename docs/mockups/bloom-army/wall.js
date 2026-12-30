// A stretch of Cairn's own wall that can give way, for these films only: it stands on the south-east side, where the base in them has but a low bank.
// Drawn with the base's own shapes and paints (src/render/base/parts.js); x along it, +z out, its nothing at its foot. The middle is in blocks, each a model of its own.
import * as THREE from 'three';
import { LEVEL, WALL } from '../../../src/gen/baseplan.js';
import { L, P, createSite } from '../../../src/render/base/parts.js';
import { HERE, add, clamp, mix, rnd } from './field.js';

const [A, B] = [WALL[4], WALL[5]].map(([x, z]) => [x - 420, z + 10]), LONG = Math.hypot(B[0] - A[0], B[1] - A[1]), D = [(B[0] - A[0]) / LONG, (B[1] - A[1]) / LONG], N = [-D[1], D[0]], HIGH = LEVEL - HERE;
export const YAW = Math.atan2(N[0], N[1]), GAP = 20, AT = 50; // AT: where the middle that breaks is, along it
/** A place on the wall: `x` along from the middle that breaks, `y` up from its foot, `z` out of its line. What faces it is turned by `YAW`. */
export const onWall = (x, y, z) => [A[0] + D[0] * (AT + x) + N[0] * z, HIGH + y, A[1] + D[1] * (AT + x) + N[1] * z];
// ---------- its shape ----------
const FACE = [[11, -12], [9.6, 3.2], [7.4, 4.4], [6.4, 9.2], [6.4, 11.4], [7.8, 12.4], [7.8, 14.8], [6.8, 16]], REST = [[4.6, 16], [4.4, 14.4], [-2.6, 14.4], [-2.9, 9], [-8, 8.6], [-8.6, -12]];
const SKINS = [P.rock, P.edge, P.rock, P.dusk, P.edge, P.white, P.rose, P.edge, P.fine, P.floor, P.fine, P.floor, P.rock];
/** How far out its face stands at height `y`. */
export const face = (y) => { const i = FACE.findIndex(([, v]) => v >= y); if (i <= 0) return FACE.at(i)[0]; const [[u0, v0], [u1, v1]] = [FACE[i - 1], FACE[i]]; return mix(u0, u1, (y - v0) / (v1 - v0)); };
function run(c, x0, x1) {
  const { s, glow } = c, m = Math.round((x1 - x0) / 14.5), step = (x1 - x0) / m;
  s.sweep((t) => ({ x: mix(x0, x1, t), y: 0, z: 0, nx: 0, nz: 1 }), [...FACE, ...REST], SKINS, { steps: m, ends: P.shell });
  for (let k = 0; k <= m; k++) s.stand([x0 + k * step, 0, 0], 0, () => { s.box([3.4, 24, 6.4], [0, -12, 7.6], k % 2 ? P.rock : P.shell, { top: [0.72, 0.45], shift: [0, -0.9], cut: 0.7 }); s.box([2.6, 3.4, 1], [0, 12, 7.7], P.steel, { cut: 0.3 }); });
  for (let k = 0; k < m; k++) s.stand([x0 + (k + 0.5) * step, 0, 0], 0, () => { s.box([step - 0.5, 3.4, 3.4], [0, 14.4, 5.4], k % 4 === 1 ? P.patch : P.white, { top: [0.97, 0.35], shift: [0, -1.4], cut: 0.3, cap: P.edge }); s.box([step - 4.6, 8, 1.5], [0, 2.6, 8.2], P.white, { cut: 0.8, top: [0.94, 0.5], shift: [0, -1.7] }); s.box([step - 7, 1, 0.5], [0, 8.4, 8], P.rose); });
}
const bastion = ({ s }, x) => { s.lathe([x, 0, 0], [[21, -14], [18.4, 4], [16.6, 5], [15.2, 13], [15.2, 15.4], [17.4, 17], [17.4, 20], [16, 21.4], [0.01, 21.4]].map(([r, v]) => [r * 0.8, v * 0.8]), (j) => [P.rock, P.edge, P.rock, P.dusk, P.edge, P.white, P.edge, P.floor][j], { seg: 8, turn: 0 }); };
// The middle, in four courses of blocks, each course's joints off the last one's.
const COURSES = [[-6, 4.4], [4.4, 9.1], [9.1, 12.4], [12.4, 16]], JOINTS = [[-10, -3.6, 4.2, 10], [-10, -5.6, 0.6, 6, 10], [-10, -2.4, 3.8, 10], [-10, -4.2, 2.6, 10]];
export const BLOCKS = COURSES.flatMap(([y0, y1], row) => JOINTS[row].slice(1).map((x1, i) => ({ row, x: (JOINTS[row][i] + x1) / 2, y: (y0 + y1) / 2, w: x1 - JOINTS[row][i], y0, y1 })));
const middle = ({ row, y0 }) => (face(y0 + 0.01) + (row < 2 ? -8 : -2.8)) / 2; // its own middle, out of the wall's line
const block = (b, n) => ({ name: `wall block ${n}`, soup({ s }) {
  const { y, w, y0, y1, row } = b, back = row < 2 ? -8 : -2.8, z = middle(b), front = [[face(Math.max(y0, -5)), y0], ...FACE.filter(([, v]) => v > y0 + 0.2 && v < y1 - 0.2), [face(y1 - 0.01), y1]], skin = [P.rock, P.dusk, P.edge, P.white][row];
  s.sweep((t) => ({ x: mix(-w / 2 + 0.06, w / 2 - 0.06, t), y: -y, z: -z, nx: 0, nz: 1 }), [...front, [row === 3 ? 4.6 : back, y1], [back, row === 3 ? 13.6 : y1 - 0.1], [back, y0]], [...front.slice(1).map((_, i) => (row === 3 && i > 0 ? P.rose : i ? P.edge : skin)), P.floor, P.fine, P.rock], { steps: 1, ends: P.dark });
  if (row === 1) s.box([w - 1.4, 3.6, 1.1], [0, y0 - y + 0.5, face(6.6) - z + 0.35], P.white, { cut: 0.6, top: [0.94, 0.6], shift: [0, -0.4] });
} });
// Cracks: crooked lines out from where it is bored, in pieces, so that they can run.
const BORE = 6.4, RAYS = [0.2, 0.75, 1.3, 1.85, 2.45, 3.0, 3.7, 4.4, 5.2, 5.8], PIECES = 4, bend = (r, i) => { const a = RAYS[r] + 0.55 * (rnd(r * 9 + i) - 0.5), d = 1.4 + i * (1.9 + 0.8 * rnd(r + 3)); return [Math.cos(a) * d, BORE + Math.sin(a) * d]; };
const crack = (r, i) => ({ name: `wall crack ${r} ${i}`, soup({ s }) { const a = bend(r, i), b = bend(r, i + 1), k = (q) => 0.34 * (1 - q / (PIECES + 0.6)), n = Math.hypot(b[0] - a[0], b[1] - a[1]), o = [-(b[1] - a[1]) / n, (b[0] - a[0]) / n], p = ([x, y], e) => [x + o[0] * e, y + o[1] * e, face(y + o[1] * e) + (y > 4.6 && y < 9 ? 1.5 : 0.35)]; s.quad(p(a, -k(i)), p(b, -k(i + 1)), p(b, k(i + 1)), p(a, k(i)), P.dark); } });
const CRACKS = RAYS.flatMap((_, r) => Array.from({ length: PIECES }, (__, i) => [r, i]));
const solid = ({ name, soup }) => ({ name, size: [10, 10, 10], unit: 1, ground: 0, pieces: { body: { object: () => { const c = createSite(); soup(c); c.s.join(c.glow); return new THREE.Mesh(c.s.coloured(0.5), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); } } }, pose() {} });
export const WALLS = [{ name: 'wall left', soup: (c) => { run(c, -AT, -GAP / 2); bastion(c, -AT); } }, { name: 'wall right', soup: (c) => run(c, GAP / 2, LONG - AT) }, ...BLOCKS.map(block), ...CRACKS.map(([r, i]) => crack(r, i))].map(solid);
/** The wall, whole but for what a drill has done to it: `split` (0 to 1) how far the cracks have run, `gone`: seconds since it gave way (below 0: it stands). */
export function wall({ split = 0, gone = -1 } = {}) {
  const put = (model, x, y, z, more = {}) => ({ model, at: onWall(x, y, z), yaw: YAW, ...more }), out = [put('wall left', 0, 0, 0), put('wall right', 0, 0, 0)];
  BLOCKS.forEach((b, n) => {
    const z = middle(b), near = clamp(1.3 - Math.hypot(b.x, b.y - BORE) / 11), loose = split ** 2 * near, d = gone - 0.05 * b.row - 0.12 * rnd(n) - (1 - near) * 0.22;
    let at = [b.x * (1 + 0.03 * loose), b.y, z + 0.8 * loose * (rnd(n + 3) - 0.2)], pitch = 0, roll = 0.03 * loose * (rnd(n + 6) - 0.5);
    if (d > 0) { // it falls, away from the drill, and lies in a heap
      const y0 = b.row === 0 ? b.y - 2.2 : 1.6 + 1.5 * rnd(n + 1), g = 34, T = Math.sqrt((2 * Math.max(0.1, b.y - y0)) / g), q = Math.min(d, T), k = q / T;
      at = [b.x * (1 + 0.35 * k * (b.row ? 1 : 0.1)), b.y - (g / 2) * q * q, z + (b.row === 0 ? 0 : -6 - 9 * rnd(n + 8)) * k]; pitch = (b.row ? -1.2 - rnd(n + 9) : -0.15) * k; roll = (b.row ? 1.4 : 0.2) * (rnd(n + 12) - 0.5) * k;
    }
    out.push(put(`wall block ${n}`, ...at, { pitch, roll }));
  });
  if (gone < 0) CRACKS.forEach(([r, i]) => { if (split * (PIECES + 1) > i + 0.8 * rnd(r + 20)) out.push(put(`wall crack ${r} ${i}`, 0, 0, 0)); });
  return out;
}
/** What pours from it as it falls. */
export const wallFalls = (t0) => Array.from({ length: 26 }, (_, i) => [t0 + 0.05 + i * 0.03, { do: 'billow', at: onWall(18 * (rnd(i) - 0.5), 1 + 10 * rnd(i + 4) * (1 - i / 26), 2 - 10 * rnd(i + 2)), way: add([0, 3, 0], [N[0] * 9 * (rnd(i + 5) - 0.3), 0, N[1] * 9 * (rnd(i + 5) - 0.3)]), size: 6 + 3 * rnd(i + 7), life: 1.6 }]);
