// The navies' dropships, that bring the attackers' vehicles down to your base (docs/mockups/dropship-look): the
// Hegemony's, Jaws, a heavy armoured hull that is all hold, its whole front a mouth whose lower jaw is the ramp.
// Drawn in the world's units, forward -z, as it stands landed, the ground at 0; its middle, what the sim flies, is FOOT
// over that, and all the data here but the drawing is about that middle. One dial, `act` (0 flying, 1 landed and open),
// stands its engines on end, lets down its legs, then opens it (see STAGES). `turrets` 0 is the gun on its roof, 1 and 2
// those on its right and left cheek.
import { bench, dish, ease, posed } from './vehicleparts.js';
import { beam, faces, slab, stand } from './groundparts.js';

export const UNIT = 4;   // the world's units to one of the kit's
export const FOOT = 17;  // how high its middle stands over the ground it has landed on
/** When in `act` it does each: its engines up on end, its legs out, and its hold opened, which waits for the ground if whoever drives it holds `act` at STAGES.open[0] till then. */
export const STAGES = Object.freeze({ tilt: [0, 0.35], legs: [0.2, 0.5], open: [0.5, 1] });
const tilted = (s) => ease(s.act, ...STAGES.tilt), stood = (s) => ease(s.act, ...STAGES.legs), opened = (s) => ease(s.act, ...STAGES.open);

const Z = -24, BACK = 30.8, FLOOR = 4.2, HIGH = 16.8, IN = 8.6; // its mouth, its hold's back wall, floor, roof and half width
const WIDE = 17, MID = 12, TOP = 11, DEEP = 10.2;               // its hull about its own middle line
const TIP = -41, LIP = 0.55;                                    // its ramp's far end as it lies open, and how thick it is there
const GAPE = 0.84, CHIN = 0.47;                                 // radians its upper jaw lifts, and its ramp comes down
const HINGE = [18.6, Z], JOINT = [4, Z];                        // the hinge of each, [y, z]
const OUT = [[0, 23], [9.8, 23], [15.4, 18], [17, 12], [15.6, 5.4], [12.4, 1.8], [0, 1.8]];              // its hull's outline, from the top round the right side…
const HOLD_LINE = [[0, HIGH], [7.2, HIGH], [IN, 15.4], [IN, 9.8], [IN, FLOOR], [0, FLOOR]];              // …and its hold's
const SECTION = OUT.map(([x, y]) => [x / WIDE, (y - MID) / (y > MID ? TOP : DEEP)]);
const SNOUT = [[0, 1], [0.7, 1], [1, 0.5], [1, -1], [0, -1]];

/** Its guns, in the order of the state's `turrets`: where each turns, how big it is, and how far it can turn (radians, to its left) and lift. */
const GUNS = [
  { at: [0, 25.2, -4], u: 1.2, yaw: [-2.5, 2.5], pitch: [-0.06, 1.2] },
  { at: [19.6, 17.2, -11], u: 0.95, yaw: [-1.9, 0.12], pitch: [-0.2, 0.9] },
  { at: [-19.6, 17.2, -11], u: 0.95, yaw: [-0.12, 1.9], pitch: [-0.2, 0.9] },
];
const LONG = 10.4, APART = 1.45, HUNG = [1.7, -1.5]; // a gun's muzzles, its barrels' way from its middle, and where they hinge, by its `u`

/** What `draw(put)` puts down at `at`, looking the way `rot` turns -z, on both sides if it stands off the middle: `put` lays down quads of [x, y, z] corners about it. */
const facing = (b, at, rot, draw) => { const one = (s) => stand(b, [s * at[0], at[1], at[2]], [rot[0], s * rot[1], s * (rot[2] ?? 0)], () => draw((list, paint) => faces(b, list, paint))); if (at[0] > 0) b.pair(one); else one(1); };
const quad = (w, h, x = 0, y = 0, z = 0) => [[x + w / 2, y - h / 2, z], [x - w / 2, y - h / 2, z], [x - w / 2, y + h / 2, z], [x + w / 2, y + h / 2, z]];
const RIGHT = [0, -Math.PI / 2], AHEAD = [0, 0];
/** `n` flat panes [w, h] in a row from `a` to `e`: lamps, windows, dark slots. */
const panes = (b, a, e, n, [w, h], paint, rot = RIGHT) => { for (let i = 0; i < n; i++) facing(b, a.map((v, j) => v + ((e[j] - v) * i) / (n - 1 || 1)), rot, (put) => put([quad(w, h)], paint)); };
/** A hot mouth [w, h] behind raked slats, in a dark surround. */
const grille = (b, [w, h], at, { rot = RIGHT, slats = 4 } = {}) => facing(b, at, rot, (put) => {
  put([quad(w + 0.8, h + 0.8)], 'soot'); put(b.fine ? [quad(w, h, 0, 0, -0.1)] : [0.27, -0.27].map((y) => quad(w, h * 0.2, 0, y * h, -0.1)), 'lamp'); // far off, as bright as what shows between the slats
  if (!b.fine) return;
  const step = h / slats, fall = step * 0.62;
  put(Array.from({ length: slats }, (_, i) => { const y = h / 2 - i * step; return [[w / 2, y - fall, -0.55], [-w / 2, y - fall, -0.55], [-w / 2, y, -0.12], [w / 2, y, -0.12]]; }), 'dark');
});/** What is under a hull's courses of plate: a dark frame, which shows between them; far off, where they are not drawn, the plate itself down to station `skirt` and the skirt under it to station `belly`. */
const under = (b, skirt, belly = skirt) => (b.fine ? 'dark' : (_, s) => (Math.abs(s) < skirt ? 'body' : Math.abs(s) < belly ? 'patch' : 'dark'));

/** Its number, painted 3.4 high: bars [w, h] at [x along the line it is read, y]. */
const NUMBER = [[2, 0.6, -1.6, 1.4], [2, 0.6, -1.6, 0], [2, 0.6, -1.6, -1.4], [0.6, 1.4, -0.9, 0.7], [0.6, 1.4, -2.3, -0.7], [2, 0.6, 1.5, 1.4], [0.6, 3.4, 2.2, 0]];

const held = ([least, most], v) => Math.max(least, Math.min(most, v));
/** A twin gun: a slab of a house on an orange ring, two square barrels that run back as they fire. */
function twinGun(b, n) {
  const { bl, move, barrel, drum, rod, plate } = b, { at: [x, y, z], u, yaw, pitch } = GUNS[n], [hy, hz] = HUNG, o = { both: false };
  drum([x, 0], [[-1.5 * u, 3.9 * u, 3.9 * u, 'dark'], [-0.3 * u, 3.5 * u, 3.5 * u, 'accent'], [0.3 * u, 3.2 * u, 3.2 * u, 'dark'], [0.3 * u, 0.001, 0.001, 'dark']], { seg: 14, both: false, stand: [y, z] });
  move([x, y, z], posed((turn, _, s) => { turn[1] = held(yaw, s.turrets[n].yaw); }), () => {
    if (b.fine) {
      const h = b.hull([[-3.5, 1.9, 0.5, 0.9], [-2.3, 2.75, 1.35, 1.1], [1.6, 3.1, 1.7, 1.1], [4.2, 2.3, 0.8, 0.9]].map(([d, ...k]) => [z + d * u, ...k.map((v) => v * u), x, y + 1.5 * u]), { section: 'belt', ends: ['dark', 'dark'] });
      plate(h, [z - 2.1 * u, z + 0.2 * u], [0.1, 1.9], { rise: 0.14, lift: 0.26, both: false }); plate(h, [z - 2.1 * u, z + 0.2 * u], [-1.9, -0.1], { rise: 0.14, lift: 0.26, both: false });
      plate(h, [z + 0.55 * u, z + 1.35 * u], [-3.9, 3.9], { rise: 0.2, paint: 'accent' });
      for (const e of [-1, 1]) plate(h, [z + 1.7 * u, z + 3.4 * u], e > 0 ? [2.1, 2.95] : [-2.95, -2.1], { rise: 0.16, paint: 'patch' });
      bl([1.7 * u, 0.9 * u, 1.9 * u], [x + 1.0 * u, y + 3.3 * u, z + 0.9 * u], { ...o, paint: 'patch', cut: 0.2 * u }); bl([1.2 * u, 0.36 * u, 0.2 * u], [x + 1.0 * u, y + 3.4 * u, z - 0.1 * u], { ...o, paint: 'lamp' });
      rod([x - 1.5 * u, y + 2.6 * u, z + 1.8 * u], [x - 1.9 * u, y + 6 * u, z + 2.6 * u], 0.1, { paint: 'metal', seg: 4 });
    } else {
      bl([5.8 * u, 2.7 * u, 7.2 * u], [x, y + 1.7 * u, z + 0.3 * u], { ...o, paint: 'body', top: [0.66, 0.7] }); bl([6 * u, 1.5 * u, 0.9 * u], [x, y + 1.5 * u, z + 1 * u], { ...o, paint: 'accent' });
    }
    move([x, y + hy * u, z + hz * u], posed((turn, slide, s) => { turn[0] = held(pitch, s.turrets[n].pitch); slide[2] = (1.5 * u * s.turrets[n].kick) / UNIT; }), () => {
      bl([4.7 * u, 1.5 * u, 1.7 * u], [x, y + hy * u, z - 2.0 * u], { ...o, cut: 0.35 * u });
      for (const e of [-1, 1]) {
        const X = x + e * APART * u, Y = y + hy * u, block = (from, to, w, paint) => bl([w * u, w * u, (from - to) * u], [X, Y, z - ((from + to) / 2) * u], { ...o, paint });
        if (b.fine) barrel([X, Y], z - LONG * u, z - 2.2 * u, [[0, 0.88 * u, 'accent'], [0.15, 0.88 * u, 'dark'], [0.16, 0.56 * u, 'metal'], [0.52, 0.6 * u, 'body'], [0.53, 0.94 * u, 'body'], [1, 1.02 * u, 'dark']], 0.44 * u, { ...o, ring: 'square', glow: 'soot', deep: 1.2 * u });
        else { block(LONG, 9.2, 1.7, 'accent'); block(9.2, 6, 1.1, 'metal'); block(6, 2.2, 1.9, 'body'); }
      }
    });
  }, { far: true, name: `turret${n}` });
}

/** Quads turned to face the point [x, y] on each one's own stretch, both sides of the ship's middle. */
function inward(b, quads, paint, [mx, my] = [0, 10]) {
  b.pair((s) => faces(b, quads.map((q) => {
    const p = q.map(([x, y, z]) => [s * x, y, z]), [u, v] = [1, 3].map((i) => p[i].map((c, k) => c - p[0][k])), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2]];
    return n[0] * (s * mx - p[0][0]) + n[1] * (my - p[0][1]) < 0 ? p.toReversed() : p;
  }), paint));
}

/** The hold inside: dark walls with lit ribs and lockers, a lit roof, a floor with its lanes marked, a lit bulkhead behind. */
function hold(b) {
  const { bl, detail } = b, walls = HOLD_LINE.slice(0, -1).map((p, i) => [[...p, Z - 0.5], [...HOLD_LINE[i + 1], Z - 0.5], [...HOLD_LINE[i + 1], BACK], [...p, BACK]]);
  inward(b, walls.slice(0, 4), 'dark'); inward(b, [walls[4]], 'patch');
  b.pair((s) => faces(b, [[[0, FLOOR, BACK], [s * IN, FLOOR, BACK], [s * IN, HIGH - 1, BACK], [0, HIGH, BACK]]].map((q) => (s > 0 ? q.toReversed() : q)), 'dark')); // its bulkhead
  bl([0.5, 0.8, 50], [IN - 0.2, 14.2, 3], { paint: 'lamp' }); bl([1.6, 0.4, 50], [3.4, HIGH - 0.15, 3], { paint: 'lamp' });
  bl([0.5, 0.24, 52], [6.9, FLOOR + 0.02, 3], { paint: 'accent' });
  detail(() => {
    for (let z = -20; z < 28; z += 8) { bl([0.6, 9.8, 1.4], [IN - 0.2, 9, z], { paint: 'body' }); bl([IN * 2 - 1.6, 0.7, 1.2], [0, HIGH - 0.2, z], { paint: 'body', both: false }); }
    for (let z = -16; z < 25; z += 8) panes(b, [IN - 0.15, 7.4, z], [IN - 0.15, 7.4, z], 1, [4.4, 2.6], z % 16 ? 'accent' : 'patch', [0, Math.PI / 2]);
  });
  grille(b, [7.6, 4.6], [0, 10.6, BACK - 0.2], { rot: AHEAD, slats: 5 }); bl([10.4, 1.2, 0.8], [0, 14.6, BACK - 0.4], { paint: 'accent', both: false });
}

/** A tapered tooth of armour, [w, h, l] at its root `at`, pointing up (`way` 1) or down (-1). */
const tooth = (b, [x, y, z], [w, h, l], way) => beam(b, [[x, y - way * 0.6, z], [x, y + way * h * 0.6, z], [x, y + way * h, z]], [[w, l], [w * 0.8, l * 0.8], [w * 0.4, l * 0.45]], { paint: 'patch', side: [1, 0, 0], ends: ['patch', 'patch'] });

const LOW = [14.9, 6.4, Z - 1.4], HIGH_END = [14.9, 13.6, -32.4]; // a ram's foot on the hull, and its head on the shut upper jaw
/** Radians a ram has turned from where it lies with the jaw shut, the jaw lifted by `lift`. */
const ramTurn = (() => {
  const [y, z] = [HIGH_END[1] - HINGE[0], HIGH_END[2] - HINGE[1]], at = (a) => Math.atan2(y * Math.sin(a) + z * Math.cos(a) + HINGE[1] - LOW[2], y * Math.cos(a) - z * Math.sin(a) + HINGE[0] - LOW[1]), rest = at(0);
  return (lift) => at(lift) - rest;
})();

/** The upper jaw, hinged on the rim of its mouth: a blunt snout, a brow over a row of windows, a heavy lip, and teeth that lock into the lower. */
function upperJaw(b) {
  const { box, bl, hull, plate, move, pair, detail, rod } = b;
  move([0, ...HINGE], posed((turn, _, s) => { turn[0] = GAPE * opened(s); }), () => {
    const h = hull([[-41.4, 9.8, 1.6, 1.8, 0, 13.2], [-39, 12.2, 3.6, 3, 0, 14.4], [-31, 15.2, 5.4, 3.4, 0, 17.2], [Z - 0.7, 16.4, 5.2, 3.4, 0, 18.4]], { section: SNOUT, ends: ['dark', 'dark'], paint: under(b, 2) });
    for (const [z0, z1] of [[-35.2, -31.5], [-31.1, -28], [-27.6, Z - 1]]) plate(h, [z0, z1], [0.04, 0.98], { rise: 0.4, lift: 0.75, both: true });
    for (const [z0, z1] of [[-38.6, -33.4], [-33, -27.7], [-27.3, Z - 1]]) plate(h, [z0, z1], [1.03, 1.96], { rise: 0.4, lift: 0.75, both: true });
    plate(h, [-29.9, -28.9], [-1.98, 1.98], { rise: 1.0, paint: 'patch' });
    detail(() => plate(h, [-37, -29], [2.12, 2.6], { rise: 0.3, both: true, paint: 'patch' }));
    // The cheeks that shut its sides, over the lower jaw's.
    pair((s) => {
      slab(b, [[Z - 0.9, 16], [Z - 0.9, 6.6], [-30.3, 9.8], [-38.4, 12.2], [-40.4, 12.8], [-38, 16]], s * 10.2, s * 13.9, { paint: 'body', ends: ['patch', 'patch'] });
      beam(b, [[s * 13.8, 7.6, Z - 1.6], [s * 13.8, 10.5, -30.3], [s * 13.8, 12.9, -38.2]], [[0.5, 1.5], [0.5, 1.5], [0.5, 1.2]], { paint: 'accent', side: [1, 0, 0] });
    });
    // Its eyes: six windows in a dark face, under a brow that juts out over them.
    stand(b, [0, 16.3, -40.3], [0.64, 0, 0], () => { bl([21.4, 3.6, 1], [0, 0, 0.35], { both: false }); });
    pair((s) => stand(b, [0, 16.3, -40.3], [0.64, 0, 0], () => { for (const x of [1.75, 5.25, 8.75]) bl([2.7, 1.5, 0.6], [s * x, -0.1, -0.1], { paint: 'lamp', both: false }); }));
    slab(b, [[-41.9, 18.5], [-41.4, 17.6], [-37.5, 18.6], [-34.6, 20.4], [-34.6, 21.6], [-36.4, 21.7]], -11.6, 11.6, { paint: 'body', ends: ['patch', 'patch'] });
    detail(() => { bl([3, 0.5, 2.6], [8, 20.7, -37.6], { paint: 'accent', rot: [0.6, 0, 0] }); bl([1.2, 0.9, 0.9], [11.2, 18.3, -41], { paint: 'lamp' }); });
    // Its lip and its teeth.
    box([24.4, 2.6, 2.6], [0, 11.9, -41], { paint: 'accent', cut: 0.5 });
    detail(() => pair((s) => { for (const x of [3.1, 8.9]) tooth(b, [s * x, 11, -40.9], [4.4, 2.3, 2.2], -1); }));
    // The roof of its mouth: ribs, and floodlights on the ramp.
    bl([14, 0.5, 1.4], [0, 14.2, -28], { paint: 'lamp', both: false }); bl([10, 0.5, 1.2], [0, 11.9, -37], { paint: 'lamp', both: false });
    detail(() => { for (const [z, y, w] of [[-25.4, 15, 18], [-30.6, 13.7, 18], [-34.4, 12.6, 17]]) bl([w, 0.8, 1], [0, y, z], { paint: 'patch', both: false }); });
    // Its hinges: a great knuckle at each side.
    rod([14.4, HINGE[0], Z - 1.6], [18.3, HINGE[0], Z - 1.6], 2.7, { paint: 'accent', both: true, seg: 10 }); rod([18.2, HINGE[0], Z - 1.6], [18.8, HINGE[0], Z - 1.6], 1.7, { paint: 'dark', both: true, seg: 8 });
    // The head of each ram, its rod turning on it.
    detail(() => {
      bl([2, 2, 2.2], HIGH_END);
      move(HIGH_END, posed((turn, _, s) => { const a = GAPE * opened(s); turn[0] = ramTurn(a) - a; }), () => {
        const [y, z] = [LOW[1] - HIGH_END[1], LOW[2] - HIGH_END[2]], l = Math.hypot(y, z);
        rod(HIGH_END, [HIGH_END[0], HIGH_END[1] + (y / l) * 9.2, HIGH_END[2] + (z / l) * 9.2], 0.5, { paint: 'metal', both: true, seg: 6 });
      }, {});
    });
  }, { far: true, name: 'upper-jaw' });
  detail(() => {
    bl([2.4, 2.6, 2.4], [LOW[0], LOW[1], LOW[2] + 0.5]);
    move(LOW, posed((turn, _, s) => { turn[0] = ramTurn(GAPE * opened(s)); }), () => {
      const [y, z] = [HIGH_END[1] - LOW[1], HIGH_END[2] - LOW[2]], l = Math.hypot(y, z), at = (d) => [LOW[0], LOW[1] + (y / l) * d, LOW[2] + (z / l) * d];
      rod(LOW, at(8.4), 0.85, { paint: 'patch', both: true, seg: 7 }); rod(at(7.4), at(8.6), 1.05, { paint: 'accent', both: true, seg: 7 });
    }, {});
  });
}

/** The lower jaw, which is its ramp: drawn as it lies on the ground. */
function lowerJaw(b) {
  const { bl, pair, move, detail } = b, drop = (FLOOR - LIP) / (Z - TIP), at = (z) => FLOOR - (Z - z) * drop; // how high its top is at z
  move([0, ...JOINT], posed((turn, _, s) => { turn[0] = CHIN * (1 - opened(s)); }), () => {
    slab(b, [[Z + 0.2, FLOOR], [Z + 0.2, 2.4], [TIP + 1, 0.12], [TIP, 0.1], [TIP, LIP]], -9.2, 9.2, { paint: 'dark' });
    pair((s) => {
      slab(b, [[Z - 0.7, FLOOR + 1.5], [Z - 0.7, 2.2], [TIP + 1.4, 0.05], [TIP - 0.6, 0.7], [TIP + 1, 3.2], [-32, 5.2]], s * 9, s * 13.2, { paint: 'body', ends: ['patch', 'patch'] });
      beam(b, [[s * 13.3, 3.6, Z - 1.2], [s * 13.3, 2.0, TIP + 1.6]], [[0.5, 1.5], [0.5, 1.1]], { paint: 'accent', side: [1, 0, 0] });
      beam(b, [[s * 8.1, at(Z - 0.4) + 0.05, Z - 0.4], [s * 8.1, at(TIP + 1.6) + 0.05, TIP + 1.6]], [[0.8, 0.3], [0.8, 0.3]], { paint: 'lamp', side: [1, 0, 0] });
      if (b.fine) for (const [z, y] of [[-35.4, 4.3], [-30.2, 5]]) tooth(b, [s * 11.1, y, z], [3.2, 2.2, 3.4], 1);
    });
    bl([15, 0.3, 1.5], [0, LIP - 0.08, TIP + 0.9], { paint: 'accent', both: false, rot: [Math.atan(drop), 0, 0] });
    detail(() => {
      for (let i = 1; i < 7; i++) bl([14.4, 0.3, 0.7], [0, at(Z - i * 2.2), Z - i * 2.2], { paint: 'metal', both: false, rot: [Math.atan(drop), 0, 0] }); // its treads
      for (const z of [-27.4, -32, -36.4]) bl([15.6, 0.5, 3.4], [0, 2.44 + ((Z - z) / (Z - TIP - 1)) * -2.28 + 0.2, z], { paint: 'patch', both: false, rot: [0.141, 0, 0] }); // plates under its chin
    });
  }, { far: true, name: 'lower-jaw' });
}

const LONG_BLOCK = 23, BLOCK = [23.8, 15.4, 17], PIN = 17.6; // an engine's length, its middle, and how far out it hinges
/** A great engine block at each flank: armour in courses round it, a slatted mouth before, two square bells behind; it stands on end to land. */
function engines(b) {
  const { bl, move, hose, rod, detail } = b, [x, y, z] = BLOCK, [w, h, l] = [10.6, 13.4, LONG_BLOCK], f = z - l / 2;
  bl([5, 9, 10.4], [15.8, y, z]); // what it hangs on
  move([PIN, y, z], posed((turn, _, s) => { turn[0] = (Math.PI / 2) * tilted(s) - 0.1 * s.pitch; }), () => {
    b.hull([[f + 0.6, 4, 4.9, 4.9, x, y], [f + 2.6, w / 2, h / 2, h / 2, x, y], [f + l - 5, w / 2, h / 2, h / 2, x, y], [f + l - 2.2, 4.3, 5.6, 5.6, x, y]], { section: 'block', both: true, paint: b.fine ? 'dark' : 'body' });
    if (!b.fine) b.box([w + 1, h + 1, 2], [x, y, f + 8.8], { paint: 'accent' });
    else for (const [from, to, paint, rise] of [[2.4, 7.4, 'body', 0.45], [7.9, 9.7, 'accent', 0.7], [10.2, 15.2, 'body', 0.45], [15.7, 18.6, 'patch', 0.75]]) b.hull([[f + from, w / 2, h / 2, h / 2, x, y], [f + from + 0.3, w / 2 + rise * 0.7, h / 2 + rise * 0.7, h / 2 + rise * 0.7, x, y], [f + to, w / 2 + rise, h / 2 + rise, h / 2 + rise, x, y]], { section: 'block', both: true, paint, ends: [null, 'dark'] });
    grille(b, [6.2, 7.6], [x, y, f + 0.5], { rot: AHEAD, slats: 6 });
    for (const e of [-1, 1]) { bl([w + 2.2, 1.5, 3], [x, y + e * (h / 2 - 0.6), f + 1.8], { paint: 'body', cut: 0.3 }); grille(b, [2.7, 6.2], [x + w / 2 + 0.6, y, f + (e < 0 ? 4.9 : 12.7)], { slats: 5 }); }
    for (const dy of [3.1, -3.1]) b.bell([x, y + dy, f + l + 0.7], 3.8, 2.5, { ring: 'square', still: true, both: true });
    rod([PIN - 1, y, z], [PIN + 1.6, y, z], 4.4, { paint: 'accent', both: true, seg: 12 });
    rod([x + w / 2 + 0.4, y, f + 8.8], [x + w / 2 + 1.5, y, f + 8.8], 1.5, { paint: 'metal', both: true, seg: 8 });
    detail(() => {
      for (const e of [-1, 1]) hose([[x + 2.6 * e, y + h / 2 + 0.1, f + 3], [x + 2.6 * e, y + h / 2 + 1.0, f + 7], [x + 2.6 * e, y + h / 2 + 1.0, f + 14], [x + 2.2 * e, y + h / 2 + 0.2, f + 19.4]], 0.42, { paint: 'metal', n: 4 });
      panes(b, [x + w / 2 + 0.95, y + 4.4, f + 17.2], [x + w / 2 + 0.95, y - 4.4, f + 17.2], 5, [0.8, 1.1], 'lamp');
    });
  }, { far: true, name: 'engine' });
}

/** Its four legs: a great pad let down out of an armoured housing at each corner. */
function legs(b) {
  const { bl, move, rod, detail } = b, UP = 3.7, x = 14.6;
  for (const z of [-17, 32]) {
    const wide = z < 0 ? 0 : -1.6;
    bl([6.4, 8.4, 9.4], [x + wide, 7.9, z], { paint: 'body', cut: 1.3 }); bl([6.9, 1.3, 7.4], [x + wide, 8.4, z], { paint: 'accent' });
    move([x + wide, 6, z], posed((_, slide, s) => { slide[1] = (UP * (1 - stood(s))) / UNIT; }), () => {
      bl([7, 1.1, 8.6], [x + wide, 0.55, z], { cut: 0.4 }); bl([5.4, 0.9, 6.6], [x + wide, 1.4, z], { paint: 'accent' });
      bl([3.2, 6, 3.4], [x + wide, 4.2, z], { paint: 'patch' });
      detail(() => { for (const e of [-1, 1]) rod([x + wide, 1.5, z + e * 2.8], [x + wide, 6.6, z + e * 2.1], 0.42, { paint: 'metal', both: true, seg: 5 }); });
    });
    detail(() => panes(b, [x + wide + 3.3, 5.9, z], [x + wide + 3.3, 5.9, z], 1, [2.6, 0.8], 'lamp'));
  }
}

/** Its bridge, stepped back up its roof over the hold's end: windows all round its head, funnels behind, masts. */
function bridge(b) {
  const { bl, hull, plate, rod, detail, pair } = b;
  const foot = hull([[9.4, 6.4, 0.4, 1.6, 0, 24.2], [12.6, 8.2, 4, 1.6, 0, 24.2], [27, 8.2, 4.4, 1.6, 0, 24.2], [31, 6, 2, 1.6, 0, 24.2]], { section: 'belt', paint: under(b, 3) });
  for (const [z0, z1] of [[12.8, 17.2], [17.6, 22], [22.4, 26.8]]) { plate(foot, [z0, z1], [1.2, 2.95], { rise: 0.3, lift: 0.45, both: true }); }
  plate(foot, [9.8, 12.4], [-1.9, 1.9], { rise: 0.3 }); plate(foot, [27.4, 30.6], [0.1, 1.9], { rise: 0.3, both: true });
  hull([[13.6, 4, 0.6, 1, 0, 29], [15.6, 6, 3.4, 1, 0, 29], [24.8, 6, 3.8, 1, 0, 29], [27, 4.4, 1.6, 1, 0, 29]], { section: 'block', paint: (z, s) => (Math.abs(s) < 1 ? 'dark' : 'patch') });
  const head = hull([[13.4, 5.6, 1.0, 1.0, 0, 34], [14.6, 7.2, 1.7, 1.7, 0, 34], [21.4, 7.2, 1.7, 1.7, 0, 34], [24, 5.2, 1.2, 1.3, 0, 34]], { section: 'block' });
  plate(head, [15, 21], [-0.95, 0.95], { rise: 0.8, paint: 'accent' });
  bl([10.6, 1.3, 0.8], [0, 34, 13.5], { both: false }); pair((s) => { for (const x of [1.05, 3.15, 4.9]) bl([x > 4 ? 1.1 : 1.8, 0.95, 0.5], [s * x, 34, 13], { paint: 'lamp', both: false }); });
  detail(() => { panes(b, [7.35, 34.1, 16.2], [7.35, 34.1, 20.4], 3, [1.5, 0.8], 'lamp'); panes(b, [6.15, 30.4, 16.6], [6.15, 30.4, 23.8], 4, [1.1, 0.8], 'lamp'); });
  // Its funnels, raked back, hot inside.
  pair((s) => { beam(b, [[s * 9.8, 23, 23], [s * 9.8, 31, 26]], [[3.2, 5], [2.8, 4]], { paint: 'body', side: [1, 0, 0] }); beam(b, [[s * 9.8, 28.4, 25], [s * 9.8, 29.9, 25.6]], [[3.7, 5], [3.6, 4.8]], { paint: 'accent', side: [1, 0, 0] }); bl([1.8, 0.4, 2.6], [s * 9.8, 31.1, 26.1], { paint: 'lamp', both: false, rot: [0.35, 0, 0] }); });
  // Masts and a dish.
  rod([-2.6, 35, 20], [-2.6, 44.6, 22], 0.26, { paint: 'metal', seg: 5 }); rod([0.6, 35, 21], [0.6, 41, 22.4], 0.2, { paint: 'metal', seg: 4 });
  detail(() => { bl([5, 0.3, 0.3], [-2.6, 40.4, 21.2], { paint: 'metal', both: false }); bl([3, 0.3, 0.3], [-2.6, 42.4, 21.6], { paint: 'metal', both: false }); bl([0.7, 0.7, 0.7], [-2.6, 44.7, 22], { paint: 'lamp', both: false }); dish(b, [3.8, 38.2, 18.6], 2, 2.6); grille(b, [5, 1.4], [0, 30, 27.1], { rot: [0, Math.PI], slats: 3 }); });
}

/** The armour of its hull: a dark frame, courses of plate over it with the frame showing between, orange ribs, lit bays low down its flanks. */
function armour(b) {
  const { box, bl, hull, plate, hose, pair, detail, rod } = b;
  const h = hull([[Z, WIDE, TOP, DEEP, 0, MID], [27, WIDE, TOP, DEEP, 0, MID], [33.5, 15.6, 9.6, 8.8, 0, 12.2], [39, 11.4, 7.6, 6.4, 0, 12.8]], { section: SECTION, ends: [null, 'dark'], paint: under(b, 4, 5) });
  const course = (s0, s1, runs, o = {}) => { for (const [z0, z1, paint = 'body'] of runs) plate(h, [z0, z1], [s0, s1], { rise: 0.32, lift: 0.6, both: true, paint, ...o }); };
  course(0.05, 0.97, [[-20.4, -12.6], [-12.2, 1.4], [1.8, 9.2], [31, 38.4]]);
  course(1.04, 1.96, [[-20.4, -15], [-14.6, -6.2], [-5.8, 1.4, 'patch'], [1.8, 9], [9.4, 16], [16.4, 26.8], [27.3, 33.2], [33.7, 38.6, 'patch']]);
  course(2.04, 2.96, [[-20.4, -17.6], [-4.4, 4.6], [5, 12], [12.4, 20], [20.4, 26.8], [27.3, 33.2], [33.7, 38.4]]);
  course(3.06, 3.95, [[-12, -4.8], [12.4, 19], [19.4, 26.8], [33.7, 38]], { lift: 0.4 });
  course(4.05, 4.96, [[-11.8, -3.4, 'patch'], [-3, 6, 'patch'], [6.4, 15, 'patch'], [15.4, 26.4, 'patch']], { lift: 0.4 });
  for (const z of [-4.6, 11.6]) plate(h, [z, z + 1.1], [2.02, 4.4], { rise: 1.0, both: true, paint: 'accent' });
  // The rim of its mouth, heavy, and the plate its two jaws shut against.
  const rim = 1.25;
  hull([[Z - 0.6, WIDE + 0.4, TOP + 0.4, DEEP + 0.2, 0, MID], [Z - 0.1, WIDE + rim, TOP + rim, DEEP + 0.9, 0, MID], [Z + 2.4, WIDE + rim, TOP + rim, DEEP + 0.9, 0, MID], [Z + 3.1, WIDE, TOP, DEEP, 0, MID]], { section: SECTION, ends: [null, null], paint: (z, s) => (Math.abs(s) > 5 ? 'dark' : 'accent') });
  const lip = OUT.map(([x, y]) => [(x * (WIDE + 0.4)) / WIDE, y + (y > MID ? 0.4 : -0.2)]), inner = [[0, HIGH], [7.2, HIGH], [IN, 15.4], [IN, 9.8], [IN, FLOOR], [IN, FLOOR], [0, FLOOR]];
  pair((s) => faces(b, lip.slice(1).map((p, i) => { const q = [lip[i], p, inner[i + 1], inner[i]].map(([x, y]) => [s * x, y, Z - 0.55]); return s > 0 ? q : q.toReversed(); }), 'dark'));
  bl([2.6, 5, 4], [17.4, 18.4, Z + 2.4], { paint: 'patch', cut: 0.6 }); // what its hinges hang from
  // Lit bays low down its flanks, and lamps along them.
  for (const z of [-1.2, 3.6, 8.4]) grille(b, [3.7, 3.6], [16.6, 8.7, z], { rot: [-0.21, -Math.PI / 2] });
  detail(() => panes(b, [16.75, 15, -3], [16.75, 15, 3.4], 4, [1.1, 0.7], 'lamp', [0.26, -Math.PI / 2]));
  // The cheek guns' sponsons.
  hull([[-19, 1.6, 1.6, 2, 18.2, 12.6], [-16.6, 4.4, 2.9, 3.4, 18.6, 12.6], [-6.4, 4.4, 2.9, 3.4, 18.6, 12.6], [-3.4, 1.8, 1.6, 1.6, 17.6, 12.6]], { section: 'block', both: true });
  detail(() => { facing(b, [23.12, 12.4, -11.5], RIGHT, (put) => put(NUMBER.map(([w, h, x, y]) => quad(w, h, -x, y)), 'mark')); });
  // Down its back: the roof gun's stand, a duct each side of it to the bridge, hatches.
  hull([[-11.4, 5.4, 0.4, 0.8, 0, 23.4], [-9.4, 6.4, 1.3, 0.8, 0, 23.4], [1.6, 6.4, 1.3, 0.8, 0, 23.4], [3.4, 5.4, 0.4, 0.8, 0, 23.4]], { section: 'block' });
  detail(() => {
    hose([[7.6, 23.9, -19], [7.6, 24.2, -12], [7.6, 24.2, 6], [6.4, 24.6, 12]], 0.5, { paint: 'metal', n: 4 }); hose([[8.9, 23.7, -17], [8.9, 23.9, 4], [9.6, 23.6, 20]], 0.34, { paint: 'dark', n: 4 });
    for (const [x, z, w, l, paint] of [[2.8, -17.2, 3, 3.6, 'patch'], [2.4, 6.6, 2.2, 2.6, 'dark'], [12.4, -9.8, 2, 3, 'dark'], [12.4, 5.2, 2, 3.4, 'patch'], [12.4, 20.4, 2.2, 4, 'dark']]) { const y = x < 9.8 ? 23.7 : 23.5 - (x - 9.8) * 0.89; bl([w, 0.6, l], [x, y, z], { paint, rot: x < 9.8 ? null : [0, 0, -0.73] }); }
    rod([14.2, 20, 7.6], [14.2, 20, 14.8], 0.2, { paint: 'metal', both: true, seg: 4 });
  });
  // Its belly: a keel, ribs, lamps to land by.
  bl([5, 0.7, 44], [0, 1.6, 4], { both: false, paint: 'patch' });
  detail(() => { for (const z of [-18, -8, 2, 12, 22]) bl([23, 0.5, 1.4], [0, 1.7, z], { both: false, paint: 'body' }); panes(b, [8.4, 1.7, -13], [8.4, 1.7, 17], 4, [2.2, 1.2], 'lamp', [-Math.PI / 2, 0]); });
  // Its stern: two bells of its own in a block, and a lit seam over them.
  box([19, 11, 4], [0, 12.6, 39.4], { cut: 0.9, tail: [0.9, 0.86] }); bl([20, 2.2, 2.6], [0, 17, 39.6], { paint: 'accent', both: false });
  b.bell([4.6, 12, 43.6], 3.5, 3.9, { ring: 'square', still: true });
  detail(() => panes(b, [2.4, 17, 41], [8, 17, 41], 3, [2, 0.8], 'lamp', [0, Math.PI]));
}

/** Kit `k` with the panels on its flat pieces (groundparts.js, laid small for a gun on the ground) as large as those on its hulls. */
const broad = (k) => ({ ...k, other(g, paint) { const { array } = g.attributes.uv; array.forEach((v, i) => { array[i] = v * 0.4; }); k.other(g, paint); } });

function jaws(k) {
  k.measured(UNIT, FOOT, () => { const b = bench(broad(k)); armour(b); hold(b); upperJaw(b); lowerJaw(b); engines(b); legs(b); bridge(b); GUNS.forEach((_, n) => twinGun(b, n)); });
}

const over = ([x, y, z]) => [x, y - FOOT, z], drawn = (p) => over(p).map((v) => v / UNIT);
/** Boxes (a middle and half sizes), those off the middle line on both sides of it. */
const boxes = (list) => list.flatMap(([x, y, z, ...half]) => (x ? [1, -1] : [1]).map((s) => [...over([s * x, y, z]), ...half]));
const freeze = (v) => { Object.values(v).forEach((x) => { if (x && typeof x === 'object') freeze(x); }); return Object.freeze(v); };

/**
 * What each navy's is, about its middle, in the world's units, but its `soot` and `flame`, which are in its drawing's:
 * `reach`: how far from its middle it goes. `guns`: in the order of the state's `turrets`, the last two fired as a pair:
 * where each turns, where its barrels hinge, how far it turns (to its left) and lifts (radians), its muzzles.
 * `hold`: `floor` how high its floor is, `wide` and `high` the room over it; `places` where what it carries stands, the
 * first out first: three vehicles, or one stalker, folded up; `way` the line each drives out by, from the lip of its floor down its ramp and on along the ground.
 * `solids`: boxes, `[x, y, z, half x, half y, half z]`: the hull's own, and those of its jaws and engines as it flies and as it stands open.
 * `targets`: what can be shot off it: the moving parts that come away (kit.js pieceOf, motion.js hide), and where and how wide the hull is torn there.
 * `breaks`: how far along it its hull comes apart as it dies. `soot`: where it is blackened (render/worn.js).
 */
export const DROPSHIPS = freeze({
  hegemony: {
    draw: jaws, foot: FOOT, reach: 45, flame: 13 / UNIT,
    guns: GUNS.map(({ at, u, yaw, pitch }) => ({ at: over(at), hinge: over([at[0], at[1] + HUNG[0] * u, at[2] + HUNG[1] * u]), yaw, pitch, muzzles: [-APART, APART].map((e) => over([at[0] + e * u, at[1] + HUNG[0] * u, at[2] - LONG * u])) })),
    hold: {
      floor: FLOOR - FOOT, wide: 2 * IN, high: HIGH - FLOOR,
      places: { three: [-15.8, 2.7, 19.95].map((z) => over([0, FLOOR, z])), stalker: [over([0, FLOOR, 1])] },
      way: [[0, FLOOR, Z], [0, LIP, TIP], [0, 0, TIP - 2], [0, 0, TIP - 20]].map(over),
    },
    solids: {
      hull: boxes([[0, 12.4, 1.5, 17, 10.6, 25.5], [0, 12.6, 35.2, 14, 8.6, 8.4], [0, 29.4, 20.6, 8.6, 6.6, 10.6], [0, 27.4, -4, 4.4, 3.2, 5.4], [20, 12.6, -11.2, 3.1, 3.3, 7.8], [19.6, 19.2, -11, 3.2, 3, 4.6]]),
      flying: boxes([[0, 14.6, -28.5, 16.4, 9.2, 4.6], [0, 14.4, -37.6, 13.6, 6.4, 5], [24, 15.4, 17, 6.4, 7.6, 13]]),
      landed: boxes([[0, 1.4, -32.6, 9.2, 1.4, 9], [11.1, 2.8, -32.6, 2.2, 2.8, 9], [0, 24.4, -29.4, 16.4, 4.4, 5.4], [0, 27.4, -38.8, 12.6, 5, 4.2], [12, 16.6, -29, 2.2, 5.6, 5], [24, 15.4, 17, 6.4, 13, 7.8], [14.6, 1.6, -17, 3.6, 1.6, 4.4], [13, 1.6, 32, 3.6, 1.6, 4.4]]),
    },
    targets: {
      jaw: { takes: ['upper-jaw', 'lower-jaw'], at: over([0, 12, Z]), wide: 12 },
      engine: { takes: ['engine'], at: over([PIN, 15.4, 17]), wide: 7 }, 'engine-left': { takes: ['engine-left'], at: over([-PIN, 15.4, 17]), wide: 7 },
      ...Object.fromEntries(GUNS.map(({ at, u }, n) => [`gun${n}`, { takes: [`turret${n}`], at: over(at), wide: 5 * u }])),
    },
    breaks: [-8, 13],
    soot: [
      ...[-1.2, 3.6, 8.4].map((z) => ({ at: drawn([16.8, 10.6, z]), r: 0.55, along: [0, 1, 0.5], long: 1.5, dark: 0.6 })), { at: drawn([9.8, 30, 25.6]), r: 0.7, along: [0, -1, 0.3], long: 1.6, dark: 0.7 },
      { at: drawn([14, 6, Z]), r: 1.1, dark: 0.4 }, { at: drawn([9, 23.4, -14]), r: 1.4, scuff: 0.6 }, { at: drawn([0, 24, 6]), r: 1.2, scuff: 0.5 },
    ],
  },
});
