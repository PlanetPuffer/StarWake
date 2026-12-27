// The Eagle: the old guard's ship, first look. A long nose with the rail driver run through it, a cockpit set far back,
// and bent wings: down from the shoulders to an elbow, then up in two broad plates. Those are his shield: as he holds the
// post they turn on the elbow to face what comes, and the slats of the inner wings stand up between them. His mines roll
// out between his two tails. `act`: Hold the post.
import { FOLD, boss, canopy, cord, dropped, ease, flap, lamp, mended, mine, mix, pod, railDriver, rib, scales, seam, thorn, tile, turnTo, vents, weld } from './parts.js';

const ELBOW = [1.3, -0.3, 0.05], RISE = 0.62;   // where the outer wing turns, and how steeply it goes up from there
const TURN = turnTo([[Math.cos(RISE), Math.sin(RISE), 0], [-Math.sin(RISE), Math.cos(RISE), 0]], [[0.94, 0.24, -0.26], [-0.2, -0.16, -0.97]]);
const FORE = -0.72;                               // how far its carriage runs forward as it does

export function eagle(k, grown) {
  // The body: a long nose, a chine down each flank.
  const body = k.hull([[-3.0, 0.2, 0.17, 0.2, 0, -0.05], [-2.3, 0.3, 0.25, 0.27, 0, -0.03], [-1.2, 0.43, 0.35, 0.36, 0, 0], [0, 0.52, 0.4, 0.42, 0, 0], [1.2, 0.54, 0.4, 0.42, 0, 0], [2.1, 0.46, 0.38, 0.38, 0, 0.02]],
    { section: FOLD, smooth: true, steps: 3, cuts: [-2.72], ends: ['soot', 'dark'], paint: (z, s) => (z < -2.72 ? 'accent' : s > 6 ? 'dark' : 'body') });
  // The gun through it: its rails out of the mouth, the light of them behind louvres down the nose.
  railDriver(k, { y: -0.09, z0: -3.72, z1: -2.2, w: 0.14, h: 0.1, gap: 0.06, yokes: [] });
  // The nose drawn out over the rails to a point.
  k.hull([[-4.05, 0.012, 0.012, 0.012, 0, 0.1], [-3.55, 0.08, 0.06, 0.03, 0, 0.12], [-2.9, 0.16, 0.1, 0.05, 0, 0.1]], { section: FOLD, smooth: true, steps: 3, cuts: [-3.72], ends: ['accent', 'patch'], paint: (z) => (z < -3.72 ? 'accent' : 'patch') });
  // Cheeks of the nose run on either side of the rails, open between.
  k.box([0.075, 0.3, 0.95], [0.165, -0.05, -3.3], { nose: [0.5, 0.42], cut: 0.02 });
  k.box([0.03, 0.09, 0.7], [0.212, -0.05, -3.12], { paint: 'accent', nose: [0.6, 0.5], cut: 0 });
  vents(k, body, [-2.45, -1.35], [2.15, 3.3], 7, { well: 'lamp', slat: 'body', both: true });
  k.plate(body, [-2.5, -1.3], [3.35, 3.6], { rise: 0.02, paint: 'accent', both: true });
  // Its paint: midnight down the spine from the nose to the glass, brass at its edges.
  k.plate(body, [-2.62, -0.98], [-1.7, 1.7], { rise: 0.012, paint: 'patch' });
  k.plate(body, [-2.62, -0.98], [1.7, 1.86], { rise: 0.018, paint: 'accent', both: true });
  canopy(k, [[-1.02, 0.1, 0.05, 0.1, 0, 0.32], [-0.6, 0.24, 0.24, 0.12, 0, 0.36], [-0.1, 0.27, 0.32, 0.12, 0, 0.38], [0.45, 0.2, 0.2, 0.12, 0, 0.42]], [-0.66, -0.12]);
  // Behind the glass a spine, the lamp in it, and the chute for his mines between the tails.
  const spine = k.hull([[0.3, 0.2, 0.2, 0.1, 0, 0.36], [0.8, 0.3, 0.22, 0.1, 0, 0.36], [1.4, 0.32, 0.18, 0.1, 0, 0.36], [2.5, 0.3, 0.1, 0.1, 0, 0.34]], { section: 'block', paint: 'patch', ends: ['patch', 'dark'] });
  lamp(k, [0, 0.5, 0.76], 0.14, 0.62);
  k.plate(spine, [1.02, 2.46], [-0.66, 0.66], { rise: 0.006, paint: 'soot' });
  for (const x of [0.12]) k.rod([x, 0.555, 1.05], [x, 0.455, 2.62], 0.022, { paint: 'accent', both: true });
  [2.28, 1.83, 1.38].forEach((z, n) => mine(k, [0, mix(0.7, 0.62, (z - 1.38) / 0.9), z], 0.17, dropped(n, 0.12)));

  // The engine: one great one, its housing wider than the body, a brass band round it.
  const house = k.hull([[1.3, 0.5, 0.36, 0.44, 0, 0], [1.75, 0.58, 0.44, 0.5, 0, 0], [2.35, 0.56, 0.46, 0.5, 0, 0], [2.6, 0.5, 0.42, 0.45, 0, 0]], { section: 'round', smooth: true, steps: 2, ends: ['body', 'soot'], paint: 'body' });
  k.plate(house, [1.62, 1.78], [1.2, 8], { rise: 0.022, paint: 'accent', both: true });
  k.plate(house, [1.9, 2.42], [1.7, 3.5], { rise: 0.02, lift: 0.05, paint: 'patch', both: true });
  k.bell([0, 0, 3.0], 0.5, 0.46, { both: false, seg: 16, long: 0.95, depth: 0.95, petals: 'dark' });
  petals(k, [0, 0, 2.58], 0.53, 0.49);

  // The inner wings, down to the elbows; behind each edge a slat lies that stands up.
  const inner = k.wing([[0.3, 0.15, -2.05, 1.35, 0.2], [0.52, 0.09, -1.2, 1.34, 0.3], [0.85, -0.09, -0.92, 1.3, 0.27], [1.3, -0.3, -0.72, 1.2, 0.24]], { paint: (i, c, up) => (c < 0.16 ? 'accent' : up ? 'body' : 'dark') });
  const on = (x0, x1, c0, c1) => (u, v, off) => inner(mix(x0, x1, u), mix(c0, c1, v), 1, off);
  k.detail(() => k.drape([0, 1].map((u) => [0, 1].map((v) => on(0.6, 1.02, 0.2, 0.7)(u, v, 0.006))), { paint: 'soot', both: true, way: [0, 1, 0] }));
  k.detail(() => { for (const c of [0.3, 0.42, 0.54]) k.rod(inner(0.6, c, 1, 0.012), inner(1.02, c, 1, 0.012), 0.024, { paint: 'metal', both: true, seg: 5 }); });
  k.move(inner(0.8, 0.2, 1, 0.03), (s) => ({ turn: [-1.6 * ease(s.act, 0.1, 0.9), 0, 0] }), () => {
    tile(k, on(0.56, 1.06, 0.18, 0.72), { nu: 2, nv: 1, rise: 0.05, lift: 0.075, both: true });
    tile(k, (u, v, off) => on(0.56, 1.06, 0.6, 0.72)(u, v, off + 0.045), { nu: 2, rise: 0.03, lift: 0.035, paint: 'accent', both: true });
  });
  flap(k, [[0.66, 0.0, 1.3, 1.62, 0.12], [1.14, -0.23, 1.22, 1.5, 0.1]], (s) => -0.45 * s.pitch - 0.35 * s.roll + 0.5 * s.brake);

  // The elbows: a slim housing each, a small fire behind, the rail the shield's carriage runs on along its outside.
  const [ex, ey] = ELBOW, elbow = k.hull([[-1.0, 0.25, 0.19, 0.21, ex, ey], [-0.86, 0.29, 0.22, 0.24, ex, ey], [-0.1, 0.31, 0.26, 0.27, ex, ey], [0.8, 0.27, 0.23, 0.24, ex, ey], [1.62, 0.19, 0.17, 0.18, ex, ey]], { section: FOLD, smooth: true, steps: 2, both: true, paint: (z, q) => (q > 5 ? 'dark' : 'body'), ends: ['soot', 'soot'] });
  k.drum([ex, ey], [[-0.72, 0.001, 0.001, 'soot'], [-0.76, 0.17, 0.12, 'soot'], [-1.12, 0.215, 0.155, 'accent'], [-1.15, 0.25, 0.185, 'accent'], [-0.98, 0.285, 0.215, 'accent'], [-0.9, 0.27, 0.2, 'accent']], { ring: 'square' }); // its mouth
  k.box([0.3, 0.025, 0.24], [ex, ey, -0.96], { paint: 'metal', cut: 0 });
  k.plate(elbow, [-0.74, 0.86], [-2.3, 2.3], { rise: 0.02, paint: 'patch', both: true });
  vents(k, elbow, [0.18, 0.74], [-1.5, 1.5], 4, { well: 'lamp', slat: 'dark', both: true });
  k.plate(elbow, [-0.62, -0.5], [-2.4, 2.4], { rise: 0.032, paint: 'accent', both: true });
  k.plate(elbow, [0.98, 1.12], [-8, 8], { rise: 0.02, paint: 'accent', both: true });
  k.bell([ex, ey, 1.84], 0.175, 0.16, { seg: 12, long: 1.3, still: true });

  // The outer wings: his shield, in two plates. Ivory lapped over midnight, rimmed in brass, a lit boss in the middle of each.
  let shield, face;
  const c = Math.cos(RISE), n = Math.sin(RISE), put = (d, h, z) => [ex + d * c - h * n, ey + d * n + h * c, z];
  const drift = (s) => -0.16 * s.roll - 0.1 * s.pitch;
  k.move(ELBOW, (s) => { const a = ease(s.act), b = (1 - a) * drift(s) * 0.4; return { turn: [TURN[0] * a + b * c, TURN[1] * a + b * n, TURN[2] * a - 0.1 * s.brake * (1 - a)], slide: [0, 0, 0] }; }, (part) => {
    shield = part;
    k.hull([[-0.95, 0.04, 0.03, 0.04, ex + 0.2, ey + 0.1], [-0.55, 0.17, 0.14, 0.13, ex + 0.16, ey + 0.09], [0.55, 0.18, 0.15, 0.13, ex + 0.16, ey + 0.09], [1.25, 0.05, 0.04, 0.04, ex + 0.2, ey + 0.1]], { section: FOLD, smooth: true, steps: 2, both: true, paint: 'patch' });
    const plan = [[0.16, -0.74, 1.0, 0.2], [0.55, -0.84, 1.16, 0.22], [1.2, -0.42, 1.36, 0.17], [1.95, 0.42, 1.72, 0.1], [2.26, 1.08, 1.9, 0.045]];
    const at = (d, q, up = 1, off = 0) => {
      let i = 0; while (i < plan.length - 2 && d > plan[i + 1][0]) i++;
      const [p, r] = [plan[i], plan[i + 1]], t = (d - p[0]) / (r[0] - p[0]), [a, b, th] = [1, 2, 3].map((j) => mix(p[j], r[j], t)), S = [[0, 0], [0.12, 0.62], [0.36, 1], [0.76, 0.86], [1, 0.2]];
      let j = 0; while (j < 3 && S[j + 1][0] < q) j++;
      const f = (q - S[j][0]) / (S[j + 1][0] - S[j][0]);
      return put(d, up * (mix(S[j][1], S[j + 1][1], f) * th / 2 + off), mix(a, b, q));
    };
    face = at;
    const ring = [0, 0.12, 0.36, 0.76, 1], rows = plan.map(([d]) => [...ring.map((q) => at(d, q, 1)), ...[...ring].reverse().map((q) => at(d, q, -1)), at(d, 0, 1)]);
    k.drape(rows, { paint: (i, j) => (j === 0 || j === 8 || j === 9 ? 'accent' : 'patch'), both: true, ends: ['patch', 'accent'] });
    // Its face: three broad plates lapped toward the tip, over the midnight, a brass rib between.
    const lay = (d0, d1, q0, q1) => (u, v, off) => at(mix(d0, d1, v), mix(q0, q1, u), 1, off);
    for (const [d0, d1, q0, q1, paint] of [[1.62, 1.92, 0.2, 0.9, 'accent'], [1.14, 1.66, 0.17, 0.92, 'body'], [0.66, 1.2, 0.15, 0.94, 'body'], [0.2, 0.72, 0.15, 0.95, 'body']]) tile(k, lay(d0, d1, q0, q1), { nu: 4, nv: 2, rise: 0.025, lift: 0.06, paint, both: true });
    boss(k, at(0.74, 0.38, 1, 0.05), [-n, c, 0], 0.19);
    // A midnight bar the length of it, its edges brass.
    for (const [q0, q1, rise, paint] of [[0.62, 0.8, 0.07, 'accent'], [0.64, 0.78, 0.083, 'patch']]) tile(k, lay(0.2, 1.62, q0, q1), { nu: 1, nv: 4, rise, lift: rise + 0.012, sunk: 0.03, paint, both: true });
    k.detail(() => {
      for (const [d, q] of [[0.3, 0.24], [0.3, 0.86], [1.12, 0.25], [1.14, 0.88]]) k.rod(at(d, q, 1, 0.02), at(d, q, 1, 0.075), 0.035, { paint: 'metal', both: true, seg: 6 });
    });
    // Its back: a strong frame, and the light that runs in it.
    k.detail(() => { for (const q of [0.3, 0.62]) k.rod(at(0.16, q, -1, 0.02), at(1.7, mix(q, 0.55, 0.5), -1, 0.01), 0.045, { r1: 0.025, paint: 'metal', both: true, seg: 6 }); seam(k, [0.25, 0.8, 1.4].map((d) => at(d, 0.46, -1, 0.012)), 0.06, { both: true, way: [n, -c, 0] }); });
  }, { far: true });

  // The tails: two close together, the mines' way out between them, their upper halves painted.
  for (const [out, thick, paint] of [[[[0, 0], [0.78, 0.72], [1.12, 1.16], [1.12, 1.5], [0.34, 1.32], [0, 1.24]], 0.09, 'body'], [[[0.8, 0.72], [1.15, 1.16], [1.15, 1.52], [0.8, 1.46]], 0.11, 'patch']]) k.fin(out, thick, [0.34, 0.42, 1.28], 0.3, { paint });
  k.move([0.42, 0.7, 2.6], (s) => ({ turn: [0, 0.4 * s.yaw + 0.25 * s.brake, 0] }), () => k.fin([[0.08, 1.27], [0.78, 1.46], [0.78, 1.78], [0.08, 1.56]], 0.06, [0.34, 0.42, 1.28], 0.3, { paint: 'accent' }));
  // And two planes low on the stern.
  k.move([0.55, -0.12, 2.2], (s) => ({ turn: [-0.4 * s.pitch - 0.3 * s.roll, 0, 0] }), () => k.wing([[0.5, -0.12, 1.75, 2.62, 0.12], [1.15, -0.22, 2.32, 2.85, 0.05]], { paint: (i, q) => (q > 0.66 ? 'accent' : 'patch') }));

  mended(k, (u, v, off) => inner(mix(0.62, 1.0, u), mix(0.75, 0.95, v), 1, off));
  if (grown) taken(k, { body, inner, face, shield });
  else {
    const left = (p) => [-p[0], p[1], p[2]];
    weld(k, (u, v, off) => body.at(u, -v, off), [[-1.75, 2.1], [-1.2, 1.5], [-0.75, 2.2], [-0.3, 1.9]], [-0.7, 0.7, 0]);
    k.ride(shield, true, () => weld(k, (u, v, off) => left(face(u, v, 1, off + 0.05)), [[0.28, 0.2], [0.85, 0.52], [1.2, 0.3], [1.85, 0.5]], [0.58, 0.81, 0]));
  }
  return { flame: 1.25 };
}

/** The nozzle's outer petals round the bell at [x, y, z]: they open as he boosts and draw in as he brakes. */
export function petals(k, [x, y, z], w, h = w, { count = 12, long = 0.42, paint = ['dark', 'patch'] } = {}) {
  const N = k.fine ? count : 6;
  k.move([x, y, z], (s) => ({ turn: [-0.12 * s.pitch, 0.12 * s.yaw, 0], flare: (0.62 * s.boost - 0.22 * s.brake) }), () => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 2 * Math.PI, half = (Math.PI / N) * 0.92, up = i % 2 ? 0 : 0.02, row = (zz, r, g) => [[-g, 0.02], [g, 0.02], [g, -0.04], [-g, -0.04], [-g, 0.02]].map(([d, o]) => [x + Math.sin(a + d) * w * (r + o + up), y + Math.cos(a + d) * h * (r + o + up), zz]);
      k.drape([row(z, 1.02, half), row(z + long, 0.92, half * 0.9)], { paint: paint[i % 2], both: x > 0, ends: [null, 'dark'] });
    }
  });
}

/** What the living hull has of him: his left side, from the wing's edge over the shoulder to the glass. */
function taken(k, { body, inner, face, shield }) {
  const left = (p) => [-p[0], p[1], p[2]], UP = [0, 1, 0], SIDE = [-0.8, 0.6, 0];
  const flank = (u, v, off) => body.at(mix(-1.9, 2.15, u), -mix(1.3, 5.4, v), off);
  scales(k, flank, { rows: 7, cols: 2, way: SIDE, edge: (v) => 0.9 + 0.1 * Math.sin(v * 7), from: (v) => 0.1 + 0.1 * Math.sin(v * 8 + 1), seed: 1 });
  scales(k, (u, v, off) => left(inner(mix(0.5, 1.27, v), mix(0.02, 0.98, u), 1, off + 0.02)), { rows: 4, cols: 1, way: UP, seed: 2, lift: 0.07 });
  // Ribs of it over the elbow, and one reached across to the glass and one up the tail.
  for (const [z, w] of [[-0.55, 0.17], [-0.05, 0.2], [0.45, 0.17]]) rib(k, [[-0.95, -0.02, z], [-1.16, 0.02, z + 0.02], [-1.36, 0.0, z + 0.05], [-1.55, -0.14, z + 0.1], [-1.6, -0.36, z + 0.16]], w, 0.1, [-0.35, 0.94, 0]);
  cord(k, [[-0.42, 0.28, -0.7], [-0.3, 0.5, -0.52], [-0.12, 0.7, -0.36], [0.06, 0.74, -0.2]], 0.075, 0.02);
  cord(k, [[-0.45, 0.26, -1.2], [-0.32, 0.3, -1.6], [-0.24, 0.24, -2.1], [-0.2, 0.2, -2.6]], 0.085, 0.02);
  cord(k, [[-0.44, 0.3, 1.0], [-0.42, 0.55, 1.45], [-0.5, 0.86, 1.9], [-0.6, 1.12, 2.3]], 0.09, 0.02);
  for (const [x, y, z, r] of [[-0.56, 0.24, 0.1, 0.15], [-0.62, 0.17, 0.72, 0.12], [-0.6, 0.18, -0.62, 0.1]]) pod(k, [x, y, z], r);
  k.ride(shield, true, () => {
    scales(k, (u, v, off) => left(face(mix(0.14, 1.7, v), mix(0.0, 0.98, u), 1, off + 0.05)), { rows: 4, cols: 2, way: [0.5, 1, 0], seed: 3, lift: 0.07 });
    for (const [d, l, r] of [[0.3, 0.46, 0.1], [0.62, 0.7, 0.13], [1.0, 0.6, 0.11], [1.38, 0.42, 0.09]]) { const p = left(face(d, 0.05)); thorn(k, p, [p[0] - 0.08, p[1] + 0.1, p[2] - l], r); }
    for (const [d, q, r] of [[0.5, 0.42, 0.13], [0.98, 0.6, 0.1]]) pod(k, left(face(d, q, 1, 0.1)), r);
  });
}
