// The repair drone (render/drones.js), nose -z: a small service tug, about 3 long. A squat white body with a work lamp in its
// nose, one welding arm on its right shoulder, a coil of plate on its left, and a thruster each side that swings. The living
// hull makes them out of its own plate, and has gone on making them at every wreck; each is a machine, and nothing on it grows.
// It is drawn by the score at once, so it is kept under DRONE_TRIS triangles.

/** The most triangles it may have: with its sparks and jets, no more than the first drone had with its sparks. */
export const DRONE_TRIS = 490;
/** Its torch's end as it welds, its lamp, and its right thruster's mouth and hinge (the left's is the mirror image), in its own drawing. */
export const TORCH = [0.36, -0.34, -1.98], LAMP = [-0.1, -0.04, -1.02], JET = { x: 0.98, y: -0.04, z: 0.3, mouth: 0.42 };
const SHOULDER = [0.36, 0.6, -0.28], ELBOW = [0.36, 0.98, -1.12], WRIST = [0.36, 0.05, -1.74];

/**
 * How far each of its moving parts is turned about X, in the order it draws them: its right and left thruster (`right` and
 * `left`, 0 blowing astern, half a turn blowing ahead), its arm at the shoulder and at the elbow (`reach` 1 at work, 0 folded).
 */
export function dronePoise(right, left, reach, into = [0, 0, 0, 0]) {
  into[0] = right;
  into[1] = left;
  into[2] = 0.42 * (1 - reach);
  into[3] = -0.95 * (1 - reach);
  return into;
}

/** A bar of four flat sides from `a` to `b`, both at x `a[0]`, [half width, half height] at each end, which stand in the joints. */
function bar(k, a, b, [w0, h0], [w1, h1], paint) {
  const l = Math.hypot(b[1] - a[1], b[2] - a[2]), up = [(a[2] - b[2]) / l, (b[1] - a[1]) / l];
  const ring = (c, w, h) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([p, q]) => [c[0] + p * w, c[1] + q * h * up[0], c[2] + q * h * up[1]]);
  k.drape([ring(a, w0, h0), ring(b, w1, h1)], { paint });
}
const across = (k, [x, y, z], half, r, paint, seg = 8) => k.rod([x - half, y, z], [x + half, y, z], r, { seg, paint });

/** The repair drone. Its state: `brake` swings its thrusters to blow ahead, `act` 1 folds its arm. */
export function drawDrone(k) {
  const pose = (i) => (s) => ({ turn: [dronePoise(2.6 * s.brake, 2.6 * s.brake, 1 - s.act)[i], 0, 0] });
  // Its body: a white block, its corners cut, grey below, a band of its colour round it aft, a bar of it astern.
  k.hull([[-0.76, 0.42, 0.38, 0.4], [-0.5, 0.62, 0.54, 0.54], [0.5, 0.62, 0.54, 0.54], [0.78, 0.44, 0.38, 0.4]], {
    cuts: [0.26], ends: ['dark', 'patch'],
    paint: (z, s) => (z > 0.26 && z < 0.5 ? 'accent' : Math.abs(s) > 3 ? 'patch' : 'body'),
  });
  k.drape([[[-0.3, 0.2, 0.788], [0.3, 0.2, 0.788]], [[-0.3, 0.07, 0.788], [0.3, 0.07, 0.788]]], { paint: 'accent', way: [0, 0, 1] });
  // The mark on each side: three bars that lean.
  for (const side of [1, -1]) for (let i = 0; i < 3; i++) {
    const z = -0.42 + 0.17 * i, at = (y, d) => [side * 0.628, y, z + d + (y > 0 ? 0 : 0.14)];
    k.drape([[at(0.2, 0), at(0.2, 0.09)], [at(-0.2, 0), at(-0.2, 0.09)]], { paint: 'accent', way: [side, 0, 0] });
  }
  // Its lamp, in a dark hood.
  k.drum([LAMP[0], LAMP[1]], [[-0.94, 0.001, 0.001, 'lamp'], [-0.94, 0.27, 0.27, 'dark'], [LAMP[2], 0.36, 0.36, 'accent'], [-0.72, 0.38, 0.38, 'accent']], { seg: 9, both: false });
  // The coil of plate it works from, and its cheek.
  across(k, [-0.2, 0.66, 0.02], 0.26, 0.29, 'metal');
  across(k, [-0.48, 0.66, 0.02], 0.04, 0.36, 'patch');
  // A thruster each side, on a stub it swings about.
  k.rod([0.55, JET.y, JET.z], [0.84, JET.y, JET.z], 0.13, { seg: 5, paint: 'dark', both: true, ends: false });
  k.move([JET.x, JET.y, JET.z], pose(0), () => k.drum([JET.x, JET.y], [
    [JET.z - 0.4, 0.001, 0.001, 'body'], [JET.z - 0.4, 0.14, 0.14, 'body'], [JET.z - 0.02, 0.23, 0.23, 'metal'], [JET.z + JET.mouth, 0.27, 0.27, 'soot'], [JET.z + JET.mouth - 0.02, 0.21, 0.21, 'fire', 0.3], [JET.z + 0.16, 0.001, 0.001, 'fire', 1],
  ], { seg: 7 }));
  // Its arm: shoulder, elbow, torch.
  k.move(SHOULDER, pose(2), () => {
    across(k, SHOULDER, 0.17, 0.23, 'dark');
    bar(k, SHOULDER, ELBOW, [0.1, 0.17], [0.09, 0.12], 'accent');
    k.move(ELBOW, pose(3), () => {
      across(k, ELBOW, 0.14, 0.16, 'dark', 6);
      bar(k, ELBOW, WRIST, [0.085, 0.13], [0.07, 0.085], 'body');
      k.rod(WRIST, TORCH, 0.08, { r1: 0.03, seg: 6, paint: 'metal' });
    });
  });
}
