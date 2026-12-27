// The three warships the Gate has swallowed, whole and in their own paint: the Compact's Talon, the Hegemony's Bastion, and a second
// Talon further gone. Each is the capital as the game draws it (src/gen/capitals), its great guns on it, less what lies in the living hull. In the ships' own measures: bow -z, up +y.
import { Color } from 'three';
import { bastion } from '../../../src/gen/capitals/bastion.js';
import { GUNS as BASTION_GUNS } from '../../../src/gen/capitals/bastionhull.js';
import { talon } from '../../../src/gen/capitals/talon.js';
import { GUNS as TALON_GUNS } from '../../../src/gen/capitals/talonhull.js';
import { mainBattery } from '../../../src/gen/capitals/works.js';
import { BASTION } from '../../../src/gen/bastionplan.js';
import { MERIDIAN as TALON } from '../../../src/gen/talonplan.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { hash, mix } from './blocks.js';

/** Kit `k` for a dead ship: whole and still, nothing on it that moves, burns or comes off, drawn plain; no rail or wire of it no thicker than `thin`. */
const dead = (k, thin = 0) => ({
  ...k, fine: false, detail: () => {}, load: () => {}, tag: (_, draw) => draw(), ride: (_, left, draw) => draw(), move: (_, pose, draw) => draw(-1),
  bell: () => {}, rod: (a, b, r, o = {}) => r > thin && k.rod(a, b, r, { ...o, seg: 4 }), drum: (at, rows, o = {}) => k.drum(at, rows, { ...o, seg: Math.round((o.seg ?? 20) * 0.6) }),
});

const SHIPS = {
  talon: { hull: talon, guns: TALON_GUNS, side: 'compact', plan: TALON, big: 1.3, light: 0.95 },
  bastion: { hull: bastion, guns: BASTION_GUNS, side: 'hegemony', plan: BASTION, big: 1.4, light: 1.2 },
};
const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const run = (made) => { if (made?.next) for (const _ of made); };
/**
 * The warship `name` into `k`, but for what lies aft of `buried`, and what of its belly is too small to be seen on a ship this far under. Its
 * great guns are drawn `big` times their size, so that they are known from where a pilot is, those under the keel left out. Its size and place: `s`, `root` (what of it stands at 0).
 */
export function warship(k, name, { s = 1, root = 0, buried = 90 } = {}) {
  const { hull, guns: mains, side: navy, big } = SHIPS[name], side = skin(name), fires = k.engines.length;
  const own = ([x, y, z]) => [x / s, y / s, z / s + root], there = ([x, y, z]) => [x * s, y * s, (z - root) * s];
  k.without((...t) => {
    const [a, b, c] = t.map(own);
    if (a[2] > buried && b[2] > buried && c[2] > buried || a[1] > 24.6) return true; // (its mast went long ago)
    const m = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3); // nor what lies deep in it, under its plates
    if ((name !== 'bastion' || Math.abs(m[2]) > 9) && Math.hypot(m[0], m[1]) < side(m[2], Math.atan2(m[1], m[0])) - 2.4) return true;
    const n = cross(sub(b, a), sub(c, a)), area = Math.hypot(...n) / 2;
    return area < (m[1] < -1 && n[1] < 0 ? 0.7 : 0.13);
  }, () => k.turned(there, () => k.coarser(0.5, () => run(hull(dead(k, 0.26))))));
  for (const g of mains) {
    if (g.up[1] < 0 || g.at[2] > buried - 4) continue;
    const c = Math.cos(g.rest), n = Math.sin(g.rest), [ux, uy] = [g.up[0] / Math.hypot(...g.up), g.up[1] / Math.hypot(...g.up)], u = g.unit * big;
    k.turned(([x, y, z]) => { const X = (x * c + z * n) * u, Z = (z * c - x * n) * u, Y = y * u; return there([g.at[0] + X * uy + Y * ux, g.at[1] + Y * uy - X * ux, g.at[2] + Z]); }, () => k.coarser(0.5, () => mainBattery(dead(k), navy, g.foot)));
  }
  k.engines.length = fires;
}
/** Its own paints, as it flew; a ship's great hull is drawn lighter in the game than the kit draws a small one, so its iron is a little lighter here. */
export const paintsOf = (name) => { const { paints } = SHIPS[name].plan, up = (hex) => new Color(hex).multiplyScalar(SHIPS[name].light).getHex(); return { ...paints, body: up(paints.body), patch: up(paints.patch), metal: up(paints.metal) }; };

const skins = {};
/** How far the ship `name`'s side stands from its middle line, `z` along it and `q` radians round (0 to starboard, a quarter up): the most of it within a plate's width. */
export function skin(name) {
  if (skins[name]) return skins[name];
  const k = createKit({ fine: false }), bins = new Map();
  k.coarser(0.5, () => run(SHIPS[name].hull({ ...dead(k), rod: () => {} })));
  const { array, count } = k.finish({ shade: false }).attributes.position, corner = (i) => [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]];
  for (let i = 0; i < count; i += 3) { const t = [corner(i), corner(i + 1), corner(i + 2)], zs = t.map((p) => p[2]); for (let b = Math.floor(Math.min(...zs)); b <= Math.max(...zs); b++) { if (!bins.has(b)) bins.set(b, []); bins.get(b).push(t); } }
  const ray = (z, q) => { // where the plane at z cuts each triangle, and the ray that line
    const c = Math.cos(q), s = Math.sin(q); let far = 0;
    for (const t of bins.get(Math.floor(z)) ?? []) {
      const cut = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if (a[2] > z !== b[2] > z) { const f = (z - a[2]) / (b[2] - a[2]); cut.push([mix(a[0], b[0], f), mix(a[1], b[1], f)]); } }
      if (cut.length < 2) continue;
      const [[x0, y0], [x1, y1]] = cut, h0 = y0 * c - x0 * s, h1 = y1 * c - x1 * s; if (h0 > 0 === h1 > 0) continue;
      const f = h0 / (h0 - h1); far = Math.max(far, mix(x0, x1, f) * c + mix(y0, y1, f) * s);
    }
    return far;
  };
  const seen = new Map();
  return skins[name] = (z, q, wide = 0) => { const key = `${z.toFixed(1)} ${q.toFixed(2)} ${wide}`; if (!seen.has(key)) seen.set(key, wide ? Math.max(...[-wide, 0, wide].flatMap((d) => [-wide * 0.05, 0, wide * 0.05].map((e) => ray(z + d, q + e)))) : Math.max(ray(z, q), ray(z + 0.13, q))); return seen.get(key); };
}
/** Light and flesh that has got into its plates: `lines` of it from `z0` toward the bow to `z1`, wandering over its deck and flanks, thinning as they go. `lay(z, q, up)`: a place on its side. */
export function veins(k, name, lines) {
  const side = skin(name), at = (z, q, up) => { const r = side(z, q) + up; return [Math.cos(q) * r, Math.sin(q) * r, z]; };
  for (const [n, [z0, z1, q0]] of lines.entries()) {
    const steps = Math.round((z0 - z1) / 2.4), path = Array.from({ length: steps + 1 }, (_, i) => { const u = i / steps; return { z: mix(z0, z1, u), q: q0 + 0.16 * Math.sin(u * 7 + n * 2.1) + 0.12 * (hash(i, n) - 0.5), w: mix(1, 0.3, u) }; });
    for (let i = 0; i < steps; i++) {
      const a = path[i], b = path[i + 1], [p, q] = [at(a.z, a.q, 0.1), at(b.z, b.q, 0.1)];
      if (Math.hypot(...sub(p, q)) > 6) continue; // (over the edge of a deck: it goes under, and comes up again)
      k.rod(p, q, 2 * a.w, { r1: 2 * b.w, seg: 4, paint: 'patch', ends: false });
      if (hash(i, n + 4) > 0.2) k.rod(at(a.z, a.q, 1.6 * a.w), at(b.z, b.q, 1.6 * b.w), 0.6 * a.w, { r1: 0.6 * b.w, seg: 4, paint: 'vein', ends: false });
    }
  }
}
