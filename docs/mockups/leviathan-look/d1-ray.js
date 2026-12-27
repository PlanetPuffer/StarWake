// D1, the Ray whose horns are its arms: long, low and wide, and nothing under its belly. Forward -z, up +y, a unit is ten of
// the world's. Each horn is one heavy length on a joint at the shoulder and a blade on a joint in its middle; both turn in
// the plane of the wings, so that shut they are its prow and open they are one line with its wings. Red is only where it cuts.
import { EMBER, beam, curve, foil, from, grille, knuckle, lay, lerp } from './shapes.js';

/** A smooth lens: a hull with no corner between its back and its belly but the edge itself (station 4). */
export const LENS = [[0, 1], [0.34, 0.93], [0.66, 0.66], [0.88, 0.3], [1, 0], [0.86, -0.36], [0.5, -0.82], [0, -1]];
/** A joint that turns level: a drum on end through both faces, capped above and below. */
export function boss(k, [x, y, z], r, high, { cap = 'body', ring = 'metal' } = {}) {
  k.rod([x, y - high * 0.9, z], [x, y + high * 0.9, z], r, { seg: 20, paint: 'dark', both: false });
  for (const s of [1, -1]) {
    k.rod([x, y + s * high * 0.86, z], [x, y + s * high, z], r * 1.04, { r1: r * 0.96, seg: 20, paint: ring, both: false });
    k.rod([x, y + s * high * 0.98, z], [x, y + s * (high + 0.16 * r), z], r * 0.8, { r1: r * 0.66, seg: 20, paint: cap, both: false });
    
  }
}
/** The hull both Rays share, from `nose` back: two great plates a side on its back and two on its belly, one red keel. */
export function hull(k, keys, { keel = [-5, 11] } = {}) {
  const h = k.hull(keys, { section: LENS, smooth: true, steps: 5, paint: 'dark' }), at = h.at, [a, b] = [keys[0][0], keys.at(-1)[0]], mid = lerp(a, b, 0.46);
  for (const m of [1, -1]) {
    lay(k, at, [[a + 0.5, 0.3 * m], [mid - 0.1, 0.3 * m], [mid + 0.5, 3.75 * m], [a + 1.1, 3.7 * m]], { rise: 0.2, sink: 0.1, nu: 8, nv: 6, cut: 0.02 });
    lay(k, at, [[mid + 0.15, 0.3 * m], [b - 0.9, 0.35 * m], [b - 1.4, 3.7 * m], [mid + 0.75, 3.75 * m]], { rise: 0.2, sink: 0.1, nu: 8, nv: 6, cut: 0.02 });
    lay(k, at, [[a + 0.6, 4.3 * m], [mid + 0.6, 4.3 * m], [mid - 0.2, 6.85 * m], [a + 0.4, 6.8 * m]], { rise: 0.12, sink: 0.1, nu: 8, nv: 4, cut: 0.02 });
    lay(k, at, [[mid + 0.85, 4.3 * m], [b - 1.2, 4.3 * m], [b - 0.8, 6.8 * m], [mid + 0.05, 6.85 * m]], { rise: 0.12, sink: 0.1, nu: 8, nv: 4, cut: 0.02 });
  }
  const [k0, k1] = keel, top = (z) => at(z, 0, 0)[1], row = (u, w, t) => { const z = lerp(k0, k1, u); return [z, w, t, 0.5, 0, top(z)]; };
  // Work shows only along the seams: two vents a side behind the great joint of its back, and the lit cuts across its keel.
  for (const m of [1, -1]) for (const z of [2.2, 4.4]) grille(k, at, mid + z, 1.35 * m, 1.5, 0.26, 0.9);
  for (const u of [0.3, 0.42, 0.54, 0.66]) { const z = lerp(k0, k1, u), y = top(z); k.box([1.7, 0.34, 0.42], [0, y + 0.3, z], { paint: 'dark', both: false }); k.box([1.76, 0.12, 0.16], [0, y + 0.3, z], { paint: 'heat', both: false }); }
  k.hull([row(0, 0.1, 0.05), row(0.16, 0.62, 0.42), row(0.45, 0.78, 0.7), row(0.8, 0.5, 0.55), row(1, 0.12, 0.1)], { section: LENS, smooth: true, steps: 4, paint: 'accent' });
  return at;
}
const S = [3.9, 0, -5.2], E = [5.1, -0.05, -11.4];
function body(k) {
  const at = hull(k, [[-8, 1.5, 0.75, 0.65], [-5.4, 3.0, 1.35, 1.05], [-3.2, 6.6, 1.65, 1.15], [-0.6, 7.6, 2.05, 1.3], [3.8, 6.4, 2.15, 1.25], [8.8, 4.4, 1.55, 1.0], [13, 2.8, 0.85, 0.65]]);
  // The watch slit at the front of the keel; the furnace between the horns, behind its bars.
  lay(k, at, [[-7.0, -1.5], [-7.0, 1.5], [-6.5, 1.6], [-6.5, -1.6]], { rise: 0.24, sink: 0.1, nu: 4, nv: 1, paint: 'lamp', edge: 'dark' });
  k.box([3.4, 1.25, 2.0], [0, 0.02, -7.9], { paint: 'dark', nose: [0.9, 0.9] });
  k.box([2.7, 0.74, 0.16], [0, 0.02, -8.86], { paint: 'heat' });
  for (let i = -2; i <= 2; i++) k.box([0.2, 1.0, 0.5], [i * 0.58, 0.02, -8.95], { paint: 'metal', both: false });
  for (const m of [1, -1]) boss(k, [S[0] * m, S[1], S[2]], 1.1, 1.85, { cap: 'metal', ring: 'dark' });
  engines(k);
}
export function engines(k, z = 9.4) {
  for (const m of [1, -1]) {
    k.hull([[z - 5, 1.0, 0.5, 0.5, 2.5 * m, 0], [z - 2.4, 1.65, 0.95, 0.85, 2.6 * m, 0], [z, 1.5, 0.85, 0.8, 2.5 * m, 0.02]], { section: LENS, smooth: true, steps: 3, paint: 'body', ends: ['dark', 'dark'] });
    k.bell([2.5 * m, 0.02, z + 0.7], 1.25, 0.66, { both: false, seg: 18, still: true });
  }
}
/** A horn's length `keys`, big plates over it and its inner side red. */
function horn(k, keys, plates) {
  const h = k.hull(keys, { section: LENS, smooth: true, steps: 5, both: false, paint: (z, s) => (s < -3 && s > -5.6 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
  for (const [a, b] of plates) {
    lay(k, h.at, [[a, -2.7], [b, -2.7], [b, 3.9], [a, 3.9]], { rise: 0.16, sink: 0.1, nu: 6, nv: 6, cut: 0.02 });
    lay(k, h.at, [[a, -5.7], [b, -5.7], [b, -6.98], [a, -6.98]], { rise: 0.1, sink: 0.1, nu: 6, nv: 2, cut: 0.02 });
    lay(k, h.at, [[a, 4.2], [b, 4.2], [b, 6.98], [a, 6.98]], { rise: 0.1, sink: 0.1, nu: 6, nv: 4, cut: 0.02 });
  }
  return h.at;
}
/** Ribs of steel round a limb where it shows between two plates. */
const ribs = (k, at, list) => { for (const z of list) lay(k, at, [[z - 0.13, -6.9], [z + 0.13, -6.9], [z + 0.13, 6.9], [z - 0.13, 6.9]], { rise: 0.1, sink: 0.05, nu: 1, nv: 16, paint: 'metal', edge: 'metal' }); };
/** The edge a horn shuts on: steel, and the line of fire along it. */
const edge = (k, at, a, b, w) => { const line = (s, off) => Array.from({ length: 9 }, (_, i) => at(lerp(a, b, i / 8), s, off)); beam(k, line(-4, 0.05), [[w, w * 0.7]], { paint: 'metal' }); beam(k, line(-3.35, 0.02), [[0.12, 0.12]], { paint: 'heat' }); };
const upper = from(S, (k) => {
  const at = horn(k, [[-12.6, 1.2, 0.8, 0.65, 5.1, -0.05], [-11.4, 2.7, 1.3, 1.0, 5.1, -0.05], [-8.8, 3.5, 1.65, 1.3, 5.0, 0], [-6.2, 4.1, 1.9, 1.45, 4.9, 0], [-4.6, 3.8, 1.85, 1.4, 4.6, 0], [-3.4, 2.2, 1.5, 1.2, 4.0, 0]], [[-10.4, -4.2]]);
  ribs(k, at, [-10.75, -11.1]); edge(k, at, -10.2, -6.6, 0.4);
  boss(k, E, 0.8, 1.4, { cap: 'metal', ring: 'dark' });
});
const fore = from(E, (k) => { const at = horn(k, [[-24.4, 0.1, 0.1, 0.1, 0.35, -0.35], [-22.4, 0.85, 0.42, 0.34, 1.5, -0.28], [-19.6, 1.65, 0.82, 0.64, 3.0, -0.18], [-16.4, 2.35, 1.15, 0.9, 4.45, -0.08], [-13.6, 2.65, 1.3, 1.0, 5.2, -0.05], [-12.2, 2.65, 1.3, 1.0, 5.25, -0.05], [-10.6, 1.4, 0.9, 0.8, 5.1, -0.05]], [[-23.2, -12.4]]); ribs(k, at, [-12.05, -11.7]); edge(k, at, -23.6, -12.6, 0.42); });

/** Its wing, [x, y, leading z, trailing z, thickness] out from the body: a crescent, its tips drawn back. */
export const SPAN = [[4.6, 0, -0.6, 12.2, 2.2], [9.4, 0.14, -1.7, 12, 1.85], [14.2, 0.3, -0.2, 11.4, 1.35], [18.6, 0.36, 3.0, 11.3, 0.9], [22.8, 0.28, 7.6, 12.6, 0.5], [26.8, 0.08, 13.6, 15.2, 0.12]];
export const HINGES = [[4.6, 0, 3], [14.2, 0.3, 4]];
export const fine = (keys, n = 3) => { const pts = curve(keys.map(([x, y, l]) => [x, y, l]), n), rear = curve(keys.map(([x, , , t, h]) => [x, h, t]), n); return pts.map(([x, y, l], i) => [x, y, l, rear[i][2], rear[i][1]]); };
const UP = [[0, 0.06], [0.1, 0.55], [0.26, 0.9], [0.45, 1], [0.7, 0.72], [1, 0.08]], LOW = [[0, -0.06], [0.1, -0.42], [0.26, -0.7], [0.45, -0.75], [0.7, -0.5], [1, -0.08]];
const ALL = fine(SPAN);
const panel = (at, keys, draw) => from(at, (k) => {
  const face = foil(k, keys, UP, LOW, 'dark');
  draw(k, face(1), face(-1));
  // Its whole front edge, one seam that lights before it cuts.
  beam(k, keys.map(([x, y, l, , t]) => [x, y, l - 0.02 * t]), keys.map(([, , , , t]) => [0.16 + 0.1 * t, 0.08 + 0.06 * t]), { paint: 'heat' });
});
export const wide = (a, b, c0, c1) => [[a, c0], [b, c0], [b, c1], [a, c1]];
export const O = { nu: 8, sink: 0.05, cut: 0.02 };
const inner = panel(HINGES[0], ALL.slice(0, 7), (k, up, low) => {
  lay(k, up, [[5.5, 0.05], [13.95, 0.05], [13.95, 0.56], [5.5, 0.56]], { ...O, nv: 5, rise: 0.2 }); lay(k, up, [[5.5, 0.585], [13.95, 0.585], [13.95, 0.97], [4.9, 0.97]], { ...O, nv: 3, rise: 0.12, paint: 'patch', edge: 'body' });
  for (const x of [8.6, 10.6]) grille(k, (z, s, off) => up(s, z, off), 0.76, x, 0.1, 0.16, 1.3);
  lay(k, low, wide(6.3, 13.95, 0.05, 0.62), { ...O, nv: 5, rise: 0.12 }); lay(k, low, wide(6.3, 13.95, 0.65, 0.97), { ...O, nv: 2, rise: 0.08 });
});
const outer = panel(HINGES[1], ALL.slice(6), (k, up, low) => {
  lay(k, up, wide(14.45, 20.9, 0.05, 0.96), { ...O, nv: 5, rise: 0.12 }); lay(k, up, wide(21.15, 25.8, 0.06, 0.92), { ...O, nv: 3, rise: 0.06, sink: 0.02, paint: 'accent' });
  lay(k, low, wide(14.45, 20.9, 0.05, 0.96), { ...O, nv: 5, rise: 0.08 }); lay(k, low, wide(21.15, 25.8, 0.06, 0.92), { ...O, nv: 3, rise: 0.05, sink: 0.02, paint: 'accent' });
  k.rod([14.2, 0.3, 0.8], [14.2, 0.3, 10.4], 0.5, { r1: 0.24, seg: 12, paint: 'dark', both: false });
  for (const [z, w] of [[2, 0.78], [4.6, 0.8], [7.2, 0.62]]) k.rod([14.2, 0.3, z - 0.6], [14.2, 0.3, z + 0.6], w, { seg: 12, paint: 'metal', both: false });
});
/** The tail: two flat lengths and the spear that runs out of the second. */
export const boom = (long, [w0, h0], [w1, h1]) => (k) => {
  const h = k.hull([[-0.2, w0 * 0.8, h0 * 0.8, h0 * 0.8], [0.9, w0, h0, h0], [long, w1, h1, h1]], { section: LENS, smooth: true, steps: 3, paint: 'dark', ends: ['dark', 'dark'] });
  for (const m of [1, -1]) { lay(k, h.at, [[0.7, 0.05 * m], [long - 0.5, 0.05 * m], [long - 0.5, 3.8 * m], [0.7, 3.8 * m]], { rise: 0.1, sink: 0.06, nu: 4, nv: 4, cut: 0.02 }); lay(k, h.at, [[0.7, 4.3 * m], [long - 0.5, 4.3 * m], [long - 0.5, 6.95 * m], [0.7, 6.95 * m]], { rise: 0.06, sink: 0.06, nu: 4, nv: 3, cut: 0.02 }); }
};
const TAIL = 5.6;
function spear(k) {
  k.rod([0, 0, -6.4], [0, 0, 6], 0.2, { seg: 10, paint: 'metal' });
  k.hull([[5.4, 0.9, 0.26, 0.26], [6.8, 1.35, 0.3, 0.3], [12.4, 0.05, 0.04, 0.04]], { section: 'facet', paint: 'accent', ends: ['dark', 'accent'] });
}
const pieces = {
  body: { draw: body, wounds: [[2.4, 1.9, -3], [-2.6, 1.8, 3.5], [2, 1.5, 7]] },
  tail1: { draw: (k) => { boom(TAIL, [2.7, 0.75], [1.9, 0.5])(k); knuckle(k, [-1.2, 0, 0], [1.2, 0, 0], 0.5); }, at: [0, 0.08, 13], on: 'body' },
  tail2: { draw: (k) => { boom(TAIL, [1.8, 0.48], [1.1, 0.32])(k); knuckle(k, [-0.8, 0, 0], [0.8, 0, 0], 0.4); }, at: [0, 0, TAIL], on: 'tail1' },
  spear: { draw: spear, on: 'tail2' },
};
for (const [side, m] of [['R', 1], ['L', -1]]) Object.assign(pieces, {
  [`horn${side}`]: { draw: upper, at: [S[0] * m, S[1], S[2]], on: 'body', flip: m < 0, wounds: [[0.5, 1.5, -4]] },
  [`fore${side}`]: { draw: fore, at: [E[0] - S[0], E[1] - S[1], E[2] - S[2]], on: `horn${side}`, wounds: [[-0.6, 0.9, -4]] },
  [`in${side}`]: { draw: inner, at: [HINGES[0][0] * m, HINGES[0][1], HINGES[0][2]], on: 'body', flip: m < 0, wounds: [[4, 1.0, 1]] },
  [`out${side}`]: { draw: outer, at: HINGES[1].map((v, i) => v - HINGES[0][i]), on: `in${side}`, wounds: [[3, 0.5, 2]] },
});
/**
 * `open` its horns, 0 shut (its prow) to 1 wide, level with its wings; `bend` how far their blades turn in again (1), or out past straight (-1);
 * `openR`, `bendR` and so on one side's more. `flap`, `beat` its wings' slow beat, `lift` them held up (+) or down, `cup` curled
 * round what is under it. `sway`, `cock` its tail aside and up, `thrust` its spear out. `lost` pieces gone, by name.
 */
function pose({ open = 0, bend = 0, openR = 0, openL = 0, bendR = 0, bendL = 0, flap = 0, beat = 0, lift = 0, liftR = 0, liftL = 0, cup = 0, sway = 0, cock = 0, thrust = 0, lost = [] }, p) {
  for (const [s, o, b, l] of [['R', openR, bendR, liftR], ['L', openL, bendL, liftL]]) {
    const wave = (late) => Math.sin(beat - late) * flap;
    p[`horn${s}`].rotation.set(0, -0.8 * (open + o), 0);
    p[`fore${s}`].rotation.set(0, 0.95 * (bend + b), 0);
    p[`in${s}`].rotation.set(0, 0, 0.04 + 0.2 * wave(0) + 0.42 * (lift + l) - 0.6 * cup);
    p[`out${s}`].rotation.set(0, 0, 0.03 + 0.42 * wave(0.8) + 0.5 * (lift + l) - 0.95 * cup);
  }
  p.tail1.rotation.set(-0.6 * cock + 0.05 * Math.sin(beat - 1.4) * flap, 0.5 * sway, 0);
  p.tail2.rotation.set(-0.7 * cock + 0.08 * Math.sin(beat - 2.2) * flap, 0.6 * sway, 0);
  p.spear.position.z = 11 * thrust;
  for (const name of lost) p[name].visible = false;
}
export const PAINTS = { body: 0xb9b09c, accent: 0x8a3a34, patch: 0x958d7c, dark: 0x2c292b, metal: 0x74746f, glass: 0x140d08, soot: 0x08080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x74323c, vein: 0xffa040, mark: 0x7d3b38, heat: 0xffa040 };
export const RAY1 = {
  name: 'D1, the Ray, its horns its arms', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.4, base: { flap: 0.3, beat: 0.6, burn: 1.6, heat: 0.12 },
  palette: EMBER, travel: { open: [0, 1], bend: [0, 1], lift: [-0.8, 1], thrust: [0, 1] }, paints: PAINTS,
};
/** The points of a wing's lit edge, root to tip: [its piece, less the side, where in it]. */
export const EDGE1 = ALL.map(([x, y, l], i) => { const n = i < 7 ? 0 : 1, h = HINGES[n]; return [['in', 'out'][n], [x - h[0], y - h[1], l - h[2]]]; });
/** The tail's head by itself, once it has been cracked off. */
export const DART = { name: "the Ray's dart", pieces: { head: { draw: (k) => { k.hull([[-3.4, 0.05, 0.04, 0.04], [2.2, 1.35, 0.32, 0.32], [3.6, 0.9, 0.26, 0.26]], { section: 'facet', paint: 'accent', ends: ['accent', 'dark'] }); k.bell([0, 0, 3.8], 0.42, 0.26, { seg: 10, still: true }); } } }, pose() {}, unit: 10, origin: true, base: { burn: 1.2 }, flame: 5, palette: EMBER, paints: PAINTS };
