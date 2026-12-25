// The rocket carrier, drawn twice more, from no road on Earth: a sled that floats on lift pads and settles on claws to
// fire, and a split hull on four track pods with its launcher the spine between. In both every rack turns on a drum that
// goes right through it, held above and below, so it is joined closed, fanned and at every moment between.
// Two of the world's units to one of a drawing's; -z is ahead, y up from the ground (see defences.js).
import { block, loft, ngon, pipe, plate, solid, stack, stand } from '../ground-look/parts.js';
import { beam } from './grow.js';
import { LINK, ease, hoop, links, mod, oct, shift, slab } from './defences.js';

/** A hull's section, six-sided: `w` wide about `x`, from y0 to y1, widest at `ym`. */
export const sec = (w, y0, ym, y1, x = 0) => [[x - w * 0.3, y0], [x + w * 0.3, y0], [x + w / 2, ym], [x + w * 0.34, y1], [x - w * 0.34, y1], [x - w / 2, ym]];
/** A box with its long edges cut, `w` by `h` about (x, y). */
export const cut = (w, h, c, x = 0, y = 0) => [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map(([a, b]) => [a + x, b + y]);
/** What it sees by: a dark visor on face `q`, a thin lit slit in it. */
export function slit(k, q, [u0, u1] = [0.14, 0.86], [v0, v1] = [0.3, 0.7]) {
  const m = (v0 + v1) / 2, h = (v1 - v0) * 0.17;
  plate(k, plate(k, q, [u0, u1], [v0, v1], { rise: 0.05, paint: 'dark' }), [0.1, 0.9], [0.5 - 0.5 * h / (v1 - v0) - 0.08, 0.5 + 0.08], { rise: 0.03, paint: 'lamp', slope: 0.01 });
  return m;
}
/** A lift pad `r` across its half, at `at`: a thick dark ring, lit from under and in the slot on its back. */
export function pad(k, [x, y, z], r) {
  const o = (q) => shift(ngon(8, r * q), x, z);
  stack(k, [[y, o(0.82)], [y + 0.16, o(1)], [y + 0.5, o(1)], [y + 0.66, o(0.8)]], { paint: (b) => (b === 1 ? 'body' : 'dark'), ends: ['lamp', 'dark'] });
  stack(k, [[y + 0.66, o(0.62)], [y + 0.68, o(0.62)]], { paint: 'lamp', ends: [null, 'lamp'] });
  stack(k, [[y + 0.66, o(0.4)], [y + 0.78, o(0.36)]], { paint: 'metal', ends: [null, 'metal'] });
}

/** A drive's flat vent facing aft, `w` wide: three dull slots in a dark hood. */
const vent = (k, x, y, z, w) => { block(k, [w, 0.52, 0.4], [x, y, z], { paint: 'dark', top: [0.9, 0.7] }); for (const i of [0, 1, 2]) block(k, [w * 0.72, 0.06, 0.06], [x, y + 0.1 + i * 0.13, z + 0.19 - i * 0.02], { paint: 'vein' }); };

// ---------- the sled ----------

const NOSES = [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]];
function sledHull(k) {
  const h = loft(k, [[-5.9, sec(1.0, 1.0, 1.2, 1.45)], [-4.3, sec(2.3, 0.7, 1.3, 2.0)], [-1.6, sec(3.1, 0.6, 1.4, 2.25)], [3.7, sec(3.1, 0.6, 1.4, 2.25)], [5.0, sec(2.2, 0.8, 1.4, 1.9)]], { ends: ['dark', 'dark'] });
  slit(k, h.face(0, 3), [0.12, 0.88], [0.46, 0.8]);
  for (const j of [2, 4]) { plate(k, h.face(1, j), [0.06, 0.94], [0.1, 0.9], { paint: 'patch' }); plate(k, h.face(2, j), [0.05, 0.95], [0.1, 0.9]); }
  plate(k, h.face(1, 3), [0.1, 0.9], [0.1, 0.5], { paint: 'accent' });
  for (const s of [1, -1]) {
    // A sponson each side as long as the hull, a blade at each end, and the two thick wings that carry it.
    const x = s * 3.0, b = loft(k, [[-5.0, sec(0.5, 1.1, 1.25, 1.45, x)], [-3.6, sec(1.4, 0.75, 1.3, 1.85, x)], [3.4, sec(1.4, 0.75, 1.3, 1.85, x)], [4.9, sec(0.8, 1.0, 1.3, 1.6, x)]], { ends: ['dark', 'dark'] });
    plate(k, b.face(1, 3), [0.12, 0.88], [0.04, 0.3], { paint: 'accent', rise: 0.07 }); plate(k, b.face(1, 3), [0.12, 0.88], [0.34, 0.96], { paint: 'patch', rise: 0.07 });
    for (const z of [-2.4, 2.4]) block(k, [2.2, 0.62, 1.7], [s * 1.9, 1.02, z], { paint: 'dark', top: [1, 0.72] });
    for (const z of [-2.75, 2.75]) beam(k, [[s * 3.1, 1.35, z], [s * 3.9, 1.62, z], [s * 4.7, 1.5, z]], [[1.7, 0.6], [1.3, 0.5], [0.8, 0.36]], { side: [0, 0, 1], paint: 'body' });
    for (const z of [-4.75, 4.65]) pipe(k, [x - 0.5, 1.3, z], [x + 0.5, 1.3, z], 0.36, { n: 8, paint: 'metal', ends: [true, true], cap: 'accent' }); // what its claws turn on
    vent(k, x, 1.12, 4.85, 0.62);
  }
  stack(k, [[2.2, shift(ngon(12, 1.62), 0, 1.6)], [2.42, shift(ngon(12, 1.56), 0, 1.6)]], { paint: 'dark', ends: [null, 'metal'] });
}
const sledPads = (k) => { for (const s of [1, -1]) for (const z of [-2.75, 2.75]) pad(k, [s * 4.65, 0.72, z], 1.12); };
/** A claw out ahead of its hinge and down into the ground. */
const claw = (k) => { beam(k, [[0, 0, 0.1], [0, 0.12, -0.6], [0, -0.3, -1.15]], [[0.86, 0.56], [0.92, 0.5], [0.8, 0.36]], { side: [1, 0, 0], paint: 'body' }); for (const x of [-0.26, 0.26]) beam(k, [[x, -0.2, -1.08], [x * 1.3, -1.5, -1.3]], [[0.34, 0.34], [0.14, 0.1]], { side: [1, 0, 0], paint: 'metal' }); };
function sledTurn(k) {
  stack(k, [[2.42, ngon(12, 1.5)], [2.56, ngon(12, 1.5)]], { paint: 'dark', ends: [null, 'dark'] });
  block(k, [5.5, 0.34, 2.3], [0, 2.5, 0.7], { paint: 'body', top: [0.98, 0.9] });
  // Two cheeks outside the bed, and the axle it tips on from one to the other.
  for (const s of [1, -1]) { slab(k, [[-0.75, 2.5], [2.0, 2.5], [1.35, 3.62], [0.45, 3.62]], s * 2.46, s * 2.8, { paint: 'accent', ends: ['accent', 'accent'] }); pipe(k, [s * 2.78, 3.2, 0.9], [s * 2.92, 3.2, 0.9], 0.36, { n: 9, paint: 'metal' }); }
  pipe(k, [-2.5, 3.2, 0.9], [2.5, 3.2, 0.9], 0.26, { n: 8, paint: 'metal', ends: [false, false] });
}
/** The bed the three racks ride: a fan of armour, a beam across its root they back on to, a rail they slide along. */
const PIN = 1.5;
function sledBed(k) {
  const o = [[-2.3, 1.35], [2.3, 1.35], [3.35, -2.5], [2.6, -3.0], [-2.6, -3.0], [-3.35, -2.5]];
  const b = stack(k, [[-0.62, o.map(([x, z]) => [x * 0.94, z * 0.96])], [-0.3, o]], { paint: 'body', ends: ['dark', 'dark'] });
  for (const j of [1, 5]) plate(k, b.face(0, j), [0.1, 0.9], [0.2, 0.8], { paint: 'accent', rise: 0.04 });
  block(k, [4.7, 1.7, 0.5], [0, -0.45, 1.2], { paint: 'body', top: [0.9, 0.8], cut: 0.14 }); // the root
  for (const x of [-PIN, 0, PIN]) { pipe(k, [x, -0.36, 0], [x, 1.5, 0], 0.62, { n: 10, paint: 'metal' }); block(k, [1.0, 0.36, 1.7], [x, 1.18, 0.5], { paint: 'metal', top: [0.84, 0.94] }); pipe(k, [x, 1.5, 0], [x, 1.62, 0], 0.4, { n: 9, paint: 'accent' }); } // each drum, held again from over the rack
  beam(k, [[-3.0, -0.2, -2.35], [0, -0.2, -2.72], [3.0, -0.2, -2.35]], [[0.3, 0.26]], { side: [0, 0, 1], paint: 'metal' });
  for (const x of [-0.72, 0.72]) slab(k, [[-2.0, -0.55], [0.6, -0.55], [0.5, -1.25], [-0.5, -1.75], [-1.7, -1.25]], x - 0.24, x + 0.24, { paint: 'metal', ends: ['metal', 'metal'] }); // the toothed quadrants that lift it
}
/** A rack of four: one armoured box, a dark mouth, a nose in each cell. It turns about its drum at z = 0. */
function sledRack(k) {
  const y = 0.52, w = 1.3, h = 1.26;
  const b = loft(k, [[-4.7, cut(w, h, 0.12, 0, y)], [-4.4, cut(w * 1.05, h * 1.05, 0.14, 0, y)], [-4.0, cut(w, h, 0.14, 0, y)], [0.62, cut(w, h, 0.14, 0, y)]], { paint: (i) => (i < 2 ? 'patch' : 'body'), ends: ['soot', 'dark'] });
  plate(k, b.face(2, 4), [0.12, 0.88], [0.04, 0.66], { paint: 'patch', rise: 0.04 });
  for (const j of [2, 6]) plate(k, b.face(2, j), [0.12, 0.88], [0.04, 0.2], { paint: 'accent', rise: 0.04 });
  mouths(k, NOSES, y, -4.7);
  block(k, [0.95, 0.24, 0.8], [0, -0.3, -2.55], { paint: 'dark' }); // the shoe on the rail
}
/** The mouths of four cells at `z` and the rockets' noses in them. */
function mouths(k, list, y, z) {
  block(k, [0.07, 1.06, 0.07], [0, y - 0.53, z - 0.03], { paint: 'metal' }); block(k, [1.06, 0.07, 0.07], [0, y - 0.035, z - 0.03], { paint: 'metal' });
  for (const [a, b] of list) loft(k, [[z - 0.34, oct(a, y + b, 0.02)], [z - 0.16, oct(a, y + b, 0.12)], [z, oct(a, y + b, 0.2)]], { paint: 'fire', ends: ['fire', null] });
}
export const HOVER = 1.15;
export const sled = {
  name: 'Rocket sled', wide: 11,
  pieces: {
    hull: { draw: sledHull }, pads: { draw: sledPads, on: 'hull', own: true },
    ...Object.fromEntries([[1, -1], [-1, -1], [1, 1], [-1, 1]].map(([s, e], i) => [`claw${i}`, { draw: claw, on: 'hull', at: [s * 3.0, 1.3, e < 0 ? -4.75 : 4.65], stood: [0, e < 0 ? 0 : Math.PI, 0] }])),
    turn: { draw: sledTurn, on: 'hull', at: [0, 0, 1.6] }, lift: { draw: sledBed, on: 'turn', at: [0, 3.55, 0.9] },
    ...Object.fromEntries([0, 1, 2].map((i) => [`rack${i}`, { draw: sledRack, on: 'lift', at: [(i - 1) * PIN, 0, 0] }])),
  },
  muzzle: [NOSES, 0.52, -4.8],
  /** `set` 0 afloat to 1 down on its claws with its racks raised and fanned; `bob` its float; `charge` before it fires; `kick`. */
  pose({ set = 0, yaw = 0, pitch = 0.75, charge = 0, kick = 0, bob = 0, tilt = 0 }, p) {
    const down = ease(set * 2.6), up = ease(set * 2 - 0.55), fan = ease(set * 2.2 - 1.2);
    p.hull.position.y = HOVER * (1 - down) + 0.1 * bob * (1 - down) + 0.02; p.hull.rotation.x = tilt * (1 - down);
    for (let i = 0; i < 4; i++) p[`claw${i}`].rotation.x = 1.3 * (1 - ease(set * 3.2));
    p.turn.rotation.y = yaw * up; p.lift.rotation.x = 0.02 + (pitch - 0.02) * up; p.lift.position.z = 0.14 * kick;
    for (let i = 0; i < 3; i++) p[`rack${i}`].rotation.y = -(i - 1) * 0.36 * fan;
    return { fire: 0.25 + 2.6 * charge, lamp: 0.9, glow: 0.7, own: { pads: { fire: 0, glow: 0, lamp: 0.12 + 1.5 * (1 - down) } } };
  },
};

// ---------- the split hull ----------

const PODS = [[-4.5, -3.5], [4.5, -3.5], [-4.5, 3.3], [4.5, 3.3]], G_TRACK = PODS.map(([x, z]) => [x, z - 1.6, z + 1.6, 1.0, 1.0]);
/** A track pod: a tread shut in a blade of armour that runs to a point ahead and overhangs it, no wheel to be seen. */
export function trackPod(k, x, z, s, { half = 1.6, w = 1.5, h = 1.9 } = {}) {
  slab(k, [[z - half + 0.45, 0.03], [z + half - 0.3, 0.03], [z + half, 0.45], [z + half - 0.2, 0.95], [z - half + 0.1, 0.95], [z - half, 0.5]], x - w * 0.34, x + w * 0.34, { paint: 'dark', ends: ['dark', 'dark'] });
  const g = loft(k, [[z - half - 1.0, sec(w * 0.2, 0.66, 0.78, 0.92, x)], [z - half * 0.3, sec(w, 0.55, 0.95, h, x)], [z + half * 0.5, sec(w, 0.55, 0.95, h, x)], [z + half + 0.3, sec(w * 0.6, 0.8, 1.05, h * 0.7, x)]], { ends: ['dark', 'dark'] });
  const o = s > 0 ? 2 : 4;
  plate(k, g.face(0, o), [0.1, 0.9], [0.2, 0.94], { paint: 'patch', rise: 0.05 }); plate(k, g.face(1, o), [0.1, 0.9], [0.1, 0.9], { paint: 'accent', rise: 0.05 });
  plate(k, g.face(0, 3), [0.14, 0.86], [0.3, 0.94], { rise: 0.05 }); plate(k, g.face(1, 3), [0.12, 0.88], [0.08, 0.92], { paint: 'patch', rise: 0.05 });
}
const podsAll = (k) => { for (const [x, z] of PODS) trackPod(k, x, z, Math.sign(x)); };
function splitHull(k) {
  for (const s of [1, -1]) {
    const x = s * 1.7, h = loft(k, [[-6.6, sec(0.3, 1.35, 1.5, 1.68, s * 1.15)], [-3.9, sec(1.5, 0.95, 1.6, 2.3, x)], [3.6, sec(1.5, 0.95, 1.6, 2.3, x)], [4.9, sec(1.1, 1.2, 1.7, 2.15, x)]], { ends: ['dark', 'dark'] });
    for (const i of [0, 1]) plate(k, h.face(i, s > 0 ? 2 : 4), [0.05, 0.95], [0.1, 0.9], { paint: i ? 'body' : 'patch', rise: 0.05 });
    plate(k, h.face(1, 3), [0.12, 0.88], [0.72, 0.96], { paint: 'accent', rise: 0.05 }); plate(k, h.face(1, 3), [0.12, 0.88], [0.04, 0.68], { paint: 'patch', rise: 0.05 });
    // What it sees by runs down the split, one thin seam a side.
    plate(k, h.face(1, s > 0 ? 4 : 2), [0.42, 0.56], [0.02, 0.98], { paint: 'lamp', rise: 0.03 }); plate(k, h.face(0, s > 0 ? 4 : 2), [0.42, 0.56], [0.35, 1.0], { paint: 'lamp', rise: 0.03 });
    // Its arms rise out of the hull and come down on the pods' backs.
    for (const [, z] of PODS.slice(0, 1).concat(PODS.slice(2, 3))) { beam(k, [[s * 1.75, 1.75, z * 0.86], [s * 3.0, 2.5, z * 0.95], [s * 4.45, 1.95, z]], [[1.5, 0.7], [1.15, 0.56], [0.95, 0.5]], { side: [0, 0, 1], paint: 'body' }); pipe(k, [s * 4.5, 1.55, z], [s * 4.5, 2.32, z], 0.44, { n: 9, paint: 'metal', cap: 'accent' }); }
    vent(k, x, 1.45, 4.85, 0.9);
  }
  block(k, [2.6, 0.75, 2.4], [0, 1.0, 3.1], { paint: 'dark' }); block(k, [2.6, 0.5, 1.0], [0, 0.95, -2.9], { paint: 'dark' });
}
const splitTurn = (k) => { stack(k, [[1.75, ngon(12, 1.25)], [2.35, ngon(12, 1.15)]], { paint: 'metal', ends: [null, 'dark'] }); for (const s of [1, -1]) slab(k, [[-0.75, 2.2], [0.75, 2.2], [0.5, 3.15], [-0.5, 3.15]], s * 0.58, s * 0.95, { paint: 'accent', ends: ['accent', 'accent'] }); };
const ARM = [1.78, -2.5]; // where a side pod's drum stands on the spine's shoulders
/** The spine: one deep girder from its axle to the shoulders the side pods turn in, the middle pod its head. */
function splitSpine(k) {
  const g = loft(k, [[-3.3, cut(1.0, 1.0, 0.16, 0, 0)], [0.5, cut(1.0, 1.0, 0.16, 0, 0)], [1.3, cut(0.8, 0.6, 0.14, 0, 0)]], { ends: ['dark', 'accent'] });
  plate(k, g.face(0, 4), [0.1, 0.9], [0.05, 0.95], { paint: 'accent', rise: 0.05 });
  for (const [y, t] of [[-1.06, 0.42], [0.76, 0.42]]) {
    // Over the pods and under them: a hub on the girder, an arm from it to a cap on each side pod's drum.
    for (const s of [1, -1]) {
      beam(k, [[s * 0.3, y + t / 2, ARM[1] + 0.75], [s * 1.0, y + t / 2, ARM[1] + 0.42], [s * (ARM[0] + 0.1), y + t / 2, ARM[1]]], [[1.15, t], [0.95, t], [0.9, t]], { side: [0, 0, 1], paint: 'metal' });
      pipe(k, [s * ARM[0], y, ARM[1]], [s * ARM[0], y + t, ARM[1]], 0.68, { n: 10, paint: 'metal', ends: [true, true] });
      pipe(k, [s * ARM[0], y > 0 ? y + t : y, ARM[1]], [s * ARM[0], y > 0 ? y + t + 0.14 : y - 0.12, ARM[1]], 0.42, { n: 9, paint: 'accent' });
    }
    stack(k, [[y - 0.02, shift(ngon(8, 0.78), 0, ARM[1] + 0.75)], [y + t + 0.06, shift(ngon(8, 0.7), 0, ARM[1] + 0.75)]], { paint: 'body', ends: ['body', 'patch'] });
  }
  block(k, [0.96, 1.72, 1.4], [0, -0.9, ARM[1] + 0.55], { paint: 'body', top: [0.9, 0.9] });
  stand(k, [0, -0.02, -3.2], [0, 0, 0], () => { podBody(k, -3.0, 0.5); loft(k, [[-0.35, oct(0, 0, 0.9, 6)], [0.1, oct(0, 0, 0.9, 6)]], { paint: 'accent', ends: ['metal', 'metal'] }); });
}
function podBody(k, z0, z1) {
  const o = (r) => oct(0, 0, r, 6), b = loft(k, [[z0, o(0.7)], [z0 + 0.25, o(0.82)], [z0 + 0.6, o(0.74)], [z1 - 0.4, o(0.74)], [z1, o(0.5)]], { paint: (i) => (i < 2 ? 'patch' : 'body'), ends: ['soot', 'dark'] });
  for (const j of [2, 4]) plate(k, b.face(2, j), [0.1, 0.9], [0.1, 0.9], { paint: j === 2 ? 'patch' : 'body', rise: 0.04 });
  for (const [x, y] of SIX) loft(k, [[z0 - 0.34, oct(x, y, 0.02)], [z0 - 0.16, oct(x, y, 0.12)], [z0, oct(x, y, 0.19)]], { paint: 'fire', ends: ['fire', null] });
}
const SIX = [[0, 0.38], [-0.36, 0], [0.36, 0], [0, -0.38]];
const splitPod = (k) => { podBody(k, -3.4, 0.95); pipe(k, [0, -0.98, 0], [0, 0.98, 0], 0.4, { n: 9, paint: 'metal', ends: [true, true] }); hoop(k, 6, 0.9, 0.6, -0.1, 0.1, 'accent'); };
export const split = {
  name: 'Rocket crawler', wide: 13,
  pieces: {
    pods: { draw: podsAll }, under: { draw: links(G_TRACK, false) }, hull: { draw: splitHull },
    turn: { draw: splitTurn, on: 'hull', at: [0, 0, 3.0] }, rack1: { draw: splitSpine, on: 'turn', at: [0, 3.05, 0] },
    rack0: { draw: splitPod, on: 'rack1', at: [-ARM[0], 0, ARM[1]] }, rack2: { draw: splitPod, on: 'rack1', at: [ARM[0], 0, ARM[1]] },
  },
  muzzle: [SIX, 0, -3.5], mid: -6.3,
  /** `drive` how far it has gone; `set` 0 packed to 1 squatting on its pods, spine up, side pods swung out. */
  pose({ drive = 0, set = 0, yaw = 0, pitch = 0.75, charge = 0, kick = 0 }, p) {
    const m = mod(drive, LINK), down = ease(set * 2.6), up = ease(set * 2 - 0.4), fan = ease(set * 2.2 - 1.2);
    p.under.position.z = m; p.hull.position.y = -0.18 * down;
    p.turn.rotation.y = yaw * ease(set * 2 - 0.8); p.rack1.rotation.x = 0.0 + pitch * up; p.rack1.position.z = 0.14 * kick;
    p.rack0.rotation.y = 0.4 * fan; p.rack2.rotation.y = -0.4 * fan;
    return { fire: 0.25 + 2.6 * charge, lamp: 0.9, glow: 0.7 };
  },
};

