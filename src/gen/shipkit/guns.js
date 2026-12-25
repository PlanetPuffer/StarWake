// The turret family: one language in three sizes, each side its own outline. Compact: smooth, low, blue-grey, long thin
// barrels. Hegemony: slabs and wedges, orange over dark steel, thick short barrels in sleeves. Rogue (light only): what
// was bolted on. Every one stands on its ring, turns, and raises its barrels about one trunnion. Which ship wears which:
// gunboats, the dropship and the Reaver the light one (raiderparts.js turret seats it); a carrier the medium; a
// capital's point defence the light one on a ring, its terrace and main batteries the heavy. Nothing here knows a hull.
// Sizes are in gen/shipplan.js turretDesign's units: the ring about 1.1 across the middle, +y out of the deck, the
// barrels along -z. A moving gun reads `s.turrets[n]` (yaw, pitch, kick); `back` is how far its kick slides its barrels,
// in the ship's own units. The design: docs/mockups/turret-look.

// The light gun is drawn inside the triangle budgets of the raiders it sits on (tests/raiderlooks.test.js): its blocks
// have square edges, which at its size look as cut ones do, and far off its barrels lose their muzzles' collars.
const SQUARE = [[0, 1], [1, 1], [1, -1], [0, -1]];

/** A block with square edges, `size` across, about `at`; `nose` shrinks its front face. */
const slab = (k, [w, h, l], [x, y, z], { nose = [1, 1], ...o } = {}) => k.hull([[z - l / 2, (w * nose[0]) / 2, (h * nose[1]) / 2, (h * nose[1]) / 2, x, y], [z + l / 2, w / 2, h / 2, h / 2, x, y]], { section: SQUARE, both: false, ...o });

/**
 * A barrel along -Z from `z0` to `z1` at (x, y): sleeve, collar, tube and muzzle. `fat` the Hegemony's. `light`: a light
 * gun's, its parts of fewer sides.
 */
function barrel(k, x, y, z0, z1, r, fat, light = false) {
  const at = (z) => [x, y, z], mid = z0 + (z1 - z0) * 0.45, inside = z1 + r * 0.3, // (the bore ends inside the muzzle: flush, the two would flicker)
    seg = !k.fine ? 4 : light ? 6 : 8;
  const block = (size, z, paint, cut) => (light ? slab(k, size, at(z), { paint }) : k.box(size, at(z), { paint, both: false, cut }));
  if (fat) {
    const wide = r * (light ? 3 : 2.7); // (a light gun's proud of the slot it comes out of by enough not to flicker)
    block([wide, wide, z0 - mid], (z0 + mid) / 2, 'dark', r * 0.6);
    k.rod(at(mid), at(inside), r, { seg, paint: 'metal' });
    block([r * 3, r * 2.4, r * 2.6], z1 + r * 1.3, 'accent', r * 0.5);
  } else {
    k.rod(at(z0), at(mid), r * 1.5, { r1: r * 1.2, seg, paint: 'body' });
    k.rod(at(mid), at(!light || k.fine ? inside : z1), r * 0.9, { r1: r * 0.7, seg: light ? 5 : seg, paint: 'metal' });
    if (!light || k.fine) k.rod(at(z1 + r * 2.6), at(z1), r * 1.15, { seg: light ? 5 : seg, paint: 'dark' });
  }
}

/**
 * A light house and its barrels in a frame whose origin is the trunnion, a unit `u`, its barrels `x` either side.
 * `quad`: two pairs, one over the other. `t` gives the turret's state; `hinge` is how far aft of the origin they pitch.
 */
function lightHouse(k, side, u, t, { x: apart = 0.2, quad = false, tips = false, back = 0.22 * u, paint = 'body', hinge = 0 } = {}) {
  const fine = k.fine, B = (size, at, o = {}) => slab(k, size.map((v) => v * u), at.map((v) => v * u), o);
  const H = (rows, o) => k.hull(rows.map(([z, w, top, bot, y]) => [z * u, w * u, top * u, bot * u, 0, y * u]), { both: false, ...o });
  if (side === 'compact') { // a teardrop blister, its tail drawn out aft, the guns out of one slot in its face
    H([[-0.56, 0.3, 0.2, 0.3, -0.04], [-0.3, 0.6, 0.38, 0.34, 0], [0.12, 0.66, 0.4, 0.34, 0], [0.62, 0.4, 0.24, 0.32, -0.04], [1.02, 0.1, 0.06, 0.1, -0.1]], { section: 'round', smooth: fine, steps: 1, paint: 'body', ends: ['dark', 'body'] });
    B([0.6, 0.2, 0.12], [0, 0, -0.55], { paint: 'soot' });
    B([1.34, 0.07, 0.16], [0, -0.3, 0.1], { paint: 'accent' });
    k.detail(() => { B([0.16, 0.13, 0.22], [0.34, 0.37, -0.12], { paint: 'dark' }); B([0.1, 0.05, 0.05], [0.34, 0.38, -0.25], { paint: 'lamp' }); });
  } else if (side === 'hegemony') { // a wedge: a long sloped glacis, square bins hung out behind on both sides
    H([[-0.5, 0.36, 0.06, 0.34, 0], [-0.02, 0.56, 0.36, 0.36, 0], [0.62, 0.56, 0.36, 0.36, 0]], { section: 'block', paint: 'dark', ends: ['dark', 'dark'] });
    for (const s of [1, -1]) B([0.2, 0.36, 0.5], [s * 0.62, -0.04, 0.46], { paint: 'body' });
    B([0.84, 0.09, 0.62], [0, 0.39, 0.24], { paint: 'accent' });
    B([0.47, 0.2, 0.1], [0, 0, -0.465], { paint: 'soot' });
    k.detail(() => { B([0.24, 0.14, 0.24], [-0.26, 0.48, 0.34], { paint: 'dark' }); B([0.14, 0.05, 0.05], [-0.26, 0.49, 0.2], { paint: 'lamp' }); for (const s of [1, -1]) B([0.23, 0.06, 0.2], [s * 0.62, 0.16, 0.46], { paint: 'accent' }); });
  } else { // a rogue's: an open mount behind a shield bent from two plates, its ammunition drum bolted to one side
    B([0.66, 0.46, 0.86], [0, -0.13, 0.22], { paint: 'dark' });
    for (const s of [1, -1]) B([0.52, 0.62, 0.09], [s * 0.36, 0.0, -0.3 + 0.04], { paint: s > 0 ? 'patch' : paint, rot: [0.1, s * 0.3, 0] });
    B([0.3, 0.09, 0.1], [0, 0.32, -0.34], { paint: 'accent' });
    k.rod([0.3 * u, -0.1 * u, 0.34 * u], [0.66 * u, -0.1 * u, 0.34 * u], 0.27 * u, { seg: fine ? 10 : 6, paint: 'patch' });
    k.detail(() => { B([0.12, 0.3, 0.3], [-0.38, -0.08, 0.34], { paint: 'metal' }); B([0.12, 0.07, 0.12], [-0.18, 0.13, 0.4], { paint: 'lamp' }); });
  }
  k.move([0, 0, hinge], (s) => ({ turn: [t(s).pitch, 0, 0], slide: [0, 0, back * t(s).kick] }), () => {
    B([0.52, 0.14, 0.3], [0, 0, -0.5], { paint: side === 'compact' ? 'dark' : 'metal' });
    for (const x of [-apart, apart]) for (const y of quad ? [-0.11, 0.11] : [0]) {
      barrel(k, x * u, y * u, -0.56 * u, -1.02 * u, (quad ? 0.052 : side === 'hegemony' ? 0.085 : 0.066) * u, side === 'hegemony', true);
      if (tips) B([0.1, 0.1, 0.05], [x, y, -1.04], { paint: 'lamp' });
    }
    if (side === 'rogue') B([0.2, 0.22, 0.34], [-apart, 0, -0.34], { paint });
  }, { far: true });
}

/** A light turret on whatever seats it, its axis at `at`: `n` which of the ship's turrets, `u` its size, `out` -1 hung under a belly. Its muzzles are 1.02 u ahead of its axis and 0.2 u either side. */
export function light(k, side, at, n, { out = 1, u = 1, name = `turret${n}`, paint = 'body' } = {}) {
  const t = (s) => s.turrets[n], [x, y, z] = at;
  k.move(at, (s) => ({ turn: [0, out * t(s).yaw, 0] }), () => { // hung under the belly, it turns about its own up (sim/pivots.js)
    const draw = () => lightHouse(k, side, u, (s) => ({ ...t(s), pitch: out * t(s).pitch }), { paint });
    if (out > 0) k.place(at, 1, draw);
    else k.turned(([px, py, pz]) => [x - px, y - py, z + pz], draw); // turned over, not mirrored
  }, { far: true, name });
}

/** A light turret standing alone on the ring of a capital's point defence: its house `axis` + 0.1 over its foot, its muzzles 1.43 ahead and `x` * 1.5 either side. */
export function pointDefence(k, side, { axis, quad, x, back }) {
  const fine = k.fine;
  k.drum([0, 0], [[-0.15, 1.15, 1.15, 'dark'], [0.1, 1.1, 1.1, 'dark'], [0.16, 0.9, 0.9, 'soot'], [0.16, 0.01, 0.01, 'soot']], { seg: fine ? 14 : 8, both: false, stand: [0, 0] });
  k.move([0, 0, 0], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => k.place([0, axis + 0.1, 0.1], 1, () => {
    lightHouse(k, side, 1.5, (s) => s.turrets[0], { x, quad, tips: true, back, hinge: -0.1 }); // (pitched over its yaw's axis, where its ship aims it)
    k.box([0.42, 0.14, 0.42], [0, side === 'compact' ? 0.55 : 0.72, 0.45], { paint: 'lamp', both: false, cut: 0.04 });
  }), { far: true });
}

/**
 * A carrier's turret (medium). Compact: a low lozenge, sharp fore and aft, rangefinder pods on its cheeks. Hegemony: a
 * tall gunhouse with a bustle overhanging its ring and a stepped face.
 */
export function medium(k, side, { axis, long, xs, back }) {
  const fine = k.fine, seg = fine ? 16 : 8, B = (size, at, o = {}) => k.box(size, at, { both: false, cut: 0.05, ...o });
  k.drum([0, 0], [[-0.3, 1.15, 1.15, 'dark'], [0.12, 1.2, 1.2, 'dark'], [0.18, 1.02, 1.02, 'soot'], [0.18, 0.01, 0.01, 'soot']], { seg, both: false, stand: [0, 0] });
  k.detail(() => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; B([0.14, 0.14, 0.14], [Math.sin(a) * 1.17, 0.14, Math.cos(a) * 1.17], { paint: 'metal' }); } });
  k.move([0, 0, 0], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    k.place([0, 0, 0], [1, 1, Math.min(1, long / 2.9)], () => {
    if (side === 'compact') {
      k.hull([[-1.25, 0.2, 0.1, 0.15, 0, 0.36], [-0.7, 0.86, 0.42, 0.25, 0, 0.4], [0.1, 1.12, 0.52, 0.27, 0, 0.42], [0.95, 0.8, 0.42, 0.25, 0, 0.42], [1.55, 0.16, 0.12, 0.13, 0, 0.42]], { section: 'fold', smooth: true, steps: fine ? 3 : 1, both: false, paint: 'body', ends: ['dark', 'body'] });
      for (const s of [1, -1]) {
        k.hull([[-0.45, 0.04, 0.04, 0.04, s * 1.14, 0.5], [-0.15, 0.2, 0.18, 0.18, s * 1.14, 0.5], [0.55, 0.13, 0.12, 0.12, s * 1.14, 0.5], [0.85, 0.03, 0.03, 0.03, s * 1.14, 0.5]], { section: 'round', smooth: true, steps: fine ? 2 : 1, both: false, paint: 'accent' });
        k.detail(() => B([0.12, 0.09, 0.05], [s * 1.14, 0.52, -0.4], { paint: 'lamp', cut: 0 }));
      }
      B([0.16, 0.06, 1.5], [0, 0.95, 0.25], { paint: 'accent' });
      k.detail(() => { k.drum([0.45, 0], [[0.82, 0.24, 0.24, 'body'], [1.02, 0.17, 0.17, 'dark'], [1.04, 0.01, 0.01, 'dark']], { seg: 10, both: false, stand: [0, 0.45] }); B([0.3, 0.07, 0.34], [-0.45, 0.9, 0.3], { paint: 'dark' }); });
    } else {
      k.hull([[-1.05, 0.72, 0.16, 0.22, 0, 0.42], [-0.6, 0.86, 0.34, 0.24, 0, 0.42], [-0.45, 0.86, 0.68, 0.24, 0, 0.42], [0.55, 0.9, 0.72, 0.24, 0, 0.42]], { section: 'block', both: false, paint: 'dark', ends: ['dark', 'dark'] });
      k.hull([[0.5, 1.12, 0.5, 0.1, 0, 0.66], [1.5, 1.04, 0.44, 0.06, 0, 0.66]], { section: 'block', both: false, paint: 'body', ends: ['dark', 'dark'] }); // the bustle
      B([1.3, 0.1, 1.1], [0, 1.18, 0.05], { paint: 'accent' });
      B([1.5, 0.1, 0.66], [0, 1.2, 1.08], { paint: 'body' });
      for (const s of [1, -1]) B([0.12, 0.42, 0.9], [s * 0.93, 0.62, -0.05], { paint: 'accent', nose: [1, 0.5] });
      k.detail(() => {
        B([0.42, 0.24, 0.42], [-0.45, 1.34, 0.35], { paint: 'body' }); B([0.24, 0.07, 0.05], [-0.45, 1.36, 0.12], { paint: 'lamp', cut: 0 });
        for (let i = 0; i < 4; i++) B([0.9, 0.05, 0.08], [0, 0.64 + i * 0.13, 1.52], { paint: 'metal', cut: 0 });
        k.rod([0.62, 1.2, 1.2], [0.66, 2.0, 1.3], 0.03, { seg: 4, paint: 'metal' });
      });
    }
    });
    k.move([0, axis, 0], (s) => ({ turn: [s.turrets[0].pitch, 0, 0], slide: [0, 0, back * s.turrets[0].kick] }), () => {
      const out = Math.max(...xs), z0 = (side === 'compact' ? -0.9 : -0.95) * Math.min(1, long / 2.9);
      B([out * 2 + 0.36, 0.34, 0.4], [0, axis, z0], { paint: 'dark', cut: 0.1 });
      for (const x of xs) for (const s of [1, -1]) barrel(k, s * x, axis, z0, -long, side === 'compact' ? 0.09 : 0.12, side === 'hegemony');
    }, { far: true });
  }, { far: true });
}

/**
 * A capital's heavy guns (its main batteries and terrace batteries). Compact: a long, flat, chamfered house with a
 * rangefinder across its back. Hegemony: a stepped citadel of slabs, armoured cheeks forward of its ring.
 * `xs` the barrels' places across (all of them); `deep` how much of its house's length it keeps, `masts` its aerials:
 * a gun drawn inside a capital's hit shapes has less of both.
 */
export function heavy(k, side, { axis, long, xs, tips = false, back = 0.3, deep = 1, masts = true }) {
  const fine = k.fine, seg = fine ? 20 : 8, B = (size, at, o = {}) => k.box(size, at, { both: false, cut: 0.05, ...o });
  k.drum([0, 0], [[-0.4, 1.2, 1.2, 'dark'], [0.1, 1.26, 1.26, 'dark'], [0.16, 1.1, 1.1, 'soot'], [0.16, 0.01, 0.01, 'soot']], { seg, both: false, stand: [0, 0] });
  k.detail(() => { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; B([0.14, 0.14, 0.14], [Math.sin(a) * 1.22, 0.12, Math.cos(a) * 1.22], { paint: 'metal' }); } });
  const short = Math.min(1, long / 3.4);
  k.move([0, 0, 0], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    k.place([0, 0, 0], [1, 1, short * deep], () => {
    if (side === 'compact') {
      const h = k.hull([[-1.3, 0.62, 0.1, 0.18, 0, 0.36], [-0.55, 1.12, 0.46, 0.22, 0, 0.4], [1.0, 1.16, 0.48, 0.22, 0, 0.4], [1.7, 0.72, 0.34, 0.1, 0, 0.44]], { section: 'fold', smooth: true, steps: fine ? 2 : 1, both: false, paint: 'body', ends: ['dark', 'dark'] });
      for (const [z0, z1] of [[-0.45, 0.2], [0.3, 0.95]]) k.plate(h, [z0, z1], [2, 6], { rise: 0.04, paint: 'patch', both: true });
      k.plate(h, [-0.5, 0.05], [-1.7, 1.7], { rise: 0.04, paint: 'patch' }); // and one on its roof, ahead of the rangefinder's hood
      k.rod([-1.1, 0.78, 0.95], [1.1, 0.78, 0.95], 0.15, { seg: fine ? 8 : 4, paint: 'dark' });
      for (const s of [1, -1]) {
        k.hull([[0.6, 0.05, 0.05, 0.05, s * 1.15, 0.805], [0.85, 0.2, 0.17, 0.17, s * 1.15, 0.805], [1.3, 0.14, 0.12, 0.12, s * 1.15, 0.805]], { section: 'round', smooth: true, steps: 1, both: false, paint: 'accent' });
        B([0.08, 0.1, 1.44], [s * 1.18, 0.4, 0.2], { paint: 'accent' }); // (proud of the plates, its ends short of theirs: flush, they would flicker)
      }
      B([0.62, 0.28, 0.8], [0, 0.99, 0.5], { paint: 'body', nose: [0.6, 0.6] });
      k.detail(() => { B([0.4, 0.06, 0.05], [0, 0.98, 0.09], { paint: 'lamp', cut: 0 }); k.drum([-0.6, 0], [[0.85, 0.2, 0.2, 'dark'], [1.0, 0.14, 0.14, 'metal'], [1.02, 0.01, 0.01, 'metal']], { seg: 8, both: false, stand: [0, -0.1] }); });
    } else {
      k.hull([[-1.0, 0.95, 0.28, 0.2, 0, 0.36], [-0.5, 1.15, 0.52, 0.2, 0, 0.36], [1.05, 1.15, 0.52, 0.2, 0, 0.36], [1.55, 0.95, 0.42, 0.14, 0, 0.36]], { section: 'block', both: false, paint: 'dark', ends: ['dark', 'dark'] });
      for (const s of [1, -1]) {
        k.hull([[-1.55, 0.14, 0.2, 0.2, s * 1.02, 0.4], [-0.8, 0.24, 0.52, 0.3, s * 1.02, 0.4], [0.2, 0.24, 0.5, 0.3, s * 1.02, 0.4]], { section: 'block', both: false, paint: 'body', ends: ['dark', 'dark'] }); // the cheeks
        B([0.36, 0.08, 0.9], [s * 1.02, 0.94, -0.3], { paint: 'accent' });
      }
      B([1.5, 0.34, 1.3], [0, 1.03, 0.45], { paint: 'body', nose: [0.8, 0.6], cut: 0.1 });
      B([0.96, 0.24, 0.8], [0, 1.3, 0.62], { paint: 'dark', nose: [0.8, 0.6], cut: 0.08 });
      B([1.02, 0.07, 0.5], [0, 1.45, 0.74], { paint: 'accent' });
      k.detail(() => {
        B([0.7, 0.06, 0.05], [0, 1.32, 0.2], { paint: 'lamp', cut: 0 });
        for (let i = 0; i < 5; i++) B([1.6, 0.05, 0.07], [0, 0.34 + i * 0.12, 1.57], { paint: 'metal', cut: 0 });
        for (const s of [1, -1]) { if (masts) k.rod([s * 0.62, 1.2, 0.9], [s * 0.64, 2.05, 1.0], 0.03, { seg: 4, paint: 'metal' }); B([0.24, 0.16, 0.24], [s * 0.62, 1.16, -0.05], { paint: 'dark' }); }
      });
    }
    });
    if (tips) B([0.46, 0.12, 0.46], [0, side === 'compact' ? 1.1 : 1.53, 0.6], { paint: 'lamp', cut: 0.04 });
    k.move([0, axis, 0], (s) => ({ turn: [s.turrets[0].pitch, 0, 0], slide: [0, 0, back * s.turrets[0].kick] }), () => {
      const out = Math.max(...xs.map(Math.abs)), z0 = -1.05 * short;
      B([out * 2 + 0.42, 0.22, 0.44], [0, axis, z0], { paint: 'dark', cut: 0.1 });
      for (const x of xs) {
        B([0.3, 0.3, 0.5], [x, axis, z0 - 0.3], { paint: side === 'compact' ? 'body' : 'accent', cut: 0.09 });
        barrel(k, x, axis, z0, -long, 0.14, side === 'hegemony');
        if (tips) B([0.22, 0.22, 0.08], [x, axis, -long - 0.03], { paint: 'lamp', cut: 0 });
      }
    }, { far: true });
  }, { far: true });
}

/**
 * The family gun that stands where `plan`'s turret (shipplan.js turretDesign) does, `kind` 'pd', 'medium' or 'heavy':
 * its muzzles end at the plan's guns, its trunnion is the plan's pivot, and it kicks as far. Plain rounded numbers:
 * a kit is cached by them (kitbuild.js).
 */
export function fitGun(plan, kind) {
  const [{ at, kick }] = plan.pivots, quad = plan.design === 'quad', round = (v) => Math.round(v * 1000) / 1000;
  const reach = at[2] - Math.min(...plan.guns.map((g) => g[2])), across = plan.guns.map((g) => g[0] - at[0]);
  const s = reach / (kind === 'pd' ? 1.43 : quad ? 1.8 : 2.2), axis = quad ? 0.3 : 0.4; // (a point defence's muzzles are 1.43 ahead: lightHouse at 1.5, 0.1 back)
  // A point defence's two columns stand between a quad's four guns; the bigger guns have a barrel for each.
  const x = across.reduce((sum, v) => sum + Math.abs(v), 0) / across.length / s / 1.5;
  return { kind, axis, s: round(s), back: round(Math.abs(kick)), x: round(x), xs: across.map((v) => round(v / s)), long: round(reach / s), quad, at: [at[0], round(at[1] - (kind === 'pd' ? axis + 0.1 : axis) * s), at[2]] };
}

/** `fit`'s gun (fitGun), of `side`, drawn into `k` in the plan's units. */
export function drawGun(k, side, { kind, axis, s, back, x, xs, long, quad, at }) {
  k.place(at, s, () => {
    if (kind === 'pd') pointDefence(k, side, { axis, quad, x, back });
    else if (kind === 'medium') medium(k, side, { axis, long, xs: xs.filter((v) => v > 0), back });
    else heavy(k, side, { axis, long, xs, back, tips: true });
  });
}

/** How far the top of `fit`'s gun stands over the plan's middle. */
export const gunTop = ({ kind, axis, s, at }) => at[1] + s * (kind === 'pd' ? axis + 0.9 : 1.6);
