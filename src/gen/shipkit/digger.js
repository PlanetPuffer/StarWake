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

/** Ground broken open, 1 its size: slabs tilted up and out about where it gave, into `add(corners, how light)`, each corner [x, y, z]. */
export function brokenGround(add) {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + 0.3, r = 0.5 + 1.75 * ((i * 0.382) % 1), w = 1.15 + 0.35 * sin(i * 5.1), l = 1.0 + 0.3 * cos(i * 3.3), tilt = 0.32 + 0.28 * ((i * 0.618) % 1), turn = a + 0.5 * sin(i * 7.7);
    const at = (x, y, z) => { const [ox, , oz] = round(a, r, 0), up = y * cos(tilt) - z * sin(tilt) * 1, out = z * cos(tilt) + y * sin(tilt), [fx, , fz] = round(turn, out, 0); return [ox + fx + x * cos(turn), up + 0.05, oz + fz + x * sin(turn)]; };
    const top = [[-w, 0.6, l], [w * 0.8, 0.6, l * 0.8], [w, 0.6, -l], [-w * 0.7, 0.6, -l * 1.1]].map((p) => at(p[0], p[1], -p[2])), low = [[-w, -0.7, l], [w * 0.8, -0.7, l * 0.8], [w, -0.7, -l], [-w * 0.7, -0.7, -l * 1.1]].map((p) => at(p[0], p[1], -p[2]));
    add(top, 1);
    for (let j = 0; j < 4; j++) { const o = (j + 1) % 4; add([top[j], low[j], low[o], top[o]], 0.62); }
  }
}
