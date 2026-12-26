// A, the Ray: a winged war beast 400 across. Forward -z, up +y, a unit is ten of the world's.
import { EMBER, beam, clamp, curve, from, grille, knuckle, lay, web } from './shapes.js';

const FOLD = [[0, 1], [0.3, 0.92], [0.7, 0.5], [1, 0], [0.82, -0.5], [0.42, -1], [0, -1]];

function body(k) {
  const h = k.hull([[-9, 1.5, 0.5, 0.5], [-7, 2.7, 1.0, 0.9], [-4, 4.0, 1.7, 1.3], [0, 4.6, 2.1, 1.5], [4, 3.9, 1.9, 1.35], [7, 2.7, 1.4, 1.05], [9, 1.7, 0.9, 0.7]], { section: FOLD, smooth: true, steps: 3, paint: (z, s) => (Math.abs(s) > 3.9 ? 'flesh' : 'dark') });
  const on = (z, s, off) => h.at(z, s, off);
  for (const m of [1, -1]) {
    // Two long shoulder plates a side and a cheek, a haunch over the engines; its belly in three.
    lay(k, on, [[-8.6, 0.1 * m], [-1.6, 0.35 * m], [-2.4, 1.9 * m], [-7.6, 1.7 * m]], { rise: 0.3, nu: 6 });
    lay(k, on, [[-7.4, 1.85 * m], [-2.2, 2.05 * m], [-1.2, 3.2 * m], [-6.6, 3.1 * m]], { rise: 0.2, nu: 5, paint: 'patch' });
    lay(k, on, [[-1.3, 0.38 * m], [6.2, 0.5 * m], [5.0, 2.0 * m], [-2.0, 2.0 * m]], { rise: 0.34, nu: 6 });
    lay(k, on, [[-8.2, 3.9 * m], [0.5, 4.0 * m], [-0.5, 5.5 * m], [-7.4, 5.4 * m]], { rise: 0.16, nu: 5, paint: 'patch' });
    lay(k, on, [[1.0, 4.0 * m], [7.4, 4.0 * m], [6.6, 5.4 * m], [0.4, 5.5 * m]], { rise: 0.16, nu: 5, paint: 'patch' });
    // The prongs of its bow: a beam of armour with a long gun let into its inner side.
    const way = curve([[2.3 * m, 0.1, -5.6], [3.1 * m, 0.05, -8.6], [2.95 * m, -0.1, -11.4], [2.1 * m, -0.35, -14]], 3);
    beam(k, way, [[1.7, 1.5], [1.35, 1.15], [0.95, 0.8], [0.25, 0.3]], { n: 6, paint: 'body', ends: ['dark', 'patch'] });
    k.rod([1.95 * m, -0.25, -6.6], [1.75 * m, -0.4, -12.6], 0.26, { r1: 0.2, seg: 10, paint: 'metal' });
    for (const z of [-7.8, -9.4, -11]) k.box([0.95, 0.42, 0.5], [2.3 * m, -0.3, z], { paint: 'dark', both: false });
    k.rod([1.76 * m, -0.4, -12.4], [1.72 * m, -0.42, -13.1], 0.32, { seg: 10, paint: 'soot' });
    // A blade along each haunch.
    k.fin([[0, -1.6], [1.5, 0.6], [1.7, 1.9], [0, 2.3]], 0.22, [1.9 * m, 1.25, 4.6], 0.5 * m, { paint: 'accent', both: false });
  }
  // On the great plates: grilles, hatches, a seam of bolts.
  for (const m of [1, -1]) {
    for (const [z, st, l] of [[-5.4, 1.0, 1.5], [-3.4, 1.15, 1.1], [0.6, 1.15, 1.7], [3.2, 1.2, 1.2]]) grille(k, on, z, st * m, l, 0.34);
    for (const z of [-6.6, -4.5, -0.6, 2.0, 4.6]) lay(k, on, [[z, 1.45 * m], [z + 0.7, 1.45 * m], [z + 0.7, 1.75 * m], [z, 1.75 * m]], { rise: 0.42, nu: 1, nv: 1, paint: 'patch', edge: 'dark' });
  }
  // The mouth of it, between the prongs: an intake, its vanes, and the fire behind them.
  k.box([2.7, 1.0, 1.1], [0, 0.02, -8.8], { paint: 'dark' });
  k.box([2.2, 0.6, 0.2], [0, 0.02, -9.36], { paint: 'heat' });
  for (let i = -3; i <= 3; i++) k.box([0.12, 0.74, 0.5], [i * 0.36, 0.02, -9.4], { paint: 'metal', both: false, rot: [0, i * 0.08, 0] });
  // The keel over its back, and the watch slit at the front of it.
  k.hull([[-6.4, 0.12, 0.05, 0.3, 0, 1.5], [-4.4, 0.52, 0.5, 0.5, 0, 2.0], [-0.5, 0.66, 0.75, 0.6, 0, 2.4], [4.5, 0.44, 0.55, 0.6, 0, 2.15], [8.8, 0.16, 0.12, 0.4, 0, 1.2]], { section: 'fold', smooth: true, steps: 3, paint: 'accent' });
  k.box([0.92, 0.16, 0.7], [0, 2.25, -4.35], { paint: 'glass', nose: [0.7, 1] });
  for (const z of [-2.6, -1.4, -0.2, 1.0, 2.2]) k.box([1.42, 0.26, 0.34], [0, 2.62 - Math.abs(z) * 0.03, z], { paint: 'dark' });
  // Engines: two great bells under the root of the tail and two small outside them, in one shroud.
  for (const m of [1, -1]) {
    k.hull([[3.8, 0.9, 0.5, 0.7, 2.1 * m, -0.35], [6.2, 1.25, 0.95, 0.95, 2.25 * m, -0.3], [8.4, 1.15, 0.95, 0.95, 2.25 * m, -0.25]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.bell([2.25 * m, -0.25, 9.5], 0.95, 0.85, { both: false, seg: 16, still: true });
    k.bell([3.65 * m, 0.0, 7.9], 0.45, 0.45, { both: false, seg: 12, still: true });
    k.rod([3.65 * m, 0, 5], [3.65 * m, 0, 7.4], 0.5, { seg: 10, paint: 'dark' });
  }
  knuckle(k, [-1.25, 0.35, 9.1], [1.25, 0.35, 9.1], 0.62);
}

// Its wing in three, [x, y, leading z, trailing z, thickness] out from the body.
const SPAN = [[3.4, 0.1, -6.2, 6.6, 2.1], [6.4, 0.25, -5.0, 6.6, 1.75], [10, 0.35, -2.9, 6.0, 1.25], [12.6, 0.38, -1.0, 5.8, 0.95], [15.2, 0.36, 1.2, 5.7, 0.66], [17.8, 0.3, 3.9, 6.8, 0.42], [20.4, 0.18, 7.6, 9.0, 0.16]];
export const HINGES = [[3.8, 0.1, 0], [10, 0.35, 0], [15.2, 0.36, 0]];
const between = (x) => { const i = Math.max(0, Math.min(SPAN.length - 2, SPAN.findIndex((s) => s[0] >= x) - 1)), t = (x - SPAN[i][0]) / (SPAN[i + 1][0] - SPAN[i][0]); return SPAN[i].map((v, n) => v + (SPAN[i + 1][n] - v) * t); };
/** A panel's ports along the leading edge, and its wells under it, by how far out they are. */
export const PORTS = [[5.2, 6.7, 8.2], [10.9, 12.4, 13.9], [16.2]], WELLS = [[5.4, 7.0, 8.6], [11.0, 12.5, 14.0], []];
export const portAt = (n, x) => { const [, y, lead] = between(x); return [x - HINGES[n][0], y - HINGES[n][1], lead - 1.5]; };
export const wellAt = (n, x) => { const [, y, lead, trail, thick] = between(x); return [x - HINGES[n][0], y - HINGES[n][1] - thick * 0.6, lead + (trail - lead) * 0.5]; };

const panel = (n, keys, plates) => from(HINGES[n], (k) => {
  const w = k.wing(keys, { both: false, paint: (_, c) => (c > 0.74 ? 'flesh' : 'dark') });
  const up = (x, c, off) => w(x, c, 1, off), low = (x, c, off) => w(x, c, -1, off);
  for (const [corners, o] of plates) lay(k, up, corners, { nu: 4, nv: 2, rise: 0.16, ...o });
  const [a] = keys, b = keys.at(-1);
  lay(k, low, [[a[0] + 0.25, 0.03], [b[0] - 0.15, 0.04], [b[0] - 0.15, 0.3], [a[0] + 0.25, 0.28]], { nu: 4, nv: 2, rise: 0.12, sink: 0.04, paint: 'patch' });
  lay(k, low, [[a[0] + 0.25, 0.68], [b[0] - 0.15, 0.68], [b[0] - 0.15, 0.8], [a[0] + 0.25, 0.8]], { nu: 4, nv: 1, rise: 0.1, sink: 0.04, paint: 'patch' });
  // Ribs of armour over the flesh, past its trailing edge, and the skin hung between them.
  const span = b[0] - a[0], ribs = Math.max(2, Math.round(span / 1.45)), spots = [];
  for (let i = 0; i <= ribs; i++) {
    const x = a[0] + 0.12 + (span - 0.24) * (i / ribs), [, y, , trail] = between(x), out = trail + 0.5 + 0.7 * clamp((20 - x) / 14), root = w(x, 0.6, 1, 0.05), end = [x + 0.25, y - 0.05, out];
    spots.push([w(x, 0.86, 1, -0.06), [x + 0.12, y, trail - 0.02], end]);
    if (i < ribs || n === 2) beam(k, [root, w(x, 0.85, 1, 0.1), [x + 0.1, y + 0.05, trail], end], [[0.34, 0.3], [0.3, 0.3], [0.22, 0.22], [0.06, 0.08]], { paint: 'patch' });
  }
  for (let i = 0; i < ribs; i++) {
    const [p, q] = [spots[i], spots[i + 1]], mid = p.map((v, j) => v.map((c, a_) => (c + q[j][a_]) / 2));
    mid[2] = [mid[2][0], mid[2][1], mid[1][2] + (mid[2][2] - mid[1][2]) * 0.25];
    web(k, [p, mid, q]);
  }
  if (n < 2) for (const [f, c] of [[0.3, 0.5], [0.62, 0.54], [0.45, 0.16], [0.8, 0.18]]) grille(k, (z, s, off) => up(s, z, off), c, a[0] + span * f, 0.09, 0.22, 0.6);
  // Its ports: a barrel in a hood at the leading edge.
  for (const x of PORTS[n]) {
    const [, y, lead, , thick] = between(x), s = 0.75 + 0.25 * clamp((15 - x) / 10);
    k.box([1.0 * s, Math.min(0.85, thick * 0.85) * s, 1.7], [x, y, lead + 0.55], { paint: 'body', nose: [0.72, 0.7], both: false });
    k.rod([x, y, lead + 0.2], [x, y, lead - 1.15], 0.2 * s, { seg: 10, paint: 'metal' });
    k.rod([x, y, lead - 1.0], [x, y, lead - 1.42], 0.27 * s, { seg: 10, paint: 'dark' });
    k.rod([x, y, lead - 1.4], [x, y, lead - 1.46], 0.16 * s, { seg: 8, paint: 'heat' });
  }
  // Its wells: a sill, the glow of what lies in them, and two doors.
  for (const x of WELLS[n]) {
    const [, c, z] = wellAt(n, x).map((v, i) => v + HINGES[n][i]);
    k.box([1.2, 0.3, 2.5], [x, c + 0.06, z], { paint: 'dark', both: false });
    k.box([0.86, 0.1, 2.1], [x, c - 0.09, z], { paint: 'heat', both: false });
    for (const s of [1, -1]) k.move([x + 0.52 * s, c - 0.1, z], (st) => ({ turn: [0, 0, -1.9 * s * st.act] }), () => k.box([0.5, 0.1, 2.2], [x + 0.26 * s, c - 0.16, z], { paint: 'body', both: false }));
  }
  // The joint to the next panel: a sinew and its knuckles.
  if (n < 2) {
    const [x, y, lead, trail, thick] = b;
    k.rod([x, y, lead + 0.5], [x, y, trail - 0.7], thick * 0.4, { r1: thick * 0.3, seg: 10, paint: 'flesh' });
    for (const c of [0.16, 0.42, 0.66]) { const z = lead + (trail - lead) * c; k.rod([x, y + 0.02, z - 0.5], [x, y + 0.02, z + 0.5], thick * 0.56, { seg: 12, paint: 'patch' }); }
  } else k.rod([20.3, 0.18, 7.4], [21.2, 0.1, 11.4], 0.16, { r1: 0.03, seg: 6, paint: 'accent' });
});
const inner = panel(0, SPAN.slice(0, 3), [
  [[[3.9, 0.02], [9.8, 0.02], [9.8, 0.3], [4.4, 0.36]], { rise: 0.26 }],
  [[[4.6, 0.4], [9.8, 0.34], [9.8, 0.68], [5.4, 0.7]], { rise: 0.18, paint: 'body' }],
]);
const mid = panel(1, SPAN.slice(2, 5), [
  [[[10.3, 0.02], [15, 0.02], [15, 0.34], [10.3, 0.3]], { rise: 0.18 }],
  [[[10.3, 0.35], [15, 0.4], [14.4, 0.7], [10.3, 0.68]], { rise: 0.13, paint: 'accent' }],
]);
const tip = panel(2, SPAN.slice(4), [[[[15.5, 0.02], [20, 0.05], [19.6, 0.6], [15.5, 0.68]], { rise: 0.12, sink: 0.03 }]]);

/** One length of the tail from its hinge back: a girder, lapped armour over it, its cables under it. */
const boom = (long, [w0, h0], [w1, h1], plates) => (k) => {
  const h = k.hull([[-0.3, w0 * 0.8, h0 * 0.7, h0 * 0.8], [0.8, w0, h0, h0], [long, w1, h1, h1]], { section: 'fold', paint: (_, s) => (Math.abs(s) > 3.6 ? 'flesh' : 'dark') });
  for (const [a, b] of plates) for (const m of [1, -1]) lay(k, h.at, [[a, 0.02 * m], [b - 0.3, 0.02 * m], [b, 2.8 * m], [a + 0.3, 2.9 * m]], { rise: 0.16, nv: 3, nu: 2 });
  for (const m of [1, -1]) k.rod([0.45 * w0 * m, -h0 * 0.95, 0.4], [0.45 * w1 * m, -h1 * 0.95, long], 0.13, { seg: 6, paint: 'metal' });
  knuckle(k, [-w1 * 1.15, 0, long], [w1 * 1.15, 0, long], h1 * 0.95);
};
const TAIL = [6.6, 6.2];
function sheath(k) {
  k.hull([[-0.2, 0.42, 0.4, 0.4], [0.9, 0.62, 0.66, 0.55], [4.6, 0.56, 0.6, 0.5], [6.2, 0.34, 0.34, 0.34]], { section: 'fold', paint: 'body', ends: ['dark', 'soot'] });
  for (const m of [1, -1]) k.fin([[0, 0], [1.7, 2.6], [1.5, 4.0], [0, 3.6]], 0.16, [0.5 * m, 0.05, 0.8], 1.45 * m, { paint: 'accent', both: false });
  k.fin([[0, 0], [1.3, 2.0], [1.2, 3.2], [0, 3.4]], 0.16, [0, 0.5, 1.0], 0, { paint: 'accent' });
  for (const z of [1.6, 2.6, 3.6]) k.box([1.3, 0.2, 0.34], [0, -0.45, z], { paint: 'metal' });
}
function spear(k) {
  k.rod([0, 0, -14], [0, 0, 5.4], 0.2, { seg: 10, paint: 'metal' });
  for (let z = -13; z < 4; z += 1.6) k.rod([0, 0, z], [0, 0, z + 0.3], 0.26, { seg: 10, paint: 'dark' });
  k.hull([[5.2, 0.24, 0.24, 0.24], [6.4, 0.5, 0.22, 0.22], [10.2, 0.02, 0.02, 0.02]], { section: 'facet', paint: 'accent', ends: ['dark', 'accent'] });
  for (const m of [1, -1]) k.sheet([[0.2 * m, 6.6], [0.95 * m, 5.0], [0.25 * m, 5.7]], 0, 0.14, { paint: 'accent' });
}

const pieces = {
  body: { draw: body, wounds: [[2.2, 1.9, -3], [-2.6, 1.6, 2.5], [1.6, 1.6, 5]] },
  tail1: { draw: boom(TAIL[0], [1.0, 0.85], [0.72, 0.62], [[0.7, 3.6], [3.8, 6.2]]), at: [0, 0.35, 9.1], on: 'body' },
  tail2: { draw: boom(TAIL[1], [0.7, 0.6], [0.5, 0.45], [[0.5, 5.4]]), at: [0, 0, TAIL[0]], on: 'tail1' },
  sheath: { draw: sheath, at: [0, 0, TAIL[1]], on: 'tail2' },
  spear: { draw: spear, at: [0, 0, 0], on: 'sheath' },
};
for (const [side, flip] of [['R', false], ['L', true]]) {
  const m = flip ? -1 : 1, [a, b, c] = HINGES;
  Object.assign(pieces, {
    [`in${side}`]: { draw: inner, at: [a[0] * m, a[1], a[2]], on: 'body', flip, wounds: [[4.5, 1.0, -1]] },
    [`mid${side}`]: { draw: mid, at: [b[0] - a[0], b[1] - a[1], 0], on: `in${side}`, wounds: [[2.6, 0.5, 1]] },
    [`tip${side}`]: { draw: tip, at: [c[0] - b[0], c[1] - b[1], 0], on: `mid${side}`, wounds: [[1, 0.2, 4]] },
  });
}

/**
 * `beat` where its wings are in their beat (radians) and `flap` how wide it is; `lift` a wing held up (+) or down; `fold` its
 * wings drawn back to a spear; `sway` its tail to the side, `cock` over its back to strike, `thrust` its spear run out;
 * `act` its wells open; `lost` the panels gone, by name.
 */
function pose({ beat = 0, flap = 0, lift = 0, liftR = 0, liftL = 0, fold = 0, sway = 0, cock = 0, thrust = 0, droop = 0, lost = [] }, p) {
  for (const [s, own] of [['R', liftR], ['L', liftL]]) {
    const wave = (late) => Math.sin(beat - late) * flap;
    p[`in${s}`].rotation.set(0, -0.62 * fold, 0.05 + 0.34 * wave(0) + 0.4 * (lift + own) - 0.1 * fold);
    p[`mid${s}`].rotation.set(0, -0.5 * fold, 0.02 + 0.42 * wave(0.7) + 0.42 * (lift + own) - 0.16 * fold);
    p[`tip${s}`].rotation.set(0, -0.3 * fold, 0.04 + 0.55 * wave(1.4) + 0.45 * (lift + own) - 0.2 * fold);
  }
  p.tail1.rotation.set(-0.95 * cock + 0.06 * Math.sin(beat - 1.2) * flap + droop, 0.35 * sway, 0);
  p.tail2.rotation.set(-1.05 * cock + 0.1 * Math.sin(beat - 2) * flap + droop * 0.7, 0.45 * sway, 0);
  p.sheath.rotation.set(-0.95 * cock + 0.1 * Math.sin(beat - 2.8) * flap, 0.5 * sway, 0);
  p.spear.position.z = 14 * thrust;
  for (const name of lost) p[name].visible = false;
}

export const RAY = {
  name: 'A, the Ray', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.4, base: { flap: 0.35, beat: 0.6, burn: 1.6, heat: 0.12 },
  palette: EMBER,
  travel: { lift: [-0.8, 1], fold: [0, 1], cock: [0, 1], thrust: [0, 1] },
  paints: { body: 0xb4aa95, accent: 0x7d3b38, patch: 0x8c8473, dark: 0x2c292b, metal: 0x74746f, glass: 0x140d08, soot: 0x08080a, fire: 0xffb050, lamp: 0xffb050, flesh: 0x74323c, vein: 0xffa040, mark: 0x7d3b38, heat: 0xffa040 },
};
