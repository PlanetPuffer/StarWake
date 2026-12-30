// The pod they land in: a drop of shell, blunt end down, five anchors of horn about its foot, five jaws shut on its load.
// It comes down trailing fire, digs itself a crater, stands there with its seams alight, then the jaws fall open.
import { Matrix4 } from 'three';
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, TAU, along, each, mix, round, stuff, turnAbout } from './shellwork.js';
import { AMBER, add, beast, bell, cyl, heave, joint, leaf, piston } from './beast.js';

const N = 5, BIG = 1.45, CHAR = stuff(0x4a4038, 1);
const LINE = [[6.2, 0], [8.0, 4.6], [8.2, 10], [6.4, 16.4], [3.2, 22], [0.35, 26]], HALF = [0.52, 0.56, 0.57, 0.56, 0.48, 0.12], line = (v, q = 0) => { const [r, y] = along(LINE, v); return [r + q, y]; };
/** One jaw at angle `a`, shut: plates outside, ribs and a lining of cells within, a fin of horn down its back. */
function jaw(s, a, light = LIGHT) {
  const sub = (from, to, q) => [0, 0.25, 0.5, 0.75, 1].map((t) => line(mix(from, to, t), q)), at = (v, x, q) => { const [r, y] = line(v, q); return round(a + x, r, y); };
  leaf(s, a, LINE, HALF, { t: 0.8, nu: 6, nv: 9, keel: 0.5, paint: (u, v) => (v < 0.13 ? CHAR : v < 0.2 || (v > 0.62 && v < 0.7) ? PLUM : BONE), flow: [0, 1] });
  for (const [f, t, w] of [[0.1, 0.36, 0.72], [0.4, 0.62, 0.7], [0.7, 0.88, 0.6]]) leaf(s, a, sub(f, t, 0.55), [w * 0.5, w * 0.56, w * 0.56, w * 0.5, w * 0.3], { t: 0.6, nu: 4, nv: 4, keel: 0.8, bevel: 0.12, paint: f < 0.2 ? CHAR : BONE, rim: f < 0.2 ? HORN : IVORY });
  for (const x of [-1, 1]) for (const v of [0.26, 0.5]) { const p = at(v, x * 0.36, 0.4), q = at(v + 0.09, x * 0.36, 0.4); s.horn([p, q], [[0.34, 0.5], [0.34, 0.5]], { side: [Math.cos(a), 0, Math.sin(a)], n: 5, rows: 1, paint: light, tip: null }); } // its ports
  s.horn([at(0.5, 0, 0.6), at(0.68, 0, 2.6), at(0.84, 0, 4.6), add(at(0.97, 0, 6.2), [0, 1.5, 0])], [[0.6, 2.6], [0.55, 2.3], [0.42, 1.5], [0.04, 0.08]], { side: [Math.cos(a), 0, Math.sin(a)], n: 6, rows: 9, paint: (u, v) => (v < 0.2 ? PLUM : BONE) });
  // Within: a lining lit between its ribs.
  s.plate((u, v) => { const [r, y] = line(mix(0.05, 0.9, v), -0.95); return round(a + (2 * u - 1) * along(HALF, mix(0.05, 0.9, v)) * 0.94, r, y); }, { t: 0.2, nu: 5, nv: 7, out: round(a, -1, 0), paint: (u, v) => (Math.abs(u - 0.5) < 0.12 ? LIGHT : PLUM), rim: DARK });
  for (const x of [-0.3, 0.3]) s.horn([0.05, 0.35, 0.62, 0.86].map((v) => at(v, x * (1 - 0.3 * v), -1.25)), [[0.34, 0.4], [0.4, 0.5], [0.34, 0.4], [0.1, 0.1]], { side: [Math.cos(a), 0, Math.sin(a)], n: 6, rows: 8, paint: STEEL, tip: null });
  for (const v of [0.2, 0.42, 0.62]) cyl(s, at(v, -0.36, -1.2), at(v, 0.36, -1.2), 0.3, 0.3, { n: 6, paint: IRON });
}
/** The hinge of a jaw, and how far (radians) it falls when it lies on the ground. */
const FLAT = 1.4, hinged = (s, a, lean, draw) => s.within(turnAbout(round(a, 6.2, 0.4), [-Math.cos(a), 0, -Math.sin(a)], lean), draw);
/** `open` (0 to 1) how far its jaws have fallen; `sleeps` (1): its seams dark and its anchors folded away, as it rides in its seat on the ship (0.5: its seams lit). */
export function pod(s, { open = 0, hot = 0, sleeps = 0 }) {
  s.within(new Matrix4().makeScale(BIG, BIG, BIG), () => {
    s.core([0, 0.6, 0], [6.4, 3.4, 6.4], { nu: 15, nv: 6, to: 0.55, paint: hot > 0.4 ? LIGHT : CHAR }); // its blunt end, white with heat as it falls
    cyl(s, [0, -0.4, 0], [0, 0.9, 0], 6.3, 6.5, { n: 20, paint: IRON }); cyl(s, [0, 0.0, 0], [0, 0.5, 0], 6.75, 6.75, { n: 20 });
    if (!sleeps) each(N, (a) => { // its anchors
      joint(s, round(a, 6.2, 0.2), 0.95, 1.4, [Math.cos(a), 0, Math.sin(a)]);
      s.horn([round(a, 6.4, 1.4), round(a, 8.7, 0.8), round(a, 9.8, -1.8), round(a, 9.0, -5.0)], [[1.15, 1.0], [1.2, 1.05], [0.85, 0.8], [0.05, 0.05]], { side: [Math.cos(a), 0, Math.sin(a)], n: 6, rows: 8, paint: (u, v) => (v < 0.2 ? PLUM : BONE) });
    }, 0.5);
    each(N, (a) => hinged(s, a, FLAT * open + 0.015, () => jaw(s, a, sleeps === 1 ? PLUM : LIGHT)));
    s.core([0, 0.9, 0], [4.8, 2.0, 4.8], { nu: 14, nv: 5, from: 0.5, flow: 1 }); // the light it stands about
    if (open < 0.12) s.horn([[0, 1, 0], [0, 6, 0], [0, 12, 0], [0, 19, 0], [0, 24, 0]], [[5.4, 5.4], [7.3, 7.3], [7.1, 7.1], [4.5, 4.5], [0.9, 0.9]], { n: 15, rows: 9, paint: sleeps === 1 ? PLUM : LIGHT, tip: null, flow: [0, 1] });
    if (open > 0) each(N, (a) => piston(s, round(a, 4.6, 1.0), round(a, mix(5.6, 9.6, open), mix(6, 1.6, open)), 0.4), 0.5);
  });
}
/** One jaw by itself, as it flies off a pod broken in the air. */
export const piece = (s) => s.within(new Matrix4().makeScale(BIG, BIG, BIG).multiply(new Matrix4().makeTranslation(0, -12, 7)), () => jaw(s, 0));
/** What it leaves in the ground: a ring of slabs, scorched within. */
export const crater = (s, { earth }) => { const e = earth ?? 0xb89a7c; heave(s, 17, 3.4, { n: 17, earth: e, salt: 9 }); s.core([0, -1.2, 0], [18, 1.6, 18], { nu: 22, nv: 4, from: 0.5, paint: stuff(0x2c241f, 2) }); };

const look = { size: 2.6, inner: AMBER, second: 0xffd0a0 };
export const PODS = [beast('pod', [27, 38, 27], pod, look), beast('pod piece', [13, 34, 12], piece, look, { ground: null }), beast('crater', [44, 6, 44], crater, look)];
