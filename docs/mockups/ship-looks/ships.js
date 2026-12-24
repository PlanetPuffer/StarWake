// The player's ships, redrawn (docs/superpowers/specs/2026-12-23-ship-looks-design.md). Each is `draw(k)`: what it puts
// into a kit (kit.js), at its size in the game (the middle of its ROLE_RADIUS), returning its `hardpoints` (where its
// guns and what is fitted sit, as gen/hardware.js reads them). Its muzzles and gun mounts stand where today's do.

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
  // The gun, in a housing through the wing; the barrel runs back as it fires.
  k.hull([[-0.52, 0.07, 0.07, 0.07, 2.11, -0.08], [-0.36, 0.125, 0.12, 0.12, 2.11, -0.08], [0.55, 0.125, 0.12, 0.12, 2.11, -0.08], [1.05, 0.05, 0.05, 0.05, 2.11, -0.06]], { section: 'block', both: true, paint: (z) => (z < -0.36 ? 'dark' : 'body') });
  k.move([2.11, -0.08, -0.4], (s) => ({ slide: [0, 0, 0.16 * s.kick] }), () => k.gun([2.11, -0.08, -0.66], 0.6, 0.052));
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
  });
  k.detail(() => {
    k.box([0.14, 0.1, 0.34], [bx, top, 1.44], { paint: 'dark' }); // the tailplane's hinges
    k.rod([-0.3, 0.36, 0.1], [-0.34, 0.86, 0.28], 0.014, { r1: 0.006, paint: 'metal' }); // its aerial, on one side only
  });
  const unit = 0.75;
  return {
    flame: 1.13, muzzles: [[2.11, -0.08, -0.66]],
    hardpoints: {
      guns: [{ at: [2.11, -0.08, 0.08], len: 1.42, r: 0.048, rings: 3 }], unit,
      secondary: [{ at: outer(1.62, 0.45, -1), mirror: true, dir: -1 }, { at: [0, 0.54, 0.4], dir: 1 }, { at: [0, -0.5, 0.2], dir: -1 }],
      shield: { tip: outer(1.86, 0.45), edge: [outer(1.3, 0.12), outer(1.95, 0.12)], flank: { at: [0.5, 0, 0.1], h: 0.3, d: 0.5, yaw: 0 }, collar: { at: [0, 0, 0.92], hw: 0.5, hh: 0.42 } },
      module: [-1, 1].map((s) => ({ at: [s * bx, by + 0.38, 0.7], dir: 1 })),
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
  // The chin guns, in a dark housing under the bow.
  k.box([0.26, 0.26, 1.0], [0.4, -0.4, -2.75], { paint: 'dark', nose: [0.7, 0.7] });
  k.move([0.4, -0.39, -3.0], (s) => ({ slide: [0, 0, 0.2 * s.kick] }), () => k.gun([0.4, -0.39, -3.66], 0.8, 0.075));
  const unit = 1.35;
  return {
    flame: 1.56, muzzles: [[0.4, -0.39, -3.66]],
    hardpoints: {
      guns: [{ at: [0.4, -0.39, -2.88], len: 1.5, r: 0.08, rings: 3 }], unit,
      secondary: [{ at: [0.42, -0.5, -1.7], mirror: true, dir: -1 }, { at: [0, 0.7, -0.9], dir: 1 }, { at: [0, -0.54, 0.9], dir: -1 }],
      shield: { tip: [0.8, 0.44, 2.2], edge: [[0.78, 0.44, 2.0], [0.8, 0.44, 2.5]], flank: { at: [0.8, 0.12, -2.0], h: 0.34, d: 0.9, yaw: 0.17 }, collar: { at: [0, 0, 2.42], hw: 1.0, hh: 0.56 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.36, 0.7, 0.2], dir: 1 })),
    },
  };
}

/**
 * The Interceptor: an arrow. A lance of a nose over its two guns, one engine as wide as the ship behind it, and three
 * blades set round that like an arrow's feathers, so from behind it is a three-pointed star round one fire. Its own
 * motion: the two lower blades, its wings, draw back as it gathers speed and spread again to turn and brake.
 */
function interceptor(k) {
  const body = k.hull([[-1.3, 0.13, 0.13, 0.05, 0, 0.0], [-0.9, 0.19, 0.2, 0.15, 0, 0.01], [-0.2, 0.27, 0.27, 0.22, 0, 0.02], [0.6, 0.36, 0.33, 0.32, 0, 0], [1.15, 0.43, 0.41, 0.41, 0, 0], [1.75, 0.45, 0.45, 0.45, 0, 0]],
    { section: 'fold', paint: (z, s) => (s > 4 ? 'dark' : 'body'), cuts: [0.9], ends: ['dark', 'dark'] });
  // The lance, and under it the guns' trough.
  k.hull([[-2.36, 0.012, 0.012, 0.012, 0, 0.05], [-1.95, 0.035, 0.035, 0.03, 0, 0.05], [-1.9, 0.055, 0.055, 0.045, 0, 0.05], [-1.2, 0.115, 0.1, 0.05, 0, 0.03]], { section: 'facet', paint: (z) => (z < -1.9 ? 'metal' : 'accent') });
  k.box([0.3, 0.12, 0.9], [0, -0.15, -0.62], { paint: 'dark', both: false, nose: [0.75, 0.6] });
  k.move([0.07, -0.09, -1], (s) => ({ slide: [0, 0, 0.12 * s.kick] }), () => k.gun([0.07, -0.09, -1.24], 0.6, 0.042));
  canopy(k, [[-0.95, 0.06, 0.03, 0.08, 0, 0.18], [-0.6, 0.16, 0.18, 0.1, 0, 0.21], [-0.2, 0.17, 0.19, 0.1, 0, 0.25], [0.35, 0.07, 0.07, 0.1, 0, 0.32]], [-0.58], { w: 0.028 });
  // Intakes: two dark mouths at its shoulders, their trunks running back into the engine.
  k.hull([[-0.42, 0.09, 0.15, 0.13, 0.36, 0.0], [-0.3, 0.12, 0.17, 0.16, 0.37, 0.0], [0.6, 0.13, 0.2, 0.2, 0.38, 0], [1.2, 0.08, 0.14, 0.14, 0.38, 0]], { section: 'block', both: true, ends: ['soot', 'body'], paint: (z) => (z < -0.3 ? 'accent' : 'body') });
  // The engine: a cowl ring in the side's colour, a deep round bell.
  k.plate(body, [0.72, 0.86], [-6, 6], { rise: 0.015, paint: 'dark' });
  k.drum([0, 0], [[1.02, 0.44, 0.44, 'accent'], [1.05, 0.475, 0.475, 'accent'], [1.34, 0.49, 0.49, 'dark'], [1.36, 0.46, 0.46, 'dark']], { both: false });
  k.bell([0, 0, 2.3], 0.5, 0.5, { both: false, long: 1.05, depth: 0.85, seg: 24, vanes: [0.52, 1.57, 2.62, 3.67, 4.71, 5.76] });
  // The feathers: a fin on top with its rudder, and the two wings below it, their roots in shoes that let them swing.
  k.fin([[0.0, 0.0], [0.5, 0.63], [0.5, 1.32], [0.0, 1.0]], 0.075, [0, 0.36, 0.78], 0, { both: false, paint: 'body' });
  k.fin([[0.5, 0.63], [0.76, 0.92], [0.76, 1.32], [0.5, 1.32]], 0.085, [0, 0.36, 0.78], 0, { both: false, paint: 'accent' });
  k.move([0, 0.6, 1.8], (s) => ({ turn: [0, 0.45 * s.yaw, 0] }), () => k.fin([[0.06, 1.02], [0.5, 1.28], [0.5, 1.46], [0.06, 1.3]], 0.05, [0, 0.36, 0.78], 0, { both: false, paint: 'dark' }));
  k.box([0.2, 0.16, 1.0], [0.42, -0.2, 0.85], { paint: 'dark', nose: [0.6, 0.6], rot: [0, 0, -0.35] });
  const cant = { rot: [0, 0, -0.4], pivot: [0.36, -0.16, 0] };
  k.move([0.44, -0.2, 0.62], (s) => ({ turn: [-0.3 * s.roll - 0.18 * s.pitch, 0.2 - 0.34 * Math.max(0, s.speed * 0.6 + s.boost * 0.4 - 0.7 * s.brake), 0] }), () => {
    k.wing([[0.36, -0.16, 0.08, 1.3, 0.13], [1.3, -0.16, 0.86, 1.62, 0.075], [1.46, -0.16, 1.02, 1.62, 0.05]], { ...cant, paint: (i, c) => (i === 1 ? 'accent' : c < 0.2 ? 'dark' : 'body') });
    k.detail(() => k.wing([[0.62, -0.09, 0.62, 1.2, 0.03], [1.14, -0.11, 0.98, 1.34, 0.03]], { ...cant, paint: 'patch' }));
  });
  // Brake flaps on the cowl's flanks.
  k.move([0.42, 0.14, 0.98], (s) => ({ turn: [0, 0.85 * s.brake, 0] }), () => k.box([0.05, 0.2, 0.56], [0.47, 0.14, 1.26], { paint: 'patch', cut: 0.015 }));
  const w = (x, z, up) => [x, -0.16 - (x - 0.36) * 0.42 + up * 0.05, z];
  return {
    flame: 1, muzzles: [[0.07, -0.09, -1.24]],
    hardpoints: {
      guns: [{ at: [0.07, -0.09, -0.8], len: 0.87, r: 0.03, rings: 2 }], unit: 0.49,
      secondary: [{ at: w(0.78, 0.9, -1), mirror: true, dir: -1 }, { at: [0, 0.36, 0.35], dir: 1 }, { at: [0, -0.3, 0.45], dir: -1 }],
      shield: { tip: w(1.05, 1.05, 1), edge: [w(0.6, 0.4, 1), w(1.25, 0.9, 1)], flank: { at: [0.5, 0, 0.3], h: 0.22, d: 0.6, yaw: 0 }, collar: { at: [0, 0, 0.8], hw: 0.42, hh: 0.4 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.24, 0.36, 0.62], dir: 1 })),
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
  k.hull([[-1.32, 0.24, 0.04, 0.1, 0, 0.2], [-0.95, 0.36, 0.26, 0.1, 0, 0.26], [-0.2, 0.36, 0.28, 0.1, 0, 0.28], [0.2, 0.26, 0.12, 0.1, 0, 0.28]], { section: 'block' });
  k.box([0.5, 0.07, 0.06], [0, 0.4, -1.03], { paint: 'glass', both: false, rot: [-0.55, 0, 0] });
  const deck = k.hull([[0.15, 0.4, 0.12, 0.1, 0, 0.3], [1.55, 0.44, 0.14, 0.1, 0, 0.28], [1.85, 0.36, 0.04, 0.1, 0, 0.24]], { section: 'block', paint: 'dark' });
  vents(k, deck, [0.4, 1.3], [-0.8, 0.8], 6);
  k.box([1.1, 0.3, 0.3], [0, -0.1, 1.95], { paint: 'dark', both: false });
  k.detail(() => { for (const x of [0.16, 0.42]) k.box([0.16, 0.16, 0.08], [x, -0.1, 2.1], { paint: 'metal' }); });
  // The shoulders: a girder across, then the fist, its flank slabbed, its foot in the side's colour.
  k.box([0.7, 0.36, 1.5], [1.0, 0.0, 0.1], { paint: 'dark' });
  const fx = 1.78, fist = k.hull([[-1.5, 0.36, 0.4, 0.42, fx, 0.0], [-1.2, 0.56, 0.62, 0.62, fx, 0.0], [1.15, 0.6, 0.7, 0.68, fx, 0.0], [1.5, 0.52, 0.62, 0.6, fx, 0.0]], { section: 'block', both: true, ends: ['dark', 'dark'], paint: (z, s) => (s > 3.5 ? 'dark' : 'body') });
  k.plate(fist, [-0.86, 0.95], [2.1, 2.9], { rise: 0.06, lift: 0.06, both: true });
  k.plate(fist, [-1.16, -0.94], [-4, 4], { rise: 0.02, paint: 'accent', both: true });
  k.box([0.8, 0.14, 1.9], [fx, -0.68, 0.05], { paint: 'accent' });
  vents(k, fist, [0.1, 0.8], [-2.8, -2.2], 5, { both: true });
  // What the pauldron covers: a dark works, ribbed.
  k.box([0.86, 0.16, 1.9], [fx, 0.7, 0.1], { paint: 'dark' });
  k.detail(() => { for (let i = 0; i < 5; i++) k.box([0.9, 0.08, 0.1], [fx, 0.77, -0.6 + i * 0.34], { paint: 'metal' }); });
  const open = (s) => 1 - Math.max(s.brake, s.act);
  k.move([2.26, 0.62, 0], (s) => ({ turn: [0, 0, -0.34 * open(s)] }), () => {
    k.box([1.16, 0.12, 1.12], [fx, 0.86, -0.55], { cut: 0.04, nose: [0.86, 1] });
    k.box([1.2, 0.12, 1.2], [fx, 0.9, 0.62], { cut: 0.04, paint: 'accent' });
    k.box([0.14, 0.5, 2.2], [fx + 0.6, 0.66, 0.05], { cut: 0.04 });
  });
  for (const y of [0.33, -0.33]) k.bell([fx, y, 2.32], 0.36, 0.34, { ring: 'square', long: 1.5, collar: 'dark' });
  k.box([0.12, 1.3, 0.8], [fx + 0.46, 0, 1.72], { cut: 0.04, tail: [1, 0.8] });
  // The guns: a cannon out of each fist, a lighter one under the nose.
  k.box([0.42, 0.42, 0.6], [2.12, -0.25, -1.36], { paint: 'dark', nose: [0.8, 0.8] });
  k.move([2.2, -0.25, -1.4], (s) => ({ slide: [0, 0, 0.3 * s.kick] }), () => k.gun([2.2, -0.25, -2.04], 0.8, 0.13));
  k.box([0.24, 0.26, 0.9], [0.61, -0.47, -1.72], { paint: 'dark', nose: [0.8, 0.8] });
  k.move([0.61, -0.48, -1.8], (s) => ({ slide: [0, 0, 0.2 * s.kick] }), () => k.gun([0.61, -0.48, -2.49], 0.6, 0.075));
  return {
    flame: 1.37, muzzles: [[2.2, -0.25, -2.04], [0.61, -0.48, -2.49]],
    hardpoints: {
      guns: [{ at: [2.2, -0.25, -1.47], len: 1.14, r: 0.08, rings: 3 }, { at: [0.61, -0.48, -1.96], len: 1.06, r: 0.07, rings: 2 }], unit: 1.14,
      secondary: [{ at: [1.05, -0.2, 0.2], mirror: true, dir: -1 }, { at: [0, 0.44, 0.75], dir: 1 }, { at: [0, -0.54, 0.3], dir: -1 }],
      shield: { tip: [1.1, 0.18, -0.3], edge: [[0.95, 0.18, -0.6], [1.1, 0.18, 0.6]], flank: { at: [2.4, 0, -0.1], h: 0.7, d: 1.3, yaw: 0 }, collar: { at: [0, -0.1, 1.55], hw: 0.95, hh: 0.5 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.62, 0.3, 1.0], dir: 1 })),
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
  k.detail(() => { k.rod([0.36, 1.28, -1.2], [0.36, 1.62, -1.12], 0.018, { r1: 0.01, paint: 'metal' }); k.box([0.3, 0.05, 0.1], [-0.3, 1.32, -1.75], { paint: 'lamp', both: false }); });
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
    k.hull([[a, R * 0.3, R * 0.3, R * 0.3, tx, ty], [a + 0.1, R * 0.72, R * 0.72, R * 0.72, tx, ty], [a + 0.3, R, R, R, tx, ty], [b - 0.3, R, R, R, tx, ty], [b - 0.1, R * 0.72, R * 0.72, R * 0.72, tx, ty], [b, R * 0.3, R * 0.3, R * 0.3, tx, ty]], { section: 'round', both: true });
    for (const z of [a + 0.33, b - 0.42]) k.drum([tx, ty], [[z, R, R, 'dark'], [z, R + 0.045, R + 0.045, 'dark'], [z + 0.09, R + 0.045, R + 0.045, 'dark'], [z + 0.09, R, R, 'dark']], { seg: 24 });
    k.drum([tx, ty], [[(a + b) / 2 - 0.1, R, R, 'accent'], [(a + b) / 2 - 0.1, R + 0.015, R + 0.015, 'accent'], [(a + b) / 2 + 0.1, R + 0.015, R + 0.015, 'accent'], [(a + b) / 2 + 0.1, R, R, 'accent']], { seg: 24 });
  }
  k.drum([tx, ty], [[1.98, 0.34, 0.34, 'accent'], [2.07, 0.34, 0.34, 'accent'], [2.07, 0.2, 0.2, 'dark'], [2.14, 0.2, 0.2, 'dark'], [2.14, 0.001, 0.001, 'dark']], { seg: 16 }); // its valve
  k.detail(() => { k.rod([tx, ty, 2.12], [0.4, -0.1, 2.16], 0.05, { both: true, paint: 'metal' }); k.rod([tx + 0.5, ty - 0.5, -0.4], [tx + 0.5, ty - 0.5, 1.9], 0.05, { both: true, paint: 'metal' }); });
  // The engines, low at the centre, in one housing; they swivel further than most, tug that it is.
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
  // Its guns, light ones, under the chin.
  k.box([0.22, 0.2, 0.7], [0.48, -0.42, -1.95], { paint: 'dark' });
  k.move([0.48, -0.42, -2], (s) => ({ slide: [0, 0, 0.16 * s.kick] }), () => k.gun([0.48, -0.42, -2.59], 0.5, 0.065));
  return {
    flame: 1.37, muzzles: [[0.48, -0.42, -2.59]],
    hardpoints: {
      guns: [{ at: [0.48, -0.42, -2.1], len: 0.99, r: 0.07, rings: 2 }], unit: 1.04,
      secondary: [{ at: [0.62, -0.5, -1.35], mirror: true, dir: -1 }, { at: [0, -0.3, 0.6], dir: -1 }],
      shield: { tip: [tx, 0.72, 0], edge: [[tx, 0.7, -0.3], [tx, 0.7, 1.9]], flank: { at: [1.74, 0.06, 0.7], h: 0.4, d: 1.2, yaw: 0 }, collar: { at: [0, 0.05, -0.6], hw: 0.6, hh: 0.66 } },
      module: [{ at: [-0.62, 0.7, 0.05], dir: 1 }, { at: [0.62, 0.7, 0.05], dir: 1 }, { at: [0.62, 0.7, 1.4], dir: 1 }],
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
  for (const [a, b] of [[0.72, 1.06], [1.2, 1.52]]) { const p = (x) => skin(x, 0.06, 1, 0.012); k.rod(p(a), p(b), 0.016, { paint: 'accent', both: true }); }
  k.fin([[0, 0.0], [0.42, 0.36], [0.42, 0.62], [0, 0.6]], 0.045, [1.86, -0.03, 0.24], 0.62, { paint: 'accent', edge: 'body' });
  // The slits: a flat mouth on its back either side, ahead of the edge, and the trough their gas cools in.
  k.hull([[-0.25, 0.1, 0.03, 0.02, 0.6, 0.14], [0.05, 0.3, 0.1, 0.06, 0.6, 0.12], [0.5, 0.31, 0.105, 0.09, 0.6, 0.12]], { section: 'block', both: true, ends: ['body', 'dark'] });
  k.bell([0.6, 0.12, 0.8], 0.27, 0.08, { ring: 'slot', long: 2.4, depth: 1.5, lean: 0.06, open: 0.2, collar: 'dark' });
  k.move([0.6, 0.23, 0.5], (s) => ({ turn: [0.6 * s.act - 0.08 * s.boost, 0, 0] }), () => k.box([0.66, 0.035, 0.44], [0.6, 0.235, 0.72], { paint: 'patch', cut: 0.012 }));
  // The teeth of its back edge answer the stick; split flaps at the tips are its brakes.
  flap(k, [[0.76, 0.0, 1.0, 1.24, 0.05], [1.06, 0.0, 0.76, 0.98, 0.05]], (s) => -0.5 * s.pitch - 0.3 * s.roll, { paint: 'dark' });
  for (const up of [1, -1]) flap(k, [[1.24, -0.005 + up * 0.012, 0.72, 0.98, 0.03], [1.62, -0.02 + up * 0.012, 0.92, 1.14, 0.03]], (s) => -0.45 * s.roll - up * 0.8 * s.brake, { paint: up > 0 ? 'patch' : 'dark' });
  // Its guns lie in the front edge, only their mouths out.
  k.box([0.14, 0.1, 0.6], [0.77, -0.03, -0.72], { paint: 'dark' });
  k.move([0.77, -0.03, -0.9], (s) => ({ slide: [0, 0, 0.12 * s.kick] }), () => k.gun([0.77, -0.03, -1.2], 0.44, 0.04));
  return {
    flame: 0.91, muzzles: [[0.77, -0.03, -1.2]],
    hardpoints: {
      guns: [{ at: [0.77, -0.03, -0.78], len: 0.85, r: 0.04, rings: 2 }], unit: 0.56,
      secondary: [{ at: skin(1.0, 0.5, -1), mirror: true, dir: -1 }, { at: [0, -0.16, 0.05], dir: -1 }],
      shield: { tip: skin(1.4, 0.45), edge: [skin(0.85, 0.12), skin(1.6, 0.12)], flank: { at: [0.42, 0.05, -0.3], h: 0.14, d: 0.5, yaw: 0.5 }, collar: { at: [0, 0.04, 0.4], hw: 0.34, hh: 0.26 } },
      module: [-1, 1].map((s) => ({ at: [s * 0.27, 0.22, 0.34], dir: 1 })),
    },
  };
}

/**
 * The Mattock: a pick. A head set crosswise at the end of a long haft, its two blades swept down and forward, and on the
 * haft two racks of missiles, their tubes stacked where you see them from behind; two heavy square engines under them.
 * Its own motion: the racks swing out to fire, their covers lift, and the next rounds ride up.
 */
function mattock(k) {
  const haft = k.hull([[-2.5, 0.34, 0.3, 0.3, 0, 0], [-1.6, 0.44, 0.38, 0.4, 0, 0], [2.4, 0.5, 0.42, 0.44, 0, 0], [2.95, 0.46, 0.36, 0.4, 0, 0]], { section: 'block', paint: (z, s) => (s > 3.5 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  // The head: an eye round the haft, and the blades, thick at the eye and drawn to an edge.
  k.box([0.98, 0.94, 0.9], [0, 0.05, -2.62], { both: false, nose: [0.72, 0.62], paint: (z) => (z < -2.9 ? 'dark' : 'accent'), cuts: [-2.88] });
  k.wing([[0.36, 0.14, -3.02, -2.18, 0.5], [0.95, 0.06, -3.06, -2.34, 0.36], [1.34, -0.1, -3.2, -2.62, 0.2], [1.56, -0.26, -3.36, -2.94, 0.07]], { paint: (i, c) => (i === 2 || c < 0.2 ? 'metal' : i === 1 ? 'accent' : 'body'), section: [[0, 0], [0.24, 0.85], [0.7, 1], [1, 0.62], [1, -0.62], [0.7, -1], [0.24, -0.85], [0, 0]] });
  k.box([0.34, 0.26, 0.4], [0, 0.44, -2.45], { paint: 'dark', both: false });
  canopy(k, [[-2.3, 0.1, 0.05, 0.1, 0, 0.36], [-1.95, 0.24, 0.24, 0.1, 0, 0.38], [-1.5, 0.24, 0.24, 0.1, 0, 0.4], [-1.1, 0.12, 0.08, 0.1, 0, 0.42]], [-1.98, -1.55], { section: 'block' });
  // Down its back: a feed track between the racks.
  const spine = k.hull([[-1.05, 0.2, 0.14, 0.1, 0, 0.42], [2.1, 0.22, 0.16, 0.1, 0, 0.44], [2.5, 0.14, 0.06, 0.1, 0, 0.42]], { section: 'block', paint: 'dark' });
  k.detail(() => { for (let i = 0; i < 9; i++) k.plate(spine, [-0.8 + i * 0.32, -0.68 + i * 0.32], [-0.9, 0.9], { rise: 0.03, paint: 'metal' }); });
  k.plate(haft, [2.5, 2.7], [-3, 3], { rise: 0.02, paint: 'accent' });
  // The racks: a frame on two arms, three tubes over three, seen end on from behind.
  for (const z of [-0.55, 1.35]) k.box([0.5, 0.2, 0.3], [0.62, 0.1, z], { paint: 'dark' });
  const rx = 1.0, ry = 0.12;
  k.move([0.72, ry, 1.9], (s) => ({ turn: [0, -0.16 * s.act, 0], slide: [0.1 * s.act, 0, 0] }), () => {
    const rack = k.hull([[-1.28, 0.3, 0.42, 0.42, rx, ry], [-1.14, 0.34, 0.46, 0.46, rx, ry], [2.0, 0.34, 0.46, 0.46, rx, ry]], { section: 'block', both: true, ends: ['dark', 'dark'] });
    for (const z of [-0.9, 1.2]) k.plate(rack, [z, z + 0.24], [-4, 4], { rise: 0.02, paint: 'accent', both: true });
    k.detail(() => k.plate(rack, [-0.4, 0.95], [2.1, 2.9], { rise: 0.03, paint: 'patch', both: true }));
    for (const dx of [-0.155, 0.155]) for (const dy of [-0.27, 0, 0.27]) {
      k.drum([rx + dx, ry + dy], [[1.96, 0.125, 0.125, 'metal'], [2.09, 0.125, 0.125, 'metal'], [2.09, 0.1, 0.1, 'soot'], [1.8, 0.1, 0.1, 'soot'], [1.8, 0.001, 0.001, 'soot']], { seg: 12 }); // the blast ends
      k.detail(() => k.drum([rx + dx, ry + dy], [[-1.36, 0.001, 0.001, 'accent'], [-1.34, 0.07, 0.07, 'accent'], [-1.24, 0.105, 0.105, 'accent']], { seg: 10 })); // the rounds' noses
    }
    // The next rounds: two on a lift under each rack's cover.
    k.move([rx, ry + 0.44, 0.4], (s) => ({ slide: [0, 0.2 * s.act, 0] }), () => { for (const dx of [-0.13, 0.13]) k.rod([rx + dx, ry + 0.33, -0.35], [rx + dx, ry + 0.33, 0.95], 0.085, { paint: 'metal', both: true }); });
    k.move([rx + 0.3, ry + 0.47, 0.3], (s) => ({ turn: [0, 0, -1.25 * s.act] }), () => k.box([0.6, 0.05, 1.7], [rx, ry + 0.485, 0.3], { cut: 0.015 }));
  });
  // The stern: two square bells under a lintel, brake doors on the haft's flanks.
  k.box([1.1, 0.8, 0.5], [0, -0.02, 2.9], { paint: 'dark', both: false });
  k.bell([0.29, -0.06, 3.52], 0.27, 0.31, { ring: 'square', long: 1.35, lean: 0.14 });
  k.box([1.2, 0.12, 0.8], [0, 0.4, 3.02], { both: false, rot: [0.1, 0, 0] });
  k.move([0.3, 0.46, 2.72], (s) => ({ turn: [-0.95 * s.brake - 0.15 * s.pitch, 0, 0] }), () => k.box([0.5, 0.06, 0.62], [0.29, 0.48, 3.03], { paint: 'accent', rot: [0.1, 0, 0] }));
  // Its guns, either side of the eye, below.
  k.box([0.24, 0.24, 0.7], [0.35, -0.3, -2.6], { paint: 'dark' });
  k.move([0.35, -0.27, -2.7], (s) => ({ slide: [0, 0, 0.18 * s.kick] }), () => k.gun([0.35, -0.27, -3.23], 0.55, 0.065));
  return {
    flame: 1.48, muzzles: [[0.35, -0.27, -3.23]],
    hardpoints: {
      guns: [{ at: [0.35, -0.27, -2.72], len: 1.03, r: 0.07, rings: 2 }], unit: 0.95,
      secondary: [{ at: [rx, ry - 0.46, 0.7], mirror: true, dir: -1 }, { at: [rx, ry - 0.46, -0.5], mirror: true, dir: -1 }, { at: [0, -0.42, 1.2], dir: -1 }, { at: [0, -0.42, -0.6], dir: -1 }],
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
  k.box([1.62, 0.16, 3.9], [0, 0.17, 0.15], { both: false, paint: 'dark', nose: [0.92, 1], cut: 0.03 });
  k.box([1.4, 0.1, 0.8], [0, 0.1, -2.08], { both: false, nose: [0.5, 0.6], rot: [-0.1, 0, 0] });
  k.box([0.03, 0.02, 3.6], [0.3, 0.255, 0.15], { paint: 'accent', cut: 0 });
  k.box([1.3, 0.34, 3.2], [0, -0.1, 0.2], { both: false, paint: 'dark', nose: [0.8, 0.7] });
  // The hangar's mouth at the stern: a frame, dark inside, two lines of lights leading in.
  k.box([1.5, 0.12, 0.5], [0, 0.3, 2.1], { both: false, paint: 'accent' });
  k.box([1.5, 0.12, 0.7], [0, -0.42, 2.0], { both: false });
  k.box([1.4, 0.56, 0.1], [0, -0.06, 1.82], { both: false, paint: 'soot' });
  k.box([0.1, 0.66, 0.6], [0.72, -0.06, 2.08]);
  k.detail(() => { for (const dz of [0, 1, 2]) k.box([0.05, 0.02, 0.09], [0.28, -0.345, 1.92 + dz * 0.17], { paint: 'lamp', cut: 0 }); });
  k.move([0, -0.36, 2.34], (s) => ({ turn: [0.5 * s.act + 0.7 * s.brake, 0, 0] }), () => k.box([1.3, 0.05, 0.4], [0, -0.38, 2.52], { both: false, paint: 'dark', cut: 0.015 })); // its sill, let down
  // The pack: three berths a side.
  const hound = (x, y, z) => {
    k.hull([[z - 0.3, 0.02, 0.02, 0.02, x, y], [z - 0.08, 0.075, 0.06, 0.05, x, y], [z + 0.2, 0.07, 0.05, 0.05, x, y]], { section: 'facet', both: true, ends: ['body', 'lamp'] });
    k.box([0.3, 0.02, 0.16], [x, y, z + 0.08], { paint: 'accent', nose: [0.5, 1], cut: 0.006 });
  };
  for (const z of [-1.15, -0.35, 0.45]) { k.box([0.4, 0.05, 0.62], [0.56, 0.27, z], { paint: 'metal', cut: 0.012 }); hound(0.56, 0.36, z); }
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
  // Its guns, inside the bows.
  k.box([0.22, 0.2, 0.9], [0.66, -0.24, -2.06], { paint: 'dark' });
  k.move([0.63, -0.24, -2.2], (s) => ({ slide: [0, 0, 0.16 * s.kick] }), () => k.gun([0.63, -0.24, -2.78], 0.6, 0.065));
  return {
    flame: 1.26, muzzles: [[0.63, -0.24, -2.78]],
    hardpoints: {
      guns: [{ at: [0.63, -0.24, -2.12], len: 1.31, r: 0.07, rings: 3 }], unit: 1.17,
      secondary: [{ at: [hx, -0.5, -0.3], mirror: true, dir: -1 }, { at: [0, -0.27, -0.4], dir: -1 }],
      shield: { tip: [hx, 0.28, -1.2], edge: [[hx, 0.26, -1.5], [hx, 0.3, 0]], flank: { at: [hx + 0.46, 0.0, 0.2], h: 0.34, d: 1.3, yaw: 0 }, collar: { at: [0, 0, 1.7], hw: 1.5, hh: 0.5 } },
      module: [-1, 1].map((s) => ({ at: [s * hx, 0.28, s > 0 ? -0.5 : 0.4], dir: 1 })),
    },
  };
}

export const DRAW = { wayfarer, interceptor, gunship, tendership, nightjar, mattock, shepherd, ironclad };
