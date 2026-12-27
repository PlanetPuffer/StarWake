// The ground war's vehicles, for its pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 7): each navy's two platforms, a light
// hull (the game's own, as built) and a heavy one, a ring on each, what stands on the ring, the three ways a shield vehicle could be, and the
// two command crawlers. Lengths are the game's; -z is the front. The Hegemony's has every mount; the Compact's has those the game has.
import { VEHICLE_PAINTS } from '../../../src/gen/palettes.js';
import { ATTACKERS } from '../../../src/gen/shipkit/vehicles.js';
import { TAU, ngon, slab, stack } from '../../../src/gen/shipkit/groundparts.js';
import { bench, dish, ease, lifts, posed, tracker, yaws } from '../../../src/gen/shipkit/vehicleparts.js';

const near = (a, b) => Math.abs(a - b) < 1e-6;
/** The game's own tank less its turret: the light hull and its ring. A turret is what turns about its foot (`turnsAt`). */
const bare = (side) => (k) => { const { turnsAt: z } = ATTACKERS[`${side} tank`]; ATTACKERS[`${side} tank`].draw({ ...k, move: (at, ...rest) => (at[0] === 0 && near(at[2], z) ? -1 : k.move(at, ...rest)) }); };
/** Only the turret of the game's `side kind`, to stand on something else. */
export function turretOf(side, kind, k) {
  const { turnsAt: z, draw } = ATTACKERS[`${side} ${kind}`], w = { ...k };
  let live = false;
  for (const [name, f] of Object.entries(k)) if (typeof f === 'function') w[name] = (...a) => (live ? f(...a) : ['turned', 'place', 'detail', 'load', 'ride'].includes(name) ? a.at(-1)?.() : undefined);
  w.move = (at, pose, inner, o) => { if (live) return k.move(at, pose, inner, o); if (at[0] !== 0 || !near(at[2], z)) return -1; live = true; const id = k.move(at, pose, inner, o); live = false; return id; };
  draw(w);
}

// ---------- the Hegemony's heavy hull ----------
const H = { z: 1.2, y: 5.0, pods: [-8.6, 0.2, 9.0], x: 5.0 }, POD = { wide: 2.7, long: 3.7 };
/** One pod each side at `z`, `X` out and `u` times the heavy hull's: a cleated belt under its own armour, the raised one `mid`. */
function pod(b, X, z, u = 1, mid = false) {
  const { box, bl, pair, rod, detail } = b, w = POD.wide * u, L = POD.long * u, out = X + w / 2, up = mid ? 0.3 * u : 0;
  const line = [[z - L, 2.5], [z - L * 0.62, 0], [z + L * 0.66, 0], [z + L, 1.5], [z + L * 0.72, 3.5], [z - L * 0.6, 3.8]].map(([q, y]) => [q, y * u]);
  pair((s) => slab(b, line, s * (X - w / 2), s * out, { paint: 'soot', ends: ['dark', 'dark'] }));
  for (const [q, r] of [[-1.75, 1.15], [1.85, 1.15], [0.05, 0.8]]) { rod([out - 0.1, (r + 0.5) * u, z + q * u], [out + 0.22 * u, (r + 0.5) * u, z + q * u], r * u, { seg: 12, paint: 'metal', both: true }); rod([out + 0.1, (r + 0.5) * u, z + q * u], [out + 0.4 * u, (r + 0.5) * u, z + q * u], r * u * 0.42, { seg: 8, paint: 'accent', both: true }); }
  detail(() => { for (let i = 0; i < 6; i++) bl([w + 0.18, 0.24 * u, 0.42 * u], [X, 0.02, line[1][0] + ((line[2][0] - line[1][0]) * (i + 0.5)) / 6], { paint: 'metal' }); });
  box([w + 0.6 * u, 1.4 * u, L * 1.78], [X, 3.5 * u + up, z + 0.1 * u], { nose: [0.94, 0.5], tail: [0.94, 0.7], drop: [-0.25 * u, -0.1 * u], cut: 0.24 * u });
  box([w + 0.14 * u, 0.4 * u, L * 1.1], [X, 4.05 * u + up, z + 0.2 * u], { paint: 'patch', cut: 0.1 * u });
  bl([0.24 * u, 1.0 * u, L], [out + 0.3 * u, 2.95 * u, z + 0.1 * u], { paint: mid ? 'accent' : 'patch', cut: 0.08 * u });
  bl([0.3 * u, 0.24 * u, 1.3 * u], [out + 0.36 * u, 3.6 * u + up, z - 1.2 * u], { paint: 'lamp' });
}
function heavyHegemony(k) {
  const b = bench(k), { hull, plate, box, bl, pair, vent, rod, drum, row, detail, hose } = b;
  const h = hull([[-11, 2.4, 0.9, 0.8, 0, 2.9], [-8.6, 3.3, 1.7, 1.3, 0, 3.0], [10, 3.4, 1.8, 1.3, 0, 3.0], [12.4, 2.8, 1.2, 1.0, 0, 3.1]], { section: 'belt', steps: 2, ends: ['dark', 'dark'] });
  for (const z of [[-10.2, -8.0], [-7.9, -5.6], [-5.5, -3.6]]) plate(h, z, [0, 2.8], { rise: 0.08, lift: 0.18, both: true });
  // Three pods a side, the belts of the light hull's grown, the middle one's armour higher.
  for (const z of H.pods) { pod(b, H.x, z, 1, z === H.pods[1]); rod([2.4, 2.2, z], [H.x - 0.8, 2.0, z], 0.72, { both: true, seg: 8 }); }
  // A plough where the light one has a ram: one blade across, its cutting teeth, two arms to the hull.
  pair((s) => slab(b, [[-15.2, 0.7], [-13.9, 0.15], [-12.6, 0.5], [-12.1, 4.2], [-13.0, 4.7], [-13.9, 2.6]], s * 0.03, s * 6.5, { paint: 'body', ends: ['patch', 'patch'] }));
  pair((s) => slab(b, [[-15.8, 0.9], [-13.6, 0.1], [-11.7, 0.6], [-11.4, 4.8], [-12.7, 5.1]], s * 6.5, s * 7.0, { paint: 'patch', ends: ['patch', 'patch'] }));
  for (const [x, p] of [[1.0, 'metal'], [2.3, 'accent'], [3.6, 'metal'], [4.9, 'accent'], [6.0, 'metal']]) box([0.72, 0.8, 2.6], [x, 0.95, -14.9], { paint: p, nose: [0.3, 0.3], cut: 0.1, both: true });
  box([1.5, 1.2, 5.4], [2.2, 3.0, -10.6], { paint: 'dark', cut: 0.2, both: true }); vent([5.4, 0.6], [0, 4.1, -12.95], { rot: [0.5, 0, 0], slats: 4 });
  for (const x of [3.9, 4.9]) bl([0.7, 0.4, 0.3], [x, 4.86, -12.7], { paint: 'lamp' });
  // Its deck: the ring the mounts stand on, the engine house behind with four stacks, bins, a light gun of its own at the front.
  bl([6.2, 0.5, 11.6], [0, 4.85, 1.0], { both: false, paint: 'body', cut: 0.12 }); for (const z of [-3.4, 5.6]) bl([6.3, 0.3, 0.7], [0, 5.02, z], { both: false, paint: 'accent', cut: 0.08 });
  drum([0, 0], [[4.7, 3.7, 3.7, 'dark'], [5.15, 3.6, 3.6, 'metal'], [5.18, 3.1, 3.1, 'accent'], [5.22, 2.9, 2.9, 'soot'], [5.22, 0.001, 0.001, 'soot']], { seg: 22, both: false, stand: [0, H.z] });
  box([5.8, 1.7, 4.6], [0, 5.0, 9.7], { both: false, cut: 0.4, nose: [0.85, 0.6], tail: [0.9, 0.7] }); bl([4.4, 0.3, 1.2], [0, 5.95, 9.3], { both: false, paint: 'accent' });
  for (const [x, z] of [[1.9, 9.0], [1.9, 11.0]]) { box([1.2, 2.3, 1.6], [x, 6.3, z], { rot: [-0.42, 0, 0], cut: 0.2, paint: 'dark', tail: [0.85, 0.85] }); vent([0.8, 1.3], [x, 6.7, z + 0.86], { rot: [0.42, Math.PI, 0], slats: 3, deep: 0.18, frame: 'metal' }); }
  vent([1.9, 1.2], [3.42, 2.9, 4.6], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.4 }); vent([1.9, 1.2], [3.42, 2.9, -4.2], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.4 });
  drum([1.5, 3.1], [[12.2, 0.001, 0.001, 'fire', 0.9], [12.24, 0.7, 0.6, 'fire', 0.5], [13.0, 0.85, 0.75, 'soot']], { seg: 10, both: true });
  drum([1.5, 3.1], [[11.8, 1.08, 0.95, 'dark'], [13.0, 1.0, 0.9, 'metal'], [13.0, 0.8, 0.7, 'soot']], { seg: 10, both: true });
  row([-1.4, 4.8, -6.2], [1.4, 4.8, -6.2], 4, [0.5, 0.2, 0.3], 'lamp', { both: false }); box([2.4, 0.8, 1.7], [0, 5.05, -7.9], { both: false, paint: 'dark', cut: 0.15 });
  hose([[2.6, 5.2, 7.4], [3.4, 5.2, 6.4], [3.4, 4.9, 4.6]], 0.16, { paint: 'metal' });
  box([1.1, 1.3, 2.6], [4.9, 4.7, 8.4], { paint: 'dark', cut: 0.16, both: true }); detail(() => hose([[4.6, 4.0, -7.4], [4.6, 5.0, -7.4], [4.6, 5.0, -9.4], [4.6, 4.0, -9.4]], 0.09, { paint: 'metal' }));
  box([1.8, 0.7, 2.2], [-4.9, 4.9, -8.2], { both: false, paint: 'dark', cut: 0.14 }); tracker(b, [-4.9, 5.4, -8.2], 1.2);
}

// ---------- the Compact's heavy hull: two blades joined over open air ----------
const C = { z: 1.4, y: 4.6, x: 6.1 };
function heavyCompact(k) {
  const b = bench(k), { hull, plate, box, bl, vent, rod, drum, row, detail, hose, wing, fin } = b, X = C.x;
  const h = hull([[-15.4, 0.06, 0.1, 0.16, X - 0.9, 1.7], [-12.4, 0.8, 0.6, 0.7, X - 0.5, 1.85], [-6, 1.55, 1.15, 1.15, X, 2.1], [2, 1.75, 1.35, 1.25, X, 2.25], [8.6, 1.5, 1.2, 1.0, X, 2.4], [11.2, 0.95, 0.75, 0.65, X, 2.55]],
    { section: 'fold', smooth: true, steps: 3, both: true, ends: ['dark', 'dark'], cuts: [-13.2], paint: (z, s) => (z < -13.2 ? 'accent' : s > 3.2 ? 'dark' : 'body') });
  for (const [z, p] of [[[-11.6, -8.8], 'body'], [[-8.6, -6.6], 'patch'], [[4.4, 6.4], 'patch'], [[6.6, 8.2], 'accent']]) plate(h, z, [0, 2.4], { rise: 0.1, lift: 0.1, both: true, slant: 0.5, paint: p });
  bl([0.34, 0.2, 14.5], [X, 0.98, -1.6], { paint: 'lamp', rot: [-0.02, 0, 0] }); bl([0.24, 0.42, 5.2], [X + 1.62, 2.2, 0.6], { paint: 'patch' }); bl([0.22, 0.16, 2.4], [X - 0.2, 2.96, -8.6], { paint: 'lamp', rot: [0.1, 0.06, 0] });
  // The bridge between them, a low blade of its own, and the four arms that carry it.
  const m = hull([[-9.4, 0.08, 0.1, 0.12, 0, 2.7], [-6.4, 1.5, 0.6, 0.5, 0, 2.8], [-1.5, 3.1, 1.1, 0.8, 0, 2.95], [5.0, 3.1, 1.15, 0.8, 0, 3.0], [8.8, 1.6, 0.8, 0.6, 0, 3.1], [10, 0.9, 0.5, 0.4, 0, 3.2]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'], cuts: [-8.2], paint: (z, s) => (z < -8.2 ? 'accent' : s > 3.2 ? 'dark' : 'body') });
  plate(m, [-6.2, -3.6], [0, 2.4], { rise: 0.1, lift: 0.1, both: true, slant: 0.5 }); plate(m, [6.2, 8.2], [0, 2.4], { rise: 0.1, both: true, paint: 'patch' });
  wing([[1.4, 2.8, -7.0, -2.4, 0.9], [X - 0.6, 2.3, -8.6, -5.0, 0.5]], { paint: 'body' }); wing([[2.2, 3.0, 2.0, 7.6, 0.95], [X - 0.6, 2.5, 3.8, 8.0, 0.55]], { paint: 'body' });
  bl([2.6, 0.14, 0.5], [3.7, 3.02, -6.2], { paint: 'accent', rot: [0, -0.32, -0.12] }); bl([2.2, 0.14, 0.5], [3.9, 3.32, 4.6], { paint: 'accent', rot: [0, -0.24, -0.12] });
  drum([0, 0], [[3.6, 3.2, 3.2, 'dark'], [4.35, 3.1, 3.1, 'metal'], [4.4, 2.8, 2.8, 'lamp'], [4.46, 2.8, 2.8, 'lamp'], [4.46, 0.001, 0.001, 'soot']], { seg: 24, both: false, stand: [0, C.z] });
  // Tall swept fins at the stern of either blade, a small one before them, and the engines.
  fin([[0, -2.6], [4.6, 1.4], [5.4, 3.8], [3.6, 3.0], [0, 2.2]], 0.34, [X + 0.3, 3.2, 7.2], 0.34, { paint: 'body', edge: 'accent' }); fin([[0, -1.4], [1.9, 0.5], [2.0, 1.6], [0, 1.2]], 0.24, [X + 0.5, 3.2, 1.0], 0.6, { paint: 'accent' });
  
  drum([X, 2.55], [[10.4, 1.0, 0.85, 'dark'], [11.6, 1.05, 0.9, 'metal'], [12.0, 0.9, 0.78, 'metal'], [12.0, 0.78, 0.66, 'soot']], { seg: 12, both: true }); drum([X, 2.55], [[12.0, 0.78, 0.66, 'soot'], [11.2, 0.7, 0.58, 'fire', 0.5], [11.2, 0.001, 0.001, 'fire', 0.9]], { seg: 12, both: true });
  vent([1.8, 0.5], [0, 3.25, 10.05], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal' }); vent([1.4, 0.5], [X, 3.72, 5.4], { rot: [Math.PI / 2, 0, 0], slats: 4, deep: 0.16 });
  for (const z of [-3.4, -1.2]) { box([1.1, 0.7, 1.9], [X, 3.5, z], { nose: [0.8, 0.5], tail: [0.8, 0.4], cut: 0.16, paint: 'patch' }); }
  rod([3.6, 3.3, -1.4], [3.6, 3.3, 1.4], 0.5, { both: true, seg: 8, paint: 'patch' }); rod([3.6, 3.3, -0.3], [3.6, 3.3, 0.3], 0.55, { both: true, seg: 8, paint: 'accent' });
  row([0, 3.42, -6.0], [0, 3.72, -4.0], 3, [0.34, 0.24, 0.28], 'lamp', { both: false }); hose([[2.4, 3.9, 5.6], [3.6, 3.6, 6.2], [5.0, 3.3, 5.8]], 0.12, { paint: 'metal' });
  detail(() => row([X + 1.2, 2.3, -7.0], [X + 1.5, 2.35, -3.8], 5, [0.5, 0.24, 0.5], 'dark'));
}

// ---------- what stands on the ring ----------
/** Twelve small rockets in a frame that stands up over the stern (`act`), on the light hull. */
function rocketRack(k) {
  bare('hegemony')(k);
  const b = bench(k), { box, bl, move, pair, rod, drum, vent } = b, y = 6.0;
  move([0, 3.7, 0.5], yaws(0), () => {
    drum([0, 0], [[3.8, 2.1, 2.1, 'metal'], [4.3, 2.3, 2.3, 'body'], [4.6, 1.9, 1.9, 'dark']], { seg: 14, both: false, stand: [0, 0.5] });
    box([4.2, 0.9, 4.0], [0, 4.4, 0.6], { both: false, cut: 0.25, nose: [0.8, 0.6] }); vent([2.0, 0.34], [0, 4.4, -1.44], { slats: 3 });
    pair((s) => slab(b, [[0.2, 4.4], [0.9, 6.7], [2.5, 6.7], [3.4, 4.4]], s * 2.1, s * 2.6, { paint: 'patch', ends: ['body', 'body'] })); rod([1.95, y, 1.7], [2.75, y, 1.7], 0.55, { both: true, seg: 10, paint: 'accent' });
    move([0, y, 1.7], posed((turn, _, s) => { turn[0] = 0.62 * ease(s.act); }), () => {
      box([3.8, 0.7, 6.4], [0, y - 0.1, 0.2], { both: false, paint: 'dark', cut: 0.12 });
      box([7.4, 4.0, 5.6], [0, y + 2.3, 0.4], { both: false, cut: 0.3 }); for (const q of [-1.6, 2.4]) box([7.7, 4.3, 0.6], [0, y + 2.3, q], { both: false, paint: 'accent', cut: 0.3 });
      bl([7.0, 3.6, 0.2], [0, y + 2.3, -2.42], { both: false, paint: 'soot' }); vent([6.4, 2.8], [0, y + 2.3, 3.22], { rot: [0, Math.PI, 0], slats: 5, frame: 'metal' });
      for (let r = 0; r < 3; r++) for (const x of [0.92, 2.7]) {
        const h = y + 1.1 + r * 1.2;
        rod([x, h, -2.9], [x, h, -2.4], 0.52, { both: true, seg: 10, paint: 'metal' }); rod([x, h, -3.9], [x, h, -2.85], 0.12, { both: true, r1: 0.4, seg: 10, paint: 'accent' }); rod([x, h, -3.0], [x, h, -2.7], 0.42, { both: true, seg: 10, paint: 'lamp' });
      }
    });
  });
}
const GREAT = { hinge: [0, 6.0, 7.2], lift: 0.86 };
/** Two rockets as long as the hull on rails that stand up, on the heavy one. */
function greatRockets(k) {
  heavyHegemony(k);
  const b = bench(k), { box, bl, move, pair, rod, drum, hose } = b, [, y, z] = GREAT.hinge;
  drum([0, 0], [[5.1, 2.8, 2.8, 'metal'], [5.6, 2.6, 2.6, 'dark']], { seg: 16, both: false, stand: [0, H.z] });
  pair((s) => slab(b, [[4.4, 5.0], [5.8, 7.0], [8.4, 7.0], [9.0, 5.0]], s * 3.1, s * 3.8, { paint: 'patch', ends: ['body', 'body'] })); rod([3.0, y, z], [4.1, y, z], 0.7, { both: true, seg: 10, paint: 'accent' });
  box([5.0, 0.6, 1.4], [0, 5.5, -5.4], { both: false, paint: 'dark', cut: 0.1 });
  move(GREAT.hinge, posed((turn, _, s) => { turn[0] = GREAT.lift * ease(s.act); }), () => {
    box([6.0, 0.7, 1.6], [0, y, z], { both: false, paint: 'dark', cut: 0.1 });
    for (const x of [1.75]) { box([0.9, 0.6, 19], [x, y + 0.45, -2.0], { paint: 'body', cut: 0.12, both: true }); bl([0.3, 0.2, 17], [x, y + 0.82, -2.0], { paint: 'accent' }); }
    for (const q of [-9.6, -3.0, 3.6]) { box([6.6, 0.8, 0.9], [0, y + 0.3, q], { both: false, paint: 'dark', cut: 0.12 }); for (const x of [3.35]) box([0.5, 2.6, 0.7], [x, y + 1.5, q], { paint: 'patch', cut: 0.1, both: true }); }
    // Each rocket: a fat warhead, bands, four fins and its throat.
    const X = 1.75, up = y + 2.3;
    drum([X, up], [[-14.2, 0.02, 0.02, 'accent'], [-13.2, 0.6, 0.6, 'accent'], [-11.4, 1.32, 1.32, 'accent'], [-10.6, 1.42, 1.42, 'lamp'], [-10.3, 1.42, 1.42, 'dark'], [-9.6, 1.3, 1.3, 'body'], [-3.4, 1.3, 1.3, 'body'], [-3.2, 1.36, 1.36, 'accent'], [-2.4, 1.36, 1.36, 'accent'], [-2.2, 1.3, 1.3, 'body'], [4.6, 1.3, 1.3, 'dark'], [6.4, 1.1, 1.1, 'metal'], [7.4, 1.25, 1.25, 'metal'], [7.4, 0.9, 0.9, 'soot']], { seg: 14, both: true });
    drum([X, up], [[7.4, 0.9, 0.9, 'soot'], [6.6, 0.7, 0.7, 'fire', 0.6], [6.6, 0.001, 0.001, 'fire', 0.9]], { seg: 12, both: true });
    for (const a of [0.35, Math.PI - 0.35]) bl([0.2, 2.0, 2.8], [X + Math.cos(a) * 1.0 * 0.4 + (a < 1 ? 0.55 : -0.9), up + 1.6, 5.4], { paint: 'accent', rot: [0, 0, a < 1 ? -0.7 : 0.7], top: [1, 0.55] });
  });
  hose([[2.4, 5.3, 4.2], [2.7, 6.0, 5.0], [2.9, 6.2, 6.0]], 0.16, { paint: 'metal' });
}
/** Two horns with the charge between them, on the heavy hull. */
function arcGun(k) {
  heavyHegemony(k);
  const b = bench(k), { box, bl, move, hull, drum, rod, vent, load, hose } = b, y = 8.7, Z = H.z;
  move([0, 5.2, Z], yaws(0), () => {
    drum([0, 0], [[5.2, 3.0, 3.0, 'metal'], [5.7, 3.2, 3.2, 'body'], [7.5, 2.7, 2.7, 'dark']], { seg: 18, both: false, stand: [0, Z] });
    box([5.6, 3.0, 6.0], [0, y, Z + 0.6], { both: false, cut: 0.5, nose: [0.8, 0.8], tail: [0.75, 0.7] }); box([1.0, 2.3, 4.6], [3.1, y - 0.1, Z + 0.6], { paint: 'patch', cut: 0.2, both: true }); bl([3.4, 0.4, 2.6], [0, y + 1.6, Z + 0.4], { both: false, paint: 'accent', cut: 0.1 });
    vent([3.0, 1.2], [0, y, Z + 3.66], { rot: [0, Math.PI, 0], slats: 4 });
    // Four coils standing on its back, each lit as it fills.
    for (const [i, x, q] of [[0, 1.5, Z - 0.4], [1, 1.5, Z + 2.0]]) { rod([x, y + 0.9, q], [x, y + 4.0, q], 0.42, { both: true, seg: 8, paint: 'dark' }); for (const e of [0, 1, 2]) load(0, i * 3 + e, () => drum([x, 0], [[y + 1.9 + e * 0.75, 0.5, 0.5, 'vein'], [y + 1.9 + e * 0.75, 0.95, 0.95, 'vein'], [y + 2.25 + e * 0.75, 0.95, 0.95, 'vein'], [y + 2.25 + e * 0.75, 0.5, 0.5, 'vein']], { seg: 10, both: true, stand: [0, q] })); drum([x, 0], [[y + 3.9, 0.3, 0.3, 'accent'], [y + 4.2, 0.75, 0.75, 'accent'], [y + 4.7, 0.5, 0.5, 'lamp'], [y + 4.9, 0.01, 0.01, 'lamp']], { seg: 10, both: true, stand: [0, q] }); }
    move([0, y, Z - 2], lifts(0), () => {
      box([3.6, 1.7, 2.2], [0, y, Z - 2.9], { both: false, paint: 'dark', cut: 0.3 });
      // The horns: out, forward and in again to two points.
      hull([[-15.4, 0.1, 0.12, 0.12, 0.85, y], [-13.6, 0.42, 0.5, 0.5, 1.7, y], [-10, 0.7, 0.85, 0.85, 2.7, y], [-6, 0.85, 1.05, 1.05, 2.9, y], [-2.6, 0.9, 1.1, 1.1, 2.1, y]], { section: 'block', smooth: true, steps: 3, both: true, cuts: [-12.2], paint: (q) => (q < -12.2 ? 'accent' : 'body'), ends: ['metal', 'dark'] });
      for (const [q, x] of [[-11.2, 2.42], [-9.2, 2.82], [-7.2, 2.94], [-5.2, 2.8]]) box([2.0, 2.4, 0.6], [x, y, q], { paint: 'dark', cut: 0.24, both: true });
      for (const [q, x, r] of [[-10.2, 1.96, -0.2], [-8.2, 2.08, -0.05], [-6.2, 2.06, 0.05]]) bl([0.24, 0.6, 1.3], [x, y, q], { paint: 'vein', rot: [0, r, 0] });
      drum([0, y], [[-6.4, 0.01, 0.01, 'vein'], [-6.0, 0.7, 0.7, 'vein'], [-5.2, 1.0, 1.0, 'vein'], [-4.4, 0.7, 0.7, 'metal'], [-2.6, 0.9, 0.9, 'metal']], { seg: 12, both: false });
      hose([[1.2, y + 0.9, -2.6], [1.8, y + 1.6, -4.0], [2.4, y + 1.0, -5.4]], 0.16, { paint: 'metal' });
    });
  });
}

// ---------- the shield vehicle, three ways ----------
/** What all three have on the ring: a drum of coils, its core lit. */
function shieldCore(b, y0, high) {
  const { drum, vent, bl } = b, Z = H.z;
  drum([0, 0], [[y0, 3.1, 3.1, 'metal'], [y0 + 0.6, 3.2, 3.2, 'body'], [y0 + 1.2, 2.5, 2.5, 'dark'], [y0 + 1.3, 1.7, 1.7, 'vein'], [y0 + high - 0.7, 1.7, 1.7, 'vein'], [y0 + high - 0.6, 2.4, 2.4, 'body'], [y0 + high, 2.0, 2.0, 'accent'], [y0 + high + 0.3, 0.6, 0.6, 'lamp'], [y0 + high + 0.8, 0.01, 0.01, 'lamp']], { seg: 16, both: false, stand: [0, Z] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; bl([0.5, high - 1, 0.7], [Math.sin(a) * 2.15, y0 + high / 2 + 0.1, Z + Math.cos(a) * 2.15], { both: false, rot: [0, a, 0], paint: i % 2 ? 'patch' : 'accent' }); }
}
/** (A) Two long arms swung out ahead (`act`) that hold an upright sheet of light; page.js draws the sheet from post to post. */
export const SHEET = { x: 10.6, z: -16.6, y: [5.9, 16.2] };
function shieldSheet(k) {
  heavyHegemony(k);
  const b = bench(k), { box, bl, move, rod, drum, hose } = b, Z = H.z, y = 7.6;
  shieldCore(b, 5.1, 6.0);
  box([8.6, 1.3, 2.4], [0, y - 0.5, -4.4], { both: false, paint: 'dark', cut: 0.2 }); box([3.4, 1.0, 4.6], [0, y - 0.5, -2.2], { both: false, paint: 'patch', cut: 0.2 });
  // Each arm hinges at the front corner of the deck: packed it lies back along the flank.
  move([4.2, y, -4.4], posed((turn, _, s) => { turn[1] = 2.6 * (1 - ease(s.act)); }), () => {
    rod([4.2, y - 1.0, -4.4], [4.2, y + 1.0, -4.4], 0.95, { both: true, seg: 10, paint: 'accent' });
    const a = Math.atan2(SHEET.x - 4.2, -(SHEET.z + 4.4)), l = Math.hypot(SHEET.x - 4.2, SHEET.z + 4.4), at = (t, up = y) => [4.2 + (SHEET.x - 4.2) * t, up, -4.4 + (SHEET.z + 4.4) * t];
    box([1.1, 1.3, l], at(0.5), { rot: [0, -a, 0], cut: 0.2, both: true }); box([0.5, 0.4, l * 0.8], at(0.5, y + 0.8), { rot: [0, -a, 0], paint: 'accent', both: true }); for (const t of [0.3, 0.62]) box([1.5, 1.7, 0.8], at(t), { rot: [0, -a, 0], paint: 'dark', cut: 0.2, both: true });
    rod(at(0.1, y - 0.9), at(0.7, y - 0.9), 0.24, { both: true, seg: 6, paint: 'metal' });
    // The post at its end, lit from top to foot.
    const [px, , pz] = at(1), [lo, hi] = SHEET.y;
    box([1.5, hi - lo, 1.3], [px, (hi + lo) / 2, pz], { paint: 'patch', cut: 0.3, both: true }); bl([0.6, hi - lo - 1.4, 0.3], [px, (hi + lo) / 2, pz - 0.72], { paint: 'vein' }); bl([0.3, hi - lo - 1.4, 0.6], [px + 0.8, (hi + lo) / 2, pz], { paint: 'vein' });
    for (const q of [lo, hi]) box([2.1, 0.9, 1.9], [px, q, pz], { paint: 'accent', cut: 0.24, both: true });
  });
  hose([[1.6, 6.6, -1.4], [3.0, 7.4, -2.4], [3.6, 7.2, -4.0]], 0.2, { paint: 'metal' });
}
/** (B) Three lenses on a tall stalk, each with a beam to a vehicle near it. */
export const LENSES = [[0, 14.0], [2.4, 11.6], [-2.4, 11.6]];
function shieldLinks(k) {
  heavyHegemony(k);
  const b = bench(k), { box, bl, rod, drum, stick } = b, Z = H.z;
  shieldCore(b, 5.1, 3.6);
  rod([0, 8.6, Z], [0, 14.0, Z], 0.7, { seg: 10, paint: 'dark' }); box([5.4, 0.7, 0.9], [0, 11.6, Z], { both: false, paint: 'patch', cut: 0.15 });
  for (const [x, y] of LENSES) { stick([x, y, Z + 1.2], [x, y, Z - 0.8], 1.35, 'body', 1.1, 12); stick([x, y, Z - 0.7], [x, y, Z - 1.1], 0.95, 'vein', 0.6, 12); stick([x, y - 1.6, Z], [x, y + 1.6, Z], 0.4, 'accent', 0.4, 8); }
  for (const x of [4.0]) { box([1.1, 3.0, 5.0], [x, 6.2, Z + 0.4], { paint: 'body', cut: 0.3, both: true }); bl([0.3, 1.6, 3.4], [x + 0.62, 6.4, Z + 0.4], { paint: 'vein' }); }
}
/** (C) Four plates on a rack; it throws them up where shots come from. */
function shieldPlates(k) {
  heavyHegemony(k);
  const b = bench(k), { box, rod } = b, Z = H.z;
  shieldCore(b, 5.1, 3.0);
    for (const s of [-1, 1]) for (const q of [-3.4, 4.6]) { rod([s * 1.2, 7.0, Z + q * 0.2], [s * 5.9, 8.4, Z + q], 0.4, { seg: 6, paint: 'metal', both: false }); hexPlate(k, [s * 6.0, 8.4, Z + q], [0, s * Math.PI / 2, 0]); }
}
/** One thrown plate, `r` across its half, facing the way `turn` has it: its rim solid, its middle lit. */
export function hexPlate(k, at, [pitch, yaw], r = 3.6) {
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)], [cx, sx] = [Math.cos(pitch), Math.sin(pitch)];
  k.turned(([px, py, pz]) => { const [x, y, z] = [px, pz, -py], y1 = y * cx - z * sx, z1 = y * sx + z * cx; return [at[0] + x * cy + z1 * sy, at[1] + y1, at[2] - x * sy + z1 * cy]; }, () => {
    stack(k, [[-0.3, ngon(6, r * 0.9)], [0, ngon(6, r)], [0.3, ngon(6, r * 0.9)], [0.3, ngon(6, r * 0.74)]], { paint: (b) => (b === 2 ? 'accent' : 'patch'), ends: ['dark', 'vein'] });
    for (const a of [0, 1, 2]) { const t = (a / 3) * TAU; stack(k, [[0.28, ngon(4, 0.5).map(([x, z]) => [x + Math.sin(t) * r * 0.5, z + Math.cos(t) * r * 0.5])], [0.62, ngon(4, 0.3).map(([x, z]) => [x + Math.sin(t) * r * 0.5, z + Math.cos(t) * r * 0.5])]], { paint: 'accent', ends: [null, 'lamp'] }); }
  });
}

// ---------- the command crawlers ----------
/** A ring of light on four spokes about the upright at z, for the masts. */
export function halo(b, z, y, r, wide = 0.9) {
  const { drum, stick } = b;
  drum([0, 0], [[y, r - wide, r - wide, 'lamp'], [y, r, r, 'lamp'], [y + 0.8, r, r, 'lamp'], [y + 0.8, r - wide, r - wide, 'lamp'], [y, r - wide, r - wide, 'lamp']], { seg: 24, both: false, stand: [0, z] });
  drum([0, 0], [[y - 0.3, r - 0.1, r - 0.1, 'dark'], [y - 0.3, r + 0.4, r + 0.4, 'dark'], [y + 1.1, r + 0.4, r + 0.4, 'dark'], [y + 1.1, r - 0.1, r - 0.1, 'dark'], [y - 0.3, r - 0.1, r - 0.1, 'dark']], { seg: 24, both: false, stand: [0, z] });
  for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * TAU; stick([0, y - 1.4, z], [Math.sin(a) * (r - 0.3), y + 0.3, z + Math.cos(a) * (r - 0.3)], 0.24, 'metal'); }
}
/** A flare rack on each flank at (x, y, z), six tubes leaning out: a part of its own, to be shot off. */
export function flares(b, [x, y, z], u = 1) {
  const { box, rod } = b;
  box([1.9 * u, 1.5 * u, 6 * u], [x, y, z], { rot: [0, 0, 0.5], cut: 0.3 * u, paint: 'dark', both: true }); box([1.4 * u, 0.5 * u, 6.4 * u], [x - 0.5 * u, y + 0.8 * u, z], { rot: [0, 0, 0.5], cut: 0.14 * u, paint: 'accent', both: true });
  for (let i = 0; i < 6; i++) { const q = z + (i - 2.5) * 0.95 * u; rod([x + 0.2 * u, y - 0.1 * u, q], [x + 1.7 * u, y + 0.8 * u, q], 0.36 * u, { both: true, seg: 8, paint: 'metal' }); rod([x + 1.6 * u, y + 0.74 * u, q], [x + 1.8 * u, y + 0.86 * u, q], 0.24 * u, { both: true, seg: 8, paint: 'lamp' }); }
}
function crawlerHegemony(k) {
  const b = bench(k), { hull, plate, box, bl, pair, vent, rod, drum, row, detail, hose, stick } = b, u = 2.1, X = 11.2;
  for (const z of [-20.5, -4.6, 11.4]) { pod(b, X, z, u, z === -4.6); rod([5, 4.6, z], [X - 1.5, 4.4, z], 1.7, { both: true, seg: 10 }); }
  const h = hull([[-27, 6, 2, 2, 0, 7], [-23, 7.8, 4, 3.4, 0, 7.4], [21, 8, 4.2, 3.4, 0, 7.4], [26, 6.6, 3, 2.6, 0, 7.6]], { section: 'belt', steps: 2, ends: ['dark', 'dark'] });
  for (const z of [[-26, -22], [-21.6, -17], [-16.6, -12], [13, 17], [17.4, 21]]) plate(h, z, [0, 2.8], { rise: 0.18, lift: 0.4, both: true });
  // The plough, its teeth, two search lamps over it.
  pair((s) => slab(b, [[-36, 1.6], [-33, 0.4], [-29.6, 1.4], [-28.4, 10.4], [-30.4, 11.6], [-32.4, 6.4]], s * 0.06, s * 14.6, { paint: 'body', ends: ['patch', 'patch'] })); pair((s) => slab(b, [[-37.2, 2], [-32.6, 0.3], [-28.4, 1.4], [-27.4, 11.8], [-30, 12.6]], s * 14.6, s * 15.6, { paint: 'patch', ends: ['patch', 'patch'] }));
  for (const [x, p] of [[1.6, 'metal'], [4.4, 'accent'], [7.2, 'metal'], [10, 'accent'], [12.8, 'metal']]) box([1.5, 1.7, 5.6], [x, 2.1, -35], { paint: p, nose: [0.3, 0.3], cut: 0.2, both: true });
  box([3, 2.6, 7], [5, 7.4, -27.6], { paint: 'dark', cut: 0.4, both: true }); vent([14, 1.3], [0, 9.6, -30.9], { rot: [0.42, 0, 0], slats: 7, deep: 0.5 });
  for (const x of [8.6, 11]) { box([1.9, 1.5, 1.4], [x, 12.3, -29.6], { paint: 'dark', cut: 0.2, both: true }); bl([1.4, 1.0, 0.3], [x, 12.3, -30.4], { paint: 'lamp' }); }
  // Its decks: a flat lower one with a well for the gun, sloped casemates down either side, an engine house with six stacks.
  box([15, 3.2, 42], [0, 12.4, -1.5], { both: false, cut: 1.0, paint: 'dark' }); box([14, 0.7, 13], [0, 14.2, -14.4], { both: false, paint: 'patch', cut: 0.2 });
  for (const [i, z] of [-15, -8.4, -1.8, 4.8].entries()) { box([2.2, 4.6, 5.8], [7.9, 12.4, z], { rot: [0, 0, 0.3], cut: 0.5, paint: i % 2 ? 'patch' : 'body', both: true }); bl([0.3, 0.8, 3.4], [9.0, 12.9, z], { paint: 'lamp', rot: [0, 0, 0.3] }); bl([0.5, 1.6, 1.0], [8.7, 11.2, z + 3.3], { paint: 'accent' }); }
  box([14, 4.6, 11], [0, 14.2, 18.4], { both: false, cut: 1.0, nose: [0.9, 0.8], tail: [0.85, 0.6] }); bl([10, 0.6, 2.4], [0, 16.7, 15], { both: false, paint: 'accent' });
  for (const [x, z] of [[2.6, 17], [2.6, 21], [5.8, 19]]) { box([2.2, 5.4, 3], [x, 17.8, z], { rot: [-0.4, 0, 0], cut: 0.35, paint: 'dark', tail: [0.85, 0.85], both: true }); vent([1.4, 2.8], [x, 18.6, z + 1.6], { rot: [0.4, Math.PI, 0], slats: 4, deep: 0.3, frame: 'metal' }); }
  for (const z of [-12.6, 3.4]) vent([5, 2.4], [7.9, 7.4, z], { rot: [0, -Math.PI / 2, 0], slats: 5, deep: 0.7 });
  drum([3.8, 7.8], [[25.6, 2.2, 2, 'dark'], [28, 2.1, 1.9, 'metal'], [28, 1.7, 1.5, 'soot']], { seg: 12, both: true }); drum([3.8, 7.8], [[28, 1.7, 1.5, 'soot'], [26.4, 1.4, 1.2, 'fire', 0.5], [26.4, 0.001, 0.001, 'fire', 0.9]], { seg: 12, both: true });
  // The bridge: a stepped house, windows lit all round, two wings with a light gun each, an armoured brow.
  box([12.5, 5.6, 12], [0, 16.4, 4.6], { both: false, cut: 0.8, nose: [0.9, 0.86] }); for (const x of [6.4]) box([1.2, 4, 7], [x, 16.6, 4.6], { paint: 'patch', cut: 0.3, both: true }); for (const z of [1.6, 7.4]) bl([0.3, 0.8, 2.2], [7.1, 17, z], { paint: 'lamp' });
  box([16.5, 1.2, 5], [0, 19.4, 3.6], { both: false, paint: 'dark', cut: 0.3 });
  stack(b, [[19.6, ngon(8, 5.6, 1.05, 1)], [21.0, ngon(8, 6.0, 1.05, 1)], [22.6, ngon(8, 6.4, 1.05, 1)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z + 4.8])]), { paint: (i) => (i ? 'lamp' : 'patch'), ends: ['dark', 'dark'] });
  stack(b, [[22.5, ngon(8, 7.3, 1.05, 1)], [23.7, ngon(8, 7.3, 1.05, 1)], [25.3, ngon(8, 4.8, 1.05, 1)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z + 4.8])]), { paint: (i) => (i ? 'body' : 'accent'), ends: ['dark', 'patch'] });
  detail(() => { for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; bl([0.7, 1.9, 0.5], [Math.sin(a) * 6.45, 21.8, 4.8 - Math.cos(a) * 6.15], { both: false, rot: [0, -a, 0], paint: 'dark' }); } });
  for (const x of [7.4]) { tracker(b, [x, 20.5, 3.6], 2.1); tracker(b, [-x, 20.5, 3.6], 2.1); }
  // Its masts: the great one with two rings that beat, a leaning aerial at each corner of the house, a dish.
  rod([0, 25, 6], [0, 45, 6], 0.8, { seg: 10, r1: 0.3, paint: 'metal' }); for (const y of [29, 37]) rod([0, y - 0.8, 6], [0, y + 0.8, 6], 1.3, { seg: 10, paint: 'dark' }); halo(b, 6, 31.5, 6.4, 1.1); halo(b, 6, 38.5, 4.2); rod([0, 44.6, 6], [0, 46, 6], 0.7, { seg: 8, paint: 'lamp' });
  for (const [x, z, y] of [[5.2, 9, 38], [6.0, 14.6, 33]]) { stick([x, 15.4, z], [x * 1.3, y, z + 2.4], 0.34, 'metal', 0.12); stick([-x, 15.4, z], [-x * 1.3, y - 3, z + 2.4], 0.34, 'metal', 0.12); }
  dish(b, [-4.6, 28.2, 9.8], 2.6, 4.6);
  hose([[6.6, 14.8, -7.6], [6.2, 15.4, -4], [6.4, 15.6, 0.4]], 0.4, { paint: 'metal' }); row([-5.4, 14.7, -20.2], [5.4, 14.7, -20.2], 5, [1.1, 0.4, 0.7], 'lamp', { both: false });
  flares(b, [7.8, 15.6, 13.4], 1.25);
  rod([0, 13.5, -13.4], [0, 15.1, -13.4], 5.2, { seg: 20, paint: 'metal' });
  k.place([0, 9.4, -14.6], 1.6, () => turretOf('hegemony', 'flaktank', k));
}
function crawlerCompact(k) {
  const b = bench(k), { hull, plate, box, bl, vent, rod, drum, row, detail, wing, fin, stick } = b, X = 13.6;
  // Three blades: a great one in the middle, one at either side on swept arms.
  const m = hull([[-34, 0.1, 0.2, 0.3, 0, 5.2], [-28, 2.6, 1.6, 1.5, 0, 5.6], [-16, 5.8, 3.6, 2.8, 0, 6.2], [4, 7.4, 4.6, 3.4, 0, 6.6], [20, 6.6, 4.4, 3, 0, 7], [27, 3.6, 2.6, 2, 0, 7.4]], { section: 'fold', smooth: true, steps: 4, ends: ['dark', 'dark'], cuts: [-29.5], paint: (z, s) => (z < -29.5 ? 'accent' : s > 3.2 ? 'dark' : 'body') });
  for (const [z, p] of [[[-26, -20], 'body'], [[-19.4, -14], 'patch'], [[-13.4, -8], 'body'], [[14, 18.4], 'patch'], [[19, 23], 'body']]) plate(m, z, [0, 2.4], { rise: 0.24, lift: 0.24, both: true, slant: 1.2, paint: p });
  const s = hull([[-27, 0.1, 0.2, 0.4, X - 1.6, 3.6], [-20, 1.7, 1.4, 1.5, X - 0.6, 3.9], [-4, 2.7, 2.2, 2.2, X, 4.4], [12, 2.5, 2.1, 2, X, 4.8], [22, 1.5, 1.3, 1.2, X, 5.2]], { section: 'fold', smooth: true, steps: 3, both: true, ends: ['dark', 'dark'], cuts: [-22.4], paint: (z, q) => (z < -22.4 ? 'accent' : q > 3.2 ? 'dark' : 'body') });
  plate(s, [-17, -9], [0, 2.4], { rise: 0.2, lift: 0.2, both: true, slant: 1, paint: 'patch' }); plate(s, [8, 14], [0, 2.4], { rise: 0.2, both: true, slant: 1 }); plate(s, [14.6, 18], [0, 2.4], { rise: 0.2, both: true, slant: 1, paint: 'accent' });
  bl([1.4, 0.8, 26], [X, 2.4, -1], { paint: 'lamp', rot: [-0.025, 0, 0] }); bl([0.4, 0.8, 11], [X + 2.6, 4.4, 1], { paint: 'patch' }); row([X + 1.5, 4.0, -12], [X + 2.2, 4.3, -5], 6, [1.1, 0.5, 0.9], 'lamp');
  wing([[4.6, 6.6, -13, -4, 1.8], [X - 1, 4.8, -16, -9, 1.0]], { paint: 'body' }); wing([[6, 7, 4, 16, 2], [X - 1, 5.2, 7, 16, 1.1]], { paint: 'body' }); bl([6, 0.3, 1], [8.6, 7.0, -10.6], { paint: 'accent', rot: [0, -0.3, -0.18] });
  fin([[0, -5], [9, 3], [10.6, 7.6], [7, 6], [0, 4.4]], 0.7, [X + 0.4, 6.4, 15], 0.4, { paint: 'body', edge: 'accent' }); fin([[0, -2.4], [3.6, 1], [3.8, 3], [0, 2.4]], 0.4, [X + 0.6, 6.2, 3], 0.6, { paint: 'accent' });
  drum([X, 5.2], [[21, 1.7, 1.5, 'dark'], [23.6, 1.8, 1.6, 'metal'], [24.4, 1.5, 1.3, 'soot']], { seg: 12, both: true }); drum([X, 5.2], [[24.4, 1.5, 1.3, 'soot'], [22.8, 1.2, 1, 'fire', 0.5], [22.8, 0.001, 0.001, 'fire', 0.9]], { seg: 12, both: true });
  vent([5.6, 1.4], [0, 7.6, 27.1], { rot: [0, Math.PI, 0], slats: 0, deep: 1.2, frame: 'metal' });
  // The bridge, a long low glasshouse stepped into the hull's back, a light gun at either shoulder.
  const c = hull([[-12, 0.6, 0.4, 0.8, 0, 11], [-8, 3.2, 2.2, 1.4, 0, 11.2], [2, 4.6, 3.8, 1.8, 0, 11.4], [14, 4, 3.6, 1.8, 0, 11.6], [20, 1.6, 1.6, 1.4, 0, 11.6]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'] });
  plate(c, [-1, 3.4], [0, 2.4], { rise: 0.2, both: true, slant: 0.8, paint: 'patch' }); plate(c, [8, 12], [0, 2.4], { rise: 0.2, both: true, slant: 0.8 });
  for (let i = 0; i < 4; i++) bl([0.24, 1.0, 1.7], [3.1 + i * 0.36, 12.6 + i * 0.22, -5.2 + i * 2.5], { paint: 'lamp', rot: [0, -0.18, 0.5] }); bl([2.4, 0.5, 0.3], [0, 12.9, -9.4], { both: false, paint: 'lamp', rot: [-0.6, 0, 0] });
  for (const x of [6.4, -6.4]) { rod([x, 9.4, 9], [x, 11.6, 9], 1.5, { seg: 12, both: false, paint: 'dark' }); tracker(b, [x, 11.8, 9], 2.0, [0.6, 0.6]); }
  // Its sail: one tall swept fin that carries the rings and feels for everything on the field.
  fin([[0, -7], [16, 3], [27, 8.6], [28, 11.4], [17, 10.4], [0, 7]], 1.3, [0, 14.4, 8], 0, { both: false, paint: 'body', edge: 'accent' }); fin([[3, -2], [15, 5], [21, 8], [15, 7.6], [3, 4]], 1.6, [0, 14.4, 8], 0, { both: false, paint: 'patch' });
  row([0.86, 22, 9.6], [0.86, 36, 15.6], 6, [0.3, 1.2, 0.6], 'lamp'); halo(b, 14.6, 30, 6.6, 1.1); halo(b, 17.4, 37.6, 4.2);
  for (const [x, y] of [[1.6, 34], [2.8, 28]]) for (const q of [-1, 1]) stick([q * x, 12.6, 14], [q * x * 2.6, y, 20], 0.32, 'metal', 0.1);
  detail(() => { box([1.8, 0.8, 4], [2.4, 11.2, -13], { cut: 0.2, paint: 'dark', both: true }); });
  flares(b, [5.4, 11.2, 17.5], 1.1);
  rod([0, 8.6, -17.6], [0, 10.4, -17.6], 3.9, { seg: 22, paint: 'metal' });
  k.place([0, 5.4, -20], 1.5, () => turretOf('compact', 'flaktank', k));
}

const DRAWN = {
  'hegemony light': bare('hegemony'), 'compact light': bare('compact'), 'hegemony heavy': heavyHegemony, 'compact heavy': heavyCompact,
  'rocket rack': rocketRack, 'great rockets': greatRockets, 'arc gun': arcGun, 'shield sheet': shieldSheet, 'shield links': shieldLinks, 'shield plates': shieldPlates,
  'hegemony crawler': crawlerHegemony, 'compact crawler': crawlerCompact,
  plate: (k) => hexPlate(k, [0, 0, 0], [0, 0, 0], 4.2),
};
/** Which of them are the Compact's; the rest are the Hegemony's. */
const sideOf = (name) => (name.startsWith('compact') ? 'compact' : 'hegemony');
// (The crawler's flak gun is the flak tank's, stood on it: its barrels do not turn in these pictures.)
const AIMS = { 'rocket rack': { turretYaw: [-3.1, 3.1] }, 'arc gun': { turretYaw: [-3.1, 3.1], turretPitch: [-0.05, 0.5] } };
export const VEHICLES = Object.entries(DRAWN).map(([name, draw]) => ({ name, draw, ground: name === 'plate' ? undefined : 0, palette: VEHICLE_PAINTS[sideOf(name)], paints: { vein: VEHICLE_PAINTS[sideOf(name)].charge }, travel: { turretYaw: [0, 0], turretPitch: [0, 0], spin: [0, 0], ...AIMS[name] } }));
export { VEHICLES as MODELS };
