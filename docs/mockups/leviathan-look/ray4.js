// The Ray of the fourth round: the first round's (ray.js) carried further. Forward -z, up +y, a unit is ten of the world's.
// Its horns are slim and of two lengths that lap, turning level at a root sunk in the hull, so that open they bend as a bow
// does and show no elbow; its guns line the front of its wings and real feathers lap behind them; its tail ends in a lit eye
// between three fins that spread before it fires.
import { boom, LENS, PAINTS } from './d1-ray.js';
import { EMBER, beam, clamp, foil, from, grille, lay, lerp } from './shapes.js';

const FOLD = [[0, 1], [0.3, 0.92], [0.7, 0.5], [1, 0], [0.82, -0.5], [0.42, -1], [0, -1]];
const smooth = (n) => ({ sink: 0.1, cut: 0.02, nu: n, nv: 4 });

function body(k) {
  const h = k.hull([[-9.4, 1.3, 0.45, 0.45], [-7.4, 2.9, 1.05, 0.95], [-4.6, 4.2, 1.7, 1.3], [-0.5, 4.7, 2.1, 1.5], [4, 4.0, 1.9, 1.35], [7, 2.8, 1.4, 1.05], [9.4, 1.6, 0.85, 0.7]], { section: FOLD, smooth: true, steps: 4, paint: 'dark' }), on = h.at;
  for (const m of [1, -1]) {
    // Its back: a long plate over the root of the horn, a cheek beside it, a haunch over the engines. Its belly in two.
    lay(k, on, [[-8.8, 0.14 * m], [-1.4, 0.4 * m], [-2.3, 1.95 * m], [-7.9, 1.8 * m]], { ...smooth(7), rise: 0.3 });
    lay(k, on, [[-7.6, 1.98 * m], [-2.1, 2.1 * m], [-1.1, 3.15 * m], [-6.9, 3.05 * m]], { ...smooth(6), rise: 0.2, paint: 'patch' });
    lay(k, on, [[-1.1, 0.42 * m], [6.6, 0.5 * m], [5.3, 2.0 * m], [-1.9, 2.05 * m]], { ...smooth(7), rise: 0.34 });
    lay(k, on, [[-8.6, 3.9 * m], [0.4, 4.0 * m], [-0.6, 5.6 * m], [-7.8, 5.5 * m]], { ...smooth(7), rise: 0.16 });
    lay(k, on, [[0.8, 4.0 * m], [7.8, 4.0 * m], [7.0, 5.5 * m], [0.1, 5.6 * m]], { ...smooth(6), rise: 0.16 });
    for (const [z, st, l] of [[-5.2, 1.05, 1.8], [-3.1, 1.15, 1.3], [1.0, 1.15, 2.0], [3.6, 1.2, 1.5]]) grille(k, on, z, st * m, l, 0.35, 0.4);
    // A blade along each haunch.
    k.fin([[0, -1.6], [1.6, 0.8], [1.9, 2.3], [0, 2.5]], 0.22, [1.9 * m, 1.25, 4.6], 0.5 * m, { paint: 'accent', both: false });
  }
  // The mouth of it, between the horns: an intake, its vanes, and the fire behind them.
  k.box([2.9, 1.05, 1.5], [0, 0.02, -8.9], { paint: 'dark' });
  k.box([2.35, 0.62, 0.2], [0, 0.02, -9.66], { paint: 'heat' });
  for (let i = -2; i <= 2; i++) k.box([0.16, 0.8, 0.5], [i * 0.5, 0.02, -9.7], { paint: 'metal', both: false });
  // The red keel over its back, the watch slit at the front of it; a red line under its belly.
  k.hull([[-7.2, 0.12, 0.05, 0.3, 0, 1.2], [-4.6, 0.56, 0.5, 0.5, 0, 1.95], [-0.5, 0.74, 0.8, 0.6, 0, 2.4], [4.5, 0.5, 0.6, 0.6, 0, 2.15], [9.4, 0.16, 0.12, 0.4, 0, 1.0]], { section: 'fold', smooth: true, steps: 4, paint: 'accent' });
  k.box([0.98, 0.16, 0.7], [0, 2.2, -4.55], { paint: 'glass', nose: [0.7, 1] });
  for (const z of [-2.6, -1.2, 0.2, 1.6]) k.box([1.5, 0.26, 0.34], [0, 2.66 - Math.abs(z) * 0.03, z], { paint: 'dark' });
  k.hull([[-7.6, 0.1, 0.3, 0.02, 0, -0.95], [-4, 0.5, 0.4, 0.2, 0, -1.35], [2, 0.55, 0.4, 0.22, 0, -1.42], [8, 0.1, 0.3, 0.02, 0, -0.95]], { section: 'fold', smooth: true, steps: 4, paint: 'accent' });
  // Engines: two great bells under the root of the tail and two small outside them.
  for (const m of [1, -1]) {
    k.hull([[3.8, 0.9, 0.5, 0.7, 2.1 * m, -0.35], [6.2, 1.25, 0.95, 0.95, 2.25 * m, -0.3], [8.6, 1.15, 0.95, 0.95, 2.25 * m, -0.25]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.bell([2.25 * m, -0.25, 9.7], 0.95, 0.85, { both: false, seg: 16, still: true });
    k.rod([3.65 * m, 0, 5], [3.65 * m, 0, 7.4], 0.5, { seg: 10, paint: 'dark' });
    k.bell([3.65 * m, 0.0, 7.9], 0.45, 0.45, { both: false, seg: 12, still: true });
  }
  k.rod([-1.1, 0.3, 9.3], [1.1, 0.3, 9.3], 0.62, { seg: 12, paint: 'dark', both: false });
}

// ---- its horns: [z, half width, up, down, x, y] ----
const HORN = [[-5.0, 1.0, 0.75, 0.7, 2.5, 0.05], [-6.4, 1.2, 0.85, 0.75, 2.75, 0.05], [-8.6, 1.16, 0.8, 0.68, 3.2, 0.05], [-10.6, 1.02, 0.7, 0.6, 3.5, 0], [-12.4, 0.9, 0.62, 0.52, 3.6, -0.05], [-14.8, 0.74, 0.5, 0.42, 3.42, -0.15], [-17.4, 0.52, 0.36, 0.3, 2.86, -0.28], [-19.2, 0.3, 0.22, 0.18, 2.36, -0.38], [-20.8, 0.04, 0.04, 0.04, 1.8, -0.46]];
const S = [2.75, 0.05, -6.0], E = [3.52, 0, -11.0], MUZZLE = [2.02, -0.24, -18.4];
const along = (a, b) => HORN.filter(([z]) => z <= a && z >= b).toReversed();
/** Armour round a horn from `a` back to `b`: one plate over its top and outer side, one under; its inner side is red. */
const cased = (k, at, a, b, up = 0) => {
  lay(k, at, [[a, -2.5], [b, -2.5], [b, 4.0], [a, 4.0]], { sink: 0.1, cut: 0.02, nu: 9, nv: 7, rise: 0.08 + up });
  lay(k, at, [[a, 4.25], [b, 4.25], [b, 6.95], [a, 6.95]], { sink: 0.1, cut: 0.02, nu: 9, nv: 3, rise: 0.06 + up });
  lay(k, at, [[a, -2.7], [b, -2.7], [b, -4.9], [a, -4.9]], { sink: 0.1, cut: 0.02, nu: 9, nv: 2, rise: 0.04 + up, paint: 'accent', edge: 'accent' });
};
const HULL = { section: LENS, smooth: true, steps: 4, paint: 'dark', ends: ['dark', 'dark'] };
const upper = from(S, (k) => {
  const { at } = k.hull([[-11.8, 0.9, 0.62, 0.52, 3.58, -0.03], ...along(-5, -10.7)], HULL);
  cased(k, at, -11.75, -6.6, 0.09); // (laps over the next one)
});
const fore = from(E, (k) => {
  const { at } = k.hull([...along(-12, -22), [-11.2, 0.72, 0.5, 0.42, 3.56, -0.02], [-10.4, 0.4, 0.34, 0.3, 3.5, 0]], HULL);
  cased(k, at, -20.3, -11.5);
  // Its long gun, let into the inner side.
  const line = [[2.62, -0.1, -12.6], [2.5, -0.14, -14.6], [MUZZLE[0] + 0.12, -0.2, -17.2], MUZZLE];
  beam(k, line, [[0.4, 0.4], [0.36, 0.36], [0.26, 0.26], [0.22, 0.22]], { n: 8, paint: 'metal' });
  k.rod([2.08, -0.22, -17.8], [2.0, -0.245, -18.6], 0.24, { r1: 0.26, seg: 10, paint: 'dark' });
  k.rod([2.0, -0.245, -18.58], [1.99, -0.247, -18.68], 0.17, { seg: 10, paint: 'heat' });
});
/** Where a horn's gun fires from, and its point: [its piece, less the side, where in it]. */
export const GUN = ['fore', MUZZLE.map((v, i) => v - E[i])], POINT = ['fore', [1.8 - E[0], -0.46 - E[1], -20.8 - E[2]]];

// ---- its wings, [x, y, leading z, trailing z of the armour, thickness], and how far back the feathers reach ----
export const SPAN = [[3.4, 0.1, -5.6, 3.6, 2.1], [6.4, 0.25, -4.8, 3.5, 1.75], [10, 0.35, -2.9, 3.6, 1.25], [12.6, 0.38, -1.0, 4.0, 0.95], [15.2, 0.36, 1.2, 4.6, 0.66], [17.8, 0.3, 3.9, 6.1, 0.42], [20.8, 0.16, 8.2, 8.9, 0.12]];
const REACH = [8.0, 7.7, 7.6, 7.6, 7.8, 8.7, 10.2];
export const HINGES = [[3.8, 0.1, 0], [10, 0.35, 0], [15.2, 0.36, 0]];
const between = (x) => { const i = Math.max(0, Math.min(SPAN.length - 2, SPAN.findIndex((s) => s[0] >= x) - 1)), t = (x - SPAN[i][0]) / (SPAN[i + 1][0] - SPAN[i][0]); return [...SPAN[i].map((v, n) => v + (SPAN[i + 1][n] - v) * t), lerp(REACH[i], REACH[i + 1], t)]; };
/** Its guns by how far out they are, a panel each; `PORTS` where each one's mouth is, root to tip: [its piece, less the side, where in it]. */
const GUNS = [[5.3, 6.9, 8.5], [10.9, 12.4, 13.9], [16.2]];
export const PORTS = GUNS.flatMap((list, n) => list.map((x) => { const [, y, lead] = between(x); return [['in', 'mid', 'tip'][n], [x - HINGES[n][0], y - HINGES[n][1], lead - 1.5]]; }));
export const TIP = ['tip', [22.3 - HINGES[2][0], 0.04 - HINGES[2][1], 13]];

const UP = [[0, 0.06], [0.1, 0.55], [0.26, 0.9], [0.5, 1], [0.78, 0.82], [1, 0.42]], LOW = [[0, -0.06], [0.1, -0.42], [0.26, -0.7], [0.5, -0.75], [0.78, -0.55], [1, -0.2]];
const area = (a, b, c0, c1) => [[a, c0], [b, c0], [b, c1], [a, c1]];
/** A feather from under the armour's rear edge at `x`, `w` half wide, tilted so that it laps the next one out. */
function feather(k, x, w, up, paint) {
  const [, y, lead, trail, thick, reach] = between(x), z0 = lerp(lead, trail, 0.8), long = reach - z0, out = 0.055 * x * 0.1, y0 = up(x, 0.88, -0.1)[1], drop = y - 0.02 - y0, t = 0.05 + 0.04 * clamp(thick);
  const at = (u) => [x + out * u * long, y0 + drop * clamp(u * 1.3), z0 + long * u], row = (u, wide, high = 1) => { const [px, py, pz] = at(u); return [pz, w * wide, t * high, t * high, px, py]; };
  const lean = 0.09, [c, s] = [Math.cos(lean), Math.sin(lean)];
  k.turned(([px, py, pz]) => { const [mx, my] = at((pz - z0) / long); return [mx + (px - mx) * c - (py - my) * s, my + (px - mx) * s + (py - my) * c, pz]; }, () => k.hull([row(0, 0.8), row(0.45, 1.12), row(0.76, 1.02), row(0.92, 0.62, 0.8), row(1, 0.1, 0.4)], { section: LENS, smooth: true, steps: 2, both: false, paint, ends: ['dark', paint] }));
}
const panel = (n, keys, plates, feathers) => from(HINGES[n], (k) => {
  const face = foil(k, keys, UP, LOW, 'dark'), up = face(1), low = face(-1), [a, b] = [keys[0][0], keys.at(-1)[0]];
  for (const [corners, o] of plates) lay(k, up, corners, { nu: 6, nv: 4, rise: 0.16, sink: 0.06, cut: 0.02, ...o });
  lay(k, low, area(a + 0.3, b - 0.15, 0.05, 0.93), { nu: 6, nv: 4, rise: 0.12, sink: 0.05, cut: 0.02 });
  for (let i = 0; i < feathers; i++) feather(k, lerp(a + 0.1, b - 0.3, (i + 0.5) / feathers), ((b - a - 0.4) / feathers) * (n < 2 ? 0.64 : 0.68 - 0.05 * i), up, i % 2 ? 'mark' : 'accent');
  if (n < 2) for (const f of [0.3, 0.66]) grille(k, (z, s, off) => up(s, z, off), 0.62, a + (b - a) * f, 0.1, 0.21, 1.1);
  // Its guns: a barrel in a hood at the front edge, its mouth lit.
  for (const x of GUNS[n]) {
    const [, y, lead, , thick] = between(x), s = 0.75 + 0.25 * clamp((15 - x) / 10);
    k.box([1.0 * s, Math.min(0.85, thick * 0.85) * s, 1.7], [x, y, lead + 0.55], { paint: 'body', nose: [0.72, 0.7], both: false });
    k.rod([x, y, lead + 0.2], [x, y, lead - 1.15], 0.2 * s, { seg: 10, paint: 'metal' });
    k.rod([x, y, lead - 1.0], [x, y, lead - 1.42], 0.27 * s, { seg: 10, paint: 'dark' });
    k.rod([x, y, lead - 1.4], [x, y, lead - 1.46], 0.17 * s, { seg: 10, paint: 'heat' });
  }
  if (n === 2) k.hull([[7.7, 0.1, 0.06, 0.06, 20.5, 0.17], [8.6, 0.42, 0.09, 0.09, 20.75, 0.16], [10.4, 0.3, 0.07, 0.07, 21.35, 0.12], [13, 0.03, 0.03, 0.03, 22.3, 0.04]], { section: LENS, smooth: true, steps: 3, both: false, paint: 'accent' });
  if (n < 2) { // the joint to the next panel
    const [x, y, lead, trail, thick] = b === keys.at(-1)[0] ? keys.at(-1) : keys[0];
    k.rod([x, y, lead + 0.5], [x, y, trail - 0.3], thick * 0.4, { r1: thick * 0.32, seg: 12, paint: 'dark' });
    for (const c of [0.2, 0.52, 0.84]) { const z = lerp(lead, trail, c); k.rod([x, y + 0.02, z - 0.55], [x, y + 0.02, z + 0.55], thick * 0.54, { seg: 14, paint: 'accent' }); }
  }
});
const inner = panel(0, SPAN.slice(0, 3), [[area(4.0, 9.75, 0.03, 0.4), { rise: 0.26 }], [area(4.6, 9.75, 0.43, 0.97), { rise: 0.18 }]], 6);
const mid = panel(1, SPAN.slice(2, 5), [[area(10.35, 14.95, 0.03, 0.4), { rise: 0.18 }], [area(10.35, 14.95, 0.43, 0.97), { rise: 0.13 }]], 5);
const tip = panel(2, SPAN.slice(4), [[area(15.55, 18.2, 0.03, 0.96), { rise: 0.12, sink: 0.03 }], [area(18.35, 20.3, 0.05, 0.9), { rise: 0.08, sink: 0.02, paint: 'accent' }]], 5);

// ---- its tail: three lengths, and a head with a lit eye between three fins ----
const TAIL = [5.6, 5.2, 4.6];
function head(k) {
  k.hull([[-0.3, 0.42, 0.36, 0.36], [0.8, 0.74, 0.7, 0.62], [3.4, 0.7, 0.68, 0.6], [4.6, 0.5, 0.5, 0.46]], { section: LENS, smooth: true, steps: 4, paint: 'body', ends: ['dark', 'soot'] });
  k.rod([0, 0, 4.4], [0, 0, 5.0], 0.56, { r1: 0.62, seg: 16, paint: 'metal' });
  k.rod([0, 0, 4.98], [0, 0, 5.06], 0.46, { seg: 16, paint: 'heat' });
  for (const z of [1.5, 2.3, 3.1]) k.rod([0, 0, z - 0.12], [0, 0, z + 0.12], 0.8, { seg: 16, paint: 'dark' });
}
/** The eye at the end of its tail. */
export const EYE = ['head', [0, 0, 5.1]];
const fin = (k) => { k.fin([[0, -0.4], [0.5, 0.4], [2.0, 3.0], [2.5, 5.4], [1.5, 5.3], [0.7, 4.4], [0, 3.8]], 0.17, [0, 0, 0], 0, { paint: 'accent', both: false }); };

const pieces = {
  body: { draw: body, wounds: [[2.2, 1.9, -3], [-2.6, 1.6, 2.5], [1.6, 1.6, 5]] },
  tail1: { draw: boom(TAIL[0], [1.15, 0.8], [0.9, 0.62]), at: [0, 0.3, 9.4], on: 'body' },
  tail2: { draw: boom(TAIL[1], [0.86, 0.58], [0.66, 0.46]), at: [0, 0, TAIL[0]], on: 'tail1' },
  tail3: { draw: boom(TAIL[2], [0.62, 0.44], [0.46, 0.36]), at: [0, 0, TAIL[1]], on: 'tail2' },
  head: { draw: head, at: [0, 0, TAIL[2]], on: 'tail3' },
};
for (const [n, a] of [['T', 0], ['R', 1.95], ['L', -1.95]]) pieces[`fin${n}`] = { draw: fin, at: [-Math.sin(-a) * 0.52, Math.cos(a) * 0.5, 0.9], stood: [0, 0, -a], on: 'head' };
for (const [side, m] of [['R', 1], ['L', -1]]) {
  const [a, b, c] = HINGES, flip = m < 0;
  Object.assign(pieces, {
    [`horn${side}`]: { draw: upper, at: [S[0] * m, S[1], S[2]], on: 'body', flip, wounds: [[0.4, 0.75, -3]] },
    [`fore${side}`]: { draw: fore, at: [E[0] - S[0], E[1] - S[1], E[2] - S[2]], on: `horn${side}`, wounds: [[-0.2, 0.45, -4]] },
    [`in${side}`]: { draw: inner, at: [a[0] * m, a[1], a[2]], on: 'body', flip, wounds: [[3.6, 1.0, -1]] },
    [`mid${side}`]: { draw: mid, at: [b[0] - a[0], b[1] - a[1], 0], on: `in${side}`, wounds: [[2.6, 0.5, 1]] },
    [`tip${side}`]: { draw: tip, at: [c[0] - b[0], c[1] - b[1], 0], on: `mid${side}`, wounds: [[1.4, 0.2, 5]] },
  });
}

/**
 * `open` its horns, 0 shut to 1 wide; `bend` how far their outer lengths curl in (1) or out (-1); `openR`, `bendL` one side's more.
 * `beat` where its wings are in their beat (radians), `flap` how wide it is; `lift` a wing held up (+) or down; `fold` its wings
 * drawn back, `sweep` drawn forward, `cup` curled round what is under it. `sway`, `cock` its tail aside and over its back (1: its
 * eye looks ahead), `spread` its fins open round the eye; `lost` the pieces gone, by name.
 */
function pose({ open = 0, bend = 0, openR = 0, openL = 0, bendR = 0, bendL = 0, beat = 0, flap = 0, lift = 0, liftR = 0, liftL = 0, fold = 0, sweep = 0, cup = 0, sway = 0, cock = 0, spread = 0, lost = [] }, p) {
  for (const [s, o, b, l] of [['R', openR, bendR, liftR], ['L', openL, bendL, liftL]]) {
    const wave = (late) => Math.sin(beat - late) * flap, up = lift + l;
    p[`horn${s}`].rotation.set(0, -0.74 * (open + o), 0);
    p[`fore${s}`].rotation.set(0, 0.46 * (bend + b), 0);
    p[`in${s}`].rotation.set(0, 0.16 * sweep - 0.5 * fold, 0.05 + 0.3 * wave(0) + 0.4 * up - 0.1 * fold - 0.55 * cup);
    p[`mid${s}`].rotation.set(0, 0.14 * sweep - 0.42 * fold, 0.02 + 0.38 * wave(0.7) + 0.4 * up - 0.16 * fold - 0.75 * cup);
    p[`tip${s}`].rotation.set(0, 0.12 * sweep - 0.3 * fold, 0.04 + 0.5 * wave(1.4) + 0.42 * up - 0.2 * fold - 0.6 * cup);
  }
  const swing = (late, by) => by * Math.sin(beat - late) * flap;
  p.tail1.rotation.set(-0.8 * cock + swing(1.2, 0.06), 0.3 * sway, 0);
  p.tail2.rotation.set(-0.82 * cock + swing(1.8, 0.08), 0.36 * sway, 0);
  p.tail3.rotation.set(-0.8 * cock + swing(2.4, 0.09), 0.42 * sway, 0);
  p.head.rotation.set(-0.72 * cock + swing(3, 0.08), 0.42 * sway, 0);
  for (const n of ['T', 'R', 'L']) p[`fin${n}`].rotation.set(-0.42 * spread, 0, 0);
  for (const name of lost) p[name].visible = false;
}

export const RAY4 = {
  name: 'the Ray', pieces, pose, unit: 10, origin: true, moving: true, radius: 60, flame: 9, wound: 2.2, base: { flap: 0.3, beat: 0.6, burn: 1.6, heat: 0.12 },
  palette: EMBER, travel: { open: [0, 1], bend: [-1, 1], lift: [-0.8, 1], cock: [0, 1], spread: [0, 1] },
  paints: { ...PAINTS, body: 0xf7ecd4, patch: 0xe0d4ba, accent: 0xca5448, mark: 0xb1483d, metal: 0x96968f, dark: 0x4a4446 },
};
/** The other reading of "more of the original", for one picture: horns as short as the first's, and its darker paint. */
export const SHORT = { ...RAY4, name: 'the Ray, short horns', pose(state, p) { pose(state, p); for (const s of ['R', 'L']) p[`horn${s}`].scale.set(0.9, 0.9, 0.66); }, paints: { ...RAY4.paints, body: 0xb4aa95, patch: 0x8c8473, accent: 0x7d3b38, mark: 0x6c302e, dark: 0x2c292b } };
