// The Devilfish (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §1), a great horned ray of the Bloom's: a hull that
// runs into two wings with seven guns along the front of each and feathers lapped behind, two slim horns that open and shut, and a
// tail that ends in a lit eye between three fins. It bends at the joints of devilfishrig.js. `DEVILFISH` is its design, as
// render/warship.js builds it; `devilfishPlan`, what the sim flies, is planned from the same places.
import { Euler, Quaternion } from 'three';
import { foil, grille, lay, lerp } from '../shipkit/armourparts.js';
import { beam } from '../shipkit/growparts.js';
import { part } from '../parts.js';
import { EYE, GUNS, HORN_AT, JOINTS, STUDS, PORTS, REST, SIDES, SPAN, TAIL, UNIT, WINGTIP, WING_AT, sideName, wingAt } from './devilfishrig.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v)), world = (p) => p.map((v) => v * UNIT), onSide = (s, [x, y, z]) => [s * x, y, z];
/** A smooth lens: a hull with no corner between its back and its belly but the edge itself (station 4). */
const LENS = [[0, 1], [0.34, 0.93], [0.66, 0.66], [0.88, 0.3], [1, 0], [0.86, -0.36], [0.5, -0.82], [0, -1]];
const FULL = { section: LENS, smooth: true, steps: 4, paint: 'dark', ends: ['dark', 'dark'] };

// ---------- what of it works, and what comes off ----------

/** Its parts, first and in the sim's order: where each came off burns; `rides` goes with it. */
const PARTS = [
  ...SIDES.map((s) => ({ name: `horn ${sideName(s)}`, kind: 'rayhorn', at: world(onSide(s, HORN_AT[0])), normal: [0, 0.4, -0.9], rides: `horn ${sideName(s)}`, wound: { at: world(onSide(s, [2.7, 0.3, -5.4])), out: [0.3 * s, 0.6, -0.7], r: 7, long: 14, smoke: 60 } })),
  ...SIDES.map((s) => ({ name: `wing ${sideName(s)}`, kind: 'raywing', at: world(onSide(s, WING_AT[1])), normal: [s, 0, 0], rides: `mid ${sideName(s)}`, wound: { at: world(onSide(s, [9.8, 0.4, 0])), out: [0.8 * s, 0.6, 0], r: 8, long: 16, smoke: 70 } })),
  { name: 'tail', kind: 'raytail', at: world([0, 0.3, 9.6]), normal: [0, 0, 1], rides: 'tail1', wound: { at: world([0, 0.3, 9.6]), out: [0, 0.5, 0.86], r: 8, long: 16, smoke: 70 } },
];
/** Its lamps, each on a dial of its own: the mouth of each gun from the root out, the inner edge of each horn, each wing tip, its eye, and its joints, which stand open after its great move. */
const LAMPS = [
  ...SIDES.flatMap((s) => PORTS.map(({ at }, i) => ({ name: `port ${sideName(s)} ${i + 1}`, kind: 'port', at: world(onSide(s, at)), normal: [0, 0, -1], wound: null }))),
  ...SIDES.flatMap((s) => [
    { name: `edge ${sideName(s)}`, kind: 'edge', at: world(onSide(s, [2.5, 0.05, -13.6])), normal: [-s, 0, 0], wound: null },
    { name: `burner ${sideName(s)}`, kind: 'burner', at: world(onSide(s, WINGTIP)), normal: [0, 0, 1], wound: null },
  ]),
  { name: 'eye', kind: 'eye', at: world(EYE), normal: [0, 0, 1], wound: null },
  { name: 'joints', kind: 'joints', at: [0, 20, 0], normal: [0, 1, 0], wound: null },
];
const FITTINGS = [...PARTS, ...LAMPS];
/** Where its hull opens as it is worn down: few, and at the seams of its plates. */
const SCARS = [
  { name: 'back', wound: { at: world([1.5, 1.9, 2.4]), out: [0.4, 0.9, 0], r: 8, long: 14, smoke: 0 } },
  { name: 'shoulder', wound: { at: world([-2.6, 1.6, -3.6]), out: [-0.5, 0.85, 0], r: 8, long: 14, smoke: 50 } },
  { name: 'haunch', wound: { at: world([-2.2, 1.3, 6.2]), out: [-0.4, 0.9, 0.2], r: 9, long: 16, smoke: 60 } },
];

// ---------- its drawing, in the kit's ----------

const FOLD = [[0, 1], [0.3, 0.92], [0.7, 0.5], [1, 0], [0.82, -0.5], [0.42, -1], [0, -1]];
const smooth = (n) => ({ sink: 0.1, cut: 0.02, nu: n, nv: 4 });

function drawBody(k, rig) {
  const h = k.hull([[-9.4, 1.3, 0.45, 0.45], [-7.4, 2.9, 1.05, 0.95], [-4.6, 4.2, 1.7, 1.3], [-0.5, 4.7, 2.1, 1.5], [4, 4.0, 1.9, 1.35], [7, 2.8, 1.4, 1.05], [9.4, 1.6, 0.85, 0.7]], { section: FOLD, smooth: true, steps: 4, paint: 'dark' }), on = h.at;
  for (const m of [1, -1]) {
    // Its back: a long plate over the root of the horn, a cheek beside it, a haunch over the engines. Its belly in two.
    lay(k, on, [[-8.8, 0.14 * m], [-1.4, 0.4 * m], [-2.3, 1.95 * m], [-7.9, 1.8 * m]], { ...smooth(7), rise: 0.3 });
    lay(k, on, [[-7.6, 1.98 * m], [-2.1, 2.1 * m], [-1.1, 3.15 * m], [-6.9, 3.05 * m]], { ...smooth(6), rise: 0.2, paint: 'patch' });
    lay(k, on, [[-1.1, 0.42 * m], [6.6, 0.5 * m], [5.3, 2.0 * m], [-1.9, 2.05 * m]], { ...smooth(7), rise: 0.34 });
    lay(k, on, [[-8.6, 3.9 * m], [0.4, 4.0 * m], [-0.6, 5.6 * m], [-7.8, 5.5 * m]], { ...smooth(7), rise: 0.16 });
    lay(k, on, [[0.8, 4.0 * m], [7.8, 4.0 * m], [7.0, 5.5 * m], [0.1, 5.6 * m]], { ...smooth(6), rise: 0.16 });
    for (const [z, st, l] of [[-5.2, 1.05, 1.8], [-3.1, 1.15, 1.3], [1.0, 1.15, 2.0], [3.6, 1.2, 1.5]]) grille(k, on, z, st * m, l, 0.35, 0.4);
    // A blade along each haunch.
    k.fin([[0, -1.6], [1.6, 0.8], [1.9, 2.3], [0, 2.5]], 0.22, [1.9 * m, 1.25, 4.6], 0.5 * m, { paint: 'accent', both: false });
  }
  // The mouth of it, between the horns: an intake, its vanes, and the fire behind them.
  k.box([2.9, 1.05, 1.5], [0, 0.02, -8.9], { paint: 'dark' });
  k.box([2.35, 0.62, 0.2], [0, 0.02, -9.66], { paint: 'fire' });
  for (let i = -2; i <= 2; i++) k.box([0.16, 0.8, 0.5], [i * 0.5, 0.02, -9.7], { paint: 'metal', both: false });
  // The plum keel over its back, the watch slit at the front of it; a plum line under its belly.
  k.hull([[-7.2, 0.12, 0.05, 0.3, 0, 1.2], [-4.6, 0.56, 0.5, 0.5, 0, 1.95], [-0.5, 0.74, 0.8, 0.6, 0, 2.4], [4.5, 0.5, 0.6, 0.6, 0, 2.15], [9.4, 0.16, 0.12, 0.4, 0, 1.0]], { section: 'fold', smooth: true, steps: 4, paint: 'accent' });
  k.box([0.98, 0.16, 0.7], [0, 2.2, -4.55], { paint: 'glass', nose: [0.7, 1] });
  for (const z of [-2.6, -1.2, 0.2, 1.6]) k.box([1.5, 0.26, 0.34], [0, 2.66 - Math.abs(z) * 0.03, z], { paint: 'dark' });
  k.hull([[-7.6, 0.1, 0.3, 0.02, 0, -0.95], [-4, 0.5, 0.4, 0.2, 0, -1.35], [2, 0.55, 0.4, 0.22, 0, -1.42], [8, 0.1, 0.3, 0.02, 0, -0.95]], { section: 'fold', smooth: true, steps: 4, paint: 'accent' });
  // Engines: two great bells under the root of the tail and two small outside them.
  for (const m of [1, -1]) {
    k.hull([[3.8, 0.9, 0.5, 0.7, 2.1 * m, -0.35], [6.2, 1.25, 0.95, 0.95, 2.25 * m, -0.3], [8.6, 1.15, 0.95, 0.95, 2.25 * m, -0.25]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.bell([2.25 * m, -0.25, 9.7], 0.95, 0.85, { both: false, seg: 16, still: true });
    k.rod([3.65 * m, 0, 5], [3.65 * m, 0, 7.4], 0.5, { seg: 10, paint: 'dark' });
    k.bell([3.65 * m, 0.0, 7.9], 0.45, 0.45, { both: false, seg: 12, still: true });
  }
  k.rod([-1.1, 0.3, 9.3], [1.1, 0.3, 9.3], 0.62, { seg: 12, paint: 'dark', both: false });
}

/** What shows where a piece has come off: its torn end, dark, with a few broken ribs. `at` its middle, `r` how wide and tall, `way` out of it. */
function stump(k, rig, name, [x, y, z], [w, h], way) {
  rig.act(name, { when: 'gone' }, () => {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.3, p = way[2] ? [x + Math.cos(a) * w, y + Math.sin(a) * h, z] : [x, y + Math.sin(a) * h, z + Math.cos(a) * w], l = 0.5 + 0.45 * (i % 3);
      k.rod(p.map((v, n) => v - way[n] * 0.8), p.map((v, n) => v + way[n] * l), 0.16, { r1: 0.05, seg: 5, paint: i % 2 ? 'dark' : 'metal', both: false });
    }
  });
}

// ---- its horns: [z, half width, up, down, x, y], the right one ----
const HORN = [[-5.0, 1.0, 0.75, 0.7, 2.5, 0.05], [-6.4, 1.18, 0.85, 0.75, 2.72, 0.06], [-8.4, 1.1, 0.78, 0.66, 3.05, 0.08], [-10.0, 0.98, 0.68, 0.58, 3.25, 0.1], [-11.4, 0.88, 0.6, 0.5, 3.34, 0.12], [-13.4, 0.72, 0.48, 0.4, 3.28, 0.12], [-15.6, 0.5, 0.34, 0.28, 3.0, 0.1], [-17.4, 0.28, 0.2, 0.17, 2.62, 0.06], [-18.8, 0.04, 0.04, 0.04, 2.22, 0.02]];
const alongHorn = (a, b) => HORN.filter(([z]) => z <= a && z >= b).toReversed();
/** Armour round a horn from `a` back to `b`: one plate over its top and outer side, one under; its inner side is plum. */
const cased = (k, at, a, b, up = 0) => {
  lay(k, at, [[a, -2.5], [b, -2.5], [b, 4.0], [a, 4.0]], { sink: 0.1, cut: 0.02, nu: 9, nv: 7, rise: 0.08 + up });
  lay(k, at, [[a, 4.25], [b, 4.25], [b, 6.95], [a, 6.95]], { sink: 0.1, cut: 0.02, nu: 9, nv: 3, rise: 0.06 + up });
  lay(k, at, [[a, -2.7], [b, -2.7], [b, -4.9], [a, -4.9]], { sink: 0.1, cut: 0.02, nu: 9, nv: 2, rise: 0.04 + up, paint: 'accent', edge: 'accent' });
};
/** A horn, its two lengths, its long gun let into the inner side of the outer one, and the edge there that lights. */
function horn(k, rig, side) {
  /** Its lamps on joint `on`, each a stud in its inner side: as it shuts, each joins the other horn's across the gap. */
  const lamps = (on) => rig.act(`edge ${side}`, { when: 'always' }, () => { for (const { on: rides, at: [x, y, z] } of STUDS) if (rides === on) k.box([0.16, 0.2, 0.5], [x, y, z], { paint: 'lamp', both: false }); });
  const upper = () => {
    const { at } = k.hull([[-11.1, 0.9, 0.61, 0.51, 3.33, 0.12], ...alongHorn(-5, -10.2)], FULL);
    cased(k, at, -11.05, -6.6, 0.09); // (laps over the next one)
    lamps('horn');
    k.move(HORN_AT[1], poseOf(`fore ${side}`), fore, { name: `fore ${side}` });
  };
  const fore = () => {
    const { at } = k.hull([...alongHorn(-11.3, -22), [-10.6, 0.72, 0.5, 0.42, 3.29, 0.11], [-9.8, 0.4, 0.34, 0.3, 3.23, 0.1]], FULL);
    cased(k, at, -18.3, -10.85);
    beam(k, [[2.5, 0.08, -11.8], [2.52, 0.08, -13.6], [2.56, 0.07, -15.4], [2.42, 0.04, -16.6]], [[0.4, 0.4], [0.36, 0.36], [0.26, 0.26], [0.22, 0.22]], { n: 8, paint: 'metal' });
    k.rod([2.52, 0.05, -16.0], [2.41, 0.04, -16.8], 0.24, { r1: 0.26, seg: 10, paint: 'dark' });
    rig.act(`edge ${side}`, { when: 'always' }, () => k.rod([2.413, 0.04, -16.78], [2.4, 0.04, -16.88], 0.17, { seg: 10, paint: 'lamp' }));
    lamps('fore');
  };
  k.move(HORN_AT[0], poseOf(`horn ${side}`), upper, { name: `horn ${side}` });
}

// ---- its wings ----
const UP = [[0, 0.06], [0.1, 0.55], [0.26, 0.9], [0.5, 1], [0.78, 0.82], [1, 0.42]], LOW = [[0, -0.06], [0.1, -0.42], [0.26, -0.7], [0.5, -0.75], [0.78, -0.55], [1, -0.2]];
const area = (a, b, c0, c1) => [[a, c0], [b, c0], [b, c1], [a, c1]];
/** A feather from under the armour's rear edge at `x`, `w` half wide, tilted so that it laps the next one out. */
function feather(k, x, w, up, paint) {
  const [, y, lead, trail, thick, reach] = wingAt(x), z0 = lerp(lead, trail, 0.8), long = reach - z0, out = 0.055 * x * 0.1, y0 = up(x, 0.88, -0.1)[1], drop = y - 0.02 - y0, t = 0.05 + 0.04 * clamp01(thick);
  const at = (u) => [x + out * u * long, y0 + drop * clamp01(u * 1.3), z0 + long * u], row = (u, wide, high = 1) => { const [px, py, pz] = at(u); return [pz, w * wide, t * high, t * high, px, py]; };
  const lean = 0.09, [c, s] = [Math.cos(lean), Math.sin(lean)];
  k.turned(([px, py, pz]) => { const [mx, my] = at((pz - z0) / long); return [mx + (px - mx) * c - (py - my) * s, my + (px - mx) * s + (py - my) * c, pz]; }, () => k.hull([row(0, 0.8), row(0.45, 1.12), row(0.76, 1.02), row(0.92, 0.62, 0.8), row(1, 0.1, 0.4)], { section: LENS, smooth: true, steps: 2, both: false, paint, ends: ['dark', paint] }));
}
/** Panel `n` of a wing: its armour, its feathers, its guns, whose mouths light one by one, and the joint to the next. */
function panel(k, rig, side, n, keys, plates, feathers) {
  const face = foil(k, keys, UP, LOW, 'dark'), up = face(1), low = face(-1), [a, b] = [keys[0][0], keys.at(-1)[0]];
  for (const [corners, o] of plates) lay(k, up, corners, { nu: 6, nv: 4, rise: 0.16, sink: 0.06, cut: 0.02, ...o });
  lay(k, low, area(a + 0.3, b - 0.15, 0.05, 0.93), { nu: 6, nv: 4, rise: 0.12, sink: 0.05, cut: 0.02, ...(n < 2 && { paint: 'patch' }) });
  for (let i = 0; i < feathers; i++) feather(k, lerp(a + 0.1, b - 0.3, (i + 0.5) / feathers), ((b - a - 0.4) / feathers) * (n < 2 ? 0.64 : 0.68 - 0.05 * i), up, i % 2 ? 'mark' : 'accent');
  if (n < 2) for (const f of [0.3, 0.66]) grille(k, (z, s, off) => up(s, z, off), 0.62, a + (b - a) * f, 0.1, 0.21, 1.1);
  // Its guns: a barrel in a hood at the front edge, its mouth lit.
  GUNS.forEach(([on, x], i) => {
    if (on !== ['in', 'mid', 'tip'][n]) return;
    const [, y, lead, , thick] = wingAt(x), s = 0.75 + 0.25 * Math.min(1, (15 - x) / 10);
    k.box([1.0 * s, Math.min(0.85, thick * 0.85) * s, 1.7], [x, y, lead + 0.55], { paint: 'body', nose: [0.72, 0.7], both: false });
    k.rod([x, y, lead + 0.2], [x, y, lead - 1.15], 0.2 * s, { seg: 10, paint: 'metal' });
    k.rod([x, y, lead - 1.0], [x, y, lead - 1.42], 0.27 * s, { seg: 10, paint: 'dark' });
    rig.act(`port ${side} ${i + 1}`, { when: 'always' }, () => {
      k.rod([x, y, lead - 1.4], [x, y, lead - 1.46], 0.19 * s, { seg: 10, paint: 'lamp' });
      k.box([0.22 * s, 0.1, 1.0], [x, y + Math.min(0.85, thick * 0.85) * s * 0.52, lead + 0.35], { paint: 'lamp', both: false }); // a slot down its hood, to be seen from behind
    });
  });
  if (n === 2) {
    k.hull([[7.7, 0.1, 0.06, 0.06, 20.5, 0.17], [8.6, 0.42, 0.09, 0.09, 20.75, 0.16], [10.4, 0.3, 0.07, 0.07, 21.35, 0.12], [13, 0.03, 0.03, 0.03, 22.3, 0.04]], { section: LENS, smooth: true, steps: 3, both: false, paint: 'accent' });
    rig.act(`burner ${side}`, { when: 'always' }, () => k.rod([21.1, 0.24, 9.6], [21.9, 0.13, 11.9], 0.09, { seg: 6, paint: 'lamp' }));
    return;
  }
  const [x, y, lead, trail, thick] = keys.at(-1);
  k.rod([x, y, lead + 0.5], [x, y, trail - 0.3], thick * 0.4, { r1: thick * 0.32, seg: 12, paint: 'dark' });
  for (const c of [0.2, 0.52, 0.84]) { const z = lerp(lead, trail, c); k.rod([x, y + 0.02, z - 0.55], [x, y + 0.02, z + 0.55], thick * 0.54, { seg: 14, paint: 'accent' }); }
  rig.act('joints', { when: 'always' }, () => { for (const c of [0.36, 0.68]) { const z = lerp(lead, trail, c); k.rod([x, y, z - 0.45], [x, y, z + 0.45], thick * 0.47, { seg: 12, paint: 'lamp' }); } });
}
/** A whole wing, as the right one is. */
function wing(k, rig, side) {
  const inner = () => {
    panel(k, rig, side, 0, SPAN.slice(0, 3), [[area(4.0, 9.75, 0.03, 0.4), { rise: 0.26 }], [area(4.6, 9.75, 0.43, 0.97), { rise: 0.18, paint: 'patch' }]], 6);
    stump(k, rig, `wing ${side}`, [10, 0.35, 0.2], [2.4, 0.5], [1, 0, 0]);
    k.move(WING_AT[1], poseOf(`mid ${side}`), mid, { name: `mid ${side}` });
  };
  const mid = () => {
    panel(k, rig, side, 1, SPAN.slice(2, 5), [[area(10.35, 14.95, 0.03, 0.4), { rise: 0.18 }], [area(10.35, 14.95, 0.43, 0.97), { rise: 0.13, paint: 'patch' }]], 5);
    k.move(WING_AT[2], poseOf(`tip ${side}`), tip, { name: `tip ${side}` });
  };
  const tip = () => panel(k, rig, side, 2, SPAN.slice(4), [[area(15.55, 18.2, 0.03, 0.96), { rise: 0.12, sink: 0.03 }], [area(18.35, 20.3, 0.05, 0.9), { rise: 0.08, sink: 0.02, paint: 'accent' }]], 5);
  k.move(WING_AT[0], poseOf(`in ${side}`), inner, { name: `in ${side}` });
}

// ---- its tail: three lengths, and a head with a lit eye between three fins ----
/** A length of it from its own hinge: a dark core under four plates. */
function boom(k, long, [w0, h0], [w1, h1]) {
  const { at } = k.hull([[-0.2, w0 * 0.8, h0 * 0.8, h0 * 0.8], [0.9, w0, h0, h0], [long, w1, h1, h1]], { ...FULL, steps: 3 });
  for (const m of SIDES) {
    lay(k, at, [[0.7, 0.05 * m], [long - 0.5, 0.05 * m], [long - 0.5, 3.8 * m], [0.7, 3.8 * m]], { rise: 0.1, sink: 0.06, nu: 4, nv: 4, cut: 0.02 });
    lay(k, at, [[0.7, 4.3 * m], [long - 0.5, 4.3 * m], [long - 0.5, 6.95 * m], [0.7, 6.95 * m]], { rise: 0.06, sink: 0.06, nu: 4, nv: 3, cut: 0.02 });
  }
}
function head(k, rig) {
  k.hull([[-0.3, 0.42, 0.36, 0.36], [0.8, 0.74, 0.7, 0.62], [3.4, 0.7, 0.68, 0.6], [4.6, 0.5, 0.5, 0.46]], { section: LENS, smooth: true, steps: 4, paint: 'body', ends: ['dark', 'soot'] });
  k.rod([0, 0, 4.4], [0, 0, 5.0], 0.56, { r1: 0.62, seg: 16, paint: 'metal' });
  rig.act('eye', { when: 'always' }, () => k.rod([0, 0, 4.98], [0, 0, 5.08], 0.5, { seg: 16, paint: 'lamp' }));
  for (const z of [1.5, 2.3, 3.1]) k.rod([0, 0, z - 0.12], [0, 0, z + 0.12], 0.8, { seg: 16, paint: 'dark' });
}
/** One of the three fins round the eye, `a` round from the top: it stands out as they spread. */
function fin(k, a) {
  const c = Math.cos(a), n = Math.sin(a);
  k.turned(([x, y, z]) => [x * c + y * n, y * c - x * n, z], () => k.move([0, 0.5, 0.9], (q) => ({ turn: [-0.42 * q.spread * c, 0.42 * q.spread * n, 0] }), () => k.fin([[0, -0.4], [0.5, 0.4], [2.0, 3.0], [2.5, 5.4], [1.5, 5.3], [0.7, 4.4], [0, 3.8]], 0.17, [0, 0.5, 0.9], 0, { paint: 'accent', both: false })));
}
function tail(k, rig) {
  const from = (at, draw) => () => k.turned(([x, y, z]) => [x + at[0], y + at[1], z + at[2]], draw), on = (name, draw) => k.move(JOINTS[name].at, poseOf(name), draw, { name });
  const [a, b, c, d] = ['tail1', 'tail2', 'tail3', 'head'].map((n) => JOINTS[n].at);
  stump(k, rig, 'tail', [0, 0.3, 9.3], [0.8, 0.6], [0, 0, 1]);
  on('tail1', () => {
    from(a, () => boom(k, TAIL[0], [1.15, 0.8], [0.9, 0.62]))();
    on('tail2', () => {
      from(b, () => boom(k, TAIL[1], [0.86, 0.58], [0.66, 0.46]))();
      on('tail3', () => {
        from(c, () => boom(k, TAIL[2], [0.62, 0.44], [0.46, 0.36]))();
        on('head', from(d, () => { head(k, rig); for (const r of [0, 1.95, -1.95]) fin(k, r); }));
      });
    });
  });
}

const _q = new Quaternion(), _e = new Euler(0, 0, 0, 'YXZ');
/** How joint `name` stands, as the kit asks for it: one turn, an axis as long as its angle. */
function poseOf(name) {
  const { turn } = JOINTS[name];
  return (state) => {
    const [x, y, z] = turn(state);
    _q.setFromEuler(_e.set(x, y, z));
    const sin = Math.hypot(_q.x, _q.y, _q.z), k = sin > 1e-9 ? (2 * Math.atan2(sin, _q.w)) / sin : 0;
    return { turn: [_q.x * k, _q.y * k, _q.z * k] };
  };
}

function* draw(k, rig) {
  drawBody(k, rig);
  yield;
  tail(k, rig);
  for (const s of SIDES) {
    const side = sideName(s), own = () => { stump(k, rig, `horn ${side}`, [2.65, 0.05, -5.6], [0.8, 0.6], [0, 0, -1]); horn(k, rig, side); wing(k, rig, side); };
    yield;
    if (s > 0) own(); else k.mirrored(own);
  }
}

// ---------- what the sim flies ----------

/** Its hull and the root of each wing as boxes: middle, and half as wide, tall and long. Its horns, outer wings and tail are parts. */
const BODY = [
  [0, 0.1, -6, 3.8, 1.6, 3.4], [0, 0.4, 0, 4.7, 2.2, 3.4], [0, 0.2, 6.2, 3.6, 1.8, 3.4],
  ...SIDES.flatMap((s) => [[s * 6.2, 0.2, -0.4, 1.9, 1.1, 4.4], [s * 8.8, 0.3, 0.6, 1.4, 0.9, 3.8], [s * 7.2, 0.3, 5.6, 2.8, 0.5, 2.2]]),
].map(world);
/** What a shot meets of each part, about the point its joint puts first of these: [middle, half], in the drawing's places (the right one's), and that point. */
export const HIT = Object.freeze({
  rayhorn: { middle: [3, 0.1, -12.2], boxes: [[[2.95, 0.1, -8.4], [1.35, 1, 2.7]], [[3.1, 0.1, -13], [1.1, 0.8, 2.4]], [[2.75, 0.05, -17], [0.8, 0.6, 1.9]]] },
  raywing: { middle: [14.6, 0.35, 2.6], boxes: [[[12.6, 0.35, 0.9], [2.6, 0.8, 4.2]], [[12.6, 0.35, 6.2], [2.4, 0.5, 1.6]], [[16.6, 0.3, 4.6], [1.8, 0.6, 3.4]], [[20.2, 0.15, 9.2], [1.9, 0.5, 2.6]]] },
  raytail: { middle: [0, 0.3, 19.4], boxes: [[[0, 0.3, 14.6], [1.2, 1, 5.2]], [[0, 0.3, 22.4], [0.9, 0.8, 3]], [[0, 0.3, 27.6], [1.7, 1.7, 2.6]]] },
});
const REACHES = 125; // the ball that holds that hull

/** Which of the pieces it breaks into the point [x, y, z] of it goes to: its hull, a wing with its horn, its tail. */
const pieceOf = ([x, , z]) => (z > 96 && Math.abs(x) < 40 ? 3 : x > 36 ? 1 : x < -36 ? 2 : 0);
const BREAKS = [
  { center: [0, 0, 0], out: [0, 0.3, -0.6], spheres: [[0, 0, -60, 34], [0, 0, 0, 42], [0, 0, 60, 34]] },
  ...SIDES.map((s) => ({ center: [120 * s, 4, 25], from: s > 0 ? 0 : 0.4, out: [1.5 * s, 0.25, 0.2], spheres: [[72 * s, 3, 10, 26], [118 * s, 3, 20, 22], [160 * s, 3, 45, 16]] })),
  { center: [0, 3, 196], from: 0.7, out: [0.2, 0.3, 1.4], spheres: [[0, 3, 130, 14], [0, 3, 190, 12], [0, 3, 260, 16]] },
];
const FALLS = {
  runs: [[0.5, [104, 4, 10], 10], [1.1, [-60, 4, -20], 9], [1.7, [0, 6, 90], 10], [2.3, [30, 10, -30], 11], [2.8, [-20, 12, 40], 12]],
  at: [[0, 0, 0], [80, 3, 10], [-80, 3, 10], [0, 3, 110]], large: 16,
};

/** What it is planned from, for shipplan.js to finish: its mounts in its first fittings' order. */
export const devilfishPlan = () => ({
  design: 'devilfish', reach: REACHES, warship: 1, boxes: BODY, breaks: BREAKS, falls: FALLS,
  mounts: PARTS.map(({ kind, name }) => ({ kind, variant: name.endsWith('left') ? `${kind}left` : 'warship', joint: name, pos: [0, 0, 0], normal: [0, 1, 0] })),
  parts: BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
  guns: [], engines: [[-22.5, -2.5, 97, 9.5], [22.5, -2.5, 97, 9.5]],
});
/** A part of it as the sim has it: `kind`, on side `s`. */
export const rayPart = (kind, s = 1) => () => {
  const { middle, boxes } = HIT[kind], solid = boxes.map(([c, h]) => [...world(onSide(s, c.map((v, i) => v - middle[i]))), ...world(h)]);
  return { design: kind, reach: 60, boxes: solid, parts: solid.map(([x, y, z, w, h, l]) => part('case', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])), guns: [], engines: [] };
};

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Its design, as the others' (stormfort.js): `flies`, for its wounds to show on what moves too, `splays`, for it swings wide as it dies. */
export const DEVILFISH = freeze({
  id: 'devilfish', name: 'Devilfish', unit: UNIT, length: 500, fittings: FITTINGS, scars: SCARS, pieces: BREAKS.length, pieceOf, draw, flies: true, splays: true, rest: { ...REST },
  travel: { horns: [0, 1], bend: [-1, 1], lift: [-0.8, 1], cock: [0, 1], spread: [0, 1], cup: [0, 1] }, // for the drawing check (scripts/studio/check.js)
  stateOf: ({ horns, bend, lift, cock, spread, cup }) => ({ ...REST, open: horns, bend, lift, cock, spread, cup }),
  look: { // the Bloom's: bone plates, plum on its wings' rear halves, its feathers and its fins, and green light
    paints: { body: 0xa89c82, accent: 0x86305f, patch: 0x5e4056, mark: 0x562442, dark: 0x3a2238, metal: 0x8c7f66, glass: 0x0a1118, soot: 0x0c0a0a, fire: 0x9cf040, lamp: 0xb6f258, flesh: 0x7a3158, vein: 0xb6f258, heat: 0xb6f258 },
    fill: 0.8, window: 0.5, lamp: 2.2, lines: 0.3, grain: 2, edges: 1, worn: 0.8, flame: { color: 0x8fe060, long: 70, radius: 16, burn: 0.5 },
  },
});
