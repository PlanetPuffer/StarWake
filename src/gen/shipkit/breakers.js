// The Hegemony's vehicles, Breakers (the attack on your base; vehicleparts.js has their state's dials): brutal. A ram for a
// prow, four great track pods, a furnace showing through their sides, and one huge gun. Numbers are game units.
import { TAU, slab } from './groundparts.js';
import { TUBES, belt, dish, ease, lifts, loaded, posed, stoodUp, tracker, trackerAt, yaws } from './vehicleparts.js';

const WHEEL = 1.45, PODS = [-3.75, 3.85], POD_X = 3.75, POD_WIDE = 2.1, POD_LONG = 2.75;
/** A pod's belt in a side view, its middle at `z`, running round from its nose down, back and up; the run under the armour is not drawn. */
const beltOf = (z) => [[z - POD_LONG, 1.95], [z - POD_LONG * 0.62, 0], [z + POD_LONG * 0.66, 0], [z + POD_LONG, 1.15], [z + POD_LONG * 0.72, 2.75], [z - POD_LONG * 0.6, 3.0]];
const RUNS = [0, 1, 2, 3, 5], CLEAT = 0.78; // units between two cleats, about

/** The four pods: a cleated belt round a raked frame, under its own armour, the wheel that drives it in its side. */
function pods(b) {
  const { bl, pair, move, rod, box, detail } = b, X = POD_X, w = POD_WIDE, L = POD_LONG;
  for (const z of PODS) {
    pair((s) => slab(b, beltOf(z), s * (X - w / 2), s * (X + w / 2), { paint: 'soot', ends: ['dark', 'dark'] }));
    move([X + w / 2, WHEEL, z], posed((turn, _, s) => { turn[0] = -s.walk / WHEEL; }), () => {
      rod([X + w / 2 - 0.1, WHEEL, z], [X + w / 2 + 0.2, WHEEL, z], 1.02, { seg: 10, paint: 'metal', both: true });
      rod([X + w / 2 + 0.1, WHEEL, z], [X + w / 2 + 0.34, WHEEL, z], 0.42, { seg: 8, paint: 'accent', both: true });
      detail(() => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bl([0.14, 0.3, 0.3], [X + w / 2 + 0.24, WHEEL + Math.cos(a) * 0.72, z + Math.sin(a) * 0.72], { rot: [a, 0, 0] }); } });
    }, {});
    box([w + 0.5, 1.15, L * 1.75], [X, 2.75, z + 0.1], { nose: [0.94, 0.55], tail: [0.94, 0.7], drop: [-0.2, -0.1], cut: 0.2 });
    box([w + 0.1, 0.32, L * 1.05], [X, 3.14, z + 0.15], { paint: 'patch', cut: 0.1 });
    bl([w + 0.62, 0.5, 0.55], [X, 2.6, z - L * 0.62], { paint: 'accent', cut: 0.1 });
    bl([0.24, 0.95, L * 0.85], [X + w / 2 + 0.24, 2.15, z + 0.2], { paint: 'patch', cut: 0.06, rot: [0, 0, -0.12] });
    bl([0.12, 0.22, 0.7], [X + w / 2 + 0.24, 2.95, z - L * 0.45], { paint: 'lamp' });
  }
  // The cleats of all four, a moving part for each straight run of the belts: it slides on by one cleat and starts again.
  detail(() => {
    for (const i of RUNS) {
      const line = beltOf(0), [p, q] = [line[i], line[(i + 1) % line.length]], dz = q[0] - p[0], dy = q[1] - p[1], n = Math.max(1, Math.round(Math.hypot(dz, dy) / CLEAT)), a = Math.atan2(dy, dz);
      move([0, 0, 0], posed((_, slide, s) => { const t = (((s.walk / CLEAT) % 1) + 1) % 1; slide[1] = (dy / n) * t; slide[2] = (dz / n) * t; }), () => {
        for (const z of PODS) for (let j = 0; j < n; j++) bl([w + 0.16, 0.2, 0.36], [X, p[1] + (dy * j) / n, z + p[0] + (dz * j) / n], { paint: 'metal', rot: [-a, 0, 0] });
      }, {});
    }
  });
}

const STERN = 6.4;
/** Their light hull, which any of the mounts below stands on, its deck flat behind the ram. */
function body(b) {
  const { hull, plate, box, bl, pair, vent, rod, hose, detail, drum } = b;
  const h = hull([[-6.4, 1.9, 0.7, 0.7, 0, 2.2], [-4.7, 2.4, 1.25, 1.05, 0, 2.3], [STERN - 1.5, 2.45, 1.35, 1.05, 0, 2.3], [STERN, 2.1, 0.9, 0.85, 0, 2.4]], { section: 'belt', steps: 2, ends: ['dark', 'dark'] });
  for (const z of [[-5.8, -4.2], [-4.1, -2.4]]) plate(h, z, [0, 2.8], { rise: 0.07, lift: 0.14, both: true });
  for (const z of [-3.6, 3.7]) { rod([1.6, 1.7, z], [3.2, 1.6, z], 0.55, { both: true, seg: 8 }); bl([1.6, 0.5, 1.7], [2.6, 2.75, z], { cut: 0.12 }); }
  // The ram, three teeth a side.
  pair((s) => slab(b, [[-9.1, 0.75], [-8.2, 0.35], [-6.0, 0.7], [-5.6, 3.1], [-6.5, 3.15], [-8.0, 2.0]], s * 0.02, s * 2.9, { paint: 'body', ends: ['patch', 'patch'] }));
  for (const x of [0.75, 1.55, 2.35]) box([0.52, 0.75, 2.3], [x, 1.25, -8.9], { paint: x === 1.55 ? 'metal' : 'accent', nose: [0.35, 0.3], cut: 0.08, both: true });
  pair((s) => slab(b, [[-9.7, 1.0], [-7.6, 0.2], [-5.6, 0.8], [-5.3, 3.5], [-6.4, 3.55]], s * 2.9, s * 3.35, { paint: 'patch', ends: ['patch', 'patch'] }));
  vent([3.6, 0.45], [0, 2.72, -7.1], { rot: [0.72, 0, 0], slats: 3 });
  // The furnace between the pods, its slats at either flank, and its pipes.
  vent([1.7, 1.05], [2.5, 2.2, 0.05], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.34 });
  detail(() => hose([[1.95, 1.4, -1.2], [2.75, 1.25, -0.3], [2.75, 1.25, 0.6], [1.95, 1.4, 1.4]], 0.15, { paint: 'metal' }));
  // Its stern: two throats.
  drum([1.15, 2.35], [[STERN - 0.12, 0.001, 0.001, 'fire', 0.9], [STERN - 0.1, 0.5, 0.46, 'fire', 0.5], [STERN + 0.45, 0.62, 0.56, 'soot']], { seg: 10, both: true });
  drum([1.15, 2.35], [[STERN - 0.4, 0.8, 0.72, 'dark'], [STERN + 0.45, 0.74, 0.68, 'metal'], [STERN + 0.45, 0.6, 0.55, 'soot']], { seg: 10, both: true });
  pods(b);
}

/** Two stacks at the back corners of the deck, hot inside. */
function stacks({ box, bl, vent }, x, y, z) {
  box([1.0, 1.7, 1.5], [x, y + 0.5, z], { rot: [-0.45, 0, 0], cut: 0.16, paint: 'dark', tail: [0.85, 0.85] });
  vent([0.68, 1.05], [x, y + 0.86, z + 0.76], { rot: [0.45, Math.PI, 0], slats: 3, deep: 0.16, frame: 'metal' });
  bl([1.06, 0.26, 0.3], [x, y + 1.15, z - 0.35], { paint: 'accent', rot: [-0.45, 0, 0] });
}

const TANK = { foot: [0, 3.62, 0.5], gun: [0, 4.9, -2.4], tip: -11.2, light: [-1.9, 6.57, 1.0], lightSize: 1.15 };
function tank(b) {
  const { box, bl, barrel, move, hull, vent, row, rod, hose, detail, drum } = b, y = 4.95, g = TANK.gun[1];
  stacks(b, 1.55, 3.6, 5.0);
  drum([0, 0], [[3.3, 2.5, 2.5, 'dark'], [3.72, 2.45, 2.45, 'metal'], [3.78, 2.2, 2.2, 'soot'], [3.78, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, 0.5] });
  move(TANK.foot, yaws(0), () => {
    hull([[-2.9, 1.7, 0.6, 0.9, 0, y - 0.1], [-1.7, 2.6, 1.15, 1.15, 0, y], [2.9, 2.75, 1.3, 1.15, 0, y], [4.6, 2.2, 1.0, 0.6, 0, y + 0.15]], { section: 'block', paint: 'dark', steps: 2, ends: ['dark', 'dark'] });
    for (const [z, x, w] of [[-1.9, 2.5, 0.35], [0.6, 2.75, 0.3], [3.0, 2.75, 0.25]]) box([0.75, 2.0, 2.35], [x + 0.15, y + 0.05, z], { nose: [0.9, z < 0 ? 0.6 : 0.95], cut: 0.2, rot: [0, -w * 0.3, 0.14] });
    box([3.6, 0.36, 2.6], [0, y + 1.32, 0.1], { cut: 0.12, both: false }); box([2.9, 0.3, 1.2], [0, y + 1.4, 2.3], { cut: 0.1, paint: 'accent', both: false });
    bl([0.8, 0.5, 1.0], [2.62, y + 0.1, -2.0], { paint: 'accent', cut: 0.1 });
    // The hammer gun: a caged breech with its coils lit, a square barrel, a muzzle as big as a door.
    move(TANK.gun, lifts(0), () => {
      box([2.7, 1.75, 1.7], [0, g, -3.1], { both: false, nose: [0.75, 0.8], cut: 0.25 });
      rod([0.92, g + 0.62, -3.4], [0.92, g + 0.62, -6.0], 0.2, { both: true, paint: 'dark', seg: 6 }); rod([0.92, g + 0.62, -5.9], [0.92, g + 0.62, -6.9], 0.12, { both: true, paint: 'metal', seg: 6 });
      move([0, g, -4], posed((_, slide, s) => { slide[2] = 1.5 * s.turrets[0].kick; }), () => {
        const coils = [0.6, 0.7, 0.8].flatMap((t) => { const last = t === 0.8, r = last ? 0.95 : 0.84; return [[t, 0.62, 'vein'], [t + 0.06, 0.62, 'vein'], [t + 0.06, r, 'dark'], [last ? 1 : t + 0.1, r, 'dark']]; });
        barrel([0, g], TANK.tip, -3.3, [[0, 0.86, 'accent'], [0.06, 0.95, 'accent'], [0.11, 0.95, 'dark'], [0.11, 0.7, 'heat'], [0.14, 0.7, 'heat'], [0.14, 0.95, 'body'], [0.24, 0.95, 'body'], [0.26, 0.56, 'metal'], [0.52, 0.6, 'metal'], [0.52, 0.78, 'body'], [0.6, 0.84, 'body'], ...coils], 0.5, { ring: 'square', seg: 14, deep: 1.2, glow: 'vein', flat: 0.92 });
        bl([0.24, 0.3, 1.1], [0.9, g, -10.3]); // the brake's side slots
        bl([0.5, 0.2, 2.1], [0, g + 0.92, -7.6], { paint: 'body', both: false, cut: 0.06 });
        hose([[0.75, g + 0.55, -4.2], [1.2, g - 0.2, -4.6], [0.8, g - 0.5, -5.8]], 0.1, { paint: 'metal' });
      });
    });
    // Right: a box of missiles, tipped up. Left: the gun that follows ships.
    const mx = 2.2, my = y + 1.5;
    move([mx, my, 2.6], posed((turn, _, s) => { turn[0] = 0.42 * s.act; }), () => {
      box([1.9, 1.05, 2.9], [mx, my + 0.42, 1.6], { both: false, cut: 0.14 }); box([2.0, 0.3, 0.9], [mx, my + 0.9, 2.1], { both: false, cut: 0.08, paint: 'accent' });
      for (const i of [-1, 0, 1]) for (const j of [0, 1]) { bl([0.5, 0.42, 0.12], [mx + i * 0.58, my + 0.2 + j * 0.46, 0.13], { paint: 'soot', both: false }); bl([0.26, 0.24, 0.2], [mx + i * 0.58, my + 0.2 + j * 0.46, 0.1], { paint: 'lamp', both: false }); }
    });
    bl([0.7, 0.5, 0.6], [mx, my - 0.05, 2.6], { both: false });
    tracker(b, TANK.light, TANK.lightSize);
    // Its back: bins, a hatch, an aerial, lamps.
    bl([1.5, 0.9, 0.9], [1.15, y + 0.1, 4.8], { cut: 0.14 }); vent([1.1, 0.5], [1.15, y + 0.12, 5.3], { rot: [0, Math.PI, 0], slats: 3 });
    detail(() => { rod([0.4, y + 0.9, 3.2], [0.4, y + 1.72, 3.2], 0.5, { paint: 'dark', seg: 8 }); rod([-0.9, y + 1.2, 3.6], [-1.1, y + 4.2, 4.3], 0.05, { paint: 'metal', seg: 4 }); });
    row([0.55, y + 0.98, -2.05], [1.3, y + 0.9, -2.05], 2, [0.4, 0.14, 0.2], 'lamp');
  });
}

const SIEGE = { hinge: [0, 5.0, 3.6], lift: 0.72, out: 2.4, tip: -9.8, coils: 6, coil: 1.04 }; // (`out`: how far its tube still runs out as it sets; lying flat it stands well clear of its coils, a long barrel seen from above)
function siegegun(b) {
  const { box, bl, barrel, move, vent, row, rod, hose, detail, drum, load, pair } = b, [, y, z] = SIEGE.hinge, square = { ring: 'square', seg: 14 };
  // Its cradle: two cheeks as thick as the ram, and the rams that lift the gun.
  pair((s) => slab(b, [[0.4, 3.2], [1.6, 4.6], [2.9, 5.9], [4.3, 5.9], [5.5, 4.4], [5.9, 3.0]], s * 1.75, s * 2.35, { paint: 'patch', ends: ['body', 'body'] }));
  rod([2.2, y, z], [2.62, y, z], 0.78, { both: true, seg: 10, paint: 'accent' }); rod([2.6, y, z], [2.74, y, z], 0.4, { both: true, seg: 8, paint: 'metal' });
  vent([1.3, 0.6], [2.37, 3.95, 3.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
  // Its legs: a pair thrown out between the pods, a pair of spades behind.
  const folded = (s) => 1 - ease(s.act, 0, 0.42);
  bl([1.2, 1.0, 1.3], [2.6, 3.2, 0.05], { cut: 0.1 });
  move([3.0, 3.5, 0.05], posed((turn, _, s) => { turn[2] = 1.75 * folded(s); }), () => {
    rod([3.0, 3.5, -0.6], [3.0, 3.5, 0.7], 0.42, { both: true, seg: 8, paint: 'metal' });
    box([4.6, 0.75, 0.95], [5.0, 2.55, 0.05], { rot: [0, 0, -0.44], cut: 0.14, paint: 'patch' }); bl([2.2, 0.16, 0.6], [4.6, 3.16, 0.05], { paint: 'accent', rot: [0, 0, -0.44] });
    rod([5.2, 1.95, 0.05], [7.0, 1.1, 0.05], 0.2, { both: true, seg: 6, paint: 'metal' });
    box([1.5, 0.5, 1.9], [7.1, 0.3, 0.05], { cut: 0.16, paint: 'dark' }); rod([7.05, 0.3, 0.05], [7.05, 1.6, 0.05], 0.36, { both: true, seg: 8, paint: 'metal' });
    for (const q of [-0.62, 0.7]) bl([0.34, 0.8, 0.3], [7.4, -0.12, q], { paint: 'accent' });
  });
  bl([1.0, 1.0, 0.9], [1.9, 3.1, 6.2], { cut: 0.1 });
  move([1.9, 3.1, 6.5], posed((turn, _, s) => { turn[0] = -1.7 * folded(s); }), () => {
    rod([1.35, 3.1, 6.5], [2.45, 3.1, 6.5], 0.4, { both: true, seg: 8, paint: 'metal' });
    box([0.9, 0.8, 4.0], [1.9, 1.95, 8.0], { rot: [0.62, 0, 0], cut: 0.14, paint: 'patch' }); bl([0.6, 0.16, 1.8], [1.9, 2.72, 7.7], { paint: 'accent', rot: [0.62, 0, 0] });
    box([1.9, 1.7, 0.5], [1.9, 0.35, 9.7], { rot: [0.5, 0, 0], cut: 0.14, paint: 'dark', nose: [0.7, 0.8] });
    for (const q of [1.3, 2.5]) bl([0.3, 1.0, 0.36], [q, -0.1, 9.75], { paint: 'metal', rot: [0.5, 0, 0] });
  });
  // The gun: a jacket of coils, and the tube that runs out of it.
  move(SIEGE.hinge, posed((turn, _, s) => { turn[0] = SIEGE.lift * ease(s.act, 0.36, 0.78); }), () => {
    box([3.1, 2.3, 2.6], [0, y, z + 0.4], { both: false, cut: 0.3, tail: [0.85, 0.85] });
    box([2.5, 0.3, 1.7], [0, y + 1.24, z + 0.3], { both: false, paint: 'accent', cut: 0.1 });
    vent([1.7, 1.2], [0, y, z + 1.76], { rot: [0, Math.PI, 0], slats: 4 });
    barrel([0, y], -4.7, z - 0.7, [[0, 1.42, 'accent'], [0.07, 1.42, 'accent'], [0.09, 1.0, 'dark'], [0.93, 1.0, 'dark'], [1, 1.4, 'dark']], 1.12, { ...square, deep: 1.4 });
    for (let i = 0; i < SIEGE.coils; i++) { // its ribs, with a coil between each two
      const q = 1.6 - i * SIEGE.coil, ring = (from, to, r, paint) => drum([0, y], [[from, 1.0, 1.0, paint], [from, r, r, paint], [to, r, r, paint], [to, 1.0, 1.0, paint]], { ring: 'square', seg: 12, both: false });
      detail(() => ring(q - 0.4, q + 0.4, 1.38, 'body'));
      load(0, i, () => ring(q - 0.64, q - 0.4, 1.3, 'vein'));
    }
    box([0.4, 0.6, 6.7], [1.42, y - 0.1, -1.15], { cut: 0.1 });
    rod([1.2, y - 1.05, 1.9], [1.2, y - 1.05, -2.6], 0.24, { both: true, seg: 6, paint: 'dark' }); rod([1.2, y - 1.05, -2.5], [1.2, y - 1.05, -4.4], 0.14, { both: true, seg: 6, paint: 'metal' });
    move([0, y, -4], posed((_, slide, s) => { slide[2] = 1.4 * s.turrets[0].kick - SIEGE.out * ease(s.act, 0.7, 1); }), () => {
      barrel([0, y], SIEGE.tip, -0.4, [[0, 1.12, 'accent'], [0.14, 1.2, 'accent'], [0.16, 0.92, 'heat'], [0.22, 0.92, 'heat'], [0.24, 0.98, 'metal'], [0.95, 0.98, 'metal'], [0.95, 1.13, 'dark'], [1, 1.13, 'dark']], 0.66, { ...square, deep: 1.5, glow: 'vein' });
      box([3.0, 1.7, 1.5], [0, y, SIEGE.tip + 1.35], { both: false, cut: 0.35, paint: 'accent' }); for (const q of [0.95, 1.75]) bl([3.04, 0.7, 0.36], [0, y + 0.1, SIEGE.tip + q], { both: false, paint: 'soot' }); // a muzzle broader than the tube, seen from above
    });
  });
  // Its next shells, in plain sight on the deck behind.
  for (const x of [0, 0.95]) { rod([x, 3.75, 4.9], [x, 3.75, 6.5], 0.4, { both: x > 0, seg: 8, paint: 'accent' }); rod([x, 3.75, 6.5], [x, 3.75, 6.95], 0.4, { both: x > 0, seg: 8, r1: 0.12, paint: 'lamp' }); }
  // Hoses, and the sight on its shoulder.
  hose([[2.0, 3.6, 5.7], [2.8, 4.3, 5.2], [2.7, 5.0, 4.4]], 0.13, { paint: 'metal' });
  box([0.7, 1.7, 1.0], [1.7, 3.6, -2.2], { both: false, paint: 'patch' }); bl([0.42, 0.42, 0.1], [1.7, 4.1, -2.72], { both: false, paint: 'lamp' });
  row([-0.4, 3.6, -2.6], [-1.0, 3.6, -2.6], 2, [0.4, 0.2, 0.3], 'lamp', { both: false });
}

const FLAK = { gun: [0, 6.3, 0.9], out: 2.75, round: 0.88, tip: -6.6, barrels: 7 };
function flaktank(b) {
  const { box, bl, barrel, move, hull, vent, row, rod, detail, drum } = b, [, y, Z] = FLAK.gun, X = FLAK.out;
  drum([0, 0], [[3.3, 2.6, 2.6, 'dark'], [3.75, 2.5, 2.5, 'metal'], [3.8, 2.2, 2.2, 'soot'], [3.8, 0.001, 0.001, 'soot']], { seg: 14, both: false, stand: [0, Z] });
  row([0.5, 3.6, -3.0], [1.1, 3.6, -3.0], 2, [0.42, 0.2, 0.3], 'lamp');
  move([0, 3.7, Z], yaws(0), () => {
    hull([[-1.5, 0.9, 1.4, 1.0, 0, 4.7], [-0.4, 1.3, 2.4, 1.0, 0, 4.7], [2.2, 1.3, 2.4, 1.0, 0, 4.7], [3.4, 1.1, 1.0, 1.0, 0, 4.7]], { section: 'block', steps: 2, ends: ['dark', 'dark'] });
    bl([1.7, 0.36, 2.0], [0, 7.2, 0.8], { both: false, paint: 'accent' });
    vent([1.0, 1.3], [0, 5.0, -1.52], { slats: 3 });
    // The hopper behind, its shells going over and down into each gun.
    box([4.6, 2.2, 2.3], [0, 4.95, 4.6], { both: false, cut: 0.25, paint: 'patch', nose: [0.9, 0.95] }); bl([3.4, 0.2, 1.4], [0, 6.12, 4.6], { both: false });
    vent([1.0, 0.8], [1.35, 5.0, 5.78], { rot: [0, Math.PI, 0], slats: 3 }); bl([1.1, 0.5, 2.36], [1.65, 5.9, 4.6], { paint: 'accent', cut: 0.1 });
    belt(b, [1.55, 5.95, 3.1], 1.45, 0.62, 0.05, Math.PI - 0.35, 7);
    move(FLAK.gun, lifts(0), () => {
      rod([1.0, y, Z], [X - 0.6, y, Z], 0.62, { both: true, seg: 8, paint: 'metal' });
      box([2.9, 2.8, 2.5], [X, y, 0.85], { cut: 0.5, tail: [0.8, 0.8] }); box([3.0, 0.5, 1.2], [X, y + 0.95, 0.8], { paint: 'accent', cut: 0.1 }); vent([1.1, 1.1], [X + 1.47, y - 0.2, 0.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
      move([X, y, 0], posed((turn, _, s) => { turn[2] = s.spin; }), () => { // seven barrels round one
        rod([X, y, 0.0], [X, y, -5.6], 0.34, { both: true, seg: 6, paint: 'dark' }); rod([X, y, -5.5], [X, y, -5.9], 0.34, { both: true, r1: 0.1, seg: 6, paint: 'lamp' });
        for (let i = 0; i < FLAK.barrels; i++) { const a = (i / FLAK.barrels) * TAU; barrel([X + Math.sin(a) * FLAK.round, y + Math.cos(a) * FLAK.round], FLAK.tip, -0.1, [[0, 0.3, 'accent'], [0.15, 0.27, 'accent'], [1, 0.22, 'metal']], 0.15, { seg: 5, deep: 0.4, both: true }); }
        for (const q of [-4.9, -2.2]) drum([X, y], [[q, 0.3, 0.3, 'body'], [q, 1.24, 1.24, 'body'], [q + 0.42, 1.24, 1.24, 'dark'], [q + 0.42, 0.3, 0.3, 'dark']], { seg: 10, both: true });
      });
    });
    dish(b, [0, 8.7, 2.5], 1.35, 2.0);
    detail(() => rod([0.7, 6.2, 2.6], [1.0, 9.6, 3.3], 0.05, { seg: 4, paint: 'metal', both: true }));
  });
}

const RACK = { hinge: [0, 6.0, 1.7], ring: 0.5, low: 7.1, apart: [1.8, 1.2], tip: -4.7 };
const tubeAt = ([c, r]) => [c * RACK.apart[0], RACK.low + r * RACK.apart[1]];
/** Twelve small rockets in a slab of a frame that stands up over the stern, open above: from the air the upper four lie side by side in it, and are gone one by one as they fire; behind, a nozzle for each. */
function rack(b) {
  const { box, bl, move, pair, rod, drum, vent, row } = b, [, y, z] = RACK.hinge;
  move([0, 3.7, RACK.ring], yaws(0), () => {
    drum([0, 0], [[3.4, 2.1, 2.1, 'metal'], [4.3, 2.3, 2.3, 'body'], [4.6, 1.9, 1.9, 'dark']], { seg: 14, both: false, stand: [0, RACK.ring] });
    box([4.2, 0.9, 4.0], [0, 4.4, 0.6], { both: false, cut: 0.25, nose: [0.8, 0.6] }); vent([2.0, 0.34], [0, 4.4, -1.44], { slats: 3, both: false });
    pair((s) => slab(b, [[0.2, 4.4], [0.9, 6.3], [2.5, 6.3], [3.4, 4.4]], s * 2.1, s * 2.6, { paint: 'patch', ends: ['body', 'body'] })); rod([1.95, y, z], [2.75, y, z], 0.55, { both: true, seg: 10, paint: 'accent' });
    move(RACK.hinge, stoodUp(), () => {
      box([3.8, 0.7, 5.6], [0, y - 0.1, -0.2], { both: false, paint: 'dark', cut: 0.12 });
      box([7.0, 3.0, 5.6], [0, y + 1.8, 0.4], { both: false }); bl([6.6, 0.1, 5.4], [0, y + 3.3, 0.4], { both: false, paint: 'soot' }); bl([0.3, 0.7, 5.5], [0, y + 3.6, 0.4], { both: false, paint: 'metal' }); bl([0.3, 0.7, 5.5], [1.8, y + 3.6, 0.4], { paint: 'metal' }); box([0.5, 4.0, 5.6], [3.45, y + 2.3, 0.4], { cut: 0.2 }); for (const q of [-1.6, 2.4]) box([0.6, 4.3, 0.6], [3.55, y + 2.3, q], { paint: 'accent', cut: 0.2 });
      bl([6.6, 3.0, 0.2], [0, y + 1.8, -2.42], { both: false, paint: 'soot' });
      bl([0.16, 1.6, 2.2], [3.78, y + 2.3, 0.4], { paint: 'patch' });
      for (const at of TUBES) { const [x, h] = tubeAt(at); if (at[1] < 2) rod([x, h, -2.9], [x, h, -2.4], 0.52, { both: false, seg: 10, paint: 'metal' }); rod([x, h, 3.1], [x, h, 3.42], 0.56, { both: false, seg: 8, paint: 'soot' }); }
      loaded(b, (c, r) => { const [x, h] = tubeAt([c, r]); rod([x, h, -2.7], [x, h, RACK.tip], 0.5, { both: false, r1: 0.1, seg: 10, paint: 'accent' }); if (r === 2) { rod([x, h, 2.9], [x, h, -0.9], 0.6, { both: false, seg: 10, paint: 'body' }); rod([x, h, -0.9], [x, h, -2.7], 0.6, { both: false, seg: 10, paint: 'accent' }); } });
    });
  });
}

/**
 * Their hulls: the drawing, how far under its middle the ground is (`foot`), and the radius its size goes by (`reach`: what shots, blasts and other ships meet, about its half length, its gun's reach not counted), and, where it is broad, `swings`: how much farther to the side another gives way to one that may turn (units);
 * and the mounts, what stands on a hull's ring: each kind's drawing, and where its guns hinge and fire from (vehicles.js).
 */
export const BREAKERS = Object.freeze({
  hulls: { light: { draw: body, foot: 3.4, reach: 8.6 } },
  mounts: {
    tank: { draw: tank, turns: TANK.foot[2], gun: TANK.gun, muzzles: [[0, TANK.gun[1], TANK.tip]], light: trackerAt(TANK.light, TANK.lightSize) },
    siegegun: { draw: siegegun, gun: SIEGE.hinge, lift: SIEGE.lift, tip: SIEGE.tip - SIEGE.out, plates: SIEGE.coils },
    rack: { draw: rack, turns: RACK.ring, gun: RACK.hinge, plates: TUBES.length, muzzles: TUBES.map((at) => [...tubeAt(at), RACK.tip]) },
    flaktank: { draw: flaktank, turns: FLAK.gun[2], gun: FLAK.gun, muzzles: [1, -1].map((s) => [s * FLAK.out, FLAK.gun[1] + FLAK.round, FLAK.tip]) },
  },
});
