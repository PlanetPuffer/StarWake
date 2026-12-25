// The Ovarch: a grown warship of the Bloom, kin to the Hive-ark, and the boss that hurls acid (docs/superpowers/specs/
// 2026-12-24-four-bosses-design.md, §6 and §7). Lapped armour above, brood bays behind great ribs below it, belly doors
// under them, a forked bow with the acid gun between its prongs, living engines astern. It is drawn as a warship
// (render/warship.js): its plates and the glands under them, its bays' sacs, its doors and its maw are its fittings.
// Drawn in the ship kit's units; a unit is UNIT of the world's, forward -z, up +y.
import { part } from '../parts.js';
import { hash } from './fittings.js';
import { TAU, lerp, loft, mirrored, panel, plating, quads, stood, upright } from './ringwork.js';

/** How far it reaches from its middle, in the world's units: the tips of its bow's prongs. */
export const REACH = 73;
const UNIT = REACH / 8.5;
/** Its plates' and glands' radii, in the world's units (warships/parts.js). */
export const PLATE_R = 12, GLAND_R = 7;
/** The carapace's half width and height along the ship. */
const SHELL = [[-4.4, 1.15, 0.95], [-2.6, 1.75, 1.7], [-0.6, 2.15, 2.25], [1.6, 2.3, 2.45], [3.4, 2.1, 2.6], [5.0, 1.75, 2.55], [6.0, 1.25, 1.8]];
function shellAt(z) {
  let i = 0;
  while (i < SHELL.length - 2 && z > SHELL[i + 1][0]) i++;
  const [a, b] = [SHELL[i], SHELL[i + 1]], t = (z - a[0]) / (b[0] - a[0]);
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
const SKIRT = 0.12;
/** The arch of the armour, from the right skirt over the ridge to the left: shares of the half width and height. */
const ARCH = [[1.04, 0], [0.94, 0.42], [0.66, 0.78], [0.24, 0.96], [0, 1.08]];
const arch = (w, h) => [...ARCH.map(([x, y]) => [x * w, SKIRT + y * h]), ...ARCH.slice(0, -1).reverse().map(([x, y]) => [-x * w, SKIRT + y * h])];

/** The bays' places: their middles along the ship, and each one's size. */
const BAYS = [[-2.45, 0.8], [-1.05, 1.0], [0.45, 1.14], [1.95, 1.1], [3.35, 0.86]];
const RIBS = [-3.2, -1.8, -0.3, 1.2, 2.7, 4.05];
/** Each plate's place on the hull and which way it faces out: fore and aft on the back, one on each flank. */
const PLATES = [
  { at: [0, 0, -1.2], n: [0, 1, -0.18] },
  { at: [0, 0, 2.55], n: [0, 1, 0.05] },
  { at: [1, 0, 0.6], n: [0.86, 0.5, 0] },
  { at: [-1, 0, 0.6], n: [-0.86, 0.5, 0] },
].map(({ at: [x, , z], n }) => {
  const [w, h] = shellAt(z), l = Math.hypot(...n), U = n.map((v) => v / l);
  return { at: x ? [x * w * 0.9, SKIRT + h * 0.52, z] : [0, SKIRT + h * 1.08 + 0.02, z], n: U };
});
const DOOR = { x: 1.55, y: -1.95 };
const GUN = [0, -0.05, -5.0];

/** A grown beam through `pts`, `w` across along z and `d` thick in the section's plane (each [w, d] at its ends). */
function beam(k, pts, z, [w0, d0], [w1, d1], paint = 'metal', bow = 0) {
  const n = pts.length - 1;
  const ring = pts.map(([x, y], i) => {
    const zz = z + bow * Math.sin((Math.PI * i) / n);
    const [px, py] = pts[Math.max(0, i - 1)], [qx, qy] = pts[Math.min(n, i + 1)], l = Math.hypot(qx - px, qy - py) || 1;
    const nx = (qy - py) / l, ny = -(qx - px) / l, w = lerp(w0, w1, i / n) / 2, d = lerp(d0, d1, i / n) / 2;
    return [[x + nx * d, y + ny * d, zz - w * 0.6], [x + nx * d * 0.35, y + ny * d * 0.35, zz - w], [x - nx * d, y - ny * d, zz - w * 0.5], [x - nx * d, y - ny * d, zz + w * 0.5], [x + nx * d * 0.35, y + ny * d * 0.35, zz + w], [x + nx * d, y + ny * d, zz + w * 0.6]];
  });
  const list = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) list.push([ring[i][j], ring[i + 1][j], ring[i + 1][(j + 1) % 6], ring[i][(j + 1) % 6]]);
  // Wound to face out, whichever way the points run.
  const [a, b, c] = list[0], mid = ring[0].reduce((s, p) => s.map((v, i) => v + p[i] / 6), [0, 0, 0]);
  const e = b.map((v, i) => v - a[i]), g = c.map((v, i) => v - a[i]), m = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
  const flip = m.reduce((s, v, i) => s + v * (a[i] - mid[i]), 0) < 0;
  quads(k, flip ? list.map((q) => [...q].reverse()) : list, paint);
}

/** The hull that no fitting moves, a section at a time. */
function* hull(k) {
  // The back: five lapped lames of armour, each one's after edge standing over the next's front.
  const lames = [[-4.5, -2.35], [-2.65, -0.35], [-0.65, 1.7], [1.4, 3.75], [3.45, 6.1]];
  lames.forEach(([z0, z1], n) => {
    const secs = [z0, lerp(z0, z1, 0.45), z1 - 0.35, z1].map((z, i) => {
      const [w, h] = shellAt(z), g = [0.86, 0.98, 1.12, 1.07][i];
      const outer = arch(w * g, h * g), inner = arch(w * g - 0.26, h * g - 0.26).reverse();
      return [z, [...outer, ...inner]];
    });
    const faces = 2 * ARCH.length - 2;
    const P = loft(k, secs, { paint: (j) => (j < faces ? 'body' : 'dark'), ends: ['patch', 'patch'] });
    for (let j = 0; j < faces; j++) {
      const flank = j === 0 || j === faces - 1;
      panel(k, P, j, [z0 + 0.16, z1 - 0.55], [0.07, 0.93], { rise: flank ? 0.05 : 0.08, paint: flank && n % 2 ? 'patch' : 'body' });
      // Its after lip, a thickened edge grown in ivory.
      panel(k, P, j, [z1 - 0.26, z1 - 0.02], [0.0, 1.0], { rise: 0.1, paint: flank ? 'accent' : 'metal' });
    }
    // Growth lines across each lame, and small pores down its flank.
    for (let i = 0; i < 3; i++) for (const j of [1, 2, faces - 3, faces - 2]) { const z = lerp(z0 + 0.5, z1 - 0.8, i / 3); panel(k, P, j, [z, z + 0.07], [0.1, 0.9], { rise: 0.11, paint: 'body' }); }
    k.detail(() => { for (let i = 0; i < 6; i++) for (const [j, u] of [[0, 0.1 + 0.2 * hash(i, n)], [faces - 1, 0.9 - 0.2 * hash(i, n)]]) k.box([0.14, 0.09, 0.13], P.at(j, u, lerp(z0 + 0.3, z1 - 0.6, (i + 0.5) / 6), 0.06), { paint: 'dark', both: false, cut: 0.02 }); });
  });
  yield;
  // Two outrigger prows held off the after flanks, kin to the Hive-ark's three.
  for (const s of [1, -1]) {
    const sec = (z, x, y, w, t) => [z, [[x - w, y], [x - w * 0.4, y + t], [x + w * 0.5, y + t * 0.75], [x + w, y - t * 0.1], [x, y - t]].map(([a, b]) => [s * a, b])];
    const P = loft(k, [sec(0.8, 2.7, 0.75, 0.2, 0.22), sec(2.4, 3.1, 0.6, 0.42, 0.52), sec(5.4, 3.0, 0.6, 0.46, 0.55), sec(7.6, 2.75, 0.75, 0.3, 0.34)], { paint: (j) => (j === 3 || j === 4 ? 'patch' : 'body') });
    for (const j of [0, 1, 2]) plating(k, P, j, [1.6, 7.2], { across: 1, salt: j + (s > 0 ? 31 : 37), long: 1.7, edge: 0.08 });
    k.box([0.34, 0.26, 0.14], [s * 2.75, 0.8, 7.62], { paint: 'soot', both: false, cut: 0 });
    for (const [z, x] of [[2.8, 2.1], [4.9, 1.75]]) {
      beam(k, [[s * (x - 0.5), 1.2], [s * (x + 0.35), 1.1], [s * 2.9, 0.7]], z, [0.55, 0.3], [0.34, 0.2], 'accent');
    }
  }
  // Its spine: low armoured houses between the back glands.
  k.hull([[-0.1, 0.3, 0.2, 0.3, 0, 2.7], [0.3, 0.55, 0.4, 0.3, 0, 2.85], [1.1, 0.55, 0.4, 0.3, 0, 2.95], [1.35, 0.3, 0.2, 0.3, 0, 2.85]], { section: 'belt', paint: 'patch' });
  k.hull([[3.9, 0.3, 0.2, 0.3, 0, 3.05], [4.3, 0.6, 0.55, 0.4, 0, 3.0], [5.2, 0.55, 0.5, 0.4, 0, 2.85], [5.9, 0.2, 0.15, 0.3, 0, 2.2]], { section: 'belt', paint: 'body' });
  for (const s of [1, -1]) for (let z = 4.4; z < 5.2; z += 0.28) k.box([0.05, 0.08, 0.13], [s * 0.6, 3.15, z], { paint: 'lamp', both: false, cut: 0 });
  // The inner wall behind the bays, dark, and the walls between them.
  const core = [[-3.6, 0.55, 0.6], [-1.6, 0.8, 1.25], [1.4, 0.9, 1.6], [3.6, 0.8, 1.3], [5.2, 0.7, 0.8]];
  loft(k, core.map(([z, w, b]) => [z, [[-w * 1.3, 0.35], [-w, -b * 0.8], [-w * 0.4, -b], [w * 0.4, -b], [w, -b * 0.8], [w * 1.3, 0.35]]]), { paint: () => 'dark', ends: ['dark', 'dark'] });
  for (const z of RIBS) {
    const [w] = shellAt(z), d = z < -3 || z > 4 ? 1.55 : 1.95;
    for (const s of [1, -1]) {
      // A great rib from under the armour's skirt out round the bay and in to the keel.
      beam(k, [[s * w * 0.92, 0.3], [s * w * 1.1, -0.3], [s * w * 1.08, -0.95], [s * w * 0.84, -d * 0.84], [s * 0.55, -d]], z, [0.5, 0.46], [0.3, 0.26], 'metal', 0.42);
      beam(k, [[s * w * 1.02, 0.08], [s * w * 1.09, -0.35], [s * w * 1.05, -0.8]], z + 0.14, [0.24, 0.24], [0.14, 0.12], 'accent', 0.2);
      // The wall it stands on.
      quads(k, [[[s * 0.6, 0.3, z], [s * w * 0.62, 0.3, z], [s * w * 0.55, -d * 0.7, z], [s * 0.45, -d * 0.9, z]]], 'patch');
    }
  }
  // The galleries: two girders down each flank across the ribs, the bays' decks.
  for (const s of [1, -1]) for (const [y, x, t] of [[-0.22, 1.08, 0.16], [-1.22, 1.01, 0.13]]) {
    const run = [-3.2, -1.8, -0.3, 1.2, 2.7, 4.05].map((z) => [z, x * shellAt(z)[0] + 0.02]);
    for (let i = 0; i < run.length - 1; i++) k.rod([s * run[i][1], y, run[i][0]], [s * run[i + 1][1], y, run[i + 1][0]], t / 2 + 0.03, { seg: 4, paint: 'patch' });
  }
  // The keel the doors hang from, and a sill over the bays.
  for (const s of [1, -1]) {
    k.hull([[-3.5, 0.1, 0.1, 0.1, s * 1.15, -1.55], [-1.6, 0.2, 0.2, 0.2, s * 1.6, DOOR.y], [2.6, 0.2, 0.2, 0.2, s * 1.65, DOOR.y], [4.6, 0.1, 0.1, 0.1, s * 0.95, -1.4]], { section: 'facet', paint: 'patch' });
  }
  yield;
  // The bow: two long prongs, armour over dark under, the acid gun sunk in the fork between them.
  for (const s of [1, -1]) {
    const sec = (z, x, w, t, b) => [z, [[x - w, 0.02], [x - w * 0.55, t], [x + w * 0.45, t * 0.8], [x + w, 0], [x + w * 0.5, -b], [x - w * 0.6, -b * 0.8]].map(([a, c]) => [s * a, c])];
    const P = loft(k, [sec(-8.5, 0.66, 0.2, 0.24, 0.2), sec(-7.2, 0.78, 0.3, 0.4, 0.32), sec(-5.2, 0.95, 0.46, 0.66, 0.62), sec(-3.6, 1.0, 0.62, 0.92, 1.0)], { paint: (j) => (j > 2 ? 'patch' : 'body') });
    for (const j of [0, 1, 2]) plating(k, P, j, [-8.2, -3.7], { across: 1, salt: j + (s > 0 ? 11 : 17), long: 1.5, edge: 0.08 });
    for (const j of [3, 4]) panel(k, P, j, [-6.4, -3.8], [0.1, 0.9], { rise: 0.06, paint: 'dark' });
  }
  // The gun: a ribbed throat in the fork's root.
  k.drum([0, GUN[1]], [[-4.2, 0.62, 0.62, 'accent'], [-4.75, 0.52, 0.52, 'metal'], [-4.85, 0.4, 0.4, 'patch'], [-5.35, 0.34, 0.34, 'metal'], [-5.45, 0.24, 0.24, 'dark'], [-5.0, 0.2, 0.2, 'soot'], [-5.0, 0.01, 0.01, 'soot']], { seg: 10, both: false });
  // A bulkhead closes the bays' fore and aft ends.
  loft(k, [[-3.9, [[-1.5, 0.2], [-0.9, -1.0], [0, -1.35], [0.9, -1.0], [1.5, 0.2]]], [-3.2, [[-1.7, 0.2], [-1.2, -1.2], [0, -1.7], [1.2, -1.2], [1.7, 0.2]]]], { paint: () => 'patch', ends: ['dark', 'dark'] });
  loft(k, [[4.1, [[-1.7, 0.2], [-1.2, -1.15], [0, -1.6], [1.2, -1.15], [1.7, 0.2]]], [5.6, [[-1.2, 0.2], [-0.8, -0.7], [0, -0.95], [0.8, -0.7], [1.2, 0.2]]]], { paint: () => 'patch', ends: ['dark', 'dark'] });
  yield;
  // The glands' coamings: a low plum ring each sits in, sunk under its plate.
  for (const { at, n } of PLATES) stood(k, at, n, AHEAD, 1, () => {
    k.drum([0, 0], [[-0.5, 0.98, 1.4, 'patch'], [0.14, 0.86, 1.26, 'accent'], [0.18, 0.66, 1.0, 'dark'], [-0.02, 0.6, 0.92, 'soot'], [-0.02, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 6, both: false });
  });
  // Living engines: three ribbed horns, each mouth ringed with grown blades.
  for (const [x, y, r] of [[0, 0.9, 0.72], [0.95, -0.35, 0.6], [-0.95, -0.35, 0.6]]) {
    k.drum([x, y], [[4.7, r * 0.8, r * 0.8, 'patch'], [5.6, r * 1.18, r * 1.18, 'accent'], [5.75, r * 1.0, r * 1.0, 'patch'], [6.25, r * 1.14, r * 1.14, 'accent'], [6.4, r * 0.96, r * 0.96, 'dark']], { seg: 9, both: false });
    k.bell([x, y, 6.85], r * 0.86, r * 0.86, { seg: 12, both: false, still: true, long: 0.7, petals: 'patch', collar: 'dark' });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3, p = (rr, z) => [x + Math.cos(a) * rr, y + Math.sin(a) * rr, z];
      k.rod(p(r * 1.08, 5.7), p(r * 1.2, 6.55), 0.13, { r1: 0.09, seg: 5, paint: 'metal' });
    }
  }
}

/** One belly door (the right's: `s` -1 for the left's), hung at DOOR's edge, carrying its half of the keel. */
function door(k, s) {
  const sec = (z, x, y, keel) => [z, [[0.02, y - keel], [x * 0.55, y - 0.22], [x, y + 0.02], [x * 1.04, y + 0.52], [x * 0.55, y - 0.04], [0.02, y - keel + 0.2]].map(([a, b]) => [s * a, b])];
  const D = loft(k, [sec(-3.4, 1.1, -1.55, 0.2), sec(-1.6, 1.5, DOOR.y, 0.65), sec(1.2, 1.55, DOOR.y, 1.3), sec(2.8, 1.55, DOOR.y, 1.2), sec(4.5, 0.95, -1.45, 0.25)], { paint: (j) => (j === 2 || j === 3 ? 'dark' : 'body') });
  for (const j of [0, 1]) for (const [z0, z1] of [[-3.3, -1.7], [-1.45, 1.1], [1.35, 2.7], [2.95, 4.4]]) panel(k, D, j, [z0, z1], [0.08, 0.92], { rise: 0.07, paint: j ? 'body' : 'patch' });
  for (const z of [-3.2, -1.8, -0.3, 1.2, 2.7, 4.05]) for (const j of [0, 1]) panel(k, D, j, [z - 0.13, z + 0.13], [0, 1], { rise: 0.15, paint: 'metal' });
}

/** One plate, drawn upright at the origin: a long scute, pointed toward the bow and lapped like the back's lames. */
function plate(k) {
  const leaf = (y, t, secs) => loft(k, secs.map(([z, w, up]) => [z, [[-w, y], [w, y], [w * 0.7, y + t * up], [0, y + t * up * 1.5], [-w * 0.7, y + t * up]]]), { paint: (j) => (j === 0 ? 'dark' : j === 2 || j === 3 ? 'body' : 'patch'), ends: ['patch', 'patch'] });
  leaf(0.16, 0.24, [[-1.85, 0.08, 0.5], [-0.7, 0.8, 1], [0.6, 1.0, 1], [1.1, 0.9, 1.1]]);
  leaf(0.34, 0.2, [[-0.8, 0.06, 0.5], [0.2, 0.62, 1], [1.2, 0.78, 1.2], [1.65, 0.5, 1.1]]);
  for (const s of [1, -1]) for (const z of [-0.2, 0.25, 0.7]) k.box([0.1, 0.07, 0.24], [s * 0.82, 0.29, z], { paint: 'dark', both: false, cut: 0 });
}


// ---------- what its fittings draw ----------

const AHEAD = [0, 0, -1];

/** A pointed lump at `at`, `rx` across, `ry` tall and `rz` long, in `paint`. */
function pod(k, [x, y, z], [rx, ry, rz], paint) {
  const ring = (t) => { const r = Math.sqrt(1 - t * t) + 0.04; return Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU; return [Math.cos(a) * rx * r, Math.sin(a) * rz * r]; }); };
  k.turned(([a, b, c]) => [x + a, y + b, z + c], () => upright(k, () => loft(k, [-1, -0.72, -0.25, 0.3, 0.75, 1].map((t) => [t * ry, ring(t)]), { paint: () => paint, ends: [paint, paint] })));
}

/** The brood in the bays: a great egg in each, smaller ones crowded round it. */
function eggs(k) {
  for (const [z, size] of BAYS) for (const s of [1, -1]) {
    for (const [x, y, dz, r, sx, sy, sz] of [[1.16, -0.7, -0.22, 0.6, 0.8, 1.45, 0.6], [1.34, -0.95, 0.34, 0.44, 0.7, 1.6, 0.58], [1.06, -1.35, 0.1, 0.3, 0.8, 1.5, 0.8]]) {
      const [rx, ry, rz] = [sx, sy, sz].map((v) => r * size * v);
      pod(k, [s * x, y, z + dz], [rx, ry, rz], 'flesh');
      for (const [up, round] of [[0.34, 0.95], [-0.3, 0.97]]) pod(k, [s * x, y + up * ry, z + dz], [round * rx * 1.06, ry * 0.07, round * rz * 1.06], 'vein'); // the light in it shows through its seams
    }
  }
}

const SAC_OUT = 0.95; // a sac swells this far out of the wall it lies in
/** The acid sacs behind the eggs: out of sight until they fill, then out to the ribs, green. */
function sacs(k, rig) {
  BAYS.forEach(([z, size], i) => {
    for (const s of [1, -1]) rig.act('bays', { how: 'slide', way: [s * SAC_OUT, 0, 0], delay: 0.08 * i }, () => {
      pod(k, [s * 0.34, -0.88, z], [0.5 * size, 0.8 * size, 0.66 * size], 'lamp');
      for (const dz of [-0.28, 0.06, 0.34]) k.rod([s * (0.34 + 0.46 * size), -0.45 * size - 0.7, z + dz * size], [s * (0.34 + 0.44 * size), -1.3 * size - 0.2, z - dz * 0.4 * size], 0.035, { seg: 4, paint: 'patch' });
    });
  });
}

/** A gland in its coaming: a ridged organ, its green nodes beating while it lives. */
function organ(k) {
  pod(k, [0, -0.08, 0], [0.56, 0.3, 0.86], 'flesh');
  for (const z of [-0.42, 0, 0.42]) k.box([0.96, 0.07, 0.08], [0, 0.13, z], { paint: 'patch', both: false, cut: 0.02 });
}
/** What is left of it. */
function burst(k) {
  k.drum([0, 0], [[0.02, 0.6, 0.9, 'soot'], [0.05, 0.3, 0.45, 'soot'], [0.05, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 6, both: false });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.rod([Math.cos(a) * 0.45, 0, Math.sin(a) * 0.65], [Math.cos(a) * (0.55 + 0.2 * hash(i, 5)), 0.2 + 0.25 * hash(i, 9), Math.sin(a) * 0.75], 0.09, { r1: 0.02, seg: 4, paint: 'flesh' }); }
}

/** The acid's way to the gun: the veins along the fork and the throat's light. */
function maw(k) {
  for (const s of [1, -1]) quads(k, [[[s * 0.33, 0.05, -5.8], [s * 0.4, 0.05, -5.8], [s * 0.4, -0.08, -5.8], [s * 0.33, -0.08, -5.8]], [[s * 0.33, 0.05, -5.8], [s * 0.33, 0.05, -4.3], [s * 0.4, 0.05, -4.3], [s * 0.4, 0.05, -5.8]]], 'lamp');
  for (const s of [1, -1]) for (let z = -7.8; z < -5.9; z += 0.45) k.box([0.06, 0.08, 0.22], [s * (0.55 + (z + 7.8) * 0.02), 0.02, z], { paint: 'lamp', both: false, cut: 0 });
  // Studs along the prongs' backs, and a collar round the throat's mouth.
  for (const s of [1, -1]) for (let z = -7.6; z < -4.2; z += 0.5) k.box([0.12, 0.08, 0.26], [s * (0.78 + 0.085 * (z + 7.2)), 0.4 + 0.13 * (z + 7.2) + 0.02, z], { paint: 'lamp', both: false, cut: 0 });
  k.drum([0, GUN[1]], [[-5.4, 0.36, 0.36, 'dark'], [-5.5, 0.34, 0.34, 'lamp'], [-5.5, 0.26, 0.26, 'lamp'], [-5.4, 0.24, 0.24, 'dark']], { seg: 10, both: false });
  k.drum([0, GUN[1]], [[-5.02, 0.2, 0.2, 'lamp'], [-5.06, 0.12, 0.12, 'lamp'], [-5.08, 0.001, 0.001, 'lamp']], { seg: 10, both: false });
}

const CUT_AT = [-3.3, 3.5]; // where it breaks, along it
/** The dark inside of a break. */
function torn(k, z) {
  const [w, h] = shellAt(z), outline = [[0.9, 0], [0.55, 0.75], [0, 0.95], [-0.6, 0.68], [-0.92, 0], [-0.6, -0.6], [0.05, -0.75], [0.55, -0.55]].map(([x, y], i) => [x * w * (0.85 + 0.2 * hash(i, z)), y * h * (0.85 + 0.2 * hash(z, i))]);
  loft(k, [[z - 0.03, outline], [z + 0.03, outline]], { paint: () => 'soot', ends: ['soot', 'soot'] });
}

function* draw(k, rig) {
  yield* hull(k);
  yield;
  eggs(k);
  sacs(k, rig);
  yield;
  for (const s of [1, -1]) rig.act('doors', { how: 'turn', hinge: [s * DOOR.x, DOOR.y, 0], axis: [0, 0, 1], turn: s * 1.1 }, () => door(k, s));
  yield;
  PLATES.forEach(({ at, n }, i) => {
    const sit = (what) => () => stood(k, at, n, AHEAD, 1, () => what(k));
    rig.act(`plate-${i + 1}`, {}, sit(plate));
    rig.act(`gland-${i + 1}`, {}, () => {
      sit(organ)();
      stood(k, at, n, AHEAD, 1, () => { for (const [x, z, r] of [[0, 0, 0.24], [0.26, -0.4, 0.14], [-0.22, 0.42, 0.16], [-0.28, -0.22, 0.1], [0.24, 0.3, 0.11]]) pod(k, [x, 0.18, z], [r, r * 0.6, r], 'lamp'); });
    });
    rig.act(`gland-${i + 1}`, { when: 'gone' }, sit(burst));
  });
  rig.act('maw', { when: 'always' }, () => maw(k));
  CUT_AT.forEach((z, i) => rig.act(`break-${i + 1}`, { when: 'gone' }, () => torn(k, z)));
}

// ---------- as the sim has it, in the world's units ----------

const world = (p) => p.map((v) => v * UNIT);
const along = (at, n, d) => at.map((v, i) => v + n[i] * d);
/** What burns where a fitting was (`at` in the kit's units), `r` the reach of the wound in the plate, its flames `long` and its smoke `smoke`. */
const burns = (at, out, r, long, smoke = 0) => ({ at: world(at), out, r, long, smoke });

/** A part sits SEAT of its radius out of its mount (sim/boss.js): this far in from its plate's place, a gland's own sits in its coaming. */
const MOUNT_IN = 0.1 - (0.75 * GLAND_R) / UNIT;

const FITTINGS = [
  ...PLATES.map(({ at, n }, i) => ({ name: `plate-${i + 1}`, kind: 'plate', at: world(along(at, n, MOUNT_IN)), normal: n, size: world([2, 3.5]), wound: burns(along(at, [0, 0, -1], 1.2), n, 3.5, 12) })),
  ...PLATES.map(({ at, n }, i) => ({ name: `gland-${i + 1}`, kind: 'gland', at: world(along(at, n, MOUNT_IN)), normal: n, size: world([1.3, 2]), wound: burns(along(at, [0, 0, 1], 0.6), n, 3, 16, 90) })),
  { name: 'bays', kind: 'bays', at: world([0, -0.9, 0.45]), normal: [0, -1, 0], size: world([3, 7]), wound: null },
  { name: 'doors', kind: 'doors', at: world([0, DOOR.y, 0.45]), normal: [0, -1, 0], size: world([3, 8]), wound: null },
  { name: 'maw', kind: 'maw', at: world(GUN), normal: [0, 0, -1], size: world([0.7, 0.7]), wound: null },
  ...CUT_AT.map((z, i) => ({ name: `break-${i + 1}`, kind: 'break', at: world([0, 0, z]), normal: [0, 1, 0], size: world([4, 4]), wound: burns([0, 1.2, z], [0, 1, 0], 16, 24, 180) })),
];
/** Where its hull itself opens as it is worn down, on its right and on its left. */
const SCARS = Object.entries({ flank: [[2.1, 0.9, 2.6], [0.9, 0.4, 0], 8, 12], bow: [[0.95, 0.5, -4.5], [0.6, 0.8, 0], 6, 10], stern: [[1.4, 2.0, 4.8], [0.5, 0.85, 0], 9, 18, 150] })
  .flatMap(([name, [[x, y, z], [a, b, c], r, long, smoke]]) => [1, -1].map((s) => ({ name: s > 0 ? name : `${name}-left`, wound: burns([s * x, y, z], [s * a, b, c], r, long, smoke) })));

// Its hull: boxes, [x, y, z] and half as wide, tall and long: the armour, the bays, the bow's two prongs, the outriggers, the engines.
const BODY = [
  [0, 0.8, -1.6, 2.0, 1.0, 1.2], [0, 1.9, -1.6, 1.3, 0.5, 1.2], // the armour: fore…
  [0, 0.3, 1.2, 2.45, 0.6, 1.6], [0, 1.5, 1.2, 1.85, 0.7, 1.6], [0, 2.3, 1.2, 1.2, 0.55, 1.6], // …amidships, narrow where the flank glands sit…
  [0, 0.8, 4.2, 2.1, 1.2, 1.4], [0, 2.4, 4.2, 1.3, 0.7, 1.4], // …and aft
  [0, -0.95, 0.4, 2.2, 0.85, 3.4], [0, -2.3, 0.1, 1.1, 0.6, 2.8], // the bays and the doors under them
  [0, 0, -3.9, 1.6, 0.95, 1.1], [0.9, 0, -6.4, 0.45, 0.55, 2.0], [-0.9, 0, -6.4, 0.45, 0.55, 2.0], // the bow and its prongs
  [3.0, 0.65, 4.2, 0.55, 0.55, 3.4], [-3.0, 0.65, 4.2, 0.55, 0.55, 3.4], // the outriggers
  [0, 0.1, 6.2, 1.6, 1.25, 1.0], // the engines
].map(world);
/** The three it breaks into, bow first (sim/breakup.js): each its middle, and the spheres that stand for it. */
const BREAKS = [
  { center: [0, 0, -5.4], spheres: [[0, 0, -4.4, 1.6], [0, 0, -6.6, 1]] },
  { center: [0, 0, 0.1], spheres: [[0, 0.5, -1.4, 2.2], [0, 0.5, 1.6, 2.3]] },
  { center: [0, 0.3, 5], spheres: [[0, 0.8, 4.6, 2]] },
].map(({ center, spheres }) => ({ center: world(center), spheres: spheres.map(world) }));
/** Its end: blasts run down it from the bow, then a greater one at each break. */
const FALLS_AS = { runs: [[0.2, [0, 0, -6], 8], [0.8, [1.6, -0.8, -1.5], 9], [1.4, [-1.6, -0.6, 1.5], 10], [2.0, [0, 2, 3.5], 11]].map(([when, at, size]) => [when, world(at), size]), at: CUT_AT.map((z) => world([0, 0, z])), large: 18 };

/** What it is planned from, for shipplan.js to finish: its mounts one to each plate, then one to each gland under it. */
export function ovarchPlan() {
  const mount = (kind, radius) => (f) => ({ kind, variant: 'warship', pos: [...f.at], normal: [...f.normal], size: radius / REACH });
  const plates = FITTINGS.filter((f) => f.kind === 'plate').map(mount('plate', PLATE_R));
  return {
    design: 'ovarch', reach: REACH, warship: 1,
    mounts: [...plates, ...FITTINGS.filter((f) => f.kind === 'gland').map(mount('gland', GLAND_R)).map((m, k) => ({ ...m, under: k }))],
    boxes: BODY, breaks: BREAKS, falls: FALLS_AS, sac: world([0, -0.9, 0.45]),
    parts: BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z])),
    guns: [world(GUN)], engines: [],
  };
}

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
/** Its design: `length` along it; `fittings` what works or can be shot off it; `scars` where its hull itself opens; `cuts` where it breaks; `look` its paints and light. */
export const OVARCH = freeze({
  id: 'ovarch', name: 'Ovarch', unit: UNIT, length: 15.6 * UNIT, fittings: FITTINGS, scars: SCARS, cuts: CUT_AT.map((z) => z * UNIT), draw,
  look: { // grown bone plate over plum flesh, amber eggs, acid green where the acid is
    paints: { body: 0x847d74, patch: 0x50394a, dark: 0x291b28, metal: 0x8b816f, accent: 0x6d3b5c, flesh: 0xa4584a, soot: 0x0b0c0f, glass: 0x0a1118, vein: 0xd9786a, lamp: 0xb6f258, fire: 0x86e04a },
    fill: 0.6, window: 0.8, lamp: 0.95, lines: 0.3, edges: 0.15, // grown plate shows little of a navy's panel lines, or its worn edges
    flame: { color: 0x8fe060, long: 26, radius: 120, burn: 0.4 },
  },
});
