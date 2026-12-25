// The Ringfort and the Ironmaw (docs/superpowers/specs/2026-12-23-enemy-looks-design.md), drawn with the ships' kit a
// part at a time: what the sim breaks off each is a ship of its own to it, pinned on its host's mount (sim/boss.js
// `pin`), so each is drawn apart from its host, in its own frame: its top (+Y) faces out along the mount, or its front
// (-Z) for a pulser and a vent. All in the world's units, at the sizes of DRAWN; how big each stands is `unitOf`'s, from
// what the sim hits and turns (shipplan.js ringfortDesign, ironmawDesign). `state.act` is its tell (render/raidertells.js).
import { ball } from './raiderparts.js';

const TAU = 2 * Math.PI, DEG = Math.PI / 180;

// ---------- the Ringfort ----------

const FORT = 60, CANNON = 24.13, RING = 60, SECTIONS = 20; // its radius, its siege guns' height off its middle, a ring's radius and its plates
const PYLON = 43.6;                                        // where a pylon's middle stands along its spoke

/** The keep, in the round, its belt a lit furnace behind shutters that part before a pulse, a siege gun on its roof and another under it. */
function ringfort(k) {
  const keep = { ring: 'square', both: false, stand: [0, 0] };
  k.drum([0, 0], [[-19.6, 8.4, 8.4, 'dark'], [-19.2, 9.4, 9.4, 'body'], [-15.6, 10.4, 10.4, 'accent'], [-14.6, 11.6, 11.6, 'body'], [-10.4, 16.4, 16.4, 'body'], [-5.6, 17.4, 17.4, 'dark'], [-4.8, 15.2, 15.2, 'soot'], [-2.6, 13.4, 13.4, 'lamp'], [2.6, 13.4, 13.4, 'soot'], [4.8, 15.2, 15.2, 'dark'], [5.6, 17.4, 17.4, 'body'], [10.4, 16.4, 16.4, 'body'], [14.6, 11.6, 11.6, 'accent'], [15.6, 10.4, 10.4, 'body'], [19.2, 9.4, 9.4, 'dark'], [19.6, 8.4, 8.4, 'dark'], [19.6, 0.001, 0.001]], keep);
  for (const up of [1, -1]) k.move([0, 0, 0], (s) => ({ slide: [0, up * 3.9 * s.act, 0] }), () => k.drum([0, 0], up > 0 ? [[0.35, 14.4, 14.4, 'body'], [0.35, 15.9, 15.9, 'accent'], [1.1, 16.2, 16.2, 'body'], [4.7, 16.2, 16.2, 'dark'], [4.7, 14.4, 14.4]] : [[-4.7, 14.4, 14.4, 'dark'], [-4.7, 16.2, 16.2, 'body'], [-1.1, 16.2, 16.2, 'accent'], [-0.35, 15.9, 15.9, 'body'], [-0.35, 14.4, 14.4]], keep), { far: true });
  for (const [x, z] of [[1, 1], [1, -1]]) for (const up of [1, -1]) { // buttresses down its corners
    k.box([3.2, 11.5, 3.4], [x * 12.9, up * 10.2, z * 12.9], { rot: [0, (x * z * Math.PI) / 4, 0], paint: 'dark', cut: 0.6 });
    k.box([1.4, 9, 6], [x * 12.2, up * 12.2, z * 12.2], { rot: [0, (x * z * Math.PI) / 4, 0], paint: 'body', cut: 0.4 });
  }
  k.detail(() => { for (const [dx, z] of [[4.6, 17], [-4.6, 17]]) for (const y of [7.6, -7.6]) { k.box([4.2, 1.5, 1.1], [dx, y, z], { both: false, paint: 'dark', cut: 0.2 }); k.box([4.2, 1.5, 1.1], [dx, y, -z], { both: false, paint: 'dark', cut: 0.2 }); k.box([1.1, 1.5, 4.2], [17, y, dx], { paint: 'dark', cut: 0.2 }); } });
  for (const [n, up] of [[0, 1], [1, -1]]) { // its siege guns, a drum each sunk in the roof, the barrel out over its edge
    const y = up * CANNON, t = (s) => s.turrets[n];
    k.drum([0, 0], up > 0 ? [[19.2, 7.6, 7.6, 'dark'], [21.4, 6.6, 6.6, 'soot'], [21.4, 0.001, 0.001]] : [[-21.4, 0.001, 0.001, 'soot'], [-21.4, 6.6, 6.6, 'dark'], [-19.2, 7.6, 7.6]], { seg: 20, both: false, stand: [0, 0] });
    k.move([0, y, 0], (s) => ({ turn: [0, up * t(s).yaw, 0] }), () => { // the lower one turns about its own up (sim/pivots.js)
      const house = [[-3.4, 5.4, 'body'], [1.2, 5.2, 'accent'], [2.0, 4.9, 'body'], [4.0, 3.2, 'dark'], [4.4, 0.001]].map(([h, r, p]) => [up * h, r, r, p]);
      k.drum([0, 0], up > 0 ? house : house.map((r, i) => [r[0], r[1], r[2], house[i - 1]?.[3]]).reverse(), { seg: 16, both: false, stand: [y, 0] });
      k.box([4.2, 5.2, 6.4], [2.9, y, 0.6], { paint: 'body', cut: 0.8, nose: [0.7, 0.8] });
      k.move([0, y, 0], (s) => ({ turn: [up * t(s).pitch, 0, 0], slide: [0, 0, 1.6 * t(s).kick] }), () => {
        k.box([2.6, 3.4, 5], [0, y, -3.6], { both: false, paint: 'dark', cut: 0.5 });
        k.drum([0, y], [[-14.9, 0.001, 0.001, 'soot'], [-14.9, 1.0, 1.0, 'soot'], [-15.4, 1.0, 1.0, 'soot'], [-15.4, 1.75, 1.75, 'dark'], [-13.4, 1.75, 1.75, 'metal'], [-13.3, 1.2, 1.2, 'metal'], [-8.6, 1.35, 1.35, 'accent'], [-7.8, 1.35, 1.35, 'dark'], [-5, 1.6, 1.6]], { seg: 14, both: false });
        k.move([0, y, 0], (s) => ({ slide: [0, 0, -9.6 * t(s).load] }), () => k.drum([0, y], [[-3.6, 1.2, 1.2, 'lamp'], [-3.6, 2.1, 2.1, 'lamp'], [-2.2, 1.3, 1.3]], { seg: 10, both: false }), { far: true }); // a lit collar, out of sight in the house, that runs up the barrel as it is about to fire
      }, { far: true });
    }, { far: true });
  }
  for (const [deg, tip] of [[60, 40], [180, -40], [300, 40]]) { // a girder out to each pylon, and the foot it stands on
    const a = deg * DEG, e = tip * DEG, n = [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)], side = [Math.cos(a), 0, Math.sin(a)];
    const on = (d, w = 0) => n.map((v, j) => v * d + side[j] * w);
    for (const w of [-2.4, 2.4]) k.rod(on(15, w * 1.6), on(36, w * 0.5), 0.55, { paint: 'metal', seg: 5 });
    k.detail(() => { for (let q = 0; q < 5; q++) { const f = (d, w) => on(d, w * (3.8 - (2.6 * (d - 15)) / 21)); k.rod(f(15 + q * 4.2, q % 2 ? 1 : -1), f(19.2 + q * 4.2, q % 2 ? -1 : 1), 0.3, { paint: 'metal', seg: 4 }); } });
    k.rod(on(35), on(38), 3.6, { r1: 2.6, paint: 'dark', seg: 8 });
    k.detail(() => k.rod(on(38), on(40.5), 1.6, { r1: 1.2, paint: 'dark', seg: 8 })); // into the pylon's base, whatever each one's size
  }
}

/** A ring: two bare rails all the way round, and on three quarters of it armoured plates standing between them, lit; the quarter without them, round its own -Z, is the gap you fly through. */
function ring(k) {
  const H = 0.2 * RING, T = 0.045 * RING, chord = 2 * Math.sin(Math.PI / SECTIONS) * RING * 1.03;
  const at = (a, d, y = 0) => [Math.sin(a) * d, y, -Math.cos(a) * d];
  for (let i = 0; i < SECTIONS; i++) {
    const a = (i * TAU) / SECTIONS, gap = Math.min(a, TAU - a) < Math.PI / 4, o = { both: false, rot: [0, -a, 0] };
    for (const y of [-0.42, 0.42]) k.box([chord, 0.09 * H, T * 0.8], at(a, RING, y * H), { ...o, paint: gap ? 'metal' : 'dark', cut: 0 });
    if (gap) { k.detail(() => k.rod(at(a - Math.PI / SECTIONS, RING, -0.4 * H), at(a + Math.PI / SECTIONS, RING, 0.4 * H), 0.03 * H, { seg: 4, paint: 'metal' })); continue; }
    k.box([chord * 0.9, H * (i % 2 ? 0.98 : 0.74), T], at(a, RING), { ...o, paint: i % 5 === 2 ? 'patch' : 'body', cut: T * 0.3 }); // plates stand by turns, as a wall's do
    k.box([chord * 0.5, H * 0.1, T * 0.3], at(a, RING + T * 0.56), { ...o, paint: 'lamp', cut: 0 });
    k.detail(() => { if (i % 4 === 1) k.box([chord * 0.34, H * 1.04, T * 1.35], at(a, RING), { ...o, paint: 'accent', cut: T * 0.2 }); });
  }
  for (let j = 0; j < 4; j++) { // the housings its turrets stand in, sunk in the wall
    const a = Math.PI / 4 + 1.5 * Math.PI * ((j + 0.5) / 4);
    k.box([5.6, 5.2, 4.2], at(a, RING + 0.6, (j % 2 ? -1 : 1) * H * 0.25), { both: false, rot: [0, -a, 0], paint: 'dark', cut: 0.9 });
  }
}

/** A ring's turret: a ball in a collar, twin barrels out of it. */
function fortturret(k) {
  const t = (s) => s.turrets[0], y = 0.55;
  k.detail(() => k.drum([0, 0], [[-2.4, 2.5, 2.5, 'dark'], [-0.4, 2.7, 2.7, 'dark'], [0, 2.4, 2.4, 'dark'], [0, 0.001, 0.001]], { seg: 10, both: false, stand: [0, 0] }));
  k.move([0, y, 0], (s) => ({ turn: [0, t(s).yaw, 0] }), () => {
    ball(k, [0, y, 0], 2.2, 'body', { both: false, seg: 10 });
    k.box([0.5, 0.3, 1.4], [0, y + 2.1, 0.2], { both: false, paint: 'lamp', cut: 0 });
    k.move([0, y, 0], (s) => ({ turn: [t(s).pitch, 0, 0], slide: [0, 0, 0.6 * t(s).kick] }), () => { for (const x of [-0.7, 0.7]) k.rod([x, y, -1.4], [x, y, -3.6], 0.42, { paint: 'metal', seg: 5 }); }, { far: true });
  }, { far: true });
}

/** A pylon: a lamp held in claws on the end of its spoke. */
function pylon(k) {
  const on = (d, r = 0, b = 0) => [Math.cos(b) * r, d - PYLON, Math.sin(b) * r];
  k.rod(on(38), on(39.4), 2.8, { paint: 'accent', seg: 8 });
  ball(k, on(42.6), 2.6, 'lamp', { both: false, seg: 12 });
  for (let q = 0; q < 4; q++) {
    const b = (q * TAU) / 4;
    k.rod(on(38.5, 2.5, b), on(42, 4.2, b), 0.7, { paint: 'body', seg: 4 });
    k.rod(on(42, 4.2, b), on(46.4, 1.7, b), 0.7, { r1: 0.2, paint: 'body', seg: 4 });
  }
}

// ---------- the Ironmaw ----------

const U = 9.0533;                 // the Ironmaw is planned in units of this
const RAIL = 3.25;                // its railgun's axis, over its middle, in them
const heat = 'vein', lit = 'lamp'; // its furnace always burns; its lamps are its tells

/** A mining engine that walks into rock mouth first: armour lapped down its back over a furnace, jaws that open before they slam, a railgun lying along its spine. */
function ironmaw(k) {
  const put = (draw) => k.place([0, 0, 0], U, draw);
  put(() => {
    // Its trunk, a furnace in a cradle: what is seen between its plates burns.
    k.hull([[-5.2, 2.2, 1.0, 1.25], [0, 2.45, 1.1, 1.4], [6, 2.4, 1.1, 1.35], [9.2, 1.9, 0.95, 1.05]], { section: 'belt', paint: 'soot', ends: ['dark', 'dark'] });
    // Armour down its back in four lengths, lapped like a beetle's: over each flank a case that rises to a ridge and rakes back, a trench left between them for what it carries.
    [[-5.4, -1.5, 3.0, 1.0], [-1.7, 2.3, 3.12, 1.08], [2.1, 6.1, 3.05, 1.0], [5.9, 9.6, 2.7, 0.84]].forEach(([z0, z1, w, t], n) => {
      k.hull([[z0, w * 0.78, 1.36, 1.2], [z1, w * 0.78, 1.36, 1.2]], { section: 'block', paint: 'dark' });
      for (const s of [1, -1]) k.hull([[z0, 0.42, 0.5 * t, 1.3, s * (w - 0.72), 0.55], [z0 + 0.5, 0.62, 0.95 * t, 1.75, s * (w - 0.6), 0.5], [z1 - 0.7, 0.74, 1.3 * t, 1.8, s * (w - 0.46), 0.6], [z1, 0.6, 1.62 * t, 1.5, s * (w - 0.36), 0.75], [z1 + 0.55, 0.1, 1.72 * t, -1.2 * t, s * (w - 0.3), 0.8]], { section: [[-0.55, 1], [0.1, 1], [0.8, 0.35], [1, -0.1], [0.86, -0.8], [0.4, -1], [-0.8, -1]], paint: (z, q) => (Math.abs(q) > 3 && Math.abs(q) < 4 ? (n % 2 ? 'accent' : 'patch') : 'body'), ends: ['dark', 'dark'] });
    });
    // Three grapples a side, folded along its belly: what holds it to the rock it eats.
    for (const [z, l] of [[-2.9, 1], [0.9, 1.1], [4.7, 0.95]]) for (const s of [1, -1]) {
      k.hull([[-0.5, 0.2, 0.3, 0.3], [0, 0.34, 0.42, 0.42], [2.3 * l, 0.2, 0.26, 0.26]].map(([d, a, b, c]) => [z + d, a, b, c, s * (3.0 + 0.36 * Math.max(0, d)), -1.0 - 0.42 * Math.max(0, d)]), { section: 'block', paint: 'dark' });
      k.rod([s * (3.0 + 0.83 * l), -1.0 - 0.96 * l, z + 2.35 * l], [s * (2.9 + 0.7 * l), -2.6, z + 0.5], 0.24, { r1: 0.05, paint: 'metal', seg: 6 });
      k.rod([s * (3.0 + 0.83 * l), -0.8 - 0.96 * l, z + 2.3 * l], [s * (3.0 + 0.83 * l), -1.2 - 0.96 * l, z + 2.4 * l], 0.34, { paint: 'accent', seg: 8 });
    }
    for (const z of [-1.6, 2.2, 6.0]) k.box([5.2, 2.5, 0.2], [0, -0.1, z], { both: false, paint: heat, cut: 0.3 });
    k.hull([[-3.6, 1.3, 0.3, 0.3, 0, -1.55], [-3.0, 1.75, 0.3, 0.52, 0, -1.55], [7.4, 1.6, 0.3, 0.52, 0, -1.55], [8, 1.1, 0.3, 0.3, 0, -1.55]], { section: 'block', paint: 'dark' });
    for (let i = 0; i < 6; i++) k.box([1.15, 0.05, 0.5], [0, -2.09, -2.4 + i * 0.32 + (i > 1 ? 3.1 : 0) + (i > 3 ? 1.6 : 0)], { both: false, paint: heat, cut: 0 });
    // The neck's trench, then its head: cheeks, brow and the frame of the mouth.
    k.hull([[-5.9, 2.0, 1.5, 1.3], [-4.8, 2.5, 1.3, 1.3]], { section: 'block', paint: 'dark' });
    for (const s of [1, -1]) k.hull([[-10.3, 0.5, 1.15, 1.2, s * 3.35, 0.1], [-9.2, 0.72, 1.75, 1.75, s * 3.3, 0.15], [-6.4, 0.85, 2.0, 1.75, s * 3.15, 0.15], [-5.0, 0.6, 1.3, 1.2, s * 2.6, 0.1]], { section: 'block', paint: (z) => (z < -9.4 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    k.box([5.6, 3.0, 0.2], [0, 0.1, -6.3], { both: false, paint: heat, cut: 0.4 }); // the furnace down its throat
    for (const s of [1, -1]) { // the arm that holds a saw off each cheek: a yoke off its shoulder, over the wheel and down its far side to the hub, which stands between where its two plans have it
      k.hull([[-9.75, 0.5, 0.36, 0.3, s * 4.4, 1.7], [-8.45, 0.85, 0.7, 0.5, s * 4.2, 2.3], [-6.6, 0.8, 0.8, 0.7, s * 3.8, 1.7], [-5.0, 0.4, 0.5, 0.6, s * 3.1, 1.0]], { section: 'belt', paint: 'body', ends: ['accent', 'dark'] });
      k.hull([[-0.95, 0.2, 0.16, 0.2], [0, 0.3, 0.2, 0.24], [2.45, 0.36, 0.2, 0.28]].map(([d, a, b, c]) => [d - 8.95, a, b, c, s * 5.12, 0.2 + 0.65 * Math.max(0, d)]), { section: 'block', paint: 'dark' });
      k.box([1.3, 0.5, 0.8], [s * 4.75, 1.85, -6.7], { both: false, paint: 'dark', cut: 0.14 });
      k.rod([s * 3.7, 0.2, -8.95], [s * 5.3, 0.2, -8.95], 0.42, { paint: 'metal', seg: 10 });
    }
    for (const [at, n] of [[[3, 0.6, -3.6], [1, 0, 0]], [[-3, 0.6, -3.6], [-1, 0, 0]], [[0, 1.4, 9], [0, 1, 0]]]) k.rod(at, at.map((v, i) => v + 0.3 * n[i]), 0.6, { paint: 'dark', seg: 10 }); // the sockets its pulsers leave
    k.detail(() => { for (const s of [1, -1]) for (const z of [6.9, 7.6, 8.3]) k.box([0.5, 0.12, 0.34], [s * 2.0, 1.52 + (z - 6.9) * 0.16, z], { both: false, paint: heat, rot: [-0.3, 0, 0], cut: 0 }); }); // its stacks, low in the last plate's ridges
    k.hull([[-1.9, 0.5, 0.5, 0.3, 0, 1.5], [-1.3, 1.05, 1.0, 0.3, 0, 1.5], [1.3, 1.05, 1.0, 0.3, 0, 1.5], [2.6, 0.5, 0.4, 0.3, 0, 1.5]], { section: 'belt', paint: 'dark' }); // its railgun's cradle, sunk in the trench down its spine
  });
  k.move([0, 0.05 * U, -7.8 * U], (s) => ({ turn: [s.spin * 0.7, 0, 0] }), () => put(() => { // the roller in its mouth, turning toward you
    const roll = 1.05;
    k.rod([-2.7, 0.05, -7.8], [2.7, 0.05, -7.8], roll, { paint: 'dark', seg: 14 });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const a = ((j + (i % 2) / 2) * TAU) / 6, x = -2.25 + i * 0.9; k.rod([x, 0.05 + Math.cos(a) * roll * 0.9, -7.8 + Math.sin(a) * roll * 0.9], [x, 0.05 + Math.cos(a) * (roll + 0.55), -7.8 + Math.sin(a) * (roll + 0.55)], 0.24, { r1: 0.03, paint: 'accent', seg: 5 }); }
  }), { far: true });
  for (const up of [1, -1]) k.move([0, up * 1.5 * U, -5.6 * U], (s) => ({ turn: [up * (up > 0 ? 0.42 : 0.3) * s.act, 0, 0] }), () => put(() => { // its jaws: the upper swings on the hinge behind its brow, the lower drops to meet the rock
    const y = up > 0 ? 1.95 : -1.75;
    k.hull(up > 0
      ? [[-11.0, 2.3, 0.18, 0.34, 0, y], [-10.3, 2.95, 0.5, 0.34, 0, y], [-8.4, 3.3, 0.85, 0.3, 0, y], [-6.6, 3.1, 0.95, 0.3, 0, y], [-5.6, 2.3, 0.6, 0.3, 0, y]]
      : [[-11.2, 2.5, 0.2, 0.16, 0, y], [-10.4, 2.95, 0.28, 0.4, 0, y], [-8.2, 3.0, 0.3, 0.75, 0, y], [-6.4, 2.7, 0.3, 0.7, 0, y], [-5.6, 2.0, 0.3, 0.4, 0, y]], { section: 'belt', paint: (z) => (z < -10.5 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    for (let i = 0; i < 5; i++) for (const s of i ? [1, -1] : [1]) { const x = s * i * 0.62; k.hull([[-11.75 + 0.05 * i, 0.05, 0.05, 0.05, x, y - up * 0.42], [-11.0, 0.22, 0.2, 0.2, x, y - up * 0.12], [-10.4, 0.25, 0.22, 0.22, x, y]], { section: 'block', paint: 'metal' }); } // digging teeth
    if (up > 0) for (const s of [1, -1]) { k.box([0.9, 0.16, 0.12], [s * 1.7, y + 0.62, -10.05], { both: false, paint: lit, rot: [0.7, 0, s * -0.12], cut: 0 }); k.box([0.4, 0.5, 2.8], [s * 1.6, y + 0.85, -7.6], { both: false, paint: 'dark', cut: 0.1, nose: [1, 0.3] }); }
  }), { far: true });
  k.move([0, RAIL * U, 0], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => { // the railgun: two rails with the shot's light between them
    put(() => { k.hull([[-1.2, 0.7, 0.4, 0.75, 0, 3.05], [-0.6, 1.0, 0.72, 0.85, 0, 3.05], [0.8, 0.95, 0.7, 0.85, 0, 3.05], [1.7, 0.5, 0.35, 0.6, 0, 3.05]], { section: 'fold', paint: 'body', ends: ['dark', 'dark'] }); k.box([0.5, 0.5, 0.9], [0, 3.1, 1.9], { both: false, paint: 'dark', cut: 0.1 }); });
    k.move([0, RAIL * U, 0], (s) => ({ turn: [s.turrets[0].pitch, 0, 0], slide: [0, 0, 1.0 * U * s.turrets[0].kick] }), () => put(() => {
      for (const s of [1, -1]) k.hull([[-8.3, 0.1, 0.3, 0.3, s * 0.32, RAIL], [-7.2, 0.14, 0.42, 0.42, s * 0.32, RAIL], [-1.0, 0.18, 0.5, 0.5, s * 0.34, RAIL]], { section: 'block', paint: (z) => (z < -7.2 ? 'accent' : 'metal') });
      k.box([0.3, 0.16, 7.0], [0, RAIL, -4.7], { both: false, paint: lit, cut: 0 });
      for (const z of [-7.0, -5.4, -3.8, -2.2]) k.box([1.12, 1.1, 0.34], [0, RAIL, z], { both: false, paint: 'dark', cut: 0.14 });
    }), { far: true });
  }, { far: true });
  k.hull([[8.6 * U, 15, 13, 13, 14.48, -1.81], [9.7 * U, 17, 15, 15, 14.48, -1.81]], { section: 'round', paint: 'dark', both: true });
  k.bell([14.48, -1.81, 107], 15, 15, { long: 1.0, seg: 24 });
}

/** A saw on its cheek: a wheel, its axis its top, hooks round it leaning back from the way it turns. */
function saw(k) {
  const R = 2.7 * U, at = (d, a) => [Math.cos(a) * d, 0, -Math.sin(a) * d], disc = (r, h, paint, seg) => k.rod([0, -h * U, 0], [0, h * U, 0], r, { paint, seg });
  disc(R, 0.13, 'metal', 24);
  disc(R * 0.66, 0.19, 'dark', 18);
  for (let i = 0; i < 5; i++) { const a = ((i + 0.5) * TAU) / 5; k.box([0.16 * U, 0.44 * U, 0.9 * U], at(1.05 * U, a), { both: false, rot: [0, a, 0], paint: lit, cut: 0 }); }
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9;
    k.rod(at(R - 0.5 * U, a), at(R + 0.25 * U, a - 0.12), 0.42 * U, { r1: 0.3 * U, paint: 'accent', seg: 5 });
    k.rod(at(R + 0.2 * U, a - 0.1), at(R + 0.92 * U, a - 0.34), 0.32 * U, { r1: 0.03 * U, paint: 'accent', seg: 5 });
  }
}

/** One of the banks down its back, lit in its turn as the railgun charges. */
function capacitor(k) {
  const can = (from, to, r, paint, r1 = r) => k.rod([0, from * U - 4.54, 0], [0, to * U - 4.54, 0], r * U, { r1: r1 * U, paint, seg: 10 });
  can(0, 0.28, 0.62, 'dark');
  can(0.28, 1.02, 0.48, 'body');
  for (const d of [0.42, 0.78]) can(d, d + 0.14, 0.54, lit);
  can(1.02, 1.24, 0.36, 'accent', 0.2);
}

/** A shock machine: a horn on a stub, a lit ring at its mouth, and the small engine it flies free on. */
function pulser(k) {
  k.rod([0, 0, 2.7], [0, 0, 0.3], 3.2, { paint: 'dark', seg: 10 });
  k.rod([0, 0, 0.3], [0, 0, -2.05], 2.6, { r1: 3.6, paint: 'body', seg: 12 });
  k.rod([0, 0, -1.87], [0, 0, -2.3], 3.0, { paint: lit, seg: 12 });
  k.bell([0, 0, 3.9], 1.2, 1.2, { long: 1, seg: 8, both: false });
}

/** A gear on its flank, its hub lit while it is jammed. */
function gear(k) {
  const y = 1.97, wheel = (h, r, paint, seg) => k.rod([0, y - h * U, 0], [0, y + h * U, 0], r * U, { paint, seg });
  wheel(0.1, 0.46, 'dark', 14);
  wheel(0.16, 0.2, 'metal', 8);
  wheel(0.18, 0.1, lit, 8);
  for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10; k.box([0.22 * U, 0.18 * U, 0.16 * U], [Math.cos(a) * 0.5 * U, y, -Math.sin(a) * 0.5 * U], { both: false, rot: [0, a, 0], paint: 'dark', cut: 0 }); }
}

/** One of the furnace's two vents, in its belly. */
function mawvent(k) {
  k.box([11.3, 9, 3.8], [0, 0, 1.98], { both: false, paint: 'dark', cut: 1.1 });
  for (const y of [-2.6, 0, 2.6]) k.box([9.2, 1.4, 0.54], [0, y, 0], { both: false, paint: heat, cut: 0 });
}

/** What draws each (raiders.js drawRaider). */
export const BOSS_DRAW = { ringfort, ring, fortturret, pylon, ironmaw, saw, capacitor, pulser, gear, mawvent };
/** Each one's radius, as it is drawn. */
export const DRAWN = Object.freeze({ ringfort: FORT, ring: 61.5, fortturret: 3.65, pylon: 5.6, ironmaw: 120, saw: 33.6, capacitor: 6.5, pulser: 3.9, gear: 5.5, mawvent: 6.9 });
/** The parts of each host that are drawn here under another name than their role's: other bosses carry them too, drawn as they were. */
export const HOSTED = Object.freeze({ ringfort: { turret: 'fortturret' }, ironmaw: { vent: 'mawvent' } });
/** Where each one's gun mounts stand, in its plan's order. */
export const BOSS_MOUNTS = { ringfort: [[0, CANNON, 0], [0, -CANNON, 0]], fortturret: [[0, 0.55, 0]], ironmaw: [[0, RAIL * U, 0]] };
/** How many of the world's units one drawn unit of `plan` is: a host's by where its gun turns and a ring's by where its wall stands, whatever its look reaches to besides. */
const UNIT = {
  ringfort: (plan) => plan.pivots[0].at[1] / CANNON,
  ring: (plan) => Math.hypot(plan.boxes[0][0], plan.boxes[0][2]) / RING,
  ironmaw: (plan) => plan.pivots[0].at[1] / (RAIL * U),
};
export const unitOf = (role, plan) => UNIT[role]?.(plan) ?? plan.radius / DRAWN[role];
/** What each boss is drawn from, itself first, so it is all built before it comes (render/kitbuild.js wantBoss). */
export const BOSS_PARTS = Object.freeze({ ringfort: ['ringfort', 'ring', 'pylon', 'fortturret'], ironmaw: ['ironmaw', 'saw', 'capacitor', 'pulser', 'gear', 'mawvent'] });
