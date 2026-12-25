// The Grafter, the Bloom's side ship (docs/superpowers/specs/2026-12-23-bloom-ship-design.md, §7), drawn into the ship
// kit, and the guns it steals. An old hull of bare plates, half swallowed: flesh over its right side and shoulders, a
// knot on each shoulder and by the spine for the stolen guns, and at the bow lids of flesh round its own gun. Its own
// motion: the lids peel back while its tendril is out (`act`); its growth splits and its veins dim as it is hurt (`hurt`).
import { COWL, PRIMARIES, SECONDARIES, WELL, bare } from './arsenal.js';

/** Where the knots stand on a ship of the middle size: left shoulder, right shoulder, by the spine (else the sim's own pivots, a fourth on the tail among them with that perk). */
const KNOTS = [[-1.1, 0.56, -0.2], [1.1, 0.56, -0.2], [-0.52, 0.84, 0.85]];
/** Where the tendril leaves the bow, in the kit's units. */
export const MOUTH = Object.freeze([0, 0.12, -2.35]);

/** A smooth lump of flesh at `at`, its half sizes `r`; `small`: one with fewer rings. */
const lump = (k, [x, y, z], [rx, ry, rz], { paint = 'flesh', both = false, small = false } = {}) => k.hull((small ? [-1, -0.7, 0.7, 1] : [-1, -0.8, -0.35, 0.35, 0.8, 1]).map((t) => { const w = Math.max(0.04, Math.sqrt(1 - t * t)); return [z + t * rz, w * rx, w * ry, w * ry, x, y]; }), { section: 'round', smooth: true, steps: 2, paint, both });
/** A root through `points`, thinning from `r0` to `r1`. */
function root(k, points, r0, r1, paint = 'flesh') {
  const n = points.length - 1, r = (i) => r0 + ((r1 - r0) * i) / n;
  for (let i = 0; i < n; i++) k.rod(points[i], points[i + 1], r(i), { r1: r(i + 1), paint, seg: 5 });
}
/** A vein through `points`, seen near only. */
const vein = (k, points, r = 0.035) => k.detail(() => root(k, points, r, r * 0.5, 'vein'));

/** What holds one of its own weapons: a collar of flesh in place of a seat of plate. */
function gunCollar(k, id, side) {
  const { z0, z1, w, top } = COWL[id], o = w + 0.14;
  k.hull([[z0 - 0.06, w * 0.95, top + 0.02, 0.3], [z0 + 0.12, o + 0.06, top + 0.14, 0.44], [(z0 + z1) / 2, o, top + 0.08, 0.46], [z1 + 0.5, o * 0.7, 0.12, 0.4]], { section: 'round', smooth: true, steps: 2, paint: 'flesh', ends: ['soot', 'flesh'], both: false });
  PRIMARIES[id](k, side);
}
/** A well in the flesh for a secondary, two lips of it standing either side; an empty one is shut under a lid. */
function rackCollar(k, id, rack) {
  const { a, b, w, wall } = WELL[id], long = (b - a) / 2 + 0.32, mid = (a + b) / 2;
  if (id === 'bare') {
    lump(k, [0, 0.02, 0], [0.5, 0.2, 0.72]);
    for (const s of [-1, 1]) k.rod([0.02 * s, 0.215, -0.5], [0.02 * s, 0.215, 0.5], 0.03, { paint: s < 0 ? 'soot' : 'vein' });
    return;
  }
  for (const s of [-1, 1]) {
    lump(k, [s * (w + 0.07), wall * 0.25, mid], [0.17, wall * 0.75, long], { small: true });
    vein(k, [[s * (w + 0.13), wall * 0.9, a], [s * (w + 0.17), wall * 0.96, mid], [s * (w + 0.12), wall * 0.88, b]]);
  }
  k.box([w * 2, 0.12, b - a + 0.3], [0, 0.0, mid], { paint: 'soot', both: false });
  k.place([0, -0.1, 0], 1, () => (SECONDARIES[id] ?? bare)(k, rack));
}

export function grafter(k, { mounts = null } = {}) {
  // The old hull: a blunt freighter of bare plates, its paint gone, the side's green left on a few.
  const body = k.hull([[-2.3, 0.4, 0.2, 0.3, 0, -0.08], [-1.7, 0.58, 0.32, 0.42, 0, -0.04], [-0.5, 0.74, 0.44, 0.48, 0, 0], [0.9, 0.76, 0.44, 0.46, 0, 0], [2.35, 0.62, 0.36, 0.08, 0, 0.02]],
    { section: 'block', paint: (z, s) => (s > 4 || s < -4 ? 'dark' : 'metal'), ends: ['soot', 'dark'] });
  for (const [z0, z1, paint] of [[-1.6, -0.95, 'body'], [-0.85, 0.05, 'accent'], [0.95, 1.75, 'body']]) k.plate(body, [z0, z1], [-3, -1.2], { rise: 0.05, lift: 0.09, paint });
  k.plate(body, [-1.5, -0.7], [-1.0, 0.1], { rise: 0.03, paint: 'body' });
  k.detail(() => { for (let i = 0; i < 4; i++) k.plate(body, [1.05 + i * 0.16, 1.14 + i * 0.16], [-0.95, -0.1], { rise: 0.02, lift: 0.05, paint: 'dark' }); });
  // Its canopy, pushed to the left by what grew beside it.
  k.hull([[-1.75, 0.08, 0.04, 0.1, -0.2, 0.28], [-1.35, 0.24, 0.24, 0.1, -0.2, 0.3], [-0.85, 0.22, 0.24, 0.1, -0.2, 0.36], [-0.4, 0.1, 0.06, 0.1, -0.2, 0.42]], { section: 'round', smooth: true, steps: 2, paint: 'glass', both: false });
  // A stub of the wing it had, on the left; on the right a fin of flesh grown in its place.
  k.wing([[0.6, -0.3, 0.3, 2.15, 0.26], [1.75, -0.36, 1.0, 2.15, 0.12]].map(([x, y, a, b, t]) => [-x, y, a, b, t]).reverse(), { paint: (i, c) => (c > 0.7 ? 'accent' : 'metal'), both: false });
  k.wing([[0.6, -0.28, 0.2, 2.1, 0.28], [1.45, -0.34, 0.8, 2.15, 0.18], [1.9, -0.48, 1.5, 2.3, 0.05]], { paint: 'flesh', both: false });
  vein(k, [[1.5, -0.22, 1.1], [1.72, -0.29, 1.5], [1.82, -0.43, 2.05]]);

  // The growth: over the right flank from the bow back, and a bridge of it across to the left shoulder.
  lump(k, [0.52, 0.12, -0.75], [0.46, 0.44, 1.15]);
  lump(k, [0.46, 0.14, 1.2], [0.46, 0.42, 1.05]);
  vein(k, [[0.42, 0.5, -1.5], [0.62, 0.56, -0.9], [0.5, 0.58, -0.4], [0.72, 0.5, 0.05]], 0.04);
  vein(k, [[0.9, 0.3, -1.1], [0.98, 0.26, -0.6], [0.93, 0.34, -0.2]]);
  vein(k, [[0.55, 0.58, 0.9], [0.78, 0.5, 1.4], [0.6, 0.5, 1.95]], 0.04);
  for (const [z, r] of [[-0.35, 0.13], [0.62, 0.15], [1.7, 0.1]]) root(k, [[0.5, 0.42, z], [0.05, 0.52, z + 0.08], [-0.45, 0.48, z + 0.02], [-0.78, 0.2, z + 0.12], [-0.8, -0.2, z + 0.22]], r, r * 0.35);

  const knots = mounts ?? KNOTS;
  knots.forEach(([x, y, z], i) => {
    const s = Math.sign(x), shoulder = i < 2;
    if (shoulder) {
      lump(k, [x * 0.86, y - 0.42, z], [0.46, 0.36, 0.85]);
      for (const dz of [-0.5, 0.5]) root(k, [[x, y - 0.3, z + dz * 0.5], [x + s * 0.12, y - 0.55, z + dz], [x * 0.75, y - 0.95, z + dz * 1.3]], 0.12, 0.03);
      vein(k, [[x * 0.62, y - 0.12, z - 0.7], [x * 0.92, y - 0.06, z - 0.4], [x * 1.16, y - 0.22, z], [x * 0.95, y - 0.1, z + 0.55]]);
    } else if (i === 2) lump(k, [x, y - 0.3, z], [0.4, 0.28, 0.6]);
    else { // the tail's: it arches up off the stern to hold it, in the fin's place
      root(k, [[0.02, 0.1, z + 0.1], [0, 0.4, z + 0.42], [0.02, 0.8, z + 0.46], [x - 0.24, y - 0.18, z + 0.26], [x, y - 0.14, z]], 0.19, 0.14);
      vein(k, [[0.02, 0.36, z + 0.61], [0.05, 0.8, z + 0.63], [x - 0.2, y - 0.1, z + 0.42], [x + 0.04, y - 0.05, z + 0.26]], 0.045);
    }
    // The knot: a cup of flesh with a lit rim, that a gun's root fills.
    const lean = shoulder ? s * 1.29 : 0, c = Math.cos(lean), n = Math.sin(lean), at = (a, h) => [x + a[0] * c + h * n, y - a[0] * n + h * c, z + a[1]];
    lump(k, at([0, 0], -0.2), [0.31, 0.2, 0.33]);
    k.detail(() => { const ring = Array.from({ length: 9 }, (_, j) => at([0.2 * Math.sin((j * Math.PI) / 4), 0.2 * Math.cos((j * Math.PI) / 4)], -0.06)); for (let j = 0; j < 8; j++) k.rod(ring[j], ring[j + 1], 0.03, { paint: 'vein', seg: 5 }); });
  });

  // Two swellings on the back that split open as the ship is hurt, soot under them.
  k.box([0.34, 0.1, 0.8], [0.32, 0.47, 0.28], { paint: 'soot', both: false });
  for (const s of [-1, 1]) k.move([0.32 + s * 0.24, 0.44, 0.28], (st) => ({ turn: [0, 0, -s * 1.15 * st.hurt] }), () => {
    lump(k, [0.32 + s * 0.1, 0.5, 0.28], [0.17, 0.17, 0.55]);
    vein(k, [[0.32 + s * 0.1, 0.66, -0.1], [0.32 + s * 0.15, 0.67, 0.3], [0.32 + s * 0.08, 0.64, 0.7]]);
  });

  // The bow: four lids round its own gun, that peel back while the tendril is out.
  lump(k, [0, -0.1, -2.0], [0.52, 0.36, 0.5]);
  for (const [ax, ay, r] of [[0.46, 0.14, 1], [-0.46, 0.14, 1], [0.3, -0.34, 0.8], [-0.3, -0.34, 0.8]]) {
    k.move([ax, ay, -2.1], (st) => ({ turn: [Math.sign(ay) * (0.12 + 0.95 * st.act), -Math.sign(ax) * (0.1 + 0.75 * st.act), 0] }), () => {
      k.hull([[-2.95, 0.03, 0.03, 0.03, ax * 0.62, ay * 0.7], [-2.7, 0.13 * r, 0.09, 0.08, ax * 0.95, ay], [-2.35, 0.2 * r, 0.13, 0.12, ax * 1.05, ay * 1.05], [-1.95, 0.16 * r, 0.1, 0.1, ax, ay * 0.9]], { section: 'round', smooth: true, steps: 2, paint: 'flesh', both: false });
      vein(k, [[ax * 0.75, ay * 1.05 + Math.sign(ay) * 0.06, -2.8], [ax * 1.05, ay * 1.05 + Math.sign(ay) * 0.12, -2.4], [ax, ay * 0.95 + Math.sign(ay) * 0.1, -2.0]], 0.028);
    }, { far: true });
  }

  // The stern: the engine it came with on the left, one half swallowed on the right; a fin of flesh that steers.
  k.bell([-0.36, 0.14, 2.95], 0.34, 0.34, { both: false });
  k.bell([0.42, 0.16, 2.8], 0.27, 0.27, { both: false, collar: 'flesh' });
  lump(k, [0.44, 0.17, 2.15], [0.4, 0.34, 0.42]);
  if (knots.length < 4) k.move([0.1, 0.36, 1.9], (st) => ({ turn: [-0.15 * st.pitch, 0.35 * st.yaw, 0] }), () => k.fin([[0, 0], [0.62, 0.62], [0.7, 0.95], [0, 0.62]], 0.1, [0.1, 0.34, 1.75], -0.18, { paint: 'flesh', both: false }));
  // Gills behind the shoulders, that stand out to brake.
  k.move([0.74, 0.02, 1.0], (st) => ({ turn: [0, 0.75 * st.brake + 0.12 * st.boost, 0] }), () => k.box([0.07, 0.42, 0.6], [0.8, -0.1, 1.28], { paint: 'flesh', both: true, tail: [1, 0.6] }));

  return {
    band: { z: 0.4, len: 2.2 },
    bar: (n) => k.box([0.3, 0.03, 0.08], [-0.42, 0.46, -0.3 + n * 0.14], { paint: 'bar', both: false, cut: 0 }),
    flame: 1.25,
    guns: [{ at: [0, 0.16, -3.0], u: 0.82, hold: gunCollar }],
    secondary: [
      { at: [1.16, -0.26, 1.56], u: 0.48, pair: true, hold: rackCollar },
      { at: [0, -0.4, 1.4], u: 0.86, dir: -1, hold: rackCollar },
    ],
    hardpoints: {
      unit: 0.8,
      shield: { tip: [-1.35, -0.02, 1.3], edge: [[-1.0, 0.04, 0.95], [-1.4, -0.02, 1.35]], flank: { at: [0.72, -0.1, -1.35], h: 0.3, d: 0.5, yaw: 0.12 }, collar: { at: [0, 0, -1.25], hw: 0.7, hh: 0.42 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.45, 0.42, 1.74], dir: 1 })),
    },
  };
}

/** The palette's paint a stolen gun keeps of the ship it came from, on a root of the Grafter's flesh. Each is drawn about its knot, its barrel along -Z. */
const kicked = (far) => (s) => ({ turn: [s.pitch, 0, 0], slide: [0, 0, far * s.kick] });
const onRoot = (k, height, far, draw) => k.move([0, 0, 0], (s) => ({ turn: [0, s.yaw, 0] }), () => {
  lump(k, [0, 0.02, 0.02], [0.3, height, 0.32]);
  for (const a of [0.6, 2.7, 4.6]) root(k, [[0.26 * Math.sin(a), 0, 0.26 * Math.cos(a)], [0.24 * Math.sin(a), height + 0.1, 0.24 * Math.cos(a)], [0.1 * Math.sin(a + 0.6), height + 0.26, 0.12 * Math.cos(a + 0.6)]], 0.07, 0.025);
  k.move([0, height + 0.14, 0], kicked(far), () => k.place([0, height + 0.14, 0], 1, draw), { far: true });
  vein(k, [[-0.3, 0.02, 0.1], [-0.22, height, 0.16], [-0.12, height + 0.22, 0.3]], 0.03);
}, { far: true });

/** The four stolen guns, each told by its outline: a twin barrel, a long needle, a fat tube, a four-hole box. */
export const STOLEN_MODELS = {
  repeater: (k) => onRoot(k, 0.16, 0.14, () => {
    k.box([0.44, 0.3, 0.62], [0.02, 0.02, 0.12], { paint: 'body', both: false, nose: [0.85, 0.8] });
    k.box([0.3, 0.08, 0.4], [0.02, 0.19, 0.14], { paint: 'accent', both: false });
    for (const x of [-0.13, 0.15]) {
      k.rod([x, 0.02, -0.15], [x, 0.02, -1.05], 0.062, { paint: 'metal' });
      k.rod([x, 0.02, -0.9], [x, 0.02, -1.14], 0.095, { paint: 'dark' });
    }
  }),
  lance: (k) => onRoot(k, 0.16, 0.22, () => {
    k.hull([[-1.5, 0.02, 0.02, 0.02], [-1.1, 0.07, 0.07, 0.07], [0.0, 0.13, 0.14, 0.12], [0.45, 0.17, 0.2, 0.14], [0.62, 0.1, 0.12, 0.1]], { section: 'facet', paint: (z) => (z < -1.1 ? 'metal' : 'body'), ends: ['lamp', 'dark'], both: false });
    for (const z of [-1.0, -0.65, -0.3]) k.drum([0, 0], [[z, 0.08, 0.08, 'accent'], [z, 0.17, 0.17, 'accent'], [z + 0.09, 0.17, 0.17, 'accent'], [z + 0.09, 0.08, 0.08, 'accent']], { both: false, seg: 10 });
    k.box([0.06, 0.2, 0.4], [0.02, 0.26, 0.2], { paint: 'dark', both: false });
  }),
  cannon: (k) => onRoot(k, 0.2, 0.3, () => {
    k.drum([0, 0.03], [[-0.66, 0.001, 0.001, 'soot'], [-0.8, 0.15, 0.15, 'soot'], [-0.96, 0.19, 0.19, 'dark'], [-0.96, 0.3, 0.3, 'dark'], [-0.72, 0.3, 0.3, 'dark'], [-0.72, 0.235, 0.235, 'body'], [0.1, 0.26, 0.26, 'body'], [0.1, 0.32, 0.32, 'accent'], [0.24, 0.32, 0.32, 'accent'], [0.24, 0.27, 0.27, 'dark'], [0.52, 0.22, 0.22, 'dark'], [0.52, 0.001, 0.001, 'dark']], { both: false, seg: 14 });
    k.box([0.18, 0.12, 0.34], [0.05, 0.33, 0.12], { paint: 'metal', both: false });
  }),
  launcher: (k) => onRoot(k, 0.18, 0.12, () => {
    k.box([0.68, 0.64, 0.86], [0.03, 0.1, 0.0], { paint: 'body', both: false, cut: 0.05 });
    k.box([0.72, 0.12, 0.2], [0.03, 0.12, 0.2], { paint: 'accent', both: false, cut: 0.02 });
    for (const x of [-0.14, 0.2]) for (const y of [-0.05, 0.25]) {
      k.drum([x, y], [[-0.36, 0.001, 0.001, 'soot'], [-0.36, 0.115, 0.115, 'soot'], [-0.49, 0.115, 0.115, 'dark'], [-0.49, 0.15, 0.15, 'dark'], [-0.42, 0.15, 0.15, 'dark']], { both: false, seg: 10 });
      k.detail(() => k.drum([x, y], [[-0.46, 0.001, 0.001, 'accent'], [-0.36, 0.075, 0.075, 'accent']], { both: false, seg: 8 }));
    }
  }),
};
