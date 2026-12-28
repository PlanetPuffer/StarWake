// The sky fortress as each navy builds it (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The sky fortress"): one
// machine (hull.js, parts.js), its parts in the plan's places (../fortplan.js), in two cuts. The Hegemony's is iron: faceted,
// quilted in lapped plates, toothed, funnels and raked slabs of fin. The Compact's is pale and smooth: round ducts, long clean
// strakes, a visor for a bridge, broad rounded tails. `FORTS[side]` is a design for render/warship.js.
import { FORT, pieceOf } from '../fortplan.js';
import { TAU, beam, block, ngon, pipe, rect, slab, solid, stack } from '../shipkit/groundparts.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, funnel, missileHatch, plate, units, withFar } from '../walkers/shared.js';
import { belly, clad, dress, fan, flak, gun, level, polar, rack } from './parts.js';
import { castle, hull, jaws, stern, wings } from './hull.js';

const deckAt = (w, z0, z1, line) => line.map(([x, z]) => [x, z + (z0 + z1) / 2]);
/** A deck's outline with its corners rounded off, `c` round, in three pieces each. */
const soft = (w, d, c) => [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([sx, sz], i) => [0, 1, 2, 3].map((j) => { const a = i * (TAU / 4) + (j / 3) * (TAU / 4); return [sx * (w / 2 - c) + Math.sin(a) * c, sz * (d / 2 - c) - Math.cos(a) * c]; }));

const HEGEMONY = {
  sill: 2.09, round: 12, tile: [2.3, 1.5], gap: 0.07, rise: 0.075, lapped: true, quilt: ['body', 'body', 'patch', 'body', 'body', 'flesh', 'patch'], number: [4, 1], petals: 6, blades: 9, chord: [0.8, 1.7, 1.5],
  belt: [[0.5, -1], [0.92, -0.72], [1, -0.12], [1, 0.34], [0.9, 0.78], [0.68, 1]], waist: [2], keel: [[0.42, 0], [0.9, 0.3], [1, 0.72], [0.9, 1]],
  sash: (b, shoulder, t) => shoulder && b === 2 && t === 0, pipes: [-0.4, -0.12, 0.16],
  duct: (r) => [[r, -2.0], [r + 0.5, -2.45], [r + 1.2, -1.75], [r + 1.45, -0.1], [r + 1.2, 1.0], [r + 0.5, 1.55], [r, 1.25]], ductPaint: (i, j) => (j === 6 || j === 0 ? 'dark' : j === 5 || (j === 2 && i % 2) ? 'patch' : 'body'), ductSkin: [3, 4], flash: (b, m, outer) => outer && b === 1,
  boss: [[-0.3, 0.86], [0.35, 0.86], [0.8, 0.5], [0.95, 0.16]], leaf: [[1, 0, 0.24], [0.92, 0.5, 0.24], [0, 1, 0.14]],
  jawTaper: [0.78, 0.76], floor: (z) => (z > -12.9 ? -1.36 : -1.36 + (-12.9 - z) * 0.36),
  upper: [[-15.1, 1.75, 0.1, 0.5], [-12.9, 2.7, 0.55, 1.45], [-9.2, 2.95, 0.95, 2.0]], lower: [[-15.4, 1.65, -0.55, -0.85], [-12.9, 2.7, -1.4, -2.1], [-9.2, 2.95, -1.45, -2.75]],
  brow: (b) => (u, v) => b === 0 && v === 0,
  crest(k) { for (const s of SIDES) solid(k, [[[s * 0.1, 1.5, -12.3], [s * 0.7, 1.45, -12.3], [s * 0.7, 1.9, -9.6], [s * 0.1, 1.95, -9.6]], [[s * 0.2, 1.75, -11.9], [s * 0.56, 1.7, -11.9], [s * 0.6, 2.35, -9.7], [s * 0.16, 2.4, -9.7]]], { paint: 'patch', ends: [null, 'body'] }); }, // two strakes of armour on its brow
  skeg(k) {
    slab(k, [[6.0, -4.9], [8.2, -7.2], [10.6, -6.8], [11.6, -2.6]], -0.28, 0.28, { paint: 'dark' });
    for (const s of SIDES) dress(k, [[s * 0.29, -5.0, 6.4], [s * 0.29, -7.0, 8.3], [s * 0.29, -6.6, 10.5], [s * 0.29, -3.0, 11.3]][s > 0 ? 'slice' : 'toReversed'](), HEGEMONY, { salt: 41, size: 0.8 });
    const c = stack(k, [level(-6.9, rect(1.5, 2.2, 0.4), 0, -4.3), level(-5.2, rect(2.8, 3.4, 0.6), 0, -4.0)], { paint: 'body', ends: ['dark', null] }); clad(k, c, HEGEMONY, { salt: 45, size: 0.7 }); // a chin before its belly
  },
  gunhouse: [[[-0.3, 0.1, -1.05], [0.3, 0.1, -1.05], [0.3, 0.22, -1.05], [-0.3, 0.22, -1.05]], [[-0.66, 0.1, -0.2], [0.66, 0.1, -0.2], [0.44, 0.64, -0.14], [-0.44, 0.64, -0.14]], [[-0.7, 0.1, 0.55], [0.7, 0.1, 0.55], [0.5, 0.76, 0.5], [-0.5, 0.76, 0.5]], [[-0.44, 0.24, 1.1], [0.44, 0.24, 1.1], [0.36, 0.6, 1.04], [-0.36, 0.6, 1.04]]],
  rib: (k, at, a, r) => beam(k, [polar(a, r + 0.62, -2.35, at), polar(a, r + 1.5, -1.3, at), polar(a, r + 1.62, -0.1, at), polar(a, r + 1.0, 1.4, at)], [[0.3, 0.3], [0.5, 0.36], [0.5, 0.36], [0.3, 0.26]], { paint: 'patch', side: [Math.cos(a), 0, Math.sin(a)] }),
  tiers: [
    [[1.6, 5.7, -4.9, 9.9, 0.9], [2.7, 5.4, -4.6, 9.5, 0.9], [3.1, 4.8, -4.2, 9.2, 0.8]], [[3.1, 4.3, -0.2, 9.0, 0.7], [4.2, 3.9, 0.2, 8.7, 0.7], [4.5, 3.4, 0.6, 8.4, 0.6]], [[4.5, 2.9, 2.3, 8.0, 0.55], [6.2, 2.4, 2.9, 7.4, 0.5]],
  ],
  arch: 3, rise0: 0.5,
  deck: (w, z0, z1, c) => deckAt(w, z0, z1, rect(w, z1 - z0, c)),
  bridge(k) {
    const at = (w, z0, z1, c) => deckAt(w, z0, z1, rect(w, z1 - z0, c));
    const w = stack(k, [[6.1, at(2.7, 2.7, 7.0, 0.6)], [6.45, at(4.2, 2.1, 6.8, 1.0)], [6.95, at(4.2, 2.25, 6.7, 1.0)], [7.45, at(2.8, 3.0, 6.3, 0.7)]], { ends: ['dark', 'patch'], paint: (b) => (b === 1 ? 'dark' : 'body') });
    clad(k, w, HEGEMONY, { bands: [0, 2], salt: 131, size: 0.7, accent: (b, j) => b === 2 && j === 0 });
    for (const j of [0, 1, 7]) { const f = w.face(1, j), n = j ? 2 : 5; for (let i = 0; i < n; i++) plate(k, f, [(i + 0.14) / n, (i + 0.86) / n], [0.3, 0.72], { paint: 'vein', rise: 0.04 }); }
    for (const s of SIDES) beam(k, [[s * 2.0, 6.7, 4.6], [s * 2.9, 6.8, 4.9], [s * 3.1, 6.8, 5.2]], [[0.8, 0.24], [0.6, 0.2], [0.4, 0.16]], { paint: 'patch', side: [0, 0, 1] }); // its wings, where they look down from
  },
  stack(k, s) { funnel(k, [s * 0.85, 4.4, 8.0], 2.7, 0.5, 0.4); },
  fin(k, s) {
    slab(k, [[7.0, 1.2], [12.0, 0.7], [13.7, 4.4], [12.2, 4.8]], s * 2.35, s * 2.85, { ends: ['dark', 'dark'], paint: 'dark' });
    for (const e of [0, 1]) { const x = s * (e ? 2.86 : 2.34), q = [[x, 1.3, 7.5], [x, 0.9, 11.9], [x, 4.3, 13.4], [x, 4.6, 12.3]], flip = (s > 0) === Boolean(e); dress(k, flip ? q.toReversed() : q, HEGEMONY, { salt: 141, accent: (u, v, nu, nv) => v === (flip ? 0 : nv - 1) }); }
    pipe(k, [s * 2.6, 0.9, 7.2], [s * 2.6, 4.7, 12.1], 0.2, { n: 6, paint: 'metal' });
  },
};

const COMPACT = {
  sill: 1.92, round: 14, tile: [4.0, 1.7], gap: 0.05, rise: 0.05, lapped: false, quilt: ['body', 'body', 'body', 'body', 'patch'], number: [2, 7], petals: 6, blades: 7, chord: [1.0, 2.1, 1.9],
  belt: [[0.42, -1], [0.78, -0.86], [0.97, -0.42], [1, 0.1], [0.94, 0.62], [0.7, 1]], waist: [], keel: [[0.34, 0], [0.76, 0.14], [0.98, 0.5], [0.96, 1]],
  sash: () => false, pipes: [-0.2],
  duct: (r) => [[r, -2.0], [r + 0.35, -2.4], [r + 0.95, -2.1], [r + 1.38, -1.0], [r + 1.38, 0.2], [r + 0.95, 1.2], [r + 0.4, 1.5], [r, 1.2]], ductPaint: (i, j) => (j === 7 || j === 0 ? 'dark' : j === 6 ? 'accent' : j === 2 ? 'patch' : 'body'), ductSkin: [3, 4], flash: () => false, // its lip blue all round
  boss: [[-0.3, 0.86], [0.3, 0.86], [0.72, 0.62], [0.95, 0.26]], leaf: [[1, 0, 0.2], [0.98, 0.4, 0.2], [0.68, 0.78, 0.2], [0, 1, 0.12]],
  jawTaper: [0.62, 0.62], floor: (z) => (z > -12.6 ? -1.36 : -1.36 + (-12.6 - z) * 0.26),
  upper: [[-15.1, 1.5, 0.1, 0.4], [-14.2, 2.2, 0.3, 1.0], [-12.6, 2.75, 0.62, 1.55], [-9.2, 2.95, 0.95, 2.0]], lower: [[-15.4, 1.4, -0.55, -0.8], [-14.4, 2.2, -0.95, -1.45], [-12.6, 2.75, -1.4, -2.2], [-9.2, 2.95, -1.45, -2.75]],
  brow: (b) => (u, v, nu) => nu > 2 && u === 1 && b < 3,
  crest(k) { stack(k, [level(1.5, ngon(12, 0.8, 1, 1.3), 0, -10.4), level(1.95, ngon(12, 0.76, 1, 1.3), 0, -10.4), level(2.22, ngon(12, 0.4, 1, 1.3), 0, -10.4)], { paint: (b) => (b ? 'body' : 'dark'), ends: [null, 'mark'] }); }, // a dome that listens
  skeg(k) {
    for (const s of SIDES) solid(k, [[[s * 0.4, -4.4, 6.0], [s * 0.9, -4.2, 6.0], [s * 0.8, -2.6, 11.0], [s * 0.4, -2.7, 11.0]], [[s * 1.3, -6.5, 7.8], [s * 1.7, -6.4, 7.8], [s * 1.6, -6.0, 10.8], [s * 1.25, -6.1, 10.8]]], { paint: 'body', ends: [null, 'accent'] }); // two broad blunt keels
    stack(k, [level(-6.8, ngon(12, 0.7, 1, 1.3), 0, -4.3), level(-6.4, ngon(12, 1.25, 1, 1.3), 0, -4.2), level(-5.2, ngon(12, 1.6, 1, 1.35), 0, -4.0)], { paint: (b) => (b ? 'body' : 'glass'), ends: ['glass', null] }); // an eye under its chin
  },
  gunhouse: [[[-0.42, 0.1, -0.95], [0.42, 0.1, -0.95], [0.32, 0.26, -0.92], [-0.32, 0.26, -0.92]], [[-0.74, 0.1, -0.3], [0.74, 0.1, -0.3], [0.5, 0.68, -0.1], [-0.5, 0.68, -0.1]], [[-0.74, 0.1, 0.5], [0.74, 0.1, 0.5], [0.52, 0.72, 0.42], [-0.52, 0.72, 0.42]], [[-0.5, 0.14, 1.0], [0.5, 0.14, 1.0], [0.38, 0.46, 0.92], [-0.38, 0.46, 0.92]]],
  tiers: [ // two long sweeps back, one out of the other, to a raked sail
    [[1.6, 5.7, -5.4, 10.2, 1.3], [2.5, 5.4, -4.9, 9.8, 1.3], [3.1, 4.4, -4.3, 9.4, 1.2]], [[3.1, 4.2, -0.9, 9.4, 1.2], [4.5, 3.2, 0.9, 9.0, 1.0]], [[4.5, 2.7, 1.9, 8.8, 0.9], [6.2, 2.0, 3.5, 8.2, 0.7]],
  ],
  arch: 6, rise0: 0.9,
  deck: (w, z0, z1, c) => deckAt(w, z0, z1, soft(w, z1 - z0, c * 1.35)),
  bridge(k) { // a visor all round, under a smooth brow
    const at = (w, z0, z1, c) => deckAt(w, z0, z1, soft(w, z1 - z0, c));
    const w = stack(k, [[6.0, at(2.0, 3.2, 8.2, 0.8)], [6.4, at(3.3, 1.7, 8.6, 1.5)], [6.85, at(3.3, 1.9, 8.8, 1.5)], [7.25, at(2.7, 2.6, 8.6, 1.2)], [7.55, at(1.5, 3.4, 7.8, 0.7)]], { ends: ['dark', 'mark'], paint: (b) => (b === 1 ? 'glass' : b === 2 ? 'accent' : 'body') });
    for (let j = 0; j < 16; j++) if (j % 4 !== 3 || j === 15) plate(k, w.face(1, j), [0.1, 0.9], [0.34, 0.62], { paint: 'vein', rise: 0.03 });
  },
  stack(k, s) { // two cowls that breathe in, not funnels
    solid(k, [[[s * 0.5, 4.5, 6.9], [s * 1.5, 4.5, 6.9], [s * 1.4, 5.7, 7.2], [s * 0.55, 5.7, 7.2]], [[s * 0.5, 4.3, 9.0], [s * 1.6, 4.3, 9.0], [s * 1.45, 5.3, 9.0], [s * 0.55, 5.3, 9.0]]], { paint: 'body', ends: ['dark', 'dark'] });
    for (let i = 0; i < 3; i++) block(k, [0.7, 0.08, 0.06], [s * 1.0, 4.62 + i * 0.22, 9.03], { paint: 'vein' });
  },
  fin(k, s) { // broad tails, their corners taken off, canted out
    const line = (x, out) => [[1.1, 7.6], [0.7, 12.4], [2.4, 13.4], [3.8, 13.3], [4.1, 12.6], [3.7, 11.2], [2.3, 9.2]].map(([y, z]) => [x + out * 0.36 * (y - 1.1), y, z]);
    solid(k, [line(s * 2.35, s * 1.0), line(s * 2.75, s * 1.0)], { paint: 'body', ends: ['body', 'body'] });
    for (const e of [2.33, 2.77]) { const q = line(s * e, s * 1.0), band = [q[2], q[3], q[4], q[5]]; plate(k, (e > 2.5) === s > 0 ? band : band.toReversed(), [0.06, 0.94], [0.1, 0.9], { paint: 'accent', rise: 0.05 }); }
  },
};

const LIT = { lamp: 0xff9a2e, glass: 0x0a1118, soot: 0x0a0a0b };
export const STYLES = {
  hegemony: { ...HEGEMONY, paints: { ...WALKER_PAINTS.hegemony, body: 0x8f8a85, patch: 0x716d6a, accent: 0x9c3527, dark: 0x3a3b41, flesh: 0x7d7468, mark: 0xd8cfc0, ...LIT } },
  compact: { ...COMPACT, paints: { ...WALKER_PAINTS.compact, body: 0xc6c9c5, patch: 0xa9afb1, accent: 0x33588f, dark: 0x343c48, mark: 0x26364f, ...LIT } },
};

const up = [0, 1, 0], down = [0, -1, 0], CORE = units(FORT.core.at), HANG = -5.95;
const FITTINGS = [
  ...FORT.fans.map((f) => ({ name: f.name, kind: 'lift', at: f.at, normal: up, size: [f.r * 2.4, f.r * 2.4], wound: burns([f.at[0] / UNIT + f.side * 1.2, -0.2, f.at[2] / UNIT], up, 34, 58, 340) })),
  { name: 'core', kind: 'core', at: FORT.core.at, normal: down, size: [26, 26], wound: burns(CORE, down, 16, 30, 180) },
  { name: 'house', kind: 'house', at: FORT.core.at, normal: down, size: [52, 52], wound: null },
  { name: 'jaws', kind: 'door', at: FORT.jaws.at, normal: [0, 0, -1], size: [54, 30], wound: null },
  { name: 'beam', kind: 'lamps', at: FORT.beam.at, normal: down, size: [14, 14], wound: null },
  ...FORT.racks.map((r) => ({ name: r.name, kind: 'rockets', at: r.at, normal: up, size: [14, 21], wound: null })),
  ...FORT.hatches.map((h) => ({ name: h.name, kind: 'door', at: h.at, normal: up, size: [9, 9], wound: null })),
  { name: 'flak', kind: 'flak', at: FORT.flak.at, normal: up, size: [40, 40], yaw: FORT.flak.rest, wound: burns(units(FORT.flak.at), up, 15, 18) },
  ...FORT.turrets.map((g) => ({ name: g.name, kind: 'turret', at: g.at, normal: up, size: [18, 18], yaw: g.rest, wound: burns(units(g.at), up, 11, 13) })),
];
/** Where its hull opens as its core is worn down. */
export const SCARS = Object.freeze(['bow', 'castle', 'stern']);
const WOUNDS = [[[2.6, 1.2, -7.6], [0.5, 1, 0], 15, 18], [[-2.0, 3.9, 3.4], [-1, 0.6, 0], 14, 20, 150], [[2.6, 1.4, 9.8], [0.7, 1, 0], 14, 18, 130]];

const design = (side) => {
  const style = STYLES[side];
  return withFar({
    id: `fort-${side}`, name: FORT.name, unit: UNIT, length: FORT.long, engined: false, fittings: FITTINGS, cuts: [-44, 62], pieces: FORT.pieces, pieceOf, rest: { sweep: 0 },
    scars: SCARS.map((name, i) => { const [at, out, r, long, smoke] = WOUNDS[i], l = Math.hypot(...out); return { name, wound: burns(at, out.map((v) => v / l), r, long, smoke) }; }),
    soot: [
      ...FORT.fans.map((f) => ({ at: [f.at[0] - f.side * f.r * 1.1, 8, f.at[2] + 8], r: 13, scuff: 1 })), ...FORT.racks.map((r) => ({ at: [r.at[0], 20, r.at[2]], r: 13, dark: 0.7 })),
      { at: [0, 48, 82], r: 13, along: [0, 0.2, 1], long: 40, dark: 0.6 }, { at: [0, -4, -140], r: 20, scuff: 1 },
    ],
    look: { ...LOOK, worn: style.lapped ? 0.8 : 0.3, lines: style.lapped ? 0.8 : 0.35, paints: style.paints },
    draw(k, rig) {
      hull(k, style); jaws(k, rig, style); wings(k, style); castle(k, rig, style); stern(k, style);
      for (const f of FORT.fans) fan(k, rig, f, style);
      for (const g of FORT.turrets) gun(k, rig, g, style);
      for (const g of FORT.turrets.slice(2)) stack(k, [level(1.5, ngon(style.round, 1.25), g.at[0] / UNIT, g.at[2] / UNIT), level(g.at[1] / UNIT, ngon(style.round, 1.0), g.at[0] / UNIT, g.at[2] / UNIT)], { paint: 'patch', ends: [null, 'dark'] });
      flak(k, rig, units(FORT.flak.at), style);
      for (const r of FORT.racks) rack(k, rig, r.name, units(r.at), style);
      for (const h of FORT.hatches) missileHatch(k, rig, h.name, units(h.at), 0.42);
      belly(k, rig, style, [0, HANG, CORE[2]], { r: 1.25, h: 1.9, wide: 2.35, deep: 2.5, mouth: 0.8 });
    },
  });
};
/** Its design by navy. */
export const FORTS = Object.freeze({ hegemony: design('hegemony'), compact: design('compact') });
