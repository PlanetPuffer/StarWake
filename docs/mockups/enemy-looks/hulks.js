// Group 3's two bosses, redrawn: the Ringfort and the Ironmaw. Every part you break stays where the sim has it, at its
// size (src/gen/shipplan.js ringfortDesign, ironmawDesign): its mounts, muzzles and hit boxes do not move. In the game
// each stays a ship of its own on its mount; here they are named parts of one drawing.
import { Euler, Matrix4 } from 'three';
import { ball } from '../../../src/gen/shipkit/raiderparts.js';

const TAU = 2 * Math.PI, DEG = Math.PI / 180;
const euler = (m) => { const e = new Euler().setFromRotationMatrix(m); return [e.x, e.y, e.z]; };

/**
 * A ring of the fort, `R` out round `axis` ('y' or 'x'): two bare rails all the way round, and on three quarters of it
 * armoured plates standing between them, lit within; the quarter without them is the gap you fly through.
 */
function ring(k, R, axis, way, name) {
  const lie = axis === 'x' ? new Matrix4().makeRotationZ(-Math.PI / 2) : new Matrix4(), H = 0.2 * R, T = 0.045 * R, N = 20;
  const at = (a, d, y = 0) => { const p = [Math.sin(a) * d, y, -Math.cos(a) * d]; return axis === 'x' ? [p[1], -p[0], p[2]] : p; };
  const turn = (a, tilt = 0) => euler(lie.clone().multiply(new Matrix4().makeRotationY(-a)).multiply(new Matrix4().makeRotationX(tilt)));
  k.move([0, 0, 0], (s) => ({ turn: axis === 'x' ? [way * s.spin * 0.05, 0, 0] : [0, way * s.spin * 0.05, 0] }), () => {
    for (let i = 0; i < N; i++) {
      const a = (i * TAU) / N, gap = Math.min(a, TAU - a) < Math.PI / 4, chord = 2 * Math.sin(Math.PI / N) * R * 1.03;
      for (const y of [-0.42, 0.42]) k.box([chord, 0.09 * H, T * 0.8], at(a, R, y * H), { both: false, rot: turn(a), paint: gap ? 'metal' : 'dark', cut: 0 });
      if (gap) { k.detail(() => k.rod(at(a - Math.PI / N, R, -0.4 * H), at(a + Math.PI / N, R, 0.4 * H), 0.03 * H, { seg: 4, paint: 'metal' })); continue; }
      const tall = i % 2 ? 0.98 : 0.74; // plates stand by turns, as a wall's do
      k.box([chord * 0.9, H * tall, T], at(a, R), { both: false, rot: turn(a), paint: i % 5 === 2 ? 'patch' : 'body', cut: T * 0.3 });
      k.box([chord * 0.5, H * 0.1, T * 0.3], at(a, R + T * 0.56), { both: false, rot: turn(a), paint: 'lamp', cut: 0 });
      k.detail(() => { if (i % 4 === 1) k.box([chord * 0.34, H * 1.04, T * 1.35], at(a, R), { both: false, rot: turn(a), paint: 'accent', cut: T * 0.2 }); });
    }
    for (let j = 0; j < 4; j++) { // its turrets, sunk in the wall
      const a = Math.PI / 4 + 1.5 * Math.PI * ((j + 0.5) / 4), side = j % 2 ? -1 : 1, y = side * H * 0.25;
      k.box([5.6, 5.2, 4.2], at(a, R + 0.6, y), { both: false, rot: turn(a), paint: 'dark', cut: 0.9 });
      ball(k, at(a, R + 2.2, y), 2.5, 'body', { both: false, seg: 12 });
      for (const dx of [-0.018, 0.018]) k.rod(at(a + (dx * 40) / R, R + 3, y + side), at(a + (dx * 40) / R, R + 6, y + side * 3.6), 0.5, { paint: 'metal', seg: 6 });
    }
  }, { far: true, name });
}

/** The Ringfort: a keep in the round, its belt a lit furnace behind shutters, a siege gun on its roof and another under it. */
function ringfort(k) {
  const keep = { ring: 'square', both: false, stand: [0, 0] };
  k.drum([0, 0], [[-19.6, 8.4, 8.4, 'dark'], [-19.2, 9.4, 9.4, 'body'], [-15.6, 10.4, 10.4, 'accent'], [-14.6, 11.6, 11.6, 'body'], [-10.4, 16.4, 16.4, 'body'], [-5.6, 17.4, 17.4, 'dark'], [-4.8, 15.2, 15.2, 'soot'], [-2.6, 13.4, 13.4, 'lamp'], [2.6, 13.4, 13.4, 'soot'], [4.8, 15.2, 15.2, 'dark'], [5.6, 17.4, 17.4, 'body'], [10.4, 16.4, 16.4, 'body'], [14.6, 11.6, 11.6, 'accent'], [15.6, 10.4, 10.4, 'body'], [19.2, 9.4, 9.4, 'dark'], [19.6, 8.4, 8.4, 'dark'], [19.6, 0.001, 0.001]], keep);
  for (const up of [1, -1]) k.move([0, 0, 0], (s) => ({ slide: [0, up * 3.9 * s.act, 0] }), () => k.drum([0, 0], up > 0 ? [[0.35, 14.4, 14.4, 'body'], [0.35, 15.9, 15.9, 'accent'], [1.1, 16.2, 16.2, 'body'], [4.7, 16.2, 16.2, 'dark'], [4.7, 14.4, 14.4]] : [[-4.7, 14.4, 14.4, 'dark'], [-4.7, 16.2, 16.2, 'body'], [-1.1, 16.2, 16.2, 'accent'], [-0.35, 15.9, 15.9, 'body'], [-0.35, 14.4, 14.4]], keep), { far: true, name: up > 0 ? 'shutter-up' : 'shutter-down' });
  for (const [x, z] of [[1, 1], [1, -1]]) for (const up of [1, -1]) { // buttresses down its corners
    k.box([3.2, 11.5, 3.4], [x * 12.9, up * 10.2, z * 12.9], { rot: [0, (x * z * Math.PI) / 4, 0], paint: 'dark', cut: 0.6 });
    k.box([1.4, 9, 6], [x * 12.2, up * 12.2, z * 12.2], { rot: [0, (x * z * Math.PI) / 4, 0], paint: 'body', cut: 0.4 });
  }
  k.detail(() => { for (const [dx, z] of [[4.6, 17], [-4.6, 17]]) for (const y of [7.6, -7.6]) { k.box([4.2, 1.5, 1.1], [dx, y, z], { both: false, paint: 'dark', cut: 0.2 }); k.box([4.2, 1.5, 1.1], [dx, y, -z], { both: false, paint: 'dark', cut: 0.2 }); k.box([1.1, 1.5, 4.2], [17, y, dx], { paint: 'dark', cut: 0.2 }); } });
  for (const [n, up] of [[0, 1], [1, -1]]) { // its two siege guns, a drum each sunk in the roof, the barrel out over its edge
    const y = up * 24.13, t = (s) => s.turrets[n];
    k.drum([0, 0], up > 0 ? [[19.2, 7.6, 7.6, 'dark'], [21.4, 6.6, 6.6, 'soot'], [21.4, 0.001, 0.001]] : [[-21.4, 0.001, 0.001, 'soot'], [-21.4, 6.6, 6.6, 'dark'], [-19.2, 7.6, 7.6]], { seg: 20, both: false, stand: [0, 0] });
    k.move([0, y, 0], (s) => ({ turn: [0, t(s).yaw, 0] }), () => {
      k.drum([0, 0], [[-3.4, 5.4, 5.4, 'body'], [1.2, 5.2, 5.2, 'accent'], [2.0, 4.9, 4.9, 'body'], [4.0, 3.2, 3.2, 'dark'], [4.4, 0.001, 0.001]].map(([h, a, b, p]) => [up * h, a, b, p]).sort((a, b) => a[0] - b[0]).map((r, i, all) => (up > 0 ? r : [r[0], r[1], r[2], all[i][3] ?? 'dark'])), { seg: 16, both: false, stand: [y, 0] });
      k.box([4.2, 5.2, 6.4], [2.9, y, 0.6], { paint: 'body', cut: 0.8, nose: [0.7, 0.8] });
      k.move([0, y, 0], (s) => ({ turn: [up * t(s).pitch, 0, 0], slide: [0, 0, 1.6 * t(s).kick] }), () => {
        k.box([2.6, 3.4, 5], [0, y, -3.6], { both: false, paint: 'dark', cut: 0.5 });
        k.drum([0, y], [[-15.4, 1.0, 1.0, 'soot'], [-15.4, 1.75, 1.75, 'dark'], [-13.4, 1.75, 1.75, 'metal'], [-13.3, 1.2, 1.2, 'metal'], [-8.6, 1.35, 1.35, 'accent'], [-7.8, 1.35, 1.35, 'dark'], [-5, 1.6, 1.6]], { seg: 14, both: false });
        k.drum([0, y], [[-15.2, 0.95, 0.95, 'lamp'], [-15.1, 0.001, 0.001]], { seg: 10, both: false });
      }, { far: true });
    }, { far: true, name: up > 0 ? 'gun-up' : 'gun-down' });
  }
  ring(k, 39.6, 'y', 1, 'inner');
  ring(k, 60, 'x', -1, 'outer');
  [60, 180, 300].forEach((deg, i) => { // three pylons on girders, their beams all that shields it
    const a = deg * DEG, e = 40 * DEG * (i === 1 ? -1 : 1), n = [Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)], on = (d) => n.map((v) => v * d), foot = on(36);
    const side = [Math.cos(a), 0, Math.sin(a)];
    for (const w of [-2.4, 2.4]) k.rod(on(15).map((v, j) => v + side[j] * w * 1.6), foot.map((v, j) => v + side[j] * w * 0.5), 0.55, { paint: 'metal', seg: 5 });
    k.detail(() => { for (let q = 0; q < 5; q++) { const f = (d, w) => on(d).map((v, j) => v + side[j] * w * (3.8 - (2.6 * (d - 15)) / 21)); k.rod(f(15 + q * 4.2, q % 2 ? 1 : -1), f(19.2 + q * 4.2, q % 2 ? -1 : 1), 0.3, { paint: 'metal', seg: 4 }); } });
    k.move(on(40.8), () => ({}), () => {
      k.rod(on(35), on(38), 3.6, { r1: 2.6, paint: 'dark', seg: 8 });
      k.rod(on(38), on(39), 2.9, { paint: 'accent', seg: 8 });
      ball(k, on(42.6), 2.6, 'lamp', { both: false, seg: 12 });
      for (let q = 0; q < 4; q++) { // claws round its lamp
        const b = (q * TAU) / 4, up = [n[1] * side[2] - n[2] * side[1], n[2] * side[0] - n[0] * side[2], n[0] * side[1] - n[1] * side[0]], out = (d, r) => on(d).map((v, j) => v + (side[j] * Math.cos(b) + up[j] * Math.sin(b)) * r);
        k.rod(out(38, 2.4), out(42, 4.2), 0.7, { paint: 'body', seg: 5 });
        k.rod(out(42, 4.2), out(46.4, 1.7), 0.7, { r1: 0.2, paint: 'body', seg: 5 });
      }
    }, { far: true, name: `pylon${i}` });
  });
}

const U = 9.0533; // the Ironmaw is planned in units of this
/** The Ironmaw: a mining engine that walks into rock mouth first, armour lapped down its back, a railgun lying along its spine. */
function ironmaw(k) {
  const put = (draw) => k.place([0, 0, 0], U, draw);
  const heat = 'vein', lit = 'lamp'; // its furnace always burns; its lamps are its tells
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
  });
  // The roller in its mouth, turning toward you.
  k.move([0, 0.05 * U, -7.8 * U], (s) => ({ turn: [s.spin * 0.7, 0, 0] }), () => put(() => {
    const roll = 1.05;
    k.rod([-2.7, 0.05, -7.8], [2.7, 0.05, -7.8], roll, { paint: 'dark', seg: 14 });
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const a = ((j + (i % 2) / 2) * TAU) / 6, x = -2.25 + i * 0.9; k.rod([x, 0.05 + Math.cos(a) * roll * 0.9, -7.8 + Math.sin(a) * roll * 0.9], [x, 0.05 + Math.cos(a) * (roll + 0.55), -7.8 + Math.sin(a) * (roll + 0.55)], 0.24, { r1: 0.03, paint: 'accent', seg: 5 }); }
  }), { far: true });
  // Its jaws: the upper swings on the hinge behind its brow, the lower drops to meet the rock.
  for (const up of [1, -1]) k.move([0, up * 1.5 * U, -5.6 * U], (s) => ({ turn: [up * (up > 0 ? 0.42 : 0.3) * s.act, 0, 0] }), () => put(() => {
    const y = up > 0 ? 1.95 : -1.75;
    k.hull(up > 0
      ? [[-11.0, 2.3, 0.18, 0.34, 0, y], [-10.3, 2.95, 0.5, 0.34, 0, y], [-8.4, 3.3, 0.85, 0.3, 0, y], [-6.6, 3.1, 0.95, 0.3, 0, y], [-5.6, 2.3, 0.6, 0.3, 0, y]]
      : [[-11.2, 2.5, 0.2, 0.16, 0, y], [-10.4, 2.95, 0.28, 0.4, 0, y], [-8.2, 3.0, 0.3, 0.75, 0, y], [-6.4, 2.7, 0.3, 0.7, 0, y], [-5.6, 2.0, 0.3, 0.4, 0, y]], { section: 'belt', paint: (z) => (z < -10.5 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
    for (let i = 0; i < 5; i++) for (const s of i ? [1, -1] : [1]) { const x = s * i * 0.62; k.hull([[-11.75 + 0.05 * i, 0.05, 0.05, 0.05, x, y - up * 0.42], [-11.0, 0.22, 0.2, 0.2, x, y - up * 0.12], [-10.4, 0.25, 0.22, 0.22, x, y]], { section: 'block', paint: 'metal' }); } // digging teeth
    if (up > 0) for (const s of [1, -1]) { k.box([0.9, 0.16, 0.12], [s * 1.7, y + 0.62, -10.05], { both: false, paint: lit, rot: [0.7, 0, s * -0.12], cut: 0 }); k.box([0.4, 0.5, 2.8], [s * 1.6, y + 0.85, -7.6], { both: false, paint: 'dark', cut: 0.1, nose: [1, 0.3] }); }
  }), { far: true, name: up > 0 ? 'jaw-up' : 'jaw-down' });
  // A saw on each cheek, on the arm that holds it off the hull.
  for (const s of [1, -1]) {
    const at = [s * 4.55, 0.2, -8.7], R = 2.7;
    put(() => { // a yoke off its shoulder, over the wheel and down its far side to the hub
      k.hull([[-9.5, 0.5, 0.36, 0.3, s * 4.5, 1.7], [-8.2, 0.85, 0.7, 0.5, s * 4.3, 2.3], [-6.6, 0.8, 0.8, 0.7, s * 3.8, 1.7], [-5.0, 0.4, 0.5, 0.6, s * 3.1, 1.0]], { section: 'belt', paint: 'body', ends: ['accent', 'dark'] });
      k.hull([[-0.95, 0.2, 0.16, 0.2], [0, 0.3, 0.2, 0.24], [2.2, 0.36, 0.2, 0.28]].map(([d, a, b, c]) => [at[2] + d, a, b, c, s * 5.12, 0.2 + 0.72 * Math.max(0, d)]), { section: 'block', paint: 'dark' });
      k.box([1.3, 0.5, 0.8], [s * 4.75, 1.85, -6.7], { both: false, paint: 'dark', cut: 0.14 });
      k.rod([s * 3.7, 0.2, -8.7], [s * 5.3, 0.2, -8.7], 0.36, { paint: 'metal', seg: 10 });
    });
    k.move(at.map((v) => v * U), (st) => ({ turn: [st.spin * 1.4 * s, 0, 0] }), () => put(() => {
      k.rod([at[0] - 0.13, at[1], at[2]], [at[0] + 0.13, at[1], at[2]], R, { paint: 'metal', seg: 24 });
      k.rod([at[0] - 0.19, at[1], at[2]], [at[0] + 0.19, at[1], at[2]], R * 0.66, { paint: 'dark', seg: 18 });
      for (let i = 0; i < 5; i++) { const a = ((i + 0.5) * TAU) / 5; k.box([0.44, 0.16, 0.9], [at[0], at[1] + Math.cos(a) * 1.05, at[2] + Math.sin(a) * 1.05], { both: false, rot: [a + Math.PI / 2, 0, 0], paint: lit, cut: 0 }); }
for (let i = 0; i < 9; i++) { const a = (i * TAU) / 9, c = Math.cos(a), n = Math.sin(a), hook = (d, b) => [at[1] + Math.cos(a + b) * d, at[2] + Math.sin(a + b) * d]; for (const [d0, b0, d1, b1, r0, r1] of [[R - 0.5, 0, R + 0.25, -0.12, 0.42, 0.3], [R + 0.2, -0.1, R + 0.92, -0.34, 0.32, 0.03]]) { const [p, q] = [hook(d0, b0), hook(d1, b1)]; k.rod([at[0], ...p], [at[0], ...q], r0, { r1, paint: 'accent', seg: 5 }); } }
    }), { far: true, name: s > 0 ? 'saw' : 'saw-left' });
  }
  // Capacitors down its back, pulsers in its flanks and on its rump, gears, the furnace's two vents.
  [7, 4, 1].forEach((z, r) => { for (const s of [1, -1]) k.move([s * 1.25 * U, 1.5 * U, z * U], () => ({}), () => put(() => {
    const tip = [s * 0.447, 0.894], to = (d) => [s * 1.25 + tip[0] * d, 1.38 + tip[1] * d, z];
    k.rod(to(0), to(0.28), 0.68, { paint: 'dark', seg: 10 });
    k.rod(to(0.28), to(1.02), 0.48, { paint: 'body', seg: 10 });
    for (const d of [0.42, 0.78]) k.rod(to(d), to(d + 0.14), 0.54, { paint: lit, seg: 10 });
    k.rod(to(1.02), to(1.24), 0.36, { r1: 0.2, paint: 'accent', seg: 10 });
  }), { far: true, name: `bank${r}${s > 0 ? '' : '-left'}` }); });
  for (const [x, y, z, n, name] of [[3.2, 0.6, -3.6, [1, 0, 0], 'pulser'], [-3.2, 0.6, -3.6, [-1, 0, 0], 'pulser-left'], [0, 1.5, 9, [0, 1, 0], 'pulser-back']]) k.move([x * U, y * U, z * U], () => ({}), () => put(() => {
    const to = (d) => [x + n[0] * d, y + n[1] * d, z];
    k.rod(to(-0.2), to(0.16), 0.62, { paint: 'dark', seg: 10 });
    k.rod(to(0.16), to(0.42), 0.3, { r1: 0.46, paint: 'body', seg: 12 });
    k.rod(to(0.4), to(0.45), 0.34, { paint: lit, seg: 12 });
  }), { far: true, name });
  for (const [s, z, name] of [[1, 0, 'gear'], [-1, 0, 'gear-left'], [1, 4, 'gear-slam']]) k.move([s * 3.05 * U, 0.55 * U, z * U], (st) => ({ turn: [st.spin * 0.5 * s, 0, 0] }), () => put(() => {
    const x = s * 3.42;
    k.rod([x - 0.1, 0.55, z], [x + 0.1, 0.55, z], 0.5, { paint: 'dark', seg: 14 });
    k.rod([x - 0.16, 0.55, z], [x + 0.16, 0.55, z], 0.2, { paint: 'metal', seg: 8 });
    for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10; k.box([0.18, 0.22, 0.16], [x, 0.55 + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55], { both: false, rot: [a, 0, 0], paint: 'dark', cut: 0.02 }); }
  }), { far: true, name });
  for (const [x, z, name] of [[1.2, 0.5, 'vent'], [-1.2, 4.5, 'vent-aft']]) k.move([x * U, -2.05 * U, z * U], () => ({}), () => put(() => {
    k.box([1.5, 0.42, 1.1], [x, -2.06, z], { both: false, paint: 'dark', cut: 0.12 });
    for (const dz of [-0.3, 0, 0.3]) k.box([1.2, 0.06, 0.16], [x, -2.28, z + dz], { both: false, paint: heat, cut: 0 });
  }), { far: true, name });
  // The railgun, its cradle sunk in a trench down its spine: two rails with the shot's light between them.
  put(() => { k.hull([[-1.9, 0.5, 0.5, 0.3, 0, 1.5], [-1.3, 1.05, 1.0, 0.3, 0, 1.5], [1.3, 1.05, 1.0, 0.3, 0, 1.5], [2.6, 0.5, 0.4, 0.3, 0, 1.5]], { section: 'belt', paint: 'dark' }); });
  k.move([0, 3.25 * U, 0], (s) => ({ turn: [0, s.turrets[0].yaw, 0] }), () => {
    put(() => { k.hull([[-1.2, 0.7, 0.4, 0.75, 0, 3.05], [-0.6, 1.0, 0.72, 0.85, 0, 3.05], [0.8, 0.95, 0.7, 0.85, 0, 3.05], [1.7, 0.5, 0.35, 0.6, 0, 3.05]], { section: 'fold', paint: 'body', ends: ['dark', 'dark'] }); k.box([0.5, 0.5, 0.9], [0, 3.1, 1.9], { both: false, paint: 'dark', cut: 0.1 }); });
    k.move([0, 3.25 * U, 0], (s) => ({ turn: [s.turrets[0].pitch, 0, 0], slide: [0, 0, 1.0 * U * s.turrets[0].kick] }), () => put(() => {
      for (const s of [1, -1]) k.hull([[-8.3, 0.1, 0.3, 0.3, s * 0.32, 3.25], [-7.2, 0.14, 0.42, 0.42, s * 0.32, 3.25], [-1.0, 0.18, 0.5, 0.5, s * 0.34, 3.25]], { section: 'block', paint: (z) => (z < -7.2 ? 'accent' : 'metal') });
      k.box([0.3, 0.16, 7.0], [0, 3.25, -4.7], { both: false, paint: lit, cut: 0 });
      for (const z of [-7.0, -5.4, -3.8, -2.2]) k.box([1.12, 1.1, 0.34], [0, 3.25, z], { both: false, paint: 'dark', cut: 0.14 });
    }), { far: true });
  }, { far: true, name: 'rail' });
  // Its two great engines, its stacks low in the last plate's ridges.
  put(() => { for (const s of [1, -1]) for (const z of [6.9, 7.6, 8.3]) k.box([0.5, 0.12, 0.34], [s * 2.0, 1.52 + (z - 6.9) * 0.16, z], { both: false, paint: heat, rot: [-0.3, 0, 0], cut: 0 }); });
  k.hull([[8.6 * U, 15, 13, 13, 14.48, -1.81], [9.7 * U, 17, 15, 15, 14.48, -1.81]], { section: 'round', paint: 'dark', both: true });
  k.bell([14.48, -1.81, 107], 15, 15, { long: 1.0, seg: 24 });
  return { flame: 34 };
}

export const HULKS = { ringfort, ironmaw };
