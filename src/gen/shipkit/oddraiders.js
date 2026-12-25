// The odd ones the raiders fly (docs/superpowers/specs/2026-12-23-enemy-looks-design.md), drawn as raiders.js draws the
// common fighters: the drones, the scavenger, the buzzsaw, the courier, the three a side builds for itself alone and the
// mine tender. What the sim breaks off a ship (a buzzsaw's saw, an Aegis's ring, a Tether's arms, a Reaver's plates) is a
// ship of its own to it, pinned on its host's mount (sim/boss.js `pin`), so each is drawn apart from its host, in its own
// frame: its top (+Y) faces out along the mount.
import { Euler, Matrix4 } from 'three';
import { accentBand, ball, engine, hoop, mine, spar, truss, turret, wanted } from './raiderparts.js';

const TAU = 2 * Math.PI;
/** What is drawn about its host's own axes, for a part whose mount faces ahead: `at`, in the host's frame, is where the sim puts the part's middle. */
const onNose = (at) => ([x, y, z]) => [x - at[0], at[2] - z, y - at[1]];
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
      k.box([0.34, 2.2, 0.5], [1.36, 0, 0.1], { cut: 0.08 });
      for (const y of [1.36, -1.36]) k.box([2.2, 0.34, 0.5], [0, y, 0.1], { both: false, cut: 0.08 });
      for (const y of [1.3, -1.3]) k.box([0.5, 0.5, 0.62], [1.3, y, 0.1], { paint: 'accent', cut: 0.12 });
      k.box([0.08, 1.5, 0.16], [1.16, 0, -0.1], { paint: 'lamp', cut: 0 });
      for (const y of [1.16, -1.16]) k.box([1.5, 0.08, 0.16], [0, y, -0.1], { both: false, paint: 'lamp', cut: 0 });
    }, { far: true });
    engine(k, [0, 0, 1.45], 0.34, 0.26, 0.5, { ring: 'square', long: 1.2, both: false });
  } else { // a dish off a station with a bite out of it, on a tank and a motor
    const h = k.hull([[-0.35, 0.3, 0.3, 0.3], [-0.2, 0.42, 0.42, 0.42], [0.7, 0.42, 0.42, 0.42], [0.95, 0.25, 0.25, 0.25]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, h, [[0.0, 0.08], [0.18, 0.08]], 0.5, 0.15);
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
  /** A horn blown forward: `flare` [z, radius] from the throat to the lip, `t` thick at the lip; drawn round or `square`, `tall` of its width high. */
  const horn = (flare, t, { ring = 'round', seg = 24, tall = 1, body = 'body' } = {}) => {
    const [z1, r1] = flare.at(-1), at = (z, r, paint) => [z, r, r * tall, paint], back = [...flare].reverse();
    k.drum([0, 0], [...flare.map(([z, r]) => at(z, r * 0.94, 'dark')), at(z1, r1, 'accent'), at(z1 + t, r1 + t * 0.3, 'accent'), at(z1 + t * 2.4, r1 + t * 0.1, body), ...back.filter(([z]) => z > z1 + t * 2.5).map(([z, r]) => at(z, r + t * 0.3, body)), at(flare[0][0] + 0.02, flare[0][1] * 0.94, 'dark')], { ring, seg, both: false });
    k.drum([0, 0], [at(z1 + (flare.at(-2)[0] - z1) * 1.0, flare.at(-2)[1] * 0.93, 'lamp'), at(z1 + (flare.at(-2)[0] - z1) * 0.82, flare.at(-2)[1] * 0.93 + (r1 - flare.at(-2)[1]) * 0.1, 'lamp')], { ring, seg, both: false }); // the lit ring in its mouth
  };
  /** `n` turns of a coil from z0 to z1, `r` out. */
  const coil = (z0, z1, r, n, t, paint) => { const m = n * (k.fine ? 10 : 6), at = (i) => { const a = (i / m) * n * TAU; return [Math.sin(a) * r, Math.cos(a) * r, z0 + ((z1 - z0) * i) / m]; }; for (let i = 0; i < m; i++) k.rod(at(i), at(i + 1), t, { seg: 5, paint }); };
  const out = (s) => ({ slide: [0, 0, 0.42 - 0.5 * s.act] }); // the horn runs out over the tell, off the lit coil it covers
  if (side === 'compact') { // a trumpet
    ball(k, [0, 0, -0.95], 0.36, 'lamp', { both: false });
    k.hull([[-0.9, 0.3, 0.3, 0.3], [0.3, 0.34, 0.34, 0.34], [0.7, 0.62, 0.62, 0.62], [1.2, 0.6, 0.6, 0.6], [1.7, 0.34, 0.34, 0.34]], { section: 'round', smooth: true, steps: 3, paint: (z) => (z < 0.45 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    for (const z of [-0.5, -0.18, 0.14]) hoop(k, [0, 0], z, z + 0.14, 0.3, 0.47, 'lamp', { both: false, seg: 16 });
    k.move([0, 0, 0], out, () => horn([[-0.75, 0.44], [-1.1, 0.52], [-1.45, 0.72], [-1.75, 1.1], [-1.95, 1.62], [-2.02, 1.95]], 0.07), { far: true });
    k.wing([[0.45, 0, 0.6, 1.5, 0.12], [1.35, 0, 1.35, 1.9, 0.05]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
    engine(k, [0, 0, 2.2], 0.34, 0.34, 1.2, { long: 1.2, both: false });
  } else if (side === 'hegemony') { // a siren: a square horn in two steps, ribs down it
    k.box([0.62, 0.5, 0.5], [0, 0, -0.95], { both: false, paint: 'lamp', cut: 0.1, nose: [0.6, 0.6] });
    k.hull([[-0.8, 0.34, 0.28, 0.28], [0.2, 0.34, 0.28, 0.28], [0.35, 0.72, 0.5, 0.5], [1.3, 0.72, 0.5, 0.5], [1.75, 0.46, 0.34, 0.34]], { section: 'block', paint: (z) => (z < 0.3 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    for (const z of [-0.45, -0.15]) k.box([0.9, 0.76, 0.14], [0, 0, z], { both: false, paint: 'lamp', cut: 0.05 });
    k.move([0, 0, 0], out, () => {
      horn([[-0.6, 0.62], [-1.0, 0.7], [-1.05, 1.0], [-1.45, 1.12], [-2.0, 1.9]], 0.09, { ring: 'square', tall: 0.78 });
      for (const x of [0.38, 1.0]) for (const y of [1, -1]) k.box([0.1, 0.34, 0.95], [x, y * 1.0, -1.42], { paint: 'dark', rot: [y * 0.62, 0, 0], cut: 0.03 });
    }, { far: true });
    k.box([0.5, 0.42, 1.3], [0.82, 0, 0.85], { paint: 'accent', cut: 0.1, tail: [0.6, 0.7], nose: [0.7, 0.7] });
    engine(k, [0, 0, 2.25], 0.42, 0.3, 1.2, { ring: 'square', long: 1.2, both: false });
  } else { // a dish of odd plates on a pole, a coil wound down it
    const h = k.hull([[0.5, 0.36, 0.36, 0.36], [0.7, 0.54, 0.54, 0.54], [1.4, 0.5, 0.5, 0.5], [1.65, 0.34, 0.34, 0.34]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, h, [[0.78, 0.09], [0.97, 0.09]], 1.22, 0.15);
    k.rod([0, 0, 0.6], [0, 0, -1.3], 0.16, { paint: 'dark', seg: 8 });
    ball(k, [0, 0, -1.4], 0.32, 'lamp', { both: false });
    k.move([0, 0, 0], (s) => ({ turn: [0, 0, s.spin * 0.6] }), () => coil(-0.95, 0.5, 0.46, 3.5, 0.085, 'metal'));
    [[1.5, 'body'], [1.25, 'patch'], [1.6, 'body'], [1.05, 'accent'], [1.5, 'patch'], [1.35, 'body'], [1.55, 'body']].forEach(([l, paint], i) => {
      const a = (i * TAU) / 7, dir = [Math.sin(a), Math.cos(a)], tip = 0.75, at = (d) => [dir[0] * (0.3 + d * Math.sin(tip)), dir[1] * (0.3 + d * Math.sin(tip)), -0.95 - d * Math.cos(tip)];
      k.move([dir[0] * 0.3, dir[1] * 0.3, -0.95], (s) => ({ turn: [dir[1] * (0.34 * s.act - 0.2), -dir[0] * (0.34 * s.act - 0.2), 0] }), () => {
        k.box([0.62, 0.07, l], at(l / 2), { rot: leaf(a, tip), both: false, paint, nose: [1.7, 1], tail: [0.55, 1], cut: 0.02 });
        k.detail(() => k.box([0.07, 0.12, l], at(l / 2), { rot: leaf(a, tip), both: false, paint: 'dark', cut: 0.02 }));
      }, { far: true });
    });
    k.sheet([[0.4, 0.8], [1.4, 1.2], [1.4, 1.7], [0.4, 1.5]], 0, 0.06, { paint: 'patch', edge: 'dark' });
    k.sheet([[-0.4, 0.8], [-1.1, 1.0], [-1.1, 1.5], [-0.4, 1.5]], 0.1, 0.06, { paint: 'body', edge: 'dark' });
    engine(k, [0, 0, 2.2], 0.38, 0.38, 1.3, { long: 1.2, both: false });
  }
}

// ---------- the scavenger: a mouth with a belly behind it ----------
// Its jaws gape before it spits, its furnace glowing down the throat; between spits they chew on what it has caught.

function scavenger(k, side) {
  /** A jaw hung at `y` (up 1, down -1): `draw` hangs it as it is shut. */
  const jaw = (up, y, draw) => k.move([0, y, -0.9], (s) => ({ turn: [up * (0.12 + 0.5 * s.act), 0, 0] }), draw, { far: true });
  const furnace = (w, h, z) => { k.box([w, h, 0.1], [0, -0.1, z], { both: false, paint: 'soot', cut: 0.1 }); k.box([w * 0.6, h * 0.5, 0.06], [0, -0.1, z - 0.06], { both: false, paint: 'heat', cut: 0.08 }); };
  if (side === 'compact') { // a round belly, a round mouth: two half cups that part
    const h = k.hull([[-1.3, 1.25, 1.0, 1.0], [-0.3, 1.45, 1.2, 1.15], [1.1, 1.4, 1.15, 1.1], [2.1, 1.0, 0.75, 0.75], [2.6, 0.75, 0.5, 0.5]], { section: 'round', smooth: true, steps: 3, paint: 'body', ends: ['soot', 'dark'] });
    accentBand(k, h, -0.55, 0.22, 20); accentBand(k, h, 1.3, 0.14, 20);
    furnace(1.7, 1.3, -1.28);
    for (const up of [1, -1]) jaw(up, 0.75 * up, () => {
      const sec = up > 0 ? [[0, 1], [0.38, 0.92], [0.71, 0.71], [0.92, 0.38], [1, 0.04], [0, 0.04]] : [[0, -0.04], [1, -0.04], [0.92, -0.38], [0.71, -0.71], [0.38, -0.92], [0, -1]];
      k.hull([[-3.15, 0.75, 0.5, 0.5], [-2.6, 1.35, 1.0, 1.0], [-1.7, 1.55, 1.25, 1.25], [-0.95, 1.5, 1.2, 1.2]], { section: sec, both: false, paint: up > 0 ? 'body' : 'dark', ends: ['accent', 'soot'] });
      for (const x of [0.35, 1.0]) k.box([0.3, 0.42, 0.34], [x, 0.1 * up, x < 0.5 ? -3.0 : -2.55], { paint: 'metal', nose: [0.4, 0.4], cut: 0.03 });
    });
    k.box([0.7, 0.14, 0.4], [0, 1.2, -0.75], { both: false, paint: 'lamp', rot: [0.12, 0, 0], cut: 0.03 });
    engine(k, [0.55, 0, 3.1], 0.42, 0.42, 1.8, { long: 1.2 });
  } else if (side === 'hegemony') { // a bucket with teeth on a furnace
    k.box([2.9, 1.9, 3.3], [0, 0, 0.7], { both: false, cut: 0.24, tail: [0.75, 0.7] });
    furnace(2.2, 1.3, -1.0);
    for (const up of [1, -1]) jaw(up, 0.7 * up, () => {
      k.box([3.3, 0.34, 2.3], [0, 0.95 * up, -1.95], { both: false, cut: 0.1, nose: [0.92, 0.7] });
      k.box([0.26, 0.8, 1.7], [1.5, 0.6 * up, -1.7], { paint: up > 0 ? 'body' : 'dark', cut: 0.06, nose: [1, 0.4] });
      for (const x of [0.35, 1.05]) k.box([0.42, 0.62, 0.5], [x, 0.72 * up, -2.85], { paint: 'accent', nose: [0.5, 0.4], cut: 0.04 });
    });
    k.box([1.9, 0.34, 1.8], [0, 1.0, 1.0], { both: false, cut: 0.08, nose: [0.9, 0.6] });
    for (const z of [0.5, 1.0, 1.5]) k.box([2.02, 0.42, 0.18], [0, 1.0, z], { both: false, paint: 'accent', cut: 0.06 });
    k.box([1.1, 0.16, 0.08], [0, 0.82, -1.0], { both: false, paint: 'lamp', cut: 0 });
    engine(k, [0.7, 0, 3.2], 0.5, 0.42, 2.0, { ring: 'square', long: 1.1 });
  } else { // a tug's cab under two jaws that do not match, a cage of what it has eaten behind
    const h = k.hull([[-1.1, 1.0, 0.8, 0.85], [-0.7, 1.25, 1.05, 0.95], [0.2, 1.25, 1.05, 0.95], [0.4, 1.0, 0.8, 0.8]], { section: 'block', ends: ['soot', 'dark'] });
    wanted(k, h, [[-0.5, 0.13], [-0.25, 0.13]], 0.05, 0.15);
    furnace(1.7, 1.1, -1.1);
    jaw(1, 0.7, () => { k.box([2.5, 0.24, 2.0], [0, 0.85, -1.85], { both: false, paint: 'patch', cut: 0.06, nose: [0.85, 0.7] }); for (const x of [0.25, 0.85]) k.box([0.26, 0.6, 0.4], [x, 0.6, -2.65], { paint: 'metal', nose: [0.4, 0.3], cut: 0.03 }); });
    jaw(-1, -0.7, () => { // the lower one is a grab off a crane: four tines
      k.box([2.3, 0.3, 0.5], [0, -0.85, -1.2], { both: false, paint: 'dark', cut: 0.06 });
      for (const x of [0.35, 1.0]) { k.box([0.26, 0.26, 1.7], [x, -0.9, -2.0], { paint: 'accent', cut: 0.04, nose: [0.8, 0.8] }); k.box([0.24, 0.6, 0.3], [x, -0.68, -2.8], { paint: 'metal', cut: 0.03, nose: [0.5, 0.4] }); }
    });
    k.box([0.6, 0.18, 0.06], [0.4, 0.72, -1.12], { both: false, paint: 'lamp', cut: 0 });
    truss(k, [0, 0.1], 0.2, 2.5, 1.35, { bars: 6, t: 0.1, n: 2 });
    for (const [x, y, z, w, p, r] of [[-0.3, 0.2, 0.9, 1.1, 'patch', 0.5], [0.45, -0.2, 1.5, 1.0, 'dark', 0.9], [0.1, 0.65, 1.9, 0.8, 'accent', 0.2], [-0.5, -0.4, 1.9, 0.8, 'metal', 1.2]]) k.box([w, w * 0.7, w * 0.8], [x, y, z], { both: false, paint: p, rot: [r, r * 1.7, r * 0.6], cut: 0.06 });
    k.hull([[2.3, 0.8, 0.45, 0.45], [2.7, 0.9, 0.5, 0.5]], { section: 'block', paint: 'dark' });
    engine(k, [0.5, 0, 3.2], 0.42, 0.42, 2.4, { long: 1.1, both: false });
    engine(k, [-0.52, 0, 3.1], 0.36, 0.36, 2.4, { long: 1.1, both: false });
  }
}

// ---------- the buzzsaw: a saw with a motor behind it ----------
// Its guard draws back off the saw as it comes for you. The saw itself (the sim's `buzzblade`, which it spins) is `saw`.

/** What holds the saw, drawn for one laid flat or for one on edge (its plan has either), turned a quarter round for the other. */
const flatToEdge = ([x, y, z]) => [y, -x, z], edgeToFlat = ([x, y, z]) => [-y, x, z];

function buzzsaw(k, side, { alt: edge }) {
  if (side === 'compact') { // a flat saw in a half hoop, two booms to it
    const h = k.hull([[-0.7, 0.2, 0.14, 0.14], [0.2, 0.7, 0.36, 0.34], [1.6, 0.72, 0.34, 0.32], [2.2, 0.5, 0.24, 0.24]], { section: 'fold', smooth: true, steps: 3, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    accentBand(k, h, 0.35, 0.16);
    k.box([0.4, 0.1, 0.26], [0, 0.34, 0.12], { both: false, paint: 'lamp', rot: [0.2, 0, 0] });
    const mount = () => {
      k.box([0.3, 0.16, 2.5], [0, 0.4, -1.1], { both: false, paint: 'body', nose: [0.6, 0.7], rot: [-0.02, 0, 0] });
      k.move([0, 0.1, -2.24], (s) => ({ slide: [0, 0, 0.55 * s.act] }), () => { for (let i = 0; i < 7; i++) { const a = -1.35 + (i * 2.7) / 6; k.box([0.95, 0.42, 0.2], [Math.sin(a) * 1.95, 0.12, -2.24 + Math.cos(a) * 1.95], { rot: [0, a, 0], both: false, cut: 0.05, paint: i % 3 ? 'body' : 'accent' }); } }, { far: true });
    };
    if (edge) k.turned(flatToEdge, mount); else mount();
    k.wing([[0.65, 0, 0.5, 1.7, 0.16], [1.7, -0.1, 1.3, 2.1, 0.08]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') });
    engine(k, [0.35, 0, 2.75], 0.32, 0.32, 1.6, { long: 1.2 });
  } else if (side === 'hegemony') { // a sled: two runners either side of the saw, a slab over its back
    k.box([1.9, 0.7, 2.2], [0, 0, 1.0], { both: false, cut: 0.14, nose: [0.9, 0.7], tail: [0.85, 0.8] });
    k.box([1.1, 0.3, 1.3], [0, 0.45, 1.1], { both: false, cut: 0.08, nose: [0.8, 0.5] });
    k.box([0.8, 0.06, 1.0], [0, 0.62, 1.15], { both: false, paint: 'accent' });
    k.box([0.6, 0.1, 0.06], [0, 0.18, -0.1], { both: false, paint: 'lamp', cut: 0 });
    const mount = () => {
      k.box([0.5, 0.2, 2.4], [0, 0.42, -1.0], { both: false, paint: 'body', nose: [0.8, 0.8] });
      k.move([1.0, 0, 0], (s) => ({ slide: [edge ? 0 : 0.12 * s.act, 0, 0.5 * s.act] }), () => { k.box([0.36, 0.6, 2.3], [1.86, 0.1, -1.1], { cut: 0.08, nose: [0.7, 0.6] }); k.box([0.42, 0.66, 0.2], [1.86, 0.1, -0.5], { paint: 'accent', cut: 0.06 }); k.box([edge ? 1.7 : 1.0, 0.4, 0.5], [edge ? 1.0 : 1.35, 0.1, 0.05], { paint: 'dark', cut: 0.06 }); }, { far: true });
    };
    if (edge) k.turned(flatToEdge, mount); else mount();
    engine(k, [0.45, 0, 2.8], 0.4, 0.28, 1.8, { ring: 'square', long: 1.2 });
  } else { // a saw on edge in a fork, a drive belt to the motor that turns it
    const h = k.hull([[-0.4, 0.36, 0.36, 0.36], [-0.1, 0.54, 0.54, 0.54], [1.6, 0.54, 0.54, 0.54], [2.0, 0.4, 0.4, 0.4]], { section: 'facet', ends: ['dark', 'dark'] });
    wanted(k, h, [[0.2, 0.1], [0.42, 0.1]], 1.3, 0.15);
    k.box([0.26, 0.14, 0.05], [0, 0.45, -0.3], { both: false, paint: 'lamp', cut: 0 });
    const mount = () => {
      k.box([0.14, 0.4, 2.4], [0.36, 0, -1.25], { cut: 0.03, nose: [1, 0.6], paint: 'patch' });
      k.box([0.18, 0.5, 0.5], [0.37, 0, -2.2], { paint: 'dark', cut: 0.05 });
      k.rod([-0.75, 0.3, 0.6], [-0.55, 0.05, -2.2], 0.05, { paint: 'soot', seg: 5 });
      k.rod([-0.75, -0.2, 0.6], [-0.55, -0.12, -2.2], 0.05, { paint: 'soot', seg: 5 });
      k.drum([-0.78, 0.05], [[0.3, 0.3, 0.3, 'metal'], [0.9, 0.3, 0.3, 'metal'], [0.9, 0.001, 0.001]], { seg: 10, both: false });
      k.move([0, 0, -0.2], (s) => ({ turn: edge ? [0.7 * s.act, 0, 0] : [0, 0.7 * s.act, 0] }), () => { for (let i = 0; i < 4; i++) { const a = 0.55 + i * 0.42; k.box([0.5, 0.1, 0.86], [0, Math.sin(a) * 1.95, -2.2 + Math.cos(a) * 1.95], { rot: [Math.PI / 2 - a, 0, 0], both: false, paint: i === 1 ? 'patch' : 'body', cut: 0.03 }); } k.rod([0, 0.4, -0.1], [0, 1.2, -0.75], 0.07, { paint: 'metal', seg: 5 }); }, { far: true });
    };
    if (edge) mount(); else k.turned(edgeToFlat, mount);
    k.sheet([[0.45, 0.4], [1.5, 1.0], [1.5, 1.6], [0.45, 1.5]], 0.1, 0.07, { paint: 'body', edge: 'dark' });
    k.sheet([[-0.45, 0.8], [-1.3, 1.1], [-1.3, 1.7], [-0.45, 1.6]], -0.1, 0.07, { paint: 'patch', edge: 'dark' });
    engine(k, [0, 0, 2.7], 0.46, 0.46, 1.6, { long: 1, both: false });
  }
}

const SAW = 1.68, TEETH = { compact: 14, hegemony: 10, rogue: 11 };
/** The saw: its teeth in the side's colour, its hub lit both sides. */
function buzzblade(k, side) {
  const y = -0.085, r = SAW, at = (a, d) => [Math.sin(a) * d, y, Math.cos(a) * d]; // it sits a little out from its mount (sim/boss.js SEAT)
  k.drum([0, 0], [[-0.07, 0.42 * r, 0.42 * r, 'metal'], [-0.07, 0.84 * r, 0.84 * r, 'metal'], [0.07, 0.84 * r, 0.84 * r, 'metal'], [0.07, 0.42 * r, 0.42 * r, 'metal'], [-0.07, 0.42 * r, 0.42 * r]], { seg: 28, both: false, stand: [y, 0] });
  for (let i = 0; i < TEETH[side]; i++) { const a = (i * TAU) / TEETH[side]; k.box([0.34 * r, 0.13, 0.32 * r], at(a, 0.86 * r), { rot: [0, a + 0.45, 0], both: false, paint: 'accent', nose: [0.3, 0.5], tail: [0.4, 0.5], cut: 0 }); }
  for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; k.rod(at(a, 0.1 * r), at(a, 0.45 * r), 0.09, { paint: 'dark', seg: 5 }); }
  k.rod([0, y - 0.2, 0], [0, y + 0.2, 0], 0.26, { paint: 'dark', seg: 10 });
  k.box([0.24, 0.46, 0.24], [0, y, 0], { both: false, paint: 'lamp', cut: 0.04 });
}

// ---------- the courier: cargo on a needle, half of it engine ----------
// Its fins lie back as it runs, and its load turns to the next canister as it makes to drop a mine (`spin`: one more for each).

function courier(k, side) {
  const tail = (o) => { for (const [x, y] of [[0.24, 0.24], [0.24, -0.24]]) engine(k, [x, y, 3.5], 0.2, 0.2, 2.6, { long: 1.5, seg: 10, ...o }); };
  if (side === 'compact') {
    const h = k.hull([[-4.0, 0.012, 0.012, 0.012], [-2.6, 0.2, 0.2, 0.18], [-1.4, 0.36, 0.34, 0.3], [0, 0.26, 0.26, 0.26], [1.6, 0.3, 0.3, 0.3], [2.4, 0.6, 0.6, 0.6], [2.8, 0.52, 0.52, 0.52]], { section: 'round', smooth: true, steps: 3, paint: 'body', ends: [null, 'dark'] });
    accentBand(k, h, -2.2, 0.16, 20);
    k.box([0.26, 0.09, 0.3], [0, 0.3, -1.8], { both: false, paint: 'lamp', rot: [0.16, 0, 0] });
    k.move([0, 0, 0.4], (s) => ({ turn: [0, 0, (TAU / 6) * s.spin] }), () => { for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.drum([Math.sin(a) * 0.86, Math.cos(a) * 0.86], [[-1.15, 0.2, 0.2, 'accent'], [-0.95, 0.41, 0.41, 'patch'], [1.05, 0.41, 0.41, 'accent'], [1.2, 0.2, 0.2, 'dark'], [1.2, 0.001, 0.001]], { seg: 10, both: false }); } for (const z of [-0.6, 0.6]) hoop(k, [0, 0], z, z + 0.16, 1.1, 1.3, 'dark', { both: false }); }, { far: true });
    k.move([0.5, 0, 1.9], (s) => ({ turn: [0, 0.35 - 0.6 * s.speed, 0] }), () => k.wing([[0.45, 0, 1.5, 2.7, 0.12], [1.5, 0, 2.5, 3.1, 0.05]], { paint: (i, c) => (c < 0.2 ? 'accent' : 'body') }), { far: true });
    tail();
  } else if (side === 'hegemony') {
    k.hull([[-3.9, 0.14, 0.08, 0.1], [-3.2, 0.4, 0.26, 0.24], [-1.6, 0.46, 0.32, 0.28], [-1.4, 0.3, 0.22, 0.22], [1.6, 0.3, 0.22, 0.22], [1.8, 0.62, 0.5, 0.46], [2.8, 0.58, 0.46, 0.44]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    k.box([0.4, 0.1, 0.08], [0, 0.2, -3.3], { both: false, paint: 'lamp', rot: [0.3, 0, 0] });
    // Its load, no two alike: a ribbed container and a tank a side, a crate behind each, in clamps off the spine.
    k.hull([[-1.45, 0.34, 0.26, 0.3, 0.78, -0.4], [-1.25, 0.46, 0.34, 0.4, 0.78, -0.4], [0.75, 0.46, 0.34, 0.4, 0.78, -0.4], [0.9, 0.4, 0.3, 0.34, 0.78, -0.4]], { section: 'block', both: true, paint: 'patch', ends: ['accent', 'accent'] });
    for (let i = 0; i < 5; i++) k.detail(() => k.box([1.0, 0.8, 0.1], [0.78, -0.43, -1.0 + i * 0.38], { paint: 'body', cut: 0.05 }));
    k.drum([0.74, 0.42], [[-0.95, 0.001, 0.001, 'body'], [-0.85, 0.24, 0.24, 'body'], [-0.62, 0.38, 0.38, 'body'], [1.0, 0.38, 0.38, 'accent'], [1.14, 0.38, 0.38, 'body'], [1.38, 0.22, 0.22, 'dark'], [1.45, 0.001, 0.001]], { seg: 14 });
    k.box([0.84, 0.6, 0.62], [0.74, -0.42, 1.32], { paint: 'body', cut: 0.1 });
    for (const z of [-0.3, 0.45]) { k.box([0.12, 1.36, 0.14], [1.27, 0, z], { paint: 'dark', cut: 0.04 }); k.box([1.2, 0.14, 0.14], [0.7, 0, z], { paint: 'dark', cut: 0.04 }); }
    k.move([0.5, 0, 2.2], (s) => ({ turn: [0, 0.3 - 0.5 * s.speed, 0] }), () => k.box([0.8, 0.18, 0.8], [1.0, 0, 2.4], { cut: 0.05, nose: [1, 0.4], tail: [0.8, 0.8] }), { far: true });
    k.box([0.3, 0.5, 0.8], [0, 0.65, 2.2], { both: false, cut: 0.06, nose: [0.6, 0.6] });
    tail({ ring: 'square' });
  } else { // a racer's nose, a rack of whatever it was paid to carry, three engines and a fourth
    const h = k.hull([[-3.8, 0.05, 0.05, 0.05], [-3.0, 0.3, 0.26, 0.24], [-1.5, 0.42, 0.36, 0.32], [-1.1, 0.3, 0.26, 0.26]], { section: 'facet', ends: [null, 'dark'] });
    wanted(k, h, [[-2.4, 0.12], [-2.15, 0.12]], -1.6, 0.15);
    k.box([0.3, 0.1, 0.24], [0, 0.32, -2.8], { both: false, paint: 'lamp', rot: [0.2, 0, 0] });
    truss(k, [0, 0], -1.3, 2.1, 0.3, { bars: 4, t: 0.06, n: 4 });
    k.move([0, 0, 0.4], (s) => ({ turn: [0, 0, (TAU / 4) * s.spin] }), () => {
      k.drum([0.8, 0.2], [[-1.1, 0.3, 0.3, 'body'], [-0.9, 0.52, 0.52, 'body'], [1.1, 0.52, 0.52, 'accent'], [1.3, 0.3, 0.3, 'dark'], [1.3, 0.001, 0.001]], { seg: 10, both: false });
      k.drum([-0.8, -0.3], [[-0.6, 0.25, 0.25, 'patch'], [-0.4, 0.46, 0.46, 'patch'], [1.4, 0.46, 0.46, 'dark'], [1.55, 0.25, 0.25, 'dark'], [1.55, 0.001, 0.001]], { seg: 10, both: false });
      k.box([0.95, 0.8, 1.5], [-0.45, 0.72, -0.1], { both: false, paint: 'body', rot: [0, 0, 0.25], cut: 0.06 });
      k.box([0.8, 0.7, 1.1], [0.4, -0.78, 0.7], { both: false, paint: 'patch', rot: [0, 0, 0.2], cut: 0.06 });
    }, { far: true });
    k.hull([[1.9, 0.5, 0.48, 0.48], [2.7, 0.56, 0.54, 0.54]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
    k.sheet([[0.5, 1.8], [1.5, 2.6], [1.5, 3.0], [0.5, 2.7]], 0.05, 0.06, { paint: 'body', edge: 'dark' });
    k.sheet([[-0.5, 2.0], [-1.2, 2.5], [-1.2, 2.9], [-0.5, 2.7]], 0.05, 0.06, { paint: 'patch', edge: 'dark' });
    tail();
  }
}

// ---------- the Aegis: a lance through a ring ----------
// Its lance runs out as it charges. Its ring (the sim's `aegisring`, which turns it) wards the ships round it.

function aegis(k) {
  const h = k.hull([[-3.6, 0.03, 0.03, 0.03], [-2.4, 0.26, 0.24, 0.2], [-0.4, 0.42, 0.36, 0.3], [1.6, 0.48, 0.42, 0.32], [3.2, 0.34, 0.28, 0.26]], { section: 'fold', smooth: true, steps: 4, paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: [null, 'dark'] });
  accentBand(k, h, -2.2, 0.2); accentBand(k, h, 2.0, 0.14);
  k.box([0.34, 0.12, 0.5], [0, 0.34, -1.7], { both: false, paint: 'lamp', rot: [0.12, 0, 0] });
  k.hull([[-2.9, 0.12, 0.12, 0.12, 0, -0.34], [-1.0, 0.2, 0.18, 0.2, 0, -0.34], [1.2, 0.16, 0.12, 0.16, 0, -0.34]], { section: 'round', paint: 'dark', both: false, ends: ['soot', 'dark'] });
  k.move([0, -0.34, -2.9], (s) => ({ slide: [0, 0, 0.7 * (1 - s.act)] }), () => { k.rod([0, -0.34, -1.4], [0, -0.34, -4.9], 0.085, { paint: 'metal', seg: 10 }); for (const z of [-4.75, -4.3, -3.85]) hoop(k, [0, -0.34], z - 0.05, z + 0.05, 0.09, 0.19, 'accent', { both: false, seg: 12 }); }, { far: true });
  k.wing([[0.4, 0, 1.2, 2.7, 0.18], [1.6, -0.05, 2.0, 2.9, 0.1], [2.5, -0.1, 2.75, 3.2, 0.04]], { paint: (i, c) => (c < 0.14 ? 'accent' : 'body') });
  k.fin([[0, 0], [0.8, 0.9], [0.8, 1.25], [0, 1.3]], 0.08, [0, 0.36, 1.7], 0, { both: false, paint: 'accent' });
  engine(k, [0.32, 0, 3.8], 0.26, 0.26, 2.6, { long: 1.3 });
}
/** Its ring, round the hull at the mount, its lit face ahead. */
const aegisring = (k) => k.turned(onNose([0, 0, -0.4]), () => {
  hoop(k, [0, 0], -0.62, -0.12, 1.38, 1.62, 'body', { both: false, seg: 32 });
  hoop(k, [0, 0], -0.7, -0.6, 1.34, 1.56, 'accent', { both: false, seg: 32 });
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6; k.box([0.24, 0.07, 0.08], [Math.sin(a) * 1.46, Math.cos(a) * 1.5, -0.71], { rot: [0, 0, -a], both: false, paint: 'lamp', cut: 0 }); }
  for (let i = 0; i < 3; i++) { const a = ((i + 0.5) * TAU) / 3; k.box([1.05, 0.1, 0.36], [Math.sin(a) * 0.9, Math.cos(a) * 0.9, -0.37], { rot: [0, 0, Math.PI / 2 - a], both: false, paint: 'dark', nose: [1, 0.3] }); }
});

// ---------- the Tether: a pair of pincers ----------
// Its arms (the sim's `tetherarm`s) open as it takes aim with its tractor, and close on the pull. They stand where the sim
// has them to be shot: out ahead of its shoulders.

function tether(k) {
  const h = k.hull([[-3.6, 0.7, 0.34, 0.4], [-2.6, 1.0, 0.56, 0.52], [1.8, 1.1, 0.62, 0.56], [3.2, 0.85, 0.46, 0.46]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  for (const z of [-2.0, -0.9, 0.2]) k.plate(h, [z, z + 1.02], [1.2, 3], { rise: 0.05, lift: 0.12, both: true });
  k.box([1.2, 0.5, 2.0], [0, 0.78, 1.3], { both: false, cut: 0.1, nose: [0.8, 0.5] });
  k.box([0.9, 0.36, 1.1], [0, 1.15, 1.6], { both: false, cut: 0.08, nose: [0.8, 0.6] });
  k.box([1.0, 0.07, 1.6], [0, 1.03, 1.35], { both: false, paint: 'accent' });
  k.box([0.6, 0.1, 0.06], [0, 1.18, 1.03], { both: false, paint: 'lamp', cut: 0 });
  k.move([0.36, -0.26, -4.0], (s) => ({ slide: [0, 0, 0.3 * s.kick] }), () => { k.rod([0.36, -0.26, -3.2], [0.36, -0.26, -4.85], 0.11, { paint: 'metal', seg: 8, both: true }); k.box([0.3, 0.34, 0.6], [0.36, -0.26, -3.8], { paint: 'dark', cut: 0.05 }); }, { far: true });
  k.box([1.0, 1.05, 1.5], [1.3, 0, -2.4], { paint: 'accent', cut: 0.14, nose: [0.9, 0.9], tail: [0.8, 0.7] }); // the shoulder…
  k.box([0.6, 0.7, 1.3], [1.24, 0, -3.35], { paint: 'dark', cut: 0.1, nose: [0.85, 0.85] }); // …and the socket its arm stands in
  k.box([1.1, 0.3, 1.5], [1.5, 0, 1.9], { cut: 0.08, nose: [0.9, 0.6] });
  k.box([0.2, 0.8, 1.7], [2.1, 0, 2.0], { paint: 'accent', cut: 0.05, nose: [0.7, 0.4] });
  engine(k, [0.55, 0, 4.4], 0.5, 0.4, 2.8, { ring: 'square', collar: 'accent', long: 1.3 });
}
/** Its right arm, its left one's mirror image (render/actors.js). */
const tetherarm = (k) => k.turned(onNose([1.35, 0, -3.85]), () => {
  k.box([0.5, 0.6, 1.2], [1.38, 0, -2.65], { both: false, paint: 'dark', cut: 0.08 }); // its root, in the socket
  k.move([1.35, 0, -3.0], (s) => ({ turn: [0, 0, 0.2 - 0.42 * s.act] }), () => { // (a turn about the host's up, which is the arm's own z)
    k.box([0.6, 0.9, 1.6], [1.95, 0, -3.35], { both: false, cut: 0.12, rot: [0, -0.5, 0] });
    k.box([0.8, 1.15, 0.5], [2.3, 0, -3.95], { both: false, paint: 'accent', cut: 0.14, rot: [0, -0.1, 0] });
    for (const y of [0.42, -0.42]) { // two fingers, one over the other, hooked in
      k.box([0.46, 0.42, 1.1], [2.16, y, -4.4], { both: false, cut: 0.07, rot: [0, 0.34, 0], nose: [0.8, 0.8] });
      k.box([0.3, 0.3, 0.62], [1.74, y, -4.78], { both: false, paint: 'metal', rot: [0, 0.95, 0], nose: [0.3, 0.4], cut: 0.03 });
    }
    k.box([0.08, 0.26, 0.42], [1.92, 0, -4.0], { both: false, paint: 'lamp', cut: 0 }); // the tractor's coil, on its inner face
  }, { far: true });
});

// ---------- the Reaver: a stolen frigate, patched with what it took ----------
// A Compact frigate short of its ring and half a wing, a stolen turret on its back, a cutting arm under its chin that
// reaches out as it strips a ship. Its plates (the sim's `scrap`) bolt onto its flanks as it takes them.

function reaver(k) {
  const h = k.hull([[-6.9, 0.1, 0.1, 0.1], [-5.4, 0.55, 0.5, 0.45], [-2.6, 0.95, 0.85, 0.75], [1.6, 1.15, 0.95, 0.85], [4.6, 1.05, 0.85, 0.8], [5.6, 0.8, 0.65, 0.6]], { section: 'fold', smooth: true, steps: 4, paint: (z, s) => (s > 4 ? 'dark' : z > -1.4 && z < 0.6 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  wanted(k, h, [[-4.4, 0.24], [-3.9, 0.24]], -3.2, 0.15);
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
  k.move([0.35, -0.8, -2.6], (s) => ({ turn: [-2.85 * (1 - s.act), 0, 0] }), () => {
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
/** One of its plates, torn off a wreck and bolted down at its corners: bent along its length, or (`alt`) two cut square and lapped. */
function scrap(k, side, { alt: square }) {
  if (square) {
    k.box([2.7, 0.26, 2.5], [0, 0, -0.55], { both: false, paint: 'metal', cut: 0.1 });
    k.box([2.3, 0.26, 1.7], [0.1, 0.16, 1.0], { both: false, paint: 'metal', cut: 0.1 });
    k.box([1.7, 0.05, 0.24], [0, 0.15, -1.1], { both: false, paint: 'accent', cut: 0 });
  } else {
    k.box([1.7, 0.26, 3.4], [0.35, 0.02, 0], { both: false, paint: 'metal', cut: 0.1, nose: [0.8, 1] });
    k.box([1.3, 0.24, 3.0], [-0.95, -0.2, 0], { both: false, paint: 'metal', cut: 0.1, rot: [0, 0, 0.4] });
    k.box([1.3, 0.05, 0.24], [0.35, 0.16, -0.9], { both: false, paint: 'accent', cut: 0 });
  }
  for (const [x, z] of [[1.05, -1.5], [1.05, 1.4], [-0.85, -1.4], [-0.85, 1.3]]) k.rod([x, -0.2, z], [x, 0.34, z], 0.13, { both: false, paint: 'dark', seg: 6 });
}

// ---------- the mine tender: a carousel of mines ----------
// A mooring post with a wheel round it, a mine at every spoke's end; the wheel turns one place (`spin`: one more for
// each) as it makes to set one adrift from its open slip.

function tender(k) {
  k.drum([0, 0], [[-9, 0.4, 0.4, 'dark'], [-8.4, 1.6, 1.6, 'dark'], [-5.4, 2, 2, 'body'], [-3.4, 5.4, 5.4, 'body'], [-1.3, 6.8, 6.8, 'dark'], [1.3, 6.8, 6.8, 'accent'], [1.9, 6.6, 6.6, 'body'], [3.4, 5.6, 5.6, 'body'], [3.6, 3.2, 3.2, 'dark'], [5.4, 2.8, 2.8, 'body'], [6, 1.6, 1.6, 'dark'], [6.2, 2.1, 2.1, 'lamp'], [8.9, 1.9, 1.9, 'dark'], [9.2, 2.4, 2.4, 'dark'], [9.7, 0.001, 0.001, 'dark']], { seg: 20, both: false, stand: [0, 0] });
  k.drum([0, 0], [[-3.0, 5.9, 5.9, 'lamp'], [-1.9, 6.95, 6.95, 'lamp'], [-1.85, 6.7, 6.7]], { seg: 24, both: false, stand: [0, 0] });
  k.drum([0, 0], [[2.3, 6.75, 6.75, 'lamp'], [2.75, 6.5, 6.5, 'lamp'], [2.8, 6, 6]], { seg: 24, both: false, stand: [0, 0] }); // the lit line round its hub: what you find it by
  k.move([0, 0, 0], (s) => ({ turn: [0, (TAU / 8) * s.spin, 0] }), () => {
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

/** The odd ones by role, each `(k, side, { alt })` as raiders.js's (`alt`: its plan's other layout, where it has two). */
export const ODD = { shielder, pulsedrone, scavenger, buzzsaw, courier, aegis, tether, reaver, tender };
/** What the sim breaks off them, each a ship on its host's mount: drawn the same way. */
export const ODD_PARTS = { buzzblade, aegisring, tetherarm, scrap };
