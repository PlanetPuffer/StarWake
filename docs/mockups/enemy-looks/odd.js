// The odd ones, redrawn (see enemies.js): drones, the buzzsaw, the mine tender, the courier and the three a side builds
// for itself alone. What the sim already breaks off a ship (a buzzsaw's saw, an Aegis's ring, a Tether's arms, a
// Reaver's plates) is a named part here, in its place and at its size.
import { Euler, Matrix4 } from 'three';
import { accentBand, ball, engine, hoop, mine, spar, truss, turret, wanted } from './builders.js';

const TAU = 2 * Math.PI;
/** The turn of a leaf that stands at `a` round the nose, its face outward, tipped `tilt` so its front end opens out. */
const leaf = (a, tilt) => { const e = new Euler().setFromRotationMatrix(new Matrix4().makeRotationZ(-a).multiply(new Matrix4().makeRotationX(tilt))); return [e.x, e.y, e.z]; };

// ---------- the shield drone: a ring with a small body in it ----------
// The ring turns, and its lamps brighten, while it shields another.

function shielder(k, side) {
  const wheel = (s) => ({ turn: [0, 0, s.spin * 0.25] });
  if (side === 'compact') {
    k.hull([[-1.0, 0.06, 0.06, 0.06], [-0.6, 0.34, 0.34, 0.34], [0.3, 0.42, 0.42, 0.42], [1.0, 0.26, 0.26, 0.26]], { section: 'round', smooth: true, steps: 3, paint: 'body', ends: [null, 'dark'] });
    k.box([0.2, 0.2, 0.06], [0, 0, -0.98], { paint: 'lamp', cut: 0 });
    k.move([0, 0, 0.1], wheel, () => {
      hoop(k, [0, 0], -0.12, 0.3, 1.6, 1.82, 'body', { seg: 30, both: false });
      hoop(k, [0, 0], -0.19, -0.1, 1.62, 1.76, 'accent', { seg: 30, both: false });
      hoop(k, [0, 0], -0.21, -0.1, 1.55, 1.62, 'lamp', { seg: 30, both: false });
      hoop(k, [0, 0], -0.06, 0.05, 1.53, 1.62, 'lamp', { seg: 30, both: false }); // the lit line you find it by
      for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; k.box([1.3, 0.09, 0.34], [Math.sin(a) * 1.0, Math.cos(a) * 1.0, 0.1], { rot: [0, 0, Math.PI / 2 - a], both: false, paint: 'dark', nose: [1, 0.3] }); }
    }, { far: true });
    engine(k, [0, 0, 1.6], 0.3, 0.3, 0.6, { long: 1.2, both: false });
  } else if (side === 'hegemony') {
    k.box([0.86, 0.7, 1.7], [0, 0, 0.05], { both: false, cut: 0.12, nose: [0.7, 0.7] });
    k.box([0.5, 0.1, 0.06], [0, 0.05, -0.83], { both: false, paint: 'lamp', cut: 0 });
    k.box([0.6, 0.12, 0.9], [0, 0.4, 0.2], { both: false, paint: 'accent' });
    for (const [x, y] of [[1, 1], [1, -1]]) k.rod([0.3 * x, 0.25 * y, 0.15], [1.12 * x, 1.12 * y, 0.15], 0.1, { paint: 'dark', both: true, seg: 6 });
    k.move([0, 0, 0.1], (s) => ({ slide: [0, 0, -0.18 * s.act] }), () => { // a square frame, a lit bar inside each side
      k.box([0.34, 2.0, 0.5], [1.36, 0, 0.1], { cut: 0.08 });
      for (const y of [1.36, -1.36]) k.box([2.0, 0.34, 0.5], [0, y, 0.1], { both: false, cut: 0.08 });
      for (const y of [1.3, -1.3]) k.box([0.5, 0.5, 0.62], [1.3, y, 0.1], { paint: 'accent', cut: 0.12 });
      k.box([0.08, 1.5, 0.16], [1.16, 0, -0.1], { paint: 'lamp', cut: 0 });
      for (const y of [1.16, -1.16]) k.box([1.5, 0.08, 0.16], [0, y, -0.1], { both: false, paint: 'lamp', cut: 0 });
    }, { far: true });
    engine(k, [0, 0, 1.45], 0.34, 0.26, 0.5, { ring: 'square', long: 1.2, both: false });
  } else { // a dish off a station with a bite out of it, on a tank and a motor
    const h = k.hull([[-0.35, 0.3, 0.3, 0.3], [-0.2, 0.42, 0.42, 0.42], [0.7, 0.42, 0.42, 0.42], [0.95, 0.25, 0.25, 0.25]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, h, [[0.0, 0.08], [0.18, 0.08]], 0.5);
    k.move([0, 0, -0.3], (s) => ({ turn: [0, 0, s.spin * 0.12] }), () => {
      for (let i = 0; i < 8; i++) { // eight leaves, one gone and one patched
        const a = (i * TAU) / 8, at = (d, z) => [Math.sin(a) * d, Math.cos(a) * d, z];
        k.rod(at(0.25, -0.2), at(i === 2 ? 1.25 : 1.75, i === 2 ? -0.62 : -0.86), 0.045, { paint: 'metal', seg: 5 });
        if (i !== 2) k.box([0.98, 0.07, 1.36], at(1.07, -0.62), { rot: leaf(a, Math.PI / 2 - 0.42), both: false, paint: i === 5 ? 'patch' : 'body', cut: 0.02, tail: [0.42, 1] });
      }
      for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; k.rod([Math.sin(a) * 1.0, Math.cos(a) * 1.0, -0.55], [0, 0, -1.35], 0.035, { paint: 'metal', seg: 4 }); }
      k.box([0.34, 0.34, 0.34], [0, 0, -1.35], { both: false, paint: 'lamp', cut: 0.08 });
      for (let i = 0; i < 8; i++) if (i !== 2) { const a = (i * TAU) / 8; k.box([0.7, 0.06, 0.1], [Math.sin(a) * 1.66, Math.cos(a) * 1.66, -0.94], { rot: [0, 0, -a], both: false, paint: 'lamp', cut: 0 }); }
    }, { far: true });
    engine(k, [0, 0, 1.42], 0.28, 0.28, 0.6, { long: 1.2, both: false });
  }
}

// ---------- the pulse drone: a horn ----------
// Its mouth opens as its pulse winds up, and stands shut between pulses.

function pulsedrone(k, side) {
  if (side === 'compact') {
    k.hull([[-0.9, 0.5, 0.5, 0.5], [0.2, 0.6, 0.6, 0.6], [1.5, 0.34, 0.34, 0.34]], { section: 'round', smooth: true, steps: 3, paint: 'body', ends: ['soot', 'dark'] });
    hoop(k, [0, 0], -0.75, -0.55, 0.5, 0.66, 'accent', { both: false });
    ball(k, [0, 0, -1.2], 0.42, 'lamp', { both: false });
    for (let i = 0; i < 4; i++) { // four petals of a trumpet
      const a = (i * TAU) / 4 + TAU / 8, dir = [Math.sin(a), Math.cos(a)];
      k.move([dir[0] * 0.55, dir[1] * 0.55, -0.8], (s) => ({ turn: [dir[1] * (0.45 * s.act - 0.12), -dir[0] * (0.45 * s.act - 0.12), 0] }), () => {
        k.box([0.98, 0.1, 1.5], [dir[0] * 0.78, dir[1] * 0.78, -1.42], { rot: leaf(a, 0.3), both: false, nose: [1.55, 0.6], tail: [0.75, 1], cut: 0.03 });
        k.box([1.5, 0.12, 0.16], [dir[0] * 1.0, dir[1] * 1.0, -2.1], { rot: leaf(a, 0.3), both: false, paint: 'accent', cut: 0.03 });
      }, { far: true });
    }
    k.wing([[0.5, 0, 0.3, 1.2, 0.12], [1.5, 0, 1.1, 1.6, 0.06]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
    engine(k, [0, 0, 2.2], 0.36, 0.36, 1.1, { long: 1.2, both: false });
  } else if (side === 'hegemony') { // a square horn, its four flaps slabs
    k.box([1.3, 1.1, 2.2], [0, 0, 0.45], { both: false, cut: 0.16, tail: [0.75, 0.7] });
    for (const z of [0.0, 0.5, 1.0]) k.box([1.42, 1.2, 0.16], [0, 0, z], { both: false, paint: 'accent', cut: 0.16 });
    k.box([0.7, 0.6, 0.4], [0, 0, -0.85], { both: false, paint: 'lamp', cut: 0.06 });
    k.move([0.6, 0, -0.6], (s) => ({ turn: [0, -(0.05 + 0.5 * s.act), 0] }), () => { k.box([0.2, 1.25, 1.6], [0.72, 0, -1.35], { cut: 0.05, nose: [1, 1.25] }); k.box([0.24, 1.6, 0.18], [0.73, 0, -2.1], { paint: 'accent', cut: 0.04 }); }, { far: true });
    for (const y of [1, -1]) k.move([0, 0.5 * y, -0.6], (s) => ({ turn: [y * (0.05 + 0.5 * s.act), 0, 0] }), () => { k.box([1.05, 0.2, 1.6], [0, 0.62 * y, -1.35], { both: false, cut: 0.05, nose: [1.25, 1] }); k.box([1.3, 0.24, 0.18], [0, 0.63 * y, -2.1], { both: false, paint: 'accent', cut: 0.04 }); }, { far: true });
    k.box([0.8, 0.24, 1.2], [1.0, 0, 0.9], { cut: 0.06, tail: [0.8, 0.8] });
    engine(k, [0, 0, 2.25], 0.42, 0.3, 1.2, { ring: 'square', long: 1.2, both: false });
  } else { // a coil on a pole: three rings of three sizes, and the ball they feed
    const h = k.hull([[0.3, 0.4, 0.4, 0.4], [0.5, 0.52, 0.52, 0.52], [1.4, 0.5, 0.5, 0.5], [1.6, 0.36, 0.36, 0.36]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, h, [[0.6, 0.09], [0.8, 0.09]], 1.15);
    k.rod([0, 0, 0.4], [0, 0, -1.7], 0.16, { paint: 'dark', seg: 8 });
    ball(k, [0, 0, -1.95], 0.42, 'lamp', { both: false });
    [[-0.1, 1.15, 'body'], [-0.7, 0.92, 'patch'], [-1.25, 0.66, 'body']].forEach(([z, r, paint], i) => k.move([0, 0, z], (s) => ({ slide: [0, 0, -0.16 * i * s.act], turn: [0, 0, s.spin * (i % 2 ? -0.2 : 0.2)] }), () => {
      hoop(k, [0, 0], z - 0.13, z + 0.13, r - 0.2, r, paint, { both: false, seg: 16 });
      for (let j = 0; j < 3; j++) { const a = (j * TAU) / 3 + i; k.rod([Math.sin(a) * 0.1, Math.cos(a) * 0.1, z], [Math.sin(a) * (r - 0.1), Math.cos(a) * (r - 0.1), z], 0.05, { paint: 'metal', seg: 5 }); }
    }, { far: true }));
    for (const [x, y] of [[0.5, 0.5], [-0.62, 0.1], [0.2, -0.6]]) k.rod([x * 0.8, y * 0.8, 0.7], [x * 1.5, y * 1.5, -0.1], 0.05, { paint: 'accent', seg: 5 });
    k.sheet([[0.4, 0.6], [1.5, 1.0], [1.5, 1.5], [0.4, 1.4]], 0, 0.06, { paint: 'patch', edge: 'dark' });
    k.sheet([[-0.4, 0.6], [-1.2, 0.8], [-1.2, 1.4], [-0.4, 1.4]], 0.1, 0.06, { paint: 'body', edge: 'dark' });
    engine(k, [0, 0, 2.2], 0.38, 0.38, 1.3, { long: 1.2, both: false });
  }
}

// ---------- the scavenger: a crab with a mouth ----------
// Its claws reach out and its jaws part before it spits.

function scavenger(k, side) {
  /** An arm from its shoulder out and forward to a claw of two fingers, spread as it is about to spit. */
  const arm = (x, z, { both = true, paint = 'body', reach = 1, name } = {}) => {
    const s0 = Math.sign(x), out = Math.abs(x), at = (dx, y, dz) => [s0 * (out + dx * reach), y, z + dz * reach];
    k.move([x, 0, z], (s) => ({ turn: [0, -s0 * (0.28 * s.act - 0.1), 0] }), () => {
      k.rod(at(0, 0, 0), at(1.0, -0.1, -0.9), 0.2, { paint: 'dark', seg: 8, both });
      k.box([0.44, 0.44, 0.44], at(1.0, -0.1, -0.9), { paint: 'accent', both, cut: 0.1 });
      k.rod(at(1.0, -0.1, -0.9), at(0.7, -0.15, -2.3), 0.17, { paint: 'metal', seg: 8, both });
      k.box([0.42, 0.4, 0.5], at(0.7, -0.15, -2.4), { paint, both, cut: 0.08 });
      for (const f of [1, -1]) k.box([0.13, 0.3, 0.95], at(0.7 + 0.22 * f, -0.15, -2.95), { rot: [0, -s0 * 0.22 * f, 0], paint, both, nose: [0.4, 0.5], cut: 0.03 });
    }, { far: true, name });
  };
  if (side === 'compact') {
    const h = k.hull([[-1.5, 0.95, 0.72, 0.72], [-0.6, 1.2, 0.95, 0.85], [1.4, 1.05, 0.85, 0.75], [2.5, 0.75, 0.5, 0.5]], { section: 'round', smooth: true, steps: 3, paint: (z, s) => (s > 11 ? 'dark' : 'body'), ends: ['soot', 'dark'] });
    accentBand(k, h, -0.75, 0.2, 20);
    k.drum([0, -0.1], [[-1.45, 0.5, 0.45, 'fire', 0.6], [-1.45, 0.001, 0.001]], { seg: 14, both: false });
    for (const y of [1, -1]) k.move([0, 0.35 * y, -1.4], (s) => ({ turn: [y * (0.12 + 0.4 * s.act), 0, 0] }), () => k.box([1.8, 0.16, 1.1], [0, 0.72 * y - 0.05, -1.85], { both: false, rot: [-0.25 * y, 0, 0], nose: [0.7, 0.4], cut: 0.05, paint: y > 0 ? 'body' : 'dark' }), { far: true });
    k.box([0.7, 0.14, 0.4], [0, 0.95, -0.55], { both: false, paint: 'lamp', rot: [0.25, 0, 0], cut: 0.03 });
    k.drum([0, 0], [[-0.3, 0.7, 0.7, 'dark'], [0.12, 0.66, 0.66, 'dark'], [0.12, 0.58, 0.58, 'body'], [0.27, 0.48, 0.48, 'body'], [0.33, 0.24, 0.24, 'accent'], [0.34, 0.001, 0.001]], { seg: 18, both: false, stand: [0.72, 0.9] }); // its hopper's dome
    arm(1.05, -0.3);
    engine(k, [0.55, 0, 3.0], 0.42, 0.42, 1.8, { long: 1.2 });
  } else if (side === 'hegemony') { // a bucket with teeth on a slab
    k.box([2.5, 1.5, 3.6], [0, 0, 0.6], { both: false, cut: 0.2, tail: [0.85, 0.75] });
    k.box([1.8, 1.0, 0.1], [0, -0.1, -1.22], { both: false, paint: 'soot', cut: 0.05 });
    k.box([1.2, 0.5, 0.06], [0, -0.1, -1.29], { both: false, paint: 'fire', cut: 0.05 });
    for (const y of [1, -1]) k.move([0, 0.5 * y, -1.1], (s) => ({ turn: [y * (0.1 + 0.4 * s.act), 0, 0] }), () => {
      k.box([2.3, 0.3, 1.3], [0, 0.7 * y, -1.75], { both: false, cut: 0.08, nose: [0.9, 0.7] });
      for (const x of [0.25, 0.8]) k.box([0.28, 0.34, 0.5], [x, 0.55 * y, -2.4], { paint: 'accent', nose: [0.5, 0.3], cut: 0.03 });
    }, { far: true });
    k.box([1.7, 0.34, 2.0], [0, 0.88, 0.9], { both: false, cut: 0.08, nose: [0.9, 0.6] });
    for (const z of [0.3, 1.0, 1.7]) k.box([1.82, 0.4, 0.18], [0, 0.89, z], { both: false, paint: 'accent', cut: 0.06 });
    k.box([1.0, 0.14, 0.08], [0, 0.62, -1.24], { both: false, paint: 'lamp', cut: 0 });
    arm(1.2, 0.1, { reach: 1.02 });
    engine(k, [0.65, 0, 3.1], 0.5, 0.4, 2.0, { ring: 'square', long: 1.1 });
  } else { // a tug's cab, an open cage of what it has eaten, one good arm and one crane
    const h = k.hull([[-1.3, 0.8, 0.6, 0.65], [-0.9, 1.0, 0.85, 0.75], [0.2, 1.0, 0.85, 0.75], [0.4, 0.8, 0.6, 0.6]], { section: 'block', ends: ['soot', 'dark'] });
    wanted(k, h, [[-0.6, 0.13], [-0.35, 0.13]], 0.05);
    k.box([1.0, 0.5, 0.05], [0, -0.1, -1.33], { both: false, paint: 'fire', cut: 0.05 });
    for (const y of [1, -1]) k.move([0, 0.4 * y, -1.2], (s) => ({ turn: [y * (0.1 + 0.45 * s.act), 0, 0] }), () => {
      k.box([1.7, 0.18, 1.0], [0, 0.6 * y, -1.75], { both: false, paint: y > 0 ? 'patch' : 'body', cut: 0.05, nose: [0.8, 0.6] });
      for (const x of [0, 0.55]) k.box([0.2, 0.3, 0.36], [x, 0.48 * y, -2.2], { paint: 'metal', nose: [0.3, 0.3], cut: 0.02 });
    }, { far: true });
    k.box([0.5, 0.16, 0.06], [0.3, 0.45, -1.32], { both: false, paint: 'lamp', cut: 0 });
    truss(k, [0, 0.1], 0.2, 2.4, 1.05, { bars: 6, t: 0.09, n: 2 });
    for (const [x, y, z, w, p, r] of [[-0.3, 0.1, 0.9, 0.9, 'patch', 0.5], [0.35, -0.1, 1.5, 0.8, 'dark', 0.9], [0.1, 0.5, 1.9, 0.6, 'accent', 0.2], [-0.4, -0.3, 1.9, 0.6, 'metal', 1.2]]) k.box([w, w * 0.7, w * 0.8], [x, y, z], { both: false, paint: p, rot: [r, r * 1.7, r * 0.6], cut: 0.06 });
    arm(0.95, -0.4, { both: false });
    arm(-0.95, -0.2, { both: false, paint: 'patch', reach: 0.9 });
    k.hull([[2.3, 0.7, 0.4, 0.4], [2.7, 0.8, 0.45, 0.45]], { section: 'block', paint: 'dark' });
    engine(k, [0.48, 0, 3.15], 0.4, 0.4, 2.4, { long: 1.1, both: false });
    engine(k, [-0.5, 0, 3.05], 0.34, 0.34, 2.4, { long: 1.1, both: false });
  }
}

// ---------- the buzzsaw: a saw with a motor behind it ----------
// The saw (the sim's `buzzblade`, a part of its own) turns, and its guard draws back as it comes for you.

/** The saw: `r` wide, flat (`up`) or on edge, its teeth in the side's colour. */
function saw(k, [x, y, z], r, flat, teeth = 14) {
  const at = (a, d, h = 0) => (flat ? [x + Math.sin(a) * d, y + h, z + Math.cos(a) * d] : [x + h, y + Math.sin(a) * d, z + Math.cos(a) * d]);
  k.move([x, y, z], (s) => ({ turn: flat ? [0, s.spin, 0] : [s.spin, 0, 0] }), () => {
    if (flat) k.drum([x, 0], [[-0.07, 0.42 * r, 0.42 * r, 'metal'], [-0.07, 0.84 * r, 0.84 * r, 'metal'], [0.07, 0.84 * r, 0.84 * r, 'metal'], [0.07, 0.42 * r, 0.42 * r, 'metal'], [-0.07, 0.42 * r, 0.42 * r]], { seg: 28, both: false, stand: [y, z] });
    else for (let i = 0; i < 14; i++) { const a = (i * TAU) / 14; k.box([0.14, 0.42 * r, (TAU / 14) * 0.68 * r], at(a, 0.63 * r), { rot: [-a + Math.PI / 2, 0, 0], both: false, paint: 'metal', cut: 0 }); }
    for (let i = 0; i < teeth; i++) { const a = (i * TAU) / teeth, turn = flat ? [0, a + 0.45, 0] : [-a - 0.45, 0, 0]; k.box([flat ? 0.34 * r : 0.13, flat ? 0.13 : 0.34 * r, 0.32 * r], at(a, 0.86 * r), { rot: turn, both: false, paint: 'accent', nose: [0.3, 0.5], tail: [0.4, 0.5], cut: 0 }); }
    for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; k.rod(at(a, 0.1 * r), at(a, 0.45 * r), 0.09, { paint: 'dark', seg: 5 }); }
    k.rod(flat ? [x, y - 0.2, z] : [x - 0.2, y, z], flat ? [x, y + 0.2, z] : [x + 0.2, y, z], 0.26, { paint: 'dark', seg: 10 });
  }, { far: true, name: 'saw' });
}
function buzzsaw(k, side) {
  const R = 1.68;
  if (side === 'compact') { // a flat saw in a half hoop, two booms to it
    const h = k.hull([[-0.7, 0.2, 0.14, 0.14], [0.2, 0.7, 0.36, 0.34], [1.6, 0.72, 0.34, 0.32], [2.2, 0.5, 0.24, 0.24]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    accentBand(k, h, 0.35, 0.16);
    k.box([0.4, 0.1, 0.26], [0, 0.34, 0.12], { both: false, paint: 'lamp', rot: [0.2, 0, 0] });
    k.box([0.3, 0.16, 2.5], [0, 0.4, -1.1], { both: false, paint: 'body', nose: [0.6, 0.7], rot: [-0.02, 0, 0] });
    saw(k, [0, 0.16, -2.24], R, true);
    k.move([0, 0.1, -2.24], (s) => ({ slide: [0, 0, 0.55 * s.act] }), () => { for (let i = 0; i < 7; i++) { const a = -1.35 + (i * 2.7) / 6; k.box([0.95, 0.42, 0.2], [Math.sin(a) * 1.95, 0.12, -2.24 + Math.cos(a) * 1.95], { rot: [0, a, 0], both: false, cut: 0.05, paint: i % 3 ? 'body' : 'accent' }); } }, { far: true });
    k.wing([[0.65, 0, 0.5, 1.7, 0.16], [1.7, -0.1, 1.3, 2.1, 0.08]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
    engine(k, [0.35, 0, 2.75], 0.32, 0.32, 1.6, { long: 1.2 });
  } else if (side === 'hegemony') { // a sled: two runners either side of the saw, a slab over its back
    k.box([1.9, 0.7, 2.2], [0, 0, 1.0], { both: false, cut: 0.14, nose: [0.9, 0.7], tail: [0.85, 0.8] });
    k.box([1.1, 0.3, 1.3], [0, 0.45, 1.1], { both: false, cut: 0.08, nose: [0.8, 0.5] });
    k.box([0.8, 0.06, 1.0], [0, 0.62, 1.15], { both: false, paint: 'accent' });
    k.box([0.6, 0.1, 0.06], [0, 0.18, -0.1], { both: false, paint: 'lamp', cut: 0 });
    saw(k, [0, 0.16, -2.24], R, true, 10);
    k.box([0.5, 0.2, 2.4], [0, 0.42, -1.0], { both: false, paint: 'body', nose: [0.8, 0.8] });
    k.move([1.0, 0, 0], (s) => ({ slide: [0.12 * s.act, 0, 0.5 * s.act] }), () => { k.box([0.36, 0.6, 2.3], [1.86, 0.1, -1.1], { cut: 0.08, nose: [0.7, 0.6] }); k.box([0.42, 0.66, 0.2], [1.86, 0.1, -0.5], { paint: 'accent', cut: 0.06 }); k.box([1.0, 0.4, 0.5], [1.35, 0.1, 0.05], { paint: 'dark', cut: 0.06 }); }, { far: true });
    engine(k, [0.45, 0, 2.8], 0.4, 0.28, 1.8, { ring: 'square', long: 1.2 });
  } else { // a saw on edge in a fork, a drive belt to the motor that turns it
    const h = k.hull([[-0.4, 0.36, 0.36, 0.36], [-0.1, 0.54, 0.54, 0.54], [1.6, 0.54, 0.54, 0.54], [2.0, 0.4, 0.4, 0.4]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, h, [[0.2, 0.1], [0.42, 0.1]], 1.3);
    k.box([0.26, 0.14, 0.05], [0, 0.45, -0.3], { both: false, paint: 'lamp', cut: 0 });
    k.box([0.14, 0.4, 2.4], [0.36, 0, -1.25], { cut: 0.03, nose: [1, 0.6], paint: 'patch' });
    k.box([0.18, 0.5, 0.5], [0.37, 0, -2.2], { paint: 'dark', cut: 0.05 });
    saw(k, [0, 0, -2.2], R, false, 11);
    k.rod([-0.75, 0.3, 0.6], [-0.55, 0.05, -2.2], 0.05, { paint: 'soot', seg: 5 });
    k.rod([-0.75, -0.2, 0.6], [-0.55, -0.12, -2.2], 0.05, { paint: 'soot', seg: 5 });
    k.drum([-0.78, 0.05], [[0.3, 0.3, 0.3, 'metal'], [0.9, 0.3, 0.3, 'metal'], [0.9, 0.001, 0.001]], { seg: 10, both: false });
    k.move([0, 0, -0.2], (s) => ({ turn: [0.7 * s.act, 0, 0] }), () => { for (let i = 0; i < 4; i++) { const a = 0.55 + i * 0.42; k.box([0.5, 0.1, 0.86], [0, Math.sin(a) * 1.95, -2.2 + Math.cos(a) * 1.95], { rot: [Math.PI / 2 - a, 0, 0], both: false, paint: i === 1 ? 'patch' : 'body', cut: 0.03 }); } k.rod([0, 0.4, -0.1], [0, 1.2, -0.75], 0.07, { paint: 'metal', seg: 5 }); }, { far: true });
    k.sheet([[0.45, 0.4], [1.5, 1.0], [1.5, 1.6], [0.45, 1.5]], 0.1, 0.07, { paint: 'body', edge: 'dark' });
    k.sheet([[-0.45, 0.8], [-1.3, 1.1], [-1.3, 1.7], [-0.45, 1.6]], -0.1, 0.07, { paint: 'patch', edge: 'dark' });
    engine(k, [0, 0, 2.7], 0.46, 0.46, 1.6, { long: 1, both: false });
  }
}

// ---------- the courier: cargo on a needle, half of it engine ----------
// Its fins lie back as it runs, and its cargo ring turns to the next canister as it drops a mine behind it.

function courier(k, side) {
  const tail = (o) => { for (const [x, y] of [[0.24, 0.24], [0.24, -0.24]]) engine(k, [x, y, 3.5], 0.2, 0.2, 2.6, { long: 1.5, seg: 10, ...o }); };
  if (side === 'compact') {
    const h = k.hull([[-4.0, 0.012, 0.012, 0.012], [-2.6, 0.2, 0.2, 0.18], [-1.4, 0.36, 0.34, 0.3], [0, 0.26, 0.26, 0.26], [1.6, 0.3, 0.3, 0.3], [2.4, 0.6, 0.6, 0.6], [2.8, 0.52, 0.52, 0.52]], { section: 'round', smooth: true, steps: 3, paint: 'body', ends: [null, 'dark'] });
    accentBand(k, h, -2.2, 0.16, 20);
    k.box([0.26, 0.09, 0.3], [0, 0.3, -1.8], { both: false, paint: 'lamp', rot: [0.16, 0, 0] });
    k.move([0, 0, 0.4], (s) => ({ turn: [0, 0, (Math.PI / 3) * s.act + s.spin * 0.05] }), () => { for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.drum([Math.sin(a) * 0.62, Math.cos(a) * 0.62], [[-0.7, 0.14, 0.14, 'accent'], [-0.58, 0.27, 0.27, 'patch'], [1.1, 0.27, 0.27, 'accent'], [1.22, 0.14, 0.14, 'dark'], [1.22, 0.001, 0.001]], { seg: 10, both: false }); } hoop(k, [0, 0], 0.15, 0.35, 0.8, 0.94, 'dark', { both: false }); }, { far: true });
    k.move([0.5, 0, 1.9], (s) => ({ turn: [0, 0.35 - 0.6 * s.speed, 0] }), () => k.wing([[0.45, 0, 1.5, 2.7, 0.12], [1.5, 0, 2.5, 3.1, 0.05]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') }), { far: true });
    tail();
  } else if (side === 'hegemony') {
    k.hull([[-3.9, 0.14, 0.08, 0.1], [-3.2, 0.4, 0.26, 0.24], [-1.6, 0.46, 0.32, 0.28], [-1.4, 0.3, 0.22, 0.22], [1.6, 0.3, 0.22, 0.22], [1.8, 0.62, 0.5, 0.46], [2.8, 0.58, 0.46, 0.44]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    k.box([0.4, 0.1, 0.08], [0, 0.2, -3.3], { both: false, paint: 'lamp', rot: [0.3, 0, 0] });
    for (const z of [-0.85, 0.15, 1.15]) for (const y of [0.24, -0.24]) k.box([0.6, 0.42, 0.84], [0.56, y, z], { paint: 'patch', cut: 0.05 }); // crates in two rows
    for (const z of [-0.35, 0.65]) k.box([1.9, 1.02, 0.12], [0, 0, z], { both: false, paint: 'accent', cut: 0.1 });
    k.move([0.5, 0, 2.2], (s) => ({ turn: [0, 0.3 - 0.5 * s.speed, 0] }), () => k.box([0.8, 0.18, 0.8], [1.0, 0, 2.4], { cut: 0.05, nose: [1, 0.4], tail: [0.8, 0.8] }), { far: true });
    k.box([0.3, 0.5, 0.8], [0, 0.65, 2.2], { both: false, cut: 0.06, nose: [0.6, 0.6] });
    tail({ ring: 'square' });
  } else { // a racer's nose, a rack of whatever it was paid to carry, three engines and a fourth
    const h = k.hull([[-3.8, 0.05, 0.05, 0.05], [-3.0, 0.3, 0.26, 0.24], [-1.5, 0.42, 0.36, 0.32], [-1.1, 0.3, 0.26, 0.26]], { section: 'facet', ends: [null, 'dark'] });
    wanted(k, h, [[-2.4, 0.12], [-2.15, 0.12]], -1.6);
    k.box([0.3, 0.1, 0.24], [0, 0.32, -2.8], { both: false, paint: 'lamp', rot: [0.2, 0, 0] });
    truss(k, [0, 0], -1.3, 2.1, 0.3, { bars: 4, t: 0.06, n: 4 });
    k.move([0, 0, 0.4], (s) => ({ turn: [0, 0, 0.5 * s.act] }), () => {
      k.drum([0.62, 0.1], [[-0.8, 0.2, 0.2, 'body'], [-0.65, 0.34, 0.34, 'body'], [1.0, 0.34, 0.34, 'accent'], [1.15, 0.2, 0.2, 'dark'], [1.15, 0.001, 0.001]], { seg: 10, both: false });
      k.drum([-0.6, -0.15], [[-0.4, 0.15, 0.15, 'patch'], [-0.25, 0.3, 0.3, 'patch'], [1.4, 0.3, 0.3, 'dark'], [1.5, 0.15, 0.15, 'dark'], [1.5, 0.001, 0.001]], { seg: 10, both: false });
      k.box([0.6, 0.5, 1.2], [-0.35, 0.6, 0.0], { both: false, paint: 'body', rot: [0, 0, 0.3], cut: 0.05 });
      k.box([0.5, 0.44, 0.9], [0.25, -0.62, 0.7], { both: false, paint: 'patch', rot: [0, 0, 0.2], cut: 0.05 });
    }, { far: true });
    k.hull([[1.9, 0.5, 0.48, 0.48], [2.7, 0.56, 0.54, 0.54]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
    k.sheet([[0.5, 1.8], [1.5, 2.6], [1.5, 3.0], [0.5, 2.7]], 0.05, 0.06, { paint: 'body', edge: 'dark' });
    k.sheet([[-0.5, 2.0], [-1.2, 2.5], [-1.2, 2.9], [-0.5, 2.7]], 0.05, 0.06, { paint: 'patch', edge: 'dark' });
    tail();
  }
}

// ---------- the Aegis: a lance through a ring ----------
// Its ring (the sim's `aegisring`) turns while it wards the ships round it; its lance runs out as it charges.

function aegis(k) {
  const h = k.hull([[-3.6, 0.03, 0.03, 0.03], [-2.4, 0.26, 0.24, 0.2], [-0.4, 0.42, 0.36, 0.3], [1.6, 0.48, 0.42, 0.32], [3.2, 0.34, 0.28, 0.26]], { section: 'fold', smooth: true, steps: 4, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
  accentBand(k, h, -2.2, 0.2); accentBand(k, h, 2.0, 0.14);
  k.box([0.34, 0.12, 0.5], [0, 0.34, -1.7], { both: false, paint: 'lamp', rot: [0.12, 0, 0] });
  k.hull([[-2.9, 0.12, 0.12, 0.12, 0, -0.34], [-1.0, 0.2, 0.18, 0.2, 0, -0.34], [1.2, 0.16, 0.12, 0.16, 0, -0.34]], { section: 'round', paint: 'dark', both: false, ends: ['soot', 'dark'] });
  k.move([0, -0.34, -2.9], (s) => ({ slide: [0, 0, 0.7 * (1 - s.act)] }), () => { k.rod([0, -0.34, -1.4], [0, -0.34, -4.9], 0.085, { paint: 'metal', seg: 10 }); for (const z of [-4.75, -4.3, -3.85]) hoop(k, [0, -0.34], z - 0.05, z + 0.05, 0.09, 0.19, 'accent', { both: false, seg: 12 }); }, { far: true });
  k.move([0, 0, -0.4], (s) => ({ turn: [0, 0, s.spin * 0.2] }), () => {
    hoop(k, [0, 0], -0.62, -0.12, 1.38, 1.62, 'body', { both: false, seg: 32 });
    hoop(k, [0, 0], -0.7, -0.6, 1.34, 1.56, 'accent', { both: false, seg: 32 });
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.box([0.24, 0.07, 0.08], [Math.sin(a) * 1.46, Math.cos(a) * 1.5, -0.71], { rot: [0, 0, -a], both: false, paint: 'lamp', cut: 0 }); }
    for (let i = 0; i < 3; i++) { const a = ((i + 0.5) * TAU) / 3; k.box([1.05, 0.1, 0.36], [Math.sin(a) * 0.9, Math.cos(a) * 0.9, -0.37], { rot: [0, 0, Math.PI / 2 - a], both: false, paint: 'dark', nose: [1, 0.3] }); }
  }, { far: true, name: 'ring' });
  k.wing([[0.4, 0, 1.2, 2.7, 0.18], [1.6, -0.05, 2.0, 2.9, 0.1], [2.5, -0.1, 2.75, 3.2, 0.04]], { paint: (i, c) => (c < 0.14 ? 'accent' : 'body') });
  k.fin([[0, 0], [0.8, 0.9], [0.8, 1.25], [0, 1.3]], 0.08, [0, 0.36, 1.7], 0, { both: false, paint: 'accent' });
  engine(k, [0.32, 0, 3.8], 0.26, 0.26, 2.6, { long: 1.3 });
}

// ---------- the Tether: a pair of pincers ----------
// Its arms (the sim's `tetherarm`s) open as it takes aim with its tractor, and close on the pull.

function tether(k) {
  const h = k.hull([[-3.6, 0.7, 0.34, 0.4], [-2.6, 1.0, 0.56, 0.52], [1.8, 1.1, 0.62, 0.56], [3.2, 0.85, 0.46, 0.46]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  for (const z of [-2.0, -0.9, 0.2]) k.plate(h, [z, z + 1.02], [1.2, 3], { rise: 0.05, lift: 0.12, both: true });
  k.box([1.2, 0.5, 2.0], [0, 0.78, 1.3], { both: false, cut: 0.1, nose: [0.8, 0.5] });
  k.box([0.9, 0.36, 1.1], [0, 1.15, 1.6], { both: false, cut: 0.08, nose: [0.8, 0.6] });
  k.box([1.0, 0.07, 1.6], [0, 1.03, 1.35], { both: false, paint: 'accent' });
  k.box([0.6, 0.1, 0.06], [0, 1.18, 1.03], { both: false, paint: 'lamp', cut: 0 });
  k.move([0.36, -0.26, -4.0], (s) => ({ slide: [0, 0, 0.3 * s.kick] }), () => { k.rod([0.36, -0.26, -3.2], [0.36, -0.26, -4.85], 0.11, { paint: 'metal', seg: 8, both: true }); k.box([0.3, 0.34, 0.6], [0.36, -0.26, -3.8], { paint: 'dark', cut: 0.05 }); }, { far: true });
  k.box([1.0, 1.05, 1.5], [1.3, 0, -2.4], { paint: 'accent', cut: 0.14, nose: [0.9, 0.9], tail: [0.8, 0.7] }); // the shoulder
  k.move([1.35, 0, -3.0], (s) => ({ turn: [0, 0.2 - 0.42 * s.act, 0] }), () => {
    k.box([0.6, 0.9, 1.6], [1.95, 0, -3.35], { cut: 0.12, rot: [0, -0.5, 0] });
    k.box([0.8, 1.15, 0.5], [2.3, 0, -3.95], { paint: 'accent', cut: 0.14, rot: [0, -0.1, 0] });
    for (const y of [0.42, -0.42]) { // two fingers, one over the other, hooked in
      k.box([0.46, 0.42, 1.1], [2.16, y, -4.4], { cut: 0.07, rot: [0, 0.34, 0], nose: [0.8, 0.8] });
      k.box([0.3, 0.3, 0.62], [1.74, y, -4.78], { paint: 'metal', rot: [0, 0.95, 0], nose: [0.3, 0.4], cut: 0.03 });
    }
    k.box([0.08, 0.26, 0.42], [1.92, 0, -4.0], { paint: 'lamp', cut: 0 }); // the tractor's coil, on its inner face
  }, { far: true, name: 'arm' });
  k.box([1.1, 0.3, 1.5], [1.5, 0, 1.9], { cut: 0.08, nose: [0.9, 0.6] });
  k.box([0.2, 0.8, 1.7], [2.1, 0, 2.0], { paint: 'accent', cut: 0.05, nose: [0.7, 0.4] });
  engine(k, [0.55, 0, 4.4], 0.5, 0.4, 2.8, { ring: 'square', collar: 'accent', long: 1.3 });
}

// ---------- the Reaver: a stolen frigate, patched with what it took ----------
// A Compact frigate short of its ring and half a wing, a stolen turret on its back, a cutting arm under its chin that
// reaches out as it strips a ship. Its plates (the sim's `scrap`) bolt onto its flanks as it takes them.

function reaver(k) {
  const h = k.hull([[-6.9, 0.1, 0.1, 0.1], [-5.4, 0.55, 0.5, 0.45], [-2.6, 0.95, 0.85, 0.75], [1.6, 1.15, 0.95, 0.85], [4.6, 1.05, 0.85, 0.8], [5.6, 0.8, 0.65, 0.6]], { section: 'fold', smooth: true, steps: 4, paint: (z, s) => (s > 4 ? 'dark' : z > -1.4 && z < 0.6 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  wanted(k, h, [[-4.4, 0.24], [-3.9, 0.24]], -3.2);
  k.box([0.5, 0.16, 0.4], [0, 0.6, -5.0], { both: false, paint: 'lamp', rot: [0.2, 0, 0] });
  for (const z of [1.5, 3.4]) k.box([2.7, 2.1, 0.5], [0, 0.04, z], { both: false, cut: 0.5, paint: 'patch' }); // two armour collars off a Hegemony ship
  for (const [x, y, z] of [[0.42, 0.42, -5.9], [-0.46, 0.3, -5.8], [0.3, -0.4, -5.7]]) k.box([0.16, 0.3, 0.2], [x, y, z], { both: false, paint: 'dark', rot: [0, 0, -Math.atan2(x, y)] }); // stubs of its ring
  turret(k, 'rogue', [0, 1.49, -0.23], 0, { u: 1.2 });
  // One good wing; the other its bare ribs, a plate left on them.
  k.wing([[1.0, 0, -0.6, 3.0, 0.34], [2.8, -0.3, 1.0, 3.2, 0.18], [4.4, -0.6, 2.7, 3.7, 0.07]], { both: false, paint: (i, c) => (c < 0.12 ? 'accent' : i ? 'dark' : 'body') });
  k.rod([-1.0, 0, -0.4], [-3.4, -0.4, 1.9], 0.13, { paint: 'metal', seg: 6 });
  for (const [x0, z0, x1, z1] of [[-1.5, 0.1, -1.5, 2.7], [-2.3, 0.9, -2.3, 2.9], [-3.0, 1.55, -3.0, 2.6]]) k.rod([x0, -0.1, z0], [x1, -0.1, z1], 0.08, { paint: 'metal', seg: 5 });
  k.sheet([[-1.0, 1.0], [-2.2, 1.4], [-2.2, 2.9], [-1.0, 2.9]], -0.02, 0.12, { paint: 'patch', edge: 'dark' });
  // The arm: a shoulder under the chin, two bones and a cutting claw, folded back along the keel until it wants something.
  k.move([0.35, -0.8, -2.6], (s) => ({ turn: [0.75 - 0.75 * s.act, 0, 0] }), () => {
    k.box([0.7, 0.6, 0.8], [0.35, -0.95, -2.6], { both: false, paint: 'accent', cut: 0.1 });
    spar(k, [0.35, -1.0, -2.8], [0.35, -1.5, -5.4], 0.16, 0.09, { n: 5 });
    k.box([0.5, 0.5, 0.5], [0.35, -1.5, -5.5], { both: false, paint: 'dark', cut: 0.1 });
    for (const a of [0, 2.1, 4.2]) k.box([0.18, 0.2, 1.3], [0.35 + Math.sin(a) * 0.34, -1.5 + Math.cos(a) * 0.34, -6.2], { both: false, paint: 'metal', rot: [Math.cos(a) * 0.18, -Math.sin(a) * 0.18, 0], nose: [0.3, 0.3], cut: 0.03 });
    k.box([0.16, 0.16, 0.16], [0.35, -1.5, -5.85], { both: false, paint: 'lamp', cut: 0 });
  }, { far: true, name: 'claw' });
  for (const [x, z, w] of [[0.95, -2.9, 0.9], [-0.98, 0.9, 1.1], [1.1, 4.4, 0.8]]) k.box([0.12, w * 0.8, w * 1.3], [x, 0.25, z], { both: false, paint: 'patch', rot: [0, 0, x > 0 ? 0.35 : -0.35], cut: 0.03 });
  engine(k, [0.75, 0, 6.6], 0.62, 0.62, 4.8, { long: 1.2, both: false });
  engine(k, [-0.75, 0, 6.4], 0.55, 0.55, 4.8, { ring: 'square', long: 1.2, both: false });
}

// ---------- the mine tender: a carousel of mines ----------
// A mooring post with a wheel round it, a mine at every spoke's end; the wheel turns one place each time it sets one
// adrift from its open slip.

function tender(k) {
  k.drum([0, 0], [[-9, 0.4, 0.4, 'dark'], [-8.4, 1.6, 1.6, 'dark'], [-5.4, 2, 2, 'body'], [-3.4, 5.4, 5.4, 'body'], [-1.3, 6.8, 6.8, 'dark'], [1.3, 6.8, 6.8, 'accent'], [1.9, 6.6, 6.6, 'body'], [3.4, 5.6, 5.6, 'body'], [3.6, 3.2, 3.2, 'dark'], [5.4, 2.8, 2.8, 'body'], [6, 1.6, 1.6, 'dark'], [8.6, 0.8, 0.8, 'dark'], [9, 0.001, 0.001, 'dark']], { seg: 20, both: false, stand: [0, 0] });
  for (const a of [0.4, 2.5, 4.6]) k.box([1.8, 0.6, 0.4], [Math.sin(a) * 2.95, 4.5, Math.cos(a) * 2.95], { both: false, paint: 'lamp', rot: [0, a, 0], cut: 0.05 });
  k.move([0, 0, 0], (s) => ({ turn: [0, (TAU / 8) * s.act + s.spin * 0.02, 0] }), () => {
    k.drum([0, 0], [[-0.6, 10.6, 10.6, 'dark'], [-0.6, 11.6, 11.6, 'body'], [0.6, 11.6, 11.6, 'dark'], [0.6, 10.6, 10.6, 'dark'], [-0.6, 10.6, 10.6]], { seg: 32, both: false, stand: [0, 0] });
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8, at = (d, y = 0) => [Math.sin(a) * d, y, Math.cos(a) * d];
      k.box([1.5, 1.3, 5.2], at(8.8), { both: false, rot: [0, a, 0], paint: 'dark', cut: 0.2, tail: [0.7, 0.8] });
      if (i === 0) continue; // the open slip
      k.box([2.4, 0.5, 1.4], at(12.1, 1.5), { both: false, rot: [0, a, 0], paint: 'accent', cut: 0.12 });
      k.box([2.4, 0.5, 1.4], at(12.1, -1.5), { both: false, rot: [0, a, 0], paint: 'dark', cut: 0.12 });
      mine(k, at(13.3), 1.5, { both: false });
    }
  }, { far: true });
  for (const [y, l] of [[6.6, 4.2], [-6.8, 3.4]]) for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + y; k.rod([0, y, 0], [Math.sin(a) * l, y + Math.sign(y) * 0.8, Math.cos(a) * l], 0.16, { paint: 'metal', seg: 5 }); }
}

/** The odd ones by role, each `(k, side)` as enemies.js's. */
export const ODD = { shielder, pulsedrone, scavenger, tender, buzzsaw, courier, reaver, tether, aegis };
