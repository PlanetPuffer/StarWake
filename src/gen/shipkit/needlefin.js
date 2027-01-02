// The wild needlefin (see render/needlefins.js), grown in shell as the Bloom's other creatures are (shellparts.js): one solid
// mesh, nothing of it moves. Ten of its units are its radius, its nose at -z.
import { Matrix4 } from 'three';
import { createKit } from './kit.js';
import { BONE, IVORY, LIGHT, PLUM, along, cross, mix, shellwork } from './shellparts.js';

const Q = 0.1, SIDES = [-1, 1], { sin, cos } = Math;
/** What its shell is made of: its light the colour of acid, and how wide a middling plate of it is, at radius 1. */
export const NEEDLEFIN_SHELL = Object.freeze({ inner: 0x86e010, size: 4 * Q });

/** Faces wound to face away from `middle`. */
export function outward(s, middle, list, paint) {
  const off = (a, b) => a.map((v, i) => v - b[i]);
  s.faces(list.map((q) => { const n = cross(off(q[1], q[0]), off(q[2], q[0])), m = cross(off(q[2], q[0]), off(q[3], q[0])); return n.reduce((d, v, i) => d + (v + m[i]) * (mix(q[0], q[2], 0.5)[i] - middle[i]), 0) < 0 ? [...q].reverse() : q; }), paint);
}

/** A broad fin, one solid: `line` its stations from root to tip, each its edge ahead and its edge astern; thickest (`t`, across `over`) a third of the way back, bone ahead of that and `blade` behind. */
export function sail(s, line, over, t, blade = PLUM) {
  const at = (p, k) => p.map((v, i) => v + over[i] * k), N = line.length - 1, middle = mix(mix(...line[0], 0.5), mix(...line[N], 0.5), 0.5);
  const S = line.map(([a, d], i) => { const m = mix(a, d, 0.34), k = t * mix(1, 0.45, i / N); return [a, at(m, k), at(d, k * 0.3), at(d, -k * 0.3), at(m, -k)]; });
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const o = (j + 1) % 5; outward(s, j === 0 || j === 4 ? mix(line[i][0], line[i][1], 0.34) : mix(line[i][0], line[i][1], 0.5), [[S[i][j], S[i][o], S[i + 1][o], S[i + 1][j]]], j === 0 || j === 4 ? IVORY : blade); }
  outward(s, middle, [[S[N][0], S[N][1], S[N][4], S[N][4]], [S[N][1], S[N][2], S[N][3], S[N][4]]], IVORY);
}

/** A stout dart: an upper and a lower plate clasped round a green core, which shows as one seam right round it and at the stern; one broad sail, two short side fins. */
export function drawNeedlefin(s) {
  const W = [0.9, 2.5, 3.8, 4.0, 2.7], H = [0.5, 1.6, 2.7, 2.8, 1.7], Z = (v) => mix(-9, 6.4, v);
  s.horn([[0, 0, -8], [0, 0, -4.9], [0, 0, -1], [0, 0, 2.8], [0, 0, 6.4], [0, 0.1, 7.6]], [[0.02, 0.02], [2.5, 0.7], [3.85, 1], [4.05, 1.1], [2.75, 1.2], [1.5, 0.6]], { n: 6, rows: 5, paint: LIGHT, tip: null });
  s.horn([[0, 0, -9.9], [0, 0, -9.3], [0, 0, -7.4]], [[0.1, 0.1], [0.95, 0.66], [1.5, 0.8]], { n: 6, rows: 2, paint: BONE, tip: null });
  for (const y of SIDES) s.plate((u, v) => { const g = (2 * u - 1) * 1.36, x = 2 * u - 1; return [along(W, v) * sin(g) * 1.06, y * (mix(0.25, 0.5, v) + along(H, v) * (y > 0 ? 1 : 0.72) * (cos(g) - 0.2)), Z(v) - (y > 0 ? 0 : 0.4) + 1.5 * (x * x - 0.5) * v]; }, { nu: 2, nv: 3, t: 0.5, bevel: 0.12, out: [0, y, 0], paint: (u, v) => (y < 0 && v > 0.5 ? PLUM : BONE) });
  sail(s, [[[0, 1.5, -4.4], [0, 1.6, 5]], [[0, 5.0, -0.6], [0, 4.6, 6.2]], [[0, 7.8, 4.4], [0, 7.4, 8]]], [1, 0, 0], 0.62);
  for (const x of SIDES) sail(s, [[[x * 2.6, -0.8, -3], [x * 2.6, -0.8, 4.4]], [[x * 5.4, -1.3, -0.2], [x * 5, -1.3, 5]], [[x * 7.4, -1.9, 4], [x * 7, -1.9, 6.8]]], [0, 1, 0], 0.55);
}

/** One in a kit of its own, at radius 1. */
export function needlefinKit() {
  const k = createKit({ fine: true }), s = shellwork(k, { size: NEEDLEFIN_SHELL.size / Q, unit: 1 / Q });
  s.within(new Matrix4().makeScale(Q, Q, Q), () => drawNeedlefin(s));
  return k;
}
