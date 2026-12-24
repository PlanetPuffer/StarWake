// The player's ships, redrawn (docs/superpowers/specs/2026-12-23-ship-looks-design.md). Each is `draw(k)`: what it puts
// into a kit (kit.js), at its size in the game (the middle of its ROLE_RADIUS), returning the seats
// of what it carries: `guns` and `secondary` (arsenal.js `arm`), and `hardpoints` for its shield and modules, as
// gen/hardware.js reads them. Turrets stand where the sim has them.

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
    k.hull([-1.1, -0.4, 0.3, 1].map((t, i) => [z + t * r, 0.06 * r, 0.1 * r, 0.1 * r, x + lean * r * (i % 2 ? 2 : -1), y + r * (0.5 - 0.3 * t * t)]), { section: 'round', smooth: true, steps: 2, paint: 'vein', both: false });
  }
}

/**
 * The Wayfarer, the ship you start in: a pod slung between two engine booms, the booms' fins joined over its tail by a
 * tailplane in the side's colour, so from behind it is a goalpost round two fires. A bush plane's shape: honest, easy
 * to mend, one cowling panel off another ship. Its own motion: the pod's stern splits open, top and bottom, as a brake.
 */
function wayfarer(k) {
  const pod = k.hull([
    [-2.14, 0.13, 0.09, 0.1, 0, -0.17], [-1.98, 0.22, 0.15, 0.16, 0, -0.16], [-1.2, 0.4, 0.28, 0.3, 0, -0.07], [-0.3, 0.5, 0.4, 0.38, 0, 0],
    [0.7, 0.5, 0.42, 0.38, 0, 0], [0.98, 0.47, 0.4, 0.34, 0, 0.01],
  ], { section: 'fold', paint: (z, s) => (z < -1.98 || s > 4 ? 'dark' : 'body'), cuts: [-1.72], ends: ['dark', 'soot'] });
  k.plate(pod, [-1.9, -1.62], [-3.4, 3.4], { rise: 0.012, paint: 'accent' }); // the nose band
  canopy(k, [[-1.55, 0.1, 0.05, 0.1, 0, 0.12], [-1.15, 0.27, 0.27, 0.12, 0, 0.18], [-0.6, 0.31, 0.36, 0.12, 0, 0.25], [-0.05, 0.22, 0.2, 0.12, 0, 0.32]], [-1.18, -0.62]);
  // Behind it the spine: an air scoop, louvres.
  k.hull([[-0.12, 0.2, 0.12, 0.1, 0, 0.42], [0.02, 0.24, 0.17, 0.1, 0, 0.42], [0.6, 0.22, 0.13, 0.1, 0, 0.42], [0.96, 0.12, 0.03, 0.1, 0, 0.4]], { section: 'block', ends: ['soot', 'body'] });
  vents(k, pod, [0.35, 0.9], [1.12, 1.9], 5, { both: true });
  // The stern, two halves that open on the brake; within, a ram and a lamp.
  k.hull([[0.9, 0.36, 0.27, 0.24, 0, 0.02], [1.2, 0.3, 0.2, 0.18, 0, 0.02]], { section: 'block', paint: 'soot' });
  k.box([0.3, 0.05, 0.05], [0, 0.03, 1.21], { paint: 'lamp', both: false });
  for (const up of [1, -1]) k.move([0, 0.02 + up * 0.36, 0.98], (s) => ({ turn: [-up * 0.95 * s.brake, 0, 0] }), () => {
    const t = up > 0 ? 0.385 : 0.005, b = up > 0 ? 0.005 : 0.325, t1 = up > 0 ? 0.24 : 0.005, b1 = up > 0 ? 0.005 : 0.2;
    k.hull([[0.985, 0.46, t, b, 0, 0.02], [1.38, 0.34, t1, b1, 0, 0.03], [1.42, 0.3, t1 * 0.8, b1 * 0.8, 0, 0.03]], { section: 'block', paint: up > 0 ? 'body' : 'dark' });
    if (up > 0) k.box([0.34, 0.04, 0.2], [0, 0.35, 1.16], { paint: 'accent', both: false, rot: [0.35, 0, 0] });
  });
  // A dark belly pack, the retracted skids along it.
  k.box([0.5, 0.16, 1.8], [0, -0.42, 0.05], { paint: 'dark', nose: [0.5, 0.6], both: false });
  k.box([0.07, 0.07, 1.5], [0.31, -0.42, 0.1], { paint: 'metal' });
  // The wing: a thick bridge from pod to boom, then a plain, slightly drooped panel out to its gun and its tip.
  k.wing([[0.4, -0.02, -0.62, 0.78, 0.26], [0.8, 0.0, -0.5, 0.82, 0.24]]);
  const outer = k.wing([[1.2, 0.02, -0.42, 0.62, 0.2], [1.98, -0.06, -0.14, 0.56, 0.14], [2.24, -0.09, -0.05, 0.7, 0.12], [2.5, -0.115, 0.06, 0.66, 0.07]], { paint: (i) => (i === 2 ? 'accent' : 'body') });
  flap(k, [[1.36, 0.01, 0.58, 0.98, 0.13], [1.95, -0.055, 0.52, 0.88, 0.1]], (s) => -0.55 * s.roll - 0.2 * s.pitch, { paint: 'dark' });
  k.box([0.16, 0.2, 0.5], [2.11, -0.08, 0.2], { paint: 'dark' }); // the gun's clamp, round the wing
  // The booms: an engine in each, its intake ahead of the wing.
  const bx = 0.98, by = 0.06, boom = k.hull([[-0.86, 0.29, 0.29, 0.29, bx, by], [-0.74, 0.35, 0.35, 0.35, bx, by], [0.1, 0.39, 0.39, 0.39, bx, by], [1.2, 0.385, 0.385, 0.385, bx, by], [1.78, 0.36, 0.36, 0.36, bx, by]],
    { section: 'round', smooth: true, steps: 3, both: true, paint: (z) => (z < -0.74 ? 'accent' : 'body'), ends: [null, 'dark'] });
  k.drum([bx, by], [[-0.8, 0.001, 0.001, 'metal'], [-0.62, 0.11, 0.11, 'soot'], [-0.62, 0.2, 0.2, 'soot'], [-0.88, 0.25, 0.25, 'accent'], [-0.86, 0.29, 0.29]], { seg: 16 });
  for (const z of [0.42, 1.16]) for (const s of [[0, 8], [-8, 0]]) k.plate(boom, [z, z + 0.05], s, { rise: 0.012, paint: 'dark', both: true });
  k.plate(boom, [-0.32, 0.4], [-1.2, 3.4], { rise: 0.02, paint: 'patch', both: 'left' }); // the panel that came off another ship
  k.plate(boom, [0.5, 1.1], [2.2, 3.7], { rise: 0.02, paint: 'dark', both: true });
  k.bell([bx, by, 2.26], 0.4, 0.4, { collar: 'dark', long: 1.15 });
  // The tail: a fin up from each boom with its rudder, the tailplane across their heads, tilting whole.
  const top = 0.86;
  k.fin([[-0.1, -0.16], [0.36, 0.22], [top - 0.42, 0.36], [top - 0.42, 0.62], [-0.1, 0.62]], 0.1, [bx, 0.44, 0.98], 0, { paint: 'accent' });
  k.move([bx, 0.6, 1.6], (s) => ({ turn: [0, 0.5 * s.yaw, 0] }), () => k.fin([[-0.02, 0.63], [top - 0.46, 0.63], [top - 0.46, 0.9], [-0.02, 0.86]], 0.07, [bx, 0.44, 0.98], 0, { paint: 'dark' }));
  k.move([0, top, 1.46], (s) => ({ turn: [-0.42 * s.pitch, 0, 0] }), () => {
    k.wing([[0, top, 1.28, 1.8, 0.1], [bx + 0.02, top, 1.28, 1.86, 0.1], [bx + 0.24, top + 0.02, 1.46, 1.82, 0.05]], { paint: (i, c) => (c > 0.75 ? 'dark' : 'accent') });
  }, { name: 'tailplane' });
  k.detail(() => {
    k.box([0.14, 0.1, 0.34], [bx, top, 1.44], { paint: 'dark' }); // the tailplane's hinges
    k.rod([-0.3, 0.36, 0.1], [-0.34, 0.86, 0.28], 0.014, { r1: 0.006, paint: 'metal' }); // its aerial, on one side only
  });
  const unit = 0.75;
  return {
    flame: 1.13, guns: [{ at: [2.11, -0.08, -0.66], u: 0.78 }],
    secondary: [{ at: outer(1.56, 0.42), u: 0.62, pair: true }, { at: [0, 0.55, 0.42], u: 0.62 }, { at: [0, -0.49, 0.72], u: 0.62, dir: -1 }],
    hardpoints: {
      unit,
      shield: { tip: outer(1.86, 0.45), edge: [outer(1.3, 0.12), outer(1.95, 0.12)], flank: { at: [0.5, 0, 0.1], h: 0.3, d: 0.5, yaw: 0 }, collar: { at: [0, 0, 0.92], hw: 0.5, hh: 0.42 } },
      module: [-1, 1].map((s) => ({ at: [s * bx, by + 0.38, 0.25], dir: 1 })),
    },
  };
}

/**
 * The Ironclad, the Hegemony's turret ship: a battleship's hull in slabs, sloped armour lapped down each flank over a
 * bronze belt, a stepped bridge aft, a turret on a sponson either side, and at its stern a wide armoured transom, a
 * bronze brow over four square fires in a row. Its own motion: the turrets, a shell hoist beside each, and the brow and
 * the sill, which open off its fires as it boosts and shut down over them on the brake.
 */
function ironclad(k, { turrets = 2 } = {}) {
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
  const y = 0.22, d = turrets > 2 ? 0.86 : 1;
  (turrets > 2 ? [-1.14, 1.27] : [0.06]).forEach((z, row) => {
    k.box([0.66, 0.42, 1.5 * d], [1.06, -0.12, z], { nose: [0.7, 0.8], tail: [0.8, 0.8], cut: 0.07 });
    k.drum([1.0, 0], [[0.1, 0.4 * d, 0.4 * d, 'accent'], [0.24, 0.4 * d, 0.4 * d, 'dark'], [0.24, 0.001, 0.001, 'dark']], { seg: 14, stand: [0, z] });
    for (const s of [-1, 1]) {
      const c = 0.95 * s, mine = (st) => st.turrets[row * 2 + (s > 0 ? 1 : 0)];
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
    flame: 1.56, guns: [{ at: [0.82, 0.06, -3.3], u: 0.82 }],
    secondary: [{ at: [0.68, 0.46, 2.05], u: 0.72, pair: true, low: 0.7 }, { at: [0, 0.68, 2.42], u: 0.72 }, { at: [0, 0.7, -0.95], u: 0.9 }],
    hardpoints: {
      unit,
      shield: { tip: [0.8, 0.44, 2.2], edge: [[0.78, 0.44, 2.0], [0.8, 0.44, 2.5]], flank: { at: [0.8, 0.12, -2.0], h: 0.34, d: 0.9, yaw: 0.17 }, collar: { at: [0, 0, 2.42], hw: 1.0, hh: 0.56 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.36, 0.7, 0.2], dir: 1 })),
    },
  };
}

/**
 * The Interceptor: a blade. One long, flat hull drawn to an edge all round, wings that sweep forward from
 * its stern, and the engine sunk in its back between two fins that lean out. Its own motion: the wings' outer halves turn
 * down as it gathers speed, so from behind a flat line bends into a hawk's.
 */
function interceptor(k) {
  const body = k.hull([[-2.44, 0.02, 0.015, 0.015, 0, -0.06], [-1.9, 0.13, 0.07, 0.06, 0, -0.05], [-1.0, 0.27, 0.15, 0.1, 0, -0.02], [0.2, 0.46, 0.22, 0.14, 0, 0], [1.1, 0.62, 0.25, 0.18, 0, 0], [1.8, 0.62, 0.24, 0.18, 0, 0]],
    { section: [[0, 1], [0.3, 0.92], [0.56, 0.42], [1, 0], [0.55, -0.7], [0.2, -1], [0, -1]], paint: (z, s) => (s > 3 ? 'dark' : 'body'), ends: ['dark', 'dark'], cuts: [-2.1] });
  k.plate(body, [-1.72, -1.6], [-3, 3], { rise: 0.01, paint: 'accent' });
  canopy(k, [[-1.36, 0.03, 0.02, 0.06, 0, 0.09], [-0.9, 0.13, 0.13, 0.08, 0, 0.12], [-0.45, 0.14, 0.14, 0.08, 0, 0.16], [0.1, 0.05, 0.03, 0.08, 0, 0.21]], [-0.86], { w: 0.025 });
  // The spine behind the glass, one stripe down it, and the mouths that feed the engine, let into its shoulders.
  k.hull([[-0.2, 0.05, 0.05, 0.08, 0, 0.17], [0.4, 0.12, 0.1, 0.1, 0, 0.2], [1.2, 0.2, 0.16, 0.1, 0, 0.2], [1.75, 0.24, 0.18, 0.1, 0, 0.18]], { section: 'fold', paint: (z, s) => (Math.abs(s) < 1 ? 'accent' : 'body') });
  k.hull([[-0.3, 0.07, 0.06, 0.05, 0.25, 0.1], [-0.18, 0.09, 0.08, 0.05, 0.27, 0.11], [0.5, 0.1, 0.1, 0.06, 0.33, 0.13], [1.2, 0.08, 0.05, 0.06, 0.36, 0.14]], { section: 'block', both: true, ends: ['soot', 'body'] });
  // The engine, wider than it is high, in a shroud the hull closes round; its lips are the brake.
  k.hull([[1.2, 0.46, 0.22, 0.18, 0, 0.02], [1.7, 0.46, 0.25, 0.21, 0, 0.03], [2.06, 0.4, 0.24, 0.21, 0, 0.03]], { section: 'fold', paint: 'dark', ends: [null, 'soot'] });
  k.bell([0, 0.03, 2.38], 0.33, 0.24, { ring: 'square', both: false, long: 1.6, depth: 1.4, collar: 'dark', lean: 0.12, open: 0.3 });
  for (const up of [1, -1]) k.move([0, 0.02 + up * 0.3, 1.5], (s) => ({ turn: [-up * (0.75 * s.brake - 0.05 * s.boost) - 0.12 * s.pitch, 0, 0] }), () => k.hull([[1.4, 0.46, 0.04, 0.03, 0, 0.03 + up * 0.25], [2.02, 0.32, 0.03, 0.03, 0, 0.03 + up * 0.27], [2.28, 0.1, 0.02, 0.02, 0, 0.03 + up * 0.26]], { section: 'block', cuts: [2.02], paint: (z) => (up < 0 ? 'dark' : z > 2.02 ? 'accent' : 'body') }));
  // The wings: a root as long as the engine, then an outer half on a hinge that runs fore and aft.
  const root = [[0.44, 0, 0.5, 1.96, 0.2], [1.1, 0.01, 0.42, 1.36, 0.13]];
  k.wing(root, { paint: (i, c) => (c < 0.16 ? 'dark' : 'body') });
  const on = (x, c, up = 1) => [x, 0.01 + up * 0.05, 0.42 + (x - 1.1) * -0.62 + c * (0.94 - (x - 1.1) * 0.42)];
  let outer;
  k.move([1.1, 0.01, 0.8], (s) => ({ turn: [0, 0, 0.16 - 0.85 * Math.max(0, s.speed * 0.45 + s.boost * 0.55 - 0.6 * s.brake)] }), (part) => {
    outer = part;
    k.wing([[1.1, 0.01, 0.42, 1.36, 0.13], [1.84, 0.02, -0.06, 0.58, 0.07], [2.12, 0.02, -0.36, 0.2, 0.03]], { paint: (i, c) => (i === 1 ? 'accent' : c < 0.16 ? 'dark' : 'body') });
    k.rod([1.11, 0.02, 0.44], [1.11, 0.02, 1.36], 0.055, { paint: 'dark', both: true });
    flap(k, [[1.22, 0.01, 1.14, 1.4, 0.06], [1.76, 0.02, 0.58, 0.8, 0.04]], (s) => -0.5 * s.roll - 0.25 * s.pitch, { paint: 'dark' });
  }, { name: 'wing', far: true });
  // The fins, leaning out of the hull's edges.
  k.fin([[0, 0], [0.56, 0.56], [0.56, 0.88], [0, 0.86]], 0.055, [0.5, 0.06, 1.12], 0.55, { paint: 'body' });
  k.move([0.6, 0.22, 1.94], (s) => ({ turn: [0, 0.4 * s.yaw + 0.3 * s.brake, 0] }), () => k.fin([[0.08, 0.87], [0.55, 0.89], [0.55, 1.06], [0.08, 1.06]], 0.045, [0.5, 0.06, 1.12], 0.55, { paint: 'accent' }));
  return {
    flame: 1, guns: [{ at: [0.7, 0.0, -0.36], u: 0.5, foot: 0.36 }],
    secondary: [{ at: on(1.42, 0.42), u: 0.36, pair: true, on: outer, low: 0.7 }, { at: [0, 0.3, 0.72], u: 0.4, low: 0.8 }, { at: [0.72, 0.08, 1.1], u: 0.34, pair: true, low: 0.7 }],
    hardpoints: {
      unit: 0.49,
      shield: { tip: on(1.7, 0.4), edge: [on(1.2, 0.1), on(1.8, 0.1)], flank: { at: [0.5, 0, 0.5], h: 0.12, d: 0.5, yaw: 0 }, collar: { at: [0, 0, 1.3], hw: 0.5, hh: 0.28 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.24, 0.2, 0.2], dir: 1 })),
    },
  };
}

/**
 * The fork, drawn as an Interceptor and not chosen; kept while the owner decides whether it replaces another ship. Two long spars, thin as knives and tall as fins, reach forward either
 * side of nothing; behind the gap the pilot sits on the nose of the one great engine that runs through the middle. The
 * guns fire out of the spars' points. Its own motion: the spars close on the engine at speed and stand open to brake.
 */
function fork(k) {
  // The engine, its nose the cabin.
  const body = k.hull([[-1.2, 0.012, 0.012, 0.012, 0, -0.02], [-0.6, 0.16, 0.16, 0.15, 0, 0], [0.1, 0.29, 0.3, 0.27, 0, 0], [0.9, 0.36, 0.36, 0.35, 0, 0], [1.6, 0.38, 0.38, 0.38, 0, 0]], { section: 'round', smooth: true, steps: 4, paint: (z, s) => (Math.abs(s) > 5 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  canopy(k, [[-0.78, 0.04, 0.03, 0.05, 0, 0.07], [-0.45, 0.14, 0.15, 0.08, 0, 0.13], [-0.05, 0.15, 0.17, 0.08, 0, 0.18], [0.45, 0.06, 0.06, 0.08, 0, 0.28]], [-0.4], { w: 0.025 });
  for (const z of [0.55, 1.22]) k.plate(body, [z, z + 0.07], [-8, 8], { rise: 0.012, paint: 'dark' });
  k.drum([0, 0], [[1.36, 0.38, 0.38, 'dark'], [1.4, 0.42, 0.42, 'dark'], [1.64, 0.42, 0.42, 'dark'], [1.68, 0.38, 0.38, 'dark']], { both: false });
  k.bell([0, 0, 2.38], 0.42, 0.42, { both: false, long: 1.5, depth: 1, seg: 24, collar: 'dark', vanes: [0.52, 1.57, 2.62, 3.67, 4.71, 5.76] });
  // The arms: two flat wings that carry each spar, their back edges its elevons.
  const px = 0.84, lean = 0.3;
  k.wing([[0.2, 0, 0.0, 1.35, 0.17], [0.62, 0.0, 0.18, 1.3, 0.13]], { paint: (i, c) => (c < 0.2 ? 'dark' : 'body') });
  // A spar: a knife on its edge, leaning in at the top, the gun's barrels through its point.
  const spar = (rows, o) => k.hull(rows.map(([z, w, t, b, dy = 0]) => [z, w, t, b, px, dy]), { rot: [0, 0, lean], pivot: [px, 0, 0], both: true, ...o });
  let arm;
  k.move([0.6, 0, 0.75], (s) => ({ slide: [0.12 * s.brake - 0.17 * Math.max(0, s.speed * 0.4 + s.boost * 0.6 - s.brake), 0, 0], turn: [-0.05 * s.roll, 0.09 * s.brake, 0] }), (part) => {
    arm = part;
    k.wing([[0.5, 0, 0.26, 1.2, 0.1], [0.86, 0, 0.26, 1.2, 0.1]], { paint: 'dark' });
    const h = spar([[-1.72, 0.13, 0.13, 0.13, -0.05], [-1.2, 0.16, 0.2, 0.2, -0.03], [-0.4, 0.16, 0.28, 0.28, 0], [0.9, 0.14, 0.36, 0.38, 0], [1.72, 0.09, 0.5, 0.52, 0], [2.06, 0.04, 0.52, 0.56, 0]],
      { section: [[0, 1], [0.35, 0.96], [1, 0.3], [1, -0.3], [0.35, -0.96], [0, -1]], paint: (z, s) => (z > 1.72 ? 'accent' : 'body'), ends: ['dark', 'accent'] });
    k.plate(h, [-0.1, 0.75], [1.2, 2.8], { rise: 0.012, paint: 'patch', both: true });
    k.plate(h, [-0.98, -0.88], [0, 5], { rise: 0.01, paint: 'accent', both: true });
    k.detail(() => k.plate(h, [1.0, 1.5], [2.1, 2.9], { rise: 0.012, paint: 'dark', both: true }));
    k.move([px, 0, 1.94], (s) => ({ turn: [-0.35 * s.pitch - 0.3 * s.roll, 0.55 * s.brake + 0.2 * s.yaw, 0] }), () => k.wing([[px + 0.08, 0.02, 1.0, 1.7, 0.07], [px + 0.62, -0.08, 1.5, 1.86, 0.03]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body') }));
  }, { name: 'spar', far: true });
  const top = (z, y) => [px - Math.sin(lean) * y, Math.cos(lean) * y, z];
  return {
    flame: 1, guns: [{ at: [px, -0.05, -2.26], u: 0.46, on: arm, foot: 0.4 }],
    secondary: [{ at: top(0.35, 0.28), u: 0.38, pair: true, on: arm, foot: 0.5 }, { at: [0, 0.32, 0.86], u: 0.42, foot: 0.4 }, { at: [px + 0.24, 0.06, 1.2], u: 0.32, pair: true, on: arm }],
    hardpoints: {
      unit: 0.49,
      shield: { tip: top(-0.4, 0.27), edge: [top(-1.2, 0.18), top(0.6, 0.3)], flank: { at: [px + 0.15, 0, 0.2], h: 0.22, d: 0.6, yaw: 0 }, collar: { at: [0, 0, 1.1], hw: 0.4, hh: 0.4 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.5, 0.07, 0.8], dir: 1 })),
    },
  };
}

/**
 * The swallow, drawn as an Interceptor and not chosen; kept while the owner decides whether it replaces another ship. A needle of a body, two canards near its nose, and all its width at the
 * stern: a flat, forked tail with its tips turned down, and across the whole of it one wide, thin fire. Its own motion:
 * the canards fold back along the nose at speed and stand up square to brake.
 */
function swallow(k) {
  const body = k.hull([[-2.5, 0.015, 0.015, 0.015, 0, -0.03], [-1.9, 0.09, 0.09, 0.08, 0, -0.02], [-1.0, 0.19, 0.2, 0.17, 0, 0], [0.0, 0.25, 0.26, 0.21, 0, 0], [0.9, 0.3, 0.22, 0.18, 0, 0], [1.6, 0.36, 0.1, 0.1, 0, 0]], { section: 'fold', paint: (z, s) => (s > 4 ? 'dark' : z < -2.05 ? 'metal' : 'body'), cuts: [-2.05], ends: ['dark', 'dark'] });
  k.plate(body, [-1.98, -1.86], [-6, 6], { rise: 0.01, paint: 'accent' });
  canopy(k, [[-1.4, 0.03, 0.02, 0.06, 0, 0.12], [-0.95, 0.12, 0.13, 0.08, 0, 0.16], [-0.5, 0.13, 0.14, 0.08, 0, 0.19], [0.0, 0.05, 0.04, 0.08, 0, 0.24]], [-0.92], { w: 0.025 });
  k.plate(body, [0.05, 1.25], [-0.8, 0.8], { rise: 0.03, paint: 'accent' });
  // Intakes along its flanks, long and shut to a slit.
  k.hull([[-0.25, 0.05, 0.12, 0.1, 0.25, -0.02], [-0.12, 0.08, 0.14, 0.12, 0.27, -0.02], [0.6, 0.14, 0.13, 0.12, 0.32, -0.01], [1.2, 0.16, 0.06, 0.08, 0.4, 0]], { section: 'block', both: true, ends: ['soot', 'body'] });
  // The tail: thick at the root where the engine lies in it, forked, its tips turned down.
  const span = [[0.2, 0, -0.3, 1.64, 0.26], [0.8, 0, 0.36, 1.64, 0.22], [1.26, -0.02, 0.78, 1.7, 0.12]];
  const tail = k.wing(span, { paint: (i, c) => (c < 0.12 ? 'dark' : 'body') });
  k.wing([[1.25, -0.02, 0.77, 1.7, 0.12], [1.66, -0.34, 1.1, 1.86, 0.06], [1.79, -0.46, 1.26, 1.72, 0.03]], { paint: (i, c) => (i === 1 || c > 0.8 ? 'accent' : 'body') });
  // One fire, right across it, under a lip that lifts to boost and drops to brake.
  k.hull([[0.85, 0.78, 0.08, 0.08, 0, 0], [1.25, 0.8, 0.15, 0.14, 0, 0], [1.65, 0.78, 0.14, 0.13, 0, 0]], { section: 'block', paint: 'dark', ends: [null, 'soot'] });
  k.bell([0, 0, 1.89], 0.72, 0.125, { ring: 'slot', both: false, long: 2.2, depth: 1.8, collar: 'dark', lean: 0.1, open: 0.25 });
  for (const up of [1, -1]) k.move([0, up * 0.16, 1.27], (s) => ({ turn: [-up * (0.7 * s.brake + 0.1 * s.boost) - 0.2 * s.pitch, 0, 0] }), () => k.box([1.5, 0.04, 0.52], [0, up * 0.165, 1.53], { both: false, paint: up > 0 ? 'body' : 'dark', cut: 0.012, tail: [0.94, 1] }));
  // A low fin either side of the fire, and the canards.
  k.fin([[0, 0], [0.4, 0.5], [0.4, 0.78], [0, 0.72]], 0.05, [0.88, 0.08, 0.95], 0.35, { paint: 'body' });
  k.move([0.96, 0.2, 1.63], (s) => ({ turn: [0, 0.4 * s.yaw, 0] }), () => k.fin([[0.05, 0.72], [0.39, 0.79], [0.39, 0.92], [0.05, 0.88]], 0.04, [0.88, 0.08, 0.95], 0.35, { paint: 'accent' }));
  k.move([0.2, 0.0, -1.0], (s) => ({ turn: [-0.35 * s.pitch + 0.9 * s.brake, 0.62 - 1.2 * Math.max(0, s.speed * 0.5 + s.boost * 0.5 - s.brake), 0] }), () => k.wing([[0.14, 0.0, -1.24, -0.74, 0.07], [0.86, 0.03, -0.86, -0.62, 0.03]], { paint: (i, c) => (c > 0.72 ? 'accent' : 'body') }), { name: 'canard', far: true });
  return {
    flame: 1, guns: [{ at: [0.42, -0.05, -0.62], u: 0.46, foot: 0.34 }],
    secondary: [{ at: tail(1.05, 0.45), u: 0.4, pair: true, low: 0.75 }, { at: [0, 0.22, 0.5], u: 0.4, foot: 0.4 }, { at: tail(0.62, 0.4), u: 0.32, pair: true, low: 0.75 }],
    hardpoints: {
      unit: 0.49,
      shield: { tip: tail(1.2, 0.5), edge: [tail(0.6, 0.12), tail(1.2, 0.12)], flank: { at: [0.3, 0, 0.3], h: 0.14, d: 0.5, yaw: 0 }, collar: { at: [0, 0, 0.8], hw: 0.36, hh: 0.24 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.4, 0.12, 0.8], dir: 1 })),
    },
  };
}

/**
 * The Gunship: a brawler with its fists up. Two armoured shoulders as tall as the ship, each with a cannon out of its
 * front and two fires one above the other behind, and a low glacis slung between them: from behind, two towers and a
 * bridge. Its own motion: the pauldrons over its shoulders stand open as it flies and clamp down when it braces.
 */
function gunship(k) {
  const core = k.hull([[-2.3, 0.42, 0.06, 0.2, 0, -0.22], [-1.75, 0.66, 0.24, 0.36, 0, -0.16], [-0.8, 0.86, 0.44, 0.44, 0, -0.1], [1.2, 0.9, 0.42, 0.44, 0, -0.1], [1.9, 0.74, 0.28, 0.32, 0, -0.1]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  k.plate(core, [-2.0, -1.72], [-3, 3], { rise: 0.02, paint: 'accent' });
  // An armoured cab, only a slit to see out of, and the engine deck behind it.
  k.hull([[-1.32, 0.24, 0.04, 0.1, 0, 0.2], [-0.95, 0.36, 0.26, 0.1, 0, 0.26], [-0.2, 0.36, 0.28, 0.1, 0, 0.28], [0.2, 0.26, 0.12, 0.1, 0, 0.28]], { section: 'block', paint: (z, s) => (s > 1.4 || z < -0.95 ? 'body' : 'accent') });
  k.box([0.5, 0.07, 0.06], [0, 0.4, -1.03], { paint: 'glass', both: false, rot: [-0.55, 0, 0] });
  const deck = k.hull([[0.15, 0.4, 0.12, 0.1, 0, 0.3], [1.55, 0.44, 0.14, 0.1, 0, 0.28], [1.85, 0.36, 0.04, 0.1, 0, 0.24]], { section: 'block', paint: 'dark' });
  vents(k, deck, [0.4, 1.3], [-0.8, 0.8], 6);
  k.box([1.3, 0.09, 0.62], [0, 0.29, 1.6], { paint: 'accent', both: false, rot: [0.16, 0, 0] });
  k.box([1.1, 0.3, 0.3], [0, -0.1, 1.95], { paint: 'dark', both: false });
  k.detail(() => { for (const x of [0.16, 0.42]) k.box([0.16, 0.16, 0.08], [x, -0.1, 2.1], { paint: 'metal' }); });
  // The shoulders: a girder across, then the fist, its flank slabbed, its foot in the side's colour.
  k.box([0.7, 0.36, 1.5], [1.0, 0.0, 0.1], { paint: 'dark' });
  const fx = 1.52, fist = k.hull([[-1.5, 0.32, 0.4, 0.42, fx, 0.0], [-1.2, 0.48, 0.62, 0.62, fx, 0.0], [1.15, 0.52, 0.7, 0.68, fx, 0.0], [1.5, 0.46, 0.62, 0.6, fx, 0.0]], { section: 'block', both: true, ends: ['dark', 'dark'], paint: (z, s) => (s > 3.5 ? 'dark' : 'body') });
  k.plate(fist, [-0.86, 0.95], [2.1, 2.9], { rise: 0.06, lift: 0.06, both: true });
  k.plate(fist, [-1.16, -0.94], [-4, 4], { rise: 0.02, paint: 'accent', both: true });
  k.box([0.7, 0.14, 1.9], [fx, -0.68, 0.05], { paint: 'accent' });
  vents(k, fist, [0.1, 0.8], [-2.8, -2.2], 5, { both: true });
  // What the pauldron covers: a dark works, ribbed.
  k.box([0.76, 0.16, 1.9], [fx, 0.7, 0.1], { paint: 'dark' });
  k.detail(() => { for (let i = 0; i < 5; i++) k.box([0.8, 0.08, 0.1], [fx, 0.77, -0.6 + i * 0.34], { paint: 'metal' }); });
  const open = (s) => 1 - Math.max(s.brake, s.act);
  k.move([fx + 0.46, 0.62, 0], (s) => ({ turn: [0, 0, -0.2 * open(s)] }), () => {
    k.box([1.0, 0.12, 1.12], [fx, 0.86, -0.55], { cut: 0.04, nose: [0.86, 1] });
    k.box([1.04, 0.12, 1.2], [fx, 0.9, 0.62], { cut: 0.04, paint: 'accent' });
    k.box([0.12, 0.36, 2.2], [fx + 0.52, 0.7, 0.05], { cut: 0.04 });
  });
  for (const y of [0.33, -0.33]) k.bell([fx, y, 2.32], 0.34, 0.34, { ring: 'square', long: 1.5, collar: 'dark' });
  // Its main gun lies in a shelf grown out of each fist's flank, far enough out to be seen from behind; a lighter pair of the same in the glacis.
  k.hull([[-1.75, 0.1, 0.05, 0.1, 2.14, -0.24], [-1.1, 0.3, 0.17, 0.26, 2.14, -0.24], [0.1, 0.3, 0.17, 0.26, 2.14, -0.24], [0.8, 0.06, 0.05, 0.1, 2.02, -0.24]], { section: 'block', both: true });
  return {
    flame: 1.37, guns: [{ at: [2.38, -0.16, -1.95], u: 0.92 }, { at: [0.6, -0.4, -2.49], u: 0.5 }],
    secondary: [{ at: [0.66, 0.3, -0.35], u: 0.72, pair: true }, { at: [0, 0.42, 0.95], u: 0.85 }, { at: [0, -0.52, 1.3], u: 0.85, dir: -1 }],
    hardpoints: {
      unit: 1.14,
      shield: { tip: [1.1, 0.18, -0.3], edge: [[0.95, 0.18, -0.6], [1.1, 0.18, 0.6]], flank: { at: [2.4, 0, -0.1], h: 0.7, d: 1.3, yaw: 0 }, collar: { at: [0, -0.1, 1.55], hw: 0.95, hh: 0.5 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.66, 0.28, 1.0], dir: 1 })),
    },
  };
}

/**
 * The Tender: a tug. A tall cab all windows in front, then no hull at all but a frame with four fat tanks slung in it and
 * a crane folded along its back; two small engines low between the tanks. From behind: two big rounds, a gap, a crane.
 * Its own motion: the crane unfolds and reaches back to work while a module runs.
 */
function tendership(k) {
  // The cab, tall and blunt, glazed on three sides under a brow.
  const cab = k.hull([[-2.36, 0.44, 0.4, 0.42, 0, 0.0], [-2.2, 0.56, 0.56, 0.52, 0, 0.0], [-1.9, 0.62, 0.72, 0.54, 0, 0.0], [-0.95, 0.62, 0.72, 0.54, 0, 0.0], [-0.72, 0.5, 0.58, 0.46, 0, 0.0]], { section: 'block', paint: (z, s) => (s > 3.5 ? 'dark' : 'body') });
  k.plate(cab, [-2.3, -2.08], [2.2, 3.4], { rise: 0.02, paint: 'accent', both: true });
  k.hull([[-2.12, 0.34, 0.1, 0.1, 0, 0.72], [-1.84, 0.5, 0.42, 0.1, 0, 0.74], [-1.1, 0.5, 0.46, 0.1, 0, 0.74]], { section: 'block', paint: 'glass', ends: ['glass', 'dark'] });
  k.detail(() => { for (const x of [0.17, 0.49]) k.rod([x * 0.75, 0.82, -2.1], [x, 1.2, -1.83], 0.025, { paint: 'dark', both: true }); });
  k.box([1.14, 0.1, 1.0], [0, 1.24, -1.45], { paint: 'accent', both: false, nose: [0.84, 1] });
  k.box([0.98, 0.5, 0.36], [0, 0.96, -0.98], { both: false });
  k.detail(() => { k.rod([0.36, 1.28, -1.2], [0.36, 1.62, -1.12], 0.018, { r1: 0.01, paint: 'metal' }); k.box([0.16, 0.05, 0.08], [-0.3, 1.32, -1.75], { paint: 'lamp', both: false }); });
  // The frame: a keel, two long rails and hoops, everything hung on it.
  k.box([0.44, 0.4, 3.0], [0, -0.1, 0.75], { paint: 'dark', both: false });
  k.box([0.12, 0.12, 3.1], [0.34, 0.42, 0.72], { paint: 'dark' });
  for (const z of [-0.3, 0.62, 1.54]) {
    k.box([0.8, 0.09, 0.12], [0, 0.42, z], { paint: 'dark', both: false });
    k.rod([0.34, 0.42, z], [0.2, -0.2, z], 0.045, { both: true });
  }
  k.detail(() => { for (const z of [-0.3, 0.62]) k.rod([0.34, 0.42, z], [0.2, -0.16, z + 0.92], 0.03, { both: true, paint: 'metal' }); });
  // The tanks: two a side, one behind the other, banded, their ends domed.
  const tx = 1.06, ty = 0.06, R = 0.68;
  for (const [a, b] of [[-0.62, 0.68], [0.76, 2.06]]) {
    k.hull([[a, R * 0.3, R * 0.3, R * 0.3, tx, ty], [a + 0.1, R * 0.72, R * 0.72, R * 0.72, tx, ty], [a + 0.3, R, R, R, tx, ty], [b - 0.3, R, R, R, tx, ty], [b - 0.1, R * 0.72, R * 0.72, R * 0.72, tx, ty], [b, R * 0.3, R * 0.3, R * 0.3, tx, ty]], { section: 'round', both: true, paint: (z) => (z > 1.76 ? 'patch' : 'body') });
    for (const z of [a + 0.33, b - 0.42]) k.drum([tx, ty], [[z, R, R, 'dark'], [z, R + 0.045, R + 0.045, 'dark'], [z + 0.09, R + 0.045, R + 0.045, 'dark'], [z + 0.09, R, R, 'dark']], { seg: 24 });
    k.drum([tx, ty], [[(a + b) / 2 - 0.1, R, R, 'accent'], [(a + b) / 2 - 0.1, R + 0.015, R + 0.015, 'accent'], [(a + b) / 2 + 0.1, R + 0.015, R + 0.015, 'accent'], [(a + b) / 2 + 0.1, R, R, 'accent']], { seg: 24 });
  }
  k.drum([tx, ty], [[1.98, 0.3, 0.3, 'metal'], [2.05, 0.3, 0.3, 'metal'], [2.05, 0.14, 0.14, 'metal'], [2.14, 0.14, 0.14, 'metal'], [2.14, 0.001, 0.001, 'dark']], { seg: 16 }); // its valve
  k.detail(() => { k.rod([tx, ty, 2.12], [0.4, -0.1, 2.16], 0.05, { both: true, paint: 'metal' }); k.rod([tx + 0.5, ty - 0.5, -0.4], [tx + 0.5, ty - 0.5, 1.9], 0.05, { both: true, paint: 'metal' }); });
  // The engines, low at the centre, in one housing; they swivel further than most, tug that it is.
  k.box([0.44, 0.3, 0.9], [0.6, -0.2, 1.62], { paint: 'dark' }); // what holds it to the tanks
  k.box([0.98, 0.52, 0.7], [0, -0.12, 1.98], { paint: 'dark', both: false, nose: [0.7, 0.8] });
  k.bell([0.27, -0.14, 2.66], 0.25, 0.27, { ring: 'square', long: 1.4, lean: 0.34 });
  k.move([0.3, -0.46, 1.9], (s) => ({ turn: [0.9 * s.brake + 0.2 * s.pitch, 0, 0] }), () => k.box([0.5, 0.06, 0.66], [0.3, -0.46, 2.24], { paint: 'accent' })); // brake flaps, under them
  // The crane: a turntable aft of the cab, two booms and a claw, folded along the frame.
  k.drum([0, 0], [[0.46, 0.24, 0.24, 'accent'], [0.62, 0.24, 0.24, 'dark'], [0.62, 0.001, 0.001, 'dark']], { seg: 12, stand: [0, -0.12], both: false });
  k.move([0, 0.72, -0.12], (s) => ({ turn: [-0.75 * s.act, 0.35 * s.act * Math.sin((s.time ?? 0) * 2.2), 0] }), () => {
    k.box([0.24, 0.26, 0.3], [0, 0.74, -0.12], { paint: 'dark', both: false });
    k.box([0.15, 0.17, 1.86], [0, 0.78, 0.8], { paint: 'accent', both: false, tail: [0.75, 0.75] });
    k.detail(() => k.rod([0, 0.9, 0.02], [0, 0.88, 1.0], 0.035, { paint: 'metal' }));
    k.move([0, 0.8, 1.72], (s) => ({ turn: [1.15 * s.act, 0, 0] }), () => {
      k.box([0.24, 0.14, 0.2], [0, 0.86, 1.72], { paint: 'dark', both: false });
      k.box([0.11, 0.12, 1.3], [0, 0.96, 1.12], { paint: 'body', both: false, nose: [0.8, 0.8] });
      k.move([0, 0.96, 0.5], (s) => ({ turn: [0.8 * s.act, 0, 0] }), () => {
        k.box([0.17, 0.12, 0.14], [0, 0.96, 0.46], { paint: 'dark', both: false });
        k.rod([0.05, 0.96, 0.42], [0.09, 0.96, 0.16], 0.03, { paint: 'metal', both: true, r1: 0.015 });
      });
    });
  });
  return {
    flame: 1.37, guns: [{ at: [0.84, 0.94, -2.4], u: 0.72 }],
    secondary: [{ at: [tx, 0.72, 1.4], u: 0.8, pair: true, foot: 0.4, flare: 0.02, low: 0.6, run: 0.25 }, { at: [tx, 0.72, 0.04], u: 0.8, pair: true, foot: 0.4, flare: 0.02, low: 0.6, run: 0.25 }],
    hardpoints: {
      unit: 1.04,
      shield: { tip: [tx, 0.72, 0], edge: [[tx, 0.7, -0.3], [tx, 0.7, 1.9]], flank: { at: [1.74, 0.06, 0.7], h: 0.4, d: 1.2, yaw: 0 }, collar: { at: [0, 0.05, -0.6], hw: 0.6, hh: 0.66 } },
      module: [{ at: [-0.36, 0.48, 0.16], dir: 1 }, { at: [0.36, 0.48, 0.16], dir: 1 }, { at: [0, 1.29, -1.4], dir: 1 }],
    },
  };
}

/**
 * The Nightjar: a thin black boomerang, all flat faces, its back edge cut in teeth and its tips turned up. It has no
 * tail and hardly any fire: two slits on its back, set ahead of the edge. Its own motion: as it goes dark the baffles
 * come down over the slits.
 */
function nightjar(k) {
  const span = [[0, 0.02, -1.4, 0.74, 0.34], [0.34, 0.02, -1.12, 0.98, 0.32], [0.62, 0.015, -0.9, 1.16, 0.27], [1.14, 0, -0.46, 0.7, 0.18], [1.6, -0.02, -0.04, 0.98, 0.1], [1.9, -0.03, 0.26, 0.82, 0.05]];
  const skin = k.wing(span, { section: [[0, 0], [0.42, 1], [1, 0.1], [1, -0.1], [0.42, -0.6], [0, 0]], paint: (i, c, up) => (!up ? 'dark' : c > 0.42 && i < 2 ? 'patch' : 'body') });
  // Its body: a low faceted ridge, the glass let into it.
  k.hull([[-1.42, 0.03, 0.02, 0.02, 0, 0.02], [-0.7, 0.3, 0.26, 0.2, 0, 0.02], [0.1, 0.36, 0.34, 0.2, 0, 0.02], [0.92, 0.1, 0.07, 0.06, 0, 0.02]], { section: 'facet', paint: (z, s) => (s > 2 ? 'dark' : z > 0.1 ? 'patch' : 'body') });
  k.hull([[-0.86, 0.05, 0.02, 0.05, 0, 0.21], [-0.42, 0.135, 0.12, 0.05, 0, 0.26], [0.02, 0.1, 0.05, 0.05, 0, 0.34]], { section: 'facet', paint: 'glass' });
  // Thin lines of the side's colour along its front edge, and the tips.
  for (const [a, b] of [[0.72, 1.06], [1.2, 1.52]]) { const p = (x) => skin(x, 0.06, 1, 0.012); k.rod(p(a), p(b), 0.03, { paint: 'accent', both: true }); }
  k.fin([[0, 0.0], [0.42, 0.36], [0.42, 0.62], [0, 0.6]], 0.045, [1.86, -0.03, 0.24], 0.62, { paint: 'accent', edge: 'body' });
  // The slits: a flat mouth on its back either side, ahead of the edge, and the trough their gas cools in.
  k.hull([[-0.25, 0.1, 0.03, 0.02, 0.6, 0.14], [0.05, 0.3, 0.1, 0.06, 0.6, 0.12], [0.5, 0.31, 0.105, 0.09, 0.6, 0.12]], { section: 'block', both: true, ends: ['body', 'dark'] });
  k.bell([0.6, 0.12, 0.8], 0.27, 0.08, { ring: 'slot', long: 2.4, depth: 1.5, lean: 0.06, open: 0.2, collar: 'dark' });
  k.move([0.6, 0.23, 0.5], (s) => ({ turn: [0.6 * s.act - 0.08 * s.boost, 0, 0] }), () => k.box([0.66, 0.035, 0.44], [0.6, 0.235, 0.72], { paint: 'patch', cut: 0.012 }));
  // The teeth of its back edge answer the stick; split flaps at the tips are its brakes.
  flap(k, [[0.76, 0.0, 1.0, 1.24, 0.05], [1.06, 0.0, 0.76, 0.98, 0.05]], (s) => -0.5 * s.pitch - 0.3 * s.roll, { paint: 'accent' });
  for (const up of [1, -1]) flap(k, [[1.24, -0.005 + up * 0.012, 0.72, 0.98, 0.03], [1.62, -0.02 + up * 0.012, 0.92, 1.14, 0.03]], (s) => -0.45 * s.roll - up * 0.8 * s.brake, { paint: up > 0 ? 'patch' : 'dark' });
  return {
    flame: 0.91, guns: [{ at: [0.78, 0.13, -1.2], u: 0.5 }],
    secondary: [{ at: skin(1.24, 0.5), u: 0.46, pair: true, low: 0.6 }, { at: [0, 0.25, 0.42], u: 0.46, low: 0.6 }],
    hardpoints: {
      unit: 0.56,
      shield: { tip: skin(1.4, 0.45), edge: [skin(0.85, 0.12), skin(1.6, 0.12)], flank: { at: [0.42, 0.05, -0.3], h: 0.14, d: 0.5, yaw: 0.5 }, collar: { at: [0, 0.04, 0.4], hw: 0.34, hh: 0.26 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.36, 0.13, -0.42], dir: 1 })),
    },
  };
}

/**
 * The Mattock: a pick. A head set crosswise at the end of a long haft, its two blades swept down and forward, and on the
 * haft open racks down both flanks with a bay for each of its four secondaries; two heavy square engines between them.
 * Its own motion: the racks swing out from the hull to fire and their outer doors drop.
 */
function mattock(k) {
  const haft = k.hull([[-2.5, 0.34, 0.3, 0.3, 0, 0], [-1.6, 0.44, 0.38, 0.4, 0, 0], [2.4, 0.5, 0.42, 0.44, 0, 0], [2.95, 0.46, 0.36, 0.4, 0, 0]], { section: 'block', paint: (z, s) => (s > 3.5 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  // The head: an eye round the haft, and the blades, thick at the eye and drawn to an edge.
  k.box([0.98, 0.94, 0.9], [0, 0.05, -2.62], { both: false, nose: [0.72, 0.62], paint: (z) => (z < -2.9 ? 'dark' : 'accent'), cuts: [-2.88] });
  k.wing([[0.36, 0.2, -3.02, -2.1, 0.5], [1.05, 0.3, -3.0, -2.2, 0.36], [1.56, 0.2, -3.06, -2.44, 0.2], [1.86, 0.0, -3.14, -2.74, 0.07]], { paint: (i, c) => (i === 2 || c < 0.2 ? 'metal' : i === 1 ? 'accent' : 'body'), section: [[0, 0], [0.24, 0.85], [0.7, 1], [1, 0.62], [1, -0.62], [0.7, -1], [0.24, -0.85], [0, 0]] });
  k.box([0.34, 0.26, 0.4], [0, 0.44, -2.45], { paint: 'dark', both: false });
  canopy(k, [[-2.3, 0.1, 0.05, 0.1, 0, 0.36], [-1.95, 0.24, 0.24, 0.1, 0, 0.38], [-1.5, 0.24, 0.24, 0.1, 0, 0.4], [-1.1, 0.12, 0.08, 0.1, 0, 0.42]], [-1.98, -1.55], { section: 'block' });
  // Down its back: a feed track between the racks.
  const spine = k.hull([[-1.05, 0.2, 0.14, 0.1, 0, 0.42], [2.1, 0.22, 0.16, 0.1, 0, 0.44], [2.5, 0.14, 0.06, 0.1, 0, 0.42]], { section: 'block', paint: 'dark' });
  k.detail(() => { for (let i = 0; i < 9; i++) k.plate(spine, [-0.8 + i * 0.32, -0.68 + i * 0.32], [-0.9, 0.9], { rise: 0.03, paint: 'metal' }); });
  k.plate(haft, [2.5, 2.7], [-3, 3], { rise: 0.02, paint: 'accent' });
  // The racks: a tray on two arms either side, end frames and a middle one, and an outer door over each bay.
  for (const z of [-0.55, 1.35]) k.box([0.5, 0.2, 0.3], [0.62, -0.04, z], { paint: 'dark' });
  const rx = 0.98, ry = -0.24;
  let rack;
  k.move([0.6, ry, 2.0], (s) => ({ turn: [0, -0.1 * s.act, 0], slide: [0.14 * s.act, 0, 0] }), (part) => {
    rack = part;
    k.box([0.8, 0.12, 3.4], [rx, ry, 0.3], { paint: 'dark' });
    k.box([0.82, 0.32, 0.16], [rx, ry + 0.08, 2.0], { paint: 'accent' });
    for (const z of [-1.4, 0.3, 2.0]) { for (const x of [0.36, -0.36]) k.box([0.13, 0.66, 0.24], [rx + x, ry + 0.33, z]); k.box([0.86, 0.13, 0.26], [rx, ry + 0.68, z], { paint: z > 1 ? 'accent' : 'body' }); }
    k.move([rx + 0.42, ry + 0.02, 0.3], (s) => ({ turn: [0, 0, -1.9 * s.act] }), () => { for (const z of [-0.55, 1.15]) k.box([0.06, 0.44, 1.5], [rx + 0.42, ry + 0.27, z]); });
  });
  // The stern: two square bells under a lintel, brake doors on the haft's flanks.
  k.box([1.1, 0.8, 0.5], [0, -0.02, 2.9], { paint: 'dark', both: false });
  k.bell([0.29, -0.06, 3.52], 0.27, 0.31, { ring: 'square', long: 1.35, lean: 0.14 });
  k.box([1.2, 0.12, 0.8], [0, 0.4, 3.02], { both: false, rot: [0.1, 0, 0] });
  k.move([0.3, 0.46, 2.72], (s) => ({ turn: [-0.95 * s.brake - 0.15 * s.pitch, 0, 0] }), () => k.box([0.5, 0.06, 0.62], [0.29, 0.48, 3.03], { paint: 'accent', rot: [0.1, 0, 0] }));
  return {
    flame: 1.48, guns: [{ at: [0.72, 0.44, -3.1], u: 0.74 }],
    secondary: [[1, 1.15], [-1, 1.15], [1, -0.55], [-1, -0.55]].map(([s, z]) => ({ at: [s * rx, ry + 0.06, z], u: 0.86, on: rack, seat: 'none' })),
    hardpoints: {
      unit: 0.95,
      shield: { tip: [0.8, 0.28, -2.6], edge: [[0.5, 0.2, -3.0], [1.3, 0.0, -3.1]], flank: { at: [1.35, ry, 0.3], h: 0.5, d: 1.4, yaw: 0 }, collar: { at: [0, 0, 2.3], hw: 0.54, hh: 0.48 } },
      module: [{ at: [0, 0.6, 1.5], dir: 1 }],
    },
  };
}

/**
 * The Shepherd, the Compact's carrier: two hulls with a flat deck between them, its pack parked in six berths along it, a
 * tall island on one side, and at its stern an open hangar with guide lights, its fires out in the hulls either side.
 * Its own motion: the deck's two doors open and the lift brings its hounds up.
 */
function shepherd(k) {
  const hx = 1.16, hull = k.hull([[-2.86, 0.06, 0.05, 0.12, hx - 0.12, -0.12], [-2.4, 0.22, 0.2, 0.28, hx - 0.06, -0.1], [-1.5, 0.38, 0.34, 0.4, hx, -0.06], [1.9, 0.44, 0.36, 0.44, hx, -0.06], [2.2, 0.4, 0.32, 0.4, hx, -0.06]], { section: 'belt', both: true, paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  k.plate(hull, [-2.1, -1.86], [-3, 4], { rise: 0.015, paint: 'accent', both: true });
  k.plate(hull, [-1.3, 1.6], [3.3, 3.9], { rise: 0.02, paint: 'accent', both: true });
  k.detail(() => k.plate(hull, [-0.2, 1.1], [2.2, 2.85], { rise: 0.02, paint: 'patch', both: true }));
  // The deck between them: a slab, its edge lines, the bow ramp.
  k.box([1.62, 0.16, 3.4], [0, 0.17, 0.4], { both: false, paint: 'dark', nose: [0.92, 1], cut: 0.03 });
  k.box([0.56, 0.1, 1.2], [0, 0.12, -1.85], { both: false, nose: [0.4, 0.6], rot: [-0.06, 0, 0] });
  k.box([0.03, 0.02, 3.2], [0.3, 0.255, 0.4], { paint: 'accent', cut: 0 });
  k.box([1.3, 0.34, 2.9], [0, -0.1, 0.4], { both: false, paint: 'dark', nose: [0.8, 0.7] });
  // The hangar's mouth at the stern: a frame, dark inside, two lines of lights leading in.
  k.box([1.5, 0.12, 0.5], [0, 0.3, 2.1], { both: false, paint: 'accent' });
  k.box([1.5, 0.12, 0.7], [0, -0.42, 2.0], { both: false });
  k.box([1.4, 0.56, 0.1], [0, -0.06, 1.82], { both: false, paint: 'dark' });
  k.detail(() => { for (const x of [0.22, 0.6]) k.box([0.07, 0.52, 0.06], [x, -0.06, 1.89], { paint: 'metal' }); k.box([0.4, 0.03, 0.04], [0.32, 0.2, 1.92], { paint: 'lamp', cut: 0 }); });
  k.box([0.1, 0.66, 0.6], [0.72, -0.06, 2.08]);
  k.detail(() => { for (const dz of [0, 1, 2]) k.box([0.03, 0.015, 0.09], [0.28, -0.345, 1.92 + dz * 0.17], { paint: 'lamp', cut: 0 }); });
  k.move([0, -0.36, 2.34], (s) => ({ turn: [0.5 * s.act + 0.7 * s.brake, 0, 0] }), () => k.box([1.3, 0.05, 0.4], [0, -0.38, 2.52], { both: false, paint: 'dark', cut: 0.015 })); // its sill, let down
  // The pack: three berths a side.
  const hound = (x, y, z) => {
    k.hull([[z - 0.3, 0.02, 0.02, 0.02, x, y], [z - 0.08, 0.075, 0.06, 0.05, x, y], [z + 0.2, 0.07, 0.05, 0.05, x, y]], { section: 'facet', both: true, ends: ['body', 'dark'] });
    k.box([0.3, 0.02, 0.16], [x, y, z + 0.08], { paint: 'accent', nose: [0.5, 1], cut: 0.006 });
  };
  for (const z of [-0.86, -0.14, 0.58]) { k.box([0.4, 0.05, 0.62], [0.56, 0.27, z], { paint: 'metal', cut: 0.012 }); hound(0.56, 0.36, z); }
  hound(0.4, -0.27, 2.08); // two waiting in the mouth
  // The lift and its two doors, amidships aft; under them two more hounds ride up.
  k.box([0.92, 0.03, 0.8], [0, 0.252, 1.35], { both: false, paint: 'soot', cut: 0 });
  k.move([0, 0.2, 1.35], (s) => ({ slide: [0, 0.2 * s.act, 0] }), () => { k.box([0.8, 0.04, 0.7], [0, 0.17, 1.35], { both: false, paint: 'metal' }); hound(0.2, 0.235, 1.36); });
  k.move([0.46, 0.27, 1.35], (s) => ({ turn: [0, 0, -1.9 * s.act] }), () => k.box([0.46, 0.035, 0.8], [0.23, 0.285, 1.35], { paint: 'accent', cut: 0.01 }));
  // The island, on the right: a step, a bridge with its windows, a mast with a dish that turns to face as it calls.
  k.box([0.42, 0.34, 1.3], [hx + 0.06, 0.42, 0.75], { both: false, nose: [0.8, 0.7] });
  k.box([0.36, 0.3, 0.7], [hx + 0.06, 0.72, 0.72], { both: false, nose: [0.85, 0.9] });
  k.box([0.38, 0.07, 0.5], [hx + 0.06, 0.78, 0.6], { both: false, paint: 'glass', nose: [0.85, 1] });
  k.box([0.44, 0.05, 0.8], [hx + 0.06, 0.89, 0.74], { both: false, paint: 'accent' });
  k.rod([hx + 0.06, 0.9, 0.95], [hx + 0.06, 1.2, 0.98], 0.03, { paint: 'dark' });
  k.move([hx + 0.06, 1.2, 0.98], (s) => ({ turn: [0, 1.3 * s.act, 0] }), () => k.box([0.52, 0.12, 0.05], [hx + 0.06, 1.2, 0.98], { both: false, paint: 'metal' }));
  // The fires: two small ones side by side in each hull. Elevons outboard of them.
  for (const dx of [-0.19, 0.19]) k.bell([hx + dx, -0.09, 2.78], 0.185, 0.25, { ring: 'square', long: 1.5 });
  k.box([0.86, 0.1, 0.5], [hx, 0.24, 2.3], { rot: [0.08, 0, 0] });
  flap(k, [[1.56, -0.05, 1.5, 2.1, 0.08], [1.78, -0.05, 1.7, 2.1, 0.05]], (s) => -0.4 * s.pitch - 0.4 * s.roll, { paint: 'accent' });
  return {
    flame: 1.26, guns: [{ at: [0.58, 0.14, -2.78], u: 0.74 }],
    secondary: [{ at: [hx, 0.27, -0.72], u: 0.78, pair: true, low: 0.6 }, { at: [0, 0.25, -0.62], u: 0.62, low: 0.6 }],
    hardpoints: {
      unit: 1.17,
      shield: { tip: [hx, 0.28, -1.2], edge: [[hx, 0.26, -1.5], [hx, 0.3, 0]], flank: { at: [hx + 0.46, 0.0, 0.2], h: 0.34, d: 1.3, yaw: 0 }, collar: { at: [0, 0, 1.7], hw: 1.5, hh: 0.5 } },
      module: [0.45, 1.3].map((z) => ({ at: [-hx, 0.29, z], dir: 1 })),
    },
  };
}

/** The swallow as the Wayfarer: the same bird grown up, a broad round cabin, a thick tail, its guns in its shoulders. */
function swallowWayfarer(k) {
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
  for (const up of [1, -1]) k.move([0, up * 0.2, 1.36], (s) => ({ turn: [-up * (0.7 * s.brake + 0.1 * s.boost) - 0.2 * s.pitch, 0, 0] }), () => k.box([1.84, 0.05, 0.58], [0, up * 0.205, 1.65], { both: false, paint: up > 0 ? 'body' : 'dark', cut: 0.018, tail: [0.94, 1] }));
  k.fin([[0, 0], [0.5, 0.5], [0.5, 0.84], [0, 0.76]], 0.09, [0.92, 0.12, 0.9], 0.24, { paint: 'body' });
  k.move([0.98, 0.3, 1.64], (s) => ({ turn: [0, 0.4 * s.yaw, 0] }), () => k.fin([[0.05, 0.76], [0.49, 0.85], [0.49, 1.04], [0.05, 0.98]], 0.07, [0.92, 0.12, 0.9], 0.24, { paint: 'accent' }));
  k.move([0.38, -0.14, -1.5], (s) => ({ turn: [-0.3 * s.pitch + 0.5 * s.brake, 0.4 - 0.8 * Math.max(0, s.speed * 0.5 + s.boost * 0.5 - s.brake), 0] }), () => k.wing([[0.26, -0.13, -1.8, -1.22, 0.12], [1.08, -0.18, -1.38, -1.08, 0.05]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body') }), { name: 'canard', far: true });
  return {
    flame: 1.13, guns: [{ at: [1.0, 0.15, -0.84], u: 0.7 }],
    secondary: [{ at: tail(1.48, 0.42), u: 0.54, pair: true, low: 0.75, flare: 0.06 }, { at: [0, 0.35, 0.68], u: 0.6 }, { at: [0, -0.32, 0.35], u: 0.6, dir: -1 }],
    hardpoints: { unit: 0.75, shield: { tip: tail(1.6, 0.5), edge: [tail(0.7, 0.12), tail(1.5, 0.12)], flank: { at: [0.5, 0, 0.3], h: 0.3, d: 0.5, yaw: 0 }, collar: { at: [0, 0, 0.9], hw: 0.5, hh: 0.36 } }, module: [-1, 1].map((s) => ({ at: [s * 0.6, 0.2, 0.6], dir: 1 })) },
  };
}

/** The fork, bigger: `r` its engine's girth, `px` how far out its spars stand, `w` and `h` how much thicker and deeper they are. */
function forkAs(k, { r, px, w, h, z, slab = false, guns, secondary, flame, unit }) {
  const sec = slab ? 'block' : 'round', soft = slab ? {} : { smooth: true, steps: 4 }, lean = slab ? 0.16 : 0.3;
  const body = k.hull([[-1.62 * z, r * 0.3, r * 0.2, r * 0.24, 0, -0.08], [-1.42 * z, r * 0.52, r * 0.4, r * 0.44, 0, -0.06], [-0.4 * z, r * 0.86, r * 0.8, r * 0.76, 0, 0], [0.7 * z, r, r, r * 0.94, 0, 0], [1.5 * z, r, r, r, 0, 0]], { section: sec, ...soft, paint: (zz, s) => (zz < -1.42 * z || Math.abs(s) > (slab ? 3.5 : 5) ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  k.plate(body, [-1.3 * z, -1.1 * z], [-3, 3], { rise: 0.012, paint: 'accent' });
  if (slab) { k.hull([[-1.0, 0.24, 0.04, 0.1, 0, r * 0.66], [-0.66, 0.36, 0.24, 0.1, 0, r * 0.72], [0.0, 0.36, 0.24, 0.1, 0, r * 0.8], [0.4, 0.26, 0.08, 0.1, 0, r * 0.86]], { section: 'block', paint: (zz, s) => (s > 1.4 || zz < -0.66 ? 'body' : 'accent') }); k.box([0.5, 0.07, 0.06], [0, r * 0.66 + 0.18, -0.76], { paint: 'glass', both: false, rot: [-0.55, 0, 0] }); }
  else canopy(k, [[-1.12, 0.1, 0.05, 0.1, 0, 0.18], [-0.72, 0.25, 0.25, 0.12, 0, 0.24], [-0.2, 0.28, 0.31, 0.12, 0, 0.3], [0.35, 0.18, 0.15, 0.12, 0, 0.38]], [-0.74, -0.22]);
  for (const a of [0.62 * z, 1.18 * z]) k.plate(body, [a, a + 0.09], [-8, 8], { rise: 0.014, paint: 'dark' });
  const ring = slab ? { ring: 'square' } : { seg: 24, vanes: [0.52, 1.57, 2.62, 3.67, 4.71, 5.76] }, e = 1.5 * z;
  k.drum([0, 0], [[e - 0.2, r, r, 'dark'], [e - 0.14, r * 1.12, r * 1.12, 'dark'], [e + 0.14, r * 1.12, r * 1.12, 'dark'], [e + 0.2, r, r, 'dark']], { both: false, ...(slab && { ring: 'square' }) });
  k.bell([0, 0, e + r * 1.7], r * 1.08, r * 1.08, { both: false, long: 1.3, depth: 1, collar: 'dark', ...ring });
  k.wing([[r * 0.6, 0, -0.2, 1.3 * z, 0.24 * w], [px - 0.22, 0, 0, 1.25 * z, 0.2 * w]], { paint: (i, c) => (c < 0.2 ? 'dark' : 'body') });
  let arm;
  k.move([px - 0.24, 0, 0.75], (s) => ({ slide: [0.12 * s.brake - 0.17 * Math.max(0, s.speed * 0.4 + s.boost * 0.6 - s.brake), 0, 0], turn: [-0.05 * s.roll, 0.07 * s.brake, 0] }), (part) => {
    arm = part;
    k.wing([[px - 0.34, 0, 0.1, 1.15 * z, 0.14 * w], [px, 0, 0.1, 1.15 * z, 0.14 * w]], { paint: 'dark' });
    const spar = k.hull([[-1.62, 0.14, 0.14, 0.14, -0.05], [-1.15, 0.17, 0.2, 0.2, -0.03], [-0.4, 0.17, 0.27, 0.27, 0], [0.8, 0.155, 0.32, 0.33, 0], [1.55, 0.11, 0.42, 0.42, 0], [1.9, 0.06, 0.44, 0.46, 0]].map(([zz, a, t, b, dy]) => [zz * z, a * w, t * h, b * h, px, dy]),
      { section: [[0, 1], [0.35, 0.96], [1, slab ? 0.6 : 0.3], [1, slab ? -0.6 : -0.3], [0.35, -0.96], [0, -1]], rot: [0, 0, lean], pivot: [px, 0, 0], both: true, paint: (zz) => (zz > 1.55 * z ? 'accent' : 'body'), ends: ['dark', 'accent'] });
    k.plate(spar, [-0.1, 0.75], [1.2, 2.8], { rise: slab ? 0.05 : 0.012, paint: slab ? 'dark' : 'patch', both: slab || 'left' });
    k.plate(spar, [-0.98 * z, -0.84 * z], [0, 5], { rise: 0.012, paint: 'accent', both: true });
    k.detail(() => k.plate(spar, [1.0 * z, 1.4 * z], [2.1, 2.9], { rise: 0.012, paint: 'dark', both: true }));
    k.move([px, 0, 1.7 * z], (s) => ({ turn: [-0.35 * s.pitch - 0.3 * s.roll, 0.5 * s.brake + 0.2 * s.yaw, 0] }), () => k.wing([[px + 0.1 * w, 0.02, 0.7 * z, 1.5 * z, 0.12 * w], [px + 0.1 * w + 0.78, -0.1, 1.2 * z, 1.6 * z, 0.05 * w]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body') }));
  }, { name: 'spar', far: true });
  const top = (zz, y) => [px - Math.sin(lean) * y, Math.cos(lean) * y, zz];
  return {
    flame, guns: guns(arm), secondary: secondary(arm, top),
    hardpoints: { unit, shield: { tip: top(-0.4, 0.27 * h), edge: [top(-1.2, 0.2 * h), top(0.6, 0.3 * h)], flank: { at: [px + 0.16 * w, 0, 0.2], h: 0.3, d: 0.6, yaw: 0 }, collar: { at: [0, 0, 1.0], hw: r, hh: r } }, module: [-1, 1].map((s) => ({ at: [s * (r + 0.1), 0.12 * w, 0.7], dir: 1 })) },
  };
}
const forkWayfarer = (k) => forkAs(k, {
  r: 0.5, px: 1.16, w: 1.5, h: 1.3, z: 1.02, flame: 1.13, unit: 0.75,
  guns: (on) => [{ at: [1.16, -0.05, -2.2], u: 0.64, on }],
  secondary: (on, top) => [{ at: top(0.35, 0.36), u: 0.54, pair: true, on, foot: 0.5, flare: 0.02 }, { at: [0, 0.45, 0.86], u: 0.6, foot: 0.4 }, { at: [0, -0.46, 0.6], u: 0.6, dir: -1, foot: 0.4 }],
});
const forkGunship = (k) => forkAs(k, {
  r: 0.76, px: 1.62, w: 2.7, h: 2.0, z: 1.2, slab: true, flame: 1.37, unit: 1.14,
  guns: (on) => [{ at: [1.62, -0.05, -2.62], u: 0.95, on }, { at: [0.44, -0.3, -2.1], u: 0.46 }],
  secondary: (on, top) => [{ at: top(0.3, 0.54), u: 0.78, pair: true, on, foot: 0.5, flare: 0.02 }, { at: [0, 0.74, 0.92], u: 0.85 }, { at: [0, -0.72, 0.6], u: 0.85, dir: -1 }],
});

/** What the owner is choosing from beside DRAW, by name; whatever is not taken is deleted. */
export const TRIES = { fork, swallow, swallowWayfarer, forkWayfarer, forkGunship };
export const DRAW = { wayfarer, interceptor, gunship, tendership, nightjar, mattock, shepherd, ironclad };
