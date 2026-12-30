// The Bloom's army drawn again, otherworldly, in three directions; the same three roles in each: the runner, the bulwark, the sky guard. -z ahead, y up from the ground.
// `open` (0 to 1): how far a runner's arms are open; `lift`: how far a gun is swung up; `lids`, `full`: a bulwark's flares (movers.js).
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, TAU, mix, stuff } from './shellwork.js';
import { ACID, AMBER, HEART, add, both, cyl } from './beast.js';
import { ARMOUR, BAND, HULL, box, orb, rod, rolled, shell, standing, tube } from './shells.js';
import { flareParts } from './movers.js';
import { BLOCK, KEEL, NAVY, SLAB, bow, deep, heart, piece, relicRing, set, sizes, strung } from './pieces.js';
import { frame, rig } from './rig.js';
import { Vector3 } from 'three';

const look = (size, more) => ({ size, inner: AMBER, second: 0xffc070, ...more }), HIGH = 1.32;
/** Its flare pods at `places` ([[place, turn], ...]), as the bulwark of the first army has them. */
const flares = (places, { lids = 0, full = 1 }, own = frame()) => places.flatMap(([p, turn, k = 1]) => { const m = own.clone().multiply(frame(p, turn)); return [['cup', m], ['lid', m.clone().multiply(frame([1.55 * k, 0.5, 0], [0, k > 0 ? 0 : Math.PI, 0])).multiply(frame([0, 0, 0], [0, 0, -2.75 * lids]))], ...(full > 0.04 ? [['seeds', m.clone().multiply(frame([0, 0.25 - 1.1 * (1 - full), 0])).scale(new Vector3(full, full, full))]] : [])]; });
const under = (dark, light = BONE) => (j) => (j >= 5 ? dark : light); // of a keeled piece: its flat side, and the rest

// ---------- A. The rollers: great unlike shells that turn round a lit core; nothing walks, they roll ----------
const flat = (a, b = a) => (v) => mix(a, b, v), swell = (r, end) => (v) => r * (1 - end * (2 * v - 1) ** 2);
/** The drum it rolls on, at `z`: iron with the light in it, three shells unlike each other round it, a dark drive in either end. */
function drum(s, r, w, z, turn = 0) {
  cyl(s, [-w + 0.3, r, z], [w - 0.3, r, z], r - 1.15, r - 1.15, { n: 24, paint: IRON }); for (let i = -2; i <= 2; i++) rod(s, [i * w * 0.36 - 0.22, r, z], [i * w * 0.36 + 0.22, r, z], r - 0.98, 0.5);
  shell(s, rolled([0, r, z], [turn, turn + 142], flat(r - 0.05), flat(w), { skew: 5, crown: 0.4 }), { k: 0.4, nu: 8, nv: 12, band: [0.8, 1], skins: [[0.06, 0.46, 0.1, 0.72], [0.54, 0.94, 0.1, 0.72]], veins: [[0.5, 0.05, 0.76]], ribs: 0 });
  shell(s, rolled([0, r, z], [turn + 152, turn + 248], flat(r - 0.05), flat(w * 0.94), { skew: 5, crown: 0.4 }), { k: 0.4, nu: 8, nv: 9, skins: [[0.08, 0.92, 0.16, 0.84]], ribs: 0 });
  shell(s, rolled([0, r, z], [turn + 258, turn + 350], flat(r - 0.05), flat(w * 0.98), { skew: 5, crown: 0.4 }), { k: 0.4, nu: 8, nv: 9, band: [0, 0.3], skins: [[0.08, 0.6, 0.38, 0.9]], veins: [[0.7, 0.34, 0.95]], ribs: 0 });
  both((k) => { cyl(s, [k * (w - 0.4), r, z], [k * (w + 0.25), r, z], r * 0.62, r * 0.55, { n: 20, paint: STEEL }); deep(s, [k * (w + 0.3), r, z], [-k, 0, 0], r * 0.42, 1.6); });
}
const RUN = 6.3, PLATES = [[-16, 122, 3.0, 0], [134, 236, 2.6, 0.2], [250, 336, 2.8, -0.25]];
const rollerRunner = {
  hub(s) { // still while its shells go round: the core, and a dark bore through it
    orb(s, [0, 0, 0], [1.7, 2.3, 2.3]); both((k) => { cyl(s, [k * 1.3, 0, 0], [k * 2.5, 0, 0], 2.0, 1.75, { n: 22, paint: IRON }); cyl(s, [k * 1.7, 0, 0], [k * 2.0, 0, 0], 2.25, 2.25, { n: 22, paint: STEEL }); deep(s, [k * 2.55, 0, 0], [-k, 0, 0], 1.2, 1.4); });
    cyl(s, [2.55, 0, 0], [3.0, 0, 0], 1.75, 1.6, { n: 9, paint: ARMOUR }); // a track's drive wheel, at one end only
  },
  ...Object.fromEntries(PLATES.map(([a0, a1, w, x], i) => [`plate ${i}`, (s) => { // each winds outward to a thick lip, and that is what bites
    const P = rolled([x, 0, 0], [a0, a1], (v) => 4.7 + 1.5 * (1 - v) ** 1.5, (v) => w * (1 - 0.3 * (1 - v) ** 3), { skew: -7, crown: 0.35 });
    shell(s, P, { k: 0.5, nu: 6, nv: i ? 9 : 14, band: i === 1 ? [0.42, 0.6] : [0.86, 1], skins: i === 0 ? [[0.08, 0.92, 0.06, 0.36], [0.08, 0.46, 0.42, 0.82], [0.54, 0.92, 0.42, 0.82]] : i === 1 ? [[0.1, 0.9, 0.06, 0.38], [0.1, 0.9, 0.64, 0.94]] : [[0.1, 0.56, 0.08, 0.8]], veins: i === 1 ? [] : [[i ? 0.66 : 0.5, 0.42, 0.84]], ribs: i ? 3 : 5 });
    for (const e of [0.16, 0.5, 0.84]) piece(s, (t) => add(P(e, 0.05 - 0.13 * t, -0.35), [0, 0, 0]), sizes([[0.62, 0.5], [0.5, 0.42], [0.16, 0.14]]), [0, 1], { side: [1, 0, 0], section: BLOCK, rows: 3, paint: IRON, rim: STEEL, lit: [false, false] }); // its teeth, of dark metal
  }])),
  spokes(s) { for (const [a0, a1, , x] of PLATES) for (const f of [0.3, 0.75]) { const a = mix(a0, a1, f) * (Math.PI / 180); both((k) => rod(s, [k * 1.5, Math.sin(a) * 1.6, -Math.cos(a) * 1.6], [x + k * 1.9, Math.sin(a) * 4.4, -Math.cos(a) * 4.4], 0.26)); } }, // the light that holds them
};
/** `spin`: how far round its shells have gone; `open`: each laid open about its own trailing end. */
const rollerPose = ({ spin = 0.25, open = 0, at = [0, 0, 0], turn = [0, 0, 0], tilt = 0.1 }) => { const own = frame(at, turn).multiply(frame([0, RUN, 0], [0, 0, tilt])), round = own.clone().multiply(frame([0, 0, 0], [spin, 0, 0])); return [['hub', own], ['spokes', round], ...PLATES.map(([, a1], i) => { const a = (a1 * Math.PI) / 180, root = [0, Math.sin(a) * 4.7, -Math.cos(a) * 4.7]; return [`plate ${i}`, round.clone().multiply(frame(root, [open * [0.8, 0.6, 0.55][i], 0, 0])).multiply(frame(root.map((v) => -v)))]; })]; };
const HOOD = [0, 4.0, 3.0];
const rollerWall = {
  body(s) {
    drum(s, 3.1, 6.0, 4.2, 40);
    const face = [0, 4.6], lean = (r, b) => (v) => r - b * v ** 2.2 - 0.9 * (1 - v) ** 3;
    shell(s, standing(face, [64, 7], (u) => [0.7 + 0.5 * u, mix(9.2, 15.4, u ** 0.7)], lean(14.6, 2.6), { skew: 6 }), { k: 0.75, nu: 9, nv: 12, band: [0.3, 0.4], skins: [[0.05, 0.42, 0.05, 0.27], [0.5, 0.95, 0.05, 0.27], [0.08, 0.92, 0.44, 0.93]], veins: [[0.97, 0.04, 0.96], [0.46, 0.04, 0.28]], ribs: 6 });
    shell(s, standing(face, [2, -50], (u) => [0.9, mix(13.0, 10.6, u)], lean(13.6, 2.2), { skew: 6 }), { k: 0.75, nu: 9, nv: 12, band: [0.72, 0.8], skins: [[0.06, 0.94, 0.07, 0.5], [0.06, 0.6, 0.55, 0.7], [0.1, 0.9, 0.84, 0.96]], veins: [[0.03, 0.04, 0.96], [0.7, 0.54, 0.7]], ribs: 6 });
    shell(s, standing(face, [-44, -72], (u) => [1.6, mix(9.4, 7.4, u)], lean(15.0, 1.8), { skew: 6 }), { k: 0.7, nu: 5, nv: 9, skins: [[0.12, 0.88, 0.1, 0.62]], band: [0.66, 0.8], ribs: 4 });
    // the hood behind it, from the wall over the core to the drum: its flares are let into it
    shell(s, rolled(HOOD, [64, 164], swell(6.9, 0.06), flat(4.4, 3.8), { crown: 1.0 }), { k: 0.6, nu: 8, nv: 12, band: [0.9, 1], veins: [[0.04, 0.04, 0.9], [0.96, 0.04, 0.9]], ribs: 6 });
    orb(s, [0, 7.0, 0.6], [2.0, 2.2, 2.0]); rod(s, [0, 9.0, 0.6], [0, 9.8, 0.8], 1.1); cyl(s, [0, 9.4, 1.0], [0, 10.4, 1.4], 1.5, 1.9, { n: 20, paint: IRON });
    both((k) => { shell(s, rolled([k * 5.9, 3.1, 4.2], k > 0 ? [40, 162] : [28, 134], (v) => 4.0 + 0.7 * Math.sin(Math.PI * v), flat(1.1), { crown: 0.2 }), { k: 0.5, nu: 4, nv: 11, band: k > 0 ? [0.4, 0.55] : null, skins: k > 0 ? [[0.12, 0.88, 0.06, 0.36], [0.12, 0.88, 0.6, 0.94]] : [[0.12, 0.88, 0.1, 0.9]], ribs: 3 }); // what it turns in, either side
      rod(s, [k * 3.4, 9.2, 0.4], [k * 4.6, 9.6, -7.6], 0.5); rod(s, [k * 5.6, 4.4, 0.8], [k * 5.2, 4.0, -7.8], 0.5); });
    box(s, [-5.4, 7.0, -1.6], [1.0, 0.9, 3.0], HULL, { cut: 0.4 }); for (const z of [-3.4, -1.0]) box(s, [-5.4, 7.0, z], [1.15, 1.05, 0.3], BAND, { cut: 0.1 }); // a tank's gun mantlet, let into the light between
  },
  ...flareParts,
};
const FLARES_A = [72, 100, 129].flatMap((a) => [1, -1].map((k) => { const g = (a * Math.PI) / 180, r = 6.75; return [[k * 2.1, HOOD[1] + Math.sin(g) * r, HOOD[2] - Math.cos(g) * r], [g - Math.PI / 2, 0, -0.14 * k], k]; }));
const rollerGuard = {
  body(s) { // a drum, and two unlike half rings that stand either side of the gun and carry its axle
    drum(s, 2.7, 4.3, 0.6, 60);
    shell(s, rolled([4.7, 9.6, 0.6], [-150, 62], (v) => 5.0 - 0.9 * v ** 3, flat(1.35, 1.0), { crown: 0.3 }), { k: 0.55, nu: 4, nv: 18, band: [0.42, 0.5], skins: [[0.1, 0.9, 0.05, 0.38], [0.1, 0.9, 0.54, 0.95]], veins: [], ribs: 6 });
    shell(s, rolled([-4.7, 9.6, 0.6], [-52, -232], (v) => 5.0 + 0.7 * v ** 2, flat(1.2, 1.5), { crown: 0.3 }), { k: 0.55, nu: 4, nv: 16, band: [0.0, 0.14], skins: [[0.1, 0.9, 0.2, 0.6], [0.1, 0.9, 0.66, 0.95]], ribs: 5 });
    both((k) => { cyl(s, [k * 3.6, 9.6, 0.6], [k * 5.4, 9.6, 0.6], 1.9, 2.1, { n: 22, paint: IRON }); deep(s, [k * 5.5, 9.6, 0.6], [-k, 0, 0], 1.35, 1.6); for (const a of [-1.3, -2.2, 0.4 * k - 0.4]) rod(s, [k * 4.6, 9.6 + Math.sin(a) * 1.8, 0.6 - Math.cos(a) * 1.8], [k * 4.7, 9.6 + Math.sin(a) * 4.5, 0.6 - Math.cos(a) * 4.5], 0.34); });
    for (let i = 0; i < 9; i++) { const a = i * 0.42 - 2.9, b = a + 0.36, p = (g) => [Math.sin(g) * 3.1, 5.5, 0.6 - Math.cos(g) * 3.1]; cyl(s, p(a), p(b), 0.42, 0.42, { n: 8, paint: i % 3 === 1 ? BAND : ARMOUR }); } // a turret's ring, broken
  },
  gun(s) { // about its axle: a dark bore, collars of shell unlike each other, two long shells ahead, wound about the light and bound at the mouth
    cyl(s, [0, 0, 5.4], [0, 0, -9.2], 1.0, 0.85, { n: 20, paint: IRON, caps: [true, false] }); for (const z of [4.2, 0.6, -3.2, -5.6]) rod(s, [0, 0, z + 0.3], [0, 0, z - 0.3], 1.35, (6 - z) / 14); rod(s, [0, 0, -8.6], [0, 0, -9.0], 0.55, 1);
    cyl(s, [0, 0, -11.2], [0, 0, -12.0], 2.5, 2.5, { n: 22, paint: STEEL, caps: [false, false] }); rod(s, [0, 0, -9], [0, 0, -12.4], 0.6, 1);
    both((k) => cyl(s, [k * 1.0, 0, 0], [k * 3.8, 0, 0], 1.2, 1.35, { n: 18, paint: STEEL }));
    const c = [0, 0];
    shell(s, tube(c, swell(2.7, 0.12), [38, 246], [6.6, 1.6], { skew: 1.2 }), { k: 0.55, nu: 12, nv: 6, band: [0, 0.2], skins: [[0.05, 0.45, 0.26, 0.92], [0.52, 0.95, 0.26, 0.92]], ribs: 2, flow: [0, 0.3] }); shell(s, tube(c, swell(2.5, 0.12), [-104, 28], [7.4, 2.0], { skew: 1.0 }), { k: 0.55, nu: 9, nv: 6, skins: [[0.08, 0.92, 0.12, 0.9]], ribs: 2, flow: [0, 0.3] });
    shell(s, tube(c, flat(2.6, 2.2), [-28, 208], [-1.9, -6.0], { skew: 1.6 }), { k: 0.55, nu: 13, nv: 6, band: [0.74, 1], skins: [[0.06, 0.94, 0.1, 0.68]], ribs: 2, flow: [0.4, 0.7] });
    shell(s, tube([0, 0.1], (v) => 2.05 - 0.35 * v, [84, 226], [-6.6, -13.2], { skew: 1.4 }), { k: 0.5, nu: 8, nv: 10, skins: [[0.1, 0.9, 0.08, 0.7]], veins: [[0.05, 0.05, 0.96]], ribs: 4, flow: [0.7, 1] }); shell(s, tube([0, -0.1], (v) => 2.2 - 0.3 * v, [246, 404], [-6.6, -12.6], { skew: -1.4 }), { k: 0.5, nu: 8, nv: 11, band: [0.4, 0.5], skins: [[0.1, 0.9, 0.06, 0.36], [0.1, 0.9, 0.54, 0.92]], ribs: 4, flow: [0.6, 1] });
  },
};

// ---------- B. The arches: two pillars and what hangs between them; the pillars step, and there is nothing else to walk with ----------
const cRunner = {
  body(s) { heart(s, [0, 8.0, 0], 1.55, { n: 3, off: 1.36, turn: 0.5, tilt: 0.3 }); cyl(s, [0, 10.6, 0], [0, 9.2, 0], 0.4, 0.4, { paint: LIGHT }); },
  crown(s) { piece(s, bow([[-2.9, 10.0, 0], [-0.4, 11.9, 0], [3.0, 10.4, 0]]), sizes([[1.5, 0.9], [2.0, 1.2], [1.4, 0.9]]), [0, 1], { side: [0, 0, -1], section: KEEL, rows: 9, vein: 1, paint: under(PLUM) }); },
  // one of its two limbs, both leg and arm: from its crown down (-y) and in, a broad hooked blade at its end
  limb(s) {
    strung(s, bow([[-0.2, 0.4, 0], [1.9, -2.4, 0], [2.4, -5.4, 0], [1.5, -8.2, 0]]), sizes([[1.5, 1.0], [2.3, 1.3], [2.0, 1.2], [1.5, 1.0]]), [[0, 0.56], [0.6, 1]], { ribs: 4, side: [0, 0, -1], section: KEEL, rows: 8, vein: 1, paint: under(PLUM) });
    piece(s, bow([[1.8, -7.2, 0], [1.5, -9.2, 0], [-0.7, -10.6, 0]]), sizes([[1.5, 0.95], [1.75, 0.95], [1.1, 0.16]]), [0, 1], { side: [0, 0, -1], section: KEEL, rows: 6, paint: (j) => (j < 5 ? IVORY : IRON), lit: [false, false] });
  },
};
/** `open`: its limbs spread; `stride`: how far (radians) one is before the other. */
const cRunnerPose = ({ open = 0.3, stride = 0.42, at = [0, 0, 0], turn = [0, 0, 0] }) => { const own = frame(at, turn); return [['body', own], ['crown', own], ...[1, -1].map((k) => ['limb', own.clone().multiply(frame([k * 2.9, 10.45, 0], [k * stride, 0, 0])).multiply(frame([0, 0, 0], [0, k > 0 ? 0 : Math.PI, 0])).multiply(frame([0, 0, 0], [0, 0, open * 0.6 - 0.12]))])]; };
const cWall = {
  body(s) {
    const [x, h, top, zr, zl] = [7.2, 13.2, 14.8, -2.4, 2.6];
    strung(s, bow([[x, 0, zr * 1.2], [x * 1.1, h * 0.42, zr * 0.62], [x * 0.86, h * 0.84, zr * 0.2], [0.5, top, 0], [-x * 0.86, h * 0.86, zl * 0.2], [-x * 1.1, h * 0.44, zl * 0.62], [-x, 0, zl * 1.2]]), sizes([[2.6, 0.4], [2.5, 1.5], [2.6, 1.5], [2.9, 1.6], [2.8, 1.6], [2.7, 1.5], [2.8, 0.4]]), [[0, 0.33], [0.355, 0.7], [0.725, 1]], { ribs: 5, side: [0, 0, 1], section: KEEL, rows: 11, thread: 0.45, vein: 1, paint: under(PLUM) });
    for (const [i, [px, ph, w, z]] of [[-6.4, 10.2, 3.6, -4.8], [-2.5, 13.4, 3.9, -5.8], [1.7, 11.6, 4.0, -6.0], [5.9, 14.4, 3.8, -5.0]].entries()) strung(s, bow([[px, 0.5, z + 0.8], [px, ph * 0.4, z - 0.4], [px, ph * 0.75, z - 0.1], [px + (i === 3 ? -0.9 : 0.4), ph, z + 1.4]]), sizes([[w * 0.36, 0.45], [w * 0.5, 0.95], [w * 0.5, 0.85], [w * 0.24, 0.35]]), i === 2 ? [[0, 0.3], [0.33, 1]] : [[0, 1]], { section: KEEL, rows: 9, thread: 0.7, vein: i % 2 ? 1 : 0, paint: (j, v) => (j > 4 ? PLUM : i === 2 && v < 0.3 ? PLUM : BONE) });
    for (const y of [4.2, 8.6]) piece(s, bow([[-7.4, y, -2.2], [-3, y, -4.6], [2, y, -4.8], [7.2, y, -3.0]]), () => [0.5, 0.3], [0, 1], { side: [0, 1, 0], paint: LIGHT, rim: LIGHT, rows: 8 }); // hung from both pillars
    heart(s, [0, 7.4, 0.4], 2.2, { n: 3, off: 1.34, turn: 0.4 }); cyl(s, [0, 13.4, 0.3], [0, 9.4, 0.4], 0.55, 0.45, { paint: LIGHT });
  },
  ...flareParts,
};
const FLARES_B = [[-6.1, 12.9, 0.72], [-3.1, 15.7, 0.36], [0.5, 16.7, 0], [4.0, 15.5, -0.42], [6.5, 12.6, -0.8]].map(([x, y, r]) => [[x, y - 0.4, 0.4], [0.3, 0, r], x < 0 ? -1 : 1]);
const cGuard = {
  body(s) { for (const [k, z, h] of [[1, -1.8, 15.6], [-1, 2.0, 13.2]]) strung(s, bow([[k * 5.6, 0, z * 1.3], [k * 6.3, 4.6, z * 0.6], [k * 5.5, 9.2, z * 0.1], [k * 5.1, h - 1.8, 0.4], [k * 4.0, h, 0.8]]), sizes([[3.7, 0.5], [3.3, 1.5], [3.9, 1.7], [3.0, 1.2], [1.6, 0.5]]), k > 0 ? [[0, 0.42], [0.45, 1]] : [[0, 0.66], [0.69, 1]], { ribs: 5, side: [0, 0, k], section: KEEL, rows: 9, thread: 0.45, vein: 1, paint: under(PLUM) }); }, // two pillars that never meet: the gun's own axle holds them together
  gun(s) {
    both((k) => { cyl(s, [k * 1.5, 0, 0], [k * 4.4, 0, 0], 1.0, 1.0, { n: 12, paint: LIGHT, flow: 0.6 }); cyl(s, [k * 3.2, 0, 0], [k * 4.6, 0, 0], 1.8, 2.0, { n: 14, paint: STEEL }); });
    const hull = bow([[0, -0.2, 7.4], [0, -0.1, 4.0], [0, 0, 0], [0, 0, -4.6]]), r = sizes([[1.3, 1.2], [2.6, 2.2], [2.4, 2.3], [1.8, 1.8]]);
    piece(s, hull, r, [0, 0.36], { side: [-1, 0, 0], section: BLOCK, rows: 4, paint: PLUM }); piece(s, hull, r, [0.42, 1], { side: [-1, 0, 0], section: BLOCK, rows: 5, vein: 1, paint: BONE }); piece(s, hull, (t) => r(t).map((v) => v * 0.55), [0.3, 0.5], { side: [-1, 0, 0], section: BLOCK, paint: LIGHT, lit: [false, false] });
    for (const y of [1, -1]) piece(s, bow([[0, y * 1.0, -4.0], [0, y * 1.6, -8.0], [0, y * 1.4, -13.6]]), sizes([[1.8, 0.7], [1.75, 0.75], [1.05, 0.45]]), [0, 1], { side: [-y, 0, 0], section: KEEL, rows: 8, vein: 1, paint: under(DARK) }); // two long jaws of a rail, the light runs between them
    cyl(s, [0, 0, -4.4], [0, 0, -12.4], 0.6, 0.45, { n: 10, paint: LIGHT, flow: 1 });
  },
};
// ---------- C. The wound: long clean shells wound round a light like the strands of a rope, gliding on blades ----------
/** A blade it glides on: long, low and straight, its edge in the ground. */
const skate = (s, x, z0, z1, w = 0.7, h = 1.5) => piece(s, bow([[x, h * 0.9, z0], [x, h * 0.52, mix(z0, z1, 0.18)], [x, h * 0.45, mix(z0, z1, 0.6)], [x, h * 0.62, z1]]), sizes([[w * 0.35, h * 0.2], [w, h * 0.5], [w, h * 0.55], [w * 0.6, h * 0.35]]), [0, 1], { side: [1, 0, 0], section: KEEL, rows: 8, paint: (j) => (j === 2 ? IVORY : j < 5 ? BONE : IRON), lit: [false, false] });
/** A path [_, out, along] wound `by` radians about the line it follows, and the way across it all along. */
const wound = (path, by) => (t) => { const [, r, z] = path(t), g = by * t; return [Math.sin(g) * r, Math.cos(g) * r, z]; }, across = (by) => (t) => [-Math.cos(by * t), Math.sin(by * t), 0];
const WIND = 2.3, LEAF = wound(bow([[0, 1.6, 2.2], [0, 2.7, -1.6], [0, 2.8, -5.6], [0, 2.1, -9.4], [0, 1.0, -12.4]]), WIND);
const woundParts = {
  runner: {
    body(s) {
      heart(s, [0, 5.4, 0.8], 1.5, { n: 4, off: 1.34, tilt: Math.PI / 2 });
      set(s, [0, 5.4, 4.0], [Math.PI / 2, 0, 0], () => relicRing(s, [0, 0, 0], 2.5, { gap: 0.22, h: 0.5 }));
      piece(s, (t) => [0, 5.4, 3.0 + 2.4 * t], sizes([[2.0, 2.0], [2.5, 2.5], [2.3, 2.3]]), [0, 1], { side: [1, 0, 0], section: BLOCK, rows: 3, paint: PLUM, open: [false, true] }); deep(s, [0, 5.4, 5.2], [0, 0, -1], 1.7, 2.6);
      both((k) => { skate(s, k * 3.4, -8.4, 6.6, 1.0, 1.7); piece(s, bow([[k * 3.4, 1.4, 1.6], [k * 3.5, 2.8, 2.4], [k * 2.2, 4.2, 3.4]]), sizes([[1.9, 0.5], [1.5, 0.6], [1.0, 0.6]]), [0.14, 0.95], { side: [0, 0, 1], paint: PLUM }); });
    },
    leaf(s) { strung(s, LEAF, sizes([[1.5, 0.6], [2.3, 0.95], [2.2, 1.0], [1.7, 0.85], [1.0, 0.4]]), [[0, 0.6], [0.635, 1]], { side: across(WIND), section: KEEL, rows: 14, vein: 1, ribs: 5, paint: under(DARK) }); }, // one of three, drawn upward
    plum(s) { strung(s, LEAF, sizes([[1.5, 0.6], [2.3, 0.95], [2.2, 1.0], [1.7, 0.85], [1.0, 0.4]]), [[0, 0.38], [0.415, 1]], { side: across(WIND), section: KEEL, rows: 14, vein: 1, ribs: 5, paint: under(DARK, PLUM) }); },
  },
  bulwark: {
    body(s) {
      for (const [i, [x, z, yaw, h, w]] of [[-7.6, 1.6, 0.62, 12.4, 4.3], [-3.9, 0.3, 0.3, 14.4, 4.3], [0.2, -0.3, 0.0, 15.6, 4.5], [4.3, 0.35, -0.3, 14.0, 4.3], [8.0, 1.7, -0.6, 11.4, 4.2]].entries()) set(s, [x + 1.1, 0.5, -7.2 + z * 1.6], [0, yaw, 0.16], () => // five standing shells in a bow, light between
        strung(s, bow([[0, 0, 0.6], [0, h * 0.35, -0.9], [0, h * 0.72, -0.4], [0, h, 1.4]]), sizes([[w * 0.42, 0.45], [w * 0.5, 0.95], [w * 0.5, 0.9], [w * 0.36, 0.45]]), i === 1 ? [[0, 0.3], [0.33, 1]] : i === 3 ? [[0, 0.72], [0.75, 1]] : [[0, 1]], { section: KEEL, rows: 9, vein: i % 2 ? 0 : 1, paint: (j, v) => (j > 4 ? PLUM : i === 1 && v < 0.3 ? PLUM : BONE) }));
      for (const y of [3.6, 7.0]) piece(s, bow([[-7.6, y, -3.6], [-4, y, -5.6], [0, y, -6.2], [4, y, -5.6], [7.4, y, -3.6]]), () => [0.42, 0.3], [0.02, 0.98], { side: [0, 1, 0], paint: LIGHT, rim: LIGHT, rows: 10 });
      const hull = bow([[0, 4.8, -3.6], [0, 4.9, 0], [0, 4.9, 4.0], [0, 4.7, 9.0]]), room = sizes([[3.4, 1.9], [4.8, 2.2], [4.8, 2.2], [3.4, 2.0]]);
      piece(s, hull, room, [0, 0.3], { side: [1, 0, 0], section: BLOCK, rows: 4, paint: PLUM }); piece(s, hull, room, [0.35, 1], { side: [1, 0, 0], section: BLOCK, rows: 7, paint: (j) => (j > 3 && j < 7 ? PLUM : BONE), open: [false, true] }); piece(s, hull, (t) => room(t).map((v) => v * 0.6), [0.25, 0.4], { side: [1, 0, 0], section: BLOCK, paint: LIGHT, lit: [false, false] });
      deep(s, [0, 4.7, 8.7], [0, 0.05, -1], 1.75, 4.5);
      both((k) => { skate(s, k * 5.4, -4.6, 9.6, 1.3, 2.2); for (const z of [-0.6, 5.2]) piece(s, bow([[k * 5.4, 1.8, z], [k * 5.2, 3.0, z], [k * 4.2, 4.0, z]]), sizes([[1.8, 0.6], [1.6, 0.7], [1.5, 0.7]]), [0.1, 0.9], { side: [0, 0, 1], paint: PLUM }); });
      piece(s, bow([[5.3, 3.8, -1.6], [5.7, 5.3, 0.6], [5.7, 5.4, 3.6], [5.3, 3.8, 5.8]]), () => [1.1, 0.3], [0, 1], { side: [1, 0, 0], rows: 6, paint: (j, v) => (v > 0.4 && v < 0.6 ? NAVY : IRON), rim: STEEL, cap: IRON }); // a track guard, let into its side
    },
    ...flareParts,
  },
  guard: {
    body(s) {
      relicRing(s, [0, 4.4, 0.4], 3.9, { gap: 0.16, h: 0.65 }); deep(s, [0, 5.0, 0.4], [0, -1, 0], 3.0, 2.4, { lip: false });
      piece(s, (t) => [0, 3.4, mix(-3.6, 5.6, t)], sizes([[3.0, 0.8], [4.0, 1.15], [3.2, 0.9]]), [0, 1], { side: [1, 0, 0], section: BLOCK, rows: 6, paint: (j) => (j > 3 && j < 7 ? PLUM : BONE) });
      both((k) => { skate(s, k * 4.7, -6.4 + 0.9 * k, 8.0 + 0.9 * k, 1.35, 2.2); for (const z of [-1.4, 3.6]) piece(s, bow([[k * 4.7, 1.8, z], [k * 4.5, 2.6, z], [k * 3.4, 3.3, z]]), sizes([[1.8, 0.6], [1.6, 0.7], [1.5, 0.7]]), [0.1, 0.95], { side: [0, 0, 1], paint: PLUM }); }); // a low bed on two blades
      both((k) => strung(s, bow([[k * 3.2, 5.2, 0.9], [k * 4.6, 8.0, 1.3], [k * 4.4, 10.6, 0.8], [k * 3.5, 12.6 + 0.5 * k, 0.2]]), sizes([[1.9, 0.6], [2.6, 0.9], [2.5, 0.85], [1.8, 0.5]]), k > 0 ? [[0, 1]] : [[0, 0.6], [0.64, 1]], { ribs: 5, side: [0, 0, k], section: KEEL, rows: 9, vein: 1, paint: under(PLUM) })); // two crescents that hold it between them
    },
    gun(s) { // about its middle: a line of light, three staves that stand round it, and rings of steel only where it is gripped
      cyl(s, [0, 0, 5.2], [0, 0, -9.4], 0.62, 0.5, { n: 10, paint: LIGHT, flow: 1 }); heart(s, [0, 0, 0.4], 1.5, { n: 4, off: 1.3, tilt: Math.PI / 2 });
      both((k) => cyl(s, [k * 1.7, 0, 0.4], [k * 3.7, 0, 0.4], 1.0, 1.25, { n: 12, paint: STEEL }));
      const stave = wound(bow([[0, 1.5, 6.4], [0, 2.5, 3.4], [0, 2.5, -0.6], [0, 1.8, -6.0], [0, 1.55, -12.4]]), 2.9); for (const [i, a] of [0, TAU / 3, -TAU / 3].entries()) set(s, [0, 0, 0], [0, 0, a], () => strung(s, stave, sizes([[0.9, 0.4], [1.9, 0.8], [1.9, 0.85], [1.35, 0.6], [1.2, 0.45]]), [[0, 0.58], [0.61, 1]], { side: across(2.9), section: KEEL, rows: 14, thread: 0.2, vein: i ? 0 : 1, paint: under(DARK, i === 1 ? PLUM : BONE) }));
      cyl(s, [0, 0, -11.6], [0, 0, -13.0], 2.15, 2.0, { n: 18, paint: STEEL, caps: [false, false] }); // the collar at its mouth
      for (const z of [-6.6, -9.2]) cyl(s, [0, 0, z], [0, 0, z - 0.4], 1.25, 1.25, { n: 14, paint: FIRE, caps: [false, false] });
    },
  },
};
const FLARES_C = [[-1.0, 6.9], [2.3, 6.95], [5.6, 6.8]].flatMap(([z, y]) => [1, -1].map((k) => [[k * 2.2, y, z], [0, 0, -0.16 * k], k]));
const grab = ({ open = 0.1, at = [0, 0, 0], turn = [0, 0, 0], twist = 0 }) => { const own = frame(at, turn); return [['body', own], ...[0, 1, 2].map((i) => [i === 1 ? 'plum' : 'leaf', own.clone().multiply(frame([0, 5.4, 2.6], [0, 0, (i / 3) * TAU + 0.22 + twist])).multiply(frame([0, 0, 0], [mix(-0.03, 0.6, open), 0, 0]))])]; };
const gunPose = (y, z) => ({ lift = 0 }) => [['body', frame()], ['gun', frame([0, y, z], [HIGH * lift, 0, 0])]];

/** What they leave in sand: a flat run pressed `w` wide between two low banks, `long` behind. */
const SAND = stuff(0xc58a58, 2), PRESSED = stuff(0x9a6238, 2);
const rut = (w) => (s) => { s.plate((u, v) => [mix(-w, w, u), 0.05, mix(-1, 34, v)], { t: 0.3, nu: 2, nv: 8, out: [0, 1, 0], paint: PRESSED, rim: PRESSED, bevel: 0.01 }); both((k) => { for (let i = 0; i < 12; i++) piece(s, (t) => [k * (w + 0.35 + 0.25 * Math.sin(i * 2.3)), 0.0, i * 2.9 - 0.6 + 3.3 * t], sizes([[0.3, 0.15], [0.8, 0.42 + 0.12 * Math.sin(i * 1.7)], [0.3, 0.15]]), [0, 1], { side: [1, 0, 0], section: KEEL, rows: 3, paint: SAND, rim: SAND, cap: SAND, lit: [false, false] }); }); };
export const RUTS = [['rut', 2.6], ['wide rut', 6.0], ['rut of a guard', 4.3], ['thin rut', 0.8]].map(([name, w]) => rig(name, [w, 1, 34], { all: rut(w) }, () => [['all', frame()]], { size: 1.6, fill: 0.1 }));
export const ROLLERS = [rig('A runner', [8, 13, 13], rollerRunner, rollerPose, look(1.4)), rig('A bulwark', [20, 16, 18], rollerWall, (st) => [['body', frame()], ...flares(FLARES_A, st)], look(2.4)), rig('A sky guard', [13, 15, 21], rollerGuard, gunPose(9.6, 0.6), look(2.0, { inner: ACID, second: HEART }))];
export const ARCHES = [rig('B runner', [9, 12, 9], cRunner, cRunnerPose, look(1.3)), rig('B bulwark', [18, 17, 14], cWall, (st) => [['body', frame()], ...flares(FLARES_B, st)], look(2.4)), rig('B sky guard', [13, 16, 20], cGuard, gunPose(9.2, 0.1), look(2.0))];
export const WOUND = [rig('C runner', [7, 10, 20], woundParts.runner, grab, look(1.3)), rig('C bulwark', [18, 16, 19], woundParts.bulwark, (st) => [['body', frame()], ...flares(FLARES_C, st)], look(2.4)), rig('C sky guard', [15, 15, 20], woundParts.guard, gunPose(9.4, 0.4), look(2.0))];
