// The rogues' cruiser, the sheath, drawn (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md): shut, a clean red blade with a steel point.
// Its whole armoured skin slides back along the hull until it slams against three engines, each off another ship, and its rear edge folds out into
// three heat fins. On the bare neck it leaves, six guns out of three navies run out on raking arms, and the point parts into prongs. Where all of
// it stands is its plan's (gen/roguecruiserplan.js), and what moves is named as the plan names it: each part comes off with all it carries and
// leaves a stump. `roughs`: the plates nailed over those stumps when it comes back, none drawn until they are asked for (`roughPlate`).
import * as THREE from 'three';
import { DEFENCE_PAINTS } from '../palettes.js';
import { ENGINES, FINS, GUNS, MUZZLE, PARTS, PEAKS, PRONGS, PROW, SKIN, drawnIn, finFrame, finTurn, runOut, slid } from '../roguecruiserplan.js';
import { armoured, cutBox, hash, hazard, lights, loft, pipes } from '../warships/bargeparts.js';
import { panel, stood } from '../warships/ringwork.js';
import { STOCKS } from './kit.js';

const { mouth: MOUTH, tail: TAIL } = SKIN, TAU = Math.PI * 2;
const C = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
/** Worn bare steel and the rogues' own hard red. `mark` is hazard yellow; `iron` and `keen` the Compact's ivory and blue, `bar` the Hegemony's bronze, `flesh` the Bloom's violet shell: the prizes. `lamp`, `vein`, `fibre` and `primer` are metal by how hot it is, nearest the fire first; `heat` the windows. */
export const PALETTE = Object.freeze({ ...DEFENCE_PAINTS.rogue, body: 0xb6bcc4, patch: 0xdedacd, dark: 0x7d8592, metal: 0xe2e5e8, accent: 0xd8301f, fire: 0xff4a1c, glow: 0xff5a26, engine: 0xff4a1c, finish: 'worn', rim: 0x454c5a, fill: 0.37 });
export const PAINTS = Object.freeze({ mark: C(0xe8b41e), iron: C(0xe6dfcd), keen: C(0x3a86e0), bar: C(0xc8742e), flesh: C(0x8a63ad), skin: C(0x9dff50, 1.1), heat: C(0xffdca0, 2.1), lamp: C(0xff7a20, 1.25), vein: C(0xf23c0a, 1.7), fibre: C(0xa42408, 1.2), primer: C(0x74443a) });
/** What a fin's metal gives off and is painted at each of four heats, cold to white: cold, it is the red of her skin. */
export const HEATS = Object.freeze([
  { lamp: C(0xc42a1c), vein: C(0xce2d1e), fibre: C(0xd8301f), primer: C(0x8d8f96) },
  { lamp: C(0xc23408, 0.9), vein: C(0x8e2208, 0.9), fibre: C(0x5a3630), primer: C(0x7d7678) },
  { lamp: C(0xff7a20, 1.25), vein: C(0xf23c0a, 1.7), fibre: C(0xa42408, 1.2), primer: C(0x74443a) },
  { lamp: C(0xffd890, 1.3), vein: C(0xff9a34, 2), fibre: C(0xff4c12, 2), primer: C(0xb8300f, 1.4) },
]);
const STEEL = [['body', 0.93], ['patch', 0.045], ['dark', 0.025]], RED = [['accent', 0.93], ['primer', 0.07]];

/** A plated solid near by; far off the same solid in its armour's own paint. */
function plated(k, secs, o) {
  if (k.fine) return armoured(k, secs, o);
  const paint = o.of[0][0], faces = o.faces;
  return loft(k, secs, { paint: (j) => (!faces || faces.includes(j) ? paint : o.paint ?? 'dark'), ends: o.ends });
}
/** A plain brick [w, h, l] about `p`, turned `a` about its upright. */
function brick(k, [w, h, l], [x, y, z], paint, a = 0) {
  const c = Math.cos(a), s = Math.sin(a), o = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  k.turned(([p, q, r]) => [x + p * c + r * s, y + q, z + r * c - p * s], () => loft(k, [[-l / 2, o], [l / 2, o]], { paint: () => paint, ends: [paint, paint] }));
}
const near = (k, draw) => k.detail(draw);
/** Yellow and black bars, only where something moves. */
const warn = (k, h, j, z, u) => k.repainted({ accent: 'mark' }, () => hazard(k, h, j, z, u, { bar: 0.6, rise: 0.3 }));

// ---------- what comes off, and the plates over where it was ----------
const OFF = PARTS.filter((p) => p.off).map((p) => p.name), RACKED = STOCKS; // the first of them are rounds of a rack each, the rest parts
/** How the plate over the stump of part `name` is shown: `{ stock }`, the rack whose one round it is, or `{ part }`, a part that is hidden till then; null for one that gets none. */
export function roughPlate(name) {
  const i = OFF.indexOf(name);
  return i < 0 || name.startsWith('peak') ? null : i < RACKED ? { stock: i } : { part: `rough ${name}` };
}
function rough(k, name, draw) {
  const { stock, part } = roughPlate(name);
  if (part) k.move([0, 0, 0], () => ({}), draw, { far: true, name: part }); else k.load(stock, 0, draw);
}
/** Odd bits of plate nailed crosswise over a hole `w` by `l`, lying flat with +y out, on three different hulls' paint. */
function boards(k, w, l, salt) {
  for (let i = 0; i < (k.fine ? 3 : 1); i++) {
    const a = (hash(i, salt) - 0.5) * 0.7, z = (i - 1) * l * 0.42;
    brick(k, [w * (1.7 + 0.4 * hash(i, salt + 1)), 0.5, l * 0.86], [(hash(i, salt + 2) - 0.5) * w * 0.4, 0.25 + 0.34 * (i % 2), z], ['patch', 'iron', 'bar'][(i + salt) % 3], a);
  }
  near(k, () => { for (const x of [-0.7, 0.7]) brick(k, [0.4, 0.3, l * 1.9], [x * w, 0.9, 0], 'dark'); }); // two straps over them
}

// ---------- the point ----------
function point(k) {
  k.move([0, 0, 0], (s) => ({ slide: [0, 0, drawnIn(s.act ?? 0)] }), () => {
    const h = plated(k, [[PROW.hinge, cutBox(2.3, 3.8, 0.7, 0, -0.8)], [MOUTH, cutBox(3.5, 5.6, 1.1)], [MOUTH + 1.4, cutBox(3.1, 4.6, 1)], [PROW.foot, cutBox(2.9, 3.3, 0.8)]], { across: 2, long: 7, salt: 4, of: STEEL, small: 0, rise: 0.12, gone: 0, ends: ['soot', null] });
    for (const j of [2, 6]) panel(k, h, j, [-45.4, -42.8], [0.02, 0.98], { rise: 0.3, paint: 'accent' });
    // Its heart, bare once the prongs part: a coil round what feeds them.
    near(k, () => k.rod([0, -0.8, PROW.hinge], [0, -0.8, PROW.hinge - 2.2], 0.75, { r1: 0.45, seg: 8, paint: 'lamp' }));
    near(k, () => { for (const z of [0.3, 1, 1.7]) k.drum([0, -0.8], [[PROW.hinge - z - 0.12, 0.98 - z * 0.1, 0.98 - z * 0.1, 'metal'], [PROW.hinge - z + 0.12, 0.98 - z * 0.1, 0.98 - z * 0.1, 'metal']], { seg: 8, both: false }); });
    PRONGS.forEach(({ side: [x, y], out, at, tip }, i) => {
      const angle = PROW.parts, turn = [-out[1] * angle, out[0] * angle, 0]; // (forward is -z: outward is up for the upper two)
      k.move(at, (s) => { const p = s.parted ?? 0; return { turn: [-turn[0] * p, -turn[1] * p, 0] }; }, () => {
        const quarter = (w, t, c, mid) => [[0.03, 0.03], [w, 0.03], [w, t - c], [w - c, t], [0.03, t]].map(([a, b]) => [a * x, mid + b * y]);
        loft(k, [[PROW.tip, quarter(0.4, 1.3, 0.2, -1)], [-50.5, quarter(1.35, 2.6, 0.45, -0.95)], [PROW.hinge + 0.02, quarter(2.3, 3.8, 0.7, -0.8)]], { paint: (j) => (j === 0 || j === 4 ? 'soot' : i % 2 ? 'body' : 'patch'), ends: ['metal', 'dark'] });
        near(k, () => k.rod([0.5 * x, -0.8 + 0.6 * y, PROW.hinge - 0.3], [tip[0] * 0.6, -1 + 0.3 * y, PROW.tip + 1], 0.2, { r1: 0.12, seg: 5, paint: 'lamp' })); // the wire its lightning runs down
      }, { far: true, name: `prong ${i + 1}` });
    });
  }, { far: true, name: 'prow' });
}

// ---------- the neck and what it carries ----------
/** The bare neck: a dark core, bright rails for the skin to ride on, pipes; and the hull aft that the skin never leaves. */
function neck(k) {
  // Its fore end, what is left when the point is gone: a stub with its plate torn back.
  loft(k, [[PROW.foot - 1.4, cutBox(2.1, 2.3, 0.7)], [PROW.foot + 5, cutBox(2.3, 2.5, 0.8)]], { paint: () => 'soot', ends: ['dark', null] });
  near(k, () => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, r = [1.9 * Math.sin(a), 2.1 * Math.cos(a)]; k.rod([...r, PROW.foot], [r[0] * 1.1, r[1] * 1.1, PROW.foot - 2 - 1.4 * hash(i, 3)], 0.34, { r1: 0.1, seg: 4, paint: i % 2 ? 'metal' : 'dark' }); } });
  rough(k, 'prow', () => k.turned(([x, y, z]) => [x, z, -y + PROW.foot - 1.2], () => { brick(k, [5.4, 1.1, 6], [0, 0.4, 0], 'patch'); boards(k, 1.9, 2.3, 1); }));
  plated(k, [[PROW.foot + 5, cutBox(2.3, 2.5, 0.8)], [-14, cutBox(2.8, 3, 0.9)], [-12.5, cutBox(3.2, 3.6, 1)], [0, cutBox(3.2, 3.6, 1)]], { across: 1, long: 4.6, salt: 9, of: [['dark', 0.8], ['body', 0.2]], small: 0.15, ends: [null, 'dark'] });
  for (const a of [0, 1, 2, 3]) { const p = [Math.sin(a * TAU / 4) * 3.1, Math.cos(a * TAU / 4) * 4.1]; k.rod([...p, -22], [...p, 33], 0.5, { seg: 6, paint: 'metal' }); }
  for (const [z, w, t] of [[-15.4, 3.6, 4.7], [-3.6, 5.8, 5.8], [2.2, 5.8, 5.8], [8, 5.8, 5.8]]) if (k.fine || z < 0) k.drum([0, 0], [[z, 3, 3.4, 'mark'], [z, w, t, 'mark'], [z + 1.1, w, t, 'mark'], [z + 1.1, 3, 3.4, 'mark']], { seg: 8, both: false }); // the skin rides on the after ones
  near(k, () => { for (const s of [1, -1]) pipes(k, [[2.4 * s, 2.5 * s, PROW.foot + 8], [2.9 * s, 3.1 * s, 0]], 0.36, 2, { paint: 'vein', side: [0.4, -0.4, 0] }); });
  plated(k, [[0, cutBox(3.2, 3.6, 1)], [5, cutBox(5, 5)], [32, cutBox(5.4, 5.4)]], { faces: [0, 2, 4, 6], across: 1, long: 9, salt: 21, of: [['dark', 0.6], ['body', 0.4]], small: 0 });
  // What the skin slams against: a heavy buffer.
  plated(k, [[31.5, cutBox(10, 9.4, 3)], [36, cutBox(10.6, 10, 3)]], { across: 1, long: 4, salt: 8, of: [['mark', 0.5], ['dark', 0.5]], small: 0 });
}

/** A gun's raking arm: from its foot (at `foot`) back into the neck, down the line it runs out along. */
function armOf({ up, stowed, out }) {
  const long = Math.hypot(out.r - stowed.r, out.z - stowed.z), dr = (out.r - stowed.r) / long, dz = (out.z - stowed.z) / long, l = (out.r - 2.2) / dr;
  return { foot: [up[0] * out.r, up[1] * out.r, out.z], root: [up[0] * 2.2, up[1] * 2.2, out.z - dz * l] };
}
/** The light down a bore: a round of eight, looking ahead. */
const lit = (k, x, y, z, r) => near(k, () => k.drape([Array(9).fill([x, y, z]), Array.from({ length: 9 }, (_, i) => [x + Math.sin((i / 8) * TAU) * r, y + Math.cos((i / 8) * TAU) * r, z])], { paint: 'lamp', way: [0, 0, -1] }));
const BARRELS = {
  // A Compact lance: long, slim, ivory and blue, two rails with its light between them, and the Compact's blue disc round it.
  compact(k) {
    const h = plated(k, [[-2.6, cutBox(0.5, 0.42, 0.16, 0, 1.05)], [-1.2, cutBox(0.95, 0.78, 0.3, 0, 1)], [1.5, cutBox(0.95, 0.78, 0.3, 0, 1)], [2.3, cutBox(0.55, 0.5, 0.2, 0, 1)]], { across: 1, long: 3, of: [['iron', 1]], rise: 0.05, small: 0, gone: 0, paint: 'dark', ends: ['dark', 'dark'] });
    near(k, () => { for (const j of [0, 1, 2, 6, 7]) panel(k, h, j, [-0.2, 0.75], [0, 1], { rise: 0.1, paint: 'keen' }); });
    k.drum([0, 1.05], [[-2.5, 0.3, 0.3, 'keen'], [-2.95, 0.72, 0.72, 'iron'], [-2.8, 1.18, 1.18, 'keen'], [-2.45, 1.18, 1.18, 'dark'], [-2.3, 0.4, 0.4, 'dark']], { seg: 12, both: false });
    k.rod([0, 1.05, -2.4], [0, 1.05, -7.1], 0.2, { seg: 8, paint: 'keen', ends: false }); lit(k, 0, 1.05, -7.12, 0.24);
    for (const s of [1, -1]) loft(k, [[-7.35, cutBox(0.22, 0.16, 0.06, 0, 1.05 + s * 0.42)], [-2.2, cutBox(0.42, 0.24, 0.08, 0, 1.05 + s * 0.5)]], { paint: () => 'iron', ends: ['iron', null] });
    near(k, () => { for (const z of [-6.2, -4.4]) k.drum([0, 1.05], [[z - 0.2, 0.36, 0.68, 'iron'], [z + 0.2, 0.36, 0.68, 'iron']], { seg: 10, both: false }); });
  },
  // A Hegemony siege gun: a square bronze shield, two short fat barrels, slab brakes.
  hegemony(k) {
    const h = plated(k, [[-1.4, cutBox(1.3, 0.85, 0.22, 0, 1)], [1.6, cutBox(1.4, 0.95, 0.25, 0, 1)], [2, cutBox(1.2, 0.7, 0.2, 0, 1)]], { across: 1, long: 3, of: [['bar', 1]], rise: 0.07, small: 0, gone: 0, paint: 'dark', ends: ['soot', 'dark'] });
    near(k, () => panel(k, h, 0, [-0.6, 0.1], [0, 1], { rise: 0.14, paint: 'dark' }));
    loft(k, [[-2.05, cutBox(1.55, 1.12, 0.3, 0, 1.05)], [-1.75, cutBox(1.7, 1.25, 0.34, 0, 1.05)], [-1.4, cutBox(1.7, 1.25, 0.34, 0, 1.05)]], { paint: () => 'bar', ends: ['bar', 'dark'] });
    for (const x of [-0.62, 0.62]) {
      k.rod([x, 1.05, -1.9], [x, 1.05, -4.6], 0.38, { seg: 8, paint: 'dark', ends: false });
      k.drum([x, 1.05], [[-5.35, 0.3, 0.3, 'bar'], [-5.35, 0.52, 0.52, 'bar'], [-4.4, 0.52, 0.52, 'dark'], [-4.4, 0.3, 0.3, 'dark']], { ring: 'square', both: false });
      k.drum([x, 1.05], [[-5, 0.3, 0.3, 'soot'], [-5.35, 0.3, 0.3, 'soot']], { seg: 8, both: false }); lit(k, x, 1.05, -5.1, 0.3);
    }
  },
  // A Bloom thrower: violet shell laid in lapping plates, a green light in its mouth.
  bloom(k) {
    const n = k.fine ? 8 : 5, o = (r) => Array.from({ length: n }, (_, i) => { const a = -((i + 0.5) / n) * TAU; return [Math.sin(a) * r, 1.1 + Math.cos(a) * r]; });
    [[1.9, 0.7, 1.05, 2.3], [0.6, 1.15, 1.35, 1.7], [-0.8, 1.05, 1.25, 1.6], [-2, 0.8, 1.05, 1.3]].forEach(([z, r0, r1, l]) => loft(k, [[z - l, o(r0 * 0.86)], [z - l * 0.4, o(r1)], [z, o(r1 * 0.8)]], { paint: () => 'flesh', ends: ['dark', 'dark'] }));
    for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * TAU, p = (r) => [Math.sin(a) * r, 1.1 + Math.cos(a) * r]; k.rod([...p(0.8), -2.7], [...p(0.62), -4.5], 0.32, { r1: 0.1, seg: 5, paint: 'flesh' }); near(k, () => k.rod([...p(1.3), 0.5], [...p(1.02), -1.6], 0.12, { seg: 4, paint: 'skin' })); }
    k.drum([0, 1.1], [[-3.9, 0.42, 0.42, 'skin'], [-3.4, 0.56, 0.56, 'dark'], [-3.1, 0.56, 0.56, 'dark']], { seg: 10, both: false }); lit(k, 0, 1.1, -3.95, 0.42);
  },
};
function gun(k, i) {
  const g = GUNS[i], { name, kind, up, size, stowed, out } = g, { foot, root } = armOf(g), pins = MUZZLE[kind].pins, set = (draw) => stood(k, foot, up, [0, 0, -1], size, draw), back = [up[0] * (stowed.r - out.r), up[1] * (stowed.r - out.r), stowed.z - out.z];
  const on = (y, z) => [foot[0] + up[0] * y * size, foot[1] + up[1] * y * size, foot[2] - z * size];
  // The socket its arm slides in, and the snapped end left there when the gun is gone.
  const way = foot.map((v, c) => (v - root[c]) / Math.hypot(...foot.map((w, d) => w - root[d]))), from = (l) => root.map((v, c) => v + way[c] * l);
  near(k, () => k.rod(from(0.4), from(2.6), 1.75, { r1: 1.5, seg: 7, paint: 'dark' }));
  near(k, () => k.rod(from(2.4), from(3.5), 0.55, { r1: 0.2, seg: 4, paint: 'soot' }));
  k.move(foot, (s) => { const t = 1 - runOut(i, s.act ?? 0); return { slide: [back[0] * t, back[1] * t, back[2] * t] }; }, () => {
    k.rod(root, foot, 1.15, { r1: 1.35, seg: 7, paint: 'metal', ends: false });
    set(() => {
      k.coarser(k.fine ? 1 : 0.5, () => k.drum([0, 0], [[-0.45, 0.8, 0.8, 'dark'], [-0.2, 1.25, 1.25, 'metal'], [0.12, 1.25, 1.25, 'dark'], [0.12, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 12, both: false }));
      if (k.fine) for (const s of [1, -1]) brick(k, [0.24, 1.35, 1.1], [s * (kind === 'hegemony' ? 1.62 : 1.36), 0.6, -pins[2] * 0.55], 'dark'); // the cheeks its barrels swing between
      near(k, () => brick(k, [2.6, 0.34, 2.6], [0, 0.02, -0.4], 'metal'));
    });
    k.move(on(pins[1], pins[2]), (s) => { const aim = s.guns?.[i], t = runOut(i, s.act ?? 0); return { turn: [(aim?.pitch ?? 0) * t, -(aim?.yaw ?? 0) * t, 0], slide: [0, 0, (aim?.kick ?? 0) * 1.4] }; }, () => set(() => (k.fine ? BARRELS[kind](k) : k.coarser(0.5, () => BARRELS[kind](k)))), { far: true, name: `${name} barrels` });
  }, { far: true, name });
  rough(k, name, () => stood(k, from(2), way, [0, 0, -1], 1, () => boards(k, 1.1, 1.5, i)));
}

// ---------- the engines ----------
/** One of her engines, its middle line at [x, y], from its mouth to its bell: a mouth shut with a plate, plated drum, bare works amidships behind it, and a bell. */
function engine(k, { name, at: [x, y], z: [z0, z1], r }, { salt, of = STEEL, bare }) {
  const oct = (q) => cutBox(q, q, q * 0.56, x, y), at = (t) => z0 + (z1 - z0) * t;
  // The mount it hangs on: what is left when it is gone.
  if (k.fine) k.drum([x, y], [[z0 + 2.6, 0.01, 0.01, 'soot'], [z0 + 2.6, r * 0.5, r * 0.5, 'dark'], [z0 - 1.5, r * 0.5, r * 0.5, 'dark']].toReversed(), { seg: 10, both: false });
  k.rod([x * 0.35, y * 0.35, z0 + 1], [x, y, z0 + 1], r * 0.26, { seg: 6, paint: 'metal' });
  near(k, () => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + salt; k.rod([x + Math.cos(a) * r * 0.34, y + Math.sin(a) * r * 0.34, z0 + 2], [x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, z0 + 3.4 + 1.6 * hash(i, salt)], r * 0.05, { seg: 4, paint: i % 2 ? 'metal' : 'vein' }); } });
  rough(k, name, () => k.turned(([a, b, c]) => [x + a, y - c, z0 + 2.8 + b], () => { brick(k, [r * 1.15, 0.7, r * 1.15], [0, 0.2, 0], 'dark'); boards(k, r * 0.34, r * 0.34, salt); }));
  k.move([x, y, z0], () => ({}), () => {
    plated(k, [[z0, oct(r * 0.8)], [at(0.05), oct(r * 1.02)], [at(0.22), oct(r * 1.05)]], { across: 1, long: 4, salt, of: STEEL, small: 0, ends: ['soot', 'dark'] });
    k.drum([x, y], [[z0 - 0.02, r * 0.3, r * 0.3, 'dark'], [z0 - 0.02, r * 0.66, r * 0.66, 'dark'], [z0 + 0.4, r * 0.7, r * 0.7, 'dark']].toReversed(), { seg: 12, both: false });
    near(k, () => k.drum([x, y], [[z0 - r * 0.42, 0.02, 0.02, 'metal'], [z0 - r * 0.1, r * 0.3, r * 0.3, 'patch'], [z0 + 0.5, r * 0.36, r * 0.36, 'dark']], { seg: 10, both: false }));
    near(k, () => { for (let i = 0; i < 6; i++) { const a = ((i + 0.25) / 6) * TAU, q = (f) => [x + Math.cos(a) * r * f, y + Math.sin(a) * r * f, z0 - 0.15]; k.rod(q(0.25), q(0.76), r * 0.035, { seg: 3, paint: 'metal', ends: false }); } });
    // Bare works, where nobody put the plate back: a hot core in a cage of pipes.
    k.drum([x, y], [[at(0.21), r * 0.72, r * 0.72, 'lamp'], [at(0.23 + bare), r * 0.72, r * 0.72, 'lamp']], { seg: 14, both: false });
    const n = k.fine ? 12 : 4;
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, q = r * (0.8 + 0.06 * (i % 2)); k.rod([x + Math.cos(a) * q, y + Math.sin(a) * q, at(0.2)], [x + Math.cos(a) * q, y + Math.sin(a) * q, at(0.24 + bare)], r * (k.fine ? 0.075 : 0.13), { seg: 4, paint: i % 5 === 2 ? 'mark' : i % 2 ? 'vein' : 'fibre', ends: false }); }
    const drum = plated(k, [[at(0.23 + bare), oct(r)], [at(0.74), oct(r)], [z1 - r * 0.58, oct(r * 0.84)]], { across: 1, long: 4.4, salt: salt + 5, of, small: 0.06 });
    near(k, () => { for (let j = 0; j < 8; j++) panel(k, drum, j, [at(0.6), at(0.65)], [0, 1], { rise: 0.36, paint: 'metal' }); });
    k.bell([x, y, z1], r * 0.86, r * 0.86, { both: false, still: true, long: 0.62, depth: 0.6, seg: k.fine ? 18 : 12, petals: 'metal' });
  }, { far: true, name });
}

// ---------- the skin, its fins and its peaks ----------
/**
 * Fin `f` along -z from its hinge at the origin, its outer face up: a slab as thick as armour, its tiles in three lanes, hottest at the root, and at its end the
 * mouth its jet leaves by, a slot in heavy lips with the fire down it.
 */
function blade(k, { long, wide, root, thick, mouth }, salt) {
  const w = (t) => root + (wide - root) * t, T = (t) => thick * (1 - 0.25 * t), out = (t) => cutBox(w(t), T(t), T(t) * 0.6);
  const h = loft(k, [[-long, out(1)], [-long * 0.5, out(0.5)], [0, out(0)]], { paint: (j, z) => (k.fine && j % 4 === 0 ? 'dark' : ['lamp', 'vein', 'fibre', 'accent'][Math.min(3, Math.floor((-z / long) * 4.6))]), ends: [null, 'dark'], step: long / 4 });
  const lay = (j, t0, t1, u, paint, rise, cut = 0) => panel(k, h, j, [-long * t1 + 0.12, -long * t0 - 0.12], u, { rise, paint, cut });
  const HOT = [['lamp', 0.2], ['vein', 0.4], ['fibre', 0.6], ['accent', 0.84]];
  near(k, () => {
    for (const j of [0, 4]) for (let n = 0; n < 3; n++) { // the middle lane is hot furthest out
      let t = 0.04; HOT.forEach(([paint, to], i) => { const end = i === 3 ? to : to + (n === 1 ? 0.07 : 0) + 0.05 * (hash(n + i * 5, salt + j) - 0.5); lay(j, t, end, [n / 3 + 0.02, (n + 1) / 3 - 0.02], paint, 0.3 + 0.2 * (n === 1), 0.06); t = end; });
    }
    for (const j of [2, 6]) { let t = 0.04; for (const [paint, to] of HOT) { lay(j, t, to, [0.03, 0.97], paint, 0.2); t = to; } }
  });
  for (let j = 0; j < 8; j += k.fine ? 1 : 4) lay(j, 0.86, 0.985, [0.02, 0.98], 'metal', 0.5);
  // The mouth: its end is closed but for the slot; heavy lips stand round that, and the fire lies down it.
  const [mw, mh, lip] = [mouth.wide, mouth.high, mouth.lip], slot = (d) => cutBox(mw + d, mh + d, 0.35 + d * 0.5), E = -long - lip;
  loft(k, [[E, slot(0.75)], [-long + 0.1, slot(1)], [-long + 0.4, slot(1)]], { paint: () => 'dark', ends: [null, null] });
  loft(k, [[-long - 0.01, out(1)], [-long, out(1)]], { paint: () => null, ends: ['soot', null] });
  k.turned(([a, b, c]) => [-a, b, c], () => loft(k, [[E, slot(0)], [E + 1.3, slot(-0.05)]], { paint: () => 'soot', ends: [null, null] }));
  const rim = (o, z) => o.map(([a, b]) => [a, b, z]), A = rim(slot(0.75), E), B = rim(slot(0), E);
  k.drape([[...B, B[0]], [...A, A[0]]], { paint: 'metal', way: [0, 0, -1] });
  loft(k, [[E + 1.2, slot(0)], [E + 1.25, slot(0)]], { paint: () => null, ends: ['lamp', null] });
  near(k, () => { for (const x of [-0.34, 0.34]) brick(k, [0.3, mh * 2, 0.5], [x * mw * 2, 0, E + 0.75], 'soot'); });
  if (k.fine) for (const x of [-1, 1]) brick(k, [wide * 0.2, thick * 1.6, 3.4], [x * wide * 0.8, 0, -long - 0.2], 'dark');
  k.rod([-root * 1.04, 0, 0.4], [root * 1.04, 0, 0.4], thick * 0.9, { seg: 10, paint: 'dark' });
}
/** The skin's outline along her, shut: [z, half as wide, half as high, its corners cut]. */
const SHEET = [[MOUTH + 0.1, 3.9, 6, 1.3], [-24, 8.6, 8.4, 2.5], [TAIL, 9.6, 9, 2.7]];
/** The middle of its upper right cut corner at `z`, her shoulder: [across, up]. */
function shoulder(z) {
  const i = z < SHEET[1][0] ? 0 : 1, t = (z - SHEET[i][0]) / (SHEET[i + 1][0] - SHEET[i][0]), [w, h, c] = [1, 2, 3].map((n) => SHEET[i][n] + (SHEET[i + 1][n] - SHEET[i][n]) * t);
  return [w - c / 2, h - c / 2];
}
function skin(k) {
  k.move([0, 0, 0], (s) => ({ slide: [0, 0, slid(s.act ?? 0)] }), () => {
    const h = plated(k, SHEET.map(([z, ...o]) => [z, cutBox(...o)]), { across: 2, long: 7.4, salt: 15, of: RED, small: 0.03, rise: 0.16, gone: 0.01, ends: [null, null] });
    // It is hollow: a lip at its mouth, its dark inside, and a ring at its rear edge.
    loft(k, [[MOUTH - 0.05, cutBox(3.45, 5.5, 1.1)], [MOUTH + 0.1, cutBox(3.9, 6, 1.3)]], { paint: () => 'metal', ends: [null, null] });
    k.turned(([x, y, z]) => [-x, y, z], () => loft(k, [[MOUTH, cutBox(3.45, 5.5, 1.1)], [-24, cutBox(8.2, 8, 2.35)], [TAIL, cutBox(9.2, 8.6, 2.55)]], { paint: () => 'soot', ends: [null, null] })); // (turned inside out)
    loft(k, [[TAIL, cutBox(9.6, 9, 2.7)], [TAIL + 0.1, cutBox(5.8, 5.8, 1.4)]], { paint: () => 'dark', ends: [null, null] });
    for (let j = 0; j < 8; j++) { if (k.fine || j % 2 === 0) panel(k, h, j, [MOUTH + 0.2, MOUTH + 2.2], [0, 1], { rise: 0.42, paint: 'metal' }); near(k, () => panel(k, h, j, [TAIL - 2.6, TAIL - 0.2], [0, 1], { rise: 0.5, paint: 'dark' })); } // its lips
    near(k, () => { for (const j of [2, 6]) warn(k, h, j, [-9.4, -7], [0.05, 0.95]); });
    panel(k, h, 2, [-23, -14], [0.12, 0.62], { rise: 0.4, paint: 'iron' }); near(k, () => panel(k, h, 2, [-20, -18], [0.12, 0.62], { rise: 0.5, paint: 'keen' })); // a plate off somebody's navy
    panel(k, h, 0, [-31, -24], [0.3, 0.95], { rise: 0.4, paint: 'bar' });
    // Its bridge rides on it, low.
    const house = plated(k, [[-20, cutBox(1.6, 0.6, 0.2, -1.5, 9)], [-16.5, cutBox(3.2, 1.9, 0.6, -1.5, 10)], [-8, cutBox(3.4, 2.1, 0.6, -1.5, 10.2)]], { faces: [0, 1, 2, 6, 7], across: 1, long: 3, salt: 3, of: STEEL, small: 0.3 });
    for (const j of [2, 6]) panel(k, house, j, [-16.2, -9], [0.3, 0.8], { rise: 0.2, paint: 'heat' });
    brick(k, [4.2, 0.8, 0.5], [-1.5, 10.7, -17], 'heat');
    near(k, () => { for (const j of [3, 5]) lights(k, h, j, 0.5, [-30, -11], { gap: 2, wide: 0.7, tall: 0.35, off: 0.3, on: 0.7, salt: j }); });
    FINS.forEach((f, i) => {
      const out = f.out, n = [out[1], -out[0], 0], foot = (x, y, z) => f.at.map((v, c) => v + n[c] * x + out[c] * y + (c === 2 ? z : 0));
      // Its hinge: two lugs, and the scorched root between them, which is all that stays when it is shot off.
      if (k.fine) for (const s of [1, -1]) k.rod(foot(s * f.root * 1.1, -0.7, 0.4), foot(s * f.root * 1.32, -0.7, 0.4), 2.8, { seg: 8, paint: 'metal' });
      stood(k, foot(0, -0.9, -0.6), out, [0, 0, 1], 1, () => brick(k, [f.root * 1.9, 1.8, 1.6], [0, 0, 0], 'primer'));
      k.move(f.at, (s) => ({ turn: finTurn(i, s.act ?? 0, s.lean ?? 0) }), () => { const { way, face } = finFrame(i, 0); stood(k, f.at, face.toArray(), way.toArray(), 1, () => blade(k, f, i)); }, { far: true, name: f.name });
      rough(k, f.name, () => stood(k, foot(0, 0.4, 0), out, [0, 0, -1], 1, () => boards(k, f.root * 0.62, 1.5, i + 4)));
    });
    PEAKS.forEach(({ name, foot, at }) => {
      const s = Math.sign(at[0]);
      /** Across her shoulder at `z`: a low hump `w` to either side along it, `h` proud of it, its edges sunk in it. */
      const lying = (z, w, h) => {
        const [x, y] = shoulder(z), o = [[-1, -0.35], [-0.72, 0.55 * h], [-0.3, h], [0.3, h], [0.72, 0.55 * h], [1, -0.35]].map(([u, n]) => [s * (x + (u * w + n) * Math.SQRT1_2), y + (n - u * w) * Math.SQRT1_2]);
        return s > 0 ? o.reverse() : o;
      };
      // What is left when it is off: the seat it was bolted to, scorched, and two snapped roots.
      loft(k, [[-34, lying(-34, 1.3, 1)], [-17.5, lying(-17.5, 1.4, 0.7)]], { paint: () => 'soot', ends: ['soot', 'soot'] });
      near(k, () => { for (const z of [-28, -22]) { const [x, y] = shoulder(z); k.rod([s * x, y, z], [s * (x + 0.85), y + 0.85, z + 0.4], 0.4, { r1: 0.2, seg: 5, paint: 'flesh' }); } });
      k.move(foot, () => ({}), () => {
        // The end of a Crescent's horn, laid flat along her shoulder in three lapping plates, low and broad; its light looks out from under the first, at the skin's lip.
        for (const [z0, z1, w0, w1, h0, h1] of [[-20, -9.5, 2.5, 1.1, 1.2, 0.2], [-29.5, -17.5, 2.45, 2.2, 1.4, 0.9], [-40.2, -27, 1.5, 2.2, 2.75, 1.15]]) loft(k, [[z0, lying(z0, w0, h0)], ...(k.fine ? [[(z0 + z1) / 2, lying((z0 + z1) / 2, (w0 + w1) / 2 + 0.12, (h0 + h1) / 2 + 0.1)]] : []), [z1, lying(z1, w1, h1)]], { paint: () => 'flesh', ends: ['dark', 'dark'] });
        near(k, () => { for (const [z, w, h] of [[-20.1, 2.5, 1.2], [-29.6, 2.45, 1.4]]) for (const u of [-0.5, 0.5]) { const [x, y] = shoulder(z), n = h * 0.72, q = (d) => [s * (x + (u * w + n) * Math.SQRT1_2), y + (n - u * w) * Math.SQRT1_2, z + d]; k.rod(q(0.3), q(-0.8), 0.16, { seg: 4, paint: 'skin' }); } });
        k.drum([at[0], at[1]], [[at[2] + 0.5, 0.45, 0.45, 'dark'], [at[2], 0.45, 0.45, 'flesh'], [at[2], 0.62, 0.62, 'flesh'], [at[2] + 3.6, 0.95, 0.95, 'flesh']], { seg: k.fine ? 10 : 5, both: false });
        lit(k, at[0], at[1], at[2] + 0.2, 0.45);
      }, { far: true, name });
    });
  }, { far: true, name: 'skin' });
}

export function rogueCruiser(k) {
  skin(k); // first: her fins are the parts after it
  point(k);
  neck(k);
  GUNS.forEach((_, i) => gun(k, i));
  engine(k, ENGINES[0], { salt: 31, bare: 0.28 });
  engine(k, ENGINES[1], { salt: 47, bare: 0.24, of: [['iron', 0.7], ['keen', 0.12], ['patch', 0.18]] }); // one off a Compact ship
  engine(k, ENGINES[2], { salt: 71, bare: 0.3 });
}
/** How far each of her dials goes, for the drawing check: open, her point parted, her fins leaning, her guns swung. */
export const TRAVEL = Object.freeze({ act: [0, 1], parted: [0, 1], lean: [-0.55, 0.55], turretYaw: [-0.6, 0.6], turretPitch: [-0.6, 0.6] });
