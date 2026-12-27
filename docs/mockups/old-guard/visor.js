// The Visor: the old guard's ship, third look. A needle of a hull that spreads into one long curved wing, low and arched
// like a cloak over his shoulders, two broad fires in its roots. The wing's whole upper skin is armour, in two plates
// hinged by the nose: as he holds the post they lift like a knight's visor and drop to stand before him, one pointed
// shield with his glass and his lamp in the gap, and the wing's bones and light lie bare behind. The rail driver runs
// along the jaw; three mines lie in a trough between the fires. `act`: Hold the post.
import { petals } from './eagle.js';
import { FOLD, boss, bowed, canopy, cord, dropped, ease, flap, lamp, mended, mine, mix, pod, railDriver, rib, scales, seam, thorn, tile, unturned, vents, weld } from './parts.js';

/** The wing from its root out: [x, y, front edge, back edge, thickness]. */
const WING = [[0.36, 0.16, -2.5, 1.95, 0.16], [0.58, 0.14, -1.86, 1.95, 0.2], [0.92, 0.07, -1.2, 1.9, 0.19], [1.38, -0.06, -0.5, 1.86, 0.16], [1.88, -0.26, 0.2, 1.96, 0.12], [2.32, -0.48, 0.92, 2.14, 0.08], [2.66, -0.68, 1.72, 2.36, 0.03]];
const along = (x, c) => { let i = 0; while (i < WING.length - 2 && x > WING[i + 1][0]) i++; const [a, b] = [WING[i], WING[i + 1]]; return mix(a[c], b[c], (x - a[0]) / (b[0] - a[0])); };
/** How far out the wing's front edge is at `z`. */
const edgeAt = (z) => { let i = 0; while (i < WING.length - 2 && z > WING[i + 1][2]) i++; const [a, b] = [WING[i], WING[i + 1]]; return mix(a[0], b[0], (z - a[2]) / (b[2] - a[2])); };
const HINGE = [0.44, 0.2, -1.84], AFT = 0.86;     // where a plate turns, and how far back it reaches
const PEAK = 0.62;                                // how much further back its outer corner reaches: the points of the shield as it stands
const LIFT = 1.5, DROP = [0, -0.72, -0.06];       // how far it turns, and how it then comes down before him

/** Where a plate stands in state `s`: its turn, and its shift about the ship's axes. */
const stood = (s) => { const a = ease(s.act, 0, 0.72), b = ease(s.act, 0.5, 1); return { turn: -LIFT * a - (0.12 * s.brake + 0.02 * Math.abs(s.pitch)) * (1 - a), shift: DROP.map((v) => v * b) }; };

export function visor(k, grown) {
  // The hull: a needle in front, the glass far forward, a long low back.
  const body = k.hull([[-3.85, 0.012, 0.012, 0.012, 0, -0.05], [-3.1, 0.13, 0.1, 0.08, 0, -0.01], [-2.3, 0.27, 0.22, 0.18, 0, 0.03], [-1.4, 0.4, 0.36, 0.3, 0, 0.05], [-0.2, 0.44, 0.44, 0.38, 0, 0.05], [1.0, 0.36, 0.38, 0.36, 0, 0.04], [2.0, 0.24, 0.22, 0.24, 0, 0.04], [2.5, 0.14, 0.12, 0.14, 0, 0.04]],
    { section: FOLD, smooth: true, steps: 3, cuts: [-3.45], ends: ['accent', 'dark'], paint: (z, s) => (z < -3.45 ? 'accent' : s > 5.6 ? 'dark' : 'body') });
  tile(k, (u, v, off) => body.at(mix(-3.35, -1.86, v), mix(-1.9, 1.9, u), off), { nu: 4, nv: 5, rise: 0.012, lift: 0.014, paint: 'patch' });
  canopy(k, [[-1.98, 0.05, 0.03, 0.08, 0, 0.19], [-1.55, 0.2, 0.23, 0.1, 0, 0.27], [-1.05, 0.25, 0.3, 0.1, 0, 0.35], [-0.35, 0.16, 0.13, 0.1, 0, 0.47]], [-1.6, -1.08], { frame: 'dark' });
  // Its back: long plates lapped to the stern, a midnight spine between.
  const spine = k.hull([[-0.42, 0.12, 0.1, 0.1, 0, 0.47], [0, 0.17, 0.14, 0.1, 0, 0.47], [0.62, 0.15, 0.11, 0.1, 0, 0.42]], { section: 'block', paint: 'patch' });
  for (const [z0, z1] of [[0.52, 0.98], [0.06, 0.6]]) tile(k, (u, v, off) => body.at(mix(z0, z1, v), mix(0.9, 2.6, u), off), { nu: 2, nv: 2, rise: 0.02, lift: 0.05, both: true });
  k.plate(spine, [-0.36, -0.3], [-2, 2], { rise: 0.014, paint: 'accent' });
  lamp(k, [0, 0.55, 0.12], 0.14, 1.25);

  // The jaw: the gun laid along under the needle, the light between its rails open to either side.
  railDriver(k, { y: -0.27, z0: -3.62, z1: -1.1, w: 0.15, h: 0.1, gap: 0.06 });
  const jaw = k.hull([[-2.7, 0.1, 0.12, 0.12, 0, -0.29], [-2.1, 0.19, 0.2, 0.2, 0, -0.3], [-0.8, 0.29, 0.26, 0.24, 0, -0.33], [0.7, 0.24, 0.24, 0.18, 0, -0.32], [1.7, 0.1, 0.16, 0.06, 0, -0.24]], { section: 'block', smooth: true, steps: 3, paint: 'patch', ends: ['dark', 'patch'] });
  k.box([0.055, 0.22, 1.15], [0.12, -0.28, -3.05], { nose: [0.4, 0.3], cut: 0.015 });
  vents(k, jaw, [-2.0, -0.8], [2.1, 2.9], 7, { well: 'lamp', slat: 'body', both: true });

  // The wing: one long curve from the needle to its tips. Under the plates its bones, and the light in them.
  const wing = k.wing(WING, { paint: (i, c, up) => (c < 0.05 ? 'accent' : up ? (i > 3 ? 'body' : 'dark') : 'patch'), section: [[0, 0], [0.05, 0.6], [0.3, 1], [0.78, 0.8], [1, 0.18], [1, -0.18], [0.78, -0.6], [0.3, -0.8], [0.05, -0.5], [0, 0]] });
  const topY = (x, z) => { const [a, b, th] = [along(x, 2), along(x, 3), along(x, 4)], c = Math.max(0, Math.min(1, (z - a) / (b - a))), S = [[0, 0], [0.05, 0.6], [0.3, 1], [0.78, 0.8], [1, 0.18]]; let i = 0; while (i < 3 && S[i + 1][0] < c) i++; return along(x, 1) + (mix(S[i][1], S[i + 1][1], (c - S[i][0]) / (S[i + 1][0] - S[i][0])) * th) / 2; };
  const skin = (x, z, off = 0) => [x, topY(x, z) + off, z];
  k.detail(() => {
    for (const z of [-1.0, -0.45, 0.1, 0.62]) { const e = edgeAt(z) - 0.1; k.rod(skin(0.46, z, 0.0), skin((0.46 + e) / 2, z, 0.0), 0.034, { paint: 'metal', both: true, seg: 5, ends: false }); k.rod(skin((0.46 + e) / 2, z, 0.0), skin(e, z, 0.0), 0.034, { r1: 0.02, paint: 'metal', both: true, seg: 5 }); }
    for (const [x, z0] of [[0.62, -1.4], [1.05, -0.7], [1.5, 0.0]]) seam(k, [0, 0.33, 0.67, 1].map((t) => skin(x, mix(z0, 0.8, t), 0.006)), 0.055, { both: true });
  });

  // What does not lift: the after part of the wing, lapped plates to the hinge line and a tip in midnight.
  const lay = (x0, x1, z0, z1) => (u, v, off) => { const x = mix(x0, x1, u); return skin(x, mix(z0(x), z1(x), v), off); };
  const fore = (x) => Math.max(AFT + 0.07 + PEAK * Math.min(1, (x - 0.45) / 1.75), along(x, 2) + 0.14), aft = (x) => along(x, 3) - 0.05;
  for (const [x0, x1] of [[0.86, 1.36], [1.4, 1.9]]) tile(k, lay(x0, x1, fore, aft), { nu: 2, nv: 3, rise: 0.018, lift: 0.05, both: true });
  tile(k, lay(1.95, 2.42, fore, aft), { nu: 2, nv: 2, rise: 0.016, lift: 0.035, paint: 'patch', both: true });
  flap(k, [[0.96, 0.06, 1.88, 2.24, 0.1], [1.56, -0.13, 1.88, 2.22, 0.08]], (s) => -0.45 * s.pitch - 0.35 * s.roll + 0.55 * s.brake);
  flap(k, [[1.62, -0.155, 1.89, 2.2, 0.08], [2.28, -0.46, 2.1, 2.34, 0.04]], (s) => -0.55 * s.roll - 0.2 * s.pitch);

  // The engines, broad and low in the wing's roots, each a long swelling out of its skin.
  const EX = 0.56, EY = 0.1, hump = k.hull([[0.55, 0.08, 0.05, 0.05, EX, 0.14], [1.1, 0.27, 0.19, 0.16, EX, EY + 0.01], [1.75, 0.34, 0.25, 0.25, EX, EY], [2.3, 0.33, 0.24, 0.25, EX, EY], [2.45, 0.3, 0.22, 0.23, EX, EY]], { section: FOLD, smooth: true, steps: 3, both: true, ends: ['body', 'soot'], paint: (z, s) => (s > 5.4 ? 'dark' : 'body') });
  tile(k, (u, v, off) => hump.at(mix(1.2, 2.2, v), mix(0.6, 3.2, u), off), { nu: 3, nv: 3, rise: 0.02, lift: 0.045, paint: 'patch', both: true });
  k.bell([EX, EY, 2.88], 0.3, 0.215, { seg: 18, long: 1.35, depth: 1.2, petals: 'dark' });
  petals(k, [EX, EY, 2.4], 0.325, 0.235, { count: 12, long: 0.42, paint: ['dark', 'body'] });
  // The trough between them, and his mines in it.
  const trough = k.hull([[0.6, 0.16, 0.06, 0.1, 0, 0.36], [1.0, 0.2, 0.08, 0.12, 0, 0.34], [2.4, 0.19, 0.08, 0.12, 0, 0.2], [2.7, 0.16, 0.05, 0.08, 0, 0.16]], { section: 'block', paint: 'patch', ends: ['patch', 'dark'] });
  k.plate(trough, [0.98, 2.68], [-0.7, 0.7], { rise: 0.006, paint: 'soot' });
  [2.44, 1.98, 1.52].forEach((z, n) => mine(k, [0, mix(0.45, 0.33, (z - 1.52) / 0.92), z], 0.14, dropped(n, 0.12)));

  // The plates: his shield, the wing's own upper skin from the needle to behind his shoulders.
  const D = [-1.98, -1.6, -1.2, -0.7, -0.2, 0.3, 0.62, AFT], Q = [0, 0.3, 0.62, 0.9, 1];
  const inner = (z) => mix(0.36, 0.45, ease(z, -2, -1.2)), reach = (z) => edgeAt(z) + 0.05;
  const swept = (t, q) => t + PEAK * q * ease(t, -0.5, AFT);
  const at = (t, q, off = 0) => { const z = swept(t, q), x = mix(inner(z), reach(z), q); return [x, topY(Math.min(x, edgeAt(z)), z) + 0.065 + 0.05 * Math.sin(Math.PI * q) + off, z]; }, back = (z, q, off = 0) => at(z, q, -0.045 - off);
  let plate;
  k.move(HINGE, (s) => { const { turn, shift } = stood(s), t = [turn, 0, 0]; return { turn: t, slide: unturned(shift, t) }; }, (part) => {
    plate = part;
    k.rod([0.1, HINGE[1] - 0.02, HINGE[2]], [HINGE[0] + 0.08, HINGE[1] - 0.02, HINGE[2]], 0.06, { paint: 'metal', both: true });
    bowed(k, at, back, D, Q, (i, j) => (j === 3 || j === 4 || j === 5 ? 'accent' : 'patch'));
    // Its face: three rows lapped to the back, midnight showing between, a brass rib along it to the point.
    const cover = (z0, z1, q0, q1) => (u, v, off) => at(mix(z0, z1, v), mix(q0, q1, u), off);
    for (const [z0, z1, q0, q1, paint] of [[0.24, 0.84, 0.05, 0.42, 'body'], [0.24, 0.84, 0.5, 0.88, 'body'], [-0.5, 0.3, 0.05, 0.42, 'body'], [-0.5, 0.3, 0.5, 0.88, 'body'], [-1.72, -0.44, 0.1, 0.86, 'body']]) tile(k, cover(z0, z1, q0, q1), { nu: 2, nv: 3, rise: 0.02, lift: 0.05, paint, both: true });
    boss(k, at(0.24, 0.46, 0.05), [0.16, 0.98, 0], 0.17);
    k.detail(() => {
      k.rod(at(-0.46, 0.46, 0.012), at(0.82, 0.46, 0.012), 0.03, { paint: 'accent', both: true, seg: 6 });
      // Its underside, seen from the ship as it stands: a frame, and pale plates in it.
      for (const [z0, z1, q0, q1] of [[-1.3, -0.3, 0.14, 0.86], [-0.2, 0.76, 0.08, 0.46], [-0.2, 0.76, 0.56, 0.9]]) tile(k, (u, v, off) => back(mix(z0, z1, v), mix(q0, q1, u), off), { nu: 2, nv: 2, rise: 0.012, lift: 0.03, both: true });
      k.rod(back(-1.7, 0.5, 0.02), back(0.8, 0.51, 0.02), 0.035, { paint: 'metal', both: true, seg: 5 });
    });
  }, { far: true });
  // The slide down his cheek that they drop on.
  k.box([0.09, 0.86, 0.11], [0.33, -0.15, HINGE[2] - 0.02], { paint: 'dark', cut: 0.02, both: true });

  mended(k, (u, v, off) => skin(mix(1.02, 1.28, u), mix(1.36, 1.62, v), off + 0.04));
  if (grown) taken(k, { body, skin, hump, plate, at });
  else k.ride(plate, true, () => weld(k, (u, v, off) => { const p = at(u, v, off + 0.05); return [-p[0], p[1], p[2]]; }, [[-0.62, 0.94], [-0.44, 0.74], [-0.36, 0.52], [-0.12, 0.36]], [-0.2, 1, 0]));
  return { flame: 1.15 };
}

/** What the living hull has of him: his left shoulder, all of its plate and the wing behind. */
function taken(k, { body, skin, hump, plate, at }) {
  const left = (p) => [-p[0], p[1], p[2]], UP = [-0.2, 1, 0];
  scales(k, (u, v, off) => left(skin(mix(0.86, 2.25, v), mix(0.9, 1.88, u), off + 0.04)), { rows: 2, cols: 3, way: UP, seed: 21, lift: 0.07 });
  scales(k, (u, v, off) => left(hump.at(mix(0.9, 2.3, u), mix(0.3, 3.6, v), off + 0.035)), { rows: 4, cols: 1, way: UP, seed: 22, lift: 0.06 });
  scales(k, (u, v, off) => body.at(mix(-1.5, 1.0, u), -mix(0.9, 2.6, v), off + 0.04), { rows: 5, cols: 1, way: [-0.7, 0.7, 0], seed: 23, lift: 0.06, from: (v) => 0.1 + 0.12 * Math.sin(v * 5) });
  cord(k, [[-0.34, 0.3, -1.3], [-0.24, 0.52, -1.2], [-0.06, 0.66, -1.05], [0.1, 0.64, -0.92]], 0.075, 0.02);
  cord(k, [[-0.26, 0.12, -2.2], [-0.18, 0.09, -2.7], [-0.09, 0.05, -3.2], [-0.02, 0.0, -3.6]], 0.065, 0.018);
  for (const [z, w] of [[1.2, 0.17], [2.1, 0.16]]) rib(k, [[0.02, 0.42, z - 0.06], [-0.3, 0.42, z - 0.03], [-0.56, 0.4, z], [-0.84, 0.24, z + 0.05], [-0.95, 0.04, z + 0.1]], w, 0.09, [0, 1, 0]);
  for (const [x, y, z, r] of [[-0.4, 0.4, 0.35, 0.13], [-1.45, 0.04, 1.4, 0.12]]) pod(k, [x, y, z], r);
  k.ride(plate, true, () => {
    scales(k, (u, v, off) => left(at(mix(-1.75, 0.84, u), mix(0.03, 0.98, v), off + 0.045)), { rows: 5, cols: 2, way: UP, seed: 24, lift: 0.075 });
    for (const [z, l, r] of [[-0.95, 0.4, 0.1], [-0.4, 0.5, 0.115], [0.15, 0.46, 0.11], [0.65, 0.36, 0.09]]) { const p = left(at(z, 0.95, -0.02)); thorn(k, p, [p[0] - 0.26, p[1] + 0.05, p[2] - l], r); }
    for (const [z, q, r] of [[-0.55, 0.4, 0.13], [0.35, 0.62, 0.12]]) pod(k, left(at(z, q, 0.08)), r);
  });
}
