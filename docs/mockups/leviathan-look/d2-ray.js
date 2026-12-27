// D2, the Ray whose wings are its arms: the front edge of each wing is one long blade on a great joint at the shoulder. Shut,
// a seam is all that shows of it; it swings forward, level, till the two close before the head like shears, their edges in.
import { EMBER, beam, foil, from, lay } from './shapes.js';
import { O, PAINTS, boss, engines, fine, hull, wide } from './d1-ray.js';

export const H = [6.9, 0, -2.6];
/** The blade shut, and the wing behind it: [x, y, leading z, trailing z, thickness]. */
export const BLADE = [[7.2, 0, -5.4, 0.3, 2.3], [12, 0.1, -5.0, 0.9, 1.9], [17.4, 0.2, -2.7, 2.9, 1.35], [22.6, 0.2, 1.5, 5.8, 0.85], [27, 0.1, 6.6, 9.1, 0.42], [30.6, 0, 12.6, 13.1, 0.1]];
const WING = [[4.6, 0, 0.6, 11.6, 1.9], [12, 0.1, 1.1, 9.8, 1.5], [17.4, 0.2, 3.2, 9.2, 1.0], [22.6, 0.2, 6.1, 10.4, 0.62], [27, 0.1, 9.4, 12.6, 0.3], [29, 0.03, 12, 13.6, 0.1]];
const HINGES = [[4.6, 0, 5], [17.4, 0.2, 6]], WAY = fine(BLADE), BACK = fine(WING);

function body(k) {
  const at = hull(k, [[-11.6, 0.9, 0.3, 0.3], [-10, 3.1, 0.85, 0.75], [-6.4, 4.5, 1.55, 1.1], [-2, 5.9, 2.05, 1.35], [3, 6.7, 2.1, 1.3], [8.6, 4.2, 1.45, 1.0], [13, 1.7, 0.75, 0.6], [21, 0.12, 0.1, 0.1]], { keel: [-8, 16] });
  // A long lit slit under the brow of its head.
  for (const m of [1, -1]) lay(k, at, [[-10.7, 1.4 * m], [-7.6, 2.75 * m], [-7.2, 3.2 * m], [-10.5, 2.3 * m]], { rise: 0.24, sink: 0.05, nu: 5, nv: 1, paint: 'lamp', edge: 'dark' });
  for (const m of [1, -1]) boss(k, [H[0] * m, H[1], H[2]], 2.45, 1.2, { ring: 'metal' });
  engines(k, 9.8);
}
const blade = from(H, (k) => {
  const face = foil(k, WAY, [[0, 0.05], [0.14, 0.5], [0.4, 0.9], [0.7, 1], [1, 0.86]], [[0, -0.05], [0.14, -0.42], [0.4, -0.72], [0.7, -0.78], [1, -0.68]], (_, c) => (c > 0.98 ? 'accent' : 'dark')), up = face(1), low = face(-1);
  lay(k, up, wide(9.9, 19.9, 0.1, 0.97), { ...O, nv: 5, rise: 0.16 }); lay(k, up, wide(20.1, 29.4, 0.1, 0.97), { ...O, nv: 4, rise: 0.08, sink: 0.03 });
  lay(k, low, wide(9.9, 19.9, 0.1, 0.97), { ...O, nv: 5, rise: 0.1 }); lay(k, low, wide(20.1, 29.4, 0.1, 0.97), { ...O, nv: 4, rise: 0.06, sink: 0.03 });
  for (const x of [9.35, 9.6]) lay(k, up, wide(x - 0.09, x + 0.09, 0.1, 0.97), { rise: 0.1, sink: 0.05, nu: 1, nv: 5, paint: 'metal', edge: 'metal' });
  beam(k, WAY.map(([x, y, l]) => [x, y, l]), WAY.map(([, , , , t]) => [0.16 + 0.1 * t, 0.08 + 0.06 * t]), { paint: 'heat' });
});
const panel = (at, keys, plates) => from(at, (k) => {
  const face = foil(k, keys, [[0, 0.98], [0.3, 0.95], [0.7, 0.6], [1, 0.08]], [[0, -0.76], [0.3, -0.72], [0.7, -0.46], [1, -0.08]], (_, c) => (c < 0.02 ? 'accent' : 'dark'));
  for (const [a, b, paint = 'body'] of plates) { lay(k, face(1), wide(a, b, 0.02, 0.96), { ...O, nv: 4, rise: 0.12, paint: a === 5.2 ? 'patch' : paint }); lay(k, face(-1), wide(a, b, 0.02, 0.96), { ...O, nv: 4, rise: 0.08, paint }); }
});
const pieces = { body: { draw: body, wounds: [[2.4, 1.9, -3], [-2.6, 1.8, 3.5], [2, 1.5, 7]] } };
for (const [side, m] of [['R', 1], ['L', -1]]) Object.assign(pieces, {
  [`in${side}`]: { draw: panel(HINGES[0], BACK.slice(0, 7), [[5.2, 11.2], [11.45, 17.2]]), at: [HINGES[0][0] * m, HINGES[0][1], HINGES[0][2]], on: 'body', flip: m < 0, wounds: [[5, 0.8, 1]] },
  [`out${side}`]: { draw: panel(HINGES[1], BACK.slice(6), [[17.6, 23.4], [23.6, 28.4, 'accent']]), at: HINGES[1].map((v, i) => v - HINGES[0][i]), on: `in${side}`, wounds: [[3, 0.4, 2]] },
  [`blade${side}`]: { draw: blade, at: [H[0] * m, H[1], H[2]], on: 'body', flip: m < 0, wounds: [[8, 0.9, 1]] },
});
/**
 * `open` its blades, 0 shut in the wings to 1 closed before its head (0.45: straight out to the sides and forward);
 * `openR`, `openL` one side's more. `lift`, `flap`, `beat` its wings, blades and all; `fold` the wings behind the blades drawn
 * down and back. `lost` pieces gone, by name.
 */
function pose({ open = 0, openR = 0, openL = 0, flap = 0, beat = 0, lift = 0, liftR = 0, liftL = 0, fold = 0, lost = [] }, p) {
  for (const [s, o, l] of [['R', openR, liftR], ['L', openL, liftL]]) {
    const up = 0.03 + 0.14 * Math.sin(beat) * flap + 0.3 * (lift + l), out = Math.min(1, (open + o) * 4), late = 0.3 * Math.sin(beat - 0.8) * flap;
    p[`in${s}`].rotation.set(0, 0, up - 0.25 * fold);
    p[`out${s}`].rotation.set(0, 0, (0.2 * lift + late) * out - 0.4 * fold);
    p[`blade${s}`].rotation.set(0, 2.22 * (open + o), up * (1 - out * 0.8), 'YXZ');
  }
  for (const name of lost) p[name].visible = false;
}
export const RAY2B = {
  name: 'D2, the Ray, its wings its arms', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.4, base: { flap: 0.3, beat: 0.6, burn: 1.6, heat: 0.12 },
  palette: EMBER, travel: { open: [0, 1], lift: [-0.8, 1] }, paints: PAINTS,
};
/** The points of a blade's lit edge, root to tip, in the piece `blade`. */
export const EDGE2 = WAY.map(([x, y, l]) => [x - H[0], y - H[1], l - H[2]]);
/** A blade thrown, turning about its middle; the wing it left is bare. */
export const LOOSE = { name: 'a thrown blade', pieces: { blade: { draw: (k) => k.turned(([x, y, z]) => [x - 11, y, z - 4], () => blade(k)) } }, pose() {}, unit: 10, origin: true, base: { heat: 0.8 }, palette: EMBER, paints: PAINTS };
