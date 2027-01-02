// The bud: what the Bloom grows over a wreck it has claimed (sim/wake.js). Broad plates of bone that wind round the wreck
// from a knot at its stern and meet over its nose, each with a plum flank, a lit lip and plum where it grew from. Drawn
// ten units to its radius, as far grown as `c` says, 0 to 1: the same faces in the same order at every `c`, so one can
// be drawn part of the way to the next (render/bud.js).
import { Matrix4 } from 'three';
import { createKit } from './kit.js';
import { BONE, LIGHT, PLUM, along, each, hash, mix, round, shellwork, turnAbout } from './shellparts.js';

/** How wide a middling plate of it is at radius 1, by which its marks are measured (shellcoat.js). */
export const BUD_SHELL = 0.34;
/** Its plates are plum this far up the run of its light, bone past it. */
export const BUD_FOOT = 0.13;
const Q = 0.1, PLATES = 5, WIND = 1.9;            // how many plates, and how far round each winds (radians)
const STERN = 10.6, LONG = 21.4, MIDDLE = 0.75;   // it grows from `STERN` towards the nose, stood so that its middle is the wreck's
const OUT = [2.6, 5.6, 6.9, 6.9, 5.7, 3.6, 1.2];  // how far out it lies, from stern to nose
const LIP = [0.06, 0.28, 0.5, 0.72, 0.93];
const blunt = (v, from) => (v < from ? 1 : Math.sqrt(Math.max(0.1, 1 - ((v - from) / (1.06 - from)) ** 2)));

function drawBud(s, c) {
  s.horn([[0, -STERN - 1.7, 0], [0, -STERN - 1, 0], [0, -STERN + 0.2, 0], [0, -STERN + 1.5, 0]], [[0.1, 0.1], [1.4, 1.4], [2.6, 2.6], [2.7, 2.7]], { n: 10, rows: 3, paint: BONE, tip: null, flow: 1.5 * BUD_FOOT });
  const wide = mix(0.1, 0.3, c);
  each(PLATES, (a, i) => {
    const g = Math.min(1, mix(0.17, 1.02, c) + 0.07 * (hash(i, 3) - 0.5) * (1 - c)), from = mix(0.45, 0.8, g), flow = [0, g];
    const P = (u, v, deep = 0) => { const q = g * v, x = 2 * u - 1; return round(a + WIND * q + x * 0.53 * blunt(v, from), along(OUT, q) * (1 + 0.09 * x) + 0.8 * (1 - Math.abs(x)) * (1 - 0.5 * q) - deep, q * LONG - STERN); };
    const way = (r) => round(a + WIND * g * 0.5, r, 0);
    s.plate(P, { nu: 4, nv: 7, t: 0.6, out: way(1), flow, paint: (u) => (u < 0.25 ? PLUM : BONE) });
    s.plate((u, v) => P(0.03 + 0.94 * u, 0.02 + 0.96 * v, 0.5), { nu: 4, nv: 7, thin: true, out: way(-1), flow, paint: PLUM });
    s.horn(LIP.map((v) => { const p = P(0.01, v); return [p[0] * 0.95, p[1], p[2] * 0.95]; }), [0.6, 1, 1, 1, 0.4].map((k) => [wide * k, wide * k]), { n: 4, rows: 8, paint: LIGHT, tip: null, flow });
  });
}

/** One `c` of the way grown, in a kit of its own, at radius 1, its stern at +z. */
export function budKit(c) {
  const k = createKit({ fine: true }), s = shellwork(k, { size: BUD_SHELL / Q, unit: 1 / Q });
  s.within(new Matrix4().makeScale(Q, Q, Q).multiply(turnAbout([0, 0, 0], [1, 0, 0], -Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, MIDDLE, 0)), () => drawBud(s, c));
  return k;
}
