// The three warships the Gate has swallowed, whole and in their own paint: the Compact's Talon, the Hegemony's Bastion, and a second
// Talon further gone. Each is the capital as the game draws it (src/gen/capitals), its great guns on it, less what lies in the living hull. In the ships' own measures: bow -z, up +y.
import { Color } from 'three';
import { bastion } from '../../capitals/bastion.js';
import { GUNS as BASTION_GUNS } from '../../capitals/bastionhull.js';
import { talon } from '../../capitals/talon.js';
import { GUNS as TALON_GUNS } from '../../capitals/talonhull.js';
import { mainBattery } from '../../capitals/works.js';
import { BASTION } from '../../bastionplan.js';
import { MERIDIAN as TALON } from '../../talonplan.js';
import { createKit } from '../../shipkit/kit.js';
import { solid } from '../crescentkit.js';
import { hash, mix } from './rig.js';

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
/** Where each ship's bow comes off, along it: all forward of this is a piece of its own. */
export const CUT = { talon: -8, bastion: -6 };
/** The ship's measures of a place drawn at its sheath's root, `s` its size and `root` what of it stands there, and back. */
const measures = ({ s, root }) => ({ own: ([x, y, z]) => [x / s, y / s, z / s + root], there: ([x, y, z]) => [x * s, y * s, (z - root) * s] });
/** `draw()` with only what of it lies on one side of the cut of ship `h` (rig.js HELD): its `bow`, or all behind it. */
export function sideOf(k, h, bow, draw) {
  const { own } = measures(h);
  k.without((a, b, c) => ((own(a)[2] + own(b)[2] + own(c)[2]) / 3 < CUT[h.name]) !== bow, draw);
}
/**
 * The hull of the warship `h` (rig.js HELD) into `k`, its `bow` or the rest of it, but for what lies aft of `buried` and what of its belly is too small to be seen on a ship
 * this far under. `least`: the smallest triangle kept, of its own measures.
 */
export function warship(k, h, bow, { least = 0.13 } = {}) {
  const { name, buried } = h, { hull } = SHIPS[name], side = skin(name), fires = k.engines.length, { own, there } = measures(h);
  k.without((...t) => {
    const [a, b, c] = t.map(own);
    if (a[2] > buried && b[2] > buried && c[2] > buried || a[1] > 24.6) return true; // (its mast went long ago)
    if (((a[2] + b[2] + c[2]) / 3 < CUT[name]) !== bow) return true;
    const m = [0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3); // nor what lies deep in it, under its plates
    if ((name !== 'bastion' || Math.abs(m[2]) > 9) && Math.hypot(m[0], m[1]) < side(m[2], Math.atan2(m[1], m[0])) - 2.4) return true;
    const n = cross(sub(b, a), sub(c, a)), area = Math.hypot(...n) / 2;
    return area < (m[1] < -1 && n[1] < 0 ? Math.max(0.7, least) : least);
  }, () => k.turned(there, () => k.coarser(0.5, () => run(hull(dead(k, 0.26))))));
  // Where the bow comes off, what is behind it: a dark wall across the hull, seen from ahead once it is gone.
  if (!bow) {
    const row = (z, share) => Array.from({ length: 16 }, (_, j) => { const q = (j / 16) * Math.PI * 2 + 0.01, r = Math.max(0.5, side(CUT[name] + 0.5, q) - 0.4) * share; return there([Math.cos(q) * r, Math.sin(q) * r, z]); });
    solid(k, [row(CUT[name] + 1.6, 1), row(CUT[name] + 0.9, 0.96)], { paint: () => 'soot', ends: ['soot', 'soot'] });
  }
  k.engines.length = fires;
}
/** Whether a triangle of a gun standing along `up` is not worth its cost: a speck, or a small one turned down to the deck. */
const unseen = (up) => (a, b, c) => { const n = cross(sub(b, a), sub(c, a)), area = Math.hypot(...n) / 2; return area < (n[0] * up[0] + n[1] * up[1] < -1.2 * area ? 1 : 0.01); };
/** Its great guns, those of its deck that stand clear of the flesh, drawn a size larger than they were, so that they are known from where a pilot is. */
export function greatGuns(k, h) {
  const { guns: mains, side: navy, big } = SHIPS[h.name], fires = k.engines.length, { there } = measures(h);
  for (const g of mains) {
    if (g.up[1] < 0 || g.at[2] > h.buried - 4) continue;
    const c = Math.cos(g.rest), n = Math.sin(g.rest), [ux, uy] = [g.up[0] / Math.hypot(...g.up), g.up[1] / Math.hypot(...g.up)], u = g.unit * big;
    k.without(unseen([ux, uy]), () => k.turned(([x, y, z]) => { const X = (x * c + z * n) * u, Z = (z * c - x * n) * u, Y = y * u; return there([g.at[0] + X * uy + Y * ux, g.at[1] + Y * uy - X * ux, g.at[2] + Z]); }, () => k.coarser(0.5, () => mainBattery(dead(k), navy, g.foot))));
  }
  k.engines.length = fires;
}
/** Its own paints, as it flew; a ship's great hull is drawn lighter in the game than the kit draws a small one, so its iron is a little lighter here. */
export const paintsOf = (name) => { const { paints } = SHIPS[name].plan, up = (hex) => new Color(hex).multiplyScalar(SHIPS[name].light).getHex(); return { ...paints, body: up(paints.body), patch: up(paints.patch), metal: up(paints.metal) }; };

const skins = {}, FINE = 2; // its side is measured at so many places to a unit along it…
/** How far the ship `name`'s side stands from its middle line, `z` along it and `q` radians round (0 to starboard, a quarter up): the most of it within a plate's width. */
export function skin(name) {
  if (skins[name]) return skins[name];
  const k = createKit({ fine: false }), rows = new Map(), seen = new Map();
  k.coarser(0.5, () => run(SHIPS[name].hull({ ...dead(k), rod: () => {} })));
  const { array, count } = k.finish({ shade: false }).attributes.position;
  for (let i = 0; i < count; i += 3) { // …as the line each triangle makes in the plane across the ship there: [x, y, x, y] on end
    const at = i * 3, z0 = Math.min(array[at + 2], array[at + 5], array[at + 8]), z1 = Math.max(array[at + 2], array[at + 5], array[at + 8]);
    for (let n = Math.ceil(z0 * FINE - 0.25); (n + 0.25) / FINE < z1; n++) {
      const z = (n + 0.25) / FINE, cut = []; // (a little off the round places, where edges lie)
      for (let c = 0; c < 3; c++) {
        const p = at + c * 3, q = at + ((c + 1) % 3) * 3, a = array[p + 2], b = array[q + 2];
        if (a > z !== b > z) { const f = (z - a) / (b - a); cut.push(mix(array[p], array[q], f), mix(array[p + 1], array[q + 1], f)); }
      }
      if (cut.length < 4) continue;
      if (!rows.has(n)) rows.set(n, []);
      rows.get(n).push(...cut);
    }
  }
  const ray = (n, q) => {
    const c = Math.cos(q), s = Math.sin(q), row = rows.get(n) ?? [];
    let far = 0;
    for (let i = 0; i < row.length; i += 4) {
      const h0 = row[i + 1] * c - row[i] * s, h1 = row[i + 3] * c - row[i + 2] * s;
      if (h0 > 0 === h1 > 0) continue;
      const f = h0 / (h0 - h1);
      far = Math.max(far, mix(row[i], row[i + 2], f) * c + mix(row[i + 1], row[i + 3], f) * s);
    }
    return far;
  };
  return skins[name] = (z, q, wide = 0) => {
    const n = Math.round(z * FINE - 0.25), r = Math.round(q * 24), at = `${n} ${r} ${wide}`; // (a 24th of a radian is half a unit of its side)
    if (!seen.has(at)) seen.set(at, wide ? Math.max(...[-wide, 0, wide].flatMap((d) => [-wide * 0.05, 0, wide * 0.05].map((e) => ray(n + d * FINE, r / 24 + e)))) : Math.max(ray(n, r / 24), ray(n + 1, r / 24)));
    return seen.get(at);
  };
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
