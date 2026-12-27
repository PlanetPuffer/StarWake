// The two guns, the story's third relic (docs/superpowers/specs/2026-12-27-standoff-design.md): one great gun split in two, a
// half from each navy, that flies beside whatever ship you have (sim/twoguns.js flies them, render/twoguns.js draws them).
// Each half is a small craft: its armour a bow bent round it (the Compact's a crescent, the Hegemony's three slabs), its gun
// and all that works it on the side that looks at your ship. Put together the bows close into one ring with both guns
// through its middle. Forward is -z.
import { starwakePalette } from '../palettes.js';
import { NONE, ROUND, blade, blockMuzzle, breech, brick, ease, hoop, line, mix, petals, roundMuzzle, shell, slabWing, slabs, slid, tile, vent } from './gunparts.js';

const GUN = 0.33, ENGINE = 0.98, BACK = 1.02; // how far out its gun and its engine lie, and the bows' hinges, from the front
const THROW = 0.42;
const RUN = 1.15; // how far the light of a shot runs down the coils
/** One drawn unit of a gun in the world. */
export const UNIT = 0.62;
/** Where a gun's own middle lies as it is drawn, out from the cut the halves join at: what it turns about; and its mouth from there. In the world's units, on its side of the ship. */
export const MIDDLE = Object.freeze([ENGINE * UNIT, 0, 0]), MOUTH = Object.freeze([(GUN - ENGINE) * UNIT, 0, -3.5 * UNIT]);
/** How big its flame is drawn. */
export const FLAME = 0.75;
/** The light of each gun's shots and marks: the Compact's half on your left, the Hegemony's on your right. */
export const LIGHT = Object.freeze([0x4f9dff, 0xff8a2a]);
/** Their paint: a navy's own, the Hegemony's a step lighter, or so small a thing is lost against the dark. */
export const GUN_PAINT = Object.freeze([starwakePalette('compact'), { ...starwakePalette('hegemony'), body: 0xaab1bc, accent: 0xeb983c, patch: 0x7f8894, dark: 0x3a414b, engine: 0xffd49a, glow: 0xffc873 }]);

/** The light of a shot, a thin ring that runs along the coils to the mouth's end and back; at rest it lies in the breech. */
const runner = (k, s, ring) => k.move([s * GUN, 0, -0.5], (st) => ({ slide: [0, 0, -RUN * (st.feed / 0.9)] }), () => hoop(k, s, [GUN, 0], -0.52, 0.12, 0.272, 0.3, 'lamp', { seg: 10, ring }), { name: 'light' });

/** Bow `draw` above and below, each swung back and in on its hinge while folded. */
function bows(k, s, x, draw) {
  for (const up of [1, -1]) k.move([s * x, up * 0.3, BACK], (st) => {
    const shut = 1 - st.act;
    return { turn: [up * 0.8 * shut - 0.1 * st.pitch * st.act, 0.1 * st.yaw * st.act, 0], slide: [s * (0.05 * st.act - 0.1 * shut + 0.08 * st.recoil), up * (0.04 * st.act + 0.1 * shut + 0.06 * st.recoil), -0.25 * shut] };
  }, () => draw(up));
}

function compactHalf(k, s) {
  // Its body: a slim fighter's, the engine in its tail, blue down its back with a lit edge.
  const body = k.hull([[-1.75, 0.05, 0.05, 0.05, s * 0.9, 0], [-1.2, 0.2, 0.22, 0.2, s * 0.92, 0], [-0.3, 0.4, 0.42, 0.38, s * ENGINE, 0], [0.7, 0.47, 0.48, 0.46, s * ENGINE, 0], [1.42, 0.43, 0.43, 0.43, s * ENGINE, 0]], { section: ROUND, smooth: true, steps: 2, cuts: [-1.32, 1.12, 1.3], paint: (z) => (z < -1.32 ? 'patch' : z > 1.12 && z < 1.3 ? 'patch' : 'body'), ends: ['patch', 'dark'] });
  const skin = (u, v, off) => body.at(mix(-1.05, 1.05, v), s * mix(0.8 + 0.7 * v, 5.2 - 0.7 * v, u), off);
  tile(k, skin, { nu: 5, nv: 4, rise: 0.035, paint: 'accent' });
  for (const u of [0, 1]) line(k, skin, [u, 0.02], [u, 0.98], 0.05, { n: 4, rise: 0.055 });
  petals(k, s, [ENGINE, 0, 1.4], 0.42);
  // The gun: a white breech house that swells out of the body, and its chamber's plug.
  k.hull([[-0.55, 0.2, 0.22, 0.22, s * GUN, 0], [-0.2, 0.32, 0.34, 0.34, s * GUN, 0], [0.75, 0.33, 0.35, 0.35, s * GUN, 0], [1.02, 0.27, 0.28, 0.28, s * GUN, 0]], { section: ROUND, smooth: true, steps: 1, cuts: [0.5, 0.66], paint: (z) => (z > 0.5 && z < 0.66 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.hull([[-0.75, 0.16, 0.12, 0.12, s * 0.62, 0], [-0.2, 0.3, 0.3, 0.28, s * 0.66, 0], [0.75, 0.3, 0.32, 0.3, s * 0.66, 0], [1.14, 0.26, 0.2, 0.2, s * 0.68, 0]], { section: ROUND, paint: 'body', ends: ['body', 'dark'] }); // hull between them, so that they are one
  breech(k, s, [GUN, 0, 1.02], 0.24);
  // The coils that throw the shot, bare to your ship, the charge burning down their middle.
  k.rod([s * GUN, 0, -0.5], [s * GUN, 0, -1.72], 0.15, { paint: 'lamp', seg: 10 });
  for (let i = 0; i < 4; i++) hoop(k, s, [GUN, 0], -0.8 - 0.3 * i, 0.17, 0.1, 0.27 - 0.015 * i, i % 2 ? 'dark' : 'metal', { seg: 10 });
  runner(k, s, 'round');
  // Two long jaws hold the coils and lift off them in a fight.
  for (const up of [1, -1]) k.move([s * GUN, up * 0.3, 0.05], (st) => ({ turn: [up * (0.05 * st.act + 0.03 * st.recoil), 0, 0], slide: [0, up * (0.08 * st.act + 0.08 * st.recoil), 0] }), () => {
    const a = up > 0 ? 0 : Math.PI, w = 0.92;
    shell(k, s, [GUN, 0], [a - w, a + w], [[-2.05, 0.2, 0.17], [-1.8, 0.3, 0.25], [-1.05, 0.36, 0.31], [-0.85, 0.37, 0.32], [0.1, 0.42, 0.35]], { n: 4, paint: (i) => (i === 0 ? 'patch' : i === 2 ? 'accent' : 'body'), inner: 'dark' });
    brick(k, [0.16, 0.36, 0.3], [s * GUN, up * 0.29, -0.14], 'metal');
  });
  // The barrel, thrown back by the shot: jacket, tube and a muzzle its light shows through.
  k.move([s * GUN, 0, -1.6], slid(THROW), () => {
    k.rod([s * GUN, 0, -1.5], [s * GUN, 0, -3.0], 0.125, { paint: 'metal', seg: 12 });
    hoop(k, s, [GUN, 0], -2.62, 0.44, 0.1, 0.175, 'patch', { side: 'dark' });
    roundMuzzle(k, s, [GUN, 0], -3.52, 0.62, 0.225);
  });
  // The crescent.
  const X = 1.62, Y = 1.72, path = (up) => (t) => {
    const f = mix(0.1, 1.46, t), n = [Math.cos(f) / X, Math.sin(f) / Y], l = Math.hypot(...n);
    return { at: [Math.cos(f) * X, up * Math.sin(f) * Y], out: [n[0] / l, (up * n[1]) / l], lead: mix(-0.72, 1.45, ease(t * 0.9) * 0.5 + t * 0.55), trail: mix(1.5, 2.3, t * t), thick: mix(0.3, 0.08, t) };
  };
  bows(k, s, ENGINE + 0.42, (up) => {
    const face = blade(k, s, path(up), { paint: (t, c, outer) => (c < 0.1 ? 'patch' : outer ? 'body' : 'patch') });
    const swoosh = (u, v, off) => face(mix(0.1, 0.86, u), mix(mix(0.2, 0.42, u), mix(0.74, 0.56, u), v), off);
    tile(k, swoosh, { nu: 5, nv: 2, rise: 0.03, paint: 'accent' });
    line(k, swoosh, [0.02, 1], [0.98, 1], 0.12, { n: 5, rise: 0.05 });
    // Its back edge: three lapped plates, and the lamp at its tip.
    for (let i = 0; i < 3; i++) tile(k, (u, v, off) => face(mix(0.1 + 0.24 * i, 0.31 + 0.24 * i, u), mix(0.8, 1.03, v), off), { rise: 0.03, lift: 0.05, paint: 'patch' });
    // Inside it, a rib and a lit channel, what you see of it from your seat.
    const within = (u, v, off) => face(mix(0.04, 0.9, u), mix(0.36, 0.62, v), off, -1);
    tile(k, within, { nu: 5, rise: 0.05, paint: 'accent' });
    line(k, within, [0.06, 0.5], [0.94, 0.5], 0.3, { n: 4, rise: 0.08 });
    // The strut to its hinge.
    brick(k, [0.36, 0.2, 1.05], [s * 1.47, up * 0.3, 0.78], 'metal', { nose: 0.6 });
  });
  // The root both blades spring from, one curve with them across the hull's side.
  blade(k, s, (t) => ({ ...path(1)(0), ...(({ at, out }) => ({ at: [at[0] - 0.07, at[1] + mix(-0.62, 0.42, t)], out }))(path(1)(0)), lead: -0.35, trail: 1.44, thick: 0.26 }), { ts: [0, 1], paint: (t, c, outer) => (outer && c > 0.3 && c < 0.8 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  // The hinge itself, and the vent that lifts from its back after a shot.
  for (const up of [1, -1]) k.rod([s * 1.36, up * 0.3, 0.45], [s * 1.36, up * 0.3, 1.2], 0.12, { paint: 'dark', seg: 10 });
  for (const up of [1, -1]) vent(k, s, (u, v, off) => body.at(mix(0.1, 0.72, v), s * up * mix(-1.8, -0.3, u), off), up);
}


// The Hegemony's bow, from the side of its body up over its top.
const BOW = [[1.66, 0.06, -0.62, 1.5, 0.32], [1.66, 0.94, -0.3, 1.62, 0.32], [1.0, 1.62, 0.52, 1.95, 0.26], [0.13, 1.68, 1.3, 2.22, 0.14]];
function hegemonyHalf(k, s) {
  const body = k.hull([[-1.45, 0.24, 0.16, 0.16, s * 0.94, 0], [-1.05, 0.36, 0.34, 0.34, s * 0.96, 0], [-0.1, 0.46, 0.48, 0.48, s * ENGINE, 0], [1.1, 0.48, 0.5, 0.5, s * ENGINE, 0], [1.42, 0.43, 0.44, 0.44, s * ENGINE, 0]], { section: 'block', cuts: [1.18], paint: (z, n) => (z < -1.05 ? 'dark' : z > 1.18 ? 'dark' : Math.abs(n) > 2 && Math.abs(n) < 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  slabs(k, s, [ENGINE, 0, 1.4], 0.42, 0.42);
  for (const up of [1, -1]) { // plates over its back and belly, orange, each with its light
    const over = (u, v, off) => body.at(mix(-0.95, 0.98, v), s * (up > 0 ? mix(-1.3, 1.3, u) : Math.sign(u - 0.5 || 1) * mix(5, 3.7, Math.abs(u - 0.5) * 2)), off);
    if (up > 0) { tile(k, (u, v, off) => over(u, v * 0.46, off), { nu: 4, rise: 0.06, lift: 0.09, paint: 'accent', edge: 'dark' }); }
    k.box([0.62, 0.1, 0.86], [s * ENGINE, up * 0.52, -0.42], { ...NONE, paint: 'accent', nose: [0.9, 1] });
    brick(k, [0.05, 0.05, 0.62], [s * (ENGINE + 0.2), up * 0.575, -0.4], 'lamp');
  }
  for (let i = 0; i < 4; i++) brick(k, [0.06, 0.62, 0.09], [s * (ENGINE + 0.46), 0, -0.55 + 0.19 * i], 'dark');
  // The breech house, a square block, and its plug.
  k.hull([[-0.6, 0.24, 0.24, 0.24, s * GUN, 0], [-0.35, 0.33, 0.36, 0.36, s * GUN, 0], [0.8, 0.33, 0.36, 0.36, s * GUN, 0], [1.0, 0.28, 0.3, 0.3, s * GUN, 0]], { section: 'block', cuts: [0.42, 0.62], paint: (z) => (z > 0.42 && z < 0.62 ? 'accent' : 'patch'), ends: ['dark', 'dark'] });
  k.hull([[-0.7, 0.2, 0.16, 0.16, s * 0.64, 0], [-0.3, 0.3, 0.34, 0.34, s * 0.66, 0], [0.8, 0.3, 0.34, 0.34, s * 0.66, 0], [1.14, 0.26, 0.24, 0.24, s * 0.68, 0]], { section: 'block', paint: 'body', ends: ['body', 'dark'] }); // hull between them, so that they are one
  breech(k, s, [GUN, 0, 1], 0.25, { ring: 'square', lugs: 4 });
  // Bare to your ship: two buffers that take the kick, over and under the hot tube, in a cage of slabs.
  k.rod([s * GUN, 0, -0.5], [s * GUN, 0, -1.72], 0.15, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < 4; i++) k.drum([s * GUN, 0], [[-0.82 - 0.3 * i, 0.1, 0.1, 'dark'], [-0.82 - 0.3 * i, 0.25, 0.25, i % 2 ? 'dark' : 'metal'], [-0.66 - 0.3 * i, 0.25, 0.25, 'dark'], [-0.66 - 0.3 * i, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
  runner(k, s, 'square');
  for (const up of [1, -1]) k.move([s * GUN, up * 0.3, 0.05], (st) => ({ slide: [0, up * (0.13 * st.act + 0.07 * st.recoil), 0] }), () => {
    k.hull([[-2.05, 0.17, 0.05, 0.05, s * GUN, up * 0.24], [-1.7, 0.25, 0.08, 0.08, s * GUN, up * 0.32], [-0.1, 0.27, 0.09, 0.09, s * GUN, up * 0.36], [0.15, 0.27, 0.06, 0.06, s * GUN, up * 0.4]], { section: 'block', cuts: [-1.3, -0.95], paint: (z) => (z > -1.3 && z < -0.95 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    k.rod([s * GUN, up * 0.24, 0.1], [s * GUN, up * 0.24, -1.9], 0.05, { paint: 'metal', seg: 6 });
  });
  k.move([s * GUN, 0, -1.6], slid(THROW), () => {
    k.rod([s * GUN, 0, -1.5], [s * GUN, 0, -2.95], 0.15, { paint: 'metal', seg: 8 });
    k.drum([s * GUN, 0], [[-2.66, 0.1, 0.1, 'dark'], [-2.66, 0.21, 0.21, 'patch'], [-2.2, 0.21, 0.21, 'dark'], [-2.2, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
    blockMuzzle(k, s, [GUN, 0], -3.55, 0.72, 0.25);
  });
  // The bow: three slabs in a frame, their joints lit.
  bows(k, s, ENGINE + 0.42, (up) => {
    slabWing(k, s, BOW, { up });
    brick(k, [0.36, 0.26, 0.98], [s * 1.47, up * 0.3, 0.76], 'dark');
  });
  for (const up of [1, -1]) k.rod([s * 1.36, up * 0.3, 0.4], [s * 1.36, up * 0.3, 1.24], 0.13, { paint: 'metal', seg: 6 });
  vent(k, s, (u, v, off) => body.at(mix(0.1, 0.66, v), s * mix(-0.85, 0.7, u), off), 1, { paint: 'accent' });
  // The belt that feeds it, out of the body and over into the breech.
  k.move([s * 0.66, 0.36, 0.3], (st) => ({ slide: [-s * 0.07 * st.kick, 0, 0] }), () => {
    for (let i = 0; i < 4; i++) { const u = i / 3, x = mix(0.42, 0.84, u), y = 0.4 + 0.1 * Math.sin(Math.PI * u); k.rod([s * x, y, 0.62], [s * x, y, 0.14], 0.062, { paint: 'accent', seg: 6 }); k.rod([s * x, y, 0.15], [s * x, y, 0], 0.055, { r1: 0.015, paint: 'metal', seg: 6 }); }
  });
}

/** Draws half `i` into kit `k`: 0 the Compact's, on your left, 1 the Hegemony's, on your right. */
export const drawHalf = (k, i) => (i ? hegemonyHalf(k, 1) : compactHalf(k, -1));
