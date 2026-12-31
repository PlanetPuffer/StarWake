// The Bloom's digger, drawn into the kit in shell (shellparts.js; drawn first, and chosen, in docs/mockups/bloom-army/units.js): five lapped blades in a ring round a hot heart, each with a chisel
// thrust out of the ring's one side at its leading end. Two bodies, both about the ring's middle: the `hub` and one `blade`, drawn five times over. The ring lies across z, its chisels toward -z,
// and turns about that from y toward x. In the world's units.
import { Matrix4 } from 'three';
import { BONE, HORN, IVORY, LIGHT, PLUM, each, mix, round, shellwork } from './shellparts.js';

const { PI, sin, cos } = Math, SCALE = 0.74, MID = 4.5, WIDE = (2 * PI) / 5; // the drawing's units to the world's, that it is as far round as it rolls (sim/digger.js); how far out the middle of a blade is; how much of the ring one has
/** How wide a middling plate of it is, by which its marks are measured (shellcoat.js); how many blades. */
export const DIGGER_SHELL = 3.5, BLADES = 5;
const inUnits = (draw) => (k) => { const s = shellwork(k, { size: DIGGER_SHELL }); s.within(new Matrix4().makeScale(SCALE, SCALE, SCALE), () => draw(s)); };

function blade(s) {
  const S = (u, v) => { const a = (u - 0.08) * WIDE * 1.18, f = mix(-2.6, 2.6, v), b = 1.3 + 1.15 * u ** 1.6, r = MID + cos(f) * b * 1.05 - 0.2 * u; return [sin(a) * r, cos(a) * r, sin(f) * b * 1.15]; };
  s.plate(S, { t: 0.75, nu: 4, nv: 6, out: [sin(WIDE / 2), cos(WIDE / 2), 0], paint: (u) => (u < 0.22 ? PLUM : BONE) });
  s.plate((u, v) => S(mix(0.3, 0.94, u), mix(0.05, 0.42, v)).map((x, k) => x * (k < 2 ? 1.04 : 1) + (k === 2 ? -0.35 - 1.7 * u ** 2 * sin(v * PI) : 0)), { t: 0.9, nu: 3, nv: 3, out: [0, 0, -1], paint: IVORY });
}
function hub(s) {
  // The light inside the ring; the heart; three clasps about it, each on a bar of light out to the ring.
  const rows = [[MID - 0.7, 0.9], [MID - 0.95, 0], [MID - 0.7, -0.9]], n = 20, P = ([r, z], j) => [sin((j / n) * 2 * PI) * r, cos((j / n) * 2 * PI) * r, z];
  for (const i of [0, 1]) s.faces(Array.from({ length: n }, (_, j) => [P(rows[i], j), P(rows[i + 1], j), P(rows[i + 1], j + 1), P(rows[i], j + 1)]), LIGHT, 1);
  s.core([0, 0, 0], [1.75, 1.75, 1.5], { nu: 12, nv: 8, flow: 1 });
  each(3, (a) => s.within(new Matrix4().makeRotationZ(a), () => {
    s.plate((u, v) => { const g = (2 * u - 1) * 0.85, e = (2 * v - 1) * 1.15, q = 2.25; return [sin(g) * q * cos(e), cos(g) * q * cos(e), sin(e) * q * 0.9]; }, { t: 0.4, nu: 3, nv: 4, out: [0, 1, 0], paint: HORN });
    s.horn([[0, 1.6, 0], [0, 3, 0.1], [0, 4, 0]], [[0.42, 0.5], [0.3, 0.4], [0.42, 0.5]], { n: 6, rows: 3, paint: LIGHT, tip: null, flow: 1 });
  }));
}
/** The bodies it is drawn as. */
export const DIGGER = Object.freeze({ hub: inUnits(hub), blade: inUnits(blade) });
/** Where blade `i` stands in the ring, that turned by `turned`. */
export const bladeAt = (i, turned, into = new Matrix4()) => into.makeRotationZ(-turned - i * WIDE);

/** A sod of the ground, 1 its size, turned out of it: rounded, uneven, its top the ground's own and that hanging over its edge here and there, bare earth beneath; into `add(corners, how light, how much of it is the ground's top)`. */
export function sod(add) {
  const n = 8, wide = [1.02, 0.86, 1.08, 0.94, 0.8, 1.04, 0.9, 1], up = [0.4, 0.3, 0.44, 0.34, 0.28, 0.42, 0.36, 0.3];
  const ring = (k, high) => wide.map((r, i) => { const a = (i + 0.3 * sin(i * 5.3)) * (2 * PI) / n; return [sin(a) * r * k(i), high(i), cos(a) * r * k(i)]; });
  const rim = ring(() => 0.9, (i) => up[i]), side = ring((i) => 1 + 0.08 * sin(i * 7), (i) => -0.12 + 0.1 * sin(i * 3.1)), foot = ring((i) => 0.6 + 0.1 * sin(i * 4), (i) => -0.7 + 0.12 * sin(i * 6));
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, light = 0.88 + 0.16 * sin(i * 4.7);
    add([[0.1, 0.6, -0.08], rim[i], rim[j]], 1, 1);
    add([rim[i], side[i], side[j], rim[j]], light, i % 3 === 0 ? 0.7 : 0);
    add([side[i], foot[i], foot[j], side[j]], 0.82 * light, 0);
    add([foot[i], [0, -0.85, 0], foot[j]], 0.7, 0);
  }
}
