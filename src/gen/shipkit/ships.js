// The player's ships, redrawn (docs/superpowers/specs/2026-12-23-ship-looks-design.md). Each is `draw(k)`: what it puts
// into a kit (kit.js), at its size in the game (the middle of its ROLE_RADIUS), returning what it carries: `guns` and
// `secondary` (arsenal.js `arm`), `hardpoints` for its shield and modules (as gen/hardware.js reads them), `flame` its
// engines' drawn size, `band` where a marking's bands go round its hull ({ z, len }: their middle and the stretch they
// keep to) and `bar(n)` which draws its n-th kill bar. Turrets stand where the sim has them. The six ships of step 4
// are still drawn from their plans (gen/shipplan.js).

import { grafter } from './grafter.js';

/** A kill bar's width, height and depth, and the most there are (as gen/playerlook.js paints them on the older hulls). */
const BAR = [0.34, 0.03, 0.08];

/** Dark louvres let into hull `h` between two stations: a well, and slats across it. */
function vents(k, h, [z0, z1], [s0, s1], n, { paint = 'metal', both = false } = {}) {
  k.plate(h, [z0, z1], [s0, s1], { rise: 0.008, paint: 'soot', both });
  k.detail(() => { for (let i = 0; i < n; i++) { const z = z0 + ((z1 - z0) * (i + 0.2)) / n; k.plate(h, [z, z + ((z1 - z0) * 0.5) / n], [s0, s1], { rise: 0.014, lift: 0.05, paint, both }); } });
}

/** A framed canopy: a bubble of glass on hull `h`'s back, its bows and its spine in gunmetal. */
function canopy(k, keys, bows, { section = 'round', w = 0.035 } = {}) {
  const glass = k.hull(keys, { section, smooth: true, paint: 'glass', steps: 4 }), n = glass.n / 2;
  for (const z of bows) k.plate(glass, [z, z + w * 1.4], [-n, n], { rise: 0.012, paint: 'dark' });
  k.plate(glass, [keys[0][0] + 0.12, keys.at(-1)[0] - 0.05], [-0.22, 0.22], { rise: 0.012, paint: 'dark' });
}

/** A control surface hung on a wing's back edge through `keys` ([x, y, hinge z, trail z, thickness]): it turns about the hinge by `answer(state)`, trailing edge down. */
function flap(k, keys, answer, { paint = 'body', both = true } = {}) {
  const [x, y, z] = keys[0], m = keys.at(-1);
  k.move([(x + m[0]) / 2, (y + m[1]) / 2, (z + m[2]) / 2 + 0.02], (s) => ({ turn: [answer(s), 0, 0] }), () => k.wing(keys, { paint, both }));
}

/** The Bloom's flesh grown over a side's ship (as gen/fusion.js overgrow does today): low lumps at `spots`, a lit vein over each, their size drawn from `rng`. */
export function overgrow(k, spots, rng) {
  for (const { x, y, z } of spots) {
    const r = rng.range(0.24, 0.4), lean = rng.range(-0.12, 0.12);
    k.hull([[-1.3, 0.05, 0.03], [-0.8, 0.7, 0.34], [0, 1, 0.5], [0.7, 0.8, 0.36], [1.2, 0.06, 0.03]].map(([t, w, h]) => [z + t * r, w * r, h * r, h * r, x, y]), { section: 'round', smooth: true, steps: 2, paint: 'flesh', both: false });
    k.detail(() => k.hull([-1.1, -0.4, 0.3, 1].map((t, i) => [z + t * r, 0.06 * r, 0.1 * r, 0.1 * r, x + lean * r * (i % 2 ? 2 : -1), y + r * (0.5 - 0.3 * t * t)]), { section: 'round', smooth: true, steps: 2, paint: 'vein', both: false }));
  }
}

/**
 * The Wayfarer: a swallow. A round cabin at the front of a thick body, two canards by the nose, and its width at the stern:
 * a broad forked tail with its tips turned down, its guns in the tail's leading edge, and across the back of it one wide,
 * thin fire. Its own motion: the canards fold back at speed, and the lips round the fire open to brake, the lower one wide, the upper a little, since racks stand behind it.
 */
function wayfarer(k) {
  const body = k.hull([[-2.42, 0.1, 0.07, 0.09, 0, -0.1], [-2.24, 0.2, 0.14, 0.16, 0, -0.09], [-1.4, 0.38, 0.28, 0.3, 0, -0.03], [-0.4, 0.48, 0.38, 0.36, 0, 0], [0.8, 0.5, 0.36, 0.32, 0, 0], [1.75, 0.5, 0.2, 0.18, 0, 0]], { section: 'fold', paint: (z, s) => (z < -2.24 || s > 4 ? 'dark' : 'body'), cuts: [-1.98], ends: ['dark', 'dark'] });
  k.plate(body, [-2.14, -1.88], [-3.4, 3.4], { rise: 0.012, paint: 'accent' });
  canopy(k, [[-1.75, 0.1, 0.05, 0.1, 0, 0.14], [-1.35, 0.26, 0.26, 0.12, 0, 0.2], [-0.8, 0.3, 0.34, 0.12, 0, 0.25], [-0.2, 0.2, 0.18, 0.12, 0, 0.32]], [-1.38, -0.82]);
  k.plate(body, [0.0, 0.22], [-1.6, 1.6], { rise: 0.02, paint: 'accent' });
  vents(k, body, [1.2, 1.6], [-0.9, 0.9], 4);
  // Intakes in the shoulders, their lips in the side's colour.
  k.hull([[-0.72, 0.12, 0.2, 0.18, 0.5, -0.04], [-0.56, 0.17, 0.24, 0.22, 0.52, -0.04], [0.6, 0.24, 0.22, 0.2, 0.58, -0.02], [1.4, 0.24, 0.1, 0.1, 0.66, 0]], { section: 'block', both: true, ends: ['soot', 'body'], paint: (z) => (z < -0.56 ? 'accent' : 'body') });
  const span = [[0.3, 0, -0.75, 1.72, 0.4], [0.95, 0, -0.1, 1.72, 0.34], [1.72, -0.03, 0.5, 1.78, 0.2]];
  const tail = k.wing(span, { paint: (i, c) => (c < 0.1 ? 'dark' : 'body') });
  k.wing([[1.71, -0.03, 0.49, 1.78, 0.2], [2.16, -0.36, 0.8, 1.86, 0.11], [2.36, -0.54, 1.02, 1.56, 0.05]], { paint: (i, c) => (i === 1 || c > 0.8 ? 'accent' : 'body') });
  flap(k, [[1.12, 0, 1.68, 2.02, 0.16], [1.68, -0.02, 1.74, 2.04, 0.12]], (s) => -0.5 * s.roll - 0.2 * s.pitch, { paint: 'dark' });
  k.hull([[0.8, 0.96, 0.12, 0.12, 0, 0], [1.3, 0.98, 0.19, 0.18, 0, 0], [1.78, 0.95, 0.175, 0.165, 0, 0]], { section: 'block', paint: 'dark', ends: [null, 'soot'] });
  k.bell([0, 0, 2.08], 0.86, 0.155, { ring: 'slot', both: false, long: 2.2, depth: 1.6, collar: 'dark', lean: 0.1, open: 0.25 });
  // The lips round the fire. The lower one stands down as a brake flap: in the hull's paint, ribbed and edged, so it reads as one.
  for (const up of [1, -1]) k.move([0, up * 0.2, 1.36], (s) => ({ turn: [-up * ((up > 0 ? 0.2 : 0.9) * s.brake + 0.1 * s.boost) - 0.2 * s.pitch, 0, 0] }), () => {
    k.box([1.84, 0.05, 0.58], [0, up * 0.205, 1.65], { both: false, paint: 'body', cut: 0.018, tail: [0.94, 1] });
    if (up > 0) return;
    k.box([1.66, 0.06, 0.09], [0, -0.205, 1.86], { both: false, paint: 'accent', cut: 0 });
    for (const x of [-0.5, 0, 0.5]) k.box([0.12, 0.066, 0.3], [x, -0.205, 1.62], { both: false, paint: 'soot', cut: 0 });
  });
  k.fin([[0, 0], [0.5, 0.5], [0.5, 0.84], [0, 0.76]], 0.09, [0.92, 0.12, 0.9], 0.24, { paint: 'body' });
  k.move([0.98, 0.3, 1.64], (s) => ({ turn: [0, 0.4 * s.yaw, 0] }), () => k.fin([[0.05, 0.76], [0.49, 0.85], [0.49, 1.04], [0.05, 0.98]], 0.07, [0.92, 0.12, 0.9], 0.24, { paint: 'accent' }));
  k.move([0.38, -0.14, -1.5], (s) => ({ turn: [-0.3 * s.pitch + 0.5 * s.brake, 0.4 - 0.8 * Math.max(0, s.speed * 0.5 + s.boost * 0.5 - s.brake), 0] }), () => k.wing([[0.26, -0.13, -1.8, -1.22, 0.12], [1.08, -0.18, -1.38, -1.08, 0.05]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body') }), { name: 'canard', far: true });
  return {
    band: { z: -0.15, len: 2.6 },
    bar: (n) => { const [x, y, z] = tail(0.72, 0.36 + n * 0.09); k.box(BAR, [-x, y + 0.015, z], { paint: 'bar', both: false, cut: 0 }); },
    flame: 1.13, guns: [{ at: [1.79, 0.0, -0.12], u: 0.68 }],
    secondary: [{ at: tail(1.25, 0.3), u: 0.48, pair: true, low: 0.75, flare: 0.04 }, { at: [0, 0.35, 0.68], u: 0.6 }, { at: [0.71, 0.19, 0.95], u: 0.42, pair: true, low: 0.7, flare: 0.02 }],
    hardpoints: { unit: 0.75, shield: { tip: tail(1.6, 0.5), edge: [tail(0.7, 0.12), tail(1.5, 0.12)], flank: { at: [0.5, 0, 0.3], h: 0.3, d: 0.5, yaw: 0 }, collar: { at: [0, 0, 0.9], hw: 0.5, hh: 0.36 } }, module: [-1, 1].map((s) => ({ at: [s * 0.55, 0.2, -0.22], dir: 1 })) },
  };
}

/**
 * The Ironclad, the Hegemony's turret ship: a battleship's hull in slabs, sloped armour lapped down each flank over a
 * bronze belt, a stepped bridge aft, a turret on a sponson either side, and at its stern a wide armoured transom, a
 * bronze brow over four square fires in a row. Its own motion: the turrets, a shell hoist beside each, and the brow and
 * the sill, which open off its fires as it boosts and shut down over them on the brake.
 */
function ironclad(k, { turrets = 2, mounts = null } = {}) {
  const body = k.hull([[-3.2, 0.46, 0.2, 0.36, 0, -0.06], [-2.7, 0.66, 0.34, 0.46, 0, -0.04], [-1.3, 0.9, 0.46, 0.54, 0, 0], [2.6, 0.96, 0.46, 0.54, 0, 0], [3.0, 0.9, 0.42, 0.5, 0, 0]],
    { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  // The ram: a bronze-shod wedge, split by a dark slot.
  k.hull([[-3.72, 0.2, 0.05, 0.2, 0, -0.16], [-3.5, 0.36, 0.13, 0.3, 0, -0.13], [-3.12, 0.5, 0.21, 0.38, 0, -0.06]], { section: 'belt', paint: (z, s) => (s < 3 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
  // Armour down each flank: slabs lapped from the bow aft, a gap at each, and the bronze belt under them.
  const lap = [-2.62, -1.62, -0.62, 0.38, 1.38, 2.38];
  lap.slice(0, -1).forEach((z) => k.plate(body, [z, z + 0.93], [1.25, 3.0], { rise: 0.05, lift: 0.12, both: true, slant: -0.09 }));
  k.plate(body, [-2.6, 2.95], [3.35, 4.1], { rise: 0.05, paint: 'accent', both: true });
  k.detail(() => lap.forEach((z) => k.box([0.05, 0.12, 0.5], [body.at(z + 0.45, 4.6)[0] + 0.02, -0.34, z + 0.45], { paint: 'metal' })));
  // The gun deck down its back: a casemate stepped up from the hull, louvres, and hatches.
  const deck = k.hull([[-2.0, 0.3, 0.1, 0.14, 0, 0.42], [-1.55, 0.46, 0.24, 0.14, 0, 0.44], [1.9, 0.54, 0.26, 0.14, 0, 0.44], [2.55, 0.5, 0.2, 0.14, 0, 0.42]], { section: 'block' });
  vents(k, deck, [-0.1, 0.55], [-0.8, 0.8], 5);
  k.plate(deck, [-1.5, -1.36], [-0.95, 0.95], { rise: 0.02, paint: 'accent' });
  k.detail(() => { for (const x of [-0.24, 0.24]) k.box([0.22, 0.05, 0.3], [x, 0.7, -0.75], { paint: 'dark', both: false }); });
  // The bridge: three steps, a slit of glass across its face, a mast and its bars.
  k.box([0.78, 0.26, 1.35], [0, 0.8, 1.4], { nose: [0.8, 0.8], both: false });
  k.box([0.6, 0.24, 0.8], [0, 1.02, 1.42], { nose: [0.82, 0.8], both: false });
  k.box([0.52, 0.07, 0.05], [0, 1.04, 1.03], { paint: 'glass', both: false });
  k.box([0.72, 0.05, 0.66], [0, 1.15, 1.5], { paint: 'accent', nose: [0.8, 1], both: false });
  k.box([0.1, 0.12, 0.5], [0.44, 0.84, 1.5], { paint: 'dark' });
  k.detail(() => { k.rod([0.12, 1.16, 1.68], [0.12, 1.42, 1.74], 0.018, { r1: 0.008, paint: 'metal' }); k.rod([-0.16, 1.16, 1.68], [-0.16, 1.32, 1.72], 0.018, { r1: 0.01, paint: 'metal' }); });
  // The stern: cheeks, four square bells between them, and over and under them the brow and the sill.
  k.box([1.62, 0.62, 0.62], [0, -0.05, 3.0], { paint: 'dark', both: false });
  for (const x of [0.22, 0.65]) k.bell([x, -0.06, 3.7], 0.2, 0.25, { ring: 'square', collar: 'dark', long: 0.95, depth: 1.1, open: 0, lean: 0.12 });
  k.box([0.2, 0.94, 1.15], [0.99, -0.06, 2.98], { nose: [1, 0.86], tail: [0.8, 0.74], cut: 0.06 });
  k.move([0, 0.42, 2.5], (s) => ({ turn: [-0.2 * s.boost + 0.06 * s.brake - 0.06 * s.pitch, 0, 0] }), () => {
    k.box([2.0, 0.17, 1.22], [0, 0.38, 3.08], { paint: 'accent', both: false, rot: [0.11, 0, 0], cut: 0.05, nose: [0.86, 1] });
    k.detail(() => { for (const x of [0.32, 0.78]) k.box([0.12, 0.08, 0.7], [x, 0.485, 3.0], { paint: 'dark', rot: [0.11, 0, 0] }); });
  });
  k.move([0, -0.48, 2.6], (s) => ({ turn: [0.22 * s.boost - 0.12 * s.brake - 0.06 * s.pitch, 0, 0] }), () => k.box([1.7, 0.12, 1.0], [0, -0.45, 3.12], { both: false, rot: [-0.09, 0, 0] }));
  // The turrets: a shelf out of each flank, a bronze ring on it, and an armoured head with two barrels.
  const d = turrets > 2 ? 0.86 : 1;
  // Where each row of two stands: the sim's pivots ([x, y, z] each, left then right), else where they are for a ship of the middle size.
  const rows = mounts ? Array.from({ length: mounts.length / 2 }, (_, r) => mounts[2 * r + 1]) : (turrets > 2 ? [-1.09, 1.22] : [0.06]).map((z) => [0.95, 0.22, z]);
  rows.forEach(([out, y, z], row) => {
    const shift = out - 0.95;
    k.box([0.66, 0.42, 1.5 * d], [1.06 + shift, -0.12, z], { nose: [0.7, 0.8], tail: [0.8, 0.8], cut: 0.07 });
    k.drum([1.0 + shift, 0], [[0.1, 0.4 * d, 0.4 * d, 'accent'], [0.24, 0.4 * d, 0.4 * d, 'dark'], [0.24, 0.001, 0.001, 'dark']], { seg: 14, stand: [0, z] });
    for (const s of [-1, 1]) {
      const c = out * s, mine = (st) => st.turrets[row * 2 + (s > 0 ? 1 : 0)];
      k.move([c, y, z], (st) => ({ turn: [0, mine(st).yaw, 0] }), () => {
        k.box([0.74 * d, 0.32, 0.66 * d], [c - 0.05 * s, y + 0.09, z], { both: false, cut: 0.08 });
        k.box([0.32 * d, 0.24, 0.5 * d], [c + 0.4 * s, y + 0.06, z], { both: false, cut: 0.07 });
        k.box([0.3 * d, 0.04, 0.42 * d], [c - 0.16 * s, y + 0.265, z], { paint: 'accent', both: false });
        k.move([c, y, z], (st) => ({ turn: [0, 0, s * mine(st).pitch], slide: [-0.2 * s * mine(st).kick, 0, 0] }), () => {
          for (const dz of [-0.13 * d, 0.13 * d]) {
            k.rod([c + 0.35 * s, y + 0.02, z + dz], [c + 0.62 * s, y + 0.02, z + dz], 0.085, { paint: 'accent' });
            k.rod([c + 0.6 * s, y + 0.02, z + dz], [c + 1.0 * s, y + 0.02, z + dz], 0.055, { paint: 'metal' });
            k.rod([c + 0.95 * s, y + 0.02, z + dz], [c + 1.06 * s, y + 0.02, z + dz], 0.075, { paint: 'dark' });
          }
        }, { far: true });
      }, { far: true });
      // Its hoist: a hatch in the gun deck that lifts a shell up as the turret loads.
      k.detail(() => k.move([0.36 * s, 0.6, z + 0.72 * d], (st) => ({ slide: [0, 0.2 * mine(st).load, 0] }), () => {
        k.box([0.17, 0.3, 0.3], [0.36 * s, 0.56, z + 0.72 * d], { paint: 'dark', both: false });
        k.box([0.18, 0.03, 0.31], [0.36 * s, 0.71, z + 0.72 * d], { paint: 'accent', both: false });
      }));
    }
  });
  // Shelves out of the bow for its main guns.
  k.box([0.5, 0.2, 1.7], [0.74, -0.2, -2.0], { paint: 'dark', nose: [0.6, 0.8] });
  const unit = 1.35;
  return {
    band: { z: -0.7, len: 3.2 },
    bar: (n) => k.box(BAR, [-0.3, 0.72, -1.72 + n * 0.17], { paint: 'bar', both: false, cut: 0 }),
    flame: 1.56, guns: [{ at: [0.82, 0.06, -3.3], u: 0.82 }],
    secondary: [{ at: [0.68, 0.46, 2.05], u: 0.72, pair: true, low: 0.7 }, { at: [0, 0.68, 2.42], u: 0.72 }, { at: [0, 0.7, -0.95], u: 0.9 }],
    hardpoints: {
      unit,
      shield: { tip: [0.8, 0.44, 2.2], edge: [[0.78, 0.44, 2.0], [0.8, 0.44, 2.5]], flank: { at: [0.8, 0.12, -2.0], h: 0.34, d: 0.9, yaw: 0.17 }, collar: { at: [0, 0, 2.42], hw: 1.0, hh: 0.56 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.36, 0.7, 0.2], dir: 1 })),
    },
  };
}

export const DRAW = { wayfarer, ironclad, grafter };
