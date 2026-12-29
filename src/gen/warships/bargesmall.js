// The small things of the prison barge's fight (docs/superpowers/specs/2026-12-29-prison-barge-design.md): the riot plate each ship of
// her line has before it, and a fire drum. Drawn with the ship kit, forward -z; render/bargewave.js puts them where the sim has them.
import { TAU, box, hash } from './bargeparts.js';

/** How large each is drawn: a kit length in the world's units. */
export const PLATE_UNIT = 1.5;
/** A fuel drum standing at the origin: red, two ribs, a yellow band. */
export const fuel = (k, seg = 10) => k.drum([0, 0], [[-1.9, 1.3, 1.3, 'primer'], [-0.66, 1.3, 1.3, 'primer'], [-0.56, 1.42, 1.42, 'accent'], [0.56, 1.42, 1.42, 'accent'], [0.66, 1.3, 1.3, 'primer'], [1.8, 1.3, 1.3, 'metal'], [1.8, 0.01, 0.01, 'dark']], { stand: [0, 0], seg, both: false });

/** A fire drum: a fuel drum with its bungs knocked in and a rag alight in one end, a hazard mark and a dent or two. */
export function fireDrum(k) {
  fuel(k, 20);
  for (const y of [-1.3, 1.24]) k.drum([0, 0], [[y - 0.1, 1.28, 1.28, 'primer'], [y, 1.46, 1.46, 'metal'], [y + 0.1, 1.28, 1.28, 'primer']], { stand: [0, 0], seg: 20, both: false });
  k.rod([0.55, 1.7, 0.2], [0.55, 2.1, 0.2], 0.34, { seg: 8, paint: 'metal' });
  k.rod([0.55, 2.05, 0.2], [0.75, 2.6, 0.3], 0.22, { seg: 6, paint: 'lamp' });
  k.rod([-0.6, 1.7, -0.4], [-0.6, 1.95, -0.4], 0.2, { seg: 8, paint: 'metal' });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; box(k, [0.8, 0.5, 0.12], [Math.sin(a) * 1.43, 0, Math.cos(a) * 1.43], 'soot', { cut: 0, rot: [0, a, 0] }); }
}

/** A riot plate, taller than its ship and bowed: five strakes bolted to a frame, a lit slit to see by, two slots to fire through, hazard paint along its foot, and the struts that hold it to a ship's nose. */
export function riotPlate(k) {
  for (let i = -2; i <= 2; i++) {
    const x = i * 2.35, z = Math.abs(i) ** 1.6 * 0.42, rot = [0, -i * 0.17, 0];
    box(k, [2.5, 13, 0.6], [x, 0, z], i % 2 ? 'body' : 'patch', { cut: 0.2, rot });
    box(k, [2.3, 4, 0.2], [x, 3.6 - 1.2 * hash(i + 3), z - 0.36], i % 2 ? 'keen' : 'body', { cut: 0.1, rot });
    box(k, [2.52, 1.5, 0.3], [x, -5, z - 0.35], 'accent', { cut: 0, rot });
    for (let q = 0; q < 2; q++) box(k, [0.6, 1.7, 0.34], [x - 0.6 + q * 1.2, -5, z - 0.4], 'soot', { cut: 0, rot: [0, -i * 0.17, 0.6] });
    for (const y of [-6.4, 6.4]) box(k, [2.6, 0.8, 1.1], [x, y, z], 'metal', { cut: 0.2, rot });
    for (const y of [-3.4, 1, 5.6]) k.rod([x, y, z - 0.2], [x, y, z - 0.62], 0.24, { seg: 6, paint: 'metal' });
    box(k, [2.3, 0.5, 0.5], [x, 2, z + 0.45], 'dark', { cut: 0.1, rot });
  }
  box(k, [6.4, 1.5, 0.5], [0, 3.1, -0.4], 'dark', { cut: 0.2 });
  box(k, [5.6, 0.75, 0.3], [0, 3.1, -0.6], 'vein', { cut: 0 });
  for (const s of [-1, 1]) {
    box(k, [1.5, 1.5, 0.7], [s * 2.3, -0.9, -0.3], 'dark', { cut: 0.2 });
    k.rod([s * 2.3, -0.9, 0], [s * 2.3, -0.9, -2], 0.36, { seg: 8, paint: 'metal' });
    box(k, [0.7, 13, 1.4], [s * 5.9, 0, 1.6], 'metal', { cut: 0.2, rot: [0, -s * 0.4, 0] });
    for (const y of [-1.2, 1.4]) k.rod([s * 0.5, y * 0.4, 4.2], [s * 2.6, y * 1.8, 0.4], 0.26, { seg: 6, paint: 'metal' });
  }
  box(k, [2.4, 1.8, 0.8], [0, 0, 4], 'dark', { cut: 0.3 });
  for (const [x, y, l, a] of [[-3.4, 5.2, 3, 0.7], [1.2, 0.8, 4, -0.9], [3.6, -2.6, 2.6, 0.5], [-1, -2.8, 2.2, 1.1]]) box(k, [0.16, l, 0.2], [x, y, Math.abs(x / 2.35) ** 1.6 * 0.42 - 0.42], 'mark', { cut: 0, rot: [0, 0, a] });
}

// What of the cell block that broke off her swirls round her: hundreds of each at once, so of square slabs alone, drawn with a kit that is not `fine`.
const SQUARE = [[0, 1], [1, 1], [1, -1], [0, -1]], slab = (k, size, at, paint, rot) => box(k, size, at, paint, { cut: 0, section: SQUARE, ...(rot && { rot }) });
/** A sheet of its hull, some 12 across: bent plates over two ribs, its rim torn, one edge still hot. */
export function tornSheet(k) {
  slab(k, [6.4, 0.5, 6.4], [-1.9, 0.1, 0], 'body', [0, 0.1, 0.2]);
  slab(k, [5.4, 0.44, 5.2], [3.1, 0.3, 0.6], 'body', [0, -0.16, -0.22]);
  slab(k, [2.6, 0.3, 3], [-2.2, 0.5, -0.8], 'patch', [0, 0.1, 0.2]);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; slab(k, [2.4 + 2 * hash(i, 1), 0.36, 1.4 + hash(i, 3)], [Math.cos(a) * 4.7, 0.7 * (hash(i, 2) - 0.5), Math.sin(a) * 3.3], i % 3 ? 'dark' : 'body', [0.8 * (hash(i, 4) - 0.5), -a, 0.9 * (hash(i, 5) - 0.5)]); }
  for (const z of [-1.8, 1.7]) slab(k, [9.4 + 2 * hash(z, 1), 0.6, 0.6], [0.4 * z, -0.4, z], 'dark', [0, 0.05 * z, 0]);
  slab(k, [3.4, 0.3, 0.34], [2.8, 0.36, 3.3], 'lamp', [0, -0.16, -0.22]);
}
/** A length of its cells, some 12 long: a wall between posts, its windows' bars, the floor hanging out of it, a broken end hot. */
export function cellWall(k) {
  for (const y of [-2.3, 2.3]) slab(k, [11.4, 1.2, 0.9], [0, y, 0], y > 0 ? 'body' : 'patch');
  for (let i = 0; i < 4; i++) slab(k, [0.9, 5.4 - 1.5 * (i === 3), 1], [-5.2 + i * 3.4, i === 3 ? -0.8 : 0, 0], i % 2 ? 'dark' : 'body');
  for (let i = 0; i < 3; i++) slab(k, [0.3, 3.6, 0.24], [-3.5 + i * 3.4, 0, 0.1], 'metal', [0, 0, i === 2 ? 0.4 : 0]);
  slab(k, [8.6, 0.3, 3.4], [-0.6, -2.5, -1.9], 'dark', [0.24, 0, 0]);
  slab(k, [0.4, 1.4, 0.9], [5.8, 2.3, 0], 'lamp', [0, 0, 0.3]);
}
/** A chip of either: two plates and the stub of a rib. */
export function tornChip(k) {
  slab(k, [8, 0.8, 5], [-1, 0, 0], 'body', [0, 0.2, 0.16]);
  slab(k, [5.4, 0.7, 4], [2.8, 0.2, 1.2], 'dark', [0.2, -0.3, -0.3]);
  slab(k, [9.4, 0.9, 0.9], [0, -0.7, -0.6], 'patch', [0, 0.1, 0]);
}
