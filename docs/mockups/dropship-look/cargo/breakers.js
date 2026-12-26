// D, Breakers: brutal. A ram for a prow, four great track pods, a furnace showing through its sides, and one huge gun.
import { TAU, belt, bench, dish, ease } from './fittings.js';
import { slab } from '../../../../src/gen/shipkit/groundparts.js';

/** A pod: a cleated belt round a raked frame, under its own armour. */
function pod(b, x, z, { w = 2.1, long = 1 } = {}) {
  const { c, bl, pair, move, rod, box, hull, detail, plate } = b, L = 2.75 * long;
  const line = [[z - L, 1.95], [z - L * 0.62, 0], [z + L * 0.66, 0], [z + L, 1.15], [z + L * 0.72, 2.75], [z - L * 0.6, 3.0]];
  pair((s) => slab(b, line, s * (x - w / 2), s * (x + w / 2), { paint: 'soot', ends: ['dark', 'dark'] }));
  detail(() => { // its cleats
    for (let i = 0; i < line.length; i++) {
      const [p, q] = [line[i], line[(i + 1) % line.length]], d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(d / 0.78)), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      if (i === 4) continue; // under the armour
      for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; bl([w + 0.16, 0.2, 0.36], [x, p[1] + (q[1] - p[1]) * t, p[0] + (q[0] - p[0]) * t], { paint: 'metal', rot: [-a, 0, 0] }); }
    }
  });
  // The wheel that drives it, seen in its side.
  move([x + w / 2, 1.45, z], (s) => ({ turn: [s.spin, 0, 0] }), () => {
    rod([x + w / 2 - 0.1, 1.45, z], [x + w / 2 + 0.2, 1.45, z], 1.02, { seg: 10, paint: 'metal', both: true });
    rod([x + w / 2 + 0.1, 1.45, z], [x + w / 2 + 0.34, 1.45, z], 0.42, { seg: 8, paint: 'accent', both: true });
    detail(() => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bl([0.14, 0.3, 0.3], [x + w / 2 + 0.24, 1.45 + Math.cos(a) * 0.72, z + Math.sin(a) * 0.72], { paint: 'dark', rot: [a, 0, 0] }); } });
  }, {});
  if (c) {
    const h = hull([[z - L * 1.12, 0.5, 0.2, 0.3, x, 2.35], [z - L * 0.55, 1.28, 0.95, 0.75, x, 2.55], [z + L * 0.45, 1.3, 1.0, 0.8, x, 2.55], [z + L * 1.08, 0.6, 0.35, 0.35, x, 2.35]], { section: 'fold', smooth: true, steps: 1, both: true, ends: ['accent', 'dark'] });
    plate(h, [z - L * 0.5, z + L * 0.35], [0.4, 2.6], { rise: 0.09, paint: 'patch', both: true });
    plate(h, [z - L * 0.95, z - L * 0.62], [-3, 3], { rise: 0.05, paint: 'accent', both: true });
  } else {
    box([w + 0.5, 1.15, L * 1.75], [x, 2.75, z + 0.1], { nose: [0.94, 0.55], tail: [0.94, 0.7], drop: [-0.2, -0.1], cut: 0.2 });
    box([w + 0.1, 0.32, L * 1.05], [x, 3.14, z + 0.15], { paint: 'patch', cut: 0.1 });
    bl([w + 0.62, 0.5, 0.55], [x, 2.6, z - L * 0.62], { paint: 'accent', cut: 0.1 });
    bl([0.24, 0.95, L * 0.85], [x + w / 2 + 0.24, 2.15, z + 0.2], { paint: 'patch', cut: 0.06, rot: [0, 0, -0.12] });
  }
  bl([0.12, 0.22, 0.7], [x + w / 2 + (c ? 0.2 : 0.24), c ? 2.75 : 2.95, z - L * (c ? 0.2 : 0.45)], { paint: 'lamp' });
}

/** The hull all three have: `long` more or less of it, its deck flat behind the ram. */
function hullD(b, { back = 6.4 } = {}) {
  const { c, shell, box, bl, pair, vent, row, rod, hose, detail, drum, hull } = b;
  shell(c ? [[-6.6, 1.4, 0.5, 0.6, 0, 2.2], [-4.6, 2.25, 1.15, 1.0, 0, 2.3], [1, 2.45, 1.35, 1.1, 0, 2.3], [back - 1.4, 2.3, 1.3, 1.0, 0, 2.4], [back, 1.6, 0.8, 0.7, 0, 2.5]] : [[-6.4, 1.9, 0.7, 0.7, 0, 2.2], [-4.7, 2.4, 1.25, 1.05, 0, 2.3], [back - 1.5, 2.45, 1.35, 1.05, 0, 2.3], [back, 2.1, 0.9, 0.85, 0, 2.4]],
    { laps: c ? [[[-5.6, -3.9], [0, 2.6]], [[back - 2.6, back - 0.6], [0, 2.4], { paint: 'patch' }]] : [[[-5.8, -4.2], [0, 2.8]], [[-4.1, -2.4], [0, 2.8]]] });
  for (const z of [-3.6, 3.7]) { rod([1.6, 1.7, z], [3.2, 1.6, z], 0.55, { both: true, seg: 8 }); bl([1.6, 0.5, 1.7], [2.6, 2.75, z], { paint: 'dark', cut: 0.12 }); }
  // The ram.
  if (c) {
    hull([[-9.6, 0.1, 0.35, 0.5, 0, 1.35], [-8.4, 0.75, 0.8, 0.85, 0, 1.5], [-6.9, 1.9, 1.15, 1.1, 0, 1.75], [-5.7, 2.3, 1.15, 1.05, 0, 2.0]], { section: 'fold', smooth: true, steps: 3, cuts: [-8.6], paint: (z) => (z < -8.6 ? 'metal' : 'body') });
    hull([[-9.3, 0.12, 0.3, 0.3, 2.0, 1.15], [-7.6, 0.42, 0.6, 0.55, 2.55, 1.45], [-5.6, 0.55, 0.65, 0.6, 2.35, 1.9]], { section: 'fold', smooth: true, steps: 3, both: true, cuts: [-8.2], paint: (z) => (z < -8.2 ? 'accent' : 'patch') });
    bl([2.5, 0.12, 0.35], [0, 2.93, -6.9], { paint: 'lamp', rot: [0.32, 0, 0] });
  } else {
    pair((s) => slab(b, [[-9.1, 0.75], [-8.2, 0.35], [-6.0, 0.7], [-5.6, 3.1], [-6.5, 3.15], [-8.0, 2.0]], s * 0.02, s * 2.9, { paint: 'body', ends: ['patch', 'patch'] }));
    for (const x of [0.75, 1.55, 2.35]) box([0.52, 0.75, 2.3], [x, 1.25, -8.9], { paint: x === 1.55 ? 'metal' : 'accent', nose: [0.35, 0.3], cut: 0.08, both: true });
    pair((s) => slab(b, [[-9.7, 1.0], [-7.6, 0.2], [-5.6, 0.8], [-5.3, 3.5], [-6.4, 3.55]], s * 2.9, s * 3.35, { paint: 'patch', ends: ['patch', 'patch'] }));
    vent([3.6, 0.45], [0, 2.72, -7.1], { rot: [0.72, 0, 0], slats: 3 });
  }
  // The furnace between the pods, its slats at either flank, and its pipes.
  vent([1.7, 1.05], [c ? 2.42 : 2.5, 2.2, 0.05], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.34, frame: c ? 'patch' : 'dark' });
  detail(() => hose([[1.95, 1.4, -1.2], [2.75, 1.25, -0.3], [2.75, 1.25, 0.6], [1.95, 1.4, 1.4]], 0.15, { paint: 'metal' }));
  // Its stern: two throats, and a door between.
  drum([1.15, 2.35], [[back + 0.45, 0.62, 0.56, 'soot'], [back - 0.1, 0.5, 0.46, 'fire', 0.5], [back - 0.12, 0.001, 0.001, 'fire', 0.9]].reverse(), { seg: 10, both: true });
  drum([1.15, 2.35], [[back - 0.4, 0.8, 0.72, 'dark'], [back + 0.45, 0.74, 0.68, 'metal'], [back + 0.45, 0.6, 0.55, 'soot']], { seg: 10, both: true });
}

/** Two stacks at the back corners of the deck, hot inside. */
function stacks(b, x, y, z) {
  const { box, bl, vent, c } = b;
  box([1.0, 1.7, 1.5], [x, y + 0.5, z], { rot: [-0.45, 0, 0], cut: 0.16, paint: c ? 'body' : 'dark', tail: [0.85, 0.85] });
  vent([0.68, 1.05], [x, y + 0.86, z + 0.76], { rot: [0.45, Math.PI, 0], slats: 3, deep: 0.16, frame: 'metal' });
  bl([1.06, 0.26, 0.3], [x, y + 1.15, z - 0.35], { paint: 'accent', rot: [-0.45, 0, 0] });
}

/** The light gun that tracks ships: a small house and two barrels on a ring of its own at `at`; turns by `turrets[n]`. */
export function tracker(b, at, n = 1, u = 1) {
  const { c, box, bl, barrel, move, rod } = b, [x, y, z] = at;
  rod([x, y - 0.5, z], [x, y + 0.2, z], 0.62 * u, { paint: 'dark', seg: 10 });
  move([x, y, z], (s) => ({ turn: [0, s.turrets[n].yaw, 0] }), () => {
    box([0.95 * u, 0.62 * u, 1.25 * u], [x, y + 0.42 * u, z + 0.12 * u], { both: false, nose: c ? [0.6, 0.6] : [0.9, 0.55], tail: [0.8, 0.8], cut: 0.12 * u, paint: 'patch' });
    bl([0.5 * u, 0.1 * u, 0.06], [x, y + 0.62 * u, z - 0.46 * u], { paint: 'lamp', both: false });
    move([x, y + 0.42 * u, z - 0.2 * u], (s) => ({ turn: [s.turrets[n].pitch, 0, 0], slide: [0, 0, 0.16 * s.turrets[n].kick] }), () => {
      for (const q of [-0.62, 0.62]) { box([0.24 * u, 0.36 * u, 1.0 * u], [x + q * u, y + 0.42 * u, z - 0.2 * u], { both: false, paint: 'dark', cut: 0.05 }); barrel([x + q * u, y + 0.46 * u], z - 2.1 * u, z - 0.6 * u, [[0, 0.1 * u, 'accent'], [0.18, 0.1 * u, 'metal'], [0.2, 0.07 * u, 'metal'], [1, 0.08 * u, 'dark']], 0.045 * u, { seg: 6, deep: 0.2, both: false }); }
      bl([1.3 * u, 0.2 * u, 0.24 * u], [x, y + 0.42 * u, z - 0.1 * u], { paint: 'dark', both: false });
    });
  });
}

function tank(b) {
  const { c, box, bl, barrel, move, shell, vent, row, rod, hose, detail, drum, plate, hull, tag } = b, T = [0, 3.62, 0.5], y = 4.95;
  hullD(b); pod(b, 3.75, -3.75); pod(b, 3.75, 3.85); stacks(b, 1.55, 3.6, 5.0);
  drum([0, 0], [[3.3, 2.5, 2.5, 'dark'], [3.72, 2.45, 2.45, 'metal'], [3.78, 2.2, 2.2, 'soot'], [3.78, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, 0.5] });
  move(T, (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    if (c) {
      const h = shell([[-3.4, 1.2, 0.3, 0.7, 0, y - 0.1], [-1.9, 2.5, 1.0, 1.05, 0, y], [1.4, 3.0, 1.35, 1.15, 0, y], [3.9, 2.4, 1.05, 0.8, 0, y + 0.1], [5.2, 1.2, 0.5, 0.35, 0, y + 0.3]], { steps: 3 });
      plate(h, [-1.6, 0.6], [1.0, 2.8], { rise: 0.1, paint: 'patch', both: true }); plate(h, [0.75, 2.9], [1.0, 2.8], { rise: 0.1, both: true }); plate(h, [3.1, 3.7], [-4, 4], { rise: 0.07, paint: 'accent' });
      hull([[-3.6, 0.1, 0.2, 0.3, 2.35, y - 0.15], [-1.6, 0.42, 0.75, 0.75, 2.9, y - 0.05], [1.6, 0.4, 0.75, 0.7, 3.15, y], [3.2, 0.1, 0.3, 0.3, 2.9, y + 0.1]], { section: 'fold', smooth: true, steps: 1, both: true, paint: (z) => (z < -2.4 ? 'accent' : 'body'), cuts: [-2.4] });
    } else {
      shell([[-2.9, 1.7, 0.6, 0.9, 0, y - 0.1], [-1.7, 2.6, 1.15, 1.15, 0, y], [2.9, 2.75, 1.3, 1.15, 0, y], [4.6, 2.2, 1.0, 0.6, 0, y + 0.15]], { section: 'block', paint: 'dark' });
      for (const [z, x, w] of [[-1.9, 2.5, 0.35], [0.6, 2.75, 0.3], [3.0, 2.75, 0.25]]) box([0.75, 2.0, 2.35], [x + 0.15, y + 0.05, z], { nose: [0.9, z < 0 ? 0.6 : 0.95], cut: 0.2, rot: [0, -w * 0.3, 0.14] });
      box([3.6, 0.36, 2.6], [0, y + 1.32, 0.1], { cut: 0.12, both: false }); box([2.9, 0.3, 1.2], [0, y + 1.4, 2.3], { cut: 0.1, paint: 'accent', both: false });
      bl([0.8, 0.5, 1.0], [2.62, y + 0.1, -2.0], { paint: 'accent', cut: 0.1 });
    }
    // The hammer gun: a caged breech with its coils lit, a square barrel, a muzzle as big as a door.
    const g = y - 0.05;
    move([0, g, -2.4], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      box([2.7, 1.75, 1.7], [0, g, -3.1], { both: false, nose: [0.75, 0.8], cut: 0.25, paint: c ? 'patch' : 'body' });
      for (const q of [0.92]) { rod([q, g + 0.62, -3.4], [q, g + 0.62, -6.0], 0.2, { both: true, paint: 'dark', seg: 6 }); rod([q, g + 0.62, -5.9], [q, g + 0.62, -6.9], 0.12, { both: true, paint: 'metal', seg: 6 }); }
      move([0, g, -4], (s) => ({ slide: [0, 0, 1.5 * s.kick] }), () => {
        barrel([0, g], -11.2, -3.3, [[0, 0.86, 'accent'], [0.06, 0.95, 'accent'], [0.11, 0.95, 'dark'], [0.11, 0.7, 'heat'], [0.14, 0.7, 'heat'], [0.14, 0.95, 'body'], [0.24, 0.95, 'body'], [0.26, 0.56, 'metal'], [0.52, 0.6, 'metal'], [0.52, 0.78, 'body'], [0.6, 0.84, 'body'], [0.6, 0.62, 'vein'], [0.66, 0.62, 'vein'], [0.66, 0.84, 'dark'], [0.7, 0.84, 'dark'], [0.7, 0.62, 'vein'], [0.76, 0.62, 'vein'], [0.76, 0.84, 'dark'], [0.8, 0.84, 'dark'], [0.8, 0.62, 'vein'], [0.86, 0.62, 'vein'], [0.86, 0.95, 'dark'], [1, 0.95, 'dark']], 0.5, { ring: c ? 'round' : 'square', seg: 14, deep: 1.2, glow: 'vein', flat: c ? 1 : 0.92 });
        bl([0.24, 0.3, 1.1], [0.9, g, -10.3], { paint: 'dark' }); // the brake's side slots
        bl([0.5, 0.2, 2.1], [0, g + 0.92, -7.6], { paint: c ? 'patch' : 'body', both: false, cut: 0.06 });
        k4(b, g);
      });
    });
    // Right: a box of missiles that tips up. Left: the gun that follows ships.
    const mx = 2.2, my = y + (c ? 1.25 : 1.5);
    move([mx, my, 2.6], (s) => ({ turn: [0.42 * s.act, 0, 0] }), () => {
      box([1.9, 1.05, 2.9], [mx, my + 0.42, 1.6], { both: false, cut: 0.14 }); box([2.0, 0.3, 0.9], [mx, my + 0.9, 2.1], { both: false, cut: 0.08, paint: 'accent' });
      for (const i of [-1, 0, 1]) for (const j of [0, 1]) { bl([0.5, 0.42, 0.12], [mx + i * 0.58, my + 0.2 + j * 0.46, 0.13], { paint: 'soot', both: false }); bl([0.26, 0.24, 0.2], [mx + i * 0.58, my + 0.2 + j * 0.46, 0.1], { paint: 'lamp', both: false }); }
    });
    bl([0.7, 0.5, 0.6], [mx, my - 0.05, 2.6], { paint: 'dark', both: false });
    tracker(b, [-1.9, y + (c ? 1.35 : 1.62), 1.0], 1, 1.15);
    // Its back: bins, a hatch, an aerial, lamps.
    bl([1.5, 0.9, 0.9], [1.15, y + 0.1, c ? 4.6 : 4.8], { paint: 'dark', cut: 0.14 }); vent([1.1, 0.5], [1.15, y + 0.12, c ? 5.12 : 5.3], { rot: [0, Math.PI, 0], slats: 3 });
    detail(() => { rod([0.4, y + 0.9, 3.2], [0.4, y + 1.72, 3.2], 0.5, { paint: 'dark', seg: 8 }); rod([-0.9, y + 1.2, 3.6], [-1.1, y + 4.2, 4.3], 0.05, { paint: 'metal', seg: 4 }); });
    row([0.55, y + 0.98, c ? -2.2 : -2.05], [1.3, y + 0.9, c ? -2.1 : -2.05], 2, [0.4, 0.14, 0.2], 'lamp');
  });
}
/** Hoses into the breech. */
const k4 = (b, g) => b.detail(() => b.hose([[0.75, g + 0.55, -4.2], [1.2, g - 0.2, -4.6], [0.8, g - 0.5, -5.8]], 0.1, { paint: 'metal' }));


function siege(b) {
  const { c, box, bl, barrel, move, vent, row, rod, hose, detail, drum, plate, hull, load, pair } = b, H = [0, 5.0, 3.6], y = H[1], z = H[2];
  hullD(b); pod(b, 3.75, -3.75); pod(b, 3.75, 3.85);
  // Its cradle: two cheeks as thick as the ram, and the rams that lift the gun.
  pair((s) => slab(b, [[0.4, 3.2], [1.6, 4.6], [2.9, 5.9], [4.3, 5.9], [5.5, 4.4], [5.9, 3.0]], s * 1.75, s * 2.35, { paint: c ? 'body' : 'patch', ends: ['body', 'body'] }));
  rod([2.2, y, z], [2.62, y, z], 0.78, { both: true, seg: 10, paint: 'accent' }); rod([2.6, y, z], [2.74, y, z], 0.4, { both: true, seg: 8, paint: 'metal' });
  vent([1.3, 0.6], [2.37, 3.95, 3.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
  // Its legs: a pair thrown out between the pods, a pair of spades behind.
  const down = (s) => 1 - ease(s.act, 0, 0.42);
  bl([1.2, 1.0, 1.3], [2.6, 3.2, 0.05], { paint: 'dark', cut: 0.1 });
  move([3.0, 3.5, 0.05], (s) => ({ turn: [0, 0, 1.75 * down(s)] }), () => {
    rod([3.0, 3.5, -0.6], [3.0, 3.5, 0.7], 0.42, { both: true, seg: 8, paint: 'metal' });
    box([4.6, 0.75, 0.95], [5.0, 2.55, 0.05], { rot: [0, 0, -0.44], cut: 0.14, paint: c ? 'body' : 'patch' }); bl([2.2, 0.16, 0.6], [4.6, 3.16, 0.05], { paint: 'accent', rot: [0, 0, -0.44] });
    rod([5.2, 1.95, 0.05], [7.0, 1.1, 0.05], 0.2, { both: true, seg: 6, paint: 'metal' });
    box([1.5, 0.5, 1.9], [7.1, 0.3, 0.05], { cut: 0.16, paint: 'dark' }); rod([7.05, 0.3, 0.05], [7.05, 1.6, 0.05], 0.36, { both: true, seg: 8, paint: 'metal' });
    for (const q of [-0.62, 0.7]) bl([0.34, 0.8, 0.3], [7.4, -0.12, q], { paint: 'accent', top: [1, 1] });
  });
  bl([1.0, 1.0, 0.9], [1.9, 3.1, 6.2], { paint: 'dark', cut: 0.1 });
  move([1.9, 3.1, 6.5], (s) => ({ turn: [-1.7 * down(s), 0, 0] }), () => {
    rod([1.35, 3.1, 6.5], [2.45, 3.1, 6.5], 0.4, { both: true, seg: 8, paint: 'metal' });
    box([0.9, 0.8, 4.0], [1.9, 1.95, 8.0], { rot: [0.62, 0, 0], cut: 0.14, paint: c ? 'body' : 'patch' }); bl([0.6, 0.16, 1.8], [1.9, 2.72, 7.7], { paint: 'accent', rot: [0.62, 0, 0] });
    box([1.9, 1.7, 0.5], [1.9, 0.35, 9.7], { rot: [0.5, 0, 0], cut: 0.14, paint: 'accent', nose: [0.7, 0.8] });
    for (const q of [1.3, 2.5]) bl([0.3, 1.0, 0.36], [q, -0.1, 9.75], { paint: 'metal', rot: [0.5, 0, 0] });
  });
  // The gun: a jacket of coils, and the tube that runs out of it.
  move(H, (s) => ({ turn: [0.72 * ease(s.act, 0.36, 0.78), 0, 0] }), () => {
    box([3.1, 2.3, 2.6], [0, y, z + 0.4], { both: false, cut: 0.3, tail: [0.85, 0.85] });
    box([2.5, 0.3, 1.7], [0, y + 1.24, z + 0.3], { both: false, paint: 'accent', cut: 0.1 });
    vent([1.7, 1.2], [0, y, z + 1.76], { rot: [0, Math.PI, 0], slats: 4 });
    barrel([0, y], -6.2, z - 0.7, [[0, 1.42, 'accent'], [0.07, 1.42, 'accent'], [0.09, 1.0, 'dark'], [0.93, 1.0, 'dark'], [1, 1.4, 'dark']], 1.12, { ring: c ? 'round' : 'square', seg: 14, deep: 1.4 });
    for (let i = 0; i < 6; i++) { // its ribs, with a coil between each two
      const q = 1.55 - i * 1.32, ring = c ? 'round' : 'square';
      if (b.fine) drum([0, y], [[q - 0.3, 1.0, 1.0, 'body'], [q - 0.3, 1.38, 1.38, 'body'], [q + 0.3, 1.38, 1.38, 'body'], [q + 0.3, 1.0, 1.0, 'body']], { ring, seg: 12, both: false });
      load(0, i, () => drum([0, y], [[q - 1.02, 1.0, 1.0, 'vein'], [q - 1.02, 1.24, 1.24, 'vein'], [q - 0.3, 1.24, 1.24, 'vein'], [q - 0.3, 1.0, 1.0, 'vein']], { ring, seg: 12, both: false }));
    }
    for (const q of [-1.1, 1.1]) if (q > 0) { box([0.42, 0.5, 8.2], [1.15, y + 1.2, -1.9], { cut: 0.1, paint: c ? 'patch' : 'body' }); rod([1.2, y - 1.05, 1.9], [1.2, y - 1.05, -3.6], 0.24, { both: true, seg: 6, paint: 'dark' }); rod([1.2, y - 1.05, -3.5], [1.2, y - 1.05, -5.4], 0.14, { both: true, seg: 6, paint: 'metal' }); }
    move([0, y, -4], (s) => ({ slide: [0, 0, 1.6 * s.kick - 4.6 * ease(s.act, 0.7, 1)] }), () => {
      barrel([0, y], -7.6, -0.4, [[0, 1.12, 'accent'], [0.14, 1.2, 'accent'], [0.16, 0.92, 'heat'], [0.22, 0.92, 'heat'], [0.24, 0.84, 'metal'], [0.5, 0.84, 'metal'], [0.52, 0.92, 'patch'], [0.56, 0.92, 'patch'], [0.58, 0.84, 'metal'], [0.95, 0.84, 'metal'], [0.95, 1.13, 'dark'], [1, 1.13, 'dark']], 0.66, { ring: c ? 'round' : 'square', seg: 14, deep: 1.5, glow: 'vein' });
    });
  });
  // Its next shells, in plain sight on the deck behind.
  for (const x of [0, 0.95]) { rod([x, 3.75, 4.9], [x, 3.75, 6.5], 0.4, { both: x > 0, seg: 8, paint: 'accent' }); rod([x, 3.75, 6.5], [x, 3.75, 6.95], 0.4, { both: x > 0, seg: 8, r1: 0.12, paint: 'lamp' }); }
  // Hoses, and the sight on its shoulder.
  detail(() => hose([[2.0, 3.6, 5.7], [2.8, 4.3, 5.2], [2.7, 5.0, 4.4]], 0.13, { paint: 'metal' }));
  box([0.7, 1.7, 1.0], [1.7, 3.6, -2.2], { both: false, paint: 'patch' }); bl([0.42, 0.42, 0.1], [1.7, 4.1, -2.72], { both: false, paint: 'lamp' });
  row([-0.4, c ? 3.52 : 3.6, -2.6], [-1.0, c ? 3.42 : 3.6, -2.6], 2, [0.4, 0.2, 0.3], 'lamp', { both: false });
}

function flak(b) {
  const { c, box, bl, barrel, move, shell, vent, row, rod, detail, drum, plate, pair, hull } = b, y = 6.3, X = 2.75, Z = 0.9;
  hullD(b); pod(b, 3.75, -3.75); pod(b, 3.75, 3.85);
  drum([0, 0], [[3.3, 2.6, 2.6, 'dark'], [3.75, 2.5, 2.5, 'metal'], [3.8, 2.2, 2.2, 'soot'], [3.8, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, Z] });
  row([0.5, c ? 3.5 : 3.6, -3.0], [1.1, c ? 3.35 : 3.6, -3.0], 2, [0.42, 0.2, 0.3], 'lamp');
  move([0, 3.7, Z], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    if (c) { const h = shell([[-1.6, 0.6, 1.0, 0.8, 0, 4.7], [-0.4, 1.15, 2.2, 1.0, 0, 4.7], [2.0, 1.25, 2.3, 1.0, 0, 4.7], [4.4, 0.9, 1.1, 0.8, 0, 4.8]], { steps: 3 }); plate(h, [-0.2, 1.8], [0, 2.2], { rise: 0.1, paint: 'patch', both: true }); plate(h, [2.2, 2.9], [-3.2, 3.2], { rise: 0.08, paint: 'accent' }); }
    else { shell([[-1.5, 0.9, 1.4, 1.0, 0, 4.7], [-0.4, 1.3, 2.4, 1.0, 0, 4.7], [2.2, 1.3, 2.4, 1.0, 0, 4.7], [3.4, 1.1, 1.0, 1.0, 0, 4.7]], { section: 'block' }); box([1.7, 0.36, 2.0], [0, 7.2, 0.8], { both: false, paint: 'accent', cut: 0.12 }); }
    vent([1.0, 1.3], [0, 5.0, c ? -1.35 : -1.52], { slats: 5 });
    // The hopper behind, its shells going over and down into each gun.
    box([4.6, 2.2, 2.3], [0, 4.95, 4.6], { both: false, cut: 0.25, paint: c ? 'body' : 'patch', nose: [0.9, 0.95] }); bl([3.4, 0.2, 1.4], [0, 6.12, 4.6], { both: false, paint: 'dark' });
    vent([1.0, 0.8], [1.35, 5.0, 5.78], { rot: [0, Math.PI, 0], slats: 3 }); bl([1.1, 0.5, 2.36], [1.65, 5.9, 4.6], { paint: 'accent', cut: 0.1 });
    belt(b, [1.55, 5.95, 3.1], 1.45, 0.62, 0.05, Math.PI - 0.35, 8);
    move([0, y, Z], (s) => ({ turn: [s.turrets[0].pitch, 0, 0] }), () => {
      rod([1.0, y, Z], [X - 0.6, y, Z], 0.62, { both: true, seg: 10, paint: 'metal' });
      if (c) hull([[-0.9, 1.2, 1.2, 1.2, X, y], [-0.3, 1.5, 1.5, 1.5, X, y], [1.5, 1.45, 1.45, 1.45, X, y], [2.5, 0.7, 0.7, 0.7, X, y]], { section: 'round', smooth: true, steps: 1, both: true, cuts: [0.4], paint: (q) => (q < -0.3 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
      else { box([2.9, 2.8, 2.5], [X, y, 0.85], { cut: 0.5, tail: [0.8, 0.8] }); box([3.0, 0.5, 1.2], [X, y + 0.95, 0.8], { paint: 'accent', cut: 0.1 }); vent([1.1, 1.1], [X + 1.47, y - 0.2, 0.9], { rot: [0, -Math.PI / 2, 0], slats: 4 }); }
      bl([0.5, 0.7, 1.3], [1.45, y + 0.75, 1.4], { paint: 'dark' });
      move([X, y, 0], (s) => ({ turn: [0, 0, s.spin] }), () => { // seven barrels round one
        rod([X, y, 0.0], [X, y, -5.6], 0.34, { both: true, seg: 8, paint: 'dark' }); rod([X, y, -5.5], [X, y, -5.9], 0.34, { both: true, r1: 0.1, seg: 8, paint: 'lamp' });
        for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, q = [X + Math.sin(a) * 0.88, y + Math.cos(a) * 0.88]; barrel(q, -6.6, -0.1, [[0, 0.29, 'accent'], [0.14, 0.29, 'accent'], [0.16, 0.2, 'heat'], [0.3, 0.2, 'metal'], [1, 0.25, 'metal']], 0.15, { seg: 6, deep: 0.4, both: true }); }
        for (const q of [-4.9, -2.2]) drum([X, y], [[q, 0.3, 0.3, 'body'], [q, 1.24, 1.24, 'body'], [q + 0.42, 1.24, 1.24, 'dark'], [q + 0.42, 0.3, 0.3, 'dark']], { seg: 12, both: true });
      });
    });
    dish(b, [0, 8.7, 2.5], 1.35, 2.0);
    detail(() => { rod([0.7, 6.2, 2.6], [1.0, 9.6, 3.3], 0.05, { seg: 4, paint: 'metal', both: true }); });
  });
}

export function breaker(k, side, kind) { const b = bench(k, side); ({ tank, siege, flak })[kind](b); }
