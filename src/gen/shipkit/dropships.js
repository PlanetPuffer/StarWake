// The navies' dropships, that bring the attackers' vehicles down to your base (docs/mockups/dropship-look): the
// Hegemony's, Jaws, a heavy armoured hull that is all hold, its whole front a mouth whose lower jaw is the ramp; and the
// Compact's, two hulls with an open deck winched down between them, lifted by a ringed fan at each corner.
// Drawn in the world's units, forward -z, as it stands landed, the ground at 0; its middle, what the sim flies, is FOOT
// over that, and all the data here but the drawing is about that middle. One dial, `act` (0 flying, 1 landed and open),
// stands its engines on end, lets down its legs, then opens it (see STAGES); the Compact's fans turn by `spin` (radians).
// `turrets` are its guns in order: Jaws' on its roof, its right and its left cheek; the Compact's the right and the left of its roof.
import { bench, dish, ease, posed } from './vehicleparts.js';
import { beam, faces, slab, solid, stand } from './groundparts.js';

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

/** Its guns, in the order of the state's `turrets`: where each turns, how big it is (`u`), and how far it can turn (radians, to its left) and lift; by its `u`, how far ahead its muzzles are, how far off its middle, and where its barrels hinge ([y, z]). */
const TWIN = { long: 10.4, apart: 1.45, hung: [1.7, -1.5] };
const GUNS = [
  { ...TWIN, at: [0, 25.2, -4], u: 1.2, yaw: [-2.5, 2.5], pitch: [-0.06, 1.2] },
  { ...TWIN, at: [19.6, 17.2, -11], u: 0.95, yaw: [-1.9, 0.12], pitch: [-0.2, 0.9] },
  { ...TWIN, at: [-19.6, 17.2, -11], u: 0.95, yaw: [-0.12, 1.9], pitch: [-0.2, 0.9] },
];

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
});
/** What is under a hull's courses of plate: a dark frame, which shows between them; far off, where they are not drawn, the plate itself down to station `skirt` and the skirt under it to station `belly`. */
const under = (b, skirt, belly = skirt) => (b.fine ? 'dark' : (_, s) => (Math.abs(s) < skirt ? 'body' : Math.abs(s) < belly ? 'patch' : 'dark'));

/** A course of armour on hull `h` between two of its stations: `runs` of [from z, to z, paint], each lapped like a tile, on both sides of the ship. */
const courses = (b, h, s0, s1, runs, o = {}) => { for (const [z0, z1, paint = 'body'] of runs) b.plate(h, [z0, z1], [s0, s1], { rise: 0.32, lift: 0.6, both: true, paint, ...o }); };
/** Its number, painted 3.4 high: bars [w, h] at [x along the line it is read, y]. */
const NUMBER = [[2, 0.6, -1.6, 1.4], [2, 0.6, -1.6, 0], [2, 0.6, -1.6, -1.4], [0.6, 1.4, -0.9, 0.7], [0.6, 1.4, -2.3, -0.7], [2, 0.6, 1.5, 1.4], [0.6, 3.4, 2.2, 0]];

const held = ([least, most], v) => Math.max(least, Math.min(most, v));
/** Gun `n` of either ship, `gun` of its list: `house` draws what turns, `barrels` what lifts in it and runs back as they fire. */
function mount(b, { at: [x, y, z], u, yaw, pitch, hung: [hy, hz] }, n, house, barrels) {
  b.move([x, y, z], posed((turn, _, s) => { turn[1] = held(yaw, s.turrets[n].yaw); }), () => {
    house();
    b.move([x, y + hy * u, z + hz * u], posed((turn, slide, s) => { turn[0] = held(pitch, s.turrets[n].pitch); slide[2] = (1.5 * u * s.turrets[n].kick) / UNIT; }), barrels);
  }, { far: true, name: `turret${n}` });
}
/** A twin gun: a slab of a house on an orange ring, two square barrels that run back as they fire. */
function twinGun(b, n) {
  const { bl, barrel, drum, rod, plate } = b, { at: [x, y, z], u, hung: [hy], long, apart } = GUNS[n], o = { both: false };
  drum([x, 0], [[-1.5 * u, 3.9 * u, 3.9 * u, 'dark'], [-0.3 * u, 3.5 * u, 3.5 * u, 'accent'], [0.3 * u, 3.2 * u, 3.2 * u, 'dark'], [0.3 * u, 0.001, 0.001, 'dark']], { seg: 14, both: false, stand: [y, z] });
  mount(b, GUNS[n], n, () => {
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
  }, () => {
    bl([4.7 * u, 1.5 * u, 1.7 * u], [x, y + hy * u, z - 2.0 * u], { ...o, cut: 0.35 * u });
    for (const e of [-1, 1]) {
      const X = x + e * apart * u, Y = y + hy * u, block = (from, to, w, paint) => bl([w * u, w * u, (from - to) * u], [X, Y, z - ((from + to) / 2) * u], { ...o, paint });
      if (b.fine) barrel([X, Y], z - long * u, z - 2.2 * u, [[0, 0.88 * u, 'accent'], [0.15, 0.88 * u, 'dark'], [0.16, 0.56 * u, 'metal'], [0.52, 0.6 * u, 'body'], [0.53, 0.94 * u, 'body'], [1, 1.02 * u, 'dark']], 0.44 * u, { ...o, ring: 'square', glow: 'soot', deep: 1.2 * u });
      else { block(long, 9.2, 1.7, 'accent'); block(9.2, 6, 1.1, 'metal'); block(6, 2.2, 1.9, 'body'); }
    }
  });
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

const UP = 3.7; // how far a leg is drawn up as it flies
/** A leg at [x, z] and on the other side: a great pad let down out of the housing drawn round it. */
function leg(b, [x, z]) {
  const { bl, move, rod, detail } = b;
  move([x, 6, z], posed((_, slide, s) => { slide[1] = (UP * (1 - stood(s))) / UNIT; }), () => {
    bl([7, 1.1, 8.6], [x, 0.55, z], { cut: 0.4 }); bl([5.4, 0.9, 6.6], [x, 1.4, z], { paint: 'accent' });
    bl([3.2, 6, 3.4], [x, 4.2, z], { paint: 'patch' });
    detail(() => { for (const e of [-1, 1]) rod([x, 1.5, z + e * 2.8], [x, 6.6, z + e * 2.1], 0.42, { paint: 'metal', both: true, seg: 5 }); });
  });
}
/** Its four legs, each in an armoured housing at a corner. */
function legs(b) {
  for (const [x, z] of [[14.6, -17], [13, 32]]) {
    b.bl([6.4, 8.4, 9.4], [x, 7.9, z], { paint: 'body', cut: 1.3 }); b.bl([6.9, 1.3, 7.4], [x, 8.4, z], { paint: 'accent' });
    leg(b, [x, z]);
    b.detail(() => panes(b, [x + 3.3, 5.9, z], [x + 3.3, 5.9, z], 1, [2.6, 0.8], 'lamp'));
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
  const course = (s0, s1, runs, o) => courses(b, h, s0, s1, runs, o);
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

// ---------- the Compact's: two hulls, a roof of girders across them, a deck winched down between, ringed fans outside ----------
const RAFT = { deck: 1.5, lift: 5.6, half: 20.2, front: -14, back: 11, tip: -19.8, lip: 0.5 }; // its deck: how high it is let down, how far it is drawn up, its edges, and the end of the flap before it
const CABLE = 19.65, GIRDERS = [-9, 4.8], REEVED = 2.4;                                           // its cables: how far out, by which girders, and how far before and behind each
const HULL = [[0, 1], [0.52, 1], [0.84, 0.66], [1, 0.02], [0.92, -0.5], [0.52, -1], [0, -1]];    // a broad shouldered hull with a chine down each flank
/** Its fans on the right: the middle of each and its ring's size; it tilts about the end of its arm, on its own middle line. */
const FANS = [
  { name: 'fan', at: [35.9, 17.5, 15], r: 8.5, deep: 6.8, blades: 7, burns: true },
  { name: 'fore-fan', at: [38.9, 14.6, -9], r: 6, deep: 5, blades: 6 },
];
const armEnd = ({ at: [x], r }) => x - r - 1;
const LANCE = { long: 11.4, apart: 1.3, hung: [1.55, -1.3], u: 1.15, pitch: [-0.2, 1.2] };
const ROOF_GUNS = [{ ...LANCE, at: [13, 30.9, -7.4], yaw: [-2.5, 0.75] }, { ...LANCE, at: [-13, 30.9, -7.4], yaw: [-0.75, 2.5] }]; // each kept from turning into the house between them

/** A girder through `pts`, [wide, deep] at each: a dark core, and lengths of armour over it, [from, to, paint] in shares of its way, the core showing between them. */
function sleeve(b, pts, sizes, lengths, o = {}) {
  const n = pts.length - 1, at = (t) => { const k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k; return [pts, sizes].map((l) => l[k].map((v, i) => v + (l[k + 1][i] - v) * f)); };
  if (b.fine) beam(b, pts, sizes.map(([w, d]) => [w - 0.8, d - 0.8]), o); else lengths = [[0, 1], ...lengths.filter(([, , paint]) => paint === 'accent')];
  for (const [from, to, paint = 'body'] of lengths) {
    const all = [from, ...pts.map((_, i) => i / n).filter((t) => t > from + 0.01 && t < to - 0.01), to].map(at), grow = !b.fine && paint === 'accent' ? 0.3 : 0;
    beam(b, all.map(([p]) => p), all.map(([, [w, d]]) => [w + grow, d + grow]), { paint, ends: [paint, paint], ...o });
  }
}
/** `n` small lit windows [w, h] along hull `h` from z0 to z1 at station `s`, each lying on its skin, on both sides of the ship. */
const windows = (b, h, [z0, z1], n, s, size, paint = 'lamp', off = 0.4) => b.detail(() => {
  for (let i = 0; i < n; i++) {
    const z = z0 + ((z1 - z0) * i) / (n - 1 || 1), [p, q, o] = [h.at(z, s, off), h.at(z, s - 0.05, off), h.at(z, s + 0.05, off)], u = [o[0] - q[0], o[1] - q[1]], way = Math.sign(s), out = [-u[1] * way, u[0] * way];
    facing(b, p, [Math.atan2(out[1], Math.abs(out[0])), out[0] > 0 ? -Math.PI / 2 : Math.PI / 2], (put) => put([quad(...size)], paint));
  }
});

/** One of its fans and its mirror image: a ring in armoured lengths, lit round its mouth, its blades turning before a hub with a fire in it; it lies back to fly and flat to land. */
function fan(b, { name, at: [x, y, z], r, deep: d, blades, burns = false }) {
  const { move, hull, plate, drum, bl, rod, pair } = b, hx = armEnd({ at: [x], r }), half = b.fine ? 8 : 4, third = half / 3, round = Array.from({ length: half + 1 }, (_, i) => [Math.sin((Math.PI * i) / half), Math.cos((Math.PI * i) / half)]);
  const ring = (zz, q, paint) => [z + zz * d, q * r, q * r, paint];
  move([hx, y, z], posed((turn, _, s) => { turn[0] = (Math.PI / 2) * tilted(s) - 0.1 * s.pitch; }), () => {
    const h = hull([[-0.36, 0.95], [0.3, 0.95], [0.5, 0.86]].map(([q, w]) => [z + q * d, w * r, w * r, w * r, x, y]), { section: round, both: true, ends: [null, null], paint: b.fine ? 'dark' : 'body' });
    drum([x, y], [...(b.fine ? [ring(0.5, 0.86, 'dark'), ring(0.5, 0.78, 'lamp'), ring(0.36, 0.8, 'dark')] : [ring(0.5, 0.86, 'dark')]), ring(-0.24, 0.82, 'accent'), ring(-0.5, 0.9, 'accent'), ring(-0.36, 0.95, 'accent')], { seg: 2 * half });
    for (const s of [0, third, 2 * third]) for (const e of [0.06 + s, 0.06 - s - third]) plate(h, [z - 0.33 * d, z + 0.24 * d], [e, e + third - 0.12], { rise: 0.05 * r, lift: 0.04 * r, both: true });
    // Its hub: a pod behind the blades on four vanes, a fire or a lamp in its tail.
    drum([x, y], [ring(-0.05, 0.23, 'body'), ring(0.46, 0.17, burns ? 'dark' : 'lamp'), ring(0.46, 0.001, 'dark')], { seg: 8 });
    if (burns) b.bell([x, y, z + d * 0.7], r * 0.2, r * 0.2, { ring: 'square', still: true });
    if (b.fine) pair((e) => { for (let i = 0; i < 3; i++) { const a = 0.55 + (i * 2 * Math.PI) / 3, [u, v] = [Math.cos(a), Math.sin(a)]; beam(b, [0.2, 0.82].map((q) => [e * (x + u * r * q), y + v * r * q, z + d * 0.18]), [[d * 0.26, r * 0.05], [d * 0.2, r * 0.05]], { paint: 'dark', side: [0, 0, 1], ends: [null, null] }); } });
    // What holds it to its arm, and a lamp at its far side.
    if (b.fine) rod([hx, y, z], [x - r + 0.4, y, z], r * 0.24, { paint: 'accent', both: true, seg: 8 }); bl([r * 0.17, r * 0.62, d * 0.72], [x - r * 1.01, y, z], { paint: 'patch', cut: 0.35 });
    bl([0.6, r * 0.2, d * 0.44], [x + r * 1.0, y, z - d * 0.06], { paint: 'accent' });
    move([x, y, z - d * 0.16], posed((turn, _, s) => { turn[2] = s.spin; }), () => {
      drum([x, y], b.fine ? [ring(-0.44, 0.001, 'accent'), ring(-0.32, 0.12, 'metal'), ring(-0.06, 0.225, 'dark')] : [ring(-0.44, 0.001, 'accent'), ring(-0.06, 0.225, 'dark')], { seg: 8 });
      // A blade is broad and swept back like a sickle, laid flatter toward its tip, which is blue.
      const stations = [[0.18, 0, 0.18, 0.95], [0.56, 0.1, 0.27, 0.6], [0.77, -0.04, 0.18, 0.45]].filter((_, i) => b.fine || i !== 1), n = b.fine ? blades : 5;
      pair((e) => { for (let i = 0; i < n; i++) solid(b, stations.map(([q, sweep, chord, lean]) => {
        const a = (i * 2 * Math.PI) / n + sweep, [c, s] = [Math.cos(a), Math.sin(a)], [cl, sl] = [Math.cos(lean), Math.sin(lean)];
        return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, t]) => { const f = (m * chord * r) / 2, g = t * 0.016 * r, w = f * cl - g * sl; return [e * (x + c * q * r - s * w), y + s * q * r + c * w, z - d * 0.16 + f * sl + g * cl]; });
      }), { paint: (band) => (band ? 'accent' : 'body'), ends: [null, b.fine ? 'accent' : null] }); });
    }, {});
  }, { far: true, name });
}

/** The arm each fan stands on: a stub wing out of the hull, its end a socket with its lines torn off short, which shows once the fan has gone. */
function arms(b) {
  const { wing, rod, bl, pair, detail } = b;
  for (const [f, x, y, thick, reach] of [[FANS[0], 21.4, 15, 5, 5], [FANS[1], 28, 13.4, 4, 3.9]]) {
    const hx = armEnd(f), [, fy, z] = f.at, R = f.r * 0.24;
    wing([[x, y, z - reach - 1, z + reach + 1, thick], [hx - 0.7, fy, z - reach * 0.62, z + reach * 0.7, thick * 0.8]], { paint: (_, c) => (c < 0.2 ? 'accent' : 'body'), tip: 'dark', section: [[0, 0], [0.2, 0.8], [0.6, 1], [1, 0.3], [1, -0.3], [0.5, -1], [0, 0]] });
    if (b.fine) rod([hx - 1.6, fy, z], [hx - 0.05, fy, z], R * 1.12, { paint: 'dark', both: true, seg: 8 });
    detail(() => { bl([0.3, R * 1.1, R * 1.1], [hx, fy, z], { paint: 'lamp' }); pair((s) => { for (const [dy, dz, l, r, paint] of [[0.6, 0.35, 1.3, 0.2, 'metal'], [-0.45, 0.6, 0.9, 0.13, 'accent'], [-0.15, -0.65, 1.2, 0.17, 'metal']]) b.stick([s * (hx - 0.2), fy + dy * R, z + dz * R], [s * (hx + l), fy + dy * R * 0.9, z + dz * R * 0.9], r * R, paint, r * R * 0.6, 4); }); });
  }
}

const NUMBER_14 = [[0.6, 3.4, -1.3, 0], [0.6, 1.9, 0.7, 0.75], [2.4, 0.6, 1.5, -0.4], [0.6, 3.4, 2.2, 0]];
/** Its two hulls: armour in courses over a dark frame, a prow in two halves with a light between them, drawn in at the waist for its fans. */
function hulls(b) {
  const { hull, plate, bl, pair, detail, fin } = b, both = { section: HULL, both: true };
  const LINES = [[-30.4, 5.1, 5.5, 4.6, 26.7, 10.1], [-24, 5.8, 7, 5.8, 26.8, 10.4], [-9, 4.9, 7, 5.8, 26.1, 10.4], [1, 5.4, 7.2, 5.8, 26.6, 10.4], [8.6, 3.9, 6.4, 5.4, 25, 10.6], [15, 3.7, 6.1, 4.8, 21.4, 11], [30, 3.5, 4.6, 3.7, 21.6, 12], [35.4, 2.8, 3.5, 2.9, 21.6, 12.4]];
  const h = hull(b.fine ? LINES : LINES.filter(([z]) => z !== 1 && z !== 30), { ...both, ends: [null, 'dark'], paint: under(b, 4, 5) });
  const course = (s0, s1, runs, o) => courses(b, h, s0, s1, runs, { rise: 0.28, lift: 0.45, ...o });
  course(-1.96, 1.96, [[-29.8, -24.8], [-21.2, -14.4], [-3.8, 4.6], [17.4, 30.6]]);
  course(2.04, 3.95, [[-29.8, -25.2], [-21, -14.6], [-14.2, -3.6], [-3.2, 6.6], [17.4, 30.6]]); course(-3.9, -2.04, [[-29.8, -21.4], [-21, -1], [-0.6, 11], [17.4, 30.6]], { rise: 0.2, lift: 0.3 });
  // One broad band of blue across each hull, raked back as it goes down; a narrow one by its tail.
  plate(h, [-24.4, -21.6], [-1.96, 2.96], { rise: 0.55, slant: 0.6, both: true, paint: 'accent' }); plate(h, [31.2, 32.6], [-2.96, 2.96], { rise: 0.6, both: true, paint: 'accent' });
  // The lit line under its chine, inside and out.
  for (const [run, s] of [[[-29, -16.4], 1], [[17.4, 30.4], 1], ...(b.fine ? [[[-29, -16], -1], [[0, 10], -1]] : [])]) plate(h, run, s > 0 ? [3.08, 3.2] : [-3.2, -3.08], { rise: 0.1, lift: 0.1, both: true, paint: 'lamp' });
  windows(b, h, [-29, -26.8], 3, 2.5, [0.8, 1], 'lamp', 0.62); windows(b, h, [-20.2, -15.6], 6, 1.6, [0.42, 1.3], 'soot', 0.56); windows(b, h, [19, 24], 5, 2.5, [0.7, 0.8], 'lamp', 0.62); windows(b, h, [-3, 3.6], 7, 1.5, [0.6, 0.7], 'lamp', 0.6);
  // Its prow: a beak over a chin, a thin line of light all round between them.
  pair((s) => slab(b, [[-35.4, 9.4], [-35.4, 8.6], [-29.9, 8.6], [-29.9, 9.4]], s * 26.4 - 3.4, s * 26.4 + 3.4, { paint: 'dark', ends: ['dark', 'dark'] }));
  const beak = hull([[-38, 1.5, 0.7, 0.8, 26, 10], [-36.6, 2.7, 2.1, 1, 26.1, 10.2], [-33.4, 4.4, 4.2, 1.1, 26.4, 10.3], [-30, 5.2, 5.4, 1.1, 26.7, 10.3]].filter((_, i) => b.fine || i !== 1), { ...both, ends: ['patch', null], paint: b.fine ? (z, s) => (z < -36.6 ? 'patch' : 'dark') : 'body' });
  for (const s of [[-1.97, 1.97], [2.03, 3.6], [-3.6, -2.03]]) plate(beak, [-36.5, -30.3], s, { rise: 0.26, lift: 0.42, both: true });
  hull([[-36.4, 1.5, 0.5, 0.8, 26.1, 8], [-34, 3.3, 0.7, 2, 26.3, 8], [-30, 4.9, 0.8, 3.5, 26.6, 8]].filter((_, i) => b.fine || i !== 1), { ...both, paint: (z, s) => (Math.abs(s) > 5 ? 'dark' : Math.abs(s) > 1 ? 'patch' : 'lamp'), ends: ['patch', null] });
  stand(b, [0, 14.2, -33.2], [0.62, 0, 0], () => { bl([6.2, 1.9, 0.9], [26.4, 0, 0.1]); for (const x of b.fine ? [-1.9, 0, 1.9] : [0]) bl([b.fine ? 1.6 : 5.4, 1, 0.5], [26.4 + x, 0, -0.35], { paint: 'lamp', both: true }); }); // the windows of its brow
  // Intakes in its shoulders before the great fans, a lit grille in each flank, its number.
  for (const z of b.fine ? [-19.6, -16.2] : []) grille(b, [2.7, 3.3], [32.75, 9, z], { rot: [-0.16, -Math.PI / 2, Math.PI], slats: 3 });
  detail(() => facing(b, h.at(27.4, 2.55, 0.64), [0.24, -Math.PI / 2 - 0.09], (put) => put(NUMBER_14.map(([w, t, x, y]) => quad(w * 0.8, t * 0.8, -x * 0.8, y * 0.8)), 'mark')));
  detail(() => { for (const [x, z, w, l] of [[27.6, -18.6, 2, 2.6], [28.4, 1.6, 1.8, 3], [21.6, 28.4, 2, 2.6]]) bl([w, 0.5, l], [x, h.at(z, 0)[1] + 0.5, z], { paint: 'dark' }); });
  // Its tail: a fin, and an engine of its own.
  fin([[0, -4.6], [9.4, 3], [11.4, 7.6], [4.6, 6.6], [0, 6]], 1.2, [21.8, 15.6, 25.4], 0.14, { paint: 'body', edge: 'accent' });
  b.bell([21.6, 12.4, 37.6], 2.7, 2.7, { ring: 'square', still: true });
  for (const [x, z] of [[26.8, -22.4], [21.7, 23]]) { slab(b, [[z - 7, 9.4], [z - 4.2, 4.6], [z + 4.2, 4.6], [z + 7.4, 9.4]], x - 3.2, x + 3.2); slab(b, [[z - 7, 9.4], [z - 4.2, 4.6], [z + 4.2, 4.6], [z + 7.4, 9.4]], -x - 3.2, -x + 3.2); bl([7, 1.2, 5], [x, 6.9, z], { paint: 'accent' }); leg(b, [x, z]); }
}

/** What crosses between the hulls: at each girder two armoured shoulders and an open truss, a winch at each end of it that its cables run up into; braces between, plates over them. */
function roof(b) {
  const { bl, pair, detail, rod } = b, LOW_Y = 23.6, HIGH_Y = 28.2, LONGWAYS = { side: [1, 0, 0] };
  for (const z of GIRDERS) {
    pair((s) => {
      const p = (x, y, q = z) => [s * x, y, q];
      sleeve(b, [p(26.4, 14.6), p(25.8, 20.6), p(21, 26.8)], [[6.9, 6], [6.6, 5.4], [6.2, 4.8]], [[0.1, 0.3], [0.34, 0.62], [0.66, 0.74, 'accent'], [0.78, 1]]);
      if (b.fine) for (const e of [-2.2, 2.2]) beam(b, [p(28.85, 17, z + e), p(28.5, 20.6, z + e)], [[0.6, 0.6], [0.6, 0.6]], { paint: 'lamp', ends: ['lamp', 'lamp'] });
      // The truss: a chord over and one under, and between them struts leaning each way.
      if (b.fine) beam(b, [p(18, LOW_Y), p(0, LOW_Y)], [[3, 1.5], [3, 1.5]], { ends: [null, null], paint: 'patch' }); sleeve(b, [p(18, HIGH_Y), p(0, HIGH_Y)], [[4.2, 1.9], [4.2, 1.9]], [[0, 0.42], [0.46, 1]]);
      for (let i = 0; i < 3; i++) { const x = 17.6 - i * 5.8; if (b.fine) beam(b, [p(x, LOW_Y), p(x - 2.9, HIGH_Y - 0.4)], [[1.3, 0.9], [1.3, 0.9]], { paint: 'metal', ends: [null, null] }); beam(b, [p(x - 2.9, HIGH_Y - 0.4), p(x - 5.8, LOW_Y)], [[2.4, 1], [2.4, 1]], { paint: 'patch', ends: [null, null] }); }
    });
    panes(b, [3, LOW_Y - 0.8, z], [15, LOW_Y - 0.8, z], 3, [2.6, 1], 'lamp', [-Math.PI / 2, 0]);
    // The winch: its house on the end of the girder, a drum through it, lit collars under it where its cables come up.
    bl([5.2, 6.6, 8.2], [20.1, 26.4, z], { cut: 0.9, paint: 'body' }); if (b.fine) rod([16.9, 27.6, z], [23.4, 27.6, z], 1.9, { paint: 'dark', both: true, seg: 10 }); detail(() => { bl([6.9, 1.1, 1.1], [20.1, 27.6, z], { paint: 'accent' }); for (const e of [-REEVED, REEVED]) bl([1.6, 0.4, 1.6], [CABLE, 22.2, z + e], { paint: 'lamp' }); });
    bl([2.6, 1.2, 7], [CABLE, 22.9, z], { paint: 'accent' });
  }
  pair((s) => {
    const p = (x, y, z) => [s * x, y, z], [f, a] = GIRDERS;
    for (const x of [8.4, 20.1]) beam(b, [p(x, 25.6, f + 1), p(x, 25.6, a - 1)], [[2.4, 2.8], [2.4, 2.8]], LONGWAYS);
    if (b.fine) for (const [x0, x1] of [[9.4, 18.8], [18.8, 9.4]]) beam(b, [p(x0, 24.6 + (x0 > 10) * 0.4, f + 2), p(x1, 24.6 + (x0 > 10) * 0.4, a - 2)], [[0.9, 0.7], [0.9, 0.7]], { paint: 'dark', ...LONGWAYS });
    // From its back girder down to the hulls' tails, and a brace between them.
    sleeve(b, [p(6, 26.2, 6), p(9, 24.6, 19), p(18.6, 17.4, 27)], [[3.2, 2.4], [3, 2.4], [3.4, 2.4]], [[0.06, 0.4], [0.44, 0.56, 'accent'], [0.6, 1]], LONGWAYS);
    sleeve(b, [p(20.4, 15, 28.4), p(14, 18.2, 28.4), p(0, 18.6, 28.4)], [[5.2, 3.4], [4.4, 2.6], [4.4, 2.6]], [[0, 0.56], [0.6, 1]]);
  });
  // Armour laid over it from the gun decks back, open truss before and behind.
  for (const [z0, z1] of b.fine ? [[-3.6, -0.6], [-0.2, 2.6]] : [[-3.6, 2.6]]) bl([10, 0.9, z1 - z0], [13.6, 28.5, (z0 + z1) / 2], { cut: b.fine ? 0.3 : 0, paint: 'body' });
  detail(() => { bl([2.4, 0.5, 1.8], [11.4, 29.1, -2], { paint: 'patch' }); bl([3, 0.4, 1.2], [15.4, 29.1, 1.1], { paint: 'dark' }); panes(b, [2, 18.6, 30.7], [11, 18.5, 30.7], 4, [1.5, 0.8], 'lamp', [0, Math.PI]); });
  // What each gun stands on: a deck on the front girder.
  for (const { at: [x, y, z] } of ROOF_GUNS.slice(0, 1)) { bl([9.6, 2.2, 10], [x, y - 2.6, z], { paint: 'body', cut: 0.7 }); bl([10.2, 0.8, 5], [x, y - 2.5, z], { paint: 'accent' }); }
}

/** The house along the middle of its roof: a long low hull with a slit of windows before and masts behind. */
function house(b) {
  const { hull, plate, bl, rod, detail } = b;
  const h = hull([[-22.6, 1.6, 0.6, 0.6, 0, 27.2], [-20.4, 3.6, 1.6, 1.4, 0, 27.4], [-13.4, 5.8, 3, 2.4, 0, 27.6], [7, 6.2, 4, 2.6, 0, 27.8], [14, 5, 3.2, 2.2, 0, 27.6], [19.4, 3.2, 2, 1.6, 0, 27.4]], { section: HULL, paint: under(b, 4, 5), ends: ['patch', 'dark'] });
  const course = (s0, s1, runs, o) => courses(b, h, s0, s1, runs, { rise: 0.24, lift: 0.4, ...o });
  courses(b, h, -1.96, 1.96, [[-22, -17.4], [-8.2, -1], [-0.6, 6.4], [9, 18.8]], { both: false, rise: 0.24, lift: 0.4 }); course(2.04, 3.8, [[-22, -9], [-8.6, 6.4], [9, 18.8]]);
  plate(h, [6.8, 8.6], [-2.94, 2.94], { rise: 0.5, paint: 'accent' }); for (const s of [[3.9, 4.1], [-4.1, -3.9]]) plate(h, [-20, -11], s, { rise: 0.16, paint: 'lamp' });
  // Its bridge: a dark face with a row of windows, under a brow.
  stand(b, [0, 30.1, -13], [0.5, 0, 0], () => { bl([8.2, 2.3, 1.4], [0, 0, 0.3], { both: false, top: [0.86, 1] }); }); stand(b, [0, 30.1, -13], [0.5, 0, 0], () => { for (const x of [-3, -1, 1, 3]) bl([1.7, 1.1, 0.5], [x, 0, -0.4], { paint: 'lamp', both: false }); });
  slab(b, [[-13.4, 30.9], [-12.4, 31.9], [-6, 32], [-6, 31]], -4.6, 4.6); windows(b, h, [-6, 4], 6, 1.5, [0.9, 0.7], 'lamp', 0.56);
  detail(() => { bl([2, 1.2, 3.4], [2, 32.3, 3.4], { paint: 'patch', cut: 0.3 }); bl([2.6, 0.8, 2.6], [0, 32.2, -2.4], { paint: 'dark', both: false }); });
  rod([-2, 31, 9], [-2, 41.6, 11.4], 0.26, { paint: 'metal', seg: 5 }); rod([0.8, 31, 10.4], [0.8, 38, 12], 0.2, { paint: 'metal', seg: 4 });
  detail(() => { bl([4.4, 0.3, 0.3], [-2, 37.4, 10.4], { paint: 'metal', both: false }); bl([0.7, 0.7, 0.7], [-2, 41.7, 11.4], { paint: 'lamp', both: false }); });
}

/** Its deck, hung on cables of light at its two edges: treads, lanes, a lit rim, and a flap before it that folds up as it rises. */
function deck(b) {
  const { deck: Y, lift, half, front, back, tip, lip } = RAFT, { bl, move, pair, detail } = b;
  const outline = (d) => [[-half + 2 - d, front - d], [half - 2 + d, front - d], [half + d, front + 2 - d], [half + d, back - 2 + d], [half - 2 + d, back + d], [-half + 2 - d, back + d], [-half - d, back - 2 + d], [-half - d, front + 2 - d]];
  move([0, Y, 0], posed((_, slide, s) => { slide[1] = (lift * (1 - ease(opened(s), 0, 0.8))) / UNIT; }), () => {
    b.sheet(outline(-0.3), Y - 0.35, 0.7, { paint: 'patch', edge: 'body' }); b.sheet(outline(0), Y - 0.85, 0.35, { paint: 'dark', edge: 'lamp', cut: 0 });
    for (const x of [6.7, 18.95]) bl([0.5, 0.24, 20], [x, Y + 0.08, -1.6], { paint: x > 10 ? 'lamp' : 'accent' });
    detail(() => {
      for (const x of [0, 12.8]) panes(b, [x, Y + 0.05, front + 2], [x, Y + 0.05, back - 2], 7, [10.4, 1.7], 'dark', [Math.PI / 2, 0]);
      for (const z of [-9, -1.5, 6]) bl([36, 0.3, 1.2], [0, Y - 1.2, z], { paint: 'body', both: false }); for (const x of [6, 14]) panes(b, [x, Y - 1.38, -9], [x, Y - 1.38, 6], 3, [2.4, 0.7], 'lamp', [-Math.PI / 2, 0]);
    });
    for (const z of GIRDERS) for (const e of [-REEVED, REEVED]) { pair((s) => beam(b, [[s * CABLE, Y - 0.3, z + e], [s * CABLE, 23, z + e]], [[0.6, 0.6], [0.6, 0.6]], { paint: 'lamp', ends: [null, null] })); bl([1, 1.5, 1.7], [CABLE, Y + 0.4, z + e], { paint: 'accent' }); }
    move([0, Y - 0.35, front], posed((turn, _, s) => { turn[0] = 1.15 * (1 - ease(opened(s), 0.6, 1)); }), () => {
      const flap = (x, w) => { const one = (s) => beam(b, [[s * x, Y - 0.35, front - 0.1], [s * x, lip / 2 + 0.06, tip]], [[w, 0.7], [w - 0.8, lip - 0.06]], { side: [1, 0, 0], ends: ['dark', 'accent'] }); if (x) pair(one); else one(1); const fall = Math.atan2(Y - lip, front - tip); panes(b, [x, Y + (lip - Y) * 0.26 + 0.05, front + (tip - front) * 0.26], [x, Y + (lip - Y) * 0.76 + 0.05, front + (tip - front) * 0.76], b.fine ? 3 : 0, [w - 1.8, 0.8], 'dark', [Math.PI / 2 - fall, 0]); };
      flap(0, 12); flap(12.5, 12);
    });
  }, { far: true, name: 'deck' });
}

/** One of its roof guns: a low rounded house on a lit ring, two long barrels with a coil of light round each. */
function lance(b, n) {
  const { hull, plate, bl, drum, rod } = b, { at: [x, y, z], u, hung: [hy], long, apart } = ROOF_GUNS[n], o = { both: false };
  drum([x, 0], [[-1.5 * u, 3.8 * u, 3.8 * u, 'dark'], [-0.7 * u, 3.4 * u, 3.4 * u, 'accent'], [0.2 * u, 3.1 * u, 3.1 * u, 'dark'], [0.2 * u, 0.001, 0.001, 'dark']], { seg: 14, ...o, stand: [y, z] });
  mount(b, ROOF_GUNS[n], n, () => {
    if (!b.fine) { bl([5.2 * u, 2.4 * u, 7.4 * u], [x, y + 1.4 * u, z + 0.5 * u], { ...o, paint: 'body', top: [0.6, 0.66] }); bl([5.4 * u, 1.4 * u, 0.9 * u], [x, y + 1.3 * u, z + 0.9 * u], { ...o, paint: 'accent' }); return; }
    const h = hull([[-3.3, 1.5, 0.35, 0.6], [-1.6, 2.7, 1.3, 1], [1.7, 2.9, 1.6, 1], [3.6, 2.1, 1, 0.8], [4.6, 1.2, 0.5, 0.5]].map(([d, ...k]) => [z + d * u, ...k.map((v) => v * u), x, y + 1.3 * u]), { section: 'facet', paint: 'dark', ends: ['dark', 'dark'] });
    for (const s of [[0.06, 1.95], [-1.95, -0.06]]) plate(h, [z - 3 * u, z + 0.3 * u], s, { rise: 0.16, lift: 0.26 });
    plate(h, [z + 1.5 * u, z + 4.3 * u], [-1.95, 1.95], { rise: 0.16, lift: 0.2 });
    plate(h, [z + 0.55 * u, z + 1.25 * u], [-1.98, 1.98], { rise: 0.24, paint: 'accent' });
    bl([1.1 * u, 0.6 * u, 1.5 * u], [x + 1.1 * u, y + 2.9 * u, z + 0.2 * u], { ...o, paint: 'patch', cut: 0.2 * u }); bl([0.8 * u, 0.3 * u, 0.2 * u], [x + 1.1 * u, y + 2.95 * u, z - 0.6 * u], { ...o, paint: 'lamp' }); rod([x - 1.3 * u, y + 2.2 * u, z + 2.2 * u], [x - 1.7 * u, y + 5.6 * u, z + 3.2 * u], 0.1, { paint: 'metal', seg: 4 });
  }, () => {
    bl([4 * u, 1.3 * u, 1.6 * u], [x, y + hy * u, z - 1.9 * u], { ...o, cut: 0.3 * u });
    for (const e of [-1, 1]) {
      const X = x + e * apart * u, Y = y + hy * u, L = long - 2;
      if (b.fine) b.barrel([X, Y], z - long * u, z - 2 * u, [[0, 0.5 * u, 'accent'], [0.15, 0.66 * u, 'dark'], [0.16, 0.44 * u, 'metal'], [0.43, 0.74 * u, 'lamp'], [0.5, 0.74 * u, 'body'], [0.9, 0.8 * u, 'dark']], 0.32 * u, { ...o, seg: 6, glow: 'lamp', deep: 1.1 * u });
      else { const part = (a, c, w, paint) => bl([w * u, w * u, (c - a) * L * u], [X, Y, z + (((a + c) / 2) * L - long) * u], { ...o, paint }); part(0, 0.16, 1.1, 'accent'); part(0.16, 0.5, 0.8, 'metal'); part(0.5, 1, 1.3, 'body'); }
    }
  });
}

/** Kit `k` with the panels on its flat pieces (groundparts.js, laid small for a gun on the ground) as large as those on its hulls. */
const broad = (k) => ({ ...k, other(g, paint) { const { array } = g.attributes.uv; array.forEach((v, i) => { array[i] = v * 0.4; }); k.other(g, paint); } });

/** A ship drawn by `parts`, each given the bench. */
const ship = (...parts) => (k) => k.measured(UNIT, FOOT, () => { const b = bench(broad(k)); for (const part of parts) part(b); });
const jaws = ship(armour, hold, upperJaw, lowerJaw, engines, legs, bridge, (b) => GUNS.forEach((_, n) => twinGun(b, n)));
const rafts = ship(hulls, arms, roof, house, deck, (b) => FANS.forEach((f) => fan(b, f)), (b) => ROOF_GUNS.forEach((_, n) => lance(b, n)));

const over = ([x, y, z]) => [x, y - FOOT, z], drawn = (p) => over(p).map((v) => v / UNIT);
/** Boxes (a middle and half sizes), those off the middle line on both sides of it. */
const boxes = (list) => list.flatMap(([x, y, z, ...half]) => (x ? [1, -1] : [1]).map((s) => [...over([s * x, y, z]), ...half]));
/** A gun of either's list as the sim reads it. */
const aimed = ({ at: [x, y, z], u, yaw, pitch, long, apart, hung: [hy, hz] }) => ({ at: over([x, y, z]), hinge: over([x, y + hy * u, z + hz * u]), yaw, pitch, muzzles: [-apart, apart].map((e) => over([x + e * u, y + hy * u, z - long * u])) });
/** Each gun's place among what can be shot off. */
const gunTargets = (guns) => Object.fromEntries(guns.map(({ at, u }, n) => [`gun${n}`, { takes: [`turret${n}`], at: over(at), wide: 5 * u }]));
const freeze = (v) => { Object.values(v).forEach((x) => { if (x && typeof x === 'object') freeze(x); }); return Object.freeze(v); };

/**
 * What each navy's is, about its middle, in the world's units, but its `soot` and `flame`, which are in its drawing's:
 * `reach`: how far from its middle it goes. `guns`: in the order of the state's `turrets`, the last two fired as a pair:
 * where each turns, where its barrels hinge, how far it turns (to its left) and lifts (radians), its muzzles.
 * `hold`: `floor` how high its floor is as it lies open (and `lift` how much higher it rides shut, where it is let down), `wide` and `high` the room over it, shut or open; `places` where what it
 * carries stands, the first out first: three vehicles, a heavy one and another, or one stalker or two smaller, folded up (see `placesIn`); `way` the line each drives out by, as far off its middle as its place is, from the lip of its floor down its ramp and on along the ground.
 * `solids`: boxes, `[x, y, z, half x, half y, half z]`: the hull's own, and those of all that moves (jaws, deck, legs, engines, fans) as it flies and as it stands open.
 * `solids.room`: the room of a hold with no walls fore and aft, solid as it flies with its deck drawn up under it: its middle, which every gun is laid on, is in it.
 * `solids.of`: which of the flying and of the landed ones, by their places, go with each part that can be shot off.
 * `targets`: what can be shot off it: the moving parts that come away (kit.js pieceOf, motion.js hide), and where and how wide the hull is torn there; the deck's
 * `at` is its own middle as it rides shut, `hold.lift` over where it lies open, and what is torn is the winches it hung from, `torn`.
 * `breaks`: how far along it its hull comes apart as it dies. `soot`: where it is blackened (render/worn.js).
 */
export const DROPSHIPS = freeze({
  hegemony: {
    draw: jaws, foot: FOOT, reach: 45, flame: 13 / UNIT,
    guns: GUNS.map(aimed),
    hold: {
      floor: FLOOR - FOOT, wide: 2 * IN, high: HIGH - FLOOR,
      places: { three: [-15.8, 2.7, 19.95].map((z) => over([0, FLOOR, z])), heavy: [-8, 19.95].map((z) => over([0, FLOOR, z])),
        seven: [-17, -4.6, 7.8, 20.2].flatMap((z) => [-4.1, 4.1].map((x) => over([x, FLOOR, z]))).slice(0, 7), five: [[0, -13.6], ...[1, 13.4].flatMap((z) => [[-4.1, z], [4.1, z]])].map(([x, z]) => over([x, FLOOR, z])), stalker: [over([0, FLOOR, 1])], stalkers: [-8, 9].map((z) => over([0, FLOOR, z])) },
      way: [[0, FLOOR, Z], [0, LIP, TIP], [0, 0, TIP - 2], [0, 0, TIP - 20]].map(over),
    },
    solids: {
      hull: boxes([[0, 12.4, 1.5, 17, 10.6, 25.5], [0, 12.6, 35.2, 14, 8.6, 8.4], [0, 29.4, 20.6, 8.6, 6.6, 10.6], [0, 27.4, -4, 4.4, 3.2, 5.4], [20, 12.6, -11.2, 3.1, 3.3, 7.8], [19.6, 19.2, -11, 3.2, 3, 4.6]]),
      flying: boxes([[0, 14.6, -28.5, 16.4, 9.2, 4.6], [0, 14.4, -37.6, 13.6, 6.4, 5], [24, 15.4, 17, 6.4, 7.6, 13]]),
      landed: boxes([[0, 1.4, -32.6, 9.2, 1.4, 9], [11.1, 2.8, -32.6, 2.2, 2.8, 9], [0, 24.4, -29.4, 16.4, 4.4, 5.4], [0, 27.4, -38.8, 12.6, 5, 4.2], [12, 16.6, -29, 2.2, 5.6, 5], [24, 15.4, 17, 6.4, 13, 7.8], [14.6, 1.6, -17, 3.6, 1.6, 4.4], [13, 1.6, 32, 3.6, 1.6, 4.4]]),
      of: { flying: { jaw: [0, 1], engine: [2], 'engine-left': [3] }, landed: { jaw: [0, 1, 2, 3, 4, 5, 6], engine: [7], 'engine-left': [8] } },
    },
    targets: {
      jaw: { takes: ['upper-jaw', 'lower-jaw'], at: over([0, 12, Z]), wide: 12 },
      engine: { takes: ['engine'], at: over([PIN, 15.4, 17]), wide: 7 }, 'engine-left': { takes: ['engine-left'], at: over([-PIN, 15.4, 17]), wide: 7 },
      ...gunTargets(GUNS),
    },
    breaks: [-8, 13],
    soot: [
      ...[-1.2, 3.6, 8.4].map((z) => ({ at: drawn([16.8, 10.6, z]), r: 0.55, along: [0, 1, 0.5], long: 1.5, dark: 0.6 })), { at: drawn([9.8, 30, 25.6]), r: 0.7, along: [0, -1, 0.3], long: 1.6, dark: 0.7 },
      { at: drawn([14, 6, Z]), r: 1.1, dark: 0.4 }, { at: drawn([9, 23.4, -14]), r: 1.4, scuff: 0.6 }, { at: drawn([0, 24, 6]), r: 1.2, scuff: 0.5 },
    ],
  },
  compact: {
    draw: rafts, foot: FOOT, reach: 47.5, flame: 9 / UNIT,
    guns: ROOF_GUNS.map(aimed),
    hold: {
      floor: RAFT.deck - FOOT, lift: RAFT.lift, wide: 38.2, high: 14.8,
      places: { three: [-13.2, 0, 13.2].map((x) => over([x, RAFT.deck, 1.6])), heavy: [[-8.8, 0], [9.6, 1.6]].map(([x, z]) => over([x, RAFT.deck, z])),
        seven: [...[-4.5, 4.5, -13.4, 13.4].map((x) => [x, -7.6]), ...[-4.5, 4.5, 13.4].map((x) => [x, 4.8])].map(([x, z]) => over([x, RAFT.deck, z])), five: [[0, -5.6], ...[-5.1, 5.6].flatMap((z) => [[-9.6, z], [9.6, z]])].map(([x, z]) => over([x, RAFT.deck, z])), stalker: [over([0, RAFT.deck, 0.2])], stalkers: [-6, 6].map((x) => over([x, RAFT.deck, 0.2])) },
      way: [[0, RAFT.deck, RAFT.front], [0, RAFT.lip, RAFT.tip], [0, 0, RAFT.tip - 2], [0, 0, RAFT.tip - 38]].map(over),
    },
    solids: {
      hull: boxes([[26.6, 10.6, -11, 5.8, 6.8, 19.6], [26.4, 9.6, -34, 4, 4, 4.2], [25.6, 10.8, 6, 4.6, 6.4, 6], [21.6, 11.6, 24, 4, 5.4, 13.6], [22.4, 21, 29, 1.6, 5.6, 5], ...GIRDERS.map((z) => [24, 21, z, 3.6, 6, 4.2]), ...GIRDERS.map((z) => [0, 26, z, 18, 3.2, 2.2]), ...GIRDERS.map((z) => [20.1, 26.4, z, 3.4, 3.8, 4.2]), [14.6, 26.6, -2, 7, 2.6, 3.4], [13, 28.4, -5, 5, 2, 9], [0, 27.6, -18.2, 5, 2.4, 4.6], [0, 27.8, 3, 6.4, 2.6, 16.6], [0, 31.2, -2, 4.6, 1.4, 11.6], [13, 33, -6.8, 3.4, 2.4, 4.4], [12, 21.6, 20, 7, 3.6, 7.6], [0, 18.4, 28.4, 14, 1.8, 2.4]]),
      flying: boxes([[0, 6.6, -1.6, 20.4, 1.2, 12.8], [0, 9.4, -15.4, 18.6, 2.8, 1.6], ...FANS.map(({ at, r, deep }) => [...at, r + 0.4, r + 0.2, deep * 0.62])]),
      room: boxes([[0, (RAFT.deck + RAFT.lift + 25.2) / 2, (RAFT.front + RAFT.back) / 2, RAFT.half, (25.2 - RAFT.deck - RAFT.lift) / 2, (RAFT.back - RAFT.front) / 2]]),
      landed: boxes([[0, 0.9, -1.6, 20.4, 0.9, 12.8], [0, 0.8, -17, 18.6, 0.7, 3], ...FANS.map(({ at, r, deep }) => [...at, r + 0.4, deep * 0.62, r + 0.2]), [26.8, 1.6, -22.4, 3.6, 1.6, 4.4], [21.7, 1.6, 23, 3.6, 1.6, 4.4]]),
      of: Object.fromEntries(['flying', 'landed'].map((pose) => [pose, { deck: [0, 1], ...Object.fromEntries(FANS.flatMap((f, i) => ['', '-left'].map((e, j) => [f.name + e, [2 + 2 * i + j]]))) }])),
    },
    targets: {
      ...Object.fromEntries(FANS.flatMap((f) => ['', '-left'].map((e) => [f.name + e, { takes: [f.name + e], at: over([(e ? -1 : 1) * armEnd(f), f.at[1], f.at[2]]), wide: f.r * 0.6 }]))),
      deck: { takes: ['deck'], at: over([0, RAFT.deck + RAFT.lift, 0]), wide: 12, torn: GIRDERS.flatMap((z) => [1, -1].map((s) => over([s * CABLE, 22.6, z]))) },
      ...gunTargets(ROOF_GUNS),
    },
    breaks: [-14, 13],
    soot: [
      ...[-19.6, -16.2].map((z) => ({ at: drawn([33, 10, z]), r: 0.5, along: [0, 1, 0.6], long: 1.5, dark: 0.5 })), { at: drawn([26.2, 9, -34]), r: 0.8, dark: 0.35 }, { at: drawn([24, 14, 15]), r: 0.9, along: [0, 0, 1], long: 1.8, dark: 0.45 },
      { at: drawn([26.8, 17.4, -20]), r: 1.3, scuff: 0.6 }, { at: drawn([26.6, 17.6, 2]), r: 1.2, scuff: 0.5 }, { at: drawn([0, 32, 2]), r: 1.1, scuff: 0.5 }, { at: drawn([13, 1.6, 0]), r: 1.6, scuff: 0.7 },
    ],
  },
});

const MIDDLE_LAST = [0, 2, 1]; // three abreast: a squad's siege gun or flak tank stands between its tanks
/** Where each of `n` who ride in `side`'s stands, in a squad's order; `walks`: they are stalkers. */
export function placesIn(side, n, walks = false) {
  const { places: { three, heavy, stalker, stalkers, five, seven } } = DROPSHIPS[side].hold;
  if (n > 3) return (n > 5 ? seven : five).slice(0, n); // (drawn smaller: sim/smallforce.js; a battle's are six)
  if (n < 3) return n === 1 ? stalker : walks ? stalkers : heavy;
  return three[0][2] === three[1][2] ? MIDDLE_LAST.map((i) => three[i]) : three;
}
